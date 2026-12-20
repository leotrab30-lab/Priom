import numpy as np, math
from escena_prototipo import *
w=np.load("w.npz");W1,b1,W2,b2=w["W1"],w["b1"],w["W2"],float(w["b2"])
MAXE=14
def predict(f):
    a=np.maximum(W1@f+b1,0); return float(a@W2+b2)
def denoise(img,spp):
    out=np.zeros_like(img)
    for y in range(H):
        for x in range(W):
            c=img[y,x];sw=0;s=0
            sg=0.12
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    q=img[min(max(y+dy,0),H-1),min(max(x+dx,0),W-1)]
                    dd=(q-c)/sg
                    wt=(2.0 if dx==0 and dy==0 else 1.0)/(1+dd*dd)
                    sw+=wt;s+=wt*q
            out[y,x]=s/sw
    return out
def mse(a,b): return float(((a-b)**2).mean())
ref=render_pass(128,9999,SPH)
pre=render_pass(PRE,100,SPH)
F=features(pre)
extra=np.zeros((H,W),int)
for y in range(H):
    for x in range(W):
        o=predict(F[y,x]); extra[y,x]=int(math.floor(min(max(o,0),1)*MAXE+0.5))
fin=np.zeros((H,W))
for y in range(H):
    for x in range(W):
        e=extra[y,x]; r=Rng(777+y*W+x*7919+y*104729)
        for _ in range(8): r.next()
        s=sum(pix(x,y,r,SPH) for _ in range(e))
        fin[y,x]=(pre[y,x]*PRE+s)/(PRE+e)
total=int(extra.sum()+PRE*W*H); avg=total/(W*H)
uni=render_pass(max(1,int(math.floor(avg+0.5))),4242,SPH)
print("avg spp adaptive",avg,"uniform spp",max(1,int(math.floor(avg+0.5))))
print("MSE uniform      ",mse(uni,ref))
print("MSE adaptive     ",mse(fin,ref))
print("MSE adaptive+dn  ",mse(denoise(fin,avg),ref))
print("MSE uniform+dn   ",mse(denoise(uni,avg),ref))
print("MSE pre only     ",mse(pre,ref), "extra max",extra.max(),"mean",extra.mean())
