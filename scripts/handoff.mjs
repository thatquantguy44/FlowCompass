#!/usr/bin/env node
// Canonical handoff command entry point. Mode is selected from the project root.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HANDOFF_PATH, replaceGenerated, reviewedDigest, validateHandoff } from "./handoff/common.mjs";
import {
  checkGitHistory, checkGitPrePush, checkGitStaged,
  installGitHooks, refreshGitContext,
} from "./handoff/git.mjs";
import { runFilesystem } from "./handoff/fs.mjs";

const root = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const command = process.argv[2] ?? "status";
const modeIndex = process.argv.indexOf("--mode");
const requestedMode = modeIndex < 0 ? null : process.argv[modeIndex + 1];
if (requestedMode !== null && !["git", "filesystem"].includes(requestedMode)) {
  throw new Error("--mode must be git or filesystem.");
}
const gitProbe = spawnSync("git", ["-C", root, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
const repositoryMarker = existsSync(path.join(root, ".git"));
const gitRoot = gitProbe.status === 0 ? realpathSync(gitProbe.stdout.trim()) : null;
if (gitRoot === root && requestedMode === "filesystem") {
  throw new Error("A valid Git checkout requires Git mode; filesystem mode cannot bypass Git validation.");
}
if (repositoryMarker && gitRoot !== root &&
    !(gitProbe.error?.code === "ENOENT" && requestedMode === "filesystem")) {
  throw new Error("A Git checkout is present but cannot be inspected. Repair Git, or explicitly use --mode filesystem only when Git is unavailable.");
}
if (gitRoot !== root && requestedMode === "git") throw new Error("Git mode requires a valid repository at this project root.");
if (gitRoot === root && existsSync(path.join(root, ".handoff-state"))) {
  throw new Error("A filesystem baseline exists in this Git checkout. Migrate it explicitly before using Git mode.");
}
const mode = gitRoot === root ? "git" : "filesystem";

try {
  process.stdout.write(`Handoff mode: ${mode}\n`);
  if (command === "status") {
    const text = readFileSync(path.join(root, HANDOFF_PATH), "utf8");
    const result = validateHandoff(text);
    process.stdout.write(`Master: ${HANDOFF_PATH}\n`);
    process.stdout.write(`Status: ${result.fields["Project status"]}\n`);
    process.stdout.write(`Highest priority: ${result.fields["Highest priority"]}\n`);
    process.stdout.write(`Next pickup: ${result.fields["Next pickup"]}\n`);
  } else if (mode === "git") {
    let result;
    if (command === "check-local") process.stdout.write("Git mode uses commit, push, and CI enforcement.\n");
    else if (command === "refresh-context") result = refreshGitContext(root, HANDOFF_PATH);
    else if (command === "check" || command === "pre-commit") result = checkGitStaged(root, HANDOFF_PATH);
    else if (command === "pre-push") result = checkGitPrePush(root, HANDOFF_PATH, readFileSync(0, "utf8"));
    else if (command === "check-history") result = checkGitHistory(root, HANDOFF_PATH);
    else if (command === "install-hooks") result = installGitHooks(root);
    else throw new Error(`${command} is unavailable in Git mode. Use refresh-context, check, check-history, or install-hooks.`);
    if (result) process.stdout.write(`${JSON.stringify(result)}\n`);
  } else {
    if (["init", "check", "check-local", "refresh-context", "checkpoint"].includes(command)) {
      const result = runFilesystem(command === "check-local" ? "check" : command, { root, handoffPath: HANDOFF_PATH, validateHandoff, replaceGenerated, reviewedDigest });
      if (result) process.stdout.write(`${JSON.stringify(result)}\n`);
    } else throw new Error(`${command} is unavailable in filesystem mode. Use init, check, refresh-context, or checkpoint.`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
