import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vectors from "../../../../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import { POST } from "./route";
const request=()=>new Request("http://localhost/api/sources-uses/solve-v2",{method:"POST",body:JSON.stringify(vectors[0].request)});
beforeEach(()=>{vi.stubEnv("SOURCES_USES_API_TOKEN","test-secret");vi.stubEnv("NODE_ENV","test");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("v2 terminal boundary",()=>{
  it("forwards to the explicit v2 service and verifies the result",async()=>{
    const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(vectors[0].result)));vi.stubGlobal("fetch",fetch);
    const response=await POST(request());expect(response.status).toBe(200);expect(await response.json()).toEqual(vectors[0].result);
    expect(String(fetch.mock.calls[0][0])).toContain("/v2/solve");
  });
  it("rejects altered cost and duplicate JSON keys",async()=>{
    const result=structuredClone(vectors[0].result);result.totals!.lane_cost_annual+=10;
    const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(result)));vi.stubGlobal("fetch",fetch);
    expect((await POST(request())).status).toBe(502);
    const body=JSON.stringify(vectors[0].request).replace('"lane_costs":','"lane_costs":[],"lane_costs":');
    expect((await POST(new Request(request(),{body}))).status).toBe(422);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
