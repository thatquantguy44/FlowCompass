import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync, closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync,
  openSync, readFileSync, renameSync, rmSync, writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const firstStamp = "2026-11-22T12:00:00Z";
const secondStamp = "2026-11-22T13:00:00Z";
const currentFields = {
  "Project status": "Local project baseline is ready for development.",
  "Work performed": "Prepared the initial fictional project fixture.",
  "Stopping point": "The sample file is ready for the next edit.",
  "Highest priority": "Implement sample change",
  "Next pickup": "Edit the sample file and record its result.",
  "Verification": "Inspected the initial fixture files; no runtime tests were run.",
};
const fields = values => Object.entries(values).map(([key, value]) => `- **${key}:** ${value}`).join("\n");
const entry = (stamp, title, values = currentFields) => `### ${stamp} — ${title}\n${fields(values)}\n\n`;
const master = () => `# Test project handoff\n\n## Current state\n${fields(currentFields)}\n\n## Next up\n1. **Implement sample change** — Update a fictional text file.\n\n## Checkpoints\n${entry(firstStamp, "Initial baseline")}<!-- handoff:generated:start -->\n\n<!-- handoff:generated:end -->\n`;

function project(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), "flow-handoff-fs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const directory of ["scripts/handoff", "docs", "src"]) mkdirSync(path.join(root, directory), { recursive: true });
  for (const name of ["handoff.mjs", "handoff/common.mjs", "handoff/fs.mjs", "handoff/git.mjs", "handoff/fs-config.json"]) {
    copyFileSync(path.join(sourceRoot, "scripts", name), path.join(root, "scripts", name));
  }
  writeFileSync(path.join(root, "docs/handoff.md"), master());
  writeFileSync(path.join(root, "src/sample.txt"), "fictional baseline\n");
  return root;
}

function run(root, command, extra = []) {
  // Calling Node by absolute path lets PATH be empty, proving that Git is absent.
  const env = { ...process.env, PATH: path.join(root, "empty-bin") };
  delete env.NODE_TEST_CONTEXT;
  const outputDir = mkdtempSync(path.join(os.tmpdir(), "flow-handoff-output-"));
  const outputPath = path.join(outputDir, "output.txt");
  const fd = openSync(outputPath, "w");
  try {
    const result = spawnSync(process.execPath, [path.join(root, "scripts/handoff.mjs"), command, ...extra], {
      cwd: root, env, stdio: ["ignore", fd, fd],
    });
    return { code: result.status, output: readFileSync(outputPath, "utf8") };
  } finally {
    closeSync(fd);
    rmSync(outputDir, { recursive: true, force: true });
  }
}
function succeeds(root, command, extra = []) {
  const result = run(root, command, extra);
  assert.equal(result.code, 0, `${command}: ${result.output}`);
  assert.match(result.output, /Handoff mode: filesystem/, JSON.stringify(result));
  return result;
}
function fails(root, command, pattern, extra = []) {
  const result = run(root, command, extra);
  assert.notEqual(result.code, 0, `${command} unexpectedly passed`);
  assert.match(result.output, pattern);
  return result;
}
function prepend(root, stamp = secondStamp, title = "Changed sample") {
  const file = path.join(root, "docs/handoff.md");
  const text = readFileSync(file, "utf8");
  writeFileSync(file, text.replace("## Checkpoints\n", `## Checkpoints\n${entry(stamp, title)}`));
}
function state(root) { return JSON.parse(readFileSync(path.join(root, ".handoff-state/baseline.json"), "utf8")); }

