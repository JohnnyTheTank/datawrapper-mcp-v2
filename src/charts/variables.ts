/**
 * Column variables: the names under which columns appear in tooltip templates (`{{ … }}`) and
 * computed-column formulas, and the local rewrite that turns near misses into the real names.
 */
import { didYouMean } from "../lib/text.js";

/**
 * Datawrapper's `columnNameToVariable`, copied from its chart bundles (lib/main.*.js; the same
 * function ships in dw-2.0.min.js and the map renderer):
 *
 *   e.toString().toLowerCase().replace(/\s+/g,"_").replace(/[^\w-]+/g,"").replace(/-/g,"_")
 *    .replace(/__+/g,"_").replace(/^_+/,"").replace(/_+$/,"").replace(/^(\d)/,"_$1")
 *    .replace(/^(and|or|in|true|false)$/,"$1_")
 *
 * `\w` is ASCII only, so umlauts, `²`, `%` and `€` disappear: "Einwohner je km²" → "einwohner_je_km".
 */
export function columnVariable(name: string): string {
  return String(name)
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^\w-]+/g, "")
    .replace(/-/g, "_")
    .replace(/__+/g, "_")
    .replace(/^_+/, "")
    .replace(/_+$/, "")
    .replace(/^(\d)/, "_$1")
    .replace(/^(and|or|in|true|false)$/, "$1_");
}

/**
 * Column name → variable as tooltips see them: columns whose variables collide get `_1`, `_2`, …
 * in column order (Datawrapper's tooltip context does the same). Pass data columns first, then
 * computed columns.
 */
export function tooltipVariables(names: Iterable<string>): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const name of names) {
    if (out.has(name)) continue;
    const base = columnVariable(name);
    let v = base;
    for (let i = 1; used.has(v); i++) v = `${base}_${i}`;
    used.add(v);
    out.set(name, v);
  }
  return out;
}

/** Formulas see every column under its plain variable (no collision suffixes). */
export function formulaVariables(names: Iterable<string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const name of names) if (!out.has(name)) out.set(name, columnVariable(name));
  return out;
}

export interface ResolveResult {
  text: string;
  /** "`a` → `b`" for every rewritten reference. */
  fixes: string[];
  /** Messages for references that match no column. */
  unknown: string[];
}

const KEYWORDS = new Set(["true", "false", "null", "and", "or", "not", "in", "symbols", "first", "length"]);
const AGGREGATE = /__(sum|mean|median|min|max)$/;

/** The rule the server described before (and agents still guess): non-alphanumerics → "_". */
const naiveKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9_]/g, "_");
const transliterate = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");

class Resolver {
  private readonly known: Set<string>;
  private readonly aliases = new Map<string, Set<string>>();
  private readonly byVariable = new Map<string, string>();

  constructor(private readonly vars: Map<string, string>) {
    this.known = new Set(vars.values());
    for (const [name, v] of vars) {
      this.byVariable.set(v, name);
      for (const alias of [
        naiveKey(name),
        columnVariable(name),
        columnVariable(transliterate(name)),
        naiveKey(transliterate(name)),
      ])
        if (alias !== v) {
          const set = this.aliases.get(alias) ?? new Set<string>();
          set.add(v);
          this.aliases.set(alias, set);
        }
    }
  }

  /** The variable an unknown identifier clearly means, if exactly one. */
  /** The variables an unknown identifier may mean (old rule, upper case, umlauts). */
  candidates(id: string): string[] {
    const candidates = new Set<string>(this.aliases.get(id) ?? []);
    const plain = columnVariable(id);
    if (this.known.has(plain)) candidates.add(plain);
    const lower = this.aliases.get(id.toLowerCase());
    if (lower) for (const v of lower) candidates.add(v);
    return [...candidates];
  }

  describe(v: string): string {
    const name = this.byVariable.get(v);
    return name !== undefined && name !== v ? `${v} (column "${name}")` : v;
  }

  suggest(id: string): string | undefined {
    const vars = [...this.known];
    const byVar = didYouMean(id, vars, 1)[0];
    if (byVar) return byVar;
    const byName = didYouMean(id, [...this.vars.keys()], 1)[0];
    return byName !== undefined ? this.vars.get(byName) : undefined;
  }

  list(max = 10): string {
    const all = [...this.vars.entries()].map(([, v]) => this.describe(v));
    return `${all.slice(0, max).join(", ")}${all.length > max ? ", …" : ""}`;
  }

  isKnown(id: string): boolean {
    return this.known.has(id);
  }

  variableOf(name: string): string | undefined {
    return this.vars.get(name);
  }
}

const STRING = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g;
const COMPARISON_BEFORE = /(==|!=|<=|>=|<|>|\bin|\bnot)$/;
const COMPARISON_AFTER = /^(==|!=|<=|>=|<|>|in\b)/;

/**
 * A quoted column name stands for the column's value where an expression expects a value: alone,
 * as a function's first argument, or in arithmetic. Text in comparisons, other arguments, array
 * literals and ternary branches stays text.
 */
function valuePosition(code: string, before: string, after: string): boolean {
  const b = before.trimEnd();
  const a = after.trimStart();
  if (COMPARISON_BEFORE.test(b) || COMPARISON_AFTER.test(a)) return false;
  // Inside an array literal or index.
  let depth = 0;
  for (const ch of code) depth += ch === "[" ? 1 : ch === "]" ? -1 : 0;
  if (depth > 0) return false;
  const okBefore = b === "" || /[(*/%-]$/.test(b);
  const okAfter = a === "" || /^[),*/%-]/.test(a);
  return okBefore && okAfter;
}

