/**
 * Typed client for the Datawrapper API v3.
 *
 * - Every call takes an AbortSignal so MCP cancellation propagates upstream.
 * - Every request has a timeout (default 30 s) on top of the caller's signal.
 * - Retries transient failures (429, 5xx, network) with jittered exponential backoff and honours
 *   `Retry-After` up to a cap.
 * - Errors become `DatawrapperApiError`s whose message tells the model how to recover.
 * - The token never appears in messages, errors or logs.
 */
import { createHmac, randomBytes } from "node:crypto";
import { sleep, withTimeout } from "../lib/abort.js";
import type {
  BasemapDetail,
  BasemapKeyValues,
  BasemapSummary,
  Chart,
  ChartComment,
  ChartList,
  CreateChartBody,
  EmbedCode,
  ExportFormat,
  ExportParams,
  Folder,
  FolderList,
  LoginStep,
  Me,
  OEmbed,
  PublishResult,
  Theme,
  ThemeList,
  VisualizationInfo,
} from "./types.js";

export const DEFAULT_BASE_URL = "https://api.datawrapper.de/v3";
export const EDITOR_BASE_URL = "https://app.datawrapper.de";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface DatawrapperClientOptions {
  token: string;
  baseUrl?: string;
  fetch?: FetchLike;
  /** Max retries for transient failures. */
  retries?: number;
  userAgent?: string;
  /** Timeout per HTTP request in ms (default 30,000). Synchronous exports get three times as long. */
  timeoutMs?: number;
  /** Longest `Retry-After` the client waits for before giving up with an error (default 30,000 ms). */
  maxRetryAfterMs?: number;
}

export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RETRY_AFTER_MS = 30_000;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  /** Raw body (string/bytes) with explicit content type; overrides `body`. */
  rawBody?: { data: string | Uint8Array; contentType: string };
  signal?: AbortSignal;
  /** Return the raw Response instead of parsing JSON. */
  raw?: boolean;
  /** Status codes that should not be treated as errors (e.g. 425 for async export polling). */
  okStatuses?: number[];
  /** Overrides the client's per-request timeout. */
  timeoutMs?: number;
}

export class DatawrapperApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly details: unknown;
  constructor(status: number, path: string, message: string, details?: unknown) {
    super(message);
    this.name = "DatawrapperApiError";
    this.status = status;
    this.path = path;
    this.details = details;
  }
}

/** `Retry-After` in ms: delta seconds or an HTTP date. Undefined when missing or unreadable. */
export function parseRetryAfter(header: string | null, now = Date.now()): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

/** Exponential backoff with ±25 % jitter, so clients that failed together do not retry together. */
export function backoffMs(baseMs: number, attempt: number, random = Math.random): number {
  return Math.round(baseMs * 2 ** attempt * (0.75 + random() * 0.5));
}

const isTimeout = (err: unknown) => (err as { name?: string })?.name === "TimeoutError";

/** Error codes that mean the request never reached the server (safe to retry any method). */
const CONNECT_ERRORS = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

function neverConnected(err: unknown): boolean {
  for (let e = err as { code?: string; cause?: unknown } | undefined, i = 0; e && i < 4; i++) {
    if (e.code && CONNECT_ERRORS.has(e.code)) return true;
    e = e.cause as typeof e;
  }
  return false;
}

