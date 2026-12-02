# Funding decision lab

The decision lab implements timing-aware funding allocation, entity liquidity
analytics, shared-reservation cost–resilience optimization, and a read-only
signed-export conformance boundary. HiGHS through SciPy remains the solver.
The user selected **build the boundary now; choose a real source later**.
No real source, trust anchor or deployment is selected by this branch.

## Run the examples

Run `npm ci`, `npm run setup:sxu`, `npm run dev:sxu`; open
`/sources-uses#workspace`, leave SIM on and select **Funding decision lab**.
Choose an opt-in example and select **Run funding decision**. Inputs remain
editable JSON, and editing clears prior results/export eligibility. All decision
lab examples declare individual USD; they are new cases, not conversions of
the gallery's USD-million amounts. No current workspace is overwritten.

| Example | Result to inspect |
| --- | --- |
| Timely alternative to a cheap late line | Amount-only allocation costs 0.1 USD/year. The timing-constrained LP excludes the cheap line and uses the timely backup at 1 USD/year. |
| No funding before the deadline | Amount-only funding is feasible; timed allocation is infeasible with no valid flows. |
| Ring fence and explicit permission scenario | Entity A has 80 unused nominal capacity while B has 40 shortfall. The separate explicit lane-allow scenario funds B; cross-entity permission remains a supplied, unauthenticated claim. |
| Entity hard gap despite aggregate spare capacity | The full book is infeasible despite A's nominal capacity surplus. Allocation-derived entity values remain unavailable. |
| Optimize cost versus source-loss coverage | A shared reservation plan survives loss of the cheap source at each target. Targets 0/25/50/75/100% cost 0.2/0.45/0.7/0.95/1.2 USD/year respectively. |
| Hard demand survives every declared loss | Every target costs 1.2 USD/year: hard obligations cannot be relaxed by lowering the soft-use target. |

Exports include the exact request, separate transformed requests/results,
input hash, entity ledgers, excluded lanes and verified frontier points. Failed,
infeasible or unverified outcomes do not populate valid recommendations. Mobile
layouts keep wide tables in keyboard-focusable scroll areas. SIM off blocks
fictional entry and cancels/clears in-flight work.

## Timing contract and model

[`sxu-decision-lab/1`](../../contracts/decision_lab/request-v1.schema.json)
wraps an unchanged v1 solve request. Optional `sxu-timing-constraints/1`
requires each source/use exactly once, source instruction/availability/cutoff,
time-to-cash, calendar state, payment deadlines and explicit reconciled evidence.
Clocks have offsets and microsecond precision. Evidence must have
`effective <= captured <= as_of < expires`; the deadline cannot precede as-of.
Availability cannot contradict instruction plus time-to-cash.

The independently derived effective request denies originally eligible lanes
when the calendar is closed, cutoff missed, or availability (clamped to as-of)
is after the use deadline. Funding at the deadline is eligible. Original
currency/eligibility and per-ticket rules still apply; no transfer is inferred.
The existing lexicographic optimizer then preserves hard uses and soft priority
optima before minimizing cost. The response retains both amount-only and timed
requests, their distinct configuration hashes, exclusion reasons and checked
solutions. This is a single-use arrival/deadline LP, not a cumulative cash
account with rollovers, opening balances or recycling.

## Entity ledger and permission what-if

Entity rows distinguish nominal capacity/draw/idle from haircut-adjusted
coverage. Inbound coverage and outbound nominal draw track cross-entity flows.
Denied cross-entity lanes retain their effective rejection reason. Idle nominal
capacity is a property of the verified allocation; it is not transferable cash
or a claim that another use can be funded. When the overall solve is infeasible,
only input capacity/demand and lane declarations are available.

Optional permission changes name an exact source/use lane, explicit status,
policy reference and effective/expiry times. Duplicate, unknown or stale changes
are rejected. They generate a separate request and solve, with no modification
to the base result. An allowed lane remains a modeled what-if and does not prove
legal or operational permission. Timing, permission and frontier comparisons
remain separate; they are not silently combined.

## Shared-reservation frontier

For source s, reserve nominal capacity y_s, bounded by its declared capacity.
For each scenario k, allocate x_su,k with
`sum_u x_su,k <= retained_s,k * y_s`. Allocations retain lane limits, eligibility
and haircut factors. Hard uses are fully covered in every scenario; soft uses
must receive at least `target_pct * demand` in non-base scenarios. The all-retained
base scenario preserves the original weighted soft-priority optima.

