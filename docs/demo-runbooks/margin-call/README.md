# G04 · Margin-call coverage: enough funding, too late

**Status:** numerically and visually checked by the authoring agent; independent
domain review, second-reader reproduction and measured human rehearsal pending.
Active funding documentation; no new model or scenario pack.

> **Fictional SIM.** Currency USD; all amounts are **USD millions** and annual
> source costs **USD millions/year**. Rates are annual basis points. Decision and
> timing as-of: **2026-11-27 09:00 UTC**, separate from the actual capture time in
> [capture.json](evidence/capture.json). Workspace timing tables label USD and
> inherit the input scale; they do not convert millions into individual dollars.
> Origin remains unverified; the declared facility label grants no draw right.

Application baseline: `6086171bccf19c4806b1c736144538791d0dfcae` on
`demo-playbooks`; contracts `1.0.0` and `sxu-intraday/1`, model
`sxu-continuous-lp/1`, fixtures `sxu-demo-packs/1` and `sxu-demo-evidence/1`.
[Baseline/source hashes](../margin-baseline.json) ·
[Independent calculations](../margin_calculations.py) ·
[Unrounded calculations](evidence/results/calculations.json) ·
[Evidence manifest](evidence/manifest.json).

## Main walkthrough · target 5–10 minutes

Audience: treasury, funding and risk analysts familiar with cash flows and basis
points. Read [F00 foundations](../funding-model-foundations/README.md) for the
shared model. A **hard use** must be fully covered for a valid plan; an
**eligible lane** permits one source to fund one use; a **deadline gap** is the
amount not assigned funding that arrives by its deadline. None is evidence of
an actual payment, balance or settlement.

### 1. The desk question

A fictional desk must cover a margin call and a settlement obligation using
cash and a facility. Ask two questions in sequence: can the declared amounts
cover both hard uses, and does the assigned funding arrive before each use is
due? The first question uses the amount LP. The second assesses that exact
verified allocation with a separate schedule. A green allocation alone cannot
answer the second question. This distinction is the point of the chapter.

### 2. Predict the effect of a larger call

Cash capacity is 80 at 15 bps; facility capacity is 60 at 100 bps. Settlement is
40 in every variant and can use cash only. Margin can use either source. Its
demand is 70 in base, 100 in stress and 160 in failure. Both uses are hard;
there is no lower-priority buffer to sacrifice. Everything else stays fixed.
Before running, predict that settlement reserves 40 cash, leaving 40 cheap cash
for margin. Each extra unit of margin then needs facility funding.

![G04-I1: only margin demand changes from 70 to 100; capacities stay fixed.](assets/01-inputs.png)

G04-I1. Actual shipped stress input change, fictional USD millions. Failure
changes the same field to 160; no funding capacity is added.

### 3. Reconcile the amount plans

Base draws 80 cash and 30 facility; stress draws 80 cash and 60 facility. Cash
is exhausted in both, and the facility is exhausted in stress. Settlement's
cash-only lane explains why even base cannot fund all margin from cash. Since
cash is cheaper, shifting another unit from cash to facility would increase
annual cost by `(100−15)/10,000 = 0.0085` per unit of nominal funding. Thus the
shown allocations minimize cost once both hard uses are covered.

| Verified amount measure | Base | Stress | Change |
| --- | ---: | ---: | ---: |
| Margin demand | 70 | 100 | +30 |
| Settlement demand | 40 | 40 | 0 |
| Cash → settlement / cash → margin | 40 / 40 | 40 / 40 | 0 / 0 |
| Facility → margin | 30 | 60 | +30 |
| Amount coverage | 110 | 140 | +30 |
| Hard shortfall | 0 | 0 | 0 |
| Facility idle | 30 | 0 | −30 |
| Annual source cost, USD millions/year | 0.42 | 0.72 | +0.30 |

Check the annual cost by hand: base is `80×15/10,000 + 30×100/10,000 =
0.12 + 0.30 = 0.42`; stress is `0.12 + 0.60 = 0.72`. These are modeled
annualized charges, not one-day cash costs, market quotes or savings.

![G04-R1: verified base and stress amount allocations and their cost difference.](assets/02-comparison.png)

G04-R1. Fresh service results, with matching configuration/request identities.
Both amount solves pass verification. The comparison is valid between these
two feasible books; it makes no timing claim.

