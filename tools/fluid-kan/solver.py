import numpy as np
NX, NY = 96, 54
NU = 0.02            # viscosity (grid units)
JACOBI = 40
VMAX = 1.5           # cap on speed, cells per step

def roll(a, dx, dy): return np.roll(np.roll(a, dx, 1), dy, 0)
def bilerp(f, x, y):
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    x0 %= NX; y0 %= NY; x1 = (x0 + 1) % NX; y1 = (y0 + 1) % NY
    return (f[y0, x0] * (1 - fx) * (1 - fy) + f[y0, x1] * fx * (1 - fy) + f[y1, x0] * (1 - fx) * fy + f[y1, x1] * fx * fy)
YY, XX = np.mgrid[0:NY, 0:NX].astype(float)
def advect(f, u, v): return bilerp(f, XX - u, YY - v)
def lap(f): return roll(f, 1, 0) + roll(f, -1, 0) + roll(f, 0, 1) + roll(f, 0, -1) - 4 * f
def momentum(u, v):
    """the part the KAN learns: semi-Lagrangian advection plus viscosity (before projection)"""
    ua, va = advect(u, u, v), advect(v, u, v)
    return ua + NU * lap(ua), va + NU * lap(va)
def project(u, v, it=JACOBI):
    div = 0.5 * (roll(u, -1, 0) - roll(u, 1, 0) + roll(v, 0, -1) - roll(v, 0, 1))
    p = np.zeros_like(u)
    for _ in range(it): p = 0.25 * (roll(p, 1, 0) + roll(p, -1, 0) + roll(p, 0, 1) + roll(p, 0, -1) - div)
    u = u - 0.5 * (roll(p, -1, 0) - roll(p, 1, 0)); v = v - 0.5 * (roll(p, 0, -1) - roll(p, 0, 1))
    return u, v
def clampv(u, v):
    s = np.sqrt(u * u + v * v); k = np.minimum(1, VMAX / (s + 1e-9)); return u * k, v * k
def stencil(u, v):
    """18 inputs per cell: u then v over the 3x3 neighbourhood, row-major (dy, dx) in -1..1"""
    out = []
    for f in (u, v):
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                out.append(roll(f, -dx, -dy))   # value at (x+dx, y+dy)
    return np.stack(out, -1)   # (NY, NX, 18)

class Forcing:
    """random stirring for data: drifting gaussian pushes plus a few slow jets"""
    def __init__(self, rng):
        self.rng = rng; self.blobs = []
        self.jets = [dict(x=rng.uniform(0, NX), y=rng.uniform(0, NY), a=rng.uniform(0, 6.28), w=rng.uniform(-.03, .03)) for _ in range(3)]
    def apply(self, u, v, t):
        r = self.rng
        if r.random() < .08:
            self.blobs.append(dict(x=r.uniform(0, NX), y=r.uniform(0, NY), dx=r.normal(0, 1), dy=r.normal(0, 1), life=r.integers(5, 25), s=r.uniform(2, 5), f=r.uniform(.05, .35)))
        for b in self.blobs:
            g = np.exp(-(((XX - b['x'] + NX / 2) % NX - NX / 2) ** 2 + ((YY - b['y'] + NY / 2) % NY - NY / 2) ** 2) / (2 * b['s'] ** 2))
            n = np.hypot(b['dx'], b['dy']) + 1e-9
            u = u + b['f'] * g * b['dx'] / n; v = v + b['f'] * g * b['dy'] / n
            b['x'] += b['dx'] * .7; b['y'] += b['dy'] * .7; b['life'] -= 1
        self.blobs = [b for b in self.blobs if b['life'] > 0]
        for j in self.jets:
            j['a'] += j['w']
            g = np.exp(-(((XX - j['x'] + NX / 2) % NX - NX / 2) ** 2 + ((YY - j['y'] + NY / 2) % NY - NY / 2) ** 2) / 8)
            u = u + .04 * g * np.cos(j['a']); v = v + .04 * g * np.sin(j['a'])
        return u, v

def features(u, v):
    """NCA-style perception per cell: value, first and second derivatives, for u and v (12 features)"""
    out = []
    for f in (u, v):
        E, Wf, S, Nf = roll(f, -1, 0), roll(f, 1, 0), roll(f, 0, -1), roll(f, 0, 1)
        SE, SW, NE, NW = roll(f, -1, -1), roll(f, 1, -1), roll(f, -1, 1), roll(f, 1, 1)
        out += [f, .5 * (E - Wf), .5 * (S - Nf), E - 2 * f + Wf, S - 2 * f + Nf, .25 * (SE - SW - NE + NW)]
    return np.stack(out, -1)
class Forcing2(Forcing):
    """stronger stirring, closer to what a pointer does"""
    def apply(self, u, v, t):
        r = self.rng
        if r.random() < .12:
            self.blobs.append(dict(x=r.uniform(0, NX), y=r.uniform(0, NY), dx=r.normal(0, 1), dy=r.normal(0, 1), life=r.integers(4, 30), s=r.uniform(1.6, 4), f=r.uniform(.05, .45)))
        return Forcing.apply(self, u, v, t)
