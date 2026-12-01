# SXU fictional demo packs and guided comparisons

**Scope:** The original FlowCompass follow-up established four reproducible
fictional workspace packs and a guided comparison. Later gallery updates added
two packs and a collateral evidence walkthrough. This increment adds
Payment-day triage, Liquidity contingency, and Repo/refinancing maturity-cliff
packs with companion timing, resilience, and reverse-stress analysis.
Counterparty outage adds a fictional declared source-removal pack with
hash-bound context and coverage-attribution analysis. It does not change
optimization rules, versioned solve contracts, or QuantMeridian integration.
Cost of resilience adds a fictional declared-capacity and modeled-cost trade-off
pack with hash-bound context and source-loss analysis. The companion helpers
and tests expand the portable manifest from 199 to 201 paths; the earlier
171-, 193-, 195-, 197-, and 199-path checkpoints remain historical and no new
source revision has been promoted to QuantMeridian.

The current gallery candidate extends the original four packs with collateral
haircut pressure, legal-entity ring fencing, payment-day triage, liquidity
contingency, counterparty outage, and a funding-only repo/refinancing maturity
cliff, plus cost of resilience. These are
further fictional use cases under the same verified continuous LP and
explicit-load boundary; they do not establish real source withdrawal,
collateral support, legal transfer authority, payment execution, repo maturity,
or funding availability.

## Use cases

Each pack asks one funding question and has three explicit variants: a base
book, a changed-assumption stress book, and a hard-funding-gap book. Inputs are
fictional and opt in. Starting an existing workspace template continues to
create an empty book with no inferred eligibility or market data.

| Pack | Decision question | Comparison emphasis | Further evidence needed for a real decision |
| --- | --- | --- | --- |
| Daily funding allocation | Can declared funding sources cover the prioritized obligations? | Capacity, eligibility, and hard-use shortfall. | Dated source capacity, obligation, rate, and eligibility records. |
| Repo refinancing | How does loss of a repo source change eligible funding coverage? | Source capacity and replacement funding. | Contractual maturity, renewal terms, counterparty, and available capacity. |
| Repo/refinancing maturity cliff | Can declared replacement funding cover hard obligations if next-day repo funding does not roll? | Maturity concentration, eligible replacement capacity, coverage, and any hard gap. | Contractual maturity, renewal terms, lender non-roll, facility draw right, and settlement evidence. |
| Margin-call coverage | Does the modeled book cover a larger margin obligation? | Obligation amount and any hard funding gap. | Payment deadline, source availability, cutoff, and calendar evidence before a timely-coverage claim. |
| Funding-cost review | How do declared source rates change the verified proposed allocation and annual modeled cost? | Source-cost assumptions and verified comparison. | A comparable current plan, movement fee, dated firm terms, and qualified benchmark before a savings claim. |
| Liquidity contingency | What coverage remains after a declared reduction of operating cash and a supplier line? | Available funding, priority coverage, source-loss sensitivity, resilience and reverse-stress results. | Dated balances, source availability, source-withdrawal terms, maturity, counterparty and disruption evidence. |
| Counterparty outage | Which fictional uses lose modeled coverage after a declared counterparty line is removed? | Source-removal sensitivity, hard/soft coverage, uncovered uses and attribution tables. | Dated source availability, counterparty identity, terms, recovery authority and disruption evidence. |
| Cost of resilience | What modeled annual cost and declared capacity trade-off accompanies a more resilient fictional funding mix? | Modeled annual source cost, hard-use coverage, declared capacity, and one-day source-loss sensitivity. | Dated firm terms, commitment and draw-right evidence, source availability, a comparable current plan, and qualified savings evidence. |
| Collateral haircut pressure | How does a higher declared repo haircut affect delivered coverage and facility substitution? | Nominal draw versus haircut-adjusted coverage, the facility's modeled use, and a hard gap. | Identified lots, ownership, encumbrance, existing commitments, eligibility, reuse and delivery rights, valuation and haircut evidence. |
| Legal-entity ring fence | Can Entity B fund its hard obligation when Entity A has spare cash but transfers are denied? | Explicit within-entity eligibility and the B facility; a B hard gap despite aggregate spare cash. | Entity balances, facility commitment and draw rights, legal transfer approval, settlement timing and permission-bound lane evidence. |
| Payment-day triage | Can declared sources cover fictional payroll, tax, margin, settlement, and supplier uses in their stated priority order? | Hard/soft coverage, uncovered soft uses, and a separately checked timing gap. | Payment authority, dated balances, facility availability, cutoffs, calendars, and settlement confirmation. |

