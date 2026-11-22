# SXU extraction record

**Source:** QuantMeridian commit `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145`  
**Target:** FlowCompass standalone development workbench  
**State:** Initial port candidate prepared; parity, browser UAT, and ownership transfer remain open.

The initial extraction preserves 218 source files byte for byte, including the SXU Python service, its shared optimization primitives, versioned contracts and synthetic fixtures, the Sources & Uses workbench, TypeScript calculation and verification modules, and their unit tests. Git blob hashes were compared with the source revision.

FlowCompass-specific files provide a single-module React shell, a narrow Vite API router, a local launcher, package metadata, and a process-memory SXU run log. The guide registry was reduced to SXU, and browser storage and lock keys were namespaced to FlowCompass so local UAT cannot read QuantMeridian's browser-saved workspace. The existing review route and supporting code are included, but authenticated database review needs explicit local configuration.

The following QuantMeridian-wide pieces were deliberately excluded: its application shell, global API registry, unrelated modules, market data, downstream patches, agent-skill mirror, environment files, and deployment configuration. Qualified benchmark loading remains unavailable until a dedicated adapter is specified. No real data or credential file is included.

## Local verification

- TypeScript typecheck and Vite client build passed.
- 432 TypeScript tests passed; 11 PostgreSQL integration tests were skipped because no review database was configured.
- 251 Python service tests passed.
- The local launcher served the workbench and a synthetic request through the browser-facing API; the result was a verified optimal allocation.

These checks establish a local development baseline. Browser UAT, independent source-to-target parity, database integration, and the first QuantMeridian sync-back remain open.
