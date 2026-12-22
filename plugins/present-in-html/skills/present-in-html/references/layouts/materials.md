# Layout: materials

Use it for: a board of swatches or samples.

Goes inside `<section class="slide" data-layout="materials"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><div class="board"><figure class="mat" style="--sw:#9a9892"><figcaption><b>Concrete</b><span>Where it goes</span></figcaption></figure>...</div>   <!-- or an <img> in each figure; --tx adds a texture gradient -->
```

## A full sample slide

```html
<section class="slide" data-layout="materials">
  <h2>What it is made of</h2>
  <div class="board">
    <figure class="mat"><img src="../assets/ev-steel.jpg" alt=""><figcaption><b>Marine steel</b><span>Monopiles and towers</span></figcaption></figure>
    <figure class="mat"><img src="../assets/ev-concrete.jpg" alt=""><figcaption><b>Grout and concrete</b><span>Scour protection</span></figcaption></figure>
    <figure class="mat"><img src="../assets/ev-copper.jpg" alt=""><figcaption><b>Copper cable</b><span>Array and export</span></figcaption></figure>
    <figure class="mat"><img src="../assets/ev-glass.jpg" alt=""><figcaption><b>Glass fibre</b><span>Blades</span></figcaption></figure>
  </div>
  <aside class="notes"><p>Materials layout: a board of swatches. Each one can be a colour, a CSS texture, or, as here, a photo. These four textures were generated locally.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
