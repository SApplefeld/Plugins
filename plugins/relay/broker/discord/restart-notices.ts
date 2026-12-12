// The restart line's memory: for each thread, the ids of the restart lines this broker posted there
// and has not yet deleted, so a rebind that posts a new line deletes the earlier ones by id and the
// thread keeps only the latest.
//
// Kept apart from the thread bindings: a binding belongs to the surface, which never posts, and the
// restart line belongs to the caller that posts it. The entries are written whole to one file after
// each change, by the same temp-file-and-rename writer the registry snapshot uses, and read once at
// broker start. A file that is unreadable or of the wrong shape reads as no entries rather than
// refusing to start: what that costs is a stray restart line per thread, never a dead broker.
//
// A thread with no record of a whole read has its history read once, at its next rebind, so the
// restart lines no entry holds go too. That read is the one place the broker
// reads a message's content to decide a delete, and it decides by equality alone: a message is
// deleted only where this bot wrote it in that thread, it carries no attachment or embed, and its
// whole content equals the restart line the rebind has just posted, as Discord returned that line.
// The read proves itself first, since a bot refused the history is answered an empty list: its
// first page must hold the line just posted as the newest such message, or nothing it found is
// deleted. A thread read whole carries a mark in its entry and is never read again.
//
// A Discord delete cannot be undone, so every id this module sends to one came back from a post of
// the restart line, from its own file or from that read, and each is checked against `SNOWFLAKE`
// before it is used, because it is placed in a request path.
import { readFileSync } from "node:fs";
import { writeSnapshot } from "../persistence.ts";
import { postThroughRateLimits } from "../routing/outbound.ts";
import type { PostClock } from "../routing/outbound.ts";
import { SNOWFLAKE } from "../security/senders.ts";
import type { Budget } from "./budget.ts";
import { HISTORY_PAGE_SIZE } from "./transport.ts";
import type { CallOutcome, HistoryMessage, ThreadHistoryReader, ThreadMessageDeleter } from "./transport.ts";

const FORMAT_VERSION = 1;

/**
 * Each thread's restart line ids, oldest first. The last is the line the thread shows now, and every
 * one before it is an earlier line whose delete is still owed.
 */
export type RestartNoticeEntries = Map<string, string[]>;

/**
 * The threads whose history was read whole, each of which holds an entry. Kept beside the entries
 * and written with them, as an optional `read` field on the thread, so a file without the field
 * reads as threads not yet read.
 */
export type RestartNoticeReads = Set<string>;

type Snapshot = {
  version: number;
  threads: { threadId: string; messageIds: string[]; read?: boolean }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isThread(value: unknown): value is Snapshot["threads"][number] {
  return (
    isRecord(value) &&
    typeof value.threadId === "string" &&
    Array.isArray(value.messageIds) &&
    value.messageIds.every((id) => typeof id === "string")
  );
}

/**
 * Reads the entries a previous broker run wrote. No file is the normal first boot and reads as none
 * without a word; an unreadable file, one that is not JSON and one of another shape each read as none
 * with one line. A thread id or a message id that is not a Discord identifier is dropped on its own,
 * since the file is an ordinary one anything running as this user can rewrite, and the ids it holds
 * are placed in a delete's request path.
 */
export function loadRestartNotices(
  file: string,
  /** `read`, where given, is filled with each loaded thread whose entry carries the mark. */
  options: { log?: (message: string) => void; read?: RestartNoticeReads } = {},
): RestartNoticeEntries {
  const log = options.log ?? ((message: string) => console.warn(message));
  const entries: RestartNoticeEntries = new Map();

  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return entries;
    log(`broker: cannot read the restart notices at ${file}, starting with none: ${String(error)}`);
    return entries;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    log(`broker: the restart notices at ${file} are not valid JSON, starting with none`);
    return entries;
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== FORMAT_VERSION ||
    !Array.isArray(parsed.threads) ||
    !parsed.threads.every(isThread)
  ) {
    log(`broker: the restart notices at ${file} are not a snapshot of this format, starting with none`);
    return entries;
  }

  let dropped = 0;
  for (const thread of parsed.threads) {
    const ids = thread.messageIds.filter((id) => SNOWFLAKE.test(id));
    if (!SNOWFLAKE.test(thread.threadId)) {
      dropped += thread.messageIds.length;
      continue;
    }
    dropped += thread.messageIds.length - ids.length;
    // One thread is one entry. A second entry for a thread already read is left out, as the
    // bindings keep the first of a duplicated session.
    if (ids.length === 0 || entries.has(thread.threadId)) continue;
    entries.set(thread.threadId, ids);
    // Only `true` is the mark: anything else reads as a thread not yet read, which costs one more
    // read and deletes nothing the read would not.
    if (thread.read === true) options.read?.add(thread.threadId);
  }
  if (dropped > 0) {
    log(`broker: the restart notices at ${file} named ${String(dropped)} id(s) that are not Discord identifiers, dropped`);
  }
  return entries;
}

