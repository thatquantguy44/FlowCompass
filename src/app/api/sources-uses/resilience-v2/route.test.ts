import {afterEach,beforeEach,expect,it,vi} from "vitest";
import vectors from "../../../../../contracts/sources_uses/fixtures/lane-resilience-v2-vectors.json";
vi.mock("@/lib/server/runLog",()=>({recordRun:vi.fn()}));
import {recordRun} from "@/lib/server/runLog";
import {POST} from "./route";
beforeEach(()=>{vi.stubEnv("SOURCES_USES_API_TOKEN","test-secret");vi.stubEnv("NODE_ENV","test");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("routes the explicit v2 rollover request and independently rejects altered cost",async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(vectors[0].result)));vi.stubGlobal("fetch",fetch);
  const req=()=>new Request("http://localhost/api/sources-uses/resilience-v2",{method:"POST",body:JSON.stringify(vectors[0].request)});
  expect((await POST(req())).status).toBe(200);expect(String(fetch.mock.calls[0][0])).toContain("/v2/resilience");
  const changed=structuredClone(vectors[0].result);changed.resilience.scenario!.lane_cost_change_annual=0;
  fetch.mockResolvedValueOnce(new Response(JSON.stringify(changed)));expect((await POST(req())).status).toBe(502);
});

it("labels SIM evidence and records the rollover identity",async()=>{
  const {analysisReport}=await import("@/lib/sourcesUsesAnalysis");
  const {verifyLaneSolveResponse}=await import("@/lib/sourcesUsesLaneCost");
  const {laneResilienceReport,laneScenarioSolveRequest}=await import("@/lib/sourcesUsesLaneResilience");
  const request=structuredClone(vectors[0].request) as import("@/lib/sourcesUsesLaneResilience").LaneResilienceRequest;
  request.analysis_request.context.sources[0].capacity!.provenance="sim";
  const solve=await verifyLaneSolveResponse(request.analysis_request.solve_request,vectors[0].result.base.solve);
  const base={solve,analysis:await analysisReport(request.analysis_request,solve)};
  const scenario=await verifyLaneSolveResponse(await laneScenarioSolveRequest(request),vectors[0].result.resilience.scenario!.result);
  const resilience=await laneResilienceReport(request,base,scenario);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({base,resilience}))));
  const response=await POST(new Request("http://localhost/api/sources-uses/resilience-v2",{method:"POST",body:JSON.stringify(request)}));
  expect(response.status).toBe(200);
  expect(vi.mocked(recordRun).mock.calls.at(-1)?.[0]).toMatchObject({source:"MIXED",kind:"stress",input_hash:resilience.resilience_hash,run_id:resilience.resilience_hash});
});
