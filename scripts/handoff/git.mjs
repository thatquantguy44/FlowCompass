// Git-backed checkpoint validation. All commit checks read Git objects or the
// index; working-tree prose is used only by the explicit refresh command.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { extractGenerated, replaceGenerated, reviewedDigest, validateHandoff } from "./common.mjs";

const ZERO = /^0+$/;
const CONTEXT_VERSION = "handoff-git/1";

// Published history is immutable. Each entry below is an audited, exact-object
// migration for a legacy commit that cannot be repaired by a later checkpoint.
// See docs/HANDOFF_HISTORY_MIGRATION_PR19.md before adding or changing one.
export const LEGACY_HANDOFF_MIGRATIONS = Object.freeze([
  Object.freeze({
    sha: "636701e5f92f890816c563e001fb02461a056e95",
    parents: Object.freeze([
      "97b4b6cd670b637edc9d6051ffa219a0b3c9d16d",
      "6c74ea4c6608fe36fed908022ecd22aafed36e70",
    ]),
    masterPath: "docs/handoff.md",
    handoffBlob: "7d500ad0c121b4dd15443dc5093de9986a43f260",
    handoffSha256: "31bba4849065de8a1e812bd81e99812be525f922bcb1630e4a16461be1cadd44",
  }),
]);

export function matchesLegacyHandoffMigration({ sha, parents, masterPath, handoffBlob, handoffSha256 }) {
  return LEGACY_HANDOFF_MIGRATIONS.some(migration => migration.sha === sha &&
    migration.masterPath === masterPath &&
    migration.handoffBlob === handoffBlob &&
    migration.handoffSha256 === handoffSha256 &&
    migration.parents.length === parents.length && migration.parents.every((parent, index) => parent === parents[index]));
}

