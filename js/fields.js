/* Neuromorphic Metamaterials: live fields
 *
 * Three small simulations, one per page load (never the same twice in a row).
 * Force one with ?field=ice | lasers | kan | kantask | digits
 *
 *   ice     Square artificial spin ice. Metropolis dynamics on E = J q^2 + K |m|^2
 *           per vertex. q != 0 vertices are emergent monopoles.
 *   lasers  Random network laser. Gabriel-graph waveguide mesh, DMD-style pump
 *           pattern, saturable gain above transparency, low-loss diffusive coupling
 *           between links, and photon packets that run outward and split at junctions.
 *   kan     Physical Kolmogorov-Arnold network. Each edge is a heterogeneous
 *           nonlinear device curve phi(x); weights are retuned by random
 *           perturbations (perturbative learning). The pointer acts as a local
 *           control voltage that bends nearby curves.
 *   kantask A small KAN [2, 5, 1] learning a 2D classification live (Adam on
 *           cross-entropy). Clicks add yellow or blue points.
 *   digits  The network laser in drawing mode: strokes become the pump pattern,
 *           and a small perceptron trained on 8x8 handwritten digits reads them.
 *
 * Each field draws into an offscreen buffer. The runner then composites it with
 * phosphor persistence, a two-level bloom, slow scanlines, film grain and a vignette.
 * Colours: cream structure, cold blue and gold for physical events.
 */
