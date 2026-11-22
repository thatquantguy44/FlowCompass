# Sources & Uses model service (spec012)

The request-only local service solves user-supplied, single-currency continuous
funding books on the shared `optimization_core` / SciPy HiGHS backend. Explicit
compatibility, nominal capacity, haircut-adjusted coverage, hard obligations and
lexicographic soft tiers are independently checked. Both the Python service and
terminal adapter reconcile results; infeasible/unverified runs display no plan.

## Local workspace

```bash
python3 -m venv .data/sxu-venv
.data/sxu-venv/bin/pip install ./services/optimization_core -e ./services/sources_uses_api
SXU_PYTHON=.data/sxu-venv/bin/python npm run dev:sxu
```

The launcher starts the private service on 8015 and terminal on 5173 (override
`SXU_PORT` / `SXU_TERMINAL_PORT`), supplying matching ephemeral local credentials
when no token is configured. Existing listeners are left alone. Open the printed
workspace URL, import/create a book, explicitly allow pairs and select **Solve
funding book**. It never selects another book or inserts synthetic data on failure.
For an existing terminal, configure server-side `SOURCES_USES_API_URL` and
`SOURCES_USES_API_TOKEN`; start uvicorn with the same token and
`SXU_MODEL_BINDING=local-sxu-lp-v1`. Production requires explicit
`SXU_PRODUCTION_ENABLED=true`, the terminal's `SXU_TRUSTED_ACCESS_BOUNDARY=true`
and the service's `SXU_ENV=production`. These switches do not create a reviewed
operational deployment or grant execution authority.

## Model and limits

- Minimize each soft tier's weighted shortfall, fixing each optimum, then minimize
  source funding cost. Annual reported objective adds the fixed shortfall penalty
  costs: `sum(nominal * source_cost_bps + shortfall * penalty_bps) / 10000`.
- Bid rates are descriptive in this minimum-cost model. No idle, tenor, transfer,
  movement, activation or other showcase penalty is silently added.
- Maximum tickets cap each lane's nominal flow. Positive minimum tickets and lot
  sizes require the later MIP capability and are explicitly rejected.
- At most 50 sources, 50 uses and 20 tiers; amounts at most 1e12. Positive demands
  are at least 1e-6 native units and their min/max ratio is at least 1e-6. Positive
  within-objective coefficients and within-tier weighted demands have min/max
  ratio at least 1e-6. Relevant positive capacity/demand scale must be at least
  1e-6; nonzero haircut coverage factors must be at least 1e-6. Inputs outside
  the supported range are rejected, never rounded into another book.
- Business bounds use per-record relative tolerance (1e-9 times the bound, with
  a 1e-9 scale floor). Recomputed amounts use 1e-8 absolute / 1e-9 relative
  tolerance; normalized primal/dual checks use 1e-7. Unverified numerical results
  are withheld. Duals describe the final LP stage conditional on fixed tiers.
- One active subprocess per service; 20-second hard deadline, killed and reaped
  on timeout. HTTP bodies are bounded to 512 KiB. No warehouse connection exists.
- Service source modes are USER_INPUT, SIM or MIXED according to explicit record
  provenance. User-input schema validation does not authenticate market origin.
  The terminal records metadata in OPT's in-memory session log, not a durable audit.

The local Python and terminal suites use declared fictional fixtures. Browser
equivalence with the QuantMeridian baseline remains a UAT gate; see
`docs/EXTRACTION.md`.

## Source evidence and current-plan comparison

The workspace's **Source evidence and current plan** panel creates or imports a
`sxu-context/1` JSON file. Source capacity and rate evidence, use obligations and
compatibility evidence retain origin, effective/captured/expiry timestamps,
reconciliation state and provenance. The template leaves observations unknown;
its as-of is the requested analysis cutoff, not an invented provider timestamp.
Full offset and microsecond comparisons are preserved across Python and TypeScript.

The optional current plan records the same configuration hash, currency and as-of,
nominal flows and an explicit movement-cost rate. Comparison is withheld if its
flows violate capacity, eligibility, coverage, maximum tickets or the fixed
priority outcomes. Annual costs scale by the selected calendar-day horizon /365.
Movement cost uses the sum of absolute lane changes (both removals and additions).
A missing fee leaves net savings unavailable, while an absent/invalid baseline
produces no savings claim. These are modeled comparisons of declared inputs.

