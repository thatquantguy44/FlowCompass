# G06 · Payment-day triage: protect hard uses, then compare deadlines

**Status:** numerically and visually checked by the authoring agent on
2026-12-02. Independent domain review, second-reader reproduction and a measured
human rehearsal remain pending. This chapter documents the shipped funding pack.

> **Fictional SIM.** Currency USD; amounts **USD millions**; annual funding
> costs **USD millions/year**; rates annual basis points. Decision/timing as-of
> **2026-11-27 09:00 UTC**. Actual execution/capture dates are separate in
> [capture.json](evidence/capture.json). Timing tables' generic USD labels retain
> the input book's million scale. Origin is unverified. The facility name does
> not establish a committed draw right, availability or payment authority.

Application baseline: `73d61d7b899cb9f60ea1ecff8dbbba4bea2194c2`.
Model `sxu-continuous-lp/1`; contracts `1.0.0` and `sxu-intraday/1`;
fixtures `sxu-demo-packs/1` and `sxu-demo-evidence/1`.
[Baseline/source pins](../payment-baseline.json) ·
[Independent script](../payment_calculations.py) ·
[Unrounded calculations](evidence/results/calculations.json) ·
[Manifest](evidence/manifest.json).

## Main walkthrough · target 5–10 minutes

Audience: treasury, funding and risk analysts familiar with flows and basis
points. [F00 foundations](../funding-model-foundations/README.md) explains the
shared model. A **hard use** must be fully funded for a valid allocation;
a **soft use** permits shortfall; a **priority tier** determines which soft
shortfall is minimized first. A **deadline gap** includes late assigned funding
and demand without any allocation. None of these metrics confirms settlement.

### 1. State the desk question

The fictional desk has payroll, tax, margin, settlement and supplier obligations
on the same day. Payroll, tax and margin are hard. Settlement is tier-2 soft;
supplier is tier-3 soft. Ask what remains covered after a facility squeeze,
then ask when the assigned funding arrives. The model's declared policies
explain the result; they are not a recommendation about legal payment priority.
A separate timing assessment can expose a missed deadline even when a hard
obligation has full amount coverage.

### 2. Predict the squeeze

Cash capacity is 95 at 10 bps. The facility is 100 at 90 bps in base and falls
to 35 in stress. Demand remains 175: payroll 60, tax 35, margin 25, settlement
25 and supplier 30. Only cash can fund payroll and tax, so they consume all
95 cash. Margin must draw 25 facility. Predict that stress leaves only 10
facility for the soft uses, and that settlement receives it before supplier.

![G06-I1: facility capacity falls from 100 to 35; all demands stay fixed.](assets/01-inputs.png)

G06-I1. Actual shipped stress input change, fictional USD millions. Failure is
a separate reduction to cash 70 and facility 30.

### 3. Reconcile priority before price

| Verified amount measure, USD millions unless stated | Base | Stress |
| --- | ---: | ---: |
| Payroll / tax / margin coverage | 60 / 35 / 25 | 60 / 35 / 25 |
| Settlement coverage / shortfall | 25 / 0 | 10 / 15 |
| Supplier coverage / shortfall | 30 / 0 | 0 / 30 |
| Total coverage / hard shortfall | 175 / 0 | 130 / 0 |
| Cash draw / facility draw / facility idle | 95 / 80 / 20 | 95 / 35 / 0 |
| Annual funding cost, USD millions/year | 0.815 | 0.410 |

Base needs `25+25+30=80` facility after cash serves payroll and tax. Stress
uses 25 for margin and its remaining 10 for tier-2 settlement. Serving supplier
instead would worsen tier 2 and is therefore excluded before the final cost
stage. The independent calculation confirms both tier outcomes and every use's
coverage, rather than inferring correct priority from total coverage alone.

