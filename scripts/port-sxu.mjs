#!/usr/bin/env node
// Review or copy the portable SXU file set between local Git checkouts.
// Dry-run is the default; an apply only updates files still at the pinned baseline.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  lstatSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const flowRoot = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const manifest = JSON.parse(readFileSync(new URL("./sxu-port-manifest.json", import.meta.url), "utf8"));
const usage = `Usage: node scripts/port-sxu.mjs [--direction import|export] [--source PATH|--target PATH|--quantmeridian PATH] [--apply] [--json]

  import   QuantMeridian -> FlowCompass (default)
  export   FlowCompass -> QuantMeridian (for a later reviewed promotion)

The QuantMeridian checkout defaults to ../QuantMeridian beside this FlowCompass
checkout. --source overrides it for import; --target overrides it for export.
Paths given on the command line are relative to the current working directory.
No file is written unless --apply is supplied. The destination must still match
the pinned source blob from the manifest before a differing file can be copied.`;

function fail(message) {
  process.stderr.write(`SXU port: ${message}\n`);
  process.exit(2);
}

const options = { direction: "import", apply: false, json: false, partner: null, partnerKind: null };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--help" || arg === "-h") {
    process.stdout.write(usage);
    process.exit(0);
  }
  if (arg === "--apply") options.apply = true;
  else if (arg === "--json") options.json = true;
  else if (arg === "--direction") {
    const value = args[++i];
    if (!["import", "export"].includes(value)) fail("--direction must be import or export.");
    options.direction = value;
  } else if (["--source", "--target", "--quantmeridian"].includes(arg)) {
    const value = args[++i];
    if (!value || value.startsWith("--")) fail(`${arg} needs a path.`);
    if (options.partner !== null) fail("Pass only one checkout path option.");
    options.partner = value;
    options.partnerKind = arg;
  } else fail(`Unknown option: ${arg}\n${usage}`);
}
if (options.partnerKind === "--source" && options.direction !== "import") {
  fail("--source is only valid for import; use --target for export.");
}
if (options.partnerKind === "--target" && options.direction !== "export") {
  fail("--target is only valid for export; use --source for import.");
}

function git(dir, ...gitArgs) {
  return execFileSync("git", ["-C", dir, ...gitArgs], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8 * 1024 * 1024,
  }).trim();
}
function checkoutRoot(input) {
  let resolved;
  try {
    resolved = realpathSync(path.resolve(input));
    const root = realpathSync(git(resolved, "rev-parse", "--show-toplevel"));
    if (root !== resolved) fail(`${resolved} must be the checkout root.`);
  } catch (error) {
    fail(`Cannot use local Git checkout ${input}: ${error.message}`);
  }
  return resolved;
}
function blobHash(bytes) {
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}
function fileHash(root, relativePath) {
  const filename = path.join(root, relativePath);
  try {
    if (!lstatSync(filename).isFile()) return { status: "NOT_REGULAR_FILE" };
    const actual = realpathSync(filename);
    if (!actual.startsWith(root + path.sep)) return { status: "OUTSIDE_CHECKOUT" };
    return { status: "OK", hash: blobHash(readFileSync(actual)) };
  } catch (error) {
    if (error.code === "ENOENT") return { status: "MISSING" };
    return { status: "UNREADABLE", reason: error.message };
  }
}
function validateManifest() {
  if (manifest.schema_version !== "flowcompass-sxu-port/1" ||
      !/^[a-f0-9]{40}$/.test(manifest.baseline_commit) ||
      !Array.isArray(manifest.files) || manifest.files.length === 0) {
    fail("Invalid SXU port manifest.");
  }
  let last = "";
  for (const entry of manifest.files) {
    if (typeof entry.path !== "string" ||
        path.posix.isAbsolute(entry.path) ||
        entry.path.split("/").some(part => !part || part === "." || part === "..") ||
        entry.path.includes("\\") ||
        entry.path <= last ||
        !/^[a-f0-9]{40}$/.test(entry.baseline_blob)) {
      fail(`Invalid or unsorted manifest path: ${entry.path}`);
    }
    last = entry.path;
  }
}
validateManifest();

