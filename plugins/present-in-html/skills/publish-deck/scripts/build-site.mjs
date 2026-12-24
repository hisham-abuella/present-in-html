#!/usr/bin/env node
// Build a static site folder for GitHub Pages from one or more Keynote Pro decks. No dependencies.
//   node build-site.mjs deck.html [more.html ...] --out site/ [--strip-notes] [--allow-data] [--allow-outside]
// One deck becomes site/index.html; several keep their names and get an index.html that links to each.
// Every local file a deck points to (src, href, data-bg, data-src, poster, url(), the data-narration folder) is copied
// with the same relative path. A linked or embedded .html page (another deck in an iframe, an appendix) goes through the
// same steps as the deck: its own files are copied and, with --strip-notes, its notes are removed too.
// --strip-notes removes every element whose class list contains "notes" (any tag, either quote style), outside scripts
// and styles, BEFORE files are collected, so a file named only in a note is not published. If any notes are left in a page
// after that, nothing is written. The source decks are untouched.
// Everything copied ends up public, so the rules are strict: a file must sit inside the deck's folder after symlinks are
// resolved (with --allow-outside, a file outside it is copied into _ext/ and the reference rewritten); hidden files and
// folders are never copied; only web file types are copied, and data files (.json .txt .csv .pdf) only with --allow-data.
// Every file that will become public is printed with its size. Exits 1, writing nothing, if a referenced file is missing
// or refused.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const outI = args.indexOf('--out');
if (outI >= 0 && (!args[outI + 1] || args[outI + 1].startsWith('--'))) { console.error('--out needs a folder name'); process.exit(2); }
const out = outI >= 0 ? path.resolve(args[outI + 1] || '') : null;
const strip = args.includes('--strip-notes');
const allowOutside = args.includes('--allow-outside');
const allowData = args.includes('--allow-data');
const decks = args.filter((a, i) => !a.startsWith('--') && i !== outI + 1);
const unknown = args.filter(a => a.startsWith('--') && !['--out', '--strip-notes', '--allow-outside', '--allow-data'].includes(a));
if (unknown.length) { console.error(`unknown option ${unknown.join(' ')}; nothing was built`); process.exit(2); }
if (!out || !decks.length) { console.error('usage: node build-site.mjs deck.html [more.html ...] --out site/ [--strip-notes] [--allow-data] [--allow-outside]'); process.exit(2); }
if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error(`${out} is not empty; pass a new folder`); process.exit(2); }

