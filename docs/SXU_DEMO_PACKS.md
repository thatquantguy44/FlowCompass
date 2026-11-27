# SXU fictional demo packs and guided comparisons

**Scope:** FlowCompass follow-up after the accepted current-state UAT candidate.
This work adds reproducible fictional workspace books and a guided comparison
of their verified service solves. It does not change optimization rules,
versioned solve contracts, or QuantMeridian integration. The evidence follow-up
edits three existing paths listed in the 171-file portable manifest; manifest
membership and promotion remain unchanged.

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

## Evidence-aware follow-up slices

These examples remain opt in after a matching demo book is loaded. The
[versioned evidence cases](../src/lib/sourcesUsesDemoEvidenceExpectations.json)
are bound to the exact pinned base or stress book, use a fixed fictional UTC
as-of, and record checked analysis identities and outcomes. An edited book no
longer offers its canned evidence.

- **Repo rollover:** The source-evidence panel can load populated, missing-
  maturity, or mismatched fictional context. The existing funding-resilience
  panel can run a declared 1-day, 0%-retained repo what-if and still offers
  1/7/30-day horizons. The populated SIM case has a modeled hard gap; SIM
  origin remains unqualified for a real maturity or lender claim. Missing
  maturity disables that source selection, and a mismatched context is rejected.
- **Daily funding:** The exact base and stress books can load dated fictional
  capacity, rate, obligation and eligibility claims. The
  [pinned daily cases](../src/lib/sourcesUsesDailyFundingExpectations.json)
  include populated, partly missing and mismatched contexts at one invented
  as-of. Missing claims remain visible; even the populated SIM case cannot
  qualify an actual balance, funding movement or source origin. No current
  plan or payment timing is inferred.
- **Margin timing:** The intraday panel can load populated, missing-deadline,
  or mismatched timing. The populated case deliberately has late facility
  availability, so an optimal amount allocation can still have a timed gap.
  Missing or mismatched timing withholds a timely-coverage result. No calendar,
  settlement, or source-origin fact is authenticated by the example.
- **Funding cost:** The unchanged base book can load a fictional current plan
  with a declared movement fee or with the fee missing. The
  [pinned cost results](../src/lib/sourcesUsesCostDemoExpectations.json) keep
  both cases on the same book and as-of. The existing analysis shows modeled
  gross savings in both; movement cost and net modeled savings are unavailable
  when the fee is missing. Neither result is realized savings or qualified
  benchmark attribution.

The **Preflight source file** entry provides an offline, versioned path from a
fictional production-shaped packet to the existing book and `sxu-context/1`
contracts. It previews lineage, units, evidence status and record-level
findings before any solve, blocks invalid or ambiguous packets, and requires an
explicit load. The book is auto-saved in this browser; mapped evidence and the
source lineage are held in memory for that book during the session. A small
SIM-visibility marker is saved under a separate browser-storage key for a book
that has SIM evidence so SIM-off still hides it after a reload. Export the
preflight receipt to preserve the original source-book ID, normalized data and
unverified lineage. See the [source mapping specification](SXU_SOURCE_MAP.md).

After a verified evidence analysis of an unchanged pinned gallery book or an
unchanged preflight-mapped book, **Export replay case bundle** can capture the
declared unit, inputs and checked historical result. **Replay case bundle**
checks a bundle locally, previews its identities and copies only its book and
evidence after an explicit load. It never treats the saved result as a fresh
solve. The [case-bundle contract](SXU_CASE_BUNDLE.md) defines the import checks,
unit distinction and limitations.

## Production-data boundary

Future trusted source-system adapters should target the existing configuration,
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
- Fictional repo, margin and cost evidence examples remain hash-bound and
  distinguish populated, incomplete and mismatched inputs through the existing
  analysis panels. Cost results never invent a missing movement fee or a
  qualified benchmark.
- Daily-funding dated cases remain bound to the exact base or stress book;
  partial or mismatched evidence cannot produce a qualified balance claim.
- A replay bundle retains exact unit and input/result identities, rejects
  tampering and unsupported source books, and loads only inputs for a fresh run.
- Source-map preflight rejects invalid units, clocks, eligibility, identities
  and unsupported limits with field-level findings. SIM-off hides a loaded
  book that contains SIM evidence even if its book rows are user input.
