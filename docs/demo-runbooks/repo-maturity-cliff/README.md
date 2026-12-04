# G03 · Repo maturity cliff

**Fictional SIM · USD millions · rates in annual basis points · annual costs in USD millions/year.**
Model `sxu-continuous-lp/1`, solve contract `1.0.0`, fixture versions
`sxu-demo-packs/1` and `sxu-demo-evidence/1`. Application baseline:
`5d8312c4228dd4d0d8d9f381cd3a10c0a8030a58`.
Fixed decision/evidence as-of: **2026-11-27 09:00 UTC**. Actual browser capture:
2026-12-02 10:11–10:12 UTC; exact clocks and packages are in the
[manifest](evidence/manifest.json).

Status: numerically and visually checked by the authoring agent; independent
domain review, second-reader reproduction and a measured human rehearsal remain
pending. The owner requested G02/G03 production with pilot acceptance still open.
Prerequisites: [F00 foundations](../funding-model-foundations/README.md) and
[G02 refinancing](../repo-refinancing/README.md). This is existing funding-only
behavior with fictional capacities and dates.

<!-- walkthrough:start -->
## Walkthrough · explain a maturity cliff in 5–10 minutes

### 1. State the business question · one minute

The fictional desk must cover a 70 settlement obligation and 50 payroll.
Both are hard: the model either funds all 120 or withholds an allocation.
The question is whether a large next-day repo concentration can be replaced
by the declared facility if selected repo capacity disappears.

A maturity cliff is a concentration at a date in this supplied ledger.
It does not prove a lender will withdraw funding. Cash costs 10 bp, repo
45 bp and the replacement facility 150 bp annually. All three can fund both
uses; every haircut is zero. The source labels and dates are fictional,
without authenticated balance, facility-right or settlement evidence.

| Gallery book | Cash capacity | Repo capacity | Facility capacity | Expected and observed |
| --- | ---: | ---: | ---: | --- |
| Base | 40 | 90 | 60 | Verified, 120 covered |
| Stress | 40 | 30 | 90 | Verified, 120 covered |
| Failure | 20 | 10 | 50 | Infeasible, hard gap 40 |

Stress changes two capacities: repo falls 60 and the facility rises 30.
That extra facility capacity is explicitly declared; the application has not
obtained a replacement commitment. Rates, demands, eligibility and entity stay
fixed, so the experiment isolates this declared funding mix.

### 2. Show the comparison and work its cost · two minutes

Open **Explore fictional demos**, choose **Repo/refinancing maturity cliff**,
select **Stress scenario: Partial non-roll with declared replacement**, and
run **Run guided comparison**. Inspect the actual input-change table first.

![Real input table shows repo decreasing 90 to 30 and replacement facility increasing 60 to 90.](assets/01-inputs.png)

*G03-F1. Declared USD-million capacities change; the facility rate does not.*

Base draws 40 cash and 80 repo, with no facility draw. Its annual cost is
`40×10/10000 + 80×45/10000 = 0.400`. Stress draws 40 cash, 30 repo and 50
facility, costing `0.040 + 0.135 + 0.750 = 0.925`. Both cover 120. The cost
bridge is `0.400 − 50×45/10000 + 50×150/10000 = 0.925`, a 0.525 increase.

![Actual verified comparison shows unchanged full coverage and annual funding cost increasing by 0.525.](assets/02-comparison.png)

*G03-F2. Original proposed allocations, not current-plan savings. Individual
lane flows can vary because both uses have the same eligible sources.*

| Metric | Base | Stress |
| --- | ---: | ---: |
| Cash / repo / facility drawn | 40 / 80 / 0 | 40 / 30 / 50 |
| Cash / repo / facility idle | 0 / 10 / 60 | 0 / 0 / 40 |
| Settlement / payroll covered | 70 / 50 | 70 / 50 |
| Annual source funding cost | 0.400 | 0.925 |

### 3. Read the maturity ladder, then select a loss · two minutes