### 4. Add the clock before concluding

The fictional timing companion declares instructions at 09:00, cutoff 10:00,
open calendars, cash availability 09:30 and facility availability 11:00.
Time-to-cash is 30 and 120 minutes respectively. Settlement is due 10:00;
margin is due 10:30. Instructions pass cutoff, so the facility is **late**,
not blocked. Cash supplies settlement's full 40 and margin's first 40 on time.
The rest of margin is assigned to the late facility: base misses 30 at the
margin deadline and stress misses 60, despite full eventual amount coverage.

![G04-T1: base timing shows 40 margin timely, 30 late and 30 maximum uncovered.](assets/base-complete.png)

G04-T1. Base fixed-flow timing report, USD millions. All evidence fields are
complete for this synthetic calculation; SIM origin is still unverified.

![G04-F1: checked amount coverage and the temporary deadline deficit in base and stress.](assets/coverage-timeline.png)

G04-F1. Generated from saved checked results, independently reconciled before
plotting. The gap opens at 10:30 and closes at 11:00. This is assigned-flow
accounting, not a cash-recycling engine or a timing-constrained reoptimization.

### 5. Show the boundaries

Failure needs `160+40=200` against total capacity `80+60=140`. The minimum
hard gap is 60; no valid allocation or comparable annual cost exists. A
separate missing-deadline example withholds timely coverage. A mismatched
request identity is rejected and clears the earlier timing report. These are
three distinct outcomes, not three versions of an incomplete funding plan.

![G04-N1: failure has a hard gap of 60 and no allocation.](assets/03-failure.png)

G04-N1. The failure book withholds allocation. Its diagnostic is not a funding
recommendation. Do not compute savings or a cost delta against it.

The supported conclusion is conditional: the declared base and stress books
are amount-feasible, but their assigned facility funding arrives too late for
margin. Before a real desk decision, obtain authenticated balances, facility
rights, cutoffs, calendars, arrival evidence and payment deadlines, and review
the appropriate timing model. This chapter establishes none of those rights.

**Walkthrough timing:** reading/navigation estimate is recorded in the manifest
at 130 words/minute plus two minutes for figures. A measured human rehearsal
remains pending; target duration is not a claim of an observed presentation.

## Supporting theory and complete input ledger

All records have entity `Fictional Demo Co`, currency USD, zero haircut, no
minimum/maximum/lot restrictions, SIM provenance and one-day declared tenor.
Sources' nominal capacities and delivered amounts are therefore equal.
The facility's name is a fictional label, not evidence of commitment.

| Source | Capacity | Annual bps | Allowed uses | Denied/absent lane |
| --- | ---: | ---: | --- | --- |
| CASH | 80 | 15 | MARGIN, SETTLEMENT | None |
| FACILITY | 60 | 100 | MARGIN | SETTLEMENT |

| Use | Base / stress / failure demand | Policy | Tier | Annual shortfall penalty |
| --- | --- | --- | ---: | ---: |
| MARGIN | 70 / 100 / 160 | hard | 1 | 0 |
| SETTLEMENT | 40 / 40 / 40 | hard | 1 | 0 |

Let `x_cs`, `x_cm`, `x_fm` be nominal flows. Require nonnegative flows,
`x_cs+x_cm≤80`, `x_fm≤60`, `x_cs=40`, `x_cm+x_fm=m`. There is no facility
settlement variable. Minimize `(15(x_cs+x_cm)+100x_fm)/10,000` subject to
those hard constraints. The shared service can prioritize soft tiers, but this
book has none, so no soft-stage trade-off is involved. The rate difference
and cash-only settlement requirement uniquely fix these three positive flows
in both feasible books. Tiny floating-point residuals remain in saved JSON;
no claim of bit-for-bit decimal equality is needed.

The timing evaluator verifies the amount plan first, then checks identity,
record coverage, timestamps and evidence. For each use it sums assigned
coverage arriving on or before its deadline, with blocked and unallocated
coverage separate. It does not move flows to an alternative source.
See [amount verifier](../../../src/lib/sourcesUsesSolver.ts),
[timing implementation](../../../src/lib/sourcesUsesIntraday.ts) and
[shipped timing construction](../../../src/lib/sourcesUsesDemoEvidence.ts).
Retrieve those files at the baseline SHA above to inspect this exact version.

