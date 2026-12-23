// arte.js — «Marco del tiempo»: dibujo de las piezas (editor, 3D e impresión)
// y hojas del PDF (carta al 100 %). Medidas de referencia/modelo.json y svg/.
//
// Bases (cara de adentro, vista de frente): B1 izquierda x = 150 − d, B2
// derecha x = d − 1 (y = v). Marcos: M1 x = 150 − d, M2 x = d (y = v − 25).

import { BASE } from "./datos.js?v=20261218";
import { MARCO, CAJAS, MITAD, LOMO, FIG, HILO_MIN, porLado } from "./geometria.js?v=20261218";
import { cajaDe, bandaEn } from "../comun/formas.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

export const PORTADA = { w: 126, h: 192 };
export const PIEZA_M = { w: 150, h: 150 };
export const PIEZA_C = { w: 160, h: 30 };
export const PIEZA_K = { w: 35, h: 15 };
const Z = BASE.zonas;
/** Zona de texto (título en B1, subtítulo en B2), en coordenadas de la base. */
export const zonaTexto = (s) => rectBase(s, Z.texto.d, Z.texto.v);
/** Rectángulo de la base del lado s a partir de tramos de d y v. */
export function rectBase(s, d, v) {
  const x0 = s < 0 ? 150 - d[1] : d[0] - 1;
  return { x: x0, y: v[0], w: d[1] - d[0], h: v[1] - v[0] };
}
const xM = (s, d) => (s < 0 ? 150 - d : d);

const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const fondoTarjeta = (c) => P.mezclar(c, "#ffffff", 0.55);

/* ---------- tarjetas de los hechos ---------- */

/** Zonas de la tarjeta del hecho i (mm de la tarjeta): imagen, título y texto. */
export function zonasTarjeta(geo, i, d = {}) {
  const h = geo.hechos[i], W = h.w, H = h.h, m = 2.6;
  const th = Math.min(10, H * 0.34);
  if ((d.centro || "imagen") === "texto") {
    return { imagen: null, titulo: { x: m, y: m, w: W - 2 * m, h: th }, texto: { x: m, y: m + th + 0.8, w: W - 2 * m, h: H - 2 * m - th - 0.8 } };
  }
  const iw = Math.min((H - 2 * m) * 1.35, W * 0.44);
  const imagen = { x: m, y: m, w: iw, h: H - 2 * m };
  const x1 = m + iw + 3, w1 = W - x1 - m;
  return { imagen, titulo: { x: x1, y: m, w: w1, h: th }, texto: { x: x1, y: m + th + 0.8, w: w1, h: H - 2 * m - th - 0.8 } };
}

export function pintarTarjeta(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i], W = h.w, H = h.h, d = e.fichas[i] || {};
  const fondo = P.colorDe(e, modo, fondoTarjeta(colorHecho(e, i))), tinta = P.tintaDe(e, modo, fondo);
  const z = zonasTarjeta(geo, i, d), fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null;
  const vacio = (s) => !String(s || "").trim();
  ctx.save();
  ctx.fillStyle = fondo; ctx.beginPath(); P.rectRedondo(ctx, 0, 0, W, H, 2); ctx.fill();
  if (!(modo === "hoja" && e.sinColor)) { ctx.fillStyle = colorHecho(e, i); ctx.fillRect(0, H - 1.6, W, 1.6); }
  if (z.imagen) {
    const img = P.imagenDe(imgs, d.img), r = z.imagen;
    if ((d.centro || "imagen") === "imagen" && img) P.imagenCubre(ctx, img, P.rectPoly(r));
    else if (d.centro === "dibujo" || modo === "editor") {
      ctx.save(); ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 1.5);
      ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fill();
      ctx.strokeStyle = "rgba(42,29,20,0.35)"; ctx.lineWidth = 0.3; ctx.setLineDash([1.4, 1]); ctx.stroke(); ctx.restore();
      P.textoEnCaja(ctx, d.centro === "dibujo" ? "Dibuja aquí" : "Foto", { x: r.x, y: r.y + r.h / 2 - 2.5, w: r.w, h: 5 }, { max: 3, min: 1.5, peso: 700, lineas: 1, color: "rgba(42,29,20,0.45)" });
    }
  }
  if (!vacio(d.titulo)) P.textoEnCaja(ctx, d.titulo, z.titulo, { max: 4.6, min: 2, peso: 800, lineas: 2, color: tinta, alinear: "left" });
  else if (fantasma) P.textoEnCaja(ctx, "Título del hecho", z.titulo, { max: 3.6, min: 2, peso: 700, lineas: 1, color: fantasma, alinear: "left" });
  if (!vacio(d.texto)) P.textoEnCaja(ctx, d.texto, z.texto, { max: 3.3, min: 1.6, peso: 600, lineas: 8, color: tinta, inter: 1.2, alinear: "left" });
  else if (fantasma) P.textoEnCaja(ctx, "Texto breve (el largo se lee en 3D)", z.texto, { max: 2.8, min: 1.6, peso: 600, lineas: 2, color: fantasma, alinear: "left" });
  if (modo === "editor") P.guia(ctx, () => { for (const r of [z.imagen, z.titulo, z.texto]) if (r) ctx.rect(r.x, r.y, r.w, r.h); });
  if (modo === "hoja") P.corte(ctx, () => P.rectRedondo(ctx, 0, 0, W, H, 2));
  ctx.restore();
}

