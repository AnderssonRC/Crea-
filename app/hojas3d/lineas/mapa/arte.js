// arte.js — «Mapa del tiempo»: dibujo de las piezas (editor, 3D e impresión)
// y hojas del PDF (carta al 100 %). Medidas de referencia/modelo.json y svg/.
//
// El mapa se pinta en el lienzo de la carpeta abierta (u = X, v = −Y, mm):
// un rombo de 240,4 mm con el lomo en v = 0. Para imprimir la hoja H se gira
// 45° (svg/H: x = 85 + (u − v)/√2, y = 85 + (u + v)/√2).

import { ZONAS_MAXIMAS } from "./datos.js?v=20261218";
import { DIAG, L, TAPA, LOMO, HECHOS, V, aCarpeta, aLienzo, panelLienzo, HOJA_LIENZO } from "./geometria.js?v=20261218";
import { cajaDe, bandaEn } from "../comun/formas.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

const R2 = Math.SQRT2;
const enLienzo = (k) => aLienzo(aCarpeta(V[k]));
const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const fondoNota = (c) => P.mezclar(c, "#ffffff", 0.55);
const vacio = (s) => !String(s || "").trim();
const TAM_NOTA = 0.62;   // las notas miden unos 57 × 33 mm: letra más chica que en otros diseños

/* ---------- notas de los hechos ---------- */

/** Zonas de la nota del hecho j en el lienzo: fecha, título, texto e imagen (círculo o polígono). */
export function zonasHecho(geo, j, d = {}) {
  const n = geo.hechos[j].nota;
  if (n.tipo === "tarjeta") {
    const r = n.rect, s = r.h / 20, m = 1.4 * s;
    const fecha = { x: r.x + m, y: r.y + m, w: r.w - 2 * m, h: 5.2 * s };
    const titulo = { x: r.x + m, y: fecha.y + fecha.h + 0.2 * s, w: r.w - 2 * m, h: 5.6 * s };
    const texto = { x: r.x + m, y: titulo.y + titulo.h + 0.2 * s, w: r.w - 2 * m, h: r.y + r.h - m - (titulo.y + titulo.h + 0.2 * s) };
    return { fecha, titulo, texto, circulo: n.circ, poly: n.pts };
  }
  const b = P.bandasHecho(n.pts, { tam: TAM_NOTA });
  return { fecha: b.fecha, titulo: b.titulo, texto: null, circulo: null, poly: n.pts };
}

