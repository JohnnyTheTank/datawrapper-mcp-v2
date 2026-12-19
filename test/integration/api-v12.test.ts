/** Tools added in 1.2.0 against the fake Datawrapper API (shapes taken from the live API). */
import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi, json, type Route } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const chart = (over: Record<string, unknown> = {}) => ({
  id: "Lu1E0",
  type: "d3-bars",
  title: "probe bars",
  theme: "datawrapper",
  language: "en-US",
  publicUrl: "https://datawrapper.dwcdn.net/Lu1E0/1/",
  publicVersion: 1,
  publishedAt: "2026-11-29T13:34:20.000Z",
  metadata: { publish: { "embed-width": 600, "embed-height": 400 } },
  ...over,
});

const embedRoutes: Route[] = [
  ({ path }) => (path === "/charts/Lu1E0" ? json(chart()) : undefined),
  ({ path }) =>
    path === "/charts/Lu1E0/embed-codes"
      ? json([
          {
            id: "responsive",
            preferred: true,
            title: "Responsive iframe",
            code: '<iframe id="datawrapper-chart-Lu1E0" src="https://datawrapper.dwcdn.net/Lu1E0/1/" height="400"></iframe><script>r</script>',
          },
          {
            id: "web-component",
            title: "Embed with script",
            code: '<div id="datawrapper-vis-Lu1E0"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/Lu1E0/embed.js" charset="utf-8" data-target="#datawrapper-vis-Lu1E0"></script></div>',
          },
        ])
      : undefined,
  ({ path }) =>
    path === "/charts/Lu1E0/display-urls"
      ? json([{ id: "standalone", url: "https://www.datawrapper.de/_/Lu1E0/", name: "For sharing" }])
      : undefined,
  ({ path, query }) =>
    path === "/oembed"
      ? json({
          type: "rich",
          version: "1.0",
          provider_name: "Datawrapper",
          provider_url: "https://datawrapper.de",
          title: "probe bars",
          html: `<iframe src="${query.get("url")}" height="400"></iframe>`,
          width: Number(query.get("maxwidth") ?? 600),
          height: 400,
        })
      : undefined,
];

describe("get_embed_code", () => {
  it("returns every variant with render flags and the share URL", async () => {
    const api = fakeApi(embedRoutes);
    session = await connect(api);
    const res = await session.call("get_embed_code", {
      chart_id: "Lu1E0",
      variant: "all",
      flags: { dark: true, plain: true },
      max_width: 400,
    });
    expect(res.isError).toBeFalsy();
    const sc = res.structuredContent as {
      embed_codes: { variant: string; code: string }[];
      share_url: string;
    };
    expect(sc.embed_codes.map((c) => c.variant)).toEqual(["responsive", "script", "amp", "oembed"]);
    expect(sc.embed_codes[0]!.code).toContain("Lu1E0/1/?dark=true&amp;plain=true");
    expect(sc.embed_codes[1]!.code).toContain('data-dark="true" data-plain="true"');
    expect(sc.embed_codes[2]!.code).toContain("<amp-iframe");
    expect(sc.embed_codes[3]!.code).toContain("?dark=true&amp;plain=true");
    expect(sc.share_url).toBe("https://www.datawrapper.de/_/Lu1E0/");
    expect(res.text).toMatch(/no iframe embed code/); // the fixed iframe is missing in this fake
    expect(res.text).toMatch(/transparent background/);
    expect(api.calls.find((c) => c.path === "/oembed")).toBeDefined();
  });

  it("names only the static images that exist (API-012)", async () => {
    const api = fakeApi([
      ({ method, path }) =>
        method === "HEAD" && (path === "/Lu1E0/full.png" || path === "/Lu1E0/plain.png")
          ? new Response(null, { status: 200 })
          : undefined,
      ...embedRoutes,
    ]);
    session = await connect(api);
    const res = await session.call("get_embed_code", { chart_id: "Lu1E0" });
    const sc = res.structuredContent as { static_images: Record<string, string> | null };
    expect(Object.keys(sc.static_images ?? {})).toEqual(["full", "plain"]);
    expect(res.text).toContain("Lu1E0/plain.png (without header/footer)");
    expect(res.text).not.toContain("plain_s.png");

    await session.close();
    session = await connect(fakeApi(embedRoutes));
    const res2 = await session.call("get_embed_code", { chart_id: "Lu1E0" });
    expect((res2.structuredContent as { static_images: unknown }).static_images).toBeNull();
    expect(res2.text).not.toContain("Static images");
  });

  it("refuses unpublished charts without extra calls", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/charts/Lu1E0"
          ? json(chart({ publicUrl: null, publicVersion: 0, publishedAt: null }))
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("get_embed_code", { chart_id: "Lu1E0" });
    expect(res.isError).toBe(true);
    expect(res.text).toMatch(/not published/);
    expect(api.calls).toHaveLength(1);
  });
});

