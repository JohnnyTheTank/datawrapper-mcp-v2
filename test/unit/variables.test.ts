/** Column variables in tooltip templates and formulas (src/charts/variables.ts). */
import { afterEach, describe, expect, it } from "vitest";
import { buildChart, resolveTypeOrThrow } from "../../src/charts/service.js";
import {
  columnVariable,
  formulaVariables,
  resolveFormula,
  resolveTemplate,
  tooltipVariables,
} from "../../src/charts/variables.js";
import { connect, fakeApi, json } from "../helpers.js";

describe("columnVariable (Datawrapper's columnNameToVariable)", () => {
  it.each([
    ["Einwohner je km²", "einwohner_je_km"],
    ["Bevölkerung", "bevlkerung"],
    ["Unemployment rate (%)", "unemployment_rate"],
    ["GDP per capita ($)", "gdp_per_capita"],
    ["2024", "_2024"],
    ["and", "and_"],
    ["true", "true_"],
    ["a-b", "a_b"],
    ["  x  ", "x"],
    ["A  –  B", "a_b"],
    ["country_name", "country_name"],
  ])("%j → %s", (name, variable) => expect(columnVariable(name)).toBe(variable));

  it("numbers colliding tooltip variables in column order", () => {
    expect([...tooltipVariables(["A b", "a_b", "a-b"]).values()]).toEqual(["a_b", "a_b_1", "a_b_2"]);
    expect([...formulaVariables(["A b", "a_b"]).values()]).toEqual(["a_b", "a_b"]);
  });
});

describe("resolveTemplate", () => {
  const vars = tooltipVariables(["Kreis", "Einwohner je km²", "Bevölkerung", "Anteil (%)", "CDU", "winner"]);

  it("rewrites names that clearly mean one column", () => {
    const r = resolveTemplate(
      "<b>{{ Kreis }}</b> {{ einwohner_je_km_ }} {{ bev_lkerung }} {{ bevolkerung }} {{ Bevölkerung }}",
      vars,
    );
    expect(r.text).toBe(
      "<b>{{ kreis }}</b> {{ einwohner_je_km }} {{ bevlkerung }} {{ bevlkerung }} {{ bevlkerung }}",
    );
    expect(r.fixes).toContain("`einwohner_je_km_` → `einwohner_je_km`");
    expect(r.unknown).toEqual([]);
  });

  it("translates quoted column names where a value goes, and keeps text elsewhere", () => {
    const r = resolveTemplate(
      `{{ "Einwohner je km²" }} {{ FORMAT("Einwohner je km²", "0.0") }} {{ ROUND('Anteil (%)' * 100, 1) }} {{ IF(winner == "CDU", "CDU", "Kreis") }} {{ winner in ["CDU"] }} {{ x ? "Kreis" : "" }}`,
      vars,
    );
    expect(r.text).toBe(
      `{{ einwohner_je_km }} {{ FORMAT(einwohner_je_km, "0.0") }} {{ ROUND(anteil * 100, 1) }} {{ IF(winner == "CDU", "CDU", "Kreis") }} {{ winner in ["CDU"] }} {{ x ? "Kreis" : "" }}`,
    );
  });

  it("leaves functions, constants, lambdas and aggregates alone", () => {
    const tpl =
      "{{ JOIN(MAP(f(d) = CONCAT(d[1], ': ', d[0]), SORT([[cdu, 'a']], false, f(d) = d[0])), '<br>') }} {{ PI }} {{ sqrt(anteil) }} {{ symbols.length }} {{ first.name }}";
    const r = resolveTemplate(tpl, vars);
    expect(r.text).toBe(tpl);
    expect(r.unknown).toEqual([]);
  });

  it("reports other names with a suggestion", () => {
    const r = resolveTemplate("{{ einwohnr_je_km }} {{ nope }}", vars);
    expect(r.text).toBe("{{ einwohnr_je_km }} {{ nope }}");
    expect(r.unknown[0]).toMatch(
      /"einwohnr_je_km" is not a column variable\. Did you mean einwohner_je_km \(column "Einwohner je km²"\)\?/,
    );
    expect(r.unknown[1]).toMatch(/"nope" is not a column variable\. Variables: kreis/);
  });

  it("does not guess between two columns", () => {
    const two = tooltipVariables(["A b", "a_b"]);
    expect(resolveTemplate("{{ a_b_1 }} {{ a_b }}", two).unknown).toEqual([]);
    // "A_B" could be "A b" (a_b) or "a_b" (a_b_1).
    const r = resolveTemplate("{{ A_B }}", two);
    expect(r.text).toBe("{{ A_B }}");
    expect(r.fixes).toEqual([]);
    expect(r.unknown).toEqual([
      'Tooltip: "A_B" is not a column variable; it could mean a_b (column "A b") or a_b_1 (column "a_b").',
    ]);
    expect(resolveFormula("Y", formulaVariables(["y"]), "f").text).toBe("y");
  });
});

