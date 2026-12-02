# Quant demo runbooks

This directory contains the foundations/daily-funding pilot and specifies the
remaining business and quantitative runbooks for FlowCompass's demonstrations.
A reader should be able to explain the
funding decision, work through the numbers, reproduce the application result,
and identify the assumptions that limit its use.

**Status:** T00–T03 technical delivery is complete on `demo-playbooks`: two
Markdown walkthroughs, ten real screenshots, two analytical figures, independent
calculations and evidence manifests. Owner/domain review, second-reader
reproduction and a timed human rehearsal remain pending. The inventory baseline is
`12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`.

| Available pilot | Main path | Evidence |
| --- | --- | --- |
| [F00 · Funding model foundations](funding-model-foundations/README.md) | Eligibility, coverage, priorities and cost; estimated 7.31 minutes. | Shared real daily-funding inputs/results, network figure and manifest. |
| [G01 · Daily funding allocation](daily-funding/README.md) | Base/stress/failure and evidence quality; estimated 8.58 minutes. | All nine case paths, embedded UI captures, cost bridge and manifest. |

Timing estimates assume 130 words/minute plus two minutes for figures/navigation;
they are not measured rehearsals. See [pilot verification](pilot-verification.json)
for actual checks and limits.

| Document | Purpose |
| --- | --- |
| [Specification](spec.md) | Audience, required content, quantitative standards, visual evidence and acceptance criteria. |
| [Catalogue](catalog.md) | Coverage of the gallery, decision lab, Synthetic PoC, workflow controls and empty templates. |
| [Production plan](plan.md) | Authoring order, evidence workflow, dependencies and review gates. |
| [Task list](tasks.md) | Bounded authoring tasks with acceptance and verification. |
| [Runbook template](template.md) | Reusable structure for each future runbook. |

The [master handoff](../handoff.md) continues to own project priorities and
status; [SPEC.md](../SPEC.md) owns application scope. This series explains
existing behavior and does not introduce model capabilities or supersede those
documents. The user authorized the F00/G01 pilot after selecting the presentation
format and depth; later chapters remain planned.

## Intended reading paths

- **Business walkthrough:** Foundations → Daily funding → Payment-day triage →
  Counterparty outage → Cost of resilience → Platform showcase.
- **Quant deep dive:** Foundations → Eligibility and ring fences → Timing
  assessment → Timing-constrained decision lab → Shared-reservation frontier.
- **Evidence and controls:** Preflight and adapter → Evidence/current-plan
  analysis → Replay → Controlled explanation → Signed-export boundary.
- **Historical mechanics:** The frozen Synthetic PoC and collateral examples,
  clearly separated from the funding-only authoring roadmap.

The selected delivery format is Markdown with embedded images. Each future
chapter will lead with a 5–10 minute walkthrough, with supporting theory,
worked calculations, application procedure, evidence and limitations available
below it. Shared foundations will avoid repeating definitions while each
chapter remains usable on its own.

## Delivery layout

```text
docs/demo-runbooks/
  README.md, spec.md, catalog.md, plan.md, tasks.md, template.md
  <runbook-slug>/
    README.md                  # business narrative and presenter walkthrough
    calculations.py            # independent arithmetic, or calculations.mjs
    inputs/                    # exact versioned fictional requests/contexts
    evidence/manifest.json     # revision, identities, environment and checksums
    evidence/results/          # checked responses and calculation outputs
    assets/                    # real UI captures and reproducible diagrams/plots
```

The F00/G01 subdirectories are implemented; other catalogue destinations remain planned.
Screenshots and supporting figures will render inline through relative Markdown
image links to versioned assets. The agreed deliverable is the Markdown
collection; other export formats require a separate request.
