# Layout: two-column

Use it for: A vs B, before/after, risks/asks; `data-cols="3"` for three.

Goes inside `<section class="slide" data-layout="two-column"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><div class="col"><h3>A</h3><p>Text</p></div><div class="col"><h3>B</h3><ul><li>x</li></ul></div>
```

## A full sample slide

```html
<section class="slide" data-layout="two-column">
  <h2>Before and after</h2>
  <div class="col"><h3>Before</h3><ul><li>Hand-tuned spacing on every slide</li><li>Fonts that break on another laptop</li><li>No version history</li></ul></div>
  <div class="col"><h3>After</h3><p>One file, a fixed 16:9 stage, tokens for colour and type, and layouts that fit their content.</p></div>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
