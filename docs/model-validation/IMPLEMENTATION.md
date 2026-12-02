# Independent validation implementation and traceability

This slice implements the first reviewable milestone from
[DECISIONS.md](DECISIONS.md): a separately coded reference, eight exact cases,
a comparison harness and a discrepancy report. Production model rules remain
frozen at PR #22. It does not qualify scale, change policy/tolerances, introduce
a second solver engine, or combine timing and frontier scenarios.

| Task | Requirement | Acceptance criterion and named tests |
| --- | --- | --- |
| T-MV-1 | MV-DEC-001/002, MV-RULE-001..008 | AC-MV-REFERENCE: dense native-unit reference calculates its own priority optima and constraints; all eight cases run against exact anchors. |
| T-MV-2 | MV-CASE-001..008 | AC-MV-EXACT: synthetic raw JSON fixtures and Fraction-based expectations with written optimality arguments; no production-generated expected results. |
| T-MV-3 | MV-DEC-003, MV-RULE-009 | AC-MV-COMPARE: independently check both solutions' constraints, summaries, priority vector and economics; accept equivalent allocations. Fault injection detects false costs, stages, eligibility and shared reservations. |
| T-MV-4 | MV-DEC-002 | AC-MV-INDEPENDENCE: import allowlist/AST boundary protects the reference/checks/anchors from production packages, dynamic imports and execution. Harness alone may call production. |
| T-MV-5 | MV-DEC-004 | AC-MV-RESIDUALS: preserve the existing context-specific comparison thresholds as provisional reporting policy; expose original-unit absolute/relative errors and limits. Unverified outcomes cannot pass; residuals near a threshold remain subject to numerical-policy review. |
| T-MV-6 | Recorded finding classification | AC-MV-REPORT: versioned JSON/Markdown receipt, case/input/code/dependency identity, explicit failed/inconclusive findings, nonzero exit on failure; no performance/production claim. |

The implementation tests in `validation/tests` name these AC identifiers.
Reference modules consume raw dictionaries, use dense SciPy arrays and direct
`linprog(method="highs")`, and never call production builders, eligibility,
timing or verification helpers. The reference computes original priority
optima before constructing its reservation LP. The output checker evaluates
flows independently of the reference's matrix construction.

The exact-case anchors use rational arithmetic and explicit lower-bound
arguments documented in the case catalog. Solver-engine independence is not
claimed. Native-unit reference construction is deliberately separate from the
product's normalized sparse construction. Negative tests mutate reported
results, not the product rules. Any discovered product/reference discrepancy
is recorded before a fix is considered.


## Acceptance tests

| Criterion | Tests in `validation/tests/test_independent.py` |
| --- | --- |
| AC-MV-REFERENCE / AC-MV-EXACT | `test_ac_mv_reference_exact_compare_residuals` (eight cases), `test_ac_mv_exact_rational_costs`, `test_ac_mv_reference_hard_stress_remains_full_at_zero_soft_target`, `test_ac_mv_reference_timing_blocks_calendar_and_cutoff`, `test_ac_mv_reference_lane_maximum_and_funding_coverage_factor`. |
| AC-MV-COMPARE | `test_ac_mv_compare_rejects_deliberate_fault` (21 mutations), `test_ac_mv_compare_equivalent_split_is_accepted`, `test_ac_mv_compare_rejects_feasible_but_expensive_plan`. |
| AC-MV-INDEPENDENCE | `test_ac_mv_independence_allowlist`, `test_ac_mv_independence_rejects_boundary_regression`, `test_ac_mv_independence_reference_runs_with_product_imports_blocked`. |
| AC-MV-RESIDUALS | Eight-case residual checks and `test_ac_mv_residuals_enforce_per_use_floor_and_original_units`. |
| AC-MV-REPORT | Failure receipt/identity, CLI selection/unknown-ID, CLI nonzero failure, matching-inconclusive failure and nonfinite-rejection tests. |

Execution counts and remaining gaps are in [EVIDENCE.md](EVIDENCE.md). Production
sources and package declarations are checked against the frozen baseline on every
report run. Validation modules, fixtures, proofs, scripts and production Python
files have individual hashes in the JSON receipt. The generated `.data` receipts
are intentionally local output; rerun the command to obtain full inspectable JSON.
