// arte.js — «Libro meandro del tiempo»: dibujo de las páginas, la hoja plana y
// la tapa (editor, 3D e impresión) y hojas del PDF (carta al 100 %).

import { TAPA } from "./datos.js?v=20261221";
import { zonasDe, nombreCara } from "./geometria.js?v=20261221";
import * as P from "../comun/papel.js?v=20261218";
import { encabezadoFino, convencionesAlMargen } from "../comun/encaje.js?v=20261221";

const vacio = (s) => !String(s || "").trim();
const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const rot = (r) => (ctx) => ctx.rect(r.x, r.y, r.w, r.h);
/** Escala de la letra según el tamaño de la página (bolsillo = 1). */
const escalaLetra = (geo) => Math.min(geo.W / 48, geo.H / 62);

/* ---------- páginas (0…W, 0…H, y hacia abajo) ---------- */

/** Texto a lo largo del alto de una zona estrecha (se lee de abajo hacia arriba). */
function textoVertical(ctx, s, r, o) {
  ctx.save(); ctx.translate(r.x, r.y + r.h); ctx.rotate(-Math.PI / 2);
  P.textoEnCaja(ctx, s, { x: 0, y: 0, w: r.h, h: r.w }, o);
  ctx.restore();
}
const poner = (ctx, s, r, o) => (r.estrecha ? textoVertical(ctx, s, r, o) : P.textoEnCaja(ctx, s, r, o));

export const zonasCara = (geo, c) => zonasDe(geo.paginas[c].rol, geo.W, geo.H, { bolsillos: geo.bolsillos, solapa: geo.tapa.solapa });

