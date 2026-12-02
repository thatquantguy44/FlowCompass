# G02 · Repo refinancing

**Fictional SIM · USD millions · rates in annual basis points · annual costs in USD millions/year.**
Model `sxu-continuous-lp/1`, solve contract `1.0.0`, fixtures
`sxu-demo-packs/1` and `sxu-demo-evidence/1`. Application baseline:
`5d8312c4228dd4d0d8d9f381cd3a10c0a8030a58`.
Decision/evidence as-of: **2026-11-27 09:00 UTC**. Actual browser captures:
2026-12-02 10:11 UTC; exact timestamps and versions are in the
[manifest](evidence/manifest.json).

Status: numerically and visually checked by the authoring agent; independent
domain review, second-reader reproduction and a measured human rehearsal are
pending. The owner requested this expansion while the F00/G01 pilot review
remains open. Read [F00 foundations](../funding-model-foundations/README.md)
for coverage and objective notation. This chapter models funding amounts;
`INVENTORY` is an obligation label, with no inventory/pledge/valuation model.

<!-- walkthrough:start -->
## Walkthrough · explain the refinancing constraint in 5–10 minutes

### 1. Frame the decision · one minute

The fictional desk must fund 80 of inventory financing and a 30 margin
obligation. Both are hard uses: a valid allocation must cover all 110. The
question is whether reducing cheap repo capacity forces more expensive facility
funding, and how much repo loss the declared replacement sources can absorb.
Repo here means the named fictional funding source. Its 90 capacity is a
limit; the base solution draws only 80 of it.

Cash costs 15 bp, repo 40 bp and the facility 100 bp annually. Cash and facility
can reach both uses. Repo can reach inventory only; it cannot cover margin.
All haircuts are zero, all records belong to Fictional Demo Co in USD, and
rates, uses and eligibility stay fixed across the three gallery books.

| Gallery book | Cash capacity | Repo capacity | Facility capacity | Expected and observed |
| --- | ---: | ---: | ---: | --- |
| Base | 20 | 90 | 60 | Verified, 110 covered |
| Stress | 20 | 30 | 60 | Verified, 110 covered |
| Failure | 10 | 5 | 40 | Infeasible, hard gap 55 |

### 2. Explain why full coverage becomes more expensive · two minutes

Open **Explore fictional demos**, choose **Repo refinancing**, select **Stress
scenario: Partial repo non-roll**, and run **Run guided comparison**. The
change is explicitly declared capacity; the label does not establish an
actual lender non-roll.

![Actual input table shows REPO amount decreasing from 90 to 30.](assets/01-inputs.png)

*G02-F1. Only repo capacity changes in the stress book; fictional USD millions.*

Base draws 20 cash, 80 repo and 10 facility. Margin needs at least 10 facility
because cash covers only 20 of its 30 and repo is ineligible. Annual cost is
`20×15/10000 + 80×40/10000 + 10×100/10000 = 0.450`.
Stress draws 20 cash, 30 repo and 60 facility: cost is
`0.030 + 0.120 + 0.600 = 0.750`. Coverage stays 110; annual modeled cost rises
0.300. The source-cost bridge is `0.450 − 0.200 + 0.500 = 0.750`.

![Real checked comparison shows 110 coverage in both books and annual cost increasing 0.300.](assets/02-comparison.png)

*G02-F2. Two proposed allocations are compared. There is no supplied current
plan and no realized savings claim. The displayed lane routing is one optimum.*

| Invariant metric | Base | Stress |
| --- | ---: | ---: |
| Cash / repo / facility drawn | 20 / 80 / 10 | 20 / 30 / 60 |
| Cash / repo / facility idle | 0 / 10 / 50 | 0 / 0 / 0 |
| Hard inventory / margin covered | 80 / 30 | 80 / 30 |
| Annual funding cost | 0.450 | 0.750 |

### 3. Separate capacity removed from borrowing replaced · two minutes

Load the base into the workspace. Under **Source evidence and current plan**,
load **Load fictional repo evidence**. Under **Funding resilience and rollover**,
choose **Select fictional 1-day repo non-roll inputs**, then explicitly run
**Analyze funding resilience**. This selects REPO, a one-calendar-day horizon
and 0% retained capacity; it does not execute a financing action.

