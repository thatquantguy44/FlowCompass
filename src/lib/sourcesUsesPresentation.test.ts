import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import { presentationFromVerifiedSolve } from "./sourcesUsesPresentation";
import type { SolveResponse } from "./sourcesUsesSolver";

describe("verified workspace result presentation", () => {
  it("reconciles network coverage, utilization, obligations and cost to the verified result", () => {
    const result=vectors[0].result as SolveResponse;
    const view=presentationFromVerifiedSolve(result);
    expect(view.flows.reduce((n,row)=>n+row.nominal,0)).toBeCloseTo(result.totals!.nominal);
    expect(view.flows.reduce((n,row)=>n+row.coverage,0)).toBeCloseTo(result.totals!.coverage);
    expect(view.sources.reduce((n,row)=>n+row.used,0)).toBeCloseTo(result.totals!.nominal);
    expect(view.uses.reduce((n,row)=>n+row.coverage,0)).toBeCloseTo(result.totals!.coverage);
    expect(view.cost.funding+view.cost.shortfall).toBeCloseTo(view.cost.objective);
  });
  it("refuses non-optimal and unverified results and avoids invalid zero-denominator percentages", () => {
    const result=structuredClone(vectors[0].result) as SolveResponse;
    expect(() => presentationFromVerifiedSolve({...result,verified:false})).toThrow();
    expect(() => presentationFromVerifiedSolve({...result,status:"infeasible",totals:null})).toThrow();
    result.sources[0].capacity=0;result.sources[0].used=0;result.uses[0].demand=0;result.uses[0].coverage=0;
    const view=presentationFromVerifiedSolve(result);
    expect(view.sources[0].percent).toBeNull();expect(view.uses[0].percent).toBeNull();
  });
});

it("shows declared lane cost as a separate contribution to the v2 objective",async()=>{
  const {default:v2}=await import("../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json");
  const {verifyLaneSolveResponse}=await import("./sourcesUsesLaneCost");
  const result=await verifyLaneSolveResponse(v2[0].request as import("./sourcesUsesLaneCost").LaneSolveRequest,v2[0].result);
  const view=presentationFromVerifiedSolve(result);
  expect(view.cost.lane).toBeCloseTo(0.45);
  expect(view.cost.funding+view.cost.lane+view.cost.shortfall).toBeCloseTo(view.cost.objective);
});