export function pintarCara(ctx, geo, c, e, imgs, modo) {
  const { W, H } = geo, { rol, hecho } = geo.paginas[c], z = zonasCara(geo, c), k = escalaLetra(geo);
  const d = hecho != null ? e.fichas[hecho] || {} : null;
  const papel = P.colorDe(e, modo, e.colorHoja, "#fffaf0");
  const color = d ? P.colorDe(e, modo, colorHecho(e, hecho)) : rol === "titulo" ? P.colorDe(e, modo, e.colorTapas, "#7a3e2b") : papel;
  const fondo = rol === "titulo" ? color : d ? P.colorDe(e, modo, P.mezclar(colorHecho(e, hecho), "#ffffff", 0.78)) : papel;
  const tinta = P.tintaDe(e, modo, fondo), fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null;
  const escribir = (s, r, o, vacia) => {
    if (!vacio(s)) poner(ctx, s, r, { color: tinta, ...o });
    else if (fantasma && vacia) poner(ctx, vacia, r, { ...o, color: fantasma, max: Math.min(o.max, 4 * k), peso: 600 });
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
  if (rol === "guarda") {
    const r = z.nombre;
    if (!vacio(e.nombre)) escribir(e.nombre, r, { max: 4.6 * k, min: 1.8, peso: 700, lineas: 4 });
    else if (r.estrecha) {
      ctx.save(); ctx.translate(r.x, r.y + r.h); ctx.rotate(-Math.PI / 2);
      ["Nombre", "Curso"].forEach((t, i) => { const y = r.w * (0.42 + 0.42 * i); P.texto(ctx, t, 1, y - 0.8 * k, 2.6 * k, { peso: 700, color: tinta, alinear: "left", base: "alphabetic" }); P.gris(ctx, () => P.segmento(ctx, [12 * k, y], [r.h - 1, y])); });
      ctx.restore();
    } else ["Nombre", "Curso"].forEach((t, i) => { const y = r.y + r.h * (0.3 + 0.5 * i); P.texto(ctx, t, r.x, y - 1.6 * k, 2.6 * k, { peso: 700, color: tinta, alinear: "left", base: "alphabetic" }); P.gris(ctx, () => P.segmento(ctx, [r.x, y + 4 * k], [r.x + r.w, y + 4 * k])); });
  } else if (rol === "guarda2") {
    const r = z.fuentes;
    escribir(vacio(e.fuentes) ? "" : "Fuentes: " + e.fuentes, r, { max: 3.2 * k, min: 1.4, peso: 600, lineas: 16, alinear: "left", inter: 1.25 }, "Fuentes");
    if (vacio(e.fuentes) && modo !== "editor") poner(ctx, "Fuentes:", r.estrecha ? { ...r, w: 6 * k } : { ...r, h: 5 * k }, { max: 3 * k, min: 1.6, peso: 700, lineas: 1, alinear: "left", color: tinta });
  } else if (rol === "titulo") {
    const im = P.imagenDe(imgs, e.portadaImg);
    ctx.save(); ctx.strokeStyle = tinta; ctx.globalAlpha = 0.45; ctx.lineWidth = 0.35 * k; ctx.strokeRect(2.2 * k, 2.2 * k, W - 4.4 * k, H - 4.4 * k); ctx.restore();
    escribir(e.titulo, z.titulo, { max: 8.5 * k, min: 2.4, fuente: P.F_TITULO, peso: 700, lineas: 4, inter: 1.08 }, "Título");
    if (im) P.imagenCubre(ctx, im, P.rectPoly({ ...z.subtitulo, h: z.subtitulo.h * 0.98 }));
    else escribir(e.subtitulo, z.subtitulo, { max: 4 * k, min: 1.8, peso: 600, lineas: 5 }, "Subtítulo");
  } else if (rol === "sintesis") {
    const r = z.sintesis, h = 7 * k;
    escribir(e.etiquetaSintesis, { ...r, h }, { max: 5 * k, min: 2, fuente: P.F_TITULO, peso: 700, lineas: 1 }, "Síntesis");
    ctx.fillStyle = P.colorDe(e, modo, e.colorTapas, "#7a3e2b"); ctx.fillRect(W / 2 - 6 * k, r.y + h + 0.4 * k, 12 * k, 0.6 * k);
    escribir(e.sintesis, { ...r, y: r.y + h + 2.5 * k, h: r.h - h - 2.5 * k }, { max: 4 * k, min: 1.6, peso: 600, lineas: 16, inter: 1.24 }, "Escribe la síntesis");
  } else if (rol === "imagen") {
    const m = geo.marcos[hecho], img = P.imagenDe(imgs, d.img), centro = d.centro || "imagen", r = z.imagen;
    ctx.save();
    ctx.beginPath(); P.trazar(ctx, m); ctx.clip();
    if (centro === "imagen" && img) P.imagenCubre(ctx, img, m);
    else if (centro === "texto") {
      ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
      P.textoEnCaja(ctx, String(hecho + 1), { x: r.x + r.w * 0.2, y: r.y + r.h * 0.2, w: r.w * 0.6, h: r.h * 0.6 }, { max: 22 * k, min: 6, fuente: P.F_TITULO, peso: 700, lineas: 1, color: P.tintaDe(e, modo, color) });
    } else {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
      const t = centro === "dibujo" ? "Dibuja aquí" : modo === "editor" ? "Foto" : "Pega o dibuja aquí";
      P.textoEnCaja(ctx, t, { x: r.x + r.w * 0.25, y: r.y + r.h / 2 - 4 * k, w: r.w * 0.5, h: 8 * k }, { max: 3 * k, min: 1.5, peso: 700, lineas: 2, color: "rgba(42,29,20,0.42)" });
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = modo === "hoja" && e.sinColor ? P.OSCURA : color; ctx.lineWidth = (modo === "hoja" && e.sinColor ? 0.3 : 0.8) * k; ctx.lineJoin = "round"; ctx.beginPath(); P.trazar(ctx, m); ctx.stroke(); ctx.restore();
    escribir(d.pie, z.pie, { max: 2.7 * k, min: 1.4, peso: 600, lineas: 2 }, "Pie de foto");
  } else {
    if (!(modo === "hoja" && e.sinColor)) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, z.fecha.y + z.fecha.h); }
    if (!vacio(d.fecha)) P.textoEnCaja(ctx, d.fecha, z.fecha, { max: 7 * k, min: 2.2, fuente: P.F_TITULO, peso: 700, lineas: 1, color: P.tintaDe(e, modo, color) });
    else if (fantasma) P.textoEnCaja(ctx, "Fecha", z.fecha, { max: 4 * k, min: 2, peso: 600, lineas: 1, color: P.fantasmaDe(P.tintaSobre(color)) });
    escribir(d.titulo, z.titulo, { max: 4.4 * k, min: 1.7, peso: 800, lineas: 2, inter: 1.08 }, "Título del hecho");
    escribir(d.texto, z.texto, { max: 3.4 * k, min: 1.6, peso: 600, lineas: 14, inter: 1.24 }, "Escribe el texto en el panel");
  }
  // Número de página en el canto (sirve para ordenar las hojas al unirlas).
  if (c > 0 && c < geo.caras - 1 && rol !== "titulo") P.texto(ctx, String(c), c % 2 ? W - 3 * k : 3 * k, H - 2.6 * k, 2.1 * k, { peso: 700, color: tinta, alinear: c % 2 ? "right" : "left" });
  if (modo === "editor") P.guia(ctx, () => { for (const r of Object.values(z)) rot(r)(ctx); });
  ctx.restore();
}

