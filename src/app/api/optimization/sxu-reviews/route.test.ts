import { afterEach,describe,expect,it,vi } from "vitest";
const store=vi.hoisted(()=>({list:vi.fn(async()=>[]),append:vi.fn()}));
vi.mock("@/lib/server/sxuReviewStore",()=>({listAuthenticatedReviews:store.list,appendAuthenticatedReview:store.append}));
import { GET,POST } from "./route";
const env={SXU_LOCAL_REVIEW_ENABLED:"true",SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY:"true",SXU_REVIEW_DB_NAME:"review_test",SXU_REVIEW_DB_PORT:"5432",SXU_REVIEW_WRITER_USER:"sxu_review_writer",SXU_REVIEW_WRITER_PASSWORD:"fixture"};
function req(path:string,init:RequestInit={},peer:string|null="127.0.0.1"){const request=new Request(`http://localhost:5173${path}`,init);if(peer)Object.defineProperty(request,Symbol.for("market-terminal.peer-address"),{value:peer});return request;}
const headers={authorization:`Basic ${Buffer.from("analyst:fixture").toString("base64")}`};
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
describe("local SXU review route",()=>{
 it("fails closed without configuration",async()=>{vi.stubEnv("SXU_LOCAL_REVIEW_ENABLED","");expect((await GET(req("/api/optimization/sxu-reviews",{headers}))).status).toBe(503);});
 it("rejects remote and missing socket evidence even when headers claim loopback",async()=>{for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);for(const peer of ["192.0.2.1",null]){const r=req("/api/optimization/sxu-reviews",{headers:{...headers,"x-forwarded-for":"127.0.0.1"}},peer);expect((await GET(r)).status).toBe(403);}expect(store.list).not.toHaveBeenCalled();});
 it("requires reviewer credentials and denies cross-origin requests",async()=>{for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);expect((await GET(req("/api/optimization/sxu-reviews"))).status).toBe(401);expect((await GET(req("/api/optimization/sxu-reviews",{headers:{...headers,origin:"https://evil.invalid"}}))).status).toBe(403);expect(store.list).not.toHaveBeenCalled();});
 it("accepts authorized local reads and never returns credentials",async()=>{for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);const response=await GET(req("/api/optimization/sxu-reviews",{headers}));expect(response.status).toBe(200);expect(await response.text()).not.toContain("fixture");expect(store.list).toHaveBeenCalledOnce();});
 it("rejects malformed writes without calling the store",async()=>{for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);const response=await POST(req("/api/optimization/sxu-reviews",{method:"POST",headers:{...headers,"content-type":"application/json"},body:"{}"}));expect(response.status).toBe(400);expect(store.append).not.toHaveBeenCalled();});
});

it("freshly reanalyzes a v2 artifact through the v2 model before authenticated storage",async()=>{
  const {default:vector}=await import("../../../../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json");
  for(const [key,value] of Object.entries(env))vi.stubEnv(key,value);vi.stubEnv("SOURCES_USES_API_TOKEN","test-token");vi.stubEnv("NODE_ENV","test");
  const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(vector.result)));vi.stubGlobal("fetch",fetch);
  store.append.mockImplementationOnce(async(_config,_credentials,artifact,_draft,_key,reanalyze)=>{
    const fresh=await reanalyze(artifact.request);expect(fresh).toEqual(vector.result);
    return {created:true,record:{model_version:"sxu-continuous-lp/2"}};
  });
  const response=await POST(req("/api/optimization/sxu-reviews",{method:"POST",headers:{...headers,"content-type":"application/json","idempotency-key":"fixture-lane-123"},body:JSON.stringify({artifact:{request:vector.request,result:vector.result},draft:{disposition:"NEEDS_CHANGES",reason:"Review fictional plan"}})}));
  expect(response.status).toBe(201);expect(String(fetch.mock.calls[0][0])).toContain("/v2/analyze");
  vi.unstubAllGlobals();
});
