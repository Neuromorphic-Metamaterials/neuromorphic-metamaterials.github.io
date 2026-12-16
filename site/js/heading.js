/* Weathered print on the banner heading (filter #fx-print, defined inline in each page).
   Nothing slides. Bleed and grit cross-fade between two noise fields, each re-rolled while invisible,
   so the letter edges change shape in place. Dots come from three dropout layers on staggered cycles:
   in each, dots grow and fade where they are, and when a layer has fully faded it re-rolls elsewhere.
   Colour misregistration fades in while the pointer is over the heading.
   About 30 updates a second; stopped off screen, in background tabs, and for reduced motion. The hover plates are only
   in the filter's output while in use. On a machine that can't keep up, 20 a second, then the lite print (below).
   Lite mode (phones, low memory) runs a lighter print: the same bleed, one or two dot layers instead of three,
   no grit and no colour plates (there is no hover on a touch screen), a tighter filter box, and 5 updates a second,
   a stop-motion boil: at film rates an animated SVG filter holds ~50 MB on a phone, at 5 a second ~10 MB. */
(function () {
  'use strict';
  const h1 = document.querySelector('.field h1'), $ = id => document.getElementById(id);
  if (!h1 || !$('fx-print') || document.documentElement.dataset.fx !== 'print') return;

  // o4, with the maximum bleed about 10% lower
  const P = { bs: 5.0, bA: 1.1, bT: 1.3, bP: 4.5, gs: 1.0, gP: 3.5, r0: .76, sS: 7, sP: 3.6, mx: 2.1, mo: .55 };
  let LITE = document.documentElement.hasAttribute('data-lite');
  if (document.documentElement.getAttribute('data-palette') === 'mono') {   // black and white: the hover's colour plates go grey
    [['fx-fg', '#8f8b80'], ['fx-fb', '#5e5b55']].forEach(([id, c]) => { const e = document.getElementById(id); e && e.setAttribute('flood-color', c); });
  }
  const LITE_LAYERS = 2, LITE_STEP = 200;     // dot layers, and milliseconds between updates, in lite mode
  let L = LITE ? LITE_LAYERS : 3;
  const S = Math.sin, C = Math.cos, PI = Math.PI;
  function liteFilter() {
    // a shorter filter: each primitive holds a full-size image of the heading, and on a phone screen that is most of the cost
    const f = $('fx-print'), dots = [];
    for (let l = 0; l < L; l++) dots.push(
      `<feTurbulence id="fx-s${l}" type="fractalNoise" baseFrequency=".6 .28" numOctaves="1" seed="${31 + 16 * l}" result="s${l}"/>` +
      `<feColorMatrix id="fx-m${l}" in="s${l}" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="k${l}"/>` +
      `<feComposite in="${l ? 'p' + (l - 1) : 'ink0'}" in2="k${l}" operator="in" result="p${l}"/>`);
    f.setAttribute('x', '-3%'); f.setAttribute('width', '106%'); f.setAttribute('y', '-18%'); f.setAttribute('height', '136%');
    f.innerHTML =
      '<feTurbulence id="fx-ba" type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="5" result="na"/>' +
      '<feTurbulence id="fx-bb" type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="17" result="nb"/>' +
      '<feComposite id="fx-bm" in="na" in2="nb" operator="arithmetic" k2=".5" k3=".5" result="n1"/>' +
      '<feDisplacementMap id="fx-d1" in="SourceAlpha" in2="n1" scale="5.6" xChannelSelector="R" yChannelSelector="G" result="w"/>' +
      '<feGaussianBlur id="fx-b1" in="w" stdDeviation="1.85" result="b"/>' +
      '<feComponentTransfer in="b" result="ink0"><feFuncA type="table" tableValues="0 0 .2 1 1"/></feComponentTransfer>' +
      dots.join('') +
      `<feFlood flood-color="#e8e4d8"/><feComposite in2="p${L - 1}" operator="in"/>`;
  }
  if (LITE) liteFilter();
  const seed = () => 1 + Math.floor(Math.random() * 9000);
  const set = (id, a, x) => { const e = $(id); if (e) e.setAttribute(a, typeof x === 'number' ? x.toFixed(4) : x); };
  const reseed = () => ['fx-ba', 'fx-bb', 'fx-ga', 'fx-gb', 'fx-s0', 'fx-s1', 'fx-s2'].forEach(id => set(id, 'seed', seed()));   // missing ones are skipped
  reseed();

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
    specks(s);
    if (LITE) { flip = !flip; h1.style.filter = `url(#fx-print) brightness(${flip ? 1 : 1.0001})`; return; }
    const cg = xfade('g', P.gP, s, 'fx-ga', 'fx-gb', 'fx-gm');
    set('fx-d2', 'scale', P.gs * cg * Math.max(K, .6));
    hov += (target - hov) * Math.min(1, dt * (target ? 3 : 2));
    const m = P.mo * hov, j = .35 * hov * K, mx = P.mx * K;
    plates(hov > .001 || target > 0);
    set('fx-fg', 'flood-opacity', m); set('fx-fb', 'flood-opacity', m * .9);
    set('fx-og', 'dx', -mx * (.5 + .5 * hov) + j * S(s * 1.9)); set('fx-og', 'dy', mx * .4 * hov + j * .5 * C(s * 1.3));
    set('fx-ob', 'dx', mx * .8 * (.5 + .5 * hov) + j * C(s * 1.6)); set('fx-ob', 'dy', -mx * .45 * hov + j * .5 * S(s * 2.1));
    // Chrome can keep a cached result for a CSS-referenced SVG filter whose primitives changed: nudge it to repaint
    flip = !flip; h1.style.filter = `url(#fx-print) brightness(${flip ? 1 : 1.0001})`;
  }
  let flip = false;
  // the colour plates only reach the output while the pointer is on the heading (or they are fading out). The rest of
  // the time their merge node is taken out, so the filter doesn't compute two transparent plates every update
  const plateNode = document.querySelector('#fx-print feMergeNode[in="plates"]'); let merge = plateNode && plateNode.parentNode;
  let platesOn = true;
  function plates(want) {
    if (!merge || want === platesOn) return;
    platesOn = want;
    if (want) merge.insertBefore(plateNode, merge.firstChild); else plateNode.remove();
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { frame(0, 0); return; }

  // the heading ignores the pointer (the simulation underneath takes it), so hover is worked out from position
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = h1.getBoundingClientRect();
    target = (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) ? 1 : 0;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { target = 0; });

  // the loop only runs while the heading is on screen and the tab is showing (an idle loop still wakes the page every frame).
  // If updates keep arriving at well under half the intended rate (two 2 s windows running), the machine is struggling:
  // first the rate halves (data-load, shared with the banner scripts), then the heading switches to the lite filter.
  let on = true, last = 0, prev = performance.now(), raf = 0, lastU = 0, sumU = 0, nU = 0, slowU = 0, warmU = 1;
  const gate = () => LITE ? LITE_STEP : document.documentElement.hasAttribute('data-load') ? 48 : 24;
  function pace(now) {
    if (lastU) { sumU += Math.min(now - lastU, 400); nU++; }
    lastU = now;
    if (sumU < 2000) return;
    const avg = sumU / nU; sumU = nU = 0;
    if (warmU) { warmU--; return; }
    slowU = avg > 2.2 * gate() ? slowU + 1 : 0;
    if (slowU < 2 || LITE) return;
    slowU = 0; warmU = 1;
    if (!document.documentElement.hasAttribute('data-load')) { document.documentElement.setAttribute('data-load', 'light'); return; }
    LITE = true; L = LITE_LAYERS; merge = null; liteFilter(); reseed(); fit();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    // full: ~30 updates a second on 60 Hz screens, ~40 on 120 Hz; ~20 once the page has had to lighten itself
    // (data-load on <html>: set here, or by fields.js and tissue.js when they step down on a slow machine)
    if (now - last < gate()) return;
    const dt = Math.min(.2, (now - prev) / 1000); prev = now; last = now;
    frame(now / 1000, dt); pace(now);
  }
  const run = () => { cancelAnimationFrame(raf); lastU = 0; raf = on && !document.hidden ? requestAnimationFrame(loop) : 0; };
  if (window.IntersectionObserver) new IntersectionObserver(es => { on = es[0].isIntersecting; run(); }).observe(h1);
  document.addEventListener('visibilitychange', run);
  run();
})();
