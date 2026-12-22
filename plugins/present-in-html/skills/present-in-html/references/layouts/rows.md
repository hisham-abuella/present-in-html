# Layout: rows

Use it for: labelled rows: issue/rule/application/conclusion, claim/evidence/caveat.

Goes inside `<section class="slide" data-layout="rows"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><ol class="rows"><li data-k="Issue"><p>Text</p></li><li data-k="Conclusion" data-hot><h3>Bold line</h3><p>Text</p></li></ol>
<!-- labelled rows: issue / rule / application / conclusion; situation / complication / resolution; claim / evidence / caveat. data-hot highlights one -->
```

## A full sample slide

```html
<section class="slide" data-layout="rows">
  <h2>Why we chose a bigger turbine</h2>
  <ol class="rows">
    <li data-k="Situation"><p>The port can handle blades up to 120 m long.</p></li>
    <li data-k="Complication"><p>Every foundation costs the same, whatever sits on top.</p></li>
    <li data-k="Resolution" data-hot><h3>Fewer, larger turbines</h3><p>Eighty instead of a hundred: twenty fewer foundations and cables.</p></li>
  </ol>
  <aside class="notes"><p>Rows layout: labelled rows, here situation, complication, resolution. data-hot highlights the one that matters.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
