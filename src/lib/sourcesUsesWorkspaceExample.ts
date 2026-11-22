import { newId, SOURCES_USES_SCHEMA_VERSION, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { canonicalJson, toConfigurationContent, type SolveRequest } from "./sourcesUsesContract";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";

/** Handwritten fictional USD-million book; never loaded into a user book implicitly. */
export function createWorkspaceExample(id = newId("cfg")): SourcesUsesConfiguration {
  const common = { currency:"USD", legalEntity:"Fictional entity", assetClass:"Cash", tenorDays:1, priorityTier:1, minimum:null, maximum:null, lotSize:null, tags:["SIM"], provenance:"sim" as const };
  return {
    schemaVersion:SOURCES_USES_SCHEMA_VERSION, id, name:"SIM · Funding review example", updatedAt:new Date().toISOString(),
    description:"Fictional USD millions. Example inputs and current plan; not real funding data.",
    sources:[
      {...common,id:"S1",label:"Fictional low-cost funding",category:"Funding",amount:100,costBps:100,haircutPct:0,internality:"internal"},
      {...common,id:"S2",label:"Fictional higher-cost funding",category:"Funding",amount:100,costBps:300,haircutPct:0,internality:"internal"},
    ],
    uses:[{...common,id:"U1",label:"Fictional obligation",category:"Obligation",amount:90,bidBps:0,policy:"hard",shortfallPenaltyBps:1000}],
    compatibility:[{sourceId:"S1",useId:"U1",status:"allowed",note:"Fictional example",provenance:"sim"},{sourceId:"S2",useId:"U1",status:"allowed",note:"Fictional example",provenance:"sim"}],
  };
}

function matchesExample(content: SolveRequest["configuration"]): boolean {
  return canonicalJson(content) === canonicalJson(toConfigurationContent(createWorkspaceExample("sample-comparison")));
}
export function isWorkspaceExample(configuration: SourcesUsesConfiguration): boolean {
  return matchesExample(toConfigurationContent(configuration));
}
/** The baseline is deliberately fictional, not derived from a solve or a real current position. */
export function workspaceExampleEvidence(request: SolveRequest, asOf: string) {
  if (request.currency !== "USD" || !matchesExample(request.configuration)) throw new Error("The sample evidence is available only for the unchanged fictional SIM example.");
  return {...syntheticEvidenceTemplate(request,asOf),baseline:{configuration_hash:request.configuration_hash,as_of:asOf,currency:"USD",flows:[{source_id:"S2",use_id:"U1",nominal:90}],movement_cost_bps:1}};
}
