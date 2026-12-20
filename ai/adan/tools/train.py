import numpy as np
d=np.load("train.npz");X=d["X"];Y=d["Y"]
rng=np.random.default_rng(0)
H=6
W1=rng.normal(0,.5,(H,3));b1=np.zeros(H)+.1;W2=rng.normal(0,.5,(H,));b2=0.0
params=[W1,b1,W2]
m=[np.zeros_like(p) for p in params];v=[np.zeros_like(p) for p in params];mb=vb=0.0
lr=0.01
for ep in range(3000):
    z=X@W1.T+b1;a=np.maximum(z,0);o=a@W2+b2;e=o-Y
    loss=(e**2).mean()
    go=2*e/len(X)
    gW2=a.T@go;gb2=go.sum();ga=np.outer(go,W2)*(z>0)
    gW1=ga.T@X;gb1=ga.sum(0)
    g=[gW1,gb1,gW2]
    for i,(p,gr) in enumerate(zip(params,g)):
        m[i]=.9*m[i]+.1*gr;v[i]=.999*v[i]+.001*gr**2
        p-=lr*(m[i]/(1-.9**(ep+1)))/(np.sqrt(v[i]/(1-.999**(ep+1)))+1e-8)
    mb=.9*mb+.1*gb2;vb=.999*vb+.001*gb2**2
    b2-=lr*(mb/(1-.9**(ep+1)))/(np.sqrt(vb/(1-.999**(ep+1)))+1e-8)
    if ep%500==0: print(ep,loss)
print("final",loss,"var Y",Y.var())
np.savez("w.npz",W1=W1,b1=b1,W2=W2,b2=b2)
def f(a): return "[" + ", ".join(f"{x:.6f}" for x in a.ravel()) + "]"
print("W1",f(W1));print("B1",f(b1));print("W2",f(W2));print("B2",round(b2,6))
