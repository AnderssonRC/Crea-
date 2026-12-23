// catalogo.js — organizadores de la Mesa de impresos creativos.
//
// Cada diagrama es una función gen(n, A) que devuelve, para el espacio útil A
// (mm), { piezas, lineas, decos }:
//   piezas  { id, forma, x, y (centro), w, h, rot, lado, rotulo, texto, contenido, color, modo }
//           contenido: renglones | dibujo | blanco;  modo: recortar | fijo
//   lineas  { id, a, b, estilo } entre dos piezas (se imprimen en la hoja base)
//   decos   dibujo fijo de la hoja base (tronco, ejes, círculos…)
// Para agregar otro organizador basta con sumarlo a DIAGRAMAS.

import { enlacesBasicos } from "./comic.js?v=20261223b";

export const PALETAS = {
  crea: { nombre: "Crea+", colores: ["#f29a2e", "#d9572b", "#f2c230", "#7a9e4b", "#8a63b8", "#3f8fa8"] },
  viva: { nombre: "Viva", colores: ["#e8453c", "#f5a623", "#3aa655", "#2f7de1", "#9b4fd1", "#ec5f9d"] },
  tierra: { nombre: "Tierra", colores: ["#b5651d", "#8a9a5b", "#c9a227", "#a0522d", "#5f7a61", "#c97b4a"] },
  mar: { nombre: "Mar", colores: ["#1f7a8c", "#4aa3c7", "#2a9d8f", "#5670b8", "#7cc6b8", "#35608f"] },
  suave: { nombre: "Suave", colores: ["#e59a9a", "#e8bf7a", "#9cc9a0", "#93b8df", "#bda2d8", "#e3a8c8"] }
};

const P = (id, forma, x, y, w, h, c, extra = {}) => ({ id, forma, x, y, w, h, rot: 0, lado: 1, rotulo: "", texto: "", contenido: "renglones", modo: "recortar", c, ...extra });
const L = (a, b, estilo = "linea") => ({ id: a + ">" + b, a, b, estilo });
const reparte = (n, x, w) => Array.from({ length: n }, (_, i) => x + w * (i + 0.5) / n);
const serie = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

function sol(n, A) {
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2, m = Math.min(A.w, A.h) / 2, r = m * 0.36;
  const ancho = Math.min(32, 2 * (r + 3) * Math.tan(Math.PI / n) - 3), a = Math.min(A.w / 2, 116), b = Math.min(A.h / 2, 116);
  const piezas = serie(n, i => {
    const t = -Math.PI / 2 + i * 2 * Math.PI / n, c = Math.cos(t), s = Math.sin(t), largo = Math.min(80, 1 / Math.sqrt((c / a) ** 2 + (s / b) ** 2) - r - 4), d = r + 3 + largo / 2, g = t * 180 / Math.PI, inv = c < -0.01;
    return P("rayo" + i, "rayo", cx + c * d, cy + s * d, largo, ancho, 2 * (i % 2), { rot: inv ? g - 180 : g, lado: inv ? -1 : 1 });
  });
  return { piezas: [P("tema", "solcara", cx, cy, r * 2, r * 2, 2, { rotulo: "Tema" }), ...piezas], lineas: [], decos: [{ forma: "halo", x: cx, y: cy, r, n, ancho }] };
}

