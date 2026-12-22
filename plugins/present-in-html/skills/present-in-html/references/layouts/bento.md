# Layout: bento

Use it for: a grid of 3 to 6 feature tiles, the first one large.

Goes inside `<section class="slide" data-layout="bento"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><div class="bento"><div class="tile"><b>32</b><h3>Themes</h3><p>Line</p></div><div class="tile"><h3>Two</h3></div><div class="tile wide"><h3>Three</h3></div></div>
<!-- 3 to 6 tiles; the first is large, .wide spans two columns, an <img> in a tile becomes its background -->
```

## A full sample slide

```html
<section class="slide" data-layout="bento">
  <h2>One turbine, in numbers</h2>
  <div class="bento">
    <div class="tile fx-spot"><img src="../assets/ev-blade.jpg" alt=""><b>115 m</b><h3>Blade length</h3><p>Longer than a football pitch</p></div>
    <div class="tile"><b>15 MW</b><p>Rated power</p></div>
    <div class="tile"><b>25 yr</b><p>Design life</p></div>
    <div class="tile wide"><h3>Floating base</h3><p>Moored in 80 m of water</p></div>
  </div>
  <aside class="notes"><p>Bento layout: three to six tiles, the first one large. A photo in a tile becomes its background. Move the pointer over the big tile: it lights up under the pointer.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
