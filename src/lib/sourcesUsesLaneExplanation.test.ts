import {describe,expect,it} from "vitest";
import rollover from "../../contracts/sources_uses/fixtures/lane-resilience-v2-vectors.json";
import laneVariant from "../../contracts/sources_uses/fixtures/lane-explanation-v2-variant.json";
import {runLaneExplanation} from "./sourcesUsesLaneExplanation";
import type {LaneSolveRequest} from "./sourcesUsesLaneCost";

const request=rollover[0].request.analysis_request.solve_request as LaneSolveRequest;
const base=rollover[0].result.base.solve;
const capacityResult=rollover[0].result.resilience.scenario!.result;
describe("checked lane-cost explanations",()=>{
  it("reconciles capacity changes with fresh independent v2 solves",async()=>{
    const report=await runLaneExplanation(request,base,{kind:"capacity",source_id:"S1",change:-50},async()=>capacityResult);
    expect(report.funding_cost_change_annual).toBeCloseTo(0.8);
    expect(report.lane_cost_change_annual).toBeCloseTo(-0.2);
    expect(report.objective_change_annual).toBeCloseTo(0.6);
    expect(report.flows.find(row=>row.source_id==="S1")).toMatchObject({before:90,after:50,change:-40});
    expect(report.flows.find(row=>row.source_id==="S2")).toMatchObject({before:0,after:40,change:40});
  });
  it("explains an explicit lane-cost change without replacing its provenance",async()=>{
    const report=await runLaneExplanation(request,base,{kind:"lane_cost",source_id:"S1",use_id:"U1",change_bps:250},async input=>{
      expect(input.configuration_hash).toBe(laneVariant.request.configuration_hash);
      expect(input.lane_costs[0].provenance).toBe("user_input");
      return laneVariant.result;
    });
    expect(report.lane_cost_change_annual).toBeCloseTo(-0.45);
    expect(report.funding_cost_change_annual).toBeCloseTo(1.8);
    expect(report.objective_change_annual).toBeCloseTo(1.35);
    expect(report.flows.find(row=>row.source_id==="S2")).toMatchObject({before:0,after:90,change:90});
    expect(report.base_request_hash).not.toBe(report.variant_request_hash);
  });
  it("rejects absent lane costs and invalid, zero or unsupported changes before solving",async()=>{
    let calls=0;const solve=async()=>{calls++;return capacityResult;};
    for(const change of [
      {kind:"capacity",source_id:"S1",change:0}, {kind:"capacity",source_id:"S1",change:-101},
      {kind:"capacity",source_id:"missing",change:1}, {kind:"capacity",source_id:"S1",change:1e-16},
      {kind:"lane_cost",source_id:"S2",use_id:"U1",change_bps:1},
      {kind:"lane_cost",source_id:"S1",use_id:"U1",change_bps:-51},
    ] as const) await expect(runLaneExplanation(request,base,change,solve)).rejects.toThrow();
    expect(calls).toBe(0);
  });
  it("rejects tampered base or substituted variant, and withholds infeasible allocations",async()=>{
    await expect(runLaneExplanation(request,{...base,flows:[]},{kind:"capacity",source_id:"S1",change:-50},async()=>capacityResult)).rejects.toThrow();
    for(const changed of [base,{...capacityResult,verified:false},{...capacityResult,flows:[]}])
      await expect(runLaneExplanation(request,base,{kind:"capacity",source_id:"S1",change:-50},async()=>changed)).rejects.toThrow();
    const infeasible=rollover.find(row=>row.name==="infeasible")!.result.resilience.scenario!.result;
    await expect(runLaneExplanation(request,base,{kind:"capacity",source_id:"S1",change:-100},async()=>infeasible)).rejects.toThrow();
  });
});

it("withholds a genuinely infeasible changed book without substituting its base allocation",async()=>{
  const {default:fixture}=await import("../../contracts/sources_uses/fixtures/lane-explanation-v2-infeasible.json");
  const request=fixture.request as LaneSolveRequest;
  let calls=0;
  await expect(runLaneExplanation(request,fixture.base,{kind:"capacity",source_id:"S1",change:-100},async()=>{calls++;return fixture.variant;})).rejects.toThrow(/no verified allocation/);
  expect(calls).toBe(1);
});