/** Doble página: la izquierda en 0…W y la derecha en W…2W. */
export function pintarDoble(ctx, geo, izq, e, imgs, modo) {
  pintarCara(ctx, geo, izq, e, imgs, modo);
  ctx.save(); ctx.translate(geo.W, 0); pintarCara(ctx, geo, izq + 1, e, imgs, modo); ctx.restore();
  ctx.save(); ctx.strokeStyle = "rgba(42,29,20,0.3)"; ctx.lineWidth = 0.3; ctx.strokeRect(0, 0, 2 * geo.W, geo.H); ctx.beginPath(); P.segmento(ctx, [geo.W, 0], [geo.W, geo.H]); ctx.stroke(); ctx.restore();
}

/* ---------- la hoja plana ---------- */

/** Hoja plana (0…w, 0…h, y hacia abajo): las filas impares van giradas 180°. */
export function pintarHoja(ctx, geo, j, e, imgs, modo) {
  const p = geo.hojas[j], { W, H } = geo, y = (v) => p.h - v;
  for (const q of p.paneles) {
    ctx.save(); ctx.translate(q.x0, y(q.y0 + H));
    if (q.girada) { ctx.translate(W, H); ctx.rotate(Math.PI); }
    pintarCara(ctx, geo, q.cara, e, imgs, modo === "hoja" ? "hoja" : "3d");
    ctx.restore();
  }
  const seg = (d) => P.segmento(ctx, [d.de[0], y(d.de[1])], [d.a[0], y(d.a[1])]);
  P.valle(ctx, () => p.dobleces.filter(d => d.tipo === "valle").forEach(seg));
  P.monte(ctx, () => p.dobleces.filter(d => d.tipo === "monte").forEach(seg));
  ctx.save(); ctx.strokeStyle = P.ROJO; ctx.lineWidth = 1.1; ctx.beginPath(); p.cortes.forEach(seg); ctx.stroke(); ctx.restore();
  P.corte(ctx, () => ctx.rect(0, 0, p.w, p.h));
}

/* ---------- la tapa (svg/C.svg) ---------- */

