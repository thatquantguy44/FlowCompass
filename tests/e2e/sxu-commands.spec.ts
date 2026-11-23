import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/sources-uses#workspace");
});

test("command search filters SXU actions, handles empty results and restores focus", async ({ page }) => {
  const opener = page.getByRole("button", { name: "Open SXU command search" });
  await opener.click();
  const palette = page.getByRole("dialog", { name: "SXU command search" });
  const search = palette.getByRole("combobox", { name: "Search SXU commands" });
  await expect(search).toBeFocused();
  await expect(palette.getByRole("option")).toHaveCount(4);
  await search.fill("  white paper  ");
  await expect(palette.getByRole("option")).toHaveCount(1);
  await expect(palette.getByRole("option")).toContainText("SXU white paper");
  await search.fill("AAPL");
  await expect(palette.getByRole("option")).toHaveCount(0);
  await expect(palette.getByText("No SXU commands match.")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/sources-uses#workspace");
  await page.keyboard.press("Escape");
  await expect(palette).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(palette.getByRole("option")).toHaveCount(4);
  await page.keyboard.press("Shift+Tab");
  await expect(palette.getByRole("button", { name: "Close command search" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
});

test("the SXU command preserves the current workspace, query and mode", async ({ page }) => {
  await page.goto("/sources-uses?review=slice3#workspace");
  await page.getByRole("button", { name: "Load synthetic sample" }).click();
  await page.getByRole("button", { name: "Open SXU command search" }).click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "SXU command search" })).toHaveCount(0);
  await expect(page).toHaveURL("/sources-uses?review=slice3#workspace");
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM · Funding review example");
});

test("shortcuts respect text entry and active Guide or editor dialogs", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "SXU command search" });
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("heading", { name: "Sources & Uses", exact: true }).click();
  await page.keyboard.press("/");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("textbox", { name: "Decision time", exact: true }).focus();
  await page.keyboard.type("/");
  await expect(palette).toHaveCount(0);
  await page.getByTestId("open-guide").click();
  const guide = page.getByRole("dialog", { name: "SXU guide" });
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.press("/");
  await page.keyboard.press("Alt+1");
  await expect(palette).toHaveCount(0);
  await expect(guide).toBeVisible();
  await expect(page).toHaveURL("/sources-uses#workspace");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Load synthetic sample" }).click();
  await page.getByRole("button", { name: "Fictional low-cost funding", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit source" });
  await page.keyboard.press("ControlOrMeta+k");
  await expect(editor).toBeVisible();
  await expect(palette).toHaveCount(0);
});

test("phone command search fits and stays closed behind mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: "Toggle module navigation" }).click();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Module navigation" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "SXU command search" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open SXU command search" }).click();
  const palette = page.getByRole("dialog", { name: "SXU command search" });
  const bounds = await palette.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await palette.getByRole("button", { name: "Close command search" }).click();
  await expect(palette).toHaveCount(0);
});
