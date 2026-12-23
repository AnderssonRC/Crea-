// geometria.js — «Murales Grupales»: cómo se reparte el mural en hojas y cómo
// se une cada hoja con sus vecinas. Todo en centímetros.
//
// El mural mide W × H (origen arriba a la izquierda). Cada hoja muestra una
// parte de pw × ph. Las hojas se pegan en orden (1, 2, 3…): cada una va ENCIMA
// de la franja de la anterior, así que solo sobresale papel a la derecha y abajo.

import { HOJAS } from "../popup3d/piezas.js";

/** Márgenes de la hoja que no se usan (la impresora no llega al borde; ahí van datos y pie). */
export const LADO = 0.7, ARRIBA = 1.3, ABAJO = 1.05, SANGRE = 0.15;

export const CONEXIONES = {
  franja: { nombre: "Franja", reserva: 1.2, desc: "Una franja angosta en un borde de cada hoja queda escondida debajo de la vecina. La imagen continúa bajo la franja: si se pega un poco corrida, no se ve una línea blanca." },
  marcas: { nombre: "Marcas", reserva: 0, desc: "Las hojas se recortan al ras, se juntan borde con borde y se pegan con cinta por detrás. Unas marcas pequeñas ayudan a alinearlas." },
  puzzle: { nombre: "Rompecabezas", reserva: 1.4, desc: "Los bordes se recortan como fichas y encajan. Se pega con cinta por detrás." }
};

export const MIN_HOJAS = 4, MAX_HOJAS = 24;
/** Cantidades posibles: siempre en par. */
export const CANTIDADES = Array.from({ length: (MAX_HOJAS - MIN_HOJAS) / 2 + 1 }, (_, i) => MIN_HOJAS + i * 2);

/** Distribuciones [columnas, filas] de n hojas (tiras de una sola fila, hasta 12). */
export function distribuciones(n) {
  const out = [];
  for (let c = 1; c <= n; c++) if (n % c === 0) { const f = n / c; if ((c === 1 || f === 1) && n > 12) continue; out.push([c, f]); }
  return out.sort((a, b) => Math.abs(Math.log(a[0] / a[1])) - Math.abs(Math.log(b[0] / b[1])));
}

/** Letra de la unión número i: A…Z, AA, BB… */
export const letra = (i) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[i % 26].repeat(1 + Math.floor(i / 26));

export function hojaDe(e) {
  const h = HOJAS[e.hoja] || HOJAS.carta;
  return e.giro === "h" ? { nombre: h.nombre, w: h.h, h: h.w } : { nombre: h.nombre, w: h.w, h: h.h };
}

/** Formas del mural armado. */
export const FORMAS_MURAL = { recta: "Rectangular", circulo: "Circular" };

/** Medidas de cada parte y del mural completo. */
export const medidas = (e) => (e.forma === "circulo" ? construir(e) : medidasRecta(e));
function medidasRecta(e) {
  const pag = hojaDe(e), res = (CONEXIONES[e.conexion] || CONEXIONES.franja).reserva;
  const d = (v) => Math.floor(v * 10 + 1e-6) / 10;
  const pw = d(pag.w - 2 * LADO - res), ph = d(pag.h - ARRIBA - ABAJO - res);
  return { pag, res, pw, ph, W: pw * e.cols, H: ph * e.filas };
}

/** Cuántas fichas de rompecabezas lleva un borde de largo L. */
const fichas = (L) => Math.max(1, Math.round(L / 11));

