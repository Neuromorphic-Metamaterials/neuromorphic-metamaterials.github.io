import json, numpy as np, math, random, sys
from PIL import Image, ImageDraw
rng=np.random.default_rng(5); random.seed(5)
W1,b1,W2,b2=[np.array(a) for a in json.load(open(sys.argv[1] if len(sys.argv)>1 else 'digits_w.json'))]
def raster(strokes, lw=3.6):
    xs=[p[0] for s in strokes for p in s]; ys=[p[1] for s in strokes for p in s]
    x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys); side=max(x1-x0,y1-y0,20); sc=30/side
    ox=16-(x0+x1)/2*sc; oy=16-(y0+y1)/2*sc; S=8; im=Image.new('L',(32*S,32*S)); d=ImageDraw.Draw(im)
    for s in strokes:
        pts=[((p[0]*sc+ox)*S,(p[1]*sc+oy)*S) for p in s]
        if len(pts)>1: d.line(pts,fill=255,width=int(lw*S),joint='curve')
        for q in pts: d.ellipse([q[0]-lw*S/2,q[1]-lw*S/2,q[0]+lw*S/2,q[1]+lw*S/2],fill=255)
    a=np.array(im.resize((32,32),Image.BOX))/255.
    return a.reshape(8,4,8,4).mean(axis=(1,3)).ravel()
def predict(v):
    h=np.maximum(0,W1@v+b1); z=W2@h+b2; return z.argmax()
def arc(cx,cy,rx,ry,a0,a1,n=18): return [(cx+rx*math.cos(math.radians(a0+(a1-a0)*k/n)), cy+ry*math.sin(math.radians(a0+(a1-a0)*k/n))) for k in range(n+1)]
T={
 0:[[arc(0,0,60,100,-90,270,26)],[arc(0,0,45,100,-100,265,26)]],
 1:[[[(0,-100),(0,100)]],[[(-25,-70),(0,-100),(0,100)]],[[(-25,-70),(0,-100),(0,100)],[(-30,100),(30,100)]]],
 2:[[arc(0,-50,55,50,200,360)+[(-55,100),(60,100)]],[[(-60,-60),(-20,-100),(40,-95),(60,-50),(-60,100),(65,100)]]],
 3:[[arc(0,-50,50,50,200,450)+arc(0,50,55,50,-90,160)],[[(-50,-100),(50,-100),(0,-10)]+arc(0,45,55,55,-90,160)]],
 4:[[[(30,100),(30,-100),(-60,40),(60,40)]],[[(-40,-100),(-50,20),(50,20)],[(30,-60),(30,100)]],[[(-40,-100),(-50,20),(55,20)],[(35,-100),(30,100)]]],
 5:[[[(50,-100),(-40,-100),(-50,-10)]+arc(0,40,55,55,-120,150)],[[(-40,-100),(-50,-10)]+arc(0,40,55,55,-120,150),[(-40,-100),(55,-100)]]],
 6:[[[(40,-100),(-20,-40)]+arc(0,40,55,55,-160,200)],[arc(20,-30,80,130,-120,-180)+arc(0,45,55,55,180,540)]],
 7:[[[(-60,-100),(60,-100),(-10,100)]],[[(-60,-100),(60,-100),(-10,100)],[(-30,0),(40,0)]],[[(-60,-80),(-60,-100),(60,-100),(0,100)]]],
 8:[[arc(0,-50,45,50,90,450)+arc(0,50,55,50,-90,270)],[arc(0,-52,42,48,0,360),arc(0,48,52,52,-90,270)]],
 9:[[arc(0,-50,50,50,0,360)+[(50,-50),(40,100)]],[arc(0,-50,50,50,-30,340)+[(45,-60),(50,100)]],[arc(0,-50,50,50,0,360)+[(50,-50)]+arc(0,40,50,60,0,120)]],
}
def perturb(strokes):
    a=math.radians(rng.uniform(-15,15)); sx=rng.uniform(.7,1.3); sy=rng.uniform(.85,1.15); sh=rng.uniform(-.25,.25)
    out=[]
    for s in strokes:
        # resample densely then add a smooth wobble, like a hand on a mouse
        pts=[]
        for (x0,y0),(x1,y1) in zip(s,s[1:]):
            n=max(1,int(math.hypot(x1-x0,y1-y0)/6))
            pts+= [(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n) for k in range(n)]
        pts.append(s[-1])
        ph=rng.uniform(0,6.28); amp=rng.uniform(0,7)
        q=[]
        for i,(x,y) in enumerate(pts):
            x+=amp*math.sin(i*.25+ph)+rng.normal(0,1.2); y+=amp*math.cos(i*.21+ph)+rng.normal(0,1.2)
            X=(x+sh*y)*sx; Y=y*sy
            q.append((X*math.cos(a)-Y*math.sin(a), X*math.sin(a)+Y*math.cos(a)))
        out.append(q)
    return out
ok=n=0; per={}
for k,vs in T.items():
    c=0
    for v in vs:
        for _ in range(40):
            p=predict(raster(perturb(v), lw=rng.uniform(2.8,4.4))); c+=p==k; n+=1
    per[k]=round(c/(40*len(vs)),2); ok+=c
print('overall',round(ok/n,3), per)
