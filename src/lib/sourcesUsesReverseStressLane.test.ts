import { describe, expect, it, vi } from "vitest";
import baseVectors from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import vectors from "../../contracts/sources_uses/fixtures/reverse-stress-v2-vectors.json";
import { laneConfigurationHash, type LaneSolveRequest } from "./sourcesUsesLaneCost";
import { assertReverseStressInput, buildStressedRequest, runReverseStress, type ReverseStressInput } from "./sourcesUsesReverseStress";
import type { CollateralInput } from "./sourcesUsesCollateral";
import * as intraday from "./sourcesUsesIntraday";

const request = baseVectors[0].request as LaneSolveRequest, result = baseVectors[0].result;
const evidence = () => ({ origin: "Fictional ledger", effective_at: "2026-11-13T08:00:00Z", captured_at: "2026-11-13T08:30:00Z", expires_at: "2026-11-14T00:00:00Z", provenance: "sim" as const, reconciliation: "RECONCILED" as const });
const timingEvidence = () => { const { effective_at: _, ...rest } = evidence(); return rest; };
function input(): ReverseStressInput {
  return { schema_version: "sxu-reverse-stress/2", configuration_hash: request.configuration_hash, request_hash: result.request_hash,
    as_of: "2026-11-13T09:00:00Z", levels: [0, 0.5, 1],
    source_shocks: request.configuration.sources.map(s => ({ source_id: s.id, capacity_loss_pct: 100, haircut_add_pct: 0 })), use_shocks: [],
    timing: { schema_version: "sxu-intraday/2", configuration_hash: request.configuration_hash, request_hash: result.request_hash, as_of: "2026-11-13T09:00:00Z",
      sources: request.configuration.sources.map(s => ({ source_id: s.id, instruction_at: "2026-11-13T10:00:00Z", available_at: "2026-11-13T11:00:00Z", cutoff_at: "2026-11-13T10:30:00Z", time_to_cash_minutes: 30, calendar: "OPEN", evidence: timingEvidence() })),
      uses: [{ use_id: "U1", deadline_at: "2026-11-13T12:00:00Z", evidence: timingEvidence() }] },
    recovery: { source_id: "S2", amount: 100, max_amount: 100, permitted: true, collateral_required: false, evidence: evidence() }, collateral: null };
}
function collateral(): CollateralInput {
  return { schema_version: "sxu-collateral/2", configuration_hash: request.configuration_hash, request_hash: result.request_hash, snapshot_id: "Fictional-lot", as_of: "2026-11-13T09:00:00Z", currency: "USD", commitments_complete: true,
    inventory_evidence: evidence(), commitments_evidence: evidence(), lots: [{ resource_id: "LOT", legal_entity: "A", currency: "USD", market_value: 100, aliases: [{ system: "COLL", external_id: "C1" }], evidence: evidence() }], commitments: [], backed_sources: ["S2"],
    assignments: [{ assignment_id: "A1", resource_id: "LOT", source_id: "S2", market_value: 100, haircut_pct: 10, eligibility: "ALLOWED", reuse: "ALLOWED", delivery: "ALLOWED", evidence: evidence() }] };
}
function solver() {
  return vi.fn(async (candidate: LaneSolveRequest) => {
    const match = Object.values(vectors).find(v => v.configuration_hash === candidate.configuration_hash);
    if (!match) throw new Error("Unexpected scenario");
    expect(candidate.api_schema_version).toBe("2.0.0"); expect(candidate.lane_costs).toEqual(request.lane_costs);
    return structuredClone(match.result);
  });
}