describe("folders, batch copy, comments", () => {
  it("update_folder renames via PATCH /folders/{id} and moves via PATCH /folders/move", async () => {
    const api = fakeApi([
      ({ method, path }) =>
        method === "PATCH" && path === "/folders/7" ? json({ id: 7, name: "New" }) : undefined,
      ({ method, path }) =>
        method === "PATCH" && path === "/folders/move" ? new Response(null, { status: 200 }) : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/folders/7" ? json({ id: 7, name: "New", parentId: null }) : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("update_folder", { folder_id: 7, name: "New", parent_id: null });
    expect(res.isError).toBeFalsy();
    const move = api.calls.find((c) => c.path === "/folders/move")!;
    expect(JSON.parse(move.body)).toEqual({ folders: [7], destination: { folderId: null } });
  });

  it("delete_folder asks first and moves subfolders and charts to the parent like the app", async () => {
    const api = fakeApi([
      ({ method, path }) =>
        method === "GET" && path === "/folders/7"
          ? json({
              id: 7,
              name: "Old",
              parentId: 3,
              teamId: null,
              children: [{ id: 8 }],
              charts: [{ id: "aaaaa" }],
            })
          : undefined,
      ({ method, path }) =>
        method === "PATCH" && path === "/folders/move" ? new Response(null, { status: 204 }) : undefined,
      ({ method, path }) => (method === "PATCH" && path === "/charts" ? json({}) : undefined),
      ({ method, path }) =>
        method === "DELETE" && path === "/folders/7" ? new Response(null, { status: 204 }) : undefined,
    ]);
    session = await connect(api);
    const ask = await session.call("delete_folder", { folder_id: 7 });
    expect(ask.isError).toBe(true);
    expect(ask.text).toMatch(/Its 1 subfolder and 1 chart will move to folder 3/);
    expect(api.calls.some((c) => c.method === "DELETE")).toBe(false);
    const done = await session.call("delete_folder", { folder_id: 7, user_confirmed: true });
    expect(done.text).toMatch(/Moved its 1 subfolder and 1 chart to folder 3/);
    const move = api.calls.find((c) => c.path === "/folders/move");
    expect(JSON.parse(move!.body)).toEqual({ folders: [8], destination: { folderId: 3, teamId: null } });
    const charts = api.calls.find((c) => c.method === "PATCH" && c.path === "/charts");
    expect(JSON.parse(charts!.body)).toEqual({ ids: ["aaaaa"], patch: { folderId: 3, teamId: null } });
    expect(api.calls.at(-1)!.method).toBe("DELETE");
  });

  it("copy_chart copies several charts with POST /charts/copy", async () => {
    const api = fakeApi([
      ({ method, path, body }) =>
        method === "POST" && path === "/charts/copy"
          ? json(
              (JSON.parse(body).ids as string[]).reverse().map((id, i) => ({
                id: `new0${i}`,
                forkedFrom: id,
                type: "d3-bars",
                title: `${id} (Copy)`,
                metadata: {},
              })),
              201,
            )
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("copy_chart", { chart_ids: ["aaaaa", "bbbbb"], folder_id: 5 });
    expect(JSON.parse(api.calls[0]!.body)).toEqual({
      ids: ["aaaaa", "bbbbb"],
      destination: { folderId: 5 },
      markAsCopy: true,
    });
    // Sources come from forkedFrom, not from the response order.
    expect(res.text).toContain("`bbbbb` → `new00`");
    expect(res.text).toMatch(/Used 2 create operations/);
  });

  it("get_comments returns threads without author emails", async () => {
    const author = { name: "Ana", email: "ana@example.org" };
    const api = fakeApi([
      ({ path }) =>
        path === "/charts/aaaaa/comments"
          ? json([
              {
                id: 1,
                chartId: "aaaaa",
                parentId: null,
                createdAt: "2026-11-29T13:33:52.000Z",
                body: "Quelle?",
                author,
                children: [
                  {
                    id: 2,
                    chartId: "aaaaa",
                    parentId: 1,
                    createdAt: "2026-11-29T13:40:00.000Z",
                    body: "Ergänzt",
                    author,
                  },
                ],
              },
            ])
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("get_comments", { chart_id: "aaaaa" });
    expect(res.text).toContain("  - [2] Ana");
    expect(JSON.stringify(res)).not.toContain("ana@example.org");
  });
});

describe("search_charts", () => {
  const charts = Array.from({ length: 1200 }, (_, i) => ({
    id: `c${String(i).padStart(4, "0")}`,
    title: `Chart ${i}`,
    type: i % 300 === 299 ? "locator-map" : "d3-bars",
    metadata: {},
  }));
  const page = (query: URLSearchParams) => {
    const off = Number(query.get("offset") ?? 0);
    const lim = Number(query.get("limit") ?? 100);
    return json({ list: charts.slice(off, off + lim), total: charts.length });
  };

  it("filters by type across pages (the API has no type filter) and resumes after the last hit", async () => {
    const api = fakeApi([({ path, query }) => (path === "/charts" ? page(query) : undefined)]);
    session = await connect(api);
    const res = await session.call("search_charts", { type: "locator-map", limit: 3 });
    const sc = res.structuredContent as { charts: { id: string }[]; next_offset: number };
    // Pages of 500 (the API's maximum, API-004), at most two.
    expect(sc.charts.map((c) => c.id)).toEqual(["c0299", "c0599", "c0899"]);
    expect(sc.next_offset).toBe(900);
    expect(api.calls.filter((c) => c.path === "/charts")).toHaveLength(2);
  });

  it("lists recently edited charts in the user's first workspace", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/me" ? json({ id: 1, workspaces: [{ slug: "ws1", name: "W" }] }) : undefined),
      ({ path, query }) =>
        path === "/me/recently-edited-charts" && query.get("workspace") === "ws1" ? page(query) : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("search_charts", { recent: "edited", limit: 2 });
    expect(res.isError).toBeFalsy();
    expect((res.structuredContent as { charts: unknown[] }).charts).toHaveLength(2);
  });
});
