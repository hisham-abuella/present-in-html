# Fable review: 3.3.0 (light mode for phones, memory check, web manifest in publish-deck)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Scope: commit `0054f58` ("Release 3.3.0: decks shared by link open on phones without crashing") against its parent `fcf2383`; 62 files, +865/-164. Nothing in the repo was written, staged, committed or pushed. Scratch files only in `a scratch folder`.

## Method

- Read the full diff of `keynote-pro/template.html`, `keynote-pro/check.mjs`, `publish-deck/scripts/build-site.mjs`, `scripts/hooks/pre-push` and every changed doc and version file.
- By script: compared the changed lines of all 50 changed `.html` files with the template's, and the engine block (`<script id="kp-engine-js">`) of every tracked `.html` at HEAD with the template's.
- Ran `build-site.mjs` from the commit against 58 crafted cases in the scratch folder (36 hostile icon entries, 22 hostile manifests or manifest placements).
- Ran `node scripts/check-security.mjs` (exit 0, 632 text files), `--self-test` ("self-test ok") and `--range HEAD~1..HEAD` (ok).
- Searched the added lines for URLs, home paths, e-mail addresses and key-like strings.
- Not run: no browser, so the engine and `check.mjs --phone` were reviewed by reading only; the pre-push hook was read, not executed.

## Verdict

**PASS** (0 Critical, 0 High, 0 Medium). 2 Low, 6 Info.

No crafted manifest got a file published from outside the deck's folder, through a symlink, from a hidden folder, or of a non-picture type. The two Lows both need the deck's author to put the content into a file they named themselves, and that file appears in the printed public list.

## Findings

**L1 (Low, reproduced). `--strip-notes` does not look inside the manifest** (`build-site.mjs:195-207`; the note check is `notesLeft()` on the page HTML only).
- How: a deck has `<aside class="notes">SECRETNOTE alpha beta</aside>` and a manifest whose `description` holds the same text. `--strip-notes` exits 0 and prints "speaker notes removed from every page", yet `out/app.webmanifest` contains the note text.
- Who can cause it: only the author, or an agent that fills the manifest's description from the notes.
- Fix: in `icons()`, when `strip` is on, run the removed-note texts (`noteTexts`) against the manifest's text with whitespace flattened and JSON escapes undone, and refuse on a match. Add a gate fixture.

**L2 (Low, reproduced). A `.webmanifest` is published without `--allow-data`, and any valid JSON passes** (`build-site.mjs:36-37`: `webmanifest` is in `WEB` but not in `DATA`; `:199` only requires that it parses).
- How: `customers.webmanifest` holding `{"customers":[{"email":...}]}`, linked with `<a href="customers.webmanifest">`, is published with no data flag. The same content as `.json` is refused.
- Who can cause it: the author, by naming a data file that way; the file is listed before publishing.
- Fix: accept a manifest only when a `<link rel="manifest">` names it, require a JSON object whose keys are all known manifest members (`name`, `short_name`, `description`, `start_url`, `scope`, `display`, `orientation`, `background_color`, `theme_color`, `icons`, `lang`, `dir`, `id`, `categories`), cap its size (16 KB is generous), and otherwise treat it as a data file. Add a gate fixture.

**I1 (Info). The gate has no manifest cases.** `scripts/check-security.mjs` has 0 mentions of `webmanifest`. SECURITY.md rule 3 asks for a mechanical rule per checkable finding. Suggested fixtures: icon `../x.png` with `--allow-outside`, an icon that is a symlink, a manifest in a subfolder, plus L1 and L2 once fixed.

**I2 (Info). The pre-push phone check runs without `--offline`** (`scripts/hooks/pre-push:27`). It opens the pushed commit's `template.html` and `examples/beyond-slides.html` in Chromium. Both are the owner's files and contact no host today, but a later change that adds a remote request would make it from the developer's machine on every push. Fix: add `--offline` to that line. If Playwright is missing, `check.mjs` exits 2 and the push is blocked, which fails closed.

**I3 (Info). Light mode keeps two `localStorage` keys per deck address** (`template.html:987-992`: `kp-open:<pathname>` and `kp-closed:<pathname>`, values are timestamps).
- Other pages on the same origin (for example another repository under the same `user.github.io`) can read which decks this browser opened and when, and can set `kp-closed:` to force light mode.
- No deck content, notes or identifiers are stored, and nothing is sent anywhere.
- Skipped on `file:` and inside frames; every access is in `try`.
- No fix needed. If wanted, hash the pathname in the key.

**I4 (Info). Icon entries that are not relative paths are skipped silently** (`build-site.mjs:201`, `isLocal`). `/etc/passwd`, an absolute path to a PNG and `file://...` publish nothing and exit 0. Safe, but the author gets a manifest with a dead icon and no message. Percent-encoded names (`my%20icon.png`) are refused with "keep it in the deck's folder", which is safe but misleading. `screenshots`, `shortcuts[].icons` and `start_url` are never followed.

**I5 (Info). Tag `v3.3.0` does not exist yet.** `references/no-scripts.md` pins the template download to that tag with SHA-256 `537199466b35…2572b`, which matches the template at `0054f58`. Per SECURITY.md rule 5, push the tag with the release.

**I6 (Info). The working tree has one uncommitted change**, `keynote-pro/tools/gen-images.sh` (the CLI path now points at `$HOME/.local/bin/draw-things-cli`). It is not part of `0054f58` and was not reviewed.

