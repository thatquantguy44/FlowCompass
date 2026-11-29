# Trusted source-adapter conformance

**Status:** Draft requirements for review. This document is planning-only: it
does not add a provider connector, credential, live-data path, operational
approval, production release, or solve-model change.

## Problem statement

The existing `sxu-source-map/1` preflight can normalize a supplied packet into
an SXU configuration and `sxu-context/1` evidence, but it deliberately treats
the source-system name, export identifier, evidence origin, clocks, provenance,
and reconciliation as unauthenticated claims. A future trusted adapter needs a
reviewable contract that can distinguish a syntactically valid packet from a
packet whose origin, authority, units, timing, lineage, and reconciliation have
been verified by an approved integration boundary.

The intended decision is whether an adapter output may be labeled as trusted
input to the existing SXU analysis workflow. It is not a decision to fund,
transfer, reserve collateral, execute a transaction, or deploy a connector.

## Scope and ownership

### In scope

- A portable, versioned trusted-source-adapter conformance profile to be
  specified before any adapter implementation.
- Required identity, authorization, lineage, unit, time, reconciliation, and
  legal-permission assertions for each accepted mapped claim.
- Fail-closed outcomes and future fictional conformance vectors for accepted
  and rejected inputs.
- Traceability from an adapter output to an immutable source retrieval and the
  exact normalized SXU configuration/context it produced.

### Explicitly out of scope

- Provider, warehouse, custody, collateral, payment, or identity-service SDKs.
- Credential acquisition, storage, rotation, network access, token contents,
  signing-key management, or deployment.
- Making an operational funding, collateral, transfer, legal, or production-use
  decision.
- Changing the continuous-LP solver, supported v1/v2 solve contracts, existing
  `sxu-source-map/1` behavior, or the current `sxu-collateral/1` schema.
- Interpreting absent, incomplete, or conflicting records as trusted evidence.

The FlowCompass portable-profile boundary and the future QuantMeridian runtime
boundary remain separate functional responsibilities. This draft does not
assign a named person, team, provider, or production operator to either
boundary. Review routing uses the configurable, interchangeable `Owner 1`
slot in the [decision matrix](TRUSTED_SOURCE_ADAPTER_DECISION_MATRIX.md): a
slot assignment coordinates review only and cannot itself authenticate an
input, authorize an action, or approve production use. Neither boundary may
infer the other from a successful local preflight.

## Existing contract boundary

The profile builds on, rather than changes, the existing
[`sxu-source-map/1`](SXU_SOURCE_MAP.md) mapping and `sxu-context/1` evidence.
The current source-map contract requires one currency, an exact native amount
unit, explicit allowed/denied eligibility pairs, and evidence clocks, but it
sets `lineage.originAuthenticated` to `false`. A trusted profile must bind an
approved external verification result to that normalized output; a submitted
`provider`, `warehouse`, `RECONCILED`, or origin string is never sufficient.

Gallery packs and their collateral snapshots use fictional USD millions. They
cannot be trusted-adapter inputs without a separately reviewed, explicit unit
conversion. In particular, the current `sxu-collateral/1` snapshot has a
currency code but no amount-scale field, so a future adapter must reject it for
support use until a reviewed contract binds every amount to an unambiguous unit
and valuation basis.

## Functional requirements