Load the stress book into the workspace and load **fictional repo evidence**.
The context dates repo at 2026-11-28, facility at 2026-12-04 and cash at
2026-12-27: one, seven and thirty calendar days from the fixed as-of date.
The ladder distinguishes capacity from proposed borrowing. Stress has 30
repo capacity and draw next day, 90 facility capacity but only 50 drawn at
seven days, and 40 cash capacity and draw at thirty days.

Select **Select fictional 1-day repo non-roll inputs**, then run **Analyze
funding resilience**. Only REPO is selected, at 0% retention. In stress, cash
40 plus facility 90 can still cover 120: the fresh solution draws 40 cash
and 80 facility and costs `0.040 + 1.200 = 1.240`. Its 0.315 cost increase
is against the original stress allocation, not against gallery base.

![Real stress non-roll report verifies 120 coverage using cash and facility, costing 1.240 annually.](assets/stress-complete.png)

*G03-F3. A verified scenario allocation can coexist with unqualified SIM maturity
evidence. This establishes conditional numerical feasibility only.*

Base's smaller facility makes the same repo-loss experiment infeasible:
`120 − 40 − 60 = 20` hard gap. Removing 90 capacity is different from replacing
its original 80 draw. No partial plan or cost is reported for that failure.

![Checked maturity-ladder and retention plot distinguishes original draw from capacity and shows the base 20 gap.](assets/replacement-bridge.png)

*G03-F4. Left: solid draw inside pale capacity columns. Right: surviving
capacity at explicit retention points; accessible values follow below.*

### 4. Demonstrate the horizon gate and conclude · one to two minutes

A seven-day horizon does not automatically remove the facility. With only
REPO selected, facility capacity stays fixed even when its declared maturity
falls within the cutoff. Selecting FACILITY separately at one day leaves it
unchanged; selecting it at seven days with 0% retention removes it. Stress
then has cash 40 plus repo 30: a different 50 hard gap.

This distinction prevents reading the ladder as a forecast of unavoidable
losses. Missing repo maturity produces UNKNOWN capacity and disables its
selection; mismatched evidence is rejected with the old report cleared.
Finally show the gallery failure, a separate 40 gap from 80 total capacity
against 120 demand. Real financing would require authenticated dates, terms,
availability and timing evidence; those conclusions remain unavailable here.
<!-- walkthrough:end -->

## Scenario and evidence map

Exact inputs and all contexts/retention requests:
[base](inputs/base.json), [stress](inputs/stress.json), [failure](inputs/failure.json).
Matching raw checked responses:
[base](evidence/results/base.json), [stress](evidence/results/stress.json),
[failure](evidence/results/failure.json). The
[independent output](evidence/results/calculations.json) reconstructs every
book and companion using Decimal arithmetic and calendar dates.

| Saved case ID | Explicit change versus its original gallery book | Observed result |
| --- | --- | --- |
| `base`, `stress`, `failure` | Gallery capacities above | Pinned optimal / optimal / infeasible |
| `base:complete`, `stress:complete` | Full fictional dates; REPO selected, horizon 1, retention 0 | Base gap 20; stress verified cost 1.240 |
| `base:missing`, `stress:missing` | REPO maturity null; no selected sources | Ladder only; unknown capacity 90 / 30 |
| `base:mismatched`, `stress:mismatched` | Context configuration hash zeroed | Rejected before request, no result |
| `base:retention-50`, `stress:retention-50` | REPO selected, horizon 1, retention 0.5 | Verified cost 0.7675 / 1.0825 |
| `base:retention-100`, `stress:retention-100` | REPO selected, horizon 1, retention 1 | Original verified outcomes |
| `base:horizon-7`, `stress:horizon-7` | REPO selected, horizon 7, retention 0 | Base gap 20; stress cost 1.240; facility unchanged |
| `base:horizon-30`, `stress:horizon-30` | REPO selected, horizon 30, retention 0 | Same results; unselected facility and cash unchanged |
| `base:facility-day-1`, `stress:facility-day-1` | FACILITY only, horizon 1, retention 0 | Facility beyond cutoff; original verified outcomes |
| `base:facility-day-7`, `stress:facility-day-7` | FACILITY only, horizon 7, retention 0 | Base still cost 0.400; stress gap 50 |

