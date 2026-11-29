# Write the trained fluid KAN (kan2.pkl) as the JSON that js/fields.js embeds as FLUID_KAN.
import numpy as np, pickle, json, sys
import kan2 as K
P = pickle.load(open(sys.argv[1] if len(sys.argv) > 1 else 'kan2.pkl', 'rb'))
out = dict(SC=np.round(P['SC'], 6).tolist(), SY=float(P['SY']), K1=K.K1, R1=K.R1, K2=K.K2, R2=K.R2, H1=float(K.H1), H2=float(K.H2),
           NI=K.NI, NH=K.NH, NO=K.NO, ZR=4.5, ALPHA=.1, DRAG=.01,
           a1=np.round(P['a1'], 4).tolist(), c1=np.round(P['c1'], 4).tolist(), b1=np.round(P['b1'], 4).tolist(),
           a2=np.round(P['a2'], 4).tolist(), c2=np.round(P['c2'], 4).tolist(), b2=np.round(P['b2'], 5).tolist())
open('fluid_kan.json', 'w').write(json.dumps(out, separators=(',', ':')))
