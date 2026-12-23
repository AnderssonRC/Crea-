// arte.js — «Torre del tiempo»: dibujo de las piezas (editor, 3D e
// impresión) y hojas del PDF (carta al 100 %).
//
// «Vista de frente» de una celda: cuadro a × a visto desde quien mira (x a la
// derecha, y hacia abajo); la ventana va centrada en (a/2, a/2). En la pieza
// impresa el panel de frente queda girado 180° (la pestaña 1 es su borde de
// abajo) y la celda izquierda de la torre es la mitad derecha de la pieza.

import { D, MARCO, CUBIERTA, region } from "./geometria.js?v=20261218";
import { cajaDe, recortarConvexo, centroide } from "../comun/formas.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

export const PORTADA = { w: 127, h: 146 };
export const FORRO = CUBIERTA.forro[0];                 // 140
export const TAPA = { w: CUBIERTA.tapas[0], h: CUBIERTA.tapas[1] };   // 149 × 150
export const LOMO = { w: CUBIERTA.lomo[0], h: CUBIERTA.lomo[1] };     // 40 × 150
export const ZONA_TITULO = { x: 5, y: 97, w: 68, h: 36 };   // en B3
export const ZONA_TEXTO = { x: 67, y: 97, w: 68, h: 36 };   // en B4
const DESDE_LOMO = CUBIERTA.forro_desde_lomo;              // 5

const colorCaja = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const fondoTarjeta = (color) => P.mezclar(color, "#ffffff", 0.78);

/* ---------- zonas de la vista de frente ---------- */

/** Ventana (vista de frente) y bandas: { ventana, fecha (bajo la ventana), titulo (dentro) }. */
export function zonasFrente(geo, i) {
  const h = geo.hechos[i], a = h.a;
  const ventana = h.ventana.map(([x, y]) => [x + a / 2, y + a / 2]);
  const c = cajaDe(ventana), y0 = Math.max(c.y1 + 1.2, a - MARCO + 1), y1 = a - 1.4;
  const fecha = y1 - y0 >= 3 ? { x: 3, y: y0, w: a - 6, h: y1 - y0 } : null;
  const { titulo } = P.bandasHecho(ventana, { fecha: false, tam: a / 70 });
  return { ventana, fecha, titulo };
}

/**
 * Panel de frente de la celda del hecho i (vista de frente, mm). modo:
 * "editor" (guías y lo que se ve por la ventana), "mini" (sin guías),
 * "3d" (la ventana es un hueco) u "hoja" (corte de la ventana).
 */
