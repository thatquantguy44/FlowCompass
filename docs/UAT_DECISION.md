# FC-001 parity and UAT owner review

This is a revision-pinned review record, subordinate to the [master
handoff](handoff.md) for current status and priorities. It records local test
evidence and the owner's decision separately.

| Item | Recorded value |
| --- | --- |
| FlowCompass candidate code revision | `40abc1ebc290bc3c87ba1985c696d746918466b5` |
| Candidate parent | `cf7ae0c3a2c97cc4ea5ba2835a3bff68fd67fde5` (dual-runtime parity branch) |
| QuantMeridian source revision | `1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` |
| Fictional solver fixture | `contracts/sources_uses/fixtures/solver-vectors.json`, Git blob `3a00f663821f3373c307eee0f23c02c4ea76eb13` |
| Local reviewer and platform | Codex, Linux, Chromium 156.0.8078.79, Python 3.12.14, SciPy 1.18.1 |
| Owner reviewer | No owner decision received as of 2026-11-22. |

## Evidence on the candidate revision

| Command or review | Result |
| --- | --- |
| `npm run test:parity:dual` | Passed: pinned QuantMeridian and FlowCompass service/optimization sources executed separately on haircut, priority, infeasible, invalid-contract, and unverified-result cases. Stable numeric values used absolute tolerance `1e-7` and relative tolerance `1e-9`. |
| `npm run test:parity` | Passed against the pinned fictional fixture and local QuantMeridian Git object. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e` | 14 passed: existing solve/failure flows; keyboard-only load, edit, save, modal/guide focus and result scrolling; workspace viewports 320×568, 390×844, 768×1024, 1440×900; touch-emulated phone flows at 320×568 and 390×844; synthetic phone scenarios and network scrolling. |
| Manual visual review | Inspected 320px and 390px headers and import guidance, 320px solver/editor and focused tab, and the 320px transport network after fixes. The [UAT defect record](UAT.md#defect-record) lists eight resolved findings. |
| Other local checks | Typecheck, build, 432 TypeScript tests, 255 Python tests, 24 handoff-policy tests, and 18 Markdown link/anchor checks passed. Full reachable Git checkpoint history passed after the candidate commit. |

The tests use fictional inputs. The browser checks ran at responsive viewport
sizes, including touch emulation on phones. The [parity evidence](PARITY_EVIDENCE.md)
describes the compared outputs and shared Python dependencies.

## Known limits and decision

- GitHub Actions jobs have been blocked before execution by the account payment
  or spending-limit state. Local passes are not remote CI passes.
- No physical phone or screen-reader session was performed. Eleven TypeScript
  PostgreSQL-related tests were skipped because their integration environment
  was unavailable.
- These cases do not establish real-book accuracy, production readiness, or
  separate dependency-build parity. QuantMeridian sync-back has not occurred.

**Engineering finding:** The listed fictional-case parity and browser UAT checks
pass on `40abc1ebc290bc3c87ba1985c696d746918466b5`; the findings in the
UAT defect record are resolved in that revision.

**Owner decision:** No acceptance or change request has been recorded. The
repository owner must decide whether this exact revision's extraction boundary,
parity evidence, and UAT evidence satisfy the FC-001 review gate, with the
limits above. Until then, QuantMeridian remains the accepted SXU implementation;
this record does not authorize ownership transfer or production use.
