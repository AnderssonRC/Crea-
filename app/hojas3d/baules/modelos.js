// modelos.js — «Baúles de recuerdo»: las cajas como redes plegables.
//
// Cada caja es una o más PIEZAS de papel. Cada pieza es un árbol de PANELES
// planos unidos por bisagras (dobleces). La red se dibuja en el plano
// (centímetros, eje y hacia ARRIBA, lado impreso mirando al frente, +z).
// Para armarla, cada panel gira sobre su bisagra un ángulo: positivo = se
// dobla hacia atrás (lo impreso queda por fuera), negativo = hacia el frente.
//
// Con eso, la misma descripción sirve para todo: el dibujo de la plantilla,
// las líneas de corte y doblez, la vista 3D animada y la orientación de los
// adornos de cada cara.
//
// Convención de `pegar(padre, borde, forma, angulo)`: la forma se da en
// coordenadas locales de la bisagra: su primer lado va de (0,0) a (L,0)
// (L = largo de la bisagra) y el resto queda en v > 0, en sentido antihorario.

const rad = (d) => d * Math.PI / 180, grados = (r) => r * 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rampa = (x, a = 0, b = 1) => clamp((x - a) / ((b - a) || 1), 0, 1);
const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/* ---------- matrices 4 × 4 (por columnas, como Three.js) ---------- */

export const identidad = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
export const traslacion = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
function rotacionEje([x, y, z], t) {
  const c = Math.cos(t), s = Math.sin(t), C = 1 - c;
  return [c + x * x * C, y * x * C + z * s, z * x * C - y * s, 0,
    x * y * C - z * s, c + y * y * C, z * y * C + x * s, 0,
    x * z * C + y * s, y * z * C - x * s, c + z * z * C, 0, 0, 0, 0, 1];
}
export function aplicar(m, [x, y, z], w = 1) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
}
/** Red (x, y, z) → escena 3D: x → x, z → −y (lo doblado hacia atrás sube), y → z. */
const MAPA = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
/** Media vuelta sobre el eje vertical de la mesa (para tapas y cajas impresas por dentro). */
const VOLTEO = [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Cuarto de vuelta: los prismas (red que empieza en una pared) quedan de pie, con la tapa arriba. */
const ERGUIR = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
const baseDe = (pieza) => { let b = pieza.volteada ? mul(VOLTEO, MAPA) : MAPA; if (pieza.erguida) b = mul(ERGUIR, b); return b; };

/* ---------- formas (en coordenadas de la bisagra) ---------- */

function arco(cx, cy, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = rad(a0 + (a1 - a0) * i / n); out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  return out;
}
function bezier(p0, c, p1, n) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  return out;
}

export const F = {
  rect: (h) => (L) => [[0, 0], [L, 0], [L, h], [0, h]],
  /** Pestaña de pegar: trapecio con las puntas recortadas. */
  pest: (h, b) => (L) => { const bb = Math.min(b ?? h * 0.85, L * 0.3); return [[0, 0], [L, 0], [L - bb, h], [bb, h]]; },
  /** Lengüeta de cierre: puntas redondeadas y un poco más angosta. */
  leng: (h, r = 0.8, m = 0.12) => (L) => {
    const rr = Math.max(0.05, Math.min(r, h * 0.9, (L - 2 * m) / 2));
    return [[0, 0], [L, 0], [L - m, h - rr], ...arco(L - m - rr, h - rr, rr, 0, 90, 6).slice(1), ...arco(m + rr, h - rr, rr, 90, 180, 6).slice(1)];
  },
  tri: (h) => (L) => [[0, 0], [L, 0], [L / 2, h]],
  /** Pared con frontón (casita, maletín): rectángulo + triángulo arriba. */
  pent: (h, g) => (L) => [[0, 0], [L, 0], [L, h], [L / 2, h + g], [0, h]],
  /** Polígono regular de N lados, con el primer lado sobre la bisagra. */
  regular: (N) => (L) => {
    const pts = [[0, 0]];
    let p = [0, 0], dir = 0;
    for (let i = 0; i < N - 1; i++) { p = [p[0] + L * Math.cos(rad(dir)), p[1] + L * Math.sin(rad(dir))]; pts.push(p); dir += 360 / N; }
    return pts;
  },
  petalo: (p) => (L) => [[0, 0], [L, 0], [L, p * 0.32], ...bezier([L, p * 0.32], [L * 1.02, p * 0.86], [L / 2, p], 7), ...bezier([L / 2, p], [-L * 0.02, p * 0.86], [0, p * 0.32], 7)]
};

/** Polígono cualquiera (antihorario) con el lado k como bisagra → forma local. */
function formaDesde(poly, k) {
  const n = poly.length, rot = [...poly.slice(k), ...poly.slice(0, k)];
  const A = rot[0], B = rot[1];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], v = [-u[1], u[0]];
  const pts = rot.map(p => [(p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1], (p[0] - A[0]) * v[0] + (p[1] - A[1]) * v[1]]);
  return () => pts.slice(0, n);
}

/** Ranura redondeada (agujero de asa) centrada en (cx, cy). */
function ranura(cx, cy, w, h) {
  const r = h / 2;
  return [...arco(cx + w / 2 - r, cy, r, -90, 90, 8), ...arco(cx - w / 2 + r, cy, r, 90, 270, 8)];
}
const hueco = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/* ---------- red de paneles ---------- */

class Red {
  constructor() { this.paneles = []; }
  _add(p) { p.i = this.paneles.length; this.paneles.push(p); return p.i; }

  /** Panel raíz, en coordenadas de la red (antihorario). */
  raiz(pts, o = {}) {
    return this._add({ ...o, pts, padre: -1, U: [1, 0], V: [0, 1], O: [0, 0], agujeros: o.agujeros || [], paso: 0 });
  }

  /**
   * Panel unido al lado `borde` del panel `padre`.
   *   forma  (L) => puntos locales (ver arriba)
   *   ang    grados al armar (+ hacia atrás / − hacia el frente)
   *   o      { cara, tipo: "pestana"|"solapa", capa, oculto, abre: { hasta, desde, a }, tramo: [f0, f1], agujeros, ventana }
   */
  pegar(padre, borde, forma, ang, o = {}) {
    const P = this.paneles[padre], n = P.pts.length;
    const a0 = P.pts[borde], b0 = P.pts[(borde + 1) % n];
    const tramo = o.tramo || [0, 1];
    const a = lerp2(a0, b0, tramo[0]), b = lerp2(a0, b0, tramo[1]);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const U = [-d[0], -d[1]], V = [d[1], -d[0]], O = b;
    const T = (q) => [O[0] + q[0] * U[0] + q[1] * V[0], O[1] + q[0] * U[1] + q[1] * V[1]];
    const pts = (typeof forma === "function" ? forma(L) : forma).map(T);
    const paso = o.paso ?? (o.oculto ? Math.max(1, P.paso) : P.paso + 1);
    return this._add({ ...o, pts, padre, borde, tramo, bisagra: [a, b], ang, U, V, O, agujeros: (o.agujeros || []).map(h => h.map(T)), paso });
  }

  /** Como `pegar`, pero si el panel choca con otro en la plantilla no se agrega (devuelve −1). */
  intentar(padre, borde, forma, ang, o = {}) {
    const i = this.pegar(padre, borde, forma, ang, o);
    const A = encoger(this.paneles[i].pts, 0.05);
    if (this.paneles.some(q => q.i !== i && q.i !== padre && chocan(A, q.pts))) { this.paneles.pop(); return -1; }
    return i;
  }
}

/* ---------- choques en la plantilla ---------- */

