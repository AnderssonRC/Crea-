// geometria.js — «Cordillera del tiempo»: fórmulas de referencia/cordillera.py.
//
// mm y grados. Mundo: X derecha, Y hacia quien mira, Z arriba; el lomo es el
// eje X (centro en X = 0). Tres tiendas plegadas: T (atrás), M (sobre el
// lomo) y D (adelante). Todo depende solo de la apertura (0 cerrada, 180
// plana). Tarjetas de 52 × 56 (x a la derecha, y hacia abajo; el pie abajo).

import { PARAMETROS, BASE, UNIDADES } from "./datos.js?v=20261218";
import { pares, cajaDe, centroide, circulo, envolventeConvexa, rectRedondeado, unir, normalizar } from "../comun/formas.js?v=20261218";

export const ANCHO = PARAMETROS.ancho;                 // 90
export const W = ANCHO / 2;                            // 45
export const TARJ = { w: PARAMETROS.tarjeta[0], h: PARAMETROS.tarjeta[1] };   // 52 × 56
export const BAJO = PARAMETROS.bajo, LADO_Y = PARAMETROS.lado_interior;        // 2, 12
export const ESP = PARAMETROS.espesor;
export { BASE, UNIDADES };
export const MITAD = { w: BASE.mitad[0], h: BASE.mitad[1] };   // 200 × 149
export const SEPARACION = BASE.separacion;                     // 2
export const AP_MIN = 8, AP_INICIAL = 130;

export const UNI = {
  T: { h: 18, r: 30, v: [30, 80] },
  M: { h: 20, r: 50, v: [50, 50] },
  D: { h: 18, r: 30, v: [80, 30] }
};
export const ORDEN_U = ["T", "M", "D"];
export const LUGARES = ["izq", "centro", "der"];

const suma = (...pares_) => [0, 1, 2].map(i => pares_.reduce((s, [k, v]) => s + k * v[i], 0));
const X = [1, 0, 0], Z = [0, 0, 1];

/** pose() de la especificación: f, b y, por tienda, O y los puntos E, A, C, ex, ey de cada lado. */
export function pose(apertura) {
  const t = apertura * Math.PI / 360;
  const f = [0, Math.sin(t), Math.cos(t)], b = [0, -Math.sin(t), Math.cos(t)];
  const R = { f, b, t };
  for (const id of ORDEN_U) {
    const { h, r, v } = UNI[id];
    const O = suma([v[0], f], [v[1], b]);
    const k = h * Math.cos(t) / W;
    const q = -2 * h * Math.cos(t) / (1 + k * k), p = W + k * q;
    const u = { O, h, r };
    for (const [n, s] of [["der", 1], ["izq", -1]]) {
      const E = suma([1, O], [s * p, X], [q, Z]);
      const A = suma([1, O], [-h, f], [s * W, X]);
      const C = suma([1, O], [-h, b], [s * W, X]);
      u[n] = { E, A, C, ex: suma([1 / h, A], [-1 / h, E]), ey: suma([1 / W, E], [-1 / W, O]) };
    }
    R[id] = u;
  }
  return R;
}

/** Caras rígidas de una tienda (para dibujar): frente, atrás y los cuatro triángulos hundidos. */
export function caras(P, id) {
  const { O, h, r } = P[id], { f, b } = P;
  const R = {};
  for (const [n, d] of [["frente", b], ["atras", f]]) R[n] = [suma([1, O], [-r, d], [-W, X]), suma([1, O], [-r, d], [W, X]), suma([1, O], [-h, d], [W, X]), O, suma([1, O], [-h, d], [-W, X])];
  for (const n of ["der", "izq"]) {
    const s = n === "der" ? 1 : -1, { E, A } = P[id][n];
    R["tri_atras_" + n] = [O, E, A];
    R["tri_frente_" + n] = [O, E, suma([1, O], [-h, b], [s * W, X])];
  }
  return R;
}

const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => { const m = Math.hypot(...v) || 1; return v.map(x => x / m); };

/** baja(): borde inferior de la tarjeta central, desde el doblez de la cara. */
export const baja = (id) => BAJO + (id === "M" ? 30 : 0);

/**
 * Marco de cada tarjeta: punto de la tarjeta (x, y; y hacia abajo, pie en
 * y = 56) → origen + x·ejeX + (56 − y)·ejeArriba, separada `e` hacia la mitad
 * delantera. Devuelve { origen, ejeX, arriba, normal }.
 */
