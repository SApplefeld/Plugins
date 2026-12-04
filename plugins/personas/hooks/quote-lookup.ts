// quote-lookup.ts: the Channels broker's reading of one operator message, for
// an inbox record that cites one. The receiving plugin sends the sender's
// channel lineage and the cited message id to POST /quote/lookup on the
// broker's loopback port, with this session's process token, and trusts only
// a well-formed answer: anything on that port could answer in the broker's
// place.
//
// The answer is the broker's JSON body on a 200, in one of two forms, each
// holding exactly its keys and no other. A success holds `verified` (true),
// `source` (`discord` or `page`), `lineage`, `at`, `editedAt` (a time or
// null), `text`, `files` (a whole number) and `repliedTo`. `repliedTo` is
// null, the object { "gone": true }, or an object holding exactly `author`,
// `fromSelf` (a boolean), `at`, `editedAt`, `text` and `files`. A failure
// holds `verified` (false) and `reason`, one of the seven reasons below. A
// time is an ISO 8601 UTC string whose date and clock read back unchanged
// through Date, so a February 30th is refused rather than rolled over.
//
// Each text the answer carries is cut at 4,000 code points, and the result
// says which was cut: `textCut` on the success for its own text, and
// `textCut` on the replied-to object for that one's.
//
// Every other outcome is the failure `unavailable`: no token (no request is
// made), a fetch that rejects or throws, any status but 200, a body that is
// not JSON or not exactly the shape, a success for a lineage other than the
// one the request sent, and no answer within 7 seconds of the request's
// start. The 7 seconds bound the request, its fetch and its body's read, and
// not the token read before it. The host's fetch takes no timeout, so the
// request is raced against a sleep of that figure, as the relay adapter
// races its posts (hooks/relay-adapter.ts). The
// request's handlers are attached as it is made, so one abandoned by the race
// can neither reject out of anything nor change the result. A request that
// wins aborts the sleep, and a sleep the host cannot start reads as fired, so
// no lookup is unbounded. The function never throws to its caller.
//
// The token reaches one place, the X-Channel-Process-Token header, and this
// module writes no log line, so neither the token nor a message's text
// reaches a log from here. No `import $`: this module takes a Pick of the
// PluginHost hooks/index.ts builds over `$` in its top-level hostOf.

import type { PluginHost } from "./host";
import { headPoints } from "./agent-state";
import { BROKER_ORIGIN } from "./relay-adapter";

export type QuoteLookupHost = Pick<PluginHost, "fetch" | "sleep" | "getChannelProcessToken">;

// The broker's seven failure reasons, `unavailable` among them.
export type QuoteFailureReason = "bad-id" | "unknown-persona" | "not-found" | "bot-author" | "not-operator" | "too-old" | "unavailable";

export type QuoteFailure = { readonly verified: false; readonly reason: QuoteFailureReason };

// The message the quoted one replied to, as the broker read it.
export type QuoteRepliedMessage = {
  readonly author: string;
  readonly fromSelf: boolean;
  readonly at: string;
  readonly editedAt: string | null;
  readonly text: string;
  readonly textCut: boolean;
  readonly files: number;
};

export type QuoteSuccess = {
  readonly verified: true;
  readonly source: "discord" | "page";
  readonly lineage: string;
  readonly at: string;
  readonly editedAt: string | null;
  readonly text: string;
  readonly textCut: boolean;
  readonly files: number;
  readonly repliedTo: null | { readonly gone: true } | QuoteRepliedMessage;
};

export type QuoteAnswer = QuoteSuccess | QuoteFailure;

const LOOKUP_PATH = "/quote/lookup";

// The plugin's wait for the broker, whose own bound is 3 seconds for each of
// at most two reads.
const LOOKUP_RACE_MS = 7_000;

// The longest text the result carries, in code points.
const QUOTE_TEXT_MAX_POINTS = 4_000;

const FAILURE_REASONS: ReadonlySet<string> = new Set(["bad-id", "unknown-persona", "not-found", "bot-author", "not-operator", "too-old", "unavailable"]);
const SUCCESS_KEYS = ["verified", "source", "lineage", "at", "editedAt", "text", "files", "repliedTo"];
const FAILURE_KEYS = ["verified", "reason"];
const REPLIED_KEYS = ["author", "fromSelf", "at", "editedAt", "text", "files"];
const GONE_KEYS = ["gone"];

