/** Recreate the documentation pilot against the real, unchanged local service. */
import { test, expect, type Locator } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import pinned from "../../src/lib/sourcesUsesDemoExpectations.json" with { type: "json" };
import dated from "../../src/lib/sourcesUsesDailyFundingExpectations.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "../..");
const destination = path.join(root, "docs/demo-runbooks/daily-funding");
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const save = async (file: string, value: unknown) => {
  await mkdir(path.dirname(path.join(destination, file)), { recursive: true });
  await writeFile(path.join(destination, file), JSON.stringify(value, null, 2) + "\n");
};

test("collect and capture the daily-funding pilot through the real service", async ({ page, browser }) => {
  const baseline = JSON.parse(await readFile(path.join(import.meta.dirname, "pilot-baseline.json"), "utf8"));
  expect(execFileSync("git", ["diff", baseline.application_revision, "--", "src", "services", "contracts", "package.json", "package-lock.json"], { cwd: root, encoding: "utf8" })).toBe("");
  for (const file of baseline.source_files) {
    expect(digest(await readFile(path.join(root, file.path))), file.path).toBe(file.sha256);
  }
  await expect.poll(async () => {
    try {
      const r = await page.request.get(`http://127.0.0.1:${process.env.SXU_E2E_SERVICE_PORT}/health`);
      return r.ok() && (await r.json()).ready;
    } catch { return false; }
  }, { timeout: 60_000 }).toBe(true);

  const runStarted = new Date().toISOString();
  const consoleWarnings: string[] = [], consoleErrors: string[] = [];
  page.on("console", message => {
    if (message.type() === "warning") consoleWarnings.push(message.text());
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", error => consoleErrors.push(error.message));
  await page.goto("/sources-uses#workspace");

  // Use the shipped builders; save explicit inputs and raw responses, not tokens/headers.
  for (const variant of ["base", "stress", "failure"] as const) {
    // Load helpers in their actual Vite/browser environment, including JSON schemas.
    const { configuration, request, contexts } = await page.evaluate(async ({ variant, asOf }) => {
      const [packs, client, evidence] = await Promise.all([
        "/src/lib/sourcesUsesDemoPacks.ts", "/src/lib/sourcesUsesClient.ts", "/src/lib/sourcesUsesDailyFundingEvidence.ts",
      ].map(module => import(module)));
      const configuration = packs.createDemoConfiguration("daily-funding", variant, `runbook-daily-${variant}`);
      configuration.updatedAt = asOf;
      const request = await client.workspaceRequest(configuration, true);
      const contexts: Record<string, unknown> = {};
      if (variant !== "failure") for (const kind of ["complete", "partial", "mismatched"]) {
        contexts[kind] = await evidence.createDailyFundingDemoContext(configuration, kind);
      }
      return { configuration, request, contexts };
    }, { variant, asOf: dated.as_of });
    const response = await page.request.post("/api/sources-uses/solve", { data: request });
    expect(response.ok()).toBe(true);
    const raw = await response.json();
    const result = await page.evaluate(async ({ request, raw }) => {
      const module = "/src/lib/sourcesUsesSolver.ts";
      return (await import(module)).verifySolveResponse(request, raw);
    }, { request, raw });
    const pin = pinned.entries.find(row => row.pack_id === "daily-funding" && row.variant_id === variant)!;
    expect(result.configuration_hash).toBe(pin.configuration_hash);
    expect(result.request_hash).toBe(pin.request_hash);
    expect(result.status).toBe(pin.status);
    expect(result.verified).toBe(pin.verified);
    if (pin.coverage !== null) {
      expect(result.totals!.coverage).toBeCloseTo(pin.coverage, 8);
      expect(result.totals!.funding_cost_annual).toBeCloseTo(pin.funding_cost_annual!, 8);
    } else expect(result.totals).toBeNull();
    const analyses: Record<string, unknown> = {};
    if (variant !== "failure") for (const kind of ["complete", "partial", "mismatched"] as const) {
      const context = contexts[kind];
      if (kind === "mismatched") {
        const message = await page.evaluate(async ({ request, context }) => {
          const module = "/src/lib/sourcesUsesAnalysis.ts";
          try { (await import(module)).assertAnalysisContext(request, context); }
          catch (error) { return (error as Error).message; }
          return null;
        }, { request, context });
        expect(message).toBe("Evidence belongs to a different configuration.");
        analyses[kind] = { status: "rejected_before_request", message: "Evidence belongs to a different configuration.", analysis_result: null };
      } else {
        const payload = { api_schema_version: "sxu-analysis/1" as const, solve_request: request, context };
        const reply = await page.request.post("/api/sources-uses/analyze", { data: payload });
        expect(reply.ok()).toBe(true);
        const checked = await page.evaluate(async ({ payload, raw }) => {
          const module = "/src/lib/sourcesUsesAnalysis.ts";
          return (await import(module)).verifyAnalysisResponse(payload, raw);
        }, { payload, raw: await reply.json() });
        expect(checked.analysis.analysis_hash).toBe(dated.entries.find(e => e.variant_id === variant && e.kind === kind)!.analysis_hash);
        analyses[kind] = checked;
      }
    }
    await save(`inputs/${variant}.json`, { variant, unit: baseline.unit, configuration, solve_request: request, contexts });
    await save(`evidence/results/${variant}.json`, { variant, solve: raw, independently_checked_by_browser_verifier: true, analyses });
  }

  const screenshots: object[] = [];
  async function capture(id: string, locator: Locator, state: string, cases: string[]) {
    await mkdir(path.join(destination, "assets"), { recursive: true });
    await locator.screenshot({ path: path.join(destination, `assets/${id}.png`), animations: "disabled" });
    screenshots.push({ id, path: `assets/${id}.png`, state, cases, captured_at: new Date().toISOString(),
      route: "/sources-uses#workspace", viewport: page.viewportSize(), locator: locator.toString(),
      sha256: digest(await readFile(path.join(destination, `assets/${id}.png`))) });
  }
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption("daily-funding");
  await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
  await capture("01-inputs", gallery.getByRole("region", { name: "Actual demo input changes" }), "Stress selected; complete declared input-change table before solve", ["base", "stress"]);
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-base-result")).toContainText("Verified LP allocation");
  await expect(gallery.getByTestId("demo-variant-result")).toContainText("Verified LP allocation");
  await expect(gallery.getByTestId("demo-comparison")).toContainText("0.475");
  await capture("02-comparison", gallery.getByTestId("demo-comparison"), "Fresh verified base/stress comparison", ["base", "stress"]);
  await gallery.getByRole("radio", { name: /Failure scenario/ }).check();
  await expect(gallery.getByTestId("demo-comparison")).toHaveCount(0);
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-variant-result")).toContainText("Hard funding gap 40 USD millions");
  await capture("03-hard-gap", gallery.getByTestId("demo-variant-result"), "Infeasible; no valid allocation", ["failure"]);
  await expect(gallery.getByTestId("demo-comparison")).toContainText(/withheld|unavailable|not comparable/i);

  // Exercise the same base book through the documented workspace controls.
  await gallery.getByRole("button", { name: "Load base into workspace" }).click();
  await expect(gallery).toHaveCount(0);
  const solver = page.getByRole("region", { name: "Workspace funding solver" });
  await solver.getByRole("button", { name: "Solve funding book" }).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");
  await capture("04-allocation", solver.getByTestId("sxu-workspace-result"), "Fresh base allocation; generic workspace USD labels retain the gallery's USD-million scale", ["base"]);
  for (const variant of ["base", "stress"] as const) {
  if (variant === "stress") {
    await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
    await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption("daily-funding");
    await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
    await gallery.getByRole("button", { name: "Load selected scenario into workspace" }).click();
    await expect(gallery).toHaveCount(0);
  }
  const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
  const report = evidence.getByTestId("sxu-evidence-report");
  for (const kind of ["complete", "partial", "mismatched"] as const) {
    const button = kind === "complete" ? "Load fictional daily funding evidence" : kind === "partial" ? "Load incomplete fictional daily funding evidence" : "Load mismatched fictional daily funding evidence";
    await evidence.getByRole("button", { name: button, exact: true }).click();
    await expect(report).toHaveCount(0);
    await evidence.getByRole("button", { name: "Analyze evidence and current plan" }).click();
    if (kind === "mismatched") {
      await expect(evidence.getByRole("alert")).toContainText("different configuration");
      await expect(report).toHaveCount(0);
      await capture(variant === "base" ? "07-mismatched" : "10-stress-mismatched", evidence.getByRole("alert"), "Wrong-book context rejected; previous report cleared", [`${variant}:mismatched`]);
    } else {
      const pin = dated.entries.find(row => row.variant_id === variant && row.kind === kind)!;
      await expect(report).toContainText(pin.analysis_hash);
      await expect(report).toContainText("Current-plan comparison: NO BASELINE");
      const id = variant === "base" ? (kind === "complete" ? "05-complete-evidence" : "06-partial-evidence") : (kind === "complete" ? "08-stress-complete" : "09-stress-partial");
      await capture(id, report, `${kind} context; SIM remains unqualified`, [`${variant}:${kind}`]);
    }
  }
  }
  expect(consoleErrors).toEqual([]);
  const localPython = path.join(root, ".data/venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const python = process.env.SXU_PYTHON || (existsSync(localPython) ? localPython : "python3");
  const versions = JSON.parse(execFileSync(python, ["-c", "import json,sys,numpy,scipy,importlib.metadata as m; print(json.dumps(dict(python=sys.version.split()[0],numpy=numpy.__version__,scipy=scipy.__version__,packages=sorted([dict(name=d.metadata['Name'],version=d.version) for d in m.distributions()],key=lambda d:d['name'].lower()))))"], { encoding: "utf8" }));
  await save("evidence/capture.json", {
    schema_version: "sxu-runbook-capture/1", started_at: runStarted, finished_at: new Date().toISOString(),
    source_revision: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
    application_revision: baseline.application_revision,
    dirty_tree: execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim().length > 0,
    environment: { ...versions, node: process.version, browser: browser.version(), playwright: "1.56.1" },
    command: "npx playwright test --config docs/demo-runbooks/playwright.config.ts",
    backend: "scipy-highs", model_version: pinned.model_version, decision_as_of: dated.as_of,
    cases: ["base", "stress", "failure", "base:complete", "base:partial", "base:mismatched", "stress:complete", "stress:partial", "stress:mismatched"],
    checks: { shipped_source_hashes: "pass", pinned_requests: "pass", browser_independent_verifier: "pass", base_stress_failure_ui: "pass", base_stress_evidence_ui: "pass", stale_report_clearing: "pass" },
    console_errors: consoleErrors, console_warnings: [...new Set(consoleWarnings)], screenshots,
    limitations: ["All records are fictional SIM inputs.", "No real source, payment timing, balance, movement or savings is established.", "Presentation timing and independent human review are recorded separately."]
  });
});
