import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import dailyExpectations from "../../src/lib/sourcesUsesDailyFundingExpectations.json" with { type: "json" };

const servicePort = process.env.SXU_E2E_SERVICE_PORT;
if (!servicePort) throw new Error("The Playwright configuration did not select a local SXU service port.");

test.beforeEach(async ({ page }) => {
  await expect.poll(async () => {
    try {
      const response = await page.request.get(`http://127.0.0.1:${servicePort}/health`, { timeout: 2_000 });
      return response.ok() && (await response.json()).ready === true;
    } catch { return false; }
  }, { timeout: 60_000 }).toBe(true);
  await page.goto("/sources-uses#workspace");
});

async function loadDaily(page: Page, variant: "base" | "stress") {
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Daily funding allocation" });
  if (variant === "stress") await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
  await gallery.getByRole("button", { name: variant === "base" ? "Load base into workspace" : "Load selected scenario into workspace" }).click();
  await expect(gallery).toHaveCount(0);
  return page.getByRole("region", { name: "Source evidence and current plan" });
}

async function exportedBundle(page: Page, evidence: ReturnType<Page["getByRole"]>) {
  const downloadPromise = page.waitForEvent("download");
  await evidence.getByRole("button", { name: "Export replay case bundle" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  return { name: download.suggestedFilename(), buffer: await readFile(path!) };
}

for (const variant of ["base", "stress"] as const) {
  test(`daily ${variant} dated evidence exposes incomplete and mismatched claims`, async ({ page }) => {
    const evidence = await loadDaily(page, variant);
    const report = evidence.getByTestId("sxu-evidence-report");
    const complete = dailyExpectations.entries.find(row => row.variant_id === variant && row.kind === "complete")!;
    const partial = dailyExpectations.entries.find(row => row.variant_id === variant && row.kind === "partial")!;

    await evidence.getByRole("button", { name: "Load fictional daily funding evidence", exact: true }).click();
    await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
    await expect(report).toContainText(complete.analysis_hash);
    await expect(report).toContainText("contains SIM");
    await expect(report).toContainText("Current-plan comparison: NO BASELINE");
    await expect(report.getByRole("table", { name: "Source evidence timestamps" })).toContainText("SIM");

    await evidence.getByRole("button", { name: "Load incomplete fictional daily funding evidence" }).click();
    await expect(report).toHaveCount(0);
    await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
    await expect(report).toContainText(partial.analysis_hash);
    await expect(report.getByRole("table", { name: "Source evidence timestamps" })).toContainText("MISSING");
    await expect(report).toContainText("No baseline savings are claimed");

    await evidence.getByRole("button", { name: "Load mismatched fictional daily funding evidence" }).click();
    await expect(report).toHaveCount(0);
    await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
    await expect(evidence.getByRole("alert")).toContainText("different configuration");
    await expect(report).toHaveCount(0);

    await page.getByRole("button", { name: "Fictional cash", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "Edit source" });
    await editor.getByRole("spinbutton", { name: "Source cost (bps)" }).fill("27");
    await editor.getByRole("button", { name: "Save source" }).click();
    await expect(evidence.getByRole("button", { name: "Load fictional daily funding evidence", exact: true })).toHaveCount(0);
  });
}

test("pinned gallery case replays historical inputs and needs a fresh analysis", async ({ page }) => {
  const evidence = await loadDaily(page, "base");
  await evidence.getByRole("button", { name: "Load fictional daily funding evidence", exact: true }).click();
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  const expected = dailyExpectations.entries.find(row => row.variant_id === "base" && row.kind === "complete")!;
  await expect(evidence.getByTestId("sxu-evidence-report")).toContainText(expected.analysis_hash);
  const download = await exportedBundle(page, evidence);
  const bundle = JSON.parse(download.buffer.toString("utf8")) as {
    bundle_version: string; origin_authenticated: boolean;
    source: { kind: string; demo: { pack_id: string; variant_id: string } };
    units: { currency: string; amount_unit: string; conversion_applied: boolean };
    identities: { analysis_hash: string };
  };
  expect(bundle.bundle_version).toBe("sxu-case-bundle/1");
  expect(bundle.origin_authenticated).toBe(false);
  expect(bundle.source).toMatchObject({ kind: "pinned_gallery_book", demo: { pack_id: "daily-funding", variant_id: "base" } });
  expect(bundle.units).toEqual({ currency: "USD", amount_unit: "USD millions", basis: "fictional_gallery_display", conversion_applied: false });
  expect(bundle.identities.analysis_hash).toBe(expected.analysis_hash);

  let analysisCalls = 0;
  page.on("request", request => { if (request.url().includes("/api/sources-uses/analyze")) analysisCalls++; });
  await page.getByRole("button", { name: "Replay case bundle" }).first().click();
  const replay = page.getByRole("dialog", { name: "Replay case bundle" });
  await replay.getByLabel("Case bundle JSON").setInputFiles({ name: download.name, mimeType: "application/json", buffer: download.buffer });
  await expect(replay.getByRole("status")).toContainText("CHECKED");
  await expect(replay).toContainText(expected.analysis_hash);
  await expect(replay).toContainText("USD / USD millions");
  expect(analysisCalls, "Preview must not call the service").toBe(0);
  await replay.getByRole("button", { name: "Load checked inputs for fresh analysis" }).click();
  await expect(replay).toHaveCount(0);
  await expect(evidence.getByRole("textbox", { name: "Evidence and current-plan JSON" })).toHaveValue(/sxu-context\/1/);
  await expect(evidence.getByTestId("sxu-evidence-report")).toHaveCount(0);
  expect(analysisCalls, "Loading must not call the service").toBe(0);
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(evidence.getByTestId("sxu-evidence-report")).toContainText(expected.analysis_hash);
  expect(analysisCalls).toBe(1);

  const tampered = JSON.parse(download.buffer.toString("utf8")) as { units: { amount_unit: string } };
  tampered.units.amount_unit = "USD";
  await page.getByRole("button", { name: "Replay case bundle" }).first().click();
  const blocked = page.getByRole("dialog", { name: "Replay case bundle" });
  await blocked.getByLabel("Case bundle JSON").setInputFiles({ name: "tampered.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(tampered)) });
  await expect(blocked.getByRole("alert")).toContainText("BLOCKED");
  await expect(blocked.getByRole("button", { name: "Load checked inputs for fresh analysis" })).toHaveCount(0);
  await blocked.getByRole("button", { name: "Close replay case bundle" }).click();

  await page.getByRole("switch", { name: /SIM ON/ }).click();
  await page.getByRole("button", { name: "Replay case bundle" }).first().click();
  const simOff = page.getByRole("dialog", { name: "Replay case bundle" });
  await simOff.getByLabel("Case bundle JSON").setInputFiles({ name: download.name, mimeType: "application/json", buffer: download.buffer });
  await expect(simOff.getByRole("status")).toContainText("CHECKED");
  await expect(simOff.getByRole("alert")).toContainText("Turn SIM on before loading");
  await expect(simOff.getByRole("button", { name: "Load checked inputs for fresh analysis" })).toBeDisabled();
});

test("source-map replay retains native units and packet binding", async ({ page }) => {
  await page.getByRole("button", { name: "Preflight source file" }).first().click();
  const preflight = page.getByRole("dialog", { name: "Offline source preflight" });
  await preflight.getByLabel("Source mapping JSON").setInputFiles("contracts/sources_uses/fixtures/source-map-v1-valid.json");
  await expect(preflight.getByRole("status")).toContainText("READY");
  await preflight.getByRole("button", { name: "Load checked book and evidence" }).click();
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(evidence.getByTestId("sxu-evidence-report")).toBeVisible();
  const download = await exportedBundle(page, evidence);
  const bundle = JSON.parse(download.buffer.toString("utf8")) as {
    source: { kind: string; source_map_packet: string; lineage: { sourceBookId: string } };
    units: { currency: string; amount_unit: string; basis: string };
    identities: { analysis_hash: string };
  };
  expect(bundle.source.kind).toBe("source_map");
  expect(JSON.parse(bundle.source.source_map_packet).schema_version).toBe("sxu-source-map/1");
  expect(bundle.source.lineage.sourceBookId).toBe("fictional-book-001");
  expect(bundle.units).toMatchObject({ currency: "USD", amount_unit: "USD", basis: "native_currency" });

  await page.getByRole("button", { name: "Replay case bundle" }).first().click();
  const replay = page.getByRole("dialog", { name: "Replay case bundle" });
  await replay.getByLabel("Case bundle JSON").setInputFiles({ name: download.name, mimeType: "application/json", buffer: download.buffer });
  await expect(replay.getByRole("status")).toContainText("CHECKED");
  await expect(replay).toContainText("USD / USD · no conversion applied");
  await expect(replay).toContainText("fictional-book-001");
  await replay.getByRole("button", { name: "Load checked inputs for fresh analysis" }).click();
  await expect(page.getByText(/Offline source lineage \(supplied, origin unverified\)/)).toContainText("source book fictional-book-001");
  const loaded = page.getByRole("region", { name: "Source evidence and current plan" });
  await expect(loaded.getByTestId("sxu-evidence-report")).toHaveCount(0);
  await loaded.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(loaded.getByTestId("sxu-evidence-report")).toContainText(bundle.identities.analysis_hash);
});

test("phone replay preview stays readable and restores keyboard focus", async ({ page }) => {
  const evidence = await loadDaily(page, "base");
  await evidence.getByRole("button", { name: "Load fictional daily funding evidence", exact: true }).click();
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(evidence.getByTestId("sxu-evidence-report")).toBeVisible();
  const download = await exportedBundle(page, evidence);
  await page.setViewportSize({ width: 320, height: 568 });

  const opener = page.getByRole("button", { name: "Replay case bundle" }).first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Replay case bundle" });
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);

  await dialog.getByLabel("Case bundle JSON").setInputFiles({ name: download.name, mimeType: "application/json", buffer: download.buffer });
  const status = dialog.getByRole("status");
  await expect(status).toContainText("CHECKED");
  await status.scrollIntoViewIfNeeded();
  const preview = dialog.getByRole("region", { name: "Checked case bundle" });
  const dimensions = await preview.locator("dl").evaluate(element => ({ width: element.clientWidth, content: element.scrollWidth }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.width + 1);
  const resultBounds = await status.boundingBox();
  const headingBounds = await dialog.getByRole("heading", { name: "Replay case bundle" }).boundingBox();
  expect(resultBounds).not.toBeNull();
  expect(headingBounds).not.toBeNull();
  expect(resultBounds!.y).toBeGreaterThanOrEqual(headingBounds!.y + headingBounds!.height);
  await page.screenshot({ path: ".data/replay-phone-final.png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});
