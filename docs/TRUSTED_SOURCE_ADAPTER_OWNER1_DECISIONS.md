# Trusted source-adapter Owner 1 decisions

**Status:** Non-production planning decisions. This record contains only the
generic `Owner 1` slot, non-secret evidence references, and test-only
outcomes. It does not identify a person, organization, credential, provider,
or legal authority; it does not authenticate data, authorize an action, or
approve deployment or production use.

## Purpose and record rules

The [decision workbook](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md) supplies
proposals. This document is the versioned, repository-visible record selected
by TSA-RM-001. Each accepted or rejected route must name its route ID, generic
slot, capability, evidence reference, decision, and UTC recorded/effective
times. A route not listed here remains `UNASSIGNED` even if the workbook has a
recommendation.

## Accepted decisions

All nine decisions below were accepted as planning-only, conformance-test
choices. They neither establish a live trust anchor nor permit an adapter to
label an input as trusted.

| Record | Route | Owner slot | Capability | Evidence reference | State | Recorded at | Effective at | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSA-DEC-001 | TSA-RM-001 | `Owner 1` | Decision-record design review | [Workbook: routing-model recommendations](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#routing-model-recommendations) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Store each decision in a versioned, repository-visible, non-secret planning/profile-review artifact. |
| TSA-DEC-002 | TSA-RM-002 | `Owner 1` | Traceability and review-boundary design | [Workbook: routing-model recommendations](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#routing-model-recommendations) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Keep a distinct decision record per route; shared evidence may be cited but cannot share acceptance state. |
| TSA-DEC-003 | TSA-RM-003 | `Owner 1` | Non-secret evidence and privacy review | [Workbook: generic Owner 1 record](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#generic-owner-1-record) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Record generic capability tags, a review-artifact reference, and rationale; do not store a named organization, account, credential, or personal identity. |
| TSA-DEC-004 | TSA-DM-001 | `Owner 1` | Trust-boundary and security review | [Workbook: TSA-DM-001](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-001--trust-anchor-shape) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Use `fixture-attestation/1` only for fictional conformance vectors. It is simulated, carries no signing material, and must never set `originAuthenticated` to `true`. |
| TSA-DEC-005 | TSA-DM-002 | `Owner 1` | Time, replay, and policy review | [Workbook: TSA-DM-002](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-002--freshness-and-replay-shape) | `ACCEPTED` | 2026-11-29T23:27:45Z | 2026-11-29T23:27:45Z | Use per-claim-class `max_age_seconds`, require `effective_at <= as_of`, `captured_at <= as_of`, and `as_of < expires_at`, and use zero future skew in fictional vectors. A replay is `HISTORICAL_ONLY`, never fresh/current. |
| TSA-DEC-006 | TSA-DM-003 | `Owner 1` | Entity, permission, and operational-policy review | [Workbook: TSA-DM-003](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-003--entity-and-permission-shape) | `ACCEPTED` | 2026-11-29T23:27:45Z | 2026-11-29T23:27:45Z | Use `fixture-permission/1` with exact source entity, target entity, action, policy version, effective/expiry times, and `ALLOWED`/`DENIED`/`UNKNOWN` status. Missing, stale, conflicting, or unknown permission is denied; aliases cannot grant a right. |
| TSA-DEC-007 | TSA-DM-004 | `Owner 1` | Data-minimization and reproducibility review | [Workbook: TSA-DM-004](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-004--canonicalization-and-retention-shape) | `ACCEPTED` | 2026-11-29T23:27:45Z | 2026-11-29T23:27:45Z | Reuse FlowCompass sorted-key `canonicalJson` plus SHA-256, sort record collections by stable ID before hashing, and retain only fictional envelopes, retrieval references, versions, digests, and normalized-output hashes in FlowCompass. |
| TSA-DEC-008 | TSA-DM-005 | `Owner 1` | Contract and unit/valuation review | [Workbook: TSA-DM-005](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-005--collateral-scale-and-valuation-shape) | `ACCEPTED` | 2026-11-29T23:27:45Z | 2026-11-29T23:27:45Z | Use `trusted-adapter-envelope/1` around the existing collateral input; require `amount_unit` equal to currency, `unit_scale` equal to `1`, valuation basis/as-of, lot/claim IDs, and bound configuration/request hashes. Reject scale conversion, `USD_mm`, missing units, or stale valuations. |
| TSA-DEC-009 | TSA-DM-006 | `Owner 1` | Disclosure and operational-audit review | [Workbook: TSA-DM-006](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-006--rejection-visibility-shape) | `ACCEPTED` | 2026-11-29T23:27:45Z | 2026-11-29T23:27:45Z | Emit one stable public primary code from schema/version, identity, authority, unit, clock, lineage, reconciliation, or permission categories with a safe remediation message. Do not expose provider IDs, credentials, payload fragments, or operational details. |

## Decision completion

All nine current routing-model and adapter-gate routes are explicitly
`ACCEPTED`. This unlocks a separate, still non-production branch to scope a
versioned profile and fictional positive/negative conformance vectors. It does
not unlock implementation of an adapter or any live, legal, operational, or
production action.

## Constraints & risks

- `fixture-attestation/1` is a fictional conformance shape, not a substitute
  for signed attestation, workload identity, mTLS, or another live mechanism.
- The routing decisions define only documentation and review traceability.
  They do not create a production authorization model.
- Future decisions must add a new dated record. They must not edit or broaden
  an accepted record to imply a different route or authority.

## Open Questions

1. What is the smallest versioned profile schema that can express the nine
   accepted decisions without changing existing source-map or collateral
   behavior?
2. Which minimal fictional positive and negative vectors prove every TSA-REQ
   and TSA-NFR, including stale replay, denied permission, unit ambiguity,
   digest tamper, and public-code cases?
3. Which existing mapper-facing test boundary should host the profile/vector
   tests without adding provider connectivity or secrets?

## Acceptance Criteria

- **TSA-DEC-AC-001:** Each recorded decision has a unique route ID, generic
  `Owner 1` slot, capability, non-secret evidence reference, explicit outcome,
  and UTC recorded/effective time.
- **TSA-DEC-AC-002:** TSA-DEC-004 preserves the simulated-only constraint and
  cannot set `originAuthenticated` to `true`.
- **TSA-DEC-AC-003:** All nine current routes are explicitly `ACCEPTED`, and
  every adapter decision preserves the documented simulated-only, fail-closed,
  native-unit, or non-secret boundary.
- **TSA-DEC-AC-004:** This record makes no provider, credential, legal,
  operational, deployment, or production claim.
