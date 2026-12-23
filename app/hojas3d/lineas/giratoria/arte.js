// arte.js — «Línea de tiempo giratoria»: dibujo de las piezas (editor, 3D e
// impresión) y hojas del PDF (carta al 100 %).
//
// Todo se dibuja en mm. Capas de impresión del modelo: corte (rojo #d11),
// doblez (azul punteado #1557c0) y pegante (amarillo #f4d58d al 45 %). Las
// guías de las zonas editables (verde) solo se ven en el editor.

import { CENTRO, HUECO, ALCANCE, pasoDe, cajaDe, distanciaPoligonos } from "./geometria.js?v=20261218";
import { BASE } from "./datos.js?v=20261218";
import { distancia } from "../../popup3d/mascara.js";
import { pieMarca } from "../../marca.js?v=20261218";

export const CARTA = { w: 215.9, h: 279.4 };            // mm
const HOJA_CM = { w: 21.59, h: 27.94 };
const ROJO = "#dd1111", AZUL = "#1557c0", AMARILLO = "rgba(244,213,141,0.45)", VERDE = "#2a8f4f", GRIS = "#777777";
const F_TITULO = "Fraunces, Georgia, serif", F_TEXTO = "Manrope, Arial, sans-serif";
export const B_ANCHO = BASE.ancho, B_ALTO = BASE.alto, EJE = BASE.eje, ZONA_TITULO = BASE.zona_titulo;

/* ---------- colores y texto ---------- */

