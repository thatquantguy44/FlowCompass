import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import laneVectors from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import cases from "../../contracts/sources_uses/fixtures/sankey-vectors.json";
import { fundingSankey, layoutFundingSankey } from "./sourcesUsesSankey";
import { configurationHash, solveRequestHash, type SolveRequest } from "./sourcesUsesContract";
import type { LaneSolveRequest } from "./sourcesUsesLaneCost";

describe("verified funding Sankey", () => {
  it("conserves a hand-computed 100 nominal draw through 90 coverage and 10 haircut reduction", async () => {
    const { request, result } = vectors[0];
    const graph = await fundingSankey(request as SolveRequest, result);
    expect(graph.totals).toMatchObject({ nominal: "100", coverage: "90", reduction: "10" });
    expect(graph.sources[0]).toMatchObject({ id: "S1", amount: "100" });
    expect(graph.destinations).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "U1", amount: "90", kind: "use" }),
      expect.objectContaining({ amount: "10", kind: "haircut" }),
    ]));
    expect(graph.lanes[0]).toMatchObject({ source_id: "S1", use_id: "U1", nominal: "100", coverage: "90", reduction: "10" });
    const geometry = layoutFundingSankey(graph);
    const links = geometry.links.filter(link => link.lane_id === graph.lanes[0].id);
    expect(links.find(link => link.kind === "nominal")!.height).toBeCloseTo(
      links.filter(link => link.kind !== "nominal").reduce((n, link) => n + link.height, 0),
    );
    expect(links.find(link => link.kind === "coverage")!.height / links.find(link => link.kind === "haircut")!.height).toBeCloseTo(9);
  });
  it("stacks branching flows without overlap using one amount scale", async () => {
    const vector = vectors[1], graph = await fundingSankey(vector.request as SolveRequest, vector.result);
    const layout = layoutFundingSankey(graph);
    const nominal = layout.links.filter(link => link.kind === "nominal");
    expect(nominal).toHaveLength(2);
    expect(nominal[0].height / nominal[1].height).toBeCloseTo(Number(graph.lanes[0].nominal) / Number(graph.lanes[1].nominal));
    expect(nominal[0].from.y + nominal[0].height).toBeCloseTo(nominal[1].from.y);
    expect(layout.nodes.every(node => Number.isFinite(node.y) && Number.isFinite(node.height) && node.height >= 0)).toBe(true);
  });
  it("accepts v2 verified results and binds the lane-cost request identity", async () => {
    const { request, result } = laneVectors[0];
    const graph = await fundingSankey(request as LaneSolveRequest, result);
    expect(graph.request_hash).toBe(result.request_hash); expect(graph.configuration_hash).toBe(request.configuration_hash);
    expect(graph.totals).toMatchObject({ nominal: "90", coverage: "90", reduction: "0" });
    expect(graph.destinations.some(node => node.kind === "haircut")).toBe(false);
    expect(layoutFundingSankey(graph).links).toHaveLength(2);
  });
  it.each(["hash", "flow", "verified", "cost"])("withholds tampered v2 %s", async field => {
    const { request, result } = structuredClone(laneVectors[0]);
    if (field === "hash") result.request_hash = "0".repeat(64);
    if (field === "flow") result.flows[0].coverage += 1;
    if (field === "verified") result.verified = false;
    if (field === "cost") result.totals!.lane_cost_annual = 0;
    await expect(fundingSankey(request as LaneSolveRequest, result)).rejects.toThrow();
  });
  it("is invariant to record and flow ordering", async () => {
    const vector = structuredClone(vectors[1]), request = vector.request as SolveRequest;
    const original = await fundingSankey(request, vector.result);
    request.configuration.sources.reverse(); request.configuration.uses.reverse(); request.configuration.compatibility.reverse();
    vector.result.flows.reverse(); vector.result.sources.reverse(); vector.result.uses.reverse();
    expect(await fundingSankey(request, vector.result)).toEqual(original);
  });
  it("rejects non-optimal results and unknown request versions", async () => {
    const vector = vectors[0];
    await expect(fundingSankey(vector.request as SolveRequest, { ...vector.result, status: "infeasible" })).rejects.toThrow();
    await expect(fundingSankey({ ...vector.request, api_schema_version: "9.0.0" } as unknown as SolveRequest, vector.result)).rejects.toThrow();
  });
  it("discloses normal service-total precision differences without adding balancing flows", async () => {
    const graph = await fundingSankey(vectors[1].request as SolveRequest, vectors[1].result);
    expect(graph.totals.nominal).toBe("99.999999999999996");
    expect(graph.reported).toMatchObject({ nominal: "100", nominal_difference: "0.000000000000004" });
    expect(graph.lanes).toHaveLength(2);
  });
  it("withholds an oversized diagram explicitly and keeps all reconciliation lanes", async () => {
    const graph = await fundingSankey(vectors[0].request as SolveRequest, vectors[0].result);
    graph.lanes = Array.from({ length: 81 }, (_, index) => ({ ...graph.lanes[0], id: String(index) }));
    expect(layoutFundingSankey(graph)).toMatchObject({ omitted: true, nodes: [], links: [] });
    expect(graph.lanes).toHaveLength(81);
  });
  it.each(["source", "use", "rule"])("rejects duplicate v1 %s identities even when rebound", async field => {
    const { request: raw, result } = structuredClone(vectors[0]), request = raw as SolveRequest;
    if (field === "source") request.configuration.sources.push({ ...request.configuration.sources[0] });
    if (field === "use") request.configuration.uses.push({ ...request.configuration.uses[0] });
    if (field === "rule") request.configuration.compatibility.push({ ...request.configuration.compatibility[0] });
    request.configuration_hash = await configurationHash(request.configuration);
    result.configuration_hash = request.configuration_hash; result.request_hash = await solveRequestHash(request);
    await expect(fundingSankey(request, result)).rejects.toThrow();
  });
  it("stacks every incoming/outgoing endpoint in a many-to-many haircut allocation", async () => {
    const graph = await fundingSankey(cases.many.request as SolveRequest, cases.many.result), layout = layoutFundingSankey(graph);
    expect(graph.lanes.length).toBeGreaterThanOrEqual(3);
    expect(graph.totals).toEqual({ nominal: "174.99999999999999", coverage: "149.99999999999999", reduction: "25" });
    for (const node of layout.nodes) {
      const incoming = layout.links.filter(link => link.to.x === node.x && link.to.y >= node.y - 1e-8 && link.to.y < node.y + node.height);
      const outgoing = layout.links.filter(link => link.from.x === node.x + 12 && link.from.y >= node.y - 1e-8 && link.from.y < node.y + node.height);
      for (const [links, side] of [[incoming, "to"], [outgoing, "from"]] as const) {
        if (!links.length) continue;
        const sorted = [...links].sort((a, b) => a[side].y - b[side].y);
        expect(sorted[0][side].y).toBeCloseTo(node.y);
        expect(sorted.at(-1)![side].y + sorted.at(-1)!.height).toBeCloseTo(node.y + node.height);
        sorted.slice(1).forEach((link, i) => expect(link[side].y).toBeCloseTo(sorted[i][side].y + sorted[i].height));
      }
    }
  });
  it("handles all-haircut and zero-draw allocations without invented coverage", async () => {
    const zero = await fundingSankey(cases.zero_draw.request as SolveRequest, cases.zero_draw.result);
    expect(zero.totals).toEqual({ nominal: "0", coverage: "0", reduction: "0" });
    expect(layoutFundingSankey(zero).links).toEqual([]);
    const loss = await fundingSankey(cases.zero_coverage.request as SolveRequest, cases.zero_coverage.result);
    expect(loss.totals).toEqual({ nominal: "1", coverage: "0", reduction: "1" });
    expect(loss.destinations.map(node => node.kind)).toEqual(["haircut"]);
    expect(layoutFundingSankey(loss).links.map(link => link.kind)).toEqual(["nominal", "haircut"]);
  });
  it.each(["negative", "zero nominal"])("rejects tolerated but invalid %s coverage", async kind => {
    const { request, result } = structuredClone(cases.zero_coverage);
    result.flows[0].nominal = kind === "negative" ? 1e-12 : 0;
    result.flows[0].coverage = kind === "negative" ? -1e-12 : 1e-12;
    result.sources[0].used = 0; result.sources[0].idle = 100; result.totals!.nominal = 0;
    // Verify that this probes the diagram guard beyond the existing tolerant verifier.
    const { verifySolveResponse } = await import("./sourcesUsesSolver");
    await expect(verifySolveResponse(request as SolveRequest, result)).resolves.toBeTruthy();
    await expect(fundingSankey(request as SolveRequest, result)).rejects.toThrow(/bounds/i);
  });
  it.each(["minimum", "lot_size"] as const)("rejects a positive %s requiring the later MIP capability", async field => {
    const { request: raw, result } = structuredClone(vectors[0]), request = raw as SolveRequest;
    request.configuration.sources[0][field] = 3;
    request.configuration_hash = await configurationHash(request.configuration);
    result.configuration_hash = request.configuration_hash; result.request_hash = await solveRequestHash(request);
    await expect(fundingSankey(request, result)).rejects.toThrow(/MIP/i);
  });
  it("binds lane inspection to declared source/use/rule facts and exact annual source cost", async () => {
    const graph = await fundingSankey(vectors[0].request as SolveRequest, vectors[0].result);
    const details = graph.lanes[0].inspection;
    expect(details).toMatchObject({ source_label: "S1", use_label: "U1", haircut_pct: 10, internality: "internal", source_cost_annual: "1" });
    expect(details.lane_cost).toEqual({ status: "NOT_IN_MODEL", bps: null, provenance: null, annual_cost: null });
    expect(details.source_provenance).toBe(vectors[0].request.configuration.sources[0].provenance);
    expect(details.rule_provenance).toBe(vectors[0].request.configuration.compatibility[0].provenance);
  });
  it("keeps declared zero distinct from omitted v2 charges in inspection", async () => {
    const declared = await fundingSankey(laneVectors[0].request as LaneSolveRequest, laneVectors[0].result);
    expect(declared.lanes[0].inspection.lane_cost).toEqual({ status: "DECLARED", bps: 50, provenance: "sim", annual_cost: "0.45" });
    expect(declared.lanes[0].inspection.total_funding_cost_annual).toBe("1.35");
    const omitted = await fundingSankey(laneVectors[1].request as LaneSolveRequest, laneVectors[1].result);
    expect(omitted.lanes[0].inspection.lane_cost).toEqual({ status: "UNREPORTED", bps: null, provenance: null, annual_cost: null });
    const { laneConfigurationHash, laneRequestHash } = await import("./sourcesUsesLaneCost");
    const request = structuredClone(laneVectors[1].request) as LaneSolveRequest, result = structuredClone(laneVectors[1].result);
    request.lane_costs.push({ source_id: "S2", use_id: "U1", cost_bps: 0, provenance: "sim" });
    request.configuration_hash = await laneConfigurationHash(request.configuration, request.lane_costs);
    result.configuration_hash = request.configuration_hash; result.request_hash = await laneRequestHash(request);
    const explicitZero = await fundingSankey(request, result);
    expect(explicitZero.lanes[0].inspection.lane_cost).toEqual({ status: "DECLARED", bps: 0, provenance: "sim", annual_cost: "0" });
    expect(explicitZero.request_hash).not.toBe(omitted.request_hash);
  });
  it("rejects an overflow book that passes the tolerant v1 business verifier", async () => {
    const { request: raw, result } = structuredClone(vectors[0]), request = raw as SolveRequest;
    const amounts = [Number.MAX_VALUE, 5e291, 5e291, 5e291];
    request.configuration.sources[0] = { ...request.configuration.sources[0], amount: Number.MAX_VALUE, cost_bps: 0, haircut_pct: 0 };
    request.configuration.uses = amounts.map((amount, i) => ({ ...request.configuration.uses[0], id: `U${i}`, amount }));
    request.configuration.compatibility = amounts.map((_, i) => ({ ...request.configuration.compatibility[0], use_id: `U${i}` }));
    request.configuration_hash = await configurationHash(request.configuration);
    result.configuration_hash = request.configuration_hash; result.request_hash = await solveRequestHash(request);
    result.flows = amounts.map((amount, i) => ({ source_id: "S1", use_id: `U${i}`, nominal: amount, coverage: amount }));
    result.sources = [{ ...result.sources[0], used: Number.MAX_VALUE, idle: 0, capacity: Number.MAX_VALUE }];
    result.uses = amounts.map((amount, i) => ({ ...result.uses[0], use_id: `U${i}`, coverage: amount, demand: amount, shortfall: 0 }));
    Object.assign(result.totals!, { nominal: Number.MAX_VALUE, coverage: Number.MAX_VALUE, demand: Number.MAX_VALUE, funding_cost_annual: 0, objective_annual: 0 });
    const { verifySolveResponse } = await import("./sourcesUsesSolver");
    await expect(verifySolveResponse(request, result)).resolves.toBeTruthy();
    await expect(fundingSankey(request, result)).rejects.toThrow(/numerical range/i);
  });
  it("refuses non-finite geometry even if a derived graph is supplied directly", async () => {
    const graph = await fundingSankey(vectors[0].request as SolveRequest, vectors[0].result);
    graph.totals.nominal = "9".repeat(309); graph.sources[0].amount = graph.totals.nominal;
    expect(() => layoutFundingSankey(graph)).toThrow(/numerical range/i);
    graph.totals.nominal = "100";
    expect(() => layoutFundingSankey(graph)).toThrow(/numerical range/i);
  });
});
