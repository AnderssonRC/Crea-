// geometria.js — «Línea de tiempo giratoria»: geometría de las piezas.
//
// Fuente de verdad: referencia/modelo.json (en datos.js) y referencia/geo.py.
// Unidades: mm. Origen de cada ficha y de la tapa: el eje de giro.
// y negativa = arriba. Ángulos en grados: positivo = horario, 0 = arriba.
//
// Con 8 fichas y la forma estándar se usan los contornos exactos del modelo.
// Para otra cantidad de fichas o formas libres se recalcula todo con las
// mismas fórmulas de geo.py; la unión «centro + cuello + forma» se hace con
// una rejilla fina (12 px por mm) y se vuelve contorno (error < 0,06 mm).

import { PARAMETROS, FICHA_ESTANDAR_8, FORMA_ESTANDAR_8, ENVOLVENTE_8 as ENVOLVENTE8_PLANO, EJEMPLOS_8, ZONAS_8, TABLA_FICHAS } from "./datos.js?v=20261218";
import { contorno, simplificar, distancia, conectadoA } from "../../popup3d/mascara.js";

export const ALCANCE = PARAMETROS.alcance;          // 92
export const CENTRO = PARAMETROS.radio_centro;      // 34
export const HUECO = PARAMETROS.radio_hueco;        // 2
export const BANDAS = PARAMETROS.bandas;            // A 16, B 28
export const FW = PARAMETROS.lengueta_ancho;        // 7
export const SW = PARAMETROS.ranura_ancho;          // 2.5
export const FL = PARAMETROS.lengueta_largo - SW;   // 6
export const LAT = PARAMETROS.holgura_lateral;      // 0.6
export const CLR = 0.3;
export const CAPA_MM = 0.6;                         // altura de cada ficha sobre la base
export const N_MIN = 6, N_MAX = 12;
export const TABLA = TABLA_FICHAS;

/** Franjas de las zonas editables (y de arriba a abajo), como en el modelo. */
export const FRANJAS = { fecha: [-88, -76], imagen: [-75, -52], titulo: [-51, -38] };
const MARGEN_ZONA = 4;

const rad = (a) => a * Math.PI / 180;
const grados = (r) => r * 180 / Math.PI;
export const pasoDe = (N) => 360 / N;
/** Punto a radio r y ángulo a (0 = arriba, + = horario). */
export const P = (r, a) => [r * Math.sin(rad(a)), -r * Math.cos(rad(a))];
/** Gira un punto a grados (horario, como affinity.rotate con y hacia abajo). */
export function girar(p, a) {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a));
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
}
export const pares = (plano) => { const o = []; for (let i = 0; i + 1 < plano.length; i += 2) o.push([plano[i], plano[i + 1]]); return o; };

export function cajaDe(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function area(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
export function centroide(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], f = p[0] * q[1] - q[0] * p[1];
    a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f;
  }
  if (Math.abs(a) < 1e-9) { const c = cajaDe(pts); return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]; }
  return [cx / (3 * a), cy / (3 * a)];
}
/** ¿El punto está dentro del polígono? (par-impar) */
export function dentroPoligono(pts, x, y) {
  let d = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
  }
  return d;
}

/* ---------- envolvente, forma estándar, cuello ---------- */

/** Envolvente: sector de 180/N a cada lado, radio 92, menos 0,6 mm de cada borde y menos el centro. */
export function envolvente(N) {
  if (N === 8) return pares(ENVOLVENTE8_PLANO);
  const h = 180 / N, ao = h - grados(Math.asin(LAT / ALCANCE)), ai = h - grados(Math.asin(LAT / CENTRO));
  const pts = [];
  for (let i = 0; i <= 60; i++) pts.push(P(ALCANCE, -ao + 2 * ao * i / 60));
  for (let i = 0; i <= 64; i++) pts.push(P(CENTRO, ai - 2 * ai * i / 64));
  return pts;
}