function dentro(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function cruzan(p, q, r, s) {
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return o(r, s, p) * o(r, s, q) < 0 && o(p, q, r) * o(p, q, s) < 0;
}
function chocan(A, B) {
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (cruzan(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
  return A.some(p => dentro(p, B)) || B.some(p => dentro(p, A));
}
function encoger(pts, d) {
  const c = centroide(pts);
  return pts.map(p => { const v = [p[0] - c[0], p[1] - c[1]], L = Math.hypot(v[0], v[1]) || 1, f = Math.max(0, (L - d) / L); return [c[0] + v[0] * f, c[1] + v[1] * f]; });
}

/* ---------- catálogo de nombres de caras ---------- */

const NOMBRES = {
  fondo: "Fondo", frente: "Frente", atras: "Atrás", izquierda: "Lado izquierdo", derecha: "Lado derecho",
  tapa: "Tapa", broche: "Broche", piso: "Piso (por dentro)"
};

/** Paredes de una bandeja sobre la base l × a (lados 0 frente, 1 izquierda, 2 atrás, 3 derecha). */
function paredes(r, base, l, a, h, o = {}) {
  const ids = o.ids || ["frente", "izquierda", "atras", "derecha"];
  const formas = o.formas || {};
  const W = [];
  for (const e of [0, 1, 2, 3]) {
    W[e] = r.pegar(base, e, formas[e] || F.rect(h), o.ang ?? 90, { cara: ids[e], ...((o.extra && o.extra[e]) || {}) });
  }
  if (!o.sinPestanas) {
    const t = Math.min(1.2, a * 0.3, h * 0.9);
    for (const e of [0, 2]) for (const s of [1, 3]) r.pegar(W[e], s, F.pest(t), 90, { tipo: "pestana", capa: 1 });
  }
  return W;
}
const rectRaiz = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
const M = (id, nombre, def, min, max, paso = 0.5) => ({ id, nombre, def, min, max, paso });

/* ---------- los modelos ---------- */

export const MODELOS = [
  {
    id: "cofre", nombre: "Cofre con tapa", nivel: "Fácil",
    desc: "La caja clásica: tapa que se abre hacia atrás y lengüeta que cierra por dentro.",
    medidas: [M("l", "Largo", 9, 5, 18), M("a", "Ancho", 6, 4, 13), M("h", "Alto", 4.5, 2.5, 10)],
    pasos: ["Dobla las cuatro paredes hacia arriba y pega las pestañas grises por dentro de los lados.", "Dobla las solapas de la tapa y cierra metiendo la lengüeta por dentro del frente."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h);
      const tapa = r.pegar(W[2], 2, F.rect(a), 90, { cara: "tapa", abre: { hasta: -25 } });
      r.pegar(tapa, 2, F.leng(Math.min(2.2, h * 0.55)), 90, { tipo: "solapa", capa: 1 });
      for (const s of [1, 3]) r.pegar(tapa, s, F.pest(Math.min(1.8, h * 0.5), Math.min(1.2, a * 0.3)), 90, { tipo: "solapa", capa: 2 });
      return [{ id: "caja", nombre: "Cofre", red: r }];
    }
  },
  {
    id: "baul", nombre: "Baúl pirata", nivel: "Medio",
    desc: "Baúl de tapa curva con broche al frente. La tapa se arma con dos costados en media luna.",
    medidas: [M("l", "Largo", 10, 6, 18), M("a", "Ancho", 5, 3.5, 10), M("h", "Alto", 4, 2.5, 9)],
    pasos: ["Arma la caja: paredes hacia arriba y pestañas grises por dentro de los lados.", "Curva la tapa con los dedos (sin marcar dobleces) y pega las pestañitas de cada media luna por dentro.", "Al cerrar, el broche cae por fuera del frente."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h);
      const N = 9, rr = a / 2, c = 2 * rr * Math.sin(Math.PI / (2 * N));
      const tiras = [r.pegar(W[2], 2, F.rect(c), 90 / N, { cara: "tapa", abre: { hasta: 90 / N - 112 } })];
      for (let i = 1; i < N; i++) tiras.push(r.pegar(tiras[i - 1], 2, F.rect(c), 180 / N, { cara: "tapa", oculto: true }));
      // Costados de la tapa: media luna unida a la tira de arriba.
      const media = [];
      for (let j = 0; j <= N; j++) media.push([rr * Math.cos(Math.PI * j / N), rr * Math.sin(Math.PI * j / N)]);
      const k = (N - 1) / 2;
      [["costado1", 1], ["costado2", 3]].forEach(([id, s]) => {
        const cap = r.pegar(tiras[k], s, formaDesde(media, k), 90, { cara: id });
        const pts = r.paneles[cap].pts;
        for (let e = 2; e < pts.length - 1; e++) {
          const q = pts[e], q2 = pts[(e + 1) % pts.length];
          if (Math.hypot(q2[0] - q[0], q2[1] - q[1]) < c * 1.5) r.pegar(cap, e, F.pest(0.6, 0.25), 90, { tipo: "pestana", capa: 1 });
        }
      });
      const w = Math.min(4, l * 0.36);
      r.pegar(tiras[N - 1], 2, F.leng(Math.min(2.2, h * 0.5), 0.6, 0), 90 / N, { cara: "broche", capa: -1, tramo: [0.5 - w / (2 * l), 0.5 + w / (2 * l)] });
      return [{ id: "caja", nombre: "Baúl", red: r }];
    },
    nombres: { costado1: "Tapa: costado 1", costado2: "Tapa: costado 2", tapa: "Tapa curva" }
  },
  {
    id: "cajon", nombre: "Caja cajón", nivel: "Medio",
    desc: "Una funda y un cajón que se desliza. Dos piezas: ideal para guardar cartas y fotos.",
    medidas: [M("l", "Largo", 9, 6, 18), M("a", "Ancho", 6, 4, 12), M("h", "Alto", 3.5, 2, 8)],
    pasos: ["Funda: dobla los cuatro lados formando un tubo y pega la pestaña gris por dentro del fondo.", "Cajón: dobla las paredes hacia arriba y pega las pestañas grises por dentro.", "Desliza el cajón dentro de la funda."],
    crear({ l, a, h }) {
      const r = new Red();
      const fondo = r.raiz(rectRaiz(l, a), { cara: "f_fondo" });
      const atras = r.pegar(fondo, 2, F.rect(h), 90, { cara: "f_atras" });
      const tapa = r.pegar(atras, 2, F.rect(a), 90, { cara: "f_tapa" });
      const frente = r.pegar(tapa, 2, F.rect(h), 90, { cara: "f_frente" });
      r.pegar(frente, 2, F.pest(Math.min(1.2, a * 0.3)), 90, { tipo: "pestana", capa: 1 });
      const r2 = new Red();
      const dl = l, da = a - 0.3, dh = h - 0.3;
      const base = r2.raiz(rectRaiz(dl, da), { cara: "c_fondo" });
      const W = paredes(r2, base, dl, da, dh, { ids: ["c_lado1", "c_frente", "c_lado2", "c_atras"] });
      const tw = Math.min(2.4, da * 0.4);
      r2.pegar(W[1], 2, F.leng(0.9, 0.45, 0), -90, { tipo: "solapa", tramo: [0.5 - tw / (2 * da), 0.5 + tw / (2 * da)] });
      return [
        { id: "funda", nombre: "Funda", red: r },
        { id: "cajon", nombre: "Cajón", red: r2, colocar: (abrir) => [0.0 + abrir * 0.72 * l, 0.04, 0.15] }
      ];
    },
    nombres: { f_fondo: "Funda: abajo", f_atras: "Funda: atrás", f_tapa: "Funda: arriba", f_frente: "Funda: frente", c_fondo: "Cajón: fondo", c_frente: "Cajón: frente", c_atras: "Cajón: fondo interior", c_lado1: "Cajón: lado 1", c_lado2: "Cajón: lado 2" }
  },
  {
    id: "regalo", nombre: "Caja con tapa suelta", nivel: "Fácil",
    desc: "Una base y una tapa un poco más grande que encaja encima, como una caja de regalo.",
    medidas: [M("l", "Largo", 9, 5, 16), M("a", "Ancho", 7, 4, 14), M("h", "Alto", 4, 2, 10)],
    pasos: ["Base: dobla las paredes hacia arriba y pega las pestañas grises por dentro.", "Tapa: igual que la base; queda un poco más grande para que encaje encima."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      paredes(r, base, l, a, h);
      const L2 = l + 0.4, A2 = a + 0.4, hl = Math.min(2.6, h * 0.4);
      const r2 = new Red();
      const t = r2.raiz(rectRaiz(L2, A2), { cara: "tapa" });
      paredes(r2, t, L2, A2, hl, { ids: ["t_frente", "t_lado1", "t_atras", "t_lado2"] });
      return [
        { id: "base", nombre: "Base", red: r },
        { id: "tapa", nombre: "Tapa", red: r2, volteada: true, colocar: (abrir) => [-0.2, h + 0.03 - hl + abrir * (h * 0.8 + 2), -0.2] }
      ];
    },
    nombres: { t_frente: "Tapa: borde frente", t_atras: "Tapa: borde atrás", t_lado1: "Tapa: borde lado 1", t_lado2: "Tapa: borde lado 2" }
  },
  {
    id: "bandeja", nombre: "Bandeja con asas", nivel: "Fácil",
    desc: "Bandeja abierta y baja con dos asas recortadas. Para tener a mano recuerdos pequeños.",
    medidas: [M("l", "Largo", 12, 6, 18), M("a", "Ancho", 9, 5, 14), M("h", "Alto", 3.5, 2, 7)],
    pasos: ["Recorta también las dos ranuras de las asas.", "Dobla las paredes hacia arriba y pega las pestañas grises por dentro de los lados."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const w = Math.min(4, a * 0.45), hh = Math.min(1.1, h * 0.3);
      const asa = { agujeros: [ranura(a / 2, h * 0.68, w, hh)] };
      paredes(r, base, l, a, h, { extra: { 1: asa, 3: asa } });
      return [{ id: "caja", nombre: "Bandeja", red: r }];
    }
  },
  {
    id: "explosiva", nombre: "Caja sorpresa", nivel: "Fácil",
    desc: "Caja «explosiva»: al quitar la tapa, las paredes caen y muestran fotos y mensajes por dentro.",
    medidas: [M("l", "Lado", 6, 4, 9)],
    pasos: ["Esta caja se imprime POR DENTRO: lo que diseñes en las paredes se ve al abrirla.", "Dobla las paredes hacia arriba (sin pegarlas entre sí).", "Arma la tapa doblando sus bordes y pegando las pestañas grises; ponla encima para mantener la caja cerrada."],
    crear({ l }) {
      const r = new Red();
      const piso = r.raiz(rectRaiz(l, l), { cara: "piso" });
      const abre = { hasta: 0, desde: 0.35, a: 1 };
      for (const [e, id] of [[0, "pared1"], [1, "pared2"], [2, "pared3"], [3, "pared4"]]) r.pegar(piso, e, F.rect(l), -90, { cara: id, abre });
      const L2 = l + 0.4, hl = Math.min(2.4, l * 0.35);
      const r2 = new Red();
      const t = r2.raiz(rectRaiz(L2, L2), { cara: "tapa" });
      paredes(r2, t, L2, L2, hl, { ids: ["t_frente", "t_lado1", "t_atras", "t_lado2"] });
      return [
        { id: "base", nombre: "Caja", red: r, volteada: true },
        { id: "tapa", nombre: "Tapa", red: r2, volteada: true, colocar: (abrir) => [-0.2, l + 0.03 - hl + rampa(abrir, 0, 0.35) * l * 0.75, -0.2] }
      ];
    },
    nombres: { pared1: "Pared 1 (por dentro)", pared2: "Pared 2 (por dentro)", pared3: "Pared 3 (por dentro)", pared4: "Pared 4 (por dentro)", t_frente: "Tapa: borde 1", t_lado1: "Tapa: borde 2", t_atras: "Tapa: borde 3", t_lado2: "Tapa: borde 4" }
  },
  {
    id: "hexagonal", nombre: "Caja hexagonal", nivel: "Medio",
    desc: "Seis lados, base y tapa hexagonales con solapas que cierran por dentro.",
    medidas: [M("s", "Lado", 3.2, 2, 5), M("h", "Alto", 6, 3, 12)],
    pasos: ["Dobla los seis lados formando un tubo y pega la pestaña gris por dentro del primer lado.", "Dobla la base y pega sus pestañitas grises por dentro de los lados.", "Cierra la tapa metiendo sus solapas por dentro."],
    crear({ s, h }) { return [{ id: "caja", nombre: "Caja", red: prisma(6, s, h, false), erguida: true }]; }
  },
  {
    id: "octagonal", nombre: "Caja octagonal", nivel: "Medio",
    desc: "Ocho lados: casi redonda pero con caras planas para decorar una por una.",
    medidas: [M("s", "Lado", 2.4, 1.5, 4), M("h", "Alto", 5.5, 3, 12)],
    pasos: ["Dobla los ocho lados formando un tubo y pega la pestaña gris por dentro del primer lado.", "Dobla la base y pega sus pestañitas grises por dentro de los lados.", "Cierra la tapa metiendo sus solapas por dentro."],
    crear({ s, h }) { return [{ id: "caja", nombre: "Caja", red: prisma(8, s, h, false), erguida: true }]; }
  },
  {
    id: "redonda", nombre: "Caja redonda", nivel: "Reto",
    desc: "Un tambor: el contorno se curva sin marcar dobleces y la tapa cierra con dientecitos.",
    medidas: [M("d", "Diámetro", 6, 4, 9), M("h", "Alto", 6, 3, 12)],
    pasos: ["Curva el contorno con los dedos o enrollándolo en un lápiz (sin marcar dobleces).", "Pega la pestaña gris por dentro para cerrar el tubo.", "Dobla la base y pega sus dientecitos grises por dentro del contorno.", "Cierra la tapa metiendo sus dientecitos por dentro."],
    crear({ d, h }) { const N = 16; return [{ id: "caja", nombre: "Caja", red: prisma(N, 2 * (d / 2) * Math.sin(Math.PI / N), h, true), erguida: true }]; },
    nombres: { contorno: "Contorno" }
  },
  {
    id: "triangular", nombre: "Prisma triangular", nivel: "Fácil",
    desc: "Caja alargada de tres caras, como una barra de chocolate. Se abre por un extremo.",
    medidas: [M("l", "Largo", 11, 6, 18), M("t", "Lado del triángulo", 4.5, 3, 8)],
    pasos: ["Dobla las tres caras largas y pega la pestaña gris por dentro de la base.", "Cierra un extremo pegando sus pestañas por dentro.", "El otro extremo es la puerta: mete sus solapas por dentro."],
    crear({ l, t }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, t), { cara: "fondo" });
      const c2 = r.pegar(base, 2, F.rect(t), 120, { cara: "cara1" });
      const c3 = r.pegar(c2, 2, F.rect(t), 120, { cara: "cara2" });
      r.pegar(c3, 2, F.pest(Math.min(1.1, t * 0.28)), 120, { tipo: "pestana", capa: 1 });
      const ht = t * Math.sqrt(3) / 2;
      const e1 = r.pegar(base, 1, F.tri(ht), 90, { cara: "punta1", abre: { hasta: -20 } });
      const e2 = r.pegar(base, 3, F.tri(ht), 90, { cara: "punta2" });
      for (const s of [1, 2]) {
        r.pegar(e1, s, F.pest(Math.min(0.9, t * 0.2)), 90, { tipo: "solapa", capa: 1 });
        r.pegar(e2, s, F.pest(Math.min(0.9, t * 0.2)), 90, { tipo: "pestana", capa: 1 });
      }
      return [{ id: "caja", nombre: "Prisma", red: r }];
    },
    nombres: { cara1: "Cara inclinada 1", cara2: "Cara inclinada 2", punta1: "Extremo (puerta)", punta2: "Extremo fijo" }
  },
  {
    id: "piramide", nombre: "Pirámide", nivel: "Medio",
    desc: "Pirámide de base cuadrada con una cara que se abre como puerta.",
    medidas: [M("b", "Base", 6, 4, 9), M("hp", "Altura", 5.5, 3, 10)],
    pasos: ["Dobla las cuatro caras hacia arriba hasta que se junten en la punta.", "Pega las pestañas grises por dentro de la cara vecina.", "La cara del frente es la puerta: sus solapas entran sin pegar."],
    crear({ b, hp }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(b, b), { cara: "fondo" });
      const w = b / 2, sl = Math.hypot(hp, w);
      const phi = 180 - grados(Math.atan2(hp, w));
      const gamma = grados(Math.acos((w * w) / (hp * hp + w * w)));
      const ids = ["frente", "izquierda", "atras", "derecha"];
      const T = [0, 1, 2, 3].map(e => r.pegar(base, e, F.tri(sl), phi, { cara: ids[e], ...(e === 0 ? { abre: { hasta: 0 } } : {}) }));
      const tp = Math.min(1, b * 0.16);
      T.forEach((ti, e) => r.pegar(ti, 2, F.pest(tp, tp * 0.6), gamma, e === 0 || e === 3 ? { tipo: "solapa", capa: 1 } : { tipo: "pestana", capa: 1 }));
      return [{ id: "caja", nombre: "Pirámide", red: r }];
    },
    nombres: { frente: "Puerta", izquierda: "Cara izquierda", atras: "Cara de atrás", derecha: "Cara derecha" }
  },
  {
    id: "casita", nombre: "Casita", nivel: "Medio",
    desc: "Una casa con techo a dos aguas. El techo se levanta para guardar adentro.",
    medidas: [M("l", "Largo", 6, 4, 12), M("a", "Fondo", 5, 3.5, 9), M("h", "Alto de paredes", 4, 2.5, 8), M("g", "Altura del techo", 2.2, 1, 4)],
    pasos: ["Dobla las paredes hacia arriba y pega las pestañas grises por dentro de las paredes con punta.", "Dobla las pestañitas de las puntas hacia adentro: sobre ellas descansa el techo.", "El techo no se pega: se levanta como una tapa."],
    crear({ l, a, h, g }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h, { formas: { 1: F.pent(h, g), 3: F.pent(h, g) } });
      const tp = Math.min(0.9, a * 0.18);
      for (const e of [1, 3]) for (const s of [2, 3]) r.pegar(W[e], s, F.pest(tp, tp * 0.6), 90, { tipo: "solapa", capa: 1 });
      const beta = grados(Math.atan2(g, a / 2)), rs = Math.hypot(a / 2, g);
      const t1 = r.pegar(W[2], 2, F.rect(rs), 90 - beta, { cara: "techo1", abre: { hasta: 90 - beta - 95 } });
      r.pegar(t1, 2, F.rect(rs + 0.35), 2 * beta, { cara: "techo2" });
      return [{ id: "caja", nombre: "Casita", red: r }];
    },
    nombres: { techo1: "Techo (atrás)", techo2: "Techo (frente)", izquierda: "Pared con punta 1", derecha: "Pared con punta 2" }
  },
  {
    id: "ventana", nombre: "Caja con ventana", nivel: "Medio",
    desc: "Caja alta con una ventana al frente para ver lo que guardas. Puedes ponerle acetato.",
    medidas: [M("l", "Ancho", 6, 4, 10), M("a", "Fondo", 4, 2.5, 7), M("h", "Alto", 7.5, 4, 13)],
    pasos: ["Recorta la ventana del frente. Si quieres, pega por dentro un acetato o papel transparente un poco más grande.", "Dobla los cuatro lados formando un tubo y pega la pestaña gris por dentro del frente.", "Cierra abajo: primero las solapas pequeñas, luego la base con su lengüeta por dentro.", "Arriba se cierra igual, con la tapa."],
    crear({ l, a, h }) {
      const r = new Red();
      const m = Math.min(1.2, l * 0.16);
      const frente = r.raiz(rectRaiz(l, h), { cara: "frente", agujeros: [hueco(m, m * 1.6, l - m, h - m)], ventana: true });
      // Visto de frente, el lado x = l del frente queda a la derecha.
      const der = r.pegar(frente, 1, F.rect(a), 90, { cara: "derecha" });
      const atras = r.pegar(der, 2, F.rect(l), 90, { cara: "atras" });
      const izq = r.pegar(atras, 2, F.rect(a), 90, { cara: "izquierda" });
      r.pegar(izq, 2, F.pest(Math.min(1.1, a * 0.3)), 90, { tipo: "pestana", capa: 1 });
      const lg = Math.min(1.8, a * 0.5);
      const fondo = r.pegar(frente, 0, F.rect(a), 90, { cara: "fondo" });
      r.pegar(fondo, 2, F.leng(lg), 90, { tipo: "solapa", capa: 1 });
      const tapa = r.pegar(atras, 3, F.rect(a), 90, { cara: "tapa", abre: { hasta: -20 } });
      r.pegar(tapa, 2, F.leng(lg), 90, { tipo: "solapa", capa: 1 });
      for (const w of [izq, der]) for (const s of [1, 3]) r.pegar(w, s, F.pest(Math.min(a * 0.42, 1.6), 0.5), 90, { tipo: "solapa", capa: 2 });
      return [{ id: "caja", nombre: "Caja", red: r }];
    }
  },
  {
    id: "vitrina", nombre: "Vitrina inclinada", nivel: "Reto",
    desc: "Exhibidor con la ventana inclinada hacia arriba, para mostrar un objeto o una foto.",
    medidas: [M("l", "Ancho", 6.5, 4, 12), M("a", "Fondo", 5, 3.5, 9), M("h", "Alto", 5.5, 3.5, 10)],
    pasos: ["Recorta la ventana inclinada (puedes pegarle acetato por dentro).", "Dobla frente, ventana, techo y espalda siguiendo los dobleces.", "Dobla los costados y pega todas sus pestañas grises por dentro.", "Pega la pestaña gris de la espalda por dentro del fondo."],
    crear({ l, a, h }) {
      const r = new Red();
      const hf = h * 0.42, d = a * 0.45, ls = Math.hypot(d, h - hf), dl = grados(Math.atan2(d, h - hf));
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const fb = r.pegar(base, 0, F.rect(hf), 90, { cara: "frente" });
      const m = Math.min(1, l * 0.14);
      const vent = r.pegar(fb, 2, F.rect(ls), dl, { cara: "vitrina", agujeros: [hueco(m, m, l - m, ls - m)], ventana: true });
      const techo = r.pegar(vent, 2, F.rect(a - d), 90 - dl, { cara: "techo" });
      const atras = r.pegar(techo, 2, F.rect(h), 90, { cara: "atras" });
      r.pegar(atras, 2, F.pest(Math.min(1.2, a * 0.25)), 90, { tipo: "pestana", capa: 1 });
      const lado1 = r.pegar(base, 1, () => [[0, 0], [a, 0], [a, hf], [a - d, h], [0, h]], 90, { cara: "izquierda" });
      const lado2 = r.pegar(base, 3, () => [[0, 0], [a, 0], [a, h], [d, h], [0, hf]], 90, { cara: "derecha" });
      const tp = Math.min(0.9, a * 0.16);
      for (const s of [1, 2, 3, 4]) {
        r.pegar(lado1, s, F.pest(tp, tp * 0.6), 90, { tipo: "pestana", capa: 1 });
        r.pegar(lado2, s, F.pest(tp, tp * 0.6), 90, { tipo: "pestana", capa: 1 });
      }
      return [{ id: "caja", nombre: "Vitrina", red: r }];
    },
    nombres: { frente: "Frente bajo", vitrina: "Marco de la ventana", techo: "Techo", izquierda: "Costado 1", derecha: "Costado 2" }
  },
  {
    id: "exhibidor", nombre: "Exhibidor con tapa", nivel: "Medio",
    desc: "Caja de frente inclinado con ventanas: la tapa (techo y frente) se levanta entera. Ranuras en los lados para tomarla.",
    medidas: [M("l", "Ancho", 6.5, 4, 10), M("a", "Fondo", 5, 3.5, 8), M("h", "Alto", 6, 3.5, 9)],
    pasos: ["Recorta las dos ventanas de la tapa y las ranuras de los lados. Si quieres, pega acetato por dentro de las ventanas.", "Dobla frente, atrás y lados hacia arriba; pega las pestañas grises de los lados por dentro del frente y de atrás.", "Dobla la tapa siguiendo sus dobleces y ciérrala metiendo la lengüeta por dentro del frente."],
    crear({ l, a, h }) {
      const r = new Red();
      const hf = h * 0.45, d = a * 0.5, ls = Math.hypot(d, h - hf), dl = grados(Math.atan2(d, h - hf));
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      r.pegar(base, 0, F.rect(hf), 90, { cara: "frente" });
      const atras = r.pegar(base, 2, F.rect(h), 90, { cara: "atras" });
      const dedo = (hh) => ({ agujeros: [ranura(a / 2, hh, Math.min(2.4, a * 0.42), Math.min(0.6, hf * 0.22))] });
      const l1 = r.pegar(base, 1, () => [[0, 0], [a, 0], [a, hf], [a - d, h], [0, h]], 90, { cara: "izquierda", ...dedo(hf * 0.55) });
      const l2 = r.pegar(base, 3, () => [[0, 0], [a, 0], [a, h], [d, h], [0, hf]], 90, { cara: "derecha", ...dedo(hf * 0.55) });
      const tp = Math.min(1, a * 0.2);
      for (const [w, ss] of [[l1, [1, 4]], [l2, [1, 4]]]) for (const s of ss) r.pegar(w, s, F.pest(tp, tp * 0.6), 90, { tipo: "pestana", capa: 1 });
      const m = Math.min(0.8, l * 0.12);
      const vent = (L2) => (L2 > 2 * m + 0.8 ? { agujeros: [hueco(m, m, l - m, L2 - m)], ventana: true } : {});
      const techo = r.pegar(atras, 2, F.rect(a - d), 90, { cara: "techo", abre: { hasta: -20 }, ...vent(a - d) });
      const vitrina = r.pegar(techo, 2, F.rect(ls), 90 - dl, { cara: "vitrina", ...vent(ls) });
      r.pegar(vitrina, 2, F.leng(Math.min(1.5, hf * 0.6)), dl, { tipo: "solapa", capa: 1 });
      for (const s of [1, 3]) r.intentar(vitrina, s, F.pest(Math.min(0.9, ls * 0.25), 0.4), 90, { tipo: "solapa", capa: 1 });
      return [{ id: "caja", nombre: "Exhibidor", red: r }];
    },
    nombres: { frente: "Frente bajo", techo: "Tapa: techo", vitrina: "Tapa: frente inclinado", izquierda: "Lado 1", derecha: "Lado 2" }
  },
  {
    id: "maletin", nombre: "Maletín con asa", nivel: "Reto",
    desc: "Caja para llevar: dos placas se juntan arriba y forman el asa.",
    medidas: [M("l", "Largo", 7, 5, 12), M("a", "Ancho", 3.5, 2.5, 6), M("h", "Alto", 4, 2.5, 8)],
    pasos: ["Recorta las dos ranuras del asa.", "Dobla las paredes y pega las pestañas grises por dentro de los costados.", "Dobla los techos hacia el centro y las placas del asa hacia arriba.", "Pega las dos placas del asa entre sí, haciendo coincidir las ranuras."],
    crear({ l, a, h }) {
      const r = new Red();
      const g = a * 0.5, beta = grados(Math.atan2(g, a / 2)), rs = Math.hypot(a / 2, g), hh = Math.min(3.2, l * 0.42);
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h, { formas: { 1: F.pent(h, g), 3: F.pent(h, g) } });
      const tp = Math.min(0.8, a * 0.2);
      for (const e of [1, 3]) for (const s of [2, 3]) r.pegar(W[e], s, F.pest(tp, tp * 0.6), 90, { tipo: "pestana", capa: 1 });
      const asa = { agujeros: [ranura(l / 2, hh * 0.58, Math.min(5, l * 0.5), Math.min(1.2, hh * 0.32))] };
      for (const [e, id, ida] of [[0, "techo1", "asa1"], [2, "techo2", "asa2"]]) {
        const t = r.pegar(W[e], 2, F.rect(rs), 90 - beta, { cara: id });
        r.pegar(t, 2, F.leng(hh, 1.2, 0), -(90 - beta), { cara: ida, capa: -0.6, ...asa });
      }
      return [{ id: "caja", nombre: "Maletín", red: r }];
    },
    nombres: { techo1: "Techo (frente)", techo2: "Techo (atrás)", asa1: "Asa (frente)", asa2: "Asa (atrás)", izquierda: "Costado 1", derecha: "Costado 2" }
  },
  {
    id: "libro", nombre: "Caja libro", nivel: "Fácil",
    desc: "Parece un libro: la portada se abre por el lomo y adentro guardas tus recuerdos.",
    medidas: [M("l", "Largo", 8, 5, 14), M("a", "Ancho", 6, 4, 11), M("h", "Grosor", 2.5, 1.5, 6)],
    pasos: ["Dobla las paredes hacia arriba y pega las pestañas grises por dentro.", "La pared del lomo sostiene la portada: dóblala sobre la caja.", "Cierra metiendo la lengüeta de la portada por dentro de las páginas."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h, { ids: ["frente", "paginas", "atras", "lomo"] });
      const port = r.pegar(W[3], 2, F.rect(l), 90, { cara: "tapa", abre: { hasta: -95 } });
      r.pegar(port, 2, F.leng(Math.min(1.6, h * 0.65), 0.6), 90, { tipo: "solapa", capa: 1 });
      return [{ id: "caja", nombre: "Libro", red: r }];
    },
    nombres: { fondo: "Contraportada", tapa: "Portada", lomo: "Lomo", paginas: "Páginas (lado)", frente: "Páginas (abajo)", atras: "Páginas (arriba)" }
  },
  {
    id: "flor", nombre: "Caja flor", nivel: "Medio",
    desc: "Cuatro pétalos que se cruzan arriba para cerrarla. Se abre como una flor.",
    medidas: [M("s", "Lado", 5, 3.5, 7), M("h", "Alto", 3.5, 2, 7)],
    pasos: ["Dobla las paredes hacia arriba y pega las pestañas grises por dentro.", "Curva un poco cada pétalo y crúzalos uno sobre otro para cerrar."],
    crear({ s, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(s, s), { cara: "fondo" });
      const W = paredes(r, base, s, s, h);
      W.forEach((w, e) => r.pegar(w, 2, F.petalo(s * 0.72), e % 2 ? 128 : 122, { cara: "petalo" + (e + 1), capa: e % 2 ? -0.5 : 0, abre: { hasta: -12 } }));
      return [{ id: "caja", nombre: "Flor", red: r }];
    },
    nombres: { petalo1: "Pétalo 1", petalo2: "Pétalo 2", petalo3: "Pétalo 3", petalo4: "Pétalo 4" }
  },
  {
    id: "sobre", nombre: "Sobre de recuerdos", nivel: "Fácil",
    desc: "Un sobre plano para cartas, fotos o semillas. La solapa de arriba lo cierra.",
    medidas: [M("l", "Ancho", 12, 7, 17), M("a", "Alto", 9, 5, 13)],
    pasos: ["Dobla las dos solapas de los lados hacia adentro.", "Dobla la solapa de abajo encima y pega sus bordes sobre las de los lados.", "Cierra con la solapa de arriba (puedes ponerle un sello o una pegatina)."],
    crear({ l, a }) {
      const r = new Red();
      const cara = r.raiz(rectRaiz(l, a), { cara: "reverso" });
      const lat = (L) => [[0, 0], [L, 0], [L * 0.78, l * 0.27], [L * 0.22, l * 0.27]];
      r.pegar(cara, 1, lat, 179, { tipo: "solapa", capa: -1 });
      r.pegar(cara, 3, lat, 179, { tipo: "solapa", capa: -1 });
      r.pegar(cara, 0, (L) => [[0, 0], [L, 0], [L * 0.86, a * 0.56], [L * 0.14, a * 0.56]], 178.5, { cara: "sol_abajo", capa: -2 });
      r.pegar(cara, 2, (L) => [[0, 0], [L, 0], [L * 0.62, a * 0.5], ...arco(L / 2, a * 0.5, L * 0.12, 0, 180, 8).slice(1, -1), [L * 0.38, a * 0.5]], 178, { cara: "sol_arriba", capa: -3, abre: { hasta: 25 } });
      return [{ id: "sobre", nombre: "Sobre", red: r }];
    },
    nombres: { reverso: "Cara lisa", sol_abajo: "Solapa de abajo", sol_arriba: "Solapa de cierre" }
  },
  {
    id: "corazon", nombre: "Caja corazón", nivel: "Reto",
    desc: "Un corazón con tapa: el contorno se curva y la tapa cierra con dientecitos.",
    medidas: [M("d", "Ancho", 6, 4, 7.5), M("h", "Alto", 3.5, 2, 7)],
    pasos: ["Curva el contorno con los dedos; marca solo los dobleces de la punta y del centro del corazón.", "Pega la pestaña gris por dentro para cerrar el contorno.", "Dobla la base y pega sus dientecitos grises por dentro.", "Cierra la tapa metiendo sus dientecitos por dentro del contorno."],
    crear({ d, h }) {
      return [{ id: "caja", nombre: "Corazón", red: prismaPoli(poligonoCorazon(d), h, { inicio: 13, suave: 42 }), erguida: true }];
    },
    nombres: { contorno: "Contorno" }
  },
  {
    id: "estrella", nombre: "Caja estrella", nivel: "Reto",
    desc: "Una estrella de cinco puntas en tres piezas: contorno, base y tapa que encaja encima.",
    medidas: [M("d", "Tamaño", 6, 4.5, 7), M("h", "Alto", 3, 2, 6)],
    pasos: ["Marca bien todos los dobleces del contorno: unos van hacia adentro y otros hacia afuera.", "Pega la pestaña gris por dentro para cerrar la estrella.", "Base: dobla sus dientecitos grises hacia arriba, métela por debajo y pégalos por dentro del contorno.", "Tapa: dobla sus solapas hacia abajo y ponla encima; no se pega."],
    crear({ d, h }) {
      const R = d / 2, rr = R * 0.47, P = [];
      for (let i = 0; i < 10; i++) { const t = rad(90 + 36 * i), q = i % 2 ? rr : R; P.push([q * Math.cos(t), q * Math.sin(t)]); }
      return prismaSuelto(P, h, { nombre: "Contorno", diente: 0.6 });
    },
    nombres: { contorno: "Contorno" }
  },
  {
    id: "pastel", nombre: "Porción de pastel", nivel: "Medio",
    desc: "Una tajada de torta con la corteza curva. Junta varias y armas un pastel completo.",
    medidas: [M("R", "Largo", 7, 4, 8), M("h", "Alto", 4, 2.5, 7)],
    pasos: ["Curva la corteza con los dedos (sin marcar dobleces) y marca los dobleces de los lados.", "Pega la pestaña gris por dentro de la corteza.", "Dobla la base y pega sus dientecitos grises por dentro.", "La tapa se abre por la corteza: cierra metiendo sus solapas."],
    crear({ R, h }) {
      const th = 42, n = 6, P = [[0, 0]];
      for (let i = 0; i <= n; i++) { const t = rad(-th / 2 + th * i / n); P.push([R * Math.cos(t), R * Math.sin(t)]); }
      const cara = (e) => (e === 0 ? "lado1" : e === n + 1 ? "lado2" : "corteza");
      return [{ id: "caja", nombre: "Pastel", red: prismaPoli(P, h, { inicio: 3, suave: 25, cara }), erguida: true }];
    },
    nombres: { lado1: "Lado 1", lado2: "Lado 2", corteza: "Corteza (atrás)", tapa: "Tapa (arriba)" }
  },
  {
    id: "pentagonal", nombre: "Caja pentagonal", nivel: "Medio",
    desc: "Cinco lados iguales: perfecta para cinco fotos o cinco mensajes alrededor.",
    medidas: [M("s", "Lado", 4, 2.5, 5.5), M("h", "Alto", 5.5, 3, 11)],
    pasos: ["Dobla los cinco lados formando un tubo y pega la pestaña gris por dentro del primer lado.", "Dobla la base y pega sus pestañitas grises por dentro.", "Cierra la tapa metiendo su solapa por dentro."],
    crear({ s, h }) { return [{ id: "caja", nombre: "Caja", red: prisma(5, s, h, false), erguida: true }]; }
  },
  {
    id: "gema", nombre: "Caja gema", nivel: "Reto",
    desc: "Hexágono con techo en punta, como un diamante. Una de las puntas se abre como puerta.",
    medidas: [M("s", "Lado", 3, 2, 4.5), M("h", "Alto", 3, 1.5, 6), M("hp", "Altura de la punta", 2.6, 1.2, 5)],
    pasos: ["Dobla los seis lados formando un tubo y pega la pestaña gris por dentro del primer lado.", "Dobla la base y pega sus pestañitas grises por dentro.", "Junta los triángulos en la punta pegando cada pestaña gris por dentro del triángulo vecino.", "El triángulo de la puerta y su vecino tienen solapas sin pegar: así se abre."],
    crear({ s, h, hp }) { return [{ id: "caja", nombre: "Gema", red: gema(6, s, h, hp), erguida: true }]; },
    nombres: { punta1: "Punta (puerta)" }
  },
  {
    id: "canasta", nombre: "Canasta con asa", nivel: "Medio",
    desc: "Paredes inclinadas hacia afuera y un asa en arco. Para regalar dulces o flores de papel.",
    medidas: [M("l", "Largo", 9, 6, 11), M("a", "Ancho", 7, 4, 10), M("h", "Alto", 4, 2.5, 6)],
    pasos: ["Dobla las paredes hacia arriba (quedan un poco inclinadas) y pega las pestañas grises por dentro de los lados.", "Curva el asa con los dedos, sin marcar dobleces.", "Pega los extremos grises del asa por dentro de los lados de la canasta."],
    crear({ l, a, h }) {
      const t = 14, S = h / Math.cos(rad(t)), e = S * Math.sin(rad(t));
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const trap = (L) => [[0, 0], [L, 0], [L + e, S], [-e, S]];
      const W = ["frente", "izquierda", "atras", "derecha"].map((id, k) => r.pegar(base, k, trap, 90 - t, { cara: id }));
      const alfa = grados(Math.acos(Math.sin(rad(t)) ** 2)), tp = Math.min(1.1, a * 0.25, h * 0.6);
      for (const k of [0, 2]) for (const s of [1, 3]) r.pegar(W[k], s, F.pest(tp, tp * 1.1), alfa, { tipo: "pestana", capa: 1 });
      // Asa: tira en arco de lado a lado; los extremos se pegan por dentro.
      const R = (l + 2 * e) / 2 - 0.06, N = 9, c = 2 * R * Math.sin(Math.PI / (2 * N)), wA = Math.min(1.4, a * 0.22), cola = Math.min(1.8, h * 0.45);
      const r2 = new Red();
      const arriba = r2.raiz(rectRaiz(c, wA), { cara: "asa" });
      for (const lado of [1, 3]) {
        let p = arriba;
        for (let i = 0; i < (N - 1) / 2; i++) p = r2.pegar(p, i === 0 ? lado : 2, F.rect(c), 180 / N, { cara: "asa", oculto: true });
        r2.pegar(p, 2, F.rect(cola), 90 / N + t, { tipo: "pestana" });
      }
      return [
        { id: "canasta", nombre: "Canasta", red: r },
        { id: "asa", nombre: "Asa", red: r2, volteada: true, colocar: () => [(l + 2 * e) / 2 - R, h - cola * Math.cos(rad(t)) + 0.05, (a + 2 * e) / 2 - wA / 2] }
      ];
    },
    nombres: { asa: "Asa", izquierda: "Lado 1", derecha: "Lado 2" }
  },
  {
    id: "palomitas", nombre: "Cubo de palomitas", nivel: "Fácil",
    desc: "Abierto arriba, con el borde ondulado y las paredes abiertas. Para dulces, palomitas o lápices.",
    medidas: [M("s", "Base", 4.6, 3.5, 6.5), M("h", "Alto", 6.2, 4, 8)],
    pasos: ["Recorta con cuidado el borde ondulado.", "Dobla las paredes hacia arriba (quedan inclinadas) y pega las pestañas grises por dentro de los lados."],
    crear({ s, h }) {
      const t = 9, S = h / Math.cos(rad(t)), e = S * Math.sin(rad(t));
      const r = new Red();
      const base = r.raiz(rectRaiz(s, s), { cara: "fondo" });
      const ola = (L) => {
        const ancho = L + 2 * e, n = Math.max(2, Math.round(ancho / 1.6)), rr = ancho / (2 * n), pts = [[0, 0], [L, 0], [L + e, S]];
        for (let j = 0; j < n; j++) pts.push(...arco(L + e - (2 * j + 1) * rr, S, rr, 0, 180, 6).slice(1));
        return pts;
      };
      const W = ["frente", "izquierda", "atras", "derecha"].map((id, k) => r.pegar(base, k, ola, 90 - t, { cara: id }));
      const alfa = grados(Math.acos(Math.sin(rad(t)) ** 2)), tp = Math.min(1.1, s * 0.22);
      const n = r.paneles[W[0]].pts.length;
      for (const k of [0, 2]) for (const sd of [1, n - 1]) r.pegar(W[k], sd, F.pest(tp, tp * 1.1), alfa, { tipo: "pestana", capa: 1 });
      return [{ id: "caja", nombre: "Cubo", red: r }];
    }
  },
  {
    id: "bolsa", nombre: "Bolsita de regalo", nivel: "Fácil",
    desc: "Bolsa alta y abierta con dos ranuras arriba para pasar una cinta o un cordón.",
    medidas: [M("l", "Ancho", 7, 5, 10), M("a", "Fondo", 4, 2.5, 6), M("h", "Alto", 7, 4, 9)],
    pasos: ["Recorta también las dos ranuras de arriba.", "Dobla las paredes hacia arriba y pega las pestañas grises por dentro de los lados.", "Pasa una cinta por las ranuras y amárrala para cerrar."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const hueco2 = { agujeros: [ranura(l * 0.3, h - 1.1, Math.min(1.6, l * 0.2), 0.45), ranura(l * 0.7, h - 1.1, Math.min(1.6, l * 0.2), 0.45)] };
      paredes(r, base, l, a, h, { extra: { 0: hueco2, 2: hueco2 } });
      return [{ id: "caja", nombre: "Bolsita", red: r }];
    }
  },
  {
    id: "dado", nombre: "Cubo de preguntas", nivel: "Fácil",
    desc: "Un dado grande: en cada cara va una pregunta, una palabra o un dibujo. Se lanza y se responde.",
    medidas: [M("s", "Lado", 5, 3.5, 5.4)],
    pasos: ["Dobla las cuatro paredes hacia arriba y pega las pestañas grises por dentro de los lados.", "Dobla las solapas de la cara de arriba y ciérrala metiendo la lengüeta por dentro."],
    crear({ s }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(s, s), { cara: "fondo" });
      const W = paredes(r, base, s, s, s);
      const tapa = r.pegar(W[2], 2, F.rect(s), 90, { cara: "tapa", abre: { hasta: -25 } });
      r.pegar(tapa, 2, F.leng(Math.min(2, s * 0.35)), 90, { tipo: "solapa", capa: 1 });
      for (const sd of [1, 3]) r.pegar(tapa, sd, F.pest(Math.min(1.6, s * 0.3), Math.min(1.2, s * 0.3)), 90, { tipo: "solapa", capa: 2 });
      return [{ id: "caja", nombre: "Cubo", red: r }];
    },
    nombres: { tapa: "Cara 1 (arriba)", frente: "Cara 2", izquierda: "Cara 3", atras: "Cara 4", derecha: "Cara 5", fondo: "Cara 6 (abajo)" }
  },
  {
    id: "buzon", nombre: "Buzón de mensajes", nivel: "Fácil",
    desc: "Caja alta con una ranura en la tapa para echar cartas, votos o mensajes del curso.",
    medidas: [M("l", "Largo", 7, 5, 10), M("a", "Ancho", 5, 3.5, 7), M("h", "Alto", 5.2, 3.5, 8)],
    pasos: ["Recorta la ranura de la tapa.", "Dobla las paredes hacia arriba y pega las pestañas grises por dentro de los lados.", "Cierra la tapa metiendo la lengüeta por dentro: se puede abrir para sacar los mensajes."],
    crear({ l, a, h }) {
      const r = new Red();
      const base = r.raiz(rectRaiz(l, a), { cara: "fondo" });
      const W = paredes(r, base, l, a, h);
      const tapa = r.pegar(W[2], 2, F.rect(a), 90, { cara: "tapa", abre: { hasta: -25 }, agujeros: [ranura(l / 2, a / 2, Math.min(5, l * 0.6), Math.min(0.6, a * 0.12))] });
      r.pegar(tapa, 2, F.leng(Math.min(2.2, h * 0.4)), 90, { tipo: "solapa", capa: 1 });
      for (const sd of [1, 3]) r.pegar(tapa, sd, F.pest(Math.min(1.8, h * 0.3), Math.min(1.2, a * 0.3)), 90, { tipo: "solapa", capa: 2 });
      return [{ id: "caja", nombre: "Buzón", red: r }];
    }
  }
];

