// Normalization applied to every string the broker stores, whether it arrived over the wire or was
// read back from the state file on disk, plus the compositions built out of it that more than one
// layer needs.
//
// This module imports nothing, which is the property that lets the storage layer reach a
// composition without taking on the display layer that also draws it: `persistence.ts` and
// `discord/bindings.ts` re-admit a session title from files anything running as this user can
// rewrite, and they get the whole normalization from here rather than from the renderer.
// `import-hygiene.test.ts` pins that direction.
//
// The one character class two surfaces share, what reaches Discord and what reaches the model, is
// `isInvisible` below: the code points that render as nothing on every surface. A tab has a width on
// every surface, so it is outside the class and survives the strip as a space does.

/** Identity and display strings are capped: they are persisted and later rendered into Discord. */
export const MAX_FIELD_LENGTH = 256;

/**
 * The most code points a name, a summary, or any other short peer-written label contributes, and
 * the same number `boundedTitle` below bounds a session's own title to.
 * Both are a short name a person typed for a surface someone reads, and giving each its own
 * constant would be two numbers nobody would remember to keep in step.
 *
 * Code points rather than UTF-16 units: one emoji costs one of this budget rather than two. Which
 * of the two counting conventions a reader takes over it is that reader's own: `peerName`
 * (`broker/tail.ts`) measures the whole and refuses over the bound, while `boundedTitle` below cuts
 * through `fit`, which holds the stricter of the code-point and the UTF-16 count.
 *
 * Held here rather than in the tailer that first needed it: the restore paths (`persistence.ts`'s
 * `PersistedRecord.title` and `bindings.ts`'s `ThreadBinding.sessionTitle`) need this number too,
 * and reaching into the tailer for one constant would put the tailer, and everything it imports,
 * on the state-file and bindings load path. `tail.ts` re-exports it under this name for its own
 * readers.
 *
 * `visible`, `fit` and `boundedTitle` sit below for the same reason and it is the stronger case:
 * the restore paths need the whole composition, not just the number, and taking it from the render
 * module would put that module and its own imports on the load path a state file is read through.
 * Every one of them needs nothing but this file, so the storage layer reaches no display module at
 * all, which `import-hygiene.test.ts` pins. `discord/render.ts` re-exports `fit`
 * for the callers that already read it from there.
 */
export const MAX_PEER_NAME_LENGTH = 120;

// C0 and DEL. These fields reach a log line and a Discord message, where an escape sequence has no
// business being.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g;

/**
 * The three line breaks Discord draws as a line that the newline model does not name: the next-line
 * character U+0085, the line separator U+2028 and the paragraph separator U+2029.
 *
 * The two strips read them here, so the lines a pass counts are the lines Discord draws:
 * `withoutInvisible` makes each a newline and `visible` makes each a space, and the renderer's
 * `newlinesOnly` reads the same class for the text it normalizes itself. `oneLine` and
 * `UNSAFE_IN_AUTHOR` below, the talk page's `matchWords` and the three log-line classes name the
 * same three by hand, so a change here reaches them too. Two of the three
 * are line terminators to JavaScript's own multiline `^`, and the third is not, so a reader left to
 * meet them raw would hold two disagreeing readings of where a line ends before Discord is consulted.
 *
 * Substitution rather than stripping, because these characters carry the author's paragraphing:
 * dropped, two sentences meet mid-line, which changes what the message says.
 *
 * Written as an escape and two Unicode categories rather than as the characters, which is
 * `isInvisible`'s own rule and holds here for a sharper reason: a literal break character in source is
 * invisible to review, and two of these three would end the source line they were written on. The two
 * categories have one member each, the separators named above, so the class is exact rather than
 * broad.
 *
 * The pattern carries the global flag for `replace`, so a caller using `test` or `exec` must reset
 * `lastIndex` or build its own non-global copy.
 */
export const ODD_BREAKS = /[\x85\p{Zl}\p{Zp}]/gu;