const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
function rgb(h) { h = esHex(h) ? h : "#cccccc"; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
export function luz(h) {
  const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Tinta que se lee sobre un color. */
export const tintaSobre = (h) => (luz(h) > 0.33 ? "#2a1d14" : "#fffaf3");
export function mezclar(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export function trazar(ctx, pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function envolver(ctx, texto, ancho) {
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

/** Escribe `texto` dentro del rectángulo r (mm), con el mayor tamaño que quepa. */
export function textoEnCaja(ctx, texto, r, { max = 5, min = 2, fuente = F_TEXTO, peso = 700, lineas = 2, color = "#2a1d14", inter = 1.16, alinear = "center" } = {}) {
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

function texto(ctx, s, x, y, tam, { peso = 700, color = "#222", fuente = F_TEXTO, alinear = "center", base = "middle" } = {}) {
  ctx.save();
  ctx.font = peso + " " + tam + "px " + fuente; ctx.fillStyle = color; ctx.textAlign = alinear; ctx.textBaseline = base;
  ctx.fillText(s, x, y);
  ctx.restore();
}

function lineaCorte(ctx, dibujar) { ctx.save(); ctx.strokeStyle = ROJO; ctx.lineWidth = 0.3; ctx.setLineDash([]); ctx.beginPath(); dibujar(); ctx.stroke(); ctx.restore(); }
function lineaDoblez(ctx, a, b) { ctx.save(); ctx.strokeStyle = AZUL; ctx.lineWidth = 0.35; ctx.setLineDash([2, 1.2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.restore(); }
function guia(ctx, dibujar) { ctx.save(); ctx.strokeStyle = VERDE; ctx.lineWidth = 0.25; ctx.setLineDash([1, 1]); ctx.beginPath(); dibujar(); ctx.stroke(); ctx.restore(); }

/** Imagen que cubre el polígono (como object-fit: cover). */
function imagenCubre(ctx, img, poly, caja) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const c = caja || cajaDe(poly), esc = Math.max(c.w / iw, c.h / ih);
  ctx.save(); ctx.beginPath(); trazar(ctx, poly); ctx.clip();
  ctx.drawImage(img, c.x0 + (c.w - iw * esc) / 2, c.y0 + (c.h - ih * esc) / 2, iw * esc, ih * esc);
  ctx.restore();
}

/* ---------- fichas ---------- */

export const imagenDe = (imgs, id) => { const i = id && imgs && imgs.get(id); return i && (i.naturalWidth || i.width) ? i : null; };
const colorImpreso = (e, modo, c) => (modo === "hoja" && e.sinColor ? "#ffffff" : c);

/**
 * Dibuja la ficha i en mm (origen en el eje). modo: "editor" (con guías),
 * "3d" (sin líneas) u "hoja" (corte, doblez y pegante; sin guías).
 */
export function pintarFicha(ctx, geo, i, e, imgs, modo) {
  const f = geo.fichas[i], d = (e.fichas && e.fichas[i]) || {};
  const color = colorImpreso(e, modo, esHex(d.color) ? d.color : "#f6c453");
  const tinta = modo === "hoja" && e.sinColor ? "#2a1d14" : tintaSobre(color);
  const imp = modo === "hoja";
  ctx.save();
  // Papel de la ficha (con el agujero y la ranura en blanco).
  ctx.beginPath(); trazar(ctx, f.contorno);
  if (modo !== "3d") {
    ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2);
    if (f.ranura) trazar(ctx, f.ranura.contorno);
  }
  ctx.fillStyle = color; ctx.fill("evenodd");

  ctx.save();
  ctx.beginPath(); trazar(ctx, f.contorno); ctx.clip();
  // Marco suave por dentro del borde.
  if (!(imp && e.sinColor)) {
    ctx.beginPath(); trazar(ctx, f.forma);
    ctx.strokeStyle = luz(color) > 0.33 ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.22)"; ctx.lineWidth = 2.2; ctx.stroke();
  }
  const z = f.zonas || {};
  const vacio = (s) => !String(s || "").trim();
  const fantasma = modo === "editor" ? (tinta === "#2a1d14" ? "rgba(42,29,20,0.32)" : "rgba(255,250,243,0.5)") : null;
  const fecha = (r, max) => {
    if (!vacio(d.fecha)) textoEnCaja(ctx, d.fecha, r, { max, min: 2.6, fuente: F_TITULO, peso: 700, lineas: 1, color: tinta });
    else if (fantasma) textoEnCaja(ctx, "Fecha", r, { max: Math.min(max, 5), min: 2, fuente: F_TITULO, peso: 600, lineas: 1, color: fantasma });
  };
  const titulo = (r) => {
    if (!vacio(d.titulo)) textoEnCaja(ctx, d.titulo, r, { max: 4.2, min: 1.9, peso: 800, lineas: 2, color: tinta });
    else if (fantasma) textoEnCaja(ctx, "Título del hecho", r, { max: 3.4, min: 1.8, peso: 700, lineas: 2, color: fantasma });
  };
  const centro = (zona) => {
    const modoC = d.centro || "imagen", img = imagenDe(imgs, d.img);
    if (modoC === "texto") {
      if (!vacio(d.texto)) textoEnCaja(ctx, d.texto, zona.rect, { max: 3.6, min: 1.7, peso: 600, lineas: 14, color: tinta, inter: 1.22 });
      else if (fantasma) textoEnCaja(ctx, "Escribe el texto en el panel", zona.rect, { max: 3, min: 1.8, peso: 600, lineas: 4, color: fantasma });
      return;
    }
    if (modoC === "imagen" && img) {
      imagenCubre(ctx, img, zona.poly);
      ctx.save(); ctx.beginPath(); trazar(ctx, zona.poly); ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 0.6; ctx.stroke(); ctx.restore();
      return;
    }
    if (modoC === "dibujo" || (modoC === "imagen" && modo === "editor")) {
      ctx.save(); ctx.beginPath(); trazar(ctx, zona.poly);
      ctx.fillStyle = tinta === "#2a1d14" ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.16)"; ctx.fill();
      ctx.strokeStyle = tinta === "#2a1d14" ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.6)"; ctx.lineWidth = 0.35; ctx.setLineDash([1.4, 1]); ctx.stroke();
      ctx.restore();
      const r = zona.rect;
      textoEnCaja(ctx, modoC === "dibujo" ? "Dibuja aquí" : "Foto", { x: r.x, y: r.y + r.h / 2 - 2.5, w: r.w, h: 5 }, { max: 3, min: 1.8, peso: 700, lineas: 1, color: tinta === "#2a1d14" ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.65)" });
    }
  };
  if (z.unica) {
    // Una sola zona: la foto la llena; fecha arriba y título abajo; el texto o el dibujo, en medio.
    const r = z.unica.rect, hf = Math.min(8, r.h * 0.2), ht = Math.min(9, r.h * 0.24);
    const rf = { x: r.x, y: r.y, w: r.w, h: hf }, rt = { x: r.x, y: r.y + r.h - ht, w: r.w, h: ht };
    const medio = { x: r.x, y: r.y + hf + 0.5, w: r.w, h: r.h - hf - ht - 1 };
    const modoC = d.centro || "imagen", conFoto = modoC === "imagen" && imagenDe(imgs, d.img);
    if (conFoto || modoC === "imagen") centro(z.unica);
    else if (medio.h >= 4) {
      const c2 = { x0: medio.x, y0: medio.y, x1: medio.x + medio.w, y1: medio.y + medio.h };
      centro({ rect: medio, poly: [[c2.x0, c2.y0], [c2.x1, c2.y0], [c2.x1, c2.y1], [c2.x0, c2.y1]] });
    }
    const banda = (rr) => { if (conFoto) { ctx.save(); ctx.globalAlpha = 0.82; ctx.fillStyle = color; ctx.fillRect(rr.x - 1, rr.y, rr.w + 2, rr.h); ctx.restore(); } };
    banda(rf); fecha(rf, 6); banda(rt); titulo(rt);
  } else {
    if (z.imagen) centro(z.imagen);
    if (z.fecha) fecha(z.fecha.rect, 7);
    if (z.titulo) titulo(z.titulo.rect);
  }
  ctx.restore();

  // Centro de la ficha: nombre (queda tapado al armar) y pegante de la tapa en H1.
  if (modo !== "3d") {
    if (i === 0 && imp) {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.arc(0, 0, 19.5, 0, Math.PI * 2, true);
      ctx.fillStyle = AMARILLO; ctx.fill(); ctx.restore();
      texto(ctx, "PEGAR T1", 0, -25.5, 2.4, { peso: 800, color: "#5a4636" });
    }
    texto(ctx, f.id, 22, 0.2, 3.4, { peso: 800, color: imp && e.sinColor ? "#5a4636" : tinta === "#2a1d14" ? "rgba(42,29,20,0.6)" : "rgba(255,250,243,0.75)" });
  }
  if (modo === "editor") {
    guia(ctx, () => { for (const k of ["fecha", "imagen", "titulo", "unica"]) if (z[k]) trazar(ctx, z[k].poly); });
    ctx.save(); ctx.strokeStyle = "rgba(194,98,31,0.55)"; ctx.lineWidth = 0.3; ctx.setLineDash([2.5, 1.5]);
    ctx.beginPath(); trazar(ctx, geo.envolvente); ctx.stroke(); ctx.restore();
  }
  if (modo !== "3d") {
    const fuerte = imp;
    ctx.save(); if (!fuerte) ctx.globalAlpha = 0.55;
    lineaCorte(ctx, () => {
      trazar(ctx, f.contorno);
      ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2);
      if (f.ranura) trazar(ctx, f.ranura.contorno);
      if (f.lengueta) { const c = f.lengueta.corte; ctx.moveTo(c[0][0], c[0][1]); for (let k = 1; k < c.length; k++) ctx.lineTo(c[k][0], c[k][1]); }
    });
    if (f.lengueta) lineaDoblez(ctx, f.lengueta.bisagra[0], f.lengueta.bisagra[1]);
    ctx.restore();
  }
  ctx.restore();
}

/** Lienzo de la ficha a k px por mm. Devuelve { c, caja } (caja en mm, con margen). */
export function lienzoFicha(geo, i, e, imgs, k, modo) {
  const b = geo.fichas[i].caja, m = 1;
  const caja = { x0: b.x0 - m, y0: b.y0 - m, w: b.w + 2 * m, h: b.h + 2 * m };
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(caja.w * k)); c.height = Math.max(2, Math.round(caja.h * k));
  const ctx = c.getContext("2d");
  if (modo === "3d") { ctx.fillStyle = esHex(e.fichas[i] && e.fichas[i].color) ? e.fichas[i].color : "#f6c453"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.setTransform(c.width / caja.w, 0, 0, c.height / caja.h, -caja.x0 * c.width / caja.w, -caja.y0 * c.height / caja.h);
  pintarFicha(ctx, geo, i, e, imgs, modo);
  return { c, caja };
}

/* ---------- base (B1), respaldo (B2), tapa (T1), arandela (R1) ---------- */

function rectRedondo(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}

/** Base B1 en mm (origen: su esquina superior izquierda). */
export function pintarBase(ctx, geo, e, modo) {
  const imp = modo === "hoja", color = colorImpreso(e, modo, esHex(e.colorBase) ? e.colorBase : "#f6efe4");
  const tinta = imp && e.sinColor ? "#2a1d14" : tintaSobre(color);
  const suave = tinta === "#2a1d14" ? "rgba(42,29,20,0.5)" : "rgba(255,250,243,0.6)";
  ctx.save();
  ctx.beginPath(); rectRedondo(ctx, 0, 0, B_ANCHO, B_ALTO, 3); ctx.fillStyle = color; ctx.fill();
  ctx.save(); ctx.translate(EJE[0], EJE[1]);
  // Disco suave detrás de las fichas y escala.
  if (!(imp && e.sinColor)) {
    ctx.beginPath(); ctx.arc(0, 0, 97.5, 0, Math.PI * 2);
    ctx.fillStyle = luz(color) > 0.33 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.08)"; ctx.fill();
  }
  ctx.strokeStyle = imp ? GRIS : suave; ctx.lineWidth = 0.25;
  ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 93.5, 0, Math.PI * 2); ctx.stroke();
  const paso = pasoDe(geo.N), marcas = Math.round(360 / (paso / 6));
  ctx.beginPath();
  for (let k = 0; k < marcas; k++) {
    const a = k * 360 / marcas * Math.PI / 180, s = Math.sin(a), c = -Math.cos(a);
    ctx.moveTo(93.5 * s, 93.5 * c); ctx.lineTo(96 * s, 96 * c);
  }
  ctx.stroke();
  for (let k = 1; k < geo.N; k++) {
    const a = k * paso * Math.PI / 180;
    texto(ctx, String(k), 88 * Math.sin(a), -88 * Math.cos(a), 3.4, { peso: 700, color: imp ? "#222" : suave });
  }
  if (imp) {
    // Pegante de la última ficha: solo la parte ancha (forma reducida 3 mm, sin el centro).
    zonaPegarForma(ctx, geo.fichas[geo.N - 1].forma);
    texto(ctx, "Pegar aquí H" + geo.N, 0, -64, 3.4, { peso: 700, color: "#222" });
    texto(ctx, "(solo la parte ancha, no el centro)", 0, -59, 2.8, { peso: 600, color: "#222" });
    lineaCorte(ctx, () => { ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2); });
  } else {
    ctx.beginPath(); ctx.arc(0, 0, HUECO, 0, Math.PI * 2); ctx.fillStyle = "rgba(42,29,20,0.55)"; ctx.fill();
  }
  ctx.restore();
  // Título de la línea de tiempo.
  const z = ZONA_TITULO, rt = { x: z.x + 3, y: z.y + 1.5, w: z.ancho - 6, h: z.alto - 3 };
  const tt = String(e.titulo || "").trim();
  const colorT = esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
  if (tt) textoEnCaja(ctx, tt, rt, { max: 10, min: 4, fuente: F_TITULO, peso: 700, lineas: 2, color: colorT });
  else if (modo === "editor") textoEnCaja(ctx, "TÍTULO DE LA LÍNEA DE TIEMPO", rt, { max: 5, min: 3, peso: 800, lineas: 1, color: VERDE });
  if (modo === "editor") guia(ctx, () => rectRedondo(ctx, z.x, z.y, z.ancho, z.alto, 2));
  if (imp) lineaCorte(ctx, () => rectRedondo(ctx, 0, 0, B_ANCHO, B_ALTO, 3));
  ctx.restore();
}

