#!/usr/bin/env node
/* Adds 3D scenes to a deck: inlines three.js r188 (MIT, pinned by hash, security-reviewed) and the kp3d runtime, only into
   decks that ask for it, so the template stays small. Re-running replaces the block; --remove takes it out.
   Usage: node tools/add-3d.mjs deck.html [--remove]
   Then write <figure class="kp-3d" data-scene="bars|globe|exploded|model" ...> on a slide (see README, 3D scenes). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const PIN = {'three.core.js': 'd1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7', 'three.module.js': '39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d'};
const vendor = [path.join(here, '../vendor/three'), path.join(here, '../assets/vendor/three')].find(d => fs.existsSync(path.join(d, 'three.core.js')));
const file = process.argv[2]; if (!file || !file.endsWith('.html')) { console.error('usage: node add-3d.mjs deck.html [--remove]'); process.exit(2); }
let html = fs.readFileSync(file, 'utf8');
const BLOCK = /<!-- KP3D:START[\s\S]*?KP3D:END -->\n?/;
html = html.replace(BLOCK, '');
if (process.argv.includes('--remove')) { fs.writeFileSync(file, html); console.log('removed 3D from ' + file); process.exit(0); }
if (!vendor) { console.error('three.js files not found (vendor/three next to the tools)'); process.exit(1); }
const src = {};
for (const [f, sum] of Object.entries(PIN)) {
  const t = fs.readFileSync(path.join(vendor, f)); const got = crypto.createHash('sha256').update(t).digest('hex');
  if (got !== sum) { console.error(`${f}: sha256 ${got} does not match the reviewed ${sum}; refusing to inline`); process.exit(1); }
  src[f] = t.toString('utf8'); if (/<\/script/i.test(src[f])) { console.error(f + ' contains </script; cannot inline'); process.exit(1); }
}
const runtime = fs.readFileSync(path.join(here, 'kp3d.js'), 'utf8');
const CSS = `.kp-3d{position:relative;flex:1;min-height:0;margin:0}
.kp-3d>canvas,.kp-3d>.kp-3d-poster{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:contain}
.kp-3d>.kp-3d-poster:not([src]){visibility:hidden}
.slide.is-current .kp-3d.kp-3d-live>.kp-3d-poster{visibility:hidden}
.kp-3d-labels{position:absolute;inset:0;pointer-events:none}
.kp-3d-labels span{position:absolute;transform:translate(-50%,-50%);font:600 28px/1.2 var(--f-body);color:var(--ink);white-space:nowrap}
.kp-3d-labels .kp-3d-val{font-family:var(--f-mono);color:var(--ink)}
.kp-3d-labels .kp-3d-axis{color:var(--ink2)}
.kp-3d-labels .kp-3d-side{transform:translate(0,-50%)}
.kp-3d-labels .kp-3d-on{color:var(--brand-text)}
.kp-3d-labels .kp-3d-pin{transform:translate(-50%,-215%)}
.kp-3d-step{display:none}
@media print{.kp-3d>canvas{display:none}.kp-3d>.kp-3d-poster{visibility:visible}}`;
const PREP = `document.querySelectorAll('.kp-3d').forEach(function (f) { // runs before the engine: still picture, label layer, one build step per data-steps
  if (!f.querySelector('.kp-3d-poster')) { var i = document.createElement('img'); i.className = 'kp-3d-poster'; i.alt = f.getAttribute('aria-label') || f.dataset.alt || ''; f.appendChild(i); }
  if (!f.querySelector('.kp-3d-labels')) { var d = document.createElement('div'); d.className = 'kp-3d-labels'; f.appendChild(d); }
  for (var k = f.querySelectorAll('.kp-3d-step').length; k < (+f.dataset.steps || 0); k++) { var s = document.createElement('i'); s.className = 'kp-3d-step'; s.setAttribute('data-build', 'fade'); s.setAttribute('aria-hidden', 'true'); f.appendChild(s); }
});`;
const block = `<!-- KP3D:START three.js r188 (MIT, (c) 2010-2026 three.js authors, https://threejs.org) + kp3d runtime; added by add-3d.mjs, remove with add-3d.mjs --remove -->
<style id="kp-3d-css">
${CSS}
</style>
<script type="text/plain" id="kp-three-core">
${src['three.core.js']}
</script>
<script type="text/plain" id="kp-three-module">
${src['three.module.js']}
</script>
<script id="kp-3d-prep">
${PREP}
</script>
<script type="module" id="kp-3d-js">
${runtime}
</script>
<!-- KP3D:END -->
`;
const at = html.search(/^<script id="kp-engine-js">/m); if (at < 0) { console.error('engine script not found: is this a present-in-html deck?'); process.exit(1); }
html = html.slice(0, at) + block + html.slice(at);
fs.writeFileSync(file, html);
const n = ((html.split("<!-- SLIDES:START -->")[1] || html).split("<!-- SLIDES:END -->")[0].match(/<figure class="kp-3d"/g) || []).length;
console.log(`added 3D to ${file} (+${(Buffer.byteLength(block) / 1024 / 1024).toFixed(1)} MB; ${n} scene${n === 1 ? '' : 's'} found)`);
