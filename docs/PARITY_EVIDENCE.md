# SXU dual-runtime comparison evidence

This records one local comparison on 2026-11-22. The [master handoff](handoff.md)
owns current project status, priorities, and verification summaries.

| Input | Recorded value |
| --- | --- |
| QuantMeridian source | Git commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` |
| FlowCompass UAT candidate | Git commit `40abc1ebc290bc3c87ba1985c696d746918466b5` |
| Fictional fixture | `contracts/sources_uses/fixtures/solver-vectors.json`, Git blob `3a00f663821f3373c307eee0f23c02c4ea76eb13` |
| Command | `npm run test:parity:dual` with the sibling QuantMeridian checkout |
| Local runtime | Python 3.12.14, SciPy 1.18.1 |
| Result | Passed locally: both service source trees produced matching stable responses for all cases below. |

The dual-runtime and fixture commands passed again on the exact FlowCompass
UAT candidate commit above after the keyboard and mobile fixes. See the
[owner review record](UAT_DECISION.md) for the browser UAT scope and decision
status.

The command extracted the QuantMeridian service and optimization core from the
pinned Git commit. It ran those packages and the FlowCompass packages in
separate Python processes, checked each imported package path, and compared
both responses with the pinned fixture. The two processes used the same local
Python environment and installed solver dependencies.

| Case | Observed result |
| --- | --- |
| Haircut | Both optimal and verified; stable result fields matched. |
| Priority | Both optimal and verified; stable result fields matched. |
| Infeasible | Both infeasible and unverified; stable result fields matched. |
| Invalid contract | Both returned HTTP 422 with `REQUEST_CONTRACT_INVALID` only. |
| Failed independent verification | Both returned `unverified` without flows, source or use allocations, or totals. |

Numerical comparisons used absolute tolerance `1e-7` and relative tolerance
`1e-9`. Solver runtime and the installed SciPy version were excluded as
environmental values. The comparison reports a field path if any stable value
differs. The separate `npm run test:parity` fixture check also passed locally.

This result covers the listed fictional cases under shared dependencies. It
does not complete keyboard or mobile UAT, separate dependency-build parity,
owner acceptance, QuantMeridian sync-back, or remote CI. GitHub Actions jobs
were blocked before execution by the account payment or spending-limit state
when this evidence was recorded.