There are 21 saved paths. The gallery failure has no canned evidence companion.
The shipped builder's `stale` variant changes the book identity, not the clock;
this chapter calls that path **mismatched** to describe the actual rejection.
Retention and horizon points are runs of existing workspace controls, not new
named demo fixtures.

## Input ledger and model rationale

| Source | Annual rate (bp) | Haircut | Base / stress / failure capacity | Context maturity / bucket |
| --- | ---: | ---: | --- | --- |
| CASH | 10 | 0% | 40 / 40 / 20 | 2026-12-27 / days 8–30 |
| REPO | 45 | 0% | 90 / 30 / 10 | 2026-11-28 / next day |
| FACILITY | 150 | 0% | 60 / 90 / 50 | 2026-12-04 / days 2–7 |

Both uses are hard, tier 1, bid/shortfall-penalty rates zero, entity Fictional
Demo Co and currency USD. All six source-use lanes are explicitly allowed.
Sources have no haircut, minimum, maximum or lot-size bounds. These v1 books
have no lane-cost, FX, transfer-permission or intraday constraints. Source
tenors are 1/1/7 days; context maturity dates are independent declarations,
not inferred from tenor labels. The canned date for CASH is a ledger input,
not a claim that actual cash expires on day 30.

Let `x_su ≥ 0` be nominal draw and `C_s` capacity in USD millions. Require
`sum_u x_su ≤ C_s` and `sum_s x_su = D_u` for every hard use. With zero haircuts,
nominal equals delivered coverage. Feasibility requires total capacity ≥120
because every source can reach both obligations. Minimize annual cost
`sum_s,u x_su × rate_s /10000` after hard feasibility. There are no soft uses
or priority-lock stages in these particular books; the reported objective
therefore equals annual source cost. This is not the reservation-frontier or
timing-optimization model.

The independent closed form takes cheapest available cash, then repo, then
facility. It checks every saved flow's lane, source total, delivered coverage,
idle capacity and cost. The failure calculation is `120 − 20 − 10 − 50 = 40`.
A hard-gap diagnostic is not an executable partial plan, and individual gap
placement between payroll and settlement need not be unique.

For retention `r` and horizon `H`, a **selected** source whose supplied maturity
is on/before `as_of_date + H` has capacity `r × C_s`; other capacities remain
unchanged. The response contains a fresh solve, not a haircut applied to the
previous allocation. Dates follow the as-of offset; the examples use UTC.
Inclusive cutoffs are Nov 28, Dec 4 and Dec 27 for 1/7/30 days. There is no
business-day calendar, repayment cash-flow recursion or promise of timely
funding. With no sources selected, the result is a ladder with no scenario.

Accessible original ladder data for G03-F4, capacity / proposed draw in USD millions:

| Bucket | Source | Base | Stress |
| --- | --- | --- | --- |
| NEXT_DAY | REPO | 90 / 80 | 30 / 30 |
| DAYS_2_7 | FACILITY | 60 / 0 | 90 / 50 |
| DAYS_8_30 | CASH | 40 / 40 | 40 / 40 |
| UNKNOWN | None in complete context | 0 / 0 | 0 / 0 |

Current-plan draw is unavailable in every bucket because no baseline plan was
supplied. Maturity capacity is a limit, not outstanding borrowing. All metadata
can be populated while qualification remains INCOMPLETE because origin is SIM.

Accessible retention data for G03-F4; amounts USD millions, costs USD millions/year:

| Book | Retained REPO | Cash / repo / facility capacity after | Total | Hard gap | Verified source draws | Verified annual cost |
| --- | ---: | --- | ---: | ---: | --- | ---: |
| Base | 100% | 40 / 90 / 60 | 190 | 0 | 40 / 80 / 0 | 0.400 |
| Base | 50% | 40 / 45 / 60 | 145 | 0 | 40 / 45 / 35 | 0.7675 |
| Base | 0% | 40 / 0 / 60 | 100 | 20 | Unavailable | Unavailable |
| Stress | 100% | 40 / 30 / 90 | 160 | 0 | 40 / 30 / 50 | 0.925 |
| Stress | 50% | 40 / 15 / 90 | 145 | 0 | 40 / 15 / 65 | 1.0825 |
| Stress | 0% | 40 / 0 / 90 | 130 | 0 | 40 / 0 / 80 | 1.240 |

For base, the continuous repo-retention threshold is `(120−40−60)/90 = 2/9`;
stress survives even 0%. These are conditional capacity statements, not
probabilities. Analytical thresholds are derived, not additional UI captures.
Base at 50% costs `40×10/10000 + 45×45/10000 + 35×150/10000 = 0.7675`;
stress at 50% costs `0.040 + 0.0675 + 0.975 = 1.0825`.

The source totals follow strictly ordered rates. The exact mapping of those
draws to payroll versus settlement can vary at the same optimum. Both original
and scenario solutions must independently verify before any allocation/cost
delta is interpreted; never substitute a diagnostic into the comparison.

## Reproduce and recover

1. From the root use `npm ci` and, if needed, `npm run setup:sxu`. Run
   `npm run dev:sxu`; open its local `/sources-uses#workspace` URL with SIM ON.
2. Select the gallery pack and stress as above. Run the comparison and wait
   for **Verified LP allocation** in both cards. **Export comparison JSON**
   retains its exact results. Loading a scenario creates a separate browser-local
   SIM copy; it does not overwrite saved books.
3. Load base or stress, then **Load fictional repo evidence** under **Source
   evidence and current plan**. In **Funding resilience and rollover**, select
   the one-day repo preset and explicitly run **Analyze funding resilience**.
   Base shows gap 20; stress shows verified 120/120 and cost 1.240.
4. Repeat with **Retained capacity percentage** 50 and 100. For horizon tests,
   restore 0, keep only **Non-roll source REPO** checked and select **Rollover
   horizon** 7 or 30. This preserves unselected source capacities.
5. For the separate facility gate, uncheck REPO, check **Non-roll source FACILITY**,
   retain 0 and compare horizons 1 and 7. Stress at seven days has gap 50;
   base remains feasible because cash 40 plus repo 90 suffices. Export via
   **Export resilience JSON**. Every input change clears the previous report;
   wait for fresh completion after each explicit run.
6. Load incomplete repo evidence; REPO is disabled and unknown capacity is
   90/30. With all sources unchecked, run the ladder only. Load mismatched
   evidence and run: an alert appears with no previous report. Reload complete
   evidence to recover. Do not alter fixed dates to evade rejection.
7. Reopen the gallery, select **Failure scenario: Replacement-funding gap** and
   run. It has a separate gap 40, no valid allocation and withheld cost changes.
   Reload a fresh base/stress gallery copy to reset; local browser books can
   survive a page refresh.

![Actual gallery failure has 40 hard gap and no partial allocation.](assets/03-failure.png)

*G03-F5. Failure book; distinct from base repo-loss gap 20 and stress facility-loss gap 50.*

![Base repo-loss report withholds allocation and cost after a 20 hard gap.](assets/base-complete.png)

*G03-F6. Complete fictional dates, one day, REPO selected, retained 0%.*

![Base missing repo maturity leaves 90 unknown capacity with no non-roll scenario.](assets/base-missing.png)

*G03-F7. Incomplete maturity context; other bucket values remain available.*

![Base mismatched book context is rejected.](assets/base-mismatched.png)

*G03-F8. Wrong configuration; the preceding report was cleared.*

![Stress missing maturity leaves 30 unknown capacity and ladder-only output.](assets/stress-missing.png)