/** Zonas de la tapa por fuera: contraportada a la izquierda del lomo y portada a la derecha. */
export function zonasTapa(geo, conFoto) {
  const t = geo.tapa, m = Math.min(5, t.tablero * 0.1), x1 = t.dobleces[0], x2 = t.dobleces[2];
  return {
    contraportada: { x: x1 + m, y: t.h * 0.18, w: t.tablero - 2 * m, h: t.h * 0.64 },
    titulo: { x: x2 + m, y: t.h * 0.18, w: t.tablero - 2 * m, h: t.h * (conFoto ? 0.3 : 0.46) },
    foto: { x: x2 + m, y: t.h * 0.52, w: t.tablero - 2 * m, h: t.h * 0.4 },
    nombre: { x: x2 + m, y: t.h * 0.76, w: t.tablero - 2 * m, h: t.h * 0.12 }
  };
}
export function pintarTapa(ctx, geo, e, imgs, modo) {
  const t = geo.tapa, color = P.colorDe(e, modo, e.colorTapas, "#7a3e2b"), tinta = P.tintaDe(e, modo, color), k = escalaLetra(geo);
  const img = P.imagenDe(imgs, e.portadaImg), z = zonasTapa(geo, !!img), fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null;
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, t.w, t.h);
  const x2 = t.dobleces[2];
  ctx.save(); ctx.strokeStyle = tinta; ctx.globalAlpha = 0.5; ctx.lineWidth = 0.5 * k; ctx.strokeRect(x2 + 2.5, 2.5, t.tablero - 5, t.h - 5); ctx.restore();
  if (!vacio(e.titulo)) P.textoEnCaja(ctx, e.titulo, z.titulo, { max: 9 * k, min: 2.6, fuente: P.F_TITULO, peso: 700, lineas: 4, color: tinta, inter: 1.08 });
  else if (fantasma) P.textoEnCaja(ctx, "Título", z.titulo, { max: 6 * k, min: 2.6, fuente: P.F_TITULO, peso: 600, lineas: 1, color: fantasma });
  if (img) P.imagenCubre(ctx, img, P.rectPoly(z.foto));
  else if (!vacio(e.nombre)) P.textoEnCaja(ctx, e.nombre, z.nombre, { max: 3 * k, min: 1.6, peso: 700, lineas: 2, color: tinta });
  if (!vacio(e.contraportada)) P.textoEnCaja(ctx, e.contraportada, z.contraportada, { max: 3.6 * k, min: 1.6, peso: 600, lineas: 14, color: tinta, inter: 1.25 });
  else if (fantasma) P.textoEnCaja(ctx, "Contraportada", z.contraportada, { max: 3.6 * k, min: 1.8, peso: 600, lineas: 1, color: fantasma });
  if (modo !== "3d") {
    // Las solapas se doblan hacia adentro: lo impreso va por fuera, así que el pegante va por el dorso de estas franjas.
    const s = t.solapa, p = TAPA.pegante.alto, f = 0.8;
    P.gris(ctx, () => { for (const x of [f, t.w - s + f]) { if (geo.bolsillos) { ctx.rect(x, f, s - 2 * f, p); ctx.rect(x, t.h - f - p, s - 2 * f, p); } else ctx.rect(x, f, s - 2 * f, t.h - 2 * f); } });
    for (const x of [s / 2, t.w - s / 2]) P.texto(ctx, "solapa: pegante por el dorso", x, t.h / 2, 2.3, { peso: 700, color: tinta, giro: -Math.PI / 2 });
    // Borde claro para que el doblez se vea sobre cualquier color de tapa.
    ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 0.9; ctx.beginPath(); t.dobleces.forEach(x => P.segmento(ctx, [x, 0], [x, t.h])); ctx.stroke(); ctx.restore();
    P.monte(ctx, () => t.dobleces.forEach(x => P.segmento(ctx, [x, 0], [x, t.h])));
    P.corte(ctx, () => ctx.rect(0, 0, t.w, t.h));
  }
  if (modo === "editor") P.guia(ctx, () => { rot(z.titulo)(ctx); rot(z.contraportada)(ctx); if (img) rot(z.foto)(ctx); });
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

function lienzo(w, h, k, pintar) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext("2d"); ctx.scale(c.width / w, c.height / h); pintar(ctx);
  return c;
}
/** caras: una por página; portada y contraportada; dentroD y dentroT: el tablero por dentro con la guarda y la solapa. */
export function lienzos3D(geo, e, imgs, ancho = 440) {
  const { W, H, tapa: t } = geo, k = ancho / W, caras = geo.paginas.map((_, c) => lienzo(W, H, k, (ctx) => pintarCara(ctx, geo, c, e, imgs, "3d")));
  const color = P.colorDe(e, "3d", e.colorTapas, "#7a3e2b"), my = (t.h - H) / 2;
  const fuera = (x0) => lienzo(t.tablero, t.h, k, (ctx) => { ctx.translate(-x0, 0); pintarTapa(ctx, geo, e, imgs, "3d"); });
  const dentro = (c, xPag, xSol) => lienzo(t.tablero, t.h, k, (ctx) => {
    ctx.fillStyle = P.mezclar(color, "#ffffff", 0.12); ctx.fillRect(0, 0, t.tablero, t.h);
    ctx.drawImage(caras[c], xPag, my, W, H);
    if (geo.bolsillos) { ctx.fillStyle = color; ctx.fillRect(xSol, 0, t.solapa, t.h); ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 0.4; ctx.strokeRect(xSol, 0, t.solapa, t.h); }
  });
  return { caras, portada: fuera(t.dobleces[2]), contraportada: fuera(t.dobleces[0]), dentroD: dentro(0, t.tablero - W, 0), dentroT: dentro(geo.caras - 1, 0, t.tablero - t.solapa) };
}

/* ---------- hojas ---------- */

