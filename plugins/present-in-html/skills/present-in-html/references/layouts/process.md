# Layout: process

Use it for: 3 to 5 steps.

Goes inside `<section class="slide" data-layout="process"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><ol class="steps" data-build="list"><li><h3>Capture</h3><p>Detail</p></li>...</ol>  <!-- 3 to 5 steps -->
```

## A full sample slide

```html
<section class="slide" data-layout="process">
  <h2>How it works</h2>
  <ol class="steps" data-build="list">
    <li><h3>Capture</h3><p>Collect the raw input.</p></li>
    <li><h3>Process</h3><p>Clean, enrich, score.</p></li>
    <li><h3>Decide</h3><p>Route to the right owner.</p></li>
    <li><h3>Learn</h3><p>Feed results back in.</p></li>
  </ol>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
