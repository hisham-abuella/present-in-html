# TODO: present-in-html improvements

Worked one by one, in this order. Engine changes go in `keynote-pro/`, then `scripts/build-plugin.sh` syncs the plugin.
Ideas from other sites are ideas only: no code, prompts or brand looks are copied.

## 1. Checker rules from the model-comparison failures

Source: `evals/model-comparison/RESULTS.md`. Done 2026-12-21: no false positives on the 32 decks in the repo; it also caught
Sonnet's x̄ on slides 8 and 29 and Gemma's diagram drawn over its title (slide 8), which the judge or the old checker missed.

- [x] `--outline` compares the deck with `PLAN.md` next to it and reports an error on a different slide count, order (by `data-id`) or layout; a different title is a warning (Haiku reordered sections). `--plan file` names another outline.
- [x] Flag plan labels left on a slide: `Promise:`, `Fence:`, `Role:`, `Thesis:` in visible text (Haiku's stray `Fence:`).
- [x] Overlap detection between `.label`/eyebrow and `h2`, and between timeline items (Sonnet slide 2, Haiku timeline).
- [x] Combining marks the font draws beside the letter or not at all (x̄ shown as x‾): an error that suggests an overline span or MathML.

## 2. Arabic font pairings, embedded for offline decks

Fonts from Khutwa Wireless 101 (`~/Work/Wireless_101/vendor/fonts/`, all SIL OFL 1.1, licences in `licenses/`):

| Role | Latin | Arabic |
|---|---|---|
| Display | Bricolage Grotesque | Noto Kufi Arabic |
| Body | Libre Franklin | Fustat |
| Body (decks) | DM Sans | Noto Sans Arabic |
| Mono | JetBrains Mono | JetBrains Mono |

- [x] Library pairings `kufi-fustat` (Noto Kufi Arabic + Fustat, Bricolage + Libre Franklin) and `noto-arabic` (Noto Sans Arabic + DM Sans).
- [x] More OFL Arabic families: `cairo`, `tajawal`, `amiri` (Naskh + Plex Sans Arabic), `messiri` (El Messiri + Readex Pro).
- [x] `add-look.mjs --fonts <pairing> --embed` inlines the Arabic + Latin woff2 subsets as base64 with the OFL notice; the engine then
      loads nothing from Google (verified: zero external requests in all six). Files downloaded once by `tools/vendor-fonts.mjs`
      into `library/fonts/files/` (1.4 MB, 16 OFL licences), shipped in the plugin.
- [x] `references/arabic-fonts.md`: which font for which job (Kufi headings, Naskh long text, calligraphic quotes) and licences.
- [x] Checker warning: Arabic text on a slide rendering in a fallback system font.

## 2b. Phone screens (owner request 2026-12-21)

- [x] `check.mjs --phone`: open every slide at phone sizes (390x844 portrait, 844x390 landscape, touch, DPR 3) and report:
      page scrolls sideways, the stage not fitting the screen, toolbar or buttons covering slide content or off screen,
      tap targets under 44px, text too small to read at the phone's scale, demos and embeds wider than the screen.
- [x] Fix what it finds in the engine (phone layout or reading mode), then run it on the template, examples and eval decks.
- [x] SKILL.md, deck-builder and deck-reviewer run `--phone` after building.

Done 2026-12-21. Found and fixed: every deck was a blank screen on a phone held upright (the 1920px stage widened the
layout viewport; `.deck` is now `position:fixed`); the toolbar covered slide text on sideways phones (it now stands in the
side letterbox on wide phones); demo controls in beyond-slides were too small to tap (touch sizes added). Upright phones get
a "turn your phone sideways" hint (Arabic for Arabic decks). All examples and library decks rebuilt; 36 decks x 3 phones pass.
Known, not from this change: every-layout.html slide 1 leaves the safe area by 1px in the campaign theme (fails at HEAD too).

## 3. 3D scenes with three.js

- [x] Fable read-only security review of one pinned three.js release file (mrdoob/three.js, MIT); owner sees the verdict before it is used.
      Verdict 2026-12-21: three@0.188.0 (r188) SAFE WITH CONDITIONS; build/three.module.js + three.core.js (2.18 MB, no minified build), sha256 39285d39… and d1b39908…; release under a day old. Waiting for the owner.
- [x] `scripts/add-3d.mjs`: inlines the pinned build only into decks that ask for it (template stays ~150 KB).
- [x] Engine rules: render only on `.is-current`, dispose WebGL on leave, colours from `--brand` re-read on enter (S panel),
      builds drive camera moves, still frame under `prefers-reduced-motion`.
- [x] Still fallback (canvas snapshot or poster `<img>`) for PDF and `--shots`; checker fails a 3D slide without one or with a WebGL error.
- [x] Scenes (in `examples/scenes-3d.html`, not beyond-slides, so that deck stays small): rotating model, 3D bar chart from `data-values`, exploded view driven by builds, globe with points,
      camera fly-through between slides.
- [x] Skill text: try CSS 3D transforms first (card flips, a cube) before reaching for three.js.

Done 2026-12-21 with three.js r188 (owner said continue after the review): bars, globe, exploded view and model scenes;
WebGL only on the current slide and freed on leave; theme colours; build steps via `data-steps`; still pictures for print,
PDF, PPTX, overview and reduced motion; checker rules (no three.js, no still, no aria-label). Camera fly-through between slides:
`data-fly` plus a shared `data-world`.

## 4. New slide effects (ideas from ui.aceternity.com, rebuilt in plain CSS/SVG/canvas)

Each has a still version for PDF and reduced motion, and text stays at 28px or more.

- [x] Split-flap text (Text Flipping Board): agenda, big number.
- [x] Scrambled text that resolves (Encrypted Text): title or key term reveal.
- [x] Cycling last word (Container Text Flip): "We build for ___".
- [x] Typewriter terminal and better code block for the `code` layout.
- [x] Before/after drag slider (Compare): new layout.
- [x] Tilt and spotlight cards (3D Card, Comet Card, Card Spotlight) in CSS 3D.
- [x] 3D globe (`data-scene="globe"`).
- [x] Backgrounds for title/section slides: beams, lines, dotted glow, noise, cube grid (`figures-and-motion.md`).
- [x] `bento` layout for stats or features.
- [x] Cards carousel and animated testimonials as a `quote`/`case` variant.

Done 2026-12-21: `data-build="flap|scramble|type"`, `.fx-swap`, `.fx-cycle`, `.fx-compare`, `.fx-tilt`, `.fx-spot`,
`data-bgfx="dots|grid|lines|beams|noise"` and the `bento` layout, documented in README section 5 and the cheat-sheet.
The cube grid is the `grid` background. Test deck passes in 6 themes and 3 phones; every-layout has a bento slide.

## 5. Game look family (moods from styles.refero.design "game", no brand copies)

Each look ships with a recipe, like the other library looks.

- [x] Pixel arcade boot screen: pixel font, CRT glow, "PRESS START" title.
- [x] Handheld console: one bold yellow, museum-plain layout.
- [x] Neon arena / esports broadcast: scoreboard stats, bracket timeline.
- [x] Cel-shaded comic strip: panel layouts, speech-bubble quotes.
- [x] Cockpit HUD: `stats` and `chart` as instruments.
- [x] Sticker tabletop / playful classroom: kids, workshops, `quiz`.
- [x] Game quiz: score, lives, level-up build.

Done 2026-12-21: themes `arcade`, `handheld`, `arena`, `comic`, `hud`, `sticker`, `quizshow` with pairings `pixel`, `rubik`,
`chakra`, `bangers`, `orbitron`, `fredoka`, `lilita` (all OFL, Google Fonts), sample decks 27-33 in `library/`, a new
"Games and play" filter in the gallery, recipes and DESIGN specs in README section 14. Contrast audit clean; every-layout passes
in all 39 themes; the seven decks pass on phones.

## 6. More evals

Now: present-in-html 3, review-deck 3, edit-deck 2, publish-deck 2, deck-workflow 0.

- [x] deck-workflow evals (3: full run, publish gate, plan only).
- [x] Long deck through `assemble.mjs`; brand colour; mood ("like a terminal"); library theme; bilingual/RTL timeline; PDF or CSV to deck.
- [x] Evals for 2 to 5 (Arabic fonts offline, effects, game look, phone); the 3D eval waits for item 3.

## 7. Less reading before the first slide

- [x] Short "quick path" at the top of SKILL.md for smaller models (qwen spent ~80 min reading).
- [x] Split `manual.md` section 2 into one small file per layout (`references/layouts/<name>.md`, generated by build-skill-refs.mjs).

## 8. Export from the command line

- [x] `check.mjs --pdf out.pdf` via Playwright instead of manual Cmd+P (print styles, one 1920x1080 page per slide).
- [x] PPTX export: one image per slide, notes as speaker notes (`check.mjs --pptx`, `tools/pptx.mjs`, no dependencies).
      Verified: zip and all XML parts valid, QuickLook renders it, Arabic notes kept. Not yet opened in PowerPoint or Keynote.

## 9. Agensi listing

- [ ] Ask Agensi (info@agensi.io) whether bundled scripts and assets reach the buyer. Draft ready (not sent): scratchpad agensi/email-draft.md.
- [x] A path that works without the scripts: `references/no-scripts.md` (template download from the repo, manual checklist).
- [x] Zips per skill (`present-in-html`, `review-deck`, `edit-deck`) and listing text, free, linking to the repo (scratchpad agensi/).

## 10. Presenter controls (from a real keynote, 2026-12-24)

- [x] Voice bar per slide: play or pause (A), again (R), jump, time, `data-narr-stop`.
- [x] Second language in the same deck (J, `kp-i18n`, `?lang=`), `check.mjs --lang`.
- [x] Camera bubble (V, `data-camera`), live pages (`figure.kp-site`), `data-click="off"`.
- [x] `tools/present.mjs`: a local launcher with Range support, this computer only.
- [x] Fit is measured after entrance animations finish (text could shrink at random).
- [ ] Edit the second language in `editor.html`.

## 11. Housekeeping

- [ ] Commit or drop the change in `keynote-pro/tools/gen-images.sh`.
- [x] `scripts/build-plugin.sh --check` before each release (up to date 2026-12-21).
