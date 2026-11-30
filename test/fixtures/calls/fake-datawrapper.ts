/**
 * A stateful fake of the Datawrapper API for the payload snapshot tests: charts with metadata and
 * data, basemaps with region keys, and the OpenStreetMap lookup behind boundary markers.
 *
 * It answers like Datawrapper where the server reads the answer back: POST /charts returns the new
 * chart with Datawrapper's generic metadata defaults (the visualization defaults are added by the
 * editor, not by the API), PATCH is a JSON merge patch, data uploads are stored and returned by
 * GET …/data. Every request is recorded with its query string; a request no route answers is
 * listed in `unhandled`, so a test can fail on it.
 */
import { applyMergePatch } from "../../../src/metadata/merge.js";
import { type FakeApi, fakeApi, json } from "../../helpers.js";

export interface RecordedRequest {
  method: string;
  path: string;
  /** Query string without the leading "?", empty when there is none. */
  query: string;
  body: string;
}

export interface FakeDatawrapper {
  api: FakeApi;
  /** Every request in the order it arrived. */
  requests: RecordedRequest[];
  /** "METHOD path" of requests that no route answered. */
  unhandled: string[];
}

type StoredChart = Record<string, unknown> & { id: string; metadata: Record<string, unknown> };

/** What Datawrapper stores for a chart created through the API before any setting is made. */
const NEW_CHART_METADATA = {
  data: { changes: [], transpose: false, "vertical-header": true, "horizontal-header": true },
  describe: {
    "source-name": "",
    "source-url": "",
    intro: "",
    byline: "",
    "aria-description": "",
    "number-format": "-",
    "number-divisor": 0,
    "number-append": "",
    "number-prepend": "",
  },
  visualize: {
    "dark-mode-invert": true,
    "highlighted-series": [],
    "highlighted-values": [],
    sharing: { enabled: false, auto: true },
  },
  axes: {},
  publish: {
    "embed-width": 600,
    "embed-height": 400,
    blocks: {
      logo: { enabled: false },
      embed: false,
      "download-pdf": false,
      "download-svg": false,
      "get-the-data": true,
      "download-image": false,
    },
  },
  annotate: { notes: "" },
  custom: {},
};

interface Basemap {
  id: string;
  label: string;
  keys: Record<string, string[]>;
}

const EUROPE: [iso: string, english: string, german: string][] = [
  ["AL", "Albania", "Albanien"],
  ["AT", "Austria", "Österreich"],
  ["BA", "Bosnia and Herz.", "Bosnien und Herzegowina"],
  ["BE", "Belgium", "Belgien"],
  ["BG", "Bulgaria", "Bulgarien"],
  ["BY", "Belarus", "Belarus"],
  ["CH", "Switzerland", "Schweiz"],
  ["CY", "Cyprus", "Zypern"],
  ["CZ", "Czechia", "Tschechien"],
  ["DE", "Germany", "Deutschland"],
  ["DK", "Denmark", "Dänemark"],
  ["EE", "Estonia", "Estland"],
  ["ES", "Spain", "Spanien"],
  ["FI", "Finland", "Finnland"],
  ["FR", "France", "Frankreich"],
  ["GB", "United Kingdom", "Vereinigtes Königreich"],
  ["GR", "Greece", "Griechenland"],
  ["HR", "Croatia", "Kroatien"],
  ["HU", "Hungary", "Ungarn"],
  ["IE", "Ireland", "Irland"],
  ["IS", "Iceland", "Island"],
  ["IT", "Italy", "Italien"],
  ["LI", "Liechtenstein", "Liechtenstein"],
  ["LT", "Lithuania", "Litauen"],
  ["LU", "Luxembourg", "Luxemburg"],
  ["LV", "Latvia", "Lettland"],
  ["MD", "Moldova", "Moldau"],
  ["ME", "Montenegro", "Montenegro"],
  ["MK", "North Macedonia", "Nordmazedonien"],
  ["MT", "Malta", "Malta"],
  ["NL", "Netherlands", "Niederlande"],
  ["NO", "Norway", "Norwegen"],
  ["PL", "Poland", "Polen"],
  ["PT", "Portugal", "Portugal"],
  ["RO", "Romania", "Rumänien"],
  ["RS", "Serbia", "Serbien"],
  ["SE", "Sweden", "Schweden"],
  ["SI", "Slovenia", "Slowenien"],
  ["SK", "Slovakia", "Slowakei"],
  ["TR", "Turkey", "Türkei"],
  ["UA", "Ukraine", "Ukraine"],
  ["XK", "Kosovo", "Kosovo"],
];