Annual cost is `95×10/10,000 + 80×90/10,000 = 0.095+0.720=0.815` in base
and `0.095+0.315=0.410` in stress. The lower stress charge accompanies 45
unfunded soft demand; it is not savings at equal service. These are annualized
model costs, not one-day cash expenses or executable quotes.

![G06-R1: hard coverage is preserved while settlement and supplier coverage fall.](assets/02-comparison.png)

G06-R1. Fresh verified base/stress comparison. The displayed objective includes
reported shortfall penalties; it must not be read as permission to trade hard
coverage or tier-2 service for cheaper tier-3 service.

### 4. Add the clock

The supplied schedule instructs at 09:00, cutoff 10:00, with open calendars.
Cash arrives 09:10; facility arrives 11:15. Payroll is due 10:00, tax 10:30,
margin 10:45, settlement 12:00 and supplier 13:00. Thus payroll and tax are
covered on time. Margin's assigned 25 facility is late in both books. Facility
arrives before the soft-use deadlines, so their stress gaps are unallocated,
not late. Timing assesses these flows; it does not rearrange the allocation.

![G06-T1: stress separates late margin from unallocated settlement and supplier demand.](assets/stress-complete.png)

G06-T1. Stress timing, fictional USD millions. Margin's gap 25 closes at 11:15;
settlement's 15 opens at noon, followed by supplier's 30 at 13:00. Summed
deadline gaps are `25+15+30=70`, but maximum simultaneous uncovered is 45.
They answer different questions and must not be substituted for one another.

![G06-F1: checked priority coverage and the components of stress deadline gaps.](assets/priority-deadlines.png)

G06-F1. Figure from independently reconciled saved data. The right panel sums
per-use deadline gaps; its annotation separately names the peak simultaneous gap.

### 5. Show the failure and control states

Failure's cash 70 cannot cover payroll plus tax 95, leaving a 25 hard gap.
Facility can cover margin 25 but cannot repair the cash-only shortage. A
diagnostic is not a partial payment plan; allocation and cost are withheld.
The separate missing-deadline example withholds timing coverage. Mismatched
request identity is rejected, and the previous report clears.

![G06-N1: failure withholds allocation and reports a 25 hard gap.](assets/03-failure.png)

G06-N1. The simple aggregate hard-demand gap is only `120−100=20`.
Eligibility raises the minimum diagnostic gap to 25. No savings or annual-cost
comparison is meaningful against this infeasible book.

The supported conclusion is conditional: the squeeze preserves modeled hard
amount coverage by displacing soft uses in the declared order, yet margin
still misses its supplied deadline. A real decision requires authenticated
balances, facility rights, payment authority and verified availability/deadline
evidence. This walkthrough supplies none of those operational approvals.

**Timing:** the manifest records an estimate at 130 words/minute plus two
minutes for figures/navigation. Human presentation timing remains unmeasured.

## Supporting theory and full input ledger

All records are fictional USD in `Fictional Demo Co`, with zero haircut and no
minimum, maximum or lot restrictions. Source tenor is one day. Eligibility is
explicit and unchanged across all variants; an absent lane is ineligible.

| Source | Base / stress / failure capacity | Annual bps | Eligible uses |
| --- | --- | ---: | --- |
| CASH | 95 / 95 / 70 | 10 | All five |
| FACILITY | 100 / 35 / 30 | 90 | MARGIN, SETTLEMENT, SUPPLIER |

| Use | Demand | Policy / tier | Shortfall penalty bps | Deadline UTC November 27 |
| --- | ---: | --- | ---: | --- |
| PAYROLL | 60 | hard / 1 | 0 | 10:00 |
| TAX | 35 | hard / 1 | 0 | 10:30 |
| MARGIN | 25 | hard / 1 | 0 | 10:45 |
| SETTLEMENT | 25 | soft / 2 | 700 | 12:00 |
| SUPPLIER | 30 | soft / 3 | 400 | 13:00 |