function git(root, args, { input, missingOK = false, binary = false } = {}) {
  try {
    return execFileSync("git", args, {
      cwd: root, input, encoding: binary ? undefined : "utf8",
      stdio: ["pipe", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024,
    });
  } catch (error) {
    if (missingOK) return null;
    const detail = error.stderr?.toString().trim() || error.message;
    throw new Error(`git ${args.join(" ")} failed: ${detail}`);
  }
}

function one(root, ...args) { return git(root, args).trim(); }
function existsObject(root, ref) { return git(root, ["cat-file", "-e", `${ref}^{commit}`], { missingOK: true }) !== null; }
function commitParents(root, sha) {
  const fields = one(root, "show", "-s", "--format=%P", sha);
  return fields ? fields.split(" ") : [];
}
function head(root) {
  return git(root, ["rev-parse", "--verify", "HEAD"], { missingOK: true })?.trim() || null;
}
function hasShallowHistory(root) { return one(root, "rev-parse", "--is-shallow-repository") === "true"; }
function objectText(root, spec) { return git(root, ["show", spec], { missingOK: true }); }
function stagedText(root, masterPath) { return objectText(root, `:${masterPath}`); }
function commitText(root, sha, masterPath) { return objectText(root, `${sha}:${masterPath}`); }
function commitBlob(root, sha, masterPath) { return one(root, "rev-parse", `${sha}:${masterPath}`); }
function parentTexts(root, masterPath, parents) {
  return parents.length > 1 ? parents.map(parent => commitText(root, parent, masterPath)).filter(text => text !== null) : [];
}
function indexParentTexts(root, masterPath) {
  const filename = path.resolve(root, one(root, "rev-parse", "--git-path", "MERGE_HEAD"));
  if (!existsSync(filename)) return [];
  const merging = readFileSync(filename, "utf8").trim().split(/\s+/);
  if (merging.some(sha => !/^[a-f0-9]{40,64}$/.test(sha) || !existsObject(root, sha))) {
    throw new Error("Merge parent history is unavailable. Fetch the actual merge parents before retrying.");
  }
  return parentTexts(root, masterPath, [head(root), ...merging]);
}
function legacyHandoffMigration(root, masterPath, sha, parents, handoffText) {
  return matchesLegacyHandoffMigration({
    sha, parents, masterPath,
    handoffBlob: commitBlob(root, sha, masterPath),
    handoffSha256: createHash("sha256").update(handoffText, "utf8").digest("hex"),
  });
}
function recentCommits(root, base) {
  if (!base) return [];
  const raw = one(root, "log", "-5", "--format=%H%x00%s%x00", base);
  const parts = raw.split("\0");
  const result = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (parts[i]) result.push({ sha: parts[i].trim(), subject: parts[i + 1] });
  }
  return result;
}
function stagedPaths(root) {
  return git(root, ["diff", "--cached", "--name-only", "-z", "--diff-filter=ACDMRTUXB"], { binary: true })
    .toString("utf8").split("\0").filter(Boolean);
}
function changedPaths(root, base, target, masterPath) {
  let raw;
  if (!base) {
    raw = git(root, target === "index"
      ? ["diff", "--cached", "--name-only", "-z", "--root"]
      : ["ls-tree", "-r", "--name-only", "-z", target], { binary: true });
  } else if (target === "index") {
    raw = git(root, ["diff", "--cached", "--name-only", "-z", base], { binary: true });
  } else {
    raw = git(root, ["diff", "--name-only", "-z", base, target], { binary: true });
  }
  return raw.toString("utf8").split("\0").filter(p => p && p !== masterPath).sort();
}
function entriesFromIndex(root) {
  const raw = git(root, ["ls-files", "--stage", "-z"], { binary: true });
  return raw.toString("utf8").split("\0").filter(Boolean).map(line => {
    const match = /^([0-7]{6}) ([a-f0-9]{40,64}) ([0-3])\t([\s\S]+)$/.exec(line);
    if (!match || match[3] !== "0") throw new Error("The Git index has unresolved conflicts. Resolve them before refreshing a checkpoint.");
    return { mode: match[1], oid: match[2], name: match[4] };
  });
}
function entriesFromTree(root, sha) {
  const raw = git(root, ["ls-tree", "-r", "-z", sha], { binary: true });
  return raw.toString("utf8").split("\0").filter(Boolean).map(line => {
    const match = /^([0-7]{6}) (?:blob|commit|tree) ([a-f0-9]{40,64})\t([\s\S]+)$/.exec(line);
    if (!match) throw new Error(`Cannot parse the Git tree entry in ${sha}.`);
    return { mode: match[1], oid: match[2], name: match[3] };
  });
}
function snapshotDigest(entries, masterPath) {
  const hash = createHash("sha256");
  for (const entry of entries.filter(e => e.name !== masterPath).sort((a, b) => a.name.localeCompare(b.name))) {
    hash.update(entry.name).update("\0").update(entry.mode).update("\0").update(entry.oid).update("\0");
  }
  return `sha256:${hash.digest("hex")}`;
}
function projectDigestIndex(root, masterPath) { return snapshotDigest(entriesFromIndex(root), masterPath); }
function projectDigestCommit(root, sha, masterPath) { return snapshotDigest(entriesFromTree(root, sha), masterPath); }
function context(root, masterPath, text, base, target) {
  return JSON.stringify({
    schema_version: CONTEXT_VERSION,
    mode: "git",
    prior_head: base,
    recent_commits: recentCommits(root, base),
    changed_paths: changedPaths(root, base, target, masterPath),
    project_digest: target === "index" ? projectDigestIndex(root, masterPath) : projectDigestCommit(root, target, masterPath),
    reviewed_digest: reviewedDigest(text),
  }, null, 2);
}
function referencedPriorHead(text) {
  try {
    const parsed = JSON.parse(extractGenerated(text));
    if (parsed.schema_version !== CONTEXT_VERSION || parsed.mode !== "git") return undefined;
    if (parsed.prior_head === null || /^[a-f0-9]{40,64}$/.test(parsed.prior_head)) return parsed.prior_head;
  } catch { /* validator supplies the actionable error */ }
  return undefined;
}
function matchingCompleteSnapshot(root, masterPath, currentText, target, cache, visiting, excludedSha = null) {
  const wanted = target === "index" ? projectDigestIndex(root, masterPath) : projectDigestCommit(root, target, masterPath);
  for (const candidate of ancestors(root, ["--all"])) {
    if (candidate === excludedSha || visiting.has(candidate)) continue;
    if (commitText(root, candidate, masterPath) !== currentText ||
        projectDigestCommit(root, candidate, masterPath) !== wanted) continue;
    try {
      const result = validateCommit(root, masterPath, candidate, cache, visiting);
      if (result.policy && (result.checkpoint || result.transport || result.migration)) return candidate;
    } catch { /* an invalid candidate is not proof of a complete snapshot */ }
  }
  return null;
}
function validateAt(root, masterPath, currentText, previousText, actualBase, target,
  { allowTransport = true, cache = new Map(), visiting = new Set(), mergePreviousTexts = [] } = {}) {
  const expected = context(root, masterPath, currentText, actualBase, target);
  try {
    return validateHandoff(currentText, { previousText, expectedContext: expected, requireNewEntry: true, mergePreviousTexts });
  } catch (original) {
    if (!allowTransport) throw original;
    // A merge or squash may carry an already complete checkpoint snapshot from
    // another branch. Its prior HEAD is different, but its reviewed prose and
    // project digest must still match the actual objects at this snapshot.
    const prior = referencedPriorHead(currentText);
    if (prior === undefined || prior === actualBase || (prior && !existsObject(root, prior))) throw original;
    const source = matchingCompleteSnapshot(root, masterPath, currentText, target, cache, visiting,
      target === "index" ? null : target);
    if (!source) {
      throw new Error(`Checkpoint is stale or missing a new entry: ${original.message} No reachable valid commit has the identical handoff and project snapshot. For a pure merge/squash transport, fetch its source branch; otherwise prepend a dated checkpoint, refresh context against the actual parent, and restage.`);
    }
    const carried = context(root, masterPath, currentText, prior, target);
    try {
      return validateHandoff(currentText, { previousText, expectedContext: carried,
        requireNewEntry: true, allowTransportEntries: true, allowHistoryInterleave: true });
    } catch { throw original; }
  }
}