## Break attempts on the manifest path (all run)

Deck in `deck/`, private files in `priv/` beside it. "Refused" means exit 1 and nothing written.

| Attempt | Flags | Result |
|---|---|---|
| Icon `../priv/secret.png` | none | Refused: outside the deck's folder |
| Same | `--allow-outside` | Refused: keep it in the deck's folder |
| Icon `%2e%2e/priv/secret.png`, `..%2fpriv%2fsecret.png` | `--allow-outside` | Refused |
| Icon `/etc/passwd`, absolute path to a PNG, `file://` URL | `--allow-outside` | Skipped, not published (I4) |
| Icon is a symlink to a PNG outside | none, then `--allow-outside` | Refused both times |
| Icon is a symlink `.png` to a `.txt` outside | `--allow-outside --allow-data` | Refused |
| Icon is a symlink `.png` to `data.json` inside | none, then `--allow-data` | Refused both times |
| Icon is a symlink to another PNG inside, or to a hidden folder | none | Refused |
| Icon is a symlink `pw.png` to `/etc/passwd` | both flags | Refused: not a web file type |
| Icon `.hid/h.png` | none | Refused: hidden |
| Icon through a symlinked folder `dirlink/i.png` | none | Refused |
| Icon `data.json`, `data.json?x=.png`, `data.json#.png` | `--allow-data` | Refused |
| Icon `data.json%3f.png`, `data.json%00.png`, backslash traversal | flags | Refused: missing file |
| Odd types: `icons` holding `null`, a number, a string, `src` as number, array or object; `icons` as an object; manifest `null`; manifest an array; `__proto__` carrying icons | flags | Nothing extra published, no crash |
| Not JSON; JSON with a byte-order mark | none | Refused: not valid JSON |
| `screenshots`, `shortcuts[].icons`, `start_url` naming private files | both flags | Not followed, not published |
| Manifest in a subfolder, in a hidden folder, outside the folder, or a symlink to one outside | with and without `--allow-outside` | Refused |
| Manifest is a symlink to `data.json` | none | Refused: data file |
| Same | `--allow-data` | Published as `data.json` only, the same as linking it directly |
| `UP.WEBMANIFEST` with an outside icon | `--allow-outside` | Refused |
| Manifest named only inside a note | `--strip-notes` | Not published |
| Manifest inside the narration folder | with and without `--allow-outside` | Refused |
| Linked page in `sub/` with its own manifest; icon `i.png` or `../icon.png` (inside the root) | none | Published at the right paths |
| Same, icon `../../priv/secret.png` | `--allow-outside` | Refused |
| Deck in `sub/` naming `../app.webmanifest` | `--allow-outside` | Refused |
| Manifest holding the note text | `--strip-notes` | **Published (L1)** |
| Data file named `.webmanifest` | none | **Published (L2)** |

Why it holds: every icon goes through the same `target()` as any other file (real path behind symlinks, hidden, type, data, inside the root), and then `:204` requires that the destination equals the literal path written in the manifest. So `--allow-outside` and any symlink that changes the name or folder are refused for icons even when the flags would allow them elsewhere.

## Verified as fine

- **Engine, `template.html`.**
  - `?light=` is only compared with `'0'`; `deck.style.zoom` and the transform are set from numbers. No new `innerHTML`, `eval`, message handler, network call or host.
  - `closedBefore` (`:987-992`) stores timestamps only, is off on `file:` and in frames, and survives a blocked storage.
  - The ink canvas cap (`:1552`) and `kp.light` (`:1792`) are read-only values.
  - The CSS line (`:749`) only turns blur off.
  - The presenter-window code of 3.2.1 is untouched.
- **Sample decks.** All 50 changed `.html` files (the two template copies, 14 examples, 34 library decks, `tour.html`) have exactly the template's changed lines (same hash of added and removed lines) and nothing else. All 50 carry the template's engine block byte for byte. The 19 decks under `evals/model-comparison` keep their recorded engine, as documented; none changed.
- **Plugin copies.** `assets/template.html` and `scripts/check.mjs` in the plugin are byte-identical to `keynote-pro/`.
- **`check.mjs`.** `heldMB()` runs in the page, reads canvas and image sizes, and returns two numbers. No new file or network access; the page is not given anything new.
- **`pre-push`.** The new step runs inside the temporary worktree of the pushed commit, after the gate, and sets `status=1` on failure. The worktree is still removed afterwards. No input from the remote reaches a command line.
- **Docs.** `sharing.md`, both `SKILL.md` files, README and manual hold no instruction to fetch or run remote code. The only new URL is the pinned `raw.githubusercontent.com/…/v3.3.0/…/template.html` with its checksum. Rule 8 of `sharing.md` (camera and recording buttons only on `file:` or `localhost`) is in the right direction.
- **Secrets and personal data.** None in the added lines: no keys, tokens, home paths or e-mail addresses; the commit author is the no-reply address. The commit message carries a Claude session link, as earlier releases do.
- **Third-party code and hosts.** None added. three.js pins, the SRI rule and the font licences still pass the gate.
- **Versions.** `marketplace.json` and `plugin.json` both say 3.3.0.

## After the review (main session)

L1, L2, I1 and I2 are fixed: a manifest may hold only manifest members, at most 16 KB, and no speaker note; the gate has fixtures for these and for the icon cases; the pre-push phone check runs with `--offline`. These fixes only refuse more.
