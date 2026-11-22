import {describe,expect,it} from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/analysis-vectors.json";
import type {AnalysisRequest} from "./sourcesUsesAnalysis";
import {appendReview,buildReview,readReviews,type ReviewDraft,type ReviewStorage} from "./sourcesUsesReview";

const artifact={request:vectors[0].request as AnalysisRequest,result:vectors[0].result};
const draft:ReviewDraft={reviewer:"Analyst A",disposition:"APPROVE",reason:"Reviewed the proposed funding movements."};
const now=new Date("2026-11-13T16:00:00Z");
function memory():ReviewStorage & {raw:()=>string|null} {let value:string|null=null;return {getItem:()=>value,setItem:(_key,v)=>{value=v;},raw:()=>value};}
const immediate=async<T>(fn:()=>Promise<T>)=>fn();

describe("SXU local plan review",()=>{
  it("binds reviewer, comparison, baseline, proposed plan and data/model identity",async()=>{
    const r=await buildReview(artifact,draft,now,null);
    expect(r).toMatchObject({schema_version:"sxu-plan-review/1",reviewer_claim:"Analyst A",disposition:"APPROVE",reviewed_at:"2026-11-13T16:00:00.000Z",identity_authenticated:false,clock_authenticated:false,source_mode:"USER_INPUT",previous_hash:null});
    expect(r.analysis_hash).toBe(vectors[0].result.analysis.analysis_hash);expect(r.proposed_plan_hash).toMatch(/^[a-f0-9]{64}$/);expect(r.baseline_hash).toMatch(/^[a-f0-9]{64}$/);
  });
  it("changes its hash when the reason, reviewer or disposition changes",async()=>{
    const a=await buildReview(artifact,draft,now,null),b=await buildReview(artifact,{...draft,reason:"Different reason"},now,null),c=await buildReview(artifact,{...draft,reviewer:"Analyst B"},now,null);
    expect(a.record_hash).not.toBe(b.record_hash);expect(a.record_hash).not.toBe(c.record_hash);
  });
  it.each(["reviewer","reason","disposition"])("rejects invalid %s",async field=>{
    const d={...draft};if(field==="reviewer")d.reviewer="  ";if(field==="reason")d.reason="";if(field==="disposition")(d as {disposition:string}).disposition="EXECUTE";
    await expect(buildReview(artifact,d,now,null)).rejects.toThrow();
  });
  it("rejects altered analysis, an invalid baseline and approval of incomplete evidence",async()=>{
    const bad=structuredClone(artifact);bad.result.analysis.comparison.net_savings_horizon=999;
    await expect(buildReview(bad,draft,now,null)).rejects.toThrow();
    const missing={request:vectors[1].request as AnalysisRequest,result:vectors[1].result};
    await expect(buildReview(missing,draft,now,null)).rejects.toThrow();
    const sim={request:vectors[6].request as AnalysisRequest,result:vectors[6].result};
    await expect(buildReview(sim,draft,now,null)).rejects.toThrow();
  });
  it("appends a hash-linked history without deleting earlier records",async()=>{
    const store=memory(),a=await appendReview(artifact,draft,now,store,immediate),b=await appendReview(artifact,{...draft,disposition:"NEEDS_CHANGES"},now,store,immediate);
    expect(b.previous_hash).toBe(a.record_hash);expect(await readReviews(store)).toEqual([a,b]);
  });
  it("does not silently accept altered or malformed history",async()=>{
    const store=memory();await appendReview(artifact,draft,now,store,immediate);
    const value=JSON.parse(store.raw()!);value.records[0].reason="altered";store.setItem("",JSON.stringify(value));
    await expect(readReviews(store)).rejects.toThrow(/history/i);
    store.setItem("","broken");await expect(readReviews(store)).rejects.toThrow(/history/i);
  });
  it("leaves the history untouched when input changes before the lock is acquired",async()=>{
    const store=memory();await expect(appendReview(artifact,draft,now,store,immediate,()=>false)).rejects.toThrow(/changed/i);expect(store.raw()).toBeNull();
  });
  it("serializes cooperating concurrent appends without losing a record",async()=>{
    const store=memory();let pending=Promise.resolve();const lock=<T,>(fn:()=>Promise<T>)=>{const run=pending.then(fn);pending=run.then(()=>{},()=>{});return run;};
    const [a,b]=await Promise.all([appendReview(artifact,draft,now,store,lock),appendReview(artifact,{...draft,reviewer:"Analyst B"},now,store,lock)]);
    expect((await readReviews(store))).toEqual([a,b]);expect(b.previous_hash).toBe(a.record_hash);
  });
});