function conceptual(n, A) {
  const cx = A.x + A.w / 2, sub = A.w / n > 78 ? 2 : 1, col = A.w / n, piezas = [], lineas = [];
  const alto = [24, 10, 26, 10, 40], hueco = (A.h - 110) / 4, ys = []; let y = A.y;
  alto.forEach(h => { ys.push(y + h / 2); y += h + hueco; });
  piezas.push(P("tema", "elipse", cx, ys[0], 92, alto[0], 1, { rotulo: "Concepto principal" }));
  reparte(n, A.x, A.w).forEach((x, i) => {
    const xe = cx + (x - cx) * 0.7;
    piezas.push(P("e" + i, "redondo", xe, ys[1], 32, alto[1], 2, { contenido: "blanco", enlace: true }), P("s" + i, "redondo", x, ys[2], Math.min(66, col - 6), alto[2], 0, { rotulo: "Concepto" }));
    lineas.push(L("tema", "e" + i), L("e" + i, "s" + i, "flecha"));
    reparte(sub, x - col / 2, col).forEach((xs, j) => {
      const k = i + "-" + j, w = Math.min(60, col / sub - 5);
      piezas.push(P("f" + k, "redondo", xs, ys[3], Math.min(30, w), alto[3], 2, { contenido: "blanco", enlace: true }), P("d" + k, "rect", xs, ys[4], w, alto[4], 5, { rotulo: "Ejemplo o detalle" }));
      lineas.push(L("s" + i, "f" + k), L("f" + k, "d" + k, "flecha"));
    });
  });
  return { piezas, lineas, decos: [] };
}

function mental(n, A) {
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2, wc = Math.min(58, A.w * 0.22), lado = (A.w - wc) / 2, wr = (lado - 16) / 2, piezas = [P("tema", "nube", cx, cy, wc, 46, 2, { rotulo: "Idea central" })], lineas = [];
  const der = Math.ceil(n / 2), izq = n - der;
  const poner = (k, s, ini) => reparte(k, A.y, A.h).forEach((y, j) => {
    const i = ini + j, h = Math.min(40, A.h / k - 7), x = cx + s * (wc / 2 + 10 + wr / 2);
    piezas.push(P("r" + i, "redondo", x, y, wr, Math.min(24, h), i, { rotulo: "Rama " + (i + 1) }), P("d" + i, i % 2 ? "nota" : "redondo", x + s * (wr + 6), y, wr, h, i, i % 2 ? { rotulo: "Detalles" } : { contenido: "dibujo" }));
    lineas.push(L("tema", "r" + i, "rama"), L("r" + i, "d" + i, "rama"));
  });
  poner(der, 1, 0); if (izq) poner(izq, -1, der);
  return { piezas, lineas, decos: [] };
}

function tiempo(n, A) {
  const cy = A.y + A.h / 2, paso = A.w / n, w = Math.min(66, A.w / Math.ceil(n / 2) - 5), h = Math.min(74, A.h / 2 - 16), piezas = [], lineas = [];
  reparte(n, A.x, A.w - 8).forEach((x, i) => {
    const s = i % 2 ? 1 : -1, k = s > 0 ? n >> 1 : Math.ceil(n / 2), col = A.w / k, xm = A.x + col * ((i >> 1) + 0.5), h2 = (col - w) / 2, xc = Math.max(xm - h2, Math.min(xm + h2, x));
    piezas.push(P("f" + i, "etiqueta", x, cy, Math.min(40, paso - 4), 13, 2, { contenido: "blanco", rotulo: "Fecha", corto: true }), P("h" + i, "redondo", xc, cy + s * (h / 2 + 14), w, h, i, { rotulo: "¿Qué pasó?" }));
    lineas.push(L("f" + i, "h" + i));
  });
  return { piezas, lineas, decos: [{ forma: "eje", x: A.x, y: cy, w: A.w }] };
}

function espina(n, A) {
  const cy = A.y + A.h / 2, wc = 54, k = Math.ceil(n / 2), x0 = A.x + 20, x1 = A.x + A.w - wc, col = (x1 - x0) / k, piezas = [P("efecto", "cabeza", A.x + A.w - wc / 2, cy, wc, 70, 1, { rotulo: "Efecto o problema" })], decos = [{ forma: "espina", x: x0 - 18, y: cy, w: x1 - x0 + 20 }];
  for (let i = 0; i < n; i++) {
    const c = i >> 1, s = i % 2 ? 1 : -1, x = x0 + col * (c + 0.5), w = Math.min(62, col - 5), hd = A.h / 2 - 14 - 14;
    decos.push({ forma: "trazo", pts: [[x + 12, cy], [x - 8, cy + s * (A.h / 2 - 7)]], g: 1.2 });
    piezas.push(P("c" + i, "redondo", x, cy + s * (A.h / 2 - 7), w, 14, i, { contenido: "blanco", rotulo: "Causa " + (i + 1) }), P("d" + i, "rect", x, cy + s * (8 + hd / 2), w, hd, i, { rotulo: "¿Por qué influyó?" }));
  }
  return { piezas, lineas: [], decos };
}

