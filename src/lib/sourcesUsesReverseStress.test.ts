import {describe,expect,it,vi} from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import failed from "../../contracts/sources_uses/fixtures/reverse-stress-infeasible.json";
import recovery150 from "../../contracts/sources_uses/fixtures/reverse-stress-recovery-150.json";
import type {SolveRequest} from "./sourcesUsesContract";
import {buildStressedRequest,runReverseStress,type ReverseStressInput} from "./sourcesUsesReverseStress";

const {request:raw,result}=vectors[0],request=raw as SolveRequest;
const evidence=()=>({origin:"fictional ledger",effective_at:"2026-11-13T08:00:00Z",captured_at:"2026-11-13T08:30:00Z",expires_at:"2026-11-14T00:00:00Z",provenance:"user_input" as const,reconciliation:"RECONCILED" as const});
const timingEvidence=()=>({origin:"fictional ledger",captured_at:"2026-11-13T08:30:00Z",expires_at:"2026-11-14T00:00:00Z",provenance:"user_input" as const,reconciliation:"RECONCILED" as const});
const input=():ReverseStressInput=>({schema_version:"sxu-reverse-stress/1",configuration_hash:request.configuration_hash,request_hash:result.request_hash,as_of:"2026-11-13T09:00:00Z",levels:[0,1],
  source_shocks:[{source_id:"S1",capacity_loss_pct:50,haircut_add_pct:0}],use_shocks:[],
  timing:{schema_version:"sxu-intraday/1",configuration_hash:request.configuration_hash,request_hash:result.request_hash,as_of:"2026-11-13T09:00:00Z",sources:[{source_id:"S1",instruction_at:"2026-11-13T10:00:00Z",available_at:"2026-11-13T11:00:00Z",cutoff_at:"2026-11-13T10:30:00Z",time_to_cash_minutes:30,calendar:"OPEN",evidence:timingEvidence()}],uses:[{use_id:"U1",deadline_at:"2026-11-13T12:00:00Z",evidence:timingEvidence()}]},
  recovery:{source_id:"S1",amount:50,max_amount:50,permitted:true,collateral_required:false,evidence:evidence()},collateral:null});
function solver(){return vi.fn(async(req:SolveRequest)=>{if(req.configuration_hash===failed.request.configuration_hash)return structuredClone(failed.result);if(req.configuration_hash===request.configuration_hash)return structuredClone(result);if(req.configuration_hash===recovery150.request.configuration_hash)return structuredClone(recovery150.result);throw new Error("unexpected scenario");});}

describe("SXU bounded reverse stress",()=>{
  it("constructs the same shocked book and request hash as an independently built Python book",async()=>{
    const shocked=await buildStressedRequest(request,input(),1);expect(shocked).toEqual(failed.request);
  });
  it("finds the first tested infeasible shock and verifies an explicit timely recovery",async()=>{
    const solve=solver(),report=await runReverseStress(request,result,input(),solve);
    expect(report.status).toBe("TESTED_FAILURE");expect(report.first_failure).toMatchObject({severity:1,kind:"STATIC_INFEASIBLE"});
    expect(report.recovery).toMatchObject({status:"TIMELY_RESTORED",amount:50,source_id:"S1"});
    expect(report.recovery!.result!.verified).toBe(true);expect(report.recovery!.funding_cost_change_from_base_annual).toBe(0);expect(solve).toHaveBeenCalledTimes(2);
    expect(report.assumptions).toContain("GRID_NOT_GLOBAL_MINIMUM");
  });
  it("does not call static feasibility a timely restoration when timing is missing",async()=>{
    const s=input();s.timing=null;const report=await runReverseStress(request,result,s,solver());
    expect(report.recovery!.status).toBe("STATIC_ONLY");expect(report.recovery!.timing).toBeNull();
  });
  it("withholds a fully restored claim when required collateral evidence is absent",async()=>{
    const s=input();s.recovery!.collateral_required=true;const report=await runReverseStress(request,result,s,solver());
    expect(report.recovery!.status).toBe("COLLATERAL_UNASSESSED");
  });
  it("does not report recovery when funding arrives after the deadline",async()=>{
    const s=input();s.timing!.sources[0].available_at="2026-11-13T13:00:00Z";
    const report=await runReverseStress(request,result,s,solver());
    expect(report.first_failure).toMatchObject({severity:0,kind:"TIMING_SHORTFALL"});
    expect(report.recovery!.status).toBe("NOT_TIMELY");
  });
  it("never attempts a recovery outside declared authority or amount bounds",async()=>{
    const s=input();s.recovery!.permitted=false;const f=solver(),report=await runReverseStress(request,result,s,f);
    expect(report.recovery!.status).toBe("NOT_PERMITTED");expect(f).toHaveBeenCalledTimes(1);
    s.recovery!.permitted=true;s.recovery!.amount=51;await expect(runReverseStress(request,result,s,solver())).rejects.toThrow(/maximum/i);
  });
  it("withholds a recovery claim when its authority evidence is stale or unknown",async()=>{
    const s=input();s.recovery!.evidence.expires_at=null;const f=solver(),report=await runReverseStress(request,result,s,f);
    expect(report.recovery!.status).toBe("AUTHORITY_INCOMPLETE");expect(f).toHaveBeenCalledTimes(1);
  });
  it("returns an explicit indeterminate state when the scenario service fails",async()=>{
    const report=await runReverseStress(request,result,input(),async()=>{throw new Error("offline");});
    expect(report.status).toBe("INDETERMINATE");expect(report.first_failure).toBeNull();expect(report.recovery).toBeNull();
  });
  it.each(["level","unknown","duplicate","haircut"])("rejects unsupported %s scenarios",async reason=>{
    const s=input();if(reason==="level")s.levels=[0,1,0.5];if(reason==="unknown")s.source_shocks[0].source_id="MISSING";
    if(reason==="duplicate")s.source_shocks.push({...s.source_shocks[0]});if(reason==="haircut")s.source_shocks[0].haircut_add_pct=100;
    await expect(runReverseStress(request,result,s,solver())).rejects.toThrow();
  });
  it("refuses silently rounded scenario values",async()=>{
    const s=input();s.source_shocks[0].capacity_loss_pct=1;
    await expect(buildStressedRequest(request,s,0.3333333333333333)).rejects.toThrow(/precision/i);
  });
  it("binds the grid and recovery evidence to a deterministic stress hash",async()=>{
    const a=await runReverseStress(request,result,input(),solver()),s=input();s.recovery!.evidence.origin="other ledger";
    const b=await runReverseStress(request,result,s,solver());expect(a.stress_hash).not.toBe(b.stress_hash);
  });
});

