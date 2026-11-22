import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import { defOf } from "@/data/benchmarkRates";
import { qualifyBenchmarkSeries } from "./server/benchmarkQualification";
import type { QualifiedBenchmarkResponse } from "./benchmarkQualified";
import type { SolveRequest } from "./sourcesUsesContract";
import { attributeFundingCosts as runAttribution, type CostAttributionInput } from "./sourcesUsesCostAttribution";

const attributeFundingCosts=(request:SolveRequest,result:unknown,input:CostAttributionInput,board:QualifiedBenchmarkResponse)=>runAttribution(request,result,input,board,new Date("2026-11-13T16:00:00Z"));

const {request:raw,result}=vectors[0],request=raw as SolveRequest;
const evidence=()=>({origin:"fictional firm terms",effective_at:"2026-11-13T08:00:00Z",captured_at:"2026-11-13T08:30:00Z",expires_at:"2026-11-14T00:00:00Z",provenance:"user_input" as const,reconciliation:"RECONCILED" as const});
function board(id="SOFR",nativeValue=0.8):QualifiedBenchmarkResponse {
  const series=qualifyBenchmarkSeries({definition:defOf(id)!,metadata:{source:"fred",frequency:"d",units:"Percent"},
    rows:[{date:"2026-11-12",value:nativeValue,gold_missing:0,realtime_start:"",source:"fred",source_value:nativeValue,raw_value:String(nativeValue),source_missing:0,row_hash:"fictional",run_id:"fictional",ingested_at:"2026-11-13T10:00:00Z",receipt_endpoint:"series/observations"}],
    firstRetainedDate:"2026-11-12",board:null,repairEvidence:new Set(),now:new Date("2026-11-13T15:00:00Z")});
  return {source:"DB",checkedAt:"2026-11-13T15:00:00Z",asOfDate:"2026-11-13",asOfTimeZone:"America/New_York",series:[series]};
}
const input=():CostAttributionInput=>({schema_version:"sxu-cost-attribution/1",configuration_hash:request.configuration_hash,request_hash:result.request_hash,horizon_days:30,
  sources:[{source_id:"S1",benchmark_id:"SOFR",desk_spread_bps:10,tenor_bps:5,haircut_bps:3,entity_transfer_bps:2,contingency_bps:0,evidence:evidence()}]});

describe("SXU benchmark funding-cost attribution",()=>{
  it("reconciles a hand-calculated reference rate and firm components to the verified objective",async()=>{
    const report=await attributeFundingCosts(request,result,input(),board());
    expect(report.status).toBe("COMPLETE");expect(report.firm_origin_authenticated).toBe(false);
    expect(report.sources[0]).toMatchObject({source_id:"S1",nominal_draw:100,benchmark_id:"SOFR",benchmark_bps:80,observation_date:"2026-11-12",ingested_at:"2026-11-13T10:00:00Z"});
    expect(report.annual).toMatchObject({benchmark:0.8,desk_spread:0.1,tenor:0.05,haircut:0.03,entity_transfer:0.02,contingency:0,funding_cost:1,shortfall_penalty:0,objective:1});
    expect(report.horizon!.objective).toBeCloseTo(30/365);
  });
  it("gives equivalent attribution for a percent quote and a basis-point quote",async()=>{
    const a=input(),b=input();b.sources[0].benchmark_id="BAMLC0A0CM";
    const [x,y]=await Promise.all([attributeFundingCosts(request,result,a,board()),attributeFundingCosts(request,result,b,board("BAMLC0A0CM"))]);
    expect(y.annual).toEqual(x.annual);expect(y.sources[0].benchmark_bps).toBe(80);
  });
  it("withholds attribution when supplied terms do not equal the funding quote",async()=>{
    const s=input();s.sources[0].desk_spread_bps=11;
    const report=await attributeFundingCosts(request,result,s,board());expect(report.status).toBe("UNRECONCILED");expect(report.annual).toBeNull();
  });
  it.each(["missing term","missing origin","unknown expiry","expired","future","unreconciled"])("withholds missing or stale %s",async reason=>{
    const s=input();if(reason==="missing term")s.sources[0].desk_spread_bps=null;if(reason==="missing origin")s.sources[0].evidence.origin=null;
    if(reason==="unknown expiry")s.sources[0].evidence.expires_at=null;if(reason==="expired")s.sources[0].evidence.expires_at="2026-11-13T15:00:00Z";
    if(reason==="future")s.sources[0].evidence.captured_at="2026-11-13T15:00:01Z";if(reason==="unreconciled")s.sources[0].evidence.reconciliation="UNRECONCILED";
    const report=await attributeFundingCosts(request,result,s,board());expect(report.status).toBe("INCOMPLETE");expect(report.annual).toBeNull();
  });
  it.each(["unavailable","stale","provider","receipt","date","ingested"])("withholds unqualified benchmark %s",async reason=>{
    const b=board(),row=b.series[0];
    if(reason==="unavailable")row.status="unavailable";if(reason==="stale")row.freshness="stale";if(reason==="provider")row.provider="synthetic";
    if(reason==="receipt")row.evidenceMethods=[];if(reason==="date")row.observationDate=null;if(reason==="ingested")row.ingestedAt=null;
    const report=await attributeFundingCosts(request,result,input(),b);expect(report.status).toBe("INCOMPLETE");expect(report.annual).toBeNull();
  });
  it("rejects synthetic-labelled benchmark responses even when they contain a plausible rate",async()=>{
    const b=board();(b as unknown as {source:string}).source="SIM";await expect(attributeFundingCosts(request,result,input(),b)).rejects.toThrow();
  });
  it("keeps soft-use shortfall penalties distinct from funding-rate components",async()=>{
    const v=vectors[1],req=v.request as SolveRequest,s=input();s.configuration_hash=req.configuration_hash;s.request_hash=v.result.request_hash;
    const report=await attributeFundingCosts(req,v.result,s,board());expect(report.status).toBe("COMPLETE");
    expect(report.annual!.shortfall_penalty).toBeCloseTo(6000);expect(report.annual!.objective).toBeCloseTo(6001);
  });
  it("binds the plan, benchmark observation and term evidence to the report hash",async()=>{
    const s=input(),a=await attributeFundingCosts(request,result,s,board());s.sources[0].evidence.origin="different ledger";
    const b=await attributeFundingCosts(request,result,s,board());expect(a.attribution_hash).not.toBe(b.attribution_hash);
  });
  it("does not infer missing price components or apply invalid horizons",async()=>{
    const s=input();(s.sources[0] as unknown as {tenor_bps?:number|null}).tenor_bps=undefined;
    await expect(attributeFundingCosts(request,result,s,board())).rejects.toThrow();
    const bad=input();bad.horizon_days=0;await expect(attributeFundingCosts(request,result,bad,board())).rejects.toThrow();
  });
});

