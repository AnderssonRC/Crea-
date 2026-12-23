// formas.js — utilidades de polígonos comunes a los diseños de líneas de tiempo
// (mm, y hacia abajo): cajas, áreas, recortes convexos, envolvente convexa,
// unión por rejilla y limpieza de formas libres (sin cruces ni islas).

import { contorno, simplificar, rellenarHuecos, conectadoA } from "../../popup3d/mascara.js";

export const pares = (plano) => { const o = []; for (let i = 0; i + 1 < plano.length; i += 2) o.push([plano[i], plano[i + 1]]); return o; };
export const aPlano = (pts) => pts.flatMap(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);

export function cajaDe(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function area(pts) {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return s / 2;
}
export function centroide(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    a += f; cx += (pts[j][0] + pts[i][0]) * f; cy += (pts[j][1] + pts[i][1]) * f;
  }
  if (Math.abs(a) < 1e-12) { const c = cajaDe(pts); return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]; }
  return [cx / (3 * a), cy / (3 * a)];
}
export function dentro(pts, x, y) {
  let d = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
  }
  return d;
}
/** Lleva un polígono a su caja centrada en el origen, con la medida mayor = 2 (de −1 a 1). */
export function normalizar(pts) {
  const c = cajaDe(pts), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2, s = Math.max(c.w, c.h) / 2 || 1;
  return pts.map(([x, y]) => [(x - cx) / s, (y - cy) / s]);
}
export function densificar(pts, paso) {
  const o = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso));
    for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return o;
}
export function circulo(cx, cy, r, n = 48) {
  return Array.from({ length: n }, (_, k) => [cx + r * Math.cos(2 * Math.PI * k / n), cy + r * Math.sin(2 * Math.PI * k / n)]);
}
export function rectRedondeado(x, y, w, h, r, n = 6) {
  const o = [];
  const esq = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
  for (const [cx, cy, a0] of esq) for (let k = 0; k <= n; k++) { const a = (a0 + 90 * k / n) * Math.PI / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return o;
}

/** Envolvente convexa (cadena monótona). */
export function envolventeConvexa(puntos) {
  const p = puntos.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cruz(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cruz(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

/** Recorta el polígono `sujeto` con el polígono convexo `recorte` (Sutherland-Hodgman). */
export function recortarConvexo(sujeto, recorte) {
  let sal = sujeto.slice();
  const ccw = area(recorte) > 0;
  for (let i = 0; i < recorte.length && sal.length; i++) {
    const a = recorte[i], b = recorte[(i + 1) % recorte.length];
    const lado = (p) => { const v = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); return ccw ? v : -v; };
    const ent = sal; sal = [];
    for (let k = 0; k < ent.length; k++) {
      const p = ent[k], q = ent[(k + 1) % ent.length], lp = lado(p), lq = lado(q);
      if (lp >= 0) sal.push(p);
      if ((lp >= 0) !== (lq >= 0)) { const t = lp / (lp - lq); sal.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return sal;
}

/** Tramos [x0, x1] de un polígono sobre la recta horizontal y. */
export function tramosEn(poly, y) {
  const xs = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y)) xs.push((xj - xi) * (y - yi) / (yj - yi) + xi);
  }
  xs.sort((a, b) => a - b);
  const o = [];
  for (let k = 0; k + 1 < xs.length; k += 2) o.push([xs[k], xs[k + 1]]);
  return o;
}
/** Rectángulo horizontal más ancho dentro del polígono entre y0 y y1 (alrededor de cx). */
export function bandaEn(poly, y0, y1, cx) {
  let izq = -Infinity, der = Infinity;
  for (let k = 0; k <= 8; k++) {
    const y = y0 + (y1 - y0) * k / 8;
    const ts = tramosEn(poly, Math.min(Math.max(y, y0 + 1e-3), y1 - 1e-3));
    const t = ts.find(([a, b]) => a <= cx && cx <= b) || ts.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
    if (!t) return null;
    izq = Math.max(izq, t[0]); der = Math.min(der, t[1]);
  }
  return der - izq > 1 ? { x: izq, y: y0, w: der - izq, h: y1 - y0 } : null;
}

/* ---------- rejilla ---------- */

function mascara(W, H, dibujar) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#000";
  dibujar(ctx);
  const d = ctx.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
  return m;
}
const trazarPts = (ctx, pts) => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };

/** Componente conectado más grande de una máscara. */
function mayorParte(m, W, H) {
  const marca = new Int32Array(W * H), cola = new Int32Array(W * H);
  let mejor = 0, tam = 0, et = 0, partes = 0;
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || marca[s]) continue;
    et++; let ini = 0, fin = 0, n = 0;
    marca[s] = et; cola[fin++] = s;
    while (ini < fin) {
      const i = cola[ini++], x = i % W; n++;
      const v = (j) => { if (m[j] && !marca[j]) { marca[j] = et; cola[fin++] = j; } };
      if (x > 0) v(i - 1); if (x < W - 1) v(i + 1); if (i >= W) v(i - W); if (i < W * (H - 1)) v(i + W);
    }
    if (n > 30) partes++;
    if (n > tam) { tam = n; mejor = et; }
  }
  const o = new Uint8Array(W * H);
  for (let i = 0; i < o.length; i++) o[i] = marca[i] === mejor ? 1 : 0;
  return { m: o, partes };
}

