import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { devNull } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGACY_HANDOFF_MIGRATIONS, matchesLegacyHandoffMigration } from "../scripts/handoff/git.mjs";

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempRoot = path.join(source, ".data", "handoff-test-repos");
mkdirSync(tempRoot, { recursive: true });
const FIELDS = {
  "Project status": "The standalone project is under review.",
  "Work performed": "Established the local checkpoint policy.",
  "Stopping point": "The policy is ready for the next change.",
  "Highest priority": "Check the next change",
  "Next pickup": "Run the next checkpoint after changing model.txt.",
  "Verification": "The temporary repository checks passed locally.",
};
const START = "<!-- handoff:generated:start -->";
const END = "<!-- handoff:generated:end -->";

function run(cwd, command, args = [], input = undefined) {
  const result = spawnSync(command, args, { cwd, input, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: devNull } });
  return { ...result, combined: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}
function good(cwd, command, args = [], input) {
  const result = run(cwd, command, args, input);
  assert.equal(result.status, 0, `${command} ${args.join(" ")} failed (signal=${result.signal}, error=${result.error?.message}):\n${result.combined}`);
  return result.stdout.trim();
}
function bad(cwd, command, args = [], pattern, input) {
  const result = run(cwd, command, args, input);
  assert.notEqual(result.status, 0, `${command} ${args.join(" ")} unexpectedly passed`);
  if (pattern) assert.match(result.combined, pattern, result.combined);
  return result;
}
function git(cwd, ...args) { return good(cwd, "git", args); }
function fieldsText(fields) {
  return Object.entries(fields).map(([name, value]) => `- **${name}:** ${value}`).join("\n");
}
function entry(fields, time, title) { return `### ${time} — ${title}\n${fieldsText(fields)}\n`; }
function master(fields = FIELDS) {
  return `# FlowCompass handoff\n\n## Current state\n${fieldsText(fields)}\n\n## Next up\n1. **${fields["Highest priority"]}** — Review the next change.\n\n## Checkpoints\n${entry(fields, "2026-11-22T18:00:00Z", "Bootstrap policy")}\n${START}\n{}\n${END}\n`;
}
function copyPolicy(repo) {
  mkdirSync(path.join(repo, "scripts"), { recursive: true });
  cpSync(path.join(source, "scripts/handoff.mjs"), path.join(repo, "scripts/handoff.mjs"));
  cpSync(path.join(source, "scripts/handoff"), path.join(repo, "scripts/handoff"), { recursive: true });
  cpSync(path.join(source, "scripts/hooks"), path.join(repo, "scripts/hooks"), { recursive: true });
  chmodSync(path.join(repo, "scripts/hooks/pre-commit"), 0o755);
  chmodSync(path.join(repo, "scripts/hooks/pre-push"), 0o755);
}
function fresh(t, { bootstrap = true, hooks = true } = {}) {
  const repo = mkdtempSync(path.join(tempRoot, "git-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  good(repo, "git", ["init", "-q", "-b", "main"]);
  git(repo, "config", "user.name", "Checkpoint Test");
  git(repo, "config", "user.email", "checkpoint@example.invalid");
  copyPolicy(repo);
  if (bootstrap) {
    writeFileSync(path.join(repo, "README.md"), "Pre-policy project content.\n");
    git(repo, "add", ".");
    git(repo, "commit", "-qm", "pre-policy setup");
    mkdirSync(path.join(repo, "docs"), { recursive: true });
    writeFileSync(path.join(repo, "docs/handoff.md"), master());
    writeFileSync(path.join(repo, "model.txt"), "baseline\n");
    git(repo, "add", "docs/handoff.md", "model.txt");
    good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
    git(repo, "add", "docs/handoff.md");
    git(repo, "commit", "-qm", "bootstrap checkpoint");
    if (hooks) good(repo, "node", ["scripts/handoff.mjs", "install-hooks"]);
  }
  return repo;
}
function prependCheckpoint(repo, overrides = {}) {
  const old = readFileSync(path.join(repo, "docs/handoff.md"), "utf8");
  const oldHistory = old.slice(old.indexOf("### "), old.indexOf(START));
  const machine = old.slice(old.indexOf(START));
  const fields = { ...FIELDS, "Work performed": "Updated model.txt and reviewed the result.",
    "Stopping point": "Model update staged for commit.",
    "Verification": "The staged checkpoint check passed.", ...overrides };
  const text = `# FlowCompass handoff\n\n## Current state\n${fieldsText(fields)}\n\n## Next up\n1. **${fields["Highest priority"]}** — Review the next change.\n\n## Checkpoints\n${entry(fields, "2026-11-22T18:01:00Z", "Model update")}\n${oldHistory}${machine}`;
  writeFileSync(path.join(repo, "docs/handoff.md"), text);
}
function stageValid(repo, contents = "changed\n") {
  writeFileSync(path.join(repo, "model.txt"), contents);
  prependCheckpoint(repo);
  git(repo, "add", "model.txt", "docs/handoff.md");
  good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
  git(repo, "add", "docs/handoff.md");
}
function prePush(repo, refs) {
  return run(repo, path.join(repo, "scripts/hooks/pre-push"), ["origin", "unused"], refs);
}
function refLine(localRef, localSha, remoteRef, remoteSha) {
  return `${localRef} ${localSha} ${remoteRef} ${remoteSha}\n`;
}
const ZERO = "0".repeat(40);

test("legacy PR #19 migration only accepts its audited immutable fingerprint", () => {
  assert.equal(LEGACY_HANDOFF_MIGRATIONS.length, 1);
  const [migration] = LEGACY_HANDOFF_MIGRATIONS;
  const exact = {
    sha: migration.sha,
    parents: [...migration.parents],
    masterPath: migration.masterPath,
    handoffBlob: migration.handoffBlob,
    handoffSha256: migration.handoffSha256,
  };
  assert.equal(matchesLegacyHandoffMigration(exact), true);
  assert.equal(matchesLegacyHandoffMigration({ ...exact, sha: "0".repeat(40) }), false);
  assert.equal(matchesLegacyHandoffMigration({ ...exact, parents: [...exact.parents].reverse() }), false);
  assert.equal(matchesLegacyHandoffMigration({ ...exact, handoffBlob: "0".repeat(40) }), false);
  assert.equal(matchesLegacyHandoffMigration({ ...exact, handoffSha256: "0".repeat(64) }), false);
});

test("bootstrap checkpoint and installed hook accept a real valid commit", t => {
  const repo = fresh(t);
  assert.equal(path.resolve(repo, git(repo, "config", "--get", "core.hooksPath")), path.join(repo, "scripts/hooks"));
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
  stageValid(repo);
  git(repo, "commit", "-qm", "valid model update");
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
});

for (const outcome of ["accept", "reject", "default"]) {
  test(`commit identity protection preserves chained checks (${outcome})`, t => {
    const repo = fresh(t);
    const prior = path.join(repo, ".git", "identity-hook");
    mkdirSync(prior);
    writeFileSync(path.join(prior, "pre-commit"), `#!/bin/sh
git config --local user.name 'Inherited Identity'
git config --local user.email 'inherited@example.invalid'
touch .git/inherited-hook-ran
${outcome === "reject" ? "echo 'Inherited policy rejected the commit' >&2\nexit 7" : "exit 0"}
`);
    chmodSync(path.join(prior, "pre-commit"), 0o755);
    git(repo, "config", "handoff.originalHooksPath", ".git/identity-hook");
    git(repo, "config", "user.name", "Private Maintainer");
    git(repo, "config", "user.email", "private@example.invalid");
    if (outcome !== "default") git(repo, "config", "handoff.preserveCommitIdentity", "true");
    stageValid(repo);
    const baseline = git(repo, "rev-parse", "HEAD");
    if (outcome === "reject") {
      bad(repo, "git", ["commit", "-qm", "rejected by inherited policy"], /Inherited policy rejected/);
      assert.equal(git(repo, "rev-parse", "HEAD"), baseline);
    } else {
      git(repo, "commit", "-qm", "identity privacy checkpoint");
      good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
      if (outcome === "accept") {
        assert.equal(git(repo, "log", "-1", "--format=%an <%ae>|%cn <%ce>"),
          "Private Maintainer <private@example.invalid>|Private Maintainer <private@example.invalid>");
      }
    }
    assert.equal(readFileSync(path.join(repo, ".git", "inherited-hook-ran"), "utf8"), "");
    assert.equal(git(repo, "config", "--local", "user.name"), outcome === "default" ? "Inherited Identity" : "Private Maintainer");
    assert.equal(git(repo, "config", "--local", "user.email"), outcome === "default" ? "inherited@example.invalid" : "private@example.invalid");
  });
}

test("actual pre-commit hook rejects a missing checkpoint and recovery succeeds", t => {
  const repo = fresh(t);
  writeFileSync(path.join(repo, "model.txt"), "unrecorded\n");
  git(repo, "add", "model.txt");
  bad(repo, "git", ["commit", "-m", "missing checkpoint"], /checkpoint|stale|prepend|generated context/i);
  prependCheckpoint(repo);
  git(repo, "add", "docs/handoff.md");
  good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
  git(repo, "add", "docs/handoff.md");
  git(repo, "commit", "-qm", "recovered checkpoint");
});

test("staged validation ignores unstaged prose and detects later staged changes", t => {
  const repo = fresh(t);
  stageValid(repo);
  writeFileSync(path.join(repo, "docs/handoff.md"), readFileSync(path.join(repo, "docs/handoff.md"), "utf8") + "\nUnstaged private draft.\n");
  good(repo, "node", ["scripts/handoff.mjs", "check"]);
  git(repo, "commit", "-qm", "partial staging is valid");
  const committed = git(repo, "show", "HEAD:docs/handoff.md");
  assert.doesNotMatch(committed, /Unstaged private draft/);

  // A fresh repository isolates the stale-context case from the leftover draft.
  const second = fresh(t);
  stageValid(second);
  writeFileSync(path.join(second, "extra.txt"), "after refresh\n");
  git(second, "add", "extra.txt");
  bad(second, "git", ["commit", "-m", "stale context"], /stale|refresh-context/i);
  good(second, "node", ["scripts/handoff.mjs", "refresh-context"]);
  git(second, "add", "docs/handoff.md");
  git(second, "commit", "-qm", "refreshed context");
});

test("required fields, placeholders, priorities, and older entries are enforced", t => {
  const repo = fresh(t);
  writeFileSync(path.join(repo, "model.txt"), "changed\n");
  prependCheckpoint(repo, { "Next pickup": "TODO" });
  git(repo, "add", "model.txt", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /meaningful|placeholder/i);
  git(repo, "checkout", "HEAD", "--", "docs/handoff.md");
  prependCheckpoint(repo, { "Highest priority": "Different priority" });
  // Make item 1 still use the original title, creating a real inconsistency.
  let text = readFileSync(path.join(repo, "docs/handoff.md"), "utf8");
  text = text.replace("1. **Different priority**", "1. **Check the next change**");
  writeFileSync(path.join(repo, "docs/handoff.md"), text);
  git(repo, "add", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /Highest priority/i);
  git(repo, "checkout", "HEAD", "--", "docs/handoff.md");
  prependCheckpoint(repo);
  text = readFileSync(path.join(repo, "docs/handoff.md"), "utf8").replace("### 2026-11-22T18:00:00Z — Bootstrap policy", "### 2026-11-22T18:00:00Z — Rewritten history");
  writeFileSync(path.join(repo, "docs/handoff.md"), text);
  git(repo, "add", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /verbatim|history/i);
});

test("missing fields and duplicate required sections are rejected", t => {
  const repo = fresh(t);
  writeFileSync(path.join(repo, "model.txt"), "changed\n");
  prependCheckpoint(repo);
  let content = readFileSync(path.join(repo, "docs/handoff.md"), "utf8");
  content = content.replace(/^\- \*\*Verification:\*\*.*\n/m, "");
  writeFileSync(path.join(repo, "docs/handoff.md"), content);
  git(repo, "add", "model.txt", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /missing Verification/i);
  git(repo, "checkout", "HEAD", "--", "docs/handoff.md");
  prependCheckpoint(repo);
  content = readFileSync(path.join(repo, "docs/handoff.md"), "utf8");
  content = content.replace("## Checkpoints", "## Next up\n1. **Check the next change** — Duplicate.\n\n## Checkpoints");
  writeFileSync(path.join(repo, "docs/handoff.md"), content);
  git(repo, "add", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /duplicate section/i);
});

test("historical checkpoint bytes cannot be changed by CRLF conversion", t => {
  const repo = fresh(t);
  writeFileSync(path.join(repo, "model.txt"), "changed\n");
  prependCheckpoint(repo);
  const filename = path.join(repo, "docs/handoff.md");
  writeFileSync(filename, readFileSync(filename, "utf8").replaceAll("\n", "\r\n"));
  git(repo, "add", "model.txt", "docs/handoff.md");
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /verbatim|history/i);
});

test("pre-push hook rejects bypassed intermediate commits and multiple updated refs", t => {
  const repo = fresh(t);
  const published = git(repo, "rev-parse", "HEAD");
  writeFileSync(path.join(repo, "model.txt"), "bypassed\n");
  git(repo, "add", "model.txt");
  git(repo, "-c", "core.hooksPath=/dev/null", "commit", "-qm", "bypassed invalid commit");
  stageValid(repo, "later valid\n");
  git(repo, "commit", "-qm", "later checkpoint");
  const tip = git(repo, "rev-parse", "HEAD");
  const invalid = prePush(repo, refLine("refs/heads/main", tip, "refs/heads/main", published));
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.combined, /invalid checkpoint|prepend|stale/i);
  const multi = prePush(repo,
    refLine("refs/heads/main", published, "refs/heads/main", published) +
    refLine("refs/heads/other", tip, "refs/heads/other", ZERO));
  assert.notEqual(multi.status, 0);
  assert.match(multi.combined, /invalid checkpoint|prepend|stale/i);
});

