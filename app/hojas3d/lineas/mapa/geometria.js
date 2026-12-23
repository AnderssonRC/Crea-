// geometria.js — «Mapa del tiempo»: fórmulas de referencia/ESPECIFICACION.md
// y referencia/mapa2.py.
//
// mm. Hoja: centro O en el origen, x derecha, y arriba, contenido hacia +z.
// Carpeta: X = lomo, Y hacia la tapa de arriba, Z hacia quien mira; tapa de
// abajo fija en z = 0. phi = apertura de la carpeta (0 cerrada, 180 plana).
// Matrices 4 × 4 por filas, aplicadas a (x, y, 0, 1) de la hoja.
// Lienzo (editor, 3D, impresión): la carpeta abierta y plana con u = X,
// v = −Y (y hacia abajo), así lo que se escribe queda derecho al leer el mapa.

import { PARAMETROS, VERTICES, PANELES, DOBLECES, ZONAS_CARPETA, ZONAS_MAXIMAS, FORMAS_EJEMPLO } from "./datos.js?v=20261218";
import { pares, cajaDe, normalizar } from "../comun/formas.js?v=20261218";

export const L = PARAMETROS.L, H = L / 2, R2 = Math.SQRT2;
export const DIAG = H * R2;                                    // 120,208: media diagonal
export const TAPA = { largo: PARAMETROS.tapa[1], ancho: PARAMETROS.tapa[0] };   // 250 (X) × 128 (Y)
export const LOMO = { w: PARAMETROS.lomo[0], h: PARAMETROS.lomo[1] };           // 30 × 250
export const SEP_TAPAS = PARAMETROS.separacion_tapas, ESP = PARAMETROS.espesor;
export const CAPA = 0.3;                                       // separación de capas en 3D
export const PHI_MIN = 2, PHI_MAX = 180;
export const V = VERTICES, PAN = PANELES, DOB = DOBLECES;

/* ---------- movimiento (exacto, de la especificación) ---------- */

export function rot(u, a) {
  const n = Math.hypot(...u), [x, y, z] = u.map(v => v / n), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0, 0, 0, 0, 1];
}
export function mul(A, B) {
  const C = new Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[4 * i + j] += A[4 * i + k] * B[4 * k + j];
  return C;
}
/** tan(rho/2) = √2 · cot(phi/2): giro de las medianas. */
export function rhoDe(phi) {
  const p = phi * Math.PI / 180;
  return phi >= 180 ? 0 : phi <= 0 ? Math.PI : 2 * Math.atan(R2 / Math.tan(p / 2));
}
export function poses(phi) {
  const p = phi * Math.PI / 180, rho = rhoDe(phi);
  const R45 = rot([0, 0, 1], Math.PI / 4);
  const Q2 = R45, Q0 = mul(rot([1, 0, 0], Math.PI - p), R45);
  const bis = (T, k, a) => mul(T, rot([V[k][0], V[k][1], 0], a));
  return { Q0, Q2, A1: bis(Q0, "My+", rho), B1: bis(Q2, "Mx-", -rho), A3: bis(Q0, "Mx+", -rho), B3: bis(Q2, "My-", rho) };
}
/** Tapa de arriba: gira 180° − phi sobre el lomo. */
export const tapaArriba = (phi) => rot([1, 0, 0], Math.PI - phi * Math.PI / 180);
export const aplicar = (M, x, y, z = 0) => [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]];
export const punto = (T, k) => aplicar(T, V[k][0], V[k][1]);

/* ---------- planos: hoja ↔ carpeta abierta ↔ lienzo ---------- */

/** Hoja (x, y) → carpeta abierta (X, Y): giro de 45°. */
export const aCarpeta = ([x, y]) => [(x - y) / R2, (x + y) / R2];
export const aHoja = ([X, Y]) => [(X + Y) / R2, (Y - X) / R2];
/** Carpeta (X, Y) ↔ lienzo (u, v) = (X, −Y). */
export const aLienzo = ([X, Y]) => [X, -Y];
export const deLienzo = ([u, v]) => [u, -v];
/** Polígono de un panel en el lienzo. */
export const panelLienzo = (id) => PAN[id].map(k => aLienzo(aCarpeta(V[k])));
export const HOJA_LIENZO = ["C0", "C3", "C2", "C1"].map(k => aLienzo(aCarpeta(V[k])));

