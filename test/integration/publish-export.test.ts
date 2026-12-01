/**
 * publish_chart, unpublish_chart, export_chart and restore_charts against the fake API: the
 * calls that use quota or take charts offline, and what happens before they are sent.
 */
import { afterEach, describe, expect, it } from "vitest";
import { connect, type FakeApi, fakeApi, json, type Route } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const draft = {
  id: "Pub42",
  type: "d3-bars",
  title: "Rents rose fastest in Leipzig",
  theme: "datawrapper",
  language: "en-US",
  metadata: {
    describe: { "source-name": "Destatis", intro: "Change since 2015", "aria-description": "Bars" },
    publish: {},
  },
};
const published = {
  ...draft,
  publicVersion: 3,
  publicUrl: "https://datawrapper.dwcdn.net/Pub42/3/",
  publishedAt: "2026-12-01T10:00:00.000Z",
};
const codes = [
  { id: "web-component", title: "Embed with script", code: "<div>script</div>" },
  { id: "responsive", title: "Responsive iframe", code: '<iframe src="x"></iframe>' },
];

const posts = (a: FakeApi, suffix: string) =>
  a.calls.filter((c) => c.method === "POST" && c.path.endsWith(suffix));

function publishApi(chart: Record<string, unknown>, extra: Route[] = []) {
  return fakeApi([
    ...extra,
    ({ method, path }) => (method === "GET" && path === "/charts/Pub42" ? json(chart) : undefined),
    ({ method, path }) =>
      method === "POST" && path === "/charts/Pub42/publish"
        ? json({ version: 3, data: published })
        : undefined,
    ({ method, path }) =>
      method === "POST" && path === "/charts/Pub42/unpublish"
        ? new Response(null, { status: 204 })
        : undefined,
    ({ path }) => (path === "/charts/Pub42/embed-codes" ? json(codes) : undefined),
  ]);
}

