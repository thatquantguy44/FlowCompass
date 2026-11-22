import { describe,expect,it } from "vitest";
import vectors from "../../../contracts/sources_uses/fixtures/analysis-vectors.json";
import { analysisReport,type AnalysisRequest } from "@/lib/sourcesUsesAnalysis";
import { verifySolveResponse } from "@/lib/sourcesUsesSolver";
import { localReviewConfig } from "./sxuReviewDatabase";
import { appendAuthenticatedReview,listAuthenticatedReviews } from "./sxuReviewStore";
const port=process.env.SXU_TEST_COMPOSE_PORT,phase=process.env.SXU_TEST_COMPOSE_PHASE;
const config=localReviewConfig({SXU_LOCAL_REVIEW_ENABLED:"true",SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY:"true",SXU_REVIEW_DB_HOST:"127.0.0.1",SXU_REVIEW_DB_PORT:port,SXU_REVIEW_DB_NAME:"sxu_compose_test",SXU_REVIEW_WRITER_USER:process.env.SXU_TEST_COMPOSE_WRITER_USER,SXU_REVIEW_WRITER_PASSWORD:process.env.SXU_TEST_COMPOSE_WRITER_PASSWORD});
const credentials={user:"sxu_fixture_reviewer",password:process.env.SXU_TEST_COMPOSE_REVIEWER_PASSWORD??""};
async function artifact(){
 const request=structuredClone(vectors[0].request) as AnalysisRequest,now=Date.now(),iso=(offset:number)=>new Date(now+offset).toISOString();
 request.context.as_of=iso(-3600000);request.context.baseline!.as_of=request.context.as_of;
 const evidence=[...request.context.sources.flatMap(row=>[row.capacity,row.rate]),...request.context.uses.map(row=>row.obligation),...request.context.compatibility.map(row=>row.evidence)];
 for(const item of evidence)if(item){item.effective_at=iso(-7200000);item.captured_at=iso(-5400000);item.expires_at=iso(86400000);}
 const solve=await verifySolveResponse(request.solve_request,vectors[0].result.solve);
 return {request,result:{solve,analysis:await analysisReport(request,solve)}};
}
describe.skipIf(!port)("environment-configured local review database",()=>{
 it("authenticates the configured reviewer and preserves records across a container restart",async()=>{
  expect(config).not.toBeNull();
  if(phase==="write"){
   const book=await artifact();
   const out=await appendAuthenticatedReview(config!,credentials,book,{disposition:"NEEDS_CHANGES",reason:"Fictional persistent compose review"},"compose-fixture-key",async()=>book.result);
   expect(out.created).toBe(true);expect(out.record.reviewer_id).toBe(credentials.user);
   await expect(listAuthenticatedReviews(config!,{...credentials,password:"wrong"})).rejects.toThrow();
  }else if(phase==="read"){
   const rows=await listAuthenticatedReviews(config!,credentials);
   expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({reviewer_id:credentials.user,reason:"Fictional persistent compose review",authentication:"POSTGRES_SCRAM"});
  }else throw new Error("Compose qualification phase required.");
 });
});