/* ---------- fichas de fecha ---------- */

/** Ficha de fecha del hecho i en su caja (origen en la esquina): { pts, caja, banda }. */
export function zonasFecha(geo, i) {
  const h = geo.hechos[i], c = h.cajaFecha;
  const pts = h.fecha.map(([x, y]) => [x - c.x0, y - c.y0]);
  const cx = c.w / 2, cy = c.h / 2, bh = Math.min(9, c.h * 0.42);
  let banda = null;
  for (let k = 0; k <= 12 && !banda; k++) {
    const y = cy - bh / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8;
    const b = bandaEn(pts, y, y + bh, cx);
    if (b && b.w >= Math.min(14, c.w * 0.55)) banda = { x: b.x + 0.8, y: b.y, w: b.w - 1.6, h: b.h };
  }
  return { pts, caja: { x0: 0, y0: 0, w: c.w, h: c.h }, banda: banda || { x: c.w * 0.2, y: cy - bh / 2, w: c.w * 0.6, h: bh } };
}
export function pintarFecha(ctx, geo, i, e, modo) {
  const d = e.fichas[i] || {}, z = zonasFecha(geo, i);
  const color = P.colorDe(e, modo, colorHecho(e, i)), tinta = P.tintaDe(e, modo, color);
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, z.pts); ctx.fill();
  if (!(modo === "hoja" && e.sinColor)) {
    ctx.save(); ctx.clip(); ctx.strokeStyle = P.luz(color) > 0.33 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.3)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); P.trazar(ctx, z.pts); ctx.stroke(); ctx.restore();
  }
  if (String(d.fecha || "").trim()) P.textoEnCaja(ctx, d.fecha, z.banda, { max: 6.5, min: 1.8, fuente: P.F_TITULO, peso: 700, lineas: 2, color: tinta, inter: 1.05 });
  else if (modo === "editor") P.textoEnCaja(ctx, "Fecha", z.banda, { max: 4, min: 1.8, fuente: P.F_TITULO, peso: 600, lineas: 1, color: P.fantasmaDe(tinta) });
  if (modo === "editor") P.guia(ctx, () => ctx.rect(z.banda.x, z.banda.y, z.banda.w, z.banda.h));
  if (modo === "hoja") P.corte(ctx, () => P.trazar(ctx, z.pts));
  ctx.restore();
}

/* ---------- bases ---------- */

