// disenos.js — diseños listos para los murales, dibujados por código en
// centímetros del mural (nítidos a cualquier tamaño).
//
// Cada diseño:
//   { id, nombre, cat, desc, param?, pintar(p, g, n), items(g, n) }
//   p   pluma (abajo): dibuja según el estilo (a color, para colorear…)
//   g   { W, H, cols, filas, pw, ph }  medidas del mural y de cada hoja
//   n   valor del parámetro (hitos, sectores…), si lo tiene
//   items  textos y actividades de partida; el docente los mueve o los cambia
// Las actividades se ubican DENTRO de una hoja, para que cada estudiante tenga la suya.

import { construir, zonaDePorcion } from "./geometria.js?v=20261222";
import { nuevoId, cajaItem } from "../baules/arte.js?v=20261218";
import { TIERRA } from "./tierra.js?v=20261222";

export const ESTILOS_DISENO = { color: "A todo color", colorear: "Para colorear", tenue: "Tenue para calcar", silueta: "Solo siluetas" };
export const CATEGORIAS = ["Murales circulares", "Líneas de tiempo", "Escritura", "Organizadores", "Ciencias sociales", "Convivencia", "Arte y patrones"];

const PAL = (nombre, cielo, agua, agua2, pasto, pasto2, tierra, roca, madera, papel, a) => ({ nombre, cielo, agua, agua2, pasto, pasto2, tierra, roca, madera, papel, a });
export const PALETAS = {
  crea: PAL("Crea+", "#fdeccb", "#6fb3c4", "#3f8ea6", "#a9bf6a", "#7d9a48", "#d9a066", "#a98a74", "#8a5a36", "#fff8ea", ["#e8792b", "#f4b63f", "#6f9a4d", "#7a56a8", "#3f8ea6", "#c8453b"]),
  mar: PAL("Mar", "#dff1f7", "#4fa9cf", "#2a7db0", "#8fcbb0", "#5aa98c", "#ecd9a8", "#8fa3b0", "#a87b4f", "#f7fcfd", ["#2a7db0", "#64c4c9", "#f6c667", "#ef7f5e", "#7a8fd0", "#3aa18a"]),
  bosque: PAL("Bosque", "#e9f1dc", "#7fb6b0", "#4f8f8d", "#8fb35c", "#5f8a3c", "#c49a62", "#94907c", "#6f4d31", "#fbf8ec", ["#5f8a3c", "#c9a13b", "#b5562f", "#3f6f5c", "#8a6bb0", "#d98a4a"]),
  fiesta: PAL("Fiesta", "#fff0d6", "#48b8d0", "#2586ab", "#8ecb52", "#59a13c", "#f2b05e", "#a08fb5", "#9b5a33", "#fffaf0", ["#e8384f", "#ffc02e", "#2ea85c", "#7b4bc9", "#1f95d0", "#ff7f32"]),
  suave: PAL("Suave", "#f6eef7", "#b5d8e6", "#8fbdd4", "#c9dfb6", "#a8c990", "#f0d8b8", "#c3b9c8", "#c49f82", "#fffdf8", ["#f2b5b0", "#f8dc9c", "#bcd9a8", "#cdb9e4", "#a9d0e6", "#f5c6a0"])
};

/* ---------- caminos ---------- */

const circ = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
const eli = (x, y, rx, ry, rot = 0) => (c) => { c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
const pol = (pts, cerrar = true) => (c) => { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (cerrar) c.closePath(); };
const rec = (x, y, w, h, r = 0) => (c) => {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
};
/** Curva suave que pasa por los puntos. */
const cur = (P, cerrar = false) => (c) => {
  const n = P.length, q = (i) => (cerrar ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  c.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < (cerrar ? n : n - 1); i++) {
    const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2);
    c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
  }
  if (cerrar) c.closePath();
};
/** Curva suave cerrada por abajo hasta y (montañas, olas, suelo). */
const suelo = (P, y) => (c) => { cur(P)(c); c.lineTo(P[P.length - 1][0], y); c.lineTo(P[0][0], y); c.closePath(); };
const capsula = (x0, y0, x1, y1, r) => (c) => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  c.moveTo(x0 + Math.cos(a + Math.PI / 2) * r, y0 + Math.sin(a + Math.PI / 2) * r);
  c.arc(x0, y0, r, a + Math.PI / 2, a + Math.PI * 1.5); c.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2); c.closePath();
};
const estrella = (x, y, r, k = 5, int = 0.45, rot = -Math.PI / 2) => pol(Array.from({ length: k * 2 }, (_, i) => { const t = rot + (i * Math.PI) / k, q = i % 2 ? r * int : r; return [x + Math.cos(t) * q, y + Math.sin(t) * q]; }));
const corazon = (x, y, s) => (c) => { c.moveTo(x, y + s * 0.45); c.bezierCurveTo(x - s * 0.75, y - s * 0.05, x - s * 0.45, y - s * 0.6, x, y - s * 0.22); c.bezierCurveTo(x + s * 0.45, y - s * 0.6, x + s * 0.75, y - s * 0.05, x, y + s * 0.45); c.closePath(); };
const hoja = (x, y, L, a, ancho = 0.32) => (c) => {
  const u = Math.cos(a), v = Math.sin(a), q = (s, t) => [x + u * s * L - v * t * L, y + v * s * L + u * t * L];
  c.moveTo(x, y); c.bezierCurveTo(...q(0.25, -ancho), ...q(0.7, -ancho), ...q(1, 0)); c.bezierCurveTo(...q(0.7, ancho), ...q(0.25, ancho), x, y); c.closePath();
};
function azar(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- pluma ---------- */

class Pluma {
  constructor(ctx, estilo, pal, grosor, g) {
    this.c = ctx; this.estilo = estilo; this.pal = pal; this.a = pal.a; this.esColor = estilo === "color";
    this.tinta = estilo === "tenue" ? "#c9c0b6" : estilo === "color" ? "#3a2a20" : "#1f1712";
    this.lw = Math.max(0.09, Math.min(0.24, Math.min(g.W, g.H) * 0.0028)) * (grosor || 1);
    this.esc = 1;
  }
  /** Forma cerrada. o.trazo = false: sin contorno al ir a color; o.detalle: se omite en «Solo siluetas»; o.fondo: solo existe a color. */
  f(camino, color, o = {}) {
    if (o.detalle && this.estilo === "silueta") return;
    if (o.fondo && !this.esColor) return;
    const c = this.c;
    c.beginPath(); (Array.isArray(camino) ? pol(camino) : camino)(c);
    c.fillStyle = this.esColor ? color : "#fff"; c.fill();
    if (this.esColor && (o.trazo === false || o.fondo)) return;
    this._tinta(o.lw); c.stroke();
  }
  /** Línea abierta. */
  l(camino, o = {}) {
    if (o.detalle && this.estilo === "silueta") return;
    const c = this.c; c.beginPath(); (Array.isArray(camino) ? pol(camino, false) : camino)(c);
    c.save(); this._tinta(o.lw); if (this.esColor && o.color) c.strokeStyle = o.color; if (o.guion) c.setLineDash(o.guion); c.stroke(); c.restore();
  }
  /** Varias formas unidas en una sola silueta. */
  u(caminos, color, o = {}) {
    if (o.detalle && this.estilo === "silueta") return;
    const c = this.c; this._tinta((o.lw || 1) * 2);
    if (!(this.esColor && o.trazo === false)) for (const k of caminos) { c.beginPath(); k(c); c.stroke(); }
    c.fillStyle = this.esColor ? color : "#fff";
    for (const k of caminos) { c.beginPath(); k(c); c.fill(); }
  }
  /** Banda gruesa a lo largo de una curva (ríos, caminos, arcos). */
  banda(camino, ancho, color, o = {}) {
    const c = this.c; c.save(); c.lineCap = o.tope || "butt"; c.lineJoin = "round";
    c.beginPath(); camino(c); c.strokeStyle = this.tinta; c.lineWidth = ancho + 2 * this._w(o.lw); c.stroke();
    c.strokeStyle = this.esColor ? color : "#fff"; c.lineWidth = ancho; c.stroke(); c.restore();
  }
  _w(m = 1) { return (this.lw * m) / this.esc; }
  _tinta(m) { const c = this.c; c.strokeStyle = this.tinta; c.lineWidth = this._w(m); c.lineJoin = "round"; c.lineCap = "round"; }
  en(x, y, rot, s, fn) { const c = this.c, e = this.esc; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(s, s); this.esc = e * s; fn(); this.esc = e; c.restore(); }
}

/* ---------- motivos ---------- */

const nube = (p, x, y, s, color = "#ffffff") => p.u([circ(x - s * 0.55, y + s * 0.08, s * 0.32), circ(x - s * 0.12, y - s * 0.14, s * 0.44), circ(x + s * 0.4, y, s * 0.36), rec(x - s * 0.8, y + s * 0.02, s * 1.5, s * 0.34, s * 0.17)], color);
function sol(p, x, y, r, rayos = 14) {
  for (let i = 0; i < rayos; i++) { const t = (i / rayos) * Math.PI * 2, w = 0.12, L = i % 2 ? 1.5 : 1.75; p.f([[x + Math.cos(t - w) * r * 1.15, y + Math.sin(t - w) * r * 1.15], [x + Math.cos(t) * r * L, y + Math.sin(t) * r * L], [x + Math.cos(t + w) * r * 1.15, y + Math.sin(t + w) * r * 1.15]], p.a[0], { detalle: true }); }
  p.f(circ(x, y, r), p.a[1]);
}
function arbol(p, x, y, h, tipo = 0) {
  p.f([[x - h * 0.05, y], [x - h * 0.035, y - h * 0.45], [x + h * 0.035, y - h * 0.45], [x + h * 0.05, y]], p.pal.madera);
  if (tipo === 1) for (let i = 0; i < 3; i++) { const b = y - h * (0.22 + i * 0.22), w = h * (0.32 - i * 0.075); p.f([[x - w, b], [x, b - h * 0.36], [x + w, b]], p.pal.pasto2); }
  else p.u([circ(x - h * 0.17, y - h * 0.55, h * 0.19), circ(x + h * 0.17, y - h * 0.55, h * 0.19), circ(x, y - h * 0.75, h * 0.23)], p.pal.pasto2);
}
const ave = (p, x, y, s) => p.l((c) => { c.moveTo(x - s, y - s * 0.3); c.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y); c.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.3); }, { detalle: true });
function flor(p, x, y, r, color, centro, k = 6) {
  for (let i = 0; i < k; i++) { const t = (i / k) * Math.PI * 2; p.f(eli(x + Math.cos(t) * r * 0.58, y + Math.sin(t) * r * 0.58, r * 0.42, r * 0.27, t), color); }
  p.f(circ(x, y, r * 0.3), centro);
}
/** Mano abierta (alto ≈ 1), la muñeca en (0, 0) y los dedos hacia arriba; con brazo opcional. */
function mano(p, x, y, rot, s, color, brazo = 0) {
  p.en(x, y, rot, s, () => {
    p.u([
      ...(brazo ? [capsula(0, brazo, 0, 0, 0.17)] : []),
      rec(-0.25, -0.52, 0.5, 0.56, 0.16),
      capsula(-0.18, -0.42, -0.23, -0.82, 0.066), capsula(-0.06, -0.45, -0.075, -0.94, 0.069), capsula(0.065, -0.45, 0.08, -0.91, 0.069), capsula(0.18, -0.42, 0.225, -0.77, 0.062),
      capsula(0.17, -0.14, 0.41, -0.4, 0.074)
    ], color);
  });
}
const olas = (x0, x1, y, L, A, fase = 0) => { const P = []; for (let x = x0; x <= x1 + L / 4; x += L / 4) { const i = Math.round((x - x0) / (L / 4)) + fase; P.push([x, y + [0, -A, 0, A][((i % 4) + 4) % 4]]); } return P; };

