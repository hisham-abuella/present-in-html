# Layout: timeline

Use it for: dates and milestones; `class="now"` marks today.

Goes inside `<section class="slide" data-layout="timeline"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><ol class="timeline" data-build="list"><li><time>Q1</time><h3>Step</h3><p>Detail</p></li>...</ol>   <!-- class="now" marks today -->
```

## A full sample slide

```html
<section class="slide" data-layout="timeline">
  <h2>Roadmap</h2>
  <ol class="timeline" data-build="list">
    <li><time>Jan</time><h3>Prototype</h3><p>Working demo with real data.</p></li>
    <li class="now"><time>Apr</time><h3>Private beta</h3><p>Fifty teams, weekly releases.</p></li>
    <li><time>Aug</time><h3>Launch</h3><p>Public release in six regions.</p></li>
    <li><time>Dec</time><h3>Scale</h3><p>Self-serve and partners.</p></li>
  </ol>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
