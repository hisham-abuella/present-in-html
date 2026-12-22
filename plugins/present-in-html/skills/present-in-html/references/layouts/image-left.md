# Layout: image-left

Use it for: a picture with a point.

Goes inside `<section class="slide" data-layout="image-left"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<figure><img src="a.jpg" alt=""></figure><h2>Title</h2><p>Text</p>      <!-- empty <figure></figure> = placeholder art -->
```

## A full sample slide

```html
<section class="slide" data-layout="image-left">
  <figure></figure>
  <p class="label">Layout</p>
  <h2>Image left, text right</h2>
  <p>Drop an img inside the figure and it crops to fill. With no image, a quiet geometric placeholder holds the space.</p>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
