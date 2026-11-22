import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import type { SolveRequest } from "./sourcesUsesContract";
import { assessCollateral, type CollateralInput } from "./sourcesUsesCollateral";

const {request: raw, result}=vectors[0],request=raw as SolveRequest;
const evidence=()=>({origin:"user ledger",effective_at:"2026-11-13T08:00:00Z",captured_at:"2026-11-13T08:30:00Z",expires_at:"2026-11-14T00:00:00Z",provenance:"user_input" as const,reconciliation:"RECONCILED" as const});
const snapshot=():CollateralInput=>({
  schema_version:"sxu-collateral/1",configuration_hash:request.configuration_hash,request_hash:result.request_hash,
  snapshot_id:"book-2026-11-13",as_of:"2026-11-13T09:00:00Z",currency:"USD",commitments_complete:true,
  inventory_evidence:evidence(),commitments_evidence:evidence(),
  lots:[{resource_id:"LOT1",legal_entity:"A",currency:"USD",market_value:200,aliases:[{system:"COLL",external_id:"COLL-L1"},{system:"IBAL",external_id:"IBAL-L1"}],evidence:evidence()}],
  commitments:[{claim_id:"PLEDGE1",resource_id:"LOT1",system:"COLL",market_value:50,evidence:evidence()},{claim_id:"LOAN1",resource_id:"LOT1",system:"IBAL",market_value:30,evidence:evidence()}],
  backed_sources:["S1"],assignments:[{assignment_id:"PROPOSAL1",resource_id:"LOT1",source_id:"S1",market_value:120,haircut_pct:10,eligibility:"ALLOWED",reuse:"ALLOWED",delivery:"ALLOWED",evidence:evidence()}],
});

describe("SXU shared collateral assessment",()=>{
  it("reconciles pledge, loan, assigned collateral and haircut to the verified nominal draw",async()=>{
    const r=await assessCollateral(request,result,snapshot());
    expect(r.status).toBe("SUPPORTED");expect(r.origin_authenticated).toBe(false);expect(r.reservation_made).toBe(false);
    expect(r.lots[0]).toMatchObject({market_value:200,committed:80,assigned:120,remaining:0});
    expect(r.sources[0]).toMatchObject({source_id:"S1",nominal_draw:100,collateral_value:120,funding_support:108});
  });
  it("reports an undercollateralized verified draw without claiming support",async()=>{
    const s=snapshot();s.assignments[0].market_value=100;
    const r=await assessCollateral(request,result,s);expect(r.status).toBe("UNDERCOLLATERALIZED");expect(r.sources[0].funding_support).toBe(90);
  });
  it("rejects reuse of a lot already pledged and lent",async()=>{
    const s=snapshot();s.assignments[0].market_value=121;
    await expect(assessCollateral(request,result,s)).rejects.toThrow(/overcommit/i);
  });
  it("rejects duplicate claims across systems and duplicate identity aliases",async()=>{
    const a=snapshot();a.commitments[1].claim_id=a.commitments[0].claim_id;
    await expect(assessCollateral(request,result,a)).rejects.toThrow(/duplicate/i);
    const b=snapshot();b.lots.push({...structuredClone(b.lots[0]),resource_id:"LOT2"});
    await expect(assessCollateral(request,result,b)).rejects.toThrow(/duplicate/i);
  });
  it.each(["eligibility","reuse","delivery"] as const)("never credits unknown or denied %s",async field=>{
    const s=snapshot();s.assignments[0][field]="UNKNOWN";const r=await assessCollateral(request,result,s);
    expect(r.status).toBe("INCOMPLETE");expect(r.sources).toEqual([]);
    s.assignments[0][field]="DENIED";await expect(assessCollateral(request,result,s)).rejects.toThrow(/denied/i);
  });
  it.each(["commitments","identity","expired","future"])("withholds capacity when %s evidence is incomplete",async reason=>{
    const s=snapshot();if(reason==="commitments")s.commitments_complete=false;
    if(reason==="identity")s.lots[0].aliases=[];
    if(reason==="expired")s.inventory_evidence.expires_at="2026-11-13T09:00:00Z";
    if(reason==="future")s.lots[0].evidence.effective_at="2026-11-14T00:00:00Z";
    const r=await assessCollateral(request,result,s);expect(r.status).toBe("INCOMPLETE");expect(r.lots).toEqual([]);expect(r.sources).toEqual([]);
  });
  it.each(["entity","currency","haircut","claim","source"])("rejects invalid %s",async reason=>{
    const s=snapshot();if(reason==="entity")s.lots[0].legal_entity="B";if(reason==="currency")s.lots[0].currency="EUR";
    if(reason==="haircut")s.assignments[0].haircut_pct=101;if(reason==="claim")s.commitments[0].resource_id="MISSING";if(reason==="source")s.assignments[0].source_id="MISSING";
    await expect(assessCollateral(request,result,s)).rejects.toThrow();
  });
  it("is invariant to input ordering and binds changed commitments",async()=>{
    const s=snapshot(),a=await assessCollateral(request,result,s);s.commitments.reverse();s.lots[0].aliases.reverse();
    const b=await assessCollateral(request,result,s);expect(b.assessment_hash).toBe(a.assessment_hash);expect(b.sources).toEqual(a.sources);
    s.commitments[0].market_value=29;const c=await assessCollateral(request,result,s);expect(c.assessment_hash).not.toBe(a.assessment_hash);
  });
  it("independently matches arithmetic across commitment and haircut variations",async()=>{
    for(const pledged of [0,20,60])for(const haircut of [0,10,25]){
      const s=snapshot();s.commitments[0].market_value=pledged;s.commitments[1].market_value=10;s.assignments[0].market_value=130;s.assignments[0].haircut_pct=haircut;
      const r=await assessCollateral(request,result,s);const support=130*(1-haircut/100);
      expect(r.lots[0].remaining).toBeCloseTo(200-pledged-10-130);expect(r.sources[0].funding_support).toBeCloseTo(support);
      expect(r.status).toBe(support>=100?"SUPPORTED":"UNDERCOLLATERALIZED");
    }
  });
  it("rejects a tampered solve and does not drop SIM provenance",async()=>{
    await expect(assessCollateral(request,{...result,verified:false},snapshot())).rejects.toThrow();
    const s=snapshot();s.lots[0].evidence.provenance="sim";expect((await assessCollateral(request,result,s)).contains_sim).toBe(true);
  });
});

