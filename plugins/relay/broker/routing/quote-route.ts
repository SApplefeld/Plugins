// The quote lookup's loopback route, beside the relay routes on the same listener.
//
//   POST /quote/lookup
//     X-Channel-Process-Token: the token of a session this broker holds
//     body: {"lineage": "<persona>", "messageId": "<id>"}; any other key is ignored
//     -> 200 with the quote reader's answer, a success or a failure with its reason, unchanged
//     -> 403 when the socket is not loopback or the Host is not a loopback name
//     -> 400 when X-Channel-Process-Token is missing
//     -> 405 for any method but POST
//     -> 403 when the token names no session the registry holds
//     -> 429 past MAX_LOOKUPS_PER_WINDOW lookups in LOOKUP_WINDOW_MS, across every token
//     -> 413 on a body past MAX_LOOKUP_BODY_BYTES
//     -> 400 on a body that is not a JSON object holding both keys as strings
//
// A message that did not verify is a 200 like one that did, so a caller tells a request the route
// refused from a message the reader could not vouch for.
//
// The token proves little: the hook intake registers a session for any token a loopback caller
// sends. So the limit is one count for the whole broker, whatever token a request carries, and a
// caller that registers new tokens cannot spend more of the reader's Discord budget than one that
// does not.
import type { IncomingMessage, ServerResponse } from "node:http";
import { isAllowedHost, isLoopback, readCappedBody, requestHeaders } from "../intake.ts";
import type { Registry } from "../registry.ts";
import type { QuoteReader } from "./quote.ts";

/** The largest body the route reads. A lineage and an id fit many times over. */
export const MAX_LOOKUP_BODY_BYTES = 4_096;

/** The most lookups the route admits in any `LOOKUP_WINDOW_MS`, across the whole broker. */
export const MAX_LOOKUPS_PER_WINDOW = 30;

/** The window the lookup limit counts over. */
export const LOOKUP_WINDOW_MS = 60_000;

export const QUOTE_LOOKUP_PATH = "/quote/lookup";

export type QuoteRouteOptions = {
  /** The session a process token names, or null where the registry holds none for it. */
  registry: Pick<Registry, "current">;
  /** The reader's check, which never throws. */
  lookup: QuoteReader["lookup"];
  /** The clock the limit's window reads, in milliseconds. */
  now: () => number;
  log?: (message: string) => void;
};

function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(text),
  });
  response.end(text);
}

/**
 * Returns a handler that reports whether it took the request, so the caller can fall through to the
 * hook intake for everything else.
 */
export function createQuoteRoute(
  options: QuoteRouteOptions,
): (request: IncomingMessage, response: ServerResponse) => boolean {
  const log = options.log ?? ((): void => {});
  // When each admitted lookup arrived, oldest first. The window slides, so no burst at a window's
  // edge admits twice the limit, and the list never holds more than the limit.
  const admitted: number[] = [];

  /** Counts one lookup where the window has room for it, and answers whether it had. */
  function admit(): boolean {
    const at = options.now();
    while (admitted.length > 0 && at - admitted[0] >= LOOKUP_WINDOW_MS) admitted.shift();
    if (admitted.length >= MAX_LOOKUPS_PER_WINDOW) return false;
    admitted.push(at);
    return true;
  }

  return (request, response) => {
    if ((request.url ?? "/").split("?")[0] !== QUOTE_LOOKUP_PATH) return false;

    if (!isLoopback(request.socket.remoteAddress) || !isAllowedHost(request.headers.host)) {
      send(response, 403, { error: "loopback only" });
      return true;
    }

    const processToken = requestHeaders(request)("x-channel-process-token")?.trim() ?? "";
    if (processToken === "") {
      send(response, 400, { error: "missing X-Channel-Process-Token" });
      return true;
    }

    if (request.method !== "POST") {
      send(response, 405, { error: "method not allowed" });
      return true;
    }

    if (options.registry.current(processToken) === null) {
      send(response, 403, { error: "the token names no session this broker holds" });
      return true;
    }

    // Counted before the body is read, so a refused lookup costs no read and every admitted one
    // counts, whatever its body or its answer.
    if (!admit()) {
      send(response, 429, { error: "too many lookups" });
      return true;
    }

    // A declared length past the cap is refused before any read, as the door refuses one.
    const declared = request.headers["content-length"];
    if (declared !== undefined && /^\d+$/.test(declared) && Number(declared) > MAX_LOOKUP_BODY_BYTES) {
      send(response, 413, { error: "body too large" });
      return true;
    }

    void (async () => {
      try {
        // Past the cap the reader drains up to its drain limit, so the caller reads the 413; past
        // that limit it drops the connection, and there is no one to answer.
        const read = await readCappedBody(request, MAX_LOOKUP_BODY_BYTES);
        if (!("body" in read)) {
          if (!read.destroyed) send(response, 413, { error: "body too large" });
          return;
        }
        let payload: unknown;
        try {
          payload = JSON.parse(read.body);
        } catch {
          send(response, 400, { error: "body is not valid JSON" });
          return;
        }
        if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
          send(response, 400, { error: "body is not a JSON object" });
          return;
        }
        const { lineage, messageId } = payload as Record<string, unknown>;
        if (typeof lineage !== "string" || typeof messageId !== "string") {
          send(response, 400, { error: "lineage and messageId must each be a string" });
          return;
        }
        const answer = await options.lookup(lineage, messageId);
        // A caller gone while the lookup ran is answered nothing.
        if (response.destroyed) return;
        send(response, 200, answer);
      } catch (error) {
        // A caller gone mid-read ends the read with an error, and a closed response is answered
        // nothing. The log line names the error's kind and never its message.
        if (!response.headersSent && !response.destroyed) send(response, 500, { error: "the request failed" });
        log(`quote: the ${QUOTE_LOOKUP_PATH} route failed: ${error instanceof Error ? error.name : "a thrown value"}`);
      }
    })();
    return true;
  };
}
