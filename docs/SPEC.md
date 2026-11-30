# FlowCompass: initial specification

**ID:** FC-001  
**Status:** FC-001 extraction, parity, UAT and recurring ownership accepted (2026-11-22); current-state SXU UAT accepted (2026-11-27); production use not approved
**Scope:** Standalone SXU development, UAT, and integration back into QuantMeridian.

## Purpose

FlowCompass provides an independent home for the Sources & Uses (SXU) front end and solving engine. The owner's clarified goal (2026-11-22) is to port SXU from QuantMeridian in its current state as faithfully as practical, preserve the frontend appearance and workflows with only SXU exposed, and use FlowCompass for ongoing development and UAT. Reviewed changes are promoted back to QuantMeridian over time.

The research question for later model work is whether a proposed funding decision is better under its stated assumptions. The engineering requirement here is narrower: move the existing SXU workflow into a reproducible standalone project while preserving the behavior and evidence needed to compare it with QuantMeridian.

The immediate follow-up is to pin a current QuantMeridian source revision,
compare it with the accepted port, and close frontend and workflow gaps before
selecting new model capabilities. Record any necessary standalone adapters or
unavailable integrations explicitly. The prior extraction and UAT acceptance
does not establish current frontend fidelity or parity with a newer revision.

**Current baseline:** QuantMeridian remains the integrated SXU terminal. The FlowCompass port from QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` has an [owner-accepted parity and browser UAT review](UAT_DECISION.md) pinned to FlowCompass code revision `40abc1ebc290bc3c87ba1985c696d746918466b5`. FlowCompass PR #4 merged that decision; QuantMeridian PR #238 merged the first pinned sync-back, and PR #239 merged the local promotion gate. The owner subsequently accepted the recurring ownership split below. See the [master handoff](handoff.md) for current status. Authorized collaborators can consult the [QuantMeridian SXU specification](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/SPEC.md); that repository is private.

The authorized identity migration maps the accepted portable source to
`1bd569cfaa77d2996c91c4b958ccf1ec85100ff4` with identical portable code,
contracts and fixtures. Historical acceptance records retain the original
revision ID; the [migration receipt](IDENTITY_HISTORY_MIGRATION.md) records
the exact mapping, new local verification and publication status.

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
| FC-REQ-009 | Must have | FlowCompass preserves the current QuantMeridian SXU appearance, workflows, and behavior as faithfully as practical, exposing only SXU and documenting necessary standalone adaptations. | Pin the compared QuantMeridian revision, record frontend and workflow gaps, and review visual and functional UAT evidence and remaining exceptions against that revision. |

## Non-functional requirements

- **Reproducibility:** Dependencies, fixture versions, and engine revisions must be recorded so a UAT result can be repeated.
- **Reliability:** Invalid input, service failure, and failed verification must have visible states and must not reuse a prior plan as a fresh result.
- **Performance:** Measure representative solve and page interaction times before setting release thresholds; no unmeasured capacity or latency claim is implied.
- **Security and data:** UAT uses synthetic or explicitly approved data. Credentials stay outside the repository. Any future public release requires a separate publication review.
- **Identity privacy:** Project content, fictional fixtures and adapted terminal chrome must use generic UAT identities and omit the owner's personal name, personal email and home-directory paths. Git authorship uses an approved account alias and noreply email; existing history requires a separately coordinated redaction if it contains personal identity data.
- **Compatibility:** QuantMeridian integration must reject unsupported contract or engine revisions rather than silently interpreting them.

## Scope boundaries

**In scope:** extracting the existing SXU front end and engine; matching the QuantMeridian frontend needed for an SXU-only workbench; local development setup; synthetic fixtures; parity and UAT evidence; ongoing SXU development in FlowCompass and reviewed periodic promotion back to QuantMeridian; documentation of ownership and releases.

**Out of scope for FC-001:** new optimization rules, live data ingestion, trade execution, production deployment, automatic bidirectional synchronization, and a claim that UAT approval authorizes production use. Future collateral or inventory optimization is also out of scope, including collateral-haircut or substitution scenarios; inventory or working-capital inventory scenarios; lot, pledge, encumbrance, or valuation workflows; and cross-repository collateral or inventory integration. Existing historical fictional examples do not authorize further work in those domains. New in-scope funding capabilities, including any multi-currency capability, require their own scoped specifications.

The planning-only [trusted source-adapter conformance specification](TRUSTED_SOURCE_ADAPTER_CONFORMANCE.md)
defines the evidence and fail-closed requirements a future adapter must meet
before it can change an origin or trust claim. It neither adds live ingestion
nor changes this FC-001 boundary. Its [decision matrix](TRUSTED_SOURCE_ADAPTER_DECISION_MATRIX.md)
uses a configurable, interchangeable `Owner 1` review slot rather than a
production authority or implementation assignment.

## Dependencies and ownership

The initial behavior baseline was the SXU implementation in QuantMeridian. The owner accepted this recurring division on 2026-11-22, after the first pinned sync-back and promotion-gate merges:

| Owner | Source responsibility |
|---|---|
| FlowCompass | Portable SXU model and Python service, portable SXU front-end behavior, versioned solve contracts, fictional fixtures, and the port manifest. New model behavior starts here with a scoped specification and independent verification. |
| QuantMeridian | Integrated terminal shell and navigation, authentication, terminal storage, provider adapters and feeds, deployment and operational decisions, and terminal-only adaptations and tests. |

FlowCompass may reuse and adapt the shell components and styling needed to
reproduce the SXU experience locally. This SXU-only shell does not transfer
ownership of QuantMeridian's integrated terminal or add unrelated modules.
Shell adaptations remain outside the portable manifest unless a separately
reviewed boundary change includes them.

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
- **FC-AC-006:** The current-state port follow-up has a pinned QuantMeridian comparison revision, an SXU-only frontend, reviewed visual and workflow UAT, and an explicit record of standalone adaptations and remaining gaps. The owner accepted FlowCompass candidate `8bd6002280e09d56ae8378447d4adfbfa17ea36a` against QuantMeridian `d19e30c10dca28f951b379dd6f3294d24c1cda45` on 2026-11-27 with the limits in the [slice 3 decision](SXU_SLICE3_VERIFICATION.md#owner-decision-and-remaining-integration). This acceptance does not apply automatically to future revisions or production use.