/** Camino en zigzag que pasa por todas las filas de hojas, con vueltas en los lados. */
function serpentina(g, a) {
  const rx = g.pw * 0.2, m = g.pw * 0.34;
  return { rx, camino: (c) => {
    for (let r = 0; r < g.filas; r++) {
      const y = (r + a) * g.ph, der = r % 2 === 0, xi = der ? (r ? m : -1) : g.W - m, xf = der ? (r < g.filas - 1 ? g.W - m : g.W + 1) : (r < g.filas - 1 ? m : -1), n = Math.max(6, g.cols * 4), am = g.ph * 0.025;
      if (!r) c.moveTo(xi, y);
      for (let i = 1; i <= n; i++) { const t = i / n, x = xi + (xf - xi) * t; c.lineTo(x, y + Math.sin(t * Math.PI * g.cols) * am * Math.min(1, 6 * Math.min(t, 1 - t))); }
      if (r < g.filas - 1) { const y2 = y + g.ph, s = der ? 1 : -1; c.arcTo(xf + s * rx, y, xf + s * rx, y + rx, rx); c.arcTo(xf + s * rx, y2, xf, y2, rx); c.lineTo(xf, y2); }
    }
  } };
}
/** Lugar libre de cada hoja encima de la serpentina, en el orden del recorrido. */
function estaciones(g, a, primera = 0.2) {
  const out = [];
  for (let r = 0; r < g.filas; r++) for (let j = 0; j < g.cols; j++) {
    const der = r % 2 === 0, c = der ? j : g.cols - 1 - j;
    // La vuelta que viene de la fila de arriba ocupa un lado de la primera hoja de esta fila.
    const vueltaDer = r > 0 && !der && c === g.cols - 1, vueltaIzq = r > 0 && der && c === 0;
    const x0 = c * g.pw + g.pw * (vueltaIzq ? 0.29 : 0.09), x1 = (c + 1) * g.pw - g.pw * (vueltaDer ? 0.29 : 0.09);
    const y0 = r * g.ph + g.ph * (r ? 0.07 : primera), y1 = (r + a) * g.ph - g.ph * 0.15;
    out.push({ c, r, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, mx: (c + 0.5) * g.pw, my: (r + a) * g.ph });
  }
  return out;
}
const hojasDe = (g) => Array.from({ length: g.cols * g.filas }, (_, i) => { const c = i % g.cols, r = Math.floor(i / g.cols); return { i, c, r, x: (c + 0.5) * g.pw, y: (r + 0.5) * g.ph }; });

/** Porciones del mural circular. En un mural rectangular, un disco centrado con una porción por hoja. */
function sectores(g) {
  if (g.forma === "circulo") return { x: g.R, y: g.R, R: g.R, L: g.partes };
  const n = g.cols * g.filas, c = construir({ hoja: "carta", conexion: "marcas", forma: "circulo", cols: n, filas: 1 }), s = (Math.min(g.W, g.H) * 0.97) / c.W, dx = (g.W - c.W * s) / 2, dy = (g.H - c.H * s) / 2;
  return { x: g.W / 2, y: g.H / 2, R: c.R * s, L: c.partes.map(p => ({ ...p, r0: p.r0 * s, r1: p.r1 * s, zona: { x: dx + p.zona.x * s, y: dy + p.zona.y * s, w: p.zona.w * s, h: p.zona.h * s, rot: p.zona.rot } })) };
}
/** Recuadro dentro de una porción, sin pisar sus bordes: a y b son fracciones del grosor; f, del ancho. */
function recuadro(g, q, a, b, f) {
  const { x, y } = sectores(g), T1 = q.r1 - q.r0, m = (q.a0 + q.a1) / 2, al = ((q.a1 - q.a0) / 2) * f;
  const z = zonaDePorcion(0, { ...q, r0: q.r0 + T1 * a, r1: q.r1 * (q.entera ? 0.86 : 1) - (q.entera ? 0 : T1 * b), a0: m - al, a1: m + al });
  return { ...z, x: x + z.x, y: y + z.y };
}
const gajo = (x, y, r0, r1, a, b) => (c) => { c.arc(x, y, r1, a, b); if (r0 > 0.01) c.arc(x, y, r0, b, a, true); else c.lineTo(x, y); c.closePath(); };

/* ---------- textos y actividades de partida (cm) ---------- */

const T = (g, x, y, texto, tam, extra = {}) => ({ id: nuevoId(), tipo: "texto", x: x / g.W, y: y / g.H, rot: 0, texto, tam, fuente: "fraunces", color: "#2a1d14", negrita: true, ...extra });
export const Z = (g, x, y, w, h, zona, texto, extra = {}) => ({ id: nuevoId(), tipo: "zona", x: x / g.W, y: y / g.H, rot: 0, w, h, zona, texto, tam: Math.max(0.5, Math.min(0.95, Math.min(w, h) * 0.065)), renglon: 1.1, color: "#5a4636", ...extra });
function TIT(g, y, texto, alto, extra = {}) {
  const t = T(g, g.W / 2, y, texto, 1, { contorno: "#ffffff", ...extra });
  t.tam = Math.min(alto, (g.W * 0.84) / cajaItem(t).w);
  return t;
}

/** Límites (lon, lat) para dar color propio a África y a Europa dentro de la gran masa de tierra. */
const AFRICA = [[-25, 36], [-5.6, 35.95], [11, 38.5], [20, 34], [32.5, 31.6], [32.5, 29.8], [35, 26], [39, 19], [43, 12.7], [52, 12.5], [56, -37], [-25, -37]];
const EUROPA = [[-25, 36], [-5.6, 35.95], [11, 38.5], [20, 34], [26, 35.5], [26, 40.2], [29, 41.2], [36, 44], [40, 43.5], [49, 42], [50, 46], [60, 51], [60, 60], [66, 69], [66, 83], [-25, 83]];

/* ---------- colección ---------- */

const cuadricula = (n, ar) => { let m = null; for (let c = 1; c <= n; c++) { const f = Math.ceil(n / c), d = Math.abs(Math.log(c / f / ar)) + (c * f - n) * 0.3; if (!m || d < m.d) m = { c, f, d }; } return m; };

