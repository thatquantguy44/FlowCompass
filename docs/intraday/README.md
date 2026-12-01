# Intraday funding demonstration

This funding-only increment adds a fictional USD-million demo and per-use
deadline attribution to the existing static timing assessment. The solver
remains a continuous funding LP using SciPy's HiGHS backend. Timing attaches
to a freshly verified allocation; it does not change the LP or optimize time.
See [requirements and acceptance mapping](tasks.md).

## Demonstrate the platform

1. Run `npm ci`, `npm run setup:sxu`, then `npm run dev:sxu`.
2. Open `/sources-uses#workspace`, turn SIM on and select **Explore fictional demos**.
3. Choose **Intraday settlement timing**. The guided comparison verifies both
   base and stress amount allocations: 140 coverage against 140 demand, modeled
   annual funding cost 0.78 USD million. The failure variant has a 30 USD-million
   hard gap and no valid allocation.
4. Load the base book into the workspace. In **Intraday funding timeline**,
   click **Load fictional intraday settlement timing**, then **Analyze intraday timing**.
   Cash covers 60 payroll at 10:00 UTC; the line covers 80 settlement at noon.
   Both arrive before their deadlines.
5. Load the stress book and repeat. The line arrives at 13:00 UTC. Amount
   coverage is still 140, but settlement has 80 late funding and a deadline
   miss. Payroll remains timely. The timeline reaches an 80 maximum deficit
   before the line arrives; end-of-day balance alone hides the miss.
6. Load incomplete timing: coverage and per-use metrics are withheld. Load
   mismatched timing: the snapshot is rejected. Changing JSON clears the
   prior report and disables export until another successful analysis.
7. Export the intraday JSON to inspect the request, verified allocation,
   plan identity, timing identity, events and per-use deadline breakdown.

Schedules use explicit 2026-11-27 UTC instants. They are supplied SIM claims,
not settlement evidence. Complete, missing and mismatched companions are
available only for exact unchanged base/stress books; the failure book has no
companion. Editing the book removes canned evidence eligibility. Existing
books and expectation entries retain their identities.

## Deadline accounting

For each positive use, assigned coverage splits into timely arrival (including
exactly at the deadline), late arrival, and blocked coverage (closed calendar
or instruction after cutoff). Demand without an allocation is unallocated.
The deadline gap is demand minus timely coverage, floored at zero. Within the
verified allocation's tolerances it equals late + blocked + unallocated.
A miss uses the existing per-use relative tolerance, so a large unrelated use
cannot hide a small gap. No cash is reassigned across uses or entities.
The sum of individual deadline gaps is distinct from maximum simultaneous
uncovered demand on the timeline. Incomplete evidence yields no per-use
metrics; source origin remains unauthenticated.

## Optimization framework

The HiGHS adapter batches signed sparse inequality extraction rather than
constructing one CSR matrix per bound. Equality, upper, lower and free-row
handling and original RHS marginal semantics are retained. Analytical
regressions check minimization, maximization, infeasibility and marginal
perturbations; existing service and parity fixtures remain the compatibility
gate. The backend's `version` field continues to identify SciPy, not a
separately queried HiGHS library version.

Run measured, deterministic funding-service workloads:

```bash
npm run benchmark:sxu -- --sizes 8 32 50 --repeats 3 --output .data/funding-benchmark.json
```

The benchmark checks every result against an independent cheapest-capacity
cost calculation and full hard-use coverage. Receipts include source revision,
working-tree status, Python/NumPy/SciPy versions, platform, configuration hashes,
LP dimensions/nonzeros and warmed wall-time samples. Scaled and permuted
regressions cover amount factors 1e-6, 1 and 1e6. Inputs are fictional,
formula-based and contain no random state. The workload uses complete lane
eligibility; it does not represent every graph or priority regime. Existing
priority, numerical-range and v2 service tests provide complementary coverage.
The [local benchmark record](BENCHMARK.md) captures the measured working-tree results.
Measurements include model construction and verification, exclude HTTP and
browser latency, and establish no production latency or capacity promise.

## Validation and integration

Run `npm test`, `npm run test:python`, `npm run test:parity`, `npm run typecheck`,
`npm run build`, `npm run docs:check` and `npm run test:handoff`.
The real-service browser cases are `sxu-intraday-demo.spec.ts`,
`sxu-demo-gallery.spec.ts` and `sxu-data-slices.spec.ts` under `tests/e2e`.
Recorded local results are in the [master handoff](../handoff.md).

This branch does not promote changes into QuantMeridian. A later exact-revision
promotion must include the new deadline result fields, demo helper, catalog,
expectations, fixtures and tests in its dependency review, alongside the shared
solver adapter change. No trusted provider, payment action, collateral or
inventory functionality is added.
