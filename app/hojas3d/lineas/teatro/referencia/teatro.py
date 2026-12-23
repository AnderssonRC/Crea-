"""Teatro del tiempo. mm. Mundo: X derecha, Y arriba (lomo), Z hacia quien mira.
Todo punto se escribe como  a*pI + b*pD  (pI, pD = direcciones de la base izquierda y derecha).
Como las coordenadas (a, b) no cambian con la apertura, si nada se cruza en el plano (a, b), nada se cruza nunca.
v = altura en las piezas, de 0 (arriba) a 200: Y = 100 - v."""
import math
import numpy as np
from shapely.geometry import Polygon,Point,LineString,box
from shapely.ops import unary_union
from shapely import affinity
D=25.0              # fondo de los teatros
A0,A1=28.0,118.0    # teatro: del borde interior al exterior, distancia al lomo
C=50.0              # lado de las cajas del lomo
V0,V1=42.0,158.0    # teatros, de arriba a abajo
CAJAS=((10.0,40.0),(160.0,190.0))
OREJA=12.0          # ancho de la oreja y de su pestaña
MEDIO=D/2           # plano de la silueta
FIG=(30.0,60.0)     # figura colgante, máximo
AN,AL=A1-A0,V1-V0   # 90 x 116
TIRA={1:14.0,2:11.0,3:8.0}
def dirs(ap):
    t=math.radians(ap/2);return np.array([-math.sin(t),0,math.cos(t)]),np.array([math.sin(t),0,math.cos(t)])
def punto(a,b,v,ap):
    i,d=dirs(ap);return a*i+b*d+np.array([0,100-v,0])
def modulos(n):
    """Ventana y tira de título de cada hecho, en coordenadas del frente (x 0..90, y 0..116)."""
    m=AL/n;t=TIRA[n];return [dict(ventana=(8.0,k*m+6,82.0,(k+1)*m-t-4),titulo=(8.0,(k+1)*m-t-2,82.0,(k+1)*m-2)) for k in range(n)]
def planta():
    """Trazas en el plano (a,b) con su tramo de altura."""
    L=[]
    for q in('izq','der'):
        g=(lambda a,b:(a,b)) if q=='izq' else (lambda a,b:(b,a))
        for n,p in (('frente',((A0,D),(A1,D))),('pared_int',((A0,0),(A0,D))),('pared_ext',((A1,0),(A1,D))),('silueta',((A0,MEDIO),(A1,MEDIO)))): L.append((q,n,LineString([g(*p[0]),g(*p[1])]),(V0,V1)))
        for v in CAJAS:
            L.append((q,'cara',LineString([g(C,0),g(C,C)]),v)); w=(24.0,V0) if v[0]<50 else (V1,176.0)
            L.append((q,'oreja',LineString([g(C,D),g(C+OREJA,D)]),w))
    return L
def revisar():
    P=planta();cr=[]
    for i,x in enumerate(P):
        for y in P[i+1:]:
            if min(x[3][1],y[3][1])-max(x[3][0],y[3][0])<=0: continue
            if x[2].crosses(y[2]) or x[2].overlaps(y[2]): cr.append((x[:2],y[:2]))
    e=0;giro=[]
    for ap in range(1,180):
        i,d=dirs(ap);e=max(e,abs(np.linalg.norm(i)-1),abs(np.linalg.norm(d)-1))
        if (C-D)*math.sin(math.radians(ap))>=FIG[0]/2: giro.append(ap)
    return dict(cruces=cr,error=e,giro_libre=(giro[0],giro[-1]),cerrada=dict(teatros=A1+D,cajas=2*C,figura=2*C+FIG[0]/2),
      separacion_teatros=Polygon([(A0,0),(A1,0),(A1,D),(A0,D)]).distance(Polygon([(0,A0),(0,A1),(D,A1),(D,A0)])))
def encajar(f,r):
    """Escala y centra una forma en el rectángulo r."""
    b=f.bounds;w,h=r[2]-r[0],r[3]-r[1];m=min(w/(b[2]-b[0]),h/(b[3]-b[1]));f=affinity.scale(affinity.translate(f,-(b[0]+b[2])/2,-(b[1]+b[3])/2),m,m,origin=(0,0));return affinity.translate(f,(r[0]+r[2])/2,(r[1]+r[3])/2)
def silueta(perfil,r,alto=.55):
    """perfil: puntos (x 0..1, altura 0..1). Devuelve la silueta apoyada en el borde inferior de la zona r."""
    h=(r[3]-r[1])*alto;w=r[2]-r[0];return Polygon([(r[0],r[3])]+[(r[0]+x*w,r[3]-y*h) for x,y in perfil]+[(r[2],r[3])]).buffer(0)
def capa(n,perfiles,alto=.55):
    """Panel de siluetas: 90 x 116 con una abertura por hecho."""
    p=box(0,0,AN,AL)
    for m,q in zip(modulos(n),perfiles):
        x0,y0,x1,y1=m['ventana'];z=(x0-3,y0-3,x1+3,y1+3);p=p.difference(box(*z).difference(silueta(q,z,alto)))
    return p
def centrar(f,w=FIG[0],h=FIG[1]):
    c=f.centroid;f=affinity.translate(f,-c.x,0);b=f.bounds;m=min(w/2/max(-b[0],b[2]),h/(b[3]-b[1]));f=affinity.scale(f,m,m,origin=(0,0));b=f.bounds;return affinity.translate(f,0,-(b[1]+b[3])/2)
if __name__=='__main__':
    print(revisar());[print(n,modulos(n)) for n in(1,2,3)]
