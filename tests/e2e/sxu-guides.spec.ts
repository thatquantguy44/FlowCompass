import { expect, test } from "@playwright/test";

test("Full page opens the SXU reader and browser Back preserves the workspace link", async ({ page }) => {
  await page.goto("/sources-uses?review=slice3#workspace");
  await page.getByTestId("open-guide").click();
  await page.getByRole("dialog", { name: "SXU guide" }).getByRole("link", { name: "Full page" }).click();
  await expect(page).toHaveURL("/guides/SXU/help");
  await expect(page.getByTestId("guide-article")).toContainText("Quick start");
  await page.goBack();
  await expect(page).toHaveURL("/sources-uses?review=slice3#workspace");
  await expect(page.getByRole("tab", { name: "Workspace", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("the SXU library, reader search and section deep links work through reload", async ({ page }) => {
  await page.goto("/guides");
  await expect(page.getByRole("heading", { name: "SXU guides", exact: true })).toBeVisible();
  await expect(page.getByTestId("guide-library").getByRole("link")).toHaveCount(3);
  await page.getByRole("link", { name: "White paper", exact: true }).click();
  const article = page.getByTestId("guide-article");
  await expect(article).toContainText("Executive summary");
  await expect(page.getByRole("link", { name: "CASH", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Optimization Center", exact: true })).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Search this guide" });
  await search.fill("sxu-no-matching-section");
  await expect(article.getByRole("status")).toContainText("No section mentions");
  await search.fill("");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Executive summary", exact: true }).click();
  await expect(page).toHaveURL("/guides/SXU/whitepaper#executive-summary");
  await page.reload();
  await expect(article.getByRole("heading", { name: "Executive summary", exact: true })).toBeInViewport();
  await page.getByRole("link", { name: "Help & FAQ", exact: true }).click();
  await expect(article).toContainText("Quick start");
});

test("unknown guides recover clearly and the guide library command stays SXU-only", async ({ page }) => {
  await page.goto("/guides/CASH/help");
  await expect(page.getByRole("heading", { name: "Page not available" })).toBeVisible();
  await page.goto("/guides/SXU/unknown-document");
  await expect(page.getByRole("heading", { name: "Page not available" })).toBeVisible();
  await page.getByRole("button", { name: "Open SXU command search" }).click();
  await page.getByRole("combobox", { name: "Search SXU commands" }).fill("Browse SXU guides");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/guides");
  await expect(page.getByTestId("guide-library")).toContainText("Sources & Uses");
});

test("the SXU Guide alias preserves queries and section anchors", async ({ page }) => {
  await page.goto("/guides/SXU?review=slice3#quick-start");
  await expect(page).toHaveURL("/guides/SXU/help?review=slice3#quick-start");
  await expect(page.getByTestId("guide-article").getByRole("heading", { name: "Quick start", exact: true })).toBeInViewport();
});

test("Guide print layout exposes the whole article and hides terminal controls", async ({ page }) => {
  await page.goto("/guides/SXU/whitepaper");
  const article = page.getByTestId("guide-article");
  await expect(article).toContainText("Executive summary");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Open SXU command search" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Module navigation" })).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
  await expect(page.getByRole("main")).toHaveCSS("overflow", "visible");
  const main = await page.getByRole("main").boundingBox();
  const paper = await article.boundingBox();
  expect(main!.height).toBeGreaterThanOrEqual(paper!.height);
});

test("Guide disclosure participates in reverse and forward focus wrapping", async ({ page }) => {
  const fixture = "# Fictional SXU disclosure fixture\n\n## Proof\n\n```latex\nx = y\n```\n";
  await page.route("**/sxu-whitepaper.md*", route => route.fulfill({
    status: 200, contentType: "application/javascript", body: `export default ${JSON.stringify(fixture)};`,
  }));
  await page.goto("/sources-uses#workspace");
  const opener = page.getByTestId("open-guide");
  await opener.click();
  const guide = page.getByRole("dialog", { name: "SXU guide" });
  await guide.getByRole("tab", { name: "White paper" }).click();
  const disclosure = guide.locator("summary").filter({ hasText: "LaTeX source" });
  await expect(disclosure).toBeVisible();
  const fullPage = guide.getByRole("link", { name: "Full page" });
  await fullPage.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(disclosure).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(disclosure.locator("..")).toHaveAttribute("open", "");
  await page.keyboard.press("Tab");
  await expect(fullPage).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("commands open local guides and Alt+1 respects guide search text entry", async ({ page }) => {
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button", { name: "Open SXU command search" }).click();
  await page.getByRole("combobox", { name: "Search SXU commands" }).fill("SXU HELP");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/guides/SXU/help");
  await expect(page.getByTestId("guide-article")).toContainText("Quick start");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("searchbox", { name: "Search this guide" }).focus();
  await page.keyboard.press("Alt+1");
  await expect(page).toHaveURL("/guides/SXU/help");
  await page.getByRole("heading", { level: 1 }).focus();
  await page.keyboard.press("Alt+2");
  await expect(page).toHaveURL("/guides/SXU/help");
  await page.keyboard.press("Alt+1");
  await expect(page).toHaveURL("/sources-uses");
});

test("a failed Guide download is visible and another document can still load", async ({ page }) => {
  await page.route("**/sxu-help.md*", route => route.fulfill({ status: 503, body: "Guide unavailable" }));
  await page.goto("/guides/SXU/help");
  const article = page.getByTestId("guide-article");
  await expect(article.getByRole("alert")).toBeVisible();
  await page.getByRole("link", { name: "White paper", exact: true }).click();
  await expect(article).toContainText("Executive summary");
  await expect(article.getByRole("alert")).toHaveCount(0);
});

test("Alt+1 accepts a layout-modified number key while leaving search entry alone", async ({ page }) => {
  await page.goto("/guides/SXU/help");
  await expect(page.getByTestId("guide-article")).toContainText("Quick start");
  const modifiedKey = { key: "¡", code: "Digit1", altKey: true };
  await page.getByRole("searchbox", { name: "Search this guide" }).dispatchEvent("keydown", modifiedKey);
  await expect(page).toHaveURL("/guides/SXU/help");
  await page.getByRole("heading", { level: 1 }).dispatchEvent("keydown", modifiedKey);
  await expect(page).toHaveURL("/sources-uses");
});

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test.describe(`local guides on ${viewport.width}px touch screen`, () => {
    test.use({ isMobile: true, hasTouch: true, viewport });
    test("library, reader and commands fit the viewport", async ({ page }) => {
      await page.goto("/guides");
      await page.getByRole("link", { name: "White paper", exact: true }).tap();
      await expect(page.getByTestId("guide-article")).toContainText("Executive summary");
      const overflow = await page.getByRole("main").evaluate(element => Math.max(
        document.documentElement.scrollWidth - window.innerWidth, element.scrollWidth - element.clientWidth,
      ));
      expect(overflow).toBeLessThanOrEqual(1);
      await page.getByRole("button", { name: "Open SXU command search" }).tap();
      await page.getByRole("option", { name: /Sources & Uses Funding allocation/ }).tap();
      await expect(page).toHaveURL("/sources-uses");
    });
  });
}
