import { adaptFundingLedger } from "./sourcesUsesFundingAdapter";
import { workspaceRequest } from "./sourcesUsesClient";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import { verifySolveResponse } from "./sourcesUsesSolver";
import type { SolveRequest } from "./sourcesUsesContract";
import { createIntradaySettlementTiming } from "./sourcesUsesDemoEvidence";
import { evaluateIntraday } from "./sourcesUsesIntraday";
import { runCapacityExplanation } from "./sourcesUsesExplanation";
import { createCaseBundle, checkCaseBundle } from "./sourcesUsesCaseBundle";
import { verifyAnalysisResponse, type AnalysisRequest } from "./sourcesUsesAnalysis";
import expectations from "./sourcesUsesDemoExpectations.json";

export const SHOWCASE_STEPS = [
  ["adapter","Funding-data contract"], ["payments","Payment-day triage"], ["outage","Source outage"],
  ["resilience","Cost of resilience"], ["intraday","Intraday timing"], ["explanation","Explain the change"], ["replay","Historical replay"],
] as const;
export type ShowcaseStepId = typeof SHOWCASE_STEPS[number][0];
export interface ShowcaseStep {id:ShowcaseStepId; summary:string; details:unknown}
export interface ShowcaseRuntime {solve:(request:SolveRequest)=>Promise<unknown>; analyze:(request:AnalysisRequest)=>Promise<unknown>}

/** One reproducible narrative; all current results require fresh independently checked service calls. */
export async function runPlatformShowcase(packetText:string,runtime:ShowcaseRuntime,onStep:(step:ShowcaseStep)=>void) {
  const steps:ShowcaseStep[]=[];
  const publish=(id:ShowcaseStepId,summary:string,details:unknown)=>{const step={id,summary,details};steps.push(step);onStep(step);};
  const adapter=await adaptFundingLedger(packetText);
  if(adapter.status!=="READY" || !adapter.mapped.configuration || !adapter.mapped.context)throw new Error("The funding adapter example was rejected.");
  const adapterBook=adapter.mapped.configuration;
  const request=await workspaceRequest(adapterBook,true),solve=await verifySolveResponse(request,await runtime.solve(request));
  if(!solve.verified || !solve.totals)throw new Error("No verified adapter allocation is available.");
  publish("adapter",`Verified ${solve.totals.coverage.toLocaleString("en-US")} / ${solve.totals.demand.toLocaleString("en-US")} individual USD; modeled annual cost ${solve.totals.funding_cost_annual.toFixed(2)} USD. Origin unauthenticated.`,{receipt:adapter.receipt,request,solve});
  async function demo(pack:string,variant:"base"|"stress") {
    const book=createDemoConfiguration(pack,variant,`showcase-${pack}-${variant}`);
    // Stable IDs and timestamps keep exported inputs reproducible without touching browser storage.
    book.updatedAt="2026-11-27T09:00:00.000Z";
    const request=await workspaceRequest(book,true),result=await verifySolveResponse(request,await runtime.solve(request));
    const pin=expectations.entries.find(row=>row.pack_id===pack&&row.variant_id===variant);
    if(!pin || !result.verified || !result.totals || result.configuration_hash!==pin.configuration_hash || result.request_hash!==pin.request_hash || Math.abs(result.totals.coverage-pin.coverage!)>1e-7 || Math.abs(result.totals.funding_cost_annual-pin.funding_cost_annual!)>1e-7)throw new Error(`No matching verified ${pack} ${variant} allocation is available.`);
    return {book,request,result};
  }
  const payments=await demo("payment-day-triage","stress");
  publish("payments",`Hard payments remain covered; total modeled shortfall ${payments.result.totals!.shortfall.toFixed(2)} USD millions follows soft-use priorities.`,payments);
  const outageBase=await demo("counterparty-outage","base"),outage=await demo("counterparty-outage","stress");
  publish("outage",`Declared source removal changes coverage from ${outageBase.result.totals!.coverage} to ${outage.result.totals!.coverage} USD millions.`,{base:outageBase,scenario:outage});
  const costBase=await demo("cost-resilience","base"),cost=await demo("cost-resilience","stress");
  publish("resilience",`Modeled annual funding cost changes from ${costBase.result.totals!.funding_cost_annual.toFixed(3)} to ${cost.result.totals!.funding_cost_annual.toFixed(3)} USD millions/year; this is a declared funding-mix comparison.`,{base:costBase,scenario:cost});
  const timely=await demo("intraday-settlement","base"),late=await demo("intraday-settlement","stress");
  const baseTiming=await evaluateIntraday(timely.request,timely.result,await createIntradaySettlementTiming(timely.book,"complete"));
  const lateTiming=await evaluateIntraday(late.request,late.result,await createIntradaySettlementTiming(late.book,"complete"));
  publish("intraday",`Both amount solves cover 140 USD millions; late funding leaves an 80 USD-million settlement deadline gap.`,{base:baseTiming,scenario:lateTiming,base_solve:timely,scenario_solve:late});
  const explanation=await runCapacityExplanation(outageBase.request,outageBase.result,"COUNTERPARTY_LINE",-70,runtime.solve);
  publish("explanation",`Only COUNTERPARTY_LINE capacity changes, 70 → 0. Modeled shortfall changes by ${explanation.shortfall_change} USD millions.`,explanation);
  const analysisRequest:AnalysisRequest={api_schema_version:"sxu-analysis/1",solve_request:request,context:adapter.mapped.context};
  const analysis=await verifyAnalysisResponse(analysisRequest,await runtime.analyze(analysisRequest));
  const bundle=await createCaseBundle(adapterBook,{request:analysisRequest,result:analysis},{sourceMapPacketText:adapter.sourceMapPacketText,sourceLineage:adapter.mapped.lineage!});
  const checked=await checkCaseBundle(JSON.stringify(bundle));
  const fresh=await verifySolveResponse(request,await runtime.solve(await workspaceRequest(checked.configuration,true)));
  if(!fresh.verified || !fresh.totals || fresh.request_hash!==solve.request_hash || Math.abs(fresh.totals.funding_cost_annual-solve.totals.funding_cost_annual)>1e-7)throw new Error("Fresh replay did not reproduce the adapter funding result.");
  publish("replay","Historical bundle identities checked; copied inputs re-solved and verified. Stored results remain historical.",{identities:bundle.identities,fresh_request_hash:fresh.request_hash});
  return {schema_version:"sxu-platform-showcase/1",origin_authenticated:false,source_packet:JSON.parse(packetText) as unknown,steps,adapter,bundle,
    limitations:["All inputs and evidence are fictional SIM claims.","Adapter amounts are individual USD; gallery amounts are USD millions. No unit conversion or cross-book total is performed.","Results establish modeled feasibility and cost, not availability, settlement, realized savings or source authentication."]};
}
