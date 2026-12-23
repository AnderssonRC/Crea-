// geometria.js — «Teatro del tiempo»: fórmulas de referencia/teatro.py.
//
// mm y grados. Mundo: X derecha, Y arriba (a lo largo del lomo), Z hacia quien
// mira (igual que Three.js). Cada punto tiene dos coordenadas fijas (a, b): a
// sobre su propia base y b en la dirección de la otra base; solo giran esas dos
// direcciones. v va de 0 (arriba) a 200 (abajo): Y = 100 − v.
//
// Frente (piezas D, S y E vistas de frente): x 0..90, y 0..116, v = 42 + y;
// lado izquierdo a = 118 − x, derecho a = 28 + x.

import { PARAMETROS, FRENTE, MARGEN_ABERTURA, FIGURA, SILUETAS, VENTANAS_EJEMPLO, FIGURAS_EJEMPLO } from "./datos.js?v=20261218";
import { pares, cajaDe, centroide, tramosEn, normalizar } from "../comun/formas.js?v=20261218";

export const FONDO = PARAMETROS.fondo;                       // 25
export const [A0, A1] = PARAMETROS.teatro_a;                 // 28, 118
export const [V0, V1] = PARAMETROS.teatro_v;                 // 42, 158
export const CAJA = PARAMETROS.caja;                         // 50
export const CAJAS_V = PARAMETROS.cajas_v;                   // [[10, 40], [160, 190]]
export const OREJA = PARAMETROS.oreja;                       // 12
export const B_SILUETA = PARAMETROS.silueta_b;               // 12,5
export const ESP = PARAMETROS.espesor;                       // 0,25
export const AN = A1 - A0, AL = V1 - V0;                     // 90 × 116
export const MITAD = { w: 149, h: 200 }, LOMO = { w: 40, h: 200 };
export const FIG = { w: FIGURA.max[0], h: FIGURA.max[1] };   // 30 × 60
export const CANTIDADES = [2, 4, 6];
export const AP_INICIAL = 90;
export const ALTO_SIL = { defecto: 0.55, recomendado: 0.55, max: 0.8, min: 0.15 };
export { MARGEN_ABERTURA };

/* ---------- movimiento (especificación) ---------- */

export function dirs(apertura) {
  const t = apertura * Math.PI / 360;
  return { I: [-Math.sin(t), 0, Math.cos(t)], D: [Math.sin(t), 0, Math.cos(t)] };
}
/** lado: 'izq' o 'der' (o −1 / +1). */
export function punto(lado, a, b, v, apertura) {
  const { I, D } = dirs(apertura), izq = lado === "izq" || lado < 0, p = izq ? I : D, q = izq ? D : I;
  return [a * p[0] + b * q[0], 100 - v, a * p[2] + b * q[2]];
}
export function alfaSegura(apertura, alfa) {
  if (apertura >= 50 && apertura <= 130) return alfa;
  const cerrar = apertura < 50;
  const meta = cerrar ? Math.round(alfa / 180) * 180 : Math.round((alfa - 90) / 180) * 180 + 90;
  const k = cerrar ? Math.max(0, (apertura - 40) / 10) : Math.max(0, (140 - apertura) / 10);
  return meta + (alfa - meta) * k;
}
/** Normal de la cara de adentro de la base del lado s (−1 izquierda, +1 derecha). */
export const normalBase = (s, apertura) => { const t = apertura * Math.PI / 360; return [-s * Math.cos(t), 0, Math.sin(t)]; };
/** Coordenadas fijas (a, b) de un punto del mundo, en el lado s. */
export function abDe(s, x, apertura) {
  const { I, D } = dirs(apertura), p = s < 0 ? I : D, q = s < 0 ? D : I;
  const det = p[0] * q[2] - p[2] * q[0];
  if (Math.abs(det) < 1e-9) return { a: NaN, b: NaN };
  return { a: (x[0] * q[2] - x[2] * q[0]) / det, b: (p[0] * x[2] - p[2] * x[0]) / det };
}
/** a de un punto del frente (x 0..90) en el lado s. */
export const aDeX = (s, x) => (s < 0 ? A1 - x : A0 + x);

/* ---------- módulos de cada teatro ---------- */

const rect = ([x0, y0, x1, y1]) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
export const porTeatro = (N) => N / 2;
/** Módulos del frente (n hechos por teatro): ventana y tira de título, x 0..90, y 0..116. */
export const modulos = (n) => FRENTE[String(n)].map(m => ({ ventana: rect(m.ventana), titulo: rect(m.titulo) }));

/* ---------- ventanas ---------- */

