# Independent model validation execution evidence

Result: **PASS**. 8/8 cases passed; 0 findings.

Generated: 2026-12-02T01:57:55.659795+00:00
Revision: `8db00874eeb4e867e3c1abf3e02dc35b0319e5a6`; branch `feat/independent-model-validation`; working tree dirty: `True`.
Frozen production baseline: `1ffa69d6c45b5524afe63336b35b96d7762a1219`; unchanged: `True`.
Validation fingerprint: `ebefe66434adb024e988074b7121ecc7a043f4500fcf869d5012e819c859398f`.
Production fingerprint: `fe5c03594cb1e4d521646644193ef78e7282ea5e027b2c02c97630a54fe47442`.
Python 3.12.14; SciPy 1.18.1; NumPy 2.5.5.

| Case | Result | Findings | Largest absolute residual by unit |
| --- | --- | --- | --- |
| MV-CASE-001 — Timely alternative | PASS | 0 | annual_cost: 0; dimensionless: 0; native_amount: 0 |
| MV-CASE-002 — Exact deadline | PASS | 0 | annual_cost: 0; dimensionless: 0; native_amount: 0 |
| MV-CASE-003 — Hard capacity gap | PASS | 0 | native_amount: 1.77636e-15 |
| MV-CASE-004 — Priority competition | PASS | 0 | annual_cost: 0; dimensionless: 0; native_amount: 0; weighted_native_amount_bps: 0 |
| MV-CASE-005 — Entity ring fence | PASS | 0 | annual_cost: 0; dimensionless: 0; native_amount: 3.55271e-15; weighted_native_amount_bps: 0 |
| MV-CASE-006 — Shared reservation frontier | PASS | 0 | annual_cost: 2.22045e-16; count: 0; dimensionless: 0; native_amount: 0; weighted_native_amount_bps: 0 |
| MV-CASE-007 — Partial retention | PASS | 0 | annual_cost: 2.22045e-16; count: 0; dimensionless: 0; native_amount: 0; weighted_native_amount_bps: 0 |
| MV-CASE-008 — Equivalent optima | PASS | 0 | annual_cost: 0; dimensionless: 0; native_amount: 0 |

## Findings

None in this run.

## Coverage gaps

- Formulation independence only; SciPy/HiGHS remains shared.
- Eight tiny synthetic cases are not a scale qualification or a supported operating envelope.
- Full invalid-input, authentication, marginal/dual-certificate and numerical-boundary validation is outside this comparison suite.
- Economic-policy concerns MV-POL-001..004, workload/latency gates and detailed numerical-policy decisions remain open.

## Validation integrity

Fixed synthetic clocks and inputs; solver-free Fraction anchors with written optimality arguments. JSON contains exact inputs, both outputs, per-file hashes, dependency versions, per-comparison residuals/tolerances and classifications. Equivalent feasible optimal allocations are accepted. Production model rules and tolerances are unchanged. Inspect the JSON alongside this summary; this receipt grants no production or integration approval.

## Reproduction and limits of this record

Command: `npm run validate:sxu` on 2026-12-02. This was a working-tree run
before the implementation commit, as the identity above states. The recorded
validation fingerprint covers the final reference, independent checker, exact
anchors, fixtures, harness, report code, scripts, tests and proof document.
The production fingerprint includes Python sources and package declarations.
Generated receipt SHA-256: `64208ab79fdf1b8ea6c97baf992a46c1a48987dff8c2e387a5d61263244fa92b`.

The full JSON is local ignored output at `.data/model-validation/report.json`;
it contains all original fixtures, both outputs and every comparison. Regenerate
it using the [runner instructions](README.md). Timestamps, solver runtimes and
equivalent allocations may vary; mathematical expectations and source/input
identities are the comparison basis. No failing production/reference cases were
found in this eight-case run. Deliberate fault tests are separate harness tests,
not discovered production defects.

## Local verification

- `npm run test:python`: 335 passed, including 53 independent-validation tests;
  one existing upstream Starlette/httpx deprecation warning.
- `npm run test:validation`: 53 passed in the dedicated validation run.
- `npm run test:parity`: pinned fictional fixture parity passed; the adjacent
  QuantMeridian checkout was unavailable, so dual-runtime integration was skipped.
- `npm run validate:sxu`: eight of eight cases passed, zero findings, production
  sources and package declarations unchanged from the frozen baseline.

Frontend, browser and benchmark runs were not repeated for this validation-only
change. Remote CI was not used as evidence. This record does not certify scale,
production operation, live source authentication or policy suitability.
