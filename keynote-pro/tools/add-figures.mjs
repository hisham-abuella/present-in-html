#!/usr/bin/env node
/* Adds editable figures to a deck: board diagrams (figure.kp-board) and plots (figure.kp-plot). Inlines our own kpfig
   runtime (no third-party code) only into decks that ask for it, so the template stays small. Re-running replaces the
   block; --remove takes it out. Usage: node tools/add-figures.mjs deck.html [--remove]
   Then write <figure class="dg kp-board"><script type="application/json">{...}</script></figure> on a slide (README, Boards and plots). */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')), bad = args.filter(a => a.startsWith('--') && a !== '--remove');
if (!file || !file.endsWith('.html') || bad.length) { console.error('usage: node add-figures.mjs deck.html [--remove]'); process.exit(2); }
let html = fs.readFileSync(file, 'utf8');
const BLOCK = /<!-- KPFIG:START[\s\S]*?KPFIG:END -->\n?/;
html = html.replace(BLOCK, '');
if (args.includes('--remove')) { fs.writeFileSync(file, html); console.log('removed editable figures from ' + file); process.exit(0); }
const parts = ['kpfig.js', 'kpplot.js'].map(f => path.join(here, f)).filter(f => fs.existsSync(f));
if (!parts.length || !parts[0].endsWith('kpfig.js')) { console.error('kpfig.js not found next to add-figures.mjs'); process.exit(1); }
const src = parts.map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\nwindow.kpFig.start();\n';
if (/<\/script|<!--/i.test(src)) { console.error('the runtime contains </script or <!--; cannot inline'); process.exit(1); }
const at = html.search(/^<script id="kp-engine-js">/m); if (at < 0) { console.error('engine script not found: is this a present-in-html deck?'); process.exit(1); }
const block = `<!-- KPFIG:START editable boards and plots (present-in-html's own code); added by add-figures.mjs, remove with add-figures.mjs --remove -->
<script id="kp-fig-js">
${src}</script>
<!-- KPFIG:END -->
`;
html = html.slice(0, at) + block + html.slice(at);
fs.writeFileSync(file, html);
const body = (html.split('<!-- SLIDES:START -->')[1] || html).split('<!-- SLIDES:END -->')[0];
const n = k => (body.match(new RegExp(`<figure[^>]*class="[^"]*\\b${k}\\b`, 'g')) || []).length;
console.log(`added editable figures to ${file} (+${(Buffer.byteLength(block) / 1024).toFixed(0)} KB; ${n('kp-board')} board${n('kp-board') === 1 ? '' : 's'}, ${n('kp-plot')} plot${n('kp-plot') === 1 ? '' : 's'} found)`);
