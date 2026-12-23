"""Cascada del tiempo (tarjeta cascada / waterfall). mm.
Mundo: X derecha, Y arriba, Z hacia quien mira. Base en Z=0, borde inferior en Y=0, centro en X=0.
La tira pasa bajo la banda, da la vuelta sobre su borde superior E (polea) y baja por delante.
c = distancia a lo largo de la parte delantera de la tira, medida desde el doblez de la vuelta (c=0 en E con u=0).
u = cuánto se ha halado la lengüeta."""
import math
ANCHO=100.0; S=10.0; DELTA=1.0; F=8.0; FICHA=(100.0,75.0); BANDA=20.0; T=0.3
def params(N=4):
    Lf=S*N+80; yE=Lf+5; H=yE+85; P=S*(N-1)+DELTA+F+2
    return dict(N=N,frente=Lf,yE=yE,base=(130.0,H),pull=P,detras=40.0,lengueta=(70.0,125.0),
                a=[S*(k-1)+DELTA for k in range(1,N+1)],final=(S*N+8,S*N+60),sobresale=25.0)
def suave(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def ficha(k,u,p):
    """Devuelve (hinge_y, hinge_z, theta) de la ficha k (1 = la de encima)."""
    a=p['a'][k-1]; N=p['N']
    if u<=a: return p['yE']-(a-u),0.6+(2*N-k+1)*T,0.0
    s=suave((u-a)/F); th=180*s; z0=0.6+(2*N-k+1)*T; z1=0.6+k*T
    b=max(0.0,(th-90)/90)          # conserva su capa hasta pasar la vertical
    return p['yE'],z0+(z1-z0)*b,th
def punto_ficha(k,u,p,x,r):
    """Punto de la ficha: x de -50 a 50, r = distancia desde su borde superior (0..75)."""
    y,z,th=ficha(k,u,p); t=math.radians(th); return (x,y-r*math.cos(t),z+r*math.sin(t))
def punto_tira(c,u,p):
    d=c-u; return (p['yE']-d,0.45) if d>=0 else (p['yE']+d,0.15)    # delante sobre la banda / detrás bajo ella
def revisar(N=4):
    p=params(N); er=[]
    W,H=p['base']
    if p['yE']+FICHA[1]>H-3: er.append('no cabe arriba')
    if p['frente']+5>p['yE']: er.append('frente')
    # fichas giran en orden y sin solaparse en el tiempo
    for k in range(1,N):
        if p['a'][k-1]+F>p['a'][k]: er.append(f'giro {k} solapa {k+1}')
    # la zona final queda tapada en reposo y visible al final
    c0,c1=p['final']; cub=p['a'][-1]+FICHA[1]
    if c1>cub: er.append('final visible en reposo')
    if c0<p['pull']: er.append('final no visible')
    # sin choques: puntos de la ficha que gira contra las fichas planas (en reposo o ya giradas)
    for i in range(0,int(p['pull']*10)+1):
        u=i/10
        for k in range(1,N+1):
            if not 0<ficha(k,u,p)[2]<180: continue
            for x in(-50,0,50):
                for r in [q*2.5 for q in range(31)]:
                    X,Y,Z=punto_ficha(k,u,p,x,r)
                    for j in range(1,N+1):
                        if j==k: continue
                        y2,z2,t2=ficha(j,u,p)
                        if t2==0 and y2-FICHA[1]<=Y<=y2 and Z<z2+T-1e-9: er.append(('bajo',u,k,j,r))
                        if t2==180 and y2<=Y<=y2+FICHA[1] and Z<z2+T-1e-9: er.append(('sobre',u,k,j,r))
    # la tira delantera nunca pasa toda detrás de la banda
    if p['frente']-p['pull']<FICHA[1]: er.append('tira corta')
    return dict(errores=er[:5],**{k:v for k,v in p.items() if k in('yE','base','pull','frente')})
if __name__=='__main__':
    for N in(3,4,5,6): print(N,revisar(N))