/** Pegante sobre B1 para la ficha fija: la forma reducida 3 mm, fuera del radio 37. */
function zonaPegarForma(ctx, forma) {
  const t = ctx.getTransform(), k = Math.hypot(t.a, t.b) || 1, R = ALCANCE + 2;
  const off = document.createElement("canvas");
  off.width = off.height = Math.ceil(2 * R * k);
  const o = off.getContext("2d");
  o.setTransform(k, 0, 0, k, R * k, R * k);
  o.beginPath(); trazar(o, forma); o.fillStyle = "#f4d58d"; o.fill();
  o.globalCompositeOperation = "destination-out";
  o.lineWidth = 6; o.lineJoin = "round"; o.stroke();
  o.beginPath(); o.arc(0, 0, CENTRO + 3, 0, Math.PI * 2); o.fill();
  ctx.save(); ctx.globalAlpha = 0.45; ctx.drawImage(off, -R, -R, 2 * R, 2 * R); ctx.restore();
}

/** Respaldo B2 (solo se imprime). */
export function pintarRespaldo(ctx) {
  ctx.save();
  ctx.beginPath(); rectRedondo(ctx, 0, 0, B_ANCHO, B_ALTO, 3); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.beginPath(); ctx.rect(4, 4, B_ANCHO - 8, B_ALTO - 8); ctx.moveTo(EJE[0] + 22, EJE[1]); ctx.arc(EJE[0], EJE[1], 22, 0, Math.PI * 2);
  ctx.fillStyle = AMARILLO; ctx.fill("evenodd");
  ctx.translate(EJE[0], EJE[1]);
  ctx.strokeStyle = GRIS; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
  texto(ctx, "SIN PEGANTE", 0, -2, 3, { peso: 800 });
  texto(ctx, "aquí quedan las", 0, 3, 2.6, { peso: 600 });
  texto(ctx, "patas del broche", 0, 7, 2.6, { peso: 600 });
  ctx.translate(-EJE[0], -EJE[1]);
  texto(ctx, "B2 · RESPALDO", B_ANCHO / 2, 170, 5, { peso: 800 });
  texto(ctx, "Se pega detrás de B1 al final", B_ANCHO / 2, 178, 3.2, { peso: 600 });
  lineaCorte(ctx, () => rectRedondo(ctx, 0, 0, B_ANCHO, B_ALTO, 3));
  ctx.restore();
}