For the **collateral haircut** pack, the base book has a 10% repo haircut and
modeled hard-use coverage. The stress book raises that declared haircut to 40%
while cash and facility capacities stay fixed; a fresh verified solve can use
the facility to replace lost delivered repo coverage. The hard-gap book raises
the haircut to 70% and is infeasible. A verified amount allocation says nothing
about whether a specific lot can support the repo draw. The separate collateral
assessment needs an explicit snapshot; it makes no pledge or reservation.

For the **entity ring-fence** pack, base and stress books cover hard obligations
using only expressly allowed lanes within each fictional legal entity. The
stress book reduces Entity B cash from 80 to 30, making its declared facility
more important. In the hard-gap book B cash is 10 and its facility is 30; B's
obligation is uncovered even though A has spare cash. Every cross-entity lane
is expressly denied in the book. Neither spare cash nor a user-edited rule
proves permission to transfer funds across entities.

For the **payment-day triage** pack, payroll, tax, and margin are hard
fictional uses; settlement is tier-2 soft and supplier is tier-3 soft. The
stress book reduces declared same-day facility capacity while preserving hard
coverage, so it serves the tier-2 settlement use before the tier-3 supplier
use. The hard-gap book cannot cover the hard uses and therefore exposes no
partial allocation. Its opt-in timing snapshot makes the facility available
after the fictional margin deadline; a verified amount allocation can still
have a timing shortfall. The snapshot is a supplied SIM claim, not payment,
cutoff, balance, calendar, or settlement evidence.

For the **repo/refinancing maturity-cliff** pack, base capacity is fictional
cash of 40, next-day repo of 90, and replacement facility of 60 against 120
of hard fictional settlement and payroll uses. The stress book reduces repo
capacity to 30 and declares a 90-capacity replacement facility. The hard-gap
book has only 80 of aggregate eligible capacity. The matching fictional source
evidence records the repo as maturing on the next calendar day and the
replacement facility seven calendar days later. The funding-resilience panel
can then run an explicit one-day, 0%-retained repo what-if: it reports the
declared maturity ladder, capacity and allocation changes, or withholds an
allocation when a hard gap is infeasible. It does not establish an actual repo
maturity, lender decision, replacement draw right, timing, or funding action.

For the **liquidity contingency** pack, the base book declares fictional
operating cash, a backup facility, and a supplier line against hard payroll
and tax uses plus a lower-priority supplier payment. The stress book reduces
operating-cash capacity from 70 to 20 and supplier-line capacity from 80 to
60 USD millions while keeping the backup facility unchanged; the verified
amount solve remains fully covered at a higher modeled funding cost. The
hard-gap book reduces operating cash, facility and supplier-line capacities to
20, 30 and 20 respectively, making the hard payroll and tax uses infeasible.
The companion evidence fixes an invented as-of and supplier-line maturity for
a declared one-day 0%-retained resilience what-if. Its base-only reverse-stress
grid applies 0%, 50%, and 100% declared losses to operating cash and the
backup facility. These are deterministic sensitivity inputs, not a forecast,
observation, recovery authority, or funding instruction.

For the **counterparty outage** pack, the base book declares fictional
operating cash, a fictional counterparty line, and a backup facility against
hard payroll and tax uses plus a tier-2 soft settlement use. The stress book
sets the counterparty-line capacity from 70 to 0 USD millions: hard uses remain
covered while settlement has a 40 USD-million modeled shortfall. The hard-gap
book keeps the line unavailable and reduces cash and backup capacity to 30 and
50, so hard uses are infeasible. The companion context supplies invented
counterparty and maturity labels only for the exact base or stress book. Its
one-day, 0%-retained resilience preset makes the modeled source removal and
per-use coverage changes visible after a fresh solve. It is a deterministic
input comparison, not an observation, forecast, availability, recovery right,
or funding instruction.