export function saveRestartNotices(
  file: string,
  entries: RestartNoticeEntries,
  read: ReadonlySet<string> = new Set(),
): void {
  const snapshot: Snapshot = {
    version: FORMAT_VERSION,
    threads: [...entries].map(([threadId, messageIds]) =>
      read.has(threadId) ? { threadId, messageIds, read: true } : { threadId, messageIds },
    ),
  };
  writeSnapshot(file, JSON.stringify(snapshot, null, 2));
}

/**
 * The ids of the messages on one page of a thread's history that are restart lines this bot posted
 * there, in the page's order, newest first. A message is one only where all of these hold: Discord
 * lists it in `threadId`, `selfId` wrote it, its whole content equals `reference`, it carries no
 * attachment or embed, as the restart line carries none, and its id is a Discord identifier. The
 * test is equality with the line the rebind has just posted, never a shape, so a line that only
 * looks like a restart line, such as a person's labelled line under a name that opens like one, or
 * one naming another lineage, is never a candidate.
 */
export function restartLineCandidates(
  messages: readonly HistoryMessage[],
  rule: { threadId: string; selfId: string; reference: string },
): string[] {
  return messages
    .filter(
      (message) =>
        message.channelId === rule.threadId &&
        message.authorId === rule.selfId &&
        message.content === rule.reference &&
        message.files === 0 &&
        SNOWFLAKE.test(message.messageId),
    )
    .map((message) => message.messageId);
}

export type RestartNotices = {
  /**
   * Called once a restart line's post answered ok, with the id it returned. The id joins the
   * thread's entry as the newest, and each earlier id is deleted, one at a time. A post that landed
   * with no readable id still has the earlier ids deleted, and then the thread's entry is dropped
   * whole, since this broker no longer knows every restart line in the thread. Where the post's id
   * is readable and the thread carries no mark, the thread's history is then read once, as this
   * module's header states.
   */
  landed: (threadId: string, messageId: string | null, since?: number) => Promise<void>;
  /**
   * How many times the thread has been retired in this broker run. A rebind reads it when its event
   * fires and hands it to `landed` as `since`, so a rebind that began before a retire writes nothing
   * after it, while a rebind of the same thread id bound again later is held as any other. Without
   * `since`, `landed` takes the count at its call.
   */
  retires: (threadId: string) => number;
  /** Removes a retired thread's entry, so the file holds no thread the broker stopped tracking. */
  forget: (threadId: string) => void;
};

