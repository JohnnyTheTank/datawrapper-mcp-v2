/**
 * Line/area charts of yearly data: Datawrapper places quarterly ticks on a few years, so the
 * year format repeated every year ("2020 2020 2020 2020 2021 …"; verified live with rendered
 * previews). The server now places ticks on whole years.
 */
import { describe, expect, it } from "vitest";
import { buildChart, resolveTypeOrThrow, yearTicks } from "../../src/charts/service.js";

type Meta = Record<string, Record<string, unknown> | undefined>;
const build = (type: string, input: Record<string, unknown>) =>
  buildChart({} as never, resolveTypeOrThrow(type), input as never, {}) as Promise<{
    metadata: Meta;
    warnings: string[];
    notes: string[];
  }>;

const FOUR_YEARS = "Year,A,B\n2020,1,3\n2021,2,2\n2022,4,3\n2023,5,6";

describe("line/area charts: whole-year ticks", () => {
  for (const type of ["d3-lines", "d3-area", "multiple-lines"]) {
    it(`${type}: four years get one tick per year, formatted YYYY`, async () => {
      const { metadata } = await build(type, {
        title: "T",
        source_name: "S",
        alt_text: "A",
        data: { csv: FOUR_YEARS },
      });
      expect(metadata.visualize!["x-grid-format"]).toBe("YYYY");
      expect(metadata.visualize!["custom-ticks-x"]).toBe("2020,2021,2022,2023");
    });
  }

  it("long year ranges get ticks every 2, 5, 10, … years", async () => {
    const csv = `Year,A\n${Array.from({ length: 34 }, (_, i) => `${1990 + i},${i}`).join("\n")}`;
    const { metadata } = await build("d3-lines", { data: { csv } });
    expect(metadata.visualize!["custom-ticks-x"]).toBe("1990,1995,2000,2005,2010,2015,2020");
  });

  it("keeps ticks and formats the caller sets", async () => {
    const own = await build("d3-lines", { data: { csv: FOUR_YEARS }, style: { x_ticks: [2020, 2023] } });
    expect(own.metadata.visualize!["custom-ticks-x"]).toBe("2020,2023");
    const vis = await build("d3-lines", {
      data: { csv: FOUR_YEARS },
      visualize: { "custom-ticks-x": "2021,2022" },
    });
    expect(vis.metadata.visualize!["custom-ticks-x"]).toBe("2021,2022");
  });

  it("leaves non-year date axes and column charts alone", async () => {
    const months = await build("d3-lines", { data: { csv: "Month,A\n2020-01,1\n2020-02,2\n2020-03,3" } });
    expect(months.metadata.visualize?.["custom-ticks-x"]).toBeUndefined();
    // Columns label each bar with its year (verified live).
    const columns = await build("column-chart", { data: { csv: FOUR_YEARS } });
    expect(columns.metadata.visualize?.["custom-ticks-x"]).toBeUndefined();
  });

  it("yearTicks keeps at most 11 ticks", () => {
    expect(yearTicks(2020, 2023)).toEqual([2020, 2021, 2022, 2023]);
    expect(yearTicks(2001, 2015)).toEqual([2002, 2004, 2006, 2008, 2010, 2012, 2014]);
    expect(yearTicks(1800, 2023).length).toBeLessThanOrEqual(11);
  });
});
