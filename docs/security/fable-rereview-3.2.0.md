# Fable re-review: fixes for the 3.2.0 findings (working tree, nothing committed)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Scope: the working tree on top of `cb20c74`, compared with
my 3.2.0 review (`gen-images.sh` left out). Nothing was written, staged, committed or pushed; no network, no server or
browser started by me. `node scripts/check-security.mjs`: exit 0 ("ok (625 text files, three.js pins, skill rules,
engine, publish and editor tests)"); it now runs the new `kp-i18n` and `present.mjs` fixtures itself. Everything else
below is verified by reading the code and walking cases by hand, not by running them.

## Verdict

**PASS** (0 Critical, 0 High, 0 Medium). New: 1 Low, 4 Info. H1, M1, M2 and L1 to L4 are fixed; I3 to I6 stay open as
agreed; I7 (create tag `v3.2.0` after the push) still applies.

## Status of each finding

| Id | Status | Evidence |
|---|---|---|
| H1 translated notes survive `--strip-notes` | **Fixed** | `build-site.mjs:129-147` `stripI18n`, called at `:175` for every page including linked ones. `notes` is deleted, the block re-serialised with `<` as `\u003c`, translated note texts go into the `notesLeft` list. Break attempts, all ending in a refusal or a clean strip: `</script x>` or `</script/>` as the end tag (body runs on, JSON fails), a block before and one after the engine (count 2), `<div id="kp-i18n">` or `<template>` (named but not read), upper case, unquoted and single-quoted id, `id="kp&#x2d;i18n"` (decoded first), `"Notes"`, `"__proto__"` and any other key (unknown key), duplicate `"notes"` keys (last wins, whole key deleted), `notes` as a string or array, an id set from a deck script (`el.id = "kp-i18n"`: count mismatch). Residue: N2, and anything an author puts under `text` is published as written (cannot be told from a translation). |
| M1 checker blind to live pages, `data-allow`, translations | **Fixed**, small leftover (N1) | `check.mjs:179-182`: each `.kp-site[data-src]` in the DOM (same selector as the engine) is listed with its host and slide, and each `data-allow` with its raw value. `:160-166`: `kp-i18n` is parsed in Node; remote `audio`, remote `src/href/srcset/poster/action/data-src` in a translation, and `<script|iframe|object|embed>` or ` on...=` are warned. A `kp-site` figure inside a translation is never opened by the engine (the list is taken at start-up, `template.html:1749`) and is warned anyway. |
| M2 one shared origin, whole tree served | **Fixed** | `present.mjs:16`: default port is 20000 + hash of the deck's real path mod 10000, so the camera grant is per deck file. `:21`: `.json`/`.pdf` only with `--allow-data`. `:27`: another `.html`/`.htm` only with `--pages`; the test runs on the real path, so a symlink `x.png` to `other.html`, a different letter case and `/` (index) are all refused. `:39` prints the folder. README 12b (`:494-495`) and `engine.md:46` carry "only decks you trust" and tell the agent to hand the command to the user. Residue: N3. |
| L1 no sandbox, referrer, raw `allow` | **Fixed** | `template.html:1751-1753`: tokens filtered to five names; a cross-origin page gets `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` (no top navigation, pop-ups stay sandboxed) and `no-referrer`, both set before `src` and before the frame is attached. A `file:` deck framing an `https:` page is covered (`"null"` differs from the page's origin). |
| L2 live page copied to presenter and overview | **Fixed** | `template.html:1424`: `clone()` removes `.kp-site iframe`. |
| L3 headers, lifetime | **Fixed** | `present.mjs:22`: `X-Frame-Options: SAMEORIGIN`, `Cross-Origin-Resource-Policy: same-origin`, `nosniff`, `no-cache` on 200, 206, 404 and 416. `:28`: exits after 8 hours without a request (below the timer limit; reset on every request). |
| L4 crash on a removed file | **Fixed** | `present.mjs:31`: `statSync` in `try`, 404. |
| I1 no fixtures | **Fixed** | `check-security.mjs:184-209`: strip and five refuse cases for `kp-i18n`, publishing `template.html`, and 12 refused paths plus Host, Range and header checks against a running `present.mjs`. |
| I2 invalid `<html lang>` stops boot | **Fixed** | `template.html:1711`, used at `:1717`. |
| I3, I4, I5, I6 | Open, as agreed | I3 is now stated in `publish-deck/SKILL.md`. |
| I7 tag | Open | `v3.2.0` must exist on GitHub after the push (latest tag is `v3.1.1`). |
| Engine comment read as a missing file | **Fixed** | Section 16 comment no longer holds `<img src=...>` (`template.html:1746`); the gate publishes the template. |

## New findings

**N1 (Low). The translation scan in `check.mjs` misses a few ways to load or run something** (`check.mjs:163-166`).
Not warned: a CSS address (`style="background:url(https://host/p.png)"`, or a `<style>` block), `<meta http-equiv=refresh>`,
`<link>` and `<base>`, a `javascript:` link, and a handler written with a slash instead of a space
(`<img/src=x/onerror=...>`, which browsers accept; the test needs white space before `on`). These act only once the
second language is switched on, and a `--lang` run still lists any host really contacted, but the plain run stays
silent. Fix: add `url\(\s*["']?` + host to the address pattern, widen the code test to
`<(?:script|iframe|object|embed|style|meta|link|base)\b|[\s\/"']on[a-z]+\s*=|javascript:`.

**N2 (Info).** `stripI18n` counts `id="kp-i18n"` in the decoded page text (`build-site.mjs:135`), so a deck that shows
the block as sample code in a `<pre>` (written with `&lt;`) is refused with "written in a way this tool cannot read".
It fails closed; a deck documenting the feature cannot be published with `--strip-notes` until the sample is reworded.

**N3 (Info).** `present.mjs` still serves `.svg`, `.js`, `.mjs` and `.css` from the whole tree without a flag. An SVG
opened as a page runs its scripts on the deck's origin, and a deck script can read the text of any script or style
file it can name. Pictures, sound and fonts are expected; say so in the header comment, or put `.svg` documents and
`.js` outside the deck's own folder level behind `--pages`.

**N4 (Info).** A deck given as a symlink is refused by its own server: `main` is the link's target, `root` is the
link's folder, so the opened address returns 404 (`present.mjs:16-18, 27`). Safe, but confusing; resolve `root` from
`main`.

**N5 (Info).** The gate now starts `present.mjs` on port `30000 + pid % 9000` (`check-security.mjs:200`). If that port
is taken the gate fails with "present.mjs did not start", which blocks a push for a reason that is not a defect. Retry
on the next port.

## Pin, copies, generated decks

- `keynote-pro/template.html` and the plugin's `assets/template.html`: SHA-256
  `c53ea4740f7517348ef4f96a5150fc8c8bd2750d25a7b6bcf5300a250c30da22`. `references/no-scripts.md` states the same value
  under tag `v3.2.0`: **the pin matches**.
- `present.mjs` and `check.mjs` are byte-identical to their plugin copies.
- The engine script is byte-identical to the template in 46 of 49 files checked (all profession decks in `library/`,
  `examples/`, `tour.html`, the plugin's `beyond-slides.html`). The three others are as before: `library/index.html`
  has no engine; `examples/boards.html` and `plots.html` keep their earlier engine.
- `build-site.mjs` changes only by `stripI18n` and its call (20 lines added, 1 changed).

**Verdict: PASS** — Critical 0, High 0, Medium 0, Low 1 (N1), Info 4 new (N2 to N5) plus I3 to I7 still open. Not
blocking; N1 is a two-line change worth taking before or just after the release.
