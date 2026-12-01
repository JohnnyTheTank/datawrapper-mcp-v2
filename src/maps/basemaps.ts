/**
 * Basemap discovery (4,700+ maps) and region-key matching for choropleth/symbol maps.
 */
import { createHash } from "node:crypto";
import type { DatawrapperClient } from "../dw/client.js";
import type { BasemapKeyValues, BasemapSummary } from "../dw/types.js";
import { TtlCache } from "../lib/cache.js";
import { didYouMean, fold, foldCandidates } from "../lib/text.js";

const DAY = 24 * 60 * 60 * 1000;
// Both caches are per user (`client.cacheScope`): a workspace can have private basemaps, so what one
// token may list or read is not handed to another. Users with the same list share one copy of it.
const listCache = new TtlCache<BasemapSummary[]>(DAY, 2000);
const sharedLists = new TtlCache<BasemapSummary[]>(DAY, 50);
/**
 * Region-value lists (municipalities, postal codes) can hold tens of thousands of values each, and
 * every token keeps its own copies, so the cache is limited by estimated heap size, not only count.
 */
export const VALUES_CACHE_BYTES = 32 * 1024 * 1024;
/** Rough heap size of a value list: 2 bytes per JSON character, plus string header and slot per value. */
function valueListBytes(v: BasemapKeyValues | undefined): number {
  const values = v?.values;
  return 2 * (JSON.stringify(v) ?? "").length + 32 * (Array.isArray(values) ? values.length : 0);
}
const valuesCache = new TtlCache<BasemapKeyValues>(DAY, 2000, {
  maxWeight: VALUES_CACHE_BYTES,
  weigh: valueListBytes,
});

/** Multilingual query expansion into the English vocabulary Datawrapper labels use. */
const SYNONYMS: Record<string, string> = {
  deutschland: "germany",
  bundeslaender: "states",
  bundeslander: "states",
  laender: "states",
  lander: "states",
  bundesland: "states",
  landkreise: "districts",
  landkreis: "districts",
  kreise: "districts",
  kreis: "districts",
  stadtkreise: "districts",
  gemeinden: "municipalities",
  gemeinde: "municipalities",
  kommunen: "municipalities",
  wahlkreise: "electoral districts",
  wahlkreis: "electoral districts",
  regierungsbezirke: "administrative regions",
  bezirke: "districts|boroughs",
  stadtteile: "neighborhoods",
  ortsteile: "neighborhoods",
  welt: "world",
  weltkarte: "world",
  laendern: "countries",
  staaten: "countries",
  europa: "europe",
  afrika: "africa",
  asien: "asia",
  amerika: "americas",
  oesterreich: "austria",
  osterreich: "austria",
  schweiz: "switzerland",
  kantone: "cantons",
  frankreich: "france",
  spanien: "spain",
  italien: "italy",
  niederlande: "netherlands",
  belgien: "belgium",
  polen: "poland",
  tschechien: "czech",
  daenemark: "denmark",
  schweden: "sweden",
  norwegen: "norway",
  grossbritannien: "united kingdom",
  england: "united kingdom",
  uk: "united kingdom",
  vereinigtes: "united",
  usa: "usa",
  us: "usa",
  "united states": "usa",
  vereinigte: "usa",
  bayern: "bavaria",
  hessen: "hesse",
  niedersachsen: "lower saxony",
  nrw: "north rhine westphalia",
  "nordrhein westfalen": "north rhine westphalia",
  sachsen: "saxony",
  thueringen: "thuringia",
  thuringen: "thuringia",
  "rheinland pfalz": "rhineland palatinate",
  "mecklenburg vorpommern": "mecklenburg vorpommern",
  counties: "counties",
  provinces: "provinces",
  provinzen: "provinces",
  regionen: "regions",
  departements: "departments",
  départements: "departments",
  communes: "communes",
  postleitzahlen: "postal codes",
  plz: "postal codes",
  zip: "zip codes",
};

/**
 * Region words that imply a country ("Bundesländer" are German states unless another country is
 * named). Applied as a ranking bonus, not a required term, so "Österreich Bundesländer" still works.
 */
const IMPLIED_PLACE: Record<string, string> = {
  bundeslaender: "germany",
  bundeslander: "germany",
  bundesland: "germany",
  landkreise: "germany",
  landkreis: "germany",
  regierungsbezirke: "germany",
  kantone: "switzerland",
  departements: "france",
};

