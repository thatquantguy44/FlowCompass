import type { ReviewArtifact,ReviewDisposition } from "./sourcesUsesReview";
import type { AuthenticatedReview } from "./server/sxuReviewCore";
export interface LocalReviewerCredentials {user:string;password:string}
function auth(credentials:LocalReviewerCredentials):string {
  const bytes=new TextEncoder().encode(`${credentials.user}:${credentials.password}`);
  return `Basic ${btoa(Array.from(bytes,value=>String.fromCharCode(value)).join(""))}`;
}
export async function listPostgresReviews(credentials:LocalReviewerCredentials,signal?:AbortSignal):Promise<AuthenticatedReview[]> {
  const response=await fetch("/api/optimization/sxu-reviews",{headers:{authorization:auth(credentials)},cache:"no-store",signal});
  if(!response.ok)throw new Error("PostgreSQL review history is unavailable or authentication failed.");
  const value=await response.json();if(value.schema_version!=="sxu-postgres-review-history/1"||!Array.isArray(value.records))throw new Error("PostgreSQL review history response is invalid.");return value.records;
}
export async function savePostgresReview(credentials:LocalReviewerCredentials,artifact:ReviewArtifact,draft:{disposition:ReviewDisposition;reason:string},key:string,signal?:AbortSignal):Promise<{record:AuthenticatedReview;created:boolean}> {
  const response=await fetch("/api/optimization/sxu-reviews",{method:"POST",headers:{authorization:auth(credentials),"content-type":"application/json","idempotency-key":key},cache:"no-store",body:JSON.stringify({artifact,draft}),signal});
  if(!response.ok)throw new Error("Review not saved: authentication, fresh verification or PostgreSQL storage failed.");
  const value=await response.json();if(!value.record||typeof value.created!=="boolean"||value.record.schema_version!=="sxu-postgres-review/1")throw new Error("PostgreSQL review response is invalid.");return value;
}
