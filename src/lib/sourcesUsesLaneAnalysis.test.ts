import {describe,expect,it} from "vitest";
import vector from "../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json";
import {verifyLaneAnalysisResponse,type LaneAnalysisRequest} from "./sourcesUsesAnalysis";

describe("lane-aware analysis equivalence",()=>{
  it("matches the Python baseline and independently recomputed v2 result",async()=>{
    const result=await verifyLaneAnalysisResponse(vector.request as LaneAnalysisRequest,vector.result);
    expect(result.analysis.comparison.baseline_cost_annual).toBeCloseTo(2.7);
    expect(result.analysis.comparison.proposed_cost_annual).toBeCloseTo(1.35);
  });
  it("rejects a baseline report that leaves out lane economics",async()=>{
    const changed=structuredClone(vector.result);changed.analysis.comparison.proposed_cost_annual=0.9;
    await expect(verifyLaneAnalysisResponse(vector.request as LaneAnalysisRequest,changed)).rejects.toThrow();
  });
});

it("rejects small baseline or proposed cost changes that omit the lane increment",async()=>{
  const {default:fixture}=await import("../../contracts/sources_uses/fixtures/lane-analysis-v2-small.json");
  const request=fixture.request as LaneAnalysisRequest;
  await expect(verifyLaneAnalysisResponse(request,fixture.result)).resolves.toBeTruthy();
  const altered=structuredClone(fixture.result);altered.analysis.comparison.proposed_cost_annual=altered.solve.totals!.funding_cost_annual;
  await expect(verifyLaneAnalysisResponse(request,altered)).rejects.toThrow();
});