/** Puntos de un borde de rompecabezas de (x0,y0) a (x1,y1); las fichas salen hacia (nx,ny). */
function bordePuzzle(x0, y0, x1, y1, nx, ny) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  const n = fichas(L), a = 1.35, r = a * 0.36, cuello = a * 0.21, alto = a - r;
  const f0 = Math.asin(cuello / r);
  const pts = [[0, 0]];
  for (let i = 0; i < n; i++) {
    const s = (L * (i + 0.5)) / n;
    pts.push([s - cuello * 2, 0], [s - cuello * 1.25, 0.05], [s - cuello, 0.17]);
    const N = 18;
    for (let j = 0; j <= N; j++) {
      const t = f0 + ((Math.PI * 2 - 2 * f0) * j) / N; // desde el cuello izquierdo, por arriba, al derecho
      pts.push([s - Math.sin(t) * r, alto - Math.cos(t) * r]);
    }
    pts.push([s + cuello, 0.17], [s + cuello * 1.25, 0.05], [s + cuello * 2, 0]);
  }
  pts.push([L, 0]);
  return pts.map(([s, h]) => [x0 + ux * s + nx * h, y0 + uy * s + ny * h]);
}

/**
 * Construye el mural: { cols, filas, pw, ph, W, H, pag, res, conexion, partes, uniones }.
 *   partes[i]  { i, n, c, r, x, y, poly, der, aba, izq, arr }  (der… = unión con esa vecina)
 *   poly       contorno que se recorta (con su franja o sus fichas), en cm del mural
 */
export function construir(e) {
  if (e.forma === "circulo") return construirCirculo(e);
  const m = medidasRecta(e), { pw, ph, res } = m, cols = e.cols, filas = e.filas, conexion = CONEXIONES[e.conexion] ? e.conexion : "franja";
  const partes = [], uniones = [];
  for (let r = 0; r < filas; r++) for (let c = 0; c < cols; c++) partes.push({ i: partes.length, n: partes.length + 1, c, r, x: c * pw, y: r * ph, cx: (c + 0.5) * pw, cy: (r + 0.5) * ph, zona: { x: (c + 0.5) * pw, y: (r + 0.5) * ph, w: pw * 0.8, h: ph * 0.5, rot: 0 } });
  const unir = (a, b, lado) => {
    const p = partes[a], u = { letra: letra(uniones.length), a, b, lado };
    if (lado === "v") Object.assign(u, { x0: p.x + pw, y0: p.y, x1: p.x + pw, y1: p.y + ph });
    else Object.assign(u, { x0: p.x, y0: p.y + ph, x1: p.x + pw, y1: p.y + ph });
    u.lin = [[u.x0, u.y0], [u.x1, u.y1]]; u.mx = (u.x0 + u.x1) / 2; u.my = (u.y0 + u.y1) / 2;
    if (conexion === "puzzle") u.pts = bordePuzzle(u.x0, u.y0, u.x1, u.y1, lado === "v" ? 1 : 0, lado === "v" ? 0 : 1);
    uniones.push(u);
    if (lado === "v") { partes[a].der = u; partes[b].izq = u; } else { partes[a].aba = u; partes[b].arr = u; }
  };
  for (const p of partes) {
    if (p.c < cols - 1) unir(p.i, p.i + 1, "v");
    if (p.r < filas - 1) unir(p.i, p.i + cols, "h");
  }
  for (const p of partes) {
    const x0 = p.x, y0 = p.y, x1 = p.x + pw, y1 = p.y + ph;
    if (conexion === "puzzle") {
      p.poly = [
        ...(p.arr ? p.arr.pts : [[x0, y0], [x1, y0]]),
        ...(p.der ? p.der.pts : [[x1, y0], [x1, y1]]).slice(1),
        ...(p.aba ? p.aba.pts.slice().reverse() : [[x1, y1], [x0, y1]]).slice(1),
        ...(p.izq ? p.izq.pts.slice().reverse() : [[x0, y1], [x0, y0]]).slice(1, -1)
      ];
    } else {
      const f = conexion === "franja" ? res : 0, X = x1 + (p.der ? f : 0), Y = y1 + (p.aba ? f : 0);
      p.poly = [[x0, y0], [X, y0], [X, Y], [x0, Y]];
    }
  }
  return { ...m, forma: "recta", cols, filas, conexion, partes, uniones, menor: Math.min(pw, ph) };
}

