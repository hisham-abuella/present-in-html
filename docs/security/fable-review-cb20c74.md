# Fable review: commit cb20c74 (figure fixes for N1 to N3 of aa5f81a)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Repository `keynote_html_claude_skill`, branch `main`.
Scope: `git diff 81cb74f..cb20c74` (one commit): `keynote-pro/editor.html` (`patch()`, `save()`), `keynote-pro/tools/kpplot.js`
(`norm()`), `keynote-pro/README.md`, the two example decks (runtime re-inlined) and the plugin copies. Line numbers are
at `cb20c74`.

## Verdict

**PASS** (0 Critical, 0 High). Medium 0, Low 2, Info 5. N1, N2 and N3 of the last review are fixed for every case that
review named and for 24 of the 27 new bypass decks tried here. Two Low findings remain, both wrong-place writes of a
figure edit with no code execution: N5 is older than this commit (a figure inside `<noscript>`), N6 is a new path that
needs two hand-made open tags and identical data. No path was found where figure data, an editor save or the new caps
produce executable markup, a request to a new host, or a lost text edit.

## How this was checked

Fresh clone of the local repo at `cb20c74` in the scratch folder (`fable-cb20`); the repo itself was only read
(`git status` still shows only the earlier `keynote-pro/tools/gen-images.sh` edit; nothing staged, committed or pushed).
Local Chromium through the Playwright already installed, dead proxy plus a route that aborts everything but `file:`.
Nothing installed, nothing fetched.

- `ed.mjs`, `ed1.mjs` (the earlier tests, pointed at the new clone): E1 typed payload, E2 crafted events, E3 the three
  M1 cases, E4 the N1 case, E5 the N2 case.
- `cb.mjs` (new, 29 decks driven through `editor.html`, each edit sent as the runtime sends it, then Save, then the
  place of the edit in the downloaded file is located): decoy class in another attribute, figure in a comment, in
  `<template>`, in `<svg>`, in `<noscript>`, in `<textarea>` and `<xmp>`, nested figures (outer and inner edited), a
  figure with two scripts (three layouts), upper-case tags, unquoted class and type, duplicate class attributes (both
  orders), class split over lines and tabs, `>` and a fake figure tag inside a quoted attribute, an unclosed figure, no
  space between attributes, an entity in the class, text-only and DOM-only figure pairs, CRLF, three figures with four
  saves in one session, two refused figures plus a text edit, figure plus text edits in one save, a `</script>` label.
  Four of them were also run against the editor of `81cb74f` to tell old behaviour from new.
- `dos3.mjs` (the earlier `dos2.mjs` plus 13 cases): 21 stored plot values at or over every cap (column, stacked bar,
  line and stacked area with 24 series of 2,000, single series of 2,000, radar, pie, donut, waterfall with totals,
  scatter 2 x 2,000, bubble 3 x 2,000 and 24 x 2,000, heatmap 2,000 x 2,000 labels and 80 x 80 cells, 2,000
  annotations, lines and highlights, 2,000 labels with no series). `grid.mjs`: the data grid (D) on the largest ones.
- `node keynote-pro/check.mjs` on `examples/boards.html` and `examples/plots.html`: 0 issues each.
  `node scripts/check-security.mjs`: ok, exit 0. `scripts/build-plugin.sh --check`: "plugin is up to date". The plugin
  `editor.html` and `kpplot.js` are byte-identical to the source; both example decks hold `tools/kpfig.js` and
  `tools/kpplot.js` verbatim, and their diff is only the four new `kpplot.js` lines.

Scratch files: `/private/tmp/claude-501/s/677876820588/scratchpad/fable-cb20` (clone) and
`/private/tmp/claude-501/s/677876820588/scratchpad/fable-cb20t` (tests).

## Status of the earlier findings