test("pre-push rejects unknown remote history and force rewinds that discard entries", t => {
  const repo = fresh(t);
  const first = git(repo, "rev-parse", "HEAD");
  stageValid(repo);
  git(repo, "commit", "-qm", "second checkpoint");
  const second = git(repo, "rev-parse", "HEAD");
  const unknown = prePush(repo, refLine("refs/heads/main", second, "refs/heads/main", "f".repeat(40)));
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.combined, /unknown|Fetch/i);
  const rewind = prePush(repo, refLine("refs/heads/main", first, "refs/heads/main", second));
  assert.notEqual(rewind.status, 0);
  assert.match(rewind.combined, /discards|alters|history/i);
});

test("branch deletion, tag-only push, and empty commit do not fabricate checkpoints", t => {
  const repo = fresh(t);
  const baseline = git(repo, "rev-parse", "HEAD");
  git(repo, "commit", "--allow-empty", "-qm", "administrative empty commit");
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
  const ignored = prePush(repo,
    refLine("(delete)", ZERO, "refs/heads/main", baseline) +
    refLine("refs/tags/v1", baseline, "refs/tags/v1", ZERO));
  assert.equal(ignored.status, 0, ignored.combined);
});

test("root checkpoint and shallow-history rejection use real Git repositories", t => {
  const repo = fresh(t, { bootstrap: false });
  mkdirSync(path.join(repo, "docs"), { recursive: true });
  writeFileSync(path.join(repo, "docs/handoff.md"), master());
  writeFileSync(path.join(repo, "model.txt"), "root content\n");
  git(repo, "add", ".");
  good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
  git(repo, "add", "docs/handoff.md");
  git(repo, "commit", "-qm", "root checkpoint");
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
  const shallow = mkdtempSync(path.join(tempRoot, "shallow-"));
  t.after(() => rmSync(shallow, { recursive: true, force: true }));
  good(shallow, "git", ["clone", "-q", "--depth=1", `file://${repo}`, "checkout"]);
  bad(path.join(shallow, "checkout"), "node", ["scripts/handoff.mjs", "check-history"], /shallow|unshallow/i);
});

