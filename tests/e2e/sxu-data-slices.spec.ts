import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import costExpectations from "../../src/lib/sourcesUsesCostDemoExpectations.json" with { type: "json" };
import evidenceExpectations from "../../src/lib/sourcesUsesDemoEvidenceExpectations.json" with { type: "json" };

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
  }, { timeout: 60_000, message: "The local SXU service did not become ready" }).toBe(true);
  await page.goto("/sources-uses#workspace");
});

async function loadDemo(page: Page, title: string, variant: "base" | "stress" = "base") {
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await expect(gallery).toBeVisible();
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: title });
  if (variant === "stress") await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
  await gallery.getByRole("button", { name: variant === "base" ? "Load base into workspace" : "Load selected scenario into workspace" }).click();
  await expect(gallery).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("SIM");
}

for (const variant of ["base", "stress"] as const) {
test(`repo ${variant} maturity examples keep a non-roll what-if separate from verified funding claims`, async ({ page }) => {
  await loadDemo(page, "Repo refinancing", variant);
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
  const report = rollover.getByTestId("sxu-resilience-report");

  await evidence.getByRole("button", { name: "Load fictional repo evidence", exact: true }).click();
  const repo = rollover.getByRole("checkbox", { name: "Non-roll source REPO" });
  await expect(repo).toBeEnabled();
  await repo.check();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(report).toContainText("Non-roll what-if");
  await expect(report).toContainText("REPO");
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("Maturity or source evidence unqualified");
  await expect(report).toContainText("No allocation · infeasible");
  await expect(report).toContainText("hard funding gap 30");
  const complete = evidenceExpectations.repo.find(row => row.variant_id === variant && row.kind === "complete");
  expect(complete).toBeDefined();
  await expect(report).toContainText(complete!.resilience_hash);
  await expect(report.getByRole("table", { name: "Funding allocation changes" })).toHaveCount(0);

  await evidence.getByRole("button", { name: "Load incomplete fictional repo evidence" }).click();
  await expect(report).toHaveCount(0);
  await expect(repo).toBeDisabled();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(report).toContainText("Maturity or source evidence unqualified");
  const missing = evidenceExpectations.repo.find(row => row.variant_id === variant && row.kind === "missing");
  expect(missing).toBeDefined();
  await expect(report).toContainText(`unknown maturity capacity ${missing!.unknown_maturity_capacity}`);
  await expect(report).toContainText(missing!.resilience_hash);
  await expect(report).toContainText("Ladder only; no source was selected");

  await evidence.getByRole("button", { name: "Load mismatched fictional repo evidence" }).click();
  await expect(report).toHaveCount(0);
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(rollover.getByRole("alert")).toBeVisible();
  await expect(report).toHaveCount(0);
});
}

for (const variant of ["base", "stress"] as const) {
test(`maturity-cliff ${variant} exposes declared replacement capacity without a maturity claim`, async ({ page }) => {
  await loadDemo(page, "Repo/refinancing maturity cliff", variant);
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
  const report = rollover.getByTestId("sxu-resilience-report");

  await evidence.getByRole("button", { name: "Load fictional repo evidence", exact: true }).click();
  await expect(evidence).toContainText("seven-day replacement-facility maturity");
  await expect(rollover.getByRole("checkbox", { name: "Non-roll source REPO" })).toBeEnabled();
  await expect(rollover).toContainText("Fictional replacement facility (FACILITY) · 2026-12-04");
  await rollover.getByRole("checkbox", { name: "Non-roll source REPO" }).check();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();

  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("Maturity or source evidence unqualified");
  await expect(report.getByRole("table", { name: "Funding maturity ladder" })).toContainText("NEXT DAY");
  await expect(report.getByRole("table", { name: "Funding maturity ladder" })).toContainText("DAYS 2 7");
  await expect(report.getByRole("table", { name: "Source capacity and draw comparison" })).toContainText("Fictional replacement facility");
  if (variant === "base") {
    await expect(report).toContainText("No allocation · infeasible");
    await expect(report).toContainText("hard funding gap 20");
    await expect(report.getByRole("table", { name: "Funding allocation changes" })).toHaveCount(0);
  } else {
    await expect(report).toContainText("Verified scenario allocation");
    await expect(report).toContainText("Scenario coverage 120 / 120");
    await expect(report.getByRole("table", { name: "Funding allocation changes" })).toBeVisible();
    await expect(report.getByRole("table", { name: "Use coverage changes" })).toContainText("Fictional payroll obligation");
  }
});
}

