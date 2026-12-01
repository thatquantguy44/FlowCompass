# Funding decision optimization specification

The user authorized priorities 2–5 on a new branch: timing-aware allocation,
entity-level funding analytics, an authenticated read-only integration boundary,
and a cost–resilience frontier. The user selected **build the boundary now;
choose a real source later**. This is implementation authorization for this
branch, not live-source or deployment approval. PR #21 is merged.

- REQ-TIME: A separate versioned request must optimize only funding lanes whose
  declared availability is on or before the use deadline, preserving original
  eligibility, calendar/cutoff and priority rules. Return the amount-only base,
  transformed request, verified timed solution and excluded-lane reasons.
- REQ-ENTITY: Report capacity, demand, allocations, idle cash, inbound/outbound
  flows and denied cross-entity lanes by legal entity. Explicit dated permission
  scenarios must have their own identities and results; never infer permission.
- REQ-FRONTIER: Optimize one shared reservation decision against declared source
  losses with scenario-specific allocation recourse. Produce a target-coverage
  grid with cost, reservation and verified per-scenario outcomes; hard uses
  remain fully covered. No infeasible/unverified point has a valid allocation.
- REQ-SOURCE: Implement a server-only signed-file verifier using independently
  configured Ed25519 public keys bound to source and audience. Validate content,
  retrieval identity, freshness and signatures; no network source is selected.
  Use ephemeral test keys only for conformance, and keep origin unapproved.
- NFR-COMPAT: Existing v1/v2 solve behavior and contracts remain unchanged.
- NFR-VERIFY: Hash-bind inputs; independently check all numerical outputs,
  including robust reservations, capacities, coverage, cost and priority locks.
- NFR-BOUNDS: Retain 50-source/50-use limits, 512 KiB input, worker isolation
  and deadline. Bound frontier to 8 scenarios and 10 target points.
- NFR-UX: Expose opt-in fictional examples, explicit units, result clearing,
  error states and exports; existing workspaces must never gain implicit inputs.
