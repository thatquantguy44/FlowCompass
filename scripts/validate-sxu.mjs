// Use the same repository-local Python environment as the service.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = path.join(root, ".data", "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) throw new Error("Run `npm run setup:sxu` first.");
const args = process.argv.slice(2);
const test = args[0] === "--tests";
const result = spawnSync(python, test ? ["-m", "pytest", "validation/tests", "-q", ...args.slice(1)] : ["scripts/validate-sxu.py", ...args], { cwd: root, stdio: "inherit", shell: false });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