/** Tapa T1 en mm (origen: su centro). */
export function pintarTapa(ctx, geo, e, modo) {
  const imp = modo === "hoja", color = colorImpreso(e, modo, esHex(e.colorTapa) ? e.colorTapa : "#c2621f");
  const tinta = imp && e.sinColor ? "#2a1d14" : tintaSobre(color);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, CENTRO, 0, Math.PI * 2);
  if (modo !== "3d") { ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2); }
  ctx.fillStyle = color; ctx.fill("evenodd");
  if (!(imp && e.sinColor)) {
    ctx.strokeStyle = tinta === "#2a1d14" ? "rgba(42,29,20,0.35)" : "rgba(255,250,243,0.45)"; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.stroke();
  }
  const tema = String(e.tema || "").trim();
  const rt = { x: -20, y: -23, w: 40, h: 17 };
  if (tema) textoEnCaja(ctx, tema, rt, { max: 6.5, min: 2.4, fuente: F_TITULO, peso: 700, lineas: 3, color: tinta });
  else if (modo === "editor") textoEnCaja(ctx, "TEMA", rt, { max: 4.2, min: 3, peso: 800, lineas: 1, color: VERDE });
  // Flecha: se gira hacia la izquierda para abrir.
  ctx.save();
  ctx.strokeStyle = tinta; ctx.fillStyle = tinta; ctx.globalAlpha = 0.7; ctx.lineWidth = 0.8; ctx.lineCap = "round";
  const a0 = 55 * Math.PI / 180, a1 = 125 * Math.PI / 180, r = 18;
  ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
  const px = r * Math.cos(a0), py = r * Math.sin(a0), tx = Math.sin(a0), ty = -Math.cos(a0);
  ctx.beginPath(); ctx.moveTo(px + tx * 2.6, py + ty * 2.6); ctx.lineTo(px - ty * 1.5, py + tx * 1.5); ctx.lineTo(px + ty * 1.5, py - tx * 1.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (modo === "editor") guia(ctx, () => { ctx.moveTo(30, 0); ctx.arc(0, 0, 30, 0, Math.PI * 2); });
  if (imp) lineaCorte(ctx, () => { ctx.moveTo(CENTRO, 0); ctx.arc(0, 0, CENTRO, 0, Math.PI * 2); ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2); });
  ctx.restore();
}

