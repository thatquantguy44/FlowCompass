import {
  newId,
  validateConfiguration,
  type ConfigurableSource,
  type ConfigurableUse,
  type SourcesUsesConfiguration,
} from "@/data/sourcesUses";

/**
 * Catalog metadata is versioned separately from the existing book contract.
 * A deliberate change to an existing case's inputs must bump this version and
 * regenerate/review sourcesUsesDemoExpectations.json against the real service.
 * New pack IDs are append-only so existing v1 replay identities remain valid.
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
    id: "liquidity-contingency",
    title: "Liquidity contingency",
    question: "How much declared funding coverage remains after a modeled loss or reduction of named sources?",
    summary: "A fictional USD-million operating-cash, backup-facility and supplier-line book with prioritized uses.",
    assumptions: [
      "All source capacities, costs, obligations and eligibility rules are fictional SIM inputs.",
      "Capacity reductions are declared what-ifs, not a disruption forecast or observed withdrawal.",
      "Payroll and tax are hard uses; supplier payment is a tier-2 soft use with an explicit shortfall penalty.",
    ],
    decisionChecklist: {
      supported: "Modeled available funding, prioritized coverage, residual shortfall and declared what-if allocations.",
      unavailable: "Actual balances, source availability, a disruption forecast, or an executable funding action.",
      nextPanel: "Funding resilience and rollover, then Contingency funding and reverse stress",
    },
    nextAnalysis: "Load the hash-bound fictional evidence, run the declared supplier-line non-roll and reverse-stress grids, and compare only the verified modeled outcomes.",
    limits: ["A declared capacity loss does not prove a source will be withdrawn.", "The tested reverse-stress grid is not a probability estimate or global failure boundary."],
    variants: [
      base(),
      { id: "stress", title: "Declared cash and supplier-line reduction", changeSummary: ["Operating cash capacity falls from 70 to 20.", "Supplier-line capacity falls from 80 to 60 while the backup facility is unchanged."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard-use funding gap", changeSummary: ["Operating cash, backup-facility and supplier-line capacities fall to 20, 30 and 20.", "Declared eligible funding cannot cover the hard payroll and tax uses."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "counterparty-outage",
    title: "Counterparty outage",
    question: "Which fictional prioritized uses lose modeled coverage when a declared counterparty funding line is removed?",
    summary: "A fictional USD-million cash, counterparty-line and backup-facility book with hard and soft uses.",
    assumptions: [
      "All source capacities, counterparty labels, costs, obligations and eligibility rules are fictional SIM inputs.",
      "The source removal is a deterministic declared what-if, not an observation, disruption forecast, or real counterparty assertion.",
      "Payroll and tax are hard uses; settlement is a tier-2 soft use with an explicit shortfall penalty.",
    ],
    decisionChecklist: {
      supported: "Modeled source-removal sensitivity, prioritized coverage, uncovered soft use and verified coverage attribution after the declared outage.",
      unavailable: "A real counterparty outage, source availability, funding commitment, balance, recovery right, or executable funding action.",
      nextPanel: "Funding resilience and rollover",
    },
    nextAnalysis: "Load the hash-bound fictional counterparty context, select the declared counterparty-line outage and compare only the fresh verified base and scenario coverage tables.",
    limits: ["A declared source removal does not prove an outage or predict its probability.", "The comparison attributes modeled coverage changes to stated inputs; it does not establish operational causality or recovery."],
    variants: [
      base(),
      { id: "stress", title: "Declared counterparty-line outage", changeSummary: ["The fictional counterparty line capacity falls from 70 to 0.", "Hard payroll and tax remain modeled as covered; tier-2 settlement has an uncovered soft portion."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard-use outage gap", changeSummary: ["The fictional counterparty line remains unavailable while cash and backup-facility capacities fall to 30 and 50.", "Declared eligible funding cannot cover the hard payroll and tax uses."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "cost-resilience",
    title: "Cost of resilience",
    question: "What modeled annual cost and declared capacity trade-off accompanies a more resilient fictional funding mix?",
    summary: "A fictional USD-million lower-cost short-term line compared with a higher-cost 30-day facility mix.",
    assumptions: [
      "All source capacities, costs, maturities, obligations and eligibility rules are fictional SIM inputs.",
      "The resilient mix shifts declared capacity from a one-day line to a higher-cost 30-day facility; it is not a rate quote, commitment, or availability claim.",
      "Payroll and tax are hard uses, so an infeasible source-loss scenario withholds an allocation rather than presenting partial coverage.",
    ],
    decisionChecklist: {
      supported: "Modeled annual funding cost, hard-use coverage, declared source capacity and deterministic one-day source-loss sensitivity.",
      unavailable: "Realized savings, market quotes, facility commitment or draw right, source availability, or an executable funding action.",
      nextPanel: "Funding resilience and rollover",
    },
    nextAnalysis: "Run the verified lower-cost versus resilient comparison, then load hash-bound fictional evidence and test the declared one-day short-term-line loss in Funding resilience and rollover.",
    limits: ["Higher modeled cost does not measure the price of real resilience or predict future source availability.", "The declared source-loss comparison does not establish a commitment, right, funding action, or operational causality."],
    variants: [
      base("Lower-cost declared mix"),
      { id: "stress", title: "More resilient declared mix", changeSummary: ["The one-day short-term line capacity falls from 100 to 50.", "The higher-cost 30-day facility capacity rises from 0 to 100, preserving coverage after the declared line loss."], expectedStatus: "optimal" },
      { id: "failure", title: "Resilience capacity gap", changeSummary: ["Operating cash, the short-term line and the term facility capacities fall to 10, 0 and 60.", "Declared eligible funding cannot cover the hard payroll and tax uses."], expectedStatus: "infeasible" },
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
    id: "repo-maturity-cliff",
    title: "Repo/refinancing maturity cliff",
    question: "Can declared replacement funding cover fictional hard uses if next-day repo funding does not roll?",
    summary: "A fictional USD-million maturity-cliff book with cash, next-day repo and declared replacement-facility capacity.",
    assumptions: [
      "Repo and replacement capacities, maturity dates and counterparties are fictional SIM inputs.",
      "The non-roll is a deterministic declared what-if; it does not forecast a lender decision or funding availability.",
      "Every funding lane is explicitly eligible, and the hard uses are funding obligations rather than inventory or collateral workflows.",
    ],
    decisionChecklist: {
      supported: "Declared maturity concentration, source capacity, eligible replacement funding, verified coverage and any modeled hard gap.",
      unavailable: "Actual repo maturity, lender non-roll, committed facility draw right, settlement timing or replacement-funding availability.",
      nextPanel: "Funding resilience and rollover",
    },
    nextAnalysis: "Load the matching fictional maturity evidence, inspect the maturity ladder and then explicitly run the one-day 0% repo-retention what-if.",
    limits: ["This is a deterministic capacity scenario, not a non-roll forecast.", "No collateral, facility-right, counterparty or settlement claim is authenticated."],
    variants: [
      base(),
      { id: "stress", title: "Partial non-roll with declared replacement", changeSummary: ["Next-day repo capacity falls from 90 to 30.", "Declared replacement-facility capacity rises from 60 to 90."], expectedStatus: "optimal" },
      { id: "failure", title: "Replacement-funding gap", changeSummary: ["Cash, next-day repo and replacement-facility capacities fall to 20, 10 and 50.", "Hard obligations exceed every declared eligible funding source."], expectedStatus: "infeasible" },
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
  {
    id: "collateral-haircut",
    title: "Collateral haircut pressure",
    question: "How does a declared repo haircut change delivered funding and the need for a facility?",
    summary: "A fictional secured repo, cash and facility book with two hard obligations.",
    assumptions: [
      "Source amounts are nominal USD millions; the solver counts repo coverage after its declared haircut.",
      "Every funding lane is explicitly eligible in this example; collateral lot support is assessed separately.",
      "All book, lot and commitment inputs are fictional SIM claims, not a pledge or reservation.",
    ],
    decisionChecklist: {
      supported: "Verified nominal draws, haircut-adjusted coverage, facility substitution and any modeled hard gap.",
      unavailable: "Actual collateral ownership, encumbrance, reuse or delivery rights, and executable repo capacity.",
      nextPanel: "Collateral availability",
    },
    nextAnalysis: "Load the matching fictional collateral snapshot, then explicitly assess lot-level support for a verified draw.",
    limits: ["A verified amount solve does not prove collateral support.", "A collateral assessment does not reserve a lot or authenticate its origin."],
    variants: [
      base(),
      { id: "stress", title: "Higher repo haircut", changeSummary: ["Repo haircut rises from 10% to 40%.", "Cash and facility nominal capacities stay fixed."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard gap after haircut", changeSummary: ["Repo haircut rises from 10% to 70%.", "Hard obligations exceed haircut-adjusted eligible funding."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "entity-ring-fence",
    title: "Legal-entity ring fence",
    question: "Can Entity B cover its hard obligation when Entity A has unused cash but transfers are denied?",
    summary: "Two fictional legal entities with every source/use lane expressly allowed or denied.",
    assumptions: [
      "Cash and facility capacities are fictional USD millions held by their stated legal entities.",
      "All cross-entity lanes are explicitly denied; no transfer permission is inferred from spare cash.",
      "The B facility is a declared modeling input, not an authenticated commitment or executable draw.",
    ],
    decisionChecklist: {
      supported: "Modeled B coverage and hard gap under the explicit within-entity eligibility rules.",
      unavailable: "Legal transfer authority, available balances, facility draw rights and settlement timing.",
      nextPanel: "Configuration sections → Compatibility tab",
    },
    nextAnalysis: "Inspect the denied Entity A cash → Entity B payment lane before considering a separate intercompany transfer scenario; legal permission and source evidence remain unverified.",
    limits: ["Aggregate spare capacity is not transferable by default.", "No legal, treasury or provider permission is authenticated."],
    variants: [
      base(),
      { id: "stress", title: "Entity B cash squeeze", changeSummary: ["Entity B cash capacity falls from 80 to 30.", "Its declared facility covers the remaining hard obligation."], expectedStatus: "optimal" },
      { id: "failure", title: "Entity B funding gap", changeSummary: ["Entity B cash and facility capacities fall to 10 and 30.", "Entity A still has spare cash, but cross-entity lanes remain denied."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "payment-day-triage",
    title: "Payment-day triage",
    question: "Can declared funding cover fictional payroll, tax, margin, settlement, and supplier uses in their stated hard/soft priority order?",
    summary: "A fictional USD-million payment-day book with cash, a same-day facility, and explicit payment priorities.",
    assumptions: [
      "All source amounts, payment obligations, costs, eligibility, and timing records are fictional SIM inputs.",
      "Payroll, tax, and margin are hard uses; settlement is tier-2 soft and supplier is tier-3 soft.",
      "The timing example is declared evidence only; it does not authenticate balances, payment instructions, cutoffs, or settlement completion.",
    ],
    decisionChecklist: {
      supported: "Modeled hard/soft allocation, covered and uncovered uses, and a separately checked declared timing shortfall.",
      unavailable: "Actual payment authority, balances, facility availability, cutoff acceptance, settlement completion, or source origin.",
      nextPanel: "Intraday funding timeline",
    },
    nextAnalysis: "Load the matching fictional timing in the Intraday funding timeline and compare the declared source availability against payment deadlines after a fresh verified solve.",
    limits: ["The allocation model does not establish that a payment will settle.", "Timing remains unavailable unless the exact, explicit timing snapshot is analyzed against a verified allocation."],
    variants: [
      base(),
      { id: "stress", title: "Facility capacity squeeze", changeSummary: ["Same-day facility capacity falls from 100 to 35.", "All hard uses remain modeled as covered; tier-2 settlement is served before tier-3 supplier."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard payment-day gap", changeSummary: ["Cash and same-day facility capacities fall to 70 and 30.", "Eligible declared funding cannot cover payroll, tax, and margin hard uses."], expectedStatus: "infeasible" },
    ],
  },
  {
    id: "intraday-settlement",
    title: "Intraday settlement timing",
    question: "Does a verified amount allocation arrive before each fictional payment deadline?",
    summary: "A funding-only USD-million book that separates amount feasibility from deadline coverage.",
    assumptions: ["All capacities, rates, arrivals, and deadlines are fictional SIM inputs.", "Cash funds payroll; the declared line funds settlement. Eligibility remains explicit.", "The LP allocates amounts; timing is a separate assessment of that exact allocation."],
    decisionChecklist: { supported: "Per-use timely, late, blocked and unallocated funding under the supplied schedule.", unavailable: "Actual source availability, payment authority, calendar acceptance or settlement completion.", nextPanel: "Intraday funding timeline" },
    nextAnalysis: "Load fictional intraday settlement timing, then analyze the freshly verified allocation. Compare base and stress deadline reports.",
    limits: ["Timing does not reoptimize the allocation or pool funding between uses.", "Incomplete or mismatched timing cannot support a coverage claim."],
    variants: [
      base("Timely funding"),
      { id: "stress", title: "Late settlement funding", changeSummary: ["Declared line capacity falls from 100 to 80; both hard uses still have full amount coverage.", "The companion schedule moves line availability from 11:00 to 13:00, after the noon settlement deadline."], expectedStatus: "optimal" },
      { id: "failure", title: "Hard settlement funding gap", changeSummary: ["Line capacity falls to 50 against a hard settlement use of 80.", "The amount solve is infeasible; no timing coverage is available."], expectedStatus: "infeasible" },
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

function denied(pairs: readonly (readonly [string, string])[]) {
  return pairs.map(([sourceId, useId]) => ({
    sourceId, useId, status: "denied" as const,
    note: "Explicit fictional cross-entity transfer prohibition.", provenance: "sim" as const,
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

function liquidityContingency(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [70, 100, 80] : variant === "stress" ? [20, 100, 60] : [20, 30, 20];
  return {
    schemaVersion: 1,
    sources: [
      source("OPERATING_CASH", "Fictional operating cash", amounts[0], 10, { internality: "internal" }),
      source("BACKUP_FACILITY", "Fictional backup facility", amounts[1], 130, { internality: "external", tenorDays: 30 }),
      source("SUPPLIER_LINE", "Fictional supplier line", amounts[2], 90, { internality: "external", tenorDays: 1 }),
    ],
    uses: [
      use("PAYROLL", "Fictional payroll", 50),
      use("TAX", "Fictional tax payment", 50),
      use("SUPPLIER", "Fictional supplier payment", 80, { policy: "soft", priorityTier: 2, shortfallPenaltyBps: 300 }),
    ],
    compatibility: allowed([
      ["OPERATING_CASH", "PAYROLL"], ["OPERATING_CASH", "TAX"], ["OPERATING_CASH", "SUPPLIER"],
      ["BACKUP_FACILITY", "PAYROLL"], ["BACKUP_FACILITY", "TAX"], ["BACKUP_FACILITY", "SUPPLIER"],
      ["SUPPLIER_LINE", "SUPPLIER"],
    ]),
  };
}

function counterpartyOutage(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [50, 70, 80] : variant === "stress" ? [50, 0, 80] : [30, 0, 50];
  return {
    schemaVersion: 1,
    sources: [
      source("OPERATING_CASH", "Fictional operating cash", amounts[0], 10, { internality: "internal" }),
      source("COUNTERPARTY_LINE", "Fictional counterparty line", amounts[1], 85, { internality: "external", tenorDays: 1 }),
      source("BACKUP_FACILITY", "Fictional backup facility", amounts[2], 150, { internality: "external", tenorDays: 30 }),
    ],
    uses: [
      use("PAYROLL", "Fictional payroll", 60),
      use("TAX", "Fictional tax payment", 40),
      use("SETTLEMENT", "Fictional settlement obligation", 70, { policy: "soft", priorityTier: 2, shortfallPenaltyBps: 400 }),
    ],
    compatibility: allowed([
      ["OPERATING_CASH", "PAYROLL"], ["OPERATING_CASH", "TAX"], ["OPERATING_CASH", "SETTLEMENT"],
      ["COUNTERPARTY_LINE", "PAYROLL"], ["COUNTERPARTY_LINE", "TAX"], ["COUNTERPARTY_LINE", "SETTLEMENT"],
      ["BACKUP_FACILITY", "PAYROLL"], ["BACKUP_FACILITY", "TAX"], ["BACKUP_FACILITY", "SETTLEMENT"],
    ]),
  };
}

function costResilience(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [20, 100, 0] : variant === "stress" ? [20, 50, 100] : [10, 0, 60];
  return {
    schemaVersion: 1,
    sources: [
      source("OPERATING_CASH", "Fictional operating cash", amounts[0], 10, { internality: "internal" }),
      source("SHORT_TERM_LINE", "Fictional one-day short-term line", amounts[1], 30, { internality: "external", tenorDays: 1 }),
      source("TERM_FACILITY", "Fictional 30-day term facility", amounts[2], 180, { internality: "external", tenorDays: 30 }),
    ],
    uses: [
      use("PAYROLL", "Fictional payroll", 70),
      use("TAX", "Fictional tax payment", 50),
    ],
    compatibility: allowed([
      ["OPERATING_CASH", "PAYROLL"], ["OPERATING_CASH", "TAX"],
      ["SHORT_TERM_LINE", "PAYROLL"], ["SHORT_TERM_LINE", "TAX"],
      ["TERM_FACILITY", "PAYROLL"], ["TERM_FACILITY", "TAX"],
    ]),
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

function repoMaturityCliff(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const amounts = variant === "base" ? [40, 90, 60] : variant === "stress" ? [40, 30, 90] : [20, 10, 50];
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional cash reserve", amounts[0], 10, { internality: "internal", tenorDays: 1 }),
      source("REPO", "Fictional next-day repo", amounts[1], 45, { assetClass: "Government securities", internality: "external", tenorDays: 1 }),
      source("FACILITY", "Fictional replacement facility", amounts[2], 150, { internality: "external", tenorDays: 7 }),
    ],
    uses: [
      use("SETTLEMENT", "Fictional settlement obligation", 70),
      use("PAYROLL", "Fictional payroll obligation", 50),
    ],
    compatibility: allowed([["CASH", "SETTLEMENT"], ["CASH", "PAYROLL"], ["REPO", "SETTLEMENT"], ["REPO", "PAYROLL"], ["FACILITY", "SETTLEMENT"], ["FACILITY", "PAYROLL"]]),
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

function collateralHaircut(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const haircut = variant === "base" ? 10 : variant === "stress" ? 40 : 70;
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional available cash", 30, 10, { internality: "internal" }),
      source("REPO", "Fictional collateral-backed repo", 100, 40, { assetClass: "Government securities", haircutPct: haircut, internality: "external" }),
      source("FACILITY", "Fictional committed facility", 30, 100, { internality: "external", tenorDays: 30 }),
    ],
    uses: [use("PAYMENT", "Fictional payment obligation", 100), use("INVENTORY", "Fictional inventory obligation", 20)],
    compatibility: allowed([["CASH", "PAYMENT"], ["CASH", "INVENTORY"], ["REPO", "PAYMENT"], ["REPO", "INVENTORY"], ["FACILITY", "PAYMENT"], ["FACILITY", "INVENTORY"]]),
  };
}

function entityRingFence(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const bCash = variant === "base" ? 80 : variant === "stress" ? 30 : 10;
  const bFacility = variant === "failure" ? 30 : 40;
  return {
    schemaVersion: 1,
    sources: [
      source("A_CASH", "Fictional Entity A cash", 120, 10, { legalEntity: "Fictional Entity A", internality: "internal" }),
      source("B_CASH", "Fictional Entity B cash", bCash, 15, { legalEntity: "Fictional Entity B", internality: "internal" }),
      source("B_FACILITY", "Fictional Entity B facility", bFacility, 150, { legalEntity: "Fictional Entity B", internality: "external", tenorDays: 30 }),
    ],
    uses: [
      use("A_PAYMENT", "Fictional Entity A payment", 40, { legalEntity: "Fictional Entity A" }),
      use("B_PAYMENT", "Fictional Entity B payment", 70, { legalEntity: "Fictional Entity B" }),
    ],
    compatibility: [
      ...allowed([["A_CASH", "A_PAYMENT"], ["B_CASH", "B_PAYMENT"], ["B_FACILITY", "B_PAYMENT"]]),
      ...denied([["A_CASH", "B_PAYMENT"], ["B_CASH", "A_PAYMENT"], ["B_FACILITY", "A_PAYMENT"]]),
    ],
  };
}

function paymentDayTriage(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  const [cash, facility] = variant === "base" ? [95, 100] : variant === "stress" ? [95, 35] : [70, 30];
  return {
    schemaVersion: 1,
    sources: [
      source("CASH", "Fictional payment-day cash", cash, 10, { internality: "internal" }),
      source("FACILITY", "Fictional same-day facility", facility, 90, { internality: "external", tenorDays: 1 }),
    ],
    uses: [
      use("PAYROLL", "Fictional payroll", 60),
      use("TAX", "Fictional tax payment", 35),
      use("MARGIN", "Fictional margin payment", 25),
      use("SETTLEMENT", "Fictional settlement payment", 25, { policy: "soft", priorityTier: 2, shortfallPenaltyBps: 700 }),
      use("SUPPLIER", "Fictional supplier payment", 30, { policy: "soft", priorityTier: 3, shortfallPenaltyBps: 400 }),
    ],
    compatibility: allowed([
      ["CASH", "PAYROLL"], ["CASH", "TAX"], ["CASH", "MARGIN"], ["CASH", "SETTLEMENT"], ["CASH", "SUPPLIER"],
      ["FACILITY", "MARGIN"], ["FACILITY", "SETTLEMENT"], ["FACILITY", "SUPPLIER"],
    ]),
  };
}

function intradaySettlement(variant: DemoVariantId): Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt"> {
  return {
    schemaVersion: 1,
    sources: [source("CASH", "Fictional morning cash", 60, 10, { internality: "internal" }), source("SETTLEMENT_LINE", "Fictional settlement line", variant === "base" ? 100 : variant === "stress" ? 80 : 50, 90, { internality: "external" })],
    uses: [use("PAYROLL", "Fictional payroll", 60), use("SETTLEMENT", "Fictional noon settlement", 80)],
    compatibility: allowed([["CASH", "PAYROLL"], ["SETTLEMENT_LINE", "SETTLEMENT"]]),
  };
}

/** Creates a new, opt-in browser workspace book. No demo is loaded implicitly. */
export function createDemoConfiguration(packId: string, variantId: string, id = newId("cfg")): SourcesUsesConfiguration {
  const pack = DEMO_PACKS.find((entry) => entry.id === packId);
  const variant = pack?.variants.find((entry) => entry.id === variantId);
  if (!pack || !variant) throw new Error("Unknown fictional demo pack or variant.");
  const builders: Record<string, (id: DemoVariantId) => Omit<SourcesUsesConfiguration, "id" | "name" | "description" | "updatedAt">> = {
    "daily-funding": dailyFunding,
    "liquidity-contingency": liquidityContingency,
    "counterparty-outage": counterpartyOutage,
    "cost-resilience": costResilience,
    "intraday-settlement": intradaySettlement,
    "repo-refinancing": repoRefinancing,
    "repo-maturity-cliff": repoMaturityCliff,
    "margin-call": marginCall,
    "funding-cost": fundingCost,
    "collateral-haircut": collateralHaircut,
    "entity-ring-fence": entityRingFence,
    "payment-day-triage": paymentDayTriage,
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