it("supports a matching legal-entity name with spaces",async()=>{
  const {configurationHash,solveRequestHash}=await import("./sourcesUsesContract");
  const req=structuredClone(request),solved=structuredClone(result);
  req.configuration.sources[0].legal_entity="QM Securities";req.configuration.uses[0].legal_entity="QM Securities";
  req.configuration_hash=await configurationHash(req.configuration);solved.configuration_hash=req.configuration_hash;solved.request_hash=await solveRequestHash(req);
  const s=snapshot();s.configuration_hash=req.configuration_hash;s.request_hash=solved.request_hash;s.lots[0].legal_entity="QM Securities";
  expect((await assessCollateral(req,solved,s)).status).toBe("SUPPORTED");
});

it("rejects an array coerced into a source-system name",async()=>{
  const s=snapshot();(s.lots[0].aliases[0] as unknown as {system:unknown}).system=["COLL"];
  await expect(assessCollateral(request,result,s)).rejects.toThrow(/system/i);
});

it("does not call an explicitly undercollateralized large draw supported",async()=>{
  const vector=await import("../../contracts/sources_uses/fixtures/intraday-mixed-scale.json"),req=vector.request as SolveRequest;
  const s=snapshot();s.configuration_hash=req.configuration_hash;s.request_hash=vector.result.request_hash;s.lots[0].market_value=1e12;
  s.commitments=[];s.assignments[0].market_value=1e12-1;s.assignments[0].haircut_pct=0;
  const r=await assessCollateral(req,vector.result,s);expect(r.sources[0].shortfall).toBe(1);expect(r.status).toBe("UNDERCOLLATERALIZED");
});

it("derives the exact collateral draw from plan flows despite tolerated source-summary drift", async () => {
  const vector = await import("../../contracts/sources_uses/fixtures/intraday-mixed-scale.json");
  const req = vector.request as SolveRequest, solved = structuredClone(vector.result);
  const source = solved.sources.find(s => s.source_id === "S1")!;
  source.used -= 1; source.idle += 1;
  const s = snapshot(); s.configuration_hash = req.configuration_hash; s.request_hash = solved.request_hash;
  s.lots[0].market_value = 1e12; s.commitments = []; s.assignments[0].market_value = 1e12 - 1; s.assignments[0].haircut_pct = 0;
  const original = await assessCollateral(req, vector.result, s), report = await assessCollateral(req, solved, s);
  expect(report.assessment_hash).toBe(original.assessment_hash);
  expect(report.status).toBe("UNDERCOLLATERALIZED");
  expect(report.sources[0]).toMatchObject({ nominal_draw: 1e12, shortfall_exact: "1" });
});

it("rejects commitments whose source-system lot identity has not been mapped",async()=>{
  const s=snapshot();s.lots[0].aliases=s.lots[0].aliases.filter(a=>a.system!=="IBAL");
  await expect(assessCollateral(request,result,s)).rejects.toThrow(/mapping/i);
});

it("detects a small extra commitment against a fully committed large lot",async()=>{
  const s=snapshot();s.lots[0].market_value=1e12;s.commitments=[{...s.commitments[0],market_value:1e12}];s.assignments[0].market_value=0.000001;
  await expect(assessCollateral(request,result,s)).rejects.toThrow(/overcommit/i);
});

