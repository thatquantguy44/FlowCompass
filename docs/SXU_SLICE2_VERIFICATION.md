# SXU slice 2 verification — terminal frame and routing

Recorded 2026-11-23. This is local implementation evidence for
[slice 2](SXU_PORT_AUDIT.md#slice-2-sxu-only-terminal-frame-and-routing), not
owner acceptance of the complete current-state port.

## Revisions and boundary

- QuantMeridian reference: `d19e30c10dca28f951b379dd6f3294d24c1cda45`.
- FlowCompass parent: `ac3afffb4801236765651fe808f9238a9eb24e8e`. The candidate
  is the enclosing checkpoint commit introducing this report.
- Exact UI Git blobs: `src/App.tsx` =
  `19cb2bb35b9e24e95356bdd959379c2eaf895e49`;
  `src/components/shell/AppShell.tsx` =
  `1561885273975a0ce554e4e86823226bf3734a1e`;
  `src/components/shell/Sidebar.tsx` =
  `1c2861ac0135cf9c9316bb23502802209117b889`.
- A full local Git-blob comparison confirmed **171/171 portable files match**
  the pinned reference. The page, browser storage adapters, solver, service,
  contracts, fixtures and portable manifest are unchanged.

## Resulting behavior

The frame adapts QuantMeridian's 24px market tape, 36px command-bar appearance,
208px desktop sidebar, 48px collapsed rail, scrolling content area and 24px
footer. It retains the existing dark/amber theme and SXU page layout. The sole
navigation entry is Sources & Uses under Optimization.

`/` opens `/sources-uses` with the original query and mode hash. Accepted
trailing-slash and uppercase SXU URLs normalize before the page reads its
initial hash. An unrelated route shows an unavailable-page message and an SXU
recovery link. Reopening SXU from its navigation entry preserves current work,
scroll and mode. Phone navigation uses a native modal drawer plus explicit
Tab/Shift+Tab wrapping, Escape/backdrop/link dismissal and opener restoration;
entering desktop width closes the phone drawer.

Standalone differences are intentional: FlowCompass branding, one module,
`LOCAL UAT`, `Market feeds unavailable`, and a minimal static footer replace
terminal-only identity, RBAC, provider probes, market data, session/latency and
alert presentation. No provider requests or additional SIM/snapshot switches
were introduced. The SXU module's existing SIM control retains its meaning.
Command search and global shortcuts remain slice 3 work.

## Verification performed

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed; Vite retains mixed static/dynamic import and large-chunk warnings. |
| `npm test` | 432 passed, 11 optional database integration tests skipped. Existing loopback authentication tests required socket access; the restricted first run failed with `listen EPERM`, and the permitted rerun passed. |
| `npm run test:e2e` | All 25 passed, including the original 14 workflows and 11 shell/routing/layout cases. |
| Verified solve | Fictional SIM book: verified LP allocation, coverage 90/90 and one flow. |
| Failed solves | Infeasible edit, invalid currency eligibility and unavailable service all withheld stale allocations. |
| Responsive and keyboard | Workspace at 320×568, 390×844, 768×1024 and 1440×900; phone touch emulation and Synthetic PoC checks; desktop collapse; phone drawer focus/dismissal/resize; existing editor and guide keyboard tests passed. |
| Frame isolation | All four viewport cases had no document/main horizontal overflow, no browser console errors or uncaught page errors, and no `/api/` requests on the empty workspace. |
| Independent code review | Found a trailing-slash/case URL edge case; reproduced it with a failing test, fixed canonicalization and obtained a second review with no remaining concrete findings. |

The initial root-redirect regression failed before implementation. A real
drawer test then exposed missing reverse-Tab wrapping; the explicit boundary
handler corrected it. The existing keyboard test now uses Playwright's
`ControlOrMeta+A` so select-all works on macOS as well as Linux/Windows.

Runtime: Node 24.16.0, npm 11.13.0, Playwright client 1.56.1 and Chromium
149.0.7827.55 selected with `SXU_E2E_CHROMIUM_PATH`. The default Chromium 141
download did not complete in this session; no default-browser setup pass is
claimed. The real local service used Python 3.12.0 / SciPy 1.18.1 from an
external prepared environment via `SXU_PYTHON`; the launcher set imports to
this checkout's unchanged service/core source. Python-only and dual-runtime
parity suites were not rerun for this shell-only change.

Final navigation inspection found no browser console errors or uncaught
exceptions. React Router emitted its two v7 future-flag warnings. Accessibility
labels and keyboard focus were inspected; physical phones, screen readers,
Safari/Firefox, production deployment and hosted CI were not tested here.

## Visual evidence

The four frame captures come from the passing browser tests on an empty
workspace. The rail and drawer captures use the same UI blobs in a fresh
local browser profile. Reference captures use the pinned QuantMeridian shell
and page blobs, confirmed unchanged in the local reference checkout, with no
market database configured and external browser requests blocked. Its user
identity block is masked; its desktop sidebar was scrolled to SXU. These are
appearance references, not provider-health or solver verification.

| View | FlowCompass | Pinned QuantMeridian |
| --- | --- | --- |
| Desktop, 1440×900 | [Expanded frame](evidence/sxu-slice2/flowcompass-1440.png) | [Reference](evidence/sxu-slice2/quantmeridian-1440.png) |
| Phone, 390×844 | [Frame](evidence/sxu-slice2/flowcompass-390.png) | [Reference](evidence/sxu-slice2/quantmeridian-390.png) |
| Small phone, 320×568 | [Frame](evidence/sxu-slice2/flowcompass-320.png) | Compared with the pinned styling/source. |
| Tablet, 768×1024 | [Frame](evidence/sxu-slice2/flowcompass-768.png) | Compared with the pinned styling/source. |
| Desktop rail | [Collapsed](evidence/sxu-slice2/flowcompass-collapsed.png) | Pinned rail width/style adapted. |
| Phone navigation | [Modal drawer](evidence/sxu-slice2/flowcompass-drawer.png) | Pinned drawer appearance with stronger focus handling. |

Visual inspection confirmed matching panel colors, thin borders, compact
typography, page spacing and amber selection. The page begins 20px higher
because the standalone frame omits the Gold DB test ribbon. The simplified
footer fits phones without carrying over the reference's clipped terminal
status items. FlowCompass keeps its existing wrapping page-header actions.

## Remaining work

Slice 3 adds SXU-only commands/shortcuts, guide disclosure focus alignment and
local status adapters. The existing Full page/Browse guides links have no
standalone guide routes; they now reach the explicit unavailable page. Use the
working Guide drawer until those destinations are adapted in slice 3.

Slice 4 still requires exact-candidate owner UAT and a recorded decision on
remaining standalone differences. No QuantMeridian files, promotion pin or
production deployment were changed by this slice.
