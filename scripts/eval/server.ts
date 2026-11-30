/**
 * Eval MCP server over stdio: the real server (`createServer`) against the fake Datawrapper API.
 * No token, no quota, no network.
 *
 *   EVAL_RUN_DIR=<dir> npx tsx scripts/eval/server.ts
 *
 * Environment
 *   EVAL_RUN_DIR   required; holds the state (charts.json, state.json) and the call log (calls.jsonl)
 *   EVAL_SEED      JSON file with `{ charts, folders }` that exist before the run (applied once)
 *   EVAL_SKILLS    another skills folder (to compare two versions of the skills)
 *   DW_*           passed on to `loadConfig` unchanged (DW_TOOL_SCHEMA, DW_MCP_INSTRUCTIONS, …);
 *                  DW_PREVIEW defaults to "never", DW_EXPORT_DIR to <run-dir>/exports
 *
 * calls.jsonl has one line per tool call: { t, tool, args, isError, chars, ms } — `chars` is the
 * length of the text in the result, `images` the number of images, `rpcError` a protocol error,
 * `inputRequired` a confirmation request to the client.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StdioServerTransport, serveStdio } from "@modelcontextprotocol/server/stdio";
import { loadConfig } from "../../src/config.js";
import { createServer } from "../../src/server.js";
import { createFakeApi, loadState, type Seed, saveState, seedState } from "./fake-api.js";

const runDir = process.env.EVAL_RUN_DIR;
if (!runDir) {
  console.error("EVAL_RUN_DIR is not set (the directory for state and the call log).");
  process.exit(1);
}
mkdirSync(runDir, { recursive: true });

const state = loadState(runDir);
const seedFile = process.env.EVAL_SEED;
if (seedFile && !existsSync(`${runDir}/state.json`)) {
  seedState(state, JSON.parse(readFileSync(seedFile, "utf8")) as Seed);
}
saveState(runDir, state);
const fakeFetch = createFakeApi(state, () => saveState(runDir, state));

// The real token and API URL never reach this process's config: everything goes to the fake API.
const {
  DATAWRAPPER_API_KEY: _k,
  DATAWRAPPER_ACCESS_TOKEN: _t,
  DATAWRAPPER_API_URL: _u,
  ...env
} = process.env;
const config = {
  ...loadConfig({
    ...env,
    DW_PREVIEW: env.DW_PREVIEW ?? "never",
    DW_EXPORT_DIR: env.DW_EXPORT_DIR ?? resolve(runDir, "exports"),
  }),
  token: "eval-token",
  ...(env.EVAL_SKILLS ? { skillsDir: resolve(env.EVAL_SKILLS) } : {}),
};

type Rpc = {
  id?: string | number;
  method?: string;
  params?: { name?: string; arguments?: unknown };
  result?: { content?: { type: string; text?: string }[]; isError?: boolean };
  error?: { code?: number; message?: string };
};

const logFile = `${runDir}/calls.jsonl`;
const log = (entry: Record<string, unknown>) =>
  appendFileSync(logFile, `${JSON.stringify({ t: new Date().toISOString(), ...entry })}\n`);

/**
 * The call log is taken from the wire (requests in, responses out), so it also has the calls the
 * SDK answers itself: arguments that fail the input schema never reach a tool handler.
 */
const pending = new Map<string | number, { tool: string; args: unknown; started: number }>();
function observeRequest(msg: Rpc) {
  if (msg.method === "tools/call" && msg.id !== undefined)
    pending.set(msg.id, {
      tool: msg.params?.name ?? "",
      args: msg.params?.arguments ?? {},
      started: Date.now(),
    });
}
function observeResponse(msg: Rpc) {
  const call = msg.id === undefined ? undefined : pending.get(msg.id);
  if (!call || (!msg.result && !msg.error)) return;
  pending.delete(msg.id!);
  const content = msg.result?.content;
  const images = (content ?? []).filter((c) => c.type === "image").length;
  log({
    tool: call.tool,
    args: call.args,
    isError: !!msg.error || !!msg.result?.isError,
    chars: (content ?? []).reduce((n, c) => n + (c.type === "text" ? (c.text?.length ?? 0) : 0), 0),
    ...(images ? { images } : {}),
    ...(msg.error ? { rpcError: msg.error.message ?? String(msg.error.code) } : {}),
    // A result without content asks the client for input (a confirmation dialog).
    ...(msg.result && !content ? { inputRequired: true } : {}),
    ms: Date.now() - call.started,
  });
}

const transport = new StdioServerTransport();
let onmessage: ((msg: Rpc, ...rest: unknown[]) => void) | undefined;
Object.defineProperty(transport, "onmessage", {
  configurable: true,
  get: () =>
    onmessage &&
    ((msg: Rpc, ...rest: unknown[]) => {
      observeRequest(msg);
      onmessage?.(msg, ...rest);
    }),
  set: (fn: typeof onmessage) => {
    onmessage = fn;
  },
});
const send = transport.send.bind(transport);
transport.send = (msg, ...rest) => {
  observeResponse(msg as Rpc);
  return send(msg, ...rest);
};

const handle = serveStdio(
  (ctx) => createServer({ config, tokenFor: () => "eval-token", fetch: fakeFetch }, ctx),
  {
    transport,
  },
);
const shutdown = () => void handle.close().then(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
console.error(`[eval-server] ready on stdio, run dir ${runDir}`);
