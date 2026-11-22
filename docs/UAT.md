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
