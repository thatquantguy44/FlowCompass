import { describe, expect, it } from "vitest";
import { adaptFundingLedger, fundingPopulation } from "./sourcesUsesFundingAdapter";
import { fundingExample, FUNDING_EXAMPLES } from "./sourcesUsesFundingAdapterExample";
import { canonicalHash } from "./sourcesUsesContract";
import { workspaceRequest } from "./sourcesUsesClient";
import { verifySolveResponse } from "./sourcesUsesSolver";
import { runPlatformShowcase } from "./sourcesUsesPlatformShowcase";

const adapt=(packet:unknown)=>adaptFundingLedger(JSON.stringify(packet));
describe("funding-only integration contract",()=>{
  it("AC-FD-001 maps explicit native units, IDs, clocks and denied eligibility without authenticating origin",async()=>{
    const result=await adapt(fundingExample("valid"));
    expect(result.status).toBe("READY");
    if(result.status!=="READY")throw new Error("Rejected fixture");
    expect(result.receipt).toMatchObject({amount_unit:"USD",unit_scale:1,origin_authenticated:false,scope:"fictional-internal-consistency"});
    expect(result.mapped.configuration!.sources.map(row=>row.id)).toEqual(["CASH","LINE"]);
    expect(result.mapped.configuration!.sources[0].amount).toBe(60000);
    expect(result.mapped.configuration!.compatibility.filter(row=>row.status==="denied")).toHaveLength(2);
    expect(result.mapped.context!.sources[0].capacity).toMatchObject({effective_at:"2026-11-27T08:00:00Z",captured_at:"2026-11-27T08:30:00Z",provenance:"sim"});
    expect(result.mapped.lineage!.originAuthenticated).toBe(false);
    await expect(workspaceRequest(result.mapped.configuration!,false)).rejects.toThrow(/SIM/);
  });
  it("AC-FD-002 repeats normalization and receipts under population reordering",async()=>{
    const packet=fundingExample("valid"),a=await adapt(packet);
    packet.sources.reverse();packet.uses.reverse();packet.eligibility.reverse();
    const b=await adapt(packet);
    expect(b).toEqual(a);
  });
  it.each(FUNDING_EXAMPLES.filter(row=>row.id!=="valid"))("AC-FD-003 visibly rejects $id and returns no normalized book",async({id})=>{
    const codes={units:"UNIT",expired:"CLOCK",eligibility:"ELIGIBILITY",reconciliation:"RECONCILIATION",tamper:"RECONCILIATION"};
    const result=await adapt(fundingExample(id));
    expect(result.status).toBe("REJECTED");
    expect(result.findings.map(row=>row.code)).toContain(codes[id as keyof typeof codes]);
    expect(result).toMatchObject({mapped:null,receipt:null,sourceMapPacketText:null});
  });
  it.each(["scale","duplicate","unknown-pair","future","missing-control","unknown-field","nonfictional","offset"])("AC-FD-003 rejects %s",async kind=>{
    const p=fundingExample("valid");
    if(kind==="scale")p.unit_scale=1e6;
    if(kind==="duplicate")p.sources[1].id=p.sources[0].id;
    if(kind==="unknown-pair")p.eligibility[0].source_id="UNKNOWN";
    if(kind==="future")p.captured_at="2026-11-28T00:00:00Z";
    if(kind==="missing-control")p.reconciliation.status="MISSING";
    if(kind==="unknown-field")Object.assign(p,{provider_authenticated:true});
    if(kind==="nonfictional")Object.assign(p,{fictional:false});
    if(kind==="offset")p.as_of="2026-11-27T09:00:00";
    expect((await adapt(p)).status).toBe("REJECTED");
  });
  it("rejects duplicate keys, malformed JSON, future schemas and oversized packets",async()=>{
    for(const text of ['{"schema_version":1,"schema_version":2}','{',JSON.stringify({...fundingExample("valid"),schema_version:"sxu-funding-ledger/99"})," ".repeat(524289)])expect((await adaptFundingLedger(text)).status).toBe("REJECTED");
  });
  it("AC-FD-004 exact decimal reconciliation avoids an additional binary floating-point mismatch",async()=>{
    const p=fundingExample("valid");p.sources[0].capacity_native=0.1;p.sources[1].capacity_native=0.2;p.reconciliation.total_capacity_native=0.3;
    p.reconciliation.population_hash=await canonicalHash(fundingPopulation(p));
    expect((await adapt(p)).status).toBe("READY");
  });
  it("AC-SC-001 refuses a rejected adapter packet before calling the service",async()=>{
    let called=false;
    const runtime={solve:async()=>{called=true;return null;},analyze:async()=>{called=true;return null;}};
    await expect(runPlatformShowcase(JSON.stringify(fundingExample("units")),runtime,()=>{})).rejects.toThrow(/rejected/);
    expect(called).toBe(false);
  });
});

it("AC-FD-005 reproduces the pinned native-unit request and independently checks its service result",async()=>{
  const vector=await import("../../contracts/funding_adapter/fixtures/funding-adapter-solve.json");
  const mapped=await adaptFundingLedger(JSON.stringify(fundingExample("valid")));
  if(mapped.status!=="READY")throw new Error("Rejected fixture");
  const request=await workspaceRequest(mapped.mapped.configuration!,true);
  expect(request).toEqual(vector.request);expect(mapped.receipt).toEqual(vector.receipt);
  const result=await verifySolveResponse(request,vector.result);
  expect(result.verified).toBe(true);expect(result.totals).toMatchObject({coverage:140000,demand:140000,funding_cost_annual:780});
});
