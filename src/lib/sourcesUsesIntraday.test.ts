import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import type { SolveRequest } from "./sourcesUsesContract";
import { evaluateIntraday, type IntradayInput } from "./sourcesUsesIntraday";

const { request: rawRequest, result } = vectors[0];
const request = rawRequest as SolveRequest;
const evidence = () => ({ origin: "user ledger", captured_at: "2026-11-13T08:00:00Z", expires_at: "2026-11-14T00:00:00Z", provenance: "user_input" as const, reconciliation: "RECONCILED" as const });
const snapshot = (): IntradayInput => ({
  schema_version: "sxu-intraday/1", configuration_hash: request.configuration_hash, request_hash: result.request_hash,
  as_of: "2026-11-13T09:00:00Z",
  sources: [{ source_id: "S1", instruction_at: "2026-11-13T10:00:00Z", available_at: "2026-11-13T13:00:00Z", cutoff_at: "2026-11-13T11:00:00Z", time_to_cash_minutes: 60, calendar: "OPEN", evidence: evidence() }],
  uses: [{ use_id: "U1", deadline_at: "2026-11-13T12:00:00Z", evidence: evidence() }],
});

describe("SXU intraday timing", () => {
  it("finds a noon deficit even though the end-of-day book balances", async () => {
    const report = await evaluateIntraday(request, result, snapshot());
    expect(report.status).toBe("COMPLETE");
    expect(report.timely_coverage).toBe(false);
    expect(report.groups[0].events).toEqual([
      expect.objectContaining({ incoming: 0, demand: 90, balance: -90 }),
      expect.objectContaining({ incoming: 90, demand: 0, balance: 0 }),
    ]);
    expect(report.groups[0].maximum_deficit).toBe(90);
  });
  it("counts funding available exactly at a deadline", async () => {
    const s = snapshot(); s.sources[0].available_at = "2026-11-13T12:00:00Z";
    const report = await evaluateIntraday(request, result, s);
    expect(report.timely_coverage).toBe(true);
    expect(report.groups[0].events).toEqual([expect.objectContaining({ incoming: 90, demand: 90, balance: 0 })]);
  });
  it("produces equivalent timing for equivalent instants in different offsets", async () => {
    const a = snapshot(), b = snapshot();
    b.sources[0].available_at = "2026-11-13T08:00:00-05:00";
    b.uses[0].deadline_at = "2026-11-13T07:00:00-05:00";
    const [x, y] = await Promise.all([evaluateIntraday(request, result, a), evaluateIntraday(request, result, b)]);
    expect(y.timely_coverage).toBe(x.timely_coverage);
    expect(y.groups[0].events.map(e => [e.incoming,e.demand,e.balance])).toEqual(x.groups[0].events.map(e => [e.incoming,e.demand,e.balance]));
  });
  it.each(["missing deadline", "unknown calendar", "missing origin", "expired evidence"])("withholds coverage when %s", async reason => {
    const s = snapshot();
    if (reason === "missing deadline") s.uses[0].deadline_at = null;
    if (reason === "unknown calendar") s.sources[0].calendar = "UNKNOWN";
    if (reason === "missing origin") s.sources[0].evidence.origin = null;
    if (reason === "expired evidence") s.sources[0].evidence.expires_at = "2026-11-13T09:00:00Z";
    const report = await evaluateIntraday(request, result, s);
    expect(report.status).toBe("INCOMPLETE"); expect(report.timely_coverage).toBeNull(); expect(report.groups).toEqual([]);
  });
  it.each(["closed", "cutoff"])("does not credit a source when %s", async reason => {
    const s = snapshot();
    if(reason === "closed") s.sources[0].calendar = "CLOSED";
    else s.sources[0].cutoff_at = "2026-11-13T09:30:00Z";
    const report = await evaluateIntraday(request, result, s);
    expect(report.timely_coverage).toBe(false); expect(report.groups[0].events[0].balance).toBe(-90);
    expect(report.blocked_sources).toContain("S1");
  });
  it("rejects a claimed availability before the declared time to cash", async () => {
    const s = snapshot(); s.sources[0].available_at = "2026-11-13T10:30:00Z";
    await expect(evaluateIntraday(request, result, s)).rejects.toThrow(/time.to.cash/i);
  });
  it("rejects tampered or unrelated solves", async () => {
    await expect(evaluateIntraday(request, {...result, verified:false}, snapshot())).rejects.toThrow();
    const s = snapshot(); s.configuration_hash = "0".repeat(64);
    await expect(evaluateIntraday(request, result, s)).rejects.toThrow();
  });
  it("keeps SIM evidence visible and binds the timing snapshot", async () => {
    const s = snapshot(), first = await evaluateIntraday(request, result, s);
    s.sources[0].evidence.provenance = "sim";
    const second = await evaluateIntraday(request, result, s);
    expect(second.contains_sim).toBe(true); expect(second.timing_hash).not.toBe(first.timing_hash);
  });
});

