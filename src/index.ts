/**
 * datawrapper-mcp — entry point.
 *
 *   datawrapper-mcp            stdio (local; token from DATAWRAPPER_API_KEY)
 *   datawrapper-mcp --http     Streamable HTTP with OAuth 2.1 (remote/multi-user)
 */
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { loadConfig } from "./config.js";
import { createServer } from "./server.js";

async function main() {
  const args = process.argv.slice(2);
  const config = loadConfig();
  if (args.includes("--help") || args.includes("-h")) {
    console.error(`datawrapper-mcp ${config.version}

Usage:
  datawrapper-mcp            Run over stdio (set DATAWRAPPER_API_KEY)
  datawrapper-mcp --http     Run the HTTP server (PORT, HOST, PUBLIC_URL, OAUTH_SECRET)

See https://github.com/JohnnyTheTank/datawrapper-mcp-v2`);
    return;
  }
  if (args.includes("--http")) {
    const { startHttpServer } = await import("./http/app.js");
    await startHttpServer(config);
    return;
  }
  if (!config.token) {
    console.error(
      "[datawrapper-mcp] Warning: DATAWRAPPER_API_KEY is not set — tools will return an auth error until it is.",
    );
  }
  const handle = serveStdio((ctx) => createServer({ config, tokenFor: () => config.token }, ctx));
  const shutdown = () => void handle.close().then(() => process.exit(0));
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  console.error(`[datawrapper-mcp] ${config.version} ready on stdio`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
