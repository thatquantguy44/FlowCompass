# Offline SXU source mapping and preflight

This is an opt-in, versioned mapping for fictional source-system shaped exports.
It prepares an existing SXU workspace book and `sxu-context/1` evidence without
connecting to a warehouse, provider, or production account. The source packet,
its source-system name, export ID, book ID and clocks are supplied claims. A
successful preflight does **not** authenticate origin, verify a solve, validate a
current plan's economics, or approve execution.

## Contract and field mapping

The [JSON schema](../contracts/sources_uses/source-map-v1.schema.json) defines
`sxu-source-map/1`; the [fictional positive packet](../contracts/sources_uses/fixtures/source-map-v1-valid.json)
and [missing-eligibility packet](../contracts/sources_uses/fixtures/source-map-v1-invalid.json)
show accepted and blocked shapes. `preflightProductionShape(text)` in
`src/lib/sourcesUsesDataPreflight.ts` returns a typed configuration, evidence
context, lineage summary and path-specific findings when the packet is READY.
The import requires JSON with unique keys and rejects unknown fields and future
schema versions. A newer packet needs a separately reviewed mapper version.

| Source packet | Existing SXU output | Required meaning |
| --- | --- | --- |
| `book_id`, `book_name`, `book_description`, `book_updated_at` | Browser configuration identity and description | All are supplied claims. A fresh browser copy may receive a new local ID; retain `lineage.sourceBookId` in the preflight receipt. |
| `source_id`, `capacity_native`, `cost_bps`, source attributes | Source record | IDs stay stable within the packet; capacity is a native currency amount and cost is annual basis points. Legal entity, asset class, haircut, tenor and internality are explicit. |
| `use_id`, `obligation_native`, `bid_bps`, use attributes | Use record | Obligation is native currency amount; policy, priority and shortfall penalty are declared. |
| `eligibility` | Compatibility rules | Every source/use pair has exactly one explicit `allowed` or `denied` decision. No pair is inferred from a label, common entity or a missing row. |
| Capacity, rate, obligation and eligibility evidence | `sxu-context/1` evidence | Each claim carries origin, effective/captured/expiry clocks, reconciliation and provenance, or an explicit `null` with a warning. |
| Source `maturity_date` and `counterparty` | `sxu-context/1` source metadata | Explicit values or `null`; a funding tenor does not imply a maturity date. |
| Optional `baseline` | Declared `sxu-context/1` current plan | Must match configuration hash, as-of, currency and native unit, with known, explicitly allowed flow pairs. Preflight does not label it comparable; existing analysis checks its constraints after a verified solve. |

`currency` is one three-letter run currency. `amount_unit` and any baseline
`amount_unit` must equal that currency exactly: **`USD` means individual USD,
not thousands or millions of USD**. Every `*_native` number uses this unit,
without rounding, FX conversion or a multiplier. `rate_unit` is
`basis_points_per_year`; `haircut_unit` is `percent`. Ambiguous units such as
`USD_mm` fail preflight. It applies to fictional `sxu-source-map/1` packets too.
The separate gallery demo packs explicitly use USD millions and cannot be
imported as source-map packets without a separately reviewed, explicit unit
conversion; a future adapter cannot silently reinterpret a displayed amount.

## Preflight outcomes

Preflight blocks missing or ambiguous model fields, duplicate IDs or JSON keys,
mixed currencies, missing or duplicate eligibility pairs, bad unit declarations,
unrecognized baseline references, hash or as-of mismatches, invalid clocks,
future or expired dated evidence, and declared evidence conflicts. A non-missing
evidence claim requires origin, effective and captured times. Explicitly absent
evidence and missing expiry remain visible warnings; they cannot become an
authenticated or complete evidence claim. A claimed `RECONCILED`, `provider`
or `warehouse` field does not prove its origin. SIM in either book records or
evidence sets `lineage.containsSim`; the UI must respect the existing SIM switch.

The current continuous LP supports at most 50 sources, 50 uses and 20 priority
tiers, amounts up to `1e12` native units, and a 512 KiB request body. Positive
minimum tickets and lot sizes require a later MIP capability and are blocked.
The service has a 20-second deadline and further numerical-range checks; a
READY preflight does not promise a successful solve. Unsupported requests are
rejected by the existing service, never scaled or rounded into a different book.

`lineage.originAuthenticated` is always `false`. The normalized configuration
hash is deterministic under source/use/rule reordering; the context is bound to
that hash. A current plan is only declared until the existing analysis confirms
its capacity, eligibility, coverage and fixed-priority outcomes against a fresh
verified solve. Without a comparable baseline or movement fee, the corresponding
savings claim is unavailable. Authentication of data origin, trusted access,
durable operational history and deployment belong to a separate QuantMeridian
integration review under the [ownership boundary](SPEC.md#dependencies-and-ownership).

After a fresh verified evidence analysis, an unchanged mapped packet can be
included in a [historical case bundle](SXU_CASE_BUNDLE.md). The bundle checks
the raw packet against the exact book and context again and preserves its
native unit declaration; it does not upgrade the supplied origin claim.

## Acceptance checks

- The positive fictional packet maps to a valid book and hash-bound context;
  reordering independent rows produces identical normalized outputs and hashes.
- The missing-eligibility packet is BLOCKED with the missing pair named.
- Focused tests cover non-SIM and mixed book/evidence provenance, unit scale,
  currency, solver limits, dated evidence, duplicate JSON keys and row indices,
  plus declared baseline binding. The browser checks exercise an opt-in preview
  and SIM-off protection before loading a local workspace copy.
- Any future source adapter must prove its own identity, timing, lineage,
  permissions, freshness and reconciliation before changing an origin claim.
  The planning-only [trusted source-adapter conformance specification](TRUSTED_SOURCE_ADAPTER_CONFORMANCE.md)
  defines those future requirements; it does not alter `sxu-source-map/1` or
  authenticate a current packet.