// The broker's reading of the message `messageId` on the thread `lineage`
// names, or the failure `unavailable` wherever no well-formed answer came. A
// success answers for the lineage it names, so one naming another thread is
// no answer to this request.
export async function lookupQuote(host: QuoteLookupHost, lineage: string, messageId: string): Promise<QuoteAnswer> {
  try {
    const token = await host.getChannelProcessToken();
    if (typeof token !== "string" || token.trim() === "") return unavailable();
    const answer = await raced(host, token, JSON.stringify({ lineage, messageId }));
    return answer.verified && answer.lineage !== lineage ? unavailable() : answer;
  } catch {
    return unavailable();
  }
}

// The request raced against its sleep. The request's chain ends in a catch,
// so it settles with an answer whether it wins, loses or throws.
async function raced(host: QuoteLookupHost, token: string, body: string): Promise<QuoteAnswer> {
  const request: Promise<QuoteAnswer> = Promise.resolve()
    .then(() => host.fetch(BROKER_ORIGIN + LOOKUP_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Channel-Process-Token": token },
      body,
    }))
    .then(answerOf, unavailable)
    .catch(unavailable);
  const stop = new AbortController();
  const timer: Promise<QuoteAnswer> = Promise.resolve()
    .then(() => host.sleep(LOOKUP_RACE_MS, stop.signal))
    .then(unavailable, unavailable);
  try {
    return await Promise.race([request, timer]);
  } finally {
    stop.abort();
  }
}

// The answer a response carries, or `unavailable`. Every host call is an op
// event a co-loaded hook may answer with a value of its own, so the members
// are read under a guard.
function answerOf(res: unknown): QuoteAnswer {
  try {
    if (!isRecord(res) || res.status !== 200 || typeof res.text !== "string") return unavailable();
    return shapedAnswer(JSON.parse(res.text)) ?? unavailable();
  } catch {
    return unavailable();
  }
}

// A body of exactly one of the two forms, built afresh with the texts cut,
// or null.
function shapedAnswer(body: unknown): QuoteAnswer | null {
  if (!isRecord(body)) return null;
  if (body.verified === false) {
    if (!hasExactKeys(body, FAILURE_KEYS)) return null;
    const reason = body.reason;
    if (typeof reason !== "string" || !FAILURE_REASONS.has(reason)) return null;
    return { verified: false, reason: reason as QuoteFailureReason };
  }
  if (body.verified !== true || !hasExactKeys(body, SUCCESS_KEYS)) return null;
  const { source, lineage, at, editedAt, text, files } = body;
  if (source !== "discord" && source !== "page") return null;
  if (typeof lineage !== "string" || !isUtcTime(at) || !isTimeOrNull(editedAt) || typeof text !== "string" || !isCount(files)) return null;
  const repliedTo = shapedRepliedTo(body.repliedTo);
  if (repliedTo === undefined) return null;
  const cut = headPoints(text, QUOTE_TEXT_MAX_POINTS);
  return { verified: true, source, lineage, at, editedAt, text: cut, textCut: cut !== text, files, repliedTo };
}

// The replied-to value in one of its three forms, or undefined where it is
// none of them.
function shapedRepliedTo(value: unknown): QuoteSuccess["repliedTo"] | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  if (hasExactKeys(value, GONE_KEYS)) return value.gone === true ? { gone: true } : undefined;
  if (!hasExactKeys(value, REPLIED_KEYS)) return undefined;
  const { author, fromSelf, at, editedAt, text, files } = value;
  if (typeof author !== "string" || typeof fromSelf !== "boolean" || !isUtcTime(at) || !isTimeOrNull(editedAt) || typeof text !== "string" || !isCount(files)) return undefined;
  const cut = headPoints(text, QUOTE_TEXT_MAX_POINTS);
  return { author, fromSelf, at, editedAt, text: cut, textCut: cut !== text, files };
}

// Whether the object's own keys are exactly `keys`, none missing and no other.
function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

// An ISO 8601 UTC time, `Z` or `+00:00`, whose date and clock read back
// unchanged through Date.
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|\+00:00)$/;

function isUtcTime(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_TIME.test(value)) return false;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19);
}

function isTimeOrNull(value: unknown): value is string | null {
  return value === null || isUtcTime(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function unavailable(): QuoteFailure {
  return { verified: false, reason: "unavailable" };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
