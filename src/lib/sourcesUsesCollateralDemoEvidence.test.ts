import { describe, expect, it } from "vitest";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import {
  COLLATERAL_DEMO_AS_OF,
  COLLATERAL_DEMO_EVIDENCE_VERSION,
  createCollateralDemoSnapshot,
  matchingCollateralDemoVariant,
} from "./sourcesUsesCollateralDemoEvidence";

describe("fictional collateral evidence walkthrough", () => {
  it("only attaches to unchanged pinned SIM base and stress books", async () => {
    for (const variant of ["base", "stress"] as const) {
      const book = createDemoConfiguration("collateral-haircut", variant);
      expect(await matchingCollateralDemoVariant(book)).toBe(variant);

      const edited = structuredClone(book);
      edited.sources.find(row => row.id === "REPO")!.haircutPct += 1;
      expect(await matchingCollateralDemoVariant(edited)).toBeNull();
      await expect(createCollateralDemoSnapshot(edited, "complete")).rejects.toThrow(/unchanged SIM collateral-haircut/);

      const relabeled = structuredClone(book);
      relabeled.compatibility[0].provenance = "user_input";
      expect(await matchingCollateralDemoVariant(relabeled)).toBeNull();
      await expect(createCollateralDemoSnapshot(relabeled, "complete")).rejects.toThrow(/unchanged SIM collateral-haircut/);
    }
    expect(await matchingCollateralDemoVariant(createDemoConfiguration("collateral-haircut", "failure"))).toBeNull();
    expect(await matchingCollateralDemoVariant(createDemoConfiguration("daily-funding", "base"))).toBeNull();
    await expect(createCollateralDemoSnapshot(createDemoConfiguration("collateral-haircut", "failure"), "complete"))
      .rejects.toThrow(/unchanged SIM collateral-haircut/);
  });

  it("binds a dated fictional lot and shared commitments to exact solve identities", async () => {
    for (const variant of ["base", "stress"] as const) {
      const book = createDemoConfiguration("collateral-haircut", variant);
      const request = await workspaceRequest(book, true);
      const complete = await createCollateralDemoSnapshot(book, "complete");
      const incomplete = await createCollateralDemoSnapshot(book, "incomplete");
      expect(complete.schema_version).toBe("sxu-collateral/1");
      expect(complete.snapshot_id).toContain(COLLATERAL_DEMO_EVIDENCE_VERSION);
      expect(complete.as_of).toBe(COLLATERAL_DEMO_AS_OF);
      expect(complete.configuration_hash).toBe(request.configuration_hash);
      expect(complete.request_hash).toBe(await solveRequestHash(request));
      expect(complete.currency).toBe("USD");
      expect(complete.backed_sources).toEqual(["REPO"]);
      expect(complete.lots).toHaveLength(1);
      expect(complete.lots[0].legal_entity).toBe("Fictional Demo Co");
      expect(complete.lots[0].market_value).toBe(120);
      expect(complete.lots[0].aliases.map(row => row.system)).toEqual(["COLL", "IBAL"]);
      expect(complete.assignments).toHaveLength(1);
      expect(complete.assignments[0].resource_id).toBe(complete.lots[0].resource_id);
      expect(complete.assignments[0].source_id).toBe("REPO");
      expect([complete.assignments[0].eligibility, complete.assignments[0].reuse, complete.assignments[0].delivery])
        .toEqual(["ALLOWED", "ALLOWED", "ALLOWED"]);
      expect(complete.commitments_complete).toBe(true);
      const claims = [complete.inventory_evidence, complete.commitments_evidence,
        ...complete.lots.map(row => row.evidence), ...complete.commitments.map(row => row.evidence),
        ...complete.assignments.map(row => row.evidence)];
      expect(claims.every(row => row.provenance === "sim" && row.reconciliation === "RECONCILED"
        && row.origin?.startsWith("Fictional SIM "))).toBe(true);
      expect(claims.every(row => row.effective_at! < complete.as_of && row.captured_at! < complete.as_of
        && row.expires_at! > complete.as_of)).toBe(true);

      const repo = book.sources.find(row => row.id === "REPO")!;
      const committed = complete.commitments.reduce((sum, row) => sum + row.market_value, 0);
      const assigned = complete.assignments[0].market_value;
      expect(committed + assigned).toBe(complete.lots[0].market_value);
      expect(complete.assignments[0].haircut_pct).toBe(repo.haircutPct);
      expect(assigned * (1 - repo.haircutPct / 100)).toBe(variant === "base" ? 108 : 54);
      expect(incomplete).toMatchObject({
        configuration_hash: complete.configuration_hash,
        request_hash: complete.request_hash,
        commitments_complete: false,
        commitments_evidence: { provenance: "sim", reconciliation: "MISSING", origin: null },
      });
      expect(incomplete.commitments).toEqual(complete.commitments);
      await expect(workspaceRequest(book, false)).rejects.toThrow(/SIM records/);
    }
  });

  it("does not silently turn an unsupported kind into a support claim", async () => {
    const book = createDemoConfiguration("collateral-haircut", "base");
    await expect(createCollateralDemoSnapshot(book, "unknown" as "complete")).rejects.toThrow(/Unknown fictional collateral/);
  });
});