it("does not pool funding assigned to another use just because the legal entity matches", async () => {
  const vector = vectors[1], req = vector.request as SolveRequest;
  const s: IntradayInput = { ...snapshot(), configuration_hash: req.configuration_hash, request_hash: vector.result.request_hash,
    sources: [{ ...snapshot().sources[0], available_at: "2026-11-13T11:00:00Z" }],
    uses: [{use_id:"U1",deadline_at:"2026-11-13T13:00:00Z",evidence:evidence()}, {use_id:"U2",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}],
  };
  const report=await evaluateIntraday(req,vector.result,s);
  expect(report.timely_coverage).toBe(false);
  expect(report.groups[0].maximum_deficit).toBeCloseTo(60);
  expect(report.groups[0].events[1]).toMatchObject({ demand: 80, uncovered: 60 });
});

it("does not let a large unrelated use mask a smaller obligation's shortfall", async () => {
  const vector = await import("../../contracts/sources_uses/fixtures/intraday-mixed-scale.json");
  const req = vector.request as SolveRequest;
  const s: IntradayInput = {...snapshot(),configuration_hash:req.configuration_hash,request_hash:vector.result.request_hash,
    sources:[{...snapshot().sources[0],available_at:"2026-11-13T11:00:00Z"},{...snapshot().sources[0],source_id:"S2",available_at:"2026-11-13T11:00:00Z"}],
    uses:[{use_id:"U1",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()},{use_id:"U2",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}],
  };
  const report=await evaluateIntraday(req,vector.result,s);
  expect(report.groups[0].maximum_deficit).toBeCloseTo(1);
  expect(report.timely_coverage).toBe(false);
});

it("matches an independently calculated per-use ledger across timing permutations", async () => {
  const vector=vectors[1],req=vector.request as SolveRequest;
  for(const hour of [10,11,12,13,14]) {
    const s: IntradayInput={...snapshot(),configuration_hash:req.configuration_hash,request_hash:vector.result.request_hash,
      sources:[{...snapshot().sources[0],instruction_at:"2026-11-13T09:00:00Z",available_at:`2026-11-13T${hour}:00:00Z`,time_to_cash_minutes:0}],
      uses:[{use_id:"U1",deadline_at:"2026-11-13T13:00:00Z",evidence:evidence()},{use_id:"U2",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}],
    };
    const report=await evaluateIntraday(req,vector.result,s),reordered=await evaluateIntraday(req,vector.result,{...s,uses:[...s.uses].reverse()});
    expect(reordered.timing_hash).toBe(report.timing_hash);
    for(const row of report.groups[0].events) {
      const eventHour=new Date(row.at).getUTCHours();
      const u1=(hour<=eventHour?80:0)-(13<=eventHour?80:0);
      const u2=(hour<=eventHour?20:0)-(12<=eventHour?80:0);
      expect(row.uncovered).toBeCloseTo(Math.max(0,-u1)+Math.max(0,-u2));
    }
  }
});

it("binds the handoff to the allocation even if an equivalent-cost solve picks another source", async () => {
  const vector=await import("../../contracts/sources_uses/fixtures/intraday-equivalent-plans.json"),req=vector.request as SolveRequest;
  const first=structuredClone(vector.result),second=structuredClone(vector.result);
  const old=first.flows[0].source_id,other=old==="S1"?"S2":"S1";
  second.flows[0].source_id=other;
  for(const row of second.sources) {row.used=row.source_id===other?90:0;row.idle=100-row.used;}
  const s:IntradayInput={...snapshot(),configuration_hash:req.configuration_hash,request_hash:first.request_hash,
    sources:[{...snapshot().sources[0],source_id:"S1"},{...snapshot().sources[0],source_id:"S2"}]};
  const [a,b]=await Promise.all([evaluateIntraday(req,first,s),evaluateIntraday(req,second,s)]);
  expect(a.plan_hash).not.toBe(b.plan_hash);expect(a.timing_hash).not.toBe(b.timing_hash);
});

it("does not claim timely coverage when no positive obligations exist", async () => {
  const vector=await import("../../contracts/sources_uses/fixtures/intraday-zero-obligation.json"),req=vector.request as SolveRequest;
  const timing={...snapshot(),configuration_hash:req.configuration_hash,request_hash:vector.result.request_hash};
  await expect(evaluateIntraday(req,vector.result,timing)).rejects.toThrow(/positive obligation/i);
});

it("withholds a timing claim when evidence expiry is unknown",async()=>{
  const s=snapshot();s.uses[0].evidence.expires_at=null;
  const report=await evaluateIntraday(request,result,s);expect(report.status).toBe("INCOMPLETE");expect(report.timely_coverage).toBeNull();
});

it("AC-003 distinguishes unallocated soft demand from late or blocked funding", async () => {
  const vector = vectors[1], req = vector.request as SolveRequest;
  const timing: IntradayInput = {...snapshot(), configuration_hash:req.configuration_hash, request_hash:vector.result.request_hash,
    sources:[{...snapshot().sources[0], available_at:"2026-11-13T11:00:00Z"}],
    uses:[{use_id:"U1",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}, {use_id:"U2",deadline_at:"2026-11-13T12:00:00Z",evidence:evidence()}]};
  const report = await evaluateIntraday(req, vector.result, timing);
  expect(report.deadlines.find(row => row.use_id === "U2")!.timely).toBeCloseTo(20);
  expect(report.deadlines.find(row => row.use_id === "U2")).toMatchObject({late:0,blocked:0,unallocated:60,deadline_gap:60,missed:true});
});
