# Funding decision optimization design

## Contracts and traceability

The user-authorized scope in [spec.md](spec.md) is the approved requirement
source. `sxu-decision-lab/1` wraps an unchanged v1 solve request, optional
`sxu-timing-constraints/1`, dated permission changes, and optional
`sxu-reserve-frontier/1`. A distinct `/v1/decision` worker operation and web
`decision-lab` route avoid changing legacy interpretation.

| Requirements | Design | Tasks |
| --- | --- | --- |
| REQ-TIME, NFR-VERIFY | Independently derive temporal lane exclusions, then reuse the verified lexicographic LP. Timing is a single-period arrival/deadline model with no recycling or cash reuse. | T-1 |
| REQ-ENTITY | Recompute entity ledgers from exact allocations; explicit permission scenario rehashes a separate input. | T-2 |
| REQ-FRONTIER | Shared reserved nominal capacity y_s; recourse x_su,k <= retained_s,k * y_s. Hard demand is full in every scenario; soft coverage >= target * demand. Base soft-priority optima are locked before minimizing reserved-capacity charge plus base funding cost. | T-3 |
| REQ-SOURCE | Strict signed envelope over base64 UTF-8 payload and metadata. Runtime registry supplies public keys and source/audience binding; absent registry fails closed. Conformance-only purpose is explicit. | T-4 |
| NFR-COMPAT, NFR-BOUNDS | Existing contracts untouched; separate bounded worker action; unsupported versions fail closed. | T-5 |
| NFR-UX | Funding decision lab modal with editable JSON, opt-in examples, verified tables and exports. | T-6 |

Timing and permission changes are separate scenarios. Frontier runs against the
original book; it is not silently combined with the timed or permission scenario.
Scenarios must include a base scenario with all retained fractions 1. Reservation
costs are declared annual basis points on reserved nominal capacity, additional
to base drawn funding costs. No probability or expected-cost claim is inferred.

## Constitution check

P4: explicit eligibility/time gates, finite bounded inputs and independent
business checks precede publication. P5: new route/module can be removed without
altering old results; no deployment or external mutation. P6: versioned input
hashes and verification receipts expose rejected/infeasible results. P9: keys
are server-configured public keys; private keys exist only in test memory;
no source URL, credential or real trust anchor is invented.

## Trade-offs

A cumulative multi-period cash-flow model was rejected for this increment:
recycling, rollovers and opening balances need a separate accounting contract.
The timing LP instead admits funding usable by each deadline exactly once.
A frontier built from independently solved scenarios was rejected because it
would not prove that one reservation plan survives every scenario. Shared
reservations with recourse provide that property under the declared losses.
Signing authenticates a configured key binding, not the truth of balances or
legal rights. No real source is authenticated until separately configured.

## Failure Modes & Rollback

Invalid evidence, policy clocks, retained fractions, signatures or versions fail
closed. Infeasible and unverified results withhold numerical recommendations.
All service work remains isolated under the existing deadline. Editing/closing
cancels and clears UI artifacts. New endpoint returns no-store responses and
inherits production-access guards. Rollback removes the new route/UI and modules;
old v1/v2 remain independently usable. No source-side writes are implemented.

## Open Questions

The real funding source, approved trust registry, key rotation/revocation and
operational freshness SLA remain unselected by user choice. Model outputs use
declared clocks and permissions; they do not establish actual availability,
settlement or intercompany authority. Full QuantMeridian promotion is separate.
