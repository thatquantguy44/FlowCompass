import { expect, test, type Page } from "@playwright/test";

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");
const healthURL = `http://127.0.0.1:${servicePort}/health`;

async function loadFictionalBook(page: Page) {
  await page.goto("/sources-uses#workspace");
  await expect(page.getByRole("switch", { name: /SIM ON/ })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Load synthetic sample" }).click();
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM · Funding review example");
}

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

test.beforeEach(async ({ page }) => {
  await waitForLocalService(page);
  await loadFictionalBook(page);
});

test("solves a fictional SIM book through the browser and withholds an infeasible edit", async ({ page }) => {
  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  await solver.getByRole("button", { name: "Solve funding book" }).click();

  const result = solver.getByTestId("sxu-workspace-result");
  await expect(result).toContainText("SIM · USD · Verified LP allocation");
  await expect(result).toContainText("Coverage 90 / 90");
  await expect(result).toContainText(/Configuration: [a-f0-9]{64} · request: [a-f0-9]{64}/);
  const flowRows = solver.getByRole("table", { name: "Verified funding flows" }).locator("tbody tr");
  await expect(flowRows).toHaveCount(1);
  await expect(flowRows.first()).toContainText("Fictional low-cost funding");
  await expect(flowRows.first()).toContainText("Fictional obligation");
  await expect(flowRows.first().locator("td").nth(2)).toHaveText("90");
  await expect(flowRows.first().locator("td").nth(3)).toHaveText("90");

  await page.getByRole("tablist", { name: "Configuration sections" }).getByRole("tab", { name: /Uses/ }).click();
  await page.getByRole("button", { name: "Fictional obligation", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit use" });
  await editor.getByRole("spinbutton", { name: "Required amount" }).fill("300");
  await editor.getByRole("button", { name: "Save use" }).click();
  await expect(result).toHaveCount(0);

  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(result).toContainText("No allocation · infeasible");
  await expect(solver.getByRole("table", { name: "Verified funding flows" })).toHaveCount(0);
});

test("removes an allocation when an edit makes eligibility invalid", async ({ page }) => {
  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");

  await page.getByRole("button", { name: "Fictional low-cost funding", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit source" });
  await editor.getByRole("textbox", { name: "Currency" }).fill("EUR");
  await editor.getByRole("button", { name: "Save source" }).click();

  await expect(solver.getByTestId("sxu-workspace-result")).toHaveCount(0);
  await expect(page.getByText("Currency mismatch cannot be allowed.")).toBeVisible();
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByRole("alert")).toContainText("Currency mismatch cannot be allowed.");
  await expect(solver.getByRole("table", { name: "Verified funding flows" })).toHaveCount(0);
});

test("removes a previous allocation when the service becomes unavailable", async ({ page }) => {
  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");

  await page.route("**/api/sources-uses/solve", route => route.fulfill({ status: 503, body: "Service unavailable" }));
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toHaveCount(0);
  await expect(solver.getByRole("alert")).toContainText("No substitute allocation is displayed.");
  await expect(solver.getByRole("table", { name: "Verified funding flows" })).toHaveCount(0);
});
