import json,math,io,base64,warnings; warnings.filterwarnings('ignore')
import numpy as np,cairosvg
from PIL import Image,ImageDraw
from pypdf import PdfWriter
import popup as pp
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
from shapely import affinity
W,H,NP=215.9,279.4,8; GR='#2a8f4f'
CSS='''<style>text{font-family:"DejaVu Sans";fill:#222}.c{fill:none;stroke:#d11;stroke-width:.35}.m{fill:none;stroke:#1557c0;stroke-width:.4;stroke-dasharray:4 1 .8 1}.v{fill:none;stroke:#8a2bb8;stroke-width:.4;stroke-dasharray:1.6 1.2}.p{fill:#f4d58d;fill-opacity:.55;stroke:none}.e{fill:none;stroke:#2a8f4f;stroke-width:.25;stroke-dasharray:1 1}.g{fill:none;stroke:#777;stroke-width:.25}</style>'''
def T(x,y,s,t,a='middle',b=False,f='#222'): return f'<text x="{x:.2f}" y="{y:.2f}" font-size="{s}" text-anchor="{a}" style="fill:{f}"{" font-weight=\'bold\'" if b else ""}>{t}</text>'
def TV(x,y,s,t,f='#222',b=False): return f'<g transform="translate({x} {y}) rotate(-90)">{T(0,0,s,t,f=f,b=b)}</g>'
def ln(c,*p): return f'<path class="{c}" d="M{p[0]},{p[1]}L{p[2]},{p[3]}"/>'
def rc(c,x,y,w,h,i='',r=0): return f'<rect class="{c}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"{f" id=\'{i}\'" if i else ""}/>'
def pth(c,pts,i=''): return f'<path class="{c}" d="M'+'L'.join(f'{x:.3f},{y:.3f}' for x,y in pts)+f'Z"{f" id=\'{i}\'" if i else ""}/>'
def poly(c,g,i=''): return pth(c,list(g.exterior.coords)[:-1],i)
def G(x,y,b): return f'<g transform="translate({x} {y})">{b}</g>'
def para(x,y,ls,s=2.9,dy=5): return ''.join(T(x,y+dy*k,s,t,'start') for k,t in enumerate(ls))
def page(t,b,n):
    r=''.join(ln('g',155+10*k,275,155+10*k,273 if k%5 else 271.5) for k in range(6))
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}">{CSS}<rect width="{W}" height="{H}" fill="#fff"/>'+T(10,11,4.2,t,'start',True)+T(W-10,11,3,f'{n} / {NP}','end')+b+ln('g',155,275,205,275)+r+T(153,275,2.6,'50 mm reales:','end')+T(10,271.4,2.6,'Imprimir al 100 %, carta, sin «ajustar a página». Rojo: corte · Azul: monte','start')+T(10,275.2,2.6,'Morado: valle · Amarillo: pegante · Verde: editable, no cortar','start')+'</svg>'


AW,AH,S=pp.ANCHO,pp.ALTO,pp.S;NP=4;F=pp.FILAS
def page_l(t,b,n):
    WL,HL=279.4,215.9;r=''.join(ln('g',160+10*k,10,160+10*k,12 if k%5 else 13.5) for k in range(6))
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{WL}mm" height="{HL}mm" viewBox="0 0 {WL} {HL}">{CSS}<rect width="{WL}" height="{HL}" fill="#fff"/>'+T(10,10,4,t,'start',True)+T(WL-8,10,3,f'{n} / {NP}','end')+ln('g',160,10,210,10)+r+T(158,11,2.4,'50 mm:','end')+b+'</svg>'
# zonas de contenido: caras de los bloques (en coordenadas de la hoja)
Z={};k=0
for f in F:
    if f['a']==0: continue
    a,b=f['a'],f['b']
    for x0,x1 in((S-a,S-a+b),(S-a+b,S+b)):
        k+=1;Z[f'hecho{k}']=box(x0+6,f['y0']+6,x1-6,f['y1']-6)
