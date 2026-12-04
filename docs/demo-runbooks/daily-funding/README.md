# G01 · Daily funding allocation

**Fictional SIM case · USD millions · source rates in annual basis points.**
Annual costs are USD millions/year. Model `sxu-continuous-lp/1`; demo version
`sxu-demo-packs/1`; application baseline
`12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`.
Evidence decision time: **2026-11-27 09:00 UTC**, deliberately historical.
Actual execution/capture times and package versions are in the
[manifest](evidence/manifest.json), not substituted for that decision time.

Status: numerically checked and visually checked; ready for owner review.
Independent domain review, second-reader reproduction and a human timed
rehearsal remain pending. Read [F00](../funding-model-foundations/README.md)
first if the distinction between funding draw, coverage and priorities is new.

<!-- walkthrough:start -->
## Walkthrough · a funding squeeze in seven to nine minutes

### 1. Set up the desk's decision · about one minute

A fictional treasury desk must cover a 70 margin call and wants a 50 liquidity
buffer. Margin is hard: every valid allocation covers it in full. The buffer
is soft, priority tier 2, with a 300 bp shortfall penalty. Source capacities
are declared limits, not independently established balances or draw rights.

The base book offers cash at 10 bp, repo at 45 bp and revolver funding at
120 bp. Cash and revolver can fund either obligation; repo can fund the buffer
only. All haircuts are zero, so one unit drawn delivers one unit of coverage.
We will hold rates, obligations and eligibility fixed while reducing capacity.

| Case | Cash | Repo | Revolver | Question |
| --- | ---: | ---: | ---: | --- |
| Base | 80 | 80 | 50 | Can cheap sources cover both uses? |
| Stress | 30 | 60 | 50 | Does the cash squeeze force costly margin funding? |
| Failure | 20 | 30 | 10 | Can enough eligible funding reach hard margin? |

### 2. Run and explain the base-to-stress comparison · about two minutes

Open **Explore fictional demos**, select **Daily funding allocation**, choose
**Cash and repo squeeze**, then select **Run guided comparison**. Each book
gets a fresh solve and independent checks. The input changes are explicit:

![Real input-change table: cash capacity changes from 80 to 30 and repo capacity from 80 to 60.](assets/01-inputs.png)

*G01-F1. Only these capacities change. Units are fictional USD millions.*

The base allocates 70 cash to margin, 10 cash to the buffer and 40 repo to
the buffer. Its annual funding cost is `80×10/10000 + 40×45/10000 = 0.260`.
The revolver is unused because cheaper eligible funding covers everything.

Under stress, cash can provide only 30 of margin's 70. The revolver must supply
the remaining 40 because repo cannot fund that use. Repo supplies all 50 of
the buffer. Annual cost is `30×10/10000 + 50×45/10000 + 40×120/10000 = 0.735`.
Both cases cover all 120 of demand; the result changes in cost and source mix.

![Actual verified comparison shows 120 coverage in both cases and annual funding cost increasing from 0.260 to 0.735.](assets/02-comparison.png)

*G01-F2. The 0.475 increase is a modeled annual source-cost difference between
two input configurations. It is not a realized loss or current-plan savings.*

### 3. Work the numbers and the constraint · about two minutes

| Metric | Base | Stress | Difference |
| --- | ---: | ---: | ---: |
| Cash drawn | 80 | 30 | −50 |
| Repo drawn | 40 | 50 | +10 |
| Revolver drawn | 0 | 40 | +40 |
| Hard margin covered | 70 | 70 | 0 |
| Soft buffer covered | 50 | 50 | 0 |
| Annual funding cost | 0.260 | 0.735 | +0.475 |
| Unused nominal capacity | 90 | 20 | −70 |

The cost bridge is `0.260 − 0.050 + 0.045 + 0.480 = 0.735`. Losing cash
reduces its own draw cost, but replacement revolver funding dominates that
reduction. Total stress capacity is 140, above demand of 120, yet eligibility
still forces the 120 bp source into margin. Spare repo cannot substitute for
that revolver draw. Both cash capacity and the hard margin requirement matter.

