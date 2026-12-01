# Intraday demonstration and optimization framework

User request: create a branch implementing the intraday demonstration and
strengthening the optimization framework. This is a funding-only increment.

## Requirements and design

- REQ-001: Append a fictional intraday gallery pack with timely, late-but-amount-feasible,
  and hard-gap books. Pin request identities and actual service outcomes.
- REQ-002: Bind opt-in complete/missing/mismatched schedules to unchanged SIM books.
  Require a fresh verified solve; edits and SIM-off must invalidate results.
- REQ-003: Explain each positive obligation's timely, late, blocked, and unallocated
  coverage, deadline gap and deadline miss. Keep allocations assigned to their use;
  do not pool cash or introduce time-constrained optimization.
- NFR-001: Preserve v1/v2 solve behavior, row-bound signs and dual semantics while
  batching sparse inequality conversion in the HiGHS adapter.
- NFR-002: Provide reproducible measured workloads, numerical stress checks and
  independent analytical cost expectations. Timing measurements have no release SLO.

## Tasks and acceptance coverage

| Task | Requirement | Acceptance criterion and test |
| --- | --- | --- |
| T-001 | REQ-001 | AC-001: gallery compares all three pinned outcomes (`sxu-demo-gallery.spec.ts`, intraday pack case). |
| T-002 | REQ-002 | AC-002: schedule matching, missing/mismatched withholding and edited-book rejection (`sourcesUsesIntradayDemo.test.ts` and `sxu-intraday-demo.spec.ts`). |
| T-003 | REQ-003 | AC-003: late, blocked, unallocated, exact-deadline and per-use reconciliation (`sourcesUsesIntraday.test.ts`, `sourcesUsesIntradayDemo.test.ts`). |
| T-004 | NFR-001 | AC-004: ranged/equality/free rows, minimization/maximization, marginal perturbations and infeasibility (`test_solver_backend.py`, existing parity and service suite). |
| T-005 | NFR-002 | AC-005: scaled/permuted funding workloads reconcile to analytical cost (`test_funding_benchmark.py`); `benchmark:sxu` records dimensions, hashes, dependency versions and measured samples. |

## Reproducibility Notes

Demo schedules use 2026-11-27 UTC and fictional USD millions. New pack IDs are
append-only; existing expectations stay unchanged. Benchmark generation is
formula-based with no random state. It exercises the Python funding service,
including verification, without network, browser or provider latency. The
solver engine remains SciPy's bundled HiGHS. Dependency versions are recorded
in each benchmark receipt; repository dependency ranges remain unchanged.

## Self-Review

A static timing report cannot establish availability or settlement and does
not optimize time buckets. Maximum simultaneous deficit differs from the sum
of per-use deadline gaps. Benchmarks use complete eligibility and a known
aggregate cost oracle, not a representative real funding portfolio. Equivalent
optimal allocations may differ; comparisons use totals and verification.
QuantMeridian promotion requires a separate manifest/dependency review.

## Needs Tests

Run unit, service, fixture parity, build, documentation, handoff and focused
real-service Chromium checks. QuantMeridian dual-runtime integration, production
sources and physical-device UAT remain outside this branch's local validation.