export function refreshGitContext(root, masterPath = "docs/handoff.md") {
  if (stagedPaths(root).length === 0) throw new Error("No staged changes exist. Stage reviewed handoff prose and project files before refreshing context.");
  const index = stagedText(root, masterPath);
  if (index === null) throw new Error(`Stage ${masterPath} with a complete checkpoint entry before refreshing context.`);
  const filename = path.join(root, masterPath);
  if (!existsSync(filename)) throw new Error(`${masterPath} is missing from the working tree.`);
  const working = readFileSync(filename, "utf8");
  if (reviewedDigest(index) !== reviewedDigest(working)) {
    throw new Error(`Staged and working human prose differ in ${masterPath}. Review and stage the prose first; refresh will not overwrite it.`);
  }
  const previous = head(root);
  const generated = context(root, masterPath, index, previous, "index");
  const refreshed = replaceGenerated(working, generated);
  validateHandoff(refreshed, { previousText: previous ? commitText(root, previous, masterPath) : null,
    expectedContext: generated, requireNewEntry: true, mergePreviousTexts: indexParentTexts(root, masterPath) });
  const temporary = `${filename}.handoff-${randomBytes(6).toString("hex")}.tmp`;
  try {
    writeFileSync(temporary, refreshed, { mode: statSync(filename).mode });
    renameSync(temporary, filename);
  } catch (error) {
    try { unlinkSync(temporary); } catch { /* no temp remains */ }
    throw error;
  }
  return { mode: "git", prior_head: previous, changed_paths: JSON.parse(generated).changed_paths,
    project_digest: JSON.parse(generated).project_digest,
    message: `Refreshed only generated context in ${masterPath}. Run git add ${masterPath} before committing.` };
}

