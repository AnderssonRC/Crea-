// geometria.js — «Estantería del tiempo»: pliegues paralelos (arquitectura de
// papel a 90°), fórmulas de referencia/ESPECIFICACION.md y popup.js, para 1 a 4
// bloques por lámina, en cualquier orden, y una o dos láminas en columna.
//
// mm de la lámina a tamaño normal (260 × 195, lomo en x = 130; y hacia abajo).
// El tamaño grande es la misma lámina ×1,25: todo se escala al imprimir.
// Mundo: X derecha, Y arriba, Z hacia quien mira; lomo en X = 0, Z = 0.
//
// Bloque (a, b, alto): dobleces en S − a (valle), S − a + b (monte) y S + b
// (valle). Abre y cierra exacto si 0 < a, 0 < b y a + b ≤ S.

import { HOJA, LOMO, FILAS, ZONAS, FORMAS_EJEMPLO } from "./datos.js?v=20261221";
import { formaEnRect } from "../comun/encaje.js?v=20261221";
import { cajaDe } from "../comun/formas.js?v=20261218";

export const ANCHO = HOJA[0], ALTO = HOJA[1], S = LOMO;
const MODELO = FILAS.filter(f => f.a > 0);
export const MARGEN = FILAS[0].y1, UTIL = ALTO - 2 * MARGEN;      // 8 y 179
export const LADO_MIN = 25, LADO_MAX = 100, ALTO_MIN = 34, AIRE = 6;
export const BLOQUES_MAX = 4, LAMINAS_MAX = 2, TOTAL = 2 * BLOQUES_MAX * LAMINAS_MAX;
export const GRANDE = 1.25, PESTANA = 8;                          // pestaña de las tiras: 10 mm ya ampliada
export const APERTURA_MIN = 3;

/* ---------- bloques ---------- */

const redondo = (v) => Math.round(v * 100) / 100;
/** Bloques de una lámina con k bloques; con 3, los del modelo. */
export function bloquesDe(k) {
  const m = MODELO.map(f => ({ a: f.a, b: f.b, alto: f.y1 - f.y0 }));
  if (k === 3) return m;
  const lados = [[50, 75], [75, 45], [45, 80], [70, 50]];
  return lados.slice(0, k).map(([a, b]) => ({ a, b, alto: UTIL / k }));
}
/** Medidas válidas: a y b entre 25 y 100, y a + b ≤ S (manda `fijo`). */
export function limpiarBloque(q, fijo = "b") {
  const lim = (v, d, max = LADO_MAX) => Math.max(LADO_MIN, Math.min(max, Number.isFinite(+v) && v !== null ? +v : d));
  let a = lim(q.a, 50), b = lim(q.b, 60);
  if (a + b > S) { if (fijo === "a") b = S - a; else a = S - b; }
  return { a: redondo(a), b: redondo(b), alto: Math.max(ALTO_MIN, Math.min(UTIL, Number.isFinite(+q.alto) ? +q.alto : UTIL / 3)) };
}
/** Altos reales: suman siempre 179 mm y ninguno baja de 34. */
export function altosDe(bloques) {
  const k = bloques.length, libre = UTIL - ALTO_MIN * k, ex = bloques.map(q => Math.max(0, q.alto - ALTO_MIN)), t = ex.reduce((s, v) => s + v, 0);
  return ex.map(v => ALTO_MIN + (t > 0 ? libre * v / t : libre / k));
}
/** Cambia el alto del bloque i y reparte lo demás entre los otros. */
export function conAlto(bloques, i, alto) {
  const k = bloques.length;
  if (k < 2) return bloques;
  const hs = altosDe(bloques), h = Math.max(ALTO_MIN, Math.min(UTIL - ALTO_MIN * (k - 1), alto));
  const otros = altosReparto(hs.filter((_, j) => j !== i), UTIL - h);
  return bloques.map((q, j) => ({ ...q, alto: j === i ? h : otros[j < i ? j : j - 1] }));
}
function altosReparto(hs, total) {
  const libre = total - ALTO_MIN * hs.length, ex = hs.map(h => h - ALTO_MIN), t = ex.reduce((s, v) => s + v, 0);
  return ex.map(v => ALTO_MIN + (t > 1e-6 ? libre * v / t : libre / hs.length));
}

/* ---------- filas, dobleces y cortes (popup.py) ---------- */

