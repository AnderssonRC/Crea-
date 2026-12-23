// arte.js — «Teatro del tiempo»: dibujo de las piezas (editor, 3D e impresión)
// y hojas del PDF (carta al 100 %). Medidas de referencia/modelo.json y svg/.
//
// Las capas de cada teatro se dibujan en coordenadas del frente (x 0..90,
// y 0..116): E (fondo), S (siluetas) y D (frente con ventanas). En las piezas
// impresas: D x = 35 + x, y = 18 + y; S x = 10 + x; E igual.
// Bases: B1 x = 150 − a, B2 x = a − 1 (y = v).

import { BASE } from "./datos.js?v=20261218";
import { AN, AL, MITAD } from "./geometria.js?v=20261218";
import { zonasFigura, pintarFigura, pintarLomo, lienzo } from "../marco/arte.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

export { zonasFigura, pintarFigura, lienzo };
export const PIEZA_D = { w: 160, h: 152 }, PIEZA_S = { w: 110, h: 116 }, PIEZA_C = { w: 124, h: 30 };

const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const hechosDe = (geo, s) => geo.hechos.filter(h => h.s === s);
const rectBase = (s, a, v) => ({ x: s < 0 ? 150 - a[1] : a[0] - 1, y: v[0], w: a[1] - a[0], h: v[1] - v[0] });
export const zonaTexto = (s, j) => rectBase(s, BASE.texto.d, BASE.texto.v[j]);

/* ---------- capas del teatro (coordenadas del frente) ---------- */

/** Capa E (fondo): cielo del color del hecho y la imagen, el texto o el espacio para dibujar. */
export function pintarFondo(ctx, geo, s, e, imgs, modo) {
  ctx.save();
  for (const h of hechosDe(geo, s)) {
    const d = e.fichas[h.i] || {}, c = colorHecho(e, h.i), y0 = h.modulo.y0, y1 = h.modulo.y1;
    if (modo === "hoja" && e.sinColor) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, y0, AN, y1 - y0); }
    else {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, P.mezclar(c, "#ffffff", 0.78)); g.addColorStop(1, P.mezclar(c, "#ffffff", 0.42));
      ctx.fillStyle = g; ctx.fillRect(0, y0, AN, y1 - y0);
    }
    const r = h.fondo, centro = d.centro || "imagen", img = P.imagenDe(imgs, d.img);
    if (centro === "imagen" && img) P.imagenCubre(ctx, img, P.rectPoly(r));
    else if (centro === "texto" && String(d.texto || "").trim()) {
      const v = h.ventanaRect;
      P.textoEnCaja(ctx, d.texto, { x: v.x + 4, y: v.y + 3, w: v.w - 8, h: v.h * (h.perfil ? 1 - h.altoSil * 0.9 : 1) - 6 }, { max: 4.2, min: 1.6, peso: 700, lineas: 8, color: P.tintaDe(e, modo, P.mezclar(c, "#ffffff", 0.7)), inter: 1.15 });
    } else if (modo === "editor") {
      const v = h.ventanaRect;
      P.textoEnCaja(ctx, centro === "dibujo" ? "Dibuja aquí el fondo" : "Toca para poner el fondo", { x: v.x + v.w * 0.22, y: v.y + v.h * 0.2, w: v.w * 0.56, h: Math.min(5, v.h / 4) }, { max: 3, min: 1.4, peso: 700, lineas: 1, color: "rgba(42,29,20,0.45)" });
    }
  }
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, AN, AL));
  ctx.restore();
}

/** Capa S: siluetas del color del hecho (oscurecido) con la abertura recortada. */
export function pintarSiluetas(ctx, geo, s, e, modo) {
  ctx.save();
  for (const h of hechosDe(geo, s)) {
    const c = P.colorDe(e, modo, P.mezclar(colorHecho(e, h.i), "#2a1d14", 0.42));
    ctx.beginPath(); ctx.rect(0, h.modulo.y0, AN, h.modulo.y1 - h.modulo.y0); P.trazar(ctx, h.abertura);
    ctx.fillStyle = c; ctx.fill("evenodd");
  }
  if (modo === "hoja") P.corte(ctx, () => { for (const h of hechosDe(geo, s)) P.trazar(ctx, h.abertura); });
  ctx.restore();
}