it("does not relabel an unverified recovery result as infeasible",async()=>{
  const error={...structuredClone(result),status:"error",verified:false,flows:[],sources:[],uses:[],totals:null,stages:[],diagnostic:null,verification:{business_passed:false,lp_primal_passed:false,lp_dual_passed:false}};let calls=0;
  const report=await runReverseStress(request,result,input(),async()=>++calls===1?structuredClone(failed.result):error);
  expect(report.recovery!.status).toBe("SOLVE_UNAVAILABLE");
});

it("rejects a scenario grid that has no shocks at all",async()=>{
  const s=input();s.source_shocks=[];s.use_shocks=[];
  await expect(runReverseStress(request,result,s,solver())).rejects.toThrow(/shock/i);
});

it("checks a required declared collateral snapshot before claiming timed restoration",async()=>{
  const s=input();s.recovery!.collateral_required=true;
  s.collateral={schema_version:"sxu-collateral/1",configuration_hash:request.configuration_hash,request_hash:result.request_hash,snapshot_id:"fictional",as_of:s.as_of,currency:"USD",commitments_complete:true,inventory_evidence:evidence(),commitments_evidence:evidence(),lots:[{resource_id:"LOT1",legal_entity:"A",currency:"USD",market_value:200,aliases:[{system:"COLL",external_id:"C1"}],evidence:evidence()}],commitments:[{claim_id:"P1",resource_id:"LOT1",system:"COLL",market_value:80,evidence:evidence()}],backed_sources:["S1"],assignments:[{assignment_id:"A1",resource_id:"LOT1",source_id:"S1",market_value:120,haircut_pct:10,eligibility:"ALLOWED",reuse:"ALLOWED",delivery:"ALLOWED",evidence:evidence()}]};
  const report=await runReverseStress(request,result,s,solver());expect(report.recovery!.status).toBe("TIMELY_RESTORED");expect(report.recovery!.collateral!.status).toBe("SUPPORTED");
  s.collateral.assignments[0].market_value=121;
  const over=await runReverseStress(request,result,s,solver());expect(over.recovery!.status).toBe("COLLATERAL_UNASSESSED");
});

it("binds each verified scenario and recovery allocation to a plan hash",async()=>{
  const report=await runReverseStress(request,result,input(),solver());
  expect(report.scenarios[0].plan_hash).toMatch(/^[a-f0-9]{64}$/);
  expect(report.scenarios[1].plan_hash).toBeNull();
  expect(report.recovery!.plan_hash).toMatch(/^[a-f0-9]{64}$/);
});

it("rejects a nonzero percentage applied only to zero-capacity funding",async()=>{
  const {configurationHash,solveRequestHash}=await import("./sourcesUsesContract");
  const req=structuredClone(request);req.configuration.sources[0].amount=0;req.configuration_hash=await configurationHash(req.configuration);
  const s=input();s.configuration_hash=req.configuration_hash;s.request_hash=await solveRequestHash(req);s.timing=null;s.recovery=null;
  await expect(buildStressedRequest(req,s,1)).rejects.toThrow(/effect/i);
});

it("matches independently solved combinations of lost capacity, increased haircuts and demand",async()=>{
  const fixture=await import("../../contracts/sources_uses/fixtures/reverse-stress-combinations.json"),s=input();
  s.source_shocks[0].capacity_loss_pct=20;s.source_shocks[0].haircut_add_pct=5;s.use_shocks=[{use_id:"U1",demand_increase_pct:20}];
  const original=structuredClone(request);
  for(const row of fixture.combinations){const req=await buildStressedRequest(request,s,row.severity);expect(req).toEqual(row.request);expect(row.result.status).toBe("infeasible");}
  expect(request).toEqual(original);
});

it("reports no failure only within a tested grid when static and timing checks pass",async()=>{
  const fixture=await import("../../contracts/sources_uses/fixtures/reverse-stress-combinations.json"),req=recovery150.request as SolveRequest;
  const s=input();s.configuration_hash=req.configuration_hash;s.request_hash=recovery150.result.request_hash;s.source_shocks[0].capacity_loss_pct=25;s.recovery=null;
  s.timing!.configuration_hash=req.configuration_hash;s.timing!.request_hash=recovery150.result.request_hash;
  const report=await runReverseStress(req,recovery150.result,s,async()=>fixture.nonfailure.result);
  expect(report.status).toBe("NO_FAILURE_IN_TESTED_GRID");expect(report.first_failure).toBeNull();expect(report.recovery).toBeNull();
});

it("preserves SIM provenance on declared recovery evidence",async()=>{
  const s=input();s.recovery!.evidence.provenance="sim";expect((await runReverseStress(request,result,s,solver())).contains_sim).toBe(true);
});
