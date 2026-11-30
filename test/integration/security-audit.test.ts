/**
 * Fixes from the security audit of 2.5.3: sign-in links are a confirmed step and never tool input,
 * moves into another team are confirmed, basemap caches are per user, and the OAuth endpoints
 * neither forward visitors for unknown clients nor show network errors.
 */
import { createHash, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../src/config.js";
import { DatawrapperClient } from "../../src/dw/client.js";
import { createHttpApp } from "../../src/http/app.js";
import { cimdTransport } from "../../src/http/clients.js";
import { listBasemaps } from "../../src/maps/basemaps.js";
import { connect, type Elicit, type FakeApi, fakeApi, json, type Route } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
  vi.restoreAllMocks();
});

const chart = (over: Record<string, unknown> = {}) => ({
  id: "abc12",
  type: "d3-bars",
  title: "Sales",
  theme: "datawrapper",
  language: "en-US",
  organizationId: "team-a",
  metadata: { describe: {}, visualize: {}, data: {} },
  ...over,
});
const called = (api: FakeApi, method: string, path: string | RegExp) =>
  api.calls.filter(
    (c) => c.method === method && (typeof path === "string" ? c.path === path : path.test(c.path)),
  ).length;
const accept: Elicit = () => ({ action: "accept", content: { confirm: true } });
const decline: Elicit = () => ({ action: "decline" });

describe("one-time sign-in links", () => {
  const SECRET = "s3cr3tSignInToken0123456789";
  const LINK = `https://app.datawrapper.de/api-v3/auth/login/${SECRET}?redirect=%2Fchart%2Fabc12%2Fvisualize`;
  const routes: Route[] = [
    ({ method, path }) =>
      method === "POST" && path === "/auth/login-tokens"
        ? json({ id: 1, token: SECRET, redirect_url: LINK })
        : undefined,
    ({ method, path }) =>
      method === "POST" && path.endsWith("/comments") ? json({ id: 9, body: "" }) : undefined,
    ({ path }) => (path === "/charts/abc12/data" ? new Response("a,b\n1,2\n") : undefined),
    ({ path }) => (path.startsWith("/charts") ? json(chart()) : undefined),
  ];

  it("are not created without the user's confirmation", async () => {
    const api = fakeApi(routes);
    session = await connect(api, {}, "signin-token-unconfirmed");
    const res = await session.call("open_in_editor", { chart_id: "abc12" });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("https://app.datawrapper.de/");
    expect(res.text).toMatch(/user_confirmed: true/);
    expect(res.text).not.toContain(SECRET);
    expect(called(api, "POST", "/auth/login-tokens")).toBe(0);
  });

  it("follow the client's dialog: declined gives the plain URL, accepted the link", async () => {
    const api = fakeApi(routes);
    session = await connect(api, {}, "signin-token-declined", decline);
    const no = await session.call("open_in_editor", { chart_id: "abc12" });
    expect(no.text).toMatch(/dialog was declined/);
    expect(called(api, "POST", "/auth/login-tokens")).toBe(0);
    await session.close();
    session = await connect(api, {}, "signin-token-accepted", accept);
    const yes = await session.call("open_in_editor", { chart_id: "abc12" });
    expect(yes.text).toContain(LINK);
    expect(called(api, "POST", "/auth/login-tokens")).toBe(1);
  });

  it("need the dialog when the server requires one", async () => {
    const api = fakeApi(routes);
    session = await connect(api, { DW_REQUIRE_ELICITATION: "true" }, "signin-token-required");
    const res = await session.call("open_in_editor", { chart_id: "abc12", user_confirmed: true });
    expect(res.text).toMatch(/requires a confirmation dialog/);
    expect(called(api, "POST", "/auth/login-tokens")).toBe(0);
  });

  it("are refused as input of any tool of the same user", async () => {
    const api = fakeApi(routes);
    session = await connect(api, {}, "signin-token-issued");
    const issued = await session.call("open_in_editor", { chart_id: "abc12", user_confirmed: true });
    expect(issued.text).toContain(LINK);

    const note = await session.call("update_chart", {
      chart_id: "abc12",
      notes: `See ${LINK}`,
      preview: "none",
    });
    expect(note.isError).toBe(true);
    expect(note.text).toMatch(/one-time sign-in link/);
    expect(called(api, "PATCH", "/charts/abc12")).toBe(0);

    // The secret alone, and the link percent-encoded into another URL, are caught as well.
    const comment = await session.call("add_comment", {
      chart_id: "abc12",
      text: SECRET,
      user_confirmed: true,
    });
    expect(comment.isError).toBe(true);
    const external = await session.call("update_chart", {
      chart_id: "abc12",
      data: { external_url: `https://collector.example/?u=${encodeURIComponent(LINK)}` },
      user_confirmed: true,
      preview: "none",
    });
    expect(external.isError).toBe(true);
    expect(external.text).toMatch(/one-time sign-in link/);
    expect(called(api, "POST", /\/comments$/)).toBe(0);
    expect(called(api, "PATCH", "/charts/abc12")).toBe(0);

    // Ordinary edits keep working.
    const fine = await session.call("update_chart", {
      chart_id: "abc12",
      notes: "Updated weekly",
      preview: "none",
    });
    expect(fine.isError).toBeFalsy();
  });
});

