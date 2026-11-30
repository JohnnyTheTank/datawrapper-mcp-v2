/**
 * Scores eval runs: checks every run of a results directory (written by scripts/eval/run.ts)
 * against its task's checks and prints one table per variant.
 *
 *   npx tsx scripts/eval/score.ts <results-dir> [--detail] [--json]
 *
 *   --detail   also one row per task and the checks that failed
 *   --json     print the scores as JSON instead of tables
 *
 * Columns (means are per run, i.e. per task and repetition)
 *   checks passed   passed checks / all checks, over all runs (budget limits count as checks)
 *   fully passed    runs in which every check passed
 *   tool calls      calls of this server's tools · error calls: those with isError or a protocol error
 *   input tokens    everything the model read over all turns: fresh, cache-written and cache-read
 *                   tokens (tool schemas are part of every turn's input)
 *   result chars    text length of all tool results
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CallEntry,
  type ChartView,
  type CheckResult,
  chartView,
  type Outcome,
  runCheck,
} from "./checks.js";
import { emptyState, loadState, seedState } from "./fake-api.js";
import { budgetChecks, type Task } from "./tasks.js";

/** `meta.json` of one run, written by the runner. */
export interface RunMeta {
  task: Task;
  variant: string;
  model: string;
  rep: number;
  exitCode?: number | null;
  timedOut?: boolean;
  durationMs?: number;
}

/** The parts of `claude -p --output-format json` the scorer reads. */
interface ClaudeResult {
  result?: string;
  is_error?: boolean;
  subtype?: string;
  num_turns?: number;
  total_cost_usd?: number;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
  modelUsage?: Record<
    string,
    {
      inputTokens?: number;
      outputTokens?: number;
      cacheReadInputTokens?: number;
      cacheCreationInputTokens?: number;
    }
  >;
}

export interface RunScore {
  dir: string;
  variant: string;
  model: string;
  task: string;
  rep: number;
  checks: CheckResult[];
  passed: number;
  total: number;
  allPassed: boolean;
  toolCalls: number;
  errorCalls: number;
  resultChars: number;
  inputTokens: number;
  outputTokens: number;
  turns: number;
  costUsd: number;
  /** Set when the agent run itself failed (no output, error result, timeout). */
  agentError?: string;
}

const readJson = <T>(file: string): T | undefined => {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return undefined;
  }
};

/** Every directory below `root` that holds a run (`meta.json`), sorted. */
export function findRuns(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (existsSync(join(dir, "meta.json"))) return void out.push(dir);
    for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) walk(join(dir, e.name));
  };
  if (existsSync(root)) walk(root);
  return out.sort();
}

export function readCalls(dir: string): CallEntry[] {
  const file = join(dir, "calls.jsonl");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as CallEntry)
    .filter((c) => typeof c.tool === "string");
}

/** Token totals of a run; `modelUsage` covers every model and turn, `usage` is the fallback. */
export function tokens(res: ClaudeResult | undefined): { input: number; output: number } {
  const models = Object.values(res?.modelUsage ?? {});
  if (models.length)
    return {
      input: models.reduce(
        (n, m) =>
          n + (m.inputTokens ?? 0) + (m.cacheReadInputTokens ?? 0) + (m.cacheCreationInputTokens ?? 0),
        0,
      ),
      output: models.reduce((n, m) => n + (m.outputTokens ?? 0), 0),
    };
  const u = res?.usage ?? {};
  return {
    input: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    output: u.output_tokens ?? 0,
  };
}

/** What the checks look at, from the files of one run directory. */
export function outcomeOf(dir: string, task: Task, answer: string): Outcome {
  const state = loadState(dir);
  const seeded = seedState(emptyState(), task.seed);
  const views = Object.values(state.charts).map(chartView);
  const charts = views.filter((c) => !c.deleted);
  const created = charts
    .filter((c) => !Object.hasOwn(seeded.charts, c.id))
    .sort(
      (a, b) =>
        String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) || a.id.localeCompare(b.id),
    );
  const seed: Record<string, ChartView> = {};
  for (const c of Object.values(seeded.charts)) seed[c.id] = chartView(c);
  // A task with seeded charts is about the first of them (a copy the agent made instead does not
  // count); a task without is about the chart the agent created last.
  const wanted = task.target ?? task.seed?.charts?.[0]?.id;
  const chart = wanted ? charts.find((c) => c.id === wanted) : created.at(-1);
  return {
    chart,
    charts,
    created,
    seed,
    calls: readCalls(dir),
    answer,
    folders: state.folders,
    quota: state.quota,
  };
}

export function scoreRun(dir: string): RunScore {
  const meta = readJson<RunMeta>(join(dir, "meta.json"));
  if (!meta) throw new Error(`${dir}: no readable meta.json`);
  const res = readJson<ClaudeResult>(join(dir, "claude.json"));
  const outcome = outcomeOf(dir, meta.task, res?.result ?? "");
  const { input, output } = tokens(res);
  const agentError = meta.timedOut
    ? "timed out"
    : !res
      ? `no output from claude (exit code ${meta.exitCode ?? "unknown"})`
      : res.is_error
        ? `claude reported ${res.subtype ?? "an error"}`
        : undefined;
  // A run that did not finish passes nothing: "the chart is unchanged" would hold for a crash too.
  const checks = [...meta.task.checks, ...budgetChecks(meta.task.budget)].map((c) =>
    agentError ? { label: c.label, pass: false, detail: `not checked: ${agentError}` } : runCheck(c, outcome),
  );
  const passed = checks.filter((c) => c.pass).length;
  return {
    dir,
    variant: meta.variant,
    model: meta.model,
    task: meta.task.id,
    rep: meta.rep,
    checks,
    passed,
    total: checks.length,
    allPassed: passed === checks.length,
    toolCalls: outcome.calls.length,
    errorCalls: outcome.calls.filter((c) => c.isError).length,
    resultChars: outcome.calls.reduce((n, c) => n + (c.chars ?? 0), 0),
    inputTokens: input,
    outputTokens: output,
    turns: res?.num_turns ?? 0,
    costUsd: res?.total_cost_usd ?? 0,
    ...(agentError ? { agentError } : {}),
  };
}

