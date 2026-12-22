/* kp3d: 3D scenes on slides with three.js r188 (inlined by tools/add-3d.mjs; MIT). Markup:
     <figure class="kp-3d" data-scene="bars" data-values="Q1:12,Q2:18,Q3:24" data-highlight="3"></figure>
     <figure class="kp-3d" data-scene="globe" data-points="Cairo:30.0,31.2;Oslo:59.9,10.7" data-steps="2"></figure>
     <figure class="kp-3d" data-scene="exploded" data-layers="Glass,Display,Battery,Case" data-steps="1"></figure>
     <figure class="kp-3d" data-scene="model" data-shape="knot|torus|cube|sphere|icosahedron"></figure>
   Rules: WebGL runs only on the slide being shown and is freed when you leave; colours come from the theme (--brand, --ink2,
   --muted-bar, --bg2) and follow the S panel; data-steps="n" adds n clicks that move the scene (rise, turn to the next point,
   pull layers apart); data-fly flies the camera in when the slide opens, from the previous 3D slide's view when both have the
   same data-world (a fly-through), else from a wide view; each scene leaves a still picture (.kp-3d-poster) for print, thumbnails, the checker and reduced motion. */
(async () => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const figs = $$('.kp-3d'); if (!figs.length) return;
  window.kp3d = {ready: false, errors: []};
  await new Promise(r => { const t = () => (window.kp && window.kp.ready ? r() : setTimeout(t, 40)); t(); });
  let THREE;
  try {
    const blob = t => URL.createObjectURL(new Blob([t], {type: 'text/javascript'}));
    const core = blob(document.getElementById('kp-three-core').textContent);
    THREE = await import(blob(document.getElementById('kp-three-module').textContent.split("'./three.core.js'").join(JSON.stringify(core))));
  } catch (e) { window.kp3d.errors.push('three.js did not load: ' + e.message); console.error(e); window.kp3d.ready = true; return; }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (el, v, d) => (getComputedStyle(el).getPropertyValue(v).trim() || d);
  const col = c => { try { return new THREE.Color(c); } catch { return new THREE.Color('#888'); } };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const pairs = s => (s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });

  function build(fig) { // -> {scene, camera, labels: [{el, pos}], update(step, t, live)}
    const slide = fig.closest('.slide'), kind = fig.dataset.scene || 'model';
    const C = {brand: col(css(slide, '--brand', '#2563eb')), ink: col(css(slide, '--ink', '#111')), ink2: col(css(slide, '--ink2', '#555')),
      muted: col(css(slide, '--muted-bar', '#bbb')), bg2: col(css(slide, '--bg2', '#eee')), s2: col(css(slide, '--s2', '#d33'))};
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 16 / 9, .1, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, C.bg2, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(4, 8, 6); scene.add(sun);
    const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .55, metalness: .05, ...o});
    const layer = fig.querySelector('.kp-3d-labels'); layer.textContent = '';
    const labels = []; const label = (text, pos, cls = '') => { const el = document.createElement('span'); el.textContent = text; if (cls) el.className = cls; layer.appendChild(el); labels.push({el, pos}); return labels.at(-1); };
    const steps = +fig.dataset.steps || 0; let update = () => {}, target = new THREE.Vector3(0, 0, 0);
    if (kind === 'bars') {
      const data = pairs(fig.dataset.values).map(([k, v]) => [k, parseFloat(v)]).filter(([, v]) => !isNaN(v)), max = Math.max(...data.map(d => d[1]), 1), hi = +fig.dataset.highlight || 0;
      const gap = 1.5, x0 = -(data.length - 1) * gap / 2, unit = fig.dataset.unit || '', pre = fig.dataset.prefix || '';
      const bars = data.map(([k, v], i) => { const h = Math.max(.02, v / max * 4); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(!hi || hi === i + 1 ? C.brand : C.muted)); m.position.x = x0 + i * gap; scene.add(m);
        label(k, new THREE.Vector3(m.position.x, -.45, .8), 'kp-3d-axis'); const val = label(pre + v.toLocaleString() + unit, new THREE.Vector3(m.position.x, h + .45, 0), 'kp-3d-val'); return {m, h, val}; });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(data.length * gap + .6, .06, 2), mat(C.bg2)); floor.position.y = -.03; scene.add(floor);
      camera.position.set(0, 4.2, 10.5); const look = new THREE.Vector3(0, 1.6, 0); target = look;
      update = (step, t, grow) => { bars.forEach((b, i) => { const k = steps ? (step > i * steps / bars.length ? 1 : 0) : 1; const p = Math.min(1, Math.max(0, grow * (1 + .08 * (bars.length - 1)) - i * .08)); const h = b.h * ease(p) * k + .001; b.m.scale.y = h; b.m.position.y = h / 2; b.val.pos.y = h + .45; b.val.hide = h < .05; });
        const a = Math.sin(t * .25) * .22; camera.position.set(Math.sin(a) * 10.5, 4.2, Math.cos(a) * 10.5); camera.lookAt(look); };
    } else if (kind === 'globe') {
      const R = 2, g = new THREE.Group(); scene.add(g);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(R * .985, 64, 48), mat(C.bg2, {roughness: .9})));
      const pts = []; const ll = (lat, lon, r = R) => { const p = (90 - lat) * Math.PI / 180, q = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(p) * Math.cos(q), r * Math.cos(p), r * Math.sin(p) * Math.sin(q)); };
      for (let lat = -60; lat <= 60; lat += 30) for (let lon = 0; lon < 360; lon += 4) pts.push(ll(lat, lon), ll(lat, lon + 4));
      for (let lon = 0; lon < 180; lon += 30) for (let lat = -90; lat < 90; lat += 4) pts.push(ll(lat, lon), ll(lat + 4, lon), ll(lat, lon + 180), ll(lat + 4, lon + 180));
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: C.ink2, transparent: true, opacity: .35})));
      const places = pairs(fig.dataset.points).map(([k, v]) => { const [lat, lon] = v.split(/\s+|(?<=\d)\s*,\s*/).map(Number); return {k, lat, lon}; }).filter(p => !isNaN(p.lat) && !isNaN(p.lon));
      places.forEach(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), mat(C.brand, {emissive: C.brand, emissiveIntensity: .4})); m.position.copy(ll(p.lat, p.lon, R + .02)); g.add(m); p.label = label(p.k, ll(p.lat, p.lon, R + .02), 'kp-3d-pin'); p.mesh = m; });
      camera.position.set(0, 0, 8.2); camera.lookAt(0, 0, 0); g.rotation.x = .35;
      let rot = 0; update = (step, t, grow, live) => { const target = step && places[Math.min(step, places.length) - 1];
        const goal = target ? -(target.lon + 90) * Math.PI / 180 : (live && !reduced() ? t * .15 : -(places[0] ? places[0].lon + 90 : 0) * Math.PI / 180);
        rot = target ? rot + (goal - rot) * (live && !reduced() ? .06 : 1) : goal; g.rotation.y = rot; g.updateMatrixWorld();
        places.forEach(p => { const w = p.mesh.getWorldPosition(new THREE.Vector3()); p.label.pos = w.clone().multiplyScalar(1.08); p.label.hide = w.z < .2; p.label.el.classList.toggle('kp-3d-on', p === target); }); };
    } else if (kind === 'exploded') {
      const names = (fig.dataset.layers || 'Top,Middle,Base').split(',').map(s => s.trim()).filter(Boolean), cols = [C.brand, C.ink2, C.muted, C.s2];
      const parts = names.map((n, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, .18, 2.2), mat(cols[i % cols.length], {transparent: i === 0, opacity: i === 0 ? .85 : 1})); scene.add(m); return {m, i, l: label(n, new THREE.Vector3(), 'kp-3d-side')}; });
      camera.position.set(6.5, 5.2, 7.5); target = new THREE.Vector3(0, .2, 0); camera.lookAt(target);
      update = (step, t, grow, live) => { const open = steps ? Math.min(1, step / steps) : 1, k = ease(Math.min(1, grow)) * open, n = parts.length;
        parts.forEach(p => { const y = (n - 1 - p.i) * (.2 + k * .75) - (n - 1) * (.2 + k * .75) / 2; p.m.position.y = y; p.m.rotation.y = live && !reduced() ? Math.sin(t * .3) * .08 : 0; p.l.pos = new THREE.Vector3(1.7, y, -1.1); p.l.hide = k < .3 && p.i > 0; }); };
    } else {
      const shape = fig.dataset.shape || 'knot', G = {cube: () => new THREE.BoxGeometry(2.4, 2.4, 2.4), sphere: () => new THREE.SphereGeometry(1.6, 64, 48), torus: () => new THREE.TorusGeometry(1.4, .5, 32, 96),
        icosahedron: () => new THREE.IcosahedronGeometry(1.8, 0), knot: () => new THREE.TorusKnotGeometry(1.1, .36, 200, 24)}[shape] || (() => new THREE.TorusKnotGeometry(1.1, .36, 200, 24));
      const geo = G(), m = new THREE.Mesh(geo, mat(C.brand, {roughness: .35, metalness: .2})); scene.add(m);
      if (shape === 'cube' || shape === 'icosahedron') m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({color: C.ink})));
      camera.position.set(0, .6, 7.5); camera.lookAt(0, 0, 0);
      update = (step, t, grow, live) => { m.rotation.y = live && !reduced() ? t * .5 : .6; m.rotation.x = live && !reduced() ? Math.sin(t * .4) * .3 : .35; };
    }
    return {scene, camera, labels, update, target};
  }

  function place(s, w, h) { // HTML labels follow the 3D points (stage pixels), so they stay real text: selectable, readable, checked
    s.camera.updateMatrixWorld();
    s.labels.forEach(l => { const v = l.pos.clone().project(s.camera); l.el.style.left = ((v.x + 1) / 2 * w).toFixed(1) + 'px'; l.el.style.top = ((1 - v.y) / 2 * h).toFixed(1) + 'px'; l.el.style.visibility = l.hide || v.z > 1 ? 'hidden' : ''; });
  }
  const stepOf = fig => fig.querySelectorAll('.kp-3d-step.is-on').length;
  const sizeOf = fig => [Math.max(2, fig.clientWidth), Math.max(2, fig.clientHeight)];
  function renderer(w, h, ratio) { const r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); r.setPixelRatio(ratio); r.setSize(w, h, false); r.outputColorSpace = THREE.SRGBColorSpace; return r; }
  function free(r) { r.dispose(); r.forceContextLoss(); r.domElement.remove(); }

  async function posters() { // one context at a time: render each scene in its final state, keep a picture, free the context
    window.kp3d.ready = false; figs.forEach(still); window.kp3d.ready = true;
  }
  function still(fig) { // final state (every step on), as print and the overview show it; labels move to match
    try {
      const [w, h] = sizeOf(fig), r = renderer(w, h, 1), s = build(fig); s.camera.aspect = w / h; s.camera.updateProjectionMatrix();
      s.update(+fig.dataset.steps || 0, 0, 1, false); r.render(s.scene, s.camera); place(s, w, h);
      fig.querySelector('.kp-3d-poster').src = r.domElement.toDataURL('image/png'); free(r);
    } catch (e) { window.kp3d.errors.push((fig.dataset.scene || 'scene') + ': ' + e.message); console.error(e); }
  }

  let live = null, last = null;
  function start(fig) {
    stop(); const [w, h] = sizeOf(fig), k = fig.getBoundingClientRect().width / w || 1;
    let r, s; try { r = renderer(w, h, Math.min(2, (devicePixelRatio || 1) * k)); s = build(fig); } catch (e) { window.kp3d.errors.push(e.message); console.error(e); return; }
    r.domElement.setAttribute('aria-hidden', 'true'); fig.prepend(r.domElement); s.camera.aspect = w / h; s.camera.updateProjectionMatrix();
    const t0 = performance.now(); live = {fig, r, raf: 0, s};
    const fly = 'fly' in fig.dataset && !reduced() ? (last && last.world && last.world === fig.dataset.world ? last : 'wide') : null;
    window.kp3d.fly = fly ? (fly === 'wide' ? 'wide' : 'from ' + fly.world) : null;
    const frame = now => { if (!live || live.r !== r) return; const t = (now - t0) / 1000, rm = reduced();
      s.update(stepOf(fig), rm ? 0 : t, rm ? 1 : Math.min(1, t / 1.1), !rm);
      if (fly && t < 1.6) { const e = ease(t / 1.6), p1 = s.camera.position.clone(), t1 = s.target.clone();
        const p0 = fly === 'wide' ? p1.clone().multiplyScalar(2.4).add(new THREE.Vector3(0, 3, 0)) : fly.pos, q0 = fly === 'wide' ? t1 : fly.look;
        s.camera.position.lerpVectors(p0, p1, e); s.camera.lookAt(q0.clone().lerp(t1, e)); }
      r.render(s.scene, s.camera); place(s, w, h); fig.classList.add('kp-3d-live');
      live.raf = requestAnimationFrame(frame); };
    live.raf = requestAnimationFrame(frame);
  }
  function stop() { if (!live) return; const f = live.fig; last = {world: f.dataset.world, pos: live.s.camera.position.clone(), look: live.s.target.clone()}; cancelAnimationFrame(live.raf); f.classList.remove('kp-3d-live'); free(live.r); live = null; still(f); }
  function sync() { const cur = figs.find(f => f.closest('.slide').classList.contains('is-current') && !document.documentElement.classList.contains('kp-all'));
    if (!cur) return stop(); if (!live || live.fig !== cur) start(cur); }

  await posters(); sync();
  new MutationObserver(sync).observe(document.querySelector('.deck'), {attributes: true, attributeFilter: ['class'], subtree: true});
  let again = 0; new MutationObserver(() => { clearTimeout(again); again = setTimeout(async () => { const was = live && live.fig; stop(); await posters(); if (was) sync(); }, 120); })
    .observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'data-fonts']});
})();