For the **cost of resilience** pack, the lower-cost base book has 20 USD
millions of fictional operating cash and a 100 USD-million one-day line that
covers 120 USD millions of hard uses at 0.32 annual modeled source cost. The
more-resilient stress book reduces the one-day line to 50 and adds 100 of a
higher-cost 30-day facility, preserving 120 coverage with 170 total declared
capacity at 1.07 annual modeled source cost. Removing the one-day line leaves
the lower-cost book with a 100 hard gap, while the resilient book retains full
modeled coverage at higher source cost; its failure book has only 70 capacity.
All terms, maturities, capacities, and costs are supplied SIM inputs—not a
quote, realized saving, commitment, availability claim, or funding action.

The gallery uses the workspace's verified continuous LP service. The browser
Synthetic PoC has a different objective and can return a different allocation;
its result is not a parity target for these packs. A verified LP result checks
the model's numerical and contract rules, not the origin of supplied data.

## Required behavior

1. Pack and variant IDs, assumptions, changed inputs, and expected solve
   statuses are versioned. The [pinned expectations](../src/lib/sourcesUsesDemoExpectations.json)
   record every configuration/request hash and the observed service status,
   coverage, demand, annual source cost, or hard gap for all thirty-three books.
   Deliberate changes to an existing case's inputs require a demo-pack version
   bump and reviewed replacement expectations. New pack IDs are
   append-only; existing v1 case inputs and replay identities stay unchanged.
   Loading makes a fresh editable copy; it never
   overwrites an existing book or happens automatically.
2. Every source, use, and explicit compatibility rule in a pack carries SIM
   provenance. Every book uses one currency; gallery amounts are labeled as
   fictional USD millions. Every allowed or denied source-to-use pair needed by
   a case is stated rather than inferred. The gallery scale is not silently
   converted to the source-map contract's individual native USD.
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

- **Repo rollover and maturity cliff:** The source-evidence panel can load
  populated, missing-maturity, or mismatched fictional context for the
  repo-refinancing and repo/refinancing maturity-cliff books. The maturity-cliff
  context also records the declared seven-day replacement-facility maturity.
  The existing funding-resilience panel can run a declared 1-day, 0%-retained
  repo what-if and still offers 1/7/30-day horizons. The populated SIM case
  can have a modeled hard gap; SIM origin remains unqualified for a real
  maturity, lender decision or facility claim. Missing maturity disables that
  source selection, and a mismatched context is rejected.
- **Daily funding:** The exact base and stress books can load dated fictional
  capacity, rate, obligation and eligibility claims. The
  [pinned daily cases](../src/lib/sourcesUsesDailyFundingExpectations.json)
  include populated, partly missing and mismatched contexts at one invented
  as-of. Missing claims remain visible; even the populated SIM case cannot
  qualify an actual balance, funding movement or source origin. No current
  plan or payment timing is inferred.
- **Liquidity contingency:** The exact base and stress books can load a
  dated fictional source context that gives the supplier line an explicit
  invented maturity and declared counterparty. The complete context enables a
  one-day, 0%-retained supplier-line what-if in Funding resilience and
  rollover; the missing-maturity and mismatched contexts respectively withhold
  that what-if or fail the book-identity check. The exact base book can also
  load its declared operating-cash and backup-facility reverse-stress grid.
  Neither panel predicts a withdrawal, estimates its probability, or proves a
  current balance, source availability, or funding action.
- **Counterparty outage:** The exact base and stress books can load a dated
  fictional context that gives the counterparty line an invented maturity and
  declared fictional dealer label. The complete base context enables a one-day,
  0%-retained source-removal what-if in Funding resilience and rollover; its
  source, flow, and use-coverage tables expose only the modeled capacity and
  coverage changes. Missing maturity withholds the selection and mismatched
  context fails the book-identity check. Neither case establishes a real
  counterparty event, source availability, recovery, or funding action.
