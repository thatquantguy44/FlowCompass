import {afterEach,describe,expect,it,vi} from "vitest";
import { listPostgresReviews,savePostgresReview } from "./sourcesUsesReviewClient";
afterEach(()=>vi.unstubAllGlobals());
describe("local PostgreSQL review client",()=>{
 it("sends credentials only in the request header and retains no local copy",async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({schema_version:"sxu-postgres-review-history/1",records:[]}),{status:200}));vi.stubGlobal("fetch",fetcher);
  expect(await listPostgresReviews({user:"analyst",password:"fixture"})).toEqual([]);
  const [url,options]=fetcher.mock.calls[0] as unknown as [string,RequestInit];expect(url).toBe("/api/optimization/sxu-reviews");expect((options.headers as Record<string,string>).authorization).toBe(`Basic ${btoa("analyst:fixture")}`);expect(options.cache).toBe("no-store");
 });
 it("sends an idempotency key and does not add a client reviewer name",async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({record:{schema_version:"sxu-postgres-review/1",reviewer_id:"analyst"},created:true}),{status:201}));vi.stubGlobal("fetch",fetcher);
  const artifact={request:{},result:{}} as never;await savePostgresReview({user:"analyst",password:"fixture"},artifact,{disposition:"NEEDS_CHANGES",reason:"Review"},"fixture-key-123");
  const options=(fetcher.mock.calls[0] as unknown as [string,RequestInit])[1];expect((options.headers as Record<string,string>)["idempotency-key"]).toBe("fixture-key-123");expect(JSON.parse(options.body as string)).toEqual({artifact,draft:{disposition:"NEEDS_CHANGES",reason:"Review"}});
 });
 it("does not leak server error bodies or credentials",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("fixture password",{status:401})));
  await expect(listPostgresReviews({user:"analyst",password:"fixture"})).rejects.toThrow("PostgreSQL review history is unavailable or authentication failed.");
 });
});
