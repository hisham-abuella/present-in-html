# Layout: title

Use it for: opening slide; also `closing` for the end.

Goes inside `<section class="slide" data-layout="title"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h1>Title with <em>one accent</em></h1><p class="sub">Subtitle</p>
<!-- <p class="label">Event</p> <p class="meta"><span>Name</span><span>Date</span></p> -->
```

## A full sample slide

```html
<section class="slide" data-layout="title">
  <p class="label">present-in-html template</p>
  <h1>Decks that look <em>designed</em></h1>
  <p class="sub">Write plain HTML. Pick a layout. The engine handles the stage, builds, magic move and print.</p>
  <p class="meta"><span>Your Name</span><span>Role or team</span><span>October 2026</span></p>
  <aside class="notes"><p>Opening line goes here. Presenter notes show only in the presenter window (P).</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