/**
 * Forma libre → polígono simple: rellena, quita cruces, se queda con la parte
 * más grande. Devuelve { pts (normalizados), islas, partes }: islas = había
 * huecos dentro (se caerían al recortar); partes = piezas sueltas descartadas.
 */
export function poligonoSimple(pts) {
  const n = normalizar(pts), R = 300, W = 2 * R + 8;
  const m0 = mascara(W, W, (ctx) => { ctx.setTransform(R, 0, 0, R, R + 4, R + 4); ctx.beginPath(); trazarPts(ctx, n); ctx.fill("nonzero"); });
  const { m: m1, partes } = mayorParte(m0, W, W);
  const m2 = rellenarHuecos(m1, W, W);
  let huecos = 0;
  for (let i = 0; i < m2.length; i++) if (m2[i] && !m1[i]) huecos++;
  const borde = simplificar(contorno(m2, W, W), 0.8);
  if (borde.length < 3) return { pts: n, islas: false, partes: 0 };
  return { pts: normalizar(borde.map(([x, y]) => [(x - R - 4) / R, (y - R - 4) / R])), islas: huecos > 60, partes: Math.max(0, partes - 1) };
}

/**
 * Unión de polígonos por rejilla (res px por mm), recortada a `recorte`
 * (polígono) y quedándose con lo conectado a la recta y = ySemilla. Cada punto
 * del contorno se lleva al borde exacto más cercano de las piezas. Devuelve
 * { pts, sueltas }.
 */
export function unir(polis, recorte, ySemilla, res = 10) {
  const c = cajaDe(recorte), x0 = c.x0 - 1, y0 = c.y0 - 1;
  const W = Math.ceil((c.w + 2) * res), H = Math.ceil((c.h + 2) * res);
  const m = mascara(W, H, (ctx) => {
    ctx.setTransform(res, 0, 0, res, -x0 * res, -y0 * res);
    ctx.beginPath(); trazarPts(ctx, recorte); ctx.clip();
    for (const p of polis) { ctx.beginPath(); trazarPts(ctx, p); ctx.fill("nonzero"); }
  });
  const fila = Math.max(0, Math.min(H - 1, Math.round((ySemilla - y0) * res - 0.5)));
  const { m: unida, sueltas } = conectadoA(m, W, H, fila);
  const borde = simplificar(contorno(rellenarHuecos(unida, W, H), W, H), 0.45);
  const lados = [];
  for (const p of polis.concat([recorte])) for (let i = 0; i < p.length; i++) lados.push([p[i], p[(i + 1) % p.length]]);
  const pts = borde.map(([px, py]) => {
    const x = px / res + x0, y = py / res + y0;
    let mejor = 1.6 / res * 1.5, q = null;
    for (const [a, b] of lados) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      let t = L ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const qx = a[0] + t * dx, qy = a[1] + t * dy, d = Math.hypot(x - qx, y - qy);
      if (d < mejor) { mejor = d; q = [qx, qy]; }
    }
    return q || [x, y];
  });
  // Quita puntos repetidos seguidos.
  const limpio = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p[0] - a[0], p[1] - a[1]) > 1e-4; });
  return { pts: limpio, sueltas };
}

/** Distancia mínima entre los bordes de dos polígonos (0 si se cruzan o uno contiene al otro). */
export function distanciaPoligonos(A, B) {
  const seg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  if (dentro(B, A[0][0], A[0][1]) || dentro(A, B[0][0], B[0][1])) return 0;
  let d = Infinity;
  for (const p of A) for (let i = 0; i < B.length; i++) d = Math.min(d, seg(p, B[i], B[(i + 1) % B.length]));
  for (const p of B) for (let i = 0; i < A.length; i++) d = Math.min(d, seg(p, A[i], A[(i + 1) % A.length]));
  return d;
}