/** ¿(x, y) está dentro de la envolvente de N fichas? (exacta, sin polígono) */
export function enEnvolvente(N, x, y, tol = 1e-6) {
  const h = rad(180 / N), r = Math.hypot(x, y);
  if (r > ALCANCE + tol || r < CENTRO - tol) return false;
  const c = Math.cos(h), s = Math.sin(h);
  if (s * y + c * x > -LAT + tol) return false;   // borde derecho
  if (-s * y + c * x < LAT - tol) return false;   // borde izquierdo
  return true;
}

function arco(C, A, B, paso = 4) {
  const a0 = Math.atan2(A[1] - C[1], A[0] - C[0]);
  let a1 = Math.atan2(B[1] - C[1], B[0] - C[0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const r = Math.hypot(A[0] - C[0], A[1] - C[1]);
  const n = Math.max(2, Math.ceil(Math.abs(grados(d)) / paso));
  const o = [];
  for (let i = 0; i <= n; i++) { const t = a0 + d * i / n; o.push([C[0] + r * Math.cos(t), C[1] + r * Math.sin(t)]); }
  return o;
}

/** default_shape(N) = envolvente.buffer(-5).buffer(5): la envolvente con sus 4 esquinas redondeadas (r = 5). */
export function formaEstandar(N) {
  if (N === 8) return pares(FORMA_ESTANDAR_8);
  const h = 180 / N, R = 5;
  const ao = h - grados(Math.asin((LAT + R) / (ALCANCE - R)));
  const ai = h - grados(Math.asin((LAT + R) / (CENTRO + R)));
  const Co = P(ALCANCE - R, ao), Ci = P(CENTRO + R, ai);
  const n = [Math.cos(rad(h)), Math.sin(rad(h))];       // normal hacia el borde derecho
  const ToL = [Co[0] + R * n[0], Co[1] + R * n[1]];
  const TiL = [Ci[0] + R * n[0], Ci[1] + R * n[1]];
  const arcoO = arco(Co, P(ALCANCE, ao), ToL);          // de la curva exterior al borde
  const arcoI = arco(Ci, TiL, P(CENTRO, ai));           // del borde al centro
  const espejo = (l) => l.slice().reverse().map(([x, y]) => [-x, y]);
  const pts = [];
  const no = Math.max(8, Math.ceil(2 * ao / 0.75));
  for (let i = 0; i < no; i++) pts.push(P(ALCANCE, -ao + 2 * ao * i / no));
  pts.push(...arcoO, ...arcoI.slice(1));
  const ni = Math.max(8, Math.ceil(2 * ai / 1.4));
  for (let i = 1; i < ni; i++) pts.push(P(CENTRO, ai - 2 * ai * i / ni));
  pts.push(...espejo(arcoI), ...espejo(arcoO).slice(1, -1));
  return pts;
}

/** Cuello que une el centro con la forma. */
export function cuello(N) {
  const w = Math.min(24, 2 * (CENTRO * Math.tan(rad(180 / N)) - LAT) - 1);
  return { x0: -w / 2, x1: w / 2, y0: -CENTRO - 12, y1: -CENTRO + 6, w };
}

/* ---------- formas libres ---------- */

/** Formas de la biblioteca (las del modelo). */
export const FORMAS = [
  { id: "estandar", nombre: "Estándar" },
  { id: "circulo", nombre: "Círculo" },
  { id: "hexagono", nombre: "Hexágono" },
  { id: "estrella", nombre: "Estrella" },
  { id: "casa", nombre: "Casa" },
  { id: "escudo", nombre: "Escudo" },
  { id: "nube", nombre: "Nube" }
];
export const esFormaBiblioteca = (id) => FORMAS.some(f => f.id === id);

/** Lleva un polígono a su caja centrada en el origen con media medida 1. */
export function normalizar(pts) {
  const c = cajaDe(pts), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2, s = Math.max(c.w, c.h) / 2 || 1;
  return pts.map(([x, y]) => [(x - cx) / s, (y - cy) / s]);
}

function densificar(pts, paso) {
  const o = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso));
    for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return o;
}

/** ¿Todo lo que queda fuera del radio 34 está dentro de la envolvente? */
export function excede(N, pts, tol = 0.05) {
  for (const [x, y] of densificar(pts, 0.5)) {
    if (Math.hypot(x, y) < CENTRO - tol) continue;
    if (!enEnvolvente(N, x, y, tol)) return true;
  }
  return false;
}