function arbol(n, A) {
  const cx = A.x + A.w / 2, h = Math.min(58, A.h * 0.32), w = Math.min(70, A.w / n - 6), yp = A.y + A.h * 0.53;
  const piezas = [P("problema", "rect", cx, yp, 96, 30, 1, { rotulo: "Hecho o problema" })], lineas = [], decos = [{ forma: "arbol", x: A.x, y: A.y, w: A.w, h: A.h, cy: yp }];
  reparte(n, A.x, A.w).forEach((x, i) => {
    piezas.push(P("k" + i, "hoja", x, A.y + h / 2 + 2, w, h, 3, { rotulo: "Consecuencia" }), P("c" + i, "redondo", x, A.y + A.h - h * 0.42 - 1, w, h * 0.84, 0, { rotulo: "Causa" }));
    lineas.push(L("problema", "k" + i, "flecha"), L("c" + i, "problema", "flecha"));
  });
  return { piezas, lineas, decos };
}

function venn(n, A) {
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2;
  if (n < 3) {
    const r = Math.min(A.h / 2 - 8, A.w * 0.305), d = r * 0.61, wl = 2 * (r - d) * 0.8, piezas = [], h = r * 0.42;
    [-1, 1].forEach((s, i) => {
      piezas.push(P("t" + i, "redondo", cx + s * (d + r * 0.3), cy - r + 6, 58, 14, i ? 4 : 0, { contenido: "blanco", rotulo: i ? "Tema B" : "Tema A" }));
      [-1, 1].forEach((v, j) => piezas.push(P("s" + i + j, "redondo", cx + s * r * 1.02, cy + v * h * 0.55, r * 0.78, h, i ? 4 : 0, { rotulo: "Solo " + (i ? "B" : "A") })));
    });
    [-1, 0, 1].forEach((v, j) => piezas.push(P("c" + j, "redondo", cx, cy + v * (h * 0.85 + 4), wl, h * 0.85, 2, { rotulo: "En común" })));
    return { piezas, lineas: [], decos: [{ forma: "circulos", r, cs: [[cx - d, cy, 0], [cx + d, cy, 4]] }] };
  }
  const r = Math.min(A.w * 0.335, A.h * 0.27), d = r * 0.545, oy = cy + r * 0.12, pol = (a, q) => [cx + Math.cos(a * Math.PI / 180) * q, oy + Math.sin(a * Math.PI / 180) * q], piezas = [], cs = [], cols = [0, 4, 3];
  [-90, 30, 150].forEach((a, i) => {
    const l = "ABC"[i], c = pol(a, d), s = pol(a, r * 1.08), t = pol(a + (i === 0 ? 0 : i === 1 ? 22 : -22), r * 1.5), q = pol(a + 60, r * 0.76);
    cs.push([c[0], c[1], cols[i]]);
    piezas.push(P("t" + i, "redondo", t[0], t[1], r * 0.68, 11, cols[i], { contenido: "blanco", rotulo: "Tema " + l }), P("s" + i, "redondo", s[0], s[1], r * 0.74, r * 0.42, cols[i], { rotulo: "Solo " + l }), P("p" + i, "redondo", q[0], q[1], r * 0.5, r * 0.32, 5, { rotulo: "ABC"[i] + " y " + "BCA"[i] }));
  });
  piezas.push(P("c", "circulo", cx, oy, r * 0.62, r * 0.62, 2, { rotulo: "Los tres" }));
  return { piezas, lineas: [], decos: [{ forma: "circulos", r, cs }] };
}

