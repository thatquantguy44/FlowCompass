import { describe,expect,it } from "vitest";
import { createRequire } from "node:module";
import vectors from "../../../contracts/sources_uses/fixtures/analysis-vectors.json";
import { analysisReport, type AnalysisRequest } from "@/lib/sourcesUsesAnalysis";
import { verifySolveResponse } from "@/lib/sourcesUsesSolver";
import { appendAuthenticatedReview,listAuthenticatedReviews } from "./sxuReviewStore";
import { localReviewConfig } from "./sxuReviewDatabase";
const port=process.env.SXU_TEST_REVIEW_PG_PORT;
const config=localReviewConfig({SXU_LOCAL_REVIEW_ENABLED:"true",SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY:"true",SXU_REVIEW_DB_PORT:port,SXU_REVIEW_DB_NAME:"sxu_review_test",SXU_REVIEW_WRITER_USER:"sxu_review_writer",SXU_REVIEW_WRITER_PASSWORD:"fixture_writer_only"});
const credentials={user:"sxu_test_analyst",password:"fixture_reviewer_only"};
async function example(){
 const request=structuredClone(vectors[0].request) as AnalysisRequest;
 const now=Date.now(),iso=(offset:number)=>new Date(now+offset).toISOString();
 request.context.as_of=iso(-3600000);request.context.baseline!.as_of=request.context.as_of;
 const evidence=[...request.context.sources.flatMap(row=>[row.capacity,row.rate]),...request.context.uses.map(row=>row.obligation),...request.context.compatibility.map(row=>row.evidence)];
 for(const entry of evidence)if(entry){entry.effective_at=iso(-7200000);entry.captured_at=iso(-5400000);entry.expires_at=iso(86400000);}
 const solve=await verifySolveResponse(request.solve_request,vectors[0].result.solve),analysis=await analysisReport(request,solve);
 return {request,result:{solve,analysis}};
}
describe.skipIf(!port)("local PostgreSQL review store",()=>{
 it("stores and reloads a lane-aware review in the mixed model chain",async()=>{
  const {default:vector}=await import("../../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json");
  const {verifyLaneSolveResponse}=await import("@/lib/sourcesUsesLaneCost");
  const request=structuredClone(vector.request) as import("@/lib/sourcesUsesAnalysis").LaneAnalysisRequest;
  const now=Date.now(),iso=(offset:number)=>new Date(now+offset).toISOString();
  request.context.as_of=iso(-3600000);request.context.baseline!.as_of=request.context.as_of;
  for(const evidence of [...request.context.sources.flatMap(row=>[row.capacity,row.rate]),...request.context.uses.map(row=>row.obligation),...request.context.compatibility.map(row=>row.evidence)])if(evidence){evidence.effective_at=iso(-7200000);evidence.captured_at=iso(-5400000);evidence.expires_at=iso(86400000);}
  const solve=await verifyLaneSolveResponse(request.solve_request,vector.result.solve),analysis=await analysisReport(request,solve);
  const artifact={request,result:{solve,analysis}},before=await listAuthenticatedReviews(config!,credentials);
  const saved=await appendAuthenticatedReview(config!,credentials,artifact,{disposition:"APPROVE",reason:"Fictional lane-cost qualification"},`lane-${crypto.randomUUID()}`,async()=>artifact.result);
  const after=await listAuthenticatedReviews(config!,credentials);
  expect(after).toHaveLength(before.length+1);expect(after.at(-1)).toEqual(saved.record);
  expect(saved.record.model_version).toBe("sxu-continuous-lp/2");expect(saved.record.configuration_hash).toBe(request.solve_request.configuration_hash);
  expect(saved.record.previous_hash).toBe(before.at(-1)?.record_hash??null);
 });
 it("persists authenticated records across connections and handles concurrent idempotent retries",async()=>{
  expect(config).not.toBeNull();const artifact=await example(),draft={disposition:"APPROVE" as const,reason:"Fictional qualification"},key=`fixture-${crypto.randomUUID()}`, initial=await listAuthenticatedReviews(config!,credentials);
  const run=()=>appendAuthenticatedReview(config!,credentials,artifact,draft,key,async()=>artifact.result);
  const [a,b]=await Promise.all([run(),run()]);expect([a.created,b.created].sort()).toEqual([false,true]);expect(a.record).toEqual(b.record);expect(a.record.reviewer_id).toBe("sxu_test_analyst");
  const history=await listAuthenticatedReviews(config!,credentials);expect(history).toHaveLength(initial.length+1);expect(history.at(-1)).toEqual(a.record);
  await expect(appendAuthenticatedReview(config!,credentials,artifact,{...draft,reason:"Another reason"},key,async()=>artifact.result)).rejects.toThrow(/conflicts/);
  const next=await appendAuthenticatedReview(config!,credentials,artifact,{...draft,disposition:"NEEDS_CHANGES"},`${key}-second`,async()=>artifact.result);
  expect(next.record.previous_hash).toBe(a.record.record_hash);expect(await listAuthenticatedReviews(config!,credentials)).toHaveLength(initial.length+2);
 });
 it("uses a separately configured writer with the required group privileges",async()=>{
  const alternate={...config!,writerUser:"sxu_alt_writer",writerPassword:"fixture_alt_writer"},artifact=await example();
  const result=await appendAuthenticatedReview(alternate,credentials,artifact,{disposition:"NEEDS_CHANGES",reason:"Alternate writer fixture"},`alternate-${crypto.randomUUID()}`,async()=>artifact.result);
  expect(result.created).toBe(true);expect(result.record.reviewer_id).toBe(credentials.user);
  await expect(listAuthenticatedReviews(alternate,{user:"sxu_alt_writer",password:"fixture_alt_writer"})).rejects.toThrow();
 });
 it("does not persist a substituted fresh solve",async()=>{
  const artifact=await example(),before=await listAuthenticatedReviews(config!,credentials);
  const bad={...artifact.result,solve:{...artifact.result.solve,flows:[]}};
  await expect(appendAuthenticatedReview(config!,credentials,artifact,{disposition:"NEEDS_CHANGES",reason:"Fictional"},`invalid-${crypto.randomUUID()}`,async()=>bad)).rejects.toThrow();
  expect(await listAuthenticatedReviews(config!,credentials)).toHaveLength(before.length);
 });
 it("serializes concurrent reviewers without losing records",async()=>{
  const artifact=await example(),before=await listAuthenticatedReviews(config!,credentials),other={user:"sxu_test_reviewer_b",password:"fixture_reviewer_b"};
  const [a,b]=await Promise.all([appendAuthenticatedReview(config!,credentials,artifact,{disposition:"NEEDS_CHANGES",reason:"Reviewer A"},`concurrent-a-${crypto.randomUUID()}`,async()=>artifact.result),appendAuthenticatedReview(config!,other,artifact,{disposition:"NEEDS_CHANGES",reason:"Reviewer B"},`concurrent-b-${crypto.randomUUID()}`,async()=>artifact.result)]);
  const after=await listAuthenticatedReviews(config!,credentials);expect(after).toHaveLength(before.length+2);expect(new Set(after.slice(-2).map(row=>row.reviewer_id))).toEqual(new Set([a.record.reviewer_id,b.record.reviewer_id]));expect(after.at(-1)!.previous_hash).toBe(after.at(-2)!.record_hash);
 });
 it("database privileges prevent direct reviewer writes and writer edits",async()=>{
  const pg=createRequire(import.meta.url)("pg");
  for(const [user,password,sql] of [["sxu_test_analyst","fixture_reviewer_only","DELETE FROM sxu_review.reviews"],["sxu_test_analyst","fixture_reviewer_only","INSERT INTO sxu_review.reviews DEFAULT VALUES"],["sxu_review_writer","fixture_writer_only","UPDATE sxu_review.reviews SET reviewer_id=reviewer_id"],["sxu_review_writer","fixture_writer_only","TRUNCATE sxu_review.reviews"]]){
   const client=new pg.Client({host:"127.0.0.1",port:Number(port),database:"sxu_review_test",user,password});await client.connect();try{await expect(client.query(sql)).rejects.toMatchObject({code:"42501"});}finally{await client.end();}
  }
 });
 it("rechecks reviewer membership after the fresh solve and does not write after revocation",async()=>{
  const pg=createRequire(import.meta.url)("pg"),admin=new pg.Client({host:"127.0.0.1",port:Number(port),database:"sxu_review_test",user:"postgres",password:"fixture_only_admin"});await admin.connect();
  const before=await listAuthenticatedReviews(config!,credentials),artifact=await example();
  try{await expect(appendAuthenticatedReview(config!,credentials,artifact,{disposition:"NEEDS_CHANGES",reason:"Fictional"},`revocation-${crypto.randomUUID()}`,async()=>{await admin.query("REVOKE sxu_reviewers FROM sxu_test_analyst");return artifact.result;})).rejects.toThrow(/authorized/);}
  finally{await admin.query("GRANT sxu_reviewers TO sxu_test_analyst");await admin.end();}
  expect(await listAuthenticatedReviews(config!,credentials)).toHaveLength(before.length);
 });
 it("refuses tampered history rather than returning an altered record",async()=>{
  const pg=createRequire(import.meta.url)("pg"),admin=new pg.Client({host:"127.0.0.1",port:Number(port),database:"sxu_review_test",user:"postgres",password:"fixture_only_admin"});await admin.connect();
  const original=(await admin.query("SELECT sequence,record FROM sxu_review.reviews ORDER BY sequence DESC LIMIT 1")).rows[0];expect(original).toBeTruthy();
  try{await admin.query("UPDATE sxu_review.reviews SET record=jsonb_set(record,'{reason}',to_jsonb('tampered'::text)) WHERE sequence=$1",[original.sequence]);await expect(listAuthenticatedReviews(config!,credentials)).rejects.toThrow(/history is invalid/);}
  finally{await admin.query("UPDATE sxu_review.reviews SET record=$1::jsonb WHERE sequence=$2",[JSON.stringify(original.record),original.sequence]);await admin.end();}
 });
 it("rejects wrong passwords and users without the reviewer role",async()=>{
  await expect(listAuthenticatedReviews(config!,{...credentials,password:"wrong"})).rejects.toThrow();
  await expect(listAuthenticatedReviews(config!,{user:"sxu_test_denied",password:"fixture_denied_only"})).rejects.toThrow();
  await expect(listAuthenticatedReviews(config!,{user:"sxu_test_privileged",password:"fixture_privileged_only"})).rejects.toThrow();
 });
});
