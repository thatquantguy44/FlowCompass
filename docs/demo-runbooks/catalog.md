# Runbook coverage catalogue

**Inventory revision:** `12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`.
**Runbook status:** F00, G01, G02, G03, G04 and G06 are authored, numerically and visually
checked by the authoring agent. Owner/domain review, second-reader reproduction
and measured human rehearsals remain pending. Other destinations are proposed.

IDs identify chapters; source IDs identify application cases. A chapter may
explain multiple related cases, but each case retains its own inputs, outcome
and evidence row. Implemented destinations are linked; planned ones remain plain text.

## Pilot baseline confirmation

T00 confirmed that application, service, contract and npm dependency files
still match the inventory revision. The [baseline receipt](pilot-baseline.json)
pins the three daily-funding requests and expected outcomes, source checksums,
units and fixed analysis time. Base and stress each have complete, partial and
mismatched evidence companions; the failure book has no canned context.
F00/G01 technical production is complete and ready for owner review. Reviewers remain
unassigned; no independent human sign-off is claimed.

## Refinancing baseline confirmation

The owner explicitly requested G02/G03 authoring with pilot human acceptance
still open. Their [baseline](refinancing-baseline.json) pins application revision
`5d8312c4228dd4d0d8d9f381cd3a10c0a8030a58`, after the main synchronization.
No application, model or contract behavior changed. Six gallery books and 32
evidence/retention/horizon companions have exact requests, checked results,
independent arithmetic and 18 real UI captures. See [verification](refinancing-verification.json).
The two chapter manifests each validate 41 artifact/source checksums.

## Margin-call baseline confirmation

The owner requested T06 G04 with prior human review still open. The
[baseline](margin-baseline.json) pins application revision
`6086171bccf19c4806b1c736144538791d0dfcae`. Three shipped books and all six
base/stress timing companions have fresh checked results, independent
Decimal/UTC reconstruction and nine real UI captures. No model or contract
changed. See [G04 verification](margin-call/evidence/verification.json).

## Payment-day baseline confirmation

The user requested T07 G06 authoring, commit, push and PR with earlier human
review still open. The [baseline](payment-baseline.json) pins application
revision `73d61d7b899cb9f60ea1ecff8dbbba4bea2194c2`. All three books and six
timing companions have checked results, independent Decimal/UTC reconstruction
and nine real captures. No application behavior changed. See
[payment-day verification](payment-day-triage/evidence/verification.json).

## Foundations and workspace gallery

[Gallery definitions](../../src/lib/sourcesUsesDemoPacks.ts) and the
[36 pinned expectations](../../src/lib/sourcesUsesDemoExpectations.json)
are the inventory authority. Each of the 12 packs has `base`, `stress` and
`failure`: shipped amount expectations are optimal, optimal and infeasible
respectively. A stress result may still have soft shortfall or a timing gap.
Gallery numbers are fictional USD millions, with annual costs in USD millions/year.

| Chapter ID / proposed slug | Source pack | Business/theory focus and supporting visual |
| --- | --- | --- |
| [F00 `funding-model-foundations`](funding-model-foundations/README.md) | Shared service v1; explain explicit v2 differences separately | Implemented pilot: nominal versus delivered coverage, eligibility, priorities, annual bps arithmetic and verification; network and constraint ledger. |
| [G01 `daily-funding`](daily-funding/README.md) | `daily-funding` | Implemented pilot: all three books, complete/partial/mismatched base and stress evidence, exact results, embedded screenshots and cost bridge. |
| [G02 `repo-refinancing`](repo-refinancing/README.md) | `repo-refinancing` | Implemented: all three books; complete/missing/mismatched contexts, 0/50/100% retention and 1/7/30-day gates; independent cost/gap arithmetic and retained-capacity bridge. |
| [G03 `repo-maturity-cliff`](repo-maturity-cliff/README.md) | `repo-maturity-cliff` | Implemented: all three books; next-day repo/seven-day facility ladder, complete/missing/mismatched contexts, retention and selected-facility horizon gates; hard-gap and replacement arithmetic. |
| [G04 `margin-call`](margin-call/README.md) | `margin-call` | Implemented: three books and six complete/missing/mismatched timing companions; exact checked results, nine real captures, independent amount/deadline arithmetic and coverage/timeline figure. Human review pending. |
| G05 `funding-cost` | `funding-cost` | Rate shock, proposed allocation, comparable current plan, movement fee and withheld net savings; cost bridge and gross-lane-movement ledger. |
| [G06 `payment-day-triage`](payment-day-triage/README.md) | `payment-day-triage` | Implemented: hard-use preservation, tier-2 before tier-3, independent eligible hard-gap bound and deadline/peak-gap arithmetic; nine paths/captures, priority figure and manifest. Human review pending. |
| G07 `liquidity-contingency` | `liquidity-contingency` | Declared cash/source reduction, retention what-if and base-only reverse-stress grid; capacity-loss heatmap with explicit infeasible cells. |
| G08 `counterparty-outage` | `counterparty-outage` | Declared line removal, hard coverage and soft displacement; per-use coverage attribution and source-removal bridge. No inferred counterparty event. |
| G09 `cost-of-resilience` | `cost-resilience` | Compare declared mixes and one-day source-loss sensitivity; cost/capacity/coverage table. This is not the optimized reservation frontier. |
| G10 `entity-ring-fence` | `entity-ring-fence` | Entity B hard gap despite Entity A spare capacity; eligibility heatmap and separate entity balances with denied cross-entity lanes. |
| G11 `intraday-settlement` | `intraday-settlement` | Verified amount plan versus timely fixed-flow coverage; arrivals/deadlines and late/blocked/unallocated decomposition. No timing re-optimization. |
| H01 `historical-collateral-example` | `collateral-haircut` | Frozen coverage/haircut arithmetic and existing complete/incomplete lot assessment only; nominal-versus-delivered table. Historical-only, excluded from new capability work. |

