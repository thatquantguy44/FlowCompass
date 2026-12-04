# F00 · Funding model foundations

**Fictional SIM teaching case · USD millions · annual costs in USD millions/year.**
Model: `sxu-continuous-lp/1`, request `1.0.0`. Application baseline:
`12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`.
Status: numerically checked and visually checked; independent domain review
and a human timed rehearsal remain pending. The [manifest](evidence/manifest.json)
records execution details and the documentation's separate capture revision.

This chapter explains how an eligible funding dollar reaches an obligation.
It uses the existing daily-funding book so that the theory, arithmetic and
screenshots describe the same reproducible example. Read the main walkthrough
in 5–10 minutes; the supporting sections hold the full reproduction and checks.

<!-- walkthrough:start -->
## Walkthrough · explain the model in seven minutes

### 1. Start with the funding decision · about one minute

A fictional treasury desk must fund a 70 margin call and a 50 liquidity buffer.
The margin call is **hard**: a valid allocation must cover all 70. The buffer
is **soft**, in priority tier 2: the model can leave some of it uncovered if
eligible capacity is insufficient. Every number is an assumption supplied to
the model. “Verified” describes the allocation's numerical consistency; it does
not establish that a bank balance or facility is available in the real world.

The base book offers 80 cash, 80 repo and 50 revolver. Their annual rates are
10, 45 and 120 basis points. The business question is which eligible funding
mix serves these obligations while respecting policy and minimizing cost.

### 2. Follow the routes, not just the total · about two minutes

![Base-case funding network: cash delivers 70 to margin and 10 to buffer, while repo delivers 40 to buffer.](assets/funding-network.png)

*F00-F1. Positive verified base flows, in USD millions. The revolver is available
in the model but unused. Repo has no allowed route to margin.*

An eligibility rule is a route through the network. Cash and revolver can fund
both uses; repo can fund only the buffer. The missing repo-to-margin rule is
not implicit permission. Consequently, adding all three capacities is not a
sufficient feasibility test for the hard margin call.

For each route, `x` is the nominal source draw. Delivered coverage is
`x × (1 − haircut/100)`. Every haircut in this example is zero, so draw and
coverage coincide. In a general supported book they can differ. A source's
total nominal draw cannot exceed its capacity, and a use cannot receive more
than its demand. Unused capacity is not an instruction to move money elsewhere.

### 3. Explain the objective in the right order · about two minutes

Hard obligations are constraints, not inexpensive penalties that the optimizer
may choose to pay. If hard coverage is possible, the workspace minimizes each
soft tier's weighted shortfall in priority order and locks the earlier outcomes.
Only then does it minimize source funding cost. A cheaper outcome cannot take
coverage away from an already protected tier.

For the base book the buffer is fully coverable. Cash is the cheapest source:
use 70 for margin and its remaining 10 for the buffer. Repo then supplies 40
to the buffer; the more expensive revolver stays unused. Annual source cost is:

```text
80 × 10/10000 + 40 × 45/10000 = 0.080 + 0.180 = 0.260
```

The unit is USD million/year, equivalent to 260,000 individual USD/year.
The 300 bp soft-shortfall penalty contributes zero because the buffer is fully
covered. The reported annual objective equals funding cost plus that penalty;
this reported sum must not be confused with a single weighted optimization
that can trade protected coverage for cheaper funding.

![The real workspace displays the verified base allocation and its funding Sankey.](../daily-funding/assets/04-allocation.png)

*F00-F2. Actual base UI result. The generic workspace says “USD”; the pinned
gallery's declared scale is USD millions. No conversion has occurred.*

### 4. Make infeasibility a useful result · about one minute

Reduce capacities to 20 cash, 30 repo and 10 revolver. Total nominal capacity
is 60, but only 30 can reach the hard margin use. Its minimum hard gap is
`70 − (20 + 10) = 40`. Repo cannot repair it through an absent route.

![The failure result explicitly withholds allocation and reports a 40 USD-million hard funding gap.](../daily-funding/assets/03-hard-gap.png)

*F00-F3. A diagnostic gap is an explanation of infeasibility, not a partial
allocation. Funding cost and coverage totals are unavailable for this result.*

### 5. Close with the interpretation · about one minute

The model answers a conditional question: can these declared sources cover
these obligations through these allowed routes, under these priorities and
rates? It does not authenticate the inputs, authorize a draw or confirm payment
timing. A complete fictional evidence packet still has SIM provenance.

The next chapter changes only capacities, demonstrates the costlier stress mix,
and shows how incomplete or wrong-book evidence limits the analysis. Keep those
limitations beside the numbers when presenting the result.
<!-- walkthrough:end -->

## Supporting input ledger and equations

| Source | Capacity | Annual rate | Allowed uses | Base nominal draw | Base idle |
| --- | ---: | ---: | --- | ---: | ---: |
| CASH | 80 | 10 bp | MARGIN, BUFFER | 80 | 0 |
| REPO | 80 | 45 bp | BUFFER | 40 | 40 |
| REVOLVER | 50 | 120 bp | MARGIN, BUFFER | 0 | 50 |

| Use | Demand | Policy | Priority | Soft-shortfall penalty |
| --- | ---: | --- | ---: | ---: |
| MARGIN | 70 | Hard | 1 | 0 bp; hard coverage cannot be bought off |
| BUFFER | 50 | Soft | 2 | 300 bp/year on its shortfall |

