import { json } from "@/lib/server/http";
import { localReviewConfig, type ReviewCredentials } from "@/lib/server/sxuReviewDatabase";
import { appendAuthenticatedReview, listAuthenticatedReviews } from "@/lib/server/sxuReviewStore";
import { parseUniqueJson } from "@/data/sourcesUses";
import { proxyLaneCosts, proxySourcesUses } from "@/lib/server/sourcesUsesProxy";
import type { ReviewArtifact } from "@/lib/sourcesUsesReview";
import type { AuthenticatedReviewDraft } from "@/lib/server/sxuReviewCore";

export const runtime="nodejs";
const response=(body:unknown,status=200)=>json(body,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
function guard(request:Request) {
  const config=localReviewConfig();if(!config)return {error:response({code:"LOCAL_REVIEW_UNAVAILABLE"},503)};
  const peer=(request as unknown as Record<symbol,unknown>)[Symbol.for("market-terminal.peer-address")];
  if(!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(String(peer)))return {error:response({code:"LOCAL_ONLY"},403)};
  if(request.headers.has("origin")&&request.headers.get("origin")!==new URL(request.url).origin)return {error:response({code:"CROSS_ORIGIN_DENIED"},403)};
  const match=/^Basic ([A-Za-z0-9+/]+={0,2})$/.exec(request.headers.get("authorization")??"");
  if(!match||match[1].length>1024)return {error:response({code:"REVIEW_AUTH_REQUIRED"},401)};
  let text="";try{text=Buffer.from(match[1],"base64").toString("utf8");}catch{return {error:response({code:"REVIEW_AUTH_REQUIRED"},401)};}
  const separator=text.indexOf(":");if(separator<1||separator===text.length-1)return {error:response({code:"REVIEW_AUTH_REQUIRED"},401)};
  const credentials:ReviewCredentials={user:text.slice(0,separator),password:text.slice(separator+1)};
  return {config,credentials};
}
export async function GET(request:Request) {
  const allowed=guard(request);if(allowed.error)return allowed.error;
  try{return response({schema_version:"sxu-postgres-review-history/1",records:await listAuthenticatedReviews(allowed.config!,allowed.credentials!)});}
  catch{return response({code:"REVIEW_AUTH_OR_STORE_UNAVAILABLE"},401);}
}
export async function POST(request:Request) {
  const allowed=guard(request);if(allowed.error)return allowed.error;
  const idempotencyKey=request.headers.get("idempotency-key")??"";
  if(!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)||!(request.headers.get("content-type")??"").toLowerCase().startsWith("application/json"))return response({code:"REVIEW_INPUT_INVALID"},400);
  let value:unknown;try{const text=await request.text();if(text.length>524288)throw new Error();value=parseUniqueJson(text);}catch{return response({code:"REVIEW_INPUT_INVALID"},400);}
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).sort().join(",")!=="artifact,draft")return response({code:"REVIEW_INPUT_INVALID"},400);
  const {artifact,draft}=value as {artifact:ReviewArtifact;draft:AuthenticatedReviewDraft};
  if(!draft||typeof draft!=="object"||Object.keys(draft).sort().join(",")!=="disposition,reason"||typeof draft.reason!=="string"||draft.reason.length>2000||!draft.reason.trim()||!["APPROVE","NEEDS_CHANGES","REJECT"].includes(draft.disposition)||!artifact?.request||!artifact?.result)return response({code:"REVIEW_INPUT_INVALID"},400);
  try{
    const result=await appendAuthenticatedReview(allowed.config!,allowed.credentials!,artifact,draft,idempotencyKey,async input=>{
      const local=new Request(new URL("/api/sources-uses/analyze",request.url),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input),signal:request.signal});
      const verified=input.api_schema_version === "sxu-analysis/2" ? await proxyLaneCosts(local,"analyze") : await proxySourcesUses(local,"analyze");if(!verified.ok)throw new Error("Fresh solve unavailable.");return verified.json();
    });
    return response(result,result.created?201:200);
  }catch{return response({code:"REVIEW_NOT_SAVED",message:"Authentication, verification, or review storage failed. No new review is claimed."},409);}
}
