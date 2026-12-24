# Fable review: 3.3.1 candidate (publish-deck writes a clean web manifest)

Date: 2026-12-24. Reviewer: Fable security agent, read-only. Scope: `0054f58..ebac20c`, two commits: `9bbfb00` ("Fable review of 3.3.0: PASS; its two Low findings fixed") and `ebac20c` ("Release 3.3.1: publish-deck writes a clean web manifest instead of copying it"); 9 files, +140/-6. Nothing in the repo was written, staged, committed or pushed. Scratch files only in `a scratch folder`.

## Method

- Read the full diff of `publish-deck/scripts/build-site.mjs`, `scripts/check-security.mjs`, `scripts/hooks/pre-push`, `references/sharing.md`, `docs/SECURITY.md` and the version files.
- Ran `build-site.mjs` from `ebac20c` against 68 crafted cases: the 3.3.0 icon attempts again (24), odd manifest shapes (20), `--strip-notes` cases aimed at getting note words into the written manifest (9), two pages sharing one manifest, four symlink cases, and seven oversized values for regular-expression timing, plus an icon-count case.
- Ran `node scripts/check-security.mjs` (exit 0, 633 text files), `--self-test` ("self-test ok"), `--range 0054f58..HEAD` (ok) and `bash scripts/build-plugin.sh --check` (exit 0).
- Not run: no browser; the pre-push hook was read, not executed.

## Verdict

**PASS** (0 Critical, 0 High, 0 Medium). 1 Low, 5 Info.

L1 and L2 of the 3.3.0 review are closed, and the three points of the automated review (truncated note texts, nested values, duplicate keys) no longer apply: the file is parsed, every member is checked, and a new file is written. The one Low needs the author to encode words into a URL or language field on purpose.

## What closes the earlier findings

- **Nothing is copied.** `cleanManifest()` (`build-site.mjs:41-52`) builds a new object from own members only, and `:260` writes `JSON.stringify` of it instead of copying the file. A repeated key, a comment-like trick or odd bytes in the source cannot reach the output.
- **Unknown members are refused, not dropped.** `description`, `screenshots`, `shortcuts`, `categories`, `customers`, `__proto__`, `constructor`, `toString` and any unknown icon member all exit 1 with nothing written.
- **Every value must be a string in a narrow form.** A nested object, an array, a number or a multi-line name is refused.
- **With `--strip-notes`, `name` and `short_name` are replaced** by the page's own title (`:51`), which the published page already shows. A page without a title gets neither.
- **Icons** still go through `target()` and the same-path test of 3.3.0, now after the clean step.

## Findings

**N1 (Low, reproduced; deliberate authoring only). With `--strip-notes`, words can still ride in the members that are not names** (`build-site.mjs:38-40`).
- `start_url`, `scope`, `id` and each icon `src` take up to 200 characters of `[\w./?#=&%~-]`. `{"start_url":"index.html?n=SECRETNOTE%20alpha%20beta"}` is published as written.
- `lang` has no length limit: `en-SECRETNO-alpha-beta-customer-list-acme-price-9000` is published as written.
- `orientation` (20 letters), a colour name (20 letters) and icon `type` (20 characters) each take a word or two.
- Nobody writes notes this way by accident, so this is a covert-channel residue, not a leak path. Listed because the stated promise is "only words the page's own title already shows".
- Fix: cap `lang` (for example at most three subtags); make `orientation` a list of the eight real values; make colours hex only or a short list; for `start_url`, `scope` and `id` refuse `?`, `#` and `%`, or with `--strip-notes` require the path to name a published file or `./`.

**N2 (Info). The gate fixtures do not cover N1 or shared and symlinked manifests.** The new block in `scripts/check-security.mjs` covers a good manifest, duplicate keys, note words in names, 12 bad shapes and 5 bad icons, all with `--strip-notes --allow-outside --allow-data`. Missing: a note word in `start_url` or `lang` (once N1 is fixed), `__proto__` as a key, and a manifest in a subfolder.

**N3 (Info). Two pages sharing one manifest: the last page's title wins.** With `d.html` ("Page D") and `e.html` ("Page E") naming `app.webmanifest`, the written file says "Page E". Both titles are public, so nothing leaks; the name is only arbitrary.

