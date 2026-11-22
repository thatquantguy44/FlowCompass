// Filesystem handoff checkpoints for checkouts where Git is unavailable.
// All accepted state is local; this module never invents Git metadata.
import { createHash, randomBytes } from "node:crypto";
import {
  closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync,
  readFileSync, readdirSync, readlinkSync, renameSync, statSync,
  unlinkSync, writeFileSync,
} from "node:fs";
import path from "node:path";

const stateSchema = "flowcompass-fs-baseline/1";
const contextSchema = "flowcompass-fs-context/1";
const markerStart = "<!-- handoff:generated:start -->";
const markerEnd = "<!-- handoff:generated:end -->";
const stateRelative = ".handoff-state/baseline.json";

const sha256 = value => createHash("sha256").update(value).digest("hex");
const utc = () => new Date().toISOString();
const json = value => JSON.stringify(value);

function atomicWrite(filename, content, expected = null) {
  if (expected !== null && readFileSync(filename, "utf8") !== expected) {
    throw new Error(`${filename} changed during checkpoint generation; review it and retry.`);
  }
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const temporary = `${filename}.tmp-${randomBytes(8).toString("hex")}`;
  let fd;
  try {
    fd = openSync(temporary, "wx", existsSync(filename) ? statSync(filename).mode : 0o600);
    writeFileSync(fd, content, "utf8");
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(temporary, filename);
  } catch (error) {
    if (fd !== undefined) closeSync(fd);
    try { unlinkSync(temporary); } catch { /* no temporary remains */ }
    throw error;
  }
}

function readConfig(filename) {
  let config, raw;
  try {
    raw = readFileSync(filename, "utf8");
    config = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Cannot read filesystem snapshot configuration at ${filename}: ${error.message}`);
  }
  if (config.schema_version !== "flowcompass-fs-snapshot/1" ||
      !Array.isArray(config.include_roots) || config.include_roots.length === 0 ||
      !Array.isArray(config.exclude_paths) || !Array.isArray(config.exclude_names) ||
      !Array.isArray(config.exclude_globs)) {
    throw new Error(`Incompatible filesystem snapshot configuration at ${filename}; review or restore it explicitly.`);
  }
  const safe = value => typeof value === "string" && value.length > 0 &&
    !path.isAbsolute(value) && !value.split(/[\\/]/).includes("..");
  for (const value of [...config.include_roots, ...config.exclude_paths]) {
    if (!safe(value)) throw new Error(`Unsafe filesystem snapshot path in ${filename}: ${value}`);
  }
  for (const value of [...config.exclude_names, ...config.exclude_globs]) {
    if (typeof value !== "string" || !value) throw new Error(`Invalid exclusion in ${filename}.`);
  }
  return { config, digest: sha256(raw) };
}

function matchesGlob(value, glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*").replaceAll("?", ".");
  return new RegExp(`^${escaped}$`).test(value);
}

function projectSnapshot(root, handoffPath, config) {
  const handoffRelative = path.relative(root, handoffPath).split(path.sep).join("/");
  if (handoffRelative.startsWith("../") || path.isAbsolute(handoffRelative)) {
    throw new Error("The master handoff must be inside the project root.");
  }
  const exclusions = new Set([...config.exclude_paths, path.dirname(stateRelative), handoffRelative]
    .map(value => value.replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/$/, "")));
  const excluded = relative => {
    const normalized = relative.split(path.sep).join("/");
    const name = path.basename(relative);
    return [...exclusions].some(value => normalized === value || normalized.startsWith(`${value}/`)) ||
      config.exclude_names.includes(name) ||
      config.exclude_globs.some(glob => matchesGlob(name, glob) || matchesGlob(normalized, glob));
  };
  const files = new Map();
  function visit(absolute) {
    const relative = path.relative(root, absolute);
    if (relative && excluded(relative)) return;
    const stat = lstatSync(absolute);
    if (stat.isDirectory()) {
      for (const name of readdirSync(absolute).sort()) visit(path.join(absolute, name));
    } else if (stat.isFile() || stat.isSymbolicLink()) {
      const type = stat.isSymbolicLink() ? "symlink" : "file";
      const bytes = type === "symlink" ? Buffer.from(readlinkSync(absolute)) : readFileSync(absolute);
      files.set(relative.split(path.sep).join("/"), { path: relative.split(path.sep).join("/"), type, sha256: sha256(bytes) });
    } else {
      throw new Error(`Unsupported filesystem object in project snapshot: ${relative}`);
    }
  }
  for (const include of config.include_roots) {
    const absolute = path.resolve(root, include);
    if (absolute !== root && !absolute.startsWith(root + path.sep)) {
      throw new Error(`Snapshot include path escapes project root: ${include}`);
    }
    if (!existsSync(absolute)) throw new Error(`Snapshot include path is missing: ${include}`);
    visit(absolute);
  }
  const entries = [...files.values()].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return { entries, digest: sha256(json(entries)) };
}

function loadState(filename) {
  let state;
  try { state = JSON.parse(readFileSync(filename, "utf8")); }
  catch (error) {
    throw new Error(`Filesystem baseline is missing or damaged at ${filename}. Restore the last accepted baseline from backup; do not run init over it. ${error.message}`);
  }
  const digest = state.state_sha256;
  const { state_sha256: _ignored, ...core } = state;
  if (state.schema_version !== stateSchema || !/^[a-f0-9]{64}$/.test(digest ?? "") ||
      sha256(json(core)) !== digest ||
      typeof state.accepted_baseline_id !== "string" || !/^fs-\d{8}T\d{9}Z-[a-f0-9]{12}$/.test(state.accepted_baseline_id) ||
      Number.isNaN(Date.parse(state.accepted_at ?? "")) ||
      Number.isNaN(Date.parse(state.policy_started_at ?? "")) ||
      state.pre_policy_history_verified !== false ||
      !/^[a-f0-9]{64}$/.test(state.config_sha256 ?? "") ||
      !Array.isArray(state.project_snapshot?.entries) ||
      sha256(json(state.project_snapshot.entries)) !== state.project_snapshot.digest ||
      !state.project_snapshot.entries.every(entry =>
        typeof entry.path === "string" && entry.path && !entry.path.startsWith("/") &&
        !entry.path.split("/").includes("..") && ["file", "symlink"].includes(entry.type) &&
        /^[a-f0-9]{64}$/.test(entry.sha256 ?? "")) ||
      typeof state.handoff_snapshot !== "string" ||
      sha256(state.handoff_snapshot) !== state.handoff_snapshot_sha256) {
    throw new Error(`Filesystem baseline is damaged or incompatible at ${filename}. Restore the last accepted baseline from backup; do not reset it silently.`);
  }
  return state;
}

function saveState(filename, core) {
  const state = { ...core, state_sha256: sha256(json(core)) };
  atomicWrite(filename, JSON.stringify(state, null, 2) + "\n");
  return state;
}

function generatedContent({ baselineId, projectDigest, reviewedHash, configDigest, timestamp }) {
  return "```json\n" + JSON.stringify({
    schema_version: contextSchema,
    mode: "filesystem",
    accepted_baseline_id: baselineId,
    generated_at: timestamp,
    project_snapshot_sha256: projectDigest,
    reviewed_handoff_sha256: reviewedHash,
    config_sha256: configDigest,
  }, null, 2) + "\n```";
}

