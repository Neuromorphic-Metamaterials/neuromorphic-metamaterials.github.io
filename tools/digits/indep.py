import sys, json, math, numpy as np
exec(open('robust.py').read().split("T={")[0].replace("W1,b1,W2,b2=[np.array(a) for a in json.load(open(sys.argv[1] if len(sys.argv)>1 else 'digits_w.json'))]",""))
import numpy as np
rng=np.random.default_rng(99)
exec("def perturb" + open('robust.py').read().split("def perturb")[1].split("ok=n=0")[0])
U={
0:[[(-45,-100),(45,-100),(50,100),(-50,100),(-45,-100)]],
1:[[(25,-100),(-20,100)]],
2:[arc(0,-40,50,60,190,340)+[(-50,100),(50,100)]],
3:[[(-40,-100),(40,-80),(0,0),(45,55),(-40,100)]],
4:[[(-30,-100),(-35,15),(55,15)],[(25,-45),(25,100)]],
5:[[(50,-100),(-40,-100),(-40,-10),(40,-10),(50,60),(0,100),(-50,80)]],
6:[[(30,-100),(-40,0),(-40,90),(40,90),(40,20),(-40,20)]],
7:[[(-50,-100),(50,-100),(50,-80),(0,100)]],
8:[[(-40,-100),(40,-100),(40,0),(-45,0),(-45,100),(45,100),(45,0),(-40,0),(-40,-100)]],
9:[[(50,-30),(-50,-30),(-50,-100),(50,-100),(50,100)]],
}
for f in sys.argv[1:]:
    W1,b1,W2,b2=[np.array(a) for a in json.load(open(f))]
    def pred(v):
        h=np.maximum(0,W1@v+b1); return (W2@h+b2).argmax()
    tot=0; per={}
    for k,s in U.items():
        c=sum(pred(raster(perturb(s), lw=rng.uniform(2.8,4.4)))==k for _ in range(50)); per[k]=c/50; tot+=c
    print(f, 'overall', tot/500, per)