Companion evidence must be inventoried as separate subcases, including its
exact base/stress eligibility and missing/mismatched states. Start from
[demo evidence](../../src/lib/sourcesUsesDemoEvidence.ts),
[daily evidence](../../src/lib/sourcesUsesDailyFundingEvidence.ts),
[cost context](../../src/lib/sourcesUsesCostDemoContext.ts), and the liquidity,
outage and resilience helpers named in [the existing demo guide](../SXU_DEMO_PACKS.md).
No companion is inferred for an edited book or unsupported failure case.

## Decision lab

[Example IDs](../../src/lib/sourcesUsesDecisionExamples.ts),
[service vectors](../../contracts/decision_lab/vectors.json) and the
[walkthrough](../decision-lab/README.md) define six cases. All declare
individual USD, not gallery USD millions.

| Chapter ID / proposed slug | Exact example IDs | Required distinction and visual |
| --- | --- | --- |
| D01 `timing-constrained-funding` | `timing`, `timing-gap` | Rebuild eligible lanes then re-optimize; compare cheap-late and costly-timely allocations, and infeasibility when neither is timely. Lane-exclusion diagram and cost table. |
| D02 `entity-permission-scenarios` | `entities`, `hard-ring-gap` | Reconcile nominal entity ledgers and delivered coverage; a separately dated lane-permission scenario versus aggregate spare capacity and hard-gap withholding. Entity flow diagram. |
| D03 `reservation-frontier` | `frontier`, `hard-frontier` | Shared capacity reservations with scenario recourse, per-target cost decomposition, base priority locks and hard-use guarantees. Cost/coverage frontier plus reservations and per-scenario tables. |

The baseline timing example illustrates annual costs of 0.1 versus 1 USD.
The soft frontier's five target costs are 0.2/0.45/0.7/0.95/1.2 USD/year;
the hard frontier remains 1.2 at every target. These are source-reported
orientation values, not newly reproduced evidence. Chapter production must
independently derive them and capture the exact request and checked response.

## Workflows and end-to-end story

| Chapter ID / proposed slug | Implemented surface / primary source | Quantitative or control lesson |
| --- | --- | --- |
| W01 `source-preflight-and-adapter` | [Source mapping](../SXU_SOURCE_MAP.md), [funding adapter/showcase](../showcase/README.md), native-unit [service fixture](../../contracts/funding_adapter/fixtures/funding-adapter-solve.json) | Trace population counts/totals/digest and mapping to a solve. Cover complete, unit, clock, eligibility, reconciliation and changed-digest examples. READY is not a verified allocation; internal consistency is not origin authentication. |
| W02 `historical-replay` | [Case bundles](../SXU_CASE_BUNDLE.md), [replay tests](../../tests/e2e/sxu-replay-followup.spec.ts), [point-in-time evidence](../../src/lib/sourcesUsesPointInTimeEvidence.ts) | Stored-result checks, input-only load, decision-time/knowledge-cutoff rules and a separate fresh solve; identity chain and timeline. Bundle v1 excludes timing/resilience reports. |
| W03 `controlled-allocation-explanation` | [Capacity explanation](../../src/lib/sourcesUsesExplanation.ts), [showcase](../../src/lib/sourcesUsesPlatformShowcase.ts) | Change one capacity, re-solve, reconcile coverage/cost/flow deltas; alternate optimal lanes limit attribution. Other shock dimensions need their own supported procedure. |
| W04 `platform-showcase` | [Seven-step story](../../src/lib/sourcesUsesPlatformShowcase.ts) and [walkthrough](../showcase/README.md) | Map `adapter`, `payments`, `outage`, `resilience`, `intraday`, `explanation`, `replay` to W01/G06/G08/G09/G11/W03/W02. Show transitions, exports and partial-run failure; never aggregate native USD with USD millions. |
| W05 `signed-export-boundary` | [Decision-lab source boundary](../decision-lab/README.md), [server verifier](../../src/lib/server/signedFundingExport.ts), [tests](../../src/lib/server/signedFundingExport.test.ts) | Explain source/audience/key binding, signature/digest/freshness checks and the default unconfigured UI rejection. Successful signature conformance is test-only with ephemeral keys; no real trust registry is selected. Provenance sequence diagram. |

