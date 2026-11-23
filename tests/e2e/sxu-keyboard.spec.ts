import { expect, test, type Locator, type Page } from "@playwright/test";

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");

async function waitForLocalService(page: Page) {
  await expect.poll(async () => {
    try {
      const response = await page.request.get(`http://127.0.0.1:${servicePort}/health`, { timeout: 2_000 });
      return response.ok() && (await response.json()).ready === true;
    } catch {
      return false;
    }
  }, { timeout: 60_000 }).toBe(true);
}

async function tabTo(page: Page, target: Locator, limit = 160, direction: "Tab" | "Shift+Tab" = "Tab") {
  await expect(target).toBeVisible();
  for (let index = 0; index < limit; index++) {
    if (await target.evaluate(element => document.activeElement === element)) return;
    await page.keyboard.press(direction);
  }
  throw new Error(`Keyboard ${direction} could not reach ${await target.getAttribute("aria-label") ?? await target.innerText()}`);
}

test.beforeEach(async ({ page }) => {
  await waitForLocalService(page);
  await page.goto("/sources-uses#workspace");
});

test("keyboard alone loads, solves, edits, and closes a fictional workspace", async ({ page }) => {
  const load = page.getByRole("button", { name: "Load synthetic sample" });
  await tabTo(page, load);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM · Funding review example");

  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  const solve = solver.getByRole("button", { name: "Solve funding book" });
  await tabTo(page, solve);
  await page.keyboard.press("Enter");
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("SIM · USD · Verified LP allocation");

  const sections = page.getByRole("tablist", { name: "Configuration sections" });
  const sources = sections.getByRole("tab", { name: /Sources/ });
  const uses = sections.getByRole("tab", { name: /Uses/ });
  await tabTo(page, sources);
  await page.keyboard.press("ArrowRight");
  await expect(uses).toHaveAttribute("aria-selected", "true");
  await expect(uses).toBeFocused();
  const tabFocus = await uses.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      color: style.outlineColor,
      style: style.outlineStyle,
      width: style.outlineWidth,
      offset: style.outlineOffset,
    };
  });
  expect(tabFocus).toEqual({
    color: "rgb(255, 255, 255)",
    style: "solid",
    width: "2px",
    offset: "-3px",
  });

  const obligation = page.getByRole("button", { name: "Fictional obligation", exact: true });
  await tabTo(page, obligation);
  await page.keyboard.press("Enter");
  const editor = page.getByRole("dialog", { name: "Edit use" });
  await expect(editor).toBeVisible();
  await expect(editor.getByRole("button", { name: "Close editor" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(editor.getByRole("button", { name: "Save use" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(editor.getByRole("button", { name: "Close editor" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await expect(obligation).toBeFocused();

  const focusCue = await obligation.evaluate(element => {
    const style = getComputedStyle(element);
    const channels = (color: string) => (color.match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const luminance = (color: string) => {
      const [red, green, blue] = channels(color).map(value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const outline = luminance(style.outlineColor);
    const background = luminance(getComputedStyle(document.body).backgroundColor);
    return {
      style: style.outlineStyle,
      width: parseFloat(style.outlineWidth),
      contrast: (Math.max(outline, background) + 0.05) / (Math.min(outline, background) + 0.05),
    };
  });
  expect(focusCue.style).toBe("solid");
  expect(focusCue.width).toBeGreaterThanOrEqual(2);
  expect(focusCue.contrast).toBeGreaterThanOrEqual(3);

  await page.keyboard.press("Enter");
  await expect(editor).toBeVisible();
  const amount = editor.getByRole("spinbutton", { name: "Required amount" });
  await tabTo(page, amount);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("300");
  await expect(amount).toHaveValue("300");
  await tabTo(page, editor.getByRole("button", { name: "Save use" }));
  await page.keyboard.press("Enter");
  await expect(editor).toHaveCount(0);
  await expect(solver.getByTestId("sxu-workspace-result")).toHaveCount(0);

  await tabTo(page, solve, 160, "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("No allocation · infeasible");
  await expect(solver.getByRole("table", { name: "Verified funding flows" })).toHaveCount(0);
});

test("guide traps focus, supports arrow-key tabs, and restores its opener", async ({ page }) => {
  const opener = page.getByTestId("open-guide");
  await tabTo(page, opener);
  await page.keyboard.press("Enter");
  const guide = page.getByRole("dialog", { name: "SXU guide" });
  const fullPage = guide.getByRole("link", { name: "Full page" });
  const close = guide.getByRole("button", { name: "Close guide (Esc)" });
  await expect(close).toBeFocused();
  // Loading inserts section controls into the tab order; assert the loaded order only once ready.
  await expect(guide.getByRole("navigation", { name: "Sections" })).toBeVisible();

  await page.keyboard.press("Shift+Tab");
  await expect(fullPage).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await guide.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  await expect(fullPage).toBeFocused();

  const help = guide.getByRole("tab", { name: "Help & FAQ" });
  const whitePaper = guide.getByRole("tab", { name: "White paper" });
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(help).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(whitePaper).toBeFocused();
  await expect(whitePaper).toHaveAttribute("aria-selected", "true");
  await expect(whitePaper).toHaveAttribute("tabindex", "0");
  await expect(help).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Home");
  await expect(help).toBeFocused();
  await page.keyboard.press("End");
  await expect(whitePaper).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("guide keeps focus inside as its content finishes loading", async ({ page }) => {
  let releaseHelp!: () => void;
  const helpAvailable = new Promise<void>(resolve => { releaseHelp = resolve; });
  let helpRequested = false;
  await page.route("**/sxu-help.md*", async route => {
    helpRequested = true;
    await helpAvailable;
    await route.continue();
  });

  try {
    const opener = page.getByTestId("open-guide");
    await tabTo(page, opener);
    await page.keyboard.press("Enter");
    const guide = page.getByRole("dialog", { name: "SXU guide" });
    const close = guide.getByRole("button", { name: "Close guide (Esc)" });
    const fullPage = guide.getByRole("link", { name: "Full page" });
    const search = guide.getByRole("searchbox", { name: "Search this guide" });
    await expect.poll(() => helpRequested).toBe(true);
    await expect(guide.getByTestId("guide-body")).toContainText("Loading…");
    await expect(close).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(fullPage).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(search).toBeFocused();

    releaseHelp();
    const sections = guide.getByRole("navigation", { name: "Sections" });
    await expect(sections).toBeVisible();
    await expect(search).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(sections.getByRole("button").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(guide).toHaveCount(0);
    await expect(opener).toBeFocused();
  } finally {
    releaseHelp();
  }
});

test("keyboard can reach and scroll verified flows at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const load = page.getByRole("button", { name: "Load synthetic sample" });
  await tabTo(page, load);
  await page.keyboard.press("Enter");

  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  const solve = solver.getByRole("button", { name: "Solve funding book" });
  await tabTo(page, solve);
  await page.keyboard.press("Enter");
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");

  const scroll = solver.getByRole("region", { name: "Scrollable verified funding flows" });
  await tabTo(page, scroll);
  const sizes = await scroll.evaluate(element => ({ visible: element.clientWidth, content: element.scrollWidth }));
  expect(sizes.content).toBeGreaterThan(sizes.visible);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => scroll.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
});
