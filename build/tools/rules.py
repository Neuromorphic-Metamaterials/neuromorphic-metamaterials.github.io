"""Divider rules for the news page, drawn from our own systems (written to assets/rules/*.svg).
voronoi: an extended Voronoi tessellation; kan: several learned-looking edge functions overlaid;
iv: one I-V-like curve with many turning points and sampled 'measurement' dots;
asi: a strip of square artificial spin ice; graph: a random network-laser graph."""
import numpy as np, math, os
from scipy.spatial import Voronoi, Delaunay

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "site", "assets", "rules"); os.makedirs(OUT, exist_ok=True)
C = "#e8e4d8"; W, H = 640, 44
rng = np.random.default_rng(11)
def svg(body, w=W, h=H, stretch=True):
    par = ' preserveAspectRatio="none"' if stretch else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"{par}>{body}</svg>'
def poly(pts):
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)

# voronoi: jittered seeds in a long strip, edges only, clipped to the box
pts = np.column_stack([rng.uniform(-40, W + 40, 150), rng.uniform(-30, H + 30, 150)])
vor = Voronoi(pts); segs = []
for (a, b) in vor.ridge_vertices:
    if a < 0 or b < 0: continue
    p, q = vor.vertices[a], vor.vertices[b]
    if (min(p[0], q[0]) > W + 5) or (max(p[0], q[0]) < -5) or (min(p[1], q[1]) > H + 5) or (max(p[1], q[1]) < -5): continue
    segs.append(f"M{p[0]:.1f},{p[1]:.1f} L{q[0]:.1f},{q[1]:.1f}")
open(f"{OUT}/voronoi.svg", "w").write(svg(f'<path d="{" ".join(segs)}" fill="none" stroke="{C}" stroke-width="2" vector-effect="non-scaling-stroke"/>'))

# kan: overlaid edge functions, each a sum of many narrow bumps and sharp steps: lots of turning points
x = np.linspace(0, 1, 900); body = []
for k, (op, sw) in enumerate([(1, 2.3), (.7, 1.8), (.45, 1.4)]):
    f = sum(rng.uniform(-1, 1) * np.tanh((x - rng.uniform(0, 1)) * rng.uniform(25, 70)) for _ in range(6))
    f += sum(rng.uniform(-1.4, 1.4) * np.exp(-((x - rng.uniform(0, 1)) / rng.uniform(.008, .03)) ** 2) for _ in range(26))
    f += .35 * np.sin(x * rng.uniform(40, 70) + rng.uniform(0, 6))
    f = (f - f.mean()) / (np.abs(f - f.mean()).max() + 1e-9)
    body.append(f'<path d="{poly(zip(x * W, H / 2 - f * (H / 2 - 3)))}" fill="none" stroke="{C}" stroke-opacity="{op}" stroke-width="{sw}" vector-effect="non-scaling-stroke"/>')
open(f"{OUT}/kan.svg", "w").write(svg("".join(body)))

# iv: an I-V-like sweep with negative-differential-resistance wiggles: steps, peaks and valleys
u = np.linspace(-1, 1, 900)
iv = .35 * np.tanh(3 * u) + .32 * np.sin(23 * u + .4) * np.exp(-((u - .1) / .9) ** 2) + .16 * np.sin(57 * u + 1.1) \
     + .22 * np.tanh(40 * (u - .35)) - .2 * np.tanh(35 * (u + .5)) + .12 * np.exp(-((u - .72) / .04) ** 2) - .15 * np.exp(-((u + .15) / .05) ** 2)
iv /= np.abs(iv).max(); X = (u + 1) / 2 * W; Y = H / 2 - iv * (H / 2 - 5)
dots = "".join(f'<circle cx="{X[i]:.1f}" cy="{Y[i]:.1f}" r="2.9" fill="{C}"/>' for i in range(10, 900, 30))
open(f"{OUT}/iv.svg", "w").write(svg(f'<path d="{poly(zip(X, Y))}" fill="none" stroke="{C}" stroke-width="2.2" vector-effect="non-scaling-stroke"/>{dots}', stretch=True))

# asi: one repeating tile of square spin ice (two rows of horizontal islands, vertical ones between)
a = 28; tw, th = a * 2, H
isl = []
def bar(cx, cy, horiz):
    w, h = (a * .64, 6.6) if horiz else (6.6, a * .64)
    isl.append(f'<rect x="{cx - w / 2:.1f}" y="{cy - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="2.6" fill="{C}"/>')
y1, y2 = 8, 8 + a
for i in range(2):
    bar(a * i + a / 2, y1, True); bar(a * i + a / 2, y2, True); bar(a * i, (y1 + y2) / 2, False)
open(f"{OUT}/asi.svg", "w").write(svg("".join(isl), tw, th, stretch=False))

# graph: a random geometric (Gabriel-like) graph of laser cavities
P = np.column_stack([rng.uniform(4, W - 4, 120), rng.uniform(5, H - 5, 120)])
tri = Delaunay(P); E = set()
for s in tri.simplices:
    for i in range(3):
        p, q = sorted((s[i], s[(i + 1) % 3]))
        m = (P[p] + P[q]) / 2; r = np.linalg.norm(P[p] - P[q]) / 2
        if np.all(np.linalg.norm(P - m, axis=1) >= r - 1e-6): E.add((p, q))       # Gabriel condition
lines = " ".join(f"M{P[p][0]:.1f},{P[p][1]:.1f} L{P[q][0]:.1f},{P[q][1]:.1f}" for p, q in E)
nodes = "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.1" fill="{C}"/>' for x, y in P)
open(f"{OUT}/graph.svg", "w").write(svg(f'<path d="{lines}" stroke="{C}" stroke-width="1.6" stroke-opacity=".9" fill="none" vector-effect="non-scaling-stroke"/>{nodes}'))
print("rules ok")