it("produces the same review when evidence records are reordered",async()=>{
  const reordered=structuredClone(artifact);reordered.request.context.sources.reverse();reordered.request.context.uses.reverse();reordered.request.context.compatibility.reverse();
  const [a,b]=await Promise.all([buildReview(artifact,draft,now,null),buildReview(reordered,draft,now,null)]);
  expect(a.record_hash).toBe(b.record_hash);expect(a.baseline_hash).toBe(b.baseline_hash);
});

it("allows a declared request for changes on SIM evidence while preserving its label",async()=>{
  const sim={request:vectors[6].request as AnalysisRequest,result:vectors[6].result};
  const r=await buildReview(sim,{...draft,disposition:"NEEDS_CHANGES"},now,null);expect(r.source_mode).toBe("MIXED");expect(r.evidence_summary).toBe("INCOMPLETE_OR_CONFLICTING");
});

it("does not approve terms that have expired by the review time",async()=>{
  await expect(buildReview(artifact,draft,new Date("2026-11-14T13:00:00Z"),null)).rejects.toThrow(/expiry/i);
});

it("does not write if the inputs change while the review hash is being calculated",async()=>{
  const store=memory();let checks=0;
  await expect(appendReview(artifact,draft,now,store,immediate,()=>++checks===1)).rejects.toThrow(/changed/i);expect(store.raw()).toBeNull();
});

it("surfaces storage write failure without inventing a saved review",async()=>{
  const store:ReviewStorage={getItem:()=>null,setItem:()=>{throw new Error("storage full");}};
  await expect(appendReview(artifact,draft,now,store,immediate)).rejects.toThrow(/storage full/i);
});

it("does not truncate local history when its explicit capacity is reached",async()=>{
  const store=memory(),records=[];let previous:string|null=null;
  for(let i=0;i<100;i++){const r=await buildReview(artifact,{...draft,reviewer:`Analyst ${i}`},now,previous);records.push(r);previous=r.record_hash;}
  store.setItem("",JSON.stringify({schema_version:"sxu-local-review-history/1",records}));const before=store.raw();
  await expect(appendReview(artifact,draft,now,store,immediate)).rejects.toThrow(/full/i);expect(store.raw()).toBe(before);
});

it("rejects an internally contradictory local approval even if its hash is recomputed",async()=>{
  const {canonicalHash}=await import("./sourcesUsesContract"),store=memory();await appendReview(artifact,draft,now,store,immediate);
  const value=JSON.parse(store.raw()!);value.records[0].source_mode="SIM";
  const {record_hash:_old,...core}=value.records[0];value.records[0].record_hash=await canonicalHash(core);store.setItem("",JSON.stringify(value));
  await expect(readReviews(store)).rejects.toThrow(/history/i);
});

it("links v1 and v2 reviews without dropping lane-cost identity",async()=>{
  const {default:lane}=await import("../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json");
  const v2={request:lane.request as import("./sourcesUsesAnalysis").LaneAnalysisRequest,result:lane.result};
  const store=memory(),first=await appendReview(artifact,draft,now,store,immediate);
  const second=await appendReview(v2,draft,now,store,immediate);
  expect(second.model_version).toBe("sxu-continuous-lp/2");
  expect(second.configuration_hash).toBe(v2.request.solve_request.configuration_hash);
  expect(second.previous_hash).toBe(first.record_hash);
  expect(await readReviews(store)).toEqual([first,second]);
  const tampered=structuredClone(v2);tampered.result.analysis.comparison.proposed_cost_annual=0;
  await expect(buildReview(tampered,draft,now,null)).rejects.toThrow();
});