it("does not accept a benchmark with incompatible native units or inconsistent history",async()=>{
  const a=board();a.series[0].nativeUnit="Dollars per barrel";
  expect((await attributeFundingCosts(request,result,input(),a)).status).toBe("INCOMPLETE");
  const b=board();b.series[0].latestRetainedDate="2026-11-11";
  expect((await attributeFundingCosts(request,result,input(),b)).status).toBe("INCOMPLETE");
  const c=board();c.series[0].observations.push({...c.series[0].observations[0]});
  expect((await attributeFundingCosts(request,result,input(),c)).status).toBe("INCOMPLETE");
});

it("rejects a future benchmark check rather than presenting future information",async()=>{
  const b=board();b.checkedAt="2026-11-13T16:00:01Z";
  await expect(attributeFundingCosts(request,result,input(),b)).rejects.toThrow(/future/i);
});

it("withholds an observation ingested before its stated New York observation date",async()=>{
  const b=board();b.series[0].ingestedAt="2026-11-11T12:00:00Z";
  expect((await attributeFundingCosts(request,result,input(),b)).status).toBe("INCOMPLETE");
});

it("allows explicitly supplied negative firm spreads without inventing a balancing term",async()=>{
  const s=input();Object.assign(s.sources[0],{desk_spread_bps:-330,tenor_bps:0,haircut_bps:0,entity_transfer_bps:0,contingency_bps:0});
  const r=await attributeFundingCosts(request,result,s,board("SOFR",4.3));
  expect(r.status).toBe("COMPLETE");if(r.status!=="COMPLETE")throw new Error("Expected complete attribution.");
  expect(r.annual_exact).toMatchObject({benchmark:"4.3",desk_spread:"-3.3",objective:"1"});
});

it("reconciles v2 lane charges separately from benchmark and firm source components",async()=>{
  const {default:vectors}=await import("../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json");
  const request=vectors[0].request as import("./sourcesUsesLaneCost").LaneSolveRequest,solved=vectors[0].result;
  const terms=input();terms.configuration_hash=request.configuration_hash;terms.request_hash=solved.request_hash;
  const report=await runAttribution(request,solved,terms,board(),new Date("2026-11-13T16:00:00Z"));
  expect(report.status).toBe("COMPLETE");
  expect(report.annual).toMatchObject({funding_cost:0.9,lane_cost:0.45,objective:1.35});
  expect(report.lane_details).toMatchObject([{source_id:"S1",use_id:"U1",cost_bps:50,provenance:"sim",annual_exact:"0.45"}]);
});

it("does not present an unreported used-lane cost as a reported zero",async()=>{
  const {default:vector}=await import("../../contracts/sources_uses/fixtures/lane-cost-v2-unreported.json");
  const request=vector.request as import("./sourcesUsesLaneCost").LaneSolveRequest,solved=vector.result;
  const terms=input();terms.configuration_hash=request.configuration_hash;terms.request_hash=solved.request_hash;
  const report=await runAttribution(request,solved,terms,board(),new Date("2026-11-13T16:00:00Z"));
  expect(report.status).toBe("INCOMPLETE");expect(report.issues.join(" ")).toMatch(/lane.*unreported/i);
});
