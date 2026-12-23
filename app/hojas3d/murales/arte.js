// arte.js — dibujo del mural completo y de cada hoja para imprimir, con su
// punto de conexión (franja, marcas o fichas), la hoja guía y la guía de colores.
// Todo en centímetros: quien llama escala el lienzo (k px por cm).

import { pintarItem, pintarPatron } from "../baules/arte.js?v=20261218";
import { pieMarca } from "../marca.js?v=20261218";
import { LADO, ARRIBA, SANGRE, lugarLetra, porcion } from "./geometria.js?v=20261222";
import { pintarFotoMural, pintarNumeros } from "./foto.js?v=20261222";
import { pintarDiseno } from "./disenos.js?v=20261222";

const TINTA = "#2a1d14", TINTA2 = "#7a6656";
const fuente = (tam, peso = 700) => peso + " " + tam + "px Manrope, Arial, sans-serif";
const cm = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",");
export const medidaTxt = (geo) => (geo.forma === "circulo" ? cm(geo.W) + " cm de diámetro" : cm(geo.W) + " × " + cm(geo.H) + " cm");

/** Texto con el lienzo en cm (se escala para que la letra sea precisa a cualquier tamaño). */
function txt(ctx, s, x, y, tam, { peso = 700, color = TINTA, al = "left", max = 0, familia = "", rot = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(tam / 100, tam / 100);
  ctx.font = familia ? peso + " 100px " + familia : fuente(100, peso);
  ctx.fillStyle = color; ctx.textAlign = al; ctx.textBaseline = "middle";
  const m = (max / tam) * 100;
  if (max && ctx.measureText(s).width > m) { while (s.length > 2 && ctx.measureText(s + "…").width > m) s = s.slice(0, -1); s += "…"; }
  ctx.fillText(s, 0, 0);
  const w = (ctx.measureText(s).width * tam) / 100;
  ctx.restore();
  return w;
}
function parrafo(ctx, s, x, y, ancho, tam, o = {}) {
  ctx.save(); ctx.font = fuente(100, o.peso || 500);
  const max = (ancho / tam) * 100, ls = []; let l = "";
  for (const p of s.split(" ")) { const q = l ? l + " " + p : p; if (l && ctx.measureText(q).width > max) { ls.push(l); l = p; } else l = q; }
  ls.push(l); ctx.restore();
  ls.forEach((q, i) => txt(ctx, q, x, y + tam * 0.6 + i * tam * 1.4, tam, { peso: 500, color: "#3a2a1e", ...o }));
  return y + ls.length * tam * 1.4;
}

/* ---------- mural ---------- */

export const vacia = (e, i) => !!(e.hojas && e.hojas[i] && e.hojas[i].vacia);

/** Fondo, foto o diseño (sin textos ni actividades) en la ventana v. */
export function pintarBase(ctx, e, geo, rec, imgs, v, k) {
  ctx.save();
  ctx.fillStyle = "#fff"; ctx.fillRect(v.x, v.y, v.w, v.h);
  if (geo.forma === "circulo") { if (geo.partes.some(p => vacia(e, p.i))) clipCirculo(ctx, e, geo); }
  else if (geo.partes.some(p => vacia(e, p.i))) {
    // Hojas por completar: solo se imprime una pista del dibujo junto a cada unión.
    const b = Math.min(geo.pw, geo.ph) * 0.075, S = 2;
    ctx.beginPath();
    for (const p of geo.partes) {
      const x0 = p.c ? p.x : p.x - S, y0 = p.r ? p.y : p.y - S, x1 = p.x + geo.pw + (p.der ? 0 : S), y1 = p.y + geo.ph + (p.aba ? 0 : S);
      if (!vacia(e, p.i)) { ctx.rect(x0, y0, x1 - x0, y1 - y0); continue; }
      if (p.izq) ctx.rect(p.x, p.y, b, geo.ph);
      if (p.der) ctx.rect(p.x + geo.pw - b, p.y, b, geo.ph);
      if (p.arr) ctx.rect(p.x, p.y, geo.pw, b);
      if (p.aba) ctx.rect(p.x, p.y + geo.ph - b, geo.pw, b);
    }
    ctx.clip();
  }
  if (e.base === "foto") {
    const f = e.foto;
    if (f.ajuste === "completa" && (f.estilo === "color" || f.estilo === "tenue")) pintarPatron(ctx, e.fondo, -1, -1, geo.W + 1, geo.H + 1);
    pintarFotoMural(ctx, f, f.img ? imgs.get(f.img) : null, rec, geo, v, k);
  } else if (e.base === "diseno") pintarDiseno(ctx, e.diseno, geo);
  else pintarPatron(ctx, e.fondo, -1, -1, geo.W + 1, geo.H + 1);
  ctx.restore();
}
export function pintarItems(ctx, e, geo, imgs, editor = false) { for (const it of e.items) pintarItem(ctx, it, { w: geo.W, h: geo.H }, imgs, editor); }

/** Lienzo con el mural completo; `ancho` y `alto` en px son el tope. */
export function lienzoMural(e, geo, rec, imgs, ancho, alto = ancho, entero = false) {
  const k = Math.min(ancho / geo.W, alto / geo.H), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(geo.W * k)); c.height = Math.max(1, Math.round(geo.H * k));
  const ctx = c.getContext("2d"); ctx.scale(k, k);
  if (geo.forma === "circulo" && !entero) { ctx.beginPath(); ctx.arc(geo.R, geo.R, geo.R, 0, Math.PI * 2); ctx.clip(); }
  pintarBase(ctx, e, geo, rec, imgs, { x: 0, y: 0, w: geo.W, h: geo.H }, k);
  pintarItems(ctx, e, geo, imgs);
  return c;
}