export interface BasemapHit {
  id: string;
  label: string;
  keys: { value: string; label: string }[];
  score: number;
}

export async function listBasemaps(
  client: DatawrapperClient,
  signal?: AbortSignal,
): Promise<BasemapSummary[]> {
  return listCache.getOrSet(
    client.cacheScope,
    async (s) => {
      const list = await client.basemaps(s);
      const digest = createHash("sha256").update(JSON.stringify(list)).digest("hex");
      const same = sharedLists.get(digest);
      if (same) return same;
      sharedLists.set(digest, list);
      return list;
    },
    signal,
  );
}

const STOPWORDS = new Set([
  "map",
  "karte",
  "of",
  "the",
  "von",
  "der",
  "die",
  "das",
  "and",
  "und",
  "in",
  "for",
  "fur",
  "basemap",
]);

/** Query → required terms; each term is a list of alternatives (original word + translations). */
function expand(query: string): string[][] {
  const words = fold(query)
    .split(" ")
    .filter((w) => w && !STOPWORDS.has(w));
  const folded = Object.entries(SYNONYMS).map(([k, v]) => [fold(k), v] as const);
  const terms: string[][] = [];
  // Whether the last term already has a number glued to it.
  let glued = false;
  for (let i = 0; i < words.length; i++) {
    // Try two-word synonyms first ("nordrhein westfalen", "united states").
    const pair = i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : undefined;
    const pairHit = pair ? folded.find(([k]) => k === pair) : undefined;
    if (pairHit) {
      terms.push([pair!, ...pairHit[1].split("|")]);
      glued = false;
      i++;
      continue;
    }
    const w = words[i]!;
    // "NUTS 2" → "nuts2": glue a short number to the previous word, once. A further number becomes
    // a term of its own: gluing it as well would double the alternatives with every number word.
    if (/^\d{1,2}$/.test(w) && terms.length && !glued) {
      const prev = terms.pop()!;
      terms.push([...prev.map((p) => `${p}${w}`), ...prev.map((p) => `${p} ${w}`)]);
      glued = true;
      continue;
    }
    const hit = folded.find(([k]) => k === w);
    terms.push(hit ? [...new Set([w, ...hit[1].split("|")])] : [w]);
    glued = false;
  }
  return terms;
}

