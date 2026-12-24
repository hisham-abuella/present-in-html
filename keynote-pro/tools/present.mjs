#!/usr/bin/env node
/* Opens a deck from a small web server on this computer, for what a double-clicked file cannot always do: the camera without
   asking each time, live pages on slides, jumping inside a recording. No dependencies.
   Usage: node tools/present.mjs deck.html [--port N] [--pages] [--allow-data] [--no-open]      Ctrl+C stops it.
   Only this computer can reach it (127.0.0.1). It serves the deck and the picture, sound, video, font, style and script files in
   its folder, never hidden files, links that leave the folder, or folder listings. Other .html pages need --pages; .json and .pdf
   need --allow-data. Each deck gets its own port, because the browser remembers the camera permission per address: one deck's
   permission is not passed to the next. Present only decks you trust. It stops by itself after 8 hours without a request. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const args = process.argv.slice(2), at = args.indexOf('--port');
const deck = args.find((a, i) => /\.html?$/i.test(a) && args[i - 1] !== '--port');
const main = deck && fs.existsSync(deck) ? fs.realpathSync(deck) : '', port = at > -1 ? +args[at + 1] : 20000 + crypto.createHash('sha256').update(main).digest().readUInt32BE(0) % 10000;
if (!main || !Number.isInteger(port) || port < 1024 || port > 65535) { console.error('usage: node present.mjs deck.html [--port N] [--pages] [--allow-data] [--no-open]'); process.exit(2); }
const root = path.dirname(main);
const TYPE = {html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', pdf: 'application/pdf', glb: 'model/gltf-binary', vtt: 'text/vtt'};
if (!args.includes('--allow-data')) { delete TYPE.json; delete TYPE.pdf; }
const pages = args.includes('--pages'), SAFE = {'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache'};
const find = url => { // the file for an address, or null
  let p; try { p = decodeURIComponent(new URL(url, 'http://x').pathname); } catch { return null; }
  if (p.includes('\0') || p.split(/[\\/]/).some(x => x.startsWith('.'))) return null;
  let f = path.join(root, p); try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); f = fs.realpathSync(f); } catch { return null; }
  return f.startsWith(root + path.sep) && !path.relative(root, f).split(path.sep).some(x => x.startsWith('.')) && TYPE[path.extname(f).slice(1).toLowerCase()] && (pages || f === main || !/\.html?$/i.test(f)) ? f : null; };
let idle; const awake = () => { clearTimeout(idle); idle = setTimeout(() => { console.log('Stopped after 8 hours without a request.'); process.exit(0); }, 8 * 3600e3); };
const server = http.createServer((q, a) => { awake();
  const host = (q.headers.host || '').replace(/:\d+$/, ''); let n = 0, f = ['127.0.0.1', 'localhost'].includes(host) && ['GET', 'HEAD'].includes(q.method) ? find(q.url) : null;
  if (f) try { n = fs.statSync(f).size; } catch { f = null; } // removed a moment ago
  if (!f) { a.writeHead(404, {'Content-Type': 'text/plain', ...SAFE}); return a.end('Not found'); }
  const h = {'Content-Type': TYPE[path.extname(f).slice(1).toLowerCase()], 'Accept-Ranges': 'bytes', ...SAFE}, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || '');
  let from = 0, to = n - 1, code = 200;
  if (m) { from = +m[1]; to = Math.min(m[2] ? +m[2] : n - 1, n - 1); if (from > to) { a.writeHead(416, {'Content-Range': `bytes */${n}`, ...SAFE}); return a.end(); } code = 206; h['Content-Range'] = `bytes ${from}-${to}/${n}`; }
  h['Content-Length'] = n ? to - from + 1 : 0; a.writeHead(code, h); if (q.method === 'HEAD' || !n) return a.end();
  fs.createReadStream(f, {start: from, end: to}).on('error', () => a.destroy()).pipe(a); });
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `port ${port} is busy: try --port ${port + 1}` : e.message); process.exit(1); });
server.listen(port, '127.0.0.1', () => { awake(); const url = `http://127.0.0.1:${port}/${encodeURIComponent(path.basename(main))}`; console.log(`Presenting at ${url}\nFiles come from ${root}\nKeep this window open. Ctrl+C stops it.`);
  if (!args.includes('--no-open')) { const [c, v] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['explorer', [url]] : ['xdg-open', [url]]; spawn(c, v, {stdio: 'ignore', detached: true}).on('error', () => {}).unref(); } });
