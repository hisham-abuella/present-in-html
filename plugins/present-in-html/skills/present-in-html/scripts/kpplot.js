/* kpplot: data plots for present-in-html decks (our own code, no dependencies; inlined by tools/add-figures.mjs after the
   kpfig core). Markup on a slide (data-layout="chart" or "diagram"):
     <figure class="kp-plot" aria-label="Revenue by quarter"> + a child script type="application/json" holding
       {"type":"column","x":["Q1","Q2","Q3"],"series":[{"name":"Revenue","y":[12,18,24]}],"unit":"M","prefix":"$"}
   Types: line, area, column, bar, waterfall, scatter, bubble, pie, donut, heatmap, radar. Colours come from the theme
   (--s1 --s2 --s3 --brand --hot --muted-bar), so the S panel restyles plots without a redraw. Mouse hover shows values;
   legend buttons hide and show a series; "steps": true brings in one series per click. Edit mode (from the core) opens a
   data grid beside the plot and redraws as you type. Text is 24px or more on the 1920 stage. */
(function () {
'use strict';
const KF = window.kpFig;
if (!KF || !KF.define) return;
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const clone = o => JSON.parse(JSON.stringify(o));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('kp-rm');
const FS = {tick: 26, cat: 28, val: 28, note: 28, tip: 28};
const MAXN = 2000; // points per series: a guard, not a design limit
const MAXMARKS = 5000; // values in one plot, all series together: 24 series of 2,000 bars would stall the deck for seconds
const MAXCATS = 400; // categories for bars, columns, waterfall, pie, donut and radar (one mark each, per series)
const MAXHEAT = 80; // rows and columns of a heatmap: 6,400 cells at most, so stored or authored data cannot stall the deck
const TYPES = ['column', 'bar', 'line', 'area', 'waterfall', 'scatter', 'bubble', 'pie', 'donut', 'heatmap', 'radar'];
const FAMILY = t => (t === 'heatmap' ? 'heat' : t === 'scatter' || t === 'bubble' ? 'xy' : 'cat');
const ONE = t => t === 'pie' || t === 'donut' || t === 'waterfall'; // one series only

const CSS = `.kp-plot{position:relative;display:flex;flex-direction:column;min-height:0;margin:0;font-family:var(--f-body);color:var(--ink)}
[data-layout="diagram"]>figure.kp-plot,.slide>figure.kp-plot{flex:1}
.kp-plot>.kpp-legend{display:flex;flex-wrap:wrap;gap:6px 28px;margin:0 0 14px;padding:0}
.kp-plot>.kpp-legend:empty{display:none}
.kpp-key{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:12px;font:500 28px/1.2 var(--f-body);color:var(--ink);cursor:pointer;min-height:44px;padding:0 4px;border-radius:6px}
.kpp-key:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.kpp-key[aria-pressed="false"]{color:var(--ink2);text-decoration:line-through;opacity:.6}
.kpp-key i{display:inline-block;width:26px;height:26px;border-radius:5px;flex:none}
.kpp-key i.ln{height:6px;border-radius:3px}
.kpp-key i.ln.dash{background-image:linear-gradient(90deg,transparent 55%,var(--bg) 55%);background-size:13px 6px}
.kp-plot>.kpp-area{position:relative;flex:1;min-height:0}
.kpp-area>svg{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;direction:ltr}
.kpp-area text{font-family:var(--f-body);fill:var(--ink2);font-size:${FS.tick}px}
.kpp-area text.cat{fill:var(--ink);font-size:${FS.cat}px}
.kpp-area text.val{fill:var(--ink);font-size:${FS.val}px;font-weight:650;font-variant-numeric:tabular-nums}
.kpp-area text.ttl{fill:var(--ink2);font-size:${FS.tick}px}
.kpp-area text.note{fill:var(--brand-text);font-size:${FS.note}px;font-weight:600;paint-order:stroke;stroke:var(--bg);stroke-width:8px;stroke-linejoin:round}
.kpp-area text.on{fill:var(--on-brand)}
.kpp-grid{stroke:var(--rule);stroke-width:1}
.kpp-axis{stroke:var(--rule-strong);stroke-width:2}
.kpp-ref{stroke:var(--hot);stroke-width:3;stroke-dasharray:14 10;fill:none}
.kpp-ln{fill:none;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}
.kpp-ln.dash{stroke-dasharray:16 12}
.kpp-dot{stroke-width:5;fill:var(--bg)}
.kpp-cross{stroke:var(--ink2);stroke-width:2;stroke-dasharray:6 6;pointer-events:none}
.kpp-band{fill:var(--ink);opacity:.06;pointer-events:none}
.kpp-hit{fill:transparent;pointer-events:all}
.kpp-pt{stroke:var(--bg);stroke-width:3}
.kpp-slice{stroke:var(--bg);stroke-width:4}
.kpp-cell{stroke:var(--bg);stroke-width:3}
.kpp-ring{fill:none;stroke:var(--rule);stroke-width:1}
.kpp-tip{position:absolute;z-index:5;pointer-events:none;min-width:200px;max-width:560px;padding:14px 18px;border-radius:var(--radius,10px);background:var(--bg);color:var(--ink);border:2px solid var(--rule-strong);box-shadow:0 10px 30px rgba(0,0,0,.18);font:${FS.tip}px/1.3 var(--f-body);opacity:0;transition:opacity .12s}
.kpp-tip.on{opacity:1}
.kpp-tip b{display:block;font-weight:700;margin-bottom:6px}
.kpp-tip div{display:flex;align-items:center;gap:12px;white-space:nowrap}
.kpp-tip i{width:18px;height:18px;border-radius:4px;flex:none}
.kpp-tip span{margin-inline-start:auto;padding-inline-start:20px;font-family:var(--f-mono);font-variant-numeric:tabular-nums}
.kpp-grow{transform-box:fill-box}
.kpp-up{transform-origin:50% 100%}.kpp-down{transform-origin:50% 0}.kpp-right{transform-origin:0 50%}.kpp-left{transform-origin:100% 50%}
.kpp-pop{transform-box:fill-box;transform-origin:50% 50%}
@keyframes kpp-sy{from{transform:scaleY(0)}}@keyframes kpp-sx{from{transform:scaleX(0)}}
@keyframes kpp-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes kpp-wipe-r{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0 0 0 0)}}
@keyframes kpp-fade{from{opacity:0}}@keyframes kpp-zoom{from{transform:scale(.4);opacity:0}}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-up,.slide.is-current .kp-plot:not(.kpp-still) .kpp-down{animation:kpp-sy .8s cubic-bezier(.2,.7,.2,1) calc(var(--i,0)*.06s) both}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-right,.slide.is-current .kp-plot:not(.kpp-still) .kpp-left{animation:kpp-sx .8s cubic-bezier(.2,.7,.2,1) calc(var(--i,0)*.06s) both}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-wipe{animation:kpp-wipe 1.3s cubic-bezier(.65,0,.35,1) calc(var(--i,0)*.15s) both}
[dir="rtl"] .slide.is-current .kp-plot:not(.kpp-still) .kpp-wipe{animation-name:kpp-wipe-r}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-fade{animation:kpp-fade .6s ease calc(var(--i,0)*.05s + .5s) both}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-pop{animation:kpp-zoom .55s cubic-bezier(.2,.7,.2,1.2) calc(var(--i,0)*.02s) both}
.slide.is-current .kp-plot:not(.kpp-still) .kpp-spin{animation:kpp-zoom .8s cubic-bezier(.2,.7,.2,1) both}
@media (prefers-reduced-motion: reduce){.kp-plot *{animation:none}}
.kp-plot table.kpp-sr{display:block;top:0;inset-inline-start:0}
:root.kp-all .slide.is-current .kp-plot *,:root.kp-rm .slide.is-current .kp-plot *{animation:none}
@media print{.kp-plot *{animation:none}}
.kp-live .kp-plot.kpp-editing .kb:not(.is-on)[data-kb="fade"]{opacity:1}
.kp-plot.kpp-editing{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr);column-gap:28px}
.kp-plot.kpp-editing>.kpp-legend{grid-column:1;grid-row:1}
.kp-plot.kpp-editing>.kpp-area{grid-column:1;grid-row:2}
.kp-plot.kpp-editing>.kpp-edit{grid-column:2;grid-row:1/-1}
.kpp-edit{display:flex;flex-direction:column;gap:12px;min-height:0;max-width:820px;padding:16px;border-radius:var(--radius,10px);background:var(--bg2);border:2px solid var(--rule-strong);color:var(--ink);font:28px/1.2 var(--f-body);box-shadow:0 12px 40px rgba(0,0,0,.18)}
.kpp-etools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.kpp-etools.kpp-inbar{display:contents}
.kpp-edit button,.kpp-edit select{font:600 24px/1 var(--f-body);color:var(--ink);background:var(--bg);border:2px solid var(--rule-strong);border-radius:8px;min-height:48px;padding:0 14px;cursor:pointer}
.kpp-edit button:hover,.kpp-edit select:hover{border-color:var(--brand)}
.kpp-edit :focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.kpp-escroll{overflow:auto;min-height:0;flex:1}
.kpp-etable{border-collapse:separate;border-spacing:4px}
.kpp-etable th{font:600 24px/1.2 var(--f-body);color:var(--ink2);text-align:start;padding:0 4px}
.kpp-etable input{box-sizing:border-box;font:28px/1.2 var(--f-mono);color:var(--ink);background:var(--bg);border:2px solid var(--rule);border-radius:6px;padding:6px 10px;width:7.5ch;min-height:48px}
.kpp-etable input.txt{font-family:var(--f-body);width:9ch}
.kpp-etable thead input{font-weight:700}
.kpp-etable input:focus{border-color:var(--brand);outline:none}
.kpp-etable input.bad{border-color:var(--hot)}
.kpp-ehint{font-size:24px;color:var(--ink2)}
@media print{.kpp-tip,.kpp-edit{display:none}}`;

/* ---------- data ---------- */
const AR = /[\u0660-\u0669\u06F0-\u06F9]/g;
const latin = s => String(s).replace(AR, c => String((c.charCodeAt(0) & 15) % 10)).replace(/\u066B/g, '.').replace(/[\u066C,\s]/g, '');
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; if (v == null || v === '') return null; const n = parseFloat(latin(v).replace(/[^0-9.eE+\-]/g, '')); return isFinite(n) ? n : null; };
const str = v => (v == null ? '' : String(v)).slice(0, 200);
const arr = v => (Array.isArray(v) ? v.slice(0, MAXN) : []);
function norm(raw) { // a clean, bounded copy of what the author wrote: never trust shapes
  const d = raw && typeof raw === 'object' ? raw : {};
  const type = TYPES.includes(d.type) ? d.type : 'column';
  const o = {type, x: arr(d.x).map(str), unit: str(d.unit), prefix: str(d.prefix), stack: !!d.stack, smooth: !!d.smooth, steps: !!d.steps,
    legend: d.legend, title: str(d.title), xlabel: str(d.xlabel), locale: str(d.locale), decimals: d.decimals == null ? null : Math.max(0, Math.min(6, +d.decimals || 0)),
    y: d.y && typeof d.y === 'object' ? {min: num(d.y.min), max: num(d.y.max), log: !!d.y.log, label: str(d.y.label), zero: d.y.zero} : {min: null, max: null, log: false, label: ''},
    x2: d.xaxis && typeof d.xaxis === 'object' ? {min: num(d.xaxis.min), max: num(d.xaxis.max), log: !!d.xaxis.log} : {min: null, max: null, log: false},
    highlight: arr(d.highlight).map(h => ({series: +((h && h.series) || 0) || 0, index: +(h && h.index) || 0})),
    annotations: arr(d.annotations).map(a => ({x: a && a.x, y: num(a && a.y), text: str(a && a.text), series: +((a && a.series) || 0) || 0})),
    lines: arr(d.lines).map(l => ({y: num(l && l.y), text: str(l && l.text)})).filter(l => l.y != null),
    totals: arr(d.totals).map(Number).filter(n => n >= 0), center: str(d.center), yCats: arr(d.yCats).map(str),
    z: arr(d.z).map(r => arr(r).map(num)), colors: d.colors && typeof d.colors === 'object' ? d.colors : {}};
  o.series = arr(d.series).slice(0, 24).map((s, i) => ({name: str(s && s.name) || 'Series ' + (i + 1), y: arr(s && s.y).map(num), color: s && s.color, dash: !!(s && s.dash),
    points: arr(s && s.points).map(p => (Array.isArray(p) ? [num(p[0]), num(p[1]), num(p[2])] : [null, null, null])).filter(p => p[0] != null && p[1] != null)}));
  const per = Math.floor(MAXMARKS / o.series.length), cats = /^(column|bar|waterfall|pie|donut|radar)$/.test(type) ? Math.min(per, MAXCATS) : per;
  o.series.forEach(s => { s.y.length = Math.min(s.y.length, cats); s.points.length = Math.min(s.points.length, per); }); o.x.length = Math.min(o.x.length, FAMILY(type) === 'cat' ? cats : MAXN);
  if (type === 'heatmap') { o.x = o.x.slice(0, MAXHEAT); o.yCats = o.yCats.slice(0, MAXHEAT); o.z = o.z.slice(0, MAXHEAT).map(r => r.slice(0, MAXHEAT)); }
  if (!o.series.length) o.series = [{name: 'Series 1', y: [], points: [], color: null, dash: false}];
  if (FAMILY(type) === 'cat') { const n = Math.max(o.x.length, ...o.series.map(s => s.y.length)); while (o.x.length < n) o.x.push(String(o.x.length + 1)); o.series.forEach(s => { while (s.y.length < n) s.y.push(null); s.y.length = n; }); }
  return o;
}
const DEF = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'color-mix(in srgb,var(--s1) 55%,var(--bg))', 'color-mix(in srgb,var(--s2) 50%,var(--bg))', 'color-mix(in srgb,var(--s1) 50%,var(--ink))', 'color-mix(in srgb,var(--s3) 60%,var(--ink))', 'var(--hot)'];
const NAMED = {s1: 'var(--s1)', s2: 'var(--s2)', s3: 'var(--s3)', brand: 'var(--brand)', hot: 'var(--hot)', muted: 'var(--muted-bar)', ink: 'var(--ink)', ink2: 'var(--ink2)'};
const colorOf = (spec, i) => (typeof spec === 'string' && Object.prototype.hasOwnProperty.call(NAMED, spec) ? NAMED[spec] : null) || (typeof spec === 'string' && /^#[0-9a-f]{3,8}$/i.test(spec) ? spec : DEF[i % DEF.length]);

/* ---------- numbers ---------- */
function locOf(fig, d) { if (d.locale && /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(d.locale)) return d.locale; const l = (fig.closest('[lang]') || document.documentElement).getAttribute('lang') || 'en'; return /^ar/i.test(l) ? 'ar-EG' : l; }
function fmtr(fig, d) {
  const loc = locOf(fig, d);
  const scaleU = /^\s*(k|K|M|B|bn|m|T)\s*$/.test(d.unit);
  return (v, compact) => { if (v == null) return '–'; if (v === 0 && scaleU) return d.prefix + (0).toLocaleString(loc); const a = Math.abs(v); let o;
    try { o = compact && a >= 10000 ? v.toLocaleString(loc, {notation: 'compact', maximumFractionDigits: 1}) : v.toLocaleString(loc, {maximumFractionDigits: d.decimals != null ? d.decimals : a >= 100 ? 0 : a >= 10 ? 1 : 2, minimumFractionDigits: d.decimals != null ? d.decimals : 0}); } catch (e) { o = String(+v.toFixed(2)); }
    return (v < 0 && d.prefix ? '−' + d.prefix + o.replace(/^[-−]/, '') : d.prefix + o) + d.unit; };
}
function nice(lo, hi, count) { const a = nice1(lo, hi, count), b = nice1(lo, hi, count + 1); return (b.hi - b.lo) < (a.hi - a.lo) * .9 && b.ticks.length <= 8 ? b : a; }
function nice1(lo, hi, count) { // 1-2-5 ticks covering [lo, hi]
  if (!(hi > lo)) { const p = Math.abs(lo) || 1; lo -= p / 2; hi += p / 2; if (lo < 0 && hi > 0 === false && lo >= 0) lo = 0; }
  const raw = (hi - lo) / Math.max(1, count), mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, ticks = [];
  if (!isFinite(step) || !(step > 0) || a + step === a || !isFinite(a) || !isFinite(b)) return {lo: lo, hi: hi > lo ? hi : lo + 1, ticks: [lo]}; // numbers too big or too close to step through
  for (let v = a; v <= b + step / 2 && ticks.length < 60; v += step) ticks.push(+v.toPrecision(12));
  return {lo: a, hi: b, ticks};
}
function logTicks(lo, hi) { const a = Math.floor(Math.log10(lo)), b = Math.ceil(Math.log10(hi)), t = []; for (let k = a; k <= b; k++) t.push(Math.pow(10, k)); return {lo: Math.pow(10, a), hi: Math.pow(10, b), ticks: t}; }
let cv; function tw(s, size, fig, bold) { // text width in stage px
  cv = cv || document.createElement('canvas').getContext('2d'); const ff = getComputedStyle(fig).fontFamily || 'sans-serif';
  cv.font = `${bold ? 650 : 400} ${size}px ${ff}`; return cv.measureText(String(s)).width; }

/* ---------- state per figure ---------- */
function stateOf(fig) {
  if (fig._kpp) return fig._kpp;
  const st = fig._kpp = {hidden: new Set(), sg: [], shownAt: 0, rendered: false, editing: null, w: 0, h: 0};
  const slide = fig.closest('.slide');
  if (slide && !slide._kppObs) { slide._kppObs = new MutationObserver(() => { const cur = slide.classList.contains('is-current');
      slide.querySelectorAll('.kp-plot').forEach(f => { const s = f._kpp; if (!s) return; if (cur && !s.cur) s.shownAt = performance.now(); if (!cur && !s.editing) f.classList.remove('kpp-still'); s.cur = cur; }); });
    slide._kppObs.observe(slide, {attributes: true, attributeFilter: ['class']}); }
  if (window.ResizeObserver) { let raf = 0; st.ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const a = fig.querySelector(':scope > .kpp-area'); if (!a || !st.data) return;
      if (Math.abs(a.clientWidth - st.w) > 1 || Math.abs(a.clientHeight - st.h) > 1) render(fig, st.data, {resize: true}); }); }); }
  return st;
}
function partOf(fig, cls, tag, before) { let e = fig.querySelector(':scope > .' + cls); if (!e) { e = el(tag || 'div', cls); before ? fig.insertBefore(e, before) : fig.appendChild(e); } return e; }

