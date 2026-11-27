# SXU slice 3 verification — commands, Guides and local status

Recorded 2026-11-23 for [slice 3](SXU_PORT_AUDIT.md#slice-3-shell-commands-guide-focus-and-status-adapters).
The owner accepted the complete current-state port on 2026-11-27; the exact
decision and its limits are recorded below.

## Compared revisions and scope

QuantMeridian reference: `d19e30c10dca28f951b379dd6f3294d24c1cda45`.
FlowCompass parent: `4021b7cd34a41914edbbf93ce2e7dc2c9697123a`. The candidate
is the enclosing checkpoint commit introducing this report. All **171/171
portable files** still match the pinned reference. No portable file, service,
contract, fixture, preference key or manifest was changed.

The command palette and Guide layout adapt the pinned terminal's
`src/components/shell/CommandPalette.tsx`, `src/app/guides/page.tsx` and
`src/components/guides/GuideDrawer.tsx`. The latter's disclosure-focus selector
now matches the pinned source. The reference checkout's entire `src/` tree
was confirmed unchanged from the pin before capturing its appearance.

## Implemented behavior

Command search exposes four local actions: Sources & Uses, SXU help & FAQ,
SXU white paper, and the SXU Guide library. It filters mnemonic, label and
description case-insensitively, accepts surrounding whitespace, supports
arrow keys/Enter, and handles zero matches. Reopening SXU in place preserves
its current workspace, query and mode hash. Escape/Close restores the opener;
reopening the palette resets the search.

The header button, Ctrl/⌘+K and `/` open command search. Slash and Alt+1 leave
text entry alone; Alt+1 returns to the sole module. Active Guide, editor,
workspace-template and phone dialogs retain exclusive keyboard control.
Alt+1 also recognizes physical `Digit1` events when a layout changes the
modified character, with a logical-key fallback. This uses the documented
[keyboard code behavior](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code).
Other module-number shortcuts and security searches are absent. The input
keeps DOM focus and announces selection through `aria-activedescendant`;
suggestions are outside the Tab sequence, following the
[W3C combobox keyboard pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).

`/guides` lists only SXU. `/guides/SXU/help` and `/guides/SXU/whitepaper` provide
searchable full-page readers, document navigation, section anchors and print
layout. The `/guides/SXU` alias preserves query/hash when opening Help. Readers
focus their heading on entry and resolve section links after asynchronous
content arrives. Unknown guides use the existing unavailable-page recovery.
Failed document loads show an alert; the other document remains navigable.

Guide disclosures participate in forward/reverse focus wrapping. Unsupported
local cross-module references in the Markdown remain readable text instead
of links to unavailable modules. External reference links retain their
existing behavior. Source Guide Markdown is unchanged.

The market tape says **Market feeds unavailable**. The footer says
**FEEDS UNAVAILABLE**, **SOLVER CHECKED ON SOLVE** at wider widths, and
**LOCAL UAT · SXU**. These labels describe the standalone capabilities without
provider probes, invented session/latency/feed metrics or additional SIM
switches. Actual service failures and allocation verification remain in SXU.

**Correction to earlier handoffs:** the existing Browse guides button in the
empty workspace opens the workspace-template dialog. It was never a broken
documentation-library link. This workflow is preserved and has a regression
test; the new library is reached through commands and the full-page reader.

## Verification

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed; existing mixed-import and large-chunk Vite warnings remain. |
| `npm test` | 432 passed; 11 optional database integration tests skipped. Local socket access was allowed for the existing authentication tests. |
| `npm run test:e2e` | **43/43 passed** on pinned Chromium 141, including all 26 prior cases and 17 new command/Guide/status cases. |
| Existing solve/failure flows | Verified fictional 90/90 allocation; infeasible and invalid edits and unavailable service withhold stale allocations. |
| Input and modal boundaries | Search, empty results, selection, focus cycling/restoration, typing guards, Guide/editor/template/phone isolation and in-place workspace preservation passed. |
| Guides | Full page/Back, library scope, local command navigation, search, section reload, alias query/hash, missing routes, controlled download failure, disclosure keyboard control, modified-number key events and 320/390px touch checks passed. |
| Print layout | Emulated print media hides terminal controls and exposes the article in normal document flow; an actual OS print/PDF dialog was not invoked. |
| Local capability labels | One module SIM switch; disabling it keeps truthful feed labels; opening commands and Guides on an empty workspace makes no `/api/` requests. |
| Portable comparison | All 171 files matched the pinned Git blobs in the local QuantMeridian checkout. |
| History before this change | All 31 reachable commits passed checkpoint validation. |

The command acceptance test first failed because the entry point was absent.
The disclosure test first failed on reverse wrapping before `summary` was
included. Both passed after implementation; no existing assertions were
removed. A broad search initially matched the library description as well as
the white-paper command; the library now has its own documentation-library
description.

A layout-modified number event initially failed to trigger Alt+1 navigation.
The handler now recognizes its physical key while preserving text-entry and
modifier guards; the new regression case and all prior cases passed.

Runtime: Node 24.16.0, npm 11.13.0, Playwright 1.56.1 and Chromium 141.0.7390.37
through `SXU_E2E_CHROMIUM_PATH`. The local Python service used the prepared
Python 3.12.0 / SciPy 1.18.1 environment through `SXU_PYTHON`, with imports set
to this checkout's unchanged service/core source. The pinned browser was
downloaded from Playwright's official CDN and unpacked with the system utility;
`npm run setup:browser` is not claimed as a completed check. Python-only and
dual-runtime parity suites were not rerun for these nonportable UI changes.

## Visual evidence

All 13 captures were inspected. Local views use a fresh browser profile at
the existing UAT sizes. The three reference captures use the pinned source,
with no market database configured, external browser requests blocked and the
reference user block masked. The reference sidebar was scrolled to SXU on
desktop. They establish appearance, not integrated-provider health.

| View | FlowCompass | QuantMeridian reference |
| --- | --- | --- |
| Desktop commands, 1440×900 | [Palette](evidence/sxu-slice3/commands-1440.png) | [Palette filtered to SXU](evidence/sxu-slice3/reference-commands-1440.png) |
| Phone commands, 390×844 | [Palette](evidence/sxu-slice3/commands-390.png) | Pinned styling/source comparison. |
| Small-phone commands, 320×568 | [Palette](evidence/sxu-slice3/commands-320.png) | Pinned styling/source comparison. |
| Desktop reader, 1440×900 | [Guide](evidence/sxu-slice3/guide-1440.png) | [Guide](evidence/sxu-slice3/reference-guide-1440.png) |
| Tablet reader, 768×1024 | [Guide](evidence/sxu-slice3/guide-768.png) | Pinned styling/source comparison. |
| Phone reader, 390×844 | [Guide](evidence/sxu-slice3/guide-390.png) | [Guide](evidence/sxu-slice3/reference-guide-390.png) |
| Small-phone reader, 320×568 | [Guide](evidence/sxu-slice3/guide-320.png) | Pinned styling/source comparison. |
| Documentation library | [Desktop](evidence/sxu-slice3/library-1440.png), [phone](evidence/sxu-slice3/library-390.png) | One-module adaptation of the pinned library. |
| Workbench/status | [Desktop](evidence/sxu-slice3/workbench-1440.png) | Frame reference remains in [slice 2](SXU_SLICE2_VERIFICATION.md). |

The palette retains the pinned amber selection/border, compact result rows
and dark backdrop. The reader retains panel colors, section navigation,
document controls and content spacing. Standalone changes are the FlowCompass
identity, four local actions, SXU-only library/navigation, accessible command
selection, entry-heading focus and wrapping phone controls. Terminal-only
identity/provider/status controls are omitted. The local visual run recorded
no console errors or uncaught page exceptions; React Router's two v7
future-flag warnings remain. The reference had no uncaught page exceptions.

## EGM review

A native fresh-context Goldfish reviewer used EGM-Lite Section 4 from the local
elephant-goldfish-model revision `8b1553f5c6dc84c60b7e065f0040199d72c54c54`.
It returned `[✅ LGTM]` with no material findings. Its read receipt covers the
complete 29-file staged diff, all 16 text files, all 13 captures, direct source
context and runtime logs. Native launch and completion were observed with
`fork_turns: "none"`; exclusion of host instruction files was not independently
established. This records the post-implementation diff review. EGM packaging
and installation fixtures and the full design-review pipeline were not run.

## Owner decision and remaining integration

**Owner decision (2026-11-27 UTC):** In response to the current-state UAT
decision request naming FlowCompass candidate `8bd6002280e09d56ae8378447d4adfbfa17ea36a`
(merged into `main` at `6dc0e9abd58d14b7ac3f25f21b0a4e489f1078fa`),
QuantMeridian reference `d19e30c10dca28f951b379dd6f3294d24c1cda45`,
this verification record and its documented limits, the repository owner
replied **“Please accept this.”** This accepts the SXU-only current-state
visual and workflow UAT candidate and closes FC-AC-006 for that exact
comparison. The prior local test results above remain evidence from their
original run; this decision did not rerun the suites.

Physical phones, screen readers, Safari/Firefox, production deployment and
hosted CI were not tested. Guide print styling was tested through media
emulation, not an actual OS print/PDF dialog. Python-only and dual-runtime
parity were not rerun for this slice. The acceptance does not approve
production use, a future model revision, or automatic QuantMeridian
integration. No QuantMeridian code or promotion pin changed; any portable
increment still requires the existing promotion gate, and terminal-only
adaptations require separate integration and rollback review.
