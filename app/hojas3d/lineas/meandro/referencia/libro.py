"""Libro meandro del tiempo. mm. Una hoja de 4 columnas x R filas, cortes en zigzag, plegado en acordeón.
Hoja: x derecha, y arriba, fila 0 abajo; cara impresa hacia +z. Todas las páginas van en la misma cara."""
import math, numpy as np
W,H=48.0,62.0; COLS=4
def cadena(R=4):
    """Celdas (fila, columna) en el orden del acordeón: fila 0 de izquierda a derecha, fila 1 de derecha a izquierda..."""
    out=[]
    for r in range(R):
        cs=range(COLS) if r%2==0 else range(COLS-1,-1,-1)
        out+=[(r,c) for c in cs]
    return out
def nombres(R=4):
    n=COLS*R;return ['TI']+[str(k) for k in range(1,n-1)]+['TF']   # TI/TF: tapa interior delantera / trasera
def dobleces(R=4):
    """Lista (i, i+1, tipo, eje) entre celdas consecutivas. tipo: 'valle' (cara con cara: lomo) o 'monte' (espalda con espalda)."""
    ch=cadena(R);out=[]
    for i in range(len(ch)-1):
        (r1,c1),(r2,c2)=ch[i],ch[i+1]
        if r1==r2:
            cb=max(c1,c2);eje=((cb*W,r1*H),(cb*W,(r1+1)*H))
            tipo='valle' if i%2==0 else 'monte'
        else:
            eje=((c1*W,r2*H),((c1+1)*W,r2*H));tipo='monte'
        out.append((i,i+1,tipo,eje))
    return out
def cortes(R=4):
    """Segmentos de corte entre filas: dejan unida solo la celda donde gira el acordeón."""
    out=[]
    for r in range(1,R):
        if r%2==1: out.append(((0,r*H),(3*W,r*H)))      # gira por la derecha
        else: out.append(((W,r*H),(4*W,r*H)))           # gira por la izquierda
    return out
def girada(r): return r%2==1      # filas impares se imprimen giradas 180°
def rot(u,a):
    u=np.asarray(u,float);u/=np.linalg.norm(u);x,y,z=u;c,s=math.cos(a),math.sin(a);t=1-c
    return np.array([[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]])
def plegar(R=4):
    """Compone los dobleces a 180° y devuelve, por panel, la transformación (R, t) al estado cerrado."""
    ch=cadena(R);T=[(np.eye(3),np.zeros(3))]
    for i,j,tipo,(a,b) in dobleces(R):
        Ri,ti=T[-1];a3,b3=np.r_[a,0.],np.r_[b,0.];Rf=rot(b3-a3,math.pi*(1 if tipo=='valle' else -1))
        Rn=Ri@Rf;tn=Ri@(a3-Rf@a3)+ti;T.append((Rn,tn))
    return T
def verificar(R=4):
    ch=cadena(R);T=plegar(R);nm=nombres(R);res=dict(huella=0,arriba=0,lomo=0,caras=[])
    def P(i,p): Ri,ti=T[i];return Ri@np.r_[p,0.]+ti
    ref=None
    for i,(r,c) in enumerate(ch):
        x0,y0=c*W,r*H;cs=[P(i,(x0,y0)),P(i,(x0+W,y0)),P(i,(x0+W,y0+H)),P(i,(x0,y0+H))]
        bb=(min(q[0] for q in cs),min(q[1] for q in cs),max(q[0] for q in cs),max(q[1] for q in cs))
        if ref is None: ref=bb
        res['huella']=max(res['huella'],max(abs(u-v) for u,v in zip(bb,ref)))
        up=np.array([0,1.,0]) if not girada(r) else np.array([0,-1.,0])   # "arriba" del contenido impreso
        res['arriba']=max(res['arriba'],np.abs(T[i][0]@up-np.array([0,1,0])).max())
        n=T[i][0]@[0,0,1];res['caras'].append((nm[i],int(round(n[2]))))
    # todos los dobleces de lomo deben caer en la misma recta vertical
    xs=set()
    for i,j,tipo,(a,b) in dobleces(R):
        if tipo=='valle': xs.add(tuple(np.round(P(i,a)[:2],6)));xs.add(tuple(np.round(P(i,b)[:2],6)))
    res['lomo_x']=sorted({x for x,y in xs});res['ref']=ref
    return res
if __name__=='__main__':
    for R in(2,3,4):
        v=verificar(R);print(R,{k:v[k] for k in('huella','arriba','lomo_x','ref')});print('  ',v['caras'])

# ---------- libro en 3D: hojas que giran sobre el lomo ----------
E_CAPA=0.3
def hojas(R=4):
    """Hoja 0 = tapa delantera (fuera: portada; dentro: TI). Hojas 1..n = pliegos (frente: página impar, dorso: par). Última = tapa trasera (TF) fija."""
    n=2*R-1;nm=nombres(R)
    out=[dict(id='TAPA_D',frente='portada',dorso='TI')]
    for k in range(1,n): out.append(dict(id=f'P{k}',frente=str(2*k-1),dorso=str(2*k)))
    out.append(dict(id='TAPA_T',frente='TF',dorso='contraportada'));return out
def suave(x): x=min(1,max(0,x));return x*x*(3-2*x)
def hoja(i,s,R=4):
    """Ángulo (grados) y altura de la bisagra de la hoja i para el control s (0 = cerrado, 2R = abierto en la última página)."""
    N=2*R;th=0.0 if i>=N else 180*suave(s-i)
    z=(N-i)*E_CAPA if th<90 else (i+1)*E_CAPA
    return th,z
def punto(i,s,x,y,R=4):
    th,z=hoja(i,s,R);t=math.radians(th);return (x*math.cos(t),y,z+x*math.sin(t))
def sin_choques(R=4,W_=W+3):
    N=2*R;bad=[]
    for q in range(0,int(N*40)+1):
        s=q/40
        for i in range(N):
            th,z=hoja(i,s,R)
            if not 0<th<180: continue
            for x in np.linspace(0,W_,12):
                X,Y,Z=punto(i,s,x,0,R)
                for j in range(N+1):
                    if j==i: continue
                    tj,zj=hoja(j,s,R)
                    if abs(X)<1e-6: continue
                    if tj==0 and 0<=X<=W_ and Z<zj+E_CAPA-1e-9: bad.append((s,i,j))
                    if tj==180 and -W_<=X<=0 and Z<zj+E_CAPA-1e-9: bad.append((s,i,j))
    return bad[:5]
