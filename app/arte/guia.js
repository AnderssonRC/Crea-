// guia.js — hoja guía de una imagen: cómo se arma y cómo se mira con el celular.
import { lienzoMural, medidaTxt } from "../hojas3d/murales/arte.js?v=20261222";
import { pieMarca } from "../hojas3d/marca.js?v=20261218";

const TINTA = "#2a1d14", TINTA2 = "#7a6656", NARANJA = "#c2621f";

/** Hoja guía a k px por cm. */
export function hojaGuiaArte(e, geo, rec, imgs, k, titulo) {
  const { pag } = geo, c = document.createElement("canvas"), N = geo.partes.length; c.width = Math.round(pag.w * k); c.height = Math.round(pag.h * k);
  const x = c.getContext("2d"), ac = pag.w > pag.h; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.textBaseline = "top";
  const letra = (tam, peso = 500, fam = "Manrope, Arial, sans-serif") => { x.font = `${peso} ${tam * k}px ${fam}`; };
  const parrafo = (t, X, y, w, tam) => {
    let l = ""; const poner = () => { x.fillText(l, X * k, y * k); y += tam * 1.4; };
    for (const p of t.split(" ")) { const q = l ? l + " " + p : p; if (l && x.measureText(q).width > w * k) { poner(); l = p; } else l = q; }
    poner(); return y;
  };
  x.fillStyle = TINTA; letra(0.75, 600, "Fraunces, Georgia, serif"); let y = parrafo(titulo, 1, 0.9, pag.w - 2, 0.75);
  x.fillStyle = TINTA2; letra(0.32, 700); y = parrafo((N > 1 ? N + " hojas, " + geo.cols + " de ancho × " + geo.filas + " de alto. Armada" : "Una hoja. Recortada") + " mide " + medidaTxt(geo) + ".", 1, y + 0.05, pag.w - 2, 0.32) + 0.3;
  // Plano con el número de cada hoja.
  const w = ac ? pag.w * 0.5 - 1.4 : pag.w - 2, h = ac ? pag.h - y - 1.8 : pag.h * 0.42, s = Math.min(w / geo.W, h / geo.H), W = geo.W * s, H = geo.H * s, X = 1 + (w - W) / 2;
  x.drawImage(lienzoMural(e, geo, rec, imgs, W * k, H * k), X * k, y * k, W * k, H * k);
  x.strokeStyle = "#fff"; x.lineWidth = 0.05 * k; x.beginPath();
  for (const u of geo.uniones) { x.moveTo((X + u.x0 * s) * k, (y + u.y0 * s) * k); x.lineTo((X + u.x1 * s) * k, (y + u.y1 * s) * k); } x.stroke();
  if (N > 1) for (const p of geo.partes) {
    const a = (X + p.cx * s) * k, b = (y + p.cy * s) * k, r = Math.max(0.3, Math.min(0.6, geo.menor * s * 0.2));
    x.fillStyle = "#fff"; x.beginPath(); x.arc(a, b, r * k, 0, 7); x.fill(); x.fillStyle = TINTA; letra(r * 1.1, 800); x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(p.n, a, b + r * 0.06 * k); x.textAlign = "left"; x.textBaseline = "top";
  }
  const X2 = ac ? pag.w * 0.5 + 0.4 : 1, w2 = ac ? pag.w * 0.5 - 1.4 : pag.w - 2; if (!ac) y += H + 0.6;
  const union = { franja: "Une las hojas por la letra: pon pegante en la franja clara y coloca encima la hoja vecina, justo hasta la línea punteada.", marcas: "Une las hojas por la letra: junta borde con borde hasta que coincidan las rayitas y pega con cinta por detrás.", puzzle: "Encaja las fichas de cada hoja y pega con cinta por detrás." }[geo.conexion];
  const lista = (t, pasos) => {
    x.fillStyle = TINTA; letra(0.42, 800); x.fillText(t, X2 * k, y * k); y += 0.8;
    pasos.forEach((p, i) => { x.fillStyle = NARANJA; letra(0.32, 800); x.fillText(i + 1 + ".", X2 * k, y * k); x.fillStyle = "#3a2a1e"; letra(0.32); y = parrafo(p, X2 + 0.6, y, w2 - 0.6, 0.32) + 0.14; }); y += 0.3;
  };
  lista("Cómo se arma", ["Imprime al 100 %, sin «ajustar a la página». La regla de cada hoja debe medir 5 cm.", N > 1 && geo.conexion === "franja" ? "Recorta por la línea gris. No cortes las franjas claras: ahí va el pegante." : "Recorta por la línea gris.", ...(N > 1 ? [union] : []), "Pégala lisa, sin arrugas y donde no le dé un reflejo fuerte."]);
  lista("Cómo se mira", ["Abre en el celular el enlace que te compartieron.", "Toca «Abrir la cámara» y permite usarla.", "Apunta a la imagen hasta que se vea completa en la pantalla."]);
  pieMarca(x, k, pag); return c;
}
