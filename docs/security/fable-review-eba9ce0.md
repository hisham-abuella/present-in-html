# Fable fourth review: commits 90848b6..eba9ce0

Date: 2026-12-23. Reviewer: Fable security agent, read-only. Repository `keynote_html_claude_skill`, branch `main`.
Scope: `git diff f8718df..eba9ce0` (90848b6, f2bcf71, 9a4e946, ae73bad, eba9ce0): the fixes the automated commit
review asked for after `v3.1.0`. Line numbers are at `eba9ce0`.

## Verdict

**PASS** (0 Critical, 0 High). Medium 2, Low 7, Info 6. Both Medium findings need malformed markup; no input that was
refused at `f8718df` is accepted now.

## How this was checked

The reviewer read the full diff and the committed files, ran a scratch copy of `build-site.mjs` on crafted pages, and
checked the browser side of each parser differential in local Chromium (the Playwright already installed, JavaScript
off, network blocked). A scratch git repo was used to test the hook's environment. Nothing in the repo was written,
committed or pushed. Scratch files: `<scratch>/fable-311` (`run.mjs`, `run2.mjs`, `dom.mjs`, `dom2.mjs`).

## Medium

**M1. Quote handling differs from browsers** (`build-site.mjs:65` tokenizer, `:136` `notesLeft`). Both treat any `"`
or `'` inside a tag as opening a quoted run; browsers open a quoted value only directly after `=`. Confirmed: a stray
doubled quote in an earlier tag (`<span class="hl"">`) plus a `>` inside a later attribute (`data-cue="a>b"`) lets a
whole `aside.notes` be published intact, and `a=b"c d='e"f` inside a note tag (or a tag inside the note) leaves the
note's tail published. All 1,304 note tags in the repo's decks are bare, so likelihood is low. Fix: scan tags with the
HTML attribute rules, or with `--strip-notes` refuse any tag that does not match a strict attribute grammar, in both
layers, with these cases as gate fixtures.

**M2. Tag names are cut at the first character outside `[\w:-]`** (`build-site.mjs:62`). Browsers end a name only at
whitespace, `/` or `>`: `<x.y class="notes">N1</x>N2</x.y>` publishes `N2`. Fix: read the name as `[^\s/>]*`, or
refuse note tags whose names have other characters.

## Low

- **L1** SVG tracking can fall out of step (`<svg a=b/>` counted as self-closed; a stray `</svg>` inside
  `foreignObject`), after which `<input class="notes">TEXT</input>` keeps TEXT. Very contrived.
- **L2** The escape decoder in `notesLeft` is best effort: `\u{0000003c}`, legacy octal `\74`, identity escapes,
  line continuations and string concatenation pass. Docs should say best effort, or refuse a non-engine script that
  holds `notes` after removing backslashes and joiners.
- **L3** A comment starting `SLIDES:START`/`KP3D:START` is kept with any extra text; the KP3D block and the first
  engine script are exempt from `notesLeft` without a hash check.
- **L4** The M1 parity flip can also silently remove slide content (reasoned, not run). Covered by the M1 fix.
- **L5** `SECRET_FILE` lacks `*.token`, `.session_secret`, `*.pfx`, `*.jks`, `id_dsa`, `.pypirc`; `.gitignore` lists
  none of them; images, `*vendor/three/*` anywhere and the gate file are skipped by range/history scans; UTF-16 text
  is not scanned. Not a regression.
- **L6** The range scan looks only for secrets; a home-folder path added and later removed still reaches the remote.
- **L7** (PLAUSIBLE) `--offline` bypasses the dead proxy for `localhost`/`127.0.0.1`, so a worker could reach local
  services. Decks load from `file://`, so the bypass can go.

## Info

- **I1** `--range` accepts arguments starting with `-`; only the hook (hex SHAs) or the owner supplies them.
- **I2** Add `--no-textconv` next to `--no-ext-diff`.
- **I3** The hook runs the working tree's gate, not the pushed commit's; annotated tag messages are not scanned.
- **I4** A numeric reference above U+10FFFF throws `RangeError` (fails closed, unclear message).
- **I5** `SVG_EL` and `tok.foreign` are unused.
- **I6** WebRTC/UDP still not blocked by `--offline` (documented, unchanged).

## Checked and found sound

Hook injection and paths (ref names only echoed, SHAs quoted, remote name restricted, URL remotes and remotes without
tracking refs get a full-history scan, unknown SHAs fail the push, `GIT_DIR` not exported, installed hook identical);
the range scan (`-m --full-history --text`, `-z --no-renames --diff-filter=AC`, buffer overflow fails closed); note
nesting (noscript, tables and foster parenting, scope barriers, formatting reconstruction, select/option, optional end
tags, bogus comments: refused or cut too widely, none leaks); entity tricks on `class`; no regressions; the offline
proxy on every launch path, and the plugin copy of `check.mjs` byte-identical to the source.
