# Trusted source-adapter decision workbook

**Status:** Draft, non-production planning aid. TSA-RM-001 through TSA-RM-003
and TSA-DM-001 are accepted in the [Owner 1 decision record](TRUSTED_SOURCE_ADAPTER_OWNER1_DECISIONS.md).
All remaining recommendations are `PENDING` until an `Owner 1` record
explicitly accepts or rejects them. No entry selects a live provider, identifies
a real person or organization, authenticates data, authorizes an action, or
approves deployment.

## Problem and intended decision

The approved [conformance specification](TRUSTED_SOURCE_ADAPTER_CONFORMANCE.md)
and [decision matrix](TRUSTED_SOURCE_ADAPTER_DECISION_MATRIX.md) define six
adapter gates and three routing-model questions. This workbook gives the
interchangeable `Owner 1` slot a reviewable, test-only recommendation and
minimum evidence for each one.

The intended decision is whether each planning gate is sufficiently defined to
scope a separate versioned profile and fictional conformance vectors. It is not
a decision to build an adapter, connect a provider, handle real records, admit
a trusted result, or perform a funding, collateral, transfer, or deployment
action.

## Scope

### In scope

- Generic `Owner 1` routing records and explicit `PENDING`/`ACCEPTED`/
  `REJECTED` state for all nine current decisions.
- Test-only recommendations that map to existing TSA requirements without
  choosing a real-world trust, legal, retention, or release policy.
- The minimum non-secret evidence required before an `Owner 1` route can move
  from `PENDING` to `ACCEPTED`.

### Explicitly out of scope

- Real people, teams, provider accounts, credentials, legal authorities, or
  production approval.
- Live trust anchors, signing material, workload identity, mTLS, network
  connections, provider payloads, or restricted data.
- Source-map, collateral-schema, mapper, solver, service, fixture, or UI
  implementation changes.

## Generic Owner 1 record

Each future decision record must carry the fields below. The first five fields
are enough to review a `PENDING` proposal; acceptance/rejection also requires
the two time fields. A route with missing fields remains `UNASSIGNED`.

| Field | Requirement |
| --- | --- |
| `route_id` | One of `TSA-RM-001` through `TSA-RM-003` or `TSA-DM-001` through `TSA-DM-006`. |
| `owner_slot` | The literal generic value `Owner 1`; it is not an identity or authority. |
| `capability` | A stated review capability, not a person, organization, credential, or provider name. |
| `evidence_ref` | A non-secret, versioned review artifact or fictional-vector reference. |
| `state` | `UNASSIGNED`, `PENDING`, `ACCEPTED`, or `REJECTED`. |
| `recorded_at` | Required when a decision is accepted or rejected; use UTC. |
| `effective_at` | Required when a decision is accepted or rejected; it must not imply production operation. |

`Owner 1` may be reassigned for a later decision without changing a profile,
mapper, fixture, validation result, or earlier record. A route cannot be
treated as accepted merely because it has an `Owner 1` label or a recommendation
in this workbook. The current accepted records are in
[TRUSTED_SOURCE_ADAPTER_OWNER1_DECISIONS.md](TRUSTED_SOURCE_ADAPTER_OWNER1_DECISIONS.md).

## Routing-model recommendations

| Route | Recommendation | Why it is the least-commitment option | Evidence needed to accept | State |
| --- | --- | --- | --- | --- |
| TSA-RM-001 | Store each decision in a versioned, repository-visible planning/profile-review artifact, with non-secret references only. | It is durable and reviewable without inventing an operational system or identity store. | A reviewed artifact location and change procedure; no private data in the record. | `ACCEPTED` — TSA-DEC-001 |
| TSA-RM-002 | Create a distinct record per matrix route. A single evidence item may be cited by several routes, but each route must keep its own state and acceptance. | It prevents one broad sign-off from silently approving unrelated trust, legal, or disclosure decisions. | A sample set of nine distinct fictional records showing a shared evidence reference, if used. | `ACCEPTED` — TSA-DEC-002 |
| TSA-RM-003 | Evidence should state generic capability tags, a reviewed artifact reference, and a decision rationale—never a named production organization, account, credential, or personal identity. | It preserves interchangeability and supports audit without claiming real-world authority. | A redacted fictional record that satisfies every field in the generic record table. | `ACCEPTED` — TSA-DEC-003 |

## Adapter-gate recommendations

### TSA-DM-001 — Trust-anchor shape

**Recommendation:** Reserve a clearly fictional `fixture-attestation/1`
envelope for conformance vectors. It must identify itself as simulated, carry
no signing material, and never cause `originAuthenticated` to become `true`.
Do not choose signed attestation, workload identity, mTLS, or another live
trust mechanism in this workbook.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Trust-boundary and security review | A fictional accepted/rejected envelope pair, including an altered-binding rejection and the explicit simulated boundary. | `ACCEPTED` — TSA-DEC-004 |

### TSA-DM-002 — Freshness and replay shape