![The chart compares capacity eligible for margin with its 70 demand and reconciles the base-to-stress annual cost bridge.](assets/funding-cost-bridge.png)

*G01-F3. Left: only cash plus revolver can reach margin. Right: independently
reconciled annual cost components. No cost is plotted for the failure case.*

### 4. Show the hard failure honestly · about one minute

Select **Hard margin gap** and run the comparison again. Eligible margin
capacity is now `20 cash + 10 revolver = 30`, leaving `70 − 30 = 40` unfunded.
Although the book contains another 30 of repo, that source cannot reach margin.
The aggregate capacity deficit of 10 against hard demand alone understates the
actual lane-constrained hard gap.

![Actual infeasible result states a hard funding gap of 40 and explicitly withholds any partial allocation.](assets/03-hard-gap.png)

*G01-F4. Coverage, costs and valid flows are withheld. The diagnostic explains
the failure and is not a proposal to partially fund the margin call.*

### 5. Separate model verification from evidence quality · about two minutes

Use **Load base into workspace**, then **Source evidence and current plan**.
**Load fictional daily funding evidence** and **Analyze evidence and current
plan** populate thirteen SIM claims, all at the same invented decision time.
The amount allocation remains verified, but the evidence is unqualified for
a real funding decision. The complete example means “all fields supplied,”
not “source origin authenticated.” No current plan is supplied, so no savings
comparison is available.

![The complete fictional context has thirteen SIM evidence rows, an incomplete-or-conflicting qualification banner and no current-plan baseline.](assets/05-complete-evidence.png)

*G01-F5. The qualification banner remains explicit even though no claim is missing.*

Next load **incomplete fictional daily funding evidence**. Cash-capacity,
margin-obligation and cash-to-margin eligibility evidence become missing:
ten rows are SIM and three are MISSING. Finally load **mismatched fictional
daily funding evidence**. Its wrong configuration hash is rejected before an
analysis request; the previous report is cleared. The same complete, partial
and mismatched paths are checked for the stress book.

The defensible conclusion is conditional feasibility and modeled funding cost
under declared inputs. Real balances, obligation authenticity, facility rights,
payment cutoffs, settlement and funding movements need separate evidence.
<!-- walkthrough:end -->

## Supporting theory and rationale

The continuous LP uses only effectively allowed lanes and consumes capacity at
nominal draw. Hard margin coverage is an equality; buffer shortfall is minimized
at its soft tier before source cost is minimized. The annual reported objective
is source funding cost plus soft-shortfall penalty. Here both feasible cases
have zero buffer shortfall, so their objective equals funding cost. Use bids,
tenor labels, idle penalties and PoC lane penalties do not alter this v1 solve.

This scenario isolates a capacity change rather than mixing capacity and rates.
The failure adds an eligibility bottleneck: its minimum hard gap has the bound
`70 − CASH − REVOLVER`, and the existing elastic diagnostic attains 40. That
diagnostic is checked independently without treating diagnostic flows as a
valid recommendation. The base-to-stress draw totals and cost follow from the
strict source cost order and permitted routes. Broader books may have alternate
optimal lanes; the pilot does not infer operational causality from equal costs.

Annual source cost is in the declared million scale: 0.260 means 260,000
individual USD/year and 0.735 means 735,000. This arithmetic is explanatory;
the application never converts the input book to individual USD. Generic
workspace panels display “USD” and “native currency units”; for this exact
gallery book, preserve the gallery's **USD-million** declaration. The capture
and manifest record that existing labeling limitation rather than changing it.

For reference, drawn-source weighted annual rates are 21.6667 bp (base) and
61.25 bp (stress); internalization falls from 66.6667% to 25%. These use delivered
coverage/drawn funding as applicable, not available capacity. Neither measure
authenticates internal cash or establishes an executable funding plan.

## Reproduce the pilot

From the repository root, use the existing setup if dependencies are missing:

```bash
npm ci
npm run setup:sxu
npm run setup:browser
npm run dev:sxu
```

1. Open the printed `/sources-uses#workspace` URL in a fresh isolated browser
   context with SIM on. The default launcher binds only localhost; no external
   provider or real data is needed.
