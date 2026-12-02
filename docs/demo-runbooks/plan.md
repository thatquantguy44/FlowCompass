# Production plan: quant demo runbooks

**Status:** T00–T07 technical production is complete. F00/G01 and the explicitly
requested G02/G03 pair, G04 and G06 are ready for owner/domain review, second-reader
reproduction and measured human rehearsals. Pilot acceptance remains open;
the later authoring request does not count as sign-off. Later chapters are planned. [tasks.md](tasks.md) is the task-list target for this work, overriding
the generic `tasks/todo.md` convention to keep the requested package here.
The [master handoff](../handoff.md) owns cross-project priority.

## Authoring decisions

Use one canonical chapter per distinct business/model question, with explicit
subcases for every shipped variant. Reuse shared foundations and link repeated
showcase steps to their detailed chapters. This prevents three entry points
for the same case from producing inconsistent numbers or rationale.

Keep Markdown, exact fictional inputs, checked results, independent arithmetic
and real captures together. Screenshots demonstrate application behavior;
calculation tables and plots explain it. Do not build a publishing site or
change the application merely to make a screenshot easier.

The selected format is Markdown with embedded images, and each chapter's main
walkthrough must fit 5–10 minutes. Place essential images and a concise worked
calculation in that path, followed by supporting derivations and evidence.
Review the walkthrough's timing as part of pilot acceptance.

Each authoring slice finishes one chapter or a small pair of tightly related
chapters, including its calculations, captures, source links and review. Build
one complete pilot before expanding the collection. The user subsequently
requested G02/G03 production while independent pilot acceptance remained pending;
that explicit instruction authorizes this pair without inventing review results.
The later requests for G04 and G06 similarly authorize those chapters without
closing the independent review checkpoints. The G06 request also explicitly
authorizes committing, pushing and creating its PR.

## Dependencies and delivery order

```mermaid
flowchart TD
  A[Confirm inventory and evidence conventions] --> B[Foundations and daily-funding pilot]
  B --> C[Validate pilot and freeze chapter pattern]
  C --> D[Gallery chapters and companion evidence]
  C --> E[Decision-lab chapters]
  C --> F[Preflight, replay and explanation controls]
  D --> G[Seven-step platform narrative]
  F --> G
  E --> H[Collection review and reproducibility]
  G --> H
  C --> I[Historical-only appendices]
  I --> H
```

| Wave | Deliverable | Exit condition |
| --- | --- | --- |
| 0 | Confirm catalogue against the selected source revision; refine any scope/presentation feedback. | Every source ID and template has a destination and explicit status. |
| 1 | F00 foundations and G01 daily-funding pilot, including one complete/partial/mismatched evidence path. | A second reader reproduces base, stress and hard-gap cases; figures and arithmetic match checked outputs. |
| 2 | G02–G11 in task-sized groups: refinancing, priorities/outages, cost/resilience, entity/timing. | All active gallery variants and shipped companions are covered. |
| 3 | D01–D03 timing optimization, entity scenarios and reservation frontier. | Independent derivations explain the different models and verify all six examples. |
| 4 | W01–W03 and W05 controls, then W04 end-to-end narrative. | Rejections, replay freshness, source-unit boundaries and unconfigured trust are visible. |
| 5 | H01/H02 frozen historical appendices; P01–P06 scope notes and final index. | Historical and template-only coverage is complete without new capability claims. |
| 6 | Collection validation and reader walkthrough. | All DR acceptance criteria pass for completed chapters; outstanding entries remain labeled. |

Waves 2–4 can be authored independently after the pilot establishes notation,
units and evidence conventions. The platform narrative follows its component
chapters. Shared catalogue/manifest changes are coordinated sequentially. This
is a dependency plan; authoring authorization covered F00/G01 and subsequently
G02/G03 and later T06 G04 and T07 G06. All retain pending human acceptance. The next planned
authoring task is T08 G07 liquidity contingency, after incorporating review feedback.

## Procedure for each chapter

1. Select the chapter and source revision; enumerate exact cases and expected
   statuses from fixtures/tests. Inspect the relevant contract, model and UI.
   Record known discrepancies as findings, not corrected historical facts.
2. Write the business question, hypothesis and assumptions. List changed versus
   fixed fields and which evidence is supplied, missing or unauthenticated.
3. Save exact inputs and perform fresh local runs. Preserve positive, negative
   and incomplete outcomes separately. Capture raw response/export artifacts
   and the input/response identities before computing explanatory metrics.
4. Reconstruct arithmetic independently. Reconcile source draws, delivered
   coverage, priority outcomes, costs and applicable timing/entity/frontier
   metrics; investigate disagreements before writing a conclusion.
