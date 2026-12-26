// Broker entry point. Run as source under Node's type stripping: `node broker/index.ts`.
import { lstat, open as openFile, realpath, stat } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import path from "node:path";
import { runDirectly } from "./entrypoint.ts";
import {
  RELAY_READ_TIMEOUT_MS,
  RELAY_RESTART_GRACE_MS,
  REPLY_HEARTBEAT_MS,
  WEB_BIND_RETRY_MS,
  loadConfig,
  loadFailureLogFile,
  readDoorKey,
  readJevKey,
  readSpeechKey,
  readVoiceFastKey,
  readVoiceSttKey,
} from "./config.ts";
import type { BrokerConfig } from "./config.ts";
import { createAnnounceSpool } from "./announce-spool.ts";
import { createDoorRoutes } from "./door.ts";
import { createDoorAsks } from "./door-asks.ts";
import { createPlanCostsReader, defaultPlanCostsPath } from "./door-plan-costs.ts";
import { createDoorPlans } from "./door-plans.ts";
import { announceSession, createHandler, createRefusalLog } from "./intake.ts";
import { createLogger } from "./log.ts";
import type { Logger } from "./log.ts";
import { createRegistry, liveByLineage } from "./registry.ts";
import type { ModelChange, Registry, SessionRecord } from "./registry.ts";
import { loadSessions, saveSessions } from "./persistence.ts";
import { DEFAULT_REFRESH_INTERVAL_MS, loadDiscordConfig } from "./discord/config.ts";
import { createLocalSurface, LOCAL_REACTIONS } from "./local-surface.ts";
import { createDiscordTransport, createInteractionResponder } from "./discord/adapter.ts";
import { createSurface } from "./discord/surface.ts";
import { createPinKeeper } from "./discord/pins.ts";
import { createTypingKeeper } from "./discord/typing.ts";
import type { TypingKeeper } from "./discord/typing.ts";
import {
  displayName,
  plainLineField,
  renderModelChange,
  renderPlainBlockedAlert,
  renderPlainModelChange,
  renderQuestionNotice,
  renderRestartNotice,
} from "./discord/render.ts";
import type { AskedQuestion } from "./discord/render.ts";
import {
  answerableFromThread,
  renderQuestionOutcome,
  renderQuestionPrompt,
} from "./discord/question-message.ts";
import type { ActionRow } from "./discord/question-message.ts";
import { toView, typingDeadline } from "./discord/state.ts";
import { createBlockedDesk, createDeskWaitsOn } from "./discord/blocked.ts";
import type { BlockedDesk } from "./discord/blocked.ts";
import { loadBindings, saveBindings } from "./discord/bindings.ts";
import { createBudget } from "./discord/budget.ts";
import { createRestartNotices, loadRestartNotices } from "./discord/restart-notices.ts";
import type { RestartNotices } from "./discord/restart-notices.ts";
import { createUsageCard } from "./usage/thread.ts";
import type { UsageCard, UsageCardChannel, UsageCardOptions } from "./usage/thread.ts";
import { loadUsageBinding, saveUsageBinding } from "./usage/binding.ts";
import { createLoginWatch } from "./usage/logins.ts";
import type { LoginRunner, LoginWatch } from "./usage/logins.ts";
import { createBoardCard } from "./board/thread.ts";
import type { BoardCard, BoardCardOptions } from "./board/thread.ts";
import { loadBoardBinding, saveBoardBinding } from "./board/binding.ts";
import { createQueueReader } from "./board/queues.ts";
import { createRosterReader } from "./board/roster.ts";
import { relayLookup } from "./board/status.ts";
import { createLedgerReader } from "./decisions/ledger.ts";
import { createSightings } from "./decisions/sightings.ts";
import type { SightingSession, Sightings } from "./decisions/sightings.ts";
import { createDecisionsCard } from "./decisions/thread.ts";
import type { DecisionsCard } from "./decisions/thread.ts";
import { createRepeatLog } from "./repeat-log.ts";
import type { RepeatLogSurface } from "./repeat-log.ts";
import {
  loadAskRecords,
  loadDecisionsBinding,
  saveAskRecords,
  saveDecisionsBinding,
} from "./decisions/binding.ts";
import { NO_RATE_INFO } from "./discord/transport.ts";
import type { CallOutcome, DiscordTransport, ThreadMessenger } from "./discord/transport.ts";
import {
  ALERT_WINDOW_MS,
  MAX_MODEL_CHANGE_ALERTS_PER_WINDOW,
  MAX_MODEL_CHANGE_PINGS_PER_WINDOW,
  MAX_QUESTION_ALERTS_PER_WINDOW,
  MAX_QUESTION_CONTINUATIONS_PER_WINDOW,
  MAX_QUESTION_PINGS_PER_WINDOW,
  createAlertVolume,
  createPermissionDesk,
} from "./security/permission.ts";
import type { PermissionDesk, Verdict } from "./security/permission.ts";
import { createSenderGate, loadSenderGate } from "./security/senders.ts";
import type { SenderGate } from "./security/senders.ts";
import { createQuestionDesk, recommendedAnswer } from "./question-desk.ts";
import { RESOLVE_LITERAL, loadWebConfig, resolveWebBind, webBindLabel } from "./web/config.ts";
import type { WebConfig, WebConfigContext } from "./web/config.ts";
import { createTailscaleIdentity, tailnetAddressAsync } from "./web/identity.ts";
import { createWebPass, webPassSources } from "./web/pass.ts";
import type { WebPass } from "./web/pass.ts";
import {
  createWebServer,
  registerAgreeHandlers,
  registerFileHandlers,
  registerPermissionHandler,
  registerQuestionHandler,
  registerRolloutHandler,
  registerSayHandler,
  registerSiblingsHandler,
  registerSteerHandler,
  registerTalkHandlers,
  registerViewHandlers,
  registerWatermarkHandlers,
} from "./web/server.ts";
import type { WebServer } from "./web/server.ts";
import { createSiblingPoller } from "./web/siblings.ts";
import type { SiblingPoller } from "./web/siblings.ts";
import { runGit } from "./web/git.ts";
import { createTalkRing } from "./web/talk.ts";
import type { TalkTap } from "./web/talk.ts";
import { DEFAULT_THRESHOLDS, blockedReasons } from "./web/views.ts";
import { openWatermarks, watermarksFileFor, withMarks } from "./web/watermarks.ts";
import { createAskActs } from "./web/ask-act.ts";
import type {
  QuestionAlert,
  QuestionDesk,
  QuestionEntryView,
  QuestionTerminalDetail,
  QuestionTerminalState,
} from "./question-desk.ts";
import {
  DEFAULT_PROMPT_CLAIM_MS,
  askedQuestionsWide,
  createEchoMemory,
  createTranscriptTailer,
  questionDigest,
} from "./tail.ts";
import type { TranscriptTailer } from "./tail.ts";
import { createStatusReader } from "./status-reader.ts";
import type { StatusReader } from "./status-reader.ts";
import { createRelayHub } from "./routing/relays.ts";
import {
  ATTACHMENT_MARKER,
  attachmentsRoot,
  claimAttachmentRoot,
  createAttachmentIntake,
  createWebFiles,
  namesItsOwnFolder,
  pruneAttachments,
} from "./routing/attachments.ts";
import { createInboundRouter, saveMessageHolds, voiceWhenReady } from "./routing/inbound.ts";
import { createMessageHold } from "./routing/message-hold.ts";
import type { InboundRouter } from "./routing/inbound.ts";
import { createResponseGateJournal } from "./routing/response-gate.ts";
import { createInteractionRouter } from "./routing/interactions.ts";
import type { InteractionRouter } from "./routing/interactions.ts";
import { createOutboundRouter } from "./routing/outbound.ts";
import type { ReplyResult } from "./routing/outbound.ts";
import type { ReplyFileSystem } from "./routing/reply-file.ts";
import { createReceiptTracker } from "./routing/receipts.ts";
import type { ReceiptTracker } from "./routing/receipts.ts";
import { createRelayRoutes } from "./routing/http.ts";
import { createQuoteReader, QUOTE_READ_REQUEST } from "./routing/quote.ts";
import type { QuoteReaderOptions } from "./routing/quote.ts";
import { createQuoteRoute } from "./routing/quote-route.ts";
import { createThreadWriter } from "./routing/writer.ts";
import type { ThreadWriter } from "./routing/writer.ts";
import type { MessageSource } from "./routing/gateway.ts";
import { fit } from "./sanitize.ts";
import type { VoiceBridge } from "./voice/bridge.ts";
import type { Voice } from "./voice/connection.ts";

export type Broker = {
  server: Server;
  registry: Registry;
  /** The port actually bound, which differs from the configured one when that port is 0. */
  port: number;
  /**
   * The web surface's bound port, or null when `CHANNEL_WEB_BIND` is unset and none was opened, or
   * while the surface waits for its address, or after a retry failed and left it off.
   */
  webPort: number | null;
  /** The rotating-file logger this broker started with, so the caller can log a line beside it. */
  logger: Logger;
  stop: () => Promise<void>;
  /**
   * Asks the broker to restart onto the code and configuration on disk. The answer is decided at
   * once and nothing stops until the caller runs `begin`, so each trigger can deliver its answer
   * before the broker goes down.
   */
  restart: (reason: string) => RestartAnswer;
};

/**
 * The exit code that asks for a fresh start. install/Start-Broker.ps1 runs node again on exactly
 * this code and passes every other one through, so the two values must stay the same number.
 */
export const RESTART_EXIT_CODE = 75;

/**
 * How long after its start the broker refuses a restart. It bounds a caller that keeps asking to
 * one restart a minute, where an unbounded one would hold the broker in a relaunch loop.
 */
export const RESTART_COOLDOWN_MS = 60_000;

/**
 * How long a requested restart waits for the broker's shutdown before it exits anyway. The
 * shutdown waits on Discord with no bound of its own, and a restart that waited on a stalled call
 * would leave the host with a half-stopped broker and nothing to relaunch it. A signal's own stop
 * takes no ceiling, since the task stopping the broker loses nothing to a slow exit. A signal that
 * lands during a requested restart ends when that restart's ceiling exits.
 */
export const RESTART_SHUTDOWN_CEILING_MS = 30_000;

/**
 * Whether `work` settles within `ms`: true once it resolves, false once the time runs out first.
 * A rejection is passed through. The timer never holds the process open.
 */
export async function settlesWithin(work: Promise<void>, ms: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
    timer.unref();
  });
  try {
    return await Promise.race([work.then(() => true as const), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A requested restart's end: stop the broker, then exit with the relaunch code. The exit runs even
 * when the stop throws or outlasts its ceiling, because a broker half torn down serves nobody and
 * the relaunch loop starts a whole one in its place. A stop cut off or failed stops short of the
 * teardown's own question release, so the held questions are released here first: each is handed
 * back to its session to ask in words rather than ending as a reset socket. A failure is logged here, because
 * the exit that follows ends the process before any caller could log it.
 */
export async function stopForRestart(steps: {
  stop: () => Promise<void>;
  releaseQuestions: () => Promise<void>;
  exit: (code: number) => void;
  note: (line: string) => void;
  ceilingMs: number;
}): Promise<void> {
  try {
    let finished: boolean;
    try {
      finished = await settlesWithin(steps.stop(), steps.ceilingMs);
      if (!finished) {
        steps.note(
          `broker: the shutdown ran past ${steps.ceilingMs / 1000} s, so the restart ` +
            "exits without waiting for the rest of it",
        );
      }
    } catch (error) {
      finished = false;
      steps.note(`broker: the shutdown failed, so the restart exits without the rest of it: ${String(error)}`);
    }
    if (!finished) await steps.releaseQuestions();
  } finally {
    steps.exit(RESTART_EXIT_CODE);
  }
}

/** A begin that did not start the restart, with the reason, written for the person who asked. */
export type RestartDropped = { dropped: string };

export type RestartAnswer =
  | { accepted: false; reason: string }
  | { accepted: true; begin: () => Promise<RestartDropped | void> };

/**
 * Why a restart would be refused now, or null when it may go ahead. Each reason is written for the
 * person who asked, so it names what holds the restart back and what to do about it.
 *
 * Every rule guards against a restart that costs more than it gives: one with nothing to relaunch
 * takes the host down until someone logs in, one under a live voice call cuts the call, one inside
 * the cooldown lets a runaway caller hold the broker in a relaunch loop, and a second one while the
 * first is stopping would race its shutdown. A restart asked while a signal stops the broker is
 * refused for a different reason: no relaunch follows that stop, so the asker must not wait for one.
 */
export function restartRefusal(state: {
  underway: boolean;
  stopping: boolean;
  supervised: boolean;
  voiceCall: { threadId: string; channelId: string } | null;
  sinceStartMs: number;
}): string | null {
  if (state.underway) return "a restart is already under way";
  if (state.stopping) return "the broker is stopping and will not start again on its own";
  if (!state.supervised) {
    return (
      "nothing would start the broker again, since it is not running under Start-Broker.ps1's " +
      "relaunch loop; restart its scheduled task instead"
    );
  }
  if (state.voiceCall !== null) {
    return "a voice call is live and a restart would cut it; end the call and ask again";
  }
  if (state.sinceStartMs < RESTART_COOLDOWN_MS) {
    const seconds = Math.ceil((RESTART_COOLDOWN_MS - state.sinceStartMs) / 1000);
    return `the broker started under a minute ago; ask again in ${seconds} second${seconds === 1 ? "" : "s"}`;
  }
  return null;
}

/**
 * Wraps a question delivery so the alert's own outcome settles the session's hold. The volume
 * window and the write failure live inside the delivery, which is the only place a dropped alert
 * is visible, and a hold whose alert nobody saw is a question nobody can answer: any outcome but
 * a landed alert releases, a throw included, because the throw would otherwise reach the tailer's
 * catch with the hold still standing.
 *
 * The release goes through the desk's `alertLost`, checked against this ask's own digest. Both
 * question paths, the hook's emission-time alert and the tailer's resolution-time yield, share one
 * delivery closure, so a failure carries only a session id; without the digest one ask's failed
 * delivery would release a different ask's live, properly alerted hold. Since this notice will never
 * come back, `alertLost` also drops the ask's records that wait on it, and keeps a page answer marked
 * as waiting on no notice. The console's resolution line then leaves the tailer's fallback alert
 * armed, and that fallback's notice draws the page's answer. Where that line was polled before the
 * alert failed, it found the page's answer waiting on this notice and posted no fallback, and the
 * line is read once, so `alertLost` answers true and the fallback alert is posted here instead: the
 * same delivery once more, whose notice finds nothing held and draws the kept answer. Nothing awaits
 * it and the first outcome is still the caller's, so the tailer reports the dropped alert as it does.
 * The fallback is posted at once and only once. So it covers a transient failure, and where the first
 * alert failed on the question window or a blocked post budget the fallback meets the same refusal,
 * is logged, and the page's answer stays out of the thread. A throw is rethrown after the release, so
 * the tailer's own catch still reports the dropped alert.
 */
export function questionDelivery(options: {
  deliver: (sessionId: string, questions: readonly AskedQuestion[]) => Promise<ReplyResult>;
  desk: { alertLost: (sessionId: string, digest: string) => boolean };
  log?: (line: string) => void;
}): (sessionId: string, questions: readonly AskedQuestion[]) => Promise<ReplyResult> {
  return async (sessionId, questions) => {
    const digest = questionDigest(questions);
    const lost = (): void => {
      // The fallback is the unwrapped delivery, so its own failure never consults the desk again: it
      // is logged once and not retried. The line names the session and never the question. The desk
      // answers true once per record, so a later loss of the same ask posts no second fallback.
      if (!options.desk.alertLost(sessionId, digest)) return;
      const failed = (why: string): void =>
        options.log?.(`question fallback alert for session ${sessionId} was not written: ${why}`);
      void options.deliver(sessionId, questions).then(
        (outcome) => {
          if (outcome.status !== "sent") failed(outcome.status);
        },
        () => failed("threw"),
      );
    };
    try {
      const outcome = await options.deliver(sessionId, questions);
      if (outcome.status !== "sent") lost();
      return outcome;
    } catch (error) {
      lost();
      throw error;
    }
  };
}

/**
 * The longest body a question line holds, in UTF-16 units: the questions and their options, before
 * the sentence that counts a cut. Neither the talk ring nor `GET /door/lines` cuts a line's text, so
 * this is the line's own bound and no reader's.
 */
const MAX_QUESTION_LINE_BODY = 11_000;

/**
 * The sentence that closes a question line on a host with no Discord where the thread's picker could
 * not answer the ask: such a host keeps the hold, and the door and the web page take typed text for
 * it. Exported so the broker test reads the sentence the line writes rather than a copy of it.
 */
export const QUESTION_LINE_ANSWER_IN_WORDS = "This question is held for an answer in words, so type your answer.";

/** The phrase after a question that takes several picks. Exported for the broker test, as above. */
export const QUESTION_LINE_MULTI_SELECT = "(You may pick more than one.)";

/** The opening of the sentence counting what the wide reading left out. Exported as above. */
export const QUESTION_LINE_LEFT_OUT = "This line leaves out ";

/**
 * The text of the line a held question writes to the talk ring, which the portal's conversation and
 * the web page show. Each question is its header and its text on one line, with a
 * fixed phrase where it takes several picks, then one line per option: its label, and its
 * description after it where it has one. A label and a question are written whole, and a
 * description keeps the cut the reader already gave it. The body is cut to
 * `MAX_QUESTION_LINE_BODY` through `fit`, which marks the cut, and a cut body is followed by one
 * sentence, outside the cut, counting the UTF-16 units it left out.
 */
function questionLineText(questions: readonly AskedQuestion[]): string {
  const body = questions
    .map((asked) => {
      const question = plainLineField(asked.question);
      const asks = asked.header === null ? question : `${plainLineField(asked.header)}: ${question}`;
      const lines = [asked.multiSelect ? `${asks} ${QUESTION_LINE_MULTI_SELECT}` : asks];
      for (const option of asked.options) {
        const label = plainLineField(option.label);
        lines.push(
          option.description === null ? `- ${label}` : `- ${label}: ${plainLineField(option.description)}`,
        );
      }
      return lines.join("\n");
    })
    .join("\n");
  const shown = fit(body, MAX_QUESTION_LINE_BODY);
  if (shown === body) return body;
  // `fit` spends one unit of its bound on the mark, so what the line shows of the body is one less.
  const leftOut = body.length - (shown.length - 1);
  return `${shown}\nThis question is ${String(leftOut)} characters longer than this line shows.`;
}

/**
 * The text of the question line for an ask the thread's picker cannot answer, from the wide reading
 * of the array the tool wrote, in `questionLineText`'s form. After the body and its cut sentence come
 * up to two fixed sentences: one counting the questions and options the wide reading's ceilings left
 * out, written only where either count is above zero, and, on a host with no Discord alone, one
 * telling the reader to answer in words. A Discord host releases such an ask a moment after the line
 * is written, handing it back to its session, so that sentence would be false there.
 */
function wideQuestionLineText(questionsInput: readonly unknown[], localMode: boolean): string {
  const wide = askedQuestionsWide(questionsInput);
  const lines = [questionLineText(wide.questions)];
  if (wide.questionsLeftOut > 0 || wide.optionsLeftOut > 0) {
    const counted = (count: number, noun: string): string => `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
    lines.push(
      `${QUESTION_LINE_LEFT_OUT}${counted(wide.questionsLeftOut, "question")} and ${counted(wide.optionsLeftOut, "option")}.`,
    );
  }
  if (localMode) lines.push(QUESTION_LINE_ANSWER_IN_WORDS);
  return lines.join("\n");
}

/**
 * Hands the talk ring the question a landed alert carried, under the asking session's lineage, as
 * every header, question and option `questionLineText` writes. Where the desk holds the session's
 * entry for this ask's digest and the thread's picker could not answer it, for any reason
 * `answerableFromThread` refuses, the line is written from the wide reading of the array the tool
 * wrote, so the questions and options the bounded reading dropped are shown too. Where no entry is
 * held for the digest by then, the line is written from the bounded reading. A session with no
 * lineage, or a broker with no ring, taps nothing. A throw behind the tap is absorbed so a landed
 * alert is never turned into a failure, and the log line names the session and never the question.
 */
export function tapQuestion(
  options: {
    talkTap: TalkTap | null;
    lineageOf: (sessionId: string) => string | null;
    desk: { held: (sessionId: string, digest: string) => QuestionEntryView | null };
    /** True on a host with no Discord, which keeps every hold for a typed answer. */
    localMode: boolean;
    log: (line: string) => void;
  },
  sessionId: string,
  questions: readonly AskedQuestion[],
  digest: string,
): void {
  try {
    const lineage = options.lineageOf(sessionId);
    if (options.talkTap === null || lineage === null) return;
    const entry = options.desk.held(sessionId, digest);
    options.talkTap.push(lineage, {
      kind: "question",
      author: null,
      senderClass: null,
      text:
        entry !== null && !answerableFromThread(entry.questions, entry.questionsInput)
          ? wideQuestionLineText(entry.questionsInput, options.localMode)
          : questionLineText(questions),
    });
  } catch {
    options.log(`routing: the talk tap could not take a question from session ${sessionId}`);
  }
}

/**
 * The sentence that opens the question line a hold writes when it ends unanswered on a host with no
 * Discord, an expired hold and a released one alike. Either way the session is answered with the
 * desk's hand-back, which tells it to ask the question in words.
 */
const QUESTION_LINE_HANDED_BACK = "A question is no longer held here. The session was told to ask it again as a message.";

/** The longest question text the line that a hold ended writes, in UTF-16 units. */
const MAX_HOLD_ENDED_QUESTION = 300;

/**
 * The text of the line saying a question was handed back to its session: `QUESTION_LINE_HANDED_BACK`,
 * then the text of the first question, with no header, screened as `plainLineField` screens a
 * field and cut to `MAX_HOLD_ENDED_QUESTION` through `fit`. Where there is no question, the sentence
 * stands alone. A hold that ended and an ask the desk would not hold both write this one text.
 */
function handBackLineText(questions: readonly AskedQuestion[]): string {
  const first = questions[0];
  return first === undefined
    ? QUESTION_LINE_HANDED_BACK
    : `${QUESTION_LINE_HANDED_BACK}\n${fit(plainLineField(first.question), MAX_HOLD_ENDED_QUESTION)}`;
}

/**
 * Hands the talk ring, on a host with no Discord, the line saying a held question was handed back
 * to its session: where an entry ends `expired` or `released`, one `question` line under the
 * session's lineage, holding `QUESTION_LINE_HANDED_BACK` and then the text of the bounded reading's
 * first question, with no header, screened as `plainLineField` screens a field and cut to
 * `MAX_HOLD_ENDED_QUESTION` through `fit`. Where the reading holds no question, the sentence stands
 * alone. The line is written whether or not a question line went before it, since a hold released
 * because its alert was dropped wrote none.
 *
 * A release because the same session asked a different question writes nothing, since nothing of
 * the older ask waits anywhere. `client-gone` writes nothing, since no session is left to wait, and
 * neither does `shutdown`, since the ring is memory the stopping broker is about to lose. An answered
 * entry writes nothing, and a host with Discord writes nothing in any state. A session with no
 * lineage, or a broker with no ring, taps nothing. A throw behind the tap is absorbed so the desk's
 * other terminal handling still runs, and the log line names the session and never the question.
 */
export function tapHoldEnded(
  options: {
    talkTap: TalkTap | null;
    lineageOf: (sessionId: string) => string | null;
    /** True on a host with no Discord, which keeps every hold for a typed answer. */
    localMode: boolean;
    log: (line: string) => void;
  },
  sessionId: string,
  state: QuestionTerminalState,
  detail: QuestionTerminalDetail,
): void {
  if (!options.localMode || (state !== "expired" && state !== "released") || detail.superseded) return;
  pushHandBackLine(options, sessionId, detail.questions);
}

/**
 * The question desk's `hold`, wrapped so that on a host with no Discord an ask the desk refuses to
 * hold writes the line `tapHoldEnded` writes, under the session's lineage: the intake hands the
 * question back to the session at once. Two refusals write it, an ask whose alert went nowhere and
 * an ask past the held ceiling. A retry the desk refuses because its hold already carries every
 * response it takes writes nothing here: the desk releases that ask's entry, which hands back every
 * call it held, and the release's `tapHoldEnded` writes the ask's one line. The desk held an entry
 * for the ask's digest before that refusal and before neither of the other two, so the check runs
 * ahead of the hold, which is how the two are told apart. A host with Discord writes nothing, as
 * `tapHoldEnded` writes nothing there. A session with no lineage, or a broker with no ring, taps
 * nothing. A throw behind the tap is absorbed so the refusal still reaches the intake, and the log
 * line names the session and never the question.
 *
 * An ask refused past the ceiling had its alert dispatched just before, and a landed alert writes
 * the ask's own question line. Such a refusal writes nothing yet: it records the ask in
 * `awaitingAlert`, and `handBackLineAfterAlert` writes the line once that alert's delivery has ended,
 * so the conversation shows the question before the line saying it was handed back. An ask
 * whose alert went nowhere has no question line coming, and writes its line at once.
 */
export function holdWritingHandBackLine(options: {
  desk: Pick<QuestionDesk, "hold" | "held">;
  talkTap: TalkTap | null;
  lineageOf: (sessionId: string) => string | null;
  /** True on a host with no Discord, which keeps every hold for a typed answer. */
  localMode: boolean;
  log: (line: string) => void;
  /** Refused asks whose dispatched alert has not yet ended, keyed by `handBackLineKey`. */
  awaitingAlert: Set<string>;
}): QuestionDesk["hold"] {
  return (sessionId, questions, questionsInput, response, dispatched) => {
    let retry = false;
    if (options.localMode) {
      try {
        retry = options.desk.held(sessionId, questionDigest(questions)) !== null;
      } catch {
        options.log(`routing: the check of a refused ask failed for session ${sessionId}`);
        retry = true;
      }
    }
    if (options.desk.hold(sessionId, questions, questionsInput, response, dispatched)) return true;
    if (!options.localMode || retry) return false;
    if (dispatched) {
      options.awaitingAlert.add(handBackLineKey(sessionId, questions));
      return false;
    }
    pushHandBackLine(options, sessionId, questions);
    return false;
  };
}

/** The key `awaitingAlert` holds a refused ask under: its session and its digest. */
function handBackLineKey(sessionId: string, questions: readonly AskedQuestion[]): string {
  return `${sessionId}\n${questionDigest(questions)}`;
}

/**
 * Writes the handed-back line for a refused ask `holdWritingHandBackLine` recorded in
 * `awaitingAlert`, once that ask's alert delivery has ended, landed or not, and drops the record. An
 * ask with no record writes nothing, so a delivery for any other ask passes through untouched.
 */
function handBackLineAfterAlert(
  options: {
    awaitingAlert: Set<string>;
    talkTap: TalkTap | null;
    lineageOf: (sessionId: string) => string | null;
    log: (line: string) => void;
  },
  sessionId: string,
  questions: readonly AskedQuestion[],
): void {
  if (!options.awaitingAlert.delete(handBackLineKey(sessionId, questions))) return;
  pushHandBackLine(options, sessionId, questions);
}

/** Pushes `handBackLineText` under the session's lineage, absorbing a throw into one log line. */
function pushHandBackLine(
  options: { talkTap: TalkTap | null; lineageOf: (sessionId: string) => string | null; log: (line: string) => void },
  sessionId: string,
  questions: readonly AskedQuestion[],
): void {
  try {
    const lineage = options.lineageOf(sessionId);
    if (options.talkTap === null || lineage === null) return;
    options.talkTap.push(lineage, {
      kind: "question",
      author: null,
      senderClass: null,
      text: handBackLineText(questions),
    });
  } catch {
    options.log(`routing: the talk tap could not take the handed-back line for session ${sessionId}`);
  }
}

/**
 * Posts the one message a session's model change earns, into that session's own thread.
 *
 * One message per change rather than one per poll, which is the registry's half: it reports a change
 * only when the model it holds actually moved, and this posts what it reports. The tier is the
 * operator's call. The notice tier is the default and floors per thread the way every notice does,
 * so a session flapping between two models costs one message a minute rather than one a poll; the
 * alert tier carries the mention that reaches a phone and rides the per-thread volume window below.
 *
 * Fire-and-forget, like every other write off this path: it is called from the transcript reader,
 * which is mid-pass over a batch of lines, and a message that could not be posted costs a change the
 * operator reads on the card instead. A session with no thread posts nothing at all, which is the
 * steady state of a broker running without Discord. A write the tier refused (a floored notice, a
 * refused alert) is logged content-free, because this message is the change's only push signal and
 * a silent drop would leave nothing saying it never went.
 */
export function modelChangeNotice(options: {
  threadFor: (sessionId: string) => string | null;
  writer: Pick<ThreadWriter, "notice" | "alert">;
  /** Every operator, whom the alert tier mentions, and the knob that decides whether it is used. */
  operatorIds: readonly string[];
  alertTier: boolean;
  /**
   * The alert tier's own per-thread volume window, its own instance and never a shared one. The
   * change is read from a transcript another program writes, so a model string alternating there
   * can report one change per poll, and with the knob on each change is a mention-bearing write:
   * the security model's rule for that class is a window of its own, because a write bounded only
   * by the shared post budget lets a local process park every session on the host. Past the ping
   * ceiling the alert lands without its mention; past the post ceiling nothing is written and the
   * drop is logged content-free. The notice tier never consults it: a notice carries no mention
   * and already floors per thread.
   */
  volume: (threadId: string) => "ping" | "quiet" | "drop";
  log: (message: string) => void;
}): (change: ModelChange) => void {
  return (change) => {
    const threadId = options.threadFor(change.sessionId);
    if (threadId === null) return;
    let operatorIds: readonly string[] = [];
    if (options.alertTier) {
      const level = options.volume(threadId);
      if (level === "drop") {
        options.log(
          `broker: session ${change.sessionId}'s model-change alert is over its window; the message is dropped`,
        );
        return;
      }
      operatorIds = level === "ping" ? options.operatorIds : [];
    }
    const text = renderModelChange({
      operatorIds,
      from: change.from,
      to: change.to,
      downgrade: change.downgrade,
    });
    void (async () => {
      try {
        if (options.alertTier) {
          const posted = await options.writer.alert(threadId, text, operatorIds);
          if (posted.status !== "ok") {
            options.log(
              `broker: session ${change.sessionId}'s model-change alert was not written; ` +
                "the message is dropped, not retried",
            );
          }
        } else {
          const written = await options.writer.notice(threadId, text);
          if (!written) {
            options.log(
              `broker: session ${change.sessionId}'s model-change notice was floored or refused; ` +
                "the message is dropped, not retried",
            );
          }
        }
      } catch {
        // The message is composed from transcript-sourced model strings, so the error detail is
        // withheld: it can quote what it failed to post.
        options.log(
          `broker: session ${change.sessionId}'s model-change message could not be posted; ` +
            "the error detail is withheld, it can carry content",
        );
      }
    })();
  };
}