export function checkGitStaged(root, masterPath = "docs/handoff.md") {
  const paths = stagedPaths(root);
  if (paths.length === 0) return { mode: "git", skipped: true, message: "No staged changes; an empty commit requires no fabricated checkpoint." };
  const current = stagedText(root, masterPath);
  if (current === null) throw new Error(`Every nonempty project commit requires a staged ${masterPath} checkpoint. Stage it, refresh context, then restage it.`);
  const previousSha = head(root);
  const previous = previousSha ? commitText(root, previousSha, masterPath) : null;
  validateAt(root, masterPath, current, previous, previousSha, "index", { mergePreviousTexts: indexParentTexts(root, masterPath) });
  return { mode: "git", staged_paths: paths, message: "Staged checkpoint is complete and current." };
}

function validateCommit(root, masterPath, sha, cache, visiting) {
  if (cache.has(sha)) return cache.get(sha);
  if (visiting.has(sha)) throw new Error(`Cyclic Git history near ${sha}.`);
  visiting.add(sha);
  const parents = commitParents(root, sha);
  const first = parents[0] ?? null;
  const current = commitText(root, sha, masterPath);
  const previous = first ? commitText(root, first, masterPath) : null;
  const outcome = { sha, policy: current !== null, checkpoint: false, transport: false, migration: false };
  if (current === null) {
    if (parents.some(parent => commitText(root, parent, masterPath) !== null)) {
      throw new Error(`${sha} removed ${masterPath}. Restore the canonical handoff and create a new checkpoint.`);
    }
  } else {
    const project = projectDigestCommit(root, sha, masterPath);
    const parentProject = first ? projectDigestCommit(root, first, masterPath) : null;
    const changed = current !== previous || project !== parentProject;
    if (changed && legacyHandoffMigration(root, masterPath, sha, parents, current)) {
      // The immutable object fingerprint is the approval boundary. Validate the
      // document structure, while preserving the historical defect as an
      // auditable migration instead of rewriting published history.
      validateHandoff(current);
      outcome.migration = true;
    } else if (changed) {
      // A merge commit that reproduces a parent's complete snapshot transports
      // that parent's checkpoint without requiring a fabricated new entry.
      for (const parent of parents) {
        if (current === commitText(root, parent, masterPath) &&
            project === projectDigestCommit(root, parent, masterPath)) {
          const source = validateCommit(root, masterPath, parent, cache, visiting);
          if (source.policy) {
            validateHandoff(current, { previousText: previous, allowTransportEntries: true,
              mergePreviousTexts: parentTexts(root, masterPath, parents) });
            outcome.transport = true;
            break;
          }
        }
      }
      if (!outcome.transport) {
        try {
          validateAt(root, masterPath, current, previous, first, sha, {
            cache, visiting, mergePreviousTexts: parentTexts(root, masterPath, parents),
          });
          outcome.checkpoint = true;
        } catch (error) {
          throw new Error(`${sha.slice(0, 12)} has an invalid checkpoint: ${error.message}`);
        }
      }
    }
  }
  visiting.delete(sha);
  cache.set(sha, outcome);
  return outcome;
}
function ancestors(root, refs) {
  return one(root, "rev-list", "--topo-order", "--reverse", ...refs).split("\n").filter(Boolean);
}

export function checkGitHistory(root, masterPath = "docs/handoff.md", refs = ["HEAD"]) {
  if (hasShallowHistory(root)) throw new Error("History is shallow. Fetch full history (git fetch --unshallow) before validating checkpoints.");
  const cache = new Map();
  const commits = ancestors(root, refs);
  for (const sha of commits) validateCommit(root, masterPath, sha, cache, new Set());
  return { mode: "git", commits: commits.length,
    checkpoints: [...cache.values()].filter(x => x.checkpoint).length,
    transports: [...cache.values()].filter(x => x.transport).length,
    migrations: [...cache.values()].filter(x => x.migration).length,
    message: "Full reachable history passed checkpoint validation." };
}

