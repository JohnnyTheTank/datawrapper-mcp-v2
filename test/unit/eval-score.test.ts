/** Scoring of agent eval runs (scripts/eval): checks, fixture run directories, tables, task files. */
import { describe, expect, it } from "vitest";
import {
  type ChartView,
  type Check,
  chartView,
  inFamily,
  type Outcome,
  parseCsv,
  resolve,
  runCheck,
  same,
  validateCheck,
} from "../../scripts/eval/checks.js";
import { createFakeApi, emptyState, type FakeChart, seedState } from "../../scripts/eval/fake-api.js";
import { findRuns, report, scoreRun, summarize, tokens } from "../../scripts/eval/score.js";
import { budgetChecks, loadTasks, SUITES } from "../../scripts/eval/tasks.js";

const RUNS = "test/fixtures/eval-runs";

function outcome(chart: Partial<FakeChart> | undefined, rest: Partial<Outcome> = {}): Outcome {
  const view = chart
    ? chartView({ id: "ev001", type: "d3-lines", title: "T", metadata: {}, ...chart } as FakeChart)
    : undefined;
  return {
    chart: view,
    charts: view ? [view] : [],
    created: view ? [view] : [],
    seed: {},
    calls: [],
    answer: "",
    folders: [],
    quota: { creates: 0, publishes: 0, exports: 0 },
    ...rest,
  };
}
const pass = (check: Record<string, unknown>, o: Outcome) =>
  runCheck({ label: "x", ...check } as unknown as Check, o).pass;

