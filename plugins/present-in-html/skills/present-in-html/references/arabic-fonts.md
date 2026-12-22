# Arabic fonts (read for an Arabic, RTL or bilingual deck)

Six pairings carry an Arabic face beside a Latin one. Each sets the Latin stacks plus `--f-ar-d` (Arabic headings) and
`--f-ar-b` (Arabic body), so the same pairing works for English slides, Arabic slides and a mixed deck. All are SIL Open
Font License 1.1: free to use, embed and share inside a deck.

| `data-fonts` | Arabic headings / body | Latin headings / body | Use it for | Embedded size |
|---|---|---|---|---|
| `kufi-fustat` | Noto Kufi Arabic / Fustat | Bricolage Grotesque / Libre Franklin | modern, confident talks; tech, education, product (the Khutwa 101 set) | about 300 KB |
| `noto-arabic` | Noto Sans Arabic / Noto Sans Arabic | Bricolage Grotesque / DM Sans | long text, lectures, dense slides; the most even Arabic and Latin colour | about 290 KB |
| `cairo` | Cairo / Cairo | Cairo / Cairo | one family for everything; friendly, rounded, very legible on screens | about 90 KB |
| `tajawal` | Tajawal / Tajawal | Tajawal / Tajawal | light and geometric; startups, marketing, kids and community | about 110 KB |
| `amiri` | Amiri (Naskh) / IBM Plex Sans Arabic | Amiri / IBM Plex Sans | formal, literary, religious or historical decks; quotes and titles in classic Naskh | about 450 KB |
| `messiri` | El Messiri / Readex Pro | El Messiri / Readex Pro | warm display headings with a calligraphic feel; culture, hospitality, events | about 120 KB |

Which face for which job:
- **Headings**: Kufi or a geometric sans (Noto Kufi, Cairo, Tajawal) reads at a distance; Naskh (Amiri) is formal and literary.
- **Body and long text**: a sans with open counters (Fustat, Noto Sans Arabic, Readex Pro, IBM Plex Sans Arabic). Avoid Naskh
  for body text on slides; its fine strokes thin out on projectors.
- **Never** italic, letter-spaced or all-caps-style effects on Arabic; the pairings already set `--em-style:normal` where needed.

## Offline: no Google Fonts at all

```bash
node "$S/scripts/add-look.mjs" my-deck.html --fonts kufi-fustat --embed
```

`--embed` copies the pairing's woff2 files into the deck as base64 (Arabic and Latin subsets only). The deck then makes no
font request: it works offline, behind a proxy and on networks that block Google. Without `--embed` a pairing loads from
Google Fonts when online. Prefer `--embed` for Arabic decks that will be presented, mailed or published.

The checker warns when Arabic text falls back to a system font ("no loaded Arabic face"): pick one of the pairings above
and embed it.

## Sources

The font files live in `assets/library/fonts/files/` with each family's OFL text (`OFL-<family>.txt`); `embed.json` lists the
faces per pairing. `kufi-fustat` and `noto-arabic` are the set used on Khutwa 101 (Wireless 101).
