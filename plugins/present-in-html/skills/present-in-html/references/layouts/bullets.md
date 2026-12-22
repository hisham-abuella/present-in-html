# Layout: bullets

Use it for: at most 5 short points, built one by one.

Goes inside `<section class="slide" data-layout="bullets"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><ul data-build="list"><li><strong>Lead.</strong> Support.</li><li>Two</li><li>Three</li></ul>
```

## A full sample slide

```html
<section class="slide" data-layout="bullets">
  <h2>Five points at most</h2>
  <ul data-build="list">
    <li><strong>Lead with the claim.</strong> Then one short line of support.</li>
    <li><strong>Auto-sized.</strong> More items, slightly smaller type.</li>
    <li><strong>Built one by one</strong> with data-build="list".</li>
    <li><strong>Balanced wrapping</strong> keeps lines even.</li>
  </ul>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
