# Fable follow-up security review: fixes for the e8afe3f findings

Date: 2026-12-22. Reviewer: Fable security agent (read-only). Repository `keynote_html_claude_skill`, branch `main`.
Scope: the uncommitted working-tree changes on top of `e8afe3f` (`git diff e8afe3f`, 127 files), checked against the
earlier report `docs/security/fable-review-e8afe3f.md` (5 Medium, 9 Low, 12 Info) and the status claims in `docs/SECURITY.md`.

## Verdict

**PASS** (0 Critical, 0 High). New or remaining problems: Critical 0, High 0, Medium 0, Low 4, Info 6.

All five Medium findings are closed at their original severity. Two of them (M1, M2) leave a smaller Low residue
(N1 to N3), and the new `--offline` flag promises more than it does (N4). None blocks the release; N1 is the one to fix
first, because the script still prints "speaker notes removed from every page" in cases where it did not remove them.

## How this was checked

- Read in full: `serve-editor.py`, `open-editor.sh`, `build-site.mjs`, `check-security.mjs`, `security.yml`, `pre-push`,
  `install-hooks.sh`, `build-plugin.sh`, and the diffs of `check.mjs`, `template.html`, `editor.html`, `assemble.mjs`,
  `install-skill.sh`, the four agents, both workflows, the skill texts and references, `.gitignore`, `index.html`,
  `build-home.mjs`, `legacy/*`, the evals README.
- Ran (all passed): `node scripts/check-security.mjs` (ok, 571 text files), `--self-test` (11 probes caught, no false
  alarm), `--history` (ok, 0.9 s, about 90 MB of log), `bash scripts/build-plugin.sh --check` ("plugin is up to date").
- Ran on fixtures under `/private/tmp/claude-501/s/677876820588/scratchpad/rereview/`: `build-site.mjs` (28 strip-notes
  cases, linked pages, loops, nested pages, data files, hidden files, outside files, symlinks, `--allow-outside`) and
  `serve-editor.py` under both local Pythons (Homebrew 3.15.3 and Apple `/usr/bin/python3` 3.9.6), 63 raw requests each.
- Mechanical: SHA-256 of both template copies equals the pin in `no-scripts.md`; engine block hash of every tracked HTML
  file compared with the template; `bash -n` and `node --check` on changed scripts; diff scanned for secrets, emails,
  home paths.
- Not run: Playwright, `check.mjs`, `open-editor.sh` (it opens a browser; read only). Claims about Playwright behaviour
  are marked "not verified by running". No network: the GoatCounter SRI hash and the `actions/checkout` SHA could not be
  compared with upstream.
- One fixture command was refused by the owner's secrets hook because it created a fixture file named `.env`. I did not
  retry it; the dotfile cases were tested with a fixture named `.hiddenfile` instead. No real secret file was touched.
- The repository was not changed (`git status` is the same as at the start; no server left running).

## Finding by finding