/* ---------- zonas ---------- */

/** Las cuatro notas de los hechos, en orden de lectura. */
export const HECHOS = [
  { zona: "hecho1", panel: "A1", sx: -1, sy: 1, nombre: "arriba a la izquierda" },
  { zona: "hecho2", panel: "A3", sx: 1, sy: 1, nombre: "arriba a la derecha" },
  { zona: "hecho3", panel: "B1", sx: -1, sy: -1, nombre: "abajo a la izquierda" },
  { zona: "hecho4", panel: "B3", sx: 1, sy: -1, nombre: "abajo a la derecha" }
];
export const N = 4;

const rectDe = (poly) => { const c = cajaDe(poly); return { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }; };
/** Círculo de la imagen (zonas_carpeta hechoK_img): centro y radio. */
function circuloDe(poly) { const c = cajaDe(poly); return { cx: (c.x0 + c.x1) / 2, cy: (c.y0 + c.y1) / 2, r: (c.w + c.h) / 4 }; }

/** Punto dentro de un polígono convexo (con tolerancia). */
export function dentroConvexo(poly, [x, y], tol = 1e-6) {
  let signo = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (Math.abs(c) <= tol) continue;
    const s = Math.sign(c);
    if (signo && s !== signo) return false;
    signo = s;
  }
  return true;
}
export const todoDentro = (poly, pts) => pts.every(p => dentroConvexo(poly, p));

/* ---------- formas de las notas ---------- */

const EJ = Object.fromEntries(FORMAS_EJEMPLO.map(f => [f.id, f]));
/** Centro de las formas de ejemplo (dadas en la zona hecho1): centro de su caja común. */
export const CENTRO_EJEMPLO = [-60.104, 20.816];
/** Caja a la que se ajustan las formas: la de las formas de ejemplo (57 × 33,5) y el cuadro del tema (52 × 52). */
export const CAJA_HECHO = { w: 57, h: 33.5 }, CAJA_ZONA = { w: 52, h: 52 };
export const FORMAS_NOTA = [{ id: "tarjeta", nombre: "Tarjeta" }, ...FORMAS_EJEMPLO.map(f => ({ id: f.id, nombre: f.nombre }))];
export const FORMAS_ZONA = [{ id: "cuadro", nombre: "Cuadro" }, ...FORMAS_EJEMPLO.map(f => ({ id: f.id, nombre: f.nombre }))];

/** Forma de ejemplo relativa a su centro (exacta, sin reescalar). */
const relEjemplo = (id) => EJ[id].pts.map(([x, y]) => [x - CENTRO_EJEMPLO[0], y - CENTRO_EJEMPLO[1]]);
/** Forma propia (y hacia abajo, normalizada) → relativa, con y hacia arriba, ajustada a la caja. */
function relPropia(plano, caja) {
  const n = normalizar(pares(plano)).map(([x, y]) => [x, -y]), c = cajaDe(n);
  const m = Math.min(caja.w / (c.w || 1), caja.h / (c.h || 1)), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return n.map(([x, y]) => [(x - cx) * m, (y - cy) * m]);
}
function relAjustada(id, caja) {
  const r = relEjemplo(id), c = cajaDe(r), m = Math.min(caja.w / c.w, caja.h / c.h), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return r.map(([x, y]) => [(x - cx) * m, (y - cy) * m]);
}

/**
 * Escala y centra `rel` (y hacia arriba) en `centro` y valida que quede dentro
 * de la zona máxima (convexa). Si no cabe, la corre en vertical y, si hace
 * falta, la achica. Devuelve { pts (carpeta), escala, dy, ok }.
 */
export function encajar(rel, centro, max, escala = 1) {
  const pon = (s, dy) => rel.map(([x, y]) => [centro[0] + x * s, centro[1] + y * s + dy]);
  for (let s = escala, k = 0; k < 60; k++, s *= 0.97) {
    for (let j = 0; j <= 60; j++) {
      const dy = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.5;
      const pts = pon(s, dy);
      if (todoDentro(max, pts)) return { pts, escala: s, dy, ok: true };
    }
  }
  return { pts: pon(escala, 0), escala, dy: 0, ok: false };
}

