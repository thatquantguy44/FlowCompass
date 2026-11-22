import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import { assertLaneRequest, laneConfigurationHash, laneRequestHash, verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";

describe("SXU v2 lane costs across Python and TypeScript", () => {
  it.each(vectors)("verifies $label from the Python service", async ({request, request_hash, result}) => {
    const typed = request as LaneSolveRequest;
    expect(await laneConfigurationHash(typed.configuration, typed.lane_costs)).toBe(request.configuration_hash);
    expect(await laneRequestHash(typed)).toBe(request_hash);
    expect(await verifyLaneSolveResponse(typed, result)).toEqual(result);
  });
  it("keeps omitted and explicitly zero costs distinct", async () => {
    const input = structuredClone(vectors[0].request) as LaneSolveRequest;
    const absent = await laneConfigurationHash(input.configuration, []);
    const zero = await laneConfigurationHash(input.configuration, [{...input.lane_costs[0], cost_bps:0}]);
    expect(absent).not.toBe(zero);
  });
  it("rejects duplicate and ineligible lanes even with a matching hash", async () => {
    const request=structuredClone(vectors[0].request) as LaneSolveRequest;
    request.lane_costs.push({...request.lane_costs[0]});
    request.configuration_hash=await laneConfigurationHash(request.configuration,request.lane_costs);
    await expect(assertLaneRequest(request)).rejects.toThrow();
    request.lane_costs.pop();
    request.configuration.compatibility.find(r=>r.source_id===request.lane_costs[0].source_id && r.use_id===request.lane_costs[0].use_id)!.status="denied";
    request.configuration_hash=await laneConfigurationHash(request.configuration,request.lane_costs);
    await expect(assertLaneRequest(request)).rejects.toThrow();
  });
  it.each(["cost", "hash", "version", "provenance", "unexpected"])("rejects tampered %s", async (field) => {
    const {request,result}=structuredClone(vectors[0]);
    if(field==="cost")result.totals!.lane_cost_annual += 1;
    if(field==="hash")result.request_hash="0".repeat(64);
    if(field==="version")result.api_schema_version="1.0.0";
    if(field==="provenance")result.source_mode="USER_INPUT";
    if(field==="unexpected")(result as Record<string,unknown>).undisclosed=true;
    await expect(verifyLaneSolveResponse(request as LaneSolveRequest,result)).rejects.toThrow();
  });
});

it("rejects an omitted lane charge even when the total is below the v1 absolute tolerance",async()=>{
  const {default:fixture}=await import("../../contracts/sources_uses/fixtures/lane-cost-v2-small.json");
  const request=fixture.request as LaneSolveRequest;
  await expect(verifyLaneSolveResponse(request,fixture.result)).resolves.toBeTruthy();
  const result=structuredClone(fixture.result);result.totals!.objective_annual=result.totals!.funding_cost_annual;
  await expect(verifyLaneSolveResponse(request,result)).rejects.toThrow();
});