/** Tira de título: ficha con la fecha a la izquierda y el título a la derecha. */
export function zonasTira(h) {
  const t = h.titulo, wf = Math.min(28, t.w * 0.36);
  return { fecha: { x: t.x, y: t.y, w: wf, h: t.h }, titulo: { x: t.x + wf + 1.5, y: t.y, w: t.w - wf - 1.5, h: t.h } };
}
/** Capa D (cara del frente): color del teatro, ventanas y tiras de título. */
export function pintarFrente(ctx, geo, s, e, modo) {
  const base = P.colorDe(e, modo, e.colorTeatro, "#7b2d3b"), tinta = P.tintaDe(e, modo, base);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, AN, AL);
  for (const h of hechosDe(geo, s)) P.trazar(ctx, h.ventana);
  ctx.fillStyle = base; ctx.fill("evenodd");
  for (const h of hechosDe(geo, s)) {
    const d = e.fichas[h.i] || {}, c = P.colorDe(e, modo, colorHecho(e, h.i)), tc = P.tintaDe(e, modo, c), z = zonasTira(h);
    if (!(modo === "hoja" && e.sinColor)) { ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.beginPath(); P.trazar(ctx, h.ventana); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = c; ctx.beginPath(); P.rectRedondo(ctx, z.fecha.x, z.fecha.y, z.fecha.w, z.fecha.h, 1.2); ctx.fill();
    const fz = { x: z.fecha.x + 1, y: z.fecha.y + 0.6, w: z.fecha.w - 2, h: z.fecha.h - 1.2 };
    const tz = { x: z.titulo.x, y: z.titulo.y + 0.4, w: z.titulo.w, h: z.titulo.h - 0.8 };
    if (String(d.fecha || "").trim()) P.textoEnCaja(ctx, d.fecha, fz, { max: 6, min: 1.6, fuente: P.F_TITULO, peso: 700, lineas: 1, color: tc });
    else if (modo === "editor") P.textoEnCaja(ctx, "Fecha", fz, { max: 3.4, min: 1.6, peso: 700, lineas: 1, color: P.fantasmaDe(tc) });
    if (String(d.titulo || "").trim()) P.textoEnCaja(ctx, d.titulo, tz, { max: 5, min: 1.6, peso: 800, lineas: 2, color: tinta, alinear: "left" });
    else if (modo === "editor") P.textoEnCaja(ctx, "Título del hecho", tz, { max: 3.4, min: 1.6, peso: 700, lineas: 1, color: P.fantasmaDe(tinta), alinear: "left" });
    if (modo === "editor") P.guia(ctx, () => { ctx.rect(fz.x, fz.y, fz.w, fz.h); ctx.rect(tz.x, tz.y, tz.w, tz.h); });
  }
  if (modo === "hoja") P.corte(ctx, () => { for (const h of hechosDe(geo, s)) P.trazar(ctx, h.ventana); });
  ctx.restore();
}

/** Módulo del hecho i tal como se ve de frente: fondo, siluetas y frente, uno sobre otro. */
export function pintarModulo(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i];
  ctx.save();
  ctx.beginPath(); ctx.rect(0, h.modulo.y0, AN, h.modulo.y1 - h.modulo.y0); ctx.clip();
  pintarFondo(ctx, geo, h.s, e, imgs, modo);
  pintarSiluetas(ctx, geo, h.s, e, modo);
  pintarFrente(ctx, geo, h.s, e, modo);
  if (modo === "editor") P.guia(ctx, () => P.trazar(ctx, h.ventana));
  ctx.restore();
}

/* ---------- piezas impresas ---------- */

/** Contorno de D1 (svg/D1); D2 es su espejo. */
const D1 = [[160, 20], [150, 18], [103, 18], [103, 15], [115, 15], [115, 0], [91, 0], [91, 18], [10, 18], [0, 20], [0, 132], [10, 134], [91, 134], [91, 152], [115, 152], [115, 137], [103, 137], [103, 134], [150, 134], [160, 132]];
export const contornoD = (s) => (s < 0 ? D1 : D1.map(([x, y]) => [160 - x, y]));

