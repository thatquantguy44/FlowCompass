import {
  newId,
  validateConfiguration,
  type ConfigurableSource,
  type ConfigurableUse,
  type SourcesUsesConfiguration,
} from "@/data/sourcesUses";

/**
 * Catalog metadata is versioned separately from the existing book contract.
 * A deliberate case-input change must bump this version and regenerate/review
 * sourcesUsesDemoExpectations.json against the real local service.
 */
export const DEMO_PACK_VERSION = "sxu-demo-packs/1" as const;

export type DemoVariantId = "base" | "stress" | "failure";
export type DemoExpectedStatus = "optimal" | "infeasible";

export interface DemoVariant {
  id: DemoVariantId;
  title: string;
  changeSummary: readonly string[];
  expectedStatus: DemoExpectedStatus;
}

export interface DemoDecisionChecklist {
  supported: string;
  unavailable: string;
  nextPanel: string;
}

export interface DemoPack {
  id: string;
  title: string;
  question: string;
  summary: string;
  assumptions: readonly string[];
  decisionChecklist: DemoDecisionChecklist;
  nextAnalysis: string;
  limits: readonly string[];
  variants: readonly DemoVariant[];
}

const base = (title = "Base book"): DemoVariant => ({
  id: "base", title, changeSummary: ["No stress applied."], expectedStatus: "optimal",
});