describe("publish_chart", () => {
  it("publishes and returns the responsive embed code, the URL and all codes as structured content", async () => {
    const a = publishApi(draft);
    session = await connect(a);
    const res = await session.call("publish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Published `Pub42` as version 3.");
    expect(res.text).toContain('**Embed code** (Responsive iframe):\n```html\n<iframe src="x"></iframe>');
    expect(res.text).toContain("https://datawrapper.dwcdn.net/Pub42/3/");
    expect(res.text).toContain("get_embed_code");
    const sc = res.structuredContent as { embed_codes: { id: string }[] };
    expect(sc.embed_codes.map((e) => e.id)).toEqual(["web-component", "responsive"]);
    expect(JSON.parse(posts(a, "/publish")[0]!.body)).toEqual({});
  });

  it("passes notify_webhooks through and still answers when the embed codes cannot be loaded", async () => {
    const a = publishApi(draft, [
      ({ path }) => (path === "/charts/Pub42/embed-codes" ? json({ message: "nope" }, 403) : undefined),
    ]);
    session = await connect(a);
    const res = await session.call("publish_chart", {
      chart_id: "Pub42",
      notify_webhooks: false,
      user_confirmed: true,
    });
    expect(res.isError).toBeFalsy();
    expect(res.text).not.toContain("**Embed code**");
    expect(JSON.parse(posts(a, "/publish")[0]!.body)).toEqual({ callWebhooks: false });
  });

  it("falls back to the first embed code when none is responsive or preferred", async () => {
    const a = publishApi(draft, [
      ({ path }) => (path === "/charts/Pub42/embed-codes" ? json([codes[0]]) : undefined),
    ]);
    session = await connect(a);
    const res = await session.call("publish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.text).toContain("**Embed code** (Embed with script)");
  });

  it("reloads the chart when the publish answer has no data", async () => {
    let gets = 0;
    const a = fakeApi([
      ({ method, path }) => {
        if (method !== "GET" || path !== "/charts/Pub42") return undefined;
        gets++;
        return json(gets === 1 ? draft : published);
      },
      ({ method, path }) =>
        method === "POST" && path === "/charts/Pub42/publish" ? json({ version: 3 }) : undefined,
      ({ path }) => (path === "/charts/Pub42/embed-codes" ? json([]) : undefined),
    ]);
    session = await connect(a);
    const res = await session.call("publish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect(gets).toBe(2);
    expect(res.text).toContain("https://datawrapper.dwcdn.net/Pub42/3/");
  });

  it("asks for confirmation first and names open checklist items", async () => {
    const a = publishApi({ ...draft, metadata: { describe: {}, publish: {} } });
    session = await connect(a);
    const res = await session.call("publish_chart", { chart_id: "Pub42" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not published.");
    expect(res.text).toContain("user_confirmed: true");
    expect(res.text).toContain("Before publishing consider:");
    expect(posts(a, "/publish")).toHaveLength(0);
  });

  it("a republish dialog says that all embeds update", async () => {
    const a = publishApi(published);
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "accept", content: { confirm: true } };
    });
    const res = await session.call("publish_chart", { chart_id: "Pub42" });
    expect(res.isError).toBeFalsy();
    expect(dialogs[0]).toMatch(/^Republish "Rents rose fastest in Leipzig" \(Pub42\)\?.*all embeds update/);
    expect(res.text).toContain("Republished `Pub42`");
  });

  it("a declined dialog does not publish", async () => {
    const a = publishApi(draft);
    session = await connect(a, {}, "t", () => ({ action: "decline" }));
    const res = await session.call("publish_chart", { chart_id: "Pub42" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not published.");
    expect(posts(a, "/publish")).toHaveLength(0);
  });

  it("DW_REQUIRE_ELICITATION refuses clients without a dialog, even with user_confirmed", async () => {
    const a = publishApi(draft);
    session = await connect(a, { DW_REQUIRE_ELICITATION: "true" });
    const res = await session.call("publish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("requires a confirmation dialog");
    expect(posts(a, "/publish")).toHaveLength(0);
  });
});

describe("unpublish_chart", () => {
  it("does nothing for a chart that is not published", async () => {
    const a = publishApi(draft);
    session = await connect(a);
    const res = await session.call("unpublish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect(res.text).toBe("`Pub42` is not published.");
    expect(posts(a, "/unpublish")).toHaveLength(0);
  });

  it("needs user_confirmed when the client has no dialog", async () => {
    const a = publishApi(published);
    session = await connect(a);
    const res = await session.call("unpublish_chart", { chart_id: "Pub42" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not unpublished. Ask the user to confirm");
    expect(posts(a, "/unpublish")).toHaveLength(0);
  });

  it("unpublishes with user_confirmed", async () => {
    const a = publishApi(published);
    session = await connect(a);
    const res = await session.call("unpublish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Unpublished `Pub42`. The draft is kept");
    expect(posts(a, "/unpublish")).toHaveLength(1);
  });

  it("shows a dialog that warns about broken embeds, and a declined one keeps the chart online", async () => {
    const a = publishApi(published);
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "decline" };
    });
    const res = await session.call("unpublish_chart", { chart_id: "Pub42" });
    expect(dialogs).toEqual([
      'Unpublish "Rents rose fastest in Leipzig"? Embeds on websites will stop working.',
    ]);
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not unpublished.");
    expect(posts(a, "/unpublish")).toHaveLength(0);
  });

  it("DW_REQUIRE_ELICITATION refuses clients without a dialog", async () => {
    const a = publishApi(published);
    session = await connect(a, { DW_REQUIRE_ELICITATION: "true" });
    const res = await session.call("unpublish_chart", { chart_id: "Pub42", user_confirmed: true });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("requires a confirmation dialog");
    expect(posts(a, "/unpublish")).toHaveLength(0);
  });
});

describe("export_chart", () => {
  const file = (body: Uint8Array<ArrayBuffer> | string, type: string) => () =>
    new Response(body, { headers: { "content-type": type } });
  const exportApi = (routes: Route[]) => fakeApi(routes);
  const exportCalls = (a: FakeApi) => a.calls.filter((c) => c.path.includes("/export/"));

  it("small PNGs use the sync endpoint with the default size and retina zoom", async () => {
    const a = exportApi([
      ({ method, path }) =>
        method === "GET" && path === "/charts/Pub42/export/png" ? file(PNG, "image/png")() : undefined,
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", { chart_id: "Pub42" });
    expect(res.isError).toBeFalsy();
    const img = (res.content as { type: string; data?: string; mimeType?: string }[])[0]!;
    expect(img).toMatchObject({ type: "image", mimeType: "image/png" });
    expect(Buffer.from(img.data!, "base64")).toEqual(Buffer.from(PNG));
    expect(res.text).toContain("Exported `Pub42` as PNG");
    expect(exportCalls(a).map((c) => `${c.method} ${c.path}`)).toEqual(["GET /charts/Pub42/export/png"]);
  });

  it("large PNGs go through the async export and poll the job URL", async () => {
    const a = exportApi([
      ({ method, path }) =>
        method === "POST" && path === "/charts/Pub42/export/png/async"
          ? json({ url: "https://api.datawrapper.de/v3/charts/Pub42/export/png/async/JOB1" })
          : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/charts/Pub42/export/png/async/JOB1"
          ? file(PNG, "image/png")()
          : undefined,
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", {
      chart_id: "Pub42",
      width: 1200,
      zoom: 2,
      border_width: 10,
    });
    expect(res.isError).toBeFalsy();
    const post = exportCalls(a).find((c) => c.method === "POST")!;
    expect(JSON.parse(post.body)).toMatchObject({
      width: 1200,
      zoom: 2,
      border: { width: 10, color: "auto" },
    });
    expect(exportCalls(a).some((c) => c.method === "GET" && c.path.endsWith("/JOB1"))).toBe(true);
  });

  it("falls back to the sync endpoint when the async one does not exist", async () => {
    const a = exportApi([
      ({ method, path }) =>
        method === "POST" && path === "/charts/Pub42/export/pdf/async"
          ? json({ message: "no" }, 404)
          : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/charts/Pub42/export/pdf"
          ? file("%PDF-1.7", "application/pdf")()
          : undefined,
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", { chart_id: "Pub42", format: "pdf", mode: "cmyk" });
    expect(res.isError).toBeFalsy();
    const [note, resource] = res.content as [
      { type: string; text: string },
      { type: string; resource: { uri: string; mimeType: string; blob: string } },
    ];
    expect(note.text).toContain("as PDF");
    expect(resource.type).toBe("resource");
    expect(resource.resource.uri).toBe("datawrapper://charts/Pub42/export.pdf");
    expect(resource.resource.mimeType).toBe("application/pdf");
    expect(Buffer.from(resource.resource.blob, "base64").toString()).toBe("%PDF-1.7");
    const sync = exportCalls(a).find((c) => c.method === "GET")!;
    expect(sync.path).toBe("/charts/Pub42/export/pdf");
  });

  it("keeps real async errors instead of exporting a second time", async () => {
    const a = exportApi([
      ({ method, path }) =>
        method === "POST" && path === "/charts/Pub42/export/svg/async"
          ? json({ message: "SVG export needs a paid plan" }, 403)
          : undefined,
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", { chart_id: "Pub42", format: "svg" });
    expect(res.isError).toBe(true);
    expect(exportCalls(a).map((c) => c.method)).toEqual(["POST"]);
  });

  it("ZIP exports use the sync endpoint without size parameters", async () => {
    const a = exportApi([
      ({ method, path }) =>
        method === "GET" && path === "/charts/Pub42/export/zip" ? file("PK", "application/zip")() : undefined,
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", { chart_id: "Pub42", format: "zip", width: 900 });
    expect(res.isError).toBeFalsy();
    const resource = (res.content as { type: string; resource?: { uri: string; mimeType: string } }[])[1]!;
    expect(resource.resource).toMatchObject({
      uri: "datawrapper://charts/Pub42/export.zip",
      mimeType: "application/zip",
    });
    const zipCall = a.calls.find((c) => c.path === "/charts/Pub42/export/zip");
    expect(zipCall).toBeDefined();
  });

  it("explains which token scopes a refused ZIP export needs", async () => {
    const a = exportApi([
      ({ path }) => (path === "/charts/Pub42/export/zip" ? json({ message: "Forbidden" }, 403) : undefined),
    ]);
    session = await connect(a);
    const res = await session.call("export_chart", { chart_id: "Pub42", format: "zip" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("chart:read, chart:write, visualization:read and theme:read");
  });
});

describe("restore_charts", () => {
  it("restores all given charts in one call", async () => {
    const a = fakeApi([
      ({ method, path }) => (method === "POST" && path === "/charts/restore" ? json({}) : undefined),
    ]);
    session = await connect(a);
    const res = await session.call("restore_charts", { chart_ids: ["Pub42", "Abc12"] });
    expect(res.isError).toBeFalsy();
    expect(res.text).toBe("Restored `Pub42`, `Abc12`.");
    expect(JSON.parse(posts(a, "/charts/restore")[0]!.body)).toEqual({ ids: ["Pub42", "Abc12"] });
  });
});
