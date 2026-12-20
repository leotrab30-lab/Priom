import numpy as np, math
W,H=64,40
MOD=2147483648
class Rng:
    def __init__(s,seed): s.s=seed%MOD
    def next(s):
        s.s=(s.s*1103515245+12345)%MOD
        return s.s/MOD
def make_scene(p=None):
    if p is None: p=[0,0,0,0,0,0]
    sph=[(-1.2+p[0],0+p[1],-4,1.0),(1.3+p[2],-0.2,-5+p[3],1.2),(0+p[4],-0.6,-3+p[5],0.4)]
    return sph
SPH=make_scene()
LIGHT=(3.0,4.0,-1.0)
def hit_sphere(o,d,c):
    ocx,ocy,ocz=o[0]-c[0],o[1]-c[1],o[2]-c[2]
    b=ocx*d[0]+ocy*d[1]+ocz*d[2]
    cc=ocx*ocx+ocy*ocy+ocz*ocz-c[3]*c[3]
    disc=b*b-cc
    if disc<0: return None
    t=-b-math.sqrt(disc)
    return t if t>1e-4 else None
def shade(u,v,rng,sph):
    n=math.sqrt(u*u+v*v+1); d=(u/n,v/n,-1/n); o=(0,0,0)
    best=1e30; kind=-1
    for i,c in enumerate(sph):
        t=hit_sphere(o,d,c)
        if t is not None and t<best: best=t; kind=i
    if d[1]<-1e-6:
        t=-1.0/d[1]
        if t<best: best=t; kind=3
    if kind<0: return 0.5+0.3*v
    p=(d[0]*best,d[1]*best,d[2]*best)
    if kind<3:
        c=sph[kind]; r=c[3]
        nm=((p[0]-c[0])/r,(p[1]-c[1])/r,(p[2]-c[2])/r); alb=0.9
    else: nm=(0,1,0); alb=0.6
    lp=(LIGHT[0]+(rng.next()-0.5)*2,LIGHT[1]+(rng.next()-0.5)*2,LIGHT[2]+(rng.next()-0.5)*2)
    l=(lp[0]-p[0],lp[1]-p[1],lp[2]-p[2]); dist=math.sqrt(l[0]**2+l[1]**2+l[2]**2)
    l=(l[0]/dist,l[1]/dist,l[2]/dist)
    so=(p[0]+nm[0]*1e-3,p[1]+nm[1]*1e-3,p[2]+nm[2]*1e-3)
    sh=False
    for c in sph:
        t=hit_sphere(so,l,c)
        if t is not None and t<dist: sh=True
    ndl=max(0.0,nm[0]*l[0]+nm[1]*l[1]+nm[2]*l[2])
    return 0.1+(0.0 if sh else 0.9*ndl)*alb
def pix(x,y,rng,sph):
    u=((x+rng.next())/W*2-1)*(W/H)*0.6
    v=(1-(y+rng.next())/H*2)*0.6
    return shade(u,v,rng,sph)
def render_pass(spp,seed,sph):
    img=np.zeros(W*H)
    for y in range(H):
        for x in range(W):
            r=Rng(seed+y*W+x*7919+y*104729)
            for _ in range(8): r.next()
            img[y*W+x]=sum(pix(x,y,r,sph) for _ in range(spp))/spp
    return img.reshape(H,W)
PRE=2
def features(pre):
    F=np.zeros((H,W,3))
    for y in range(H):
        for x in range(W):
            vals=[pre[min(max(y+dy,0),H-1),min(max(x+dx,0),W-1)] for dy in(-1,0,1) for dx in(-1,0,1)]
            mean=sum(vals)/9
            F[y,x]=(max(vals)-min(vals),mean,abs(pre[y,x]-mean))
    return F
if __name__=="__main__":
    import pickle,random
    random.seed(1)
    X=[];Y=[]
    for k in range(6):
        p=[random.uniform(-.4,.4) for _ in range(6)]
        sph=make_scene(p)
        pre=render_pass(PRE,1000+k*37,sph)
        # target: per-pixel std of single sample from 24 samples
        ref=np.zeros((H,W))
        for y in range(H):
            for x in range(W):
                r=Rng(555+k*91+y*W+x)
                for _ in range(8): r.next()
                s=[pix(x,y,r,sph) for _ in range(24)]
                ref[y,x]=np.std(s)
        F=features(pre)
        X.append(F.reshape(-1,3)); Y.append(np.minimum(1.0,ref.reshape(-1)*3.0))
    X=np.concatenate(X);Y=np.concatenate(Y)
    np.savez("train.npz",X=X,Y=Y)
    print(X.shape,Y.mean(),Y.max())