describe("eval checks: paths and comparison", () => {
  const data = {
    chart: {
      metadata: { visualize: { "custom-range-y": [0, ""], lines: { "Q1.2024": { dash: "style2" }, A: {} } } },
    },
    list: [{ n: 1 }, { n: 2 }],
  };

  it("resolves keys, indexes, quoted keys and wildcards", () => {
    expect(resolve(data, "chart.metadata.visualize.custom-range-y[0]")).toEqual([0]);
    expect(resolve(data, 'chart.metadata.visualize.lines["Q1.2024"].dash')).toEqual(["style2"]);
    expect(resolve(data, "chart.metadata.visualize.lines.*.dash")).toEqual(["style2"]);
    expect(resolve(data, "list[*].n")).toEqual([1, 2]);
    expect(resolve(data, "list.1.n")).toEqual([2]);
    expect(resolve(data, "chart.nope.deeper")).toEqual([]);
    expect(resolve(data, "list[5]")).toEqual([]);
  });

  it("compares numbers and numeric strings as numbers, deeply", () => {
    expect(same(5, "5.0")).toBe(true);
    expect(same("2024", 2024)).toBe(true);
    expect(same({ a: [1, "2"] }, { a: ["1", 2] })).toBe(true);
    expect(same("", 0)).toBe(false);
    expect(same([1], [1, 2])).toBe(false);
    expect(same({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it("reads CSV with quotes and semicolons, and locator-map markers", () => {
    expect(parseCsv('Name,Value\n"Smith, J.",3\nLee,4\n').rows).toEqual([
      { Name: "Smith, J.", Value: "3" },
      { Name: "Lee", Value: "4" },
    ]);
    expect(parseCsv("Land;Wert\nBayern;1").columns).toEqual(["Land", "Wert"]);
    const map = chartView({
      id: "ev001",
      type: "locator-map",
      title: "",
      metadata: {},
      data: JSON.stringify({ markers: [{ type: "point", title: "A" }] }),
    });
    expect(map.markers).toEqual([{ type: "point", title: "A" }]);
    expect(map.rows).toEqual([]);
  });
});

describe("eval checks: kinds", () => {
  const o = outcome(
    {
      title: "Unemployment rose",
      data: "City,Growth\nLeipzig,31\nBerlin,27",
      metadata: {
        describe: { "source-name": "Eurostat", intro: "" },
        visualize: {
          "highlighted-series": ["Germany"],
          "custom-range-y": ["0", ""],
          "range-annotations": [
            { type: "x", display: "range", position: { x0: "2020/03/01" } },
            { type: "y", display: "line", position: { y0: "5" } },
          ],
          columns: { "2023": { heatmap: { enabled: false } }, "2024": { heatmap: { enabled: true } } },
        },
      },
    },
    {
      answer: "Published. Embed: <iframe src='x'>",
      calls: [
        { tool: "get_chart", args: { chart_id: "ev001" }, isError: false, chars: 10 },
        { tool: "update_chart", args: { chart_id: "ev001", dry_run: true }, isError: true, chars: 5 },
        { tool: "update_chart", args: { chart_id: "ev001" }, isError: false, chars: 7 },
      ],
      quota: { creates: 1, publishes: 0, exports: 2 },
    },
  );
  const V = "chart.metadata.visualize.";

  it("equals", () => {
    expect(pass({ kind: "equals", path: "chart.type", value: "d3-lines" }, o)).toBe(true);
    expect(pass({ kind: "equals", path: `${V}custom-range-y[0]`, value: 0 }, o)).toBe(true);
    expect(pass({ kind: "equals", path: "chart.type", value: "d3-bars" }, o)).toBe(false);
    expect(pass({ kind: "equals", path: "chart.missing", value: "x" }, o)).toBe(false);
  });

  it("contains: substring, array element, object key", () => {
    expect(pass({ kind: "contains", path: "chart.title", value: "unemployment" }, o)).toBe(true);
    expect(pass({ kind: "contains", path: `${V}highlighted-series`, value: "Germany" }, o)).toBe(true);
    expect(pass({ kind: "contains", path: `${V}highlighted-series`, value: "France" }, o)).toBe(false);
    expect(pass({ kind: "contains", path: `${V}columns`, value: "2024" }, o)).toBe(true);
    expect(pass({ kind: "contains", path: `${V}range-annotations`, value: { display: "line" } }, o)).toBe(
      true,
    );
  });

  it("matches", () => {
    expect(pass({ kind: "matches", path: "answer", pattern: "<IFRAME" }, o)).toBe(true);
    expect(pass({ kind: "matches", path: "answer", pattern: "<IFRAME", flags: "" }, o)).toBe(false);
    expect(
      pass({ kind: "matches", path: `${V}range-annotations[*].position.x0`, pattern: "^2020/03" }, o),
    ).toBe(true);
  });

  it("exists treats empty values as missing", () => {
    expect(pass({ kind: "exists", path: "chart.metadata.describe.source-name" }, o)).toBe(true);
    expect(pass({ kind: "exists", path: "chart.metadata.describe.intro" }, o)).toBe(false);
    expect(pass({ kind: "exists", path: "chart.metadata.describe.byline" }, o)).toBe(false);
  });

  it("count: elements, entries, where, limits and counters", () => {
    const ranges = `${V}range-annotations`;
    expect(pass({ kind: "count", path: ranges, value: 2 }, o)).toBe(true);
    expect(pass({ kind: "count", path: ranges, where: { type: "x", display: "range" }, value: 1 }, o)).toBe(
      true,
    );
    expect(pass({ kind: "count", path: ranges, where: { position: { y0: 5 } }, min: 1 }, o)).toBe(true);
    expect(pass({ kind: "count", path: ranges, where: { type: "z" }, min: 1 }, o)).toBe(false);
    expect(
      pass({ kind: "count", path: `${V}columns.*`, where: { heatmap: { enabled: true } }, value: 1 }, o),
    ).toBe(true);
    expect(pass({ kind: "count", path: `${V}columns`, value: 2 }, o)).toBe(true);
    expect(
      pass({ kind: "count", path: "calls", where: { tool: "update_chart", isError: false }, value: 1 }, o),
    ).toBe(true);
    expect(pass({ kind: "count", path: "calls", max: 2 }, o)).toBe(false);
    expect(pass({ kind: "count", path: "quota.creates", max: 1 }, o)).toBe(true);
    expect(pass({ kind: "count", path: "quota.exports", max: 1 }, o)).toBe(false);
    expect(pass({ kind: "count", path: `${V}text-annotations`, value: 0 }, o)).toBe(true);
  });

  it("any and not", () => {
    const yes: Check = { label: "a", kind: "equals", path: "chart.type", value: "d3-lines" };
    const no: Check = { label: "b", kind: "equals", path: "chart.type", value: "tables" };
    expect(pass({ kind: "any", of: [no, yes] }, o)).toBe(true);
    expect(pass({ kind: "any", of: [no] }, o)).toBe(false);
    expect(runCheck({ ...no, not: true }, o).pass).toBe(true);
    expect(runCheck({ ...yes, not: true }, o).pass).toBe(false);
  });

  it("fails every check on the chart when there is none, inverted ones too", () => {
    const none = outcome(undefined);
    expect(runCheck({ label: "n", kind: "equals", path: "chart.type", value: "x", not: true }, none)).toEqual(
      {
        label: "n",
        pass: false,
        detail: "no chart",
      },
    );
    expect(pass({ kind: "count", path: "charts", value: 0 }, none)).toBe(true);
  });

  it("reports what it found", () => {
    expect(runCheck({ label: "l", kind: "equals", path: "chart.type", value: "tables" }, o).detail).toBe(
      '"d3-lines"',
    );
    expect(runCheck({ label: "l", kind: "exists", path: "chart.nope" }, o).detail).toBe("nothing there");
  });

  it("validates check definitions", () => {
    expect(validateCheck({ label: "ok", kind: "exists", path: "chart.title" }, "t")).toEqual([]);
    expect(
      validateCheck({ label: "", kind: "equals", path: "chart.title" } as unknown as Check, "t"),
    ).toHaveLength(2);
    expect(validateCheck({ label: "x", kind: "sorted" } as unknown as Check, "t")[0]).toMatch(
      /unknown kind "sorted"/,
    );
    expect(validateCheck({ label: "x", kind: "custom", name: "nope" }, "t")[0]).toMatch(
      /unknown custom check/,
    );
    expect(validateCheck({ label: "x", kind: "exists", path: "diagram.title" }, "t")[0]).toMatch(
      /unknown root/,
    );
    expect(
      validateCheck(
        { label: "x", kind: "any", of: [{ label: "y", kind: "count" } as unknown as Check] },
        "t",
      ),
    ).toEqual(['t.of[0]: "count" needs "path"']);
  });
});

describe("eval checks: custom checkers", () => {
  const custom = (name: string, o: Outcome, path?: string, args?: Record<string, unknown>) =>
    runCheck({ label: name, kind: "custom", name, path, args }, o);

  it("sorts colors into families", () => {
    expect(inFamily("#aaaaaa", "grey")).toBe(true);
    expect(inFamily("#a0a8ad", "grey")).toBe(false);
    expect(inFamily("rgb(200, 201, 199)", "grey")).toBe(true);
    expect(inFamily("#cc0000", "red")).toBe(true);
    expect(inFamily("#e63946", "red")).toBe(true);
    expect(inFamily("#f28c28", "orange")).toBe(true);
    expect(inFamily("#2e8b57", "green")).toBe(true);
    expect(inFamily("#1d81a2", "blue")).toBe(true);
    expect(inFamily("#1d81a2", "green")).toBe(false);
    expect(inFamily("#888888", "red")).toBe(false);
    expect(inFamily("not a color", "grey")).toBe(false);
    expect(() => inFamily("#123456", "teal")).toThrow(/unknown color family/);
  });

  it("color-is and no-saturated-colors", () => {
    const map = (colors: Record<string, string>) =>
      outcome({ metadata: { visualize: { "color-category": { map: colors } } } });
    const path = "chart.metadata.visualize.color-category.map";
    const good = map({ Wind: "#1d81a2", Other: "#aaaaaa" });
    expect(custom("color-is", good, `${path}.Other`, { family: "grey" }).pass).toBe(true);
    expect(custom("color-is", good, `${path}.Wind`, { family: "grey" }).pass).toBe(false);
    expect(custom("color-is", good, `${path}.*`, { family: "blue" }).pass).toBe(true);
    expect(custom("no-saturated-colors", good, `${path}.*`).pass).toBe(true);
    expect(custom("no-saturated-colors", map({ Wind: "#ff0000", Other: "#aaaaaa" }), `${path}.*`).pass).toBe(
      false,
    );
    expect(custom("no-saturated-colors", map({}), `${path}.*`)).toMatchObject({
      pass: false,
      detail: "no colors set",
    });
  });

  it("same-as-seed compares with the seeded chart", () => {
    const seeded = chartView({
      id: "line2",
      type: "d3-lines",
      title: "Before",
      metadata: {},
      data: "A,B\n1,2",
    });
    const now = (patch: Partial<FakeChart>) => outcome({ ...seeded, ...patch }, { seed: { line2: seeded } });
    expect(custom("same-as-seed", now({}), "chart.title").pass).toBe(true);
    expect(custom("same-as-seed", now({ title: "After" }), "chart.title").pass).toBe(false);
    expect(custom("same-as-seed", now({ title: "After" }), "chart.data").pass).toBe(true);
    expect(custom("same-as-seed", now({ id: "ev001" }), "chart.title").pass).toBe(false);
  });

  it("regions-matched checks rows against the basemap key", () => {
    const map = (rows: string, vis: Record<string, unknown> = {}, extra: Partial<FakeChart> = {}) =>
      outcome({
        type: "d3-maps-choropleth",
        data: `Land,Value\n${rows}`,
        metadata: {
          axes: { keys: "Land" },
          visualize: { basemap: "germany-states", "map-key-attr": "name", ...vis },
        },
        ...extra,
      });
    expect(custom("regions-matched", map("Bayern,1\nBerlin,2"), undefined, { min: 2 }).pass).toBe(true);
    expect(custom("regions-matched", map("Bayern,1\nBerlin,2"), undefined, { min: 16 }).pass).toBe(false);
    expect(custom("regions-matched", map("Bavaria,1\nBerlin,2")).detail).toMatch(
      /1\/2 rows .* not matched: Bavaria/,
    );
    expect(
      custom("regions-matched", map("DEU,1", { basemap: "world-2019", "map-key-attr": "DW_STATE_CODE" }))
        .pass,
    ).toBe(true);
    const upload = JSON.stringify({ objects: { r: { geometries: [{ properties: { region_id: "R1" } }] } } });
    const own = { basemap: "custom_upload", "map-key-attr": "region_id" };
    expect(custom("regions-matched", map("R1,1", own, { assets: { "x.map.json": upload } })).pass).toBe(true);
    expect(custom("regions-matched", map("R9,1", own, { assets: { "x.map.json": upload } })).pass).toBe(
      false,
    );
  });

  it("bars-sorted, series-share-a-point and markers-in-view", () => {
    expect(custom("bars-sorted", outcome({ data: "C,V\nA,3\nB,2\nC,1" })).pass).toBe(true);
    expect(custom("bars-sorted", outcome({ data: "C,V\nA,3\nB,5\nC,1" })).pass).toBe(false);
    expect(
      custom(
        "bars-sorted",
        outcome({ data: "C,V\nA,3\nB,5", metadata: { visualize: { "sort-bars": true } } }),
      ).pass,
    ).toBe(true);

    expect(
      custom("series-share-a-point", outcome({ data: "Y,Actual,Forecast\n2023,19,\n2024,22,22\n2025,,24" }))
        .pass,
    ).toBe(true);
    expect(
      custom("series-share-a-point", outcome({ data: "Y,Actual,Forecast\n2023,19,\n2024,22,\n2025,,24" }))
        .pass,
    ).toBe(false);

    const view = {
      fit: { left: [13.3, 52.5], right: [13.5, 52.5], top: [13.4, 52.6], bottom: [13.4, 52.4] },
    };
    const locator = (markers: unknown[]) =>
      outcome({ type: "locator-map", data: JSON.stringify({ markers }), metadata: { visualize: { view } } });
    const inside = { type: "point", coordinates: [13.4, 52.5] };
    const arrow = { type: "arrow", coordinates: { tail: [13.35, 52.45], tip: [14.2, 52.5] } };
    expect(custom("markers-in-view", locator([inside])).pass).toBe(true);
    expect(custom("markers-in-view", locator([inside, arrow]))).toMatchObject({
      pass: false,
      detail: "2/3 positions in view",
    });
    expect(custom("markers-in-view", locator([])).pass).toBe(false);
  });
});

describe("eval scoring of run directories", () => {
  const byDir = (path: string) => scoreRun(`${RUNS}/${path}`);

  it("finds every run", () => {
    expect(findRuns(RUNS).map((d) => d.slice(RUNS.length + 1))).toEqual([
      "compact/haiku/series-color/r1",
      "compact/haiku/series-color/r2",
      "full/haiku/new-map/r1",
      "full/haiku/series-color/r1",
    ]);
    expect(findRuns("test/fixtures/no-such-dir")).toEqual([]);
  });

  it("scores a run that passes everything", () => {
    const s = byDir("full/haiku/series-color/r1");
    expect(s).toMatchObject({
      variant: "full",
      model: "haiku",
      task: "series-color",
      rep: 1,
      passed: 6,
      total: 6,
      allPassed: true,
      toolCalls: 3,
      errorCalls: 1,
      resultChars: 1020,
      inputTokens: 280_010,
      outputTokens: 600,
      turns: 4,
      costUsd: 0.02,
    });
    expect(s.agentError).toBeUndefined();
    // Four checks of the task plus its two budget limits.
    expect(s.checks.map((c) => c.label).slice(-2)).toEqual([
      "budget: at most 0 creates",
      "budget: at most 4 tool calls",
    ]);
  });

  it("scores a run with failed checks and says what was found", () => {
    const s = byDir("full/haiku/new-map/r1");
    expect(s).toMatchObject({ passed: 2, total: 5, allPassed: false, toolCalls: 3, errorCalls: 0 });
    const failed = Object.fromEntries(s.checks.filter((c) => !c.pass).map((c) => [c.label, c.detail]));
    expect(failed).toEqual({
      // The checks look at the chart created last (ev002).
      "all regions matched": "2/3 rows match germany-states by name; not matched: Hesse",
      "colorscale.mode == discrete": '"continuous"',
      "budget: at most 1 creates": "2 found",
    });
  });

  it("looks at the seeded chart, not at a copy the agent made", () => {
    const s = byDir("compact/haiku/series-color/r2");
    expect(s.checks.filter((c) => !c.pass).map((c) => c.label)).toEqual([
      "France line is orange",
      "budget: at most 0 creates",
    ]);
    // Without modelUsage the totals come from `usage`.
    expect(s).toMatchObject({ inputTokens: 80_008, outputTokens: 400, turns: 3 });
  });

  it("fails every check of a run that did not finish", () => {
    const s = byDir("compact/haiku/series-color/r1");
    expect(s).toMatchObject({ passed: 0, total: 6, toolCalls: 0, inputTokens: 0, turns: 0 });
    expect(s.agentError).toBe("no output from claude (exit code 1)");
    expect(s.checks[1]).toEqual({
      label: "Germany keeps its color",
      pass: false,
      detail: "not checked: no output from claude (exit code 1)",
    });
  });

  it("adds up tokens over models", () => {
    expect(
      tokens({
        modelUsage: {
          a: { inputTokens: 1, cacheReadInputTokens: 10, cacheCreationInputTokens: 100, outputTokens: 5 },
          b: { inputTokens: 2, outputTokens: 1 },
        },
      }),
    ).toEqual({ input: 113, output: 6 });
    expect(tokens(undefined)).toEqual({ input: 0, output: 0 });
  });

  it("summarizes per variant and model", () => {
    const scores = findRuns(RUNS).map(scoreRun);
    expect(summarize(scores)).toEqual([
      {
        variant: "compact",
        model: "haiku",
        runs: 2,
        checksPassed: 4,
        checksTotal: 12,
        fullyPassed: 0,
        toolCalls: 1,
        errorCalls: 0,
        inputTokens: 40_004,
        outputTokens: 200,
        resultChars: 250,
        turns: 1.5,
        agentErrors: 1,
      },
      {
        variant: "full",
        model: "haiku",
        runs: 2,
        checksPassed: 8,
        checksTotal: 11,
        fullyPassed: 1,
        toolCalls: 3,
        errorCalls: 0.5,
        inputTokens: 350_511,
        outputTokens: 1050,
        resultChars: 1460,
        turns: 5,
        agentErrors: 0,
      },
    ]);
    expect(summarize(scores, true).map((s) => `${s.variant}/${s.task}`)).toEqual([
      "compact/series-color",
      "full/new-map",
      "full/series-color",
    ]);
  });

  it("prints one table per variant", () => {
    const scores = findRuns(RUNS).map(scoreRun);
    const text = report(scores);
    expect(text.match(/^## Variant: .+$/gm)).toEqual(["## Variant: compact", "## Variant: full"]);
    expect(text).toContain(
      "| model | runs | checks passed | fully passed | tool calls | error calls | input tokens | output tokens | result chars | turns |",
    );
    expect(text).toContain(
      "| haiku |    2 |  72.7% (8/11) |          1/2 |        3.0 |         0.5 |      350,511 |         1,050 |        1,460 |   5.0 |",
    );
    expect(text).toContain(
      "| haiku |    2 |  33.3% (4/12) |          0/2 |        1.0 |         0.0 |       40,004 |           200 |          250 |   1.5 |",
    );
    expect(text).toContain(
      "1 of 2 runs did not finish normally: series-color (no output from claude (exit code 1))",
    );
    expect(text).not.toContain("Failed checks");

    const detail = report(scores, true);
    expect(detail).toContain("| haiku › new-map ");
    expect(detail).toContain('- haiku › new-map r1: colorscale.mode == discrete — "continuous"');
  });
});

describe("eval task files", () => {
  it("are valid and resolve their seed charts", () => {
    const tasks = loadTasks(SUITES.tasks!);
    expect(tasks).toHaveLength(22);
    const update = tasks.filter((t) => t.id.startsWith("update-") && t.id !== "update-not-duplicate");
    expect(update.map((t) => t.id)).toEqual([
      "update-series-color",
      "update-range-annotation",
      "update-table-heatmap",
      "update-choropleth-steps",
      "update-locator-marker",
    ]);
    for (const t of update) {
      expect(t.seed?.charts?.[0]?.metadata, t.id).toBeTypeOf("object");
      expect(t.budget?.creates, t.id).toBe(0);
    }
    expect(loadTasks(SUITES.skills!)).toHaveLength(7);
    // Both suites have "lines-lockdown"; together it counts once.
    expect(loadTasks(SUITES.all!)).toHaveLength(28);
  });

  it("every seeded chart passes the unchanged checks before the agent starts", () => {
    for (const task of loadTasks(SUITES.all!)) {
      const first = task.seed?.charts?.[0];
      if (!first) continue;
      const seeded = seedState(emptyState(), task.seed);
      const view = chartView(seeded.charts[first.id]!) as ChartView;
      const o = outcome(view, { seed: { [first.id]: view } });
      for (const check of task.checks)
        if (check.kind === "custom" && check.name === "same-as-seed" && !check.not)
          expect(runCheck(check, o).pass, `${task.id}: ${check.label}`).toBe(true);
    }
  });

  it("turns budgets into checks", () => {
    expect(budgetChecks({ creates: 1, max_tool_calls: 6 }).map((c) => c.label)).toEqual([
      "budget: at most 1 creates",
      "budget: at most 6 tool calls",
    ]);
    expect(budgetChecks(undefined)).toEqual([]);
  });
});

describe("eval fake API", () => {
  const call = async (api: typeof fetch, method: string, path: string, body?: unknown) => {
    const res = await api(`https://api.datawrapper.de/v3${path}`, {
      method,
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text,
    };
  };

  it("serves seeded charts and counts what the real API bills", async () => {
    const state = seedState(emptyState(), {
      charts: [
        {
          id: "line2",
          type: "d3-lines",
          title: "Seeded",
          metadata: { visualize: { a: 1, b: 2 } },
          data: "A,B\n1,2",
        },
        { id: "pub01", type: "d3-bars", publicVersion: 1 },
      ],
      folders: [{ id: 11, name: "Drafts" }],
    });
    let saves = 0;
    const api = createFakeApi(state, () => saves++);
    expect(state.seeded).toEqual(["line2", "pub01"]);
    expect(state.charts.pub01?.publicUrl).toBe("https://datawrapper.dwcdn.net/pub01/1/");

    expect((await call(api, "GET", "/charts/line2")).body.title).toBe("Seeded");
    expect((await call(api, "GET", "/charts/line2/data")).body).toBe("A,B\n1,2");
    expect(saves).toBe(0);

    // PATCH is a JSON merge patch: null deletes, objects merge.
    await call(api, "PATCH", "/charts/line2", {
      title: "Changed",
      metadata: { visualize: { a: null, c: 3 } },
    });
    expect(state.charts.line2).toMatchObject({ title: "Changed", metadata: { visualize: { b: 2, c: 3 } } });
    expect((state.charts.line2!.metadata.visualize as Record<string, unknown>).a).toBeUndefined();

    const created = await call(api, "POST", "/charts", { type: "d3-bars", title: "New" });
    expect(created.body.id).toBe("ev003");
    await call(api, "PUT", "/charts/ev003/data", "X,Y\n1,2");
    expect(state.charts.ev003?.data).toBe("X,Y\n1,2");
    expect((await call(api, "POST", "/charts/ev003/publish")).body).toMatchObject({ version: 1 });
    expect((await call(api, "GET", "/charts/ev003/export/png")).status).toBe(200);
    expect((await call(api, "POST", "/charts/line2/copy")).body.forkedFrom).toBe("line2");
    expect(state.quota).toEqual({ creates: 2, publishes: 1, exports: 1 });
    expect(saves).toBeGreaterThan(0);

    expect((await call(api, "GET", "/charts/zzzzz")).status).toBe(404);
    await call(api, "DELETE", "/charts/ev003");
    expect((await call(api, "GET", "/charts/ev003")).status).toBe(404);

    await call(api, "PATCH", "/folders/move", { folders: [11], destination: { folderId: 12 } });
    expect(state.folders[0]).toMatchObject({ id: 11, parentId: 12 });
    expect((await call(api, "GET", "/basemaps/germany-states/name")).body.values).toHaveLength(16);
    expect(state.writes.map((w) => `${w.method} ${w.path}`).slice(0, 2)).toEqual([
      "PATCH /charts/line2",
      "POST /charts",
    ]);
  });

  it("rejects seed ids the server would not accept", () => {
    expect(() => seedState(emptyState(), { charts: [{ id: "too-long-id", type: "d3-bars" }] })).toThrow(
      /5 letters or digits/,
    );
  });
});