/**
 * fit() de geo.py: escala la forma y la mueve sobre el eje vertical hasta el
 * mayor tamaño que quepa en la envolvente.
 */
export function ajustar(base, N) {
  const c = cajaDe(base), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  const s = base.map(([x, y]) => [x - cx, y - cy]);
  const muestras = densificar(s, Math.max(c.w, c.h) / 160 || 0.01);
  const cabe = (m, y) => {
    for (const [x, yy] of muestras) if (!enEnvolvente(N, x * m, yy * m - y)) return false;
    return true;
  };
  let mejor = [0, CENTRO];
  for (let k = 0; k < 117; k++) {
    const y = CENTRO + k * 0.5;
    let lo = 0, hi = 60;
    if (!cabe(mejor[0] + 1e-9, y)) continue;   // aquí no supera lo ya encontrado
    for (let it = 0; it < 22; it++) { const m = (lo + hi) / 2; if (cabe(m, y)) lo = m; else hi = m; }
    if (lo > mejor[0]) mejor = [lo, y];
  }
  const [m, y] = mejor;
  return s.map(([x, yy]) => [x * m, yy * m - y]);
}

const CACHE_AJUSTE = new Map();
/** Forma ya ajustada (sin la escala ni el desplazamiento del usuario). */
export function formaAjustada(N, forma) {
  const tipo = forma && forma.tipo || "estandar";
  if (tipo === "estandar") return formaEstandar(N);
  if (EJEMPLOS_8[tipo]) {
    if (N === 8) return pares(EJEMPLOS_8[tipo]);
    const k = N + "|" + tipo;
    if (!CACHE_AJUSTE.has(k)) CACHE_AJUSTE.set(k, ajustar(normalizar(pares(EJEMPLOS_8[tipo])), N));
    return CACHE_AJUSTE.get(k);
  }
  if (tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) {
    const k = N + "|p|" + forma.pts.join(",");
    if (!CACHE_AJUSTE.has(k)) {
      if (CACHE_AJUSTE.size > 200) CACHE_AJUSTE.clear();
      CACHE_AJUSTE.set(k, ajustar(pares(forma.pts), N));
    }
    return CACHE_AJUSTE.get(k);
  }
  return formaEstandar(N);
}

/** Forma final de una ficha: ajustada + tamaño (escala) y posición (dy) que elija el usuario. */
export function formaFinal(N, forma) {
  const base = formaAjustada(N, forma);
  const esc = forma && Number.isFinite(forma.escala) ? forma.escala : 1, dy = forma && Number.isFinite(forma.dy) ? forma.dy : 0;
  if (esc === 1 && dy === 0) return base;
  const c = cajaDe(base), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return base.map(([x, y]) => [cx + (x - cx) * esc, cy + (y - cy) * esc + dy]);
}

/* ---------- ficha: centro + cuello + forma ---------- */

const RES = 12; // px por mm de la rejilla de unión

