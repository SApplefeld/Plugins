---
name: explainers
description: "Rules for an explainer video or a diagram made for the operator, and for the video of a feature's documentation pack, made for the team: what a plain request means, the machine check, the brief the session writes, the builder it dispatches, and the review before delivery. Use when the operator asks for an explainer video, a narrated or animated video showing how something works, or a diagram, in plain words or as a rough draft or a sketch."
---

# Explainers

The `explainer-builder` charter holds the builder's part, and `references/builder-brief.md` is the form of the brief. Below, `<plugin-root>` is the kit plugin root, two folders above this skill's folder.

## What a Request Means

A plain request for an explainer video means a drawn, narrated video whose screen keeps moving, and never narrated still slides.

## Machine Check

For a video, run the preflight first:

```
node <plugin-root>/scripts/explainer-preflight.js [--browser <path>] [--ffmpeg <path>] [--settings <path>]
```

Where the preflight exits 1, stop and tell the operator each missing piece.

The 3D tool is optional. Run `node <plugin-root>/scripts/explainer-3d.js install` only on the operator's word for that machine, after telling them the address and the hashes at the script's head. Give the call Bash's longest timeout, and run the preflight again after it. Where that still reads absent, `explainer-3d.js check` says why.

## Who Builds

Dispatch `grimoire:explainer-builder` with the Agent tool at dispatch table row "Explainer builder" on executing-work's `references/review.md`, with the filled brief as its prompt. The session does not build on its own model, ask which model builds or offer a cheaper build.

A Sonnet build happens only where the operator's own words in the request ask for a rough draft or a sketch. Dispatch it at dispatch table row "Explainer draft", passing the model that row names.

## Writing the Brief

Make a new, empty build folder under the project's `.kit/scratch/` folder, and fill a copy of the form there. Where the preflight printed `3d tool: found <path>`, put `3d tool: found` in Paths.

- **A video of something not built says so in its last line and its last frame.**
- **A real product screen shows its real words.** The brief quotes each screen string the picture shows, read from the code, and marks any text the picture cuts.

The narration holds no customer's name, no person's name and no path from the machine, since the narration script sends it to an outside voice service, which also reads the audio back.

## Spellings and Read-Back

Approved spellings come from the memory record `memq get explainer-voice-spellings --operator` reads. The brief marks a name the record does not hold as new.

A video whose timeline reads `not checked` for a scene holding a new name is not delivered until the read-back has run, and the session tells the operator why it waits. The session sends the builder back to re-run the narration script.

A spelling joins the record only on the operator's word, given after hearing it.

## Review Before Delivery

Compare a product screen's text and cut marks in the page's source with the brief. For a video, run the check with a sheets folder in the build folder, and read every contact sheet:

```
node <plugin-root>/scripts/explainer-check.js <video> [--max-mb <n>] [--still <seconds>] [--sheets <folder>] [--ffmpeg <path>]
```

Send the builder each fault by name, and review again after its fix.

## Delivery

The delivered file is at most 8 MB. A file over the bound goes back to the builder to be made smaller. The video goes attached to the channel message, by the reply tool's file argument. The channel message names each name the operator's ear has not yet approved.

## Diagrams

Who Builds holds for a diagram too. Put the look in the brief from the records `scott-diagram-style` and `scott-labels-title-case`, read with `memq get <name> --operator`.