- **Cost of resilience:** The exact base and stress books can load a dated
  fictional context that gives the short-term line a one-day maturity and the
  term facility a 30-day maturity. The complete context enables a one-day,
  0%-retained short-term-line loss in Funding resilience and rollover; missing
  maturity withholds the selection and mismatched context fails the
  book-identity check. The resulting comparison reports declared capacity,
  modeled coverage, and source-cost changes only; it does not establish terms,
  availability, a commitment, realized saving, or funding action.
- **Margin timing:** The intraday panel can load populated, missing-deadline,
  or mismatched timing. The populated case deliberately has late facility
  availability, so an optimal amount allocation can still have a timed gap.
  Missing or mismatched timing withholds a timely-coverage result. No calendar,
  settlement, or source-origin fact is authenticated by the example.
- **Payment-day triage:** The intraday panel can load populated,
  missing-deadline, or mismatched timing for the exact base or stress payment
  books. The populated case gives fictional cash time to cover payroll and tax
  but makes the facility arrive after the margin deadline. The stress case also
  retains modeled soft settlement and supplier shortfalls. Missing or
  mismatched timing withholds a timely-coverage result. No payment authority,
  cutoff acceptance, or settlement completion is authenticated by the example.
- **Funding cost:** The unchanged base book can load a fictional current plan
  with a declared movement fee or with the fee missing. The
  [pinned cost results](../src/lib/sourcesUsesCostDemoExpectations.json) keep
  both cases on the same book and as-of. The existing analysis shows modeled
  gross savings in both; movement cost and net modeled savings are unavailable
  when the fee is missing. Neither result is realized savings or qualified
  benchmark attribution.
- **Collateral haircut:** An unchanged base or stress book can opt into a
  fictional lot snapshot in Collateral availability. A complete example
  declares lot value, an existing stress-case pledge, eligibility, reuse and
  delivery; an incomplete example leaves commitment evidence missing and
  withholds a support claim. The panel re-solves and assesses the supplied
  snapshot only after an explicit action. Its SIM labels and claimed
  reconciliation do not authenticate origin, confirm all external claims, or
  reserve collateral. The canned collateral values use the gallery books'
  fictional USD-million scale. Edited books and the infeasible variant have no
  canned collateral snapshot.
- **Entity ring fence:** The demo supplies book eligibility rules, not legal
  approval or a source-evidence packet. The denied cross-entity lanes remain
  denied in all three variants. After loading, the Compatibility tab shows
  the explicit blocked `A_CASH` → `B_PAYMENT` lane; a separate approved
  transfer case would need its own authority, timing and evidence contract.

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

The planning-only [trusted source-adapter conformance specification](TRUSTED_SOURCE_ADAPTER_CONFORMANCE.md)
defines what a future portable profile and QuantMeridian runtime boundary must
prove before an origin or trust claim changes. It does not connect these demos
to a provider or make their fictional evidence operational.

The collateral use case additionally needs stable lot and claim IDs across
COLL/IBAL/SXU, a common as-of and valuation basis, complete existing
commitments, documented ownership/encumbrance, and independently governed
eligibility, reuse and delivery rights. A complete-looking fictional snapshot
cannot establish that an actual lot is free or reserved. The current
`sxu-collateral/1` snapshot has `currency` but no amount-unit or scale field;
`USD` alone does not distinguish native dollars from USD millions. A future
production adapter or reviewed contract must bind and validate the snapshot
scale against its book and reject missing or ambiguous units before a support
claim. The ring-fence case
needs authoritative legal-entity identity, effective transfer permissions,
facility commitment and draw rights, approved intercompany terms and timing.
No adapter may turn an absent or denied lane into an allowed transfer because
another entity has spare capacity. Both cases keep unknown or conflicting
evidence visible and require separate operational review before an action.