/**
 * Strips control characters, trims, and caps length.
 *
 * This is the storage guarantee and nothing more: the result is bounded and free of escape
 * sequences, and it is still attacker-controlled text. It is not escaped for Discord, so
 * `@everyone`, `@here`, markdown, and bidirectional overrides all survive it. Rendering safety is
 * the render site's job, via `allowed_mentions` where the text reaches Discord.
 */
export function clean(value: string): string {
  return value.replace(CONTROL_CHARACTERS, "").trim().slice(0, MAX_FIELD_LENGTH);
}

/**
 * Code points that can reorder or hide text with no visual trace.
 *
 * The class covers C0 but the tab, DEL, and every code point that carries Unicode's
 * `Default_Ignorable_Code_Point` property and is not a letter: the soft hyphen, the combining
 * grapheme joiner, the Arabic letter mark, the bidirectional controls, the zero-width family, the
 * word joiner, every variation selector, the byte order mark and the Unicode tag block are among
 * them, with the code points Unicode reserves for characters of this kind. The tag block encodes a
 * full hidden copy of ASCII that renders as nothing at all and is the standard way text is smuggled
 * past a reader, and a run of variation selectors can stand for a run of byte values the same way.
 * It is a class of what renders as nothing on every surface, the rule `docs/security-model.md`
 * states for it, not of what is merely unusual: a homoglyph, a right-to-left script, and an emoji
 * are all legible and all stay.
 *
 * Five blanks are outside it. The Hangul fillers U+115F, U+1160, U+3164 and U+FFA0 carry the
 * property and are its only letters, so they stay as letters: `docs/security-model.md` accepts the
 * Hangul filler as a printable blank, and the two jamo fillers stand for a missing part of a Korean
 * syllable block, so dropping one changes how the letters beside it draw. The Braille blank U+2800 does not carry the property and is a printable pattern.
 * U+FFF9 to U+FFFD sit just past a range below and must stay out too: U+FFFD is the
 * visible mark `shown` writes for a lone surrogate half, so a range that took it would undo that.
 *
 * The tab is outside it because it has a width on every surface: a Discord message inside a fence
 * and outside one, a terminal, and the text the model reads. It moves the next character along the
 * line and draws as blank space, which the space does too, and the class never held the space. It
 * composes no syntax the escapes stop, and a tab-indented recipe inside a fence is drawn as written.
 * The newline stays in: `withoutInvisible` keeps line structure by splitting on it first, and in a
 * single-line field `visible` strips it, which is what keeps a crafted field on one line.
 *
 * Held here rather than beside any one consumer because two very different surfaces need the same
 * class and must not drift: what reaches Discord, and what reaches the model. A person reads both
 * to decide whether a session is doing what they asked, so a character that shows them two
 * different texts is the whole problem. Written as numbers rather than as a regular expression
 * because a literal control character in source is invisible to review, and an escape for one is
 * easy to get silently wrong.
 *
 * A lone surrogate half is outside the class and is not this function's to answer for: two halves
 * are the two parts of one character, and the tag block's are among them. `shown` below is the one
 * caller outside the tests, and it makes each lone half a visible mark in the pass that drops the
 * class.
 */
export function isInvisible(code: number): boolean {
  return (
    // C0 but the tab, which has a width on every surface and is whitespace rather than invisible.
    (code <= 0x1f && code !== 0x09) ||
    code === 0x7f ||
    // Soft hyphen: renders as nothing until a line break falls on it.
    code === 0x00ad ||
    // Combining grapheme joiner.
    code === 0x034f ||
    // Arabic letter mark: a bidirectional control outside the two ranges below, which steers the
    // order of the right-to-left text around it and draws as nothing.
    code === 0x061c ||
    // Two Khmer inherent vowels.
    (code >= 0x17b4 && code <= 0x17b5) ||
    // The Mongolian variation selectors and vowel separator.
    (code >= 0x180b && code <= 0x180f) ||
    // The zero-width family and the direction marks.
    (code >= 0x200b && code <= 0x200f) ||
    // The bidirectional embeddings and overrides.
    (code >= 0x202a && code <= 0x202e) ||
    // The word joiner, the invisible operators, the isolates, six deprecated format controls and
    // the one code point Unicode reserves among them.
    (code >= 0x2060 && code <= 0x206f) ||
    // Variation selectors 1 to 16.
    (code >= 0xfe00 && code <= 0xfe0f) ||
    code === 0xfeff ||
    // Reserved. The range ends at U+FFF8, and U+FFFD past it is the mark `shown` writes.
    (code >= 0xfff0 && code <= 0xfff8) ||
    // The shorthand format controls.
    (code >= 0x1bca0 && code <= 0x1bca3) ||
    // The musical format controls.
    (code >= 0x1d173 && code <= 0x1d17a) ||
    // The tag block, variation selectors 17 to 256 and the reserved code points around them. Every
    // printable ASCII character has a copy in the tag block that renders as nothing.
    (code >= 0xe0000 && code <= 0xe0fff)
  );
}

