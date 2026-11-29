import numpy as np, pickle, sys
import kan2 as K
files = sys.argv[1].split(','); init_from = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '-' else None; EP = int(sys.argv[3]) if len(sys.argv) > 3 else 8
rng = np.random.default_rng(0)
X = np.concatenate([np.load(f)['X'] for f in files]); Y = np.concatenate([np.load(f)['Y'] for f in files])
if init_from: P = pickle.load(open(init_from, 'rb'))
else:
    P = K.init(rng); P['SC'] = np.percentile(np.abs(X), 99.7, axis=0) + 1e-6; P['SY'] = float(np.percentile(np.abs(Y), 99.7))
Yn = Y / P['SY']; w = np.ones(len(X))
idx = rng.permutation(len(X)); te = idx[:20000]; tr = idx[20000:]
keys = ['a1', 'c1', 'b1', 'a2', 'c2', 'b2']
m = {k: np.zeros_like(P[k]) for k in keys}; s = {k: np.zeros_like(P[k]) for k in keys}; lr, t = 3e-3, 0
for ep in range(EP):
    p = rng.permutation(tr)
    for i in range(0, len(p) - 1024, 1024):
        b = p[i:i + 1024]; loss, g = K.grads(P, X[b], Yn[b], w[b]); t += 1
        for k in keys:
            gk = g[k] + 1e-5 * P[k]; m[k] = .9 * m[k] + .1 * gk; s[k] = .999 * s[k] + .001 * gk * gk
            P[k] -= lr * (m[k] / (1 - .9 ** t)) / (np.sqrt(s[k] / (1 - .999 ** t)) + 1e-8)
    lr *= .75
    yt = K.predict(P, X[te]); rel = np.sqrt(((yt - Y[te]) ** 2).sum() / (Y[te] ** 2).sum())
    print(f'epoch {ep} held-out one-step relative error {rel:.3f}', flush=True)
pickle.dump(P, open('kan2.pkl', 'wb'))
