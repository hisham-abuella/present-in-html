# When the skill's files or scripts are not available

Some hosts serve this skill as text only (the instructions and references, but no `assets/` or `scripts/` on disk), or
cannot run Node. The deck still works; only the automatic check is replaced by a manual one.

## Getting the template

1. Use `$S/assets/template.html` if you can read it.
2. Otherwise download the same file from the public repository (MIT), at this plugin's release tag, into the user's folder:
   <!-- TEMPLATE-PIN:START (written by scripts/build-plugin.sh) -->
   `https://raw.githubusercontent.com/hisham-abuella/present-in-html/v3.3.1/plugins/present-in-html/skills/present-in-html/assets/template.html`
   SHA-256 `537199466b35e4d9284fead41eb433cceb6ab27cb6fea0efc9224e61d8e2572b`
   <!-- TEMPLATE-PIN:END -->
   Check its SHA-256 (`shasum -a 256 template.html`, or `certutil -hashfile template.html SHA256` on Windows). If it is not
   the value above, do not use the file: tell the user. Never download it from a branch such as `main`.
3. If neither works, tell the user and ask them to download it; do not write an engine from memory.

Library looks (`add-look.mjs`) need the scripts; without them, use the six core themes (`keynote-white`, `keynote-black`,
`boardroom`, `swiss`, `editorial`, `studio`) or paste a mood recipe from `references/design-refs.md`.

## Manual check (instead of `check.mjs`)

Open the deck in a browser at full screen and go through every slide (press `O` for the overview, `S` to try other themes):

- Nothing is cut off or runs past the slide edge; no text overlaps other text, a picture or the footer.
- Body text is at least 28 px on the 1920 x 1080 stage: no `font-size` below 28px in your own CSS, and no more than
  about 5 bullets or 40 words of body text on a slide.
- Every slide has `<aside class="notes">` with what to say and where numbers come from.
- Every `data-layout` name is one of the layouts in `references/looks.md`; every `<img>` has `alt`.
- Text stays readable on its background in every theme (no light grey on white, no brand colour on brand colour).
- No plan labels left on slides (`Promise:`, `Fence:`, `Claim:`), and the titles in order tell the story in `PLAN.md`.
- On a phone held sideways the slide fills the screen and the toolbar does not cover text.
- Print preview (Cmd/Ctrl+P) shows one slide per page with every build visible.

Say in your reply that the deck was checked by hand, not by `check.mjs`.
