// estado.js — piezas comunes del estado de una línea de tiempo: fichas,
// imágenes, validación al abrir y archivo (.crea.json / nube).

import { PALETAS, CENTROS, nuevoId, FORMATO, VERSION } from "../giratoria/estado.js?v=20261218";

export { PALETAS, CENTROS, nuevoId, FORMATO, VERSION };

export const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export const hex = (v, d) => (esHex(v) ? v : d);
export const txt = (v, max) => String(v ?? "").slice(0, max);
export const numero = (v, d, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);

/** Ficha nueva con la forma por defecto del diseño. */
export function fichaVacia(i, paleta, forma) {
  return { id: nuevoId(), fecha: "", titulo: "", texto: "", color: PALETAS[paleta].colores[i % 12], centro: "imagen", img: null, forma: { ...forma } };
}

/** Fichas del ejemplo: [fecha, título, texto]. */
export function fichasDe(ejemplo, total, blanco, paleta, forma) {
  return Array.from({ length: total }, (_, i) => {
    const f = fichaVacia(i, paleta, forma);
    const x = ejemplo[i];
    if (!blanco && x) Object.assign(f, { fecha: x[0], titulo: x[1], texto: x[2], centro: x[2] ? "texto" : "imagen" });
    return f;
  });
}

/** Imágenes válidas del archivo (data URL de hasta ~1,5 MB). */
export function limpiarImagenes(o) {
  return (Array.isArray(o.imagenes) ? o.imagenes.slice(0, 30) : [])
    .filter(i => i && typeof i.data === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(i.data) && i.data.length < 1500000)
    .map(i => ({ id: txt(i.id, 30), data: i.data }));
}

/** Forma libre o de biblioteca, con tamaño y posición acotados. */
export function limpiarForma(f, ids, defecto, { escala = [0.3, 1.4], mov = 30 } = {}) {
  f = f && typeof f === "object" ? f : {};
  const tipo = ids.includes(f.tipo) || f.tipo === "propia" ? f.tipo : defecto;
  const o = { tipo, escala: numero(f.escala, 1, escala[0], escala[1]), dx: numero(f.dx, 0, -mov, mov), dy: numero(f.dy, 0, -mov, mov) };
  if (tipo === "propia") {
    const pts = Array.isArray(f.pts) ? f.pts.slice(0, 1000).map(Number).filter(Number.isFinite) : [];
    if (pts.length >= 6 && pts.length % 2 === 0) o.pts = pts.map(v => Math.round(Math.max(-2, Math.min(2, v)) * 1000) / 1000);
    else o.tipo = defecto;
  }
  return o;
}

/** Fichas del archivo, validadas. */
export function limpiarFichas(o, total, paleta, ids, limpiar, forma) {
  const lista = Array.isArray(o.fichas) ? o.fichas.slice(0, total) : [];
  return Array.from({ length: total }, (_, i) => {
    const f = lista[i] && typeof lista[i] === "object" ? lista[i] : null;
    const base = fichaVacia(i, paleta, forma);
    if (!f) return base;
    return {
      id: txt(f.id || base.id, 30), fecha: txt(f.fecha, 40), titulo: txt(f.titulo, 120), texto: txt(f.texto, 1200),
      color: hex(f.color, base.color), centro: ["imagen", "texto", "dibujo"].includes(f.centro) ? f.centro : "imagen",
      img: f.img && ids.has(String(f.img)) ? String(f.img) : null, forma: limpiar(f.forma)
    };
  });
}

/** Archivo: con fotos (ajustes) o sin ninguna (nube). `extra` = ids de imágenes del diseño (portada…). */
export function serializarComun(e, conFotos, campos, extra = []) {
  const usadas = new Set(e.fichas.map(f => f.img).concat(extra).filter(Boolean));
  const o = { formato: FORMATO, version: VERSION, diseno: e.diseno };
  for (const k of campos) o[k] = e[k];
  o.fichas = e.fichas.map(f => ({ ...f, img: conFotos ? f.img : null }));
  o.imagenes = conFotos ? (e.imagenes || []).filter(i => usadas.has(i.id)) : [];
  return o;
}