`POST /v1/analyze` accepts `sxu-analysis/1`, wrapping the unchanged v1 solve request
and its context. Its context hash is invariant to record ordering and binds every
metadata/baseline field. TypeScript independently recomputes the returned evidence
and comparison before displaying them. Existing v1 book imports remain supported.
Reported evidence and even `RECONCILED` are supplied claims, not authenticated
provider evidence; reports always say `origin_authenticated=false`. Missing,
future, expired, conflicting, unreconciled and SIM evidence stays explicit. A
conflicting SIM record keeps its SIM flag. No real feed is replaced by a fixture.

## Funding resilience and rollover

The evidence context also accepts explicit `maturity_date` and `counterparty` for
each source. Select a 1, 7 or 30 calendar-day horizon and a retained-capacity
percentage, then select source IDs for a non-roll what-if. With no selection,
the report contains only the reconciled maturity ladder. Unknown maturities
cannot be selected and are never inferred from tenor or source category.

`POST /v1/resilience` accepts `sxu-resilience/1` wrapping the analysis request.
Calendar buckets use the date in the supplied as-of's stated offset. Capacity,
proposed draw and validated current-plan draw are separate quantities. Unknown
maturity/counterparty and past-due capacity are explicit; groups preserve declared
counterparty, legal entity and currency.

Selected sources maturing by the cutoff retain `original_capacity * fraction`;
the resulting book receives a fresh configuration/request hash and solve. Rates,
haircuts, eligibility and unselected sources remain fixed. The terminal separately
rebuilds this book and reconciles the entire response. Infeasible scenarios show
no partial or base substitute plan. A tiny positive retention outside the LP's
supported numerical range returns `NUMERICAL_RANGE_UNSUPPORTED`; it does not round
to zero. This is a static what-if, with no inferred renewal, business calendar,
intraday timing or funding-availability forecast. All origins remain unverified.

## Contracts

`services/sources_uses_api/src/sources_uses_api/contracts.py` defines strict Pydantic models: unknown fields are rejected,
no type coercion is done (`"1400"` is not a number), and the version fields are required.

- `ConfigurationContent`: everything a run depends on, at `schema_version` `1.0.0`. Sources,
  uses and compatibility rules, each carrying `provenance` (`user_input` or `sim`). Provenance
  comes from the browser record's explicit `provenance` field, which "Copy to workspace" sets to
  `sim`; it is never read from tags. A configuration's name, ID and timestamps are not part of it.
- `SolveRequest`: `api_schema_version` `1.0.0`, one run `currency`, the configuration and its
  `configuration_hash`.

Validation enforces the owner decisions recorded in the
[QuantMeridian SXU specification](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/SPEC.md):

| Decision | Rule |
|---|---|
| Question 1 | A rule may not `allow` a source to fund a use in another currency. Cross-entity pairs are fine with an explicit rule. |
| Question 2 | Amounts are native currency units and are never rounded, in the model or the hash. |
| Question 3 | Each source's `internality` (`internal`, `external`, `unclassified`) is set by the user, never inferred. |
| Question 4 | Every source and use in a request must be in the run currency; the error names the records that are not, and is reported before any other configuration error. A configuration that stores several currencies cannot be run as a whole. |

The terminal maps the browser's v1 configuration (`src/data/sourcesUses.ts`) onto this contract in
`src/lib/sourcesUsesContract.ts`.

## Hashes

- **Configuration hash:** SHA-256 of the canonical JSON of `ConfigurationContent`, with sources and
  uses sorted by `id` and rules by `(source_id, use_id)`. Reordering records, renaming or re-saving
  a configuration does not change it; changing any record field (a haircut, a label, a note, tag
  order) does, so the hash identifies the exact configuration that was run. The terminal drops
  `unspecified` rules with no note before hashing, as the workspace editor does, and states an
  omitted optional number as `null`.
- **Request (run) hash:** SHA-256 of the canonical request with the configuration replaced by its
  hash. Every future request option is covered automatically.

Canonical JSON (`canonical.py`) is `JSON.stringify` with sorted keys: no whitespace, numbers in
ECMAScript form, non-ASCII left raw. The terminal and the service produce identical bytes; both
test suites check `contracts/sources_uses/fixtures/canonical-vectors.json`. Record IDs are limited
to printable ASCII so that sort order is the same in both languages.

## Published schema

`contracts/sources_uses/solve-request.schema.json` is generated from `SolveRequest`. The terminal's
`src/lib/sourcesUsesContract.test.ts` fails if its TypeScript types drift from it. After an
intended contract change, regenerate it and re-run both suites:

```bash
cd services/sources_uses_api
SXU_UPDATE_CONTRACT_SCHEMA=1 pytest tests/test_contracts.py
```

## Tests

```bash
pip install ./services/optimization_core -e ./services/sources_uses_api pytest ruff httpx
cd services/sources_uses_api && ruff check . && pytest -q
```
