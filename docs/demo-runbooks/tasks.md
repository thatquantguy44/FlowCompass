# Runbook production tasks

**Status:** T00–T07 technical production is complete: six walkthroughs,
independent calculations, 46 real captures, six figures and manifests. The user
explicitly requested G02/G03 production while Checkpoint A remained open.
Independent domain/reader review and measured human rehearsals remain pending
for all six chapters. The user subsequently requested T06 G04 and T07 G06 with
independent human review still open. Later chapter tasks remain open.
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
| [x] T01 Write foundations F00 | T00 | Explain units, eligibility, coverage, priorities, objectives and model-family differences with a hand-checkable example. | [F00](funding-model-foundations/README.md), shared independent calculations and inspected network figure. |
| [x] T02 Produce daily-funding arithmetic G01 | T01 | Base/stress/failure and complete/partial/mismatched evidence are enumerated; exact requests/results and independent arithmetic reconcile. | [G01](daily-funding/README.md), exact inputs/results for all three books and six companions; nine pilot regression checks pass. |
| [x] T03 Capture/review pilot | T02 | G01 has input, comparison and withheld screenshots, a numerical visual, complete manifest and repeat/reset steps. | Ten real captures/two figures inspected by the authoring agent; 37 file/source checksums per manifest pass. Independent human review remains in Checkpoint A. |

## Checkpoint A: pilot

- [ ] Domain review confirms the decision, rationale, assumptions and conclusion.
- [ ] A second reader reproduces the pilot's positive and failure paths.
- [x] Authoring-agent numerical and visual review confirms unit consistency and checked evidence; independent review remains pending.
- [ ] A human timed rehearsal confirms the selected 5–10 minute presentation depth; current estimates are 7.31 and 8.58 minutes.
- [ ] Record independent feedback and apply it to the pilot/template and authored chapters. The user explicitly authorized G02/G03 and later G04/G06 before closing this checkpoint; that authoring request does not imply acceptance.

## Gallery chapter tasks

Each row is its own task. T04/T05, T06 and T07 were explicitly requested by the user with
Checkpoint A still open; other rows retain that review dependency. Save chapter,
calculation, exact case artifacts, manifest and assets under the catalogue slug;
split a row into dependent arithmetic/capture tasks if it exceeds one session.

| Task | Acceptance | Focused verification |
| --- | --- | --- |
| [x] T04 G02 Repo refinancing | Three books plus complete/missing/mismatched source evidence and declared retention what-if; reconcile replacement coverage. | [G02](repo-refinancing/README.md): 17 paths, nine real views, independent Decimal calculations and 41 checksums; human review pending. |
| [x] T05 G03 Maturity cliff | Reconcile next-day repo and seven-day replacement ladder, selected horizon and zero-retention hard gap. | [G03](repo-maturity-cliff/README.md): 21 paths, nine real views, independent Decimal/date checks and 41 checksums; human review pending. |
| [x] T06 G04 Margin call | Reconcile hard-demand growth and eligibility; explain amount versus late/withheld timing. | [G04](margin-call/README.md): nine paths/captures, independent Decimal/UTC reconstruction and 14 checks; two existing margin browser regressions passed. Human review pending. |
| [x] T07 G06 Payment triage | Explain hard-use preservation and tier-2 before tier-3 coverage; independently reconcile deadline gaps. | [G06](payment-day-triage/README.md): nine paths/captures, independent Decimal/UTC priority and timing checks, 19 tests and three existing gallery/timing browser regressions; human review pending. |
| [ ] T08 G07 Liquidity contingency | Reproduce declared source reduction, companion maturity gates and every shipped reverse-stress-grid cell. | Contingency helper tests and relevant data-slices cases; grid reconciliation. |
| [ ] T09 G08 Counterparty outage | Reconcile removed capacity, per-use shortfall and attribution without inferring an actual event. | Outage helper tests and gallery/data-slices cases. |
| [ ] T10 G05 Funding cost | Derive annual source cost, current-plan comparability and gross movement; missing fee withholds net savings. | Cost context/expectation checks and data-slices cases. |
| [ ] T11 G09 Cost of resilience | Derive mix/cost/capacity deltas and one-day line-loss outcomes; distinguish the optimized frontier. | Cost-resilience helper tests, gallery and data-slices cases. |
| [ ] T12 G10 Entity ring fence | All three books, denied lanes and entity-specific hard gap reconcile despite aggregate capacity. | Gallery ring-fence cases and independent entity ledger. |
| [ ] T13 G11 Intraday settlement | Explain equal amount coverage but late stress funding; complete/missing/mismatched timing and gap decomposition. | Intraday tests and browser cases; independent arrival/deadline table. |

## Checkpoint B: gallery groups

After each two or three chapter tasks, review those chapters before continuing.
G02/G03 technical authoring is complete; independent domain/reader review and
measured 5–10 minute rehearsals remain open. Their estimates are 7.98/8.15 minutes. G04/G06 authoring is also complete
with estimates 8.26/8.10 minutes; independent human reviews remain pending.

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
| [ ] T25 Collection evidence tooling decision | T03 | Review collection-wide needs after the pilot. The pilot already uses `verify_pilot.py` because two manifests share evidence and repeat checksum/case-coverage checks. | Pilot tests detect changed checksum, missing asset and omitted case. Wider generalization remains deferred. |
| [ ] T26 Collection review | Completed chapter tasks | DR-AC-01–07 have an explicit outcome; incomplete chapters stay pending and all published-in-repository claims are supported. | Documentation/link and evidence checks, rerun affected calculations, open all figures, sample reader walkthrough; index/review receipt. |

Optional PDF/HTML exports, dedicated template-only demo packs, live-source
selection and QuantMeridian promotion are outside this task list. No remote
publication or approval is implied by completion of repository documentation.