const isLocal = u => u && !/^(?:[a-z][\w+.-]*:|\/\/|#|\/)/i.test(u) && !u.includes('${') && !u.includes('...');
// url() only when it names a file with a known extension, so url(...) calls inside the engine's script are left alone
const refRe = /(\s(?:src|href|data-bg|data-src|poster)=")([^"]+)(")|(url\(\s*['"]?)([\w./%-]+\.(?:png|jpe?g|gif|webp|avif|svg|mp4|webm|mp3|m4a|ogg|wav|woff2?|ttf|otf|css))(['"]?\s*\))/gi;
const missing = [], refused = [], pages = [], files = new Map();      // files: real source path -> destination
const WEB = /\.(png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|mov|m4v|mp3|m4a|ogg|oga|wav|vtt|woff2?|ttf|otf|css|js|mjs|json|webmanifest|html?|pdf|txt|csv)$/i;
// a web manifest is never copied: a new one is written from these members, each checked against its own narrow form
const URLISH = /^[\w./~-]{0,120}$/, ICON = {src: URLISH, sizes: /^(any|\d{1,4}x\d{1,4})( \d{1,4}x\d{1,4})*$/, type: /^image\/(png|jpeg|webp|svg\+xml|x-icon|vnd\.microsoft\.icon)$/, purpose: /^(any|maskable|monochrome)( (any|maskable|monochrome))*$/};
const SHOW = /^(fullscreen|standalone|minimal-ui|browser)$/, COLOR = /^(#[0-9a-f]{3,8}|black|white|transparent)$/i;
const MANIFEST = {name: /^[^\r\n]{1,80}$/, short_name: /^[^\r\n]{1,30}$/, id: URLISH, start_url: URLISH, scope: URLISH, display: SHOW, orientation: /^(any|natural|(landscape|portrait)(-primary|-secondary)?)$/, background_color: COLOR, theme_color: COLOR, lang: /^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|\d{3}))?$/i, dir: /^(ltr|rtl|auto)$/};
function cleanManifest(m, title) { // returns {out} or {bad: member}
  if (!m || typeof m !== 'object' || Array.isArray(m)) return {bad: 'not an object'}; const out = {};
  for (const [k, v] of Object.entries(m)) {
    if (k === 'icons') { if (!Array.isArray(v) || v.length > 20) return {bad: k}; out.icons = [];
      for (const i of v) { if (!i || typeof i !== 'object' || Array.isArray(i)) return {bad: k}; const o = {};
        for (const [a, b] of Object.entries(i)) { if (!Object.hasOwn(ICON, a) || typeof b !== 'string' || !ICON[a].test(b)) return {bad: 'icons.' + a.slice(0, 20)}; o[a] = b; } out.icons.push(o); } }
    else if (k === 'display_override') { if (!Array.isArray(v) || !v.every(x => typeof x === 'string' && SHOW.test(x))) return {bad: k}; out[k] = v; }
    else if (!Object.hasOwn(MANIFEST, k) || typeof v !== 'string' || !MANIFEST[k].test(v)) return {bad: k.slice(0, 20)};
    else out[k] = v; }
  if (title !== null) { delete out.name; delete out.short_name; if (title) { out.name = title.slice(0, 80); out.short_name = title.slice(0, 30); } } // --strip-notes: only words the page's own title already shows
  return {out};
}
const written = new Map(); // source path -> the text to write in place of the file
const DATA = /\.(json|pdf|txt|csv)$/i, PAGE = /\.html?$/i;
const hidden = p => p.split(path.sep).some(seg => seg.startsWith('.') && seg !== '.' && seg !== '..');
const within = (root, p) => p === root || p.startsWith(root + path.sep);
const titleOf = h => (h.match(/<main\b[^>]*\sdata-title="([^"]*)"/) || h.match(/<title>([^<]*)<\/title>/) || [, ''])[1].trim();

// Speaker notes. A small quote-aware tokenizer: comments, raw-text elements (script, style, textarea, title, xmp) and tags
// are told apart in document order, so markup inside a comment, a script or an attribute value cannot hide or fake a tag.
// An element is a note when the FIRST class attribute (character references decoded) has the token "notes"; it is removed
// with everything up to its matching end tag. A note without an end tag is an error, not a guess. Afterwards a separate,
// looser check (the word "notes" anywhere in a tag that has a class-like attribute, and the text of every removed note)
// must find nothing, or nothing is written.
const RAW = /^(script|style|textarea|title|xmp|iframe|noembed|noframes|plaintext)$/, VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
const decode = s => s.replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 32)).replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(+d || 32))
  .replace(/&(quot|apos|lt|gt|nbsp|amp);/gi, (_, n) => ({quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&'})[n.toLowerCase()]);
// comment endings as browsers read them: "<!-->" and "<!--->" end at once; otherwise the first "-->" or "--!>"
function commentEnd(html, i) {
  if (html.startsWith('<!-->', i)) return i + 5; if (html.startsWith('<!--->', i)) return i + 6;
  const a = html.indexOf('-->', i + 4), b = html.indexOf('--!>', i + 4);
  if (a < 0 && b < 0) return html.length; if (b < 0 || (a >= 0 && a < b)) return a + 3; return b + 4;
}
function tokens(html) {
  const out = [], n = html.length; let i = 0, foreign = 0, island = 0;   // inside <svg>/<math> no element is raw text, except in
  // the HTML islands (foreignObject, desc, title, annotation-xml), where content is HTML again
  while (i < n) {
    if (html.startsWith('<!--', i)) { const end = commentEnd(html, i); out.push({t: 'comment', s: i, e: end}); i = end; continue; }
    const m = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(html.slice(i, i + 64));
    if (m) {
      let j = i + m[0].length, q = null;
      for (; j < n; j++) { const c = html[j]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; }
      const end = Math.min(n, j + 1), tok = {t: m[1] ? 'close' : 'open', name: m[2].toLowerCase(), s: i, e: end, raw: html.slice(i, end), foreign: foreign > 0 && !island};
      out.push(tok); i = end;
      if (/^(svg|math)$/.test(tok.name) && !/\/>$/.test(tok.raw)) foreign = Math.max(0, foreign + (tok.t === 'open' ? 1 : -1));
      const isle = foreign && /^(foreignobject|desc|title|annotation-xml)$/.test(tok.name);   // an SVG element, not raw text itself
      if (isle && !/\/>$/.test(tok.raw)) island = Math.max(0, island + (tok.t === 'open' ? 1 : -1));
      if (tok.t === 'open' && !isle && (!foreign || island) && RAW.test(tok.name)) {
        if (tok.name === 'plaintext') { out.push({t: 'raw', s: i, e: n, name: tok.name}); i = n; continue; }
        const re = new RegExp(`</${tok.name}(?=[\\s/>])[^>]*>`, 'ig'); re.lastIndex = i; const mm = re.exec(html), ce = mm ? mm.index : n;
        out.push({t: 'raw', s: i, e: ce, name: tok.name}); i = ce;
      }
      continue;
    }
    // "</" not followed by a letter is a bogus comment to the next ">" in browsers: a decl token, so a note holding one is refused
    if (html.startsWith('<!', i) || html.startsWith('<?', i) || (html.startsWith('</', i) && !/[a-zA-Z]/.test(html[i + 2] || ''))) { const e = html.indexOf('>', i), end = e < 0 ? n : e + 1; out.push({t: 'decl', s: i, e: end}); i = end; continue; }
    const j = html.indexOf('<', i + 1), end = j < 0 ? n : j; out.push({t: 'text', s: i, e: end}); i = end;
  }
  return out;
}
const firstClass = raw => { for (const m of raw.replace(/^<\/?[\w:-]+/, '').matchAll(/([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g))
  if (m[1].toLowerCase() === 'class') return decode(m[2] ?? m[3] ?? m[4] ?? ''); return null; };
const isNoteTag = t => t.t === 'open' && (firstClass(t.raw) || '').toLowerCase().split(/\s+/).includes('notes');
const SVG_EL = /^(g|path|rect|circle|ellipse|line|polyline|polygon|use|text|tspan|image|stop|lineargradient|radialgradient|pattern|mask|clippath|symbol|defs|marker|filter|fe\w+|mi|mo|mn|ms|mtext|mspace|mrow|mfrac|msqrt|mroot|mstyle|merror|mpadded|mphantom|mfenced|menclose|msub|msup|msubsup|munder|mover|munderover|mtable|mtr|mtd|maligngroup|malignmark)$/;
const OPTIONAL_END = /^(p|li|dt|dd|option|optgroup|tr|td|th|thead|tbody|tfoot|caption|colgroup|rb|rt|rp|rtc)$/;
const CONTAINER = /^(aside|div|section|article|header|footer|main|nav|blockquote|figure|figcaption|details|ul|ol|dl|menu|table|thead|tbody|tfoot|tr|select|datalist|optgroup|ruby|body|html)$/;
const KEEP_COMMENT = /^<!--\s*(SLIDES:(START|END)|KP3D:(START|END))\b/;
// Removes every note, and (because a commented-out note is still public in the page source) every HTML comment except the
// engine's own markers. A note with no end tag, or holding a raw-text element (script, iframe, textarea ...), is an error.
// Fails closed: whenever a browser could read a note differently from this tokenizer, the note is refused, not guessed.
// Refused: a note inside <svg>/<math>; a note tag written "/>" (browsers ignore the slash on HTML elements); a note holding
// a comment, a <!...> declaration, <svg>/<math>, or a raw-text element (script, style, textarea, iframe ...); no end tag.
function stripNotes(html, label) {
  const tk = tokens(html), cut = [], texts = [], no = why => { throw new Error(`${label}: a speaker note ${why}; change the note, then publish again`); };
  for (let k = 0, inSvg = 0; k < tk.length; k++) {
    const t = tk[k];
    if (/^(svg|math)$/.test(t.name || '') && !/\/>$/.test(t.raw)) inSvg = Math.max(0, inSvg + (t.t === 'open' ? 1 : t.t === 'close' ? -1 : 0));
    if (t.t === 'comment') { if (!KEEP_COMMENT.test(html.slice(t.s, t.e))) cut.push([t.s, t.e]); continue; }
    if (!isNoteTag(t)) continue;
    const name = t.name; let end = -1;
    if (inSvg) no(`is inside <svg> or <math>`);
    if (VOID.test(name)) end = k;
    else if (/\/\s*>$/.test(t.raw)) no(`<${name} class="notes"/> is written as self-closing; write <${name} class="notes">...</${name}>`);
    else for (let x = k + 1, open = []; x < tk.length; x++) {   // every element inside a note must nest properly
      const u = tk[x];
      if (u.t === 'raw') no(`contains <${u.name}>`);
      if (u.t === 'comment' || u.t === 'decl') no('contains an HTML comment or <!...>');
      if (u.t === 'open' && /^(svg|math)$/.test(u.name)) no(`contains <${u.name}>`);
      if (u.t === 'open' && !VOID.test(u.name) && /\/\s*>$/.test(u.raw)) no(`contains <${u.name} .../>; browsers ignore that slash, so write the end tag`);
      if (u.t === 'open' && !VOID.test(u.name)) { open.push(u.name); continue; }
      if (u.t !== 'close') continue;
      // an optional end tag (p, li ...) is implied only by the end of a container, as browsers do; never by </span> and the like
      if (CONTAINER.test(u.name)) while (open.length && open[open.length - 1] !== u.name && OPTIONAL_END.test(open[open.length - 1])) open.pop();
      if (open.length && open[open.length - 1] === u.name) { open.pop(); continue; }
      if (u.name === name && !open.length) { end = x; break; }
      no(`has a </${u.name}> that does not match its open tags; fix the nesting inside the note`);
    }
    if (end < 0) no(`<${name} class="notes"> has no closing </${name}>`);
    const inner = tk.slice(k + 1, end).filter(t => t.t === 'text').map(t => decode(html.slice(t.s, t.e))).join(' ').replace(/\s+/g, ' ').trim();
    if (inner.length >= 24) texts.push(inner.slice(0, 80));
    cut.push([t.s, tk[end].e]); k = end;
  }
  let out = '', at = 0; for (const [s, e] of cut) { out += html.slice(at, s).replace(/[ \t]*$/, ''); at = e; }
  return {html: out + html.slice(at), texts};
}
// The second language (kp-i18n JSON) holds translated speaker notes: drop them, and refuse a block that cannot be read for sure.
const I18N_KEYS = ['lang', 'label', 'layout', 'audio', 'dir', 'text', 'notes'];
function stripI18n(html, label) {
  const no = why => { throw new Error(`${label}: the second language (kp-i18n) ${why}; fix it, then publish again`); };
  const eng = /<script id="kp-engine-js">[\s\S]*?<\/script>/.exec(html), a = eng ? eng.index : html.length, b = eng ? a + eng[0].length : a, texts = [];
  let seen = 0;
  const part = h => { const named = (decode(h).match(/(?<![\w-])id\s*=\s*["']?\s*kp-i18n/gi) || []).length; let read = 0;
    const out = h.replace(/(<script\b((?:"[^"]*"|'[^']*'|[^'">])*)>)([\s\S]*?)(<\/script\s*>)/gi, (m, open, attrs, body, close) => {
      if (!/(?<![\w-])id\s*=\s*["']?\s*kp-i18n/i.test(decode(attrs))) return m;
      read++; let D; try { D = JSON.parse(body); } catch { no('is not valid JSON'); }
      if (!D || typeof D !== 'object' || Array.isArray(D)) no('is not a JSON object');
      const odd = Object.keys(D).filter(k => !I18N_KEYS.includes(k)); if (odd.length) no(`has an unknown key "${odd[0].slice(0, 30)}", which could hold notes`);
      for (const t of typeof D.notes === 'object' && D.notes ? Object.values(D.notes) : [D.notes ?? '']) { const flat = decode(String(t)).replace(/\s+/g, ' ').trim(); if (flat.length >= 24) texts.push(flat.slice(0, 80)); }
      delete D.notes; return open + '\n' + JSON.stringify(D).replace(/</g, '\\u003c') + '\n' + close; });
    if (named !== read) no('is written in a way this tool cannot read'); seen += read; return out; };
  const out = part(html.slice(0, a)) + html.slice(a, b) + part(html.slice(b));
  if (seen > 1) no('appears more than once');
  return {html: out, texts};
}
// The final check does not use the tokenizer. Only the engine script and the pinned three.js block are set aside; every
// other script, style and attribute is searched with quote-aware tag matching, and any match refuses the build.
function notesLeft(html, texts) {
  const raw0 = html.replace(/<script id="kp-engine-js">[\s\S]*?<\/script>/, '').replace(/<!-- KP3D:START[\s\S]*?KP3D:END -->/, '');
  // a second copy with JS/JSON escapes undone (\u0022, \x3c, \", \/), so markup written inside a script string is seen too
  const unesc = raw0.replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (_, b, u, x) => { const c = parseInt(b || u || x, 16); return c > 0x10ffff ? '<bad-escape class=notes>' : String.fromCodePoint(c); }).replace(/\\+(["'\/<>])/g, '$1');
  const left = [], plain = raw0 + '\n' + unesc;
  for (const m of plain.matchAll(/<[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/g)) for (const c of m[0].matchAll(/(?<![\w-])class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi))
    if (/(?<![\w-])notes(?![\w-])/i.test(decode(c[1] ?? c[2] ?? c[3]))) { left.push(m[0].slice(0, 60)); break; }
  if (/<!--(?!\s*(SLIDES:|KP3D:))/.test(plain)) left.push('an HTML comment');
  const flat = decode(html).replace(/\s+/g, ' ');
  for (const t of texts) if (flat.includes(t)) left.push('note text: ' + t.slice(0, 40));
  return left;
}

const roots = [];
for (const deck of decks) {
  if (!fs.existsSync(deck)) { missing.push(deck); continue; }
  const abs = fs.realpathSync(deck);
  roots.push({abs, root: path.dirname(abs), name: decks.length === 1 ? 'index.html' : path.basename(abs)});
}
const queued = new Set(roots.map(r => r.abs));
const queue = roots.map(r => ({...r, dest: r.name, label: path.basename(r.abs)}));
while (queue.length) {
  const pg = queue.shift(), dir = path.dirname(pg.abs), root = pg.root;
  let html = fs.readFileSync(pg.abs, 'utf8');
  let noteTexts = [];
  if (strip) { try { const r = stripNotes(html, pg.label), l2 = stripI18n(r.html, pg.label); html = l2.html; noteTexts = [...r.texts, ...l2.texts]; } catch (e) { refused.push(e.message); continue; } }   // first, so nothing named only in a note is collected
  // Decide whether a referenced file may be published, and where it lands. Returns null (and records why) if not.
  const target = (rel, label) => {
    let clean; try { clean = decodeURIComponent(rel.split(/[?#]/)[0]); } catch { refused.push(`${label}: ${rel} (bad escape)`); return null; }
    const given = path.resolve(dir, clean);
    if (!fs.existsSync(given)) { missing.push(`${label}: ${rel}`); return null; }
    const src = fs.realpathSync(given);                   // follow symlinks: the real file is what would be published
    if (!fs.statSync(src).isFile()) return null;          // a folder link: nothing to copy
    const inside = within(root, src);
    if (hidden(inside ? path.relative(root, src) : src)) { refused.push(`${label}: ${rel} (hidden file or folder)`); return null; }
    if (!WEB.test(src)) { refused.push(`${label}: ${rel} (not a web file type)`); return null; }
    if (DATA.test(src) && !allowData) { refused.push(`${label}: ${rel} (data file: it would become public; pass --allow-data if the user agrees)`); return null; }
    if (!inside && !allowOutside) { refused.push(`${label}: ${rel} (outside the deck's folder: move it next to the deck, or pass --allow-outside)`); return null; }
    const dest = inside ? path.relative(root, src) : path.join('_ext', path.basename(src));
    const fromPage = path.dirname(pg.dest);
    const newRef = inside && dir === root ? rel : path.relative(fromPage, dest).split(path.sep).join('/') + (rel.match(/[?#].*$/) || [''])[0];
    return {src, dest, newRef};
  };
  const take = t => {
    if (PAGE.test(t.src)) { if (!queued.has(t.src)) { queued.add(t.src); queue.push({abs: t.src, root, dest: t.dest, label: path.relative(root, t.src)}); } }
    else { files.set(t.src, t.dest); if (/\.webmanifest$/i.test(t.src)) icons(t.src); }
  };
  // "Add to Home Screen" file: valid JSON next to the deck; its icons are published with it, under the same rules as any other file
  const icons = src => {
    let m; try { m = JSON.parse(fs.readFileSync(src, 'utf8')); } catch { refused.push(`${pg.label}: ${path.basename(src)} (not valid JSON)`); return; }
    if (path.dirname(src) !== dir) { refused.push(`${pg.label}: ${path.basename(src)} (keep it next to the deck)`); return; }
    const c = cleanManifest(m, strip ? decode(titleOf(html) || '') : null);
    if (c.bad) { refused.push(`${pg.label}: ${path.basename(src)} (web manifest: "${c.bad}" is not allowed or not in its plain form)`); return; }
    m = c.out; written.set(src, JSON.stringify(m, null, 1) + '\n');
    for (const i of Array.isArray(m?.icons) ? m.icons : []) if (typeof i?.src === 'string' && isLocal(i.src)) {
      if (!/\.(png|jpe?g|webp|svg|ico)$/i.test(i.src)) { refused.push(`${pg.label}: ${path.basename(src)} icon ${i.src} (not a picture)`); continue; }
      const t = target(i.src, `${pg.label} app icon`); if (!t) continue;
      if (path.normalize(t.dest) !== path.relative(root, path.resolve(dir, i.src))) { refused.push(`${pg.label}: app icon ${i.src} (keep it in the deck's folder)`); continue; }
      files.set(t.src, t.dest);
    }
  };
  html = html.replace(refRe, (m, a1, u1, z1, a2, u2, z2) => {
    const u = u1 ?? u2; if (!isLocal(u)) return m;
    const t = target(u, pg.label); if (!t) return m;
    take(t);
    return u1 !== undefined ? a1 + t.newRef + z1 : a2 + t.newRef + z2;
  });
  const narr = (html.match(/\sdata-narration="([^"]+)"/) || [])[1];
  if (narr && isLocal(narr)) {                             // the clips may not exist yet; the deck then hides the button
    const folder = path.resolve(dir, narr);
    if (fs.existsSync(folder)) {
      const real = fs.realpathSync(folder);
      if (!within(root, real) || hidden(path.relative(root, real))) refused.push(`${pg.label}: data-narration="${narr}" (must be a folder inside the deck's folder)`);
      else { if (strip) console.error(`note: the narration clips in ${narr}/ are published too; if they speak private notes, leave data-narration out`); }
      if (within(root, real) && !hidden(path.relative(root, real))) for (const f of fs.readdirSync(real)) { const t = target(path.relative(dir, path.join(real, f)), `${pg.label} narration`); if (t) take(t); }
    }
  }
  if (strip) { const left = notesLeft(html, noteTexts); if (left.length) refused.push(`${pg.label}: speaker notes may still be present after stripping (${left.slice(0, 3).join(' | ')}); fix the deck by hand`); }
  pages.push({src: pg.abs, dest: pg.dest, title: titleOf(html) || path.basename(pg.abs, path.extname(pg.abs)), html, top: roots.some(r => r.abs === pg.abs)});
}

if (missing.length || refused.length) {
  if (missing.length) console.error('missing files (fix these first):\n  ' + missing.join('\n  '));
  if (refused.length) console.error('refused, not published:\n  ' + refused.join('\n  '));
  process.exit(1);
}
const into = d => { const p = path.resolve(out, d); if (!within(out, p)) throw new Error(`refusing to write outside ${out}: ${d}`); return p; };
const seen = new Map(), clash = [];
for (const [src, d] of [...pages.map(p => [p.src, p.dest]), ...(pages.filter(p => p.top).length > 1 ? [['(list of decks)', 'index.html']] : []), ...files]) {
  const k = path.normalize(d).toLowerCase(); if (seen.has(k) && seen.get(k) !== src) clash.push(`${d}: ${seen.get(k)} and ${src}`); seen.set(k, src); }
if (clash.length) { console.error('two files would be published at the same path (nothing was written):\n  ' + clash.join('\n  ')); process.exit(1); }
fs.mkdirSync(out, {recursive: true});
for (const p of pages) { const to = into(p.dest); fs.mkdirSync(path.dirname(to), {recursive: true}); fs.writeFileSync(to, p.html); }
for (const [s, d] of files) { const to = into(d); fs.mkdirSync(path.dirname(to), {recursive: true}); written.has(s) ? fs.writeFileSync(to, written.get(s)) : fs.copyFileSync(s, to); }
const tops = pages.filter(p => p.top);
if (tops.length > 1) {
  const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Slides</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 16px;color:#16171a;background:#fff}a{color:#0a63c9}li{margin:8px 0}@media(prefers-color-scheme:dark){body{background:#141517;color:#eceef1}a{color:#5aa4ff}}</style></head>
<body><h1>Slides</h1><ul>${tops.map(p => `<li><a href="${esc(p.dest)}">${esc(p.title)}</a></li>`).join('')}</ul></body></html>\n`);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// Every file that becomes public, with its size: show this list to the user before publishing.
const kb = f => (fs.statSync(into(f)).size / 1024).toFixed(0).padStart(7) + ' KB  ';
const all = [...pages.map(p => p.dest), ...(tops.length > 1 ? ['index.html'] : []), ...new Set(files.values())].map(d => d.split(path.sep).join('/'));
console.log(`site: ${out}${strip ? ' (speaker notes removed from every page)' : ' (speaker notes INCLUDED)'}\n${all.length} file(s) will be public:\n` + all.map(d => kb(d) + d).join('\n'));
