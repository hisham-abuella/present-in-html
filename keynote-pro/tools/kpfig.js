/* kpfig: figures you can edit while you present (inlined by tools/add-figures.mjs; our own code, no dependencies).
   Each figure keeps its data as JSON in a child script element of type application/json, so Claude writes it and the
   engine draws it: figure.dg.kp-board holds {"nodes":[...],"edges":[...]}, figure.kp-plot holds {"type":"line",...}
   (README, Boards and plots, shows the full markup).
   Show it as it is, or press D (or the pencil on the figure) to edit it live: Done or Esc closes. Live edits stay in this
   browser (localStorage) until Reset; editor.html writes them back into the file. A figure with data-edit="off" is never editable.
   Runs before the engine, so data-build / data-order groups drawn here take part in the slide's click steps. */
(function () {
'use strict';
var root = document.documentElement;
var NS = 'http://www.w3.org/2000/svg', XH = 'http://www.w3.org/1999/xhtml';
var KF = window.kpFig = {types: {}, figs: [], version: 1};
var cur = null; // the figure being edited: {rec, ctx, bar, closers, hadEditing, shown}

KF.svg = function (tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs || {}) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
KF.html = function (tag, cls, parent) { var e = document.createElementNS(XH, tag); if (cls) e.setAttribute('class', cls); if (parent) parent.appendChild(e); return e; };
KF.el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }; // text only: never a markup sink
KF.esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
KF.css = function (node, v) { return getComputedStyle(node).getPropertyValue(v).trim(); };
KF.palette = function (node) { // series colours as CSS colour strings: the theme's three, then softer mixes of them
  var base = ['--s1', '--s2', '--s3'].map(function (v) { return KF.css(node, v); }).filter(Boolean), bg = KF.css(node, '--bg') || '#fff', out = base.slice();
  [60, 35].forEach(function (p) { base.forEach(function (c) { out.push('color-mix(in srgb,' + c + ' ' + p + '%,' + bg + ')'); }); });
  return out;
};
KF.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
KF.reduced = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches; };
KF.define = function (name, t) { KF.types[name] = t; };

