import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/resilience-vectors.json";
import { compareResilienceAllocations } from "./sourcesUsesResilienceComparison";
import type { resilienceReport } from "./sourcesUsesResilience";
import type { SolveResponse } from "./sourcesUsesSolver";

type Report = Awaited<ReturnType<typeof resilienceReport>>;
const fixture = (index:number) => vectors[index].result as unknown as {base:{solve:SolveResponse};resilience:Report};

describe("rollover comparison", () => {
  it.each([[0,0,100,90],[1,50,50,40]])("reconciles capacity and replacement flows for fixture %s", (index, remaining, unavailable, replacement) => {
    const value=fixture(index), comparison=compareResilienceAllocations(value.base.solve,value.resilience);
    expect(comparison.sources.find(row=>row.source_id==="S1")).toMatchObject({original_capacity:100,scenario_capacity:remaining,unavailable_capacity:unavailable,base_draw:90,scenario_draw:remaining,draw_change:remaining-90});
    expect(comparison.sources.find(row=>row.source_id==="S2")).toMatchObject({original_capacity:100,scenario_capacity:100,unavailable_capacity:0,base_draw:0,scenario_draw:replacement,draw_change:replacement});
    expect(comparison.flows.find(row=>row.source_id==="S2"&&row.use_id==="U1")).toMatchObject({base_nominal:0,scenario_nominal:replacement,nominal_change:replacement});
    expect(comparison.uses[0]).toMatchObject({base_coverage:90,scenario_coverage:90,base_shortfall:0,scenario_shortfall:0});
  });
  it("is invariant to response row ordering",()=>{
    const value=fixture(1), reversed=structuredClone(value);
    reversed.base.solve.flows.reverse();reversed.base.solve.sources.reverse();reversed.resilience.sources.reverse();reversed.resilience.scenario!.result.flows.reverse();
    expect(compareResilienceAllocations(reversed.base.solve,reversed.resilience)).toEqual(compareResilienceAllocations(value.base.solve,value.resilience));
  });
  it("withholds scenario allocations for an infeasible solve while retaining assumed capacity",()=>{
    const value=structuredClone(fixture(0));
    value.resilience.scenario!.result.verified=false;value.resilience.scenario!.result.status="infeasible";
    const comparison=compareResilienceAllocations(value.base.solve,value.resilience);
    expect(comparison.sources.find(row=>row.source_id==="S1")).toMatchObject({unavailable_capacity:100,base_draw:90,scenario_draw:null,draw_change:null});
    expect(comparison.flows).toEqual([]);expect(comparison.uses).toEqual([]);
  });
});
