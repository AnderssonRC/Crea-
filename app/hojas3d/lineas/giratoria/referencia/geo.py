import math,random
from shapely.geometry import Polygon,Point,box,LineString
from shapely.ops import unary_union
from shapely import affinity
REACH,HUB,HOLE=92.0,34.0,2.0
BANDS={'A':16.0,'B':28.0}; FW,FL,SW,CLR=7.0,6.0,2.5,0.3; LAT=0.6
def P(r,a): a=math.radians(a); return (r*math.sin(a),-r*math.cos(a))
def rot(g,a): return affinity.rotate(g,a,origin=(0,0))  # y hacia abajo: + = horario
def envelope(N):
    h=180/N; pts=[(0,0)]+[P(REACH,-h+2*h*i/60) for i in range(61)]
    w=Polygon(pts)
    for s in(1,-1): w=w.difference(LineString([(0,0),P(200,s*h)]).buffer(LAT))
    w=w.difference(Point(0,0).buffer(HUB,128))
    return max(getattr(w,'geoms',[w]),key=lambda g:g.area)
def neck(N): 
    w=min(24,2*(HUB*math.tan(math.radians(180/N))-LAT)-1); return box(-w/2,-HUB-12,w/2,-HUB+6)
def default_shape(N): return envelope(N).buffer(-5).buffer(5,quad_segs=24)
def ftype(i): # ficha i=1.. : banda y angulo de su lengüeta
    return ('A' if i%2 else 'B', 180 if ((i-1)//2)%2==0 else 0)
def flap(i):
    b,phi=ftype(i); r=BANDS[b]+SW/2
    return rot(box(-FW/2,-r,FW/2,-r+SW+FL),phi)   # bisagra en r, apunta al centro
def slot(i,N): # ranura de la ficha i (recibe la lengüeta de i-1)
    b,phi=ftype(i-1); r=BANDS[b]; st=360/N
    e=math.degrees(math.asin((FW/2+CLR)/(r-SW/2)))
    a0,a1=phi-st-e,phi+e
    n=80; o=[P(r+SW/2,a0+(a1-a0)*k/n) for k in range(n+1)]; q=[P(r-SW/2,a1-(a1-a0)*k/n) for k in range(n+1)]
    return Polygon(o+q),(a0,a1,r)
def leaf(N,shape=None):
    """Contorno de la ficha: centro + cuello prolongado hasta el interior de la forma + forma."""
    s=shape or default_shape(N); x0,_,x1,_=neck(N).bounds; cy=s.centroid.y
    n=box(x0,min(cy,-HUB-12),x1,-HUB+6)
    if shape is not None: # el cuello no debe asomar por encima ni por los lados de la forma
        n=unary_union([box(x0,s.bounds[3],x1,-HUB+6) if s.bounds[3]<-HUB+6 else n, n])
    g=unary_union([Point(0,0).buffer(HUB,128),n.intersection(unary_union([envelope(N).buffer(1e-6),Point(0,0).buffer(HUB+.5,128)])),s])
    return Polygon(g.exterior)
def base_shapes():
    S={'circulo':Point(0,0).buffer(1,64)}
    S['hexagono']=Polygon([P(1,30+60*k) for k in range(6)])
    S['estrella']=Polygon([P(1 if k%2==0 else .55,36*k) for k in range(10)])
    S['casa']=Polygon([(-.8,1),(.8,1),(.8,-.2),(0,-1),(-.8,-.2)])
    S['escudo']=Polygon([(-.8,-1),(.8,-1)]+[(.8*math.cos(t),-.0+1.0*math.sin(t)) for t in [k*math.pi/40 for k in range(41)]])
    S['nube']=unary_union([Point(-.55,.2).buffer(.45),Point(.55,.2).buffer(.45),Point(0,-.15).buffer(.6),box(-.55,.2,.55,.65)])
    return S
def fit(s,N):
    env=envelope(N).buffer(1e-6); best=(0,None)
    c=s.envelope.centroid; s=affinity.translate(s,-c.x,-c.y)
    for y in [HUB+k*.5 for k in range(0,117)]:
        lo,hi=0,60
        for _ in range(22):
            m=(lo+hi)/2
            if env.contains(affinity.translate(affinity.scale(s,m,m,origin=(0,0)),0,-y)): lo=m
            else: hi=m
        if lo>best[0]: best=(lo,affinity.translate(affinity.scale(s,lo,lo,origin=(0,0)),0,-y))
    return best[1]
def check(N):
    st=360/N; L=leaf(N); R={}
    op=[rot(L.difference(Point(0,0).buffer(HUB+.01,256)),k*st) for k in range(N)]
    R['traslape_abierto_mm2']=max(op[a].intersection(op[b]).area for a in range(N) for b in range(a))
    R['holgura_entre_fichas_mm']=min(op[a].distance(op[b]) for a in range(N) for b in range(a))
    bad=0;m=9
    for i in range(1,N):
        sl,_=slot(i+1,N)
        for k in range(46):
            f=rot(flap(i),-st*k/45)
            # tramo de la lengüeta que cruza la ranura: en ancho debe caber
            b,phi=ftype(i); r=BANDS[b]
            c=rot(rot(box(-FW/2,-(r+.2),FW/2,-(r-.2)),phi),-st*k/45)
            if not sl.contains(c): bad+=1
            # fuera de tope debe chocar
            if i+2<=N: 
                for j in range(0,11):
                    h=rot(flap(i+2),st*j/10)
                    m=min(m,f.distance(h))
        for a in(-st-3,3):
            b,phi=ftype(i); r=BANDS[b]
            if sl.contains(rot(rot(box(-FW/2,-(r+.2),FW/2,-(r-.2)),phi),a)): bad+=1
    R['fallos_lengueta_ranura']=bad; R['dist_min_lengueta_a_hueco_vecino']=m
    mn=9
    for i in range(1,N+1):
        cuts=[Point(0,0).buffer(HOLE)]
        if i>1: cuts.append(slot(i,N)[0])
        if i<N: cuts.append(flap(i))
        for a in range(len(cuts)):
            mn=min(mn,cuts[a].distance(Point(0,0).buffer(HUB,128).exterior))
            for b in range(a): mn=min(mn,cuts[a].distance(cuts[b]))
    R['material_minimo_mm']=mn
    th=[0.0]*N; random.seed(1); err=0
    def drag(x):
        th[0]=x
        for k in range(1,N): th[k]=min(max(th[k],th[k-1]),th[k-1]+st)
        th[N-1]=0
    x=0
    for _ in range(20000):
        x=min(0,max(-st*(N-1),x+random.uniform(-9,9))); drag(x)
        if any(not(-1e-6<=th[k]-th[k-1]<=st+1e-6) for k in range(1,N)): err+=1
    R['sim_errores']=err
    while x>-st*(N-1): x=max(-st*(N-1),x-2); drag(x)
    R['abierto']=[round(t%360,2) for t in th]
    while x<0: x=min(0,x+2); drag(x)
    R['cerrado']=[round(t,2) for t in th]
    return R
if __name__=='__main__':
    for N in(6,8,10,12):
        print(N,check(N)); 
        b=default_shape(N).bounds; print('  ficha',[round(v,1) for v in(b[2]-b[0],b[3]-b[1])],{k:[round(v,1) for v in (lambda q:(q[2]-q[0],q[3]-q[1]))(fit(s,N).bounds)] for k,s in base_shapes().items()})