export function pintarPiezaD(ctx, geo, s, e, imgs, modo) {
  const base = P.colorDe(e, modo, e.colorTeatro, "#7b2d3b"), tinta = P.tintaDe(e, modo, base), pts = contornoD(s);
  const xo = s < 0 ? 103 : 57, xe = s < 0 ? [103.7, 114.3] : [45.7, 56.3];
  ctx.save();
  ctx.fillStyle = base; ctx.beginPath(); P.trazar(ctx, pts);
  for (const h of hechosDe(geo, s)) P.trazar(ctx, h.ventana.map(([x, y]) => [x + 35, y + 18]));
  ctx.fill("evenodd");
  ctx.save(); ctx.translate(35, 18); pintarFrente(ctx, geo, s, e, "hoja"); ctx.restore();
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.8, 21, 8.4, 110); ctx.rect(150.8, 21, 8.4, 110); ctx.rect(xe[0], 0.7, xe[1] - xe[0], 13.6); ctx.rect(xe[0], 137.7, xe[1] - xe[0], 13.6); });
  P.texto(ctx, "base", 5, 76, 2.2, { peso: 700, giro: -Math.PI / 2 }); P.texto(ctx, "base", 155, 76, 2.2, { peso: 700, giro: -Math.PI / 2 });
  P.texto(ctx, "caja", (xe[0] + xe[1]) / 2, 7.5, 2.2, { peso: 700 }); P.texto(ctx, "caja", (xe[0] + xe[1]) / 2, 144.5, 2.2, { peso: 700 });
  P.texto(ctx, s < 0 ? "pared de afuera" : "pared del lomo", 22.5, 76, 2.3, { peso: 700, color: tinta, giro: -Math.PI / 2 });
  P.texto(ctx, s < 0 ? "pared del lomo" : "pared de afuera", 137.5, 76, 2.3, { peso: 700, color: tinta, giro: -Math.PI / 2 });
  P.texto(ctx, (s < 0 ? "D1 · teatro izquierdo" : "D2 · teatro derecho") + " · frente", 40, 9, 2.8, { peso: 800, alinear: "left" });
  P.monte(ctx, () => { for (const x of [10, 35, 125, 150]) P.segmento(ctx, [x, 18], [x, 134]); P.segmento(ctx, [xo, 0], [xo, 15]); P.segmento(ctx, [xo, 137], [xo, 152]); });
  P.corte(ctx, () => P.trazar(ctx, pts));
  ctx.restore();
}

export function pintarPiezaS(ctx, geo, s, e, modo) {
  const pts = [[0, 2], [10, 0], [100, 0], [110, 2], [110, 114], [100, 116], [10, 116], [0, 114]];
  ctx.save();
  ctx.save(); ctx.translate(10, 0); pintarSiluetas(ctx, geo, s, e, "hoja"); ctx.restore();
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.8, 3, 8.4, 110); ctx.rect(100.8, 3, 8.4, 110); });
  P.texto(ctx, "pared", 5, 58, 2.2, { peso: 700, giro: -Math.PI / 2 }); P.texto(ctx, "pared", 105, 58, 2.2, { peso: 700, giro: -Math.PI / 2 });
  P.texto(ctx, s < 0 ? "S1 · siluetas izquierda" : "S2 · siluetas derecha", 55, 114, 2.4, { peso: 800, color: "#ffffff" });
  P.monte(ctx, () => { P.segmento(ctx, [10, 0], [10, 116]); P.segmento(ctx, [100, 0], [100, 116]); });
  P.corte(ctx, () => P.trazar(ctx, pts));
  ctx.restore();
}

export function pintarPiezaE(ctx, geo, s, e, imgs, modo) {
  ctx.save();
  pintarFondo(ctx, geo, s, e, imgs, "hoja");
  P.texto(ctx, s < 0 ? "E1 · fondo izquierdo" : "E2 · fondo derecho", 45, 114, 2.4, { peso: 800, color: "rgba(42,29,20,0.6)" });
  ctx.restore();
}

