// estado.js — ajustes de la página pop 3D: valores iniciales, capas por
// mecanismo, fotos (fuentes) y el archivo «solo ajustes» (.crea.json).
//
// La foto NUNCA se guarda: solo sus medidas y una huella para reconocerla.

import * as M from "./mascara.js";
import { NOMBRES_CAPAS } from "./piezas.js";
import { uid } from "../../ui.js";

export const FORMATO = "crea-popup3d", VERSION = 1;
export const COLORES_CAPA = ["#e0782f", "#7c4dbd", "#2f9e6b", "#2f74c0"];

const ALTOS = { v: [12], 2: [15, 9], 3: [16, 12, 8], 4: [17, 14, 11, 8], escalon: [14, 9] };

export function estadoInicial() {
  return {
    titulo: "",
    mecanismo: "v",
    hoja: "carta",
    cuaderno: "grande", cuadernoW: 20.5, cuadernoH: 27.5,
    angulo: 70,
    separacion: 2.5,
    borde: 3,              // mm
    impresion: "color",
    nivel: 1,
    instrucciones: true,
    escena: null,          // id del escenario de partida (escenarios.js) o null
    suelo: null,           // suelo impreso con marcos (escenarios.js) o null
    capas: [],             // { id, nombre, propio, fuente, alto, leyenda, m, ver }
    elementos: []          // piezas libres del escenario (ver elementoNuevo)
  };
}

/**
 * Elemento libre del escenario, en cualquier lugar del suelo:
 *   tipo  "pie"    figura que se pega con una pestaña y se levanta a mano
 *         "plana"  imagen impresa directamente en el suelo
 *         "solapa" tarjeta que se levanta para descubrir lo que hay debajo
 *   x, y  centro (plana, solapa) o centro del doblez (pie), en cm del suelo
 *         completo (x: 0 = borde exterior izquierdo; y: 0 = arriba)
 *   alto  pie: altura de la figura · plana y solapa: ancho (cm)
 *   h     alto de la solapa · debajo: fuente de la imagen escondida · texto:
 *         lo escrito debajo · color: color de la solapa sin imagen
 */
export const TIPOS_ELEMENTO = ["pie", "plana", "solapa"];
export function elementoNuevo(tipo, nombre, x, y, extra = {}) {
  const base = { id: uid(), tipo, nombre, propio: true, fuente: null, m: null, ver: 0, x, y, alto: 7, h: 4.5, debajo: null, texto: "", color: "#2f74c0" };
  if (tipo === "plana") base.alto = 8;
  if (tipo === "solapa") base.alto = 6;
  return { ...base, ...extra };
}

/** Nombres de las capas según el mecanismo y cuántas son (0 = atrás). */
export function nombres(mec, n) {
  if (mec === "v") return ["Figura"];
  if (mec === "escalon") return ["Fondo", "Figura"];
  return NOMBRES_CAPAS[n] || NOMBRES_CAPAS[4];
}

/** propio = el nombre lo puso una forma («Montaña»): no cambia con la posición. */
export function capaNueva(nombre, alto, w, h, fuente = 0) {
  return { id: uid(), nombre, propio: false, fuente, alto, m: M.nueva(w, h), ver: 0 };
}

/** Capas vacías para un mecanismo (cuando se sube la primera foto). */
export function capasPara(mec, w, h) {
  const n = mec === "capas" ? 3 : mec === "escalon" ? 2 : 1;
  const nom = nombres(mec, n);
  const altos = mec === "v" ? ALTOS.v : mec === "escalon" ? ALTOS.escalon : ALTOS[n];
  return nom.map((nm, i) => capaNueva(nm, altos[i], w, h));
}

const tieneAlgo = (c) => c && !M.vacia(c.m);

/**
 * Reacomoda las capas al cambiar de mecanismo. Devuelve { capas, perdidas }
 * (perdidas = cuántas capas con recorte se quitarían).
 */