function trazarPts(ctx, pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** leaf() de geo.py: contorno exterior de centro + cuello prolongado + forma. */
function unirFicha(N, s, libre) {
  const ne = cuello(N), cy = centroide(s)[1], cs = cajaDe(s);
  const rects = [[ne.x0, Math.min(cy, ne.y0), ne.x1, ne.y1]];
  if (libre && cs.y1 < ne.y1) rects.push([ne.x0, cs.y1, ne.x1, ne.y1]);
  const x0 = Math.min(-CENTRO, cs.x0, ne.x0) - 2, x1 = Math.max(CENTRO, cs.x1, ne.x1) + 2;
  const y0 = Math.min(cs.y0, cy, ne.y0) - 2, y1 = CENTRO + 2;
  const W = Math.ceil((x1 - x0) * RES), H = Math.ceil((y1 - y0) * RES);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(RES, 0, 0, RES, -x0 * RES, -y0 * RES);
  ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.arc(0, 0, CENTRO, 0, Math.PI * 2); ctx.fill();
  // Cuello recortado a (envolvente ∪ disco de 34,5): dos rellenos, uno por cada parte.
  const env = envolvente(N);
  for (const recorte of ["env", "disco"]) {
    ctx.save(); ctx.beginPath();
    if (recorte === "env") trazarPts(ctx, env); else ctx.arc(0, 0, CENTRO + 0.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    for (const [a, b, cc, d] of rects) ctx.rect(a, b, cc - a, d - b);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); trazarPts(ctx, s); ctx.fill("nonzero");
  const datos = ctx.getImageData(0, 0, W, H).data;
  const m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = datos[i * 4 + 3] >= 128 ? 1 : 0;
  // Solo la parte unida al centro (un solo polígono).
  const { m: unida, sueltas } = conectadoA(m, W, H, Math.round(-y0 * RES));
  const borde = simplificar(contorno(unida, W, H), 0.5);
  // Cada punto de la rejilla se lleva al borde exacto más cercano (forma, centro o cuello).
  const sx = s.length;
  const pts = borde.map(([px, py]) => {
    let x = px / RES + x0, y = py / RES + y0;
    let mejor = 0.16, q = null;
    for (let i = 0; i < sx; i++) {
      const a = s[i], b = s[(i + 1) % sx], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      let t = L ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const cx = a[0] + t * dx, cy2 = a[1] + t * dy, d = Math.hypot(x - cx, y - cy2);
      if (d < mejor) { mejor = d; q = [cx, cy2]; }
    }
    const r = Math.hypot(x, y);
    if (Math.abs(r - CENTRO) < mejor) { mejor = Math.abs(r - CENTRO); q = [x * CENTRO / r, y * CENTRO / r]; }
    for (const xc of [ne.x0, ne.x1]) if (Math.abs(x - xc) < mejor) { mejor = Math.abs(x - xc); q = [xc, y]; }
    return q || [x, y];
  });
  return { pts, sueltas };
}

/* ---------- zonas editables ---------- */

/**
 * Rectángulo útil (el de mayor área) dentro de un polígono entre las alturas
 * y0 y y1: barrido horizontal y ventanas de filas seguidas.
 */
export function rectDe(poly, y0, y1) {
  const paso = 0.25, filas = [];
  for (let y = y0; y <= y1 + 1e-9; y += paso) {
    const yy = Math.min(Math.max(y, y0 + 0.01), y1 - 0.01), xs = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > yy) !== (yj > yy)) xs.push((xj - xi) * (yy - yi) / (yj - yi) + xi);
    }
    xs.sort((a, b) => a - b);
    let mejor = null;
    for (let k = 0; k + 1 < xs.length; k += 2) if (!mejor || xs[k + 1] - xs[k] > mejor[1] - mejor[0]) mejor = [xs[k], xs[k + 1]];
    filas.push({ y, m: mejor });
  }
  let mejor = null;
  for (let a = 0; a < filas.length; a++) {
    if (!filas[a].m) continue;
    let izq = -Infinity, der = Infinity;
    for (let b = a; b < filas.length && filas[b].m; b++) {
      izq = Math.max(izq, filas[b].m[0]); der = Math.min(der, filas[b].m[1]);
      if (der - izq <= 0) break;
      const h = filas[b].y - filas[a].y, s = (der - izq) * h;
      if (h > 0 && (!mejor || s > mejor.s)) mejor = { x: izq, y: filas[a].y, w: der - izq, h, s };
    }
  }
  return mejor && { x: mejor.x, y: mejor.y, w: mejor.w, h: mejor.h };
}

const ZONAS_ESTANDAR_8 = (() => {
  const z = {};
  for (const k of Object.keys(FRANJAS)) {
    const poly = pares(ZONAS_8[k]);
    const c = cajaDe(poly);
    z[k] = { poly, rect: rectDe(poly, c.y0, c.y1) };
  }
  return z;
})();

const RES_Z = 6; // px por mm para las zonas
/**
 * Zonas: la forma reducida 4 mm hacia dentro, cortada en las franjas. Si una
 * franja queda vacía o muy angosta, una sola zona («unica») para imagen y texto.
 */