export const DEMO_PACKS: readonly DemoPack[] = [
  {
    id: "daily-funding",
    title: "Daily funding allocation",
    question: "Can available funding cover a hard margin call while also serving a lower-priority liquidity buffer?",
    summary: "A fictional USD-million book with cash, secured repo and a committed revolver.",
    assumptions: [
      "All source amounts, costs, obligations and eligibility rules are fictional SIM inputs.",
      "The margin call is hard; the liquidity buffer is a tier-2 soft use.",
      "No provider origin, actual balance, payment cutoff or funding movement is authenticated.",
    ],
    decisionChecklist: {
      supported: "Modeled coverage and hard-use shortfall under the declared capacity and eligibility rules.",
      unavailable: "Current balances, obligation origin, and timely funding movement.",
      nextPanel: "Source evidence and current plan",
    },
    nextAnalysis: "Compare verified base and stress allocations, then add dated source and obligation evidence in Source evidence and current plan.",
    limits: ["Modeled coverage is not an available cash balance or funding movement.", "No payment timing or origin is authenticated."],
    variants: [
      base(),
      { id: "stress", title: "Cash and repo squeeze", changeSummary: ["Cash capacity falls from 80 to 30.", "Repo capacity falls from 80 to 60."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard margin gap", changeSummary: ["Cash, repo and revolver capacities fall to 20, 30 and 10.", "Available eligible funding cannot cover the hard margin call."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "repo-refinancing",
    title: "Repo refinancing",
    question: "How much of a fictional repo reduction can eligible cash and a committed facility absorb?",
    summary: "A static non-roll capacity scenario for inventory and margin obligations.",
    assumptions: [
      "Repo can fund inventory but is not declared eligible for the margin obligation.",
      "Capacity reductions are user-declared what-ifs, not a maturity or rollover forecast.",
      "No dated counterparty, maturity or origin evidence is supplied by this pack.",
    ],
    decisionChecklist: {
      supported: "Static eligible replacement and hard gap after a declared repo capacity reduction.",
      unavailable: "Actual non-roll, lender maturity, and 1/7/30-day rollover coverage.",
      nextPanel: "Funding resilience and rollover",
    },
    nextAnalysis: "Supply dated maturity and counterparty evidence, then run the existing 1/7/30-day rollover analysis.",
    limits: ["A static capacity change does not prove non-roll or timely replacement.", "No maturity or counterparty is inferred from a source label."],
    variants: [
      base(),
      { id: "stress", title: "Partial repo non-roll", changeSummary: ["Repo capacity falls from 90 to 30.", "Cash and facility capacities remain fixed."], expectedStatus: "optimal" },
      { id: "failure", title: "Replacement shortfall", changeSummary: ["Repo, cash and facility capacities fall to 5, 10 and 40.", "Hard obligations exceed all eligible funding."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "margin-call",
    title: "Margin-call coverage",
    question: "Can the declared funding cover a larger margin call and settlement obligation?",
    summary: "A static hard-obligation book with cash and a committed facility.",
    assumptions: [
      "Both obligations are hard; the facility is eligible for margin only.",
      "An optimal allocation shows modeled coverage, not timely payment.",
      "No payment deadline, cutoff, calendar or time-to-cash evidence is supplied.",
    ],
    decisionChecklist: {
      supported: "Modeled amount coverage of the declared margin and settlement obligations.",
      unavailable: "Timely payment under actual source availability, cutoffs, calendars, and deadlines.",
      nextPanel: "Intraday funding timeline",
    },
    nextAnalysis: "Enter a deadline, cutoff, calendar and time-to-cash evidence in the intraday analysis before assessing timely coverage.",
    limits: ["The workspace solve checks amounts only.", "Timely coverage is unavailable without explicit timing evidence."],
    variants: [
      base(),
      { id: "stress", title: "Larger margin call", changeSummary: ["Margin obligation rises from 70 to 100.", "All declared funding capacities remain fixed."], expectedStatus: "optimal" },
      { id: "failure", title: "Unfunded call", changeSummary: ["Margin obligation rises from 70 to 160.", "Hard obligations exceed declared capacity."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "funding-cost",
    title: "Funding-cost review",
    question: "How does a change in declared repo cost alter a verified proposed allocation?",
    summary: "A fictional funding mix with source rates and explicit eligibility.",
    assumptions: [
      "Rates are fictional declared source costs, not observed market benchmarks.",
      "The pack provides no current-plan baseline, movement fee or qualified benchmark.",
      "Cost differences compare proposed model solutions; they are not net-savings claims.",
    ],
    decisionChecklist: {
      supported: "Proposed allocations and annual modeled source costs under each declared rate.",
      unavailable: "Comparable current-plan savings, movement fees, and benchmark-adjusted attribution.",
      nextPanel: "Source evidence and current plan",
    },
    nextAnalysis: "Supply a comparable current plan, movement fee and qualified benchmark before considering cost attribution or net savings.",
    limits: ["These are modeled source-cost deltas only.", "No current-plan savings or benchmark-adjusted claim is available from this pack."],
    variants: [
      base(),
      { id: "stress", title: "Repo rate shock", changeSummary: ["Repo cost rises from 50 to 180 basis points.", "Cash and revolver terms remain fixed."], expectedStatus: "optimal" },
      { id: "failure", title: "Capacity withdrawal", changeSummary: ["Cash, repo and revolver capacities fall to 20, 20 and 30.", "Hard funding demand exceeds declared capacity."], expectedStatus: "infeasible" },
    ],
  },
] as const;

type SourceOverrides = Partial<Pick<ConfigurableSource, "assetClass" | "haircutPct" | "internality" | "legalEntity" | "tenorDays">>;
type UseOverrides = Partial<Pick<ConfigurableUse, "assetClass" | "legalEntity" | "policy" | "priorityTier" | "shortfallPenaltyBps" | "tenorDays">>;

function source(id: string, label: string, amount: number, costBps: number, overrides: SourceOverrides = {}): ConfigurableSource {
  return {
    id, label, category: "Fictional funding", amount, costBps, currency: "USD",
    legalEntity: "Fictional Demo Co", assetClass: "Cash", tenorDays: 1,
    priorityTier: 1, minimum: null, maximum: null, lotSize: null,
    haircutPct: 0, internality: "unclassified", tags: ["SIM"],
    ...overrides, provenance: "sim",
  };
}

function use(id: string, label: string, amount: number, overrides: UseOverrides = {}): ConfigurableUse {
  return {
    id, label, category: "Fictional obligation", amount, bidBps: 0, currency: "USD",
    legalEntity: "Fictional Demo Co", assetClass: "Cash", tenorDays: 1,
    priorityTier: 1, minimum: null, maximum: null, lotSize: null,
    policy: "hard", shortfallPenaltyBps: 0, tags: ["SIM"],
    ...overrides, provenance: "sim",
  };
}

function allowed(pairs: readonly (readonly [string, string])[]) {
  return pairs.map(([sourceId, useId]) => ({
    sourceId, useId, status: "allowed" as const,
    note: "Explicit fictional demo eligibility.", provenance: "sim" as const,
  }));
}

function dailyFunding(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [80, 80, 50] : variant === "stress" ? [30, 60, 50] : [20, 30, 10];
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional cash", amounts[0], 10, { internality: "internal" }),
      source("REPO", "Fictional secured repo", amounts[1], 45, { assetClass: "Government securities", internality: "external" }),
      source("REVOLVER", "Fictional committed revolver", amounts[2], 120, { internality: "external", tenorDays: 30 }),
    ],
    uses: [
      use("MARGIN", "Fictional margin call", 70),
      use("BUFFER", "Fictional liquidity buffer", 50, { policy: "soft", priorityTier: 2, shortfallPenaltyBps: 300 }),
    ],
    compatibility: allowed([["CASH", "MARGIN"], ["CASH", "BUFFER"], ["REPO", "BUFFER"], ["REVOLVER", "MARGIN"], ["REVOLVER", "BUFFER"]]),
  };
}

function repoRefinancing(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [20, 90, 60] : variant === "stress" ? [20, 30, 60] : [10, 5, 40];
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional cash reserve", amounts[0], 15, { internality: "internal" }),
      source("REPO", "Fictional repo line", amounts[1], 40, { assetClass: "Government securities", internality: "external", tenorDays: 1 }),
      source("FACILITY", "Fictional committed facility", amounts[2], 100, { internality: "external", tenorDays: 30 }),
    ],
    uses: [use("INVENTORY", "Fictional inventory financing", 80), use("MARGIN", "Fictional margin obligation", 30)],
    compatibility: allowed([["CASH", "INVENTORY"], ["CASH", "MARGIN"], ["REPO", "INVENTORY"], ["FACILITY", "INVENTORY"], ["FACILITY", "MARGIN"]]),
  };
}

function marginCall(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const margin = variant === "base" ? 70 : variant === "stress" ? 100 : 160;
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional available cash", 80, 15, { internality: "internal" }),
      source("FACILITY", "Fictional committed facility", 60, 100, { internality: "external" }),
    ],
    uses: [use("MARGIN", "Fictional margin call", margin), use("SETTLEMENT", "Fictional settlement", 40)],
    compatibility: allowed([["CASH", "MARGIN"], ["CASH", "SETTLEMENT"], ["FACILITY", "MARGIN"]]),
  };
}

function fundingCost(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "failure" ? [20, 20, 30] : [40, 100, 70];
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional cash", amounts[0], 10, { internality: "internal" }),
      source("REPO", "Fictional repo", amounts[1], variant === "stress" ? 180 : 50, { assetClass: "Government securities", internality: "external" }),
      source("REVOLVER", "Fictional revolver", amounts[2], 120, { internality: "external", tenorDays: 30 }),
    ],
    uses: [use("INVENTORY", "Fictional inventory financing", 80), use("BUFFER", "Fictional liquidity buffer", 40)],
    compatibility: allowed([["CASH", "INVENTORY"], ["CASH", "BUFFER"], ["REPO", "INVENTORY"], ["REVOLVER", "INVENTORY"], ["REVOLVER", "BUFFER"]]),
  };
}

/** Creates a new, opt-in browser workspace book. No demo is loaded implicitly. */
export function createDemoConfiguration(packId: string, variantId: string, id = newId("cfg")): SourcesUsesConfiguration {
  const pack = DEMO_PACKS.find((entry) => entry.id === packId);
  const variant = pack?.variants.find((entry) => entry.id === variantId);
  if (!pack || !variant) throw new Error("Unknown fictional demo pack or variant.");
  const builders: Record<string, (id: DemoVariantId) => Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt">> = {
    "daily-funding": dailyFunding,
    "repo-refinancing": repoRefinancing,
    "margin-call": marginCall,
    "funding-cost": fundingCost,
  };
  const build = builders[packId];
  if (!build) throw new Error("Unknown fictional demo pack or variant.");
  const book = build(variant.id);
  const configuration: SourcesUsesConfiguration = {
    ...book, id, name: `SIM · ${pack.title} — ${variant.title}`,
    description: `${DEMO_PACK_VERSION}. Fictional USD millions. ${pack.summary} No authenticated origin or funding action.`,
    updatedAt: new Date().toISOString(),
  };
  const issues = validateConfiguration(configuration);
  if (issues.length) throw new Error(`Invalid fictional demo pack: ${issues[0].path} · ${issues[0].message}`);
  return configuration;
}