/** Base B1 (s = −1, título) o B2 (s = +1, subtítulo): 149 × 200, cara de adentro. */
export function pintarBase(ctx, geo, s, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  const zt = zonaTexto(s);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, MITAD.w, MITAD.h);
  if (imp || modo === "editor") {
    const k = geo.hechos.filter(h => h.s === s);
    for (const h of k) {
      const r = rectBase(s, [h.d0, h.d1], [h.v0, h.v1]);
      if (imp) { P.relleno(ctx, P.SITIO, () => P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 2)); P.texto(ctx, "Hecho " + (h.i + 1), r.x + r.w / 2, r.y + r.h / 2, 4, { peso: 700, color: P.VERDE }); }
      else { ctx.save(); ctx.strokeStyle = P.fantasmaDe(tinta); ctx.lineWidth = 0.35; ctx.setLineDash([1.5, 1]); ctx.beginPath(); P.rectRedondo(ctx, r.x, r.y, r.w, r.h, 2); ctx.stroke(); ctx.restore(); P.texto(ctx, "Hecho " + (h.i + 1), r.x + r.w / 2, r.y + r.h / 2, 4, { peso: 700, color: P.fantasmaDe(tinta) }); }
    }
  }
  if (imp) {
    const pega = (d, v, t, tam = 2.2) => { const r = rectBase(s, d, v); P.relleno(ctx, P.AMARILLO, () => ctx.rect(r.x, r.y, r.w, r.h)); if (t) P.texto(ctx, t, r.x + r.w / 2, r.y + r.h / 2, tam, { peso: 700, giro: r.h > 3 * r.w ? -Math.PI / 2 : 0 }); };
    for (const v of [[25.5, 39.5], [160.5, 174.5]]) pega([1.5, 10], v, "costilla", 2);
    for (const v of [[10.5, 24.5], [175.5, 189.5]]) pega([36, 50], v, "caja", 2.3);
    pega([115, 125], [41.5, 158.5], "solapa de la pata del marco", 2.6);
    const xl = s < 0 ? 146 : 5;
    P.texto(ctx, "← borde del lomo →", xl, 100, 2.8, { peso: 600, giro: -Math.PI / 2 });
    P.texto(ctx, s < 0 ? "B1 · izquierda" : "B2 · derecha", zt.x + zt.w / 2, 196, 2.8, { peso: 700 });
  }
  const r = { x: zt.x + 2, y: zt.y + 1, w: zt.w - 4, h: zt.h - 2 };
  const tt = String((s < 0 ? e.titulo : e.subtitulo) || "").trim();
  const col = s < 0 && P.esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
  if (tt) P.textoEnCaja(ctx, tt, r, s < 0 ? { max: 7.5, min: 3, fuente: P.F_TITULO, peso: 700, lineas: 2, color: col } : { max: 5, min: 2.4, peso: 700, lineas: 3, color: tinta });
  else if (modo === "editor") P.textoEnCaja(ctx, s < 0 ? "TÍTULO" : "SUBTÍTULO", r, { max: 4.5, min: 3, peso: 800, lineas: 1, color: P.VERDE });
  if (modo === "editor") P.guia(ctx, () => P.rectRedondo(ctx, zt.x, zt.y, zt.w, zt.h, 2));
  if (imp) P.corte(ctx, () => ctx.rect(0, 0, MITAD.w, MITAD.h));
  ctx.restore();
}

/* ---------- marco, cajas, costillas, lomo ---------- */

/** Contorno de M1 (s = −1) o M2 (s = +1), como en svg/M1 y M2. */
export const contornoMarco = (s) => (s < 0
  ? [[149.5, 0], [25, 0], [25, 15], [10, 15], [0, 17], [0, 133], [10, 135], [25, 135], [25, 150], [149.5, 150], [149.5, 135], [40, 135], [40, 15], [149.5, 15]]
  : [[0.5, 0], [125, 0], [125, 15], [140, 15], [150, 17], [150, 133], [140, 135], [125, 135], [125, 150], [0.5, 150], [0.5, 135], [110, 135], [110, 15], [0.5, 15]]);
/** Solo la parte del marco que queda paralela a la base (sin pata ni solapa). */
export const marcoPlano = (s) => (s < 0
  ? [[149.5, 0], [25, 0], [25, 150], [149.5, 150], [149.5, 135], [40, 135], [40, 15], [149.5, 15]]
  : [[0.5, 0], [125, 0], [125, 150], [0.5, 150], [0.5, 135], [110, 135], [110, 15], [0.5, 15]]);

