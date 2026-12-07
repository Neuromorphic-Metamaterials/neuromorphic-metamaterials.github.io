/* Neuromorphic Metamaterials: living contour tissue.
 *
 * Draws into every <canvas class="tissue">. Contour lines flow like wood grain (or, with data-rings, close into
 * topographic loops), undulating with the same mixed-frequency waves as the news page (~0.05 Hz, a few faster
 * small ones, a phase that varies by region). Invisible "bubbles" push the lines aside: each displaces the field
 * radially outwards, so lines thin out at its centre, bend round it and bunch up just outside. The bubbles drift
 * on a slow divergence-free flow, breathe, repel one another, now and then coalesce (the smaller is swallowed,
 * the area kept), collapse, or nucleate and grow. Nothing is masked; lines are drawn at a constant width.
 *
 * Look, from data attributes (defaults = the home page):
 *   data-p (line spacing, px) 30   data-lw (line width) 8.5   data-jag (photocopy edge) .9   data-var (width wobble) .42
 *   data-brk (breaks; lower = fewer) -1.8   data-rings (0 grain .. 1 loops) 0   data-bub (bubble strength) 1
 *   data-grain (liquid wobble) .33   data-n1s (its scale, px) 44   data-n2s (width-wobble scale) 10   data-big (meander) 2.4
 *   data-dens (px^2 per bubble) 120000   data-r (bubble size) .15
 *   data-tone (#hex) cream
 * data-scroll: the canvas is sticky inside a tall section (wrapped in .tissue-wrap); the field scrolls with the page.
 *
 * data-chrome: the liquid-chrome look instead (the home page). Broad smooth bands follow the distance to the bubbles,
 * so they wrap round each one like growth rings and drift slowly outwards; the bubbles are clean holes, and merge
 * smoothly when they meet. data-sc scales the bands (1 = ~22 px repeat). The whole pattern is stirred like dye by a
 * small fluid simulation on a coarse grid (16 px cells; semi-Lagrangian advection, vorticity confinement, a pressure
 * projection), driven by a few slow invisible stirrers and by the pointer or a finger. The shader reads, from a small
 * texture, where each pixel's content has been carried from; that map relaxes back over a few seconds, so the
 * pattern swirls and unwinds rather than tangling for ever.
 * An element .field-logo in the host (the home page's nm disc) sits in a fixed hole whose edge undulates gently.
 * Once its distance field (data-field) has loaded, the disc itself is drawn here, live: the rim, the letters, and
 * chrome bands that drift, undulate and swirl, with the fluid running inside the disc as in a dish, so the pointer
 * stirs it too. The still picture stays as the fallback.
 * The disc's rim undulates and rides the fluid, and every few seconds a new line peels off it and drifts out
 * across the ring to join the bands.
 * On the home page the holes are a signed distance field the fluid carries (see "the holes as a fluid"): they
 * move as soft bodies, stretch when dragged, pinch in two where they get thin, run together when they touch,
 * and a fast stroke slices straight through one.
 * Elsewhere (data-scroll) the older bubbles are used: sweeping through one, or the flow stretching it thin,
 * splits it in two.
 *
 * Full frame rate where the machine keeps up (half on light devices or if frames run long), paused off screen
 * or in a hidden tab, one still frame under reduced motion.
 * Without WebGL the host gets class "nogl".
 */
