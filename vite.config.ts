import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const actions = new Set(["decision-lab", "signed-export", "solve", "solve-v2", "analyze", "analyze-v2", "resilience", "resilience-v2"]);

/** Only SXU route handlers run in this standalone development server. */
function sxuApi(): Plugin {
  return {
    name: "flowcompass-sxu-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
        if (!url.pathname.startsWith("/api/")) return next();
        const action = url.pathname.match(/^\/api\/sources-uses\/([^/]+)\/?$/)?.[1];
        const review = /^\/api\/optimization\/sxu-reviews\/?$/.test(url.pathname);
        const send = (status: number, code: string) => {
          res.statusCode = status;
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.setHeader("cache-control", "no-store");
          res.end(JSON.stringify({ code }));
        };
        if (!review && (!action || !actions.has(action))) return send(404, "ROUTE_UNAVAILABLE");
        if (review ? !["GET", "POST"].includes(req.method ?? "") : req.method !== "POST") {
          return send(405, "METHOD_NOT_ALLOWED");
        }
        void (async () => {
          try {
            const chunks: Buffer[] = [];
            let length = 0;
            for await (const part of req) {
              const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part);
              length += chunk.length;
              if (length > 524288) return send(413, "REQUEST_TOO_LARGE");
              chunks.push(chunk);
            }
            const headers = new Headers();
            for (const [key, value] of Object.entries(req.headers)) {
              if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
            }
            const controller = new AbortController();
            res.on("close", () => { if (!res.writableEnded) controller.abort(); });
            const request = new Request(url, {
              method: req.method,
              headers,
              body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
              signal: controller.signal,
            });
            (request as unknown as Record<symbol, unknown>)[Symbol.for("market-terminal.peer-address")] = req.socket.remoteAddress;
            const path = review
              ? "/src/app/api/optimization/sxu-reviews/route.ts"
              : `/src/app/api/sources-uses/${action}/route.ts`;
            const route = await server.ssrLoadModule(path) as {
              GET?: (request: Request) => Promise<Response>;
              POST?: (request: Request) => Promise<Response>;
            };
            const handler = req.method === "GET" ? route.GET : route.POST;
            if (!handler) return send(405, "METHOD_NOT_ALLOWED");
            const response = await handler(request);
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(Buffer.from(await response.arrayBuffer()));
          } catch (error) {
            server.ssrFixStacktrace(error as Error);
            server.config.logger.error(`[sxu-api] ${(error as Error).message}`);
            if (!res.headersSent) send(503, "SXU_API_UNAVAILABLE");
            else res.end();
          }
        })();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  for (const key of [
    "SOURCES_USES_API_URL", "SOURCES_USES_API_TOKEN",
    "SXU_PRODUCTION_ENABLED", "SXU_TRUSTED_ACCESS_BOUNDARY",
    "SXU_LOCAL_REVIEW_ENABLED", "SXU_LOCAL_REVIEW_LOOPBACK_BOUNDARY",
    "SXU_REVIEW_DB_HOST", "SXU_REVIEW_DB_PORT", "SXU_REVIEW_DB_NAME",
    "SXU_REVIEW_WRITER_USER", "SXU_REVIEW_WRITER_PASSWORD",
  ]) {
    if (process.env[key] === undefined && env[key] !== undefined) process.env[key] = env[key];
  }
  return {
    plugins: [react(), sxuApi()],
    resolve: { alias: { "@": path.resolve(root, "src") } },
    server: { host: "127.0.0.1", port: 5173 },
    build: { outDir: "dist" },
  };
});