/* ---------- render ---------- */
function render(fig, raw, opts) {
  opts = opts || {};
  const st = stateOf(fig), d = norm(raw); st.data = raw;
  const slide = fig.closest('.slide'), cur = slide && slide.classList.contains('is-current');
  if (st.rendered && (st.editing || opts.live || opts.toggle || (cur && performance.now() - st.shownAt > 1400))) fig.classList.add('kpp-still');
  st.rendered = true;
  if (st.editing && JSON.stringify(raw) !== st.editing.sent) st.editing.reload(raw); // Reset or an outside change while the grid is open
  const leg = partOf(fig, 'kpp-legend'), area = partOf(fig, 'kpp-area'), sr = partOf(fig, 'kpp-sr', 'table');
  if (leg.nextElementSibling !== area) fig.insertBefore(area, leg.nextElementSibling);
  sr.className = 'kpp-sr sr-only';
  if (st.ro && !st.roOn) { st.ro.observe(area); st.roOn = true; }
  const W = Math.round(area.clientWidth || num(raw && raw.w) || 1680), H = Math.round(area.clientHeight || num(raw && raw.h) || 560);
  st.w = area.clientWidth; st.h = area.clientHeight;
  const old = area.querySelector(':scope > svg'); if (old) old.remove();
  let tip = area.querySelector(':scope > .kpp-tip'); if (!tip) { tip = el('div', 'kpp-tip'); tip.setAttribute('aria-hidden', 'true'); area.appendChild(tip); }
  tip.classList.remove('on');
  const root = svg('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': d.title || fig.getAttribute('aria-label') || 'Chart', preserveAspectRatio: 'xMidYMid meet'});
  area.insertBefore(root, tip);
  const rtl = getComputedStyle(fig).direction === 'rtl';
  const c = {fig, d, W, H, root, tip, area, rtl, st, fmt: fmtr(fig, d), hidden: st.hidden, col: d.series.map((s, i) => colorOf(s.color, i))};
  c.group = (i, parent) => { // one <g> per series; with "steps" it is a build the engine reveals, kept across redraws
    if (!d.steps) return svg('g', null, parent || root);
    let g = st.sg[i]; if (!g) { g = st.sg[i] = svg('g', {class: 'kpp-sg', 'data-build': 'fade', 'data-order': i + 1}); }
    while (g.firstChild) g.firstChild.remove(); (parent || root).appendChild(g); return g; };
  legend(c, leg);
  try { ({heat: heatmap, xy: scatter, cat: d.type === 'pie' || d.type === 'donut' ? pie : d.type === 'radar' ? radar : cartesian})[FAMILY(d.type)](c); }
  catch (e) { console.error('kpplot:', e); }
  table(c, sr);
}

