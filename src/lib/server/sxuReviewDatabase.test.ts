import {describe,expect,it,vi} from "vitest";
import { createServer } from "node:net";
import { connectScram, localReviewConfig, withAuthenticatedReviewer, type ReviewPgClient } from "./sxuReviewDatabase";
const env={SXU_LOCAL_REVIEW_ENABLED:"true",SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY:"true",SXU_REVIEW_DB_NAME:"review_test",SXU_REVIEW_DB_PORT:"5432",SXU_REVIEW_WRITER_USER:"sxu_review_writer",SXU_REVIEW_WRITER_PASSWORD:"secret-fixture"};
function client({scram=true,allowed=true,canWrite=false,superuser=false}={}) {
 const listeners=new Map<string,()=>void>();
 const c={connection:{on:(name:string,fn:()=>void)=>{listeners.set(name,fn);},emit:vi.fn()},_handleAuthCleartextPassword:vi.fn(),_handleAuthMD5Password:vi.fn(),connect:vi.fn(async()=>{if(scram){listeners.get("authenticationSASL")?.();listeners.get("authenticationSASLFinal")?.();}}),query:vi.fn(async()=>({rows:[{actor:"analyst",current_actor:"analyst",allowed,superuser,createdb:false,createrole:false,replication:false,bypassrls:false,privileged_member:false,can_write:canWrite}]})),end:vi.fn(async()=>{})};return c as unknown as ReviewPgClient;
}
describe("local PostgreSQL reviewer authentication",()=>{
 it("defaults off, requires an explicitly asserted loopback boundary and refuses production",()=>{
  expect(localReviewConfig({})).toBeNull();expect(localReviewConfig({...env,SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY:""})).toBeNull();expect(localReviewConfig({...env,NODE_ENV:"production"})).toBeNull();expect(localReviewConfig(env)).not.toBeNull();
 });
 it("accepts configured loopback hosts and a separate writer login",()=>{
  expect(localReviewConfig({...env,SXU_REVIEW_DB_HOST:"127.0.0.1",SXU_REVIEW_WRITER_USER:"custom_writer"})).toMatchObject({host:"127.0.0.1",writerUser:"custom_writer"});
  expect(localReviewConfig({...env,SXU_REVIEW_DB_HOST:"::1"})).toMatchObject({host:"::1"});
  expect(localReviewConfig({...env,SXU_REVIEW_DB_HOST:"192.0.2.1"})).toBeNull();
  expect(localReviewConfig({...env,SXU_REVIEW_DB_HOST:"localhost"})).toBeNull();
  expect(localReviewConfig({...env,SXU_REVIEW_WRITER_USER:"sxu_reviewers"})).toBeNull();
 });
 it("authenticates an individual SCRAM login and closes its connection",async()=>{
  const c=client();const result=await withAuthenticatedReviewer(localReviewConfig(env)!,{user:"analyst",password:"fixture"},async actor=>actor,()=>c);
  expect(result).toBe("analyst");expect(c.end).toHaveBeenCalled();
 });
 it.each([{scram:false},{allowed:false},{canWrite:true},{superuser:true}])("rejects trust auth, missing grants, direct writes and privileged users",async opts=>{
  const c=client(opts);let called=false;await expect(withAuthenticatedReviewer(localReviewConfig(env)!,{user:"analyst",password:"fixture"},async()=>{called=true;},()=>c)).rejects.toThrow();expect(called).toBe(false);expect(c.end).toHaveBeenCalled();
 });
 it("fails closed if the installed driver cannot intercept weak authentication",async()=>{
  const c=client();(c as Partial<ReviewPgClient>)._handleAuthCleartextPassword=undefined;
  await expect(connectScram(localReviewConfig(env)!,{user:"analyst",password:"fixture"},()=>c)).rejects.toThrow(/driver/);expect(c.connect).not.toHaveBeenCalled();expect(c.end).toHaveBeenCalled();
 });
 it("rejects a reviewer impersonating the service writer",async()=>{
  await expect(withAuthenticatedReviewer(localReviewConfig(env)!,{user:"sxu_review_writer",password:"fixture"},async()=>true,()=>client())).rejects.toThrow();
 });
});

it.skipIf(!process.env.SXU_TEST_REVIEW_TRUST_PG_PORT)("rejects a real PostgreSQL server that accepts trust authentication",async()=>{
 const port=Number(process.env.SXU_TEST_REVIEW_TRUST_PG_PORT);
 const config={host:"127.0.0.1",database:"postgres",port,writerUser:"sxu_review_writer",writerPassword:"fixture"};
 await expect(withAuthenticatedReviewer(config,{user:"postgres",password:"arbitrary"},async()=>true)).rejects.toThrow(/SCRAM/);
});


it.each([["cleartext",Buffer.from([0x52,0,0,0,8,0,0,0,3])],["MD5",Buffer.from([0x52,0,0,0,12,0,0,0,5,1,2,3,4])]])("never sends a password to a server requesting %s authentication",async(_mode,challenge)=>{
 let receivedAfterStartup=Buffer.alloc(0),first=true;
 const server=createServer(socket=>socket.on("data",data=>{if(first){first=false;socket.write(challenge);}else{receivedAfterStartup=Buffer.concat([receivedAfterStartup,data]);socket.destroy();}}));
 await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
 const address=server.address();if(!address||typeof address==="string")throw new Error("No local port");
 try{await expect(connectScram({host:"127.0.0.1",database:"review_test",port:address.port,writerUser:"sxu_review_writer",writerPassword:"fixture"},{user:"analyst",password:"fixture_sensitive"})).rejects.toThrow();expect(receivedAfterStartup.includes(Buffer.from("fixture_sensitive"))).toBe(false);if(receivedAfterStartup.byteLength)expect(receivedAfterStartup[0]).toBe(0x58);}
 finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
