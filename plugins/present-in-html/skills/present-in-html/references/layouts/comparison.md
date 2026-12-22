# Layout: comparison

Use it for: options in a table with a recommended column.

Goes inside `<section class="slide" data-layout="comparison"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><table><thead><tr><th></th><th>A</th><th class="rec" data-tag="Recommended">B</th></tr></thead>
<tbody><tr><th>Price</th><td>$1</td><td>$2</td></tr></tbody></table>
```

## A full sample slide

```html
<section class="slide" data-layout="comparison">
  <h2>Pick a plan</h2>
  <table>
    <thead><tr><th></th><th>Starter</th><th class="rec" data-tag="Recommended">Team</th><th>Enterprise</th></tr></thead>
    <tbody>
      <tr><th>Seats</th><td>Up to 5</td><td>Up to 50</td><td>Unlimited</td></tr>
      <tr><th>Support</th><td>Community</td><td>Next business day</td><td>Dedicated engineer</td></tr>
      <tr><th>Price</th><td><b>$0</b></td><td><b>$12</b> per seat</td><td>Talk to us</td></tr>
    </tbody>
  </table>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