test("filesystem init, read-only check, refresh, and explicit checkpoint", t => {
  const root = project(t);
  succeeds(root, "init");
  const initial = state(root);
  assert.match(initial.accepted_baseline_id, /^fs-/);
  assert.equal(initial.pre_policy_history_verified, false);
  const baselineBytes = readFileSync(path.join(root, ".handoff-state/baseline.json"));
  const handoffBytes = readFileSync(path.join(root, "docs/handoff.md"));
  succeeds(root, "check");
  assert.deepEqual(readFileSync(path.join(root, ".handoff-state/baseline.json")), baselineBytes);
  assert.deepEqual(readFileSync(path.join(root, "docs/handoff.md")), handoffBytes);

  writeFileSync(path.join(root, "src/sample.txt"), "fictional changed content\n");
  fails(root, "check", /stale|refresh-context/i);
  prepend(root);
  succeeds(root, "refresh-context");
  succeeds(root, "check");
  assert.equal(state(root).accepted_baseline_id, initial.accepted_baseline_id, "check must not advance state");
  succeeds(root, "checkpoint");
  const next = state(root);
  assert.notEqual(next.accepted_baseline_id, initial.accepted_baseline_id);
  assert.equal(next.previous_accepted_handoff.baseline_id, initial.accepted_baseline_id);
  assert.equal(next.handoff_snapshot_sha256.length, 64);
  succeeds(root, "check");
  fails(root, "checkpoint", /No project or reviewed handoff changes/i);
});

test("changed, added, deleted, and renamed included paths require fresh checkpoints", t => {
  const root = project(t);
  succeeds(root, "init");
  const sample = path.join(root, "src/sample.txt");
  writeFileSync(sample, "edit\n");
  fails(root, "check", /stale|refresh-context/i);
  writeFileSync(sample, "fictional baseline\n");
  writeFileSync(path.join(root, "src/added.txt"), "new\n");
  fails(root, "check", /stale|refresh-context/i);
  rmSync(path.join(root, "src/added.txt"));
  rmSync(sample);
  fails(root, "check", /stale|refresh-context/i);
  writeFileSync(sample, "fictional baseline\n");
  renameSync(sample, path.join(root, "src/renamed.txt"));
  fails(root, "check", /stale|refresh-context/i);
});

test("configured exclusions are ignored while included files remain enforced", t => {
  const root = project(t);
  succeeds(root, "init");
  mkdirSync(path.join(root, "node_modules/package"), { recursive: true });
  writeFileSync(path.join(root, "node_modules/package/index.js"), "ignored");
  mkdirSync(path.join(root, "dist"));
  writeFileSync(path.join(root, "dist/index.html"), "ignored");
  writeFileSync(path.join(root, ".env.local"), "ignored");
  writeFileSync(path.join(root, "src/transient.pyc"), "ignored");
  succeeds(root, "check");
  writeFileSync(path.join(root, "docs/new.md"), "included\n");
  fails(root, "check", /stale|refresh-context/i);
});

test("missing, damaged, and incompatible baselines require explicit recovery", t => {
  const root = project(t);
  succeeds(root, "init");
  const filename = path.join(root, ".handoff-state/baseline.json");
  const original = readFileSync(filename, "utf8");
  rmSync(filename);
  fails(root, "check", /missing|damaged|Restore/i);
  fails(root, "init", /already exists|damaged|Restore/i);
  writeFileSync(filename, "{bad json");
  fails(root, "check", /missing|damaged|Restore/i);
  const incompatible = JSON.parse(original);
  incompatible.schema_version = "future-version";
  writeFileSync(filename, JSON.stringify(incompatible));
  fails(root, "check", /damaged|incompatible|Restore/i);
});

test("a Git-origin archive can explicitly begin a filesystem baseline without pretending to verify old history", t => {
  const root = project(t);
  const filename = path.join(root, "docs/handoff.md");
  const oldContext = {
    schema_version: "handoff-git/1", mode: "git", prior_head: "a".repeat(40),
    recent_commits: [], changed_paths: [], project_digest: "b".repeat(64), reviewed_digest: "c".repeat(64),
  };
  const original = readFileSync(filename, "utf8");
  writeFileSync(filename, original.replace(
    "<!-- handoff:generated:start -->\n\n<!-- handoff:generated:end -->",
    `<!-- handoff:generated:start -->\n\x60\x60\x60json\n${JSON.stringify(oldContext)}\n\x60\x60\x60\n<!-- handoff:generated:end -->`,
  ));
  succeeds(root, "init");
  const accepted = state(root);
  assert.equal(accepted.pre_policy_history_verified, false);
  assert.match(accepted.accepted_baseline_id, /^fs-/);
  assert.match(readFileSync(filename, "utf8"), /"mode": "filesystem"/);
});

