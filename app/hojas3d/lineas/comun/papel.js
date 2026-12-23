// papel.js — dibujo en mm y hojas carta (100 %) comunes a los diseños de
// líneas de tiempo: colores, texto que cabe en una caja, líneas de corte,
// doblez, monte, valle, pegante y sitio; encabezado con regla de 50 mm, hoja de
// instrucciones y acomodo de piezas en hojas (MaxRects, con giro de 90°).

import { pieMarca } from "../../marca.js?v=20261218";
import { cajaDe } from "./formas.js?v=20261218";

export const CARTA = { w: 215.9, h: 279.4 };
const HOJA_CM = { w: 21.59, h: 27.94 };
export const ROJO = "#dd1111", AZUL = "#1557c0", MORADO = "#8a2bb8", AMARILLO = "rgba(244,213,141,0.55)", VERDE = "#2a8f4f", SITIO = "rgba(155,211,180,0.55)", GRIS = "#777777";
export const F_TITULO = "Fraunces, Georgia, serif", F_TEXTO = "Manrope, Arial, sans-serif";
export const MARGEN = 8, ARRIBA = 23, ABAJO = 270.5;
export const ANCHO_UTIL = CARTA.w - 2 * MARGEN;

/* ---------- colores ---------- */

export const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
function rgb(h) { h = esHex(h) ? h : "#cccccc"; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
export function luz(h) {
  const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const OSCURA = "#2a1d14", CLARA = "#fffaf3";
export const tintaSobre = (h) => (luz(h) > 0.33 ? OSCURA : CLARA);
export function mezclar(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
/** Color con que se imprime (blanco si se pidió «sin colores»). */
export const colorDe = (e, modo, c, d = "#f6c453") => (modo === "hoja" && e.sinColor ? "#ffffff" : esHex(c) ? c : d);
export const tintaDe = (e, modo, fondo) => (modo === "hoja" && e.sinColor ? OSCURA : tintaSobre(fondo));
export const fantasmaDe = (tinta) => (tinta === OSCURA ? "rgba(42,29,20,0.34)" : "rgba(255,250,243,0.55)");

/* ---------- trazos ---------- */

export function trazar(ctx, pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
export function rectRedondo(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0) { ctx.rect(x, y, w, h); return; }
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}
const linea = (ctx, color, ancho, guiones, dibujar) => { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.setLineDash(guiones); ctx.lineCap = "butt"; ctx.beginPath(); dibujar(); ctx.stroke(); ctx.restore(); };
export const corte = (ctx, dibujar) => linea(ctx, ROJO, 0.3, [], dibujar);
export const doblez = (ctx, dibujar) => linea(ctx, AZUL, 0.35, [2, 1.2], dibujar);
export const monte = (ctx, dibujar) => linea(ctx, AZUL, 0.4, [4, 1, 0.8, 1], dibujar);
export const valle = (ctx, dibujar) => linea(ctx, MORADO, 0.4, [1.6, 1.2], dibujar);
export const guia = (ctx, dibujar) => linea(ctx, VERDE, 0.25, [1, 1], dibujar);
export const gris = (ctx, dibujar) => linea(ctx, GRIS, 0.25, [], dibujar);
export function relleno(ctx, color, dibujar) { ctx.save(); ctx.fillStyle = color; ctx.beginPath(); dibujar(); ctx.fill(); ctx.restore(); }
export const segmento = (ctx, a, b) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };

/* ---------- texto ---------- */

export function envolver(ctx, texto, ancho) {
  const out = [];
  for (const p of String(texto).split("\n")) {
    const pal = p.split(/\s+/).filter(Boolean);
    if (!pal.length) { out.push(""); continue; }
    let act = "";
    for (const w of pal) {
      const prueba = act ? act + " " + w : w;
      if (!act || ctx.measureText(prueba).width <= ancho) act = prueba;
      else { out.push(act); act = w; }
    }
    out.push(act);
  }
  while (out.length > 1 && out[out.length - 1] === "") out.pop();
  return out;
}

/** Escribe `texto` dentro del rectángulo r (mm) con el mayor tamaño que quepa. */
export function textoEnCaja(ctx, texto, r, { max = 5, min = 2, fuente = F_TEXTO, peso = 700, lineas = 2, color = OSCURA, inter = 1.16, alinear = "center" } = {}) {
  texto = String(texto || "").trim();
  if (!texto || !r || r.w <= 0 || r.h <= 0) return;
  let tam = max, ls = [];
  const fuenteDe = (t) => peso + " " + t.toFixed(2) + "px " + fuente;
  for (; tam >= min - 1e-9; tam -= 0.2) {
    ctx.font = fuenteDe(tam);
    ls = envolver(ctx, texto, r.w);
    if (ls.length <= lineas && ls.length * tam * inter <= r.h + 1e-6 && ls.every(l => ctx.measureText(l).width <= r.w + 1e-6)) break;
  }
  if (tam < min - 1e-9) {
    tam = min; ctx.font = fuenteDe(tam);
    ls = envolver(ctx, texto, r.w);
    const caben = Math.max(1, Math.min(lineas, Math.floor(r.h / (tam * inter))));
    if (ls.length > caben) {
      ls = ls.slice(0, caben);
      let u = ls[caben - 1];
      while (u.length > 1 && ctx.measureText(u + "…").width > r.w) u = u.slice(0, -1);
      ls[caben - 1] = u + "…";
    }
  }
  ctx.save();
  ctx.fillStyle = color; ctx.textBaseline = "middle"; ctx.textAlign = alinear;
  const x = alinear === "left" ? r.x : alinear === "right" ? r.x + r.w : r.x + r.w / 2;
  const alto = ls.length * tam * inter;
  ls.forEach((l, i) => ctx.fillText(l, x, r.y + (r.h - alto) / 2 + tam * inter * (i + 0.5)));
  ctx.restore();
}

export function texto(ctx, s, x, y, tam, { peso = 700, color = "#222", fuente = F_TEXTO, alinear = "center", base = "middle", giro = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y); if (giro) ctx.rotate(giro);
  ctx.font = peso + " " + tam + "px " + fuente; ctx.fillStyle = color; ctx.textAlign = alinear; ctx.textBaseline = base;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}

/* ---------- imágenes ---------- */

export const imagenDe = (imgs, id) => { const i = id && imgs && imgs.get(id); return i && (i.naturalWidth || i.width) ? i : null; };
/** Imagen que cubre el polígono (object-fit: cover). */
export function imagenCubre(ctx, img, poly) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const c = cajaDe(poly), esc = Math.max(c.w / iw, c.h / ih);
  ctx.save(); ctx.beginPath(); trazar(ctx, poly); ctx.clip();
  ctx.drawImage(img, c.x0 + (c.w - iw * esc) / 2, c.y0 + (c.h - ih * esc) / 2, iw * esc, ih * esc);
  ctx.restore();
}
export const rectPoly = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];

