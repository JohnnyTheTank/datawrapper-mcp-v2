/** Runtime configuration from environment variables. */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type PreviewPolicy = "auto" | "always" | "never";

export interface Config {
  /** Static token for stdio / single-tenant HTTP. */
  token?: string;
  baseUrl?: string;
  instructions?: string;
  preview: PreviewPolicy;
  exportDir?: string;
  /** Disallow the `user_confirmed` fallback: consequential actions need a client confirmation dialog. */
  requireElicitation: boolean;
  version: string;
  /** Absolute path of the bundled skills folder. */
  skillsDir: string;
  appHtmlPath: string;
  /** Static files of the hosted HTML pages (favicons, images, font). */
  publicDir: string;
  /** Timeout per Datawrapper API request in ms (`DW_REQUEST_TIMEOUT_MS`, default 30,000). */
  requestTimeoutMs?: number;
  /**
   * What `tools/list` shows for update_chart (`DW_TOOL_SCHEMA`): `full` repeats the nested schemas
   * of create_chart; `compact` names the fields of `style`, `map` and `annotations` and points to
   * create_chart. Validation is the same in both.
   */
  toolSchema: ToolSchemaVariant;
}

export type ToolSchemaVariant = "full" | "compact";
/**
 * The variant a server uses when `DW_TOOL_SCHEMA` is not set. `compact` since agent evals showed
 * that charts are built and changed equally well with it (Haiku and Sonnet, with all schemas in
 * context and with tool search); `DW_TOOL_SCHEMA=full` switches back.
 */
export const DEFAULT_TOOL_SCHEMA: ToolSchemaVariant = "compact";

/** A positive whole number from the environment; anything else is ignored with a warning. */
function positiveInt(name: string, raw: string | undefined): number | undefined {
  if (!raw?.trim()) return undefined;
  const n = Number(raw);
  if (Number.isInteger(n) && n > 0) return n;
  console.error(
    `[datawrapper-mcp] ${name}=${JSON.stringify(raw)} is not a positive whole number; ignoring it.`,
  );
  return undefined;
}

function toolSchemaVariant(raw: string | undefined): ToolSchemaVariant {
  const value = raw?.trim().toLowerCase();
  if (!value) return DEFAULT_TOOL_SCHEMA;
  if (value === "full" || value === "compact") return value;
  console.error(
    `[datawrapper-mcp] DW_TOOL_SCHEMA=${JSON.stringify(raw)} is neither "full" nor "compact"; using "${DEFAULT_TOOL_SCHEMA}".`,
  );
  return DEFAULT_TOOL_SCHEMA;
}

/**
 * A path with a leading `~` resolved to the home directory. Hosts that start the server without a
 * shell (Claude Desktop, the MCPB bundle's default export folder) pass `~/…` through unexpanded.
 */
export function expandHome(path: string | undefined): string | undefined {
  const value = path?.trim();
  if (!value) return undefined;
  if (value === "~") return homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) return join(homedir(), value.slice(2));
  return value;
}

function packageRoot(): string {
  // Works from src/ (tsx) and dist/ (bundled).
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 4; i++) {
    try {
      readFileSync(resolve(dir, "package.json"));
      return dir;
    } catch {
      dir = resolve(dir, "..");
    }
  }
  return process.cwd();
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const root = packageRoot();
  let version = "0.0.0";
  try {
    version = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version;
  } catch {
    /* ignore */
  }
  const preview = (env.DW_PREVIEW ?? "auto").toLowerCase();
  return {
    token: env.DATAWRAPPER_API_KEY || env.DATAWRAPPER_ACCESS_TOKEN || undefined,
    baseUrl: env.DATAWRAPPER_API_URL || undefined,
    instructions: env.DW_MCP_INSTRUCTIONS || undefined,
    preview: (["auto", "always", "never"].includes(preview) ? preview : "auto") as PreviewPolicy,
    exportDir: expandHome(env.DW_EXPORT_DIR),
    requireElicitation: env.DW_REQUIRE_ELICITATION === "true",
    version,
    skillsDir: resolve(root, "skills"),
    appHtmlPath: resolve(root, "dist/app/chart-viewer.html"),
    publicDir: resolve(root, "public"),
    requestTimeoutMs: positiveInt("DW_REQUEST_TIMEOUT_MS", env.DW_REQUEST_TIMEOUT_MS),
    toolSchema: toolSchemaVariant(env.DW_TOOL_SCHEMA),
  };
}