export function reacomodar(capas, mec, w, h) {
  let out;
  if (mec === "v") out = [capas[capas.length - 1]];
  else if (mec === "escalon") {
    out = capas.length >= 2 ? [capas[0], capas[capas.length - 1]] : [capaNueva("Fondo", 14, w, h), capas[0]];
  } else {
    out = capas.length >= 2 ? capas.slice(0, 4) : [capaNueva("Fondo", 15, w, h), capas[0]];
  }
  const quedan = new Set(out.map(c => c.id));
  const perdidas = capas.filter(c => !quedan.has(c.id) && tieneAlgo(c)).length;
  const nom = nombres(mec, out.length);
  return { capas: out.map((c, i) => ({ ...c, nombre: c.propio ? c.nombre : nom[i] })), perdidas };
}

/** Renombra según la posición (tras agregar o quitar capas). */
export const renombrar = (capas, mec) => { const nom = nombres(mec, capas.length); return capas.map((c, i) => ({ ...c, nombre: c.propio ? c.nombre : nom[i] })); };

/* ---------- fotos ---------- */

const MAX_TRABAJO = 900, MAX_IMPRESION = 2400;

function lienzoDe(img, max) {
  const iw = img.width, ih = img.height;
  const esc = Math.min(1, max / Math.max(iw, ih));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(iw * esc)); c.height = Math.max(1, Math.round(ih * esc));
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Huella de 8 × 8 tonos de gris: reconoce la misma foto al volver a subirla. */
export function huellaDe(c) {
  const t = document.createElement("canvas");
  t.width = t.height = 8;
  const ctx = t.getContext("2d");
  ctx.drawImage(c, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  let s = "";
  for (let i = 0; i < 64; i++) s += Math.round((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 16).toString(16);
  return s;
}
/** Diferencia media entre dos huellas (0 = iguales, 15 = opuestas). */
export function distanciaHuella(a, b) {
  if (!a || !b || a.length !== b.length) return 99;
  let t = 0;
  for (let i = 0; i < a.length; i++) t += Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16));
  return t / a.length;
}

/** Archivo de imagen → fuente lista para recortar. */
export async function prepararFuente(archivo) {
  if (!archivo || !/^image\//.test(archivo.type)) throw new Error("El archivo no es una imagen.");
  let img;
  try { img = await createImageBitmap(archivo, { imageOrientation: "from-image" }); }
  catch {
    img = await new Promise((ok, mal) => {
      const im = new Image();
      im.onload = () => ok(im); im.onerror = () => mal(new Error("No se pudo leer la imagen."));
      im.src = URL.createObjectURL(archivo);
    });
  }
  const trabajo = lienzoDe(img, MAX_TRABAJO);
  const lienzo = lienzoDe(img, MAX_IMPRESION);
  const px = trabajo.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, trabajo.width, trabajo.height).data;
  return {
    id: uid(), nombre: archivo.name || "foto", w: trabajo.width, h: trabajo.height,
    trabajo, lienzo, px, huella: huellaDe(trabajo)
  };
}

/* ---------- archivo de ajustes ---------- */

/**
 * Estado + fuentes → objeto «solo ajustes» (sin la foto). Solo van las
 * fuentes que se usan (capas, suelo, marcos), en su orden original. Las
 * formas dibujadas guardan su receta (gen) y se rehacen solas al abrir.
 */
