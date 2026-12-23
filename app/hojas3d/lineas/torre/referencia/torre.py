"""Torre de cajas plegable. mm. Página derecha: x = distancia al lomo, y = hacia quien mira; la izquierda es su espejo."""
import math
import numpy as np
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
from shapely import affinity
D=15.0; MARCO=10.0; PAG=150.0
def niveles(cajas=(70,60,50),alfa=60,y1=94.0):
    """tipo F: bisagra en el panel frontal, V abierta hacia quien mira. tipo T: bisagra atrás, V invertida."""
    a=math.radians(alfa); L=[]; y=y1
    for k,c in enumerate(cajas):
        sg=1 if k%2==0 else -1
        if k:
            s=(cajas[k-1]+c)/4; sep=round((2*s*math.cos(a)-D*math.sin(a))*2)/2
            y=y+(sep if sg<0 else -sep)
        L.append(dict(lado=c,tipo='F' if sg>0 else 'T',sg=sg,y=y))
    return L
def region(n,alfa):
    """Huella del piso sobre su página: s a lo largo del brazo, w = fondo de la caja."""
    a=math.radians(alfa);S,C=math.sin(a),math.cos(a);g=n['sg']
    f=lambda s,w:(s*S+w*C, n['y']+g*(s*C-w*S))
    return Polygon([f(0,0),f(n['lado'],0),f(n['lado'],D),f(0,D)]),f
def local(n,alfa,p):
    a=math.radians(alfa);S,C=math.sin(a),math.cos(a);x,y=p[0],(p[1]-n['y'])*n['sg']
    return (x*S+y*C, x*C-y*S)
def vectores(n,alfa,theta,lado):
    """theta: apertura de la tarjeta 0..180. Devuelve u (brazo), w (fondo), c (altura). lado +1 derecha, -1 izquierda. z arriba."""
    a,t=math.radians(alfa),math.radians(theta/2);S,C=math.sin(a),math.cos(a);g=n['sg']
    p=np.array([lado*math.sin(t),0,math.cos(t)]); Y=np.array([0,g,0.])
    c=np.array([0,-g*S*math.cos(t),C]); c=c/np.linalg.norm(c)
    return S*p+C*Y, C*p-S*Y, c
def pose(L,alfa,theta,lado):
    o=np.zeros(3);R=[]
    for n in L:
        u,w,c=vectores(n,alfa,theta,lado)
        R.append((o+np.array([0,n['y'],0]),u,w,c)); o=o+n['lado']*c
    return R
def revisar(cajas=(70,60,50),alfa=60,y1=94.0,pag=PAG):
    L=niveles(cajas,alfa,y1); r={}
    A=[region(n,alfa)[0] for n in L]
    r['pegado_mm2']=[round(A[k].intersection(A[k+1]).area,1) for k in range(len(L)-1)]
    e=0;cr=9;pz=9
    for th in np.linspace(0,180,181):
        P=pose(L,alfa,th,1);Q=pose(L,alfa,th,-1);t=math.radians(th/2);nr=np.array([-math.cos(t),0,math.sin(t)])
        for (o,u,w,c),(o2,u2,w2,c2) in zip(P,Q):
            e=max(e,abs(u@c),abs(u@w),abs(np.linalg.norm(u)-1),abs(np.linalg.norm(c)-1),np.abs(c-c2).max(),np.abs(o-o2).max())
            cr=min(cr,u[0],w[0])          # cada mitad se queda de su lado
            pz=min(pz,c@nr)               # cada piso queda encima del anterior
    r['error_rigidez']=float(e);r['mitades_no_cruzan']=bool(cr>-1e-9);r['pisos_no_cruzan']=bool(pz>-1e-9)
    X=[];Y=[]
    for n,(o,u,w,c) in zip(L,pose(L,alfa,0,1)):
        for s in(0,n['lado']):
            for q in(0,D):
                for h in(0,n['lado']):
                    v=o+s*u+q*w+h*c; X.append(v[2]);Y.append(v[1])
    r['cerrada_x']=[round(min(X),1),round(max(X),1)];r['cerrada_y']=[round(min(Y),1),round(max(Y),1)]
    r['cabe']=bool(max(X)<=pag-3 and min(Y)>=3 and max(Y)<=pag-3)
    return r
def formas():
    P=lambda r,a:(r*math.sin(math.radians(a)),-r*math.cos(math.radians(a)))
    return {'Cuadrado':box(-1,-1,1,1),'Círculo':Point(0,0).buffer(1,64),'Hexágono':Polygon([P(1,30+60*k) for k in range(6)]),
     'Arco':unary_union([Point(0,0).buffer(.9,48),box(-.9,0,.9,1.1)]),'Estrella':Polygon([P(1 if k%2==0 else .5,36*k) for k in range(10)]),
     'Nube':unary_union([Point(-.55,.2).buffer(.45),Point(.55,.2).buffer(.45),Point(0,-.15).buffer(.6),box(-.55,.2,.55,.65)])}
def ajustar(f,lado):
    """Escala y centra una forma cualquiera en la zona de ventana (lado - 2*MARCO)."""
    b=f.bounds;m=(lado-2*MARCO)/max(b[2]-b[0],b[3]-b[1]); f=affinity.translate(f,-(b[0]+b[2])/2,-(b[1]+b[3])/2)
    return affinity.scale(f,m,m,origin=(0,0))
if __name__=='__main__':
    for c,a,y in(((70,60),60,94),((70,60,50),50,94),((70,60,50),55,94),((70,60,50),60,94),((70,60,50,40),60,94),((70,60,50,40),65,94)):
        print(c,a,[n['y'] for n in niveles(c,a,y)],revisar(c,a,y))
