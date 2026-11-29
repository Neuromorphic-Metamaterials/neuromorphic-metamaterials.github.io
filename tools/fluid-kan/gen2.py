import numpy as np, pickle, sys
from solver import *
tag = sys.argv[1]; P = pickle.load(open(sys.argv[2], 'rb')) if len(sys.argv) > 2 else None
if P is not None: from kan2 import predict
rng = np.random.default_rng(abs(hash(tag)) % 2**31)
X = []; Y = []
for run in range(6):
    u = np.zeros((NY, NX)); v = u.copy(); F = Forcing2(rng)
    for t in range(500):
        u, v = F.apply(u, v, t); u, v = clampv(u, v)
        um, vm = momentum(u, v)
        if t > 20 and t % 3 == 0:
            Fe = features(u, v).reshape(-1, 12); D = np.stack([um - u, vm - v], -1).reshape(-1, 2)
            m = np.sqrt((D ** 2).sum(1)); pr = m + .3 * m.mean() + 1e-9; pr /= pr.sum()   # favour active cells
            idx = rng.choice(len(Fe), 400, replace=False, p=pr); X.append(Fe[idx]); Y.append(D[idx])
        if P is None: u, v = project(um, vm)
        else:
            Dk = predict(P, features(u, v).reshape(-1, 12)).reshape(NY, NX, 2); u, v = project(u + Dk[..., 0], v + Dk[..., 1])
X = np.concatenate(X); Y = np.concatenate(Y); np.savez_compressed(f'f_{tag}.npz', X=X, Y=Y); print(tag, X.shape, flush=True)