function hintFor(status: number, path: string): string {
  // Datawrapper answers SVG/PDF exports on free plans with 401/403 although the token is fine.
  if ((status === 401 || status === 403) && /\/export\/(svg|pdf)(\/async)?$/.test(path))
    return "SVG and PDF export need a paid Datawrapper plan (the token itself works for other calls). Export as PNG instead (format: 'png', zoom up to 8 for print resolution).";
  switch (status) {
    case 400:
      return "Datawrapper rejected the request payload. Check field names and value types (see describe_chart_type for valid options).";
    case 401:
      return "The Datawrapper API token is missing, invalid or revoked. Create a new token at https://app.datawrapper.de/account/api-tokens and reconnect.";
    case 403:
      return "The API token lacks a required scope or you have no access to this resource. Needed scopes: chart:read chart:write folder:read folder:write (optional: team:read for teams, auth:read to list the token's scopes, auth:write for one-time editor sign-in links). Your role may also be read-only or without publish rights in this team or workspace, or a team rule disables this chart type, basemap or theme — ask a workspace admin. PDF/SVG export and some chart types require a paid Datawrapper plan.";
    case 402:
      return "The workspace's monthly Datawrapper API quota is used up (free: 500 creates, 1,000 publishes, 3,000 exports incl. previews per month). It resets at the start of the next month; a paid Datawrapper plan raises it. Until then, edit existing charts in the Datawrapper app.";
    case 404:
      return path.startsWith("/charts/")
        ? "Chart not found. Check the 5-character chart id (use search_charts to find it). It may have been deleted (see restore_charts)."
        : "Resource not found. Check the id.";
    case 409:
      return "Conflict: the resource is in a state that does not allow this operation.";
    case 413:
      return "Payload too large. Aggregate or filter the data (charts work best below ~10,000 rows), or simplify the map geometry (uploaded basemaps and locator-map markers must stay below 2 MB).";
    case 429:
      return "Rate limit hit. Wait a moment and retry with fewer calls.";
    default:
      return status >= 500 ? "Datawrapper had a temporary server error. Retry in a few seconds." : "";
  }
}

/** New in every process, so a `cacheScope` means nothing outside the process that made it. */
const SCOPE_SALT = randomBytes(16).toString("hex");

export class DatawrapperClient {
  readonly baseUrl: string;
  /** Per-request timeout in ms. */
  readonly timeoutMs: number;
  /** The injected fetch. It adds no token, so it may be used for third-party requests. */
  readonly fetchImpl: FetchLike;
  /**
   * Identifies the account behind this client: an HMAC keyed with the token over the API host and
   * a per-process salt (never the token itself, and not a plain hash of it).
   * Anything kept across requests that depends on the caller is stored under it, so one user of a
   * shared server never gets what another user's token fetched.
   */
  readonly cacheScope: string;
  private readonly token: string;
  private readonly retries: number;
  private readonly userAgent: string;
  private readonly maxRetryAfterMs: number;

  constructor(opts: DatawrapperClientOptions) {
    if (!opts.token) throw new Error("A Datawrapper API token is required.");
    this.token = opts.token;
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.cacheScope = createHmac("sha256", opts.token)
      .update(`${SCOPE_SALT}\n${this.baseUrl}`)
      .digest("hex")
      .slice(0, 32);
    this.fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
    this.retries = opts.retries ?? 2;
    this.userAgent = opts.userAgent ?? "datawrapper-mcp";
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetryAfterMs = opts.maxRetryAfterMs ?? DEFAULT_MAX_RETRY_AFTER_MS;
  }

  /** Remove the token from any string (defence in depth for error messages). */
  scrub(text: string): string {
    return this.token ? text.split(this.token).join("[REDACTED]") : text;
  }

  private timeoutError(method: string, path: string, ms: number): DatawrapperApiError {
    return new DatawrapperApiError(
      0,
      path,
      `Datawrapper API ${method} ${path} did not answer within ${Math.round(ms / 1000)} seconds. Datawrapper may be slow or unreachable right now; retry in a minute.`,
    );
  }

