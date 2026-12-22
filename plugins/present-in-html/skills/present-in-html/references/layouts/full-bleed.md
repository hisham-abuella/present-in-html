# Layout: full-bleed

Use it for: a photo with a title on it.

Goes inside `<section class="slide" data-layout="full-bleed"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title on a photo</h2>   <!-- data-bg="photo.jpg" on the section, or <img class="bleed" src alt=""> -->
```

## A full sample slide

```html
<section class="slide" data-layout="full-bleed">
  <p class="label">Full bleed</p>
  <h2>Let the picture <em>carry it</em></h2>
  <p>Add &lt;img class="bleed" src="..." alt=""&gt; for a photo; without one you get the brand colour.</p>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