/* ---------- hoja para imprimir ---------- */

const camino = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
function nuevaHoja(pag, k) {
  const c = document.createElement("canvas"); c.width = Math.round(pag.w * k); c.height = Math.round(pag.h * k);
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

/** Letra de unión: discreta, en un círculo pequeño. */
function ficha(ctx, x, y, s, tam = 0.26) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.strokeStyle = "#8d7f72"; ctx.lineWidth = 0.018;
  ctx.beginPath(); ctx.arc(x, y, tam * 0.95, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  txt(ctx, s, x, y + tam * 0.05, s.length > 1 ? tam * 0.8 : tam, { al: "center", color: "#5a4b3f", peso: 800 });
}

/**
 * Hoja i del mural a k px por cm. Se recorta por la línea gris fina; las letras
 * quedan fuera del recorte o debajo de la hoja vecina, así no se ven en el mural.
 */
export function hojaMural(e, geo, rec, imgs, i, k, titulo) {
  if (geo.forma === "circulo") return hojaRedonda(e, geo, rec, imgs, i, k, titulo);
  const { pag, pw, ph, res } = geo, p = geo.partes[i], [c, ctx] = nuevaHoja(pag, k), S = SANGRE;
  const xs = p.poly.map(q => q[0]), ys = p.poly.map(q => q[1]), X0 = Math.min(...xs), Y0 = Math.min(...ys), X1 = Math.max(...xs), Y1 = Math.max(...ys);
  const v = { x: X0 - S, y: Y0 - S, w: X1 - X0 + 2 * S, h: Y1 - Y0 + 2 * S }, nombre = (e.hojas[i] && e.hojas[i].nombre) || "";
  ctx.scale(k, k);
  ctx.save();
  ctx.translate(LADO - p.x, ARRIBA - p.y);
  // Imagen: un poco más allá del corte (sangrado) para que no quede un filo blanco.
  ctx.save();
  if (geo.conexion === "puzzle") camino(ctx, p.poly); else { ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); }
  ctx.clip();
  pintarBase(ctx, e, geo, rec, imgs, v, k);
  pintarItems(ctx, e, geo, imgs);
  ctx.restore();
  const xr = p.x + pw, yb = p.y + ph;
  if (geo.conexion === "franja") {
    // La franja repite la imagen y se aclara hacia afuera: ahí va el pegante.
    const velo = (x, y, w, h, vert) => {
      const g = vert ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.22, "rgba(255,255,255,0.05)"); g.addColorStop(0.42, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0.88)");
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    };
    if (p.der) velo(xr, p.y - S, res + S, ph + (p.aba ? res : 0) + 2 * S, true);
    if (p.aba) velo(p.x - S, yb, pw + S + (p.der ? res : 0), res + S, false);
    ctx.save(); ctx.strokeStyle = "rgba(90,75,63,0.55)"; ctx.lineWidth = 0.015; ctx.setLineDash([0.12, 0.2]); ctx.beginPath();
    if (p.der) { ctx.moveTo(xr + 0.04, p.y); ctx.lineTo(xr + 0.04, yb); }
    if (p.aba) { ctx.moveTo(p.x, yb + 0.04); ctx.lineTo(xr, yb + 0.04); }
    ctx.stroke(); ctx.restore();
    const cola = "Hoja " + p.n + (nombre ? " · " + nombre : ""), O = { color: "#5a4b3f", al: "center" };
    if (p.der) {
      const x = xr + res * 0.68, y = p.y + ph / 2;
      ficha(ctx, x, y, p.der.letra);
      txt(ctx, "Pega aquí encima la hoja " + (p.der.b + 1), x, y + ph * 0.25, 0.25, { ...O, rot: Math.PI / 2, max: ph * 0.42 });
      txt(ctx, cola, x, y - ph * 0.25, 0.25, { ...O, rot: Math.PI / 2, max: ph * 0.42 });
    }
    if (p.aba) {
      const x = p.x + pw / 2, y = yb + res * 0.68;
      ficha(ctx, x, y, p.aba.letra);
      txt(ctx, "Pega aquí encima la hoja " + (p.aba.b + 1), x + pw * 0.25, y, 0.25, { ...O, max: pw * 0.42 });
      txt(ctx, cola, x - pw * 0.25, y, 0.25, { ...O, max: pw * 0.42 });
    }
  }
  if (geo.conexion === "marcas") {
    // Rayitas que cruzan la unión: al juntar las hojas, cada raya queda completa.
    ctx.save(); ctx.strokeStyle = "rgba(70,55,45,0.7)"; ctx.lineWidth = 0.02; ctx.beginPath();
    for (const f of [0.25, 0.75]) {
      const y = p.y + ph * f, x = p.x + pw * f, d = 0.16, a = 0.45;
      if (p.izq) { ctx.moveTo(p.x - a, y); ctx.lineTo(p.x + d, y); }
      if (p.der) { ctx.moveTo(xr - d, y); ctx.lineTo(xr + a, y); }
      if (p.arr) { ctx.moveTo(x, p.y - a); ctx.lineTo(x, p.y + d); }
      if (p.aba) { ctx.moveTo(x, yb - d); ctx.lineTo(x, yb + a); }
    }
    ctx.stroke(); ctx.restore();
  }
  // Línea de recorte.
  ctx.strokeStyle = "#a0958a"; ctx.lineWidth = 0.018; camino(ctx, p.poly); ctx.stroke();
  // Letras en el margen, junto al borde que se une.
  const fv = lugarLetra(geo, ph), fh = lugarLetra(geo, pw), fuera = geo.conexion !== "franja", q = 0.4;
  if (p.izq) ficha(ctx, p.x - q, p.y + ph * fv, p.izq.letra, 0.21);
  if (p.arr) ficha(ctx, p.x + pw * fh, p.y - q + 0.06, p.arr.letra, 0.21);
  if (fuera && p.der) ficha(ctx, xr + q, p.y + ph * fv, p.der.letra, 0.21);
  if (fuera && p.aba) ficha(ctx, p.x + pw * fh, yb + q - 0.06, p.aba.letra, 0.21);
  ctx.restore();
  datosHoja(ctx, k, e, geo, i, titulo, "fila " + (p.r + 1) + ", columna " + (p.c + 1));
  return c;
}