it("does not round a tiny declared repo haircut into zero",async()=>{
  const vector=await import("../../contracts/sources_uses/fixtures/intraday-mixed-scale.json"),req=vector.request as SolveRequest;
  const s=snapshot();s.configuration_hash=req.configuration_hash;s.request_hash=vector.result.request_hash;s.lots[0].market_value=1e12;s.commitments=[];
  s.assignments[0].market_value=1e12;s.assignments[0].haircut_pct=1e-16;
  const r=await assessCollateral(req,vector.result,s);expect(r.status).toBe("UNDERCOLLATERALIZED");expect(r.sources[0].shortfall).toBeGreaterThan(0);
});

it("does not treat an unknown evidence expiry as current",async()=>{
  const s=snapshot();s.commitments_evidence.expires_at=null;
  const report=await assessCollateral(request,result,s);expect(report.status).toBe("INCOMPLETE");expect(report.sources).toEqual([]);
});

it("rejects unsupported request versions and v2-only fields on a v1 request", async () => {
  const { solveRequestHash } = await import("./sourcesUsesContract");
  for (const fields of [{ api_schema_version: "9.0.0" }, { lane_costs: [] }]) {
    const req = { ...request, ...fields } as SolveRequest, solved = structuredClone(result), input = snapshot();
    solved.request_hash = await solveRequestHash(req); input.request_hash = solved.request_hash;
    await expect(assessCollateral(req, solved, input)).rejects.toThrow(/version/i);
  }
});

it.each(["version", "lane_costs"])("rejects unsupported nested configuration %s", async field => {
  const { configurationHash, solveRequestHash } = await import("./sourcesUsesContract");
  const req = structuredClone(request), config = req.configuration as unknown as Record<string, unknown>;
  if (field === "version") config.schema_version = "9.0.0";
  else config.lane_costs = [];
  req.configuration_hash = await configurationHash(req.configuration);
  const solved = { ...result, configuration_hash: req.configuration_hash, request_hash: await solveRequestHash(req) };
  const input = snapshot(); input.configuration_hash = req.configuration_hash; input.request_hash = solved.request_hash;
  await expect(assessCollateral(req, solved, input)).rejects.toThrow(/request|version/i);
});

it("requires a mapped identity for OTHER commitments as well as COLL and IBAL", async () => {
  const input = snapshot(); input.commitments[0].system = "OTHER";
  await expect(assessCollateral(request, result, input)).rejects.toThrow(/mapping/i);
  input.lots[0].aliases.push({ system: "OTHER", external_id: "named-other-ledger-lot" });
  expect((await assessCollateral(request, result, input)).status).toBe("SUPPORTED");
});

it("exports the exact nominal draw alongside exact support and shortfall", async () => {
  const report = await assessCollateral(request, result, snapshot());
  expect(report.sources[0]).toMatchObject({ nominal_draw_exact: "100", funding_support_exact: "108", shortfall_exact: "0" });
});

it("preserves a tiny flow in the exported draw when the numeric sum cannot represent it", async () => {
  const vector = await import("../../contracts/sources_uses/fixtures/intraday-mixed-scale.json");
  const { configurationHash, solveRequestHash } = await import("./sourcesUsesContract");
  const req = structuredClone(vector.request) as SolveRequest, solved = structuredClone(vector.result);
  req.configuration.sources[1].amount = 0; req.configuration.uses[1].amount = 1e-6;
  req.configuration.compatibility[1].source_id = "S1";
  for (const source of req.configuration.sources) { source.cost_bps = 0; source.internality = "internal"; }
  req.configuration_hash = await configurationHash(req.configuration);
  Object.assign(solved, { configuration_hash: req.configuration_hash, request_hash: await solveRequestHash(req), stages: [{ tier: 1, weighted_shortfall: 0 }] });
  Object.assign(solved.flows[1], { source_id: "S1", nominal: 1e-6, coverage: 1e-6 });
  Object.assign(solved.sources[1], { used: 0, idle: 0, capacity: 0 });
  Object.assign(solved.uses[1], { coverage: 1e-6, demand: 1e-6, shortfall: 0 });
  Object.assign(solved.totals!, { nominal: 1e12, coverage: 1e12, demand: 1e12, shortfall: 0, funding_cost_annual: 0, shortfall_penalty_annual: 0, objective_annual: 0, internalization_rate: 1, unclassified_coverage: 0 });
  const input = snapshot(); input.configuration_hash = req.configuration_hash; input.request_hash = solved.request_hash;
  input.lots[0].market_value = 1e12; input.commitments = []; input.assignments[0].market_value = 1e12; input.assignments[0].haircut_pct = 0;
  const report = await assessCollateral(req, solved, input);
  expect(report.status).toBe("UNDERCOLLATERALIZED");
  expect(report.sources[0]).toMatchObject({ nominal_draw: 1e12, nominal_draw_exact: "1000000000000.000001", funding_support_exact: "1000000000000", shortfall_exact: "0.000001" });
});
