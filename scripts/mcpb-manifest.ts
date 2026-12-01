/**
 * The MCPB manifest (Claude Desktop extension) built from package.json and server.json, so the
 * version, description and settings never drift from the npm package and the MCP Registry entry.
 * Used by scripts/build-mcpb.ts; checked by test/unit/mcpb-manifest.test.ts.
 */

export const MCPB_MANIFEST_VERSION = "0.3";
/** The bundle's file name; stable so that `releases/latest/download/<name>` always works. */
export const MCPB_FILE = "datawrapper-mcp.mcpb";
/** Where the npm package sits inside the bundle. */
export const SERVER_DIR = "server";

interface PackageJson {
  name: string;
  version: string;
  author: string;
  license: string;
  homepage: string;
  bugs: string;
  keywords: string[];
  engines: { node: string };
  bin: Record<string, string>;
}

interface ServerJson {
  title: string;
  description: string;
  version: string;
  repository: { url: string };
  packages: { environmentVariables: { name: string; description: string; isRequired?: boolean }[] }[];
}

type UserConfigType = "string" | "number" | "boolean" | "directory" | "file";

interface UserConfigField {
  /** Key in `user_config` (what Claude Desktop stores). */
  key: string;
  type: UserConfigType;
  title: string;
  /** Replaces server.json's description where the settings dialog needs more (or other) words. */
  description?: string;
  sensitive?: boolean;
  /**
   * Every optional field has a default: Claude Desktop leaves `${user_config.x}` unreplaced when a
   * field has neither a value nor a default, and a default is inserted literally (`${HOME}` in it
   * is not resolved, hence `~`, which the server expands).
   */
  default?: string | number | boolean;
  min?: number;
}

/**
 * The settings dialog, one field per environment variable of server.json. A variable in
 * server.json without an entry here fails the build (and the test).
 */
export const USER_CONFIG: Record<string, UserConfigField> = {
  DATAWRAPPER_API_KEY: {
    key: "api_token",
    type: "string",
    title: "Datawrapper API token",
    description:
      "Create one at https://app.datawrapper.de/account/api-tokens with the scopes chart:read, chart:write, folder:read and folder:write (optional: team:read, auth:read, auth:write). Stored in the system keychain.",
    sensitive: true,
  },
  DW_MCP_INSTRUCTIONS: {
    key: "instructions",
    type: "string",
    title: "House style (optional)",
    description:
      "Rules for every chart, appended to the server instructions, e.g. 'Titles in German, source always Destatis'.",
    default: "",
  },
  DW_EXPORT_DIR: {
    key: "export_dir",
    type: "directory",
    title: "Export folder",
    description: "Where export_chart saves PNG, SVG and PDF files when asked to save them.",
    default: "~/Downloads/Datawrapper",
  },
  DW_PREVIEW: {
    key: "preview",
    type: "string",
    title: "Automatic previews",
    description:
      "PNG preview after create/update/publish: auto (always) or never. Each preview counts as an export in Datawrapper's quota.",
    default: "auto",
  },
  DW_REQUIRE_ELICITATION: {
    key: "require_confirmation_dialog",
    type: "boolean",
    title: "Confirm only through dialogs",
    default: false,
  },
  DW_REQUEST_TIMEOUT_MS: {
    key: "request_timeout_ms",
    type: "number",
    title: "Request timeout (ms)",
    default: 30000,
    min: 1000,
  },
};

export interface ManifestTool {
  name: string;
  description: string;
}

export function buildManifest(pkg: PackageJson, server: ServerJson, tools: ManifestTool[]) {
  if (pkg.version !== server.version)
    throw new Error(`package.json ${pkg.version} and server.json ${server.version} differ`);
  const vars = server.packages[0]?.environmentVariables ?? [];
  const missing = vars.filter((v) => !USER_CONFIG[v.name]).map((v) => v.name);
  if (missing.length)
    throw new Error(`server.json variables without a field in USER_CONFIG: ${missing.join(", ")}`);
  const stale = Object.keys(USER_CONFIG).filter((name) => !vars.some((v) => v.name === name));
  if (stale.length) throw new Error(`USER_CONFIG fields not in server.json: ${stale.join(", ")}`);

  const userConfig: Record<string, Record<string, unknown>> = {};
  const env: Record<string, string> = {};
  for (const v of vars) {
    const f = USER_CONFIG[v.name] as UserConfigField;
    userConfig[f.key] = {
      type: f.type,
      title: f.title,
      description: f.description ?? v.description,
      required: !!v.isRequired,
      ...(f.sensitive ? { sensitive: true } : {}),
      ...(f.default !== undefined ? { default: f.default } : {}),
      ...(f.min !== undefined ? { min: f.min } : {}),
    };
    env[v.name] = `\${user_config.${f.key}}`;
  }

  const bin = Object.values(pkg.bin)[0];
  if (!bin) throw new Error("package.json has no bin entry");
  const entry = `${SERVER_DIR}/${bin}`;
  return {
    $schema: `https://raw.githubusercontent.com/modelcontextprotocol/mcpb/main/schemas/mcpb-manifest-v${MCPB_MANIFEST_VERSION}.schema.json`,
    manifest_version: MCPB_MANIFEST_VERSION,
    name: pkg.name,
    display_name: server.title,
    version: pkg.version,
    description: server.description,
    long_description:
      "Create, style, preview and publish Datawrapper charts, maps and tables from Claude: all 25 chart types, choropleth and locator maps, skills, and an interactive chart viewer.\n\nThis extension runs on your computer: your API token stays in the system keychain, exports are saved to a local folder and house rules apply to every chart. Charts and quota stay in your own Datawrapper workspace.\n\nCommunity project, not affiliated with Datawrapper GmbH.",
    author: { name: pkg.author, url: "https://github.com/JohnnyTheTank" },
    repository: { type: "git", url: server.repository.url },
    homepage: pkg.homepage,
    documentation: `${pkg.homepage.replace(/#.*$/, "")}#-run-locally`,
    support: pkg.bugs,
    icon: "icon.png",
    icons: [
      { src: "icon.png", size: "256x256", theme: "light" },
      { src: "icon-dark.png", size: "256x256", theme: "dark" },
    ],
    server: {
      type: "node",
      entry_point: entry,
      mcp_config: { command: "node", args: [`\${__dirname}/${entry}`], env },
    },
    tools,
    tools_generated: false,
    keywords: pkg.keywords,
    license: pkg.license,
    compatibility: {
      platforms: ["darwin", "win32", "linux"],
      runtimes: { node: pkg.engines.node },
    },
    user_config: userConfig,
  };
}
