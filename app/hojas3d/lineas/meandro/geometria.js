// geometria.js — «Libro meandro del tiempo»: fórmulas de
// referencia/ESPECIFICACION.md y referencia/libro.py, para cualquier hoja de
// columnas pares, y la unión de varias hojas.
//
// mm. Hoja plana: x derecha, y arriba, fila 0 abajo, cara impresa hacia +z.
// Libro: lomo = eje Y en x = 0; una hoja sin pasar está en x > 0 con su frente
// hacia +z. Páginas (lo que se dibuja): x a la derecha, y hacia abajo.
//
// Unión: cada hoja lleva un número par de caras, así que la última de una y la
// primera de la siguiente quedan siempre espalda con espalda: se pegan esas
// dos espaldas y forman una página normal del libro. Con columnas impares un
// giro de fila caería en valle (un lomo horizontal): por eso no se ofrecen.

import { PAGINA, CAPA, TAPA, ZONAS, FORMAS_EJEMPLO } from "./datos.js?v=20261221";
import { formaEnRect } from "../comun/encaje.js?v=20261221";

export { CAPA };
export const N_MIN = 2, N_MAX = 14;

/** Tamaños de página. girada: la hoja se imprime de lado en la carta. */
export const TAMANOS = {
  bolsillo: { nombre: "Bolsillo", W: PAGINA[0], H: PAGINA[1], cols: 4, filas: 4, girada: false },
  mediano: { nombre: "Mediano", W: 62, H: 96, cols: 4, filas: 2, girada: true },
  grande: { nombre: "Grande", W: 96, H: 124, cols: 2, filas: 2, girada: false }
};
export const carasDe = (n) => 2 * n + 4;

/* ---------- la hoja plana (libro.py) ---------- */

export function cadena(cols, filas) {
  const o = [];
  for (let r = 0; r < filas; r++) for (let k = 0; k < cols; k++) o.push([r, r % 2 ? cols - 1 - k : k]);
  return o;
}
/** Plan de una hoja: paneles (caras c0, c0 + 1, …), dobleces y cortes. */
export function planHoja(cols, filas, W, H, c0) {
  const ch = cadena(cols, filas);
  const paneles = ch.map(([r, c], i) => ({ cara: c0 + i, fila: r, columna: c, x0: c * W, y0: r * H, girada: r % 2 === 1 }));
  const dobleces = [], cortes = [];
  for (let i = 0; i + 1 < ch.length; i++) {
    const [r1, c1] = ch[i], [r2, c2] = ch[i + 1];
    if (r1 === r2) { const x = Math.max(c1, c2) * W; dobleces.push({ i, tipo: i % 2 ? "monte" : "valle", de: [x, r1 * H], a: [x, (r1 + 1) * H] }); }
    else dobleces.push({ i, tipo: "monte", de: [c1 * W, r2 * H], a: [(c1 + 1) * W, r2 * H] });
  }
  for (let r = 1; r < filas; r++) cortes.push(r % 2 ? { de: [0, r * H], a: [(cols - 1) * W, r * H] } : { de: [W, r * H], a: [cols * W, r * H] });
  return { cols, filas, w: cols * W, h: filas * H, c0, paneles, dobleces, cortes };
}

/* ---------- movimiento ---------- */

export const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Hoja i del libro para el control s; N = última hoja (tapa trasera, fija). */
export function hoja(i, s, N) {
  const th = i >= N ? 0 : 180 * suave(s - i);
  return { theta: th, z: th < 90 ? (N - i) * CAPA : (i + 1) * CAPA };
}

/** Ángulo de cada doblez para el avance u (0 plana, 1 plegada): se pliega desde el final hacia la primera cara, así el papel nunca se sale de la hoja. */
export function angulos(plan, u, max = 180) {
  const D = plan.dobleces.length, ancho = 2.2;      // dobleces que se mueven a la vez
  return plan.dobleces.map((_, i) => max * suave((u * (D - 1 + ancho) - (D - 1 - i)) / ancho));
}
/** Matrices 4 × 4 por filas de los paneles de una hoja; ang: grados de cada doblez (o uno para todos). */
export function plegar(plan, ang) {
  const T = [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]];
  for (const d of plan.dobleces) {
    const gr = Array.isArray(ang) ? ang[d.i] : ang, ux = d.a[0] - d.de[0], uy = d.a[1] - d.de[1], n = Math.hypot(ux, uy), x = ux / n, y = uy / n;
    const a = gr * Math.PI / 180 * (d.tipo === "valle" ? 1 : -1), c = Math.cos(a), s = Math.sin(a), t = 1 - c, [px, py] = d.de;
    // El giro del panel siguiente se mide desde el actual: en las filas de derecha a izquierda, y en los giros de fila, el lado se invierte.
    const g = (ladoDe(plan, d) > 0 ? -1 : 1);
    const S = s * g, R = [t * x * x + c, t * x * y, S * y, t * x * y, t * y * y + c, -S * x, -S * y, S * x, c];
    const M = [R[0], R[1], R[2], px - R[0] * px - R[1] * py, R[3], R[4], R[5], py - R[3] * px - R[4] * py, R[6], R[7], R[8], -R[6] * px - R[7] * py, 0, 0, 0, 1];
    T.push(mul(T[T.length - 1], M));
  }
  return T;
}
/** De qué lado del doblez queda el panel siguiente (para que «valle» suba hacia la cara impresa y «monte» baje). */
function ladoDe(plan, d) {
  const q = plan.paneles[d.i + 1], cx = q.x0 + plan.w / plan.cols / 2 - d.de[0], cy = q.y0 + plan.h / plan.filas / 2 - d.de[1];
  return (d.a[0] - d.de[0]) * cy - (d.a[1] - d.de[1]) * cx < 0 ? 1 : -1;
}
export function mul(A, B) {
  const C = new Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[4 * i + j] += A[4 * i + k] * B[4 * k + j];
  return C;
}
export const aplicar = (M, x, y, z = 0) => [0, 4, 8].map(i => M[i] * x + M[i + 1] * y + M[i + 2] * z + M[i + 3]);