For permitted lane `(s,u)`, let `x_su≥0` be nominal draw. Sum draws by source
must not exceed its capacity. Coverage equals nominal draw here because every
haircut is zero. Hard coverage equals demand. Soft coverage plus nonnegative
shortfall equals demand. There are no facility-payroll or facility-tax lanes.
First minimize weighted settlement shortfall within tier 2, lock that optimum,
then minimize tier-3 supplier shortfall and lock it, then minimize source cost.
Priorities are lexicographic, not a single weighted cost-versus-shortfall choice.

The cash-only obligations force 95 cash in either feasible book. Base's facility
can serve all remaining 80. Stress's facility has 35: hard margin takes 25,
settlement takes `min(25,35−25)=10`, supplier takes zero. These constraints
fix the positive flows for these inputs. The checker still accepts a reported
zero flow and preserves floating-point output rather than rounding it into a
different saved plan. No general uniqueness claim is made for other books.

### Penalty and stage reconciliation

Stress tier-2 weighted shortfall is `15×700=10,500` in weighted
USD-million-bps units; tier 3 is `30×400=12,000`. Reporting divides those
terms by 10,000: annual penalty `1.05+1.20=2.25`. Funding cost `0.410`
plus penalty `2.25` gives the displayed objective `2.660`, versus `0.815`
in base, a rise of `1.845`. This reported decomposition does not replace
the stage locks. The 700/400 penalties are fictional inputs, not actual
penalties or an economic loss forecast. No conditional dual interpretation
is needed for this chapter.

Failure has hard demand 120 and total capacity 100. The independent lower
bounds are `max(0,95−70,120−100)=25`. The diagnostic minimum is attainable:
assign cash 70 among payroll/tax and facility 25 to margin; hard shortfall
is 25 and facility 5 remains unusable for the cash-only obligations. This
argument proves the minimum gap, not a valid allocation or a unique diagnostic
split between payroll and tax. The production response contains no plan.

### Deadline/event reconciliation and accessible figure data

| Use | Base timely / late / unallocated | Stress timely / late / unallocated |
| --- | --- | --- |
| PAYROLL | 60 / 0 / 0 | 60 / 0 / 0 |
| TAX | 35 / 0 / 0 | 35 / 0 / 0 |
| MARGIN | 0 / 25 / 0 | 0 / 25 / 0 |
| SETTLEMENT | 25 / 0 / 0 | 10 / 0 / 15 |
| SUPPLIER | 30 / 0 / 0 | 0 / 0 / 30 |

Amounts are USD millions. Blocked coverage is zero throughout: instructions
precede cutoff and calendars are open. Cash time-to-cash is 10 minutes;
facility is 135 minutes. The facility's 11:15 arrival is late for margin,
not blocked by the 10:00 instruction cutoff. Completeness of this declared
schedule is separate from authentication of its origin.

| Event UTC | Base uncovered / net balance | Stress uncovered / net balance |
| --- | --- | --- |
| 09:10 cash arrives | 0 / 95 | 0 / 95 |
| 10:00 payroll due | 0 / 35 | 0 / 35 |
| 10:30 tax due | 0 / 0 | 0 / 0 |
| 10:45 margin due | 25 / −25 | 25 / −25 |
| 11:15 assigned facility funding arrives | 0 / 55 | 0 / 10 |
| 12:00 settlement due | 0 / 30 | 15 / −15 |
| 13:00 supplier due | 0 / 0 | 45 / −45 |

Only assigned facility draws (80/35) enter the events; base idle capacity 20
is not spendable incoming in this accounting. Uncovered is calculated per use,
so another use's spare assigned balance cannot mask a miss. This is fixed-flow
assessment, not cash recycling, payment routing or timing optimization.
All rows, source draws, covered uses, penalties and deadline decompositions are
in [calculations.json](evidence/results/calculations.json), the accessible
numeric data for G06-F1.

