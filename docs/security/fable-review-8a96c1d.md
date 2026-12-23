# Fable review: commit 8a96c1d (editable boards and plots)

Date: 2026-12-23. Reviewer: Fable security agent, read-only. Repository `keynote_html_claude_skill`, branch `main`.
Scope: `git diff 19bda65..8a96c1d`: `keynote-pro/tools/kpfig.js`, `kpplot.js`, `add-figures.mjs`, the `editor.html` and
`check.mjs` changes, `scripts/build-plugin.sh`, the docs, and the plugin copies. Line numbers are at `8a96c1d`.

## Verdict

**PASS** (0 Critical, 0 High). Medium 2, Low 5, Info 6. No path was found where figure data, stored edits or an editor
save produce executable markup. Both Medium findings are integrity and availability problems, not code execution.

## How this was checked

The reviewer read all of `kpfig.js`, `kpplot.js`, `add-figures.mjs` and the diffs of `editor.html`, `check.mjs`,
`build-plugin.sh`, `SKILL.md` and `manual.md`, then ran tests in local Chromium (the Playwright already installed, dead
proxy plus a route that aborts everything but `file:`), on scratch copies only:

- `xss.mjs`: one board and all 11 plot types (plus stacked bar) with a markup, attribute, CSS and `javascript:` payload
  in every field, `__proto__` and `constructor` as ids, names and colours; once as authored JSON and once with harmless
  authored JSON and the hostile data only in `localStorage`. Each figure was drawn, opened in the editor, every toolbar,
  grid and legend button clicked, hovered, closed; the DOM was then scanned for new elements, `on*`, `href`, `src`,
  `url(` and for anything new after an `outerHTML` to `innerHTML` round trip (what the presenter view does).
- `dos.mjs`: stored data built to hang or break rendering; whether two local files share `localStorage`.
- `ed.mjs`, `ed1.mjs`: `editor.html` driven end to end (open file, edit, Save, compare bytes, reopen the saved deck).
- `af/`: `add-figures.mjs` on copies (re-run, `--remove`, refusals, stray markers, symlink).
- `bs/`: `build-site.mjs --strip-notes` on both example decks and three crafted figure decks.
- `node scripts/check-security.mjs` (exit 0) and `scripts/build-plugin.sh --check` (up to date).

Nothing in the repo was written, staged, committed or pushed (`git status` unchanged: only the earlier
`keynote-pro/tools/gen-images.sh` edit). Scratch files: `/private/tmp/claude-501/s/677876820588/scratchpad/fable-figs`.

## Medium

**M1. An editor save can write a figure's JSON into the wrong `<script>`** (`editor.html:221` `ordinal`, `:224`
`range`, `:234-237`). The figure's script is found by "the n-th `script` tag": the DOM count
(`getElementsByTagName('SCRIPT')`) against the text scanner's count (`scan`, `:190`). They differ when the deck has a
script the DOM does not count or the scanner does not match, and nothing checks that the range found is the figure's own.
Confirmed (`ed.mjs` E3, a deck with two boards, the second one edited and saved, toast "Downloaded ... with your edits"):

- an inline `<svg><script>...</script></svg>` on an earlier slide: the edit replaced the first board's JSON;
- `<template><script>...</script></template>` on an earlier slide: same;
- `<script type="text/plain" data-x=a"b>` on an earlier slide: the edit replaced the whole 110 KB `kp-fig-js` runtime.

No code runs (the text is valid JSON with `<` escaped), but the file is silently damaged, and with a file handle the
original is overwritten. Text edits have the same tag-and-ordinal design, but they never target scripts; this commit is
the first to write into one. Fix: before cutting, require `orig.slice(r.inStart, r.inEnd) === ` the script's text as
parsed at load (keep it before `sc.textContent` is changed) and that `orig.slice(r.start, r.inStart)` matches
`<script type="application/json">`; refuse the save otherwise. Count with `querySelectorAll('script')` on both sides, or
locate the range by searching inside the figure's own range. Add the three cases as gate fixtures.

**M2. Stored edits are trusted from any page that shares the origin, and some data hangs the deck at load**
(`kpfig.js:30-31`, `:55`; `kpplot.js:139-146`, `:489`). The key is `kp-fig:<path>:<id>` and the only check is a 32-bit
hash of the authored JSON, which any page that knows the deck (or reads the existing entry) can supply. Confirmed in
Chromium: two different `file://` pages see each other's `kp-fig:` keys, so any local HTML file the user opens can read
and rewrite them; on https it is every page on the same host. Effects:

- Silent change of what a board or chart shows (labels, numbers); the only sign is a small dot on a button that is
  hidden until hover. Stored edits are also readable by those pages.
- Hang at every load, before Reset can be reached: stored `{"type":"line","x":["a","b"],"series":[{"y":[1e16,1e16+2]}]}`
  never finishes (`nice1`: `v += step` no longer changes `v`, and `ticks` grows without end); a 2000 by 2000 heatmap
  (`x` and `yCats` of 2000 entries) did not finish in 12 s. Both also hang when authored, including in `check.mjs`.

No script execution came out of stored data in any test. Fix: cap the tick loop (`ticks.length < 50`, and return when
`step` is not finite or `a + step === a`); cap heatmap cells (for example 60 by 60) and board nodes and edges; clamp
node sizes; validate stored data (`data` must be a plain object) before use; show a visible "edited in this browser"
mark when stored data is applied; and add a way out that needs no render (for example `?kpreset` or skip stored data
when a load did not finish last time). Say in the manual that edits are kept per browser and shared per origin.

## Low

- **L1 `add-figures.mjs` can delete slides** (`add-figures.mjs:13-14`). The block is removed with an unanchored, lazy
  `<!-- KPFIG:START[\s\S]*?KPFIG:END -->`. If that start text appears earlier in the deck, everything from there to the
  real end marker goes. Confirmed: a comment `<!-- KPFIG:START note to self ... -->` before the second slide, then a
  plain re-run: exit 0, "added editable figures", 4 slides became 1, `<!-- SLIDES:END -->` and `</main>` gone. With the
  text inside a figure label, `--remove` cut 4 slides to 2 (the plain run happened to stop with "engine script not
  found" and wrote nothing). Fix: match the exact start line the tool writes, followed directly by
  `<script id="kp-fig-js">`, anchored with `^`; refuse when the deck has more than one start or end marker; write to a
  temp file and rename.
- **L2 The engine line is found by text, not position** (`add-figures.mjs:20`). A line starting
  `<script id="kp-engine-js">` inside a comment or `<textarea>` in the slides takes the block (and the real block was
  already removed); the tool still prints "added". The checker then fails the deck ("runtime is not in the deck"), so it
  fails closed. Fix: use the last match, or require it after `<!-- SLIDES:END -->`.
- **L3 Authored JSON is not escaped, and nothing says it must be.** The runtime (`format`, `kpfig.js:40`) and the
  editor (`editor.html:237`) write `<` as `\u003c`, but JSON written by hand or by Claude is raw. A label holding
  `</script><img src=x onerror=...>` taken from source material ends the script element and runs (seen in the first
  `xss.mjs` run before the test escaped its own input); `<!--<script>` in a label swallows the rest of the slides.
  The checker reports "not valid JSON" only after the page has loaded. Fix: add to manual 6a and SKILL.md "write `<` as
  `\u003c` inside figure JSON", and have `check.mjs` (statically, on the file text) fail any figure script whose text
  holds `<`.
- **L4 Class names are built from data** (`kpfig.js:324` `'kfb-f-' + (n.fill || 'soft')`). `col()` and `shp()` are
  allow-lists; `fill` is not, so stored or authored data can add any class to the node group (for example `kf-under`
  hides it, engine class names confuse builds). `setAttribute` is used, so no markup or attribute can be injected. Fix:
  an allow-list for `fill`, as for colour and shape.
- **L5 A failed save can drop text edits** (`editor.html:229` then `:235-237`). `kpeStart` is updated while the cuts
  are collected; the new figure errors ("could not find figure", "has invalid data", `range` failing) throw after that,
  so the next save treats those text boxes as unchanged. The throw paths existed before (overlapping edits); this commit
  adds three. A hostile deck script can also keep saving blocked by sending a `kp-figedit` with invalid JSON (confirmed:
  "Could not save: figure 2 has invalid data"; `figEdits` is never cleared on failure). Fix: update `kpeStart` only
  after the cuts are applied; drop an invalid figure edit with a toast instead of failing the whole save.

## Info

- **I1** `KF.el(tag, cls, html)` (`kpfig.js:17`) sets `innerHTML` and is public on `window.kpFig`. Every current caller
  passes a constant ('Reset', tool names, the pencil SVG); no figure data reaches it. Make it `textContent` and build the
  one SVG icon separately, so a later caller cannot turn it into a sink.
- **I2** `NAMED[spec]` (`kpplot.js:127`) and `byId[n.id]`, `by[n.id]`, `st.text[n.id]` (`kpfig.js:293`, `:304`, `:340`)
  use plain objects with data keys. `"__proto__"` and `"constructor"` were tested: only the local object is affected, a
  colour becomes the string `[object Object]`, an edge is skipped or drawn with `NaN`; `Object.prototype` stayed clean.
  Use `Object.create(null)` or `Map`, and `hasOwnProperty` in `colorOf`.
- **I3** Typing in a box uses `contentEditable = 'true'` (`kpfig.js:472`) and reads `innerText`, so a rich paste puts
  browser-sanitised HTML in the box until Enter (and can load a pasted remote image). `plaintext-only`, or the editor's
  plain-text paste handler, avoids it.
- **I4** `check.mjs:396` prints `.kf-err` text, which holds the browser's JSON error with a piece of the deck's text
  (control characters included), to the terminal and to the agent reading the checker. Same class as other checker
  messages; strip control characters.
- **I5** The gate has no figure fixtures: nothing fails if `format()` stops escaping `<`, if the editor patch loses its
  escape, or if `add-figures.mjs` loses its `</script` refusal. Worth three small tests in `check-security.mjs`.
- **I6** Not security: in the automated editor run a double-click on a box did not start typing (click then Enter did).
  Worth a manual check.

## Checked and found sound

- **XSS and HTML injection.** Every data value reaches the page through `textContent`, `createTextNode`, `setAttribute`
  with a fixed attribute name, an input's `value`, or a style property; numbers go through `num`/`r2`/`stepOf`, colours
  through allow-lists or `^#[0-9a-f]{3,8}$`, `locale` through a strict pattern, clip-path ids through `[^\w-]` removal.
  `foreignObject` content is built with `createElementNS` and `textContent`. In both payload runs (authored and
  stored): 13 of 13 figures drew, no dialog, no flag set, no new element or attribute of the watched kinds, nothing new
  after the `outerHTML` round trip, `Object.prototype` clean, and after editing no figure script held a `<`.
- **Script breakout.** `format()` and the editor patch escape every `<`, so `</script>`, `<!--` and `<script` cannot
  appear in what they write; the patch also requires `JSON.parse` to succeed. A label typed in the editor as
  `</script><script>...</script><!-- x --> <img onerror> $& $1 "q" \u003c \` was saved byte-exact inside the figure's
  own script range (bytes 76533 to 76702 of range 76531 to 76708), the script count stayed 7, and the saved deck showed
  the text as text. Crafted events: valid JSON with markup was escaped; non-JSON and JSON followed by `<!--` were refused.
  Cuts are applied with `slice`, so `$&` in data has no effect.
- **Editor preview.** The deck runs from `srcdoc` (`about:`), so the runtime's storage is off there; stored edits from
  another page never reach a saved file.
- **`add-figures.mjs`.** Re-run and remove-then-add give byte-identical files; a non-`.html` name, an unknown flag and a
  non-deck are refused before writing; a runtime holding `</script` or `<!--` is refused and the deck left unchanged;
  the block is built with a template literal, not `String.replace`; only the named file is read and written.
- **Publish path and gate.** `build-site.mjs` and `check-security.mjs` are unchanged by this commit. With
  `--strip-notes` both example decks build (0 notes left, runtime kept, the `KPFIG` comments removed like any other
  comment; the `kp-fig-js` block gets no exemption from `notesLeft`, unlike `KP3D`). A note hidden in figure JSON as
  `\u003caside class=\"notes\">` is refused; the double-escape trick (`<!--<script>` in a label with a note after the
  first `</script>`) is refused as "an HTML comment"; a label that only says "Release notes" builds. The gate exits 0.
- **Plugin copies.** `kpfig.js`, `kpplot.js`, `add-figures.mjs`, `check.mjs` and `editor.html` are byte-identical to
  the source; `build-plugin.sh --check` reports up to date. The `check.mjs` contrast change only adds the SVG shape
  under a text as its background; it removes no check.
- **Docs.** The SKILL.md and manual additions describe the feature and tell the agent nothing that loosens a rule.
