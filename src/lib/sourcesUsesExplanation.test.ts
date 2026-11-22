import { describe,expect,it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/resilience-vectors.json";
import type { SolveRequest } from "./sourcesUsesContract";
import { runCapacityExplanation } from "./sourcesUsesExplanation";

const fixture=vectors[1];
const request=fixture.request.analysis_request.solve_request as unknown as SolveRequest;
const base=fixture.result.base.solve;
const variant=fixture.result.resilience.scenario!.result;
describe("checked funding-capacity explanation",()=>{
  it("reconciles the independent partial-roll oracle and flow changes",async()=>{
    const result=await runCapacityExplanation(request,base,"S1",-50,async()=>variant);
    expect(result.original_capacity).toBe(100);expect(result.changed_capacity).toBe(50);
    expect(result.funding_cost_change_annual).toBeCloseTo(0.8,10);
    expect(result.coverage_change).toBe(0);expect(result.shortfall_change).toBe(0);
    expect(result.flows.find(row=>row.source_id==="S1"&&row.use_id==="U1")).toMatchObject({before:90,after:50,change:-40});
    expect(result.flows.find(row=>row.source_id==="S2"&&row.use_id==="U1")).toMatchObject({before:0,after:40,change:40});
    expect(result.base_plan_hash).not.toEqual(result.variant_plan_hash);
    expect(result.base_request.configuration.sources.find(row=>row.id==="S1")?.amount).toBe(100);expect(result.variant_request.configuration.sources.find(row=>row.id==="S1")?.amount).toBe(50);
  });
  it("rejects zero, nonexistent, negative-result and precision-losing changes before solving",async()=>{
    let calls=0;const solve=async()=>{calls++;return variant;};
    for(const [source,change] of [["S1",0],["missing",1],["S1",-101],["S1",1e-16]] as const) await expect(runCapacityExplanation(request,base,source,change,solve)).rejects.toThrow();
    expect(calls).toBe(0);
  });
  it("rejects substituted, unverified and failed variant results",async()=>{
    for(const bad of [base,{...variant,verified:false}, {...variant,flows:[]}]) await expect(runCapacityExplanation(request,base,"S1",-50,async()=>bad)).rejects.toThrow();
  });
  it("is invariant to the order of independently verified flow rows",async()=>{
    const expected=await runCapacityExplanation(request,base,"S1",-50,async()=>variant);
    const actual=await runCapacityExplanation(request,{...base,flows:[...base.flows].reverse()},"S1",-50,async()=>({...variant,flows:[...variant.flows].reverse()}));
    expect(actual.flows).toEqual(expected.flows);expect(actual.base_plan_hash).toBe(expected.base_plan_hash);expect(actual.variant_plan_hash).toBe(expected.variant_plan_hash);expect(actual.funding_cost_change_annual).toBe(expected.funding_cost_change_annual);
  });
  it("withholds comparisons for a solver-reported infeasible what-if",async()=>{
    const infeasible={...variant,status:"infeasible",verified:false,flows:[],sources:[],uses:[],totals:null,diagnostic:null};
    await expect(runCapacityExplanation(request,base,"S1",-50,async()=>infeasible)).rejects.toThrow("no verified allocation");
  });
  it("rejects an altered base before issuing a what-if request",async()=>{
    let calls=0;await expect(runCapacityExplanation(request,{...base,flows:[]},"S1",-50,async()=>{calls++;return variant;})).rejects.toThrow();expect(calls).toBe(0);
  });
});
