# FlowCompass

**FlowCompass** is the standalone development and user acceptance testing (UAT) home for **Sources & Uses (SXU)**, the funding allocation model in [QuantMeridian](https://github.com/thatquantguy44/QuantMeridian). Its front end, Python service, and contracts were extracted from QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` for parity work.

## Planning documents

- [Initial specification](docs/SPEC.md): scope, requirements, and acceptance criteria.
- [Migration plan](docs/PLAN.md): extraction, parity, UAT, and integration gates.
- [Roadmap](docs/ROADMAP.md): sequenced milestones and decision points.
- [Extraction record](docs/EXTRACTION.md): pinned source revision, included scope, and local validation.

The first port is under UAT. The planning gates and ownership switch are still open.

## Relationship to QuantMeridian

- **FlowCompass** houses the standalone SXU front end and solving engine for independent model development and UAT.
- **QuantMeridian** hosts the integrated SXU module and is the destination for validated FlowCompass changes.
- Changes will be brought back to QuantMeridian through reviewed integration. Repository synchronization has not been automated.

The QuantMeridian link requires access to that private repository. Its current SXU implementation remains the accepted baseline until parity and the ownership switch are reviewed.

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

For the copied unit and contract tests:

```bash
npm run typecheck
npm test
npm run test:python
```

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

Qualified benchmark loading and authenticated review history still require separate integrations. An unavailable source is reported as unavailable; it does not create a substitute result. This local setup does not confer production or execution authority.