Each target minimizes annual reservation charges on y plus the all-retained
base scenario's drawn funding cost. Reservation charges are additional declared
basis points, not inferred fees. Scenario recourse draws are not summed into an
expected cost: no probabilities are assumed. Different targets have different
reservation plans, but all scenarios at one target share the same y. This is
what distinguishes the frontier from a collection of independent stress solves.

Primal constraints, LP dual objective, reported reservations, scenario capacities,
per-use coverage, priority locks and cost are checked before a point is verified.
The browser independently reconciles business outputs and monotone cost. A hard
source-loss gap makes the point infeasible even at target zero. Zero rates can
produce multiple equally good plans; only verified economics and constraints,
not a unique allocation, are promised.

## Read-only signed export boundary

No provider or key is configured by default. **Verify signed funding export**
returns an explicit unconfigured result until the server operator supplies an
approved conformance registry. It does not fetch arbitrary URLs or write to a
source. The endpoint is `/api/sources-uses/signed-export`, and is disabled in
production. Its current scope intentionally accepts only the existing fictional
funding-ledger adapter, not production data.

The server-only verifier accepts exactly these signed envelope fields:

```json
{
  "schema_version": "sxu-signed-funding-export/1",
  "key_id": "approved-key-reference",
  "source_id": "approved-source-reference",
  "audience": "flowcompass-conformance",
  "retrieval_id": "expected-export-reference",
  "issued_at": "2026-11-27T09:00:00Z",
  "expires_at": "2026-11-27T09:10:00Z",
  "payload_base64": "BASE64_OF_UTF8_FUNDING_LEDGER_JSON",
  "payload_sha256": "SHA256_OF_DECODED_PAYLOAD",
  "signature_base64": "ED25519_SIGNATURE"
}
```

This block describes the shape; it is not a signed or accepted fixture. The
signature covers the existing sorted-key canonical JSON of every field except
`signature_base64`. Public keys come exclusively from server-side
`SXU_FUNDING_TRUST_REGISTRY`, never from the envelope. The registry version is
`sxu-funding-trust/1`, purpose is `conformance-only`, and it declares audience,
expected retrieval ID, maximum age (1–86400 seconds) and key records containing
key/source IDs, SPKI public PEM, not-before, expiry and revocation status.
A source-selected production profile would require separate design and approval;
setting a registry cannot enable production on this branch.

Verification binds key, source, audience, retrieval, content digest and signature;
checks issuer/key validity, future issuance, expiry and bounded age; then checks
funding payload freshness against the current server clock and runs the strict
funding adapter. It never upgrades a valid signature to a claim that balances,
permissions or reconciliation are true. Receipts expose signature/binding
verification and `trust_scope: conformance-only`, with
`origin_authenticated: false`. Test keys are generated in memory, never persisted.
Unknown, altered, replayed retrieval, stale, revoked and unconfigured cases fail
closed with stable public codes. Errors contain no key material or raw payload.

## Validation and limits

The [spec](spec.md), [design](plan.md) and [acceptance mapping](tasks.md) define
scope. Python and TypeScript share the published request schema and
[cross-language vectors](../../contracts/decision_lab/vectors.json). New tests
cover analytical costs, scaling, hard/soft constraints, source losses, entity
flows, timing evidence, authenticated worker requests and signed-export tamper.
Real-service browser checks exercise timing alternatives/infeasibility, entity
permissions, frontiers, stale-result clearing, exports, source-unconfigured,
mobile width, keyboard focus and SIM gating.

Input is limited to 512 KiB, 50 sources/uses, 8 scenarios and 10 target points.
Positive retained fractions below 1e-6 and positive target percentages below
1e-4 are rejected to avoid sub-resolution constraints. Legacy numerical-range
checks still apply. Production decision requests additionally require the explicit server-side
`SXU_DECISION_ENABLED=true` opt-in as well as the existing access/production
guards; no configuration is enabled by this branch.
The entire operation uses the existing isolated 20-second
worker; an oversized/slow study may time out rather than return partial points.
Model or verification failures never reuse an old recommendation. Final commands
and results are recorded in the [master handoff](../handoff.md).

## Reproducibility Notes

Examples use fixed 2026-11-27 timestamps and explicit native-unit SIM records.
Published vectors pin requests and stable results; runtime/dependency metadata
can vary. Existing v1/v2 parity remains the compatibility gate. The user deferred
a real source, trust-anchor selection, production refresh SLA, key lifecycle and
QuantMeridian promotion; no live authentication is claimed.

## Independent validation follow-up

The [2026-12-02 validation decision record](../model-validation/DECISIONS.md)
freezes the current rules, separates economic-policy concerns, and defines the
independent-formulation and small exact-case approach using HiGHS initially.
It records planned validation work; it does not assert new validation results.