export const DISENOS = [
  /* --- murales circulares --- */
  {
    id: "ruedatiempo", nombre: "Rueda del tiempo", cat: "Murales circulares", circular: true, desc: "Un disco de porciones: cada hoja cuenta un hecho y se une a la siguiente alrededor del centro.",
    pintar(p, g) {
      p.f(rec(0, 0, g.W, g.H), p.pal.cielo, { fondo: true });
      const { x, y, R, L } = sectores(g);
      p.f(circ(x, y, R), p.pal.papel);
      for (const q of L) {
        const c = p.a[(q.i + q.k) % 6], T1 = q.r1 - q.r0;
        if (q.entera) { p.f(circ(x, y, q.r1), p.a[1]); p.f(circ(x, y, q.r1 * 0.86), "#ffffff"); continue; }
        p.f(gajo(x, y, q.r0, q.r1, q.a0, q.a1), c); p.f(gajo(x, y, q.r0 + T1 * 0.03, q.r1 - T1 * 0.1, q.a0, q.a1), "#ffffff");
        const n = Math.max(3, Math.round(((q.a1 - q.a0) * q.r1) / (R * 0.07)));
        for (let j = 0; j < n; j++) { const t = q.a0 + ((j + 0.5) / n) * (q.a1 - q.a0); p.f(circ(x + Math.cos(t) * (q.r1 - T1 * 0.05), y + Math.sin(t) * (q.r1 - T1 * 0.05), T1 * 0.022), "#ffffff", { detalle: true }); }
      }
    },
    items: (g) => sectores(g).L.map((q, j, L) => ({ q, z: recuadro(g, q, 0.05, 0.12, 0.97), j, L })).map(({ q, z, j, L }) => (q.entera ? Z(g, z.x, z.y, z.w, z.h, "escribir", "Nuestro tema: ") : Z(g, z.x, z.y, z.w, z.h, j % 2 ? "dibujar" : "escribir", "Hecho " + (j + (L[0].entera ? 0 : 1)) + ": ¿qué pasó?", { rot: z.rot })))
  },
  {
    id: "flor", nombre: "Flor del curso", cat: "Murales circulares", circular: true, desc: "Cada hoja es un pétalo con un compromiso, una cualidad o una idea. Juntas forman la flor.",
    pintar(p, g) {
      p.f(rec(0, 0, g.W, g.H), p.pal.pasto, { fondo: true });
      const { x, y, R, L } = sectores(g);
      p.f(circ(x, y, R), p.pal.pasto);
      for (const q of L.slice().reverse()) {
        const T1 = q.r1 - q.r0;
        if (q.entera) { p.f(circ(x, y, q.r1 * 0.97), p.a[1]); p.f(circ(x, y, q.r1 * 0.84), "#ffffff"); continue; }
        const m = (q.a0 + q.a1) / 2, al = ((q.a1 - q.a0) / 2) * 0.94, P = (r, t) => [x + Math.cos(m + t) * r, y + Math.sin(m + t) * r], ra = q.r0 + T1 * 0.02, rb = q.r1 - T1 * 0.03;
        const petalo = (f, h) => (c) => { const a = al * f, r1 = q.r1 - T1 * (0.03 + h), rm = q.r0 + T1 * 0.72; c.moveTo(...P(ra + T1 * h, -a)); c.lineTo(...P(rm, -a)); c.bezierCurveTo(...P(r1, -a), ...P(r1 * 1.0, -a * 0.6), ...P(r1, 0)); c.bezierCurveTo(...P(r1, a * 0.6), ...P(r1, a), ...P(rm, a)); c.lineTo(...P(ra + T1 * h, a)); c.closePath(); };
        for (const s of [-1, 1]) p.f(hoja(...P(rb - T1 * 0.2, s * al), T1 * 0.2, m + s * al, 0.3), p.pal.pasto2, { detalle: true });
        p.f(petalo(1, 0), p.a[[0, 3, 5, 2][(q.i + q.k) % 4]]); p.f(petalo(0.86, 0.035), "#ffffff");
      }
      if (!L[0].entera) p.f(circ(x, y, L[0].r1 * 0.1), p.a[1]);
    },
    items: (g) => sectores(g).L.map(q => ({ q, z: recuadro(g, q, 0.07, 0.14, 0.82) })).map(({ q, z }) => Z(g, z.x, z.y, z.w, z.h, q.entera ? "dibujar" : "escribir", q.entera ? "Nuestro curso" : "Mi compromiso es…", { rot: z.rot }))
  },

  /* --- líneas de tiempo --- */
  {
    id: "rio", nombre: "Río del tiempo", cat: "Líneas de tiempo", desc: "Un río recorre todas las hojas. Cada hoja cuenta un hecho, en orden.",
    pintar(p, g) {
      const s = serpentina(g, 0.8), rnd = azar(5), e = g.ph;
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      for (let r = 0; r < g.filas; r++) p.f(suelo(olas(-1, g.W + 1, (r + 0.55) * e, g.pw * 1.3, e * 0.035, r), (r + 1) * e + 0.2), r % 2 ? p.pal.pasto2 : p.pal.pasto, { fondo: true });
      p.banda(s.camino, e * 0.17, p.pal.agua);
      estaciones(g, 0.8).forEach((q, i) => {
        for (let j = 0; j < 3; j++) { const x = q.mx + (j - 1) * g.pw * 0.3 + (rnd() - 0.5) * 2, y = q.my + (j % 2 ? 0.04 : -0.035) * e; if (Math.abs(x - q.mx) > g.pw * 0.14) p.l(cur(olas(x - g.pw * 0.07, x + g.pw * 0.07, y, g.pw * 0.07, e * 0.008)), { detalle: true, color: p.pal.agua2 }); }
        p.f(eli(q.mx, q.my, g.pw * 0.13, e * 0.06), p.a[1]);
        const lado = i % 2 ? 1 : -1, xa = q.mx + lado * g.pw * 0.33;
        if (i % 3 === 0) flor(p, xa, q.my + e * 0.13, e * 0.035, p.a[0], p.a[1]); else if (i % 3 === 1) { for (const d of [-0.5, 0, 0.5]) p.f(hoja(xa, q.my + e * 0.16, e * 0.07, -Math.PI / 2 + d, 0.16), p.pal.pasto2, { detalle: true }); } else p.f(eli(xa, q.my + e * 0.14, e * 0.04, e * 0.022), p.pal.roca);
      });
    },
    items: (g) => [TIT(g, g.ph * 0.1, "El río del tiempo", g.ph * 0.085), ...estaciones(g, 0.8).flatMap((q, i) => [Z(g, q.x, q.y, q.w, q.h, "escribir", "Hecho " + (i + 1) + ": ¿qué pasó?"), T(g, q.mx, q.my, "Año", g.ph * 0.04, { fuente: "manrope" })])]
  },
  {
    id: "recta", nombre: "Línea con hitos", cat: "Líneas de tiempo", desc: "Una línea atraviesa el mural; los hechos van arriba y abajo, cada uno en su hoja.",
    param: { nombre: "Hechos", min: 4, max: 20, paso: 2, def: (g) => Math.max(4, g.cols * 2) },
    pintar(p, g, n) {
      const y = g.H / 2, b = Math.min(g.ph * 0.11, g.H * 0.09), m = n / 2;
      p.f(rec(0, 0, g.W, g.H), p.pal.cielo, { fondo: true });
      p.f(rec(-1, y - b / 2, g.W + 2, b), p.a[0]);
      for (let x = 0; x < g.W; x += b * 0.55) p.l([[x, y - b * 0.12], [x, y + b * 0.12]], { detalle: true, lw: 0.7 });
      for (let i = 0; i < n; i++) {
        const x = ((Math.floor(i / 2) + (i % 2 ? 0.66 : 0.34)) * g.W) / m, s = i % 2 ? 1 : -1, y1 = y + s * (b * 0.5 + g.H * 0.045);
        p.l([[x, y + s * b * 0.5], [x, y1]], { lw: 1.6 });
        p.f(circ(x, y, b * 0.36), p.a[(i % 5) + 1]);
        p.f([[x - b * 0.2, y1], [x + b * 0.2, y1], [x, y1 - s * b * 0.3]], p.a[(i % 5) + 1]);
      }
    },
    items(g, n) {
      const b = Math.min(g.ph * 0.11, g.H * 0.09), an = (g.W / (n / 2)) * 0.88, off = b * 0.5 + g.H * 0.055, arriba = g.H * 0.11, h = g.H / 2 - off - arriba, tope = Math.min(h, an * 1.5);
      return [TIT(g, g.H * 0.055, "Línea de tiempo", g.H * 0.065), ...Array.from({ length: n }, (_, i) => Z(g, ((Math.floor(i / 2) + 0.5) * g.W) / (n / 2), i % 2 ? g.H / 2 + off + tope / 2 : g.H / 2 - off - tope / 2, an, tope, i % 4 === 1 || i % 4 === 2 ? "dibujar" : "escribir", "Fecha y hecho " + (i + 1)))];
    }
  },
  {
    id: "espiral", nombre: "Espiral del tiempo", cat: "Líneas de tiempo", desc: "Del pasado, en el centro, hacia el presente, en el borde.",
    param: { nombre: "Hechos", min: 5, max: 16, def: () => 9 },
    pintar(p, g, n) {
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      const { pt, r } = this.curva(g, n), P = Array.from({ length: 160 }, (_, i) => pt(i / 159));
      p.banda(cur(P), r * 0.55, p.a[1], { tope: "round" });
      p.l(cur(P), { guion: [r * 0.12, r * 0.12], detalle: true });
      for (let i = 0; i < n; i++) { const [x, y] = pt(this.t(i, n)); p.f(circ(x, y, r), i % 2 ? p.pal.papel : p.a[(i / 2) % 6 | 0]); p.f(circ(x, y, r * 0.86), "#ffffff", { detalle: true }); }
    },
    t: (i, n) => Math.sqrt((i + 0.15) / (n - 0.6)),
    curva(g, n) {
      const v = n > 10 ? 2.75 : 2.25, r = Math.min(g.W, g.H) * (n > 10 ? 0.075 : 0.092), RX = g.W / 2 - r * 1.25, RY = g.H * 0.46 - r * 1.1;
      return { r, pt: (t) => { const a = -Math.PI * 0.5 + t * v * Math.PI * 2, q = 0.04 + 0.96 * t; return [g.W / 2 + Math.cos(a) * RX * q, g.H * 0.535 + Math.sin(a) * RY * q]; } };
    },
    items(g, n) { const { pt, r } = this.curva(g, n); return [TIT(g, g.H * 0.04, "Espiral del tiempo", g.H * 0.05), ...Array.from({ length: n }, (_, i) => { const [x, y] = pt(this.t(i, n)); return T(g, x, y, "Año\nHecho " + (i + 1), r * 0.3, { fuente: "manrope" }); })]; }
  },

  /* --- escritura --- */
  {
    id: "libro", nombre: "Libro gigante", cat: "Escritura", desc: "Un cuento colectivo: cada hoja escribe una parte de la historia.",
    pintar(p, g) {
      const { W, H } = g, m = Math.min(W, H) * 0.035, x = W / 2;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      p.f(rec(m * 0.5, m * 1.3, W - m, H - m * 1.8, m), p.a[5]);
      for (let i = 3; i >= 0; i--) for (const s of [-1, 1]) {
        const d = i * m * 0.16, X = x + s * (W / 2 - m * 1.2 - d * 0.3);
        p.f((c) => { c.moveTo(x, m * 2.4 + d); c.quadraticCurveTo(x + s * W * 0.12, m * 0.9 + d, X, m * 1.7 + d); c.lineTo(X, H - m * 1.5 + d - m * 0.4); c.quadraticCurveTo(x + s * W * 0.12, H - m * 2.3 + d, x, H - m * 1.1 + d); c.closePath(); }, p.pal.papel);
      }
      p.l([[x, m * 2.4], [x, H - m * 1.1]], { lw: 1.3 });
      p.f([[W - m * 4, m * 0.5], [W - m * 2.8, m * 0.5], [W - m * 2.8, m * 3.1], [W - m * 3.4, m * 2.6], [W - m * 4, m * 3.1]], p.a[1]);
    },
    items(g) {
      const P = hojasDe(g), n = P.length, m = Math.min(g.W, g.H) * 0.035, medio = ["Un día…", "De pronto…", "Entonces…", "Mientras tanto…", "Lo que nadie esperaba…", "Al llegar la noche…", "Por suerte…", "Más tarde…"];
      return P.map(q => { const a = q.r === 0 ? m * 3.4 : 0, b = q.r === g.filas - 1 ? m * 2.2 : 0, x0 = Math.max(q.c * g.pw + g.pw * 0.07, m * 2), x1 = Math.min((q.c + 1) * g.pw - g.pw * 0.07, g.W - m * 2), y0 = q.r * g.ph + Math.max(a, g.ph * 0.06), y1 = (q.r + 1) * g.ph - Math.max(b, g.ph * 0.06); return Z(g, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, "escribir", "Parte " + (q.i + 1) + ". " + (!q.i ? "Había una vez…" : q.i === n - 1 ? "Y así fue como…" : medio[(q.i - 1) % medio.length]), { fondo: false }); });
    }
  },
  {
    id: "globos", nombre: "Globos de diálogo", cat: "Escritura", desc: "Un globo para cada estudiante: opiniones, preguntas o versos.",
    pintar(p, g) {
      p.f(rec(0, 0, g.W, g.H), p.a[4], { fondo: true });
      const rnd = azar(3);
      for (let i = 0; i < g.cols * g.filas * 5; i++) p.f(circ(rnd() * g.W, rnd() * g.H, g.pw * (0.015 + rnd() * 0.04)), p.a[i % 6], { detalle: true });
      hojasDe(g).forEach(q => {
        const w = g.pw * 0.43, h = g.ph * 0.37, s = (q.c + q.r) % 2 ? 1 : -1, y = q.y - g.ph * 0.04, col = [p.pal.papel, "#ffffff", p.a[1]][q.i % 3];
        const cola = pol([[q.x + s * w * 0.15, y + h * 0.8], [q.x + s * w * 0.75, y + h * 1.24], [q.x + s * w * 0.6, y + h * 0.72]]);
        if (q.i % 3 === 1) { const cs = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; cs.push(eli(q.x + Math.cos(t) * w * 0.74, y + Math.sin(t) * h * 0.76, w * 0.24, h * 0.23)); } p.u([eli(q.x, y, w * 0.85, h * 0.85), ...cs, circ(q.x + s * w * 0.62, y + h * 1.12, w * 0.09), circ(q.x + s * w * 0.8, y + h * 1.26, w * 0.055)], col); }
        else p.u([q.i % 3 ? eli(q.x, y, w, h) : rec(q.x - w, y - h, w * 2, h * 2, w * 0.3), cola], col);
      });
    },
    items: (g) => hojasDe(g).map(q => Z(g, q.x, q.y - g.ph * 0.04, g.pw * 0.6, g.ph * 0.46, "escribir", ["Yo opino que…", "Me pregunto…", "Propongo…"][q.i % 3], { fondo: false }))
  },
  {
    id: "periodico", nombre: "Periódico mural", cat: "Escritura", desc: "Una sección del periódico en cada hoja, bajo un gran titular.",
    pintar(p, g) {
      const m = g.pw * 0.05, y0 = g.ph * 0.24;
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      p.f(rec(m, m, g.W - 2 * m, y0 - m * 1.8), p.a[1]);
      p.l([[m, y0 - m * 0.35], [g.W - m, y0 - m * 0.35]], { lw: 1.6 });
      hojasDe(g).forEach(q => { const a = q.r ? q.r * g.ph + m : y0 + m * 0.2, b = (q.r + 1) * g.ph - m; p.f(rec(q.c * g.pw + m, a, g.pw - 2 * m, b - a, m * 0.6), "#ffffff"); p.f(rec(q.c * g.pw + m, a, g.pw - 2 * m, g.ph * 0.085, m * 0.6), p.a[(q.i * 2 + (q.r % 2)) % 6]); });
    },
    items(g) {
      const m = g.pw * 0.05, y0 = g.ph * 0.24, sec = [["Noticia del día", "escribir"], ["Nuestra foto", "pegar"], ["Entrevista", "responder"], ["Caricatura", "dibujar"], ["Opinión", "escribir"], ["Cultura", "pegar"], ["Deportes", "escribir"], ["Ciencia", "dibujar"], ["Clasificados", "escribir"], ["Historia del barrio", "responder"], ["Recomendados", "pegar"], ["Humor", "dibujar"]];
      const ind = { escribir: "Escribe la nota", pegar: "Pega aquí una imagen", responder: "Pregunta y respuesta", dibujar: "Dibuja aquí" };
      return [TIT(g, m + (y0 - m * 1.8) / 2, "El periódico del curso", g.ph * 0.11, { contorno: undefined }), ...hojasDe(g).flatMap(q => {
        const a = q.r ? q.r * g.ph + m : y0 + m * 0.2, b = (q.r + 1) * g.ph - m, s = sec[q.i % sec.length], y1 = a + g.ph * 0.085;
        return [T(g, q.x, a + g.ph * 0.044, s[0], g.ph * 0.042, { color: "#ffffff", contorno: "#3a2a20" }), Z(g, q.x, (y1 + b) / 2, g.pw - 4 * m, b - y1 - 1.4 * m, s[1], ind[s[1]])];
      })];
    }
  },

  /* --- organizadores --- */
  {
    id: "arbol", nombre: "Árbol de ideas", cat: "Organizadores", desc: "Raíces, tronco y copa: causas, tema central e ideas que crecen.",
    pintar(p, g) {
      const { W, H } = g, x = W / 2, yc = H * 0.36, ys = H * 0.8;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      p.f(suelo(olas(-1, W + 1, ys + H * 0.02, W * 0.6, H * 0.012), H + 1), p.pal.tierra);
      const cs = [], n = 13;
      for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; cs.push(eli(x + Math.cos(t) * W * 0.385, yc + Math.sin(t) * H * 0.245, W * 0.105, H * 0.095)); }
      p.u([eli(x, yc, W * 0.4, H * 0.26), ...cs], p.pal.pasto);
      const tr = W * 0.075;
      p.u([(c) => { c.moveTo(x - tr * 2, ys + H * 0.03); c.quadraticCurveTo(x - tr * 0.8, ys - H * 0.05, x - tr * 0.75, H * 0.56); c.lineTo(x + tr * 0.75, H * 0.56); c.quadraticCurveTo(x + tr * 0.8, ys - H * 0.05, x + tr * 2, ys + H * 0.03); c.closePath(); },
        ...[[-0.3, 0.42], [-0.13, 0.3], [0.13, 0.3], [0.3, 0.42]].map(([dx, dy]) => pol([[x - tr * 0.55 + dx * tr, H * 0.6], [x + W * dx - tr * 0.1, H * dy], [x + W * dx + tr * 0.1, H * dy], [x + tr * 0.55 + dx * tr, H * 0.6]])),
        ...[-0.32, -0.12, 0.12, 0.32].map(d => pol([[x + d * tr * 4 - tr * 0.5, ys], [x + W * d, H * (Math.abs(d) > 0.2 ? 0.9 : 0.96)], [x + d * tr * 4 + tr * 0.5, ys]]))], p.pal.madera);
      const rnd = azar(8);
      for (let i = 0; i < 26; i++) { const t = rnd() * 6.28, q = Math.sqrt(rnd()), X = x + Math.cos(t) * q * W * 0.43, Y = yc + Math.sin(t) * q * H * 0.28; if (Y < H * 0.55) p.f(hoja(X, Y, W * 0.028, rnd() * 6.28, 0.3), i % 4 ? p.pal.pasto2 : p.a[1], { detalle: true }); }
    },
    items(g) {
      const { W, H } = g, z = hojasDe(g).filter(q => { const dx = (q.x - W / 2) / (W * 0.44), dy = (q.y - H * 0.36) / (H * 0.3); return q.y < H * 0.62 && dx * dx + dy * dy < 1.35; });
      const jalar = (q) => [q.x + (W / 2 - q.x) * 0.12, q.y + (H * 0.36 - q.y) * 0.14];
      return [...z.map((q, i) => { const [x, y] = jalar(q); return Z(g, x, y, g.pw * 0.62, Math.min(g.ph * 0.42, H * 0.2), i % 2 ? "dibujar" : "escribir", "Idea " + (i + 1)); }),
        T(g, W / 2, H * 0.69, "Tema\ncentral", Math.min(W * 0.028, H * 0.035), { color: "#ffffff", contorno: "#3a2a20" }),
        ...hojasDe(g).filter(q => q.r === g.filas - 1).map((q, i) => Z(g, q.x, H * 0.91, g.pw * 0.74, H * 0.12, "responder", i % 2 ? "Raíz: ¿por qué ocurre?" : "Raíz: ¿de dónde viene?"))];
    }
  },
  {
    id: "camino", nombre: "Camino con paradas", cat: "Organizadores", desc: "Una carretera pasa por todas las hojas. Cada parada es un reto o un paso.",
    pintar(p, g) {
      const s = serpentina(g, 0.8), e = g.ph;
      p.f(rec(0, 0, g.W, g.H), p.pal.pasto, { fondo: true });
      const rnd = azar(21);
      for (let i = 0; i < g.cols * g.filas * 9; i++) { const x = rnd() * g.W, y = rnd() * g.H; for (const d of [-0.4, 0.4]) p.l([[x, y], [x + d * e * 0.02, y - e * 0.022]], { detalle: true, lw: 0.7, color: p.pal.pasto2 }); }
      p.banda(s.camino, e * 0.16, p.pal.roca);
      p.l(s.camino, { guion: [e * 0.035, e * 0.03], color: "#ffffff", lw: 1.6 });
      estaciones(g, 0.8).forEach((q, i) => {
        const x = q.mx + g.pw * 0.26, y = q.my - e * 0.085;
        p.f(rec(x - e * 0.008, y - e * 0.045, e * 0.016, e * 0.075), p.pal.madera);
        p.f(circ(q.mx, q.my, e * 0.058), p.a[i % 6]);
        p.f([[x - e * 0.05, y - e * 0.05], [x + e * 0.035, y - e * 0.05], [x + e * 0.062, y - e * 0.03], [x + e * 0.035, y - e * 0.01], [x - e * 0.05, y - e * 0.01]], p.a[1]);
        if (i % 2) arbol(p, q.mx - g.pw * 0.36, q.my + e * 0.18, e * 0.13, i % 4 === 1 ? 1 : 0); else p.f(eli(q.mx + g.pw * 0.34, q.my + e * 0.135, e * 0.04, e * 0.022), p.pal.roca);
      });
    },
    items: (g) => [TIT(g, g.ph * 0.1, "Nuestro camino", g.ph * 0.085), ...estaciones(g, 0.8).flatMap((q, i) => [Z(g, q.x, q.y - g.ph * 0.02, q.w, q.h - g.ph * 0.02, i % 2 ? "dibujar" : "escribir", "Parada " + (i + 1)), T(g, q.mx, q.my, String(i + 1), g.ph * 0.055, { fuente: "manrope", color: "#ffffff", contorno: "#3a2a20" })])]
  },
  {
    id: "rueda", nombre: "Rueda de conceptos", cat: "Organizadores", desc: "Un tema en el centro y sectores que el grupo completa.",
    param: { nombre: "Sectores", min: 4, max: 16, def: (g) => Math.min(12, Math.max(6, g.cols * g.filas)) },
    pintar(p, g, n) {
      const { W, H } = g, x = W / 2, y = H / 2, RX = W * 0.475, RY = H * 0.475;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2, b = a + (Math.PI * 2) / n;
        const sec = (q) => (c) => { c.moveTo(x, y); c.ellipse(x, y, RX * q, RY * q, 0, a, b); c.closePath(); };
        p.f(sec(1), p.a[i % 6]); p.f(sec(0.84), "#ffffff");
      }
      p.f(eli(x, y, RX * 0.3, RY * 0.3), p.a[1]); p.f(eli(x, y, RX * 0.26, RY * 0.26), "#ffffff", { detalle: true });
    },
    items(g, n) {
      const { W, H } = g;
      return [T(g, W / 2, H / 2, "Escribe\nel tema", Math.min(W * 0.036, H * 0.045)), ...Array.from({ length: n }, (_, i) => { const t = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2; return T(g, W / 2 + Math.cos(t) * W * 0.437, H / 2 + Math.sin(t) * H * 0.437, String(i + 1), Math.min(W, H) * 0.045, { color: "#ffffff", contorno: "#3a2a20", fuente: "manrope" }); })];
    }
  },
  {
    id: "piezas", nombre: "Rompecabezas de conceptos", cat: "Organizadores", desc: "Fichas gigantes que encajan: cada una guarda una idea.",
    param: { nombre: "Fichas", min: 4, max: 24, paso: 2, def: (g) => Math.max(4, g.cols * g.filas) },
    pintar(p, g, n) {
      const { c: cn, f } = cuadricula(n, g.W / g.H), m = Math.min(g.W, g.H) * 0.03, w = (g.W - 2 * m) / cn, h = (g.H - 2 * m) / f, k = Math.min(w, h) * 0.13;
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      for (let r = 0; r < f; r++) for (let c = 0; c < cn; c++) p.f(rec(m + c * w, m + r * h, w, h), p.a[(c + r * 2 + (r % 2)) % 6]);
      for (let r = 0; r < f; r++) for (let c = 0; c < cn; c++) {
        // Botón a la derecha y abajo: del color de esta ficha o de la vecina, alternando.
        const col = (cc, rr) => p.a[(cc + rr * 2 + (rr % 2)) % 6], x = m + c * w, y = m + r * h, s = (c + r) % 2 ? 1 : -1;
        const pega = (bx, by, dx, dy, color) => {
          // Solo la parte que sale de la ficha; luego se borra la línea que la separa.
          const cc = p.c, l = p.lw * 1.2, q = k * 3;
          cc.save(); cc.beginPath(); cc.rect(dx < 0 ? bx - q : dx > 0 ? bx : bx - q, dy < 0 ? by - q : dy > 0 ? by : by - q, dx ? q : q * 2, dy ? q : q * 2); cc.clip();
          p.u([circ(bx + dx * k * 0.75, by + dy * k * 0.75, k)], color); cc.restore();
          cc.save(); cc.fillStyle = p.esColor ? color : "#fff"; cc.fillRect(bx - (dx ? l : k * 0.62), by - (dy ? l : k * 0.62), dx ? l * 2 : k * 1.24, dy ? l * 2 : k * 1.24); cc.restore();
        };
        if (c < cn - 1) pega(x + w, y + h / 2, s, 0, s > 0 ? col(c, r) : col(c + 1, r));
        if (r < f - 1) pega(x + w / 2, y + h, 0, -s, s > 0 ? col(c, r + 1) : col(c, r));
      }
    },
    items(g, n) {
      const { c: cn, f } = cuadricula(n, g.W / g.H), m = Math.min(g.W, g.H) * 0.03, w = (g.W - 2 * m) / cn, h = (g.H - 2 * m) / f;
      return Array.from({ length: cn * f }, (_, i) => Z(g, m + ((i % cn) + 0.5) * w, m + (Math.floor(i / cn) + 0.5) * h, w * 0.56, h * 0.56, i % 3 === 1 ? "dibujar" : "escribir", "Concepto " + (i + 1)));
    }
  },

  /* --- ciencias sociales --- */
  {
    id: "relieve", nombre: "Paisaje con relieve", cat: "Ciencias sociales", desc: "Nevado, volcán, valle, río y mar para nombrar las formas del relieve.",
    pintar(p, g) {
      const { W, H } = g, w = (x) => x * W, h = (y) => y * H, u = Math.min(W, H);
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      sol(p, w(0.86), h(0.14), u * 0.06);
      nube(p, w(0.18), h(0.12), u * 0.11); nube(p, w(0.56), h(0.09), u * 0.09); nube(p, w(0.7), h(0.22), u * 0.07);
      p.f(suelo([[-1, h(0.42)], [w(0.1), h(0.36)], [w(0.2), h(0.41)], [w(0.34), h(0.33)], [w(0.5), h(0.4)], [w(0.66), h(0.34)], [w(0.82), h(0.39)], [W + 1, h(0.33)]], H), p.a[3], { lw: 0.8 });
      const pico = (x, y, a, b, col, nieve) => {
        p.f([[x - a, b], [x - a * 0.55, y + (b - y) * 0.52], [x - a * 0.4, y + (b - y) * 0.45], [x, y], [x + a * 0.3, y + (b - y) * 0.34], [x + a * 0.48, y + (b - y) * 0.4], [x + a, b]], col);
        if (nieve) p.f([[x - a * 0.27, y + (b - y) * 0.31], [x, y], [x + a * 0.26, y + (b - y) * 0.295], [x + a * 0.14, y + (b - y) * 0.27], [x + a * 0.06, y + (b - y) * 0.36], [x - a * 0.04, y + (b - y) * 0.26], [x - a * 0.14, y + (b - y) * 0.36]], "#ffffff");
      };
      pico(w(0.44), h(0.24), w(0.15), h(0.56), p.pal.roca, true); pico(w(0.12), h(0.27), w(0.17), h(0.58), p.pal.roca, true); pico(w(0.28), h(0.18), w(0.19), h(0.6), p.pal.roca, true);
      // Volcán
      p.u([circ(w(0.695), h(0.19), u * 0.03), circ(w(0.72), h(0.145), u * 0.04), circ(w(0.76), h(0.11), u * 0.05)], "#d8d0c8", { detalle: true });
      p.f((c) => { c.moveTo(w(0.52), h(0.6)); c.quadraticCurveTo(w(0.64), h(0.48), w(0.665), h(0.27)); c.lineTo(w(0.725), h(0.27)); c.quadraticCurveTo(w(0.75), h(0.48), w(0.88), h(0.6)); c.closePath(); }, p.pal.tierra);
      p.f((c) => { c.moveTo(w(0.665), h(0.27)); c.lineTo(w(0.725), h(0.27)); c.lineTo(w(0.74), h(0.38)); c.quadraticCurveTo(w(0.725), h(0.43), w(0.715), h(0.36)); c.quadraticCurveTo(w(0.7), h(0.5), w(0.69), h(0.37)); c.quadraticCurveTo(w(0.67), h(0.42), w(0.657), h(0.35)); c.closePath(); }, p.a[5]);
      p.f(suelo([[-1, h(0.55)], [w(0.15), h(0.5)], [w(0.33), h(0.57)], [w(0.52), h(0.52)], [w(0.7), h(0.57)], [w(0.88), h(0.53)], [W + 1, h(0.56)]], H), p.pal.pasto);
      p.f(suelo([[-1, h(0.66)], [w(0.2), h(0.61)], [w(0.42), h(0.68)], [w(0.62), h(0.63)], [w(0.82), h(0.67)], [W + 1, h(0.62)]], H), p.pal.pasto2);
      // Mar, playa, isla
      p.f(suelo([[w(0.3), H + 1], [w(0.42), h(0.9)], [w(0.55), h(0.83)], [w(0.72), h(0.8)], [w(0.88), h(0.745)], [W + 1, h(0.73)]], H + 1), p.pal.papel);
      p.f(suelo([[w(0.36), H + 1], [w(0.46), h(0.925)], [w(0.58), h(0.86)], [w(0.74), h(0.83)], [w(0.89), h(0.775)], [W + 1, h(0.76)]], H + 1), p.pal.agua);
      // Río: nace en el nevado y llega al mar.
      const rio = (c) => { c.moveTo(w(0.305), h(0.47)); c.bezierCurveTo(w(0.36), h(0.56), w(0.2), h(0.6), w(0.27), h(0.67)); c.bezierCurveTo(w(0.35), h(0.75), w(0.46), h(0.73), w(0.5), h(0.8)); c.quadraticCurveTo(w(0.53), h(0.86), w(0.6), h(0.88)); c.lineTo(w(0.67), h(0.855)); c.quadraticCurveTo(w(0.585), h(0.83), w(0.555), h(0.77)); c.bezierCurveTo(w(0.5), h(0.69), w(0.39), h(0.71), w(0.31), h(0.655)); c.bezierCurveTo(w(0.26), h(0.6), w(0.4), h(0.56), w(0.315), h(0.47)); c.closePath(); };
      p.f(rio, p.pal.agua);
      p.f(suelo([[w(0.36), H + 1], [w(0.46), h(0.93)], [w(0.58), h(0.865)], [w(0.74), h(0.835)], [w(0.89), h(0.78)], [W + 1, h(0.765)]], H + 1), p.pal.agua, { fondo: true }); // el río se abre al mar sin raya
      p.f(suelo([[w(0.8), h(0.93)], [w(0.84), h(0.895)], [w(0.89), h(0.89)], [w(0.94), h(0.93)]], h(0.94)), p.pal.pasto);
      for (const [x, y] of [[0.63, 0.93], [0.74, 0.88], [0.92, 0.83], [0.56, 0.96], [0.76, 0.965]]) p.l(cur(olas(w(x) - u * 0.035, w(x) + u * 0.035, h(y), u * 0.035, u * 0.005)), { detalle: true, color: "#ffffff" });
      [[0.05, 0.72, 0], [0.12, 0.76, 1], [0.18, 0.7, 0], [0.09, 0.85, 1], [0.2, 0.87, 0], [0.27, 0.92, 1], [0.7, 0.72, 1], [0.76, 0.7, 0], [0.84, 0.69, 1], [0.42, 0.63, 1], [0.48, 0.62, 0]].forEach(([x, y, t]) => arbol(p, w(x), h(y), u * 0.1, t));
      ave(p, w(0.6), h(0.17), u * 0.025); ave(p, w(0.48), h(0.14), u * 0.02);
    },
    items: (g) => [[0.3, 0.3, "Nevado"], [0.69, 0.5, "Volcán"], [0.38, 0.755, "Río"], [0.12, 0.62, "Valle"], [0.84, 0.86, "Mar"], [0.87, 0.915, "Isla"]].map(([x, y, t]) => T(g, x * g.W, y * g.H, t, Math.min(g.W * 0.024, g.H * 0.034), { fuente: "manrope", contorno: "#ffffff" }))
  },
  {
    id: "ciudad", nombre: "Ciudad", cat: "Ciencias sociales", desc: "Edificios, calle y transporte para hablar del territorio que habitamos.",
    pintar(p, g) {
      const { W, H } = g, u = Math.min(W, H), rnd = azar(14), yb = H * 0.8;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      sol(p, W * 0.12, H * 0.13, u * 0.055); nube(p, W * 0.38, H * 0.1, u * 0.11); nube(p, W * 0.78, H * 0.14, u * 0.13);
      let x = -W * 0.01;
      while (x < W) { const w = W * (0.05 + rnd() * 0.05), h = H * (0.36 + rnd() * 0.16); p.f(rec(x, yb - h, w, h), p.pal.roca, { lw: 0.8 }); x += w; }
      x = W * 0.015; let i = 0;
      while (x < W * 0.96) {
        const w = Math.min(W * (0.095 + rnd() * 0.055), W * 0.985 - x), h = H * (0.2 + rnd() * 0.34), y = yb - h, col = p.a[i % 6], t = i % 4;
        if (t === 1) p.f([[x - w * 0.06, y], [x + w / 2, y - H * 0.07], [x + w * 1.06, y]], p.a[(i + 3) % 6]);
        if (t === 2) { p.l([[x + w * 0.5, y], [x + w * 0.5, y - H * 0.08]], { lw: 1.4 }); p.f(circ(x + w / 2, y - H * 0.085, u * 0.008), p.a[5]); p.f(rec(x + w * 0.2, y - H * 0.025, w * 0.6, H * 0.025), col); }
        if (t === 3) p.f((c) => { c.moveTo(x + w * 0.1, y); c.arc(x + w / 2, y, w * 0.4, Math.PI, 0); c.closePath(); }, p.a[(i + 2) % 6]);
        p.f(rec(x, y, w, h), col);
        const nx = Math.max(2, Math.round(w / (u * 0.045))), ny = Math.max(2, Math.floor((h - H * 0.09) / (u * 0.06))), dx = w / nx, dy = (h - H * 0.085) / ny;
        for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) p.f(rec(x + dx * (a + 0.24), y + dy * (b + 0.28), dx * 0.52, dy * 0.52, u * 0.003), (a * 3 + b * 5 + i) % 4 ? "#fff6d8" : p.pal.agua, { detalle: true, lw: 0.7 });
        p.f(rec(x + w * 0.38, yb - H * 0.065, w * 0.24, H * 0.065, u * 0.006), p.pal.madera);
        x += w + W * 0.012; i++;
      }
      p.f(rec(-1, yb, W + 2, H * 0.035), p.pal.papel); p.f(rec(-1, yb + H * 0.035, W + 2, H), p.pal.roca);
      p.l([[0, H * 0.915], [W, H * 0.915]], { guion: [u * 0.05, u * 0.035], color: "#ffffff", lw: 2 });
      const carro = (cx, cy, s, col, bus) => p.en(cx, cy, 0, s, () => {
        if (bus) { p.f(rec(-1.3, -1, 2.6, 0.9, 0.12), col); for (let k = 0; k < 4; k++) p.f(rec(-1.15 + k * 0.6, -0.85, 0.46, 0.35, 0.04), "#eaf6fb", { detalle: true }); }
        else { p.f((c) => { c.moveTo(-0.62, -0.5); c.quadraticCurveTo(-0.45, -0.98, -0.2, -0.98); c.lineTo(0.25, -0.98); c.quadraticCurveTo(0.45, -0.98, 0.62, -0.5); c.closePath(); }, "#eaf6fb"); p.f(rec(-1, -0.55, 2, 0.45, 0.15), col); p.l([[0, -0.95], [0, -0.55]], { detalle: true }); }
        for (const q of bus ? [-0.8, 0.8] : [-0.55, 0.55]) { p.f(circ(q, -0.08, 0.2), "#4a4048"); p.f(circ(q, -0.08, 0.08), "#ffffff", { detalle: true }); }
      });
      carro(W * 0.2, H * 0.895, u * 0.05, p.a[5]); carro(W * 0.52, H * 0.9, u * 0.055, p.a[1], true); carro(W * 0.82, H * 0.895, u * 0.05, p.a[4]); carro(W * 0.36, H * 0.985, u * 0.055, p.a[2]); carro(W * 0.7, H * 0.985, u * 0.055, p.a[3]);
      for (const q of [0.06, 0.34, 0.66, 0.95]) arbol(p, W * q, yb + H * 0.018, u * 0.1);
    },
    items: () => []
  },
  {
    id: "barco", nombre: "Barco y mar", cat: "Ciencias sociales", desc: "Un barco de vela para viajes, migraciones, comercio y relatos.",
    pintar(p, g) {
      const { W, H } = g, u = Math.min(W, H), x = W * 0.5, yq = H * 0.7, S = Math.min(W * 0.36, H * 0.46);
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      sol(p, W * 0.87, H * 0.14, u * 0.06); nube(p, W * 0.14, H * 0.13, u * 0.12); nube(p, W * 0.88, H * 0.34, u * 0.1);
      p.f(suelo(olas(-1, W + 2, H * 0.66, W * 0.16, H * 0.012), H + 1), p.pal.agua2);
      p.en(x, yq, -0.02, S, () => {
        for (const [mx, top] of [[-0.42, -1.05], [0.08, -1.28], [0.52, -0.95]]) p.f(rec(mx - 0.017, top, 0.034, -top), p.pal.madera);
        p.l([[-0.42, -1.05], [0.08, -1.28], [0.52, -0.95], [1.06, -0.36]], { detalle: true, lw: 0.6 }); p.l([[-0.42, -1.05], [-0.86, -0.33]], { detalle: true, lw: 0.6 });
        const vela = (vx, y0, y1, a, b, col, marca) => {
          p.f((c) => { c.moveTo(vx - a, y0); c.lineTo(vx + a, y0); c.quadraticCurveTo(vx + b + 0.08, (y0 + y1) / 2, vx + b, y1); c.quadraticCurveTo(vx, y1 - 0.09, vx - b, y1); c.quadraticCurveTo(vx - a + 0.03, (y0 + y1) / 2, vx - a, y0); c.closePath(); }, col);
          p.f(rec(vx - a - 0.03, y0 - 0.02, a * 2 + 0.06, 0.03, 0.01), p.pal.madera);
          if (marca) p.f(marca(vx + 0.02, (y0 + y1) / 2 - 0.02), p.a[5], { detalle: true });
        };
        vela(-0.42, -0.98, -0.68, 0.14, 0.18, "#fffaf0"); vela(-0.42, -0.64, -0.26, 0.19, 0.23, "#fffaf0");
        vela(0.08, -1.2, -0.84, 0.17, 0.22, "#fffaf0"); vela(0.08, -0.8, -0.27, 0.23, 0.28, p.a[1], (a, b) => estrella(a, b, 0.11, 8, 0.45));
        vela(0.55, -0.88, -0.6, 0.12, 0.15, "#fffaf0"); vela(0.55, -0.56, -0.25, 0.15, 0.18, "#fffaf0");
        p.f([[0.08, -1.28], [0.08, -1.42], [0.3, -1.37], [0.1, -1.33]], p.a[5]);
        p.f([[0.86, -0.27], [1.12, -0.42], [1.13, -0.38], [0.9, -0.2]], p.pal.madera);
        p.f((c) => { c.moveTo(-0.92, -0.38); c.lineTo(-0.58, -0.36); c.lineTo(-0.55, -0.2); c.lineTo(0.62, -0.2); c.lineTo(0.66, -0.3); c.lineTo(0.96, -0.28); c.quadraticCurveTo(0.86, 0.08, 0.6, 0.2); c.lineTo(-0.66, 0.2); c.quadraticCurveTo(-0.84, 0, -0.92, -0.38); c.closePath(); }, p.pal.madera);
        for (const q of [-0.09, 0.01]) p.l((c) => { c.moveTo(-0.86 + (q + 0.09) * 0.4, q); c.lineTo(0.88 - (q + 0.09) * 0.6, q); }, { detalle: true, lw: 0.7 });
        for (let k = 0; k < 6; k++) p.f(circ(-0.5 + k * 0.2, -0.04, 0.036), p.a[1], { detalle: true });
        for (let k = 0; k < 2; k++) p.f(rec(-0.84 + k * 0.12, -0.3, 0.075, 0.09, 0.01), "#fff6d8", { detalle: true });
      });
      p.f(suelo(olas(-1, W + 2, H * 0.755, W * 0.14, H * 0.016, 1), H + 1), p.pal.agua);
      p.f(suelo(olas(-1, W + 2, H * 0.84, W * 0.12, H * 0.014, 2), H + 1), p.pal.agua2);
      const pez = (px, py, s, col, d) => { p.f([[px - d * s * 0.8, py], [px - d * s * 1.35, py - s * 0.4], [px - d * s * 1.35, py + s * 0.4]], col); p.f(eli(px, py, s, s * 0.52), col); p.f(circ(px + d * s * 0.55, py - s * 0.1, s * 0.1), "#ffffff", { detalle: true }); p.l((c) => { c.arc(px + d * s * 0.05, py, s * 0.42, d > 0 ? -0.8 : Math.PI - 0.8, d > 0 ? 0.8 : Math.PI + 0.8); }, { detalle: true }); };
      pez(W * 0.14, H * 0.93, u * 0.035, p.a[0], 1); pez(W * 0.27, H * 0.9, u * 0.026, p.a[1], 1); pez(W * 0.72, H * 0.945, u * 0.04, p.a[5], -1); pez(W * 0.88, H * 0.9, u * 0.028, p.a[1], -1); pez(W * 0.48, H * 0.93, u * 0.03, p.a[3], 1);
      ave(p, W * 0.24, H * 0.27, u * 0.03); ave(p, W * 0.17, H * 0.33, u * 0.022); ave(p, W * 0.74, H * 0.22, u * 0.025);
    },
    items: () => []
  },
  {
    id: "plaza", nombre: "Plaza de pueblo", cat: "Ciencias sociales", desc: "Iglesia, casas de balcón, fuente y árboles: la vida del pueblo.",
    pintar(p, g) {
      const { W, H } = g, u = Math.min(W, H), yb = H * 0.72, cx = W / 2;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      sol(p, W * 0.1, H * 0.12, u * 0.05); nube(p, W * 0.28, H * 0.12, u * 0.1); nube(p, W * 0.8, H * 0.1, u * 0.12);
      p.f(suelo([[-1, H * 0.42], [W * 0.15, H * 0.33], [W * 0.32, H * 0.42], [W * 0.68, H * 0.38], [W * 0.86, H * 0.3], [W + 1, H * 0.4]], H), p.pal.pasto2);
      const cw = W * 0.155;
      const casa = (x, alto, col, i) => {
        const y = yb - alto;
        p.f(rec(x, y, cw, alto), i % 2 ? "#fffaf0" : col);
        p.f([[x - cw * 0.06, y + H * 0.012], [x + cw * 0.05, y - H * 0.055], [x + cw * 0.95, y - H * 0.055], [x + cw * 1.06, y + H * 0.012]], p.a[0]);
        for (let k = 1; k < 7; k++) p.l([[x + cw * (0.05 + k * 0.13), y - H * 0.052], [x + cw * (k * 0.155 - 0.04), y + H * 0.009]], { detalle: true, lw: 0.6 });
        for (const q of [0.12, 0.57]) { p.f(rec(x + cw * q, y + alto * 0.16, cw * 0.31, alto * 0.27), col === p.a[4] ? p.pal.madera : p.a[4]); p.l([[x + cw * (q + 0.155), y + alto * 0.16], [x + cw * (q + 0.155), y + alto * 0.43]], { detalle: true }); }
        p.f(rec(x + cw * 0.05, y + alto * 0.42, cw * 0.9, alto * 0.03), p.pal.madera); p.f(rec(x + cw * 0.05, y + alto * 0.52, cw * 0.9, alto * 0.03), p.pal.madera);
        for (let k = 0; k <= 10; k++) p.l([[x + cw * (0.07 + k * 0.086), y + alto * 0.45], [x + cw * (0.07 + k * 0.086), y + alto * 0.52]], { detalle: true, lw: 0.6 });
        p.f((c) => { c.moveTo(x + cw * 0.36, yb); c.lineTo(x + cw * 0.36, yb - alto * 0.24); c.arc(x + cw * 0.5, yb - alto * 0.24, cw * 0.14, Math.PI, 0); c.lineTo(x + cw * 0.64, yb); c.closePath(); }, p.pal.madera);
        for (const q of [0.09, 0.73]) p.f(rec(x + cw * q, yb - alto * 0.27, cw * 0.18, alto * 0.16), p.pal.agua, { detalle: true });
      };
      [[0.005, 0.26, 1], [0.165, 0.3, 4], [0.68, 0.29, 2], [0.84, 0.25, 5]].forEach(([x, a, c], i) => casa(W * x, H * a, p.a[c], i));
      // Iglesia
      const iw = W * 0.24, it = yb - H * 0.32;
      p.f(rec(cx - iw * 0.5, it, iw, yb - it), "#fffaf0");
      p.f([[cx - iw * 0.32, it], [cx, it - H * 0.1], [cx + iw * 0.32, it]], p.a[1]);
      p.l([[cx, it - H * 0.1], [cx, it - H * 0.155]], { lw: 1.6 }); p.l([[cx - W * 0.012, it - H * 0.137], [cx + W * 0.012, it - H * 0.137]], { lw: 1.6 });
      for (const s of [-1, 1]) {
        const tx = cx + s * iw * 0.42, tw = iw * 0.27, ty = it - H * 0.1;
        p.f(rec(tx - tw / 2, ty, tw, yb - ty), p.pal.papel); p.f([[tx - tw * 0.62, ty], [tx, ty - H * 0.09], [tx + tw * 0.62, ty]], p.a[0]);
        p.f((c) => { c.moveTo(tx - tw * 0.25, ty + H * 0.085); c.lineTo(tx - tw * 0.25, ty + H * 0.045); c.arc(tx, ty + H * 0.045, tw * 0.25, Math.PI, 0); c.lineTo(tx + tw * 0.25, ty + H * 0.085); c.closePath(); }, p.pal.roca);
        p.f(circ(tx, ty + H * 0.06, tw * 0.13), p.a[1], { detalle: true }); p.f(rec(tx - tw * 0.18, ty + H * 0.2, tw * 0.36, H * 0.06, tw * 0.18), p.pal.agua);
      }
      p.f(circ(cx, it + H * 0.075, iw * 0.11), p.a[4]); for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 4; p.l([[cx - Math.cos(t) * iw * 0.11, it + H * 0.075 - Math.sin(t) * iw * 0.11], [cx + Math.cos(t) * iw * 0.11, it + H * 0.075 + Math.sin(t) * iw * 0.11]], { detalle: true }); }
      p.f((c) => { c.moveTo(cx - iw * 0.13, yb); c.lineTo(cx - iw * 0.13, yb - H * 0.09); c.arc(cx, yb - H * 0.09, iw * 0.13, Math.PI, 0); c.lineTo(cx + iw * 0.13, yb); c.closePath(); }, p.pal.madera); p.l([[cx, yb], [cx, yb - H * 0.09 - iw * 0.13]], { detalle: true });
      p.f(rec(-1, yb, W + 2, H), p.pal.tierra);
      for (let r = 1; r < 5; r++) p.l([[0, yb + H * 0.28 * (r / 5) ** 1.5], [W, yb + H * 0.28 * (r / 5) ** 1.5]], { detalle: true, lw: 0.6 });
      for (let k = -9; k <= 9; k++) p.l([[cx + k * W * 0.07, yb], [cx + k * W * 0.13, H]], { detalle: true, lw: 0.6 });
      // Fuente
      const fy = H * 0.9;
      p.f(eli(cx, fy, W * 0.13, H * 0.045), p.pal.roca); p.f(eli(cx, fy - H * 0.008, W * 0.11, H * 0.032), p.pal.agua);
      p.f(rec(cx - W * 0.012, fy - H * 0.1, W * 0.024, H * 0.1), p.pal.roca); p.f(eli(cx, fy - H * 0.1, W * 0.055, H * 0.018), p.pal.agua); p.f(circ(cx, fy - H * 0.13, u * 0.014), p.pal.roca);
      for (const s of [-1, 1]) for (const q of [0.035, 0.07]) p.l((c) => { c.moveTo(cx, fy - H * 0.14); c.quadraticCurveTo(cx + s * W * q, fy - H * 0.16, cx + s * W * q * 1.25, fy - H * 0.02); }, { detalle: true, color: p.pal.agua2 });
      for (const [x, y, s] of [[0.08, 0.9, 0.2], [0.92, 0.9, 0.2], [0.24, 0.83, 0.15], [0.76, 0.83, 0.15]]) { arbol(p, W * x, H * y, u * s); p.f(eli(W * x, H * y, u * s * 0.17, u * s * 0.04), p.a[2]); }
      for (const s of [-1, 1]) p.en(cx + s * W * 0.27, H * 0.95, 0, u * 0.05, () => { p.f(rec(-1.1, -0.9, 2.2, 0.3, 0.08), p.pal.madera); p.f(rec(-1.1, -0.45, 2.2, 0.2, 0.08), p.pal.madera); for (const q of [-0.85, 0.85]) p.f(rec(q - 0.07, -0.25, 0.14, 0.45), p.pal.roca); });
    },
    items: () => []
  },
  {
    id: "mapamundi", nombre: "Mapamundi sencillo", cat: "Ciencias sociales", desc: "Los continentes para ubicar rutas, culturas, climas o noticias.",
    medidas(g) {
      const my = (l) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * (l * Math.PI) / 180)), a = my(83.6), b = my(-79), w = Math.min(g.W * 0.97, ((g.H * 0.86) / (a - b)) * Math.PI * 2), h = Math.min(g.H * 0.86, ((w / (Math.PI * 2)) * (a - b)) * 1.18);
      const x0 = (g.W - w) / 2, y0 = (g.H - h) / 2 + g.H * 0.025;
      return { x0, y0, w, h, pt: (lon, lat) => [x0 + ((lon + 180) / 360) * w, y0 + ((a - my(Math.max(-79, Math.min(83.6, lat)))) / (a - b)) * h] };
    },
    pintar(p, g) {
      const { x0, y0, w, h, pt } = this.medidas(g), u = Math.min(g.W, g.H), rnd = azar(4);
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      p.f(rec(x0, y0, w, h, u * 0.02), p.pal.agua);
      p.c.save(); p.c.beginPath(); rec(x0, y0, w, h, u * 0.02)(p.c); p.c.clip();
      for (const lat of [66.5, 23.5, 0, -23.5, -66.5]) p.l([pt(-180, lat), pt(180, lat)], { detalle: true, lw: lat ? 0.5 : 0.9, guion: lat ? [u * 0.012, u * 0.012] : undefined, color: "#ffffff" });
      for (let i = 0; i < 26; i++) { const [x, y] = pt(rnd() * 360 - 180, rnd() * 120 - 62); p.l(cur(olas(x - u * 0.014, x + u * 0.014, y, u * 0.014, u * 0.003)), { detalle: true, lw: 0.6, color: p.pal.agua2 }); }
      // Color por continente: el centro de cada masa de tierra decide.
      const color = (lo, la) => (la < -58 ? "#ffffff" : lo < -30 ? (la > 12 ? p.a[0] : p.a[2]) : la < -9 && lo > 100 ? p.a[3] : lo > 40 && la > -11 ? p.a[1] : la > 35 ? p.a[1] : p.a[5]);
      for (const t of TIERRA) {
        const P = []; let sx = 0, sy = 0; for (let i = 0; i < t.length; i += 2) { P.push(pt(t[i], t[i + 1])); sx += t[i]; sy += t[i + 1]; }
        p.f(P, color((sx / t.length) * 2, (sy / t.length) * 2), { lw: 0.8 });
      }
      // África y Europa van unidas a Asia en el mapa: a color, cada una con el suyo.
      if (p.esColor) for (const [zona, col] of [[AFRICA, p.a[5]], [EUROPA, p.a[4]]]) {
        const t = TIERRA[0], P = []; for (let i = 0; i < t.length; i += 2) P.push(pt(t[i], t[i + 1]));
        p.c.save(); p.c.beginPath(); pol(zona.map(q => pt(...q)))(p.c); p.c.clip(); p.f(P, col, { lw: 0.8 }); p.c.restore();
      }
      p.c.restore();
      p.l((c) => { rec(x0, y0, w, h, u * 0.02)(c); }, { lw: 1.4 });
      const [rx, ry] = pt(-135, -42), R = u * 0.05;
      p.f(circ(rx, ry, R), p.pal.papel); p.f(estrella(rx, ry, R * 1.3, 4, 0.22), p.a[0]); p.f(estrella(rx, ry, R * 0.7, 4, 0.3, -Math.PI / 4), p.a[1], { detalle: true });
    },
    items(g) {
      const { pt } = this.medidas(g), t = Math.min(g.W * 0.017, g.H * 0.026), E = { fuente: "manrope", contorno: "#ffffff" };
      return [TIT(g, g.H * 0.045, "Nuestro mundo", g.H * 0.055), ...[[-103, 47, "América\ndel Norte"], [-59, -10, "América\ndel Sur"], [18, 6, "África"], [22, 52, "Europa"], [92, 48, "Asia"], [134, -25, "Oceanía"], [30, -76, "Antártida"]].map(([a, b, s]) => T(g, ...pt(a, b), s, t, E)), ...[[-140, 8, "Océano\nPacífico"], [-34, 28, "Océano\nAtlántico"], [78, -28, "Océano\nÍndico"]].map(([a, b, s]) => T(g, ...pt(a, b), s, t * 0.85, { ...E, contorno: undefined, negrita: false }))];
    }
  },

  /* --- convivencia --- */
  {
    id: "manos", nombre: "Manos unidas", cat: "Convivencia", desc: "Brazos de todo el curso que se encuentran en el centro.",
    param: { nombre: "Manos", min: 6, max: 18, def: (g) => Math.min(14, Math.max(8, g.cols * g.filas)) },
    pintar(p, g, n) {
      const { W, H } = g, x = W / 2, y = H * 0.53, m = Math.min(W, H), s = Math.min(m * 0.27, (Math.PI * 2 * m * 0.34) / n * 1.25), PIEL = ["#f2c9a2", "#c98d5e", "#8d5a3a", "#e0ab7c", "#6b4229", "#d79a6c"];
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2, L = Math.hypot(W, H); if (i % 2) p.f([[x, y], [x + Math.cos(t) * L, y + Math.sin(t) * L], [x + Math.cos(t + 0.35) * L, y + Math.sin(t + 0.35) * L]], p.pal.papel, { fondo: true }); }
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + 0.13, q = m * 0.13 + s * 0.94, X = x + Math.cos(t) * q, Y = y + Math.sin(t) * q;
        mano(p, X, Y, t - Math.PI / 2, s, PIEL[i % 6], (Math.hypot(W, H) * 0.6) / s);
        // Manga de cada brazo
        p.en(X, Y, t - Math.PI / 2, s, () => { const L = (Math.hypot(W, H) * 0.6) / s; p.f(rec(-0.21, 0.42, 0.42, L), p.a[i % 6]); p.f(rec(-0.235, 0.36, 0.47, 0.13, 0.05), p.a[(i + 2) % 6]); if (i % 2) for (let k = 0; k < L && k < 9; k++) p.l([[-0.21, 0.75 + k * 0.28], [0.21, 0.75 + k * 0.28]], { detalle: true }); else for (let k = 0; k < 9; k++) p.f(circ(0, 0.72 + k * 0.32, 0.06), "#ffffff", { detalle: true }); });
      }
      p.f(corazon(x, y, m * 0.17), p.a[5]);
    },
    items: (g) => [T(g, g.W / 2, g.H * 0.525, "Juntos", Math.min(g.W, g.H) * 0.034, { color: "#ffffff", contorno: "#3a2a20" })]
  },
  {
    id: "acuerdos", nombre: "Acuerdos del curso", cat: "Convivencia", desc: "Un pergamino con los compromisos que escribe cada grupo.",
    pintar(p, g) {
      const { W, H } = g, m = Math.min(W, H), a = m * 0.055, r = m * 0.045;
      p.f(rec(0, 0, W, H), p.a[4], { fondo: true });
      const rnd = azar(2); for (let i = 0; i < 40; i++) p.f(estrella(rnd() * W, rnd() * H, m * 0.018, 5), p.a[1], { detalle: true });
      p.f((c) => { c.moveTo(a, a); c.lineTo(W - a, a); for (let i = 1; i <= 12; i++) c.lineTo(W - a - (i % 2 ? m * 0.012 : 0), a + ((H - 2 * a) * i) / 12); c.lineTo(a, H - a); for (let i = 11; i >= 0; i--) c.lineTo(a + (i % 2 ? m * 0.012 : 0), a + ((H - 2 * a) * i) / 12); c.closePath(); }, p.pal.papel);
      for (const y of [a, H - a]) { p.f(rec(a * 0.35, y - r, W - a * 0.7, r * 2, r), p.pal.tierra); for (const x of [a * 0.35 + r, W - a * 0.35 - r]) { p.f(circ(x, y, r), p.pal.madera); p.f(circ(x, y, r * 0.45), p.pal.tierra, { detalle: true }); } }
      const y1 = this.tope(g); p.l([[W * 0.2, y1 - m * 0.012], [W * 0.8, y1 - m * 0.012]], { lw: 1.4 }); for (const x of [0.2, 0.8]) p.f(corazon(W * x, y1 - m * 0.012, m * 0.03), p.a[5]);
    },
    tope: (g) => Math.min(g.W, g.H) * 0.105 + g.ph * 0.14,
    items(g) {
      const m = Math.min(g.W, g.H), y1 = this.tope(g);
      return [TIT(g, m * 0.105 + g.ph * 0.055, "Nuestros acuerdos", g.ph * 0.09, { contorno: undefined }), ...hojasDe(g).map(q => {
        const x0 = Math.max(q.c * g.pw + g.pw * 0.07, m * 0.09), x2 = Math.min((q.c + 1) * g.pw - g.pw * 0.07, g.W - m * 0.09), a = q.r ? q.r * g.ph + g.ph * 0.05 : y1 + m * 0.015, b = q.r === g.filas - 1 ? g.H - m * 0.12 : (q.r + 1) * g.ph - g.ph * 0.05;
        return Z(g, (x0 + x2) / 2, (a + b) / 2, x2 - x0, b - a, "escribir", "Acuerdo " + (q.i + 1) + ". Nos comprometemos a…");
      })];
    }
  },
  {
    id: "colcha", nombre: "Colcha de retazos", cat: "Convivencia", desc: "Retazos con estampados y retazos libres para que cada quien ponga el suyo.",
    pintar(p, g) {
      const n = g.cols * 2, f = g.filas * 2, w = g.pw / 2, h = g.ph / 2, d = Math.min(w, h) * 0.07;
      for (let r = 0; r < f; r++) for (let c = 0; c < n; c++) {
        const x = c * w, y = r * h, i = (c * 2 + r * 3) % 6, libre = (c + r) % 2 === 1, cx = x + w / 2, cy = y + h / 2, m = Math.min(w, h), k = Math.floor((c + r * n) / 2) % 6;
        p.f(rec(x, y, w, h), libre ? p.pal.papel : p.a[i]);
        if (!libre) {
          const C2 = p.a[(i + 1) % 6], C3 = p.a[(i + 3) % 6];
          p.c.save(); p.c.beginPath(); rec(x, y, w, h)(p.c); p.c.clip();
          if (k === 0) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) p.f(corazon(x + (w * (a + 0.5)) / 3, y + (h * (b + 0.5)) / 3, m * 0.2), (a + b) % 2 ? C2 : "#ffffff");
          if (k === 1) for (let a = 1; a < 7; a += 2) p.f(rec(x + (w * a) / 7, y - 1, w / 7, h + 2), C2);
          if (k === 2) flor(p, cx, cy, m * 0.42, C2, C3, 8);
          if (k === 3) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) p.f([[x + (w * a) / 4, y + (h * b) / 4], [x + (w * (a + 1)) / 4, y + (h * b) / 4], [x + (w * a) / 4, y + (h * (b + 1)) / 4]], (a + b) % 2 ? C2 : "#ffffff");
          if (k === 4) { p.f(estrella(cx, cy, m * 0.46, 8, 0.6), C2); p.f(estrella(cx, cy, m * 0.28, 8, 0.6), "#ffffff"); p.f(circ(cx, cy, m * 0.09), C3); }
          if (k === 5) for (let b = 0; b < 6; b++) p.f(suelo(olas(x - 1, x + w + 1, y + (h * (b + 0.5)) / 6, w / 2.5, h * 0.03, b), y + h + 1), b % 2 ? C2 : p.a[i]);
          p.c.restore(); p.l((q) => { rec(x, y, w, h)(q); });
        }
        p.l((q) => { rec(x + d, y + d, w - 2 * d, h - 2 * d, d * 0.4)(q); }, { guion: [d * 0.7, d * 0.55], detalle: true, lw: 0.9, color: libre ? p.a[i] : "#ffffff" });
      }
    },
    items: (g) => [T(g, g.pw * 0.75, g.ph * 0.25, "Tu retazo", Math.min(g.pw * 0.07, 1.6), { fuente: "mano" })]
  },
  {
    id: "bienvenida", nombre: "Bienvenida", cat: "Convivencia", desc: "Letras gigantes, globos y banderines para recibir al curso.",
    pintar(p, g) {
      const { W, H } = g, u = Math.min(W, H), rnd = azar(12);
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * H, t = i % 3, s = u * 0.012; if (y > H * 0.36 && y < H * 0.64) continue; if (t === 0) p.f(circ(x, y, s * 0.6), p.a[i % 6], { detalle: true }); else if (t === 1) p.f(estrella(x, y, s * 1.4, 5), p.a[i % 6], { detalle: true }); else p.f(rec(x, y, s * 1.6, s * 0.7), p.a[i % 6], { detalle: true }); }
      const guir = (y, A, n, k0) => { const q = (t) => [W * t, y + A * 4 * t * (1 - t)]; p.l(cur(Array.from({ length: 21 }, (_, i) => q(i / 20)))); for (let i = 0; i < n; i++) { const a = q((i + 0.12) / n), b = q((i + 0.88) / n); p.f([a, b, [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + (b[0] - a[0]) * 1.15]], p.a[(i + k0) % 6]); } };
      guir(H * 0.02, H * 0.09, Math.round(W / (u * 0.085)), 0);
      const globo = (x, y, r, col) => { p.l((c) => { c.moveTo(x, y + r * 1.25); c.bezierCurveTo(x + r * 0.7, y + r * 2.2, x - r * 0.7, y + r * 3, x + r * 0.2, y + r * 4.2); }); p.f([[x - r * 0.15, y + r * 1.4], [x, y + r * 1.12], [x + r * 0.15, y + r * 1.4]], col); p.f(eli(x, y, r, r * 1.2), col); p.f(eli(x - r * 0.42, y - r * 0.5, r * 0.13, r * 0.27, 0.5), "#ffffff", { detalle: true }); };
      [[0.09, 0.23, 0.05, 0], [0.18, 0.3, 0.042, 3], [0.91, 0.23, 0.05, 1], [0.82, 0.3, 0.042, 5]].forEach(([x, y, r, c]) => globo(W * x, H * y, u * r, p.a[c]));
      const n = Math.max(5, Math.round(W / (u * 0.2))); // Siluetas del curso con los brazos en alto
      for (let i = 0; i < n; i++) { const x = (W * (i + 0.5)) / n, s = u * (0.125 + (i % 3) * 0.012), y = H + s * 0.12, piel = ["#f2c9a2", "#c98d5e", "#8d5a3a", "#e0ab7c"][i % 4]; p.en(x, y, 0, s, () => { for (const k of [-1, 1]) { p.f(capsula(k * 0.24, -0.88, k * 0.52, -1.5, 0.075), piel); } p.f((c) => { c.moveTo(-0.32, 0); c.lineTo(-0.32, -0.72); c.quadraticCurveTo(-0.3, -1.02, 0, -1.02); c.quadraticCurveTo(0.3, -1.02, 0.32, -0.72); c.lineTo(0.32, 0); c.closePath(); }, p.a[(i * 2 + 1) % 6]); p.f(circ(0, -1.32, 0.27), piel); p.f((c) => { c.arc(0, -1.36, 0.285, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(0, -1.6, -0.285, -1.36); c.closePath(); }, "#4a2f20"); for (const k of [-1, 1]) p.f(circ(k * 0.09, -1.3, 0.02), "#2a1d14", { detalle: true }); p.l((c) => { c.arc(0, -1.27, 0.12, 0.35, Math.PI - 0.35); }, { detalle: true }); }); }
    },
    items(g) {
      const t = T(g, g.W / 2, g.H * 0.5, "¡Bienvenidos!", 1, { fuente: "manrope", color: "#ffffff", contorno: "#1f1712" });
      t.tam = Math.min(g.H * 0.2, (g.W * 0.92) / cajaItem(t).w);
      return [t];
    }
  },

  /* --- arte y patrones --- */
  {
    id: "mandala", nombre: "Mandala gigante", cat: "Arte y patrones", desc: "Anillos de pétalos que crecen desde el centro del mural.",
    param: { nombre: "Pétalos", min: 8, max: 24, paso: 2, def: () => 16 },
    pintar(p, g, n) {
      const { W, H } = g;
      p.f(rec(0, 0, W, H), p.pal.papel, { fondo: true });
      const rueda = (x, y, R, k) => {
        const anillo = (r, fn, m = k, des = 0) => { for (let i = 0; i < m; i++) { const t = ((i + des) / m) * Math.PI * 2; p.en(x + Math.cos(t) * r * R, y + Math.sin(t) * r * R, t + Math.PI / 2, R, () => fn(i)); } };
        const petalo = (l, w) => (c) => { c.moveTo(0, 0); c.bezierCurveTo(-w, -l * 0.35, -w * 0.8, -l * 0.75, 0, -l); c.bezierCurveTo(w * 0.8, -l * 0.75, w, -l * 0.35, 0, 0); c.closePath(); };
        const w = (Math.PI / k) * 1.15;
        p.f(circ(x, y, R), p.a[3]); anillo(0.955, () => p.f(circ(0, 0, 0.022), p.a[1], { detalle: true }), k * 2);
        p.f(circ(x, y, R * 0.91), p.pal.papel);
        anillo(0.6, (i) => { p.f(petalo(0.3, w * 0.85), p.a[4]); }, k, 0.5);
        anillo(0.56, (i) => { p.f(petalo(0.33, w * 0.78), p.a[i % 2 ? 0 : 1]); p.f(petalo(0.23, w * 0.45), "#ffffff", { detalle: true }); p.f(circ(0, -0.2, 0.017), p.a[5], { detalle: true }); });
        p.f(circ(x, y, R * 0.6), p.a[2]); anillo(0.565, () => p.f((c) => { c.moveTo(-w * 0.27, 0.02); c.quadraticCurveTo(0, -0.06, w * 0.27, 0.02); c.closePath(); }, "#ffffff", { detalle: true }), k * 2);
        p.f(circ(x, y, R * 0.53), p.pal.papel);
        anillo(0.29, () => p.f(petalo(0.23, w * 0.5), p.a[5]), k, 0.5);
        anillo(0.24, (i) => { p.f(petalo(0.24, w * 0.44), p.a[i % 2 ? 3 : 4]); p.l([[0, -0.03], [0, -0.17]], { detalle: true }); });
        p.f(circ(x, y, R * 0.27), p.a[1]); anillo(0.235, () => p.f(circ(0, 0, 0.018), "#ffffff", { detalle: true }), k);
        const k2 = Math.max(6, k / 2);
        anillo(0.04, (i) => p.f(petalo(0.165, (Math.PI / k2) * 0.17), p.a[i % 2 ? 0 : 5]), k2); p.f(circ(x, y, R * 0.062), p.a[1]); p.f(circ(x, y, R * 0.03), "#ffffff", { detalle: true });
      };
      const R = Math.min(W, H) * 0.48, q = Math.min(R * 0.55, Math.hypot(W / 2, H / 2) - R);
      for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) rueda(x, y, q * 0.98, Math.max(8, Math.round(n / 4) * 2));
      if (W > H * 1.45 || H > W * 1.45) for (const s of [-1, 1]) { const L = (Math.max(W, H) / 2 - R) * 0.5 + R; if (W > H) rueda(W / 2 + s * L, H / 2, (W / 2 - R) * 0.36, 8); else rueda(W / 2, H / 2 + s * L, (H / 2 - R) * 0.36, 8); }
      rueda(W / 2, H / 2, R, n);
    },
    items: () => []
  },
  {
    id: "vitral", nombre: "Vitral", cat: "Arte y patrones", desc: "Un amanecer en vidrios de colores con plomos gruesos.",
    pintar(p, g) {
      const { W, H } = g, x = W / 2, y = H * 0.66, L = Math.hypot(W, H), n = 18, R0 = Math.min(W, H) * 0.17, an = 7;
      const V = (i, j) => { const t = -Math.PI + (i / n) * Math.PI, r = R0 + ((L - R0) * (j / an) ** 1.25) * 0.86; return [x + Math.cos(t + (j % 2 ? 0.5 / n * Math.PI : 0)) * r, y + Math.sin(t + (j % 2 ? 0.5 / n * Math.PI : 0)) * r]; };
      p.f(rec(0, 0, W, H), p.pal.agua2);
      for (let j = 0; j < an; j++) for (let i = -1; i < n + 1; i++) { const col = [p.a[1], p.a[0], p.a[5], p.a[3], p.a[4], p.pal.agua2, p.a[3]][Math.min(6, j)]; p.f([V(i, j), V(i + 1, j), V(i + (j % 2 ? 1 : 0), j + 1)], col, { lw: 2.2 }); p.f([V(i + 1, j), V(i + (j % 2 ? 1 : 0), j + 1), V(i + (j % 2 ? 2 : 1), j + 1)], i % 2 ? p.a[1] : p.pal.agua, { lw: 2.2 }); }
      p.f(circ(x, y, R0), p.a[1], { lw: 2.2 }); p.f(circ(x, y, R0 * 0.6), p.a[0], { lw: 2.2 });
      for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; p.l([[x + Math.cos(t) * R0 * 0.6, y + Math.sin(t) * R0 * 0.6], [x + Math.cos(t) * R0, y + Math.sin(t) * R0]], { lw: 2.2 }); }
      const capas = [[0.68, 0.06, 2, 5], [0.77, 0.045, 1, 7], [0.87, 0.035, 0, 9]], cols = [p.pal.pasto2, p.pal.pasto, p.a[2]];
      const alt = (k, X) => H * (capas[k][0] + capas[k][1] * Math.sin((X / W) * Math.PI * 2 * (0.8 + k * 0.35) + k * 2));
      capas.forEach(([, , , m], k) => { for (let i = 0; i < m; i++) { const a = (W * i) / m, b = (W * (i + 1)) / m, P = []; for (let q = 0; q <= 8; q++) P.push([a + ((b - a) * q) / 8, alt(k, a + ((b - a) * q) / 8)]); p.f([...P, [b + (k ? 0 : W * 0.02), H + 1], [a + (k ? 0 : W * 0.02), H + 1]], i % 2 ? cols[k] : [p.pal.agua2, p.a[2], p.pal.pasto2][k], { lw: 2.2 }); } });
      for (const [q, s] of [[0.16, 1], [0.84, 0.9]]) { const X = W * q, Y = H * 0.98, h = H * 0.42 * s; p.f(rec(X - W * 0.014, Y - h * 0.5, W * 0.028, h * 0.52), p.pal.madera, { lw: 2.2 }); for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2, t2 = t + Math.PI / 3, r = h * 0.3; p.f((c) => { c.moveTo(X, Y - h * 0.72); c.arc(X, Y - h * 0.72, r, t, t2); c.closePath(); }, i % 2 ? p.pal.pasto : p.a[2], { lw: 2.2 }); } p.f(circ(X, Y - h * 0.72, h * 0.1), p.a[1], { lw: 2.2 }); }
      p.l((c) => { rec(p.lw, p.lw, W - 2 * p.lw, H - 2 * p.lw)(c); }, { lw: 3 });
    },
    items: () => []
  },
  {
    id: "mosaico", nombre: "Mosaico geométrico", cat: "Arte y patrones", desc: "Baldosas con estrellas de ocho puntas que continúan de hoja en hoja.",
    param: { nombre: "Baldosas a lo ancho", min: 3, max: 14, def: (g) => Math.max(4, Math.round(g.cols * 1.5)) },
    pintar(p, g, n) {
      const s = g.W / n, f = Math.ceil(g.H / s) + 1, y0 = (g.H - f * s) / 2;
      p.f(rec(0, 0, g.W, g.H), p.pal.papel, { fondo: true });
      for (let r = 0; r < f; r++) for (let c = 0; c < n; c++) {
        const x = (c + 0.5) * s, y = y0 + (r + 0.5) * s, a = (c + r) % 2, h = s / 2;
        p.f(rec(x - h, y - h, s, s), a ? p.a[1] : p.pal.agua);
        for (let i = 0; i < 4; i++) p.en(x, y, (i * Math.PI) / 2, h, () => { p.f([[-1, -1], [-0.3, -1], [0, -0.55], [-0.55, 0], [-1, -0.3]], a ? p.a[3] : p.a[0]); p.f([[-0.3, -1], [0.3, -1], [0, -0.55]], p.pal.papel); });
        p.f(estrella(x, y, h * 0.78, 8, 0.72, 0), a ? p.a[0] : p.a[4]); p.f(estrella(x, y, h * 0.5, 8, 0.6, Math.PI / 8), "#ffffff"); p.f(circ(x, y, h * 0.2), a ? p.a[5] : p.a[1], { detalle: true });
      }
    },
    items: () => []
  },
  {
    id: "olas", nombre: "Olas y hojas", cat: "Arte y patrones", desc: "Olas en abanico y plantas grandes, un patrón para llenar de color.",
    pintar(p, g) {
      const { W, H } = g, u = Math.min(W, H), r = u * 0.085, y0 = H * 0.66;
      p.f(rec(0, 0, W, H), p.pal.cielo, { fondo: true });
      p.f(circ(W * 0.5, H * 0.33, u * 0.2), p.a[1]); p.f(circ(W * 0.5, H * 0.33, u * 0.155), p.a[0], { detalle: true });
      const rama = (x, y, L, a, k, col, tipo) => {
        const P = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x + Math.cos(a + t * 0.5 * k) * L * t, y + Math.sin(a + t * 0.5 * k) * L * t]; });
        p.l(cur(P), { lw: 1.8, color: p.pal.pasto2 });
        for (let i = 2; i < 12; i++) { const [px, py] = P[i], d = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), l = L * (tipo ? 0.3 : 0.22) * (1.1 - i / 16); for (const s of [-1, 1]) { const b = d + s * (tipo ? 0.75 : 1); p.f(hoja(px, py, l, b, tipo ? 0.14 : 0.26), (i + (s > 0 ? 1 : 0)) % 3 ? col : p.pal.pasto); p.l([[px, py], [px + Math.cos(b) * l * 0.8, py + Math.sin(b) * l * 0.8]], { detalle: true, lw: 0.6 }); } }
        const [fx, fy] = P[12]; p.f(hoja(fx, fy, L * 0.16, a + 0.5 * k, 0.24), col);
      };
      rama(-u * 0.02, H * 0.72, H * 0.62, -1.15, -0.25, p.a[2], 0); rama(W + u * 0.02, H * 0.72, H * 0.62, -Math.PI + 1.15, 0.25, p.a[2], 0);
      rama(W * 0.2, H * 0.74, H * 0.5, -1.5, 0.35, p.pal.agua2, 1); rama(W * 0.8, H * 0.74, H * 0.5, -1.64, -0.35, p.pal.agua2, 1);
      rama(W * 0.36, H * 0.74, H * 0.34, -1.75, -0.2, p.a[3], 0); rama(W * 0.64, H * 0.74, H * 0.34, -1.39, 0.2, p.a[3], 0);
      flor(p, W * 0.29, H * 0.6, u * 0.075, p.a[5], p.a[1], 8); flor(p, W * 0.71, H * 0.6, u * 0.075, p.a[5], p.a[1], 8); flor(p, W * 0.5, H * 0.6, u * 0.09, p.a[0], p.a[1], 10);
      let fila = 0;
      for (let y = y0; y < H + r * 1.5; y += r * 0.55, fila++) for (let x = (fila % 2) * r; x < W + r; x += r * 2) [1, 0.76, 0.52, 0.28].forEach((q, i) => p.f(circ(x, y + r * 0.35, r * q), [p.pal.agua2, "#ffffff", p.pal.agua, p.a[1]][i], i === 3 ? { detalle: true } : {}));
    },
    items: () => []
  }
];