*G03-F9. Stress missing companion, no inferred source maturity.*

![Stress mismatched context is rejected.](assets/stress-mismatched.png)

*G03-F10. Stress wrong-book rejection. The capture checks the report is absent.*

## Evidence receipt and maintenance

The [capture receipt](evidence/capture.json) binds nine 1440×900 real UI views
to exact selectors, timestamps and case IDs. It records browser 149, package
versions, the capture revision and dirty tree. Two existing React Router
warnings were present; no final browser console errors occurred. Generic
workspace USD labels retain the gallery **USD-million** scale. The
[figure receipt](evidence/figures.json) records data, generator and PNG hashes.
There is no Python lockfile; installed package versions are recorded honestly.

From the repository root:

```bash
python3 docs/demo-runbooks/refinancing_calculations.py
python3 -m unittest discover -s docs/demo-runbooks -p test_refinancing.py
python3 docs/demo-runbooks/verify_refinancing.py
npm run docs:check
```

To regenerate figures, use `python3 docs/demo-runbooks/plot_refinancing.py`.
To recapture, use
`npx playwright test --config docs/demo-runbooks/playwright.refinancing.config.ts`
with compatible Chromium installed (`npm run setup:browser`, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`). The final authoring run used the installed
headless Chromium 149 and `RUNBOOK_CAPTURE_OUTPUT=.data/demo-runbooks/refinancing`;
reviewed artifact bytes were copied unchanged. For frozen replay, use a finished
runbook checkout containing the harness, with application files matching the
recorded baseline. The capture revision is the parent HEAD during documentation
authoring; the dirty-tree flag and manifest tool hashes record the additional
authoring files. The harness checks application, contract, package and lockfile
identity against the baseline before running.

| Evidence | Claim checked | Saved trace |
| --- | --- | --- |
| E1 | Six gallery capacities/rates and the three pinned statuses | Three input/result pairs and baseline fixture hashes |
| E2 | Source draws, idle, coverage, costs and hard gaps | Independent Decimal script and calculations JSON; absolute tolerance 1e-7 in native units, relative tolerance 0 |
| E3 | Calendar ladder, unknown amounts, inclusive horizon and selected-source gates | `resilience_requests` / `resilience` in base/stress JSON; independent date arithmetic and browser verifier |
| E4 | Actual comparison, failure, incomplete and rejected UI states | G03-F1–F3 and F5–F10; screenshot/case/selector hashes in receipt |
| E5 | Capacity-versus-draw and replacement visual | G03-F4, accessible tables and deterministic plot receipt |

Source references at the full revision above:
[pack](../../../src/lib/sourcesUsesDemoPacks.ts),
[context](../../../src/lib/sourcesUsesDemoEvidence.ts),
[resilience checker](../../../src/lib/sourcesUsesResilience.ts),
[service](../../../services/sources_uses_api/src/sources_uses_api/resilience.py).
The [manifest](evidence/manifest.json) checksums every chapter artifact and
supporting code/source, excluding itself to avoid circularity. Hashes identify
bytes; they do not authenticate maturities or funding rights.
[Slice verification](../refinancing-verification.json) records actual tests,
image inspection and unrun limits.

DR-01–04 map to the business sequence, scenario map, ledgers and calculations;
DR-05–07 to reproduction and captured failure/withheld paths; DR-08–09 to the
manifest, source links and this maintenance record. DR-AC-01–04/06–07 have
technical authoring evidence. DR-AC-05 and human domain/reader acceptance remain
pending; the manifest's duration is a reading/navigation estimate, not an actual
rehearsal. No independent human sign-off is claimed.

Revalidate affected evidence if source rates/capacities/eligibility, contract,
model, maturity metadata, clocks or UI controls change. Preserve old receipts
in Git, recapture against a pinned baseline, inspect every image and refresh
hashes. The verifier's `--refresh` resets visual review. No change here introduces
live data, execution, new fixture packs, collateral features or production approval.