/**
 * Writes the one talk ring line a session's model change earns on a host with no Discord, under the
 * session's lineage, and nothing for a session with none. The line is `renderPlainModelChange`'s, so
 * a forced downgrade carries the cause the thread's message would carry.
 *
 * The change is read from a transcript another program writes, so a model string alternating there
 * can report one change per poll. The window bounds the lines per lineage at the model-change
 * ceilings; past its post ceiling the line is dropped and the log says so with the session id, and
 * never a model name, since the names are transcript-sourced.
 */
function modelChangeLine(options: {
  talkTap: TalkTap;
  lineageOf: (sessionId: string) => string | null;
  volume: (lineage: string) => "ping" | "quiet" | "drop";
  log: (message: string) => void;
}): (change: ModelChange) => void {
  return (change) => {
    const lineage = options.lineageOf(change.sessionId);
    if (lineage === null) return;
    if (options.volume(lineage) === "drop") {
      options.log(
        `broker: session ${change.sessionId}'s model-change line is over its window; the line is dropped`,
      );
      return;
    }
    try {
      options.talkTap.push(lineage, {
        kind: "model-change",
        author: null,
        senderClass: null,
        text: renderPlainModelChange({ from: change.from, to: change.to, downgrade: change.downgrade }),
      });
    } catch {
      options.log(
        `broker: session ${change.sessionId}'s model-change line could not be written; ` +
          "the error detail is withheld, it can carry content",
      );
    }
  };
}

/**
 * The desk's terminal-state notifier, as the message edit it performs.
 *
 * Every trigger rewrites the ask's own thread message and strips its components, because a message
 * whose buttons answer a hold that has ended is a tap that reports a failure and changes nothing.
 * An entry whose alert never landed has no message to rewrite and edits nothing: there is no id to
 * aim at, and aiming at anything else would rewrite another message in the thread.
 *
 * Fire-and-forget by construction, because the notifier is called on the response path: the held
 * response is already answered by the time this runs, so an edit that cannot be made costs a stale
 * message rather than a stuck session, and the desk's own guard keeps a throw out of that path
 * either way.
 */
export function questionCloseOut(options: {
  edit: (
    threadId: string,
    messageId: string,
    text: string,
    components: readonly ActionRow[],
  ) => Promise<CallOutcome<null>>;
  /**
   * The edits already on the wire for this entry's message, which this one goes behind: the prompt
   * edits that draw it live, and any earlier close-out. Both orders matter, because all three aim at
   * the one message: a prompt edit landing after would put components back on a message whose hold
   * has ended, and a close-out landing after a later one would leave the message telling the
   * operator to answer a question that has since been answered.
   */
  drawing: PromptEdits;
  log: (message: string) => void;
}): (sessionId: string, state: QuestionTerminalState, detail: QuestionTerminalDetail) => void {
  return (sessionId, state, detail) => {
    const alert = detail.alert;
    if (alert === null) return;
    const answers = detail.answers;
    const content = renderQuestionOutcome({
      state,
      questions: detail.questions,
      answers: answers !== null && answers.kind === "answers" ? answers.answers : null,
      response: answers !== null && answers.kind === "response" ? answers.response : null,
      superseded: detail.superseded,
    });
    // What each state writes is composed before it takes its place in the queue, so an edit waiting
    // behind another writes what its own trigger meant rather than what the message says by the
    // time the wire is free.
    void options.drawing
      .closeOut(detail.entryId, async () => {
        const outcome = await options.edit(alert.threadId, alert.messageId, content, []);
        if (outcome.status === "ok") return;
        // The state and the transport's error class only: the message this failed to write renders
        // question text, and conversation content never appears in the broker log at any level.
        options.log(
          `broker: could not close out session ${sessionId}'s question message: ` +
            (outcome.status === "rate-limited" ? "rate limited" : outcome.error),
        );
      })
      .catch(() => {
        options.log(
          "broker: closing out a question message failed; the error detail is withheld, " +
            "it can carry content",
        );
      });
  };
}

/**
 * The edits still on the wire for a held ask's one message, and the order the writers aiming at it
 * take.
 *
 * Three writers reach that message: the edits that draw it as a live prompt, and the close-outs that
 * rewrite it as each state of the hold ends. A close-out is fire-and-forget off the response path,
 * so without an order a prompt edit issued a moment earlier lands a moment later and puts live
 * components back over a hold that has already answered its session, where every tap is a failure
 * the operator has no way to read; and a close-out issued a moment earlier lands a moment later and
 * leaves the message telling the operator to answer at a console for a question the console already
 * answered. Both edits register under the entry id, and a close-out runs behind whatever it finds
 * there, so the writes to one message are serialized in the order their triggers fired. The map
 * holds an entry only while one of those edits is in flight.
 */
export type PromptEdits = {
  /** Runs one prompt edit for an entry, registered so a close-out for it waits behind. */
  draw: <Result>(entryId: string, run: () => Promise<Result>) => Promise<Result>;
  /** Runs one close-out edit for an entry, behind every edit already writing that message. */
  closeOut: <Result>(entryId: string, run: () => Promise<Result>) => Promise<Result>;
};

export function createPromptEdits(): PromptEdits {
  const inFlight = new Map<string, Promise<unknown>>();
  /** Holds the entry's place until this edit finishes, and only while it is the last registered. */
  const register = (entryId: string, running: Promise<unknown>): void => {
    inFlight.set(entryId, running);
    const forget = (): void => {
      if (inFlight.get(entryId) === running) inFlight.delete(entryId);
    };
    running.then(forget, forget);
  };
  // A failed edit is still a finished one, and each edit reports its own refusal: a wait on one
  // carries no outcome and never rejects on its account.
  const done = (): void => {};
  return {
    draw(entryId, run) {
      // Started before it is registered, and nothing between the two lines yields: `run` reads the
      // entry and issues its edit synchronously, so a close-out firing from here on either finds
      // this edit registered or has not been provoked yet.
      const running = run();
      register(entryId, running);
      return running;
    },
    closeOut(entryId, run) {
      const ahead = inFlight.get(entryId);
      // Registered as the wait rather than after it, which is what orders two close-outs against
      // each other: a close-out arriving while this one waits finds this whole chain in the map and
      // goes behind it, where finding only the edit this one is waiting on would put the two of them
      // on the wire together.
      const running = (ahead === undefined ? Promise.resolve() : ahead.then(done, done)).then(run);
      register(entryId, running);
      return running;
    },
  };
}

/**
 * The pause held before each continuation post of one ask.
 *
 * The per-thread window bounds how many continuations an hour of asks may post; it bounds no burst,
 * and the resource underneath is burst-sensitive. A create-message 429 is not waited out here: the
 * transport rejects on it, the writer counts the rejection as a block on its post budget, and that
 * budget is one instance shared by every thread's replies, notices, and alerts, so a burst dense
 * enough to earn a 429 in one thread silences the permission prompts in all of them until it lifts.
 *
 * Sized against an assumed create-message allowance of five posts per five seconds per channel.
 * That allowance is inferred, not published: Discord documents no number for this bucket, and the
 * budget this pace protects exists precisely because the limit is only knowable from the headers
 * Discord returns. At this pace an ask's alert and the continuations behind it place at most five
 * posts in any five-second window. What it costs is latency, this pace once per continuation, so an
 * ask at `MAX_CONTINUATION_MESSAGES` waits that many multiples of it before its interactive prompt
 * appears. That is the trade this one knob makes: move it up to buy more headroom against the
 * bucket, down to buy back the wait.
 */
export const CONTINUATION_POST_PACE_MS = 1_200;

/** How often the retention pass runs after the one at start: once a day. */
const ATTACHMENT_PRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Whether the folder CHANNEL_ATTACHMENT_DIR names is still the one the start claimed: a directory
 * as `lstat` reads it, whose real path is its parent's real path joined to its name, as
 * `namesItsOwnFolder` checks, holding `ATTACHMENT_MARKER` as a regular file as `lstat` reads it. The
 * real-path check catches a junction `lstat` reports as a plain directory. Nothing is written. Any
 * failure to read is a no.
 */
async function claimStands(root: string): Promise<boolean> {
  try {
    if (!(await lstat(root)).isDirectory()) return false;
    if (!(await namesItsOwnFolder(root))) return false;
    return (await lstat(path.join(root, ATTACHMENT_MARKER))).isFile();
  } catch {
    return false;
  }
}

/**
 * One retention pass over the attachments folder `root`, writing its counts through `note`. It
 * reports counts only: a file name is sender-chosen content and stays out of the log, as does the
 * folder it sat in. It resolves on every path, so a surprise becomes neither an unhandled rejection
 * nor an uncaught exception out of the timer. Apart from `startBroker` so a test reads its lines.
 *
 * A `named` folder, one CHANNEL_ATTACHMENT_DIR names, is checked before each pass, since the claim
 * is read once at start and the pass runs daily, and a folder replaced by a junction since would
 * steer the deletes outside it. Where the check fails the pass deletes nothing and writes one line
 * with no path; the broker keeps saving, and the next pass checks again, so a repaired folder is
 * pruned again with no restart. The check narrows the gap between a check and a delete and does not
 * close it. The default folder is the broker's own and takes no check. Either folder's pass skips a
 * session folder whose real path sits outside the folder, and writes one line counting them.
 */
export async function retentionPass(
  root: string,
  named: boolean,
  retainDays: number,
  now: number,
  note: (message: string) => void,
): Promise<void> {
  try {
    if (named && !(await claimStands(root))) {
      note(
        "broker: attachment retention skipped: the folder CHANNEL_ATTACHMENT_DIR names is not a folder " +
          "holding the broker's marker",
      );
      return;
    }
    const { deleted, removed, failed, skipped } = await pruneAttachments(root, retainDays, now);
    if (deleted > 0 || removed > 0 || failed > 0) {
      note(
        `broker: attachment retention deleted ${deleted} file(s), removed ${removed} folder(s), ` +
          `${failed} failure(s)`,
      );
    }
    if (skipped > 0) {
      note(
        `broker: attachment retention skipped ${skipped} session folder(s) whose real path is outside ` +
          "the attachments folder",
      );
    }
  } catch {
    // Every failure is dropped here, for the reason above.
  }
}

/**
 * Turns the notice a question's alert landed as into the interactive message that answers it, or
 * releases the hold so the question is handed back to the session.
 *
 * The notice is posted first and the components follow it by edit, because the entry id every
 * component is addressed by does not exist until the hold does, and the hold is created after the
 * delivery starts: the intake calls the alert seam before the hold seam, since the hold is gated on
 * whether that alert went out. What the ordering buys is that the post's own round trip is the wait
 * the hold is created in, so by the time Discord answers, the desk either holds this ask or never
 * will.
 *
 * An ask no single message can carry rides continuation messages, and they are posted before the
 * edit that references them: the interactive message's spill markers say the rest is continued
 * below, so a marker drawn above messages that never arrived sends the operator hunting for text
 * that does not exist. An ask that fits posts nothing at all. The posts are spaced by
 * `CONTINUATION_POST_PACE_MS` and the hold is re-read before each one, so an ask answered, expired,
 * or shut down partway through stops posting where it stands.
 *
 * Every branch but the upgrade releases the hold, and all of them land on an alerted phone and a
 * question handed back to the session to ask in words: a post that came back with no message id has nothing to edit,
 * an ask this thread cannot answer faithfully would be parked behind components that never finish
 * or answer with a map the session cannot read, a continuation the thread refused would leave the
 * marker above it pointing at nothing, and a refused upgrade would leave a readable message with no
 * controls above a four-hour hold, which is the one outcome worse than no hold at all. What releases
 * nothing is the ask the desk no longer holds or has already drawn a message for, where this call
 * noted nothing on the entry and has nothing to undo, and the ask whose hold ended while its
 * continuations were posting or under the edit, where the close-out has already run.
 *
 * An ask the desk no longer holds because the operator's page answered or released it while this
 * notice was on its way had no message for its close-out to rewrite. The desk keeps how it closed,
 * and this notice is rewritten through the same close-out to the line that state draws, so the
 * thread never shows open a question that has closed.
 *
 * The prompt is drawn from the selections the desk holds when the edit is issued, the way a
 * tap-refresh draws them, because the page can pick before the notice comes back or while the
 * continuations post.
 *
 * Every release that follows a noted alert names the entry rather than the session and digest. The
 * continuation posts are a window several round trips wide, and a session whose hold ends inside it
 * can re-post the same ask and be given a new entry carrying the same digest, which a release by
 * digest would end instead of this one.
 */
export function questionUpgrade(options: {
  desk: {
    held: (sessionId: string, digest: string) => QuestionEntryView | null;
    alertLost: (sessionId: string, digest: string) => void;
    releaseEntry: (entryId: string) => boolean;
    noteAlert: (sessionId: string, digest: string, alert: QuestionAlert) => string | null;
    entry: (entryId: string) => QuestionEntryView | null;
    closedBeforeAlert: (
      sessionId: string,
      digest: string,
      alert: QuestionAlert,
    ) => { state: QuestionTerminalState; detail: QuestionTerminalDetail } | null;
  };
  /** The desk's terminal-state notifier, which draws a closed ask's notice in its closed line. */
  closeOut: (sessionId: string, state: QuestionTerminalState, detail: QuestionTerminalDetail) => void;
  edit: (
    threadId: string,
    messageId: string,
    text: string,
    components: readonly ActionRow[],
  ) => Promise<CallOutcome<null>>;
  /**
   * Posts one plain message into the ask's thread, which is how a continuation lands. One message
   * per call and never split: the texts arrive already bounded under the message ceiling, so a
   * seam that split one would break the packing the renderer did.
   */
  post: (threadId: string, text: string) => Promise<CallOutcome<{ messageId: string | null }>>;
  /** The pause between continuation posts. Injected the way `now` is, so a test drives the pacing. */
  wait: (ms: number) => Promise<void>;
  drawing: PromptEdits;
  operatorIds: readonly string[];
  log: (message: string) => void;
}): (input: {
  sessionId: string;
  threadId: string;
  messageId: string | null;
  questions: readonly AskedQuestion[];
}) => Promise<void> {
  return async ({ sessionId, threadId, messageId, questions }) => {
    const digest = questionDigest(questions);
    const entry = options.desk.held(sessionId, digest);
    if (entry === null) {
      // Nothing is held for this ask, so there is nothing to upgrade and nothing to release. With no
      // message id, a record of the ask closing before its notice came back would wait for a notice
      // that never comes, so each alert-null record of the ask is dropped, or kept marked as waiting
      // on no notice where the page answered. Where the ask closed before this notice came back, the
      // notice is drawn in that closed state; otherwise it stands as the alert it is.
      if (messageId === null) {
        options.desk.alertLost(sessionId, digest);
        return;
      }
      const closed = options.desk.closedBeforeAlert(sessionId, digest, { threadId, messageId });
      if (closed !== null) options.closeOut(sessionId, closed.state, closed.detail);
      return;
    }
    if (messageId === null) {
      // A post with no message id has nothing to draw on and no notice is coming, so the hold is
      // released, and the ask's alert-null records are dropped, or kept marked as waiting on no
      // notice where the page answered.
      options.desk.alertLost(sessionId, digest);
      return;
    }
    if (!answerableFromThread(entry.questions, entry.questionsInput)) {
      // The alert is noted before the release, so the release is an alerted close: the close-out
      // rewrites this notice as released, and the question goes back to the session to ask in words.
      options.desk.noteAlert(sessionId, digest, { threadId, messageId });
      options.desk.releaseEntry(entry.id);
      return;
    }
    // The entry is live here and carries no message yet, which is what makes the alert safe to note
    // and the components safe to address. The hold can end between this line and the edit, because
    // the continuation posts below are round trips to Discord: what keeps the edit off a message the
    // desk has closed out is the re-read inside `draw`, not this read.
    const entryId = options.desk.noteAlert(sessionId, digest, { threadId, messageId });
    if (entryId === null) return;
    // Only this render's continuations are posted. They are composed from the questions alone, so
    // they are the texts the prompt drawn below names whatever the selections are by then.
    const prompt = renderQuestionPrompt({
      operatorIds: options.operatorIds,
      entryId,
      questions,
      selections: questions.map(() => []),
    });
    // The overflow goes up first and in order, so the markers the edit below draws always point at
    // messages already in the thread. A refused post ends the upgrade instead of skipping the text:
    // the release's own terminal edit rewrites this message into the closed line saying the session
    // was told to ask in a message, which is what the reader gets in place of a prompt whose markers
    // name nothing.
    for (const [at, text] of prompt.continuations.entries()) {
      await options.wait(CONTINUATION_POST_PACE_MS);
      // Read after the pace and before every post, because each post is a round trip and the hold
      // can be answered, expire, or be released by a shutdown across any of them. Posting on is
      // three costs for an ask nobody is waiting on: create-message budget the permission prompts
      // share, slots of the continuation window a later legitimate ask in this thread needs, and a
      // run of "continued from above" messages under a message the close-out has already rewritten
      // to say the question is closed. Nothing is released here, because the close-out has run.
      if (options.desk.entry(entryId) === null) return;
      const posted = await options.post(threadId, text);
      if (posted.status === "ok") continue;
      const released = options.desk.releaseEntry(entryId);
      // Counts, the session id, and the transport's error class only: the message that failed to
      // post is question text, and conversation content never appears in the broker log at any
      // level. What the release answered is reported rather than assumed, because the hold can have
      // ended while this post was on the wire.
      options.log(
        `broker: session ${sessionId}'s question could not post continuation ${String(at + 1)} of ` +
          `${String(prompt.continuations.length)} and ` +
          (released ? "released its hold" : "found its hold already ended") +
          ": " +
          (posted.status === "rate-limited" ? "rate limited" : posted.error),
      );
      return;
    }
    const upgraded = await options.drawing.draw(entryId, async () => {
      // Read inside the queue and with nothing yielding between this line and the edit, the way a
      // tap-refresh reads: the continuation posts above hold this call open across several round
      // trips, and an entry that resolved or expired inside them is one whose message has already
      // been rewritten to its terminal state. Drawing the prompt onto it now would put live
      // components over a closed ask, which is a row of taps that report failures.
      const live = options.desk.entry(entryId);
      if (live === null || live.alert === null) return null;
      // Drawn from the entry's live selections, as a tap-refresh draws them: a pick made from the
      // page before the notice came back, or while the continuations posted, is on the desk, and a
      // prompt drawn from none would show empty menus over it.
      const drawn = renderQuestionPrompt({
        operatorIds: options.operatorIds,
        entryId,
        questions,
        selections: live.selections,
      });
      return options.edit(threadId, messageId, drawn.content, drawn.components);
    });
    // The ask that ended mid-posting leaves nothing to release: its close-out has already run.
    if (upgraded === null || upgraded.status === "ok") return;
    // The release's own terminal edit rewrites this message: the alert is on the entry by now, so
    // what the operator ends up reading is the closed-out line saying the session was told to ask in
    // a message, not the notice this edit failed to replace.
    const released = options.desk.releaseEntry(entryId);
    options.log(
      `broker: session ${sessionId}'s question kept the plain notice and ` +
        (released ? "released its hold" : "found its hold already ended") +
        ": " +
        (upgraded.status === "rate-limited" ? "rate limited" : upgraded.error),
    );
  };
}