Z['titulo']=box(8,14,47,181);Z['sintesis']=box(228,14,252,181)
def lamina(txt=True):
    o=rc('c',0,0,AW,AH,'L_corte')
    for d in pp.dobleces(): o+=ln('v' if d['tipo']=='valle' else 'm',d['x'],d['y0'],d['x'],d['y1'])
    for c in pp.cortes(): o+=f'<path d="M{c["x0"]},{c["y"]}L{c["x1"]},{c["y"]}" stroke="#d11" stroke-width=".9" fill="none"/>'
    for k_,z in Z.items(): o+=poly('e',z,'L_'+k_)
    if txt:
        for k_,z in Z.items():
            c=z.centroid
            if k_.startswith('hecho'): o+=T(c.x,c.y-1,3.2,k_.replace('hecho','HECHO '),f=GR)+T(c.x,c.y+4,2.4,'fecha · título · texto',f=GR)
            else: o+=f'<g transform="translate({c.x+1.2} {c.y}) rotate(-90)">'+T(0,0,3.6,'TÍTULO' if k_=='titulo' else 'SÍNTESIS',f=GR)+'</g>'
        o+=T(S,AH+5,2.6,'lomo')
    return f'<g id="L">{o}</g>'
def huecos():
    """Zonas de la página de donde sale cada tira (no llevan pegante en el respaldo)."""
    return [box(S-f['a'],f['y0'],S+f['b'],f['y1']) for f in F if f['a']>0]
def respaldo(txt=True):
    o=rc('c',0,0,AW,AH,'R_corte')+ln('v',S,0,S,AH)
    glue=box(2,2,AW-2,AH-2).difference(unary_union([h.buffer(5,join_style=2) for h in huecos()]+[box(S-3,0,S+3,AH)]))
    for g in getattr(glue,'geoms',[glue]): o+=poly('p',g)
    for h in huecos(): o+=poly('g',h)
    if txt: o+=T(S,AH/2,3.4,'Cara interior del respaldo')+T(S,AH/2+5,2.6,'pegante solo en lo amarillo; los rectángulos grises quedan libres')
    return f'<g id="R">{o}</g>'
