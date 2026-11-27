# FlowCompass: initial migration plan

**Status:** Initial migration plan recorded 2026-11-22. For the current project
state, stopping point, and ordered priorities, read the newest entry of
[handoff.md](handoff.md). See [SPEC.md](SPEC.md) for requirements and
[ROADMAP.md](ROADMAP.md) for release gates.

## Repository responsibilities

| Repository | Stage at initial port (2026-11-22) | Intended state after accepted parity |
|---|---|---|
| [FlowCompass](https://github.com/thatquantguy44/FlowCompass) | Initial standalone code candidate prepared for UAT | Development and UAT source for the portable SXU front end and engine |
| [QuantMeridian](https://github.com/thatquantguy44/QuantMeridian) | Current SXU implementation and terminal integration | Terminal integration and consumer of a reviewed, identifiable FlowCompass revision |

The [owner's revision-pinned acceptance](UAT_DECISION.md) completed the FC-001
parity and browser UAT review gate. QuantMeridian PR #238 merged the first
transfer; PR #239 merged an exact-revision local promotion gate. The owner then
accepted the recurring source split in [SPEC.md](SPEC.md#dependencies-and-ownership).
These are source-integration and ownership decisions, not production approval.

## Current-state port and ongoing development

The owner clarified the goal on 2026-11-22: bring over SXU in its current
QuantMeridian state as faithfully as practical, including the frontend,
develop and run UAT in FlowCompass, and promote reviewed changes back over
time. Only SXU is exposed in this workbench. The immediate sequence is:

1. **Audit the current source.** Pin the QuantMeridian revision being compared
   and inventory SXU code, shell and styling dependencies, workflows, and
   integrations against FlowCompass. Keep the earlier accepted baseline and
   evidence intact; identify differences rather than assuming the old port
   represents current QuantMeridian.
2. **Complete the SXU-only experience.** Reuse or adapt the relevant frontend
   components and close existing SXU behavior gaps. Record standalone adapters
   and unavailable integrations. Keep unrelated terminal modules out and shell
   adaptations separate from the portable promotion manifest.
3. **Verify the resulting port.** Run fictional-case parity, solve and failure
   workflows, visual comparison, keyboard checks, and desktop/mobile UAT.
   Record exact revisions, defects, and remaining exceptions for review.
4. **Develop here and promote over time.** Make subsequent SXU changes in
   FlowCompass, validate them here, then transfer an exact reviewed revision
   through the existing manifest and QuantMeridian promotion gate. Review
   terminal adaptations and rollback in each QuantMeridian integration.

No new calculation or optimization feature has been selected by this plan.
The [master handoff](handoff.md) owns the current ordered pickup; the original
migration gates below retain their initial context.

The [current-state audit and slices](SXU_PORT_AUDIT.md) pin QuantMeridian
revision `d19e30c10dca28f951b379dd6f3294d24c1cda45` and record all 171 portable
files matching FlowCompass at the compared revision. The terminal frame,
routing, commands and interaction/status adapters were implemented, and the
owner accepted the exact current-state UAT candidate on 2026-11-27. See the
[slice 3 decision and limits](SXU_SLICE3_VERIFICATION.md#owner-decision-and-remaining-integration).
Further SXU changes and QuantMeridian integration retain separate gates.

## Sequence

### 1. Record the baseline and extraction boundary

- Identify the QuantMeridian revision to port, the SXU files and dependencies, and the contracts at the boundary.
- Classify each candidate file and fixture for the private FlowCompass repository. Exclude credentials, private data, and unrelated terminal code.
- Select representative synthetic cases and record expected behavior, failure states, and numerical comparison rules.

**Gate:** Owner accepts the extraction inventory and baseline; confirm FlowCompass is private before uploading the port. Covers FC-REQ-002 and FC-REQ-007.

### 2. Make FlowCompass runnable

- Move the minimum front-end and engine components needed for a standalone SXU development loop.
- Provide clean-checkout setup, a local launch path, synthetic fixtures, and a versioned interface between UI and engine.
- Keep any QuantMeridian-specific navigation, authentication, and deployment behavior at the terminal boundary.

**Gate:** A clean checkout completes a synthetic solve through the standalone UI; invalid and unavailable-service paths show no valid allocation. Covers FC-REQ-001, FC-REQ-003, and FC-REQ-004.

### 3. Establish parity and UAT

- Compare agreed fixtures against the recorded QuantMeridian baseline, including valid, infeasible, invalid, and verification-failure cases.
- Record the exact revisions, fixture inputs, observed outputs, and any explained differences.
- Run a UAT checklist covering the main workflow, repeatability, keyboard access, and the agreed viewport set. Track defects in FlowCompass.

**Gate:** Parity and UAT evidence is reviewed; deviations are resolved or explicitly accepted. Covers FC-REQ-002, FC-REQ-005, and FC-REQ-008.

### 4. Integrate back into QuantMeridian

- Choose a versioned package, immutable source pin, or equivalent reviewable artifact for the engine and front end.
- Update the QuantMeridian adapter only after contract compatibility checks and a tested fallback or rollback route exist.
- Record the FlowCompass revision in the integration change and check the terminal workflow against the same synthetic cases.

**Gate:** A reviewed QuantMeridian change uses the identified FlowCompass revision and passes integration checks. Covers FC-REQ-004 and FC-REQ-006.

### 5. Transfer ongoing development ownership

- Record which repository owns model behavior, UI behavior, contracts, fixtures, and terminal-specific integration.
- Document how a FlowCompass release is proposed, tested, accepted, and promoted back to QuantMeridian.
- Keep future model features in separate scoped specs so the migration baseline remains auditable.

**Gate:** Owner accepts the ownership map and the first reviewed integration into QuantMeridian source. FlowCompass may then be identified as the source of truth for the extracted components; production release remains a separate decision.

**Recorded outcome (2026-11-22):** The owner accepted the [recurring map](SPEC.md#dependencies-and-ownership) after FlowCompass PR #4 and QuantMeridian PRs #238–239 merged. Future transfers use the pinned manifest, exact source revision, local evidence and separate QuantMeridian review. Neither this outcome nor the prior UAT accepts a future model revision automatically.

## Verification record for each gate

Capture the source and target revisions, fixture versions, commands run, results, known gaps, reviewer, and decision. A roadmap item is not evidence that a gate passed.
