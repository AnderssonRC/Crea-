// comic.js — viñetas del cómic, plantillas de página y colección de recortables
// (globos, onomatopeyas, símbolos y palabras de enlace).
//
// Una página es un árbol de cortes: un nodo { d, t, s, a, b } parte su espacio
// en dos (d = "c" columnas, "f" filas; t = dónde corta, 0 a 1; s = inclinación)
// y una hoja { id, borde, fondo, narr, guia } es una viñeta. El espacio entre
// viñetas sale siempre igual, aunque el corte sea inclinado.

let cuenta = 0;
export const idNuevo = (p = "x") => p + Date.now().toString(36).slice(-5) + (cuenta++).toString(36) + Math.random().toString(36).slice(2, 5);
export const vineta = (extra = {}) => ({ id: idNuevo("v"), borde: "normal", fondo: "blanco", narr: "", guia: "", ...extra });

export const BORDES = { normal: "Normal", grueso: "Grueso", punteado: "Recuerdo o sueño", sin: "Sin borde" };
export const FONDOS = { blanco: "Blanco", puntos: "Puntos", rayos: "Impacto", velocidad: "Velocidad", noche: "Noche" };

/** Reparte `items` en una dirección, según sus pesos. */
function partir(d, items, pesos = items.map(() => 1), s = 0) {
  if (items.length === 1) return items[0];
  const total = pesos.reduce((a, b) => a + b, 0);
  return { d, t: pesos[0] / total, s, a: items[0], b: partir(d, items.slice(1), pesos.slice(1), s) };
}
const V = () => vineta();
const C = (n, pesos, s) => partir("c", Array.from({ length: n }, V), pesos, s);
const F = (items, pesos, s) => partir("f", items, pesos, s);

export const PLANTILLAS = [
  { id: "seis", nombre: "Clásica de 6", crear: () => F([C(2), C(2), C(2)]) },
  { id: "cuatro", nombre: "4 iguales", crear: () => F([C(2), C(2)]) },
  { id: "tres", nombre: "3 tiras", crear: () => F([V(), V(), V()]) },
  { id: "entrada", nombre: "Gran entrada", crear: () => F([V(), C(3), C(2)], [1.5, 1, 1]) },
  { id: "final", nombre: "Gran final", crear: () => F([C(3), C(2), V()], [1, 1, 1.5]) },
  { id: "accion", nombre: "Acción", crear: () => F([C(2, [1.3, 1], 0.07), V(), C(2, [1, 1.3], -0.07)], [1, 1.05, 1], 0.1) },
  { id: "ritmo", nombre: "Ritmo alterno", crear: () => F([C(2, [2, 1]), C(2, [1, 2]), C(2, [2, 1])]) },
  { id: "columna", nombre: "Columna alta", crear: () => partir("c", [V(), F([V(), V(), V()])], [1, 1.3]) },
  { id: "nueve", nombre: "9 viñetas", crear: () => F([C(3), C(3), C(3)]) },
  { id: "manga", nombre: "Manga", crear: () => F([C(2, [1, 1.6], 0.05), partir("c", [F([V(), V()]), V()], [1, 1.2], -0.05), V()], [1, 1.35, 0.8], 0.04) },
  { id: "ocho", nombre: "8 rápidas", crear: () => F([C(2), C(2), C(2), C(2)]) },
  { id: "portada", nombre: "Página completa", crear: V }
];

/* ---------- geometría ---------- */