def vista(th,az=0.0,el=.38,sc=3.0):
    px,py=1400,1100;ca,sa,ce,se=math.cos(az),math.sin(az),math.cos(el),math.sin(el)
    Ry=np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]]);Rx=np.array([[1,0,0],[0,ce,se],[0,-se,ce]]);Rm=Rx@Ry
    S_=[]
    def quad(x0,x1,y0,y1,f,c,off=0.0):
        P=[pp.mapa(x,y,th,f) for x,y in((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
        if off:
            n=np.cross(P[1]-P[0],P[3]-P[0]);n/=np.linalg.norm(n);P=[p+off*n for p in P]
        S_.append((P,c))
    for f in F:
        a,b=f['a'],f['b']
        segs=[(0,S),(S,AW)] if a==0 else [(0,S-a),(S-a,S-a+b),(S-a+b,S+b),(S+b,AW)]
        for i,(x0,x1) in enumerate(segs):
            c=(238,232,220) if (a==0 or i in(0,3)) else ((248,196,160) if i==1 else (160,200,235))
            quad(x0,x1,f['y0'],f['y1'],f,c)
            if a>0 and i in(1,2):
                z=Z[[k_ for k_ in Z if k_.startswith('hecho')][[f2['id'] for f2 in F if f2['a']>0].index(f['id'])*2+(i-1)]]
                quad(z.bounds[0],z.bounds[2],z.bounds[1],z.bounds[3],f,(255,255,255),-.3)
    for x0,x1 in((0,S),(S,AW)): quad(x0,x1,0,AH,F[0],(120,120,150),-.0) if False else None
    eL,eR=pp.dirs(th)
    for e,o_ in((eL,eR),(eR,eL)):   # respaldo detrás de cada página
        n=o_-(o_@e)*e;nn=np.linalg.norm(n);n=n/nn if nn>1e-9 else np.array([0,0,1.])
        S_.append(([e*d+np.array([0,AH/2-y,0])-0.8*n for d,y in((0,0),(S,0),(S,AH),(0,AH))],(70,110,170)))
    Zb=np.full((py,px),-1e9);col=np.full((py,px,3),255,np.uint8);ids=np.zeros((py,px),int);yy,xx=np.mgrid[0:py,0:px]
    for k_,(Vv,c) in enumerate(S_,1):
        Pp=np.array([Rm@q for q in Vv]);uu=Pp[:,0]*sc+px/2;ww=py/2-Pp[:,1]*sc
        im=Image.new('1',(px,py));ImageDraw.Draw(im).polygon(list(zip(uu,ww)),fill=1);mk=np.array(im)
        s_,*_=np.linalg.lstsq(np.c_[uu,ww,np.ones(len(uu))],Pp[:,2],rcond=None);z=s_[0]*xx+s_[1]*yy+s_[2];q=mk&(z>Zb+.01);Zb[q]=z[q];col[q]=c;ids[q]=k_
    e=np.zeros_like(ids,bool);e[:-1]|=ids[:-1]!=ids[1:];e[:,:-1]|=ids[:,:-1]!=ids[:,1:];col[e]=(70,70,70)
    ys,xs=np.where(ids>0);im=Image.fromarray(col[ys.min():ys.max()+3,xs.min():xs.max()+3]);im.thumbnail((900,900));bf=io.BytesIO();im.save(bf,'PNG');return im.size,base64.b64encode(bf.getvalue()).decode()
g=''
for x,th,t_ in((36,40,'Abriendo (40°)'),(105,90,'Abierta a 90°: posición de lectura'),(174,150,'Casi plana (150°)')):
    (a,b),d=vista(th);hh=60;ww=hh*a/b
    if ww>64: ww=64;hh=ww*b/a
    g+=f'<image x="{x-ww/2}" y="{82-hh}" width="{ww}" height="{hh}" xlink:href="data:image/png;base64,{d}"/>'+T(x,88,2.8,t_)
g+=T(10,97,3.8,'Piezas','start',True)
rows=[('Pieza','Cant.','Medida exacta','Material'),('L · Lámina pop-up','1','260 × 195 mm; lomo a 130','Cartulina 180–200 g'),('R · Respaldo','1','260 × 195 mm','Cartulina 250 g o más, otro color')]
for i_,r in enumerate(rows):
    for x,tt in zip((10,62,78,160),r): g+=T(x,102.5+4.7*i_,2.7,tt,'start',i_==0)
    g+=ln('g',10,104+4.7*i_,206,104+4.7*i_)
g+=T(10,124,3.8,'Armado','start',True)+para(10,130,[
'1. Corta el contorno de L y solo las cuatro líneas rojas horizontales.',
'2. Marca con punzón y regla todas las líneas verticales. Morado: valle. Azul: monte.',
'3. Dobla L por el lomo, en valle, con la cara impresa hacia dentro.',
'4. Empuja cada bloque hacia dentro: el monte avanza y los dos valles lo siguen. Cierra la tarjeta y aplánala.',
'5. Dobla R por la mitad. Pon pegante solo en lo amarillo y pega L encima, con los lomos alineados.',
'   Las zonas grises de R quedan sin pegante: detrás de ellas salen los bloques.',
'6. Abre a 90° despacio. Los tres bloques salen solos y vuelven a guardarse al cerrar.'],2.75,5.1)
g+=T(10,169,3.8,'Contenido','start',True)+para(10,175,['Seis hechos, dos por bloque: cada bloque muestra dos caras a la vista con la tarjeta a 90°.','Orden de lectura: bloque de arriba (1 y 2), bloque central (3 y 4), bloque de abajo (5 y 6), de izquierda a derecha.','Título en el margen izquierdo y síntesis en el derecho.'],2.75,5.1)
g+=T(10,195,3.8,'Diferencia con la foto','start',True)+para(10,201,['Con las medidas de la foto las tres filas no cierran juntas: la de arriba necesita el lomo a 14 cm del borde,','la de abajo a 16 cm, y la cara central de 8 cm no puede unir las dos páginas a 90° sin un doblez intermedio.','Aquí cada bloque es una tira de dos caras (una paralela a cada página). Se conserva la idea: arriba, centro alto y abajo.'],2.75,5.1)
P1=G(10,14,lamina())
P2=G(10,14,respaldo())
FOR={'Círculo':Point(0,0).buffer(1,64),'Hexágono':Polygon([(-1.3,0),(-.75,-1),(.75,-1),(1.3,0),(.75,1),(-.75,1)]),'Nube':unary_union([Point(-.55,.2).buffer(.45),Point(.55,.2).buffer(.45),Point(0,-.15).buffer(.6),box(-.55,.2,.55,.65)]),
 'Pergamino':unary_union([box(-1.15,-.75,1.15,.75),Point(-1.15,0).buffer(.75),Point(1.15,0).buffer(.75)]).difference(unary_union([Point(-1.5,0).buffer(.3),Point(1.5,0).buffer(.3)])),'Escudo':unary_union([box(-1,-1,1,0),affinity.scale(Point(0,0).buffer(1,64),1,1.1).intersection(box(-1,0,1,2))]),'Banderín':Polygon([(-1.4,-1),(1.4,-1),(1.4,1),(0,.55),(-1.4,1)])}
FOR={k:affinity.scale(v,1,-1,origin=(0,0)) if k in('Escudo','Banderín') else v for k,v in FOR.items()}
def ajustar(f,z):
    b=f.bounds;zb=z.bounds;m=min((zb[2]-zb[0])/(b[2]-b[0]),(zb[3]-zb[1])/(b[3]-b[1]))
    f=affinity.scale(affinity.translate(f,-(b[0]+b[2])/2,-(b[1]+b[3])/2),m,m,origin=(0,0));return affinity.translate(f,(zb[0]+zb[2])/2,(zb[1]+zb[3])/2)
P3=para(10,20,['Las placas de cada hecho pueden tener cualquier forma si caben en la zona de su cara (gris), que deja 6 mm de margen','a los dobleces y a los cortes. Ejemplos en la cara 1 del bloque de arriba (63 × 30 mm), tamaño real.'],2.7)
zr=Z['hecho1'];zz=affinity.translate(zr,-zr.bounds[0],-zr.bounds[1])
for j,(k_,f) in enumerate(FOR.items()):
    q=ajustar(f,zz);assert zz.buffer(.01).contains(q);x,y=20+(j%2)*100,34+(j//2)*48
    P3+=G(x,y,poly('g',zz)+poly('c',q)+T(31.5,37,2.8,k_,b=True))
P3+=T(10,186,3.8,'Medidas de los bloques','start',True)
for i_,r in enumerate([('Bloque','Alto','Cara 1 (∥ página der.)','Cara 2 (∥ página izq.)','Dobleces desde el borde izq.')]+[(f['id'],f"{f['y1']-f['y0']:g}",f"{f['b']:g}",f"{f['a']:g}",f"{S-f['a']:g} V · {S-f['a']+f['b']:g} M · {S+f['b']:g} V") for f in F if f['a']>0]):
    for x,tt in zip((10,40,60,105,150),r): P3+=T(x,192+4.6*i_,2.6,tt,'start',i_==0)
P3+=para(10,216,['Regla para crear bloques nuevos: cara 1 = b, cara 2 = a, a + b ≤ 130, y los bloques de filas vecinas','van separados por un corte que cubre ambos. Así el bloque abre y cierra exacto en cualquier ángulo.'],2.7)
pages=[page('Estantería del tiempo · Guía de armado',g,1).replace(' / 8<',' / 4<'),page_l('L · Lámina pop-up (cara impresa = interior)',P1,2),page_l('R · Respaldo (cara interior)',P2,3),page('Formas de las placas y medidas',P3,4).replace(' / 8<',' / 4<')]
w=PdfWriter()
for k_,q in enumerate(pages,1): cairosvg.svg2pdf(q.encode(),write_to=f'p{k_}.pdf');w.append(f'p{k_}.pdf')
w.write('out/estanteria-del-tiempo-planos.pdf')
def wr(n,b,ww,hh): open(f'out/svg/{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{ww+2}mm" height="{hh+2}mm" viewBox="-1 -1 {ww+2} {hh+2}">{CSS}{b}</svg>')
wr('L',lamina(False),AW,AH);wr('R',respaldo(False),AW,AH)
Rr=lambda g_:[[round(x,3),round(y,3)] for x,y in list(g_.exterior.coords)[:-1]]
ctl=[]
for th in(0,45,90,135,180):
    ctl.append(dict(theta=th,puntos=[dict(x=x,y=y,p=[round(float(v),5) for v in pp.mapa(x,y,th)]) for x,y in((10,30),(100,30),(170,30),(250,30),(70,100),(120,100),(150,100),(200,100),(110,160),(200,160),(130,4))]))
json.dump(dict(version='1.0',unidades='mm',convenciones='Hoja: x de 0 a 260 (lomo en 130), y hacia abajo desde el borde superior; cara impresa = interior. Mundo: X derecha, Y arriba, Z hacia quien mira; lomo vertical en X=0, Z=0, centro de la hoja en Y=0.',
 hoja=[AW,AH],lomo=S,filas=F,dobleces=pp.dobleces(),cortes=pp.cortes(),zonas={k_:Rr(z) for k_,z in Z.items()},huecos_respaldo=[Rr(h) for h in huecos()],formas_ejemplo={k_:Rr(ajustar(f,Z['hecho1'])) for k_,f in FOR.items()},poses_de_control=ctl),open('out/modelo.json','w'),ensure_ascii=False,indent=1)
import pymupdf
d=pymupdf.open('out/estanteria-del-tiempo-planos.pdf')
for k_,q in enumerate(d): q.get_pixmap(dpi=80).save(f'v{k_+1}.png')