test("liquidity-contingency companion analytics keep declared source loss separate from a forecast", async ({ page }) => {
  await loadDemo(page, "Liquidity contingency");
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
  const reverseStress = page.getByRole("region", { name: "Contingency funding and reverse stress" });

  await evidence.getByRole("button", { name: "Load fictional liquidity-contingency evidence" }).click();
  const supplierLine = rollover.getByRole("checkbox", { name: "Non-roll source SUPPLIER_LINE" });
  await expect(supplierLine).toBeEnabled();
  await rollover.getByRole("button", { name: "Select fictional 1-day supplier-line loss" }).click();
  await expect(supplierLine).toBeChecked();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  const resilience = rollover.getByTestId("sxu-resilience-report");
  await expect(resilience).toContainText("SUPPLIER_LINE");
  await expect(resilience).toContainText("Scenario coverage 170 / 180");
  await expect(resilience).toContainText("contains SIM");
  await expect(resilience).toContainText("Maturity or source evidence unqualified");

  await evidence.getByRole("button", { name: "Load incomplete liquidity-contingency evidence" }).click();
  await expect(resilience).toHaveCount(0);
  await expect(supplierLine).toBeDisabled();

  await evidence.getByRole("button", { name: "Load mismatched liquidity-contingency evidence" }).click();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(rollover.getByRole("alert")).toBeVisible();
  await expect(resilience).toHaveCount(0);

  await loadDemo(page, "Liquidity contingency");
  await reverseStress.getByRole("button", { name: "Load fictional liquidity-contingency grid" }).click();
  await expect(reverseStress.getByRole("textbox", { name: "Reverse stress JSON" })).toHaveValue(/OPERATING_CASH/);
  await expect(reverseStress.getByRole("textbox", { name: "Reverse stress JSON" })).toHaveValue(/BACKUP_FACILITY/);
  await reverseStress.getByRole("button", { name: "Run reverse stress" }).click();
  const stress = reverseStress.getByTestId("sxu-reverse-stress-report");
  await expect(stress).toContainText("TESTED FAILURE WITH TIMING UNKNOWN");
  await expect(stress).toContainText("severity 0.5");
  await expect(stress).toContainText("15");
  await expect(stress).toContainText("contains SIM");
});

test("counterparty-outage companion attributes a declared source removal without asserting a real event", async ({ page }) => {
  await loadDemo(page, "Counterparty outage");
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
  const report = rollover.getByTestId("sxu-resilience-report");

  await evidence.getByRole("button", { name: "Load fictional counterparty-outage evidence" }).click();
  const line = rollover.getByRole("checkbox", { name: "Non-roll source COUNTERPARTY_LINE" });
  await expect(line).toBeEnabled();
  await rollover.getByRole("button", { name: "Select fictional counterparty-line outage" }).click();
  await expect(line).toBeChecked();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(report).toContainText("COUNTERPARTY_LINE");
  await expect(report).toContainText("Scenario coverage 130 / 170");
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("Maturity or source evidence unqualified");
  await expect(report.getByRole("table", { name: "Use coverage changes" })).toContainText("Fictional settlement obligation");
  await expect(report.getByRole("table", { name: "Use coverage changes" })).toContainText("30");

  await evidence.getByRole("button", { name: "Load incomplete fictional counterparty-outage evidence" }).click();
  await expect(report).toHaveCount(0);
  await expect(line).toBeDisabled();

  await evidence.getByRole("button", { name: "Load mismatched fictional counterparty-outage evidence" }).click();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(rollover.getByRole("alert")).toBeVisible();
  await expect(report).toHaveCount(0);
});

