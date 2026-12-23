// estado.js — «Línea de tiempo giratoria»: estado de edición, ejemplo,
// paletas y archivo (guardar / abrir con validación).

import { N_MIN, N_MAX, FORMAS } from "./geometria.js?v=20261218";

export const FORMATO = "crea-linea-tiempo", VERSION = 1;
export const CENTROS = [["imagen", "Foto"], ["texto", "Texto"], ["dibujo", "Para dibujar"]];

export const PALETAS = {
  calida: { nombre: "Cálida", colores: ["#f6c453", "#f29e4c", "#e76f51", "#e9a3a0", "#8ab17d", "#5fa8a0", "#6d9dc5", "#b392ac", "#d4a373", "#f4a261", "#90be6d", "#c08497"] },
  pastel: { nombre: "Pastel", colores: ["#ffe5a3", "#ffd0b0", "#ffc4c4", "#f5c6e8", "#dcc8f5", "#c6d6f7", "#bfe6ee", "#c8ecd2", "#e6f2b8", "#f7ddb0", "#f2c9c0", "#d8d0e8"] },
  tierra: { nombre: "Tierra", colores: ["#c8a27a", "#a9744f", "#d9b48f", "#8c6a4f", "#b5885c", "#e3c9a8", "#9a7b5b", "#c99b6d", "#7f5d43", "#dcb98f", "#a68463", "#bf9370"] },
  viva: { nombre: "Viva", colores: ["#ffb703", "#fb8500", "#e63946", "#d6336c", "#7b2cbf", "#3a86ff", "#06aed5", "#2a9d8f", "#55a630", "#f4a261", "#ef476f", "#118ab2"] },
  blanco: { nombre: "Blanco", colores: Array(12).fill("#ffffff") }
};

const EJEMPLO = {
  titulo: "Así nos comunicamos: una historia",
  tema: "La comunicación",
  fichas: [
    ["3200 a. C.", "Escritura cuneiforme", "En Mesopotamia se escribe con marcas en forma de cuña sobre tablillas de arcilla."],
    ["1450", "Imprenta de tipos móviles", "Gutenberg imprime libros con letras de metal que se pueden mover y volver a usar."],
    ["1837", "Telégrafo eléctrico", "Los mensajes viajan por cables, letra por letra, con puntos y rayas."],
    ["1876", "Teléfono", "Por primera vez la voz viaja por un cable de un lugar a otro."],
    ["1895", "Radio", "Marconi envía señales sin cables, a través del aire."],
    ["1927", "Televisión", "Se envían imágenes en movimiento a distancia."],
    ["1969", "Nace ARPANET", "Se conectan los primeros computadores en red: el comienzo de internet."],
    ["1991", "World Wide Web", "Las páginas web empiezan a llegar a todo el mundo."],
    ["2007", "Teléfono inteligente", "La pantalla táctil pone internet en el bolsillo."],
    ["Hoy", "Tu turno", "¿Cómo te comunicas tú con tu familia y tus amigos?"],
    ["", "", ""],
    ["", "", ""]
  ]
};

export const nuevoId = () => Math.random().toString(36).slice(2, 9);

export function fichaVacia(i, paleta = "calida") {
  return { id: nuevoId(), fecha: "", titulo: "", texto: "", color: PALETAS[paleta].colores[i % 12], centro: "imagen", img: null, forma: { tipo: "estandar", escala: 1, dy: 0 } };
}

/** Estado nuevo: con el ejemplo o en blanco. */
export function estadoNuevo({ blanco = false, previo = null } = {}) {
  const fichas = Array.from({ length: N_MAX }, (_, i) => {
    const f = fichaVacia(i);
    if (!blanco) { const [fecha, titulo, texto] = EJEMPLO.fichas[i]; Object.assign(f, { fecha, titulo, texto, centro: texto ? "texto" : "imagen" }); }
    return f;
  });
  return {
    diseno: "giratoria",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    tema: blanco ? "" : EJEMPLO.tema,
    n: 8,
    colorBase: "#f6efe4", colorTapa: "#c2621f", colorTitulo: "",
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas, imagenes: previo ? previo.imagenes || [] : []
  };
}

/** Para el archivo de ajustes van las fotos que se usan; para la nube, ninguna. */
export function serializar(e, conFotos = true) {
  const usadas = new Set(e.fichas.map(f => f.img).filter(Boolean));
  return {
    formato: FORMATO, version: VERSION, diseno: e.diseno,
    titulo: e.titulo || "", tema: e.tema || "", n: e.n,
    colorBase: e.colorBase, colorTapa: e.colorTapa, colorTitulo: e.colorTitulo || "",
    paleta: e.paleta, sinColor: !!e.sinColor, instrucciones: !!e.instrucciones,
    fichas: e.fichas.map(f => ({ ...f, img: conFotos ? f.img : null })),
    imagenes: conFotos ? (e.imagenes || []).filter(i => usadas.has(i.id)) : []
  };
}

const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const hex = (v, d) => (esHex(v) ? v : d);
const txt = (v, max) => String(v ?? "").slice(0, max);
const num = (v, d, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);

function limpiarForma(f) {
  f = f && typeof f === "object" ? f : {};
  const tipo = FORMAS.some(x => x.id === f.tipo) || f.tipo === "propia" ? f.tipo : "estandar";
  const o = { tipo, escala: num(f.escala, 1, 0.5, 1.4), dy: num(f.dy, 0, -30, 30) };
  if (tipo === "propia") {
    const pts = Array.isArray(f.pts) ? f.pts.slice(0, 1000).map(Number).filter(Number.isFinite) : [];
    if (pts.length >= 6 && pts.length % 2 === 0) o.pts = pts.map(v => Math.round(Math.max(-2, Math.min(2, v)) * 1000) / 1000);
    else { o.tipo = "estandar"; }
  }
  return o;
}

export function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = (Array.isArray(o.imagenes) ? o.imagenes.slice(0, 24) : [])
    .filter(i => i && typeof i.data === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(i.data) && i.data.length < 1500000)
    .map(i => ({ id: txt(i.id, 30), data: i.data }));
  const ids = new Set(imagenes.map(i => i.id));
  const lista = Array.isArray(o.fichas) ? o.fichas.slice(0, N_MAX) : [];
  const paleta = PALETAS[o.paleta] ? o.paleta : "calida";
  const fichas = Array.from({ length: N_MAX }, (_, i) => {
    const f = lista[i] && typeof lista[i] === "object" ? lista[i] : null;
    const base = fichaVacia(i, paleta);
    if (!f) return base;
    return {
      id: txt(f.id || base.id, 30), fecha: txt(f.fecha, 40), titulo: txt(f.titulo, 120), texto: txt(f.texto, 1200),
      color: hex(f.color, base.color), centro: ["imagen", "texto", "dibujo"].includes(f.centro) ? f.centro : "imagen",
      img: f.img && ids.has(String(f.img)) ? String(f.img) : null, forma: limpiarForma(f.forma)
    };
  });
  return {
    diseno: "giratoria",
    titulo: txt(o.titulo, 120), tema: txt(o.tema, 80), n: Math.round(num(o.n, 8, N_MIN, N_MAX)),
    colorBase: hex(o.colorBase, "#f6efe4"), colorTapa: hex(o.colorTapa, "#c2621f"), colorTitulo: esHex(o.colorTitulo) ? o.colorTitulo : "",
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas, imagenes
  };
}
