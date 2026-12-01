# Funding integration and showcase acceptance mapping

User authorization: extend the existing intraday/framework branch with one
funding-data contract example and a short connected platform showcase, then commit.

| Task | Requirement | Acceptance and evidence |
| --- | --- | --- |
| T-FD-001 | REQ-FD-001: explicit units, stable IDs, clocks and eligibility | AC-FD-001 maps native units, IDs and SIM evidence (`sourcesUsesFundingAdapter.test.ts`). |
| T-FD-002 | NFR-FD-001: deterministic replay and receipts | AC-FD-002 reordering yields identical normalization/receipt; AC-FD-004 exact decimal reconciliation (`sourcesUsesFundingAdapter.test.ts`). |
| T-FD-003 | REQ-FD-002: visible fail-closed rejection | AC-FD-003 rejects malformed, ambiguous, stale/future, duplicate, missing-permission and mismatched-control cases; no normalized data or solver calls (`sourcesUsesFundingAdapter.test.ts`, `sxu-platform-showcase.spec.ts`). |
| T-FD-004 | REQ-FD-003: source packet → verified recommendation | AC-FD-005 pins the mapped request and checked result (`sourcesUsesFundingAdapter.test.ts`, `test_funding_adapter_vectors.py`). |
| T-SC-001 | REQ-SC-001: connected funding narrative | AC-SC-001 rejects bad inputs before service calls; AC-SC-002 runs the seven-step real-service sequence, exports native-unit replay and requires a fresh workspace solve (`sxu-platform-showcase.spec.ts`). |
| T-SC-002 | NFR-SC-001: no stale success or SIM bypass | AC-SC-003 clears completion/exports on failed rerun; AC-SC-004 checks mobile layout, keyboard focus restoration and SIM-off entry (`sxu-platform-showcase.spec.ts`). |

The shared Definition of Done for this increment is: requirements are mapped to
checks, fictional inputs and limits are explicit, existing solve contracts are
unchanged, local validation is recorded truthfully, and the handoff is refreshed
from staged content before commit. The user authorized a reversible branch
implementation; deployment and QuantMeridian integration are separate work.
