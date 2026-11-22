import type { FundingSankeyLane } from "@/lib/sourcesUsesSankey";

export function WorkspaceFundingLaneDetails({ lane, currency }: { lane: FundingSankeyLane; currency: string }) {
  const details = lane.inspection, cost = details.lane_cost;
  const facts = [
    ["Nominal draw", `${lane.nominal} ${currency}`], ["Delivered coverage", `${lane.coverage} ${currency}`], ["Haircut reduction", `${lane.reduction} ${currency}`],
    ["Configured source haircut", `${details.haircut_pct}%`], ["Source classification", details.internality], ["Eligibility", "Explicitly allowed"],
    ["Source", `${details.source_label} (${lane.source_id})`], ["Use", `${details.use_label} (${lane.use_id})`],
    ["Source legal entity", details.source_entity], ["Use legal entity", details.use_entity],
    ["Source provenance", details.source_provenance], ["Use provenance", details.use_provenance], ["Eligibility provenance", details.rule_provenance],
    ["Source rate", `${details.source_cost_bps} annual bps`], ["Annual source cost", `${details.source_cost_annual} ${currency}`],
    ["Lane charge", cost.status === "NOT_IN_MODEL" ? "No lane-cost term in v1" : cost.status === "UNREPORTED" ? "Unreported; modeled 0" : `${cost.bps} annual bps · ${cost.provenance}`],
    ["Annual declared lane cost", cost.status === "NOT_IN_MODEL" ? "Not applicable" : cost.annual_cost === null ? "Not reported" : `${cost.annual_cost} ${currency}`],
    ["Annual funding contribution", `${details.total_funding_cost_annual} ${currency}`],
  ];
  return <section aria-label="Funding lane inspection" className="space-y-2 rounded border border-term-border bg-term-panel p-3">
    <h4 className="font-semibold text-term-text">Lane {lane.source_id} → {lane.use_id}</h4>
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-2xs text-term-text-mute">{label}</dt><dd className="break-words font-mono text-term-text">{value}</dd></div>)}</dl>
    {details.rule_note && <p className="break-words">Eligibility note: {details.rule_note}</p>}
    <p className="text-2xs">Annual funding contribution includes source and modeled lane cost. Soft-use shortfall penalties remain in the objective breakdown. Provenance is declared; this view does not authenticate its origin.</p>
  </section>;
}
