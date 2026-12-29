"""Every product as strips of film: first the sign people already type, then its mark.
A strip is a line with two edges. A plain stroke is [x, y, width]; anything else keeps both edges, measured from the line.
Units are the marks' own 96 grid. Writes signs.json, which is split into brand/products/*/strips.json, and checks each finished mark against its mark.svg."""
import json,io,re,math,pathlib,numpy as np,cairosvg
from PIL import Image
from shapely.geometry import Polygon,LineString,Point,MultiPolygon
from shapely.ops import unary_union
G=json.load(open('geo.json')); M=str(pathlib.Path(__file__).resolve().parents[2]/'brand/products')+'/'; N=96
def even(P,n=N):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))]; t=np.linspace(0,d[-1],n+1); return np.c_[[np.interp(t,d,P[:,k]) for k in range(P.shape[1])]].T
def spline(K,n=N,closed=False):
    """a smooth line through a few points, each with its width"""
    K=np.array(K,float); out=[]; m=len(K)
    for s in range(m if closed else m-1):
        g=lambda i:K[i%m] if closed else K[min(max(i,0),m-1)]
        a,b,c,d=g(s-1),g(s),g(s+1),g(s+2)
        for u in np.linspace(0,1,24,endpoint=False): out.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    out.append(K[0] if closed else K[-1]); return even(out,n)
r2=lambda a,k=2:[[round(float(v),k) for v in p] for p in a]
stroke=lambda P,cap=(1,1):{'p':r2(even(P)),'c':list(cap)}
line=lambda x0,y0,x1,y1,w,w1=None:stroke([[x0+(x1-x0)*t,y0+(y1-y0)*t,w+((w1 or w)-w)*t] for t in np.linspace(0,1,N+1)])
dot=lambda x,y,d:stroke([[x-.02+.04*t,y,d] for t in np.linspace(0,1,N+1)])
none=lambda x,y,dx=.05,dy=0:stroke([[x+dx*t,y+dy*t,0] for t in np.linspace(0,1,N+1)])
def sliced(poly,a,b,ease=True,n=N):
    """a solid shape, cut into slices along the line a to b. Slices are closer together at the ends, where it rounds off"""
    a,b=np.array(a,float),np.array(b,float); L=np.hypot(*(b-a)); t=(b-a)/L; nrm=np.array([-t[1],t[0]]); pr=[(np.array(q)-a)@t for q in poly.exterior.coords]; lo,hi=min(pr),max(pr); out=[]
    for i in range(n+1):
        u=i/n; u=.5-.5*math.cos(math.pi*u) if ease else u; s=lo+(hi-lo)*(u*.9996+.0002); c=a+t*s; cut=LineString([c-nrm*200,c+nrm*200]).intersection(poly)
        if cut.is_empty: out.append([*c,0,0]); continue
        g=max(cut.geoms,key=lambda q:q.length) if hasattr(cut,'geoms') else cut; v=sorted((np.array(q)-c)@nrm for q in g.coords); out.append([*c,v[0],v[-1]])
    P=np.array(out); return {'p':r2(P),'c':[0,0],'k':'edges'}
def pack(A,B,soft=0):
    """two sides, measured from a line of evenly spaced points between them. soft rounds that line, so a sharp turn can travel without folding over itself"""
    A,B=np.array(A),np.array(B); C=even((A+B)/2,len(A)-1)
    if soft: k=np.exp(-.5*(np.arange(-40,41)/soft)**2); k/=k.sum(); C=even(np.c_[[np.convolve(np.pad(C[:,i],40,mode="reflect",reflect_type="odd"),k,"valid") for i in(0,1)]].T,len(A)-1)
    C=np.array(r2(C)); T=np.gradient(C,axis=0); T/=np.maximum(np.hypot(*T.T)[:,None],1e-9); nn=np.c_[-T[:,1],T[:,0]]
    if ((A-C)*nn).sum()>((B-C)*nn).sum(): A,B=B,A
    f=lambda E:np.c_[((E-C)*T).sum(1),((E-C)*nn).sum(1)]
    return {'p':r2(np.c_[C,f(A),f(B)]),'c':[0,0],'k':'free'}