function preservesPublishedHandoff(root, masterPath, remoteSha, localSha) {
  const remote = commitText(root, remoteSha, masterPath);
  if (remote === null) return;
  const local = commitText(root, localSha, masterPath);
  if (local === null) throw new Error(`Update discards published ${masterPath} at ${remoteSha.slice(0, 12)}.`);
  // The core checks exact historical entries; a new head may prepend entries,
  // but cannot change or remove any already published entry.
  const descendant = git(root, ["merge-base", "--is-ancestor", remoteSha, localSha], { missingOK: true }) !== null;
  validateHandoff(local, { previousText: remote, requireNewEntry: false,
    allowTransportEntries: true, allowHistoryInterleave: descendant });
}

export function checkGitPrePush(root, masterPath = "docs/handoff.md", input = "") {
  if (hasShallowHistory(root)) throw new Error("History is shallow. Fetch full history (git fetch --unshallow) before pushing.");
  const lines = input.split(/\r?\n/).filter(Boolean);
  const cache = new Map();
  let branchUpdates = 0;
  let validatedCommits = 0;
  for (const line of lines) {
    const columns = line.trim().split(/\s+/);
    if (columns.length !== 4) throw new Error(`Invalid pre-push ref line: ${line}`);
    const [localRef, localSha, remoteRef, remoteSha] = columns;
    if (!remoteRef.startsWith("refs/heads/") || ZERO.test(localSha)) continue; // tags and branch deletions
    if (!existsObject(root, localSha)) throw new Error(`Outgoing ref ${localRef} is not a local commit.`);
    branchUpdates++;
    if (!ZERO.test(remoteSha)) {
      if (!existsObject(root, remoteSha)) {
        throw new Error(`Remote/base commit ${remoteSha} is unknown locally. Fetch the remote branch before pushing; history was not guessed.`);
      }
      try { preservesPublishedHandoff(root, masterPath, remoteSha, localSha); }
      catch (error) { throw new Error(`Push to ${remoteRef} discards or alters published handoff history: ${error.message}`); }
    }
    const range = ZERO.test(remoteSha) ? [localSha] : [localSha, `^${remoteSha}`];
    const outgoing = ancestors(root, range);
    for (const sha of outgoing) {
      validateCommit(root, masterPath, sha, cache, new Set());
      validatedCommits++;
    }
  }
  return { mode: "git", branch_updates: branchUpdates, outgoing_commits: validatedCommits,
    message: "Every outgoing branch commit passed checkpoint validation." };
}

export function installGitHooks(root) {
  const hooksDir = path.resolve(root, "scripts", "hooks");
  const configured = git(root, ["config", "--local", "--get", "core.hooksPath"], { missingOK: true })?.trim() || null;
  const current = configured ? path.resolve(root, configured) : path.resolve(root, one(root, "rev-parse", "--git-path", "hooks"));
  if (current === hooksDir) return { mode: "git", hooks_path: hooksDir, message: "Handoff hooks are already active." };
  if (!existsSync(path.join(hooksDir, "pre-commit")) || !existsSync(path.join(hooksDir, "pre-push"))) {
    throw new Error("Versioned handoff hook scripts are missing.");
  }
  // Chain any prior hook path. This retains author, formatting, and other
  // pre-existing checks instead of replacing them silently.
  if (configured || ["pre-commit", "pre-push"].some(name => {
    const file = path.join(current, name);
    return existsSync(file) && (statSync(file).mode & 0o111) !== 0;
  })) git(root, ["config", "--local", "handoff.originalHooksPath", current]);
  git(root, ["config", "--local", "core.hooksPath", "scripts/hooks"]);
  return { mode: "git", hooks_path: hooksDir, chained_path: current,
    message: "Activated handoff hooks and preserved executable hooks from the prior path." };
}
