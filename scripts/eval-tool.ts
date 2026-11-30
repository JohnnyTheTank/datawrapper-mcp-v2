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
 * Log: <run-dir>/calls.jsonl (tool, args, isError, result size) · state: <run-dir>/charts.json
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { loadConfig } from "../src/config.js";
import { applyMergePatch } from "../src/metadata/merge.js";
import { createServer } from "../src/server.js";

const [runDir, cmd, tool, argText] = process.argv.slice(2);
if (!runDir || !cmd) {
  console.error("usage: eval-tool.ts <run-dir> list | describe <tool> | call <tool> <args>");
  process.exit(1);
}
mkdirSync(runDir, { recursive: true });
const stateFile = `${runDir}/charts.json`;
type Chart = {
  id: string;
  type: string;
  title: string;
  metadata: Record<string, unknown>;
  data?: string;
} & Record<string, unknown>;
const charts: Record<string, Chart> = existsSync(stateFile)
  ? JSON.parse(readFileSync(stateFile, "utf8"))
  : {};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A minimal Datawrapper API: charts with metadata and data; everything else answers empty. */
const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = init?.method ?? "GET";
  const path = url.pathname.replace(/^\/v3/, "");
  const body = typeof init?.body === "string" ? init.body : "";
  const m = path.match(/^\/charts\/([A-Za-z0-9]{5})(\/data)?$/);
  if (method === "POST" && path === "/charts") {
    const id = `ev${String(Object.keys(charts).length + 1).padStart(3, "0")}`;
    const b = JSON.parse(body || "{}");
    charts[id] = {
      ...b,
      id,
      type: b.type,
      title: b.title ?? "",
      metadata: b.metadata ?? {},
      publicVersion: 0,
    };
    return json(charts[id]);
  }
  if (m && charts[m[1]!]) {
    const c = charts[m[1]!]!;
    if (m[2]) {
      if (method === "PUT") {
        c.data = body;
        return new Response(null, { status: 204 });
      }
      return new Response(c.data ?? "", { status: 200 });
    }
    if (method === "PATCH") Object.assign(c, applyMergePatch(c, JSON.parse(body || "{}")));
    return json(c);
  }
  if (m) return json({ message: "Not Found" }, 404);
  if (path === "/me") return json({ id: 1, name: "Eval", email: "eval@example.com", teams: [] });
  return json(path.endsWith("s") ? { list: [], total: 0 } : {});
}) as typeof fetch;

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
writeFileSync(stateFile, JSON.stringify(charts, null, 1));
await client.close();
await handler.close();
