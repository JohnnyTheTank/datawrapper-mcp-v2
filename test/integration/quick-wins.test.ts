/** Tool-level fixes: type aliases, embed failures, refresh warnings, preview reuse on publish, bulk-copy confirmation. */
import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const base = {
  theme: "datawrapper",
  language: "en-US",
  metadata: { describe: {}, visualize: {}, publish: {} },
};

describe("search_charts", () => {
  it("resolves type aliases before filtering", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/charts"
          ? json({
              list: [
                { ...base, id: "Bar01", type: "d3-bars", title: "Bars" },
                { ...base, id: "Lin01", type: "d3-lines", title: "Lines" },
              ],
              total: 2,
            })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("search_charts", { type: "bar" });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Bar01");
    expect(res.text).not.toContain("Lin01");
  });
});

describe("get_chart include embed", () => {
  it("still returns the chart when the embed codes fail", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/charts/Emb01"
          ? json({ ...base, id: "Emb01", type: "d3-bars", title: "Embedded", publicVersion: 2 })
          : undefined,
      ({ path }) => (path === "/charts/Emb01/embed-codes" ? json({ message: "boom" }, 500) : undefined),
    ]);
    session = await connect(api);
    const res = await session.call("get_chart", { chart_id: "Emb01", include: ["embed"] });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Embedded");
    expect(res.text).toMatch(/Embed codes\*\*: unavailable/);
  });
});

describe("external data refresh", () => {
  it("warns when Datawrapper cannot fetch the external URL yet", async () => {
    const chart = { ...base, id: "Ext01", type: "d3-lines", title: "Live" };
    const api = fakeApi([
      ({ method, path }) => (method === "POST" && path === "/charts" ? json(chart, 201) : undefined),
      ({ method, path }) =>
        method === "POST" && path === "/charts/Ext01/data/refresh"
          ? json({ message: "fetch failed" }, 400)
          : undefined,
      ({ method, path }) => (method === "GET" && path === "/charts/Ext01" ? json(chart) : undefined),
    ]);
    session = await connect(api);
    const res = await session.call("create_chart", {
      type: "d3-lines",
      title: "Live",
      data: { external_url: "https://example.com/data.csv" },
      user_confirmed: true,
    });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("could not fetch the external data yet");
  });
});

describe("publish_chart preview", () => {
  it("reuses the cached preview instead of exporting again", async () => {
    const chart = {
      ...base,
      id: "Pub01",
      type: "d3-bars",
      title: "Pub",
      lastModifiedAt: "2026-11-30T09:19:00.000Z",
    };
    const published = {
      ...chart,
      publicVersion: 1,
      lastModifiedAt: "2026-11-30T09:19:01.365Z",
      metadata: { ...chart.metadata, publish: { "embed-codes": { "embed-method-responsive": "<iframe>" } } },
    };
    const api = fakeApi([
      ({ method, path }) => (method === "GET" && path === "/charts/Pub01" ? json(chart) : undefined),
      ({ method, path }) =>
        method === "POST" && path === "/charts/Pub01/publish"
          ? json({ version: 1, data: published })
          : undefined,
      ({ path }) => (path === "/charts/Pub01/embed-codes" ? json([]) : undefined),
      ({ path }) =>
        path === "/charts/Pub01/export/png"
          ? new Response(PNG, { headers: { "content-type": "image/png" } })
          : undefined,
    ]);
    session = await connect(api, { DW_PREVIEW: "auto" });
    await session.call("preview_chart", { chart_id: "Pub01" });
    const res = await session.call("publish_chart", { chart_id: "Pub01", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect((res.content as { type: string }[]).some((c) => c.type === "image")).toBe(true);
    expect(api.calls.filter((c) => c.path === "/charts/Pub01/export/png")).toHaveLength(1);
  });
});

describe("bulk copies", () => {
  const ids = ["Cpy01", "Cpy02", "Cpy03", "Cpy04", "Cpy05", "Cpy06"];
  const copyApi = () =>
    fakeApi([
      ({ method, path }) =>
        method === "POST" && path === "/charts/copy"
          ? json(
              ids.map((id, i) => ({ ...base, id: `New0${i}`, type: "d3-bars", title: id, forkedFrom: id })),
            )
          : undefined,
    ]);
  const copies = (a: ReturnType<typeof copyApi>) => a.calls.filter((c) => c.path === "/charts/copy").length;

  it("copy_chart asks before copying more than 5 charts", async () => {
    const a = copyApi();
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "decline" };
    });
    const res = await session.call("copy_chart", { chart_ids: ids });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Nothing copied.");
    expect(dialogs[0]).toContain("6 charts");
    expect(copies(a)).toBe(0);
  });

  it("copy_chart copies more than 5 charts with user_confirmed, and up to 5 without", async () => {
    const a = copyApi();
    session = await connect(a);
    expect((await session.call("copy_chart", { chart_ids: ids })).isError).toBe(true);
    expect(copies(a)).toBe(0);
    expect((await session.call("copy_chart", { chart_ids: ids, user_confirmed: true })).isError).toBeFalsy();
    expect((await session.call("copy_chart", { chart_ids: ids.slice(0, 5) })).isError).toBeFalsy();
    expect(copies(a)).toBe(2);
  });

  it("copy_folder asks before copying a folder with more than 5 charts", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/folders/7"
          ? json({ id: 7, name: "Big", charts: ids.map((id) => ({ id })), children: [] })
          : undefined,
      ({ path }) => (path === "/folders" ? json({ list: [] }) : undefined),
      ({ method, path }) =>
        method === "POST" && path === "/folders/copy" ? new Response(null, { status: 204 }) : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("copy_folder", { folder_id: 7 });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("6 charts");
    expect(api.calls.some((c) => c.path === "/folders/copy")).toBe(false);
    const ok = await session.call("copy_folder", { folder_id: 7, user_confirmed: true });
    expect(ok.isError).toBeFalsy();
    expect(api.calls.some((c) => c.path === "/folders/copy")).toBe(true);
  });
});
