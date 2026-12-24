# Fable review: commits 722bec0, fa64f3c, 601a6cc, aa5f81a (figure fixes and eleven style themes)

Date: 2026-12-23. Reviewer: Fable security agent, read-only. Repository `keynote_html_claude_skill`, branch `main`.
Scope: `git diff 99f3270..aa5f81a`: `keynote-pro/tools/kpfig.js`, `kpplot.js`, `add-figures.mjs`, `editor.html`,
`check.mjs`, `scripts/check-security.mjs`, eleven themes in `keynote-pro/library/themes` (and `src/`), `looks.json`, the
docs, the two example decks and the plugin copies. Line numbers are at `aa5f81a`.

## Verdict

**PASS** (0 Critical, 0 High). Medium 0, Low 4, Info 6. Both Medium findings of the last review (M1, M2) are fixed, as
are L1 to L5 and I1, I3, I4, I5; I2 is partly done and harmless. No path was found where figure data, stored edits, an
editor save or a theme produces executable markup or a request to a new host. The four Low findings are leftovers of the
fixes (integrity and availability, no code execution); one of them (N4) is already fixed by the later commit `49d61b9`.

## How this was checked

`main` moved during the review (a `check.mjs` edit appeared in the working tree and was then committed as `49d61b9`),
so everything was tested on a scratch clone checked out at `aa5f81a` (`git clone --no-hardlinks` into the scratch
folder; the repo itself was only read). Local Chromium (the Playwright already installed, dead proxy plus a route that
aborts everything but `file:`), scratch copies only:

- `ed.mjs`, `ed1.mjs` (the earlier tests, extended): `editor.html` end to end. E1 typed payload, E2 crafted
  `kp-figedit` events, E3 the three M1 cases, new E4 (bypass attempts on the target check, CRLF deck, two saves in one
  session), new E5 (text edit together with a refused figure save; six invalid events).
- `dos2.mjs`: 24 kinds of stored data built to hang or break a load (the three earlier ones, extreme and subnormal
  numbers, log axes, every plot type at its caps, a 1,200 box and 2,500 arrow board, 250 KB label, 20,000 levels of
  nesting, non-object data, `__proto__` and `constructor`). `misc.mjs`: `?kpreset`, the unfinished-load flag, a locked
  figure, the fill allow-list (stored and authored), `KF.el`. `ce.mjs`, `ce2.mjs`: typing mode and a real rich paste
  from the clipboard. `xss.mjs` (earlier): every field of 13 figures with payloads, authored and stored.
- `af/`: `add-figures.mjs` on copies of the template: stray markers, look-alike engine lines, a fake `SLIDES:END`,
  CRLF, a symlinked deck, file modes, a read-only folder, re-run and `--remove` byte comparison.
- `ck.mjs`: `check.mjs` on 19 crafted figure decks (raw `<`, script breakout, comment, extra markup, `>` in attributes,
  upper case, entity, duplicate, NBSP and slash class tricks, a figure in a comment, control characters, hang data).
- Themes: grep of all 22 theme files for `url(`, `@import`, `@font-face`, remote hosts, scriptable SVG; rebuild with
  `build-library.mjs` and compare; `th.mjs` (all eleven applied in a deck, hosts requested logged); `rd.mjs` (redraw
  count after theme switches); `build-site.mjs --strip-notes` on a deck with all eleven.
- `node scripts/check-security.mjs`: exit 0 at `aa5f81a` (clone) and at `49d61b9` (repo). `scripts/build-plugin.sh
  --check`: "plugin is up to date" at both. (A first run in the repo, while `check.mjs` was being edited by someone
  else, said "out of date: present-in-html/scripts"; it was up to date again once `49d61b9` was committed.)

Nothing in the repo was written, staged, committed or pushed (`git status`: only the earlier
`keynote-pro/tools/gen-images.sh` edit). Scratch files: `/private/tmp/claude-501/s/677876820588/scratchpad/fable-figs2`.

## Status of the earlier findings

