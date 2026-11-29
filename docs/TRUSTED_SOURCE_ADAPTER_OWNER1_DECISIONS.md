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

All four decisions below were accepted as planning-only, conformance-test
choices. They neither establish a live trust anchor nor permit an adapter to
label an input as trusted.

| Record | Route | Owner slot | Capability | Evidence reference | State | Recorded at | Effective at | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSA-DEC-001 | TSA-RM-001 | `Owner 1` | Decision-record design review | [Workbook: routing-model recommendations](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#routing-model-recommendations) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Store each decision in a versioned, repository-visible, non-secret planning/profile-review artifact. |
| TSA-DEC-002 | TSA-RM-002 | `Owner 1` | Traceability and review-boundary design | [Workbook: routing-model recommendations](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#routing-model-recommendations) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Keep a distinct decision record per route; shared evidence may be cited but cannot share acceptance state. |
| TSA-DEC-003 | TSA-RM-003 | `Owner 1` | Non-secret evidence and privacy review | [Workbook: generic Owner 1 record](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#generic-owner-1-record) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Record generic capability tags, a review-artifact reference, and rationale; do not store a named organization, account, credential, or personal identity. |
| TSA-DEC-004 | TSA-DM-001 | `Owner 1` | Trust-boundary and security review | [Workbook: TSA-DM-001](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md#tsa-dm-001--trust-anchor-shape) | `ACCEPTED` | 2026-11-29T23:16:25Z | 2026-11-29T23:16:25Z | Use `fixture-attestation/1` only for fictional conformance vectors. It is simulated, carries no signing material, and must never set `originAuthenticated` to `true`. |

## Remaining routes

`TSA-DM-002` through `TSA-DM-006` remain `UNASSIGNED`. Their workbook
recommendations are `PENDING`; neither the generic `Owner 1` label nor any
accepted record above implies approval of them.

## Constraints & risks

- `fixture-attestation/1` is a fictional conformance shape, not a substitute
  for signed attestation, workload identity, mTLS, or another live mechanism.
- The routing decisions define only documentation and review traceability.
  They do not create a production authorization model.
- Future decisions must add a new dated record. They must not edit or broaden
  an accepted record to imply a different route or authority.

## Open Questions

1. What claim-class freshness, future-skew, effective-time, captured-time, and
   expiry-time shape should TSA-DM-002 accept for fictional conformance
   vectors?
2. Which fictional entity/permission record shape should TSA-DM-003 accept?
3. Should TSA-DM-004 adopt the workbook's canonical JSON plus SHA-256
   recommendation, or a different fictional-vector baseline?
4. Should TSA-DM-005 use a versioned adapter envelope or propose a new
   `sxu-collateral` schema version?
5. Which non-secret categories and explanation limits should TSA-DM-006 use?

## Acceptance Criteria

- **TSA-DEC-AC-001:** Each recorded decision has a unique route ID, generic
  `Owner 1` slot, capability, non-secret evidence reference, explicit outcome,
  and UTC recorded/effective time.
- **TSA-DEC-AC-002:** TSA-DEC-004 preserves the simulated-only constraint and
  cannot set `originAuthenticated` to `true`.
- **TSA-DEC-AC-003:** TSA-DM-002 through TSA-DM-006 remain visibly
  `UNASSIGNED` until separate decisions are recorded.
- **TSA-DEC-AC-004:** This record makes no provider, credential, legal,
  operational, deployment, or production claim.
