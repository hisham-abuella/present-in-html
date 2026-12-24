# Fable review: release candidate 3.2.0 (presenter controls: launcher, live pages, camera, second language, voice bar)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Repository `keynote_html_claude_skill`, branch `main`.
Scope: `git diff aa5f81a` = commits `49d61b9`, `cb20c74` and the uncommitted working tree, plus the untracked
`keynote-pro/tools/present.mjs` (plugin copy `scripts/present.mjs`). `keynote-pro/tools/gen-images.sh` left out as asked.
Line numbers are for the working tree.

## Verdict

**BLOCK** (0 Critical, 1 High). Medium 2, Low 4, Info 7.

The High is in the publish path, not the engine: `build-site.mjs --strip-notes` does not know about the new `kp-i18n`
block, so translated speaker notes are published while the tool prints "speaker notes removed from every page". The fix
is small. No XSS, path traversal, command injection or DNS rebinding hole was found in the new code.

## How this was checked

Reading only, plus read-only git and `node scripts/check-security.mjs` (exit 0: "ok (625 text files, three.js pins, skill
rules, engine, publish and editor tests)"). Nothing was written, staged, committed, pushed or installed; no server and no
browser was started, and no network host was contacted. So every scenario below is **verified by reading the code**, not
by a run; the few that depend on browser behaviour I could not exercise are marked "plausible".

- `present.mjs`: every line (32 lines), request cases walked by hand (see "found sound").
- `template.html`: all added engine lines (sections 13 to 16, toolbar, key handler, `refit`, print CSS), plus the existing
  presenter-window, clone and message code they touch.
- `check.mjs` diff and its unchanged `remoteScan` and context guard; `build-site.mjs` (unchanged since `eba9ce0`) note
  stripping and final check; `editor.html` and `kpplot.js` diffs of `cb20c74`; README, SKILL.md, `engine.md`,
  `no-scripts.md`, `build-plugin.sh`, version files.
- Generated decks: the `kp-engine-js` script was extracted from 51 files and hashed against `keynote-pro/template.html`.
- Privacy: grep of all added lines for home paths, e-mail addresses, key shapes, secret words, and every added host.

## High

**H1. `--strip-notes` publishes the translated speaker notes held in `kp-i18n`**
(`plugins/present-in-html/skills/publish-deck/scripts/build-site.mjs:101-129` `stripNotes`, `:131-141` `notesLeft`, `:222`;
source of the new data: `keynote-pro/template.html:1708` and README section 9a).

The manual now tells authors to put second-language notes in
`<script type="application/json" id="kp-i18n">{"notes": {"pricing": "..."}}</script>`. `build-site.mjs` has not changed:
`stripNotes` removes elements whose class has the token `notes` and treats a script as raw text, so the JSON block is
copied as it is. `notesLeft` cannot catch it: it looks for tags with a class containing `notes` (a JSON key `"notes":`
is not a tag), for HTML comments, and for the text of the removed first-language notes (a translation is different
text). The build therefore succeeds, prints "site: ... (speaker notes removed from every page)", and the published page
source holds every translated note. The publish skill tells the user that `--strip-notes` is the way to keep private
notes private (`publish-deck/SKILL.md:38-39, 55`), so this is a silent failure of the stated guarantee under the
documented, normal use of the new feature. Earlier cases of a note surviving `--strip-notes` were rated High
(`f8718df`) when no odd markup was needed; this needs none.

Related, same root: a note translation placed under `"text"` by mistake is published too, and nothing warns.

Smallest fix, in `build-site.mjs` when `strip` is set, after `stripNotes`:
1. Find the `kp-i18n` script (the string `kp-i18n` outside the engine script). If it occurs more than once as a tag id,
   or its text does not `JSON.parse`, refuse the page (fail closed, like the other note rules).
2. Delete the `notes` key, write the JSON back with every `<` as `\u003c`, and push each removed translated note text
   into the `texts` list that `notesLeft` checks.
3. Add a refuse/strip fixture to `check-security.mjs` (SECURITY.md rule 3) and one sentence to `publish-deck/SKILL.md`.

## Medium

**M1. `check.mjs` neither lists nor flags a live page, its permissions, or remote content in a translation**
(`keynote-pro/check.mjs:150`, `:126`, `:366/450/482`; `template.html:1752`).

- Static scan: the pattern is `<iframe\b[^>]*\b(?:data-)?src=...`. A live page is written
  `<figure class="kp-site" data-src="https://host">`, so it never matches.
