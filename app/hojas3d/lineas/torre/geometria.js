// geometria.js — «Torre del tiempo»: fórmulas de referencia/torre.py.
//
// mm y grados. Mundo: x derecha, y hacia quien mira, z arriba; el lomo es la
// recta x = 0, z = 0. Página derecha: x = distancia al lomo, y = desde el
// borde de atrás; la izquierda es su espejo. Cada piso es un tubo de sección
// a × 15 partido en dos celdas unidas por la bisagra (s = 0, q = 0).
// Celda: punto = o + s·u + q·w + h·c (s, h en 0…a; q en 0…15).

import { PARAMETROS, CUBIERTA, CAJAS, CONFIGURACIONES, FORMAS_EJEMPLO } from "./datos.js?v=20261218";
import { pares, cajaDe, recortarConvexo, densificar } from "../comun/formas.js?v=20261218";

export const D = PARAMETROS.fondo;          // 15
export const MARCO = PARAMETROS.marco;      // 10
export const PAG = PARAMETROS.pagina;       // 150
export const ESP = PARAMETROS.espesor;      // 0,25
export { CUBIERTA };
export const PISOS = CONFIGURACIONES.map(c => c.cajas.length);   // 2, 3, 4

const rad = (g) => g * Math.PI / 180;

/** Configuración válida para 2, 3 o 4 pisos: { cajas, alfa }. */
export function configuracion(pisos) {
  const c = CONFIGURACIONES.find(x => x.cajas.length === pisos) || CONFIGURACIONES[1];
  return { cajas: c.cajas.slice(), alfa: c.alfa };
}

/** niveles() de torre.py: tipo F (bisagra adelante) y T (bisagra atrás), y de cada bisagra. */
export function niveles(cajas, alfa, y1 = 94) {
  const a = rad(alfa), L = [];
  let y = y1;
  cajas.forEach((c, k) => {
    const sg = k % 2 === 0 ? 1 : -1;
    if (k) {
      const s = (cajas[k - 1] + c) / 4, sep = Math.round((2 * s * Math.cos(a) - D * Math.sin(a)) * 2) / 2;
      y = y + (sg < 0 ? sep : -sep);
    }
    L.push({ k, id: "C" + (k + 1), lado: c, tipo: sg > 0 ? "F" : "T", sg, y });
  });
  return L;
}

/** Huella del piso sobre su página (x desde el lomo, y desde atrás). */
export function region(n, alfa) {
  const a = rad(alfa), S = Math.sin(a), C = Math.cos(a), g = n.sg;
  const f = (s, w) => [s * S + w * C, n.y + g * (s * C - w * S)];
  return [f(0, 0), f(n.lado, 0), f(n.lado, D), f(0, D)];
}
/** Punto de la página → coordenadas (s, w) del piso. */
export function local(n, alfa, p) {
  const a = rad(alfa), S = Math.sin(a), C = Math.cos(a), x = p[0], y = (p[1] - n.y) * n.sg;
  return [x * S + y * C, x * C - y * S];
}

/** vectores(): u (brazo), w (fondo), c (altura). theta = apertura 0…180; lado +1 derecha, −1 izquierda. */
export function vectores(n, alfa, theta, lado) {
  const a = rad(alfa), t = rad(theta / 2), S = Math.sin(a), C = Math.cos(a), g = n.sg;
  const p = [lado * Math.sin(t), 0, Math.cos(t)];
  const u = [S * p[0], C * g, S * p[2]];
  const w = [C * p[0], -S * g, C * p[2]];
  let c = [0, -g * S * Math.cos(t), C];
  const m = Math.hypot(...c); c = c.map(v => v / m);
  return { u, w, c };
}
/** pose() de la especificación: { id, o, u, w, c } de cada piso. */
export function pose(L, alfa, theta, lado) {
  let base = [0, 0, 0];
  return L.map(n => {
    const { u, w, c } = vectores(n, alfa, theta, lado);
    const o = [base[0], base[1] + n.y, base[2]];
    base = base.map((v, i) => v + n.lado * c[i]);
    return { id: n.id, o, u, w, c };
  });
}
/** Dirección de la página (lado +1 derecha, −1 izquierda) y su normal hacia adentro. */
export function pagina(theta, lado) {
  const t = rad(theta / 2);
  return { p: [lado * Math.sin(t), 0, Math.cos(t)], n: [-lado * Math.cos(t), 0, Math.sin(t)] };
}

