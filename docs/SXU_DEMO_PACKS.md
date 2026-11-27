# SXU fictional demo packs and guided comparisons

**Scope:** FlowCompass follow-up after the accepted current-state UAT candidate.
This work adds reproducible fictional workspace books and a guided comparison
of their verified service solves. It does not change optimization rules,
versioned solve contracts, the portable manifest, or QuantMeridian integration.

## Use cases

Each pack asks one funding question and has three explicit variants: a base
book, a changed-assumption stress book, and a hard-funding-gap book. Inputs are
fictional and opt in. Starting an existing workspace template continues to
create an empty book with no inferred eligibility or market data.

| Pack | Decision question | Comparison emphasis | Further evidence needed for a real decision |
| --- | --- | --- | --- |
| Daily funding allocation | Can declared funding sources cover the prioritized obligations? | Capacity, eligibility, and hard-use shortfall. | Dated source capacity, obligation, rate, and eligibility records. |
| Repo refinancing | How does loss of a repo source change eligible funding coverage? | Source capacity and replacement funding. | Contractual maturity, renewal terms, counterparty, and available capacity. |
| Margin-call coverage | Does the modeled book cover a larger margin obligation? | Obligation amount and any hard funding gap. | Payment deadline, source availability, cutoff, and calendar evidence before a timely-coverage claim. |
| Funding-cost review | How do declared source rates change the verified proposed allocation and annual modeled cost? | Source-cost assumptions and verified comparison. | A comparable current plan, movement fee, dated firm terms, and qualified benchmark before a savings claim. |

The gallery uses the workspace's verified continuous LP service. The browser
Synthetic PoC has a different objective and can return a different allocation;
its result is not a parity target for these packs. A verified LP result checks
the model's numerical and contract rules, not the origin of supplied data.

## Required behavior

1. Pack and variant IDs, assumptions, changed inputs, and expected solve
   statuses are versioned. The [pinned expectations](../src/lib/sourcesUsesDemoExpectations.json)
   record every configuration/request hash and the observed service status,
   coverage, demand, annual source cost, or hard gap for all twelve books.
   Deliberate case-input changes require a demo-pack version bump and reviewed
   replacement expectations. Loading makes a fresh editable copy; it never
   overwrites an existing book or happens automatically.
2. Every source, use, and explicit compatibility rule in a pack carries SIM
   provenance. Each book uses one currency and native units, and every allowed
   source-to-use pair is stated rather than inferred.
3. The guided run solves the selected base and variant separately. It shows
   their statuses and request identities, and computes coverage or cost deltas
   only when both results are optimal and independently verified. A failed,
   infeasible, unavailable, or stale run shows no allocation or comparison
   claim. Changing the pack or variant invalidates the prior comparison.
4. A comparison can be exported with the pack version, selected assumptions,
   a decision checklist, configuration/request hashes, statuses, and only those
   values justified by the verified results. The checklist states what the
   static solve supports, which evidence-bound claim is unavailable, and which
   existing workspace panel handles the next analysis. The export remains a
   fictional analysis record, not a funding instruction.
5. The gallery is unavailable while SIM is off. The existing empty workspace
   templates and imported user books retain their current behavior.

## Production-data boundary

Future source-system mapping should target the existing configuration,
`sxu-context/1` evidence, and optional current-plan contracts. It will need
stable source/use IDs, explicit units, currency and legal entity, allowed
pairs, provenance, effective/captured/expiry clocks, and baseline identity.
Missing or ambiguous fields require a visible rejection; the demo pack supplies
none of these facts for a user's book. A supplied `provider` or `RECONCILED`
label is not authenticated origin. Trusted adapters and operational review
belong to QuantMeridian's separate integration boundary.

The present service solves a single-currency continuous LP with at most 50
sources, 50 uses, and 20 tiers, a 512 KiB request body, and a 20-second
deadline. Positive minimum tickets and lot sizes require a separate model
capability. The packs stay inside these limits; expanding them requires its
own measured and reviewed change. See the [service contract and limits](../services/sources_uses_api/README.md#model-and-limits).

## Acceptance checks

- All twelve books pass configuration and request validation, are explicitly
  SIM, and match the pinned hashes and expected outcomes through the local
  service. Hard-gap cases expose no stale allocation.
- Browser checks cover opening the gallery, choosing a pack and scenario,
  running a guided comparison, loading a fresh book, SIM-off behavior, and
  keyboard and phone access.
- The comparison and export reconcile with the two exact service results;
  incomplete or failed results withhold deltas. No new market or timing claim
  is produced by the demo gallery.
