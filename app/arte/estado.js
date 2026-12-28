// estado.js — estado de un «Arte con video»: varias imágenes, cada una con su
// tamaño impreso y lo que muestra. La impresión por partes es la de Murales
// Grupales (comoMural). Las fotos y los videos del equipo no van a la nube.

import { HOJAS } from "../hojas3d/popup3d/piezas.js";
import { CONEXIONES, distribuciones, construir, mejorDistribucion } from "../hojas3d/murales/geometria.js?v=20261222";
import { estadoNuevo as muralNuevo, FOTO_BASE } from "../hojas3d/murales/estado.js?v=20261222";
import { contenidoNuevo, contenidoPublico, tieneContenido } from "./contenido.js?v=20261227b";

export const MESA = "imagenes", TIPO = "artevideo", FORMATO = "crea-arte", MAX_PIEZAS = 6;
/** Hojas en que se puede repartir una imagen. */
export const CANTIDADES = [1, 2, 4, 6, 8, 12, 16, 24];

/** Identificador imposible de adivinar: es lo único que protege un enlace. */
export const idLargo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b & 31]).join("");

export const estadoNuevo = () => ({ titulo: "", piezas: [] });
export function piezaNueva({ id, w, h }, nombre) {
  const p = { id: idLargo().slice(0, 8), nombre: String(nombre || "").slice(0, 60), hoja: "carta", conexion: "franja", foto: { img: id, w, h, ajuste: "cubrir", zoom: 1, fx: 0.5, fy: 0.5 }, contenido: contenidoNuevo(), huella: "", claveHuella: "", puntos: 0, guia: 0, mini: "" };
  return { ...p, ...repartir(p, 6) };
}
export const repartir = (p, n) => mejorDistribucion(p, n, p.foto.w / p.foto.h);

/** La imagen como mural, para medirla, dibujarla e imprimirla. */
export const comoMural = (p) => muralNuevo("foto", { hoja: p.hoja, giro: p.giro, cols: p.cols, filas: p.filas, conexion: p.conexion, guia: false, foto: { ...FOTO_BASE, ...p.foto, estilo: "color" } });
export const geoDe = (p) => construir(comoMural(p));
/** Cambia cuando cambia lo que se imprime: entonces la huella se vuelve a calcular. */
export const claveDe = (p) => { const g = geoDe(p), f = p.foto; return [f.img, f.ajuste, f.zoom, f.fx, f.fy, (g.W / g.H).toFixed(3)].join("|"); };

/* ---------- guardar, abrir y compartir ---------- */

export const serializar = (e, imagenes = []) => ({ formato: FORMATO, version: 1, titulo: e.titulo, piezas: e.piezas, imagenes });

const num = (v, d, a, b) => (Number.isFinite(+v) && v != null ? Math.max(a, Math.min(b, +v)) : d), txt = (v, n) => String(v ?? "").slice(0, n);
export function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de un arte con video de Crea+.");
  const piezas = (Array.isArray(o.piezas) ? o.piezas.slice(0, MAX_PIEZAS) : []).map((p) => {
    const f = p.foto || {}, base = contenidoNuevo(), c = p.contenido || {}, de = (tipo) => contenidoPublico({ tipo, [tipo]: c[tipo] || base[tipo] })[tipo];
    const q = {
      id: txt(p.id || idLargo(), 20), nombre: txt(p.nombre, 60), hoja: Object.hasOwn(HOJAS, p.hoja) ? p.hoja : "carta", conexion: Object.hasOwn(CONEXIONES, p.conexion) ? p.conexion : "franja",
      foto: { img: f.img ? txt(f.img, 30) : null, w: num(f.w, 4000, 1, 60000), h: num(f.h, 3000, 1, 60000), ajuste: f.ajuste === "completa" ? "completa" : "cubrir", zoom: num(f.zoom, 1, 1, 4), fx: num(f.fx, 0.5, 0, 1), fy: num(f.fy, 0.5, 0, 1) },
      contenido: { tipo: contenidoPublico(c).tipo, frase: de("frase"), pregunta: de("pregunta"), video: de("video") },
      huella: /^[A-Za-z0-9+/=]*$/.test(p.huella || "") ? txt(p.huella, 400000) : "", claveHuella: txt(p.claveHuella, 200), puntos: num(p.puntos, 0, 0, 1e5), guia: num(p.guia, 0, 0, 1e4),
      mini: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]*$/.test(p.mini || "") ? txt(p.mini, 40000) : ""
    };
    const n = p.cols * p.filas, bien = CANTIDADES.includes(n) && distribuciones(n).some(([a, b]) => a === p.cols && b === p.filas);
    return { ...q, ...(bien ? { cols: p.cols, filas: p.filas, giro: p.giro === "h" ? "h" : "v" } : repartir(q, 6)) };
  });
  const imagenes = (Array.isArray(o.imagenes) ? o.imagenes.slice(0, MAX_PIEZAS) : []).filter(i => i && /^data:image\/(jpeg|png|webp|gif|bmp|avif);base64,/.test(i.data)).map(i => ({ id: txt(i.id, 30), data: i.data }));
  return { e: { titulo: txt(o.titulo, 120), piezas }, imagenes };
}

/** Imágenes listas para el enlace: con huella al día y algo que mostrar. */
export const listas = (e) => e.piezas.filter(p => p.huella && tieneContenido(p.contenido));
/** Documento público arte/{id}: lo que la cámara necesita, sin las fotos originales. */
export function documentoPublico(e, uid, titulo) {
  const ps = listas(e);
  return { duenio: uid, titulo, contenido: JSON.stringify(ps.map(p => { const g = geoDe(p); return { ar: +(g.W / g.H).toFixed(4), contenido: contenidoPublico(p.contenido) }; })), huellas: JSON.stringify(ps.map(p => p.huella)), editado: Date.now() };
}