**Recommendation:** Require each fictional claim class to declare its own
freshness, future-skew, effective-time, captured-time, and expiry-time limits.
Vectors should prove ordering and stale/future rejection using the limits they
declare; they must not establish a universal operational threshold.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Time, replay, and policy review | A fictional claim-class table plus fresh, stale, future, missing, and cross-record-inconsistent examples. | `PENDING` |

### TSA-DM-003 — Entity and permission shape

**Recommendation:** Use fictional canonical entity IDs and a separately
versioned fictional permission record with explicit allowed, denied, unknown,
and stale states. A missing or conflicting record remains denied/unknown;
spare capacity cannot override a ring fence.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Entity, permission, and operational-policy review | A fictional alias map, explicit denied lane, allowed in-force lane, and stale/conflicting permission cases. | `PENDING` |

### TSA-DM-004 — Canonicalization and retention shape

**Recommendation:** Evaluate canonical JSON serialization with a SHA-256
digest for fictional vectors, while retaining only the minimal fictional
envelope, digest, schema/profile version, and normalized-output hashes in
FlowCompass. Raw provider records and real retention periods remain out of
scope pending a separate policy decision.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Data-minimization and reproducibility review | Equivalent reordered fictional inputs that produce a stable digest, plus a changed-record rejection and a payload-redaction example. | `PENDING` |

### TSA-DM-005 — Collateral scale and valuation shape

**Recommendation:** Evaluate a separately versioned adapter envelope that
binds amount, currency, exact unit/scale, valuation basis, as-of time, and
lot/claim IDs before considering a change to `sxu-collateral/1`. It keeps the
existing fictional collateral schema unchanged and rejects ambiguous `USD_mm`
or missing-scale input.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Contract and unit/valuation review | Explicit native-unit and converted fictional examples, plus missing-scale and stale-valuation rejections. | `PENDING` |

### TSA-DM-006 — Rejection visibility shape

**Recommendation:** Define stable, non-secret public categories for identity,
authority, unit, clock, lineage, reconciliation, and permission failures.
Fictional vectors may include a human-readable non-sensitive explanation;
they must not contain private provider details, credentials, or a hidden
operational audit record.

| Required capability | Evidence needed to accept | State |
| --- | --- | --- |
| Disclosure and operational-audit review | A fictional category table with one negative vector per category and confirmation that no sensitive detail is required. | `PENDING` |

## Sequencing and readiness

1. TSA-RM-001 through TSA-RM-003 and TSA-DM-001 are accepted in
   `TSA-DEC-001` through `TSA-DEC-004`.
2. Accept or reject TSA-DM-002 through TSA-DM-006 with their listed fictional
   evidence. A rejected recommendation must name the replacement proposal.
3. Confirm all nine routes are explicitly `ACCEPTED` before opening a new
   profile/vector branch. `PENDING`, `UNASSIGNED`, or missing routes block it.
4. In the later branch, map every TSA-REQ and TSA-NFR to positive and negative
   fictional vectors; continue to exclude live integration and production.

## Constraints & risks

- These recommendations are deliberately not a substitute for a real trust,
  legal, security, or release decision.
- An implementation must not reinterpret a fictional attestation, entity,
  permission, freshness threshold, digest, or rejection code as provider
  evidence.
- A generic `Owner 1` record prevents identity coupling; it does not establish
  competence, authorization, independence, or accountability by itself.
- Canonicalization, unit handling, and public error text are compatibility
  contracts once vectors exist. Any later change needs explicit versioning and
  regression evidence.

## Open Questions

1. What claim-class freshness, future-skew, effective-time, captured-time, and
   expiry-time shape should TSA-DM-002 accept for fictional conformance
   vectors?
2. Which fictional entity/permission record shape should TSA-DM-003 accept?
3. Is canonical JSON plus SHA-256 an acceptable fictional-vector baseline, or
   should the first profile nominate another canonicalization/digest method?
4. Does a separately versioned adapter envelope adequately isolate collateral
   scale/valuation work, or should the first candidate instead propose a new
   `sxu-collateral` schema version?
5. Which non-secret categories and explanation limits should TSA-DM-006 use?

## Acceptance Criteria

- **TSA-WB-AC-001:** All nine routes name `Owner 1`, a required capability and
  minimum non-secret evidence without identifying a person, provider,
  credential, or production organization. TSA-RM-001 through TSA-RM-003 and
  TSA-DM-001 are visibly `ACCEPTED`; the remaining routes remain `PENDING`.
- **TSA-WB-AC-002:** Each recommendation maps to its corresponding
  TSA-DM/TSA-REQ/TSA-NFR requirement and states the evidence needed to change
  its status.
- **TSA-WB-AC-003:** A reviewer can accept or reject a single route without
  implicitly accepting any other route or changing runtime behavior.
- **TSA-WB-AC-004:** The workbook neither authorizes a live provider,
  operational action, trusted input, nor production release.
