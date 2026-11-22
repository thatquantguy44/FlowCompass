# FlowCompass: initial specification

**ID:** FC-001  
**Status:** FC-001 extraction, parity, UAT and recurring ownership accepted (2026-11-22); production use not approved
**Scope:** Standalone SXU development, UAT, and integration back into QuantMeridian.

## Purpose

FlowCompass will provide an independent home for the Sources & Uses (SXU) front end and solving engine. The project should let a developer change and test the model without making QuantMeridian the development workspace, then bring validated changes back into the terminal.

The research question for later model work is whether a proposed funding decision is better under its stated assumptions. The engineering requirement here is narrower: move the existing SXU workflow into a reproducible standalone project while preserving the behavior and evidence needed to compare it with QuantMeridian.

**Current baseline:** QuantMeridian remains the integrated SXU terminal. The FlowCompass port from QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` has an [owner-accepted parity and browser UAT review](UAT_DECISION.md) pinned to FlowCompass code revision `40abc1ebc290bc3c87ba1985c696d746918466b5`. FlowCompass PR #4 merged that decision; QuantMeridian PR #238 merged the first pinned sync-back, and PR #239 merged the local promotion gate. The owner subsequently accepted the recurring ownership split below. See the [master handoff](handoff.md) for current status. Authorized collaborators can consult the [QuantMeridian SXU specification](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/SPEC.md); that repository is private.

## Requirements

| ID | Priority | Requirement | Verification |
|---|---|---|---|
| FC-REQ-001 | Must have | A clean FlowCompass checkout can run the SXU front end and engine together with a synthetic test book. | Follow documented setup from a clean environment and complete a solve through the UI. |
| FC-REQ-002 | Must have | The first port preserves the selected SXU baseline before adding model behavior. | Record the source revision and compare agreed fixtures, statuses, outputs, and diagnostics against that revision within documented numerical tolerances. |
| FC-REQ-003 | Must have | Failed, unavailable, or unverified solves cannot be presented as valid allocations; synthetic inputs and results remain clearly labeled. | Exercise failure and synthetic-data cases in automated and UAT checks. |
| FC-REQ-004 | Must have | The engine and front end expose versioned contracts and identifiable revisions suitable for a QuantMeridian integration. | Contract compatibility checks and a release record identify the exact FlowCompass revision used. |
| FC-REQ-005 | Must have | UAT can reproduce a scenario and record expected behavior, observed behavior, and defects without production data. | A tester can rerun a documented synthetic case and link its result to a revision. |
| FC-REQ-006 | Must have | A documented, reviewed path promotes validated FlowCompass changes into QuantMeridian. | An integration change references its FlowCompass revision, passes compatibility checks, and has a rollback path. |
| FC-REQ-007 | Must have | The FlowCompass extraction contains no secrets, private datasets, or unrelated QuantMeridian material. | Review the selected files and scan the exact port before it enters the private FlowCompass repository. |
| FC-REQ-008 | Should have | The standalone UI remains usable with a keyboard and at desktop and mobile widths supported by its UAT plan. | Run documented interaction and layout checks on the agreed viewport set. |

## Non-functional requirements

- **Reproducibility:** Dependencies, fixture versions, and engine revisions must be recorded so a UAT result can be repeated.
- **Reliability:** Invalid input, service failure, and failed verification must have visible states and must not reuse a prior plan as a fresh result.
- **Performance:** Measure representative solve and page interaction times before setting release thresholds; no unmeasured capacity or latency claim is implied.
- **Security and data:** UAT uses synthetic or explicitly approved data. Credentials stay outside the repository. Any future public release requires a separate publication review.
- **Compatibility:** QuantMeridian integration must reject unsupported contract or engine revisions rather than silently interpreting them.

## Scope boundaries

**In scope:** extracting the existing SXU front end and engine; local development setup; synthetic fixtures; parity and UAT evidence; a reviewed integration path back to QuantMeridian; documentation of ownership and releases.

**Out of scope for FC-001:** new optimization rules, live data ingestion, trade execution, production deployment, automatic bidirectional synchronization, and a claim that UAT approval authorizes production use. New model capabilities require their own scoped specifications.

## Dependencies and ownership

The initial behavior baseline was the SXU implementation in QuantMeridian. The owner accepted this recurring division on 2026-11-22, after the first pinned sync-back and promotion-gate merges:

| Owner | Source responsibility |
|---|---|
| FlowCompass | Portable SXU model and Python service, portable SXU front-end behavior, versioned solve contracts, fictional fixtures, and the port manifest. New model behavior starts here with a scoped specification and independent verification. |
| QuantMeridian | Integrated terminal shell and navigation, authentication, terminal storage, provider adapters and feeds, deployment and operational decisions, and terminal-only adaptations and tests. |

Promotion from FlowCompass is a reviewed, local-path-first transfer of an exact source revision and manifest scope into a QuantMeridian change. The [QuantMeridian promotion gate](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/PROMOTION_GATE.md) checks the pinned portable files, contracts and local runtime evidence; reviewers inspect terminal-only changes and rollback separately. There is no automatic or bidirectional synchronization. A passing local gate does not approve a future model change, production use, or release. This repository remains private unless a separate publication review authorizes a visibility change.

## Constraints & Risks

- FlowCompass must be private before the copied QuantMeridian source is uploaded; a later visibility change requires a separate publication review.
- Divergent contracts or duplicated model logic could make results disagree across repositories.
- A successful synthetic UAT run does not establish real-book accuracy or operational readiness.
- The accepted ownership split does not make local parity or UAT a production-accuracy claim; QuantMeridian retains its independent deployment and release decisions.

## Initial questions and current resolution

1. Which front-end components and dependencies are portable, and which stay in QuantMeridian?
2. Should QuantMeridian consume a versioned FlowCompass package, a pinned source checkout, or another reviewed integration artifact?
3. What representative synthetic cases and viewport set will the owner accept for the first UAT gate?
4. What measured latency and book-size limits should gate the first release?

The 171-file port manifest and the first pinned sync-back answer questions 1–2 for the current scope. The [UAT decision](UAT_DECISION.md) records the accepted fictional cases and viewport set for question 3. Measured latency and book-size release limits remain open; no production release threshold is inferred from the ownership decision.

## Acceptance Criteria

- **FC-AC-001:** A clean checkout runs a documented synthetic SXU scenario through the standalone UI and engine.
- **FC-AC-002:** The port has a recorded QuantMeridian source revision and passing, reviewable parity evidence for agreed fixtures.
- **FC-AC-003:** Failure, unverified-result, and synthetic-provenance cases behave as specified.
- **FC-AC-004:** The first QuantMeridian integration references an exact FlowCompass revision and demonstrates compatibility and rollback.
- **FC-AC-005:** The owner accepts the extraction boundary and UAT evidence before FlowCompass is named the model source of truth.
