import { describe, expect, it } from "vitest";
import { workspaceAnalysisRequest } from "./sourcesUsesAnalysisClient";
import { analysisHash } from "./sourcesUsesAnalysis";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { createDemoConfiguration, DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import { COST_DEMO_AS_OF, fundingCostDemoContext, isFundingCostDemoConfiguration } from "./sourcesUsesCostDemoContext";
import expectations from "./sourcesUsesCostDemoExpectations.json";

const asOf = COST_DEMO_AS_OF;

describe("fictional funding-cost context", () => {
  it("binds a declared-fee current plan to the unchanged book and dated SIM evidence", async () => {
    const book = createDemoConfiguration("funding-cost", "base");
    expect(isFundingCostDemoConfiguration(book)).toBe(true);
    const request = await workspaceRequest(book, true);
    const context = await fundingCostDemoContext(request, asOf, "declared");
    expect(context.schema_version).toBe("sxu-context/1");
    expect(context.configuration_hash).toBe(request.configuration_hash);
    expect(context.as_of).toBe(asOf);
    expect(context.horizon_days).toBe(30);
    expect(context.baseline).toMatchObject({
      configuration_hash: request.configuration_hash,
      as_of: asOf,
      currency: "USD",
      movement_cost_bps: 1,
      flows: [
        { source_id: "REPO", use_id: "INVENTORY", nominal: 80 },
        { source_id: "REVOLVER", use_id: "BUFFER", nominal: 40 },
      ],
    });
    const evidence = [
      ...context.sources.flatMap(row => [row.capacity, row.rate]),
      ...context.uses.map(row => row.obligation),
      ...context.compatibility.map(row => row.evidence),
    ];
    expect(evidence.every(row => row?.provenance === "sim" && row.origin === "Fictional SIM example" && row.effective_at === asOf && row.captured_at === asOf)).toBe(true);
    await expect(workspaceAnalysisRequest(book, JSON.stringify(context), true)).resolves.toMatchObject({ context });
  });

  it("keeps a comparable baseline while withholding net savings when the movement fee is missing", async () => {
    const book = createDemoConfiguration("funding-cost", "base");
    const request = await workspaceRequest(book, true);
    const withFee = await fundingCostDemoContext(request, asOf, "declared");
    const withoutFee = await fundingCostDemoContext(request, asOf, "missing");
    expect(withoutFee.baseline.flows).toEqual(withFee.baseline.flows);
    expect(withoutFee.baseline.movement_cost_bps).toBeNull();
    await expect(workspaceAnalysisRequest(book, JSON.stringify(withoutFee), true)).resolves.toMatchObject({ context: withoutFee });
    await expect(workspaceAnalysisRequest(book, JSON.stringify(withoutFee), false)).rejects.toThrow("SIM records");
  });

  it("pins both service-verified context identities and economic outcomes to versioned fixtures", async () => {
    expect(expectations.schema_version).toBe("sxu-cost-demo-expectations/1");
    expect(expectations.demo_pack_version).toBe(DEMO_PACK_VERSION);
    expect(expectations.as_of).toBe(COST_DEMO_AS_OF);
    expect(expectations.entries.map(row => row.movement_fee)).toEqual(["declared", "missing"]);
    const book = createDemoConfiguration("funding-cost", "base");
    const request = await workspaceRequest(book, true);
    for (const row of expectations.entries) {
      const context = await fundingCostDemoContext(request, asOf, row.movement_fee === "declared" ? "declared" : "missing");
      const payload = await workspaceAnalysisRequest(book, JSON.stringify(context), true);
      expect(request.configuration_hash).toBe(row.configuration_hash);
      expect(await solveRequestHash(request)).toBe(row.request_hash);
      expect(await analysisHash(payload)).toBe(row.analysis_hash);
      expect(row.solve_status).toBe("optimal");
      expect(row.solve_verified).toBe(true);
      expect(row.coverage).toBe(120);
      expect(row.evidence_summary).toBe("INCOMPLETE_OR_CONFLICTING");
      expect(row.origin_authenticated).toBe(false);
      expect(row.contains_sim).toBe(true);
      expect(row.comparison_status).toBe("COMPARABLE");
      expect(row.baseline_cost_annual).toBe(0.88);
      expect(row.proposed_cost_annual).toBe(0.44);
      expect(row.modeled_savings_horizon).toBeCloseTo((0.88 - 0.44) * 30 / 365, 12);
      expect(row.movement_nominal).toBe(80);
      expect(row.movement_cost).toBe(row.movement_fee === "declared" ? 0.008 : null);
      expect(row.net_savings_horizon).toBe(row.movement_fee === "declared" ? row.modeled_savings_horizon - 0.008 : null);
    }
  });

  it("refuses changed books and invalid demo timestamps", async () => {
    const base = createDemoConfiguration("funding-cost", "base");
    const stress = createDemoConfiguration("funding-cost", "stress");
    expect(isFundingCostDemoConfiguration(stress)).toBe(false);
    await expect(fundingCostDemoContext(await workspaceRequest(stress, true), asOf, "declared")).rejects.toThrow("unchanged funding-cost base book");
    await expect(fundingCostDemoContext(await workspaceRequest(base, true), "not-a-timestamp", "declared")).rejects.toThrow("UTC ISO timestamp");
  });
});
