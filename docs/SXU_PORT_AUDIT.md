# Current-state SXU port audit and implementation slices

This audit implements the first pickup in the [master handoff](handoff.md).
[SPEC.md](SPEC.md) owns requirements; this document records source evidence and
bounded implementation work. A source comparison is not browser or solver UAT.

## Pinned comparison

| Item | Recorded value |
| --- | --- |
| Audit date | 2026-11-22 America/New_York; 2026-11-23 UTC |
| QuantMeridian comparison revision | [`d19e30c10dca28f951b379dd6f3294d24c1cda45`](https://github.com/thatquantguy44/QuantMeridian/commit/d19e30c10dca28f951b379dd6f3294d24c1cda45) |
| Branch check | GitHub comparison of that revision to `main` returned `identical`, 0 ahead and 0 behind at audit time. |
| FlowCompass comparison revision | `cfea1f4068b9eb57d9947802e654aa5b1e021b02` on `codex/sxu-current-state-port` |
| Original QuantMeridian extraction baseline | `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` |
| Existing accepted FlowCompass code baseline | `40abc1ebc290bc3c87ba1985c696d746918466b5`; its historical acceptance is unchanged. |
| Portable boundary | [171-file manifest](../scripts/sxu-port-manifest.json), unchanged by this audit |
| Portable source result | All 171 local files match the pinned current QuantMeridian Git blobs. |

The current source already includes the first FlowCompass sync-back and
promotion gate. Its [promotion pin](https://github.com/thatquantguy44/QuantMeridian/blob/d19e30c10dca28f951b379dd6f3294d24c1cda45/docs/specs/spec012/flowcompass-promotion-pin.json)
still identifies the accepted FlowCompass code revision above. No new model
rule or contract change is needed to reconcile this portable snapshot.

### Comparison method and limits

The GitHub connector supplied the immutable source files and a
[baseline-to-pin comparison](https://github.com/thatquantguy44/QuantMeridian/compare/1c3edab6ffb16d476b7e3d5945aa9d20ec30b145...d19e30c10dca28f951b379dd6f3294d24c1cda45)
with 102 changed paths and no `too_large` indication. Of those paths, four
are in the portable manifest. Their pinned source blobs were fetched and
compared with Git blob hashes calculated from the local files. The remaining
167 manifest paths are unchanged from their recorded baseline blobs, and
their local hashes equal those blobs. No portable mismatch was found.

| Changed portable file | Matching Git blob |
| --- | --- |
| `src/app/sources-uses/WorkspacePointInTime.tsx` | `7790ace57b497b83aea67d48056b0ba931771d2e` |
| `src/app/sources-uses/WorkspaceSolver.tsx` | `6f4b97d81167e258f8566e4df2637461a6b9bcfd` |
| `src/app/sources-uses/synthetic/SyntheticShowcase.tsx` | `52cf394283bd861ac6f98db81bf43444c15e40a6` |
| `src/app/sources-uses/synthetic/TransportNetwork.tsx` | `968d449e6a5568c34512d2970c8ba04562d7a289` |

This was a source audit through the connected private repository, with no
local QuantMeridian checkout. Solver, service, browser and visual comparisons
were not run for this audit. The source match covers the manifest only;
standalone adapters and terminal integration require separate review.

## Frontend and integration findings

These observations describe the pre-implementation audit. The slice statuses
below and the master handoff record subsequent work.

| Area | Observed difference | Implementation consequence |
| --- | --- | --- |
| Terminal frame | QuantMeridian's `RootLayout` and `components/shell/AppShell.tsx` supply ticker, command bar, sidebar, status bar and global shortcuts. FlowCompass's `App.tsx` renders the SXU page directly. | Adapt the terminal frame around the existing page; expose only SXU. |
| Routing | QuantMeridian explicitly routes `/sources-uses` and guide pages. FlowCompass mounts the same page regardless of pathname. | Give SXU an explicit route, preserve workspace/synthetic hash links, and handle unrelated paths deliberately. |
| Navigation and commands | QuantMeridian's navigation, command search and hotkeys include other modules and a security universe. These are absent locally. | Use SXU-only navigation and commands; retain the keyboard interaction without importing unrelated modules or security search. |
| Theme | `tailwind.config.ts` and `src/main.tsx` are byte-identical to current QuantMeridian. CSS focus rules are global here and scoped under `.sxu-workbench` there. | Reuse the existing theme. Review focus styles when adding chrome. |
| Page header | Current QuantMeridian opts SXU into `wrapActions`; FlowCompass always wraps header actions. QuantMeridian also adds `.sxu-workbench` to the page root. | Preserve the accepted responsive behavior while adapting header props and focus scope as needed. |
| Guide keyboard behavior | Current QuantMeridian's guide focus selector includes `summary`; FlowCompass's selector omits it. | Align this behavior and verify keyboard access to guide disclosures when completing interaction parity. |
| Local storage | Workspace, SIM and snapshot preference keys intentionally use FlowCompass namespaces. | Retain isolation so this workbench cannot consume QuantMeridian's saved workspace or preferences. |
| SIM controls | QuantMeridian has global SIM/snapshot switches as well as the SXU page's own SIM preference. FlowCompass retains their context and the separate page preference, but has no global shell controls. | Keep their different scopes explicit; do not show a shell switch that falsely claims to control the SXU page. |
| Ticker and status | QuantMeridian's ticker reads Gold/FRED command-center data; its status bar probes providers and references alerts. The shell also includes terminal session/latency/user presentation. | Keep the relevant visual frame while labeling unavailable integrations and local UAT truthfully; importing the other modules is unnecessary. |
| Local services and review | FlowCompass already has a narrow SXU API router and local launcher. Qualified benchmark loading and authenticated database review need separate configuration or integration, as recorded in the README. | Keep these adapters explicit; preserve solve/failure behavior and avoid treating unavailable integrations as working features. |

The shell source of reference is
[`AppShell.tsx`](https://github.com/thatquantguy44/QuantMeridian/blob/d19e30c10dca28f951b379dd6f3294d24c1cda45/src/components/shell/AppShell.tsx),
with its sibling `CommandBar`, `Sidebar`, `StatusBar`, `Ticker` and
`CommandPalette`. These files are outside the portable manifest. Reusing their
appearance does not change QuantMeridian's integrated-shell ownership or
authorize widening the promotion boundary.

## Implementation slices

### Slice 1: current-source audit

**Status:** Complete as a source comparison. This document pins the source,
records all 171 portable matches and identifies the remaining adaptations.
No runtime or visual parity acceptance is implied.

### Slice 2: SXU-only terminal frame and routing

**Status:** Implemented and locally verified on 2026-11-23; the owner accepted
the complete current-state candidate on 2026-11-27. See the
[slice 2 verification and captures](SXU_SLICE2_VERIFICATION.md).

- Adapt the pinned terminal frame, command-bar appearance and collapsible
  sidebar around the existing Sources & Uses page. Keep the relevant
  optimization group with SXU as its only module.
- Route `/sources-uses` explicitly; make `/` open SXU while preserving
  `#workspace` and `#synthetic`. Give unrelated paths a clear recovery route.
- Keep FlowCompass identity, isolated storage and visible fictional-data
  provenance. Represent disconnected terminal services explicitly.
- Verify direct links, reloads, desktop sidebar collapse and phone drawer
  behavior at the existing UAT widths. Recheck one verified solve and the
  existing failure flows under the frame.

**Exit evidence:** Typecheck/build and existing browser workflows pass, with
desktop and mobile captures identifying the pinned source and documented
standalone differences. This is a frontend change; the portable solver and
contract baseline need no new economic rule.

### Slice 3: shell commands, guide focus and status adapters

**Status:** Implemented and locally verified on 2026-11-23; see
[slice 3 evidence and standalone adaptations](SXU_SLICE3_VERIFICATION.md).
The owner accepted the complete current-state UAT candidate on 2026-11-27;
see the [decision and limits](SXU_SLICE3_VERIFICATION.md#owner-decision-and-remaining-integration).

- Add SXU-only command search and keyboard shortcuts; preserve guide/modal
  focus trapping, Escape handling and focus restoration. Align guide
  disclosure focus behavior with the pinned source, and resolve the existing
  standalone Full page and Guide library destinations. The existing module's
  Browse guides button opens workspace templates and retains that workflow.
- Adapt ticker/status presentation to the available local capabilities. Keep
  SIM and snapshot scopes clear and prevent unsupported navigation or provider
  requests.
- Verify keyboard navigation, mobile interactions, no unrelated module/search
  entries and no invented live provider, session or latency claims.

**Exit evidence:** Focused browser checks and visual comparisons cover the
new shell interactions; prior SXU solve and failure checks still pass.

### Slice 4: current-state UAT review and recurring promotion

**Status:** Current-state UAT accepted on 2026-11-27 for FlowCompass `8bd6002`
against QuantMeridian `d19e30c`; recurring promotion remains a separate gate.

The [slice 3 report](SXU_SLICE3_VERIFICATION.md) records the exact FlowCompass
candidate, pinned QuantMeridian reference, fictional scenarios, visual
captures, exceptions and owner decision. Develop subsequent SXU changes here
and promote reviewed revisions through the existing manifest and QuantMeridian
gate. Keep terminal-only adapters and rollback review separate in each
integration.

## Repeating the portable source check

With a full local QuantMeridian checkout containing the pinned commit, the
following command compares all manifest paths directly. This reproduction
recipe was not run here because that checkout is absent; the audit above used
the connector and comparison method described earlier.

The paragraph above records the original audit's method. Slice 2 subsequently
used a full local checkout and repeated the comparison successfully: all 171
portable files still match the pinned revision. No portable file or manifest
was changed by the frame implementation.

```bash
python3 - /path/to/QuantMeridian <<'PY'
import json, subprocess, sys
from pathlib import Path

source = sys.argv[1]
revision = 'd19e30c10dca28f951b379dd6f3294d24c1cda45'
files = json.loads(Path('scripts/sxu-port-manifest.json').read_text())['files']
mismatches = []
for item in files:
    path = item['path']
    expected = subprocess.check_output(
        ['git', '-C', source, 'rev-parse', f'{revision}:{path}'], text=True).strip()
    actual = subprocess.check_output(['git', 'hash-object', path], text=True).strip()
    if actual != expected:
        mismatches.append(path)
print(f'{len(files) - len(mismatches)}/{len(files)} portable source files match')
for path in mismatches:
    print(path)
raise SystemExit(bool(mismatches))
PY
```
