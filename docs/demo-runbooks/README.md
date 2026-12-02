# Quant demo runbooks

This directory contains foundations, daily-funding, repo-refinancing,
maturity-cliff, margin-call and payment-day-triage runbooks and plans the remaining FlowCompass demonstrations.
A reader should be able to explain the
funding decision, work through the numbers, reproduce the application result,
and identify the assumptions that limit its use.

**Status:** T00–T07 technical delivery is complete in the runbook collection: six
Markdown walkthroughs, 46 real screenshots, six analytical figures, independent
calculations and evidence manifests. Owner/domain review, second-reader
reproduction and measured human rehearsals remain pending for all six.
The original inventory baseline is `12dbcca01e0ddc09df4ef216fa462e8e2cfaeb3d`;
G02/G03 capture baseline is `5d8312c4228dd4d0d8d9f381cd3a10c0a8030a58`.

| Available chapter | Main path | Evidence |
| --- | --- | --- |
| [F00 · Funding model foundations](funding-model-foundations/README.md) | Eligibility, coverage, priorities and cost; estimated 7.31 minutes. | Shared real daily-funding inputs/results, network figure and manifest. |
| [G01 · Daily funding allocation](daily-funding/README.md) | Base/stress/failure and evidence quality; estimated 8.58 minutes. | All nine case paths, embedded UI captures, cost bridge and manifest. |
| [G02 · Repo refinancing](repo-refinancing/README.md) | Eligible replacement, annual cost and retained-capacity gaps; estimated 7.98 minutes. | Three books and 14 companions, nine real captures, checked bridge and manifest. |
| [G03 · Repo maturity cliff](repo-maturity-cliff/README.md) | Maturity ladder, declared replacement and selected-horizon gates; estimated 8.15 minutes. | Three books and 18 companions, nine real captures, checked ladder/bridge and manifest. |
| [G04 · Margin-call coverage](margin-call/README.md) | Amount feasibility versus late margin funding; estimated 8.26 minutes. | Three books/six timing companions, nine real captures, independent deadline arithmetic and manifest. |
| [G06 · Payment-day triage](payment-day-triage/README.md) | Hard coverage, tier ordering and deadline gaps; estimated 8.10 minutes. | Three books/six timing companions, nine real captures, independent priority/deadline checks and manifest. |

Timing estimates assume 130 words/minute plus two minutes for figures/navigation;
they are not measured rehearsals. See [pilot verification](pilot-verification.json)
[refinancing verification](refinancing-verification.json),
[margin verification](margin-call/evidence/verification.json) and
[payment-day verification](payment-day-triage/evidence/verification.json) for actual checks and limits.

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
format and depth and later explicitly requested G02/G03, G04 and G06. Pilot human acceptance
remains open; later chapters remain planned.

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

F00/G01/G02/G03/G04/G06 are implemented. G02/G03 share the focused
`refinancing_calculations.py`, `plot_refinancing.py` and `verify_refinancing.py`
tools at collection level; the pilot retains its own tools and frozen evidence.
G04 uses the focused `margin_calculations.py`, `plot_margin.py` and
`verify_margin.py` tools. G06 uses `payment_calculations.py`, `plot_payment.py` and
`verify_payment.py`. Other catalogue destinations remain planned.
Screenshots and supporting figures will render inline through relative Markdown
image links to versioned assets. The agreed deliverable is the Markdown
collection; other export formats require a separate request.
