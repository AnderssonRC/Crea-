// dibujos.js — catálogo y dibujos de las láminas del ingreso.
//
// Nada de esto es una captura ni una ilustración aparte: los nombres, las
// cantidades y los dibujos salen de los mismos módulos que usan las
// herramientas (escenarios, cajas, murales e impresos). Si el catálogo crece,
// el ingreso cambia solo.
//
// Se descarga después de mostrar el formulario, para no demorar el ingreso.

import { ESCENARIOS, genDe, aspDe, dibujoForma, miniaturaEscenario } from "../../hojas3d/popup3d/escenarios.js";
import { MODELOS, construir as construirCaja, doblar, colocacion, mul, traslacion, aplicar, DESPLAZA } from "../../hojas3d/baules/modelos.js?v=20261218";
import { DISENOS, itemsDeDiseno } from "../../hojas3d/murales/disenos.js?v=20261222";
import { construir as construirMural, MIN_HOJAS, MAX_HOJAS } from "../../hojas3d/murales/geometria.js?v=20261222";
import { estadoNuevo as muralNuevo } from "../../hojas3d/murales/estado.js?v=20261222";
import { lienzoMural } from "../../hojas3d/murales/arte.js?v=20261222";
import { TIPOS } from "../../impresos/catalogo.js?v=20261223b";
import { estadoNuevo as impresoNuevo } from "../../impresos/estado.js?v=20261223b";
import { foto, pintarSuelto, fuentesListas } from "../../impresos/arte.js?v=20261223b";
import { GALERIA, suelto } from "../../impresos/comic.js?v=20261223b";

export { MIN_HOJAS, MAX_HOJAS };

// Los diseños de líneas de tiempo cargan Three.js completo, demasiado para un
// ingreso: aquí va solo su nombre. Al agregar uno en lineas/editor.js, súmalo.
const LINEAS = [
  ["giratoria", "Línea de tiempo giratoria", "Fichas alrededor de un broche: al girar la de arriba aparece un hecho nuevo cada vez."],
  ["torre", "Torre del tiempo", "Una tarjeta que al abrirse levanta una torre de cajas con ventana: en cada piso, dos hechos."],
  ["cordillera", "Cordillera del tiempo", "Tres tiendas plegadas se levantan como montañas y sostienen hasta 9 tarjetas."],
  ["marco", "Marco del tiempo", "Un marco sube al abrir la tarjeta y una figura cuelga de un hilo y gira."],
  ["teatro", "Teatro del tiempo", "Dos teatros con ventanas y tres planos: fondo, silueta y frente."],
  ["cascada", "Cascada del tiempo", "Fichas que se voltean y caen una por una al halar una lengüeta."],
  ["mapa", "Mapa del tiempo", "Una hoja plegada dentro de una carpeta: al abrirla, el mapa se despliega solo."],
  ["meandro", "Libro meandro del tiempo", "Un librito plegado en acordeón: cada hecho ocupa una doble página."],
  ["estanteria", "Estantería del tiempo", "Bloques que se levantan como repisas al abrir la tarjeta; cada uno muestra dos hechos."]
].map(([id, nombre, desc]) => ({ id, nombre, desc }));

/** Todo lo que se puede armar, por herramienta. */
export const CATALOGO = [
  { id: "popup3d", nombre: "Páginas pop 3D", items: ESCENARIOS.map(x => ({ id: x.id, nombre: x.nombre, desc: x.desc })) },
  { id: "baules", nombre: "Baúles de recuerdo", items: MODELOS.map(x => ({ id: x.id, nombre: x.nombre, desc: x.desc })) },
  { id: "lineas", nombre: "Líneas de tiempo", items: LINEAS },
  { id: "murales", nombre: "Murales grupales", items: DISENOS.map(x => ({ id: x.id, nombre: x.nombre, desc: x.desc })) },
  { id: "impresos", nombre: "Impresos creativos", items: TIPOS.map(x => ({ id: x.id, nombre: x.nombre, desc: x.para })) }
];
export const TOTAL = CATALOGO.reduce((s, g) => s + g.items.length, 0);

const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const guardados = new Map();
const unaVez = (clave, fn) => { if (!guardados.has(clave)) guardados.set(clave, fn()); return guardados.get(clave); };

/* ---------- páginas pop 3D ---------- */

