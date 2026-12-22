# Layout: code

Use it for: code with focus steps per click.

Goes inside `<section class="slide" data-layout="code"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><pre data-lang="js" data-focus="1-2;4-6;*">  code  </pre>   <!-- indent freely; focus steps light lines per click -->
```

## A full sample slide

```html
<section class="slide" data-layout="code">
  <p class="label">Code</p>
  <h2>Syntax-tinted, step by step</h2>
  <pre data-lang="js" data-focus="1-2;4-6;*">
    const slides = document.querySelectorAll('.slide');
    // every slide is a 1920x1080 canvas
    function next() {
      if (step &lt; steps) return step++;
      return go(index + 1);
    }
  </pre>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
