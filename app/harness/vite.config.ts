import { readFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { defineConfig, type Plugin } from "vite";

const repo = resolve(import.meta.dirname, "../..");

/**
 * Live mode (`?live=<chart_id>`): the harness forwards the viewer's tool calls to the local
 * server (src/ via tsx, over stdio) at POST /__mcp/call. The Datawrapper token from .env stays in
 * this Node process; the browser only sees tool results. The server starts on the first call.
 */
function liveServer(): Plugin {
  let client: Promise<Client> | undefined;
  const connect = async () => {
    const env: Record<string, string> = { ...(process.env as Record<string, string>) };
    try {
      for (const line of readFileSync(resolve(repo, ".env"), "utf8").split("\n")) {
        const m = line.match(/^([A-Z_]+)=(.*)$/);
        if (m && !env[m[1]!]) env[m[1]!] = m[2]!.trim();
      }
    } catch {
      /* no .env: the server reports the missing token in its results */
    }
    const c = new Client({ name: "app-harness", version: "1.0.0" }, { versionNegotiation: { mode: "auto" } });
    await c.connect(
      new StdioClientTransport({
        command: resolve(repo, "node_modules/.bin/tsx"),
        args: [resolve(repo, "src/index.ts")],
        cwd: repo,
        env,
        stderr: "inherit",
      }),
    );
    return c;
  };
  const readBody = (req: IncomingMessage) =>
    new Promise<string>((ok, fail) => {
      let s = "";
      req.on("data", (d) => {
        s += d;
      });
      req.on("end", () => ok(s));
      req.on("error", fail);
    });
  return {
    name: "harness-live-server",
    configureServer(server) {
      server.middlewares.use("/__mcp/call", async (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        // Tool calls run with the token from .env: only the harness page itself may send them.
        const origin = req.headers.origin;
        if (
          (origin && new URL(origin).host !== req.headers.host) ||
          !req.headers["content-type"]?.includes("application/json")
        ) {
          res.statusCode = 403;
          res.end();
          return;
        }
        try {
          const { name, arguments: args } = JSON.parse(await readBody(req));
          client ??= connect();
          const result = await (await client).callTool({ name, arguments: args ?? {} });
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(result));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: (e as Error).message }));
        }
      });
      server.httpServer?.on("close", () => void client?.then((c) => c.close()));
    },
  };
}

export default defineConfig({
  root: resolve(import.meta.dirname),
  plugins: [liveServer()],
  server: { port: 5199, fs: { allow: [repo] } },
});
