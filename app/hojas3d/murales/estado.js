// estado.js — estado de un mural, cambios de tamaño, archivo de ajustes y validación.
//
// Las fotos viven en este equipo: no van a Firestore; el archivo .crea.json sí las lleva.

import { nuevoId, FUENTES, FORMAS, LINEAS, ZONAS, BORDES_FOTO, ALINEAR, PATRONES } from "../baules/arte.js?v=20261218";
import { HOJAS } from "../popup3d/piezas.js";
import { construir, distribuciones, parteEn, anillosDe, CONEXIONES, CANTIDADES } from "./geometria.js?v=20261222";
import { ESTILOS_FOTO } from "./foto.js?v=20261222";
import { ESTILOS_DISENO, PALETAS, DISENOS, disenoPorId, itemsDeDiseno, Z } from "./disenos.js?v=20261222";

export const FORMATO = "crea-mural", VERSION = 1;
export const FOTO_BASE = { img: null, w: 4000, h: 3000, estilo: "color", ajuste: "cubrir", zoom: 1, fx: 0.5, fy: 0.5, detalle: 0.5, grosor: 0.4, colores: 10, intensidad: 0.28, mejorar: true };
const FONDO = { color: "#ffffff", color2: "#e9d8bf", patron: "liso" };

export function estadoNuevo(base, extra = {}) {
  return {
    titulo: "", hoja: "carta", giro: "v", cols: 4, filas: 2, forma: "recta", anillos: null, conexion: "franja", calidad: 300, guia: true,
    base, foto: { ...FOTO_BASE }, diseno: { id: "arbol", estilo: "colorear", paleta: "crea", grosor: 1, n: 0 }, fondo: { ...FONDO },
    items: [], tocado: false, hojas: [], ...extra
  };
}

/** Cambia hojas, tamaño, orientación o conexión y acomoda lo que ya había. */
export function redimensionar(e, cambios) {
  const a = construir(e), n = { ...e, ...cambios }, b = construir(n);
  if (n.base === "diseno" && !e.tocado) return { ...n, items: itemsDeDiseno(n, b) };
  const s = Math.min(b.W / a.W, b.H / a.H), forma = (g) => (g.forma === "circulo" ? "o" + g.anillos.join("+") : g.cols + "x" + g.filas), ig = forma(a) === forma(b), redondo = a.forma === "circulo" || b.forma === "circulo";
  const esc = (v) => (v == null ? v : v * s);
  // Si el diseño se rehace con otra cuadrícula, sus textos y recuadros van al lugar
  // nuevo y conservan lo escrito. Lo que el docente movió o agregó solo se escala.
  const antes = n.base === "diseno" && !ig ? itemsDeDiseno(e, a) : [], despues = antes.length ? itemsDeDiseno(n, b) : [];
  const usados = new Set(), origen = (it) => { const j = antes.findIndex((q, i) => !usados.has(i) && q.tipo === it.tipo && Math.abs(q.x - it.x) < 1e-6 && Math.abs(q.y - it.y) < 1e-6 && (q.w || 0) === (it.w || 0)); if (j >= 0) usados.add(j); return j; };
  n.items = e.items.map(it => {
    const j = antes.length ? origen(it) : -1;
    if (j >= 0) {
      const q = antes[j], z = despues[j]; if (!z) return null;
      if (z.tipo === it.tipo) { const c = {}; for (const k of Object.keys(it)) if (!["id", "x", "y", "w", "h", "rot"].includes(k) && it[k] !== q[k]) c[k] = it[k]; return { ...z, ...c, id: it.id }; }
    }
    const m = /^c-(\d+)$/.exec(it.id);
    if (m && !ig) { const p = b.partes[+m[1]]; return p ? { ...it, x: p.zona.x / b.W, y: p.zona.y / b.H, ...(redondo ? { w: p.zona.w, h: p.zona.h, rot: p.zona.rot } : { w: Math.min(it.w, b.pw * 0.84), h: Math.min(it.h, b.ph * 0.84) }) } : null; }
    return { ...it, ...(it.w != null ? { w: esc(it.w) } : {}), ...(it.h != null ? { h: esc(it.h) } : {}), ...(it.tam != null ? { tam: it.tipo === "zona" ? Math.max(0.45, Math.min(1.2, esc(it.tam))) : esc(it.tam) } : {}) };
  }).filter(Boolean);
  if (despues.length > antes.length) n.items.push(...despues.slice(antes.length));
  return n;
}

