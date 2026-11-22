import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { presentationFromVerifiedSolve } from "@/lib/sourcesUsesPresentation";
import type { LaneSolveResponse } from "@/lib/sourcesUsesLaneCost";
import type { LaneSolveRequest } from "@/lib/sourcesUsesLaneCost";
import type { SolveRequest } from "@/lib/sourcesUsesContract";
import type { SolveResponse } from "@/lib/sourcesUsesSolver";
import { WorkspaceFundingSankey } from "./WorkspaceFundingSankey";

const fmt=(value:number)=>value.toLocaleString(undefined,{maximumFractionDigits:6});
const pct=(value:number|null)=>value===null?"Unavailable":`${fmt(value)}%`;
function Bar({value}:{value:number|null}) {
  return <div className="h-1.5 w-full overflow-hidden rounded bg-term-panel-3" aria-hidden="true"><div className="h-full bg-term-cyan" style={{width:`${Math.max(0,Math.min(100,value??0))}%`}} /></div>;
}

export function WorkspaceResultVisuals({configuration,request,result}:{configuration:SourcesUsesConfiguration;request:SolveRequest|LaneSolveRequest;result:SolveResponse|LaneSolveResponse}) {
  const view=presentationFromVerifiedSolve(result);
  const sourceNames=new Map(configuration.sources.map(row=>[row.id,row.label]));
  const useNames=new Map(configuration.uses.map(row=>[row.id,row.label]));
  return <section aria-label="Verified allocation charts" className="space-y-4 border-t border-term-border pt-3">
    <WorkspaceFundingSankey request={request} result={result} />
    <div className="grid gap-4 lg:grid-cols-2">
      <div><h3 className="font-semibold text-term-text">Source utilization</h3><table aria-label="Source utilization" className="w-full text-left"><thead><tr><th>Source</th><th>Used / capacity</th><th>Utilization</th></tr></thead><tbody>{view.sources.map(row=><tr key={row.source_id}><td>{sourceNames.get(row.source_id)} ({row.source_id})</td><td>{fmt(row.used)} / {fmt(row.capacity)}</td><td className="min-w-20">{pct(row.percent)}<Bar value={row.percent} /></td></tr>)}</tbody></table></div>
      <div><h3 className="font-semibold text-term-text">Use coverage</h3><table aria-label="Use coverage" className="w-full text-left"><thead><tr><th>Use</th><th>Coverage / demand</th><th>Coverage</th></tr></thead><tbody>{view.uses.map(row=><tr key={row.use_id}><td>{useNames.get(row.use_id)} ({row.use_id})</td><td>{fmt(row.coverage)} / {fmt(row.demand)}</td><td className="min-w-20">{pct(row.percent)}<Bar value={row.percent} /></td></tr>)}</tbody></table></div>
    </div>
    <div><h3 className="font-semibold text-term-text">Annual objective breakdown</h3><p>Funding cost {fmt(view.cost.funding)}{result.api_schema_version === "2.0.0" ? ` + declared lane cost ${fmt(view.cost.lane)}` : ""} + soft-use shortfall penalties {fmt(view.cost.shortfall)} = objective {fmt(view.cost.objective)} {result.currency}. Other PoC penalty terms are not included.</p></div>
  </section>;
}
