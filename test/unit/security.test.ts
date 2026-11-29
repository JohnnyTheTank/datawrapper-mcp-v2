/** Local hardening: export files stay inside the export directory; resource ids are validated. */
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