function comparativo(n, A) {
  const f = 4, w0 = 50, hh = 20, cw = (A.w - w0) / n, rh = (A.h - hh) / f, piezas = [];
  serie(n, j => piezas.push(P("t" + j, "redondo", A.x + w0 + cw * (j + 0.5), A.y + hh / 2, cw - 6, hh - 5, j, { contenido: "blanco", rotulo: "Tema " + (j + 1) })));
  const crit = ["¿Quiénes?", "¿Cuándo y dónde?", "¿Cómo era?", "¿Qué dejó?"];
  serie(f, i => {
    const y = A.y + hh + rh * (i + 0.5);
    piezas.push(P("c" + i, "etiqueta", A.x + w0 / 2, y, w0 - 6, Math.min(24, rh - 6), 2, { contenido: "blanco", rotulo: crit[i] }));
    serie(n, j => piezas.push(P("cel" + i + "_" + j, "rect", A.x + w0 + cw * (j + 0.5), y, cw - 6, rh - 6, j)));
  });
  return { piezas, lineas: [], decos: [{ forma: "tabla", x: A.x, y: A.y, w: A.w, h: A.h, w0, hh, n, f }] };
}

function sinoptico(n, A) {
  const cy = A.y + A.h / 2, w1 = A.w * 0.2, w2 = A.w * 0.25, g = 14, w3 = A.w - w1 - w2 - 2 * g, h = A.h / n, piezas = [P("tema", "redondo", A.x + w1 / 2, cy, w1, 44, 1, { rotulo: "Tema" })], decos = [{ forma: "llave", x: A.x + w1 + g / 2, y: cy, h: A.h - h * 0.25 }];
  serie(n, i => {
    const y = A.y + h * (i + 0.5);
    piezas.push(P("i" + i, "redondo", A.x + w1 + g + w2 / 2, y, w2, Math.min(28, h - 6), i, { rotulo: "Idea principal" }), P("d" + i, "rect", A.x + A.w - w3 / 2, y, w3, h - 6, i, { rotulo: "Características, datos y ejemplos" }));
    decos.push({ forma: "llave", x: A.x + w1 + g * 1.5 + w2, y, h: h - 8 });
  });
  return { piezas, lineas: [], decos };
}

function ronda(n, A, { centro, forma, rotulo, w = 58, h = 34, numerar }) {
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2;
  if (n > 6) w = 52;
  const a = A.w / 2 - w / 2, b = A.h / 2 - h / 2;
  return { cx, cy, piezas: [centro, ...serie(n, i => { const t = -Math.PI / 2 + i * 2 * Math.PI / n; return P("p" + i, forma, cx + Math.cos(t) * a, cy + Math.sin(t) * b, w, h, i, { rotulo: rotulo + (numerar ? " " + (i + 1) : "") }); })] };
}
function ciclo(n, A) {
  const g = ronda(n, A, { centro: P("tema", "circulo", A.x + A.w / 2, A.y + A.h / 2, 58, 58, 2, { rotulo: "Proceso" }), forma: "redondo", rotulo: "Paso", numerar: true });
  return { piezas: g.piezas, lineas: serie(n, i => L("p" + i, "p" + (i + 1) % n, "arco")), decos: [] };
}
function actores(n, A) {
  const g = ronda(n, A, { centro: P("tema", "estrella", A.x + A.w / 2, A.y + A.h / 2, Math.min(86, A.w - 2 * (n > 6 ? 52 : 58) - 12), 62, 1, { rotulo: "Conflicto o hecho" }), forma: "elipse", rotulo: "Actor", h: 38, numerar: true });
  return { piezas: g.piezas, lineas: serie(n, i => L("p" + i, "tema", "doble")), decos: [] };
}