export function pintarMarco(ctx, geo, s, e, modo) {
  const color = P.colorDe(e, modo, e.colorMarco, "#c2621f"), tinta = P.tintaDe(e, modo, color);
  const pts = contornoMarco(s);
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, pts); ctx.fill();
  // Pegante: pestañas de las cajas (cara de arriba del marco) y solapa de la pata.
  const xc = s < 0 ? 100.5 : 35.5, xs = s < 0 ? 0.8 : 140.8;
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(xc, 0.5, 14, 14); ctx.rect(xc, 135.5, 14, 14); ctx.rect(xs, 18, 8.4, 114); });
  P.texto(ctx, "caja", xc + 7, 7.5, 2.3, { peso: 700, color: tinta }); P.texto(ctx, "caja", xc + 7, 142.5, 2.3, { peso: 700, color: tinta });
  P.texto(ctx, "solapa: se pega en la base", xs + 4.2, 75, 2.3, { peso: 700, giro: -Math.PI / 2 });
  P.texto(ctx, "pata", (xM(s, 125) + xM(s, 140) - (s < 0 ? 0 : 0)) / 2 + (s < 0 ? -0 : 0), 75, 2.6, { peso: 700, color: tinta, giro: -Math.PI / 2 });
  // Sitios de las fichas de fecha.
  for (const h of geo.hechos.filter(x => x.s === s)) {
    const cx = xM(s, 117.5), cy = h.vc - 25;
    P.relleno(ctx, P.SITIO, () => P.trazar(ctx, h.fecha.map(([x, y]) => [cx + x, cy + y])));
    P.texto(ctx, String(h.i + 1), cx, cy, 3, { peso: 800, color: P.VERDE });
  }
  P.texto(ctx, (s < 0 ? "M1" : "M2") + " · marco " + (s < 0 ? "izquierdo" : "derecho"), xM(s, 60), 7.5, 3, { peso: 800, color: tinta });
  P.texto(ctx, "← lomo", xM(s, 6), 142.5, 2.4, { peso: 700, color: tinta, alinear: s < 0 ? "right" : "left" });
  P.monte(ctx, () => { P.segmento(ctx, [xM(s, 125), 15], [xM(s, 125), 135]); P.segmento(ctx, [xM(s, 140), 15], [xM(s, 140), 135]); });
  P.corte(ctx, () => P.trazar(ctx, pts));
  ctx.restore();
}

/** Caja C1 (k = 0, arriba) o C2 (k = 1, abajo): 160 × 30, como svg/C1 y C2. */
export function pintarCaja(ctx, k, e, modo) {
  const color = P.colorDe(e, modo, e.colorCajas, "#5f8a8b"), tinta = P.tintaDe(e, modo, color);
  const f = (pts) => (k === 0 ? pts : pts.map(([x, y]) => [x, 30 - y]));
  const borde = f([[0, 0], [160, 0], [160, 15], [145, 15], [145, 30], [15, 30], [15, 15], [0, 15]]);
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, borde); ctx.fill();
  const r = (x, y, w, h) => { const q = f([[x, y], [x + w, y + h]]); ctx.rect(Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), w, h); };
  P.relleno(ctx, P.AMARILLO, () => { r(0.7, 0.7, 13.6, 13.6); r(145.7, 0.7, 13.6, 13.6); r(15.7, 15.7, 13.6, 13.6); r(130.7, 15.7, 13.6, 13.6); });
  const yb = k === 0 ? 7.5 : 22.5, yp = k === 0 ? 22.5 : 7.5;
  P.texto(ctx, "base", 7.5, yb, 2.2, { peso: 700 }); P.texto(ctx, "base", 152.5, yb, 2.2, { peso: 700 });
  P.texto(ctx, "marco", 22.5, yp, 2.2, { peso: 700 }); P.texto(ctx, "marco", 137.5, yp, 2.2, { peso: 700 });
  P.texto(ctx, (k === 0 ? "C1" : "C2") + " · caja " + (k === 0 ? "de arriba" : "de abajo") + " · frente", 55, 15, 2.8, { peso: 800, color: tinta });
  P.texto(ctx, "hilo ↓", 80, k === 0 ? 23.5 : 6.5, 2, { peso: 700, color: tinta });
  P.gris(ctx, () => { const c = f([[80, 27]])[0]; ctx.moveTo(c[0] + 1.2, c[1]); ctx.arc(c[0], c[1], 1.2, 0, 2 * Math.PI); });
  P.monte(ctx, () => {
    for (const x of [30, 80, 130]) P.segmento(ctx, ...f([[x, 0], [x, 30]]));
    P.segmento(ctx, ...f([[15, 0], [15, 15]])); P.segmento(ctx, ...f([[145, 0], [145, 15]]));
  });
  P.corte(ctx, () => { P.trazar(ctx, borde); P.segmento(ctx, ...f([[15, 15], [30, 15]])); P.segmento(ctx, ...f([[145, 15], [130, 15]])); });
  ctx.restore();
}