export function marcoTarjeta(P, id, lugar, e = 0.3) {
  const { f, b } = P, { O, r } = P[id];
  if (lugar === "centro") {
    const base = suma([1, O], [baja(id) - r, b], [e, f]);
    return { origen: suma([1, base], [-TARJ.w / 2, X]), ejeX: X, arriba: b, normal: normalHacia(X, b, f) };
  }
  const s = lugar === "der" ? 1 : -1, { ex, ey } = P[id][lugar];
  let nn = cruz(ex, ey).map(v => v * s); if (punto(nn, f) < 0) nn = nn.map(v => -v);
  nn = unit(nn);
  const g = (x, y) => suma([1, O], [x, ex], [y, ey], [e, nn]);
  // Lado derecho: x de la tarjeta crece hacia afuera (ey); izquierdo: hacia adentro (−ey).
  return s > 0
    ? { origen: g(BAJO, LADO_Y), ejeX: ey, arriba: ex, normal: nn }
    : { origen: g(BAJO, LADO_Y + TARJ.w), ejeX: ey.map(v => -v), arriba: ex, normal: nn };
}
function normalHacia(a, b, hacia) { const n = unit(cruz(a, b)); return punto(n, hacia) < 0 ? n.map(v => -v) : n; }
/** Esquinas de una tarjeta en el espacio (para pruebas): como tarjetas() de cordillera.py. */
export function esquinasTarjeta(P, id, lugar, e = 0.3) {
  const m = marcoTarjeta(P, id, lugar, e);
  const q = (x, y) => suma([1, m.origen], [x, m.ejeX], [TARJ.h - y, m.arriba]);
  return [q(0, TARJ.h), q(TARJ.w, TARJ.h), q(TARJ.w, 0), q(0, 0)];
}

/* ---------- sitios y hechos ---------- */

/**
 * Los 9 sitios en orden de lectura (de atrás hacia adelante, de izquierda a
 * derecha): { s, id (T|M|D), lugar, hecho (1…9), sitio, pie }.
 */
export const SITIOS = ORDEN_U.flatMap(id => {
  const u = UNIDADES.find(x => x.id === id);
  return LUGARES.map(lugar => {
    const t = u.tarjetas.find(x => x.lugar === lugar);
    return { id, lugar, hecho: t.hecho, sitio: t.sitio, pie: t.pie_en_tarjeta };
  });
}).map((x, s) => ({ ...x, s }));

/** Prioridad para ocupar sitios cuando hay menos de 9 hechos (centros primero). */
const PRIORIDAD = [1, 4, 7, 3, 5, 0, 2, 6, 8];
export const N_MIN = 3, N_MAX = 9;
/** Sitios usados con n hechos, en orden de lectura. */
export const sitiosUsados = (n) => PRIORIDAD.slice(0, Math.max(N_MIN, Math.min(N_MAX, n))).sort((a, b) => a - b);

/* ---------- formas de las tarjetas ---------- */

const PI = Math.PI;
const estrella = Array.from({ length: 10 }, (_, k) => { const r = k % 2 === 0 ? 1 : 0.55, a = 36 * k * PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; });
const nube = (() => {
  // Igual que en el modelo: tres círculos y una base plana.
  const pts = [];
  for (let a = 200; a <= 340; a += 6) pts.push([0 + 0.6 * Math.cos(a * PI / 180), -0.15 + 0.6 * Math.sin(a * PI / 180)]);
  for (let a = -10; a <= 90; a += 8) pts.push([0.55 + 0.45 * Math.cos(a * PI / 180), 0.2 + 0.45 * Math.sin(a * PI / 180)]);
  for (let a = 90; a <= 190; a += 8) pts.push([-0.55 + 0.45 * Math.cos(a * PI / 180), 0.2 + 0.45 * Math.sin(a * PI / 180)]);
  return pts;
})();
const BASES = {
  tarjeta: null,
  circulo: circulo(0, 0, 1, 72),
  estrella,
  casa: [[26, 0], [51.2, 22.4], [51.2, 56], [0.8, 56], [0.8, 22.4]],
  hexagono: Array.from({ length: 6 }, (_, k) => { const a = (30 + 60 * k) * PI / 180; return [Math.sin(a), -Math.cos(a)]; }),
  arco: [...Array.from({ length: 25 }, (_, k) => { const a = PI + PI * k / 24; return [0.9 * Math.cos(a), 0.9 * Math.sin(a)]; }), [0.9, 1.1], [-0.9, 1.1]],
  nube
};
export const FORMAS = [
  { id: "tarjeta", nombre: "Tarjeta" },
  { id: "circulo", nombre: "Círculo" },
  { id: "estrella", nombre: "Estrella" },
  { id: "casa", nombre: "Casa" },
  { id: "hexagono", nombre: "Hexágono" },
  { id: "arco", nombre: "Arco" },
  { id: "nube", nombre: "Nube" }
];
const TARJETA = rectRedondeado(0, 0, TARJ.w, TARJ.h, 3);
const CAJA = [[0, 0], [TARJ.w, 0], [TARJ.w, TARJ.h], [0, TARJ.h]];