function piramide(n, A) {
  const wp = A.w * 0.58, h = A.h / n, cx = A.x + wp / 2, wc = A.w - wp - 8, piezas = [], decos = [];
  serie(n, i => {
    const y = A.y + h * (i + 0.5), w = wp * (i + 1) / n;
    piezas.push(P("n" + i, "piramide", cx, y, w, h - 1.5, i, { tr: i / (i + 1), contenido: i ? "renglones" : "blanco", rotulo: i ? "Nivel " + (i + 1) : "1" }), P("q" + i, "redondo", A.x + A.w - wc / 2, y, wc, h - 6, i, { rotulo: "¿Quiénes eran y qué hacían?" }));
    decos.push({ forma: "trazo", pts: [[cx + w / 2 - wp / n / 4, y], [A.x + A.w - wc, y]], g: 0.4, puntos: true });
  });
  return { piezas, lineas: [], decos };
}

function ficha(_, A) {
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2, w = A.w / 2 - 3, h = A.h / 2 - 3, t = ["Definición con mis palabras", "Características", "Ejemplos", "No es… (contraejemplos)"];
  return { piezas: [...t.map((r, i) => P("q" + i, "redondo", cx + (i % 2 ? 1 : -1) * (w / 2 + 2), cy + (i > 1 ? 1 : -1) * (h / 2 + 2), w, h, [0, 3, 5, 1][i], { rotulo: r })), P("concepto", "elipse", cx, cy, 84, 40, 2, { rotulo: "Concepto", encima: true })], lineas: [], decos: [] };
}

function organigrama(n, A) {
  const cx = A.x + A.w / 2, col = A.w / n, h = Math.min(44, A.h * 0.24), ys = [A.y + h / 2, A.y + A.h / 2, A.y + A.h - h / 2], piezas = [P("jefe", "hexagono", cx, ys[0], 92, h, 1, { rotulo: "Máxima autoridad" })], lineas = [];
  reparte(n, A.x, A.w).forEach((x, i) => {
    piezas.push(P("m" + i, "redondo", x, ys[1], Math.min(74, col - 6), h, i, { rotulo: "Cargo o institución" })); lineas.push(L("jefe", "m" + i, "codo"));
    const k = col > 78 ? 2 : 1;
    reparte(k, x - col / 2, col).forEach((xs, j) => { piezas.push(P("b" + i + "-" + j, "rect", xs, ys[2], Math.min(60, col / k - 5), h, i, { rotulo: "Función" })); lineas.push(L("m" + i, "b" + i + "-" + j, "codo")); });
  });
  return { piezas, lineas, decos: [] };
}

const libre = (_, A) => ({ piezas: [P("tema", "nube", A.x + A.w / 2, A.y + A.h / 2, 76, 46, 0, { rotulo: "Tema" })], lineas: [], decos: [] });