(() => {
  'use strict';
  const canvas = document.getElementById('field');
  if (!canvas) return;
  const view = canvas.getContext('2d');
  const buf = document.createElement('canvas');
  const ctx = buf.getContext('2d');          // fields draw here
  const b1 = document.createElement('canvas'), b2 = document.createElement('canvas');
  const b1x = b1.getContext('2d'), b2x = b2.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const INK = '#070707', INK_RGB = [7, 7, 7];
  const PAPER = [214, 208, 192], CYAN = [128, 176, 232], AMBER = [236, 178, 70];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  let W = 0, H = 0, dpr = 1;

  /* ================================================================ ICE */
  function makeIce() {
    const J = 1.0, K = 0.14, T = 1.15, RATE = 0.06, EASE = 0.14;
    let a, nx, ny, ox, oy, h, v, hd, vd, N;
    const gH = (i, j) => (i < 0 || i >= nx || j < 0 || j > ny) ? 0 : h[j * nx + i];
    const gV = (i, j) => (i < 0 || i > nx || j < 0 || j >= ny) ? 0 : v[j * (nx + 1) + i];
    const charge = (i, j) => gH(i - 1, j) - gH(i, j) + gV(i, j - 1) - gV(i, j);
    const vertexE = (i, j) => {
      const q = charge(i, j), mx = gH(i - 1, j) + gH(i, j), my = gV(i, j - 1) + gV(i, j);
      return J * q * q + K * (mx * mx + my * my);
    };
    function tryFlip(temp) {
      const k = (Math.random() * N) | 0;
      let i, j, arr, idx, bi, bj;
      if (k < h.length) { idx = k; arr = h; j = (k / nx) | 0; i = k - j * nx; bi = i + 1; bj = j; }
      else { idx = k - h.length; arr = v; j = (idx / (nx + 1)) | 0; i = idx - j * (nx + 1); bi = i; bj = j + 1; }
      const e0 = vertexE(i, j) + vertexE(bi, bj);
      arr[idx] = -arr[idx];
      const dE = vertexE(i, j) + vertexE(bi, bj) - e0;
      if (dE > 0 && Math.random() >= Math.exp(-dE / temp)) arr[idx] = -arr[idx];
    }
    return {
      name: 'spin ice', look: { bloom: .45, persist: .3 },
      caption: 'Each bar is a nanomagnet with its north end lit. Glowing points are emergent magnetic monopoles. Move the pointer to write a domain.',
      build() {
        a = clamp(W / 38, 26, 40);
        nx = Math.ceil(W / a) + 2; ny = Math.ceil(H / a) + 2; ox = -a; oy = -a;
        h = new Int8Array(nx * (ny + 1)).map(() => Math.random() < .5 ? 1 : -1);
        v = new Int8Array((nx + 1) * ny).map(() => Math.random() < .5 ? 1 : -1);
        N = h.length + v.length;
        for (let s = 0; s < 60; s++) for (let n = 0; n < N; n++) tryFlip(4 - 2.85 * s / 59);
        hd = Float32Array.from(h); vd = Float32Array.from(v);
      },
      step() { const n = Math.ceil(N * RATE); for (let s = 0; s < n; s++) tryFlip(T); },
      pointer(x0, y0, x1, y1) {
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
        if (len < 2) return;
        const fx = dx / len, fy = dy / len, R = a * 1.8, steps = Math.ceil(len / (a * .5));
        for (let s = 0; s <= steps; s++) {
          const px = x0 + dx * s / steps - ox, py = y0 + dy * s / steps - oy;
          for (let j = Math.max(0, Math.floor((py - R) / a)); j <= Math.min(ny, Math.ceil((py + R) / a)); j++)
            for (let i = Math.max(0, Math.floor((px - R) / a)); i <= Math.min(nx, Math.ceil((px + R) / a)); i++) {
              if (i < nx && Math.abs(fx) > .3 && Math.hypot((i + .5) * a - px, j * a - py) < R) h[j * nx + i] = fx > 0 ? 1 : -1;
              if (j < ny && Math.abs(fy) > .3 && Math.hypot(i * a - px, (j + .5) * a - py) < R) v[j * (nx + 1) + i] = fy > 0 ? 1 : -1;
            }
        }
      },
      draw() {
        const L = a * .66, t = a * .2, hl = L / 2 - t / 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { const cx = ox + (i + .5) * a, cy = oy + j * a; ctx.moveTo(cx - hl, cy); ctx.lineTo(cx + hl, cy); }
        for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const cx = ox + i * a, cy = oy + (j + .5) * a; ctx.moveTo(cx, cy - hl); ctx.lineTo(cx, cy + hl); }
        ctx.strokeStyle = rgba(PAPER, .06); ctx.lineWidth = t; ctx.stroke();

        ctx.beginPath();
        for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) {
          const k = j * nx + i; hd[k] += (h[k] - hd[k]) * EASE;
          const cx = ox + (i + .5) * a, cy = oy + j * a, d = hd[k] * hl;
          if (Math.abs(d) > .5) { ctx.moveTo(cx + d * .05, cy); ctx.lineTo(cx + d, cy); }
        }
        for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) {
          const k = j * (nx + 1) + i; vd[k] += (v[k] - vd[k]) * EASE;
          const cx = ox + i * a, cy = oy + (j + .5) * a, d = vd[k] * hl;
          if (Math.abs(d) > .5) { ctx.moveTo(cx, cy + d * .05); ctx.lineTo(cx, cy + d); }
        }
        ctx.strokeStyle = rgba(CYAN, .34); ctx.lineWidth = t * .8; ctx.stroke();

        const mono = [];
        ctx.beginPath();
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
          const q = charge(i, j), x = ox + i * a, y = oy + j * a;
          if (q !== 0) { mono.push(x, y, q); continue; }
          if (gH(i - 1, j) + gH(i, j) || gV(i, j - 1) + gV(i, j)) { ctx.moveTo(x + 1.6, y); ctx.arc(x, y, 1.6, 0, 6.2832); }
        }
        ctx.fillStyle = rgba(CYAN, .16); ctx.fill();
        for (let m = 0; m < mono.length; m += 3) {
          const x = mono[m], y = mono[m + 1], q = mono[m + 2], c = q > 0 ? AMBER : CYAN;
          const r = a * (Math.abs(q) > 2 ? .8 : .58);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, rgba(c, .95)); g.addColorStop(.25, rgba(c, .42)); g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
        }
      }
    };
  }

  /* ============================================================= LASERS */
  function makeLasers(drawMode) {
    // Gain medium + passive waveguide mesh. Pumped links amplify (saturable gain above transparency);
    // light diffuses through junctions and decays slowly, so lasing modes spill far beyond the pump.
    const LOSS = .1, G0 = .5, ISAT = .13, COUPLE = 1.2, SPONT = .003, DT = .06, IREF = 1.1, XLOSS = .09;
    const MAXP = 750, SPEED = 4.2, TAIL = 34;
    const WARM = [246, 204, 130], CORE = [255, 246, 226];
    let s, px, py, edges, elen, inc, nbr, I, Pn, S, phase, omega, spots, trail, t, cell, gw, gh, pump, off, offCtx, img, packets;
    // drawing mode: ink strokes pump the network and a small classifier reads them
    let ink = [], inkA = 0, drawing = false, upAt = -9, probs = null, frameN = 0;
    function inkBox() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const st of ink) for (const q of st) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }

    function addGauss(field, x, y, amp, sig) {
      const R = sig * 3, i0 = Math.max(0, Math.floor((x - R) / cell)), i1 = Math.min(gw - 1, Math.ceil((x + R) / cell));
      const j0 = Math.max(0, Math.floor((y - R) / cell)), j1 = Math.min(gh - 1, Math.ceil((y + R) / cell));
      const k = -1 / (2 * sig * sig);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = (i + .5) * cell - x, dy = (j + .5) * cell - y;
        field[j * gw + i] += amp * Math.exp((dx * dx + dy * dy) * k);
      }
    }
    // launch a photon packet on edge l, travelling away from (ox, oy)
    function launch(l, ox, oy, e) {
      if (packets.length >= MAXP) return;
      const [i, j] = edges[l];
      const di = Math.hypot(px[i] - ox, py[i] - oy), dj = Math.hypot(px[j] - ox, py[j] - oy);
      packets.push({ l, from: di < dj ? i : j, to: di < dj ? j : i, d: 0, e, ox, oy });
    }
    function sources() {
      const out = [];
      for (const sp of spots) if (sp.A > .3) out.push([sp.x, sp.y]);
      const head = trail[trail.length - 1];
      if (head && head.a > .25) out.push([head.x, head.y]);
      if (inkA > .3) { const st = ink[ink.length - 1], q = st && st[st.length - 1]; if (q) out.push([q.x, q.y]); }
      return out;
    }

    return {
      name: drawMode ? 'laser digits' : 'network laser', look: { bloom: 1.1, persist: .25 }, draws: !!drawMode,
      caption: drawMode
        ? 'Draw a digit on the network: click and drag. Your strokes become the pump pattern and the network lases along them. A small neural network trained on handwritten digits reads the pattern.'
        : 'Light circulates in a mesh of waveguides. Where the pixelated pump is strong enough the network lases, and light spreads out through the mesh. Move the pointer to pump it.',
      build() {
        t = 0; packets = [];
        s = clamp(W / 24, 52, 78);
        const cols = Math.ceil(W / s) + 2, rows = Math.ceil(H / s) + 2;
        px = []; py = [];
        const at = [];
        for (let c = 0; c < cols; c++) { at.push([]); for (let r = 0; r < rows; r++) {
          at[c].push(px.length); px.push((c - .5) * s + rand(-.4, .4) * s); py.push((r - .5) * s + rand(-.4, .4) * s);
        } }
        // Gabriel graph on local neighbourhoods: planar and irregular, like a fabricated random mesh
        edges = [];
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
          const i = at[c][r], near = [];
          for (let dc = -2; dc <= 2; dc++) for (let dr = -2; dr <= 2; dr++) {
            const cc = c + dc, rr = r + dr;
            if (cc >= 0 && cc < cols && rr >= 0 && rr < rows && at[cc][rr] !== i) near.push(at[cc][rr]);
          }
          for (const j of near) {
            if (j < i) continue;
            const d = Math.hypot(px[j] - px[i], py[j] - py[i]);
            if (d > 1.9 * s) continue;
            const mx = (px[i] + px[j]) / 2, my = (py[i] + py[j]) / 2;
            let ok = true;
            for (const k of near) if (k !== j && Math.hypot(px[k] - mx, py[k] - my) < d / 2) { ok = false; break; }
            if (ok) edges.push([i, j]);
          }
        }
        const deg = new Int16Array(px.length);
        edges.forEach(([i, j]) => { deg[i]++; deg[j]++; });
        edges = edges.filter(([i, j]) => {
          if (Math.random() < .2 && deg[i] > 2 && deg[j] > 2) { deg[i]--; deg[j]--; return false; }
          return true;
        });
        elen = edges.map(([i, j]) => Math.hypot(px[j] - px[i], py[j] - py[i]));
        inc = px.map(() => []);
        edges.forEach(([i, j], l) => { inc[i].push(l); inc[j].push(l); });
        nbr = edges.map(([i, j], l) => inc[i].concat(inc[j]).filter(m => m !== l));
        I = new Float32Array(edges.length).map(() => rand(0, .01));
        phase = new Float32Array(edges.length).map(() => rand(0, 6.28));
        omega = new Float32Array(edges.length).map(() => rand(1.5, 4));
        Pn = new Float32Array(px.length); S = new Float32Array(px.length);
        spots = Array.from({ length: 3 }, (_, k) => ({
          cx: rand(.4, .9) * W, cy: rand(.2, .8) * H, ax: rand(.08, .18) * W, ay: rand(.08, .18) * H,
          fx: rand(.04, .1), fy: rand(.04, .1), p: rand(0, 6.28), fe: rand(.05, .09), pe: k * 2.1, sig: rand(1.2, 1.8) * s,
        }));
        trail = [];
        cell = 12; gw = Math.ceil(W / cell); gh = Math.ceil(H / cell);
        pump = new Float32Array(gw * gh);
        off = document.createElement('canvas'); off.width = gw; off.height = gh;
        offCtx = off.getContext('2d'); img = offCtx.createImageData(gw, gh);
        for (let k = 0; k < 400; k++) this.step();
      },
      step() {
        t += 1 / 60; frameN++;
        for (const p of trail) p.a *= .95;
        if (drawMode) {
          if (!drawing && performance.now() / 1000 - upAt > 2.5) inkA *= .93;
          if (inkA < .03 && ink.length) { ink = []; probs = null; }
          if (drawing && frameN % 8 === 0 && ink.length) probs = readDigit(ink);
        }
        while (trail.length && trail[0].a < .03) trail.shift();
        Pn.fill(0); pump.fill(0);
        const all = [];
        for (const sp of spots) {
          sp.x = sp.cx + sp.ax * Math.sin(sp.fx * t * 6.28 + sp.p);
          sp.y = sp.cy + sp.ay * Math.cos(sp.fy * t * 6.28 + sp.p * 1.3);
          sp.A = (drawMode ? 1.2 : 2.6) * Math.max(0, Math.sin(sp.fe * t * 6.28 + sp.pe)) ** .5;
          if (sp.A > .01) all.push([sp.x, sp.y, sp.A, sp.sig]);
        }
        for (const p of trail) all.push([p.x, p.y, (drawMode ? 1.2 : 2.2) * p.a, .95 * s]);
        if (inkA > .01) for (const st of ink) for (let k = 0; k < st.length; k += 2) all.push([st[k].x, st[k].y, 1.6 * inkA, .32 * s]);
        for (let i = 0; i < px.length; i++) {
          let P = 0;
          for (const [x, y, A, sg] of all) { const dx = px[i] - x, dy = py[i] - y, d2 = dx * dx + dy * dy; if (d2 < 9 * sg * sg) P += A * Math.exp(-d2 / (2 * sg * sg)); }
          Pn[i] = P;
        }
        for (const [x, y, A, sg] of all) addGauss(pump, x, y, A, sg);

        S.fill(0);
        for (let l = 0; l < edges.length; l++) { S[edges[l][0]] += I[l]; S[edges[l][1]] += I[l]; }
        for (let l = 0; l < edges.length; l++) {
          const [i, j] = edges[l], G = (Pn[i] + Pn[j]) / 2;
          const g = Math.max(0, G - G0) / (1 + (S[i] + S[j]) / (2 * ISAT * Math.max(1, inc[i].length)));
          let inflow = 0; const nb = nbr[l];
          for (let m = 0; m < nb.length; m++) inflow += I[nb[m]];
          inflow /= Math.max(1, nb.length);
          // unpumped links lose light faster, so pumping by the pointer fades quickly once it moves on
          const loss = LOSS + (G < .05 ? XLOSS : 0);
          I[l] = clamp(I[l] + DT * ((g - loss) * I[l] + COUPLE * (inflow - I[l]) + SPONT * G), 0, 6);
        }

        // emission: lasing links shed photon packets that run outward from the nearest source
        const src = sources();
        if (src.length) for (let l = 0; l < edges.length; l++) {
          const b = I[l] / IREF;
          if (b < .2 || Math.random() > .012 * b) continue;
          const [i, j] = edges[l], mx = (px[i] + px[j]) / 2, my = (py[i] + py[j]) / 2;
          let best = src[0], bd = 1e9;
          for (const q of src) { const d = (q[0] - mx) ** 2 + (q[1] - my) ** 2; if (d < bd) { bd = d; best = q; } }
          launch(l, best[0], best[1], Math.min(1, .45 + .4 * b));
        }

        // propagate packets; at junctions choose an outward link, sometimes split
        const born = [];
        for (const p of packets) {
          p.d += SPEED; p.e *= .993;
          if (p.d < elen[p.l]) continue;
          const n = p.to, ox = px[n] - p.ox, oy = py[n] - p.oy, on = Math.hypot(ox, oy) || 1;
          const cand = [], w = [];
          for (const m of inc[n]) {
            if (m === p.l) continue;
            const k = edges[m][0] === n ? edges[m][1] : edges[m][0];
            const dx = px[k] - px[n], dy = py[k] - py[n], dn = Math.hypot(dx, dy) || 1;
            cand.push([m, k]); w.push(Math.max(.03, (dx * ox + dy * oy) / (dn * on) + .35) ** 2);
          }
          if (!cand.length) { p.e = 0; continue; }
          const pick = () => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let c = 0; c < w.length; c++) { r -= w[c]; if (r <= 0) return c; } return w.length - 1; };
          const c = pick();
          if (Math.random() < .3 && cand.length > 1 && packets.length + born.length < MAXP) {
            const c2 = pick();
            if (c2 !== c) born.push({ l: cand[c2][0], from: n, to: cand[c2][1], d: p.d - elen[p.l], e: p.e * .55, ox: p.ox, oy: p.oy });
            p.e *= .7;
          } else p.e *= .9;
          p.d -= elen[p.l]; p.l = cand[c][0]; p.from = n; p.to = cand[c][1];
        }
        packets = packets.concat(born).filter(p => p.e > .06);
      },
      down(x, y) {
        if (!drawMode) return;
        // a new stroke joins the current digit only if it starts soon after the last one AND near it
        // (so a two-stroke 4 or a crossed 7 stays one digit); anywhere else starts a fresh digit
        if (!drawing && ink.length) {
          const b = inkBox(), pad = Math.max(30, .35 * Math.max(b.w, b.h));
          const near = x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
          if (!near || performance.now() / 1000 - upAt > .6 || inkA < .95) { ink = []; probs = null; }
        }
        drawing = true; inkA = 1; ink.push([{ x, y }]);
      },
      up() {
        if (!drawMode || !drawing) return;
        drawing = false; upAt = performance.now() / 1000;
        if (ink.length) probs = readDigit(ink);
      },
      out(el) {
        if (!drawMode) return false;
        if (!probs) { el.innerHTML = '<span class="dg-hint">draw a digit, 0 to 9</span>'; return; }
        let best = 0; for (let k = 1; k < 10; k++) if (probs[k] > probs[best]) best = k;
        el.innerHTML = '<span class="dg-read">reads <b>' + best + '</b></span><span class="dg-bars">' +
          Array.from(probs, (q, k) => `<i style="--h:${Math.max(.04, q).toFixed(3)}"${k === best ? ' class="on"' : ''}><em>${k}</em></i>`).join('') + '</span>';
      },
      pointer(x0, y0, x1, y1, buttons) {
        if (drawMode && drawing && (buttons & 1)) {
          const st = ink[ink.length - 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 8));
          for (let k = 1; k <= n; k++) st.push({ x: x0 + (x1 - x0) * k / n, y: y0 + (y1 - y0) * k / n });
          for (let l = 0, fired = 0; l < edges.length && fired < 3; l++) {
            const [i, j] = edges[l], mx = (px[i] + px[j]) / 2, my = (py[i] + py[j]) / 2;
            if ((mx - x1) ** 2 + (my - y1) ** 2 < (s * .8) ** 2 && Math.random() < .4) { launch(l, x1, y1, 1); fired++; }
          }
          return;
        }
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 18));
        for (let k = 1; k <= n; k++) trail.push({ x: x0 + (x1 - x0) * k / n, y: y0 + (y1 - y0) * k / n, a: 1 });
        while (trail.length > 90) trail.shift();
        // a burst of light from links under the pointer, running away from it
        let fired = 0;
        for (let l = 0; l < edges.length && fired < 5; l++) {
          const [i, j] = edges[l], mx = (px[i] + px[j]) / 2, my = (py[i] + py[j]) / 2;
          if ((mx - x1) ** 2 + (my - y1) ** 2 < (s * 1.1) ** 2 && Math.random() < .5) { launch(l, x1, y1, 1); fired++; }
        }
      },
      draw() {
        // pump: DMD micromirror pattern
        const d = img.data;
        for (let k = 0; k < pump.length; k++) {
          d[k * 4] = CYAN[0]; d[k * 4 + 1] = CYAN[1]; d[k * 4 + 2] = CYAN[2];
          d[k * 4 + 3] = Math.min(1, pump[k] / 2.6) * 26;
        }
        offCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, gw * cell, gh * cell);
        ctx.beginPath();
        for (let i = 0; i <= gw; i++) { ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, H); }
        for (let j = 0; j <= gh; j++) { ctx.moveTo(0, j * cell); ctx.lineTo(W, j * cell); }
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();

        if (inkA > .01) {
          ctx.lineCap = ctx.lineJoin = 'round';
          for (const st of ink) { ctx.beginPath(); st.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.strokeStyle = rgba(CYAN, .16 * inkA); ctx.lineWidth = s * .3; ctx.stroke(); }
          // corner marks around what is being read as one digit
          const b = inkBox(), m = 14, c = Math.min(16, Math.max(b.w, b.h) * .2), X0 = b.x - m, Y0 = b.y - m, X1 = b.x + b.w + m, Y1 = b.y + b.h + m;
          ctx.beginPath();
          ctx.moveTo(X0, Y0 + c); ctx.lineTo(X0, Y0); ctx.lineTo(X0 + c, Y0);
          ctx.moveTo(X1 - c, Y0); ctx.lineTo(X1, Y0); ctx.lineTo(X1, Y0 + c);
          ctx.moveTo(X1, Y1 - c); ctx.lineTo(X1, Y1); ctx.lineTo(X1 - c, Y1);
          ctx.moveTo(X0 + c, Y1); ctx.lineTo(X0, Y1); ctx.lineTo(X0, Y1 - c);
          ctx.strokeStyle = rgba(PAPER, .55 * inkA); ctx.lineWidth = 1.2; ctx.lineCap = 'butt'; ctx.stroke();
        }
        // passive waveguides
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const [i, j] of edges) { ctx.moveTo(px[i], py[i]); ctx.lineTo(px[j], py[j]); }
        ctx.strokeStyle = rgba(PAPER, .12); ctx.lineWidth = 1.1; ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';

        // guided light: halo, body and hot core, bucketed by brightness (sqrt for a soft falloff)
        const B = 7, paths = Array.from({ length: B }, () => new Path2D());
        for (let l = 0; l < edges.length; l++) {
          const b = Math.sqrt(I[l] / IREF) * (.82 + .18 * Math.sin(omega[l] * t + phase[l]));
          const lv = Math.min(B - 1, Math.floor(b * B));
          if (lv < 1) continue;
          const [i, j] = edges[l];
          paths[lv].moveTo(px[i], py[i]); paths[lv].lineTo(px[j], py[j]);
        }
        for (let lv = 1; lv < B; lv++) {
          const f = lv / (B - 1);
          ctx.strokeStyle = rgba(AMBER, .035 * f); ctx.lineWidth = 16; ctx.stroke(paths[lv]);
          ctx.strokeStyle = rgba(AMBER, .09 * f); ctx.lineWidth = 6; ctx.stroke(paths[lv]);
          ctx.strokeStyle = rgba(WARM, .12 + .5 * f * f); ctx.lineWidth = 1.6; ctx.stroke(paths[lv]);
        }

        // scattering at bright junctions: light leaking out of plane
        for (let i = 0; i < px.length; i++) {
          const b = Math.sqrt(S[i] / (IREF * Math.max(1, inc[i].length)));
          if (b < .35) continue;
          const r = 10 + 22 * Math.min(1.4, b);
          const g = ctx.createRadialGradient(px[i], py[i], 0, px[i], py[i], r);
          g.addColorStop(0, rgba(CORE, Math.min(.55, .25 * b))); g.addColorStop(.2, rgba(AMBER, Math.min(.22, .1 * b))); g.addColorStop(1, rgba(AMBER, 0));
          ctx.fillStyle = g; ctx.fillRect(px[i] - r, py[i] - r, 2 * r, 2 * r);
        }

        // photon packets: comet streaks travelling outward
        const NL = 4, tails = Array.from({ length: NL }, () => new Path2D()), heads = Array.from({ length: NL }, () => new Path2D());
        for (const p of packets) {
          const a = p.from, b = p.to, L = elen[p.l], ux = (px[b] - px[a]) / L, uy = (py[b] - py[a]) / L;
          const hx = px[a] + ux * Math.min(p.d, L), hy = py[a] + uy * Math.min(p.d, L);
          const tl = Math.min(TAIL, p.d), lv = Math.min(NL - 1, Math.floor(p.e * NL));
          tails[lv].moveTo(hx - ux * tl, hy - uy * tl); tails[lv].lineTo(hx, hy);
          heads[lv].moveTo(hx + 2.2, hy); heads[lv].arc(hx, hy, 2.2, 0, 6.2832);
        }
        for (let lv = 0; lv < NL; lv++) {
          const f = (lv + 1) / NL;
          ctx.strokeStyle = rgba(AMBER, .16 * f); ctx.lineWidth = 7; ctx.stroke(tails[lv]);
          ctx.strokeStyle = rgba(WARM, .5 * f); ctx.lineWidth = 1.8; ctx.stroke(tails[lv]);
          ctx.fillStyle = rgba(CORE, .9 * f); ctx.fill(heads[lv]);
        }

        ctx.globalCompositeOperation = 'source-over';

        // junctions
        ctx.beginPath();
        for (let i = 0; i < px.length; i++) { ctx.moveTo(px[i] + 1.4, py[i]); ctx.arc(px[i], py[i], 1.4, 0, 6.2832); }
        ctx.fillStyle = rgba(PAPER, .26); ctx.fill();
      }
    };
  }

  /* ================================================================ KAN */
  function makeKan() {
    const GW = 34, GH = 20;
    let nodes, layers, edges, pulses, t, frame, ptr;
    const phi = (p, x) => (p.a * Math.tanh(p.b * (x - p.c)) + p.d * Math.exp(-(((x - p.e) / p.w) ** 2))) / (Math.abs(p.a) + Math.abs(p.d));
    const newParams = () => ({ a: (Math.random() < .5 ? -1 : 1) * rand(.6, 1.2), b: rand(1, 5), c: rand(-.5, .5), d: rand(-.8, .8), e: rand(-.6, .6), w: rand(.15, .4) });
    const bez = (e, u) => {
      const A = nodes[e.a], Bn = nodes[e.b], dx = (Bn.x - A.x) * .5, m = 1 - u;
      return [m * m * m * A.x + 3 * m * m * u * (A.x + dx) + 3 * m * u * u * (Bn.x - dx) + u * u * u * Bn.x,
              m * m * m * A.y + 3 * m * m * u * A.y + 3 * m * u * u * Bn.y + u * u * u * Bn.y];
    };
    return {
      name: 'kolmogorov-arnold', look: { bloom: .7, persist: .5 },
      caption: 'Every connection is a different nonlinear device curve. Move the pointer to reshape the curves near it and drive the nodes. Gold flashes are perturbative learning updates.',
      build() {
        t = 0; frame = 0; pulses = []; ptr = null;
        const nL = clamp(Math.round(W / 240), 4, 7), m = clamp(Math.round(H / 105), 4, 8);
        nodes = []; layers = [];
        for (let k = 0; k < nL; k++) {
          const L = [];
          const x = W * (.05 + .92 * k / (nL - 1));
          for (let j = 0; j < m; j++) {
            L.push(nodes.length);
            nodes.push({ x: x + rand(-14, 14), y: H * (.1 + .8 * (j + .5 + (k % 2 ? .25 : -.25)) / m), v: 0, inj: 0, w: rand(.15, .45), p: rand(0, 6.28) });
          }
          layers.push(L);
        }
        edges = [];
        for (let k = 0; k < nL - 1; k++) {
          const A = layers[k], Bl = layers[k + 1];
          A.forEach((ai, j) => {
            const set = new Set([Bl[clamp(j + (Math.random() < .5 ? 0 : -1), 0, m - 1)], Bl[clamp(j + 1, 0, m - 1)], Bl[(Math.random() * m) | 0]]);
            set.forEach(bi => {
              const p = newParams();
              edges.push({ a: ai, b: bi, p, q: { ...p }, flash: 0, u: rand(.4, .6) });
            });
          });
        }
        nodes.forEach(n => n.inEdges = []);
        edges.forEach(e => nodes[e.b].inEdges.push(e));
        for (let k = 0; k < 120; k++) this.step();
      },
      step() {
        t += 1 / 60; frame++;
        for (const n of nodes) {
          if (n.inEdges.length === 0) n.v = .9 * Math.sin(n.w * t * 6.28 + n.p);
          else {
            let s = 0; for (const e of n.inEdges) s += phi(e.p, nodes[e.a].v);
            n.v += (Math.tanh(1.4 * s / Math.sqrt(n.inEdges.length)) - n.v) * .08;
          }
          if (ptr) { const d = Math.hypot(n.x - ptr.x, n.y - ptr.y); if (d < 110) n.inj = ptr.s; }
          n.v = clamp(n.v + n.inj * .35, -1, 1); n.inj *= .9;
        }
        ptr = null;
        // perturbative learning: random device retuned, curve eases to its new shape
        if (frame % 7 === 0) {
          const e = edges[(Math.random() * edges.length) | 0];
          e.q = { a: e.p.a * rand(.8, 1.2), b: clamp(e.p.b + rand(-1, 1), .8, 6), c: clamp(e.p.c + rand(-.3, .3), -.7, .7),
                  d: clamp(e.p.d + rand(-.4, .4), -.9, .9), e: clamp(e.p.e + rand(-.3, .3), -.7, .7), w: clamp(e.p.w + rand(-.08, .08), .12, .45) };
          e.flash = 1;
        }
        for (const e of edges) {
          const rate = e.touch > .05 ? .16 : .05;
          for (const k in e.q) e.p[k] += (e.q[k] - e.p[k]) * rate;
          e.flash *= .965; e.touch = (e.touch || 0) * .955;
          if (pulses.length < 420 && Math.random() < .014 * Math.abs(nodes[e.a].v)) pulses.push({ e, u: 0, amp: phi(e.p, nodes[e.a].v) });
        }
        for (const p of pulses) p.u += .011;
        pulses = pulses.filter(p => p.u < 1);
      },
      pointer(x0, y0, x1, y1) {
        const dy = y1 - y0, dx = x1 - x0;
        if (Math.hypot(dx, dy) < 1) return;
        ptr = { x: x1, y: y1, s: (Math.abs(dy) > Math.abs(dx) ? dy : dx) > 0 ? 1 : -1 };
        // the pointer acts as a local control voltage: nearby device curves bend towards it
        const R = 150;
        for (const e of edges) {
          const [gx, gy] = bez(e, e.u), dist = Math.hypot(gx - x1, gy - y1);
          if (dist > R) continue;
          const w = (1 - dist / R) ** 1.5, q = e.q;
          q.d = clamp(q.d * (1 - w) + w * clamp((gy - y1) / (GH * 2.5), -1, 1), -1, 1);
          q.e = clamp(q.e * (1 - w) + w * clamp((x1 - gx) / (GW * 1.5), -.8, .8), -.8, .8);
          q.w = clamp(q.w * (1 - w) + w * (.12 + .25 * dist / R), .1, .45);
          q.c = clamp(q.c + w * dx / 90, -.8, .8);
          q.b = clamp(q.b * (1 + w * dy / 160), .8, 7);
          e.touch = Math.max(e.touch || 0, w);
        }
      },
      draw() {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (const e of edges) {
          const A = nodes[e.a], B = nodes[e.b], dx = (B.x - A.x) * .5;
          ctx.moveTo(A.x, A.y); ctx.bezierCurveTo(A.x + dx, A.y, B.x - dx, B.y, B.x, B.y);
        }
        ctx.strokeStyle = rgba(PAPER, .11); ctx.lineWidth = 1; ctx.stroke();

        // device curves
        const calm = new Path2D(), dots = new Path2D();
        for (const e of edges) {
          const [gx, gy] = bez(e, e.u);
          const hot = e.flash > .06 || e.touch > .06, path = hot ? new Path2D() : calm;
          for (let k = 0; k <= 16; k++) {
            const x = -1 + 2 * k / 16, X = gx + x * GW / 2, Y = gy - phi(e.p, x) * GH / 2;
            k ? path.lineTo(X, Y) : path.moveTo(X, Y);
          }
          if (hot) {
            if (e.touch > e.flash) { ctx.strokeStyle = rgba(CYAN, .4 + .6 * e.touch); ctx.lineWidth = 1.4 + e.touch; }
            else { ctx.strokeStyle = rgba(AMBER, .25 + .75 * e.flash); ctx.lineWidth = 1.6; }
            ctx.stroke(path);
          }
          const xv = nodes[e.a].v, X = gx + xv * GW / 2, Y = gy - phi(e.p, xv) * GH / 2;
          dots.moveTo(X + 2, Y); dots.arc(X, Y, 2, 0, 6.2832);
        }
        ctx.strokeStyle = rgba(PAPER, .42); ctx.lineWidth = 1.3; ctx.stroke(calm);
        ctx.fillStyle = rgba(CYAN, .95); ctx.fill(dots);

        // signal pulses travelling along the devices
        const lv = [new Path2D(), new Path2D(), new Path2D()];
        for (const p of pulses) {
          const [x, y] = bez(p.e, p.u), b = Math.min(2, Math.floor(Math.abs(p.amp) * 3));
          lv[b].moveTo(x + 1.7, y); lv[b].arc(x, y, 1.7, 0, 6.2832);
        }
        lv.forEach((P, b) => { ctx.fillStyle = rgba(CYAN, .25 + .3 * b); ctx.fill(P); });

        // neurons
        for (const n of nodes) {
          ctx.beginPath(); ctx.arc(n.x, n.y, 7, 0, 6.2832);
          ctx.fillStyle = INK; ctx.fill();
          ctx.fillStyle = rgba(CYAN, Math.abs(n.v) * .85); ctx.fill();
          ctx.strokeStyle = rgba(PAPER, .4); ctx.lineWidth = 1; ctx.stroke();
        }
      }
    };
  }

  /* ======================================================= KAN TASK */
  // A small Kolmogorov-Arnold network [2, 5, 1] learning a 2D classification live.
  // Each edge is a learnable function: w * silu(x) + sum_k c_k exp(-((x - g_k) / h)^2).
  // Hidden sums pass through tanh so the second layer's edge functions see [-1, 1].
  // Trained in the browser with Adam on the binary cross-entropy. Clicking adds a yellow or
  // blue point (chosen under the caption), and the network relearns.
  function makeKanTask() {
    const NI = 2, NH = 5, K = 6, HW = .48, LR = .03, STEPS = 3, MAXPTS = 140;
    const G = Array.from({ length: K }, (_, k) => -1.1 + 2.2 * k / (K - 1));
    const silu = x => x / (1 + Math.exp(-x));
    const dsilu = x => { const s = 1 / (1 + Math.exp(-x)); return s + x * s * (1 - s); };
    const nrm = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random());
    // parameter layout: L1 edge (i, j): [w, c0..c7]; L2 edge j: [w, c0..c7]; then output bias
    const E1 = NI * NH, E2 = NH, NP = (E1 + E2) * (K + 1) + 1;
    let th, m1, m2, it, pts, acc, cellPx, cw, chh, hm, hmCtx, hmImg, lut2, R, born, mode = 'gold', swarm = false;
    function initNet() {
      th = new Float32Array(NP).map(() => nrm() * .15);
      for (let e = 0; e < E1 + E2; e++) th[e * (K + 1)] = nrm() * .5;
      m1 = new Float32Array(NP); m2 = new Float32Array(NP); it = 0;
    }

    const e1 = (i, j) => (i * NH + j) * (K + 1), e2 = j => (E1 + j) * (K + 1);
    function phi(o, x) {
      let v = th[o] * silu(x);
      for (let k = 0; k < K; k++) { const d = (x - G[k]) / HW; v += th[o + 1 + k] * Math.exp(-d * d); }
      return v;
    }
    function forward(x0, x1, keep) {
      const z = new Float32Array(NH), a = new Float32Array(NH);
      let y = th[NP - 1];
      for (let j = 0; j < NH; j++) { z[j] = phi(e1(0, j), x0) + phi(e1(1, j), x1); a[j] = Math.tanh(z[j]); y += phi(e2(j), a[j]); }
      const p = 1 / (1 + Math.exp(-y));
      return keep ? { a, p } : p;
    }
    function train() {
      const g = new Float32Array(NP), n = pts.length;
      for (const q of pts) {
        const { a, p } = forward(q.x0, q.x1, true), dy = (p - q.t) / n;
        g[NP - 1] += dy;
        for (let j = 0; j < NH; j++) {
          const o = e2(j), aj = a[j];
          g[o] += dy * silu(aj);
          let da = th[o] * dsilu(aj);
          for (let k = 0; k < K; k++) {
            const d = (aj - G[k]) / HW, b = Math.exp(-d * d);
            g[o + 1 + k] += dy * b; da += th[o + 1 + k] * b * (-2 * d / HW);
          }
          const dz = dy * da * (1 - aj * aj), xs = [q.x0, q.x1];
          for (let i = 0; i < NI; i++) {
            const o1 = e1(i, j), x = xs[i];
            g[o1] += dz * silu(x);
            for (let k = 0; k < K; k++) { const d = (x - G[k]) / HW; g[o1 + 1 + k] += dz * Math.exp(-d * d); }
          }
        }
      }
      it++;
      const b1 = .9, b2 = .999, c1 = 1 - b1 ** it, c2 = 1 - b2 ** it;
      for (let p = 0; p < NP; p++) {
        const gp = g[p] + 1.5e-3 * th[p];
        m1[p] = b1 * m1[p] + (1 - b1) * gp; m2[p] = b2 * m2[p] + (1 - b2) * gp * gp;
        th[p] -= LR * (m1[p] / c1) / (Math.sqrt(m2[p] / c2) + 1e-8);
      }
    }
    // starting data, in network coordinates (x0, x1 in [-1, 1] across the banner)
    function seed() {
      const out = [], kind = (Math.random() * 3) | 0, cx = -.3, cy = -.32;
      for (let n = 0; n < 64; n++) {
        let x, y, t;
        if (kind === 0) {           // two moons
          t = n % 2; const a = Math.PI * Math.random();
          x = t ? 1 - Math.cos(a) : Math.cos(a); y = t ? .45 - Math.sin(a) : Math.sin(a);
          x = cx + (x - .5) * .5 + nrm() * .03; y = cy - (y - .25) * .48 + nrm() * .035;
        } else if (kind === 1) {    // disc inside a ring
          t = n % 2; const a = 6.283 * Math.random(), r = t ? Math.random() * .2 : .38 + Math.random() * .12;
          x = cx + r * Math.cos(a) * .62; y = cy + r * Math.sin(a);
        } else {                    // xor quadrants
          const sx = Math.random() < .5 ? -1 : 1, sy = Math.random() < .5 ? -1 : 1;
          t = sx * sy > 0 ? 1 : 0; x = cx + sx * (.05 + Math.random() * .28); y = cy + sy * (.06 + Math.random() * .34);
        }
        out.push({ x0: x, x1: y, t, age: 99 });
      }
      return out;
    }
    const toPx = (x0, x1) => [(x0 + 1) * W / 2, (x1 + 1) * H / 2];

    return {
      name: 'kan classifier', look: { bloom: .55, persist: 0 },
      caption: 'A Kolmogorov-Arnold network learning live in your browser. Each connection is a learnable nonlinear function; the small curves show them as they train. Click anywhere to add points, and watch it relearn. Swarm sets the points drifting.',
      build() {
        initNet();
        if (!pts) pts = seed();
        born = 0; acc = 0;
        cellPx = 8; cw = Math.ceil(W / cellPx); chh = Math.ceil(H / cellPx);
        hm = document.createElement('canvas'); hm.width = cw; hm.height = chh;
        hmCtx = hm.getContext('2d'); hmImg = hmCtx.createImageData(cw, chh);
        lut2 = Array.from({ length: NH }, () => new Float32Array(257));
        const wide = W > 700;
        R = wide ? (H < 640 ? { x: W * .66, y: 52, w: W * .28, h: H * .32 } : { x: W * .66, y: Math.max(64, H * .14), w: W * .28, h: H * .4 }) : { x: W * .1, y: 56, w: W * .8, h: H * .3 };
        for (let k = 0; k < 150; k++) train();
      },
      down(x, y) {
        const x0 = x / W * 2 - 1, x1 = y / H * 2 - 1;
        const t = mode === 'gold' ? 1 : 0;
        pts.push({ x0, x1, t, age: 0 });
        if (pts.length > MAXPTS) { const i = pts.findIndex(q => q.age > 60); pts.splice(i < 0 ? 0 : i, 1); }
      },
      pointer() {},
      step() {
        if (swarm) {
          // slow drift: each point's velocity is a smoothed random walk; points turn back at the edges
          const asp = W / H;
          for (const q of pts) {
            q.vx = (q.vx || 0) * .985 + nrm() * .00009; q.vy = (q.vy || 0) * .985 + nrm() * .00009 * asp;
            const sp = Math.hypot(q.vx, q.vy), max = .0028;
            if (sp > max) { q.vx *= max / sp; q.vy *= max / sp; }
            q.x0 += q.vx; q.x1 += q.vy;
            if (q.x0 < -.96 || q.x0 > .96) { q.vx = -q.vx; q.x0 = clamp(q.x0, -.96, .96); }
            if (q.x1 < -.88 || q.x1 > .9) { q.vy = -q.vy; q.x1 = clamp(q.x1, -.88, .9); }
          }
        }
        for (let s = 0; s < STEPS; s++) train();
        for (const q of pts) q.age++;
        born++;
        if (born % 10 === 0) { let c = 0; for (const q of pts) c += (forward(q.x0, q.x1) > .5) === (q.t === 1); acc = c / pts.length; }
      },
      out(el) {
        if (!pts) return;
        // fixed-width slots for the changing numbers, so nothing around them shifts as they count up
        el.innerHTML = `accuracy <span class="num w4">${Math.round(acc * 100)}%</span>points <span class="num w3">${pts.length}</span>updates <span class="num">${it}</span>`;
      },
      controls(el) {
        const modes = [['gold', 'yellow'], ['blue', 'blue']];
        el.innerHTML = '<span class="ctl-label">click adds</span>' +
          modes.map(([k, l]) => `<button type="button" data-mode="${k}" class="ctl-${k}" aria-pressed="${k === mode}">${l}</button>`).join('') +
          '<span class="ctl-gap"></span><button type="button" data-act="retrain">retrain</button><button type="button" data-act="new">new points</button>' +
          `<span class="ctl-gap"></span><button type="button" data-act="swarm" aria-pressed="${swarm}">swarm</button>`;
        el.onclick = e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.mode) { mode = b.dataset.mode; el.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
          if (b.dataset.act === 'retrain') { initNet(); acc = 0; }
          if (b.dataset.act === 'new') { pts = seed(); initNet(); acc = 0; }
          if (b.dataset.act === 'swarm') { swarm = !swarm; b.setAttribute('aria-pressed', swarm); }
        };
      },
      draw() {
        // decision field: first-layer edges depend on one input each, so tabulate them per column and row
        const colA = Array.from({ length: NH }, () => new Float32Array(cw)), rowB = Array.from({ length: NH }, () => new Float32Array(chh));
        for (let j = 0; j < NH; j++) {
          for (let u = 0; u < cw; u++) colA[j][u] = phi(e1(0, j), ((u + .5) * cellPx) / W * 2 - 1);
          for (let v = 0; v < chh; v++) rowB[j][v] = phi(e1(1, j), ((v + .5) * cellPx) / H * 2 - 1);
          for (let s = 0; s <= 256; s++) lut2[j][s] = phi(e2(j), s / 128 - 1);
        }
        const d = hmImg.data, bias = th[NP - 1];
        for (let v = 0; v < chh; v++) for (let u = 0; u < cw; u++) {
          let y = bias;
          for (let j = 0; j < NH; j++) y += lut2[j][Math.round((Math.tanh(colA[j][u] + rowB[j][v]) + 1) * 128)];
          const p = 1 / (1 + Math.exp(-y)), dd = p - .5, c = dd > 0 ? AMBER : CYAN, k = (v * cw + u) * 4;
          const edge = Math.max(0, 1 - Math.abs(dd) / .09) ** 2;
          d[k] = c[0] + (255 - c[0]) * edge * .6; d[k + 1] = c[1] + (255 - c[1]) * edge * .6; d[k + 2] = c[2] + (255 - c[2]) * edge * .6;
          d[k + 3] = 255 * (Math.min(1, Math.abs(dd) * 2.5) * .26 + edge * .5);
        }
        hmCtx.putImageData(hmImg, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(hm, 0, 0, cw * cellPx, chh * cellPx);

        // data
        for (const q of pts) {
          const [x, y] = toPx(q.x0, q.x1), c = q.t ? AMBER : CYAN, wrong = (forward(q.x0, q.x1) > .5) !== (q.t === 1);
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.283);
          ctx.fillStyle = rgba(c, 1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
          if (q.age < 50 || wrong) {
            const r = 6 + (q.age < 50 ? q.age * .5 : 3 + 2 * Math.sin(q.age * .15));
            ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.strokeStyle = rgba(PAPER, q.age < 50 ? (1 - q.age / 50) * .8 : .45); ctx.lineWidth = 1; ctx.stroke();
          }
        }

        // the network: inputs, a grid of first-layer edge functions, hidden nodes, second-layer functions, output
        const gw2 = Math.min(46, R.w * .17), gh2 = Math.min(22, R.h / NH * .62);
        const xin = R.x, xg = [R.x + R.w * .2, R.x + R.w * .38], xh = R.x + R.w * .58, xg2 = R.x + R.w * .78, xo = R.x + R.w;
        const yh = j => R.y + R.h * (j + .5) / NH, yin = i => R.y + R.h * (.3 + .4 * i), yo = R.y + R.h / 2;
        ctx.beginPath();
        for (let j = 0; j < NH; j++) {
          for (let i = 0; i < NI; i++) { ctx.moveTo(xin, yin(i)); ctx.lineTo(xg[i] - gw2 / 2, yh(j)); ctx.moveTo(xg[i] + gw2 / 2, yh(j)); ctx.lineTo(xh, yh(j)); }
          ctx.moveTo(xh, yh(j)); ctx.lineTo(xg2 - gw2 / 2, yh(j)); ctx.moveTo(xg2 + gw2 / 2, yh(j)); ctx.lineTo(xo, yo);
        }
        ctx.strokeStyle = rgba(PAPER, .1); ctx.lineWidth = 1; ctx.stroke();
        const glyph = (o, cx, cy, col) => {
          let mx = 1e-3; const ys = [];
          for (let s = 0; s <= 16; s++) { const v = phi(o, s / 8 - 1); ys.push(v); mx = Math.max(mx, Math.abs(v)); }
          ctx.fillStyle = 'rgba(7,7,7,.75)'; ctx.fillRect(cx - gw2 / 2, cy - gh2 / 2, gw2, gh2);
          ctx.beginPath();
          ys.forEach((v, s) => { const px2 = cx - gw2 / 2 + gw2 * s / 16, py2 = cy - v / mx * gh2 * .42; s ? ctx.lineTo(px2, py2) : ctx.moveTo(px2, py2); });
          ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.stroke();
        };
        for (let j = 0; j < NH; j++) {
          for (let i = 0; i < NI; i++) glyph(e1(i, j), xg[i], yh(j), rgba(CYAN, .9));
          glyph(e2(j), xg2, yh(j), rgba(AMBER, .9));
        }
        const node = (x, y, f) => { ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.283); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = rgba(PAPER, .6); ctx.lineWidth = 1; ctx.stroke(); if (f) { ctx.fillStyle = rgba(PAPER, .8); ctx.fill(); } };
        for (let i = 0; i < NI; i++) node(xin, yin(i));
        for (let j = 0; j < NH; j++) node(xh, yh(j));
        node(xo, yo, true);
      }
    };
  }

  /* =================================================== DIGIT READER */
  // A two-layer perceptron (64 inputs, 96 hidden, 10 outputs) trained offline on the UCI/scikit-learn
  // 8x8 handwritten digits, stroke-style renderings of font digits, and synthetic wobbly mouse-drawn
  // digits, all with augmentation. The drawn strokes are
  // cropped, fitted into a 32 x 32 box and pooled to 8 x 8, the same preprocessing as the dataset.
  function readDigit(strokes) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const side = Math.max(x1 - x0, y1 - y0, 20), sc = 30 / side, ox = 16 - (x0 + x1) / 2 * sc, oy = 16 - (y0 + y1) / 2 * sc;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 3.6;
    for (const s of strokes) {
      g.beginPath(); s.forEach((p, k) => k ? g.lineTo(p.x * sc + ox, p.y * sc + oy) : g.moveTo(p.x * sc + ox, p.y * sc + oy));
      if (s.length === 1) { g.arc(s[0].x * sc + ox, s[0].y * sc + oy, 1.8, 0, 6.283); g.fill(); } else g.stroke();
    }
    const im = g.getImageData(0, 0, 32, 32).data, v = new Float32Array(64);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) v[(y >> 2) * 8 + (x >> 2)] += im[(y * 32 + x) * 4 + 3] / 255 / 16;
    const [W1, b1, W2, b2] = DIGIT_W, h = new Float32Array(b1.length), z = new Float32Array(10);
    for (let j = 0; j < h.length; j++) { let s = b1[j]; for (let i = 0; i < 64; i++) s += W1[j][i] * v[i]; h[j] = Math.max(0, s); }
    let mx = -1e9;
    for (let k = 0; k < 10; k++) { let s = b2[k]; for (let j = 0; j < h.length; j++) s += W2[k][j] * h[j]; z[k] = s; mx = Math.max(mx, s); }
    let sum = 0; for (let k = 0; k < 10; k++) { z[k] = Math.exp(z[k] - mx); sum += z[k]; }
    for (let k = 0; k < 10; k++) z[k] /= sum;
    return z;
  }

  // digit classifier weights: [W1 (96x64), b1, W2 (10x96), b2]
  const DIGIT_W = [[[0.162,0.109,0.039,0.147,0.157,-0.165,-0.082,0.433,0.159,0.163,0.2,0.146,-0.185,-0.095,-0.046,0.09,0.104,0.078,-0.281,0.203,0.195,-0.142,-0.327,0.041,-0.455,-0.05,-0.242,0.231,0.663,0.287,0.102,0.261,-0.846,-0.734,-0.77,0.15,0.309,0.773,0.733,0.64,-0.342,-0.436,-0.477,-1.293,-0.305,0.452,0.356,-0.168,0.163,0.477,0.629,-0.214,-0.354,0.124,0.18,0.012,0.041,-0.29,-0.164,-0.415,-0.053,0.25,-0.136,-0.244],[-0.263,0.091,0.444,0.112,0.215,0.113,0.219,-0.266,0.028,0.585,0.502,0.468,0.132,-0.048,-0.046,0.023,-0.153,-0.257,-0.112,0.04,0.042,0.362,-0.083,-0.131,-0.329,-0.002,0.222,0.146,-0.027,0.219,0.081,0.019,-0.129,-0.07,0.603,0.019,-0.262,0.119,0.254,0.446,-0.403,-0.268,0.053,0.012,0.054,0.082,-0.096,-0.242,-0.442,-0.456,0.042,-0.154,-0.349,-0.149,-0.146,-0.275,0.058,0.098,0.258,0.18,-0.004,-0.173,-0.205,-0.459],[0.077,0.491,0.477,0.345,1.002,0.542,0.168,0.138,0.301,0.146,-0.078,-0.629,0.301,0.964,0.462,0.253,-0.237,-0.696,-0.779,-1.218,-0.719,0.217,0.873,0.613,-0.544,-0.651,-0.182,-0.286,-0.228,-0.047,0.761,0.568,-0.074,-0.374,-0.422,0.032,0.023,0.218,0.402,0.405,0.128,-0.238,-0.018,0.105,-0.219,-0.028,-0.175,-0.124,0.059,0.076,0.129,0.437,-0.158,-0.164,-0.374,-0.234,0.096,0.065,0.022,0.353,-0.13,-0.086,-0.453,-0.683],[-0.241,-0.359,-0.31,-0.112,-0.076,-0.119,-0.25,-0.452,-0.064,0.069,-0.265,-0.016,0.453,0.282,-0.076,-0.34,0.304,0.262,-0.638,-0.061,0.271,0.315,0.218,-0.187,-0.217,-0.091,-0.297,0.391,0.527,0.039,-0.328,0.04,-0.114,-0.133,-0.26,0.325,0.208,0.518,-0.027,-0.061,0.394,-0.135,0.014,-0.415,0.108,-0.004,-0.175,0.091,0.129,-0.135,0.208,-0.087,-0.259,0.179,-0.206,-0.056,-0.31,0.05,0.382,0.237,-0.184,-0.327,-0.294,-0.105],[0.313,0.047,-0.216,0.162,0.238,-0.082,0.024,0.16,0.006,-0.01,-0.245,0.009,0.118,-0.017,0.074,-0.248,0.311,-0.086,-0.35,0.094,0.28,-0.305,0.063,0.17,0.626,0.101,-0.221,-0.472,-0.316,-0.097,-0.074,0.247,0.019,0.197,0.096,0.011,-0.104,0.267,0.209,0.294,0.354,0.235,-0.136,0.11,0.321,0.538,0.25,-0.033,0.116,0.189,-0.0,0.15,0.317,0.058,0.268,0.121,0.199,0.256,0.116,0.189,0.223,0.292,0.346,0.464],[-0.287,0.135,-0.248,-0.162,0.011,0.142,0.219,0.054,-0.086,0.168,-0.625,-0.146,0.356,0.008,-0.106,-0.235,0.438,0.325,-0.158,0.276,0.339,-0.086,-0.037,-0.312,0.268,0.496,0.047,-0.329,0.326,0.314,0.203,-0.75,0.367,0.286,0.773,0.213,0.424,0.846,0.38,-0.251,-0.092,0.202,0.264,0.636,0.339,0.124,-0.112,-0.237,-0.451,-0.557,-0.569,-0.098,-0.788,-0.951,-0.579,-0.59,-0.201,-0.132,0.26,0.327,0.26,-0.514,-0.908,-1.115],[-0.484,0.538,0.536,0.085,0.17,0.409,0.285,-0.15,-0.82,-0.091,0.218,0.084,-0.157,0.315,0.016,0.232,-0.954,-0.745,-0.08,0.12,-0.961,0.204,0.101,0.221,-0.418,-0.735,0.282,-0.103,-0.925,0.025,0.298,0.048,0.25,0.149,0.379,-0.478,-0.039,0.523,0.277,-0.032,0.508,0.121,-0.287,-1.141,0.523,0.9,0.178,0.032,0.293,0.019,-0.734,-0.913,0.73,0.814,-0.001,-0.032,-0.315,-0.364,-0.639,-0.467,0.337,0.615,0.41,-0.233],[0.221,0.256,-0.06,-0.05,-0.049,-0.025,-0.058,0.282,0.246,0.037,0.294,0.07,0.146,-0.215,0.064,-0.013,0.148,0.287,0.141,0.306,0.433,-0.044,-0.26,-0.488,0.103,-0.031,-0.016,0.17,0.21,0.29,0.102,-0.212,-0.695,-0.565,-0.692,-0.3,0.294,-0.052,-0.154,-0.397,-1.043,-0.605,-1.088,-0.956,-0.154,-0.066,-0.127,-0.202,0.139,0.579,0.567,0.377,0.711,0.587,0.5,0.213,0.219,0.263,0.09,-0.33,-0.103,0.414,-0.003,0.117],[0.153,0.297,-0.087,-0.371,0.212,0.731,0.322,0.021,-0.782,-0.066,-0.724,-0.576,0.828,0.62,0.106,-0.143,-0.285,0.117,-0.202,-0.402,0.95,0.305,-0.071,-0.118,-0.089,0.184,0.014,-0.542,0.206,0.04,-0.171,0.15,0.169,0.155,-0.084,-0.258,-0.023,0.242,0.414,0.407,0.265,0.176,0.233,-0.02,0.089,0.27,-0.109,-0.223,0.127,0.207,0.341,0.049,-0.155,0.087,-0.036,-0.397,-0.072,0.007,0.026,-0.087,-0.111,-0.083,0.357,0.052],[0.094,0.054,0.077,-0.192,-0.084,-0.089,-0.011,-0.042,-0.347,-0.162,-0.166,-0.93,-0.238,0.241,0.248,-0.062,-0.632,-0.418,-0.581,-0.397,0.149,0.23,0.681,0.317,-0.685,-0.764,-0.429,0.288,0.229,-0.493,-0.181,0.106,-0.932,0.182,0.68,0.132,0.056,-0.62,-0.775,-0.561,-0.613,0.42,0.459,0.371,-0.071,-0.221,-0.259,0.135,-0.056,0.126,0.691,0.402,0.352,0.456,0.073,0.039,0.486,0.35,0.458,0.159,0.536,0.627,0.428,0.099],[-0.095,-0.169,-0.282,-0.256,-0.21,0.335,-0.356,-0.346,0.264,0.218,0.125,-0.513,-0.275,0.47,0.259,0.203,0.334,0.353,0.136,-0.377,-1.231,-0.654,-0.42,-0.007,0.429,0.396,0.448,0.634,-0.028,-0.329,-0.103,-0.342,-0.047,0.019,0.631,0.865,0.306,0.125,-0.288,-0.665,-0.736,-0.702,-0.036,0.597,0.5,-0.082,-0.306,-0.669,0.169,0.123,-0.215,-0.272,-0.299,-0.144,0.041,-0.309,0.289,0.5,0.491,0.089,0.377,0.462,0.273,-0.007],[-0.071,0.201,-0.132,0.226,0.393,-0.054,-0.747,-0.839,0.363,0.373,0.175,0.245,0.479,0.342,-0.582,-0.925,-0.02,-0.319,-0.64,-0.709,0.189,0.514,0.148,-0.192,-0.808,-0.307,-0.286,-0.173,-0.019,0.385,-0.252,-0.461,-0.707,-0.095,-0.024,0.015,0.581,0.293,-0.158,-0.06,0.127,0.151,-0.247,-0.242,-0.005,0.238,0.358,0.418,0.481,0.307,0.29,-0.013,0.14,0.384,0.022,0.199,0.408,0.366,0.246,-0.229,-0.35,-0.337,0.025,-0.03],[0.189,0.116,-0.128,0.307,0.046,-0.002,-0.228,-0.196,0.233,0.28,0.391,0.468,0.307,-0.19,-0.459,-0.239,0.312,0.223,0.105,0.53,0.674,0.262,-0.497,-0.496,0.178,0.067,-0.223,-0.22,-0.143,-0.114,-0.476,-0.678,-0.348,-0.131,-0.071,-0.19,-0.162,-0.39,-0.628,-0.862,-0.194,-0.262,-0.321,-0.001,-0.134,-0.334,-0.26,0.17,0.08,-0.263,-0.173,0.235,0.328,0.741,0.583,0.402,0.01,-0.304,-0.164,-0.168,0.003,-0.008,-0.057,0.606],[-0.241,0.086,0.102,0.233,-0.43,-0.33,0.159,0.065,-0.135,-0.145,0.302,-0.102,-0.686,-0.185,-0.086,0.13,0.251,0.238,0.702,0.047,-0.273,-0.112,-0.096,-0.296,0.145,-0.242,0.433,0.329,0.279,0.123,0.026,-0.385,-0.011,-0.284,0.32,-0.087,-0.46,-0.472,-0.302,-0.358,0.268,0.054,0.622,0.576,-0.626,-0.212,-0.162,0.143,0.417,0.211,0.541,0.72,0.21,-0.183,-0.045,0.135,0.154,-0.116,0.172,0.741,0.404,0.365,-0.212,0.326],[0.003,0.191,0.078,0.128,-0.056,0.006,-0.003,0.083,-0.047,0.094,0.197,-0.023,-0.032,-0.294,0.083,0.136,-0.486,0.098,-0.014,0.314,0.07,-0.243,-0.173,0.011,-0.787,-0.565,-0.342,0.332,0.635,0.434,-0.109,-0.381,-0.681,-0.583,-0.594,-0.299,0.727,0.836,0.22,0.274,0.248,0.167,-0.248,-1.124,-0.299,0.752,0.601,0.426,0.569,0.246,0.711,0.083,-0.427,0.561,0.518,0.287,0.372,-0.071,-0.42,-0.55,-0.3,0.298,0.093,-0.056],[-1.274,-0.303,-0.003,0.161,-0.145,-0.356,0.075,0.057,-0.882,-0.208,-0.431,-0.284,-0.392,-0.378,-0.4,-0.253,-0.362,-0.116,0.368,0.251,0.203,0.184,0.186,0.205,-0.752,-0.356,0.633,0.6,0.2,0.125,0.271,-0.031,-0.6,-0.29,0.602,0.065,-0.099,0.442,0.272,0.057,-0.669,-0.267,0.49,0.491,0.298,0.29,0.441,0.228,-0.766,-0.374,-0.23,0.044,-0.213,0.175,-0.216,0.181,-0.978,-0.331,-0.154,0.364,0.018,-0.069,-0.113,-0.003],[-0.044,0.531,0.248,-0.143,0.078,0.146,0.09,-0.029,0.284,0.629,0.408,0.171,0.341,0.107,0.034,0.025,0.052,-0.026,-0.077,-0.047,0.17,-0.067,0.006,0.044,-0.313,-0.103,-0.192,0.306,0.448,0.231,-0.177,-0.585,-0.042,0.23,-0.244,0.166,0.43,-0.255,-0.352,-0.429,-0.201,-0.024,-0.157,0.152,0.098,-0.417,-0.374,0.196,0.206,-0.064,-0.104,0.046,-0.057,0.231,0.358,0.069,0.314,-0.268,0.16,-0.006,0.087,0.077,0.073,-0.114],[0.332,0.647,0.867,0.202,0.325,0.012,-0.022,-0.004,-0.079,0.037,0.299,0.167,0.197,0.279,0.33,0.255,-0.485,-0.278,0.265,0.296,0.375,-0.013,-0.257,-0.141,-1.056,-0.689,0.054,0.605,0.473,-0.075,-0.26,0.14,-0.627,-0.918,-1.268,-0.53,0.037,0.117,-0.063,0.252,0.526,0.319,-0.223,-1.216,-0.857,-0.379,0.194,-0.005,0.773,1.072,1.064,0.728,-0.356,-0.293,0.005,0.126,-0.425,-0.658,-0.734,-0.409,-0.454,-0.348,-0.377,-0.347],[0.472,0.408,0.324,-0.161,-0.177,-0.266,-0.09,-0.036,0.243,0.395,0.166,0.064,-0.228,-0.106,-0.348,-0.123,0.098,0.006,-0.225,-0.053,0.437,0.374,-0.108,-0.149,0.086,-0.19,-0.061,0.282,0.078,-0.205,-0.102,-0.17,0.07,-0.088,-0.217,0.213,0.478,0.028,-0.373,-0.49,0.372,0.237,-0.09,0.02,0.263,-0.159,0.091,0.19,0.537,0.276,-0.106,-0.003,0.4,0.247,0.077,-0.064,-0.034,-0.003,-0.131,-0.105,0.376,0.126,0.045,0.361],[0.259,0.083,-0.195,-0.265,0.4,0.161,0.077,-0.077,-0.123,0.392,-0.005,-0.361,-0.089,-0.123,-0.32,0.186,0.212,-0.082,-0.808,-0.465,0.088,0.172,0.048,0.269,-0.57,-0.468,-0.526,0.372,0.693,-0.232,-0.423,-0.091,-0.784,-0.195,-0.195,-0.105,0.55,0.469,0.16,0.115,0.023,-0.207,0.037,-0.233,0.196,0.711,0.389,0.129,0.101,-0.024,0.165,-0.341,-0.286,0.124,-0.223,-0.058,-0.031,-0.147,0.217,-0.163,-0.354,0.04,0.089,0.113],[0.242,0.372,0.073,-0.061,0.177,0.189,0.409,0.206,-0.031,0.193,0.017,0.022,0.382,0.319,0.239,0.437,-0.069,-0.152,-0.171,0.02,0.385,0.26,0.124,0.346,0.13,0.066,0.196,-0.274,0.105,0.438,0.086,0.356,0.412,0.264,0.327,0.26,0.482,0.22,0.193,-0.224,0.282,-0.022,-0.04,0.38,-0.073,-0.759,-0.998,-1.507,-0.151,-0.319,-0.575,-0.448,-0.648,-0.417,-0.56,-1.172,-0.339,-0.19,-0.307,0.149,0.215,0.279,0.816,0.457],[0.398,0.029,-0.256,-0.25,-0.068,-0.223,0.006,-0.073,0.101,0.036,0.15,0.05,-0.145,0.155,0.236,-0.001,0.166,0.153,0.002,0.045,0.456,0.422,0.436,0.42,0.055,-0.026,-0.339,-0.083,0.11,0.171,-0.184,-0.207,0.014,-0.337,-0.268,0.284,0.676,-0.167,-0.221,-0.457,0.2,-0.026,-0.05,-0.039,0.106,0.041,0.214,0.086,0.51,0.043,-0.243,0.093,0.141,0.396,0.082,0.017,0.071,-0.008,0.02,-0.047,0.306,0.414,0.084,0.27],[-0.113,0.24,-0.112,0.085,-0.003,0.057,-0.25,-0.27,0.297,0.537,0.57,0.309,0.473,0.076,0.2,-0.061,0.405,0.197,-0.24,-0.244,0.117,0.364,0.028,0.052,-0.125,0.031,-0.15,0.36,0.098,0.117,0.169,0.17,-0.069,0.001,0.235,0.428,0.044,0.225,0.29,0.428,-0.466,-0.121,-0.253,-0.223,0.084,0.109,0.008,-0.084,-0.273,-0.228,-0.183,-0.298,-0.247,0.017,0.066,-0.005,0.114,0.504,0.632,0.31,0.135,0.259,0.04,-0.028],[0.022,-0.405,-0.084,0.123,-0.36,-1.438,-1.134,-0.106,0.108,0.161,0.194,0.106,0.309,-0.246,-1.153,-0.277,0.526,0.331,0.011,-0.247,0.058,0.029,-0.388,0.161,0.067,0.084,-0.571,-0.36,0.214,0.075,0.024,0.556,-0.554,-0.544,-0.088,0.277,0.179,0.283,0.386,-0.11,-0.823,-0.456,0.695,0.484,-0.134,0.499,0.529,-0.572,-1.036,-0.657,0.615,0.175,-0.247,-0.175,-0.173,-0.646,-0.785,-0.354,0.148,0.03,0.052,0.094,-0.052,-0.266],[-0.836,-0.553,-0.301,-0.381,0.034,0.267,0.192,0.095,-0.272,-0.387,0.171,-0.35,-0.705,0.383,0.722,0.151,0.206,0.103,0.261,-0.438,-0.973,0.214,0.985,0.388,0.382,-0.24,0.039,-0.423,-0.538,0.438,0.947,0.729,0.228,-0.112,-0.118,-0.139,0.869,0.749,0.213,0.096,-0.342,-0.162,-0.111,0.196,0.385,0.015,-0.249,0.02,-0.228,-0.136,-0.375,-0.068,-0.213,-0.518,-0.561,0.038,-0.057,0.069,0.156,0.498,0.273,-0.025,0.088,0.192],[0.088,-0.353,-0.227,0.055,0.06,0.438,0.218,0.19,-0.463,-0.494,-0.478,-0.064,-0.273,0.19,0.341,0.232,0.088,0.116,0.259,0.189,-0.404,-0.277,-0.036,0.267,0.09,0.109,-0.013,0.095,-0.017,-0.062,-0.145,0.123,0.171,0.125,0.19,0.093,-0.121,0.13,0.147,-0.016,0.264,0.14,0.134,0.156,0.409,0.268,0.012,-0.293,0.321,0.184,0.161,0.341,0.077,-0.049,-0.012,0.13,0.132,0.32,-0.097,0.048,0.066,0.167,0.145,-0.08],[-0.033,0.208,-0.045,-0.242,-0.259,0.126,0.035,0.387,0.213,-0.005,0.16,0.074,0.692,0.736,0.811,0.555,0.023,0.0,-0.666,-0.263,-0.258,-0.583,-0.015,-0.105,0.028,0.05,0.389,0.894,0.263,-0.627,-0.37,-0.64,-0.195,0.07,0.071,0.38,0.458,0.101,-0.846,-1.221,-0.281,-0.568,-0.579,-0.237,0.377,0.346,-1.232,-1.349,-0.067,-0.035,-0.226,-0.214,0.329,0.171,-0.949,-0.978,0.24,0.341,0.34,0.361,0.338,-0.048,-0.916,-0.875],[0.01,-0.032,0.108,-0.114,0.146,0.091,0.032,0.45,-0.225,-0.137,0.135,0.115,-0.335,-0.332,-0.458,-0.299,-0.351,-0.113,-0.008,-0.071,-0.232,-0.183,-0.542,-0.605,-0.078,0.05,0.171,-0.407,0.196,0.443,0.394,0.454,0.154,0.299,-0.139,-0.327,0.03,0.453,1.045,0.816,0.145,0.321,0.476,0.27,0.132,0.532,0.007,-0.201,-0.152,0.001,0.024,0.108,0.2,-0.47,-0.713,-0.255,-0.094,-0.189,-0.065,0.057,-0.163,-0.181,-0.351,-0.06],[-0.042,-0.396,-0.362,-0.349,-0.013,0.233,0.274,-0.15,0.367,0.482,0.21,0.281,0.468,0.2,-0.289,-0.089,0.742,0.491,0.052,-0.444,0.201,-0.323,-0.496,-0.452,-0.218,-0.427,-0.696,-0.828,0.109,-0.04,-0.317,-0.102,-1.232,-0.543,-0.921,-0.517,0.333,0.347,0.276,0.189,-0.73,-0.597,-0.566,-0.601,0.173,0.558,0.448,0.749,-0.142,-0.097,-0.34,-0.572,0.306,0.392,0.269,0.286,0.035,0.385,0.464,0.226,0.049,-0.299,0.137,0.463],[0.308,0.122,-0.002,0.014,0.138,-0.016,-0.175,-0.328,-0.009,-0.073,-0.085,-0.024,0.11,-0.271,-0.328,-0.028,0.242,-0.017,0.005,0.176,0.351,0.062,0.048,0.162,-0.05,0.067,-0.142,0.374,0.03,-0.548,-0.51,-0.125,0.22,0.347,0.405,0.264,0.285,-0.284,-0.162,-0.339,0.487,0.184,0.065,0.034,0.236,0.005,0.036,0.177,0.488,-0.036,0.127,0.322,0.322,0.152,-0.042,-0.142,-0.277,-0.084,0.222,-0.167,-0.159,0.191,0.219,0.377],[0.637,-0.127,0.139,0.546,0.017,-0.231,-0.026,0.322,-0.414,-0.531,-0.684,-0.554,-0.388,-0.433,-0.447,-0.406,-0.532,-0.228,-0.343,0.43,-0.02,-0.385,-0.435,-0.583,0.193,0.457,0.324,0.658,0.443,0.174,0.06,0.159,0.458,0.354,0.214,-0.162,-0.323,0.176,0.526,0.335,0.496,0.157,0.356,0.391,0.192,0.315,0.573,0.653,0.085,0.255,0.514,0.421,-0.468,-0.1,0.349,0.2,-0.57,0.092,0.247,0.236,-0.239,-0.502,-0.27,-0.458],[0.078,0.008,0.08,0.117,-0.302,-0.545,-0.595,-0.539,0.326,0.281,0.262,0.375,-0.042,0.042,0.047,-0.337,-0.021,0.138,0.623,0.14,-0.038,0.054,0.129,-0.099,-0.229,-0.238,0.282,0.246,0.059,0.175,0.325,-0.011,-1.142,-1.195,-0.833,-0.323,-0.085,-0.054,0.129,-0.162,-0.923,-1.086,-1.201,-0.991,-0.758,0.026,-0.031,-0.312,0.458,0.793,0.896,0.825,0.217,0.104,-0.042,-0.136,0.795,0.713,0.7,0.627,0.251,-0.077,0.289,0.028],[-0.368,-0.077,0.086,0.067,-0.148,0.145,-0.016,0.015,-0.404,0.102,0.167,0.541,0.205,-0.035,-0.169,-0.178,-0.096,0.042,0.059,0.307,-0.289,-0.25,-0.157,-0.331,0.244,0.305,0.16,-0.136,-0.21,0.078,0.527,0.127,0.05,0.193,0.153,-0.256,-0.52,0.163,0.341,0.67,-0.648,-0.336,0.216,-0.426,-0.127,0.302,0.093,-0.309,-0.598,-0.039,0.048,0.186,-0.094,-0.164,-0.05,0.068,0.369,0.374,0.187,0.176,0.079,0.069,-0.069,-0.249],[-0.168,-0.643,-0.375,-0.039,0.289,0.446,0.015,-0.291,-0.348,-0.696,-0.508,-0.276,-0.091,0.272,-0.103,-0.131,0.029,-0.257,0.349,0.345,0.099,0.066,-0.156,0.081,-0.016,-0.277,-0.128,0.449,-0.099,-0.209,-0.607,0.117,-0.053,0.048,0.35,0.073,-0.312,-0.343,-0.622,-0.528,0.114,0.28,0.237,0.072,-0.241,-0.283,-0.242,-0.04,0.324,0.049,0.027,0.395,0.397,0.237,0.063,0.284,-0.405,-0.309,-0.031,0.22,0.332,0.157,0.508,0.716],[-0.21,0.235,0.396,0.193,0.276,0.343,0.012,0.094,0.169,0.128,0.134,-0.161,0.199,-0.012,-0.148,-0.139,0.138,-0.113,-0.202,-0.017,-0.222,-0.008,0.051,-0.123,0.056,0.19,0.048,0.443,0.284,-0.158,-0.472,-0.282,0.132,0.406,0.061,-0.014,-0.041,-0.189,-0.363,-0.148,0.19,0.112,0.195,0.139,-0.512,-0.249,0.18,0.067,0.069,0.012,0.418,0.211,-0.253,0.158,0.109,0.23,-0.206,-0.321,-0.037,-0.136,-0.074,-0.033,0.067,-0.194],[0.47,-0.281,-0.293,-0.257,0.477,0.637,-0.25,-0.224,-0.406,-0.549,-0.768,-0.622,0.146,-0.061,-0.965,-0.779,-0.374,-0.434,-0.116,-0.056,-0.236,-0.938,-1.195,-1.191,0.069,-0.059,0.102,0.002,0.089,0.02,-0.078,-0.201,0.353,0.082,0.087,-0.215,-0.15,0.375,0.56,-0.009,0.28,0.217,0.348,0.219,0.352,0.622,0.468,0.103,0.011,0.128,0.191,-0.031,0.051,0.141,0.312,0.303,0.022,0.467,0.058,-0.344,0.008,0.485,0.442,0.663],[0.181,-0.26,0.108,0.092,0.108,-0.06,0.271,0.04,-0.377,-0.666,-0.266,0.589,0.352,0.131,0.476,0.444,-0.468,-0.743,-0.059,1.113,0.544,0.145,-0.124,-0.287,-1.036,-1.605,-0.192,0.431,0.382,0.186,-0.034,-0.27,-1.094,-1.701,-0.696,-0.184,0.079,-0.189,-0.237,-0.136,-1.053,-0.713,-0.266,-0.483,0.291,-0.174,-0.296,-0.329,-0.413,-0.029,0.084,0.033,0.088,0.001,-0.033,0.079,-0.123,-0.078,0.275,-0.212,-0.039,0.364,-0.307,0.116],[0.131,-0.048,0.073,0.062,0.13,-0.052,-0.106,0.177,-0.092,-0.256,-0.27,0.132,0.5,0.208,-0.327,-0.071,0.075,0.056,0.151,0.064,0.604,0.321,-0.117,-0.641,0.201,0.427,0.456,0.024,-0.079,0.88,0.467,-0.769,0.228,0.061,0.065,-0.323,-0.386,0.569,0.031,-0.954,-0.291,-0.111,-0.153,-0.696,-0.119,-0.098,-0.888,-0.925,-0.377,-0.259,-0.495,-0.23,-0.014,-0.353,-0.326,-0.128,0.224,0.135,-0.049,0.026,0.314,0.247,0.322,0.105],[0.076,0.143,-0.13,-0.304,-0.204,0.496,0.604,0.655,0.1,0.0,-0.258,-0.61,0.441,0.525,0.654,0.22,0.341,0.63,0.313,-0.535,0.304,0.688,0.309,0.301,0.17,0.059,0.026,-0.356,0.137,0.161,0.001,0.329,-0.598,-0.41,-0.024,0.537,0.212,0.33,0.051,0.247,-0.02,-0.739,-0.434,0.287,0.359,-0.405,-0.56,-0.229,0.314,-0.232,-0.649,-0.514,-0.245,-0.568,-0.654,-0.377,0.007,-0.236,-0.155,0.247,0.138,-0.172,-0.472,-0.266],[-1.103,-1.309,-1.103,-0.512,-0.377,0.129,0.021,-0.137,0.177,0.309,0.554,0.558,0.322,0.045,0.1,0.543,0.516,0.783,0.882,0.157,-0.213,0.003,0.315,0.334,0.395,0.332,0.053,-0.853,-0.152,-0.065,-0.388,-0.768,-0.056,-0.56,-0.807,-0.31,-0.036,-0.22,-0.341,-0.742,-0.466,-0.165,0.052,0.596,0.176,0.348,0.348,-0.224,-0.647,-0.565,0.13,-0.083,0.104,0.363,0.369,0.178,-0.019,-0.069,0.285,0.441,0.277,-0.125,0.091,0.303],[-0.176,-0.224,-0.071,-0.127,0.091,0.339,0.294,0.605,0.056,0.268,0.069,-0.258,-0.036,-0.152,-0.182,-0.1,-0.265,0.026,-0.049,-0.43,-0.365,-0.509,-0.075,0.026,0.207,0.143,0.293,-0.299,-0.278,-0.236,0.446,0.522,-0.037,0.198,0.363,0.276,0.504,0.459,0.521,0.353,-0.367,0.042,0.152,0.309,0.881,0.444,-0.149,-0.579,0.069,-0.009,-0.403,-0.202,-0.066,-0.659,-1.021,-0.257,0.188,0.202,-0.037,-0.203,-0.18,-0.608,-0.414,-0.16],[-0.304,-0.614,-0.603,-0.325,0.042,-0.234,0.023,0.166,0.028,0.041,-0.458,-0.144,-0.117,-0.12,0.03,-0.022,0.174,0.106,-0.234,-0.107,0.273,-0.232,-0.43,-0.456,0.405,-0.074,-0.477,-0.44,-0.297,-0.623,-0.429,-0.384,0.582,0.111,-0.173,-0.65,-0.314,-0.103,0.128,-0.157,0.441,0.73,0.962,0.795,1.134,0.843,0.794,0.479,0.444,0.447,0.392,0.408,0.547,0.273,0.26,0.239,0.227,0.233,0.283,0.293,0.232,0.042,-0.144,0.011],[-0.667,-0.504,-0.589,-0.617,-0.832,-1.723,-1.006,-0.741,-0.091,0.014,0.299,0.563,0.188,-0.595,-1.172,-1.084,0.319,0.276,0.157,0.247,0.487,0.281,-0.868,-1.232,0.282,0.326,-0.089,-0.181,0.401,0.783,0.085,-0.748,0.224,0.269,0.147,0.141,0.041,0.117,-0.036,-0.075,0.043,-0.027,0.042,-0.092,-0.325,-0.17,0.166,0.084,-0.348,-0.002,0.066,-0.228,-0.134,-0.15,-0.094,0.215,-0.2,0.172,0.355,0.075,0.274,-0.158,-0.295,-0.074],[-0.164,0.11,-0.066,0.017,0.041,0.456,0.139,-0.323,0.187,0.062,0.18,-0.176,-0.205,0.339,-0.099,0.356,0.03,-0.003,0.232,-0.53,-1.716,-1.117,-1.012,-0.239,-0.375,-0.031,0.331,0.59,0.092,-0.113,-0.815,-1.385,-0.044,0.111,0.675,0.411,-0.034,0.131,-0.056,-0.698,0.408,0.068,0.487,0.064,-0.29,0.08,0.225,0.071,0.134,0.081,0.309,-0.084,-0.551,0.146,0.389,0.222,0.253,-0.018,-0.054,-0.04,0.059,-0.159,-0.048,0.133],[0.29,0.062,-0.066,-0.113,0.069,0.157,0.278,0.104,0.039,-0.161,-0.207,0.023,0.009,0.027,0.016,-0.1,-0.115,-0.106,0.156,0.449,0.147,-0.009,0.055,-0.137,-0.029,0.172,0.363,0.108,-0.036,0.158,0.04,0.023,0.246,0.196,-0.019,-0.427,-0.258,-0.091,0.006,0.039,0.424,0.278,-0.371,-0.31,-0.113,-0.167,-0.037,-0.043,0.329,0.249,-0.3,-0.117,0.009,-0.112,-0.023,-0.003,-0.149,-0.134,-0.171,0.08,0.058,-0.189,-0.187,-0.091],[-0.721,-0.535,-0.325,-0.051,-0.157,0.082,0.337,0.603,-0.749,-0.446,-0.315,-0.196,-0.156,-0.121,-0.203,-0.052,-0.802,-0.857,-0.242,0.46,-0.169,-0.466,-0.527,-0.676,-0.919,-0.016,0.625,0.009,-0.495,0.109,0.103,0.004,-0.513,0.125,0.77,0.309,-0.564,0.501,0.817,0.347,-0.992,-0.39,0.275,0.006,0.125,0.729,0.282,-0.034,-0.956,-0.449,-0.25,-0.215,0.456,0.362,0.387,0.406,-0.129,0.235,0.317,0.11,0.458,0.403,0.444,0.169],[-0.018,-0.11,-0.09,-0.026,-0.018,0.19,0.291,0.006,0.346,0.421,0.303,0.245,0.06,0.024,0.11,0.167,0.58,0.014,-0.07,-0.557,-0.753,-0.578,-0.654,-0.583,-0.19,-0.22,-0.78,-0.991,-0.038,-0.222,-0.455,-0.522,-0.127,-0.698,-0.606,-0.387,-0.163,-0.335,-0.759,-0.266,0.112,-0.153,-0.318,-0.081,-0.265,-0.301,-0.243,0.051,0.087,0.742,0.515,0.269,0.154,0.284,0.419,0.457,0.051,0.534,0.236,-0.291,0.022,0.198,0.089,0.479],[-0.314,0.453,0.615,0.286,-0.074,0.05,0.002,0.193,-0.177,-0.345,-0.282,-0.109,0.16,0.516,0.458,0.67,-0.482,-0.763,-0.397,-0.265,-0.401,-0.024,-0.559,-0.159,-0.5,-0.42,0.411,-0.362,-0.224,-0.188,-0.778,-0.857,-0.225,-0.425,-0.293,-0.518,-0.376,0.099,-0.098,-0.203,0.532,0.238,0.015,0.12,0.253,0.698,0.208,-0.212,0.545,0.631,0.38,0.693,0.547,-0.024,-0.072,-0.49,0.108,-0.138,-0.357,0.149,0.077,-0.189,-0.037,-0.357],[0.062,0.064,-0.21,-0.62,-0.545,-0.23,0.213,0.107,-0.26,-0.098,0.229,0.078,-0.427,0.45,0.173,0.215,0.148,0.554,0.634,-0.734,-0.121,0.51,0.415,0.334,0.069,0.472,-0.906,-0.741,0.332,0.155,-0.462,-0.324,0.623,0.243,-1.13,-0.181,0.35,-0.028,-0.488,-0.619,0.335,0.255,-0.069,-0.348,-0.176,0.243,0.005,-0.119,0.051,0.261,0.198,-0.735,-0.126,0.013,0.332,0.325,-0.179,0.138,0.333,0.194,0.261,0.312,0.132,0.125],[-0.173,0.137,0.045,0.201,0.322,0.182,0.03,0.105,0.137,-0.033,0.248,0.154,0.491,0.102,0.135,-0.218,0.152,-0.01,-0.247,-0.085,-0.061,-0.209,-0.013,-0.024,0.15,0.079,0.147,0.153,-0.252,-0.269,-0.051,0.242,0.117,0.159,0.035,0.062,-0.273,0.135,0.2,0.532,-0.223,0.094,0.105,0.08,-0.499,0.094,0.224,-0.128,-0.133,-0.134,0.276,0.371,0.278,0.162,-0.014,0.051,0.241,-0.02,0.251,0.204,0.151,0.149,0.197,0.271],[-0.39,-0.325,-0.053,0.03,0.062,-0.106,0.06,-0.072,-0.094,0.137,0.25,-0.015,0.106,0.462,0.423,0.043,-0.295,0.147,-0.146,-0.263,0.14,0.215,0.329,0.191,-0.305,-0.055,0.291,0.538,0.192,0.07,0.173,-0.044,-0.66,-0.088,0.081,0.537,0.185,0.476,0.267,0.258,-0.587,-0.368,-0.149,-0.321,0.038,0.223,0.399,-0.206,-0.148,0.052,-0.106,-0.269,-0.402,0.036,0.222,0.075,0.272,0.039,0.402,-0.104,0.071,0.202,0.098,-0.04],[0.167,0.486,0.12,-0.226,0.027,0.102,0.213,0.053,-0.513,0.285,-0.057,0.036,0.424,0.036,0.027,-0.007,-0.416,-0.053,-0.014,-0.307,0.063,0.147,0.222,0.073,-0.126,-0.089,-0.357,-0.886,0.057,0.474,0.667,0.551,0.211,-0.582,-1.122,-0.166,0.681,0.392,0.463,0.645,0.016,-1.906,-1.717,1.068,1.295,0.139,-0.124,0.619,-0.367,-1.106,-1.234,0.373,0.667,0.273,-0.063,0.076,0.006,-0.19,-0.747,-0.149,0.003,0.071,0.108,-0.189],[0.425,0.193,0.788,0.575,0.009,0.146,0.162,0.299,0.002,-0.093,-0.035,0.038,-0.211,0.257,0.066,0.034,0.071,-0.221,0.106,-0.001,-0.218,0.365,0.513,0.428,0.119,0.413,0.474,0.443,0.285,0.391,0.331,0.626,-0.396,-0.584,0.327,0.697,0.806,0.359,0.12,0.021,-0.79,-1.094,-1.391,-0.535,-0.241,-0.997,-1.144,-0.441,-0.643,0.164,-0.176,-0.185,-1.003,-1.397,-0.758,-0.386,-0.235,0.372,-0.164,-0.618,-0.745,-0.474,-0.896,-0.272],[0.388,0.669,0.404,0.162,0.235,0.226,-0.042,0.097,0.562,0.574,0.287,-0.344,-0.183,-0.138,0.169,0.344,0.659,0.65,-0.154,-0.851,-0.238,-0.069,-0.072,0.181,0.504,0.422,-0.252,-0.498,-0.008,-0.209,-0.505,0.062,0.223,0.052,-0.332,-0.294,-0.1,-0.221,-0.318,0.14,0.175,0.369,0.044,0.019,0.197,0.069,-0.039,0.18,0.3,0.53,0.321,0.08,0.113,0.116,0.072,0.18,0.469,0.377,0.046,-0.163,-0.284,-0.078,-0.148,-0.195],[-0.334,-0.302,0.097,0.417,0.429,-0.291,-0.54,-0.314,-0.311,-0.209,-0.427,-0.064,0.037,-0.522,-0.006,0.041,0.416,0.008,0.198,0.523,0.124,-0.353,0.1,0.138,0.053,0.037,0.14,0.281,0.303,-0.432,0.203,0.131,-0.087,0.125,0.025,-0.266,0.295,-0.185,-0.079,-0.068,0.397,-0.13,0.052,0.37,0.566,-0.187,0.014,0.376,0.252,-0.011,0.269,0.253,0.629,-0.156,-0.141,0.056,-0.102,-0.067,-0.224,0.195,0.392,0.071,-0.483,0.078],[-0.569,-0.211,-0.558,-0.289,-0.01,-0.157,-0.265,-0.026,-0.191,-0.306,-0.329,-0.231,-0.029,-0.09,-0.163,-0.199,-0.085,0.17,0.011,-0.554,-0.411,0.059,0.229,0.401,-0.073,0.15,0.535,0.031,0.125,0.138,0.402,0.249,-0.296,-0.181,0.031,0.333,0.317,-0.092,-0.218,-0.52,-0.209,-0.148,0.164,-0.139,-0.455,-0.417,-0.564,-0.445,0.259,0.286,0.179,-0.274,-0.566,-0.092,0.163,0.191,-0.292,0.05,0.725,0.984,0.993,0.877,0.399,0.335],[-0.007,-0.434,-0.351,0.149,0.15,0.223,0.155,0.289,-0.182,-0.28,-0.24,-0.195,-0.394,0.245,0.172,0.006,-0.089,0.186,0.45,0.099,-0.397,0.276,0.463,0.186,-0.023,0.004,0.308,0.383,0.056,0.006,0.079,-0.19,0.019,-0.11,0.017,-0.002,0.357,-0.094,-0.231,-0.451,0.273,0.049,0.351,0.088,-0.058,-0.124,0.179,0.139,0.477,0.018,0.471,-0.046,-0.229,0.238,0.1,-0.073,-0.166,-0.207,-0.044,-0.146,0.035,-0.346,-0.183,-0.115],[-0.048,0.216,0.153,-0.066,0.221,0.05,-0.137,0.044,-0.023,0.279,0.168,-0.199,0.402,0.542,-0.008,0.068,-0.037,0.675,0.499,-0.519,0.06,0.316,0.257,0.371,0.142,-0.058,0.563,-0.142,-0.253,0.137,0.177,0.088,0.189,0.033,0.127,0.228,-0.052,0.249,0.287,0.056,0.149,0.152,-0.004,-0.25,0.04,0.16,0.152,-0.157,-0.057,-0.18,-0.113,-0.378,-0.676,-0.501,-0.431,-0.892,-0.499,-0.657,-0.335,0.133,-0.271,-0.296,-0.165,-0.699],[0.218,0.286,0.292,0.14,0.136,-0.042,0.044,-0.135,0.407,0.561,0.222,0.264,-0.056,-0.27,-0.829,-0.401,0.121,0.026,-0.485,-0.023,0.385,-0.182,-0.365,0.086,0.002,-0.239,-0.067,0.184,0.299,-0.133,0.325,0.369,0.309,0.173,0.595,0.431,0.585,0.374,0.592,0.139,0.064,-0.48,-0.192,0.358,0.573,0.309,-0.15,-0.74,-0.696,-0.508,-0.819,-0.459,-0.694,-1.042,-0.586,0.018,-0.271,0.016,-0.337,0.107,-0.203,-0.427,0.07,-0.308],[-0.185,0.451,0.503,0.198,0.17,0.556,0.375,0.046,0.349,0.574,0.495,0.17,0.155,0.122,0.177,0.209,-0.11,-0.142,-0.103,-0.543,-0.374,0.181,0.276,0.185,-0.306,0.022,0.258,0.289,0.214,0.258,0.149,-0.057,-0.103,-0.142,0.165,0.065,0.213,0.054,0.335,0.423,-0.221,-0.114,-0.082,-0.408,-0.167,0.357,0.188,-0.523,-0.221,-0.036,0.115,-0.304,-0.159,-0.34,-0.208,-0.699,0.042,0.003,0.19,0.472,0.122,-0.443,-0.113,-0.476],[-0.188,0.212,0.245,-0.02,-0.299,-0.006,0.123,0.259,0.027,0.251,0.324,0.017,0.252,0.413,0.511,0.607,0.06,0.712,0.468,-0.363,-0.245,0.214,0.132,0.118,0.334,0.859,0.825,-0.488,-0.427,-0.181,-0.07,0.031,0.483,0.826,0.077,-1.094,-0.701,-0.137,-0.326,-0.067,-0.021,0.609,-0.082,-1.041,-0.208,0.346,-0.588,-0.783,-0.074,0.701,0.484,-0.358,0.015,-0.168,-0.25,-0.402,0.102,0.292,0.492,0.028,-0.379,-0.073,-0.168,-0.644],[0.113,0.44,0.331,0.032,-0.573,-0.279,-0.147,0.378,-0.206,0.402,0.563,-0.387,-0.526,-0.034,-0.122,-0.406,0.113,0.575,1.026,0.072,0.045,0.28,0.274,-0.052,0.318,0.697,0.586,-0.39,-0.047,0.244,0.585,0.53,-0.254,0.195,0.605,0.628,0.273,0.183,0.627,0.167,-1.187,-0.59,-0.427,-0.419,-0.184,0.098,-0.184,-0.609,-0.493,-0.454,-0.468,-0.838,-0.623,-0.588,-0.414,-0.258,-0.446,0.279,0.031,-0.126,-0.147,-0.212,0.081,-0.158],[-0.306,0.065,0.486,0.327,0.407,0.653,0.437,0.348,-0.256,-0.016,0.033,-0.233,-0.516,-0.078,-0.305,-0.254,-0.403,-0.564,-0.021,-0.263,-0.384,-0.716,-1.093,-1.116,0.039,-0.056,0.468,0.929,0.822,0.516,0.338,0.219,0.252,-0.077,-0.054,-0.516,0.111,0.708,1.098,1.17,0.03,0.104,-0.509,-0.442,-0.374,0.034,0.548,0.165,0.203,0.094,0.035,0.124,0.004,-0.58,-0.464,-0.129,-0.197,-0.221,-0.096,-0.053,-0.043,-0.386,-0.264,-0.034],[-0.164,-0.07,-0.023,-0.16,-0.089,-0.017,-0.02,-0.12,-0.078,0.174,0.242,0.098,-0.028,-0.175,-0.11,0.098,-0.261,0.115,0.165,-0.175,-0.366,-0.444,-0.264,-0.206,-0.397,-0.199,-0.524,-0.877,-0.691,-0.137,0.103,0.069,-0.305,-0.625,-0.466,0.508,0.443,0.023,0.336,0.045,-0.578,-0.748,-0.024,1.166,0.262,-0.172,0.426,0.519,-0.217,-0.472,0.209,0.759,0.195,0.142,0.502,0.409,0.2,0.162,0.132,0.1,0.105,-0.054,0.389,0.242],[-0.068,-0.008,-0.05,0.126,0.444,0.424,0.302,0.296,0.273,0.116,0.117,-0.036,-0.242,0.193,0.402,0.285,0.197,0.03,0.064,-0.108,-0.174,0.009,0.254,0.251,0.105,0.271,0.227,0.067,0.065,0.004,0.204,0.116,-0.07,0.045,0.12,0.065,0.061,0.112,0.33,0.138,-0.108,-0.076,-0.01,-0.171,0.167,0.136,0.467,-0.325,0.243,0.268,0.197,0.139,0.06,-0.073,0.026,-0.079,0.472,0.412,0.138,0.115,0.093,0.363,0.134,-0.187],[-0.408,0.109,0.561,0.501,0.225,-0.36,0.194,0.013,-0.262,-0.128,0.458,0.814,-0.111,-0.691,-0.225,-0.04,0.071,0.075,0.546,0.734,-0.419,-0.602,-0.363,-0.394,0.124,-0.007,0.343,-0.166,-0.016,0.125,0.397,-0.078,0.155,-0.103,0.079,-0.418,-0.27,0.01,0.183,0.231,-0.745,-0.536,-0.244,0.062,0.146,0.294,-0.246,-0.066,-0.849,-0.493,-0.477,-0.066,0.368,0.113,0.14,0.095,-0.128,0.054,-0.213,-0.22,0.072,0.242,-0.007,-0.18],[0.378,0.376,0.168,-0.185,-0.24,0.106,0.575,0.035,0.333,0.408,0.18,0.138,-0.279,0.021,0.049,0.078,-0.18,0.194,0.32,0.082,0.135,0.469,0.328,-0.078,-0.335,-0.266,-0.194,0.229,0.311,-0.066,-0.309,-0.292,-0.163,-0.233,0.066,0.095,0.705,-0.094,-0.493,-0.466,-0.02,-0.157,-0.174,0.1,0.273,-0.499,-0.02,0.194,0.011,-0.157,-0.03,-0.276,0.02,-0.069,-0.164,-0.271,-0.045,0.121,0.137,0.231,0.186,0.026,0.098,0.06],[0.185,0.962,0.557,0.555,0.554,0.1,0.123,0.182,0.401,0.213,0.139,0.116,0.681,0.477,0.143,0.047,-0.127,-0.32,-0.2,-0.301,-0.044,0.321,0.113,-0.299,-0.649,-0.479,-0.359,-0.166,-0.375,0.144,-0.209,-0.49,-0.478,-0.358,-0.19,-0.233,-0.202,-0.032,-0.164,-0.14,-0.079,0.162,-0.303,-0.119,-0.315,0.057,-0.008,0.134,0.378,0.448,0.378,0.474,0.285,0.136,0.031,0.167,0.745,0.316,0.061,-0.15,-0.313,-0.435,-0.411,0.039],[0.017,0.298,-0.089,-0.069,-0.021,0.109,-0.029,-0.193,0.377,0.303,0.537,0.437,0.541,0.298,0.151,0.276,0.255,0.283,0.174,0.239,0.185,0.375,0.2,-0.077,-0.004,0.182,0.102,-0.089,-0.297,0.194,0.048,-0.032,-0.34,-0.034,0.081,0.408,-0.368,0.003,0.173,0.438,-0.29,-0.41,-0.159,-0.402,0.024,0.177,0.105,-0.024,-0.428,0.026,0.059,-0.206,0.043,-0.107,-0.062,-0.12,0.34,0.154,0.319,0.22,0.391,0.05,0.086,0.06],[-0.051,-0.025,-0.391,-0.825,-1.023,-0.975,-0.839,-0.538,0.139,0.051,0.275,0.91,1.063,1.218,1.202,1.423,-0.255,-0.047,0.168,0.074,-0.001,0.2,0.467,0.757,-0.458,-0.32,-0.237,-0.257,-0.301,-0.904,-1.005,-0.904,-0.384,-0.015,-0.132,-0.069,-0.071,-0.122,-0.373,-0.293,-0.138,0.375,0.091,0.352,0.099,0.348,0.332,-0.095,-0.304,0.079,-0.089,-0.212,-0.033,0.038,0.366,0.082,-0.244,-0.027,-0.073,0.325,0.163,-0.132,-0.136,-0.165],[-0.062,-0.056,0.081,0.322,0.08,-0.859,-1.773,-1.624,0.32,0.578,0.569,0.509,0.608,0.202,-1.436,-1.827,0.405,0.309,-0.077,-0.407,0.138,0.594,-0.654,-1.357,0.043,-0.238,-0.499,-0.408,-0.052,0.051,-0.249,-1.02,-0.511,-0.111,-0.22,0.09,0.042,-0.129,-0.262,-0.383,-0.46,-0.141,0.162,-0.061,-0.164,0.237,0.249,0.202,-0.281,-0.152,0.137,0.175,0.35,0.257,0.289,0.485,0.095,0.068,0.227,0.351,0.037,-0.195,0.03,0.018],[-0.295,-0.213,0.242,0.456,-0.224,-0.206,0.046,0.194,-0.106,0.219,-0.003,-0.078,-0.142,0.446,0.203,0.184,0.069,0.416,0.575,0.384,0.518,0.422,0.376,0.6,0.029,0.378,0.368,0.257,0.056,0.643,0.418,0.362,-0.403,0.098,0.03,0.13,0.025,0.544,0.363,-0.179,-0.276,0.031,0.295,-0.068,-0.334,0.281,0.228,-0.232,-0.296,-0.291,0.237,-0.418,-0.672,-0.126,0.131,-0.35,-0.489,-0.408,0.09,-0.243,-0.367,-0.244,-0.145,-0.736],[0.39,0.218,-0.29,-0.528,0.045,0.071,0.303,0.083,0.35,0.57,0.172,-0.487,0.227,-0.079,-0.557,-0.036,0.344,0.814,0.422,-0.504,-0.343,0.12,-0.062,0.104,0.165,0.624,0.493,-0.228,-0.256,0.026,-0.036,-0.041,-0.169,-0.157,0.891,0.74,0.389,0.252,0.187,0.205,-0.502,-0.593,-0.29,0.456,0.226,-0.064,0.065,0.02,-0.422,-0.546,-0.771,-0.859,-0.687,-0.676,-0.261,-0.314,-0.607,-0.117,0.155,0.599,0.396,-0.053,-0.239,0.058],[-0.0,0.0,0.0,0.0,-0.0,-0.0,0.0,0.0,0.0,-0.0,0.0,-0.0,-0.0,-0.0,-0.0,-0.0,-0.0,-0.0,-0.0,0.0,0.0,-0.0,-0.0,-0.0,-0.0,-0.0,0.0,-0.0,0.0,-0.0,-0.0,-0.0,0.0,-0.0,0.0,-0.0,-0.0,-0.0,-0.0,-0.0,-0.0,0.0,0.0,-0.0,0.0,-0.0,-0.0,-0.0,-0.0,0.0,0.0,0.0,-0.0,-0.0,-0.0,0.0,-0.0,-0.0,0.0,0.0,-0.0,-0.0,-0.0,-0.0],[0.713,0.203,0.133,0.202,-0.042,-0.127,-0.045,-0.039,-0.094,0.166,0.447,-0.131,-0.162,0.005,-0.411,-0.413,0.098,0.525,0.75,-0.093,0.144,0.711,-0.537,-0.325,-0.035,-0.293,0.257,0.293,0.327,0.568,-1.056,-0.852,-0.067,-0.205,0.15,0.599,0.405,0.044,-0.922,-0.716,0.431,-0.369,-0.094,-0.47,0.062,-0.566,-0.609,-0.139,0.232,-0.189,-0.383,-0.669,-0.864,-0.465,-0.18,-0.185,-0.25,-0.022,-0.024,-0.014,-0.418,-0.212,-0.221,-0.226],[-0.254,-0.267,-0.22,-0.048,0.111,-0.072,0.203,0.053,0.178,0.201,0.065,0.134,0.586,0.204,0.44,0.281,0.302,0.012,-0.129,-0.021,0.206,-0.069,0.073,0.317,0.212,0.05,0.274,-0.271,-0.354,0.02,0.139,0.19,0.214,0.227,0.261,-0.263,-0.425,-0.099,-0.191,-0.238,-0.107,0.317,0.73,-0.197,-0.599,0.181,-0.18,-0.58,-0.294,0.301,0.939,-0.244,-0.696,-0.228,-0.412,-0.885,-0.428,0.27,0.824,0.33,0.244,0.095,0.131,-0.258],[0.0,-0.0,-0.0,0.006,-0.014,-0.005,-0.0,0.0,-0.0,-0.0,-0.003,0.026,-0.027,0.004,-0.0,0.0,-0.0,-0.0,-0.036,0.02,0.006,-0.008,-0.0,-0.0,-0.0,-0.006,0.037,0.016,-0.003,-0.008,0.002,0.0,0.0,0.012,0.054,0.023,-0.045,0.013,-0.004,-0.0,0.0,0.027,-0.047,-0.041,-0.009,-0.011,-0.005,0.0,-0.0,-0.009,0.017,0.017,-0.021,-0.016,0.001,-0.0,-0.0,-0.0,-0.001,0.012,-0.019,-0.001,-0.0,0.0],[-0.29,-0.359,-0.185,-0.015,0.375,0.417,0.167,0.049,0.03,-0.13,-0.073,-0.161,0.227,0.678,-0.048,-0.107,-0.002,0.05,-0.092,-0.215,-0.29,0.704,0.326,0.039,-0.057,-0.452,-0.064,-0.157,-0.426,0.46,0.353,0.372,0.091,-0.287,0.166,-0.036,0.344,0.408,0.027,-0.177,-0.17,0.143,0.119,0.147,-0.165,-0.078,-0.517,-0.366,-0.236,-0.049,0.091,-0.174,-0.385,-0.331,-0.195,-0.193,0.055,0.362,0.165,-0.115,-0.078,0.165,-0.013,0.29],[-0.237,0.058,0.07,-0.035,-0.271,-0.346,0.033,-0.012,0.261,0.189,0.053,0.305,0.001,-0.207,0.064,0.168,0.215,0.178,-0.145,0.091,0.423,-0.178,0.234,0.015,-0.287,-0.241,-0.342,-0.088,0.365,0.02,0.137,-0.242,-0.336,-0.4,-0.031,0.325,-0.033,-0.348,-0.158,-0.425,0.08,0.058,0.77,1.064,-0.868,-0.611,0.122,-0.105,0.234,0.128,0.921,0.484,-0.501,-0.251,-0.155,-0.113,0.278,0.541,0.718,0.63,-0.051,-0.146,0.081,-0.032],[0.189,0.022,0.266,0.117,0.375,0.071,-0.628,-0.843,0.192,-0.07,0.141,0.489,0.074,-0.955,-0.838,-0.787,0.704,-0.266,-0.276,0.916,0.602,-0.99,-0.72,-1.27,0.479,0.304,0.148,1.084,-0.042,-0.885,-0.268,-0.386,0.45,0.635,0.155,0.72,-0.056,-0.845,-0.281,-0.394,0.239,0.155,-0.382,0.281,0.295,-0.59,-0.124,-0.106,-0.021,-0.066,0.044,0.127,0.222,-0.058,-0.223,0.06,-0.101,0.581,0.533,-0.198,-0.153,0.317,-0.145,0.331],[-0.212,0.023,0.201,0.312,-0.047,0.222,0.163,-0.148,-0.162,0.025,0.01,0.65,-0.011,-0.285,0.005,0.288,0.313,0.026,0.126,0.229,0.242,-0.134,0.087,0.035,0.057,0.032,-0.343,-0.649,0.101,0.078,0.098,0.234,0.474,0.503,-0.258,-0.193,0.594,0.173,0.092,-0.038,0.232,-0.009,0.089,0.761,0.287,-0.813,-0.506,-0.068,-0.529,-0.558,-0.144,0.347,-0.417,-0.741,-0.573,-0.401,-0.412,-0.236,0.303,0.156,0.123,-0.035,-0.069,-0.22],[-0.169,-0.21,-0.127,0.104,-0.027,-0.096,-0.242,-0.026,-0.014,-0.406,-0.231,-0.016,0.04,0.475,0.16,0.054,-0.011,0.305,0.367,0.133,0.06,0.088,0.355,0.23,0.034,0.07,0.032,0.551,0.013,0.234,0.055,-0.007,-0.214,-0.291,0.133,0.293,-0.119,-0.16,-0.283,-0.319,-0.109,0.134,0.208,-0.365,-0.205,-0.416,0.042,0.116,0.018,0.136,0.461,0.123,0.051,0.291,0.379,0.282,-0.312,0.073,0.037,0.053,-0.069,0.264,0.049,0.445],[0.059,0.324,0.024,0.368,0.409,0.513,0.156,-0.003,0.305,0.102,0.117,0.036,-0.155,0.179,0.148,0.239,-0.112,-0.03,0.34,0.073,-0.186,0.318,0.322,0.24,-0.067,-0.06,0.24,0.332,0.176,-0.253,-0.112,-0.086,-0.034,0.105,0.605,-0.024,-0.165,0.008,0.005,0.104,0.191,0.235,0.481,0.023,-0.176,0.386,0.1,-0.181,0.033,-0.101,0.306,-0.017,0.226,0.083,-0.065,-0.507,0.062,-0.211,-0.096,0.4,0.24,-0.292,-0.312,-0.228],[-0.005,0.263,0.678,0.309,0.268,0.419,0.352,0.177,0.51,0.592,0.554,0.326,0.227,0.288,0.262,0.113,-0.286,-0.167,-0.234,-0.391,-0.133,0.441,0.259,-0.204,-0.168,-0.26,-0.175,0.328,0.079,0.338,0.295,-0.142,-0.101,-0.33,-0.272,0.057,0.194,-0.252,-0.332,-0.044,-0.173,0.127,0.32,0.158,-0.604,-0.133,-0.012,0.297,-0.149,0.271,0.214,0.087,-0.324,-0.188,0.014,0.026,0.065,-0.15,-0.057,-0.046,-0.197,-0.378,0.157,0.069],[0.251,-0.418,-0.018,0.334,0.224,-0.01,-0.056,-0.179,-0.34,-0.385,-0.574,-0.282,0.074,0.359,0.033,-0.107,-0.013,-0.109,0.568,0.613,-0.012,0.074,0.177,0.057,-0.012,-0.354,0.012,0.127,-0.323,-0.059,-0.125,0.055,0.045,0.095,0.018,-0.272,-0.215,-0.181,-0.118,-0.202,-0.068,0.064,0.39,0.106,-0.068,-0.014,0.166,-0.028,-0.004,0.094,0.273,0.292,0.303,0.28,0.067,0.181,-0.62,-0.314,-0.535,-0.347,0.016,0.09,0.087,0.037],[-0.11,-0.095,0.296,0.456,-0.167,-0.283,-0.052,0.051,0.166,0.234,0.169,-0.274,-0.233,-0.272,-0.225,-0.158,0.134,0.699,0.768,-0.348,-0.172,0.157,0.052,0.156,0.576,0.555,0.552,-0.347,0.051,0.077,0.169,0.336,0.471,0.153,-0.116,-0.203,-0.124,-0.11,-0.105,-0.103,0.569,0.489,-0.238,-0.22,-0.207,-0.42,-0.282,-0.373,0.263,0.501,0.091,0.286,-0.07,-0.39,-0.272,0.082,-0.194,0.056,0.005,0.254,0.315,0.117,0.33,0.018],[-0.149,-0.186,-0.023,0.197,0.312,0.263,-0.119,-0.023,0.08,-0.439,-0.041,-0.072,-0.004,0.487,0.192,-0.094,0.055,-0.011,0.393,-0.106,-0.162,0.302,0.115,0.168,0.243,0.165,0.378,0.452,0.003,0.008,-0.118,0.229,0.052,0.211,0.064,0.177,-0.347,-0.093,-0.009,0.164,-0.017,0.159,0.391,-0.215,-0.411,0.145,0.033,0.026,0.003,0.083,0.503,0.114,0.216,0.3,0.242,0.007,-0.197,-0.198,-0.004,0.287,0.014,-0.171,0.071,0.067],[-0.71,-0.286,0.262,-0.04,0.25,0.284,-0.243,-0.451,-0.331,-0.066,0.185,-0.102,-0.585,-0.289,-0.138,0.106,-0.097,-0.221,0.035,-0.095,-0.662,-0.533,-0.646,-0.04,-0.302,-0.205,0.344,0.708,0.244,0.247,-0.443,-1.178,-0.4,-0.14,0.27,0.562,0.214,0.105,-0.358,-0.895,-0.212,0.08,0.471,0.75,-0.363,-0.485,-0.238,-0.02,0.168,0.162,0.531,0.74,-0.059,0.052,0.236,0.452,0.033,-0.129,0.084,0.204,0.262,0.141,0.126,0.748],[0.136,0.528,0.503,0.322,0.278,0.432,-0.148,-0.341,0.135,0.292,0.235,-0.23,-0.039,0.222,-0.114,-0.335,-0.118,-0.252,-0.794,-0.46,0.052,0.249,0.044,0.172,-0.529,-0.664,-0.469,0.824,0.718,-0.258,-0.196,0.168,-0.213,0.356,0.986,0.541,0.118,-0.223,-0.467,-0.327,-0.003,0.727,0.811,-0.343,-0.967,-0.097,0.156,-0.168,0.229,0.359,0.513,-0.56,-0.736,0.29,-0.097,-0.69,0.031,0.391,0.386,-0.37,-0.743,-0.438,-0.461,-0.89],[0.213,0.395,0.223,0.197,0.271,0.276,0.189,0.214,-0.085,0.03,0.363,0.402,0.04,-0.428,-0.429,0.131,0.004,-0.053,-0.32,0.05,-0.17,-0.455,-0.394,-0.484,-0.109,-0.026,0.011,-0.056,0.043,0.089,0.087,-0.058,-0.341,-0.327,-0.287,-0.287,-0.137,-0.207,-0.105,0.149,-0.427,-0.565,-0.376,0.162,0.104,-0.471,-0.229,0.323,0.479,0.257,0.567,0.613,0.161,-0.286,0.002,-0.046,1.024,0.452,0.476,0.164,-0.223,-0.375,-0.485,-0.159],[-0.282,0.012,0.187,0.126,0.271,0.252,-0.063,0.027,-0.22,0.317,0.437,0.245,0.455,0.24,0.425,0.655,-0.345,-0.585,-0.742,-0.881,-0.523,-0.356,-0.218,0.231,-0.624,-0.096,-0.546,-0.083,0.071,0.058,-0.29,-0.616,-0.296,0.246,-0.228,0.501,0.413,0.172,-0.036,-0.327,-0.127,0.332,-0.032,0.415,0.052,0.039,0.012,-0.022,-0.194,-0.207,0.267,0.164,-0.066,0.048,0.328,0.273,0.098,-0.019,0.078,-0.055,0.104,0.207,0.281,0.069],[0.198,0.213,-0.082,0.27,0.426,-0.379,-0.621,-1.044,-0.124,-0.33,-0.589,-0.037,0.058,-0.044,-0.322,-0.749,-0.151,-0.399,0.332,0.207,-0.13,-0.175,-0.486,-0.657,-0.198,-0.077,0.105,-0.449,-0.413,-0.439,-0.313,-0.198,-0.195,0.097,0.145,-0.635,-0.465,0.134,0.196,-0.143,-0.387,0.369,0.688,0.439,0.284,0.506,0.663,0.374,-0.65,-0.188,0.172,0.7,0.549,0.33,0.428,0.551,-0.708,-0.933,-0.301,-0.154,-0.202,0.18,0.284,-0.092],[0.014,0.254,0.015,0.334,0.378,0.175,0.085,-0.037,-0.134,0.005,0.187,0.133,0.309,-0.061,-0.136,0.058,-0.097,0.407,0.496,-0.135,-0.457,-0.099,-0.304,-0.098,-0.298,0.221,0.194,-0.133,-0.447,0.107,-0.062,0.019,-0.5,-0.074,0.071,-0.11,-0.42,0.114,-0.476,-0.138,-0.335,-0.431,0.051,-0.078,-0.183,-0.366,-0.852,-0.684,-0.101,-0.159,0.241,0.165,0.293,-0.128,-0.234,0.056,-0.064,-0.202,0.267,0.24,0.236,0.149,0.281,0.44],[0.311,0.203,-0.249,0.047,0.364,0.072,0.302,0.405,0.199,-0.164,-0.177,0.387,0.324,-0.099,0.382,0.005,0.315,-0.055,0.418,0.879,0.243,-0.39,-0.614,-0.168,0.105,-0.283,-0.084,0.356,0.058,-0.311,-0.595,-0.474,-0.465,-0.087,-0.103,-0.108,-0.109,-0.077,-0.034,0.004,-0.107,-0.064,-0.583,0.22,0.284,0.382,0.536,0.413,0.089,-0.199,-0.261,0.209,0.775,0.781,0.752,0.346,0.626,-0.511,-0.785,-0.946,-1.071,-0.578,-0.552,-0.196],[-0.287,-0.001,0.454,0.197,0.127,-0.048,-0.435,-0.008,-0.581,0.085,0.534,-0.443,0.009,0.442,0.137,-0.167,-0.829,-0.221,-0.559,-1.104,-0.515,0.146,0.513,0.536,-0.342,0.148,-0.544,-0.171,-0.129,-0.104,-0.005,0.502,0.038,0.361,-0.477,0.126,-0.742,-0.7,-0.357,0.486,0.27,0.55,0.493,0.085,-0.338,0.215,0.347,0.432,-0.032,-0.03,0.278,0.488,0.782,0.7,0.434,0.144,-0.522,-0.41,-0.171,-0.14,-0.116,0.115,-0.16,-0.18],[-0.09,-0.319,-0.367,-0.1,-0.052,-0.061,-0.206,-0.36,0.321,-0.255,-0.611,0.185,0.041,0.134,-0.029,-0.544,0.624,-0.246,-0.36,-0.098,-0.272,-0.175,0.13,-0.32,0.701,0.21,-0.354,-0.209,-0.218,0.129,0.097,-0.119,0.703,0.644,-0.001,-0.019,0.275,0.205,0.085,-0.435,-0.034,0.023,0.447,0.564,0.112,-0.014,0.263,-0.021,-0.147,-0.14,-0.161,-0.115,0.035,0.097,0.265,0.184,0.078,0.23,-0.083,-0.076,-0.162,0.205,0.085,-0.047]],[0.064,0.368,0.475,0.19,-0.027,-0.593,-0.004,-0.224,-0.354,0.202,0.158,-0.338,-0.165,-0.144,-0.141,-0.695,-0.118,0.232,-0.482,0.104,-0.258,-0.155,0.292,-0.116,0.39,0.371,0.127,0.202,0.639,-0.069,-0.342,0.089,0.195,-0.158,0.095,0.489,0.159,0.004,0.056,-0.415,0.413,-0.401,-0.064,0.295,0.027,-0.161,1.987,0.164,0.569,0.395,0.287,0.129,0.541,0.285,-0.339,0.276,0.193,0.035,-0.015,0.264,0.426,-0.2,0.344,0.203,0.293,0.153,-0.189,0.079,0.13,-0.256,0.033,-1.178,0.301,-0.153,0.622,0.085,-0.196,0.156,-0.263,-0.185,0.055,0.317,0.207,-0.029,0.158,0.225,0.444,-0.472,0.314,0.494,-0.305,0.081,0.324,-0.03,0.361,0.224],[[-1.551,0.47,0.748,0.273,0.165,0.374,-0.505,-1.02,-0.286,-0.063,-1.749,-0.341,0.243,0.165,-2.17,0.689,-0.527,-2.52,-0.393,-1.172,-1.304,-0.491,0.264,0.646,-0.434,-0.177,-1.14,-0.119,-1.342,-0.016,-0.769,-0.413,0.532,0.404,-0.072,-0.965,0.301,0.664,-1.182,-0.889,0.711,-1.009,0.877,-1.246,-0.219,1.063,0.111,0.152,0.731,0.508,-0.184,-0.51,-0.614,0.446,-0.151,0.595,-0.389,0.256,0.768,0.004,0.817,-1.501,-1.02,-0.071,-0.2,0.473,-0.89,0.568,0.545,-0.809,0.884,-0.608,-1.506,-0.0,0.032,0.717,0.0,0.221,-0.109,-1.909,-1.263,-0.011,0.339,0.089,0.365,0.164,0.321,-0.628,-0.903,-0.005,-1.241,0.566,0.55,0.326,0.45,-0.897],[0.019,-0.338,-0.004,0.503,0.093,1.057,0.535,0.428,1.542,0.333,0.012,0.395,0.326,0.366,0.125,0.432,0.166,0.038,0.481,0.215,0.63,0.143,0.014,-1.276,-0.366,-0.109,-0.079,-1.122,1.116,0.359,0.74,-0.983,0.054,0.177,-0.248,0.013,-0.015,0.133,1.191,-1.103,-2.639,-0.509,-0.894,1.107,-0.275,-0.065,2.349,-1.551,0.532,-0.383,-0.295,0.799,-1.783,-0.674,0.644,-0.545,-0.436,0.396,-0.661,-0.808,-0.347,0.134,-1.579,0.064,-0.307,0.955,0.115,-0.239,-0.256,-0.984,-0.544,1.505,-1.146,-0.0,-0.422,-0.038,0.002,-0.026,0.391,0.991,0.422,-0.082,-0.509,-0.608,-0.294,-0.542,-0.565,1.17,-0.556,0.625,0.058,-1.467,0.386,0.456,-0.767,-0.86],[-1.714,-0.411,0.616,-0.935,-0.04,-1.627,0.477,0.427,-0.519,0.405,-0.947,0.477,0.831,0.242,-0.897,-1.045,0.292,-1.02,0.407,-0.72,1.345,0.3,-0.482,0.628,0.532,-0.637,-2.777,0.05,0.454,0.071,-0.156,1.416,-0.74,0.227,0.453,-0.921,-0.928,0.35,-0.31,0.805,0.172,-0.758,0.946,-0.883,0.343,-0.773,-0.021,0.105,-0.034,0.1,-0.737,1.281,-2.386,-0.224,-0.136,1.091,0.019,-0.311,-0.164,-0.596,-0.619,-0.77,-0.689,0.582,-0.33,0.272,0.138,0.494,-0.227,-0.877,0.624,-2.453,-0.941,0.0,-1.318,0.781,0.009,0.641,1.234,-0.571,0.032,-0.206,-0.31,0.478,0.088,0.226,-0.431,0.296,1.702,0.158,0.269,0.722,-0.01,1.188,0.824,0.106],[0.621,0.067,0.402,0.339,0.4,-1.54,-0.613,0.114,0.337,0.41,0.38,0.409,-0.099,-0.945,0.553,-1.645,0.121,0.417,0.25,0.676,-0.035,0.189,0.499,0.67,-0.288,-0.258,0.876,0.684,0.675,0.33,0.006,0.189,0.128,-0.22,0.232,-0.317,-1.255,-1.474,0.676,0.883,-0.106,-1.526,-0.169,-0.638,-0.064,-0.404,-1.792,0.568,1.991,0.567,0.341,-1.269,-0.334,-1.566,-0.241,-0.237,-0.39,-1.976,0.282,0.42,-2.549,-1.111,0.741,-1.43,0.41,-0.713,0.095,0.156,0.186,0.608,0.468,-1.263,-0.465,0.0,-1.117,-1.205,0.009,-0.348,-0.931,1.128,-0.731,-0.13,0.205,0.103,-0.448,-0.655,-0.141,-0.963,-0.601,0.312,0.509,-0.147,-0.747,0.011,0.884,-0.103],[0.268,-0.29,-1.733,-0.248,0.373,0.655,1.507,-0.63,0.333,0.561,-0.71,-0.436,-0.82,0.459,0.179,0.359,-0.603,-0.378,0.195,0.846,0.292,0.276,-0.423,0.15,0.264,0.211,-0.302,0.212,-0.531,0.045,0.247,0.572,-0.283,-0.155,-0.633,1.052,0.303,-1.015,0.224,-1.466,0.468,1.894,-0.811,-1.076,-0.184,0.788,-0.136,0.895,0.123,-0.482,-0.342,-0.062,1.525,-0.33,0.513,-1.293,0.035,0.482,1.199,-0.46,-0.502,1.497,-1.455,-2.072,0.08,0.429,0.268,-0.751,-0.191,-1.826,-0.882,-0.065,1.008,0.0,1.289,-0.149,-0.001,-0.078,0.415,-0.094,0.608,-0.457,0.003,-0.426,0.353,0.498,-0.463,-0.353,-0.691,-0.341,-1.633,1.051,-0.722,-0.311,0.925,0.499],[0.336,0.263,-0.926,-0.568,-0.018,0.141,-0.27,0.519,-0.936,-1.74,0.965,-1.157,-0.188,0.193,0.247,0.125,-0.136,0.646,-0.529,-0.27,-0.85,-0.302,0.022,-1.764,-2.327,0.106,0.578,0.479,-0.422,-0.438,-0.638,0.687,0.493,-0.435,-0.5,0.21,1.219,0.068,-2.299,-0.165,0.414,0.184,-0.771,1.009,-0.568,0.667,0.61,1.159,-1.43,0.05,0.122,-1.325,0.402,0.538,-0.179,0.004,-0.249,-0.347,-0.253,0.521,0.324,0.877,0.561,-0.791,0.383,0.452,-0.095,0.217,0.325,2.421,-1.459,-0.584,0.739,-0.0,-0.781,-0.65,0.004,-0.886,-0.318,-1.71,0.616,-0.293,0.265,0.005,-0.345,0.251,-0.133,0.023,-1.328,0.899,0.803,-1.599,0.234,0.258,-0.449,0.362],[-0.291,-0.422,-2.627,0.244,0.015,-1.053,-2.326,-1.098,-0.091,0.512,0.574,-1.427,-0.692,0.295,-0.373,0.46,-0.429,-2.315,-0.678,-0.146,-1.386,-0.691,-0.522,0.298,-1.565,0.529,1.202,0.023,0.546,-0.024,0.585,-2.158,0.092,0.233,0.411,0.693,0.35,0.101,-0.112,-1.177,-0.069,-0.935,-1.007,0.78,0.611,0.45,0.181,-1.09,0.636,0.378,-0.272,1.476,-0.585,0.442,0.235,0.208,0.362,0.187,-0.435,-0.027,1.501,0.018,1.153,1.296,0.263,0.341,-0.623,-1.779,-0.705,-0.082,-0.544,0.409,-2.055,0.0,-1.475,0.498,-0.018,-1.458,-0.974,-1.057,-1.511,0.21,0.107,-0.447,0.426,0.376,0.38,0.486,-0.161,-1.195,0.795,0.23,0.372,-0.18,-0.404,0.23],[-0.314,0.435,0.294,0.105,-0.571,0.45,1.473,-1.13,-0.014,-0.536,-1.463,0.233,-0.582,-0.6,-0.911,0.465,0.233,-0.246,0.183,0.134,0.339,-0.27,0.244,0.489,0.412,-0.567,-0.042,0.055,-0.023,-0.293,0.693,-1.154,-0.418,-1.362,0.003,-0.43,-0.892,0.297,0.191,2.073,0.222,1.179,0.856,0.051,0.272,-0.424,1.029,0.949,-1.399,-0.417,-0.102,0.792,1.324,-0.212,-0.396,-2.363,-0.267,0.112,0.981,0.425,-0.156,-1.92,1.045,0.309,-0.302,-0.006,0.145,-0.16,-0.119,1.273,0.055,-0.23,-0.248,-0.0,0.167,0.404,-0.0,0.187,0.602,0.478,0.185,-0.516,-0.18,0.43,-0.918,-1.105,-0.531,-0.729,0.892,-0.127,0.545,0.079,-0.757,-2.113,-0.005,-0.761],[0.153,0.079,-0.232,0.3,-0.354,-1.422,-0.532,-0.799,-0.802,0.308,-0.102,0.017,0.097,0.017,0.861,-0.233,0.203,0.056,0.232,0.566,-0.742,0.296,0.047,0.51,0.465,0.082,-0.236,-0.683,-0.77,0.35,-0.305,-1.418,-0.681,0.336,0.167,-0.981,0.114,-0.569,-0.72,0.391,-0.348,-1.153,0.051,0.085,0.485,-1.845,-3.414,-1.422,-1.314,-0.226,0.042,0.7,-2.321,0.229,0.073,0.788,0.553,0.175,-1.211,0.33,-0.105,-1.37,0.366,0.724,0.166,-0.466,0.355,-0.096,-0.071,-0.468,0.074,-0.524,0.615,0.0,0.18,-0.126,-0.001,-0.013,-0.292,-0.069,-0.203,0.342,0.543,0.341,0.107,-0.099,0.354,-0.299,0.618,-0.31,0.024,-0.85,0.061,0.326,-2.917,0.544],[0.54,-0.037,0.693,0.346,-0.144,0.127,-0.381,0.729,-0.484,-2.052,0.69,0.073,0.202,-1.393,0.416,-0.733,0.036,1.419,-0.068,-1.525,-0.493,0.299,0.438,0.372,0.78,-0.119,-0.232,-0.765,-1.21,-0.306,-2.003,0.886,-0.052,0.105,-0.141,-1.398,0.595,0.383,0.076,-1.43,0.537,0.514,1.25,-2.059,-0.328,-0.113,-2.867,-0.067,-1.856,-0.171,0.452,-1.663,0.255,0.186,-1.124,0.583,0.101,0.32,-1.104,0.035,-0.914,0.192,-0.32,0.123,0.194,-0.899,0.168,0.399,0.388,-1.452,0.551,0.405,0.549,0.0,1.313,-0.434,0.007,0.176,-1.716,0.032,-0.887,0.407,-0.253,0.302,-0.143,-0.112,0.038,-0.626,-1.096,-0.095,-1.083,0.108,-0.013,-0.448,0.281,1.136]],[-0.142,0.042,-0.056,-0.173,0.026,0.112,0.366,-0.022,0.107,0.272]];

  /* ============================================================ RUNNER */
  const FIELDS = { ice: makeIce, lasers: () => makeLasers(false), kan: makeKan, kantask: makeKanTask, digits: () => makeLasers(true) };
  const KEYS = Object.keys(FIELDS);
  let key = new URLSearchParams(location.search).get('field');
  if (!FIELDS[key]) {
    let last = null;
    try { last = sessionStorage.getItem('nm-field'); } catch (e) { /* storage unavailable */ }
    // drawing needs a drag, which on touch screens would fight page scrolling: offer it, but don't land on it
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    // the first page of a visit shows one of the three physics fields; the interactive ones join once you move around the site
    let first = true;
    try { first = !sessionStorage.getItem('nm-visited'); sessionStorage.setItem('nm-visited', '1'); } catch (e) { /* storage unavailable */ }
    try { if (document.referrer && new URL(document.referrer).host === location.host) first = false; } catch (e) { /* no referrer */ }
    const pool = first ? ['ice', 'lasers', 'kan'] : KEYS;
    const opts = pool.filter(k => k !== last && !(coarse && k === 'digits'));
    key = opts[(Math.random() * opts.length) | 0];
  }
  let field;
  const capEl = document.getElementById('field-caption'), pick = document.getElementById('field-pick'), outEl = document.getElementById('field-out'), ctlEl = document.getElementById('field-ctl');

  // film grain tile
  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  (() => {
    const g = grain.getContext('2d'), im = g.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  })();
  let grainPat = null, scan = null, vig = null;

  // A page can start inside a frame that has no size yet (the artifact viewer does this).
  // Nothing is built or drawn until the canvas has a real size; a ResizeObserver catches it.
  let sized = false, built = false;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    sized = r.width >= 8 && r.height >= 8;
    if (!sized) return;
    W = r.width; H = r.height;
    for (const c of [canvas, buf]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    view.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    b1.width = Math.max(1, Math.round(W / 4)); b1.height = Math.max(1, Math.round(H / 4));
    b2.width = Math.max(1, Math.round(W / 16)); b2.height = Math.max(1, Math.round(H / 16));
    grainPat = view.createPattern(grain, 'repeat');
    // scanlines: one dark line every 3 css px
    const s = document.createElement('canvas'); s.width = 4; s.height = 3;
    const sx = s.getContext('2d'); sx.fillStyle = 'rgba(0,0,0,.13)'; sx.fillRect(0, 2, 4, 1);
    scan = view.createPattern(s, 'repeat');
    vig = view.createRadialGradient(W * .55, H * .42, Math.min(W, H) * .2, W * .5, H * .5, Math.hypot(W, H) * .62);
    vig.addColorStop(0, 'rgba(7,7,7,0)'); vig.addColorStop(1, 'rgba(7,7,7,.9)');
  }

  let fresh = true, frame = 0;
  function showOut() {
    if (!outEl) return;
    const on = typeof field.out === 'function' && field.out(outEl) !== false;
    outEl.hidden = !on; if (!on) outEl.textContent = '';
  }
  function render() {
    if (!built) return;
    const L = field.look || {};
    // phosphor persistence: fade the previous frame rather than clearing it
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = (!fresh && L.persist) ? rgba(INK_RGB, 1 - L.persist) : INK;
    ctx.fillRect(0, 0, W, H); fresh = false;
    field.draw();

    // two-level bloom from downsampled copies
    b1x.globalCompositeOperation = 'copy'; b1x.drawImage(buf, 0, 0, b1.width, b1.height);
    b2x.globalCompositeOperation = 'copy'; b2x.drawImage(b1, 0, 0, b2.width, b2.height);
    view.globalCompositeOperation = 'source-over'; view.globalAlpha = 1;
    view.drawImage(buf, 0, 0, W, H);
    view.globalCompositeOperation = 'lighter';
    view.globalAlpha = .45 * (L.bloom || .6); view.drawImage(b1, 0, 0, W, H);
    view.globalAlpha = .8 * (L.bloom || .6); view.drawImage(b2, 0, 0, W, H);

    // slow drifting scanlines, grain, vignette
    view.globalCompositeOperation = 'source-over'; view.globalAlpha = 1;
    view.save(); view.translate(0, (frame * .15) % 3); view.fillStyle = scan; view.fillRect(0, -3, W, H + 6); view.restore();
    view.save(); view.globalCompositeOperation = 'overlay'; view.globalAlpha = .1;
    view.translate((Math.random() * 160) | 0, (Math.random() * 160) | 0); view.fillStyle = grainPat; view.fillRect(-160, -160, W + 160, H + 160);
    view.restore();
    view.fillStyle = vig; view.fillRect(0, 0, W, H);
    frame++;
    if (frame % 6 === 0) showOut();
  }

  // quiet selector: the three system names, current one lit
  const btns = {};
  if (pick) KEYS.forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = FIELDS[k]().name;
    b.addEventListener('click', () => { if (k !== key) use(k); });
    pick.appendChild(b); btns[k] = b;
  });

  function use(k) {
    key = k;
    try { sessionStorage.setItem('nm-field', k); } catch (e) { /* storage unavailable */ }
    field = FIELDS[k](); built = false;
    rebuild();
    if (capEl) capEl.textContent = field.caption;
    if (built) showOut();
    if (ctlEl) {
      ctlEl.onclick = null; ctlEl.innerHTML = '';
      ctlEl.hidden = typeof field.controls !== 'function';
      if (!ctlEl.hidden) field.controls(ctlEl);
    }
    canvas.parentElement.style.touchAction = field.draws ? 'none' : '';
    KEYS.forEach(j => btns[j] && btns[j].setAttribute('aria-pressed', j === k ? 'true' : 'false'));
  }

  let last = null;
  const host = canvas.parentElement;
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  host.addEventListener('pointerdown', e => {
    if (e.target.closest('a, button') || e.button > 0) return;
    const p = at(e); last = p;
    if (!built) return;
    if (field.down) { field.down(p[0], p[1]); if (field.draws) host.setPointerCapture(e.pointerId); }
    if (reduced) { field.step(); render(); }
  });
  host.addEventListener('pointermove', e => {
    if (e.target.closest('a, button') && !(field.draws && e.buttons)) return;
    if (!built) return;
    const p = at(e);
    if (last) field.pointer(last[0], last[1], p[0], p[1], e.buttons);
    last = p;
    if (reduced) { field.step(); render(); }
  });
  const lift = () => { if (built && field.up) field.up(); };
  host.addEventListener('pointerup', lift);
  host.addEventListener('pointercancel', lift);
  host.addEventListener('pointerleave', () => { last = null; });

  function rebuild() {
    resize();
    if (!sized) { built = false; return; }
    try { field.build(); built = true; fresh = true; render(); showOut(); }
    catch (err) { built = false; console.error('field', key, err); if (key !== 'ice') use('ice'); }
  }

  let raf = 0, visible = true;
  const loop = () => {
    if (built) {
      try { field.step(); render(); }
      catch (err) { console.error('field', key, err); built = false; if (key !== 'ice') use('ice'); }
    }
    raf = requestAnimationFrame(loop);
  };
  const run = on => { cancelAnimationFrame(raf); if (on && !reduced) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; run(visible && !document.hidden); }).observe(canvas);
  document.addEventListener('visibilitychange', () => run(visible && !document.hidden));
  let rt, lastW = 0, lastH = 0;
  const onSize = () => {
    const r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return;
    lastW = r.width; lastH = r.height;
    clearTimeout(rt);
    // first real size: build at once; later changes: wait for the resize to settle
    if (!built) rebuild(); else rt = setTimeout(rebuild, 200);
  };
  if (window.ResizeObserver) new ResizeObserver(onSize).observe(canvas);
  window.addEventListener('resize', onSize);

  use(key);
})();
