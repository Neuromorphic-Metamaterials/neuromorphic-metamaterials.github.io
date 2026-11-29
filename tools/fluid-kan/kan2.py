import numpy as np
K1, R1, K2, R2 = 8, 1.1, 8, 3.0
G1 = np.linspace(-R1, R1, K1); H1 = (G1[1] - G1[0]) * 1.1
G2 = np.linspace(-R2, R2, K2); H2 = (G2[1] - G2[0]) * 1.1
NI, NH, NO = 12, 24, 2
SC = None; SY = None   # per-feature input scales and output scale, set from data
def init(rng):
    return dict(a1=rng.normal(0, .3, (NI, NH)), c1=rng.normal(0, .05, (NI, NH, K1)), b1=np.zeros(NH),
                a2=rng.normal(0, .2, (NH, NO)), c2=rng.normal(0, .05, (NH, NO, K2)), b2=np.zeros(NO))
def basis(x, G, H): d = (x[..., None] - G) / H; return np.exp(-d * d), d
def forward(P, X):
    x = np.clip(X / P['SC'], -1, 1); B1, _ = basis(x, G1, H1)
    z = x @ P['a1'] + np.einsum('nik,ijk->nj', B1, P['c1']) + P['b1']
    zc = np.clip(z, -4.5, 4.5); B2, d2 = basis(zc, G2, H2)
    y = zc @ P['a2'] + np.einsum('njk,jok->no', B2, P['c2']) + P['b2']
    return y, (x, B1, z, zc, B2, d2)
def grads(P, X, T, w):
    y, (x, B1, z, zc, B2, d2) = forward(P, X); n = w.sum()
    dy = 2 * (y - T) * w[:, None] / n; g = {}
    g['b2'] = dy.sum(0); g['a2'] = zc.T @ dy; g['c2'] = np.einsum('njk,no->jok', B2, dy)
    dB2 = B2 * (-2 * d2 / H2)
    dz = (dy @ P['a2'].T + np.einsum('no,njk,jok->nj', dy, dB2, P['c2'])) * (np.abs(z) < 4.5)
    g['b1'] = dz.sum(0); g['a1'] = x.T @ dz; g['c1'] = np.einsum('nik,nj->ijk', B1, dz)
    return (((y - T) ** 2).sum(1) * w).sum() / n, g
def predict(P, X): return forward(P, X)[0] * P['SY']