/**
 * Contenido de un hecho dentro de `poly` (la parte que se ve): foto, texto o
 * espacio para dibujar en el medio; fecha arriba y título abajo (bandas que
 * caben en la forma). opciones: { fecha: false } para no escribir la fecha.
 */
/** Bandas de fecha (arriba) y título (abajo) dentro de `poly`. */
export function bandasHecho(poly, { fecha = true, tam = 1 } = {}) {
  const c = cajaDe(poly), cx = (c.x0 + c.x1) / 2;
  const hf = fecha ? Math.min(9 * tam, c.h * 0.2) : 0, ht = Math.min(11 * tam, c.h * 0.26);
  // En formas con puntas (estrella, casa…) la banda baja (fecha) o sube
  // (título) hasta encontrar un ancho útil; sin pasarse de la mitad.
  const minW = Math.min(18, c.w * 0.42), paso = Math.max(0.5, c.h / 80);
  const buscar = (y, h, dir, limite) => {
    let mejor = null;
    for (let yy = y; dir > 0 ? yy <= limite : yy >= limite; yy += dir * paso) {
      const b = bandaDeAlto(poly, yy, h, cx);
      if (b && b.w >= minW) return b;
      if (b && (!mejor || b.w > mejor.w)) mejor = b;
    }
    return mejor || bandaDeAlto(poly, y, h, cx);
  };
  const medio = c.y0 + c.h / 2;
  const bF = fecha ? buscar(c.y0 + c.h * 0.03, hf, 1, medio - hf) : null;
  const bT = buscar(c.y1 - c.h * 0.03 - ht, ht, -1, Math.max(medio, bF ? bF.y + bF.h + 2 : medio));
  return { fecha: bF, titulo: bT };
}