def solid(poly,a,b,n=N,soft=46):
    """a solid shape as a strip: its outline, walked down both sides from the point nearest a to the point nearest b"""
    ring=poly.exterior; L=ring.length; pa,pb=ring.project(Point(a)),ring.project(Point(b)); fwd=(pb-pa)%L
    def side(length,sg):
        # more points where the outline bends, so small round corners stay round
        q=np.array([ring.interpolate((pa+sg*length*u)%L).coords[0] for u in np.linspace(0,1,1601)]); d=np.diff(q,axis=0); ds=np.hypot(*d.T); th=np.unwrap(np.arctan2(d[:,1],d[:,0])); w=ds+5*np.r_[0,np.abs(np.diff(th))]; g=np.exp(-.5*(np.arange(-160,161)/soft)**2); w=np.convolve(np.pad(w,160,mode='reflect'),g/g.sum(),'valid'); c=np.r_[0,np.cumsum(w)]; t=np.linspace(0,c[-1],n+1); return np.c_[np.interp(t,c,q[:,0]),np.interp(t,c,q[:,1])]
    A,B=side(fwd,1),side(L-fwd,-1)
    return pack(A,B)
def bent(poly,a,b,out,inn,n=N):
    """like solid, for a shape with one sharp turn: the turn stays halfway along both sides, so it travels as one point"""
    ring=poly.exterior; L=ring.length; at=lambda p:ring.project(Point(p)); pa,pb=at(a),at(b)
    def walk(p,q,sg): d=((q-p)*sg)%L; u=np.linspace(0,1,n//2+1); return [ring.interpolate((p+sg*d*t)%L).coords[0] for t in u]
    def side(m):
        sg=1 if ((at(m)-pa)%L)<((pb-pa)%L) else -1; return walk(pa,at(m),sg)+walk(at(m),pb,sg)[1:]
    return pack(side(out),side(inn),9)
def leaning(poly,a,b,v,n=N):
    """a solid shape cut into slices that all run the way v runs"""
    a,b,v=np.array(a,float),np.array(b,float),np.array(v,float); v/=np.hypot(*v); m=np.array([-v[1],v[0]]); m=m if (b-a)@m>0 else -m; pr=[np.array(q)@m for q in poly.exterior.coords]; lo,hi=min(pr),max(pr); C=[];A=[];B=[]
    for i in range(n+1):
        u=.5-.5*math.cos(math.pi*i/n); h=lo+(hi-lo)*(u*.9998+.0001); c=a+(b-a)*((h-a@m)/((b-a)@m)); cut=LineString([c-v*200,c+v*200]).intersection(poly); g=max(cut.geoms,key=lambda q:q.length) if hasattr(cut,'geoms') else cut; w=sorted((np.array(q)-c)@v for q in g.coords); C.append(c); A.append(c+v*w[0]); B.append(c+v*w[-1])
    return pack(A,B)
def cast(P,poly,far=1.7):
    """a stroke whose edges are taken from the finished shape itself"""
    P=even(P); T=np.gradient(P[:,:2],axis=0); T/=np.maximum(np.hypot(*T.T)[:,None],1e-9); out=[]
    for (x,y,w),(tx,ty) in zip(P,T):
        n=np.array([-ty,tx]); c=np.array([x,y]); e=[]
        for sg in(-1,1):
            hit=LineString([c,c+n*sg*w*far/2]).intersection(poly.boundary); d=min((Point(c).distance(q) for q in (hit.geoms if hasattr(hit,'geoms') else [hit])),default=w/2) if not hit.is_empty else w/2; e.append(sg*d)
        out.append([x,y,*e])
    return {'p':r2(out),'c':[0,0],'k':'edges'}
def polys(p):
    s=open(M+f'{p}/mark.svg').read(); s=re.sub(r'<defs>.*?</defs>','',s,flags=re.S); out=[]
    for d in re.findall(r' d="([^"]*)"',s):
        rings=[]
        for q in re.findall(r'M[^MZ]*',d):
            v=[float(t) for t in re.findall(r'-?\d+\.?\d*',q)]; pts=list(zip(v[::2],v[1::2]))
            if len(pts)>3: rings.append(Polygon(pts).buffer(0))
        rings.sort(key=lambda r:-r.area); used=[]
        for r in rings:
            for i,u in enumerate(used):
                if r.representative_point().within(u): used[i]=u.difference(r); break
            else: used.append(r)
        out+=used
    return sorted(out,key=lambda r:-r.area)
S={}
# ? : one line and its point. The line winds in; the point goes into it
q=spline([(33,33.5,9.6),(35,22.5,11),(43,14.8,12.4),(53,13.4,12.8),(62.5,19,12.8),(65,29,12.6),(60,39,12.2),(52.4,46.2,12),(48.8,53.6,11.4),(48.2,64,10.6)])
S['imnetia']=dict(sign='?',duet='nocturne',states=[[{'p':r2(q),'c':[1,1]},dot(48.2,81.4,13)],[stroke(G['imnetia']['line']),none(20,83)]])
# # : four strokes turn an eighth and are the frame. The folds come in between them
w=G['wondertone']; at=np.array(w['at']); E=[np.array(e)+at for e in w['edge']]
def fl(d):
    """the stripes in the file have curved sides: M L Q L-like paths. Flatten them"""
    out=[]; cur=None
    for c,a in re.findall(r'([MLQZ])([^MLQZ]*)',d):
        v=[float(t) for t in re.findall(r'-?\d+\.?\d*',a)]
        if c in 'ML': cur=np.array(v); out.append(cur)
        elif c=='Q':
            a_,b_=np.array(v[:2]),np.array(v[2:]); out+=[(1-t)**2*cur+2*(1-t)*t*a_+t*t*b_ for t in np.linspace(0,1,30)[1:]]; cur=b_
    return Polygon([p+at for p in out]).buffer(0)
stripes=[fl(d) for d in w['stripes']]
top=min(E,key=lambda p:p[1]); left=min(E,key=lambda p:p[0]); right=max(E,key=lambda p:p[0]); bot=max(E,key=lambda p:p[1]); W=4.0
seg=lambda a,b,w:line(*a,*b,w)
h=8.6
sign=[line(33.5,80,38.5,16,h),line(17.5,36.5,81.5,36.5,h),line(62.5,16,57.5,80,h),line(78.5,59.5,14.5,59.5,h)]
mark=[seg(left,top,W),seg(top,right,W),seg(right,bot,W),seg(bot,left,W)]
def stripe(p):
    # its two short ends are the straight ones
    c=np.array(p.exterior.coords)[:-1]; lo,hi=min(c,key=lambda q:q[0]-q[1]*.9),max(c,key=lambda q:q[0]-q[1]*.9); return solid(p,ends(p)[0],ends(p)[1])
def ends(p):
    # middle of each short side of the stripe
    c=np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e=[(c[i],c[(i+1)%4]) for i in range(4)]; e.sort(key=lambda q:np.hypot(*(q[1]-q[0]))); m=[(q[0]+q[1])/2 for q in e[:2]]; m.sort(key=lambda q:q[0]); return m
st=[stripe(p) for p in stripes]
def thin(s): return {'p':[[x,y,(a+c)/2,(b+d)/2,(a+c)/2,(b+d)/2] for x,y,a,b,c,d in s['p']],'c':[0,0],'k':'free'}
S['wondertone']=dict(sign='#',duet='paragon',order=[4,5,6,7,8,0,1,2,3],states=[sign+[thin(s) for s in st],mark+st],late=[0,0,0,0,1,1,1,1,1])
# = : the same twice. Two lines, and they lock
S['onix']=dict(sign='=',duet='nocturne',states=[[line(16,34,80,34,12.5),line(80,62,16,62,12.5)],[stroke(G['onix']['a']),stroke(G['onix']['b'])]])
# . : a point makes a line, the line makes a shape
A=G['alolyte']; arc=np.array(A['arc']); V=np.array(A['move']); body=polys('alolyte')[0]; d_=np.array(A['dot'])
tl=(arc[0]+(arc[0]+V))/2; br=(arc[-1]+arc[-1]+V)/2
S['alolyte']=dict(sign='.',duet='tide',order=[1,0],states=[[dot(48,52,34),dot(48,52,30)],[dot(arc[-1][0],arc[-1][1],14),stroke([[*p,A['w']] for p in arc])],[dot(*d_,2*A['r']),None]])
S['alolyte']['states'][2][1]=leaning(body,arc[0]+V/2,arc[-1]+V/2,V)
# :// : two points and two strokes. The first stroke is the mast and the sail fills from it, the second is what leaves
Lp=polys('lysip'); sail,blade=Lp[0],Lp[1]; (ax,ay),(bx,by)=G['lysip']['mast']; rr=G['lysip']['round']/2
mast=[np.array([ax+rr,ay]),np.array([bx+rr,by])]; u=(mast[1]-mast[0])/np.hypot(*(mast[1]-mast[0]))
S['lysip']=dict(sign='://',duet='current',states=[[line(56,16,37,80,10.4),line(82,16,63,80,10.4),dot(17,40,13.5),dot(17,64,13.5)],[solid(sail,mast[0]-u*3,mast[1]+u*3),stroke(G['lysip']['blade']),none(12,16),none(19,72)]])
# @ : a name that always means the same thing. The ring closes into the loaf, the letter inside is the crumb
Lf=polys('loafini'); loaf,crumb=Lf[0],Lf[1]
ring=[(48.5+35.5*math.cos(math.radians(a)),48+36*math.sin(math.radians(a)),8.2+.8*min(1,(a-55)/40)) for a in range(55,361,17)]+[(82.6,57.5,8.6),(75.5,63.6,8),(67.4,61.2,7.6),(64.2,52,7.5),(64,43,7.5),(64,34.6,7.8)]
inner=spline([(50+14*math.cos(math.radians(a)),48+15*math.sin(math.radians(a)),8.4) for a in range(-8,372,20)])
over=lambda P:float(np.hypot(*np.diff(np.array(P)[:,:2],axis=0).T).sum())
ll=G['loafini']['line']
S['loafini']=dict(sign='@',duet='current',over=round(over(ll[-7:-1]+ll[:1])+over(ll[:7]),2),states=[[{'p':r2(spline(ring)),'c':[1,1]},{'p':r2(inner),'c':[1,1]}],[cast(G['loafini']['line'][-7:-1]+G['loafini']['line']+G['loafini']['line'][1:7],loaf),solid(crumb,(68.4,51.2),(68,87))]])
# { } : two braces close round what they hold
br=lambda s:spline([(48+s*16,13.5,8.8),(48+s*22.5,14.6,9),(48+s*27,19.4,9.2),(48+s*28,27.5,9.2),(48+s*28.2,36.5,9.2),(48+s*30.6,43.6,8.8),(48+s*36.6,48,7.6),(48+s*30.6,52.4,8.8),(48+s*28.2,59.5,9.2),(48+s*28,68.5,9.2),(48+s*27,76.6,9.2),(48+s*22.5,81.4,9),(48+s*16,82.5,8.8)])
y=G['lythin']
S['lythin']=dict(sign='{ }',duet='glade',states=[[{'p':r2(br(-1)[::-1]),'c':[1,1]},{'p':r2(br(1)),'c':[1,1]},none(48.6,47.6,-.6,.8)],[stroke(y['up']),stroke(y['down'][::-1]),stroke(y['slash'])]],late=[0,0,1])
# | : one line. It bends, and lets something go for every system
an=G['anemode']; drop=polys('anemode')[1]; tip=an['tip']
dc=np.array(drop.centroid.coords[0]); bb=drop.bounds
S['anemode']=dict(sign='|',duet='glade',states=[[line(48,10,48,86,12.6),{'p':[[tip[0],tip[1]+.1*i/N,0,0] for i in range(N+1)],'c':[0,0],'k':'edges'}],[stroke(an['line']),solid(drop,(dc[0],bb[1]),(dc[0],bb[3]))]],late=[0,1])
# + : what can be added to anything. One stroke settles, the other comes in two pieces
X=polys('x'); a_,b_=G['x']['a'],G['x']['b']; pa,pb=Polygon(a_).buffer(0),Polygon(b_).buffer(0)
def long(p,flipx=False):
    c=np.array(p.minimum_rotated_rectangle.exterior.coords); a,b=c[1]-c[0],c[2]-c[1]; ax=a if np.hypot(*a)>np.hypot(*b) else b; ax=ax/np.hypot(*ax); ax=ax if ax[0]>0 else -ax; m=np.array(p.centroid.coords[0]); return solid(p,m-ax*60,m+ax*60)
S['x']=dict(sign='+',duet='neutral',states=[[line(48,84,48,12,11),line(12,48,47,48,11),line(49,48,84,48,11)],[stroke(G['x']['line']),long(pa),long(pb)]])
# >_ : the prompt. The _ swings up and runs beside the lower stroke
Le=polys('leritos'); gt,sl=Le[0],Le[1]; sign_=unary_union([LineString([(16,25),(42,48.5),(16,72)]).buffer(5.2,quad_segs=32,join_style=1)])
near_=lambda p,f:min(p.exterior.coords,key=f)
turn_=lambda p,a,b:bent(p,a,b,near_(p,lambda q:-q[0]),near_(p,lambda q:-p.convex_hull.exterior.distance(Point(q))))
S['leritos']=dict(sign='>_',duet='ember',states=[[turn_(sign_,(12.2,21.5),(12.2,75.5)),solid(LineString([(52,72),(82,72)]).buffer(5.2,quad_segs=48),(46.8,72),(87.2,72))],[turn_(gt,near_(gt,lambda q:q[1]+.6*q[0]),near_(gt,lambda q:-q[1]+.6*q[0])),solid(sl,near_(sl,lambda q:q[0]-.45*q[1]),near_(sl,lambda q:-q[0]+.45*q[1]))]])
# no mark yet, so this one stays a sign
S['underlight']=dict(sign='_',duet='paragon',states=[[line(18,66,78,66,11)]])

# the direction of a line-like mark may run either way: keep the one that has to turn least
def turns(a,b):
    f=lambda s:np.unwrap(np.arctan2(*np.diff(np.array([p[:2] for p in s['p']]),axis=0).T[::-1])); x,y_=f(a),f(b); k=round((x-y_).mean()/(2*np.pi)); return float(np.abs(x-y_-2*np.pi*k).mean())
def flipped(s):
    p=s['p'][::-1]
    if s.get('k')=='edges': p=[[a,b,-r,-l] for a,b,l,r in p]
    if s.get('k')=='free': p=[[x,y,-c,-d,-a,-b] for x,y,a,b,c,d in p]
    return {**s,'p':p,'c':s['c'][::-1]}
for n,d in S.items():
    if len(d['states'])<2: continue
    for i,(a,b) in enumerate(zip(d['states'][-2],d['states'][-1])):
        if n=='wondertone' or n=='alolyte' or max(p[2] if len(p)==3 else (p[3]-p[2] if len(p)==4 else p[5]-p[3]) for p in a['p'])<.01: continue
        x,y_=turns(a,b),turns(a,flipped(b)); 
        if y_<x-.05 and n not in('wondertone',): d['states'][-1][i]=flipped(b); print(n,i,'turned round',round(x,2),'->',round(y_,2))
json.dump(S,open('signs.json','w'),separators=(',',':')); print({k:len(json.dumps(v)) for k,v in S.items()},'total',len(open('signs.json').read()))

# --- check: draw each finished mark from its strips and compare it with the file
def outline(s):
    P=np.array([p[:2] for p in s['p']]); T=np.gradient(P,axis=0); L=np.hypot(*T.T); T=T/np.maximum(L,1e-9)[:,None]
    if (L<1e-6).all(): T[:]=[1,0]
    nn=np.c_[-T[:,1],T[:,0]]; k=s.get('k'); A_=[];B_=[]
    for p,t,n in zip(s['p'],T,nn):
        c=np.array(p[:2])
        if k=='free': A_.append(c+t*p[2]+n*p[3]); B_.append(c+t*p[4]+n*p[5])
        elif k=='edges': A_.append(c+n*p[2]); B_.append(c+n*p[3])
        else: A_.append(c-n*p[2]/2); B_.append(c+n*p[2]/2)
    quads=[Polygon([A_[i],A_[i+1],B_[i+1],B_[i]]).buffer(0) for i in range(len(P)-1)]
    if k is None:
        for e,i in zip(s['c'],(0,-1)):
            if e: quads.append(Point(*P[i]).buffer(s['p'][i][2]/2,32))
    g=unary_union(quads)
    if s.get('round'): g=g.buffer(0)
    return g
if __name__=='__main__':
    names=[k for k in S]; sheet=Image.new('RGB',(len(names)*190,3*190),(2,2,2))
    for i,n in enumerate(names):
        d=S[n]
        def draw(st,row):
            g=unary_union([outline(s) for s in st]); geoms=g.geoms if hasattr(g,'geoms') else [g]; dd=''.join('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in r.coords)+'Z' for p in geoms if p.geom_type=='Polygon' for r in [p.exterior,*p.interiors])
            im=Image.open(io.BytesIO(cairosvg.svg2png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="{dd}" fill="#d8d6dc" fill-rule="evenodd"/></svg>'.encode(),output_width=180,output_height=180))); sheet.paste(im,(i*190+5,row*190+5),im); return g
        draw(d['states'][0],0)
        if len(d['states'])>1:
            g=draw(d['states'][-1],1); geoms=g.geoms if hasattr(g,'geoms') else [g]; dd=''.join('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in r.coords)+'Z' for p in geoms if p.geom_type=='Polygon' for r in [p.exterior,*p.interiors])
            ras=lambda t:np.asarray(Image.open(io.BytesIO(cairosvg.svg2png(t.encode(),output_width=960,output_height=960))).split()[3])/255.
            a_=ras(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="{dd}" fill-rule="evenodd"/></svg>'); b_=ras(open(M+f'{n}/mark.svg').read()); print(f'{n:11s} missing {np.maximum(b_-a_,0).sum()/b_.sum():6.2%}  extra {np.maximum(a_-b_,0).sum()/b_.sum():6.2%}')
            im=Image.open(io.BytesIO(cairosvg.svg2png(open(M+f'{n}/mark.svg').read().encode(),output_width=180,output_height=180))); sheet.paste(im,(i*190+5,2*190+5),im)
    sheet.save('/tmp/signs.png')