function contextFrom(text) {
  const start = text.indexOf(markerStart), end = text.indexOf(markerEnd);
  if (start < 0 || end < 0 || end < start || text.indexOf(markerStart, start + markerStart.length) >= 0 ||
      text.indexOf(markerEnd, end + markerEnd.length) >= 0) {
    throw new Error(`The master handoff needs exactly one ${markerStart} / ${markerEnd} pair.`);
  }
  const middle = text.slice(start + markerStart.length, end).trim();
  if (!middle) return null;
  const match = middle.match(/^```json\s*\n([\s\S]*?)\n```$/);
  try { return JSON.parse(match ? match[1] : middle); }
  catch { throw new Error("The generated handoff context is not valid JSON. Run filesystem refresh-context."); }
}

function assertContext(context, baselineId, projectDigest, reviewedHash, configDigest) {
  if (!context || context.schema_version !== contextSchema || context.mode !== "filesystem" ||
      context.accepted_baseline_id !== baselineId ||
      context.project_snapshot_sha256 !== projectDigest ||
      context.reviewed_handoff_sha256 !== reviewedHash ||
      context.config_sha256 !== configDigest ||
      Number.isNaN(Date.parse(context.generated_at ?? ""))) {
    throw new Error("Filesystem handoff context is missing, stale, or for another mode. Run filesystem refresh-context, review the master handoff, then check again.");
  }
}

function nextId() {
  return `fs-${utc().replace(/[-:.]/g, "")}-${randomBytes(6).toString("hex")}`;
}