/** Costilla K: 35 × 15 (dos pestañas de 10 y el centro de 15). */
export function pintarCostilla(ctx, e, modo) {
  ctx.save();
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.7, 0.7, 8.6, 13.6); ctx.rect(10.7, 0.7, 13.6, 13.6); ctx.rect(25.7, 0.7, 8.6, 13.6); });
  P.texto(ctx, "K", 17.5, 7.5, 3.2, { peso: 800 });
  P.monte(ctx, () => { P.segmento(ctx, [10, 0], [10, 15]); P.segmento(ctx, [25, 0], [25, 15]); });
  P.corte(ctx, () => ctx.rect(0, 0, PIEZA_K.w, PIEZA_K.h));
  ctx.restore();
}

/** Lomo B3 (40 × 200): se dobla por la mitad y se pega por fuera. */
export function pintarLomo(ctx, e, modo) {
  ctx.save();
  if (!e.sinColor) { ctx.fillStyle = P.colorDe(e, modo, e.colorCubierta, "#2f5d62"); ctx.fillRect(0, 0, LOMO.w, LOMO.h); }
  P.relleno(ctx, "rgba(255,255,255,0.55)", () => { ctx.rect(1, 1, 17.5, 198); ctx.rect(21.5, 1, 17.5, 198); });
  P.valle(ctx, () => P.segmento(ctx, [20, 0], [20, LOMO.h]));
  P.texto(ctx, "B3 · LOMO 40 × 200 mm · se pega por fuera", 11, 100, 3, { peso: 800, giro: -Math.PI / 2 });
  P.texto(ctx, "la cara blanca va contra las bases", 30, 100, 2.6, { peso: 600, giro: -Math.PI / 2 });
  P.corte(ctx, () => ctx.rect(0, 0, LOMO.w, LOMO.h));
  ctx.restore();
}

/* ---------- portada ---------- */

