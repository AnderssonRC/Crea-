// geometria.js — «Marco del tiempo»: fórmulas de referencia/marco.py.
//
// mm y grados. Mundo: X derecha, Y arriba (a lo largo del lomo), Z hacia quien
// mira (igual que Three.js); el lomo es el eje Y. d = distancia al lomo; en las
// piezas v va de 0 (arriba) a 200 (abajo): Y = 100 − v. apertura: 0 cerrada,
// 180 plana. La figura gira con alfa (90 = de frente).

import { PARAMETROS, MARCO, CAJAS, TARJETAS, FECHAS, FIGURA, FORMAS_EJEMPLO } from "./datos.js?v=20261218";
import { pares, cajaDe, centroide, tramosEn, circulo, rectRedondeado, normalizar } from "../comun/formas.js?v=20261218";

export const ALTO = PARAMETROS.alto_marco;      // 15
export const CAJA = PARAMETROS.medio_frente;    // 50
export const R = PARAMETROS.alcance;            // 125
export const BRAZO = PARAMETROS.brazo;          // 15
export const ESP = PARAMETROS.espesor;          // 0,25
export const MITAD = { w: 149, h: 200 }, LOMO = { w: 40, h: 200 };
export const FIG = { w: FIGURA.max[0], h: FIGURA.max[1] };   // 60 × 90
export const HILO_MIN = 15;
export const AP_INICIAL = 120;
export const CANTIDADES = [4, 6, 8];
export { MARCO, CAJAS, TARJETAS, FECHAS };

/* ---------- movimiento (especificación) ---------- */

export function pose(apertura, alfa = 90) {
  const t = apertura * Math.PI / 360, a = alfa * Math.PI / 180;
  const lado = (s) => {
    const p = [s * Math.sin(t), 0, Math.cos(t)];
    return { p, C: [CAJA * p[0], 0, CAJA * p[2] + ALTO] };
  };
  return {
    der: lado(1), izq: lado(-1),
    H: [0, 0, ALTO],
    F: [0, 0, ALTO + 2 * CAJA * Math.cos(t)],
    fig: [Math.sin(a), 0, Math.cos(a)]
  };
}

/** La figura gira libre entre 50 y 130 grados; fuera de ahí se alinea para no chocar. */
export function alfaSegura(apertura, alfa) {
  if (apertura >= 50 && apertura <= 130) return alfa;
  const cerrar = apertura < 50;
  const meta = cerrar ? Math.round(alfa / 180) * 180 : Math.round((alfa - 90) / 180) * 180 + 90;
  const k = cerrar ? Math.max(0, (apertura - 40) / 10) : Math.max(0, (140 - apertura) / 10);
  return meta + (alfa - meta) * k;
}

/** Normal de la cara de adentro de la base del lado s (−1 izquierda, +1 derecha). */
export const normalBase = (s, apertura) => { const t = apertura * Math.PI / 360; return [-s * Math.cos(t), 0, Math.sin(t)]; };
/** Punto de la base (alto 0) o del marco (alto 15) del lado s. */
export function enLado(s, d, v, apertura, alto = 0) {
  const t = apertura * Math.PI / 360;
  return [d * s * Math.sin(t), 100 - v, d * Math.cos(t) + alto];
}

/* ---------- tarjetas y fichas de fecha ---------- */

export const porLado = (N) => N / 2;
/** Tarjetas (sitios en la base) en orden de lectura: izquierda de arriba abajo, luego derecha. */
export function sitios(N) {
  const n = porLado(N), t = TARJETAS[String(n)];
  return [-1, 1].flatMap(s => t.map((x, k) => ({ s, k, d0: x.d[0], d1: x.d[1], v0: x.v[0], v1: x.v[1], w: x.d[1] - x.d[0], h: x.v[1] - x.v[0], vc: (x.v[0] + x.v[1]) / 2 })));
}
/** Tamaño máximo de la ficha de fecha: 26 × 26 (26 × 24 con 8 hechos). */
export const maxFecha = (N) => ({ w: FECHAS.max[0], h: N >= 8 ? 24 : FECHAS.max[1] });