export const disenoPorId = (id) => DISENOS.find(d => d.id === id) || DISENOS[0];
export function valorParam(d, geo, v) {
  if (!d.param) return 0;
  const q = d.param, n = Number.isFinite(+v) && v ? +v : q.def(geo), s = q.paso || 1;
  return Math.max(q.min, Math.min(q.max, Math.round(n / s) * s));
}
/** Diseños que llenan bien un mural circular. */
export const quedaRedondo = (d) => !!d.circular || ["rueda", "mandala", "espiral", "mosaico", "manos", "vitral", "olas"].includes(d.id);

/** En un mural circular, lo que quedaría por fuera del disco pasa a su lugar: un recuadro por hoja y el título más abajo. */
function enCirculo(d, geo, its) {
  if (geo.forma !== "circulo" || d.circular) return its;
  const R = geo.R, dentro = (it) => { const b = cajaItem(it), x = it.x * geo.W - R, y = it.y * geo.H - R; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, c]) => Math.hypot(x + (a * b.w) / 2, y + (c * b.h) / 2) < R * 0.985); };
  const zonas = its.filter(it => it.tipo === "zona"), out = [];
  const mover = zonas.some(z => !dentro(z));
  if (mover) geo.partes.forEach((p, i) => { const z = zonas[i % zonas.length]; out.push({ ...Z(geo, p.zona.x, p.zona.y, p.zona.w, p.zona.h, z.zona, i < zonas.length ? z.texto : ""), rot: p.zona.rot }); });
  its.forEach((it, i) => {
    if (it.tipo === "zona") { if (!mover) out.push(it); return; }
    if (dentro(it)) { if (!mover || it.tipo !== "texto") out.push(it); return; }
    if (i || it.tipo !== "texto" || quedaRedondo(d) || mover) return;
    const t = { ...it, y: 0.13 }, b = cajaItem(t); t.tam *= Math.min(1, (R * 1.1) / b.w); out.push(t);
  });
  return out;
}

/** Textos y actividades de partida. Sin color de fondo, los rótulos blancos pequeños pasan a oscuros para poder leerse. */
export function itemsDeDiseno(e, geo) {
  const d = disenoPorId(e.diseno.id), its = enCirculo(d, geo, d.items(geo, valorParam(d, geo, e.diseno.n)));
  return e.diseno.estilo === "color" ? its : its.map(it => (it.tipo === "texto" && it.color === "#ffffff" && it.tam < 2.5 ? { ...it, color: "#2a1d14", contorno: "#ffffff" } : it));
}

/** Dibuja el diseño (lienzo en cm del mural). */
export function pintarDiseno(ctx, dis, geo) {
  const d = disenoPorId(dis.id), p = new Pluma(ctx, dis.estilo || "colorear", PALETAS[dis.paleta] || PALETAS.crea, dis.grosor || 1, geo);
  ctx.save();
  d.pintar(p, geo, valorParam(d, geo, dis.n));
  ctx.restore();
}
