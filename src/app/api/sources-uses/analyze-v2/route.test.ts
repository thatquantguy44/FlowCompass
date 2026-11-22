import {afterEach,beforeEach,expect,it,vi} from "vitest";
import vector from "../../../../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json";
vi.mock("@/lib/server/runLog",()=>({recordRun:vi.fn()}));
import {recordRun} from "@/lib/server/runLog";
import {POST} from "./route";
beforeEach(()=>{vi.stubEnv("SOURCES_USES_API_TOKEN","test-secret");vi.stubEnv("NODE_ENV","test");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("verifies v2 analysis and blocks altered baseline economics",async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(vector.result)));vi.stubGlobal("fetch",fetch);
  const req=()=>new Request("http://localhost/api/sources-uses/analyze-v2",{method:"POST",body:JSON.stringify(vector.request)});
  expect((await POST(req())).status).toBe(200);expect(String(fetch.mock.calls[0][0])).toContain("/v2/analyze");
  const altered=structuredClone(vector.result);altered.analysis.comparison.baseline_cost_annual=0;
  fetch.mockResolvedValueOnce(new Response(JSON.stringify(altered)));
  expect((await POST(req())).status).toBe(502);
});

it("logs SIM evidence and the evidence-bound analysis identity",async()=>{
  const {analysisReport}=await import("@/lib/sourcesUsesAnalysis");
  const input=structuredClone(vector.request) as import("@/lib/sourcesUsesAnalysis").LaneAnalysisRequest;
  const {verifyLaneSolveResponse}=await import("@/lib/sourcesUsesLaneCost");
  input.context.sources[0].capacity!.provenance="sim";
  const solve=await verifyLaneSolveResponse(input.solve_request,vector.result.solve),analysis=await analysisReport(input,solve);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({solve,analysis}))));
  const response=await POST(new Request("http://localhost/api/sources-uses/analyze-v2",{method:"POST",body:JSON.stringify(input)}));
  expect(response.status).toBe(200);
  expect(vi.mocked(recordRun).mock.calls.at(-1)?.[0]).toMatchObject({source:"MIXED",input_hash:analysis.analysis_hash,run_id:analysis.analysis_hash});
});