function legend(c, leg) {
  const {d} = c; leg.textContent = '';
  const slices = d.type === 'pie' || d.type === 'donut', items = slices ? d.x.map((n, i) => ({n, col: colorOf((d.colors || {})[i], i), i})) : d.series.map((s, i) => ({n: s.name, col: c.col[i], i, dash: s.dash}));
  const show = d.legend === true || (d.legend !== false && (slices ? items.length > 1 : items.length > 1) && d.type !== 'heatmap' && d.type !== 'waterfall');
  if (!show) return;
  const line = /line|radar/.test(d.type);
  items.forEach(it => { const b = el('button', 'kpp-key'); b.type = 'button'; const sw = el('i', line ? 'ln' + (it.dash ? ' dash' : '') : ''); sw.style.background = it.col; if (line && it.dash) sw.style.backgroundImage = 'linear-gradient(90deg,transparent 55%,var(--bg2) 55%)';
    b.append(sw, document.createTextNode(it.n)); b.setAttribute('aria-pressed', String(!c.hidden.has(it.i)));
    b.addEventListener('click', e => { e.stopPropagation(); const h = c.hidden; if (h.has(it.i)) h.delete(it.i); else if (h.size < items.length - 1) h.add(it.i); render(c.fig, c.st.data, {toggle: true}); });
    leg.appendChild(b); });
}

function table(c, t) { // the numbers for screen readers (the svg is role=img)
  const {d, fmt} = c; t.textContent = '';
  const cap = el('caption', '', d.title || c.fig.getAttribute('aria-label') || 'Chart data'); t.appendChild(cap);
  const row = (cells, th) => { const r = el('tr'); cells.forEach((x, k) => r.appendChild(el(th || k === 0 ? 'th' : 'td', '', x))); t.appendChild(r); };
  const fam = FAMILY(d.type);
  if (fam === 'heat') { row([''].concat(d.x), true); d.yCats.forEach((y, r) => row([y].concat(d.x.map((_, k) => fmt((d.z[r] || [])[k]))))); }
  else if (fam === 'xy') d.series.forEach(s => { row([s.name, 'x', 'y'].concat(d.type === 'bubble' ? ['size'] : []), true); s.points.forEach(p => row(['', fmt(p[0]), fmt(p[1])].concat(d.type === 'bubble' ? [fmt(p[2])] : []))); });
  else { row([''].concat(d.series.map(s => s.name)), true); d.x.forEach((x, i) => row([x].concat(d.series.map(s => fmt(s.y[i]))))); }
}

/* ---------- tooltips ---------- */
function tipShow(c, px, py, head, rows) {
  const {tip, W, H} = c; tip.textContent = '';
  if (head) tip.appendChild(el('b', '', head));
  rows.forEach(r => { const dv = el('div'); const i = el('i'); i.style.background = r.col; dv.append(i, document.createTextNode(r.name)); dv.appendChild(el('span', '', r.val)); tip.appendChild(dv); });
  tip.classList.add('on');
  const tw0 = tip.offsetWidth, th0 = tip.offsetHeight; let x = px + 28, y = py - th0 / 2;
  if (x + tw0 > W) x = px - 28 - tw0; if (x < 0) x = 0; y = Math.max(0, Math.min(H - th0, y));
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
const tipHide = c => c.tip.classList.remove('on');
function local(c, e) { const r = c.area.getBoundingClientRect(), k = c.area.offsetWidth ? r.width / c.area.offsetWidth : 1; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; }
function hover(c, target, fn) { // fn(x, y) -> {head, rows, px, py} | null
  target.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const [x, y] = local(c, e), r = fn(x, y); if (r) tipShow(c, r.px != null ? r.px : x, r.py != null ? r.py : y, r.head, r.rows); else tipHide(c); });
  target.addEventListener('pointerleave', () => { tipHide(c); fn(null); });
}