/** Silueta con borde blanco y línea roja de corte, como sale en la plantilla. */
function conCorte(c, m) {
  const o = lienzo(c.width + m * 3, c.height + m * 3), x = o.getContext("2d"), d = m * 1.5;
  const tinte = (color) => { const t = lienzo(c.width, c.height), k = t.getContext("2d"); k.drawImage(c, 0, 0); k.globalCompositeOperation = "source-in"; k.fillStyle = color; k.fillRect(0, 0, t.width, t.height); return t; };
  for (const [color, r] of [["#d8322a", m + Math.max(1.5, m * 0.22)], ["#ffffff", m]]) {
    const t = tinte(color);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; x.drawImage(t, d + Math.cos(a) * r, d + Math.sin(a) * r); }
  }
  x.drawImage(c, d, d);
  return o;
}

function pieza(forma, colores, alto) {
  const gen = { ...genDe(forma), ...colores }, asp = aspDe(gen);
  return dibujoForma(gen, alto * asp, alto);
}

/** Un escenario de verdad: sus capas (de atrás hacia adelante) y su suelo. */
export const escenario = (id) => unaVez("esc" + id, () => {
  const e = ESCENARIOS.find(x => x.id === id);
  return {
    nombre: e.nombre, suelo: e.suelo,
    capas: e.piezas.map(p => {
      const c = pieza(p.forma, { ...(p.c1 ? { c1: p.c1 } : {}), ...(p.c2 ? { c2: p.c2 } : {}) }, 420);
      return { nombre: p.nombre, alto: p.alto, asp: c.width / c.height, url: c.toDataURL(), corte: conCorte(c, 9).toDataURL() };
    })
  };
});

/** Una «foto» con fondo y la misma figura ya recortada (demostración de la varita). */
export const fotoCastillo = () => unaVez("foto", () => {
  const W = 960, H = 600, c = lienzo(W, H), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#7fb6e6"); g.addColorStop(1, "#d9ecf7"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.drawImage(dibujoForma(genDe("nubes"), 300, 136), 40, 50); x.drawImage(dibujoForma(genDe("nubes"), 230, 104), 690, 110);
  x.fillStyle = "#8fbf67"; x.fillRect(0, 500, W, 100);
  const k = pieza("castillo", {}, 440), px = (W - k.width) / 2, py = 96;
  x.drawImage(k, px, py);
  const r = lienzo(W, H), rx = r.getContext("2d"), corte = conCorte(k, 7), d = 10.5;
  rx.drawImage(corte, px - d, py - d);
  return { foto: c.toDataURL("image/jpeg", 0.9), recorte: r.toDataURL() };
});

/* ---------- murales ---------- */

/** Mural completo en el estilo pedido (color, colorear, tenue o silueta). */
export const mural = (id, cols, filas, estilo = "color", ancho = 1100, giro = "v") => unaVez(["mural", id, cols, filas, estilo, ancho, giro].join("|"), () => {
  const e = muralNuevo("diseno", { cols, filas, giro, diseno: { id, estilo, paleta: "crea", grosor: 1, n: 0 } }), geo = construirMural(e);
  e.items = itemsDeDiseno(e, geo);
  const c = lienzoMural(e, geo, null, new Map(), ancho);
  return { url: c.toDataURL("image/jpeg", 0.88), asp: c.width / c.height, cols, filas, W: geo.W, H: geo.H };
});

/* ---------- cómic ---------- */

/** La hoja de viñetas y algunos recortables sueltos, con su línea de corte. */
export async function comic() {
  await fuentesListas;
  return unaVez("comic", () => {
    const e = impresoNuevo("comic"), hoja = foto(e, 760);
    const de = (g, i) => suelto(GALERIA.find(x => x.id === g).items[i]);
    const K = 6, sueltos = [de("frases", 5), de("golpes", 0), de("frases", 0), de("golpes", 3), de("simbolos", 4)].map(s => {
      const m = 5, c = lienzo((s.w + m * 5) * K, (s.h + m * 5) * K), x = c.getContext("2d");
      x.scale(K, K); x.translate(s.w / 2 + m * 2.5, s.h / 2 + m * 2.5); pintarSuelto(x, s, e, { corte: 1.4 });
      return { url: c.toDataURL(), asp: c.width / c.height, w: (s.w + m * 5) / 215.9 };
    });
    return { hoja: hoja.toDataURL("image/jpeg", 0.9), asp: hoja.width / hoja.height, sueltos };
  });
}

