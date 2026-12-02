# Independent funding-model validation

This slice checks the existing model against the [recorded rules and decisions](DECISIONS.md).
It adds a separately coded dense reference LP, solver-free rational anchors for
eight tiny cases, original-unit constraint checks and a comparison receipt.
Production model code is unchanged from PR #22. Both formulations use
SciPy/HiGHS: this establishes formulation independence, with a shared solver engine.

From the repository root:

```bash
npm run setup:sxu
npm run test:validation
npm run validate:sxu
```

The validator writes `.data/model-validation/report.json` and `report.md`.
Use `npm run validate:sxu -- --case MV-CASE-006 --output-dir .data/mv-frontier`
to select a case and a different receipt directory. Repeat `--case` to select
several. Unknown case IDs are errors. Any finding, incomplete comparison,
unverified result or broken reference boundary returns a nonzero exit code.
`npm run test:python` also includes the validation tests, so the existing Python
CI entry point discovers them. No extra runtime dependency is introduced.

The JSON receipt contains original requests, SHA-256 input/code fingerprints,
reference and production outputs, exact Fraction anchors, dependency versions,
original-unit residuals and applied thresholds, findings and classifications.
Run time, generated timestamp and solver-selected equivalent flows can vary.
Reproducibility means the same mathematical checks and expectations; compare
input/code identities before comparing two receipts. The service setup allows
version ranges, so use the recorded dependency versions when reproducing an
older result. See the [execution evidence](EVIDENCE.md) for the recorded run.

## What is checked

| Boundary | Evidence |
| --- | --- |
| Base feasibility and optimum | Hard demand, eligibility, source capacities, per-lane maximum, coverage factors, independently solved lexicographic tiers, then drawn funding cost. |
| Intraday | Raw declared clocks, calendar/cutoff and inclusive arrival deadline determine a separate eligible book; original capacities remain shared across uses. |
| Entity permissions | Denied transfers leave idle capacity and gaps; a separately allowed transfer scenario can remove a gap. Entity totals and denied lanes are independently reconciled. |
| Shared reservations | Every scenario uses the same reservation vector with its own retained-capacity limits and adaptive draws; hard uses remain full and each stress soft use meets its floor. |
| Frontier optimum | Reference computes its own original base priority optima, locks them in the frontier, and minimizes additive reservation charges plus base drawn funding cost. |
| Recommendation integrity | Reported flows, totals, stages, entity ledgers and verification flags agree with independent calculations. Different feasible equivalent optimal allocations are accepted. |
| Harness integrity | Deliberate false costs, feasible expensive plans, stages, flows, flags and reservations fail. AST import checks and a standalone reference run prohibit product dependencies. |

The [optimality arguments](PROOFS.md) establish each exact-case expectation
without solver output. The [implementation mapping](IMPLEMENTATION.md) ties
requirements to acceptance criteria and named tests. All data is fictional,
individual USD; annual costs are USD/year and tier objectives are USD-bps.
Timing, permission and frontier comparisons remain separate, as in production.

## Independence and finding treatment

`validation/sxu/reference.py` derives its own dense LP directly from raw fixture
records. `checks.py` recomputes constraints from flows without inspecting those
LP matrices. `exact.py` uses Fraction arithmetic; it never reads either solver's
output. Only `harness.py` calls the public production decision operation. The
import guard is an architectural regression check, not a security sandbox or a
proof of separate authorship. Python, NumPy, SciPy and HiGHS remain shared risks.

A disagreement records the input, both outputs, identity, residual and path.
Self-inconsistent product results are implementation findings; reference-side
violations are reference findings. A different optimum remains unresolved
until investigated. Solver limits or unverified outcomes are inconclusive and
fail the run. Only a fully passing case labels different flows an equivalent
optimum. Input-contract failures remain distinct from mathematical infeasibility.
The full failure receipt retains nonfinite rejected values explicitly as
`invalid_numeric` records rather than emitting invalid JSON.

The checker initially preserves the model's existing context-specific equality
and bound thresholds. The JSON records their formulas and each comparison's
limit, absolute residual and relative residual (null for a zero denominator).
These are provisional reporting thresholds, not a newly approved monetary
error budget. No tolerance is widened to close a finding. Numerical-policy
review and economic-policy concerns MV-POL-001 through MV-POL-004 stay open.

## Coverage gaps

This is a bounded exact-case milestone. It does not qualify larger workloads,
latency, a supported numerical operating envelope, live-source authentication,
joint timing/resilience optimization, a second solver engine, or production use.
The independent checker does not certify reported marginal prices or dual
certificates. The eight-case runner accepts its checked-in valid fixture catalog;
it is not a new general input validator. Existing production contract tests still
own broader invalid-input admission and rejection behavior.