export function pintarFrente(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i], a = h.a, d = e.fichas[i] || {};
  const color = P.colorDe(e, modo, colorCaja(e, i)), tinta = P.tintaDe(e, modo, color);
  const z = zonasFrente(geo, i);
  ctx.save();
  if (modo !== "hoja") { ctx.fillStyle = color; ctx.fillRect(0, 0, a, a); }
  if (!(modo === "hoja" && e.sinColor)) {
    ctx.strokeStyle = P.luz(color) > 0.33 ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.2)"; ctx.lineWidth = 0.8;
    ctx.strokeRect(1.6, 1.6, a - 3.2, a - 3.2);
  }
  if (modo === "editor" || modo === "mini") {
    const fondo = fondoTarjeta(colorCaja(e, i));
    ctx.save(); ctx.beginPath(); P.trazar(ctx, z.ventana); ctx.clip();
    ctx.fillStyle = fondo; ctx.fillRect(0, 0, a, a);
    ctx.restore();
    P.pintarHecho(ctx, z.ventana, d, imgs, { tinta: P.tintaSobre(fondo), color: fondo, modo, fecha: false, tam: a / 70 });
    ctx.save(); ctx.beginPath(); P.trazar(ctx, z.ventana); ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 0.5; ctx.stroke(); ctx.restore();
  }
  if (z.fecha) {
    if (String(d.fecha || "").trim()) P.textoEnCaja(ctx, d.fecha, z.fecha, { max: Math.min(7, z.fecha.h * 0.8), min: 2, fuente: P.F_TITULO, peso: 700, lineas: 1, color: tinta });
    else if (modo === "editor") P.textoEnCaja(ctx, "Fecha", z.fecha, { max: 4.5, min: 2, fuente: P.F_TITULO, peso: 600, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "editor") {
    ctx.save(); ctx.strokeStyle = "rgba(194,98,31,0.6)"; ctx.lineWidth = 0.3; ctx.setLineDash([2.5, 1.5]);
    ctx.strokeRect(MARCO, MARCO, a - 2 * MARCO, a - 2 * MARCO); ctx.restore();
    P.guia(ctx, () => { if (z.fecha) ctx.rect(z.fecha.x, z.fecha.y, z.fecha.w, z.fecha.h); if (z.titulo) ctx.rect(z.titulo.x, z.titulo.y, z.titulo.w, z.titulo.h); });
  }
  if (modo === "hoja") P.corte(ctx, () => P.trazar(ctx, z.ventana));
  ctx.restore();
}

/** Tarjeta del hecho i (cuadro a − 4), la que va pegada por dentro del panel de atrás. */
export function pintarTarjeta(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i], a = h.a, t = h.tarjeta, d = e.fichas[i] || {};
  const fondo = P.colorDe(e, modo, fondoTarjeta(colorCaja(e, i))), tinta = P.tintaDe(e, modo, fondo);
  const vent = h.ventana.map(([x, y]) => [x + a / 2 - 2, y + a / 2 - 2]);
  ctx.save();
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, t, t);
  P.pintarHecho(ctx, vent, d, imgs, { tinta, color: fondo, modo: modo === "hoja" ? "hoja" : "3d", fecha: false, tam: a / 70 });
  if (modo === "hoja") {
    P.texto(ctx, "Hecho " + (i + 1) + " · " + h.id + " · se pega por dentro, atrás", t / 2, Math.min(4, (t - (a - 20)) / 4 + 1), Math.min(2.2, t / 20), { peso: 700, color: "#8a7666" });
    P.corte(ctx, () => ctx.rect(0, 0, t, t));
  }
  ctx.restore();
}

/* ---------- cubierta ---------- */

/** Huella del piso 1 en el forro (lado −1 = B3 izquierdo, +1 = B4 derecho), recortada al forro. */
export function huellaEnForro(geo, lado) {
  const r = region(geo.L[0], geo.alfa).map(([x, y]) => [lado < 0 ? FORRO + DESDE_LOMO - x : x - DESDE_LOMO, y - DESDE_LOMO]);
  return recortarConvexo(r, [[0, 0], [FORRO, 0], [FORRO, FORRO], [0, FORRO]]);
}