| ID | Priority | Requirement | Acceptance test |
| --- | --- | --- | --- |
| TSA-REQ-001 | Must | A candidate profile version must name the source system, connector/integration identity, environment, adapter version, and immutable retrieval reference that were verified by an approved QuantMeridian trust boundary. | A fictional accepted vector has all bindings; a vector missing, altering, or reusing one under another connector is rejected with a named reason. |
| TSA-REQ-002 | Must | Each normalized source, use, eligibility rule, baseline flow, collateral lot, commitment, and assignment must retain a stable upstream identifier and a canonical source-record or source-payload digest. | Reordering independent records preserves the normalized identity; a changed upstream record, duplicate identity, or broken join is rejected. |
| TSA-REQ-003 | Must | Each amount must declare currency and an exact amount unit/scale; no adapter may infer thousands, millions, native units, FX conversion, or valuation basis from a label. | Native-USD and explicit converted examples pass only with the declared conversion evidence; `USD_mm`, omitted scales, mixed scales, or unreviewed FX inputs fail. |
| TSA-REQ-004 | Must | Every trusted claim must include effective, captured, and expiry times, with a declared as-of/horizon binding and a profile-defined freshness decision. | Future, expired, unordered, missing, or cross-record inconsistent clocks fail closed or remain untrusted with an explicit status. |
| TSA-REQ-005 | Must | An `allowed` source/use lane must be backed by an authoritative legal-entity mapping and an effective permission assertion. A missing, denied, stale, or conflicting permission remains denied or unknown. | Ring-fence vectors keep cross-entity lanes blocked despite spare capacity; only an explicit in-force authorized lane can be accepted. |
| TSA-REQ-006 | Must | Collateral support input must bind stable lot/claim IDs, ownership or encumbrance evidence, valuation basis, commitments, eligibility, reuse, delivery, and the source/target entity. | Missing commitment, ambiguous scale, stale valuation, conflict, or absent reuse/delivery permission withholds support and produces a rejection or incomplete status. |
| TSA-REQ-007 | Must | `RECONCILED` may be emitted only when the profile identifies the reconciliation control, compared populations, result, time, and evidence reference. Otherwise the mapped claim is `UNRECONCILED`, `CONFLICT`, `MISSING`, or rejected. | A label-only reconciliation claim fails; a fictional complete reconciliation record passes its structural checks without being treated as a live attestation. |
| TSA-REQ-008 | Must | Validation must be all-or-nothing for trusted admission: unknown fields, duplicate keys, unsupported profile/schema versions, missing required evidence, inconsistent hashes, or any failed binding cannot silently load a trusted workspace. | Negative vectors show path- or assertion-level findings and leave the existing workspace and evidence state unchanged. |
| TSA-REQ-009 | Must | A successful normalization must retain a non-secret audit receipt containing profile/adapter versions, verified connector binding, source retrieval references/digests, normalized configuration/context hashes, validation result, and rejection warnings. | A reviewer can reproduce the receipt from fictional fixtures and detect a changed source packet, configuration, or context hash. |
| TSA-REQ-010 | Should | A future profile must define a stable, non-secret rejection-code taxonomy for identity, authority, unit, clock, lineage, reconciliation, and permission failures. | Each negative conformance vector has one primary code and a human-readable, non-sensitive explanation. |
| TSA-REQ-011 | Must | Each review gate must use a non-secret, configurable routing record whose initial generic slot is `Owner 1`. The slot may be reassigned per gate without changing validation behavior, and assignment alone cannot admit trusted input or grant operational authority. | A fictional review record can reassign `Owner 1` while retaining its gate, capability, evidence reference, and explicit pending/accepted/rejected state; an absent or assignment-only record remains unapproved. |

## Non-functional requirements

| ID | Priority | Requirement | Verification |
| --- | --- | --- | --- |
| TSA-NFR-001 | Must | The profile and its fixtures must be deterministic and replayable without a live provider or secret. | Canonical fixture replay produces stable normalized hashes and receipts. |
| TSA-NFR-002 | Must | No contract, fixture, receipt, log, or browser state may contain credentials, raw authorization tokens, private book data, personal data, or unreduced provider payloads. | Repository scans and fixture review find only fictional/non-secret references. |
| TSA-NFR-003 | Must | Any failure to verify trust, freshness, authority, or lineage must be visible and fail closed; no prior trusted result may be reused as current. | Browser and unit tests exercise failure/reload paths with no trusted allocation or support claim. |
| TSA-NFR-004 | Should | The profile must state supported record-count, payload-size, and timing limits by reference to the existing SXU service, without claiming unmeasured connector latency or capacity. | Profile review identifies inherited limits and marks connector SLOs as unresolved until measured. |
| TSA-NFR-005 | Must | Backward compatibility is explicit: existing `sxu-source-map/1`, demo packs, and untrusted manual inputs retain their current untrusted behavior unless a separately reviewed versioned profile is selected. | Compatibility tests show no silent promotion of existing provenance or reconciliation labels. |
| TSA-NFR-006 | Must | Review routing is portable and interchangeable: it stores only generic slot identifiers, required capabilities, decision state, and non-secret evidence references. It must not embed a person, credential, provider account, or production organization as an authority. | Matrix review confirms every gate defaults to `Owner 1`, can be reassigned without a schema or mapper change, and lacks a claim of production authority. |

## Data and dependency requirements

- **QuantMeridian trust boundary:** verifies the connector/session identity and
  access scope using an approved provider-specific mechanism; it exposes only
  non-secret binding and verification results to the portable profile.
