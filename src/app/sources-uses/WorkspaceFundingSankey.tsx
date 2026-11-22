import { useEffect, useId, useState } from "react";
import type { SolveRequest } from "@/lib/sourcesUsesContract";
import type { SolveResponse } from "@/lib/sourcesUsesSolver";
import type { LaneSolveRequest, LaneSolveResponse } from "@/lib/sourcesUsesLaneCost";
import { fundingSankey, layoutFundingSankey, type FundingSankey, type SankeyLink } from "@/lib/sourcesUsesSankey";
import { WorkspaceFundingLaneDetails } from "./WorkspaceFundingLaneDetails";

type Request = SolveRequest | LaneSolveRequest;
type Result = SolveResponse | LaneSolveResponse;
function ribbon(link: SankeyLink) {
  const { from: a, to: b, height: h } = link, mid = (a.x + b.x) / 2;
  return `M${a.x},${a.y} C${mid},${a.y} ${mid},${b.y} ${b.x},${b.y} L${b.x},${b.y + h} C${mid},${b.y + h} ${mid},${a.y + h} ${a.x},${a.y + h} Z`;
}
const short = (value: string) => value.length > 22 ? `${value.slice(0, 19)}…` : value;

export function WorkspaceFundingSankey({ request, result }: { request: Request; result: Result }) {
  const [saved, setSaved] = useState<{ request: Request; result: Result; graph: FundingSankey; layout: ReturnType<typeof layoutFundingSankey> } | null>(null);
  const [failure, setFailure] = useState<{ request: Request; result: Result; message: string } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsId = useId();
  useEffect(() => {
    let cancelled = false; setSaved(null); setFailure(null); setSelectedId(null);
    void fundingSankey(request, result).then(graph => { if (!cancelled) { const layout = layoutFundingSankey(graph); setSaved({ request, result, graph, layout }); } })
      .catch(cause => { if (!cancelled) setFailure({ request, result, message: cause instanceof Error ? cause.message : "Sankey unavailable." }); });
    return () => { cancelled = true; };
  }, [request, result]);
  const current = saved?.request === request && saved.result === result ? saved : null;
  const graph = current?.graph ?? null;
  const error = failure?.request === request && failure.result === result ? failure.message : null;
  const layout = current?.layout ?? null;
  const selected = graph?.lanes.find(lane => lane.id === selectedId);
  const selectKey = (event: React.KeyboardEvent, id: string) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedId(id); }
    if (event.key === "Escape") { event.preventDefault(); setSelectedId(null); }
  };
  return <section aria-label="Verified funding Sankey" className="min-w-0 space-y-3">
    <div><h3 className="font-semibold text-term-text">Funding Sankey</h3><p>Ribbon widths share one amount scale. Nominal draw splits into delivered coverage and haircut reduction. Haircut reduction is coverage withheld by the model.</p></div>
    {error ? <p role="alert">{error} The funding diagram is unavailable.</p> : !graph || !layout ? <p role="status">Verifying the funding allocation for the Sankey…</p> : <>
      <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono" data-testid="sxu-sankey-totals"><span>Nominal draw {graph.totals.nominal}</span><span>Delivered coverage {graph.totals.coverage}</span><span>Haircut reduction {graph.totals.reduction}</span><span>{graph.currency} · {graph.source_mode}</span></p>
      {layout.omitted ? <p role="status">The diagram supports at most 80 positive lanes. All {graph.lanes.length} lanes remain in the reconciliation table.</p> : !layout.links.length ? <p>No positive nominal allocation. There are no funding ribbons.</p> :
        <div className="max-h-[34rem] overflow-auto rounded border border-term-border bg-term-panel" role="region" tabIndex={0} aria-label="Scrollable funding Sankey">
          <svg role="group" aria-label="Verified funding Sankey, nominal draw through lanes to coverage and haircut reduction" viewBox={`0 0 ${layout.width} ${layout.height}`} className="block w-full min-w-[720px]">
            <g className="fill-term-text-mute" fontSize="11"><text x="150" y="18">NOMINAL DRAW</text><text x="455" y="18">FUNDING LANES</text><text x="760" y="18">COVERAGE / REDUCTION</text></g>
            {graph.lanes.map(lane => { const anchor = layout.nodes.find(node => node.kind === "lane" && node.id === lane.id)!; return <g key={lane.id} role="button" tabIndex={0} aria-label={`Inspect ribbon ${lane.source_id} to ${lane.use_id}`} aria-pressed={selectedId === lane.id} aria-controls={detailsId}
              onPointerEnter={() => setSelectedId(lane.id)} onFocus={() => setSelectedId(lane.id)} onClick={() => setSelectedId(lane.id)} onKeyDown={event => selectKey(event, lane.id)} className="group cursor-pointer outline-none">
              {layout.links.filter(link => link.lane_id === lane.id).map(link => <path key={link.kind} d={ribbon(link)} className={link.kind === "haircut" ? "fill-term-amber" : link.kind === "nominal" ? "fill-term-blue" : "fill-term-cyan"} fillOpacity={selectedId === lane.id ? 0.8 : selectedId ? 0.25 : 0.45}><title>{lane.source_id} → {lane.use_id} · {link.kind}</title></path>)}
              <rect data-testid="sankey-focus-ring" x={anchor.x - 5} y={anchor.y - 5} width="22" height={anchor.height + 10} fill="none" className="stroke-term-text opacity-0 group-focus-visible:opacity-100" strokeWidth="2" pointerEvents="none" aria-hidden="true" />
            </g>; })}
            {layout.nodes.map(node => <g key={node.key}>
              {node.kind === "lane" && selectedId === node.id && <rect x={node.x - 3} y={node.y - 3} width="18" height={node.height + 6} fill="none" className="stroke-term-amber" strokeWidth="2" pointerEvents="none" aria-hidden="true" />}
              <rect x={node.x} y={node.y} width="12" height={node.height} className={node.kind === "haircut" ? "fill-term-amber" : "fill-term-cyan"} />
              <text x={node.kind === "use" || node.kind === "haircut" ? node.x + 18 : node.x - 8} y={node.y + node.height / 2 + 4} textAnchor={node.kind === "use" || node.kind === "haircut" ? "start" : "end"} className="fill-term-text" fontSize="11">{short(node.kind === "lane" || node.kind === "haircut" ? node.label : node.id)}<title>{node.label}</title></text>
            </g>)}
          </svg>
        </div>}
      <p className="text-2xs">Focus or select a ribbon or table lane to inspect it. Escape clears the inspection.</p>
      <p className="sr-only" aria-live="polite">{selected ? `Inspecting lane ${selected.source_id} to ${selected.use_id}: nominal ${selected.nominal}, coverage ${selected.coverage}, haircut reduction ${selected.reduction} ${graph.currency}.` : "No funding lane selected."}</p>
      <div id={detailsId}>{selected && <WorkspaceFundingLaneDetails lane={selected} currency={graph.currency} />}</div>
      <div className="overflow-x-auto"><table aria-label="Sankey allocation reconciliation" className="w-full min-w-[560px] text-left text-2xs"><caption className="py-2 text-left">Exact amounts from the verified allocation, in {graph.currency}. Source capacity and unmet demand are shown in the tables below.</caption><thead><tr><th>Source</th><th>Use</th><th>Nominal draw</th><th>Delivered coverage</th><th>Haircut reduction</th></tr></thead><tbody>{graph.lanes.map(lane => <tr key={lane.id} className="border-t border-term-border"><td><button type="button" aria-label={`Inspect ${lane.source_id} to ${lane.use_id} in table`} aria-pressed={selectedId === lane.id} aria-controls={detailsId} onFocus={() => setSelectedId(lane.id)} onClick={() => setSelectedId(lane.id)} onKeyDown={event => selectKey(event, lane.id)} className="rounded px-1 py-1 text-term-cyan underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-term-amber">{lane.source_id}</button></td><td>{lane.use_id}</td><td>{lane.nominal}</td><td>{lane.coverage}</td><td>{lane.reduction}</td></tr>)}</tbody><tfoot className="border-t border-term-border font-semibold text-term-text"><tr><th colSpan={2}>Flow totals</th><td>{graph.totals.nominal}</td><td>{graph.totals.coverage}</td><td>{graph.totals.reduction}</td></tr></tfoot></table></div>
      <details className="text-2xs"><summary>Service total precision</summary><p>Verified service totals use binary floating point and reconcile within the verifier tolerance. The table sums the received flow values as exact decimals.</p><p>Reported nominal {graph.reported.nominal}; reported minus flow total {graph.reported.nominal_difference}. Reported coverage {graph.reported.coverage}; reported minus flow total {graph.reported.coverage_difference}.</p></details>
    </>}
  </section>;
}
