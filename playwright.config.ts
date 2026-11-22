import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const root = path.dirname(fileURLToPath(import.meta.url));
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? process.env.SXU_E2E_CHROMIUM_PATH;

function configuredPort(name: string): number | undefined {
  const value = process.env[name];
  if (value === undefined || value === "") return undefined;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a TCP port from 1 to 65535.`);
  }
  return port;
}

function freeLocalPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not reserve a local test port."));
        return;
      }
      server.close(() => resolve(address.port));
    });
  });
}

const webPort = configuredPort("SXU_E2E_WEB_PORT") ?? await freeLocalPort();
let servicePort = configuredPort("SXU_E2E_SERVICE_PORT") ?? await freeLocalPort();
while (servicePort === webPort) {
  if (process.env.SXU_E2E_SERVICE_PORT) {
    throw new Error("SXU_E2E_WEB_PORT and SXU_E2E_SERVICE_PORT must differ.");
  }
  servicePort = await freeLocalPort();
}

// Workers inherit these values, so health checks target the same local service.
process.env.SXU_E2E_WEB_PORT = String(webPort);
process.env.SXU_E2E_SERVICE_PORT = String(servicePort);
const baseURL = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: path.join(root, ".data/playwright-report") }],
  ],
  outputDir: path.join(root, ".data/playwright-results"),
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: chromiumPath
      ? { executablePath: chromiumPath }
      : undefined,
  },
  webServer: {
    command: "node scripts/dev-sxu.mjs",
    cwd: root,
    url: `${baseURL}/sources-uses`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { SXU_WEB_PORT: String(webPort), SXU_PORT: String(servicePort) },
  },
});
