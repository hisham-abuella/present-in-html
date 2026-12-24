#!/bin/bash
# Builds the runtime files of the plugin's skills from keynote-pro/ (the engine's source, where you edit and build), in the
# standard skill layout: SKILL.md + scripts/ (code that runs) + assets/ (files used in output) + references/ (docs read when
# needed). Build tools, sources, the gallery and sample decks stay out of the plugin. Run after changing keynote-pro/.
#   scripts/build-plugin.sh           sync the plugin
#   scripts/build-plugin.sh --check   exit 1 if the plugin is out of date (for CI or a pre-commit hook)
#
#   present-in-html/scripts/      check.mjs, add-look.mjs, assemble.mjs, upgrade.mjs, present.mjs, looks.mjs, add-3d.mjs + kp3d.js, add-figures.mjs + kpfig.js + kpplot.js
#   present-in-html/assets/       template.html, library/ (theme and font CSS + looks.json, embeddable fonts in fonts/files), examples/beyond-slides.html,
#                                 images/ (the video the model deck plays)
#   present-in-html/references/   manual.md (the engine README without its developer sections), looks.md (generated)
#   edit-deck/assets/             editor.html
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/keynote-pro"
SKILLS="$ROOT/plugins/present-in-html/skills"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
P="$STAGE/present-in-html"; E="$STAGE/edit-deck"
mkdir -p "$P/scripts" "$P/assets/library/themes" "$P/assets/library/fonts" "$P/assets/examples" "$P/assets/images" "$P/references" "$E/assets"

cd "$SRC"
cp -p check.mjs tools/add-look.mjs tools/assemble.mjs tools/upgrade.mjs tools/present.mjs tools/looks.mjs tools/pptx.mjs tools/add-3d.mjs tools/kp3d.js tools/add-figures.mjs tools/kpfig.js tools/kpplot.js "$P/scripts/"
mkdir -p "$P/assets/vendor/three" && cp -p vendor/three/three.core.js vendor/three/three.module.js vendor/three/LICENSE "$P/assets/vendor/three/"   # pinned, reviewed three.js r188 for add-3d.mjs
cp -p template.html "$P/assets/"
cp -p library/looks.json "$P/assets/library/"
cp -p library/themes/*.css "$P/assets/library/themes/"
cp -p library/fonts/*.css library/fonts/embed.json "$P/assets/library/fonts/"
mkdir -p "$P/assets/library/fonts/files" && cp -p library/fonts/files/* "$P/assets/library/fonts/files/"   # embeddable OFL fonts + licences
# One model deck: live demos on slides (the template already shows every layout once). Its media move to assets/images/.
for a in $(grep -oE '\.\./assets/[A-Za-z0-9._-]+' examples/beyond-slides.html | sort -u); do cp -p "${a#../}" "$P/assets/images/"; done
sed 's#\.\./assets/#../images/#g' examples/beyond-slides.html > "$P/assets/examples/beyond-slides.html"
cp -p editor.html "$E/assets/"
node "$ROOT/scripts/build-skill-refs.mjs" "$P/references"     # manual.md and looks.md


# The no-scripts download link: pinned to this plugin version's tag, with the template's SHA-256 (references/no-scripts.md)
VER=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$ROOT/plugins/present-in-html/.claude-plugin/plugin.json" | head -1)
SUM=$(shasum -a 256 "$P/assets/template.html" | cut -d' ' -f1)
NS="$SKILLS/present-in-html/references/no-scripts.md"
pinned() { VER="$VER" SUM="$SUM" node -e '
const fs = require("fs"), t = fs.readFileSync(process.argv[1], "utf8");
const pin = "   `https://raw.githubusercontent.com/hisham-abuella/present-in-html/v" + process.env.VER + "/plugins/present-in-html/skills/present-in-html/assets/template.html`\n   SHA-256 `" + process.env.SUM + "`\n";
process.stdout.write(t.replace(/(TEMPLATE-PIN:START[^\n]*\n)[\s\S]*?(   <!-- TEMPLATE-PIN:END)/, (_, a, b) => a + pin + b));' "$NS"; }

# Generated parts only; SKILL.md, LICENSE, references/engine.md and each skill's own scripts/ are edited in place.
GEN=(present-in-html/scripts present-in-html/assets present-in-html/references/manual.md present-in-html/references/looks.md present-in-html/references/layouts edit-deck/assets)
if [ "${1:-}" = "--check" ]; then
    bad=0; for g in "${GEN[@]}"; do diff -rq "$STAGE/$g" "$SKILLS/$g" >/dev/null 2>&1 || { echo "out of date: $g"; bad=1; }; done
    pinned | cmp -s - "$NS" || { echo "out of date: references/no-scripts.md template pin"; bad=1; }
    for d in "$ROOT/plugins/present-in-html" "$SKILLS"/*; do cmp -s "$ROOT/LICENSE" "$d/LICENSE" || { echo "out of date: ${d#$ROOT/}/LICENSE"; bad=1; }; done
    [ -e "$SKILLS/present-in-html/keynote-pro" ] && { echo "stale: present-in-html/keynote-pro (old layout)"; bad=1; }
    [ $bad = 0 ] && echo "plugin is up to date" || echo "run scripts/build-plugin.sh"; exit $bad
fi
# MIT requires the notice in every copy: the plugin root and each skill folder (manual installs copy single skills)
cp "$ROOT/LICENSE" "$ROOT/plugins/present-in-html/LICENSE"
for d in "$SKILLS"/*/; do cp "$ROOT/LICENSE" "$d/LICENSE"; done
rm -rf "$SKILLS/present-in-html/keynote-pro"                   # the old layout, before the standard one
for g in "${GEN[@]}"; do rm -rf "$SKILLS/$g"; mkdir -p "$(dirname "$SKILLS/$g")"; cp -R "$STAGE/$g" "$SKILLS/$g"; done
pinned > "$STAGE/ns.md" && cat "$STAGE/ns.md" > "$NS"
echo "built: present-in-html $(du -sh "$SKILLS/present-in-html" | cut -f1), edit-deck $(du -sh "$SKILLS/edit-deck" | cut -f1)"