/** Forro B3 (lado −1, con el título) o B4 (lado +1, con el texto), 140 × 140. */
export function pintarForro(ctx, geo, lado, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color);
  const imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, FORRO, FORRO);
  const hu = huellaEnForro(geo, lado);
  if (imp) {
    P.relleno(ctx, P.AMARILLO, () => P.trazar(ctx, hu));
    const [cx, cy] = centroide(hu), al = geo.alfa * Math.PI / 180;
    const giro = lado < 0 ? -(Math.PI / 2 - al) : Math.PI / 2 - al;
    P.texto(ctx, "PISO 1", cx, cy - 1.4, 3, { peso: 800, giro });
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(giro); P.texto(ctx, "pegar aquí C1", 0, 2.4, 2.6, { peso: 600 }); ctx.restore();
    P.gris(ctx, () => (lado < 0 ? P.segmento(ctx, [FORRO, 0], [FORRO - 6, 0]) : P.segmento(ctx, [0, 0], [6, 0])));
    P.texto(ctx, lado < 0 ? "LOMO →" : "← LOMO", lado < 0 ? FORRO - 5 : 5, 24, 3, { peso: 700, color: "#888", alinear: lado < 0 ? "right" : "left" });
    P.texto(ctx, "BORDE DE ATRÁS", FORRO / 2, 9, 3, { peso: 700, color: "#888" });
    P.texto(ctx, "BORDE DE ADELANTE", FORRO / 2, FORRO - 3, 3, { peso: 700, color: "#888" });
  } else if (modo === "editor") {
    ctx.save(); ctx.strokeStyle = P.fantasmaDe(tinta); ctx.lineWidth = 0.3; ctx.setLineDash([1.5, 1]); ctx.beginPath(); P.trazar(ctx, hu); ctx.stroke(); ctx.restore();
  }
  const z = lado < 0 ? ZONA_TITULO : ZONA_TEXTO;
  const r = { x: z.x + 2, y: z.y + 2, w: z.w - 4, h: z.h - 4 };
  if (lado < 0) {
    const tt = String(e.titulo || "").trim(), col = P.esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
    if (tt) P.textoEnCaja(ctx, tt, r, { max: 8, min: 3, fuente: P.F_TITULO, peso: 700, lineas: 4, color: col });
    else if (modo === "editor") P.textoEnCaja(ctx, "TÍTULO", r, { max: 5, min: 3, peso: 800, lineas: 1, color: P.VERDE });
  } else {
    const tt = String(e.texto || "").trim();
    if (tt) P.textoEnCaja(ctx, tt, r, { max: 4.2, min: 1.8, peso: 600, lineas: 12, color: tinta, inter: 1.24 });
    else if (modo === "editor") P.textoEnCaja(ctx, "TEXTO", r, { max: 5, min: 3, peso: 800, lineas: 1, color: P.VERDE });
  }
  if (modo === "editor") P.guia(ctx, () => P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2));
  if (imp) P.corte(ctx, () => ctx.rect(0, 0, FORRO, FORRO));
  ctx.restore();
}

/** Portada (se pega por fuera de la cubierta izquierda, al lado del lomo), 127 × 146. */
export function zonasPortada(e) {
  return e.portadaImg
    ? { titulo: { x: 8, y: 8, w: PORTADA.w - 16, h: 30 }, foto: { x: 8, y: 42, w: PORTADA.w - 16, h: PORTADA.h - 50 } }
    : { titulo: { x: 9, y: 16, w: PORTADA.w - 18, h: 56 }, foto: { x: 30, y: 80, w: PORTADA.w - 60, h: 56 } };
}
export function pintarPortada(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorCubierta, "#2f5d62"), tinta = P.tintaDe(e, modo, color);
  const z = zonasPortada(e), img = P.imagenDe(imgs, e.portadaImg);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, PORTADA.w, PORTADA.h);
  if (!(modo === "hoja" && e.sinColor)) { ctx.strokeStyle = tinta === P.OSCURA ? "rgba(42,29,20,0.3)" : "rgba(255,250,243,0.35)"; ctx.lineWidth = 0.5; ctx.strokeRect(4, 4, PORTADA.w - 8, PORTADA.h - 8); }
  const tt = String(e.titulo || "").trim(), col = P.esHex(e.colorTitulo) && !(modo === "hoja" && e.sinColor) && P.luz(e.colorTitulo) !== P.luz(color) ? e.colorTitulo : tinta;
  if (tt) P.textoEnCaja(ctx, tt, z.titulo, { max: 13, min: 4, fuente: P.F_TITULO, peso: 700, lineas: 4, color: col });
  else if (modo === "editor") P.textoEnCaja(ctx, "TÍTULO", z.titulo, { max: 7, min: 3, peso: 800, lineas: 1, color: P.fantasmaDe(tinta) });
  if (img) {
    const pr = P.rectPoly(z.foto);
    P.imagenCubre(ctx, img, pr);
  } else {
    // Torre de tres cajas con ventana (adorno).
    const f = z.foto, cx = f.x + f.w / 2, ls = [26, 21, 16];
    let y = f.y + f.h;
    ctx.save(); ctx.strokeStyle = tinta; ctx.globalAlpha = 0.55; ctx.lineWidth = 0.9;
    for (const l of ls) {
      y -= l;
      ctx.strokeRect(cx - l, y, 2 * l, l);
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + l); ctx.stroke();
      const v = l * 0.55; ctx.strokeRect(cx - l / 2 - v / 2, y + (l - v) / 2, v, v); ctx.strokeRect(cx + l / 2 - v / 2, y + (l - v) / 2, v, v);
    }
    ctx.restore();
    if (modo === "editor") P.textoEnCaja(ctx, "Toca para poner una foto", { x: f.x, y: f.y - 6, w: f.w, h: 5 }, { max: 2.8, min: 2, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
  }
  if (modo === "editor") P.guia(ctx, () => { ctx.rect(z.titulo.x, z.titulo.y, z.titulo.w, z.titulo.h); ctx.rect(z.foto.x, z.foto.y, z.foto.w, z.foto.h); });
  if (modo === "hoja") P.corte(ctx, () => ctx.rect(0, 0, PORTADA.w, PORTADA.h));
  ctx.restore();
}

