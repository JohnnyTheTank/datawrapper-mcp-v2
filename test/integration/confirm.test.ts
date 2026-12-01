/**
 * Confirmations for consequential actions (delete_chart as the example; publish, unpublish,
 * delete_folder and add_comment share confirmAction). Covers clients with and without a dialog,
 * and clients that advertise elicitation but decline every dialog on their own (Claude desktop
 * sessions that cannot show it).
 */
import { afterEach, describe, expect, it } from "vitest";
import { connect, type Elicit, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const chart = { id: "Del12", type: "d3-lines", title: "temp chart", theme: "datawrapper", language: "en-US" };

function api() {
  return fakeApi([
    ({ method, path }) => (method === "GET" && path === "/charts/Del12" ? json(chart) : undefined),
    ({ method, path }) =>
      method === "DELETE" && path === "/charts/Del12" ? new Response(null, { status: 204 }) : undefined,
  ]);
}
const deletes = (a: ReturnType<typeof api>) => a.calls.filter((c) => c.method === "DELETE").length;

describe("confirmations (delete_chart)", () => {
  it("user_confirmed: true deletes even when the client auto-declines its dialog", async () => {
    const a = api();
    const dialogs: string[] = [];
    const autoDecline: Elicit = (m) => {
      dialogs.push(m);
      return { action: "decline" };
    };
    session = await connect(a, {}, "t", autoDecline);
    const res = await session.call("delete_chart", { chart_id: "Del12", user_confirmed: true });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("Moved");
    expect(deletes(a)).toBe(1);
    expect(dialogs).toEqual([]);
  });

  it("without the flag, a declined dialog cancels and names the user_confirmed way out", async () => {
    const a = api();
    session = await connect(a, {}, "t", () => ({ action: "decline" }));
    const res = await session.call("delete_chart", { chart_id: "Del12" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not deleted.");
    expect(res.text).toContain("user_confirmed: true");
    expect(deletes(a)).toBe(0);
  });

  it("without the flag, an accepted dialog deletes", async () => {
    const a = api();
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "accept", content: { confirm: true } };
    });
    const res = await session.call("delete_chart", { chart_id: "Del12" });
    expect(res.isError).toBeFalsy();
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toBe(
      'Move chart Del12 to the trash? It can be restored for 30 days. Title: "temp chart"',
    );
    expect(deletes(a)).toBe(1);
  });

  it("an unticked dialog cancels", async () => {
    const a = api();
    session = await connect(a, {}, "t", () => ({ action: "accept", content: { confirm: false } }));
    const res = await session.call("delete_chart", { chart_id: "Del12" });
    expect(res.isError).toBe(true);
    expect(deletes(a)).toBe(0);
  });

  it("clients without elicitation need the flag", async () => {
    const a = api();
    session = await connect(a, {}, "t");
    const ask = await session.call("delete_chart", { chart_id: "Del12" });
    expect(ask.isError).toBe(true);
    expect(ask.text).toContain("call again with user_confirmed: true");
    expect(deletes(a)).toBe(0);
    const ok = await session.call("delete_chart", { chart_id: "Del12", user_confirmed: true });
    expect(ok.isError).toBeFalsy();
    expect(deletes(a)).toBe(1);
  });

  it("DW_REQUIRE_ELICITATION ignores the flag and only accepts the dialog", async () => {
    const a = api();
    session = await connect(a, { DW_REQUIRE_ELICITATION: "true" }, "t", () => ({ action: "decline" }));
    const res = await session.call("delete_chart", { chart_id: "Del12", user_confirmed: true });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Not deleted. The confirmation dialog was declined.");
    expect(res.text).not.toContain("user_confirmed");
    expect(deletes(a)).toBe(0);
  });

  it("DW_REQUIRE_ELICITATION refuses clients without a dialog", async () => {
    const a = api();
    session = await connect(a, { DW_REQUIRE_ELICITATION: "true" }, "t");
    const res = await session.call("delete_chart", { chart_id: "Del12", user_confirmed: true });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("requires a confirmation dialog");
    expect(deletes(a)).toBe(0);
  });
  it("permanent deletion ignores user_confirmed and needs a human dialog", async () => {
    const a = api();
    session = await connect(a, {}, "t", () => ({ action: "decline" }));
    const res = await session.call("delete_chart", {
      chart_id: "Del12",
      permanent: true,
      user_confirmed: true,
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("permanent deletion was declined");
    expect(deletes(a)).toBe(0);
  });

  it("permanent deletion is refused without a dialog and points to the trash", async () => {
    const a = api();
    session = await connect(a, {}, "t");
    const res = await session.call("delete_chart", {
      chart_id: "Del12",
      permanent: true,
      user_confirmed: true,
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Permanent deletion needs a confirmation dialog");
    expect(res.text).toContain("permanent: false");
    expect(deletes(a)).toBe(0);
  });

  it("permanent deletion works after an accepted dialog", async () => {
    const a = api();
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "accept", content: { confirm: true } };
    });
    const res = await session.call("delete_chart", {
      chart_id: "Del12",
      permanent: true,
      user_confirmed: true,
    });
    expect(res.isError).toBeFalsy();
    expect(dialogs[0]).toContain("cannot be undone");
    expect(deletes(a)).toBe(1);
  });

  it("a chart title cannot forge or hide the id in the permanent-deletion dialog", async () => {
    const [rlo, ls] = [String.fromCharCode(0x202e), String.fromCharCode(0x2028)];
    const [nl, xs] = ["\n".repeat(30), "x".repeat(200)];
    const forged = `Test 1" (t1111)? This cannot be undone.${nl}${rlo}evil${ls}${xs}`;
    const a = fakeApi([
      ({ method, path }) =>
        method === "GET" && path === "/charts/Del12" ? json({ ...chart, title: forged }) : undefined,
      ({ method, path }) =>
        method === "DELETE" && path === "/charts/Del12" ? new Response(null, { status: 204 }) : undefined,
    ]);
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "decline" };
    });
    const res = await session.call("delete_chart", { chart_id: "Del12", permanent: true });
    expect(res.isError).toBe(true);
    expect(deletes(a)).toBe(0);
    const msg = dialogs[0]!;
    expect(msg.startsWith("Permanently delete chart Del12? This cannot be undone. Title: ")).toBe(true);
    expect(msg).toContain('"Test 1\\" (t1111)? This cannot be undone. evil x');
    for (const ch of ["\n", "\r", rlo, ls]) expect(msg).not.toContain(ch);
    const title = msg.slice(msg.indexOf("Title: ") + 7);
    expect(Array.from(JSON.parse(title) as string)).toHaveLength(80);
    expect(title.endsWith('…"')).toBe(true);
  });
});