/** El recuadro de actividad que ya tiene una hoja: el suyo o el que trae el diseño. */
export const consignaEn = (e, geo, i) => { return e.items.find(it => it.id === "c-" + i) || e.items.find(it => it.tipo === "zona" && !/^c-/.test(it.id) && parteEn(geo, it.x * geo.W, it.y * geo.H) === i) || null; };

/** Actividad propia de una hoja (la consigna de quien la trabaja). */
export const consignaDe = (geo, i, zona = "escribir", texto = "") => { const q = geo.partes[i].zona; return { ...Z(geo, q.x, q.y, q.w, q.h, zona, texto), rot: q.rot, id: "c-" + i }; };

/* ---------- guardar y abrir ---------- */

export function imagenesUsadas(e) {
  const s = new Set(e.items.filter(it => it.tipo === "imagen" && it.img).map(it => it.img));
  if (e.base === "foto" && e.foto.img) s.add(e.foto.img);
  return s;
}
export function serializar(e, imagenes = []) {
  const { titulo, hoja, giro, cols, filas, forma, anillos, conexion, calidad, guia, base, foto, diseno, fondo, items, tocado } = e;
  return { formato: FORMATO, version: VERSION, titulo, hoja, giro, cols, filas, forma, anillos, conexion, calidad, guia, base, foto, diseno, fondo, items, tocado, hojas: e.hojas.slice(0, cols * filas), imagenes };
}