export function pintarHecho(ctx, poly, d, imgs, { tinta, color, modo, fecha = true, tam = 1 }) {
  const c = cajaDe(poly), cx = (c.x0 + c.x1) / 2;
  const vacio = (s) => !String(s || "").trim();
  const fantasma = modo === "editor" ? fantasmaDe(tinta) : null;
  const { fecha: bF, titulo: bT } = bandasHecho(poly, { fecha, tam });
  const modoC = d.centro || "imagen", img = imagenDe(imgs, d.img);
  ctx.save(); ctx.beginPath(); trazar(ctx, poly); ctx.clip();
  if (modoC === "imagen" && img) {
    imagenCubre(ctx, img, poly);
    const banda = (b) => { if (!b) return; ctx.save(); ctx.globalAlpha = 0.84; ctx.fillStyle = color; ctx.fillRect(c.x0, b.y - 0.4, c.w, b.h + 0.8); ctx.restore(); };
    if (!vacio(d.fecha)) banda(bF);
    if (!vacio(d.titulo)) banda(bT);
  } else {
    const y0 = bF ? bF.y + bF.h + 0.6 : c.y0 + 2, y1 = bT ? bT.y - 0.6 : c.y1 - 2;
    const medio = bandaDeAlto(poly, y0, Math.max(0, y1 - y0), cx);
    if (medio && medio.h >= 3) {
      if (modoC === "texto") {
        if (!vacio(d.texto)) textoEnCaja(ctx, d.texto, medio, { max: 3.6 * tam, min: 1.6, peso: 600, lineas: 16, color: tinta, inter: 1.22 });
        else if (fantasma) textoEnCaja(ctx, "Escribe el texto en el panel", medio, { max: 3, min: 1.6, peso: 600, lineas: 4, color: fantasma });
      } else if (modoC === "dibujo" || modo === "editor") {
        ctx.save(); ctx.beginPath(); rectRedondo(ctx, medio.x + 0.5, medio.y, medio.w - 1, medio.h, 1.5);
        ctx.fillStyle = tinta === OSCURA ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.16)"; ctx.fill();
        ctx.strokeStyle = tinta === OSCURA ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.6)"; ctx.lineWidth = 0.3; ctx.setLineDash([1.4, 1]); ctx.stroke();
        ctx.restore();
        textoEnCaja(ctx, modoC === "dibujo" ? "Dibuja aquí" : "Foto", { x: medio.x, y: medio.y + medio.h / 2 - 2.5, w: medio.w, h: 5 }, { max: 3, min: 1.5, peso: 700, lineas: 1, color: tinta === OSCURA ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.65)" });
      }
    }
  }
  if (bF) {
    if (!vacio(d.fecha)) textoEnCaja(ctx, d.fecha, bF, { max: 8 * tam, min: 2.2, fuente: F_TITULO, peso: 700, lineas: 1, color: tinta });
    else if (fantasma) textoEnCaja(ctx, "Fecha", bF, { max: 4.5 * tam, min: 2, fuente: F_TITULO, peso: 600, lineas: 1, color: fantasma });
  }
  if (bT) {
    if (!vacio(d.titulo)) textoEnCaja(ctx, d.titulo, bT, { max: 4.4 * tam, min: 1.7, peso: 800, lineas: 2, color: tinta });
    else if (fantasma) textoEnCaja(ctx, "Título del hecho", bT, { max: 3.4 * tam, min: 1.6, peso: 700, lineas: 2, color: fantasma });
  }
  ctx.restore();
  return { fecha: bF, titulo: bT };
}
function bandaDeAlto(poly, y, h, cx) {
  if (h <= 0.5) return null;
  // Se achica un poco a los lados para que el texto no toque el borde.
  const b = bandaDeAltoExacta(poly, y, h, cx);
  return b && { x: b.x + 1, y: b.y, w: Math.max(0, b.w - 2), h: b.h };
}
function bandaDeAltoExacta(poly, y, h, cx) {
  let izq = -Infinity, der = Infinity;
  for (let k = 0; k <= 6; k++) {
    const yy = y + h * k / 6, xs = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > yy) !== (yj > yy)) xs.push((xj - xi) * (yy - yi) / (yj - yi) + xi);
    }
    xs.sort((a, b) => a - b);
    let t = null;
    for (let q = 0; q + 1 < xs.length; q += 2) if (xs[q] <= cx && cx <= xs[q + 1]) t = [xs[q], xs[q + 1]];
    if (!t) return null;
    izq = Math.max(izq, t[0]); der = Math.min(der, t[1]);
  }
  return der - izq > 2 ? { x: izq, y, w: der - izq, h } : null;
}