| Id | Status | Evidence |
|---|---|---|
| M1 editor writes into the wrong script | **Fixed**, one narrow leftover (N1) | E3: all three cases now end with "Could not save: figure 2 could not be located safely in the file; nothing was saved", no download. A template holding a JSON script with the same text: refused. Plain deck, CRLF deck, second save in one session: correct bytes, inside the figure's own script. |
| M2 stored edits trusted, data that hangs | **Fixed**, one leftover (N3) | The two earlier hangs now load in 27 ms and 0.9 s. 24 of 24 hostile stored values finished (worst 5.2 s, see N3). Non-object data is ignored; data that throws is dropped and the key removed. `?kpreset` and `?a=1&kpreset=1` remove the key before drawing (`?kpresetting` does not). A left-over `kp-fig-loading` flag drops the stored edit on the next load. A `data-edit="off"` figure shows the file's version. An edited figure has `kf-stored` and its pencil at opacity 0.7 without hover. README says edits are shared per origin. |
| L1 `add-figures.mjs` deletes slides | **Fixed** (see I-a) | Stray `<!-- KPFIG:START note -->`: add, re-run, remove keep 21 slides, file byte-identical to the original after remove. A start line without a block: exit 1, "nothing was changed". Temp file is random, `wx`, renamed; none left behind; a read-only folder leaves the deck unchanged. |
| L2 engine line found by text | **Fixed** | Look-alike in a `<textarea>` on a slide: block goes before the real engine (line 964 of 2109, after `SLIDES:END`). Fake `SLIDES:END` plus look-alike: refused. |
| L3 raw `<` in authored JSON | **Fixed** | `check.mjs` fails raw `<`, `</script>` breakout, `<!--<script>`, extra markup after the script; README and SKILL.md say to write `\u003c`. |
| L4 class from `fill` | **Fixed** | `fill: "kf-under kp-ui"` (stored and authored) draws as `kfb-f-soft`; colour, shape, dash stay allow-listed. |
| L5 failed save drops text edits | **Fixed** (see N2) | `kpeStart`, `kpeNew`, the title and the script text change only after every cut is known good. Six invalid `kp-figedit` events: "Ignored a figure edit that was not valid figure data", saving not blocked. |
| I1 `KF.el` innerHTML | **Fixed** | `kpFig.el('div','x','<img onerror>')`: 0 children, text shown. The one `innerHTML` left is the constant pencil SVG (`kpfig.js:74`). |
| I2 plain objects with data keys | Partly | `colorOf` uses `hasOwnProperty`; `by`, `byId`, `st.text` are still `{}` (`kpfig.js:312-323`). Retested with `__proto__` and `constructor` ids: drawn, `Object.prototype` clean. |
| I3 rich paste | **Fixed** | Typing box is `plaintext-only`; a real clipboard paste of HTML with an image and a `javascript:` link put `PLAINTEXT` in the box, 0 elements, 0 requests. |
| I4 control characters in checker output | **Fixed** | Both messages strip C0, C1 (and U+2028/9 in the page message). |
| I5 no figure fixtures in the gate | **Fixed** | Three checks added to `check-security.mjs` (escape in `format()`, escape and target check in the editor, `add-figures.mjs` stray marker and `</script` refusal). The first two are source-text patterns (I-e). |
| I6 double-click does not start typing | Unchanged | Still so in the automated run (click then Enter works). Not security. |

The three automated-review fixes: the temp-file symlink (random name, `wx`) and locked figures are fixed as described;
the `check.mjs` parser differential was only partly closed at `aa5f81a` (N4) and is closed at `49d61b9`.

## Low

**N1. The editor's target check passes when the wrong script holds the same text** (`editor.html:223` `ordinal`,
`:240`). The range is still found by tag count; the new check compares the open tag and the text. Confirmed (`ed.mjs`
E4): two boards with identical JSON and an inline `<svg><script>` on an earlier slide; the second board was edited, the
toast said "Downloaded ... with your edits", and the edit was written into the first board (offset 76759, not the last
JSON script). No code runs. It needs two figures with byte-identical data plus a script the DOM does not count, so it
is rare (two fresh copies of one starter board are the likely case). Fix: find the script inside the figure's own range
(locate the k-th `<figure ... kp-board|kp-plot>` in the text, then its script), not by the global script count.

**N2. One refused figure save blocks every later save in the session** (`editor.html:240`, `:249`). `figEdits` is
cleared only on success, and Reset in the figure sends another edit, so after "could not be located safely" the user
cannot save text edits either (E5: second Save, same refusal, no file). Nothing is lost from memory and nothing wrong is
written, but the only way out is to reload and lose the session. Same root as N1; the same fix removes it. Otherwise
offer "save without the figure edit".

**N3. The plot caps bound each dimension, not the product** (`kpplot.js:19` `MAXN = 2000`, `:120` 24 series).
Stored data of 111 KB (`type: column` or stacked `bar`, 24 series of 2,000 values) is accepted (under the 300,000
character limit), draws 100,000 elements and freezes the deck for 5.2 s at every load; radar 2.3 s. It finishes, so the
unfinished-load flag never drops it, and each font-load redraw added in `aa5f81a` (`kpplot.js:606-609`) repeats it.
`?kpreset` and Reset still work. Same reach as M2 (any page on the origin). Fix: cap marks per plot (for example
series times points at most 5,000, or 400 categories for bar, column, radar, pie and waterfall).