- Dynamic list: the checker shows every slide with `kp.showAll(i)`, which sets `kp-all`; `sites.sync()` returns `null`
  for the slide in that state (`template.html:1752`), and the iframe would open only after 700 ms anyway. So the host is
  never requested and never appears in "the deck contacted ...".
- `data-allow` (passed verbatim to `iframe.allow`, `template.html:1750`) is not reported at all.
- `kp-i18n`: the second language is applied only with `--lang`. Without it, an absolute `"audio"` URL and any remote
  markup inside a translation (`e.innerHTML = b`, `template.html:1711`) are never requested, and the static patterns do
  not see them because the quotes are JSON-escaped (`src=\"https://...`).

Result: a deck built from hostile source material, or a stranger's deck, can hold
`<figure class="kp-site" data-src="https://evil.example" data-allow="camera; microphone">` and pass with no warning and
no host listed. That removes the control added for M4 of the first review ("warns on remote iframes and lists every
host contacted"), which the reviewer agent relies on.

Smallest fix: add two rows to `pats` in `remoteScan`: `\bdata-src\s*=\s*["']?${host}` ("shows a live page from") and a
warning for any `data-allow=` on a `kp-site` figure (print its value); when the file has `id="kp-i18n"`, read its JSON
in Node, warn on an absolute `audio` value, and run the existing patterns over the decoded `text` values (or always make
one extra pass with the second language on).

**M2. `present.mjs` gives every deck one long-lived origin with the whole folder tree and the remembered camera
permission** (`keynote-pro/tools/present.mjs:11`, `:15-16`, `:21`).

The default port is fixed (8871) and the stated purpose is that the camera is not asked for again. The browser stores
that grant for `http://127.0.0.1:8871`, not for a deck. The server then serves, to any script on that origin, every
file under the deck's folder at any depth whose type is in `TYPE`, including other `.html`, `.js`, `.mjs`, `.json` and
`.pdf` files. Consequences, by reading:

- A deck from someone else presented this way later (same port) can call `getUserMedia` on load with no prompt and no
  click, and can `fetch` any HTML, JSON or PDF under its folder whose name it knows or can guess (a deck saved to a
  downloads or documents folder exposes that whole tree) and send it out. There is no listing, so names must be guessed
  or learned from pages it can read.
- A same-origin live page (`data-src="other.html"`, relative) gets the same reach, since the frame has no sandbox.
- Stored figure edits and the language choice are shared between all decks ever presented (already noted for figures in
  the last review; this makes the shared origin the normal case).

The first review's M1 (the editor serving the deck's whole folder to deck scripts) was Medium and was fixed by serving
only the deck plus media, fonts and CSS; this launcher brings a wider form back.

Smallest fix: take `json` and `pdf` out of `TYPE` unless a new `--allow-data` is passed (the same word `build-site.mjs`
uses); serve `.html`/`.htm` only for the deck named on the command line unless `--pages` is given; print the folder
being served at start; and add two sentences to README 12b and `engine.md`: present only your own decks this way, and
the camera permission belongs to the address, so every deck later opened on that port has it.

## Low

**L1. The live-page iframe has no sandbox, no referrer policy, and takes `allow` verbatim** (`template.html:1749-1750`).
Checked: the scheme test `^(https?|file):$` runs on the resolved URL, so `javascript:`, `data:` and `blob:` are refused,
and the frame is built with `createElement` and `.src` (no markup injection from `data-src`, `data-name` or
`data-width`). What a hostile or compromised framed page can still do: navigate the deck window away once the presenter
clicks inside it (which is the point of a live page), open pop-ups, and learn the deck's origin from `Referer` (the
public site's origin for a published deck, `http://127.0.0.1:8871/` under the launcher). With `data-allow="camera"`
under the launcher it receives the camera with no prompt (see M2). It cannot read the deck, the notes or the presenter
window (cross-origin), and its messages are ignored (`template.html:1517-1521`: the source must be the presenter window
this deck opened). Fix: for a cross-origin `u.origin`, set
`i.sandbox = 'allow-scripts allow-same-origin allow-forms allow-popups'` and `i.referrerPolicy = 'no-referrer'`; keep
only known tokens from `data-allow` (for example `microphone`, `camera`, `fullscreen`, `autoplay`, `clipboard-write`).

**L2. A live page is copied into the presenter window and the overview** (`template.html:1423-1424` `clone`, `:1451`
`sendState`, `:1464-1465`). `clone()` removes notes and ids only, so once the iframe is up, each `sendState` (a build
step, a marker stroke, a black screen) sends slide HTML that contains `<iframe src=... allow=...>`; the presenter window
writes it with `innerHTML`, twice when the slide has more builds ("current" and "next"). The remote page is therefore
loaded again in the window that shows the notes, on every state change, with the same delegated permissions, and is
never removed by `sites.sync()`. It still cannot read the notes. Fix: in `clone()`,
`$$('.kp-site iframe', c).forEach(n => n.remove())`.