/* ---------- cajas: la red de papel plegándose ---------- */

const MADERA = { base: [176, 104, 48], tapa: [150, 82, 36], banda: "#ffc94d", interior: [250, 238, 214] };
export const COLORES_CAJA = {
  baul: MADERA,
  casita: { base: [246, 226, 186], tapa: [206, 74, 52], banda: "", interior: [252, 246, 234] },
  cofre: { base: [138, 99, 184], tapa: [110, 72, 158], banda: "#ffd76a", interior: [250, 243, 255] }
};
const cajas = new Map();
function caja(id) {
  if (!cajas.has(id)) {
    const geo = construirCaja(id), cam = camara(Math.PI - 0.6, 0.5);
    // Cuánto ocupa en distintos momentos, para que siempre llene su espacio.
    const marcas = [0, 0.25, 0.5, 0.75, 1].map(t => limites(geo, t, 0, cam));
    cajas.set(id, { geo, cam, marcas, abierta: limites(geo, 1, 1, cam) });
  }
  return cajas.get(id);
}
function camara(az, el) {
  const c = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], r = [Math.cos(az), 0, -Math.sin(az)], u = [-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az)];
  const p = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { c, ver: (q) => [p(r, q), -p(u, q), p(c, q)] };
}
function matrices(geo, t, abrir) {
  return geo.piezas.flatMap(pieza => {
    const Ms = doblar(pieza, t, abrir), G = colocacion(pieza, t > 0.99 ? abrir : 0);
    return pieza.paneles.map((p, i) => { let M = mul(G, Ms[i]); if (p.capa) M = mul(M, traslacion(0, 0, -p.capa * DESPLAZA)); return { p, M }; });
  });
}
function limites(geo, t, abrir, cam) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { p, M } of matrices(geo, t, abrir)) for (const q of p.pts) { const v = cam.ver(aplicar(M, [q[0], q[1], 0])); b[0] = Math.min(b[0], v[0]); b[1] = Math.min(b[1], v[1]); b[2] = Math.max(b[2], v[0]); b[3] = Math.max(b[3], v[1]); }
  return b;
}
const entre = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Dibuja la caja `id` en un lienzo de w × h: `armado` 0 = plantilla plana,
 * 1 = armada; `abrir` 0–1 levanta la tapa. `recuerdos` = imágenes que salen.
 */
