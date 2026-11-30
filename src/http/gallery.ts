/** Charts shown on the landing page (rendered by scripts/gen-readme-gallery.ts, converted by scripts/gen-site-assets.ts). */
export interface GalleryItem {
  file: string;
  type: string;
  features: string;
  alt: string;
  /** Pixel size of the source PNG (the WebP keeps the aspect ratio). */
  width: number;
  height: number;
}

export const GALLERY: GalleryItem[] = [
  {
    file: "temperature",
    type: "Line chart",
    features: "Reference line, arrow annotation with circle",
    alt: "Line chart of global temperature since 1880 crossing the 1.5 °C line in 2024",
    width: 1200,
    height: 880,
  },
  {
    file: "renewables",
    type: "Bar chart",
    features: "Flags, overlay for a second value, highlight",
    alt: "Sorted bar chart of the renewable energy share in EU countries in 2024 with a marker for 2014",
    width: 1200,
    height: 1530,
  },
  {
    file: "population-change",
    type: "Choropleth map",
    features: "German country names matched automatically, diverging scale",
    alt: "Map of Europe colored by population change from 2015 to 2025, growth in the west and north, decline in the south-east",
    width: 1200,
    height: 1344,
  },
  {
    file: "budget",
    type: "Line chart",
    features: "Area fill between two lines, striped ranges",
    alt: "US federal receipts and outlays since 1960 with the deficit shaded red and surpluses blue",
    width: 1200,
    height: 844,
  },
  {
    file: "eu-table",
    type: "Table",
    features: "Sparklines, mini bars, flags, heatmap, search",
    alt: "Table of the 27 EU countries with population bars, GDP growth sparklines and heatmap columns for unemployment and inflation",
    width: 1200,
    height: 1220,
  },
  {
    file: "wealth-health",
    type: "Scatter plot",
    features: "Log axis, bubble sizes, colors by region, trend line",
    alt: "Bubble chart of GDP per capita on a log scale against life expectancy for 91 countries, sized by population",
    width: 1200,
    height: 920,
  },
  {
    file: "berlin-3d",
    type: "Locator map",
    features: "3D buildings, tilted camera, area, route, numbered key, inset",
    alt: "Tilted 3D locator map of Berlin's government quarter with five numbered places, the Band des Bundes and a walking route",
    width: 1200,
    height: 1230,
  },
  {
    file: "pyramid",
    type: "Population pyramid",
    features: "Mirrored split bars",
    alt: "Population pyramid of Germany in 2025 with the largest groups aged 55 to 64",
    width: 1200,
    height: 1084,
  },
  {
    file: "life-expectancy",
    type: "Small multiples",
    features: "Long data pivoted automatically, per-panel annotations",
    alt: "Eight small line charts of life expectancy since 1950 with dips in China around 1960 and Russia in the 1990s",
    width: 1200,
    height: 1024,
  },
  {
    file: "electricity",
    type: "Stacked columns",
    features: "Totals, series colors, annotation",
    alt: "Stacked column chart of German electricity generation by source from 2014 to 2025",
    width: 1200,
    height: 830,
  },
  {
    file: "employment-gap",
    type: "Range plot",
    features: "Flags, sorted by difference",
    alt: "Range plot of women's and men's employment rates in EU countries in 2024, sorted by the gap",
    width: 1200,
    height: 1300,
  },
  {
    file: "cities",
    type: "Spike map",
    features: "Symbols by coordinates, sized by a column",
    alt: "Spike map of German cities with 100,000 or more inhabitants, Berlin's spike the tallest",
    width: 1200,
    height: 1490,
  },
];
