/** Test harness: in-process MCP client against the real server factory with a fake Datawrapper API. */
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { loadConfig } from "../src/config.js";
import { createServer } from "../src/server.js";

export type Route = (req: {
  method: string;
  path: string;
  query: URLSearchParams;
  body: string;
}) => Response | Promise<Response | undefined> | undefined;

export interface FakeApi {
  fetch: typeof fetch;
  calls: { method: string; path: string; body: string }[];
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function fakeApi(routes: Route[]): FakeApi {
  const calls: FakeApi["calls"] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = init?.method ?? "GET";
    const path = url.pathname.replace(/^\/v3/, "");
    const body =
      typeof init?.body === "string"
        ? init.body
        : init?.body
          ? new TextDecoder().decode(init.body as Uint8Array)
          : "";
    calls.push({ method, path, body });
    for (const r of routes) {
      const res = await r({ method, path, query: url.searchParams, body });
      if (res) return res;
    }
    return json({ message: `no fake route for ${method} ${path}` }, 404);
  }) as typeof fetch;
  return { fetch: f, calls };
}

/** Answer of a fake client to a confirmation dialog (`elicitation/create`). */
export type Elicit = (message: string) => {
  action: "accept" | "decline" | "cancel";
  content?: { confirm: boolean };
};

/**
 * `elicit` makes the client declare elicitation support and answer every dialog with it (the
 * client SDK fulfils `input_required` results through this handler and retries the call).
 */
export async function connect(
  api: FakeApi | null,
  env: Record<string, string> = {},
  token = "test-token",
  elicit?: Elicit,
) {
  const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never", ...env }), token };
  const handler = createMcpHandler((ctx) =>
    createServer({ config, tokenFor: () => token, fetch: api?.fetch }, ctx),
  );
  const transport = new StreamableHTTPClientTransport(new URL("http://test.local/mcp"), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  });
  const client = new Client(
    { name: "test", version: "1.0.0" },
    {
      versionNegotiation: { mode: "auto" },
      ...(elicit ? { capabilities: { elicitation: { form: {} } } } : {}),
    },
  );
  if (elicit) client.setRequestHandler("elicitation/create", async (req) => elicit(req.params.message));
  await client.connect(transport);
  return {
    client,
    async call(name: string, args: Record<string, unknown> = {}) {
      const res = await client.callTool({ name, arguments: args });
      const textOut = (res.content as { type: string; text?: string }[])
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
      return { ...res, text: textOut };
    },
    async close() {
      await client.close();
      await handler.close();
    },
  };
}