export function zonasDe(s) {
  const cs = cajaDe(s), x0 = cs.x0 - 1, y0 = cs.y0 - 1;
  const W = Math.ceil((cs.w + 2) * RES_Z), H = Math.ceil((cs.h + 2) * RES_Z);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(RES_Z, 0, 0, RES_Z, -x0 * RES_Z, -y0 * RES_Z);
  ctx.beginPath(); trazarPts(ctx, s); ctx.fill();
  const datos = ctx.getImageData(0, 0, W, H).data;
  const fuera = new Uint8Array(W * H);
  for (let i = 0; i < fuera.length; i++) fuera[i] = datos[i * 4 + 3] >= 128 ? 0 : 1;
  const d = distancia(fuera, W, H), lim = MARGEN_ZONA * RES_Z;
  /** Intervalo más ancho de la fila (en mm) o null. */
  const fila = (py) => {
    let mejor = null, ini = -1;
    for (let px = 0; px <= W; px++) {
      const den = px < W && d[py * W + px] > lim;
      if (den && ini < 0) ini = px;
      if (!den && ini >= 0) { if (!mejor || px - ini > mejor[1] - mejor[0]) mejor = [ini, px]; ini = -1; }
    }
    return mejor ? [mejor[0] / RES_Z + x0, mejor[1] / RES_Z + x0] : null;
  };
  const zona = (ya, yb) => {
    const izq = [], der = [];
    let total = 0;
    for (let y = ya; y <= yb + 1e-9; y += 0.5) {
      total++;
      const py = Math.round((y - y0) * RES_Z);
      if (py < 0 || py >= H) continue;
      const f = fila(py);
      if (f) { izq.push([f[0], y]); der.push([f[1], y]); }
    }
    if (izq.length < Math.max(3, total * 0.6)) return null;
    const poly = [...izq, ...der.reverse()];
    const c2 = cajaDe(poly), rect = rectDe(poly, c2.y0, c2.y1);
    if (!rect || rect.w < 8 || rect.h < 4) return null;
    return { poly, rect };
  };
  const z = {};
  let bien = true;
  for (const [k, [ya, yb]] of Object.entries(FRANJAS)) { z[k] = zona(ya, yb); if (!z[k]) bien = false; }
  if (bien) return z;
  const unica = zona(cs.y0 + MARGEN_ZONA, Math.min(cs.y1, -CENTRO) - MARGEN_ZONA);
  return unica ? { unica } : {};
}

/* ---------- lengüetas y ranuras ---------- */

/** Ficha i (1…N): banda y ángulo de su lengüeta. */
export function tipoFicha(i) {
  return { banda: i % 2 ? "A" : "B", angulo: Math.floor((i - 1) / 2) % 2 === 0 ? 180 : 0 };
}

/** Lengüeta de la ficha i: corte (3 lados) y bisagra (doblez), ya giradas. */
export function lengueta(i) {
  const { banda, angulo } = tipoFicha(i), r = BANDAS[banda] + SW / 2, L = SW + FL;
  const g = (p) => girar(p, angulo);
  return {
    banda, angulo,
    corte: [[-FW / 2, -r], [-FW / 2, -r + L], [FW / 2, -r + L], [FW / 2, -r]].map(g),
    bisagra: [[-FW / 2, -r], [FW / 2, -r]].map(g)
  };
}

/** Ranura de la ficha i (recibe la lengüeta de i−1). */
export function ranura(i, N) {
  const { banda, angulo } = tipoFicha(i - 1), r = BANDAS[banda], st = 360 / N;
  const e = grados(Math.asin((FW / 2 + CLR) / (r - SW / 2)));
  const a0 = angulo - st - e, a1 = angulo + e, n = 80;
  const o = [], q = [];
  for (let k = 0; k <= n; k++) o.push(P(r + SW / 2, a0 + (a1 - a0) * k / n));
  for (let k = 0; k <= n; k++) q.push(P(r - SW / 2, a1 - (a1 - a0) * k / n));
  return { radio: r, inicio: a0, fin: a1, contorno: [...o, ...q] };
}

/* ---------- movimiento ---------- */