/**
 * A text with every member of the invisible class dropped and every lone surrogate half made
 * U+FFFD, in one walk over its code points.
 *
 * The one strip `withoutInvisible`, `visible` and `oneLine` share, so the three cannot come to
 * disagree. The two steps are one pass because apart they undo each other: a high half and a low
 * half on either side of a dropped character would stand side by side once it was gone and be one
 * character, and the two halves of a tag character make a member of the class this strip removes.
 * A replaced half is a visible character that pairs with nothing, so no output holds a member of
 * the class or a lone half, and a second pass returns the same text. A whole two-part character is
 * one code point to the walk and is kept or dropped as itself.
 */
function shown(text: string): string {
  let kept = "";
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0xd800 && code <= 0xdfff) kept += "\ufffd";
    else if (!isInvisible(code)) kept += character;
  }
  return kept;
}

/**
 * Strips the invisible class while keeping line structure, and makes each lone surrogate half
 * U+FFFD in the same pass, as `shown` above states it.
 *
 * Line by line, because the newline is itself in the C0 range: one pass over the whole string would
 * silently join a multi-line message into a single line, which changes what the text says.
 *
 * Every break is a newline before the lines are read: a carriage return, with or without the line
 * feed behind it, and each of the three `ODD_BREAKS`, so a line here is a line Discord draws and a
 * pass that reads line starts downstream sees every one of them.
 */
export function withoutInvisible(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(ODD_BREAKS, "\n").split("\n").map(shown).join("\n");
}

/**
 * Whether a text holds no word a person would see: true where `withoutInvisible(value).trim()` is
 * the empty string.
 *
 * The one test for an empty answer to an ask, on the door's route and the page's alike, so the two
 * cannot disagree on it. A plain `trim` keeps the zero-width family, the bidi controls and the word
 * joiner, so words made only of those would pass it and reach a session as an answer with
 * nothing in it. The page's `blankDraft` in `broker/web/static/app.js` is this test written over the
 * page's copy of the class, held equal to it by a test.
 */
export function isBlankText(value: string): boolean {
  return withoutInvisible(value).trim() === "";
}

/**
 * Truncates to a length in code points, never in UTF-16 units. Cutting an astral-plane character in
 * half leaves a lone surrogate, which is not valid UTF-8 for a request body or a JSON-RPC frame.
 *
 * Every place a length is cut rather than refused comes through here, and the renderer's two
 * in-line cuts are among them: the splitter's hard cut, and the chatter wrap that keeps that cut out
 * of reach. Both budget in UTF-16 units and both land the cut here, on a code point, which is the
 * only pairing that both fits a bound and encodes.
 *
 * Walks the string one code point at a time and stops at the limit, rather than spreading the whole
 * of it: a paste the size of the paste cap is cut to a few hundred code points here, and spreading
 * it would build an array the length of the paste to read the first few entries. A string that fits
 * is returned as the same instance.
 */
export function sliceCodePoints(value: string, limit: number): string {
  let end = 0;
  let kept = 0;
  for (const character of value) {
    if (kept >= limit) return value.slice(0, end);
    end += character.length;
    kept += 1;
  }
  return value;
}

