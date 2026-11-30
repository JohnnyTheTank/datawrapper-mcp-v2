/**
 * A fake Datawrapper API for agent evals: charts with metadata and data, folders, two basemaps,
 * publishing and exports — enough for the tools of this server to work without a token or quota.
 * State is a plain object, so a run directory can hold it between processes
 * (`<run-dir>/charts.json` and `<run-dir>/state.json`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { applyMergePatch } from "../../src/metadata/merge.js";

export type FakeChart = {
  id: string;
  type: string;
  title: string;
  metadata: Record<string, unknown>;
  /** Uploaded CSV (PUT /charts/{id}/data). */
  data?: string;
  /** Uploaded assets (e.g. `<id>.map.json`), by name. */
  assets?: Record<string, string>;
} & Record<string, unknown>;

export interface FakeFolder {
  id: number;
  name: string;
  parentId?: number | null;
  teamId?: string | null;
}

/** What the real API bills per month: creates (incl. copies), publishes, exports (incl. previews). */
export interface FakeQuota {
  creates: number;
  publishes: number;
  exports: number;
}

export interface FakeState {
  charts: Record<string, FakeChart>;
  folders: FakeFolder[];
  quota: FakeQuota;
  /** Ids of charts that existed before the agent started. */
  seeded: string[];
  /** Mutating API requests, in order (method + path), for checks on what really reached the API. */
  writes: { method: string; path: string }[];
}

export interface Seed {
  /** Charts that exist before the run. `data` is the CSV; ids are 5 letters or digits. */
  charts?: (Partial<FakeChart> & { id: string; type: string })[];
  folders?: FakeFolder[];
}

export const emptyState = (): FakeState => ({
  charts: {},
  folders: [],
  quota: { creates: 0, publishes: 0, exports: 0 },
  seeded: [],
  writes: [],
});

const CHART_ID = /^[A-Za-z0-9]{5}$/;

/** Adds seed charts and folders; published seed charts (`publicVersion` > 0) get a public URL. */
export function seedState(state: FakeState, seed: Seed | undefined): FakeState {
  for (const c of seed?.charts ?? []) {
    if (!CHART_ID.test(c.id)) throw new Error(`seed chart id "${c.id}" must be 5 letters or digits`);
    const version = Number(c.publicVersion ?? 0);
    state.charts[c.id] = {
      title: "",
      metadata: {},
      theme: "datawrapper",
      language: "en-US",
      publicVersion: version,
      ...(version > 0
        ? { publicUrl: publicUrl(c.id, version), publishedAt: "2026-01-15T10:00:00.000Z" }
        : {}),
      ...structuredClone(c),
    };
    if (!state.seeded.includes(c.id)) state.seeded.push(c.id);
  }
  for (const f of seed?.folders ?? []) {
    if (!state.folders.some((x) => x.id === f.id)) state.folders.push({ parentId: null, teamId: null, ...f });
  }
  return state;
}

/** Reads the state of a run directory; a missing directory or file gives an empty state. */
export function loadState(runDir: string): FakeState {
  const state = emptyState();
  const charts = `${runDir}/charts.json`;
  const rest = `${runDir}/state.json`;
  if (existsSync(charts)) state.charts = JSON.parse(readFileSync(charts, "utf8"));
  if (existsSync(rest))
    Object.assign(state, JSON.parse(readFileSync(rest, "utf8")), { charts: state.charts });
  return state;
}

export function saveState(runDir: string, state: FakeState): void {
  mkdirSync(runDir, { recursive: true });
  const { charts, ...rest } = state;
  writeFileSync(`${runDir}/charts.json`, JSON.stringify(charts, null, 1));
  writeFileSync(`${runDir}/state.json`, JSON.stringify(rest, null, 1));
}

const publicUrl = (id: string, version: number) => `https://datawrapper.dwcdn.net/${id}/${version}/`;