export function searchBasemaps(all: BasemapSummary[], query: string, limit = 8): BasemapHit[] {
  const terms = expand(query);
  if (!terms.length) return [];
  const yearInQuery = query.match(/\b(19|20)\d{2}\b/)?.[0];
  const queryWords = new Set(terms.flat().flatMap((t) => t.split(" ")));
  const implied = [
    ...new Set(
      fold(query)
        .split(" ")
        .flatMap((w) => (IMPLIED_PLACE[w] ? [IMPLIED_PLACE[w]] : [])),
    ),
  ];
  const hits: BasemapHit[] = [];
  for (const b of all) {
    const label = fold(b.label);
    const hay = ` ${label} ${fold(b.id)} ${fold((b.tags ?? []).join(" "))} `;
    const depth = b.label.split("»").length;
    let score = 0;
    let matched = 0;
    for (const alts of terms) {
      let best = 0;
      for (const t of alts) {
        if (` ${label} `.includes(` ${t} `)) best = Math.max(best, 3);
        else if (hay.includes(` ${t} `)) best = Math.max(best, 2);
        else if (t.length >= 4 && hay.includes(t)) best = Math.max(best, 1);
      }
      if (best) {
        score += best;
        matched++;
      }
    }
    if (matched < terms.length) continue;
    for (const place of implied) if (` ${label} `.includes(` ${place} `)) score += 3;
    // Penalise label words the query did not ask for ("Northern", "Electoral") and deep hierarchies.
    const extra = label
      .split(" ")
      .filter((w) => w.length > 2 && !/^(19|20)\d{2}$/.test(w) && !queryWords.has(w) && !implied.includes(w));
    score -= extra.length * 0.8 + depth * 0.2;
    // Prefer the newest edition unless a year was asked for (small effect: never beats a better label match).
    const year = Number(b.label.match(/\((?:[^)]*?)((?:19|20)\d{2})\)/)?.[1] ?? 0);
    if (yearInQuery) score += String(year) === yearInQuery ? 3 : 0;
    else score += year ? Math.max(0, year - 2000) / 50 : 0.15;
    if (
      /hexagon|cartogram|population circles|tilegram/i.test(b.label) &&
      !/hex|cartogram|circle|tile/i.test(query)
    )
      score -= 2;
    hits.push({
      id: b.id,
      label: b.label,
      keys: b.keys.map((k) => ({ value: k.value, label: k.label })),
      score,
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function basemapKeyValues(
  client: DatawrapperClient,
  id: string,
  key: string,
  signal?: AbortSignal,
): Promise<BasemapKeyValues> {
  return valuesCache.getOrSet(
    `${client.cacheScope}/${id}/${key}`,
    (s) => client.basemapKeyValues(id, key, s),
    signal,
  );
}

export interface RegionMatch {
  basemap: string;
  key: string;
  matched: number;
  total: number;
  unmatched: { value: string; suggestions: string[] }[];
  /** Map of input value → corrected basemap value (leading zeros, case, accents). */
  corrections: Record<string, string>;
  perKey: { key: string; matched: number }[];
  sampleValues: string[];
}

function canonical(v: string): string {
  return fold(v.replace(/&/g, " and ")).replace(/\s/g, "");
}

/**
 * Common alternative country names. Each group lists spellings basemaps use; an input matching
 * any of them is matched to whichever spelling the basemap has.
 */
const COUNTRY_ALIASES: string[][] = [
  ["United Kingdom", "UK", "U.K.", "Great Britain", "Britain", "Vereinigtes Königreich", "Großbritannien"],
  ["United States", "United States of America", "USA", "US", "U.S.", "U.S.A.", "Vereinigte Staaten"],
  ["Czechia", "Czech Republic", "Czech Rep.", "Tschechien", "Tschechische Republik"],
  ["Turkey", "Türkiye", "Turkiye", "Türkei"],
  ["Bosnia and Herzegovina", "Bosnia and Herz.", "Bosnia-Herzegovina", "Bosnien und Herzegowina"],
  ["North Macedonia", "Macedonia", "Nordmazedonien", "Mazedonien"],
  ["Russia", "Russian Federation", "Russland"],
  ["South Korea", "Korea, Republic of", "Republic of Korea", "Korea", "Südkorea"],
  ["North Korea", "Dem. Rep. Korea", "Democratic People's Republic of Korea", "Nordkorea"],
  ["Côte d'Ivoire", "Ivory Coast", "Elfenbeinküste"],
  ["Democratic Republic of the Congo", "Dem. Rep. Congo", "DR Congo", "DRC", "Congo (Kinshasa)"],
  ["Republic of the Congo", "Congo", "Congo (Brazzaville)"],
  ["Netherlands", "The Netherlands", "Holland", "Niederlande"],
  ["Moldova", "Republic of Moldova", "Moldau"],
  ["Slovakia", "Slovak Republic", "Slowakei"],
  ["Eswatini", "Swaziland"],
  ["Myanmar", "Burma"],
  ["Cabo Verde", "Cape Verde"],
  ["Timor-Leste", "East Timor"],
  ["Vatican", "Vatican City", "Holy See"],
  ["Iran", "Islamic Republic of Iran"],
  ["Syria", "Syrian Arab Republic"],
  ["Laos", "Lao PDR", "Lao People's Democratic Republic"],
  ["Vietnam", "Viet Nam"],
  ["Central African Republic", "Central African Rep."],
  ["Dominican Republic", "Dominican Rep."],
  ["South Sudan", "S. Sudan"],
  ["Equatorial Guinea", "Eq. Guinea"],
  ["Solomon Islands", "Solomon Is."],
  ["Western Sahara", "W. Sahara"],
  ["Falkland Islands", "Falkland Is."],
  ["Kosovo", "Republic of Kosovo", "KOS", "XKX", "UVK", "XK"],
];
const ALIAS_INDEX = new Map<string, string[]>();
for (const group of COUNTRY_ALIASES) for (const name of group) ALIAS_INDEX.set(canonical(name), group);

type Token = { word: string; abbreviated: boolean };

const tokenize = (s: string): Token[] =>
  s
    .replace(/&/g, " and ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => ({ word: fold(t), abbreviated: t.endsWith(".") }));

/** One basemap key's values, folded once for all inputs matched against them. */
interface KeyIndex {
  values: string[];
  exact: Set<string>;
  canon: Map<string, string>;
  /** Values with abbreviated words ("Bosnia and Herz."), tokenized. */
  abbreviated: { value: string; tokens: Token[] }[];
  /** Digit count when every value is a numeric code (for restoring leading zeros), else 0. */
  width: number;
}

function indexKey(values: string[]): KeyIndex {
  return {
    values,
    exact: new Set(values),
    canon: new Map(values.map((v) => [canonical(v), v])),
    abbreviated: values.filter((v) => v.includes(".")).map((value) => ({ value, tokens: tokenize(value) })),
    width:
      values.length && values.every((v) => /^\d+$/.test(v)) ? Math.max(...values.map((v) => v.length)) : 0,
  };
}

/**
 * Basemap value for an input that differs only by an alias ("UK" → "United Kingdom") or by an
 * abbreviated word in the basemap ("Bosnia and Herzegovina" → "Bosnia and Herz.").
 */
function looseMatch(input: string, idx: KeyIndex): string | undefined {
  for (const alias of ALIAS_INDEX.get(canonical(input)) ?? []) {
    const hit = idx.canon.get(canonical(alias));
    if (hit) return hit;
  }
  const words = tokenize(input);
  const hits = idx.abbreviated.filter(
    ({ tokens: parts }) =>
      parts.length === words.length &&
      parts.every((p, i) =>
        p.abbreviated ? !!p.word && words[i]!.word.startsWith(p.word) : words[i]!.word === p.word,
      ),
  );
  return hits.length === 1 ? hits[0]!.value : undefined;
}

/** Unmatched values that get spelling suggestions (the ones tools show). */
export const SUGGESTION_LIMIT = 25;

/** Find the basemap key that best matches `values` and report what does not match. */
export async function matchRegions(
  client: DatawrapperClient,
  basemapId: string,
  values: string[],
  preferredKey?: string,
  signal?: AbortSignal,
): Promise<RegionMatch> {
  const all = await listBasemaps(client, signal);
  const basemap = all.find((b) => b.id === basemapId);
  if (!basemap) {
    const suggestions = didYouMean(
      basemapId,
      all.map((b) => b.id),
      5,
    );
    throw new Error(
      `Unknown basemap "${basemapId}".${suggestions.length ? ` Did you mean: ${suggestions.join(", ")}?` : ""} Use find_basemap to search.`,
    );
  }
  const keys = preferredKey ? [preferredKey] : basemap.keys.map((k) => k.value);
  if (preferredKey && !basemap.keys.some((k) => k.value === preferredKey)) {
    throw new Error(
      `Basemap ${basemapId} has no key "${preferredKey}". Available keys: ${basemap.keys.map((k) => k.value).join(", ")}.`,
    );
  }
  const input = [...new Set(values.map((v) => String(v).trim()).filter(Boolean))];
  const keyValues = await Promise.all(
    keys.map(async (key) =>
      ((await basemapKeyValues(client, basemapId, key, signal)).values ?? []).map((x) => String(x)),
    ),
  );
  let best: (Omit<RegionMatch, "unmatched" | "perKey"> & { unmatched: string[]; idx: KeyIndex }) | undefined;
  const perKey: { key: string; matched: number }[] = [];
  keys.forEach((key, k) => {
    const idx = indexKey(keyValues[k]!);
    let matched = 0;
    const corrections: Record<string, string> = {};
    const unmatched: string[] = [];
    for (const v of input) {
      if (idx.exact.has(v)) {
        matched++;
        continue;
      }
      let fixed = idx.canon.get(canonical(v)) ?? looseMatch(v, idx);
      if (!fixed && idx.width && /^\d+$/.test(v))
        fixed = idx.exact.has(v.padStart(idx.width, "0")) ? v.padStart(idx.width, "0") : undefined;
      if (fixed) {
        matched++;
        corrections[v] = fixed;
      } else unmatched.push(v);
    }
    perKey.push({ key, matched });
    if (!best || matched > best.matched) {
      best = {
        basemap: basemapId,
        key,
        matched,
        total: input.length,
        corrections,
        sampleValues: idx.values.slice(0, 8),
        unmatched,
        idx,
      };
    }
  });
  if (!best)
    throw new Error(`Basemap ${basemapId} has no region keys to match against. Pick another basemap.`);
  const { idx, unmatched, ...match } = best;
  const candidates = foldCandidates(idx.values);
  return {
    ...match,
    perKey,
    // Codes (FIPS, ZIP, AGS) one digit apart are different regions, not typos.
    unmatched: unmatched.map((value, i) => ({
      value,
      suggestions:
        i >= SUGGESTION_LIMIT || /^\d+$/.test(value.trim()) ? [] : didYouMean(value, candidates, 3),
    })),
  };
}