export function filasDe(bloques) {
  const hs = altosDe(bloques), o = [{ y0: 0, y1: MARGEN, a: 0, b: 0 }];
  let y = MARGEN;
  bloques.forEach((q, i) => { const y1 = i === bloques.length - 1 ? ALTO - MARGEN : y + hs[i]; o.push({ y0: y, y1, a: q.a, b: q.b, bloque: i }); y = y1; });
  o.push({ y0: ALTO - MARGEN, y1: ALTO, a: 0, b: 0 });
  return o;
}
export const doblecesDe = (filas) => filas.flatMap(f => (f.a === 0 ? [[S, "valle"]] : [[S - f.a, "valle"], [S - f.a + f.b, "monte"], [S + f.b, "valle"]]).map(([x, tipo]) => ({ x, y0: f.y0, y1: f.y1, tipo })));
export function cortesDe(filas) {
  const o = [];
  for (let i = 0; i + 1 < filas.length; i++) {
    const r = [filas[i], filas[i + 1]].filter(f => f.a > 0);
    if (r.length) o.push({ y: filas[i].y1, x0: S - Math.max(...r.map(f => f.a)), x1: S + Math.max(...r.map(f => f.b)) });
  }
  return o;
}

/* ---------- movimiento (popup.js) ---------- */

export function dirs(theta) { const t = theta * Math.PI / 360; return { eL: [-Math.sin(t), 0, Math.cos(t)], eR: [Math.sin(t), 0, Math.cos(t)] }; }
export function mapa(f, x, y, theta, alto = ALTO) {
  const { eL, eR } = dirs(theta), { a, b } = f;
  let l = 0, r = 0;
  if (a === 0 && b === 0) { if (x <= S) l = S - x; else r = x - S; }
  else if (x <= S - a) l = S - x;
  else if (x <= S - a + b) { l = a; r = x - (S - a); }
  else if (x <= S + b) { l = a - (x - (S - a + b)); r = b; }
  else r = x - S;
  return [eL[0] * l + eR[0] * r, alto / 2 - y, eL[2] * l + eR[2] * r];
}
/** Tramos planos de una fila: [x0, x1, lado] (lado = página a la que es paralelo). */
export const tramosDe = (f) => (f.a === 0 ? [[0, S, "L"], [S, ANCHO, "R"]] : [[0, S - f.a, "L"], [S - f.a, S - f.a + f.b, "R"], [S - f.a + f.b, S + f.b, "L"], [S + f.b, ANCHO, "R"]]);

/* ---------- zonas y formas ---------- */

const ALREVES = ["escudo", "banderin"];     // en el modelo salen de cabeza sobre la lámina: se enderezan
export const FORMAS = [{ id: "tarjeta", nombre: "Tarjeta" }, ...FORMAS_EJEMPLO.map(({ id, nombre }) => ({ id, nombre }))];
const EJ = Object.fromEntries(FORMAS_EJEMPLO.map(f => [f.id, ALREVES.includes(f.id) ? f.pts.map(([x, y]) => [x, -y]) : f.pts]));
export const placa = (forma, r) => formaEnRect(forma, EJ, r);
const zt = cajaDe(ZONAS.titulo), zs = cajaDe(ZONAS.sintesis);

/* ---------- modelo ---------- */

export function construir({ bloques = bloquesDe(3), porLamina = 3, laminas = 1, tam = "normal", respaldo = true, formas = [] } = {}) {
  const ls = [];
  for (let j = 0; j < laminas; j++) {
    const bs = bloques.slice(j * porLamina, (j + 1) * porLamina).map(q => limpiarBloque(q)), filas = filasDe(bs);
    const amax = Math.max(...bs.map(q => q.a)), bmax = Math.max(...bs.map(q => q.b));
    const izq = { x: zt.x0, y: zt.y0, h: zt.h, w: Math.min(zt.x1, S - amax - MARGEN) - zt.x0 }, x1 = Math.max(zs.x0, S + bmax + MARGEN);
    ls.push({ j, bloques: bs, altos: altosDe(bs), filas, dobleces: doblecesDe(filas), cortes: cortesDe(filas), izq, der: { x: x1, y: zs.y0, h: zs.h, w: zs.x1 - x1 } });
  }
  const hechos = [];
  for (const l of ls) for (const f of l.filas) {
    if (!f.a) continue;
    for (const [x0, x1, cara] of [[S - f.a, S - f.a + f.b, 1], [S - f.a + f.b, S + f.b, 2]]) {
      const i = hechos.length, rect = { x: x0 + AIRE, y: f.y0 + AIRE, w: x1 - x0 - 2 * AIRE, h: f.y1 - f.y0 - 2 * AIRE };
      hechos.push({ i, lamina: l.j, bloque: l.j * porLamina + f.bloque, enLamina: f.bloque, cara, panel: { x: x0, y: f.y0, w: x1 - x0, h: f.y1 - f.y0 }, fila: f, rect, pts: placa(formas[i], rect) });
    }
  }
  const grande = tam === "grande";
  return { N: hechos.length, laminas: ls, porLamina, hechos, grande, escala: grande ? GRANDE : 1, respaldo: respaldo && !grande, alto: ALTO * laminas, pisos: 4 };
}
