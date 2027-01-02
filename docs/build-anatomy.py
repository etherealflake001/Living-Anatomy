import re,json,subprocess,io,numpy as np,trimesh,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
D='assets/BodyParts3D_data'
names={}
for l in open('/tmp/p.txt'):
    a=l.strip().split('\t'); names[a[-1]]=a[0].replace(':','')
def load(n,faces):
    raw=subprocess.check_output(['git','show',f'HEAD:{D}/stl/{names[n]}.stl'])
    m=trimesh.load(io.BytesIO(raw),file_type='stl'); m.merge_vertices()
    if len(m.faces)>faces: m=m.simplify_quadric_decimation(face_count=faces)
    if 'right' in n and re.search('metacarpal|phalanx',n):
        c=max(m.split(only_watertight=False),key=lambda x:len(x.faces)); 
        if np.ptp(m.vertices,axis=0).max()>110: print('stray',n); m=c
    return np.c_[m.vertices[:,0],m.vertices[:,2],-m.vertices[:,1]], m.faces
def join(ns,f):
    V=[];F=[];o=0
    for n in ns:
        v,t=load(n,f); V.append(v);F.append(t+o);o+=len(v)
    return np.vstack(V),np.vstack(F)
unit=lambda a:a/np.linalg.norm(a)
parts=[]
def add(n,v,f,**k): parts.append(dict(n=n,v=np.round(v,3).ravel().tolist(),i=f.ravel().tolist(),**k))
# skull
sk=[n for n in names if re.search(r'^(frontal|occipital|sphenoid) bone$|^(ethmoid|vomer)$|^(right|left) (parietal bone|temporal bone|zygomatic bone|nasal bone|maxilla|lacrimal bone|palatine bone)$|tooth$',n) and re.search('tooth',n) is None or re.search('secondary.*tooth$',n)]
up=[n for n in sk if 'lower' not in n]; low=['mandible']+[n for n in sk if 'lower' in n]
uv,uf=join(up,900); lv,lf=join(low,1400)
nas=join(['right nasal bone','left nasal bone'],500)[0]; na=nas[nas[:,1].argmax()].copy(); na[0]=0
chin=lv[(lv[:,2]-lv[:,1]).argmax()].copy(); chin[0]=0
H=np.linalg.norm(na-chin); Y=unit(na-chin); X=np.array([1.,0,0]); Z=unit(np.cross(X,Y)); R=np.c_[X,Y,Z]
uv=(uv-chin)@R/H; lv=(lv-chin)@R/H
hinge=lv[lv[:,1].argmax()]
add('skull',uv,uf); add('jaw',lv,lf,h=np.round(hinge,3).tolist())
# right hand
P=[load(f'right {c}',250) for c in ['scaphoid','lunate','triquetral','pisiform','trapezium','trapezoid','capitate','hamate'] if f'right {c}' in names]
med=np.median([p[0].mean(0) for p in P],0)
P=[p for p in P if np.linalg.norm(p[0].mean(0)-med)<60]; print('carpals',len(P))
off=np.cumsum([0]+[len(p[0]) for p in P])
car=(np.vstack([p[0] for p in P]),np.vstack([p[1]+o for p,o in zip(P,off)]))
ok=np.linalg.norm(car[0]-med,axis=1)<60; print('dropped',(~ok).sum()); remap=np.cumsum(ok)-1
car=(car[0][ok],remap[car[1][ok[car[1]].all(1)]])
cc=car[0].mean(0)
bones=[]
def bone(n,a,b):
    v,f=load(n,260); c=v.mean(0); ax=np.linalg.svd(v-c)[2][0]; t=(v-c)@ax
    e1,e2=c+ax*t.min(),c+ax*t.max()
    if np.linalg.norm(e2-cc)<np.linalg.norm(e1-cc): e1,e2=e2,e1
    bones.append((v,f,e1,e2,a,b))
for k,(o,fg) in enumerate(zip(['first','second','third','fourth','fifth'],['thumb','index finger','middle finger','ring finger','little finger'])):
    base=1+4*k
    bone(f'right {o} metacarpal bone', 1 if k==0 else 0, 2 if k==0 else base)
    segs=[('proximal',base+1),('distal',base+2)] if k==0 else [('proximal',base),('middle',base+1),('distal',base+2)]
    for s,a in segs:
        key=[n for n in names if n.startswith(s+' phalanx of right') and fg in n]
        bone(key[0],a,a+1)
mc={b[5]:b for b in bones if b[4] in (0,1) and b[5] in (2,5,9,17)}
w=cc-unit(mc[9][3]-cc)*12
N=unit(np.cross(mc[5][3]-w,mc[17][3]-w))
def local(v,A,B):
    L=np.linalg.norm(B-A); y=unit(B-A); z=unit(N-y*(N@y)); x=np.cross(y,z)
    return (v-A)@np.c_[x,y,z]/L
for v,f,e1,e2,a,b in bones:
    mcp=a==0
    add('hand',local(v,e1-(e2-e1)*(0.28 if mcp else 0),e2),f,a=a,b=b)
add('hand',local(car[0],w,mc[9][3]),car[1],a=0,b=9)
json.dump(parts,open('../living-anatomy/public/anatomy.json','w'),separators=(',',':'))
fig,ax=plt.subplots(1,2,figsize=(8,4))
for v in (uv,lv): ax[0].scatter(v[:,0],v[:,1],s=.2)
allv=np.vstack([car[0]]+[b[0] for b in bones]); h=local(allv,w,mc[9][3]); ax[1].scatter(h[:,0],h[:,1],s=.2)
for a in ax:a.set_aspect('equal')
plt.savefig('../chk.png',dpi=90)
print(len(up),len(low),len(bones),round(H))
