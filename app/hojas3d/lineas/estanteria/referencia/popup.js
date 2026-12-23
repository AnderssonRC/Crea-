// Cinemática exacta del pop-up de pliegues paralelos (arquitectura origámica a 90°).
// Hoja: x 0..ANCHO (lomo en S), y hacia abajo. Mundo: X derecha, Y arriba, Z hacia quien mira.
export function dirs(theta){const t=theta*Math.PI/360;return{eL:[-Math.sin(t),0,Math.cos(t)],eR:[Math.sin(t),0,Math.cos(t)]};}
export function filaDe(m,y){return m.filas.find(f=>y>=f.y0&&y<=f.y1);}
export function mapa(m,x,y,theta,f){
  f=f||filaDe(m,y);const S=m.lomo,{eL,eR}=dirs(theta),a=f.a,b=f.b;let c;
  const lin=(u,v)=>[u[0]*v,u[1]*v,u[2]*v],add=(...p)=>p.reduce((s,q)=>[s[0]+q[0],s[1]+q[1],s[2]+q[2]]);
  if(a===0&&b===0) c=x<=S?lin(eL,S-x):lin(eR,x-S);
  else if(x<=S-a) c=lin(eL,S-x);
  else if(x<=S-a+b) c=add(lin(eL,a),lin(eR,x-(S-a)));
  else if(x<=S+b) c=add(lin(eL,a),lin(eR,b),lin(eL,-(x-(S-a+b))));
  else c=lin(eR,x-S);
  return [c[0],c[1]+m.hoja[1]/2-y,c[2]];
}
