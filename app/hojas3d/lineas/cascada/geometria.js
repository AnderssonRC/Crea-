// geometria.js — «Cascada del tiempo»: parámetros, movimiento y formas de las
// fichas. Fórmulas de referencia/ESPECIFICACION.md y cascada.py; medidas de
// modelo.json (datos.js). mm.
//
// Mundo: X derecha, Y arriba, Z hacia quien mira (= Three.js). Base en Z = 0,
// borde inferior en Y = 0, centro en X = 0. Ficha: x de 0 a 100 en el lienzo
// (−50 a 50 en el mundo) y r = distancia desde su borde superior (0 a 75).
// Un solo control: u = cuánto se ha halado la lengüeta (0 … recorrido).

import { PARAMETROS, PIEZAS, PIE_FORMA, FORMAS_EJEMPLO, CONFIGURACIONES } from "./datos.js?v=20261218";
import { cajaDe, centroide, circulo, envolventeConvexa, unir, rectRedondeado, pares, dentro, bandaEn } from "../comun/formas.js?v=20261218";

export { PIEZAS, CONFIGURACIONES };
export const FICHA = { w: PARAMETROS.ficha[0], h: PARAMETROS.ficha[1] };
export const T = PARAMETROS.capa, GIRO = PARAMETROS.giro, PASO = PARAMETROS.paso, DELTA = PARAMETROS.delta;
export const ANCHO = 130, BANDA = PARAMETROS.banda, DETRAS = 40, SOBRESALE = 25;
export const LENGUETA_W = 70;
export const REV = { w: PIEZAS.R.medida[0], h: PIEZAS.R.medida[1] };
export const CANTIDADES = [3, 4, 5, 6];

/* ---------- movimiento (ESPECIFICACION.md) ---------- */

export function params(N) {
  const frente = 10 * N + 80, yE = frente + 5;
  return {
    N, frente, yE, alto: yE + 85, recorrido: 10 * (N - 1) + 11,
    a: Array.from({ length: N }, (_, i) => 10 * i + 1),
    final: [10 * N + 8, 10 * N + 60]
  };
}
export const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Ficha k (1 = la de encima): bisagra (y, z) y giro theta (0 = boca arriba, 180 = caída). */
export function ficha(k, u, p) {
  const a = p.a[k - 1], z0 = 0.6 + (2 * p.N - k + 1) * T, z1 = 0.6 + k * T;
  if (u <= a) return { y: p.yE - (a - u), z: z0, theta: 0 };
  const th = 180 * suave((u - a) / GIRO), b = Math.max(0, (th - 90) / 90);
  return { y: p.yE, z: z0 + (z1 - z0) * b, theta: th };
}
export function puntoFicha(k, u, p, x, r) {
  const f = ficha(k, u, p), t = f.theta * Math.PI / 180;
  return [x, f.y - r * Math.cos(t), f.z + r * Math.sin(t)];
}
/** Punto de la tira con coordenada c (0 = doblez en reposo): [y, z]. */
export function puntoTira(c, u, p) {
  const d = c - u;
  return d >= 0 ? [p.yE - d, 0.45] : [p.yE + d, 0.15];
}
/** Lengüeta: borde de arriba y de abajo (Y). Mide yE de largo y en reposo sobresale 25 mm. */
export function lengueta(u, p) {
  const arriba = p.yE - SOBRESALE - u;
  return { arriba, abajo: arriba - p.yE };
}
/** Próxima parada de «Siguiente»: suma 10 hasta la próxima ficha. */
export function siguienteU(u, p) {
  const t = (Math.floor(u / PASO + 1e-6) + 1) * PASO;
  return Math.min(p.recorrido, t >= PASO * p.N ? p.recorrido : t);
}

/* ---------- formas de las fichas ---------- */

const RECT = rectRedondeado(0, 0, FICHA.w, FICHA.h, 1.5);
const MARCO = [[0, 0], [FICHA.w, 0], [FICHA.w, FICHA.h], [0, FICHA.h]];
const [PX0, PY0, PX1, PY1] = PIE_FORMA;
const PIE = [[PX0, PY0], [PX1, PY0], [PX1, PY1], [PX0, PY1]];
const LIB = Object.fromEntries(FORMAS_EJEMPLO.map(f => [f.id, f.pts]));

export const FORMAS_FICHA = [{ id: "rectangulo", nombre: "Rectángulo" }, ...FORMAS_EJEMPLO.map(({ id, nombre }) => ({ id, nombre }))];

/** Forma libre (normalizada, de −1 a 1) ajustada a 100 × 75, centrada. */
function ajustar(pts, k = 1) {
  const c = cajaDe(pts), s = Math.min(FICHA.w / (c.w || 1), FICHA.h / (c.h || 1)) * k;
  const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return pts.map(([x, y]) => [FICHA.w / 2 + (x - cx) * s, FICHA.h / 2 + (y - cy) * s]);
}
const escalar = (pts, k) => pts.map(([x, y]) => [FICHA.w / 2 + (x - FICHA.w / 2) * k, FICHA.h / 2 + (y - FICHA.h / 2) * k]);

/** Contorno sin unir al pie (miniaturas). */
export function formaMini(forma) {
  forma = forma || {};
  if (forma.tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) return ajustar(pares(forma.pts));
  return LIB[forma.tipo] || RECT;
}

