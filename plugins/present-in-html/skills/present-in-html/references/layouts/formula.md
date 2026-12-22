# Layout: formula

Use it for: one equation, explained.

Goes inside `<section class="slide" data-layout="formula"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><div class="eq"><i>P<sub>r</sub></i> = <i>P<sub>t</sub></i> &minus; <span class="hot"><i>L</i></span></div><dl class="terms"><div><dt><i>P<sub>t</sub></i></dt><dd>Meaning</dd></div></dl>
```

## A full sample slide

```html
<section class="slide" data-layout="formula">
  <p class="label">Power in the wind</p>
  <h2>One turbine at 10 m/s</h2>
  <div class="eq"><i>P</i> = &frac12;<i>&rho;</i><i>A</i><i>v</i><sup>3</sup><i>C<sub>p</sub></i> = <span class="hot">12.9 MW</span></div>
  <dl class="terms">
    <div><dt><i>&rho;</i></dt><dd>Air density, 1.225 kg/m³</dd></div>
    <div><dt><i>A</i></dt><dd>Swept area, 43,700 m²</dd></div>
    <div><dt><i>C<sub>p</sub></i></dt><dd>Power coefficient, 0.48</dd></div>
  </dl>
  <aside class="notes"><p>Formula layout: the equation, the result highlighted, and the terms below. Half of 1.225 times 43,700 times 1,000, times 0.48, is about 12.9 megawatts. Power grows with the cube of wind speed, which is why the site matters so much.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
