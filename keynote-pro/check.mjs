#!/usr/bin/env node
/* Keynote Pro checker.  Usage:
     node check.mjs deck.html [more.html ...] [--themes] [--shots out/] [--outline] [--plan PLAN.md] [--phone] [--pdf out.pdf] [--pptx out.pptx] [--lang ar]
   Opens each deck at 1920x1080, shows every slide with all builds revealed and reports, per slide:
     layout   unknown data-layout (the list is read from template.html), no title, bullet lists over 6 items or 40 words,
              a PLAN.md label left on the slide ("Fence: ...")
     media    missing image file or alt, bad data-chart type, malformed data-values / table numbers
     fit      content outside the safe area, text wider than its box, text on top of other text, audience text under 28px,
              contrast under 4.5:1, a combining mark the font draws beside its letter (x + U+0304)
     other    console errors; WARNINGS (do not fail): slides without speaker notes, titles that differ from PLAN.md
   Exit code 1 on any error.  --themes repeats the run in every theme; --shots saves PNGs (toolbar hidden); --outline prints the
   outline and compares it with PLAN.md next to the deck (slide count, order by data-id, layouts are errors); --plan names the file.
   --phone also opens the deck on phones (390x844 upright, 844x390 and 667x375 sideways; touch, DPR 3) and reports a page wider
   or taller than the screen, a slide that does not fit, toolbar buttons off screen or under 24px, position:fixed or oversized
   media inside slides, demo controls too small to tap, console errors, and more than 50 MB of canvases and pictures; it prints how big 28px text reads on each phone.
   Network: every remote host a deck contacts (HTTP and WebSocket) is listed as a warning, and remote scripts, iframes,
   forms, imports and fetches written anywhere in the file (outside the engine and the pinned three.js block) are warned
   about, as is an engine that differs from the template; --offline blocks remote HTTP and WebSocket requests except the
   font hosts (remote images are then not reported as missing). WebRTC is not blocked. Chromium runs with its sandbox on where the platform allows it.
   Needs Playwright; it is searched for automatically (see findPlaywright); the one used is printed with its version.  If it fails the error prints the env-var line to use. */
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL, fileURLToPath} from 'node:url';

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const wantOutline = args.includes('--outline');
const shotsDir = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const planArg = args.includes('--plan') ? args[args.indexOf('--plan') + 1] : null;
const pdfOut = args.includes('--pdf') ? args[args.indexOf('--pdf') + 1] : null, pptxOut = args.includes('--pptx') ? args[args.indexOf('--pptx') + 1] : null;
const lang2 = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null; // open the deck in its second language (kp-i18n)
const deckURL = abs => pathToFileURL(abs).href + (lang2 ? '?lang=' + encodeURIComponent(lang2) : '');
const files = args.filter((a, i) => !a.startsWith('--') && !['--shots', '--plan', '--pdf', '--pptx', '--lang'].includes(args[i - 1]));
const offline = args.includes('--offline');
if (!files.length) { console.error('usage: node check.mjs deck.html [...] [--themes] [--shots dir] [--outline] [--plan PLAN.md] [--phone] [--pdf out.pdf] [--pptx out.pptx] [--lang ar] [--offline]'); process.exit(2); }

/* --outline (or --plan file) compares the deck with its outline: PLAN.md next to the deck unless --plan names one */
const planFor = abs => { if (planArg) return path.resolve(planArg); if (!wantOutline) return null; const p = path.join(path.dirname(abs), 'PLAN.md'); return fs.existsSync(p) ? p : null; };
function readPlan(file) {
  const rows = [], lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => /^\s*\|/.test(l));
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const head = lines.map(cells).find(c => c.some(x => /^layout$/i.test(x)));
  if (!head) return rows;
  const col = re => head.findIndex(x => re.test(x));
  const iN = col(/^#$/), iId = col(/data-id/i), iLay = col(/^layout$/i), iClaim = col(/claim|h2|title/i);
  for (const c of lines.map(cells)) if (/^\d+$/.test(c[iN] || '')) rows.push({n: +c[iN], id: iId < 0 ? '' : c[iId].replace(/`/g, ''), layout: c[iLay].replace(/`/g, ''), claim: iClaim < 0 ? '' : c[iClaim]});
  return rows;
}
const norm = t => String(t).toLowerCase().replace(/[*_`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
async function comparePlan(page, file) {
  const out = [], warn = [], plan = readPlan(file), name = path.basename(file);
  if (!plan.length) { warn.push({slide: '-', m: `${name} has no slide table (| # | data-id | layout | claim | ... |)`, fix: 'write the table in the format of references/outline.md'}); return {out, warn}; }
  const deck = await page.evaluate(() => window.kp.outline().map((r, i) => ({...r, id: window.kp.slides[i].dataset.id || ''})));
  if (deck.length !== plan.length) out.push({slide: 0, m: `the deck has ${deck.length} slides, ${name} has ${plan.length} rows`, fix: `build every row of ${name} and nothing else, or update ${name} first`});
  for (let i = 0; i < Math.min(deck.length, plan.length); i++) {
    const d = deck[i], p = plan[i];
    if (p.id && d.id !== p.id) { const k = deck.findIndex(x => x.id === p.id); out.push({slide: i + 1, m: `has data-id "${d.id || '(none)'}" where ${name} row ${p.n} is "${p.id}"${k >= 0 ? ` (that slide is at ${k + 1})` : ' (not in the deck)'}`, fix: `keep the order of ${name}: move the slide, or update ${name} if the change was agreed`}); continue; }
    if (p.layout && d.layout !== p.layout) out.push({slide: i + 1, m: `is data-layout="${d.layout}" where ${name} row ${p.n} says ${p.layout}`, fix: `use the planned layout, or update ${name}`});
    if (p.claim && norm(d.title) !== norm(p.claim)) warn.push({slide: i + 1, m: `title "${d.title.slice(0, 50)}" differs from ${name} row ${p.n}: "${p.claim.slice(0, 50)}"`, fix: `make the h2 the planned claim, or update ${name}`});
  }
  return {out, warn};
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = process.env.HOME || '';
const tryDirs = d => { try { return fs.readdirSync(d).map(n => path.join(d, n)); } catch { return []; } };
async function findPlaywright() {
  const cands = [];
  if (process.env.PLAYWRIGHT_MODULE) cands.push(process.env.PLAYWRIGHT_MODULE);
  // Never the current folder: the checker runs on decks from anywhere, and a deck's folder must not be able to supply code.
  for (const root of [HERE, path.join(HOME, '.kp-tools')]) for (const n of ['playwright', 'playwright-core']) cands.push(path.join(root, 'node_modules', n));
  try { const g = (await import('node:child_process')).execSync('npm root -g', {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000}).trim(); for (const n of ['playwright', 'playwright-core']) cands.push(path.join(g, n)); } catch {}
  for (const d of tryDirs(path.join(HOME, '.npm/_npx'))) for (const n of ['playwright', 'playwright-core']) cands.push(path.join(d, 'node_modules', n));
  for (const f of [() => import('playwright'), () => import('playwright-core')]) { try { const m = await f(); return {mod: m, from: 'import'}; } catch {} }
  for (const c of cands) {
    for (const entry of [c, path.join(c, 'index.mjs'), path.join(c, 'index.js')]) {
      try { if (!fs.existsSync(entry) || fs.statSync(entry).isDirectory()) continue; return {mod: await import(pathToFileURL(entry).href), from: entry}; } catch {}
    }
  }
  return null;
}
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const found = [];
  for (const base of [path.join(HOME, 'Library/Caches/ms-playwright'), path.join(HOME, '.cache/ms-playwright')])
    for (const d of tryDirs(base).filter(d => /chromium-\d+$/.test(d))) for (const rel of ['chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium', 'chrome-linux/chrome', 'chrome-win/chrome.exe']) found.push(path.join(d, rel));
  found.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  return found.find(f => fs.existsSync(f)) || null;
}
const pwFound = await findPlaywright();
const hint = (modPath, chrome) => `  set once:  export PLAYWRIGHT_MODULE=${modPath || '/path/to/node_modules/playwright/index.mjs'} CHROME_PATH=${chrome || '"/path/to/chrome"'}\n  or run:    PLAYWRIGHT_MODULE=${modPath || '/path/to/node_modules/playwright/index.mjs'} CHROME_PATH=${chrome || '"/path/to/chrome"'} node check.mjs ${files.join(' ')}`;
if (!pwFound) { console.error('check.mjs: Playwright not found (tried env PLAYWRIGHT_MODULE, ./node_modules, global npm root, the npx cache).\n  install outside the skill folder:  mkdir -p ~/.kp-tools && cd ~/.kp-tools && npm i playwright@1.64.1 && npx playwright install chromium\n' + hint(HOME + '/.kp-tools/node_modules/playwright/index.mjs', null)); process.exit(2); }
const PW_PIN = '1.64.1';
{ let v = '?', dir = pwFound.from === 'import' ? null : path.dirname(pwFound.from);
  for (let k = 0; dir && k < 3; k++, dir = path.dirname(dir)) { try { const j = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); if (/^playwright(-core)?$/.test(j.name)) { v = j.version; break; } } catch {} }
  console.error(`check.mjs: playwright ${v} from ${pwFound.from === 'import' ? 'the normal module path' : pwFound.from}${v !== PW_PIN ? ` (the tested version is ${PW_PIN})` : ''}`); }
const pw = pwFound.mod, chromium = pw.chromium || pw.default.chromium;
let browser;
// The deck's scripts run in this browser: keep Chromium's sandbox on; fall back (with a note) only where it cannot start.
// --offline also sends the whole browser through a dead proxy (only the font hosts and this machine bypass it), so
// requests the context routes cannot see, such as those from workers, still cannot leave
const opt0 = offline ? {proxy: {server: 'http://127.0.0.1:9', bypass: 'fonts.googleapis.com,fonts.gstatic.com,localhost,127.0.0.1,<-loopback>'}} : {};
const launch = async opt => { opt = {...opt0, ...opt}; try { return await chromium.launch({...opt, chromiumSandbox: true}); } catch (e) {
  const b = await chromium.launch(opt); console.error('check.mjs: the browser sandbox is not available here; running without it'); return b; } };
try { browser = await launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}); }
catch (e) {
  const chrome = findChrome();
  try { if (!chrome) throw e; browser = await launch({executablePath: chrome}); }
  catch (e2) { console.error('check.mjs: Playwright found but no browser could start (' + String(e2.message).split('\n')[0] + ').\n  install one:  npx playwright install chromium\n' + hint(pwFound.from === 'import' ? null : pwFound.from, chrome)); process.exit(2); }
}