const GERMAN_STATES: [ags: string, iso: string, name: string][] = [
  ["01", "DE-SH", "Schleswig-Holstein"],
  ["02", "DE-HH", "Hamburg"],
  ["03", "DE-NI", "Niedersachsen"],
  ["04", "DE-HB", "Bremen"],
  ["05", "DE-NW", "Nordrhein-Westfalen"],
  ["06", "DE-HE", "Hessen"],
  ["07", "DE-RP", "Rheinland-Pfalz"],
  ["08", "DE-BW", "Baden-Württemberg"],
  ["09", "DE-BY", "Bayern"],
  ["10", "DE-SL", "Saarland"],
  ["11", "DE-BE", "Berlin"],
  ["12", "DE-BB", "Brandenburg"],
  ["13", "DE-MV", "Mecklenburg-Vorpommern"],
  ["14", "DE-SN", "Sachsen"],
  ["15", "DE-ST", "Sachsen-Anhalt"],
  ["16", "DE-TH", "Thüringen"],
];

const WORLD: [iso3: string, iso2: string, name: string][] = [
  ["ARG", "AR", "Argentina"],
  ["AUS", "AU", "Australia"],
  ["BRA", "BR", "Brazil"],
  ["CAN", "CA", "Canada"],
  ["CHN", "CN", "China"],
  ["DEU", "DE", "Germany"],
  ["EGY", "EG", "Egypt"],
  ["ESP", "ES", "Spain"],
  ["FRA", "FR", "France"],
  ["GBR", "GB", "United Kingdom"],
  ["IDN", "ID", "Indonesia"],
  ["IND", "IN", "India"],
  ["ITA", "IT", "Italy"],
  ["JPN", "JP", "Japan"],
  ["KOR", "KR", "South Korea"],
  ["MEX", "MX", "Mexico"],
  ["NGA", "NG", "Nigeria"],
  ["PAK", "PK", "Pakistan"],
  ["RUS", "RU", "Russia"],
  ["TUR", "TR", "Turkey"],
  ["USA", "US", "United States"],
  ["ZAF", "ZA", "South Africa"],
];

const column = <T extends unknown[]>(rows: T[], i: number) => rows.map((r) => String(r[i]));

/**
 * A few basemaps with the keys the corpus matches against. Ids and the world keys are
 * Datawrapper's; the other key names and the value lists are fixtures.
 */
export const BASEMAPS: Basemap[] = [
  {
    id: "europe-sovereign-states",
    label: "Europe » Sovereign states",
    keys: { ISO_A2: column(EUROPE, 0), NAME_EN: column(EUROPE, 1), NAME_DE: column(EUROPE, 2) },
  },
  {
    id: "germany-states",
    label: "Germany » States",
    keys: {
      AGS: column(GERMAN_STATES, 0),
      ISO: column(GERMAN_STATES, 1),
      NAME: column(GERMAN_STATES, 2),
    },
  },
  {
    id: "world-2019",
    label: "World",
    keys: { DW_STATE_CODE: column(WORLD, 0), ISO_2: column(WORLD, 1), DW_NAME: column(WORLD, 2) },
  },
];

