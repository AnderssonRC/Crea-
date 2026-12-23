"""Mapa del tiempo (pliegue de mapa en carpeta, base preliminar). mm.
Hoja cuadrada de lado L. Coordenadas planas de la hoja: centro O en el origen, x derecha, y arriba, contenido hacia +z.
Carpeta: X = lomo (horizontal), tapa de abajo fija en z=0, tapa de arriba gira; contenido hacia +z.
La hoja se pega con su diagonal d2 (de C1=(-h,h) a C3=(h,-h)) sobre el lomo."""
import math, numpy as np
L=170.0; h=L/2
V={'O':(0,0),'Mx+':(h,0),'My+':(0,h),'Mx-':(-h,0),'My-':(0,-h),'C0':(h,h),'C1':(-h,h),'C2':(-h,-h),'C3':(h,-h)}
PAN={'Q0':['O','Mx+','C0','My+'],          # cuarto pegado a la tapa de arriba
     'Q2':['O','Mx-','C2','My-'],          # cuarto pegado a la tapa de abajo
     'A1':['O','My+','C1'],'B1':['O','C1','Mx-'],      # cuarto izquierdo, partido por la diagonal del lomo
     'A3':['O','Mx+','C3'],'B3':['O','C3','My-']}      # cuarto derecho
def rot(u,ang):
    u=np.asarray(u,float);u=u/np.linalg.norm(u);x,y,z=u;C,S=math.cos(ang),math.sin(ang);t=1-C
    return np.array([[t*x*x+C,t*x*y-S*z,t*x*z+S*y],[t*x*y+S*z,t*y*y+C,t*y*z-S*x],[t*x*z-S*y,t*y*z+S*x,t*z*z+C]])
def H(R): T=np.eye(4);T[:3,:3]=R;return T
R45=H(rot([0,0,1],math.radians(45)))              # hoja -> carpeta: la diagonal d2 queda sobre el eje X
def angulos(phi):
    """phi: apertura de la carpeta en grados (0 cerrada, 180 plana). Devuelve (rho medianas, d2) en radianes."""
    p=math.radians(phi)
    rho=0.0 if phi>=180 else math.pi if phi<=0 else 2*math.atan(math.sqrt(2)/math.tan(p/2))
    return rho,-(math.pi-p)
def poses(phi):
    """Matrices 4x4 en el marco de la carpeta. Aplicar a puntos de la hoja en coordenadas planas (x, y, 0, 1)."""
    rho,d2=angulos(phi)
    Q2=R45                                                      # fija
    Q0=H(rot([1,0,0],math.pi-math.radians(phi)))@R45            # gira sobre el lomo
    hinge=lambda T,a,b,ang:T@H(rot(np.r_[V[b],0]-np.r_[V[a],0],ang)) # bisagra por O (todas pasan por O)
    A1=hinge(Q0,'O','My+',rho)     # mediana O-My+ (valle)
    B1=hinge(Q2,'O','Mx-',-rho)
    A3=hinge(Q0,'O','Mx+',-rho)
    B3=hinge(Q2,'O','My-',rho)
    return dict(Q0=Q0,Q2=Q2,A1=A1,B1=B1,A3=A3,B3=B3)
def pt(T,k): return (T@np.r_[V[k],0,1])[:3]
def revisar():
    out=dict(err_lomo=0,err_diag=0,lado=9,ext=[])
    for phi in np.arange(0.5,180.01,0.5):
        T=poses(phi)
        # las mitades de cada cuarto lateral deben coincidir en la diagonal d2 (O-C1 y O-C3)
        out['err_diag']=max(out['err_diag'],np.abs(pt(T['A1'],'C1')-pt(T['B1'],'C1')).max(),np.abs(pt(T['A3'],'C3')-pt(T['B3'],'C3')).max())
        # medianas compartidas con los cuartos pegados
        out['err_lomo']=max(out['err_lomo'],np.abs(pt(T['A1'],'My+')-pt(T['Q0'],'My+')).max(),np.abs(pt(T['B1'],'Mx-')-pt(T['Q2'],'Mx-')).max(),
                            np.abs(pt(T['A3'],'Mx+')-pt(T['Q0'],'Mx+')).max(),np.abs(pt(T['B3'],'My-')-pt(T['Q2'],'My-')).max())
        # todo queda dentro de la cuña entre las tapas (lado del contenido)
        t=math.pi-math.radians(phi);nA=rot([1,0,0],t)@[0,0,1]
        for f,ks in PAN.items():
            for k in ks:
                x=pt(T[f],k);out['lado']=min(out['lado'],x[2],x@nA)
        xs=np.array([pt(T[f],k) for f in PAN for k in PAN[f]])
        out['ext'].append((phi,*xs.min(0),*xs.max(0)))
    return out
if __name__=='__main__':
    r=revisar();print({k:v for k,v in r.items() if k!='ext'})
    for e in r['ext'][::60]+[r['ext'][0]]: print([round(float(v),1) for v in e])

def choques(T,n=7):
    """Comprueba que ningún panel atraviese otro: muestrea puntos interiores de cada panel contra los demás (prueba de segmentos)."""
    import itertools
    def tris(f):
        ks=PAN[f];return [(ks[0],ks[i],ks[i+1]) for i in range(1,len(ks)-1)]
    def seg_tri(p,q,a,b,c):
        nrm=np.cross(b-a,c-a);nrm/=np.linalg.norm(nrm);d1=(p-a)@nrm;d2=(q-a)@nrm
        if d1*d2>-1e-8 or min(abs(d1),abs(d2))<1e-3: return False
        x=p+(q-p)*d1/(d1-d2);w=[np.cross(b-a,x-a)@nrm,np.cross(c-b,x-b)@nrm,np.cross(a-c,x-c)@nrm];return min(w)>1e-3
    out=set()
    for f,g in itertools.permutations(PAN,2):
        com=set(PAN[f])&set(PAN[g])
        for (a,b,c) in tris(g):
            A,B,C=pt(T[g],a),pt(T[g],b),pt(T[g],c);ks=PAN[f]
            for i in range(len(ks)):
                u,w=ks[i],ks[(i+1)%len(ks)]
                if {u,w}&{a,b,c}: continue
                if seg_tri(pt(T[f],u),pt(T[f],w),A,B,C): out.add(tuple(sorted((f,g))))
    return out
