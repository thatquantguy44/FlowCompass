import { expect, test, type Page } from "@playwright/test";

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");

test.beforeEach(async ({ page }) => {
  await expect.poll(async () => {
    try {
      const response = await page.request.get(`http://127.0.0.1:${servicePort}/health`, { timeout: 2_000 });
      return response.ok() && (await response.json()).ready === true;
    } catch {
      return false;
    }
  }, { timeout: 60_000 }).toBe(true);
  await page.goto("/sources-uses#workspace");
});

async function loadCollateralBook(page: Page, variant: "base" | "stress") {
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Collateral haircut pressure" });
  if (variant === "stress") await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
  await gallery.getByRole("button", { name: variant === "base" ? "Load base into workspace" : "Load selected scenario into workspace" }).click();
  await expect(gallery).toHaveCount(0);
  return page.getByRole("region", { name: "Collateral availability" });
}

for (const variant of ["base", "stress"] as const) {
  test(`${variant} fictional collateral snapshot assesses a fresh verified repo draw`, async ({ page }) => {
    const panel = await loadCollateralBook(page, variant);
    const report = panel.getByTestId("sxu-collateral-report");
    const complete = panel.getByRole("button", { name: "Load fictional collateral snapshot", exact: true });
    await expect(complete).toBeVisible();
    await complete.click();
    await expect(panel.getByRole("textbox", { name: "Collateral snapshot JSON" })).toHaveValue(/sxu-collateral\/1/);
    await expect(report).toHaveCount(0);

    await panel.getByRole("button", { name: "Assess collateral" }).click();
    await expect(report).toContainText(variant === "base"
      ? "Selected draws supported by declared collateral"
      : "Selected draws exceed declared collateral support");
    await expect(report).toContainText("contains SIM");
    await expect(report).toContainText("origin unverified · no reservation made");
    await expect(report).toContainText("report amounts are interpreted as USD millions");
    const repoRow = report.getByRole("table", { name: "Collateral-backed funding sources" }).getByRole("row").filter({ hasText: "REPO" });
    await expect(repoRow.getByRole("cell")).toHaveText(variant === "base"
      ? ["REPO", "100", "120", "108", "0"]
      : ["REPO", "100", "90", "54", "46"]);

    await panel.getByRole("button", { name: "Load incomplete fictional collateral snapshot" }).click();
    await expect(report).toHaveCount(0);
    await panel.getByRole("button", { name: "Assess collateral" }).click();
    await expect(report).toContainText("Incomplete collateral evidence; support unavailable");
    await expect(report.getByRole("table", { name: "Collateral-backed funding sources" })).toHaveCount(0);
  });
}

test("mismatched collateral identities fail closed, and edited books lose the canned evidence", async ({ page }) => {
  const panel = await loadCollateralBook(page, "base");
  const complete = panel.getByRole("button", { name: "Load fictional collateral snapshot", exact: true });
  const editor = panel.getByRole("textbox", { name: "Collateral snapshot JSON" });
  const report = panel.getByTestId("sxu-collateral-report");
  await complete.click();
  const valid = JSON.parse(await editor.inputValue()) as Record<string, unknown>;
  for (const field of ["configuration_hash", "request_hash"]) {
    await editor.fill(JSON.stringify({ ...valid, [field]: "0".repeat(64) }));
    await panel.getByRole("button", { name: "Assess collateral" }).click();
    await expect(panel.getByRole("alert")).toContainText("does not match this solve");
    await expect(report).toHaveCount(0);
  }

  await page.getByRole("button", { name: "Fictional collateral-backed repo", exact: true }).click();
  const sourceEditor = page.getByRole("dialog", { name: "Edit source" });
  await sourceEditor.getByRole("spinbutton", { name: "Source haircut (%)" }).fill("11");
  await sourceEditor.getByRole("button", { name: "Save source" }).click();
  await expect(complete).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(report).toHaveCount(0);

  await page.getByRole("switch", { name: /SIM ON/ }).click();
  await expect(panel).toHaveCount(0);
});

test("phone collateral tables allow keyboard inspection of the far columns", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const panel = await loadCollateralBook(page, "stress");
  await panel.getByRole("button", { name: "Load fictional collateral snapshot", exact: true }).click();
  await panel.getByRole("button", { name: "Assess collateral" }).click();
  await expect(panel.getByTestId("sxu-collateral-report")).toContainText("Selected draws exceed declared collateral support");

  const sources = panel.getByRole("region", { name: "Scrollable collateral-backed sources" });
  await expect(sources).toBeVisible();
  expect(await sources.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
  await sources.focus();
  await expect(sources).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => sources.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);

  await panel.getByText("Reconciled lot values", { exact: true }).click();
  const lots = panel.getByRole("region", { name: "Scrollable collateral lot reconciliation" });
  await expect(lots).toBeVisible();
  expect(await lots.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
  await lots.focus();
  await expect(lots).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => lots.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
});
