/**
 * Local hardening: export files stay inside the export directory; resource ids are validated.
 * HTTP hardening: rate-limit buckets, IPv6 grouping, token sealing with rotated keys.
 */
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EncryptJWT, errors } from "jose";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hasMarkdown } from "../../src/charts/checks.js";
import { deriveKeys, seal, signClientId, unseal, verifyClientId } from "../../src/http/crypto.js";
import { ipRateKey, RateLimiter } from "../../src/http/rate-limit.js";
import { saveExport } from "../../src/tools/publish.js";
import { connect, fakeApi } from "../helpers.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "dw-export-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const bytes = new TextEncoder().encode("png");

describe("export_chart save_to", () => {
  it("writes inside the export directory, also into subfolders", async () => {
    const dir = join(root, "exports");
    const a = await saveExport(dir, "chart", "png", bytes, false);
    expect(a).toEqual({ file: join(await realpath(dir), "chart.png") });
    expect("file" in (await saveExport(dir, "sub/chart", "png", bytes, false))).toBe(true);
  });

  it("refuses paths that leave the directory", async () => {
    const dir = join(root, "exports");
    for (const name of ["../evil", "/etc/evil", "sub/../../evil", ""])
      expect(await saveExport(dir, name, "png", bytes, false), name).toHaveProperty("error");
  });

  it("does not follow symlinks out of the directory", async () => {
    const dir = join(root, "exports");
    const outside = join(root, "outside");
    await saveExport(dir, "x", "png", bytes, false);
    await mkdir(outside);
    await symlink(outside, join(dir, "link"));
    expect(await saveExport(dir, "link/evil", "png", bytes, false)).toHaveProperty("error");
    await writeFile(join(outside, "target.png"), "keep");
    await symlink(join(outside, "target.png"), join(dir, "file.png"));
    expect(await saveExport(dir, "file", "png", bytes, true)).toHaveProperty("error");
    expect(await readFile(join(outside, "target.png"), "utf8")).toBe("keep");
  });

  it("replaces existing files only with overwrite", async () => {
    const dir = join(root, "exports");
    await saveExport(dir, "chart", "png", bytes, false);
    const again = await saveExport(dir, "chart", "png", bytes, false);
    expect(again).toHaveProperty("error");
    expect((again as { error: string }).error).toContain("overwrite: true");
    expect(await saveExport(dir, "chart", "png", bytes, true)).toHaveProperty("file");
  });
});

describe("chart resources", () => {
  it("reject ids that are not chart ids before calling the API", async () => {
    const api = fakeApi([]);
    const session = await connect(api);
    for (const uri of ["datawrapper://charts/..%2Fme", "datawrapper://charts/abc%3Fx=1/data"])
      await expect(session.client.readResource({ uri })).rejects.toThrow();
    expect(api.calls).toEqual([]);
    await session.close();
  });
});

describe("rate limiter", () => {
  const clock = () => {
    const c = { t: 0, now: () => c.t };
    return c;
  };

  it("refills over a minute", () => {
    const c = clock();
    const l = new RateLimiter(2, 100, c.now);
    expect([l.take("a"), l.take("a"), l.take("a")]).toEqual([true, true, false]);
    c.t += 30_000;
    expect([l.take("a"), l.take("a")]).toEqual([true, false]);
  });

  it("drops full buckets first when over the cap", () => {
    const c = clock();
    const l = new RateLimiter(2, 2, c.now);
    l.take("idle");
    c.t += 60_000; // "idle" is full again: it holds no state
    l.take("a");
    c.t += 1;
    l.take("b");
    l.take("b");
    expect(l.take("b")).toBe(false);
    l.take("c"); // over the cap
    expect(l.size).toBe(2);
    expect(l.take("b")).toBe(false); // still limited
  });

  it("does not let a flood of new keys reset a limited bucket", () => {
    const c = clock();
    const l = new RateLimiter(2, 3, c.now);
    l.take("victim");
    l.take("victim");
    expect(l.take("victim")).toBe(false);
    for (let i = 0; i < 50; i++) {
      c.t += 10;
      l.take(`flood-${i}`);
    }
    expect(l.size).toBeLessThanOrEqual(3);
    expect(l.take("victim")).toBe(false);
  });
});