const escalaDe = (f) => (f && Number.isFinite(f.escala) ? Math.max(0.3, Math.min(1, f.escala)) : 1);
const CACHE = new Map();
const cache = (k, fn) => { if (!CACHE.has(k)) { if (CACHE.size > 300) CACHE.clear(); CACHE.set(k, fn()); } return CACHE.get(k); };
const lienzoPts = (pts) => pts.map(aLienzo);

/**
 * Nota del hecho j (0…3) con la forma elegida. Coordenadas del lienzo.
 * tarjeta: { tipo, rect, circ, pts (contorno para la miniatura y el 3D) }
 * otras:   { tipo, pts }
 */
export function notaHecho(j, forma) {
  const z = HECHOS[j], f = forma || {}, tipo = f.tipo || "tarjeta", s = escalaDe(f);
  return cache("h" + j + JSON.stringify(f), () => {
    const max = ZONAS_MAXIMAS[z.zona];
    if (tipo === "tarjeta" || !(EJ[tipo] || (tipo === "propia" && Array.isArray(f.pts) && f.pts.length >= 6))) {
      const r = rectDe(ZONAS_CARPETA[z.zona]), c = circuloDe(ZONAS_CARPETA[z.zona + "_img"]);
      const y0 = Math.min(r.y0, c.cy - c.r), y1 = Math.max(r.y1, c.cy + c.r), cen = [(r.x0 + r.x1) / 2, (y0 + y1) / 2];
      const e = (p) => [cen[0] + (p[0] - cen[0]) * s, cen[1] + (p[1] - cen[1]) * s];
      const a = e([r.x0, r.y0]), b = e([r.x1, r.y1]), cc = e([c.cx, c.cy]);
      const rect = { x: a[0], y: -b[1], w: b[0] - a[0], h: b[1] - a[1] };
      const circ = { cx: cc[0], cy: -cc[1], r: c.r * s };
      const contorno = [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x + rect.w, rect.y + rect.h], [rect.x, rect.y + rect.h]];
      const circulo = Array.from({ length: 48 }, (_, k) => [circ.cx + circ.r * Math.cos(2 * Math.PI * k / 48), circ.cy + circ.r * Math.sin(2 * Math.PI * k / 48)]);
      const ok = todoDentro(max, contorno.map(deLienzo)) && todoDentro(max, circulo.map(deLienzo));
      return { tipo: "tarjeta", rect, circ, pts: contorno, circulo, ok };
    }
    const rel = tipo === "propia" ? relPropia(f.pts, CAJA_HECHO) : relEjemplo(tipo);
    const r = encajar(rel, [z.sx * -CENTRO_EJEMPLO[0], z.sy * CENTRO_EJEMPLO[1]], max, s);
    return { tipo, pts: lienzoPts(r.pts), ok: r.ok, escala: r.escala };
  });
}

/** Nota del tema (arriba) o de la síntesis (abajo). */
export function notaZona(cual, forma) {
  const f = forma || {}, tipo = f.tipo || "cuadro", s = escalaDe(f);
  return cache(cual + JSON.stringify(f), () => {
    const max = ZONAS_MAXIMAS[cual], r = rectDe(ZONAS_CARPETA[cual]), cen = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
    if (tipo === "cuadro" || !(EJ[tipo] || (tipo === "propia" && Array.isArray(f.pts) && f.pts.length >= 6))) {
      const w = (r.x1 - r.x0) * s, h = (r.y1 - r.y0) * s;
      const rect = { x: cen[0] - w / 2, y: -(cen[1] + h / 2), w, h };
      const pts = [[rect.x, rect.y], [rect.x + w, rect.y], [rect.x + w, rect.y + h], [rect.x, rect.y + h]];
      return { tipo: "cuadro", rect, pts, ok: todoDentro(max, pts.map(deLienzo)) };
    }
    const rel = tipo === "propia" ? relPropia(f.pts, CAJA_ZONA) : relAjustada(tipo, CAJA_ZONA);
    const e = encajar(rel, cen, max, s);
    return { tipo, pts: lienzoPts(e.pts), ok: e.ok, escala: e.escala };
  });
}

