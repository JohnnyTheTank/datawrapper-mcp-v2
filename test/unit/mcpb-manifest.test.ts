import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManifest } from "../../scripts/mcpb-manifest.js";
import { expandHome, loadConfig } from "../../src/config.js";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const server = JSON.parse(readFileSync("server.json", "utf8"));
const tools = [{ name: "whoami", description: "Check the connection." }];

/** What Claude Desktop does with `mcp_config.env`: defaults, then the user's values, then `${…}`. */
function resolveEnv(manifest: ReturnType<typeof buildManifest>, user: Record<string, unknown>) {
  const values: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(manifest.user_config))
    if (field.default !== undefined) values[key] = field.default;
  Object.assign(values, user);
  return Object.fromEntries(
    Object.entries(manifest.server.mcp_config.env).map(([name, value]) => [
      name,
      value.replace(/\$\{user_config\.([^}]+)\}/g, (all, key: string) =>
        key in values ? String(values[key]) : all,
      ),
    ]),
  );
}

describe("MCPB manifest", () => {
  const manifest = buildManifest(pkg, server, tools);

  it("carries the package's identity and starts the published entry point", () => {
    expect(manifest.version).toBe(pkg.version);
    expect(manifest.name).toBe(pkg.name);
    expect(manifest.server.entry_point).toBe("server/dist/index.js");
    expect(manifest.server.mcp_config.args).toEqual([`\${__dirname}/server/dist/index.js`]);
    expect(manifest.compatibility.runtimes.node).toBe(pkg.engines.node);
  });

  it("has one setting per server.json variable; only the token is required and it is secret", () => {
    const vars = server.packages[0].environmentVariables.map((v: { name: string }) => v.name);
    expect(Object.keys(manifest.server.mcp_config.env).sort()).toEqual([...vars].sort());
    const fields = Object.entries(manifest.user_config);
    expect(fields.filter(([, f]) => f.required).map(([k]) => k)).toEqual(["api_token"]);
    expect(manifest.user_config.api_token).toMatchObject({ sensitive: true });
    // Without a default Claude Desktop passes `${user_config.x}` literally to the server.
    for (const [key, f] of fields) if (!f.required) expect(f.default, key).toBeDefined();
  });

  it("resolves to the server's defaults when only the token is set", () => {
    const env = resolveEnv(manifest, { api_token: "tok" });
    for (const value of Object.values(env)) expect(value).not.toContain("${");
    const config = loadConfig(env);
    expect(config.token).toBe("tok");
    expect(config.instructions).toBeUndefined();
    expect(config.preview).toBe("auto");
    expect(config.requireElicitation).toBe(false);
    expect(config.requestTimeoutMs).toBe(30000);
    expect(config.exportDir).toBe(join(homedir(), "Downloads", "Datawrapper"));
  });

  it("passes the user's settings through", () => {
    const env = resolveEnv(manifest, {
      api_token: "tok",
      instructions: "Titles in German",
      export_dir: "/tmp/charts",
      require_confirmation_dialog: true,
      preview: "never",
    });
    const config = loadConfig(env);
    expect(config.instructions).toBe("Titles in German");
    expect(config.exportDir).toBe("/tmp/charts");
    expect(config.requireElicitation).toBe(true);
    expect(config.preview).toBe("never");
  });

  it("fails when server.json and the settings drift apart", () => {
    const extra = structuredClone(server);
    extra.packages[0].environmentVariables.push({ name: "DW_NEW", description: "new" });
    expect(() => buildManifest(pkg, extra, tools)).toThrow(/DW_NEW/);
    const fewer = structuredClone(server);
    fewer.packages[0].environmentVariables = fewer.packages[0].environmentVariables.filter(
      (v: { name: string }) => v.name !== "DW_PREVIEW",
    );
    expect(() => buildManifest(pkg, fewer, tools)).toThrow(/DW_PREVIEW/);
    expect(() => buildManifest({ ...pkg, version: "0.0.1" }, server, tools)).toThrow(/differ/);
  });
});

describe("expandHome", () => {
  it("resolves a leading ~ and leaves other paths alone", () => {
    expect(expandHome("~")).toBe(homedir());
    expect(expandHome("~/Downloads/x")).toBe(join(homedir(), "Downloads/x"));
    expect(expandHome("~\\Downloads")).toBe(join(homedir(), "Downloads"));
    expect(expandHome("/abs/~/x")).toBe("/abs/~/x");
    expect(expandHome("~other/x")).toBe("~other/x");
    expect(expandHome("exports")).toBe("exports");
    expect(expandHome("  ")).toBeUndefined();
    expect(expandHome(undefined)).toBeUndefined();
  });
});
