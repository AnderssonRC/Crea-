// estado.js — estado de un impreso creativo: crear, reacomodar, guardar y abrir.

import { HOJAS } from "../hojas3d/popup3d/piezas.js";
import { TIPOS, PALETAS, tipoPorId } from "./catalogo.js?v=20261223b";
import { PLANTILLAS, BORDES, FONDOS, JUEGOS, vineta, clonar, idNuevo } from "./comic.js?v=20261223b";
import { TODAS } from "./formas.js?v=20261223b";

export const FORMATO = "crea-impreso", VERSION = 1, MAX_PAGINAS = 12;
export const esComic = (e) => e.tipo === "comic";
/** Título, nombre y curso: en cada hoja de un diagrama y solo en la primera del cómic. */
export const conCabecera = (e, pag) => !esComic(e) || pag === 0;

/** Tamaño de la hoja en mm, según la orientación. */
export function medidas(e) { const h = HOJAS[e.hoja] || HOJAS.carta, a = h.w * 10, b = h.h * 10; return e.giro === "h" ? { w: b, h: a } : { w: a, h: b }; }
/** Espacio útil de la hoja base (mm). */
export function area(e, pag = 0) { const m = medidas(e), y = conCabecera(e, pag) ? (e.datos ? 27 : 21) : 11; return { x: 10, y, w: m.w - 20, h: m.h - y - 12 }; }

export const colorPieza = (e, p) => p.color || PALETAS[e.paleta].colores[(p.c || 0) % 6];

export function estadoNuevo(tipo) {
  const T = tipoPorId(tipo), e = {
    tipo, titulo: "", hoja: "carta", giro: "h", n: T.n ? T.n[2] : 0, paleta: "crea", sinColor: false, pistas: "nombres", base: true, instrucciones: true, datos: true, renglon: 7,
    piezas: [], lineas: [], decos: [], movido: false, sueltos: T.sueltos ? T.sueltos() : [], paginas: [], sep: 4, grosor: 0.8, recortarVinetas: false
  };
  if (esComic(e)) return { ...e, giro: "v", paginas: [{ id: idNuevo("p"), arbol: PLANTILLAS[0].crear() }], sueltos: JUEGOS[0].crear() };
  return generar({ ...e, giro: T.giro ? T.giro(e.n) : "h", paginas: [{ id: idNuevo("p"), pre: "", modelo: true }] });
}

const conPre = (g, pg) => ({
  piezas: g.piezas.map(p => ({ ...p, id: pg.pre + p.id, pag: pg.id })),
  lineas: g.lineas.map(l => ({ ...l, id: pg.pre + l.id, a: pg.pre + l.a, b: pg.pre + l.b })),
  decos: g.decos.map(d => ({ ...d, pag: pg.id }))
});
/** Trazado de todas las páginas que repiten el diagrama (las demás son en blanco). */
function trazarPaginas(e) {
  const T = tipoPorId(e.tipo), a = area(e), gs = e.paginas.filter(p => p.modelo).map(pg => conPre(T.gen(e.n, a), pg));
  return { piezas: gs.flatMap(g => g.piezas), lineas: gs.flatMap(g => g.lineas), decos: gs.flatMap(g => g.decos) };
}

/** Vuelve a trazar el diagrama. Conserva lo escrito y las piezas agregadas a mano. */
export function generar(e, antes = null) {
  const g = trazarPaginas(e), viejas = new Map(e.piezas.map(p => [p.id, p]));
  const piezas = g.piezas.map(p => { const v = viejas.get(p.id); if (!v) return p; const q = { ...p, rotulo: v.propio ? v.rotulo : p.rotulo, texto: v.texto, contenido: v.contenido, modo: v.modo, propio: v.propio }; if (v.color) q.color = v.color; return q; });
  const extra = escalar(e.piezas.filter(p => p.id[0] === "x"), antes || area(e), area(e));
  const todas = [...piezas, ...extra], hay = new Set(todas.map(p => p.id));
  return { ...e, piezas: todas, lineas: [...g.lineas, ...e.lineas.filter(l => l.id[0] === "x" && hay.has(l.a) && hay.has(l.b))], decos: g.decos, movido: false };
}

/* ---------- páginas ---------- */

const insertar = (l, i, x) => [...l.slice(0, i + 1), x, ...l.slice(i + 1)];
/** Página nueva después de `i`. En el cómic repite la distribución; en un diagrama, el diagrama (o queda en blanco). */
export function agregarPagina(e, i, blanca = false) {
  if (e.paginas.length >= MAX_PAGINAS) return e;
  const id = idNuevo("p");
  if (esComic(e)) return { ...e, paginas: insertar(e.paginas, i, { id, arbol: limpio(e.paginas[i].arbol) }) };
  const pg = { id, pre: id + "~", modelo: !blanca && e.tipo !== "libre" }, n = { ...e, paginas: insertar(e.paginas, i, pg) };
  if (!pg.modelo) return n;
  const g = conPre(tipoPorId(e.tipo).gen(e.n, area(e)), pg);
  return { ...n, piezas: [...e.piezas, ...g.piezas], lineas: [...e.lineas, ...g.lineas], decos: [...e.decos, ...g.decos] };
}
/** Las mismas viñetas, sin fondos, narraciones ni guías. */
const limpio = (n) => (n.d ? { ...n, a: limpio(n.a), b: limpio(n.b) } : vineta());