/** Datos de la hoja y pie, en el margen que se recorta. */
function datosHoja(ctx, k, e, geo, i, titulo, lugar) {
  const { pag } = geo, p = geo.partes[i], N = geo.partes.length, nombre = (e.hojas[i] && e.hojas[i].nombre) || "";
  const y = 0.62, a = txt(ctx, "Hoja " + p.n + " de " + N, LADO, y, 0.32, { peso: 800 });
  const resto = " · " + lugar + (nombre ? " · " + nombre : "") + (vacia(e, i) ? " · Completa el dibujo: sigue las líneas de los bordes" : "") + " · " + titulo;
  txt(ctx, resto, LADO + a, y, 0.25, { color: TINTA2, max: pag.w - 2 * LADO - a - 8.6 });
  const rx = pag.w - LADO - 5, ry = 0.72;
  ctx.strokeStyle = TINTA; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 5, ry);
  for (let j = 0; j <= 5; j++) { ctx.moveTo(rx + j, ry - (j % 5 ? 0.1 : 0.18)); ctx.lineTo(rx + j, ry); }
  ctx.stroke(); txt(ctx, "Esta regla debe medir 5 cm", rx - 0.15, ry - 0.08, 0.2, { color: TINTA2, al: "right" });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  pieMarca(ctx, k, pag);
}