### Independent deadline and event arithmetic

| Quantity, USD millions | Base | Stress |
| --- | ---: | ---: |
| Margin timely / late / blocked / unallocated | 40 / 30 / 0 / 0 | 40 / 60 / 0 / 0 |
| Settlement timely / late / blocked / unallocated | 40 / 0 / 0 / 0 | 40 / 0 / 0 / 0 |
| Sum of per-use deadline gaps | 30 | 60 |
| Maximum simultaneous uncovered | 30 | 60 |

The last two rows happen to agree here; they are different metrics generally.
At 09:30 the assigned cash inflow is 80 and uncovered is zero. At 10:00,
settlement consumes 40 and the remaining 40 belongs to margin. At 10:30,
margin demand creates uncovered 30/60. At 11:00, the assigned facility flow
30/60 closes that deficit. Unused facility capacity is excluded from assigned
incoming flows. Spare balances for another use never mask a deadline miss.
The [calculation JSON](evidence/results/calculations.json) supplies all event
rows, draws, idle and costs as the accessible data behind G04-F1.

The independent script uses Decimal arithmetic and timezone-aware dates;
it imports no production LP or timing helper. Comparisons use
`max(1e-10, 1e-9×max(|actual|,|expected|))` in the metric's original units,
stricter in absolute floor than the browser's `1e-8` summary floor. Source
capacity bounds retain relative `1e-9` checks. No production tolerance changes
are made. Failure's hard gap is independently `200−140=60`, attainable by
assigning cash 40 to settlement, 40 to margin, and facility 60 to margin in
a diagnostic relaxation only. Deliberate mutations exercise cost, lanes,
capacity/idle, gap, timing, identity and omitted-companion failures.

## Complete scenario and evidence map

| Case ID | Input / checked result | Changed field or evidence | Observed outcome |
| --- | --- | --- | --- |
| base | [Input](inputs/base.json) / [result](evidence/results/base.json) | Margin 70 | optimal, verified; coverage 110, annual cost 0.42 |
| stress | [Input](inputs/stress.json) / [result](evidence/results/stress.json) | Margin 100 only | optimal, verified; coverage 140, annual cost 0.72 |
| failure | [Input](inputs/failure.json) / [result](evidence/results/failure.json) | Margin 160 only | infeasible; hard gap 60, no allocation |
| base:complete | base `timings.complete` / result `timing.complete` | Full fictional schedule | COMPLETE, timely false, maximum deficit 30 |
| base:missing | base `timings.missing` / result `timing.missing` | Margin deadline null | INCOMPLETE; timely coverage unavailable |
| base:mismatched | base `timings.mismatched` / result `timing.mismatched` | Request hash all zero | rejected; no timing result |
| stress:complete | stress `timings.complete` / result `timing.complete` | Same clocks, larger demand | COMPLETE, timely false, maximum deficit 60 |
| stress:missing | stress `timings.missing` / result `timing.missing` | Margin deadline null | INCOMPLETE; timely coverage unavailable |
| stress:mismatched | stress `timings.mismatched` / result `timing.mismatched` | Request hash all zero | rejected; no timing result |

No timing companion is manufactured for the infeasible failure book. Complete
and missing timing hashes match existing pinned expectations. Mismatch uses the
shipped `stale` constructor option; it means wrong request identity here,
not a wall-clock expiry test. Evidence captured 08:00 on November 27 expires
09:00 on November 28, assessed at the fixed November 27 09:00 as-of.
Current wall-clock freshness or source authenticity is not established.

## Reproduce, reset and recover

From the repository root, install dependencies if absent:

```bash
npm ci
npm run setup:sxu
npm run setup:browser
npm run dev:sxu
```

Open `/sources-uses#workspace`. Confirm SIM is on, choose **Explore fictional
demos → Margin-call coverage → Stress scenario → Run guided comparison**.
Expect G04-R1. Select **Failure scenario**, observe the old comparison clear,
then run again: expect G04-N1. Select **Load base into workspace** to reset
exactly to base; editing a field invalidates the canned evidence match.