5. Capture the real UI states and generate figures from the saved checked data.
   Add captions with case, unit, assumption change and the decision takeaway.
   Open every image and inspect readability, values and warning visibility.
6. Complete reproduction/reset steps, failure behavior and the 5–10 minute
   walkthrough. Embed images inline, check the presentation timing, and retain
   supporting calculations/evidence below it. Populate checksums and the
   manifest; validate links and scenario coverage.
7. Record domain and numerical/evidence reviews, update catalogue status and
   checkpoint the exact scope. Failed checks or missing capture capability
   leave the chapter draft, with the limitation stated.

For a successful/infeasible gallery comparison, show the successful comparison
and the separate failure result. Do not calculate a cost delta against an
infeasible case. For signature conformance, label test-derived evidence apart
from actual UI captures; the default real-source path stays unconfigured.

## Verification by slice

Documentation-only planning uses `npm run docs:check`, `git diff --check`, and
the required handoff checks; it does not require rerunning unchanged solvers.
During production, use focused existing regressions appropriate to the chapter:

| Chapter group | Existing verification commands from repository root |
| --- | --- |
| Gallery inputs and expectations | `npm test -- src/lib/sourcesUsesDemoPacks.test.ts`; `npm run test:e2e -- tests/e2e/sxu-demo-gallery.spec.ts` |
| Evidence, cost, retention and timing | `npm test -- src/lib/sourcesUsesDemoEvidence.test.ts src/lib/sourcesUsesDailyFundingEvidence.test.ts src/lib/sourcesUsesCostDemoContext.test.ts`; `npm run test:e2e -- tests/e2e/sxu-data-slices.spec.ts tests/e2e/sxu-intraday-demo.spec.ts` |
| Decision lab and numerical service | `npm test -- src/lib/sourcesUsesDecisionLab.test.ts`; `npm run test:python`; `npm run test:e2e -- tests/e2e/sxu-decision-lab.spec.ts` |
| Adapter/showcase | `npm test -- src/lib/sourcesUsesFundingAdapter.test.ts`; `npm run test:e2e -- tests/e2e/sxu-platform-showcase.spec.ts` |
| Replay and explanation | `npm test -- src/lib/sourcesUsesCaseBundle.test.ts`; `npm run test:e2e -- tests/e2e/sxu-replay-followup.spec.ts` |
| Signed-export conformance | `npm test -- src/lib/server/signedFundingExport.test.ts`; default unconfigured browser case in `sxu-decision-lab.spec.ts` |
| Historical PoC and collateral | `npm test -- src/data/sourcesUsesSynthetic.test.ts src/lib/sourcesUsesCollateralDemoEvidence.test.ts`; existing browser checks in `sxu-synthetic-mobile.spec.ts` and `sxu-collateral-demo.spec.ts` |

These commands supplement the independent chapter calculations and visual
inspection. Passing existing tests alone does not validate prose, screenshot
currency or all companion cases. The pilot and refinancing pair
have their own focused capture/calculation/plot/manifest tools and commands in
the chapters. Collection-wide generalization remains deferred under T25. If
implementation code changes become necessary, follow normal project checks.

For every nonempty commit, update the current handoff fields and prepend a
checkpoint, preserve old entries, stage intended files, run
`npm run handoff:refresh`, restage `docs/handoff.md`, then run
`npm run handoff:check` and `npm run handoff:history` before committing.
Unavailable CI, browser execution or real-source evidence is recorded as
unrun/unavailable rather than inferred from local documentation checks.

## Risks and maintenance

| Risk | Mitigation |
| --- | --- |
| Similar names conceal different models or units | Explicit model/unit banner in every chapter and figure; separate gallery, lab and PoC inputs. |
| Historical guide counts or claims drift from code | Use the pinned case registry and fixtures as inventory authority; record discrepancies without editing old handoff entries. |
| Screenshots become stale or show a previous result | Fresh run and visible status wait; input/result hash checks, dirty-tree recording and result-clearing demonstration. |
| Independent calculation repeats the same implementation bug | Reconstruct from input ledgers/flows; use hand-checkable examples and analytical frontier/timing constraints. |
| Alternative optima undermine a flow-change narrative | Explain invariant coverage/cost/priority results and disclose nonunique lane choices. |
| Docs imply authority or real-world source truth | Keep fictional labels, unavailable claims, default unconfigured boundary and historical-only scope explicit. |
| Collection grows faster than evidence can be maintained | Finish/review the pilot, then one bounded chapter slice at a time; defer template-only packs. |

The chapter author maintains its manifest; a domain reviewer checks the business
story and theory, and a numerical/evidence reviewer checks calculations,
reproduction and captures. Record actual reviewers or mark review pending;
do not invent an independent sign-off. Revalidate affected chapters whenever
their source/fixtures, objective, units, contracts or UI procedure changes.