const ESCRIBE = "Escribe primero en borrador. Luego pasa cada idea a su pieza, con letra clara y sin salirte de los renglones.";
export const DIAGRAMAS = [
  { id: "sol", nombre: "Diagrama de sol", para: "Un tema al centro y sus características en los rayos.", n: [4, 10, 8], que: "Rayos", gen: sol,
    pasos: ["Escribe el tema en el sol.", "En cada rayo escribe una característica, un dato o una palabra clave del tema.", ESCRIBE, "Recorta el sol y los rayos por la línea roja.", "Pon los rayos alrededor del sol sin pegarlos y decide el orden: los más importantes, arriba.", "Pega primero el sol y después los rayos."] },
  { id: "conceptual", nombre: "Mapa conceptual", para: "Conceptos de lo general a lo particular, unidos con palabras de enlace.", n: [2, 4, 3], que: "Ramas", gen: conceptual, sueltos: enlacesBasicos,
    pasos: ["Escribe el concepto principal en el óvalo.", "En las tarjetas escribe los conceptos que se desprenden de él y, en los recuadros, ejemplos o detalles.", "Une cada par con una palabra de enlace: usa las que vienen impresas o escribe las tuyas en las piezas pequeñas.", "Recorta todo por la línea roja.", "Acomoda sin pegar y lee de arriba abajo: concepto + enlace + concepto debe formar una frase con sentido.", "Cuando las frases tengan sentido, pega."] },
  { id: "mental", nombre: "Mapa mental", para: "Una idea central con ramas, palabras clave y dibujos.", n: [3, 8, 6], que: "Ramas", gen: mental,
    pasos: ["Escribe la idea central en la nube.", "En cada rama escribe una palabra clave, no una frase larga.", "Completa cada rama con detalles o con un dibujo que la represente.", "Recorta las piezas por la línea roja.", "Ordena las ramas alrededor del centro: junta las que se relacionan.", "Pega y repasa las ramas con color."] },
  { id: "tiempo", nombre: "Línea de tiempo", para: "Hechos en orden, con su fecha.", n: [3, 8, 6], que: "Hechos", gen: tiempo,
    pasos: ["Haz una lista de los hechos y busca la fecha de cada uno.", "Escribe cada fecha en una etiqueta y cada hecho en una tarjeta.", "Recorta las piezas por la línea roja y revuélvelas.", "Ordénalas de la más antigua a la más reciente, sin pegar.", "Comprueba el orden con un compañero.", "Pega las fechas sobre la flecha y cada hecho junto a su fecha."] },
  { id: "espina", nombre: "Espina de pescado", para: "Las causas que llevaron a un hecho o problema.", n: [4, 8, 6], paso: 2, que: "Causas", gen: espina,
    pasos: ["En la cabeza del pez escribe el efecto: el hecho o problema que quieres explicar.", "Busca causas de distinto tipo: políticas, económicas, sociales, culturales, ambientales.", "Escribe cada causa en una tarjeta y explica en el recuadro por qué influyó.", "Recorta las piezas por la línea roja.", "Pon cerca de la cabeza las causas que más pesaron.", "Pega y explica en voz alta el camino de las causas al efecto."] },
  { id: "arbol", nombre: "Árbol de causas y consecuencias", para: "Raíces, tronco y copa: de dónde viene un hecho y qué produjo.", n: [2, 4, 3], que: "Causas y consecuencias", gen: arbol,
    pasos: ["Escribe el hecho o problema en el tronco.", "En las piezas de la raíz escribe las causas.", "En las hojas escribe las consecuencias.", "Recorta las piezas por la línea roja.", "Pon cada causa debajo de la consecuencia con la que más se relaciona.", "Pega y sigue las flechas para contar la historia completa."] },
  { id: "venn", nombre: "Diagrama de Venn", para: "Semejanzas y diferencias entre dos o tres temas.", n: [2, 3, 2], que: "Temas", giro: (n) => (n > 2 ? "v" : "h"), gen: venn,
    pasos: ["Escribe el nombre de cada tema en su tarjeta.", "En las piezas «Solo…» escribe lo que pertenece a un único tema.", "En las piezas del medio escribe lo que comparten.", "Recorta las piezas por la línea roja.", "Ubica cada pieza y pregúntate: ¿esto también es cierto para el otro tema?", "Pega cuando estés seguro."] },
  { id: "comparativo", nombre: "Cuadro comparativo", para: "Varios temas frente a los mismos criterios.", n: [2, 4, 3], que: "Temas", gen: comparativo,
    pasos: ["Escribe en las tarjetas de arriba los temas que vas a comparar.", "Revisa los criterios de la izquierda.", "Responde cada criterio para cada tema en un recuadro.", "Recorta las piezas por la línea roja y mézclalas.", "Vuelve a armar el cuadro leyendo cada respuesta.", "Pega y escribe al respaldo una conclusión."] },
  { id: "sinoptico", nombre: "Cuadro sinóptico", para: "Un tema dividido en ideas y detalles, con llaves.", n: [2, 5, 4], que: "Ideas", gen: sinoptico,
    pasos: ["Escribe el tema en la tarjeta de la izquierda.", "Divide el tema en ideas principales, una por tarjeta.", "Completa los recuadros con características, datos y ejemplos.", "Recorta las piezas por la línea roja.", "Ordena las ideas de arriba abajo y pon cada recuadro frente a su idea.", "Pega siguiendo las llaves."] },
  { id: "ciclo", nombre: "Ciclo o proceso", para: "Pasos que se siguen y vuelven a empezar.", n: [3, 7, 5], que: "Pasos", gen: ciclo,
    pasos: ["Escribe el nombre del proceso en el círculo.", "Explica cada paso en una tarjeta.", ESCRIBE, "Recorta las piezas por la línea roja y mézclalas.", "Ordénalas siguiendo las flechas.", "Pega cuando el último paso conecte con el primero."] },
  { id: "piramide", nombre: "Pirámide social", para: "Niveles de una sociedad, de arriba abajo.", n: [3, 6, 4], que: "Niveles", gen: piramide,
    pasos: ["Haz una lista de los grupos de esa sociedad.", "Escribe cada grupo en un nivel: arriba, los que tenían más poder.", "Explica en las tarjetas quiénes eran y qué hacían.", "Recorta las piezas por la línea roja.", "Arma la pirámide de abajo hacia arriba.", "Pega cada tarjeta frente a su nivel."] },
  { id: "actores", nombre: "Red de actores", para: "Quiénes participaron en un conflicto y qué papel tuvieron.", n: [3, 7, 6], que: "Actores", gen: actores,
    pasos: ["Escribe el conflicto o el hecho en la estrella.", "En cada óvalo escribe un actor y lo que buscaba.", "Recorta las piezas por la línea roja.", "Pon cerca los actores que fueron aliados y enfrente los que se opusieron.", "Pega las piezas.", "Escribe sobre cada flecha la relación: apoyó, se opuso, negoció."] },
  { id: "organigrama", nombre: "Organigrama", para: "Cómo se organiza un gobierno o una institución.", n: [2, 4, 3], que: "Ramas", gen: organigrama,
    pasos: ["Escribe arriba la máxima autoridad.", "En el segundo nivel escribe los cargos o instituciones que dependen de ella.", "En el tercero, qué función cumple cada uno.", "Recorta las piezas por la línea roja.", "Arma el organigrama de arriba abajo.", "Pega siguiendo las líneas."] },
  { id: "ficha", nombre: "Ficha de concepto", para: "Definición, características, ejemplos y lo que no es.", gen: ficha,
    pasos: ["Escribe el concepto en el óvalo.", "Define el concepto con tus palabras, sin copiar.", "Completa las características y los ejemplos.", "En «No es…» escribe casos que se le parecen, pero no lo son.", "Recorta las piezas por la línea roja.", "Pega los cuatro recuadros y, al final, el óvalo encima."] },
  { id: "libre", nombre: "Creación libre", para: "Empieza en blanco: agrega piezas, muévelas y conéctalas a tu gusto.", gen: libre,
    pasos: ["Lee el título y observa la hoja base.", ESCRIBE, "Recorta las piezas por la línea roja.", "Acomoda las piezas sin pegarlas.", "Revisa que las conexiones tengan sentido.", "Pega las piezas en su lugar."] }
];
export const COMIC = { id: "comic", nombre: "Cómic", para: "Viñetas con espacios exactos y recortables: globos, ¡PUM!, ¡PAM! y más.",
  pasos: ["Escribe tu historia en borrador: inicio, problema y final. Decide qué pasa en cada viñeta.", "Dibuja a lápiz las escenas. Deja libre el espacio donde irán los globos.", "Escribe los diálogos en los globos y las explicaciones en los recuadros de narración.", "Recorta los globos y los sonidos por la línea roja.", "Ponlos sobre las viñetas sin pegarlos. La cola del globo apunta a quien habla y se lee de izquierda a derecha.", "Repasa con marcador, colorea y pega."] };
export const TIPOS = [DIAGRAMAS.find(d => d.id === "libre"), COMIC, ...DIAGRAMAS.filter(d => d.id !== "libre")];
export const tipoPorId = (id) => TIPOS.find(t => t.id === id) || null;
