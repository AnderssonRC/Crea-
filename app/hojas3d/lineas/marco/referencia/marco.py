"""Marco del tiempo. mm. Mundo: X derecha, Y arriba (a lo largo del lomo), Z hacia quien mira. Lomo = eje Y (X=0, Z=0).
En las piezas planas v va de arriba (0) hacia abajo (200): Y = 100 - v."""
import math
import numpy as np
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
from shapely import affinity
ALTO=15.0   # altura del marco sobre la base
CAJA=50.0   # distancia de la caja al lomo = medio frente
R=125.0     # alcance del marco desde el lomo
BR=15.0     # ancho de los brazos
V=(25.0,175.0)              # marco, de arriba a abajo
CAJAS=((10.0,40.0),(160.0,190.0))
FIG=(60.0,90.0)             # tamaño máximo de la figura giratoria
PAG=(149.0,200.0)
Z=np.array([0,0,1.])
def pose(ap,alfa=90):
    """ap: 0 cerrada, 180 plana. alfa: giro de la figura (90 = de frente, 0 = de perfil)."""
    t=math.radians(ap/2);a=math.radians(alfa);P={s:np.array([s*math.sin(t),0,math.cos(t)]) for s in(1,-1)}
    return dict(p=P,H=ALTO*Z,C={s:CAJA*P[s]+ALTO*Z for s in P},F=(ALTO+2*CAJA*math.cos(t))*Z,fig=np.array([math.sin(a),0,math.cos(a)]))
def alfa_segura(ap,alfa):
    """Giro libre entre 50 y 130 grados; se alinea poco a poco hasta 40 (perfil) o 140 (frente)."""
    if 50<=ap<=130: return alfa
    if ap<50: m=round(alfa/180)*180; k=max(0,(ap-40)/10)
    else: m=round((alfa-90)/180)*180+90; k=max(0,(140-ap)/10)
    return m+(alfa-m)*k
def revisar():
    e=0;m=9e9;lib=[]
    for ap in range(0,181):
        q=pose(ap);t=math.radians(ap/2)
        for s in(1,-1):
            p=q['p'][s]
            e=max(e,abs(np.linalg.norm(q['F']-q['C'][s])-CAJA),abs(np.linalg.norm(q['C'][s]-CAJA*p)-ALTO),abs(np.linalg.norm(q['C'][s]-q['H'])-CAJA),abs(np.linalg.norm(R*p+ALTO*Z-R*p)-ALTO))
        assert q['F'][2]>=ALTO-1e-9
        mn=9e9
        for a in (range(0,360,5) if 40<=ap<=140 else [alfa_segura(ap,90 if ap>90 else 0)]):
            d=pose(ap,a)['fig']
            for g in(FIG[0]/2,-FIG[0]/2):
                x=q['F']+g*d
                for s in(1,-1):
                    n=np.array([-s*math.cos(t),0,math.sin(t)]); mn=min(mn,(x-q['H'])@n)   # distancia al plano del marco
        lib.append(mn)
    c=pose(0)
    return dict(error_rigidez=e,figura_sobre_marco_min=float(min(lib)),cerrada=dict(marco=R+ALTO,caja=float(c['F'][2]),figura=float(c['F'][2]+FIG[0]/2)))
def centrar(f,w=FIG[0],h=FIG[1]):
    """Figura giratoria: el hilo pasa por el centro de masa; queda a lo sumo a w/2 de cada lado."""
    c=f.centroid;f=affinity.translate(f,-c.x,0);b=f.bounds;m=min(w/2/max(-b[0],b[2]),h/(b[3]-b[1]))
    f=affinity.scale(f,m,m,origin=(0,0));b=f.bounds;return affinity.translate(f,0,-(b[1]+b[3])/2)
def tarjetas(n=3,y0=41.0,y1=159.0,g=3.5):
    h=(y1-y0-g*(n-1))/n; return [(y0+i*(h+g),h) for i in range(n)]
if __name__=='__main__':
    print(revisar());print({n:[(round(a,2),round(b,2)) for a,b in tarjetas(n)] for n in(2,3,4)})
