/**
 * Eval runner: lets `claude -p` solve the eval tasks with this server's tools against the fake
 * Datawrapper API (scripts/eval/server.ts), once per task × variant × model × repetition, and
 * scores the results (scripts/eval/score.ts). No Datawrapper token, no API quota; the runs use
 * the Claude account the `claude` CLI is signed in to.
 *
 *   npx tsx scripts/eval/run.ts [options]
 *
 *   --suite <name|file>   tasks (default), skills, all, or a task file; comma-separated
 *   --tasks <ids>         only these tasks: comma-separated ids, `*` as wildcard ("update-*")
 *   --variants <names>    variants from evals/variants.json (default: its `default` list)
 *   --models <names>      models for `claude --model`, comma-separated (default: haiku)
 *   --reps <n>            repetitions per task, variant and model (default: 3)
 *   --concurrency <n>     runs at the same time (default: 2)
 *   --out <dir>           results directory (default: evals/results/<timestamp>)
 *   --timeout <seconds>   per run (default: 600)
 *   --max-budget-usd <n>  passed to claude for every run
 *   --dry-run             print the plan and one command, run nothing
 *   --force               run again what the results directory already has
 *
 * Every run gets its own directory <out>/<variant>/<model>/<task>/r<n> with
 *   meta.json     task (with seed and checks), variant, model, repetition, exit code, duration
 *   claude.json   output of `claude -p --output-format json` (answer, turns, token usage, cost)
 *   calls.jsonl   tool calls · charts.json, state.json: the fake API after the run
 *   mcp.json      the generated MCP configuration · seed.json · stderr.log
 * An interrupted matrix continues where it stopped when started again with the same --out.
 *
 * How claude is started (see CLAUDE_ARGS): only the eval server is connected
 * (--strict-mcp-config), only its tools are allowed, there are no built-in tools, no settings,
 * skills or session files. The working directory is a new empty folder outside the repository,
 * and CLAUDE_CODE_DISABLE_CLAUDE_MDS and CLAUDE_CODE_DISABLE_AUTO_MEMORY are set, so neither this
 * project's CLAUDE.md nor the user's memory reaches the agent (inside the repository both did:
 * the agent answered in the language the memory asks for).
 *
 * Tool search. By default Claude Code defers MCP tools: the model sees tool names only and loads
 * schemas through the built-in ToolSearch tool. A variant with `"toolSearch": false` runs with
 * ENABLE_TOOL_SEARCH=false and without the ToolSearch tool, so every tool schema is in the
 * context from the first request; `"toolSearch": true` runs with ENABLE_TOOL_SEARCH=true and
 * ToolSearch as the only built-in tool. Input tokens of the first request, measured with Claude
 * Code 2.1.332, Haiku 5.5 and this server (28 tools, 155,056 chars in tools/list):
 *   ENABLE_TOOL_SEARCH=false, no ToolSearch tool    68,169   (what `toolSearch: false` uses)
 *   ENABLE_TOOL_SEARCH=false, ToolSearch available  68,169   (the variable alone is enough)
 *   ENABLE_TOOL_SEARCH=true,  no ToolSearch tool    68,169   (without the tool nothing is deferred)
 *   ENABLE_TOOL_SEARCH=true,  ToolSearch available   6,301   (what `toolSearch: true` uses)
 * ToolSearch calls are not in calls.jsonl (the tool runs inside Claude Code), but each one is a turn.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { findRuns, type RunMeta, report, scoreRun, tokens } from "./score.js";
import { loadTasks, SUITES, type Task } from "./tasks.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
/** A path as short as it can be shown: relative below the current directory, else absolute. */
const shown = (path: string) => {
  const rel = relative(process.cwd(), path) || ".";
  return rel.startsWith("..") ? path : rel;
};
const SERVER = join(ROOT, "scripts/eval/server.ts");
const TSX = join(ROOT, "node_modules/.bin/tsx");
/** Name of the MCP server in the generated configuration; tools are `mcp__datawrapper__<tool>`. */
const SERVER_NAME = "datawrapper";

/** Tells the agent it runs unattended (`claude -p` has nobody to answer questions). */
const SYSTEM_NOTE =
  "You are running unattended: the user's message is the whole request and nobody can answer questions. Do the task with the Datawrapper tools, then report briefly what you did.";

