---
name: choosing-a-chart
description: Pick the right Datawrapper chart, map or table for a dataset and message. Use before create_chart whenever the chart type is not obvious, when the user asks "how should I show this", or when a draft chart is hard to read.
---

# Choosing a chart

Start from the **message**, not the data. Write the sentence the reader should remember ("Unemployment fell to a 20-year low"), then pick the form that makes that sentence obvious. `analyze_data` gives data-driven suggestions; this guide decides between them.

## Decision table

| The reader should see…                       | Use                                           | Datawrapper type                  |
| -------------------------------------------- | --------------------------------------------- | --------------------------------- |
| How one value compares across categories     | Bars, sorted                                  | `d3-bars`                         |
| A ranking                                    | Bars, sorted descending                       | `d3-bars`                         |
| Change over time, many points                | Line                                          | `d3-lines`                        |
| Change over time, few periods (≤ ~15)        | Columns                                       | `column-chart`                    |
| Many series over time (> 6–8)                | Small multiples                               | `multiple-lines`                  |
| Change between two points per category       | Arrows (direction) or range (gap)             | `d3-arrow-plot`, `d3-range-plot`  |
| Two or more values per category on one scale | Dot plot                                      | `d3-dot-plot`                     |
| Parts of a whole, 2–5 parts                  | Donut or pie                                  | `d3-donuts`, `d3-pies`            |
| Parts of a whole across categories           | Stacked bars                                  | `d3-bars-stacked`                 |
| Composition over time                        | Stacked columns (few periods) or stacked area | `stacked-column-chart`, `d3-area` |
| Survey answers (agree…disagree)              | Stacked bars                                  | `d3-bars-stacked`                 |
| Relationship between two numbers             | Scatter (bubbles for a 3rd number)            | `d3-scatter-plot`                 |
| Actual vs. target                            | Bullet bars                                   | `d3-bars-bullet`                  |
| Seats in a parliament                        | Election donut                                | `election-donut-chart`            |
| Values per region                            | Choropleth map                                | `d3-maps-choropleth`              |
| Values at locations                          | Symbol map                                    | `d3-maps-symbols`                 |
| Where a few places / a route are             | Locator map                                   | `locator-map`                     |
| Exact values, many columns, lookup           | Table (heatmap, mini bars, sparklines)        | `tables`                          |
| Rankings over time                           | Bump chart (lines, reversed y, symbols)       | `d3-lines`                        |
| Change between exactly two dates, many lines | Slope chart (lines, x ticks only at the ends) | `d3-lines`                        |
| Age structure                                | Population pyramid (`mirror`)                 | `d3-bars-split`                   |
| A trend with uncertainty                     | Line with a confidence band                   | `d3-lines` + `style.band`         |
| Two units over time (Business plan only)     | Two charts, small multiples, or indexed lines (instead of a dual axis) | `multiple-lines`, `d3-lines`   |

## Rules of thumb

- **Bars beat everything** for comparisons. When in doubt between pie and bars, choose bars.
- **Pies/donuts**: only with ≤ 5 slices that sum to one whole and differ clearly — never for multiple-answer surveys. Multiple pies/donuts only for 2–4 groups with few slices; otherwise stacked bars.
- **Range vs. arrow vs. dot plot**: the gap matters → range plot; change between two dates → arrow plot (earlier column first); three values or more per row → dot plot (≤ 3 dots).
- **Bars and columns can't be truncated** (they start at zero). To show small differences: dot or range plot, a line chart, or chart the differences.
- **Dual-axis charts** (Business plan only, not created here) mislead unless the scales are proportional. Alternatives, simplest first: two charts or small multiples (each series with its own honest axis); a scatter plot when the relationship is the message; an indexed line chart (% change from a start value) for readers used to it — it hides the absolute levels. Waterfalls (Business plan): bars or columns of the changes, gains before losses, with `negative_color`.
- **No box plot**: a dot plot with percentiles. Outliers (salaries): show the median, not the mean.
- **Lines need order** on the x axis (time, numbers). Categories without order → bars. Uneven intervals: show the data points (`line_symbols: "every"`). When values come close to zero (or to 100 %), let the axis reach it.
- **Stacked columns/bars/areas**: only the bottom part and the total are easy to compare — put the part the message is about at the baseline, group tiny parts as "Others", and leave a "Total" column out of the stack (it doubles every bar). Areas: sorted so the largest or most important series sits at the bottom; fewer than ~10 dates → stacked columns.
- **Pie coloring**: highlight the slice the title talks about; the others in shades of one hue or grey.
- **Columns vs. bars**: columns for time; bars for categories (labels stay readable, also on mobile).
- **Maps show geography, not importance.** A choropleth of raw totals mostly shows population — map rates (per capita, %) instead. If geography does not matter to the message, a sorted bar chart is clearer.
- **Locator vs. symbol map**: a few places, routes or areas → locator map; many points or values per place → symbol map (readers cannot zoom a locator map).
- **Explanatory, not exploratory**: put the key fact in the title or an annotation — assume no one hovers a tooltip. Instead of tabs or dropdowns: grouped/split bars, small multiples or several charts.
- **Scatter plots** can stand in for timelines (constant x, reversed y, `axis_position.x: "off"`) and connected-dot plots; add a "how to read" hint, and remember correlation is not causation.
- **Tables** when readers look up their own row (their country, their city), need exact numbers, or the columns have different units. A table with mini bars, a heatmap or sparklines often beats a row of small charts.
- **Readability limits**: ~25 bars, ~8 lines (highlight 1–3), ~6 stacked segments, ~5 pie slices.
- **Surveys**: answer scales (agree … disagree) as 100 % stacked bars, sorted by the answer the title is about, the neutral answer grey and in the middle; keep "don't know" visible. Long answer texts: shorten them and give the full wording in the notes. **Polls and samples**: show the uncertainty (`overlays` of type range, or a band on lines) and name the pollster, date and sample size; a lead inside the margin of error is not a lead.
- **Small multiples**: same scale in all panels so heights compare (if panels need their own scale, say so in the intro); order the panels by what the title claims; a handful of panels reads better on a phone than twenty. A panel can hold several lines (`multiple-lines` with a panel column): the same 2–3 series per region, or the same places in different measures.
- **Log scale**: for growth rates and values over several orders of magnitude, when equal steps should mean equal percentage change. General readers misread it — say "each step is ten times the last" in the intro, and never use it for bars.
- **One message per chart.** Two messages → two charts (copy_chart makes variants cheap).

## Mobile

Most readers see embeds at 320–400 px. Prefer horizontal bars over columns with long labels, few lines, short titles. Check with `preview_chart(width: 360)`.

## When the user insists on a weaker form

Do it, but mention the trade-off once ("A pie with 9 slices will be hard to read; a sorted bar chart shows the ranking better — want both?").
