# Independent model validation decisions

Recorded on 2026-12-02 from the FlowCompass discussion. The user selected:

> Validate the existing rules first. Record economic-policy concerns separately
> so validation does not quietly redesign the model.

> Build a separately coded formulation and small exact/hand-calculated cases.
> Retain HiGHS initially; this establishes formulation independence, not
> solver-engine independence.

The user then requested: “Please record these.” This document records that
scope and the concrete approach discussed. It does not report a newly executed
validation suite or approve a model change, production use or source integration.
The [master handoff](../handoff.md) remains the owner of current pickup order.

Implementation follow-up: the [validation runner and evidence](README.md) implement
this recorded scope. The decisions and original planning statements below retain
their dated meaning; execution results are recorded separately.

## Baseline and decision status

The implementation baseline is PR #22, implementation commit
`1ffa69d6c45b5524afe63336b35b96d7762a1219`, merged into main as
`12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`. The existing
[decision-lab specification](../decision-lab/spec.md) and
[design](../decision-lab/plan.md) define the rules being checked.
A later behavioral revision must identify a new validation baseline explicitly.

| ID | Status | Recorded decision |
| --- | --- | --- |
| MV-DEC-001 | ACCEPTED | Freeze the current rules for this validation slice. Separate implementation correctness from economic-policy suitability. |
| MV-DEC-002 | ACCEPTED | Build a separately coded reference formulation plus small exact/hand-calculated cases. Retain SciPy/HiGHS initially. |
| MV-DEC-003 | RECORDED APPROACH | Compare feasibility, priority outcomes and optimal objective values. Different allocations within an equivalent optimal solution set are acceptable. |
| MV-DEC-004 | PROVISIONAL RECOMMENDATION | Initially retain existing tolerances and record absolute residuals in original input units. Any proposed tolerance change needs its own justification and review. No new numerical threshold is accepted here. |
| MV-DEC-005 | OPEN | Representative workload profiles, benchmark sampling/hardware and latency gates remain to be settled. Earlier suggested profiles and latency targets are proposals, not accepted performance promises. |

## Frozen rulebook

These rules form the reference model's specification for this slice. Finding a
defect against them does not authorize changing the rules to match the defect.

| ID | Area | Rule to validate |
| --- | --- | --- |
| MV-RULE-001 | Base allocation | Cover hard uses; minimize weighted soft shortfall lexicographically by priority tier; then minimize funding cost subject to the priority optima. |
| MV-RULE-002 | Timing | A source must be available on or before the use deadline and pass the declared calendar/cutoff rules. Original capacity, eligibility and per-ticket limits still apply. Each unit of funding is used at most once; no cash recycling is modeled. |
| MV-RULE-003 | Entity permissions | Cross-entity funding requires an explicitly allowed lane. Spare capacity never grants a transfer permission. Currency mismatches remain ineligible. |
| MV-RULE-004 | Common reservations | At each frontier target, one reservation vector supports every declared loss scenario. Allocation recourse may differ between scenarios. |
| MV-RULE-005 | Hard uses under stress | Every hard use is fully covered in every scenario, including when the soft-use target is zero. |
| MV-RULE-006 | Soft uses under stress | Each soft use receives at least the specified target percentage in each non-base loss scenario. This is a per-use floor, not a replacement priority optimization. |
| MV-RULE-007 | Frontier objective | Minimize annual reservation charges plus base-case drawn funding cost. Declared reservation charges are additional to drawn funding charges. No scenario probabilities or stress-draw costs enter this objective. |
| MV-RULE-008 | Base priorities in the frontier | Preserve the original base weighted-shortfall optimum for each tier. Individual flows and coverage within an equally optimal tier may change. |
| MV-RULE-009 | Interpretation | Stress allocations are feasibility witnesses for the reservation plan. They do not establish an optimal crisis funding order, actual availability, settlement or authenticated transfer authority. |

Existing contracts, native-unit interpretation, numerical admission limits,
rejection behavior and legacy v1/v2 behavior remain the baseline. Timing,
permission changes and the frontier remain separate comparisons in the current
model. Joint timing/entity/resilience optimization is outside this slice.

## Economic-policy concerns ledger

These are open design questions, not selected changes. Agreement between the
reference and production formulations does not resolve them.

| ID | Concern | Current interpretation | Treatment |
| --- | --- | --- | --- |
| MV-POL-001 | Should stress-scenario draw costs influence reservation choices? | Only reservation charges and base-case draws are priced. | Record a future objective-design question; do not add expected/worst-case stress costs during validation. |
| MV-POL-002 | Should stress allocation follow priority tiers rather than common per-use floors? | Hard uses remain full and every soft use has its target floor. | Record a future service-policy question; do not change crisis allocation semantics. |
| MV-POL-003 | Are reservation charges genuinely additional to funding charges? | Charges are additive under the declared model inputs. | Validate the additive calculation; separately flag any ambiguity in mapping real fee quotes. No real source is selected. |
| MV-POL-004 | Should equivalent optima have deterministic allocations? | Equivalent allocations may differ. | Validate constraints and objective/priority outcomes. Tie-breaking needs a separately scoped product/model decision. |

A disagreement with a frozen rule is an implementation/contract/numerical finding
to investigate. An outcome that both formulations reproduce but the desk finds
undesirable belongs in this policy ledger. Policy decisions need their own dated
record and separately scoped implementation; do not overwrite this record to
imply that validation accepted a different model.

## Reference formulation independence

The reference should consume raw fixture inputs and derive its own variables,
constraints, effective eligibility, timing exclusions, priority stages and
objective. In particular, it must compute its own base priority optima instead
of taking production's reported stage values as truth.

