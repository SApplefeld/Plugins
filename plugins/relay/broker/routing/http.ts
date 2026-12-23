// The loopback routes the relay speaks, alongside the hook intake on the same listener.
//
//   GET /relay/stream
//     X-Channel-Process-Token: the CHANNEL_PROCESS_TOKEN the launch wrapper minted
//     X-Channel-Session-Name:  the CHANNEL_SESSION human name (optional)
//     X-Channel-Lineage:       the CHANNEL_LINEAGE stable name (optional)
//        The two optional headers are the ones a SessionStart post carries, read through the hook
//        intake's own reader and kept on the attachment. They are used only where the session's
//        SessionStart never reached the broker and it is registered from a later post, and they
//        authorize nothing: a pipe holder already holds the token.
//     -> 200, newline-delimited JSON, held open for the life of the Claude Code process.
//        The first line is a `hello` carrying the reply key. Each later line is a RelayEvent.
//        The response closing, and staying closed, is the session's death signal.
//     -> 200 with one line, {"type": "refused", "reason": "already attached" | "too many relays"},
//        and then the end of the response, when this token already holds a pipe or the broker is
//        at its relay ceiling.
//
//   Every POST route below refuses a declared length past the cap with a 413 before it reads, and
//   reads any other body through `readCappedBody`: one past the cap is a 413, and one past four times
//   the cap has its connection dropped with no answer.
//
//   POST /relay/reply
//     X-Channel-Process-Token: the same token
//     X-Channel-Reply-Key:     the key the stream's `hello` carried
//     body: {"text": "...", "file": "<absolute path>", "mentions": ["<display name>", ...]}, the
//        file and the mentions each optional and left off when none; a mention is a display name
//        the router resolves against this host's allowlist
//     body: {"noted": true} and no other key, a turn closed with nothing to say: the router marks
//        every message picked up and not yet answered or noted, and posts nothing
//     -> 200 {"status": "noted" | "no-session" | "no-thread"} for a noted body, as one finished
//        response with no early head and no heartbeat, since it waits on no post
//     -> 200 {"status": "sent" | "no-session" | "no-thread" | "failed" | "file-refused" |
//        "unconfirmed"}, with the head written before the run starts and a newline heartbeat
//        every REPLY_HEARTBEAT_MS until it resolves. An unconfirmed body means the run threw, or
//        Discord may have taken the reply's first message and its answer was lost or was a 5xx, so
//        some of it may have posted. A file-refused body carries the "reason" sentence the
//        relay shows the model and the "cause" word it was refused for, and means nothing was
//        posted. A sent body may
//        carry "unresolved", the mentions that matched no single roster member, and "quieted": true where the
//        thread's ping window quieted the pings; each is left off when it has nothing to say.
//        The outcome rides the body alone, because the status line is on the wire long before the
//        outcome is known; the heartbeats are insignificant leading whitespace to the JSON parser
//        at the other end, and they are what the relay's idle timer measures instead of run length.
//        A caller that is already gone gets no head and no heartbeat: the run goes ahead and its
//        outcome is logged, since nothing written to a closed connection reaches anyone.
//     -> 403 when the key does not match the pipe currently held for that token
//     -> 400 or 413 on a body that is unreadable, past the cap, carries a file that is not a
//        string, or carries mentions that are not a list of non-blank names inside the reply
//        tool's count and length bounds, each decided before the head. So is a noted that is not
//        a boolean, and a true noted beside a text, file or mentions key, whatever the key holds
//
//   POST /relay/permission
//     the same two headers
//     body: {"request_id": "abcde", "tool_name": "...", "description": "...", "input_preview": "...",
//            "again": true}, where `again`, true only as the boolean true, marks an offer the relay
//            already made on its current stream connection
//     -> 200 {"status": "received" | "later" | "dropped"}: received means the prompt is open and its
//        verdict will come down the stream, later means it was not taken now and an offer made
//        again can succeed, and dropped means no offer of it can ever succeed
//     -> 403 on the same terms as a reply
//
//     The verdict does not come back on this response. It arrives whenever the operator answers,
//     down the stream as a `permission` event, because the answer can be minutes away and a
//     request held open that long is a socket the relay's own read timeout would drop.
//
//   POST /relay/restart
//     the same two headers, and no body: whatever arrives is read under the cap and discarded
//     -> 200 {"status": "restarting"} or {"status": "refused", "reason": "..."}
//     -> 403 on the same terms as a reply
//
//     The restart begins only once this response has finished, so the answer is on the wire before
//     the broker stops and closes every connection, this one included. A caller left hanging would
//     read a restart as a failure and ask again.
//
//   POST /relay/announce
//     the same two headers
//     body: {"sessionId": "...", "cwd": "<absolute path>"}, the session id and the launch folder
//        the relay read from Claude Code's file for its process, the folder left off when the
//        relay read none
//     -> 200 {"status": "registered" | "filled" | "held" | "refused"}: a record was created for
//        the session, a record took its launch directory, nothing changed because the token's
//        records stand as they are, or the session named is one another process token holds
//     -> 400 when the body is not JSON or names no usable sessionId
//     -> 403 on the same terms as a reply
//
//     A session whose SessionStart never reached the broker and which posts nothing is registered
//     from this, since its relay is the one part of it that runs on its own clock. The name and
//     the lineage of the record come from the stream's own headers, never from this body.
//
// Two things about that shape are deliberate. The body carries no chat_id: routing by session is
// the design, and the way to make that true rather than merely intended is to give the wire no
// field to route by. And the reply key exists because a process token is not a credential: every
// shell subprocess a session spawns inherits it, so without the key any of them could post into the
// operator's thread as Claude. The key is issued per attachment and only ever written down the
// pipe, so presenting it means holding the pipe. A permission request is held to the same bar for
// a sharper reason: it rings the operator's phone and asks for a yes.
//
// Both guards the hook intake applies are applied here too, before anything is read: the socket
// peer must be loopback, and the Host header must name a loopback name, which is what closes DNS
// rebinding. They are re-checked rather than shared with the intake handler because these routes
// are composed in front of it and would otherwise be reachable without either.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { RestartAnswer } from "../index.ts";
import { isMentionList } from "../../relay/protocol.ts";
import { isAllowedHost, isLoopback, readCappedBody, requestHeaders, sessionIdentity } from "../intake.ts";
import type { AnnounceResult } from "../intake.ts";
import type { PermissionDesk } from "../security/permission.ts";
import type { OutboundRouter } from "./outbound.ts";
import type { RelayConnection, RelayEvent, RelayHub } from "./relays.ts";