/** Cara de caja (k = 0 arriba, 1 abajo; j = 0 cara izquierda, 1 derecha): rótulo. */
export const zonaRotulo = (k, j) => ({ x: j ? 64 : 14, y: k ? 17 : 2, w: 46, h: 11 });
export function pintarCaja(ctx, k, e, modo) {
  const color = P.colorDe(e, modo, e.colorCajas, "#2f5d62"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, PIEZA_C.w, PIEZA_C.h);
  if (!(imp && e.sinColor)) { ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(12, k ? 0 : 27, 100, 3); }
  for (const j of [0, 1]) {
    const r = zonaRotulo(k, j), t = String((e.rotulos || [])[2 * k + j] || "").trim();
    if (t) P.textoEnCaja(ctx, t, r, { max: 6, min: 2, fuente: P.F_TITULO, peso: 700, lineas: 2, color: tinta });
    else if (modo === "editor") P.textoEnCaja(ctx, "Rótulo de época", r, { max: 3.6, min: 2, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
    if (modo === "editor") P.guia(ctx, () => ctx.rect(r.x, r.y, r.w, r.h));
  }
  if (imp) {
    const yo = k ? 0.7 : 14.7;
    P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.7, 0.7, 10.6, 28.6); ctx.rect(112.7, 0.7, 10.6, 28.6); ctx.rect(25.4, yo, 11.2, 14.4); ctx.rect(87.4, yo, 11.2, 14.4); });
    P.texto(ctx, "base", 6, 15, 2.2, { peso: 700, giro: -Math.PI / 2 }); P.texto(ctx, "base", 118, 15, 2.2, { peso: 700, giro: -Math.PI / 2 });
    P.texto(ctx, "oreja", 31, yo + 7.2, 2, { peso: 700 }); P.texto(ctx, "oreja", 93, yo + 7.2, 2, { peso: 700 });
    P.texto(ctx, (k ? "C2 · caja de abajo" : "C1 · caja de arriba"), 62, k ? 2.4 : 27.6, 1.9, { peso: 800, color: tinta });
    P.gris(ctx, () => { const y = k ? 1.6 : 28.4; ctx.moveTo(63.2, y); ctx.arc(62, y, 1.2, 0, 2 * Math.PI); });
    P.monte(ctx, () => { for (const x of [12, 62, 112]) P.segmento(ctx, [x, 0], [x, 30]); });
    P.corte(ctx, () => ctx.rect(0, 0, PIEZA_C.w, PIEZA_C.h));
  }
  ctx.restore();
}

/** Base B1 (s = −1: título y texto 1) o B2 (s = +1: subtítulo y texto 2). */
export function pintarBase(ctx, geo, s, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, MITAD.w, MITAD.h);
  const t = rectBase(s, [28, 118], [42, 158]);
  if (imp) {
    P.relleno(ctx, P.AMARILLO, () => ctx.rect(t.x, t.y, t.w, t.h));
    P.texto(ctx, "Pegar aquí el teatro " + (s < 0 ? "izquierdo (E1 y D1)" : "derecho (E2 y D2)"), t.x + t.w / 2, 98, 3.4, { peso: 700 });
    P.texto(ctx, "borde interior a 28 mm del lomo", t.x + t.w / 2, 104, 2.6, { peso: 600 });
    for (const [v, n] of [[[10.5, 39.5], "C1"], [[160.5, 189.5], "C2"]]) {
      const r = rectBase(s, [38, 50], v);
      P.relleno(ctx, P.AMARILLO, () => ctx.rect(r.x, r.y, r.w, r.h));
      P.texto(ctx, n, r.x + r.w / 2, r.y + r.h / 2, 2.2, { peso: 700 });
      const xm = s < 0 ? 100 : 49;
      P.gris(ctx, () => { P.segmento(ctx, [xm, v[0] - 3.5], [xm, v[0] - 0.5]); });
    }
    P.texto(ctx, "← borde del lomo →", s < 0 ? 145 : 6, 100, 2.8, { peso: 600, giro: -Math.PI / 2 });
    P.texto(ctx, s < 0 ? "B1 · izquierda" : "B2 · derecha", s < 0 ? 48 : 101, 197, 2.6, { peso: 700 });
  } else if (modo === "editor") {
    ctx.save(); ctx.strokeStyle = P.fantasmaDe(tinta); ctx.lineWidth = 0.35; ctx.setLineDash([1.5, 1]); ctx.strokeRect(t.x, t.y, t.w, t.h); ctx.restore();
    P.texto(ctx, "Teatro " + (s < 0 ? "izquierdo" : "derecho"), t.x + t.w / 2, 100, 4, { peso: 700, color: P.fantasmaDe(tinta) });
  }
  const textos = s < 0 ? [e.titulo, e.texto1] : [e.subtitulo, e.texto2];
  for (const j of [0, 1]) {
    const z = zonaTexto(s, j), r = { x: z.x + 2, y: z.y + 1, w: z.w - 4, h: z.h - 2 }, tt = String(textos[j] || "").trim();
    const col = s < 0 && j === 0 && P.esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
    const o = j === 0 && s < 0 ? { max: 7.5, min: 3, fuente: P.F_TITULO, peso: 700, lineas: 2, color: col } : j === 0 ? { max: 5.5, min: 2.4, peso: 800, lineas: 2, color: tinta } : { max: 3.8, min: 1.8, peso: 600, lineas: 5, color: tinta, inter: 1.15 };
    if (tt) P.textoEnCaja(ctx, tt, r, o);
    else if (modo === "editor") P.textoEnCaja(ctx, j === 0 ? (s < 0 ? "TÍTULO" : "SUBTÍTULO") : "TEXTO", r, { max: 4.4, min: 3, peso: 800, lineas: 1, color: P.VERDE });
    if (modo === "editor") P.guia(ctx, () => P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2));
  }
  if (imp) P.corte(ctx, () => ctx.rect(0, 0, MITAD.w, MITAD.h));
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