/* ---------- páginas y zonas ---------- */

/** Papel de la cara c (0 = tapa interior delantera). hecho: 0…n−1. */
export function rolDe(c, n, orden = "imagen") {
  const T = carasDe(n);
  if (c === 0) return { rol: "guarda" };
  if (c === 1) return { rol: "titulo" };
  if (c === T - 2) return { rol: "sintesis" };
  if (c === T - 1) return { rol: "guarda2" };
  const izq = c % 2 === 0;
  return { rol: izq === (orden !== "texto") ? "imagen" : "texto", hecho: (c - 2) >> 1 };
}
/** Zonas de un rol, llevadas al tamaño de página. */
export function zonasDe(rol, W, H, { bolsillos = false, solapa = TAPA.solapa } = {}) {
  const kx = W / PAGINA[0], ky = H / PAGINA[1], o = {};
  for (const z of ZONAS[rol]) { const [x0, y0, x1, y1] = z.rect; o[z.id] = { x: x0 * kx, y: y0 * ky, w: (x1 - x0) * kx, h: (y1 - y0) * ky }; }
  // Dentro del bolsillo la solapa tapa el lado del canto: lo escrito va en lo que queda a la vista.
  if (bolsillos && (rol === "guarda" || rol === "guarda2")) {
    const tapado = solapa - (TAPA.tablero[0] - PAGINA[0]), m = 2;
    for (const k of Object.keys(o)) {
      const r = o[k], x0 = rol === "guarda" ? tapado + m : m, x1 = rol === "guarda" ? W - m : W - tapado - m;
      o[k] = { x: x0, y: 5 * ky, w: x1 - x0, h: 51 * ky, estrecha: true, antes: r };
    }
  }
  return o;
}

export const FORMAS = [{ id: "marco", nombre: "Marco" }, ...FORMAS_EJEMPLO.map(({ id, nombre }) => ({ id, nombre }))];
const EJ = Object.fromEntries(FORMAS_EJEMPLO.map(f => [f.id, f.pts]));
export const marcoImagen = (forma, W, H) => formaEnRect(forma, EJ, zonasDe("imagen", W, H).imagen);

/* ---------- la tapa ---------- */

/** Tapa: solapa, tablero, lomo, tablero, solapa. El lomo crece con el número de caras. */
export function tapaDe(W, H, caras) {
  const lomo = Math.max(TAPA.lomo, TAPA.lomo * caras / 16), tablero = W + TAPA.tablero[0] - PAGINA[0], alto = H + TAPA.tablero[1] - PAGINA[1];
  // En la página grande las solapas se acortan para que la tapa salga en una sola hoja carta.
  const solapa = Math.min(TAPA.solapa, (248 - 2 * tablero - lomo) / 2), w = 2 * solapa + 2 * tablero + lomo;
  return { w, h: alto, solapa, tablero, lomo, girada: w > 190, dobleces: [solapa, solapa + tablero, solapa + tablero + lomo, solapa + 2 * tablero + lomo] };
}

/* ---------- modelo ---------- */

export function construir({ n = 6, tam = "bolsillo", orden = "imagen", bolsillos = true, formas = [] } = {}) {
  const t = TAMANOS[tam] || TAMANOS.bolsillo, caras = carasDe(n), hojas = [];
  for (let c = 0; c < caras;) {
    const filas = Math.min(t.filas, (caras - c) / t.cols);
    hojas.push(planHoja(t.cols, filas, t.W, t.H, c));
    c += filas * t.cols;
  }
  return {
    N: n, caras, tam, ...t, tamano: t, orden, bolsillos, hojas, pisos: 5,
    ultima: caras / 2,                                   // índice de la tapa trasera = s máximo
    paginas: Array.from({ length: caras }, (_, c) => rolDe(c, n, orden)),
    tapa: tapaDe(t.W, t.H, caras),
    marcos: Array.from({ length: n }, (_, i) => marcoImagen(formas[i], t.W, t.H))
  };
}
/** Nombre de una cara para las instrucciones y la numeración. */
export const nombreCara = (geo, c) => (c === 0 ? "guarda de adelante" : c === geo.caras - 1 ? "guarda de atrás" : "página " + c);