function pintarNotaHecho(ctx, geo, j, e, imgs, modo) {
  const n = geo.hechos[j].nota, d = e.fichas[j] || {};
  const color = P.colorDe(e, modo, colorHecho(e, j)), fondo = P.colorDe(e, modo, fondoNota(colorHecho(e, j)));
  const tinta = P.tintaDe(e, modo, fondo), fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null;
  const centro = d.centro || "imagen", img = P.imagenDe(imgs, d.img);
  ctx.save();
  if (n.tipo === "tarjeta") {
    const z = zonasHecho(geo, j, d), r = n.rect, c = n.circ, s = r.h / 20;
    ctx.fillStyle = fondo; ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 1.6 * s); ctx.fill();
    if (!(modo === "hoja" && e.sinColor)) { ctx.save(); ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 1.6 * s); ctx.clip(); ctx.fillStyle = color; ctx.fillRect(r.x, j < 2 ? r.y : r.y + r.h - 1.2 * s, r.w, 1.2 * s); ctx.restore(); }
    if (!vacio(d.fecha)) P.textoEnCaja(ctx, d.fecha, z.fecha, { max: 4.6 * s, min: 1.8, fuente: P.F_TITULO, peso: 700, lineas: 1, color: tinta, alinear: "left" });
    else if (fantasma) P.textoEnCaja(ctx, "Fecha", z.fecha, { max: 3.6 * s, min: 1.6, fuente: P.F_TITULO, peso: 600, lineas: 1, color: fantasma, alinear: "left" });
    if (!vacio(d.titulo)) P.textoEnCaja(ctx, d.titulo, z.titulo, { max: 3.6 * s, min: 1.5, peso: 800, lineas: 2, color: tinta, alinear: "left", inter: 1.08 });
    else if (fantasma) P.textoEnCaja(ctx, "Título del hecho", z.titulo, { max: 3 * s, min: 1.5, peso: 700, lineas: 1, color: fantasma, alinear: "left" });
    if (!vacio(d.texto)) P.textoEnCaja(ctx, d.texto, z.texto, { max: 2.4 * s, min: 1.2, peso: 600, lineas: 4, color: tinta, inter: 1.15, alinear: "left" });
    else if (fantasma) P.textoEnCaja(ctx, "Texto breve", z.texto, { max: 2.2 * s, min: 1.2, peso: 600, lineas: 1, color: fantasma, alinear: "left" });
    // Imagen circular: foto, espacio para dibujar o medallón con el número.
    ctx.save(); ctx.beginPath(); ctx.arc(c.cx, c.cy, c.r, 0, 2 * Math.PI); ctx.clip();
    if (centro === "imagen" && img) P.imagenCubre(ctx, img, [[c.cx - c.r, c.cy - c.r], [c.cx + c.r, c.cy - c.r], [c.cx + c.r, c.cy + c.r], [c.cx - c.r, c.cy + c.r]]);
    else if (centro === "dibujo" || (modo === "editor" && centro === "imagen")) {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(c.cx - c.r, c.cy - c.r, 2 * c.r, 2 * c.r);
      P.textoEnCaja(ctx, centro === "dibujo" ? "Dibuja" : "Foto", { x: c.cx - c.r, y: c.cy - 2, w: 2 * c.r, h: 4 }, { max: 2.6 * s, min: 1.4, peso: 700, lineas: 1, color: "rgba(42,29,20,0.45)" });
    } else {
      ctx.fillStyle = color; ctx.fillRect(c.cx - c.r, c.cy - c.r, 2 * c.r, 2 * c.r);
      P.textoEnCaja(ctx, String(j + 1), { x: c.cx - c.r, y: c.cy - c.r, w: 2 * c.r, h: 2 * c.r }, { max: 9 * s, min: 2, fuente: P.F_TITULO, peso: 700, lineas: 1, color: P.tintaDe(e, modo, color) });
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = modo === "hoja" && e.sinColor ? P.OSCURA : color; ctx.lineWidth = 0.6 * s; ctx.setLineDash(centro === "dibujo" || (modo === "editor" && centro === "imagen" && !img) ? [1.2, 0.8] : []);
    ctx.beginPath(); ctx.arc(c.cx, c.cy, c.r - 0.3 * s, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
    if (modo === "editor") P.guia(ctx, () => { for (const q of [z.fecha, z.titulo, z.texto]) ctx.rect(q.x, q.y, q.w, q.h); });
    if (modo === "hoja" && e.sinColor) { ctx.save(); ctx.strokeStyle = P.OSCURA; ctx.lineWidth = 0.25; ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 1.6 * s); ctx.stroke(); ctx.restore(); }
  } else {
    ctx.fillStyle = fondo; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.fill();
    P.pintarHecho(ctx, n.pts, d, imgs, { tinta, color: fondo, modo, tam: TAM_NOTA });
    ctx.save(); ctx.beginPath(); P.trazar(ctx, n.pts); ctx.clip();
    ctx.strokeStyle = modo === "hoja" && e.sinColor ? P.OSCURA : color; ctx.lineWidth = modo === "hoja" && e.sinColor ? 0.5 : 1.6;
    ctx.beginPath(); P.trazar(ctx, n.pts); ctx.stroke(); ctx.restore();
    if (modo === "editor") { const z = zonasHecho(geo, j, d); P.guia(ctx, () => { for (const q of [z.fecha, z.titulo]) if (q) ctx.rect(q.x, q.y, q.w, q.h); }); }
  }
  ctx.restore();
}

/* ---------- tema y síntesis ---------- */