export const FORMAS_VENTANA = Object.entries(VENTANAS_EJEMPLO).map(([id, f]) => ({ id, nombre: f.nombre }));
/** encajar() de teatro.py: escala uniforme y centra la forma en el rectángulo r. */
export function encajar(pts, r) {
  const c = cajaDe(pts), m = Math.min(r.w / (c.w || 1), r.h / (c.h || 1));
  const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return pts.map(([x, y]) => [r.x + r.w / 2 + (x - cx) * m, r.y + r.h / 2 + (y - cy) * m]);
}
/** Ventana del hecho en el rectángulo r (rectángulo: el rectángulo mismo; otras: encajar). */
export function ventanaDe(forma, r) {
  const tipo = forma && forma.tipo || "rectangulo";
  const esc = forma && Number.isFinite(forma.escala) ? Math.max(0.5, Math.min(1, forma.escala)) : 1;
  const rr = { x: r.x + r.w * (1 - esc) / 2, y: r.y + r.h * (1 - esc) / 2, w: r.w * esc, h: r.h * esc };
  if (tipo === "rectangulo") return [[rr.x, rr.y], [rr.x + rr.w, rr.y], [rr.x + rr.w, rr.y + rr.h], [rr.x, rr.y + rr.h]];
  const base = tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6 ? pares(forma.pts) : pares((VENTANAS_EJEMPLO[tipo] || VENTANAS_EJEMPLO.rectangulo).pts);
  return encajar(base, rr);
}

/* ---------- siluetas ---------- */

export const FORMAS_SILUETA = [{ id: "ninguna", nombre: "Ninguna" }, ...Object.entries(SILUETAS).map(([id, f]) => ({ id, nombre: f.nombre }))];
/** Perfil (x 0..1, altura 0..1) de la silueta del hecho, o null si no lleva. */
export function perfilDe(sil) {
  const tipo = sil && sil.tipo || "ninguna";
  if (tipo === "ninguna") return null;
  if (tipo === "propia" && Array.isArray(sil.perfil) && sil.perfil.length >= 4) return pares(sil.perfil);
  return SILUETAS[tipo] ? SILUETAS[tipo].perfil : null;
}
/** Zona de la silueta: la ventana agrandada 3 mm por lado. */
export const zonaSilueta = (v) => ({ x: v.x - MARGEN_ABERTURA, y: v.y - MARGEN_ABERTURA, w: v.w + 2 * MARGEN_ABERTURA, h: v.h + 2 * MARGEN_ABERTURA });
/** silueta() de teatro.py: polígono apoyado en el borde de abajo de la zona z. */
export function silueta(perfil, z, alto = ALTO_SIL.defecto) {
  const h = z.h * alto, y1 = z.y + z.h;
  return [[z.x, y1], ...perfil.map(([x, y]) => [z.x + x * z.w, y1 - Math.max(0, Math.min(1, y)) * h]), [z.x + z.w, y1]];
}
/** Abertura de la pieza S: la zona menos la silueta (la silueta siempre toca el piso). */
export function abertura(perfil, z, alto) {
  if (!perfil) return [[z.x, z.y], [z.x + z.w, z.y], [z.x + z.w, z.y + z.h], [z.x, z.y + z.h]];
  const s = silueta(perfil, z, alto);
  const borde = s.slice(1, -1).reverse();
  if (borde[0][0] < z.x + z.w - 1e-6) borde.unshift([z.x + z.w, z.y + z.h]);
  if (borde[borde.length - 1][0] > z.x + 1e-6) borde.push([z.x, z.y + z.h]);
  return [[z.x, z.y], [z.x + z.w, z.y], ...borde];
}
/**
 * Forma libre → perfil: se mide el borde de arriba en 48 columnas. Las partes
 * sueltas quedan unidas al piso (la columna se rellena hasta abajo).
 */
export function perfilDeForma(pts) {
  const c = cajaDe(pts), n = 48, out = [];
  let sueltas = false;
  for (let k = 0; k <= n; k++) {
    const x = c.x0 + c.w * Math.min(0.999, Math.max(0.001, k / n));
    const t = tramosEn(pts, x);
    if (!t.length) { out.push([k / n, 0]); continue; }
    const arriba = Math.min(...t.map(z => z[0])), abajo = Math.max(...t.map(z => z[1]));
    if (abajo < c.y1 - c.h * 0.02 || t.length > 1) sueltas = true;
    out.push([k / n, (c.y1 - arriba) / (c.h || 1)]);
  }
  return { perfil: out.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]), sueltas };
}

/* ---------- figura colgante ---------- */

