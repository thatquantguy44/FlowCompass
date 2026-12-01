import { parseUniqueJson } from "@/data/sourcesUses";
import { assertDecisionRequest, verifyDecisionResponse } from "@/lib/sourcesUsesDecisionLab";
import { json } from "./http";
const fail=(status:number,code:string)=>json({code},{status,headers:{"cache-control":"no-store"}});

export async function proxyDecisionLab(request:Request) {
  const production=process.env.NODE_ENV==="production"||process.env.VERCEL_ENV==="production";
  if(production&&(process.env.SXU_PRODUCTION_ENABLED!=="true"||process.env.SXU_TRUSTED_ACCESS_BOUNDARY!=="true"||process.env.SXU_DECISION_ENABLED!=="true"))return fail(503,"SXU_PRODUCTION_DISABLED");
  const token=process.env.SOURCES_USES_API_TOKEN?.trim();if(!token)return fail(503,"SXU_TOKEN_MISSING");
  if(request.headers.has("origin")&&request.headers.get("origin")!==new URL(request.url).origin)return fail(403,"CROSS_ORIGIN_DENIED");
  let input;
  try{const bytes=await request.arrayBuffer();if(bytes.byteLength>524288)return fail(413,"REQUEST_TOO_LARGE");input=await assertDecisionRequest(parseUniqueJson(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));}catch{return fail(422,"DECISION_CONTRACT_INVALID");}
  try{
    const url=new URL(process.env.SOURCES_USES_API_URL||"http://127.0.0.1:8015");if(!["http:","https:"].includes(url.protocol))return fail(503,"SXU_URL_INVALID");
    const upstream=await fetch(new URL("/v1/decision",url),{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.any([request.signal,AbortSignal.timeout(25000)]),redirect:"error"});
    if(!upstream.ok)return fail([413,422,429,503,504].includes(upstream.status)?upstream.status:502,"DECISION_SERVICE_REJECTED");
    const text=await upstream.text();if(text.length>4_000_000)return fail(502,"INVALID_SERVICE_RESPONSE");
    try{return json(await verifyDecisionResponse(input,parseUniqueJson(text)),{headers:{"cache-control":"no-store"}});}catch{return fail(502,"UNVERIFIED_DECISION_RESPONSE");}
  }catch{return fail(request.signal.aborted?499:503,"DECISION_SERVICE_UNAVAILABLE");}
}