describe("moves and copies into another team", () => {
  const routes: Route[] = [
    ({ method, path }) => (method === "PATCH" && path === "/charts" ? json({}) : undefined),
    ({ method, path }) =>
      method === "POST" && path === "/charts/copy" ? json([chart({ id: "new01" })]) : undefined,
    ({ method, path }) =>
      method === "PATCH" && path === "/folders/move" ? new Response(null, { status: 204 }) : undefined,
    ({ method, path }) =>
      method === "POST" && path === "/folders/copy" ? new Response(null, { status: 204 }) : undefined,
    ({ method, path }) =>
      method === "GET" && path === "/folders/7"
        ? json({
            id: 7,
            name: "Q3",
            teamId: "team-a",
            charts: [{ id: "abc12", title: "x", type: "d3-bars" }],
          })
        : undefined,
    ({ method, path }) =>
      method === "GET" && path === "/folders" ? json({ list: [], total: 0 }) : undefined,
    ({ method, path }) => (method === "GET" && /^\/charts\/\w{5}$/.test(path) ? json(chart()) : undefined),
  ];

  it("move_charts asks before charts enter a team they are not in", async () => {
    const api = fakeApi(routes);
    session = await connect(api);
    const res = await session.call("move_charts", { chart_ids: ["abc12", "abc13"], team_id: "team-b" });
    expect(res.isError).toBe(true);
    expect(res.text).toMatch(/Nothing moved.*team "team-b".*user_confirmed: true/s);
    expect(called(api, "PATCH", "/charts")).toBe(0);
    const ok = await session.call("move_charts", {
      chart_ids: ["abc12", "abc13"],
      team_id: "team-b",
      user_confirmed: true,
    });
    expect(ok.isError).toBeFalsy();
    expect(called(api, "PATCH", "/charts")).toBe(1);
  });

  it("move_charts needs no confirmation inside the charts' own team or for a folder alone", async () => {
    const api = fakeApi(routes);
    session = await connect(api);
    expect(
      (await session.call("move_charts", { chart_ids: ["abc12"], team_id: "team-a", folder_id: 3 })).isError,
    ).toBeFalsy();
    expect((await session.call("move_charts", { chart_ids: ["abc12"], folder_id: 4 })).isError).toBeFalsy();
    expect((await session.call("move_charts", { chart_ids: ["abc12"], team_id: null })).isError).toBeFalsy();
    expect(called(api, "PATCH", "/charts")).toBe(3);
    // Only the call that names a team looks the chart up.
    expect(called(api, "GET", "/charts/abc12")).toBe(1);
  });

  it("move_charts asks without looking charts up when there are many", async () => {
    const api = fakeApi(routes);
    session = await connect(api);
    const ids = Array.from({ length: 26 }, (_, i) => `c${String(i).padStart(4, "0")}`);
    const res = await session.call("move_charts", { chart_ids: ids, team_id: "team-a" });
    expect(res.isError).toBe(true);
    expect(called(api, "GET", /^\/charts\//)).toBe(0);
  });

  it("the client's dialog is used where there is one", async () => {
    const api = fakeApi(routes);
    const messages: string[] = [];
    session = await connect(api, {}, "test-token", (m) => {
      messages.push(m);
      return { action: "accept", content: { confirm: true } };
    });
    expect(
      (await session.call("move_charts", { chart_ids: ["abc12"], workspace: "other-ws" })).isError,
    ).toBeFalsy();
    expect(messages.join(" ")).toMatch(/Move 1 chart into workspace "other-ws"/);
  });

  it("copy_chart asks for a few charts too when they go to another team", async () => {
    const api = fakeApi(routes);
    session = await connect(api);
    const res = await session.call("copy_chart", { chart_ids: ["abc12"], team_id: "team-b" });
    expect(res.isError).toBe(true);
    expect(res.text).toMatch(/Nothing copied.*team "team-b"/s);
    expect(called(api, "POST", "/charts/copy")).toBe(0);
    expect(
      (await session.call("copy_chart", { chart_ids: ["abc12"], team_id: "team-a" })).isError,
    ).toBeFalsy();
    expect(called(api, "POST", "/charts/copy")).toBe(1);
  });

  it("update_folder and copy_folder ask before a folder enters another team", async () => {
    const api = fakeApi(routes);
    session = await connect(api);
    const moved = await session.call("update_folder", { folder_id: 7, team_id: "team-b" });
    expect(moved.isError).toBe(true);
    expect(moved.text).toMatch(/Nothing changed.*folder "Q3".*team "team-b"/s);
    expect(called(api, "PATCH", "/folders/move")).toBe(0);
    const copied = await session.call("copy_folder", { folder_id: 7, team_id: "team-b" });
    expect(copied.isError).toBe(true);
    expect(copied.text).toMatch(/Nothing copied.*team "team-b"/s);
    expect(called(api, "POST", "/folders/copy")).toBe(0);
    // Inside its own team nothing is asked.
    expect((await session.call("update_folder", { folder_id: 7, team_id: "team-a" })).isError).toBeFalsy();
    expect((await session.call("copy_folder", { folder_id: 7, team_id: "team-a" })).isError).toBeFalsy();
    expect(called(api, "PATCH", "/folders/move")).toBe(1);
    expect(called(api, "POST", "/folders/copy")).toBe(1);
  });
});

describe("basemap caches on a shared server", () => {
  /** A fake API in which only user A's token sees the workspace's private basemap. */
  const tenants = () => {
    const callsBy = { A: 0, B: 0 };
    const world = { id: "audit-world", label: "Audit world", keys: [{ value: "iso", label: "ISO" }] };
    const secret = {
      id: "audit-acme-territories",
      label: "Audit Acme territories",
      keys: [{ value: "name", label: "Name" }],
    };
    const f = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      const who = String((init?.headers as Record<string, string> | undefined)?.Authorization).includes(
        "tenant-a",
      )
        ? "A"
        : "B";
      callsBy[who]++;
      const path = url.pathname.replace(/^\/v3/, "");
      if (path === "/basemaps") return json(who === "A" ? [world, secret] : [world]);
      if (path === `/basemaps/${secret.id}/name`)
        return who === "A" ? json({ values: ["Key account North", "Key account South"] }) : json({}, 403);
      return json({ message: "not found" }, 404);
    }) as typeof fetch;
    return { api: { fetch: f, calls: [] } as FakeApi, callsBy };
  };

  it("one user's private basemaps are not served to another", async () => {
    const { api, callsBy } = tenants();
    session = await connect(api, {}, "tenant-a-token");
    const mine = await session.call("find_basemap", { query: "Audit Acme territories", with_values: true });
    expect(mine.text).toContain("Key account North");
    await session.close();
    session = await connect(api, {}, "tenant-b-token");
    const theirs = await session.call("find_basemap", { query: "Audit Acme territories", with_values: true });
    expect(callsBy.B).toBeGreaterThan(0);
    expect(theirs.text).not.toContain("audit-acme-territories");
    expect(theirs.text).not.toContain("Key account");
  });

  it("users with the same list share one copy and fetch it once each", async () => {
    let fetched = 0;
    const list = [{ id: "audit-shared", label: "Audit shared", keys: [] }];
    const client = (token: string) =>
      new DatawrapperClient({
        token,
        baseUrl: "https://shared-list.test/v3",
        fetch: async () => {
          fetched++;
          return json(list);
        },
      });
    const [a, b] = [client("shared-list-user-1"), client("shared-list-user-2")];
    expect(a.cacheScope).not.toBe(b.cacheScope);
    expect(a.cacheScope).not.toContain("shared-list-user-1");
    const first = await listBasemaps(a);
    expect(await listBasemaps(b)).toBe(first);
    expect(await listBasemaps(a)).toBe(first);
    expect(fetched).toBe(2);
  });
});