Base loses 90 of declared capacity, including 10 unused in its original plan.
The survivors are cash 20 plus facility 60, only 80 against 110 hard demand.
The resulting 30 gap is a diagnostic, with allocation and cost withheld.
Stress has the same surviving sources and the same 30 gap, even though its
original repo capacity and draw were both only 30.

![Real base non-roll report removes 90 repo capacity and withholds allocation after a hard gap of 30.](assets/base-complete.png)

*G02-F3. The report preserves both capacity and original draw. “Contains SIM”
and “Maturity or source evidence unqualified” remain visible.*

![Checked plot contrasts source draw and capacity and shows the six retained-repo experiments against hard demand.](assets/replacement-bridge.png)

*G02-F4. Pale columns on the left show capacity and solid columns show draw.
The right panel shows surviving capacity, not allocated funding. Accessible
retention values appear in the table below.*

### 4. Test the boundary and state the conclusion · one to two minutes

At 50% retention, base retains 45 repo and needs 45 facility: it covers 110
at annual cost 0.660. Stress retains 15 repo; total capacity is only 95, leaving
a 15 hard gap. At 100%, each original book is recovered. These are conditional
sensitivity points, not rollover probabilities.

Missing repo maturity moves its capacity into UNKNOWN and disables its
selection. The ladder remains available, but no non-roll scenario is run.
Mismatched context is rejected before the service request and clears the prior
report. Complete fictional metadata also remains unqualified for a real
maturity or funding-availability claim.

The supported conclusion is that fixed rates and eligibility force more
facility use when declared repo capacity falls. Real refinancing decisions
would additionally require authenticated capacities, lender terms, draw rights,
actual dates and settlement evidence. End by showing the separate gallery
failure: its 55 gap withholds all allocation and cost comparisons.
<!-- walkthrough:end -->

## Scenario and evidence map

[Base input](inputs/base.json), [stress input](inputs/stress.json) and
[failure input](inputs/failure.json) preserve the exact request and all
contexts/retention requests. The matching raw responses are
[base](evidence/results/base.json), [stress](evidence/results/stress.json) and
[failure](evidence/results/failure.json). Browser verifiers checked them before
saving; [independent calculations](evidence/results/calculations.json) do not
call production formulation, analysis or resilience helpers.

| Saved case ID | Changed versus its original gallery book | Observed result |
| --- | --- | --- |
| `base`, `stress`, `failure` | Capacities in the walkthrough table | Pinned optimal / optimal / infeasible |
| `base:complete`, `stress:complete` | Complete canned dates; select REPO, horizon 1, retention 0 | Infeasible; gap 30 in both |
| `base:missing`, `stress:missing` | REPO maturity null; no selection | Ladder only; unknown capacity 90 / 30 |
| `base:mismatched`, `stress:mismatched` | Context configuration hash set to zeroes | Rejected before request; no result |
| `base:retention-50`, `stress:retention-50` | Select REPO, horizon 1, retention 0.5 | Base verified; stress gap 15 |
| `base:retention-100`, `stress:retention-100` | Select REPO, horizon 1, retention 1 | Original verified outcomes |
| `base:horizon-7`, `stress:horizon-7` | Select REPO, horizon 7, retention 0 | Same gap 30; unselected sources fixed |
| `base:horizon-30`, `stress:horizon-30` | Select REPO, horizon 30, retention 0 | Same gap 30; unselected sources fixed |

There are 17 saved paths. Failure has no canned evidence companion. The shipped
helper calls the wrong-book variant `stale`; it changes the configuration hash,
not the evidence date. This chapter names its actual failure **mismatched**.

## Input ledger, theory and calculation

| Source | Rate (bp/year) | Haircut | Eligible uses | Context maturity / bucket |
| --- | ---: | ---: | --- | --- |
| CASH | 15 | 0% | INVENTORY, MARGIN | 2026-12-27 / days 8–30 |
| REPO | 40 | 0% | INVENTORY only | 2026-11-28 / next day |
| FACILITY | 100 | 0% | INVENTORY, MARGIN | 2026-12-27 / days 8–30 |

Both uses are hard, priority tier 1, with zero shortfall penalties and bid rates.
These v1 books declare no minimum, maximum or lot-size bounds, lane costs,
FX conversion, transfer permission or intraday schedule. Source metadata and
counterparties are declared SIM context. Source tenors are 1/1/30 days; the
context dates above are separately supplied, not inferred from those tenors.

