---
name: publish-deck
description: Use this whenever the user wants to publish, host, deploy, share online, send a link to, or put on GitHub Pages their slides or presentation, even if they only say 'make it shareable' or 'get me a URL'. Publishes an HTML slide deck (present-in-html) with its images, video and narration to GitHub Pages so it has a public link to share, or updates or takes down a deck already published there.
license: MIT (see LICENSE)
compatibility: Node.js 18+, git, and the GitHub CLI (gh) logged in to the user's GitHub account (scripts/check-gh.sh checks; references/install-gh.md installs it on macOS, Windows or Linux). Scripts are bash (Git Bash or WSL on Windows).
metadata:
  author: Hisham Abuella
  tags: presentation, slides, github-pages, publish
---

# Publish a deck to GitHub Pages

A present-in-html deck is a static HTML file plus the local files it points to, so GitHub Pages serves it as is, at
`https://<user>.github.io/<repo>/`, and every slide keeps its own link (`.../#pricing`).

**Part of the deck workflow** (plan, build, review, publish; the `deck-workflow` skill runs it end to end). This is the
last step. A user can start here with any deck; if it has not been reviewed, offer review-deck first (a published mistake
is public), but publish if they say so.

## 0. Check the user can publish

Run this first, before asking the user anything, so they don't approve a publish their machine can't do:

```bash
bash <skill base dir>/scripts/check-gh.sh     # git, gh, logged in to github.com, allowed to create repositories
```

It changes nothing and prints, for each missing piece, the fix for this operating system. If it fails, stop and give the
user the command it names: installing `gh` and logging in are theirs to run (in Claude Code: `! gh auth login`).
`references/install-gh.md` has every install method for macOS, Windows and Linux, and logging in without a browser.
Run the check again after they fix it.

## 1. Say what becomes public, and get a yes

Publishing is hard to undo: pages may be cached or indexed within minutes, and the repository keeps every version in
its history. So before creating a repo or pushing, build the site folder (step 2) and tell the user:
- On a free GitHub plan, Pages needs a **public** repository: anyone can read the deck's source.
- **Speaker notes are inside the HTML**, readable with View Source. If they hold anything private, publish with
  `--strip-notes` (only the published copy loses them; the user's deck is untouched).
- **The exact files that become public**: build-site.mjs prints every one with its size; show that list. Data files
  (`.json`, `.txt`, `.csv`, `.pdf`) are refused unless the user agrees and you pass `--allow-data`.
- The commit is made with their GitHub no-reply address, so their email does not appear in the public history.

Confirm the repository name too (default: the deck's name, lowercase with hyphens, e.g. `q3-board-review`).

## 2. Build the site folder

A shared link is mostly opened on a phone, where a heavy deck is closed by the browser. First run
`node <present-in-html skill dir>/scripts/check.mjs deck.html --phone`: it fails when a slide holds over 50 MB. The fixes (canvases only on
screen, one or two slides loaded at a time, no 3D on phones, picture sizes) and the preview card are in `references/sharing.md`.

```bash
node <skill base dir>/scripts/build-site.mjs deck.html --out <scratch>/site [--strip-notes] [--allow-data]
node <skill base dir>/scripts/build-site.mjs a.html b.html --out <scratch>/site     # several decks + an index page
```

The script copies the deck (as `index.html` when there is one), every local file it references, the narration folder, and
adds `.nojekyll`. A linked or embedded page (another deck in an iframe) is treated like the deck: its files are copied and
`--strip-notes` strips it too. With `--strip-notes` it removes every element whose class is `notes`, and the translated notes of a second language (`kp-i18n`), before collecting files,
and refuses to write anything if notes remain. Because everything copied becomes public, it only takes web file types from inside the deck's folder, never
hidden files, and follows symlinks to check where they really point. It stops and lists anything missing or refused instead
of publishing. For a file outside the deck's folder (an image in `../assets/`), the better fix is to copy it next to the deck;
pass `--allow-outside` only after checking with the user that every listed file is meant to be public (it is copied into
`_ext/`). Never use it to get past a refusal you have not read. Build in a scratch location, not the user's project, and
leave working files (`parts/`, `shots/`, `kp-editor.html`) out. The clips of a second language (`"audio"` in `kp-i18n`) are not copied: the published
deck then plays the first language's voice.

## 3. Push and turn on Pages

New repository (the default; it keeps the deck separate from the user's code):

Text from the deck (its title) never goes into a command inside double quotes: a title can hold `$(...)` or backticks.
The commit message is fixed; the description is the title reduced to letters, digits, spaces and `.,-`, in single quotes.

```bash
cd <scratch>/site
OWNER=$(gh api user --jq .login); ID=$(gh api user --jq .id)
git init -q -b main && git add -A
git -c user.name="$OWNER" -c user.email="$ID+$OWNER@users.noreply.github.com" commit -qm 'Publish slides'
gh repo create <repo> --public --source . --push --description '<title, letters digits spaces .,- only> (slides)'
gh api -X POST "repos/$OWNER/<repo>/pages" -f 'source[branch]=main' -f 'source[path]=/' \
  || gh api -X PUT "repos/$OWNER/<repo>/pages" -f 'source[branch]=main' -f 'source[path]=/'
```

Into an existing repository instead: push the site folder to a `gh-pages` branch (`git push <remote-url> HEAD:gh-pages` from the
site folder) so their `main` stays untouched, and enable Pages with `source[branch]=gh-pages`.

## 4. Wait for the build and check it

```bash
until s=$(gh api "repos/$OWNER/<repo>/pages/builds/latest" --jq .status 2>/dev/null); [ "$s" = built ] || [ "$s" = errored ]; do sleep 10; done; echo "$s"
URL=$(gh api "repos/$OWNER/<repo>/pages" --jq .html_url); curl -sI "$URL" | head -1
```

Expect `built` and `200` (a new site can take another minute to answer). On `errored`, read
`gh api repos/$OWNER/<repo>/pages/builds/latest --jq .error.message`. Open the URL and confirm the title slide and an image load.

## 5. Deliver

The URL; a direct link to one or two key slides (`$URL#<data-id>`); that **P** presenter view and the other keys work online;
that the source is public, and whether notes were stripped.

**Update later**: rebuild the site folder from the current deck (show the file list again), clone the repo, replace its
whole tree with the new folder (`git rm -r -q .` in the clone, then copy the site folder in, so files removed from the deck
leave the site too), commit with the no-reply identity as in step 3, and push; Pages rebuilds by itself (repeat step 4).
If the update is to remove something private (notes, a name, a file), tell the user that the earlier version is still in
the repository's public history; the ways out are making the repository private or deleting it and publishing again, and
either is their decision.

**Take it down**: `gh api -X DELETE repos/$OWNER/<repo>/pages` turns Pages off, but **the repository is still public**, with
the deck's source and history. Say so, and offer the two real options: make it private
(`gh repo edit $OWNER/<repo> --visibility private --accept-visibility-change-consequences`) or delete it
(`gh repo delete $OWNER/<repo>`, which needs the `delete_repo` scope). Do either only when the user chooses it. Copies
already cached or indexed elsewhere are outside your reach; say that too.
