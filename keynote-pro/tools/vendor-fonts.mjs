#!/usr/bin/env node
/* Download a font pairing's files once, so decks can carry them (add-look.mjs --embed) and never call Google Fonts.
   Usage: node tools/vendor-fonts.mjs kufi-fustat [noto-arabic ...]      (no ids: every pairing already in embed.json)
   For each pairing it reads the Google Fonts url from library/fonts/<id>.css, fetches that stylesheet with a browser
   user agent (so it lists woff2), keeps the normal-style faces of the arabic and latin subsets, saves them to
   library/fonts/files/<family>-<subset>[-<weight>].woff2 with the family's SIL OFL text (from github.com/google/fonts),
   and records the faces in library/fonts/embed.json. Run it at build time only; decks and the skill never fetch fonts. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const L = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'library', 'fonts');
const EMBED = path.join(L, 'embed.json'), FILES = path.join(L, 'files');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SUBSETS = ['arabic', 'latin'];
const embed = fs.existsSync(EMBED) ? JSON.parse(fs.readFileSync(EMBED, 'utf8')) : {};
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(embed);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const get = async (url, as) => { const r = await fetch(url, {headers: {'user-agent': UA}}); if (!r.ok) throw new Error(`${r.status} ${url}`); return as === 'buf' ? Buffer.from(await r.arrayBuffer()) : r.text(); };
fs.mkdirSync(FILES, {recursive: true});

for (const id of ids) {
  const css = fs.readFileSync(path.join(L, id + '.css'), 'utf8');
  const url = (css.match(/\/\* FONTS:[\w-]+ \| [^|]*? \| (https:\/\/fonts\.googleapis\.com\/\S+) \*\//) || [])[1];
  if (!url) throw new Error(`${id}: no Google Fonts url in its marker`);
  const sheet = await get(url), faces = new Map();
  for (const m of sheet.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face\s*\{([^}]*)\}/g)) {
    const [, subset, b] = m; if (!SUBSETS.includes(subset)) continue;
    const v = re => (b.match(re) || [])[1];
    if (v(/font-style:\s*(\w+)/) !== 'normal') continue;
    const family = v(/font-family:\s*'([^']+)'/), w = v(/font-weight:\s*([^;]+);/).trim().split(/\s+/).map(Number), src = v(/url\((https:[^)]+\.woff2)\)/);
    const k = family + '|' + subset + '|' + src;
    if (faces.has(k)) faces.get(k).w.push(...w); else faces.set(k, {family, subset, src, w, unicodeRange: v(/unicode-range:\s*([^;]+);/).trim()});
  }
  if (!faces.size) throw new Error(`${id}: the stylesheet listed no woff2 faces`);
  const perWeight = new Map(); for (const f of faces.values()) { const k = f.family + '|' + f.subset; perWeight.set(k, (perWeight.get(k) || 0) + 1); }
  const list = [];
  for (const f of faces.values()) {
    const lo = Math.min(...f.w), hi = Math.max(...f.w), weight = lo === hi ? String(lo) : `${lo} ${hi}`;
    const file = `files/${slug(f.family)}-${f.subset}${perWeight.get(f.family + '|' + f.subset) > 1 ? '-' + lo : ''}.woff2`;
    fs.writeFileSync(path.join(L, file), await get(f.src, 'buf'));
    list.push({family: f.family, weight, file, unicodeRange: f.unicodeRange});
  }
  for (const fam of new Set(list.map(f => f.family))) {
    const lic = path.join(FILES, `OFL-${slug(fam).replace(/-/g, '')}.txt`);
    if (!fs.existsSync(lic)) fs.writeFileSync(lic, await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${fam.toLowerCase().replace(/[^a-z0-9]/g, '')}/OFL.txt`));
  }
  embed[id] = list.sort((a, b) => a.family.localeCompare(b.family) || a.file.localeCompare(b.file));
  const kb = list.reduce((s, f) => s + fs.statSync(path.join(L, f.file)).size, 0) / 1024;
  console.log(`${id}: ${list.length} files, ${Math.round(kb)} KB (${[...new Set(list.map(f => f.family))].join(', ')})`);
}
fs.writeFileSync(EMBED, JSON.stringify(Object.fromEntries(Object.keys(embed).sort().map(k => [k, embed[k]])), null, 1) + '\n');
const used = new Set(Object.values(embed).flat().map(f => path.basename(f.file)));
for (const f of fs.readdirSync(FILES)) if (f.endsWith('.woff2') && !used.has(f)) { fs.unlinkSync(path.join(FILES, f)); console.log('removed unused', f); }
