/**
 * The read-only tools an agent calls first (whoami, describe_chart_type, list_themes,
 * list_folders, get_chart) against the fake API.
 */
import { afterEach, describe, expect, it } from "vitest";
import { CHART_TYPES } from "../../src/catalog/registry.js";
import { connect, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

describe("whoami", () => {
  const me = {
    id: 42,
    name: "Ada",
    role: "editor",
    chartCount: 7,
    primaryTeam: { id: "news" },
    workspaces: [{ slug: "fallback", name: "Fallback" }],
  };

  it("lists workspaces, teams with their defaults, and the scopes of this token", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/me" ? json(me) : undefined),
      ({ path }) =>
        path === "/workspaces" ? json({ list: [{ slug: "acme", name: "Acme", role: "admin" }] }) : undefined,
      ({ path }) =>
        path === "/teams"
          ? json({
              list: [
                { id: "news", name: "Newsroom" },
                { id: "data", name: "Data desk" },
              ],
            })
          : undefined,
      ({ path }) =>
        path === "/teams/news"
          ? json({
              role: "owner",
              defaultTheme: "acme-theme",
              settings: { default: { locale: "de-DE", folder: 1234 } },
            })
          : undefined,
      ({ path }) => (path === "/teams/data" ? json({ message: "forbidden" }, 403) : undefined),
      ({ path }) =>
        path === "/auth/tokens"
          ? json({
              list: [
                { firstTokenCharacters: "zzz", scopes: ["other"] },
                { firstTokenCharacters: "test-", scopes: ["chart:read", "chart:write"] },
              ],
            })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("whoami");
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Connected to Datawrapper as **Ada** (user 42, role editor).");
    expect(res.text).toContain("- Charts: 7");
    expect(res.text).toContain("- Workspaces: Acme (`acme`, admin)");
    expect(res.text).toContain(
      "Newsroom (`news`; primary team: new charts land here, role owner, theme `acme-theme`, locale de-DE, default folder 1234)",
    );
    // A team whose details fail still shows up.
    expect(res.text).toContain("Data desk (`data`)");
    expect(res.text).toContain("- Token scopes: chart:read chart:write");
    expect(res.text).toContain("500 chart creations");
  });

  it("falls back to the workspaces of /me and says when nothing is listable", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/me" ? json({ ...me, name: undefined, role: undefined, chartCount: undefined }) : undefined,
      ({ path }) => (path === "/workspaces" ? json({ message: "no" }, 403) : undefined),
      ({ path }) => (path === "/teams" ? json([]) : undefined),
      ({ path }) => (path === "/auth/tokens" ? json({ message: "no" }, 403) : undefined),
    ]);
    session = await connect(api);
    const res = await session.call("whoami");
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("**(no name)** (user 42, role ?)");
    expect(res.text).toContain("- Charts: ?");
    expect(res.text).toContain("- Workspaces: Fallback (`fallback`)");
    expect(res.text).toContain("- Teams: none (new charts go to your personal charts)");
    expect(res.text).toContain("- Token scopes: not listable with this token");
  });

  it("an invalid token is an error with a fix hint", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/me" ? json({ message: "Unauthorized" }, 401) : undefined),
    ]);
    session = await connect(api);
    const res = await session.call("whoami");
    expect(res.isError).toBe(true);
    expect(res.text).toMatch(/token/i);
  });
});

describe("describe_chart_type", () => {
  it("without a type lists every chart type by family and the plan-only types", async () => {
    session = await connect(null);
    const res = await session.call("describe_chart_type");
    expect(res.isError).toBeFalsy();
    for (const t of CHART_TYPES) expect(res.text).toContain(`\`${t.id}\``);
    expect(res.text).toContain("**Not available here**");
    expect(res.text).toContain("Business/Enterprise plans only");
  });

  it("detail 'options' lists all options, 'schema' returns JSON Schema", async () => {
    session = await connect(null);
    const summary = await session.call("describe_chart_type", { type: "d3-lines" });
    const all = await session.call("describe_chart_type", { type: "d3-lines", detail: "options" });
    expect(summary.text).toMatch(/\d+ more options: describe_chart_type/);
    expect(all.text).not.toContain("more options:");
    expect(all.text.length).toBeGreaterThan(summary.text.length);
    const schema = await session.call("describe_chart_type", { type: "d3-lines", detail: "schema" });
    expect(JSON.parse(schema.text)).toHaveProperty("properties");
  });

  it("lists the marker icons for locator maps", async () => {
    session = await connect(null);
    const res = await session.call("describe_chart_type", { type: "locator-map" });
    expect(res.text).toContain("Marker icons (markers[].icon):");
  });
});

