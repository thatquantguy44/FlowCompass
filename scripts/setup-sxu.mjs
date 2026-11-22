// Create the repository-local Python environment from any checkout location.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const venv = path.join(root, ".data", "venv");
const python = path.join(venv, process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

function run(command, args, quiet = false) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: quiet ? "ignore" : "inherit",
    shell: false,
  });
  if (result.error) {
    if (quiet) return false;
    throw result.error;
  }
  if (result.status !== 0) {
    if (quiet) return false;
    throw new Error(`${command} exited with status ${result.status}`);
  }
  return true;
}

if (!existsSync(python)) {
  const candidates = process.env.SXU_BOOTSTRAP_PYTHON
    ? [[process.env.SXU_BOOTSTRAP_PYTHON, []]]
    : process.platform === "win32"
      ? [["py", ["-3.12"]], ["py", ["-3"]], ["python", []]]
      : [["python3", []], ["python3.12", []], ["python", []]];
  const supported = ["-c", "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)"];
  const selected = candidates.find(([command, args]) => run(command, [...args, ...supported], true));
  if (!selected) throw new Error("Python was not found. Install Python 3.12+ or set SXU_BOOTSTRAP_PYTHON.");
  run(selected[0], [...selected[1], "-m", "venv", venv]);
}

if (!run(python, ["-c", "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)"], true)) {
  throw new Error("The repository-local Python environment requires Python 3.12+. Remove .data/venv and run setup:sxu again with a supported Python.");
}

run(python, [
  "-m", "pip", "install",
  "-e", "./services/optimization_core",
  "-e", "./services/sources_uses_api",
  "pytest", "httpx",
]);
console.log(`SXU Python environment ready: ${path.relative(root, python)}`);
