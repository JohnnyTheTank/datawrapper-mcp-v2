/** Runtime configuration from environment variables. */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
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
    exportDir: env.DW_EXPORT_DIR || undefined,
    requireElicitation: env.DW_REQUIRE_ELICITATION === "true",
    version,
    skillsDir: resolve(root, "skills"),
    appHtmlPath: resolve(root, "dist/app/chart-viewer.html"),
    publicDir: resolve(root, "public"),
  };
}