const qmDefault = path.resolve(flowRoot, "..", "QuantMeridian");
const qmRoot = checkoutRoot(options.partner ?? qmDefault);
if (qmRoot === flowRoot) fail("Source and destination checkouts must differ.");
const sourceRoot = options.direction === "import" ? qmRoot : flowRoot;
const targetRoot = options.direction === "import" ? flowRoot : qmRoot;
let sourceCommit, targetCommit, dirtySource;
try {
  sourceCommit = git(sourceRoot, "rev-parse", "HEAD");
  targetCommit = git(targetRoot, "rev-parse", "HEAD");
  dirtySource = git(sourceRoot, "status", "--porcelain", "--untracked-files=all",
    "--", ...manifest.files.map(entry => entry.path)) !== "";
} catch (error) {
  fail(`Unable to inspect the local checkouts: ${error.message}`);
}

const rows = manifest.files.map(entry => {
  const source = fileHash(sourceRoot, entry.path);
  const target = fileHash(targetRoot, entry.path);
  let status;
  if (source.status !== "OK") status = `SOURCE_${source.status}`;
  else if (target.status !== "OK") status = `TARGET_${target.status}`;
  else if (source.hash === target.hash) status = "SAME";
  else if (target.hash !== entry.baseline_blob) status = "TARGET_DIVERGED";
  else status = "UPDATE";
  return { path: entry.path, status, source_blob: source.hash ?? null,
    target_blob: target.hash ?? null, baseline_blob: entry.baseline_blob };
});
const counts = rows.reduce((result, row) => {
  result[row.status] = (result[row.status] ?? 0) + 1;
  return result;
}, {});
const blocked = dirtySource || rows.some(row => !["SAME", "UPDATE"].includes(row.status));
const result = {
  direction: options.direction, applied: false,
  baseline_commit: manifest.baseline_commit,
  source: { path: sourceRoot, commit: sourceCommit, dirty_manifest_files: dirtySource },
  target: { path: targetRoot, commit: targetCommit },
  counts, rows: rows.filter(row => row.status !== "SAME"),
  blocked,
};

if (options.apply && !blocked) {
  for (const row of rows.filter(entry => entry.status === "UPDATE")) {
    const targetFile = path.join(targetRoot, row.path);
    // Recheck immediately before each write. No missing or divergent target is replaced.
    if (fileHash(targetRoot, row.path).hash !== row.baseline_blob ||
        fileHash(sourceRoot, row.path).hash !== row.source_blob) {
      fail(`A file changed during apply: ${row.path}. Review the checkouts and retry.`);
    }
    const temporary = `${targetFile}.sxu-port-${randomBytes(6).toString("hex")}.tmp`;
    try {
      writeFileSync(temporary, readFileSync(path.join(sourceRoot, row.path)), { flag: "wx" });
      renameSync(temporary, targetFile);
    } catch (error) {
      try { unlinkSync(temporary); } catch { /* no temporary file left */ }
      fail(`Could not copy ${row.path}: ${error.message}`);
    }
  }
  result.applied = true;
}
if (options.json) process.stdout.write(JSON.stringify(result, null, 2) + "\n");
else {
  process.stdout.write(`SXU ${options.direction} ${options.apply ? "apply" : "dry-run"}\n`);
  process.stdout.write(`Source: ${sourceRoot} @ ${sourceCommit}\n`);
  process.stdout.write(`Target: ${targetRoot} @ ${targetCommit}\n`);
  process.stdout.write(`Pinned baseline: ${manifest.baseline_commit}\n`);
  process.stdout.write(`Manifest: ${manifest.files.length} files; ${counts.SAME ?? 0} same; ${counts.UPDATE ?? 0} updates; ${rows.length - (counts.SAME ?? 0) - (counts.UPDATE ?? 0)} conflicts\n`);
  for (const row of result.rows) process.stdout.write(`${row.status.padEnd(22)} ${row.path}\n`);
  if (dirtySource) process.stdout.write("Blocked: source has uncommitted manifest files. Commit them before applying.\n");
  if (blocked && !dirtySource) process.stdout.write("Blocked: resolve missing or diverged files before applying.\n");
  else if (!options.apply && !blocked) process.stdout.write("Review the changes, then rerun with --apply to copy them.\n");
}
if (blocked) process.exitCode = 2;