/** Run one explicit filesystem command. `check` is strictly read-only. */
export function runFilesystem(command, {
  root, handoffPath, validateHandoff, replaceGenerated, reviewedDigest,
  configPath = path.join(root, "scripts", "handoff", "fs-config.json"),
}) {
  if (!["init", "check", "refresh-context", "checkpoint"].includes(command)) {
    throw new Error(`Unknown filesystem handoff command: ${command}`);
  }
  const masterPath = path.resolve(root, handoffPath);
  const statePath = path.join(root, stateRelative);
  const { config, digest: configDigest } = readConfig(configPath);
  const text = readFileSync(masterPath, "utf8");
  const snapshot = projectSnapshot(root, masterPath, config);
  const reviewedHash = reviewedDigest(text);

  if (command === "init") {
    if (existsSync(path.dirname(statePath))) {
      throw new Error(`Filesystem state already exists or is damaged at ${path.dirname(statePath)}. Restore it from backup; init cannot reset an accepted baseline.`);
    }
    const oldContext = contextFrom(text);
    if (oldContext?.mode === "filesystem") {
      throw new Error("The handoff records an earlier filesystem baseline, but its local state is missing. Restore that state from backup; init cannot erase it.");
    }
    if (oldContext?.mode && oldContext.mode !== "git") {
      throw new Error(`The master handoff records unsupported ${oldContext.mode} mode. Review it before initializing filesystem checkpoints.`);
    }
    const baselineId = nextId(), acceptedAt = utc();
    const updated = replaceGenerated(text, generatedContent({ baselineId, projectDigest: snapshot.digest, reviewedHash, configDigest, timestamp: acceptedAt }));
    validateHandoff(updated);
    const core = {
      schema_version: stateSchema,
      accepted_baseline_id: baselineId,
      accepted_at: acceptedAt,
      policy_started_at: acceptedAt,
      pre_policy_history_verified: false,
      config_sha256: configDigest,
      project_snapshot: snapshot,
      handoff_snapshot: updated,
      handoff_snapshot_sha256: sha256(updated),
      previous_accepted_handoff: null,
    };
    atomicWrite(masterPath, updated, text);
    saveState(statePath, core);
    return { command, mode: "filesystem", baselineId, acceptedAt, projectDigest: snapshot.digest, fileCount: snapshot.entries.length };
  }

  const state = loadState(statePath);
  if (command === "refresh-context") {
    const updated = replaceGenerated(text, generatedContent({
      baselineId: state.accepted_baseline_id,
      projectDigest: snapshot.digest,
      reviewedHash,
      configDigest,
      timestamp: utc(),
    }));
    atomicWrite(masterPath, updated, text);
    return { command, mode: "filesystem", baselineId: state.accepted_baseline_id, projectDigest: snapshot.digest, fileCount: snapshot.entries.length };
  }

  const parsed = validateHandoff(text, { previousText: state.handoff_snapshot });
  const previous = validateHandoff(state.handoff_snapshot);
  assertContext(contextFrom(text), state.accepted_baseline_id, snapshot.digest, reviewedHash, configDigest);
  const projectChanged = snapshot.digest !== state.project_snapshot.digest;
  const reviewedChanged = reviewedHash !== reviewedDigest(state.handoff_snapshot);
  const changed = projectChanged || reviewedChanged;
  if (changed && json(parsed.newestEntry) === json(previous.newestEntry)) {
    throw new Error("Project or reviewed handoff content changed without a new complete checkpoint entry. Prepend one, refresh-context, and retry.");
  }
  if (command === "check") {
    return { command, mode: "filesystem", baselineId: state.accepted_baseline_id,
      projectDigest: snapshot.digest, fileCount: snapshot.entries.length,
      projectChanged, reviewedChanged, checkpointReady: changed };
  }
  if (!changed) throw new Error("No project or reviewed handoff changes need a filesystem checkpoint; the accepted baseline is unchanged.");

  const baselineId = nextId(), acceptedAt = utc();
  const updated = replaceGenerated(text, generatedContent({ baselineId,
    projectDigest: snapshot.digest, reviewedHash, configDigest, timestamp: acceptedAt }));
  if (projectSnapshot(root, masterPath, config).digest !== snapshot.digest) {
    throw new Error("Project files changed after validation. Run filesystem refresh-context and check again.");
  }
  const core = {
    schema_version: stateSchema,
    accepted_baseline_id: baselineId,
    accepted_at: acceptedAt,
    policy_started_at: state.policy_started_at,
    pre_policy_history_verified: false,
    config_sha256: configDigest,
    project_snapshot: snapshot,
    handoff_snapshot: updated,
    handoff_snapshot_sha256: sha256(updated),
    previous_accepted_handoff: {
      baseline_id: state.accepted_baseline_id,
      accepted_at: state.accepted_at,
      handoff_snapshot: state.handoff_snapshot,
      handoff_snapshot_sha256: state.handoff_snapshot_sha256,
    },
  };
  atomicWrite(masterPath, updated, text);
  saveState(statePath, core);
  return { command, mode: "filesystem", baselineId, acceptedAt, projectDigest: snapshot.digest, fileCount: snapshot.entries.length };
}

export const filesystemStatePath = stateRelative;
export const filesystemConfigPath = "scripts/handoff/fs-config.json";
