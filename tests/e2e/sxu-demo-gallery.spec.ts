import { expect, test, type Page } from "@playwright/test";
import expectations from "../../src/lib/sourcesUsesDemoExpectations.json" with { type: "json" };

type SolveRecord = {
  status: string;
  verified: boolean;
  source_mode: string;
  configuration_hash: string;
  request_hash: string;
  totals: { coverage: number; demand: number; funding_cost_annual: number } | null;
  diagnostic: { minimum_hard_gap: number } | null;
};

function expectPinnedSolve(actual: SolveRecord, packId: string, variantId: string) {
  const pinned = expectations.entries.find(row => row.pack_id === packId && row.variant_id === variantId);
  expect(pinned, `Missing pinned ${packId}/${variantId} demo outcome`).toBeDefined();
  expect(actual.status).toBe(pinned!.status);
  expect(actual.verified).toBe(pinned!.verified);
  expect(actual.source_mode).toBe(pinned!.source_mode);
  expect(actual.configuration_hash).toBe(pinned!.configuration_hash);
  expect(actual.request_hash).toBe(pinned!.request_hash);
  if (pinned!.coverage === null) {
    expect(actual.totals).toBeNull();
  } else {
    expect(actual.totals?.coverage).toBeCloseTo(pinned!.coverage, 6);
    expect(actual.totals?.demand).toBeCloseTo(pinned!.demand!, 6);
    expect(actual.totals?.funding_cost_annual).toBeCloseTo(pinned!.funding_cost_annual!, 6);
  }
  if (pinned!.minimum_hard_gap === null) expect(actual.diagnostic?.minimum_hard_gap ?? null).toBeNull();
  else expect(actual.diagnostic?.minimum_hard_gap).toBeCloseTo(pinned!.minimum_hard_gap, 6);
}

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");
const healthURL = `http://127.0.0.1:${servicePort}/health`;

async function waitForLocalService(page: Page) {
  await expect.poll(async () => {
    try {
      const response = await page.request.get(healthURL, { timeout: 2_000 });
      return response.ok() && (await response.json()).ready === true;
    } catch {
      return false;
    }
  }, { timeout: 60_000, message: "The local SXU service did not become ready" }).toBe(true);
}

async function openGallery(page: Page) {
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await expect(gallery).toBeVisible();
  return gallery;
}

test.beforeEach(async ({ page }) => {
  await waitForLocalService(page);
  await page.goto("/sources-uses#workspace");
});