/**
 * The seam a question's continuation messages are posted through: the plain reply route, under a
 * per-thread window of its own.
 *
 * The window is why this is a function rather than the writer's `reply` handed straight to the
 * upgrade. `reply`, `notice`, and `alert` spend one create-message budget, and `alert` is the route
 * a permission prompt rides, so what bounds the question surface's spend against the approval
 * channel is the count of posts one thread's questions may make. An admitted ask costs one alert
 * plus up to `MAX_CONTINUATION_MESSAGES` continuations, and the alert window bounds only the first
 * of those, so the continuations carry a ceiling of their own here.
 *
 * Its own window instance, never the question alert's or the permission desk's: shared stamps would
 * let a run of one class spend the other's slots and hold it back, losing a question's writes and
 * delaying a permission prompt until its relay's next offer. Both ceilings are set to the same
 * number because a continuation carries no mention: there is nothing for the quiet tier to mean
 * here, and the only outcome that matters is the refusal.
 *
 * A refusal is reported as a failed write rather than a silent skip, because the caller's answer to
 * a continuation that did not land is to release the hold: the interactive message's markers name
 * the continuations, so a marker with nothing under it is worse than the hand-back the release
 * falls back to. The refusal names no thread and no content, so the caller's log line stays as
 * content-free as every other one on this path.
 */
export function continuationPosts(options: {
  reply: (threadId: string, text: string) => Promise<CallOutcome<{ messageId: string | null }>>;
  now: () => number;
}): (threadId: string, text: string) => Promise<CallOutcome<{ messageId: string | null }>> {
  const volume = createAlertVolume({
    now: options.now,
    pingCeiling: MAX_QUESTION_CONTINUATIONS_PER_WINDOW,
    postCeiling: MAX_QUESTION_CONTINUATIONS_PER_WINDOW,
    windowMs: ALERT_WINDOW_MS,
  });
  return async (threadId, text) => {
    if (volume(threadId) === "drop") {
      return {
        status: "failed",
        error: "the question continuations are over their window",
        rate: NO_RATE_INFO,
      };
    }
    return options.reply(threadId, text);
  };
}

/**
 * Redraws a held ask's own message so the operator sees the selections the desk has accumulated.
 *
 * A select reports its whole selection back to Discord, but the client rebuilds the menu from the
 * message, so an ask whose message is never rewritten shows the placeholder again after every
 * choice. Rendered with every operator's ID whatever tier the alert was posted under, because an
 * edit resolves no mention at all: the transport names none, so the pill renders and pings nobody.
 *
 * The view arrives from a read taken before the press was acknowledged, so the entry it describes
 * can have ended since. Read again here, and the edit is issued only for an entry the desk still
 * holds under the same id: a redraw over a resolved hold is live components above a session that
 * has already moved on.
 */
export function questionRefresh(options: {
  desk: { entry: (entryId: string) => QuestionEntryView | null };
  edit: (
    threadId: string,
    messageId: string,
    text: string,
    components: readonly ActionRow[],
  ) => Promise<CallOutcome<null>>;
  drawing: PromptEdits;
  operatorIds: readonly string[];
  log: (message: string) => void;
}): (entry: QuestionEntryView) => Promise<void> {
  return async (entry) => {
    const outcome = await options.drawing.draw(entry.id, async () => {
      const live = options.desk.entry(entry.id);
      if (live === null || live.alert === null) return null;
      const prompt = renderQuestionPrompt({
        operatorIds: options.operatorIds,
        entryId: live.id,
        questions: live.questions,
        selections: live.selections,
      });
      const { threadId, messageId } = live.alert;
      return options.edit(threadId, messageId, prompt.content, prompt.components);
    });
    if (outcome === null || outcome.status === "ok") return;
    // The state and the transport's error class only: the message this failed to write renders
    // question text, and conversation content never appears in the broker log at any level. A
    // failed redraw costs a menu showing its placeholder rather than the operator's own choice,
    // because the selection is already recorded on the desk.
    options.log(
      `broker: could not redraw session ${entry.sessionId}'s question message: ` +
        (outcome.status === "rate-limited" ? "rate limited" : outcome.error),
    );
  };
}

/**
 * What the fleet usage card is built from: the two conditions it exists under, what it reads on
 * every pass, and where the thread it owns is persisted.
 *
 * Assembled here rather than inline so the seam between this broker and the card is drivable with a
 * stub transport. `startBroker` builds its card from this function and from nothing else, which is
 * what keeps the seam a test can reach the same one production runs.
 *
 * The binding gets its own file beside the registry snapshot rather than a record inside
 * `discord-threads.json`: that file belongs to the session surface, which retires and deletes every
 * binding in it that no registry record claims, and no record will ever claim this one.
 *
 * The session list is recomputed each pass rather than pushed, so a prompt answered between ticks
 * stops showing as waiting without anything having to remember to clear it, exactly as the surface
 * refresh does.
 */
export function usageCardWiring(options: {
  config: Pick<BrokerConfig, "stateFile" | "usageCacheRoot" | "usageCard" | "usageCardRefreshMs">;
  /** Null when no Discord is configured, which is the other way the card is not built at all. */
  channel: UsageCardChannel | null;
  registry: Pick<Registry, "list">;
  /** The sessions holding an unanswered permission prompt, read fresh on every pass. */
  waiting: () => ReadonlySet<string>;
  /**
   * Whether a session stands blocked on the kit's goal event stream, read fresh on every pass. The
   * same helper the surface refresh reads, so the fleet card and the thread cannot disagree.
   */
  blocked: (record: Pick<SessionRecord, "sessionId" | "lastEngagementAt">) => boolean;
  /** Whether the transcript tailer is running, which is what the card's footer note reports. */
  interimMirror: boolean;
  /** The login watch's map, read on every pass; absent where no watch runs. */
  logins?: () => ReadonlyMap<number, number>;
  log: (message: string) => void;
  onError: (message: string) => void;
}): UsageCardOptions {
  const file = path.join(path.dirname(options.config.stateFile), "usage-card.json");
  return {
    enabled: options.config.usageCard,
    channel: options.channel,
    sessions: () => {
      const waiting = options.waiting();
      return options.registry
        .list()
        .map((record) =>
          toView(record, {
            needsAttention: waiting.has(record.sessionId),
            blocked: options.blocked(record),
          }),
        );
    },
    interimMirror: options.interimMirror,
    cacheRoot: options.config.usageCacheRoot,
    binding: () => loadUsageBinding(file, { log: options.log }),
    onBind: (binding) => {
      try {
        saveUsageBinding(file, binding);
      } catch (error) {
        options.onError(`broker: cannot write the usage card binding to ${file}: ${String(error)}`);
      }
    },
    refreshMs: options.config.usageCardRefreshMs,
    now: Date.now,
    log: options.log,
    logins: options.logins,
  };
}

/**
 * What the fleet board card is built from: the three conditions it exists under, the feeds it reads
 * on every pass, and where the thread it owns is persisted.
 *
 * Assembled here rather than inline for the reason the usage card's wiring is: it is the seam between
 * this broker and the card, and `startBroker` builds its card from this function and from nothing
 * else, so the seam a test reaches is the one production runs.
 *
 * The binding gets its own file beside the usage card's, since the two cards are independent surfaces
 * built under separate knobs.
 */
export function boardCardWiring(options: {
  config: Pick<
    BrokerConfig,
    | "stateFile"
    | "boardCard"
    | "boardProjects"
    | "boardCardRefreshMs"
    | "boardEventsPath"
    | "boardRosterPath"
  >;
  /** Null when no Discord is configured, which is one of the three ways the card is not built. */
  transport: DiscordTransport | null;
  log: (message: string) => void;
  onError: (message: string) => void;
  /** The relay pipe lookup and the time since the broker started, which each persona's relay
   * state is read from. Absent, every persona's relay state is null. */
  relay?: BoardCardOptions["relay"];
}): BoardCardOptions {
  const file = path.join(path.dirname(options.config.stateFile), "board-card.json");
  return {
    enabled: options.config.boardCard,
    transport: options.transport,
    roots: options.config.boardProjects,
    rosterPath: options.config.boardRosterPath,
    eventsPath: options.config.boardEventsPath,
    binding: () => loadBoardBinding(file, { log: options.log }),
    onBind: (binding) => {
      try {
        saveBoardBinding(file, binding);
      } catch (error) {
        options.onError(`broker: cannot write the board card binding to ${file}: ${String(error)}`);
      }
    },
    refreshMs: options.config.boardCardRefreshMs,
    now: Date.now,
    log: options.log,
    relay: options.relay,
  };
}

/**
 * How long one reason for a failed decisions-card save waits before it is logged again. The save
 * runs once per refresh pass, and a disk that keeps refusing would otherwise write the same line
 * every pass, on the sibling cards' own window.
 */
const DECISIONS_SAVE_REPEAT_WINDOW_MS = 5 * 60 * 1000;

/**
 * The repeat log for the decisions card's ask-map save, keyed by the fixed phrase naming the file;
 * the error's own text rides beside it, so the first line of a run still says why.
 */
export const DECISIONS_SAVE_REPEAT_LOG: RepeatLogSurface<[detail: string]> = {
  windowMs: DECISIONS_SAVE_REPEAT_WINDOW_MS,
  firstLine: (reason, detail) => `${reason}: ${detail}`,
  countLine: (reason, suppressed) =>
    `${reason} occurred ${String(suppressed)} more time(s) in the last ` +
    `${String(DECISIONS_SAVE_REPEAT_WINDOW_MS / 60_000)} minutes`,
};

/**
 * The decisions card's session seam: the live session carrying a persona's lineage, with its thread,
 * as the sightings resolve a ledger entry's link through it. Resolved once per persona per pass
 * rather than once per entry: `beginPass` opens a fresh memo, and `session` reads through it, so a
 * registry listing is taken at most once per persona between two passes. Read outside a pass, the
 * seam answers from the last pass's memo, which is the state the card last drew.
 */
export function decisionsSessionSeam(options: {
  registry: Pick<Registry, "list">;
  threadFor: (sessionId: string) => string | null;
}): { session: (lineage: string) => SightingSession | undefined; beginPass: () => void } {
  let memo = new Map<string, SightingSession | undefined>();
  return {
    beginPass: () => {
      memo = new Map();
    },
    session: (lineage) => {
      if (memo.has(lineage)) return memo.get(lineage);
      const record = liveByLineage(options.registry.list(), lineage);
      const resolved =
        record === null
          ? undefined
          : { sessionId: record.sessionId, threadId: options.threadFor(record.sessionId) };
      memo.set(lineage, resolved);
      return resolved;
    },
  };
}

/**
 * The lineage takeover's caller-side act: the restart notice posts to the thread that passes to the
 * successor, and the thread's receipts are restored.
 *
 * The post is skipped on a null thread ID, since there is nowhere to post into and the very next
 * pass opens the thread.
 * The thread's receipts are restored too. The status reader closes an error episode through the
 * session's thread, and the departed session no longer has one, so its ⚠️ mark would otherwise stay
 * on the thread for every later message.
 *
 * The new line is posted before any earlier one is deleted, so the thread never shows no restart
 * line, and only a post that answered ok reaches the restart notice keeper, which deletes the
 * earlier lines by the ids it holds and then, for a thread whose history it has not read whole,
 * reads it once for older restart lines. A post that failed deletes nothing. One rebind runs at a
 * time per thread: a second for a thread whose first is still posting, deleting or reading runs
 * after it, so two restarts in quick succession end with one remembered line. The handler itself
 * returns at once and never holds the surface's reconciliation pass.
 */
export function rebindHandling(options: {
  /** Absent for a caller with no receipt tracker, which leaves the restore a no-op. */
  receipts?: Pick<ReceiptTracker, "restore"> | null;
  post: (input: { threadId: string; text: string }) => Promise<CallOutcome<{ messageId: string | null }>>;
  /** Null for a caller that keeps no restart notices, which posts the line and deletes nothing. */
  notices: Pick<RestartNotices, "landed" | "retires"> | null;
  /** Null for a caller with no log, which leaves a rebind that threw unreported. */
  log: ((message: string) => void) | null;
}): (event: { lineage: string; fromSessionId: string; toSessionId: string; threadId: string | null }) => void {
  // The rebind in flight for each thread, the tail the next one for that thread runs after.
  const inFlight = new Map<string, Promise<void>>();
  return (event) => {
    if (event.threadId === null) return;
    const threadId = event.threadId;
    options.receipts?.restore(threadId);
    // Read when the event fires, so a retire that lands while this rebind waits its turn is seen.
    const since = options.notices?.retires(threadId) ?? 0;
    const run = async (): Promise<void> => {
      const posted = await options.post({ threadId, text: renderRestartNotice(event.lineage) });
      if (posted.status !== "ok") return;
      await options.notices?.landed(threadId, posted.value.messageId, since);
    };
    const previous = inFlight.get(threadId);
    // Started at once where nothing is in flight, so the post is sent in this call as it always was.
    // Settled either way before the next one runs, so one rebind that threw cannot stop the thread's
    // later ones; the post reports its own failures as outcomes and the keeper catches its own file
    // write, so nothing here is expected to throw, and one that does is logged with its thread.
    const current = (previous === undefined ? run() : previous.then(run)).then(
      () => undefined,
      (error: unknown) => {
        options.log?.(`broker: the restart notice rebind for thread ${threadId} threw: ${String(error)}`);
      },
    );
    inFlight.set(threadId, current);
    void current.then(() => {
      if (inFlight.get(threadId) === current) inFlight.delete(threadId);
    });
  };
}

/**
 * The registry mutate step that forgets each session the registry dropped. It keeps the session ids
 * of the list it last saw, first `seed`'s, and each call compares the new list with them: every id
 * the new list no longer carries is handed to the callback `forget` returns, in the order the ids
 * were listed, after the kept ids become the new list's. A session that ended and is still listed
 * is not dropped, so a reader of its receipts still finds them until the prune. `forget` is read at
 * each call, so a callback assigned after this is built still runs, and a null one forgets nothing.
 */
export function createDroppedSessionForgetter(
  seed: readonly SessionRecord[],
  forget: () => ((sessionId: string) => void) | null,
): (sessions: readonly SessionRecord[]) => void {
  let listed = new Set(seed.map((record) => record.sessionId));
  return (sessions) => {
    const current = new Set(sessions.map((record) => record.sessionId));
    const dropped = [...listed].filter((sessionId) => !current.has(sessionId));
    listed = current;
    const callback = forget();
    if (callback !== null) for (const sessionId of dropped) callback(sessionId);
  };
}

/**
 * The Jev key the response gate and the voice's ranking use, read once from the one file
 * `CHANNEL_JEV_KEY_FILE` names, or null where neither needs it or the file is unusable and only the
 * voice wanted it. The earlier name `CHANNEL_INBOX_JUDGE_KEY_FILE` names the same file, and a host
 * still setting it gets one warning naming the new name, whichever consumers are on.
 *
 * The two consumers fail differently. The gate, in `shadow` or `live`, has asked for every message
 * in a gated thread to be judged, and a broker that silently could not judge would deliver on the
 * age cap alone in `live` and journal nothing in `shadow`, a week of shadow rows that never
 * existed: so it refuses to start. The refusal names the mode, the variable and the cause, never
 * the file's contents. The voice ranks spoken turns with the key; without one every spoken turn
 * goes to the persona's session, which the voice-on log line says, so the voice alone never
 * refuses. A named file it cannot use is warned once, by the voice's name with the cause; an unset
 * file is the ordinary off state and warns nothing.
 */
export function readJudgeKey(
  config: Pick<BrokerConfig, "responseGate" | "jevKeyFile" | "jevKeyFileOldName" | "voice">,
  warn: (message: string) => void,
  // Injectable so a test reaches the refusal without a hardened file; the default is the check
  // the token file is held to.
  protect?: (file: string) => void,
): string | null {
  if (config.jevKeyFileOldName) {
    warn(
      "broker: CHANNEL_INBOX_JUDGE_KEY_FILE is the old name of CHANNEL_JEV_KEY_FILE, " +
        "move the path to CHANNEL_JEV_KEY_FILE and remove the old line",
    );
  }
  if (config.responseGate === "off" && !config.voice) return null;
  const prefix = "broker: the Jev key file ";
  let problem: string | null = null;
  const key = readJevKey(
    config.jevKeyFile,
    (line) => {
      problem = line;
    },
    protect,
  );
  if (key === null && problem !== null && config.responseGate === "off") {
    warn((problem as string).replace(prefix, "broker: the voice ranks no turn, its key file "));
  }
  if (key !== null || config.responseGate === "off") return key;
  const cause =
    problem === null
      ? "CHANNEL_JEV_KEY_FILE is unset"
      : (config.jevKeyFileOldName ? "the Jev key file " : "the file CHANNEL_JEV_KEY_FILE names ") +
        (problem as string).replace(prefix, "");
  throw new Error(`the response gate is ${config.responseGate} and needs the Jev key, but ${cause}`);
}

/**
 * What the broker says once the web surface is listening: one line every start writes, with the
 * login, device and summary peer counts, and a warning beside it where the peer list is set with no
 * device list. With no device list every node under an admitted login is already admitted to every
 * route, so the peer list adds nothing, and an operator who set it to bound a sibling sandbox learns
 * the gate is wider than they meant. Apart from `startBroker` so a test reads the counts without a
 * tailnet address to bind.
 */
export function webSurfaceStartLines(web: WebConfig, port: number): { note: string; warning: string | null } {
  const devices = web.devices === null ? " on any device" : ` on ${String(web.devices.length)} device(s)`;
  const note =
    `broker: web surface on http://${webBindLabel(web)}:${String(port)}, admitting ${String(web.operators.length)} login(s)` +
    `${devices} and ${String(web.summaryPeers.length)} summary peer(s)`;
  const warning =
    web.devices === null && web.summaryPeers.length > 0
      ? "broker: CHANNEL_WEB_DEVICES is unset, so every node under an admitted login is admitted to every " +
        "route and CHANNEL_WEB_SUMMARY_PEERS adds nothing"
      : null;
  return { note, warning };
}

/**
 * Whether a bind failed because the host does not hold the address yet, the one bind failure the
 * web surface waits out. Every other code is final: `EADDRINUSE` is a second broker or a foreign
 * process on the port, and no retry frees it.
 */
function addressNotAvailable(error: unknown): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === "EADDRNOTAVAIL";
}