/* layouts the template knows: every data-layout="x" in template.html (next to this file) */
let LAYOUTS = null;
const TEMPLATE = [path.join(HERE, 'template.html'), path.join(HERE, '..', 'assets', 'template.html')].find(f => fs.existsSync(f)) || '';
try { LAYOUTS = [...new Set([...fs.readFileSync(TEMPLATE, 'utf8').matchAll(/data-layout="([a-z0-9-]+)"/g)].map(m => m[1]))]; } catch {}
/* network: note every remote host a deck contacts; with --offline block them (font hosts stay allowed) */
const FONT_HOSTS = /^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/, REMOTE = new Set();
// The guard sits on the browser CONTEXT, so popups (window.open) and frames are covered too (workers: see the proxy above); service workers are
// blocked when the context is made. Under --offline any extra page (a popup) is closed at once.
const remoteHost = s => { try { const u = new URL(s); return /^(https?|wss?):$/.test(u.protocol) && !FONT_HOSTS.test(u.hostname) ? u.hostname : null; } catch { return null; } };
async function guardContext(ctx) {
  let pages = 0;
  const watch = p => { p.on('websocket', ws => { const h = remoteHost(ws.url()); if (h) REMOTE.add(h); }); if (offline && ++pages > 1) p.close().catch(() => {}); };
  ctx.on('page', watch); ctx.pages().forEach(watch);
  ctx.on('request', r => { const h = remoteHost(r.url()); if (h) REMOTE.add(h); });
  if (offline) { await ctx.addInitScript(() => { window.__kpOffline = true; });
    await ctx.route('**/*', r => remoteHost(r.request().url()) ? r.abort() : r.continue());
    if (ctx.routeWebSocket) await ctx.routeWebSocket(/.*/, ws => { const h = remoteHost(ws.url()); if (h) { REMOTE.add(h); ws.close(); } else ws.connectToServer(); }); }
  return ctx;
}
const newContext = async o => guardContext(await browser.newContext({serviceWorkers: 'block', ...o}));
const newPage = async o => { const ctx = await newContext(o || {}), page = await ctx.newPage(); page.once('close', () => ctx.close().catch(() => {})); return page; };
/* remote code or data written into the slides: warn so the reviewer and the user see every one */
function remoteScan(abs) {   // the whole file, minus the engine and the pinned three.js block (checked by hash instead)
  let h = fs.readFileSync(abs, 'utf8'); const out = [];
  const eng = (h.match(/<script id="kp-engine-js">([\s\S]*?)<\/script>/) || [])[1];
  if (eng && TEMPLATE) { const te = (fs.readFileSync(TEMPLATE, 'utf8').match(/<script id="kp-engine-js">([\s\S]*?)<\/script>/) || [])[1];
    if (te && eng !== te) out.push({slide: '-', m: 'the engine script differs from this skill\'s template (edited, or an older version)', fix: 'node scripts/upgrade.mjs deck.html, then check again'}); }
  h = h.replace(/<script id="kp-engine-js">[\s\S]*?<\/script>/, '');
  // three.js is skipped only when its text matches the reviewed pins in add-3d.mjs; the 3D runtime and anything else in the
  // KP3D block is scanned like the rest of the file
  const addPath = [path.join(HERE, 'tools', 'add-3d.mjs'), path.join(HERE, 'add-3d.mjs')].find(f => fs.existsSync(f));
  const pins = addPath ? Object.fromEntries([...fs.readFileSync(addPath, 'utf8').matchAll(/'three\.(core|module)\.js':\s*'([0-9a-f]{64})'/g)].map(m => [m[1], m[2]])) : {};
  h = h.replace(/(<script type="text\/plain" id="kp-three-(core|module)">\n)([\s\S]*?)(\n<\/script>)/g, (all, a, which, body, z) => {
    if (pins[which] && crypto.createHash('sha256').update(body).digest('hex') === pins[which]) return a + z;
    out.push({slide: '-', m: `the inlined three.js (${which}) does not match the reviewed version`, fix: 'node scripts/add-3d.mjs deck.html (it re-inlines the pinned files)'}); return all; });
  const host = '(?:https?:|wss?:)?\\/\\/([^\\/"\'`\\s>]+)';
  const pats = [[`<script\\b[^>]*\\bsrc\\s*=\\s*["']?${host}`, 'loads a remote script from'],
    [`<iframe\\b[^>]*\\b(?:data-)?src\\s*=\\s*["']?${host}`, 'embeds a remote page from'],
    [`<(?:object|embed)\\b[^>]*\\b(?:data|src)\\s*=\\s*["']?${host}`, 'embeds remote content from'],
    [`<form\\b[^>]*\\baction\\s*=\\s*["']?${host}`, 'has a form that sends to'],
    [`<(?:button|input)\\b[^>]*\\bformaction\\s*=\\s*["']?${host}`, 'has a form button that sends to'],
    [`\\bimport\\s*(?:\\(\\s*|[\\w{}*,\\s]+\\bfrom\\s*)["'\`]${host}`, 'imports code from'],
    [`\\b(?:fetch|EventSource|WebSocket|sendBeacon|open|importScripts|Worker)\\s*\\(\\s*(?:["'\`][A-Z]+["'\`]\\s*,\\s*)?["'\`]${host}`, 'sends or fetches data to'],
    [`@import\\s+(?:url\\(\\s*)?["']?${host}`, 'imports a style sheet from'],
    [`<meta\\b[^>]*http-equiv\\s*=\\s*["']?refresh[^>]*url\\s*=\\s*${host}`, 'redirects to'],
    [`<link\\b[^>]*\\brel\\s*=\\s*["']?(?:stylesheet|preload|modulepreload|prefetch)[^>]*\\bhref\\s*=\\s*["']?${host}`, 'loads a remote file from']];
  for (const [src, what] of pats) for (const m of h.matchAll(new RegExp(src, 'gi'))) if (!FONT_HOSTS.test(m[1])) out.push({slide: '-', m: `the deck ${what} ${m[1]}`, fix: 'keep it only if the user asked for it; list it when you deliver'});
  // the second language: its words are HTML inside JSON, so read them decoded
  const l2 = (h.match(/<script\b[^>]*\bid\s*=\s*["']?kp-i18n\b[^>]*>([\s\S]*?)<\/script>/i) || [])[1];
  if (l2) { let D = null; try { D = JSON.parse(l2); } catch { out.push({slide: '-', m: 'the second language (kp-i18n) is not valid JSON', fix: 'fix the JSON; until then the deck has one language'}); }
    const say = (m, fix) => out.push({slide: '-', m, fix}), rh = new RegExp(`(?:\\b(?:data-src|srcset|src|href|poster|action|formaction|data)\\s*=|url\\()\\s*["']?${host}`, 'gi');
    const au = D && typeof D.audio === 'string' && new RegExp('^\\s*' + host, 'i').exec(D.audio); if (au) say(`the second language plays its voice from ${au[1]}`, 'keep the clips next to the deck');
    for (const t of Object.values(D?.text || {})) { for (const m of String(t).matchAll(rh)) say(`a translation links to or loads from ${m[1]}`, 'keep it only if the user asked for it; list it when you deliver');
      if (/<(?:script|iframe|object|embed|style|meta|link|base)\b|[\s\/"']on[a-z]+\s*=|javascript:/i.test(String(t))) say('a translation holds code or an embedded page: ' + String(t).slice(0, 60), 'translate words only'); } }
  if (/\bnew\s+(?:WebSocket|EventSource|Worker)\s*\(|\bXMLHttpRequest\b|\bfetch\s*\(\s*[^"'`\s)]/.test(h)) out.push({slide: '-', m: 'a deck script opens a connection to an address built at run time; the host cannot be read from the file', fix: 'read the script and confirm where it connects'});
  return out;
}
const MIN_PX = 28, MIN_SMALL = 20;   /* audience text 28px; kickers, sources, captions, chart and diagram labels 20px */

/* ---- static authoring checks, run once per deck in the page ---- */
async function authoring(layouts) {
  const out = [], warn = [];
  const slides = window.kp.slides;
  const name = e => { let t = e.tagName.toLowerCase(); if (e.className && typeof e.className === 'string' && e.className.trim()) t += '.' + e.className.trim().split(/\s+/)[0]; return t; };
  const words = t => t.trim().split(/\s+/).filter(Boolean).length;
  const imgLoaded = src => new Promise(res => { const im = new Image(); const t = setTimeout(() => res(false), 4000); im.onload = () => { clearTimeout(t); res(true); }; im.onerror = () => { clearTimeout(t); res(false); }; im.src = src; });
  // live pages open only while presenting, so no request shows them here: list each one
  for (const f of document.querySelectorAll('.kp-site[data-src]')) { const n = slides.findIndex(s => s.contains(f)) + 1 || '-'; let u = null; try { u = new URL(f.dataset.src, location.href); } catch {}
    if (u && /^https?:$/.test(u.protocol)) warn.push({slide: n, m: `shows a live page from ${u.host}`, fix: 'keep it only if the user asked for it; list it when you deliver'});
    if (f.dataset.allow) warn.push({slide: n, m: `gives the live page ${u ? u.host || 'next to the deck' : ''} permission for: ${f.dataset.allow}`, fix: 'remove data-allow unless the user asked for it'}); }
  const noNotes = [];
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i], n = i + 1, lay = s.dataset.layout, add = (el, m, fix) => out.push({slide: n, m: el + ' ' + m, fix});
    if (!lay) add('section', 'has no data-layout', 'add data-layout="bullets" (or another layout from README section 2)');
    else if (layouts && !layouts.includes(lay)) add(`data-layout="${lay}"`, 'is not a known layout', 'use one of: ' + layouts.join(', '));
    const hasTitle = [...s.querySelectorAll('h1,h2,blockquote,.big')].some(e => !e.closest('.notes') && e.textContent.trim());
    if (!hasTitle) add('slide', 'has no title (h1/h2, blockquote or .big)', 'start the slide with <h2>its one claim</h2>');
    for (const l of s.querySelectorAll('ul:not([class]),ol:not([class])')) {
      if (l.closest('.notes')) continue;
      const items = [...l.children].filter(c => c.tagName === 'LI');
      if (items.length > 6) add(name(l), `has ${items.length} bullets (max 6)`, 'cut to 5 or split into two slides');
      items.forEach((li, k) => { const w = words(li.textContent); if (w > 40) add('li #' + (k + 1), `has ${w} words (max 40)`, 'say the number, not the paragraph; move detail to the notes'); });
    }
    for (const im of s.querySelectorAll('img')) {
      const shown = im.getAttribute('src') || '';
      if (!im.hasAttribute('alt')) add(`img "${shown.slice(-30)}"`, 'has no alt attribute', 'add alt="what it shows" (alt="" if purely decorative)');
      if (!im.complete || !im.naturalWidth) { await new Promise(r => setTimeout(r, 150)); }
      if (!(im.complete && im.naturalWidth > 0) && !(window.__kpOffline && /^(https?:)?\/\//.test(shown))) add(`img "${shown.slice(-30)}"`, 'file did not load', 'check the path (relative to the deck) or remove the image');
    }
    if (s.dataset.bg && !(await imgLoaded(s.dataset.bg))) add(`data-bg="${s.dataset.bg.slice(-30)}"`, 'file did not load', 'check the path (relative to the deck)');
    for (const f of s.querySelectorAll('figure.chart, [data-chart]')) {
      const t = f.dataset.chart || 'column', v = f.dataset.values, tb = f.querySelector('table');
      if (!['column', 'bar', 'line'].includes(t)) add(`data-chart="${t}"`, 'is not a chart type', 'use column, bar or line');
      if (v != null) {
        const bad = v.split(',').map(p => p.trim()).filter(p => !/^[^:]+:\s*-?\d+(\.\d+)?$/.test(p));
        if (!v.trim() || bad.length) add('data-values', `is malformed${bad.length ? ' near "' + bad[0].slice(0, 20) + '"' : ''}`, 'write Label:number pairs separated by commas, e.g. Q1:12,Q2:18 (no semicolons, no units)');
      } else if (tb) {
        const rows = [...tb.rows]; const badc = rows.slice(1).flatMap(r => [...r.cells].slice(1)).find(c => !/\d/.test(c.textContent));
        if (rows.length < 2 || badc) add('chart table', 'has a non-numeric cell or no data rows', 'header row, label column, numbers in the rest');
      } else add('figure.chart', 'has no data-values and no table', 'add data-values="Q1:12,Q2:18" or a <table>');
    }
    if (![...s.querySelectorAll('.notes')].some(a => a.textContent.trim())) noNotes.push(n);
  }
  /* Arabic text whose font never loaded (offline, a pairing without Arabic, a typo): the browser draws it in a system face */
  await document.fonts.ready;
  const arFallback = new Map();
  const arabicFace = fam => [...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded' && /U\+(0-10FFFF|6[0-9A-F]{2}\b|06|0600)/i.test(f.unicodeRange));
  for (let i = 0; i < slides.length; i++) for (const e of slides[i].querySelectorAll('*')) {
    if (e.closest('.notes,.kp-foot,svg')) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && /[\u0600-\u06ff]/.test(n.nodeValue))) continue;
    const fam = getComputedStyle(e).fontFamily.split(',')[0].trim().replace(/["']/g, '');
    if (!arabicFace(fam)) { if (!arFallback.has(fam)) arFallback.set(fam, new Set()); arFallback.get(fam).add(i + 1); }
  }
  for (const [fam, ns] of arFallback) warn.push({slide: [...ns].slice(0, 8).join(', '), m: `Arabic text set in "${fam}" falls back to a system font (no loaded Arabic face)`, fix: 'pick an Arabic pairing (kufi-fustat, noto-arabic, cairo, tajawal, amiri, messiri) and embed it: add-look.mjs deck.html --fonts kufi-fustat --embed'});
  if (noNotes.length) warn.push({slide: noNotes.length > 8 ? noNotes.slice(0, 8).join(', ') + ` ... (${noNotes.length} total)` : noNotes.join(', '), m: 'no speaker notes', fix: 'add <aside class="notes"><p>what to say</p></aside>'});
  return {out, warn};
}

/* ---- runs inside the page, once per slide ---- */
function inPage([i, [MIN_PX, MIN_SMALL]]) {
  const s = window.kp.slides[i], out = [];
  const px = c => { const k = document.createElement('canvas'); k.width = k.height = 1; const x = k.getContext('2d', {willReadFrequently: true}); x.clearRect(0, 0, 1, 1); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const over = (f, b) => [0, 1, 2].map(k => f[k] * f[3] + b[k] * (1 - f[3])).concat(1);
  const name = e => { let t = e.tagName.toLowerCase(); if (e.className && typeof e.className === 'string') t += '.' + e.className.trim().split(/\s+/)[0]; const tx = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28); return tx ? `${t} "${tx}"` : t; };
  const vis = e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  const skip = e => e.closest('.kp-foot,.notes,.sr-only,[data-bleed],.bleed,.num,.kp-ink');
  const fit = +(s.style.getPropertyValue('--fit') || 1);
  const sev = (m, fix) => out.push({m, fix});
  const hasBleedImg = !!s.querySelector('.bleed');
  for (const e of s.querySelectorAll('*')) {
    if (skip(e) || !vis(e)) continue;
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    const box = own || /^(IMG|SVG|FIGURE|PRE|TABLE|UL|OL)$/i.test(e.tagName) && !e.closest('svg');
    const r = e.getBoundingClientRect();
    if (box && !e.closest('svg') || (own && e.closest('svg'))) {
      if (r.left < -1 || r.top < -1 || r.right > 1921 || r.bottom > 1081) sev(`${name(e)} runs off the slide`, 'shorten the text or split the slide');
      else if (r.left < 119 || r.right > 1801 || r.top < 95 || r.bottom > 985) sev(`${name(e)} leaves the safe area (x ${Math.round(r.left)}-${Math.round(r.right)}, y ${Math.round(r.top)}-${Math.round(r.bottom)})${fit < 1 ? ` after auto-fit ${fit}` : ''}`, 'shorten the text, drop an item, or use data-fit="off" with a smaller layout');
    }
    if (own) {
      const cs = getComputedStyle(e), fs = parseFloat(cs.fontSize);
      if (!e.closest('svg') && cs.display !== 'inline' && e.scrollWidth > e.clientWidth + 2 && cs.overflowX === 'visible') sev(`${name(e)} text is wider than its box (${e.scrollWidth} > ${e.clientWidth}px)`, 'shorten the word or text, or give the layout fewer columns');
      const small = e.closest('svg,figcaption,.label,.src,small,.legend,th,.chip,.meta') || /^(SMALL|FIGCAPTION|TIME)$/.test(e.tagName), floor = small ? MIN_SMALL : MIN_PX;
      if (fs < floor - .05) sev(`${name(e)} text is ${fs.toFixed(1)}px (min ${floor}px)`, `raise font-size to ${floor}px or more (remove any inline font-size; cut words if it then overflows)`);
      const svgHost = e.closest('svg'), svgText = e instanceof SVGElement ? svgHost : null; const fg0 = svgText ? cs.fill : cs.color; // HTML inside a foreignObject uses color
      let clipCols = null;
      if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || (cs.color === 'rgba(0, 0, 0, 0)' && !svgText)) {
        if (cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') clipCols = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) || []); else continue; }
      let f = clipCols && clipCols.length ? px(clipCols[0]) : px(fg0), bg = [255, 255, 255, 1], stack = [], skipC = false, op = 1;
      for (let a = e === null ? null : (clipCols ? e.parentElement : e); a && a !== document.documentElement; a = a.parentElement) {
        const c = getComputedStyle(a); op *= +c.opacity;
        if (c.backgroundImage !== 'none' && c.backgroundClip !== 'text' && !/gradient/.test(c.backgroundImage) ) { skipC = true; break; }
        if (/gradient/.test(c.backgroundImage) && c.webkitBackgroundClip !== 'text') { skipC = true; break; }
        const b = px(c.backgroundColor); if (b[3] > 0) { stack.push(b); if (b[3] >= 1) break; }
        if (a === s) break;
      }
      if (hasBleedImg && s.dataset.layout === 'full-bleed') skipC = true;
      if (skipC) continue;
      bg = stack.reduceRight((acc, b) => over(b, acc), [255, 255, 255, 1]);
      if (svgHost) { // text inside an SVG on a filled shape (a heatmap cell, a bar, a box): that shape is the background
        const tr = svgText ? e.getBoundingClientRect() : (() => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); })(), cx = tr.left + tr.width / 2, cy = tr.top + tr.height / 2;
        const inside = x => { try { const m = x.getScreenCTM(); if (!m || !x.isPointInFill) return true; return x.isPointInFill(new DOMPoint(cx, cy).matrixTransform(m.inverse())); } catch (er) { return true; } };
        const filled = x => { const c = getComputedStyle(x); return c.fill !== 'none' && px(c.fill)[3] > 0 && +c.opacity > 0 && +c.fillOpacity > 0; };
        const hit = [...svgHost.querySelectorAll('rect,circle,ellipse,polygon,path')].filter(x => x.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING).reverse().find(x => { const r = x.getBoundingClientRect(); return r.width > tr.width && r.height > tr.height * .8 && cx > r.left && cx < r.right && cy > r.top && cy < r.bottom && filled(x) && inside(x); });
        if (hit) { const hc = getComputedStyle(hit), hf = px(hc.fill); if (hf[3] > 0 && hc.fill !== 'none') { const a = hf[3] * (+hc.fillOpacity || 1) * (+hc.opacity || 1); if (a > 0) bg = over([hf[0], hf[1], hf[2], a], bg); } } }
      if (svgText && /^stroke/.test(cs.paintOrder) && parseFloat(cs.strokeWidth) >= 4 && cs.stroke !== 'none') { const hs = px(cs.stroke); if (hs[3] >= 1) bg = hs; } // a halo behind the text is its background
      if (op < 1) f = [f[0], f[1], f[2], f[3] * op];
      const L2 = lum(bg); let ratio = 99; for (const col of (clipCols && clipCols.length ? clipCols : [fg0])) { let ff = px(col); if (op < 1) ff = [ff[0], ff[1], ff[2], ff[3] * op]; const L1 = lum(over(ff, bg)); ratio = Math.min(ratio, (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05)); }
      if (ratio < 4.5) sev(`${name(e)} contrast ${ratio.toFixed(2)}:1 (need 4.5)`, 'use --ink/--ink2, or darken --brand-text for this theme');
    }
  }
  if (s.scrollHeight > 1081 || s.scrollWidth > 1921) sev(`slide content scrolls (${s.scrollWidth}x${s.scrollHeight})`, 'shorten the content');

  /* text that holds its own words: the boxes the next three checks look at */
  const texts = [...s.querySelectorAll('*')].filter(e => !skip(e) && vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()));
  const ownText = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('').replace(/\s+/g, ' ').trim();

  /* PLAN.md field labels copied onto the slide ("Fence: gain does not add energy") */
  const PLAN_LABEL = /^(promise|fence|thesis|signpost|contribution|role|claim|backup)\s*:/i;
  for (const e of texts) if (PLAN_LABEL.test(ownText(e))) sev(`${name(e)} starts with a PLAN.md label`, 'delete the label: the outline\'s roles are for planning, the audience sees only the point');

  /* text drawn on top of other text (an eyebrow under the title, timeline columns running into each other) */
  const boxes = [];
  for (const e of texts) {
    let rs;
    if (e.closest('svg')) rs = [e.getBoundingClientRect()];
    else rs = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()).flatMap(n => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; });
    for (const r of rs) if (r.width > 2 && r.height > 2) { const dy = r.height * .2; boxes.push({e, l: r.left + 2, r: r.right - 2, t: r.top + dy, b: r.bottom - dy}); }
  }
  const seenPair = new Set();
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
    const A = boxes[a], B = boxes[b];
    if (A.e === B.e || A.e.contains(B.e) || B.e.contains(A.e)) continue;
    if (Math.min(A.r, B.r) - Math.max(A.l, B.l) <= 0 || Math.min(A.b, B.b) - Math.max(A.t, B.t) <= 0) continue;
    const k = [A.e, B.e].map(name).join('|'); if (seenPair.has(k)) continue; seenPair.add(k);
    sev(`${name(A.e)} overlaps ${name(B.e)}`, 'give them room: shorten the text, use fewer columns, or move the label above the title in .label');
  }

  /* combining marks the font cannot place (x + U+0304 drawn beside the x instead of above it) */
  const MARK = /[\u0300-\u036f\u20d0-\u20ff]/;
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300; const cx = cv.getContext('2d', {willReadFrequently: true});
  const ink = (txt, font) => { cx.clearRect(0, 0, 400, 300); cx.font = font; cx.fillStyle = '#000'; cx.fillText(txt, 100, 200); return cx.getImageData(0, 0, 400, 300).data; };
  const tested = new Map();
  for (const e of texts) {
    const t = ownText(e); if (!MARK.test(t)) continue;
    const cs = getComputedStyle(e), font = `${cs.fontStyle} ${cs.fontWeight} 120px ${cs.fontFamily}`;
    for (const m of t.matchAll(/(\P{M})([\u0300-\u036f\u20d0-\u20ff]+)/gu)) {
      const key = font + m[0];
      if (!tested.has(key)) {
        const base = ink(m[1], font), both = ink(m[0], font);
        let x0 = 1e9, x1 = -1, mx = 0, mn = 0;
        for (let p = 3; p < base.length; p += 4) { const x = ((p - 3) / 4) % 400; if (base[p] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } else if (both[p] > 60) { mx += x; mn++; } }
        const w = Math.max(1, x1 - x0), c = mn ? mx / mn : 0;
        tested.set(key, !mn ? 'missing' : (c < x0 - .15 * w || c > x1 + .15 * w) ? 'beside' : '');
      }
      const bad = tested.get(key);
      if (bad) sev(`${name(e)} "${m[0]}": the font draws the combining mark ${bad === 'missing' ? 'not at all' : 'beside the letter, not over it'}`, `write the symbol another way: a precomposed letter if one exists, <span style="text-decoration:overline">${m[1]}</span>, or MathML <mover><mi>${m[1]}</mi><mo>&#175;</mo></mover>; or use a font with mark positioning`);
    }
  }
  return out;
}

/* ---- --phone: the deck on phone screens (touch, DPR 3), upright and sideways ---- */
const PHONES = [['phone upright', 390, 844], ['phone sideways', 844, 390], ['small phone sideways', 667, 375]];
function phonePage([i, W, H]) {
  const out = [], warn = [], s = window.kp.slides[i], sr = s.getBoundingClientRect(), de = document.documentElement;
  const vis = e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0 && r.width > 0 && r.height > 0; };
  const name = e => { const tx = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24); return e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : '') + (tx ? ` "${tx}"` : ''); };
  if (i === 0) {
    if (innerWidth > W + 1 || de.scrollWidth > W + 1) out.push({m: `the page is ${Math.max(innerWidth, de.scrollWidth)}px wide on a ${W}px screen: the phone zooms out and the slide leaves the screen`, fix: 'something outside the stage is wider than the screen: keep extra elements inside a slide, or position:fixed'});
    if (de.scrollHeight > H + 1) out.push({m: `the page scrolls vertically (${de.scrollHeight}px on a ${H}px screen)`, fix: 'remove content placed outside the deck, or make it position:fixed'});
    for (const b of document.querySelectorAll('.kp-ui button, .kp-sound button')) {
      if (!vis(b)) continue; const r = b.getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push({m: `control ${name(b)} is off the screen`, fix: 'engine bug: the toolbar must fit the phone'});
      else if (r.width < 24 || r.height < 24) out.push({m: `control ${name(b)} is ${Math.round(r.width)}x${Math.round(r.height)}px, too small to tap (min 24px)`, fix: 'engine bug: tap targets need 24px or more'});
    }
  }
  if (i === 0 && (sr.left < -1 || sr.top < -1 || sr.right > W + 1 || sr.bottom > H + 1)) out.push({m: `the slide (${Math.round(sr.width)}x${Math.round(sr.height)}) does not fit the ${W}x${H} screen`, fix: 'an older engine: node scripts/upgrade.mjs deck.html'});
  const k = sr.width / 1920;
  /* things inside the slide that escape the screen, or that a finger cannot use */
  for (const e of s.querySelectorAll('*')) {
    if (e.closest('.notes,.sr-only') || !vis(e)) continue;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (cs.position === 'fixed') out.push({m: `${name(e)} is position:fixed inside a slide: on a phone it sits outside the scaled slide`, fix: 'use position:absolute inside the slide'});
    if (/^(IFRAME|VIDEO|CANVAS|IMG|TABLE|PRE)$/.test(e.tagName) && (r.right > W + 1 || r.left < -1)) out.push({m: `${name(e)} runs off a ${W}px phone screen`, fix: 'size it in slide pixels (it scales with the slide), not in vw or a fixed width outside the stage'});
    if (W > H && e.matches('.bx-ui :is(button,input,select,textarea,a,[role=button],[tabindex])') && (r.width < 24 || r.height < 24)) warn.push({m: `demo control ${name(e)} is ${Math.round(r.width)}x${Math.round(r.height)}px on this phone, hard to tap (24px or more)`, fix: `make it at least ${Math.ceil(24 / k)}px in slide pixels`});
    if (e.matches('.bx-ui *') && cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2) warn.push({m: `demo area ${name(e)} scrolls sideways, which fights the deck's swipe`, fix: 'fit the content to its box'});
  }
  /* the toolbar drawn over the slide's text while it is shown (sideways phones: the slide fills the height) */
  const ui = document.querySelector('.kp-ui');
  if (ui && vis(ui) && W / H > 1.8) { const u = ui.getBoundingClientRect(); // a 16:9 screen has no letterbox: the bar must overlay and hides when idle
    for (const e of s.querySelectorAll('h1,h2,h3,p,li,figcaption,td,th,.big,blockquote')) { if (e.closest('.notes,.kp-foot') || !vis(e)) continue; const r = e.getBoundingClientRect();
      if (Math.min(r.right, u.right) - Math.max(r.left, u.left) > 4 && Math.min(r.bottom, u.bottom) - Math.max(r.top, u.top) > 4) { warn.push({m: `the toolbar covers ${name(e)} while it is shown (it hides after a few seconds)`, fix: 'keep text out of the bottom 12% of the slide centre, or accept it'}); break; } } }
  return {out, warn, k};
}
/* memory the deck holds itself on this slide: every canvas in the page, and the decoded pictures of this slide and the next (4 bytes a pixel). iPhones close a page that holds too much. */
const MAX_MB = 50;
function heldMB(i) { let n = 0; for (const c of document.querySelectorAll('canvas')) n += c.width * c.height; const px = {};
  for (const s of [window.kp.slides[i], window.kp.slides[i + 1]]) if (s) for (const im of s.querySelectorAll('img')) if (im.naturalWidth) px[im.currentSrc] = im.naturalWidth * im.naturalHeight;
  return {mb: Math.round((n + Object.values(px).reduce((a, b) => a + b, 0)) * 4 / 1e6), canvases: document.querySelectorAll('canvas').length}; }
async function phoneRun(abs) {
  let bad = 0;
  for (const [label, W, H] of PHONES) {
    const ctx = await newContext({viewport: {width: W, height: H}, deviceScaleFactor: 3, isMobile: true, hasTouch: true});
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(deckURL(abs)); await page.waitForFunction(() => window.kp && window.kp.ready, null, {timeout: 15000}); await page.waitForTimeout(150);
    const n = await page.evaluate(() => window.kp.count), issues = [], warns = []; let k = 1, top = 0;
    for (let i = 0; i < n; i++) {
      await page.evaluate(i => { window.kp.showAll(i); document.documentElement.classList.remove('kp-idle', 'kp-clean'); }, i); await page.waitForTimeout(30);
      const r = await page.evaluate(phonePage, [i, W, H]); k = r.k;
      const h = await page.evaluate(heldMB, i); top = Math.max(top, h.mb);
      if (h.mb > MAX_MB) issues.push({slide: i + 1, m: `the page holds ${h.mb} MB of canvases (${h.canvases}) and pictures; an iPhone may close it (at most ${MAX_MB})`, fix: 'give a canvas its size only while its slide is on screen, and make pictures smaller (publish-deck, references/sharing.md)'});
      r.out.forEach(x => issues.push({slide: i + 1, ...x})); r.warn.forEach(x => warns.push({slide: i + 1, ...x}));
    }
    if (H > W) { const hint = await page.evaluate(() => getComputedStyle(document.body, '::after').content); if (!hint || hint === 'none') warns.push({slide: '-', m: 'no "turn your phone sideways" hint: this deck has an older engine', fix: 'node scripts/upgrade.mjs deck.html'}); }
    errs.forEach(e => issues.push({slide: 0, m: 'console error on a phone: ' + e.slice(0, 160), fix: 'fix the script error'}));
    bad += issues.length;
    console.log(`${issues.length ? 'FAIL' : 'ok  '} ${path.basename(abs)} [${label} ${W}x${H}]: slide at ${Math.round(k * 100)}%, ${MIN_PX}px text reads as ${(MIN_PX * k).toFixed(1)}px; holds ${top} MB; ${issues.length} issue${issues.length === 1 ? '' : 's'}`);
    dedupe(warns).slice(0, 12).forEach(w => console.log(`  warn  slide ${w.slide}: ${w.m}\n           fix: ${w.fix}`));
    dedupe(issues).slice(0, 30).forEach(x => console.log(`  slide ${x.slide || '-'}: ${x.m}\n           fix: ${x.fix}`));
    await ctx.close();
  }
  return bad;
}

/* --pdf / --pptx: export after the checks. PDF uses the deck's own print styles (one 1920x1080 page per slide, every build shown);
   PPTX holds one picture per slide (builds shown, toolbar hidden) with the speaker notes as PowerPoint notes. */
async function wait3d(page) { // 3D decks: wait for the still pictures (they are redrawn after a theme change), then report failures
  const has = await page.evaluate(() => !!document.querySelector('.kp-3d')); if (!has) return [];
  if (!await page.evaluate(() => !!document.getElementById('kp-three-core'))) return [{slide: '-', m: '3D figure (.kp-3d) but three.js is not in the deck', fix: 'node scripts/add-3d.mjs deck.html'}];
  await page.waitForTimeout(200); await page.waitForFunction(() => window.kp3d && window.kp3d.ready, null, {timeout: 20000}).catch(() => {});
  return page.evaluate(() => { const out = (window.kp3d?.errors || []).map(e => ({slide: '-', m: '3D scene failed: ' + e, fix: 'check data-scene and its data-* values; WebGL must be available'}));
    [...document.querySelectorAll('.deck > .slide')].forEach((s, i) => s.querySelectorAll('.kp-3d').forEach(f => { const im = f.querySelector('.kp-3d-poster');
      if (!im || !/^data:image/.test(im.getAttribute('src') || '')) out.push({slide: i + 1, m: `3D scene "${f.dataset.scene || '?'}" has no still picture (did not render)`, fix: 'check the console for WebGL errors; print and thumbnails need the still'});
      if (!f.getAttribute('aria-label')) out.push({slide: i + 1, m: `3D scene "${f.dataset.scene || '?'}" has no aria-label`, fix: 'describe what the scene shows in aria-label (it is the alt text of the still picture)'}); }));
    return out; });
}

/* Figure JSON is read by the HTML parser before JSON.parse sees it: a raw < can end the script (</script>) or open a comment
   (<!--) and turn data from source material into markup. The runtime and the editor write < as \u003c; hand-written JSON must too. */
function figScan(abs, inert) { // inert: each board or plot's JSON text, in order, from a parse of the file with scripting off
  const h = fs.readFileSync(abs, 'utf8'), out = [], body = (h.split('<!-- SLIDES:START -->')[1] || h).split('<!-- SLIDES:END -->')[0];
  const TAG = `(?:[^>"']|"[^"]*"|'[^']*')*`; // quote-aware: a > inside an attribute value does not end the tag
  const attrs = t => { // attribute by attribute, as the HTML tokenizer reads them; the first of a repeated name wins
    const out = {}, re = /[\s\/]*([^\s"'>\/=][^\s"'>\/=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/gy; re.lastIndex = t.match(/^<[a-z]+/i)[0].length; let m;
    while (re.lastIndex < t.length && (m = re.exec(t))) { const k = m[1].toLowerCase(); if (!(k in out)) out[k] = m[2] ?? m[3] ?? m[4] ?? ''; }
    return out; };
  const isFig = t => /(?:^|[\t\n\f\r ])kp-(?:board|plot)(?:[\t\n\f\r ]|$)/.test(attrs(t).class || '');
  const seen = [];
  // The whole figure is read, not up to the first </script: the only markup allowed is one script open tag, its one
  // closing tag and an optional figcaption after it. Anything else (a second script, a comment) fails, and the data must
  // parse as JSON here, in Node, not only in the page.
  for (const m of body.matchAll(new RegExp(`<figure\\b${TAG}>`, 'gi'))) {
    if (!isFig(m[0])) continue; const k = seen.push(null) - 1;
    const from = m.index + m[0].length, close = body.toLowerCase().indexOf('</figure', from), inner = body.slice(from, close < 0 ? undefined : close);
    const p = inner.match(new RegExp(`^\\s*<script\\s+type\\s*=\\s*(["']?)application/json\\1\\s*>([\\s\\S]*)</script\\s*>\\s*(?:<figcaption\\b${TAG}>[^<]*</figcaption>\\s*)?$`, 'i'));
    const bad = msg => out.push({slide: '-', m: msg, fix: 'write every < inside figure JSON as \\u003c; a figure holds only its JSON script (and a plain figcaption)'});
    if (!p) { bad('a board or plot figure holds markup other than its JSON script: ' + JSON.stringify(inner.trim().slice(0, 60))); continue; }
    if (p[2].includes('<')) { bad('figure JSON contains a raw "<" (it can end the script or start a comment): ' + JSON.stringify(p[2].slice(p[2].indexOf('<'), p[2].indexOf('<') + 24))); continue; }
    seen[k] = p[2];
    try { JSON.parse(p[2]); } catch (e) { bad('figure JSON is not valid: ' + e.message.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').slice(0, 120)); }
  }
  // fail closed: every board or plot the browser built must have been read here
  // fail closed: figure by figure, what this scan read must be what the HTML parser builds from the same file
  const same = inert.length === seen.length && inert.every((t, i) => seen[i] === null || t === seen[i]);
  if (!same) out.push({slide: '-', m: `the file's ${inert.length} board or plot figures do not match the ${seen.length} read from its text`, fix: 'write each figure as <figure class="... kp-board|kp-plot"> with plain attributes and only its JSON script inside'});
  return out;
}
async function checkFigs(page) { // boards and plots (add-figures.mjs): the runtime is there, the data parsed, every figure drew and is labelled
  return page.evaluate(() => { const out = [], figs = [...document.querySelectorAll('.deck > .slide :is(figure.kp-board,figure.kp-plot)')]; if (!figs.length) return out;
    if (!window.kpFig) return [{slide: '-', m: 'board or plot figure but the figure runtime is not in the deck', fix: 'node scripts/add-figures.mjs deck.html'}];
    figs.forEach(f => { const i = [...document.querySelectorAll('.deck > .slide')].indexOf(f.closest('.slide')) + 1, kind = f.classList.contains('kp-board') ? 'board' : 'plot';
      const err = f.querySelector(':scope > .kf-err'); if (err) out.push({slide: i, m: `${kind}: ${err.textContent.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').slice(0, 300)}`, fix: 'fix the JSON inside the figure\'s script element'});
      else if (![...f.querySelectorAll('svg')].some(v => !v.closest('.kf-edit'))) out.push({slide: i, m: `${kind} did not draw`, fix: 'check the console and the figure\'s JSON'});
      if (!f.getAttribute('aria-label')) out.push({slide: i, m: `${kind} has no aria-label`, fix: 'describe what the figure shows in aria-label'}); });
    return out; });
}

async function exportRun(abs) {
  const out = (o, ext) => files.length > 1 ? path.join(o.endsWith(ext) ? path.dirname(o) : o, path.basename(abs, '.html') + ext) : o;
  const page = await newPage({viewport: {width: 1920, height: 1080}});
  await page.goto(deckURL(abs)); await page.waitForFunction(() => window.kp && window.kp.ready, null, {timeout: 15000});
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); await wait3d(page);
  if (pdfOut) {
    const f = out(pdfOut, '.pdf'); fs.mkdirSync(path.dirname(path.resolve(f)), {recursive: true});
    await page.emulateMedia({media: 'print'}); await page.pdf({path: f, printBackground: true, preferCSSPageSize: true}); await page.emulateMedia({media: 'screen'});
    console.log(`pdf  ${f} (${(fs.statSync(f).size / 1024 / 1024).toFixed(1)} MB)`);
  }
  if (pptxOut) {
    let mod; for (const p of ['./tools/pptx.mjs', './pptx.mjs']) { const u = new URL(p, import.meta.url); if (fs.existsSync(u)) { mod = await import(u.href); break; } }
    if (!mod) { console.error('pptx.mjs not found next to check.mjs'); return 1; }
    await page.addStyleTag({content: '.kp-ui,.kp-pen,.kp-set,.kp-toast,.kp-hint,.kp-progress{display:none!important}'});
    const n = await page.evaluate(() => window.kp.count), slides = [];
    for (let i = 0; i < n; i++) {
      await page.evaluate(i => window.kp.showAll(i), i); await page.waitForTimeout(60);
      const meta = await page.evaluate(i => { const s = document.querySelectorAll('.deck > .slide')[i]; const t = s.querySelector('h1,h2,blockquote,.big'); return {title: t ? t.textContent.trim().replace(/\s+/g, ' ') : '', notes: [...s.querySelectorAll('.notes p, .notes li')].map(p => p.textContent.trim().replace(/\s+/g, ' ')).join('\n') || (s.querySelector('.notes')?.textContent || '').trim()}; }, i);
      slides.push({png: await page.screenshot({type: 'png'}), ...meta});
    }
    const f = out(pptxOut, '.pptx'); fs.mkdirSync(path.dirname(path.resolve(f)), {recursive: true});
    const r = mod.writePptx(f, slides, {title: await page.title()});
    console.log(`pptx ${f} (${r.slides} slides with notes, ${(r.bytes / 1024 / 1024).toFixed(1)} MB; slides are pictures: edit the HTML, not the PPTX)`);
  }
  await page.close(); return 0;
}

function dedupe(list) { const seen = new Map(); for (const x of list.sort((a, b) => a.slide - b.slide)) { const k = x.slide + '|' + x.m.replace(/"[^"]*"/, ''); if (seen.has(k)) seen.get(k).n++; else seen.set(k, {...x, n: 1}); } return [...seen.values()].map(x => x.n > 1 ? {...x, m: x.m + ` (x${x.n})`} : x); }
let failed = 0, total = 0;
for (const file of files) {
  const abs = path.resolve(file); REMOTE.clear();
  const themeList = flag('--themes') ? await (async () => { const pg = await newPage(); await pg.goto(deckURL(abs)); await pg.waitForFunction(() => window.kp && window.kp.ready); const l = await pg.evaluate(() => window.kp.themes); await pg.close(); return l; })() : [null];
  let firstRun = true;
  for (const theme of themeList) {
    const t0 = Date.now(), page = await newPage({viewport: {width: 1920, height: 1080}});
    const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_INTERNET|ERR_NAME|Failed to load resource/.test(m.text() + (m.location()?.url || ''))) errs.push(m.text()); });
    await page.goto(deckURL(abs)); await page.waitForFunction(() => window.kp && window.kp.ready, null, {timeout: 15000});
    if (theme) { await page.evaluate(t => window.kp.applyLook(t, document.documentElement.getAttribute('data-fonts'), false), theme); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => { document.querySelectorAll('.chart').length; window.kp.refit(); }); }
    await page.evaluate(() => document.documentElement.classList.add('kp-idle')); const n = await page.evaluate(() => window.kp.count); const issues = [], warns = [];
    if (lang2) { const m = await page.evaluate(l => !window.kp.i18n || window.kp.i18n.lang() !== l ? null : window.kp.i18n.missing, lang2);
      if (!m) issues.push({m: `the deck has no second language "${lang2}"`, fix: 'add <script type="application/json" id="kp-i18n">{"lang":"' + lang2 + '", ...}</script> (manual section 9a)'});
      else m.forEach(x => { const [, n, t] = x.match(/^slide (\d+): ([\s\S]*)$/); warns.push({slide: +n, m: `not translated: "${t}"`, fix: 'add it to "text" in kp-i18n, spelled as in the HTML, or mark it data-i18n="off"'}); }); }
    issues.push(...await wait3d(page)); issues.push(...await checkFigs(page));
    if (firstRun) { firstRun = false; const a = await page.evaluate(authoring, LAYOUTS); issues.push(...a.out, ...figScan(abs, await page.evaluate(raw => [...new DOMParser().parseFromString(raw, 'text/html').querySelectorAll('.deck > .slide :is(figure.kp-board,figure.kp-plot)')].map(f => { const s = f.querySelector(':scope > script[type="application/json"]'); return s ? s.textContent : ''; }), fs.readFileSync(abs, 'utf8')))); warns.push(...a.warn, ...remoteScan(abs)); if (!LAYOUTS) warns.push({slide: '-', m: 'template.html not found next to check.mjs, layout names not verified', fix: 'keep check.mjs beside template.html'}); }
    if (shotsDir) await page.addStyleTag({content: '.kp-ui,.kp-pen,.kp-set,.kp-toast,.kp-hint{display:none!important}'});
    if (wantOutline) { console.log(`outline of ${path.basename(file)}:`); (await page.evaluate(() => window.kp.outline())).forEach(r => console.log(`  ${r.level ? '   ' : ''}${String(r.n).padStart(2)}. ${r.title}  [${r.layout}${r.builds ? ', ' + r.builds + ' builds' : ''}${r.magic ? ', magic' : ''}${r.notes ? '' : ', NO NOTES'}]`)); }
    if (planFor(abs) && theme === themeList[0]) { const p = await comparePlan(page, planFor(abs)); issues.push(...p.out); warns.push(...p.warn); }
    for (let i = 0; i < n; i++) {
      await page.evaluate(i => window.kp.showAll(i), i); await page.waitForTimeout(40);
      const r = await page.evaluate(inPage, [i, [MIN_PX, MIN_SMALL]]); r.forEach(x => issues.push({slide: i + 1, ...x}));
      if (shotsDir) { fs.mkdirSync(shotsDir, {recursive: true}); await page.screenshot({path: path.join(shotsDir, `${path.basename(file, '.html')}${theme ? '-' + theme : ''}-${String(i + 1).padStart(2, '0')}.png`)}); }
    }
    errs.forEach(e => issues.push({slide: 0, m: 'console error: ' + e.slice(0, 160), fix: 'fix the script error'}));
    if (theme === themeList[0] && REMOTE.size) warns.push({slide: '-', m: `${offline ? 'blocked requests' : 'the deck contacted'} ${[...REMOTE].join(', ')}`, fix: 'remote content loads only online; check each host is expected'});
    total += n; failed += issues.length;
    console.log(`${issues.length ? 'FAIL' : 'ok  '} ${path.basename(file)}${theme ? ' [' + theme + ']' : ''}: ${n} slides, ${issues.length} issue${issues.length === 1 ? '' : 's'} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    warns.forEach(w => console.log(`  warn  slide ${w.slide}: ${w.m}\n           fix: ${w.fix}`));
    dedupe(issues).slice(0, 40).forEach(x => console.log(`  slide ${x.slide || '-'}: ${x.m}\n           fix: ${x.fix}`));
    if (issues.length > 40) console.log(`  ... ${issues.length - 40} more`);
    await page.close();
  }
  if (flag('--phone')) failed += await phoneRun(abs);
  if (pdfOut || pptxOut) failed += await exportRun(abs);
}
await browser.close();
process.exit(failed ? 1 : 0);