/** Tema: con foto, la foto llena la nota y el título va en una banda abajo; sin foto, el título va al centro. */
export function zonasTema(geo, e) {
  const n = geo.tema, c = cajaDe(n.pts), cx = (c.x0 + c.x1) / 2;
  if (e.temaImg) return { titulo: P.bandasHecho(n.pts, { fecha: false, tam: 1.25 }).titulo, foto: n.pts, conFoto: true };
  const h = c.h * 0.62, b = bandaEn(n.pts, c.y0 + (c.h - h) / 2, c.y0 + (c.h + h) / 2, cx);
  return { titulo: b ? { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h } : { x: cx - c.w * 0.3, y: c.y0 + c.h * 0.3, w: c.w * 0.6, h: c.h * 0.4 }, foto: n.pts, conFoto: false };
}
function pintarTema(ctx, geo, e, imgs, modo) {
  const n = geo.tema, color = P.colorDe(e, modo, e.colorTema, "#e8b04a"), tinta = P.tintaDe(e, modo, color);
  const z = zonasTema(geo, e), img = P.imagenDe(imgs, e.temaImg), tt = String(e.titulo || "").trim();
  const col = P.esHex(e.colorTitulo) && !(modo === "hoja" && e.sinColor) ? e.colorTitulo : tinta;
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.fill();
  ctx.save(); ctx.beginPath(); P.trazar(ctx, n.pts); ctx.clip();
  if (img) {
    P.imagenCubre(ctx, img, n.pts);
    if (tt && z.titulo) { ctx.globalAlpha = 0.86; ctx.fillStyle = color; ctx.fillRect(z.titulo.x - 3, z.titulo.y - 0.6, z.titulo.w + 6, z.titulo.h + 1.2); ctx.globalAlpha = 1; }
  }
  if (!(modo === "hoja" && e.sinColor)) { ctx.strokeStyle = P.luz(color) > 0.33 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.stroke(); }
  ctx.restore();
  if (z.titulo) {
    if (tt) P.textoEnCaja(ctx, tt, z.titulo, { max: img ? 5.5 : 9, min: 2.2, fuente: P.F_TITULO, peso: 700, lineas: img ? 2 : 4, color: col, inter: 1.08 });
    else if (modo === "editor") P.textoEnCaja(ctx, "TEMA", z.titulo, { max: 6, min: 2.5, peso: 800, lineas: 1, color: P.fantasmaDe(tinta) });
    if (modo === "editor") P.guia(ctx, () => ctx.rect(z.titulo.x, z.titulo.y, z.titulo.w, z.titulo.h));
  }
  if (modo === "editor" && !img) {
    const c = cajaDe(n.pts);
    P.textoEnCaja(ctx, "Toca la nota para poner una foto", { x: c.x0, y: c.y1 - 7, w: c.w, h: 4 }, { max: 2.4, min: 1.5, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "hoja" && e.sinColor) { ctx.strokeStyle = P.OSCURA; ctx.lineWidth = 0.3; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.stroke(); }
  ctx.restore();
}

/** Síntesis: etiqueta arriba («Síntesis», «Conclusión»…) y el texto en el medio. */
export function zonasSintesis(geo) {
  const n = geo.sintesis, c = cajaDe(n.pts), cx = (c.x0 + c.x1) / 2;
  const b = P.bandasHecho(n.pts, { fecha: true, tam: 0.8 }), et = b.fecha;
  const y0 = et ? et.y + et.h + 0.8 : c.y0 + c.h * 0.15, y1 = c.y1 - c.h * 0.07;
  const t = bandaEn(n.pts, y0, y1, cx);
  return { etiqueta: et, texto: t ? { x: t.x + 1.5, y: t.y, w: t.w - 3, h: t.h } : { x: cx - c.w * 0.3, y: y0, w: c.w * 0.6, h: y1 - y0 } };
}
function pintarSintesis(ctx, geo, e, modo) {
  const n = geo.sintesis, color = P.colorDe(e, modo, e.colorSintesis, "#7aa95c"), tinta = P.tintaDe(e, modo, color);
  const z = zonasSintesis(geo), fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null;
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.fill();
  if (!(modo === "hoja" && e.sinColor)) { ctx.save(); ctx.clip(); ctx.strokeStyle = P.luz(color) > 0.33 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.stroke(); ctx.restore(); }
  if (z.etiqueta) {
    if (!vacio(e.etiquetaSintesis)) P.textoEnCaja(ctx, e.etiquetaSintesis, z.etiqueta, { max: 4.2, min: 1.8, peso: 800, lineas: 1, color: tinta });
    else if (fantasma) P.textoEnCaja(ctx, "Síntesis", z.etiqueta, { max: 3.6, min: 1.8, peso: 700, lineas: 1, color: fantasma });
  }
  if (!vacio(e.sintesis)) P.textoEnCaja(ctx, e.sintesis, z.texto, { max: 4.4, min: 1.6, peso: 600, lineas: 12, color: tinta, inter: 1.2 });
  else if (fantasma) P.textoEnCaja(ctx, "Escribe la síntesis o la conclusión", z.texto, { max: 3.2, min: 1.6, peso: 600, lineas: 3, color: fantasma });
  if (modo === "editor") P.guia(ctx, () => { for (const r of [z.etiqueta, z.texto]) if (r) ctx.rect(r.x, r.y, r.w, r.h); });
  if (modo === "hoja" && e.sinColor) { ctx.strokeStyle = P.OSCURA; ctx.lineWidth = 0.3; ctx.beginPath(); P.trazar(ctx, n.pts); ctx.stroke(); }
  ctx.restore();
}

/* ---------- el mapa completo ---------- */

/** Dobleces en el lienzo: medianas (valle), diagonal del lomo (monte) y la otra diagonal (guía). */
export const DOBLECES_LIENZO = {
  valle: ["Mx+", "My+", "Mx-", "My-"].map(k => [[0, 0], enLienzo(k)]),
  monte: [[enLienzo("C1"), enLienzo("C3")]],
  guia: [[enLienzo("C0"), enLienzo("C2")]]
};

export function pintarMapa(ctx, geo, e, imgs, modo) {
  const fondo = P.colorDe(e, modo, e.colorHoja, "#fbf6ec"), tinta = P.tintaDe(e, modo, fondo);
  ctx.save();
  ctx.fillStyle = fondo; ctx.beginPath(); P.trazar(ctx, HOJA_LIENZO); ctx.fill();
  const segs = (lista) => () => lista.forEach(([a, b]) => P.segmento(ctx, a, b));
  if (modo === "hoja") {
    P.valle(ctx, segs(DOBLECES_LIENZO.valle)); P.monte(ctx, segs(DOBLECES_LIENZO.monte)); P.gris(ctx, segs(DOBLECES_LIENZO.guia));
    P.texto(ctx, "lomo", -104, -2.2, 2.4, { peso: 700, color: P.AZUL }); P.texto(ctx, "lomo", 104, -2.2, 2.4, { peso: 700, color: P.AZUL });
  } else {
    ctx.save(); ctx.strokeStyle = tinta === P.OSCURA ? "rgba(42,29,20,0.16)" : "rgba(255,250,243,0.22)"; ctx.lineWidth = 0.35; ctx.setLineDash([1.6, 1.2]);
    ctx.beginPath(); segs([...DOBLECES_LIENZO.valle, ...DOBLECES_LIENZO.monte])(); ctx.stroke(); ctx.restore();
  }
  if (modo === "editor") {
    // Zonas máximas: las notas nunca pasan de aquí (el panel reducido 4 mm).
    ctx.save(); ctx.strokeStyle = P.fantasmaDe(tinta); ctx.lineWidth = 0.3; ctx.setLineDash([0.8, 1.2]);
    for (const k of ["tema", "sintesis", ...HECHOS.map(h => h.zona)]) { ctx.beginPath(); P.trazar(ctx, ZONAS_MAXIMAS[k].map(aLienzo)); ctx.stroke(); }
    ctx.restore();
  }
  pintarTema(ctx, geo, e, imgs, modo);
  for (let j = 0; j < geo.hechos.length; j++) pintarNotaHecho(ctx, geo, j, e, imgs, modo);
  pintarSintesis(ctx, geo, e, modo);
  ctx.restore();
}

/** Pinta solo un panel (o varios) del mapa, con su borde. */
export function pintarPaneles(ctx, geo, e, imgs, modo, ids) {
  ctx.save();
  ctx.beginPath(); for (const id of ids) P.trazar(ctx, panelLienzo(id)); ctx.clip();
  pintarMapa(ctx, geo, e, imgs, modo);
  ctx.restore();
  ctx.save(); ctx.strokeStyle = "rgba(42,29,20,0.35)"; ctx.lineWidth = 0.4;
  ctx.beginPath(); for (const id of ids) P.trazar(ctx, panelLienzo(id)); ctx.stroke(); ctx.restore();
}

/** Hoja H para imprimir (170 × 170, como svg/H): el mapa girado 45°. */
export function pintarH(ctx, geo, e, imgs) {
  ctx.save();
  ctx.transform(1 / R2, 1 / R2, -1 / R2, 1 / R2, L / 2, L / 2);
  pintarMapa(ctx, geo, e, imgs, "hoja");
  ctx.restore();
  P.corte(ctx, () => ctx.rect(0, 0, L, L));
}

/* ---------- tapas y lomo (svg/T1, T2 y L) ---------- */

const PEGANTE_T = [[4.243, 125], [60.104, 180.861], [115.966, 125], [60.104, 69.139]];
const GUIA_T = [[0, 125], [60.104, 64.896], [120.208, 125], [60.104, 185.104]];

/** Tapa T1 (arriba) o T2 (abajo), por dentro: 128 × 250; x = distancia al lomo, y a lo largo del lomo. */
export function pintarTapa(ctx, cual, e, modo) {
  const W = TAPA.ancho, Hh = TAPA.largo, color = P.colorDe(e, modo, e.colorTapas, "#2f5d62"), tinta = P.tintaDe(e, modo, color);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, Hh);
  P.relleno(ctx, P.AMARILLO, () => P.trazar(ctx, PEGANTE_T));
  P.gris(ctx, () => P.trazar(ctx, GUIA_T));
  const t = cual === 1 ? "T1 · TAPA DE ARRIBA" : "T2 · TAPA DE ABAJO";
  P.texto(ctx, t, W / 2 + 4, 22, 4.4, { peso: 800, color: tinta });
  P.texto(ctx, "por dentro (lo impreso va hacia el mapa)", W / 2 + 4, 29, 2.6, { peso: 600, color: tinta });
  P.texto(ctx, cual === 1 ? "pegante: dorso del cuarto del TEMA" : "pegante: dorso del cuarto de la SÍNTESIS", 60.1, 125, 2.9, { peso: 800 });
  P.texto(ctx, "el vértice O de la hoja va aquí, en el lomo", 60.1, 131, 2.2, { peso: 600 });
  P.texto(ctx, "← borde del lomo", 3.2, 230, 2.6, { peso: 700, color: tinta, giro: -Math.PI / 2, alinear: "left" });
  P.texto(ctx, "← borde del lomo", 3.2, 60, 2.6, { peso: 700, color: tinta, giro: -Math.PI / 2, alinear: "left" });
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, W, Hh));
  ctx.restore();
}
/** Lomo L: 30 × 250, va por fuera, 15 mm sobre cada tapa. */
export function pintarLomo(ctx, e, modo) {
  ctx.save();
  if (!(modo === "hoja" && e.sinColor)) { ctx.fillStyle = P.colorDe(e, modo, e.colorTapas, "#2f5d62"); ctx.fillRect(0, 0, LOMO.w, LOMO.h); }
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.8, 0.8, 13.2, 248.4); ctx.rect(16, 0.8, 13.2, 248.4); });
  P.gris(ctx, () => P.segmento(ctx, [15, 0], [15, LOMO.h]));
  P.texto(ctx, "L · LOMO · por fuera: 15 mm sobre cada tapa", 7.6, 125, 2.8, { peso: 800, giro: -Math.PI / 2 });
  P.texto(ctx, "deja 2 mm entre las tapas, sobre la línea gris", 22.4, 125, 2.5, { peso: 600, giro: -Math.PI / 2 });
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, LOMO.w, LOMO.h));
  ctx.restore();
}
/** Tapas y lomo lado a lado (pieza «tapas» del editor). */
export const TAPAS_JUNTAS = { w: TAPA.ancho * 2 + LOMO.w + 16, h: TAPA.largo };
export function pintarTapas(ctx, e, modo) {
  pintarTapa(ctx, 1, e, modo);
  ctx.save(); ctx.translate(TAPA.ancho + 8, 0); pintarLomo(ctx, e, modo); ctx.restore();
  ctx.save(); ctx.translate(TAPA.ancho + LOMO.w + 16, 0); pintarTapa(ctx, 2, e, modo); ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

export function lienzo(w, h, k, pintar) {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k));
  const ctx = c.getContext("2d");
  ctx.scale(c.width / w, c.height / h);
  pintar(ctx);
  return c;
}
export function lienzos3D(geo, e, imgs, k = 6) {
  return { mapa: lienzo(2 * DIAG, 2 * DIAG, k, (ctx) => { ctx.translate(DIAG, DIAG); pintarMapa(ctx, geo, e, imgs, "3d"); }) };
}