All amounts are USD millions. Sources and uses have the same fictional legal
entity and currency. All five supplied compatibility rules are explicitly
allowed; the sixth possible pair, REPO→MARGIN, is unspecified. There are no
positive minimum tickets or lot sizes. No current allocation, maturity, timing
or benchmark comparison is supplied by this pilot.

```text
x_su >= 0; x_su = 0 if the effective lane is not allowed
sum_u x_su <= C_s
q_u = sum_s (1 - haircut_s/100) * x_su
q_u + g_u = D_u; g_u >= 0; g_u = 0 for hard uses
For each soft tier t: minimize sum_(u in t) penalty_u * g_u; lock optimum
Final stage: minimize F = sum_s,u x_su * rate_s / 10000
Reported objective = F + sum_soft u g_u * penalty_u / 10000
```

For this single-soft-use book, weighting by 300 or a normalized equivalent
leads to the same zero shortfall. Cash capacity binds in the base solution;
the buffer demand is filled by 10 cash and 40 repo. Total idle is 90, coverage
is 120/120, and internalization is `80/120 = 66.6667%`. Weighted drawn-source
cost is `0.260/120 × 10000 = 21.6667 bp/year`. This denominator is drawn funding,
not total available capacity.

The independent arithmetic checks source capacities, allowed lanes, nominal
versus delivered flows, coverage, annual costs, tier outcome and the analytical
minimum hard gap. It does not import the production LP builder or solver.
Tolerance is `max(1e-8, 1e-9 × max(|actual|, |expected|))` for reconciled values,
with the source-capacity relative bound checked separately. Raw floats remain
in the saved results; display rounding is not input rounding. The base repo
draw, for example, is stored as `40.00000000000001` by the service.

## Keep the model families distinct

| Family | Meaning for this pilot |
| --- | --- |
| Workspace v1 | The lexicographic continuous funding LP explained here. |
| Workspace v2 | Separate explicit lane-cost experiment; its extra charges are not silently applied to v1. |
| Historical Synthetic PoC | A separate browser model with additional penalties and priority modes; it is not this example's parity target. |
| Intraday assessment | Checks when an already verified allocation arrives; not part of this amount-only case. |
| Decision-lab timing/frontier | Separate transformed-lane and shared-reservation models; not inferred from a v1 result. |

If lane allocations are nonunique, interpret invariant coverage, priority and
cost results instead of claiming a unique funding instruction. This pilot's
cost order and eligible routes explain its draws directly. Final-stage duals
are conditional on fixed prior tiers and support only local perturbations;
this walkthrough does not turn them into a global capacity-price forecast.

## Reproduce and inspect the three UI states

Follow [the daily-funding setup and reset procedure](../daily-funding/README.md#reproduce-the-pilot).
Select **Daily funding allocation**, inspect the declared stress change, run
the guided comparison, then run **Hard margin gap**. Load the base using the
separate **Load base into workspace** button and select **Solve funding book**.

![The complete input-change table shows cash 80 to 30 and repo 80 to 60.](../daily-funding/assets/01-inputs.png)

*F00-F4. Real input view reused from the same daily-funding run. The revolver,
rates, demands and compatibility do not change in the stress book.*

The raw [base inputs](../daily-funding/inputs/base.json),
[checked base response](../daily-funding/evidence/results/base.json),
[stress inputs](../daily-funding/inputs/stress.json) and
[failure response](../daily-funding/evidence/results/failure.json) support the
figures. [Calculations](../daily-funding/evidence/results/calculations.json)
and the [capture receipt](../daily-funding/evidence/capture.json) preserve the
numeric and browser evidence. Both chapters intentionally reuse these records.

```bash
python3 docs/demo-runbooks/pilot_calculations.py
python3 -m unittest discover -s docs/demo-runbooks -p test_pilot.py
python3 docs/demo-runbooks/plot_pilot.py
python3 docs/demo-runbooks/verify_pilot.py
```

Primary implementation references at the recorded application baseline are
the [formulation](../../../services/sources_uses_api/src/sources_uses_api/problem.py),
[optimizer](../../../services/sources_uses_api/src/sources_uses_api/optimizer.py),
[verification](../../../services/sources_uses_api/src/sources_uses_api/verification.py),
[contract mapper](../../../src/lib/sourcesUsesContract.ts) and
[independent browser verifier](../../../src/lib/sourcesUsesSolver.ts).
The [baseline receipt](../pilot-baseline.json) pins inspected source checksums.

## Review and maintenance

DR-01–DR-09 are implemented through this narrative, input/equation tables,
calculation script, real captures and manifest. The pilot's technical checks
support DR-AC-01–04 and DR-AC-06–07; the independent second-reader review in
DR-AC-05 remains pending. Walkthrough timing is a documented estimate rather
than a measured human rehearsal. Review roles and outcomes are explicit in
the manifest; no external sign-off is implied.

Regenerate affected evidence if inputs, eligibility, cost/priority rules,
contracts, units or UI procedure change. Keep the historical baseline and
prior review receipts identifiable. This chapter is funding documentation;
it introduces no live data, payment authority or new model capability.