/**
 * Whether every surrogate code unit in a string has its partner, which is what makes the string
 * encodable as the UTF-8 a JSON request body is sent as.
 *
 * Written out rather than called as `String.prototype.isWellFormed`, which exists on the Node this
 * runs on but is typed only from the `es2024` library: reaching it would mean moving the whole
 * project's compiler target for one call, which is a larger change than this reading is worth.
 *
 * Shared rather than duplicated: the tailer's `customTitle` reader refuses an ill-formed value
 * before it can reach a `PATCH /channels/{threadId}` body, and the same value re-enters from two
 * files anything running as this user can rewrite, the registry snapshot and the thread bindings,
 * where `clean`'s own UTF-16-unit cap can split an astral pair and manufacture a lone surrogate
 * that was not there. Both restore paths refuse the same way, on this one scan, so the two checks
 * cannot drift apart.
 */
export function isWellFormed(value: string): boolean {
  for (let at = 0; at < value.length; at += 1) {
    const unit = value.charCodeAt(at);
    if (unit >= 0xdc00 && unit <= 0xdfff) return false;
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(at + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      at += 1;
    }
  }
  return true;
}

/**
 * `clean`, refused to null instead of returned when the cap itself manufactured a lone surrogate.
 *
 * `clean`'s cap is a UTF-16-unit cut, which can fall between the halves of an astral pair; nothing
 * downstream repairs that, so a defect made here would reach a `PATCH /channels/{threadId}` body
 * that has to be valid UTF-8. Not every restored field carries this guard: `persistence.ts`'s
 * `name` and `bindings.ts`'s `name` are two fields it covers directly, and several others in each
 * file (`host`, `source`, `lastTool`, `lastToolInput`, `openingModel`, `model` in one, `title` in
 * the other) are restored through `clean` alone, a pre-existing gap this function does not close.
 * `title` and `sessionTitle` get the same check as part of `boundedTitle`, which composes it in.
 *
 * Refusing the whole value is right here and cutting is right for a title, which is the opposite
 * answer to the same defect, because the two fields fail differently. A name refused falls back to
 * the launch label or the session-ID stub, both of which the thread can already be titled with, and
 * an ill-formed name can only arrive from a tampered or truncated state file: the header path
 * cannot carry a surrogate at all, since Node decodes request headers as latin-1. A title refused
 * would silently drop the rename the operator asked for, so `boundedTitle` cuts on code points and
 * refuses only what arrived ill-formed.
 *
 * Shared between the two restore paths (`persistence.ts`, `bindings.ts`) rather than duplicated,
 * the same reason `isWellFormed` above is shared: the file each reads is one anything running as
 * this user can rewrite, and two copies of the same guard are two places to drift apart.
 */
export function cleanWellFormed(value: string): string | null {
  const cleaned = clean(value);
  return isWellFormed(cleaned) ? cleaned : null;
}

/**
 * Strips the invisible reordering characters and collapses runs of whitespace to one space.
 *
 * For a title or a card field, which are single-line by construction, so a tab there draws as the
 * one space a run of spaces does, and so does each of the three `ODD_BREAKS`: Discord would draw a
 * line at one, and a field that is one line by construction carries no line. The class itself is
 * shared with the path that carries text to the model, so the two cannot come to disagree about
 * which characters are allowed to be invisible.
 *
 * The strip is `shown` above, so a lone surrogate half comes back as U+FFFD: two halves cannot join
 * into a hidden character, and what this returns is well-formed, which the UTF-8 of a request body
 * needs.
 */
export function visible(value: string): string {
  return shown(value).replace(ODD_BREAKS, " ").replace(/\s+/g, " ").trim();
}