/* ---------- cartesian: column, bar, line, area, waterfall ---------- */
function cartesian(c) {
  const {d, W, H, root, fmt} = c, horiz = d.type === 'bar', n = d.x.length;
  const vis = d.series.map((s, i) => i).filter(i => !c.hidden.has(i) && !(ONE(d.type) && i > 0));
  const stack = d.stack && /column|bar|area/.test(d.type);
  // value extent
  let lo = Infinity, hi = -Infinity; const see = v => { if (v == null) return; lo = Math.min(lo, v); hi = Math.max(hi, v); };
  let wf = null;
  if (d.type === 'waterfall') { wf = []; let run = 0; const s = d.series[0]; for (let i = 0; i < n; i++) { const v = s.y[i] || 0; if (i === 0 && !d.totals.includes(0)) { wf.push({a: 0, b: v, tot: true}); run = v; } else if (d.totals.includes(i)) { wf.push({a: 0, b: run, tot: true}); } else { wf.push({a: run, b: run + v, up: v >= 0}); run += v; } } wf.forEach(w => { see(w.a); see(w.b); }); see(0); }
  else if (stack) { for (let i = 0; i < n; i++) { let p = 0, m = 0; vis.forEach(k => { const v = d.series[k].y[i]; if (v == null) return; if (v >= 0) p += v; else m += v; }); see(p); see(m); } see(0); }
  else vis.forEach(k => d.series[k].y.forEach(see));
  if (lo === Infinity) { lo = 0; hi = 1; }
  const bars = /column|bar|waterfall/.test(d.type) || (d.type === 'area');
  const logY = d.y.log && d.type === 'line' && lo > 0;
  if (!logY && (bars || d.y.zero === true || (lo >= 0 && lo < (hi - lo) * 0.4))) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (!bars && !logY && d.y.zero !== true && lo !== 0) { const pad = (hi - lo) * 0.08; lo -= pad; hi += pad; }
  if (d.y.min != null) lo = d.y.min; if (d.y.max != null) hi = d.y.max;
  d.lines.forEach(l => see(l.y)); if (d.lines.length) { lo = Math.min(lo, ...d.lines.map(l => l.y)); hi = Math.max(hi, ...d.lines.map(l => l.y)); }
  const T = logY ? logTicks(lo, hi) : nice(lo, hi, horiz ? 5 : Math.max(3, Math.min(6, Math.round(H / 110))));
  if (d.y.min != null) T.lo = d.y.min; if (d.y.max != null) T.hi = d.y.max;
  T.ticks = T.ticks.filter(t => t >= T.lo - 1e-9 && t <= T.hi + 1e-9);
  const showVals = (/column|bar|waterfall/.test(d.type)) && n <= 16 && (vis.length === 1 || stack || d.type === 'waterfall');
  const tickW = Math.max(...T.ticks.map(t => tw(fmt(t, true), FS.tick, c.fig)), 10);
  const catW = Math.max(...d.x.map(x => tw(x, FS.cat, c.fig)), 10);
  // margins
  const m = {t: showVals && !horiz ? 46 : 18, r: 24, b: 0, l: 0};
  if (horiz) { m.l = Math.min(W * 0.36, catW + 24); m.b = FS.tick + 22 + (d.y.label ? 44 : 0); m.r = showVals ? Math.max(...d.x.map((_, i) => tw(fmt(stackTotal(i)), FS.val, c.fig, true))) + 24 : 40; }
  else { m.l = tickW + 22 + (d.y.label ? 44 : 0); m.b = FS.cat + 24 + (d.xlabel ? 44 : 0);
    if (d.type === 'line' && vis.length) m.r = Math.max(m.r, Math.max(...vis.map(k => tw(fmt(last(d.series[k].y)), FS.val, c.fig, true))) + 30); }
  function stackTotal(i) { if (d.type === 'waterfall') return wf[i].tot ? wf[i].b : (d.series[0].y[i] || 0); return stack ? vis.reduce((a, k) => a + (d.series[k].y[i] || 0), 0) : d.series[vis[0]] ? d.series[vis[0]].y[i] : null; }
  const P = {x: m.l, y: m.t, w: Math.max(40, W - m.l - m.r), h: Math.max(40, H - m.t - m.b)};
  const L = logY ? v => Math.log10(Math.max(v, 1e-12)) : v => v, span = (L(T.hi) - L(T.lo)) || 1;
  const vpos = v => (horiz ? P.x + (L(v) - L(T.lo)) / span * P.w : P.y + P.h - (L(v) - L(T.lo)) / span * P.h);
  const band = (horiz ? P.h : P.w) / Math.max(1, n);
  const cpos = i => { const p = (horiz ? P.y : P.x) + band * (i + .5); return horiz || !c.rtl ? p : P.x + P.w - (p - P.x); };
  const linePos = i => { if (n < 2 || /column|bar|waterfall/.test(d.type)) return cpos(i); const p = P.x + P.w * i / (n - 1); return c.rtl ? P.x + P.w - (p - P.x) : p; }; // lines use the full width
  const xAt = d.type === 'line' || d.type === 'area' ? linePos : cpos;
  if (d.type === 'line' || d.type === 'area') { P.x += 0; }
  // grid + value ticks
  const gax = svg('g', {class: 'kpp-axes'}, root);
  T.ticks.forEach(t => { const p = vpos(t);
    if (horiz) { svg('line', {class: 'kpp-grid', x1: p, x2: p, y1: P.y, y2: P.y + P.h}, gax); svg('text', {x: p, y: P.y + P.h + FS.tick + 10, 'text-anchor': 'middle'}, gax).textContent = fmt(t, true); }
    else { svg('line', {class: 'kpp-grid', x1: P.x, x2: P.x + P.w, y1: p, y2: p}, gax); const tx = svg('text', {x: c.rtl ? P.x + P.w + 14 : P.x - 14, y: p + FS.tick * .35, 'text-anchor': c.rtl ? 'start' : 'end'}, gax); tx.textContent = fmt(t, true); } });
  if (!c.rtl || horiz) { /* value axis labels sit left (ltr); the rtl case is handled by the anchors above */ }
  if (c.rtl && !horiz) { m.r = Math.max(m.r, tickW + 22); }
  const zero = vpos(T.lo <= 0 && T.hi >= 0 ? 0 : T.lo);
  if (horiz) svg('line', {class: 'kpp-axis', x1: zero, x2: zero, y1: P.y, y2: P.y + P.h}, gax); else svg('line', {class: 'kpp-axis', x1: P.x, x2: P.x + P.w, y1: zero, y2: zero}, gax);
  // category labels (thinned when they would collide)
  const every = Math.max(1, Math.ceil((catW + 18) / (horiz ? Math.max(FS.cat * 1.3, band) * (catW + 18) / (FS.cat * 1.3) : (d.type === 'line' || d.type === 'area') && n > 1 ? P.w / (n - 1) : band)));
  d.x.forEach((x, i) => { if (horiz) { svg('text', {class: 'cat', x: P.x - 14, y: cpos(i) + FS.cat * .35, 'text-anchor': 'end'}, gax).textContent = x; return; }
    if (i % every && i !== n - 1) return; const p = xAt(i), hw = tw(x, FS.cat, c.fig) / 2; let anchor = 'middle'; if (p - hw < 0) anchor = 'start'; else if (p + hw > W) anchor = 'end';
    svg('text', {class: 'cat', x: p, y: P.y + P.h + FS.cat + 12, 'text-anchor': anchor}, gax).textContent = x; });
  if (d.y.label) { if (horiz) svg('text', {class: 'ttl', x: P.x + P.w / 2, y: H - 6, 'text-anchor': 'middle'}, gax).textContent = d.y.label;
    else { const tx = svg('text', {class: 'ttl', x: 0, y: 0, 'text-anchor': 'middle', transform: `translate(${c.rtl ? W - 10 : FS.tick}, ${P.y + P.h / 2}) rotate(-90)`}, gax); tx.textContent = d.y.label; } }
  if (d.xlabel && !horiz) svg('text', {class: 'ttl', x: P.x + P.w / 2, y: H - 14, 'text-anchor': 'middle'}, gax).textContent = d.xlabel;
  // highlight
  const hi1 = new Set(d.highlight.map(h => h.series + ':' + h.index)), anyHi = hi1.size > 0;
  // series
  const plot = svg('g', {class: 'kpp-data'}, root);
  if (/column|bar/.test(d.type)) {
    const gw = band * (vis.length > 1 && !stack ? .8 : .62), sw = stack ? gw : gw / Math.max(1, vis.length), base = [], neg = [];
    vis.forEach((k, j) => { const g = c.group(k, plot), s = d.series[k];
      s.y.forEach((v, i) => { if (v == null) return; let a, b; if (stack) { const ref = v >= 0 ? base : neg; a = ref[i] || 0; b = a + v; ref[i] = b; } else { a = 0; b = v; }
        const p0 = vpos(Math.max(T.lo, Math.min(T.hi, a))), p1 = vpos(Math.max(T.lo, Math.min(T.hi, b))), off = stack ? -gw / 2 : -gw / 2 + j * sw;
        const fill = anyHi && !hi1.has(k + ':' + i) ? 'var(--muted-bar)' : c.col[k];
        const r = horiz ? {x: Math.min(p0, p1), y: cpos(i) + off + (stack ? 0 : 2), width: Math.abs(p1 - p0), height: Math.max(1, sw - (stack ? 0 : 4))}
          : {x: cpos(i) + off + (stack ? 0 : 2) * (c.rtl ? -1 : 1), y: Math.min(p0, p1), width: Math.max(1, sw - (stack ? 0 : 4)), height: Math.abs(p1 - p0)};
        if (!horiz && c.rtl && !stack) r.x = cpos(i) - off - sw + 2;
        const dir = horiz ? (v >= 0 ? 'kpp-right' : 'kpp-left') : (v >= 0 ? 'kpp-up' : 'kpp-down');
        const rect = svg('rect', Object.assign(r, {class: 'kpp-bar kpp-grow ' + dir, fill, rx: Math.min(6, r.width / 3, r.height / 3), style: `--i:${i + j}`}), g);
        if (showVals && !stack) valLabel(g, i, v, rect); }); });
    if (showVals && stack) d.x.forEach((_, i) => valLabel(plot, i, stackTotal(i)));
    function valLabel(g, i, v, rect) { if (v == null) return; const t = fmt(v);
      if (horiz) { const p = vpos(stack ? (base[i] || 0) + 0 : v); svg('text', {class: 'val kpp-fade', x: (v >= 0 || stack ? Math.max(p, zero) + 12 : p - 12), y: cpos(i) + FS.val * .35 + (stack || vis.length === 1 ? 0 : (vis.indexOf(rect ? vis[0] : 0)) * 0), 'text-anchor': v >= 0 || stack ? 'start' : 'end', style: `--i:${i}`}, g).textContent = t; }
      else { const top = stack ? vpos(Math.max(base[i] || 0, 0)) : vpos(Math.max(v, 0)), bottom = vpos(Math.min(v, 0)); svg('text', {class: 'val kpp-fade', x: rect ? +rect.getAttribute('x') + +rect.getAttribute('width') / 2 : cpos(i), y: v >= 0 || stack ? top - 12 : bottom + FS.val + 6, 'text-anchor': 'middle', style: `--i:${i}`}, g).textContent = t; } }
  } else if (d.type === 'waterfall') {
    const g = c.group(0, plot), gw = band * .62, cc = d.colors || {}, sameHot = KF.css(c.fig, '--hot') === KF.css(c.fig, '--brand') || KF.css(c.fig, '--hot') === KF.css(c.fig, '--s1');
    const downCol = cc.down ? colorOf(cc.down, 7) : sameHot ? 'var(--muted-bar)' : 'var(--hot)';
    wf.forEach((w, i) => { const p0 = vpos(w.a), p1 = vpos(w.b), fill = w.tot ? colorOf(cc.total || 's2', 1) : w.up ? colorOf(cc.up || 's1', 0) : downCol;
      svg('rect', {class: 'kpp-bar kpp-grow ' + (w.b >= w.a ? 'kpp-up' : 'kpp-down'), x: cpos(i) - gw / 2, y: Math.min(p0, p1), width: gw, height: Math.max(1, Math.abs(p1 - p0)), fill, rx: 4, style: `--i:${i}`}, g);
      if (i < n - 1) { const nx = cpos(i + 1); svg('line', {class: 'kpp-grid', x1: cpos(i) + gw / 2 * (c.rtl ? -1 : 1), x2: nx - gw / 2 * (c.rtl ? -1 : 1), y1: p1, y2: p1, 'stroke-dasharray': '6 6'}, g); }
      const v = w.tot ? w.b : d.series[0].y[i]; svg('text', {class: 'val kpp-fade', x: cpos(i), y: Math.min(p0, p1) - 12, 'text-anchor': 'middle', style: `--i:${i}`}, g).textContent = (w.tot || v < 0 ? '' : '+') + fmt(v); });
  } else { // line, area
    const base = [];
    vis.forEach((k, j) => { const g = c.group(k, plot), s = d.series[k], col = c.col[k];
      const pts = s.y.map((v, i) => { if (v == null) return null; let a = 0, b = v; if (stack) { a = base[i] || 0; b = a + v; base[i] = b; } return [xAt(i), vpos(Math.max(T.lo, Math.min(T.hi, b))), vpos(Math.max(T.lo, Math.min(T.hi, a)))]; });
      const wrap = svg('g', {class: 'kpp-wipe', style: `--i:${j}`}, g);
      runs(pts).forEach(run => { const top = pathOf(run.map(p => [p[0], p[1]]), d.smooth);
        if (d.type === 'area') { const bot = run.slice().reverse().map(p => [p[0], p[2]]); svg('path', {d: top + 'L' + pathOf(bot, d.smooth).slice(1) + 'Z', fill: col, 'fill-opacity': stack ? .55 : .22, stroke: 'none'}, wrap); }
        svg('path', {class: 'kpp-ln' + (s.dash ? ' dash' : ''), d: top, stroke: col}, wrap); });
      const few = pts.filter(Boolean).length <= 24;
      pts.forEach((p, i) => { if (!p) return; const h = hi1.has(k + ':' + i); if (few || h) svg('circle', {class: 'kpp-dot kpp-pop', cx: p[0], cy: p[1], r: h ? 13 : 8, stroke: col, fill: h ? col : null, style: `--i:${i}`}, g);
        if (h) svg('text', {class: 'val kpp-fade', x: p[0], y: p[1] - 26, 'text-anchor': 'middle'}, g).textContent = fmt(s.y[i]); });
      const li = lastIdx(pts); if (d.type === 'line' && li > -1 && !hi1.has(k + ':' + li) && vis.length <= 4) { const p = pts[li]; svg('text', {class: 'val kpp-fade', x: p[0] + (c.rtl ? -20 : 20), y: p[1] + FS.val * .35, 'text-anchor': c.rtl ? 'end' : 'start', fill: col}, g).textContent = fmt(s.y[li]); } });
  }
  // reference lines + annotations
  d.lines.forEach(l => { const p = vpos(l.y); if (horiz) { svg('line', {class: 'kpp-ref', x1: p, x2: p, y1: P.y, y2: P.y + P.h}, root); if (l.text) svg('text', {class: 'note', x: p + 10, y: P.y + FS.note, 'text-anchor': 'start'}, root).textContent = l.text; }
    else { svg('line', {class: 'kpp-ref', x1: P.x, x2: P.x + P.w, y1: p, y2: p}, root); if (l.text) svg('text', {class: 'note', x: c.rtl ? P.x + 6 : P.x + P.w - 6, y: p - 12, 'text-anchor': c.rtl ? 'start' : 'end'}, root).textContent = l.text; } });
  d.annotations.forEach(a => { const i = typeof a.x === 'number' && !d.x.includes(String(a.x)) ? a.x : d.x.indexOf(String(a.x)); if (i < 0 || i >= n) return;
    const s = d.series[a.series] || d.series[0], v = a.y != null ? a.y : s.y[i]; if (v == null) return;
    const px = horiz ? vpos(v) : xAt(i), py = horiz ? cpos(i) : vpos(v), ty = Math.max(FS.note + 4, py - 70);
    const g = svg('g', {class: 'kpp-fade', style: '--i:6'}, root);
    if (!horiz) svg('line', {class: 'kpp-cross', x1: px, x2: px, y1: py - 14, y2: ty + 10, style: 'stroke:var(--brand-text);stroke-dasharray:none'}, g);
    const anchor = px > P.x + P.w * .8 ? 'end' : px < P.x + P.w * .2 ? 'start' : 'middle';
    svg('text', {class: 'note', x: horiz ? px + 16 : px, y: horiz ? py - 24 : ty, 'text-anchor': horiz ? 'start' : anchor}, g).textContent = a.text; });
  // hover
  const cross = svg('line', {class: 'kpp-cross', visibility: 'hidden'}, root), bandR = svg('rect', {class: 'kpp-band', visibility: 'hidden'}, root);
  const hit = svg('rect', {class: 'kpp-hit', x: P.x, y: P.y, width: P.w, height: P.h}, root);
  hover(c, hit, (x, y) => { if (x == null) { cross.setAttribute('visibility', 'hidden'); bandR.setAttribute('visibility', 'hidden'); return null; }
    let i; if (horiz) i = Math.floor((y - P.y) / band); else if ((d.type === 'line' || d.type === 'area') && n > 1) { let f = (x - P.x) / P.w; if (c.rtl) f = 1 - f; i = Math.round(f * (n - 1)); } else { let f = (x - P.x) / band; if (c.rtl) f = n - f; i = Math.floor(f); }
    i = Math.max(0, Math.min(n - 1, i));
    if (d.type === 'line' || d.type === 'area') { const p = xAt(i); cross.setAttribute('x1', p); cross.setAttribute('x2', p); cross.setAttribute('y1', P.y); cross.setAttribute('y2', P.y + P.h); cross.setAttribute('visibility', 'visible'); }
    else if (horiz) { bandR.setAttribute('x', P.x); bandR.setAttribute('width', P.w); bandR.setAttribute('y', P.y + band * i); bandR.setAttribute('height', band); bandR.setAttribute('visibility', 'visible'); }
    else { bandR.setAttribute('x', cpos(i) - band / 2); bandR.setAttribute('width', band); bandR.setAttribute('y', P.y); bandR.setAttribute('height', P.h); bandR.setAttribute('visibility', 'visible'); }
    const rows = d.type === 'waterfall' ? [{name: wf[i].tot ? 'Total' : 'Change', col: wf[i].tot ? colorOf((d.colors || {}).total || 's2', 1) : c.col[0], val: fmt(wf[i].tot ? wf[i].b : d.series[0].y[i])}].concat(wf[i].tot ? [] : [{name: 'Running', col: 'transparent', val: fmt(wf[i].b)}])
      : vis.map(k => ({name: d.series[k].name, col: c.col[k], val: fmt(d.series[k].y[i])}));
    if (stack && vis.length > 1) rows.push({name: 'Total', col: 'transparent', val: fmt(stackTotal(i))});
    return {head: d.x[i], rows, px: horiz ? x : xAt(i), py: horiz ? P.y + band * (i + .5) : y}; });
}
const runs = pts => { const out = []; let cur = []; pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { out.push(cur); cur = []; } }); if (cur.length) out.push(cur); return out; };
const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
const lastIdx = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i]) return i; return -1; };
function pathOf(p, smooth) { // straight segments, or a Catmull-Rom curve through the points
  if (!p.length) return ''; if (p.length === 1) return `M${p[0][0]} ${p[0][1]}h0.01`;
  if (!smooth || p.length < 3) return 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
  let s = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], q = p[i + 1], e = p[i + 2] || q;
    s += `C${(b[0] + (q[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (q[1] - a[1]) / 6).toFixed(1)} ${(q[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(q[1] - (e[1] - b[1]) / 6).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }
  return s;
}

/* ---------- scatter, bubble ---------- */
function scatter(c) {
  const {d, W, H, root, fmt} = c, vis = d.series.map((s, i) => i).filter(i => !c.hidden.has(i));
  const all = vis.flatMap(k => d.series[k].points);
  const ext = (k, a, b) => { let lo = Math.min(...all.map(p => p[k])), hi = Math.max(...all.map(p => p[k])); if (!isFinite(lo)) { lo = 0; hi = 1; } if (a != null) lo = a; if (b != null) hi = b; return [lo, hi]; };
  const [x0, x1] = ext(0, d.x2.min, d.x2.max), [y0, y1] = ext(1, d.y.min, d.y.max);
  const pad = (a, b, fixed) => { if (fixed) return [a, b]; const p = (b - a) * .06 || 1; return [a - p, b + p]; };
  const lx = d.x2.log && x0 > 0, ly = d.y.log && y0 > 0;
  const TX = lx ? logTicks(x0, x1) : nice(...pad(x0, x1, d.x2.min != null && d.x2.max != null), 6), TY = ly ? logTicks(y0, y1) : nice(...pad(y0, y1, d.y.min != null && d.y.max != null), Math.max(3, Math.min(6, Math.round(H / 110))));
  if (d.y.min != null) TY.lo = d.y.min; if (d.y.max != null) TY.hi = d.y.max; if (d.x2.min != null) TX.lo = d.x2.min; if (d.x2.max != null) TX.hi = d.x2.max;
  TY.ticks = TY.ticks.filter(t => t >= TY.lo - 1e-9 && t <= TY.hi + 1e-9); TX.ticks = TX.ticks.filter(t => t >= TX.lo - 1e-9 && t <= TX.hi + 1e-9);
  const tickW = Math.max(...TY.ticks.map(t => tw(fmt(t, true), FS.tick, c.fig)), 10);
  const maxR = d.type === 'bubble' ? Math.min(70, H / 8) : 10;
  const P = {x: tickW + 22 + (d.y.label ? 44 : 0) + (d.type === 'bubble' ? maxR / 2 : 0), y: 18 + (d.type === 'bubble' ? maxR / 2 : 0)};
  P.w = Math.max(40, W - P.x - 30 - (d.type === 'bubble' ? maxR / 2 : 0)); P.h = Math.max(40, H - P.y - FS.tick - 24 - (d.xlabel ? 44 : 0) - (d.type === 'bubble' ? maxR / 2 : 0));
  const sc = (T, log, a, len, flip) => v => { const f = log ? (Math.log10(v) - Math.log10(T.lo)) / (Math.log10(T.hi) - Math.log10(T.lo) || 1) : (v - T.lo) / (T.hi - T.lo || 1); return flip ? a + len - f * len : a + f * len; };
  const X = sc(TX, lx, P.x, P.w, c.rtl), Y = sc(TY, ly, P.y, P.h, true);
  const gax = svg('g', null, root);
  TY.ticks.forEach(t => { const p = Y(t); svg('line', {class: 'kpp-grid', x1: P.x, x2: P.x + P.w, y1: p, y2: p}, gax); svg('text', {x: P.x - 14, y: p + FS.tick * .35, 'text-anchor': 'end'}, gax).textContent = fmt(t, true); });
  TX.ticks.forEach(t => { const p = X(t); svg('line', {class: 'kpp-grid', x1: p, x2: p, y1: P.y, y2: P.y + P.h}, gax); svg('text', {x: p, y: P.y + P.h + FS.tick + 12, 'text-anchor': 'middle'}, gax).textContent = fmtX(t); });
  function fmtX(v) { return fmtr(c.fig, Object.assign({}, d, {unit: d.xunit || '', prefix: ''}))(v, true); }
  svg('line', {class: 'kpp-axis', x1: P.x, x2: P.x + P.w, y1: P.y + P.h, y2: P.y + P.h}, gax);
  if (d.y.label) svg('text', {class: 'ttl', 'text-anchor': 'middle', transform: `translate(${FS.tick}, ${P.y + P.h / 2}) rotate(-90)`}, gax).textContent = d.y.label;
  if (d.xlabel) svg('text', {class: 'ttl', x: P.x + P.w / 2, y: H - 14, 'text-anchor': 'middle'}, gax).textContent = d.xlabel;
  const smax = Math.max(1e-9, ...all.map(p => Math.abs(p[2] || 0))), dots = [];
  vis.forEach(k => { const g = c.group(k, root), col = c.col[k];
    d.series[k].points.forEach((p, i) => { if (lx && p[0] <= 0 || ly && p[1] <= 0) return; const r = d.type === 'bubble' ? Math.max(6, Math.sqrt(Math.abs(p[2] || 0) / smax) * maxR) : 10;
      const e = svg('circle', {class: 'kpp-pt kpp-pop', cx: X(p[0]), cy: Y(p[1]), r, fill: col, 'fill-opacity': d.type === 'bubble' ? .72 : .9, style: `--i:${i}`}, g); dots.push({e, k, p, x: X(p[0]), y: Y(p[1]), r}); }); });
  d.annotations.forEach(a => { const x = num(a.x); if (x == null || a.y == null) return; const px = X(x), py = Y(a.y); svg('text', {class: 'note kpp-fade', x: px + 16, y: py - 16, 'text-anchor': px > P.x + P.w * .75 ? 'end' : 'start'}, root).textContent = a.text; });
  const ring = svg('circle', {class: 'kpp-cross', visibility: 'hidden', fill: 'none', style: 'stroke-dasharray:none;stroke-width:3'}, root);
  const hit = svg('rect', {class: 'kpp-hit', x: P.x - maxR, y: P.y - maxR, width: P.w + 2 * maxR, height: P.h + 2 * maxR}, root);
  hover(c, hit, (x, y) => { if (x == null) { ring.setAttribute('visibility', 'hidden'); return null; }
    let best = null, bd = 1e9; dots.forEach(o => { const dd = Math.hypot(o.x - x, o.y - y) - o.r; if (dd < bd) { bd = dd; best = o; } }); if (!best || bd > 40) { ring.setAttribute('visibility', 'hidden'); return null; }
    ring.setAttribute('cx', best.x); ring.setAttribute('cy', best.y); ring.setAttribute('r', best.r + 6); ring.setAttribute('visibility', 'visible');
    const s = d.series[best.k], rows = [{name: d.xlabel || 'x', col: c.col[best.k], val: fmtX(best.p[0])}, {name: d.y.label || 'y', col: 'transparent', val: fmt(best.p[1])}];
    if (d.type === 'bubble') rows.push({name: d.sizeLabel || 'size', col: 'transparent', val: fmtr(c.fig, Object.assign({}, d, {unit: '', prefix: ''}))(best.p[2])});
    return {head: s.name, rows, px: best.x + best.r, py: best.y}; });
}

/* ---------- pie, donut ---------- */
function pie(c) {
  const {d, W, H, root, fmt} = c, s = d.series[0], cc = d.colors || {};
  const items = d.x.map((n, i) => ({n, v: Math.max(0, s.y[i] || 0), i, col: colorOf(cc[i], i)})).filter(o => !c.hidden.has(o.i) && o.v > 0);
  const tot = items.reduce((a, o) => a + o.v, 0) || 1;
  const labW = Math.max(0, ...items.map(o => tw(o.n + '  100%', FS.cat, c.fig))) + 40;
  const R = Math.max(60, Math.min(H / 2 - 40, (W - 2 * labW) / 2 - 20)), cx = W / 2, cy = H / 2, r0 = d.type === 'donut' ? R * .58 : 0;
  const hi = new Set(d.highlight.map(h => h.index));
  const g0 = svg('g', {class: 'kpp-spin', style: `transform-origin:${cx}px ${cy}px;transform-box:view-box`}, root);
  let a = -Math.PI / 2; const segs = [];
  const P = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  items.forEach((o, j) => { const da = o.v / tot * Math.PI * 2, b = a + da, mid = a + da / 2, out = hi.has(o.i) ? 18 : 0, ox = Math.cos(mid) * out, oy = Math.sin(mid) * out;
    const g = c.group(d.steps ? o.i : 0, g0);
    const big = da > Math.PI ? 1 : 0, [x1, y1] = P(R, a), [x2, y2] = P(R, b - 1e-6);
    let path; if (items.length === 1) path = r0 ? `M${cx + R} ${cy}A${R} ${R} 0 1 1 ${cx - R} ${cy}A${R} ${R} 0 1 1 ${cx + R} ${cy}M${cx + r0} ${cy}A${r0} ${r0} 0 1 0 ${cx - r0} ${cy}A${r0} ${r0} 0 1 0 ${cx + r0} ${cy}Z` : `M${cx + R} ${cy}A${R} ${R} 0 1 1 ${cx - R} ${cy}A${R} ${R} 0 1 1 ${cx + R} ${cy}Z`;
    else if (r0) { const [x3, y3] = P(r0, b - 1e-6), [x4, y4] = P(r0, a); path = `M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r0} ${r0} 0 ${big} 0 ${x4} ${y4}Z`; }
    else path = `M${cx} ${cy}L${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}Z`;
    const e = svg('path', {class: 'kpp-slice', d: path, fill: o.col, 'fill-rule': 'evenodd', transform: out ? `translate(${ox} ${oy})` : null}, g); segs.push({e, o, mid, a, b});
    const pct = o.v / tot;
    if (pct >= .03) { const [lx, ly] = P(R + 40, mid), right = Math.cos(mid) >= 0, [ax, ay] = P(R + 6, mid);
      svg('line', {class: 'kpp-grid', x1: ax + ox, y1: ay + oy, x2: lx + ox - (right ? 8 : -8), y2: ly + oy, style: 'stroke:var(--ink2)'}, g);
      const t = svg('text', {class: 'cat', x: lx + ox, y: ly + oy + FS.cat * .35, 'text-anchor': right ? 'start' : 'end'}, g); t.textContent = o.n + '  '; const ts = svg('tspan', {class: 'val', style: 'font-size:28px'}, t); ts.textContent = pctFmt(c, pct); }
    a = b; });
  if (r0) { const ct = d.center || fmt(items.reduce((x, o) => x + o.v, 0)); svg('text', {class: 'val', x: cx, y: cy + 18, 'text-anchor': 'middle', style: `font-size:${Math.max(28, Math.min(72, r0 / 2.2))}px`}, root).textContent = ct; }
  segs.forEach(sg => { sg.e.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const [x, y] = local(c, e); tipShow(c, x, y, sg.o.n, [{name: s.name, col: sg.o.col, val: fmt(sg.o.v)}, {name: 'Share', col: 'transparent', val: pctFmt(c, sg.o.v / tot)}]); });
    sg.e.addEventListener('pointerleave', () => tipHide(c)); });
}
const pctFmt = (c, p) => { try { return p.toLocaleString(locOf(c.fig, c.d), {style: 'percent', maximumFractionDigits: p < .1 ? 1 : 0}); } catch (e) { return Math.round(p * 100) + '%'; } };

/* ---------- radar ---------- */
function radar(c) {
  const {d, W, H, root, fmt} = c, n = d.x.length, vis = d.series.map((s, i) => i).filter(i => !c.hidden.has(i));
  if (n < 3) return cartesian(Object.assign(c, {d: Object.assign({}, d, {type: 'line'})}));
  const labW = Math.max(...d.x.map(x => tw(x, FS.cat, c.fig))) + 24;
  const R = Math.max(60, Math.min(H / 2 - FS.cat * 1.5 - 24, W / 2 - labW - 10)), cx = W / 2, cy = H / 2;
  let hi = 0; vis.forEach(k => d.series[k].y.forEach(v => { if (v != null) hi = Math.max(hi, v); })); if (d.y.max != null) hi = d.y.max;
  const T = nice(d.y.min != null ? d.y.min : 0, hi || 1, 4), lo = T.lo, span = T.hi - lo || 1;
  const ang = i => -Math.PI / 2 + (c.rtl ? -1 : 1) * i / n * Math.PI * 2, P = (v, i) => { const r = Math.max(0, (v - lo) / span) * R; return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))]; };
  const gax = svg('g', null, root);
  T.ticks.forEach((t, j) => { if (t <= lo) return; svg('polygon', {class: 'kpp-ring', points: d.x.map((_, i) => P(t, i).join(',')).join(' ')}, gax);
    if (j === T.ticks.length - 1 || j % 2 === 0) svg('text', {x: cx + 10, y: P(t, 0)[1] + FS.tick + 2, 'text-anchor': 'start'}, gax).textContent = fmt(t, true); });
  d.x.forEach((x, i) => { const [ex, ey] = P(T.hi, i); svg('line', {class: 'kpp-grid', x1: cx, y1: cy, x2: ex, y2: ey}, gax);
    const ca = Math.cos(ang(i)), sa = Math.sin(ang(i)), lx = cx + (R + 20) * ca, ly = cy + (R + 20) * sa;
    svg('text', {class: 'cat', x: lx, y: ly + FS.cat * .35 + sa * 12, 'text-anchor': Math.abs(ca) < .2 ? 'middle' : ca > 0 ? 'start' : 'end'}, gax).textContent = x; });
  vis.forEach((k, j) => { const g = c.group(k, root), col = c.col[k], s = d.series[k];
    const w = svg('g', {class: 'kpp-spin', style: `transform-origin:${cx}px ${cy}px;transform-box:view-box;animation-delay:${j * .15}s`}, g);
    const pts = d.x.map((_, i) => P(s.y[i] == null ? lo : s.y[i], i));
    svg('polygon', {points: pts.map(p => p.join(',')).join(' '), fill: col, 'fill-opacity': .16, stroke: col, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-dasharray': s.dash ? '16 12' : null}, w);
    pts.forEach(p => svg('circle', {class: 'kpp-dot', cx: p[0], cy: p[1], r: 7, stroke: col}, w)); });
  const spoke = svg('line', {class: 'kpp-cross', visibility: 'hidden'}, root), hit = svg('circle', {class: 'kpp-hit', cx, cy, r: R + 30}, root);
  hover(c, hit, (x, y) => { if (x == null) { spoke.setAttribute('visibility', 'hidden'); return null; }
    let t = Math.atan2(y - cy, x - cx) + Math.PI / 2; if (c.rtl) t = -t; t = ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); const i = Math.round(t / (2 * Math.PI) * n) % n;
    const [ex, ey] = P(T.hi, i); spoke.setAttribute('x1', cx); spoke.setAttribute('y1', cy); spoke.setAttribute('x2', ex); spoke.setAttribute('y2', ey); spoke.setAttribute('visibility', 'visible');
    return {head: d.x[i], rows: vis.map(k => ({name: d.series[k].name, col: c.col[k], val: fmt(d.series[k].y[i])}))}; });
}

/* ---------- heatmap ---------- */
function heatmap(c) {
  const {d, W, H, root, fmt} = c, cols = d.x.length, rows = d.yCats.length || d.z.length;
  if (!cols || !rows) return;
  const yc = d.yCats.length ? d.yCats : d.z.map((_, r) => String(r + 1));
  let lo = Infinity, hi = -Infinity; d.z.forEach(r => r.forEach(v => { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } })); if (lo === Infinity) { lo = 0; hi = 1; }
  if (d.y.min != null) lo = d.y.min; if (d.y.max != null) hi = d.y.max;
  const labW = Math.min(W * .3, Math.max(...yc.map(y => tw(y, FS.cat, c.fig))) + 20), scaleH = 64;
  const P = {x: labW, y: FS.cat + 18, w: W - labW - 8, h: H - FS.cat - 18 - scaleH};
  const cw = P.w / cols, ch = P.h / rows, gap = 0;
  const gax = svg('g', null, root);
  const every = Math.max(1, Math.ceil((Math.max(...d.x.map(x => tw(x, FS.cat, c.fig))) + 14) / cw));
  d.x.forEach((x, k) => { if (k % every) return; svg('text', {class: 'cat', x: P.x + cw * (c.rtl ? cols - k - .5 : k + .5), y: FS.cat, 'text-anchor': 'middle'}, gax).textContent = x; });
  yc.forEach((y, r) => svg('text', {class: 'cat', x: P.x - 14, y: P.y + ch * (r + .5) + FS.cat * .35, 'text-anchor': 'end'}, gax).textContent = y);
  let R0 = 10, R1 = 100; const mix = v => Math.round(R0 + Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1))) * (R1 - R0));
  const g = c.group(0, root), vw = Math.max(...d.z.flat().filter(v => v != null).map(v => tw(fmt(v, true), 26, c.fig, true)), 0);
  const cells = [], probe = document.createElement('i'); c.fig.appendChild(probe);
  const rgb = v => { probe.style.color = ''; probe.style.color = v; const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0]; return m.slice(0, 3).map(Number); };
  const B = rgb('var(--brand)'), G = rgb('var(--bg)'), I = rgb('var(--ink)'); probe.remove();
  const L = q => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(q[0]) + .7152 * f(q[1]) + .0722 * f(q[2]); };
  const CR = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  // the ramp: as wide as it can be while every cell keeps 4.5:1 with one text colour (ink on the light end, or bg on the dark end)
  const at = p => L(B.map((b, i) => b * p / 100 + G[i] * (1 - p / 100)));
  let hiInk = 10; while (hiInk < 100 && CR(L(I), at(hiInk + 1)) >= 4.6) hiInk++;
  let loBg = 100; while (loBg > 0 && CR(L(G), at(loBg - 1)) >= 4.6) loBg--;
  const useInk = hiInk - 10 >= 100 - loBg || CR(L(G), at(100)) < 4.6; R0 = useInk ? 8 : loBg; R1 = useInk ? Math.max(30, hiInk) : 100;
  const tcol = useInk ? 'var(--ink)' : 'var(--bg)', ink = () => tcol;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const v = (d.z[r] || [])[k], x = P.x + cw * (c.rtl ? cols - k - 1 : k), y = P.y + ch * r;
    const e = svg('rect', {class: 'kpp-cell kpp-pop', x: x + gap, y: y + gap, width: Math.max(1, cw - 2 * gap), height: Math.max(1, ch - 2 * gap), rx: Math.min(8, cw / 6, ch / 6), fill: v == null ? 'var(--bg2)' : `color-mix(in srgb,var(--brand) ${mix(v)}%,var(--bg))`, style: `--i:${(r + k) % 20}`}, g);
    cells.push({e, r, k, v});
    if (v != null && cw >= vw + 14 && ch >= 36) svg('text', {class: 'val kpp-fade', x: x + cw / 2, y: y + ch / 2 + 9, 'text-anchor': 'middle', style: `font-size:26px;fill:${ink(v)};--i:${(r + k) % 20}`}, g).textContent = fmt(v, true); }
  // colour scale
  const sw = Math.min(520, P.w * .5), loW = tw(fmt(lo, true), FS.tick, c.fig) + 12, hiW = tw(fmt(hi, true), FS.tick, c.fig) + 12, sx = c.rtl ? P.x + loW : P.x + P.w - sw - hiW, sy = H - 36;
  const id = 'kpp-g' + Math.random().toString(36).slice(2, 8), defs = svg('defs', null, root), lg = svg('linearGradient', {id}, defs);
  [0, 1].forEach(o => svg('stop', {offset: o, 'stop-color': `color-mix(in srgb,var(--brand) ${o ? R1 : R0}%,var(--bg))`}, lg));
  svg('rect', {x: sx, y: sy - 18, width: sw, height: 18, rx: 4, fill: `url(#${id})`, stroke: 'var(--rule)'}, root);
  svg('text', {x: sx - 12, y: sy - 2, 'text-anchor': 'end'}, root).textContent = fmt(lo, true); svg('text', {x: sx + sw + 12, y: sy - 2, 'text-anchor': 'start'}, root).textContent = fmt(hi, true);
  const sel = svg('rect', {fill: 'none', stroke: 'var(--ink)', 'stroke-width': 4, visibility: 'hidden', rx: 6, 'pointer-events': 'none'}, root);
  const hit = svg('rect', {class: 'kpp-hit', x: P.x, y: P.y, width: P.w, height: P.h}, root);
  hover(c, hit, (x, y) => { if (x == null) { sel.setAttribute('visibility', 'hidden'); return null; }
    let k = Math.floor((x - P.x) / cw); if (c.rtl) k = cols - 1 - k; const r = Math.floor((y - P.y) / ch); if (k < 0 || k >= cols || r < 0 || r >= rows) return null;
    const cell = cells[r * cols + k]; ['x', 'y', 'width', 'height'].forEach(a => sel.setAttribute(a, cell.e.getAttribute(a))); sel.setAttribute('visibility', 'visible');
    return {head: yc[r] + ' · ' + d.x[k], rows: [{name: d.series[0] && d.series[0].name !== 'Series 1' ? d.series[0].name : 'Value', col: cell.e.getAttribute('fill'), val: fmt(cell.v)}]}; });
}