/** Cubierta B1 (149 × 150; se recortan 2). */
export function pintarTapa(ctx, e, modo, nombre) {
  const color = P.colorDe(e, modo, e.colorCubierta, "#2f5d62");
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, TAPA.w, TAPA.h);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(4, 5, FORRO, FORRO);
  P.gris(ctx, () => ctx.rect(4, 5, FORRO, FORRO));
  P.texto(ctx, "B1 · " + nombre, TAPA.w / 2 + 2, 68, 5, { peso: 800 });
  P.texto(ctx, "Línea gris: sitio del forro (" + (nombre.includes("izq") ? "B3" : "B4") + ")", TAPA.w / 2 + 2, 77, 3.2, { peso: 600 });
  P.texto(ctx, "El borde del lomo es el que queda a 4 mm del forro (izquierdo)", TAPA.w / 2 + 2, 84, 2.8, { peso: 600 });
  P.texto(ctx, "Esta cara va por dentro", TAPA.w / 2 + 2, 90, 2.8, { peso: 600 });
  P.corte(ctx, () => ctx.rect(0, 0, TAPA.w, TAPA.h));
  ctx.restore();
}

/** Lomo B2 (40 × 150): se dobla por la mitad y se pega por fuera sobre las dos cubiertas. */
export function pintarLomo(ctx, e, modo) {
  ctx.save();
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, LOMO.w, LOMO.h);
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(1, 1, 17.5, 148); ctx.rect(21.5, 1, 17.5, 148); });
  P.doblez(ctx, () => P.segmento(ctx, [20, 0], [20, LOMO.h]));
  P.texto(ctx, "B2 · LOMO 40 × 150", 10, 75, 3, { peso: 800, giro: -Math.PI / 2 });
  P.texto(ctx, "esta cara se pega por fuera", 30, 75, 2.6, { peso: 600, giro: -Math.PI / 2 });
  P.corte(ctx, () => ctx.rect(0, 0, LOMO.w, LOMO.h));
  ctx.restore();
}

/* ---------- pisos ---------- */

