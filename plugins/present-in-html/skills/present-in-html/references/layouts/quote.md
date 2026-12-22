# Layout: quote

Use it for: a voice: customer, source, clause.

Goes inside `<section class="slide" data-layout="quote"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<blockquote>The quote with an <em>accent</em>.</blockquote><cite><b>Name</b>Title, Company</cite>
```

## A full sample slide

```html
<section class="slide" data-layout="quote">
  <blockquote>Design is not how it looks. It is how it <em>works</em>.</blockquote>
  <cite><b>Person Name</b>Title, Company</cite>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
