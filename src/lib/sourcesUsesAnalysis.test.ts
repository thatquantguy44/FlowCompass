import { describe,expect,it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/analysis-vectors.json";
import { analysisReport,assertAnalysisContext,type AnalysisRequest } from "./sourcesUsesAnalysis";
import { verifySolveResponse } from "./sourcesUsesSolver";

describe("SXU source evidence and current-plan equivalence",()=>{
  it.each(vectors)("independently reproduces Python $name",async({request,result})=>{
    const input=request as AnalysisRequest;assertAnalysisContext(input.solve_request,input.context);
    const solve=await verifySolveResponse(input.solve_request,result.solve);
    const actual=await analysisReport(input,solve);
    expect(actual.analysis_hash).toBe(result.analysis.analysis_hash);
    expect(actual.evidence).toEqual(result.analysis.evidence);
    expect(actual.evidence_summary).toBe(result.analysis.evidence_summary);
    expect(actual.comparison.status).toBe(result.analysis.comparison.status);
    if(actual.comparison.net_savings_horizon!==null) expect(actual.comparison.net_savings_horizon).toBeCloseTo(result.analysis.comparison.net_savings_horizon!,10);
  });
  it.each(['date','binding','duplicate','unknown'])("rejects invalid %s evidence",(kind)=>{
    const input=structuredClone(vectors[0].request) as AnalysisRequest;
    if(kind==='date')input.context.as_of='2026-02-30T13:00:00Z';
    if(kind==='binding')input.context.configuration_hash='0'.repeat(64);
    if(kind==='duplicate')input.context.sources.push(input.context.sources[0]);
    if(kind==='unknown')input.context.sources[0].source_id='UNKNOWN';
    expect(()=>assertAnalysisContext(input.solve_request,input.context)).toThrow();
  });
});

import invalid from "../../contracts/sources_uses/fixtures/analysis-invalid-vectors.json";
it.each(invalid)("rejects shared invalid timestamp %#",(input)=>{
  expect(()=>assertAnalysisContext(input.solve_request as AnalysisRequest["solve_request"],input.context)).toThrow();
});