/* ---------- hoja de un mural circular ---------- */

/** Clip del dibujo en un mural circular: hojas completas y pistas de las que quedan por completar. */
function clipCirculo(ctx, e, geo) {
  const { R } = geo, b = Math.max(1, Math.min(2.2, geo.menor * 0.1)), S = 2;
  const cerrar = (pts) => pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.beginPath();
  for (const p of geo.partes) {
    if (!vacia(e, p.i)) { cerrar(porcion(R, p, 0, 0, p.fuera.length ? 0 : S)); ctx.closePath(); continue; }
    const an = (r0, r1) => { cerrar(porcion(R, { ...p, r0, r1, entera: false })); ctx.closePath(); };
    if (p.dentro) an(p.r0, p.r0 + b);
    if (p.fuera.length) an(p.r1 - b, p.r1);
    // Lados rectos: banda de ancho b hacia adentro, en el mismo sentido de giro que lo demás.
    for (const [a, s] of [[p.a0, 1], [p.a1, -1]]) {
      if (p.entera) continue;
      const nx = -Math.sin(a) * s * b, ny = Math.cos(a) * s * b, q = (r) => [R + r * Math.cos(a), R + r * Math.sin(a)], A = q(p.r0), B = q(p.r1), P = [A, B, [B[0] + nx, B[1] + ny], [A[0] + nx, A[1] + ny]];
      cerrar(s > 0 ? P : P.reverse()); ctx.closePath();
    }
  }
  ctx.clip();
}

