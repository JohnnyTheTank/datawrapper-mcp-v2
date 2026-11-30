# Colors

Rules for choosing chart colors (`series_colors`, `base_color`, `highlight`, `color_scale`). Map color scales: see the choropleth-and-symbol-maps skill.

- **Categories**: different hues, about 7 at most — beyond that color the 1–3 that matter, group the rest as "Other", or use small multiples. Sub-categories: shades of their parent's hue.
- **Grey** is for context and for "Other", "No data", "Don't know" — not for a regular category. To de-emphasize, use a lighter, less saturated version of the same hue rather than a new one.
- **Even weight**: categorical colors of similar lightness and saturation look equally important; no pure or neon colors (`#ff0000`), slightly muted ones read better. Values that rise: one hue from light to dark.
- **Same thing, same color** in every chart of a story (party, country, product).
- **Meaning**: red/green read as bad/good; avoid them for neutral categories and never as the only difference (color blindness). No pink/blue default for women/men, no skin-tone or stereotype colors for groups of people, no alarm red for deaths or illness.
- **Explain colors where the data is**: direct labels over a legend; the category word in the title or an annotation can carry its color (darker than the fill; blue text looks like a link).