const cm = (v) => (Math.round(v) / 10).toString().replace(".", ",");
export function pasosDe(geo) {
  const S = geo.hojas.length, t = geo.tapa, varias = S > 1;
  const uniones = geo.hojas.slice(1).map(h => "la " + nombreCara(geo, h.c0 - 1) + " con la " + nombreCara(geo, h.c0));
  const p = [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de cada hoja debe medir 5 cm. Papel de 80 a 105 g para las páginas y cartulina para la tapa.",
    "Recorta el contorno de " + (varias ? "cada hoja" : "la hoja") + ". Marca todos los dobleces con una regla: morado es valle (las caras impresas se miran) y azul es monte (las espaldas se juntan). Dobla y desdobla cada uno."
  ];
  if (geo.hojas.some(h => h.cortes.length)) p.push("Corta solo las líneas rojas gruesas. Cada una termina antes del borde: el panel que queda unido es donde gira el papel. No lo cortes.");
  p.push("Pliega en acordeón siguiendo los números de página: guarda, 1, 2, 3… Al final de cada fila el papel gira hacia la fila siguiente. " + (varias ? "Cada hoja queda" : "Queda") + " como un bloque de " + cm(geo.W) + " × " + cm(geo.H) + " cm, con todas las páginas derechas.");
  if (varias) p.push("Une las hojas: pega espalda con espalda " + (uniones.length > 3 ? uniones.slice(0, 2).join("; ") + "; y así hasta " + uniones[uniones.length - 1] : uniones.join("; ")) + ". Empareja bien el lomo. Cada par pegado queda como una sola página.");
  p.push("Recorta la tapa y dobla las cuatro líneas en monte, con lo impreso por fuera. El lomo mide " + cm(t.lomo) + " cm: si tu papel es grueso y el libro no cierra, déjalo un poco más ancho.");
  p.push(geo.bolsillos
    ? "Dobla las solapas hacia adentro y pégalas por el dorso, solo en las dos franjas marcadas (arriba y abajo): quedan dos bolsillos."
    : "Dobla las solapas hacia adentro y pégalas por completo: refuerzan la tapa.");
  p.push(geo.bolsillos
    ? "Mete la guarda de adelante en un bolsillo y la guarda de atrás en el otro, hasta el fondo. El libro se puede sacar y guardar."
    : "Pega la espalda de la guarda de adelante y la de la guarda de atrás a los lados de adentro de la tapa, junto al lomo.");
  return p;
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + geo.hojas.length + 1;

const Y_PIEZA = 11.5;
export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const total = contarHojas(geo, instrucciones), out = [], S = geo.hojas.length, t = geo.tapa;
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Libro meandro del tiempo · " + geo.N + " hechos · " + geo.caras + " caras de " + cm(geo.W) + " × " + cm(geo.H) + " cm · " + (S === 1 ? "una sola hoja" : S + " hojas unidas") + " y una tapa", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  const una = (w, h, giro, conv, pintar) => {
    const [c, ctx] = P.nuevaHoja(k);
    encabezadoFino(ctx, titulo, ++n, total);
    const aw = giro ? h : w, ah = giro ? w : h, x = (P.CARTA.w - aw) / 2;
    if (ah > 160) convencionesAlMargen(ctx, conv, Y_PIEZA + ah / 2);
    else P.parrafo(ctx, conv, 12, Y_PIEZA + ah + 4, P.CARTA.w - 24, 2.8, "#7a6656", 700);
    ctx.save(); ctx.translate(x, Y_PIEZA); if (giro) { ctx.translate(aw, 0); ctx.rotate(Math.PI / 2); } pintar(ctx); ctx.restore();
    P.cerrarHoja(c, ctx, k);
    return c;
  };
  geo.hojas.forEach((h, j) => {
    const a = nombreCara(geo, h.c0), b = nombreCara(geo, h.c0 + h.paneles.length - 1), nom = "Hoja " + (j + 1) + (S > 1 ? " de " + S : "") + " del libro";
    const union = S > 1 ? " · " + (j ? "pega la espalda de la " + a + " con la hoja " + j : "") + (j && j < S - 1 ? "; " : "") + (j < S - 1 ? "pega la espalda de la " + b + " con la hoja " + (j + 2) : "") : "";
    out.push({ c: una(h.w, h.h, geo.girada, nom + " · rojo: cortar · morado: valle · azul: monte" + union, (ctx) => pintarHoja(ctx, geo, j, e, imgs, "hoja")), leyenda: nom + ": " + a + " a " + b });
  });
  out.push({ c: una(t.w, t.h, t.girada, "Tapa (por fuera) · rojo: cortar · azul: doblar en monte · gris: ahí va el pegante, por el dorso", (ctx) => pintarTapa(ctx, geo, e, imgs, "hoja")), leyenda: "Tapa, en cartulina" });
  return out;
}