/* ---------- piezas planas ---------- */

/** Pieza C_k: franjas, dobleces, bisagra, cortes y marca del piso siguiente. */
export function pieza(L, k, alfa) {
  const n = L[k], a = n.lado, alto = 2 * a + 45;
  const sig = L[k + 1];
  let marca = null;
  if (sig) {
    const dato = CAJAS.find(c => c.id === n.id && c.lado === a && c.bisagra_y === n.y);
    const datoSig = CAJAS.find(c => c.id === sig.id && c.lado === sig.lado && c.bisagra_y === sig.y);
    if (dato && datoSig && dato.marca_piso_siguiente_sw && alfa === 60) marca = dato.marca_piso_siguiente_sw;
    else {
      const inter = recortarConvexo(region(n, alfa), region(sig, alfa));
      marca = inter.length >= 3 ? inter.map(p => local(n, alfa, p).map(v => Math.round(v * 1000) / 1000)) : null;
    }
  }
  return {
    ancho: 2 * a, alto,
    franjas: { pestana1: [0, D], frente: [D, D + a], arriba: [D + a, 2 * D + a], atras: [2 * D + a, 2 * D + 2 * a], pestana2: [2 * D + 2 * a, alto] },
    dobleces_y: [D, D + a, 2 * D + a, 2 * D + 2 * a],
    bisagra: n.tipo === "F" ? [D, D + a] : [2 * D + a, 2 * D + 2 * a],
    cortes: n.tipo === "F" ? [[0, D], [D + a, alto]] : [[0, 2 * D + a], [2 * D + 2 * a, alto]],
    marca,
    /** Marca (s, w) → punto de la pieza, en la celda de la izquierda de la pieza (−1) o de la derecha (+1). */
    marcaEn: (s, w, mitad) => [a + mitad * s, n.tipo === "F" ? D + a + w : 2 * D + a - w]
  };
}

/* ---------- ventanas ---------- */

export const FORMAS = [
  { id: "cuadrado", nombre: "Cuadrado" },
  { id: "circulo", nombre: "Círculo" },
  { id: "hexagono", nombre: "Hexágono" },
  { id: "arco", nombre: "Arco" },
  { id: "estrella", nombre: "Estrella" },
  { id: "nube", nombre: "Nube" }
];

/** ajustar() de torre.py: escala y centra la forma en el cuadro de ventana (a − 2·marco). */
function ajustar(base, a) {
  const c = cajaDe(base), m = (a - 2 * MARCO) / Math.max(c.w, c.h);
  const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  return base.map(([x, y]) => [(x - cx) * m, (y - cy) * m]);
}
const CACHE = new Map();
/** Ventana de un hecho, centrada en (0, 0) (vista de frente, y hacia abajo): ajustada + tamaño y posición del usuario. */
export function ventanaDe(a, forma) {
  const tipo = forma && forma.tipo || "cuadrado";
  let base;
  if (tipo === "propia" && Array.isArray(forma.pts) && forma.pts.length >= 6) base = pares(forma.pts);
  else base = pares(FORMAS_EJEMPLO[tipo] || FORMAS_EJEMPLO.cuadrado);
  const k = a + "|" + tipo + "|" + (tipo === "propia" ? forma.pts.join(",") : "");
  if (!CACHE.has(k)) { if (CACHE.size > 300) CACHE.clear(); CACHE.set(k, ajustar(base, a)); }
  const aj = CACHE.get(k);
  const esc = forma && Number.isFinite(forma.escala) ? forma.escala : 1;
  const dx = forma && Number.isFinite(forma.dx) ? forma.dx : 0, dy = forma && Number.isFinite(forma.dy) ? forma.dy : 0;
  return aj.map(([x, y]) => [x * esc + dx, y * esc + dy]);
}
/** ¿La ventana deja menos de 10 mm de marco en algún lado? */
export function excede(a, v, tol = 0.05) {
  const lim = a / 2 - MARCO + tol;
  return densificar(v, 1).some(([x, y]) => Math.abs(x) > lim || Math.abs(y) > lim);
}