/** Pieza C_k (2a × (2a + 45)) para imprimir. */
export function pintarPiso(ctx, geo, k, e, imgs) {
  const n = geo.pisosGeo[k], a = n.lado, pz = n.pieza, W = pz.ancho, H = pz.alto;
  const izq = 2 * k, der = 2 * k + 1;   // hechos: celda izquierda = mitad derecha de la pieza
  ctx.save();
  if (!e.sinColor) {
    ctx.fillStyle = colorCaja(e, izq); ctx.fillRect(a, 0, a, H);
    ctx.fillStyle = colorCaja(e, der); ctx.fillRect(0, 0, a, H);
  }
  for (const [i, X0] of [[izq, 2 * a], [der, a]]) {
    ctx.save(); ctx.translate(X0, D + a); ctx.rotate(Math.PI);
    pintarFrente(ctx, geo, i, e, imgs, "hoja");
    ctx.restore();
    const tc = e.sinColor ? P.OSCURA : P.tintaSobre(colorCaja(e, i)), cx = X0 - a / 2;
    P.texto(ctx, n.id + " · atrás (hecho " + (i + 1) + " por dentro)", cx, pz.franjas.atras[0] + a / 2, Math.min(3, a / 22), { peso: 700, color: tc, giro: Math.PI });
    P.texto(ctx, n.id + " · pestaña 2", cx, (pz.franjas.pestana2[0] + H) / 2, 2.6, { peso: 700, color: tc, giro: Math.PI });
  }
  // Pegante: pestaña 1 y marca del piso siguiente en la cara de arriba.
  P.relleno(ctx, P.AMARILLO, () => { ctx.rect(1, 1, a - 2, D - 2); ctx.rect(a + 1, 1, a - 2, D - 2); });
  if (pz.marca) for (const m of [-1, 1]) P.relleno(ctx, P.AMARILLO, () => P.trazar(ctx, pz.marca.map(([s, w]) => pz.marcaEn(s, w, m))));
  if (pz.marca) P.texto(ctx, "C" + (k + 2), a / 2, (pz.franjas.arriba[0] + pz.franjas.arriba[1]) / 2, 2.6, { peso: 800, color: e.sinColor ? P.OSCURA : P.tintaSobre(colorCaja(e, der)), giro: Math.PI });
  // Dobleces, bisagra y corte del centro.
  P.doblez(ctx, () => { for (const y of pz.dobleces_y) P.segmento(ctx, [0, y], [W, y]); P.segmento(ctx, [a, pz.bisagra[0]], [a, pz.bisagra[1]]); });
  P.corte(ctx, () => { for (const [y0, y1] of pz.cortes) P.segmento(ctx, [a, y0], [a, y1]); ctx.rect(0, 0, W, H); });
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

function lienzo(w, h, k, pintar) {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k));
  const ctx = c.getContext("2d");
  ctx.scale(c.width / w, c.height / h);
  pintar(ctx);
  return c;
}
export function lienzos3D(geo, e, imgs, k = 6) {
  return {
    frentes: geo.hechos.map((h, i) => lienzo(h.a, h.a, k, (ctx) => pintarFrente(ctx, geo, i, e, imgs, "3d"))),
    tarjetas: geo.hechos.map((h, i) => lienzo(h.tarjeta, h.tarjeta, k + 2, (ctx) => pintarTarjeta(ctx, geo, i, e, imgs, "3d"))),
    forroIzq: lienzo(FORRO, FORRO, 5, (ctx) => pintarForro(ctx, geo, -1, e, imgs, "3d")),
    forroDer: lienzo(FORRO, FORRO, 5, (ctx) => pintarForro(ctx, geo, 1, e, imgs, "3d")),
    portada: lienzo(PORTADA.w, PORTADA.h, 4, (ctx) => pintarPortada(ctx, geo, e, imgs, "3d"))
  };
}

/* ---------- hojas ---------- */

export function pasosDe(geo) {
  const ult = geo.L[geo.L.length - 1].id;
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina (180 a 220 g), pegante en barra, tijeras, regla y bisturí (pide ayuda a un adulto). Si quieres, acetato o papel transparente para las ventanas.",
    "Recorta todo por las líneas rojas: también las ventanas y el corte del centro de cada piso (la línea roja que sube por la mitad hasta la bisagra azul).",
    "Cubierta: pon las dos B1 con la cara impresa hacia arriba, una al lado de la otra y separadas 2 mm (los bordes del lomo juntos). Pega por fuera el lomo B2 doblado por la mitad, sobre las dos. Por fuera de la cubierta izquierda pega la portada, junto al lomo.",
    "Pega el forro B3 (con el título) sobre la línea gris de la cubierta izquierda y B4 (con el texto) sobre la derecha. Las flechas «LOMO» señalan el lomo.",
    "En cada piso marca y dobla las líneas azules: las cuatro horizontales y la bisagra del centro. Las caras impresas quedan por fuera.",
    "Si usas acetato, pega un cuadrado de " + geo.hechos[0].acetato + ", " + geo.hechos[2].acetato + (geo.pisos > 2 ? ", " + geo.hechos[4].acetato : "") + (geo.pisos > 3 ? " o " + geo.hechos[6].acetato : "") + " mm por dentro de cada ventana.",
    "Pega cada tarjeta de hecho por dentro del panel de atrás de su celda, centrada: queda justo detrás de la ventana.",
    "Cierra cada celda como un tubo: pega la pestaña amarilla (pestaña 1) sobre la pestaña 2. Cada celda queda de 15 mm de fondo.",
    "Pega C1 sobre las zonas amarillas «PISO 1» de B3 y B4, con la bisagra justo sobre el lomo. Truco: pega una celda, pon pegante en la base de la otra y cierra la tarjeta para que caiga en su sitio.",
    "Pega cada piso sobre las zonas amarillas de la cara de arriba del piso anterior, igual que C1, hasta " + ult + ". Deja secar con la tarjeta cerrada.",
    "Para usarla: abre la tarjeta del todo. Los pisos se levantan y los hechos se leen de abajo hacia arriba y de izquierda a derecha."
  ];
}

