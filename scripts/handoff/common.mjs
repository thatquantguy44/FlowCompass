// Shared, dependency-free validation of the human and generated handoff sections.
import { createHash } from "node:crypto";

export const HANDOFF_PATH = "docs/handoff.md";
export const GENERATED_START = "<!-- handoff:generated:start -->";
export const GENERATED_END = "<!-- handoff:generated:end -->";
const requiredFields = [
  "Project status", "Work performed", "Stopping point",
  "Highest priority", "Next pickup", "Verification",
];

function fail(message) { throw new Error(`Handoff: ${message}`); }
function hash(text) { return createHash("sha256").update(text, "utf8").digest("hex"); }

function generatedBounds(text) {
  const start = text.indexOf(GENERATED_START);
  const end = text.indexOf(GENERATED_END);
  if (start < 0 || end < 0 || end <= start ||
      text.indexOf(GENERATED_START, start + 1) !== -1 ||
      text.indexOf(GENERATED_END, end + 1) !== -1) {
    fail("expected exactly one ordered pair of generated-context markers.");
  }
  return { start, end: end + GENERATED_END.length, innerStart: start + GENERATED_START.length, innerEnd: end };
}

export function extractGenerated(text) {
  const { innerStart, innerEnd } = generatedBounds(text);
  return text.slice(innerStart, innerEnd).trim();
}

export function replaceGenerated(text, content) {
  const { innerStart, innerEnd } = generatedBounds(text);
  if (typeof content !== "string" || !content.trim()) fail("generated context must be nonempty.");
  return text.slice(0, innerStart) + "\n" + content.trim() + "\n" + text.slice(innerEnd);
}

export function reviewedText(text) {
  const { start, end } = generatedBounds(text);
  return text.slice(0, start) + text.slice(end);
}

export function reviewedDigest(text) { return hash(reviewedText(text)); }

function rawCheckpointHistory(text) {
  const prefix = text.slice(0, generatedBounds(text).start);
  const match = /^## Checkpoints\r?$/m.exec(prefix);
  if (!match) fail("missing required section: Checkpoints.");
  return prefix.slice(match.index + match[0].length);
}

function checkpointBlocks(text) {
  const history = rawCheckpointHistory(text);
  const headings = [...history.matchAll(/^### [^\r\n]+/gm)];
  return headings.map((match, index) => ({
    heading: match[0], raw: history.slice(match.index, headings[index + 1]?.index ?? history.length),
  }));
}

function preserveEntries(current, previous) {
  const positions = new Map(current.map((entry, index) => [entry.heading, { ...entry, index }]));
  if (positions.size !== current.length) fail("duplicate checkpoint heading.");
  let priorIndex = -1;
  for (const entry of previous) {
    const found = positions.get(entry.heading);
    if (!found || found.raw !== entry.raw || found.index <= priorIndex) {
      fail("previous checkpoint entries and bytes must remain verbatim and in parent order.");
    }
    priorIndex = found.index;
  }
}

function validateMergeHistory(text, parents, requireNewEntry) {
  const current = checkpointBlocks(text), inherited = new Map();
  for (const parent of parents) {
    const entries = checkpointBlocks(parent);
    preserveEntries(current, entries);
    for (const entry of entries) {
      if (inherited.has(entry.heading) && inherited.get(entry.heading) !== entry.raw) {
        fail("merge parents disagree on historical checkpoint bytes.");
      }
      inherited.set(entry.heading, entry.raw);
    }
  }
  const added = current.filter(entry => !inherited.has(entry.heading));
  if ((requireNewEntry ? added.length !== 1 : added.length > 1) ||
      (added.length && added[0] !== current[0])) {
    fail("a merge must prepend exactly one new checkpoint beyond its actual parent histories.");
  }
}

function sections(text) {
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  const found = new Map();
  let active = null;
  for (const line of lines) {
    const match = /^## (.+?)\s*$/.exec(line);
    if (match) {
      active = match[1];
      if (found.has(active)) fail(`duplicate section: ${active}.`);
      found.set(active, []);
    } else if (active) found.get(active).push(line);
  }
  for (const name of ["Current state", "Next up", "Checkpoints"]) {
    if (!found.has(name)) fail(`missing required section: ${name}.`);
  }
  return found;
}

function meaningful(value, label) {
  const trimmed = value.trim();
  if (!trimmed || /^(?:tbd|tba|tbc|todo|n\/?a|none|unknown|pending|placeholder|fill\s+in|coming\s+soon|same\s+as\s+above|see\s+above|later|\?+|\.{2,}|…|[-–—]+)$/i.test(trimmed) ||
      /^<[^>]+>$/.test(trimmed) || /^\[[^\]]+\]$/.test(trimmed) ||
      /^(?:your|replace|describe|write)\b.*\b(?:text|here|this|value|summary)\b/i.test(trimmed) ||
      /\b(?:TODO|TBD|FIXME|INSERT HERE|FILL IN)\b/i.test(trimmed)) {
    fail(`${label} needs a meaningful value, not a placeholder.`);
  }
  return trimmed;
}

function parseFields(lines, where) {
  const fields = {};
  for (const line of lines) {
    const match = /^- \*\*(Project status|Work performed|Stopping point|Highest priority|Next pickup|Verification):\*\*\s*(.*)$/.exec(line);
    if (!match) continue;
    if (Object.hasOwn(fields, match[1])) fail(`duplicate ${match[1]} field in ${where}.`);
    fields[match[1]] = meaningful(match[2], `${where} ${match[1]}`);
  }
  for (const name of requiredFields) if (!Object.hasOwn(fields, name)) fail(`missing ${name} field in ${where}.`);
  return fields;
}

function parseNextUp(lines) {
  const content = lines.map(line => line.trim()).filter(Boolean);
  const items = [];
  for (const line of content) {
    const match = /^(\d+)\.\s+\*\*(.+?)\*\*(?:\s+.*)?$/.exec(line);
    if (match) {
      if (Number(match[1]) !== items.length + 1) fail("Next up must be a contiguous ordered list starting at 1.");
      const title = meaningful(match[2], "Next up title");
      if (items.includes(title)) fail(`duplicate Next up title: ${title}.`);
      items.push(title);
    } else if (/^\d+\./.test(line)) fail("each Next up item needs a bold title.");
  }
  if (items.length) return { items, inactiveReason: null };
  const inactive = content.filter(line => /^No active work:\s*/.test(line));
  if (inactive.length !== 1) fail("Next up needs an ordered item 1 or one explained 'No active work:' line.");
  return { items, inactiveReason: meaningful(inactive[0].slice("No active work:".length), "No active work reason") };
}

function parseEntries(lines) {
  const entries = [];
  let current = null;
  for (const line of lines) {
    if (line === GENERATED_START) break;
    const match = /^### (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z) — (.+)$/.exec(line);
    if (line.startsWith("### ") && !match) fail("checkpoint headings require a UTC ISO timestamp and a title.");
    if (match) {
      if (current) entries.push(current);
      current = { heading: line, timestamp: match[1], title: meaningful(match[2], "checkpoint title"), lines: [] };
      if (Number.isNaN(Date.parse(match[1]))) fail(`invalid checkpoint timestamp: ${match[1]}.`);
    } else if (current) current.lines.push(line);
  }
  if (current) entries.push(current);
  if (!entries.length) fail("at least one dated checkpoint entry is required.");
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    entry.fields = parseFields(entry.lines, `checkpoint ${entry.heading}`);
    entry.raw = entry.heading + "\n" + entry.lines.join("\n");
    if (i && Date.parse(entries[i - 1].timestamp) < Date.parse(entry.timestamp)) {
      fail("checkpoint entries must be newest first.");
    }
  }
  return entries;
}

