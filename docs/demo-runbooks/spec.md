# Specification: quantitative demo runbooks

**ID:** FC-DR-001

**Status:** F00/G01 pilot, G02/G03 refinancing pair, G04 margin-call and G06 payment-day chapters technically implemented;
independent human review, second-reader reproduction and measured rehearsals
remain pending. Remaining chapters are planned.
**Inventory baseline:** `12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`, inventoried 2026-12-01.
G02/G03 use capture baseline `5d8312c4228dd4d0d8d9f381cd3a10c0a8030a58`;
see the [baseline receipt](refinancing-baseline.json). G04 uses
`6086171bccf19c4806b1c736144538791d0dfcae`; see [margin baseline](margin-baseline.json). G06 uses
`73d61d7b899cb9f60ea1ecff8dbbba4bea2194c2`; see [payment baseline](payment-baseline.json).

## Objective and audience

Create a navigable series explaining every existing demo family and scenario
variant from a quant's perspective. The primary reader is a treasury, funding
or risk analyst with basic cash-flow and basis-point knowledge. A presenter
needs a concise business story; a quant reviewer needs equations, assumptions,
independent calculations and traceable results; a UAT reader needs exact steps
and observable failure behavior.

Success means a new reader can answer: What decision does this scenario inform?
Why does the allocation or conclusion change? How were the numbers calculated?
What can the result establish, and which additional evidence would be needed
for a real funding decision?

## Scope and assumptions

The catalogue covers 12 gallery packs and all 36 base/stress/failure books,
six decision-lab examples, six Synthetic PoC scenarios in their available
priority modes, seven platform-showcase steps, and the supporting adapter,
evidence, timing, resilience, explanation and replay workflows. All 17 workspace
templates must be mapped, including those without runnable packs. Counts are
baseline inventory findings, not promises that every existing demo is approved.

The user selected Markdown with embedded images and a 5–10 minute walkthrough
as the presentation depth. Each chapter leads with that walkthrough; detailed
theory, worked calculations and evidence support it below the main narrative.
Remaining assumptions are fictional local data, existing application
functionality and an analyst audience. Future work uses the
[catalogue](catalog.md) and [template](template.md). F00/G01 and the explicitly
requested G02/G03 pair implement these requirements with actual screenshots,
calculations and manifests. Human acceptance remains pending. Other chapters'
evidence remains a future deliverable; see the catalogue for status.

Historical collateral and Synthetic PoC examples may be described as frozen
behavior, including their existing inventory labels. They must be explicitly
marked historical-only. No new collateral, inventory, lot, pledge, valuation
or reuse scenario is authorized. Template-only subjects receive honest scope
notes; missing fixture packs or analytics are not created through this project.
Multi-currency visibility remains separate books with no FX conversion, netting,
hedging, cross-currency funding or aggregate mixed-currency amount.

## Required chapter content

| Requirement | Required content | Review evidence |
| --- | --- | --- |
| DR-01 Business explanation | Audience, decision question, fictional desk/entity situation, why the stress matters, and a 5–10 minute walkthrough. | Reviewer can present the walkthrough in the selected time and state the decision and supported conclusion without reading code. |
| DR-02 Scenario definition | Stable case IDs, base and every shipped variant, exact changed fields, unchanged assumptions, unit, currency, as-of and model family. | Coverage row and source links resolve to pinned inputs. |
| DR-03 Theory and rationale | Variables, constraints, objective sequence, economic intuition, binding constraints and reasons for choosing the scenario. | Equations match the relevant implementation and contract. |
| DR-04 Worked calculations | Input ledger, substituted numbers, intermediate arithmetic, final metrics, deltas and an independent reconciliation. | Executable arithmetic output agrees with raw verified results under declared tolerances. |
| DR-05 Reproduction | Setup, UI entry, explicit load/run actions, observations, exports, repeat/reset instructions and failure recovery. | A second reader can reproduce without undocumented browser state. |
| DR-06 Visual evidence | Real screenshots, a scenario-specific analytical figure, readable tables, captions, alt text and evidence IDs. | Each visual has a purpose and provenance and matches the same run's values. |
| DR-07 Failure and interpretation | Shipped infeasible/rejected/incomplete cases, result withholding, stale-state clearing and supported versus unavailable claims. | Failure screenshots/receipts show actual behavior; diagnostics are not allocations. |
| DR-08 Traceability | Full source revision, contracts, fixture/version identifiers, hashes, commands, versions, capture details, result artifacts and check outcomes. | Evidence manifest links every reported number and capture to its inputs. |
| DR-09 Coverage and lifecycle | Catalogue mapping, chapter status, review date, named review roles and invalidation rules. | No runnable variant or template is silently omitted or mislabeled. |