**L3. `present.mjs` response headers and lifetime** (`present.mjs:25`, `:30-31`). No CORS header is sent, so other
origins cannot read responses (good), but nothing stops a web page open in the same browser from embedding the deck in
a frame, running a `.js` file from the folder as a classic script, or probing which pictures exist. Any other user or
process on the computer can fetch files without a token. The server has no idle exit, unlike `serve-editor.py`, so one
started by an agent in the background keeps serving the folder. Fix: add `Cross-Origin-Resource-Policy: same-origin`
and `X-Frame-Options: SAMEORIGIN` to every response, and exit after a period with no requests (or say in `engine.md`
that the user, not the agent, starts it).

**L4. `present.mjs` can crash on a file removed between the check and the read** (`present.mjs:25`). `find()` resolves
the file, then `fs.statSync(f)` runs outside any `try`; if the file disappears in between, the exception is uncaught
and the server exits mid-talk. Needs a local change to the folder at that instant. Fix: wrap line 25's `statSync` in
`try`/`catch` and answer 404.

## Info

- **I1** No deck in the repo uses `kp-site`, `kp-i18n` or `data-camera` in its slides (the strings appear only in the
  engine), and `check-security.mjs` has no fixture for `present.mjs`, live pages or the language block. H1 and M1 would
  have been caught by one fixture each.
- **I2** `template.html:1715`: `new Intl.DisplayNames([L1], ...)` throws for an invalid `<html lang>` (for example
  `en_US`). With `?lang=` set, `i18n.boot()` then throws inside the boot chain and `kp.ready` is never set. Author
  controlled, availability only. Wrap it in `try`.
- **I3** `"audio"` in `kp-i18n` may be an absolute URL; each slide's clip is then requested from that host
  (`template.html:1666`). Covered by the M1 fix. `build-site.mjs` does not copy a local second-language audio folder,
  so on a published site the voice falls back to the first language; that is safe but undocumented.
- **I4** Windows only, plausible, not verified: a hidden folder reached by its 8.3 short name (`VSCODE~1/settings.json`)
  may pass both dot checks, because `fs.realpathSync` does not expand short names. The type list still applies.
  Removing `json` (M2) closes the realistic case.
- **I5** The camera stream keeps running while the screen is black (B), in the overview and during print; it stops only
  on V or when the page closes. Consider stopping it in `beforeprint` and hiding the bubble on a black screen.
- **I6** `cb20c74`, `kpplot.js:124`: with no series, `per` is `Infinity`; harmless here (`Math.min` keeps the array
  length, and `x` was already bounded by the 300,000-character storage limit), but a guard `Math.max(1, length)` is
  cleaner.
- **I7** Release mechanics: `plugin.json` and `marketplace.json` both say 3.2.0; the pin in `references/no-scripts.md`
  names tag `v3.2.0`, which does not exist yet (latest tag `v3.1.1`). Rule 5 of SECURITY.md: create the tag after the
  push, or the no-scripts download path fails. If H1 or L1/L2 change `template.html`, run `build-plugin.sh` again so
  the pin is rewritten.

## Status of N1 to N3 from the last review (`cb20c74`), by reading

| Id | Status | Evidence |
|---|---|---|
| N1 editor target found by script count | **Fixed** | `editor.html:236-246`: each figure is located by its own open tag in the text (first `class` attribute, quoted or not), the script must be the only one inside that figure's range, its open tag and text must match, and a count mismatch between text and DOM refuses the save. An entity-encoded class gives a mismatch, so it refuses rather than guesses. |
| N2 one refused save blocks later saves | **Fixed** | The error carries the figure index; `save()` deletes that entry from `figEdits` and says so (`editor.html:261`). |
| N3 plot caps per dimension only | **Fixed** (I6) | `kpplot.js:20-21, 124-125`: 5,000 values per plot, 400 categories for bar-type charts; README and manual state the limits. |
| N4 `check.mjs` figure scan | **Fixed** in `49d61b9`, kept | Attributes are read one by one like the tokenizer (first of a repeated name wins) and each figure's text is compared with an inert `DOMParser` parse of the same file. |

## Checked and found sound

- **`present.mjs` bind and Host.** Listens on `127.0.0.1` only. The Host header, with a numeric port removed, must be
  exactly `127.0.0.1` or `localhost`, so a rebinding name or `127.0.0.1.evil.example` gets 404. Only GET and HEAD.
