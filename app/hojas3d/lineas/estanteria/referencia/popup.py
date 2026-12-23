"""Estantería del tiempo: tarjeta pop-up de cortes y dobleces paralelos (arquitectura de papel a 90°). mm.
Hoja: x de 0 a ANCHO (lomo en S), y hacia abajo desde el borde superior; cara impresa = interior de la tarjeta.
Cada bloque es una tira entre dos cortes, con 3 dobleces: S-a (valle), S-a+b (monte), S+b (valle).
Con la tarjeta abierta un ángulo theta, el punto de la hoja va a: página izq. (S-x)·eL; cara 1: a·eL+(x-(S-a))·eR; cara 2: a·eL+b·eR-(x-(S-a+b))·eL; página der. (x-S)·eR."""
import math, numpy as np
ANCHO,ALTO=260.0,195.0; S=ANCHO/2
FILAS=[dict(id='margen_sup',y0=0,y1=8,a=0,b=0),
       dict(id='arriba',y0=8,y1=50,a=50,b=75),
       dict(id='centro',y0=50,y1=145,a=75,b=45),
       dict(id='abajo',y0=145,y1=187,a=45,b=80),
       dict(id='margen_inf',y0=187,y1=195,a=0,b=0)]
def dirs(theta):
    t=math.radians(theta)/2
    return np.array([-math.sin(t),0,math.cos(t)]),np.array([math.sin(t),0,math.cos(t)])   # eL, eR (X derecha, Y arriba, Z hacia quien mira)
def fila_de(y):
    for f in FILAS:
        if f['y0']<=y<=f['y1']: return f
def mapa(x,y,theta,f=None):
    f=f or fila_de(y);eL,eR=dirs(theta);a,b=f['a'],f['b'];up=np.array([0,ALTO/2-y,0])
    if a==0 and b==0: p=(S-x)*eL if x<=S else (x-S)*eR
    elif x<=S-a: p=(S-x)*eL
    elif x<=S-a+b: p=a*eL+(x-(S-a))*eR
    elif x<=S+b: p=a*eL+b*eR-(x-(S-a+b))*eL
    else: p=(x-S)*eR
    return p+up
def dobleces():
    out=[]
    for f in FILAS:
        if f['a']==0: out.append(dict(x=S,y0=f['y0'],y1=f['y1'],tipo='valle',fila=f['id']))
        else:
            for x,t in((S-f['a'],'valle'),(S-f['a']+f['b'],'monte'),(S+f['b'],'valle')): out.append(dict(x=x,y0=f['y0'],y1=f['y1'],tipo=t,fila=f['id']))
    return out
def cortes():
    out=[]
    for f,g in zip(FILAS,FILAS[1:]):
        r=[(S-h['a'],S+h['b']) for h in(f,g) if h['a']>0]
        if r: out.append(dict(y=f['y1'],x0=min(q[0] for q in r),x1=max(q[1] for q in r)))
    return out
def revisar():
    err=0;cuna=9;cab=0
    for th in np.arange(0,180.01,1):
        eL,eR=dirs(th);M=np.array([eL[[0,2]],eR[[0,2]]]).T
        for f in FILAS:
            y=(f['y0']+f['y1'])/2;xs=np.linspace(0,ANCHO,1041)
            P=[mapa(x,y,th,f) for x in xs]
            for i in range(len(xs)-1): err=max(err,abs(np.linalg.norm(P[i+1]-P[i])-(xs[i+1]-xs[i])))   # longitudes conservadas
            if th>0.5:
                for p in P:
                    c=np.linalg.solve(M,p[[0,2]]) if th<179.5 else np.array([1,1]);cuna=min(cuna,c.min())
            if th==0: cab=max(cab,max(np.linalg.norm(p[[0,2]]) for p in P))
    return dict(error_longitud=err,dentro_de_la_cuna=cuna,cerrada_alcance=cab,pagina=S)
if __name__=='__main__':
    print(revisar());print(cortes());print(dobleces())