export function serializar(e, fuentes) {
  const suelo = e.suelo || null;
  const elementos = e.elementos || [];
  const refs = new Set([...e.capas.map(c => c.fuente), suelo ? suelo.img : null, ...(suelo ? suelo.imgsMarcos || [] : []),
    ...elementos.map(x => x.fuente), ...elementos.map(x => x.debajo)]
    .filter(i => i != null && fuentes[i]));
  const mapa = new Map([...refs].sort((a, b) => a - b).map((i, j) => [i, j]));
  const ref = (i) => (i != null && mapa.has(i) ? mapa.get(i) : null);
  return {
    formato: FORMATO, version: VERSION,
    titulo: e.titulo || "",
    mecanismo: e.mecanismo, hoja: e.hoja,
    cuaderno: e.cuaderno, cuadernoW: e.cuadernoW, cuadernoH: e.cuadernoH,
    angulo: e.angulo, separacion: e.separacion, borde: e.borde,
    impresion: e.impresion, nivel: e.nivel, instrucciones: !!e.instrucciones,
    escena: e.escena || null,
    suelo: suelo ? {
      color: suelo.color, color2: suelo.color2, patron: suelo.patron, marcos: suelo.marcos, estilo: suelo.estilo, colorMarco: suelo.colorMarco,
      img: ref(suelo.img), imgsMarcos: [0, 1, 2, 3].map(i => ref((suelo.imgsMarcos || [])[i]))
    } : null,
    fuentes: [...mapa.keys()].map(i => fuentes[i]).map(f => ({
      id: f.id, nombre: f.nombre, w: f.w, h: f.h, huella: f.huella,
      ...(f.gen ? { gen: { forma: f.gen.forma, c1: f.gen.c1, c2: f.gen.c2, img: !!f.gen.img, ...(f.gen.texto != null ? { texto: f.gen.texto } : {}) } } : {}),
      ...(f.uso ? { uso: f.uso } : {})
    })),
    capas: e.capas.map(c => ({ id: c.id, nombre: c.nombre, propio: !!c.propio, fuente: ref(c.fuente) ?? 0, alto: c.alto, leyenda: c.leyenda || "", leyendaPos: c.leyendaPos || null, mascara: M.aTexto(c.m) })),
    elementos: elementos.map(x => ({
      id: x.id, tipo: x.tipo, nombre: x.nombre, fuente: ref(x.fuente), mascara: x.m ? M.aTexto(x.m) : "",
      x: x.x, y: x.y, alto: x.alto, h: x.h, debajo: ref(x.debajo), texto: x.texto || "", leyenda: x.leyenda || "", leyendaPos: x.leyendaPos || null, color: x.color
    }))
  };
}

const num = (v, def, a, b) => { const n = +v; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : def; };
const color = (v, def) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : def);
/** Posición de la leyenda: [x, y] en fracciones de la pieza, o null (automática). */
const posLeyenda = (v) => (Array.isArray(v) && v.length === 2 && v.every(n => Number.isFinite(+n)) ? [Math.max(0, Math.min(1, +v[0])), Math.max(0, Math.min(1, +v[1]))] : null);
const clave = (v, def) => (typeof v === "string" && /^[a-z_]{2,20}$/.test(v) ? v : def);

/**
 * Objeto leído (archivo o Firestore) → { e, fuentesPedidas } con las máscaras
 * aún en texto; se convierten al subir cada foto (pueden cambiar de tamaño).
 */