(() => {
  'use strict';
  const MAXB = 18;                 // bubbles
  const SPEED = +new URLSearchParams(location.search).get('tissue-speed') || 1;   // for testing
  // a fresh layout on every visit: holes, stirrers and contour texture all follow this seed (?tissue-seed=N pins one)
  const SEED = (+new URLSearchParams(location.search).get('tissue-seed') || 1 + Math.floor(Math.random() * 2147483645)) % 2147483647 || 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FS = deriv => `${deriv ? '#extension GL_OES_standard_derivatives : enable\n#define DERIV 1' : ''}
precision highp float;
uniform vec2 S, OFF, SD; uniform float t, k, P, LW, JAG, VAR, BRK, RINGS, BUB, GRAIN, BIG, N1S, N2S, CHR, SC, FLOW; uniform vec4 B[${MAXB}]; uniform vec3 tone; uniform sampler2D DT; uniform vec2 GS; uniform float CELL;
uniform vec4 LG; uniform sampler2D LT; uniform float LON;
uniform sampler2D PT; uniform vec2 PS; uniform float PH, LSON;
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1. + 2. * fract(sin(p) * 43758.5453); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(h2(i + vec2(0, 1)), f - vec2(0, 1)), dot(h2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
float N(vec2 p){ return 5.27 * (gn(p) + .45 * gn(p * 2.03 + 17.)); }      // ~unit variance
vec2 G(vec2 p){                       // where in the undisturbed field this pixel's content came from
  vec2 q = p;
  for (int i = 0; i < ${MAXB}; i++) {
    vec4 b = B[i]; if (b.z < .5) continue;
    vec2 v = p - b.xy; float r = length(v) + 1e-3, s = r / b.z, s4 = s * s * s * s;
    q -= v / r * (.97 * BUB * b.z * s * pow(1. + s4, -.75));    // pull towards the centre: content pushed outwards
  }
  return q;
}
float phi(vec2 p){
  vec2 g = G(p);
  float a = .07 * t;
  float n1 = N(g / N1S + vec2(.006 * t, -.005 * t)) * cos(a) + N(g / N1S + vec2(-.005 * t, .006 * t) + 40.) * sin(a);
  float ph = 2.2 * gn(g / 420. + 3.1), env = 1. + .6 * gn(g / 260. + .015 * t);
  float wave = env * (1.1 * sin(.0042 * g.x + .31 * t + ph) + .8 * sin(.0055 * g.y - .0028 * g.x + .23 * t + 1.3 + ph * .7))
             + .28 * sin(.021 * g.x + .03 * g.y + 1.15 * t) + .16 * sin(.035 * g.y - .012 * g.x - 1.7 * t + ph);
  float grainy = g.y / P + BIG * N(g / 560. + vec2(.0035 * t, .0025 * t) + 7.) - .02 * t;
  float loops = 7. * (34. / P) * N(g / 360. + vec2(.0025 * t, -.002 * t) + 3.);
  return mix(grainy, loops, RINGS) + GRAIN * n1 + .1 * wave;
}
float smin(float a, float b, float r){ float h = clamp(.5 + .5 * (b - a) / r, 0., 1.); return mix(b, a, h) - r * h * (1. - h); }
vec2 dec(vec2 ij){                                                           // one grid node of the flow map: 16 bits a component
  vec4 c = floor(texture2D(DT, (clamp(ij, vec2(0.), GS - 1.) + .5) / GS) * 255. + .5);
  return (vec2(c.r * 256. + c.g, c.b * 256. + c.a) - 32768.) / 64.;
}
float decp(vec2 ij){                                                         // one node of the holes' distance field, px
  vec4 c = floor(texture2D(PT, (clamp(ij, vec2(0.), PS - 1.) + .5) / PS) * 255. + .5);
  return (c.r * 256. + c.g - 32768.) / 64.;
}
float phis(vec2 px){ vec2 g = px / PH, i = floor(g), f = g - i;
  return mix(mix(decp(i), decp(i + vec2(1., 0.)), f.x), mix(decp(i + vec2(0., 1.)), decp(i + vec2(1., 1.)), f.x), f.y); }
float lf(vec2 q){                                                            // the letters' signed distance, source px (+ outside)
  vec3 f = texture2D(LT, q / 1500. + .5).rgb; float fine = f.g * 16. - 8.;
  return mix(fine, f.r * 400. - 40., smoothstep(4.5, 7.5, abs(fine)));       // blend, so there is no seam where they meet
}
vec4 logo(vec2 p0, vec2 D){                                                    // the nm disc, live (source px: disc radius 700)
  float kk = 700. / LG.z, px1 = k / kk;                                        // source px per css px; device px per source px
  vec2 q = (p0 - LG.xy) * kk, nq = q / max(length(q), 1.);
  float wob = 15. * gn(nq * 2.2 + vec2(.06 * t, -.05 * t) + SD * .1) + 7. * gn(nq * 5.3 - vec2(.11 * t, .08 * t));   // the rim undulates
  float dk = lf(q), drim = 700. - length(q + D * kk) + 1.4 * gn(q / 4.) + wob;                                        // and rides the fluid
  vec2 qd = q + D * kk * smoothstep(0., 30., dk);                              // the bands ride the fluid, held still beside the letters
  float dkd = lf(qd), dall = min(700. - length(qd), dkd);
  float a = .1 * t, sw = .14 * sin(.15 * t + length(qd) / 120.);
  vec2 qs = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * qd;                     // a slow swirl
  float n1 = N(qs / 85. + vec2(.02 * t, -.015 * t)) * cos(a) + N(qs / 85. + vec2(-.015 * t, .02 * t) + 40.) * sin(a);
  float n2 = N(qd / 20. + vec2(0., .02 * t));
  float band = sin(dall * .175 + n1 * 2.1 * (1. - exp(-max(dkd, 0.) / 19.2)) - .6 * t) + .12 * n2 - .48;
#ifdef DERIV
  float fw = fwidth(band);
#else
  float fw = (abs(cos(dall * .175)) * .175 + .03) / px1;
#endif
  float inner = clamp(band / max(fw, 1e-4) + .5, 0., 1.) * clamp((drim - 11.8) * px1 + .5, 0., 1.);
  float rim = clamp((7. - drim) * px1 + .5, 0., 1.);
  float speck = step(1.3, n2) * step(7., drim) * step(drim, 11.8);
  float al = max(max(inner, rim), speck) * clamp(drim * px1 + .5, 0., 1.) * clamp(dk * px1 + .5, 0., 1.);
  return vec4(tone * al, al);
}
vec4 chrome(vec2 px){
  vec2 p0 = px, D = vec2(0.);
  if (CELL > 0.) {                                                             // where the fluid has carried this pixel's content from
    vec2 g = px / CELL - .5, i = floor(g), f = g - i;
    D = mix(mix(dec(i), dec(i + vec2(1., 0.)), f.x), mix(dec(i + vec2(0., 1.)), dec(i + vec2(1., 1.)), f.x), f.y);
    px += D;
  }
  if (LON > .5 && length(p0 - LG.xy) < LG.z + 8.) return logo(p0, D);
  float d = LSON > .5 ? phis(p0) + 1.6 * gn(p0 / 34. + vec2(.05 * t, -.04 * t) + SD) : 1e5;   // the holes the fluid carries
  for (int i = 0; i < ${MAXB}; i++) { vec4 b = B[i]; if (b.w < .5) continue;
    d = smin(d, length(px - b.xy) - b.z - (b.w > 999. ? (b.w - 1000.) * gn(px / 45. + vec2(.05 * t, -.04 * t) + 3. + SD) : max(b.z, 0.) * .22 * gn(px / 38. + b.w)), 26.); }
  float a = .07 * t + SD.x, s1 = 44. * SC;
  float n1 = N(px / s1 + SD + vec2(.006 * t, -.005 * t)) * cos(a) + N(px / s1 - SD.yx + vec2(-.005 * t, .006 * t) + 40.) * sin(a);
  float n2 = N(px / (10. * SC) + SD * 1.7 + vec2(0., .01 * t));
  float ph = d * .28 / SC + n1 * 2.1 * smoothstep(-10., 45., d) - FLOW * .16 * t;
  float band = sin(ph) + .12 * n2 - .48;
#ifdef DERIV
  float fw = fwidth(band);
#else
  float fw = (abs(cos(ph)) * .28 / SC + .03) / k;
#endif
  float al = clamp(band / max(fw, 1e-4) + .5, 0., 1.) * clamp(d * k + .5, 0., 1.);
  if (LON > .5) {
    vec2 rp = p0 + D * .7 - LG.xy; float rr = length(rp); vec2 nr = rp / max(rr, 1.);
    float span = max(B[0].z - LG.z - 8., 6.);
    for (int m = 0; m < 2; m++) {
      float s = fract(t / 19. + float(m) * .5 + SD.y * .013);
      float rad = LG.z + 8. + s * span + 3. * gn(nr * 3. + vec2(.1 * t, float(m) * 7.)), w = 1.15 * (1. - .35 * s);
      float a2 = clamp((w - abs(rr - rad)) * k + .5, 0., 1.) * smoothstep(0., .15, s) * (1. - smoothstep(.75, 1., s));
      a2 *= step(-.75 + .95 * s, gn(nr * 2.5 + float(m) * 13. + .02 * t));   // it breaks into arcs as it goes
      al = max(al, a2);
    }
  }
  return vec4(tone * al, al);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, S.y - gl_FragCoord.y) / k + OFF;              // css pixels, page-anchored
  if (CHR > .5) { gl_FragColor = chrome(px); return; }
  float u = phi(px);
#ifdef DERIV
  float gr = length(vec2(dFdx(u), dFdy(u))) * k;
#else
  float gr = length(vec2(phi(px + vec2(1., 0.)) - u, phi(px + vec2(0., 1.)) - u));
#endif
  float dd = abs(fract(u + .5) - .5) / max(gr, 1e-4);                          // px to the nearest line
  float n2 = N(px / N2S + vec2(0., .01 * t));
  float hw = .5 * LW * (1. + VAR * n2) + JAG * gn(px / 2.3);                    // liquid width, photocopy edge
  float a = n2 > BRK ? clamp((hw - dd) * k + .5, 0., 1.) : 0.;
  gl_FragColor = vec4(tone * a, a);
}`;

  function start(cv) {
    const ds = cv.dataset, scroll = 'scroll' in ds;
    const host = scroll ? (cv.closest('section') || cv.parentElement) : (cv.closest('.field') || cv.parentElement);
    const num = (key, d) => (ds[key] !== undefined && ds[key] !== '' ? +ds[key] : d);
    const C = { P: num('p', 30), LW: num('lw', 8.5), JAG: num('jag', .9), VAR: num('var', .42), BRK: num('brk', -1.8), RINGS: num('rings', 0),
                BUB: num('bub', 1), GRAIN: num('grain', .33), BIG: num('big', 2.4), N1S: num('n1s', 44), N2S: num('n2s', 10),
                CHR: 'chrome' in ds ? 1 : 0, SC: num('sc', 1), FLOW: num('flow', 2.2) };
    const CHROME = C.CHR > 0, LS = CHROME && !scroll;               // LS: the holes are a field the fluid carries
    const DENS = num('dens', 120000), RS = num('r', .15);
    const gl = cv.getContext('webgl', { antialias: false });
    if (!gl) { host.classList.add('nogl'); return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let U;
    try {
      const deriv = !!gl.getExtension('OES_standard_derivatives');
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS(deriv)));
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); U = n => gl.getUniformLocation(pr, n);
    } catch (e) { console.error(e); host.classList.add('nogl'); return; }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const hex = ds.tone || '#e8e4d8';
    gl.uniform3f(U('tone'), ...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
    for (const key in C) gl.uniform1f(U(key), C[key]);
    { let s = SEED; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; gl.uniform2f(U('SD'), 120 * r(), 120 * r()); }
    const uT = U('t'), uB = U('B[0]'), uOFF = U('OFF'), data = new Float32Array(MAXB * 4);

    // ---------------- bubbles (in host coordinates) ----------------
    let seed = SEED;
    for (let i = 0; i < 5; i++) seed = (seed * 16807) % 2147483647;              // stir the first draws
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let W = 0, H = 0, SH = 0, R0 = 60, bubbles = [], nextId = 1;
    const logo = CHROME ? host.querySelector('.field-logo') : null; let anchor = null;   // the fixed hole round the logo, canvas px
    function measure() {
      anchor = null; if (!logo) return;
      const a = logo.getBoundingClientRect(), c = cv.getBoundingClientRect(); if (!a.width) return;
      const rl = a.width / 2, r = rl + Math.max(16, a.width * .075);
      anchor = { x: a.left + rl - c.left, y: a.top + a.height / 2 - c.top, r, rl, wob: Math.min(.06 * r, (r - rl - 6) / .7) };
    }
    const EV = { born: 0, merged: 0, collapsed: 0 }; cv.tissue = { events: EV, count: () => bubbles.length, list: () => bubbles.map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.r), b.st]),
      holes: () => {                                               // for testing: the holes on the level-set grid, [x, y, area px^2]
        if (!PW) return []; const lab = new Int32Array(PW * PHn), out = [];
        for (let k0 = 0; k0 < PW * PHn; k0++) { if (PHI[k0] >= 0 || lab[k0]) continue; const st = [k0]; lab[k0] = out.length + 1; let n = 0, sx = 0, sy = 0;
          while (st.length) { const k = st.pop(), i = k % PW, j = (k / PW) | 0; n++; sx += i; sy += j;
            for (const q of [i > 0 ? k - 1 : -1, i < PW - 1 ? k + 1 : -1, j > 0 ? k - PW : -1, j < PHn - 1 ? k + PW : -1]) if (q >= 0 && PHI[q] < 0 && !lab[q]) { lab[q] = out.length + 1; st.push(q); } }
          out.push([Math.round(sx / n * HP), Math.round(sy / n * HP), n * HP * HP]); }
        return out;
      }, fps: () => [cap ? 30 : 60, +costAvg.toFixed(1)], phi: (x, y) => PW ? sp(PHI, x / HP, y / HP) : null };
    const affinity = (a, b) => { const x = Math.sin(a.id * 12.9898 + b.id * 78.233) * 43758.5453; return x - Math.floor(x); };
    // slow stream function: a few broad modes, so the drift is smooth and swirling, never compressive
    const MODES = [[1 / 700, 1 / 900, .035, 0], [-1 / 1100, 1 / 600, .028, 1.7], [1 / 500, -1 / 1300, .05, 3.9]];
    function flow(x, y, t) {
      let u = 0, v = 0;
      for (const [kx, ky, om, p] of MODES) { const c = Math.cos(kx * x + ky * y + om * t + p) * 1800; u += ky * c; v -= kx * c; }
      return [u, v];                                                                // ~3-7 px/s
    }
    const target = () => Math.max(4, Math.min(scroll ? 60 : MAXB - 4, Math.round(W * SH / DENS)));
    function spawn(grown) {
      const rt = R0 * (.55 + rnd() * .85);
      for (let tries = 0; tries < 30; tries++) {
        const x = rnd() * W, y = rnd() * SH;
        if (bubbles.every(b => Math.hypot(b.x - x, b.y - y) > (b.r + rt) * 1.35 + 30) && (!anchor || Math.hypot(anchor.x - x, anchor.y - y) > anchor.r + rt + 50)) {
          const life = 50 + rnd() * 110;
          if (!grown) EV.born++;
          bubbles.push({ id: nextId++, x, y, vx: 0, vy: 0, r: grown ? rt : 0, rt, w: 1, st: 'live', life, age: grown ? rnd() * life * .7 : 0, into: null, ph: rnd() * 6.28 });
          return;
        }
      }
    }
    function resize() {
      const k = Math.min(document.documentElement.hasAttribute('data-lite') ? 1 : devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / Math.max(1, cv.clientWidth * cv.clientHeight)));
      const w0 = W, s0 = SH; W = cv.clientWidth; H = cv.clientHeight; SH = scroll ? Math.max(H, host.scrollHeight) : H;
      if (!W || !H) return;
      cv.width = Math.round(W * k); cv.height = Math.round(H * k); gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(U('S'), cv.width, cv.height); gl.uniform1f(U('k'), k);
      R0 = Math.max(48, Math.min(W, H) * RS);
      measure(); if (CHROME) fluidSize();
      if (LS) { if (W !== w0 || SH !== s0) lsSize(); }
      else if (w0 && s0) bubbles.forEach(b => { b.x *= W / w0; b.y *= SH / s0; });
      else { for (let i = 0; i < target(); i++) spawn(true); }
    }
    function step(dt, t) {
      const live = bubbles.filter(b => b.st === 'live');
      for (let i = 0; i < bubbles.length; i++) for (let j = i + 1; j < bubbles.length; j++) {
        const a = bubbles[i], b = bubbles[j]; if (a.st !== 'live' || b.st !== 'live') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, R = a.r + b.r;
        if (d > R * 1.3 + 160) continue;
        const sib = (a.sib === b.id || b.sib === a.id) && Math.min(a.age, b.age) < 14;
        if (!sib && affinity(a, b) < .42) {
          if (d < R * .9) {                                                         // they touch: the smaller is swallowed
            const [big, small] = a.r >= b.r ? [a, b] : [b, a];
            small.st = 'merge'; small.into = big; EV.merged++; big.rt = Math.min(R0 * 2.1, Math.hypot(big.rt, small.r)); big.life += 25;
          } else if (d < R + 140) { const f = 3 * (1 - (d - R) / 140); a.vx += dx / d * f * dt; a.vy += dy / d * f * dt; b.vx -= dx / d * f * dt; b.vy -= dy / d * f * dt; }
        } else {
          const gap = sib ? R * 1.1 + 18 : R * 1.3 + 36;                           // halves of a split part just far enough to read as two
          if (d < gap) { const f = (sib ? 18 : 26) * (1 - d / gap); a.vx -= dx / d * f * dt; a.vy -= dy / d * f * dt; b.vx += dx / d * f * dt; b.vy += dy / d * f * dt; }
        }
      }
      for (const b of bubbles) {
        const e = x => 1 - Math.exp(-dt / x);
        if (b.st === 'live') {
          b.age += dt; b.r += (b.rt - b.r) * e(b.fast && b.age < 5 ? b.fast : 7);
          if (b.age > b.life && live.length > 3) { b.st = 'die'; EV.collapsed++; }
        } else if (b.st === 'die') {                                                // collapse, faster as it goes
          b.r = Math.max(0, b.r - (2 + .09 * (b.rt - b.r + 2) ** 1.25) * dt); if (b.r < .5) b.w = 0;
        } else if (b.st === 'merge') {
          const g = b.into; if (!bubbles.includes(g)) { b.st = 'die'; continue; }
          b.x += (g.x - b.x) * e(1.8); b.y += (g.y - b.y) * e(1.8); b.r *= Math.exp(-dt / 2.4); if (b.r < .5) b.w = 0;
        }
        const [u, v] = flow(b.x, b.y, t), m = b.r * .3;
        if (b.x < -m) b.vx += 10 * dt; if (b.x > W + m) b.vx -= 10 * dt; if (b.y < -m) b.vy += 10 * dt; if (b.y > SH + m) b.vy -= 10 * dt;
        b.vx *= Math.exp(-dt / 2.5); b.vy *= Math.exp(-dt / 2.5);
        b.x += (u + b.vx) * dt; b.y += (v + b.vy) * dt;
      }
      bubbles = bubbles.filter(b => b.w > 0);
      const n = bubbles.filter(b => b.st === 'live').length;
      if (n < target() && bubbles.length < (scroll ? 70 : MAXB) && rnd() < dt * .14 * Math.max(1, SH / Math.max(H, 1))) spawn(false);   // nucleation
    }
    function upload(t, oy) {
      data.fill(0);
      const near = bubbles.filter(b => b.y + 3 * b.r > oy && b.y - 3 * b.r < oy + H);
      if (near.length > MAXB) near.sort((a, b) => Math.abs(a.y - oy - H / 2) - Math.abs(b.y - oy - H / 2));
      const o = anchor ? 1 : 0;
      if (anchor) { data[0] = anchor.x; data[1] = anchor.y + oy; data[2] = anchor.r; data[3] = 1000 + anchor.wob; gl.uniform4f(uLG, anchor.x, anchor.y + oy, anchor.rl, 0); }
      near.slice(0, MAXB - o).forEach((b, i) => { i += o;
        const breathe = 1 + .07 * Math.sin(.33 * t + b.ph) + .035 * Math.sin(.81 * t + 2 * b.ph);
        data[i * 4] = b.x; data[i * 4 + 1] = b.y; data[i * 4 + 2] = b.r * breathe; data[i * 4 + 3] = 1;
        if (CHROME) {   // a small bubble is set back, so a newborn swells into the bands and a dying one fades out of them
          const f = Math.min(1, b.r / (.4 * R0)), fade = f * f * (3 - 2 * f);
          data[i * 4 + 2] -= (1 - fade) * 260; data[i * 4 + 3] = 1 + (b.id * 7.31) % 40;
        }
      });
      gl.uniform4fv(uB, data);
    }

    // ---------------- the fluid (chrome look) ----------------
    const LITE = document.documentElement.hasAttribute('data-lite');
    const CELL = LITE ? 22 : 16, JAC = LITE ? 10 : 18, RELAX = 6, DAMP = 2.6, VORT = .55;
    let GW = 0, GH = 0, Uv, Vv, U2, V2, Pr, Dv, Dx, Dy, Dx2, Dy2, Wc, TB, AM = null;
    const tex = CHROME ? gl.createTexture() : null, uLG = U('LG'); let logoLive = false;
    if (CHROME) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k2, v2] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k2, v2);
      gl.uniform1i(U('DT'), 0);
      gl.uniform1i(U('LT'), 1);
      if (logo && logo.dataset.field) {                             // the live disc: once its field has loaded, the still picture steps aside
        const im = new Image();
        im.onload = () => {
          const lt = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lt);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          for (const [k2, v2] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
            gl.texParameteri(gl.TEXTURE_2D, k2, v2);
          gl.activeTexture(gl.TEXTURE0); gl.uniform1f(U('LON'), 1); logoLive = true;
          frame(performance.now());
        };
        im.src = logo.dataset.field;
      }
    } else gl.uniform1f(U('CELL'), 0);
    function fluidSize() {
      GW = Math.ceil(W / CELL) + 1; GH = Math.ceil(H / CELL) + 1; const n = GW * GH, F = () => new Float32Array(n);
      Uv = F(); Vv = F(); U2 = F(); V2 = F(); Pr = F(); Dv = F(); Dx = F(); Dy = F(); Dx2 = F(); Dy2 = F(); Wc = F(); TB = new Uint8Array(n * 4);
      AM = null;
      if (anchor) {                                                 // 0 inside the logo's hole, rising to 1 a little beyond it
        AM = F();
        for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
          const d = Math.hypot(i * CELL - anchor.x, j * CELL - anchor.y), e = Math.min(1, Math.max(0, (d - anchor.r - 6) / 36));
          AM[j * GW + i] = d < anchor.rl + 2 ? 1 : .4 + .6 * e * e * (3 - 2 * e);   // free inside the disc, half held in the ring, then free again
        }
      }
      gl.uniform2f(U('GS'), GW, GH); gl.uniform1f(U('CELL'), CELL);
    }
    const samp = (A, x, y) => {                                     // bilinear, in cell units
      x = x < 0 ? 0 : x > GW - 1.001 ? GW - 1.001 : x; y = y < 0 ? 0 : y > GH - 1.001 ? GH - 1.001 : y;
      const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * GW + i;
      return (A[k] * (1 - fx) + A[k + 1] * fx) * (1 - fy) + (A[k + GW] * (1 - fx) + A[k + GW + 1] * fx) * fy;
    };
    // a few invisible stirrers wander slowly: half spin eddies (turning one way, then the other), half push little jets
    const STIR = Array.from({ length: LITE ? 3 : 5 }, (_, i) => ({ Px: 70 + 60 * rnd(), Py: 55 + 50 * rnd(), ph: rnd() * 6.28, R: 80 + 70 * rnd(),
      A: 26 + 18 * rnd(), Ps: 30 + 30 * rnd(), vortex: i % 2 === 0 }));
    let ptr = null, trail = [];                                     // the pointer: position and velocity, css px; its recent path
    if (CHROME && !reduce) {
      host.style.touchAction = 'pan-y pinch-zoom';                 // a sideways finger stirs; up and down still scrolls the page
      const at = e => {
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
        if (ptr && now - ptr.t < 150) { const d = Math.max(10, now - ptr.t) / 1000; ptr.vx = (x - ptr.x) / d; ptr.vy = (y - ptr.y) / d; }
        else ptr = { vx: 0, vy: 0 };
        Object.assign(ptr, { x, y, t: now, live: 1 });
        const evs = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];   // every sample, not one a frame
        for (const ce of evs) trail.push({ x: ce.clientX - r.left, y: ce.clientY - r.top, t: ce.timeStamp || now });
        if (trail.length > 96) trail.splice(0, trail.length - 96);
      };
      const off = () => { ptr = null; };
      host.addEventListener('pointermove', at, { passive: true }); host.addEventListener('pointerdown', e => { off(); at(e); }, { passive: true });
      host.addEventListener('pointerleave', off); host.addEventListener('pointercancel', off);
      host.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off(); });
    }
    // ---------------- splitting a hole in two ----------------
    function split(b, ux, uy) {
      if (b.st !== 'live' || b.r < .55 * R0 || b.age < 1.2 || bubbles.length > MAXB - 3) return false;
      const base = { st: 'live', w: 1, age: 0, into: null, life: 50 + rnd() * 90, rt: b.rt * .72, r: b.r, fast: 1.1 };
      const c1 = { ...base, id: nextId++, x: b.x + ux * 2, y: b.y + uy * 2, vx: b.vx + ux * 22, vy: b.vy + uy * 22, ph: rnd() * 6.28 };
      const c2 = { ...base, id: nextId++, x: b.x - ux * 2, y: b.y - uy * 2, vx: b.vx - ux * 22, vy: b.vy - uy * 22, ph: rnd() * 6.28 };
      c1.sib = c2.id; c2.sib = c1.id; bubbles.splice(bubbles.indexOf(b), 1, c1, c2); EV.split = (EV.split || 0) + 1; return true;
    }
    let lastP = null, strainT = 0;
    function splits(dt) {
      if (!GW) return;
      const at = (A, x, y) => samp(A, x / CELL, y / CELL);
      // a sweep of the pointer through a hole cuts it across the sweep
      if (ptr && performance.now() - ptr.t < 120) {
        if (lastP && dt > 0) {
          const sx = ptr.x - lastP.x, sy = ptr.y - lastP.y, L = Math.hypot(sx, sy);
          if (L > 1 && L / dt > 220) for (const b of bubbles.slice()) {
            const cx = b.x - at(Dx, b.x, b.y), cy = b.y - at(Dy, b.x, b.y);          // where the hole shows on screen
            const u = Math.max(0, Math.min(1, ((cx - lastP.x) * sx + (cy - lastP.y) * sy) / (L * L)));
            if (Math.hypot(lastP.x + sx * u - cx, lastP.y + sy * u - cy) < .6 * b.r) split(b, -sy / L, sx / L);
          }
        }
        lastP = { x: ptr.x, y: ptr.y };
      } else lastP = null;
      // a hole the flow has stretched thin pinches off along its length
      if ((strainT += dt) < .25) return; strainT = 0;
      for (const b of bubbles.slice()) {
        if (b.st !== 'live' || b.age < 6 || b.r < .7 * R0) continue;                 // no cascades: a fresh child cannot pinch again
        const x = b.x - at(Dx, b.x, b.y), y = b.y - at(Dy, b.x, b.y), h = CELL;
        const a11 = 1 + (at(Dx, x + h, y) - at(Dx, x - h, y)) / (2 * h), a12 = (at(Dx, x, y + h) - at(Dx, x, y - h)) / (2 * h);
        const a21 = (at(Dy, x + h, y) - at(Dy, x - h, y)) / (2 * h), a22 = 1 + (at(Dy, x, y + h) - at(Dy, x, y - h)) / (2 * h);
        const det = a11 * a22 - a12 * a21; if (Math.abs(det) < 1e-3) continue;
        const m11 = a22 / det, m12 = -a12 / det, m21 = -a21 / det, m22 = a11 / det;        // screen shape = this map of the circle
        const p = m11 * m11 + m12 * m12, q = m11 * m21 + m12 * m22, r2 = m21 * m21 + m22 * m22;
        const tr = (p + r2) / 2, dd = Math.sqrt(((p - r2) / 2) ** 2 + q * q), l1 = tr + dd, l2 = Math.max(1e-6, tr - dd);
        if (Math.sqrt(l1 / l2) < 2.3) continue;
        let ex = q, ey = l1 - p; if (Math.abs(ex) + Math.abs(ey) < 1e-6) { ex = 1; ey = 0; }
        const mx = a11 * ex + a12 * ey, my = a21 * ex + a22 * ey, ml = Math.hypot(mx, my) || 1;   // the long axis, in the hole's own frame
        if (split(b, mx / ml, my / ml)) break;                                        // at most one pinch per check
      }
    }

    function fluidStep(dt, t) {
      if (!GW || dt <= 0) return;
      const c = CELL;
      // forces: stirrers, then the pointer
      for (const s of STIR) {
        const sx = W * (.5 + .46 * Math.sin(6.283 * t / s.Px + s.ph)), sy = H * (.5 + .44 * Math.sin(6.283 * t / s.Py + 1.7 * s.ph));
        const R = s.R, i0 = Math.max(0, ((sx - 2 * R) / c) | 0), i1 = Math.min(GW - 1, ((sx + 2 * R) / c) | 0);
        const j0 = Math.max(0, ((sy - 2 * R) / c) | 0), j1 = Math.min(GH - 1, ((sy + 2 * R) / c) | 0);
        const turn = Math.sin(6.283 * t / s.Ps + s.ph), dir = 6.283 * t / (s.Ps * 1.7) + s.ph, jx = Math.cos(dir), jy = Math.sin(dir);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const dx = i * c - sx, dy = j * c - sy, w = Math.exp(-(dx * dx + dy * dy) / (R * R)) * s.A * dt, k = j * GW + i;
          if (s.vortex) { Uv[k] += -dy / R * w * turn * 2; Vv[k] += dx / R * w * turn * 2; } else { Uv[k] += jx * w; Vv[k] += jy * w; }
        }
      }
      if (ptr && performance.now() - ptr.t < 120) {                 // drag the fluid towards the pointer's velocity, near it
        const sp0 = Math.hypot(ptr.vx, ptr.vy), blade = LS && sp0 > 240 ? Math.max(.12, 240 / sp0) ** 1.5 : 1;   // a fast stroke slices more than it drags
        const R = LS ? 54 : 46, vx = Math.max(-900, Math.min(900, ptr.vx)), vy = Math.max(-900, Math.min(900, ptr.vy)), g = LS ? .8 : .5, wk = (LS ? .55 : .45) * blade;
        const i0 = Math.max(0, ((ptr.x - 2 * R) / c) | 0), i1 = Math.min(GW - 1, ((ptr.x + 2 * R) / c) | 0);
        const j0 = Math.max(0, ((ptr.y - 2 * R) / c) | 0), j1 = Math.min(GH - 1, ((ptr.y + 2 * R) / c) | 0);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const dx = i * c - ptr.x, dy = j * c - ptr.y, w = wk * Math.exp(-(dx * dx + dy * dy) / (R * R)), k = j * GW + i;
          Uv[k] += (vx * g - Uv[k]) * w; Vv[k] += (vy * g - Vv[k]) * w;
        }
      }
      if (!LS && cut && (cut.t -= dt) > 0) {                        // the two sides of a cut draw apart
        const R = 60, i0 = Math.max(0, ((Math.min(cut.ax, cut.ax + cut.sx) - R) / c) | 0), i1 = Math.min(GW - 1, Math.ceil((Math.max(cut.ax, cut.ax + cut.sx) + R) / c));
        const j0 = Math.max(0, ((Math.min(cut.ay, cut.ay + cut.sy) - R) / c) | 0), j1 = Math.min(GH - 1, Math.ceil((Math.max(cut.ay, cut.ay + cut.sy) + R) / c));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = i * c - cut.ax, y = j * c - cut.ay, u = Math.max(0, Math.min(1, (x * cut.sx + y * cut.sy) / (cut.L * cut.L)));
          const ex = x - cut.sx * u, ey = y - cut.sy * u, dd = Math.hypot(ex, ey), side = ex * cut.nx + ey * cut.ny > 0 ? 1 : -1;
          const w = 560 * Math.exp(-dd * dd / (R * R / 2)) * dt, k = j * GW + i;
          Uv[k] += side * cut.nx * w; Vv[k] += side * cut.ny * w;
        }
      } else cut = null;
      // vorticity confinement: feeds the small eddies back, so the flow stays curly rather than smearing out
      for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i; Wc[k] = ((Vv[k + 1] - Vv[k - 1]) - (Uv[k + GW] - Uv[k - GW])) / (2 * c); }
      for (let j = 2; j < GH - 2; j++) for (let i = 2; i < GW - 2; i++) {
        const k = j * GW + i, nx = (Math.abs(Wc[k + 1]) - Math.abs(Wc[k - 1])) / 2, ny = (Math.abs(Wc[k + GW]) - Math.abs(Wc[k - GW])) / 2, m = Math.hypot(nx, ny) + 1e-5;
        Uv[k] += VORT * c * (ny / m) * Wc[k] * dt; Vv[k] -= VORT * c * (nx / m) * Wc[k] * dt;
      }
      // self-advection and damping
      const damp = Math.exp(-dt / DAMP);
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i, x = i - Uv[k] * dt / c, y = j - Vv[k] * dt / c;
        U2[k] = samp(Uv, x, y) * damp; V2[k] = samp(Vv, x, y) * damp;
      }
      [Uv, U2] = [U2, Uv]; [Vv, V2] = [V2, Vv];
      // pressure projection (open edges: the fluid can come and go through the frame)
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        Dv[k] = ((i < GW - 1 ? Uv[k + 1] : 0) - (i > 0 ? Uv[k - 1] : 0) + (j < GH - 1 ? Vv[k + GW] : 0) - (j > 0 ? Vv[k - GW] : 0)) * c / 2;
      }
      Pr.fill(0);
      for (let it = 0; it < JAC; it++) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        Pr[k] = ((i > 0 ? Pr[k - 1] : 0) + (i < GW - 1 ? Pr[k + 1] : 0) + (j > 0 ? Pr[k - GW] : 0) + (j < GH - 1 ? Pr[k + GW] : 0) - Dv[k]) / 4;
      }
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        Uv[k] -= ((i < GW - 1 ? Pr[k + 1] : 0) - (i > 0 ? Pr[k - 1] : 0)) / (2 * c);
        Vv[k] -= ((j < GH - 1 ? Pr[k + GW] : 0) - (j > 0 ? Pr[k - GW] : 0)) / (2 * c);
      }
      if (AM) for (let k = 0, n = GW * GH; k < n; k++) { Uv[k] *= AM[k]; Vv[k] *= AM[k]; }
      // carry the map with the flow, and let it relax back
      const rel = Math.exp(-dt / RELAX);
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i, u = Uv[k] * dt, v = Vv[k] * dt, x = i - u / c, y = j - v / c;
        Dx2[k] = Math.max(-500, Math.min(500, (samp(Dx, x, y) - u) * rel)); Dy2[k] = Math.max(-500, Math.min(500, (samp(Dy, x, y) - v) * rel));
      }
      if (AM) for (let k = 0, n = GW * GH; k < n; k++) { Dx2[k] *= AM[k]; Dy2[k] *= AM[k]; }
      if (LS) {                                                     // diffuse fine shear out of the map: swirls, not shreds
        const sm = Math.min(.07, 2.2 * dt); Dx.set(Dx2); Dy.set(Dy2);
        for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i;
          Dx[k] = Dx2[k] + sm * (Dx2[k - 1] + Dx2[k + 1] + Dx2[k - GW] + Dx2[k + GW] - 4 * Dx2[k]);
          Dy[k] = Dy2[k] + sm * (Dy2[k - 1] + Dy2[k + 1] + Dy2[k - GW] + Dy2[k + GW] - 4 * Dy2[k]); }
        for (let k = 0, n = GW * GH; k < n; k++) { Dx2[k] = Math.max(-320, Math.min(320, Dx[k])); Dy2[k] = Math.max(-320, Math.min(320, Dy[k])); }
      }
      [Dx, Dx2] = [Dx2, Dx]; [Dy, Dy2] = [Dy2, Dy];
      for (let k = 0, n = GW * GH; k < n; k++) {
        const a = Math.round(Dx[k] * 64) + 32768, b = Math.round(Dy[k] * 64) + 32768;
        TB[k * 4] = a >> 8; TB[k * 4 + 1] = a & 255; TB[k * 4 + 2] = b >> 8; TB[k * 4 + 3] = b & 255;
      }
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, TB);
    }

    // ---------------- the holes as a fluid (chrome look, full-height canvas) ----------------
    // A signed distance field on an 8 px grid (negative inside a hole). Each frame the fluid carries it, a gentle
    // curvature flow (surface tension) rounds the holes off, and it is rebuilt as a true distance from its zero line.
    // So holes stretch when the flow pulls them, pinch in two where they get thin, and run together when they touch;
    // small ones slowly shrink away and new ones are blown in where there is room. A fast sweep of the pointer
    // cuts straight through a hole.
    const HP = LITE ? 12 : 8, MC = 34;                              // cell, px; surface tension, px^2/s
    let PW = 0, PHn = 0, PHI, PHI2, SB, SB2, OX, OY, D2, PB, SU, SV, seeds = [], areaT = 0, cut = null, blades = [], US = null, VS2 = null, UT = null;
    const ptex = LS ? gl.createTexture() : null;
    if (LS) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ptex);
      for (const [k2, v2] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k2, v2);
      gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U('PT'), 2); gl.uniform1f(U('PH'), HP); gl.uniform1f(U('LSON'), 1);
    }
    const sp = (A, x, y) => {                                       // bilinear, in level-set cells
      x = x < 0 ? 0 : x > PW - 1.001 ? PW - 1.001 : x; y = y < 0 ? 0 : y > PHn - 1.001 ? PHn - 1.001 : y;
      const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * PW + i;
      return (A[k] * (1 - fx) + A[k + 1] * fx) * (1 - fy) + (A[k + PW] * (1 - fx) + A[k + PW + 1] * fx) * fy;
    };
    function stamp(x, y, r) {
      const R = r + 3 * HP, i0 = Math.max(0, ((x - R) / HP) | 0), i1 = Math.min(PW - 1, Math.ceil((x + R) / HP)), j0 = Math.max(0, ((y - R) / HP) | 0), j1 = Math.min(PHn - 1, Math.ceil((y + R) / HP));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * PW + i, v = Math.hypot(i * HP - x, j * HP - y) - r; if (v < PHI[k]) PHI[k] = v; }
    }
    const roomAt = (x, y, r) => sp(PHI, x / HP, y / HP) > r * 1.25 + 34 && (!anchor || Math.hypot(anchor.x - x, anchor.y - y) > anchor.r + r + 60);
    function lsSize() {
      PW = Math.ceil(W / HP) + 3; PHn = Math.ceil(H / HP) + 3; const n = PW * PHn, F = () => new Float32Array(n);
      PHI = F(); PHI2 = F(); SB = F(); SB2 = F(); OX = F(); OY = F(); D2 = F(); SU = F(); SV = F(); PB = new Uint8Array(n * 4);
      PHI.fill(400); seeds = [];
      const want = target();
      for (let tries = 0, made = 0; made < want && tries < 400; tries++) {
        const r = R0 * (.55 + rnd() * .85), x = rnd() * W, y = rnd() * H;
        if (roomAt(x, y, r)) { stamp(x, y, r); made++; }
      }
      areaT = want * Math.PI * (.8 * R0) ** 2;
      gl.uniform2f(U('PS'), PW, PHn);
      lsUpload();
    }
    function reinit() {                                             // rebuild PHI as the distance to its own zero line
      const n = PW * PHn, INF = 1e12;
      for (let k = 0; k < n; k++) { D2[k] = INF; OX[k] = 0; OY[k] = 0; }
      const seedAt = (k, ox, oy) => { const d = ox * ox + oy * oy; if (d < D2[k]) { D2[k] = d; OX[k] = ox; OY[k] = oy; } };
      for (let j = 0; j < PHn; j++) for (let i = 0; i < PW; i++) {
        const k = j * PW + i, a = PHI[k];
        if (i < PW - 1) { const b = PHI[k + 1]; if ((a < 0) !== (b < 0)) { const f = a / (a - b); seedAt(k, f * HP, 0); seedAt(k + 1, -(1 - f) * HP, 0); } }
        if (j < PHn - 1) { const b = PHI[k + PW]; if ((a < 0) !== (b < 0)) { const f = a / (a - b); seedAt(k, 0, f * HP); seedAt(k + PW, 0, -(1 - f) * HP); } }
      }
      const pull = (k, kn, dx, dy) => { if (D2[kn] >= INF) return; const ox = OX[kn] + dx, oy = OY[kn] + dy, d = ox * ox + oy * oy; if (d < D2[k]) { D2[k] = d; OX[k] = ox; OY[k] = oy; } };
      for (let j = 0; j < PHn; j++) {
        for (let i = 0; i < PW; i++) { const k = j * PW + i;
          if (i > 0) pull(k, k - 1, -HP, 0);
          if (j > 0) { pull(k, k - PW, 0, -HP); if (i > 0) pull(k, k - PW - 1, -HP, -HP); if (i < PW - 1) pull(k, k - PW + 1, HP, -HP); } }
        for (let i = PW - 2; i >= 0; i--) pull(j * PW + i, j * PW + i + 1, HP, 0);
      }
      for (let j = PHn - 1; j >= 0; j--) {
        for (let i = PW - 1; i >= 0; i--) { const k = j * PW + i;
          if (i < PW - 1) pull(k, k + 1, HP, 0);
          if (j < PHn - 1) { pull(k, k + PW, 0, HP); if (i < PW - 1) pull(k, k + PW + 1, HP, HP); if (i > 0) pull(k, k + PW - 1, -HP, HP); } }
        for (let i = 1; i < PW; i++) pull(j * PW + i, j * PW + i - 1, -HP, 0);
      }
      for (let k = 0; k < n; k++) { const d = D2[k] >= INF ? 400 : Math.min(400, Math.sqrt(D2[k])); PHI[k] = PHI[k] < 0 ? -d : d; }
    }
    function lsUpload() {
      // what is drawn is a little blurred, so where the rings of two holes meet they round off rather than crease
      const blur = (A, B, dx) => {
        for (let j = 0; j < PHn; j++) for (let i = 0; i < PW; i++) {
          const k = j * PW + i, s1 = dx ? (i > 0 ? k - 1 : k) : (j > 0 ? k - PW : k), s2 = dx ? (i > 1 ? k - 2 : s1) : (j > 1 ? k - 2 * PW : s1);
          const t1 = dx ? (i < PW - 1 ? k + 1 : k) : (j < PHn - 1 ? k + PW : k), t2 = dx ? (i < PW - 2 ? k + 2 : t1) : (j < PHn - 2 ? k + 2 * PW : t1);
          B[k] = (A[s2] + 4 * A[s1] + 6 * A[k] + 4 * A[t1] + A[t2]) / 16;
        }
      };
      blur(PHI, SB2, 1); blur(SB2, SB, 0);
      for (let k = 0, n = PW * PHn; k < n; k++) { const a = Math.max(0, Math.min(65535, Math.round(SB[k] * 64) + 32768)); PB[k * 4] = a >> 8; PB[k * 4 + 1] = a & 255; }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ptex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PW, PHn, 0, gl.RGBA, gl.UNSIGNED_BYTE, PB);
      gl.activeTexture(gl.TEXTURE0);
    }
    const holeArea = () => { let a = 0; for (let k = 0, n = PW * PHn; k < n; k++) { const f = .5 - PHI[k] / HP; a += f <= 0 ? 0 : f >= 1 ? 1 : f; } return a * HP * HP; };
    function smoothFlow() {                                         // the flow averaged over ~a hole's size: holes move as soft bodies, not dye
      const n = GW * GH; if (!US || US.length !== n) { US = new Float32Array(n); VS2 = new Float32Array(n); UT = new Float32Array(n); }
      const K = [0, .1, .22, .36, .22, .1, 0];
      const pass = (A, B, dx) => { for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let s2 = 0;
        for (let q = -3; q <= 3; q++) { const ii = dx ? Math.min(GW - 1, Math.max(0, i + q)) : i, jj = dx ? j : Math.min(GH - 1, Math.max(0, j + q)); s2 += K[q + 3] * A[jj * GW + ii]; }
        B[j * GW + i] = s2; } };
      pass(Uv, UT, 1); pass(UT, US, 0); pass(Vv, UT, 1); pass(UT, VS2, 0);
    }
    function addDrift(t) {                                          // the slow drift, and the push that keeps holes off the logo's ring
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const k = j * GW + i, x = i * CELL, y = j * CELL, [fu, fv] = flow(x, y, t); US[k] += fu; VS2[k] += fv;
        if (anchor) { const dx = x - anchor.x, dy = y - anchor.y, d = Math.hypot(dx, dy) || 1, e = 1 - (d - anchor.r) / 110;
          if (e > 0 && d > anchor.r) { const f = 38 * Math.min(1, e); US[k] += dx / d * f; VS2[k] += dy / d * f; } }
      }
    }
    let lsClock = 0, suDirty = false, lsTick = 0;
    function lsStep(dt, t) {
      if (!PW || dt <= 0) return;
      if (!GW) return;
      smoothFlow(); addDrift(t);
      const a0 = holeArea();
      // the two sides of a fresh cut part: each half drifts away from the blade for a moment
      if (blades.length || suDirty) { SU.fill(0); SV.fill(0); suDirty = blades.length > 0; }
      for (const b of blades) {
        const R = 130, f0 = 70 * (1 - b.t / .7), nx = -b.sy / b.L, ny = b.sx / b.L;      // each side moves as a whole, out to R
        const i0 = Math.max(0, ((Math.min(b.ax, b.ax + b.sx) - R - 80) / HP) | 0), i1 = Math.min(PW - 1, Math.ceil((Math.max(b.ax, b.ax + b.sx) + R + 80) / HP));
        const j0 = Math.max(0, ((Math.min(b.ay, b.ay + b.sy) - R - 80) / HP) | 0), j1 = Math.min(PHn - 1, Math.ceil((Math.max(b.ay, b.ay + b.sy) + R + 80) / HP));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = i * HP - b.ax, y = j * HP - b.ay, u = Math.max(0, Math.min(1, (x * b.sx + y * b.sy) / (b.L * b.L)));
          const ex = x - b.sx * u, ey = y - b.sy * u, dd = Math.hypot(ex, ey), sd = ex * nx + ey * ny > 0 ? 1 : -1, k = j * PW + i;
          const w = f0 * Math.min(1, dd / 6) * Math.exp(-(Math.max(0, dd - R) ** 2) / 3200);
          if (Math.abs(sd * w) > Math.abs(SU[k] * nx + SV[k] * ny)) { SU[k] = sd * nx * w; SV[k] = sd * ny * w; }
        }
      }
      // carried by the (smoothed) fluid and the slow drift; held off the logo's ring
      const g = HP / CELL;
      for (let j = 0; j < PHn; j++) for (let i = 0; i < PW; i++) {
        const k = j * PW + i, u = samp(US, i * g, j * g) + SU[k], v = samp(VS2, i * g, j * g) + SV[k];
        PHI2[k] = sp(PHI, i - u * dt / HP, j - v * dt / HP);
      }
      // surface tension: curvature flow, which rounds holes off and pinches thin necks
      const m = Math.min(.24, MC * dt / (HP * HP));
      for (let j = 0; j < PHn; j++) for (let i = 0; i < PW; i++) {
        const k = j * PW + i, c = PHI2[k];
        if (i === 0 || j === 0 || i === PW - 1 || j === PHn - 1) { PHI[k] = Math.max(c, HP); continue; }   // nothing comes in from outside
        PHI[k] = c + m * (PHI2[k - 1] + PHI2[k + 1] + PHI2[k - PW] + PHI2[k + PW] - 4 * c);
      }
      if (anchor) {
        const R = anchor.r + 22, i0 = Math.max(0, ((anchor.x - R) / HP) | 0), i1 = Math.min(PW - 1, Math.ceil((anchor.x + R) / HP));
        const j0 = Math.max(0, ((anchor.y - R) / HP) | 0), j1 = Math.min(PHn - 1, Math.ceil((anchor.y + R) / HP));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * PW + i; PHI[k] = Math.max(PHI[k], R - Math.hypot(i * HP - anchor.x, j * HP - anchor.y)); }
      }
      {
        let a1 = 0, edge = 0;
        for (let k = 0, n = PW * PHn; k < n; k++) { const f = .5 - PHI[k] / HP; a1 += f <= 0 ? 0 : f >= 1 ? 1 : f; if (f > -.5 && f < 1.5) edge++; }
        a1 *= HP * HP;
        const want = a0 * Math.exp(-dt / 240), dd = edge ? Math.max(-1.5, Math.min(1.5, (want - a1) / (edge * HP))) : 0;
        if (dd) for (let k = 0, n = PW * PHn; k < n; k++) PHI[k] -= dd;
      }
      for (const b of blades) { b.t += dt; carve(b.ax, b.ay, b.sx, b.sy, b.L, 11 * (1 - b.t / .7)); }
      blades = blades.filter(b => b.t < .7);
      // new holes grow where there is room, carried by the flow as they grow
      for (const s of seeds) {
        s.x += samp(US, s.x / CELL, s.y / CELL) * dt; s.y += samp(VS2, s.x / CELL, s.y / CELL) * dt;
        s.r += (s.rt - s.r) * (1 - Math.exp(-dt / 2.2)); stamp(s.x, s.y, s.r);
      }
      seeds = seeds.filter(s => s.r < .96 * s.rt);
      if ((lsClock += dt) > .5) {
        lsClock = 0; let inside = 0; for (let k = 0, n = PW * PHn; k < n; k++) if (PHI[k] < 0) inside++;
        if (inside * HP * HP + seeds.reduce((a, s) => a + Math.PI * s.rt * s.rt, 0) < .85 * areaT && seeds.length < 2) {
          for (let tries = 0; tries < 30; tries++) {
            const rt = R0 * (.55 + rnd() * .85), x = rt + rnd() * (W - 2 * rt), y = rt * .6 + rnd() * (H - 1.2 * rt);
            if (roomAt(x, y, rt)) { seeds.push({ x, y, r: 6, rt }); EV.born++; break; }
          }
        }
      }
      if ((lsTick = (lsTick + 1) % 2) === 0 || blades.length) reinit();     // every other frame is plenty: carrying keeps it close
      lsUpload();
    }
    // a fast sweep of the pointer cuts through any hole it crosses, and parts the two sides a little
    function carve(ax, ay, sx, sy, L, hw) {
      const R = hw + 2 * HP, i0 = Math.max(0, ((Math.min(ax, ax + sx) - R) / HP) | 0), i1 = Math.min(PW - 1, Math.ceil((Math.max(ax, ax + sx) + R) / HP));
      const j0 = Math.max(0, ((Math.min(ay, ay + sy) - R) / HP) | 0), j1 = Math.min(PHn - 1, Math.ceil((Math.max(ay, ay + sy) + R) / HP));
      let hit = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * HP, y = j * HP, u = Math.max(0, Math.min(1, ((x - ax) * sx + (y - ay) * sy) / (L * L)));
        const v = hw - Math.hypot(ax + sx * u - x, ay + sy * u - y), k = j * PW + i;
        if (v > PHI[k]) { if (PHI[k] < 0) hit = true; PHI[k] = v; }
      }
      return hit;
    }
    function knife() {
      if (!PW) return;
      for (let q = 1; q < trail.length; q++) {
        const A = trail[q - 1], Bp = trail[q], ax = A.x, ay = A.y, sx = Bp.x - ax, sy = Bp.y - ay, L = Math.hypot(sx, sy);
        if (L < 2 || Bp.t - A.t > 250 || L / Math.max(4, Bp.t - A.t) * 1000 < 240) continue;   // only a fast stroke cuts
        if (carve(ax, ay, sx, sy, L, 11)) {
          EV.split = (EV.split || 0) + 1; cut = { ax, ay, sx, sy, L, nx: -sy / L, ny: sx / L, t: .5 };
          blades.push({ ax, ay, sx, sy, L, t: 0 }); if (blades.length > 48) blades.shift();
        }
      }
      trail = trail.length ? [trail[trail.length - 1]] : [];
    }

    // ---------------- loop ----------------
    const t0 = performance.now(); let last = 0, prev = 0, vis = true;
    function frame(now) {
      const t = (now - t0) / 1000 * SPEED + 40, dt = prev ? Math.min(.1, (now - prev) / 1000) : 0;
      if (prev && !LS) step(dt * SPEED, t); prev = now;
      const oy = scroll ? cv.getBoundingClientRect().top - host.getBoundingClientRect().top : 0;
      if (LS) { knife(); fluidStep(dt * SPEED, t); lsStep(dt * SPEED, t); }
      else if (CHROME) { fluidStep(dt * SPEED, t); splits(dt * SPEED); }
      if (anchor) for (const b of bubbles) {                       // bubbles keep clear of the logo's hole
        const dx = b.x - anchor.x, dy = b.y - anchor.y, d = Math.hypot(dx, dy) || 1, m = anchor.r + b.r + 36;
        if (d < m) { const f = (m - d) * Math.min(1, dt * SPEED * 1.5); b.x += dx / d * f; b.y += dy / d * f; }
      }
      gl.uniform2f(uOFF, 0, oy); upload(t, oy); gl.uniform1f(uT, t);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); cv.classList.add('ready');
      if (logoLive && logo && !logo.classList.contains('live')) logo.classList.add('live');
    }
    // full frame rate where the machine keeps up; half rate on light devices or if frames are running long
    // (judged on the work each frame costs, settled after the page has loaded, and undone if it eases off)
    let cap = LITE ? 33 : 0, costAvg = 4, easy = 0;
    function loop(now) {
      if (!vis || document.hidden) { prev = 0; return; }
      requestAnimationFrame(loop);
      if (now - last < cap - 2) return; last = now;
      const c0 = performance.now(); frame(now); const cost = performance.now() - c0;
      costAvg = costAvg * .92 + cost * .08;
      if (LITE || now - t0 < 3000) return;
      if (!cap && costAvg > 11) cap = 33;
      else if (cap && costAvg < 5.5) { if (++easy > 120) { cap = 0; easy = 0; } } else easy = 0;
    }
    resize(); frame(performance.now());
    if (logo && !logo.complete) logo.addEventListener('load', () => { resize(); frame(performance.now()); });
    new ResizeObserver(() => { resize(); if (reduce) frame(performance.now()); }).observe(host);
    if (reduce) {                                                                   // still, but the field follows the page
      if (scroll) { let q = 0; addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; frame(performance.now()); }); }, { passive: true }); }
      return;
    }
    new IntersectionObserver(es => { const was = vis; vis = es[0].isIntersecting; if (vis && !was) requestAnimationFrame(loop); }).observe(host);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && vis) requestAnimationFrame(loop); });
    requestAnimationFrame(loop);
  }
  document.querySelectorAll('canvas.tissue').forEach(cv => { try { start(cv); } catch (e) { console.error(e); } });
})();