describe("lane-aware reverse stress", () => {
  it("matches independent Python scenario identities without dropping lane inputs", async () => {
    for (const [severity, vector] of [[0.5, vectors.partial], [1, vectors.failed]] as const) {
      const candidate = await buildStressedRequest(request, input(), severity);
      expect(candidate.configuration_hash).toBe(vector.configuration_hash);
      expect(candidate.configuration.sources.map(s => s.amount)).toEqual(vector.source_amounts);
      expect(candidate.lane_costs).toEqual(request.lane_costs);
    }
    expect(request.configuration.sources.map(s => s.amount)).toEqual([100, 100]);
  });
  it("checks the failure grid and reconciles source, lane and combined recovery economics", async () => {
    const solve = solver(), report = await runReverseStress(request, result, input(), solve);
    expect(report.status).toBe("TESTED_FAILURE"); expect(report.first_failure?.severity).toBe(1);
    expect(report.scenarios[1].result.totals).toMatchObject({ funding_cost_annual: 1.7, lane_cost_annual: 0.25, objective_annual: 1.95 });
    expect(report.recovery).toMatchObject({ status: "TIMELY_RESTORED", funding_cost_change_from_base_annual_exact: "1.8",
      lane_economics: { lane_cost_change_annual_exact: "-0.45", total_funding_cost_change_annual_exact: "1.35" } });
    expect(solve).toHaveBeenCalledTimes(3); expect(report.contains_sim).toBe(true);
    expect(report.assumptions).toContain("LANE_COSTS_HELD_CONSTANT");
  });
  it("cannot bypass explicitly declared backing by clearing the recovery flag", async () => {
    const value = input(); value.collateral = collateral();
    const good = await runReverseStress(request, result, value, solver());
    expect(good.recovery?.status).toBe("TIMELY_RESTORED"); expect(good.recovery?.collateral?.status).toBe("SUPPORTED");
    value.collateral.assignments[0].market_value = 99;
    expect((await runReverseStress(request, result, value, solver())).recovery?.status).toBe("COLLATERAL_UNASSESSED");
    value.collateral.assignments[0].market_value = 100; value.collateral.inventory_evidence.expires_at = null;
    expect((await runReverseStress(request, result, value, solver())).recovery?.status).toBe("COLLATERAL_UNASSESSED");
  });
  it.each(["input", "timing", "collateral"] as const)("rejects a mismatched %s version before solving", async field => {
    const value = input(); value.collateral = collateral();
    if (field === "input") value.schema_version = "sxu-reverse-stress/1";
    if (field === "timing") value.timing!.schema_version = "sxu-intraday/1";
    if (field === "collateral") value.collateral.schema_version = "sxu-collateral/1";
    expect(() => assertReverseStressInput(request, value)).toThrow(/match/i);
  });
  it("rejects stale lane schedules and never substitutes v1 or tampered scenario costs", async () => {
    const changed = structuredClone(request); changed.lane_costs[0].cost_bps = 51;
    changed.configuration_hash = await laneConfigurationHash(changed.configuration, changed.lane_costs);
    await expect(runReverseStress(changed, result, input(), solver())).rejects.toThrow();
    const report = await runReverseStress(request, result, input(), async () => {
      const wrong = structuredClone(vectors.partial.result); wrong.totals!.lane_cost_annual = 0; return wrong;
    });
    expect(report.status).toBe("INDETERMINATE"); expect(report.recovery).toBeNull();
  });
  it("stops a cancelled grid even when an injected solver ignores cancellation", async () => {
    const controller = new AbortController(), solve = solver();
    await expect(runReverseStress(request, result, input(), async candidate => {
      const response = await solve(candidate); controller.abort(); return response;
    }, controller.signal)).rejects.toThrow(/abort/i);
    expect(solve).toHaveBeenCalledTimes(1);
  });
  it("rejects cancellation during the final timing assessment", async () => {
    const controller = new AbortController(), evaluate = intraday.evaluateIntraday;
    const timing = vi.spyOn(intraday, "evaluateIntraday").mockImplementation(async (...args) => {
      const report = await evaluate(...args);
      if (args[0].configuration_hash === vectors.recovery.configuration_hash) controller.abort();
      return report;
    });
    try {
      await expect(runReverseStress(request, result, input(), solver(), controller.signal)).rejects.toThrow(/abort/i);
    } finally { timing.mockRestore(); }
  });
});
