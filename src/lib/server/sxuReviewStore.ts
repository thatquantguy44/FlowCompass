import { canonicalHash } from "@/lib/sourcesUsesContract";
import type { ReviewArtifact } from "@/lib/sourcesUsesReview";
import { buildAuthenticatedReview, type AuthenticatedReview, type AuthenticatedReviewDraft } from "./sxuReviewCore";
import { connectScram, revalidateReviewer, withAuthenticatedReviewer, type LocalReviewConfig, type ReviewCredentials, type ReviewPgClient, type ReviewPgFactory } from "./sxuReviewDatabase";

const limit=1000;
const writerSql=`SELECT session_user::text AS actor,current_user::text AS current_actor,
 r.rolsuper AS superuser,r.rolcreatedb AS createdb,r.rolcreaterole AS createrole,r.rolreplication AS replication,r.rolbypassrls AS bypassrls,
 EXISTS (SELECT 1 FROM pg_catalog.pg_roles privileged WHERE (privileged.rolsuper OR privileged.rolcreatedb OR privileged.rolcreaterole OR privileged.rolreplication OR privileged.rolbypassrls) AND pg_has_role(session_user,privileged.oid,'MEMBER')) AS privileged_member,
 (has_database_privilege(session_user,current_database(),'CREATE') OR has_schema_privilege(session_user,'sxu_review','CREATE') OR
  has_table_privilege(session_user,'sxu_review.reviews','UPDATE') OR has_any_column_privilege(session_user,'sxu_review.reviews','UPDATE') OR
  has_table_privilege(session_user,'sxu_review.reviews','DELETE') OR has_table_privilege(session_user,'sxu_review.reviews','TRUNCATE') OR
  pg_has_role(session_user,'sxu_reviewers','MEMBER')) AS overprivileged,
 (has_schema_privilege(session_user,'sxu_review','USAGE') AND has_table_privilege(session_user,'sxu_review.reviews','SELECT') AND has_table_privilege(session_user,'sxu_review.reviews','INSERT')) AS permitted
 FROM pg_catalog.pg_roles r WHERE r.rolname=session_user`;
async function writer(config:LocalReviewConfig,factory?:ReviewPgFactory):Promise<ReviewPgClient> {
  const client=await connectScram(config,{user:config.writerUser,password:config.writerPassword},factory);
  try {
    const row=(await client.query(writerSql)).rows[0];
    if(!row||row.actor!==config.writerUser||row.current_actor!==row.actor||row.overprivileged!==false||row.permitted!==true||[row.superuser,row.createdb,row.createrole,row.replication,row.bypassrls,row.privileged_member].some(flag=>flag!==false))throw new Error();
    return client;
  } catch {await client.end().catch(()=>{});throw new Error("The review writer is unavailable or overprivileged.");}
}
async function verifyRows(rows:any[]):Promise<AuthenticatedReview[]> {
  if(rows.length>limit)throw new Error("Review history exceeds its supported limit.");
  let previous:string|null=null;const result:AuthenticatedReview[]=[];
  for(const row of rows){
    const value:unknown=typeof row.record==="string"?JSON.parse(row.record):row.record;
    if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Review history is invalid.");
    const record=value as AuthenticatedReview;
    const {record_hash,...core}=record;
    if(record.reviewer_id!==row.reviewer_id||record.schema_version!=="sxu-postgres-review/1"||record.authentication!=="POSTGRES_SCRAM"||record.previous_hash!==previous||typeof record_hash!=="string"||record_hash!==row.record_hash||await canonicalHash(core)!==record_hash)throw new Error("Review history is invalid.");
    result.push(record);previous=record_hash;
  }
  return result;
}
const rowsSql="SELECT reviewer_id, record_hash, record FROM sxu_review.reviews ORDER BY sequence ASC LIMIT 1001";
export async function listAuthenticatedReviews(config:LocalReviewConfig,credentials:ReviewCredentials,factory?:ReviewPgFactory) {
  return withAuthenticatedReviewer(config,credentials,async(_actor,reviewer)=>verifyRows((await reviewer.query(rowsSql)).rows),factory);
}
export async function appendAuthenticatedReview(config:LocalReviewConfig,credentials:ReviewCredentials,artifact:ReviewArtifact,draft:AuthenticatedReviewDraft,idempotencyKey:string,reanalyze:(request:ReviewArtifact["request"])=>Promise<unknown>,factory?:ReviewPgFactory) {
  if(typeof idempotencyKey!=="string"||!(/^[A-Za-z0-9._:-]{8,128}$/).test(idempotencyKey))throw new Error("A valid idempotency key is required.");
  return withAuthenticatedReviewer(config,credentials,async (actor,reviewer)=>{
    const fingerprint=await canonicalHash({artifact,draft});
    const fresh=await reanalyze(artifact.request);
    await revalidateReviewer(reviewer,actor);
    const db=await writer(config,factory);
    let begun=false;
    try{
      await db.query("BEGIN");begun=true;
      await db.query("SELECT pg_advisory_xact_lock(193720381,193720382)");
      const history=await verifyRows((await db.query(rowsSql)).rows);
      const existing=(await db.query("SELECT request_fingerprint, record FROM sxu_review.reviews WHERE reviewer_id=$1 AND idempotency_key=$2",[actor,idempotencyKey])).rows[0];
      if(existing){if(existing.request_fingerprint!==fingerprint)throw new Error("Idempotency key conflicts with another review.");const found=history.find(row=>row.record_hash===existing.record?.record_hash);if(!found)throw new Error("Review history is invalid.");await db.query("COMMIT");begun=false;return {record:found,created:false};}
      if(history.length>=limit)throw new Error("Review history is full; export it before creating another archive.");
      const clock=(await db.query("SELECT clock_timestamp() AS recorded_at")).rows[0]?.recorded_at;
      const now=clock instanceof Date?clock:new Date(clock);
      const record=await buildAuthenticatedReview(artifact,fresh,draft,actor,now,history.at(-1)?.record_hash??null);
      await revalidateReviewer(reviewer,actor);
      await db.query("INSERT INTO sxu_review.reviews (reviewer_id,idempotency_key,request_fingerprint,record_hash,record) VALUES ($1,$2,$3,$4,$5::jsonb)",[actor,idempotencyKey,fingerprint,record.record_hash,JSON.stringify(record)]);
      await db.query("COMMIT");begun=false;return {record,created:true};
    }catch(error){if(begun)await db.query("ROLLBACK").catch(()=>{});throw error;}
    finally{await db.end().catch(()=>{});}
  },factory);
}