| Id | Status | Evidence |
|---|---|---|
| N1 edit written into another figure with the same text | **Fixed** for the reported case; two narrow leftovers (N5, N6) | E4 (two identical boards plus an inline `<svg><script>`): the edit now lands in the second board's own script. The three E3 cases (svg script, template script, odd script tag), which were refused before, now save into the right figure. Decoy class in `data-x`, a figure in a comment, in `<textarea>`, in `<svg>`, duplicate class in both orders, upper-case `<FIGURE CLASS>` and `<SCRIPT TYPE>`, unquoted `class=kp-board`, class over several lines, `>` and a fake `<figure class='kp-plot'>` inside a quoted attribute, an unclosed figure, CRLF: all written into the right figure. A figure in `<template>` with the same data, nested figures (outer edited), three layouts of two scripts in one figure, `<xmp>` holding figure text: refused, no file. Nested figure, inner edited: correct. |
| N2 one refused figure blocks every later save | **Fixed** (see I-h, I-i) | Refused figure plus a text edit: first Save refuses and names the figure, second Save downloads the file with the text edit and without the figure edit. Editing the same figure again: refused again, the next Save again works. Two refused figures: two refusals, third Save works. Three good figures, four saves in one session (LF and CRLF): each save holds exactly the latest edit of each figure, script count unchanged. |
| N3 plot caps bound each dimension, not the product | **Fixed** (see I-j) | 24 x 2,000 columns: 5.2 s before, 0.43 s now (10,548 elements); stacked bar 0.42 s; radar 2.3 s before, 0.17 s now; donut 0.2 s; line and stacked area 24 x 2,000 0.13 s (208 points a series); single series of 2,000: column 0.04 s (400 drawn), line 0.09 s. Slowest of 21: bubble 3 x 2,000 0.99 s (4,998 points), 2,000 annotations plus lines plus highlights 0.90 s, heatmap 80 x 80 0.68 s. Times include the page load. No series: `per` is `Infinity`, the lengths stay under the earlier 2,000 slice, no error. |
| N4 `check.mjs` figure scan | Fixed earlier (`49d61b9`) | Not touched by this commit. |

## Low

**N5. An edit goes into the wrong figure when the preview and the parsed file do not hold the same figures**
(`editor.html:165` `k`, `:236` `figs[k]`, `:243`). Older than this commit, not a regression, but the N1 fix does not
cover it. The figure number comes from the live preview (scripting on) and is used as an index into the copy parsed with
`DOMParser` (scripting off). A figure inside `<noscript>` exists only in the second. Confirmed (`cb.mjs` E, E2): slide 1
holds `<noscript><figure class="dg kp-board" id="c">` (data "Other"), slide 2 the real board `r` (data "Real"); editing
`r` and saving says "Downloaded ... with your edits" and writes the edit into `c`; `r` keeps its old data. With the
noscript figure between two real ones, the second real figure's edit goes into it. The data does not need to be equal,
because the text check compares the wrong figure with itself. Same result at `81cb74f`. No code runs; the user loses a
figure edit while being told it was saved. It needs a board or plot inside `<noscript>` on a slide (hand-made), or a deck
script that adds or removes such figures at run time. Fix: give each figure its number in the copy the preview shows
(as `data-kpe` does for text boxes, for example `data-kpf`) and read that in the `kp-figedit` handler; or refuse when the
live count differs from `src.querySelectorAll(FIGS).length`.

**N6. The class reader in `isFig` is not the browser's, so a decoy and a hidden figure can swap places**
(`editor.html:239-241`, `:244`). New in this commit. The fail-closed test compares only counts (as N4 did in
`check.mjs`). `isFig` strips a trailing `/`, uses `\s` (which includes U+00A0) and does not decode entities. Confirmed
(`cb.mjs` K, K2): a decoy `<figure class=kp-board/>` (the browser reads class `kp-board/`) or
`<figure class="kp-board&nbsp;x">` written with a raw U+00A0, holding the same JSON, before the real figure
`<figure class="dg kp&#45;board" id="r">`: one figure in the text, one in the DOM, counts equal, and the edit of `r` is
written into the decoy with "Downloaded ... with your edits". The editor of `81cb74f` wrote the same deck correctly.
With different data the save is refused (K3), so it needs two hand-made open tags and byte-identical data; text inside a
label cannot do it, and no code runs. Fix: read the class the way the parser does (parse the matched open tag in an
inert `<template>` and use `classList.contains`, or split on `[ \t\n\f\r]` only, decode entities and do not strip the
slash of an unquoted value), and compare one more thing per figure than the count (for example the `id`, or the list of
class strings in order, text against DOM).

