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

Requires Node.js, Python 3.12+, and a Python environment able to install SciPy.

```bash
npm ci
python3 -m venv .data/venv
.data/venv/bin/pip install -e ./services/optimization_core -e ./services/sources_uses_api
SXU_PYTHON=.data/venv/bin/python npm run dev:sxu
```

Open the printed FlowCompass URL. The launcher binds both services to localhost and gives them a matching ephemeral credential. The browser Synthetic PoC is visibly labeled SIM; the workspace uses the Python service for verified user-book solves.

For the copied unit and contract tests:

```bash
npm run typecheck
npm test
.data/venv/bin/pip install pytest httpx
.data/venv/bin/python -m pytest services/sources_uses_api/tests
```

Qualified benchmark loading and authenticated review history still require separate integrations. An unavailable source is reported as unavailable; it does not create a substitute result. This local setup does not confer production or execution authority.