const num = (v, d, a, b) => (v != null && Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const hex = (v, d) => (esHex(v) ? v : d);
const de = (obj, v, d) => (typeof v === "string" && Object.hasOwn(obj, v) ? v : d);

function limpiarItem(it) {
  if (!it || !["imagen", "texto", "linea", "forma", "zona"].includes(it.tipo)) return null;
  const o = { id: String(it.id || nuevoId()).slice(0, 30), tipo: it.tipo, x: num(it.x, 0.5, -1, 2), y: num(it.y, 0.5, -1, 2), rot: num(it.rot, 0, -360, 360) }, M = 800;
  if (it.opacidad != null) o.opacidad = num(it.opacidad, 1, 0.05, 1);
  if (it.tipo === "imagen") Object.assign(o, { w: num(it.w, 12, 0.5, M), h: num(it.h, 12, 0.5, M), img: it.img ? String(it.img).slice(0, 30) : null, borde: de(BORDES_FOTO, it.borde, "ninguno"), fx: num(it.fx, 0.5, 0, 1), fy: num(it.fy, 0.5, 0, 1) });
  if (it.tipo === "texto") Object.assign(o, { texto: String(it.texto || "").slice(0, 600), tam: num(it.tam, 2, 0.2, 60), fuente: de(FUENTES, it.fuente, "fraunces"), color: hex(it.color, "#2a1d14"), negrita: !!it.negrita, ...(esHex(it.contorno) ? { contorno: it.contorno } : {}), espaciado: num(it.espaciado, 0, -0.1, 1.5), interlineado: num(it.interlineado, 1.25, 0.7, 3.5), alinear: de(ALINEAR, it.alinear, "centro") });
  if (it.tipo === "linea") Object.assign(o, { w: num(it.w, 20, 0.5, M), estilo: de(LINEAS, it.estilo, "continua"), grosor: num(it.grosor, 0.2, 0.02, 5), color: hex(it.color, "#3b2f2a") });
  if (it.tipo === "forma") Object.assign(o, { w: num(it.w, 8, 0.3, M), h: num(it.h, 8, 0.3, M), forma: de(FORMAS, it.forma, "rect"), color: hex(it.color, "#e0b84a"), ...(esHex(it.borde) ? { borde: it.borde } : {}), ...(it.sinRelleno ? { sinRelleno: true } : {}) });
  if (it.tipo === "zona") Object.assign(o, { w: num(it.w, 15, 1, M), h: num(it.h, 12, 1, M), zona: de(ZONAS, it.zona, "escribir"), texto: String(it.texto ?? "").slice(0, 400), tam: num(it.tam, 0.8, 0.2, 5), renglon: num(it.renglon, 1.1, 0.4, 5), color: hex(it.color, "#5a4636"), ...(it.fondo === false ? { fondo: false } : {}) });
  return o;
}

/** Valida lo leído. Devuelve { e, imagenes: [{ id, data }] }. */
export function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de un mural de Crea+.");
  const n = CANTIDADES.includes(o.cols * o.filas) && distribuciones(o.cols * o.filas).some(([c, f]) => c === o.cols && f === o.filas), f = o.foto || {}, d = o.diseno || {}, q = o.fondo || {};
  const e = estadoNuevo(["foto", "diseno", "libre"].includes(o.base) ? o.base : "libre", {
    titulo: String(o.titulo || "").slice(0, 120), hoja: de(HOJAS, o.hoja, "carta"), giro: o.giro === "h" ? "h" : "v", cols: n ? o.cols : 4, filas: n ? o.filas : 2,
    forma: o.forma === "circulo" ? "circulo" : "recta", conexion: de(CONEXIONES, o.conexion, "franja"), calidad: o.calidad === 200 ? 200 : 300, guia: o.guia !== false, tocado: !!o.tocado,
    foto: { img: f.img ? String(f.img).slice(0, 30) : null, w: num(f.w, 4000, 1, 60000), h: num(f.h, 3000, 1, 60000), estilo: de(ESTILOS_FOTO, f.estilo, "color"), ajuste: f.ajuste === "completa" ? "completa" : "cubrir", zoom: num(f.zoom, 1, 1, 4), fx: num(f.fx, 0.5, 0, 1), fy: num(f.fy, 0.5, 0, 1), detalle: num(f.detalle, 0.5, 0, 1), grosor: num(f.grosor, 0.4, 0, 1), colores: Math.round(num(f.colores, 10, 4, 20)), intensidad: num(f.intensidad, 0.28, 0.08, 0.7), mejorar: f.mejorar !== false, ...(esHex(f.tinta) ? { tinta: f.tinta } : {}) },
    diseno: { id: DISENOS.some(x => x.id === d.id) ? d.id : disenoPorId().id, estilo: de(ESTILOS_DISENO, d.estilo, "colorear"), paleta: de(PALETAS, d.paleta, "crea"), grosor: num(d.grosor, 1, 0.4, 2.5), n: num(d.n, 0, 0, 40) },
    fondo: { color: hex(q.color, FONDO.color), color2: hex(q.color2, FONDO.color2), patron: de(PATRONES, q.patron, "liso") },
    items: (Array.isArray(o.items) ? o.items.slice(0, 300) : []).map(limpiarItem).filter(Boolean),
    hojas: Array.from({ length: 24 }, (_, i) => { const h = (Array.isArray(o.hojas) && o.hojas[i]) || {}; return { nombre: String(h.nombre || "").slice(0, 60), vacia: !!h.vacia }; })
  });
  if (e.forma === "circulo") e.anillos = anillosDe({ ...e, anillos: o.anillos });
  const imagenes = (Array.isArray(o.imagenes) ? o.imagenes.slice(0, 60) : []).filter(i => i && typeof i.data === "string" && /^data:image\/(jpeg|png|webp|gif|bmp|avif);base64,/.test(i.data)).map(i => ({ id: String(i.id).slice(0, 30), data: i.data }));
  return { e, imagenes };
}