export function lienzos3D(geo, e, imgs, k = 5) {
  const fg = zonasFigura(geo, 1).caja;
  return {
    bases: [-1, 1].map(s => lienzo(MITAD.w, MITAD.h, k * 0.8, (ctx) => pintarBase(ctx, geo, s, e, imgs, "3d"))),
    fondos: [-1, 1].map(s => lienzo(AN, AL, k + 1, (ctx) => pintarFondo(ctx, geo, s, e, imgs, "3d"))),
    siluetas: [-1, 1].map(s => lienzo(AN, AL, k, (ctx) => pintarSiluetas(ctx, geo, s, e, "3d"))),
    frentes: [-1, 1].map(s => lienzo(AN, AL, k + 1, (ctx) => pintarFrente(ctx, geo, s, e, "3d"))),
    cajas: [0, 1].map(c => lienzo(PIEZA_C.w, PIEZA_C.h, k + 1, (ctx) => pintarCaja(ctx, c, e, "3d"))),
    figura: [1, 2].map(c => lienzo(fg.w, fg.h, k + 3, (ctx) => pintarFigura(ctx, geo, e, imgs, c, "3d")))
  };
}

/* ---------- hojas ---------- */

export function pasosDe(geo) {
  const n = geo.n;
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina (180 a 220 g), pegante en barra, tijeras, un cúter con una base para cortar, regla y unos 15 cm de hilo delgado.",
    "Recorta todo por las líneas rojas. Las ventanas de D1 y D2 y las aberturas de S1 y S2 se cortan con cúter. Marca con la regla las líneas de doblez antes de doblar.",
    "Base: pon B1 y B2 con la cara impresa hacia arriba, separadas 2 mm por el borde del lomo. Por detrás, pega el lomo B3 doblado por la mitad sobre las dos.",
    "Pega el fondo E1 en la zona amarilla de B1 y E2 en la de B2.",
    "Siluetas: dobla las pestañas de S1 hacia atrás y pégalas por dentro de las paredes de D1, a la mitad del fondo (12,5 mm). Igual con S2 y D2.",
    "Teatros: dobla D1 por las líneas azules (paredes de 25 mm) y pega sus pestañas sobre los bordes del fondo, en la zona amarilla de B1. El borde del lomo del teatro queda a 28 mm del lomo. Igual con D2 en B2.",
    "Cajas: dobla C1 y C2 por las líneas azules con la cara impresa hacia afuera. Pega las pestañas de los extremos en las zonas «C1» y «C2» de las bases; el doblez del centro queda adelante.",
    "Dobla las orejas de los teatros y pega sus pestañas en las zonas amarillas «oreja» de las cajas.",
    "Figura: pon el hilo sobre la línea gris de la cara 1 y pega encima la cara 2 (va en espejo para que coincidan). Ata el hilo en el agujero del doblez del centro de C1 (abajo) y de C2 (arriba), tenso.",
    "Para usarla: abre la tarjeta a 90° y mira por cada ventana: el fondo, la silueta y el frente se ven a distintas profundidades. Lee el teatro izquierdo de arriba hacia abajo y luego el derecho (" + n + " hechos en cada uno)."
  ];
}

