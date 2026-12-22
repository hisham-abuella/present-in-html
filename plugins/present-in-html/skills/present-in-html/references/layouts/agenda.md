# Layout: agenda

Use it for: what is coming; `aria-current` marks where we are.

Goes inside `<section class="slide" data-layout="agenda"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Agenda</h2><ol><li>Results <small>10 min</small></li><li>Plan</li></ol>   <!-- aria-current on an li dims the rest -->
```

## A full sample slide

```html
<section class="slide" data-layout="agenda">
  <h2>Agenda</h2>
  <ol>
    <li>Why this matters <small>5 min</small></li>
    <li>What we built <small>10 min</small></li>
    <li>What we learned <small>10 min</small></li>
    <li>Questions <small>5 min</small></li>
  </ol>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