/** Prisma de N lados (lado s, alto h). Con `curvo`, el contorno es una sola cara curva. */
function prisma(N, s, h, curvo) {
  const r = new Red();
  const caraDe = (i) => (curvo ? "contorno" : "lado" + (i + 1));
  const lados = [r.raiz(rectRaiz(s, h), { cara: caraDe(0) })];
  for (let i = 1; i < N; i++) lados.push(r.pegar(lados[i - 1], i === 1 ? 1 : 2, F.rect(s), 360 / N, { cara: caraDe(i), oculto: curvo }));
  r.pegar(lados[N - 1], 2, F.pest(Math.min(1, s * (curvo ? 0.9 : 0.35)), Math.min(0.3, s * 0.3)), 360 / N, { tipo: "pestana", capa: 1, ...(curvo ? { paso: 1 } : {}) });
  const fondo = r.pegar(lados[0], 0, F.regular(N), 90, { cara: "fondo" });
  const tapa = r.pegar(lados[0], 2, F.regular(N), 90, { cara: "tapa", abre: { hasta: -25 } });
  // Pestañas en la base y solapas en la tapa; los dos lados vecinos a la
  // bisagra quedan sin pestaña (chocarían con los lados en la plantilla).
  const diente = Math.min(0.8, s * 0.45, h * 0.25);
  for (let e = 2; e < N - 1; e++) r.pegar(fondo, e, F.pest(diente, Math.min(diente * 0.7, s * 0.3)), 90, { tipo: "pestana", capa: 1 });
  for (let e = 2; e < N - 1; e++) r.pegar(tapa, e, F.pest(Math.min(1.3, h * 0.3, s * 0.6), Math.min(0.5, s * 0.3)), 90, { tipo: "solapa", capa: 1 });
  return r;
}