const pieCompleto = (pts) => [[PX0 + 0.4, PY0 + 0.4], [PX1 - 0.4, PY0 + 0.4], [PX1 - 0.4, PY1 - 0.4], [PX0 + 0.4, PY1 - 0.4], [(PX0 + PX1) / 2, (PY0 + PY1) / 2]].every(([x, y]) => dentro(pts, x, y));

const CACHE = new Map();
/**
 * Ficha con su forma: { pts (lienzo 100 × 75, y = r), rect, sueltas, pieOk }.
 * 1) forma elegida, subida o dibujada; 2) ajustada a 100 × 75, centrada;
 * 3) unida al pie con la envolvente convexa del pie y un círculo de radio 10 en
 * el centroide de la forma, todo recortado a 100 × 75; 4) validada.
 */
export function fichaDe(forma) {
  forma = forma || { tipo: "rectangulo" };
  const esc = Number.isFinite(forma.escala) ? Math.max(0.5, Math.min(1, forma.escala)) : 1;
  const clave = JSON.stringify([forma.tipo, esc, forma.tipo === "propia" ? forma.pts : 0]);
  if (CACHE.has(clave)) return CACHE.get(clave);
  let r;
  if (forma.tipo !== "propia" && esc > 0.999) r = { pts: LIB[forma.tipo] || RECT, rect: !LIB[forma.tipo], sueltas: 0 };
  else {
    const s = forma.tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6 ? ajustar(pares(forma.pts), esc) : escalar(LIB[forma.tipo] || RECT, esc);
    const [cx, cy] = centroide(s);
    const puente = envolventeConvexa(PIE.concat(circulo(cx, cy, 10, 32)));
    const u = unir([s, puente], MARCO, (PY0 + PY1) / 2);
    r = { pts: u.pts.length >= 3 ? u.pts : RECT, rect: false, sueltas: u.sueltas || 0 };
  }
  r.pieOk = pieCompleto(r.pts);
  if (CACHE.size > 80) CACHE.clear();
  CACHE.set(clave, r);
  return r;
}

/* ---------- reverso (pieza R, vista ya caída) ---------- */

const RX = REV.w / FICHA.w, RY = REV.h / FICHA.h;
/** Contorno de R tal como se ve con la ficha caída (96 × 71: x igual, r al revés). */
export function reversoDe(f) {
  if (f.rect) return { pts: rectRedondeado(0, 0, REV.w, REV.h, 1), texto: { x: 4, y: 4, w: 88, h: 63 } };
  const pts = f.pts.map(([x, r]) => [x * RX, (FICHA.h - r) * RY]);
  let mejor = null;
  for (let h = 63; h >= 14; h -= 3) {
    for (let y = 2; y + h <= REV.h - 2; y += 1.5) {
      const b = bandaEn(pts, y, y + h, REV.w / 2);
      if (!b || b.w < 26) continue;
      const area = (b.w - 4) * Math.min(h, 40) + h;
      if (!mejor || area > mejor.area) mejor = { area, r: { x: b.x + 2, y: b.y + 1, w: b.w - 4, h: b.h - 2 } };
    }
  }
  return { pts, texto: mejor ? mejor.r : { x: 20, y: 20, w: 56, h: 31 } };
}

/* ---------- modelo completo ---------- */

export function construir(N, formas) {
  const p = params(N);
  const hechos = Array.from({ length: N }, (_, i) => {
    const f = fichaDe(formas[i]);
    return { i, k: i + 1, nombre: "Ficha " + (i + 1), ...f, reverso: reversoDe(f) };
  });
  return {
    N, n: N, p, ...p, hechos, pisos: 4,
    largoTira: DETRAS + p.frente,
    valida: hechos.every(h => h.pieOk)
  };
}

/* ---------- pruebas (cascada.py · revisar) ---------- */

export function revisar(N) {
  const p = params(N), er = [], H = p.alto;
  if (p.yE + FICHA.h > H - 3) er.push("no cabe arriba");
  for (let k = 1; k < N; k++) if (p.a[k - 1] + GIRO > p.a[k]) er.push("giro " + k + " solapa " + (k + 1));
  const [c0, c1] = p.final, cub = p.a[N - 1] + FICHA.h;
  if (c1 > cub) er.push("final visible en reposo");
  if (c0 < p.recorrido) er.push("final no visible");
  for (let i = 0; i <= p.recorrido * 10; i++) {
    const u = i / 10;
    for (let k = 1; k <= N; k++) {
      const t = ficha(k, u, p).theta;
      if (!(t > 0 && t < 180)) continue;
      for (const x of [-50, 0, 50]) for (let q = 0; q <= 30; q++) {
        const [, Y, Z] = puntoFicha(k, u, p, x, q * 2.5);
        for (let j = 1; j <= N; j++) {
          if (j === k) continue;
          const g = ficha(j, u, p);
          if (g.theta === 0 && g.y - FICHA.h <= Y && Y <= g.y && Z < g.z + T - 1e-9) er.push(["bajo", u, k, j]);
          if (g.theta === 180 && g.y <= Y && Y <= g.y + FICHA.h && Z < g.z + T - 1e-9) er.push(["sobre", u, k, j]);
        }
      }
    }
  }
  if (p.frente - p.recorrido < FICHA.h) er.push("tira corta");
  return er;
}
