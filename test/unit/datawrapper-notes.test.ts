import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Format of docs/datawrapper/ (bugs, documentation gaps, plan limits, API gaps, editor/API
 * differences, quirks of Datawrapper). The rules are described in docs/datawrapper/README.md.
 */
const ROOT = join(import.meta.dirname, "../..");
const DIR = join(ROOT, "docs/datawrapper");

const FILES: Record<string, { prefix: string; fields: string[] }> = {
  "bugs.md": { prefix: "BUG", fields: ["Observed", "Expected", "Reproduce", "Server handling"] },
  "documentation.md": { prefix: "DOC", fields: ["Docs", "Actual", "Server handling"] },
  "plan-limits.md": {
    prefix: "PLAN",
    fields: ["Needs", "On a free account", "How to test", "Server handling"],
  },
  "api-gaps.md": { prefix: "API", fields: ["Wanted", "Today", "Server handling"] },
  "editor-vs-api.md": { prefix: "EDIT", fields: ["Editor", "API", "Server handling"] },
  "quirks.md": { prefix: "QUIRK", fields: ["Observed", "Server handling"] },
};
const COMMON = ["Reported", "Sources"];
const STATUS = new Set(["open", "unconfirmed", "fixed upstream", "cannot reproduce", "tested"]);
const EVIDENCE = new Set(["live", "docs", "bundle", "blog", "workaround", "inferred"]);
const ID_REF = /\b(BUG|DOC|PLAN|API|EDIT|QUIRK)-\d{3}\b/g;
const REPO_PATH = /^(src|test|skills|scripts|research|docs|app|evals)\/[^\s*?]+$/;

interface Entry {
  file: string;
  id: string;
  num: number;
  head: Record<string, string>;
  fields: Record<string, string>;
}

function parse(file: string): { entries: Entry[]; problems: string[] } {
  const { prefix } = FILES[file]!;
  const text = readFileSync(join(DIR, file), "utf8");
  const problems: string[] = [];
  const entries: Entry[] = [];
  for (const block of text.split(/^### /m).slice(1)) {
    const [heading = "", ...lines] = block.split("\n");
    const m = heading.match(/^([A-Z]+)-(\d{3}) \S/);
    if (!m || m[1] !== prefix) {
      problems.push(`${file}: heading "${heading}" is not "${prefix}-NNN Title"`);
      continue;
    }
    const id = `${m[1]}-${m[2]}`;
    const bullets = lines.filter((l) => l.startsWith("- **"));
    const head: Record<string, string> = {};
    for (const part of (bullets[0] ?? "").replace(/^- /, "").split(" · ")) {
      const kv = part.match(/^\*\*([^*]+):\*\* (.+)$/);
      if (kv) head[kv[1]!] = kv[2]!.trim();
    }
    const fields: Record<string, string> = {};
    for (const l of bullets.slice(1)) {
      const kv = l.match(/^- \*\*([^*]+):\*\* (.+)$/);
      if (kv) fields[kv[1]!] = kv[2]!.trim();
      else problems.push(`${id}: line is not "- **Field:** text": ${l}`);
    }
    entries.push({ file, id, num: Number(m[2]), head, fields });
  }
  return { entries, problems };
}

const parsed = Object.keys(FILES).map(parse);
const entries = parsed.flatMap((p) => p.entries);
const ids = new Set(entries.map((e) => e.id));

describe("docs/datawrapper", () => {
  it("has exactly the six category files plus the README", () => {
    const md = readdirSync(DIR).filter((f) => f.endsWith(".md"));
    expect(md.sort()).toEqual(["README.md", ...Object.keys(FILES)].sort());
  });

  it("has well-formed headings and field lines", () => {
    expect(parsed.flatMap((p) => p.problems)).toEqual([]);
    expect(entries.length).toBeGreaterThan(0);
  });

  it("numbers entries 001, 002, … per file without gaps or duplicates", () => {
    for (const file of Object.keys(FILES)) {
      const nums = entries.filter((e) => e.file === file).map((e) => e.num);
      expect(nums, file).toEqual(nums.map((_, i) => i + 1));
    }
  });

  it("gives every entry its header fields with allowed values", () => {
    const problems: string[] = [];
    for (const e of entries) {
      const { Area, Status, Evidence } = e.head;
      const verified = e.head["Last verified"];
      if (!Area) problems.push(`${e.id}: Area missing`);
      if (!Status || !STATUS.has(Status)) problems.push(`${e.id}: Status "${Status}"`);
      if (Status === "tested" && !e.id.startsWith("PLAN"))
        problems.push(`${e.id}: "tested" is for PLAN only`);
      const ev = (Evidence ?? "").split(",").map((s) => s.trim());
      if (!Evidence || ev.some((v) => !EVIDENCE.has(v))) problems.push(`${e.id}: Evidence "${Evidence}"`);
      if (!verified || !/^(never|\d{4}-\d{2}-\d{2}\b.*)$/.test(verified))
        problems.push(`${e.id}: Last verified "${verified}"`);
    }
    expect(problems).toEqual([]);
  });

  it("gives every entry the fields of its category", () => {
    const problems: string[] = [];
    for (const e of entries) {
      const want = [...FILES[e.file]!.fields, ...COMMON];
      for (const f of want) if (!e.fields[f]) problems.push(`${e.id}: ${f} missing`);
      for (const f of Object.keys(e.fields))
        if (!want.includes(f)) problems.push(`${e.id}: unknown field ${f}`);
      const reported = e.fields.Reported;
      if (reported && !/^(no|n\/a|\d{4}-\d{2}-\d{2} .+)$/.test(reported))
        problems.push(`${e.id}: Reported "${reported}" is not no, n/a or "YYYY-MM-DD where"`);
    }
    expect(problems).toEqual([]);
  });

  it("refers only to entries that exist", () => {
    const missing: string[] = [];
    for (const file of ["README.md", ...Object.keys(FILES)]) {
      const text = readFileSync(join(DIR, file), "utf8").replace(/```[\s\S]*?```/g, "");
      for (const ref of text.match(ID_REF) ?? []) if (!ids.has(ref)) missing.push(`${file}: ${ref}`);
    }
    expect(missing).toEqual([]);
  });

  it("names only repository paths that exist", () => {
    const missing: string[] = [];
    for (const file of ["README.md", ...Object.keys(FILES)]) {
      const text = readFileSync(join(DIR, file), "utf8");
      for (const [, code] of text.matchAll(/`([^`\n]+)`/g)) {
        const path = code!.replace(/:\d+$/, "");
        if (REPO_PATH.test(path) && !existsSync(join(ROOT, path))) missing.push(`${file}: ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
