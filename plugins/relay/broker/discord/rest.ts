// The one file that touches discord.js. Everything above it works against `RawRequest`, so the
// surfaces, the budget, and the wire shapes are all testable without the library, a token, or a
// network.
import { AsyncLocalStorage } from "node:async_hooks";
import { DefaultRestOptions, DiscordAPIError, REST, RateLimitError, RequestMethod } from "discord.js";
import { usableWaitMs } from "./adapter.ts";
import type { RawRequest, RawResult } from "./adapter.ts";

/**
 * Error text safe to log. Only the message is taken: a stack or a serialized request object can
 * carry the Authorization header, and this string ends up in the broker's log file. Exported so
 * every other Discord-adjacent catch block that logs a transport error uses this instead of
 * `String(error)`, which for a discord.js error can carry the request object.
 */
export function describe(error: unknown): string {
  return error instanceof Error ? error.message : "unknown transport error";
}

/**
 * What the tries of one request have come to so far. The client sends one request up to four times
 * and reports the last try alone, so a post Discord took on the first try can end in an error that
 * says the connection never opened. The store is per request, so requests in flight together never
 * mark each other.
 */
const tries = new AsyncLocalStorage<{ unanswered: boolean }>();

/**
 * True when a try's connection never opened, so Discord cannot have taken anything: the name did
 * not resolve, or the connect itself failed or timed out. Everything else counts as sent, because
 * the error does not say how far the request got. That takes in a failed TLS handshake, on the side
 * that has nobody resend words already in a thread. A host with several addresses reports one error
 * holding one per address, and it never opened only where none of them did.
 */
function neverOpened(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, syscall, errors } = error as { code?: unknown; syscall?: unknown; errors?: unknown };
  if (Array.isArray(errors) && errors.length > 0) return errors.every(neverOpened);
  return syscall === "connect" || syscall === "getaddrinfo" || code === "UND_ERR_CONNECT_TIMEOUT";
}

async function readBody(response: { text: () => Promise<string> }): Promise<unknown> {
  const text = await response.text();
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * A request function over discord.js's REST client.
 *
 * Two things about how it is configured are load-bearing. `rejectOnRateLimit` makes the client
 * throw instead of waiting out a bucket: left at its default it would sleep and then send, turning
 * a rename this broker decided to drop into one that lands minutes late painting a state that
 * stopped being true. And `queueRequest` is used rather than the convenience verbs because it
 * returns the response itself, headers included, and the headers are the only source of truth for
 * a rename budget Discord does not document.
 */
/** The library's own verb for each verb the routes above this file name. */
const VERBS = {
  GET: RequestMethod.Get,
  POST: RequestMethod.Post,
  PUT: RequestMethod.Put,
  PATCH: RequestMethod.Patch,
  DELETE: RequestMethod.Delete,
} as const;

/**
 * What the client threw, as the result the adapter classifies. Separate from the request function
 * so it can be driven with a constructed error: the request function itself needs a real client.
 */
export function outcomeOfError(error: unknown): RawResult {
  // RateLimitError reports its wait in milliseconds. It is held to the same shape a wait read
  // off a response header is held to, because it reaches the same budget and the same retry
  // loop: the library's field is typed a number and nothing about the value behind it is this
  // process's to assume.
  if (error instanceof RateLimitError) {
    return { kind: "rate-limited", retryAfterMs: usableWaitMs(error.retryAfter) };
  }
  // The client throws on a 4xx rather than returning the response, so the status is put back
  // where the adapter classifies every other one, and Discord's parsed error body rides with it so
  // the adapter can name the reason the request was refused. A 401 is the case that matters: it is
  // the only failure no retry can fix, and the client discards the token when it sees one.
  if (error instanceof DiscordAPIError) {
    return { kind: "response", status: error.status, header: () => null, body: error.rawError };
  }
  return { kind: "failed", error: describe(error) };
}

/**
 * What `queueRequest` is handed for one request. Separate from the request function so the
 * absent-key discipline is testable without a client.
 *
 * `body` is left off the verbs that carry none rather than sent as an empty object: a body on a GET
 * or a DELETE is a request shape the route does not define. `files` is left off the same way, so a
 * post with no file hands the library exactly the request it was handed before files existed. Each
 * file maps to the library's `RawFile` (`name`, `data`, `contentType`).
 */
export function queueInputOf(input: Parameters<RawRequest>[0]) {
  return {
    fullRoute: input.route as `/${string}`,
    method: VERBS[input.method],
    body: input.body,
    ...(input.files === undefined
      ? {}
      : {
          files: input.files.map(({ name, data, contentType }) => ({ name, data, contentType })),
        }),
  };
}

/**
 * `retries` is how many times the client sends a request again after a 5xx answer or a timeout,
 * the library's own default where absent. A caller that waits on one answer within a bound of its
 * own builds its request with 0, so one call sends one request. `timeout` is how many milliseconds
 * the client lets one request run before it cancels it, the library's own default where absent.
 *
 * A request that did not succeed carries `unanswered` where Discord may have acted on it all the
 * same: a try was sent and got no answer, a try was answered with a 5xx, or a success's body was
 * lost on the way.
 */
export function createRestRequest(token: string, options: { retries?: number; timeout?: number } = {}): RawRequest {
  const send = DefaultRestOptions.makeRequest;
  const rest = new REST({
    version: "10",
    rejectOnRateLimit: () => true,
    makeRequest: async (url, init) => {
      const tried = tries.getStore();
      try {
        const response = await send(url, init);
        if (tried !== undefined && response.status >= 500) tried.unanswered = true;
        return response;
      } catch (error) {
        if (tried !== undefined && !neverOpened(error)) tried.unanswered = true;
        throw error;
      }
    },
    ...(options.retries === undefined ? {} : { retries: options.retries }),
    ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
  }).setToken(token);

  return async ({ route, method, body, files }) => {
    const tried = { unanswered: false };
    try {
      const response = await tries.run(tried, () =>
        rest.queueRequest(queueInputOf({ route, method, body, files })),
      );
      // The client throws a 4xx and a last 5xx, so this is a success or, rarely, a redirect. The mark
      // of an earlier try is kept for the redirect alone. A body that fails to read from here on is
      // that of a request Discord answered.
      const redirected = response.status >= 300 && tried.unanswered;
      tried.unanswered = true;
      return {
        kind: "response",
        status: response.status,
        header: (name) => response.headers.get(name),
        body: await readBody(response),
        ...(redirected ? { unanswered: true } : {}),
      };
    } catch (error) {
      const outcome = outcomeOfError(error);
      return tried.unanswered ? { ...outcome, unanswered: true } : outcome;
    }
  };
}