const cajaDe = (P) => { const xs = P.map(q => q[0]), ys = P.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
/** Parte del polígono convexo con n·p <= d. */
function recorta(P, nx, ny, d) {
  const out = [];
  P.forEach((A, i) => {
    const B = P[(i + 1) % P.length], da = nx * A[0] + ny * A[1] - d, dbb = nx * B[0] + ny * B[1] - d;
    if (da <= 1e-9) out.push(A);
    if ((da < -1e-9 && dbb > 1e-9) || (da > 1e-9 && dbb < -1e-9)) { const t = da / (da - dbb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
  });
  return out;
}

/** { vinetas: [{ hoja, ruta, poly, caja }], cortes: [{ ruta, d, nodo, caja, p, q }] } en mm. */
export function geometria(arbol, area, sep = 4) {
  const vinetas = [], cortes = [];
  const bajar = (n, P, ruta) => {
    if (P.length < 3) P = [[area.x, area.y], [area.x + 1, area.y], [area.x, area.y + 1]];
    const c = cajaDe(P);
    if (!n.d) { vinetas.push({ hoja: n, ruta, poly: P, caja: c }); return; }
    const col = n.d === "c";
    const p = col ? [c.x + (n.t + n.s) * c.w, c.y] : [c.x, c.y + (n.t + n.s) * c.h];
    const q = col ? [c.x + (n.t - n.s) * c.w, c.y + c.h] : [c.x + c.w, c.y + (n.t - n.s) * c.h];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L;   // normal hacia la segunda parte
    if (col ? nx < 0 : ny < 0) { nx = -nx; ny = -ny; }
    const d = nx * p[0] + ny * p[1];
    cortes.push({ ruta, d: n.d, nodo: n, caja: c, p, q });
    bajar(n.a, recorta(P, nx, ny, d - sep / 2), ruta + "a");
    bajar(n.b, recorta(P, -nx, -ny, -(d + sep / 2)), ruta + "b");
  };
  bajar(arbol, [[area.x, area.y], [area.x + area.w, area.y], [area.x + area.w, area.y + area.h], [area.x, area.y + area.h]], "");
  return { vinetas, cortes };
}

export const contar = (n) => (n.d ? contar(n.a) + contar(n.b) : 1);
export const nodoEn = (n, ruta) => [...ruta].reduce((x, k) => x && x[k], n);
export function ponerNodo(n, ruta, fn) { return ruta ? { ...n, [ruta[0]]: ponerNodo(n[ruta[0]], ruta.slice(1), fn) } : fn(n); }
export const quitarVineta = (arbol, ruta) => (ruta ? ponerNodo(arbol, ruta.slice(0, -1), (p) => (ruta.endsWith("a") ? p.b : p.a)) : arbol);
export const dividir = (arbol, ruta, d, n) => ponerNodo(arbol, ruta, (h) => partir(d, [h, ...Array.from({ length: n - 1 }, V)]));
export const clonar = (n) => (n.d ? { ...n, a: clonar(n.a), b: clonar(n.b) } : { ...n, id: idNuevo("v") });

/* ---------- recortables ---------- */

const R = (clase, forma, w, h, extra = {}) => ({ clase, forma, w, h, color: "#ffffff", texto: "", lado: 1, cant: 1, ...extra });
const G = (forma, w, h, extra) => R("globo", forma, w, h, extra);
const O = (texto, forma, color, tinta, w = 52, h = 34) => R("ono", forma, w, h, { texto, color, tinta });
const S = (forma, w, h, color) => R("simbolo", forma, w, h, { color });
const E = (texto, w = 30) => R("palabra", "redondo", w, 10, { texto, color: "#fff3d6" });

export const GALERIA = [
  { id: "globos", nombre: "Globos para escribir", items: [G("globo", 56, 38), G("globo", 56, 38, { lado: -1 }), G("globoRecto", 58, 34), G("pensamiento", 56, 42), G("grito", 62, 46), G("susurro", 50, 34), G("radio", 58, 40), G("caja", 60, 16, { color: "#fff0b8" })] },
  { id: "frases", nombre: "Globos con frase", items: [
    G("grito", 64, 46, { texto: "¡Esto no se queda así!" }), G("grito", 64, 46, { texto: "¡Viva la libertad!", lado: -1 }), G("grito", 64, 46, { texto: "¡Al ataque!" }), G("globo", 56, 36, { texto: "¿Y ahora qué hacemos?" }),
    G("globo", 56, 36, { texto: "¡No nos rendiremos!", lado: -1 }), G("globoRecto", 56, 32, { texto: "Tengo un plan…" }), G("pensamiento", 56, 42, { texto: "Algo no está bien…" }), G("susurro", 50, 34, { texto: "Nadie puede saberlo" }),
    G("caja", 60, 16, { texto: "Mientras tanto…", color: "#fff0b8" }), G("caja", 60, 16, { texto: "Años después…", color: "#fff0b8" })] },
  { id: "golpes", nombre: "Golpes y acción", items: [O("¡PUM!", "estallido", "#ffd23f", "#e02b20"), O("¡PAM!", "estallido", "#ff8a3d", "#fff3c4"), O("¡BOOM!", "estallido", "#e02b20", "#ffe14d", 62, 42), O("¡CRASH!", "nubeGolpe", "#6ec6f0", "#ffffff", 60, 34), O("¡ZAS!", "estallido", "#7ed957", "#ffffff"), O("¡BANG!", "estallido", "#ffd23f", "#2b59c3"), O("¡TRAS!", "tira", "#c94fd6", "#ffe14d", 54, 26), O("¡KAPOW!", "estallido", "#2b59c3", "#ffd23f", 64, 40), O("¡CRACK!", "suelta", "#ffffff", "#e02b20", 54, 24)] },
  { id: "sonidos", nombre: "Otros sonidos", items: [O("TOC TOC", "tira", "#e9c79a", "#7a3f16", 54, 26), O("¡RIIING!", "estallido", "#bfe9ff", "#e02b20", 56, 32), O("TIC TAC", "suelta", "#ffffff", "#2b59c3", 50, 22), O("¡SPLASH!", "nubeGolpe", "#6ec6f0", "#1d4f9c", 62, 34), O("ZZZ", "suelta", "#ffffff", "#6b5bd2", 36, 22), O("JA, JA, JA", "suelta", "#ffffff", "#e0761c", 56, 22), O("GRRR", "tira", "#9ad27a", "#1f5b2a", 46, 26), O("¡AY!", "estallido", "#ffc2d1", "#c81e4a", 40, 30), O("¡FUUUSH!", "suelta", "#ffffff", "#1d8fb8", 62, 24), O("¡CLIC!", "suelta", "#ffffff", "#333333", 38, 20), O("", "estallido", "#ffd23f", "#e02b20"), O("", "nubeGolpe", "#6ec6f0", "#1d4f9c", 58, 36)] },
  { id: "simbolos", nombre: "Símbolos", items: [S("estrella5", 20, 20, "#ffd23f"), S("relampago", 18, 26, "#ffd23f"), S("corazon", 20, 18, "#ef4b5f"), S("gota", 10, 15, "#6ec6f0"), S("bombilla", 18, 26, "#ffe98a"), S("flecha", 32, 16, "#ff8a3d"), O("!", "suelta", "#ffffff", "#e02b20", 14, 24), O("?", "suelta", "#ffffff", "#2b59c3", 18, 24)] },
  { id: "enlaces", nombre: "Palabras de enlace", items: [E("causó"), E("influyó en"), E("se divide en", 34), E("está formado por", 40), E("ocurrió en"), E("fue liderado por", 40), E("permitió"), E("se opone a"), E("depende de"), E("por ejemplo"), E("", 34)] }
];

/** ¿Son el mismo recortable? (para sumar otro en vez de repetirlo en la lista) */
export const igual = (a, b) => ["clase", "forma", "texto", "color", "tinta", "lado"].every(k => a[k] === b[k]) && Math.abs(a.w - b.w) < 0.5;
export const SONIDO = { ...O("", "estallido", "#ffd23f", "#e02b20") }, GLOBO = { ...G("globo", 56, 38) };
export const suelto = (x, cant = 1) => ({ ...x, id: idNuevo("s"), cant });
const deGrupo = (id, cuales, cant = 1) => { const g = GALERIA.find(x => x.id === id).items; return cuales.map(i => suelto(g[i], cant)); };

/** Juegos listos de un clic. */
export const JUEGOS = [
  { id: "basico", nombre: "Básico", crear: () => [...deGrupo("globos", [0, 1], 3), ...deGrupo("globos", [3, 4, 7], 2), ...deGrupo("golpes", [0, 1, 2, 4])] },
  { id: "batalla", nombre: "Batalla", crear: () => [...deGrupo("globos", [4], 3), ...deGrupo("frases", [0, 1, 2, 4]), ...deGrupo("golpes", [0, 2, 3, 5]), ...deGrupo("simbolos", [1, 6], 2)] },
  { id: "diario", nombre: "Vida diaria", crear: () => [...deGrupo("globos", [0, 1], 3), ...deGrupo("globos", [3, 5, 6]), ...deGrupo("sonidos", [0, 1, 2, 5]), ...deGrupo("simbolos", [2, 4, 7])] },
  { id: "tiempo", nombre: "Narración", crear: () => [...deGrupo("globos", [7], 3), ...deGrupo("frases", [8, 9]), ...deGrupo("globos", [0, 1, 3], 2)] }
];
export const enlacesBasicos = () => deGrupo("enlaces", [0, 1, 2, 3, 6, 8]);