describe("buildChart", () => {
  const build = (type: string, input: Record<string, unknown>) =>
    buildChart({} as never, resolveTypeOrThrow(type), input as never, {});

  it("rewrites tooltip templates before upload and returns the variables", async () => {
    const r = await build("d3-scatter-plot", {
      data: { csv: "Land,Einwohner je km²,Fläche in km²\nA,1,2\nB,3,4" },
      computed_columns: [{ name: "Größe (rel.)", formula: "einwohner_je_km_ / flche_in_km" }],
      style: {
        tooltip: {
          title: "{{ Land }}",
          body: `{{ FORMAT("Fläche in km²", "0") }} {{ grosse_rel }} {{ gr_e }}`,
        },
      },
    });
    const tooltip = (r.metadata.visualize as { tooltip: { title: string; body: string } }).tooltip;
    expect(tooltip.title).toBe("{{ land }}");
    expect(tooltip.body).toBe(`{{ FORMAT(flche_in_km, "0") }} {{ gre_rel }} {{ gr_e }}`);
    expect((r.metadata.describe as Record<string, unknown>)["computed-columns"]).toEqual([
      { name: "Größe (rel.)", formula: "einwohner_je_km / flche_in_km" },
    ]);
    expect(r.variables).toEqual({
      Land: "land",
      "Einwohner je km²": "einwohner_je_km",
      "Fläche in km²": "flche_in_km",
      "Größe (rel.)": "gre_rel",
    });
    expect(r.notes.join("\n")).toMatch(/Tooltip body: rewrote .*`grosse_rel` → `gre_rel`/);
    expect(r.warnings.join("\n")).toMatch(/"gr_e" is not a column variable/);
  });

  it("reports variables only when the call touches tooltips or formulas", async () => {
    expect((await build("d3-bars", { data: { csv: "A,B\nx,1" } })).variables).toBeUndefined();
    expect((await build("d3-scatter-plot", { data: { csv: "A,B,C\nx,1,2" } })).variables).toEqual({
      A: "a",
      B: "b",
      C: "c",
    });
  });
});

describe("create_chart and analyze_data return the variables", () => {
  let session: Awaited<ReturnType<typeof connect>> | undefined;
  afterEach(async () => {
    await session?.close();
    session = undefined;
  });

  it("end to end with the fake API", async () => {
    let created: { type: string; metadata: Record<string, Record<string, unknown>> } | undefined;
    const api = fakeApi([
      ({ method, path, body }) => {
        if (method === "POST" && path === "/charts") {
          created = JSON.parse(body);
          return json({ id: "abc12", ...created, theme: "datawrapper", language: "en-US" }, 201);
        }
        return undefined;
      },
      ({ method, path }) =>
        method === "PUT" && path === "/charts/abc12/data" ? new Response(null, { status: 204 }) : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/charts/abc12"
          ? json({ id: "abc12", type: created?.type, title: "x", metadata: created?.metadata ?? {} })
          : undefined,
    ]);
    session = await connect(api);
    const csv = "Kreis,Einwohner je km²,Anteil\nA,1,2\nB,3,4";
    const res = await session.call("create_chart", {
      type: "d3-scatter-plot",
      title: "x",
      preview: "none",
      data: { csv },
      style: { tooltip: { body: '{{ einwohner_je_km_ }} {{ FORMAT("Einwohner je km²", "0.0") }}' } },
    });
    expect(res.isError, res.text).toBeFalsy();
    expect((created!.metadata.visualize!.tooltip as { body: string }).body).toBe(
      '{{ einwohner_je_km }} {{ FORMAT(einwohner_je_km, "0.0") }}',
    );
    expect(res.structuredContent).toMatchObject({
      column_variables: { Kreis: "kreis", "Einwohner je km²": "einwohner_je_km", Anteil: "anteil" },
    });
    expect(res.text).toMatch(/Tooltip body: rewrote/);
    // Only the surprising variable is listed in the text.
    expect(res.text).toMatch(
      /\*\*Tooltip\/formula variables\*\*\n- "Einwohner je km²" → `einwohner_je_km`\n/,
    );
    expect(res.text).not.toMatch(/"Kreis" → /);

    const analyzed = await session.call("analyze_data", { data: { csv } });
    expect(analyzed.text).toMatch(/"Einwohner je km²" \(number[^)]*, variable `einwohner_je_km`\)/);
    expect((analyzed.structuredContent as { columns: { variable: string }[] }).columns[1]!.variable).toBe(
      "einwohner_je_km",
    );
  });
});
