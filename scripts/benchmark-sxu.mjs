// Use the same repository-local Python interpreter as the service tests.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = path.join(root, ".data", "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) throw new Error("Run npm run setup:sxu first.");
const result = spawnSync(python, ["scripts/benchmark-sxu.py", ...process.argv.slice(2)], { cwd: root, stdio: "inherit", shell: false });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
