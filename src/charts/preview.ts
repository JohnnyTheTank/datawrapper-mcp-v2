/** PNG previews with caching so unchanged charts never spend export credits twice. */
import { createHash } from "node:crypto";
import type { DatawrapperClient } from "../dw/client.js";
import type { Chart, ExportParams } from "../dw/types.js";
import { TtlCache } from "../lib/cache.js";

const cache = new TtlCache<{ data: string; mimeType: string; bytes: number }>(30 * 60 * 1000, 100);
const MAX_PREVIEW_BYTES = 1_500_000;

export interface PreviewOptions {
  width?: number;
  dark?: boolean;
  zoom?: number;
  /** Only the chart, without header (title, description) and footer (notes, source, byline). */
  plain?: boolean;
}

/**
 * Identifies what the image shows. Publishing only bumps publicVersion and writes
 * metadata.publish.embed-codes, so neither is part of the key (a publish reuses the last preview).
 */
function key(chart: Chart, opts: PreviewOptions): string {
  const { publish, ...rest } = (chart.metadata ?? {}) as Record<string, unknown>;
  const { "embed-codes": _embedCodes, ...publishRest } = (publish ?? {}) as Record<string, unknown>;
  const h = createHash("sha256");
  h.update(JSON.stringify([chart.id, chart.lastModifiedAt, rest, publishRest, opts]));
  return h.digest("hex");
}

export async function renderPreview(
  client: DatawrapperClient,
  chart: Chart,
  opts: PreviewOptions = {},
  signal?: AbortSignal,
): Promise<{ data: string; mimeType: string; bytes: number; cached: boolean } | { error: string }> {
  const k = key(chart, opts);
  const hit = cache.get(k);
  if (hit) return { ...hit, cached: true };
  const params: ExportParams = {
    unit: "px",
    mode: "rgb",
    width: opts.width ?? 600,
    height: "auto",
    plain: !!opts.plain,
    zoom: opts.zoom ?? 1,
    ...(opts.dark ? { dark: true } : {}),
  };
  const timeout = AbortSignal.timeout(25_000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const { bytes, contentType } = await client.exportChart(chart.id, "png", params, combined);
    if (bytes.byteLength > MAX_PREVIEW_BYTES) {
      return { error: `Preview skipped: image is ${Math.round(bytes.byteLength / 1024)} KB.` };
    }
    const value = {
      data: Buffer.from(bytes).toString("base64"),
      mimeType: contentType.split(";")[0] ?? "image/png",
      bytes: bytes.byteLength,
    };
    cache.set(k, value);
    return { ...value, cached: false };
  } catch (e) {
    return { error: `Preview unavailable: ${(e as Error).message}` };
  }
}