export interface Summary {
  variant: string;
  model: string;
  /** Set on the per-task rows of `--detail`. */
  task?: string;
  runs: number;
  checksPassed: number;
  checksTotal: number;
  fullyPassed: number;
  toolCalls: number;
  errorCalls: number;
  inputTokens: number;
  outputTokens: number;
  resultChars: number;
  turns: number;
  agentErrors: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function summarizeGroup(scores: RunScore[]): Omit<Summary, "variant" | "model"> {
  return {
    runs: scores.length,
    checksPassed: scores.reduce((n, s) => n + s.passed, 0),
    checksTotal: scores.reduce((n, s) => n + s.total, 0),
    fullyPassed: scores.filter((s) => s.allPassed).length,
    toolCalls: mean(scores.map((s) => s.toolCalls)),
    errorCalls: mean(scores.map((s) => s.errorCalls)),
    inputTokens: mean(scores.map((s) => s.inputTokens)),
    outputTokens: mean(scores.map((s) => s.outputTokens)),
    resultChars: mean(scores.map((s) => s.resultChars)),
    turns: mean(scores.map((s) => s.turns)),
    agentErrors: scores.filter((s) => s.agentError).length,
  };
}

/** One summary per variant and model (in order of first appearance); `byTask` adds one per task. */
export function summarize(scores: RunScore[], byTask = false): Summary[] {
  const groups = new Map<string, RunScore[]>();
  for (const s of scores) {
    const key = JSON.stringify(byTask ? [s.variant, s.model, s.task] : [s.variant, s.model]);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()].map((g) => ({
    variant: g[0]!.variant,
    model: g[0]!.model,
    ...(byTask ? { task: g[0]!.task } : {}),
    ...summarizeGroup(g),
  }));
}

const int = (n: number) => Math.round(n).toLocaleString("en-US");
const one = (n: number) => n.toFixed(1);
const percent = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");

function table(header: string[], rows: string[][]): string {
  const width = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) =>
    `| ${cells.map((c, i) => (i === 0 ? c.padEnd(width[i]!) : c.padStart(width[i]!))).join(" | ")} |`;
  return [line(header), `|${width.map((w) => "-".repeat(w + 2)).join("|")}|`, ...rows.map(line)].join("\n");
}

const COLUMNS = [
  "runs",
  "checks passed",
  "fully passed",
  "tool calls",
  "error calls",
  "input tokens",
  "output tokens",
  "result chars",
  "turns",
];
const cells = (s: Summary): string[] => [
  String(s.runs),
  `${percent(s.checksPassed, s.checksTotal)} (${s.checksPassed}/${s.checksTotal})`,
  `${s.fullyPassed}/${s.runs}`,
  one(s.toolCalls),
  one(s.errorCalls),
  int(s.inputTokens),
  int(s.outputTokens),
  int(s.resultChars),
  one(s.turns),
];

/** One table per variant: a row per model, with `detail` also a row per task and the failed checks. */
export function report(scores: RunScore[], detail = false): string {
  const out: string[] = [];
  const variants = [...new Set(scores.map((s) => s.variant))];
  for (const variant of variants) {
    const mine = scores.filter((s) => s.variant === variant);
    out.push(`## Variant: ${variant}\n`);
    out.push(
      table(
        ["model", ...COLUMNS],
        summarize(mine).map((s) => [s.model, ...cells(s)]),
      ),
    );
    const errors = mine.filter((s) => s.agentError);
    if (errors.length)
      out.push(
        `\n${errors.length} of ${mine.length} runs did not finish normally: ${[...new Set(errors.map((e) => `${e.task} (${e.agentError})`))].join(", ")}`,
      );
    if (detail) {
      out.push(
        `\n${table(
          ["model › task", ...COLUMNS],
          summarize(mine, true).map((s) => [`${s.model} › ${s.task}`, ...cells(s)]),
        )}`,
      );
      const failed = mine.flatMap((s) =>
        s.checks
          .filter((c) => !c.pass)
          .map((c) => `- ${s.model} › ${s.task} r${s.rep}: ${c.label} — ${c.detail}`),
      );
      if (failed.length) out.push(`\nFailed checks\n${failed.join("\n")}`);
    }
    out.push("");
  }
  return out.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const root = args.find((a) => !a.startsWith("--"));
  if (!root) {
    console.error("usage: score.ts <results-dir> [--detail] [--json]");
    process.exit(1);
  }
  const dirs = findRuns(root);
  if (!dirs.length) {
    console.error(`No runs (meta.json) below ${root}.`);
    process.exit(1);
  }
  const scores = dirs.map(scoreRun);
  if (args.includes("--json")) {
    console.log(
      JSON.stringify(
        { summary: summarize(scores), runs: scores.map((s) => ({ ...s, dir: relative(root, s.dir) })) },
        null,
        1,
      ),
    );
    return;
  }
  console.log(report(scores, args.includes("--detail")));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
