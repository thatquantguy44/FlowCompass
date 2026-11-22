# FlowCompass roadmap

**Status:** Initial sequencing proposal (2026-11-22). For current project
status and ordered priorities, defer to the newest entry of
[handoff.md](handoff.md). See [SPEC.md](SPEC.md) for requirements and
[PLAN.md](PLAN.md) for the migration plan. This roadmap has no promised dates.
A listed capability is not implemented until its exit gate is evidenced.

| Phase | Status at initial plan (2026-11-22) | Deliverable | Exit gate |
|---|---|---|---|
| R0 — Project definition | Complete | Reciprocal repository links and initial spec, plan, and roadmap | Planning documents are committed and linked from the README. |
| R1 — Extraction inventory | In review | Selected QuantMeridian baseline, dependency map, synthetic parity cases, and private-repository check | Owner accepts the boundary and confirms the target is private. |
| R2 — Standalone SXU | Local candidate | Runnable FlowCompass front end and engine with versioned interface and local setup | Clean checkout passes the UI-to-engine synthetic workflow and failure checks. |
| R3 — Parity and UAT | Planned | Baseline comparison, reproducible UAT cases, defect log, and usability checks | Owner reviews parity and UAT evidence; blocking defects are resolved. |
| R4 — QuantMeridian sync-back | Planned | Reviewed integration pinned to an exact FlowCompass revision | Contract checks, terminal workflow, and rollback path pass. |
| R5 — Ongoing ownership | Planned | Release and change-promotion procedure for both repositories | Owner accepts FlowCompass as source for extracted components and QuantMeridian as terminal integrator. |

## Later candidates

After R4, separately specify and prioritize new model rules, additional data integrations, and measured performance improvements. None is part of the initial port or implied by this roadmap.

## Decision points

- **Before R2:** Confirm the target repository is private and accept the code and fixture extraction boundary.
- **Before R3:** Agree on parity cases, tolerances, UAT scenarios, and usable-screen checks.
- **Before R4:** Choose the integration artifact and immutable revision reference.
- **Before R5:** Approve the ownership switch and the recurring sync-back process.

Each decision and gate should cite a revision and review record so the state of the two repositories remains clear.