Do not force a base/stress/failure triplet onto a workflow that has different
shipped cases. For an adapter, rejection examples replace allocation variants;
for a replay, import validation and a separate fresh solve are distinct steps.
Every existing case still needs a coverage entry and an explicit outcome.

## Quantitative contract

The following is the minimum common notation for the workspace v1 model.
Scenario-specific chapters must include additional lane bounds and effective
eligibility from their actual request. Symbols are not a replacement contract.

| Symbol | Meaning and units |
| --- | --- |
| `x_su`, `C_s`, `D_u` | Nominal lane draw, nominal source capacity, use demand; all in the chapter's declared amount unit. |
| `h_s`, `r_s`, `p_u` | Source haircut as a fraction; annual source cost and soft shortfall penalty in basis points. |
| `q_u`, `g_u` | Delivered coverage and uncovered demand, in the same amount unit. |

```text
x_su >= 0; x_su = 0 on effectively denied lanes
sum_u x_su <= C_s
q_u = sum_s (1 - h_s) * x_su
q_u + g_u = D_u; g_u >= 0; g_u = 0 for hard uses
F = sum_s,u x_su * r_s / 10000                 # annual source funding cost
P = sum_soft u g_u * p_u / 10000               # annual shortfall penalty
```

Explain that hard coverage is a feasibility constraint. The workspace minimizes
weighted soft shortfall tier by tier, locks earlier tier optima, then minimizes
source funding cost. Its reported `objective_annual = F + P` is not a substitute
for that lexicographic sequence. For v2 lane-cost experiments, add only explicitly
declared lane charges and identify the different contract; do not silently
apply PoC penalties. See the [workspace formulation](../../services/sources_uses_api/src/sources_uses_api/problem.py),
[optimizer](../../services/sources_uses_api/src/sources_uses_api/optimizer.py) and
[independent browser checks](../../src/lib/sourcesUsesSolver.ts).

Chapter-specific calculations must distinguish:

- Nominal draw, haircut-adjusted delivered coverage, unused nominal capacity,
  hard gap, soft shortfall, funding cost, penalty cost and reported objective.
  A 50 bp annual rate is `50/10000`; USD millions/year and individual USD/year
  remain different units. Percentage-point and relative percentage changes
  must be labeled separately. Zero denominators produce unavailable ratios.
- A current-plan comparison from a proposed-versus-proposed comparison.
  Comparable inputs and priority outcomes are prerequisites for the former.
  Horizon savings use the implemented calendar-day convention; gross absolute
  lane movement includes removed and added legs. Missing movement fees withhold
  net savings; absent qualified benchmarks withhold benchmark attribution.
- Static timing assessment of fixed flows from timing-constrained optimization
  of a new request. For assessment, demand minus timely coverage equals the
  deadline gap, split into late, blocked and unallocated coverage. Sum of
  per-use gaps differs from maximum simultaneous deficit. For optimization,
  derive excluded lanes from arrival/deadline, cutoff and calendar rules before
  solving. Neither is a cumulative cash-recycling model.
- A deterministic retention/reverse-stress grid from a probability forecast.
  Explain selected sources, declared retained fractions, maturity horizon and
  what remains unchanged. Do not interpolate a scenario-loss probability.