function piezasDe(geo) {
  const fg = zonasFigura(geo, 1).caja;
  const L = [
    { id: "B1", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B1 · base izquierda" },
    { id: "B2", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B2 · base derecha" },
    { id: "B3", w: 40, h: 200, rotable: true, nombre: "B3 · lomo" },
    { id: "D1", w: PIEZA_D.w, h: PIEZA_D.h, rotable: true, nombre: "D1 · frente izquierdo" },
    { id: "D2", w: PIEZA_D.w, h: PIEZA_D.h, rotable: true, nombre: "D2 · frente derecho" },
    { id: "S1", w: PIEZA_S.w, h: PIEZA_S.h, rotable: true, nombre: "S1 · siluetas izquierda" },
    { id: "S2", w: PIEZA_S.w, h: PIEZA_S.h, rotable: true, nombre: "S2 · siluetas derecha" },
    { id: "E1", w: AN, h: AL, rotable: true, nombre: "E1 · fondo izquierdo" },
    { id: "E2", w: AN, h: AL, rotable: true, nombre: "E2 · fondo derecho" },
    { id: "C1", w: PIEZA_C.w, h: PIEZA_C.h, rotable: true, nombre: "C1 · caja de arriba" },
    { id: "C2", w: PIEZA_C.w, h: PIEZA_C.h, rotable: true, nombre: "C2 · caja de abajo" },
    { id: "F1", w: fg.w, h: fg.h, rotable: false, nombre: "Figura · cara 1" },
    { id: "F2", w: fg.w, h: fg.h, rotable: false, nombre: "Figura · cara 2 (espejo)" }
  ];
  L.sort((p, q) => q.w * q.h - p.w * p.h);
  return L;
}
const PLANES = new Map();
export function planHojas(geo) {
  const k = geo.cajaFigura.w.toFixed(1) + "x" + geo.cajaFigura.h.toFixed(1);
  if (!PLANES.has(k)) { if (PLANES.size > 40) PLANES.clear(); PLANES.set(k, P.acomodar(piezasDe(geo))); }
  return PLANES.get(k);
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + planHojas(geo).length;

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const plan = planHojas(geo), total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Teatro del tiempo · " + geo.N + " hechos · tarjeta cerrada de 15 × 20 cm · al abrirla a 90°, dos teatros de 25 mm de fondo con tres planos", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  for (const pg of plan) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "monte", "valle", "pegante"]);
    for (const q of pg) {
      P.ponerPieza(ctx, q, 0, (cx) => {
        const id = q.id;
        if (id === "B1") pintarBase(cx, geo, -1, e, imgs, "hoja");
        else if (id === "B2") pintarBase(cx, geo, 1, e, imgs, "hoja");
        else if (id === "B3") pintarLomo(cx, e, "hoja");
        else if (id === "D1") pintarPiezaD(cx, geo, -1, e, imgs, "hoja");
        else if (id === "D2") pintarPiezaD(cx, geo, 1, e, imgs, "hoja");
        else if (id === "S1") pintarPiezaS(cx, geo, -1, e, "hoja");
        else if (id === "S2") pintarPiezaS(cx, geo, 1, e, "hoja");
        else if (id === "E1") pintarPiezaE(cx, geo, -1, e, imgs, "hoja");
        else if (id === "E2") pintarPiezaE(cx, geo, 1, e, imgs, "hoja");
        else if (id === "C1") pintarCaja(cx, 0, e, "hoja");
        else if (id === "C2") pintarCaja(cx, 1, e, "hoja");
        else if (id === "F1") pintarFigura(cx, geo, e, imgs, 1, "hoja");
        else if (id === "F2") pintarFigura(cx, geo, e, imgs, 2, "hoja");
      });
    }
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: [...new Set(pg.map(q => q.nombre.split(" · ")[0]))].join(", ") });
  }
  return out;
}
