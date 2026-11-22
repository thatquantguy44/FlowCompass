# SXU extraction record

**Source:** QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145`  
**Target:** FlowCompass standalone development workbench  
**State at this record (2026-11-22):** Initial port candidate with a browser
smoke check; independent parity, broader UAT, and ownership transfer remained
open. For current status and ordered priorities, read
[handoff.md](handoff.md).

The initial extraction copied 218 source files byte for byte, including the SXU Python service, its shared optimization primitives, versioned contracts and synthetic fixtures, the Sources & Uses workbench, TypeScript calculation and verification modules, and their unit tests. Nine were later adapted for FlowCompass-specific behavior or documentation. Git blob hashes were compared with the source revision.

FlowCompass-specific files provide a single-module React shell, a narrow Vite API router, a local launcher, package metadata, and a process-memory SXU run log. The guide registry was reduced to SXU, and browser storage and lock keys were namespaced to FlowCompass so local UAT cannot read QuantMeridian's browser-saved workspace. The existing review route and supporting code are included, but authenticated database review needs explicit local configuration.

The local port helper uses a pinned manifest of 171 portable files shared with
the QuantMeridian baseline. It defaults to a sibling local checkout, supports
path overrides, and previews changes before any explicit apply. Files adapted
for the standalone shell and terminal-specific integration are excluded. The
manifest is a controlled transfer boundary, not a completed sync-back release.

The following QuantMeridian-wide pieces were deliberately excluded: its application shell, global API registry, unrelated modules, market data, downstream patches, agent-skill mirror, environment files, and deployment configuration. Qualified benchmark loading remains unavailable until a dedicated adapter is specified. No real data or credential file is included.

## Local verification

- TypeScript typecheck and Vite client build passed.
- 432 TypeScript tests passed; 11 PostgreSQL integration tests were skipped because no review database was configured.
- 251 Python service tests passed.
- The local launcher served the workbench and a synthetic request through the browser-facing API; the result was a verified optimal allocation.
- A browser UAT smoke check now drives the fictional SIM book through the UI,
  verifies the expected allocation, and checks infeasible, invalid, and unavailable
  states. See [UAT.md](UAT.md) for the repeatable command and evidence.

These checks establish a local development baseline. Broader browser UAT,
independent source-to-target parity, database integration, and the first
QuantMeridian sync-back remain open.
