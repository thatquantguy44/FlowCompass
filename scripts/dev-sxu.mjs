// Run the standalone SXU service and workbench with one ephemeral local credential.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const localPython = [
  path.join(root, ".data", "venv", "bin", "python"),
  path.join(root, ".data", "venv", "Scripts", "python.exe"),
].find(existsSync);
const loaded = loadEnv("development", root, "");
const configured = { ...loaded, ...process.env };
const servicePort = Number(configured.SXU_PORT ?? 8015);
const webPort = Number(configured.SXU_WEB_PORT ?? 5173);
if (![servicePort, webPort].every(port => Number.isInteger(port) && port > 0 && port < 65536) || servicePort === webPort) {
  throw new Error("SXU_PORT and SXU_WEB_PORT must be distinct valid ports.");
}
for (const port of [servicePort, webPort]) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", () => reject(new Error(`Port ${port} is unavailable.`)));
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}
const env = {
  ...process.env,
  SOURCES_USES_API_TOKEN: configured.SOURCES_USES_API_TOKEN || randomBytes(32).toString("hex"),
  SOURCES_USES_API_URL: `http://127.0.0.1:${servicePort}`,
  SXU_MODEL_BINDING: "local-sxu-lp-v1",
  SXU_V2_MODEL_BINDING: "local-sxu-lp-v2",
  SXU_ENV: "local",
  PYTHONPATH: [
    path.join(root, "services/sources_uses_api/src"),
    path.join(root, "services/optimization_core/src"),
    process.env.PYTHONPATH,
  ].filter(Boolean).join(path.delimiter),
};
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  setTimeout(() => {
    for (const child of children) if (child.exitCode === null) child.kill("SIGKILL");
    process.exit(code);
  }, 1500).unref();
}
function start(command, args) {
  const child = spawn(command, args, { cwd: root, env, stdio: "inherit" });
  children.push(child);
  child.on("error", error => {
    console.error(`Unable to start ${command}: ${error.message}`);
    stop(1);
  });
  child.on("exit", code => { if (!stopping) stop(code || 0); });
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
const python = configured.SXU_PYTHON || localPython || (process.platform === "win32" ? "py" : "python3");
start(python, [
  ...(python === "py" ? ["-3"] : []),
  "-m", "uvicorn", "sources_uses_api.app:app",
  "--host", "127.0.0.1", "--port", String(servicePort),
]);
start(process.execPath, [
  path.join(root, "node_modules/vite/bin/vite.js"),
  "--host", "127.0.0.1", "--port", String(webPort), "--strictPort",
]);
console.log(`FlowCompass local workspace: http://127.0.0.1:${webPort}/sources-uses#workspace`);