[Independent arithmetic](../payment_calculations.py) uses Decimal and UTC dates
without production imports. It independently establishes the stage optima,
funding cost and failure bound, then reconstructs timing from saved raw flows.
Each comparison uses `max(1e-10,1e-9×max(|actual|,|expected|))` in the metric's
original units; source capacity uses relative `1e-9` bounds. The summary floor
is stricter than the browser verifier's `1e-8`; no production tolerance changes.
Raw responses retain small residuals such as settlement coverage
`10.000000000000002`. Nineteen focused tests cover analytical anchors, tier
violations, hard-use loss, eligibility, costs/stages, failure withholding,
timing decomposition, missing/mismatched evidence and evidence tampering.

## Complete case and evidence map

| Case | Input / response | Change or evidence | Observed outcome |
| --- | --- | --- | --- |
| base | [Input](inputs/base.json) / [response](evidence/results/base.json) | Cash 95, facility 100 | optimal, verified; coverage 175, annual cost 0.815 |
| stress | [Input](inputs/stress.json) / [response](evidence/results/stress.json) | Facility 35 only | optimal, verified; coverage 130, soft gap 45, annual cost 0.410 |
| failure | [Input](inputs/failure.json) / [response](evidence/results/failure.json) | Cash 70, facility 30 | infeasible, hard gap 25, no allocation |
| base:complete | base `timings.complete` / response `timing.complete` | Full fictional timing | COMPLETE; timely false; peak 25 |
| base:missing | base `timings.missing` / response `timing.missing` | Margin deadline null | INCOMPLETE; timely coverage unavailable |
| base:mismatched | base `timings.mismatched` / response `timing.mismatched` | Zero request hash | rejected; no result |
| stress:complete | stress `timings.complete` / response `timing.complete` | Same clocks, squeezed facility | COMPLETE; timely false; peak 45 |
| stress:missing | stress `timings.missing` / response `timing.missing` | Margin deadline null | INCOMPLETE; timely coverage unavailable |
| stress:mismatched | stress `timings.mismatched` / response `timing.mismatched` | Zero request hash | rejected; no result |

There is no timing companion for the infeasible failure book. Full and missing
hashes match existing pinned expectations. The shipped constructor names the
mismatched option `stale`; this case tests identity mismatch, not wall-clock
expiry. Evidence captured November 27 08:00 expires November 28 09:00 and is
assessed at fixed November 27 09:00. Current-date freshness is not asserted.

The [shipped books](../../../src/lib/sourcesUsesDemoPacks.ts),
[timing constructors](../../../src/lib/sourcesUsesDemoEvidence.ts),
[amount verifier](../../../src/lib/sourcesUsesSolver.ts) and
[timing evaluator](../../../src/lib/sourcesUsesIntraday.ts) explain the recorded
behavior. Use the full application SHA above for this exact historical version.

## Reproduce, export, reset and recover

Install absent dependencies and start the application from the repository root:

```bash
npm ci
npm run setup:sxu
npm run setup:browser
npm run dev:sxu
```

Open `/sources-uses#workspace`, enable SIM, then **Explore fictional demos →
Payment-day triage → Stress scenario → Run guided comparison**. Expect G06-R1.
**Export comparison JSON** preserves the current comparison. Switch to
**Failure scenario**: the previous comparison clears. Run again and expect
G06-N1; no allocation or cost is available for this book.

Choose **Load base into workspace** to restore the exact base. In **Intraday
funding timeline**, choose **Load fictional payment-day triage timing** then
**Analyze intraday timing**. A fresh verified solve precedes timing evaluation.
Expect G06-T2 below. **Export intraday JSON** downloads the request, solve,
schedule and timing result. Keep a downloaded result as historical evidence;
reload inputs and run afresh when repeating the procedure.