export async function startBroker(
  config: BrokerConfig,
  options: {
    /** Ends the process once a restart has stopped the broker. A test passes a recorder. */
    exit?: (code: number) => void;
    /**
     * The clock the restart cooldown reads, in milliseconds, and the one the local door's reading
     * of asks ages by. Monotonic by default, so a wall clock set back neither lengthens the
     * cooldown nor keeps the door listing from a reading it should have replaced.
     */
    now?: () => number;
    /**
     * Whether Start-Broker.ps1's relaunch loop runs this broker, which it says by setting
     * CHANNEL_BROKER_SUPERVISED to 1. Read from the environment once, at start, when not given.
     */
    supervised?: boolean;
    /**
     * The web surface's bind seams, so a test reaches each bind outcome without a tailnet address
     * and runs a retry without waiting for it. `tailnetAddress` resolves the literal `tailscale` at
     * configuration load, as `loadWebConfig`'s context does, and `tailnetAddressAsync` resolves it
     * at each retry without blocking the listeners already serving. `listen` stands in for one bind
     * attempt and is handed the real one; `retry` arms the next attempt and returns its cancel.
     * Each is the real one when not given.
     */
    web?: WebConfigContext & {
      tailnetAddressAsync?: (cli: string) => Promise<string | null>;
      listen?: (bind: string, listen: (bind: string) => Promise<number>) => Promise<number>;
      retry?: (attempt: () => void, ms: number) => () => void;
    };
    /**
     * The question desk's timer, which arms each hold's expiry and bounds the shutdown flush, so a
     * test ends a hold without waiting it out. The real `setTimeout` when not given.
     */
    questionDeskTimer?: (callback: () => void, ms: number) => NodeJS.Timeout;
    /**
     * The local mode's blocked desk timer, which arms the repeating tick, so a test runs a tick
     * without waiting the interval and awaits the pass the callback returns. The real `setInterval`
     * when not given.
     */
    blockedDeskTimer?: (callback: () => Promise<void>, ms: number) => NodeJS.Timeout;
    /**
     * The login watch's run of claude-swap's list command, so a test starting the usage card or the
     * web surface spawns nothing. The real `runCswap` when not given.
     */
    loginRunner?: LoginRunner;
    /**
     * The kit's plan costs file the local door's plan reading joins to its rows, so a test names a
     * file under its own folder and never reads the account's home. `defaultPlanCostsPath()` when
     * not given. It is read only where the door's plan reading is built.
     */
    planCostsPath?: string;
  } = {},
): Promise<Broker> {
  const exit = options.exit ?? ((code: number): void => process.exit(code));
  const now = options.now ?? ((): number => performance.now());
  const supervised = options.supervised ?? process.env.CHANNEL_BROKER_SUPERVISED === "1";
  // The restart's state, declared before anything is bound because the relay routes can be asked
  // for a restart as soon as the listener is up. `startedAt` stays null until this function is about
  // to resolve, and a restart asked before then is refused by the cooldown as one asked at second 0.
  let startedAt: number | null = null;
  // The restart once one has begun. Set by the first begin rather than at acceptance, so a trigger
  // that accepts and never begins, as a route whose socket drops before its answer finishes does,
  // holds off no later restart. Every begin after the first, from any accepted answer, returns this
  // same run, so two triggers accepted together stop the broker and exit once.
  let restartRun: Promise<void> | null = null;
  // The stop once one has begun, from a signal or a restart. Declared here, with the restart's
  // state, because `restart` reads it and the routes can ask for one before the rest is bound.
  let stopping: Promise<void> | null = null;
  // Console output stays as it was: a broker run at a terminal, or under `npm test`, keeps seeing
  // it. The logger writes the same lines to a rotating file too, when one is configured, because a
  // scheduled task (S7) has no console for that output to land in.
  const logger = createLogger({
    file: config.logFile,
    maxBytes: config.logMaxBytes,
    maxFiles: config.logMaxFiles,
  });
  const warn = (message: string): void => {
    console.warn(message);
    logger.warn(message);
  };
  const note = (message: string): void => {
    console.log(message);
    logger.info(message);
  };

  // One line naming the gating keys this host leaves unset, by the rule `unsetGatingKeys` in
  // broker/settings.ts states, so a feature that stays dark for want of a key is named in the log. A
  // host that sets them all writes nothing. It is written before the refusals below, so a start they
  // refuse still names every unset key and not only the one that refused it.
  if (config.settingsUnset.length > 0) {
    note(`broker: settings left unset: ${config.settingsUnset.join(", ")} (docs/operations.md, Tunables)`);
  }

  // Read once, for the response gate and the voice alike, and before anything is opened or bound,
  // so a host whose gate cannot judge fails at once with the reason on disk: under the scheduled
  // task there is no console for the throw to reach.
  let judgeKey: string | null;
  // The transcription key, Inworld's, is read on the same terms, and only where the voice is on: a
  // named file the voice cannot use refuses the start, as an unusable Discord token file does, and
  // so does one outside the state root, the directory holding the state file.
  let sttKey: string | null;
  // And the speech key, Cartesia's, under the same rule.
  let speechKey: string | null;
  // And the fast tier's Anthropic key, under the same rule.
  let fastKey: string | null;
  // The web surface's configuration, on the same terms: null is the surface off, and a written
  // bind outside the tailnet or an empty operator list refuses the start here, before any listener
  // exists, with the key named on disk. The word `tailscale` where the CLI gives no address, or
  // one outside the range, loads pending instead, and the surface waits for its address.
  let web: WebConfig | null;
  // The folder saved attachments rest in, settled once here and handed to every user of it: the
  // files store, the intake and with it the restore of held buffers, and the retention pass. It is
  // the folder CHANNEL_ATTACHMENT_DIR names, or the `attachments` child of the state file's folder.
  const attachmentRoot =
    config.attachmentDir === null
      ? attachmentsRoot(path.dirname(config.stateFile))
      : path.resolve(config.attachmentDir);
  try {
    judgeKey = readJudgeKey(config, warn);
    const stateRoot = path.dirname(config.stateFile);
    sttKey = config.voice ? readVoiceSttKey(config.voiceSttKeyFile, stateRoot) : null;
    speechKey = config.voice ? readSpeechKey(config.speechKeyFile, stateRoot) : null;
    fastKey = config.voice ? readVoiceFastKey(config.voiceFastKeyFile, stateRoot) : null;
    web = loadWebConfig(config, { warn, ...options.web });
    // A named folder is claimed whatever `config.attachments` reads, since the retention pass runs
    // on a host with attachments off too and deletes old files in the folder. The default folder is
    // the broker's own and is never claimed.
    if (config.attachmentDir !== null) await claimAttachmentRoot(attachmentRoot);
  } catch (error) {
    const message = `broker: refusing to start: ${String(error)}`;
    console.error(message);
    logger.error(message);
    throw error;
  }

  // The local door's key, and with it the door's switch: null is the door off. Unlike the keys
  // above, a named file the door cannot use refuses nothing. The broker starts with the door off
  // and one line naming the file and the cause, which never carries the file's contents.
  let doorKey: string | null = null;
  if (config.doorKeyFile !== null) {
    try {
      doorKey = readDoorKey(config.doorKeyFile, path.dirname(config.stateFile));
    } catch (error) {
      warn(`broker: the local door is off: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // The decisions card's sightings, mutable for the reason `threadFor` below is: the registry's
  // mutate seam reaches them through this closure so a pruned session's sightings leave with it.
  // Null while the card is off or no roster is configured, which leaves that seam a no-op.
  let sightings: Sightings | null = null;
  // The inbound router, mutable on the same terms: it is built below, after the Discord block, on a
  // host with Discord and on one with no Discord setting at all whose door or web surface is on, and
  // the registry's mutate seam reaches it through this closure so a session's end drops the buffer
  // its thread was holding. Null on any other host, which leaves that seam a no-op.
  let inbound: InboundRouter | null = null;
  // Forgets each session the registry dropped since its last mutate signal, mutable on the same
  // terms: built once the registry exists, seeded from the records it restored, and null before.
  let forgetDroppedSessions: ((sessions: readonly SessionRecord[]) => void) | null = null;
  // Forgets a dropped session's receipts, mutable on the same terms: set by the local mode, which
  // builds its tracker below, and null on any other host. A host with Discord forgets a thread's
  // receipts when the thread surface retires it instead.
  let forgetLocalReceipts: ((sessionId: string) => void) | null = null;
  const registry = createRegistry({
    host: config.host,
    staleAfterMs: config.staleAfterMs,
    retainTerminalMs: config.retainTerminalMs,
    maxSessions: config.maxSessions,
    // The hold window for a downward change whose downgrade record trails it: the measured gap is
    // about twelve seconds of transcript time and the tailer can read the pair on different
    // passes, so the window spans several poll intervals, floored for a fast poll setting.
    fallbackAttachMs: Math.max(60_000, config.interimPollMs * 3),
    sessions: loadSessions(config.stateFile),
    // The prune keeps an ended record whose relay is still attached, so the session's next post
    // does not register it late. The hub is built below, after this, and is reached through the
    // closure, which only the sweep calls, and the sweep starts once the hub exists.
    relayAttached: (processToken) => relays.attached(processToken),
    // Persisted on every mutation rather than on a timer: a debounce window is a window in which
    // a crash loses a session announcement. A failed write is logged and survived, because the
    // sweep runs on an interval, where a throw would be an uncaught exception and end the daemon.
    onMutate: (sessions) => {
      try {
        saveSessions(config.stateFile, sessions);
      } catch (error) {
        const message = `broker: cannot write the registry state to ${config.stateFile}: ${String(error)}`;
        console.error(message);
        logger.error(message);
      }
      // The mutate signal is also how a pruned session's ask sightings leave. Caught for the reason
      // the write above is: a throw here would surface out of the sweep's interval or a hook post.
      try {
        sightings?.reconcile(new Set(sessions.map((record) => record.sessionId)));
      } catch (error) {
        const message =
          `broker: the decisions card could not reconcile against the registry: ${String(error)}`;
        console.error(message);
        logger.error(message);
      }
      // The mutate signal is also how a thread's held buffer leaves with its session: a session
      // ends on several paths, and this is the one that sees them all. Caught for the reason the
      // write above is: a throw here would surface out of the sweep's interval or a hook post.
      try {
        inbound?.reconcile(sessions);
      } catch (error) {
        const message =
          `broker: the response gate could not reconcile against the registry: ${String(error)}`;
        console.error(message);
        logger.error(message);
      }
      // The mutate signal is also how a local conversation's receipts leave: once the registry no
      // longer lists the session, never at its end, so the door and the talk page still read a
      // line's last stage while the ended record is kept. Caught for the reason the write above is.
      try {
        forgetDroppedSessions?.(sessions);
      } catch (error) {
        const message = `broker: the receipt tracker could not forget the sessions the registry dropped: ${String(error)}`;
        console.error(message);
        logger.error(message);
      }
    },
  });
  // The records the state file restored are listed before any mutate signal, so a restored session
  // the first sweep prunes is found dropped too.
  forgetDroppedSessions = createDroppedSessionForgetter(registry.list(), () => forgetLocalReceipts);

  // The announcements the SessionStart hook spooled while no broker was listening, read beside
  // the state file under the /hook route's own body cap. The folder is named at start because the
  // hook writes under %LOCALAPPDATA%\sapplefeld-channels whatever the state file's directory is,
  // and on a host where the two differ the spool is inert, which this line makes visible.
  const announceSpool = createAnnounceSpool({
    stateFile: config.stateFile,
    registry,
    maxBodyBytes: Math.max(config.maxBodyBytes, config.mirrorMaxBytes),
    log: logger,
    // An accepted spool teaches the tailer and the status reader its transcript, the two learn
    // seams the /hook route is handed. Both are built below, after this, so each is reached
    // through a closure, and a host where one is never built learns nothing on that seam, as the
    // route there is handed none.
    tail: { learn: (sessionId, file) => tail?.learn(sessionId, file) },
    status: { learn: (sessionId, file) => status?.learn(sessionId, file) },
  });
  note(`broker: spooled announcements are read from ${announceSpool.folder}`);

  // The Discord half of message routing is only wired when Discord is configured, but the relay
  // half is not: a session's relay attaches, holds its session out of the staleness sweep, and
  // marks it ended when its stdio closes, with or without a bot token. Until a transport is
  // installed below, a reply reports that it had nowhere to go rather than being queued.
  const relays = createRelayHub({
    registry,
    // One heartbeat of grace. The relay reconnects by design, so a pipe that closed and came back
    // is a reconnect and not a death, and `ended` is terminal: calling it the instant a socket went
    // would strand a working session as exited with no way back.
    graceMs: config.relayHeartbeatMs,
    // The same clock the restart cooldown reads, so a test drives the hub's windows, the
    // unannounced-pipe warning among them, without waiting them out.
    now,
    log: note,
    // A pipe attaching is the broker's first proof a live session holds the token, so the hub runs
    // the take-in of an announcement the hook spooled while the broker was down at each attach,
    // and again on each heartbeat while the token has no session and no warning. The attach then
    // delivers a buffer the response gate restored across a restart. The router is reached through
    // the closure for the reason the mutate seam is: it is built below, after the Discord block,
    // and a host with no router, or with no response gate, has no buffer to deliver.
    takeIn: announceSpool.takeIn,
    onAttach: (processToken) => {
      inbound?.relayAttached(processToken);
    },
  });
  let threadFor: (sessionId: string) => string | null = () => null;
  // The receipt tracker, mutable for the reason `threadFor` is: it is built inside the Discord block
  // below, over the transport it paints reactions through, or in the local mode, over the local
  // reactions that paint nothing, and every seam that reaches it is wired before either runs. A host
  // with neither builds none, and every call through the closures below is a no-op there.
  let receipts: ReceiptTracker | null = null;
  // The redraw of a held ask's Discord message, mutable for the reason `receipts` is: it needs the
  // thread writer built inside the Discord block. A pick from the talk page calls it so the thread's
  // picker shows what the desk holds; null on a host with no Discord, where there is no message.
  let refreshQuestion: ((entry: QuestionEntryView) => Promise<void>) | null = null;
  // The one session-keyed pickup entry point, so the intake handler's `UserPromptSubmit` credit
  // and the tailer's own `notePickup` seam resolve a session to its thread and reach the tracker
  // through one path rather than two closures that could drift. Reads `threadFor` and `receipts`
  // through the closure for the reason both are mutable: this is defined before the Discord block
  // or the local mode below builds either.
  function pickupFor(sessionId: string, at: number): void {
    const threadId = threadFor(sessionId);
    if (threadId !== null) receipts?.pickedUp(threadId, at);
  }
  // The fleet usage card's own message, for the channel's pin list. Mutable for the reason
  // `threadFor` is: the card is built after the Discord block below, because it is built under two
  // conditions decided in one place, and the pin reconcile that reads this runs on the surface's
  // refresh timer, which starts before that.
  let fleetCard: () => string | null = () => null;
  // The fleet board card's own message, on the same terms and for the same reason.
  let boardCardMessage: () => string | null = () => null;
  // The decisions card's own message, on the same terms and for the same reason.
  let decisionsCardMessage: () => string | null = () => null;
  // The blocked-state desk, mutable for the reason `threadFor` is: it is built inside the Discord
  // block below, because its alerts need the sender gate's operator ID and the surface's threads,
  // and the refresh timer that ticks it starts before that block finishes. The local mode builds a
  // desk of its own, ticked by its own timer, which writes its alerts to the talk ring and sets
  // `standingBlocked` below. A host with neither builds no desk, and no session stands blocked there.
  let blockedDesk: BlockedDesk | null = null;
  // The standing computation both `toView` call sites read, so the fleet card and the session
  // thread cannot disagree about who is blocked. Mutable because the usage card's wiring is built
  // after the Discord block and reads it through a closure.
  let standingBlocked: (record: Pick<SessionRecord, "sessionId" | "lastEngagementAt">) => boolean =
    () => false;
  // The channel's permanent pins: the broker's standing cards, in the order they take their slots,
  // and each named only while it has a message to name. A card a knob left unbuilt, and one Discord
  // has reported gone until it is rebuilt, hold no slot at all.
  const permanentCards = (): string[] =>
    [fleetCard(), boardCardMessage(), decisionsCardMessage()].filter(
      (messageId): messageId is string => messageId !== null,
    );
  // The decisions card's sightings, under the knob and a roster: the roster names the ledgers the
  // card reads, so on without one builds nothing and says so once. Built here, before the outbound
  // router, because the router's one ask tap is what feeds them; the card itself needs a channel and
  // is built after the Discord block below. The session seam behind the
  // sightings is the card's own, so each pass resolves a persona's session once.
  const decisionsSessions = decisionsSessionSeam({
    registry,
    threadFor: (sessionId) => threadFor(sessionId),
  });
  if (config.decisionsCard) {
    if (config.boardRosterPath === "") {
      warn(
        "broker: CHANNEL_DECISIONS_CARD is on but CHANNEL_BOARD_ROSTER is unset, " +
          "the decisions card is not built",
      );
    } else {
      sightings = createSightings({
        session: decisionsSessions.session,
        guildId: () => (gateway === null ? null : gateway.guildId()),
      });
    }
  }
  let messenger: ThreadMessenger = {
    postToThread: async () => ({
      status: "failed",
      error: "discord is not configured",
      rate: NO_RATE_INFO,
    }),
    editInThread: async () => ({
      status: "failed",
      error: "discord is not configured",
      rate: NO_RATE_INFO,
    }),
  };
  const writer = createThreadWriter({
    messenger: {
      postToThread: (input) => messenger.postToThread(input),
      editInThread: (input) => messenger.editInThread(input),
    },
    now: Date.now,
    log: note,
  });
  // A second writer, and therefore a second budget bucket, for conversation volume: mirrored
  // prompts and replies, and the reply tool's answers. That volume arrives on every prompt and
  // every turn end of every wrapped session and can run many messages per post, and a writer's
  // budget blocks on what Discord reports, so one shared writer would let a block earned by
  // conversation drop the permission alerts and notices a parked session is waiting on. The split
  // creates no Discord capacity; it only keeps conversation rate-limit state from starving the
  // paths that reach a phone.
  const mirrorWriter = createThreadWriter({
    messenger: {
      postToThread: (input) => messenger.postToThread(input),
      editInThread: (input) => messenger.editInThread(input),
    },
    now: Date.now,
    log: note,
  });
  // The echo memory exists whenever the Stop mirror does: it carries the dedup between the
  // reply tool's answer and the mirrored reply, which needs no tailer, so switching interim
  // narration off must not disarm it. Its interim slot and its tailer prompt slot only ever fill
  // under interim mirroring below, because only the tailer writes those two: with the tailer not
  // constructed at all, the mirror writes `promptMirror` and every consult it makes reads a
  // `promptTailer` that is null, so the prompt dedup is inert on that host by construction.
  const echo = config.mirror
    ? createEchoMemory({
        // How long a prompt claim stands before a consult refuses it. A claim the other path never
        // answers is what a transcript past the tailer's read ceiling, a session learned mid-turn,
        // a restarted broker, or a mirror-only window leaves behind, and left standing it would
        // suppress the next identical prompt, which is the loss the recovery exists to prevent.
        // Three poll passes, floored for a fast poll setting, on the pattern the registry's
        // fallback-attach window above uses. The window a claim has to cover is one pass, but a
        // pass legitimately outlasts one interval when Discord is slow, and this module's own
        // watchdog below does not call a pass late until three of them have gone by. Derived to
        // agree with that number: a claim window narrower than a delay the same module calls
        // normal would expire on every slow pass and cost a duplicate prompt there, which is the
        // common case rather than the edge. The floor is the memory's own default, so the wired
        // host and a memory built without options answer to one number.
        promptClaimMs: Math.max(DEFAULT_PROMPT_CLAIM_MS, config.interimPollMs * 3),
      })
    : null;
  // The bridge of the channel the voice sits in, set by each join and cleared by its leave, so
  // the outbound router's voice tap below reaches whichever bridge is current and none between.
  let voiceBridge: VoiceBridge | null = null;
  // The file system a reply's named file is read through, built once here the way the inbound
  // intake's fetch and write are, so the router's reader takes a seam a test can stand a fake in.
  // `read` opens the file, reads at most `limit` bytes and closes it whatever the read did; the
  // reader asks for the cap plus one, so a file that grew past the cap is still bounded.
  const replyFileSystem: ReplyFileSystem = {
    realpath: (target) => realpath(target),
    stat: (target) => stat(target),
    read: async (target, limit) => {
      const handle = await openFile(target, "r");
      try {
        const buffer = Buffer.alloc(limit);
        let filled = 0;
        // Until the buffer is full or the file ends: one read is not promised the whole count.
        while (filled < limit) {
          const { bytesRead } = await handle.read(buffer, filled, limit - filled, filled);
          if (bytesRead === 0) break;
          filled += bytesRead;
        }
        return buffer.subarray(0, filled);
      } finally {
        await handle.close();
      }
    },
  };
  // The transcript ring the talk page and the local door read, memory only and present while the
  // web surface or the door is on. The outbound and inbound routers and the question alert push
  // into it; the web block below and the door routes serve it.
  const talkRing = web === null && doorKey === null ? null : createTalkRing();
  // Asks the question desk refused while their alert was on its way. The desk's `hold` wrapper adds
  // one, and the question delivery's end writes its handed-back line and drops it.
  const refusedAwaitingAlert = new Set<string>();
  // The lineage a registered session's conversation lines go under, or null where it has none.
  const sessionLineage = (id: string): string | null =>
    registry.list().find((record) => record.sessionId === id)?.lineage ?? null;
  // Whether the local door runs at operator standing, settled once the key is read above. The
  // files store below, the handled marks and the door's own reading of asks are each built for it.
  const operatorDoor = doorKey !== null && config.doorStanding === "operator";
  // The files of the talk page and the local door, both ways, under the same folder and the same
  // switch as a Discord attachment: present where the web surface is on or the door runs at
  // operator standing, so a host with the door alone still takes a file and keeps a reply's copy,
  // and absent where attachments are off, so a host that takes no file from Discord takes none
  // from the page or the door and keeps no reply's file for either.
  const webFiles =
    (web === null && !operatorDoor) || config.attachments === "off"
      ? null
      : createWebFiles({ root: attachmentRoot });
  const outbound = createOutboundRouter({
    registry,
    threadFor: (sessionId) => threadFor(sessionId),
    mirrorWriter,
    // The same switch and the same cap the inbound intake below is built with, so one setting and
    // one number bound a file in either direction.
    replyFile: {
      fs: replyFileSystem,
      platform: process.platform,
      mode: config.attachments,
      maxBytes: config.attachmentMaxBytes,
    },
    taskNotifications: config.taskNotifications,
    peerMessages: config.peerMessages,
    log: note,
    ...(echo === null ? {} : { echo }),
    ...(sightings === null ? {} : { askTap: sightings }),
    ...(talkRing === null ? {} : { talkTap: talkRing }),
    ...(webFiles === null ? {} : { talkFiles: { reserve: (sessionId, file) => webFiles.reserveReply(sessionId, file) } }),
    voice: { reply: (sessionId, text) => voiceBridge?.reply(sessionId, text) },
    // Read through the closure for the reason the registry's seam reads it: the inbound router,
    // which builds the response gate, is built below, after the Discord block.
    gate: { reply: (sessionId, text) => inbound?.noteReply(sessionId, text) },
    // Both read through closures for the same reason: the sender gate loads and the gateway
    // connects inside the Discord block below, after this router exists, and a broker without
    // Discord has neither.
    roster: {
      gate: () => senderGate,
      memberName: (userId) => (gateway === null ? Promise.resolve(null) : gateway.memberName(userId)),
    },
    // Read through the closure for the same reason: the mode is decided below, after this router
    // exists, and copied into the question desk's flag. In the local mode a reply's names ride its
    // ring line, matched against nobody, and none is reported unresolved.
    localMode: () => questionDeskLocalMode,
    // Read through the closure for the reason `threadFor` is: the tracker is built below, inside
    // the Discord block once the transport it paints reactions through exists, or in the local mode.
    receipts: {
      pickedUp: (threadId, at) => receipts?.pickedUp(threadId, at),
      answered: (threadId, at) => receipts?.answered(threadId, at),
      noted: (threadId, at) => receipts?.noted(threadId, at),
    },
  });
  // The steering writer's notices and permission alerts land in threads without passing the
  // outbound router, so a successful post tells the router directly that the thread's narration
  // block is over. Their only other clear is their own gateway echo, and a dropped gateway loses
  // echoes while REST keeps posting, which would let narration grow above a permission prompt.
  // Wrapped here because this is where the writer and the router both exist: the writer knows
  // nothing about routing.
  const steeringWriter: ThreadWriter = {
    reply: (threadId, text) => writer.reply(threadId, text),
    // Every argument forwarded, the components included: this wrapper only adds the narration
    // clear to the posting verbs, and a parameter dropped here would strip the rows off every
    // question message that goes through it while type-checking clean.
    edit: (threadId, messageId, text, components) =>
      writer.edit(threadId, messageId, text, components),
    notice: async (threadId, text) => {
      const written = await writer.notice(threadId, text);
      if (written) outbound.endNarration(threadId);
      return written;
    },
    alert: async (threadId, text, mentionUserIds) => {
      const posted = await writer.alert(threadId, text, mentionUserIds);
      if (posted.status === "ok") outbound.endNarration(threadId);
      return posted;
    },
  };
  // The question alert's doorway, mutable for the same reason `threadFor` is: the tailer is
  // constructed here, before the Discord block below decides whether a channel exists, and the
  // alert needs the sender gate's operator ID, which loads only inside that block. The Discord
  // block replaces it, and so does the local mode where a path exists that can answer a question:
  // the door at operator standing or the web page. Everywhere else it stays, so a question is held
  // only where something can answer it: the alert drops as the routing layer drops, a report of no
  // thread, nothing queued, nothing retried, and the question is handed back to the session.
  let deliverQuestion: (
    sessionId: string,
    questions: readonly AskedQuestion[],
  ) => Promise<ReplyResult> = async () => ({ status: "no-thread" });
  // The model-change message's doorway, mutable for the reason the question alert's is: the tailer
  // that provokes it is constructed before the Discord block decides whether a channel exists, and
  // the alert tier needs the sender gate's operator ID, which loads only inside that block. The
  // poll timer starts before that block finishes, so a change read in the gap would otherwise be
  // lost outright: the registry's transition is already consumed and reports no second change. One
  // held slot, latest change wins, because the gap is one startup's width; the Discord block
  // installs the real doorway and flushes the held change through it, and the local mode installs
  // the talk ring's line and flushes it there. A host with neither keeps the change held unread.
  let heldModelChange: ModelChange | null = null;
  let announceModelChange: (change: ModelChange) => void = (change) => {
    heldModelChange = change;
  };
  let tail: TranscriptTailer | null = null;
  let tailTimer: NodeJS.Timeout | null = null;
  let tailInFlight: Promise<void> = Promise.resolve();
  // The question desk holds a credited question post's hook response open so the answer can ride
  // back from the thread; every trigger but an answer releases with the hand-back, which tells the
  // session to ask the question in words. Constructed unconditionally, like the relay hub: on a host with no path that
  // can answer a question, neither Discord nor the local mode's door at operator standing or web
  // page, the hold is created and released within the alert's own failure path, so the question is
  // handed back at once.
  //
  // The terminal-state notifier is the message-edit seam. Every trigger rewrites the ask's own
  // thread message and strips its components, because a message whose buttons answer a hold that
  // has ended is a tap that reports a failure and changes nothing. It is fire-and-forget: the
  // response is already answered when this runs, and an edit that cannot be made costs a stale
  // message rather than a stuck session.
  const drawing = createPromptEdits();
  // One close-out for both callers: the desk's own terminal states, and the alert path drawing the
  // notice of an ask that closed before that notice came back.
  const closeOutQuestion = questionCloseOut({
    edit: (threadId, messageId, text, components) =>
      steeringWriter.edit(threadId, messageId, text, components),
    drawing,
    log: note,
  });
  // Whether this host runs in the local mode, as the desk's terminal handler reads it at each call.
  // The mode is decided below, after the desk exists, and copied here as it is; until then it reads
  // false, which writes no line.
  let questionDeskLocalMode = false;
  const questionDesk = createQuestionDesk({
    holdMs: config.questionHoldMs,
    log: note,
    // The ring's line first, since the close-out returns early for an entry whose alert never landed
    // and the line is written for such an entry too.
    onTerminal: (sessionId, state, detail) => {
      tapHoldEnded(
        {
          talkTap: talkRing,
          lineageOf: sessionLineage,
          localMode: questionDeskLocalMode,
          log: note,
        },
        sessionId,
        state,
        detail,
      );
      closeOutQuestion(sessionId, state, detail);
    },
    ...(options.questionDeskTimer === undefined ? {} : { setTimer: options.questionDeskTimer }),
  });
  // The transcript tailer exists only while both mirror switches are on. Off means not
  // constructed: no transcript is ever opened, no poll timer runs, and the intake gets no seam
  // to learn a path through, so "off" is the absence of the machinery rather than a check
  // inside it.
  const tailing = echo !== null && config.interimMirror;
  if (tailing) {
    const tailer = createTranscriptTailer({
      liveSessions: () =>
        registry
          .list()
          .filter((record) => record.state === "live")
          .map((record) => record.sessionId),
      deliver: (sessionId, text) => outbound.interim(sessionId, text),
      deliverPrompt: (sessionId, text, source, at) =>
        outbound.interimPrompt(sessionId, text, source, at),
      deliverPeer: (sessionId, traffic) => outbound.peer(sessionId, traffic),
      // A Discord message injected mid-turn: no post, just the pickup stage, through the one
      // session-keyed pickup entry point the intake handler's own credit also calls.
      notePickup: (sessionId, at) => pickupFor(sessionId, at),
      // The release wrapper above. The delivery is read through a closure rather than passed
      // directly, because `deliverQuestion` is replaced further down once Discord's surfaces or
      // the local mode's exist, and the tailer is constructed before that.
      // A refused ask's handed-back line waits on its alert's delivery, which ends after the
      // alert's own question line is written, so it is written in this `finally`.
      deliverQuestion: questionDelivery({
        deliver: async (sessionId, questions) => {
          try {
            return await deliverQuestion(sessionId, questions);
          } finally {
            handBackLineAfterAlert(
              {
                awaitingAlert: refusedAwaitingAlert,
                talkTap: talkRing,
                lineageOf: sessionLineage,
                log: note,
              },
              sessionId,
              questions,
            );
          }
        },
        desk: questionDesk,
        log: note,
      }),
      // The console-answer flip. A resolution line means the ask's tool call ended: a picker the
      // console answered after the session's hook stopped waiting, whose message the desk flips, or a
      // call the desk handed back, which it takes with no redraw; the digest is what names
      // the ask across the two modules, computed from the same bounded parse on both sides.
      answeredAtConsole: (sessionId, questions) =>
        questionDesk.answeredAtConsole(sessionId, questionDigest(questions)),
      // The session card's model line and the message its changes post. The reading moves the
      // record whether or not Discord is configured, because the card is rendered from the record;
      // only the message needs a thread.
      noteModel: (sessionId, reading) => {
        for (const change of registry.noteModel(sessionId, reading)) announceModelChange(change);
      },
      noteFallback: (sessionId, fallback) => {
        const change = registry.noteFallback(sessionId, fallback);
        if (change !== null) announceModelChange(change);
      },
      // What the session is trying to finish, for its own card. Nothing is posted and nothing is
      // logged: the goal is operator prose, read only by the card and the local door's status read.
      noteGoal: (sessionId, goal) => {
        registry.noteGoal(sessionId, goal);
      },
      // The thread title, for the surface's own rename pass to read off the next view. Nothing is
      // posted here directly: the value reaches Discord through `refreshName`, on its own dwell and
      // budget.
      noteTitle: (sessionId, title) => {
        registry.noteTitle(sessionId, title);
      },
      echo,
      log: note,
      // The pass watchdog's threshold, scaled here because the tailer does not know the poll
      // interval: a pass legitimately outlasts one interval when Discord is slow, and three of
      // them is the wedge the watchdog line exists to make visible.
      passWatchdogMs: config.interimPollMs * 3,
    });
    tail = tailer;
    tailTimer = setInterval(() => {
      // Held downward changes whose attach window closed post plain before the pass runs: the
      // hold waits for the downgrade record the pass would read, so its release rides the same
      // cadence.
      for (const change of registry.dueModelChanges()) announceModelChange(change);
      // A rejection out of the pass would be fatal under Node 24, taking the hook intake down
      // with the tailer, and the intake is the half that has to keep running. The pass is kept so
      // shutdown can wait for it, the way the Discord refresh's inFlight is below.
      tailInFlight = tailer.poll().catch(() => {
        // The error is discarded unread: a throw out of a read or a parse can quote transcript
        // content, and conversation content never appears in the broker log at any level.
        note("broker: a transcript poll pass failed; the error detail is withheld, it can carry content");
      });
    }, config.interimPollMs);
  }
  // The gap the mirror switches leave in an exchange, named once here rather than per message,
  // because it is a configuration an operator can act on and not an event. Only the inbound half
  // delivered to an idle session rides the mirror route; this session's own sends and every message
  // that arrived while it was working are read off the transcript, so without the tailer a thread
  // shows one side of a conversation and reads like the whole of it. Silence about that is worse
  // than the gap.
  if (config.peerMessages !== "off" && !tailing) {
    note(
      "broker: peer messages are on without the transcript tailer, so this host's outbound peer " +
        "messages and the ones that arrive mid-turn reach no thread; they need CHANNEL_MIRROR and " +
        "CHANNEL_INTERIM_MIRROR both on",
    );
  }
  // Replaced below when Discord is configured, and in the local mode where a path exists that can
  // answer a prompt: the door at operator standing or the web page. Everywhere else there is
  // nobody to ask, so a prompt is answered `never` and its relay forgets it rather than offering
  // it again, since a prompt is held only where something can answer it: the session is at a
  // terminal, which is where its permission dialog already is.
  let permissions: PermissionDesk = {
    request: async () => {
      note(
        "broker: a permission prompt arrived but nothing on this host can answer it: Discord is not " +
          "wholly configured, and the local mode's door at operator standing or web page is not on",
      );
      return "never";
    },
    resolve: () => false,
    turnEnded: () => {},
    sweepEnded: () => {},
    reportUnknownVerdict: async () => {},
    settled: () => Promise.resolve(),
    waiting: () => new Set<string>(),
    pendingFor: () => [],
  };
  // The announce route's own refusal limiter, as the spooled announcement's take-in holds its own:
  // a run of refused announcements is counted under its own reason and cannot be what suppresses a
  // hook post's refusal line.
  const announceRefusals = createRefusalLog(logger, now);
  const relayRoutes = createRelayRoutes({
    relays,
    outbound,
    // The asking half only. Answering a prompt belongs to the Discord side, behind the sender
    // gate, and to the local door on a host that gives it operator standing; this layer is
    // reachable by any local process that holds a pipe.
    permissions: {
      request: (processToken, request, again) => permissions.request(processToken, request, again),
    },
    // The reason names who asked, so the restart's log line does. It is built here because this is
    // where a process token resolves to a session; the route never learns the session. The session
    // is named by its id, never its title, because the title is read from the transcript and
    // transcript content never reaches the broker log. A token with no announced session still
    // asks: the pipe is held, which is the standing the route checks, and the log says the session
    // was unannounced rather than nothing.
    restart: (processToken) => {
      const record = registry.current(processToken);
      const asker = record === null ? "a relay with no announced session" : `session ${record.sessionId}`;
      return restart(`${asker} asked through its relay`);
    },
    // A relay's announcement of its session, decided where a hook post's late registration is. The
    // hub answers what the stream named for the session and runs the spool's take-in ahead of the
    // registration, the two answers the hook route's late registration is handed.
    announce: (processToken, fields) =>
      announceSession(registry, relays, logger, announceRefusals, processToken, fields),
    maxBodyBytes: config.maxBodyBytes,
    streamIdleMs: RELAY_READ_TIMEOUT_MS,
    replyHeartbeatMs: REPLY_HEARTBEAT_MS,
    log: note,
  });
  // The store of handled marks, beside the registry snapshot, and over it the one copy of the ask
  // checks and the one acted set of this process, so a version a handled mark hides takes no
  // second line. The store reads its file once and holds the marks in memory, so it is opened
  // once, here, ahead of both surfaces that use it: the web block below, and the local door at
  // operator standing, whose reading of asks hides by the marks. That reading prunes the marks only
  // where the web surface is off, since the web pass prunes from the reading the page draws. A
  // broker with neither opens no store and writes no file.
  const marks = web === null && !operatorDoor ? null : openWatermarks(watermarksFileFor(config.stateFile), note);
  const askActs = marks === null ? null : createAskActs({ marks, log: logger });
  // The door's own reading of the roster and the ask ledgers, since the door may run on a host with
  // no web surface and so cannot borrow the web pass's. An unset roster path reads nothing, as the
  // web pass's does, and the ledger reader's log lines open with the door's name. The store is open
  // wherever the door runs at operator standing, so the store test only narrows its type.
  const doorRoster =
    !operatorDoor || config.boardRosterPath === "" ? null : createRosterReader(config.boardRosterPath, { log: note });
  const doorLedgers = operatorDoor ? createLedgerReader({ log: note, label: "local door: ask ledger" }) : null;
  const doorAsks =
    doorLedgers === null || marks === null
      ? null
      : createDoorAsks({
          roster: () => (doorRoster === null ? [] : doorRoster.read()),
          ledger: (personas) => doorLedgers.read(personas),
          marks,
          prunes: web === null,
          log: note,
          now,
        });
  // The door's own reading of plans, at operator standing with a roster path set: a queue reader of
  // its own, the open asks from the door's ask reading, and the broker's one git runner, which the
  // reading calls only for a bounded local read inside a roster persona's workdir. Both readers keep
  // their own wall clock, since the status words compare it with the times a store records. The
  // reading also takes the kit's plan costs from one reader built here alone, which keeps its own
  // wall clock too, since it checks the file's `written` against the time of day.
  const doorQueues = doorRoster === null ? null : createQueueReader({ log: note });
  const doorPlans =
    doorRoster === null || doorQueues === null || doorAsks === null
      ? null
      : createDoorPlans({
          roster: () => doorRoster.reading(),
          queues: (personas) => doorQueues.read(personas),
          asks: (lineage) => doorAsks.openOf(lineage),
          git: runGit,
          log: note,
          costs: createPlanCostsReader({ path: options.planCostsPath ?? defaultPlanCostsPath(), log: note }).read,
        });
  // The local door's routes, which exist only where the door key was read. Whether these routes
  // exist is the door's one switch: the inbound router below is told the door is on by the same
  // test, so a door line is delivered and a held one restored on exactly the brokers that serve
  // the door. The ring is built wherever the key was read, so the ring test below only narrows its
  // type.
  const doorRoutes =
    doorKey === null || talkRing === null
      ? null
      : createDoorRoutes({
          key: doorKey,
          records: () => registry.list(),
          ring: talkRing,
          // The inbound router is built below, on a host with Discord and on one with no Discord
          // setting at all, so on a host whose Discord is half configured there is no router and no
          // session a line could reach, which `no-session` says.
          deliverDoor: (lineage, name, text, fileIds, lineId) =>
            inbound === null
              ? Promise.resolve({ status: "no-session", truncated: false })
              : inbound.deliverDoor(lineage, name, text, fileIds, lineId),
          // The receipts read's stages, at either standing. Read through the closure for the reason
          // the talk page's `stageOf` is: the tracker is built below, inside the Discord block or in
          // the local mode, and a broker with neither, which builds no tracker, reads every line as
          // having no receipt.
          stageOf: (threadId, messageId) => receipts?.stageOf(threadId, messageId) ?? null,
          // The door's six other paths, which read what a session waits on and settle it, answer a
          // persona's open ask, read a session's status and read the plans on the host, are served
          // only where the host gives the door operator standing: the door serves a path only
          // where it holds that path's callback, so on any other host a request to one is the hook
          // intake's to answer. The desks are read through their bindings, since the Discord block
          // and the local mode replace the stand-in permission desk, and with no router there is no
          // session an answer or a verdict could reach, which `no-session` says. The status read
          // derives a state by the signals and thresholds the web pass derives by, read through the
          // same closures at each request, since the blocked desk's binding is set below. The
          // pending read lists the open asks of the lineage's persona from the door's own reading,
          // and `/door/ask` judges an answer against a new reading of it and hands it to the one
          // copy of the ask checks. Both are built above at the same standing, so their tests here
          // only narrow their types.
          ...(config.doorStanding !== "operator"
            ? {}
            : {
                pending: (sessionId: string) => ({
                  questions: questionDesk.heldFor(sessionId),
                  permissions: permissions.pendingFor(sessionId),
                }),
                status: (record: SessionRecord) => ({ signals: surfaceSignals(record), thresholds: surfaceThresholds }),
                // Served at operator standing with or without a roster: with none, the route
                // answers an empty list rather than an error, so a host set up without one reads
                // no plans.
                plans: () => (doorPlans === null ? Promise.resolve({ plans: [], dropped: 0 }) : doorPlans.list()),
                ...(doorAsks === null ? {} : { asks: (lineage: string) => doorAsks.list(lineage) }),
                ...(doorAsks === null || askActs === null
                  ? {}
                  : {
                      askDoor: {
                        openAsk: (lineage: string, askId: string) => doorAsks.openAsk(lineage, askId),
                        askAct: askActs.askAct,
                      },
                    }),
                answerDoor: (lineage: string, name: string, text: string, entryId?: string) =>
                  inbound === null
                    ? Promise.resolve("no-session" as const)
                    : inbound.answerDoor(lineage, name, text, entryId),
                settleDoor: (lineage: string, name: string, verdict: Verdict, nonce: string) =>
                  inbound === null
                    ? Promise.resolve("no-session" as const)
                    : inbound.settleDoor(lineage, name, verdict, nonce),
                // The door's files, where attachments are on: the store the inbound router judges a
                // line's ids by, so an upload is saved for the live session a line would reach,
                // found the way the router finds it, and the cap a Discord attachment takes.
                ...(webFiles === null
                  ? {}
                  : {
                      files: {
                        sessionFor: (lineage: string) => liveByLineage(registry.list(), lineage)?.sessionId ?? null,
                        saveUpload: webFiles.saveUpload,
                        open: webFiles.open,
                        maxBytes: config.attachmentMaxBytes,
                      },
                    }),
              }),
          log: note,
          now: Date.now,
        });

  // Read here, ahead of the intake handler below, so the handler can decide at construction
  // whether the receipts seam is worth wiring at all: a broker this reads as unconfigured for, and
  // that is not in the local mode, never builds a tracker, and every pickup credit through it would
  // otherwise read and parse a mirror-off prompt body for a seam that can never do anything with
  // what it finds.
  const discordSetup = loadDiscordConfig(process.env, {
    staleAfterMs: config.staleAfterMs,
    // A half-configured Discord is the one shape that looks identical to a working one from every
    // other signal: the broker starts, the registry fills, the status cards would tick. Saying so
    // once at startup is the difference between a typo and an afternoon.
    warn: (message) => {
      console.warn(message);
      logger.warn(message);
    },
  });
  const discord = discordSetup.state === "whole" ? discordSetup.config : null;
  // What the web pass and the door's status read derive a session's state by: Discord's thresholds
  // where it is configured and the defaults where it is absent, and the two signals no record
  // carries. The signals are read at each call, since the Discord block and the local mode rebind
  // the permission desk and the blocked desk's answer after this point.
  const surfaceThresholds =
    discord === null ? DEFAULT_THRESHOLDS : { idleAfterMs: discord.idleAfterMs, exitedAfterMs: discord.exitedAfterMs };
  const surfaceSignals = (record: SessionRecord): { needsAttention: boolean; blocked: boolean } => ({
    needsAttention: permissions.waiting().has(record.sessionId),
    blocked: standingBlocked(record),
  });
  // The local mode: no Discord setting at all, and a door or a web page a person can read a
  // conversation through. Such a host carries its conversations on the local surface, built below
  // in the place the Discord block builds the thread surface. A half-configured Discord is a
  // mistake and never this mode, and a host with neither a door nor a web page has no reader, so
  // each keeps the stand-ins and no line is held for it.
  const localMode = discordSetup.state === "none" && (doorKey !== null || web !== null);
  questionDeskLocalMode = localMode;

  // The status reader, built wherever Discord is configured and independent of the tailer: it reads
  // every learned transcript, mirror-off included, for harness error lines, failed turns and channel
  // pickups, and publishes only fixed wording, receipt state and typing state (see
  // broker/status-reader.ts). With the tailer off on this host, it is the only source of a mid-turn
  // pickup credit.
  let status: StatusReader | null = null;
  let statusTimer: NodeJS.Timeout | null = null;
  let statusInFlight: Promise<void> = Promise.resolve();
  if (discord !== null) {
    const reader = createStatusReader({
      // Stale sessions included: a session waiting out a long retry fires no hooks and goes stale,
      // and dropping it would clear its card line and ⚠️ without ever saying "Resumed.".
      currentSessions: () =>
        registry
          .list()
          .filter((record) => record.state !== "ended")
          .map((record) => record.sessionId),
      // The unfloored route: `notice` drops a second post inside a minute, which would swallow the
      // "Resumed." that follows a short retry wait. The reader posts once per episode and once per
      // recovery, so the floor has nothing left to collapse.
      // A post the writer's budget refuses resolves rather than rejects, so it is logged here, with
      // the session id and the outcome's status alone. Not retried: the next episode posts afresh.
      notice: async (sessionId, text) => {
        const threadId = threadFor(sessionId);
        if (threadId === null) return;
        const posted = await steeringWriter.reply(threadId, text);
        // The notice bypasses the outbound router, so a landed one ends the thread's narration block
        // here, as the steering writer's own notice and alert verbs do: a dropped gateway would
        // otherwise lose the echo that clears it and leave new narration editing a message above it.
        if (posted.status === "ok") outbound.endNarration(threadId);
        if (posted.status !== "ok") {
          note(
            `broker: session ${sessionId}'s harness notice was not posted: ` +
              (posted.status === "rate-limited" ? "rate limited" : "failed"),
          );
        }
      },
      notePickup: (sessionId, at) => pickupFor(sessionId, at),
      turnFailed: (sessionId, at) => registry.noteTurnFailed(sessionId, at),
      // The card line and the ⚠️ swap on the session's still-unanswered messages, both cleared when
      // the episode closes.
      episode: (sessionId, open) => {
        registry.noteHarnessNotice(sessionId, open === null ? null : open.text);
        const threadId = threadFor(sessionId);
        if (threadId === null) return;
        if (open === null) receipts?.restore(threadId);
        else receipts?.warn(threadId);
      },
      log: note,
    });
    status = reader;
    statusTimer = setInterval(() => {
      statusInFlight = reader.poll().catch(() => {
        note("broker: a status pass failed; the error detail is withheld, it can carry content");
      });
    }, config.interimPollMs);
  }
  const hooks = createHandler({
    registry,
    // Floored at the mirror route's ceiling: both routes receive the same Stop payload, and only
    // the /hook copy carries the roster, so a Stop that fits /mirror but is drained here would
    // leave a waiting-on line standing over a session that has gone idle until its next turn end.
    // The ceiling is a denial-of-service control, and this raises one route to a bound the sibling
    // route already carries rather than inventing a new posture; the relay routes above keep the
    // unfloored knob, since no relay body grows with a turn.
    maxBodyBytes: Math.max(config.maxBodyBytes, config.mirrorMaxBytes),
    log: logger,
    // A SessionStart that lands live makes any spool under its token stale.
    announceSpool,
    // A session whose SessionStart never arrived is registered from its next post, once the hub
    // holds its relay's stream. The hub answers what that stream named, and runs the spool's
    // take-in ahead of the registration under the guard its own attach runs it under.
    lateRegistration: relays,
    // The question seam rides beside the other three: both question paths, this hook-fed one and
    // the tailer's own transcript yield, end in the one deliverQuestion closure below, so they
    // share one rendering, one alert tier, and one volume window, and a double path cannot
    // double-ping.
    ...(tail === null
      ? {}
      : {
          tail: {
            learn: tail.learn,
            allow: tail.allow,
            suppress: tail.suppress,
            question: tail.question,
          },
        }),
    // The status reader learns on its own seam, so a host with no tailer still teaches it paths.
    ...(status === null ? {} : { status: { learn: status.learn } }),
    // The hold seam. A qualifying question post's response is held open here rather than answered,
    // so the answer can ride back from the thread through the components the alert grows; a post
    // the desk refuses is answered immediately with the hand-back. Safe to wire because the answer
    // route exists: the alert's own delivery either upgrades the message to one that can answer the
    // hold or releases it, and the interaction route resolves it from a tap. On a host with no
    // Discord, an ask the desk will not hold writes the handed-back line, as a hold that ended
    // unanswered does.
    questionDesk: {
      hold: holdWritingHandBackLine({
        desk: questionDesk,
        talkTap: talkRing,
        lineageOf: sessionLineage,
        localMode,
        log: note,
        awaitingAlert: refusedAwaitingAlert,
      }),
    },
    // The clearing seam. A session's turn ending is the one signal this broker gets that the
    // permission prompts it had open are resolved, since a prompt answered at the console is
    // announced nowhere. Read through a closure rather than passed directly, because `permissions`
    // is replaced further down once the Discord surfaces exist, and the handler is built before
    // that.
    permissions: {
      turnEnded: (sessionId, processToken, at) => permissions.turnEnded(sessionId, processToken, at),
    },
    mirror: {
      enabled: config.mirror,
      maxBytes: config.mirrorMaxBytes,
      deliver: (processToken, kind, text, sessionId) =>
        outbound.mirror(processToken, kind, text, sessionId),
    },
    // Wired only where a receipt tracker is built, with Discord or in the local mode: on any other
    // host `pickupFor` can only ever be a no-op, and wiring the seam anyway would have the
    // suppressed and broker-wide-off branches below read and parse every mirror-off prompt body
    // for a credit that can never land anywhere.
    ...(discord === null && !localMode ? {} : { receipts: { pickedUp: pickupFor } }),
    // Behind the Discord gate alone, unlike the receipts seam above: the open-turn
    // stamp's one reader is the typing keeper, which exists only with Discord, so on any other host
    // this seam would have the mirror-off branches read every prompt body for a stamp nothing
    // reads. `closed` reaches the keeper through the mutable `typingKeeper` and `threadFor`
    // closures, both filled in by the Discord block below before the listener binds, so no hook can
    // arrive ahead of them.
    ...(discord === null
      ? {}
      : {
          turns: {
            opened: (sessionId: string) => {
              // The same prompt signal is where a voice hand-off binds to the turn that takes it,
              // and the Stop below is where that turn's replies stop being spoken. The bridge reads
              // first, because it asks the registry whether the turn this signal interrupts has
              // gone quiet, and the stamp just below would answer that it has not.
              voiceBridge?.turnOpened(sessionId);
              registry.noteTurnOpened(sessionId);
              // Any credited prompt submission closes an open error episode, a queued message injected
              // mid-turn included: an interrupted or abandoned failing turn writes no output line, and
              // an injection lands only at a tool boundary, after output has already closed it.
              status?.turnOpened(sessionId, Date.now());
            },
            closed: (sessionId: string) => {
              const threadId = threadFor(sessionId);
              if (threadId !== null) typingKeeper?.release(threadId);
              voiceBridge?.turnClosed(sessionId);
            },
          },
        }),
  });
  // The quote lookup's route, built with the quote reader once the Discord block and the sender
  // gate below exist. Both are built before the listener binds, so no request reaches the server
  // while this is null.
  let quoteRoutes: ReturnType<typeof createQuoteRoute> | null = null;
  const server = createServer((request, response) => {
    // The relay routes answer first and report whether they took the request, then the quote
    // lookup, then the door's routes where the door is on; everything else, including every route
    // that does not exist and the door's paths on a broker with the door off, stays the hook
    // intake's to answer.
    if (relayRoutes(request, response)) return;
    if (quoteRoutes !== null && quoteRoutes(request, response)) return;
    if (doorRoutes !== null && doorRoutes(request, response)) return;
    hooks(request, response);
  });

  const heartbeat = setInterval(() => relays.heartbeat(), config.relayHeartbeatMs);

  // The registry owns no timer of its own so that unit tests can drive it with an injected clock.
  // The sweep that turns a silent session stale lives here instead.
  const sweep = setInterval(() => {
    for (const record of registry.sweep()) {
      // The launch name only, never the title. The title is transcript content, and
      // `docs/security-model.md` holds that transcript content reaches the broker log at no level;
      // the name arrives on the hook header instead, so naming it here keeps that invariant whole.
      const message = `broker: session ${record.sessionId} (${record.name ?? "unnamed"}) is stale`;
      console.log(message);
      logger.info(message);
    }
    // A prompt whose session has ended can never be answered, and it holds one of the host's open
    // request slots until it is dropped. The turn-end clear covers a session that says goodbye; this
    // is the floor under one that dies without a turn ending, and it runs on this timer because
    // ending is a registry state rather than an event the desk can hear.
    permissions.sweepEnded();
    // The echo memory holds one small record per session and clears them as sessions retire. The
    // tailer sweeps it too on every poll, but on a mirror-only host there is no tailer, and
    // without this line the map would hold an entry for every session the broker ever mirrored.
    echo?.sweep(new Set(registry.list().map((record) => record.sessionId)));
  }, config.sweepIntervalMs);

  // The saved-attachment store is bounded by age. The pass runs here, at top level, so a host
  // started without Discord still prunes what an earlier run left.
  const pruneStore = (): Promise<void> =>
    retentionPass(attachmentRoot, config.attachmentDir !== null, config.attachmentRetainDays, Date.now(), note);
  // The running pass is kept so shutdown can wait for it, the way the tailer's pass is.
  let pruneInFlight: Promise<void> = pruneStore();
  const retention = setInterval(() => {
    pruneInFlight = pruneStore();
  }, ATTACHMENT_PRUNE_INTERVAL_MS);

  // The Discord surfaces are optional: with no token and no channel configured the broker is its
  // registry and its intake, which is what a local debugging run and every test wants. The refresh
  // timer lives here for the same reason the sweep does, so the surface itself is drivable by an
  // injected clock.
  let refresh: NodeJS.Timeout | null = null;
  let inFlight: Promise<void> = Promise.resolve();
  // The local mode's blocked desk timer and its running pass, which the teardown clears and waits
  // for as it does the Discord refresh and its pass. Null and settled on any other host.
  let blockedTimer: NodeJS.Timeout | null = null;
  let blockedInFlight: Promise<void> = Promise.resolve();
  let gateway: MessageSource | null = null;
  // The quote reader's one Discord read, set by the Discord block over a request of its own built
  // with no retry. Null on a host with no Discord, where the reader answers from its page map alone.
  let quoteRead: QuoteReaderOptions["readMessage"] = null;
  // The sender gate as the outbound router's roster seam reads it: null until the Discord block
  // below loads it, which is the one place it is loaded, so a broker without Discord resolves no
  // reply mention.
  let senderGate: SenderGate | null = null;
  // The web surface's own listener, opened after the loopback one binds and only where `web` is
  // configured. Declared here, with the other optional surfaces, because the teardown closes it.
  let webServer: WebServer | null = null;
  // While the web surface waits for its address: the armed retry's cancel, and the attempt in
  // flight. Both are null otherwise; the teardown cancels the one and awaits the other.
  let webRetry: (() => void) | null = null;
  let webAttempt: Promise<void> | null = null;
  // The three cards, built after the web block. Declared here because the web bind's refusal stops
  // the broker before they are built, and the teardown must read them as absent rather than reach
  // a binding not yet initialized.
  let usageCard: UsageCard | null = null;
  let boardCard: BoardCard | null = null;
  let decisionsCard: DecisionsCard | null = null;
  // The login watch, created after the cards where the usage card or the web surface exists to read
  // it. Declared here for the reason the cards are.
  let loginWatch: LoginWatch | null = null;
  // The timer that runs the readers the web views draw on; absent with the listener.
  let webPass: WebPass | null = null;
  // The timer that polls the sibling sandboxes' summaries for the rail; absent with the listener.
  let siblingPoller: SiblingPoller | null = null;
  // The voice module, built after the gateway starts and only where `CHANNEL_VOICE` is on. The
  // inbound router's command seam reaches it through this closure, since the router is built
  // before the gateway it needs.
  let voice: Voice | null = null;
  // The typing keeper's own timers run outside `refresh`, one per typing thread rather than one for
  // the whole reconcile pass, so clearing `refresh` alone leaves them running. Every site that tears
  // `refresh` down calls `typingKeeper?.stop()`, which also latches the keeper, so a late `release`
  // or `reconcile` can never restart timers `stop()` just cleared.
  let typingKeeper: TypingKeeper | null = null;
  // What the fleet card needs from Discord, filled in below only when a channel exists. It is one
  // of the two conditions the card is built under, and the card is built after this block rather
  // than inside it so that both conditions are decided in one place the tests can drive.
  let usageChannel: UsageCardChannel | null = null;
  // What the board card needs from Discord, on the same terms: it draws no session state, so the
  // transport is the whole of it.
  let cardTransport: DiscordTransport | null = null;
  // What the Discord block's second half, the gateway and the voice, takes from its first half:
  // the sender gate, the transport and the interaction router. The halves sit either side of the
  // inbound router, which both modes build once from one set of options. Null with no Discord.
  let discordLink: {
    gate: SenderGate;
    transport: ReturnType<typeof createDiscordTransport>;
    interactions: InteractionRouter;
  } | null = null;
  // The local mode's sender gate, built from an empty list so no Discord account holds a class.
  // Null on any other host.
  let localGate: SenderGate | null = null;
  // The approval desk that holds a prompt, built by the Discord block over its sender gate and by
  // the local mode over its empty one, each after it has set `threadFor`.
  const approvalDesk = (operatorIds: readonly string[]): PermissionDesk =>
    createPermissionDesk({
      registry,
      relays,
      threadFor: (sessionId) => threadFor(sessionId),
      writer: steeringWriter,
      operatorIds,
      now: Date.now,
      log: note,
    });
  // The question alert, built by the Discord block and by the local mode, each after it has set
  // `threadFor`. It posts through the steering writer's alert tier, the unfloored, phone-reaching
  // write permission prompts ride, rather than the mirror writer that paces conversation volume:
  // the notice floor could swallow a question, the mirror writer's pacing could hold one behind a
  // long narration run, and a question is exactly the parked-session class the alert tier exists
  // for. `steeringWriter.alert` already ends the thread's narration block on a successful write.
  //
  // Its volume rides its own window instance, never the permission desk's: shared stamps would
  // let a run of question alerts spend the prompt window's slots and hold real permission
  // prompts back, each one delayed until its relay's next offer. Past the ping ceiling the
  // alert lands without a mention, composed and posted without one alike; past the post ceiling
  // nothing is written, and the refusal is not logged here, because the tailer logs it once,
  // rate-limited, off the result this closure reports.
  //
  // What follows a landed alert is each mode's own, handed in as `afterAlert`: the Discord block
  // turns the notice into the thread's interactive prompt, and the local mode notes the alert on
  // the desk.
  const questionAlert = (
    operatorIds: readonly string[],
    afterAlert: (input: {
      sessionId: string;
      threadId: string;
      messageId: string | null;
      questions: readonly AskedQuestion[];
    }) => Promise<void>,
  ): ((sessionId: string, questions: readonly AskedQuestion[]) => Promise<ReplyResult>) => {
    const questionVolume = createAlertVolume({
      now: Date.now,
      pingCeiling: MAX_QUESTION_PINGS_PER_WINDOW,
      postCeiling: MAX_QUESTION_ALERTS_PER_WINDOW,
      windowMs: ALERT_WINDOW_MS,
    });
    return async (sessionId, questions) => {
      const threadId = threadFor(sessionId);
      if (threadId === null) return { status: "no-thread" };
      const volume = questionVolume(threadId);
      if (volume === "drop") {
        return { status: "failed", error: "question alerts are over their window" };
      }
      const mention = volume === "ping" ? operatorIds : [];
      const posted = await steeringWriter.alert(
        threadId,
        renderQuestionNotice({ operatorIds: mention, questions }),
        mention,
      );
      if (posted.status !== "ok") return { status: "failed", error: "the alert was not written" };
      // The ring takes the question as the alert landed it, once the whole alert has posted. A throw
      // behind it must not turn a landed alert into a failure, and the log line names the session
      // and never the question.
      tapQuestion(
        {
          talkTap: talkRing,
          lineageOf: sessionLineage,
          desk: questionDesk,
          localMode,
          log: note,
        },
        sessionId,
        questions,
        questionDigest(questions),
      );
      await afterAlert({ sessionId, threadId, messageId: posted.value.messageId, questions });
      return { status: "sent" };
    };
  };
  if (discord !== null) {
    // Imported here rather than at the top so that discord.js, the one dependency with a network
    // client in it, is loaded only by a broker that is actually configured to reach Discord.
    const { createRestRequest, describe } = await import("./discord/rest.ts");
    // Beside the registry snapshot, and for the same reason: without it a restart would open a
    // second thread for every session the registry still holds.
    const bindingsFile = path.join(path.dirname(config.stateFile), "discord-threads.json");
    const stopRefresh = (): void => {
      if (refresh !== null) clearInterval(refresh);
      refresh = null;
      typingKeeper?.stop();
    };
    // Shared by the surface and the typing keeper: either one can be the caller that first learns
    // the credential was rejected, since discord.js discards the token after a 401 and the typing
    // keeper's own timers run independently of the surface pass. Whichever notices, the whole
    // Discord refresh stops the same way.
    const onFatal = (message: string): void => {
      console.error(message);
      logger.error(message);
      stopRefresh();
    };
    // One HTTP client for every Discord write this broker makes, the message routes and the
    // interaction callback alike. Sharing the client shares no budget: each surface holds its own
    // `Budget` instance, because the routes report their rate limits independently.
    const request = createRestRequest(discord.token);
    const transport = createDiscordTransport({ channelId: discord.channelId, request });
    messenger = transport;
    // The quote reader's read rides a client and a transport of its own, built with no retry and
    // cancelled once it has been out to Discord for the reader's bound, so one lookup sends one
    // request. The writes keep theirs.
    quoteRead = createDiscordTransport({
      channelId: discord.channelId,
      request: createRestRequest(discord.token, QUOTE_READ_REQUEST),
    }).readMessage;
    // The receipt tracker, built once the transport it paints reactions through exists. Every seam
    // wired above this point reaches it through the mutable `receipts` closure, which starts
    // answering as soon as this assignment runs. Each message it marks noted goes to the response
    // gate's journal, read through the closure for the reason the outbound router's `gate` seam
    // reads it: the inbound router, which builds the gate, is assigned further down.
    receipts = createReceiptTracker({
      reactions: transport,
      log: note,
      now: Date.now,
      describe,
      onNoted: (threadId, messageId) => inbound?.noteNoted(threadId, messageId),
    });
    // The restart line each thread shows, remembered by id so the next rebind deletes it once the new
    // one has posted. Its file sits beside the bindings, and its delete route rides a budget of its
    // own, since a thread-scoped delete reports its limits apart from every other route. A thread
    // whose history it has not read whole is read once, on the list route's own budget, as this bot:
    // the bot's id is read through the gateway at each rebind, since the gateway starts below and
    // knows the id only once it is ready.
    const restartNoticesFile = path.join(path.dirname(config.stateFile), "restart-notices.json");
    const restartNoticesRead = new Set<string>();
    const restartNotices = createRestartNotices({
      file: restartNoticesFile,
      entries: loadRestartNotices(restartNoticesFile, { log: warn, read: restartNoticesRead }),
      read: restartNoticesRead,
      deleter: transport,
      budget: createBudget(),
      history: { reader: transport, budget: createBudget(), selfId: () => gateway?.selfId() ?? null },
      log: note,
    });
    const surface = createSurface({
      transport,
      now: Date.now,
      dwellMs: discord.dwellMs,
      idleAfterMs: discord.idleAfterMs,
      exitedAfterMs: discord.exitedAfterMs,
      archiveOnEnd: discord.archiveOnEnd,
      bindings: loadBindings(bindingsFile),
      // The one point every session's end reaches, whatever ended it: forgets the thread's receipt
      // tracking and its typing budget so neither outlives the session.
      onRetired: (threadId) => {
        receipts?.forget(threadId);
        typingKeeper?.forget(threadId);
        restartNotices.forget(threadId);
      },
      onBind: (bindings) => {
        try {
          saveBindings(bindingsFile, bindings);
        } catch (error) {
          const message = `broker: cannot write the thread bindings to ${bindingsFile}: ${String(error)}`;
          console.error(message);
          logger.error(message);
        }
      },
      log: (message) => {
        console.log(message);
        logger.info(message);
      },
      onFatal,
      // The reconciler itself never posts (see ThreadMessenger's own comment on why), so this is
      // the caller that turns a rebind into the one-line notice the thread gets. A rebind with no
      // thread ID yet (the surface has posted the starter message but has not opened the thread on
      // it) has nowhere to post into, so it posts nothing and the keeper remembers nothing for it;
      // the very next pass opens the thread.
      onRebind: rebindHandling({
        receipts: { restore: (threadId) => receipts?.restore(threadId) },
        post: (input) => messenger.postToThread(input),
        notices: restartNotices,
        log: note,
      }),
    });
    // The channel's pin list, driven from the same timer the surfaces are. Its own budgets and its
    // own routes: a pin and an unpin are their own rate buckets, and the read is a third.
    const pinKeeper = createPinKeeper({
      pins: transport,
      now: Date.now,
      log: note,
    });
    // The typing indicator, reconciled on every refresh tick against the turn gate (`typingWanted`
    // in discord/state.ts) over this tick's views, and released at once by a credited `Stop`
    // through the intake's `turns.closed` seam above.
    typingKeeper = createTypingKeeper({
      typing: transport,
      now: Date.now,
      log: note,
      describe,
      onFatal,
    });
    refresh = setInterval(() => {
      // A rejection here would be fatal to the process under Node 24, taking the hook intake down
      // with the Discord surface, and the intake is the half that has to keep running. The pass is
      // kept so that shutdown can wait for it: clearing the timer does not cancel a call already
      // on the wire, or the binding write that follows it.
      // The session fold advances synchronously inside this call, ahead of the views built below,
      // so what the pass renders is what this tick's events say. The promise carries only the
      // pass's alert posts, which report their own failures and never reject; it rides `inFlight`
      // beside the surface pass, so shutdown waits for a blocked alert still on the wire exactly
      // as it waits for the surface's own writes.
      const blockedPass = blockedDesk === null ? Promise.resolve() : blockedDesk.tick();
      // Recomputed each pass rather than pushed, so a prompt answered between ticks stops showing
      // as waiting without anything having to remember to clear it.
      const waiting = permissions.waiting();
      const views = registry.list().map((record) =>
        toView(record, {
          needsAttention: waiting.has(record.sessionId),
          blocked: standingBlocked(record),
        }),
      );
      const surfacePass = surface
        .tick(views)
        // After the pass rather than beside it: what is live is what the pass has just derived, and
        // a session the registry dropped is driven to exited inside it. A pass that changes nothing
        // spends no Discord call here at all.
        .then(() =>
          pinKeeper.reconcile({
            permanent: permanentCards(),
            live: surface.livePins(),
            known: surface.knownPins(),
          }),
        );
      // On every tick, whatever the pass does: the typing set reads this tick's views, not what a
      // pass derived, so a declined, slow, or rejected pass cannot hold the indicator on past a
      // turn's end. Called while this tick's pass is still awaiting Discord, so a thread that pass
      // creates is not yet recorded, and its session enters the set on the next tick. Each thread
      // carries its turn's deadline, which the keeper honors between ticks. Synchronous and never
      // thrown out of the keeper, so it needs no leg of its own.
      typingKeeper?.reconcile(surface.typingThreads(views, Date.now()));
      inFlight = Promise.all([blockedPass, surfacePass])
        .then(() => undefined)
        .catch((error: unknown) => {
          // describe() rather than String(error): a discord.js error can carry the request object,
          // and the Authorization header along with it, and this string lands in the log file.
          const message = `broker: discord refresh failed: ${describe(error)}`;
          console.error(message);
          logger.error(message);
        });
    }, discord.refreshIntervalMs);
    threadFor = (sessionId) => surface.threadFor(sessionId);
    cardTransport = transport;
    usageChannel = {
      transport,
      // The same windows the session threads title themselves from, so one session cannot read as
      // working on the fleet card and idle in the channel list.
      thresholds: { idleAfterMs: discord.idleAfterMs, exitedAfterMs: discord.exitedAfterMs },
    };

    // Read here rather than beside the other configuration: it is only meaningful for a broker
    // that has a channel to be steered through, and it throws when it is missing, which stops a
    // broker with a Discord connection from ever running without an allowlist.
    //
    // The reason is written to the log file before the throw leaves this function. Under the
    // scheduled task there is no console for it to reach, so an unlogged refusal is a broker that
    // fails at every start of its task and leaves a zero-byte log saying nothing about why.
    let gate;
    try {
      gate = loadSenderGate(process.env);
    } catch (error) {
      clearInterval(sweep);
      clearInterval(retention);
      clearInterval(heartbeat);
      stopRefresh();
      const message = `broker: refusing to start with a discord connection: ${String(error)}`;
      console.error(message);
      logger.error(message);
      throw error;
    }
    senderGate = gate;
    permissions = approvalDesk(gate.operatorIds);
    // The blocked-state desk runs whenever Discord does, independent of whether the board card is
    // on: the session fold holds its own offset into the same configured stream, so an operator who
    // redirects `CHANNEL_BOARD_EVENTS_PATH` redirects both folds together. Its alerts ride the
    // steering writer's alert tier, the phone-reaching write, which already ends the thread's
    // narration block on a successful post.
    //
    // Who a blocked run waits on comes from its persona's ask ledger, read through the desk's own
    // roster and ledger readers (createDeskWaitsOn). The desk calls the seam only for an episode
    // about to post or still open to its second look, so an idle tick reads neither file. With no
    // roster configured neither reader is built and every session is `unknown`.
    const desk = createBlockedDesk({
      eventsPath: config.boardEventsPath,
      threadFor: (sessionId) => surface.threadFor(sessionId),
      alert: (threadId, text, mentionUserIds) => steeringWriter.alert(threadId, text, mentionUserIds),
      operatorIds: gate.operatorIds,
      waitsOn: createDeskWaitsOn({
        rosterPath: config.boardRosterPath,
        sessions: () => registry.list(),
        log: note,
      }),
      now: Date.now,
      log: note,
    });
    blockedDesk = desk;
    standingBlocked = desk.standing;
    const upgrade = questionUpgrade({
      desk: questionDesk,
      closeOut: closeOutQuestion,
      edit: (threadId, messageId, text, components) =>
        steeringWriter.edit(threadId, messageId, text, components),
      // The overflow of an ask no single message can carry, posted plainly and paced by its own
      // per-thread window so a long ask cannot spend the create-message budget the permission
      // prompts ride.
      post: continuationPosts({
        reply: (threadId, text) => steeringWriter.reply(threadId, text),
        now: Date.now,
      }),
      // Unreferenced, so a broker stopping mid-ask is not held open by the pace: the posting stops
      // where the process does, and the hold behind it is released by the shutdown either way.
      wait: (ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms).unref();
        }),
      drawing,
      operatorIds: gate.operatorIds,
      log: note,
    });
    deliverQuestion = questionAlert(gate.operatorIds, upgrade);
    announceModelChange = modelChangeNotice({
      threadFor: (sessionId) => surface.threadFor(sessionId),
      writer: steeringWriter,
      operatorIds: gate.operatorIds,
      alertTier: config.modelChangeAlert,
      // Its own window instance, never the question alert's or the permission desk's: shared
      // stamps would let one class spend another's slots and hold it back, losing an alert and
      // delaying a permission prompt until its relay's next offer.
      volume: createAlertVolume({
        now: Date.now,
        pingCeiling: MAX_MODEL_CHANGE_PINGS_PER_WINDOW,
        postCeiling: MAX_MODEL_CHANGE_ALERTS_PER_WINDOW,
        windowMs: ALERT_WINDOW_MS,
      }),
      log: note,
    });
    // The change the pre-doorway hold caught, if the poll timer beat this block to one: released
    // through the doorway that now exists, so a downgrade landing during startup still posts.
    if (heldModelChange !== null) {
      const change = heldModelChange;
      heldModelChange = null;
      announceModelChange(change);
    }
    const redraw = questionRefresh({
      desk: questionDesk,
      edit: (threadId, messageId, text, components) =>
        steeringWriter.edit(threadId, messageId, text, components),
      drawing,
      operatorIds: gate.operatorIds,
      log: note,
    });
    refreshQuestion = redraw;
    const interactions = createInteractionRouter({
      gate,
      desk: questionDesk,
      permissions,
      responder: createInteractionResponder(request),
      refresh: redraw,
      now: Date.now,
      log: note,
    });
    discordLink = { gate, transport, interactions };
  } else if (localMode) {
    // The local surface, set where the Discord block sets the thread surface and the transport: a
    // conversation id of the broker's own for each session, and a sender whose every post lands and
    // keeps nothing. With those two, the routers, the writers and the talk ring run unchanged.
    const local = createLocalSurface({ now: Date.now });
    messenger = local;
    threadFor = (sessionId) => local.threadFor(sessionId);
    // The receipt tracker, as the Discord block builds it but painting through the local reactions,
    // which paint nothing: it keeps each line's stage for the talk page and the door to read. Each
    // message it marks noted goes to the response gate's journal as the Discord block's does. It
    // takes the tracker's own error description, which needs nothing from the Discord modules. Its
    // conversations are forgotten through the registry's mutate seam once a session is dropped,
    // since no thread surface retires them here.
    receipts = createReceiptTracker({
      reactions: LOCAL_REACTIONS,
      log: note,
      now: Date.now,
      onNoted: (threadId, messageId) => inbound?.noteNoted(threadId, messageId),
    });
    forgetLocalReceipts = (sessionId) => receipts?.forget(local.threadFor(sessionId));
    const gate = createSenderGate([]);
    localGate = gate;
    // A prompt and a question are held only where a path exists that can answer them: the door at
    // operator standing, which serves the pending read, the answer and the verdict, or the web
    // page, which serves its own. A page whose tailnet bind is still pending counts, since it
    // serves once it binds and a question waits out its hold. Elsewhere the stand-ins above stay.
    if (operatorDoor || web !== null) {
      permissions = approvalDesk(gate.operatorIds);
      // The alert is noted on the desk, so the desk takes a typed answer once it has landed. No
      // Discord widget step runs: the answer is typed text with no limit on what it can answer, so
      // no hold is released for a question the thread's picker could not draw, no components are
      // drawn and no continuation is posted. A post with no message id releases the hold, as the
      // Discord mode's does.
      deliverQuestion = questionAlert(gate.operatorIds, async ({ sessionId, threadId, messageId, questions }) => {
        const digest = questionDigest(questions);
        if (messageId === null) {
          questionDesk.alertLost(sessionId, digest);
          return;
        }
        questionDesk.noteAlert(sessionId, digest, { threadId, messageId });
      });
    }
    // The talk ring exists wherever the local mode does, since each needs a door or a web page.
    const ring = talkRing;
    if (ring !== null) {
      // The blocked-state desk, reading the stream the Discord block's desk reads through the same
      // seam. Its thread for a session is the session's lineage, so its windows count per lineage,
      // and a session with none goes again next tick as one with no thread does. Its alert is one
      // talk ring line composed as plain text, landed with no message id, and it mentions no one.
      const desk = createBlockedDesk({
        eventsPath: config.boardEventsPath,
        threadFor: sessionLineage,
        alert: async (lineage, text) => {
          ring.push(lineage, { kind: "blocked", author: null, senderClass: null, text });
          return { status: "ok", value: { messageId: null }, rate: NO_RATE_INFO };
        },
        operatorIds: [],
        waitsOn: createDeskWaitsOn({
          rosterPath: config.boardRosterPath,
          sessions: () => registry.list(),
          log: note,
        }),
        compose: renderPlainBlockedAlert,
        now: Date.now,
        log: note,
      });
      standingBlocked = desk.standing;
      // Ticked by a timer of its own at the Discord refresh's default interval, since no refresh
      // pass runs here. Unreferenced, so it holds no process open; the teardown clears it and waits
      // for the pass it started. A tick that throws or rejects is logged content-free, and the next
      // one goes again: a rejection left unhandled would be fatal to the process under Node 24. The
      // callback returns the kept pass, which never rejects, so a test's injected timer can await it.
      const setTimer =
        options.blockedDeskTimer ??
        ((callback: () => Promise<void>, ms: number): NodeJS.Timeout => setInterval(callback, ms));
      blockedTimer = setTimer(() => {
        try {
          blockedInFlight = desk.tick().catch(() => {
            note("broker: a blocked desk pass failed; the error detail is withheld, it can carry content");
          });
        } catch {
          note("broker: a blocked desk pass failed; the error detail is withheld, it can carry content");
        }
        return blockedInFlight;
      }, DEFAULT_REFRESH_INTERVAL_MS);
      blockedTimer.unref();
      // The model change's line, under its own window at the model-change ceilings, never the
      // question alert's or the desk's, keyed by lineage.
      announceModelChange = modelChangeLine({
        talkTap: ring,
        lineageOf: sessionLineage,
        volume: createAlertVolume({
          now: Date.now,
          pingCeiling: MAX_MODEL_CHANGE_PINGS_PER_WINDOW,
          postCeiling: MAX_MODEL_CHANGE_ALERTS_PER_WINDOW,
          windowMs: ALERT_WINDOW_MS,
        }),
        log: note,
      });
      // The change the pre-doorway hold caught, released through the line as the Discord block
      // releases it through its message.
      if (heldModelChange !== null) {
        const change = heldModelChange;
        heldModelChange = null;
        announceModelChange(change);
      }
    }
  }

  // The sender gate the inbound router classes an author by: the Discord block's allowlist, or the
  // local mode's empty one. Null on any other host, which builds no router.
  const inboundGate = discordLink?.gate ?? localGate;
  // The quote reader, built once on every host, so a page line verifies on a host with no Discord
  // too. A lineage's thread is its live session's, the roster is the gate the router classes an
  // author by, read at each lookup, and a host with neither Discord nor the local mode, which has
  // no gate, classes no account. The bot's id is read through the gateway, which starts below.
  const quoteReader = createQuoteReader({
    liveSession: (lineage) => {
      const live = liveByLineage(registry.list(), lineage);
      return live === null ? null : { threadId: threadFor(live.sessionId) };
    },
    readMessage: quoteRead,
    gate: inboundGate ?? createSenderGate([]),
    selfId: () => gateway?.selfId() ?? null,
    // Lower-cased at configuration load. With no web surface no login is an operator's.
    webOperators: () => web?.operators ?? [],
    now: Date.now,
    log: note,
  });
  quoteRoutes = createQuoteRoute({
    registry,
    lookup: (lineage, messageId) => quoteReader.lookup(lineage, messageId),
    now,
    log: note,
  });
  // Beside the registry snapshot and the card bindings: one row per
  // gate decision, written only where the mode is `shadow` or `live`.
  const responseGateJournalFile = path.join(path.dirname(config.stateFile), "response-gate.jsonl");
  // Beside the journal: the buffers the gate holds, written on every change in `live` alone and
  // read once here, when the router is built, so a stop, restart or crash loses no held line.
  // The registry, the thread bindings and the relay hub are all up by this line. No relay has
  // attached, since the listener binds below, so a relay attaching is what delivers a restored
  // buffer here; the router's already-attached branch serves a second router over one state
  // directory, which its tests drive.
  const responseGateBuffersFile = path.join(
    path.dirname(config.stateFile),
    "response-gate-buffers.json",
  );
  // Beside the buffers: the operator's lines held for a persona whose session cannot take them,
  // written whole on every change through the snapshot writer. Made only where
  // CHANNEL_MESSAGE_HOLD_MS is above 0 and the host has Discord, since the held lines are Discord
  // lines; at 0 or in the local mode there is no hold and the file is neither read nor written,
  // and one log line says where one is left on disk, since its lines are then not delivered. The
  // router reads the file when it is built, before the Discord login lets a line in to write it
  // over, and `armRestored` at the bind starts the restored lines' time limit, dropping with the
  // expiry notice a lineage already older than the limit plus RELAY_RESTART_GRACE_MS. The bind is
  // also the first moment a relay can attach, so no session is handed such a lineage first.
  const messageHoldsFile = path.join(path.dirname(config.stateFile), "message-holds.json");
  const messageHold =
    discordLink === null || config.messageHoldMs === 0
      ? null
      : createMessageHold({ persist: (holds) => saveMessageHolds(messageHoldsFile, holds), log: note });
  if (
    messageHold === null &&
    (await stat(messageHoldsFile).then(
      () => true,
      () => false,
    ))
  ) {
    note(
      `broker: the message holds at ${messageHoldsFile} are left unread, since the hold is off or the host has no Discord`,
    );
  }
  // The inbound router, built once here for a host with Discord and for one in the local mode.
  const router =
    inboundGate === null
      ? null
      : createInboundRouter({
          registry,
          relays,
          gate: inboundGate,
          permissions,
          // The typed-answer seam. A message posted while this session's question is held answers that
          // question whole, in the operator's own words, instead of reaching the model as steering it
          // could only queue against a session parked inside the tool call.
          // The held alert's recommended choice is what an operator's thumbs-up on that alert submits
          // through the same seam, read by the message the reaction sat on.
          questions: {
            answerTyped: questionDesk.answerTyped,
            heldEntry: (sessionId) => questionDesk.heldFor(sessionId)[0]?.id ?? null,
            recommendedAt: (sessionId, messageId) => recommendedAnswer(questionDesk.heldFor(sessionId), messageId),
          },
          // The ask a reaction sat on, read off the decisions card's own records: its card message or a
          // part of its brief, in the card's thread. Null with no card, which is a broker that posts no ask.
          asks: {
            forMessage: (threadId, messageId) => {
              const found = decisionsCard?.askAt(threadId, messageId) ?? null;
              return found === null
                ? null
                : { id: found.id, question: found.question, recommend: found.recommend, lineage: found.persona };
            },
          },
          threadFor: (sessionId) => threadFor(sessionId),
          writer: steeringWriter,
          // The mode, caps, judge and journal, the same on a host with Discord and in the local mode.
          // The router builds the gate, whose timers deliver into the router's own pipe; the real
          // clock and the real fetch are the defaults it takes. The journal sits beside the state
          // file and rotates as the broker log does. In the local mode the gate keys a buffer on the
          // local conversation id, which is the same after a restart, so the buffers file restores
          // it. Since no gateway echoes a post there, a reply and a mirrored reply on a local
          // conversation stamp the last-post clock, and nothing else does.
          responseGate: {
            mode: config.responseGate,
            maxMessages: config.responseGateMaxMessages,
            maxWaitMs: config.responseGateMaxWaitMs,
            ...(judgeKey === null || config.responseGate === "off"
              ? {}
              : {
                  judge: {
                    quietMs: config.responseGateQuietMs,
                    threshold: config.responseGateThreshold,
                    apiKey: judgeKey,
                  },
                }),
            journal: createResponseGateJournal({
              file: responseGateJournalFile,
              maxBytes: config.logMaxBytes,
              maxFiles: config.logMaxFiles,
            }),
            // A restored buffer's age cap is floored at the restart window, the time a session that
            // held a relay before the restart is given to reconnect, so a cap that passed during the
            // outage still waits for the relay's return.
            buffers: { file: responseGateBuffersFile, graceMs: RELAY_RESTART_GRACE_MS },
          },
          now: Date.now,
          log: note,
          // The web listener's login list, so a page line held across the restart is the operator's
          // again only where its login is still admitted. With no web surface, none is.
          ...(web === null ? {} : { webOperators: web.operators }),
          // The quote reader's page map, told each page line handed to a session as the operator's.
          notePageLine: quoteReader.notePageLine,
          receipts: { delivered: (threadId, messageId, at) => receipts?.delivered(threadId, messageId, at) },
          ...(talkRing === null ? {} : { talkTap: talkRing }),
          // On exactly where the door's routes exist, so a door line held across the restart is
          // delivered again only on a broker that would take that line today. The standing rides with
          // the switch: it is the host's `CHANNEL_DOOR_STANDING` setting, the one thing that decides a
          // door line's class, and a broker with no door is passed none.
          ...(doorRoutes === null ? {} : { door: true, doorStanding: config.doorStanding }),
          // A web page's line and a local door's line each go into the thread as the bot through the
          // conversation writer's reply, the budget-paced post the mirrored replies take, so a burst of
          // them is metered with the rest of the conversation volume and a block it earns never refuses
          // a permission prompt or a question alert, which spend the other writer's bucket. Wired with
          // the web surface on or off, since a door line is copied into its thread either way. In the
          // local mode the post lands on the local surface, which keeps nothing.
          page: { post: (input) => mirrorWriter.reply(input.threadId, input.text, input.file) },
          ...(webFiles === null ? {} : { webFiles }),
          // Who may attach a file and how large one may be, as configured. Saved files sit in the
          // folder the start settled, which is the `attachments` folder beside the state file unless
          // CHANNEL_ATTACHMENT_DIR names another, and never in a session's project directory.
          attachments: createAttachmentIntake({
            mode: config.attachments,
            maxBytes: config.attachmentMaxBytes,
            root: attachmentRoot,
          }),
          // The voice commands, only where the voice is on: off, `voice on` is text for the session.
          // Before the module starts and once the broker is stopping, a command is told the voice is
          // not ready yet.
          ...(config.voice
            ? { voice: voiceWhenReady(() => voice) }
            : {}),
          // An operator's typed `broker restart`. The reason names the operator's account by its
          // Discord id, so the restart's log line says who asked; the message text never reaches it.
          restart: ({ threadId, senderId }) =>
            restart(`operator account ${senderId} typed broker restart in thread ${threadId}`),
          // The message hold, its time limit, and its file restored beside the gate's buffers, only
          // where the setting is above 0 on a host with Discord.
          ...(messageHold === null
            ? {}
            : {
                messageHold: {
                  hold: messageHold,
                  holdMs: config.messageHoldMs,
                  restore: { file: messageHoldsFile, graceMs: RELAY_RESTART_GRACE_MS },
                },
              }),
        });
  inbound = router;
  if (router !== null) {
    if (config.responseGate === "live") {
      note(
        `broker: the response gate is live, a thread's buffer holds at most ` +
          `${String(config.responseGateMaxMessages)} messages for at most ` +
          `${String(config.responseGateMaxWaitMs)}ms, asks the judge after ` +
          `${String(config.responseGateQuietMs)}ms of quiet at threshold ` +
          `${String(config.responseGateThreshold)}, journals to ${responseGateJournalFile}, ` +
          `and keeps held buffers across a restart at ${responseGateBuffersFile}`,
      );
    } else if (config.responseGate === "shadow") {
      note(
        "broker: the response gate is in shadow, every message is delivered at once and each " +
          `decision it would have made is journaled to ${responseGateJournalFile}`,
      );
    }
  }

  if (discord !== null && discordLink !== null && router !== null) {
    const { gate, transport, interactions } = discordLink;
    // Same reason the REST client is imported here: this module is the only one in the routing
    // layer that loads discord.js, and a broker with no Discord configured never touches it.
    const { createGatewayMessageSource } = await import("./routing/gateway.ts");
    gateway = createGatewayMessageSource({
      token: discord.token,
      channelId: discord.channelId,
      onMessage: (message) => {
        // Ahead of deliver, which drops bot-authored messages first: the broker's own posts are
        // most of what lands below a narration block, and the freshness gate must see exactly
        // those to know the block is no longer the thread's newest message.
        outbound.noteThreadMessage(message.threadId, message.messageId);
        return router.deliver(message);
      },
      onInteraction: (interaction) => interactions.deliver(interaction),
      // The reaction seams. The roster is the one `router.react` classes a reactor by, asked here
      // first so the gateway reads nothing about a reaction from an account it does not name, and
      // a removal cancels a held addition through the router before any read.
      reactions: {
        onReaction: (reaction) => {
          router.react(reaction);
        },
        admits: (senderId) => gate.classOf(senderId) !== null,
        withdraw: (reaction) => router.withdraw(reaction),
      },
      // The other half of the writes that announce themselves: the keeper reconciles which cards
      // are pinned, and this removes the system message Discord writes into the channel behind
      // each pin.
      deleteMessage: transport.deleteMessage,
      voice: config.voice,
      log: note,
    });
    // Awaited: a login failure belongs to startup, where it is reported, rather than surfacing
    // later as messages that silently never arrive.
    await gateway.start();

    // The voice module, started after the gateway whose voice adapter it joins through. Imported
    // here, behind the knob, so a broker with the voice off never loads the voice library or the
    // Opus codec.
    if (config.voice && gateway.voice !== null) {
      const { createVoice } = await import("./voice/connection.ts");
      const { createInworld } = await import("./voice/inworld.ts");
      const { createTurnHold } = await import("./voice/turn-hold.ts");
      const { transcriptionHooks } = await import("./voice/transcription.ts");
      const { ANSWER_TIMEOUT_MS, createFastTier } = await import("./voice/fast.ts");
      const { JEV_TIMEOUT_MS } = await import("./jev/client.ts");
      const { createCartesiaSpeech } = await import("./voice/cartesia-speech.ts");
      const { voiceJoin } = await import("./voice/join.ts");
      const key = sttKey;
      const cartesiaKey = speechKey;
      const voiceGateway = gateway.voice;
      // The turn hold's mode as it will run: `judged` needs the Jev key, and without one it runs
      // plain, said once here rather than on every join.
      const turnHold = config.voiceTurnHold;
      const holdJudge = turnHold === "judged" && judgeKey !== null ? { apiKey: judgeKey } : null;
      if (turnHold === "judged" && judgeKey === null) {
        note("voice: CHANNEL_VOICE_TURN_HOLD is judged and no Jev key is read, so the turn hold runs plain");
      }
      // The session bound to a thread, the live one over an ended one, as the inbound router
      // resolves a thread's message.
      const sessionBoundTo = (threadId: string): SessionRecord | null => {
        let ended: SessionRecord | null = null;
        for (const record of registry.list()) {
          if (threadFor(record.sessionId) !== threadId) continue;
          if (record.state !== "ended") return record;
          ended = record;
        }
        return ended;
      };
      // The transcriber lives exactly as long as the joined channel: opened on the join, closed on
      // the leave, so no audio reaches Inworld while the bot is in no channel. The voice's own
      // stop leaves the channel, which closes it. The bridge, the fast tier and the speaker live
      // exactly as long, built by `attach` on the join and released by its detach on the leave.
      // The speaker takes Cartesia's key and the transcriber Inworld's. Speech needs both key
      // files, since the speaker is built only when the transcriber attaches the bridge: without
      // the speech key the channel hears and is mute, and without the transcription key it is
      // deaf and mute.
      voice = createVoice({
        gateway: voiceGateway,
        gate,
        idleMs: config.voiceIdleMs,
        loopback: config.voiceLoopback,
        ...transcriptionHooks({
          key,
          shortTurnWords: config.voiceShortTurnWords,
          // The judging stage's own Jev client, under the key the ranking and the turn hold use.
          // With no key a turn spoken over a reading is read by its word count.
          interrupt: {
            threshold: config.voiceInterruptThreshold,
            judge: judgeKey === null ? null : { apiKey: judgeKey },
          },
          // The hold wraps Inworld, and the hooks wrap what this returns in the judging stage, so
          // every consumer the hooks subscribe reads turns through both: the barge-in rule and the
          // bridge share one hold and one verdict per end. Off, the stage wraps Inworld bare.
          create: (stt) => {
            const inworld = createInworld({
              key: stt,
              endOfTurnConfidenceThreshold: config.voiceEotThreshold,
              log: note,
            });
            if (turnHold === "off") return inworld;
            return createTurnHold(inworld, {
              mode: turnHold,
              holdMs: config.voiceTurnHoldMs,
              threshold: config.voiceCompleteThreshold,
              judge: holdJudge,
              log: note,
            });
          },
          attach: voiceJoin({
            gate,
            sessionBoundTo,
            sessionName: (threadId) => {
              const record = sessionBoundTo(threadId);
              return record === null ? null : displayName(toView(record));
            },
            nameOf: (senderId) => voiceGateway.nameOf(senderId),
            // The typing keeper's own reading of a turn that has gone quiet, so a hand-off turn
            // that ended without a Stop closes once no turn is open or the open one is past the window
            // the typing line stops at.
            quiet: (sessionId) => {
              const record = registry.list().find((held) => held.sessionId === sessionId);
              if (record === undefined) return true;
              const until = typingDeadline(toView(record), discord.idleAfterMs);
              return until === null || Date.now() > until;
            },
            deliver: (processToken, event) => relays.deliver(processToken, event),
            writer: mirrorWriter,
            mirror: config.mirror,
            hold: (id, until) => typingKeeper?.hold(id, until) ?? ((): void => {}),
            // The longest the path from a turn's end to its first frame can run: the ranking's
            // timeout, then the fast model's, then the speech socket's.
            holdMs: JEV_TIMEOUT_MS + ANSWER_TIMEOUT_MS + config.speechTimeoutMs,
            pulse: { periodMs: config.voicePulseMs, volume: config.voicePulseVolume },
            tier: ({ names, speaker, player, handOff, waitMs, forget, mark, superseded }) =>
              createFastTier({
                names,
                thresholds: { handoff: config.voiceHandoffThreshold, answer: config.voiceAnswerThreshold },
                memoryTurns: config.voiceMemoryTurns,
                holdFirstMs: config.voiceHoldFirstMs,
                handOffLine: config.voiceHandOffLine,
                judge: judgeKey === null ? null : { apiKey: judgeKey },
                fast: fastKey === null ? null : { apiKey: fastKey, model: config.voiceFastModel },
                speaker,
                player,
                handOff,
                waitMs,
                forget,
                mark,
                superseded,
                log: note,
              }),
            speaker:
              cartesiaKey === null
                ? null
                : ({ player, fallback }) =>
                    createCartesiaSpeech({
                      key: cartesiaKey,
                      voice: config.speechVoice,
                      timeoutMs: config.speechTimeoutMs,
                      player,
                      readLimits: {
                        codeLines: config.voiceReadCodeLines,
                        tableCells: config.voiceReadTableCells,
                        listItems: config.voiceReadListItems,
                      },
                      fallback,
                      log: note,
                    }),
            attached: (bridge) => {
              voiceBridge = bridge;
            },
            detached: (bridge) => {
              if (voiceBridge === bridge) voiceBridge = null;
            },
            log: note,
          }),
          log: note,
        }),
        log: note,
      });
      note(
        `broker: the voice is on, an operator's voice on joins their channel, which is left after ` +
          `${String(config.voiceIdleMs)}ms with no operator audio` +
          (config.voiceLoopback ? ", and the development loopback is on" : "") +
          (key === null
            ? "; CHANNEL_VOICE_STT_KEY_FILE is unset, so the channel is deaf and mute, and the thread keeps working"
            : `; operator audio is transcribed by Inworld while the bot is in a channel` +
              // The hold as it will run, so a judged setting without a key reads as the plain hold
              // it is.
              (turnHold === "off"
                ? ", and the turn hold is off"
                : `, and a turn's end is held for up to ${String(config.voiceTurnHoldMs)}ms` +
                  (holdJudge === null
                    ? " (plain)"
                    : ` (judged, released at once at or above ${String(config.voiceCompleteThreshold)})`))) +
          (cartesiaKey === null
            ? "; CHANNEL_SPEECH_KEY_FILE is unset, so the channel is mute, and the thread keeps working"
            : key === null
              ? "; the speech key is read, but speech needs both key files, so nothing is spoken"
              : `; the voice speaks through Cartesia in the voice ${config.speechVoice}`) +
          // The fast tier's keys as read at this start, each named by what it is for: the Jev key
          // the response gate and the voice share is the fast tier's ranking key, and the fast key
          // with its model is its answering key. The line says what is read and nothing of what is
          // done with it.
          (judgeKey === null
            ? "; no Jev key is read for the fast tier's ranking"
            : "; the Jev key is read for the fast tier's ranking") +
          (fastKey === null
            ? ", and CHANNEL_VOICE_FAST_KEY_FILE is unset, so no fast tier key is read"
            : `, and the fast tier's key is read, for ${config.voiceFastModel}`) +
          (config.voiceHandOffLine === "off" ? ", and the hand-off line is off" : ""),
      );
    }

    const participants =
      gate.participantIds.length > 0
        ? `, joined by participants ${gate.participantIds.join(", ")}`
        : "";
    note(
      `broker: discord surfaces on, threads open in channel ${discord.channelId}, ` +
        `steered by operators ${gate.operatorIds.join(", ")}${participants}, and nobody else`,
    );
  }

  await new Promise<void>((resolve, reject) => {
    const failedToBind = (error: Error): void => {
      // A broker that never bound has no business still writing to Discord on a timer, sweeping
      // a registry nothing can reach, or polling transcripts for it.
      clearInterval(sweep);
      clearInterval(retention);
      clearInterval(heartbeat);
      if (tailTimer !== null) clearInterval(tailTimer);
      tailTimer = null;
      if (statusTimer !== null) clearInterval(statusTimer);
      statusTimer = null;
      if (refresh !== null) clearInterval(refresh);
      refresh = null;
      if (blockedTimer !== null) clearInterval(blockedTimer);
      blockedTimer = null;
      typingKeeper?.stop();
      // Ahead of the gateway, whose client the voice connection signals through.
      if (voice !== null) void voice.stop().catch(() => {});
      voice = null;
      // The gateway logs in before the listener binds, so a port conflict would otherwise leave a
      // connected bot behind in a process that is about to throw: the bot would show online, and a
      // second broker starting later would have two of them reading the same channel.
      if (gateway !== null) void gateway.stop().catch(() => {});
      // Logged here, not just rethrown: under a scheduled task there is no console to catch the
      // rejection this throws into, and a broker that never bound would otherwise leave a zero-byte
      // log with no signal that anything went wrong at all.
      const message = `broker: failed to bind 127.0.0.1:${config.port}: ${String(error)}`;
      console.error(message);
      logger.error(message);
      reject(error);
    };
    server.once("error", failedToBind);
    // Bound to loopback as well as filtered per request: an off-box connection cannot even be
    // established, and the per-request check covers anything that gets past that.
    server.listen(config.port, "127.0.0.1", () => {
      // Left attached, this listener would swallow the first error after startup against a
      // promise that has already settled, and the daemon would then die uncaught on the second.
      server.removeListener("error", failedToBind);
      server.on("error", (error) => {
        const message = `broker: server error: ${String(error)}`;
        console.error(message);
        logger.error(message);
      });
      // The first moment a relay can reach the broker, so the restart windows open here and not
      // when the hub was built: a window running down through a slow Discord login would end
      // sessions whose relays had no way to come back.
      relays.openRestartWindows(RELAY_RESTART_GRACE_MS);
      // The restored buffers' age caps start here too, beside the windows they are floored at:
      // armed when the router was built, they would spend the Discord login awaited between the
      // two on the window a relay has to come back. The message hold's restored lines take their
      // time limit from here on the same reasoning, and a lineage already past the limit plus the
      // window is dropped here, before this callback returns and any relay connection is accepted.
      inbound?.armRestored();
      resolve();
    });
  });

  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : config.port;
  // Said once, where the listener that serves it is bound, as the door's paths are below.
  note("broker: the quote lookup is on, serving POST /quote/lookup on the loopback listener");
  // Said once, where the listener that serves it is bound. The line names the paths the door
  // serves, four at participant standing, and ten or twelve at operator standing: twelve where the
  // door is handed the files store, which switches its two file paths together. It names the
  // standing the host gives the door, as the token `participant` or `operator`, and neither the
  // key nor the file it was read from. It is where a host's operator reads the standing the door
  // is running at.
  if (doorRoutes !== null) {
    const doorPaths =
      config.doorStanding !== "operator"
        ? "/door/lineages, /door/lines, /door/receipts and /door/line"
        : webFiles === null
          ? "/door/lineages, /door/lines, /door/receipts, /door/line, /door/pending, /door/status, /door/plans, /door/answer, /door/permission and /door/ask"
          : "/door/lineages, /door/lines, /door/receipts, /door/line, /door/pending, /door/status, /door/plans, /door/answer, /door/permission, /door/ask, /door/upload and /door/file";
    note(`broker: the local door is on, serving ${doorPaths} on the loopback listener, at ${config.doorStanding} standing`);
    // On an operator host alone, where the pending read lists asks: whether it has a roster to
    // list them from, and the setting to write where it has none.
    if (config.doorStanding === "operator") {
      note(
        config.boardRosterPath === ""
          ? "broker: the local door lists no asks: CHANNEL_BOARD_ROSTER is unset"
          : "broker: the local door lists open asks from the roster",
      );
    }
  }

  // The web surface is a sibling of the Discord surfaces: with `CHANNEL_WEB_BIND` unset there is
  // no second server at all, and the broker's listening sockets are what they were. It binds after
  // the loopback listener so a bind that fails fails through the ordinary stop, which clears every
  // timer and closes the loopback socket, rather than through a second copy of the bind-failure
  // path above. The one failure it waits out instead is an address the host does not hold yet, as
  // at boot before Tailscale is up: the surface retries its bind while the rest of the broker runs.
  // Sections 2, 4 and 5 register their `/web/<name>` handlers on it inside this block.
  let webPort: number | null = null;
  // What each persona's relay state is read from beyond its queue, handed to the web pass here and to
  // the board card below, so the health page and the card judge every persona by one lookup and one
  // start instant.
  const relayInputs = {
    attached: relayLookup(
      () => registry.list(),
      (processToken) => relays.attached(processToken),
    ),
    // On the clock `startedAt` is stamped from, and null until the broker is about to resolve.
    sinceStartMs: (): number | null => (startedAt === null ? null : now() - startedAt),
  };
  // What the usage readers join each account's login expiry from: the login watch's map, read
  // through this closure because the watch is created after the cards, once it is known whether the
  // usage card or the web surface exists to read it. Empty until then. Absent where
  // CHANNEL_USAGE_CACHE_ROOT points the usage reader at another folder, where no watch is created:
  // claude-swap's list command reads its default store, whose account numbers could name other
  // accounts.
  const noLogins: ReadonlyMap<number, number> = new Map();
  const logins =
    config.usageCacheRoot === null
      ? (): ReadonlyMap<number, number> => (loginWatch === null ? noLogins : loginWatch.current())
      : undefined;
  // The store of handled marks is open and the ask acts are built wherever the web surface is on,
  // so the tests of those two only narrow their types.
  if (web !== null && marks !== null && askActs !== null) {
    webServer = createWebServer({
      config: web,
      identity: createTailscaleIdentity({ cli: web.tailscale }),
      log: logger,
    });
    // The views read from this pass and never from a file of their own. It is built beside the
    // listener and not inside the Discord block, so it runs with Discord absent. The sources are
    // built once, so the rollout route below shares the pass's reader and its per-repository locks.
    const sources = webPassSources(config, note, logins);
    const pass = createWebPass({
      config,
      sources,
      thresholds: surfaceThresholds,
      records: () => registry.list(),
      signals: surfaceSignals,
      relay: relayInputs,
      log: note,
    });
    webPass = pass;
    // The views take the operator's marks with each reading, from the store opened ahead of the
    // door's routes, and the act routes below write through the ask acts built over it there.
    // The merge drops a handled mark whose ask the ledger reading shows closed, from file content
    // written after the mark, or whose blocked entry the queues reading no longer shows blocked for
    // the same reason, before it hands the marks on.
    const readings = () => withMarks(pass.readings(), marks, blockedReasons);
    // The ask page's thread link takes the two lookups the talk view takes, through the same closures.
    // The plan route reads a queued plan from its branch through the pass's own rollout reader, so
    // the read runs in the same bare repository as the fetch, taking no lock of its own.
    registerViewHandlers(
      webServer.register,
      readings,
      {
        threadFor: (sessionId) => threadFor(sessionId),
        guildId: () => (gateway === null ? null : gateway.guildId()),
      },
      sources.rollout,
    );
    // The sibling sandboxes' summaries, polled on the pass's cadence and never on a request, so a
    // page's poll of this origin costs the siblings nothing. The route serves the last poll's state.
    const siblings = createSiblingPoller({
      siblings: web.siblings,
      host: config.host,
      refreshMs: config.boardCardRefreshMs,
      log: note,
    });
    siblingPoller = siblings;
    registerSiblingsHandler(webServer.register, siblings.view);
    registerWatermarkHandlers(webServer.register, readings, marks, { log: logger });
    // Mark rolled out, outside the Discord block: the tag goes to the repository's remote, never to
    // a session. After a push the pass runs once, so its rollout reading takes the rows the reader
    // recomputed and the next view read counts from the new tag.
    registerRolloutHandler(webServer.register, { reader: sources.rollout, afterMark: () => pass.run(), log: logger });
    // Steer, outside the Discord block: the line goes to the machine's direction ledger, the file the
    // kit's sessions read as the operator's standing word, never to a session. After a write the pass
    // runs once, so its direction reading takes the new item and the next view read draws it.
    registerSteerHandler(webServer.register, { ledgerPath: config.directionLedgerPath, afterWrite: () => pass.run(), log: logger });
    if (talkRing !== null) {
      registerTalkHandlers(webServer.register, talkRing, {
        source: readings,
        threadFor: (sessionId) => threadFor(sessionId),
        guildId: () => (gateway === null ? null : gateway.guildId()),
        // Read through the closure for the reason `threadFor` is: the tracker is built inside the
        // Discord block or in the local mode, and a broker with neither, which builds no tracker,
        // reads every line as having no receipt.
        stageOf: (threadId, messageId) => receipts?.stageOf(threadId, messageId) ?? null,
        questionsFor: (sessionId) => questionDesk.heldFor(sessionId),
        // Through the binding, since the Discord block replaces the stand-in desk.
        permissionsFor: (sessionId) => permissions.pendingFor(sessionId),
      });
      // The composer's seam. The inbound router exists on a host with Discord and on one with no
      // Discord setting at all, and on a host whose Discord is half configured there is no router
      // and no session a line could reach, which `no-session` says. The composer's line is the one
      // the message hold may keep for the lineage's next session; the act routes below never are.
      registerSayHandler(webServer.register, {
        deliverSay: (lineage, login, text, files) =>
          inbound === null ? Promise.resolve("no-session") : inbound.deliverSay(lineage, login, text, files),
        answerWeb: (lineage, login, text) =>
          inbound === null ? Promise.resolve("no-session") : inbound.answerWeb(lineage, login, text),
        log: logger,
      });
      // The pages' Agree, batch Agree, Correct and Dismiss. Each is a line to the item's session through
      // the same seam the composer's line takes, so it reaches a session as the operator's word, and a
      // delivered one writes its handled mark to the store the views read, through `askActs`.
      registerAgreeHandlers(webServer.register, {
        source: readings,
        deliverWeb: (lineage, login, text, files) =>
          inbound === null ? Promise.resolve("no-session") : inbound.deliverWeb(lineage, login, text, files),
        acts: askActs,
        marks,
        log: logger,
      });
      // A held question and an open permission, answered from the page through the desks' own
      // verbs, the ones the thread's buttons take, so the page builds no answer of its own.
      registerQuestionHandler(webServer.register, {
        records: () => registry.list(),
        desk: questionDesk,
        refresh: (entry) => (refreshQuestion === null ? Promise.resolve() : refreshQuestion(entry)),
        log: logger,
      });
      registerPermissionHandler(webServer.register, {
        records: () => registry.list(),
        threadFor: (sessionId) => threadFor(sessionId),
        resolve: (threadId, verdict, nonce) => permissions.resolve(threadId, verdict, nonce),
        log: logger,
      });
      // The page's files, where attachments are on. An upload is saved for the live session the
      // say route would reach, found the way the router finds it, so a say naming the id lands on
      // the session the file was saved for or is refused.
      if (webFiles !== null) {
        registerFileHandlers(webServer.register, {
          files: webFiles,
          sessionFor: (lineage) => liveByLineage(registry.list(), lineage)?.sessionId ?? null,
          maxBytes: config.attachmentMaxBytes,
          log: logger,
        });
      }
    }
    const surface = web;
    const listener = webServer;
    // One bind attempt at the address resolved for it, through a test's stand-in where one is given.
    const listenOn = (bind: string): Promise<number> =>
      options.web?.listen === undefined ? listener.listen(bind) : options.web.listen(bind, listener.listen);
    const armRetry =
      options.web?.retry ??
      ((attempt: () => void, ms: number): (() => void) => {
        const timer = setTimeout(attempt, ms);
        return () => clearTimeout(timer);
      });
    const failedToStart = (bind: string, error: unknown): void => {
      const message = `broker: failed to start the web surface on ${bind}:${String(surface.port)}: ${String(error)}`;
      console.error(message);
      logger.error(message);
    };
    const opened = (bind: string, bound: number): void => {
      webPort = bound;
      const lines = webSurfaceStartLines({ ...surface, bind }, bound);
      note(lines.note);
      if (lines.warning !== null) warn(lines.warning);
    };
    const waitForAddress = (): void => {
      // A stop under way has cancelled the retry, and none is armed after it.
      if (stopping !== null) return;
      webRetry = armRetry(() => {
        webRetry = null;
        webAttempt = retryBind();
      }, WEB_BIND_RETRY_MS);
    };
    const resolveLater = options.web?.tailnetAddressAsync ?? tailnetAddressAsync;
    // A retry runs inside a timer with no caller to throw to, so it ends bound, waiting again, or
    // with one failure line and the surface off for the broker's life, and never in a throw. The
    // literal `tailscale` is resolved again at each retry, through the CLI run without blocking, and
    // a CLI answer that is missing or outside the tailnet range is no address yet, so the surface
    // waits again. The range rule's throw is that last failure only for an injected resolver whose
    // answer lies outside it. A failure that ends the surface stops the pass and the sibling poller,
    // which have no page left to keep warm, and the login watch where no usage card reads it. An
    // attempt that settles after the stop has begun does nothing more: the teardown waits for it and
    // closes the listener, so a stop landing during a retry's CLI call waits for that call, up to the
    // CLI's 5-second timeout.
    async function retryBind(): Promise<void> {
      let bind: string | null = null;
      let bound: number;
      try {
        const answer = surface.configuredBind === RESOLVE_LITERAL ? await resolveLater(surface.tailscale) : null;
        if (stopping !== null) return;
        bind = resolveWebBind(surface.configuredBind, surface.tailscale, { tailnetAddress: () => answer });
        if (bind === null) {
          waitForAddress();
          return;
        }
        bound = await listenOn(bind);
      } catch (error) {
        if (stopping !== null) return;
        if (addressNotAvailable(error)) {
          waitForAddress();
          return;
        }
        pass.stop();
        siblings.stop();
        if (usageCard === null) loginWatch?.stop();
        failedToStart(bind ?? surface.configuredBind, error);
        return;
      }
      // Outside the try, so a throw from the start lines is never read as a failed bind.
      if (stopping === null) opened(bind, bound);
    }

    // The first pass runs before the listener opens, so no request waits on the cold read. Both
    // timers keep running while the surface waits, so the first page after a late bind is warm,
    // and a retry that fails for good stops them both.
    pass.start();
    siblings.start();
    const firstBind = surface.bind;
    let firstPort: number | null = null;
    if (firstBind !== null) {
      const first = listenOn(firstBind);
      // Tracked as the retries are, so a stop landing during this bind waits for it before closing
      // the listener. Settled either way here, since the teardown awaits it and must not throw.
      webAttempt = first.then(
        () => undefined,
        () => undefined,
      );
      try {
        firstPort = await first;
      } catch (error) {
        if (!addressNotAvailable(error)) {
          // Stopped here as well as in stop(), so a failure further into the teardown leaves no timer.
          pass.stop();
          siblings.stop();
          failedToStart(firstBind, error);
          await stop();
          throw error;
        }
      }
    }
    // A stop under way has closed or will close the listener, so the surface neither opens nor waits.
    if (stopping === null) {
      if (firstBind !== null && firstPort !== null) {
        opened(firstBind, firstPort);
      } else {
        warn(
          `broker: web surface waiting for ${webBindLabel(surface)}:${String(surface.port)}, the address is not ` +
            `available yet; retrying every ${String(WEB_BIND_RETRY_MS / 1000)} seconds`,
        );
        waitForAddress();
      }
    }
  }

  // The fleet card, under both of its conditions: the knob and a configured channel. Off either
  // way means the machinery is absent rather than idle, so nothing opens a thread, nothing runs on
  // a timer, and this card neither reads claude-swap's files nor keeps the login watch running; the
  // web pass reads those files and the watch's expiries on its own timer while CHANNEL_WEB_BIND is
  // set.
  usageCard = createUsageCard(
    usageCardWiring({
      config,
      channel: usageChannel,
      registry,
      waiting: () => permissions.waiting(),
      blocked: (record) => standingBlocked(record),
      // The tailer's own presence, which is what the card's footer note reports: with it off,
      // threads carry no narration and no question alerts, and the card cannot be read correctly
      // without saying so.
      interimMirror: tail !== null,
      logins,
      log: note,
      onError: (message) => {
        console.error(message);
        logger.error(message);
      },
    }),
  );
  // The login watch, which runs claude-swap's list command for each account's login expiry. Created
  // only where the usage card or the web surface exists to read it, so a host with neither runs
  // nothing, and started after the listener is bound for the reason the card is.
  if (logins !== undefined && (usageCard !== null || webPass !== null)) {
    loginWatch = createLoginWatch({ run: options.loginRunner, log: note });
    loginWatch.start();
  }
  if (usageCard !== null) {
    const started = usageCard;
    // The one card the channel keeps pinned permanently. Read through the card rather than from the
    // binding file, so a card Discord reported gone stops being pinned until it is rebuilt.
    fleetCard = () => started.cardMessage();
    // Started after the listener is bound, so a broker that never bound leaves no timer editing a
    // Discord thread on behalf of a process that is about to throw.
    started.start();
    note(`broker: the fleet usage card refreshes every ${config.usageCardRefreshMs}ms`);
  }

  // The board card, under all three of its conditions: the knob, a configured channel, and at least
  // one project root or a configured roster path. Off any of those ways means the machinery is
  // absent rather than idle, so nothing opens a thread, nothing runs on a timer, and this card reads
  // no plan doc, store file or event stream; the web pass reads them on its own timer while
  // CHANNEL_WEB_BIND is set.
  boardCard = createBoardCard(
    boardCardWiring({
      config,
      transport: cardTransport,
      log: note,
      onError: (message) => {
        console.error(message);
        logger.error(message);
      },
      relay: relayInputs,
    }),
  );
  if (boardCard !== null) {
    const started = boardCard;
    // The second card the channel keeps pinned permanently. Read through the card rather than from
    // the binding file, so a card Discord reported gone stops being pinned until it is rebuilt.
    boardCardMessage = () => started.cardMessage();
    // Started after the listener is bound, for the reason the usage card is: a broker that never
    // bound leaves no timer editing a Discord thread on behalf of a process that is about to throw.
    started.start();
    note(
      `broker: the fleet board card sweeps ${config.boardProjects.length} project(s) every ` +
        `${config.boardCardRefreshMs}ms`,
    );
  }

  // The decisions card, under its three conditions: the knob and a roster (which is what `sightings`
  // being non-null already reflects) and a configured channel. Off any way means the machinery is
  // absent rather than idle, so this card reads no ledger, nothing opens a thread and nothing runs
  // on a timer; the web pass reads the ledgers on its own timer while CHANNEL_WEB_BIND is set. The roster and the ledgers are read on this card's own pass, as the board card reads them
  // on its own: each card reads the file under the one capped, last-good-reading read.
  const decisionsCardBindingFile = path.join(path.dirname(config.stateFile), "decisions-card.json");
  const decisionsAsksFile = path.join(path.dirname(config.stateFile), "decisions-asks.json");
  if (sightings !== null && cardTransport !== null) {
    const held = sightings;
    const roster = createRosterReader(config.boardRosterPath, { log: note });
    const ledgers = createLedgerReader({ log: note });
    const decisionsSaveFailures = createRepeatLog(
      DECISIONS_SAVE_REPEAT_LOG,
      (message) => {
        console.error(message);
        logger.error(message);
      },
      Date.now,
    );
    decisionsCard = createDecisionsCard({
      ledgers: () => ledgers.read(roster.read()),
      // The pass opens a fresh session memo, so every link it resolves reads the registry once per
      // persona, and the sightings' own resolver does the rest.
      links: () => {
        decisionsSessions.beginPass();
        return held.linkFor;
      },
      transport: cardTransport,
      messenger,
      binding: () => loadDecisionsBinding(decisionsCardBindingFile, { log: note }),
      onBind: (binding) => {
        try {
          saveDecisionsBinding(decisionsCardBindingFile, binding);
        } catch (error) {
          const message =
            `broker: cannot write the decisions card binding to ${decisionsCardBindingFile}: ` +
            String(error);
          console.error(message);
          logger.error(message);
        }
      },
      asks: () => loadAskRecords(decisionsAsksFile, { log: note }),
      // Reports whether the write landed, so a map the file does not hold yet is handed over again
      // on the next pass rather than lost until the next change. A disk that keeps refusing is
      // reported through the repeat log rather than once per pass.
      onAsks: (records) => {
        try {
          saveAskRecords(decisionsAsksFile, records);
          return true;
        } catch (error) {
          decisionsSaveFailures(`broker: cannot write the decisions card asks to ${decisionsAsksFile}`, String(error));
          return false;
        }
      },
      refreshMs: config.decisionsCardRefreshMs,
      log: note,
    });
  }
  if (decisionsCard !== null) {
    const started = decisionsCard;
    // The third card the channel keeps pinned permanently. Read through the card rather than from
    // the binding file, so a card Discord reported gone stops being pinned until it is rebuilt.
    decisionsCardMessage = () => started.cardMessage();
    // Started after the listener is bound, for the reason the other cards are: a broker that never
    // bound leaves no timer editing a Discord thread on behalf of a process that is about to throw.
    decisionsCard.start();
    note(`broker: the fleet decisions card refreshes every ${config.decisionsCardRefreshMs}ms`);
  }

  // A stop asked while one is running joins it, so an accepted restart and a signal arriving
  // together tear the broker down once.
  function stop(): Promise<void> {
    stopping ??= tearDown();
    return stopping;
  }

  async function tearDown(): Promise<void> {
    // The web bind's retry is cancelled before the first await below, so no attempt starts during
    // the teardown; one already in flight is awaited before its listener is closed, which for a
    // retry still in its CLI call is a wait of up to the CLI's 5-second timeout.
    webRetry?.();
    webRetry = null;
    clearInterval(sweep);
    clearInterval(retention);
    clearInterval(heartbeat);
    if (tailTimer !== null) clearInterval(tailTimer);
    if (statusTimer !== null) clearInterval(statusTimer);
    if (refresh !== null) clearInterval(refresh);
    if (blockedTimer !== null) clearInterval(blockedTimer);
    typingKeeper?.stop();
    // A held buffer goes down in the same synchronous block, before the first await below: its
    // age-cap timer must not fire into pipes about to be torn down, and a broker asked to stop
    // does not wait on an age cap. What was held stays in the buffers file, which the close does
    // not touch, for the next start to restore and deliver.
    inbound?.close();
    // The card's own timer goes down with the rest of them, before the first await below: left
    // running across those seconds it starts a pass that writes to Discord and to the binding file
    // for a broker that has already dropped its gateway. What it returns is the drain, awaited
    // beside the others.
    const cardDrain = usageCard === null ? null : usageCard.stop();
    // The login watch's timer goes with the card's. A run already started finishes on its own.
    loginWatch?.stop();
    // The board and decisions cards' timers go down in the same synchronous block, and for the same
    // reason.
    const boardDrain = boardCard === null ? null : boardCard.stop();
    const decisionsDrain = decisionsCard === null ? null : decisionsCard.stop();
    // The voice leaves its channel in the same synchronous block, its handle cleared so no command
    // reaches it again, and a join still in flight is awaited before the gateway goes: the voice
    // connection signals through the gateway's client and is destroyed with it.
    const voiceDrain = voice === null ? null : voice.stop();
    voice = null;
    if (voiceDrain !== null) await voiceDrain;
    if (gateway !== null) await gateway.stop();
    // A retention pass already running is waited for, so shutdown does not race it still reading the folder.
    await pruneInFlight;
    // Clearing the timer does not cancel the pass already running, which may still be waiting on a
    // Discord call and will write the bindings file when it returns. The tailer's pass is awaited
    // for the same reason: shutdown must not race a read still holding a file handle.
    await inFlight;
    // The local mode's blocked desk pass, for the reason the Discord pass above is awaited.
    await blockedInFlight;
    await tailInFlight;
    await statusInFlight;
    // The status reader's notices are posted off its pass, so they are awaited apart from it. Not
    // bounded here, as the card drains below are not: each post is one Discord call.
    await status?.drain();
    // The card's pass may still be waiting on a Discord edit, and its binding write follows that
    // call's return.
    if (cardDrain !== null) await cardDrain;
    if (boardDrain !== null) await boardDrain;
    if (decisionsDrain !== null) await decisionsDrain;
    // The broker going down is not a session dying, so the pipes are dropped without ending
    // anything. The relays reconnect; the sessions behind them keep working either way.
    relays.closeAll();
    // Every held question is handed back before the sockets are torn down: a destroyed connection
    // is a visible hook error inside the session, while the hand-back tells the session to ask the
    // question in words, which is where a question outliving its broker belongs. Awaited, because the
    // teardown below destroys sockets and would drop a body still on its way out, arriving inside
    // the session as exactly the reset the release exists to avoid; the wait is bounded inside the
    // desk, so a stuck socket delays shutdown by no more than that bound.
    await questionDesk.releaseAll();
    // The web listener goes down with the loopback one; it holds nothing a held question waits on.
    // The pass is synchronous, so clearing its timer leaves nothing running to wait for.
    webPass?.stop();
    // A poll in flight settles into memory nobody reads again; its timer is what must not outlive the stop.
    siblingPoller?.stop();
    await webAttempt;
    if (webServer !== null) await webServer.close();
    // Keep-alive sockets would otherwise hold close() open until they time out.
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  async function runRestart(reason: string): Promise<void> {
    // The reason is the trigger's own description of who asked, never a message's text.
    note(`broker: restarting on request (${reason})`);
    await stopForRestart({
      stop,
      releaseQuestions: () => questionDesk.releaseAll(),
      exit,
      note,
      ceilingMs: RESTART_SHUTDOWN_CEILING_MS,
    });
  }
  function restart(reason: string): RestartAnswer {
    const refusal = restartRefusal({
      // A signal's stop counts too: a restart joining it would exit 75 and bring back a broker the
      // task was stopping.
      underway: restartRun !== null,
      stopping: restartRun === null && stopping !== null,
      supervised,
      voiceCall: voice?.joined() ?? null,
      sinceStartMs: startedAt === null ? 0 : now() - startedAt,
    });
    if (refusal !== null) return { accepted: false, reason: refusal };
    let begun = false;
    let dropped: Promise<RestartDropped> | null = null;
    return {
      accepted: true,
      begin: () => {
        if (dropped !== null) return dropped;
        // Another answer joining the run is logged too, once, so the log names everyone who asked.
        if (!begun && restartRun !== null) note(`broker: restart also asked (${reason})`);
        // A stop that started after the answer and before this begin is the task stopping the
        // broker, so the begin joins it rather than turning it into a relaunch.
        if (restartRun === null && stopping !== null) {
          if (!begun) note(`broker: restart dropped, the broker was already stopping (${reason})`);
          begun = true;
          return stopping;
        }
        // A call joined between the answer and this begin would be cut, so the voice rule is read
        // again here: the typed command's begin waits on a Discord post first. The drop is answered,
        // because the asker was already told the broker is restarting.
        if (restartRun === null && (voice?.joined() ?? null) !== null) {
          note(`broker: restart dropped, a voice call went live after it was accepted (${reason})`);
          begun = true;
          dropped = Promise.resolve({
            dropped: "a voice call went live before it began; end the call and ask again",
          });
          return dropped;
        }
        begun = true;
        restartRun ??= runRestart(reason);
        return restartRun;
      },
    };
  }

  // Taken last, after the listener is bound and every surface has started, so the cooldown counts
  // from the moment the broker could first be asked.
  startedAt = now();
  return {
    server,
    registry,
    port,
    // Read through, since a surface waiting for its address binds after this object is returned.
    get webPort() {
      return webPort;
    },
    logger,
    stop,
    restart,
  };
}

