// Run service tests using the Python environment created by setup:sxu.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = path.join(root, ".data", "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) throw new Error("Run `npm run setup:sxu` first.");
const argumentsForPython = process.argv[2] === "--parity"
  ? ["scripts/verify-sxu-parity.py", ...process.argv.slice(3)]
  : process.argv[2] === "--dual-parity"
    ? ["scripts/verify-sxu-dual-runtime.py", ...process.argv.slice(3)]
    : ["-m", "pytest", "services/sources_uses_api/tests", "validation/tests", "-q"];
const result = spawnSync(python, argumentsForPython, {
  cwd: root,
  stdio: "inherit",
  shell: false,
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
