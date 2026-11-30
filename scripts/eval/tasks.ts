/** Eval task files (`evals/*.json`): types, loading and validation. */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { type Check, validateCheck } from "./checks.js";
import type { FakeChart, Seed } from "./fake-api.js";

export interface Budget {
  /** Chart creations incl. copies the run may use (the API bills them). */
  creates?: number;
  publishes?: number;
  exports?: number;
  max_tool_calls?: number;
}

export interface Task {
  id: string;
  prompt: string;
  /** Charts and folders that exist before the agent starts. */
  seed?: Seed;
  /** Id of the seeded chart the checks' `chart` root means; default: first seeded, else last created. */
  target?: string;
  checks: Check[];
  budget?: Budget;
}

/** A task as written in a task file: seed charts may be ids of charts in `seeds.json` next to it. */
type RawTask = Omit<Task, "seed"> & {
  seed?: { charts?: (string | NonNullable<Seed["charts"]>[number])[]; folders?: Seed["folders"] };
};

export interface TaskFile {
  description?: string;
  tasks: RawTask[];
}

/** The suites `--suite` knows; any other value is a path to a task file. */
export const SUITES: Record<string, string[]> = {
  tasks: ["evals/tasks.json"],
  skills: ["evals/skills-tasks.json"],
  all: ["evals/tasks.json", "evals/skills-tasks.json"],
};

/** Budget limits as checks, so they count like every other check. */
export function budgetChecks(budget: Budget | undefined): Check[] {
  const out: Check[] = [];
  for (const key of ["creates", "publishes", "exports"] as const) {
    const max = budget?.[key];
    if (max !== undefined)
      out.push({ label: `budget: at most ${max} ${key}`, kind: "count", path: `quota.${key}`, max });
  }
  if (budget?.max_tool_calls !== undefined)
    out.push({
      label: `budget: at most ${budget.max_tool_calls} tool calls`,
      kind: "count",
      path: "calls",
      max: budget.max_tool_calls,
    });
  return out;
}

export function validateTask(task: Task, file: string): string[] {
  const at = `${basename(file)} › ${task.id ?? "?"}`;
  const problems: string[] = [];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(task.id ?? ""))
    problems.push(`${at}: id must be lower-case words with dashes`);
  if (!task.prompt) problems.push(`${at}: no prompt`);
  if (!Array.isArray(task.checks) || !task.checks.length) problems.push(`${at}: no checks`);
  else problems.push(...task.checks.flatMap((c, i) => validateCheck(c, `${at} › checks[${i}]`)));
  for (const c of task.seed?.charts ?? [])
    if (!/^[A-Za-z0-9]{5}$/.test(c.id))
      problems.push(`${at}: seed chart id "${c.id}" must be 5 letters or digits`);
  if (task.target && !task.seed?.charts?.some((c) => c.id === task.target))
    problems.push(`${at}: target "${task.target}" is not a seeded chart`);
  return problems;
}

/**
 * Tasks of the given files, with seed chart ids replaced by the charts from `seeds.json` in the
 * same folder. A task id that an earlier file already has is skipped (the suites share one
 * task); invalid task definitions throw.
 */
export function loadTasks(files: string[]): Task[] {
  const tasks: Task[] = [];
  const problems: string[] = [];
  for (const file of files) {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as TaskFile;
    const seedFile = join(dirname(file), "seeds.json");
    const seeds: Record<string, FakeChart> = existsSync(seedFile)
      ? (JSON.parse(readFileSync(seedFile, "utf8")) as { charts: Record<string, FakeChart> }).charts
      : {};
    const seen = new Set<string>();
    for (const raw of parsed.tasks) {
      const charts = (raw.seed?.charts ?? []).flatMap((c) => {
        if (typeof c !== "string") return [c];
        if (!seeds[c]) problems.push(`${basename(file)} › ${raw.id}: no seed chart "${c}" in ${seedFile}`);
        return seeds[c] ? [seeds[c]] : [];
      });
      const task: Task = { ...raw, ...(raw.seed ? { seed: { ...raw.seed, charts } } : {}) } as Task;
      problems.push(...validateTask(task, file));
      if (seen.has(task.id)) problems.push(`${basename(file)}: task id "${task.id}" appears twice`);
      seen.add(task.id);
      if (!tasks.some((t) => t.id === task.id)) tasks.push(task);
    }
  }
  if (problems.length) throw new Error(`Invalid eval tasks:\n- ${problems.join("\n- ")}`);
  return tasks;
}