/**
 * Prisma recto sobre un polígono cualquiera P (antihorario, cm), alto h:
 * una tira de paredes, base y tapa con la forma de P.
 *   inicio  lado de P que hace de pared 0 (ahí cuelgan base y tapa)
 *   suave   dobleces de menos grados que esto no se marcan (contornos curvos)
 *   cara    (lado) => id de la cara de esa pared (por omisión «contorno»)
 * Las paredes recorren P al revés (así quedan bien vistas desde afuera);
 * la tapa es P reflejado.
 */
function prismaPoli(P, h, o = {}) {
  // Se prueba en qué pared cuelgan la base y la tapa hasta que nada se solape en la plantilla.
  const N = P.length, inicios = [o.inicio || 0, ...Array.from({ length: N }, (_, i) => i).filter(i => i !== (o.inicio || 0))];
  const tapas = [0, N - 1, ...Array.from({ length: N - 2 }, (_, i) => i + 1)];
  for (const e0 of inicios) for (const kt of tapas) {
    const r = prismaPoliEn(P, h, o, e0, kt, false);
    if (sinChoques(r)) return prismaPoliEn(P, h, o, e0, kt, true);
  }
  return prismaPoliEn(P, h, o, o.inicio || 0, 0, true);
}
function sinChoques(r) {
  const P = r.paneles;
  for (let i = 0; i < P.length; i++) {
    const A = encoger(P[i].pts, 0.05);
    for (let j = i + 1; j < P.length; j++) if (P[j].padre !== i && P[i].padre !== j && chocan(A, P[j].pts)) return false;
  }
  return true;
}
function prismaPoliEn(P, h, o, e0, kt, conDientes) {
  const N = P.length, suave = o.suave || 0;
  const md = (k) => ((k % N) + N) % N;
  const largo = (k) => { const a = P[md(k)], b = P[md(k + 1)]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const giro = (v) => {
    const a = P[md(v - 1)], b = P[md(v)], c = P[md(v + 1)];
    const d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
    return grados(Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]));
  };
  const caraDe = o.cara || (() => "contorno");
  const r = new Red();
  const lados = [r.raiz(rectRaiz(largo(e0), h), { cara: caraDe(e0) })];
  for (let i = 1; i < N; i++) {
    const g = giro(e0 - i + 1);
    lados.push(r.pegar(lados[i - 1], i === 1 ? 1 : 2, F.rect(largo(e0 - i)), g, { cara: caraDe(md(e0 - i)), oculto: Math.abs(g) < suave }));
  }
  r.pegar(lados[N - 1], 2, F.pest(Math.min(1, largo(e0) * 0.8), 0.3), giro(e0 + 1), { tipo: "pestana", capa: 1 });
  const fondo = r.pegar(lados[0], 0, formaDesde(P, e0), 90, { cara: "fondo" });
  const Q = P.map(([x, y]) => [-x, y]).reverse();
  const tapa = r.pegar(lados[kt], kt === 0 ? 2 : 3, formaDesde(Q, md(N - 2 - e0 + kt)), 90, { cara: "tapa", abre: { hasta: -25 } });
  if (!conDientes) return r;
  const diente = o.diente || Math.min(0.8, h * 0.25);
  const ladoPanel = (i, e) => { const q = r.paneles[i].pts, a = q[e], b = q[(e + 1) % q.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  for (let e = 1; e < N; e++) {
    const L = ladoPanel(fondo, e);
    if (L >= 0.4) r.intentar(fondo, e, F.pest(Math.min(diente, L * 0.5), Math.min(diente * 0.7, L * 0.3)), 90, { tipo: "pestana", capa: 1 });
  }
  for (let e = 1; e < N; e++) {
    const L = ladoPanel(tapa, e);
    if (L >= 0.4) r.intentar(tapa, e, F.pest(Math.min(diente * 1.3, L * 0.5), Math.min(diente * 0.7, L * 0.3)), 90, { tipo: "solapa", capa: 1 });
  }
  return r;
}

/**
 * Prisma en tres piezas: tira de paredes, base y tapa sueltas (para formas
 * como la estrella, donde la base no cabe colgada de una pared). La base y la
 * tapa se calculan con el contorno ya armado, así encajan exacto en 3D.
 */
function prismaSuelto(P, h, o = {}) {
  const N = P.length, md = (k) => ((k % N) + N) % N;
  const largo = (k) => { const a = P[md(k)], b = P[md(k + 1)]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const giro = (v) => {
    const a = P[md(v - 1)], b = P[md(v)], c = P[md(v + 1)];
    const d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
    return grados(Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]));
  };
  const r = new Red();
  const lados = [r.raiz(rectRaiz(largo(0), h), { cara: "contorno" })];
  for (let i = 1; i < N; i++) lados.push(r.pegar(lados[i - 1], i === 1 ? 1 : 2, F.rect(largo(-i)), giro(-i + 1), { cara: "contorno" }));
  r.pegar(lados[N - 1], 2, F.pest(Math.min(1, largo(0) * 0.8), 0.3), giro(1), { tipo: "pestana", capa: 1 });
  // Contorno armado (de pie): el anillo de abajo, relativo a la esquina mínima de la pieza.
  ejes(r.paneles);
  const Ms = doblar({ paneles: r.paneles, maxPaso: Math.max(1, ...r.paneles.map(p => p.paso)) }, 1, 0), B = mul(ERGUIR, MAPA);
  const mn = [Infinity, Infinity, Infinity];
  const en3d = r.paneles.map((p, i) => p.pts.map(q => { const v = aplicar(mul(B, Ms[i]), [q[0], q[1], 0]); for (let k = 0; k < 3; k++) mn[k] = Math.min(mn[k], v[k]); return v; }));
  const abajo = (i) => { const vs = en3d[lados[i]].slice().sort((a, b) => a[1] - b[1]); return vs.slice(0, 2); };
  const cerca = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 1e-3;
  const [p0, p1] = abajo(0), b1 = abajo(1);
  const anillo = b1.some(q => cerca(q, p1)) ? [p0, p1] : [p1, p0];
  for (let i = 1; i < N - 1; i++) { const bs = abajo(i); anillo.push(cerca(bs[0], anillo[anillo.length - 1]) ? bs[1] : bs[0]); }
  let poly = anillo.map(v => [v[0] - mn[0], v[2] - mn[2]]);
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (area < 0) poly = poly.reverse();
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
  const diente = o.diente || Math.min(0.8, h * 0.25);
  const lado = (rr, i, e) => { const q = rr.paneles[i].pts, a = q[e], b = q[(e + 1) % q.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const rb = new Red();
  const fondo = rb.raiz(poly, { cara: "fondo" });
  for (let e = 0; e < poly.length; e++) { const L = lado(rb, fondo, e); if (L >= 0.4) rb.intentar(fondo, e, F.pest(Math.min(diente, L * 0.5), Math.min(diente * 0.7, L * 0.3)), 90, { tipo: "pestana", capa: 1 }); }
  // Tapa: con la media vuelta queda reflejada, así que se dibuja reflejada.
  const polyT = poly.map(([x, z]) => [-x, z]).reverse();
  const rt = new Red();
  const tapa = rt.raiz(polyT, { cara: "tapa" });
  const ala = Math.min(1.1, h * 0.3);
  for (let e = 0; e < polyT.length; e++) { const L = lado(rt, tapa, e); if (L >= 0.4) rt.intentar(tapa, e, F.pest(Math.min(ala, L * 0.5), Math.min(ala * 0.7, L * 0.3)), 90, { tipo: "solapa", capa: 1 }); }
  return [
    { id: "contorno", nombre: o.nombre || "Contorno", red: r, erguida: true },
    { id: "base", nombre: "Base", red: rb, colocar: () => [x0, 0.02, z0] },
    { id: "tapa", nombre: "Tapa", red: rt, volteada: true, colocar: (abrir) => [x0, h + 0.03 - ala + abrir * (h * 0.9 + 1.5), z0] }
  ];
}

/** Eje de giro de cada panel (el sentido en que se dobla sobre su bisagra). */
function ejes(paneles) {
  for (const p of paneles) {
    if (p.padre < 0) continue;
    const [a, b] = p.bisagra;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const ce = centroide(p.pts), r = [ce[0] - a[0], ce[1] - a[1]];
    const z = d[0] * r[1] - d[1] * r[0];
    p.eje = z < 0 ? [d[0], d[1], 0] : [-d[0], -d[1], 0];
  }
}

/** Contorno de corazón (antihorario) de ancho d, con un vértice en la punta y otro en el centro. */
function poligonoCorazon(d, n = 20) {
  const P = [];
  for (let i = 0; i < n; i++) {
    const t = -2 * Math.PI * i / n;
    P.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
  }
  const xs = P.map(p => p[0]), k = d / (Math.max(...xs) - Math.min(...xs));
  return P.map(([x, y]) => [x * k, y * k]);
}

/** Prisma de N lados con techo en punta (pirámide). El triángulo 1 es una puerta. */
function gema(N, s, h, hp) {
  const r = new Red();
  const lados = [r.raiz(rectRaiz(s, h), { cara: "lado1" })];
  for (let i = 1; i < N; i++) lados.push(r.pegar(lados[i - 1], i === 1 ? 1 : 2, F.rect(s), 360 / N, { cara: "lado" + (i + 1) }));
  r.pegar(lados[N - 1], 2, F.pest(Math.min(1, s * 0.35), Math.min(0.3, s * 0.3)), 360 / N, { tipo: "pestana", capa: 1 });
  const fondo = r.pegar(lados[0], 0, F.regular(N), 90, { cara: "fondo" });
  // Triángulos del techo: en la pared 0 el borde de arriba es el 2; en las demás, el 3.
  const ap = s / (2 * Math.tan(Math.PI / N)), sl = Math.hypot(hp, ap), elev = grados(Math.atan2(hp, ap));
  const T = lados.map((w, i) => r.pegar(w, i === 0 ? 2 : 3, F.tri(sl), 90 - elev, { cara: "punta" + (i + 1), ...(i === 0 ? { abre: { hasta: -8 } } : {}) }));
  const nn = (k) => { const t = 2 * Math.PI * k / N; return [hp * Math.cos(t), hp * Math.sin(t), ap]; };
  const a = nn(0), b = nn(1), alfa = grados(Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (hp * hp + ap * ap)));
  const tp = Math.min(0.8, s * 0.22);
  T.forEach((t, i) => r.intentar(t, 2, F.pest(tp, tp * 1.5), alfa, { tipo: i <= 1 ? "solapa" : "pestana", capa: 1 }));
  const diente = Math.min(0.8, s * 0.45, h * 0.3);
  for (let e = 2; e < N - 1; e++) r.pegar(fondo, e, F.pest(diente, Math.min(diente * 0.7, s * 0.3)), 90, { tipo: "pestana", capa: 1 });
  return r;
}

export const modeloPorId = (id) => MODELOS.find(m => m.id === id) || MODELOS[0];
export const medidasIniciales = (m) => Object.fromEntries(m.medidas.map(x => [x.id, x.def]));

/* ---------- armado ---------- */

/** Matriz de cada panel (red plana → red doblada) para un avance t (0–1) y apertura (0–1). */
export function doblar(pieza, t = 1, abrir = 0) {
  const Ms = [];
  const P = pieza.maxPaso || 1;
  for (const p of pieza.paneles) {
    if (p.padre < 0) { Ms.push(identidad()); continue; }
    const f = clamp(t * P - (p.paso - 1), 0, 1);
    let ang = p.ang * f;
    if (p.abre) ang += (p.abre.hasta - p.ang) * rampa(abrir, p.abre.desde ?? 0, p.abre.a ?? 1) * f;
    const A = p.bisagra[0];
    const R = mul(traslacion(A[0], A[1], 0), mul(rotacionEje(p.eje, rad(ang)), traslacion(-A[0], -A[1], 0)));
    Ms.push(mul(Ms[p.padre], R));
  }
  return Ms;
}
/** Matriz de una pieza en la escena (mapa, volteo y posición). */
export function colocacion(pieza, abrir = 0) {
  const pos = pieza.colocar ? pieza.colocar(abrir) : [0, 0, 0];
  const b = pieza.caja3d;
  return mul(traslacion(pos[0] - b.min[0], pos[1] - b.min[1], pos[2] - b.min[2]), baseDe(pieza));
}
/** Desplazamiento de una capa (para que dos papeles juntos no se mezclen). */
export const DESPLAZA = 0.03;

/* ---------- geometría completa de un modelo ---------- */

function centroide(pts) { let x = 0, y = 0; pts.forEach(p => { x += p[0]; y += p[1]; }); return [x / pts.length, y / pts.length]; }

/**
 * Modelo + medidas → { modelo, piezas, caras, abre }.
 * Cada pieza: { id, nombre, paneles, caja (en la red), caja3d, colocar, volteada }.
 * Cada cara: { id, nombre, pieza, paneles, O, R, Up, w, h, polys } con su marco
 * «derecho»: x hacia la derecha, y hacia abajo, en cm, como se ve armada.
 */
export function construir(modeloId, medidas) {
  const modelo = modeloPorId(modeloId);
  const m = { ...medidasIniciales(modelo), ...(medidas || {}) };
  const crudas = modelo.crear(m);
  const piezas = crudas.map((c, pi) => {
    const paneles = c.red.paneles;
    for (const p of paneles) {
      p.tipo = p.tipo || (p.cara ? "cara" : "solapa");
      if (p.padre >= 0) {
        const [a, b] = p.bisagra;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const ce = centroide(p.pts), r = [ce[0] - a[0], ce[1] - a[1]];
        const z = d[0] * r[1] - d[1] * r[0];
        p.eje = z < 0 ? [d[0], d[1], 0] : [-d[0], -d[1], 0];
      }
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of paneles) for (const q of p.pts) { minX = Math.min(minX, q[0]); minY = Math.min(minY, q[1]); maxX = Math.max(maxX, q[0]); maxY = Math.max(maxY, q[1]); }
    const pieza = { id: c.id, nombre: c.nombre, i: pi, paneles, colocar: c.colocar || null, volteada: !!c.volteada, erguida: !!c.erguida, maxPaso: Math.max(1, ...paneles.map(p => p.paso)),
      caja: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY } };
    // Caja 3D armada y cerrada (para colocar la pieza).
    const Ms = doblar(pieza, 1, 0), base = baseDe(pieza);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    paneles.forEach((p, i) => p.pts.forEach(q => {
      const v = aplicar(mul(base, Ms[i]), [q[0], q[1], 0]);
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
    }));
    pieza.caja3d = { min: mn, max: mx };
    return pieza;
  });

  // Las solapas (lengüetas, solapas de tapa…) también se decoran: cada una es
  // una cara propia, después de las caras de verdad.
  piezas.forEach((pieza, pi) => {
    const cuenta = new Map();
    const madre = (p) => { let q = p; while (q.padre >= 0 && !(q.cara && q.tipo === "cara")) q = pieza.paneles[q.padre]; return q.cara && q.tipo === "cara" ? q.cara : null; };
    for (const p of pieza.paneles) {
      if (p.tipo !== "solapa" || p.cara) continue;
      p.cara = "s" + pi + "-" + p.padre + "-" + p.borde;
      const m = madre(p);
      p.madre = m;
      cuenta.set(m, (cuenta.get(m) || 0) + 1);
      p.nSolapa = cuenta.get(m);
    }
    for (const p of pieza.paneles) if (p.tipo === "solapa" && p.nSolapa) p.nombreSolapa = "Solapa" + (cuenta.get(p.madre) > 1 ? " " + p.nSolapa : "") + (p.madre ? " de «" + ((modelo.nombres && modelo.nombres[p.madre]) || NOMBRES[p.madre] || nombreGenerico(p.madre)) + "»" : "");
  });

  // Caras: paneles agrupados por id, con su marco derecho.
  const caras = [];
  piezas.forEach((pieza, pi) => {
    const grupos = new Map();
    const ordenados = [...pieza.paneles.filter(p => p.tipo === "cara"), ...pieza.paneles.filter(p => p.tipo === "solapa")];
    ordenados.forEach(p => { if (p.cara) { if (!grupos.has(p.cara)) grupos.set(p.cara, []); grupos.get(p.cara).push(p.i); } });
    const G = mul(colocacion(pieza, 0), IDENT_), Ms = doblar(pieza, 1, 0);
    for (const [id, idxs] of grupos) {
      const ref = pieza.paneles[idxs[Math.floor(idxs.length / 2)]];
      const MR = mul(G, Ms[ref.i]);
      const n3 = aplicar(MR, [0, 0, 1], 0);
      const vertical = Math.abs(n3[1]) < 0.7;
      const cands = [ref.V, [-ref.V[0], -ref.V[1]], ref.U, [-ref.U[0], -ref.U[1]]];
      let Up = cands[0], mejor = -Infinity;
      for (const c of cands) {
        const v = aplicar(MR, [c[0], c[1], 0], 0);
        const s = vertical ? v[1] : v[2];
        if (s > mejor + 1e-6) { mejor = s; Up = c; }
      }
      const R = [Up[1], -Up[0]];
      let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
      idxs.forEach(i => pieza.paneles[i].pts.forEach(q => {
        const a = q[0] * R[0] + q[1] * R[1], b = q[0] * Up[0] + q[1] * Up[1];
        r0 = Math.min(r0, a); r1 = Math.max(r1, a); u0 = Math.min(u0, b); u1 = Math.max(u1, b);
      }));
      const O = [r0 * R[0] + u1 * Up[0], r0 * R[1] + u1 * Up[1]];
      const aCara = (q) => { const dx = q[0] - O[0], dy = q[1] - O[1]; return [dx * R[0] + dy * R[1], -(dx * Up[0] + dy * Up[1])]; };
      const polys = idxs.map(i => ({ pts: pieza.paneles[i].pts.map(aCara), agujeros: pieza.paneles[i].agujeros.map(h => h.map(aCara)) }));
      const solapa = ref.tipo === "solapa";
      caras.push({ id, nombre: solapa ? ref.nombreSolapa : (modelo.nombres && modelo.nombres[id]) || NOMBRES[id] || nombreGenerico(id), pieza: pi, paneles: idxs, O, R, Up, w: r1 - r0, h: u1 - u0, polys, solapa });
    }
  });
  const abre = piezas.some(p => p.colocar || p.paneles.some(q => q.abre));
  return { modelo, medidas: m, piezas, caras, abre };
}
const IDENT_ = identidad();
function nombreGenerico(id) {
  const mm = /^lado(\d+)$/.exec(id);
  if (mm) return "Lado " + mm[1];
  return id.charAt(0).toUpperCase() + id.slice(1);
}