export function zonasPortada(e) {
  return e.portadaImg
    ? { titulo: { x: 10, y: 10, w: PORTADA.w - 20, h: 36 }, subtitulo: { x: 10, y: 48, w: PORTADA.w - 20, h: 14 }, foto: { x: 10, y: 66, w: PORTADA.w - 20, h: PORTADA.h - 76 } }
    : { titulo: { x: 10, y: 24, w: PORTADA.w - 20, h: 60 }, subtitulo: { x: 10, y: 86, w: PORTADA.w - 20, h: 18 }, foto: { x: 28, y: 112, w: PORTADA.w - 56, h: 64 } };
}
export function pintarPortada(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorCubierta, "#2f5d62"), tinta = P.tintaDe(e, modo, color);
  const z = zonasPortada(e), img = P.imagenDe(imgs, e.portadaImg);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, PORTADA.w, PORTADA.h);
  if (!(modo === "hoja" && e.sinColor)) { ctx.strokeStyle = tinta === P.OSCURA ? "rgba(42,29,20,0.3)" : "rgba(255,250,243,0.35)"; ctx.lineWidth = 0.5; ctx.strokeRect(5, 5, PORTADA.w - 10, PORTADA.h - 10); }
  const tt = String(e.titulo || "").trim(), col = P.esHex(e.colorTitulo) && !(modo === "hoja" && e.sinColor) && P.luz(e.colorTitulo) !== P.luz(color) ? e.colorTitulo : tinta;
  if (tt) P.textoEnCaja(ctx, tt, z.titulo, { max: 14, min: 4, fuente: P.F_TITULO, peso: 700, lineas: 4, color: col });
  else if (modo === "editor") P.textoEnCaja(ctx, "TÍTULO", z.titulo, { max: 7, min: 3, peso: 800, lineas: 1, color: P.fantasmaDe(tinta) });
  const st = String(e.subtitulo || "").trim();
  if (st) P.textoEnCaja(ctx, st, z.subtitulo, { max: 5, min: 2.4, peso: 700, lineas: 2, color: tinta });
  if (img) P.imagenCubre(ctx, img, P.rectPoly(z.foto));
  else {
    // Adorno: un marco con una estrella colgando de un hilo.
    const f = z.foto, cx = f.x + f.w / 2;
    ctx.save(); ctx.strokeStyle = tinta; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
    ctx.strokeRect(f.x + 4, f.y + 4, f.w - 8, f.h - 8);
    ctx.beginPath(); ctx.moveTo(cx, f.y + 4); ctx.lineTo(cx, f.y + f.h - 4); ctx.stroke();
    ctx.beginPath(); P.trazar(ctx, Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 6 : 13, a = 36 * k * Math.PI / 180; return [cx + r * Math.sin(a), f.y + f.h / 2 - r * Math.cos(a)]; })); ctx.stroke();
    ctx.restore();
    if (modo === "editor") P.textoEnCaja(ctx, "Toca para poner una foto", { x: f.x, y: f.y + f.h + 1, w: f.w, h: 5 }, { max: 2.8, min: 2, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "editor") P.guia(ctx, () => { for (const r of [z.titulo, z.subtitulo, z.foto]) ctx.rect(r.x, r.y, r.w, r.h); });
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, PORTADA.w, PORTADA.h));
  ctx.restore();
}

/* ---------- figura giratoria ---------- */

/**
 * Cara de la figura (cara 1 de frente; cara 2 vista desde atrás, o sea en
 * espejo: así, recortadas y pegadas espalda con espalda, coinciden).
 * Origen en la esquina de su caja.
 */
