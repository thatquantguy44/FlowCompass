import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import { assessCollateral, type CollateralInput } from "./sourcesUsesCollateral";
import { laneConfigurationHash, type LaneSolveRequest, type LaneSolveResponse } from "./sourcesUsesLaneCost";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";

const evidence = () => ({ origin: "Fictional ledger", effective_at: "2026-11-13T08:00:00Z", captured_at: "2026-11-13T08:30:00Z", expires_at: "2026-11-14T00:00:00Z", provenance: "sim" as const, reconciliation: "RECONCILED" as const });
const snapshot = (index = 0): CollateralInput => ({
  schema_version: "sxu-collateral/2", configuration_hash: vectors[index].request.configuration_hash, request_hash: vectors[index].result.request_hash,
  snapshot_id: "fictional-common-lot", as_of: "2026-11-13T09:00:00Z", currency: "USD", commitments_complete: true,
  inventory_evidence: evidence(), commitments_evidence: evidence(),
  lots: [{ resource_id: "LOT1", legal_entity: "A", currency: "USD", market_value: 200, aliases: [{ system: "COLL", external_id: "C1" }, { system: "IBAL", external_id: "I1" }], evidence: evidence() }],
  commitments: [{ claim_id: "C1", resource_id: "LOT1", system: "COLL", market_value: 50, evidence: evidence() }, { claim_id: "I1", resource_id: "LOT1", system: "IBAL", market_value: 30, evidence: evidence() }],
  backed_sources: ["S1", "S2"],
  assignments: [{ assignment_id: "A1", resource_id: "LOT1", source_id: "S1", market_value: 100, haircut_pct: 10, eligibility: "ALLOWED", reuse: "ALLOWED", delivery: "ALLOWED", evidence: evidence() }],
});

describe("lane-aware collateral handoff", () => {
  it("reconciles the verified v2 nominal draw with exact shared-lot accounting", async () => {
    const { request, result } = vectors[0];
    const report = await assessCollateral(request as LaneSolveRequest, result, snapshot());
    expect(report.status).toBe("SUPPORTED");
    expect(report.sources[0]).toMatchObject({ source_id: "S1", nominal_draw: 90, funding_support_exact: "90", shortfall_exact: "0" });
    expect(report.lots[0]).toMatchObject({ committed_exact: "80", assigned_exact: "100", remaining_exact: "20" });
    expect(report.plan_hash).toBe(await verifiedPlanHash(result as LaneSolveResponse));
    expect(report).toMatchObject({ contains_sim: true, reservation_made: false, origin_authenticated: false });
  });
  it("assesses the allocation changed by lane economics instead of reusing the cheaper book", async () => {
    const { request, result } = vectors[1];
    const report = await assessCollateral(request as LaneSolveRequest, result, snapshot(1));
    expect(report.status).toBe("UNDERCOLLATERALIZED");
    expect(report.sources.find(s => s.source_id === "S2")).toMatchObject({ nominal_draw: 90, funding_support_exact: "0", shortfall_exact: "90" });
    await expect(assessCollateral(request as LaneSolveRequest, result, snapshot())).rejects.toThrow(/match/i);
  });
  it.each(["version", "hash", "cost", "flow"])("rejects a tampered v2 %s", async field => {
    const { request, result } = structuredClone(vectors[0]);
    if (field === "version") result.api_schema_version = "1.0.0";
    if (field === "hash") result.request_hash = "0".repeat(64);
    if (field === "cost") result.totals!.lane_cost_annual = 0;
    if (field === "flow") result.flows[0].nominal += 1;
    await expect(assessCollateral(request as LaneSolveRequest, result, snapshot())).rejects.toThrow();
  });
  it("requires an explicitly v2 snapshot and binds lane provenance", async () => {
    const { request, result } = vectors[0], input = snapshot();
    input.schema_version = "sxu-collateral/1";
    await expect(assessCollateral(request as LaneSolveRequest, result, input)).rejects.toThrow(/match/i);
    const altered = structuredClone(request) as LaneSolveRequest;
    altered.lane_costs[0].provenance = "user_input";
    altered.configuration_hash = await laneConfigurationHash(altered.configuration, altered.lane_costs);
    await expect(assessCollateral(altered, result, snapshot())).rejects.toThrow();
  });
  it("retains overcommit rejection and withholds incomplete or unknown authority", async () => {
    const { request, result } = vectors[0], input = snapshot();
    input.assignments[0].market_value = 121;
    await expect(assessCollateral(request as LaneSolveRequest, result, input)).rejects.toThrow(/overcommitted/i);
    input.assignments[0].market_value = 100;
    input.assignments[0].reuse = "UNKNOWN";
    const report = await assessCollateral(request as LaneSolveRequest, result, input);
    expect(report.status).toBe("INCOMPLETE"); expect(report.sources).toEqual([]);
  });
});