const PI = Math.PI;
const BASES_FECHA = {
  circulo: circulo(0, 0, 1, 64),
  cuadrado: rectRedondeado(-1, -1, 2, 2, 0.28, 6),
  hexagono: Array.from({ length: 6 }, (_, k) => [Math.cos(k * PI / 3), Math.sin(k * PI / 3)]),
  estrella: Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 0.55 : 1, a = 36 * k * PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; }),
  sello: Array.from({ length: 72 }, (_, k) => { const a = 2 * PI * k / 72, r = k % 2 ? 0.9 : 1; return [r * Math.cos(a), r * Math.sin(a)]; }),
  banderin: [[-1, -0.75], [1, -0.75], [0.65, 0], [1, 0.75], [-1, 0.75]],
  nube: pares(FORMAS_EJEMPLO.nube.pts)
};
export const FORMAS_FECHA = [
  { id: "circulo", nombre: "Círculo" }, { id: "cuadrado", nombre: "Cuadrado" }, { id: "hexagono", nombre: "Hexágono" },
  { id: "estrella", nombre: "Estrella" }, { id: "sello", nombre: "Sello" }, { id: "banderin", nombre: "Banderín" }, { id: "nube", nombre: "Nube" }
];
/** Ficha de fecha centrada en (0, 0), y hacia abajo, que cabe en max × escala. */
export function fechaDe(forma, max) {
  const tipo = forma && forma.tipo || "circulo";
  let base = tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6 ? pares(forma.pts) : BASES_FECHA[tipo] || BASES_FECHA.circulo;
  const c = cajaDe(base), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  const esc = forma && Number.isFinite(forma.escala) ? Math.max(0.4, Math.min(1, forma.escala)) : 1;
  const m = Math.min(max.w / c.w, max.h / c.h) * esc;
  return base.map(([x, y]) => [(x - cx) * m, (y - cy) * m]);
}

/* ---------- figura giratoria ---------- */

export const FORMAS_FIGURA = Object.entries(FORMAS_EJEMPLO).map(([id, f]) => ({ id, nombre: f.nombre }));
/** centrar() de marco.py: centro de masa en x = 0, a lo sumo w/2 a cada lado y h de alto, centrada en altura. */
export function centrar(pts, w = FIG.w, h = FIG.h) {
  const [gx] = centroide(pts);
  let f = pts.map(([x, y]) => [x - gx, y]);
  let c = cajaDe(f);
  const m = Math.min(w / 2 / Math.max(-c.x0, c.x1, 1e-6), h / (c.h || 1));
  f = f.map(([x, y]) => [x * m, y * m]);
  c = cajaDe(f);
  const dy = (c.y0 + c.y1) / 2;
  return f.map(([x, y]) => [x, y - dy]);
}
/** Figura (mm, y hacia abajo, hilo en x = 0, centro en v = 100). */
export function figuraDe(forma) {
  const tipo = forma && forma.tipo || "estrella";
  if (tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) return centrar(normalizar(pares(forma.pts)));
  return centrar(pares((FORMAS_EJEMPLO[tipo] || FORMAS_EJEMPLO.estrella).pts));
}
/** Tramo más largo del hilo (x = 0) dentro de la figura. */
export function tramoHilo(fig) {
  const t = tramosEn(fig.map(([x, y]) => [y, x]), 0);
  return t.reduce((m, [a, b]) => Math.max(m, b - a), 0);
}

/* ---------- modelo ---------- */

export function construir(N, formas = [], figura = null) {
  N = CANTIDADES.includes(N) ? N : 6;
  const max = maxFecha(N);
  const hechos = sitios(N).map((st, i) => {
    const pts = fechaDe(formas[i], max);
    return { i, ...st, lado: st.s, nombre: (st.s < 0 ? "izquierda " : "derecha ") + (st.k + 1), fecha: pts, cajaFecha: cajaDe(pts) };
  });
  const fig = figuraDe(figura);
  return { N, n: porLado(N), hechos, max, figura: fig, cajaFigura: cajaDe(fig), hilo: tramoHilo(fig) };
}

/** revisar() de marco.py (en JS): rigidez, holgura de la figura y medidas cerrada. */
export function revisar(fig = FIG.w / 2) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let e = 0, minimo = Infinity;
  for (let ap = 0; ap <= 180; ap++) {
    const q = pose(ap), t = ap * PI / 360;
    for (const [s, L] of [[1, q.der], [-1, q.izq]]) {
      e = Math.max(e, Math.abs(d(q.F, L.C) - CAJA), Math.abs(d(L.C, L.p.map(x => x * CAJA)) - ALTO), Math.abs(d(L.C, q.H) - CAJA));
    }
    let mn = Infinity;
    const alfas = ap >= 40 && ap <= 140 ? Array.from({ length: 72 }, (_, k) => k * 5) : [alfaSegura(ap, ap > 90 ? 90 : 0)];
    for (const a of alfas) {
      const df = pose(ap, a).fig;
      for (const g of [fig, -fig]) {
        const x = q.F.map((v, i) => v + g * df[i]);
        for (const s of [1, -1]) { const n = [-s * Math.cos(t), 0, Math.sin(t)]; mn = Math.min(mn, (x[0] - q.H[0]) * n[0] + (x[2] - q.H[2]) * n[2]); }
      }
    }
    minimo = Math.min(minimo, mn);
  }
  const c = pose(0);
  return { error_rigidez: e, figura_sobre_marco_min: minimo, cerrada: { marco: R + ALTO, caja: c.F[2], figura: c.F[2] + fig } };
}