test("merge transports a complete checkpoint snapshot without rewriting it", t => {
  const repo = fresh(t, { hooks: false });
  const base = git(repo, "rev-parse", "HEAD");
  git(repo, "checkout", "-qb", "feature");
  stageValid(repo);
  git(repo, "commit", "-qm", "feature checkpoint");
  const feature = git(repo, "rev-parse", "HEAD");
  git(repo, "checkout", "-q", "main");
  git(repo, "merge", "--no-ff", "-qm", "merge feature", "feature");
  const merged = git(repo, "rev-parse", "HEAD");
  assert.notEqual(merged, feature);
  assert.notEqual(merged, base);
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
});

test("divergent merge preserves both parent histories and admits exactly one new entry", t => {
  const repo = fresh(t);
  const add = (file, time, title) => {
    writeFileSync(path.join(repo, file), title + "\n");
    prependCheckpoint(repo, { "Work performed": title + " recorded separately." });
    const p = path.join(repo, "docs/handoff.md");
    writeFileSync(p, readFileSync(p, "utf8").replace(
      "2026-11-22T18:01:00Z — Model update", `${time} — ${title}`));
    git(repo, "add", file, "docs/handoff.md");
    good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
    git(repo, "add", "docs/handoff.md");
    git(repo, "commit", "-qm", title);
    return git(repo, "rev-parse", "HEAD");
  };
  git(repo, "checkout", "-qb", "feature");
  const feature = add("feature.txt", "2026-11-22T18:02:00Z", "Feature checkpoint");
  git(repo, "checkout", "-q", "main");
  const main = add("main.txt", "2026-11-22T18:01:00Z", "Main checkpoint");
  bad(repo, "git", ["merge", "--no-commit", "--no-ff", "feature"], /CONFLICT/);
  const mainText = git(repo, "show", `${main}:docs/handoff.md`) + "\n";
  const featureText = git(repo, "show", `${feature}:docs/handoff.md`) + "\n";
  const history = text => text.slice(text.indexOf("### "), text.indexOf(START));
  const featureEntry = history(featureText).split("### 2026-11-22T18:00:00Z")[0];
  const fields = { ...FIELDS, "Work performed": "Merged both independent changes." };
  const merged = `# FlowCompass handoff\n\n## Current state\n${fieldsText(fields)}\n\n## Next up\n1. **${fields["Highest priority"]}** — Review the merge.\n\n## Checkpoints\n${entry(fields, "2026-11-22T18:03:00Z", "Merge checkpoint")}\n${featureEntry}${history(mainText)}${mainText.slice(mainText.indexOf(START))}`;
  const p = path.join(repo, "docs/handoff.md");
  const stage = text => { writeFileSync(p, text); git(repo, "add", "docs/handoff.md"); };

  // The real MERGE_HEAD authorizes only inherited entries, never arbitrary history.
  stage(merged);
  good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
  for (const invalid of [
    merged.replace(featureEntry, ""),
    merged.replace("Feature checkpoint recorded separately.", "Rewritten prior work."),
    merged.replace(featureEntry, featureEntry.replaceAll("\n", "\r\n")),
    merged.replace(featureEntry, entry(fields, "2026-11-22T18:02:30Z", "Unproven entry") + "\n" + featureEntry),
  ]) {
    stage(invalid);
    bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /checkpoint|parent|verbatim|entry/i);
  }
  stage(merged);
  good(repo, "node", ["scripts/handoff.mjs", "refresh-context"]);
  git(repo, "add", "docs/handoff.md");
  git(repo, "commit", "-qm", "merge both checked histories");
  const tip = git(repo, "rev-parse", "HEAD");
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);
  for (const prior of [main, feature]) {
    const pushed = prePush(repo, refLine("refs/heads/main", tip, "refs/heads/main", prior));
    assert.equal(pushed.status, 0, pushed.combined);
  }
  // A non-merge cannot introduce the other branch's entries as invented history.
  git(repo, "checkout", "-qb", "linear", main);
  stage(merged);
  bad(repo, "node", ["scripts/handoff.mjs", "refresh-context"], /prepend exactly one/);
});