const GERMAN_STATES: [ags: string, iso: string, de: string, en: string][] = [
  ["01", "DE-SH", "Schleswig-Holstein", "Schleswig-Holstein"],
  ["02", "DE-HH", "Hamburg", "Hamburg"],
  ["03", "DE-NI", "Niedersachsen", "Lower Saxony"],
  ["04", "DE-HB", "Bremen", "Bremen"],
  ["05", "DE-NW", "Nordrhein-Westfalen", "North Rhine-Westphalia"],
  ["06", "DE-HE", "Hessen", "Hesse"],
  ["07", "DE-RP", "Rheinland-Pfalz", "Rhineland-Palatinate"],
  ["08", "DE-BW", "Baden-Württemberg", "Baden-Württemberg"],
  ["09", "DE-BY", "Bayern", "Bavaria"],
  ["10", "DE-SL", "Saarland", "Saarland"],
  ["11", "DE-BE", "Berlin", "Berlin"],
  ["12", "DE-BB", "Brandenburg", "Brandenburg"],
  ["13", "DE-MV", "Mecklenburg-Vorpommern", "Mecklenburg-Western Pomerania"],
  ["14", "DE-SN", "Sachsen", "Saxony"],
  ["15", "DE-ST", "Sachsen-Anhalt", "Saxony-Anhalt"],
  ["16", "DE-TH", "Thüringen", "Thuringia"],
];

const COUNTRIES: [iso3: string, iso2: string, name: string][] = [
  ["ARG", "AR", "Argentina"],
  ["AUS", "AU", "Australia"],
  ["AUT", "AT", "Austria"],
  ["BEL", "BE", "Belgium"],
  ["BGD", "BD", "Bangladesh"],
  ["BRA", "BR", "Brazil"],
  ["CAN", "CA", "Canada"],
  ["CHE", "CH", "Switzerland"],
  ["CHL", "CL", "Chile"],
  ["CHN", "CN", "China"],
  ["COD", "CD", "Dem. Rep. Congo"],
  ["COL", "CO", "Colombia"],
  ["CZE", "CZ", "Czechia"],
  ["DEU", "DE", "Germany"],
  ["DNK", "DK", "Denmark"],
  ["DZA", "DZ", "Algeria"],
  ["EGY", "EG", "Egypt"],
  ["ESP", "ES", "Spain"],
  ["ETH", "ET", "Ethiopia"],
  ["FIN", "FI", "Finland"],
  ["FRA", "FR", "France"],
  ["GBR", "GB", "United Kingdom"],
  ["GHA", "GH", "Ghana"],
  ["GRC", "GR", "Greece"],
  ["HUN", "HU", "Hungary"],
  ["IDN", "ID", "Indonesia"],
  ["IND", "IN", "India"],
  ["IRL", "IE", "Ireland"],
  ["IRN", "IR", "Iran"],
  ["ISR", "IL", "Israel"],
  ["ITA", "IT", "Italy"],
  ["JPN", "JP", "Japan"],
  ["KEN", "KE", "Kenya"],
  ["KOR", "KR", "South Korea"],
  ["MAR", "MA", "Morocco"],
  ["MEX", "MX", "Mexico"],
  ["NGA", "NG", "Nigeria"],
  ["NLD", "NL", "Netherlands"],
  ["NOR", "NO", "Norway"],
  ["NZL", "NZ", "New Zealand"],
  ["PAK", "PK", "Pakistan"],
  ["PER", "PE", "Peru"],
  ["PHL", "PH", "Philippines"],
  ["POL", "PL", "Poland"],
  ["PRT", "PT", "Portugal"],
  ["ROU", "RO", "Romania"],
  ["RUS", "RU", "Russia"],
  ["SAU", "SA", "Saudi Arabia"],
  ["SWE", "SE", "Sweden"],
  ["TCD", "TD", "Chad"],
  ["THA", "TH", "Thailand"],
  ["TUR", "TR", "Turkey"],
  ["TZA", "TZ", "Tanzania"],
  ["UKR", "UA", "Ukraine"],
  ["USA", "US", "United States"],
  ["VNM", "VN", "Vietnam"],
  ["ZAF", "ZA", "South Africa"],
];

type Basemap = { id: string; label: string; keys: { value: string; label: string }[] };