/* ---------- hojas ---------- */

export function pasosDe(geo) {
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas papel de 75 a 105 g para el mapa (se pliega mejor que la cartulina), " + (geo.tapas ? "cartulina para las tapas" : "una carpeta de cartulina (cada tapa de al menos 25 × 13 cm)") + ", pegante en barra, tijeras y regla.",
    "Recorta el cuadrado H (17 × 17 cm) por la línea roja. Marca con la regla todos los dobleces antes de doblar.",
    "Con lo impreso hacia arriba, dobla las cuatro líneas moradas en valle (se hunden) y la diagonal azul en monte (sube). La diagonal gris no se dobla: es solo una guía.",
    "Pliégala: lleva el cuarto del tema sobre el de la síntesis, cara contra cara. Los cuartos de los hechos se doblan hacia adentro por la diagonal azul y quedan entre los dos. Queda un cuadrado de 8,5 cm.",
    geo.tapas
      ? "Recorta las tapas T1 y T2 y el lomo L. Pon las tapas con lo impreso hacia abajo, con los bordes del lomo enfrentados y 2 mm entre ellas, y pega encima el lomo L: 15 mm sobre cada tapa. Dobla por la mitad del lomo."
      : "Usa una carpeta de cartulina: el mapa abierto mide 24 × 24 cm, así que cada tapa debe medir al menos 25 cm a lo largo del lomo y 13 cm de ancho.",
    "Con la hoja plegada, pon pegante solo en el dorso del cuarto de la síntesis y pégalo en la tapa de abajo" + (geo.tapas ? " (T2), dentro del rombo amarillo," : ",") + " con el vértice del centro en el lomo y la diagonal azul a lo largo del lomo.",
    "Pon pegante en el dorso del cuarto del tema (queda hacia arriba) y cierra la carpeta: la tapa de arriba" + (geo.tapas ? " (T1) se pega sobre él, dentro de su rombo." : " se pega sobre él.") + " Nunca pongas pegante en los cuartos de los hechos.",
    "Abre la carpeta despacio: el mapa se despliega solo y queda plano, como un rombo. Se lee así: el tema arriba, los hechos 1 y 2, los hechos 3 y 4 y la síntesis abajo."
  ];
}

