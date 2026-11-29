import numpy as np, json, glob, random, math
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPClassifier
from scipy.ndimage import zoom, affine_transform, grey_dilation, grey_erosion
from skimage.morphology import skeletonize, disk, dilation
from PIL import Image, ImageDraw, ImageFont
import importlib.util
spec=importlib.util.spec_from_file_location('rb','robust.py')
rng=np.random.default_rng(11); random.seed(11)
d=load_digits(); X=d.images/16.0; y=d.target
def pool(w): return np.clip(w.reshape(8,4,8,4).mean(axis=(1,3)),0,1)
def affine32(up, rot=14, shift=2.5):
    a=np.deg2rad(rng.uniform(-rot,rot)); s=rng.uniform(.82,1.1); sh=rng.uniform(-.2,.2); sx=s*rng.uniform(.85,1.15)
    M=np.array([[np.cos(a)/s, -np.sin(a)/s+sh],[np.sin(a)/sx, np.cos(a)/sx]]); c=np.array([15.5,15.5]); off=c-M@c+rng.uniform(-shift,shift,2)
    return affine_transform(up,M,offset=off,order=1,mode='constant')
def aug(img):
    w=affine32(zoom(img,4,order=1))
    if rng.random()<.4: w=grey_dilation(w,size=2) if rng.random()<.6 else grey_erosion(w,size=2)
    return pool(w)
def raster(strokes, lw=3.6):
    xs=[p[0] for s in strokes for p in s]; ys=[p[1] for s in strokes for p in s]
    x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys); side=max(x1-x0,y1-y0,20); sc=30/side
    ox=16-(x0+x1)/2*sc; oy=16-(y0+y1)/2*sc; S=8; im=Image.new('L',(32*S,32*S)); dr=ImageDraw.Draw(im)
    for s in strokes:
        pts=[((p[0]*sc+ox)*S,(p[1]*sc+oy)*S) for p in s]
        if len(pts)>1: dr.line(pts,fill=255,width=int(lw*S),joint='curve')
        for q in pts: dr.ellipse([q[0]-lw*S/2,q[1]-lw*S/2,q[0]+lw*S/2,q[1]+lw*S/2],fill=255)
    a=np.array(im.resize((32,32),Image.BOX))/255.
    return pool(a)
R=lambda a,b: rng.uniform(a,b)
def arc(cx,cy,rx,ry,a0,a1,n=18): return [(cx+rx*math.cos(math.radians(a0+(a1-a0)*k/n)), cy+ry*math.sin(math.radians(a0+(a1-a0)*k/n))) for k in range(n+1)]
# random parametric digit generators (training only); each draws a plausible variant
def g0(): return [arc(R(-5,5),0,R(40,70),R(90,105),R(-120,-60),R(250,300),26)]
def g1():
    t=rng.integers(3)
    if t==0: return [[(R(-10,10),-100),(R(-15,15),100)]]
    if t==1: return [[(R(-40,-15),R(-80,-55)),(0,-100),(R(-10,10),100)]]
    return [[(R(-40,-15),R(-80,-55)),(0,-100),(R(-5,5),100)],[(R(-45,-25),100),(R(25,45),100)]]
def g2():
    if rng.random()<.5: return [arc(0,-50,R(45,60),R(40,55),R(180,215),R(340,370))+[(R(-65,-45),100),(R(50,70),R(90,105))]]
    return [[(R(-65,-50),R(-70,-50)),(R(-30,-10),-100),(R(30,50),R(-100,-90)),(R(55,65),R(-60,-40)),(R(-65,-50),100),(R(55,70),100)]]
def g3():
    if rng.random()<.6: return [arc(0,-50,R(40,55),R(40,55),R(190,220),450)+arc(0,50,R(45,60),R(40,55),-90,R(140,170))]
    return [[(R(-55,-40),-100),(R(45,60),-100),(R(-5,10),R(-20,0))]+arc(0,45,R(45,60),R(45,58),-90,R(140,170))]
def g4():
    t=rng.integers(3); xr=R(20,40); yb=R(15,45)
    if t==0: return [[(xr,100),(xr,-100),(R(-65,-50),yb),(R(50,70),yb)]]
    if t==1: return [[(R(-50,-30),-100),(R(-55,-40),yb),(R(45,65),yb)],[(xr,R(-90,-50)),(xr,100)]]
    return [[(R(-50,-30),-100),(R(-55,-40),yb),(R(50,65),yb)],[(xr+R(-5,5),-100),(xr,100)]]
def g5():
    top=[(R(40,60),-100),(R(-45,-30),-100),(R(-55,-40),R(-20,0))]
    b=arc(0,40,R(45,60),R(45,60),-120,R(140,170))
    if rng.random()<.6: return [top+b]
    return [top[1:]+b,[top[1],top[0]]]
def g6(): return [[(R(25,50),-100),(R(-25,-10),R(-50,-30))]+arc(0,40,R(45,60),R(50,62),R(-170,-150),R(190,210))]
def g7():
    t=rng.integers(3); base=[(R(-65,-50),-100),(R(50,65),-100),(R(-25,15),100)]
    if t==0: return [base]
    if t==1: return [base,[(R(-35,-20),R(-10,10)),(R(25,45),R(-10,10))]]
    return [[(R(-65,-55),R(-80,-70))]+base]