function piezasDe(geo) {
  const L = [];
  geo.pisosGeo.forEach((n, k) => L.push({ id: "C" + k, w: n.pieza.ancho, h: n.pieza.alto, rotable: true, nombre: n.id + " · piso " + (k + 1) + " (hechos " + (2 * k + 1) + " y " + (2 * k + 2) + ")" }));
  L.push({ id: "B1i", w: TAPA.w, h: TAPA.h, rotable: true, nombre: "B1 · cubierta izquierda" });
  L.push({ id: "B1d", w: TAPA.w, h: TAPA.h, rotable: true, nombre: "B1 · cubierta derecha" });
  L.push({ id: "B3", w: FORRO, h: FORRO, rotable: false, nombre: "B3 · forro izquierdo (título)" });
  L.push({ id: "B4", w: FORRO, h: FORRO, rotable: false, nombre: "B4 · forro derecho (texto)" });
  L.push({ id: "P", w: PORTADA.w, h: PORTADA.h, rotable: true, nombre: "Portada · por fuera, cubierta izquierda" });
  L.push({ id: "B2", w: LOMO.w, h: LOMO.h, rotable: true, nombre: "B2 · lomo" });
  geo.hechos.forEach((h, i) => L.push({ id: "H" + i, w: h.tarjeta, h: h.tarjeta, rotable: false, nombre: "Hecho " + (i + 1) + " · " + h.id }));
  L.sort((p, q) => q.w * q.h - p.w * p.h);
  return L;
}
const PLANES = new Map();
export function planHojas(geo) {
  const k = geo.pisos;
  if (!PLANES.has(k)) PLANES.set(k, P.acomodar(piezasDe(geo)));
  return PLANES.get(k);
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + planHojas(geo).length;

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const plan = planHojas(geo), total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) {
    out.push({ c: P.hojaInstrucciones({ titulo, datos: "Torre del tiempo · " + geo.pisos + " pisos, " + geo.N + " hechos · tarjeta cerrada de 15 × 15 cm · abierta, la torre mide " + geo.L.reduce((s, x) => s + x.lado, 0) / 10 + " cm de alto", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  }
  for (const pg of plan) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "doblez", "pegante"]);
    for (const q of pg) {
      P.ponerPieza(ctx, q, 0, (cx) => {
        const id = q.id;
        if (id[0] === "C") pintarPiso(cx, geo, +id.slice(1), e, imgs);
        else if (id === "B1i") pintarTapa(cx, e, "hoja", "cubierta izquierda");
        else if (id === "B1d") pintarTapa(cx, e, "hoja", "cubierta derecha");
        else if (id === "B3") pintarForro(cx, geo, -1, e, imgs, "hoja");
        else if (id === "B4") pintarForro(cx, geo, 1, e, imgs, "hoja");
        else if (id === "P") pintarPortada(cx, geo, e, imgs, "hoja");
        else if (id === "B2") pintarLomo(cx, e, "hoja");
        else if (id[0] === "H") pintarTarjeta(cx, geo, +id.slice(1), e, imgs, "hoja");
      });
    }
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: pg.map(q => q.nombre.split(" · ")[0]).join(", ") });
  }
  return out;
}