**N4 (Info). The title is written with its HTML entities.** `<title>T &amp; "q"</title>` gives `"name": "T &amp; \"q\""`. The JSON is valid and safe; the home-screen label shows `&amp;`. Decode the title with the existing `decode()` before use.

**N5 (Info). A manifest that is a symlink to another manifest in the same folder is published under the real file's name**, while the page keeps the link's name, so the published link is dead. Safe; the same holds for any symlinked file since before this release.

**N6 (Info). Records to finish.** `docs/SECURITY.md` has the 3.3.0 row but no row yet for the automated review and `ebac20c`. Tag `v3.3.1` does not exist yet (`v3.3.0` does); `no-scripts.md` now points at it. I4 of 3.3.0 (an absolute icon path is skipped with no message) is unchanged and still open; a `file://` icon is now refused.

## Break attempts (all run)

| Attempt | Flags | Result |
|---|---|---|
| The 3.3.0 icon cases: traversal, encoded traversal, symlinks out, to data, to hidden, to `/etc/passwd`, hidden folder, symlinked folder, non-picture, query, fragment, encoded `?` and NUL, encoded space | both allow flags | Refused, as before |
| Icon `/etc/passwd`, absolute path to a PNG | both | Skipped, not published (I4) |
| Icon `file://…` | both | Refused (was skipped in 3.3.0) |
| Icon in `sub/`, `sub/../icon.png` | both | Published at the right path |
| `icons` holding `null`, a string, `src` as a number; `icons` as an object; manifest `null`, `[]`, not JSON | none | Refused |
| `__proto__`, `constructor`, `toString` as keys, top level and in an icon | none | Refused |
| `description`, `screenshots`, `shortcuts`, `customers`, nested `name`, name with a line break, object inside `display_override` | none | Refused |
| Duplicate `name` key, second one the note text | `--strip-notes` | Written file has the page title only |
| `name` and `short_name` holding the note text | `--strip-notes` | Replaced by the page title |
| Duplicate `src` in one icon | `--strip-notes` | One `src` written |
| Note words in `start_url`, `scope`, `id`, `lang`, `orientation`, colour, icon `type`, icon file name | `--strip-notes` | **Published (N1)**; the icon file name is the name of a public file either way |
| Title from `data-title`; no title at all | `--strip-notes` | `DT`; `{}` |
| Two pages, one manifest | `--strip-notes` | Last title wins, no note text anywhere in the output (N3) |
| Manifest is a symlink to one with `description` | none | Refused |
| Manifest is a symlink to one outside | `--allow-outside` | Refused: keep it next to the deck |
| `zz.webmanifest` is a symlink to `app.json` | none | Refused: data file |
| 21 icons | none | Refused |

## Slow regular expressions

None found. Each pattern is either length-bounded or has a required separator between repeats (`sizes`, `purpose`, `lang`), so there is no ambiguous repetition. Measured with values built to fail at the last character: `lang` and `sizes` and `purpose` with 300,000 repeats, and `name`, `start_url`, `theme_color`, `orientation` at 2,000,000 characters all refuse in about 50 ms, which is Node's start-up time.

## Verified as fine

- **Hook.** `scripts/hooks/pre-push:27` now passes `--offline` to the phone check; nothing else changed.
- **Engine and checker.** `template.html` and `check.mjs` (both copies) are unchanged since `0054f58`.
- **Template pin.** `no-scripts.md` names tag `v3.3.1` and SHA-256 `537199466b35…2572b`, which matches `assets/template.html` at `ebac20c`.
- **Versions.** `marketplace.json` and `plugin.json` both say 3.3.1.
- **Plugin copies.** `build-plugin.sh --check` passes.
- **Docs.** `sharing.md` now says the manifest is rewritten, which members are taken, and that `--strip-notes` takes the names from the title. This matches the code.
- **Secrets, personal data, hosts, third-party code.** None added in the two commits.
- **Working tree.** The uncommitted change to `keynote-pro/tools/gen-images.sh` is still there and is not part of either commit.

## After the review (main session)

N1 narrowed: `lang`, `orientation`, colours and icon types take only real values, and addresses take no `?`, `#` or `%`. A word used as a file or folder name in an address is still possible. N2: gate cases added for these and for `__proto__`. N4: the title is decoded. These changes were made after the review; apart from N4 they only refuse more.