export const FORMAS_FIGURA = Object.entries(FIGURAS_EJEMPLO).map(([id, f]) => ({ id, nombre: f.nombre }));
/** centrar() de teatro.py: centro de masa en x = 0, a lo sumo 15 mm a cada lado y 60 de alto. */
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
export function figuraDe(forma) {
  const tipo = forma && forma.tipo || "estrella";
  if (tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) return centrar(normalizar(pares(forma.pts)));
  return centrar(pares((FIGURAS_EJEMPLO[tipo] || FIGURAS_EJEMPLO.estrella).pts));
}
/** Tramo más largo del hilo (x = 0) dentro de la figura. */
export function tramoHilo(fig) {
  const t = tramosEn(fig.map(([x, y]) => [y, x]), 0);
  return t.reduce((m, [a, b]) => Math.max(m, b - a), 0);
}
export const HILO_MIN = 12;

/* ---------- modelo ---------- */

export function construir(N, fichas = [], figura = null) {
  N = CANTIDADES.includes(N) ? N : 4;
  const n = porTeatro(N), M = modulos(n), alto = AL / n;
  const hechos = Array.from({ length: N }, (_, i) => {
    const s = i < n ? -1 : 1, k = i % n, m = M[k], f = fichas[i] || {};
    const sil = f.silueta || {}, perfil = perfilDe(sil);
    const altoSil = Number.isFinite(sil.alto) ? Math.max(ALTO_SIL.min, Math.min(ALTO_SIL.max, sil.alto)) : ALTO_SIL.defecto;
    const z = zonaSilueta(m.ventana);
    return {
      i, s, k, nombre: (s < 0 ? "teatro izquierdo " : "teatro derecho ") + (k + 1),
      modulo: { y0: k * alto, y1: (k + 1) * alto },
      ventanaRect: m.ventana, titulo: m.titulo,
      ventana: ventanaDe(f.forma, m.ventana),
      zona: z, perfil, altoSil,
      silueta: perfil ? silueta(perfil, z, altoSil) : null,
      abertura: abertura(perfil, z, altoSil),
      fondo: { x: m.ventana.x - 5, y: m.ventana.y - 5, w: m.ventana.w + 10, h: m.ventana.h + 10 },
      altoAlto: altoSil > ALTO_SIL.recomendado + 1e-6
    };
  });
  const fig = figuraDe(figura);
  return { N, n, hechos, figura: fig, cajaFigura: cajaDe(fig), hilo: tramoHilo(fig) };
}

/** revisar() de teatro.py (en JS) más la holgura de la figura con alfaSegura. */
export function revisar() {
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  let frentes = 0, paredes = 0, caras = 0, holgura = Infinity;
  for (let ap = 1; ap <= 179; ap++) {
    for (const s of [-1, 1]) {
      frentes = Math.max(frentes, Math.abs(d(punto(s, A0, FONDO, 42, ap), punto(s, A1, FONDO, 42, ap)) - AN));
      paredes = Math.max(paredes, Math.abs(d(punto(s, A0, 0, 42, ap), punto(s, A0, FONDO, 42, ap)) - FONDO), Math.abs(d(punto(s, A1, 0, 42, ap), punto(s, A1, FONDO, 42, ap)) - FONDO));
      caras = Math.max(caras, Math.abs(d(punto(s, CAJA, 0, 10, ap), punto(s, CAJA, CAJA, 10, ap)) - CAJA));
    }
    // La figura (±15 mm en la dirección de alfa) no cruza el plano de ningún frente.
    const F = punto("izq", CAJA, CAJA, 100, ap);
    const alfas = ap >= 40 && ap <= 140 ? Array.from({ length: 72 }, (_, k) => k * 5) : [0, 90, 180, 270];
    for (const al of alfas) {
      const a = alfaSegura(ap, al) * Math.PI / 180, dir = [Math.sin(a), 0, Math.cos(a)];
      for (const g of [FIG.w / 2, -FIG.w / 2]) {
        const x = F.map((v, i) => v + g * dir[i]);
        for (const s of [-1, 1]) {
          // (a, b) del punto en el lado s: x = a·p + b·q (p y q no son ortogonales).
          const { a: a2, b } = abDe(s, x, ap);
          // Si cae dentro del ancho del teatro, debe quedar delante del frente (b ≥ 25).
          if (a2 > A0 && a2 < A1) holgura = Math.min(holgura, b - FONDO);
        }
      }
    }
  }
  const c = (ap) => punto("izq", A1, FONDO, 42, ap)[2];
  return { frentes, paredes, caras, holgura, cerrada: { teatros: c(0), cajas: punto("izq", CAJA, CAJA, 10, 0)[2], figura: punto("izq", CAJA, CAJA, 100, 0)[2] + FIG.w / 2 }, a90: { pared: d(punto(-1, A0, 0, 42, 90), punto(-1, A0, FONDO, 42, 90)), perpendicular: (() => { const { I, D } = dirs(90); return I[0] * D[0] + I[2] * D[2]; })() } };
}