test("demo books load only by explicit choice and retain SIM provenance", async ({ page }) => {
  await expect(page.getByText("No saved configurations yet")).toBeVisible();
  const gallery = await openGallery(page);
  await expect(page.getByText("No saved configurations yet")).toBeVisible();
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Daily funding allocation" });
  await gallery.getByRole("radio", { name: /stress/i }).check();
  await gallery.getByRole("button", { name: "Load selected scenario into workspace" }).click();
  await expect(gallery).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM");
  await expect(page.getByRole("region", { name: "Workspace funding solver" }).getByTestId("sxu-workspace-result")).toHaveCount(0);

  await page.getByRole("switch", { name: /SIM ON/ }).click();
  await expect(page.getByText("No user configurations visible")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Explore fictional demos" }).first()).toBeDisabled();
});

test("SIM-off mode blocks fictional demo entry", async ({ page }) => {
  await page.getByRole("switch", { name: /SIM ON/ }).click();
  const entries = page.getByRole("button", { name: "Explore fictional demos" });
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toBeDisabled();
  await expect(entries.last()).toBeDisabled();
  await expect(page.getByRole("dialog", { name: "Fictional demo gallery" })).toHaveCount(0);
});

test("ring-fence failure directs users to its denied cross-entity eligibility", async ({ page }) => {
  const gallery = await openGallery(page);
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Legal-entity ring fence" });
  await expect(gallery.getByRole("region", { name: "Demo decision checklist" }))
    .toContainText("Configuration sections → Compatibility tab");
  await gallery.getByRole("radio", { name: /Failure scenario/ }).check();
  await gallery.getByRole("button", { name: "Load selected scenario into workspace" }).click();
  await expect(gallery).toHaveCount(0);

  await page.getByRole("tablist", { name: "Configuration sections" })
    .getByRole("tab", { name: /Compatibility/ }).click();
  const deniedTransfer = page.getByRole("button", {
    name: /Fictional Entity A cash to Fictional Entity B payment: denied\. Click to change\./,
  });
  await expect(deniedTransfer).toBeVisible();
  await expect(deniedTransfer).toHaveText("denied");
  await expect(page.getByRole("button", {
    name: /Fictional Entity B cash to Fictional Entity A payment: denied\. Click to change\./,
  })).toBeVisible();
  await expect(page.getByRole("region", { name: "Workspace funding solver" })
    .getByTestId("sxu-workspace-result")).toHaveCount(0);
});

for (const { title: pack, id: packId } of [
  { title: "Daily funding allocation", id: "daily-funding" },
  { title: "Liquidity contingency", id: "liquidity-contingency" },
  { title: "Counterparty outage", id: "counterparty-outage" },
  { title: "Cost of resilience", id: "cost-resilience" },
  { title: "Repo refinancing", id: "repo-refinancing" },
  { title: "Repo/refinancing maturity cliff", id: "repo-maturity-cliff" },
  { title: "Margin-call coverage", id: "margin-call" },
  { title: "Funding-cost review", id: "funding-cost" },
  { title: "Collateral haircut pressure", id: "collateral-haircut" },
  { title: "Legal-entity ring fence", id: "entity-ring-fence" },
  { title: "Payment-day triage", id: "payment-day-triage" },
  { title: "Intraday settlement timing", id: "intraday-settlement" },
]) {
  test(`${pack} compares verified stress and withholds an infeasible failure`, async ({ page }) => {
    const solveResponses: Array<Promise<unknown>> = [];
    page.on("response", response => { if (response.url().includes("/api/sources-uses/solve") && response.ok()) solveResponses.push(response.json()); });
    const gallery = await openGallery(page);
    await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: pack });
    if (packId === "repo-refinancing") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText("Static eligible replacement and hard gap");
      await expect(checklist).toContainText("Actual non-roll, lender maturity, and 1/7/30-day rollover coverage");
      await expect(checklist).toContainText("Funding resilience and rollover");
    }
    if (packId === "repo-maturity-cliff") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText("Declared maturity concentration");
      await expect(checklist).toContainText("Actual repo maturity, lender non-roll");
      await expect(checklist).toContainText("Funding resilience and rollover");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("FACILITY");
    }
    if (packId === "liquidity-contingency") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText(/resilience.*reverse stress/i);
      await expect(checklist).toContainText("disruption forecast");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("OPERATING_CASH");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("SUPPLIER_LINE");
    }
    if (packId === "counterparty-outage") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText("source-removal sensitivity");
      await expect(checklist).toContainText("real counterparty outage");
      await expect(checklist).toContainText("Funding resilience and rollover");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("COUNTERPARTY_LINE");
    }
    if (packId === "cost-resilience") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText("annual funding cost");
      await expect(checklist).toContainText("Realized savings");
      await expect(checklist).toContainText("Funding resilience and rollover");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("SHORT_TERM_LINE");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("TERM_FACILITY");
    }
    if (packId === "collateral-haircut") {
      await expect(gallery.getByRole("region", { name: "Demo decision checklist" })).toContainText("Actual collateral ownership");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("haircutPct");
    }
    if (packId === "entity-ring-fence") {
      await expect(gallery.getByRole("region", { name: "Demo decision checklist" })).toContainText("Legal transfer authority");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("B_CASH");
    }
    if (packId === "payment-day-triage") {
      const checklist = gallery.getByRole("region", { name: "Demo decision checklist" });
      await expect(checklist).toContainText("hard/soft allocation");
      await expect(checklist).toContainText("Actual payment authority");
      await expect(checklist).toContainText("Intraday funding timeline");
      await expect(gallery.getByRole("region", { name: "Actual demo input changes" })).toContainText("FACILITY");
    }
    await gallery.getByRole("radio", { name: /stress/i }).check();
    await gallery.getByRole("button", { name: "Run guided comparison" }).click();
    await expect(gallery.getByTestId("demo-base-result")).toContainText("Verified LP allocation");
    await expect(gallery.getByTestId("demo-variant-result")).toContainText("Verified LP allocation");
    await expect(gallery.getByTestId("demo-comparison")).toBeVisible();
    if (packId === "collateral-haircut") {
      const repoRow = gallery.getByRole("table", { name: "Demo funding flow changes" }).getByRole("row", { name: /REPO → PAYMENT/ });
      await expect(repoRow.getByRole("cell")).toHaveText(["REPO → PAYMENT", "100", "100", "0", "90", "60", "-30"]);
    }
    if (packId === "entity-ring-fence") {
      const flows = gallery.getByRole("table", { name: "Demo funding flow changes" });
      await expect(flows).toContainText("B_FACILITY → B_PAYMENT");
      await expect(flows).not.toContainText("A_CASH → B_PAYMENT");
    }

    await gallery.getByRole("radio", { name: /failure/i }).check();
    await expect(gallery.getByTestId("demo-base-result")).toHaveCount(0);
    await expect(gallery.getByTestId("demo-variant-result")).toHaveCount(0);
    await gallery.getByRole("button", { name: "Run guided comparison" }).click();
    await expect(gallery.getByTestId("demo-base-result")).toContainText("Verified LP allocation");
    await expect(gallery.getByTestId("demo-variant-result")).toContainText("No allocation");
    await expect(gallery.getByTestId("demo-comparison")).toContainText(/withheld|unavailable|not comparable/i);
    if (packId === "liquidity-contingency") {
      await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 50 USD millions");
    }
    if (packId === "counterparty-outage") {
      await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 20 USD millions");
    }
    if (packId === "cost-resilience") {
      await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 50 USD millions");
    }
    if (packId === "collateral-haircut" || packId === "entity-ring-fence") {
      await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 30 USD millions");
    }
    if (packId === "repo-maturity-cliff") {
      await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 40 USD millions");
    }
    const solves = await Promise.all(solveResponses) as SolveRecord[];
    expect(solves).toHaveLength(4);
    expectPinnedSolve(solves[0], packId, "base");
    expectPinnedSolve(solves[1], packId, "stress");
    expectPinnedSolve(solves[2], packId, "base");
    expectPinnedSolve(solves[3], packId, "failure");
  });
}

