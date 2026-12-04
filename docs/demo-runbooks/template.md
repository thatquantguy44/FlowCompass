# Runbook authoring template

**Template only:** This file defines chapter structure. It contains no captured
scenario evidence or completed review. Replace authoring instructions with
actual scenario content in each future chapter; do not leave placeholders in
a chapter marked reviewed.

## Chapter identity

Record chapter ID/title, catalogue slug, chapter status, author/review roles,
full source SHA, model/contract versions and fixture IDs/versions. State whether
the chapter is active funding documentation, historical-only or template-only.

Place a visible banner declaring fictional data, currency, amount unit/scale,
annual cost units and fixed decision/evidence as-of. State actual run time
separately. Include links to inputs, results, calculation script and manifest.
Deliver this chapter as Markdown with embedded screenshots and figure images
using relative asset paths, alt text and captions.

## 1. Business decision and presenter story

Explain the fictional desk's problem in one paragraph. Name the obligation,
funding choice and constraint that make the example useful. State the decision
question and the limited conclusion supported by the model.

Give a five-to-ten-minute presenter sequence: premise → input change → predicted
mechanism → observed checked result → interpretation → next evidence needed.
Include audience prerequisites and a short glossary for unfamiliar terms.
Keep this main walkthrough within 5–10 minutes, embedding the essential images
and concise arithmetic in its reading path. Put full derivations, reproduction
details and evidence in the supporting sections below. Record the actual timing
check when performed; until then, mark the timing unverified.

## 2. Scenario map and assumptions

Use a table with source case/variant ID, business hypothesis, changed inputs,
fixed inputs, expected status and observed status/evidence ID. Cover every
shipped variant and companion, including incomplete, mismatched or rejected
inputs. Mark an observation unrun until it has actual evidence.

Explain why each stress was selected, how it isolates a mechanism, and which
assumptions prevent extrapolation. List source availability, eligibility,
priority, rates, timing and permissions as explicit declarations where relevant.

## 3. Input ledger

Show sources with nominal capacities, rates, haircut factors and entities;
uses with demand, hard/soft policy and priority; and allowed/denied lanes.
Include applicable timing, current-plan, maturity, reservation or permission
inputs separately. Reference exact saved JSON rather than transcribing an
incomplete subset as if it were the complete request.

List units and clocks beside each table. Explain missing fields and their
effect. Include an input/assumption screenshot with figure ID and caption.

## 4. Theory and model

Define only the variables and equations needed by this case. Explain constraints
before the objective, hard infeasibility before soft priorities, and the final
cost stage after priority locks. Identify the exact model family and contrast
other models only where necessary to prevent misinterpretation.

Explain the binding source/lane/use constraint, or the evidence rule that
withholds a conclusion. Discuss alternative optima and conditional duals only
when used in the argument. Link the implementation and contract at the recorded
revision and the shared foundations.

## 5. Worked calculations and independent check

Show formula → substituted inputs → intermediate result → final unit. For each
case provide source draw/idle, delivered coverage, hard/soft shortfall and cost
components as applicable. Include a base-versus-stress delta table only for
comparable verified outcomes. Diagnostics get their own table and label.

Reconstruct at least one headline metric and one binding constraint/failure
independently. State the script's executable command, inputs/outputs, precision
and absolute/relative tolerance rule. Preserve unrounded machine outputs.
Explain any nonunique flows; reconcile invariant totals rather than inventing
a unique allocation. Never derive a funding or savings claim from a failed run.

## 6. Reproduce the application walkthrough

Write numbered steps from clean setup to the exact UI entry and case selection.
State SIM state, explicit load/run actions, semantic control names, completion
indicators, expected observations and exports. Explain when a new workspace copy
is created and how to reset or repeat without a stale prior result.

Include a verified-result/comparison screenshot and connect its displayed values
to the worked table. A workflow-only chapter uses the actual checked state;
it must not invent an allocation to fill this section.

## 7. Failure, incomplete evidence and recovery

Run shipped negative cases. Explain infeasible versus invalid, unavailable,
unverified, stale and incomplete outcomes where they occur. Show withheld
results and what action can restore a valid analysis. Capture a real negative
state and state which earlier artifacts are cleared or remain historical.

## 8. Interpretation and supporting visual

Explain why the observed result follows from the model and input change.
Provide a scenario-specific plot or diagram, with an adjacent accessible table
for quantitative values. Name its source artifact and generation command.

State the business takeaway, plausible reader misinterpretations and what
additional evidence or model capability would be needed to go further.
Separate numerical feasibility from timing, origin, legal rights and execution.
For historical-only examples, restate the boundary on new capability work.

## 9. Evidence and reproducibility receipt

Link every input, checked response, export, calculation output and image using
relative paths. Record manifest/checksum verification, actual commands and
outcomes, environment, input identities, browser/viewport and capture states.
Caption each image with case, key assumption, units and takeaway; supply alt
text. Record image inspection and any layout or execution limitation.

Include an evidence table: evidence ID → claim/metric → input/result path →
calculation or capture ID → actual validation outcome. Keep fixed analysis
clocks distinct from current wall-clock validation.

## 10. Review and maintenance

Record domain, numerical/evidence and visual review results with actual dates
and reviewer identities/roles, or mark them pending. List open defects and
unrun checks. Map DR-01–09 and DR-AC-01–07 to this chapter's evidence.

State which code/contract/fixture/UI changes invalidate the chapter, and link
its dated change record. A reviewed document must have no missing required
assets, unresolved numerical discrepancy or unsupported approval claim.
