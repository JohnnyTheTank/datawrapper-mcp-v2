/**
 * Live end-to-end tests against the real Datawrapper API.
 * Run with: npm run e2e   (needs DATAWRAPPER_API_KEY; uses ~6 creates, 1 publish, ~10 exports)
 * All charts are created in a temporary folder and permanently deleted afterwards.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DatawrapperClient } from "../../src/dw/client.js";
import { connect } from "../helpers.js";

function loadToken(): string | undefined {
  if (process.env.DATAWRAPPER_API_KEY) return process.env.DATAWRAPPER_API_KEY;
  try {
    return readFileSync(".env", "utf8")
      .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
      ?.trim();
  } catch {
    return undefined;
  }
}

const token = loadToken();
const created: string[] = [];
let session: Awaited<ReturnType<typeof connect>>;
let folderId: number | undefined;

const idFrom = (text: string) => text.match(/`([A-Za-z0-9]{5})`/)?.[1];

describe.skipIf(!token)("live Datawrapper API", () => {
  beforeAll(async () => {
    session = await connect(null, { DW_PREVIEW: "auto" }, token!);
    const f = await session.call("create_folder", {
      name: `mcp-e2e ${new Date().toISOString().slice(0, 16)}`,
    });
    folderId = (f.structuredContent as { folder_id?: number })?.folder_id;
  });

  afterAll(async () => {
    // Permanent deletion through the tool needs a human dialog, so the cleanup uses the API directly.
    const api = new DatawrapperClient({ token: token! });
    for (const id of created) await api.deleteChart(id, true).catch(() => undefined);
    if (folderId) await api.deleteFolder(folderId).catch(() => undefined);
    await session?.close();
  });

  it("whoami", async () => {
    const r = await session.call("whoami");
    expect(r.isError, r.text).toBeFalsy();
    expect(r.text).toContain("Connected to Datawrapper");
  });

  it("creates a styled bar chart with preview", async () => {
    const r = await session.call("create_chart", {
      type: "bars",
      title: "India overtook China as the most populous country",
      data: { csv: "Country,Population (m)\nChina,1425\nIndia,1428\nUSA,340\nIndonesia,277\nPakistan,240" },
      style: { sort: "desc", highlight: ["India"], base_color: "#999999", number_append: " m" },
      source_name: "UN World Population Prospects",
      alt_text: "Bar chart of the five most populous countries; India leads with 1,428 million.",
      folder_id: folderId,
    });
    expect(r.isError, r.text).toBeFalsy();
    const id = idFrom(r.text)!;
    created.push(id);
    expect((r.content as { type: string }[]).some((c) => c.type === "image")).toBe(true);
  });

  it("creates a line chart with annotations, then updates via dry run and for real", async () => {
    const r = await session.call("create_chart", {
      type: "d3-lines",
      title: "Unemployment rose sharply during the pandemic",
      data: {
        csv: "Month,Germany,France\n2019-10,3.1,8.4\n2020-01,3.4,7.9\n2020-04,4.1,7.3\n2020-07,4.4,9.0\n2020-10,4.3,8.0\n2021-01,4.0,8.0\n2021-04,3.8,7.9",
      },
      annotations: [
        { type: "range", axis: "x", from: "2020-03", to: "2020-06", label: "First lockdown" },
        { type: "text", text: "Peak", x: "2020-07", y: 4.4, align: "bc", dy: -10 },
      ],
      style: { y_range: [0, null], line_symbols: "last", value_labels: true },
      source_name: "Eurostat",
      folder_id: folderId,
      preview: "none",
    });
    expect(r.isError, r.text).toBeFalsy();
    const id = idFrom(r.text)!;
    created.push(id);

    const dry = await session.call("update_chart", { chart_id: id, title: "Changed", dry_run: true });
    expect(dry.text).toContain("Dry run");
    expect(dry.text).toContain("title");

    const upd = await session.call("update_chart", {
      chart_id: id,
      annotations: [{ type: "line", axis: "y", at: 4, label: "4% mark" }],
      style: { highlight: ["Germany"] },
      preview: "png",
    });
    expect(upd.isError, upd.text).toBeFalsy();
    expect(upd.text).toContain("range-annotations");
    const got = await session.call("get_chart", { chart_id: id, include: ["metadata"] });
    // appended: 1 range + 1 line = 2 range annotations, 3 text annotations
    const meta = got.text;
    expect(
      meta.match(/"display":/g)?.length ?? (meta.match(/"display"/g) ?? []).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("creates a choropleth with automatic basemap search and region normalisation", async () => {
    const r = await session.call("create_chart", {
      type: "choropleth",
      title: "Unemployment by state",
      data: {
        csv: "State,Rate\nBerlin,9.7\nBayern,3.4\nHamburg,7.6\nBremen,11.1\nSaarland,7.0\nSachsen,6.1",
      },
      map: { basemap: "Deutschland Bundesländer" },
      style: { color_scale: { colors: ["#fee8c8", "#e34a33"] }, number_append: " %" },
      folder_id: folderId,
    });
    expect(r.isError, r.text).toBeFalsy();
    created.push(idFrom(r.text)!);
    expect(r.text).toMatch(/germany/i);
    expect(r.text).toMatch(/regions matched/);
  });

  it("creates a locator map from markers", async () => {
    const r = await session.call("create_chart", {
      type: "locator-map",
      title: "Berlin landmarks",
      markers: [
        { type: "point", title: "Brandenburger Tor", lat: 52.5163, lon: 13.3777, icon: "circle" },
        { type: "point", title: "Fernsehturm", lat: 52.5208, lon: 13.4094, icon: "city" },
        {
          type: "line",
          title: "Unter den Linden",
          coordinates: [
            [13.3777, 52.5163],
            [13.3995, 52.5175],
          ],
        },
        { type: "arrow", from: [13.3777, 52.5163], to: [13.4094, 52.5208], curve: 0.5 },
        { type: "arrow", from: [13.37, 52.505], to: [13.4, 52.515], style: "flow", width: 12 },
      ],
      map: {
        compass: true,
        scale_bar: true,
        view: { pitch: 30 },
        legend: { title: "Legend", items: [{ label: "Landmark", icon: "circle", color: "#333333" }] },
      },
      folder_id: folderId,
    });
    expect(r.isError, r.text).toBeFalsy();
    const id = idFrom(r.text)!;
    created.push(id);
    const c = new DatawrapperClient({ token: token! });
    const data = (await c.getData(id)) as unknown as string;
    const markers = (typeof data === "string" ? JSON.parse(data) : data).markers as { type: string }[];
    expect(markers.filter((m) => m.type === "arrow")).toHaveLength(2);
    const vis = (await c.getChart(id)).metadata.visualize as {
      view: { pitch: number };
      key: { items: unknown[] };
    };
    expect(vis.view.pitch).toBe(30);
    expect(vis.key.items).toHaveLength(1);
  });

  it("creates a table with heatmap, publishes (confirmed) and exports", async () => {
    const r = await session.call("create_chart", {
      type: "table",
      title: "GDP growth by country",
      data: { csv: "Country,2022,2023,2024\nGermany,1.8,-0.3,0.2\nFrance,2.5,0.9,1.1\nItaly,4.0,0.7,0.6" },
      style: { color_scale: { colors: ["#d7191c", "#ffffbf", "#1a9641"] }, sort: "desc", sort_by: "2024" },
      folder_id: folderId,
      preview: "none",
    });
    expect(r.isError, r.text).toBeFalsy();
    const id = idFrom(r.text)!;
    created.push(id);

    const blocked = await session.call("publish_chart", { chart_id: id });
    expect(blocked.isError).toBe(true);
    expect(blocked.text).toMatch(/user_confirmed/);

    const pub = await session.call("publish_chart", { chart_id: id, user_confirmed: true });
    expect(pub.isError, pub.text).toBeFalsy();
    expect(pub.text).toMatch(/iframe/);

    const exp = await session.call("export_chart", { chart_id: id, format: "png", width: 400, zoom: 1 });
    expect(exp.isError, exp.text).toBeFalsy();
    expect((exp.content as { type: string }[])[0]?.type).toBe("image");

    // width × zoom > 2000 px goes through the async export
    const big = await session.call("export_chart", { chart_id: id, format: "png", width: 1200, zoom: 2 });
    expect(big.isError, big.text).toBeFalsy();
    expect((big.content as { type: string }[])[0]?.type).toBe("image");

    const embed = await session.call("get_embed_code", {
      chart_id: id,
      variant: "all",
      flags: { dark: true },
    });
    expect(embed.isError, embed.text).toBeFalsy();
    const codes = (embed.structuredContent as { embed_codes: { variant: string; code: string }[] })
      .embed_codes;
    expect(codes.map((c) => c.variant)).toEqual(["responsive", "iframe", "script", "amp", "oembed"]);
    expect(codes.find((c) => c.variant === "script")!.code).toContain('data-dark="true"');

    const posted = await session.call("add_comment", {
      chart_id: id,
      text: "e2e comment",
      user_confirmed: true,
    });
    expect(posted.isError, posted.text).toBeFalsy();
    const comments = await session.call("get_comments", { chart_id: id });
    expect(comments.text).toContain("e2e comment");
    expect(JSON.stringify(comments)).not.toMatch(/@/);
  });

  it("renames the temporary folder", async () => {
    const r = await session.call("update_folder", { folder_id: folderId!, name: "mcp-e2e renamed" });
    expect(r.isError, r.text).toBeFalsy();
    expect((await new DatawrapperClient({ token: token! }).folder(folderId!)).name).toBe("mcp-e2e renamed");
  });

  it("search finds the created charts", async () => {
    const r = await session.call("search_charts", { folder_id: folderId, limit: 50 });
    expect(r.isError, r.text).toBeFalsy();
    for (const id of created) expect(r.text).toContain(id);
  });
});