if (runDirectly(import.meta.url)) {
  // Every import has loaded, so broker/startup-crash.mjs, the preload Start-Broker.ps1 starts node
  // with, has nothing left to record: from here the broker's own logging owns every failure. A
  // broker started without the preload finds no disarm function and carries on.
  const startupCrashLog = (globalThis as Record<symbol, { disarm?: () => void } | undefined>)[
    Symbol.for("channels.startupCrashLog")
  ];
  startupCrashLog?.disarm?.();

  let config: BrokerConfig;
  try {
    config = loadConfig();
  } catch (error) {
    // No BrokerConfig exists yet to read a log path from, so this takes the path from the
    // environment. Under a scheduled task there is no console for the throw below to reach,
    // so a config error would otherwise leave nothing on disk explaining why the task keeps
    // restarting and failing.
    const fallback = createLogger({
      file: loadFailureLogFile(process.env),
      maxBytes: 5 * 1024 * 1024,
      maxFiles: 5,
    });
    const message = `broker: failed to load configuration: ${String(error)}`;
    console.error(message);
    fallback.error(message);
    throw error;
  }

  // A bind or startup failure inside startBroker is already logged, through the config's own
  // logger, before it rejects; nothing more to do here except let it propagate.
  // A signal that lands during a requested restart ends the process with 0, whichever of the two
  // stops reaches its exit first: a task stopping the broker is never answered with a relaunch.
  // Such a signal also takes the restart's 30-second ceiling, since the restart's exit ends it.
  let signalled = false;
  const broker = await startBroker(config, {
    exit: (code) => process.exit(signalled ? 0 : code),
  });
  const message = `broker: listening on http://127.0.0.1:${broker.port} as host ${config.host}, ` +
    `state at ${config.stateFile}`;
  console.log(message);
  broker.logger.info(message);
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      signalled = true;
      void broker.stop().then(() => process.exit(0));
    });
  }
}
