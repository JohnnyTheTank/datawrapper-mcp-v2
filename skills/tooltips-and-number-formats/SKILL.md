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
| `0%`     | (0.25 →) 25% | multiplies by 100! Use only for 0–1 shares         |
| `+0`     | +1235        | always show sign (changes, differences)            |
| `(0)`    | (1235)       | accounting negatives                               |
| `$0,0`   | $1,235       | currency symbol in the format                      |

For values already in percent (25 = 25 %) do **not** use `0%`; use `number_append: " %"` instead.

The `style` field sets formats everywhere at once:

- `number_format` — value labels, tooltips, map legend
- `number_append` / `number_prepend` — unit before/after (`" %"`, `"€ "`, `" Mio."`)
- `number_divisor` — 3 = thousands, 6 = millions, 9 = billions (state the unit in append or intro!)
- `y_format` / `x_format` — axis labels

Locale (`language: "de-DE"`) controls separators: 1,234.5 (en) vs 1.234,5 (de).

## Date formats (dayjs)

`YYYY` 2024 · `YY` 24 · `'YY` '24 · `MMM` Mar · `MMMM` March · `MMM 'YY` Mar '24 · `D MMM YYYY` 5 Mar 2024 · `[Q]Q YYYY` Q1 2024. Use for `x_format` on line/column charts and in tooltips (`tooltip-x-format`).

## Tooltip templates

Custom templates work on **maps** and **scatter plots** (`style.tooltip`). Lines/columns only take number/date formats for their built-in tooltips.

```json
"style": {"tooltip": {
  "title": "{{ country }}",
  "body": "Unemployment: <b>{{ FORMAT(rate, '0.0') }} %</b><br>Change: {{ change > 0 ? '▲' : '▼' }} {{ ABS(change) }} pts"
}}
```

- Variables: column names **lower-cased, non-alphanumeric characters replaced by `_`** — "GDP per capita ($)" → `{{ gdp_per_capita___ }}`. Simplest: give columns simple names.
- Functions: `FORMAT(x, '0,0.0')`, `ROUND(x, 1)`, `ABS()`, `IF(cond, a, b)`, ternary `cond ? a : b`, `CONCAT()`, `UPPER()`, `PROPER()`, `YEAR(date)`, `MONTH(date)`, `SUM/MIN/MAX/MEAN/MEDIAN` over arrays, `REPLACE(text, a, b)`, `!x` for empty checks.
- HTML allowed: `<b>`, `<i>`, `<br>`, `<span style="color:#c71e1d">`.
- Map region placeholders without data: `%REGION_NAME%`, `%REGION_VALUE%`.

## Checklist

- Same number of decimals across a series.
- Units once and clearly (axis label suffix or intro), not on every number if it clutters.
- Large numbers abbreviated (`0.0a` or divisor + unit).
- Percent vs. percentage points: changes of rates are "pts" / "Prozentpunkte".