The present service solves a single-currency continuous LP with at most 50
sources, 50 uses, and 20 tiers, a 512 KiB request body, and a 20-second
deadline. Positive minimum tickets and lot sizes require a separate model
capability. The packs stay inside these limits; expanding them requires its
own measured and reviewed change. See the [service contract and limits](../services/sources_uses_api/README.md#model-and-limits).

## Owner UAT decision

On 2026-11-29, the repository owner explicitly replied `Approve` after the
focused UAT review of [PR #10](https://github.com/thatquantguy44/FlowCompass/pull/10).
The approved FlowCompass tree is merged `main` revision
`39d63ec1db1d5a8d78986ee6b05ec3b706898ebc`, whose reviewed implementation
head is `e8ed1b9d1b4f3f39d81ddf73933d4f78f6be6c11`.

The decision accepts this FlowCompass UAT increment only: the six fictional
packs and eighteen pinned books, the collateral base/stress/incomplete
assessment behavior, the ring-fence Compatibility denial, and keyboard
scrolling of collateral tables at 320px. The focused local browser suite
passed 16/16 on this merged checkout, and a live review observed the supported
base collateral assessment and both denied cross-entity cash lanes.

This decision does not establish authenticated collateral ownership, amount
scale, legal transfer authority, live balances, executable facility rights, or
a funding action. It does not approve production use or apply any change to
QuantMeridian. A later promotion must pin this exact FlowCompass revision and
pass the separate first-path, target-gate, and independent-review steps below.

## Later portable transfer

The 195-path manifest adds
`src/lib/sourcesUsesCollateralDemoEvidence.ts` and
`src/lib/sourcesUsesCollateralDemoEvidence.test.ts`. Their first source blobs
are `62a1a4eed558762eaa42436d03c3adfaefc6be50` and
`8c03c14b8b7c08a98309731c9eed79938964493b`, respectively. The current
QuantMeridian target has the earlier 193 paths and neither file; an immediate
`port-sxu` export correctly reports `TARGET_MISSING` and stops. This branch
does not transfer either file or change the terminal.

For a later reviewed promotion, pin the exact FlowCompass source commit and
start from a clean QuantMeridian target branch. Confirm both target paths are
absent, then stage only these exact first source blobs at those paths, without
overwriting an existing file. Compare each staged file's Git blob hash to the
manifest baseline above and review the staged diff. Only then run `port-sxu`
export dry-run and apply; any other missing or divergent target path remains a
stop. Run QuantMeridian's full promotion gate on the resulting commit. This
manual first-path stage is needed because the port helper deliberately updates
matching baseline files and never creates a missing path.

## Acceptance checks

- All thirty-three books pass configuration and request validation, are explicitly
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
- The maturity-cliff base, stress and hard-gap books remain funding-only:
  settlement and payroll uses have explicit eligibility, the pinned local
  service outcomes are optimal, optimal and infeasible, and the maturity
  evidence supplies next-day repo plus seven-day replacement-facility dates.
  The resilience panel must report a declared deterministic what-if rather
  than a maturity, lender, facility-right or funding-availability fact.
- Daily-funding dated cases remain bound to the exact base or stress book;
  partial or mismatched evidence cannot produce a qualified balance claim.
- Payment-day base and stress timing examples remain hash-bound to exact
  verified books; the hard/soft priority allocation stays separate from the
  declared timing analysis, and incomplete or mismatched timing withholds any
  timely-coverage claim.
- Collateral base and stress snapshots bind to unchanged pinned books; missing
  commitment evidence withholds support. The ring-fence failure retains its
  hard gap and denied cross-entity lanes despite Entity A's spare cash.
  Its gallery next step names the Compatibility tab, and the loaded failure
  book exposes the blocked cross-entity lane there. Collateral report tables
  remain keyboard scrollable at 320px width.
- A replay bundle retains exact unit and input/result identities, rejects
  tampering and unsupported source books, and loads only inputs for a fresh run.
- Source-map preflight rejects invalid units, clocks, eligibility, identities
  and unsupported limits with field-level findings. SIM-off hides a loaded
  book that contains SIM evidence even if its book rows are user input.

## Intraday settlement increment

The [intraday settlement demonstration](intraday/README.md) adds an append-only
funding pack with timely, late-but-amount-feasible, and hard-gap variants. Base
and stress both cover 140 fictional USD millions at annual source cost 0.78;
their explicit timing companions distinguish timely coverage from 80 late
settlement funding. Failure has a 30 hard gap. New service vectors and expectation
entries pin the cases; existing packs retain their input identities.
Complete/missing/mismatched schedules and per-use deadline attribution are
covered by the intraday unit and browser acceptance checks.