- A shared-reservation frontier from separately optimized stress books. Use
  `0 <= y_s <= C_s` and `sum_u x_su,k <= retained_s,k * y_s`; hard demand is
  covered in every declared scenario, non-base soft coverage meets the target,
  and base soft-priority optima stay locked. Cost is annual reservation charge
  plus base drawn funding cost, with no probability-weighted recourse cost.
- Entity input totals from allocation-derived ledgers. Denied cross-entity
  lanes cannot be unlocked by aggregate spare capacity. A separately dated
  permission what-if is a modeled declaration, not legal permission.
- Frozen Synthetic PoC objectives from workspace objectives. The PoC includes
  its own lane/tenor/idle/concentration and other penalties and priority modes;
  copying a book into the workspace does not preserve those economics.

At least one headline metric and one binding-constraint or failure explanation
per scenario must be independently reconstructed from raw inputs/flows. Use
simple arithmetic or a small independent calculation script; calling the same
production helper twice is not an independent check. LP certificates supplement
the reconciliation. Do not promise a unique lane allocation when alternative
optima exist. Shadow prices are conditional on fixed prior tiers and local
perturbations; demonstrate their sign and units before economic interpretation.

Retain unrounded results. Specify absolute/relative tolerances per metric using
the relevant contract/verifier; the capture validator must not weaken them.
Round only display values. Bind comparisons to the same units, input identities,
as-of and intended model; disclose every deliberately changed field.

## Visual and evidence contract

Each numerical runbook needs at least three real UI views: inputs/assumptions,
a verified result or comparison, and a failure/withheld state. Additional
screenshots cover materially different cases rather than repeating a dashboard.
A controls-only chapter instead needs accepted/checked and rejected/unconfigured
views appropriate to its actual behavior; a mocked success must never appear
as an application result.

Each chapter also needs a calculation table and at least one explanatory
visual chosen for the question: source/use flow diagram, eligibility heatmap,
coverage/shortfall chart, cost bridge, deadline timeline, entity ledger diagram,
frontier plot or provenance/replay sequence. Use Mermaid for compact static
process diagrams and deterministic plotting tools for quantitative figures.
Plots read the saved checked numerical artifacts and include units, legends
and an accessible data table. Generated artwork is not a substitute screenshot.
Embed screenshots and figure images inline using relative Markdown image links
to versioned assets, with alt text and captions; do not leave them as download
links alone. The 5–10 minute path selects the essential figures and arithmetic,
with the full derivation and evidence available as supporting sections.

Capture Chromium at 1440×900 for standard desktop evidence; add 390×844 where
the procedure or table behavior needs a mobile explanation. Record actual
browser version, viewport, route, panel, case/variant, capture time and evidence
as-of. Capture after visible completion using semantic selectors and verified
statuses. Use identical units/scales for comparison charts. Crop only for
readability, preserve raw captures, and keep annotations as separate overlays
or diagrams so important warnings remain visible. All linked images must be
opened and visually inspected; clipped tables, illegible text or mismatched
states fail review. Historical shell screenshots are not current demo evidence.

Each `evidence/manifest.json` must record:

- Runbook/scenario IDs, fixture versions and exact relative input/result paths.
- Full source SHA, dirty-tree status, model and schema versions, dependency
  lockfile hashes, Python/NumPy/SciPy and Node/browser versions actually used.
- Currency, amount scale/unit, rate and cost horizons, declared decision as-of,
  evidence clocks and a separate actual run/capture timestamp.
- Configuration/request/analysis identities where supported, SHA-256 checksums
  of every saved input, checked result, calculation output and visual artifact.
- Commands, checks and their actual pass/fail/unrun outcomes; screenshot
  selector/state and caption IDs; review roles, date and unresolved limitations.

The manifest is an audit index, not proof of source authenticity. Keep paths
relative and remove private usernames, home directories, tokens, local service
credentials and session storage. Persist only approved fictional data.
Fixed historical demo clocks must remain fixed; distinguish them from wall-clock
freshness checks on the signed-export boundary. Never renew dates just to make
a rejection disappear.

