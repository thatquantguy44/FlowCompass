import { assertSolveRequestShape, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { verifySolveResponse } from "./sourcesUsesSolver";
import { verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";
import { addDecimal, compareDecimal, decimal, decimalString, multiplyDecimal, subtractDecimal, type Decimal } from "./sourcesUsesDecimal";

export interface FundingSankeyNode { id: string; label: string; amount: string; kind: "source" | "use" | "haircut" }
export interface FundingLaneInspection {
  source_label: string; use_label: string; source_entity: string; use_entity: string; source_provenance: string; use_provenance: string;
  rule_provenance: string; rule_note: string; internality: string; haircut_pct: number; source_cost_bps: number; source_cost_annual: string;
  lane_cost: { status: "NOT_IN_MODEL" | "UNREPORTED" | "DECLARED"; bps: number | null; provenance: string | null; annual_cost: string | null };
  total_funding_cost_annual: string;
}
export interface FundingSankeyLane { id: string; source_id: string; use_id: string; nominal: string; coverage: string; reduction: string; inspection: FundingLaneInspection }
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const zero = decimal(0);

/** Re-verify the artifact; flow-derived amounts stay independent of tolerant summaries. */
export async function fundingSankey(request: SolveRequest | LaneSolveRequest, input: unknown) {
  if (request.api_schema_version === "1.0.0") {
    assertSolveRequestShape(request);
    if (await configurationHash(request.configuration) !== request.configuration_hash) throw new Error("Configuration hash mismatch.");
  } else if (request.api_schema_version !== "2.0.0") throw new Error("Unsupported Sankey request version.");
  const configuration = request.configuration, sourceIds = new Set(configuration.sources.map(row => row.id)), useIds = new Set(configuration.uses.map(row => row.id));
  const pairs = configuration.compatibility.map(row => JSON.stringify([row.source_id, row.use_id]));
  if (sourceIds.size !== configuration.sources.length || useIds.size !== configuration.uses.length || new Set(pairs).size !== pairs.length ||
      [...configuration.sources, ...configuration.uses].some(row => row.currency !== request.currency) ||
      configuration.compatibility.some(row => !sourceIds.has(row.source_id) || !useIds.has(row.use_id))) throw new Error("Invalid Sankey record identities or currency.");
  if ([...configuration.sources, ...configuration.uses].some(row => (row.minimum ?? 0) > 0 || (row.lot_size ?? 0) > 0)) throw new Error("Positive minimum tickets and lot sizes require the later MIP capability.");
  if ([...configuration.sources, ...configuration.uses].some(row => row.amount > 1e12)) throw new Error("Record amounts exceed the supported numerical range.");
  const result = request.api_schema_version === "2.0.0" ? await verifyLaneSolveResponse(request, input) : await verifySolveResponse(request, input);
  if (!result.verified || result.status !== "optimal" || !result.totals) throw new Error("A verified optimal allocation is required for the Sankey.");
  if (result.flows.some(flow => flow.coverage < 0 || flow.nominal === 0 && flow.coverage !== 0)) throw new Error("Coverage is outside nominal draw bounds; the Sankey cannot reconcile.");
  const sourceAmounts = new Map<string, Decimal>(), useAmounts = new Map<string, Decimal>();
  const sources = new Map(configuration.sources.map(row => [row.id, row])), uses = new Map(configuration.uses.map(row => [row.id, row]));
  const rules = new Map(configuration.compatibility.map(row => [JSON.stringify([row.source_id, row.use_id]), row]));
  const costs = new Map(request.api_schema_version === "2.0.0" ? request.lane_costs.map(row => [JSON.stringify([row.source_id, row.use_id]), row]) : []);
  const annual = (amount: Decimal, bps: number) => { const cost = multiplyDecimal(amount, decimal(bps)); return cost.coefficient === 0n ? zero : { ...cost, exponent: cost.exponent - 4 }; };
  let nominal = zero, coverage = zero, reduction = zero;
  const lanes = [...result.flows].filter(flow => flow.nominal > 0)
    .sort((a, b) => compare(a.source_id, b.source_id) || compare(a.use_id, b.use_id)).map(flow => {
      const draw = decimal(flow.nominal), delivered = decimal(flow.coverage), withheld = subtractDecimal(draw, delivered);
      if (compareDecimal(delivered, zero) < 0 || compareDecimal(withheld, zero) < 0) throw new Error("Coverage is outside nominal draw bounds; the Sankey cannot reconcile.");
      nominal = addDecimal(nominal, draw); coverage = addDecimal(coverage, delivered); reduction = addDecimal(reduction, withheld);
      sourceAmounts.set(flow.source_id, addDecimal(sourceAmounts.get(flow.source_id) ?? zero, draw));
      useAmounts.set(flow.use_id, addDecimal(useAmounts.get(flow.use_id) ?? zero, delivered));
      const id = JSON.stringify([flow.source_id, flow.use_id]), source = sources.get(flow.source_id)!, use = uses.get(flow.use_id)!, rule = rules.get(id)!, cost = costs.get(id);
      const sourceCost = annual(draw, source.cost_bps), laneCost = annual(draw, cost?.cost_bps ?? 0);
      const inspection: FundingLaneInspection = { source_label: source.label, use_label: use.label, source_entity: source.legal_entity, use_entity: use.legal_entity,
        source_provenance: source.provenance, use_provenance: use.provenance, rule_provenance: rule.provenance, rule_note: rule.note,
        internality: source.internality, haircut_pct: source.haircut_pct, source_cost_bps: source.cost_bps, source_cost_annual: decimalString(sourceCost),
        lane_cost: { status: request.api_schema_version === "1.0.0" ? "NOT_IN_MODEL" : cost ? "DECLARED" : "UNREPORTED", bps: cost?.cost_bps ?? null, provenance: cost?.provenance ?? null, annual_cost: cost ? decimalString(laneCost) : null },
        total_funding_cost_annual: decimalString(addDecimal(sourceCost, laneCost)) };
      return { id, source_id: flow.source_id, use_id: flow.use_id, nominal: decimalString(draw), coverage: decimalString(delivered), reduction: decimalString(withheld), inspection };
    });
  const nodes = (records: { id: string; label: string }[], amounts: Map<string, Decimal>, kind: "source" | "use"): FundingSankeyNode[] =>
    [...records].sort((a, b) => compare(a.id, b.id)).filter(row => compareDecimal(amounts.get(row.id) ?? zero, zero) > 0)
      .map(row => ({ id: row.id, label: row.label, kind, amount: decimalString(amounts.get(row.id)!) }));
  const destinations = nodes(request.configuration.uses, useAmounts, "use");
  if (compareDecimal(reduction, zero) > 0) destinations.push({ id: "haircut-reduction", label: "Haircut reduction", kind: "haircut", amount: decimalString(reduction) });
  return { request_hash: result.request_hash, configuration_hash: result.configuration_hash, currency: result.currency, source_mode: result.source_mode,
    sources: nodes(request.configuration.sources, sourceAmounts, "source"), destinations, lanes,
    totals: { nominal: decimalString(nominal), coverage: decimalString(coverage), reduction: decimalString(reduction) },
    reported: { nominal: String(result.totals.nominal), coverage: String(result.totals.coverage),
      nominal_difference: decimalString(subtractDecimal(decimal(result.totals.nominal), nominal)),
      coverage_difference: decimalString(subtractDecimal(decimal(result.totals.coverage), coverage)) } };
}
export type FundingSankey = Awaited<ReturnType<typeof fundingSankey>>;
export interface SankeyPosition { x: number; y: number }
export interface SankeyLayoutNode extends SankeyPosition { key: string; id: string; label: string; kind: FundingSankeyNode["kind"] | "lane"; height: number }
export interface SankeyLink { lane_id: string; kind: "nominal" | "coverage" | "haircut"; from: SankeyPosition; to: SankeyPosition; height: number }
export function layoutFundingSankey(graph: FundingSankey) {
  const nodes: SankeyLayoutNode[] = [], links: SankeyLink[] = [], width = 960, omitted = graph.lanes.length > 80;
  if (omitted || !graph.lanes.length) return { nodes, links, width, height: 0, omitted };
  const count = Math.max(graph.sources.length, graph.lanes.length, graph.destinations.length);
  const gap = 22, height = Math.max(320, count * 30 + 64), budget = height - 64 - gap * (count - 1);
  const total = Number(graph.totals.nominal);
  if (!Number.isFinite(total) || total <= 0) throw new Error("Amounts exceed the supported Sankey numerical range.");
  // Normalize before multiplying so tiny native amounts cannot overflow a pixels/unit factor.
  const size = (amount: string) => {
    const value = Number(amount), pixels = value / total * budget;
    if (!Number.isFinite(value) || value < 0 || !Number.isFinite(pixels)) throw new Error("Amounts exceed the supported Sankey numerical range.");
    return pixels;
  };
  function column(rows: { id: string; label: string; kind: SankeyLayoutNode["kind"]; amount: string }[], x: number) {
    let y = (height - rows.reduce((sum, row) => sum + size(row.amount), 0) - gap * (rows.length - 1)) / 2;
    return rows.map(row => {
      const node = { id: row.id, key: JSON.stringify([row.kind, row.id]), label: row.label, kind: row.kind, x, y, height: size(row.amount) };
      y += node.height + gap; nodes.push(node); return node;
    });
  }
  const sources = new Map(column(graph.sources, 150).map(node => [node.id, node]));
  const lanes = new Map(column(graph.lanes.map(lane => ({ id: lane.id, label: `${lane.source_id} → ${lane.use_id}`, kind: "lane" as const, amount: lane.nominal })), 455).map(node => [node.id, node]));
  const destinations = column(graph.destinations, 760), offsets = new Map<string, number>();
  function endpoint(node: SankeyLayoutNode, amount: string, outgoing: boolean) {
    const used = offsets.get(node.key) ?? 0;
    offsets.set(node.key, used + size(amount));
    return { x: node.x + (outgoing ? 12 : 0), y: node.y + used };
  }
  for (const lane of graph.lanes) {
    const middle = lanes.get(lane.id)!;
    links.push({ lane_id: lane.id, kind: "nominal", from: endpoint(sources.get(lane.source_id)!, lane.nominal, true),
      to: { x: middle.x, y: middle.y }, height: size(lane.nominal) });
    for (const [kind, amount] of [["coverage", lane.coverage], ["haircut", lane.reduction]] as const) {
      if (Number(amount) <= 0) continue;
      const destination = destinations.find(node => kind === "haircut" ? node.kind === "haircut" : node.kind === "use" && node.id === lane.use_id)!;
      links.push({ lane_id: lane.id, kind, from: endpoint(middle, amount, true), to: endpoint(destination, amount, false), height: size(amount) });
    }
  }
  return { nodes, links, width, height, omitted };
}
