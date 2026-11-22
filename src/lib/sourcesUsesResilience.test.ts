import { describe,expect,it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/resilience-vectors.json";
import { assertResilienceRequest,verifyResilienceResponse,type ResilienceRequest } from "./sourcesUsesResilience";

describe("SXU rollover cross-language equivalence",()=>{
  it.each(vectors)("independently verifies Python $name",async({request,result})=>{
    const payload=request as ResilienceRequest;assertResilienceRequest(payload);
    const checked=await verifyResilienceResponse(payload,result);
    expect(checked.resilience.resilience_hash).toBe(result.resilience.resilience_hash);
    expect(checked.resilience.sources).toEqual(result.resilience.sources);
    expect(checked.resilience.qualification).toBe(result.resilience.qualification);
  });
  it.each(["maturity","capacity","scenario","hash"])("rejects altered %s",async(field)=>{
    const {request,result}=structuredClone(vectors[0]);
    if(field==="maturity")result.resilience.sources[0].maturity_date="2026-12-01";
    if(field==="capacity")result.resilience.totals.capacity+=1;
    if(field==="scenario")result.resilience.scenario!.result.totals!.funding_cost_annual=0;
    if(field==="hash")result.resilience.resilience_hash="0".repeat(64);
    await expect(verifyResilienceResponse(request as ResilienceRequest,result)).rejects.toThrow();
  });
  it.each(["source","fraction","duplicate","horizon"])("rejects invalid %s selection",field=>{
    const payload=structuredClone(vectors[0].request) as ResilienceRequest;
    if(field==="source")payload.source_ids=["S2"];
    if(field==="fraction")payload.retained_fraction=1.1;
    if(field==="duplicate")payload.source_ids=["S1","S1"];
    if(field==="horizon")payload.horizon_days=2 as 1;
    expect(()=>assertResilienceRequest(payload)).toThrow();
  });
});

it("rejects a boolean horizon instead of coercing it to one day",()=>{
  expect(()=>assertResilienceRequest({...vectors[0].request,horizon_days:true})).toThrow();
});