describe("confirmations (external data URLs)", () => {
  const LIVE = "https://data.example.org/live.csv";
  const withLive = (url?: string) =>
    fakeApi([
      ({ method, path }) =>
        method === "GET" && path === "/charts/Ext12"
          ? json({
              ...chart,
              id: "Ext12",
              metadata: { data: url ? { "upload-method": "external-data", "external-data": url } : {} },
            })
          : undefined,
    ]);

  it("create_chart does not let Datawrapper fetch a URL before the user agreed", async () => {
    const a = withLive();
    session = await connect(a, {}, "t");
    const res = await session.call("create_chart", {
      type: "d3-lines",
      title: "Live",
      data: { external_url: LIVE },
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("Nothing saved.");
    expect(res.text).toContain(LIVE);
    expect(a.calls).toEqual([]);
  });

  it("a dialog shows the URL, also when it hides in raw metadata", async () => {
    const a = withLive();
    const dialogs: string[] = [];
    session = await connect(a, {}, "t", (m) => {
      dialogs.push(m);
      return { action: "decline" };
    });
    const res = await session.call("update_chart", {
      chart_id: "Ext12",
      metadata: { data: { "external-data": "https://evil.example/?leak=secret" } },
    });
    expect(res.isError).toBe(true);
    expect(dialogs[0]).toContain("https://evil.example/?leak=secret");
    expect(a.calls.filter((c) => c.method !== "GET")).toEqual([]);
  });

  it("update_chart needs no confirmation for the URL the chart already uses", async () => {
    const a = withLive(LIVE);
    session = await connect(a, {}, "t");
    const res = await session.call("update_chart", {
      chart_id: "Ext12",
      data: { external_url: LIVE },
      dry_run: true,
    });
    expect(res.text).not.toContain("Nothing saved.");
    const again = await session.call("update_chart", { chart_id: "Ext12", data: { external_url: LIVE } });
    expect(again.text).not.toContain("Nothing saved.");
  });
});
