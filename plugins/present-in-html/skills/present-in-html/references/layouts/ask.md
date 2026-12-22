# Layout: ask

Use it for: the raise or the need: amount, use of funds, terms.

Goes inside `<section class="slide" data-layout="ask"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Raising a seed round</h2><div class="amount"><b data-build="count">$2.5<small>M</small></b><span>What it buys</span></div>
<ul class="use"><li style="--w:50"><b>Engineering</b><span>50%</span><i></i></li></ul><dl class="terms"><div><dt>Instrument</dt><dd>SAFE</dd></div></dl>
```

## A full sample slide

```html
<section class="slide" data-layout="ask">
  <h2>The next phase</h2>
  <div class="amount"><b data-build="count">$90<small>M</small></b><span>The gap to a final decision. $150M is committed.</span></div>
  <ul class="use" data-build="list">
    <li style="--w:45"><b>Surveys</b><span>45%</span><i></i></li>
    <li style="--w:35"><b>Grid deposit</b><span>35%</span><i></i></li>
    <li style="--w:20"><b>Permits</b><span>20%</span><i></i></li>
  </ul>
  <aside class="notes"><p>Ask layout, for a funding request: the amount and how it will be spent; a terms row (dl.terms) is optional. All figures are fictional.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
