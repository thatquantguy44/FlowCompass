# Decision lab implementation tasks

| Task | Requirements | Acceptance tests |
| --- | --- | --- |
| T-1 | REQ-TIME, NFR-VERIFY | AC-TIME: cheap late line replaced by timely facility; no timely funding is infeasible; exact deadline, cutoff/calendar, identity and stale evidence cases. |
| T-2 | REQ-ENTITY | AC-ENTITY: ring fence strands A cash while B has a hard gap; explicit policy scenario changes only the declared lane; reject stale/duplicate changes. |
| T-3 | REQ-FRONTIER, NFR-VERIFY | AC-FRONTIER: analytical cost frontier, common reservation/capacity constraints, hard use failure, monotonicity, scaling and tampered recourse rejection. |
| T-4 | REQ-SOURCE | AC-SOURCE: valid ephemeral signature; reject tamper, expiry, wrong audience/source/key/retrieval, unknown fields and absent trust registry. |
| T-5 | NFR-COMPAT, NFR-BOUNDS | AC-API: strict JSON contracts, authenticated bounded worker path, unchanged parity, version rejection and fault-withholding. |
| T-6 | NFR-UX | AC-UI: real service examples, exports, result clearing after edits/failures, keyboard/mobile and SIM isolation. |

Every acceptance criterion is mapped to named tests in the implementation files
and the final validation record in the master handoff. Source conformance is
not evidence of a real authenticated funding provider.