/* ---------- líneas de la plantilla ---------- */

/**
 * Segmentos de una pieza en la red: cortes (contorno y agujeros) y dobleces
 * (con su signo). Cada segmento lleva el panel al que pertenece (para 3D).
 */
export function segmentos(pieza) {
  const cortes = [], dobleces = [];
  const hijos = new Map();
  pieza.paneles.forEach(p => { if (p.padre >= 0) { const k = p.padre + ":" + p.borde; if (!hijos.has(k)) hijos.set(k, []); hijos.get(k).push(p.tramo || [0, 1]); } });
  pieza.paneles.forEach(p => {
    const n = p.pts.length;
    for (let e = 0; e < n; e++) {
      if (p.padre >= 0 && e === 0) continue; // bisagra con el padre
      const a = p.pts[e], b = p.pts[(e + 1) % n];
      const usados = (hijos.get(p.i + ":" + e) || []).slice().sort((x, y) => x[0] - y[0]);
      let t = 0;
      for (const [f0, f1] of usados) { if (f0 > t + 1e-6) cortes.push([lerp2(a, b, t), lerp2(a, b, f0), p.i]); t = Math.max(t, f1); }
      if (t < 1 - 1e-6) cortes.push([lerp2(a, b, t), b, p.i]);
    }
    p.agujeros.forEach(h => h.forEach((q, j) => cortes.push([q, h[(j + 1) % h.length], p.i])));
    if (p.padre >= 0 && !p.oculto) dobleces.push([p.pts[0], p.pts[1], p.i, p.ang >= 0 ? 1 : -1]);
  });
  return { cortes, dobleces };
}

/** Medidas de la caja armada y cerrada (cm): ancho (x), fondo (z) y alto (y). */
export function medidaArmada(geo) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of geo.piezas) {
    const pos = p.colocar ? p.colocar(0) : [0, 0, 0], b = p.caja3d;
    for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[k]); mx[k] = Math.max(mx[k], pos[k] + b.max[k] - b.min[k]); }
  }
  return { ancho: mx[0] - mn[0], alto: mx[1] - mn[1], fondo: mx[2] - mn[2] };
}

/** ¿Cabe cada pieza en el área útil (w × h cm), derecha o girada? */
export function cabe(geo, w, h) {
  return geo.piezas.every(p => (p.caja.w <= w && p.caja.h <= h) || (p.caja.h <= w && p.caja.w <= h));
}