test("service failure removes prior comparison and shows no substitute result", async ({ page }) => {
  const gallery = await openGallery(page);
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Daily funding allocation" });
  await gallery.getByRole("radio", { name: /stress/i }).check();
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-comparison")).toBeVisible();

  await page.route("**/api/sources-uses/solve", route => route.fulfill({ status: 503, body: "Service unavailable" }));
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-base-result")).toHaveCount(0);
  await expect(gallery.getByTestId("demo-variant-result")).toHaveCount(0);
  await expect(gallery.getByTestId("demo-comparison")).toHaveCount(0);
  await expect(gallery.getByRole("alert")).toContainText(/service is unavailable|service unavailable/i);
});

test("small-phone gallery stays within the viewport and runs a comparison", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const gallery = await openGallery(page);
  const bounds = await gallery.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-comparison")).toBeVisible();
  await expect(gallery.getByRole("table", { name: "Demo scenario comparison" })).toBeVisible();
});

test("keyboard navigation runs a demo and restores focus to its opener", async ({ page }) => {
  const opener = page.getByRole("button", { name: "Explore fictional demos" }).first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await expect(gallery).toBeVisible();

  const tabTo = async (target: ReturnType<Page["locator"]>) => {
    for (let index = 0; index < 20; index++) {
      if (await target.evaluate(element => element === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error("Could not reach demo control with Tab.");
  };
  const selector = gallery.getByRole("combobox", { name: "Demo pack" });
  await tabTo(selector);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(selector).toHaveValue("repo-refinancing");

  const failure = gallery.getByRole("radio", { name: /failure/i });
  await tabTo(gallery.getByRole("radio", { name: /stress/i }));
  await page.keyboard.press("ArrowDown");
  await expect(failure).toBeChecked();

  await tabTo(gallery.getByRole("button", { name: "Run guided comparison" }));
  await page.keyboard.press("Enter");
  await expect(gallery.getByTestId("demo-variant-result")).toContainText("No allocation · infeasible");
  await page.keyboard.press("Escape");
  await expect(gallery).toHaveCount(0);
  await expect(opener).toBeFocused();
});
