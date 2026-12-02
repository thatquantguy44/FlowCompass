/** Exact shipped books, real local service and unmodified UI; no mocked results. */
import { test, expect, type Locator } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import baseline from "./refinancing-baseline.json" with { type: "json" };
import evidencePins from "../../src/lib/sourcesUsesDemoEvidenceExpectations.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "../..");
// An ignored output directory supports reviewing captures before copying bounded artifact groups.
const output = path.resolve(root, process.env.RUNBOOK_CAPTURE_OUTPUT || "docs/demo-runbooks");
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
for (const pack of baseline.chapters) test(`collect ${pack} books, retention and maturity evidence`, async ({ page, browser }) => {
  expect(execFileSync("git", ["diff", baseline.application_revision, "--", "src", "services", "contracts", "package.json", "package-lock.json"], { cwd: root, encoding: "utf8" })).toBe("");
  for (const source of baseline.source_files) expect(sha(await readFile(path.join(root, source.path)))).toBe(source.sha256);
  const destination = path.join(output, pack);
  async function save(file: string, value: unknown) {
    await mkdir(path.dirname(path.join(destination, file)), { recursive: true });
    await writeFile(path.join(destination, file), JSON.stringify(value, null, 2) + "\n");
  }
  const started = new Date().toISOString(), errors: string[] = [], warnings: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", e => { if (e.type() === "error") errors.push(e.text()); if (e.type() === "warning") warnings.push(e.text()); });
  await expect.poll(async () => {
    try { const r = await page.request.get(`http://127.0.0.1:${process.env.SXU_E2E_SERVICE_PORT}/health`); return r.ok() && (await r.json()).ready; }
    catch { return false; }
  }, { timeout: 60_000 }).toBe(true);
  await page.goto("/sources-uses#workspace");
  const cases: string[] = [];
  for (const variant of ["base", "stress", "failure"] as const) {
    const input = await page.evaluate(async ({ pack, variant, asOf }) => {
      const [packs, client, evidence] = await Promise.all([
        "/src/lib/sourcesUsesDemoPacks.ts", "/src/lib/sourcesUsesClient.ts", "/src/lib/sourcesUsesDemoEvidence.ts",
      ].map(name => import(name)));
      const configuration = packs.createDemoConfiguration(pack, variant, `runbook-${pack}-${variant}`);
      configuration.updatedAt = asOf;
      const solve_request = await client.workspaceRequest(configuration, true);
      const contexts: Record<string, any> = {};
      if (variant !== "failure") for (const kind of ["complete", "missing", "stale"]) contexts[kind === "stale" ? "mismatched" : kind] = await evidence.createRepoDemoContext(configuration, kind);
      return { variant, configuration, solve_request, contexts };
    }, { pack, variant, asOf: baseline.decision_as_of });
    const reply = await page.request.post("/api/sources-uses/solve", { data: input.solve_request });
    expect(reply.ok()).toBe(true);
    const solve = await reply.json();
    await page.evaluate(async ({ request, solve }) => (await import("/src/lib/sourcesUsesSolver.ts")).verifySolveResponse(request, solve), { request: input.solve_request, solve });
    const pin = baseline.cases.find(r => r.pack_id === pack && r.variant_id === variant)!;
    for (const key of ["status", "verified", "configuration_hash", "request_hash"] as const) expect(solve[key]).toBe(pin[key]);
    if (pin.coverage !== null) {
      expect(solve.totals.coverage).toBeCloseTo(pin.coverage, 8);
      expect(solve.totals.funding_cost_annual).toBeCloseTo(pin.funding_cost_annual!, 8);
    } else expect(solve.totals).toBeNull();
    cases.push(variant);
    const requests: Record<string, any> = {}, results: Record<string, any> = {};
    if (variant !== "failure") {
      const options = [
        { id: "complete", kind: "complete", horizon: 1, retained: 0, sources: ["REPO"] },
        { id: "missing", kind: "missing", horizon: 1, retained: 0, sources: [] },
        { id: "mismatched", kind: "mismatched", horizon: 1, retained: 0, sources: ["REPO"] },
        { id: "retention-50", kind: "complete", horizon: 1, retained: .5, sources: ["REPO"] },
        { id: "retention-100", kind: "complete", horizon: 1, retained: 1, sources: ["REPO"] },
        { id: "horizon-7", kind: "complete", horizon: 7, retained: 0, sources: ["REPO"] },
        { id: "horizon-30", kind: "complete", horizon: 30, retained: 0, sources: ["REPO"] },
        ...(pack === "repo-maturity-cliff" ? [
          { id: "facility-day-1", kind: "complete", horizon: 1, retained: 0, sources: ["FACILITY"] },
          { id: "facility-day-7", kind: "complete", horizon: 7, retained: 0, sources: ["FACILITY"] },
        ] : []),
      ];
      for (const o of options) {
        const request = { api_schema_version: "sxu-resilience/1", analysis_request: { api_schema_version: "sxu-analysis/1", solve_request: input.solve_request, context: input.contexts[o.kind] }, horizon_days: o.horizon, retained_fraction: o.retained, source_ids: o.sources };
        requests[o.id] = request;
        cases.push(`${variant}:${o.id}`);
        if (o.id === "mismatched") {
          const message = await page.evaluate(async request => {
            try { (await import("/src/lib/sourcesUsesResilience.ts")).assertResilienceRequest(request); }
            catch (e) { return (e as Error).message; } return null;
          }, request);
          expect(message).toBe("Evidence belongs to a different configuration.");
          results[o.id] = { status: "rejected_before_request", message, result: null };
          continue;
        }
        const response = await page.request.post("/api/sources-uses/resilience", { data: request });
        expect(response.ok()).toBe(true);
        const raw = await response.json();
        await page.evaluate(async ({ request, raw }) => (await import("/src/lib/sourcesUsesResilience.ts")).verifyResilienceResponse(request, raw), { request, raw });
        expect(raw.resilience.qualification).toBe("INCOMPLETE");
        if (pack === "repo-refinancing" && (o.id === "complete" || o.id === "missing")) expect(raw.resilience.resilience_hash).toBe(evidencePins.repo.find(r => r.variant_id === variant && r.kind === o.id)!.resilience_hash);
        results[o.id] = raw;
      }
    }
    await save(`inputs/${variant}.json`, { ...input, unit: baseline.unit, resilience_requests: requests });
    await save(`evidence/results/${variant}.json`, { variant, solve, browser_verifier: "pass", resilience: results });
  }
  const screenshots: object[] = [];
  async function capture(id: string, locator: Locator, state: string, cases: string[]) {
    await mkdir(path.join(destination, "assets"), { recursive: true });
    const file = `assets/${id}.png`;
    await locator.screenshot({ path: path.join(destination, file), animations: "disabled" });
    screenshots.push({ id, path: file, state, cases, captured_at: new Date().toISOString(), route: "/sources-uses#workspace", viewport: page.viewportSize(), locator: locator.toString(), sha256: sha(await readFile(path.join(destination, file))) });
  }
  await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
  const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
  await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption(pack);
  await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
  await capture("01-inputs", gallery.getByRole("region", { name: "Actual demo input changes" }), "Stress capacity changes before solve", ["base", "stress"]);
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-variant-result")).toContainText("Verified LP allocation");
  await capture("02-comparison", gallery.getByTestId("demo-comparison"), "Fresh verified base/stress comparison", ["base", "stress"]);
  await gallery.getByRole("radio", { name: /Failure scenario/ }).check();
  await expect(gallery.getByTestId("demo-comparison")).toHaveCount(0);
  await gallery.getByRole("button", { name: "Run guided comparison" }).click();
  await expect(gallery.getByTestId("demo-variant-result")).toContainText("No allocation · infeasible");
  await capture("03-failure", gallery.getByTestId("demo-variant-result"), "Gallery hard gap; no valid allocation", ["failure"]);
  for (const variant of ["base", "stress"] as const) {
    if (variant === "stress") {
      await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
      await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption(pack);
      await gallery.getByRole("radio", { name: /Stress scenario/ }).check();
    }
    await gallery.getByRole("button", { name: variant === "base" ? "Load base into workspace" : "Load selected scenario into workspace" }).click();
    await expect(gallery).toHaveCount(0);
    const evidence = page.getByRole("region", { name: "Source evidence and current plan" });
    const rollover = page.getByRole("region", { name: "Funding resilience and rollover" });
    const report = rollover.getByTestId("sxu-resilience-report");
    for (const kind of ["complete", "missing", "mismatched"] as const) {
      await evidence.getByRole("button", { name: kind === "complete" ? "Load fictional repo evidence" : kind === "missing" ? "Load incomplete fictional repo evidence" : "Load mismatched fictional repo evidence", exact: true }).click();
      await expect(report).toHaveCount(0);
      if (kind === "complete") await rollover.getByRole("button", { name: "Select fictional 1-day repo non-roll inputs", exact: true }).click();
      if (kind === "missing") await expect(rollover.getByRole("checkbox", { name: "Non-roll source REPO", exact: true })).toBeDisabled();
      await rollover.getByRole("button", { name: "Analyze funding resilience", exact: true }).click();
      if (kind === "mismatched") {
        await expect(rollover.getByRole("alert")).toContainText("different configuration");
        await expect(report).toHaveCount(0);
        await capture(`${variant}-${kind}`, rollover.getByRole("alert"), "Wrong-book context rejected and prior report cleared", [`${variant}:${kind}`]);
      } else {
        await expect(report).toContainText(kind === "missing" ? "Ladder only; no source was selected" : "Non-roll what-if");
        await expect(report).toContainText("Maturity or source evidence unqualified");
        const saved = JSON.parse(await readFile(path.join(destination, `evidence/results/${variant}.json`), "utf8"));
        await expect(report).toContainText(saved.resilience[kind].resilience.resilience_hash);
        await capture(`${variant}-${kind}`, report, `${kind} maturity context; explicit scenario only for complete evidence; SIM remains unqualified`, [`${variant}:${kind}`]);
      }
    }
  }
  expect(errors).toEqual([]);
  const versions = JSON.parse(execFileSync(path.join(root, ".data/venv/bin/python"), ["-c", "import json,sys,numpy,scipy,importlib.metadata as m; print(json.dumps(dict(python=sys.version.split()[0],numpy=numpy.__version__,scipy=scipy.__version__,packages=sorted([dict(name=d.metadata['Name'],version=d.version) for d in m.distributions()],key=lambda d:d['name'].lower()))))"], { encoding: "utf8" }));
  await save("evidence/capture.json", { schema_version: "sxu-runbook-capture/1", started_at: started, finished_at: new Date().toISOString(), source_revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(), application_revision: baseline.application_revision, dirty_tree: execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim().length > 0, environment: { ...versions, node: process.version, browser: browser.version(), playwright: "1.56.1" }, command: "npx playwright test --config docs/demo-runbooks/playwright.refinancing.config.ts", decision_as_of: baseline.decision_as_of, model_version: "sxu-continuous-lp/1", cases, screenshots, console_errors: errors, console_warnings: [...new Set(warnings)], checks: { source_scope: "pass", pinned_books: "pass", browser_verifier: "pass", ui_cases: "pass", report_clearing: "pass" }, limitations: ["Fictional SIM; maturity qualification remains INCOMPLETE.", "No legal right, balance, source availability, execution or rollover forecast is established.", "Human domain/reader/timing review remains pending."] });
});
