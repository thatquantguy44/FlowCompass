# SXU browser UAT smoke check

This check uses the built-in fictional SIM funding book. It does not need a
market feed, a database, credentials, or an adjacent QuantMeridian checkout.
From any FlowCompass checkout with Node.js and Python 3.12+:

```bash
npm ci
npm run setup:sxu
npm run setup:browser
npm run test:e2e
```

The Playwright configuration starts the Python service and Vite workbench on
available localhost ports and cleans them up afterward. `SXU_E2E_WEB_PORT` and
`SXU_E2E_SERVICE_PORT` can override the selected ports. If Chromium is already
installed, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can point to it instead of
running `setup:browser`.

## Expected observations

1. The sample is labeled SIM and a browser-triggered solve returns a verified
   allocation: 90 nominal and 90 coverage from fictional funding to a
   fictional obligation, with configuration and request hashes.
2. Raising that obligation to an infeasible amount clears the prior plan and
   shows no allocation.
3. Changing the source currency while its allowed lane targets USD produces a
   validation error, clears the prior plan, and shows no allocation.
4. A simulated service outage after a successful solve clears the prior plan
   and shows no substitute allocation.

Playwright writes the HTML report and failure traces under ignored `.data/`.
For a review record, capture the FlowCompass commit or archive revision, the
commands run, the two test outcomes, browser/OS, and any defect links. This
smoke check supports the standalone workflow gate; it does not establish
independent parity with the pinned QuantMeridian baseline or complete wider
keyboard and viewport UAT.

## Dual-runtime baseline comparison

With the pinned QuantMeridian Git commit available in a sibling checkout, run
`npm run test:parity:dual` from FlowCompass, or pass its location with
`npm run test:parity:dual -- --qm /path/to/QuantMeridian`. The command executes
both services against the same fictional haircut, priority, and infeasible
requests. It also compares the invalid-contract response and verifies that a
fault-injected unverified solve exposes no allocation. Record the FlowCompass
commit, QuantMeridian pinned commit, command, passing cases or exact discrepancy,
and Python/solver versions with the UAT result. A passing comparison covers
these cases only; keyboard and mobile usability and owner acceptance require
their own evidence.

The first local run is recorded in [dual-runtime comparison evidence](PARITY_EVIDENCE.md).

## Keyboard and mobile review

Run the browser suite with `npm run test:e2e`. When using an installed system
Chromium on Linux, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium`.
The review matrix is 320×568 and 390×844 phones, 768×1024 tablet, and
1440×900 desktop. The phone checks also exercise emulated touch input.

The keyboard path covers loading the fictional sample, solving, changing an
obligation, clearing a stale result, guide opening and closing, focus trapping
and restoration, tab and scenario selection, and horizontal scrolling of a
funding table and the synthetic transport network. The viewport path covers
page overflow, visible provenance, source editing, local table scrolling,
verified and infeasible results, and copying a synthetic scenario to the
workspace. All cases use fictional inputs.

### Defect record

| ID | Status | Finding | Resolution |
| --- | --- | --- | --- |
| UAT-K01 | Resolved | The guide declared itself modal but Tab could leave it and focus did not return to Guide on close. | Trap focus, restore the opener, and test Escape and Tab cycling. |
| UAT-K02 | Resolved | Workspace and guide tabs and synthetic scenario radios lacked arrow-key navigation and a single tab stop. | Add roving tab stops with Arrow/Home/End behavior and browser checks. |
| UAT-K03 | Resolved | Browser-default focus outlines were nearly black against the dark workbench, and selected tabs clipped an outside outline. | Add a visible amber keyboard focus outline and a white inset outline for tabs. |
| UAT-K04 | Resolved | The verified funding table could scroll on a phone but had no keyboard-focusable scroll region. | Name and focus the local horizontal scroll region. |
| UAT-K05 | Resolved | Informational SVG network nodes were announced as buttons without an activation action. | Label them as focusable groups; the transportation tableau remains the table equivalent. |
| UAT-M01 | Resolved | At phone widths, header overflow hid SIM provenance and the workspace status badge. | Wrap controls so both badges remain visible. |
| UAT-M02 | Resolved | The point-in-time import JSON example was clipped inside its panel. | Wrap the long code example. |
| UAT-M03 | Resolved | The synthetic transport network shrank 1000px coordinates into a phone width, making labels unreadable. | Keep the SVG at least 850px wide in a named, keyboard-scrollable region with a mobile scroll hint. |

The [revision-pinned owner review record](UAT_DECISION.md) contains the tested
candidate revision and decision status. The [master handoff](handoff.md)
records current verification and next pickup.
Browser viewport and emulated touch checks do not replace a physical-device or
screen-reader review.
