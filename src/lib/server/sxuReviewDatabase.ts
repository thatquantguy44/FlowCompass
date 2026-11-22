import { createRequire } from "node:module";
const requireFromRuntime=createRequire(import.meta.url);
type Env=Record<string,string|undefined>;
export interface ReviewPgClient {connection:{on(name:string,fn:()=>void):unknown;emit(name:string,error:Error):unknown};_handleAuthCleartextPassword():void;_handleAuthMD5Password():void;connect():Promise<unknown>;query(sql:string,params?:unknown[]):Promise<{rows:any[];rowCount?:number|null}>;end():Promise<unknown>}
export type ReviewPgFactory=(config:Record<string,unknown>)=>ReviewPgClient;
export interface LocalReviewConfig {host:string;database:string;port:number;writerUser:string;writerPassword:string}
export interface ReviewCredentials {user:string;password:string}
const name=/^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$/;
const safe=(value:unknown,max:number)=>typeof value==="string"&&value.length>0&&value.length<=max&&!value.includes("\0");
export function localReviewConfig(env:Env=process.env):LocalReviewConfig|null {
  if(env.SXU_LOCAL_REVIEW_ENABLED!=="true"||env.SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY!=="true"||env.NODE_ENV==="production"||env.VERCEL_ENV==="production"||env.PGOPTIONS)return null;
  const host=env.SXU_REVIEW_DB_HOST??"127.0.0.1",database=env.SXU_REVIEW_DB_NAME??"",writerUser=env.SXU_REVIEW_WRITER_USER??"",writerPassword=env.SXU_REVIEW_WRITER_PASSWORD??"",port=Number(env.SXU_REVIEW_DB_PORT??"5432");
  if(!["127.0.0.1","::1"].includes(host)||!name.test(database)||!name.test(writerUser)||writerUser==="sxu_reviewers"||!safe(writerPassword,512)||!Number.isInteger(port)||port<1||port>65535)return null;
  return {host,database,port,writerUser,writerPassword};
}
function makeClient(config:Record<string,unknown>):ReviewPgClient {const metadata=requireFromRuntime("pg/package.json") as {version?:string};if(metadata.version!=="8.13.1")throw new Error("Unsupported PostgreSQL driver version.");const pg=requireFromRuntime("pg");return new pg.Client(config) as ReviewPgClient;}
const reviewerSql=`SELECT session_user::text AS actor, current_user::text AS current_actor,
 r.rolsuper AS superuser,r.rolcreatedb AS createdb,r.rolcreaterole AS createrole,r.rolreplication AS replication,r.rolbypassrls AS bypassrls,
 EXISTS (SELECT 1 FROM pg_catalog.pg_roles privileged WHERE (privileged.rolsuper OR privileged.rolcreatedb OR privileged.rolcreaterole OR privileged.rolreplication OR privileged.rolbypassrls) AND pg_has_role(session_user,privileged.oid,'MEMBER')) AS privileged_member,
 pg_has_role(session_user,'sxu_reviewers','MEMBER') AS allowed,
 (pg_has_role(session_user,'sxu_review_writer','MEMBER') OR has_database_privilege(session_user,current_database(),'CREATE') OR
  has_schema_privilege(session_user,'sxu_review','CREATE') OR
  has_table_privilege(session_user,'sxu_review.reviews','INSERT') OR has_any_column_privilege(session_user,'sxu_review.reviews','INSERT') OR has_any_column_privilege(session_user,'sxu_review.reviews','UPDATE') OR has_table_privilege(session_user,'sxu_review.reviews','UPDATE') OR
  has_table_privilege(session_user,'sxu_review.reviews','DELETE') OR has_table_privilege(session_user,'sxu_review.reviews','TRUNCATE')) AS can_write
 FROM pg_catalog.pg_roles r WHERE r.rolname=session_user`;
export async function connectScram(config:LocalReviewConfig,credentials:ReviewCredentials,factory:ReviewPgFactory=makeClient):Promise<ReviewPgClient> {
  if(!name.test(credentials.user)||!safe(credentials.password,512))throw new Error("PostgreSQL authentication failed.");
  const client=factory({host:config.host,port:config.port,database:config.database,user:credentials.user,password:credentials.password,ssl:false,connectionTimeoutMillis:3000,statement_timeout:5000,query_timeout:6000,application_name:"sxu-local-review"});
  // pg normally sends cleartext/MD5 responses before reporting authentication
  // success. Refuse those challenges before it can send a reviewer password.
  // These pinned pg 8.13.1 hooks are required; an incompatible driver fails closed.
  if(typeof client._handleAuthCleartextPassword!=="function"||typeof client._handleAuthMD5Password!=="function"||typeof client.connection.emit!=="function"){await client.end().catch(()=>{});throw new Error("Unsupported PostgreSQL driver authentication boundary.");}
  const rejectWeakAuth=()=>{client.connection.emit("error",new Error("SCRAM required"));};
  client._handleAuthCleartextPassword=rejectWeakAuth;client._handleAuthMD5Password=rejectWeakAuth;
  let challenge=false,completed=false;
  client.connection.on("authenticationSASL",()=>{challenge=true;});client.connection.on("authenticationSASLFinal",()=>{completed=true;});
  try{await client.connect();if(!challenge||!completed)throw new Error("SCRAM required");return client;}
  catch{await client.end().catch(()=>{});throw new Error("PostgreSQL authentication failed or SCRAM is unavailable.");}
}
export async function withAuthenticatedReviewer<T>(config:LocalReviewConfig,credentials:ReviewCredentials,fn:(actor:string,client:ReviewPgClient)=>Promise<T>,factory?:ReviewPgFactory):Promise<T> {
  if(credentials.user===config.writerUser||credentials.user==="sxu_review_writer"||credentials.user==="sxu_reviewers")throw new Error("A separate reviewer login is required.");
  const client=await connectScram(config,credentials,factory);
  try{
    const actor=await revalidateReviewer(client,credentials.user);
    return await fn(actor,client);
  } finally {await client.end().catch(()=>{});}
}

export async function revalidateReviewer(client:ReviewPgClient,expected:string):Promise<string> {
  try {
    const row=(await client.query(reviewerSql)).rows[0];
    if(!row||row.actor!==expected||row.current_actor!==row.actor||row.allowed!==true||row.can_write!==false||[row.superuser,row.createdb,row.createrole,row.replication,row.bypassrls,row.privileged_member].some(flag=>flag!==false))throw new Error();
    return row.actor;
  } catch {throw new Error("PostgreSQL reviewer is not authorized.");}
}