| ID | Status | Evidence |
|---|---|---|
| M1 editor serves the folder | **fixed**, Low residue N2, N3 | `serve-editor.py:24-31` (allow-list, dot segments, realpath inside root, exact Host), `:39` (no listing), `:40-41` (other methods 405), `:44-46` (idle exit); `open-editor.sh:31-33` (digits-only port, random default), `:19` (PID must be `serve-editor.py`), `:35-37` (marker and overwrite guard); `edit-deck/SKILL.md:31-33` (read a stranger's deck first). Tested: `/`, `/img/`, `.txt`, dotfile, `.git/config`, other `.html`, `../`, `%2e%2e`, double-encoded, backslash, NUL, case variants, `//x/…`, absolute-URI form, HTTP/0.9, missing Host, `LOCALHOST`, trailing dot, `[::1]`, foreign Host, duplicate Host (first wins), POST/PUT/DELETE/OPTIONS/TRACE/CONNECT: all refused on both Pythons. Residue: symlinks inside the folder (N2), launcher writes through symlinks (N3). By design and accepted: the deck's scripts still run in the editor's origin (no iframe sandbox), and any local process can read the deck and its media while the server runs. |
| M2 `--strip-notes` incomplete | **partial** (the three reported gaps are fixed; new gaps N1) | `build-site.mjs:40-57` (any tag, both quote styles, unquoted, nested), `:70` (strip before collecting), `:89` (linked pages queued, same steps), `:107` (refuse if notes remain). Tested fixed: div notes, single quotes, unquoted, uppercase, newline or tab in the class, nested same tag, notes in `<template>`, notes-only image and notes-only linked page not published, linked deck in a subfolder stripped, loops between pages end, references of nested pages stay correct. Still leaking: N1. |
| M3 take-down and update | **fixed** | `publish-deck/SKILL.md:35-36` (cached, history), `:98-103` (replace the tree with `git rm -r -q .`, history warning), `:105-109` ("the repository is still public", private or delete by the user's choice). Gate rule `check-security.mjs:38-39`. |
| M4 material is data | **fixed** (static scan is best effort: N5) | Paragraph present in `deck-planner.md:12`, `deck-builder.md:10`, `deck-reviewer.md:11`, `deck-publisher.md:12`, `present-in-html/SKILL.md:68`; reviewer blocking item `deck-reviewer.md:42`; `check.mjs:120-130` (remoteScan), `:113` and `:405` (hosts contacted). Gate rule `check-security.mjs:109-110`. The planner keeps `Bash` (was "consider"): accepted. |
| M5 unpinned CDN package | **fixed** | `figures-and-motion.md:93-96` (do not load from npm or a CDN), `:316-318` (credit only, no `/llms.txt`, no `/skills`); `assets/vendor/hairline` deleted. Gate rule `check-security.mjs:29-30` (deny-list, see N6). |
| L1 engine innerHTML | **fixed** | `template.html:980` (`esc`), `:1044`, `:1084`, `:1096`, `:1547`. Every other `innerHTML` / `outerHTML` / `document.write` site in the script was re-read: static strings, the deck's own markup, or already escaped (`:1172`). Plugin copy identical (same SHA-256). All tracked decks carry the new engine except the 19 eval decks (I3). |
| L2 file list | **fixed** in the skill path, **partial** in the workflow path | `build-site.mjs:131-133` prints every file with its size; `:81` refuses data files without `--allow-data` (tested); `publish-deck/SKILL.md:36-41`. In `workflows/publish-deck.js` the approval is given before the site is built, so the user sees the list only afterwards; `deck-publisher.md:28-29` says "stop if a file is not covered", but the approval has no list for ordinary files (images, linked pages, `.js`). Suggest: the main session runs `build-site.mjs` first and passes the approved list as `args.files`. |
| L3 commit identity | **fixed** | `publish-deck/SKILL.md:72-74`; update step refers to it (`:100`). |
| L4 title in double quotes | **fixed** | `publish-deck/SKILL.md:67-68`, `:74-75`; `deck-publisher.md:30`; gate rule `check-security.mjs:40`. |
| L5 template pin | **fixed** | `no-scripts.md:10-15` (tag `v3.1.0` + SHA-256 `a1258b8c…9386`, equal to both template copies); `build-plugin.sh:39-46,53,59`; gate rule `check-security.mjs:31-32,91`. Tag `v3.1.0` does not exist yet (`git tag -l` is empty): the link gives 404 until it is pushed, and a tag cut from a commit with a different template fails the hash check. Both fail closed. |
| L6 Playwright install and discovery | **fixed**, small leftover | `present-in-html/SKILL.md:147-149` (ask first), `check.mjs:90-93` (prints version and path, notes a non-pinned version), `:61` (`fileURLToPath`). Leftover (robustness only): `tools/looks.mjs:7` and `tools/add-3d.mjs:9` still use `new URL(...).pathname`. |
| L7 sandbox and network | **partial** | `check.mjs:97-99` (`chromiumSandbox: true`, fallback with a note), `:111-118` (`guard`, `--offline`), every page creation goes through `guard` (`:118,322,357,386,389`). Gap: N4 (WebSocket and WebRTC are not blocked or listed). Not verified by running. |
| L8 GoatCounter | **fixed** (hash not verified, no network) | `index.html:498-501`, `scripts/build-home.mjs:251-254` (`count.v5.js`, `integrity`, `crossorigin`); removed from `legacy/claude101.html`; gate rules `check-security.mjs:50-56`. A wrong hash only stops the script from loading. |
| L9 transcripts and harness | **fixed / accepted** | 34 staged deletions (`*.jsonl`, `stderr.log`), `.gitignore:21-25`, home paths removed (gate `homePaths` passes), `evals/model-comparison/README.md:40-42` (run it isolated). Accepted by the owner: the files stay in old git history; the harness itself still runs with `--dangerously-skip-permissions` and no sandbox (`run.sh:52`), now with a warning. |
| I1 CI and hooks | **fixed** | `.github/workflows/security.yml` (`push` + `pull_request`, `permissions: contents: read`, checkout pinned by SHA with `persist-credentials: false`, 10-minute limit); `scripts/hooks/pre-push`; `scripts/install-hooks.sh` (refuses to replace a different hook). The checkout SHA was not compared with upstream (no network). |
| I2 three.js | unchanged, good | gate `check-security.mjs:102-107` checks both copies against the pins. |
| I3 older engines | **fixed / accepted** | Only the 19 eval decks differ from the template engine (hash `4f25d14d`), as recorded; gate rule `check-security.mjs:115-120` covers decks linked from `index.html`. |
| I4 unused vendored file | **fixed** | `assets/vendor/hairline/` deleted. |
| I5 presenter view | unchanged, sound | not touched by the diff. |
| I6 `#%` link | **fixed** | `template.html:995` (try/catch). |
| I7 `$` in replacements | **fixed**, small leftover | `editor.html:233`, `assemble.mjs:29-30` (function replacements, values escaped). Leftover: `assemble.mjs:31` (`--lang`, `--dir`) is still a plain string replacement with unescaped values (correctness, builder-supplied). |
| I8 launcher housekeeping | **fixed**, see N3 | `open-editor.sh:19,22,31,35-36`. The port check accepts `0000` to `99999` although the message says 1024 to 65535 (see N6). |
| I9 `install-skill.sh` | **fixed** | `:27` (right path), `:62-68` (asks before replacing; no answer means no change), `:89`. |
| I10 agent tool lists | unchanged | acceptable as before. |
| I11 exports overwrite | **accepted (open)** | as stated in `docs/SECURITY.md`. |
| I12 MP3 source, font hashes | **accepted (open)** | as stated in `docs/SECURITY.md`. |

Plugin copies: `build-plugin.sh --check` reports "plugin is up to date"; `editor.html`, `template.html` and the scripts
are byte-identical to `keynote-pro/`. Secrets and personal data: nothing new in the diff (no keys, tokens, emails, home
paths; the gate's secret and home-path rules pass, also over history). `docs/SECURITY.md:3` names two other projects of
the owner ("Nostalgia room", "Khutwa 101"): not sensitive, listed so the owner can decide.

## New findings

### N1 (Low). `--strip-notes` still leaves notes in unusual markup, and its own check cannot see them

File: `plugins/present-in-html/skills/publish-deck/scripts/build-site.mjs:40-57,107`.

The check at line 107 (`notesLeft`) uses the same two regexes as the stripper, so whatever the stripper misses, the
check misses too. The script then exits 0 and prints "speaker notes removed from every page". Confirmed by running
(each fixture published the text `SECRET`):

| Case | Markup | Why |
|---|---|---|
| a | `<aside class="notes" data-class="x">`, `<aside class="notes" title="class=x">`, `<aside class="notes" class="x">` | `NOTE_OPEN` (line 41) is greedy: it takes the last `class=` in the tag, not the real `class` attribute |
| b | `<aside title="a>b" class="notes">` | `[^>]*` stops at a `>` inside an attribute value |
| c | `<p class="notes">text<p>next</p>`, `<li class="notes">text</ul>` (end tag optional in HTML) | line 52 drops only the opening tag; the note text stays and is now **visible on the slide**; the comment "the check below catches leftovers" is wrong, because the tag the check looks for was just removed |
| d | `<aside class="notes">A <!-- </aside> --> text</aside>` | the first `</aside>` (inside the comment) ends the cut; the rest is published as visible text |
| e | `<!-- old: <script src=x.js> -->` or `<div title="<script>">` or `<textarea><script></textarea>` anywhere before the notes | `CODE` (line 40) treats everything up to the engine's `</script>` as script text, so every note after it is skipped by both the stripper and the check |
| f | `class="&#110;otes"`, `class="x&#32;notes"` | character references are not decoded (the browser decodes them) |

Scenario: the user says the notes are private. A slide about web pages has a comment that mentions `<script src=...>`
(case e), or a note was written as `<p class="notes">` without `</p>` (case c). Claude runs `--strip-notes`, the script
reports success, and the notes are public. Decks written from the template use `<aside class="notes">…</aside>`, which
works; this needs hand-edited or imported markup, hence Low.

Fix:
1. Tokenise tags with a pattern that respects quotes (`<name(?:[^>"']|"[^"]*"|'[^']*')*>`), skip comments first, read
   every attribute and use the first one named exactly `class`, decode character references in its value.
2. An unclosed notes element must be an error (exit 1), not "drop the opening tag".
3. Make the final check independent of the stripper: before stripping, collect the text of every notes element (or its
   first 40 characters); after writing, fail if any of those strings is in a published page. Also fail on a loose
   pattern such as `class\s*=\s*["']?[^"'>]*\bnotes\b` anywhere outside the engine block.

Mechanical rule: add cases a to f to the gate's strip fixture (`check-security.mjs:131-143`); each must either remove
`PLANTED` or make `build-site.mjs` exit 1.

### N2 (Low). The editor server applies its dotfile and file-type rules to the link name, not to the file a symlink points at

File: `plugins/present-in-html/skills/edit-deck/scripts/serve-editor.py:26-31`.

`rel` (the requested name) is checked for dot segments and extension; `full` (after `realpath`) is only checked to be
inside the folder. Confirmed by running: with `link.png -> notes.txt`, `hid.png -> .hiddenfile` and `gitl -> .git`,
`GET /link.png`, `/hid.png` and `/gitl/a.png` return 200 with the target's content. Symlinks that leave the folder are
refused (tested).

Scenario: a deck arrives as an archive or a cloned repo that also holds `c.png -> .git/config` or `n.png -> notes.txt`.
Opened in the editor, the deck's script fetches `/c.png` and reads a file the allow-list was meant to keep back. The
target must already be inside the served folder, and the attacker must control a symlink there: Low.

Fix: after `realpath`, compute `real_rel = os.path.relpath(full, ROOT)` and apply the same dot-segment and extension
tests to `real_rel` (keep the `kp-editor.html` / deck exceptions on `real_rel` too).

Mechanical rule: gate fixture with `x.png -> notes.txt` and `y.png -> .hidden`; both must not return 200.

### N3 (Low, present before this change, not covered by the I8 fix). `open-editor.sh` writes through symlinks in the deck's folder

File: `plugins/present-in-html/skills/edit-deck/scripts/open-editor.sh:37,39` (and `:35`, the guard). Read, not run.

`echo $! > "$DIR/.kp-editor.pid"` and `{ … } > "$DIR/kp-editor.html"` follow symlinks. The overwrite guard at line 35
uses `[ -f … ]`, which is false for a dangling link, so the write goes ahead.

Scenario: a deck folder from someone else (archive, cloned repo) contains `.kp-editor.pid -> ~/.zshrc` (or any file the
user can write). Opening the deck in the editor replaces that file's content with a process number. A dangling
`kp-editor.html -> <path>` makes the script create the editor page at that path. The attacker does not control the
content written, so this is damage to one file, not code execution: Low.

Fix: refuse when either path is a symlink (`[ -L "$DIR/.kp-editor.pid" ] || [ -L "$DIR/kp-editor.html" ]` → exit 1),
or keep the PID file outside the deck's folder (for example `${TMPDIR:-/tmp}/kp-editor-$(id -u)/<hash of DIR>.pid`,
created with `umask 077`).

Mechanical rule: `open-editor.sh` contains a `-L` test for both names before the first `>` that targets them.

### N4 (Low). `--offline` does not block WebSocket or WebRTC, and WebSocket hosts are not listed

File: `keynote-pro/check.mjs:113-116` (and the plugin copy), text at `check.mjs:16-18`, `README.md` section 10,
`references/manual.md` section 10. Not verified by running; from Playwright's documented behaviour.

`page.route('**/*')` intercepts HTTP(S) requests only. WebSocket connections are handled by `page.routeWebSocket`
(Playwright 1.48 and later) and are reported by the `websocket` event, not the `request` event, so the `wss?` branch in
the listener at line 113 never fires. A deck checked with `--offline` can still open `new WebSocket('wss://host')` and
send what it sees; without `--offline` that host is missing from the "the deck contacted" warning (the static scan
catches only a literal URL inside the slides). The documentation says "blocks every remote request except the font hosts".

Fix: in `guard`, add `page.on('websocket', ws => REMOTE.add(new URL(ws.url()).hostname))` and, when offline,
`await page.routeWebSocket(/.*/, ws => ws.close())`; start Chromium with `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`
or word the documentation as "blocks HTTP(S) requests". A stricter option is the launch argument
`--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE fonts.googleapis.com, EXCLUDE fonts.gstatic.com` in offline mode.

Mechanical rule: `check.mjs` contains `routeWebSocket(` and `on('websocket'`.

### N5 (Info). The static remote-code scan covers only the slides region and literal URLs

File: `keynote-pro/check.mjs:120-130`.

`remoteScan` reads the text between `SLIDES:START` and `SLIDES:END`. A script added to `<head>`, after `SLIDES:END`, or
into the engine block is not scanned. Inside the slides it misses `import x from 'https://…'` (the pattern needs the
quote right after `import`), `XMLHttpRequest`, `new Image().src`, `location = …`, and any URL built at run time. The
run-time host list catches what fires during the check, not what fires on a click or a timer. This is a visibility aid,
which is what M4 asked for; the reviewer rule (`deck-reviewer.md:42`) relies on it.

Fix: scan the whole file except the engine block, and warn when the engine block's hash differs from the template's
("engine was modified"); add `\bimport\b[^;'"]*\bfrom\s*["'](?:https?:)?\/\/` and `\.open\(\s*["'][A-Z]+["']\s*,\s*["']https?:`.

### N6 (Info). Smaller points in the new code

- `build-site.mjs:117-118`: only file-versus-page name clashes are refused. Two pages with the same destination
  overwrite each other without a message. Confirmed: a single deck (published as `index.html`) that links a page named
  `index.html` is replaced by that page, and the file list prints `index.html` twice. Two outside files with the same
  base name also share one `_ext/` path (`:83`). Fix: refuse any duplicate destination.
- `build-site.mjs:19-25`: unknown flags are ignored, so a typo such as `--strip-note` publishes with notes (the output
  does say "speaker notes INCLUDED"). Fix: exit 2 on an unknown `--flag`.
- `serve-editor.py:26` versus the inherited `translate_path`: the path is parsed once by the check (`urlsplit`) and
  again, differently, by the base class. On both local Pythons a request such as `GET //.git/a.png` is normalised and
  returns 404 (tested). Python builds without the 2022 `//` fix (before 3.9.14 / 3.10.6, upstream) may check `a.png` and
  serve `<folder>/.git/a.png`: not verified. Fix: override `translate_path` to return the `full` path that `allowed()`
  approved, or refuse any path that does not start with exactly one `/`.
- `open-editor.sh:31-33`: the port test accepts `0000` to `99999`; a leading zero breaks `$((PORT + 1))`; if the bind
  fails the error is hidden (`2>/dev/null`) and the browser opens whatever already listens on that port. A second run
  in the same folder overwrites the PID file, so the first server runs until its idle limit. Fix: check
  `1024 <= PORT <= 65535` numerically (`10#$2`) and confirm the server answers before opening the browser.
- `build-plugin.sh:36-37`: `--check` copies `LICENSE` into the plugin before it checks (identical content today), so the
  check mode is not strictly read-only. Present before this change.

### N7 (Info). Gaps in the gate `scripts/check-security.mjs`

Nothing it runs is unsafe: it spawns `node` and `python3 -I` on fixtures it creates in a fresh `mkdtemp` folder, binds
`127.0.0.1` only, kills the server in `finally`, and removes the folder. A port clash or a missing `python3` makes it
fail, not pass. Rules that are easy to pass without meeting their intent:

| Rule | Gap | Suggested change |
|---|---|---|
| `homePaths` (`:28`) | only user names that start with a lowercase letter; `/Users/<Name>/` and `C:\Users\…` pass | add the `i` flag and a Windows pattern |
| text scan (`:21,84`) | files with other extensions (`.jsonl` under 1 MB, `.log`, `.ts`, `.xml`, no extension) are not scanned for secrets or home paths; `.gitignore` covers transcripts only under `evals/` | scan every tracked file that is not binary |
| `workflowText` (`:46`) | any top-level `permissions:` passes, including `write-all`; `${{ github.event.* }}` inside `run:` is not checked | require `contents: read` and no `write` |
| `remoteScripts` (`:52-53`) | `data-integrity="x"` or `integrity=""` passes; `<link>` and module imports are not covered | match `\sintegrity\s*=\s*["']sha(256\|384\|512)-` |
| `cdnInPlugin` (`:29`) | deny-list of five hosts with a scheme; `//esm.sh/…`, `esm.run`, `cdnjs` pass | allow-list of hosts in plugin text, as the first review proposed |
| `engineEsc` (`:58`) | checks that five strings exist, not that no new unescaped sink was added | static rule: no `${…dataset.` / `${…textContent` in a string passed to `el()` or `innerHTML` without `esc(` |
| strip fixture (`:131-143`) | none of the N1 cases | add them |
| editor fixture (`:148-157`) | no symlink, `//path` or HEAD case | add them (N2, N6) |
| pre-push hook | reads the working tree, not the commits being pushed | acceptable; CI checks the pushed commit |

## Not fully fixed (summary)

- M2: partial (N1).
- M1: fixed at Medium; Low residue N2 and N3.
- L7: partial (N4).
- L2: partial in the workflow path only (list shown after approval).
- L6, I7: fixed, with small non-security leftovers (`looks.mjs:7`, `add-3d.mjs:9`; `assemble.mjs:31`).
- L9, I3, I11, I12: accepted by the owner as recorded in `docs/SECURITY.md`.
- Not verifiable offline: GoatCounter SRI hash (L8), `actions/checkout` SHA (I1), Playwright sandbox and routing behaviour (L7, N4).
