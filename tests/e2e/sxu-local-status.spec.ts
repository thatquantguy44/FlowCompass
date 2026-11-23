import { expect, test } from "@playwright/test";

test("local status stays explicit through SIM changes, commands and Guides without provider requests", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request.url());
  });
  await page.goto("/sources-uses#workspace");
  await expect(page.getByRole("switch")).toHaveCount(1);
  await page.getByRole("switch", { name: "SIM ON" }).click();
  await expect(page.getByRole("switch", { name: "SIM OFF" })).toHaveAttribute("aria-checked", "false");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("FEEDS UNAVAILABLE");
  await expect(footer).toContainText("SOLVER CHECKED ON SOLVE");
  await expect(footer).not.toContainText(/SESSION|LATENCY|LIVE|RBAC|KAFKA/);
  await page.getByRole("button", { name: "Open SXU command search" }).click();
  await page.getByRole("combobox", { name: "Search SXU commands" }).fill("SXU HELP");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("guide-article")).toContainText("Quick start");
  await expect(page.getByText("Market feeds unavailable", { exact: true })).toBeVisible();
  await expect(footer).toContainText("LOCAL UAT · SXU");
  expect(requests).toEqual([]);
});

test("Browse guides retains the existing workspace-template workflow", async ({ page }) => {
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button", { name: "Browse guides", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Workspace templates" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "SXU command search" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Browse guides", exact: true })).toBeFocused();
});