/**
 * Text another author wrote, made one line for a line the broker writes around it: each control
 * character and line break made a space, the invisible class dropped, runs of whitespace made one
 * space, the ends trimmed, every character that carries Unicode's `Quotation_Mark` property made a
 * single ASCII quote, and each run of those quotes made one, so text set inside one pair of double
 * quotes can neither leave them nor start a line.
 *
 * The class is Unicode's own and closed: the curly quotes, the guillemets, the CJK corner brackets
 * and the fullwidth forms are in it, and a character that only resembles a quotation mark, such as
 * the double prime, is not and stays as written. A curly apostrophe becomes the ASCII one.
 *
 * The class is dropped by `shown` above, the strip the two functions above share, after every break
 * is a space. That pass makes each lone surrogate U+FFFD, so two halves that sat on either side of
 * a dropped character cannot meet and pair into a hidden one. The class goes before the whitespace
 * collapse, so a hidden character between two spaces leaves one space, and a text this function
 * made comes back unchanged from a second pass.
 *
 * The last step makes each run of two or more single quotes one. Two side by side read as the
 * double quote that ends a quotation, and the step before makes that pair itself from an empty pair
 * of quotation marks or a doubled one. It runs after every mark is a single quote and after the
 * class is dropped, so marks of two kinds, or two with a hidden character between them, are one run.
 * A quote with anything else beside it, an apostrophe inside a word among them, stays as written.
 */
export function oneLine(text: string): string {
  return shown(text.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/g, " "))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\p{Quotation_Mark}/gu, "'")
    .replace(/'{2,}/g, "'");
}

/**
 * Truncates to a length in code points, never in UTF-16 units: cutting an astral-plane character
 * in half leaves a lone surrogate, which is not valid UTF-8 for the request body. The cut is marked
 * with an ellipsis paid for out of the limit, so what comes back is inside the bound and says it is
 * not the whole text.
 *
 * Exported because one cut is made before any renderer sees the text: the reader bounds an option's
 * description at intake, and a text arriving here already cut has nothing left to tell this function
 * it was. One implementation of the mark rather than a second beside the intake site, so the two
 * cuts cannot come to disagree about what a shortened string looks like.
 */
export function fit(value: string, limit: number): string {
  // No room is no text: the cut marker is a character of its own, and drawn where nothing fits it
  // would put the line it sits in a character past the bound that was measured for it.
  if (limit <= 0) return "";

  const characters = [...value];
  if (characters.length <= limit && value.length <= limit) return value;

  // Cut on code points, then keep dropping them until the UTF-16 length fits too. Which of the
  // two Discord counts is not worth guessing at: holding both bounds is correct either way.
  let kept = [...sliceCodePoints(value, Math.max(limit - 1, 0))];
  let fitted = `${kept.join("")}…`;
  while (fitted.length > limit && kept.length > 0) {
    kept = kept.slice(0, -1);
    fitted = `${kept.join("")}…`;
  }
  return fitted;
}

/**
 * `fit` for text already escaped for Discord, where a backslash and the character after it are one
 * pair. A cut that lands inside a pair leaves a backslash that escapes nothing, which Discord draws,
 * so that backslash is dropped too. An odd run before the ellipsis ends in half a pair, and an even
 * one is whole escaped backslashes. Raw text takes `fit`, since a backslash there is the text's own.
 */
export function fitEscaped(value: string, limit: number): string {
  const fitted = fit(value, limit);
  if (fitted === value) return value;
  let run = 0;
  while (fitted.at(-2 - run) === "\\") run += 1;
  return run % 2 === 0 ? fitted : `${fitted.slice(0, -2)}…`;
}