/** Regla del modelo: después de mover H1 (ang[0]), las demás se arrastran. */
export function arrastrar(ang, a1, paso) {
  const N = ang.length;
  ang[0] = Math.min(0, Math.max(-paso * (N - 1), a1));
  for (let k = 1; k < N - 1; k++) ang[k] = Math.min(Math.max(ang[k], ang[k - 1]), ang[k - 1] + paso);
  ang[N - 1] = 0;
  return ang;
}
/** Lleva H1 hasta `a1` en pasos menores que `paso` (como pide el modelo). */
export function llevar(ang, a1, paso) {
  const fin = Math.min(0, Math.max(-paso * (ang.length - 1), a1));
  let act = ang[0];
  const max = paso * 0.45;
  while (Math.abs(fin - act) > 1e-9) {
    act += Math.max(-max, Math.min(max, fin - act));
    arrastrar(ang, act, paso);
  }
  return arrastrar(ang, fin, paso);
}
/** Ángulos abiertos: ang[k] = min(0, ang[0] + paso·k) con ang[0] = −paso·(N−1). */
export const angulosAbiertos = (N) => Array.from({ length: N }, (_, k) => Math.min(0, -pasoDe(N) * (N - 1) + pasoDe(N) * k));

/* ---------- todo el modelo ---------- */

const CACHE_FICHA = new Map();
function fichaDe(N, forma) {
  const tipo = forma && forma.tipo || "estandar";
  const esc = forma && Number.isFinite(forma.escala) ? +forma.escala : 1, dy = forma && Number.isFinite(forma.dy) ? +forma.dy : 0;
  const clave = [N, tipo, esc, dy, tipo === "propia" && forma.pts ? forma.pts.join(",") : ""].join("|");
  if (CACHE_FICHA.has(clave)) return CACHE_FICHA.get(clave);
  const s = formaFinal(N, { ...forma, escala: esc, dy });
  const estandar = N === 8 && tipo === "estandar" && esc === 1 && dy === 0;
  let pts, sueltas = 0;
  if (estandar) pts = pares(FICHA_ESTANDAR_8);
  else ({ pts, sueltas } = unirFicha(N, s, tipo !== "estandar"));
  const r = {
    forma: s, contorno: pts, caja: cajaDe(pts), sueltas,
    excede: estandar ? false : excede(N, s),
    zonas: estandar ? ZONAS_ESTANDAR_8 : zonasDe(s)
  };
  if (CACHE_FICHA.size > 160) CACHE_FICHA.clear();
  CACHE_FICHA.set(clave, r);
  return r;
}

/**
 * Construye la línea de tiempo: N fichas (H1 arriba … HN pegada a la base),
 * cada una con su forma. `formas[i]` = { tipo, pts?, escala, dy }.
 */
export function construir(N, formas = []) {
  N = Math.max(N_MIN, Math.min(N_MAX, Math.round(N) || 8));
  const paso = pasoDe(N);
  const fichas = [];
  for (let i = 0; i < N; i++) {
    const f = fichaDe(N, formas[i]);
    fichas.push({
      i, id: "H" + (i + 1), capa: N - 1 - i, fija: i === N - 1,
      ...f,
      lengueta: i < N - 1 ? lengueta(i + 1) : null,
      ranura: i > 0 ? ranura(i + 1, N) : null
    });
  }
  return { N, paso, fichas, envolvente: envolvente(N), cuello: cuello(N), tabla: TABLA.find(t => t.fichas === N) || null };
}

/** Distancia mínima entre dos polígonos (0 si se cruzan o uno contiene al otro). */
export function distanciaPoligonos(A, B) {
  const ca = cajaDe(A), cb = cajaDe(B);
  const dSeg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const cruza = (a, b, c, d) => {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  if (dentroPoligono(B, A[0][0], A[0][1]) || dentroPoligono(A, B[0][0], B[0][1])) return 0;
  const lejos = Math.max(cb.x0 - ca.x1, ca.x0 - cb.x1, cb.y0 - ca.y1, ca.y0 - cb.y1);
  let m = Infinity;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length];
    for (let j = 0; j < B.length; j++) {
      const c = B[j], d = B[(j + 1) % B.length];
      if (lejos < 0 && cruza(a, b, c, d)) return 0;
      const v = Math.min(dSeg(a, c, d), dSeg(c, a, b));
      if (v < m) m = v;
    }
  }
  return m;
}