2. Open **Explore fictional demos**, select **Daily funding allocation** and
   run the stress comparison. Expect two verified allocations, 120 coverage
   each, and the 0.475 annual cost increase. **Export comparison JSON** preserves
   both requests/results and their declared units.
3. Choose **Hard margin gap**, rerun, and expect a 40 hard gap with no allocation
   or cost comparison. Selecting another scenario clears the previous result.
4. Select **Load base into workspace**, then **Solve funding book** to view the
   verified base flows. There is no base radio button: the base-load button is
   separate from the stress/failure selection.
5. In **Source evidence and current plan**, load complete evidence, analyze,
   and inspect the thirteen SIM rows and **NO BASELINE** result. Use **Export
   evidence JSON** and **Export analysis JSON** to retain the context/report.
6. Load incomplete evidence and analyze again. Expect three MISSING rows;
   loading or editing evidence clears the old report. Load mismatched evidence
   and analyze: expect “Evidence belongs to a different configuration” and no
   report or enabled analysis export.
7. Reopen the gallery, select the stress case and **Load selected scenario into
   workspace**, then repeat step 5–6. A load creates a separate editable copy;
   it does not overwrite an existing book. Do not edit the canned book when
   reproducing these companions: edits invalidate its pinned identity.
8. Repeat in a new isolated browser context to reset; close that context when
   finished. SIM off blocks fictional entry. The fixed evidence time stays
   2026-11-27 09:00 UTC; it is not a claim of freshness at today's wall clock.

The screenshot below is the actual workspace result; observe the existing
generic currency labels alongside the gallery-unit caveat above.

![The real base workspace result shows cash-to-margin 70, cash-to-buffer 10, repo-to-buffer 40, and a funding Sankey.](assets/04-allocation.png)

*G01-F6. Base nominal and delivered flows coincide because every haircut is zero.*

## All evidence subcases and negative states

Claims are effective at 08:30 UTC, captured at 08:45, analyzed at 09:00 and
expire at noon on the fixed fictional date. Provenance is SIM. The evidence
classification checks SIM before treating a supplied claim as REPORTED, so
the complete packet's qualification banner is expected behavior.

| Book | Context | Observed outcome | Numeric/trust consequence |
| --- | --- | --- | --- |
| Base | Complete | 13 SIM; same pinned analysis hash | Verified amount solve; origin false; NO_BASELINE. |
| Base | Partial | 10 SIM + 3 MISSING | Amount solve still verified; missing evidence stays visible. |
| Base | Mismatched | Wrong configuration rejected before service call | No current analysis/report/export. |
| Stress | Complete | 13 SIM; same pinned analysis hash | Verified amount solve; origin false; NO_BASELINE. |
| Stress | Partial | 10 SIM + 3 MISSING | Amount solve still verified; no extra qualification inferred. |
| Stress | Mismatched | Wrong configuration rejected before service call | Prior report cleared; no current analysis/export. |
| Failure | No supplied context | Helper offers no canned companion | Do not invent evidence or an allocation for this case. |

![Partial base evidence visibly marks cash capacity, margin obligation and cash-to-margin eligibility as missing.](assets/06-partial-evidence.png)

*G01-F7. MISSING is an evidence outcome, not an automatic statement that the
declared amount problem is infeasible.*

![The application rejects the mismatched base context as belonging to a different configuration.](assets/07-mismatched.png)

*G01-F8. The rejected context cannot reuse the previous successful report.*

The same states are retained for the stress book:

![The stress book's complete context shows thirteen SIM claims and no current-plan baseline.](assets/08-stress-complete.png)

*G01-F9. Complete stress evidence: all fields supplied, origin unqualified.*

![The stress book's partial context shows the same three missing claims as the base case.](assets/09-stress-partial.png)

*G01-F10. Partial stress evidence: ten SIM claims and three MISSING claims.*

![The stress book's mismatched context is rejected as belonging to a different configuration.](assets/10-stress-mismatched.png)

*G01-F11. Wrong-book stress context: the prior report is cleared.*

These actual UI paths and identities are also checked by the executable capture
and existing regressions.

## Evidence ledger and independent reproduction

| Case | Exact input | Raw checked result | Independent explanation |
| --- | --- | --- | --- |
| Base plus three contexts | [base.json](inputs/base.json) | [base.json](evidence/results/base.json) | 80 cash + 40 repo; cost 0.260. |
| Stress plus three contexts | [stress.json](inputs/stress.json) | [stress.json](evidence/results/stress.json) | 30 cash + 50 repo + 40 revolver; cost 0.735. |
| Failure | [failure.json](inputs/failure.json) | [failure.json](evidence/results/failure.json) | Only 30 can reach margin; minimum hard gap 40. |

[calculations.json](evidence/results/calculations.json) preserves unrounded
arithmetic and evidence counts. [capture.json](evidence/capture.json) identifies
all nine case paths, ten real UI captures, environment versions and console
observations. [The manifest](evidence/manifest.json) checksums those files,
figures, sources and scripts, including the separate capture source revision
and dirty documentation-tree state. Matplotlib figures use these checked
artifacts; they are illustrations, not screenshots.

```bash
npx playwright test --config docs/demo-runbooks/playwright.config.ts
python3 docs/demo-runbooks/pilot_calculations.py --write
python3 -m unittest discover -s docs/demo-runbooks -p test_pilot.py
python3 docs/demo-runbooks/plot_pilot.py
python3 docs/demo-runbooks/verify_pilot.py
```

If the default browser cache is unavailable, set `SXU_E2E_CHROMIUM_PATH` to an
installed Chromium executable, as supported by the existing root configuration.
The recorded run used Chromium 149.0.7827.55; the old 141 cache was incomplete.
The capture command checks pinned source hashes before regenerating results.
For a frozen browser rerun, use the pre-merge runbook revision `07e35d0` in a
separate checkout. The harness also pins `package.json`; main's later validation
command additions make that strict guard stop on the merged branch until a new
capture baseline is explicitly reviewed. The saved arithmetic and checksum
commands above remain usable on the merged branch.
Regeneration updates runtime/capture metadata and images: refresh the manifest
with `python3 docs/demo-runbooks/verify_pilot.py --refresh` after regenerating
calculation/figure receipts. Refresh resets visual review to pending; inspect
the images again and record the actual review outcome. Replaying arithmetic alone requires Python
standard-library modules; plotting additionally uses Matplotlib.

Source authorities are the [pack builder](../../../src/lib/sourcesUsesDemoPacks.ts),
[solve expectations](../../../src/lib/sourcesUsesDemoExpectations.json),
[evidence helper](../../../src/lib/sourcesUsesDailyFundingEvidence.ts),
[evidence expectations](../../../src/lib/sourcesUsesDailyFundingExpectations.json),
[browser evidence verifier](../../../src/lib/sourcesUsesAnalysis.ts) and
[daily browser regressions](../../../tests/e2e/sxu-replay-followup.spec.ts).
The [baseline receipt](../pilot-baseline.json) pins these case identities and
the inspected application source. Hashes demonstrate identity, not authenticity.

## Checks, limitations and maintenance

The real-service capture and nine pilot regression checks pass (six arithmetic
checks, two manifest checks and an optimized-Python guard).
The separate existing TypeScript suite passes 530 tests, with 11 optional
database tests skipped. The captured browser has zero console errors or uncaught
exceptions and two existing React Router future-flag warnings. Those warnings
are recorded, not silently relabeled as a clean-console pass. Physical-device,
screen-reader, real-source, QuantMeridian and hosted-CI validation are unrun.

DR-01–DR-09 have corresponding narrative, scenario tables, calculations,
reproduction, visuals, negative states and manifest evidence. Independent
domain review and second-reader reproduction under DR-AC-05 remain pending;
the 5–10 minute timing budget is an estimate pending a human rehearsal. No
external approval, live-source trust or production readiness is claimed.

Changes to fixture values, eligibility, units, objective/contract, evidence
rules or UI procedure invalidate the affected checks and captures. Regenerate
and review those artifacts at a recorded revision, preserving prior receipts
as history. Missing or failed analysis withholds claims rather than filling
them from an earlier result.