export function pintarArandela(ctx) {
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2);
  ctx.fillStyle = "#fff"; ctx.fill("evenodd");
  lineaCorte(ctx, () => { ctx.moveTo(9, 0); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.moveTo(HUECO, 0); ctx.arc(0, 0, HUECO, 0, Math.PI * 2); });
  ctx.restore();
}

/** Lienzo de la base a k px por mm. */
export function lienzoBase(geo, e, k, modo) {
  const c = document.createElement("canvas");
  c.width = Math.round(B_ANCHO * k); c.height = Math.round(B_ALTO * k);
  const ctx = c.getContext("2d");
  ctx.scale(k, k);
  pintarBase(ctx, geo, e, modo);
  return c;
}
/** Lienzo de la tapa a k px por mm (cuadrado de 2 × 34 mm). */
export function lienzoTapa(geo, e, k, modo) {
  const c = document.createElement("canvas");
  c.width = c.height = Math.round(2 * CENTRO * k);
  const ctx = c.getContext("2d");
  if (modo === "3d") { ctx.fillStyle = esHex(e.colorTapa) ? e.colorTapa : "#c2621f"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.setTransform(c.width / (2 * CENTRO), 0, 0, c.height / (2 * CENTRO), c.width / 2, c.height / 2);
  pintarTapa(ctx, geo, e, modo);
  return c;
}

/* ---------- hojas para imprimir ---------- */

const MARGEN = 8, ARRIBA = 23, ABAJO = 270.5, SEP = 3;
const ANCHO_UTIL = CARTA.w - 2 * MARGEN;

function nuevaHoja(k) {
  const c = document.createElement("canvas");
  c.width = Math.round(CARTA.w * k); c.height = Math.round(CARTA.h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.scale(k, k);
  return [c, ctx];
}
function cerrarHoja(c, ctx, k) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  pieMarca(ctx, k * 10, HOJA_CM);
}

function recortar(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 3 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

/** Encabezado compacto: título, hoja n de m, convenciones y regla de 50 mm. */
function encabezado(ctx, titulo, n, total) {
  ctx.save();
  ctx.font = "800 4px " + F_TEXTO; ctx.fillStyle = "#2a1d14"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillText(recortar(ctx, "Crea+ · " + titulo, ANCHO_UTIL - 30), MARGEN, 12);
  ctx.font = "700 3px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, CARTA.w - MARGEN, 12);
  // Convenciones.
  let x = MARGEN; const y = 18;
  const rotulo = (s) => { ctx.save(); ctx.font = "700 2.6px " + F_TEXTO; ctx.fillStyle = "#4a3a2e"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x + 10, y); const w = ctx.measureText(s).width; ctx.restore(); x += 10 + w + 6; };
  lineaCorte(ctx, () => { ctx.moveTo(x, y); ctx.lineTo(x + 8, y); }); rotulo("Cortar");
  lineaDoblez(ctx, [x, y], [x + 8, y]); rotulo("Doblar hacia atrás");
  ctx.fillStyle = AMARILLO; ctx.fillRect(x, y - 1.8, 8, 3.6); rotulo("Pegante");
  // Regla de control: 50 mm.
  const rx = CARTA.w - MARGEN - 50, ry = 19.5;
  ctx.strokeStyle = "#2a1d14"; ctx.lineWidth = 0.25; ctx.beginPath();
  ctx.moveTo(rx, ry); ctx.lineTo(rx + 50, ry);
  for (let i = 0; i <= 50; i += 5) { ctx.moveTo(rx + i, ry); ctx.lineTo(rx + i, ry - (i % 10 ? 1 : 1.8)); }
  ctx.stroke();
  ctx.font = "700 2.2px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
  ctx.fillText("Esta línea debe medir 5 cm", rx - 1.5, ry + 0.4);
  ctx.fillStyle = "#e9e1d8"; ctx.fillRect(MARGEN, 21.6, ANCHO_UTIL, 0.25);
  ctx.restore();
}

/** Contorno de la ficha girado 180° si va invertida, y movido a (x, y). */
const ubicar = (pts, x, y, inv) => pts.map(([a, b]) => (inv ? [x - a, y - b] : [x + a, y + b]));

/**
 * Acomoda las fichas en hojas: una fila derecha y otra invertida, corrida
 * media columna, para que los centros encajen entre sí.
 */
export function acomodarFichas(geo) {
  const fs = geo.fichas;
  const media = Math.max(...fs.map(f => Math.max(-f.caja.x0, f.caja.x1)));
  const arriba = Math.max(...fs.map(f => -f.caja.y0)), abajo = Math.max(...fs.map(f => f.caja.y1));
  const p = 2 * media + SEP;
  const c1 = Math.max(1, Math.floor((ANCHO_UTIL - 2 * media) / p) + 1);
  const c2 = Math.max(0, Math.floor((ANCHO_UTIL - 2 * media - p / 2) / p) + 1);
  const alto = ABAJO - ARRIBA;
  // Distancia vertical mínima entre ejes de las dos filas (con las fichas más grandes).
  const ref = fs.reduce((a, f) => (f.caja.w * f.caja.h > a.caja.w * a.caja.h ? f : a), fs[0]);
  const choca = (D) => {
    for (const [dx] of [[p / 2], [-p / 2]]) {
      if (distanciaPoligonos(ubicar(ref.contorno, 0, 0, false), ubicar(ref.contorno, dx, D, true)) < SEP) return true;
    }
    return false;
  };
  let lo = 0, hi = arriba + abajo + SEP + 2;
  for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (choca(m)) lo = m; else hi = m; }
  // Con formas distintas se comprueban las fichas reales; si algo choca, se separan más las filas.
  for (let D = hi + 0.3; c2 > 0 && arriba + D + arriba <= alto; D += 2) {
    const puestos = [];
    for (let j = 0; j < Math.max(c1, c2); j++) {
      if (j < c1) puestos.push({ x: MARGEN + media + j * p, y: ARRIBA + arriba, inv: false });
      if (j < c2) puestos.push({ x: MARGEN + media + p / 2 + j * p, y: ARRIBA + arriba + D, inv: true });
    }
    const paginas = [];
    fs.forEach((f, i) => {
      const n = Math.floor(i / puestos.length), q = puestos[i % puestos.length];
      if (!paginas[n]) paginas[n] = [];
      paginas[n].push({ i, ...q, contorno: ubicar(f.contorno, q.x, q.y, q.inv) });
    });
    const bien = paginas.every(pg => pg.every((a, ia) => pg.every((b, ib) => ib <= ia || distanciaPoligonos(a.contorno, b.contorno) >= SEP - 0.05)));
    if (bien) return paginas;
  }
  const solos = [];
  fs.forEach((f, i) => {
    const n = Math.floor(i / c1), q = { x: MARGEN + media + (i % c1) * p, y: ARRIBA + arriba, inv: false };
    if (!solos[n]) solos[n] = [];
    solos[n].push({ i, ...q, contorno: ubicar(f.contorno, q.x, q.y, false) });
  });
  return solos;
}

