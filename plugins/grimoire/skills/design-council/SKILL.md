---
name: design-council
description: "Convenes a read-only, multi-lens design council to pressure-test competing approaches at a genuine architecture fork. Use when the brainstorming skill offers it because a decision is material and hard to reverse - architecture, schema/data-model, build-vs-buy, a migration direction - and directly when the operator asks to 'convene the council', 'pressure-test this approach', or 'get multiple angles on this design' before building. Not for reviewing written code (use adversarial-reviewer), non-code judgment calls, or a session stuck mid-execution (use the consult, whose one seat rules where the council informs the operator at design time)."
---

# Design Council

## Roles

- **Orchestrator** - this session.
- **Council members** - read-only `council-member` agents, one per lens.
- **Facilitator** - one read-only `design-facilitator` agent, neutral, separate from the orchestrator.

## 1. Frame

State the decision as an **outcome**, what is true when done, plus the 2–N candidate approaches. The default lenses are performance, maintainability/architecture, and risk-security, which reads `docs/security-model.md` if present. Name the cost to me as seats × round cap, and dispatch nothing before my yes.

## 2. Blind First Round

Dispatch each member separately and in parallel. Each brief carries verbatim the outcome, the approaches, that member's lens, and the repo paths and data worth reading. Members inherit nothing but their brief, and they must not see each other's briefs or outputs this round.

## 3. Facilitator Pass

The facilitator returns the agreement map, the attributed live disagreements, each one's crux, each agreed point classed as evidence-resolved or soft, and a status: CONVERGED, ANOTHER_ROUND with a targeted question per member, or DEADLOCK.

## 4. Cross-examination Rounds

On ANOTHER_ROUND, re-dispatch the named members. A re-dispatched member is a fresh agent handed the full transcript. Its brief carries its own prior position, the other positions, and the facilitator's question for it. Stop on CONVERGED, on DEADLOCK, or at the round cap, default three.

## 5. Synthesis and Decision

Present the facilitator's synthesis: any converged recommendation with its evidence and trade-offs, and prominently any unresolved fork as my decision, with what each approach optimizes for. If the council deadlocked or hit the round cap, return "unresolved - standing positions follow" and show them, never forcing a consensus.