const PLAN_H = P.acomodar([{ id: "H", w: L, h: L, rotable: false, nombre: "H · hoja del mapa (17 × 17 cm)" }]);
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + PLAN_H.length + (geo.tapas ? 2 : 0);

/** Hoja de piezas de 250 mm de alto: el encabezado sube 4 mm y los nombres van dentro de las piezas. */
function hojaLarga(k, titulo, n, total, piezas) {
  const [c, ctx] = P.nuevaHoja(k);
  ctx.save(); ctx.translate(0, -4); P.encabezado(ctx, titulo, n, total, ["corte", "pegante", "guia"]); ctx.restore();
  const ancho = piezas.reduce((s, p) => s + p.w, 0) + 12 * (piezas.length - 1);
  let x = (P.CARTA.w - ancho) / 2;
  for (const p of piezas) { ctx.save(); ctx.translate(x, 19.5); p.pintar(ctx); ctx.restore(); x += p.w + 12; }
  P.cerrarHoja(c, ctx, k);
  return c;
}

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Mapa del tiempo · tema, 4 hechos y síntesis · hoja de 17 × 17 cm plegada dentro de una carpeta de 25 × 13 cm · al abrirla, el mapa queda plano", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  for (const pg of PLAN_H) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "valle", "monte", "guia"]);
    for (const q of pg) P.ponerPieza(ctx, q, 0, (cx) => pintarH(cx, geo, e, imgs));
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: "H · hoja del mapa" });
  }
  if (geo.tapas) {
    out.push({ c: hojaLarga(k, titulo, ++n, total, [{ w: TAPA.ancho, pintar: (cx) => pintarTapa(cx, 1, e, "hoja") }, { w: LOMO.w, pintar: (cx) => pintarLomo(cx, e, "hoja") }]), leyenda: "T1 · tapa de arriba, L · lomo" });
    out.push({ c: hojaLarga(k, titulo, ++n, total, [{ w: TAPA.ancho, pintar: (cx) => pintarTapa(cx, 2, e, "hoja") }]), leyenda: "T2 · tapa de abajo" });
  }
  return out;
}
