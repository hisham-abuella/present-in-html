# Layout: big-number

Use it for: one number that matters, counted up.

Goes inside `<section class="slide" data-layout="big-number"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<div class="big" data-build="count">98<small>%</small></div><p>One honest caption.</p>  <!-- <p class="src">Source</p> -->
```

## A full sample slide

```html
<section class="slide" data-layout="big-number">
  <p class="label">Big number</p>
  <div class="big" data-build="count">98<small>%</small></div>
  <p>One hero metric and one honest caption.</p>
  <p class="src">Source: your data, date</p>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