Evidence/current-plan analysis belongs in G01/G05 and is referenced by W01/W02;
do not author a second conflicting explanation of the same calculations.

## Historical Synthetic PoC

H02, proposed slug `historical-synthetic-poc`, covers the six frozen
[Synthetic PoC definitions](../../src/data/sourcesUsesSynthetic.ts):

| Scenario ID | Existing label | Explanatory calculation |
| --- | --- | --- |
| `base` | Balanced book | Supply/demand, full objective decomposition and idle capacity. |
| `repo-squeeze` | Repo market squeeze | Secured capacity multiplied by 0.55; priority displacement. |
| `haircut-shock` | Haircut shock | Secured haircuts +8 percentage points and securities-lending +4 points; delivered coverage and penalty changes. |
| `margin-surge` | Margin-call surge | CCP margin multiplied by 2.6; binding tiers and revolver draw. |
| `rate-shock` | Unsecured rate shock | Unsecured source rates +150 bp; cost versus priority behavior. |
| `cascade` | Funding cascade | Revolver removed, CP retained at 20%, CCP margin ×2.5; verified diagnostic gap rather than a funding plan. |

Record both lexicographic and weighted modes, default penalties and neutral
stress controls. Extra user-controlled knob settings are optional illustrations,
not additional shipped scenarios or production economics. Preserve the existing
inventory/collateral labels only to explain the historical book. Do not extend
those domains or treat the PoC as a parity target for the workspace service.

## All 17 empty workspace templates

[Workspace templates](../../src/app/sources-uses/WorkspaceTemplates.tsx) create
empty books; their existence does not imply a seeded runnable pack. The mapping
below accounts for each label without inventing scenarios.

| Exact template label | Runbook mapping | Baseline capability status |
| --- | --- | --- |
| Daily funding allocation | G01 | Matching runnable gallery pack. |
| Repo refinancing | G02 | Matching runnable gallery pack. |
| Margin-call coverage | G04 | Matching runnable gallery pack. |
| Funding-cost review | G05 | Matching runnable gallery pack. |
| Payment-day triage | G06 | Matching runnable gallery pack. |
| Liquidity contingency | G07 | Matching runnable gallery pack. |
| Repo/refinancing maturity cliff | G03 | Matching runnable gallery pack. |
| Counterparty outage | G08 | Matching runnable gallery pack. |
| Cost of resilience | G09 | Matching runnable gallery pack. |
| Intraday settlement timing | G11 | Matching runnable gallery pack. |
| Legal-entity ring fence | G10 / D02 | Gallery hard gap and separate decision-lab permission examples. |
| Fund redemption / capital-call coverage | P01 `fund-redemption-capital-call` | Empty template; dedicated demo pack/analytics remain planned in the master. |
| Acquisition / close-day bridge | P02 `acquisition-close-day-bridge` | Empty template; dedicated demo pack/analytics remain planned. |
| Data-quality fire drill | W01; future P03 case expansion | Preflight/rejection controls exist; dedicated fire-drill pack remains planned. |
| Historical replay and audit | W02; future P04 case expansion | Replay controls exist; dedicated audit demo pack remains planned. |
| Why did the allocation change? | W03; future P05 case expansion | Checked capacity explanation exists; comprehensive multi-shock pack remains planned. |
| Multi-currency liquidity visibility | P06 `multi-currency-visibility` | Empty template; separate-book walkthrough/fixtures remain planned. No cross-currency model. |

P01–P06 are coverage reservations and scope notes. They do not enter the runnable
chapter completion count until their underlying cases are separately specified,
implemented and verified under the master's project order. Existing controls
can be documented now without claiming the dedicated future packs are complete.