Let `x_su` be nominal funding and `C_s` source capacity, in USD millions.
`sum_u x_su ≤ C_s`, `x_su ≥ 0`; only explicit allowed lanes carry funding.
Zero haircuts mean delivered coverage equals nominal draw. Every use requires
`sum_s x_su = D_u`; there is no soft-priority stage in these books. Among feasible
allocations, minimize `F = sum_s,u x_su × rate_s / 10000` in USD millions/year.
Reported objective equals funding cost here. F00 describes the more general
soft-priority model; it is not exercised by these all-hard examples.

For these exact books, useful repo is capped by inventory demand:
`R = min(C_REPO, 80)`. A hand-checkable feasibility condition is
`gap = max(0, 110 − C_CASH − C_FACILITY − R)`.
The original failure gives `110 − 10 − 40 − 5 = 55`. A feasible source mix uses
cash first, then eligible repo, then facility. Stress exhausts every source;
base's margin eligibility constraint explains its otherwise avoidable facility
draw. Lane flows can differ at the same optimum: cash and facility can exchange
some routing between the two uses without changing invariant source totals.

For a selected source with a known date on or before the inclusive horizon
cutoff, set `C'_s = retained_fraction × C_s`, then freshly solve the whole book.
All other capacities, rates and lanes stay fixed. Dates are calendar dates in
the as-of offset: cutoffs are 2026-11-28, 2026-12-04 and 2026-12-27. This is a
static capacity-loss experiment, with no cash recycling or settlement calendar.
Even at 30 days, unselected CASH and FACILITY are held fixed.

Accessible data for G02-F4, all amounts USD millions; costs USD millions/year:

| Original book | Retained REPO | Repo capacity after | Total capacity after | Hard gap | Verified cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 100% | 90 | 170 | 0 | 0.450 |
| Base | 50% | 45 | 125 | 0 | 0.660 |
| Base | 0% | 0 | 80 | 30 | Unavailable |
| Stress | 100% | 30 | 110 | 0 | 0.750 |
| Stress | 50% | 15 | 95 | 15 | Unavailable |
| Stress | 0% | 0 | 80 | 30 | Unavailable |

The continuous minimum retention for feasibility is `30/90 = 1/3` in base and
`30/30 = 1` in stress, holding the other capacities fixed. These analytical
thresholds are not additional captured UI cases; the saved sensitivity points
are 0%, 50% and 100%. No failure-case cost or per-use gap routing is interpreted
as an allocation. Diagnostic gap placement can be nonunique.

## Reproduce, reset and inspect failure

1. From the repository root, install locked npm dependencies with `npm ci` and
   the local Python environment with `npm run setup:sxu` if needed. Run
   `npm run dev:sxu`, open the displayed local `/sources-uses#workspace` URL,
   and keep SIM ON. No source credentials are required for fictional inputs.
2. Follow the gallery sequence above and wait for **Verified LP allocation**
   in both result cards. **Export comparison JSON** exports the comparison.
3. Load **base** into the workspace; loading creates a separate editable SIM
   copy. Load matching fictional repo evidence, select the one-day preset,
   and run resilience. Use **Export resilience JSON** to retain that artifact.
   The preset only sets inputs; it never runs automatically.
4. For retention checks, change **Retained capacity percentage** to 50 or 100;
   for horizon checks, change **Rollover horizon** to 7 or 30. Keep only **Non-roll
   source REPO** checked and run explicitly. Input changes clear earlier reports.
5. Load **incomplete** evidence. REPO selection becomes disabled; run the ladder
   only. Then load **mismatched** evidence and run: the wrong-book alert replaces
   the previous report. Reload complete context and run to recover.
6. Reopen the gallery and select **Failure scenario: Replacement shortfall**.
   Run again: hard gap 55 is shown and allocation/cost changes are withheld.
   Select stress and run to return to the positive path. Browser reload alone
   can preserve local books; loading a fresh gallery copy resets the fixture.

![Real failure card shows a 55 hard funding gap with no substitute allocation.](assets/03-failure.png)

*G02-F5. Gallery failure; this is separate from the 30 repo-loss scenario gap.*

![Base missing-maturity report moves 90 capacity into UNKNOWN and runs only the ladder.](assets/base-missing.png)

*G02-F6. Base missing companion, no inferred maturity or selected scenario.*

![Base wrong-book context is rejected.](assets/base-mismatched.png)

*G02-F7. Prior report is cleared; the capture harness checks that it is absent.*