export function zonasFigura(geo, cara) {
  const c = geo.cajaFigura, f = cara === 2 ? geo.figura.map(([x, y]) => [-x, y]) : geo.figura;
  const cc = cajaDe(f), pts = f.map(([x, y]) => [x - cc.x0, y - cc.y0]);
  const cy = cc.h / 2, bh = Math.min(16, cc.h * 0.3);
  const b = bandaEn(pts, cy - bh / 2, cy + bh / 2, cc.w / 2);
  return { pts, caja: { x0: 0, y0: 0, w: c.w, h: c.h }, hiloX: -cc.x0, texto: b ? { x: b.x + 1, y: b.y, w: b.w - 2, h: b.h } : { x: cc.w * 0.2, y: cy - bh / 2, w: cc.w * 0.6, h: bh } };
}
export function pintarFigura(ctx, geo, e, imgs, cara, modo) {
  const z = zonasFigura(geo, cara), color = P.colorDe(e, modo, cara === 2 ? e.colorFigura2 || e.colorFigura : e.colorFigura, "#e8b04a"), tinta = P.tintaDe(e, modo, color);
  const img = P.imagenDe(imgs, cara === 2 ? e.figuraImg2 : e.figuraImg), txt = String((cara === 2 ? e.figuraTexto2 : e.figuraTexto) || "").trim();
  ctx.save();
  ctx.beginPath(); P.trazar(ctx, z.pts); ctx.fillStyle = color; ctx.fill();
  ctx.save(); ctx.clip();
  if (img) P.imagenCubre(ctx, img, z.pts);
  if (!(modo === "hoja" && e.sinColor)) { ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1.4; ctx.beginPath(); P.trazar(ctx, z.pts); ctx.stroke(); }
  ctx.restore();
  if (!img) {
    if (txt) P.textoEnCaja(ctx, txt, z.texto, { max: 9, min: 2.2, fuente: P.F_TITULO, peso: 700, lineas: 3, color: tinta });
    else if (modo === "editor") P.textoEnCaja(ctx, "Cara " + cara, z.texto, { max: 5, min: 2, peso: 800, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "hoja") {
    P.gris(ctx, () => { ctx.setLineDash([1.5, 1.2]); P.segmento(ctx, [z.hiloX, -2], [z.hiloX, z.caja.h + 2]); });
    P.corte(ctx, () => P.trazar(ctx, z.pts));
  }
  if (modo === "editor") P.guia(ctx, () => ctx.rect(z.texto.x, z.texto.y, z.texto.w, z.texto.h));
  ctx.restore();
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
export function lienzos3D(geo, e, imgs, k = 5) {
  const fz = (i) => zonasFecha(geo, i).caja, fg = zonasFigura(geo, 1).caja;
  return {
    bases: [-1, 1].map(s => lienzo(MITAD.w, MITAD.h, k * 0.8, (ctx) => pintarBase(ctx, geo, s, e, imgs, "3d"))),
    tarjetas: geo.hechos.map((h, i) => lienzo(h.w, h.h, k + 1, (ctx) => pintarTarjeta(ctx, geo, i, e, imgs, "3d"))),
    fechas: geo.hechos.map((h, i) => lienzo(fz(i).w, fz(i).h, k + 4, (ctx) => pintarFecha(ctx, geo, i, e, "3d"))),
    figura: [1, 2].map(c => lienzo(fg.w, fg.h, k + 2, (ctx) => pintarFigura(ctx, geo, e, imgs, c, "3d"))),
    portada: lienzo(PORTADA.w, PORTADA.h, k * 0.8, (ctx) => pintarPortada(ctx, geo, e, imgs, "3d"))
  };
}

/* ---------- hojas ---------- */

export function pasosDe(geo) {
  const n = porLado(geo.N);
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina (180 a 220 g), pegante en barra, tijeras, regla, una aguja o un punzón y unos 15 cm de hilo delgado.",
    "Recorta todo por las líneas rojas, también los cortes cortos de las cajas C1 y C2. Marca con la regla todas las líneas de doblez antes de doblar.",
    "Base: pon B1 y B2 con la cara impresa hacia arriba, separadas 2 mm por el borde del lomo. Por detrás, pega el lomo B3 doblado por la mitad sobre las dos. Por fuera de B1 pega la portada.",
    "Pega cada tarjeta en su sitio verde: hechos 1 a " + n + " en B1 (de arriba hacia abajo) y " + (n + 1) + " a " + geo.N + " en B2.",
    "Marcos M1 y M2: dobla la pata y su solapa por las líneas azules. Pega cada ficha de fecha sobre su sitio verde numerado.",
    "Dobla las cuatro costillas K en forma de U y pega una pestaña de cada una en las zonas amarillas «costilla» de las bases, junto al lomo.",
    "Pega la solapa de la pata de M1 en la zona amarilla de B1 (y M2 en B2) y la parte de arriba de las costillas debajo del marco: el marco queda paralelo a la base, 15 mm por encima.",
    "Cajas: dobla C1 y C2 por las líneas azules, con la cara impresa hacia afuera. Pega las pestañas de los extremos en las zonas «caja» de las bases y las pestañas cortas en las zonas amarillas del marco. El doblez del centro queda adelante.",
    "Figura: pon el hilo sobre la línea gris de la cara 1 y pega encima la cara 2 (va en espejo para que coincidan). Pasa el hilo por el agujero de C1 y el de C2 y átalo tenso.",
    "Para usarla: abre la tarjeta. Entre 50° y 130° de apertura la figura gira libre: tócala o sóplale. Lee primero el lado izquierdo de arriba hacia abajo y luego el derecho."
  ];
}

function piezasDe(geo) {
  const L = [
    { id: "B1", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B1 · base izquierda (título)" },
    { id: "B2", w: MITAD.w, h: MITAD.h, rotable: true, nombre: "B2 · base derecha (subtítulo)" },
    { id: "P", w: PORTADA.w, h: PORTADA.h, rotable: true, nombre: "Portada · por fuera de B1" },
    { id: "M1", w: PIEZA_M.w, h: PIEZA_M.h, rotable: true, nombre: "M1 · marco izquierdo" },
    { id: "M2", w: PIEZA_M.w, h: PIEZA_M.h, rotable: true, nombre: "M2 · marco derecho" },
    { id: "B3", w: LOMO.w, h: LOMO.h, rotable: true, nombre: "B3 · lomo" },
    { id: "C1", w: PIEZA_C.w, h: PIEZA_C.h, rotable: true, nombre: "C1 · caja de arriba" },
    { id: "C2", w: PIEZA_C.w, h: PIEZA_C.h, rotable: true, nombre: "C2 · caja de abajo" }
  ];
  const fg = zonasFigura(geo, 1).caja;
  L.push({ id: "F1", w: fg.w, h: fg.h, rotable: false, nombre: "Figura · cara 1" });
  L.push({ id: "F2", w: fg.w, h: fg.h, rotable: false, nombre: "Figura · cara 2 (espejo)" });
  geo.hechos.forEach((h, i) => L.push({ id: "T" + i, w: h.w, h: h.h, rotable: true, nombre: "Hecho " + (i + 1) + " · tarjeta" }));
  geo.hechos.forEach((h, i) => L.push({ id: "Q" + i, w: h.cajaFecha.w, h: h.cajaFecha.h, rotable: false, nombre: "Fecha " + (i + 1) }));
  for (let k = 0; k < 4; k++) L.push({ id: "K" + k, w: PIEZA_K.w, h: PIEZA_K.h, rotable: true, nombre: "K · costilla" });
  L.sort((p, q) => q.w * q.h - p.w * p.h);
  return L;
}
const PLANES = new Map();
export function planHojas(geo) {
  const k = geo.N + "|" + geo.hechos.map(h => h.cajaFecha.w.toFixed(1) + "x" + h.cajaFecha.h.toFixed(1)).join(",") + "|" + geo.cajaFigura.w.toFixed(1) + "x" + geo.cajaFigura.h.toFixed(1);
  if (!PLANES.has(k)) { if (PLANES.size > 40) PLANES.clear(); PLANES.set(k, P.acomodar(piezasDe(geo))); }
  return PLANES.get(k);
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + planHojas(geo).length;

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const plan = planHojas(geo), total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Marco del tiempo · " + geo.N + " hechos · tarjeta cerrada de 15 × 20 cm · al abrirla, el marco sube 15 mm y la figura gira entre las dos cajas", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  for (const pg of plan) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "monte", "valle", "pegante", "sitio"]);
    for (const q of pg) {
      P.ponerPieza(ctx, q, 0, (cx) => {
        const id = q.id;
        if (id === "B1") pintarBase(cx, geo, -1, e, imgs, "hoja");
        else if (id === "B2") pintarBase(cx, geo, 1, e, imgs, "hoja");
        else if (id === "P") pintarPortada(cx, geo, e, imgs, "hoja");
        else if (id === "M1") pintarMarco(cx, geo, -1, e, "hoja");
        else if (id === "M2") pintarMarco(cx, geo, 1, e, "hoja");
        else if (id === "B3") pintarLomo(cx, e, "hoja");
        else if (id === "C1") pintarCaja(cx, 0, e, "hoja");
        else if (id === "C2") pintarCaja(cx, 1, e, "hoja");
        else if (id === "F1") pintarFigura(cx, geo, e, imgs, 1, "hoja");
        else if (id === "F2") pintarFigura(cx, geo, e, imgs, 2, "hoja");
        else if (id[0] === "T") pintarTarjeta(cx, geo, +id.slice(1), e, imgs, "hoja");
        else if (id[0] === "Q") pintarFecha(cx, geo, +id.slice(1), e, "hoja");
        else if (id[0] === "K") pintarCostilla(cx, e, "hoja");
      });
    }
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: [...new Set(pg.map(q => q.nombre.split(" · ")[0]))].join(", ") });
  }
  return out;
}

export { HILO_MIN, FIG, CAJAS, MARCO };