describe("list_themes", () => {
  it("lists the themes, and one theme's palette and gradients by index", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/themes"
          ? json({
              list: [
                { id: "datawrapper", title: "Datawrapper" },
                { id: "acme", title: "Acme" },
              ],
            })
          : undefined,
      ({ path, query }) =>
        path === "/themes/acme" && query.get("extend") === "true"
          ? json({
              id: "acme",
              title: "Acme",
              extend: "datawrapper",
              data: {
                colors: {
                  palette: ["#c00", "#0c0"],
                  gradients: [
                    ["#fff", "#000"],
                    ["#f00", "#00f"],
                  ],
                },
              },
            })
          : undefined,
      ({ path }) => (path === "/themes/bare" ? json({ id: "bare", title: "Bare", data: {} }) : undefined),
    ]);
    session = await connect(api);
    const list = await session.call("list_themes");
    expect(list.text).toContain("- `datawrapper` Datawrapper\n- `acme` Acme");
    const one = await session.call("list_themes", { theme_id: "acme" });
    expect(one.text).toContain("**Acme** `acme` (extends datawrapper)");
    expect(one.text).toContain("Palette (index: color): 0: #c00, 1: #0c0");
    expect(one.text).toContain("0: #fff → #000\n1: #f00 → #00f");
    const bare = await session.call("list_themes", { theme_id: "bare" });
    expect(bare.text).toBe("**Bare** `bare`\nPalette (index: color): ?");
  });
});

describe("list_folders", () => {
  it("prints the folder tree with ids and chart counts", async () => {
    const api = fakeApi([
      ({ path, query }) =>
        path === "/folders" && query.get("compact") === "true"
          ? json({
              list: [
                {
                  type: "user",
                  id: 1,
                  charts: 2,
                  folders: [
                    { id: 10, name: "Elections", charts: [{ id: "a" }], folders: [{ id: 11, charts: 0 }] },
                  ],
                },
                { type: "team", id: 2, charts: [], children: [{ id: 20, name: "Desk", charts: 5 }] },
              ],
            })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("list_folders", { workspace: "acme" });
    expect(res.text).toBe(
      [
        "- Personal root — 2 charts",
        "  - Elections (id 10) — 1 chart",
        "    - (unnamed) (id 11) — 0 charts",
        "- Team root — 0 charts",
        "  - Desk (id 20) — 5 charts",
      ].join("\n"),
    );
    expect(api.calls[0]!.path).toBe("/folders");
  });

  it("says so when there are no folders", async () => {
    session = await connect(fakeApi([({ path }) => (path === "/folders" ? json({ list: [] }) : undefined)]));
    expect((await session.call("list_folders")).text).toBe("No folders.");
  });
});

describe("get_chart", () => {
  const chart = {
    id: "Get01",
    type: "d3-lines",
    title: "Prices",
    theme: "datawrapper",
    language: "en-US",
    metadata: {
      describe: {
        intro: "Since 2020",
        "source-name": "ECB",
        "source-url": "https://ecb.example",
        byline: "Ada",
      },
      visualize: { interpolation: "linear" },
    },
  };
  const csv = ["Year,Price", ...Array.from({ length: 30 }, (_, i) => `${2000 + i},${i}`)].join("\n");

  it("adds metadata, the first rows of data and a hint for unpublished embeds", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/charts/Get01" ? json(chart) : undefined),
      ({ path }) =>
        path === "/charts/Get01/data"
          ? new Response(csv, { headers: { "content-type": "text/csv" } })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("get_chart", {
      chart_id: "Get01",
      include: ["metadata", "data", "embed"],
      max_rows: 3,
    });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Source: ECB (https://ecb.example)");
    expect(res.text).toContain("Byline: Ada");
    expect(res.text).toContain("Alt text: none (recommended for accessibility)");
    expect(res.text).toContain("**Metadata**");
    expect(res.text).toContain('"interpolation": "linear"');
    expect(res.text).toContain(
      "**Data** (30 rows, first 3)\n```csv\nYear,Price\n2000,0\n2001,1\n2002,2\n```",
    );
    expect(res.text).toContain("**Embed codes**: publish the chart first.");
  });

  it("lists the markers of a locator map and says when the embed codes fail", async () => {
    const map = {
      ...chart,
      id: "Map01",
      type: "locator-map",
      publicVersion: 1,
      publicUrl: "https://x/Map01/1/",
    };
    const api = fakeApi([
      ({ path }) => (path === "/charts/Map01" ? json(map) : undefined),
      ({ path }) =>
        path === "/charts/Map01/data"
          ? json({ markers: [{ type: "point", title: "Berlin" }, { type: "area" }] })
          : undefined,
      ({ path }) => (path === "/charts/Map01/embed-codes" ? json({ message: "nope" }, 403) : undefined),
    ]);
    session = await connect(api);
    const res = await session.call("get_chart", { chart_id: "Map01", include: ["data", "embed"] });
    expect(res.text).toContain('**Markers** (2): point "Berlin", area');
    expect(res.text).toMatch(/\*\*Embed codes\*\*: unavailable \(.+\)\. Try get_embed_code\./);
  });

  it("says when a chart has no inline data", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/charts/Get01" ? json(chart) : undefined),
      ({ path }) =>
        path === "/charts/Get01/data"
          ? new Response("", { headers: { "content-type": "text/csv" } })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("get_chart", { chart_id: "Get01", include: ["data"] });
    expect(res.text).toContain("**Data**: none or external.");
  });
});
