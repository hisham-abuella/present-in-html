# Layout: chart

Use it for: column, bar or line from `data-values` or a table; takeaway in `.lede`.

Goes inside `<section class="slide" data-layout="chart"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><p class="lede">Takeaway</p>
<figure class="chart" data-chart="column" data-values="Q1:12,Q2:18,Q3:21"></figure>
<!-- data-chart: column | bar | line.  Multi-series: put a <table> inside (header row + label column).
data-prefix="$" data-unit="M" data-decimals="1" data-highlight="3" (1-based or a label)
data-min="92" (line charts only) data-build="draw" (bars grow, lines draw)
data-wide on the section = full-width plot; <figcaption>Source</figcaption> -->
```

## A full sample slide

```html
<section class="slide" data-layout="chart">
  <h2>Revenue by quarter</h2>
  <p class="lede">Q4 closes the year at its highest point.</p>
  <figure class="chart" data-chart="column" data-prefix="$" data-unit="M" data-highlight="4" data-build="draw">
    <table><thead><tr><th>Quarter</th><th>Revenue</th></tr></thead>
      <tbody><tr><td>Q1</td><td>12</td></tr><tr><td>Q2</td><td>18</td></tr><tr><td>Q3</td><td>21</td></tr><tr><td>Q4</td><td>29</td></tr></tbody></table>
    <figcaption>Source: finance, FY26</figcaption>
  </figure>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
