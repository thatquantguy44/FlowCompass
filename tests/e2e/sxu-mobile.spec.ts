import { expect, test, type Page } from "@playwright/test";

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");
const healthURL = `http://127.0.0.1:${servicePort}/health`;

const viewports = [
  { name: "small phone", width: 320, height: 568 },
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

async function loadFictionalBook(page: Page, touch = false) {
  await expect.poll(async () => {
    try {
      const response = await page.request.get(healthURL, { timeout: 2_000 });
      return response.ok() && (await response.json()).ready === true;
    } catch {
      return false;
    }
  }, { timeout: 60_000, message: "The local SXU service did not become ready" }).toBe(true);
  await page.goto("/sources-uses#workspace");
  await expect(page.getByRole("switch", { name: /SIM ON/ })).toHaveAttribute("aria-checked", "true");
  const loadSample = page.getByRole("button", { name: "Load synthetic sample" });
  if (touch) await loadSample.tap();
  else await loadSample.click();
  await expect(page.getByRole("combobox", { name: "Choose configuration" }))
    .toContainText("SIM · Funding review example");
}

async function expectNoPageOverflow(page: Page) {
  const overflow = await page.evaluate(() => Math.max(
    document.documentElement.scrollWidth,
    document.body.scrollWidth,
  ) - window.innerWidth);
  expect(overflow, `The page extends ${overflow}px beyond the viewport`).toBeLessThanOrEqual(1);
}

for (const viewport of viewports) {
  test(`${viewport.name} (${viewport.width}x${viewport.height}) keeps the SXU workflow usable`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loadFictionalBook(page);
    await expectNoPageOverflow(page);

    if (viewport.width <= 390) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const header = page.getByRole("heading", { name: "Sources & Uses" }).locator("../..");
      await expect(header.getByText("SIM", { exact: true })).toBeInViewport({ ratio: 0.99 });
      await expect(header.getByText("WORKSPACE LP", { exact: true }))
        .toBeInViewport({ ratio: 0.99 });

      const guidance = page.getByRole("region", { name: "Point-in-time replay" })
        .locator("p").filter({ hasText: "Import JSON:" });
      const layout = await guidance.evaluate((paragraph) => {
        const parent = paragraph.getBoundingClientRect();
        const code = paragraph.querySelector("code");
        if (!code) return { overflow: Number.POSITIVE_INFINITY, fragmentsOutside: true };
        const fragments = Array.from(code.getClientRects());
        return {
          overflow: paragraph.scrollWidth - paragraph.clientWidth,
          fragmentsOutside: fragments.some((fragment) =>
            fragment.left < parent.left - 1 || fragment.right > parent.right + 1),
        };
      });
      expect(layout.overflow, "PIT import JSON guidance exceeds its panel")
        .toBeLessThanOrEqual(1);
      expect(layout.fragmentsOutside, "PIT import JSON code is clipped")
        .toBe(false);
    }

    const solver = page.getByRole("region", { name: "Workspace funding solver" });
    const solveButton = solver.getByRole("button", { name: "Solve funding book" });
    await expect(solveButton).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Configuration sections" })).toBeVisible();
    await solveButton.click();

    const result = solver.getByTestId("sxu-workspace-result");
    await expect(result).toContainText("SIM · USD · Verified LP allocation");
    await expect(result).toContainText("Coverage 90 / 90");
    await expectNoPageOverflow(page);

    const table = solver.getByRole("table", { name: "Verified funding flows" });
    await expect(table.locator("tbody tr")).toHaveCount(1);
    const tableScroller = table.locator("..");
    if (viewport.width <= 390) {
      const scroll = await tableScroller.evaluate((element) => {
        const before = element.scrollLeft;
        element.scrollLeft = element.scrollWidth;
        return { before, after: element.scrollLeft, maximum: element.scrollWidth - element.clientWidth };
      });
      expect(scroll.maximum, "The funding table needs local horizontal scrolling on phones")
        .toBeGreaterThan(0);
      expect(scroll.after, "The funding table cannot be scrolled locally").toBeGreaterThan(scroll.before);
    }

    const sourceButton = page.getByRole("button", { name: "Fictional low-cost funding", exact: true });
    const sourceRow = page.getByRole("row").filter({ has: sourceButton });
    await sourceButton.click();
    const editor = page.getByRole("dialog", { name: "Edit source" });
    await expect(editor).toBeVisible();
    const bounds = await editor.boundingBox();
    expect(bounds, "The source editor should have a bounding box").not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(-1);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
    await editor.getByRole("button", { name: "Cancel" }).click();
    await expect(editor).toHaveCount(0);

    await sourceButton.click();
    const reopened = page.getByRole("dialog", { name: "Edit source" });
    await reopened.getByRole("spinbutton", { name: "Source cost (bps)" }).fill("17");
    await reopened.getByRole("button", { name: "Save source" }).click();
    await expect(reopened).toHaveCount(0);
    await expect(sourceRow.locator("td").nth(3)).toHaveText("17 bps");
    await expect(result).toHaveCount(0);
    await solveButton.click();
    await expect(result).toContainText("Coverage 90 / 90");
    await expectNoPageOverflow(page);
  });
}

for (const viewport of viewports.slice(0, 2)) {
  test.describe(`${viewport.name} touch emulation`, () => {
    test.use({ isMobile: true, hasTouch: true, viewport });

    test("loads, solves, and saves by tap without page overflow", async ({ page }) => {
      await loadFictionalBook(page, true);
      await expectNoPageOverflow(page);

      const solver = page.getByRole("region", { name: "Workspace funding solver" });
      const solve = solver.getByRole("button", { name: "Solve funding book" });
      await solve.tap();
      const result = solver.getByTestId("sxu-workspace-result");
      await expect(result).toContainText("SIM · USD · Verified LP allocation");
      await expect(result).toContainText("Coverage 90 / 90");
      await expectNoPageOverflow(page);

      const source = page.getByRole("button", { name: "Fictional low-cost funding", exact: true });
      await source.tap();
      const editor = page.getByRole("dialog", { name: "Edit source" });
      const cost = editor.getByRole("spinbutton", { name: "Source cost (bps)" });
      await cost.tap();
      await cost.fill("19");
      await editor.getByRole("button", { name: "Save source" }).tap();
      await expect(editor).toHaveCount(0);
      await expect(page.getByRole("row").filter({ has: source }).locator("td").nth(3))
        .toHaveText("19 bps");
      await expect(result).toHaveCount(0);
      await solve.tap();
      await expect(result).toContainText("Coverage 90 / 90");
      await expectNoPageOverflow(page);
    });
  });
}
