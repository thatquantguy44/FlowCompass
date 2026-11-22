import type { SourcesUsesConfiguration } from "@/data/sourcesUses";

export interface PairInput { source_currency: string; use_currency: string; source_entity: string; use_entity: string; status?: string | null }
/** Explicit pair authority only. Currency mismatches cannot be overridden. */
export function compatibilityDecision(input: PairInput) {
  const reason = input.source_currency !== input.use_currency ? "CURRENCY_MISMATCH"
    : input.status === "denied" ? "EXPLICIT_DENY"
    : input.status !== "allowed" ? "UNSPECIFIED"
    : input.source_entity !== input.use_entity ? "EXPLICIT_ALLOW_CROSS_ENTITY" : "EXPLICIT_ALLOW";
  return { allowed: reason === "EXPLICIT_ALLOW" || reason === "EXPLICIT_ALLOW_CROSS_ENTITY", reason };
}
export function effectiveCompatibility(configuration: SourcesUsesConfiguration, sourceId: string, useId: string) {
  const source = configuration.sources.find((item) => item.id === sourceId), use = configuration.uses.find((item) => item.id === useId);
  if (!source || !use) throw new Error("Unknown source or use.");
  const rules = configuration.compatibility.filter((item) => item.sourceId === sourceId && item.useId === useId);
  if (rules.length > 1) throw new Error("Ambiguous compatibility rules.");
  return compatibilityDecision({ source_currency: source.currency, use_currency: use.currency, source_entity: source.legalEntity, use_entity: use.legalEntity, status: rules[0]?.status });
}