- **Authoritative source records:** provide stable IDs, retrieval references,
  canonical digests, clocks, legal-entity identifiers, and record-level
  evidence. A label or free-text origin is insufficient.
- **Permission authorities:** independently provide lane, transfer, collateral,
  reuse, delivery, facility, and intercompany permissions where applicable.
- **Reconciliation control:** identifies compared populations, outcome and time;
  an adapter cannot self-attest `RECONCILED` without this dependency.
- **Reference data:** supplies reviewed currency/unit/FX and legal-entity
  normalization rules when needed. Unmapped or ambiguous values are rejected.

## Constraints & risks

- A structurally complete packet can still be false, stale, unauthorized, or
  incomplete. The profile narrows what must be proved; it does not prove facts
  by itself.
- Trust-anchor mechanism, freshness thresholds, retention, and authority
  sources are policy decisions that must be approved before implementation.
- Any cross-entity transfer, collateral availability, or facility draw involves
  legal and operational controls outside an LP result.
- Existing fixtures are fictional and may demonstrate only conformance shape;
  they cannot establish production accuracy or provider readiness.
- A future profile/schema or mapper revision requires explicit version
  negotiation and conformance evidence. Silent fallback is prohibited.

## Configurable review routing

The planning draft uses one generic, interchangeable review slot named
`Owner 1`. It is a configurable label, not a person, organization, credential,
provider account, or production authority. A reviewer may configure a distinct
`Owner 1` assignment for each gate, provided the record identifies the
required capability and evidence reference. Reassignment does not alter the
profile, mapper, validation result, or any prior decision state; an absent,
pending, or assignment-only record is not approval.

| Decision gate | Default route | Required review capability |
| --- | --- | --- |
| Portable profile, fictional vectors, and fail-closed mapper behavior | `Owner 1` | Contract and mapper review |
| Trust-anchor method, connector identity, authorization scope, and secret handling | `Owner 1` | Trust-boundary and security review |
| Legal entity, transfer, collateral, reuse, delivery, facility, and intercompany semantics | `Owner 1` | Applicable policy and operational review |
| Any future admission, deployment, or monitoring proposal | `Owner 1` | Separately approved release review; not authorized by this draft |

The [decision matrix](TRUSTED_SOURCE_ADAPTER_DECISION_MATRIX.md) defines the
six required routing records and what they must contain. It does not create an
integration, assign a real-world authority, or make a production decision.
The companion [decision workbook](TRUSTED_SOURCE_ADAPTER_DECISION_WORKBOOK.md)
offers `PENDING` test-only recommendations and evidence criteria for each
route; its accepted/rejected outcomes are recorded in the
[Owner 1 decision record](TRUSTED_SOURCE_ADAPTER_OWNER1_DECISIONS.md). Neither
document is an accepted profile or operating policy.

## Open Questions

1. Which approved trust mechanism supplies the non-secret connector/session
   binding: signed attestation, workload identity, mTLS-bound retrieval, or a
   different reviewed control?
2. What freshness thresholds apply by claim type, and which configured
   `Owner 1` review capability decides exceptions or historical/replay use?
3. Which authority is canonical for legal-entity aliases and for each transfer,
   collateral, reuse, delivery, and facility permission?
4. Which canonicalization and retention rules permit reproducible digests
   without retaining restricted provider payloads in FlowCompass?
5. Is a new `sxu-collateral` version required to carry amount unit/scale and
   valuation basis, or will a separately versioned adapter envelope bind them?
6. Which rejection codes are safe to show to an end user versus retain only in
   the QuantMeridian operational audit record?

## Acceptance Criteria

- **TSA-AC-001:** Review accepts the in-scope/out-of-scope boundary and assigns
  configurable `Owner 1` routing records and required capabilities for every
  open question before implementation begins.
- **TSA-AC-002:** A subsequent versioned profile maps each TSA-REQ and TSA-NFR
  to fictional positive and negative vectors, including identity, unit, clock,
  lineage, reconciliation, legal-permission, and collateral-scale failures.
- **TSA-AC-003:** The implementation review proves that current untrusted
  `sxu-source-map/1`, demo, and manual-input paths retain their existing
  behavior and cannot gain trusted status by field labels alone.
- **TSA-AC-004:** QuantMeridian separately approves its runtime trust boundary,
  credential handling, authorization policy, and operational review before any
  non-fictional adapter output is admitted.
- **TSA-AC-005:** No production, funding, collateral, transfer, or deployment
  approval is claimed by completion of this specification or its future
  fictional conformance tests.