The reference formulation must not import or call the production sparse builder,
compatibility helpers, timing transformations, frontier formulation, or numerical
and business verifiers. The comparison harness may call the public production
entry point to obtain the other result; that call must remain outside reference
construction and reference checks.

Shared input contracts and SciPy/HiGHS are permitted boundaries. They are shared
dependencies and therefore remaining common-mode risks. Agreement establishes
formulation independence, not solver-engine independence. A second solver engine
is not required by this recorded slice. Tiny exact rational/hand calculations
provide additional anchors that do not depend on an LP solver.

The harness should compare:

- Feasible versus infeasible classification for mathematically valid cases.
- Every hard constraint and declared loss-coverage floor in original units.
- The lexicographic vector of weighted priority optima.
- Cost components and the final optimal objective.
- Scenario reservations and allocations against independently derived capacity,
  eligibility and coverage constraints.

It should not require identical flows, reservation quantities or per-use soft
shortfalls where multiple equally optimal solutions exist. Invalid inputs and
published unsupported numerical ranges require their declared rejection outcome;
they must not be mislabeled as mathematically infeasible.

## Planned exact-case catalog

All cases below are synthetic individual USD with annual costs. Unless stated
otherwise, funding is same-currency, within one entity, with explicitly allowed
lanes, zero haircut and no per-ticket maximum/minimum or lot restriction.
These are expected mathematical results, not new execution evidence.

| ID | Case | Inputs and expected result |
| --- | --- | --- |
| MV-CASE-001 | Timely alternative | Hard demand 100 due at noon. Two sources each have capacity 100: cheap funding at 10 bps arrives at 13:00; backup at 100 bps arrives at 11:00. Amount-only cost is 0.1; timed cost is 1 using the backup. |
| MV-CASE-002 | Exact deadline | Move the cheap arrival in MV-CASE-001 to exactly noon. It becomes eligible and timed cost is 0.1. |
| MV-CASE-003 | Hard capacity gap | One source with capacity 90 against hard demand 100: infeasible; no valid allocation. A separately verified minimum-hard-gap diagnostic should show 10. |
| MV-CASE-004 | Priority competition | Capacity 100, hard demand 60, tier-2 soft demand 80 and tier-3 soft demand 80. Remaining coverage is 40 for tier 2 and zero for tier 3, even when the lower tier has a much larger positive penalty. |
| MV-CASE-005 | Entity ring fence | A has capacity 120 and own hard demand 40. B has capacity 30 and soft demand 70. Denied cross-entity lanes leave A idle 80 and B shortfall 40. Only a separate explicit allowed-lane scenario can remove the B gap; its flows may reoptimize. |
| MV-CASE-006 | Shared reservation frontier | Use the two-source definition below. Targets 0%, 50%, 100% have optimal costs 0.2, 0.7, 1.2. |
| MV-CASE-007 | Partial retention | In the loss scenario of MV-CASE-006, retain only 50% of backup. A 50% soft-coverage target requires reserving 100 backup and has optimal cost 1.2. A 100% target is infeasible at that capacity. |
| MV-CASE-008 | Equivalent optima | Two eligible sources each have capacity 100 and cost 100 bps; hard demand is 100, with no other differences. Any feasible split totaling 100 has cost 1. Compare objective and constraints without imposing a particular split. |

For MV-CASE-006, source C has capacity 100, draw cost 10 bps and reservation
charge 10 bps. Source B has capacity 100, draw cost 100 bps and reservation
charge 100 bps. Soft demand is 100 and both lanes are allowed. The base retains
both sources in full; the loss scenario retains C at zero and B in full. Base
priority optimization requires full coverage. For reserved amounts y and base
draws x, the frontier objective is:

```text
(10*y_C + 100*y_B + 10*x_C_base + 100*x_B_base) / 10000
```

Reserving C=100, drawing C=100 in the base, and reserving B=0/50/100 for the
three loss targets gives the expected 0.2/0.7/1.2 cost sequence. The reference
must establish optimality, not merely show that these plans are feasible.

## Finding classification and numerical follow-up

Record each discrepancy with the exact input, baseline revision, reference
revision, dependency versions, expected rule and numerical residuals. Classify it
as an implementation defect, input-contract defect, numerical ambiguity,
equivalent optimum or economic-policy concern. Keep failed cases as regression
fixtures after resolution. A production/reference disagreement cannot be closed
by regenerating expected outputs from production.

The initial recommendation is to retain existing tolerances and report absolute
errors in original input units alongside relative/normalized errors. A detailed
comparison policy, borderline-disagreement treatment and any new monetary or
coverage tolerance remain open. Do not loosen a tolerance solely to make a case
pass. Findings may motivate a separately reviewed fix while preserving the frozen
rules; policy redesign is recorded separately.

## Coverage Gaps

The new reference formulation, extended exact cases and larger seeded scenario
catalog are not implemented by this documentation change. Full decision-study
scale testing and representative workload/latency decisions remain open. Existing
regression tests are prior evidence, not proof that these new checks have run.

## Validation Integrity

Use fixed synthetic inputs, clocks and recorded random seeds for future cases.
These are deterministic optimization checks, not a forecasting/backtest study;
no predictive train/test split or investment-performance significance is claimed.
Exact-case expectations must be established independently of production output.
Shared solver-engine and contract dependencies must remain disclosed.

## Pass/Fail Summary

The decisions and planned cases are recorded. No new model-validation pass,
scale qualification, operating envelope or production readiness is asserted.
The immediate implementation deliverables are the reference formulation,
comparison harness, exact-case fixtures and discrepancy report, all traceable
to the frozen rulebook and this baseline.
