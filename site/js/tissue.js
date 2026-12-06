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
 * smoothly when they meet. data-sc scales the bands (1 = ~22 px repeat). Moving the pointer, or a finger, over it
 * drags the bands along like a finger through paint; they bend round the stroke and ease back over a second or two.
 *
 * ~30 frames a second, paused off screen or in a hidden tab, one still frame under reduced motion.
 * Without WebGL the host gets class "nogl".
 */
(() => {
  'use strict';
  const MAXB = 18, NT = 28;        // bubbles, and splats in the pointer's wake
  const SPEED = +new URLSearchParams(location.search).get('tissue-speed') || 1;   // for testing
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FS = deriv => `${deriv ? '#extension GL_OES_standard_derivatives : enable\n#define DERIV 1' : ''}
precision highp float;
uniform vec2 S, OFF; uniform float t, k, P, LW, JAG, VAR, BRK, RINGS, BUB, GRAIN, BIG, N1S, N2S, CHR, SC, FLOW; uniform vec4 B[${MAXB}], T[${NT}]; uniform vec3 tone;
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
vec4 chrome(vec2 px){
  for (int i = 0; i < ${NT}; i++) {                                           // the pointer's wake: each splat drags the content along
    vec4 w = T[i]; if (w.z == 0. && w.w == 0.) continue;
    vec2 v = px - w.xy; px -= w.zw * exp(-dot(v, v) / 4900.);
  }
  float d = 1e5;                                                               // distance to the nearest bubble, blended where they meet
  for (int i = 0; i < ${MAXB}; i++) { vec4 b = B[i]; if (b.w < .5) continue;
    d = smin(d, length(px - b.xy) - b.z - max(b.z, 0.) * .22 * gn(px / 38. + b.w), 26.); }
  float a = .07 * t, s1 = 44. * SC;
  float n1 = N(px / s1 + vec2(.006 * t, -.005 * t)) * cos(a) + N(px / s1 + vec2(-.005 * t, .006 * t) + 40.) * sin(a);
  float n2 = N(px / (10. * SC) + vec2(0., .01 * t));
  float ph = d * .28 / SC + n1 * 2.1 * smoothstep(-10., 45., d) - FLOW * .16 * t;
  float band = sin(ph) + .12 * n2 - .48;
#ifdef DERIV
  float fw = fwidth(band);
#else
  float fw = (abs(cos(ph)) * .28 / SC + .03) / k;
#endif
  float al = clamp(band / max(fw, 1e-4) + .5, 0., 1.) * clamp(d * k + .5, 0., 1.);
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
    const CHROME = C.CHR > 0;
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
    const uT = U('t'), uB = U('B[0]'), uOFF = U('OFF'), uW = U('T[0]'), data = new Float32Array(MAXB * 4), wake = new Float32Array(NT * 4);

    // ---------------- bubbles (in host coordinates) ----------------
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let W = 0, H = 0, SH = 0, R0 = 60, bubbles = [], nextId = 1;
    const EV = { born: 0, merged: 0, collapsed: 0 }; cv.tissue = { events: EV, count: () => bubbles.length };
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
        if (bubbles.every(b => Math.hypot(b.x - x, b.y - y) > (b.r + rt) * 1.35 + 30)) {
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
      if (w0 && s0) bubbles.forEach(b => { b.x *= W / w0; b.y *= SH / s0; });
      else { for (let i = 0; i < target(); i++) spawn(true); }
    }
    function step(dt, t) {
      const live = bubbles.filter(b => b.st === 'live');
      for (let i = 0; i < bubbles.length; i++) for (let j = i + 1; j < bubbles.length; j++) {
        const a = bubbles[i], b = bubbles[j]; if (a.st !== 'live' || b.st !== 'live') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, R = a.r + b.r;
        if (d > R * 1.3 + 160) continue;
        if (affinity(a, b) < .42) {
          if (d < R * .9) {                                                         // they touch: the smaller is swallowed
            const [big, small] = a.r >= b.r ? [a, b] : [b, a];
            small.st = 'merge'; small.into = big; EV.merged++; big.rt = Math.min(R0 * 2.1, Math.hypot(big.rt, small.r)); big.life += 25;
          } else if (d < R + 140) { const f = 3 * (1 - (d - R) / 140); a.vx += dx / d * f * dt; a.vy += dy / d * f * dt; b.vx -= dx / d * f * dt; b.vy -= dy / d * f * dt; }
        } else {
          const gap = R * 1.3 + 36;
          if (d < gap) { const f = 26 * (1 - d / gap); a.vx -= dx / d * f * dt; a.vy -= dy / d * f * dt; b.vx += dx / d * f * dt; b.vy += dy / d * f * dt; }
        }
      }
      for (const b of bubbles) {
        const e = x => 1 - Math.exp(-dt / x);
        if (b.st === 'live') {
          b.age += dt; b.r += (b.rt - b.r) * e(7);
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
      near.slice(0, MAXB).forEach((b, i) => {
        const breathe = 1 + .07 * Math.sin(.33 * t + b.ph) + .035 * Math.sin(.81 * t + 2 * b.ph);
        data[i * 4] = b.x; data[i * 4 + 1] = b.y; data[i * 4 + 2] = b.r * breathe; data[i * 4 + 3] = 1;
        if (CHROME) {   // a small bubble is set back, so a newborn swells into the bands and a dying one fades out of them
          const f = Math.min(1, b.r / (.4 * R0)), fade = f * f * (3 - 2 * f);
          data[i * 4 + 2] -= (1 - fade) * 260; data[i * 4 + 3] = 1 + (b.id * 7.31) % 40;
        }
      });
      gl.uniform4fv(uB, data);
    }

    // ---------------- the pointer (chrome look): a wake of splats along its path, each dragging the bands, easing back ----------------
    // Splats are laid every SP px along the path; a steady stroke moves the bands up to ~GAIN * 124 px (60 px), a little
    // under the scale on which the drag fades, so the bands bend and stretch but never fold over.
    const SP = 16, GAIN = .5, RELAX = 1.2;
    let splats = [], cur = null, was = null, carry = 0;
    if (CHROME && !reduce) {
      host.style.touchAction = 'pan-y pinch-zoom';           // a sideways finger drags the bands; up and down still scrolls the page
      const at = e => { const r = cv.getBoundingClientRect(); cur = { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const off = () => { cur = was = null; };
      host.addEventListener('pointermove', at, { passive: true }); host.addEventListener('pointerdown', e => { off(); at(e); }, { passive: true });
      host.addEventListener('pointerleave', off); host.addEventListener('pointercancel', off);
      host.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off(); });
    }
    function wakeStep(dt, oy) {
      if (cur && was) {
        const dx = cur.x - was.x, dy = cur.y - was.y, m = Math.hypot(dx, dy);
        if (m > 0 && m < 500) {
          const ux = dx / m, uy = dy / m; let s = SP - carry;
          for (; s <= m; s += SP) splats.push({ x: was.x + ux * s, y: was.y + uy * s, vx: ux * SP * GAIN, vy: uy * SP * GAIN });
          carry = m - (s - SP);
        }
      }
      was = cur && { x: cur.x, y: cur.y };
      const f = Math.exp(-dt / RELAX);
      for (const p of splats) { p.vx *= f; p.vy *= f; }
      splats = splats.filter(p => Math.abs(p.vx) + Math.abs(p.vy) > .03);
      while (splats.length > NT) {                            // too many: merge the two oldest, which sit next to each other on the path
        const a = splats[0], b = splats[1], wa = Math.hypot(a.vx, a.vy), wb = Math.hypot(b.vx, b.vy), w = wa + wb || 1;
        splats.splice(0, 2, { x: (a.x * wa + b.x * wb) / w, y: (a.y * wa + b.y * wb) / w, vx: a.vx + b.vx, vy: a.vy + b.vy });
      }
      wake.fill(0);
      splats.forEach((p, i) => { wake[i * 4] = p.x; wake[i * 4 + 1] = p.y + oy; wake[i * 4 + 2] = p.vx; wake[i * 4 + 3] = p.vy; });
      gl.uniform4fv(uW, wake);
    }

    // ---------------- loop ----------------
    const t0 = performance.now(); let last = 0, prev = 0, vis = true;
    function frame(now) {
      const t = (now - t0) / 1000 * SPEED + 40, dt = prev ? Math.min(.1, (now - prev) / 1000) : 0;
      if (prev) step(dt * SPEED, t); prev = now;
      const oy = scroll ? cv.getBoundingClientRect().top - host.getBoundingClientRect().top : 0;
      if (CHROME) wakeStep(dt, oy);
      gl.uniform2f(uOFF, 0, oy); upload(t, oy); gl.uniform1f(uT, t);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); cv.classList.add('ready');
    }
    function loop(now) {
      if (!vis || document.hidden) { prev = 0; return; }
      requestAnimationFrame(loop);
      if (now - last < 33) return; last = now; frame(now);
    }
    resize(); frame(performance.now());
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
