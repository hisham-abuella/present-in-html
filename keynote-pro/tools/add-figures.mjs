#!/usr/bin/env node
/* Adds editable figures to a deck: board diagrams (figure.kp-board) and plots (figure.kp-plot). Inlines our own kpfig
   runtime (no third-party code) only into decks that ask for it, so the template stays small. Re-running replaces the
   block; --remove takes it out. Usage: node tools/add-figures.mjs deck.html [--remove]
   Then write <figure class="dg kp-board"><script type="application/json">{...}</script></figure> on a slide (README, Boards and plots). */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')), bad = args.filter(a => a.startsWith('--') && a !== '--remove');
if (!file || !file.endsWith('.html') || bad.length) { console.error('usage: node add-figures.mjs deck.html [--remove]'); process.exit(2); }
let html = fs.readFileSync(file, 'utf8');
// The block is exactly what this tool writes: the start line, then <script id="kp-fig-js">, then the end line, each at the
// start of a line. Anything else that looks like a marker (a note, a label) is left alone; two blocks are refused.
const START = '<!-- KPFIG:START editable boards and plots';
const BLOCK = /^<!-- KPFIG:START editable boards and plots[^\n]*-->\n<script id="kp-fig-js">\n[\s\S]*?\n<\/script>\n<!-- KPFIG:END -->\n?/m;
const starts = html.split('\n').filter(l => l.startsWith(START)).length, ends = html.split('\n').filter(l => l === '<!-- KPFIG:END -->').length;
if (starts > 1 || ends > 1 || starts !== ends) { console.error('the deck has ' + starts + ' figure start markers and ' + ends + ' end markers; fix by hand, nothing was changed'); process.exit(1); }
if (starts && !BLOCK.test(html)) { console.error('the figure block in the deck was changed by hand; nothing was changed'); process.exit(1); }
html = html.replace(BLOCK, '');
const write = out => { // never a half-written deck; the temp name is unpredictable and created exclusively (wx refuses an existing path or link)
  const tmp = file + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try { fs.writeFileSync(tmp, out, {flag: 'wx', mode: fs.statSync(file).mode & 0o777}); fs.renameSync(tmp, file); } catch (e) { try { fs.unlinkSync(tmp); } catch {} throw e; } };
if (args.includes('--remove')) { write(html); console.log('removed editable figures from ' + file); process.exit(0); }
const parts = ['kpfig.js', 'kpplot.js'].map(f => path.join(here, f)).filter(f => fs.existsSync(f));
if (!parts.length || !parts[0].endsWith('kpfig.js')) { console.error('kpfig.js not found next to add-figures.mjs'); process.exit(1); }
const src = parts.map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\nwindow.kpFig.start();\n';
if (/<\/script|<!--/i.test(src)) { console.error('the runtime contains </script or <!--; cannot inline'); process.exit(1); }
const end = html.indexOf('<!-- SLIDES:END -->'), at = html.indexOf('\n<script id="kp-engine-js">', end < 0 ? 0 : end) + 1; // the engine's own line, after the slides: never a look-alike inside one
if (at < 1 || html.indexOf('\n<script id="kp-engine-js">', at) > -1) { console.error('engine script not found: is this a present-in-html deck?'); process.exit(1); }
const block = `<!-- KPFIG:START editable boards and plots (present-in-html's own code); added by add-figures.mjs, remove with add-figures.mjs --remove -->
<script id="kp-fig-js">
${src}</script>
<!-- KPFIG:END -->
`;
html = html.slice(0, at) + block + html.slice(at);
write(html);
const body = (html.split('<!-- SLIDES:START -->')[1] || html).split('<!-- SLIDES:END -->')[0];
const n = k => (body.match(new RegExp(`<figure[^>]*class="[^"]*\\b${k}\\b`, 'g')) || []).length;
console.log(`added editable figures to ${file} (+${(Buffer.byteLength(block) / 1024).toFixed(0)} KB; ${n('kp-board')} board${n('kp-board') === 1 ? '' : 's'}, ${n('kp-plot')} plot${n('kp-plot') === 1 ? '' : 's'} found)`);
