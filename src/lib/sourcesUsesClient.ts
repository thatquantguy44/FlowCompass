import { validateConfiguration, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { toSolveRequest } from "./sourcesUsesContract";
import { verifySolveResponse } from "./sourcesUsesSolver";

export async function workspaceRequest(configuration: SourcesUsesConfiguration, allowSim: boolean) {
  const issues = validateConfiguration(configuration);
  if (issues.length) throw new Error(issues[0].message);
  const records = [...configuration.sources, ...configuration.uses];
  if (!configuration.sources.length || !configuration.uses.length) throw new Error("Add at least one source and one use.");
  const currencies = new Set(records.map((r) => r.currency));
  if (currencies.size !== 1) throw new Error("A solve requires exactly one currency. No FX conversion is applied.");
  if (!allowSim && [...records, ...configuration.compatibility].some((r) => r.provenance === "sim")) throw new Error("This book contains SIM records. Turn SIM on to solve it.");
  if (records.some((r) => (r.minimum ?? 0) > 0 || (r.lotSize ?? 0) > 0)) throw new Error("Positive minimum tickets and lot sizes require the later MIP capability.");
  return toSolveRequest(configuration, records[0].currency);
}

export async function solveWorkspace(configuration: SourcesUsesConfiguration, signal: AbortSignal, allowSim: boolean) {
  const request=await workspaceRequest(configuration,allowSim);
  const response = await fetch("/api/sources-uses/solve", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal});
  if (!response.ok) {
    const error=await response.json().catch(()=>null) as {code?:string}|null;
    if(error?.code === "NUMERICAL_RANGE_UNSUPPORTED") throw new Error("This book exceeds the LP numerical limits. Review amount, coefficient and haircut ranges.");
    throw new Error(response.status === 503 ? "SXU service is unavailable or unconfigured. Check the local service and credentials." : `The SXU service rejected this request (${response.status}).`);
  }
  const result = await verifySolveResponse(request,await response.json());
  return { request, result };
}
