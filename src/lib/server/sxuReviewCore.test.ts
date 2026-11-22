import { describe,expect,it } from "vitest";
import vectors from "../../../contracts/sources_uses/fixtures/analysis-vectors.json";
import type {AnalysisRequest} from "@/lib/sourcesUsesAnalysis";
import { buildAuthenticatedReview } from "./sxuReviewCore";
const artifact={request:vectors[0].request as AnalysisRequest,result:vectors[0].result};
const draft={disposition:"APPROVE" as const,reason:"Reviewed the funding plan."};
const at=new Date("2026-11-13T16:00:00Z");
describe("server-bound SXU reviews",()=>{
  it("binds a database-authenticated reviewer and trusted server time to the fresh verified plan",async()=>{
    const row=await buildAuthenticatedReview(artifact,artifact.result,draft,"analyst_a",at,null);
    expect(row).toMatchObject({schema_version:"sxu-postgres-review/1",reviewer_id:"analyst_a",authentication:"POSTGRES_SCRAM",recorded_at:"2026-11-13T16:00:00.000Z",disposition:"APPROVE",source_mode:"USER_INPUT",previous_hash:null});
    expect(row.record_hash).toMatch(/^[a-f0-9]{64}$/);expect(row.analysis_hash).toBe(vectors[0].result.analysis.analysis_hash);expect(JSON.stringify(row)).not.toContain("flows");
  });
  it("refuses user-selected reviewer identities and unverified data",async()=>{
    await expect(buildAuthenticatedReview(artifact,artifact.result,{...draft,reviewer:"spoofed"} as typeof draft,"analyst_a",at,null)).rejects.toThrow();
    const tampered=structuredClone(artifact);tampered.result.analysis.comparison.net_savings_horizon=999;
    await expect(buildAuthenticatedReview(tampered,artifact.result,draft,"analyst_a",at,null)).rejects.toThrow();
    await expect(buildAuthenticatedReview(artifact,{...artifact.result,solve:{...artifact.result.solve,flows:[]}},draft,"analyst_a",at,null)).rejects.toThrow();
  });
  it("never approves a SIM plan and preserves its source label for a request for changes",async()=>{
    const sim={request:vectors[6].request as AnalysisRequest,result:vectors[6].result};
    await expect(buildAuthenticatedReview(sim,sim.result,draft,"analyst_a",at,null)).rejects.toThrow();
    const row=await buildAuthenticatedReview(sim,sim.result,{...draft,disposition:"NEEDS_CHANGES"},"analyst_a",at,null);
    expect(row.source_mode).toBe("MIXED");expect(row.disposition).toBe("NEEDS_CHANGES");
  });
  it("refuses expired approvals and invalid or missing authenticated principals",async()=>{
    await expect(buildAuthenticatedReview(artifact,artifact.result,draft,"analyst_a",new Date("2026-11-14T13:00:00Z"),null)).rejects.toThrow();
    await expect(buildAuthenticatedReview(artifact,artifact.result,draft,"",at,null)).rejects.toThrow();
  });
});

it("authenticates a v2 review bound to the fresh lane-aware allocation",async()=>{
  const {default:lane}=await import("../../../contracts/sources_uses/fixtures/lane-analysis-v2-vector.json");
  const v2={request:lane.request as import("@/lib/sourcesUsesAnalysis").LaneAnalysisRequest,result:lane.result};
  const row=await buildAuthenticatedReview(v2,v2.result,draft,"analyst_a",at,null);
  expect(row.model_version).toBe("sxu-continuous-lp/2");
  expect(row.configuration_hash).toBe(v2.request.solve_request.configuration_hash);
  const tampered=structuredClone(v2.result);tampered.analysis.comparison.proposed_cost_annual=0;
  await expect(buildAuthenticatedReview(v2,tampered,draft,"analyst_a",at,null)).rejects.toThrow();
});