for (const variant of ["base", "stress"] as const) {
test(`cost-of-resilience ${variant} keeps modeled cost and capacity trade-offs separate from terms or savings claims`, async ({ page }) => {
  await loadDemo(page, "Cost of resilience", variant);
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
  const report = rollover.getByTestId("sxu-resilience-report");

  await evidence.getByRole("button", { name: "Load fictional cost-of-resilience evidence" }).click();
  const shortTermLine = rollover.getByRole("checkbox", { name: "Non-roll source SHORT_TERM_LINE" });
  await expect(shortTermLine).toBeEnabled();
  await rollover.getByRole("button", { name: "Select fictional 1-day short-term-line loss" }).click();
  await expect(shortTermLine).toBeChecked();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();

  await expect(report).toContainText("SHORT_TERM_LINE");
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("Maturity or source evidence unqualified");
  await expect(report.getByRole("table", { name: "Source capacity and draw comparison" })).toContainText("Fictional 30-day term facility");
  if (variant === "base") {
    await expect(report).toContainText("No allocation · infeasible");
    await expect(report).toContainText("hard funding gap 100");
    await expect(report.getByRole("table", { name: "Funding allocation changes" })).toHaveCount(0);
  } else {
    await expect(report).toContainText("Verified scenario allocation");
    await expect(report).toContainText("Scenario coverage 120 / 120");
    await expect(report).toContainText("Annual source funding-cost change: 0.75");
    await expect(report.getByRole("table", { name: "Funding allocation changes" })).toBeVisible();
    await expect(report.getByRole("table", { name: "Use coverage changes" })).toContainText("Fictional payroll");
  }

  await evidence.getByRole("button", { name: "Load incomplete fictional cost-of-resilience evidence" }).click();
  await expect(report).toHaveCount(0);
  await expect(shortTermLine).toBeDisabled();

  await evidence.getByRole("button", { name: "Load mismatched fictional cost-of-resilience evidence" }).click();
  await rollover.getByRole("button", { name: "Analyze funding resilience" }).click();
  await expect(rollover.getByRole("alert")).toBeVisible();
  await expect(report).toHaveCount(0);
});
}

