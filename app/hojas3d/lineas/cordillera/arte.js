// arte.js — «Cordillera del tiempo»: dibujo de las piezas (editor, 3D e
// impresión) y hojas del PDF (carta al 100 %).
//
// Mitades B1 (delantera) y B2 (trasera) de 200 × 149, lomo B3 de 200 × 40,
// tiendas T, M y D, tarjetas de 52 × 56 y una portada para pegar por fuera de
// B2. Capas: corte (rojo), monte (azul), valle (morado), pegante (amarillo)
// y sitio de tarjeta (verde claro).

import { UNIDADES, SITIOS, MITAD, TARJ, formaDe } from "./geometria.js?v=20261218";
import { cajaDe } from "../comun/formas.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

export const LOMO = { w: 200, h: 40 };
export const PORTADA = { w: 196, h: 127 };
export const ZONA_TITULO = { x: 12, y: 89, w: 176, h: 52 };    // en B1
export const ZONA_TEXTO = { x: 12, y: 8, w: 176, h: 52 };      // en B2
const PEGA_B1 = [[55, 39.5, 90, 9, "Solapa de adelante de M"], [55, 64.5, 90, 14, "Solapa de adelante de D"]];
const PEGA_B2 = [[55, 100.5, 90, 9, "Solapa de atrás de M"], [55, 70.5, 90, 14, "Solapa de atrás de T"]];
const PEGA_M = [[1, 25.5, 88, 14, "pegar aquí T"], [1, 80.5, 88, 14, "pegar aquí D"]];
const SOLAPAS = { M: ["→ B2 (atrás)", "→ B1 (adelante)"], T: ["→ B2 (atrás)", "→ M"], D: ["→ M", "→ B1 (adelante)"] };

const colorTarjeta = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const colorTienda = (e, id) => (P.esHex(e["color" + id]) ? e["color" + id] : { T: "#7aa6a1", M: "#5f8a8b", D: "#9cbfa7" }[id]);

/* ---------- tarjetas ---------- */

/** Zonas editables de la tarjeta del hecho i (mm de tarjeta). */
export function zonasTarjeta(geo, i) {
  const h = geo.hechos[i];
  const visible = recortarA(h.forma);
  const b = P.bandasHecho(visible, { fecha: true, tam: 0.85 });
  return { forma: visible, fecha: b.fecha, titulo: b.titulo };
}
const recortarA = (pts) => pts.map(([x, y]) => [Math.max(0.6, Math.min(TARJ.w - 0.6, x)), Math.max(0.6, Math.min(TARJ.h - 0.6, y))]);

/** Tarjeta del hecho i (52 × 56). modo: editor, mini, 3d u hoja. */
export function pintarTarjeta(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i], d = e.fichas[i] || {};
  const color = P.colorDe(e, modo, colorTarjeta(e, i)), tinta = P.tintaDe(e, modo, color);
  const z = zonasTarjeta(geo, i);
  ctx.save();
  ctx.beginPath(); P.trazar(ctx, h.contorno); ctx.fillStyle = color; ctx.fill();
  ctx.save(); ctx.beginPath(); P.trazar(ctx, h.contorno); ctx.clip();
  if (!(modo === "hoja" && e.sinColor)) {
    ctx.beginPath(); P.trazar(ctx, z.forma);
    ctx.strokeStyle = P.luz(color) > 0.33 ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.22)"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  P.pintarHecho(ctx, z.forma, d, imgs, { tinta, color, modo: modo === "mini" ? "3d" : modo, fecha: true, tam: 0.85 });
  ctx.restore();
  if (modo === "editor") {
    P.guia(ctx, () => { if (z.fecha) ctx.rect(z.fecha.x, z.fecha.y, z.fecha.w, z.fecha.h); if (z.titulo) ctx.rect(z.titulo.x, z.titulo.y, z.titulo.w, z.titulo.h); });
    // Pie (se pega a la tienda) y cuadro máximo.
    ctx.save(); ctx.fillStyle = "rgba(42,143,79,0.12)"; ctx.beginPath(); P.trazar(ctx, h.pie); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = "rgba(194,98,31,0.6)"; ctx.lineWidth = 0.3; ctx.setLineDash([2.5, 1.5]); ctx.strokeRect(0, 0, TARJ.w, TARJ.h); ctx.restore();
  }
  if (modo === "hoja" || modo === "editor") {
    ctx.save(); if (modo === "editor") ctx.globalAlpha = 0.5;
    P.corte(ctx, () => P.trazar(ctx, h.contorno));
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- mitades, lomo y portada ---------- */

function zonaImagenOTexto(ctx, e, imgs, r, tinta, modo, { texto, img, vacio, max = 6, lineas = 6, fuente = P.F_TEXTO, peso = 600 }) {
  const im = P.imagenDe(imgs, img);
  if (im) { ctx.save(); ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 2); ctx.clip(); P.imagenCubre(ctx, im, P.rectPoly(r)); ctx.restore(); return; }
  const t = String(texto || "").trim();
  const rr = { x: r.x + 3, y: r.y + 2, w: r.w - 6, h: r.h - 4 };
  if (t) P.textoEnCaja(ctx, t, rr, { max, min: 2.2, fuente, peso, lineas, color: tinta, inter: 1.22 });
  else if (modo === "editor") P.textoEnCaja(ctx, vacio, rr, { max: 5, min: 3, peso: 800, lineas: 1, color: P.VERDE });
}