/* ---------- mural circular ---------- */

const TAU = Math.PI * 2, polar = (R, r, a) => [R + r * Math.cos(a), R + r * Math.sin(a)];
const arco = (R, r, a, b) => { const n = Math.max(2, Math.ceil((r * Math.abs(b - a)) / 0.4)); return Array.from({ length: n + 1 }, (_, i) => polar(R, r, a + ((b - a) * i) / n)); };

/**
 * Contorno de una porción de anillo entre los radios r0 y r1 y los ángulos a0 y a1.
 * d0, d1 y df agrandan los dos lados rectos y el arco de afuera (franjas o sangrado).
 */
export function porcion(R, { r0, r1, a0, a1, entera }, d0 = 0, d1 = 0, df = 0) {
  const Q = r1 + df;
  if (entera) return arco(R, Q, 0, TAU).slice(0, -1);
  const g = (d, r) => Math.asin(Math.min(1, d / r)), pts = [];
  const fuera = arco(R, Q, a0 - g(d0, Q), a1 + g(d1, Q));
  if (r0 > Math.max(d0, d1) + 0.01) pts.push(...fuera, ...arco(R, r0, a1 + g(d1, r0), a0 - g(d0, r0)));
  else pts.push(...(d0 ? [[R + d0 * Math.sin(a0), R - d0 * Math.cos(a0)]] : []), ...fuera, ...(d1 ? [[R - d1 * Math.sin(a1), R + d1 * Math.cos(a1)]] : []), [R, R]);
  return pts;
}
const caja = (pts, g) => { const c = Math.cos(g), s = Math.sin(g); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { const u = x * c - y * s, v = x * s + y * c; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
/** Zona útil de la hoja para una porción (deja sitio a las letras de unión). */
const util = (pag) => ({ w: pag.w - 2 * LADO - 0.3, h: pag.h - ARRIBA - ABAJO - 0.5 });

const RADIOS = new Map();
/** Radio exterior más grande con el que una porción de un anillo de n cabe en la hoja. */
function radioMaximo(pag, r0, n, res, ultimo) {
  const clave = [pag.w, pag.h, r0, n, res, ultimo].join();
  if (RADIOS.has(clave)) return RADIOS.get(clave);
  const u = util(pag), m = Math.PI / n;
  const cabe = (r1) => {
    const P = porcion(0, { r0, r1, a0: -Math.PI / 2 - m, a1: -Math.PI / 2 + m, entera: n === 1 }, res, res, ultimo ? 0 : res);
    for (let j = 0; j < 36; j++) { const b = caja(P, (j * Math.PI) / 36); if (b.w <= u.w && b.h <= u.h) return true; }
    return false;
  };
  let a = r0, b = r0 + 40; for (let i = 0; i < 18; i++) { const q = (a + b) / 2; if (q > r0 + 0.5 && !cabe(q)) b = q; else a = q; }
  const r = Math.floor(a * 10) / 10; RADIOS.set(clave, r); return r;
}
function radiosDe(e, anillos, pag) {
  const res = (CONEXIONES[e.conexion] || CONEXIONES.franja).reserva, r = [0];
  anillos.forEach((n, i) => r.push(radioMaximo(pag, r[i], n, res, i === anillos.length - 1)));
  return r;
}
/** Hoja (vertical u horizontal) con la que el disco queda más grande. */
function disco(e, anillos) {
  const op = ["v", "h"].map(giro => { const pag = hojaDe({ ...e, giro }); return { pag, radios: radiosDe(e, anillos, pag) }; });
  return op[1].radios.at(-1) > op[0].radios.at(-1) + 0.05 ? op[1] : op[0];
}
const DISCOS = new Map();
/** Formas de repartir n hojas en anillos, del centro hacia afuera; primero la más grande. */
export function opcionesAnillos(e, n) {
  const clave = [e.hoja, e.conexion, n].join(); if (DISCOS.has(clave)) return DISCOS.get(clave);
  const lista = [[n]];
  for (let a = 1; a < n; a++) {
    if ((n - a) % a === 0) lista.push([a, n - a]);
    for (let b = Math.max(2, a); a + b < n; b++) if (b % a === 0 && (n - a - b) % b === 0) lista.push([a, b, n - a - b]);
  }
  const out = lista.map(an => ({ an, r: disco(e, an).radios }))
    .filter(({ an, r }) => an.every((c, i) => r[i + 1] - r[i] >= 7 && (c === 1 || (Math.PI * (r[i] + r[i + 1])) / c >= 6)) && (an.length > 1 || n <= 12))
    .sort((a, b) => b.r.at(-1) - a.r.at(-1));
  const pocas = out.slice(0, 5), solo = out.find(o => o.an.length === 1);
  if (solo && !pocas.includes(solo)) pocas[pocas.length - 1] = solo;
  const fin = pocas.map(o => o.an); DISCOS.set(clave, fin); return fin;
}
export function anillosDe(e) {
  const op = opcionesAnillos(e, e.cols * e.filas), k = Array.isArray(e.anillos) ? e.anillos.join() : "";
  return op.find(a => a.join() === k) || op[0];
}

/** El rectángulo más cómodo para escribir dentro de una porción. */
export function zonaDePorcion(R, p) {
  if (p.entera) return { x: R, y: R, w: p.r1 * 1.36, h: p.r1 * 1.2, rot: 0 };
  const m = (p.a0 + p.a1) / 2, al = (p.a1 - p.a0) / 2, T = p.r1 - p.r0; let z = null;
  for (let i = 1; i < 30; i++) for (let j = i + 4; j < 40; j++) {
    const a = p.r0 + (T * i) / 40, b = p.r0 + (T * j) / 40, w = Math.min(al < 1.5 ? 2 * a * Math.tan(al) : 1e9, 2 * Math.sqrt(Math.max(0, p.r1 * p.r1 - b * b))) - 1.2, h = b - a, q = Math.min(w, h * 2.2) * Math.min(h, w * 1.7);
    if (w > 1 && (!z || q > z.q)) z = { q, w: Math.min(w, h * 2.2), h: Math.min(h, w * 1.7), c: (a + b) / 2 };
  }
  z = z || { w: 3, h: 3, c: (p.r0 + p.r1) / 2 };
  let rot = (m * 180) / Math.PI + 90; rot = ((rot + 540) % 360) - 180; if (rot > 90.01) rot -= 180; else if (rot < -89.99) rot += 180;
  const [x, y] = polar(R, z.c, m); return { x, y, w: z.w, h: z.h, rot };
}

/**
 * Mural redondo: porciones que se unen alrededor del centro y anillo con anillo.
 * Cada parte lleva `giro`, `px` y `py`: punto de la hoja = rotar(giro) · punto del mural + (px, py).
 */
function construirCirculo(e) {
  const conexion = CONEXIONES[e.conexion] ? e.conexion : "franja", res = CONEXIONES[conexion].reserva, anillos = anillosDe(e), { pag, radios } = disco(e, anillos);
  const R = radios.at(-1), D = R * 2, N = e.cols * e.filas, lado = Math.max(2, Math.round(Math.sqrt(N))), partes = [], uniones = [], filas = [];
  anillos.forEach((n, k) => {
    filas.push([]);
    for (let s = 0; s < n; s++) {
      const a0 = -Math.PI / 2 + (s * TAU) / n, p = { i: partes.length, n: partes.length + 1, k, s, de: n, r0: radios[k], r1: radios[k + 1], a0, a1: a0 + TAU / n, entera: n === 1, lados: [] };
      p.am = p.entera ? -Math.PI / 2 : (p.a0 + p.a1) / 2;
      [p.cx, p.cy] = p.entera ? [R, R] : polar(R, (p.r0 + p.r1) / 2, p.am);
      p.zona = zonaDePorcion(R, p); partes.push(p); filas[k].push(p);
    }
  });
  // `en(s)` recorre la unión: punto y dirección que va de la hoja a (abajo) a la b (encima).
  const unir = (a, b, u) => { Object.assign(u, { letra: letra(uniones.length), a: a.i, b: b.i }); u.lin = u.arco ? arco(R, u.r, u.a0, u.a1) : [u.en(0), u.en(u.L)].map(q => q.slice(0, 2)); [u.mx, u.my] = u.en(u.L / 2); if (conexion === "puzzle") u.pts = curvaPuzzle(u); u.lugar = u.L * (conexion === "puzzle" ? u.libre : 0.5); uniones.push(u); a.lados.push(u); b.lados.push(u); return u; };
  const radial = (a, b, ang, sen) => {
    const nx = -Math.sin(ang) * sen, ny = Math.cos(ang) * sen, r0 = a.r0, L = a.r1 - a.r0;
    // Cerca del centro las porciones son angostas: ahí no van fichas.
    const desde = a.de > 2 ? Math.max(0, 2.4 / Math.tan(Math.PI / a.de) - r0) : 0;
    return unir(a, b, { arco: false, ang, sen, r0, r1: a.r1, L, desde: Math.min(desde, Math.max(0, L - 4)), en: (s) => [...polar(R, r0 + s, ang), nx, ny] });
  };
  for (const p of partes) {
    const F = filas[p.k], sig = F[p.s + 1];
    if (sig) p.ladoB = radial(p, sig, p.a1, 1), sig.ladoA = p.ladoB;
    if (!p.s && F.length > 1) { const z = F[F.length - 1]; p.ladoA = radial(p, z, p.a0, -1); z.ladoB = p.ladoA; }
    p.fuera = (filas[p.k + 1] || []).filter(q => q.s >= (p.s * q.de) / p.de && q.s < ((p.s + 1) * q.de) / p.de).map(q => (q.dentro = unir(p, q, { arco: true, r: p.r1, a0: q.a0, a1: q.a1, L: p.r1 * (q.a1 - q.a0), desde: 0, en: (s) => { const t = q.a0 + s / p.r1; return [...polar(R, p.r1, t), Math.cos(t), Math.sin(t)]; } })));
  }
  const u = util(pag);
  for (const p of partes) {
    // Solo sobresale papel hacia las hojas que se pegan después.
    p.d0 = conexion === "franja" && p.ladoA && p.ladoA.a === p.i ? res : 0; p.d1 = conexion === "franja" && p.ladoB && p.ladoB.a === p.i ? res : 0; p.df = conexion === "franja" && p.fuera.length ? res : 0;
    if (conexion === "puzzle") p.poly = [...(p.ladoA ? p.ladoA.pts : []), ...(p.fuera.length ? p.fuera.flatMap(q => q.pts) : arco(R, p.r1, p.a0, p.a1)), ...(p.ladoB ? p.ladoB.pts.slice().reverse() : []), ...(p.dentro ? p.dentro.pts.slice().reverse() : [])];
    else p.poly = porcion(R, p, p.d0, p.d1, p.df);
    // Giro en la hoja: el más derecho para leer su recuadro, entre los que caben.
    const g0 = (-p.zona.rot * Math.PI) / 180; let mejor = null;
    for (let j = 0; j <= 72 && !(mejor && mejor.ex <= 0); j++) for (const sg of [1, -1]) { const g = g0 + (sg * j * Math.PI) / 72, b = caja(p.poly, g), ex = Math.max(b.w - u.w, b.h - u.h, 0); if (!mejor || ex < mejor.ex - 1e-9) mejor = { g, b, ex }; if (!ex) break; }
    p.giro = mejor.g; p.sobra = mejor.ex; p.px = pag.w / 2 - (mejor.b.x0 + mejor.b.x1) / 2; p.py = ARRIBA + 0.2 + u.h / 2 - (mejor.b.y0 + mejor.b.y1) / 2;
  }
  return { forma: "circulo", pag, res, W: D, H: D, R, radios, anillos, pw: D / lado, ph: D / lado, cols: lado, filas: lado, conexion, partes, uniones, menor: Math.min(...partes.map(p => (p.entera ? p.r1 : Math.min(p.r1 - p.r0, ((p.r0 + p.r1) / 2) * (p.a1 - p.a0))))) };
}

/** Borde de rompecabezas a lo largo de una unión (recta o curva). */
function curvaPuzzle(u) {
  const L = u.L - u.desde, n = fichas(L), a = 1.35, r = a * 0.36, cu = a * 0.21, alto = a - r, f0 = Math.asin(cu / r), P = [], add = (s, h) => { const [x, y, nx, ny] = u.en(s); P.push([x + nx * h, y + ny * h]); };
  let s0 = 0; const llano = (hasta) => { const m = Math.max(1, Math.ceil((hasta - s0) / 0.4)); for (let j = 0; j < m; j++) add(s0 + ((hasta - s0) * j) / m, 0); };
  for (let i = 0; i < n; i++) {
    const s = u.desde + (L * (i + 0.5)) / n; llano(s - cu * 2);
    add(s - cu * 2, 0); add(s - cu * 1.25, 0.05); add(s - cu, 0.17);
    for (let j = 0; j <= 18; j++) { const t = f0 + ((TAU - 2 * f0) * j) / 18; add(s - Math.sin(t) * r, alto - Math.cos(t) * r); }
    add(s + cu, 0.17); add(s + cu * 1.25, 0.05); s0 = s + cu * 2;
  }
  llano(u.L); add(u.L, 0);
  u.libre = (u.desde + L * (n === 1 ? 0.18 : 1 / n)) / u.L;
  return P;
}

/** Índice de la hoja que contiene el punto (x, y) del mural; null si cae fuera del disco. */
export function parteEn(geo, x, y) {
  if (geo.forma !== "circulo") { const t = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v))); return t(y / geo.ph, geo.filas) * geo.cols + t(x / geo.pw, geo.cols); }
  const dx = x - geo.R, dy = y - geo.R, r = Math.hypot(dx, dy); if (r > geo.R) return null;
  let k = 0, i = 0; while (r > geo.radios[k + 1]) i += geo.anillos[k++];
  const n = geo.anillos[k], a = (((Math.atan2(dy, dx) + Math.PI / 2) % TAU) + TAU) % TAU;
  return i + Math.min(n - 1, Math.floor((a / TAU) * n));
}
/** Contorno visible de una hoja en el mural (sin franja ni fichas). */
export const contornoDe = (geo, p) => (geo.forma === "circulo" ? porcion(geo.R, p) : [[p.x, p.y], [p.x + geo.pw, p.y], [p.x + geo.pw, p.y + geo.ph], [p.x, p.y + geo.ph]]);

/** Lugar libre (0–1) para la letra de una unión, sin chocar con las fichas. */
export function lugarLetra(geo, L) {
  if (geo.conexion === "marcas") return 0.12; // lejos de las rayitas y del pie de página
  if (geo.conexion !== "puzzle") return 0.5;
  const n = fichas(L);
  return n === 1 ? 0.15 : 1 / n;
}

/** La distribución que menos recorta una imagen de proporción ar (ancho / alto). */
export function mejorDistribucion(e, n, ar) {
  let mejor = null;
  for (const [cols, filas] of distribuciones(n)) for (const giro of ["v", "h"]) {
    const m = medidasRecta({ ...e, cols, filas, giro }), d = Math.abs(Math.log(m.W / m.H / ar));
    if (!mejor || d < mejor.d - 1e-6) mejor = { d, cols, filas, giro };
  }
  return { cols: mejor.cols, filas: mejor.filas, giro: mejor.giro };
}