test("funding-cost demo shows modeled net only with a declared movement fee", async ({ page }) => {
  await loadDemo(page, "Funding-cost review");
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const report = evidence.getByTestId("sxu-evidence-report");

  await evidence.getByRole("button", { name: "Load fictional cost evidence and current plan" }).click();
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(report).toContainText("Current-plan comparison: COMPARABLE");
  await expect(report).toContainText("Baseline annual cost 0.88 · proposed annual cost 0.44 USD");
  await expect(report).toContainText(/Modeled savings over horizon 0\.036164.*movement cost 0\.008.*net modeled savings 0\.028164/);
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText(costExpectations.entries.find(row => row.movement_fee === "declared")!.analysis_hash);

  await evidence.getByRole("button", { name: "Load fictional cost evidence without movement fee" }).click();
  await expect(report).toHaveCount(0);
  await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
  await expect(report).toContainText("Current-plan comparison: COMPARABLE");
  await expect(report).toContainText(/Modeled savings over horizon 0\.036164.*gross movements 80.*movement cost Unavailable.*net modeled savings Unavailable/);
  await expect(report).toContainText(costExpectations.entries.find(row => row.movement_fee === "missing")!.analysis_hash);

  await page.getByRole("button", { name: "Fictional repo", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit source" });
  await editor.getByRole("spinbutton", { name: "Source cost (bps)" }).fill("27");
  await editor.getByRole("button", { name: "Save source" }).click();
  await expect(report).toHaveCount(0);
  await expect(evidence.getByRole("button", { name: "Load fictional cost evidence and current plan" })).toHaveCount(0);
});

for (const variant of ["base", "stress"] as const) {
test(`margin ${variant} timing separates an optimal amount allocation from a late payment`, async ({ page }) => {
  await loadDemo(page, "Margin-call coverage", variant);
  const timing = page.getByRole("region", { name: "Intraday funding timeline" });
  const report = timing.getByTestId("sxu-intraday-report");

  await timing.getByRole("button", { name: "Load fictional margin timing", exact: true }).click();
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(report).toContainText("Timing shortfall in supplied allocation");
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("origin unverified");
  const complete = evidenceExpectations.margin.find(row => row.variant_id === variant && row.kind === "complete");
  expect(complete).toBeDefined();
  await expect(report).toContainText(`maximum uncovered ${complete!.maximum_deficit}`);
  await expect(report).toContainText(complete!.timing_hash);
  await expect(report.getByRole("table", { name: "Intraday funding events" })).toBeVisible();

  await timing.getByRole("button", { name: "Load incomplete fictional margin timing" }).click();
  await expect(report).toHaveCount(0);
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(report).toContainText("Timing evidence incomplete; coverage unavailable");
  const missing = evidenceExpectations.margin.find(row => row.variant_id === variant && row.kind === "missing");
  expect(missing).toBeDefined();
  await expect(report).toContainText(missing!.timing_hash);
  await expect(report.getByRole("table", { name: "Intraday funding events" })).toHaveCount(0);

  await timing.getByRole("button", { name: "Load mismatched fictional margin timing" }).click();
  await expect(report).toHaveCount(0);
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(timing.getByRole("alert")).toBeVisible();
  await expect(report).toHaveCount(0);
});
}

for (const variant of ["base", "stress"] as const) {
test(`payment-day ${variant} timing preserves hard/soft triage and withholds incomplete evidence`, async ({ page }) => {
  await loadDemo(page, "Payment-day triage", variant);
  const timing = page.getByRole("region", { name: "Intraday funding timeline" });
  const report = timing.getByTestId("sxu-intraday-report");

  await timing.getByRole("button", { name: "Load fictional payment-day triage timing", exact: true }).click();
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(report).toContainText("Timing shortfall in supplied allocation");
  await expect(report).toContainText("contains SIM");
  await expect(report).toContainText("origin unverified");
  const complete = evidenceExpectations.payment_day.find(row => row.variant_id === variant && row.kind === "complete");
  expect(complete).toBeDefined();
  await expect(report).toContainText(`maximum uncovered ${complete!.maximum_deficit}`);
  await expect(report).toContainText(complete!.timing_hash);
  await expect(report.getByRole("table", { name: "Intraday funding events" })).toBeVisible();

  await timing.getByRole("button", { name: "Load incomplete fictional payment-day triage timing" }).click();
  await expect(report).toHaveCount(0);
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(report).toContainText("Timing evidence incomplete; coverage unavailable");
  const missing = evidenceExpectations.payment_day.find(row => row.variant_id === variant && row.kind === "missing");
  expect(missing).toBeDefined();
  await expect(report).toContainText(missing!.timing_hash);
  await expect(report.getByRole("table", { name: "Intraday funding events" })).toHaveCount(0);

  await timing.getByRole("button", { name: "Load mismatched fictional payment-day triage timing" }).click();
  await expect(report).toHaveCount(0);
  await timing.getByRole("button", { name: "Analyze intraday timing" }).click();
  await expect(timing.getByRole("alert")).toBeVisible();
  await expect(report).toHaveCount(0);
});
}

test("offline preflight blocks an ambiguous file and loads only a reviewed mapped copy", async ({ page }) => {
  let solves = 0;
  page.on("request", request => { if (request.url().includes("/api/sources-uses/solve")) solves++; });
  await page.getByRole("button", { name: "Preflight source file" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Offline source preflight" });
  await expect(dialog).toBeVisible();
  const upload = dialog.getByLabel("Source mapping JSON");
  const load = dialog.getByRole("button", { name: "Load checked book and evidence" });

  await upload.setInputFiles("contracts/sources_uses/fixtures/source-map-v1-invalid.json");
  await expect(dialog.getByRole("alert")).toContainText("BLOCKED");
  await expect(dialog.getByRole("region", { name: "Preflight findings" })).toContainText("eligibility[src-cash,use-margin]");
  await expect(load).toBeDisabled();
  await expect(dialog.getByRole("region", { name: "Normalized book preview" })).toContainText("Book preview unavailable");

  const unbound = JSON.parse(await readFile(resolve("contracts/sources_uses/fixtures/source-map-v1-valid.json"), "utf8")) as Record<string, unknown>;
  unbound.baseline = {
    configuration_hash: "0".repeat(64), as_of: unbound.as_of, currency: "USD", amount_unit: "USD",
    flows: [{ source_id: "src-cash", use_id: "use-margin", nominal_native: 90 }], movement_cost_bps: 1,
  };
  await upload.setInputFiles({ name: "unbound-baseline.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(unbound)) });
  await expect(dialog.getByRole("alert")).toContainText("BLOCKED");
  await expect(dialog.getByRole("region", { name: "Preflight findings" })).toContainText("baseline.configuration_hash");
  await expect(load).toBeDisabled();

  await upload.setInputFiles("contracts/sources_uses/fixtures/source-map-v1-valid.json");
  await expect(dialog.getByRole("status")).toContainText("READY");
  const preview = dialog.getByRole("region", { name: "Normalized book preview" });
  await expect(preview).toContainText("Contains SIM records");
  await expect(preview).toContainText("Source system");
  await expect(preview).toContainText("USD / USD · native units, with no scale or FX conversion");
  await expect(preview.getByText("No; source identity and evidence remain supplied claims")).toBeVisible();
  await expect(preview.getByText(/fictional-book-001 \(supplied claim/)).toBeVisible();
  await expect(preview).toContainText("Configuration hash");
  await expect(dialog.getByRole("region", { name: "Mapped evidence preview" })).toContainText("supplied claim");
  await expect(load).toBeEnabled();
  expect(solves, "Preflight should not run a funding solve").toBe(0);

  const downloadPromise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download preflight receipt JSON" }).click();
  const receiptPath = await (await downloadPromise).path();
  expect(receiptPath).toBeTruthy();
  const receipt = JSON.parse(await readFile(receiptPath!, "utf8")) as {
    status: string; origin_authenticated: boolean;
    lineage: { sourceBookId: string; configurationHash: string };
    normalized_context: { configuration_hash: string };
  };
  expect(receipt.status).toBe("READY");
  expect(receipt.origin_authenticated).toBe(false);
  expect(receipt.lineage.sourceBookId).toBe("fictional-book-001");
  expect(receipt.normalized_context.configuration_hash).toBe(receipt.lineage.configurationHash);

  await load.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toContainText("Fictional funding book");
  await expect(page.getByText(/Offline source lineage \(supplied, origin unverified\)/)).toContainText("source book fictional-book-001");
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  await expect(evidence.getByRole("textbox", { name: "Evidence and current-plan JSON" })).toHaveValue(/sxu-context\/1/);
  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  await expect(solver.getByTestId("sxu-workspace-result")).toHaveCount(0);
  expect(solves, "Loading a checked book should still require an explicit solve").toBe(0);
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Coverage 140 / 140");
  expect(solves, "The checked book should solve through the real local service").toBe(1);

  await page.getByRole("button", { name: "Fictional cash", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit source" });
  await editor.getByRole("spinbutton", { name: "Source cost (bps)" }).fill("26");
  await editor.getByRole("button", { name: "Save source" }).click();
  await expect(evidence.getByRole("textbox", { name: "Evidence and current-plan JSON" })).toHaveCount(0);
  await expect(page.getByText(/Offline source lineage \(supplied, origin unverified\)/)).toContainText("This browser book has changed since preflight");
});

test("SIM-off preflight may inspect a fictional file but cannot load it", async ({ page }) => {
  await page.getByRole("switch", { name: /SIM ON/ }).click();
  await page.getByRole("button", { name: "Preflight source file" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Offline source preflight" });
  await dialog.getByLabel("Source mapping JSON").setInputFiles("contracts/sources_uses/fixtures/source-map-v1-valid.json");
  await expect(dialog.getByRole("status")).toContainText("READY");
  await expect(dialog.getByRole("alert")).toContainText("Turn SIM on before loading");
  await expect(dialog.getByRole("button", { name: "Load checked book and evidence" })).toBeDisabled();
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toHaveCount(0);
});

test("SIM-off hides a user-input book when its checked evidence contains SIM", async ({ page }) => {
  const packet = JSON.parse(await readFile(resolve("contracts/sources_uses/fixtures/source-map-v1-valid.json"), "utf8")) as {
    sources: Array<{ provenance: string }>;
    uses: Array<{ provenance: string }>;
    eligibility: Array<{ provenance: string }>;
  };
  for (const row of [...packet.sources, ...packet.uses, ...packet.eligibility]) row.provenance = "user_input";
  await page.getByRole("button", { name: "Preflight source file" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Offline source preflight" });
  await dialog.getByLabel("Source mapping JSON").setInputFiles({
    name: "mixed-provenance.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(packet)),
  });
  await expect(dialog.getByRole("status")).toContainText("READY");
  await expect(dialog.getByRole("region", { name: "Normalized book preview" })).toContainText("Contains SIM records");
  await dialog.getByRole("button", { name: "Load checked book and evidence" }).click();
  await expect(dialog).toHaveCount(0);
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  await expect(evidence.getByRole("textbox", { name: "Evidence and current-plan JSON" })).toHaveValue(/sxu-context\/1/);

  await page.getByRole("switch", { name: /SIM ON/ }).click();
  await expect(page.getByText("No user configurations visible")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toHaveCount(0);
  await expect(evidence).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("switch", { name: /SIM OFF/ })).toBeVisible();
  await expect(page.getByText("No user configurations visible")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Choose configuration" })).toHaveCount(0);
});

test("phone preflight keeps its evidence table keyboard reachable and restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const opener = page.getByRole("button", { name: "Preflight source file" }).first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Offline source preflight" });
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);

  await dialog.getByLabel("Source mapping JSON").setInputFiles("contracts/sources_uses/fixtures/source-map-v1-valid.json");
  await expect(dialog.getByRole("status")).toContainText("READY");
  const table = dialog.getByRole("region", { name: "Scrollable mapped evidence" });
  const dimensions = await table.evaluate(element => ({ width: element.clientWidth, content: element.scrollWidth }));
  expect(dimensions.content).toBeGreaterThan(dimensions.width);
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});