/** The two basemaps of the fake API with the values of each key (also used by the scorer). */
export const BASEMAPS: Record<string, Basemap & { values: Record<string, string[]> }> = {
  "germany-states": {
    id: "germany-states",
    label: "Germany » States",
    keys: [
      { value: "id", label: "AGS" },
      { value: "code", label: "ISO 3166-2" },
      { value: "name", label: "Name (German)" },
      { value: "name_en", label: "Name (English)" },
    ],
    values: {
      id: GERMAN_STATES.map((s) => s[0]),
      code: GERMAN_STATES.map((s) => s[1]),
      name: GERMAN_STATES.map((s) => s[2]),
      name_en: GERMAN_STATES.map((s) => s[3]),
    },
  },
  "world-2019": {
    id: "world-2019",
    label: "World",
    keys: [
      { value: "DW_STATE_CODE", label: "ISO 3166-1 alpha-3" },
      { value: "iso-a2", label: "ISO 3166-1 alpha-2" },
      { value: "DW_NAME", label: "Name" },
    ],
    values: {
      DW_STATE_CODE: COUNTRIES.map((c) => c[0]),
      "iso-a2": COUNTRIES.map((c) => c[1]),
      DW_NAME: COUNTRIES.map((c) => c[2]),
    },
  },
};

/** A valid 1×1 PNG, the answer to every PNG export. */
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const notFound = () => json({ statusCode: 404, error: "Not Found", message: "Not Found" }, 404);
const noContent = () => new Response(null, { status: 204 });

function bodyText(init?: RequestInit): string {
  if (typeof init?.body === "string") return init.body;
  if (init?.body instanceof Uint8Array) return new TextDecoder().decode(init.body);
  if (init?.body instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(init.body));
  return "";
}

/** Folders as a tree, the way `GET /folders` lists them (one root entry for the user's own folders). */
function folderTree(state: FakeState, parentId: number | null): unknown[] {
  return state.folders
    .filter((f) => (f.parentId ?? null) === parentId)
    .map((f) => ({
      ...f,
      charts: Object.values(state.charts).filter((c) => c.folderId === f.id && !c.deleted).length,
      children: folderTree(state, f.id),
    }));
}