![Stress complete context shows a 30 repo-loss gap and withheld draw changes.](assets/stress-complete.png)

*G02-F8. Stress complete companion, 0% repo retention at one day.*

![Stress missing context shows 30 unknown-maturity capacity.](assets/stress-missing.png)

*G02-F9. Stress missing companion remains ladder only.*

![Stress mismatched context is rejected.](assets/stress-mismatched.png)

*G02-F10. Stress wrong-book rejection. Both alerts have the same wording.*

## Evidence receipt and maintenance

The [capture receipt](evidence/capture.json) records nine real views at a
1440×900 viewport, full source revision, dirty-tree flag, timestamps and
Python/NumPy/SciPy/Node/browser versions. Generic workspace labels say USD;
this gallery book retains **USD millions** throughout. Two existing React Router
warnings are recorded; no browser console errors occurred in the final run.
The [figure receipt](evidence/figures.json) binds the plot to saved calculation
bytes and its generator. There is no Python dependency lockfile; installed
versions are recorded rather than described as locked.

Run from the repository root:

```bash
python3 docs/demo-runbooks/refinancing_calculations.py
python3 -m unittest discover -s docs/demo-runbooks -p test_refinancing.py
python3 docs/demo-runbooks/verify_refinancing.py
npm run docs:check
```

Regenerate figures with `python3 docs/demo-runbooks/plot_refinancing.py` after
reviewing any changed calculations. Recapture both chapters with
`npx playwright test --config docs/demo-runbooks/playwright.refinancing.config.ts`.
Install Chromium with `npm run setup:browser` if absent, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed compatible Chromium.
The final run used headless Chromium 149 and an ignored output directory via
`RUNBOOK_CAPTURE_OUTPUT=.data/demo-runbooks/refinancing`; reviewed artifacts
were then copied unchanged into these chapters. For frozen replay, use a
finished runbook checkout containing the harness, with application files at the
recorded baseline. The capture revision is the parent HEAD during documentation
authoring; its dirty-tree flag and manifest tool hashes record the additional
authoring files. The harness rejects changed application sources, contracts,
package metadata or lockfile bytes.

| Evidence | Supports | Trace |
| --- | --- | --- |
| E1 | Three pinned gallery identities and statuses | Saved `solve_request` / `solve` in the three input/result pairs; baseline fixture hashes |
| E2 | Costs, source totals, hard gaps and retention arithmetic | `evidence/results/calculations.json`; independent Decimal script; absolute tolerance 1e-7 in native units, relative tolerance 0 |
| E3 | Maturity buckets, unknown amounts, cutoff and selection gates | Each input's `resilience_requests` and result's `resilience`; browser verifier plus independent date arithmetic |
| E4 | UI inputs/results/withholding and clearing | G02-F1–F3 and F5–F10; screenshot hashes and selectors in receipt |
| E5 | Replacement-capacity visual | G02-F4 and accessible tables; deterministic plot generator and figure checksum |

The [manifest](evidence/manifest.json) checksums every local chapter artifact
and supporting generator/source. It excludes itself to avoid a circular hash;
checksums identify bytes without authenticating fictional source claims.
For source review, see the [pack definitions](../../../src/lib/sourcesUsesDemoPacks.ts),
[context builder](../../../src/lib/sourcesUsesDemoEvidence.ts),
[resilience contract/checker](../../../src/lib/sourcesUsesResilience.ts) and
[service](../../../services/sources_uses_api/src/sources_uses_api/resilience.py)
at the full application revision above. [Slice verification](../refinancing-verification.json)
records actual checks and their limits.

DR-01–04 map to the walkthrough, ledgers and independent calculations;
DR-05–07 to reproduction, real captures and visible failures; DR-08–09 to the
manifest, case map and this maintenance record. DR-AC-01–04/06–07 have authoring
evidence; DR-AC-05 and independent domain/reader acceptance remain pending.
Presentation timing is a reading/navigation estimate in the manifest, not a
human rehearsal. No reviewer identity or approval is invented.

Changes to source capacities/rates/eligibility, model contracts, maturity
contexts, fixed clocks or UI controls invalidate affected calculations and
captures. Reconcile, recapture, inspect and refresh hashes; `--refresh` on the
verifier resets visual review to pending. Maintain historical receipts through
Git. Continue to [G03 maturity cliff](../repo-maturity-cliff/README.md) for the
seven-day facility and the stronger declared replacement capacity.
