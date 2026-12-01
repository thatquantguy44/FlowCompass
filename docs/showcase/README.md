# Funding-data integration and platform showcase

This increment adds one reproducible fictional treasury-ledger adapter and a
short guided platform demonstration. It stays within Sources & Uses funding
allocation. No live source or external authentication is connected.

## Run the demonstration

Run `npm ci`, `npm run setup:sxu` and `npm run dev:sxu`. Open
`/sources-uses#workspace`, leave SIM on and select **Platform showcase**.
Choose **Complete fictional export**, inspect the packet, then select
**Check funding packet**. Read the unit declaration, control reference and
population/configuration identities before selecting **Run funding showcase**.
The entire seven-step story runs against the local Python service:

| Step | Decision shown | Expected fictional result |
| --- | --- | --- |
| Funding-data contract | Can a checked source packet reach a verified recommendation? | 60,000 USD cash → payroll and 80,000 USD line → settlement; 140,000 USD covered, annual source cost 780 USD. |
| Payment-day triage | Which uses receive scarce funding? | Hard payments remain covered; soft settlement precedes supplier. Total shortfall is 45 USD millions. |
| Source outage | What changes when the declared line is removed? | Counterparty-line capacity 70 → 0; coverage 170 → 130 USD millions; hard payments remain covered. |
| Cost of resilience | What does a different declared funding mix cost? | Annual modeled source cost 0.320 → 1.070 USD millions/year. This step compares the mix, not a forecast of realized resilience or savings. |
| Intraday timing | Is enough end-of-day money timely? | Both amount solves cover 140 USD millions, but stress line funding arrives after noon and leaves an 80 USD-million settlement deadline gap. |
| Explain the change | Can a controlled input change reproduce the outage? | Freshly reduce only COUNTERPARTY_LINE capacity by 70; compare verified flows, costs and a 40 USD-million shortfall increase. |
| Historical replay | Can the native-unit case be reproduced? | Check the bundle's inputs, units, evidence and identities, then run a fresh verified solve from copied inputs. Stored results remain historical. |

The initial adapter case uses **individual USD**. Gallery cases use **USD
millions**. There is no conversion or aggregate total across these cases.
The exported showcase retains the original source packet, adapter receipt,
normalized book/evidence, individual step artifacts, and historical case bundle.
The final screen displays the verified native-unit allocation flows.

**Export replay bundle** produces a bundle accepted by the existing **Replay
case bundle** workflow. **Load replay inputs into workspace** copies checked
inputs and evidence; it does not populate a current solve. Select **Solve
funding book** or run evidence analysis again to obtain a current result.
Replay preserves the normalized source-map packet; the adapter's original
ledger and reconciliation receipt remain in the separate showcase evidence.

## Prove visible rejection

Choose each rejection example and select **Check funding packet**:

| Example | Stable rejection category | Effect |
| --- | --- | --- |
| Ambiguous amount units | UNIT | Reject USD_mm or a scale other than 1; never multiply amounts. |
| Expired evidence | CLOCK | Reject expiry at or before the supplied as-of. |
| Missing eligibility | ELIGIBILITY | Require every source/use pair exactly once, including denied pairs. |
| Reconciliation mismatch | RECONCILIATION | Reject counts or native-unit totals that differ from the stated population. |
| Changed population digest | RECONCILIATION | Reject changed rate, capacity, demand, entity, priority or eligibility data unless the declared digest matches. |

Each rejection withholds normalized inputs and receipts and disables the
showcase solver. Editing the JSON invalidates previous readiness and results.
A failed rerun clears the completed showcase and its export controls. Earlier
verified steps from that run may remain visible if a later service call fails;
they do not constitute a complete showcase. Closing the modal or switching
SIM off cancels in-flight work. SIM off blocks entry.

## Adapter contract

The [strict JSON schema](../../contracts/funding_adapter/funding-ledger-v1.schema.json)
and [positive packet](../../contracts/funding_adapter/fixtures/funding-ledger-valid.json)
define `sxu-funding-ledger/1`. The example adapter accepts only packets explicitly
marked fictional. It provides a small funding-only subset: native currency,
scale 1, capacities, annual costs in basis points, hard/soft uses, priorities,
legal entities, and an exhaustive allowed/denied eligibility matrix. It maps
these into the existing [source-map contract](../SXU_SOURCE_MAP.md) with zero
haircut, no lots/minimum tickets, and no inferred maturity or counterparty.
There is no change to the existing general preflight behavior.

Each population retains stable IDs. Duplicate IDs/JSON keys, unknown fields,
unsupported versions, unknown eligibility references and unsupported model
inputs fail closed. All clocks require offsets, with
`effective <= captured <= checked <= as_of < expires`. The as-of is an explicit
historical analysis time, not an assertion that the packet is current today.

A fictional reconciliation control supplies a control ID, comparison reference,
checked time, status, counts, totals and SHA-256 digest of the canonically sorted
populations plus units. Exact decimal addition checks the received JSON numbers;
it cannot recover digits lost before parsing. Reordering independent rows
preserves normalized output, context and receipt hashes. Missing controls or
label-only/mismatched reconciliation cannot pass. A changed digest and forged
matching control can still be internally consistent: this is **not** external
authentication or independent verification of a real ledger.

Adapter receipts bind packet, population, configuration and context identities,
control/comparison references, units, as-of and adapter version. Both the adapter
and general mapper keep origin unauthenticated and SIM visible. The separate
Python solve and independent browser verification establish a modeled
allocation; a READY adapter receipt alone does not.

## Reproducibility Notes

The positive packet and negative mutations are deterministic and use fixed
2026-11-27 timestamps. The pinned [service vector](../../contracts/funding_adapter/fixtures/funding-adapter-solve.json)
is checked against the adapter's normalized request in TypeScript and the real
Python model in service tests. Gallery inputs keep their existing pinned
identities. The showcase has stable input IDs/timestamps; measured solver
runtime and dependency metadata may vary. No secrets or external providers are
needed. Start a fresh run to regenerate result evidence.

## Self-Review

Internal population reconciliation cannot establish real balances, permissions,
facility rights, provider identity, settlement or realized savings. The native
adapter is a separate example from the gallery's display units. The controlled
capacity explanation makes no causal claim beyond the specified input change.
No automatic QuantMeridian promotion or production ingestion is included.

## Needs Tests

Local acceptance checks are mapped in [tasks.md](tasks.md) and recorded in the
[master handoff](../handoff.md). Before any QuantMeridian integration, review the
portable dependency closure, contract version, terminal authentication/storage,
unit handling, source permissions, fresh-solve behavior and rollback at an exact
source revision. Live-provider authentication and production UAT remain separate.