/** Mitad B1 (delantera, con el título; y = distancia al lomo − 1). */
export function pintarB1(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, MITAD.w, MITAD.h);
  if (imp) {
    for (const [x, y, w, h, t] of PEGA_B1) { P.relleno(ctx, P.AMARILLO, () => ctx.rect(x, y, w, h)); P.texto(ctx, t, x + w / 2, y + h / 2 + 0.3, 2.8, { peso: 700 }); }
    P.texto(ctx, "LOMO ↑", MITAD.w / 2, 8, 3, { peso: 700, color: "#666" });
    P.gris(ctx, () => { P.segmento(ctx, [50, 49], [54, 49]); P.segmento(ctx, [50, 79], [54, 79]); });
    P.texto(ctx, "50 mm del lomo", 48, 49.5, 2.6, { peso: 600, alinear: "right", color: "#666" });
    P.texto(ctx, "80 mm del lomo", 48, 79.5, 2.6, { peso: 600, alinear: "right", color: "#666" });
  }
  const z = ZONA_TITULO, colT = P.esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
  zonaImagenOTexto(ctx, e, imgs, z, colT, modo, { texto: e.titulo, vacio: "TÍTULO", max: 13, lineas: 3, fuente: P.F_TITULO, peso: 700 });
  if (modo === "editor") P.guia(ctx, () => P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2));
  if (imp) P.corte(ctx, () => ctx.rect(0, 0, MITAD.w, MITAD.h));
  ctx.restore();
}

/** Mitad B2 (trasera, con el texto o la imagen interior; el lomo está abajo, en y = 149). */
export function pintarB2(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, MITAD.w, MITAD.h);
  if (imp) {
    for (const [x, y, w, h, t] of PEGA_B2) { P.relleno(ctx, P.AMARILLO, () => ctx.rect(x, y, w, h)); P.texto(ctx, t, x + w / 2, y + h / 2 + 0.3, 2.8, { peso: 700 }); }
    P.texto(ctx, "LOMO ↓", MITAD.w / 2, 143, 3, { peso: 700, color: "#666" });
    P.gris(ctx, () => { P.segmento(ctx, [50, 100], [54, 100]); P.segmento(ctx, [50, 70], [54, 70]); });
    P.texto(ctx, "50 mm del lomo", 48, 100.5, 2.6, { peso: 600, alinear: "right", color: "#666" });
    P.texto(ctx, "80 mm del lomo", 48, 70.5, 2.6, { peso: 600, alinear: "right", color: "#666" });
  }
  const z = ZONA_TEXTO;
  zonaImagenOTexto(ctx, e, imgs, z, tinta, modo, { texto: e.texto, img: e.interior === "imagen" ? e.interiorImg : null, vacio: e.interior === "imagen" ? "IMAGEN INTERIOR" : "TEXTO", max: 6, lineas: 8 });
  if (modo === "editor") P.guia(ctx, () => P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2));
  if (imp) P.corte(ctx, () => ctx.rect(0, 0, MITAD.w, MITAD.h));
  ctx.restore();
}

export function pintarLomo(ctx, e) {
  ctx.save();
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, LOMO.w, LOMO.h);
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(1, 1, 198, 17.5); ctx.rect(1, 21.5, 198, 17.5); });
  P.valle(ctx, () => P.segmento(ctx, [0, 20], [LOMO.w, 20]));
  P.texto(ctx, "B3 · LOMO 200 × 40 mm · se pega por fuera", LOMO.w / 2, 10, 3, { peso: 700 });
  P.corte(ctx, () => ctx.rect(0, 0, LOMO.w, LOMO.h));
  ctx.restore();
}

