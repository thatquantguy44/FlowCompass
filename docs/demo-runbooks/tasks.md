# Runbook production tasks

**Status:** The user authorized T00–T03, the foundations/daily-funding pilot.
T00 is complete and T01–T03 are in progress. Later chapter tasks remain open.
This documentation slice adds no new model behavior, fixture packs, source
selection or publication authority.

Each chapter uses [template.md](template.md) and DR-01–DR-09. A chapter objective
includes its narrative, independent calculation, input/result evidence and
assets. Execute each objective as subtasks of at most five changed files,
including the handoff; do not batch an entire chapter's artifacts into a task
that exceeds that bound. Use the following repeatable dependency sequence:

1. `Tnn.I.<case>`: Save one case's exact input and checked result (plus handoff).
   Repeat for each shipped variant/companion; preserve the case's unit and ID.
2. `Tnn.C`: Write independent arithmetic, its output and the chapter draft
   (plus handoff). Split by case if that would exceed five files.
3. `Tnn.V.<view>`: Capture one UI view or generate one figure, update its
   manifest and caption in the chapter (plus handoff). Repeat as needed.
4. `Tnn.R`: Review the completed evidence and update chapter, manifest and
   catalogue status (plus handoff). This depends on all case/capture subtasks.

For every slice, verification includes documentation links, manifest checks,
appropriate focused regressions, image inspection and the handoff workflow.

| Task | Depends on | Acceptance | Verification / expected files |
| --- | --- | --- | --- |
| [x] T00 Confirm production baseline | None | Recheck all IDs/counts and companion cases at the selected full SHA; resolve review feedback on this proposal. | Confirmed unchanged application scope and pinned daily identities/companions in `pilot-baseline.json`; format/depth choices are recorded in the spec. |
| [ ] T01 Write foundations F00 | T00 | Explain units, eligibility, coverage, priorities, objectives and model-family differences with a hand-checkable example. | Independently reconcile equations to service source; chapter, calculation and illustrative constraint/flow figure. |
| [ ] T02 Produce daily-funding arithmetic G01 | T01 | Base/stress/failure and complete/partial/mismatched evidence are enumerated; exact requests/results and independent arithmetic reconcile. | Gallery and evidence focused tests; G01 chapter/calculation, inputs and checked results. |
| [ ] T03 Capture/review pilot | T02 | G01 has input, comparison and withheld screenshots, a numerical visual, complete manifest and repeat/reset steps. | Run documented UI paths, inspect assets, reproduce arithmetic; assets/manifest and catalogue status. |

## Checkpoint A: pilot

- [ ] Domain review confirms the decision, rationale, assumptions and conclusion.
- [ ] A second reader reproduces the pilot's positive and failure paths.
- [ ] Numerical and visual review confirms unit consistency and checked evidence.
- [ ] Incorporate feedback into the template before producing later chapters.

## Gallery chapter tasks

Each row is its own task. All depend on T03 and Checkpoint A. Save chapter,
calculation, exact case artifacts, manifest and assets under the catalogue slug;
split a row into dependent arithmetic/capture tasks if it exceeds one session.

| Task | Acceptance | Focused verification |
| --- | --- | --- |
| [ ] T04 G02 Repo refinancing | Three books plus complete/missing/mismatched source evidence and declared retention what-if; reconcile replacement coverage. | Demo/evidence tests; gallery and data-slices browser cases. |
| [ ] T05 G03 Maturity cliff | Reconcile next-day repo and seven-day replacement ladder, selected horizon and zero-retention hard gap. | Pack expectations and relevant gallery/data-slices cases. |
| [ ] T06 G04 Margin call | Reconcile hard-demand growth and eligibility; explain amount versus late/withheld timing. | Gallery and data-slices tests plus independent deadline arithmetic. |
| [ ] T07 G06 Payment triage | Explain hard-use preservation and tier-2 before tier-3 coverage; independently reconcile deadline gaps. | Gallery and timing checks; priority and deadline tables. |
| [ ] T08 G07 Liquidity contingency | Reproduce declared source reduction, companion maturity gates and every shipped reverse-stress-grid cell. | Contingency helper tests and relevant data-slices cases; grid reconciliation. |
| [ ] T09 G08 Counterparty outage | Reconcile removed capacity, per-use shortfall and attribution without inferring an actual event. | Outage helper tests and gallery/data-slices cases. |
| [ ] T10 G05 Funding cost | Derive annual source cost, current-plan comparability and gross movement; missing fee withholds net savings. | Cost context/expectation checks and data-slices cases. |
| [ ] T11 G09 Cost of resilience | Derive mix/cost/capacity deltas and one-day line-loss outcomes; distinguish the optimized frontier. | Cost-resilience helper tests, gallery and data-slices cases. |
| [ ] T12 G10 Entity ring fence | All three books, denied lanes and entity-specific hard gap reconcile despite aggregate capacity. | Gallery ring-fence cases and independent entity ledger. |
| [ ] T13 G11 Intraday settlement | Explain equal amount coverage but late stress funding; complete/missing/mismatched timing and gap decomposition. | Intraday tests and browser cases; independent arrival/deadline table. |

