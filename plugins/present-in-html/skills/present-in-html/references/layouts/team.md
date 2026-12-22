# Layout: team

Use it for: people with initials or photos.

Goes inside `<section class="slide" data-layout="team"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<h2>Team</h2><div class="people"><figure class="person" data-initials="AK"><figcaption><b>Ann</b><span>Role</span></figcaption></figure>...</div>
```

## A full sample slide

```html
<section class="slide" data-layout="team">
  <h2>The team</h2>
  <div class="people">
    <figure class="person" data-initials="AK"><figcaption><b>Amira Khalil</b><span>Product</span></figcaption></figure>
    <figure class="person" data-initials="JR"><figcaption><b>Jon Reyes</b><span>Engineering</span></figcaption></figure>
    <figure class="person" data-initials="LT"><figcaption><b>Lena Torres</b><span>Design</span></figcaption></figure>
    <figure class="person" data-initials="MO"><figcaption><b>Malik Okafor</b><span>Data</span></figcaption></figure>
  </div>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
