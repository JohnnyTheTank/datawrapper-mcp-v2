/**
 * Output schemas. The test client checks every result against the advertised schema, like a real
 * client: a result that does not fit fails the call here.
 */
import { afterEach, describe, expect, it } from "vitest";
import { chartStructured } from "../../src/tools/format.js";
import {
  chartSummary,
  conformOutput,
  OUTPUT_SHAPES,
  outputSchemaFor,
  shortNullable,
} from "../../src/tools/output.js";
import { connect, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const chart = {
  id: "abc12",
  type: "d3-bars",
  title: "Population",
  theme: "datawrapper",
  language: "en-US",
  metadata: { describe: {}, visualize: {}, publish: {}, data: {} },
};
const oneChart = (c: Record<string, unknown> = chart) =>
  fakeApi([
    ({ path }) => (path === "/charts/abc12" ? json(c) : undefined),
    ({ path }) => (path === "/charts/abc12/data" ? new Response("A,B\n1,2") : undefined),
    ({ path }) => (path === "/charts" ? json({ list: [], total: 0 }) : undefined),
  ]);

describe("output schemas in tools/list", () => {
  it("are declared for exactly the tools in OUTPUT_SHAPES, open for more fields", async () => {
    session = await connect(null);
    const { tools } = await session.client.listTools();
    const withSchema = tools.filter((t) => t.outputSchema).map((t) => t.name);
    expect(withSchema.sort()).toEqual(Object.keys(OUTPUT_SHAPES).sort());
    for (const t of tools) {
      if (!t.outputSchema) continue;
      const text = JSON.stringify(t.outputSchema);
      // A closed schema would reject a result with a field the schema does not name yet.
      expect(text, t.name).not.toContain('"additionalProperties":false');
      expect(t.outputSchema.type, t.name).toBe("object");
      // Every result can fall back to its text alone.
      expect(t.outputSchema.required ?? [], t.name).toEqual([]);
      expect(Object.keys(t.outputSchema.properties ?? {}), t.name).toContain("message");
    }
  });

  it("lists the fields of the chart summary that chartStructured builds", () => {
    const built = chartStructured({ ...chart, publicVersion: 2, folderId: 7 } as never).chart;
    expect(Object.keys(built).sort()).toEqual(Object.keys(chartSummary.shape).sort());
    expect(chartSummary.safeParse(built).success).toBe(true);
  });

  it("accepts the gaps real Datawrapper answers have", () => {
    // No theme, language, title or metadata: the summary must still fit.
    const sparse = chartStructured({ id: "abc12", type: "d3-bars" } as never).chart;
    expect(chartSummary.safeParse(sparse).success).toBe(true);
    expect(chartSummary.safeParse({ id: "abc12", theme: null, folder_id: null, extra: 1 }).success).toBe(
      true,
    );
  });
});

describe("results fit their schema on every path", () => {
  it("get_chart, preview_chart, search_charts (empty) and update_chart (dry run)", async () => {
    session = await connect(oneChart());
    const got = await session.call("get_chart", { chart_id: "abc12" });
    expect(got.isError, got.text).toBeFalsy();
    expect((got.structuredContent as { chart: { id: string } }).chart.id).toBe("abc12");

    const none = await session.call("search_charts", { query: "nothing" });
    expect(none.isError, none.text).toBeFalsy();
    expect(none.structuredContent).toMatchObject({ total: 0, charts: [] });

    const dry = await session.call("update_chart", {
      chart_id: "abc12",
      dry_run: true,
      style: { sort: "desc" },
    });
    expect(dry.isError, dry.text).toBeFalsy();
    expect(dry.structuredContent).toMatchObject({ dry_run: true });
    expect(Array.isArray((dry.structuredContent as { changes: unknown }).changes)).toBe(true);
  });

  it("a success without structured content gets its text as message", async () => {
    session = await connect(fakeApi([]));
    // analyze_data answers in text only for external data.
    const external = await session.call("analyze_data", {
      data: { external_url: "https://example.com/a.csv" },
    });
    expect(external.isError, external.text).toBeFalsy();
    expect(external.structuredContent).toEqual({ message: external.text });

    const inline = await session.call("analyze_data", { data: { csv: "Country,Value\nA,1\nB,2" } });
    expect(inline.isError, inline.text).toBeFalsy();
    expect(inline.structuredContent).toMatchObject({ rows: 2 });
  });

  it("an error stays an error without structured content", async () => {
    session = await connect(fakeApi([]));
    const res = await session.call("get_chart", { chart_id: "zzz99" });
    expect(res.isError).toBe(true);
  });
});

describe("conformOutput", () => {
  const schema = outputSchemaFor("create_chart")!;
  const ok = { content: [{ type: "text", text: "Created." }] };

  it("leaves fitting results, errors and input requests alone", async () => {
    const fitting = { ...ok, structuredContent: { chart: { id: "abc12" }, warnings: [], more: 1 } };
    expect(await conformOutput("create_chart", schema, fitting)).toBe(fitting);
    const error = { ...ok, isError: true };
    expect(await conformOutput("create_chart", schema, error)).toBe(error);
    const waiting = { inputRequests: { confirm: {} } };
    expect(await conformOutput("create_chart", schema, waiting)).toBe(waiting);
  });

  it("adds the text as structured content when a success has none", async () => {
    expect(await conformOutput("create_chart", schema, ok)).toEqual({
      ...ok,
      structuredContent: { message: "Created." },
    });
  });

  it("replaces content that does not fit instead of failing the call, and logs field names only", async () => {
    const lines: string[] = [];
    const bad = { ...ok, structuredContent: { chart: { id: 12, title: "Secret title" }, warnings: "none" } };
    const res = await conformOutput("create_chart", schema, bad, (l) => lines.push(l));
    expect(res.structuredContent).toEqual({ message: "Created." });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("create_chart");
    expect(lines[0]).toContain("chart.id");
    expect(lines[0]).not.toContain("Secret");
  });

  it("has no schema for tools that return text only", () => {
    expect(outputSchemaFor("whoami")).toBeUndefined();
    expect(outputSchemaFor("constructor")).toBeUndefined();
  });
});

describe("shortNullable", () => {
  it("writes nullable simple types in the short form and leaves other unions alone", () => {
    expect(
      shortNullable({
        properties: {
          a: { anyOf: [{ type: "string" }, { type: "null" }], description: "d" },
          b: { anyOf: [{ type: "number" }, { type: "array", items: { type: "string" } }] },
          c: { anyOf: [{ type: "string", enum: ["x"] }, { type: "null" }] },
        },
      }),
    ).toEqual({
      properties: {
        a: { description: "d", type: ["string", "null"] },
        b: { anyOf: [{ type: "number" }, { type: "array", items: { type: "string" } }] },
        c: { anyOf: [{ type: "string", enum: ["x"] }, { type: "null" }] },
      },
    });
  });
});
