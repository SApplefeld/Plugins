# Banking What Was Learned

Part of the finishing-work skill, read at step 8, and it holds step 9.

8. **Bank the learnings.** Save anything durable the effort discovered to the kit memory store now, never to the plan doc, where it passes the memory-system skill's write bar.

   **Sweep for unstamped memories first.** Run `memq unstamped --since <n>d` over the reads since the last section Chapter, plus any section that closed without a sweep, and never over the session's whole span. Stamp each hit with `memq touch <name> --applied` (plus `--type` or `--operator` where its tier needs it) or skip it, on the memory-system skill's bar.

   **Then run the after-query.** Run `memq find <term>` over the terms this effort learned. Supersede a record the effort's result overtakes with a fresh one carrying a `supersedes:` pointer at it, per the memory-system skill.

   **Run the hygiene step of the memory-system skill's Running the Decay Pass at every close-out, and the archive pass when it is due.**

   **Then recap what the store recorded.** After the memory writes, run `memq recent --since <the session's span>` and carry its digest into the close-out status, labeled by surface. Never paraphrase it into a claim it does not make.

9. **Kaizen check.** Make sure any kit friction from this effort is in the kaizen inbox.