  async request<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      "User-Agent": this.userAgent,
      Accept: "application/json, */*",
    };
    let body: BodyInit | undefined;
    if (opts.rawBody) {
      headers["Content-Type"] = opts.rawBody.contentType;
      body = opts.rawBody.data as BodyInit;
    } else if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    const method = opts.method ?? "GET";
    const timeoutMs = opts.timeoutMs ?? this.timeoutMs;
    let attempt = 0;
    for (;;) {
      // A fresh timeout per attempt; for raw responses it also bounds reading the body.
      const limit = withTimeout(opts.signal, timeoutMs);
      let res: Response;
      try {
        res = await this.fetchImpl(url, { method, headers, body, signal: limit.signal });
      } catch (err) {
        if (opts.signal?.aborted) throw err;
        // Not retried: a request that hung for the whole timeout would likely hang again.
        if (limit.timedOut()) throw this.timeoutError(method, path, timeoutMs);
        // A POST that failed after the request was sent may already have created something
        // (and used quota) upstream, so only retry it when the connection was never made.
        if (attempt < this.retries && (method !== "POST" || neverConnected(err))) {
          await sleep(backoffMs(400, attempt), opts.signal);
          attempt++;
          continue;
        }
        throw new DatawrapperApiError(
          0,
          path,
          `Could not reach the Datawrapper API (${this.scrub(String((err as Error)?.message ?? err))}). Check network connectivity and retry.`,
        );
      }
      // 429 means Datawrapper did not process the request, so even a POST is safe to repeat.
      // A POST that got a 5xx may have been processed (and used quota), so it is not repeated.
      const retryable = res.status === 429 || (res.status >= 500 && method !== "POST");
      const retryAfter = parseRetryAfter(res.headers.get("retry-after"));
      const waitTooLong = retryAfter !== undefined && retryAfter > this.maxRetryAfterMs;
      if (retryable && attempt < this.retries && !waitTooLong) {
        await res.body?.cancel().catch(() => undefined);
        await sleep(retryAfter && retryAfter > 0 ? retryAfter : backoffMs(500, attempt), opts.signal);
        attempt++;
        continue;
      }
      if (!res.ok && !opts.okStatuses?.includes(res.status)) {
        let details: unknown;
        let upstream = "";
        try {
          const text = await res.text();
          try {
            details = JSON.parse(text);
            const d = details as { message?: string; error?: string; details?: unknown };
            upstream = d.message ?? d.error ?? "";
            if (d.details) upstream += ` ${JSON.stringify(d.details).slice(0, 600)}`;
          } catch {
            upstream = text.slice(0, 400);
          }
        } catch {
          /* ignore */
        }
        let hint = hintFor(res.status, path);
        if (retryAfter !== undefined && (res.status === 429 || res.status >= 500)) {
          const secs = Math.ceil(retryAfter / 1000);
          hint = `Datawrapper asks to wait ${secs} second${secs === 1 ? "" : "s"} (until ${new Date(Date.now() + retryAfter).toISOString().slice(11, 19)} UTC) before retrying.${waitTooLong ? " That is longer than this server waits on its own, so retry after that time." : ""} ${hint}`;
        }
        throw new DatawrapperApiError(
          res.status,
          path,
          this.scrub(
            `Datawrapper API ${method} ${path} failed with HTTP ${res.status}${upstream ? `: ${upstream.trim()}` : ""}.${hint ? ` ${hint.trim()}` : ""}`,
          ),
          details,
        );
      }
      if (opts.raw) return res as unknown as T;
      if (res.status === 204) return undefined as T;
      const ct = res.headers.get("content-type") ?? "";
      try {
        if (ct.includes("application/json")) return (await res.json()) as T;
        return (await res.text()) as unknown as T;
      } catch (err) {
        if (limit.timedOut() || isTimeout(err)) throw this.timeoutError(method, path, timeoutMs);
        throw err;
      }
    }
  }

  /** Reads a raw response body; a timeout while downloading becomes a `DatawrapperApiError`. */
  private async bytesOf(res: Response, path: string, timeoutMs: number): Promise<Uint8Array> {
    try {
      return new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (isTimeout(err)) throw this.timeoutError("GET", path, timeoutMs);
      throw err;
    }
  }

  // ---------------------------------------------------------------- account
  me(signal?: AbortSignal) {
    return this.request<Me>("/me", { signal });
  }
  tokenScopes(signal?: AbortSignal) {
    return this.request<string[]>("/auth/token-scopes", { signal });
  }
  /** Scopes of the token this client uses (matched by its first characters), if listable. */
  async ownTokenScopes(signal?: AbortSignal): Promise<string[] | undefined> {
    try {
      const res = await this.request<{ list: { firstTokenCharacters?: string; scopes?: string[] }[] }>(
        "/auth/tokens",
        {
          query: { limit: 100 },
          signal,
        },
      );
      return res.list.find((t) => t.firstTokenCharacters && this.token.startsWith(t.firstTokenCharacters))
        ?.scopes;
    } catch {
      return undefined;
    }
  }
  workspaces(signal?: AbortSignal) {
    return this.request<unknown>("/workspaces", { signal });
  }
  team(id: string, signal?: AbortSignal) {
    return this.request<Record<string, unknown>>(`/teams/${encodeURIComponent(id)}`, { signal });
  }
  teams(signal?: AbortSignal) {
    return this.request<{ list?: unknown[] } | unknown[]>("/teams", { signal });
  }
  /** One-time login URL that opens the editor without a password (valid 5 minutes, single use). */
  loginToken(chartId: string, step: LoginStep, signal?: AbortSignal) {
    return this.request<{ id: number; token: string; redirect_url: string }>("/auth/login-tokens", {
      method: "POST",
      body: { chartId, step },
      signal,
    });
  }

  // ---------------------------------------------------------------- catalog
  visualizations(signal?: AbortSignal) {
    return this.request<VisualizationInfo[]>("/visualizations", { signal });
  }
  themes(query: { limit?: number; offset?: number; workspace?: string } = {}, signal?: AbortSignal) {
    return this.request<ThemeList>("/themes", { query: { limit: 100, ...query }, signal });
  }
  theme(id: string, extend = true, signal?: AbortSignal) {
    return this.request<Theme>(`/themes/${encodeURIComponent(id)}`, { query: { extend }, signal });
  }
  basemaps(signal?: AbortSignal) {
    return this.request<BasemapSummary[]>("/basemaps", { signal });
  }
  basemap(id: string, signal?: AbortSignal) {
    return this.request<BasemapDetail>(`/basemaps/${encodeURIComponent(id)}`, { signal });
  }
  basemapKeyValues(id: string, key: string, signal?: AbortSignal) {
    return this.request<BasemapKeyValues>(`/basemaps/${encodeURIComponent(id)}/${encodeURIComponent(key)}`, {
      signal,
    });
  }

  // ---------------------------------------------------------------- charts
  listCharts(query: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) {
    return this.request<ChartList>("/charts", { query, signal });
  }
  /** The user's recently edited/published/viewed charts in a workspace (workspace is required). */
  recentCharts(
    kind: "edited" | "published" | "viewed",
    query: { workspace: string; limit?: number; offset?: number },
    signal?: AbortSignal,
  ) {
    return this.request<ChartList>(`/me/recently-${kind}-charts`, { query, signal });
  }
  getChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${encodeURIComponent(id)}`, {
      query: { openComments: true },
      signal,
    });
  }
  createChart(body: CreateChartBody, signal?: AbortSignal) {
    return this.request<Chart>("/charts", { method: "POST", body, signal });
  }
  /** JSON merge patch: objects merge, arrays replace, `null` deletes a key. */
  patchChart(id: string, body: Record<string, unknown>, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${encodeURIComponent(id)}`, { method: "PATCH", body, signal });
  }
  getData(id: string, signal?: AbortSignal) {
    return this.request<string | Record<string, unknown>>(`/charts/${encodeURIComponent(id)}/data`, {
      signal,
    });
  }
  putData(id: string, data: string | Record<string, unknown>, signal?: AbortSignal) {
    const isJson = typeof data !== "string";
    return this.request<void>(`/charts/${encodeURIComponent(id)}/data`, {
      method: "PUT",
      rawBody: {
        data: isJson ? JSON.stringify(data) : data,
        contentType: isJson ? "application/json" : "text/csv; charset=utf-8",
      },
      signal,
    });
  }
  refreshData(id: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${encodeURIComponent(id)}/data/refresh`, { method: "POST", signal });
  }
  putAsset(id: string, asset: string, data: string, contentType: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${encodeURIComponent(id)}/assets/${encodeURIComponent(asset)}`, {
      method: "PUT",
      rawBody: { data, contentType },
      signal,
    });
  }
  publish(id: string, signal?: AbortSignal, opts: { callWebhooks?: boolean; waitForImages?: boolean } = {}) {
    return this.request<PublishResult>(`/charts/${encodeURIComponent(id)}/publish`, {
      method: "POST",
      body: opts,
      signal,
    });
  }
  unpublish(id: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${encodeURIComponent(id)}/unpublish`, { method: "POST", signal });
  }
  embedCodes(id: string, signal?: AbortSignal) {
    return this.request<EmbedCode[]>(`/charts/${encodeURIComponent(id)}/embed-codes`, { signal });
  }
  /** Shareable URLs of a chart (e.g. the "standalone" page on datawrapper.de). */
  displayUrls(id: string, signal?: AbortSignal) {
    return this.request<{ id: string; name: string; url: string }[]>(
      `/charts/${encodeURIComponent(id)}/display-urls`,
      {
        signal,
      },
    );
  }
  oembed(
    url: string,
    opts: { maxwidth?: number; maxheight?: number; iframe?: boolean },
    signal?: AbortSignal,
  ) {
    return this.request<OEmbed>("/oembed", {
      query: {
        format: "json",
        url,
        maxwidth: opts.maxwidth,
        maxheight: opts.maxheight,
        iframe: opts.iframe || undefined,
      },
      signal,
    });
  }
  deleteChart(id: string, permanent: boolean, signal?: AbortSignal) {
    return this.request<void>(`/charts/${encodeURIComponent(id)}`, {
      method: "DELETE",
      query: { permanent: permanent || undefined },
      signal,
    });
  }
  restoreCharts(ids: string[], signal?: AbortSignal) {
    return this.request<unknown>("/charts/restore", { method: "POST", body: { ids }, signal });
  }
  copyChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${encodeURIComponent(id)}/copy`, { method: "POST", signal });
  }
  forkChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${encodeURIComponent(id)}/fork`, { method: "POST", signal });
  }
  moveCharts(
    ids: string[],
    patch: { folderId?: number | null; teamId?: string | null; workspace?: string },
    signal?: AbortSignal,
  ) {
    return this.request<unknown>("/charts", { method: "PATCH", body: { ids, patch }, signal });
  }

  /** Synchronous export. Returns raw bytes and the content type. */
  async exportChart(
    id: string,
    format: ExportFormat,
    params: ExportParams,
    signal?: AbortSignal,
  ): Promise<{ bytes: Uint8Array; contentType: string }> {
    const path = `/charts/${encodeURIComponent(id)}/export/${format}`;
    // Rendering takes a while (10 s+ for big PNGs and PDFs).
    const timeoutMs = this.timeoutMs * 3;
    const res = await this.request<Response>(path, {
      query: params as Record<string, string | number | boolean | undefined>,
      raw: true,
      signal,
      timeoutMs,
    });
    const buf = await this.bytesOf(res, path, timeoutMs);
    const contentType =
      res.headers.get("content-type") ??
      (format === "png" ? "image/png" : format === "pdf" ? "application/pdf" : "image/svg+xml");
    return { bytes: buf, contentType };
  }

  /**
   * Async export: POST starts a render job, then the returned URL answers 425 until the file
   * is ready. Avoids holding one request open for big PNGs and PDFs (renders can take 10 s+).
   */
  async exportChartAsync(
    id: string,
    format: ExportFormat,
    params: ExportParams,
    signal?: AbortSignal,
    opts: { timeoutMs?: number; pollMs?: number } = {},
  ): Promise<{ bytes: Uint8Array; contentType: string }> {
    const { borderWidth, borderColor, ...rest } = params;
    const body: Record<string, unknown> = { ...rest };
    if (borderWidth !== undefined || borderColor !== undefined)
      body.border = { width: borderWidth ?? 0, color: borderColor ?? "auto" };
    const job = await this.request<{ url: string }>(
      `/charts/${encodeURIComponent(id)}/export/${format}/async`,
      {
        method: "POST",
        body,
        signal,
      },
    );
    const statusPath = job.url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/v3/, "");
    const timeoutMs = opts.timeoutMs ?? 120_000;
    const deadline = Date.now() + timeoutMs;
    for (let delay = opts.pollMs ?? 1000; ; delay = Math.min(delay * 1.3, 4000)) {
      const res = await this.request<Response>(statusPath, { raw: true, okStatuses: [425], signal });
      if (res.status !== 425) {
        const contentType =
          res.headers.get("content-type") ??
          (format === "png" ? "image/png" : format === "pdf" ? "application/pdf" : "image/svg+xml");
        return { bytes: await this.bytesOf(res, statusPath, this.timeoutMs), contentType };
      }
      await res.body?.cancel();
      if (Date.now() + delay > deadline)
        throw new DatawrapperApiError(
          425,
          statusPath,
          `The export is still rendering after ${Math.round(timeoutMs / 1000)} seconds. Try a smaller width or zoom, or retry later.`,
        );
      await sleep(delay, signal);
    }
  }

  // ---------------------------------------------------------------- folders
  /** Whether a public CDN file exists (e.g. an auto-published image). Never sends the token. */
  async publicFileExists(url: string, signal?: AbortSignal): Promise<boolean> {
    try {
      const res = await this.fetchImpl(url, {
        method: "HEAD",
        signal: withTimeout(signal, this.timeoutMs).signal,
      });
      return res.ok;
    } catch {
      return false;
    }
  }
  folders(query: { workspace?: string } = {}, signal?: AbortSignal) {
    return this.request<FolderList>("/folders", { query: { ...query, compact: true }, signal });
  }
  folder(id: number, signal?: AbortSignal) {
    return this.request<Folder>(`/folders/${encodeURIComponent(id)}`, { signal });
  }
  deleteFolder(id: number, signal?: AbortSignal) {
    return this.request<void>(`/folders/${encodeURIComponent(id)}`, { method: "DELETE", signal });
  }
  createFolder(
    body: { name: string; parentId?: number; teamId?: string; workspace?: string },
    signal?: AbortSignal,
  ) {
    return this.request<Folder>("/folders", { method: "POST", body, signal });
  }
  /** Rename a folder (PATCH /folders/{id}). */
  updateFolder(id: number, body: { name?: string }, signal?: AbortSignal) {
    return this.request<Folder>(`/folders/${encodeURIComponent(id)}`, { method: "PATCH", body, signal });
  }
  /** Move folders (with their subfolders and charts) under another folder or team. */
  moveFolders(ids: number[], destination: FolderDestination, signal?: AbortSignal) {
    return this.request<void>("/folders/move", {
      method: "PATCH",
      body: { folders: ids, destination },
      signal,
    });
  }
  /** Copy folders including subfolders and charts (new chart ids). Returns no body. */
  copyFolders(ids: number[], destination: FolderDestination, signal?: AbortSignal) {
    return this.request<void>("/folders/copy", {
      method: "POST",
      body: { folders: ids, destination },
      signal,
    });
  }

  // ---------------------------------------------------------------- batch copy, comments
  copyCharts(
    ids: string[],
    destination: FolderDestination | undefined,
    markAsCopy: boolean,
    signal?: AbortSignal,
  ) {
    return this.request<Chart[]>("/charts/copy", {
      method: "POST",
      body: { ids, ...(destination ? { destination } : {}), markAsCopy },
      signal,
    });
  }
  comments(id: string, signal?: AbortSignal) {
    return this.request<ChartComment[]>(`/charts/${encodeURIComponent(id)}/comments`, { signal });
  }
  addComment(id: string, body: string, parentId: number | undefined, signal?: AbortSignal) {
    return this.request<ChartComment>(`/charts/${encodeURIComponent(id)}/comments`, {
      method: "POST",
      body: { body, ...(parentId ? { parentId } : {}) },
      signal,
    });
  }
}

export interface FolderDestination {
  /** Target folder; null = root of the user or team. */
  folderId: number | null;
  /** Target team; null = the user's private archive. */
  teamId?: string | null;
  workspace?: string;
}