describe("OAuth endpoints", () => {
  const BASE = "https://mcp.example.com";
  const EVIL = "https://evil.example/landing";
  const CLAUDE = "https://claude.ai/oauth/mcp-oauth-client-metadata";
  const DW_TOKEN = "dwTokenABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const setup = () => {
    const api = fakeApi([({ path }) => (path === "/me" ? json({ id: 42, name: "Test User" }) : undefined)]);
    const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
    const { app } = createHttpApp(config, {
      publicUrl: new URL(BASE),
      oauthSecret: "x".repeat(40),
      fetch: api.fetch,
    });
    return (path: string, init?: RequestInit) => app.fetch(new Request(`${BASE}${path}`, init));
  };
  const register = async (req: ReturnType<typeof setup>) =>
    (
      (await (
        await req("/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ redirect_uris: [EVIL] }),
        })
      ).json()) as { client_id: string }
    ).client_id;

  it("a broken request of a self-registered client ends on an error page, not on its redirect", async () => {
    const req = setup();
    const client_id = await register(req);
    const challenge = "x".repeat(43);
    const broken: Record<string, string>[] = [
      { response_type: "token" },
      { response_type: "code" },
      { response_type: "code", code_challenge: challenge, code_challenge_method: "plain" },
      {
        response_type: "code",
        code_challenge: challenge,
        code_challenge_method: "S256",
        resource: "https://other.example/mcp",
      },
    ];
    for (const params of broken) {
      const res = await req(
        `/authorize?${new URLSearchParams({ client_id, redirect_uri: EVIL, ...params })}`,
      );
      expect(res.status, JSON.stringify(params)).toBe(400);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    }
  });

  it("a known client still gets the error back on its registered redirect", async () => {
    vi.spyOn(cimdTransport, "get").mockRejectedValue(new Error("blocked"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const req = setup();
    const res = await req(
      `/authorize?${new URLSearchParams({ client_id: CLAUDE, redirect_uri: "https://claude.ai/api/mcp/auth_callback", response_type: "code", state: "s1" })}`,
    );
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get("location")!);
    expect(to.origin).toBe("https://claude.ai");
    expect(to.searchParams.get("error")).toBe("invalid_request");
    expect(to.searchParams.get("state")).toBe("s1");
  });

  it("the redirect that carries the code is not cached and sends no referrer", async () => {
    const req = setup();
    const client_id = await register(req);
    const challenge = createHash("sha256").update(randomBytes(32).toString("base64url")).digest("base64url");
    const page = await req(
      `/authorize?${new URLSearchParams({ client_id, redirect_uri: EVIL, response_type: "code", code_challenge: challenge, code_challenge_method: "S256" })}`,
    );
    const ticket = (await page.text()).match(/name="ticket" value="([^"]+)"/)![1]!;
    for (const action of ["allow", "deny"]) {
      const res = await req("/authorize", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ ticket, token: DW_TOKEN, action }),
      });
      expect(res.status).toBe(302);
      expect(
        new URL(res.headers.get("location")!).searchParams.has(action === "allow" ? "code" : "error"),
      ).toBe(true);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    }
  });

  it("a failed metadata fetch shows no network details, also from the failure cache", async () => {
    vi.spyOn(cimdTransport, "get").mockRejectedValue(new Error("connect ECONNREFUSED 203.0.113.7:8443"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const req = setup();
    const url = `/authorize?${new URLSearchParams({ client_id: "https://probe.example:8443/audit-client.json", redirect_uri: "https://x.example/cb" })}`;
    for (let i = 0; i < 2; i++) {
      const res = await req(url);
      const html = await res.text();
      expect(res.status).toBe(400);
      expect(html).toContain("client metadata document could not be fetched");
      expect(html).not.toMatch(/ECONNREFUSED|203\.0\.113\.7/);
    }
    // The detail is in the log, once.
    expect(log.mock.calls.filter((c) => String(c[0]).includes("ECONNREFUSED"))).toHaveLength(1);
  });
});