/** The OpenStreetMap answer for the one boundary marker of the corpus (a simplified outline). */
const NOMINATIM_HITS = [
  {
    osm_type: "relation",
    osm_id: 55764,
    category: "boundary",
    type: "administrative",
    display_name: "Mitte, Berlin, Germany",
    geojson: {
      type: "Polygon",
      coordinates: [
        [
          [13.3015, 52.5277],
          [13.3421, 52.5078],
          [13.3774, 52.4987],
          [13.4294, 52.5075],
          [13.4184, 52.5361],
          [13.3655, 52.5676],
          [13.3015, 52.5277],
        ],
      ],
    },
  },
];

export function fakeDatawrapper(): FakeDatawrapper {
  const charts = new Map<string, StoredChart>();
  const data = new Map<string, { body: string; json: boolean }>();
  const requests: RecordedRequest[] = [];
  const unhandled: string[] = [];
  const noContent = () => new Response(null, { status: 204 });

  const api = fakeApi([
    ({ method, path, query, body }) => {
      requests.push({ method, path, query: query.toString(), body });
      return undefined;
    },
    ({ method, path, body }) => {
      if (method !== "POST" || path !== "/charts") return undefined;
      const sent = JSON.parse(body || "{}") as Record<string, unknown>;
      const id = `snp${String(charts.size + 1).padStart(2, "0")}`;
      const chart: StoredChart = {
        publicId: id,
        theme: "datawrapper",
        language: "en-US",
        folderId: null,
        organizationId: null,
        externalData: null,
        publicVersion: 0,
        publicUrl: null,
        publishedAt: null,
        lastEditStep: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
        lastModifiedAt: "2026-01-01T00:00:00.000Z",
        ...sent,
        id,
        metadata: applyMergePatch(structuredClone(NEW_CHART_METADATA), sent.metadata ?? {}),
      };
      charts.set(id, chart);
      return json(chart, 201);
    },
    ({ method, path, body }) => {
      const m = path.match(/^\/charts\/([A-Za-z0-9]{5})(\/data(\/refresh)?|\/assets\/[^/]+)?$/);
      if (!m) return undefined;
      const chart = charts.get(m[1]!);
      if (!chart) return json({ statusCode: 404, error: "Not Found", message: "Not Found" }, 404);
      const sub = m[2];
      if (!sub) {
        if (method === "GET") return json(chart);
        if (method !== "PATCH") return undefined;
        const next = applyMergePatch(chart, JSON.parse(body || "{}"));
        charts.set(chart.id, next);
        return json(next);
      }
      if (sub === "/data/refresh") return method === "POST" ? noContent() : undefined;
      if (sub.startsWith("/assets/")) return method === "PUT" ? noContent() : undefined;
      if (method === "PUT") {
        data.set(chart.id, { body, json: body.trimStart().startsWith("{") });
        return noContent();
      }
      if (method !== "GET") return undefined;
      const stored = data.get(chart.id);
      return new Response(stored?.body ?? "", {
        status: 200,
        headers: { "content-type": stored?.json ? "application/json" : "text/csv; charset=utf-8" },
      });
    },
    ({ method, path }) => {
      if (method !== "GET" || !path.startsWith("/basemaps")) return undefined;
      if (path === "/basemaps")
        return json(
          BASEMAPS.map((b) => ({
            id: b.id,
            label: b.label,
            keys: Object.keys(b.keys).map((k) => ({ value: k, label: k })),
          })),
        );
      const m = path.match(/^\/basemaps\/([^/]+)\/([^/]+)$/);
      const values = BASEMAPS.find((b) => b.id === m?.[1])?.keys[decodeURIComponent(m?.[2] ?? "")];
      return values ? json({ values }) : json({ message: "Not Found" }, 404);
    },
    ({ method, path, query }) =>
      method === "GET" && path === "/search" && query.has("polygon_geojson")
        ? json(NOMINATIM_HITS)
        : undefined,
    ({ method, path }) => {
      unhandled.push(`${method} ${path}`);
      return undefined;
    },
  ]);
  return { api, requests, unhandled };
}
