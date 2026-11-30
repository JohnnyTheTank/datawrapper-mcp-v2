/**
 * Offline tool runner for agent evals: lets an agent with only a shell use this server's tools
 * against a fake Datawrapper API (no token, no quota). Every call is logged, chart state lives in
 * the run directory, so separate invocations share it.
 *
 * Usage:  npx tsx scripts/eval-tool.ts <run-dir> list                 server instructions + tools
 *         npx tsx scripts/eval-tool.ts <run-dir> describe <tool>      description + input schema
 *         npx tsx scripts/eval-tool.ts <run-dir> call <tool> <args.json | '{"json": …}'>
 *
 * EVAL_SKILLS=<dir> serves another skills folder (to compare two versions of the skills).
 * EVAL_SEED=<file> puts charts and folders into a new run directory (see scripts/eval/fake-api.ts).
 * Log: <run-dir>/calls.jsonl (tool, args, isError, result size) · state: <run-dir>/charts.json
 *
 * Agents with an MCP client use scripts/eval/server.ts instead; scripts/eval/run.ts runs and
 * scores whole task sets.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { loadConfig } from "../src/config.js";
import { createServer } from "../src/server.js";
import { createFakeApi, loadState, type Seed, saveState, seedState } from "./eval/fake-api.js";

const [runDir, cmd, tool, argText] = process.argv.slice(2);
if (!runDir || !cmd) {
  console.error("usage: eval-tool.ts <run-dir> list | describe <tool> | call <tool> <args>");
  process.exit(1);
}
mkdirSync(runDir, { recursive: true });
const state = loadState(runDir);
if (process.env.EVAL_SEED && !existsSync(`${runDir}/state.json`))
  seedState(state, JSON.parse(readFileSync(process.env.EVAL_SEED, "utf8")) as Seed);
const fakeFetch = createFakeApi(state);

const config = {
  ...loadConfig({ ...process.env, DW_PREVIEW: "never" }),
  token: "eval-token",
  ...(process.env.EVAL_SKILLS ? { skillsDir: resolve(process.env.EVAL_SKILLS) } : {}),
};
const handler = createMcpHandler((ctx) =>
  createServer({ config, tokenFor: () => "eval-token", fetch: fakeFetch }, ctx),
);
const client = new Client({ name: "eval", version: "1.0.0" }, { versionNegotiation: { mode: "auto" } });
await client.connect(
  new StreamableHTTPClientTransport(new URL("http://eval.local/mcp"), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  }),
);

const log = (entry: Record<string, unknown>) =>
  appendFileSync(`${runDir}/calls.jsonl`, `${JSON.stringify({ t: new Date().toISOString(), ...entry })}\n`);

if (cmd === "list") {
  const { tools } = await client.listTools();
  console.log(`# Server instructions\n\n${client.getInstructions() ?? ""}\n\n# Tools\n`);
  for (const t of tools) console.log(`- ${t.name}: ${t.description}`);
  log({ cmd: "list" });
} else if (cmd === "describe" && tool) {
  const { tools } = await client.listTools();
  const t = tools.find((x) => x.name === tool);
  console.log(
    t ? JSON.stringify({ description: t.description, inputSchema: t.inputSchema }) : `Unknown tool ${tool}`,
  );
  log({ cmd: "describe", tool });
} else if (cmd === "call" && tool) {
  const raw = argText && existsSync(argText) ? readFileSync(argText, "utf8") : (argText ?? "{}");
  let args: Record<string, unknown>;
  try {
    args = JSON.parse(raw);
  } catch (e) {
    console.error(`args are not valid JSON: ${(e as Error).message}`);
    process.exit(1);
  }
  const res = await client.callTool({ name: tool, arguments: args });
  const text = (res.content as { type: string; text?: string }[])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  log({ cmd: "call", tool, args, isError: !!res.isError, chars: text.length });
  console.log(text);
} else {
  console.error("usage: eval-tool.ts <run-dir> list | describe <tool> | call <tool> <args>");
  process.exitCode = 1;
}
saveState(runDir, state);
await client.close();
await handler.close();
