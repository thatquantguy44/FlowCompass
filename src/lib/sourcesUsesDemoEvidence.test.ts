import { describe, expect, it } from "vitest";
import { createDemoConfiguration, DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { assertAnalysisContext, type AnalysisRequest } from "./sourcesUsesAnalysis";
import { assertResilienceRequest, resilienceHash, type ResilienceRequest } from "./sourcesUsesResilience";
import {
  createMarginDemoTiming, createPaymentDayDemoTiming, createRepoDemoContext, DEMO_EVIDENCE_AS_OF,
  DEMO_EVIDENCE_VERSION, identifyRepoDemoContext, matchingDemoEvidenceVariant, matchingRepoDemoEvidence,
} from "./sourcesUsesDemoEvidence";
import expectations from "./sourcesUsesDemoEvidenceExpectations.json";

describe("fictional repo and margin evidence", () => {
  it("only attaches to the pinned, unchanged SIM base and stress requests", async () => {
    for (const packId of ["repo-refinancing", "repo-maturity-cliff", "margin-call"] as const) {
      for (const variant of ["base", "stress"] as const) {
        const configuration = createDemoConfiguration(packId, variant);
        expect(await matchingDemoEvidenceVariant(configuration, packId)).toBe(variant);
        const edited = structuredClone(configuration);
        edited.sources[0].amount += 1;
        expect(await matchingDemoEvidenceVariant(edited, packId)).toBeNull();
        const changedProvenance = structuredClone(configuration);
        changedProvenance.sources[0].provenance = "user_input";
        expect(await matchingDemoEvidenceVariant(changedProvenance, packId)).toBeNull();
      }
      expect(await matchingDemoEvidenceVariant(createDemoConfiguration(packId, "failure"), packId)).toBeNull();
    }
    await expect(createRepoDemoContext(createDemoConfiguration("margin-call", "base"), "complete")).rejects.toThrow(/unchanged SIM repo/);
    await expect(createMarginDemoTiming(createDemoConfiguration("repo-refinancing", "base"), "complete")).rejects.toThrow(/unchanged SIM margin/);
  });

  it("binds the maturity-cliff ladder to exact unchanged SIM books and explicit replacement capacity", async () => {
    for (const variant of ["base", "stress"] as const) {
      const configuration = createDemoConfiguration("repo-maturity-cliff", variant);
      expect(await matchingRepoDemoEvidence(configuration)).toEqual({ packId: "repo-maturity-cliff", variant });
      const context = await createRepoDemoContext(configuration, "complete");
      expect(context.as_of).toBe(DEMO_EVIDENCE_AS_OF);
      expect(context.sources.find(row => row.source_id === "REPO")?.maturity_date).toBe("2026-11-28");
      expect(context.sources.find(row => row.source_id === "FACILITY")?.maturity_date).toBe("2026-12-04");
      expect(context.sources.find(row => row.source_id === "REPO")?.counterparty).toBe("Fictional repo lender");
      expect(context.sources.find(row => row.source_id === "FACILITY")?.counterparty).toBe("Fictional facility lender");
      const request = await workspaceRequest(configuration, true);
      expect(() => assertAnalysisContext(request, context)).not.toThrow();
      expect(() => assertResilienceRequest({
        api_schema_version: "sxu-resilience/1",
        analysis_request: { api_schema_version: "sxu-analysis/1", solve_request: request, context },
        horizon_days: 1,
        retained_fraction: 0,
        source_ids: ["REPO"],
      })).not.toThrow();
    }
    await expect(createRepoDemoContext(createDemoConfiguration("repo-maturity-cliff", "failure"), "complete")).rejects.toThrow(/unchanged SIM repo/);
  });

  it("pins fictional repo metadata and the exact rollover request for both base books", async () => {
    expect(expectations.schema_version).toBe("sxu-demo-evidence-expectations/1");
    expect(expectations.demo_evidence_version).toBe(DEMO_EVIDENCE_VERSION);
    expect(expectations.as_of).toBe(DEMO_EVIDENCE_AS_OF);
    expect(DEMO_PACK_VERSION).toBe("sxu-demo-packs/1");
    for (const variant of ["base", "stress"] as const) {
      const configuration = createDemoConfiguration("repo-refinancing", variant);
      const solve = await workspaceRequest(configuration, true);
      for (const kind of ["complete", "missing"] as const) {
        const context = await createRepoDemoContext(configuration, kind);
        const entry = expectations.repo.find(row => row.variant_id === variant && row.kind === kind)!;
        expect(context.as_of).toBe(DEMO_EVIDENCE_AS_OF);
        expect(context.configuration_hash).toBe(entry.configuration_hash);
        expect(context.configuration_hash).toBe(solve.configuration_hash);
        expect(context.sources.find(row => row.source_id === "REPO")?.maturity_date).toBe(kind === "complete" ? "2026-11-28" : null);
        expect(context.sources.find(row => row.source_id === "REPO")?.counterparty).toBe("Fictional repo lender");
        expect(context.sources.every(row => row.capacity?.provenance === "sim" && row.rate?.provenance === "sim")).toBe(true);
        expect(() => assertAnalysisContext(solve, context)).not.toThrow();
        const analysis: AnalysisRequest = { api_schema_version: "sxu-analysis/1", solve_request: solve, context };
        const rollover: ResilienceRequest = {
          api_schema_version: "sxu-resilience/1", analysis_request: analysis,
          horizon_days: 1, retained_fraction: 0, source_ids: kind === "complete" ? ["REPO"] : [],
        };
        expect(() => assertResilienceRequest(rollover)).not.toThrow();
        expect(await resilienceHash(rollover)).toBe(entry.resilience_hash);
        expect(await identifyRepoDemoContext(configuration, JSON.stringify(context))).toBe(kind);
        expect(entry.qualification).toBe("INCOMPLETE");
        expect(entry.scenario_status).toBe(kind === "complete" ? "infeasible" : null);
        expect(entry.unknown_maturity_capacity).toBe(kind === "complete" ? 0 : configuration.sources.find(row => row.id === "REPO")!.amount);
      }
      const mismatch = await createRepoDemoContext(configuration, "stale");
      expect(() => assertAnalysisContext(solve, mismatch)).toThrow(/different configuration/);
      expect(await identifyRepoDemoContext(configuration, JSON.stringify(mismatch))).toBe("stale");
    }
  });

  it("pins fictional intraday snapshots to the same request and withholds unknown deadlines", async () => {
    for (const variant of ["base", "stress"] as const) {
      const configuration = createDemoConfiguration("margin-call", variant);
      const solve = await workspaceRequest(configuration, true);
      const requestHash = await solveRequestHash(solve);
      for (const kind of ["complete", "missing"] as const) {
        const timing = await createMarginDemoTiming(configuration, kind);
        const entry = expectations.margin.find(row => row.variant_id === variant && row.kind === kind)!;
        expect(timing.schema_version).toBe("sxu-intraday/1");
        expect(timing.as_of).toBe(DEMO_EVIDENCE_AS_OF);
        expect(timing.configuration_hash).toBe(entry.configuration_hash);
        expect(timing.configuration_hash).toBe(solve.configuration_hash);
        expect(timing.request_hash).toBe(entry.request_hash);
        expect(timing.request_hash).toBe(requestHash);
        expect(timing.sources.find(row => row.source_id === "FACILITY")?.available_at).toBe("2026-11-27T11:00:00.000Z");
        expect(timing.uses.find(row => row.use_id === "MARGIN")?.deadline_at).toBe(kind === "complete" ? "2026-11-27T10:30:00.000Z" : null);
        expect([...timing.sources, ...timing.uses].every(row => row.evidence.provenance === "sim" && row.evidence.reconciliation === "RECONCILED")).toBe(true);
        expect(entry.status).toBe(kind === "complete" ? "COMPLETE" : "INCOMPLETE");
        expect(entry.timely_coverage).toBe(kind === "complete" ? false : null);
      }
      const mismatch = await createMarginDemoTiming(configuration, "stale");
      expect(mismatch.request_hash).not.toBe(requestHash);
      expect(mismatch.configuration_hash).toBe(solve.configuration_hash);
    }
  });

  it("pins payment-day priority and timing examples to the unchanged SIM books", async () => {
    for (const variant of ["base", "stress"] as const) {
      const configuration = createDemoConfiguration("payment-day-triage", variant);
      const solve = await workspaceRequest(configuration, true);
      const requestHash = await solveRequestHash(solve);
      expect(await matchingDemoEvidenceVariant(configuration, "payment-day-triage")).toBe(variant);
      for (const kind of ["complete", "missing"] as const) {
        const timing = await createPaymentDayDemoTiming(configuration, kind);
        const entry = expectations.payment_day.find(row => row.variant_id === variant && row.kind === kind)!;
        expect(timing.schema_version).toBe("sxu-intraday/1");
        expect(timing.as_of).toBe(DEMO_EVIDENCE_AS_OF);
        expect(timing.configuration_hash).toBe(entry.configuration_hash);
        expect(timing.configuration_hash).toBe(solve.configuration_hash);
        expect(timing.request_hash).toBe(entry.request_hash);
        expect(timing.request_hash).toBe(requestHash);
        expect(timing.sources.find(source => source.source_id === "FACILITY")?.available_at).toBe("2026-11-27T11:15:00.000Z");
        expect(timing.uses.find(use => use.use_id === "PAYROLL")?.deadline_at).toBe("2026-11-27T10:00:00.000Z");
        expect(timing.uses.find(use => use.use_id === "MARGIN")?.deadline_at).toBe(kind === "complete" ? "2026-11-27T10:45:00.000Z" : null);
        expect([...timing.sources, ...timing.uses].every(row => row.evidence.provenance === "sim" && row.evidence.reconciliation === "RECONCILED")).toBe(true);
        expect(entry.status).toBe(kind === "complete" ? "COMPLETE" : "INCOMPLETE");
      }
      const mismatch = await createPaymentDayDemoTiming(configuration, "stale");
      expect(mismatch.request_hash).not.toBe(requestHash);
      expect(mismatch.configuration_hash).toBe(solve.configuration_hash);
    }
    const edited = createDemoConfiguration("payment-day-triage", "base");
    edited.sources[0].amount += 1;
    expect(await matchingDemoEvidenceVariant(edited, "payment-day-triage")).toBeNull();
    await expect(createPaymentDayDemoTiming(createDemoConfiguration("margin-call", "base"), "complete")).rejects.toThrow(/unchanged SIM payment-day/);
  });
});