/** Portada (se pega por fuera de B2; arriba = lado del lomo). */
export function zonasPortada(e) {
  return e.portadaImg
    ? { titulo: { x: 126, y: 10, w: 62, h: 107 }, foto: { x: 8, y: 8, w: 112, h: 111 } }
    : { titulo: { x: 12, y: 14, w: PORTADA.w - 24, h: 54 }, foto: { x: 40, y: 74, w: PORTADA.w - 80, h: 45 } };
}
export function pintarPortada(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorCubierta, "#3d5a6c"), tinta = P.tintaDe(e, modo, color);
  const z = zonasPortada(e), img = P.imagenDe(imgs, e.portadaImg);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, PORTADA.w, PORTADA.h);
  if (!(modo === "hoja" && e.sinColor)) { ctx.strokeStyle = tinta === P.OSCURA ? "rgba(42,29,20,0.3)" : "rgba(255,250,243,0.35)"; ctx.lineWidth = 0.5; ctx.strokeRect(4, 4, PORTADA.w - 8, PORTADA.h - 8); }
  const tt = String(e.titulo || "").trim(), col = P.esHex(e.colorTitulo) && !(modo === "hoja" && e.sinColor) ? e.colorTitulo : tinta;
  if (tt) P.textoEnCaja(ctx, tt, z.titulo, { max: 14, min: 4, fuente: P.F_TITULO, peso: 700, lineas: 4, color: col });
  else if (modo === "editor") P.textoEnCaja(ctx, "TÍTULO", z.titulo, { max: 7, min: 3, peso: 800, lineas: 1, color: P.fantasmaDe(tinta) });
  if (img) P.imagenCubre(ctx, img, P.rectPoly(z.foto));
  else {
    // Cordillera de tres picos (adorno).
    const f = z.foto, b = f.y + f.h;
    ctx.save(); ctx.strokeStyle = tinta; ctx.globalAlpha = 0.55; ctx.lineWidth = 0.9; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(f.x, b); ctx.lineTo(f.x + f.w * 0.22, f.y + f.h * 0.35); ctx.lineTo(f.x + f.w * 0.36, f.y + f.h * 0.6);
    ctx.lineTo(f.x + f.w * 0.52, f.y); ctx.lineTo(f.x + f.w * 0.7, f.y + f.h * 0.55); ctx.lineTo(f.x + f.w * 0.8, f.y + f.h * 0.3); ctx.lineTo(f.x + f.w, b);
    ctx.stroke(); ctx.restore();
    if (modo === "editor") P.textoEnCaja(ctx, "Toca para poner una foto", { x: f.x, y: b - 6, w: f.w, h: 5 }, { max: 2.8, min: 2, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "editor") P.guia(ctx, () => { ctx.rect(z.titulo.x, z.titulo.y, z.titulo.w, z.titulo.h); ctx.rect(z.foto.x, z.foto.y, z.foto.w, z.foto.h); });
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, PORTADA.w, PORTADA.h));
  ctx.restore();
}

/* ---------- tiendas ---------- */

/** Tienda T, M o D (pieza plana) con montes, valles, pegante y sitios de las tarjetas usadas. */
export function pintarTienda(ctx, geo, id, e, modo = "hoja") {
  const u = UNIDADES.find(x => x.id === id), color = P.colorDe(e, modo, colorTienda(e, id), "#7aa6a1"), tinta = P.tintaDe(e, modo, color);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, u.ancho, u.largo);
  if (id === "M") for (const [x, y, w, h, t] of PEGA_M) { P.relleno(ctx, P.AMARILLO, () => ctx.rect(x, y, w, h)); P.texto(ctx, t, x + w / 2, y + h / 2 + 0.3, 2.8, { peso: 700, color: P.OSCURA }); }
  // Sitios de las tarjetas que se usan, con su número de hecho.
  for (const h of geo.hechos) {
    if (h.id !== id) continue;
    const st = SITIOS[h.s];
    P.relleno(ctx, P.SITIO, () => P.trazar(ctx, st.sitio));
    const c = cajaDe(st.sitio);
    P.texto(ctx, String(h.i + 1), (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2 + (st.lugar === "centro" ? 3 : 1.5), 3.2, { peso: 800, color: tinta });
  }
  // Solapas.
  const s = u.solapa, [t0, t1] = SOLAPAS[id];
  P.texto(ctx, id + " " + t0, u.ancho / 2, s / 2 + 0.3, 2.6, { peso: 700, color: tinta });
  P.texto(ctx, id + " " + t1, u.ancho / 2, u.largo - s / 2 + 0.3, 2.6, { peso: 700, color: tinta });
  P.monte(ctx, () => { for (const [a, b] of u.montes) P.segmento(ctx, a, b); });
  P.valle(ctx, () => { for (const [a, b] of u.valles) P.segmento(ctx, a, b); });
  P.corte(ctx, () => ctx.rect(0, 0, u.ancho, u.largo));
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

function lienzo(w, h, k, pintar) {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k));
  const ctx = c.getContext("2d");
  ctx.scale(c.width / w, c.height / h);
  pintar(ctx);
  return c;
}
export function lienzos3D(geo, e, imgs, k = 7) {
  return {
    b1: lienzo(MITAD.w, MITAD.h, 3.4, (ctx) => pintarB1(ctx, geo, e, imgs, "3d")),
    b2: lienzo(MITAD.w, MITAD.h, 3.4, (ctx) => pintarB2(ctx, geo, e, imgs, "3d")),
    portada: lienzo(PORTADA.w, PORTADA.h, 3, (ctx) => pintarPortada(ctx, geo, e, imgs, "3d")),
    tarjetas: geo.hechos.map((h, i) => lienzo(TARJ.w, TARJ.h, k, (ctx) => pintarTarjeta(ctx, geo, i, e, imgs, "3d")))
  };
}
export const coloresTiendas = (e) => ({ T: colorTienda(e, "T"), M: colorTienda(e, "M"), D: colorTienda(e, "D") });

