/** API robustness against the fake Datawrapper API: region matching, boundaries, body limit. */
import { afterEach, describe, expect, it } from "vitest";
import { buildChart, resolveTypeOrThrow } from "../../src/charts/service.js";
import { loadConfig } from "../../src/config.js";
import { DatawrapperClient } from "../../src/dw/client.js";
import { createHttpApp } from "../../src/http/app.js";
import { matchRegions, SUGGESTION_LIMIT } from "../../src/maps/basemaps.js";
import { connect, fakeApi, json, type Route } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const TOKEN = "test-token-0123456789";

/** A basemap with three keys whose values load slowly; tracks how many loads overlap. */
function basemapRoutes(id: string, names: string[]) {
  const stats = { active: 0, maxActive: 0, loads: 0 };
  const keys = ["name", "iso", "code"];
  const routes: Route[] = [
    ({ path }) =>
      path === "/basemaps"
        ? json([{ id, label: "Test regions", keys: keys.map((k) => ({ value: k, label: k })) }])
        : undefined,
    async ({ path }) => {
      const m = path.match(new RegExp(`^/basemaps/${id}/(\\w+)$`));
      if (!m) return undefined;
      stats.loads++;
      stats.active++;
      stats.maxActive = Math.max(stats.maxActive, stats.active);
      await new Promise((r) => setTimeout(r, 30));
      stats.active--;
      return json({ values: m[1] === "name" ? names : names.map((_, i) => `X${i}`) });
    },
  ];
  return { routes, stats };
}

describe("matchRegions", () => {
  it("loads the key values in parallel and suggests spellings only for the values shown", async () => {
    const names = Array.from({ length: 40 }, (_, i) => `Region ${String.fromCharCode(65 + (i % 26))}${i}`);
    const { routes, stats } = basemapRoutes("par-test", names);
    const api = fakeApi(routes);
    const client = new DatawrapperClient({
      token: TOKEN,
      baseUrl: "https://par.example/v3",
      fetch: api.fetch,
    });
    // Two exact matches, then 30 misspellings (each one letter off a basemap name).
    const input = [names[0]!, names[1]!, ...names.slice(2, 32).map((n) => `${n}x`)];
    const m = await matchRegions(client, "par-test", input);
    expect(stats.loads).toBe(3);
    expect(stats.maxActive).toBe(3);
    expect(m.key).toBe("name");
    expect(m.matched).toBe(2);
    expect(m.unmatched).toHaveLength(30);
    expect(m.unmatched[0]!.suggestions[0]).toBe(names[2]);
    expect(m.unmatched[SUGGESTION_LIMIT - 1]!.suggestions.length).toBeGreaterThan(0);
    expect(m.unmatched[SUGGESTION_LIMIT]!.suggestions).toEqual([]);
  });

  it("reports suggestions through the match_regions tool", async () => {
    const { routes } = basemapRoutes("tool-test", ["Bavaria", "Berlin", "Hamburg"]);
    session = await connect(fakeApi(routes));
    const res = await session.call("match_regions", { basemap: "tool-test", values: ["Bavaria", "Berln"] });
    expect(res.isError).toBeFalsy();
    expect(res.text).toMatch(/1\/2 \(50%\)/);
    expect(res.text).toMatch(/"Berln" → "Berlin"/);
  });
});

describe("boundaries", () => {
  it("looks boundaries up through the client's injected fetch", async () => {
    const api = fakeApi([
      ({ path, query }) =>
        path === "/search" && query.get("q") === "Injectland"
          ? json([
              {
                osm_type: "relation",
                osm_id: 7,
                category: "boundary",
                display_name: "Injectland",
                geojson: {
                  type: "Polygon",
                  coordinates: [
                    [
                      [1, 1],
                      [2, 1],
                      [2, 2],
                      [1, 1],
                    ],
                  ],
                },
              },
            ])
          : undefined,
    ]);
    const client = new DatawrapperClient({ token: TOKEN, fetch: api.fetch });
    const built = await buildChart(
      client,
      resolveTypeOrThrow("locator-map"),
      { markers: [{ type: "boundary", name: "Injectland" }] } as never,
      {},
    );
    expect(api.calls.map((c) => c.path)).toEqual(["/search"]);
    expect(built.notes.join(" ")).toMatch(/Injectland \(OSM relation 7/);
  });
});

describe("/mcp body limit", () => {
  const app = () =>
    createHttpApp(loadConfig({ ...process.env, DATAWRAPPER_API_KEY: TOKEN }), {
      publicUrl: new URL("http://127.0.0.1:3000"),
      noAuth: true,
      mcpBodyLimit: 1024,
    }).app;
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    app().fetch(
      new Request("http://127.0.0.1:3000/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...headers,
        },
        body,
        duplex: "half",
      } as RequestInit),
    );

  it("rejects a larger body with a JSON-RPC error before it reaches the server", async () => {
    const big = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping", params: { pad: "x".repeat(2000) } });
    const res = await post(big);
    expect(res.status).toBe(413);
    const body = (await res.json()) as { error: { message: string } };
    expect(body.error.message).toMatch(/larger than 1 KB/);
  });

  it("also stops a streamed body without content-length", async () => {
    const chunk = new TextEncoder().encode("x".repeat(600));
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(chunk);
        c.enqueue(chunk);
        c.close();
      },
    });
    const res = await post(stream);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("lets normal requests through", async () => {
    const res = await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }));
    expect(res.status).not.toBe(413);
  });
});