test("squash transports a complete checkpoint but rejects extra unrefreshed content", t => {
  const repo = fresh(t);
  git(repo, "checkout", "-qb", "feature");
  stageValid(repo);
  git(repo, "commit", "-qm", "feature checkpoint");
  git(repo, "checkout", "-q", "main");
  git(repo, "commit", "--allow-empty", "-qm", "unrelated empty integration marker");
  git(repo, "merge", "--squash", "feature");
  git(repo, "commit", "-qm", "squash complete checkpoint");
  good(repo, "node", ["scripts/handoff.mjs", "check-history"]);

  const second = fresh(t);
  git(second, "checkout", "-qb", "feature");
  stageValid(second);
  git(second, "commit", "-qm", "feature checkpoint");
  git(second, "checkout", "-q", "main");
  git(second, "commit", "--allow-empty", "-qm", "unrelated empty integration marker");
  git(second, "merge", "--squash", "feature");
  writeFileSync(path.join(second, "extra.txt"), "unreviewed integration\n");
  git(second, "add", "extra.txt");
  bad(second, "git", ["commit", "-m", "unrefreshed integration"], /stale|refresh[- ]context|generated context/i);
});

test("install-hooks preserves an existing author hook", t => {
  const repo = fresh(t, { hooks: false });
  const marker = path.join(repo, "author-hook-ran");
  const prior = path.join(repo, ".git/hooks/pre-commit");
  writeFileSync(prior, `#!/bin/sh\nprintf 'ran' > '${marker}'\n`);
  chmodSync(prior, 0o755);
  good(repo, "node", ["scripts/handoff.mjs", "install-hooks"]);
  stageValid(repo);
  git(repo, "commit", "-qm", "checkpoint with original hook");
  assert.equal(readFileSync(marker, "utf8"), "ran");

  const rejected = fresh(t, { hooks: false });
  const original = path.join(rejected, ".git/hooks/pre-commit");
  writeFileSync(original, "#!/bin/sh\nexit 17\n");
  chmodSync(original, 0o755);
  good(rejected, "node", ["scripts/handoff.mjs", "install-hooks"]);
  stageValid(rejected);
  bad(rejected, "git", ["commit", "-m", "author policy rejects"], null);
});