export function duplicarPagina(e, i) {
  if (e.paginas.length >= MAX_PAGINAS) return e;
  const v = e.paginas[i], id = idNuevo("p");
  if (esComic(e)) return { ...e, paginas: insertar(e.paginas, i, { id, arbol: clonar(v.arbol) }) };
  const pg = { ...v, id, pre: id + "~" }, nuevo = new Map(), suyas = e.piezas.filter(p => p.pag === v.id);
  for (const p of suyas) nuevo.set(p.id, p.id[0] === "x" ? idNuevo("x") : pg.pre + p.id.slice(v.pre.length));
  return {
    ...e, paginas: insertar(e.paginas, i, pg), piezas: [...e.piezas, ...suyas.map(p => ({ ...p, id: nuevo.get(p.id), pag: id }))],
    lineas: [...e.lineas, ...e.lineas.filter(l => nuevo.has(l.a) && nuevo.has(l.b)).map(l => ({ ...l, a: nuevo.get(l.a), b: nuevo.get(l.b), id: l.id[0] === "x" ? idNuevo("x") : pg.pre + l.id.slice(v.pre.length) }))],
    decos: [...e.decos, ...e.decos.filter(d => d.pag === v.id).map(d => ({ ...d, pag: id }))]
  };
}
export function quitarPagina(e, i) {
  if (e.paginas.length < 2) return e;
  const id = e.paginas[i].id, n = { ...e, paginas: e.paginas.filter((_, j) => j !== i) };
  if (esComic(e)) return n;
  const piezas = e.piezas.filter(p => p.pag !== id), hay = new Set(piezas.map(p => p.id));
  return { ...n, piezas, lineas: e.lineas.filter(l => hay.has(l.a) && hay.has(l.b)), decos: e.decos.filter(d => d.pag !== id) };
}
export function moverPagina(e, i, d) {
  const j = i + d; if (j < 0 || j >= e.paginas.length) return e;
  const l = e.paginas.slice(); [l[i], l[j]] = [l[j], l[i]]; return { ...e, paginas: l };
}

/** Mejor sitio libre para una pieza de w × h en una página, cerca de un punto. */
export function sitioLibre(e, pag, w, h, cerca = null) {
  const a = area(e), otras = e.piezas.filter(p => p.pag === pag), c = cerca || { x: a.x + a.w / 2, y: a.y + a.h / 2 }, S = 5;
  let mejor = { x: c.x, y: c.y }, costo = Infinity;
  for (let y = a.y + h / 2; y <= a.y + a.h - h / 2 + 0.1; y += 6) for (let x = a.x + w / 2; x <= a.x + a.w - w / 2 + 0.1; x += 6) {
    let k = Math.hypot(x - c.x, (y - c.y) * 1.2);
    for (const p of otras) {
      const t = p.rot * Math.PI / 180, co = Math.abs(Math.cos(t)), se = Math.abs(Math.sin(t)), pw = p.w * co + p.h * se, ph = p.w * se + p.h * co;
      const dx = (w + pw) / 2 + S - Math.abs(x - p.x), dy = (h + ph) / 2 + S - Math.abs(y - p.y); if (dx > 0 && dy > 0) k += 60 + dx * dy;
    }
    if (k < costo) { costo = k; mejor = { x: Math.round(x), y: Math.round(y) }; }
  }
  return mejor;
}
function escalar(piezas, a, b) {
  const s = Math.min(b.w / a.w, b.h / a.h, 1);
  return piezas.map(p => ({ ...p, x: b.x + (p.x - a.x) / a.w * b.w, y: b.y + (p.y - a.y) / a.h * b.h, w: p.w * s, h: p.h * s }));
}

/** Cambia hoja, orientación, cantidad o encabezado y acomoda el contenido. */
export function reconfigurar(e, cambios) {
  const n = { ...e, ...cambios }, T = tipoPorId(e.tipo);
  if (esComic(e)) return n;
  if (T.giro && cambios.n) n.giro = T.giro(n.n);
  if (e.movido && cambios.n === undefined && (e.tipo === "libre" || !e.decos.length)) return { ...n, piezas: escalar(e.piezas, area(e), area(n)) };
  return generar(n, area(e));
}

/* ---------- guardar y abrir ---------- */

export const serializar = (e) => ({ formato: FORMATO, version: VERSION, ...e });
export const claseDe = (e) => (esComic(e) ? "comic" : "diagrama");