test("a Git marker with Git unavailable refuses implicit filesystem fallback", t => {
  const root = project(t);
  mkdirSync(path.join(root, ".git"));
  fails(root, "init", /Git checkout is present but cannot be inspected/i);
  assert.equal(existsSync(path.join(root, ".handoff-state")), false);
  succeeds(root, "init", ["--mode", "filesystem"]);
  assert.equal(state(root).pre_policy_history_verified, false);
});

test("historical-entry edits and incomplete checkpoints cannot replace accepted history", t => {
  const root = project(t);
  succeeds(root, "init");
  writeFileSync(path.join(root, "src/sample.txt"), "changed\n");
  succeeds(root, "refresh-context");
  fails(root, "check", /new complete checkpoint|Prepend/i);
  prepend(root);
  const filename = path.join(root, "docs/handoff.md");
  writeFileSync(filename, readFileSync(filename, "utf8").replace("Initial baseline", "Rewritten baseline"));
  succeeds(root, "refresh-context");
  fails(root, "check", /remain verbatim|history/i);
  fails(root, "checkpoint", /remain verbatim|history/i);
});

test("historical line-ending changes are rejected as non-verbatim edits", t => {
  const root = project(t);
  succeeds(root, "init");
  writeFileSync(path.join(root, "src/sample.txt"), "changed\n");
  prepend(root);
  const filename = path.join(root, "docs/handoff.md");
  const oldEntry = entry(firstStamp, "Initial baseline");
  assert.ok(readFileSync(filename, "utf8").includes(oldEntry));
  writeFileSync(filename, readFileSync(filename, "utf8").replace(oldEntry, oldEntry.replaceAll("\n", "\r\n")));
  succeeds(root, "refresh-context");
  fails(root, "check", /remain verbatim|history/i);
});

test("missing fields, placeholders, and inconsistent priority are rejected", t => {
  const incomplete = project(t);
  const handoff = path.join(incomplete, "docs/handoff.md");
  writeFileSync(handoff, readFileSync(handoff, "utf8").replaceAll(
    "- **Verification:** Inspected the initial fixture files; no runtime tests were run.\n", ""));
  fails(incomplete, "init", /missing Verification/i);

  const placeholder = project(t);
  const secondHandoff = path.join(placeholder, "docs/handoff.md");
  writeFileSync(secondHandoff, readFileSync(secondHandoff, "utf8").replaceAll(
    "- **Next pickup:** Edit the sample file and record its result.", "- **Next pickup:** TBD"));
  fails(placeholder, "init", /meaningful|placeholder/i);

  const inconsistent = project(t);
  const thirdHandoff = path.join(inconsistent, "docs/handoff.md");
  writeFileSync(thirdHandoff, readFileSync(thirdHandoff, "utf8").replaceAll(
    "- **Highest priority:** Implement sample change", "- **Highest priority:** Another priority"));
  fails(inconsistent, "init", /Highest priority|Next up item 1/i);
});

test("context becomes stale after project or reviewed prose changes", t => {
  const root = project(t);
  succeeds(root, "init");
  writeFileSync(path.join(root, "src/sample.txt"), "changed\n");
  prepend(root);
  succeeds(root, "refresh-context");
  writeFileSync(path.join(root, "src/sample.txt"), "changed again\n");
  fails(root, "check", /stale|refresh-context/i);
  succeeds(root, "refresh-context");
  const filename = path.join(root, "docs/handoff.md");
  writeFileSync(filename, readFileSync(filename, "utf8").replace("Changed sample", "Changed sample details"));
  fails(root, "check", /stale|refresh-context/i);
});

test("failed state update retains the last accepted baseline and blocks silent retry", t => {
  const root = project(t);
  succeeds(root, "init");
  const before = readFileSync(path.join(root, ".handoff-state/baseline.json"));
  writeFileSync(path.join(root, "src/sample.txt"), "changed\n");
  prepend(root);
  succeeds(root, "refresh-context");
  succeeds(root, "check");
  const stateDir = path.join(root, ".handoff-state");
  chmodSync(stateDir, 0o500);
  try { fails(root, "checkpoint", /EACCES|permission|denied|read-only/i); }
  finally { chmodSync(stateDir, 0o700); }
  assert.deepEqual(readFileSync(path.join(stateDir, "baseline.json")), before);
  fails(root, "check", /stale|refresh-context|baseline/i);
});
