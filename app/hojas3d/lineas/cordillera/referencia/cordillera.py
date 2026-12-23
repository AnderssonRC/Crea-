"""Cordillera del tiempo. mm. Mundo: X derecha, Y hacia quien mira, Z arriba; lomo = eje X.
Unidades: M (tienda central, sobre el lomo), T (trasera), D (delantera)."""
import math,itertools
import numpy as np
ANCHO=90.0
U={'M':dict(h=20.,r=50.,solapa=10.),'T':dict(h=18.,r=30.,solapa=15.),'D':dict(h=18.,r=30.,solapa=15.)}
CARD=(52.,56.); BAJO=2.0; LADO_Y=12.0   # tarjeta; separación del doblez; distancia del vértice al borde interior
PAG=(200.,150.)
def ejes(ap):
    t=math.radians(ap/2); return np.array([0,math.sin(t),math.cos(t)]),np.array([0,-math.sin(t),math.cos(t)]),t
def vertice(u,ap):
    f,b,t=ejes(ap)
    return {'M':50*f+50*b,'D':80*f+30*b,'T':30*f+80*b}[u]
def triangulo(u,ap,s):
    """Cara pequeña trasera del lado s (+1 derecha, -1 izquierda): origen O, ex (hacia arriba de la tarjeta), ey (hacia afuera)."""
    f,b,t=ejes(ap);h=U[u]['h'];w=ANCHO/2;O=vertice(u,ap);k=h*math.cos(t)/w
    q=-2*h*math.cos(t)/(1+k*k); p=w+k*q
    E=O+np.array([s*p,0,q]);A=O-h*f+np.array([s*w,0,0])
    return O,(A-E)/h,(E-O)/w,E,A
def caras(u,ap):
    f,b,t=ejes(ap);O=vertice(u,ap);w=ANCHO/2;r,h=U[u]['r'],U[u]['h'];X=np.array([1.,0,0]);R={}
    for n,d in(('frente',b),('atras',f)):
        R[n]=[O-r*d-w*X,O-r*d+w*X,O-h*d+w*X,O,O-h*d-w*X]
    for s,n in((1,'der'),(-1,'izq')):
        _,_,_,E,A=triangulo(u,ap,s); R['tri_atras_'+n]=[O,E,A]; R['tri_frente_'+n]=[O,E,O-h*b+s*w*X]
    return R
def baja(u): return BAJO+(30 if u=='M' else 0)      # borde inferior de la tarjeta central, desde el doblez de la cara
def tarjetas(u,ap,c=CARD,e=.3):
    f,b,t=ejes(ap);O=vertice(u,ap);r=U[u]['r'];X=np.array([1.,0,0]);R={}
    P=O-r*b+baja(u)*b+e*f
    R['centro']=[P-c[0]/2*X,P+c[0]/2*X,P+c[0]/2*X+c[1]*b,P-c[0]/2*X+c[1]*b]
    for s,n in((1,'der'),(-1,'izq')):
        O,ex,ey,_,_=triangulo(u,ap,s);nn=np.cross(ex,ey)*(1 if s>0 else -1)
        if nn@f<0: nn=-nn
        g=lambda x,y:O+x*ex+y*ey+e*nn
        R[n]=[g(BAJO,LADO_Y),g(BAJO,LADO_Y+c[0]),g(BAJO+c[1],LADO_Y+c[0]),g(BAJO+c[1],LADO_Y)]
    return R
def corta(P,Q):
    def tr(P): return [(P[0],P[i],P[i+1]) for i in range(1,len(P)-1)]
    def seg(a,b,T):
        n=np.cross(T[1]-T[0],T[2]-T[0]);m=np.linalg.norm(n)
        if m<1e-6: return False
        n=n/m;d1=(a-T[0])@n;d2=(b-T[0])@n
        if d1*d2>=-1e-6: return False
        p=a+(b-a)*d1/(d1-d2);g=[np.cross(T[(i+1)%3]-T[i],p-T[i])@n for i in range(3)]
        return min(g)>.5
    def enc(P): c=sum(P)/len(P);return [c+(p-c)*.985 for p in P]
    P,Q=enc(P),enc(Q)
    return any(seg(P[i],P[(i+1)%len(P)],T) for i in range(len(P)) for T in tr(Q)) or any(seg(Q[i],Q[(i+1)%len(Q)],T) for i in range(len(Q)) for T in tr(P))
def revisar(c=CARD):
    err=0;ch={}
    for ap in range(0,181):
        for u in U:
            for s in(1,-1):
                O,ex,ey,E,A=triangulo(u,ap,s);err=max(err,abs(ex@ey),abs(ex@ex-1),abs(ey@ey-1),abs(np.linalg.norm(E-caras(u,ap)['tri_frente_der' if s>0 else 'tri_frente_izq'][2])-U[u]['h']))
    for ap in range(4,180,4):
        f,b,t=ejes(ap);X=np.array([1.,0,0]);pg={'pagF':[-100*X,100*X,100*X+150*f,-100*X+150*f],'pagT':[-100*X,100*X,100*X+150*b,-100*X+150*b]}
        K={(u,n):v for u in U for n,v in tarjetas(u,ap,c).items()};F={(u,n):v for u in U for n,v in caras(u,ap).items()}
        for a,z in itertools.combinations(K,2):
            if corta(K[a],K[z]): ch.setdefault((a,z),[]).append(ap)
        for a in K:
            for z in F:
                if a[0]==z[0] and ((a[1]=='centro' and z[1]=='frente') or z[1]=='tri_atras_'+a[1]): continue
                if corta(K[a],F[z]): ch.setdefault((a,z),[]).append(ap)
            for z in pg:
                if corta(K[a],pg[z]): ch.setdefault((a,z),[]).append(ap)
        for a,z in itertools.combinations(F,2):
            if a[0]!=z[0] and corta(F[a],F[z]): ch.setdefault((a,z),[]).append(ap)
    mz=[];mx=[]
    for u in U:
        for v in tarjetas(u,0,c,0).values():
            mz+=[p[2] for p in v];mx+=[abs(p[0]) for p in v]
    return dict(error_rigidez=float(err),choques=ch,cerrada_desde_lomo=[float(min(mz)),float(max(mz))],cerrada_semiancho=float(max(mx)))
if __name__=='__main__':
    r=revisar();print({k:v for k,v in r.items() if k!='choques'})
    for k,v in r['choques'].items(): print(k,v[0],v[-1],len(v))