/**
 * A short peer-written label, normalized and bounded, or null when there is nothing usable left.
 *
 * The one normalization for a value that is both rendered (the transcript reader,
 * `broker/tail.ts`'s `customTitle`) and restored (the registry snapshot, the thread binding). All
 * three call this rather than composing the same steps themselves, so the value a live read
 * produces and the value a restart restores cannot drift into two different readings of the bound.
 *
 * An ill-formed value is refused outright, ahead of every strip. Left to the steps below, a lone
 * surrogate would be repaired rather than refused: `visible` makes each one U+FFFD, and no step
 * behind it refuses that mark. Nothing legitimate writes one, so refusing rather than repairing
 * keeps a surface's current value rather than painting a replacement character onto it.
 *
 * Every bound sits behind every strip, and the order is the whole substance of this function.
 * `visible` runs first: it strips the invisible class and collapses runs of whitespace to one
 * space, the same normalization a thread name is drawn through at the render site. `clean` runs
 * behind it, kept for the repo-wide rule that a stored display string is cleaned before it is
 * bounded. Its two operations do different things at this position: the control-character strip
 * changes no value here, since C0 and DEL are already a strict subset of the invisible class
 * `visible` just removed, but its length cap is not covered by that argument at all. That cap is
 * a raw UTF-16-unit cut with no notion of a surrogate pair, so it can fall between the two halves of
 * one, and it is exactly why the recheck below exists. `fit` takes `limit` last, on code points
 * rather than UTF-16 units, so it is the step that actually bounds the result a caller sees.
 *
 * Checked again after `fit`, not just after the initial refusal: `clean`'s own cap is the UTF-16-unit
 * cut described above, and it can manufacture a lone surrogate that was not in the input. `fit`'s
 * own cut cannot create one, and for every `limit` this reader actually passes, it also strips one
 * `clean` already made, since the defect can only sit at the very end of `clean`'s output and a
 * `limit` under 256 always cuts past it. The recheck is what makes that a property of this function
 * rather than a fact a caller has to hold in their head about how `limit` compares to `clean`'s own
 * cap.
 *
 * What this cannot promise is that the result draws as anything. The invisible class is a class of
 * characters that render as nothing on every surface, not of every character that happens to draw
 * blank in some font: the Hangul filler and the Braille blank pattern are ordinary printable
 * characters and survive, here and at the render site alike. A value made only of those reads as
 * empty to a person and as set to this reader, which is the shared class's limit rather than a gap
 * in this gate (`docs/security-model.md`), and widening the class here would put the render site and
 * this reader out of step.
 */
export function boundedTitle(value: unknown, limit: number): string | null {
  if (typeof value !== "string" || !isWellFormed(value)) return null;
  // A non-positive limit leaves no room for a character, the same floor `fit` itself holds; without
  // this, `fit("", limit)`'s own `""` for no room reads as `isWellFormed("")` true and this
  // function would return an empty string instead of the null every other refusal here returns.
  if (limit <= 0) return null;
  const written = clean(visible(value));
  if (written === "") return null;
  const fitted = fit(written, limit);
  return isWellFormed(fitted) ? fitted : null;
}

/**
 * The most code points a message author's display name contributes to the event a session reads.
 *
 * Shorter than `MAX_PEER_NAME_LENGTH` because it rides every delivered message as an attribute, where
 * a long name costs the session's context on every line a person sends.
 */
export const MAX_AUTHOR_NAME_LENGTH = 32;

/**
 * The characters no author name carries as itself, each replaced by a space: the double quote and
 * the angle brackets could end the attribute it rides or open a tag, the square brackets could
 * dress it as a label the harness writes, and a line break could start a line the model reads as
 * something other than the name. The carriage return is already a line feed by the time this runs.
 */
const UNSAFE_IN_AUTHOR = /["<>[\]\n\u0085\u2028\u2029]/g;

/**
 * A Discord display name made safe to ride an attribute on the envelope the model reads as the
 * harness's own framing. Still attacker-chosen text: this bounds where it can reach, not what it
 * says.
 *
 * A tab becomes a space first, since a name is one line of words and carries one separator between
 * two of them, never a width. Compatibility folding (NFKC) comes next, so a fullwidth or small-form
 * bracket, quote or angle becomes the ASCII character it draws as and meets the replacement below.
 * The invisible class then goes through the line-preserving strip, so a line break survives to be
 * replaced by a space rather than vanishing. The replacement runs before the cut so every character
 * counted is one that is carried, the cut is on code points so it never leaves half an astral
 * character, and the edges are trimmed so a replaced character there is not carried as padding. A
 * result can be empty, which is the caller's to fall back from.
 */
export function boundedAuthor(value: string): string {
  const replaced = withoutInvisible(value.replace(/\t/g, " ").normalize("NFKC"))
    .replace(UNSAFE_IN_AUTHOR, " ")
    .trim();
  return sliceCodePoints(replaced, MAX_AUTHOR_NAME_LENGTH).trimEnd();
}