/**
 * Busca dónde poner un círculo de radio r (con su rótulo encima) sin tocar las
 * fichas ni otros círculos: mapa de distancias a 2 px por mm.
 */
function hueco(obstaculos, circulos, r) {
  const R = 2, W = Math.ceil(CARTA.w * R), H = Math.ceil(CARTA.h * R);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.scale(R, R); ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.rect(0, 0, CARTA.w, CARTA.h); ctx.rect(MARGEN, ARRIBA, ANCHO_UTIL, ABAJO - ARRIBA); ctx.fill("evenodd");
  for (const pts of obstaculos) { ctx.beginPath(); trazar(ctx, pts); ctx.fill(); }
  for (const q of circulos) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.rect(q.x - 22, q.y - q.r - 6, 44, 6); ctx.fill(); }
  const datos = ctx.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = datos[i * 4 + 3] > 0 ? 1 : 0;
  const d = distancia(m, W, H);
  const libre = (x, y) => { const px = Math.round(x * R), py = Math.round(y * R); return px >= 0 && py >= 0 && px < W && py < H ? d[py * W + px] / R : 0; };
  for (let y = ARRIBA + r + 6; y <= ABAJO - r; y += 1) {
    for (let x = MARGEN + r; x <= CARTA.w - MARGEN - r; x += 1) {
      if (libre(x, y) < r + SEP) continue;
      const yr = y - r - 3;
      if (libre(x - 16, yr) < 2.5 || libre(x, yr) < 2.5 || libre(x + 16, yr) < 2.5) continue;
      return { x, y, r };
    }
  }
  return null;
}