/* ---------- hojas ---------- */

export function pasosDe() {
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina (180 a 220 g), pegante en barra, tijeras, regla y un bolígrafo sin tinta para marcar los dobleces.",
    "Recorta todas las piezas por las líneas rojas.",
    "Marca y dobla las tiendas T, M y D: el monte (azul, raya y punto) queda hacia afuera y el valle (morado) hacia adentro. Al plegarlas, el centro se hunde y a cada lado queda un triángulo.",
    "Pega cada tarjeta sobre el sitio verde que tiene su número: pon pegante por detrás, solo en la parte de abajo (el pie).",
    "Pon B1 y B2 una junto a otra por sus bordes «LOMO», separadas 2 mm, y pega por fuera el lomo B3 doblado por la mitad.",
    "Pega M: la solapa «→ B1» sobre la zona amarilla «Solapa de adelante de M» de B1 y la solapa «→ B2» sobre «Solapa de atrás de M» de B2. El valle del centro queda sobre el lomo.",
    "Pega D: la solapa «→ M» sobre «pegar aquí D» de M y la solapa «→ B1» sobre «Solapa de adelante de D» de B1.",
    "Pega T: la solapa «→ M» sobre «pegar aquí T» de M y la solapa «→ B2» sobre «Solapa de atrás de T» de B2. Cierra la tarjeta y presiona para que todo pegue en su sitio.",
    "Pega la portada por fuera de B2, al lado del lomo (el borde de arriba de la portada va junto al lomo).",
    "Para usarla: ábrela a medias. Las tres tiendas se levantan y muestran los hechos, de atrás hacia adelante y de izquierda a derecha."
  ];
}

function piezasDe(geo) {
  const L = [
    { id: "B1", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B1 · mitad delantera (título)" },
    { id: "B2", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B2 · mitad trasera (texto)" },
    { id: "P", w: PORTADA.w, h: PORTADA.h, rotable: true, nombre: "Portada · por fuera de B2" },
    { id: "M", w: 90, h: 120, rotable: true, nombre: "M · tienda del centro" },
    { id: "T", w: 90, h: 90, rotable: false, nombre: "T · tienda de atrás" },
    { id: "D", w: 90, h: 90, rotable: false, nombre: "D · tienda de adelante" },
    { id: "B3", w: LOMO.w, h: LOMO.h, rotable: true, nombre: "B3 · lomo" }
  ];
  geo.hechos.forEach((h, i) => L.push({ id: "H" + i, w: TARJ.w, h: TARJ.h, rotable: false, nombre: "Hecho " + (i + 1) + " · " + h.nombre }));
  return L;
}
const PLANES = new Map();
export function planHojas(geo) {
  const k = geo.N;
  if (!PLANES.has(k)) PLANES.set(k, P.acomodar(piezasDe(geo)));
  return PLANES.get(k);
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + planHojas(geo).length;

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const plan = planHojas(geo), total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Cordillera del tiempo · " + geo.N + " hechos en tres tiendas · tarjeta cerrada de 20 × 15 cm · tarjetas de 5,2 × 5,6 cm", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  for (const pg of plan) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "monte", "valle", "pegante", "sitio"]);
    for (const q of pg) {
      P.ponerPieza(ctx, q, 0, (cx) => {
        const id = q.id;
        if (id === "B1") pintarB1(cx, geo, e, imgs, "hoja");
        else if (id === "B2") pintarB2(cx, geo, e, imgs, "hoja");
        else if (id === "B3") pintarLomo(cx, e);
        else if (id === "P") pintarPortada(cx, geo, e, imgs, "hoja");
        else if (id === "T" || id === "M" || id === "D") pintarTienda(cx, geo, id, e, "hoja");
        else if (id[0] === "H") pintarTarjeta(cx, geo, +id.slice(1), e, imgs, "hoja");
      });
    }
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: pg.map(q => q.nombre.split(" · ")[0]).join(", ") });
  }
  return out;
}

export { formaDe };