/* ---------- hojas ---------- */

export function nuevaHoja(k) {
  const c = document.createElement("canvas");
  c.width = Math.round(CARTA.w * k); c.height = Math.round(CARTA.h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.scale(k, k);
  return [c, ctx];
}
export function cerrarHoja(c, ctx, k) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  pieMarca(ctx, k * 10, HOJA_CM);
}
export function recortar(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 3 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

const LEYENDAS = {
  corte: ["Cortar", (ctx, x, y) => corte(ctx, () => segmento(ctx, [x, y], [x + 8, y]))],
  doblez: ["Doblar", (ctx, x, y) => doblez(ctx, () => segmento(ctx, [x, y], [x + 8, y]))],
  monte: ["Monte", (ctx, x, y) => monte(ctx, () => segmento(ctx, [x, y], [x + 8, y]))],
  valle: ["Valle", (ctx, x, y) => valle(ctx, () => segmento(ctx, [x, y], [x + 8, y]))],
  pegante: ["Pegante", (ctx, x, y) => relleno(ctx, AMARILLO, () => ctx.rect(x, y - 1.8, 8, 3.6))],
  sitio: ["Sitio de tarjeta", (ctx, x, y) => relleno(ctx, SITIO, () => ctx.rect(x, y - 1.8, 8, 3.6))],
  guia: ["Guía: no doblar", (ctx, x, y) => gris(ctx, () => segmento(ctx, [x, y], [x + 8, y]))]
};

/** Encabezado compacto: título, hoja n de m, convenciones y regla de 50 mm. */
export function encabezado(ctx, titulo, n, total, tipos = ["corte", "doblez", "pegante"]) {
  ctx.save();
  ctx.font = "800 4px " + F_TEXTO; ctx.fillStyle = OSCURA; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillText(recortar(ctx, "Crea+ · " + titulo, ANCHO_UTIL - 30), MARGEN, 12);
  ctx.font = "700 3px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, CARTA.w - MARGEN, 12);
  let x = MARGEN; const y = 18;
  for (const t of tipos) {
    const [nombre, muestra] = LEYENDAS[t];
    muestra(ctx, x, y);
    ctx.save(); ctx.font = "700 2.5px " + F_TEXTO; ctx.fillStyle = "#4a3a2e"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(nombre, x + 10, y); const w = ctx.measureText(nombre).width; ctx.restore();
    x += 10 + w + 5;
  }
  const rx = CARTA.w - MARGEN - 50, ry = 19.5;
  ctx.strokeStyle = OSCURA; ctx.lineWidth = 0.25; ctx.beginPath();
  ctx.moveTo(rx, ry); ctx.lineTo(rx + 50, ry);
  for (let i = 0; i <= 50; i += 5) { ctx.moveTo(rx + i, ry); ctx.lineTo(rx + i, ry - (i % 10 ? 1 : 1.8)); }
  ctx.stroke();
  ctx.font = "700 2.2px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
  ctx.fillText("Esta línea debe medir 5 cm", rx - 1.5, ry + 0.4);
  ctx.fillStyle = "#e9e1d8"; ctx.fillRect(MARGEN, 21.6, ANCHO_UTIL, 0.25);
  ctx.restore();
}

export function parrafo(ctx, s, x, y, ancho, tam = 3.2, color = "#3a2a1e", peso = 500) {
  ctx.save();
  ctx.fillStyle = color; ctx.font = peso + " " + tam + "px " + F_TEXTO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  let yy = y;
  for (const l of envolver(ctx, s, ancho)) { ctx.fillText(l, x, yy); yy += tam * 1.42; }
  ctx.restore();
  return yy;
}

/** Hoja de instrucciones: título, datos, foto del 3D y pasos numerados. */
export function hojaInstrucciones({ titulo, datos, foto, pasos, k, n, total }) {
  const [c, ctx] = nuevaHoja(k);
  ctx.fillStyle = OSCURA; ctx.font = "600 7.5px " + F_TITULO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  ctx.fillText(recortar(ctx, titulo, ANCHO_UTIL - 30), MARGEN + 2, 10);
  ctx.font = "700 3px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, CARTA.w - MARGEN, 11);
  let y = parrafo(ctx, datos, MARGEN + 2, 21, ANCHO_UTIL - 4, 3, "#7a6656", 700) + 3;
  if (foto) {
    const fw = Math.min(ANCHO_UTIL - 4, 150), fh = Math.min(fw * foto.height / foto.width, 86), fw2 = fh * foto.width / foto.height;
    ctx.fillStyle = "#f5efe7"; ctx.beginPath(); rectRedondo(ctx, MARGEN + 2, y, ANCHO_UTIL - 4, fh + 4, 3); ctx.fill();
    ctx.drawImage(foto, MARGEN + 2 + (ANCHO_UTIL - 4 - fw2) / 2, y + 2, fw2, fh);
    y += fh + 9;
  }
  ctx.fillStyle = OSCURA; ctx.font = "800 4.4px " + F_TEXTO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  ctx.fillText("Cómo armarla", MARGEN + 2, y); y += 7.5;
  const tam = pasos.join(" ").length > 1500 ? 2.85 : 3.1;
  pasos.forEach((p, i) => {
    ctx.save();
    ctx.fillStyle = "#c2621f"; ctx.beginPath(); ctx.arc(MARGEN + 5, y + 2.1, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 2.9px " + F_TEXTO; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(i + 1), MARGEN + 5, y + 2.2);
    ctx.restore();
    y = parrafo(ctx, p, MARGEN + 10.5, y, ANCHO_UTIL - 12.5, tam) + 1.8;
  });
  cerrarHoja(c, ctx, k);
  return c;
}

/* ---------- acomodo de piezas ---------- */

const ETQ = 5, SEP = 3.5;

/**
 * Acomoda piezas rectangulares en hojas carta (MaxRects, mejor lado corto).
 * piezas: [{ id, w, h, rotable, nombre }] en mm. Devuelve páginas:
 * [[{ id, x, y, w, h, giro }]] (x, y = esquina de la pieza ya girada; el
 * rótulo va encima, en los 5 mm de arriba).
 */
export function acomodar(piezas) {
  const X0 = MARGEN, Y0 = ARRIBA, W = ANCHO_UTIL + SEP, H = ABAJO - ARRIBA + SEP;
  const paginas = [];
  const nueva = () => ({ libres: [{ x: X0, y: Y0, w: W, h: H }], puestas: [] });
  const intentar = (pg, w, h) => {
    let mejor = null;
    for (const l of pg.libres) {
      if (w <= l.w + 1e-6 && h <= l.h + 1e-6) {
        const corto = Math.min(l.w - w, l.h - h), largo = Math.max(l.w - w, l.h - h);
        const s = l.y * 1000 + l.x;   // de arriba hacia abajo, de izquierda a derecha
        if (!mejor || s < mejor.s - 1e-6 || (Math.abs(s - mejor.s) < 1e-6 && corto < mejor.corto)) mejor = { x: l.x, y: l.y, s, corto, largo };
      }
    }
    return mejor;
  };
  const ocupar = (pg, r) => {
    const sal = [];
    for (const l of pg.libres) {
      if (r.x >= l.x + l.w || r.x + r.w <= l.x || r.y >= l.y + l.h || r.y + r.h <= l.y) { sal.push(l); continue; }
      if (r.x > l.x) sal.push({ x: l.x, y: l.y, w: r.x - l.x, h: l.h });
      if (r.x + r.w < l.x + l.w) sal.push({ x: r.x + r.w, y: l.y, w: l.x + l.w - r.x - r.w, h: l.h });
      if (r.y > l.y) sal.push({ x: l.x, y: l.y, w: l.w, h: r.y - l.y });
      if (r.y + r.h < l.y + l.h) sal.push({ x: l.x, y: r.y + r.h, w: l.w, h: l.y + l.h - r.y - r.h });
    }
    const contiene = (b, a) => a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9;
    pg.libres = sal.filter((a, i) => a.w > 1 && a.h > 1 && !sal.some((b, j) => j !== i && contiene(b, a) && (!contiene(a, b) || j < i)));
  };
  for (const p of piezas) {
    const opciones = [[p.w, p.h, 0]];
    if (p.rotable) opciones.push([p.h, p.w, 1]);
    let puesto = null;
    for (const pg of paginas) {
      for (const [w, h, giro] of opciones) {
        const r = intentar(pg, w + SEP, h + ETQ + SEP);
        if (r && (!puesto || r.s < puesto.r.s - 1e-6)) puesto = { pg, r, w, h, giro };
      }
      if (puesto) break;
    }
    if (!puesto) {
      const pg = nueva(); paginas.push(pg);
      for (const [w, h, giro] of opciones) {
        const r = intentar(pg, w + SEP, h + ETQ + SEP);
        if (r && (!puesto || r.s < puesto.r.s - 1e-6)) puesto = { pg, r, w, h, giro };
      }
      if (!puesto) { puesto = { pg, r: { x: X0, y: Y0 }, w: p.w, h: p.h, giro: 0 }; }
    }
    ocupar(puesto.pg, { x: puesto.r.x, y: puesto.r.y, w: puesto.w + SEP, h: puesto.h + ETQ + SEP });
    puesto.pg.puestas.push({ id: p.id, nombre: p.nombre, x: puesto.r.x, y: puesto.r.y + ETQ, w: puesto.w, h: puesto.h, giro: puesto.giro });
  }
  return paginas.map(p => p.puestas);
}

/** Dibuja una pieza acomodada: `pintar(ctx)` dibuja en mm con origen en su esquina (sin girar). */
export function ponerPieza(ctx, q, wOriginal, pintar) {
  ctx.save();
  ctx.translate(q.x, q.y);
  if (q.giro) { ctx.translate(q.w, 0); ctx.rotate(Math.PI / 2); }
  pintar(ctx);
  ctx.restore();
  if (q.nombre) {
    ctx.save(); ctx.font = "800 2.7px " + F_TEXTO; ctx.fillStyle = "#4a3a2e"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText(recortar(ctx, q.nombre, Math.max(24, q.w)), q.x, q.y - 1.3); ctx.restore();
  }
}