/** Ajusta la forma al cuadro de 52 × 56: lo más grande posible, centrada en x y arriba (y = 0). */
function ajustar(base) {
  const c = cajaDe(base), m = Math.min(TARJ.w / c.w, TARJ.h / c.h);
  return base.map(([x, y]) => [(x - c.x0) * m + (TARJ.w - c.w * m) / 2, (y - c.y0) * m]);
}
/** Forma ajustada + tamaño (alrededor de su centro) y posición (dy) del usuario, sin unir. */
export function formaDe(forma) {
  const tipo = forma && forma.tipo || "tarjeta";
  let base;
  if (tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) base = ajustar(pares(forma.pts));
  else if (tipo === "tarjeta" || !BASES[tipo]) base = TARJETA;
  else base = ajustar(tipo === "casa" ? normalizar(BASES.casa) : BASES[tipo]);
  const esc = forma && Number.isFinite(forma.escala) ? forma.escala : 1, dy = forma && Number.isFinite(forma.dy) ? forma.dy : 0;
  if (esc === 1 && dy === 0) return base;
  const c = cajaDe(base), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return base.map(([x, y]) => [cx + (x - cx) * esc, cy + (y - cy) * esc + dy]);
}

const CACHE = new Map();
/**
 * Contorno final de la tarjeta del sitio s: forma ∪ puente (envolvente del pie
 * y un círculo de radio 8 en el centroide de la forma) ∪ pie, recortado a
 * 52 × 56. Devuelve { contorno, forma, pie, sueltas, excede }.
 */
export function tarjetaDe(s, forma) {
  const sitio = SITIOS[s], pie = pares(sitio.pie.flat());
  const k = s + "|" + JSON.stringify(forma || {});
  if (CACHE.has(k)) return CACHE.get(k);
  const fm = formaDe(forma), c = cajaDe(fm);
  const excede = c.x0 < -0.05 || c.y0 < -0.05 || c.x1 > TARJ.w + 0.05 || c.y1 > TARJ.h + 0.05;
  let r;
  if (!forma || !forma.tipo || forma.tipo === "tarjeta" && !excede && (forma.escala ?? 1) === 1 && (forma.dy ?? 0) === 0) {
    r = { contorno: TARJETA, forma: TARJETA, pie, sueltas: 0, excede: false };
  } else {
    const [gx, gy] = centroide(fm);
    const puente = envolventeConvexa(pie.concat(circulo(gx, gy, 8, 32)));
    const u = unir([fm, puente, pie], CAJA, TARJ.h - 0.3, 10);
    r = { contorno: u.pts.length >= 3 ? u.pts : TARJETA, forma: fm, pie, sueltas: u.sueltas, excede };
  }
  if (CACHE.size > 400) CACHE.clear();
  CACHE.set(k, r);
  return r;
}

/* ---------- modelo ---------- */

/**
 * Modelo: n hechos (3…9) en los sitios elegidos y la forma de cada tarjeta.
 * hechos[i] = { i, s, id, lugar, nombre, contorno, forma, pie, sueltas, excede }.
 */
export function construir(n, formas = []) {
  const usados = sitiosUsados(n);
  const hechos = usados.map((s, i) => {
    const st = SITIOS[s], t = tarjetaDe(s, formas[i]);
    return { i, s, id: st.id, lugar: st.lugar, nombre: st.id + " " + (st.lugar === "centro" ? "centro" : st.lugar === "izq" ? "izq." : "der."), ...t, caja: cajaDe(t.contorno) };
  });
  return { n: usados.length, N: usados.length, usados, hechos };
}
