---
name: responding-to-review
description: "Discipline for adjudicating review findings and feedback on their merits before acting on them. Use when a review agent returns findings, when the operator gives feedback or a correction, or before implementing a suggestion from either, especially when it seems wrong, unclear, or larger than the problem. Triggers: adversarial/blind/security/qa/docs review output to adjudicate, a 'you're right' about to be typed, pushback the session is tempted to swallow."
---

# Responding to Review

## Two Sources

**Review-agent findings**, from any lens, are input to your judgment, not orders. Adjudicate each with an honest verdict, never a rubber stamp or reflexive deference, and push back on a wrong one with the reason.

**My feedback** is trusted: implement once you understand it.

## How to Respond

1. **Verify against the code, not the claim.** Before implementing a finding, verify it is real in the actual code and on this stack. A finding of an absence is a scope claim first: re-read the spec section before you design the fix, and send an absence outside what the section asked for to executing-work's out-of-scope route at its step 4. A finding citing a kit rule from another kit copy is weighed against the session's copy of that rule. Only where the session's copy lacks the rule or words its sentence differently is it kit drift, never over a difference elsewhere in the file: record both roots in the Chapter or the handoff recap, and never adjudicate it as a defect of the spec or the diff.
3. **Triage and record.** This skill governs how you weigh and answer a finding before executing-work's Address findings triage.
4. **No performative agreement.**

## Corroboration Outranks Severity

When two lenses with no contact land on the same defect, weight that convergence above either finding's severity when you order the fixes.

Lenses sharing an input make one observation reported twice: one lens, a reviewer handed another's output, a shared framing, or shared standing-brief content, even content executing-work's contamination test clears.

Two lenses landing on one defect in an artifact this effort wrote corroborate. Two citing it as evidence of a fact the effort does not own are one finding, and that fact needs evidence from outside the effort. Fixtures, stubs, golden files, sample payloads, and generated files are instances rather than the boundary: the class is any artifact this effort authored, cited as evidence of a fact the effort does not own.

A claim about a contract cites its owning surface, such as the schema or the tool source line that emits the output, which outranks any artifact exercising it. Those surfaces are instances rather than the boundary: the owning surface is wherever the fact's own producer defines it, never a copy that restates it.

## Reviewer Clearances

A load-bearing clearance owes step 1's verification before the section closes on it, never adoption on the agent's word. A clearance is load-bearing when believing it retires a check you would otherwise run.

When two lenses contradict on one passage, adopt neither verdict. For what the code does, trace it yourself and record the evidence, such as the file:line, not the verdict you sided with. For whether it does what was asked, read the spec section's own words and record that reading. Neither severity nor specialty breaks the tie, and a lens denied the relevant input rules only on what it held.