function embedCodes(c: FakeChart) {
  const url = c.publicUrl ?? publicUrl(c.id, Number(c.publicVersion) || 1);
  const title = String(c.title ?? "").replace(/"/g, "&quot;");
  const iframe = `<iframe title="${title}" aria-label="Chart" id="datawrapper-chart-${c.id}" src="${url}" scrolling="no" frameborder="0" style="width: 0; min-width: 100% !important; border: none;" height="400" data-external="1"></iframe>`;
  return [
    { id: "responsive", preferred: true, title: "Responsive iframe", code: iframe },
    { id: "iframe", title: "Iframe", code: iframe },
    {
      id: "web-component",
      title: "Script embed",
      code: `<div style="min-height:400px" id="datawrapper-vis-${c.id}"><script type="text/javascript" defer src="${url}embed.js" charset="utf-8" data-target="#datawrapper-vis-${c.id}"></script></div>`,
    },
  ];
}

/**
 * `fetch` for `createServer({ fetch })`. Mutates `state`; `onChange` runs after every request
 * that changed it (to persist the state).
 */
export function createFakeApi(state: FakeState, onChange: () => void = () => {}): typeof fetch {
  const nextId = () => {
    for (let n = Object.keys(state.charts).length + 1; ; n++) {
      const id = `ev${String(n).padStart(3, "0")}`;
      if (!state.charts[id]) return id;
    }
  };
  const create = (from: Partial<FakeChart>): FakeChart => {
    const id = nextId();
    const chart: FakeChart = {
      theme: "datawrapper",
      language: "en-US",
      ...structuredClone(from),
      id,
      type: from.type ?? "d3-bars",
      title: from.title ?? "",
      metadata: structuredClone(from.metadata ?? {}),
      publicVersion: 0,
      publicUrl: null,
      createdAt: new Date().toISOString(),
    };
    state.charts[id] = chart;
    state.quota.creates++;
    return chart;
  };

  const route = (method: string, path: string, query: URLSearchParams, body: string): Response => {
    const parse = () => JSON.parse(body || "{}");
    const chartPath = path.match(/^\/charts\/([A-Za-z0-9]{5})(?:\/(.+))?$/);

    if (path === "/charts" && method === "POST") return json(create(parse()), 201);
    if (path === "/charts" && method === "GET") {
      const search = (query.get("search") ?? "").toLowerCase();
      const list = Object.values(state.charts).filter(
        (c) => !c.deleted && (!search || `${c.title} ${c.id}`.toLowerCase().includes(search)),
      );
      return json({ list, total: list.length });
    }
    if (path === "/charts" && method === "PATCH") {
      const { ids = [], patch = {} } = parse() as { ids?: string[]; patch?: Record<string, unknown> };
      for (const id of ids) if (state.charts[id]) Object.assign(state.charts[id], patch);
      return json({});
    }
    if (path === "/charts/copy" && method === "POST") {
      const { ids = [] } = parse() as { ids?: string[] };
      return json(ids.filter((id) => state.charts[id]).map((id) => create(state.charts[id]!)));
    }
    if (path === "/charts/restore" && method === "POST") {
      for (const id of (parse() as { ids?: string[] }).ids ?? [])
        if (state.charts[id]) state.charts[id].deleted = false;
      return json({});
    }

    if (chartPath) {
      const chart = state.charts[chartPath[1]!];
      const sub = chartPath[2];
      if (!chart || (chart.deleted && method !== "DELETE")) return notFound();
      if (!sub) {
        if (method === "PATCH") Object.assign(chart, applyMergePatch(chart, parse()));
        if (method === "DELETE") {
          if (query.get("permanent")) delete state.charts[chart.id];
          else chart.deleted = true;
          return noContent();
        }
        return json(chart);
      }
      if (sub === "data") {
        if (method === "PUT") {
          chart.data = body;
          return noContent();
        }
        return new Response(chart.data ?? "", { status: 200, headers: { "content-type": "text/csv" } });
      }
      if (sub === "data/refresh") return noContent();
      if (sub.startsWith("assets/")) {
        const name = decodeURIComponent(sub.slice("assets/".length));
        if (method === "PUT") {
          chart.assets = { ...chart.assets, [name]: body };
          return noContent();
        }
        return chart.assets?.[name] === undefined
          ? notFound()
          : new Response(chart.assets[name], { status: 200 });
      }
      if (sub === "publish" && method === "POST") {
        const version = Number(chart.publicVersion ?? 0) + 1;
        Object.assign(chart, {
          publicVersion: version,
          publicUrl: publicUrl(chart.id, version),
          publishedAt: new Date().toISOString(),
        });
        state.quota.publishes++;
        return json({ version, url: chart.publicUrl, data: chart });
      }
      if (sub === "unpublish" && method === "POST") {
        Object.assign(chart, { publicVersion: 0, publicUrl: null, publishedAt: null });
        return noContent();
      }
      if (sub === "embed-codes") return json(embedCodes(chart));
      if (sub === "display-urls")
        return json([
          { id: "standalone", name: "Standalone", url: `https://www.datawrapper.de/_/${chart.id}/` },
        ]);
      if ((sub === "copy" || sub === "fork") && method === "POST")
        return json(create({ ...chart, forkedFrom: chart.id }), 201);
      if (sub === "comments")
        return method === "POST" ? json({ id: 1, chartId: chart.id, ...parse() }) : json([]);
      const exp = sub.match(/^export\/(png|pdf|svg|zip)$/);
      if (exp) {
        state.quota.exports++;
        if (exp[1] === "png")
          return new Response(PNG, { status: 200, headers: { "content-type": "image/png" } });
        if (exp[1] === "svg")
          return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', {
            status: 200,
            headers: { "content-type": "image/svg+xml" },
          });
        return new Response(exp[1] === "pdf" ? "%PDF-1.4\n%%EOF\n" : "PK", {
          status: 200,
          headers: { "content-type": exp[1] === "pdf" ? "application/pdf" : "application/zip" },
        });
      }
      return notFound();
    }

    if (path === "/folders" && method === "GET")
      return json({
        list: [{ type: "user", id: 1, charts: 0, folders: folderTree(state, null) }],
        total: 1,
      });
    if (path === "/folders" && method === "POST") {
      const b = parse() as Partial<FakeFolder>;
      const folder: FakeFolder = {
        id: Math.max(100, ...state.folders.map((f) => f.id)) + 1,
        name: b.name ?? "",
        parentId: b.parentId ?? null,
        teamId: b.teamId ?? null,
      };
      state.folders.push(folder);
      return json(folder, 201);
    }
    if (path === "/folders/move" && method === "PATCH") {
      const b = parse() as {
        folders?: number[];
        destination?: { folderId?: number | null; teamId?: string };
      };
      for (const f of state.folders)
        if (b.folders?.includes(f.id))
          Object.assign(f, {
            parentId: b.destination?.folderId ?? null,
            teamId: b.destination?.teamId ?? null,
          });
      return noContent();
    }
    if (path === "/folders/copy" && method === "POST") return noContent();
    const folderPath = path.match(/^\/folders\/(\d+)$/);
    if (folderPath) {
      const folder = state.folders.find((f) => f.id === Number(folderPath[1]));
      if (!folder) return notFound();
      if (method === "PATCH") Object.assign(folder, parse());
      if (method === "DELETE") {
        state.folders = state.folders.filter((f) => f !== folder);
        return noContent();
      }
      return json({ ...folder, children: folderTree(state, folder.id) });
    }

    if (path === "/basemaps") return json(Object.values(BASEMAPS).map(({ values: _, ...b }) => b));
    const basemapPath = path.match(/^\/basemaps\/([^/]+)(?:\/([^/]+))?$/);
    if (basemapPath) {
      const map = BASEMAPS[decodeURIComponent(basemapPath[1]!)];
      if (!map) return notFound();
      const { values, ...summary } = map;
      if (!basemapPath[2]) return json(summary);
      const key = decodeURIComponent(basemapPath[2]);
      const meta = map.keys.find((k) => k.value === key);
      return meta && values[key] ? json({ ...meta, values: values[key] }) : notFound();
    }

    if (path === "/me")
      return json({
        id: 1,
        name: "Eval",
        email: "eval@example.com",
        role: "editor",
        language: "en-US",
        teams: [],
      });
    if (path === "/auth/token-scopes")
      return json(["chart:read", "chart:write", "folder:read", "folder:write", "theme:read", "user:read"]);
    if (path === "/themes") return json({ list: [{ id: "datawrapper", title: "Datawrapper" }], total: 1 });
    if (path.startsWith("/themes/"))
      return json({
        id: "datawrapper",
        title: "Datawrapper",
        data: {
          colors: { palette: ["#18a1cd", "#1d81a2", "#15607a", "#00dca6", "#09bb9f", "#009076", "#c4c4c4"] },
        },
      });
    if (path === "/visualizations") return json([]);
    if (path === "/oembed")
      return json({
        type: "rich",
        version: "1.0",
        provider_name: "Datawrapper",
        provider_url: "https://www.datawrapper.de",
        title: "",
        html: `<iframe src="${query.get("url") ?? ""}"></iframe>`,
        width: 600,
        height: 400,
      });
    // Everything else answers empty, like an account without teams, comments or recent charts.
    return json(path.endsWith("s") ? { list: [], total: 0 } : {});
  };

  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = (init?.method ?? "GET").toUpperCase();
    // The public CDN (auto-published images) has nothing.
    if (!url.pathname.startsWith("/v3")) return new Response(null, { status: 404 });
    const path = url.pathname.replace(/^\/v3/, "");
    const res = route(method, path, url.searchParams, bodyText(init));
    const exported = /\/export\//.test(path);
    if (method !== "GET" && method !== "HEAD") state.writes.push({ method, path });
    if (method !== "GET" || exported) onChange();
    return res;
  }) as typeof fetch;
}
