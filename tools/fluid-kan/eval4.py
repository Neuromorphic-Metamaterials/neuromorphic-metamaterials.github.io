import numpy as np, pickle
from solver import *
from kan2 import predict
P = pickle.load(open('kan2_base.pkl', 'rb'))
def mk(alpha, gam):
    def kanm(u, v):
        D = predict(P, features(u, v).reshape(-1, 12)).reshape(NY, NX, 2); du, dv = D[..., 0], D[..., 1]
        du = du + alpha * lap(du); dv = dv + alpha * lap(dv)
        return (u + du) * (1 - gam), (v + dv) * (1 - gam)
    return kanm
def run(alpha, gam):
    kanm = mk(alpha, gam); rng = np.random.default_rng(321); res = {30: [], 100: []}
    for trial in range(4):
        u = np.zeros((NY, NX)); v = u.copy(); F = Forcing2(rng)
        for t in range(300): u, v = F.apply(u, v, t); u, v = clampv(u, v); u, v = project(*momentum(u, v))
        a, b, c, d = u, v, u.copy(), v.copy()
        for t in range(1, 101):
            a, b = project(*momentum(a, b)); c, d = project(*kanm(c, d))
            if t in res: res[t].append(np.corrcoef(np.r_[a.ravel(), b.ravel()], np.r_[c.ravel(), d.ravel()])[0, 1])
    E = []
    for seed in (99, 7):
        Fa = Forcing2(np.random.default_rng(seed)); Fb = Forcing2(np.random.default_rng(seed))
        ua = np.zeros((NY, NX)); va = ua.copy(); ub = ua.copy(); vb = ua.copy(); ea = []; eb = []
        for t in range(1500):
            ua, va = Fa.apply(ua, va, t); ua, va = clampv(ua, va); ua, va = project(*momentum(ua, va))
            ub, vb = Fb.apply(ub, vb, t); ub, vb = clampv(ub, vb); ub, vb = project(*kanm(ub, vb))
            if t > 200: ea.append((ua**2+va**2).mean()); eb.append((ub**2+vb**2).mean())
        E.append((np.mean(ea), np.mean(eb)))
    print(f'smoothing {alpha:.2f} drag {gam:.3f}: corr@30 {np.mean(res[30]):.3f} @100 {np.mean(res[100]):.3f} | energy solver {np.mean([e[0] for e in E]):.3f} kan {np.mean([e[1] for e in E]):.3f}', flush=True)
for a, g in [(.1, .007), (.1, .008), (.1, .009)]: run(a, g)