export function validateHandoff(text, { previousText = null, expectedContext = null, requireNewEntry = false,
  allowTransportEntries = false, allowHistoryInterleave = false, mergePreviousTexts = [] } = {}) {
  if (typeof text !== "string") fail("master handoff content is unavailable.");
  const generated = extractGenerated(text);
  if (!generated) fail("generated context is empty; run refresh-context and stage the result.");
  const found = sections(reviewedText(text));
  const fields = parseFields(found.get("Current state"), "Current state");
  const next = parseNextUp(found.get("Next up"));
  const entries = parseEntries(found.get("Checkpoints"));
  for (const name of requiredFields) {
    if (fields[name] !== entries[0].fields[name]) fail(`Current state ${name} must match the newest checkpoint.`);
  }
  if (next.items.length) {
    if (fields["Highest priority"] !== next.items[0]) fail("Highest priority must equal the title of Next up item 1.");
    if (/^None\s*:/i.test(fields["Next pickup"])) fail("Next pickup cannot be inactive while Next up has active work.");
  } else {
    for (const name of ["Highest priority", "Next pickup"]) {
      if (!/^None:\s*\S/.test(fields[name])) fail(`${name} must explain why there is no active pickup.`);
    }
  }
  if (mergePreviousTexts.length) {
    validateMergeHistory(text, mergePreviousTexts, requireNewEntry);
  } else if (previousText !== null) {
    const prior = parseEntries(sections(reviewedText(previousText)).get("Checkpoints"));
    const offset = entries.length - prior.length;
    if (offset < 0 || (!allowTransportEntries && offset > 1) ||
        (requireNewEntry && (offset < 1 || (!allowTransportEntries && offset !== 1)))) {
      fail(requireNewEntry ? "prepend exactly one new checkpoint entry for this change." : "checkpoint history was removed or more than one entry was inserted.");
    }
    if (allowHistoryInterleave && allowTransportEntries) {
      preserveEntries(checkpointBlocks(text), checkpointBlocks(previousText));
    } else {
      for (let i = 0; i < prior.length; i++) {
        if (entries[i + offset].raw !== prior[i].raw) fail("previous checkpoint entries must remain verbatim; record corrections in a new entry.");
      }
      if (!rawCheckpointHistory(text).endsWith(rawCheckpointHistory(previousText))) {
        fail("previous checkpoint bytes, including line endings, must remain verbatim; record corrections in a new entry.");
      }
    }
  }
  if (expectedContext !== null && generated !== expectedContext.trim()) {
    fail("generated context is stale or differs from the reviewed snapshot; run refresh-context and restage the master.");
  }
  return { reviewedDigest: reviewedDigest(text), fields, newestEntry: entries[0], nextTitle: next.items[0] ?? null, entryCount: entries.length };
}
