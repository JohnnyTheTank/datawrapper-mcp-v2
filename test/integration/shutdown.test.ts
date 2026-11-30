/** Graceful shutdown against a real Node HTTP server (the same `serve()` the HTTP server uses). */
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type DrainableServer, gracefulShutdown } from "../../src/http/shutdown.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const servers: DrainableServer[] = [];

async function start(slowMs: number) {
  const app = new Hono();
  app.get("/slow", async (c) => {
    await sleep(slowMs);
    return c.text("done");
  });
  app.get("/fast", (c) => c.text("ok"));
  const server = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" }) as unknown as DrainableServer & {
    address(): AddressInfo;
  };
  servers.push(server);
  await once(server as never, "listening");
  const url = `http://127.0.0.1:${server.address().port}`;
  const calls: string[] = [];
  const exit = vi.fn((code: number) => calls.push(`exit ${code}`));
  const beforeExit = vi.fn(() => calls.push("flush"));
  return { server, url, exit, beforeExit, calls };
}

afterEach(() => {
  for (const s of servers.splice(0)) {
    s.closeAllConnections?.();
    s.close();
  }
});

describe("graceful shutdown", () => {
  it("refuses new connections, lets running requests finish, then flushes and exits", async () => {
    const { server, url, exit, beforeExit, calls } = await start(400);
    const shutdown = gracefulShutdown(server, { timeoutMs: 10_000, exit, beforeExit, log: () => {} });
    // A keep-alive connection that is idle when the signal comes must not hold up the exit.
    expect(await (await fetch(`${url}/fast`)).text()).toBe("ok");
    const slow = fetch(`${url}/slow`);
    await sleep(100);
    const t0 = Date.now();
    shutdown("SIGTERM");
    await expect(fetch(`${url}/fast`, { headers: { connection: "close" } })).rejects.toThrow();
    expect(exit).not.toHaveBeenCalled();
    expect(await (await slow).text()).toBe("done");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0), { timeout: 2000 });
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(calls).toEqual(["flush", "exit 0"]);
    expect(beforeExit).toHaveBeenCalledTimes(1);
  });

  it("closes requests that outlast the deadline", async () => {
    const { server, url, exit, calls } = await start(5000);
    const log: string[] = [];
    const shutdown = gracefulShutdown(server, {
      timeoutMs: 200,
      exit,
      beforeExit: () => calls.push("flush"),
      log: (l) => log.push(l),
    });
    const slow = fetch(`${url}/slow`).then(
      () => "answered",
      () => "closed",
    );
    await sleep(100);
    shutdown("SIGTERM");
    expect(await slow).toBe("closed");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0), { timeout: 1000 });
    expect(calls).toEqual(["flush", "exit 0"]);
    expect(log.join("\n")).toMatch(/waiting up to 0 s for 1 open request[\s\S]*deadline reached/);
  });

  it("runs onDrain at the signal and waits for an asynchronous beforeExit", async () => {
    const { server, exit, calls } = await start(0);
    const shutdown = gracefulShutdown(server, {
      timeoutMs: 10_000,
      exit,
      onDrain: () => calls.push("drain"),
      beforeExit: async () => {
        await sleep(100);
        calls.push("flush");
      },
      log: () => {},
    });
    shutdown("SIGTERM");
    expect(calls).toEqual(["drain"]);
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0), { timeout: 2000 });
    expect(calls).toEqual(["drain", "flush", "exit 0"]);
  });

  it("does not wait longer than beforeExitTimeoutMs", async () => {
    const { server, exit, calls } = await start(0);
    const shutdown = gracefulShutdown(server, {
      timeoutMs: 10_000,
      exit,
      beforeExit: () => sleep(5000),
      beforeExitTimeoutMs: 100,
      log: () => {},
    });
    const t0 = Date.now();
    shutdown("SIGTERM");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0), { timeout: 2000 });
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(calls).toEqual(["exit 0"]);
  });

  it("exits at once on a second signal", async () => {
    const { server, url, exit, calls } = await start(5000);
    const shutdown = gracefulShutdown(server, {
      timeoutMs: 10_000,
      exit,
      beforeExit: () => calls.push("flush"),
      log: () => {},
    });
    const slow = fetch(`${url}/slow`).catch(() => undefined);
    await sleep(100);
    shutdown("SIGTERM");
    shutdown("SIGINT");
    expect(calls).toEqual(["flush", "exit 1"]);
    shutdown("SIGTERM");
    expect(exit).toHaveBeenCalledTimes(1);
    await slow;
  });
});