- **Paths.** The path is parsed with `new URL`, decoded once, and refused if it holds NUL or any segment starting with a
  dot (split on both slashes). Walked by hand: `/..%2f..%2fetc/passwd` (decodes to a `..` segment: refused),
  `/%2e%2e/x` (normalised to `/x`), `%5c..%5c` (split on backslash: refused), `%252e%252e` (stays literal), a bad
  escape (caught), `//host/x` and absolute-form targets (only the path is used). The real path after symlinks must be
  under the real root, must have no dot segment, and must have an allowed type; so a symlink that leaves the folder, a
  hidden file reached through a symlink, a file with no extension, and Windows `::$DATA` or trailing-dot names are all
  refused. No folder listing; a folder serves only its `index.html`. No second port, no write path, no upload.
- **Range.** Only `bytes=a-b` and `bytes=a-`; start past the end or past the stop gives 416 with `Content-Range`;
  huge numbers become `Infinity` and give 416; suffix and multi-ranges fall back to a full 200; an empty file works.
  `nosniff` and `no-cache` are set; JSON is served as `application/json`, so it cannot run as a script elsewhere.
- **Opening the browser.** `spawn` with an argument array and no shell; the only variable parts of the URL are the
  validated integer port and `encodeURIComponent(basename)`. Port must be an integer from 1024 to 65535.
- **Camera.** `getUserMedia` is called in one place (`template.html:1740`), only from the V key or the toolbar button
  (the key handler returns early on Cmd/Ctrl/Alt, in inputs and in the editor), only when the deck has `data-camera`,
  with `audio: false`. V again stops every track and clears `srcObject`. The template has no `MediaRecorder`,
  `captureStream`, `RTCPeerConnection` or upload of the picture; the stream is not sent to the presenter window (state
  messages carry slide HTML, notes and ink only). A cross-origin frame gets the camera only if the author writes
  `data-allow` (L1). `camera` is not on `window.kp`.
- **Second language.** `?lang=` and the stored value are only compared with `D.lang`; they are never written into the
  page. `localStorage` holds one language code under `kp-lang:<path>` and is not read inside the editor. Translated
  notes are escaped (`&`, `<`) before `innerHTML`. `label` reaches the page through `textContent`, `title` and
  `aria-label` only. Slide text translations are HTML by design and carry the same trust as the slide markup (the
  checker gap is M1). `dir` and `lang` are set as properties. A `storage` event can only flip the language.
- **Voice.** Clip address is `new URL(folder + encodeURIComponent(slug) + '.mp3', location.href)`; the slug cannot add
  a path. The bar's markup is built from constants. Its listeners only stop propagation, seek, play and pause.
- **Live pages.** Loaded only in the top window, only while the slide is current, removed on leaving, hidden in print.
  Messages from a framed page are dropped.
- **Generated decks.** The engine script in 47 of 51 files (all 37 `library/` profession decks, 11 of 13 `examples/`,
  `tour.html`, and the plugin's `assets/template.html` and `assets/examples/beyond-slides.html`) is byte-identical to
  `keynote-pro/template.html`. The four others are expected: `fonts.html` and `library/index.html` have no engine
  (the `fonts.html` change adds Google Fonts stylesheet links only), and `examples/boards.html` / `plots.html` keep
  their earlier engine and change only by the four `kpplot` lines of `cb20c74`.
- **Pin and copies.** SHA-256 of `assets/template.html` and of `keynote-pro/template.html` is
  `4adca383fffde9786d6c1d2a958ecbc71f9b236922f404da609c90216ff2026b`, the value in `references/no-scripts.md`, whose URL
  names `v3.2.0`. `present.mjs` and `check.mjs` are identical to their plugin copies. `build-plugin.sh` adds only
  `tools/present.mjs` to the copy list.
- **Privacy.** No home path, e-mail address, key, password or private project name in the added lines or in
  `present.mjs`. Hosts added: `fonts.googleapis.com`, `www.w3.org` (SVG namespace), `example.com` (docs),
  `raw.githubusercontent.com` (the pinned template URL). Commit trailers follow the repo's existing public practice.
- **Docs.** SKILL.md, `engine.md` and the manual describe the features and say "use only pages the user named" for
  live pages; nothing loosens an earlier rule. They do not yet carry the warnings asked for in H1, M1 and M2.

**Verdict: BLOCK** — Critical 0, High 1 (H1), Medium 2 (M1, M2), Low 4 (L1 to L4), Info 7. Fix H1 and re-run the
gate before pushing `main`; M1 and M2 are small and worth doing in the same change.