export type RestartNoticesOptions = {
  /** The file the entries are written to after each change. */
  file: string;
  /** What `loadRestartNotices` read at broker start. Held and changed in place. */
  entries: RestartNoticeEntries;
  /** The marks `loadRestartNotices` read with the entries, held and changed in place; none where absent. */
  read?: RestartNoticeReads;
  deleter: ThreadMessageDeleter;
  /** The delete route's own budget. A delete waits until it can be afforded and is never dropped. */
  budget: Budget;
  /**
   * The one read of a thread's history. Absent for a caller that reads none, which deletes only by
   * the ids it holds. `budget` is the list route's own, and a page waits on it as a delete waits on
   * its own. `selfId` is this bot's user id, asked at each read, and null while it is not yet known,
   * when nothing is read.
   */
  history?: { reader: ThreadHistoryReader; budget: Budget; selfId: () => string | null };
  log: (message: string) => void;
  /** Injected so a test drives the budget and the rate-limited waits without sleeping. */
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export function createRestartNotices(options: RestartNoticesOptions): RestartNotices {
  const { file, entries, deleter, budget, history, log } = options;
  const read: RestartNoticeReads = options.read ?? new Set();
  const clock: PostClock = {
    now: options.now ?? Date.now,
    sleep:
      options.sleep ??
      ((ms: number): Promise<void> =>
        new Promise((resolve) => {
          // Unreferenced, so a broker stopping mid-wait is not held open by it. The id stays in the
          // file and its delete is owed again at the thread's next restart.
          setTimeout(resolve, ms).unref();
        })),
  };

  function save(): void {
    try {
      saveRestartNotices(file, entries, read);
    } catch (error) {
      log(`broker: cannot write the restart notices to ${file}: ${String(error)}`);
    }
  }

  // How many times each thread was retired in this broker run. A pass that began before a retire,
  // and a rebind whose event fired before it, write nothing more, so neither puts back the entry the
  // retire took out; a pass already deleting still finishes its deletes, since each id is still this
  // bot's restart line. A thread id can be bound again after a retire, since a thread reopened on
  // its surviving card takes the card's id, so a rebind whose event fires after the retire is held
  // as any other. It holds one number per thread retired, and none can be dropped, since a rebind
  // queued before a retire may still carry the count it read.
  const retired = new Map<string, number>();
  const retiresOf = (threadId: string): number => retired.get(threadId) ?? 0;

  /**
   * Sets the thread's ids, or drops its entry and its mark when none are left, gives it the mark
   * where `marked`, and writes the file, unless the thread was retired since the pass read `since`.
   */
  function hold(threadId: string, since: number, messageIds: string[], marked = false): void {
    if (retiresOf(threadId) !== since) return;
    if (messageIds.length === 0) {
      entries.delete(threadId);
      read.delete(threadId);
    } else {
      entries.set(threadId, messageIds);
      if (marked) read.add(threadId);
    }
    save();
  }

  /**
   * One call on a route, after the route's budget allows it, with a rate-limited refusal waited out
   * and the same call sent again through the router's own retry, which floors a sliver of a wait and
   * sits out a wait it cannot read. That retry stops once a run of refusals would wait past its cap;
   * the refusal it stopped at is then waited out on the budget it blocked, and the retry starts
   * again, so a rate limit never ends a pass. A refusal naming no wait blocks the budget only where
   * its headers report the bucket emptied; one with no bucket headers, or with room left, blocks
   * nothing, so where one is the refusal the retry stopped at, the call goes again at once, about
   * once for each minute of waiting. Every delete and every page of the history read go through it.
   */
  async function paced<T>(
    route: Budget,
    call: () => Promise<CallOutcome<T>>,
  ): Promise<Exclude<CallOutcome<T>, { status: "rate-limited" }>> {
    for (;;) {
      while (!route.affordable(clock.now())) {
        await clock.sleep(Math.max(route.blockedUntil() - clock.now(), 1));
      }
      const { outcome } = await postThroughRateLimits(async () => {
        const answered = await call();
        // A failed call's headers are not observed: a 4xx reports a bucket with room in it, and that
        // would clear a standing block.
        if (answered.status !== "failed") route.observe(answered.rate, clock.now());
        return answered;
      }, 0, clock);
      if (outcome !== null) return outcome;
    }
  }

  /**
   * Deletes `owed` in order and answers the ids still owed, as `kept`. An id leaves on ok, on
   * missing, and on a permanent refusal, since the same call would be refused the same way. A failure
   * with no flag keeps its id for the thread's next restart, with no second try here. A rejected
   * credential keeps that id and every id after it, sends nothing more, and answers `fatal`, so the
   * caller ends the pass. `held` is the earlier ids the entry keeps ahead of these, which this pass
   * does not send.
   */
  async function deleteOwed(
    threadId: string,
    since: number,
    owed: readonly string[],
    newest: string | null,
    held: readonly string[] = [],
  ): Promise<{ kept: string[]; fatal: boolean }> {
    const kept: string[] = [];
    // What the entry holds once the id at `index` has left it: the ids held ahead of this pass, the
    // ids kept so far, those not yet tried, and the newest line.
    const leaving = (index: number): string[] => [
      ...held,
      ...kept,
      ...owed.slice(index + 1),
      ...(newest === null ? [] : [newest]),
    ];
    for (let index = 0; index < owed.length; index += 1) {
      const messageId = owed[index];
      const outcome = await paced(budget, () => deleter.deleteInThread({ threadId, messageId }));
      if (outcome.status === "ok") {
        hold(threadId, since, leaving(index));
        continue;
      }
      log(`broker: the restart line ${messageId} in thread ${threadId} was not deleted: ${outcome.error}`);
      // Checked before the refusal flags, since a rejected credential is also marked permanent.
      if (outcome.fatal === true) return { kept: [...kept, ...owed.slice(index)], fatal: true };
      if (outcome.missing === true || outcome.permanent === true) {
        hold(threadId, since, leaving(index));
        continue;
      }
      kept.push(messageId);
    }
    return { kept, fatal: false };
  }

  /**
   * Walks the thread's history newest first, a page at a time, for the restart lines `selfId` wrote
   * there, `newest` among them. Unproven where the first page cannot be read, does not hold `newest`
   * by this bot with content, or holds a newer message of the same content by this bot: a read the
   * broker cannot vouch for finds nothing. Otherwise answers the candidates found, newest first, and
   * whether every page was read. The walk ends on a page shorter than a full one as Discord returned
   * it, and ends unread where a page fails, the last element of a full page names no id to ask the
   * next page before, or that id is not older than the one the page was asked before.
   */
  async function walk(
    reader: ThreadHistoryReader,
    route: Budget,
    threadId: string,
    selfId: string,
    newest: string,
  ): Promise<{ proven: false } | { proven: true; candidates: string[]; whole: boolean }> {
    const candidates: string[] = [];
    let reference: string | null = null;
    let before: string | undefined;
    for (;;) {
      const asked = before;
      const page = await paced(route, () => reader.readHistory({ threadId, ...(asked === undefined ? {} : { before: asked }) }));
      if (page.status !== "ok") {
        log(`broker: the history of thread ${threadId} could not be read: ${page.error}`);
        return reference === null ? { proven: false } : { proven: true, candidates, whole: false };
      }
      if (reference === null) {
        // The reference is the content Discord returned for the line just posted, so Discord's own
        // reading of the text cannot split it from the older lines. An empty one is refused, since
        // the restart line is never empty, and equality with it would reach every message of this
        // bot's whose content Discord returned empty.
        const posted = page.value.messages.find((message) => message.messageId === newest);
        const found =
          posted === undefined || posted.content === ""
            ? []
            : restartLineCandidates(page.value.messages, { threadId, selfId, reference: posted.content });
        if (posted === undefined || found[0] !== newest) {
          log(`broker: the history of thread ${threadId} did not show the restart line just posted as its newest, nothing in it was deleted`);
          return { proven: false };
        }
        reference = posted.content;
        candidates.push(...found);
      } else {
        candidates.push(...restartLineCandidates(page.value.messages, { threadId, selfId, reference }));
      }
      if (page.value.returned < HISTORY_PAGE_SIZE) return { proven: true, candidates, whole: true };
      const last = page.value.lastId;
      if (last === null || !SNOWFLAKE.test(last)) {
        log(`broker: the history of thread ${threadId} could not be read past a message with no id`);
        return { proven: true, candidates, whole: false };
      }
      // Each page must reach further back than the one before it, or the walk would ask for the same
      // page forever and hold the thread's rebinds behind it. Both ids are Discord identifiers, so
      // their numbers order them.
      if (asked !== undefined && BigInt(last) >= BigInt(asked)) {
        log(`broker: the history of thread ${threadId} did not move older past message ${last}`);
        return { proven: true, candidates, whole: false };
      }
      before = last;
    }
  }

  /**
   * The one read of an unmarked thread's history, after the rebind's own deletes: every restart line
   * it finds but `newest` is deleted, and the thread gains the mark where every page was read. `held`
   * is what the entry keeps ahead of `newest`, and `tried` the ids this rebind has already sent to
   * the delete, which are not sent again. An id whose delete is still owed joins the entry's earlier
   * ids, written before any delete is sent so a broker stopping mid-pass still knows it.
   */
  async function readOnce(
    threadId: string,
    since: number,
    newest: string,
    held: readonly string[],
    tried: readonly string[],
  ): Promise<void> {
    if (history === undefined || read.has(threadId) || retiresOf(threadId) !== since) return;
    const selfId = history.selfId();
    if (selfId === null || !SNOWFLAKE.test(selfId)) return;
    const walked = await walk(history.reader, history.budget, threadId, selfId, newest);
    // The walk has logged why; the thread stays without the mark, so its next restart reads again.
    if (!walked.proven) return;
    const sent = new Set([...held, ...tried, newest]);
    const found: string[] = [];
    // Oldest first, as the entry holds its ids, and each id once.
    for (const messageId of [...walked.candidates].reverse()) {
      if (sent.has(messageId)) continue;
      sent.add(messageId);
      found.push(messageId);
    }
    if (found.length > 0) hold(threadId, since, [...held, ...found, newest]);
    const { kept } = await deleteOwed(threadId, since, found, newest, held);
    hold(threadId, since, [...held, ...kept, newest], walked.whole);
  }

  return {
    landed: async (threadId, messageId, since = retiresOf(threadId)) => {
      // A rebind whose event fired before a retire of this thread writes nothing, and sends no
      // delete from an entry the thread holds after that retire, which is not this rebind's.
      const owed = retiresOf(threadId) === since ? (entries.get(threadId) ?? []) : [];
      // An id that is not a Discord identifier is never placed in a request path, so it is treated
      // as a post that returned no readable id.
      const newest = messageId !== null && SNOWFLAKE.test(messageId) ? messageId : null;
      // The new id is written before any delete is sent, so a broker that stops mid-pass still knows
      // the line the thread shows now, and every id it had not yet deleted.
      if (newest !== null) hold(threadId, since, [...owed, newest]);
      const { kept, fatal } = await deleteOwed(threadId, since, owed, newest);
      hold(threadId, since, newest === null ? [] : [...kept, newest]);
      // A rejected credential ends the pass: no history request follows it, and no further delete.
      if (newest !== null && !fatal) await readOnce(threadId, since, newest, kept, owed);
    },

    retires: retiresOf,

    forget: (threadId) => {
      retired.set(threadId, retiresOf(threadId) + 1);
      // A mark is held only beside an entry, so a thread with no entry has nothing to write.
      if (!entries.has(threadId)) return;
      entries.delete(threadId);
      read.delete(threadId);
      save();
    },
  };
}