function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
var store = (function () { if (!/^(https?|file):$/.test(location.protocol)) return null; try { var k = '__kpfig'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
function skey(rec) { return 'kp-fig:' + location.pathname + ':' + rec.id; }
function format(d) { // readable JSON: one node, edge, series or row per line, and never a closing script tag
  var s = JSON.stringify(d, function (k, v) { return v; }, 1).replace(/\n\s*/g, ' ');
  try {
    var parts = Object.keys(d).map(function (k) { var v = d[k];
      if (Array.isArray(v) && v.length && v.every(function (x) { return x && typeof x === 'object'; })) return ' ' + JSON.stringify(k) + ': [\n' + v.map(function (x) { return '  ' + JSON.stringify(x); }).join(',\n') + '\n ]';
      return ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v); });
    s = '{\n' + parts.join(',\n') + '\n}';
  } catch (e) {}
  return s.replace(/</g, '\\u003c');
}
KF.format = format;

function fail(rec, msg) {
  console.error('kpfig: ' + rec.id + ': ' + msg);
  var b = KF.el('p', 'kf-err'); b.textContent = 'Figure data problem: ' + msg; rec.fig.appendChild(b);
}
function setup(fig, name, t, i) {
  if (fig._kf) return;
  var rec = {fig: fig, t: t, type: name, id: fig.id || name + '-' + i}; fig._kf = rec; fig.dataset.kfType = name;
  rec.script = fig.querySelector(':scope > script[type="application/json"]');
  rec.text = rec.script ? rec.script.textContent : '{}';
  try { rec.authored = JSON.parse(rec.text || '{}'); } catch (e) { rec.authored = {}; fail(rec, 'not valid JSON (' + e.message + ')'); }
  rec.data = KF.clone(rec.authored);
  // Edits kept in this browser. Any page on the same origin (every local file, on file://) can read and write them, so:
  // they must be a plain object of sane size, a load that never finished last time skips them, ?kpreset in the address
  // drops them without drawing, and an edited figure always shows its mark (not only on hover).
  var editable = fig.dataset.edit !== 'off' && !!t.edit; // a locked figure never takes stored data: it always shows the file's version
  if (store && editable) { try {
    var k = skey(rec), lk = 'kp-fig-loading:' + location.pathname + ':' + rec.id, raw = store.getItem(k);
    if (raw && /[?&]kpreset\b/.test(location.search)) { store.removeItem(k); raw = null; }
    if (raw && store.getItem(lk)) { store.removeItem(k); store.removeItem(lk); raw = null; console.warn('kpfig: ' + rec.id + ': the stored edit did not draw last time, so it was dropped'); }
    var s = raw && raw.length < 300000 ? JSON.parse(raw) : null;
    if (s && s.src === hash(rec.text) && s.data && typeof s.data === 'object' && !Array.isArray(s.data)) {
      store.setItem(lk, '1'); rec.data = s.data; fig.classList.add('kf-changed', 'kf-stored');
      try { t.render(fig, rec.data, {live: false}); rec.drawn = true; } catch (e) { rec.data = KF.clone(rec.authored); fig.classList.remove('kf-changed', 'kf-stored'); store.removeItem(k); }
      store.removeItem(lk);
    }
  } catch (e) {} }
  if (!rec.drawn) try { t.render(fig, rec.data, {live: false}); } catch (e) { fail(rec, e.message); }
  KF.figs.push(rec);
  if (fig.dataset.edit === 'off' || !t.edit) return;
  var b = KF.el('button', 'kf-edit'); b.type = 'button'; b.setAttribute('aria-label', 'Edit this ' + (name === 'plot' ? 'chart' : 'diagram') + ' (D)');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  b.addEventListener('click', function (e) { e.stopPropagation(); open(rec); });
  fig.appendChild(b);
  // while editing, pointer and touch input belongs to the figure: the engine never sees it as a click or a swipe
  ['click', 'pointerdown', 'touchstart', 'touchend', 'wheel'].forEach(function (ev) { fig.addEventListener(ev, function (e) { if (fig.classList.contains('kf-editing')) e.stopPropagation(); }, {passive: ev !== 'wheel' && ev !== 'click' && ev !== 'pointerdown'}); });
}

function emit(rec) { rec.fig.dispatchEvent(new CustomEvent('kp-figedit', {bubbles: true, detail: {id: rec.id, type: rec.type, json: format(rec.data)}})); }
function persist(rec) {
  if (rec.script) rec.script.textContent = '\n' + format(rec.data) + '\n';
  if (store) { try { store.setItem(skey(rec), JSON.stringify({src: hash(rec.text), data: rec.data})); } catch (e) {} }
  rec.fig.classList.add('kf-changed'); emit(rec);
}
function open(rec) {
  if (cur && cur.rec === rec) return; if (cur) close();
  var fig = rec.fig, bar = KF.el('div', 'kf-bar'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Edit ' + rec.type);
  var c = {rec: rec, bar: bar, closers: [], hadEditing: root.classList.contains('kp-editing'), shown: []};
  cur = c; root.classList.add('kp-editing', 'kf-on'); fig.classList.add('kf-editing');
  fig.querySelectorAll('.kb').forEach(function (g) { if (!g.classList.contains('is-on')) { g.classList.add('is-on'); c.shown.push(g); } }); // every build step visible while editing
  var sp = KF.el('span', 'kf-sp'), reset = KF.el('button', '', 'Reset'), copy = KF.el('button', '', 'Copy JSON'), done = KF.el('button', 'kf-done', 'Done');
  [reset, copy, done].forEach(function (b) { b.type = 'button'; });
  reset.title = 'Back to the version in the file'; reset.disabled = !fig.classList.contains('kf-changed');
  reset.onclick = function () { if (store) try { store.removeItem(skey(rec)); } catch (e) {} rec.data = KF.clone(rec.authored); if (rec.script) rec.script.textContent = rec.text; fig.classList.remove('kf-changed', 'kf-stored'); emit(rec); close(); open(rec); };
  copy.onclick = function () { var t = format(rec.data); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy JSON'; }, 1400); }, function () { console.log(t); copy.textContent = 'In console'; }); };
  done.onclick = function () { close(); };
  bar.append(sp, reset, copy, done); fig.appendChild(bar);
  c.ctx = {fig: fig, bar: bar, data: KF.clone(rec.data), key: null,
    change: function (d) { rec.data = KF.clone(d); try { rec.t.render(fig, rec.data, {live: true, editing: true}); } catch (e) { console.error(e); } persist(rec); reset.disabled = false; },
    onClose: function (fn) { c.closers.push(fn); }};
  try { rec.t.edit(fig, c.ctx); } catch (e) { console.error(e); }
  dock(c);
  (bar.querySelector('button') || done).focus({preventScroll: true});
}
// The toolbar sits in the slide's top margin, above the title, so it never covers the slide's words.
// If it is taller than that margin, whatever it would still cover (outside the figure) is hidden until Done.
function dock(c) {
  var fig = c.rec.fig, bar = c.bar, sl = fig.closest('.slide') || fig.parentElement; c.under = [];
  bar.style.top = '0px'; bar.style.insetBlockEnd = 'auto';
  var s = sl.getBoundingClientRect(), k = sl.offsetWidth ? s.width / sl.offsetWidth : 1, f = fig.getBoundingClientRect();
  bar.style.top = ((s.top - f.top) / k + 6) + 'px';
  var b = bar.getBoundingClientRect();
  (function walk(el) {
    Array.prototype.forEach.call(el.children, function (ch) {
      if (ch === fig || ch.classList.contains('kp-ui')) return;
      if (ch.contains(fig)) { walk(ch); return; }
      var r = ch.getBoundingClientRect();
      if (r.width && r.height && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) { ch.classList.add('kf-under'); c.under.push(ch); }
    });
  })(sl);
}
function close() {
  if (!cur) return; var c = cur, fig = c.rec.fig; cur = null;
  c.closers.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
  (c.under || []).forEach(function (e) { e.classList.remove('kf-under'); });
  c.bar.remove(); fig.classList.remove('kf-editing'); root.classList.remove('kf-on'); if (!c.hadEditing) root.classList.remove('kp-editing');
  try { c.rec.t.render(fig, c.rec.data, {live: true}); } catch (e) { console.error(e); }
  c.shown.forEach(function (g) { g.classList.remove('is-on'); });
  var b = fig.querySelector(':scope > .kf-edit'); if (b) b.focus({preventScroll: true});
}
KF.open = function (fig) { if (fig && fig._kf) open(fig._kf); };
KF.close = close;
KF.editing = function () { return cur ? cur.rec.fig : null; };

var CSS = '.kp-board,.kp-plot{position:relative}' +
  '.kf-edit{position:absolute;inset-block-start:-10px;inset-inline-end:-10px;z-index:5;width:60px;height:60px;padding:14px;border-radius:50%;border:1px solid var(--rule-strong);background:var(--bg);color:var(--ink);cursor:pointer;opacity:0;transition:opacity .2s}' +
  '.kf-edit svg{width:100%;height:100%;display:block}' +
  '.kp-live figure:hover>.kf-edit,.kf-edit:focus-visible{opacity:1}' +
  '.kf-on .kf-edit,.kp-frame .kf-edit,.kp-thumb .kf-edit,.kf-on .kp-ui{display:none}' +
  '.kf-stored:not(.kf-editing)>.kf-edit{opacity:.7}' +
  '.kf-changed>.kf-edit::after{content:"";position:absolute;top:4px;inset-inline-end:4px;width:14px;height:14px;border-radius:50%;background:var(--hot)}' +
  '.kf-editing{outline:2px dashed color-mix(in srgb,var(--brand) 55%,transparent);outline-offset:14px;z-index:4}' +
  '.kf-bar{position:absolute;inset-inline:-14px;inset-block-end:calc(100% + 22px);display:flex;flex-wrap:wrap;gap:6px;align-items:center;z-index:6;padding:5px 8px;background:var(--bg);color:var(--ink);border:1px solid var(--rule-strong);border-radius:14px;box-shadow:0 10px 34px rgba(0,0,0,.22);font:500 20px/1 var(--f-body)}' +
  '.kf-bar button,.kf-bar select{font:inherit;min-height:38px;min-width:38px;padding:0 12px;border-radius:9px;border:1px solid var(--rule);background:var(--bg2);color:var(--ink);cursor:pointer}' +
  '.kf-bar button:disabled{opacity:.4;cursor:default}' +
  '.kf-bar button[aria-pressed="true"]{background:var(--brand);color:var(--on-brand);border-color:var(--brand)}' +
  '.kf-bar .kf-sw{width:38px;padding:0;background:var(--c);border-color:var(--rule-strong)}' +
  '.kf-bar .kf-sw[aria-pressed="true"]{outline:3px solid var(--ink);outline-offset:2px;background:var(--c)}' +
  '.kf-bar .kf-sep{width:1px;align-self:stretch;background:var(--rule)}' +
  '.kf-bar .kf-sp{flex:1}' +
  '.kf-bar .kf-done{background:var(--brand);color:var(--on-brand);border-color:var(--brand);font-weight:650}' +
  '.kf-err{font:500 28px/1.3 var(--f-mono);color:var(--hot);margin:0}' +
  '.kf-under{visibility:hidden}' +
  '@media print{.kf-edit,.kf-bar{display:none}.kf-editing{outline:none}}';

KF.start = function () {
  var st = document.createElement('style'); st.id = 'kp-fig-css';
  st.textContent = CSS + Object.keys(KF.types).map(function (k) { return KF.types[k].css || ''; }).join('\n');
  document.head.appendChild(st);
  Object.keys(KF.types).forEach(function (name) { var t = KF.types[name]; document.querySelectorAll(t.sel).forEach(function (f, i) { setup(f, name, t, i); }); });
  addEventListener('keydown', function (e) {
    if (cur) {
      var ctx = cur.ctx;
      if (ctx.key && ctx.key(e)) { e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'd' && e.key !== 'D')) return;
    var tg = e.target; if (tg.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(tg.tagName || '')) return;
    if (root.classList.contains('kp-editing') || root.classList.contains('kp-all')) return; // the text editor and the overview own the keys
    var s = document.querySelector('.deck > .slide.is-current'); if (!s) return;
    var f = [].slice.call(s.querySelectorAll('figure')).filter(function (x) { return x._kf && x.querySelector(':scope > .kf-edit'); })[0];
    if (f) { e.preventDefault(); e.stopImmediatePropagation(); open(f._kf); }
  }, true);
  // a theme or font change from the S panel: redraw, since plots measure text and some colours are computed
  var thT; new MutationObserver(function () { clearTimeout(thT); thT = setTimeout(function () { KF.figs.forEach(function (r) { try { r.t.render(r.fig, r.data, {live: true, editing: !!(cur && cur.rec === r), theme: true}); } catch (e) { console.error(e); } }); }, 120); })
    .observe(root, {attributes: true, attributeFilter: ['data-theme', 'data-fonts']});
  // leaving the slide closes the editor (the edits are kept)
  new MutationObserver(function () { if (cur && !cur.rec.fig.closest('.slide').classList.contains('is-current') && !root.classList.contains('kp-editing-text')) close(); })
    .observe(document.querySelector('.deck') || document.body, {subtree: true, attributes: true, attributeFilter: ['class']});
};
})();

/* ---------- board: block diagrams, hand-drawn or clean ----------
   {"style": "sketch|clean", "route": "straight|elbow|curve", "grid": 20,
    "nodes": [{"id": "a", "x": 80, "y": 60, "w": 300, "h": 130, "text": "Browser", "shape": "box|round|ellipse|diamond|cylinder|text",
               "color": "ink|ink2|brand|hot|s1|s2|s3|muted", "fill": "soft|none|solid", "size": 30, "step": 1}],
    "edges": [{"from": "a", "to": "b", "text": "HTTPS", "route": "elbow", "dash": true, "head": "end|both|none", "color": "ink2", "step": 2}]}
   Coordinates are on a 1680-wide canvas (1 unit = 1 px on the slide's content width); the view crops to the content. */
(function () {
'use strict';
var KF = window.kpFig;
var COLORS = ['ink', 'ink2', 'brand', 'hot', 's1', 's2', 's3', 'muted'];
var SHAPES = ['box', 'round', 'ellipse', 'diamond', 'cylinder', 'text'];
var r2 = function (v) { return Math.round(v * 10) / 10; };
var col = function (c) { return COLORS.indexOf(c) > -1 ? c : 'ink'; };
var shp = function (s) { return SHAPES.indexOf(s) > -1 ? s : 'box'; };
function rng(seed) { var a = 0; for (var i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) | 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function num(v, d) { v = +v; return isFinite(v) ? v : d; }
var FILLS = ['soft', 'none', 'solid'];
function norm(d) {
  // bounded: at most 400 boxes and 800 arrows, sizes and places clamped, so no data (stored or authored) can stall the deck
  var cl = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  d.nodes = Array.isArray(d.nodes) ? d.nodes.filter(function (n) { return n && typeof n === 'object' && n.id != null; }).slice(0, 400) : [];
  d.edges = Array.isArray(d.edges) ? d.edges.filter(function (e) { return e && typeof e === 'object' && e.from != null && e.to != null; }).slice(0, 800) : [];
  d.nodes.forEach(function (n) { n.id = String(n.id).slice(0, 80); n.x = cl(num(n.x, 0), -20000, 20000); n.y = cl(num(n.y, 0), -20000, 20000); n.w = cl(num(n.w, 280), 40, 4000); n.h = cl(num(n.h, 120), 30, 4000);
    if (FILLS.indexOf(n.fill) < 0) delete n.fill; });
  return d;
}

/* ---- geometry ---- */
function center(n) { return [n.x + n.w / 2, n.y + n.h / 2]; }
function edgeT(n, dx, dy) { // distance factor from the centre to the outline along (dx, dy)
  var a = n.w / 2, b = n.h / 2, s = shp(n.shape); if (!dx && !dy) return 0;
  if (s === 'ellipse') return 1 / Math.sqrt(dx * dx / (a * a) + dy * dy / (b * b));
  if (s === 'diamond') return 1 / (Math.abs(dx) / a + Math.abs(dy) / b);
  return Math.min(dx ? a / Math.abs(dx) : Infinity, dy ? b / Math.abs(dy) : Infinity);
}
function anchor(n, tx, ty, gap) { var c = center(n), dx = tx - c[0], dy = ty - c[1], L = Math.hypot(dx, dy) || 1, t = edgeT(n, dx, dy); return [c[0] + dx * t + dx / L * gap, c[1] + dy * t + dy / L * gap]; }
function route(a, b, kind) { // -> {pts: [[x,y]...] (polyline) or curve: [p0,c1,c2,p3], mid: [x,y]}
  var ca = center(a), cb = center(b), G = 10;
  if (kind === 'elbow') {
    var dx = cb[0] - ca[0], dy = cb[1] - ca[1], horiz = Math.abs(dx) >= Math.abs(dy);
    var overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    if (horiz) {
      var sx = dx > 0 ? a.x + a.w + G : a.x - G, ex = dx > 0 ? b.x - G : b.x + b.w + G;
      if (overlapY > 40) { var yy = (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2; return {pts: [[sx, yy], [ex, yy]], mid: [(sx + ex) / 2, yy]}; }
      var ey2 = dy > 0 ? b.y - G : b.y + b.h + G; return {pts: [[sx, ca[1]], [cb[0], ca[1]], [cb[0], ey2]], mid: [(sx + cb[0]) / 2, ca[1]]}; // one bend, into the top or bottom
    }
    var sy = dy > 0 ? a.y + a.h + G : a.y - G, ey = dy > 0 ? b.y - G : b.y + b.h + G;
    if (overlapX > 40) { var xx = (Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) / 2; return {pts: [[xx, sy], [xx, ey]], mid: [xx, (sy + ey) / 2]}; }
    var ex2 = dx > 0 ? b.x - G : b.x + b.w + G; return {pts: [[ca[0], sy], [ca[0], cb[1]], [ex2, cb[1]]], mid: [ca[0], (sy + cb[1]) / 2]};
  }
  var p = anchor(a, cb[0], cb[1], G), q = anchor(b, ca[0], ca[1], G);
  if (kind === 'curve') {
    var h = Math.abs(cb[0] - ca[0]) >= Math.abs(cb[1] - ca[1]), k = h ? (q[0] - p[0]) / 2 : (q[1] - p[1]) / 2;
    var c1 = h ? [p[0] + k, p[1]] : [p[0], p[1] + k], c2 = h ? [q[0] - k, q[1]] : [q[0], q[1] - k];
    return {curve: [p, c1, c2, q], mid: bez([p, c1, c2, q], .5)};
  }
  return {pts: [p, q], mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]};
}
function bez(c, t) { var u = 1 - t; return [0, 1].map(function (i) { return u * u * u * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t * t * t * c[3][i]; }); }
function smooth(p, closed) { // Catmull-Rom through points -> cubic path
  var n = p.length, s = 'M' + r2(p[0][0]) + ' ' + r2(p[0][1]), get = function (i) { return closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; };
  for (var i = 0; i < (closed ? n : n - 1); i++) { var p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    s += 'C' + r2(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + r2(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + r2(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + r2(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + r2(p2[0]) + ' ' + r2(p2[1]); }
  return s;
}

/* ---- the hand-drawn look: two loose strokes per line, slightly bowed, ends overshooting ---- */
function rline(r, x1, y1, x2, y2, amp) {
  var L = Math.hypot(x2 - x1, y2 - y1) || 1, ox = (x2 - x1) / L, oy = (y2 - y1) / L, j = function () { return (r() - .5) * 2; };
  var o = Math.min(3, L * .03), a = amp == null ? 1 : amp;
  var ax = x1 - ox * o + j() * 1.6 * a, ay = y1 - oy * o + j() * 1.6 * a, bx = x2 + ox * o + j() * 1.6 * a, by = y2 + oy * o + j() * 1.6 * a;
  var bow = j() * Math.min(7, L * .018 + 1) * a, mx = (ax + bx) / 2 - oy * bow, my = (ay + by) / 2 + ox * bow;
  return 'M' + r2(ax) + ' ' + r2(ay) + 'Q' + r2(mx) + ' ' + r2(my) + ' ' + r2(bx) + ' ' + r2(by);
}
function rloop(r, pts) { // a closed curve through jittered points that overlaps itself a little where it starts
  var k = Math.floor(r() * pts.length), p = pts.slice(k).concat(pts.slice(0, k)), j = function () { return (r() - .5) * 2; };
  p = p.map(function (q) { return [q[0] + j() * 1.8, q[1] + j() * 1.8]; }); p.push(p[0], [p[1][0] + j() * 3, p[1][1] + j() * 3]);
  return smooth(p, false);
}
function ellipsePts(cx, cy, a, b, from, to, n) { var out = []; for (var i = 0; i < n; i++) { var t = from + (to - from) * i / (to === from + Math.PI * 2 ? n : n - 1); out.push([cx + a * Math.cos(t), cy + b * Math.sin(t)]); } return out; }
function cleanPath(n) {
  var x = n.x, y = n.y, w = n.w, h = n.h, s = shp(n.shape);
  if (s === 'ellipse') return 'M' + x + ' ' + (y + h / 2) + 'a' + w / 2 + ' ' + h / 2 + ' 0 1 0 ' + w + ' 0a' + w / 2 + ' ' + h / 2 + ' 0 1 0 ' + (-w) + ' 0Z';
  if (s === 'diamond') return 'M' + (x + w / 2) + ' ' + y + 'L' + (x + w) + ' ' + (y + h / 2) + 'L' + (x + w / 2) + ' ' + (y + h) + 'L' + x + ' ' + (y + h / 2) + 'Z';
  if (s === 'cylinder') { var ry = Math.min(h * .14, 28), rx = w / 2; return 'M' + x + ' ' + (y + ry) + 'a' + rx + ' ' + ry + ' 0 0 0 ' + w + ' 0a' + rx + ' ' + ry + ' 0 0 0 ' + (-w) + ' 0V' + (y + h - ry) + 'a' + rx + ' ' + ry + ' 0 0 0 ' + w + ' 0V' + (y + ry); }
  var rad = s === 'round' ? Math.min(28, h / 2, w / 2) : Math.min(8, h / 4);
  return 'M' + (x + rad) + ' ' + y + 'H' + (x + w - rad) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + rad) + 'V' + (y + h - rad) + 'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - rad) + ' ' + (y + h) + 'H' + (x + rad) + 'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - rad) + 'V' + (y + rad) + 'Q' + x + ' ' + y + ' ' + (x + rad) + ' ' + y + 'Z';
}
function roughPath(n, r) { // one pass of the outline
  var x = n.x, y = n.y, w = n.w, h = n.h, s = shp(n.shape), L = function (a, b, c, d) { return rline(r, a, b, c, d); };
  if (s === 'ellipse') return rloop(r, ellipsePts(x + w / 2, y + h / 2, w / 2, h / 2, 0, Math.PI * 2, Math.max(10, Math.round((w + h) / 40))));
  if (s === 'diamond') return L(x + w / 2, y, x + w, y + h / 2) + L(x + w, y + h / 2, x + w / 2, y + h) + L(x + w / 2, y + h, x, y + h / 2) + L(x, y + h / 2, x + w / 2, y);
  if (s === 'cylinder') { var ry = Math.min(h * .14, 28);
    return rloop(r, ellipsePts(x + w / 2, y + ry, w / 2, ry, 0, Math.PI * 2, 14)) + L(x, y + ry, x, y + h - ry) + L(x + w, y + ry, x + w, y + h - ry) + smooth(ellipsePts(x + w / 2, y + h - ry, w / 2, ry, 0, Math.PI, 9).map(function (p) { return [p[0] + (r() - .5) * 3, p[1] + (r() - .5) * 3]; }), false); }
  if (s === 'round') { var q = Math.min(28, h / 2, w / 2), c = function (cx, cy, ex, ey) { return 'Q' + r2(cx + (r() - .5) * 2) + ' ' + r2(cy + (r() - .5) * 2) + ' ' + r2(ex) + ' ' + r2(ey); };
    return 'M' + (x + q) + ' ' + y + 'L' + (x + w - q) + ' ' + r2(y + (r() - .5) * 2) + c(x + w, y, x + w, y + q) + 'L' + r2(x + w + (r() - .5) * 2) + ' ' + (y + h - q) + c(x + w, y + h, x + w - q, y + h) + 'L' + (x + q) + ' ' + r2(y + h + (r() - .5) * 2) + c(x, y + h, x, y + h - q) + 'L' + r2(x + (r() - .5) * 2) + ' ' + (y + q) + c(x, y, x + q + 2, y - 1); }
  return L(x, y, x + w, y) + L(x + w, y, x + w, y + h) + L(x + w, y + h, x, y + h) + L(x, y + h, x, y);
}
function hachure(n, r) { // diagonal fill lines, clipped to the shape by the caller
  var gap = 14, ang = -41 * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), cx = n.x + n.w / 2, cy = n.y + n.h / 2, R = Math.hypot(n.w, n.h) / 2 + 4, s = '';
  for (var o = -R; o <= R; o += gap) s += rline(r, cx + ca * -R - sa * o, cy + sa * -R + ca * o, cx + ca * R - sa * o, cy + sa * R + ca * o, .5);
  return s;
}
function headPath(tip, from, r) { // an open arrowhead at tip, pointing away from `from`
  var a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), L = 24, w = .46, p1 = [tip[0] - L * Math.cos(a - w), tip[1] - L * Math.sin(a - w)], p2 = [tip[0] - L * Math.cos(a + w), tip[1] - L * Math.sin(a + w)];
  if (r) return rline(r, p1[0], p1[1], tip[0], tip[1], .5) + rline(r, tip[0], tip[1], p2[0], p2[1], .5);
  return 'M' + r2(p1[0]) + ' ' + r2(p1[1]) + 'L' + r2(tip[0]) + ' ' + r2(tip[1]) + 'L' + r2(p2[0]) + ' ' + r2(p2[1]);
}

/* ---- drawing ---- */
var uid = 0;
function init(fig) {
  var st = {uid: 'kfb' + (uid++), groups: {}, text: {}, label: {}};
  var svg = fig.querySelector(':scope > svg.kfb'); if (!svg) { svg = KF.svg('svg', {class: 'kfb', role: 'img'}); fig.insertBefore(svg, fig.querySelector(':scope > figcaption')); }
  st.svg = svg; st.defs = KF.svg('defs', {}, svg); fig._kfb = st; return st;
}
function group(st, step, kind) { // persistent groups: the engine keeps hold of the ones it saw, so they are never replaced
  var k = (step || 0) + ':' + kind; if (st.groups[k]) return st.groups[k];
  var a = {class: 'kfb-g kfb-g' + kind}; if (step) { a['data-build'] = kind === 'e' ? 'draw' : 'fade'; a['data-order'] = step; }
  var g = KF.svg('g', a); g._k = [step || 0, kind === 'e' ? 0 : 1]; st.groups[k] = g; return g;
}
function order(st) { var gs = Object.keys(st.groups).map(function (k) { return st.groups[k]; }); gs.sort(function (a, b) { return a._k[0] - b._k[0] || a._k[1] - b._k[1]; }); gs.forEach(function (g) { st.svg.appendChild(g); }); if (st.ui) st.svg.appendChild(st.ui); }
function stepOf(v) { v = Math.round(+v); return v > 0 && v < 100 ? v : 0; }
function bbox(d) { var x0 = 0, y0 = Infinity, x1 = 1680, y1 = -Infinity;
  d.nodes.forEach(function (n) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + n.h); });
  if (!isFinite(y0)) { y0 = 0; y1 = 560; } var pad = 24; return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, Math.max(200, y1 - y0 + pad * 2)]; }
function describe(d) { var by = {}; d.nodes.forEach(function (n) { by[n.id] = (n.text || n.id).replace(/\s+/g, ' '); });
  var parts = d.edges.filter(function (e) { return by[e.from] != null && by[e.to] != null; }).map(function (e) { return by[e.from] + ' to ' + by[e.to] + (e.text ? ' (' + e.text + ')' : ''); });
  return parts.length ? parts.join('; ') : d.nodes.map(function (n) { return by[n.id]; }).join(', '); }

function render(fig, data, opts) {
  opts = opts || {}; var d = norm(data), st = fig._kfb || init(fig), sketch = (d.style || 'sketch') !== 'clean';
  Object.keys(st.groups).forEach(function (k) { st.groups[k].textContent = ''; }); st.defs.textContent = ''; st.text = {}; st.label = {};
  var vb = opts.editing && st.vb ? st.vb : bbox(d); if (!opts.editing) st.vb = null;
  st.svg.setAttribute('viewBox', vb.map(r2).join(' '));
  st.svg.setAttribute('aria-label', d.title || fig.getAttribute('aria-label') || describe(d));
  st.svg.classList.toggle('kfb-sketch', sketch);
  var byId = {}; d.nodes.forEach(function (n) { byId[n.id] = n; });
  d.edges.forEach(function (e, i) {
    var a = byId[e.from], b = byId[e.to]; if (!a || !b || a === b) return;
    var step = stepOf(e.step), g = KF.svg('g', {class: 'kfb-e kfb-c-' + col(e.color || 'ink') + (e.dash ? ' kfb-dash' : ''), 'data-e': i}, group(st, step, e.dash ? 'n' : 'e'));
    var rt = route(a, b, e.route || d.route || 'straight'), r = rng(st.uid + 'e' + e.from + '>' + e.to), path, end, endFrom, start, startFrom;
    if (rt.curve) { var c = rt.curve; path = sketch ? smooth([0, .2, .4, .6, .8, 1].map(function (t) { var p = bez(c, t); return [p[0] + (t % 1 ? (r() - .5) * 3 : 0), p[1] + (t % 1 ? (r() - .5) * 3 : 0)]; }), false) : 'M' + c[0].map(r2).join(' ') + 'C' + c[1].map(r2).join(' ') + ' ' + c[2].map(r2).join(' ') + ' ' + c[3].map(r2).join(' ');
      end = c[3]; endFrom = bez(c, .9); start = c[0]; startFrom = bez(c, .1); }
    else { var p = rt.pts; path = sketch ? p.slice(1).map(function (q, k) { return rline(r, p[k][0], p[k][1], q[0], q[1], .8); }).join('') : 'M' + p.map(function (q) { return r2(q[0]) + ' ' + r2(q[1]); }).join('L');
      end = p[p.length - 1]; endFrom = p[p.length - 2]; start = p[0]; startFrom = p[1]; }
    var ps = [KF.svg('path', {class: 'kfb-l', d: path}, g)], head = e.head || 'end';
    if (head !== 'none') ps.push(KF.svg('path', {class: 'kfb-l', d: headPath(end, endFrom, sketch && r)}, g));
    if (head === 'both') ps.push(KF.svg('path', {class: 'kfb-l', d: headPath(start, startFrom, sketch && r)}, g));
    if (step && !e.dash) ps.forEach(function (q, k) { q.classList.add('kd'); q.setAttribute('pathLength', '1'); q.style.setProperty('--i', k); }); // the same as the engine does for draw builds
    st.route = st.route || {}; st.route[i] = rt;
    if (e.text != null && (e.text !== '' || opts.editing)) {
      var fo = KF.svg('foreignObject', {x: r2(rt.mid[0] - 220), y: r2(rt.mid[1] - 34), width: 440, height: 68, class: 'kfb-lab'}, group(st, step, 'n'));
      var box = KF.html('div', 'kfb-lw', fo), span = KF.html('span', 'kfb-lt', box); span.textContent = e.text; span.setAttribute('dir', 'auto'); st.label[i] = span;
    }
  });
  d.nodes.forEach(function (n) {
    var s = shp(n.shape), g = KF.svg('g', {class: 'kfb-n kfb-c-' + col(n.color) + ' kfb-f-' + (n.fill || 'soft') + ' kfb-s-' + s, 'data-id': n.id}, group(st, stepOf(n.step), 'n'));
    if (s !== 'text') {
      var r = rng(st.uid + n.id + n.w + 'x' + n.h), fill = n.fill || 'soft';
      if (fill !== 'none') {
        if (sketch && fill === 'soft') { var cid = st.uid + '-c' + n.id.replace(/[^\w-]/g, '_'), cp = KF.svg('clipPath', {id: cid}, st.defs); KF.svg('path', {d: cleanPath(n)}, cp);
          KF.svg('path', {class: 'kfb-h', d: hachure(n, rng(st.uid + n.id + 'h')), 'clip-path': 'url(#' + cid + ')'}, g); }
        else KF.svg('path', {class: 'kfb-fill', d: cleanPath(n)}, g);
      }
      if (sketch) { KF.svg('path', {class: 'kfb-o', d: roughPath(n, r)}, g); KF.svg('path', {class: 'kfb-o kfb-o2', d: roughPath(n, r)}, g); }
      else KF.svg('path', {class: 'kfb-o', d: cleanPath(n)}, g);
    }
    var top = s === 'cylinder' ? Math.min(n.h * .14, 28) * 2 : 0;
    var fo = KF.svg('foreignObject', {x: n.x, y: n.y + top, width: n.w, height: n.h - top}, g), t = KF.html('div', 'kfb-t', fo);
    t.textContent = n.text == null ? '' : n.text; t.setAttribute('dir', 'auto');
    if (n.size) t.style.fontSize = Math.max(24, Math.min(72, +n.size || 30)) + 'px';
    if (s === 'text' && n.align) t.style.justifyContent = t.style.textAlign = n.align === 'start' ? 'flex-start' : n.align === 'end' ? 'flex-end' : 'center';
    st.text[n.id] = t;
  });
  order(st);
  if (st.after) st.after();
}

var BCSS = 'figure.kp-board{margin:0;flex:1;min-height:0;display:flex;flex-direction:column}' +
  'figure.kp-board>svg.kfb{flex:1;min-height:0;width:100%;height:100%;display:block;overflow:visible;font-family:var(--f-body)}' +
  '.kfb-c-ink{--kc:var(--ink)}.kfb-c-ink2{--kc:var(--ink2)}.kfb-c-brand{--kc:var(--brand)}.kfb-c-hot{--kc:var(--hot)}.kfb-c-s1{--kc:var(--s1)}.kfb-c-s2{--kc:var(--s2)}.kfb-c-s3{--kc:var(--s3)}.kfb-c-muted{--kc:var(--muted-bar)}' +
  '.kfb-o{fill:none;stroke:var(--kc);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.kfb-sketch .kfb-o{stroke-width:2.6}.kfb-o2{opacity:.8}' +
  '.kfb-fill{fill:color-mix(in srgb,var(--kc) 12%,var(--bg));stroke:none}' +
  '.kfb-f-solid .kfb-fill{fill:color-mix(in srgb,var(--kc) 28%,var(--bg))}.kfb-c-brand.kfb-f-solid .kfb-fill,.kfb-c-ink.kfb-f-solid .kfb-fill{fill:var(--kc)}' +
  '.kfb-h{fill:none;stroke:color-mix(in srgb,var(--kc) 45%,var(--bg));stroke-width:2.4;stroke-linecap:round}' +
  '.kfb-t{width:100%;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px 16px;font:600 30px/1.18 var(--f-body);color:var(--ink);overflow-wrap:anywhere;white-space:pre-line;outline:none}' +
  '.kfb-c-brand.kfb-f-solid .kfb-t{color:var(--on-brand)}.kfb-c-ink.kfb-f-solid .kfb-t{color:var(--bg)}' +
  '.kfb-s-text .kfb-t{font-weight:500;color:var(--kc)}.kfb-s-text.kfb-c-ink .kfb-t{color:var(--ink)}' +
  '.kfb-l{fill:none;stroke:var(--kc);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.kfb-dash .kfb-l{stroke-dasharray:14 12}' +
  '.kfb-lab{overflow:visible}.kfb-lw{width:100%;height:100%;display:flex;align-items:center;justify-content:center}' +
  '.kfb-lt{font:500 26px/1.15 var(--f-body);color:var(--ink2);background:var(--bg);padding:4px 10px;border-radius:6px;text-align:center;max-width:100%;outline:none;white-space:pre-line}' +
  '.kfb-lt:empty{display:none}.kf-editing .kfb-lt:empty{display:inline-block;min-width:60px;min-height:34px;border:1px dashed var(--rule-strong)}' +
  '.kfb-ui .kfb-hit{fill:transparent;stroke:none;cursor:move}.kfb-ui .kfb-ehit{fill:none;stroke:transparent;stroke-width:30;cursor:pointer}' +
  '.kfb-ui .kfb-sel{fill:none;stroke:var(--brand);stroke-width:2.5;stroke-dasharray:8 6;pointer-events:none}' +
  '.kfb-ui .kfb-esel{fill:none;stroke:var(--brand);stroke-width:12;opacity:.3;pointer-events:none;stroke-linecap:round}' +
  '.kfb-ui .kfb-rs{fill:var(--bg);stroke:var(--brand);stroke-width:3;cursor:nwse-resize}' +
  '.kfb-ui .kfb-port{fill:var(--bg);stroke:var(--brand);stroke-width:3;cursor:crosshair}.kfb-ui .kfb-port:hover{fill:var(--brand)}' +
  '.kfb-ui .kfb-band{fill:none;stroke:var(--brand);stroke-width:3;stroke-dasharray:10 8;pointer-events:none}' +
  '.kfb-ui .kfb-tgt{fill:none;stroke:var(--brand);stroke-width:5;opacity:.55;pointer-events:none}' +
  '.kfb-grid{fill:url(#kfb-dots);pointer-events:none}' +
  '.kfb-typing .kfb-ui{pointer-events:none}.kfb-typing .kfb-t[contenteditable],.kfb-typing .kfb-lt[contenteditable]{cursor:text;box-shadow:inset 0 0 0 2px var(--brand)}' +
  '.kfb-tool-add .kfb-ui,.kfb-tool-add svg.kfb{cursor:copy}.kfb-tool-arrow .kfb-hit{cursor:crosshair}';

/* ---- editing ---- */
var TOOLS = [['select', 'Select', 'V'], ['box', 'Box', 'R'], ['round', 'Round', 'U'], ['ellipse', 'Ellipse', 'O'], ['diamond', 'Diamond', 'I'], ['cylinder', 'Store', 'Y'], ['text', 'Text', 'T'], ['arrow', 'Arrow', 'A']];
var SW = [['ink', 'var(--ink)'], ['brand', 'var(--brand)'], ['hot', 'var(--hot)'], ['s2', 'var(--s2)'], ['s3', 'var(--s3)'], ['muted', 'var(--muted-bar)']];
function edit(fig, ctx) {
  var st = fig._kfb, svg = st.svg, d = norm(ctx.data), snap = Math.max(1, +d.grid || 20);
  var E = {tool: 'select', sel: null, color: 'ink', last: JSON.stringify(d), hist: [], fut: [], drag: null, typing: null};
  st.vb = bbox(d); st.vb = [st.vb[0] - 40, st.vb[1] - 40, st.vb[2] + 80, st.vb[3] + 80]; // a little room to grow while editing
  var ui = st.ui = KF.svg('g', {class: 'kfb-ui'});
  var pat = KF.svg('pattern', {id: 'kfb-dots', width: snap * 2, height: snap * 2, patternUnits: 'userSpaceOnUse'}); KF.svg('circle', {cx: 1.5, cy: 1.5, r: 1.5, fill: 'var(--rule-strong)'}, pat);
  var grid = KF.svg('rect', {class: 'kfb-grid'});
  var bar = ctx.bar, first = bar.firstChild, btn = function (label, title, fn, cls) { var b = KF.el('button', cls || '', label); b.type = 'button'; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = fn; bar.insertBefore(b, first); return b; };
  var sep = function () { bar.insertBefore(KF.el('span', 'kf-sep'), first); };
  var tb = {}; TOOLS.forEach(function (t) { tb[t[0]] = btn(t[1], t[1] + ' (' + t[2] + ')', function () { setTool(t[0]); }); });
  sep(); var sw = SW.map(function (s) { var b = btn('', 'Colour: ' + s[0], function () { setColor(s[0]); }, 'kf-sw'); b.style.setProperty('--c', s[1]); b._c = s[0]; return b; });
  sep(); var bFill = btn('Fill', 'Fill: soft, none, solid', function () { prop('fill'); }), bLine = btn('Line', 'Line: straight, elbow, curve', function () { prop('route'); }), bDash = btn('Dash', 'Dashed line', function () { prop('dash'); }), bHead = btn('Heads', 'Arrow heads: end, both, none', function () { prop('head'); });
  sep(); var bDel = btn('Delete', 'Delete (Del)', function () { del(); }), bUndo = btn('Undo', 'Undo (Ctrl or Cmd Z)', function () { undo(); }), bRedo = btn('Redo', 'Redo (Shift Ctrl or Cmd Z)', function () { redo(); });
  var bStyle = btn('Sketch', 'Hand-drawn or clean', function () { d.style = (d.style || 'sketch') === 'clean' ? 'sketch' : 'clean'; commit(); });
  var seen = {}; sw.forEach(function (b) { var c = KF.css(fig, '--' + (b._c === 'muted' ? 'muted-bar' : b._c)); if (seen[c]) b.hidden = true; seen[c] = 1; });
  function sync() {
    Object.keys(tb).forEach(function (k) { tb[k].setAttribute('aria-pressed', E.tool === k); });
    var it = item(); sw.forEach(function (b) { b.setAttribute('aria-pressed', (it ? col(it.color) : E.color) === b._c); });
    var isN = E.sel && E.sel.n != null, isE = E.sel && E.sel.e != null;
    bFill.disabled = !isN; bLine.disabled = bDash.disabled = bHead.disabled = !isE; bDel.disabled = !E.sel;
    bUndo.disabled = !E.hist.length; bRedo.disabled = !E.fut.length; bStyle.textContent = (d.style || 'sketch') === 'clean' ? 'Clean' : 'Sketch';
    fig.classList.toggle('kfb-tool-add', SHAPES.indexOf(E.tool) > -1); fig.classList.toggle('kfb-tool-arrow', E.tool === 'arrow');
  }
  function node(id) { for (var i = 0; i < d.nodes.length; i++) if (d.nodes[i].id === id) return d.nodes[i]; return null; }
  function item() { return !E.sel ? null : E.sel.n != null ? node(E.sel.n) : d.edges[E.sel.e]; }
  function setTool(t) { E.tool = t; if (t !== 'select') E.sel = null; draw(); }
  function setColor(c) { E.color = c; var it = item(); if (it) { it.color = c; commit(); } else sync(); }
  function prop(k) { var it = item(); if (!it) return;
    var cyc = {fill: ['soft', 'none', 'solid'], route: ['straight', 'elbow', 'curve'], head: ['end', 'both', 'none']}[k];
    if (k === 'dash') it.dash = !it.dash; else { var v = it[k] || (k === 'route' ? d.route || 'straight' : cyc[0]); it[k] = cyc[(cyc.indexOf(v) + 1) % cyc.length]; }
    commit(); }
  function commit() { var now = JSON.stringify(d); if (now !== E.last) { E.hist.push(E.last); if (E.hist.length > 200) E.hist.shift(); E.fut = []; E.last = now; ctx.change(d); d = norm(ctx.data = JSON.parse(now)); } draw(); }
  function restore(s) { d = norm(JSON.parse(s)); E.last = s; if (E.sel && !item()) E.sel = null; ctx.change(d); d = norm(ctx.data = JSON.parse(s)); draw(); }
  function undo() { if (E.hist.length) { E.fut.push(E.last); restore(E.hist.pop()); } }
  function redo() { if (E.fut.length) { E.hist.push(E.last); restore(E.fut.pop()); } }
  function del() { if (!E.sel) return; if (E.sel.n != null) { var id = E.sel.n; d.nodes = d.nodes.filter(function (n) { return n.id !== id; }); d.edges = d.edges.filter(function (e) { return e.from !== id && e.to !== id; }); } else d.edges.splice(E.sel.e, 1); E.sel = null; commit(); }
  function newId() { var k = d.nodes.length + 1; while (node('n' + k)) k++; return 'n' + k; }
  function sn(v) { return Math.round(v / snap) * snap; }
  function add(shape, p) { var w = shape === 'text' ? 320 : shape === 'ellipse' || shape === 'diamond' ? 260 : 280, h = shape === 'text' ? 70 : shape === 'diamond' ? 160 : shape === 'cylinder' ? 160 : 120;
    var n = {id: newId(), x: sn(p[0] - w / 2), y: sn(p[1] - h / 2), w: w, h: h, text: shape === 'text' ? 'Text' : '', shape: shape, color: E.color}; if (shape === 'box') delete n.shape; if (E.color === 'ink') delete n.color;
    d.nodes.push(n); E.sel = {n: n.id}; return n; }
  function pt(e) { var m = svg.getScreenCTM(); if (!m) return [0, 0]; var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; p = p.matrixTransform(m.inverse()); return [p.x, p.y]; }
  function nodeAt(p, not) { for (var i = d.nodes.length - 1; i >= 0; i--) { var n = d.nodes[i]; if (n.id !== not && p[0] >= n.x - 6 && p[0] <= n.x + n.w + 6 && p[1] >= n.y - 6 && p[1] <= n.y + n.h + 6) return n; } return null; }

  function draw() { render(fig, d, {live: true, editing: true}); }
  st.after = function () { // the editing layer, redrawn after every render
    ui.textContent = ''; st.defs.appendChild(pat); var vb = st.vb; grid.setAttribute('x', vb[0]); grid.setAttribute('y', vb[1]); grid.setAttribute('width', vb[2]); grid.setAttribute('height', vb[3]); svg.insertBefore(grid, svg.firstChild.nextSibling);
    d.nodes.forEach(function (n) { KF.svg('rect', {class: 'kfb-hit', x: n.x, y: n.y, width: n.w, height: n.h, 'data-h': 'n', 'data-id': n.id}, ui); });
    d.edges.forEach(function (e, i) { var g = svg.querySelector('.kfb-e[data-e="' + i + '"]'); if (!g) return; var l = g.querySelector('.kfb-l'); KF.svg('path', {class: 'kfb-ehit', d: l.getAttribute('d'), 'data-h': 'e', 'data-i': i}, ui); });
    var it = item();
    if (it && E.sel.n != null) { var n = it; KF.svg('rect', {class: 'kfb-sel', x: n.x - 10, y: n.y - 10, width: n.w + 20, height: n.h + 20, rx: 6}, ui);
      [[n.x + n.w / 2, n.y - 10], [n.x + n.w + 10, n.y + n.h / 2], [n.x + n.w / 2, n.y + n.h + 10], [n.x - 10, n.y + n.h / 2]].forEach(function (q) { KF.svg('circle', {class: 'kfb-port', cx: q[0], cy: q[1], r: 11, 'data-h': 'port', 'data-id': n.id}, ui); });
      KF.svg('rect', {class: 'kfb-rs', x: n.x + n.w - 2, y: n.y + n.h - 2, width: 24, height: 24, rx: 4, 'data-h': 'rs', 'data-id': n.id}, ui); }
    if (it && E.sel.e != null) { var g2 = svg.querySelector('.kfb-e[data-e="' + E.sel.e + '"] .kfb-l'); if (g2) KF.svg('path', {class: 'kfb-esel', d: g2.getAttribute('d')}, ui); }
    if (E.drag && E.drag.kind === 'link') { var a = node(E.drag.id); if (a) { var c = center(a); KF.svg('path', {class: 'kfb-band', d: 'M' + r2(c[0]) + ' ' + r2(c[1]) + 'L' + r2(E.drag.p[0]) + ' ' + r2(E.drag.p[1])}, ui); }
      var t = nodeAt(E.drag.p, E.drag.id); if (t) KF.svg('rect', {class: 'kfb-tgt', x: t.x - 6, y: t.y - 6, width: t.w + 12, height: t.h + 12, rx: 8}, ui); }
    svg.appendChild(ui); sync();
  };

  function down(e) {
    if (E.typing || e.button > 0) return; var p = pt(e), h = e.target.closest && e.target.closest('[data-h]'), kind = h && h.getAttribute('data-h'), id = h && h.getAttribute('data-id');
    if (SHAPES.indexOf(E.tool) > -1) { var n = add(E.tool, p); E.tool = 'select'; E.drag = {kind: 'new', id: n.id}; commit(); e.preventDefault(); return; }
    if (kind === 'rs') { var r = node(id); E.drag = {kind: 'rs', id: id, p0: p, w: r.w, h: r.h}; }
    else if (kind === 'port' || (E.tool === 'arrow' && kind === 'n')) E.drag = {kind: 'link', id: id, p: p};
    else if (kind === 'n') { var m = node(id); E.sel = {n: id}; E.drag = {kind: 'move', id: id, p0: p, x: m.x, y: m.y}; if (e.altKey) { var cpy = KF.clone(m); cpy.id = newId(); d.nodes.push(cpy); E.sel = {n: cpy.id}; E.drag.id = cpy.id; } }
    else if (kind === 'e') E.sel = {e: +h.getAttribute('data-i')};
    else E.sel = null;
    try { svg.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); draw();
  }
  function move(e) {
    var g = E.drag; if (!g || g.kind === 'new') return; var p = pt(e), n = node(g.id); if (!n && g.kind !== 'link') return;
    if (g.kind === 'move') { n.x = sn(g.x + p[0] - g.p0[0]); n.y = sn(g.y + p[1] - g.p0[1]); }
    else if (g.kind === 'rs') { n.w = Math.max(60, sn(g.w + p[0] - g.p0[0])); n.h = Math.max(40, sn(g.h + p[1] - g.p0[1])); }
    else g.p = p;
    draw();
  }
  function up(e) {
    var g = E.drag; E.drag = null; if (!g) return; try { svg.releasePointerCapture(e.pointerId); } catch (er) {}
    if (g.kind === 'new') { setTimeout(function () { type({n: g.id}); }, 0); return; }
    if (g.kind === 'link') { var a = node(g.id), t = nodeAt(g.p, g.id), made = null;
      if (a && !t && Math.hypot(g.p[0] - center(a)[0], g.p[1] - center(a)[1]) > Math.max(a.w, a.h) * .75) { var s = a.shape === 'text' ? 'box' : a.shape || 'box'; made = add(s, g.p); if (a.color) made.color = a.color; t = made; }
      if (a && t && t.id !== a.id && !d.edges.some(function (x) { return x.from === a.id && x.to === t.id; })) { d.edges.push({from: a.id, to: t.id}); if (!made) E.sel = {e: d.edges.length - 1}; }
      if (E.tool === 'arrow') E.tool = 'select';
      commit(); if (made) setTimeout(function () { type({n: made.id}); }, 0); return; }
    commit();
  }
  function dbl(e) {
    if (E.typing) return; var h = e.target.closest && e.target.closest('[data-h]'), kind = h && h.getAttribute('data-h');
    if (kind === 'n') type({n: h.getAttribute('data-id')});
    else if (kind === 'e') type({e: +h.getAttribute('data-i')});
    else if (!kind) { var n = add('text', pt(e)); commit(); setTimeout(function () { type({n: n.id}); }, 0); }
  }
  function type(target) { // edit a box's words (or a line's label) in place
    E.sel = target; var isE = target.e != null;
    if (isE && d.edges[target.e].text == null) { d.edges[target.e].text = ''; }
    draw(); var t = isE ? st.label[target.e] : st.text[target.n]; if (!t) return;
    var it = item(), before = it.text == null ? '' : String(it.text);
    E.typing = {t: t, before: before, target: target}; fig.classList.add('kfb-typing'); document.documentElement.classList.add('kp-editing-text');
    try { t.contentEditable = 'plaintext-only'; } catch (x) {} if (t.contentEditable !== 'plaintext-only') t.contentEditable = 'true'; t.spellcheck = true; t.focus(); // plain text: a rich paste never lands as HTML
    var rg = document.createRange(); rg.selectNodeContents(t); var s = getSelection(); s.removeAllRanges(); s.addRange(rg);
    t.addEventListener('blur', function () { if (E.typing && E.typing.t === t) finish(true); }, {once: true});
  }
  function finish(keep) {
    var ty = E.typing; if (!ty) return; E.typing = null; fig.classList.remove('kfb-typing'); document.documentElement.classList.remove('kp-editing-text');
    var it = ty.target.e != null ? d.edges[ty.target.e] : node(ty.target.n); ty.t.contentEditable = 'false';
    if (it) { var txt = keep ? ty.t.innerText.replace(/\u00a0/g, ' ').replace(/\n+$/, '').trim() : ty.before; it.text = txt;
      if (ty.target.e != null && !txt) delete it.text;
      if (ty.target.n != null && !txt && it.shape === 'text') { d.nodes = d.nodes.filter(function (n) { return n !== it; }); E.sel = null; } }
    commit();
  }
  ctx.key = function (e) {
    var k = e.key, mod = e.metaKey || e.ctrlKey;
    if (E.typing) { if (k === 'Escape') { finish(false); return true; } if (k === 'Enter' && !e.shiftKey) { finish(true); return true; } return false; }
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '')) return false;
    if (mod && k.toLowerCase() === 'z') { e.shiftKey ? redo() : undo(); return true; }
    if (mod && k.toLowerCase() === 'y') { redo(); return true; }
    if (mod && k.toLowerCase() === 'd') { var it = item(); if (it && E.sel.n != null) { var c = KF.clone(it); c.id = newId(); c.x += snap * 2; c.y += snap * 2; d.nodes.push(c); E.sel = {n: c.id}; commit(); } return true; }
    if (mod || e.altKey) return false;
    if (k === 'Delete' || k === 'Backspace') { del(); return true; }
    if (k === 'Enter' && E.sel) { type(E.sel); return true; }
    if (k === 'Escape') { if (E.tool !== 'select' || E.sel) { E.tool = 'select'; E.sel = null; draw(); return true; } return false; }
    var mv = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[k];
    if (mv) { var n = item(); if (n && E.sel.n != null) { var q = e.shiftKey ? 1 : snap; n.x += mv[0] * q; n.y += mv[1] * q; commit(); } return true; }
    var tool = TOOLS.filter(function (t) { return t[2].toLowerCase() === k.toLowerCase(); })[0]; if (tool) { setTool(tool[0]); return true; }
    return false;
  };
  svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up); svg.addEventListener('dblclick', dbl);
  ctx.onClose(function () {
    if (E.typing) finish(true);
    svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up); svg.removeEventListener('dblclick', dbl);
    st.after = null; ui.remove(); grid.remove(); pat.remove(); st.ui = null; st.vb = null; fig.classList.remove('kfb-tool-add', 'kfb-tool-arrow');
  });
  draw();
}

KF.define('board', {sel: 'figure.kp-board', css: BCSS, render: render, edit: edit});
})();