export function pintarCaja(ctx, w, h, id, armado, abrir = 0, { escala = 1, recuerdos = [] } = {}) {
  const { geo, cam, marcas, abierta } = caja(id), col = COLORES_CAJA[id] || MADERA;
  const j = Math.min(3, Math.floor(armado * 4)), b = entre(entre(marcas[j], marcas[j + 1], armado * 4 - j), abierta, armado > 0.99 ? abrir : 0);
  if (recuerdos.length) b[1] -= (b[3] - b[1]) * 0.35 * abrir;
  const k = Math.min(w * 0.9 / (b[2] - b[0]), h * 0.86 / (b[3] - b[1])) * escala, ox = w / 2 - k * (b[0] + b[2]) / 2, oy = (escala < 1 ? h * 0.93 - k * b[3] : h / 2 - k * (b[1] + b[3]) / 2);
  const P = (v) => [ox + v[0] * k, oy + v[1] * k];
  ctx.clearRect(0, 0, w, h);
  // Sombra sobre la mesa.
  const cx = ox + k * (b[0] + b[2]) / 2, an = k * (b[2] - b[0]);
  ctx.save(); ctx.translate(cx, oy + k * b[3] - an * 0.09); ctx.scale(1, 0.24); const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, an * 0.6); gr.addColorStop(0, "rgba(0,0,0,.34)"); gr.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gr; ctx.fillRect(-an, -an, an * 2, an * 2); ctx.restore();

  const cosas = matrices(geo, armado, abrir).map(({ p, M }) => {
    const pts = p.pts.map(q => cam.ver(aplicar(M, [q[0], q[1], 0]))), n = aplicar(M, [0, 0, 1], 0), frente = n[0] * cam.c[0] + n[1] * cam.c[1] + n[2] * cam.c[2] > 0;
    // Las pestañas quedan por dentro de la pared y el broche por fuera.
    const capa = (p.tipo === "pestana" ? -2.5 : p.cara === "broche" ? 2 : 0) * armado;
    return { p, M, pts, n, frente, z: pts.reduce((s, q) => s + q[2], 0) / pts.length + capa };
  });
  const base = geo.piezas[0].caja3d, centro = [(base.max[0] - base.min[0]) / 2, 0, (base.max[2] - base.min[2]) / 2], alto = base.max[1] - base.min[1];
  recuerdos.forEach((r, i) => {
    if (!r.img || !r.img.complete || abrir <= 0) return;
    const s = Math.max(0, Math.min(1, abrir * 1.5 - i * 0.18)), v = cam.ver([centro[0] + r.x, alto * (0.15 + s * r.sube), centro[2]]);
    cosas.push({ recuerdo: r, v, z: v[2] - 0.2 + i * 0.05 });
  });
  cosas.sort((a, q) => a.z - q.z);
  for (const c of cosas) {
    if (c.recuerdo) {
      const r = c.recuerdo, [x, y] = P(c.v), rw = r.w * k, rh = rw / (r.img.naturalWidth / r.img.naturalHeight), m = rw * 0.06;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r.giro * abrir); ctx.fillStyle = "#fffdf7"; ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 6; ctx.fillRect(-rw / 2 - m, -rh / 2 - m, rw + 2 * m, rh + m * 4); ctx.shadowBlur = 0; ctx.drawImage(r.img, -rw / 2, -rh / 2, rw, rh); ctx.restore();
      continue;
    }
    const { p, M, pts, n, frente } = c, cara = String(p.cara || ""), pest = p.tipo === "pestana";
    const luz = frente ? 0.78 + 0.22 * Math.abs(n[1]) + 0.12 * n[0] : 0.9 + 0.1 * Math.abs(n[1]) + 0.05 * n[2];
    let rgb = frente ? (/tapa|costado|techo/i.test(cara) ? col.tapa : col.base) : col.interior;
    if (pest) rgb = [214, 206, 194];
    ctx.beginPath(); pts.forEach((q, i) => { const [x, y] = P(q); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
    ctx.fillStyle = cara === "broche" && frente ? "#ffc94d" : `rgb(${rgb.map(v => Math.min(255, Math.round(v * luz))).join(",")})`; ctx.fill();
    ctx.strokeStyle = frente ? "rgba(40,18,4,.42)" : "rgba(120,84,48,.55)"; ctx.lineWidth = Math.max(0.8, w / 900); ctx.stroke();
    // Herrajes: dos bandas que cruzan cada cara rectangular del baúl.
    if (col.banda && frente && !pest && p.tipo === "cara" && p.pts.length === 4 && cara !== "broche" && !/izq|der|fondo/.test(cara)) {
      const [A, B, C, D] = p.pts, L = (a, q, t) => [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t];
      for (const [t0, t1] of [[0.14, 0.21], [0.79, 0.86]]) { ctx.beginPath(); [L(A, B, t0), L(A, B, t1), L(D, C, t1), L(D, C, t0)].forEach((q, i) => { const [x, y] = P(cam.ver(aplicar(M, [q[0], q[1], 0]))); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = col.banda; ctx.fill(); }
    }
  }
}

/* ---------- miniaturas del catálogo (se dibujan al tocar) ---------- */

export async function miniatura(grupo, id) {
  await fuentesListas;
  return unaVez("mini" + grupo + id, () => {
    if (grupo === "popup3d") return miniaturaEscenario(ESCENARIOS.find(x => x.id === id));
    if (grupo === "murales") { const redondo = DISENOS.find(x => x.id === id).circular; return redondo ? redonda(id) : mural(id, 4, 2, "color", 420).url; }
    if (grupo === "impresos") return foto(impresoNuevo(id), 420).toDataURL("image/jpeg", 0.88);
    if (grupo === "baules") { const c = lienzo(420, 300); pintarCaja(c.getContext("2d"), 420, 300, id, 1, 0); return c.toDataURL(); }
    return null;
  });
}
function redonda(id) {
  const e = muralNuevo("diseno", { cols: 4, filas: 2, forma: "circulo", diseno: { id, estilo: "color", paleta: "crea", grosor: 1, n: 0 } }), geo = construirMural(e);
  e.items = itemsDeDiseno(e, geo);
  return lienzoMural(e, geo, null, new Map(), 360).toDataURL();
}
