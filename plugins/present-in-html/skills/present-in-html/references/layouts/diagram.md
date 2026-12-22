# Layout: diagram

Use it for: inline SVG that draws itself.

Goes inside `<section class="slide" data-layout="diagram"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><figure class="dg"><svg viewBox="0 0 1680 400">...</svg></figure>   <!-- see Diagrams -->
```

## A full sample slide

```html
<section class="slide" data-layout="diagram">
  <p class="label">Diagram</p>
  <h2>Diagrams that draw themselves</h2>
  <figure class="dg">
    <svg viewBox="0 150 1680 300" role="img" aria-hidden="true">
      <g data-build="fade" data-order="1">
        <rect class="dg-box" x="0" y="200" width="320" height="150" rx="6"/><text class="dg-t" x="160" y="285" text-anchor="middle">Input</text>
        <rect class="dg-box" x="680" y="200" width="320" height="150" rx="6"/><text class="dg-t" x="840" y="285" text-anchor="middle">Process</text>
        <rect class="dg-hot" x="1360" y="200" width="320" height="150" rx="6"/><text class="dg-b" x="1520" y="285" text-anchor="middle">Result</text>
      </g>
      <g data-build="draw" data-order="2"><path class="dg-line" d="M330 275H670M654 263L670 275L654 287"/></g>
      <g data-build="draw" data-order="3"><path class="dg-line hot" d="M1010 275H1350M1334 263L1350 275L1334 287"/></g>
      <g data-build="fade" data-order="3"><text class="dg-s" x="1180" y="250" text-anchor="middle">strokes draw on click</text></g>
    </svg>
    <figcaption>Author at viewBox width 1680 and use the dg-* classes so it follows the theme.</figcaption>
  </figure>
  <aside class="notes"><p>Three clicks: boxes, first arrow, second arrow.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
