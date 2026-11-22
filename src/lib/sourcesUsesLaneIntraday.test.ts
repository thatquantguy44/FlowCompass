import {describe,expect,it} from "vitest";
import vector from "../../contracts/sources_uses/fixtures/intraday-lane-equivalence.json";
import lanes from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import {evaluateIntraday,type IntradayInput} from "./sourcesUsesIntraday";
import type {LaneSolveRequest} from "./sourcesUsesLaneCost";
import type {SolveRequest} from "./sourcesUsesContract";
const evidence=()=>({origin:"Fictional timing record",captured_at:"2026-11-13T08:00:00Z",expires_at:"2026-11-14T00:00:00Z",provenance:"user_input" as const,reconciliation:"RECONCILED" as const});
function timing(version:"sxu-intraday/1"|"sxu-intraday/2"):IntradayInput {
  const input=version==="sxu-intraday/2"?vector.v2:vector.v1;
  return {schema_version:version,configuration_hash:input.request.configuration_hash,request_hash:input.result.request_hash,as_of:"2026-11-13T09:00:00Z",sources:input.request.configuration.sources.map(s=>({source_id:s.id,instruction_at:"2026-11-13T10:00:00Z",available_at:"2026-11-13T13:00:00Z",cutoff_at:"2026-11-13T11:00:00Z",time_to_cash_minutes:60,calendar:"OPEN" as const,evidence:evidence()})),uses:[{use_id:"U1",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}]};
}
describe("lane-aware intraday timing",()=>{
  it("matches the v1 timeline when verified allocations are equal, but binds distinct plan identities",async()=>{
    const a=await evaluateIntraday(vector.v1.request as SolveRequest,vector.v1.result,timing("sxu-intraday/1"));
    const b=await evaluateIntraday(vector.v2.request as LaneSolveRequest,vector.v2.result,timing("sxu-intraday/2"));
    expect(b.groups).toEqual(a.groups);expect(b.groups[0].maximum_deficit).toBe(90);expect(b.timely_coverage).toBe(false);
    expect(b.plan_hash).not.toBe(a.plan_hash);expect(b.timing_hash).not.toBe(a.timing_hash);
  });
  it("counts exact-deadline funds and equal offset instants consistently",async()=>{
    const s=timing("sxu-intraday/2");s.sources[0].available_at="2026-11-13T07:00:00-05:00";
    const report=await evaluateIntraday(vector.v2.request as LaneSolveRequest,vector.v2.result,s);
    expect(report.timely_coverage).toBe(true);expect(report.groups[0].events[0]).toMatchObject({incoming:90,demand:90,uncovered:0});
  });
  it.each(["missing","expired","unknown calendar"])("withholds timing claims for %s",async field=>{
    const s=timing("sxu-intraday/2");
    if(field==="missing")s.uses[0].deadline_at=null;if(field==="expired")s.sources[0].evidence.expires_at=s.as_of;if(field==="unknown calendar")s.sources[0].calendar="UNKNOWN";
    const report=await evaluateIntraday(vector.v2.request as LaneSolveRequest,vector.v2.result,s);
    expect(report.status).toBe("INCOMPLETE");expect(report.timely_coverage).toBeNull();expect(report.groups).toEqual([]);
  });
  it("rejects v1 snapshots, wrong hashes and altered lane results",async()=>{
    const request=vector.v2.request as LaneSolveRequest,s=timing("sxu-intraday/2");
    await expect(evaluateIntraday(request,vector.v2.result,{...s,schema_version:"sxu-intraday/1"})).rejects.toThrow();
    await expect(evaluateIntraday(request,vector.v2.result,{...s,request_hash:"0".repeat(64)})).rejects.toThrow();
    const changed=structuredClone(vector.v2.result);changed.totals!.lane_cost_annual=0;
    await expect(evaluateIntraday(request,changed,s)).rejects.toThrow();
  });
  it("retains SIM labeling for a fictional lane cost and binds that book",async()=>{
    const {request:raw,result}=lanes[0],request=raw as LaneSolveRequest,s=timing("sxu-intraday/2");
    s.configuration_hash=request.configuration_hash;s.request_hash=result.request_hash;
    const report=await evaluateIntraday(request,result,s);expect(report.contains_sim).toBe(true);
  });
});

it("uses the v2 allocation rather than an old plan after lane economics change",async()=>{
  const {default:changed}=await import("../../contracts/sources_uses/fixtures/lane-explanation-v2-variant.json");
  const request=changed.request as LaneSolveRequest,s=timing("sxu-intraday/2");
  await expect(evaluateIntraday(request,changed.result,s)).rejects.toThrow(/snapshot/);
  s.configuration_hash=request.configuration_hash;s.request_hash=changed.result.request_hash;
  s.sources.find(row=>row.source_id==="S2")!.available_at="2026-11-13T11:00:00Z";
  const report=await evaluateIntraday(request,changed.result,s);expect(report.timely_coverage).toBe(true);
});

it("does not double-count early funding for a different obligation on v2",async()=>{
  const {default:fixture}=await import("../../contracts/sources_uses/fixtures/intraday-lane-two-uses.json");
  const request=fixture.v2.request as LaneSolveRequest;
  const s:IntradayInput={...timing("sxu-intraday/2"),configuration_hash:request.configuration_hash,request_hash:fixture.v2.result.request_hash,
    sources:[{...timing("sxu-intraday/2").sources[0],available_at:"2026-11-13T11:00:00Z"}],
    uses:[{use_id:"U1",deadline_at:"2026-11-13T13:00:00Z",evidence:evidence()},{use_id:"U2",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}]};
  const report=await evaluateIntraday(request,fixture.v2.result,s);
  expect(report.timely_coverage).toBe(false);expect(report.groups[0].maximum_deficit).toBeCloseTo(60);
});
