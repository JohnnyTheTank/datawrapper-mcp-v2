/**
 * Typed client for the Datawrapper API v3.
 *
 * - Every call takes an AbortSignal so MCP cancellation propagates upstream.
 * - Retries transient failures (429, 5xx, network) with exponential backoff.
 * - Errors become `DatawrapperApiError`s whose message tells the model how to recover.
 * - The token never appears in messages, errors or logs.
 */
import type {
  BasemapDetail,
  BasemapKeyValues,
  BasemapSummary,
  Chart,
  ChartList,
  CreateChartBody,
  EmbedCode,
  ExportFormat,
  ExportParams,
  Folder,
  FolderList,
  LoginStep,
  Me,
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
}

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

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(signal.reason);
      },
      { once: true },
    );
  });

function hintFor(status: number, path: string): string {
  // Datawrapper answers SVG/PDF exports on free plans with 401/403 although the token is fine.
  if ((status === 401 || status === 403) && /\/export\/(svg|pdf)$/.test(path))
    return "SVG and PDF export need a paid Datawrapper plan (the token itself works for other calls). Export as PNG instead (format: 'png', zoom up to 8 for print resolution).";
  switch (status) {
    case 400:
      return "Datawrapper rejected the request payload. Check field names and value types (see describe_chart_type for valid options).";
    case 401:
      return "The Datawrapper API token is missing, invalid or revoked. Create a new token at https://app.datawrapper.de/account/api-tokens and reconnect.";
    case 403:
      return "The API token lacks a required scope or you have no access to this resource. Needed scopes: chart:read chart:write folder:read folder:write (auth:write for editor links, team:read for teams). PDF/SVG export and some chart types require a paid Datawrapper plan.";
    case 404:
      return path.startsWith("/charts/")
        ? "Chart not found. Check the 5-character chart id (use search_charts to find it). It may have been deleted (see restore_charts)."
        : "Resource not found. Check the id.";
    case 409:
      return "Conflict: the resource is in a state that does not allow this operation.";
    case 413:
      return "Payload too large. Datawrapper charts support up to ~10,000 rows; aggregate or filter the data.";
    case 429:
      return "Rate limit hit. Wait a moment and retry with fewer calls.";
    default:
      return status >= 500 ? "Datawrapper had a temporary server error. Retry in a few seconds." : "";
  }
}

export class DatawrapperClient {
  readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: FetchLike;
  private readonly retries: number;
  private readonly userAgent: string;

  constructor(opts: DatawrapperClientOptions) {
    if (!opts.token) throw new Error("A Datawrapper API token is required.");
    this.token = opts.token;
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
    this.retries = opts.retries ?? 2;
    this.userAgent = opts.userAgent ?? "datawrapper-mcp";
  }

  /** Remove the token from any string (defence in depth for error messages). */
  scrub(text: string): string {
    return this.token ? text.split(this.token).join("[REDACTED]") : text;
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
    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await this.fetchImpl(url, { method, headers, body, signal: opts.signal });
      } catch (err) {
        if (opts.signal?.aborted) throw err;
        if (attempt < this.retries) {
          await sleep(400 * 2 ** attempt, opts.signal);
          attempt++;
          continue;
        }
        throw new DatawrapperApiError(
          0,
          path,
          `Could not reach the Datawrapper API (${this.scrub(String((err as Error)?.message ?? err))}). Check network connectivity and retry.`,
        );
      }
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < this.retries && method !== "POST") {
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(
          Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt,
          opts.signal,
        );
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
        const hint = hintFor(res.status, path);
        throw new DatawrapperApiError(
          res.status,
          path,
          this.scrub(
            `Datawrapper API ${method} ${path} failed with HTTP ${res.status}${upstream ? `: ${upstream.trim()}` : ""}.${hint ? ` ${hint}` : ""}`,
          ),
          details,
        );
      }
      if (opts.raw) return res as unknown as T;
      if (res.status === 204) return undefined as T;
      const ct = res.headers.get("content-type") ?? "";
      if (ct.includes("application/json")) return (await res.json()) as T;
      return (await res.text()) as unknown as T;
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
  getChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${id}`, { signal });
  }
  createChart(body: CreateChartBody, signal?: AbortSignal) {
    return this.request<Chart>("/charts", { method: "POST", body, signal });
  }
  /** JSON merge patch: objects merge, arrays replace, `null` deletes a key. */
  patchChart(id: string, body: Record<string, unknown>, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${id}`, { method: "PATCH", body, signal });
  }
  getData(id: string, signal?: AbortSignal) {
    return this.request<string | Record<string, unknown>>(`/charts/${id}/data`, { signal });
  }
  putData(id: string, data: string | Record<string, unknown>, signal?: AbortSignal) {
    const isJson = typeof data !== "string";
    return this.request<void>(`/charts/${id}/data`, {
      method: "PUT",
      rawBody: {
        data: isJson ? JSON.stringify(data) : data,
        contentType: isJson ? "application/json" : "text/csv; charset=utf-8",
      },
      signal,
    });
  }
  refreshData(id: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${id}/data/refresh`, { method: "POST", signal });
  }
  putAsset(id: string, asset: string, data: string, contentType: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${id}/assets/${encodeURIComponent(asset)}`, {
      method: "PUT",
      rawBody: { data, contentType },
      signal,
    });
  }
  publish(id: string, signal?: AbortSignal) {
    return this.request<PublishResult>(`/charts/${id}/publish`, { method: "POST", body: {}, signal });
  }
  unpublish(id: string, signal?: AbortSignal) {
    return this.request<void>(`/charts/${id}/unpublish`, { method: "POST", signal });
  }
  embedCodes(id: string, signal?: AbortSignal) {
    return this.request<EmbedCode[]>(`/charts/${id}/embed-codes`, { signal });
  }
  deleteChart(id: string, permanent: boolean, signal?: AbortSignal) {
    return this.request<void>(`/charts/${id}`, {
      method: "DELETE",
      query: { permanent: permanent || undefined },
      signal,
    });
  }
  restoreCharts(ids: string[], signal?: AbortSignal) {
    return this.request<unknown>("/charts/restore", { method: "POST", body: { ids }, signal });
  }
  copyChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${id}/copy`, { method: "POST", signal });
  }
  forkChart(id: string, signal?: AbortSignal) {
    return this.request<Chart>(`/charts/${id}/fork`, { method: "POST", signal });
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
    const res = await this.request<Response>(`/charts/${id}/export/${format}`, {
      query: params as Record<string, string | number | boolean | undefined>,
      raw: true,
      signal,
    });
    const buf = new Uint8Array(await res.arrayBuffer());
    const contentType =
      res.headers.get("content-type") ??
      (format === "png" ? "image/png" : format === "pdf" ? "application/pdf" : "image/svg+xml");
    return { bytes: buf, contentType };
  }

  // ---------------------------------------------------------------- folders
  folders(query: { workspace?: string } = {}, signal?: AbortSignal) {
    return this.request<FolderList>("/folders", { query: { ...query, compact: true }, signal });
  }
  folder(id: number, signal?: AbortSignal) {
    return this.request<Folder>(`/folders/${id}`, { signal });
  }
  deleteFolder(id: number, signal?: AbortSignal) {
    return this.request<void>(`/folders/${id}`, { method: "DELETE", signal });
  }
  createFolder(
    body: { name: string; parentId?: number; teamId?: string; workspace?: string },
    signal?: AbortSignal,
  ) {
    return this.request<Folder>("/folders", { method: "POST", body, signal });
  }
}