## Production structure and tooling

Use the layout in [README.md](README.md) and the supplied chapter template.
Stable descriptive slugs identify chapters; scene and figure IDs identify
their evidence. Link local sources relatively; include the inspected full
revision so later readers can retrieve the historical version.

Existing tooling is sufficient: Markdown/Mermaid, Python or Node for arithmetic,
Playwright 1.56.1 for browser evidence and locked npm dependencies. Python
package versions are recorded in each capture; there is no Python lockfile.
The implemented pilot and refinancing pair have focused capture, arithmetic,
plotting and checksum tools listed in their chapters. Collection-wide tooling
generalization remains deferred under T25. Prefer installed tools; justify a
new dependency if an actual need emerges.

Existing commands from the repository root are:

```bash
npm ci
npm run setup:sxu
npm run setup:browser
npm run dev:sxu
npm run docs:check
npm run handoff:status
npm run handoff:history
npm test -- src/lib/sourcesUsesDemoPacks.test.ts src/lib/sourcesUsesDecisionLab.test.ts
npm run test:e2e -- tests/e2e/sxu-demo-gallery.spec.ts tests/e2e/sxu-decision-lab.spec.ts
```

Setup is needed only when the corresponding dependencies are absent. Open
`/sources-uses#workspace` with SIM enabled for fictional workspace examples;
the Synthetic PoC has its separate entry. Playwright starts its own local
service through the existing configuration. [plan.md](plan.md) maps focused
checks to each later authoring slice. These commands are instructions, not
claims of execution by this documentation change.

## Boundaries and acceptance

Always use exact shipped scenarios, fictional records, honest missing-data
states and freshly checked service results for current-result screenshots.
Always distinguish numerical verification, internal reconciliation, signed-key
conformance and authenticated source truth. Existing signed-export success
tests use ephemeral keys; the default UI has no configured real source.
Never embed keys, credentials or invented approvals in documentation.

A separate scoped request is needed for model changes, new demo packs, live
sources/trust selection, production release, QuantMeridian promotion, or new
collateral/inventory capability. Documentation review does not grant any of them.

| Acceptance | Observable completion condition |
| --- | --- |
| DR-AC-01 | Catalogue accounts for all baseline packs/variants, lab examples, PoC cases/modes, showcase steps and 17 templates; historical-only and template-only entries are explicit. |
| DR-AC-02 | Every completed chapter satisfies DR-01 through DR-09, including worked arithmetic and a concise business conclusion. |
| DR-AC-03 | Independent calculations reconcile to saved checked results; diagnostic and invalid outcomes contain no invented allocation or savings. |
| DR-AC-04 | Required screenshots and analytical visuals exist, render legibly and match their manifest, captions, figures and tables. |
| DR-AC-05 | A second reader reproduces one positive and one shipped failure/withheld path per chapter from documented setup and reset steps. |
| DR-AC-06 | Links, evidence paths/checksums and scenario coverage pass validation; domain and numerical/evidence review outcomes are recorded separately. |
| DR-AC-07 | No template-only pack, deferred live source or excluded domain is presented as newly implemented or approved. |

Future chapter status advances through `planned`, `draft`, `numerically-checked`,
`visually-checked`, and `reviewed`. Missing evidence prevents advancement and is
listed explicitly. Changes to inputs, contracts, model/objective, unit handling,
UI steps or evidence rules invalidate the affected checks/captures; update the
catalogue and manifest and rerun only the affected verification. Preserve prior
reviewed receipts as history rather than silently relabeling old evidence.

## Confirmed presentation decisions

The user confirmed Markdown with embedded images as the delivery format and a
5–10 minute walkthrough as the presentation depth. These are selected
requirements rather than open choices. Supporting calculations and evidence
remain required; PDF/HTML exports are outside the agreed deliverable.
