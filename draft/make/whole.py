"""the whole mark as one sheet of film: a fine mesh whose points also know their place on a leaf, two tips and two smooth sides.
Nothing is cut and no side has a corner, so nothing can tear while it opens."""
import json,re,sys,numpy as np,triangle
from svgpathtools import parse_path
from scipy.sparse.linalg import spsolve
from shapely.geometry import Polygon,LineString
OUT=(sys.argv+['../underlight/whole.js'])[1]; d=re.search(r' d="([^"]+)"',open('../../brand/leraniode/mark.svg').read())[1]
M=np.array(json.load(open('../../brand/leraniode/outline.json')))
path=parse_path(d); C=[s for s in path if s.length()>1e-6]; R=np.array([[z.real,z.imag] for s in C for z in (s.point(t) for t in np.linspace(0,1,200,endpoint=False))])
a=np.radians(16); R=R@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])   # the mark stands turned by 16 degrees
k=(M[:,0].max()-M[:,0].min())/(R[:,0].max()-R[:,0].min()); R=(R-(R.max(0)+R.min(0))/2)*k; print('off the outline by',LineString(np.r_[M,M[:1]]).hausdorff_distance(LineString(np.r_[R,R[:1]])))
def walk(R,step,bend=.012):
    # even steps, closer together where the outline turns
    q=np.r_[R,R[:1]]; e=np.diff(q,axis=0); L=np.hypot(*e.T); th=np.unwrap(np.arctan2(e[:,1],e[:,0])); w=L+bend*np.abs(np.diff(np.r_[th,th[0]+round((th[-1]-th[0])/(2*np.pi))*2*np.pi])); c=np.r_[0,np.cumsum(w)]; n=int(c[-1]/step); t=np.linspace(0,c[-1],n,endpoint=False); return np.c_[np.interp(t,c,q[:,0]),np.interp(t,c,q[:,1])]
B=walk(R,.0062); N=len(B); D=.0045; ring=Polygon(R).buffer(-D,quad_segs=16); assert ring.geom_type=='Polygon'; I=walk(np.array(ring.exterior.coords)[:-1],.0066); n2=len(I)
seg=lambda a,n:[[a+i,a+(i+1)%n] for i in range(n)]
T=triangle.triangulate(dict(vertices=np.r_[B,I],segments=seg(0,N)+seg(N,n2)),'pqYYa.00012'); V,F=T['vertices'],T['triangles']; assert np.allclose(V[:N],B)
foot,horn=int(B[:,1].argmax()),int(B[:,1].argmin()); S=np.zeros((len(V),2))
for st,side in((1,None),(-1,None)):
    i=[foot]; 
    while i[-1]!=horn: i.append((i[-1]+st)%N)
    P=B[i]; c=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; s=c/c[-1]; left=P[:,0].min()<-.4; S[i]=np.c_[s,(1 if left else -1)*np.sqrt(np.maximum(s*(1-s),0))]
cr=lambda a,b:a[0]*b[1]-a[1]*b[0]; from scipy.sparse import csr_matrix,diags
e1,e2=[],[]; w0=[]
for t in F:
    for q in range(3):
        i,j,l=t[q],t[(q+1)%3],t[(q+2)%3]; a,b=V[i]-V[l],V[j]-V[l]; w=max(a@b/max(abs(cr(a,b)),1e-12),.05)/2; e1+=[i,j]; e2+=[j,i]; w0+=[w,w]
e1,e2,w0=map(np.array,(e1,e2,w0)); edge=np.arange(len(V))<N; fixed=S.copy()
def solve(w):
    W=csr_matrix((w,(e1,e2)),shape=(len(V),)*2); keep=diags((~edge).astype(float)); L=keep@(diags(np.asarray(W.sum(1)).ravel())-W)+diags(edge.astype(float)); r=np.where(edge[:,None],fixed,0); L=L.tocsc(); return np.c_[spsolve(L,r[:,0]),spsolve(L,r[:,1])]
A3=np.abs([cr(V[t[1]]-V[t[0]],V[t[2]]-V[t[0]]) for t in F])/2
def pull(S):
    # how much each triangle is stretched between the leaf and the mark, then the same for each point
    P,Q=S[F],V[F]; a=cr2(P[:,1]-P[:,0],P[:,2]-P[:,0]); a=np.where(np.abs(a)<1e-14,1e-14,a)[:,None]
    ds=(Q[:,0]*(P[:,1,1:]-P[:,2,1:])+Q[:,1]*(P[:,2,1:]-P[:,0,1:])+Q[:,2]*(P[:,0,1:]-P[:,1,1:]))/a; dt=(Q[:,0]*(P[:,2,:1]-P[:,1,:1])+Q[:,1]*(P[:,0,:1]-P[:,2,:1])+Q[:,2]*(P[:,1,:1]-P[:,0,:1]))/a
    st=((ds**2).sum(1)+(dt**2).sum(1))/2; num=np.zeros(len(V)); den=np.zeros(len(V))
    for q in range(3): np.add.at(num,F[:,q],st*A3); np.add.at(den,F[:,q],A3)
    return np.sqrt(num/den),np.sqrt((st*A3).sum()/A3.sum())
cr2=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
w=w0.copy(); S=solve(w); 
# points crowd at the tips; move them apart until the sheet is as even as it gets (Yoshizawa 2004)
for it in range(40):
    sv,E=pull(S); 
    if it%8==0: print('uneven',round(float(E),3))
    w=w/np.clip(sv[e2]/np.median(sv),1e-3,1e3)**.4; S2=solve(w)
    if pull(S2)[1]>E*1.0005 and it>3: break
    S=S2
o=np.array([cr(S[t[1]]-S[t[0]],S[t[2]]-S[t[0]]) for t in F]); g=np.array([cr(V[t[1]]-V[t[0]],V[t[2]]-V[t[0]]) for t in F]); q=(S[N:,1]+np.sqrt(S[N:,0]*(1-S[N:,0]))); print('points within a hundredth of the edge:',int((q<.01).sum())); print(len(V),'points',len(F),'triangles, folded over:',int((o*g*np.sign((o*g).sum())<=0).sum()))
h=np.sqrt(np.maximum(S[:,0]*(1-S[:,0]),1e-12)); z=np.clip((S[:,1]+h)/(2*h),0,1); z[[foot,horn]]=.5
r=lambda a,k:(a*k).round().astype(int).ravel().tolist()
open(OUT,'w').write('/* The whole Leraniode mark as one sheet of film. p: points, in ten thousandths of its size, the first n are the edge. s: how far along the sheet, from the foot to the horn, and how deep, from the right side to the left, both in millionths. t: triangles. Made by make/whole.py */\nexport const WHOLE = '+json.dumps(dict(n=N,p=r(V,1e4),s=r(np.c_[S[:,0],z],1e6),t=F.astype(int).ravel().tolist()),separators=(',',':'))+';\n')
import os; print(os.path.getsize(OUT),'bytes; edge',N)