/**
 * Most unwritten bytes a held-open stream may accumulate before it is treated as dead.
 *
 * A relay that attaches and stops reading would otherwise grow the broker's heap without bound:
 * `write` buffers in userspace once the kernel's send buffer fills and reports it only through a
 * return value. One event is a few hundred bytes, so this is a long way past any real backlog.
 */
const MAX_QUEUED_BYTES = 1 << 20;

/** The 400 for a `noted` that is not a boolean, told apart from the words refusal below. */
export const NOTED_SHAPE_ERROR = "noted is not a boolean";

/** The 400 for a true `noted` beside a text, file or mentions key. */
export const NOTED_WORDS_ERROR = "a noted body carries no text, file or mentions";

export type RelayRoutesOptions = {
  relays: RelayHub;
  outbound: OutboundRouter;
  /**
   * The asking half of the permission desk and nothing else. This layer is what a local process
   * holding a pipe talks to, so handing it the answering half would put the ability to resolve a
   * prompt behind the pipe: a verdict is the operator's, and it arrives over Discord.
   */
  permissions: Pick<PermissionDesk, "request">;
  /**
   * Asks the broker to restart on behalf of the process holding the pipe. It takes the process
   * token and nothing else: naming the session behind it is the broker's, which is the one place
   * the token is ever resolved to a session, so this layer never reads the registry to do it.
   */
  restart: (processToken: string) => RestartAnswer;
  /**
   * Decides the announcement a relay makes of its session, on behalf of the process holding the
   * pipe. It takes the process token and the parsed body's fields unread: which field names the
   * session, and whether the folder beside it may be kept, are the intake's to read, through the
   * readers a hook post's fields go through. It answers one of the four statuses, or the mark that
   * the body named no usable session.
   */
  announce: (processToken: string, fields: Record<string, unknown>) => AnnounceResult;
  /** Hard cap on a reply body. A reply longer than a Discord message cannot be posted anyway. */
  maxBodyBytes: number;
  /**
   * How long a stream may go with no traffic at all before the broker drops it. The heartbeat is
   * traffic, so this only fires on a pipe that is already gone, and it is what stops a half-open
   * socket from holding a process token against the relay trying to reconnect on it.
   */
  streamIdleMs: number;
  /**
   * How often a reply whose run is still in flight is fed a newline, so the relay's idle timer on
   * that response measures whether the broker is still alive rather than how long the run takes.
   * Derived from the relay's own idle window where that window is defined, since the two processes
   * cannot see each other. Nothing on this side checks the value against that window.
   */
  replyHeartbeatMs: number;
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

function header(request: IncomingMessage, name: string): string | null {
  const value = request.headers[name];
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

/** The held-open response, as the hub sees it. */
function connectionOver(response: ServerResponse): RelayConnection {
  return {
    send: (event: RelayEvent) => {
      if (response.writableEnded || response.destroyed) return false;
      // Backpressure is not death on its own: `write` returning false means the buffer is filling,
      // and the event is still queued. A buffer past the cap is a peer that has stopped reading,
      // which is death, and reporting it as such is what stops the heap growing behind it.
      if (response.writableLength > MAX_QUEUED_BYTES) return false;
      response.write(`${JSON.stringify(event)}\n`);
      return true;
    },
    close: () => {
      if (!response.writableEnded) response.end();
      response.destroy();
    },
  };
}

/**
 * Returns a handler that reports whether it took the request, so the caller can fall through to the
 * hook intake for everything else.
 */
export function createRelayRoutes(
  options: RelayRoutesOptions,
): (request: IncomingMessage, response: ServerResponse) => boolean {
  const log = options.log ?? ((): void => {});

  return (request, response) => {
    const route = (request.url ?? "/").split("?")[0];
    if (
      route !== "/relay/stream" &&
      route !== "/relay/reply" &&
      route !== "/relay/permission" &&
      route !== "/relay/restart" &&
      route !== "/relay/announce"
    ) {
      return false;
    }

    if (!isLoopback(request.socket.remoteAddress) || !isAllowedHost(request.headers.host)) {
      send(response, 403, { error: "loopback only" });
      return true;
    }

    const processToken = header(request, "x-channel-process-token");
    if (processToken === null) {
      send(response, 400, { error: "missing X-Channel-Process-Token" });
      return true;
    }

    if (route === "/relay/stream") {
      if (request.method !== "GET") {
        send(response, 405, { error: "method not allowed" });
        return true;
      }
      response.writeHead(200, {
        "content-type": "application/x-ndjson",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      // Without this a heartbeat sits in the kernel's Nagle buffer, and the relay's own read
      // timeout is what would fire rather than the ping arriving.
      request.socket.setNoDelay(true);
      response.flushHeaders();

      // What the relay named for its session, through the reader the hook route reads the same two
      // headers with, so a name is cleaned and bounded once whichever request carried it.
      const attached = options.relays.attach(
        processToken,
        connectionOver(response),
        sessionIdentity(requestHeaders(request)),
      );
      if (!attached.attached) {
        // Reported over a 200 that then closes, because the headers are already on the wire: the
        // stream had to be opened before the hub could be asked, or a refused attach would leave
        // the relay waiting on a response that never came.
        response.end(`${JSON.stringify({ type: "refused", reason: attached.reason })}\n`);
        return true;
      }
      // Any write resets this, and the heartbeat is a write, so it fires only on a pipe that has
      // stopped moving in both directions.
      response.setTimeout(options.streamIdleMs, () => {
        log("relay: a stream went idle past its timeout and was dropped");
        response.destroy();
      });
      // Both, because either end can be the one that goes: the request closes when the relay
      // process dies, and the response closes when the broker itself drops the pipe.
      request.on("close", attached.detach);
      response.on("close", attached.detach);
      log("relay: a relay attached");
      return true;
    }

    if (request.method !== "POST") {
      send(response, 405, { error: "method not allowed" });
      return true;
    }

    // Checked before the body is read. Knowing the process token is not standing to write into the
    // operator's thread as Claude, or to ring their phone; holding the pipe is.
    const replyKey = header(request, "x-channel-reply-key");
    if (replyKey === null || !options.relays.holdsPipe(processToken, replyKey)) {
      log(`relay: refused a post to ${route} that did not come from the attached pipe`);
      send(response, 403, { error: "the reply key does not match the attached relay" });
      return true;
    }

    // A declared length past the cap is refused before any read, and Node then discards the body.
    // The relay declares every length and posts over kept-alive connections, so a refusal that left
    // the body unread would hold up its next post and lose it.
    const declared = request.headers["content-length"];
    if (declared !== undefined && Number(declared) > options.maxBodyBytes) {
      send(response, 413, { error: "body too large" });
      return true;
    }

    void (async () => {
      const read = await readCappedBody(request, options.maxBodyBytes);
      if (!("body" in read)) {
        // Past the reader's drain limit the connection is gone, and there is no one to answer.
        if (!read.destroyed) send(response, 413, { error: "body too large" });
        return;
      }
      const { body } = read;

      if (route === "/relay/restart") {
        // The body is read and dropped above rather than parsed: the request carries nothing, and
        // a route that demanded JSON would refuse the empty body a bare POST sends.
        //
        // A caller gone while its body was read is not asked for, since an answer nobody can
        // receive restarts nothing.
        if (response.destroyed) {
          log("relay: a restart's caller hung up before it was decided, so nothing restarts");
          return;
        }
        const answer = options.restart(processToken);
        if (!answer.accepted) {
          log(`relay: refused a restart asked through a pipe: ${answer.reason}`);
          send(response, 200, { status: "refused", reason: answer.reason });
          return;
        }
        // Begun from `finish`, which fires once the whole answer has been handed to the socket,
        // and never from `end()`, which only queues it: the stop closes every connection, this one
        // included, and a caller that never got its answer reads the restart as a failure. A
        // caller gone before the answer finished never begins it, so an answer nobody received
        // restarts nothing, and the next ask is decided on its own merits.
        response.on("finish", () => {
          answer.begin().catch((error: unknown) => {
            log(`relay: the restart asked through a pipe failed: ${String(error)}`);
          });
        });
        response.on("close", () => {
          if (!response.writableFinished) {
            log("relay: a restart was accepted but its caller hung up before the answer, so nothing restarts");
          }
        });
        send(response, 200, { status: "restarting" });
        return;
      }

      let payload: unknown;
      try {
        payload = JSON.parse(body);
      } catch {
        send(response, 400, { error: "body is not valid JSON" });
        return;
      }
      const fields =
        typeof payload === "object" && payload !== null && !Array.isArray(payload)
          ? (payload as Record<string, unknown>)
          : {};

      if (route === "/relay/announce") {
        // A body naming no usable session is a final answer and not a retry: the relay stops
        // announcing on a 400 for the connection it holds, so a session id the broker cannot use
        // is not asked for every half minute.
        const answer = options.announce(processToken, fields);
        if (answer === "no-session-id") {
          send(response, 400, { error: "body has no sessionId" });
          return;
        }
        send(response, 200, { status: answer });
        return;
      }

      if (route === "/relay/permission") {
        const request_id = fields.request_id;
        const tool_name = fields.tool_name;
        if (typeof request_id !== "string" || typeof tool_name !== "string") {
          send(response, 400, { error: "body has no request_id and tool_name" });
          return;
        }
        // The two descriptive fields are optional on the wire. They are written by a tool and are
        // the parts most likely to be missing or malformed, and a prompt that arrives without them
        // is still a prompt the session is parked on: refusing it would park the session for good.
        // `again` marks an offer the relay already made on this stream connection, and counts only
        // as the boolean true: any other value is a first offer, whose refusal is logged.
        const answer = await options.permissions.request(
          processToken,
          {
            requestId: request_id,
            toolName: tool_name,
            description: typeof fields.description === "string" ? fields.description : "",
            inputPreview: typeof fields.input_preview === "string" ? fields.input_preview : "",
          },
          fields.again === true,
        );
        // Reported honestly rather than always as taken. A relay waits for the verdict on a prompt
        // it was told was received, offers one it was told `later` again, and forgets one it was
        // told `dropped`. `dropped` keeps the name a relay built before `later` existed reads as
        // not taken, and such a relay reads `later` the same way.
        send(response, 200, {
          status: answer === "taken" ? "received" : answer === "later" ? "later" : "dropped",
        });
        return;
      }

      // Read before the text is asked for, since a noted close carries none. The relay sends
      // {"noted": true} and no other key, so a body of any other shape came from a caller that
      // went around it. This route forgives nothing there: a words key beside a true `noted`,
      // whatever it holds, is a malformed body, and so is a `noted` that is not a boolean, so no
      // words are posted or dropped on a guess at what the caller meant. A false `noted` is the
      // same as none and the body runs as a reply.
      const noted = fields.noted;
      if (noted !== undefined && typeof noted !== "boolean") {
        send(response, 400, { error: NOTED_SHAPE_ERROR });
        return;
      }
      if (noted === true) {
        if (["text", "file", "mentions"].some((key) => Object.hasOwn(fields, key))) {
          send(response, 400, { error: NOTED_WORDS_ERROR });
          return;
        }
        // Sent whole, with no early head and no heartbeat: the close waits on no post, so its
        // outcome is known before anything is written.
        send(response, 200, options.outbound.noted(processToken));
        return;
      }

      const text = fields.text;
      if (typeof text !== "string") {
        send(response, 400, { error: "body has no text string" });
        return;
      }
      // Optional, and handed on unread when present: whether the path is absolute, local and
      // inside the session's directory is the router's to decide, since only it knows the session.
      // A present field of the wrong shape is a malformed body, refused before the head like one
      // with no text.
      const file = fields.file;
      if (file !== undefined && typeof file !== "string") {
        send(response, 400, { error: "file is not a string" });
        return;
      }
      // Optional on the same terms as the file: which names match an account on this host's
      // allowlist is the router's to decide, and only the shape is judged here, by the relay's own
      // check, so a caller that went around the relay meets the same count and length bounds. A
      // present field outside that shape is a malformed body and refused before the head.
      const mentions = fields.mentions;
      if (mentions !== undefined && !isMentionList(mentions)) {
        send(response, 400, { error: "mentions is not a list of display names in bounds" });
        return;
      }

      // The head goes out before the run does. A reply waits on its thread's ordering chain and
      // nothing bounds what is queued ahead of it, so a route that wrote nothing until the run
      // resolved would leave the relay's timer measuring that queue: the reply is reported
      // unconfirmed while its messages are still going up. What this costs is the status line, which is
      // committed before the outcome is known, so every outcome from here on rides the body.
      // Skipped whole when the caller is already gone. A destroyed response has emitted its `close`
      // already, so there is nothing left for a head to reach and nothing the listener below could
      // hear that would clear the interval. The run still goes ahead, because a reply the broker
      // accepted is a reply the operator is owed, and its outcome is logged where it lands.
      let heartbeat: NodeJS.Timeout | null = null;
      if (!response.writableEnded && !response.destroyed) {
        response.writeHead(200, { "content-type": "application/json" });
        // Without this a one-byte heartbeat sits in the kernel's Nagle buffer and the relay's idle
        // timer is what fires rather than the beat arriving.
        request.socket.setNoDelay(true);
        response.flushHeaders();
        // Insignificant leading whitespace to the JSON parser reading this body, and traffic to the
        // socket the relay times out on, which is the whole of what a heartbeat here has to be.
        const beating = setInterval(() => {
          if (response.writableEnded || response.destroyed) return;
          response.write("\n");
        }, options.replyHeartbeatMs);
        heartbeat = beating;
        // The relay destroys this socket when its own ceiling on one reply runs out, which happens
        // while the run still has messages to post. Without this the interval outlives the response.
        response.on("close", () => clearInterval(beating));
      }

      const result = await options.outbound.reply(processToken, text, file, mentions).finally(() => {
        if (heartbeat !== null) clearInterval(heartbeat);
      });
      // A run paces itself and can outlive the relay's wait for it, and the relay destroys the
      // socket when that wait runs out. Nothing written to a connection that is gone reaches
      // anyone, so the outcome is logged instead of sent. It is the outcome rather than a note that
      // the run finished, because the relay's ceiling tells the model not to send the message
      // again: this line is the only place a reply that failed after its caller left is ever
      // reported, to anyone. The status and its cause are the whole of it, the way every line here
      // carries cause and never the message. A refused file is logged by its cause word and never
      // its reason, since the reason names the session's own directory for `outside`, which this
      // line must never print.
      if (response.writableEnded || response.destroyed) {
        const cause =
          result.status === "failed" || result.status === "unconfirmed"
            ? `: ${result.error}`
            : result.status === "file-refused"
              ? `: ${result.cause}`
              : "";
        log(
          `relay: a ${route} run settled ${result.status} after its caller had closed the ` +
            `connection${cause}`,
        );
        return;
      }
      response.end(JSON.stringify(result));
    })().catch((error: unknown) => {
      // Everything still open is answered, because a caller left holding a response nothing ends
      // waits out its whole ceiling on a request that is already over. Which shape the answer takes
      // depends on whether the head has gone: the reply route commits its 200 before the run, so
      // its failures ride the body the way the run's own do, and a route that has written nothing
      // yet still reports a 500. A run that threw may have posted some of the reply first, so its
      // answer is `unconfirmed` rather than `failed`, which would have the session send it all again.
      if (!response.writableEnded && !response.destroyed) {
        if (response.headersSent) {
          response.end(JSON.stringify({ status: "unconfirmed", error: "the request failed" }));
        } else {
          send(response, 500, { error: "the request failed" });
        }
      }
      log(`relay: the ${route} route failed: ${String(error)}`);
    });
    return true;
  };
}