In **Intraday funding timeline**, choose **Load fictional margin timing**,
then **Analyze intraday timing**. This obtains a fresh amount solve before
assessing the schedule. Expect G04-T1. Choose **Load incomplete fictional
margin timing** and analyze again: the old report clears and a missing-margin-
deadline message replaces numeric timing coverage. Then load mismatched timing
and analyze: the alert rejects identity and no timing report remains. Reload
the exact shipped complete schedule to recover; do not edit hashes to force
an unrelated book through validation. Repeat with stress using **Load selected
scenario into workspace** from the gallery. Reports retain the fixed SIM clock.

![G04-T2: stress reports 60 late margin coverage and maximum uncovered 60.](assets/stress-complete.png)

G04-T2. Same schedule as base; only the margin amount increased, USD millions.

![G04-N2: base missing margin deadline withholds timely coverage.](assets/base-missing.png)

G04-N2. Missing evidence does not imply a zero gap or a failed amount solve.

![G04-N3: stress missing margin deadline also withholds timely coverage.](assets/stress-missing.png)

G04-N3. All timing event/coverage tables are withheld in this state.

![G04-N4: base mismatched request identity is rejected.](assets/base-mismatched.png)

G04-N4. Alert from the real UI; the prior base timing report was cleared.

![G04-N5: stress mismatched request identity is rejected.](assets/stress-mismatched.png)

G04-N5. Same rejection boundary for stress; no numerical result is retained.

## Evidence commands and review receipt

```bash
npx playwright test --config docs/demo-runbooks/playwright.margin.config.ts
python3 docs/demo-runbooks/margin_calculations.py --write
python3 -m unittest discover -s docs/demo-runbooks -p test_margin.py
python3 docs/demo-runbooks/plot_margin.py
python3 docs/demo-runbooks/verify_margin.py
npm test -- src/lib/sourcesUsesDemoPacks.test.ts src/lib/sourcesUsesDemoEvidence.test.ts src/lib/sourcesUsesIntraday.test.ts
npm run test:e2e -- tests/e2e/sxu-data-slices.spec.ts --grep margin
npm run docs:check
```

The capture defaults to this chapter directory. To retain existing evidence,
set `RUNBOOK_CAPTURE_OUTPUT=.data/demo-runbooks/margin-rerun` before capturing;
compare identities and invariants rather than timestamps/runtimes. Override
`PLAYWRIGHT_BROWSERS_PATH` or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` only when
needed for an installed browser. Matplotlib is an authoring dependency already
available in this environment, not an application dependency. If absent, obtain
it in an authoring environment before regenerating the figure. Full Python
package versions, browser/Node versions, viewport 1440×900, semantic capture
selectors and actual times are recorded in [capture.json](evidence/capture.json).
Every linked image was opened and inspected for clipping, units and warnings.

| Requirement | Evidence and outcome |
| --- | --- |
| DR-01–03: story, inventory, theory | Main walkthrough, nine-case map, exact input JSON and baseline pins |
| DR-04–05: calculations and reproduction | Closed-form amount optimum, independent UTC events and 14 mutation/reconciliation tests |
| DR-06–07: visuals and failure | Real UI positive/infeasible/incomplete/rejected captures; clearing checks passed |
| DR-08–09: interpretation and provenance | G04-F1, accessible tables, checksummed manifest and capture environments |
| DR-AC-01–04, 06–07 | G04 catalogue coverage, independent checks, inspected visuals and explicit boundaries |
| DR-AC-05 and human portion of 06 | Second-reader reproduction and domain review pending; no sign-off inferred |

Authoring-agent numerical and visual review passed on 2026-12-02. Domain
reviewer and second reader remain unassigned. Human 5–10 minute timing,
physical-device and screen-reader review remain unrun; no remote CI, full
Python suite, production build or QuantMeridian integration was repeated for
this documentation-only slice. Actual focused command outcomes are in
[verification.json](evidence/verification.json). No numerical discrepancies
remain in this chapter. Existing React Router future-flag warnings are retained
in the capture receipt; they produced no console errors.

Changes to pinned book fields, model rules, contracts, unit interpretation,
clock/identity logic, timing helper or UI steps invalidate affected evidence.
Reconcile and recapture those paths, refresh the manifest, inspect images and
record a new handoff checkpoint. Preserve prior pilot/refinancing evidence;
this chapter adds no live data, facility right, payment instruction, collateral
workflow, source selection or integration approval.
