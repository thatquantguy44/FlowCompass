import { describe, expect, it } from "vitest";
import { analysisHash, assertAnalysisContext, evidenceStatus } from "./sourcesUsesAnalysis";
import { workspaceAnalysisRequest } from "./sourcesUsesAnalysisClient";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { createDailyFundingDemoContext, DAILY_FUNDING_AS_OF, DAILY_FUNDING_EVIDENCE_VERSION } from "./sourcesUsesDailyFundingEvidence";
import { matchingDemoEvidenceVariant } from "./sourcesUsesDemoEvidence";
import { createDemoConfiguration, DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import { timestampMicros } from "./sourcesUsesDates";
import expectations from "./sourcesUsesDailyFundingExpectations.json";

describe("fictional dated daily-funding evidence", () => {
  it("only attaches to unchanged SIM base and stress books", async () => {
    for (const variant of ["base", "stress"] as const) {
      const book = createDemoConfiguration("daily-funding", variant);
      expect(await matchingDemoEvidenceVariant(book, "daily-funding")).toBe(variant);
      const edited = structuredClone(book);
      edited.sources[0].amount += 1;
      expect(await matchingDemoEvidenceVariant(edited, "daily-funding")).toBeNull();
      await expect(createDailyFundingDemoContext(edited, "complete")).rejects.toThrow(/unchanged SIM daily-funding/);
      const relabeled = structuredClone(book);
      relabeled.compatibility[0].provenance = "user_input";
      expect(await matchingDemoEvidenceVariant(relabeled, "daily-funding")).toBeNull();
    }
    expect(await matchingDemoEvidenceVariant(createDemoConfiguration("daily-funding", "failure"), "daily-funding")).toBeNull();
    await expect(createDailyFundingDemoContext(createDemoConfiguration("repo-refinancing", "base"), "complete")).rejects.toThrow(/unchanged SIM daily-funding/);
  });

  it("pins exact service-verified identities and keeps missing evidence visible", async () => {
    expect(expectations.schema_version).toBe("sxu-daily-funding-expectations/1");
    expect(expectations.daily_evidence_version).toBe(DAILY_FUNDING_EVIDENCE_VERSION);
    expect(expectations.demo_pack_version).toBe(DEMO_PACK_VERSION);
    expect(expectations.as_of).toBe(DAILY_FUNDING_AS_OF);
    expect(expectations.entries).toHaveLength(4);

    for (const entry of expectations.entries) {
      const book = createDemoConfiguration("daily-funding", entry.variant_id);
      const kind = entry.kind === "complete" ? "complete" : "partial";
      expect(entry.kind).toBe(kind);
      const context = await createDailyFundingDemoContext(book, kind);
      const request = await workspaceRequest(book, true);
      const payload = await workspaceAnalysisRequest(book, JSON.stringify(context), true);
      expect(context.schema_version).toBe("sxu-context/1");
      expect(context.as_of).toBe(DAILY_FUNDING_AS_OF);
      expect(context.horizon_days).toBe(1);
      expect(context.baseline).toBeNull();
      expect(context.configuration_hash).toBe(entry.configuration_hash);
      expect(context.configuration_hash).toBe(request.configuration_hash);
      expect(await solveRequestHash(request)).toBe(entry.request_hash);
      expect(await analysisHash(payload)).toBe(entry.analysis_hash);
      expect(() => assertAnalysisContext(request, context)).not.toThrow();

      const claims = [
        ...context.sources.flatMap(row => [row.capacity, row.rate]),
        ...context.uses.map(row => row.obligation),
        ...context.compatibility.map(row => row.evidence),
      ];
      const asOf = timestampMicros(context.as_of);
      const counts = claims.reduce<Record<string, number>>((result, claim) => {
        const status = evidenceStatus(claim, asOf);
        result[status] = (result[status] ?? 0) + 1;
        if (claim) {
          expect(claim.provenance).toBe("sim");
          expect(claim.origin).toMatch(/^Fictional /);
          expect(claim.effective_at).toBe("2026-11-27T08:30:00.000Z");
          expect(claim.captured_at).toBe("2026-11-27T08:45:00.000Z");
          expect(claim.expires_at).toBe("2026-11-27T12:00:00.000Z");
        }
        return result;
      }, {});
      expect(counts.SIM ?? 0).toBe(entry.status_counts.SIM);
      expect(counts.MISSING ?? 0).toBe(entry.status_counts.MISSING);
      expect(entry.solve_status).toBe("optimal");
      expect(entry.solve_verified).toBe(true);
      expect(entry.coverage).toBe(120);
      expect(entry.evidence_summary).toBe("INCOMPLETE_OR_CONFLICTING");
      expect(entry.comparison_status).toBe("NO_BASELINE");
      expect(entry.origin_authenticated).toBe(false);
      expect(entry.contains_sim).toBe(true);
      if (entry.kind === "partial") {
        expect(context.sources.find(row => row.source_id === "CASH")?.capacity).toBeNull();
        expect(context.uses.find(row => row.use_id === "MARGIN")?.obligation).toBeNull();
        expect(context.compatibility.find(row => row.source_id === "CASH" && row.use_id === "MARGIN")?.evidence).toBeNull();
      }
      await expect(workspaceAnalysisRequest(book, JSON.stringify(context), false)).rejects.toThrow(/SIM records/);
    }
  });

  it("rejects a context bound to another configuration", async () => {
    const book = createDemoConfiguration("daily-funding", "base");
    const request = await workspaceRequest(book, true);
    const mismatched = await createDailyFundingDemoContext(book, "mismatched");
    expect(mismatched.configuration_hash).not.toBe(request.configuration_hash);
    expect(() => assertAnalysisContext(request, mismatched)).toThrow(/different configuration/);
    await expect(workspaceAnalysisRequest(book, JSON.stringify(mismatched), true)).rejects.toThrow(/different configuration/);
  });
});
