# FlowCompass

**FlowCompass** is the standalone development and user acceptance testing (UAT) home for **Sources & Uses (SXU)**, the funding allocation model in [QuantMeridian](https://github.com/thatquantguy44/QuantMeridian). Its front end, Python service, and contracts were extracted from QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` for parity work.

The current objective is to bring over SXU in its current QuantMeridian state
as faithfully as practical, including its frontend appearance and workflows,
with SXU as the only module exposed here. FlowCompass is where ongoing SXU
development and UAT happen; reviewed changes are promoted back to QuantMeridian
over time. The [current-state audit](docs/SXU_PORT_AUDIT.md) pins QuantMeridian
revision `d19e30c10dca28f951b379dd6f3294d24c1cda45` and records all 171 portable
files matching this port. The SXU-only terminal frame and routing are implemented
with [slice 2 browser and visual evidence](docs/SXU_SLICE2_VERIFICATION.md).
SXU-only commands, full-page Guides and local status adapters are implemented
with [slice 3 verification and the owner's current-state UAT decision](docs/SXU_SLICE3_VERIFICATION.md#owner-decision-and-remaining-integration).
The 2026-11-27 acceptance applies to the exact current-state candidate and
documented limits. Subsequent changes still require their own review and the
QuantMeridian integration gate.

## Planning documents

- [Independent model validation](docs/model-validation/README.md): frozen rules, separate dense reference, eight exact cases and reproducible discrepancy reports.

- [Canonical handoff](docs/handoff.md): current status, newest checkpoint,
  stopping point, ordered priorities, verification, and next pickup. Read it
  first.
- [Initial specification](docs/SPEC.md): scope, requirements, and acceptance criteria.
- [Quant demo runbooks](docs/demo-runbooks/README.md): foundations, daily funding,
  repo refinancing and maturity-cliff walkthroughs with embedded screenshots,
  independent calculations, evidence manifests and a plan for remaining scenarios.
- [Migration plan](docs/PLAN.md): extraction, parity, UAT, and integration gates;
  the handoff owns current project order.
- [Roadmap](docs/ROADMAP.md): milestone background and decision points; the
  handoff owns current project order.
- [Extraction record](docs/EXTRACTION.md): pinned source revision, included scope, and local validation.
- [Current-state port audit](docs/SXU_PORT_AUDIT.md): current QuantMeridian source comparison, frontend gaps, and bounded implementation slices.
- [Owner parity and UAT decision](docs/UAT_DECISION.md): accepted code revision,
  evidence, and limits of the FC-001 review gate.
- [Handoff workflow](docs/HANDOFF_WORKFLOW.md): Git and filesystem checkpoint
  commands, hooks, CI, and recovery.
- [Identity history rewrite proposal](docs/IDENTITY_HISTORY_REWRITE.md): prepared cleanup scope, checkpoint constraints, and coordinated QuantMeridian repinning for owner review.

The master handoff records the current gate status and next pickup.

Contributors and agents should read the master handoff's current state and
newest entry before beginning work. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Relationship to QuantMeridian

- **FlowCompass** owns the portable SXU model and Python service, portable front end, versioned contracts, fictional fixtures, and port manifest for independent development and UAT.
- **QuantMeridian** owns its integrated terminal shell, navigation, authentication, storage, provider adapters, deployment, and terminal-only SXU adaptations.
- Future changes move through an exact-revision, manifest-scoped, reviewed integration. Repository synchronization has not been automated.

The QuantMeridian link requires access to that private repository. The owner
accepted FlowCompass's pinned parity and browser UAT review. FlowCompass PR #4
merged that record; QuantMeridian PR #238 merged the first sync-back, and PR
#239 merged the [local promotion gate](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/PROMOTION_GATE.md).
The owner subsequently accepted the [recurring ownership split](docs/SPEC.md#dependencies-and-ownership).
Passing local tests or the promotion gate does not grant production approval.
The owner does not plan to pay for GitHub Actions; billing-blocked jobs have not
run and must not be reported as passing checks.

## Local development

Requires Node.js and Python 3.12+ with the ability to install SciPy. Run these
commands from any FlowCompass checkout:

```bash
npm ci
npm run setup:sxu
npm run dev:sxu
```

Open the printed FlowCompass URL. Setup creates a repository-local Python
environment on macOS, Linux, or Windows; the launcher finds it automatically.
The launcher binds both services to localhost and gives them a matching
ephemeral credential. Override `SXU_PORT`, `SXU_WEB_PORT`, or `SXU_PYTHON` if
needed. The browser Synthetic PoC is visibly labeled SIM; the workspace uses
the Python service for verified user-book solves.

The root URL opens `/sources-uses`, retaining mode hashes and query parameters.
The frame exposes only SXU, with a collapsible desktop sidebar and a phone
navigation drawer. Market feeds are explicitly unavailable in this standalone
workbench; the module's SIM switch keeps its existing scope.

Open command search with the header button, Ctrl/⌘+K, or `/` outside text entry.
Use arrow keys and Enter to select an SXU action; Escape closes the search.
Alt+1 returns to SXU outside text fields and dialogs. Existing dialogs retain
their keyboard control.

The documentation library is at `/guides`, with full-page readers at
`/guides/SXU/help` and `/guides/SXU/whitepaper`. The module's existing
**Browse guides** button still opens its workspace templates.

In the workspace, **Explore fictional demos** opens twelve opt-in SXU use-case
packs. Each has base, stress, and hard-gap examples and a guided comparison
using the verified local service. Loading a pack makes a separate editable SIM
book; workspace templates still start empty. The [demo scope and data
boundaries](docs/SXU_DEMO_PACKS.md) describe what each result can establish.
The added collateral-haircut case shows modeled repo coverage and facility
substitution; the legal-entity ring-fence case keeps cross-entity lanes
explicitly denied even when another entity has spare cash. All amounts in the
gallery are fictional USD millions. Neither case proves collateral rights,
facility commitments or legal transfer approval.

The **Funding decision lab** adds timing-constrained allocation, entity-level
liquidity and explicit permission scenarios, and a shared-reservation
cost–resilience frontier. Its signed-export boundary is implemented for
conformance; a real source remains unconfigured by user choice. See the
[decision lab walkthrough](docs/decision-lab/README.md).

The **Platform showcase** entry connects a reproducible funding-ledger packet to
verified allocation, payment triage, source outage, cost of resilience, intraday
timing, explanation and historical replay. It includes visible adapter rejection
examples and downloadable evidence. See the [short walkthrough](docs/showcase/README.md).
The adapter checks fictional internal consistency; source origin stays unauthenticated.

The [intraday settlement demonstration](docs/intraday/README.md) separates
verified amount coverage from declared deadline coverage, with timely, late,
and hard-gap cases. Per-use reports split timely, late, blocked and unallocated
funding. `npm run benchmark:sxu` measures deterministic verified funding workloads
against analytical cost expectations.

The payment-day triage pack covers fictional payroll, tax, margin, settlement,
and supplier uses with explicit hard/soft priorities. Its hash-bound intraday
examples keep modeled amount coverage separate from declared source arrival and
payment deadlines; they do not establish payment authority or settlement.

The counterparty-outage pack removes a fictional declared line under a stated
what-if, preserves hard-use coverage where modeled capacity permits, and makes
any uncovered soft use visible. Its companion context binds the invented line
and counterparty labels to the exact book before the resilience panel can run
the explicit 0%-retained source-removal comparison. It does not establish a
real outage, counterparty condition, availability, recovery, or funding action.

The Cost-of-resilience pack compares a lower-cost fictional one-day line mix
with a higher-cost fictional 30-day facility mix. Its hash-bound context can
test the declared loss of the one-day line and report modeled coverage,
capacity, and source-cost changes. It does not establish a market quote,
commitment, availability, realized saving, or funding action.

Matching daily-funding, repo, margin, payment-day, and funding-cost books also offer opt-in
fictional evidence examples in their existing analysis panels. Daily funding,
repo, and margin include populated, incomplete, and mismatched cases; cost has
declared and missing movement-fee cases. They show when a balance, rollover,
timing, or cost claim is unavailable.
An unchanged collateral-haircut base or stress book can also load opt-in
fictional lot and commitment snapshots for a separate collateral assessment;
missing commitment evidence withholds support. The assessment does not reserve
a lot or authenticate its origin.

**Preflight source file** checks a versioned offline source export before
loading a browser copy; the [source-map contract](docs/SXU_SOURCE_MAP.md)
defines required units, identities, clocks, eligibility, and limits. Neither
path authenticates a provider or connects to production data.
The [historical case bundle](docs/SXU_CASE_BUNDLE.md) links an unchanged pinned
demo or mapped packet to its checked analysis identities for explicit replay.
The [PR #8 promotion-scope audit](docs/SXU_PR8_PROMOTION_SCOPE.md) identifies
the portable dependency closure and separate QuantMeridian review steps.

For local documentation, unit, contract, parity, and build checks:

```bash
npm run docs:check
npm run typecheck
npm test
npm run test:python
npm run test:handoff
npm run test:parity
npm run build
```

`test:parity` checks the FlowCompass service against fictional fixture results
from the recorded QuantMeridian revision. It checks the fixture's pinned Git
blob and reports when a local QuantMeridian checkout is absent. To compare both
running implementations directly, use a local QuantMeridian checkout that
contains commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145`:

```bash
npm run test:parity:dual
# If the checkout is not at ../QuantMeridian:
npm run test:parity:dual -- --qm /path/to/QuantMeridian
```

The dual-runtime command extracts the service and optimization core from that
exact Git commit into a temporary directory and runs them in a separate Python
process from FlowCompass. It compares three fictional solves, invalid-request
behavior, and a fault-injected unverified result. Stable numerical outputs use
absolute tolerance `1e-7` and relative tolerance `1e-9`; solver timing and
installed SciPy version are excluded. A missing checkout or pinned Git object
fails this command with recovery instructions. The GitHub workflow runs the
fixture check and does not check out the private QuantMeridian source.
Both source trees use the local Python environment, so this tests source
behavior under shared dependencies rather than separate dependency builds.
Record a dual-runtime result separately in [UAT evidence](docs/UAT.md).

## Browser UAT check

Install the test browser once, then run the fictional end-to-end workflow from
any FlowCompass checkout:

```bash
npm run setup:browser
npm run test:e2e
```

The test starts its own local service and workbench on available loopback ports.
It checks a verified SIM allocation, infeasible and invalid edits, and an
unavailable service without a stale allocation. Test reports and traces stay
in ignored `.data/`. See [UAT checks](docs/UAT.md) for the expected results
and evidence record.

## Local SXU port checks

For a local QuantMeridian checkout beside FlowCompass, this previews the
manifest-scoped SXU differences without changing either repository:

```bash
npm run port:sxu
```

The sibling `../QuantMeridian` path is only a default. Use `--source` when
importing from another local checkout. After FlowCompass changes pass parity
and review, preview the reverse direction with:

```bash
npm run port:sxu -- --direction export
```

Use `--target` if the QuantMeridian checkout is elsewhere. Append `--apply`
only after reviewing the reported changes. The helper checks the pinned
baseline and refuses to overwrite a
missing or diverged target or copy uncommitted source files. It copies only the
portable files listed in `scripts/sxu-port-manifest.json`; terminal integration,
FlowCompass-specific shell files, and release review remain separate.
For a promotion candidate, pin the exact FlowCompass revision and run the
QuantMeridian promotion gate in a full local checkout. Review the terminal
changes, result receipt and rollback in the QuantMeridian PR; the port helper's
copy operation alone does not accept a release.

Qualified benchmark loading and authenticated review history still require separate integrations. An unavailable source is reported as unavailable; it does not create a substitute result. This local setup does not confer production or execution authority.