function rotuloPieza(ctx, s, x, y) {
  ctx.save(); ctx.font = "800 2.8px " + F_TEXTO; ctx.fillStyle = "#4a3a2e"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y); ctx.restore();
}

/** Pasos de armado. */
export function pasosDe(geo) {
  const N = geo.N;
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina o papel grueso (150 a 220 g), un broche mariposa (encuadernador) de cabeza ancha, pegante en barra, tijeras y un bisturí (pide ayuda a un adulto).",
    "Recorta todas las piezas por las líneas rojas. También recorta el agujero del centro y las ranuras curvas. En cada lengüeta corta solo sus tres lados rojos: la línea azul no se corta.",
    "Dobla cada lengüeta hacia atrás por la línea azul.",
    "Pega H" + N + " sobre la base B1, en la zona amarilla: solo la parte ancha, nunca el centro. Su agujero debe quedar justo sobre el de B1.",
    "Pon H" + (N - 1) + " encima de H" + N + " con los agujeros alineados y mete su lengüeta por la ranura curva de H" + N + ": la lengüeta queda por debajo. Repite con cada ficha, de H" + (N - 2) + " hasta H1.",
    "Pega la tapa T1 sobre el centro de H1 (zona amarilla «PEGAR T1»), con los agujeros alineados.",
    "Atraviesa T1, todas las fichas y B1 con el broche. Por detrás pon la arandela R1 y abre las patas del broche sobre ella.",
    "Pega el respaldo B2 detrás de B1: pegante en la zona amarilla, nunca en el círculo del centro (ahí quedan las patas del broche).",
    "Para usarla: gira la ficha de arriba (H1) hacia la izquierda. Arrastra a las demás y aparece un hecho nuevo cada vez. Para cerrarla, gírala hacia la derecha."
  ];
}

function parrafo(ctx, s, x, y, ancho, tam = 3.2, color = "#3a2a1e", peso = 500) {
  ctx.save();
  ctx.fillStyle = color; ctx.font = peso + " " + tam + "px " + F_TEXTO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  let yy = y;
  for (const l of envolver(ctx, s, ancho)) { ctx.fillText(l, x, yy); yy += tam * 1.42; }
  ctx.restore();
  return yy;
}

function hojaInstrucciones(geo, titulo, foto, k, n, total) {
  const [c, ctx] = nuevaHoja(k);
  ctx.fillStyle = "#2a1d14"; ctx.font = "600 7.5px " + F_TITULO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  ctx.fillText(recortar(ctx, titulo, ANCHO_UTIL - 30), MARGEN + 2, 10);
  ctx.font = "700 3px " + F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, CARTA.w - MARGEN, 11);
  const t = geo.tabla;
  let y = parrafo(ctx, "Línea de tiempo giratoria · " + geo.N + " fichas (giran " + Math.round(geo.paso) + "° cada una)" + (t ? " · ficha estándar de " + String(t.ficha_estandar[0]).replace(".", ",") + " × " + String(t.ficha_estandar[1]).replace(".", ",") + " mm" : "") + " · base de 19,5 × 24,5 cm", MARGEN + 2, 21, ANCHO_UTIL - 4, 3, "#7a6656", 700) + 3;
  if (foto) {
    const fw = Math.min(ANCHO_UTIL - 4, 150), fh = Math.min(fw * foto.height / foto.width, 92), fw2 = fh * foto.width / foto.height;
    ctx.fillStyle = "#f5efe7"; ctx.beginPath(); rectRedondo(ctx, MARGEN + 2, y, ANCHO_UTIL - 4, fh + 4, 3); ctx.fill();
    ctx.drawImage(foto, MARGEN + 2 + (ANCHO_UTIL - 4 - fw2) / 2, y + 2, fw2, fh);
    y += fh + 9;
  }
  ctx.fillStyle = "#2a1d14"; ctx.font = "800 4.4px " + F_TEXTO; ctx.textBaseline = "top"; ctx.textAlign = "left";
  ctx.fillText("Cómo armarla", MARGEN + 2, y); y += 7.5;
  pasosDe(geo).forEach((p, i) => {
    ctx.save();
    ctx.fillStyle = "#c2621f"; ctx.beginPath(); ctx.arc(MARGEN + 5, y + 2.2, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 3px " + F_TEXTO; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(i + 1), MARGEN + 5, y + 2.3);
    ctx.restore();
    y = parrafo(ctx, p, MARGEN + 10.5, y, ANCHO_UTIL - 12.5, 3.15) + 2;
  });
  return { c, ctx, y };
}