**N4. `check.mjs` figure scan could be made to skip a figure at `aa5f81a`** (`check.mjs:397` `isFig`, `:412` count).
Fixed in `49d61b9`. The class was read with one regex that also matched `class=` inside another attribute's value, and
the fail-closed test compared only counts. Confirmed (`ck.mjs` `swapPair`): a real figure
`<figure data-x=" class='dg'" class="dg kp-board">` holding its script plus `<b onclick=...>` was not scanned, a decoy
`<figure data-x=" class='kp-board'" class="dg">` was counted in its place, result "0 issues", exit 0. It needs a
hand-made open tag; text inside a label cannot do it, and the in-page check still fails invalid JSON. With the
`49d61b9` `check.mjs` the same deck and the slash, entity and comment variants all fail; clean, `>` in attributes, upper
case and duplicate class still behave like the browser.

## Info

- **I-a** `add-figures.mjs:17`: a complete fake block inside the slides (the exact start line, `<script id="kp-fig-js">`
  on the next line, later a line `</script>` followed by `<!-- KPFIG:END -->`) is still taken as the block: 21 slides
  became 18 (`af/m3`). Five exact lines of raw markup, so not reachable from source text. Requiring the block to sit
  after `<!-- SLIDES:END -->` closes it.
- **I-b** `add-figures.mjs:22-24`: with a symlinked deck the rename replaces the link with a regular file and the
  link's target is no longer updated (before, the write went through the link). The new file's mode is the old mode
  under the umask (666 became 644; 600 stayed 600). Resolve the path with `fs.realpathSync` first.
- **I-c** `kpfig.js:63`: a stored entry of 300,000 characters or more is ignored but never removed. The "edited in this
  browser" mark is the pencil at 70 % opacity with a dot, which is easy to miss on a busy slide.
- **I-d** Same-origin pages can still read and replace stored edits (by design, now documented in the README). The
  `src` hash is not a secret. A page open at the same time could also clear the `kp-fig-loading` flag; not tested as a
  realistic case.
- **I-e** Two of the three new gate checks match source text (`check-security.mjs`), so a refactor can break them
  without a real regression, and they do not run the editor. The M1 cases as decks driven through `editor.html` would
  be stronger.
- **I-f** `fonts.loadingdone` redraw (`kpplot.js:608`): debounced, skips a plot being edited, no loop seen (three theme
  switches, 57 mutations each, none in 3 s idle; fonts were blocked, so the online path was read, not run).

## Checked and found sound

- **Themes.** The 11 expanded files are exactly what `build-library.mjs` makes from `src/` (rebuild leaves `git status`
  clean). No `@import`, `@font-face`, `image-set`, `expression`, no `!important`. Every `url(` is a `data:image/svg+xml`
  with paths, circles and one gradient (`url(%23g)` inside the chrome star); no script, `href`, `image`, `use` or
  `foreignObject`. Every rule is scoped to `html[data-theme="<id>"]`; none touches `.notes` or the engine's controls.
  The only remote address is the Google Fonts URL in the metadata comment and `looks.json`, used by the engine's
  existing font loader: with all eleven applied in turn the only host asked for was `fonts.googleapis.com`
  (stylesheet), as with the older themes; no page errors, notes never shown.
- **Publish path and gate.** `build-site.mjs` is unchanged; `check-security.mjs` only gains checks. A deck with all
  eleven themes builds with `--strip-notes`: 0 notes left, themes kept, hosts in the output `fonts.googleapis.com` and
  the SVG namespace only.
- **XSS.** `xss.mjs` again, authored and stored: 13 of 13 figures drew, no flag, no dialog, no watched element or
  attribute, nothing new after the `outerHTML` round trip, no `<` in any changed script, `Object.prototype` clean.
  A label typed in the editor as `</script><script>...` was saved byte-exact inside the figure's own script (bytes
  76533 to 76702 of 76531 to 76708), script count 7 before and after, shown as text when reopened.
- **Editor events.** JSON with markup is escaped; non-JSON, JSON followed by `<!--`, arrays, strings, numbers and `null`
  are ignored with a toast. The preview still runs from `srcdoc`, so stored edits never reach a saved file.
- **`add-figures.mjs`.** Re-run and remove give byte-identical files (LF and CRLF); the example decks hold exactly the
  runtime in `tools/`; refusals leave the deck untouched.
- **Docs and plugin copies.** SKILL.md, README and manual changes describe the themes, the `\u003c` rule, the limits
  and the storage note; nothing loosens a rule. Plugin copies are in sync at `aa5f81a` and at `49d61b9`.