export interface Variant {
  description?: string;
  /** Environment of the eval MCP server (DW_TOOL_SCHEMA, DW_MCP_INSTRUCTIONS, EVAL_SKILLS, …). */
  env?: Record<string, string>;
  /** false: all tool schemas in context from the start; true: tools deferred behind ToolSearch. */
  toolSearch?: boolean;
}

interface Options {
  suites: string[];
  tasks?: string[];
  variants?: string[];
  models: string[];
  reps: number;
  concurrency: number;
  out: string;
  timeoutMs: number;
  maxBudgetUsd?: string;
  dryRun: boolean;
  force: boolean;
}

function parseArgs(argv: string[]): Options {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) throw new Error(`unexpected argument "${a}"`);
    const [name, inline] = a.slice(2).split("=", 2) as [string, string | undefined];
    if (name === "dry-run" || name === "force" || name === "help") flags.set(name, "true");
    else flags.set(name, inline ?? argv[++i] ?? "");
  }
  if (flags.has("help")) {
    console.log(
      readFileSync(fileURLToPath(import.meta.url), "utf8")
        .split("*/")[0]!
        .replace(/^\/\*\*\n?| \* ?/gm, ""),
    );
    process.exit(0);
  }
  const KNOWN = [
    "suite",
    "tasks",
    "variants",
    "models",
    "reps",
    "concurrency",
    "out",
    "timeout",
    "max-budget-usd",
    "dry-run",
    "force",
  ];
  for (const name of flags.keys()) if (!KNOWN.includes(name)) throw new Error(`unknown option --${name}`);
  const list = (name: string) =>
    flags
      .get(name)
      ?.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const count = (name: string, fallback: number) => {
    const n = Number(flags.get(name) ?? fallback);
    if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a positive whole number`);
    return n;
  };
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return {
    suites: list("suite") ?? ["tasks"],
    tasks: list("tasks"),
    variants: list("variants"),
    models: list("models") ?? ["haiku"],
    reps: count("reps", 3),
    concurrency: count("concurrency", 2),
    out: resolve(flags.get("out") ?? join(ROOT, "evals/results", stamp)),
    timeoutMs: count("timeout", 600) * 1000,
    maxBudgetUsd: flags.get("max-budget-usd"),
    dryRun: flags.has("dry-run"),
    force: flags.has("force"),
  };
}

function loadVariants(names: string[] | undefined): [string, Variant][] {
  const file = JSON.parse(readFileSync(join(ROOT, "evals/variants.json"), "utf8")) as {
    default: string[];
    variants: Record<string, Variant>;
  };
  return (names ?? file.default).map((name) => {
    const v = file.variants[name];
    if (!v)
      throw new Error(
        `unknown variant "${name}" (evals/variants.json has: ${Object.keys(file.variants).join(", ")})`,
      );
    return [name, v];
  });
}

function selectTasks(all: Task[], filters: string[] | undefined): Task[] {
  if (!filters) return all;
  const patterns = filters.map(
    (f) => new RegExp(`^${f.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`),
  );
  const picked = all.filter((t) => patterns.some((p) => p.test(t.id)));
  const unmatched = filters.filter((_, i) => !all.some((t) => patterns[i]!.test(t.id)));
  if (unmatched.length)
    throw new Error(`no task matches ${unmatched.join(", ")} (tasks: ${all.map((t) => t.id).join(", ")})`);
  return picked;
}

/**
 * Environment for `claude` and, through it, the eval server: the caller's, without a Datawrapper
 * token and without the variables that mark a process as part of another Claude Code session
 * (the runner may be started from inside one).
 */
function childEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const DROP = [
    "DATAWRAPPER_API_KEY",
    "DATAWRAPPER_ACCESS_TOKEN",
    "DATAWRAPPER_API_URL",
    "CLAUDECODE",
    "CLAUDE_CODE_ENTRYPOINT",
    "CLAUDE_CODE_SIMPLE",
    "CLAUDE_CODE_SESSION_ID",
    "CLAUDE_CODE_CHILD_SESSION",
    "CLAUDE_CODE_HOST_SESSION_ID",
    "CLAUDE_CODE_MESSAGING_SOCKET",
    "CLAUDE_CODE_MESSAGING_TOKEN",
    "CLAUDE_CODE_CHILD_NOTES_DIR",
    "CLAUDE_AGENT_SDK_VERSION",
    "CLAUDE_AGENT_SDK_MCP_NO_PREFIX",
  ];
  const env = { ...process.env, ...extra };
  for (const name of DROP) delete env[name];
  return env;
}

const serverEnv = (variant: Variant, runDir: string, seedFile?: string): Record<string, string> => ({
  ...variant.env,
  EVAL_RUN_DIR: runDir,
  ...(seedFile ? { EVAL_SEED: seedFile } : {}),
});

/** Arguments of one `claude -p` run. */
function claudeArgs(
  prompt: string,
  model: string,
  variant: Variant,
  mcpConfig: string,
  opts: Options,
): string[] {
  return [
    "-p",
    prompt,
    "--model",
    model,
    "--output-format",
    "json",
    // Only the eval server, whatever the user or project has configured.
    "--strict-mcp-config",
    "--mcp-config",
    mcpConfig,
    // No built-in tools (no shell, files or web); ToolSearch only where the variant defers tools.
    "--tools",
    variant.toolSearch ? "ToolSearch" : "",
    // Every tool of the eval server runs without a permission prompt; anything else is denied.
    "--allowedTools",
    `mcp__${SERVER_NAME}`,
    "--permission-mode",
    "dontAsk",
    // No user, project or local settings (hooks, permissions, env), no skills, no session files.
    "--setting-sources",
    "",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--append-system-prompt",
    SYSTEM_NOTE,
    ...(opts.maxBudgetUsd ? ["--max-budget-usd", opts.maxBudgetUsd] : []),
  ];
}

/** Tool count and size of `tools/list` for a variant, read from the eval server itself. */
async function toolList(variant: Variant, scratch: string): Promise<{ tools: number; chars: number }> {
  mkdirSync(scratch, { recursive: true });
  const client = new Client(
    { name: "eval-runner", version: "1.0.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  await client.connect(
    new StdioClientTransport({
      command: TSX,
      args: [SERVER],
      env: childEnv(serverEnv(variant, scratch)) as Record<string, string>,
      stderr: "ignore",
    }),
  );
  try {
    const { tools } = await client.listTools();
    return { tools: tools.length, chars: JSON.stringify(tools).length };
  } finally {
    await client.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}

interface Job {
  task: Task;
  variantName: string;
  variant: Variant;
  model: string;
  rep: number;
  dir: string;
  toolList?: { tools: number; chars: number };
}

function runJob(job: Job, opts: Options): Promise<RunMeta> {
  rmSync(job.dir, { recursive: true, force: true });
  mkdirSync(job.dir, { recursive: true });
  // Outside the repository: claude reads CLAUDE.md files and project memory from the folders above.
  const work = mkdtempSync(join(tmpdir(), "dw-eval-"));
  const seedFile = job.task.seed ? join(job.dir, "seed.json") : undefined;
  if (seedFile) writeFileSync(seedFile, JSON.stringify(job.task.seed, null, 1));
  const mcpConfig = join(job.dir, "mcp.json");
  writeFileSync(
    mcpConfig,
    JSON.stringify(
      {
        mcpServers: {
          [SERVER_NAME]: { command: TSX, args: [SERVER], env: serverEnv(job.variant, job.dir, seedFile) },
        },
      },
      null,
      1,
    ),
  );
  const meta: RunMeta & Record<string, unknown> = {
    task: job.task,
    variant: job.variantName,
    model: job.model,
    rep: job.rep,
    toolSearch: !!job.variant.toolSearch,
    serverEnv: job.variant.env ?? {},
    toolList: job.toolList,
  };
  const started = Date.now();
  return new Promise((done) => {
    const child = spawn("claude", claudeArgs(job.task.prompt, job.model, job.variant, mcpConfig, opts), {
      cwd: work,
      env: childEnv({
        ENABLE_TOOL_SEARCH: job.variant.toolSearch ? "true" : "false",
        CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
        CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
      }),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => (stdout += d));
    child.stderr.on("data", (d: Buffer) => (stderr += d));
    const timer = setTimeout(() => {
      meta.timedOut = true;
      child.kill("SIGTERM");
    }, opts.timeoutMs);
    const finish = (exitCode: number | null, error?: string) => {
      clearTimeout(timer);
      rmSync(work, { recursive: true, force: true });
      if (stdout.trim()) writeFileSync(join(job.dir, "claude.json"), stdout);
      if (stderr || error) writeFileSync(join(job.dir, "stderr.log"), `${stderr}${error ?? ""}`);
      Object.assign(meta, { exitCode, durationMs: Date.now() - started });
      // meta.json is written last: a directory with it is a finished run.
      writeFileSync(join(job.dir, "meta.json"), JSON.stringify(meta, null, 1));
      done(meta);
    };
    child.on("error", (e) => finish(null, `could not start claude: ${e.message}`));
    child.on("close", (code) => finish(code));
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const files = opts.suites.flatMap((s) => SUITES[s]?.map((f) => join(ROOT, f)) ?? [resolve(s)]);
  const tasks = selectTasks(loadTasks(files), opts.tasks);
  const variants = loadVariants(opts.variants);

  const jobs: Job[] = [];
  for (let rep = 1; rep <= opts.reps; rep++)
    for (const task of tasks)
      for (const [variantName, variant] of variants)
        for (const model of opts.models)
          jobs.push({
            task,
            variantName,
            variant,
            model,
            rep,
            dir: join(opts.out, variantName, model.replace(/[^\w.-]/g, "_"), task.id, `r${rep}`),
          });
  const todo = opts.force ? jobs : jobs.filter((j) => !existsSync(join(j.dir, "meta.json")));
  console.log(
    `${tasks.length} tasks × ${variants.length} variants (${variants.map(([n]) => n).join(", ")}) × ${opts.models.length} models (${opts.models.join(", ")}) × ${opts.reps} repetitions = ${jobs.length} runs` +
      (todo.length < jobs.length ? `, ${jobs.length - todo.length} already done` : ""),
  );
  console.log(`Results: ${shown(opts.out)}`);
  if (opts.dryRun) {
    const j = jobs[0];
    if (j)
      console.log(
        `\nENABLE_TOOL_SEARCH=${j.variant.toolSearch ? "true" : "false"} claude ${claudeArgs(
          j.task.prompt,
          j.model,
          j.variant,
          join(j.dir, "mcp.json"),
          opts,
        )
          .map((a) => (/^[\w./:=-]+$/.test(a) ? a : JSON.stringify(a)))
          .join(" ")}`,
      );
    return;
  }

  mkdirSync(opts.out, { recursive: true });
  const lists = new Map<string, { tools: number; chars: number }>();
  for (const [name, variant] of variants) {
    const list = await toolList(variant, join(opts.out, `.tools-${name}`));
    lists.set(name, list);
    console.log(
      `Variant ${name}: tools/list has ${list.tools} tools, ${list.chars.toLocaleString("en-US")} chars`,
    );
  }
  writeFileSync(
    join(opts.out, "run.json"),
    JSON.stringify(
      {
        started: new Date().toISOString(),
        claude: execFileSync("claude", ["--version"], { encoding: "utf8" }).trim(),
        options: opts,
        variants: Object.fromEntries(variants),
        toolLists: Object.fromEntries(lists),
      },
      null,
      1,
    ),
  );

  let next = 0;
  let finished = 0;
  const worker = async () => {
    while (next < todo.length) {
      const job = todo[next++]!;
      job.toolList = lists.get(job.variantName);
      const meta = await runJob(job, opts);
      const score = scoreRun(job.dir);
      console.log(
        `[${++finished}/${todo.length}] ${job.variantName} · ${job.model} · ${job.task.id} r${job.rep}: ${score.passed}/${score.total} checks, ${score.toolCalls} tool calls, ${score.inputTokens.toLocaleString("en-US")} input tokens, ${Math.round((meta.durationMs ?? 0) / 1000)} s${score.agentError ? ` — ${score.agentError}` : ""}`,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency, todo.length) }, worker));

  const dirs = findRuns(opts.out);
  const scores = dirs.map(scoreRun);
  console.log(`\n${report(scores)}`);
  const used = dirs
    .map((d) => {
      try {
        return JSON.parse(readFileSync(join(d, "claude.json"), "utf8")) as Parameters<typeof tokens>[0] & {
          total_cost_usd?: number;
        };
      } catch {
        return undefined;
      }
    })
    .reduce(
      (sum, res) => {
        const t = tokens(res);
        return {
          input: sum.input + t.input,
          output: sum.output + t.output,
          cost: sum.cost + (res?.total_cost_usd ?? 0),
        };
      },
      { input: 0, output: 0, cost: 0 },
    );
  console.log(
    `Token use of all ${dirs.length} runs in ${shown(opts.out)}: ${used.input.toLocaleString("en-US")} input (incl. cache reads and writes), ${used.output.toLocaleString("en-US")} output, $${used.cost.toFixed(2)} at list prices.`,
  );
  console.log(`Details: npx tsx scripts/eval/score.ts ${shown(opts.out)} --detail`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