/** Rewrites identifiers in code outside string literals. */
function rewriteIdentifiers(
  code: string,
  r: Resolver,
  context: string,
  fixes: string[],
  unknown: string[],
  lambda: Set<string>,
): string {
  // Letters beyond ASCII too: `{{ Bevölkerung }}` is one (wrong) name, not "Bev" + "lkerung".
  return code.replace(/(?<![\p{L}\p{N}_.])[\p{L}_][\p{L}\p{N}_]*/gu, (id, offset: number) => {
    const rest = code.slice(offset + id.length);
    const call = /^\s*\(/.test(rest);
    if (KEYWORDS.has(id) || lambda.has(id)) return id;
    const base = id.replace(AGGREGATE, "");
    const suffix = id.slice(base.length);
    if (r.isKnown(base)) return id;
    // Function names (FORMAT, ROUND, sqrt, …) and constants (PI, E).
    if (call) return id;
    const candidates = r.candidates(base);
    if (candidates.length === 1) {
      fixes.push(`\`${id}\` → \`${candidates[0]}${suffix}\``);
      return candidates[0] + suffix;
    }
    if (candidates.length > 1) {
      unknown.push(
        `${context}: "${id}" is not a column variable; it could mean ${candidates.map((v) => r.describe(v)).join(" or ")}.`,
      );
      return id;
    }
    if (/^[A-Z][A-Z0-9_]*$/.test(id)) return id;
    const hint = r.suggest(base);
    unknown.push(
      `${context}: "${id}" is not a column variable.${hint ? ` Did you mean ${r.describe(hint)}?` : ""} Variables: ${r.list()}.`,
    );
    return id;
  });
}

/** Parameters of lambdas such as MAP(f(d) = d * 2, list): no columns. */
function lambdaNames(code: string): Set<string> {
  const names = new Set<string>();
  for (const m of code.matchAll(/\b([a-z_]\w*)\(([a-z_][\w, ]*)\)\s*=(?!=)/gi)) {
    names.add(m[1]!);
    for (const p of m[2]!.split(",")) names.add(p.trim());
  }
  return names;
}

/** Splits an expression into code and string literals and rewrites both. */
function resolveExpression(
  expr: string,
  r: Resolver,
  context: string,
  fixes: string[],
  unknown: string[],
  quotedNames: boolean,
): string {
  const parts: { code: boolean; text: string; inner?: string }[] = [];
  let last = 0;
  for (const m of expr.matchAll(STRING)) {
    parts.push({ code: true, text: expr.slice(last, m.index) });
    parts.push({ code: false, text: m[0], inner: m[1] ?? m[2] ?? "" });
    last = m.index! + m[0].length;
  }
  parts.push({ code: true, text: expr.slice(last) });
  const codeOnly = parts
    .filter((p) => p.code)
    .map((p) => p.text)
    .join(" ");
  const lambda = lambdaNames(codeOnly);

  let out = "";
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (p.code) {
      out += rewriteIdentifiers(p.text, r, context, fixes, unknown, lambda);
      continue;
    }
    const v = quotedNames ? r.variableOf(p.inner!) : undefined;
    const before = parts
      .slice(0, i)
      .map((q) => q.text)
      .join("");
    const after = parts
      .slice(i + 1)
      .map((q) => q.text)
      .join("");
    const codeBefore = parts
      .slice(0, i)
      .filter((q) => q.code)
      .map((q) => q.text)
      .join("");
    if (v !== undefined && valuePosition(codeBefore, before, after)) {
      fixes.push(`\`${p.text}\` → \`${v}\``);
      out += v;
    } else out += p.text;
  }
  return out;
}

/**
 * Rewrites the `{{ … }}` expressions of a tooltip template: quoted column names in value positions
 * and identifiers that clearly mean one column (old rule, upper case, umlauts transliterated)
 * become the column's variable; other unknown identifiers are reported with a suggestion.
 */
export function resolveTemplate(
  template: string,
  vars: Map<string, string>,
  context = "Tooltip",
): ResolveResult {
  const r = new Resolver(vars);
  const fixes: string[] = [];
  const unknown: string[] = [];
  const text = template.replace(/\{\{([\s\S]*?)\}\}/g, (_, inner: string) => {
    return `{{${resolveExpression(inner, r, context, fixes, unknown, true)}}}`;
  });
  return { text, fixes: [...new Set(fixes)], unknown: [...new Set(unknown)] };
}

/** Rewrites a computed-column formula: identifiers only (string literals stay text). */
export function resolveFormula(formula: string, vars: Map<string, string>, context: string): ResolveResult {
  const r = new Resolver(vars);
  const fixes: string[] = [];
  const unknown: string[] = [];
  const text = resolveExpression(formula, r, context, fixes, unknown, false);
  return { text, fixes: [...new Set(fixes)], unknown: [...new Set(unknown)] };
}

/** Columns whose variable is not simply the lower-cased name: the ones agents get wrong. */
export function surprisingVariables(vars: Map<string, string>): [string, string][] {
  return [...vars].filter(([name, v]) => name.toLowerCase() !== v);
}
