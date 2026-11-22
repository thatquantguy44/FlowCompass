export const SOURCES_USES_SCHEMA_VERSION = 1;

export type CompatibilityStatus = "unspecified" | "allowed" | "denied";
export type UsePolicy = "hard" | "soft";
/** Where a record came from (spec012 SU-009). Absent means entered by the user. */
export type RecordProvenance = "user_input" | "sim";

export interface ConfigurableSource {
  id: string;
  label: string;
  category: string;
  amount: number;
  costBps: number;
  currency: string;
  legalEntity: string;
  assetClass: string;
  tenorDays: number | null;
  priorityTier: number;
  minimum: number | null;
  maximum: number | null;
  lotSize: number | null;
  haircutPct: number;
  internality: "internal" | "external" | "unclassified";
  tags: string[];
  provenance?: RecordProvenance;
}

export interface ConfigurableUse {
  id: string;
  label: string;
  category: string;
  amount: number;
  bidBps: number;
  currency: string;
  legalEntity: string;
  assetClass: string;
  tenorDays: number | null;
  priorityTier: number;
  minimum: number | null;
  maximum: number | null;
  lotSize: number | null;
  policy: UsePolicy;
  shortfallPenaltyBps: number;
  tags: string[];
  provenance?: RecordProvenance;
}

export interface CompatibilityRule {
  sourceId: string;
  useId: string;
  status: CompatibilityStatus;
  note: string;
  provenance?: RecordProvenance;
}

export interface ConfigurableLaneCost {
  sourceId: string;
  useId: string;
  costBps: number;
  provenance: RecordProvenance;
}

export interface SourcesUsesConfiguration {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  updatedAt: string;
  sources: ConfigurableSource[];
  uses: ConfigurableUse[];
  compatibility: CompatibilityRule[];
  /** Present only for schema v2; missing and explicitly zero lane costs differ. */
  laneCosts?: ConfigurableLaneCost[];
}

export interface ConfigurationIssue {
  path: string;
  message: string;
}

export const CONFIGURATION_STORAGE_KEY = "flowcompass.sxu.configurations.v1";

export function createEmptyConfiguration(name = "Untitled configuration"): SourcesUsesConfiguration {
  return {
    schemaVersion: SOURCES_USES_SCHEMA_VERSION,
    id: newId("cfg"),
    name,
    description: "",
    updatedAt: new Date().toISOString(),
    sources: [],
    uses: [],
    compatibility: [],
  };
}

export function createSource(): ConfigurableSource {
  return {
    id: newId("src"), label: "", category: "", amount: 0, costBps: 0,
    currency: "USD", legalEntity: "", assetClass: "", tenorDays: null,
    priorityTier: 1, minimum: null, maximum: null, lotSize: null,
    haircutPct: 0, internality: "unclassified", tags: [],
  };
}

export function createUse(): ConfigurableUse {
  return {
    id: newId("use"), label: "", category: "", amount: 0, bidBps: 0,
    currency: "USD", legalEntity: "", assetClass: "", tenorDays: null,
    priorityTier: 1, minimum: null, maximum: null, lotSize: null,
    policy: "hard", shortfallPenaltyBps: 0, tags: [],
  };
}

