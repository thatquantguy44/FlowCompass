# Trusted source-adapter decision matrix

**Status:** Draft review aid. This document is planning-only and uses one
generic, configurable review slot called `Owner 1`. It does not identify a
person, team, provider, account, credential, or production operator; it does
not approve a connector, trusted input, operational action, or deployment.

## Purpose and scope

The [trusted source-adapter conformance specification](TRUSTED_SOURCE_ADAPTER_CONFORMANCE.md)
has six decisions that must be resolved before a versioned conformance profile
or fictional vectors are scoped. This matrix makes the review route explicit
without implying that FlowCompass or QuantMeridian is production-ready.

### In scope

- A portable route for recording the required review capability, evidence
  reference, decision state, and generic slot for each open question.
- An interchangeable default slot, `Owner 1`, that can be configured per gate
  or reassigned without changing profile, mapper, fixture, or solver behavior.
- A visible `UNASSIGNED`, `PENDING`, `ACCEPTED`, or `REJECTED` decision state.

### Explicitly out of scope

- Assigning a real person, provider, team, account, credential, or legal
  authority to a slot.
- Connecting to a provider, handling restricted data, authorizing an
  operational action, or admitting an adapter result as trusted.
- Production readiness, deployment, service-level commitments, or monitoring.

## Configurable, interchangeable routing model

Every gate initially routes to `Owner 1`. The label is deliberately generic:
it represents a review slot, not an identity or standing authority. A reviewer
may configure a different `Owner 1` assignment for each gate as long as the
record names the required capability and a non-secret evidence reference.

Each routing record must contain:

- the decision-matrix ID and linked requirement/open-question IDs;
- the literal generic slot identifier `Owner 1`;
- the required review capability rather than a hard-coded organization;
- a non-secret evidence or review reference;
- an explicit state: `UNASSIGNED`, `PENDING`, `ACCEPTED`, or `REJECTED`;
- effective and recorded times if the record is accepted or rejected.

Assignment or reassignment of `Owner 1` is metadata only. It cannot promote an
input from untrusted to trusted, waive a validation failure, create legal or
operational authority, or authorize production. A missing record, missing
capability, or `UNASSIGNED`/`PENDING` state blocks the related next-phase work.

## Decision matrix

| ID | Decision to record | Linked requirements | Default route | Required capability | Minimum evidence | Initial state |
| --- | --- | --- | --- | --- | --- | --- |
| TSA-DM-001 | Select the reviewed non-secret trust-anchor mechanism for connector/session binding. | TSA-REQ-001, TSA-REQ-008, TSA-REQ-009; Open Question 1 | `Owner 1` | Trust-boundary and security review | Fictional mechanism description and failure mode | `UNASSIGNED` |
| TSA-DM-002 | Set freshness thresholds and exception/replay policy by claim type. | TSA-REQ-004; Open Question 2 | `Owner 1` | Time, replay, and policy review | Fictional claim-class schedule and fail-closed cases | `UNASSIGNED` |
| TSA-DM-003 | Select canonical legal-entity aliases and permission authorities. | TSA-REQ-005, TSA-REQ-006; Open Question 3 | `Owner 1` | Entity, permission, and operational-policy review | Fictional authority map and denied-lane examples | `UNASSIGNED` |
| TSA-DM-004 | Set canonicalization and retention rules for reproducible digests. | TSA-REQ-002, TSA-REQ-009, TSA-NFR-002; Open Question 4 | `Owner 1` | Data-minimization and reproducibility review | Fictional payload-redaction and digest examples | `UNASSIGNED` |
| TSA-DM-005 | Choose whether a future collateral schema or adapter envelope binds scale and valuation basis. | TSA-REQ-003, TSA-REQ-006; Open Question 5 | `Owner 1` | Contract and unit/valuation review | Fictional native-unit and rejected-ambiguous-scale examples | `UNASSIGNED` |
| TSA-DM-006 | Set safe visibility rules for rejection codes. | TSA-REQ-010; Open Question 6 | `Owner 1` | Disclosure and operational-audit review | Fictional public/private code classification | `UNASSIGNED` |

The [decision workbook](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md) gives
each matrix row a test-only proposal and the evidence required to accept or
reject it. Its recommendations are `PENDING`; they do not change this matrix's
initial `UNASSIGNED` state or grant any authority.

Accepted and rejected outcomes are recorded separately in
[the Owner 1 decision record](TRUSTED_SOURCE_ADAPTER_OWNER1_DECISIONS.md).
All six adapter gates now have non-production decisions: simulated-only
`fixture-attestation/1`; per-claim freshness/replay; fail-closed fictional
permissions; canonical JSON/SHA-256; native-unit adapter-envelope collateral;
and non-secret public rejection codes. None is a live or operational approval.

## Constraints & risks

- `Owner 1` must not conceal a missing review. A generic slot with no
  capability, evidence, or state is `UNASSIGNED`, not approved.
- The same configured reviewer may fill multiple slots only when the eventual
  review policy permits it; this draft neither requires nor assumes that.
- A reassignment changes only who can record a future decision. It cannot
  silently modify a prior accepted/rejected record or validation outcome.
- These are fictional planning records. They cannot establish provider access,
  real-world authority, production readiness, or a trusted data claim.

## Open Questions

1. Where should non-secret routing records be stored and reviewed before any
   implementation exists: a versioned profile review artifact, a PR template,
   or another approved planning record?
2. Should `Owner 1` assignments be independently reviewed for every gate, or
   may one configuration record cover multiple gates when its capability
   evidence explicitly covers each one?
3. What non-secret evidence format is sufficient to show the required review
   capability without embedding a named production organization or identity?

## Acceptance Criteria

- **TSA-DM-AC-001:** Each of TSA-DM-001 through TSA-DM-006 has a visible
  `Owner 1` route, required capability, linked requirement/open question,
  minimum evidence, and explicit initial state.
- **TSA-DM-AC-002:** Reassigning `Owner 1` is demonstrably metadata-only and
  cannot alter mapper behavior, validation, trusted admission, or production
  authority.
- **TSA-DM-AC-003:** No matrix entry identifies a provider, credential,
  production organization, or real-world authority, and all six entries begin
  `UNASSIGNED`.
