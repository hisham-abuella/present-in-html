# Layout: stats

Use it for: 2 to 4 KPIs.

Goes inside `<section class="slide" data-layout="stats"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Title</h2><div class="stat"><b>4.2M</b><span>Users</span></div> ...2 to 4 of these
```

## A full sample slide

```html
<section class="slide" data-layout="stats">
  <h2>Three numbers that matter</h2>
  <div class="stat" data-build="rise"><b>4.2<small>M</small></b><span>Users this quarter</span></div>
  <div class="stat" data-build="rise"><b>38<small>%</small></b><span>Faster than last year</span></div>
  <div class="stat" data-build="rise"><b>12</b><span>Countries live</span></div>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