/* ---------- modelo completo ---------- */

/**
 * Modelo de la torre para `pisos` (2, 3 o 4) y las formas de las ventanas.
 * hechos[i]: piso = ⌊i/2⌋, celda izquierda (lado −1) para i par, derecha para
 * i impar (orden: de abajo hacia arriba y de izquierda a derecha).
 */
export function construir(pisos, formas = []) {
  const { cajas, alfa } = configuracion(pisos);
  const L = niveles(cajas, alfa);
  const pisosGeo = L.map((n, k) => ({ ...n, pieza: pieza(L, k, alfa), huella: region(n, alfa) }));
  const hechos = [];
  for (let i = 0; i < 2 * L.length; i++) {
    const k = Math.floor(i / 2), lado = i % 2 === 0 ? -1 : 1, a = L[k].lado;
    const v = ventanaDe(a, formas[i]);
    hechos.push({ i, k, lado, a, id: L[k].id + (lado < 0 ? " izq." : " der."), ventana: v, caja: cajaDe(v), excede: excede(a, v), tarjeta: a - 4, acetato: a - 10 });
  }
  return { pisos: L.length, alfa, L, cajas, pisosGeo, hechos, N: hechos.length };
}

/** revisar() de torre.py (sin choques): rigidez, mitades y medidas cerrada. */
export function revisar(pisos) {
  const { cajas, alfa } = configuracion(pisos), L = niveles(cajas, alfa);
  let e = 0, cr = 9, pz = 9;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let th = 0; th <= 180; th++) {
    const P = pose(L, alfa, th, 1), Q = pose(L, alfa, th, -1), t = rad(th / 2), nr = [-Math.cos(t), 0, Math.sin(t)];
    P.forEach((a, i) => {
      const b = Q[i];
      e = Math.max(e, Math.abs(dot(a.u, a.c)), Math.abs(dot(a.u, a.w)), Math.abs(Math.hypot(...a.u) - 1), Math.abs(Math.hypot(...a.c) - 1),
        ...a.c.map((v, j) => Math.abs(v - b.c[j])), ...a.o.map((v, j) => Math.abs(v - b.o[j])));
      cr = Math.min(cr, a.u[0], a.w[0]);
      pz = Math.min(pz, dot(a.c, nr));
    });
  }
  const X = [], Y = [];
  pose(L, alfa, 0, 1).forEach(({ o, u, w, c }, i) => {
    for (const s of [0, L[i].lado]) for (const q of [0, D]) for (const h of [0, L[i].lado]) {
      const v = [0, 1, 2].map(j => o[j] + s * u[j] + q * w[j] + h * c[j]); X.push(v[2]); Y.push(v[1]);
    }
  });
  const r1 = (v) => Math.round(v * 10) / 10;
  return { error_rigidez: e, mitades_no_cruzan: cr > -1e-9, pisos_no_cruzan: pz > -1e-9, cerrada_x: [r1(Math.min(...X)), r1(Math.max(...X))], cerrada_y: [r1(Math.min(...Y)), r1(Math.max(...Y))], cabe: Math.max(...X) <= PAG - 3 && Math.min(...Y) >= 3 && Math.max(...Y) <= PAG - 3 };
}