## Info

- **I-g** `editor.html:244`: the count test is for the whole deck, so one figure the scanner and the parser see
  differently now refuses every figure edit in that deck, where `81cb74f` saved them correctly. Seen with
  `<figure class="dg kp-board"id="r">` (no space between attributes), an entity in a class, and figure markup shown
  inside `<xmp>`. Fails closed; text edits still save. A commented-out figure and a figure in `<textarea>` are fine.
- **I-h** `editor.html:261`: the only notice that a figure edit was set aside is a toast shown for 1.8 s. After the
  next Save the status says "Saved" and the slide loses its "changed" mark, while the preview still shows the edited
  figure that is not in the file. Each Save sets aside one figure, so n bad figures need n + 1 saves (`cb.mjs` O).
  Collect all figure failures in one pass and keep a lasting mark on the slide or figure.
- **I-i** `editor.html:243`: `could not find figure N` (no direct JSON script under `figs[k]`) is thrown without the
  `fig` tag, so it still blocks every later save (`cb.mjs` R: three saves, three refusals). The runtime only draws
  figures with a direct script (`kpfig.js:51`), so this needs a deck script that sends `kp-figedit` itself, or the N5
  mismatch. Tag it like the other refusal.
- **I-j** `kpplot.js:124-125`: the caps cut the drawing without any notice. A column chart with 500 categories now
  draws 400 (2,000 before), and `check.mjs` does not say so. The data grid still reads the uncapped data: 24 x 2,000
  opens with 50,024 inputs in 0.45 s, and columns past the cap can be edited but are never drawn. `annotations`,
  `lines` and `highlight` keep their own 2,000 each (0.9 s at the limit) and a heatmap may hold 6,400 cells, so "5,000
  values per plot in all" in the README is true of series values only.
- **I-k** `ed.mjs` E1 (double-click to type) still does not start typing in the automated run (I6 of the earlier
  reviews, not security); `ed1.mjs` (click, then Enter) passes: payload saved byte-exact inside the figure's own script
  (bytes 76533 to 76702 of 76531 to 76708), 7 script tags before and after, nothing runs when reopened.

## Checked and found sound

- **No wrong-place write in ordinary decks.** Plain, CRLF, upper-case, unquoted, multi-line and nested markup, with
  scripts the DOM does not count before the figures: every edit landed in its own figure's script; the changed bytes
  are inside that script; overlapping cuts are still refused.
- **No lost text edits.** A refused figure edit never drops or blocks a text edit: state (`kpeStart`, `kpeNew`,
  script text, `orig`) changes only after every cut is known good, and the refused edit alone is removed from
  `figEdits`. Figure and text edits on the same and on other slides save together.
- **Escaping unchanged.** A label `</script><script>window.__x=1</script>` sent as an edit is written as `\u003c`
  inside the figure's script; script count unchanged; six invalid events are still ignored with a toast.
- **Caps for every plot type.** Column, bar (stacked), waterfall, pie, donut, radar: at most 400 categories and 5,000
  values. Line, area: 5,000 values in all (208 a series at 24 series). Scatter, bubble: 5,000 points in all. Heatmap: 80
  by 80 as before. Stored data over 300,000 characters is still ignored (bubble 24 x 2,000, 736 KB: 31 ms, file version
  shown). `Object.prototype` clean in all 21 runs.
- **Docs and copies.** README and manual state the new limits; nothing loosens a rule. Plugin copies in sync; example
  decks hold the current runtime; both pass `check.mjs`; `check-security.mjs` exits 0.
