---
name: tooltips-and-number-formats
description: Format numbers and dates in Datawrapper (numeral.js and dayjs format strings, prefixes, suffixes, divisors) and write custom tooltip templates with {{ }} expressions. Use when values, axes, labels or hover tooltips need specific formatting.
---

# Number formats and tooltips

## Number format strings (numeral.js)

| Format   | 1234.567     | Notes                                              |
| -------- | ------------ | -------------------------------------------------- |
| `0`      | 1235         | integer                                            |
| `0,0`    | 1,235        | thousands separator (locale-aware: 1.235 in de-DE) |
| `0.0`    | 1234.6       | one decimal                                        |
| `0,0.00` | 1,234.57     | two decimals                                       |
| `0.[0]`  | 1234.6 / 12  | optional decimal (dropped when zero)               |
| `0a`     | 1k           | abbreviate (k, m, b) — `0.0a` → 1.2k               |
| `0%`     | (25 →) 25%   | appends a % sign — Datawrapper does **not** multiply (verified) |
| `+0`     | +1235        | always show sign (changes, differences)            |
| `(0)`    | (1235)       | accounting negatives                               |
| `$0,0`   | $1,235       | currency of the **locale** ($ → £ in en-GB, € in de-DE) |
| `0;0`    | 1234 / 12,345 | thousands separator only from 10,000 up           |
| `\|0\|`  | 1235 for −1235 | drop the minus sign (population pyramids, split bars) |
| `0o`     | 1235th       | ordinal                                            |
| `0,0e+0` | 1e+3         | scientific                                         |
| `0.0[0000]` | 1234.567  | at least one, up to five decimals                  |
| `H:M`    | 20:34 (minutes) | durations                                       |

Shares stored as 0–1 (0.25): multiply them (`number_divisor: -2` = ×100) and use `0%` or `number_append: " %"`. A fixed currency regardless of locale: `number_prepend: "$"`.

The `style` field sets formats everywhere at once:

- `number_format` — value labels, tooltips, map legend
- `number_append` / `number_prepend` — unit before/after (`" %"`, `"€ "`, `" Mio."`)
- `number_divisor` — 3 = thousands, 6 = millions, 9 = billions (state the unit in append or intro!)
- `y_format` / `x_format` — axis labels

Locale (`language: "de-DE"`) controls separators: 1,234.5 (en) vs 1.234,5 (de).

## Date formats (dayjs)

`YYYY` 2024 · `YY` 24 · `'YY` '24 · `MMM` Mar · `MMMM` March · `MMM 'YY` Mar '24 · `D MMM YYYY` 5 Mar 2024 · `[Q]Q YYYY` Q1 2024 · `w`/`wo` week · `B` '19-'20 / `BB` 2019-20 (seasons) · `L`, `LL` localized dates. Use for `x_format` on line/column charts and in tooltips (`tooltip-x-format`).

- `[text]` inserts literal text (`[Week] w`).
- `~~` gives the first tick its own format: `YYYY~~'YY` → 2015, '16, '17.
- `|` makes two-line ticks: `MMM|YYYY` (the part after `|` is shown once per change).
- Years on the x axis are formatted `YYYY` automatically for line charts (Datawrapper would otherwise show "Jan 2018, Apr …" for few years).
- A reversed `x_range` ([2020, 2000]) inverts a time axis.

## Tooltip templates

Custom templates work on **maps** and **scatter plots** (`style.tooltip`). Lines/columns only take number/date formats for their built-in tooltips.

```json
"style": {"tooltip": {
  "title": "{{ country }}",
  "body": "Unemployment: <b>{{ FORMAT(rate, '0.0') }} %</b><br>Change: {{ change > 0 ? '▲' : '▼' }} {{ ABS(change) }} pts"
}}
```

- Variables: the column name **lower-cased, whitespace → `_`, every other character outside `a-z 0-9 _` removed** (umlauts, `²`, `%`, `$`, brackets), `-` → `_`, repeated `_` merged, `_` trimmed at both ends — "GDP per capita ($)" → `{{ gdp_per_capita }}`, "Einwohner je km²" → `{{ einwohner_je_km }}`, "Bevölkerung" → `{{ bevlkerung }}`. A leading digit gets a `_` prefix ("2024" → `_2024`). Two columns with the same variable: the second becomes `…_1`.
- `create_chart`/`update_chart` (and `analyze_data`) return the variables (`column_variables`; the text lists the ones that are not just the lower-cased name).
- A quoted column name stands for its value where a value goes — alone or as a function's first argument: `{{ "Einwohner je km²" }}`, `{{ FORMAT("Einwohner je km²", "0.0") }}`. The server rewrites it to the variable; text in comparisons and other arguments stays text.
- Upper case (`{{ Country }}`), the old `_` rule (`einwohner_je_km_`) and umlauts (`bevölkerung`) are rewritten to the column's variable before upload (listed under Notes); a name that matches no column comes back as a warning with a suggestion.
- Functions: `FORMAT(x, '0,0.0')`, `ROUND(x, 1)`, `ABS()`, `IF(cond, a, b)`, ternary `cond ? a : b`, `CONCAT(a, b)` (not `+`), `UPPER()`, `LOWER()`, `PROPER()`, `TITLE()`, `YEAR(date)`, `MONTH(date)`, `SUM/MIN/MAX/MEAN/MEDIAN` over arrays, `REPLACE(text, a, b)`, `!x` for empty checks.
- Optional columns: `{{ notes ? CONCAT('<br><i>', notes, '</i>') : '' }}`.
- Lists and mini tables: array literals `[[votes_a, 'A'], [votes_b, 'B']]` with `SORT(list, ascending, f(d) = d[0])`, `MAP(f(d) = CONCAT(d[1], ': ', d[0]), list)`, `FILTER(f(d) = d[0] > 0, list)`, `SLICE(list, 0, 3)` and `JOIN(list, '<br>')` — e.g. the three largest parties in order: `{{ JOIN(MAP(f(d) = CONCAT('<b>', d[1], '</b> ', d[0], ' %'), SLICE(SORT([[cdu, 'CDU'], [spd, 'SPD'], [gruene, 'Grüne']], false, f(d) = d[0]), 0, 3)), '<br>') }}`. Not rendered in the PNG preview; check in the editor or the published chart.
- HTML allowed: `<b>`, `<i>`, `<u>`, `<br>`, `<hr>`, `<big>`, `<small>`, `<span style="…">`, `<table><tr><td>`, `<img src="https://…" width="100%">`, `<a href="…">` and `<details><summary>`. Links and `<details>` need `sticky: true` (readers click to keep the tooltip open); links open in a new tab unless `target="_self"`.
- Mini bar in a tooltip: `<div style="background:#1d81a2;height:8px;width:{{ share }}%"></div>`.
- Empty cells can show as 0 in tooltips: write `n/a` (or `–`) into empty cells and test with `{{ x ? x : 'no data' }}`.
- Map region placeholders without data: `%REGION_NAME%`, `%REGION_VALUE%`.
- Grouped symbols (`map.group_symbols`): `{{ symbols.length }}` places, `{{ first.city }}` (largest), `{{ JOIN(PLUCK(symbols, "city"), ", ") }}`, `{{ SUM(PLUCK(symbols, "pop")) }}`.

## Checklist

- Same number of decimals across a series.
- Units once and clearly (axis label suffix or intro), not on every number if it clutters.
- Large numbers abbreviated (`0.0a` or divisor + unit).
- Percent vs. percentage points: changes of rates are "pts" / "Prozentpunkte".
