import {describe,expect,it} from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/lane-resilience-v2-vectors.json";
import {verifyLaneResilienceResponse,type LaneResilienceRequest} from "./sourcesUsesLaneResilience";

describe("lane-aware rollover equivalence",()=>{
  it.each(vectors)("independently verifies Python $name",async({request,result})=>{
    const checked=await verifyLaneResilienceResponse(request as LaneResilienceRequest,result);
    expect(checked.resilience.resilience_hash).toBe(result.resilience.resilience_hash);
    expect(checked.resilience.qualification).toBe(result.resilience.qualification);
  });
  it.each(["lane","objective","maturity","hash","model"])("rejects altered %s",async kind=>{
    const {request,result}=structuredClone(vectors[0]);
    if(kind==="lane")result.resilience.scenario!.lane_cost_change_annual=0;
    if(kind==="objective")result.resilience.scenario!.result.totals!.objective_annual=0;
    if(kind==="maturity")result.resilience.sources[0].maturity_date="2028-01-01";
    if(kind==="hash")result.resilience.resilience_hash="0".repeat(64);
    if(kind==="model")result.resilience.scenario!.result.model_version="sxu-continuous-lp/1";
    await expect(verifyLaneResilienceResponse(request as LaneResilienceRequest,result)).rejects.toThrow();
  });
});

it("preserves lane provenance and identity in the resized scenario",async()=>{
  const {laneScenarioSolveRequest,assertLaneResilienceRequest}=await import("./sourcesUsesLaneResilience");
  const input=structuredClone(vectors[0].request) as LaneResilienceRequest;
  const variant=await laneScenarioSolveRequest(input);
  expect(variant.lane_costs).toEqual(input.analysis_request.solve_request.lane_costs);
  expect(variant.configuration.sources.find(s=>s.id==="S1")!.amount).toBe(50);
  expect(variant.configuration_hash).not.toBe(input.analysis_request.solve_request.configuration_hash);
  input.source_ids=["S2"];await expect(assertLaneResilienceRequest(input)).rejects.toThrow(/maturity/i);
});

it("rejects an omitted small lane-cost delta rather than masking it with an absolute tolerance",async()=>{
  const {default:fixture}=await import("../../contracts/sources_uses/fixtures/lane-resilience-v2-small.json");
  const request=fixture.request as LaneResilienceRequest;
  await expect(verifyLaneResilienceResponse(request,fixture.result)).resolves.toBeTruthy();
  const altered=structuredClone(fixture.result);altered.resilience.scenario!.lane_cost_change_annual=0;
  await expect(verifyLaneResilienceResponse(request,altered)).rejects.toThrow();
});
