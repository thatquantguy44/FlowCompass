# Exact-case optimality arguments

These arguments are solver-free anchors for the eight frozen-rule cases.
Amounts are individual USD and annual charges are USD/year. Fixture inputs are
in `validation/sxu/cases.json`; exact expectations use `fractions.Fraction` in
`validation/sxu/exact.py`. Neither reads production outputs.

| Case | Feasibility and optimality argument |
| --- | --- |
| MV-CASE-001 | The late C lane is unavailable before noon. Only B can fund 100 timely, so B=100 is forced and cost is 100×100/10000=1. Amount-only C=100 costs 0.1 and no source is cheaper. |
| MV-CASE-002 | Arrival at the deadline is allowed. C=100 meets demand, and its 10-bps cost is a lower bound on every eligible unit. Timed optimum is 0.1. |
| MV-CASE-003 | Total possible coverage is at most 90, below hard demand 100. The original LP is infeasible. Using all 90 and a diagnostic hard gap of 10 attains the minimum possible diagnostic gap. |
| MV-CASE-004 | Hard demand consumes 60 of capacity 100. At most 40 remains for tier 2, and all 40 is eligible; therefore its minimum shortfall is 40. Locking that optimum leaves zero coverage for tier 3 and shortfall 80. The much larger tier-3 penalty cannot change an earlier lexicographic optimum. |
| MV-CASE-005 | Denied transfers isolate A and B. A draws 40 and leaves 80 idle. B covers at most 30 of demand 70, attaining gap 40. Allowing A→B in a separate scenario makes aggregate demand 110 coverable by A alone; full soft coverage is then feasible and its optimum gap is zero. No unique source mix is asserted. |
| MV-CASE-006 | Let t be target percent (0..100), equal numerically to required loss coverage for demand 100. The loss requires y_B≥t. Base full coverage requires x_C+x_B=100 and y_C≥x_C, y_B≥x_B. Objective is .001y_C+.01y_B+.001x_C+.01x_B. With z=x_B and y_B≥t, cost is at least .2+.01t+.008z. C reserve/draw 100, B reserve t and base B draw zero attain .2+.01t, proving optima .2/.7/1.2. |
| MV-CASE-007 | At target 50, .5y_B≥50 forces y_B=100. The MV-CASE-006 lower bound with B reservation 100 is attained by C reserve/draw 100, giving 1.2. At target 100 the same inequality forces y_B≥200, exceeding its 100 capacity, so the point is infeasible. |
| MV-CASE-008 | Hard demand forces total draw 100. Every unit costs .01; all feasible splits have cost 1. Matching a particular split would add a rule not present in the model. |

For MV-CASE-006, the lower bound uses y_C≥100−z and y_B≥t; it remains valid
when y_B must also exceed z. It is tight at z=0 and y_B=t. The backup-only
reservation/base-draw alternative is therefore not a cheaper hidden solution.

These arguments establish selected expectations for the tiny fixtures. The
independent dense formulation and constraint checks cover the complete fixture
solutions. They do not establish solver-engine independence or general scale
qualification.