const num = (v, d, a, b) => (v != null && Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
const uno = (v, lista, d) => (lista.includes(v) ? v : d);
const txt = (v, n) => String(v == null ? "" : v).slice(0, n);
const hex = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
const forma = (v) => (TODAS.has(v) ? v : "redondo");

function pieza(p) {
  if (!p || typeof p !== "object" || !p.id) return null;
  const q = { id: txt(p.id, 40), pag: txt(p.pag, 30), forma: forma(p.forma), x: num(p.x, 100, -50, 450), y: num(p.y, 100, -50, 450), w: num(p.w, 50, 8, 330), h: num(p.h, 30, 6, 330), rot: num(p.rot, 0, -360, 360), lado: p.lado === -1 ? -1 : 1, rotulo: txt(p.rotulo, 120), texto: txt(p.texto, 600), contenido: uno(p.contenido, ["renglones", "dibujo", "blanco"], "renglones"), modo: p.modo === "fijo" ? "fijo" : "recortar", c: Math.round(num(p.c, 0, 0, 50)), propio: !!p.propio };
  if (hex(p.color)) q.color = p.color;
  if (p.tr != null) q.tr = num(p.tr, 0, 0, 1);
  for (const k of ["enlace", "corto", "encima"]) if (p[k]) q[k] = true;
  return q;
}
function suelto(s) {
  if (!s || typeof s !== "object") return null;
  const q = { id: txt(s.id || idNuevo("s"), 30), clase: uno(s.clase, ["globo", "ono", "simbolo", "palabra"], "globo"), forma: forma(s.forma), w: num(s.w, 50, 8, 180), h: num(s.h, 30, 6, 180), color: hex(s.color) || "#ffffff", texto: txt(s.texto, 200), lado: s.lado === -1 ? -1 : 1, cant: Math.round(num(s.cant, 1, 1, 40)) };
  if (hex(s.tinta)) q.tinta = s.tinta;
  return q;
}
function arbol(n, prof = 0) {
  if (!n || typeof n !== "object" || prof > 14) return vineta();
  if (n.d === "c" || n.d === "f") return { d: n.d, t: num(n.t, 0.5, 0.05, 0.95), s: num(n.s, 0, -0.4, 0.4), a: arbol(n.a, prof + 1), b: arbol(n.b, prof + 1) };
  return { id: txt(n.id || idNuevo("v"), 30), borde: uno(n.borde, Object.keys(BORDES), "normal"), fondo: uno(n.fondo, Object.keys(FONDOS), "blanco"), narr: uno(n.narr, ["", "arriba", "abajo"], ""), guia: txt(n.guia, 160) };
}

/** Valida lo leído. Los dibujos fijos no se leen del archivo: se vuelven a trazar. */
export function deserializar(o) {
  if (!o || o.formato !== FORMATO || !TIPOS.some(t => t.id === o.tipo)) throw new Error("Este archivo no es un impreso creativo de Crea+.");
  const T = tipoPorId(o.tipo), e = estadoNuevo(o.tipo), lista = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  Object.assign(e, {
    titulo: txt(o.titulo, 120), hoja: uno(o.hoja, Object.keys(HOJAS), "carta"), giro: o.giro === "v" ? "v" : "h", paleta: uno(o.paleta, Object.keys(PALETAS), "crea"), sinColor: !!o.sinColor, pistas: uno(o.pistas, ["nombres", "contornos", "nada"], "nombres"),
    base: o.base !== false, instrucciones: o.instrucciones !== false, datos: o.datos !== false, renglon: num(o.renglon, 7, 5, 12), movido: !!o.movido, sueltos: lista(o.sueltos, 80).map(suelto).filter(Boolean),
    sep: num(o.sep, 4, 0, 12), grosor: num(o.grosor, 0.8, 0.2, 2.5), recortarVinetas: !!o.recortarVinetas
  });
  if (esComic(e)) {
    const ps = lista(o.paginas, MAX_PAGINAS).map(p => ({ id: idNuevo("p"), arbol: arbol(p && p.arbol) }));
    if (ps.length) e.paginas = ps;
    return e;
  }
  if (T.n) e.n = Math.round(num(o.n, T.n[2], T.n[0], T.n[1]));
  // Los guardados antes de haber páginas tienen una sola: la primera.
  const pgs = lista(o.paginas, MAX_PAGINAS).filter(p => p && p.id).map(p => ({ id: txt(p.id, 30), pre: txt(p.pre, 31), modelo: !!p.modelo }));
  if (pgs.length) e.paginas = pgs;
  const ids = new Set(e.paginas.map(p => p.id));
  e.decos = trazarPaginas(e).decos;
  e.piezas = lista(o.piezas, 500).map(pieza).filter(Boolean).map(p => (ids.has(p.pag) ? p : { ...p, pag: e.paginas[0].id }));
  const hay = new Set(e.piezas.map(p => p.id));
  e.lineas = lista(o.lineas, 900).filter(l => l && hay.has(l.a) && hay.has(l.b)).map(l => ({ id: txt(l.id, 100), a: l.a, b: l.b, estilo: uno(l.estilo, ["linea", "flecha", "doble", "rama", "arco", "codo", "puntos"], "linea") }));
  return e;
}
