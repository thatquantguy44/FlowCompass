import { expect, test } from "@playwright/test";

for (const mode of ["workspace", "synthetic"]) {
  test(`root preserves the ${mode} deep link and query through reload`, async ({ page }) => {
    await page.goto(`/?review=slice2#${mode}`);
    await expect(page).toHaveURL(`/sources-uses?review=slice2#${mode}`);
    await expect(page.getByRole("tab", { name: mode === "workspace" ? "Workspace" : "Synthetic PoC", exact: true }))
      .toHaveAttribute("aria-selected", "true");
    await page.reload();
    await expect(page).toHaveURL(`/sources-uses?review=slice2#${mode}`);
    await expect(page.getByRole("heading", { name: "Sources & Uses", exact: true })).toBeVisible();
  });
}

for (const path of ["/sources-uses/", "/SOURCES-USES"]) {
  test(`normalizes ${path} without losing the workspace deep link`, async ({ page }) => {
    await page.goto(`${path}?review=slice2#workspace`);
    await expect(page).toHaveURL("/sources-uses?review=slice2#workspace");
    await page.getByRole("navigation", { name: "Module navigation" }).getByRole("link", { name: "Sources & Uses" }).click();
    await page.reload();
    await expect(page).toHaveURL("/sources-uses?review=slice2#workspace");
    await expect(page.getByRole("tab", { name: "Workspace", exact: true })).toHaveAttribute("aria-selected", "true");
  });
}

test("unrelated routes offer SXU recovery without rendering the workspace", async ({ page }) => {
  await page.goto("/unavailable-module#workspace");
  await expect(page.getByRole("heading", { name: "Page not available" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Workspace", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Open Sources & Uses" }).click();
  await expect(page).toHaveURL("/sources-uses");
  await expect(page.getByRole("heading", { name: "Sources & Uses", exact: true })).toBeVisible();
});

test("desktop navigation contains only SXU and collapses without resetting work", async ({ page }) => {
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button", { name: "Load synthetic sample" }).click();
  const nav = page.getByRole("navigation", { name: "Module navigation" });
  await expect(nav.getByRole("link")).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Sources & Uses" })).toHaveAttribute("aria-current", "page");
  await expect(nav).toHaveCSS("width", "208px");
  const toggle = page.getByRole("button", { name: "Toggle module navigation" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toHaveCSS("width", "48px");
  await expect(nav.getByRole("link", { name: "Sources & Uses" })).toBeVisible();
  await toggle.click();
  await expect(nav).toHaveCSS("width", "208px");
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM · Funding review example");
  await expect(page.getByText("Market feeds unavailable", { exact: true })).toBeVisible();
});

test("phone drawer traps focus, dismisses and restores its opener, and adapts to desktop", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/sources-uses#workspace");
  const toggle = page.getByRole("button", { name: "Toggle module navigation" });
  const drawer = page.getByRole("dialog", { name: "Module navigation" });
  await expect(page.getByRole("navigation", { name: "Module navigation" })).toHaveCount(0);
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(drawer).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const close = drawer.getByRole("button", { name: "Close module navigation" });
  const sxu = drawer.getByRole("link", { name: "Sources & Uses" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(sxu).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(toggle).toBeFocused();

  await toggle.click();
  await sxu.click();
  await expect(drawer).toHaveCount(0);
  await expect(page).toHaveURL("/sources-uses#workspace");
  await toggle.click();
  await page.mouse.click(300, 200);
  await expect(drawer).toHaveCount(0);
  await expect(toggle).toBeFocused();

  await toggle.click();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Module navigation" })).toHaveCSS("width", "208px");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(drawer).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

for (const viewport of [
  { width: 320, height: 568 }, { width: 390, height: 844 },
  { width: 768, height: 1024 }, { width: 1440, height: 900 },
]) {
  test(`local frame fits ${viewport.width}x${viewport.height} without provider requests`, async ({ page }, testInfo) => {
    const errors: string[] = [], apiRequests: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    page.on("request", request => {
      if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
    });
    await page.setViewportSize(viewport);
    await page.goto("/sources-uses#workspace");
    await expect(page.getByRole("heading", { name: "Sources & Uses", exact: true })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeInViewport();
    const overflow = await page.getByRole("main").evaluate(element => ({
      document: document.documentElement.scrollWidth - window.innerWidth,
      content: element.scrollWidth - element.clientWidth,
    }));
    expect(overflow.document).toBeLessThanOrEqual(1);
    expect(overflow.content).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`frame-${viewport.width}.png`) });
    expect(errors).toEqual([]);
    expect(apiRequests).toEqual([]);
  });
}