## Checkpoint B: gallery groups

After each two or three chapter tasks, review those chapters before continuing.

- [ ] Each completed pack includes all three variants and every shipped companion.
- [ ] No cost comparison uses an infeasible result; plots use checked saved data.
- [ ] Model, units, clocks, claims and screenshots remain internally consistent.

## Decision and control chapter tasks

Each row below is one authoring slice with the same file layout and scope limit.

| Task | Depends on | Acceptance | Verification |
| --- | --- | --- | --- |
| [ ] T14 D01 Timing optimization | T13 | Derive excluded lanes for both examples, costlier timely alternative and withheld infeasible result; distinguish static assessment. | Decision vectors, service/browser checks and independent time/cost calculation. |
| [ ] T15 D02 Entity permission scenarios | T12 | Reconcile both examples, input versus allocation-derived values and separately dated permission results. | Decision vectors/service/browser tests and entity totals. |
| [ ] T16 D03 Reservation frontier | T01, T03 | Derive all five targets for both examples, shared reserves, recourse, base priority locks and cost components. | Analytical cost derivation, service/browser checks and data-backed frontier plot. |
| [ ] T17 W01 Preflight/adapter | T03 | Explain normalized lineage/counts/totals/digest, native units and all shipped rejection examples; readiness remains separate from solve verification. | Adapter/source-map tests, showcase/data-slices browser paths and independent population totals. |
| [ ] T18 W02 Replay | T17 | Trace identities, point-in-time rules, tamper rejection, input-only load and fresh solve; retain historical/current distinction. | Bundle/replay tests and fresh browser reproduction; checksum/timeline evidence. |
| [ ] T19 W03 Capacity explanation | T09 | Show one changed capacity and reconcile flow/coverage/cost deltas; disclose alternative optima and unsupported shock generalization. | Explanation helper checks and showcase browser path with independent deltas. |
| [ ] T20 W05 Signed-export boundary | T17 | Document default unconfigured rejection and test-only signature/binding/freshness conformance; no real source or key introduced. | Signed-export tests and unconfigured decision-lab browser case; clearly labeled test receipts. |
| [ ] T21 W04 Platform story | T07, T09, T11, T13, T17–T19 | All seven steps link to their detailed chapters; reproduce exports, unit boundaries and partial-run failure behavior. | Full showcase browser path and cross-chapter value comparison. |

## Checkpoint C: decision and control groups

Review after each two or three completed tasks.

- [ ] All six lab examples retain their individual-USD declaration.
- [ ] Timing, permission and frontier results are not silently combined.
- [ ] Reconciliation/signatures/hashes are not described as proof of balances,
  legal rights, settlement, or a real configured source.

## Historical coverage and collection completion

| Task | Depends on | Acceptance | Verification / expected files |
| --- | --- | --- | --- |
| [ ] T22 H01 Frozen collateral example | Checkpoint A | Document existing three books and existing complete/incomplete evidence only; retain historical-only boundary. | Existing collateral tests and captured behavior; H01 chapter/artifacts. |
| [ ] T23 H02 Frozen PoC | T01, T03 | All six scenarios in both priority modes, neutral knobs and default penalty terms are traceable; no workspace-parity assertion. | Synthetic tests and independent objective/decomposition checks; split arithmetic/captures by scenario if needed. |
| [ ] T24 Template coverage notes | T00 | All 17 templates remain mapped; P01–P06 explicitly identify missing dedicated packs and separate future prerequisites. | Compare template labels and master priorities; catalogue/index only, no fabricated numerical examples. |
| [ ] T25 Evidence tooling decision | T03 | Identify any remaining manifest/coverage gaps; implement a small helper only if repeated manual checks justify it. | If added, demonstrate detection of a changed checksum, missing asset and omitted case; helper plus focused tests. Otherwise document manual checks. |
| [ ] T26 Collection review | Completed chapter tasks | DR-AC-01–07 have an explicit outcome; incomplete chapters stay pending and all published-in-repository claims are supported. | Documentation/link and evidence checks, rerun affected calculations, open all figures, sample reader walkthrough; index/review receipt. |

Optional PDF/HTML exports, dedicated template-only demo packs, live-source
selection and QuantMeridian promotion are outside this task list. No remote
publication or approval is implied by completion of repository documentation.
