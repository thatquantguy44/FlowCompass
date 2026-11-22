# FlowCompass

**FlowCompass** is the standalone development and user acceptance testing (UAT) home for **Sources & Uses (SXU)**, the funding allocation model in [QuantMeridian](https://github.com/thatquantguy44/QuantMeridian). Its front end, Python service, and contracts were extracted from QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` for parity work.

## Planning documents

- [Canonical handoff](docs/handoff.md): current status, newest checkpoint,
  stopping point, ordered priorities, verification, and next pickup. Read it
  first.
- [Initial specification](docs/SPEC.md): scope, requirements, and acceptance criteria.
- [Migration plan](docs/PLAN.md): extraction, parity, UAT, and integration gates;
  the handoff owns current project order.
- [Roadmap](docs/ROADMAP.md): milestone background and decision points; the
  handoff owns current project order.
- [Extraction record](docs/EXTRACTION.md): pinned source revision, included scope, and local validation.
- [Handoff workflow](docs/HANDOFF_WORKFLOW.md): Git and filesystem checkpoint
  commands, hooks, CI, and recovery.

The master handoff records the current gate status and next pickup.

Contributors and agents should read the master handoff's current state and
newest entry before beginning work. See [CONTRIBUTING.md](CONTRIBUTING.md).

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

The parity check uses the recorded QuantMeridian source revision and fictional
fixtures; it reports separately when a local QuantMeridian checkout is absent.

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
