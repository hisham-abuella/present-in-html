# Fable review: 3.2.1 (presenter window: random name, reconnect by hello)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Scope: the working tree on top of `5e4a3c5` (3.2.0),
`gen-images.sh` left out: `keynote-pro/template.html` (`pvName`/`PVNAME` at `:1366`, the presenter's `kp-hello` at
`:1495`, `openPresenter()` at `:1497-1501`, the message handler at `:1523-1527`, the live-page sandbox at `:1758`), the
gate rule (`scripts/check-security.mjs:141-142`), version files, pin and rebuilt decks. Nothing was written, staged,
committed or pushed; no network, no browser. `node scripts/check-security.mjs`: exit 0. Scenarios are **by reading the
code and the browser rules**, not by a run; those that rest on browser behaviour I could not exercise say "plausible".

History: a first design for 3.2.1 (name kept in `sessionStorage`, document check on every use) was reviewed earlier
today and passed, but it was replaced before release because a deck reloaded from `file://` gets a new origin and could
no longer reach its open presenter window. This report covers the design that replaced it and supersedes that review.

## Verdict

**PASS** (0 Critical, 0 High, 0 Medium). 1 Low, 3 Info. The reported hole (a live page takes the presenter's window
name and is sent the notes) is closed over `file://` and over http, and the new reconnect path cannot be met by a live
page or by anything a live page opens. The Low is older than this release and needs a click by the presenter.

## What closes the reported finding

- **Name.** 128 random bits, in memory only. No storage holds it (the gate now fails on any `sessionStorage` in the
  template), it is in no message, and a failed open draws a new one. This also closes N1 (name read from shared
  `file://` storage), N2 (duplicated tab) and N4 (unhelpful retry) of the first design's review.
- **New window.** `openPresenter()` assigns `pw` only after `w.parent === w` and a reachable `w.document`.
- **Live pages.** Sandboxed on every `file://` deck and for every other origin (`:1758`): no top navigation, pop-ups
  stay sandboxed, so a framed page may navigate only itself and its own pop-ups.

## The reconnect path: break attempts

The handler takes a window only while `pw` is unset or closed, and only if the origin test passes,
`e.source.opener === window`, `e.source.parent === e.source`, and the message is `kp-ready`, `kp-hello` or `kp-cmd`
from `kp-pv`.

| Attempt | Result |
|---|---|
| A live page posts `kp-hello` itself | Refused: a frame is not its own parent, and its opener is null. |
| A live page opens a pop-up that posts `kp-hello` | Refused: the pop-up's opener is the frame, not the deck. Over http the origin differs as well. |
| A page fakes `window.opener` or `window.parent` | Not possible across origins: the deck reads the real values, not properties the page sets. |
| A live page calls `top.open()` to get a window whose opener is the deck | Not possible: `open` is not callable across origins. |
| A live page navigates the real presenter window, then waits for `kp-state` | It has neither the name nor a reference, and the sandbox forbids navigating a window it did not open. |
| A page on the deck's own http origin (launcher with `--pages`) | Can do all of it, and can already read the notes directly: no boundary crossed. |
| Messages while a presenter is connected | Only `pw` is heard (`:1526`). |
| Other senders of notes | Only `sendState()`. `kp-hello`, `kp-ready` and `kp-cmd` carry no slide content. |

## Findings

**N1 (Low, older than this release, plausible). A link in the speaker notes can move the presenter window to a web
page that then receives the notes, for a deck opened from `file://`** (`template.html:1468` notes written with
`innerHTML`; `:1453-1456` `sendState()` posts with target `'*'` on `file://`). The slide previews in the presenter
ignore clicks, but the notes do not. If a note holds a link and the presenter clicks it, the presenter window itself
goes to that site; `pw` still points at the window, it is not closed, and every later slide change posts slide HTML and
notes to whatever page is there. A page must listen for messages to collect them, so it has to be a page made for this
or one that records all messages. Over http the target origin stops it. Smallest fix: write `<base target="_blank">`
into the presenter's `<head>` (links then open in a new tab without an opener), so the presenter window never leaves
the deck's own document.

**N2 (Info, plausible).** On `file://` the origin test accepts `"null"`. A page the deck itself opened with an opener
(an author's own `window.open(...)` on a slide, or a link with `rel="opener"`) that is served with a sandbox policy
posts with origin `"null"`, has the deck as opener and is its own parent, so while no presenter is open it would be
taken as the presenter. Ordinary `target="_blank"` links carry no opener, and the engine opens no other window, so it
needs code the author wrote. A note in the manual ("do not open other sites with `window.open` from a slide") is
enough.

**N3 (Info, older).** On `file://` the presenter window trusts whatever its opener window now shows: if the deck's own
tab is navigated to a web page, that page can send `kp-state` and have its HTML written into the presenter. It gains a
script in a local-file page that cannot read other files. Over http the origin test stops it.

**N4 (Info).** The gate rule is still a source-text match. It now covers the random name, the absence of
`sessionStorage` and both parent checks, which is what can be checked without a browser.

## Pin, version, copies

- `keynote-pro/template.html` and the plugin's `assets/template.html`: SHA-256
  `a3ca1f1b9e2e1c19c6fcaa43c141de522f46a88133edb0ef0d7d7e6ce05c02e3`; `references/no-scripts.md` states the same value
  under tag `v3.2.1`: **the pin matches**. `plugin.json` and `marketplace.json` both say 3.2.1. The tag `v3.2.1` must
  be created after the push.
- The engine script is byte-identical to the template in all 48 decks that have one (every deck in `library/` and
  `examples/`, now including `boards.html` and `plots.html`, `tour.html`, the plugin's `beyond-slides.html`);
  `library/index.html` has no engine. `check.mjs` and `present.mjs` are identical to their plugin copies.

**Verdict: PASS** — Critical 0, High 0, Medium 0, Low 1 (N1), Info 3 (N2 to N4). Not blocking; N1 is one line in the
presenter's head and worth taking with the next engine rebuild.
