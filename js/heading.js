/* Weathered print on the banner heading (filter #fx-print, defined inline in each page).
   Nothing slides. Bleed and grit cross-fade between two noise fields, each re-rolled while invisible,
   so the letter edges change shape in place. Dots come from three dropout layers on staggered cycles:
   in each, dots grow and fade where they are, and when a layer has fully faded it re-rolls elsewhere.
   Colour misregistration fades in while the pointer is over the heading.
   About 30 updates a second; paused off screen, in background tabs, and for reduced motion. */
(function () {
  'use strict';
  const h1 = document.querySelector('.field h1'), $ = id => document.getElementById(id);
  if (!h1 || !$('fx-print') || document.documentElement.dataset.fx !== 'print') return;

  // o4, with the maximum bleed about 10% lower
  const P = { bs: 5.0, bA: 1.1, bT: 1.3, bP: 4.5, gs: 1.0, gP: 3.5, r0: .76, sS: 7, sP: 3.6, mx: 2.1, mo: .55 };
  const L = 3, S = Math.sin, C = Math.cos, PI = Math.PI;
  const seed = () => 1 + Math.floor(Math.random() * 9000);
  const set = (id, a, x) => { const e = $(id); if (e) e.setAttribute(a, typeof x === 'number' ? x.toFixed(4) : x); };
  ['fx-ba', 'fx-bb', 'fx-ga', 'fx-gb', 'fx-s0', 'fx-s1', 'fx-s2'].forEach(id => set(id, 'seed', seed()));

  // everything is tuned at a 76px heading; scale lengths with the real size so small headings stay legible
  let K = 1;
  function fit() {
    K = Math.max(.3, Math.min(1.5, parseFloat(getComputedStyle(h1).fontSize) / 76));
    const f = x => Math.min(1.4, x).toFixed(4);
    ['fx-ba', 'fx-bb'].forEach(id => set(id, 'baseFrequency', f(.09 / K)));
    ['fx-ga', 'fx-gb'].forEach(id => set(id, 'baseFrequency', f(.75 / Math.max(K, .6))));
    ['fx-s0', 'fx-s1', 'fx-s2'].forEach(id => set(id, 'baseFrequency', `${f(.6 / K)} ${f(.28 / K)}`));
    set('fx-b1', 'stdDeviation', 1.85 * K);
  }
  fit(); addEventListener('resize', fit);
  const st = {};
  // two-field cross-fade with weights cos^2 and sin^2; a field re-rolls at the moment its weight is zero.
  // Returns the contrast correction, since a blend of two independent fields is flatter than either.
  function xfade(key, period, s, a, b, m) {
    const ph = (s / period) % 1, half = ph >= .5;
    if (st[key] !== undefined && st[key] !== half) set(half ? a : b, 'seed', seed());
    st[key] = half;
    const wa = C(PI * ph) ** 2, wb = 1 - wa;
    set(m, 'k2', wa); set(m, 'k3', wb);
    return 1 / Math.sqrt(wa * wa + wb * wb);
  }
  function specks(s) {
    for (let l = 0; l < L; l++) {
      const ph = (s / P.sP + l / L) % 1, key = 's' + l;
      if (st[key] !== undefined && ph < st[key]) set('fx-s' + l, 'seed', seed());
      st[key] = ph;
      const e = S(PI * ph) ** 2, r = 1.05 - (1.05 - P.r0) * e;   // threshold: 1.05 = no dots
      set('fx-m' + l, 'values', `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${-P.sS} 0 0 0 ${(1 + P.sS * r).toFixed(3)}`);
    }
  }
  let hov = 0, target = 0;
  function frame(s, dt) {
    const cb = xfade('b', P.bP, s, 'fx-ba', 'fx-bb', 'fx-bm');
    set('fx-d1', 'scale', (P.bs + P.bA * S(s / P.bT)) * cb * K);
    const cg = xfade('g', P.gP, s, 'fx-ga', 'fx-gb', 'fx-gm');
    set('fx-d2', 'scale', P.gs * cg * Math.max(K, .6));
    specks(s);
    hov += (target - hov) * Math.min(1, dt * (target ? 3 : 2));
    const m = P.mo * hov, j = .35 * hov * K, mx = P.mx * K;
    set('fx-fg', 'flood-opacity', m); set('fx-fb', 'flood-opacity', m * .9);
    set('fx-og', 'dx', -mx * (.5 + .5 * hov) + j * S(s * 1.9)); set('fx-og', 'dy', mx * .4 * hov + j * .5 * C(s * 1.3));
    set('fx-ob', 'dx', mx * .8 * (.5 + .5 * hov) + j * C(s * 1.6)); set('fx-ob', 'dy', -mx * .45 * hov + j * .5 * S(s * 2.1));
    // Chrome can keep a cached result for a CSS-referenced SVG filter whose primitives changed: nudge it to repaint
    flip = !flip; h1.style.filter = `url(#fx-print) brightness(${flip ? 1 : 1.0001})`;
  }
  let flip = false;

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { frame(0, 0); return; }

  // the heading ignores the pointer (the simulation underneath takes it), so hover is worked out from position
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = h1.getBoundingClientRect();
    target = (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) ? 1 : 0;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { target = 0; });

  let on = true, last = 0, prev = performance.now();
  if (window.IntersectionObserver) new IntersectionObserver(es => { on = es[0].isIntersecting; }).observe(h1);
  (function loop(now) {
    requestAnimationFrame(loop);
    if (!on || document.hidden || now - last < 24) return;   // ~30 updates a second on 60 Hz screens, ~40 on 120 Hz
    const dt = Math.min(.2, (now - prev) / 1000); prev = now; last = now;
    frame(now / 1000, dt);
  })(performance.now());
})();
