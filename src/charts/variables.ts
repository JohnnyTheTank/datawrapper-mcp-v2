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

const COMPARISON_BEFORE = /(==|!=|<=|>=|<|>|\bin|\bnot)$/;
const COMPARISON_AFTER = /^(==|!=|<=|>=|<|>|in\b)/;
/** Characters of context around a string literal that `valuePosition` needs. */
const CONTEXT = 8;
/** Unknown names reported per template or formula; the rest are left out. */
const MAX_UNKNOWN = 5;

/**
 * A quoted column name stands for the column's value where an expression expects a value: alone,
 * as a function's first argument, or in arithmetic. Text in comparisons, other arguments, array
 * literals and ternary branches stays text. `b`/`a`: the trimmed text right before/after the literal.
 */
function valuePosition(inArray: boolean, b: string, a: string): boolean {
  if (inArray || COMPARISON_BEFORE.test(b) || COMPARISON_AFTER.test(a)) return false;
  return (b === "" || /[(*/%-]$/.test(b)) && (a === "" || /^[),*/%-]/.test(a));
}

/**
 * Code and string literals ("…" / '…' with backslash escapes), in one pass: a regex for the
 * literals rescans the rest of the expression from every quote of a run of escaped quotes.
 */
function tokenize(expr: string): { code: boolean; text: string; inner?: string }[] {
  const parts: { code: boolean; text: string; inner?: string }[] = [];
  let last = 0;
  let i = 0;
  while (i < expr.length) {
    const q = expr[i];
    if (q !== '"' && q !== "'") {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < expr.length && expr[j] !== q) j += expr[j] === "\\" ? 2 : 1;
    if (j >= expr.length) break; // unclosed: the rest is code
    parts.push({ code: true, text: expr.slice(last, i) });
    parts.push({ code: false, text: expr.slice(i, j + 1), inner: expr.slice(i + 1, j) });
    last = i = j + 1;
  }
  parts.push({ code: true, text: expr.slice(last) });
  return parts;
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
    let k = offset + id.length;
    while (code[k] === " " || code[k] === "\t" || code[k] === "\n") k++;
    const call = code[k] === "(";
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
    if (unknown.length >= MAX_UNKNOWN) return id;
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
  const parts = tokenize(expr);
  const codeOnly = parts
    .filter((p) => p.code)
    .map((p) => p.text)
    .join(" ");
  const lambda = lambdaNames(codeOnly);
  // The trimmed text after each part (CONTEXT characters), built from the end in linear time.
  const heads: string[] = new Array(parts.length + 1).fill("");
  for (let i = parts.length - 1; i >= 0; i--) {
    const t = parts[i]!.text.trimStart();
    heads[i] = t ? `${t.slice(0, CONTEXT)}${heads[i + 1]}`.slice(0, CONTEXT) : heads[i + 1]!;
  }

  let out = "";
  let tail = ""; // the trimmed text before the current part (last CONTEXT characters)
  let depth = 0; // open "[" in the code so far
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (p.code) {
      out += rewriteIdentifiers(p.text, r, context, fixes, unknown, lambda);
      for (const ch of p.text) depth += ch === "[" ? 1 : ch === "]" ? -1 : 0;
    } else {
      const v = quotedNames ? r.variableOf(p.inner!) : undefined;
      if (v !== undefined && valuePosition(depth > 0, tail, heads[i + 1]!)) {
        fixes.push(`\`${p.text}\` → \`${v}\``);
        out += v;
      } else out += p.text;
    }
    const t = p.text.trimEnd();
    if (t) tail = `${tail}${t.slice(-CONTEXT)}`.slice(-CONTEXT);
  }
  return out;
}

/**
 * "{{ … }}" placeholders of a tooltip template as [start, end) ranges: from "{{" to the first "}",
 * which must be followed by a second "}" — the matches of /\{\{([^}]*)\}\}/g, found in one pass.
 * That regex rescanned the rest of the template from every "{{", quadratic in its length.
 */
function placeholderRanges(tpl: string): [number, number][] {
  const out: [number, number][] = [];
  let close = -1; // first "}" at or after i + 2 whenever close >= i + 2; only moves forward
  for (let i = tpl.indexOf("{{"); i !== -1; ) {
    if (close < i + 2) close = tpl.indexOf("}", i + 2);
    if (close === -1) break;
    if (tpl[close + 1] === "}") {
      out.push([i, close + 2]);
      i = tpl.indexOf("{{", close + 2);
    } else i = tpl.indexOf("{{", i + 1);
  }
  return out;
}

/** The "{{ … }}" placeholders of a tooltip template (see placeholderRanges). */
export function placeholders(tpl: string): string[] {
  return placeholderRanges(tpl).map(([a, b]) => tpl.slice(a, b));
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
  let text = "";
  let last = 0;
  for (const [start, end] of placeholderRanges(template)) {
    const inner = template.slice(start + 2, end - 2);
    text += `${template.slice(last, start)}{{${resolveExpression(inner, r, context, fixes, unknown, true)}}}`;
    last = end;
  }
  text += template.slice(last);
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