![G06-T2: base has full amount coverage but margin's 25 arrives late.](assets/base-complete.png)

G06-T2. Base deadline table and events. All soft uses arrive on time; the
maximum uncovered is the temporary margin gap 25.

Load incomplete timing and analyze: the earlier report clears and a missing
margin deadline replaces numeric coverage. Load mismatched timing and analyze:
the identity alert appears, with no timing report. Reload exact complete timing
to recover. Repeat via **Load selected scenario into workspace** for stress.
Editing the book invalidates canned evidence matching; do not repair unrelated
hashes to force a schedule through. Changing SIM or inputs clears old reports.

![G06-N2: base missing deadline withholds timing coverage.](assets/base-missing.png)

G06-N2. A missing deadline means unavailable timing, not zero gap.

![G06-N3: stress missing deadline withholds timing coverage.](assets/stress-missing.png)

G06-N3. Amount feasibility remains a separate question; timing event tables
are absent while evidence is incomplete.

![G06-N4: base request mismatch is rejected.](assets/base-mismatched.png)

G06-N4. Real UI alert after report clearing, no numeric timing output.

![G06-N5: stress request mismatch is rejected.](assets/stress-mismatched.png)

G06-N5. Same identity boundary for the stress book; no prior report survives.

## Evidence commands, review and maintenance

```bash
npx playwright test --config docs/demo-runbooks/playwright.payment.config.ts
python3 docs/demo-runbooks/payment_calculations.py --write
python3 -m unittest discover -s docs/demo-runbooks -p test_payment.py
python3 docs/demo-runbooks/plot_payment.py
python3 docs/demo-runbooks/verify_payment.py
npm test -- src/lib/sourcesUsesDemoPacks.test.ts src/lib/sourcesUsesDemoEvidence.test.ts src/lib/sourcesUsesIntraday.test.ts
npm run test:e2e -- tests/e2e/sxu-data-slices.spec.ts tests/e2e/sxu-demo-gallery.spec.ts --grep 'payment-day|Payment-day'
npm run docs:check
```

Capture defaults to this chapter directory. To preserve old evidence, set
`RUNBOOK_CAPTURE_OUTPUT=.data/demo-runbooks/payment-rerun` and compare pinned
identities/invariants before replacing artifacts. Browser cache or executable
overrides can point to an installed compatible Chromium; actual versions,
route, semantic selectors, viewport 1440×900 and capture times are recorded in
[capture.json](evidence/capture.json). Matplotlib is an installed authoring
dependency, not an application dependency. Python service package versions are
recorded; there is no Python lockfile. All nine UI images and the plot were
opened and inspected for legibility, values, warnings and clipping.

| Requirement | Evidence / review outcome |
| --- | --- |
| DR-01–03 | Main narrative, nine-case inventory, input ledgers and priority equations |
| DR-04–05 | Independent calculations, exact responses, reproduction/reset/export procedure |
| DR-06–07 | Nine real screenshots, G06-F1, separate infeasible/incomplete/rejected states |
| DR-08–09 | Source/environment identities, manifest, catalogue and invalidation rules |
| DR-AC-01–04, 06–07 | G06 coverage, checked arithmetic and inspected assets; scope explicit |
| DR-AC-05 / independent human review | Pending second-reader reproduction, domain feedback and measured rehearsal |

Exact command outcomes and limits are in [verification.json](evidence/verification.json).
No unresolved numerical discrepancy remains. Domain reviewer and second
reader are unassigned. A reading estimate is not measured rehearsal or
approval. Physical-device and screen-reader testing, full Python suite,
production build/typecheck, hosted CI and QuantMeridian integration were not
rerun for this documentation slice. Existing React Router future-flag warnings
remain in the capture receipt; no console errors were observed.

Changes to pinned fixtures, priorities, eligibility, model, units, contracts,
clocks/identity logic or UI procedure invalidate affected evidence. Recompute,
recapture, inspect and update the checksummed manifest and dated handoff.
Earlier chapters' evidence remains intact. No live source, payment authority,
facility right, source authentication, new model capability or deployment is
introduced by this runbook or by its PR.
