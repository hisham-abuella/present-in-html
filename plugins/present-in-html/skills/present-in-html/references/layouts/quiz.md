# Layout: quiz

Use it for: a question; the click reveals the answer.

Goes inside `<section class="slide" data-layout="quiz"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Question?</h2><ol class="opts" data-build="reveal"><li>A</li><li data-correct>B</li><li>C</li><li>D</li></ol>   <!-- the click marks the data-correct option -->
```

## A full sample slide

```html
<section class="slide" data-layout="quiz">
  <p class="label">Quick check</p>
  <h2>Wind speed doubles. How much more power is in the wind?</h2>
  <ol class="opts" data-build="reveal">
    <li>Two times</li>
    <li>Four times</li>
    <li data-correct>Eight times</li>
    <li>The same</li>
  </ol>
  <aside class="notes"><p>Quiz layout: ask the room, then click to reveal the right answer. Power goes with the cube of speed, so two cubed is eight.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