/* ---------- edit: a data grid beside the plot; every keystroke redraws ---------- */
function convert(d, to) { // keep the numbers when the chart type moves between families
  const from = FAMILY(d.type), fam = FAMILY(to); d.type = to; if (from === fam) return d;
  let cat; // go through the category shape
  if (from === 'heat') cat = {x: (d.x || []).slice(), series: (d.yCats || []).map((n, r) => ({name: n, y: ((d.z || [])[r] || []).slice()}))};
  else if (from === 'xy') { const xs = [...new Set((d.series || []).flatMap(s => (s.points || []).map(p => p[0])))].sort((a, b) => a - b);
    cat = {x: xs.map(String), series: (d.series || []).map(s => ({name: s.name, color: s.color, y: xs.map(x => { const p = (s.points || []).find(q => q[0] === x); return p ? p[1] : null; })}))}; }
  else cat = {x: (d.x || []).slice(), series: (d.series || []).map(s => ({name: s.name, color: s.color, dash: s.dash, y: (s.y || []).slice()}))};
  delete d.z; delete d.yCats;
  if (fam === 'heat') { d.x = cat.x; d.yCats = cat.series.map(s => s.name); d.z = cat.series.map(s => s.y); d.series = [{name: 'Value'}]; }
  else if (fam === 'xy') { d.series = cat.series.map(s => ({name: s.name, color: s.color, points: s.y.map((v, i) => [num(cat.x[i]) != null ? num(cat.x[i]) : i + 1, v, to === 'bubble' ? Math.abs(v || 1) : undefined]).filter(p => p[1] != null).map(p => p.filter(v => v !== undefined))})); delete d.x; }
  else { d.x = cat.x; d.series = cat.series; }
  return d;
}
function edit(fig, ctx) {
  const st = stateOf(fig);
  let d = clone(ctx.data || st.data || {}), cur = {r: 0, c: 0}, xyS = 0;
  const panel = el('div', 'kpp-edit'); panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Chart data');
  const tools = el('div', 'kpp-etools'), scroll = el('div', 'kpp-escroll'), hint = el('div', 'kpp-ehint', 'Type to change the chart. Enter moves down.');
  panel.append(tools, scroll, hint);
  const sel = el('select'); sel.setAttribute('aria-label', 'Chart type'); TYPES.forEach(t => { const o = el('option', '', t); o.value = t; sel.appendChild(o); });
  const B = (txt, label, fn) => { const b = el('button', '', txt); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', e => { e.stopPropagation(); fn(); }); return b; };
  const addRow = B('+ row', 'Add a row', () => { const f = FAMILY(d.type);
      if (f === 'heat') { d.yCats = d.yCats || []; d.yCats.push('Row ' + (d.yCats.length + 1)); d.z = d.z || []; d.z.push((d.x || []).map(() => null)); }
      else if (f === 'xy') { const s = d.series[xyS]; s.points = s.points || []; const lp = s.points[s.points.length - 1] || [0, 0]; s.points.push(d.type === 'bubble' ? [lp[0] + 1, lp[1], 1] : [lp[0] + 1, lp[1]]); }
      else { d.x = d.x || []; d.x.push('New'); d.series.forEach(s => { s.y = s.y || []; s.y.push(null); }); }
      cur.r = Infinity; send(true); }),
    addCol = B('+ series', 'Add a series', () => { const f = FAMILY(d.type);
      if (f === 'heat') { d.x = d.x || []; d.x.push('Col ' + (d.x.length + 1)); (d.z || []).forEach(r => r.push(null)); cur.c = Infinity; }
      else if (f === 'xy') { d.series.push({name: 'Series ' + (d.series.length + 1), points: []}); xyS = d.series.length - 1; }
      else { d.series.push({name: 'Series ' + (d.series.length + 1), y: (d.x || []).map(() => null)}); cur.c = Infinity; }
      send(true); }),
    delRow = B('− row', 'Remove the selected row', () => { const f = FAMILY(d.type), r = cur.r;
      if (f === 'heat') { if ((d.yCats || []).length > 1) { d.yCats.splice(r, 1); d.z.splice(r, 1); } }
      else if (f === 'xy') { const p = d.series[xyS].points || []; if (p.length > 1) p.splice(r, 1); }
      else if ((d.x || []).length > 1) { d.x.splice(r, 1); d.series.forEach(s => s.y && s.y.splice(r, 1)); }
      cur.r = Math.max(0, r - 1); send(true); }),
    delCol = B('− series', 'Remove the selected series', () => { const f = FAMILY(d.type), k = cur.c - 1;
      if (f === 'heat') { if ((d.x || []).length > 1 && k >= 0) { d.x.splice(k, 1); d.z.forEach(r => r.splice(k, 1)); } }
      else if (f === 'xy') { if (d.series.length > 1) { d.series.splice(xyS, 1); xyS = 0; } }
      else if (d.series.length > 1 && k >= 0) { d.series.splice(k, 1); st.hidden.clear(); }
      cur.c = Math.max(0, cur.c - 1); send(true); });
  const serSel = el('select'); serSel.setAttribute('aria-label', 'Series to edit');
  tools.append(sel, addRow, addCol, delRow, delCol, serSel);
  if (ctx.bar) { ctx.bar.insertBefore(tools, ctx.bar.firstChild); tools.classList.add('kpp-inbar'); } // the core's toolbar row has room for them
  sel.addEventListener('change', () => { d = convert(d, sel.value); st.hidden.clear(); cur = {r: 0, c: 0}; xyS = 0; send(true); });
  serSel.addEventListener('change', () => { xyS = +serSel.value; build(); });
  function send(rebuild) { if (rebuild) build(); const out = clone(d); if (st.editing) st.editing.sent = JSON.stringify(out); ctx.change(out); }
  function input(val, cls, onIn, r, c) { const i = el('input', cls); i.value = val == null ? '' : String(val); i.dataset.r = r; i.dataset.c = c; i.spellcheck = false;
    if (cls !== 'txt' && cls.indexOf('txt') < 0) i.inputMode = 'decimal';
    i.addEventListener('input', () => { const ok = onIn(i.value); i.classList.toggle('bad', ok === false); send(false); });
    i.addEventListener('focus', () => { cur = {r, c}; i.select(); });
    i.addEventListener('keydown', e => { if (e.key === 'Escape') return; e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); const nx = scroll.querySelector(`input[data-r="${r + (e.shiftKey ? -1 : 1)}"][data-c="${c}"]`); if (nx) nx.focus(); } });
    return i; }
  const numIn = (set) => v => { if (v.trim() === '') { set(null); return true; } const n = num(v); if (n == null) return false; set(n); return true; };
  function build() {
    const f = FAMILY(d.type); sel.value = d.type; d.series = Array.isArray(d.series) && d.series.length ? d.series : [{name: 'Series 1', y: []}];
    addCol.textContent = f === 'heat' ? '+ column' : '+ series'; delCol.textContent = f === 'heat' ? '− column' : '− series';
    addCol.hidden = delCol.hidden = ONE(d.type); serSel.hidden = f !== 'xy';
    if (f === 'xy') { serSel.textContent = ''; d.series.forEach((s, i) => { const o = el('option', '', s.name); o.value = i; serSel.appendChild(o); }); xyS = Math.min(xyS, d.series.length - 1); serSel.value = xyS; }
    const t = el('table', 'kpp-etable'), th = el('thead'), tb = el('tbody'); t.append(th, tb); const hr = el('tr'); th.appendChild(hr);
    if (f === 'heat') {
      d.x = d.x || []; d.yCats = d.yCats || []; d.z = d.z || [];
      hr.appendChild(el('th')); d.x.forEach((x, k) => { const c0 = el('th'); c0.appendChild(input(x, 'txt', v => { d.x[k] = v; }, -1, k + 1)); hr.appendChild(c0); });
      d.yCats.forEach((y, r) => { const tr = el('tr'); const c0 = el('td'); c0.appendChild(input(y, 'txt', v => { d.yCats[r] = v; }, r, 0)); tr.appendChild(c0); d.z[r] = d.z[r] || [];
        d.x.forEach((_, k) => { const td = el('td'); td.appendChild(input(d.z[r][k], '', numIn(n => { d.z[r][k] = n; }), r, k + 1)); tr.appendChild(td); }); tb.appendChild(tr); });
    } else if (f === 'xy') {
      const s = d.series[xyS]; s.points = s.points || [];
      const nm = el('th'); nm.colSpan = d.type === 'bubble' ? 3 : 2; nm.appendChild(input(s.name, 'txt', v => { s.name = v; const o = serSel.options[xyS]; if (o) o.textContent = v; }, -1, 1)); hr.appendChild(nm);
      const h2 = el('tr'); ['x', 'y'].concat(d.type === 'bubble' ? ['size'] : []).forEach(h => h2.appendChild(el('th', '', h))); th.appendChild(h2);
      s.points.forEach((p, r) => { const tr = el('tr'); p.forEach((v, k) => { if (k > (d.type === 'bubble' ? 2 : 1)) return; const td = el('td'); td.appendChild(input(v, '', numIn(n => { p[k] = n == null ? 0 : n; }), r, k)); tr.appendChild(td); });
        if (d.type === 'bubble' && p.length < 3) { p[2] = 1; const td = el('td'); td.appendChild(input(1, '', numIn(n => { p[2] = n == null ? 0 : n; }), r, 2)); tr.appendChild(td); } tb.appendChild(tr); });
    } else {
      d.x = d.x || []; const ser = ONE(d.type) ? d.series.slice(0, 1) : d.series;
      hr.appendChild(el('th', '', d.xlabel || ''));
      ser.forEach((s, k) => { const c0 = el('th'); c0.appendChild(input(s.name, 'txt', v => { s.name = v; }, -1, k + 1)); hr.appendChild(c0); });
      d.x.forEach((x, r) => { const tr = el('tr'); const c0 = el('td'); c0.appendChild(input(x, 'txt', v => { d.x[r] = v; }, r, 0)); tr.appendChild(c0);
        ser.forEach((s, k) => { s.y = s.y || []; const td = el('td'); td.appendChild(input(s.y[r], '', numIn(n => { s.y[r] = n; }), r, k + 1)); tr.appendChild(td); }); tb.appendChild(tr); });
    }
    scroll.textContent = ''; scroll.appendChild(t);
    const ins = [...scroll.querySelectorAll('tbody input')]; const rmax = Math.max(0, ...ins.map(i => +i.dataset.r)), cmax = Math.max(0, ...ins.map(i => +i.dataset.c));
    const want = scroll.querySelector(`tbody input[data-r="${Math.min(cur.r, rmax)}"][data-c="${Math.min(cur.c, cmax)}"]`) || ins[0];
    if (want && panel.isConnected) want.focus();
  }
  panel.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  panel.addEventListener('click', e => e.stopPropagation());
  panel.addEventListener('pointerdown', e => e.stopPropagation());
  st.editing = {sent: JSON.stringify(d), reload(raw) { d = clone(raw || {}); this.sent = JSON.stringify(d); build(); }};
  fig.classList.add('kpp-editing', 'kpp-still'); fig.appendChild(panel); build();
  const done = () => { st.editing = null; panel.remove(); tools.remove(); fig.classList.remove('kpp-editing'); render(fig, st.data, {live: true}); };
  if (ctx.onClose) ctx.onClose(done);
  return {close: done};
}

KF.define('plot', {sel: 'figure.kp-plot', css: CSS, render, edit});
const redrawAll = () => document.querySelectorAll('figure.kp-plot').forEach(f => { if (f._kpp && f._kpp.data && !f._kpp.editing) render(f, f._kpp.data, {resize: true}); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);
// a theme or font switch can load a face later: labels are measured with the face, so measure again once it arrives
if (document.fonts && document.fonts.addEventListener) { let t = 0; document.fonts.addEventListener('loadingdone', () => { clearTimeout(t); t = setTimeout(redrawAll, 60); }); }
})();
