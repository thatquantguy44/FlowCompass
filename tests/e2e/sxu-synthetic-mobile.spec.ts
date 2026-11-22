import { expect, test, type Page } from "@playwright/test";

const phones = [
  { name: "small phone", width: 320, height: 568 },
  { name: "phone", width: 390, height: 844 },
] as const;

async function expectNoPageOverflow(page: Page) {
  const extra = await page.evaluate(() => Math.max(
    document.documentElement.scrollWidth,
    document.body.scrollWidth,
  ) - window.innerWidth);
  expect(extra, `Synthetic PoC extends ${extra}px beyond the phone viewport`).toBeLessThanOrEqual(1);
}

for (const phone of phones) {
  test(`Synthetic PoC is usable at ${phone.width}x${phone.height} with keyboard`, async ({ page }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/sources-uses#synthetic");
    await expect(page.getByRole("tab", { name: "Synthetic PoC" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("note")).toContainText("A synthetic, hand-built broker-dealer funding book");

    const scenarios = page.getByRole("radiogroup", { name: "Scenario" });
    const radios = scenarios.getByRole("radio");
    await expect(radios).toHaveCount(6);
    await expect(radios.nth(0)).toHaveAttribute("aria-checked", "true");
    await expectNoPageOverflow(page);
    const horizontalBounds = await radios.evaluateAll((elements) => elements.map((element) => {
      const bounds = element.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right };
    }));
    expect(horizontalBounds.every(({ left, right }) => left >= -1 && right <= phone.width + 1))
      .toBe(true);

    const networkScroller = page.getByRole("region", { name: "Scrollable transport network" });
    const networkDimensions = await networkScroller.evaluate((element) => {
      const image = element.querySelector('svg[role="img"]');
      if (!image) return { width: 0, maximum: 0, position: 0 };
      element.scrollLeft = element.scrollWidth;
      return {
        width: image.getBoundingClientRect().width,
        maximum: element.scrollWidth - element.clientWidth,
        position: element.scrollLeft,
      };
    });
    expect(networkDimensions.width, "Transport labels shrink below readable phone size")
      .toBeGreaterThanOrEqual(800);
    expect(networkDimensions.maximum, "Transport network needs local horizontal scrolling")
      .toBeGreaterThan(0);
    expect(networkDimensions.position).toBeGreaterThan(0);
    await networkScroller.evaluate((element) => { element.scrollLeft = 0; });
    await networkScroller.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => networkScroller.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);

    await radios.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toBeFocused();
    await expect(radios.nth(1)).toHaveAttribute("aria-checked", "true");
    await expect(radios.nth(0)).toHaveAttribute("tabindex", "-1");
    await expectNoPageOverflow(page);

    await page.keyboard.press("End");
    await expect(radios.nth(5)).toBeFocused();
    await expect(radios.nth(5)).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("alert").filter({ hasText: "Infeasible: hard obligations exceed" }))
      .toContainText("No allocation is shown.");
    await page.keyboard.press("Home");
    await expect(radios.nth(0)).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("Certified", { exact: true })).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toHaveAttribute("aria-checked", "true");

    const demand = page.getByRole("slider", { name: "Demand scale (all uses)" });
    await demand.focus();
    await page.keyboard.press("ArrowRight");
    await expect(demand).toHaveValue("1.02");
    const reset = page.getByRole("button", { name: "Reset" });
    await reset.focus();
    await page.keyboard.press("Enter");
    await expect(demand).toHaveValue("1");

    const tableau = page.getByRole("table", { name: /Balanced transportation tableau/ });
    const localScroller = tableau.locator("..");
    const scroll = await localScroller.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
      return { current: element.scrollLeft, maximum: element.scrollWidth - element.clientWidth };
    });
    expect(scroll.maximum).toBeGreaterThan(0);
    expect(scroll.current).toBeGreaterThan(0);
    await expectNoPageOverflow(page);

    const copy = page.getByRole("button", { name: "Copy to workspace" });
    await copy.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "Workspace", exact: true }))
      .toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("combobox", { name: "Choose configuration" }))
      .toContainText("Repo market squeeze");
    await expectNoPageOverflow(page);
  });
}