function hojaRedonda(e, geo, rec, imgs, i, k, titulo) {
  const { pag, R, res, conexion } = geo, p = geo.partes[i], [c, ctx] = nuevaHoja(pag, k), S = SANGRE, nombre = (e.hojas[i] && e.hojas[i].nombre) || "";
  const xs = p.poly.map(q => q[0]), ys = p.poly.map(q => q[1]), X0 = Math.min(...xs) - S, Y0 = Math.min(...ys) - S, v = { x: X0, y: Y0, w: Math.max(...xs) + S - X0, h: Math.max(...ys) + S - Y0 };
  ctx.scale(k, k); ctx.save(); ctx.translate(p.px, p.py); ctx.rotate(p.giro);
  ctx.save();
  if (conexion === "puzzle") camino(ctx, p.poly);
  else camino(ctx, porcion(R, { ...p, r0: Math.max(0, p.r0 - S) }, p.d0 + S, p.d1 + S, p.df + S));
  ctx.clip();
  pintarBase(ctx, e, geo, rec, imgs, v, k); pintarItems(ctx, e, geo, imgs);
  if (conexion === "franja") {
    const tono = (g) => { g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.22, "rgba(255,255,255,0.05)"); g.addColorStop(0.42, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0.88)"); return g; };
    for (const u of p.lados) if (u.a === i && !u.arco) {
      const [x, y, nx, ny] = u.en(0); ctx.save(); ctx.translate(x, y); ctx.transform(Math.cos(u.ang), Math.sin(u.ang), nx, ny, 0, 0);
      ctx.fillStyle = tono(ctx.createLinearGradient(0, 0, 0, res + S)); ctx.fillRect(-S, 0, u.L + res + 2 * S, res + S); ctx.restore();
    }
    if (p.df) { ctx.fillStyle = tono(ctx.createRadialGradient(R, R, p.r1, R, R, p.r1 + res + S)); ctx.beginPath(); ctx.arc(R, R, p.r1 + res + 2 * S, 0, Math.PI * 2); ctx.arc(R, R, p.r1, 0, Math.PI * 2, true); ctx.fill(); }
  }
  ctx.restore();
  // Textos y letras: siempre derechos (o lo más derechos posible) en la hoja.
  const recta = (x, y, s) => { ctx.save(); ctx.translate(x, y); ctx.rotate(-p.giro); ficha(ctx, 0, 0, s, 0.23); ctx.restore(); };
  const rotulo = (u, s, d, max) => { const [x, y, nx, ny] = u.en(s.en); let a = Math.atan2(ny, nx) + Math.PI / 2; if (Math.cos(a + p.giro) < -0.01) a += Math.PI; txt(ctx, s.t, x + nx * d, y + ny * d, 0.24, { color: "#5a4b3f", al: "center", rot: a, max }); };
  for (const u of p.lados) {
    const mia = u.a === i, s = mia ? 1 : -1, [x, y, nx, ny] = u.en(u.lugar);
    if (conexion === "franja" && mia) {
      recta(x + nx * res * 0.68, y + ny * res * 0.68, u.letra);
      const m = u.L / 2 - 0.7, ancho = Math.min(m, 4.4);
      rotulo(u, { en: u.L / 2 + 0.45 + ancho / 2, t: "Pega aquí encima la hoja " + (u.b + 1) }, res * 0.68, ancho);
      if (!u.arco) rotulo(u, { en: u.L / 2 - 0.45 - ancho / 2, t: "Hoja " + p.n + (nombre ? " · " + nombre : "") }, res * 0.68, ancho);
      ctx.save(); ctx.strokeStyle = "rgba(90,75,63,0.55)"; ctx.lineWidth = 0.015; ctx.setLineDash([0.12, 0.2]); ctx.beginPath();
      u.lin.forEach(([a, b], j) => { const q = u.en((u.L * j) / (u.lin.length - 1)), X = a + q[2] * 0.04, Y = b + q[3] * 0.04; j ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); ctx.restore();
    } else recta(x + nx * s * 0.42, y + ny * s * 0.42, u.letra);
    if (conexion === "marcas") {
      ctx.strokeStyle = "rgba(70,55,45,0.7)"; ctx.lineWidth = 0.02; ctx.beginPath();
      for (const f of [0.25, 0.75]) { const [a, b, ux, uy] = u.en(u.L * f); ctx.moveTo(a - ux * s * 0.16, b - uy * s * 0.16); ctx.lineTo(a + ux * s * 0.45, b + uy * s * 0.45); }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "#a0958a"; ctx.lineWidth = 0.018; camino(ctx, p.poly); ctx.stroke();
  ctx.restore();
  datosHoja(ctx, k, e, geo, i, titulo, geo.anillos.length > 1 ? (p.entera ? "centro" : "anillo " + (p.k + 1) + " desde el centro") : "porción " + (p.s + 1));
  return c;
}

/* ---------- hoja guía ---------- */

export function pasosDe(e, geo) {
  const redondo = geo.forma === "circulo", N = geo.partes.length, u = "Une las hojas en orden (1, 2, 3…) por la letra: ";
  return [
    "Imprime al 100 %, sin «ajustar a la página». La regla de cada hoja debe medir 5 cm.",
    "Reparte las hojas: cada una lleva su número arriba. Escríbelo también atrás, con lápiz, antes de recortar.",
    ...(e.hojas.some((h, i) => i < N && h && h.vacia) ? ["Algunas hojas vienen casi vacías: se dibujan continuando las líneas que asoman en los bordes."] : []),
    "Terminen de colorear o escribir antes de pegar. Pónganse de acuerdo en los colores que pasan de una hoja a otra.",
    redondo ? "Recorta por la línea gris, también los bordes curvos" + (geo.conexion === "franja" ? ". No cortes las franjas claras: ahí va el pegante." : geo.conexion === "puzzle" ? ", siguiendo las fichas." : ". Gira la hoja, no las tijeras.")
      : geo.conexion === "puzzle" ? "Recorta por la línea gris, siguiendo las fichas." : geo.conexion === "franja" ? "Recorta por la línea gris. No cortes las franjas claras de la derecha y de abajo: ahí va el pegante." : "Recorta las cuatro orillas por la línea gris, con regla.",
    geo.conexion === "franja" ? u + "pon pegante en la franja con la letra A y coloca encima la hoja vecina, justo hasta la línea punteada. Sigue con la B, la C…"
      : geo.conexion === "marcas" ? u + "junta borde con borde hasta que coincidan las rayitas y pega con cinta por detrás." : u + "encaja las fichas sobre una superficie plana y pega con cinta por detrás.",
    redondo ? (geo.anillos.length > 1 ? "Empiecen por el centro y completen cada anillo antes de pasar al de afuera." : "Peguen las porciones una tras otra, alrededor del centro, hasta cerrar el círculo.") + " Para que dure, péguenlo sobre papel kraft o cartulina."
      : "Armen primero cada fila, luego unan las filas. Para que dure, péguenlo sobre papel kraft o cartulina."
  ];
}

function encabezadoGuia(ctx, pag, titulo, sub) {
  txt(ctx, titulo, 1, 1.45, 0.8, { peso: 600, familia: "Fraunces, Georgia, serif", max: pag.w - 2 });
  txt(ctx, sub, 1, 2.2, 0.3, { color: TINTA2, max: pag.w - 2 });
}

/** El mural en pequeño, con el número de cada hoja y las letras de unión. */
function planoMural(ctx, e, geo, foto, x, y, w, h) {
  const s = Math.min(w / geo.W, h / geo.H), W = geo.W * s, H = geo.H * s, X = x + (w - W) / 2;
  ctx.drawImage(foto, X, y, W, H);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 0.07;
  const lin = () => { ctx.beginPath(); for (const u of geo.uniones) u.lin.forEach(([a, b], i) => (i ? ctx.lineTo(X + a * s, y + b * s) : ctx.moveTo(X + a * s, y + b * s))); ctx.stroke(); };
  lin(); ctx.strokeStyle = "#5a4b3f"; ctx.lineWidth = 0.025; lin(); ctx.beginPath(); if (geo.forma === "circulo") ctx.arc(X + W / 2, y + H / 2, W / 2, 0, Math.PI * 2); else ctx.rect(X, y, W, H); ctx.stroke();
  const t = Math.max(0.28, Math.min(0.6, geo.menor * s * 0.26));
  for (const p of geo.partes) {
    const cx = X + p.cx * s, cy = y + p.cy * s;
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.beginPath(); ctx.arc(cx, cy, t * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#c2621f"; ctx.lineWidth = 0.04; ctx.stroke();
    txt(ctx, String(p.n), cx, cy + t * 0.05, t, { al: "center", peso: 800 });
  }
  for (const u of geo.uniones) ficha(ctx, X + u.mx * s, y + u.my * s, u.letra, Math.min(0.2, t * 0.45));
  return y + H;
}

export function hojaGuia(e, geo, rec, imgs, k, titulo) {
  const { pag } = geo, [c, ctx] = nuevaHoja(pag, k), ac = pag.w > pag.h, N = geo.partes.length;
  ctx.scale(k, k);
  encabezadoGuia(ctx, pag, titulo, (geo.forma === "circulo" ? "Mural circular de " + N + " hojas" + (geo.anillos.length > 1 ? " · del centro hacia afuera: " + geo.anillos.join(" + ") : "") : "Mural de " + N + " hojas · " + geo.cols + " de ancho × " + geo.filas + " de alto") + " · armado mide " + medidaTxt(geo));
  const x1 = 1, w1 = ac ? pag.w * 0.5 - 1.4 : pag.w - 2, foto = lienzoMural(e, geo, rec, imgs, w1 * k, pag.h * k);
  const nombres = geo.partes.map(p => (e.hojas[p.i] && e.hojas[p.i].nombre) || "");
  const cols = ac ? 2 : 3, altoNombres = 0.9 + Math.ceil(N / cols) * 0.52;
  let y = planoMural(ctx, e, geo, foto, x1, 2.8, w1, ac ? pag.h - 4.4 - altoNombres : pag.h * (N > 12 ? 0.35 : 0.4)) + 0.5;
  // Quién hace cada hoja (con renglón para escribirlo a mano).
  txt(ctx, "Quién hace cada hoja", x1, y + 0.2, 0.34, { peso: 800 }); y += 0.75;
  const cw = w1 / cols, porCol = Math.ceil(N / cols);
  geo.partes.forEach((p, i) => {
    const xx = x1 + Math.floor(i / porCol) * cw, yy = y + (i % porCol) * 0.52;
    const a = txt(ctx, p.n + ".", xx, yy, 0.28, { peso: 800, color: "#c2621f" });
    if (nombres[i]) txt(ctx, nombres[i], xx + a + 0.12, yy, 0.28, { peso: 600, max: cw - a - 0.4 });
    else { ctx.strokeStyle = "#c9bdb0"; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(xx + 0.65, yy + 0.14); ctx.lineTo(xx + cw - 0.4, yy + 0.14); ctx.stroke(); }
  });
  const x2 = ac ? pag.w * 0.5 + 0.4 : 1, w2 = ac ? pag.w * 0.5 - 1.4 : pag.w - 2;
  let yp = ac ? 2.8 : y + porCol * 0.52 + 0.25;
  txt(ctx, "Cómo armarlo", x2, yp + 0.2, 0.4, { peso: 800 }); yp += 0.7;
  pasosDe(e, geo).forEach((s, i) => {
    ctx.fillStyle = "#c2621f"; ctx.beginPath(); ctx.arc(x2 + 0.26, yp + 0.2, 0.25, 0, Math.PI * 2); ctx.fill();
    txt(ctx, String(i + 1), x2 + 0.26, yp + 0.215, 0.28, { al: "center", color: "#fff", peso: 800 });
    yp = parrafo(ctx, s, x2 + 0.75, yp, w2 - 0.75, 0.3) + 0.16;
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  pieMarca(ctx, k, pag);
  return c;
}

/** Guía de colores para «colorear por números»: el resultado y el color de cada número. */
export function hojaColores(e, geo, rec, k, titulo) {
  const { pag } = geo, [c, ctx] = nuevaHoja(pag, k), n = rec.paleta.length;
  ctx.scale(k, k);
  encabezadoGuia(ctx, pag, titulo, "Guía de colores: pinta cada zona con el color de su número");
  const cols = Math.min(n, pag.w > pag.h ? 8 : 6), cw = (pag.w - 2) / cols, filas = Math.ceil(n / cols), alto = filas * 1.9, y0 = pag.h - 1.6 - alto;
  const s = Math.min((pag.w - 2) / geo.W, (y0 - 3.2) / geo.H);
  ctx.save(); ctx.translate((pag.w - geo.W * s) / 2, 2.8); ctx.scale(s, s);
  ctx.beginPath(); if (geo.forma === "circulo") ctx.arc(geo.R, geo.R, geo.R, 0, Math.PI * 2); else ctx.rect(0, 0, geo.W, geo.H); ctx.clip();
  pintarNumeros(ctx, rec, { x: 0, y: 0, w: geo.W, h: geo.H }, { conColor: true, geo, color: "#5a4b3f", grosor: 0.4 });
  ctx.restore();
  rec.paleta.forEach((q, i) => {
    const x = 1 + (i % cols) * cw, y = y0 + Math.floor(i / cols) * 1.9;
    ctx.fillStyle = q.color; ctx.strokeStyle = "#5a4b3f"; ctx.lineWidth = 0.025;
    ctx.beginPath(); ctx.rect(x + 0.1, y, cw - 0.2, 1.1); ctx.fill(); ctx.stroke();
    txt(ctx, String(q.n), x + cw / 2, y + 1.4, 0.4, { al: "center", peso: 800 });
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  pieMarca(ctx, k, pag);
  return c;
}