/** Plan de las hojas (se calcula una vez por modelo): fichas por hoja y dónde van T1 y R1. */
const PLANES = new WeakMap();
export function planHojas(geo) {
  if (PLANES.has(geo)) return PLANES.get(geo);
  const paginas = acomodarFichas(geo);
  let lugarT = null, lugarR = null, pagT = -1;
  for (let n = paginas.length - 1; n >= 0 && !lugarT; n--) {
    const obs = paginas[n].map(q => q.contorno);
    const t = hueco(obs, [], CENTRO);
    if (!t) continue;
    const r = hueco(obs, [t], 9);
    if (r) { lugarT = t; lugarR = r; pagT = n; }
  }
  const plan = { paginas, lugarT, lugarR, pagT, extra: !lugarT };
  PLANES.set(geo, plan);
  return plan;
}

/** Número de hojas sin dibujarlas (para la pestaña). */
export const contarHojas = (geo, instrucciones) => { const p = planHojas(geo); return (instrucciones ? 1 : 0) + 2 + p.paginas.length + (p.extra ? 1 : 0); };

/**
 * Hojas del PDF a k px por mm: instrucciones (opcional), B1, B2, fichas, y la
 * tapa con la arandela donde quepan. Devuelve [{ c, leyenda }].
 */
export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const { paginas, lugarT, lugarR, pagT, extra } = planHojas(geo);
  const total = contarHojas(geo, instrucciones);
  const out = [];
  let n = 0;
  const tapaYArandela = (ctx, t, r) => {
    ctx.save(); ctx.translate(t.x, t.y); pintarTapa(ctx, geo, e, "hoja"); ctx.restore();
    rotuloPieza(ctx, "T1 · Tapa (va pegada sobre H1)", t.x, t.y - CENTRO - 2);
    ctx.save(); ctx.translate(r.x, r.y); pintarArandela(ctx); ctx.restore();
    rotuloPieza(ctx, "R1 · Arandela", r.x, r.y - 11);
  };
  if (instrucciones) {
    const ins = hojaInstrucciones(geo, titulo, foto, k, ++n, total);
    cerrarHoja(ins.c, ins.ctx, k);
    out.push({ c: ins.c, leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  }
  for (const [pieza, nombre] of [["B1", "Base B1 (19,5 × 24,5 cm), con el título"], ["B2", "Respaldo B2 (19,5 × 24,5 cm)"]]) {
    const [c, ctx] = nuevaHoja(k);
    encabezado(ctx, titulo, ++n, total);
    ctx.save(); ctx.translate((CARTA.w - B_ANCHO) / 2, ARRIBA + 0.5);
    if (pieza === "B1") pintarBase(ctx, geo, e, "hoja"); else pintarRespaldo(ctx);
    ctx.restore();
    cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: nombre });
  }
  paginas.forEach((pg, pi) => {
    const [c, ctx] = nuevaHoja(k);
    encabezado(ctx, titulo, ++n, total);
    for (const q of pg) {
      ctx.save(); ctx.translate(q.x, q.y); if (q.inv) ctx.rotate(Math.PI);
      pintarFicha(ctx, geo, q.i, e, imgs, "hoja");
      ctx.restore();
    }
    const conTapa = pi === pagT;
    if (conTapa) tapaYArandela(ctx, lugarT, lugarR);
    cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: "Fichas " + pg.map(q => geo.fichas[q.i].id).join(", ") + (conTapa ? " · tapa T1 y arandela R1" : "") });
  });
  if (extra) {
    const [c, ctx] = nuevaHoja(k);
    encabezado(ctx, titulo, ++n, total);
    tapaYArandela(ctx, { x: MARGEN + 6 + CENTRO, y: ARRIBA + 8 + CENTRO }, { x: MARGEN + 6 + 2 * CENTRO + 24, y: ARRIBA + 8 + CENTRO });
    cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: "Tapa T1 y arandela R1" });
  }
  return out;
}

