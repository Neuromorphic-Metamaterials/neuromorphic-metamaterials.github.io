/* Live contour panels (news, join).
   The contours are level sets of the stray-field potential above an artificial spin ice array
   (assets/topo/field.js, from tools/topo.py). Here the field is warped by a few slow travelling
   waves (0.03 to 0.07 Hz, different directions, so each region drifts in its own phase), breathes
   slowly, and carries sparse patches of faster, low-amplitude ripple. Contours are traced with
   marching squares on a coarse grid. The blue halftone is a lava lamp drawn through a cellular automaton:
   blobs heat while they sit low in their band, rise once buoyant, stretch as they go, cool above the band
   and sink back, merging with each other and with the foot as metaballs. Each dot is a cell with five
   sizes; a cell grows one size per tick only next to a bigger neighbour, and shrinks once its neighbours
   thin out, so edges creep and erode cell by cell, with a little twinkle.
   Kept light: capped canvas resolution, only the band on screen is redrawn, about 15 updates a
   second (30 while scrolling), nothing at all when off screen or in a background tab. */
(function () {
  'use strict';
  const F = window.TOPO_FIELD, panels = document.querySelectorAll('.topo');
  if (!F || !panels.length) return;
  const MONO = document.documentElement.getAttribute('data-palette') === 'mono';
  const BLUE = MONO ? '#9a968c' : '#3f5fd6', TAU = Math.PI * 2;   // black and white: the halftone goes grey
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- field: 8-bit samples, x spans the box, y periodic --------------------------------------
  const raw = atob(F.d), fw = F.w, fh = F.h, fld = new Float32Array(fw * fh);
  for (let i = 0; i < fw * fh; i++) fld[i] = raw.charCodeAt(i) / 127.5 - 1;
  // use the interior 86% across: the array ends at the box edges, where the field bunches up
  const ku = .86 * (fw - 1) / F.W, u0 = .07 * (fw - 1), kv = fh / F.H;
  function field(x, y) {
    let u = u0 + x * ku; const P = 2 * (fw - 1); u = ((u % P) + P) % P; if (u > fw - 1) u = P - u; if (u > fw - 1.001) u = fw - 1.001;
    let v = (y * kv) % fh; if (v < 0) v += fh;
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, j1 = j + 1 === fh ? 0 : j + 1;
    const a = fld[j * fw + i], b = fld[j * fw + i + 1], c = fld[j1 * fw + i], d = fld[j1 * fw + i + 1];
    return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv;
  }
  // ---- smooth value noise for the halftone ----------------------------------------------------
  const NS = 64, nz = new Float32Array(NS * NS);
  for (let i = 0; i < nz.length; i++) nz[i] = Math.random();
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const i0 = ((xi % NS) + NS) % NS, j0 = ((yi % NS) + NS) % NS, i1 = (i0 + 1) % NS, j1 = (j0 + 1) % NS;
    const a = nz[j0 * NS + i0], b = nz[j0 * NS + i1], c = nz[j1 * NS + i0], d = nz[j1 * NS + i1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

  // slow warps: [amp (field px), kx, ky, omega (rad/s), phase]; omega 0.19 to 0.44 = 0.03 to 0.07 Hz
  const WX = [[30, .0062, .0031, .31, 1.3], [20, -.0041, .0058, .19, 4.1], [9, .011, -.008, .44, 2.2]];
  const WY = [[26, .0049, -.0045, .26, .4], [18, .0029, .0071, .37, 5.0], [8, -.009, .012, .23, 3.3]];

  function setup(panel) {
    const cv = document.createElement('canvas'); cv.className = 'topo-cv'; cv.setAttribute('aria-hidden', 'true');
    panel.prepend(cv); panel.classList.add('live');
    const ctx = cv.getContext('2d');
    const S = { cv, ctx, panel, W: 0, H: 0, dpr: 1, vals: null, visible: true, last: -1e9, lastY: -1,
      line: panel.dataset.line || BLUE, lw: +panel.dataset.lw || 0, noLines: panel.dataset.lines === 'none' };   // data-lines="none": another layer draws them
    const size = () => {
      const W = panel.clientWidth, H = panel.clientHeight;
      if (!W || !H) return;
      // cap the backing store at about 6 megapixels whatever the screen
      const dpr = Math.min(document.documentElement.hasAttribute('data-lite') ? 1 : devicePixelRatio || 1, 1.5, Math.sqrt(6e6 / (W * H)));
      S.W = W; S.H = H; S.dpr = dpr;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      S.full = true;
      if (!S.blobs || !S.blobs.length || Math.abs((S.bH || 0) - H) > 200) { S.bH = H; S.makeBlobs && S.makeBlobs(); }
    };
    new ResizeObserver(size).observe(panel); size();
    new IntersectionObserver(es => { S.visible = es[0].isIntersecting; run(); }, { rootMargin: '200px' }).observe(panel);
    // a hovered card disturbs the field: ripples run out from it and halftone blooms at its edge.
    // Each card keeps its own record, so a card you leave fades out while the next one builds.
    S.hovs = new Map();
    panel.addEventListener('pointerover', e => {
      const c = e.target.closest('.cream-card'); if (!c) return;
      let r = S.hovs.get(c);
      if (!r) { r = { el: c, h: 0, on: false, t0: 0 }; S.hovs.set(c, r); }
      if (!r.on) { if (r.h < .1) r.t0 = performance.now(); r.on = true; clearTimeout(r.tm); c.classList.add('hot', 'lit'); }
    });
    panel.addEventListener('pointerout', e => {
      const c = e.target.closest('.cream-card'); if (!c || c.contains(e.relatedTarget)) return;
      const r = S.hovs.get(c); if (!r) return;
      r.on = false; c.classList.remove('hot');
      r.tm = setTimeout(() => { if (!r.on) c.classList.remove('lit'); }, 2600);   // let the plates finish fading first
    });
    // lava-lamp blobs: about a third live in the foot and rise out of it, the rest cycle in bands further up
    S.blobs = [];
    S.makeBlobs = () => {
      const H = S.H, Hh = footH(H), n = Math.max(5, Math.min(26, Math.round(H / 190))); S.blobs = [];
      for (let b = 0; b < n; b++) {
        const r = Math.random, low = b < Math.max(3, Math.round(n * .3));
        let yBot, yTop;
        if (low) { yBot = H - Hh * (.2 + .3 * r()); yTop = H - Hh - 60 - 460 * r(); }
        else { const cy = H * (.06 + .8 * r()), hh = 120 + 320 * r(); yBot = Math.min(H - Hh * .45, cy + hh); yTop = Math.max(30, cy - hh); }
        const x = S.W * (.04 + .92 * r());
        S.blobs.push({ x, home: x, y: yTop + (yBot - yTop) * r(), vx: 0, vy: 0, T: r(), rad: 30 + 75 * Math.pow(r(), 1.4), yTop, yBot,
                       wa: .03 + .08 * r(), wP: 50 + 70 * r(), wph: r() * TAU, s: .38 + .4 * r(), bph: r() * TAU });
      }
    };
    if (S.H) S.makeBlobs();
    return S;
  }

  const footH = H => Math.min(H * .62, Math.max(520, innerHeight * .9));
  const lead = [0, 0];                               // extra band above and below while scrolling, css px
  let run = () => {};
  const DL = [0, .13, .36, .7, 1.12];                // dot size for each cell level
  function draw(S, t) {
    const { ctx, W, H, dpr } = S; if (!W) return;
    const pr = S.panel.getBoundingClientRect();
    // band to redraw: what is on screen plus a margin (or everything after a resize)
    let y0 = 0, y1 = H;
    if (!S.full) { y0 = Math.max(0, -pr.top - 70 - lead[0]); y1 = Math.min(H, innerHeight - pr.top + 70 + lead[1]); if (y1 <= y0) return; }
    S.full = false;
    const g = W < 700 ? 8 : 7;                        // grid step, css px
    y0 = Math.floor(y0 / g) * g; y1 = Math.min(H, Math.ceil(y1 / g) * g);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, y0, W, y1 - y0);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, y1 - y0); ctx.clip();

    // field coordinates: the box is centred and at least 1100 css px wide, tiled downwards
    const box = Math.max(W, 1100), k = F.W / box, xo = (W - box) / 2;
    const nx = Math.ceil(W / g) + 1, ny = Math.round((y1 - y0) / g) + 1;
    if (!S.vals || S.vals.length < nx * ny) S.vals = new Float32Array(nx * ny);
    const V = S.vals;
    const lit = [];
    for (const r of S.hovs.values()) {
      if (r.h <= .002) continue;
      const cr = r.el.getBoundingClientRect(), hx = cr.width / 2, hy = cr.height / 2;
      lit.push({ h: r.h, cx: cr.left - pr.left + hx, cy: cr.top - pr.top + hy, hx, hy, rr: Math.min(26, hx, hy), ht: (performance.now() - r.t0) / 1000 });
    }
    // signed distance from (x, y) to a card's rounded rectangle, css px
    const sdf = (C, x, y) => { const qx = Math.abs(x - C.cx) - C.hx + C.rr, qy = Math.abs(y - C.cy) - C.hy + C.rr;
      const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0; return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - C.rr; };
    if (!S.noLines) {
    // each term is a * sin(kx*fx + ky*fy + w*t + p) = a * (sin X cos Y + cos X sin Y): tabulate X per column, Y per row
    const terms = [...WX.map(q => [0, ...q]), ...WY.map(q => [1, ...q]),
                   [2, .05, .0035, -.0027, .21, 0],            // slow breathing of the levels
                   [3, 1, .004, .003, .12, 1.7],               // envelope of the sparse fast patches
                   [4, .022, .05, -.035, 2.2, 0]];             // the faster, low-amplitude ripple
    const NT = terms.length;
    if (!S.tx || S.tx.length < NT * nx * 2) S.tx = new Float32Array(NT * nx * 2);
    if (!S.ty || S.ty.length < NT * ny * 2) S.ty = new Float32Array(NT * ny * 2);
    const TX = S.tx, TY = S.ty;
    for (let m = 0; m < NT; m++) {
      const [, , kx, ky, w, p] = terms[m];
      for (let i = 0; i < nx; i++) { const X = kx * (i * g - xo) * k; TX[(m * nx + i) * 2] = Math.sin(X); TX[(m * nx + i) * 2 + 1] = Math.cos(X); }
      for (let j = 0; j < ny; j++) { const Y = ky * (y0 + j * g) * k + w * t + p; TY[(m * ny + j) * 2] = Math.sin(Y); TY[(m * ny + j) * 2 + 1] = Math.cos(Y); }
    }
    const AMP = terms.map(q => q[1]);
    for (let j = 0; j < ny; j++) {
      const fy = (y0 + j * g) * k, row = j * nx;
      // row parts for this row, per term: (sin Y, cos Y) scaled by the amplitude
      const ry = S.ry || (S.ry = new Float32Array(NT * 2));
      for (let m = 0; m < NT; m++) { ry[2 * m] = AMP[m] * TY[(m * ny + j) * 2]; ry[2 * m + 1] = AMP[m] * TY[(m * ny + j) * 2 + 1]; }
      for (let i = 0; i < nx; i++) {
        const fx = (i * g - xo) * k;
        let q = 2 * i;                                  // index into TX for term 0
        const st = 2 * nx;                              // stride between terms in TX
        const w0 = TX[q] * ry[1] + TX[q + 1] * ry[0]; q += st;
        const w1 = TX[q] * ry[3] + TX[q + 1] * ry[2]; q += st;
        const w2 = TX[q] * ry[5] + TX[q + 1] * ry[4]; q += st;
        const w3 = TX[q] * ry[7] + TX[q + 1] * ry[6]; q += st;
        const w4 = TX[q] * ry[9] + TX[q + 1] * ry[8]; q += st;
        const w5 = TX[q] * ry[11] + TX[q + 1] * ry[10]; q += st;
        const ad = TX[q] * ry[13] + TX[q + 1] * ry[12]; q += st;
        let env = TX[q] * ry[15] + TX[q + 1] * ry[14]; q += st;
        const rip = TX[q] * ry[17] + TX[q + 1] * ry[16];
        let v = field(fx + w0 + w1 + w2, fy + w3 + w4 + w5) + ad;
        if (env > 0) { env *= env; env *= env; v += env * rip; }
        for (let q = 0; q < lit.length; q++) {          // ripples run outwards from each lit card's edge
          const C = lit[q], d = sdf(C, i * g, y0 + j * g);
          if (d > 0 && d < 520) { const fall = Math.exp(-d / 150), front = 1 - Math.exp(-Math.max(0, C.ht * 260 - d) / 60);
            v += C.h * fall * front * (.2 * Math.sin(d * .055 - t * 2.1) + .07 * Math.sin(d * .13 - t * 3.7 + 1.3)); }
        }
        V[row + i] = v;
      }
    }
    // marching squares over evenly spaced levels
    const L = F.levels, lo = -.9, step = 1.8 / (L - 1);
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) {
      const yA = y0 + j * g, yB = yA + g;
      for (let i = 0; i < nx - 1; i++) {
        const a = V[j * nx + i], b = V[j * nx + i + 1], c = V[(j + 1) * nx + i + 1], d = V[(j + 1) * nx + i];
        const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d);
        let l0 = Math.ceil((mn - lo) / step), l1 = Math.floor((mx - lo) / step);
        if (l0 < 0) l0 = 0; if (l1 > L - 1) l1 = L - 1;
        const xA = i * g, xB = xA + g;
        for (let l = l0; l <= l1; l++) {
          const z = lo + l * step;
          const ca = a > z, cb = b > z, cc = c > z, cd = d > z;
          const pts = [];
          if (ca !== cb) pts.push(xA + g * (z - a) / (b - a), yA);
          if (cb !== cc) pts.push(xB, yA + g * (z - b) / (c - b));
          if (cc !== cd) pts.push(xA + g * (z - d) / (c - d), yB);
          if (cd !== ca) pts.push(xA, yA + g * (z - a) / (d - a));
          if (pts.length === 4) { ctx.moveTo(pts[0], pts[1]); ctx.lineTo(pts[2], pts[3]); }
          else if (pts.length === 8) {       // saddle: pair edges by the centre value
            const ctr = (a + b + c + d) / 4 > z;
            if (ctr === ca) { ctx.moveTo(pts[0], pts[1]); ctx.lineTo(pts[2], pts[3]); ctx.moveTo(pts[4], pts[5]); ctx.lineTo(pts[6], pts[7]); }
            else { ctx.moveTo(pts[0], pts[1]); ctx.lineTo(pts[6], pts[7]); ctx.moveTo(pts[2], pts[3]); ctx.lineTo(pts[4], pts[5]); }
          }
        }
      }
    }
    ctx.strokeStyle = S.line; ctx.lineWidth = S.lw || (W < 700 ? 1.4 : 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    }

    // halftone bloom: blue dots flaring off the hovered card's edge, drifting and flickering
    for (const C of lit) {
      const c = 7, R = 110, xa = Math.max(0, C.cx - C.hx - R), xb = Math.min(W, C.cx + C.hx + R);
      const ya = Math.max(y0, C.cy - C.hy - R), yb = Math.min(y1, C.cy + C.hy + R);
      ctx.beginPath();
      for (let y = Math.floor(ya / c) * c + c / 2; y < yb; y += c) for (let x = Math.floor(xa / c) * c + c / 2; x < xb; x += c) {
        const d = sdf(C, x, y); if (d < -2 || d > R) continue;
        const n = noise(x * .045 + t * .35, y * .045 - t * .5), fl = .75 + .25 * Math.sin(hash(x, y) * TAU + t * 5);
        const s = C.h * Math.exp(-Math.max(d, 0) / (26 + 22 * n)) * (.45 + .75 * n) * fl;
        if (s < .07) continue;
        const r = c * .62 * Math.sqrt(Math.min(s, 1.2));
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fillStyle = BLUE; ctx.fill();
    }
    // ---- the halftone: lava lamp through a cellular automaton ----
    const Hh = footH(H), c = W < 700 ? 8 : 10, top = Math.floor((H - Hh) / c) * c, sc = W < 700 ? .62 : 1;
    const ncol = Math.ceil(W / c) + 1, nrowT = Math.ceil(H / c) + 2;
    if (!S.cells || S.cellW !== ncol || S.cellH !== nrowT) {
      S.cells = new Uint8Array(ncol * nrowT); S.prev = new Uint8Array(ncol * nrowT); S.rowT = new Float32Array(nrowT).fill(-1e9);
      S.cellW = ncol; S.cellH = nrowT;
    }
    const dt = Math.min(.2, Math.max(0, t - (S.lt === undefined ? t : S.lt))); S.lt = t;
    for (const B of S.blobs) {                         // heat low in the band, cool above it; buoyancy, drag, a slow sideways wander
      const k = .1 * 60 / B.rad;                       // small blobs change temperature faster
      if (B.y > B.yBot) B.T = Math.min(1, B.T + k * dt); else if (B.y < B.yTop) B.T = Math.max(0, B.T - k * dt);
      B.vy = (B.vy - 34 * (B.T - .5) * dt) * Math.exp(-dt / 1.6);
      const hx = B.home + W * B.wa * Math.sin(TAU * t / B.wP + B.wph);
      B.vx = (B.vx + (hx - B.x) * .03 * dt) * Math.exp(-dt / 2.5);
      B.x += B.vx * dt; B.y = Math.max(10, Math.min(H - 10, B.y + B.vy * dt));
    }
    const ja = Math.max(0, Math.floor(y0 / c) - 1), jb = Math.min(nrowT - 1, Math.ceil(y1 / c) + 1), nrow = jb - ja + 1;
    if (!S.bg || S.bg.length < ncol * nrow) S.bg = new Float32Array(ncol * nrow);
    const BG = S.bg; BG.fill(0, 0, ncol * nrow);
    for (const B of S.blobs) {                         // metaball field: stretched along the motion, merging where they overlap
      const sp = Math.min(1, Math.abs(B.vy) / 22), br = B.rad * sc * (1 + .09 * Math.sin(t * .45 + B.bph)) * 1.45;
      const rx = br * (1 - .16 * sp), ryy = br * (1 + .5 * sp), by = B.y - B.vy * .35;   // the trailing side drawn out a little
      if (by + ryy < ja * c || by - ryy > jb * c) continue;
      const str = B.s * (.5 + .5 * B.y / H);           // fainter higher up
      const j0 = Math.max(ja, Math.floor((by - ryy) / c)), j1 = Math.min(jb, Math.ceil((by + ryy) / c));
      const i0 = Math.max(0, Math.floor((B.x - rx) / c)), i1 = Math.min(ncol - 1, Math.ceil((B.x + rx) / c));
      for (let j = j0; j <= j1; j++) {
        const dy = (j * c + c / 2 - by) / ryy, dy2 = dy * dy; if (dy2 >= 1) continue;
        for (let i = i0; i <= i1; i++) {
          const dx = (i * c + c / 2 - B.x) / rx, q = 1 - dx * dx - dy2; if (q > 0) BG[(j - ja) * ncol + i] += str * q * q;
        }
      }
    }
    const Lv = S.cells, P = S.prev, still = reduce;
    P.set(Lv.subarray(Math.max(0, ja - 1) * ncol, Math.min(nrowT, jb + 2) * ncol), Math.max(0, ja - 1) * ncol);
    ctx.beginPath();
    for (let j = ja; j <= jb; j++) {
      const y = j * c + c / 2, tt = (y - top) / Hh, foot = tt > 0, fresh = still || t - S.rowT[j] > 1.5; S.rowT[j] = t;
      const base = foot ? Math.pow(Math.min(tt, 1.02), 1.35) : 0, amp = foot ? Math.min(1, tt * 2.4) * (1.2 - Math.min(tt, 1)) : 0;
      for (let i = 0; i < ncol; i++) {
        const x = i * c + c / 2, id = j * ncol + i;
        let v = BG[(j - ja) * ncol + i];
        if (foot) v += base + .6 * amp * (noise(x * .011 + t * .05, y * .016 - t * .09) - .5) * 2;
        v *= .8 + .4 * hash(i + 11, j + 5);             // a fixed dither, so a gradient reads as halftone
        const tg = v < .07 ? 0 : v < .26 ? 1 : v < .55 ? 2 : v < .9 ? 3 : 4;
        let L = P[id];
        if (fresh) L = tg;
        else if (tg > L) {                             // grow only next to a bigger cell (or now and then on its own)
          const nb = Math.max(i > 0 ? P[id - 1] : 0, i < ncol - 1 ? P[id + 1] : 0, j > 0 ? P[id - ncol] : 0, j < nrowT - 1 ? P[id + ncol] : 0);
          if (nb > L || Math.random() < .03) L++;
        } else if (tg < L) {                           // shrink once the neighbours thin out (or now and then regardless)
          const n = (i > 0 && P[id - 1] >= L) + (i < ncol - 1 && P[id + 1] >= L) + (j > 0 && P[id - ncol] >= L) + (j < nrowT - 1 && P[id + ncol] >= L);
          if (n < 3 || Math.random() < .2) L--;
        } else if (L && Math.random() < .012) L += Math.random() < .5 ? -1 : (L < 4 ? 1 : -1);   // twinkle
        Lv[id] = L;
        if (!L) continue;
        const h1 = hash(i, j), h2 = hash(j + 7, i + 3), r = c * .66 * Math.sqrt(DL[L]);
        const xx = x + (h1 - .5) * 1.6, yy = y + (h2 - .5) * 1.6;
        ctx.moveTo(xx + r, yy); ctx.arc(xx, yy, r, 0, TAU);
      }
    }
    ctx.fillStyle = BLUE; ctx.fill();
    if (y1 > H - c * 2) ctx.fillRect(0, H - c * 1.5, W, c * 1.5);
    ctx.restore();
  }

  const all = [...panels].map(setup);
  const t0 = performance.now() - Math.random() * 20000;
  if (reduce) { all.forEach(S => { S.full = true; draw(S, 0); }); addEventListener('resize', () => all.forEach(S => { S.full = true; draw(S, 0); })); return; }
  // ~15 updates a second, ~30 while scrolling or hovering. The loop stops while no panel is on screen or the tab is hidden.
  // While scrolling, the band drawn reaches further ahead in the direction of travel, by about one update's scroll,
  // so what scrolls into view has already been drawn this update
  let last = 0, lastScroll = scrollY, raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ds = scrollY - lastScroll;
    let active = false;
    for (const S of all) for (const r of S.hovs.values()) if (r.on || r.h > .002) active = true;
    if (now - last < (ds || active ? 33 : 66)) return;
    const dt = Math.min(.2, (now - last) / 1000);
    for (const S of all) for (const [el, r] of S.hovs) {           // build in ~0.5 s, fade out over ~3 s
      r.h += ((r.on ? 1 : 0) - r.h) * Math.min(1, dt * (r.on ? 2.6 : .9));
      if (!r.on && r.h < .002) S.hovs.delete(el);
    }
    last = now; lastScroll = scrollY;
    const ahead = Math.min(600, Math.abs(ds) * 1.3);
    lead[0] = ds < 0 ? ahead : 0; lead[1] = ds > 0 ? ahead : 0;
    const t = (now - t0) / 1000;
    for (const S of all) if (S.visible || S.full) draw(S, t);
  }
  run = () => { cancelAnimationFrame(raf); raf = !document.hidden && all.some(S => S.visible || S.full) ? requestAnimationFrame(loop) : 0; };
  document.addEventListener('visibilitychange', run);
  run();
})();