export function newId(prefix: string): string {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

export function ruleFor(
  configuration: SourcesUsesConfiguration,
  sourceId: string,
  useId: string,
): CompatibilityRule {
  return configuration.compatibility.find((rule) => rule.sourceId === sourceId && rule.useId === useId)
    ?? { sourceId, useId, status: "unspecified", note: "" };
}

export function setCompatibilityRule(
  configuration: SourcesUsesConfiguration,
  sourceId: string,
  useId: string,
  status: CompatibilityStatus,
): SourcesUsesConfiguration {
  const current = ruleFor(configuration, sourceId, useId);
  const compatibility = configuration.compatibility.filter((rule) => !(rule.sourceId === sourceId && rule.useId === useId));
  if (status !== "unspecified" || current.note.trim()) compatibility.push({ ...current, status });
  return touch({ ...configuration, compatibility });
}

export function touch(configuration: SourcesUsesConfiguration): SourcesUsesConfiguration {
  return { ...configuration, updatedAt: new Date().toISOString() };
}

export function validateConfiguration(value: unknown): ConfigurationIssue[] {
  const issues: ConfigurationIssue[] = [];
  if (!isRecord(value)) return [{ path: "configuration", message: "Expected a configuration object." }];
  if (value.schemaVersion !== 1 && value.schemaVersion !== 2) {
    issues.push({ path: "schemaVersion", message: "Expected schema version 1 or 2." });
  }
  const allowedKeys = ["schemaVersion", "id", "name", "description", "updatedAt", "sources", "uses", "compatibility", ...(value.schemaVersion === 2 ? ["laneCosts"] : [])];
  for (const key of Object.keys(value)) if (!allowedKeys.includes(key)) issues.push({path:key,message:"Unsupported configuration field."});
  if (value.schemaVersion === 2 && !Array.isArray(value.laneCosts)) issues.push({path:"laneCosts",message:"Lane costs are required for version 2."});
  if (typeof value.id !== "string" || !value.id.trim()) issues.push({ path: "id", message: "Configuration ID is required." });
  if (typeof value.name !== "string" || !value.name.trim()) issues.push({ path: "name", message: "Configuration name is required." });
  if (!Array.isArray(value.sources)) issues.push({ path: "sources", message: "Sources must be an array." });
  if (!Array.isArray(value.uses)) issues.push({ path: "uses", message: "Uses must be an array." });
  if (!Array.isArray(value.compatibility)) issues.push({ path: "compatibility", message: "Compatibility rules must be an array." });
  if (issues.length) return issues;

  const sources = value.sources as unknown[];
  const uses = value.uses as unknown[];
  const sourceIds = new Set<string>();
  const useIds = new Set<string>();
  sources.forEach((source, index) => {
    const path = `sources[${index}]`;
    if (!isRecord(source)) { issues.push({ path, message: "Expected a source object." }); return; }
    checkFields(source,path,["id","label","category","amount","costBps","currency","legalEntity","assetClass","tenorDays","priorityTier","minimum","maximum","lotSize","haircutPct","internality","tags","provenance"],issues);
    checkIdentity(source, path, sourceIds, issues);
    checkRequiredText(source, "label", path, issues);
    checkRequiredText(source, "category", path, issues);
    checkNumber(source, "amount", path, issues, { min: 0 });
    checkNumber(source, "costBps", path, issues, { min: 0 });
    checkNumber(source, "haircutPct", path, issues, { min: 0, max: 100 });
    checkNumber(source, "priorityTier", path, issues, { min: 1 });
    checkOptionalNumber(source, "tenorDays", path, issues, { min: 0 });
    checkOptionalNumber(source, "minimum", path, issues, { min: 0 });
    checkOptionalNumber(source, "maximum", path, issues, { min: 0 });
    checkOptionalNumber(source, "lotSize", path, issues, { min: 0 });
    checkRequiredText(source, "currency", path, issues);
    checkStringArray(source, "tags", path, issues);
    if (!(["internal", "external", "unclassified"] as unknown[]).includes(source.internality)) {
      issues.push({ path: `${path}.internality`, message: "Choose internal, external, or unclassified." });
    }
    checkProvenance(source, path, issues);
    checkBounds(source, path, issues);
  });
  uses.forEach((use, index) => {
    const path = `uses[${index}]`;
    if (!isRecord(use)) { issues.push({ path, message: "Expected a use object." }); return; }
    checkFields(use,path,["id","label","category","amount","bidBps","currency","legalEntity","assetClass","tenorDays","priorityTier","minimum","maximum","lotSize","policy","shortfallPenaltyBps","tags","provenance"],issues);
    checkIdentity(use, path, useIds, issues);
    checkRequiredText(use, "label", path, issues);
    checkRequiredText(use, "category", path, issues);
    checkNumber(use, "amount", path, issues, { min: 0 });
    checkNumber(use, "bidBps", path, issues, { min: 0 });
    checkNumber(use, "shortfallPenaltyBps", path, issues, { min: 0 });
    checkNumber(use, "priorityTier", path, issues, { min: 1 });
    checkOptionalNumber(use, "tenorDays", path, issues, { min: 0 });
    checkOptionalNumber(use, "minimum", path, issues, { min: 0 });
    checkOptionalNumber(use, "maximum", path, issues, { min: 0 });
    checkOptionalNumber(use, "lotSize", path, issues, { min: 0 });
    checkRequiredText(use, "currency", path, issues);
    checkStringArray(use, "tags", path, issues);
    if (use.policy !== "hard" && use.policy !== "soft") issues.push({ path: `${path}.policy`, message: "Choose hard or soft." });
    checkProvenance(use, path, issues);
    checkBounds(use, path, issues);
  });
  const pairs = new Set<string>();
  (value.compatibility as unknown[]).forEach((rule, index) => {
    const path = `compatibility[${index}]`;
    if (!isRecord(rule)) { issues.push({ path, message: "Expected a compatibility rule object." }); return; }
    checkFields(rule,path,["sourceId","useId","status","note","provenance"],issues);
    if (typeof rule.sourceId !== "string" || !sourceIds.has(rule.sourceId)) issues.push({ path: `${path}.sourceId`, message: "Rule references an unknown source." });
    if (typeof rule.useId !== "string" || !useIds.has(rule.useId)) issues.push({ path: `${path}.useId`, message: "Rule references an unknown use." });
    if (!(["unspecified", "allowed", "denied"] as unknown[]).includes(rule.status)) issues.push({ path: `${path}.status`, message: "Choose unspecified, allowed, or denied." });
    const pair = JSON.stringify([rule.sourceId, rule.useId]);
    if (pairs.has(pair)) issues.push({ path, message: "Duplicate compatibility pair." });
    pairs.add(pair);
    const source = sources.find((item) => isRecord(item) && item.id === rule.sourceId);
    const use = uses.find((item) => isRecord(item) && item.id === rule.useId);
    if (rule.status === "allowed" && isRecord(source) && isRecord(use) && source.currency !== use.currency) issues.push({ path, message: "Currency mismatch cannot be allowed." });
    if (typeof rule.note !== "string") issues.push({ path: `${path}.note`, message: "Rule note must be text." });
    checkProvenance(rule, path, issues);
  });
  if (value.schemaVersion === 2 && Array.isArray(value.laneCosts)) {
    const lanePairs = new Set<string>();
    value.laneCosts.forEach((lane: unknown, index: number) => {
      const path=`laneCosts[${index}]`;
      if (!isRecord(lane)) { issues.push({path,message:"Expected a lane cost object."}); return; }
      const keys=["sourceId","useId","costBps","provenance"];
      if (Object.keys(lane).some(key=>!keys.includes(key))) issues.push({path,message:"Unsupported lane cost field."});
      const pair=JSON.stringify([lane.sourceId,lane.useId]);
      if (lanePairs.has(pair)) issues.push({path,message:"Duplicate lane cost pair."});
      lanePairs.add(pair);
      if (typeof lane.sourceId!=="string" || !sourceIds.has(lane.sourceId) || typeof lane.useId!=="string" || !useIds.has(lane.useId) || !(value.compatibility as unknown[]).some(rule=>isRecord(rule) && rule.sourceId===lane.sourceId && rule.useId===lane.useId && rule.status==="allowed")) issues.push({path,message:"A lane cost requires an existing, explicitly allowed pair."});
      checkNumber(lane,"costBps",path,issues,{min:0,max:1e7});
      if (lane.provenance!=="sim" && lane.provenance!=="user_input") issues.push({path:`${path}.provenance`,message:"Declare the lane cost origin."});
    });
  }
  return issues;
}

export function parseConfigurationJson(text: string): SourcesUsesConfiguration {
  const value: unknown = parseUniqueJson(text);
  if (isRecord(value) && Object.hasOwn(value,"configurations") &&
      (Object.keys(value).length!==1 || !Array.isArray(value.configurations) || value.configurations.length!==1)) throw new Error("An import wrapper must contain exactly one configuration and no other fields.");
  const candidate = isRecord(value) && Array.isArray(value.configurations) ? value.configurations[0] : value;
  const issues = validateConfiguration(candidate);
  if (issues.length) throw new Error(issues.slice(0, 5).map((issue) => `${issue.path}: ${issue.message}`).join("\n"));
  return candidate as unknown as SourcesUsesConfiguration;
}

export function configurationToCsv(configuration: SourcesUsesConfiguration): string {
  const headers = ["recordType", "id", "label", "category", "amount", "currency", "costBps", "bidBps", "legalEntity", "assetClass", "tenorDays", "priorityTier", "minimum", "maximum", "lotSize", "haircutPct", "internality", "policy", "shortfallPenaltyBps", "tags", "sourceId", "useId", "status", "note", "provenance"];
  if (validateConfiguration(configuration).length) throw new Error("Invalid configuration cannot be exported.");
  if (configuration.schemaVersion === 2) headers.push("laneCostBps");
  const rows: unknown[][] = [
    ["meta", configuration.id, configuration.name, configuration.description, configuration.schemaVersion, configuration.updatedAt],
    ...configuration.sources.map((source) => ["source", source.id, source.label, source.category, source.amount, source.currency, source.costBps, "", source.legalEntity, source.assetClass, source.tenorDays ?? "", source.priorityTier, source.minimum ?? "", source.maximum ?? "", source.lotSize ?? "", source.haircutPct, source.internality, "", "", JSON.stringify(source.tags), "", "", "", "", source.provenance ?? ""]),
    ...configuration.uses.map((use) => ["use", use.id, use.label, use.category, use.amount, use.currency, "", use.bidBps, use.legalEntity, use.assetClass, use.tenorDays ?? "", use.priorityTier, use.minimum ?? "", use.maximum ?? "", use.lotSize ?? "", "", "", use.policy, use.shortfallPenaltyBps, JSON.stringify(use.tags), "", "", "", "", use.provenance ?? ""]),
    ...configuration.compatibility.map((rule) => ["compatibility", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", rule.sourceId, rule.useId, rule.status, rule.note, rule.provenance ?? ""]),
    ...(configuration.laneCosts ?? []).map(lane => ["lane_cost", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", lane.sourceId, lane.useId, "", "", lane.provenance, lane.costBps]),
  ];
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function parseConfigurationCsv(text: string): SourcesUsesConfiguration {
  // Spreadsheet "CSV UTF-8" exports start with a byte-order mark that would hide the header.
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("CSV has no configuration records.");
  const headers = rows[0];
  if (new Set(headers).size !== headers.length) throw new Error("Duplicate CSV headers.");
  const supportedHeaders = ["recordType", "id", "label", "category", "amount", "currency", "costBps", "bidBps", "legalEntity", "assetClass", "tenorDays", "priorityTier", "minimum", "maximum", "lotSize", "haircutPct", "internality", "policy", "shortfallPenaltyBps", "tags", "sourceId", "useId", "status", "note", "provenance", "laneCostBps"];
  if (headers.some(header=>!supportedHeaders.includes(header))) throw new Error("Unsupported CSV column.");
  const idx = (key: string) => headers.indexOf(key);
  const cell = (row: string[], key: string) => row[idx(key)] ?? "";
  let meta: string[] | undefined;
  const sources: ConfigurableSource[] = [];
  const uses: ConfigurableUse[] = [];
  const compatibility: CompatibilityRule[] = [];
  const laneCosts: ConfigurableLaneCost[] = [];
  for (const row of rows.slice(1)) {
    const type = cell(row, "recordType");
    if (!type) { if (row.some(value=>value.trim())) throw new Error("CSV row missing record type."); continue; }
    if (type !== "lane_cost" && cell(row, "laneCostBps").trim()) throw new Error("Lane cost is only valid on lane_cost records.");
    if (row.length > headers.length && row.slice(headers.length).some(value=>value.trim())) throw new Error("CSV row has unrecognized values.");
    if (type === "meta") { if (meta) throw new Error("Duplicate CSV metadata."); meta = row; continue; }
    if (type === "source") {
      sources.push({
        id: cell(row, "id"), label: cell(row, "label"), category: cell(row, "category"), amount: numericCell(cell(row, "amount")),
        currency: cell(row, "currency"), costBps: numericCell(cell(row, "costBps")), legalEntity: cell(row, "legalEntity"), assetClass: cell(row, "assetClass"),
        tenorDays: optionalNumericCell(cell(row, "tenorDays")), priorityTier: numericCell(cell(row, "priorityTier"), 1), minimum: optionalNumericCell(cell(row, "minimum")),
        maximum: optionalNumericCell(cell(row, "maximum")), lotSize: optionalNumericCell(cell(row, "lotSize")), haircutPct: numericCell(cell(row, "haircutPct")),
        internality: cell(row, "internality") as ConfigurableSource["internality"], tags: parseTags(cell(row, "tags")),
        ...provenanceCell(cell(row, "provenance")),
      });
    } else if (type === "use") {
      uses.push({
        id: cell(row, "id"), label: cell(row, "label"), category: cell(row, "category"), amount: numericCell(cell(row, "amount")),
        currency: cell(row, "currency"), bidBps: numericCell(cell(row, "bidBps")), legalEntity: cell(row, "legalEntity"), assetClass: cell(row, "assetClass"),
        tenorDays: optionalNumericCell(cell(row, "tenorDays")), priorityTier: numericCell(cell(row, "priorityTier"), 1), minimum: optionalNumericCell(cell(row, "minimum")),
        maximum: optionalNumericCell(cell(row, "maximum")), lotSize: optionalNumericCell(cell(row, "lotSize")), policy: cell(row, "policy") as UsePolicy,
        shortfallPenaltyBps: numericCell(cell(row, "shortfallPenaltyBps")), tags: parseTags(cell(row, "tags")),
        ...provenanceCell(cell(row, "provenance")),
      });
    } else if (type === "compatibility") {
      compatibility.push({ sourceId: cell(row, "sourceId"), useId: cell(row, "useId"), status: cell(row, "status") as CompatibilityStatus, note: cell(row, "note"), ...provenanceCell(cell(row, "provenance")) });
    } else if (type === "lane_cost") {
      if (headers.some((header,index)=>!["recordType","sourceId","useId","provenance","laneCostBps"].includes(header) && (row[index]??"").trim())) throw new Error("Unexpected value on lane-cost row.");
      const rawCost = cell(row,"laneCostBps");
      if (!rawCost.trim()) throw new Error("Lane cost must be explicitly entered.");
      laneCosts.push({sourceId:cell(row,"sourceId"),useId:cell(row,"useId"),costBps:numericCell(rawCost),provenance:cell(row,"provenance") as RecordProvenance});
    } else throw new Error(`Unsupported CSV record type: ${type}`);
  }
  const configuration: SourcesUsesConfiguration = {
    schemaVersion: meta?.[4] ? Number(meta[4]) : SOURCES_USES_SCHEMA_VERSION,
    id: meta?.[1] || newId("cfg"),
    name: meta?.[2] || "Imported configuration",
    description: meta?.[3] || "",
    updatedAt: meta?.[5] || new Date().toISOString(),
    sources, uses, compatibility,
    ...(meta?.[4] === "2" ? {laneCosts} : {}),
  };
  if (laneCosts.length && configuration.schemaVersion !== 2) throw new Error("Lane costs require schema version 2.");
  if (configuration.schemaVersion === 2 && !headers.includes("laneCostBps")) throw new Error("Lane-cost CSV column missing.");
  const issues = validateConfiguration(configuration);
  if (issues.length) throw new Error(issues.slice(0, 5).map((issue) => `${issue.path}: ${issue.message}`).join("\n"));
  return configuration;
}

function checkFields(value:Record<string,unknown>,path:string,allowed:string[],issues:ConfigurationIssue[]) {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) issues.push({path:`${path}.${key}`,message:"Unsupported field."});
}
function checkIdentity(value: Record<string, unknown>, path: string, seen: Set<string>, issues: ConfigurationIssue[]) {
  if (typeof value.id !== "string" || !value.id.trim()) { issues.push({ path: `${path}.id`, message: "ID is required." }); return; }
  if (seen.has(value.id)) issues.push({ path: `${path}.id`, message: "IDs must be unique within their record type." });
  seen.add(value.id);
}
function checkRequiredText(value: Record<string, unknown>, key: string, path: string, issues: ConfigurationIssue[]) {
  if (typeof value[key] !== "string" || !(value[key] as string).trim()) issues.push({ path: `${path}.${key}`, message: "This field is required." });
}
function checkNumber(value: Record<string, unknown>, key: string, path: string, issues: ConfigurationIssue[], bounds: { min?: number; max?: number }) {
  const n = value[key];
  if (typeof n !== "number" || !Number.isFinite(n) || (bounds.min !== undefined && n < bounds.min) || (bounds.max !== undefined && n > bounds.max)) {
    issues.push({ path: `${path}.${key}`, message: `Enter a finite number${bounds.min !== undefined ? ` ≥ ${bounds.min}` : ""}${bounds.max !== undefined ? ` and ≤ ${bounds.max}` : ""}.` });
  }
}
function checkOptionalNumber(value: Record<string, unknown>, key: string, path: string, issues: ConfigurationIssue[], bounds: { min?: number }) {
  const n = value[key];
  if (n !== null && n !== undefined && (typeof n !== "number" || !Number.isFinite(n) || (bounds.min !== undefined && n < bounds.min))) {
    issues.push({ path: `${path}.${key}`, message: "Enter a valid non-negative number or leave blank." });
  }
}
function checkStringArray(value: Record<string, unknown>, key: string, path: string, issues: ConfigurationIssue[]) {
  if (!Array.isArray(value[key]) || !(value[key] as unknown[]).every((item) => typeof item === "string")) issues.push({ path: `${path}.${key}`, message: "Tags must be a list of text values." });
}
function checkProvenance(value: Record<string, unknown>, path: string, issues: ConfigurationIssue[]) {
  if (value.provenance !== undefined && value.provenance !== "user_input" && value.provenance !== "sim") {
    issues.push({ path: `${path}.provenance`, message: "Provenance must be user_input or sim." });
  }
}
function checkBounds(value: Record<string, unknown>, path: string, issues: ConfigurationIssue[]) {
  if (typeof value.minimum === "number" && typeof value.maximum === "number" && value.minimum > value.maximum) {
    issues.push({ path, message: "Minimum amount cannot exceed maximum amount." });
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\r" && text[i + 1] === "\n") continue;
    else if (char === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function numericCell(value: string, fallback = 0): number {
  if (!value.trim()) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid number: ${value}`);
  return n;
}
function optionalNumericCell(value: string): number | null {
  return value.trim() ? numericCell(value) : null;
}
function provenanceCell(value: string): { provenance?: RecordProvenance } {
  return value ? { provenance: value as RecordProvenance } : {};
}
function parseTags(value: string): string[] {
  if (!value.trim()) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((tag) => typeof tag === "string")) throw new Error("Tags must be a JSON array of strings.");
  return parsed;
}

/** Reject duplicate keys at every depth; JSON.parse otherwise silently keeps only the last. */
export function parseUniqueJson(text: string): unknown {
  const value: unknown = JSON.parse(text);
  let cursor=0;
  const space=()=>{ while (/\s/.test(text[cursor] ?? "") && cursor<text.length) cursor++; };
  function stringToken(): string {
    const start=cursor++;
    while (cursor<text.length) {
      const char=text[cursor++];
      if (char==="\\") cursor++;
      else if (char==='"') return JSON.parse(text.slice(start,cursor));
    }
    throw new Error("Invalid JSON string.");
  }
  function scan(depth: number): void {
    if (depth>200) throw new Error("JSON nesting is too deep.");
    space();
    if (text[cursor]==='"') { stringToken(); return; }
    if (text[cursor]==="{") {
      cursor++; space(); const keys=new Set<string>();
      while (text[cursor]!=="}") {
        space(); const key=stringToken();
        if (keys.has(key)) throw new Error(`Duplicate JSON key: ${key}`);
        keys.add(key); space(); cursor++; scan(depth+1); space();
        if (text[cursor]===",") cursor++; else break;
      }
      cursor++; return;
    }
    if (text[cursor]==="[") {
      cursor++; space();
      while (text[cursor]!=="]") { scan(depth+1); space(); if (text[cursor]===",") cursor++; else break; }
      cursor++; return;
    }
    while (cursor<text.length && !/[\s,\]}]/.test(text[cursor])) cursor++;
  }
  scan(0);
  return value;
}