def g8():
    if rng.random()<.6: return [arc(0,-50,R(38,50),R(42,52),90,450)+arc(0,50,R(48,60),R(45,55),-90,270)]
    return [arc(0,-52,R(38,48),R(42,50),0,360),arc(0,48,R(48,58),R(48,55),-90,270)]
def g9():
    t=rng.integers(3); top=arc(0,-50,R(42,55),R(42,55),R(-30,0),R(340,360))
    if t==0: return [top+[(R(45,55),-50),(R(30,50),100)]]
    if t==1: return [top+[(R(45,55),-55),(R(45,58),100)]]
    return [top+[(R(45,55),-50)]+arc(0,40,R(45,55),R(55,65),0,R(100,130))]
G=[g0,g1,g2,g3,g4,g5,g6,g7,g8,g9]
def wobble(strokes):
    a=math.radians(R(-15,15)); sx=R(.7,1.3); sy=R(.85,1.15); sh=R(-.25,.25); out=[]
    for s in strokes:
        pts=[]
        for (x0,y0),(x1,y1) in zip(s,s[1:]):
            n=max(1,int(math.hypot(x1-x0,y1-y0)/6)); pts+=[(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n) for k in range(n)]
        pts.append(s[-1]); ph=R(0,6.28); amp=R(0,8); q=[]
        for i,(x,yv) in enumerate(pts):
            x+=amp*math.sin(i*.25+ph)+rng.normal(0,1.5); yv+=amp*math.cos(i*.21+ph)+rng.normal(0,1.5)
            X=(x+sh*yv)*sx; Y=yv*sy; q.append((X*math.cos(a)-Y*math.sin(a), X*math.sin(a)+Y*math.cos(a)))
        out.append(q)
    return out
# fonts, skeletonised and re-thickened
def to8(a):
    ys,xs=np.nonzero(a>.3); a=a[ys.min():ys.max()+1, xs.min():xs.max()+1]; h,w=a.shape; sc=30/max(h,w)
    im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((max(1,round(w*sc)),max(1,round(h*sc))),Image.BILINEAR)
    c=Image.new('L',(32,32)); c.paste(im,((32-im.width)//2,(32-im.height)//2)); return pool(np.array(c)/255.)
fonts=sorted(set(glob.glob('/usr/share/fonts/truetype/**/*.ttf',recursive=True)+glob.glob('/mnt/skills/examples/canvas-design/canvas-fonts/*.ttf')))
fonts=[f for f in fonts if not any(b in f for b in ['Noto','Emoji','Symbol','Math','Unifont','IPA','WenQuan','Sparks'])]
random.shuffle(fonts)
FX=[];FY=[];VX=[];VY=[]
for fi,f in enumerate(fonts):
    try: F=ImageFont.truetype(f,130)
    except Exception: continue
    for k in range(10):
        im=Image.new('L',(220,220)); ImageDraw.Draw(im).text((50,20),str(k),font=F,fill=255); a=np.array(im)>128
        if a.sum()<20: continue
        sk=skeletonize(a); ys,xs=np.nonzero(sk)
        if len(ys)<5: continue
        for th in (1.6,2.2):
            r=max(1,int(round(th*max(np.ptp(ys)+1,np.ptp(xs)+1)/30))); v=to8(dilation(sk,disk(r)).astype(float)).ravel()
            (VX if fi%5==0 else FX).append(v); (VY if fi%5==0 else FY).append(k)
idx=rng.permutation(len(X)); tr,te=idx[:1500],idx[1500:]
XA=[];YA=[]
for i in tr:
    XA.append(X[i].ravel()); YA.append(y[i])
    for _ in range(10): XA.append(aug(X[i]).ravel()); YA.append(y[i])
for v,k in zip(FX,FY):
    for _ in range(3): XA.append(pool(affine32(zoom(v.reshape(8,8),4,order=1),rot=10,shift=1.5)).ravel()); YA.append(k)
for k in range(10):
    for _ in range(1600): XA.append(raster(wobble(G[k]()), lw=R(2.8,4.4)).ravel()); YA.append(k)
XA=np.array(XA); YA=np.array(YA); print('train size',len(XA))
clf=MLPClassifier(hidden_layer_sizes=(96,),alpha=5e-4,max_iter=60,random_state=0)
clf.fit(XA,YA)
print('clean test',clf.score(X[te].reshape(len(te),-1),y[te]))
print('aug test',clf.score(np.array([aug(X[i]).ravel() for i in te]),y[te]))
print('held-out font strokes',clf.score(np.array(VX),VY))
W=[clf.coefs_[0].T.round(3).tolist(), clf.intercepts_[0].round(3).tolist(), clf.coefs_[1].T.round(3).tolist(), clf.intercepts_[1].round(3).tolist()]
json.dump(W,open('digits_w2.json','w'),separators=(',',':'))
