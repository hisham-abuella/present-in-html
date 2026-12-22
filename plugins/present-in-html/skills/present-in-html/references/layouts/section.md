# Layout: section

Use it for: part breaks every 3 to 5 slides.

Goes inside `<section class="slide" data-layout="section"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Part two</h2>   <!-- <p class="label">Part two</p> <span class="num">2</span> <p>One-line promise</p> -->
```

## A full sample slide

```html
<section class="slide" data-layout="section">
  <p class="label">Part one</p>
  <span class="num">1</span>
  <h2>Why this matters</h2>
  <p>A one-line promise for this section.</p>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