export function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de una página pop 3D de Crea+.");
  const base = estadoInicial();
  const mec = ["capas", "v", "escalon"].includes(o.mecanismo) ? o.mecanismo : "v";
  const e = {
    ...base,
    titulo: String(o.titulo || "").slice(0, 120),
    mecanismo: mec,
    hoja: ["carta", "a4", "oficio"].includes(o.hoja) ? o.hoja : "carta",
    cuaderno: ["grande", "pequeno", "mediacarta", "otro"].includes(o.cuaderno) ? o.cuaderno : "grande",
    cuadernoW: num(o.cuadernoW, 20.5, 8, 40), cuadernoH: num(o.cuadernoH, 27.5, 10, 45),
    angulo: num(o.angulo, 70, 45, 85), separacion: num(o.separacion, 2.5, 1, 8), borde: num(o.borde, 3, 0, 10),
    impresion: ["color", "gris", "contorno"].includes(o.impresion) ? o.impresion : "color",
    nivel: num(o.nivel, 1, 0, 2), instrucciones: o.instrucciones !== false,
    escena: o.escena ? clave(o.escena, null) : null,
    suelo: null,
    capas: []
  };
  const fuentes = Array.isArray(o.fuentes) ? o.fuentes.slice(0, 12).map(f => {
    const meta = { id: String(f.id || uid()), nombre: String(f.nombre || "foto").slice(0, 120), w: +f.w || 1, h: +f.h || 1, huella: String(f.huella || "") };
    if (f.gen && typeof f.gen === "object") {
      meta.gen = { forma: clave(f.gen.forma, "montana"), c1: color(f.gen.c1, ""), c2: color(f.gen.c2, ""), img: !!f.gen.img };
      if (f.gen.texto != null) meta.gen.texto = String(f.gen.texto).slice(0, 60);
    }
    if (["suelo", "marco", "solapa", "debajo"].includes(f.uso)) meta.uso = f.uso;
    return meta;
  }) : [];
  const idx = (v) => (v == null || !Number.isInteger(+v) || +v < 0 || +v >= fuentes.length ? null : +v);
  const s = o.suelo;
  if (s && typeof s === "object") {
    e.suelo = {
      color: color(s.color, "#cfe3a5"), color2: color(s.color2, "#9cbf6a"), patron: clave(s.patron, "liso"),
      marcos: [0, 2, 4].includes(+s.marcos) ? +s.marcos : 0, estilo: clave(s.estilo, "simple"), colorMarco: color(s.colorMarco, "#5b4a3d"),
      img: idx(s.img), imgsMarcos: [0, 1, 2, 3].map(i => idx(Array.isArray(s.imgsMarcos) ? s.imgsMarcos[i] : null))
    };
  }
  const capas = (Array.isArray(o.capas) ? o.capas.slice(0, 4) : []).map(c => ({
    id: String(c.id || uid()), nombre: String(c.nombre || "Capa").slice(0, 60), propio: !!c.propio,
    fuente: Math.max(0, Math.min(fuentes.length - 1, +c.fuente || 0)),
    alto: num(c.alto, 10, 1, 40), leyenda: String(c.leyenda || "").slice(0, 80), leyendaPos: posLeyenda(c.leyendaPos), mascara: String(c.mascara || "")
  }));
  const elementos = (Array.isArray(o.elementos) ? o.elementos.slice(0, 40) : []).filter(x => x && TIPOS_ELEMENTO.includes(x.tipo)).map(x => ({
    id: String(x.id || uid()), tipo: x.tipo, nombre: String(x.nombre || "Elemento").slice(0, 60), propio: true,
    fuente: idx(x.fuente), mascara: String(x.mascara || ""),
    x: num(x.x, 10, -5, 100), y: num(x.y, 10, -5, 60), alto: num(x.alto, 6, 1, 40), h: num(x.h, 4.5, 1, 40),
    debajo: idx(x.debajo), texto: String(x.texto || "").slice(0, 400), leyenda: String(x.leyenda || "").slice(0, 80), leyendaPos: posLeyenda(x.leyendaPos), color: color(x.color, "#2f74c0")
  }));
  return { e, fuentes, capas, elementos };
}

/** Elementos en texto → elementos con máscara (si su fuente ya está). */
export function elementosConMascaras(elsTexto, fuentesMeta, fuentes) {
  return (elsTexto || []).map(x => {
    const { mascara, ...resto } = x;
    let m = null;
    const meta = x.fuente != null ? fuentesMeta[x.fuente] : null, f = x.fuente != null ? fuentes[x.fuente] : null;
    if (meta && x.tipo !== "solapa") {
      m = M.deTexto(mascara, meta.w, meta.h);
      if (f && (f.w !== meta.w || f.h !== meta.h)) m = M.reescalar(m, meta.w, meta.h, f.w, f.h);
    }
    return { ...resto, m, ver: 0 };
  });
}

/** Convierte las capas en texto a máscaras, para las fotos ya subidas. */
export function capasConMascaras(capasTexto, fuentesMeta, fuentes) {
  return capasTexto.map(c => {
    const meta = fuentesMeta[c.fuente], f = fuentes[c.fuente];
    let m = M.deTexto(c.mascara, meta.w, meta.h);
    if (f && (f.w !== meta.w || f.h !== meta.h)) m = M.reescalar(m, meta.w, meta.h, f.w, f.h);
    return { id: c.id, nombre: c.nombre, propio: !!c.propio, fuente: c.fuente, alto: c.alto, leyenda: c.leyenda || "", leyendaPos: c.leyendaPos || null, m, ver: 0 };
  });
}