describe("rate-limit keys", () => {
  it("groups IPv6 addresses per /64 and keeps IPv4 as is", () => {
    const k = ipRateKey("2001:db8:1:2:3:4:5:6");
    expect(k).toBe("2001:db8:1:2::/64");
    expect(ipRateKey("2001:DB8:1:2::7")).toBe(k);
    expect(ipRateKey("2001:0db8:0001:0002:ffff::1")).toBe(k);
    expect(ipRateKey("2001:db8:1:3::1")).not.toBe(k);
    expect(ipRateKey("::1")).toBe("0:0:0:0::/64");
    expect(ipRateKey("fe80::1%en0")).toBe("fe80:0:0:0::/64");
    expect(ipRateKey("2001:db8:1:2::1.2.3.4")).toBe(k);
    expect(ipRateKey("203.0.113.7")).toBe("203.0.113.7");
    expect(ipRateKey("unknown")).toBe("unknown");
  });
});

describe("table Markdown check", () => {
  it("finds bold, links, images, superscripts and code fences", () => {
    for (const c of [
      "**bold**",
      "^2^",
      "~~~",
      "see [link](https://example.com) here",
      "[a[](x)",
      "[[](x)",
      "[a](()",
      "![](",
      "![alt](",
      "!![x](",
      "a ![b[c](d",
      "x\n[a\nb](c\n)",
    ])
      expect(hasMarkdown(c), c).toBe(true);
    for (const c of [
      "plain",
      "**",
      "****",
      "^^",
      "~~",
      "[a]",
      "[](x)",
      "[a]()",
      "[a]()x)",
      "[a](b",
      "[a] (b)",
      "[a]](b)",
      "a](b)",
      "[a](b[c](",
      "!(a)[b]",
    ])
      expect(hasMarkdown(c), c).toBe(false);
  });

  it("stays linear on long cells without Markdown", () => {
    const n = 1_000_000;
    const start = performance.now();
    for (const c of ["[".repeat(n), "![".repeat(n / 2), "[a](".repeat(n / 4), `**${"a".repeat(n)}`])
      expect(hasMarkdown(c)).toBe(false);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("OAuth token sealing", () => {
  const ISS = "https://mcp.example.com";
  const oldSecret = "o".repeat(40);
  const newSecret = "n".repeat(40);

  it("accepts tokens and client ids of a previous secret and issues with the current one", async () => {
    const before = deriveKeys(oldSecret, ISS);
    const rotated = deriveKeys(newSecret, ISS, [oldSecret]);
    const after = deriveKeys(newSecret, ISS);
    const old = await seal(before, "refresh", { uid: 1 }, 60);
    expect((await unseal(rotated, "refresh", old)).uid).toBe(1);
    await expect(unseal(after, "refresh", old)).rejects.toBeInstanceOf(errors.JWEDecryptionFailed);
    const fresh = await seal(rotated, "refresh", { uid: 2 }, 60);
    expect((await unseal(after, "refresh", fresh)).uid).toBe(2);
    await expect(unseal(before, "refresh", fresh)).rejects.toThrow();

    const clientId = await signClientId(before, { redirect_uris: ["https://c.example/cb"] });
    expect(await verifyClientId(rotated, clientId)).toEqual({ redirect_uris: ["https://c.example/cb"] });
    expect(await verifyClientId(after, clientId)).toBeUndefined();
  });

  it("rejects short previous secrets and ignores the current one in the list", () => {
    expect(() => deriveKeys(newSecret, ISS, ["short"])).toThrow(/OAUTH_SECRET_PREVIOUS/);
    expect(deriveKeys(newSecret, ISS, [newSecret, oldSecret]).previous).toHaveLength(1);
  });

  it("does not try older keys for an expired token", async () => {
    const keys = deriveKeys(newSecret, ISS, [oldSecret]);
    const expired = await new EncryptJWT({ knd: "access" })
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setIssuer(ISS)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 120)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .encrypt(keys.enc);
    await expect(unseal(keys, "access", expired)).rejects.toBeInstanceOf(errors.JWTExpired);
  });

  it("only accepts dir + A256GCM", async () => {
    const keys = deriveKeys(newSecret, ISS);
    // Same 32-byte key, other content encryption: decryptable, but not what seal() issues.
    const other = await new EncryptJWT({ knd: "access" })
      .setProtectedHeader({ alg: "dir", enc: "A128CBC-HS256" })
      .setIssuer(ISS)
      .setExpirationTime("1h")
      .encrypt(keys.enc);
    await expect(unseal(keys, "access", other)).rejects.toThrow(/not allowed/);
    expect(await unseal(keys, "access", await seal(keys, "access", {}, 60))).toMatchObject({ knd: "access" });
  });
});