/** Miniatura de una forma (y hacia abajo). */
export function miniNota(forma, zona = false) {
  const tipo = forma && forma.tipo;
  if (zona) return notaZona("tema", { ...forma, escala: 1 }).pts;
  if (tipo === "tarjeta" || !tipo) {
    // Tarjeta del modelo: rectángulo con la foto circular encima.
    const n = notaHecho(0, { tipo: "tarjeta" }), r = n.rect, c = n.circ;
    const arco = Array.from({ length: 25 }, (_, k) => { const a = Math.PI / 2 - 0.55 - k * (Math.PI * 2 - 1.1) / 24; return [c.cx + c.r * Math.cos(a), c.cy + c.r * Math.sin(a)]; });
    return [[r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w, r.y], [arco[0][0], r.y], ...arco, [arco[24][0], r.y], [r.x, r.y]];
  }
  return notaHecho(0, { ...forma, escala: 1 }).pts;
}

/* ---------- modelo ---------- */

export function construir(formas = [], formaTema = null, formaSintesis = null, tapas = true) {
  const hechos = HECHOS.map((z, j) => ({ i: j, ...z, nombreLargo: "Hecho " + (j + 1) + " · " + z.nombre, poly: panelLienzo(z.panel), nota: notaHecho(j, formas[j]) }));
  return {
    N, n: N, hechos,
    tema: notaZona("tema", formaTema), sintesis: notaZona("sintesis", formaSintesis),
    tapas: !!tapas, pisos: 2
  };
}

/* ---------- pruebas (revisar() y choques() de mapa2.py) ---------- */

const PAN_IDS = Object.keys(PAN);
export function revisar() {
  const o = { errDiag: 0, errLomo: 0, lado: 9, ext: [] };
  const d = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  for (let phi = 0.5; phi <= 180.001; phi += 0.5) {
    const T = poses(phi);
    o.errDiag = Math.max(o.errDiag, d(punto(T.A1, "C1"), punto(T.B1, "C1")), d(punto(T.A3, "C3"), punto(T.B3, "C3")));
    o.errLomo = Math.max(o.errLomo, d(punto(T.A1, "My+"), punto(T.Q0, "My+")), d(punto(T.B1, "Mx-"), punto(T.Q2, "Mx-")),
      d(punto(T.A3, "Mx+"), punto(T.Q0, "Mx+")), d(punto(T.B3, "My-"), punto(T.Q2, "My-")));
    const t = Math.PI - phi * Math.PI / 180, nA = aplicar(rot([1, 0, 0], t), 0, 0, 1);
    const xs = [];
    for (const f of PAN_IDS) for (const k of PAN[f]) {
      const x = punto(T[f], k);
      o.lado = Math.min(o.lado, x[2], x[0] * nA[0] + x[1] * nA[1] + x[2] * nA[2]);
      xs.push(x);
    }
    o.ext.push({ phi, min: [0, 1, 2].map(i => Math.min(...xs.map(x => x[i]))), max: [0, 1, 2].map(i => Math.max(...xs.map(x => x[i]))) });
  }
  return o;
}
export function choques(T) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tris = (f) => { const ks = PAN[f]; return ks.slice(1, -1).map((_, i) => [ks[0], ks[i + 1], ks[i + 2]]); };
  const segTri = (p, q, a, b, c) => {
    let n = cruz(sub(b, a), sub(c, a)); const m = Math.hypot(...n); n = n.map(v => v / m);
    const d1 = pp(sub(p, a), n), d2 = pp(sub(q, a), n);
    if (d1 * d2 > -1e-8 || Math.min(Math.abs(d1), Math.abs(d2)) < 1e-3) return false;
    const x = p.map((v, i) => v + (q[i] - v) * d1 / (d1 - d2));
    const w = [pp(cruz(sub(b, a), sub(x, a)), n), pp(cruz(sub(c, b), sub(x, b)), n), pp(cruz(sub(a, c), sub(x, c)), n)];
    return Math.min(...w) > 1e-3;
  };
  const out = new Set();
  for (const f of PAN_IDS) for (const g of PAN_IDS) {
    if (f === g) continue;
    for (const [a, b, c] of tris(g)) {
      const A = punto(T[g], a), B = punto(T[g], b), C = punto(T[g], c), ks = PAN[f];
      for (let i = 0; i < ks.length; i++) {
        const u = ks[i], w = ks[(i + 1) % ks.length];
        if ([a, b, c].includes(u) || [a, b, c].includes(w)) continue;
        if (segTri(punto(T[f], u), punto(T[f], w), A, B, C)) out.add([f, g].sort().join("-"));
      }
    }
  }
  return out;
}
