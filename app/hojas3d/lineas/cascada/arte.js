// arte.js — «Cascada del tiempo»: dibujo de las piezas (editor, 3D e
// impresión) y hojas del PDF (carta al 100 %). Medidas de
// referencia/modelo.json y svg/.
//
// Piezas planas: x a la derecha, v hacia abajo desde el borde superior.
// B (base 130 × alto): v = alto − Y. T1 (tira 100 × (40 + frente)): v = c + 40.
// T2 (lengüeta 70 × yE). F (ficha 100 × 75): v = r. R (reverso 96 × 71).

import { PIEZAS, FICHA, REV, ANCHO, BANDA, DETRAS, LENGUETA_W } from "./geometria.js?v=20261218";
import { lienzo } from "../marco/arte.js?v=20261218";
import * as P from "../comun/papel.js?v=20261218";

export { lienzo };

const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const vacio = (s) => !String(s || "").trim();
const rectDe = ([x0, y0, x1, y1]) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
const ZF = { fecha: rectDe(PIEZAS.F.fecha), imagen: rectDe(PIEZAS.F.imagen), titulo: rectDe(PIEZAS.F.titulo) };
export const TIPOS_REVERSO = [["pregunta", "Pregunta"], ["dato", "Dato curioso"], ["fuente", "Fuente"]];
const nombreReverso = (t) => (TIPOS_REVERSO.find(x => x[0] === t) || TIPOS_REVERSO[0])[1];

/* ---------- ficha (frente) ---------- */

/** Zonas del frente: rectángulo = las de modelo.json; otra forma = bandas que caben en ella. */
export function zonasFicha(geo, i) {
  const h = geo.hechos[i];
  if (h.rect) return { fecha: ZF.fecha, imagen: P.rectPoly(ZF.imagen), titulo: ZF.titulo };
  const b = P.bandasHecho(h.pts);
  return { fecha: b.fecha, imagen: h.pts, titulo: b.titulo };
}

export function pintarFicha(ctx, geo, i, e, imgs, modo) {
  const h = geo.hechos[i], d = e.fichas[i] || {}, imp = modo === "hoja";
  const color = P.colorDe(e, modo, colorHecho(e, i)), tinta = P.tintaDe(e, modo, color);
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, h.pts); ctx.fill();
  if (h.rect) {
    const fantasma = modo === "editor" ? P.fantasmaDe(tinta) : null, centro = d.centro || "imagen", img = P.imagenDe(imgs, d.img);
    const zi = ZF.imagen;
    if (!(imp && e.sinColor)) { ctx.save(); ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); P.rectRedondo(ctx, 5, 5, 90, 65, 2); ctx.fill(); ctx.restore(); }
    if (centro === "imagen" && img) P.imagenCubre(ctx, img, P.rectPoly(zi));
    else if (centro === "texto" && !vacio(d.texto)) P.textoEnCaja(ctx, d.texto, { x: zi.x + 1, y: zi.y + 1, w: zi.w - 2, h: zi.h - 2 }, { max: 3.8, min: 1.6, peso: 600, lineas: 12, color: tinta, inter: 1.2 });
    else if (centro === "dibujo" || modo === "editor") {
      ctx.save(); ctx.beginPath(); P.rectRedondo(ctx, zi.x, zi.y, zi.w, zi.h, 1.5);
      ctx.fillStyle = tinta === P.OSCURA ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.16)"; ctx.fill();
      ctx.strokeStyle = tinta === P.OSCURA ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.6)"; ctx.lineWidth = 0.3; ctx.setLineDash([1.4, 1]); ctx.stroke(); ctx.restore();
      const t = centro === "dibujo" ? "Dibuja aquí" : centro === "texto" ? "Escribe el texto en el panel" : "Foto";
      P.textoEnCaja(ctx, t, { x: zi.x, y: zi.y + zi.h / 2 - 2.5, w: zi.w, h: 5 }, { max: 3, min: 1.5, peso: 700, lineas: 1, color: tinta === P.OSCURA ? "rgba(42,29,20,0.45)" : "rgba(255,250,243,0.65)" });
    }
    if (!vacio(d.fecha)) P.textoEnCaja(ctx, d.fecha, ZF.fecha, { max: 7, min: 2.2, fuente: P.F_TITULO, peso: 700, lineas: 1, color: tinta });
    else if (fantasma) P.textoEnCaja(ctx, "Fecha", ZF.fecha, { max: 4.5, min: 2, fuente: P.F_TITULO, peso: 600, lineas: 1, color: fantasma });
    if (!vacio(d.titulo)) P.textoEnCaja(ctx, d.titulo, ZF.titulo, { max: 5.2, min: 1.8, peso: 800, lineas: 2, color: tinta });
    else if (fantasma) P.textoEnCaja(ctx, "Título del hecho", ZF.titulo, { max: 3.6, min: 1.6, peso: 700, lineas: 1, color: fantasma });
    if (modo === "editor") P.guia(ctx, () => { for (const z of [ZF.fecha, ZF.imagen, ZF.titulo]) ctx.rect(z.x, z.y, z.w, z.h); });
  } else {
    const b = P.pintarHecho(ctx, h.pts, d, imgs, { tinta, color, modo });
    if (modo === "editor") P.guia(ctx, () => { for (const z of [b.fecha, b.titulo]) if (z) ctx.rect(z.x, z.y, z.w, z.h); });
  }
  if (imp) {
    P.texto(ctx, "F" + (i + 1), 50, FICHA.h - 1.6, 1.8, { peso: 800, color: P.fantasmaDe(tinta) });
    P.corte(ctx, () => P.trazar(ctx, h.pts));
  }
  ctx.restore();
}

/* ---------- reverso (R) tal como se ve con la ficha caída ---------- */

export function pintarReverso(ctx, geo, i, e, modo) {
  const h = geo.hechos[i], R = h.reverso, d = e.fichas[i] || {}, rv = d.reverso || {}, imp = modo === "hoja";
  const color = imp && e.sinColor ? "#ffffff" : P.mezclar(colorHecho(e, i), "#ffffff", 0.8);
  const acento = P.colorDe(e, modo, P.mezclar(colorHecho(e, i), "#2a1d14", 0.35)), tinta = P.tintaDe(e, modo, color);
  const z = R.texto, cab = { x: z.x, y: z.y, w: z.w, h: Math.min(6, z.h * 0.22) }, cuerpo = { x: z.x, y: z.y + cab.h + 1.2, w: z.w, h: z.h - cab.h - 1.2 };
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); P.trazar(ctx, R.pts); ctx.fill();
  const etq = nombreReverso(rv.tipo).toUpperCase() + (vacio(d.fecha) ? "" : " · " + String(d.fecha).trim());
  P.textoEnCaja(ctx, etq, cab, { max: 3.4, min: 1.8, peso: 800, lineas: 1, color: imp && e.sinColor ? P.OSCURA : acento, alinear: "left" });
  if (!imp || !e.sinColor) { ctx.save(); ctx.strokeStyle = acento; ctx.lineWidth = 0.35; ctx.beginPath(); P.segmento(ctx, [cab.x, cab.y + cab.h + 0.5], [cab.x + Math.min(30, cab.w), cab.y + cab.h + 0.5]); ctx.stroke(); ctx.restore(); }
  if (!vacio(rv.texto)) P.textoEnCaja(ctx, rv.texto, cuerpo, { max: rv.tipo === "fuente" ? 3.4 : 4.8, min: 1.6, peso: rv.tipo === "pregunta" ? 700 : 600, lineas: 12, color: tinta, inter: 1.2, alinear: rv.tipo === "fuente" ? "left" : "center" });
  else if (modo === "editor") P.textoEnCaja(ctx, "Escribe aquí una pregunta, un dato o la fuente", cuerpo, { max: 3.4, min: 1.6, peso: 700, lineas: 3, color: P.fantasmaDe(tinta) });
  if (modo === "editor") P.guia(ctx, () => ctx.rect(z.x, z.y, z.w, z.h));
  if (imp) P.corte(ctx, () => P.trazar(ctx, R.pts));
  ctx.restore();
}
/** Reverso de la ficha completa (100 × 75, ya caída): papel con R pegado 2 mm adentro. */
export function pintarReversoFicha(ctx, geo, i, e, modo) {
  const h = geo.hechos[i];
  ctx.save();
  ctx.fillStyle = "#fbf8f2"; ctx.beginPath(); P.trazar(ctx, h.pts.map(([x, r]) => [x, FICHA.h - r])); ctx.fill();
  ctx.translate((FICHA.w - REV.w) / 2, (FICHA.h - REV.h) / 2);
  pintarReverso(ctx, geo, i, e, modo);
  ctx.restore();
}
export const zonaReverso = (geo, i) => geo.hechos[i].reverso.texto;

/* ---------- base (B) ---------- */

/** Zona del título (Y de yE + 2 a yE + 71, X de −48 a 48) en coordenadas de B. */
export const zonaTitulo = (geo) => { const [y0, y1] = PIEZAS.B.titulo_y, d = PIEZAS.B.medida[1]; return { x: 17, y: d - y1, w: 96, h: y1 - y0 }; };
export function zonasBase(geo) {
  const z = zonaTitulo(geo);
  return { titulo: { x: z.x + 4, y: z.y + 6, w: z.w - 8, h: z.h * 0.5 }, subtitulo: { x: z.x + 6, y: z.y + z.h * 0.5 + 9, w: z.w - 12, h: z.h * 0.5 - 15 } };
}

export function pintarBase(ctx, geo, e, imgs, modo) {
  const color = P.colorDe(e, modo, e.colorBase, "#f6efe4"), tinta = P.tintaDe(e, modo, color), imp = modo === "hoja";
  const H = geo.alto, vB = H - geo.yE, zt = zonaTitulo(geo), zs = zonasBase(geo);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, ANCHO, H);
  if (!(imp && e.sinColor)) {
    ctx.save(); ctx.strokeStyle = P.mezclar(color, P.esHex(e.colorBanda) ? e.colorBanda : "#2f5d62", 0.35); ctx.lineWidth = 0.6;
    ctx.beginPath(); P.rectRedondo(ctx, zt.x - 3, zt.y - 3, zt.w + 6, zt.h + 6, 3); ctx.stroke(); ctx.restore();
  }
  const tt = String(e.titulo || "").trim(), ts = String(e.subtitulo || "").trim();
  const colT = P.esHex(e.colorTitulo) && !(imp && e.sinColor) ? e.colorTitulo : tinta;
  if (tt) P.textoEnCaja(ctx, tt, zs.titulo, { max: 9, min: 3, fuente: P.F_TITULO, peso: 700, lineas: 3, color: colT });
  else if (modo === "editor") P.textoEnCaja(ctx, "TÍTULO", zs.titulo, { max: 6, min: 3, peso: 800, lineas: 1, color: P.VERDE });
  if (ts) P.textoEnCaja(ctx, ts, zs.subtitulo, { max: 4.6, min: 2, peso: 600, lineas: 3, color: tinta, inter: 1.2 });
  else if (modo === "editor") P.textoEnCaja(ctx, "SUBTÍTULO", zs.subtitulo, { max: 4, min: 2, peso: 800, lineas: 1, color: P.VERDE });
  if (modo === "editor") {
    P.guia(ctx, () => { ctx.rect(zs.titulo.x, zs.titulo.y, zs.titulo.w, zs.titulo.h); ctx.rect(zs.subtitulo.x, zs.subtitulo.y, zs.subtitulo.w, zs.subtitulo.h); });
    P.texto(ctx, "Aquí caen las fichas, boca abajo", zt.x + zt.w / 2, zt.y + zt.h + 1.6, 2.4, { peso: 700, color: P.fantasmaDe(tinta) });
    ctx.save(); ctx.fillStyle = P.fantasmaDe(tinta); ctx.globalAlpha = 0.35; ctx.fillRect(0, vB, ANCHO, BANDA); ctx.fillRect(15, vB + BANDA, 100, H - 5 - vB - BANDA); ctx.restore();
    P.texto(ctx, "banda", ANCHO / 2, vB + BANDA / 2, 3, { peso: 700, color: tinta });
    P.texto(ctx, "tira con las fichas", ANCHO / 2, vB + BANDA + 40, 3, { peso: 700, color: tinta });
  }
  if (imp) {
    P.gris(ctx, () => { ctx.rect(15, vB, 100, H - 5 - vB); ctx.rect(0, vB, ANCHO, BANDA); });
    P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.8, vB + 0.8, 12.4, BANDA - 1.6); ctx.rect(116.8, vB + 0.8, 12.4, BANDA - 1.6); });
    P.texto(ctx, "A", 7, vB + BANDA / 2, 3, { peso: 800 }); P.texto(ctx, "A", 123, vB + BANDA / 2, 3, { peso: 800 });
    P.texto(ctx, "banda A: pega solo sus extremos", ANCHO / 2, vB + BANDA / 2, 2.8, { peso: 700, color: tinta });
    P.texto(ctx, "la tira T1 corre libre por aquí, bajo la banda", ANCHO / 2, vB + BANDA + 8, 2.6, { peso: 600, color: tinta });
    P.texto(ctx, "B · base", ANCHO / 2, H - 2.2, 2.4, { peso: 800, color: P.fantasmaDe(tinta) });
    P.corte(ctx, () => ctx.rect(0, 0, ANCHO, H));
  }
  ctx.restore();
}

/* ---------- banda (A) ---------- */

export function pintarBanda(ctx, e, modo) {
  const color = P.colorDe(e, modo, e.colorBanda, "#2f5d62"), imp = modo === "hoja";
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, ANCHO, BANDA);
  if (!(imp && e.sinColor)) { ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fillRect(0, 0, ANCHO, 1.4); }
  if (imp) {
    P.relleno(ctx, P.AMARILLO, () => { ctx.rect(0.8, 0.8, 12.4, 18.4); ctx.rect(116.8, 0.8, 12.4, 18.4); });
    P.texto(ctx, "pegar", 7, 10, 2.2, { peso: 700, giro: -Math.PI / 2 }); P.texto(ctx, "pegar", 123, 10, 2.2, { peso: 700, giro: -Math.PI / 2 });
    P.texto(ctx, "A · banda (el medio no se pega)", ANCHO / 2, 10, 2.6, { peso: 800, color: P.tintaDe(e, modo, color) });
    P.corte(ctx, () => ctx.rect(0, 0, ANCHO, BANDA));
  }
  ctx.restore();
}

/* ---------- tira (T1) y lengüeta (T2) ---------- */

export const zonaFinal = (geo) => { const [c0, c1] = geo.final; return { x: 6, y: c0 + DETRAS, w: 88, h: c1 - c0 }; };

export function pintarTira(ctx, geo, e, modo) {
  const L = geo.largoTira, imp = modo === "hoja", color = P.colorDe(e, modo, e.colorTira, "#e8b04a"), tinta = P.tintaDe(e, modo, color);
  const z = zonaFinal(geo);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, 100, L);
  if (!(imp && e.sinColor)) { ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2); ctx.fill(); }
  const m = String(e.mensaje || "").trim(), r = { x: z.x + 4, y: z.y + 3, w: z.w - 8, h: z.h - 6 };
  if (m) P.textoEnCaja(ctx, m, r, { max: 8, min: 2.4, fuente: P.F_TITULO, peso: 700, lineas: 5, color: tinta, inter: 1.15 });
  else if (modo === "editor") P.textoEnCaja(ctx, "MENSAJE FINAL", r, { max: 5, min: 2.4, peso: 800, lineas: 1, color: P.VERDE });
  if (modo === "editor") {
    P.guia(ctx, () => P.rectRedondo(ctx, z.x, z.y, z.w, z.h, 2));
    for (let k = 1; k <= geo.N; k++) {
      const v = DETRAS + geo.a[k - 1];
      ctx.save(); ctx.fillStyle = P.fantasmaDe(tinta); ctx.fillRect(1, v, 98, 8); ctx.restore();
      P.texto(ctx, "aquí se pega la ficha " + k, 50, v + 4, 2.6, { peso: 700, color: tinta });
    }
    P.texto(ctx, "pasa bajo la banda", 50, DETRAS / 2, 3, { peso: 700, color: P.fantasmaDe(tinta) });
  }
  if (imp) {
    P.relleno(ctx, P.AMARILLO, () => {
      ctx.rect(15, 0.8, 70, 13.4);
      for (let k = 1; k <= geo.N; k++) ctx.rect(0.8, DETRAS + geo.a[k - 1], 98.4, 8);
    });
    P.texto(ctx, "T2 (lengüeta)", 50, 7.5, 2.6, { peso: 800 });
    for (let k = 1; k <= geo.N; k++) P.texto(ctx, "F" + k + " · pega aquí el pie de la ficha " + k, 50, DETRAS + geo.a[k - 1] + 4, 2.4, { peso: 700 });
    P.texto(ctx, "T1 · esta parte pasa bajo la banda", 50, 26, 2.6, { peso: 700, color: tinta });
    P.texto(ctx, "doblar sobre el borde de arriba de la banda", 50, DETRAS - 1.6, 2.2, { peso: 700, color: P.AZUL });
    P.monte(ctx, () => { for (let j = 0; j <= geo.N; j++) P.segmento(ctx, [0, DETRAS + 10 * j], [100, DETRAS + 10 * j]); });
    P.corte(ctx, () => ctx.rect(0, 0, 100, L));
  }
  ctx.restore();
}

export function pintarLengueta(ctx, geo, e, modo) {
  const L = geo.yE, imp = modo === "hoja", base = P.esHex(e.colorTira) ? e.colorTira : "#e8b04a";
  const color = P.colorDe(e, modo, P.mezclar(base, "#2a1d14", 0.18)), tinta = P.tintaDe(e, modo, color);
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, LENGUETA_W, L);
  P.texto(ctx, "HALA", LENGUETA_W / 2, L - 15, 6, { peso: 800, color: tinta, fuente: P.F_TITULO });
  ctx.save(); ctx.strokeStyle = tinta; ctx.lineWidth = 0.8; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
  P.segmento(ctx, [LENGUETA_W / 2, L - 10.5], [LENGUETA_W / 2, L - 4]); ctx.moveTo(LENGUETA_W / 2 - 3, L - 7); ctx.lineTo(LENGUETA_W / 2, L - 4); ctx.lineTo(LENGUETA_W / 2 + 3, L - 7); ctx.stroke(); ctx.restore();
  if (imp) {
    P.relleno(ctx, P.AMARILLO, () => ctx.rect(0.8, 0.8, LENGUETA_W - 1.6, 13.4));
    P.texto(ctx, "pegar bajo el extremo de T1", LENGUETA_W / 2, 7.5, 2.4, { peso: 700 });
    P.texto(ctx, "T2 · lengüeta", LENGUETA_W / 2, L / 2, 2.6, { peso: 800, color: tinta, giro: -Math.PI / 2 });
    P.corte(ctx, () => ctx.rect(0, 0, LENGUETA_W, L));
  }
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

export function lienzos3D(geo, e, imgs, k = 5) {
  return {
    base: lienzo(ANCHO, geo.alto, k * 0.8, (ctx) => pintarBase(ctx, geo, e, imgs, "3d")),
    banda: lienzo(ANCHO, BANDA, k, (ctx) => pintarBanda(ctx, e, "3d")),
    tira: lienzo(100, geo.largoTira, k, (ctx) => pintarTira(ctx, geo, e, "3d")),
    lengueta: lienzo(LENGUETA_W, geo.yE, k * 0.7, (ctx) => pintarLengueta(ctx, geo, e, "3d")),
    frentes: geo.hechos.map((h, i) => lienzo(FICHA.w, FICHA.h, k + 2, (ctx) => pintarFicha(ctx, geo, i, e, imgs, "3d"))),
    reversos: geo.hechos.map((h, i) => lienzo(FICHA.w, FICHA.h, k + 2, (ctx) => pintarReversoFicha(ctx, geo, i, e, "3d"))),
    fechas: geo.hechos.map((h, i) => String((e.fichas[i] || {}).fecha || "").trim() || "Ficha " + (i + 1))
  };
}

/* ---------- hojas ---------- */

export function pasosDe(geo) {
  const N = geo.N;
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba de cada hoja debe medir 5 cm.",
    "Necesitas cartulina (180 a 220 g) para la base B, la banda A, la lengüeta T2 y las fichas; la tira T1 funciona mejor en papel o cartulina delgada, para que se deslice. Además: pegante en barra, tijeras y regla.",
    "Recorta todo por las líneas rojas. Marca con la regla las líneas azules de T1 (no se cortan).",
    "Reversos: voltea cada ficha F como la hoja de un libro y pega encima su reverso R tal como está impreso, sin girarlo. Su texto queda al revés a propósito: al caer, la ficha se lee derecha.",
    "Lengüeta: pega la franja amarilla de T2 sobre la franja amarilla del extremo de T1 que dice «T2», de modo que T2 continúe la tira hacia afuera.",
    "Pon la tira sobre B, en el rectángulo gris, con la cara impresa hacia abajo y la lengüeta hacia el borde de abajo: la primera línea azul de T1 debe coincidir con el borde de arriba de la franja gris de la banda.",
    "Pon la banda A encima de la tira y pega solo sus extremos en las zonas amarillas de B. La tira debe correr libre por debajo.",
    "Dobla la tira por la primera línea azul sobre el borde de arriba de la banda y bájala por delante: ahora se ve la cara impresa.",
    "Fichas: pega el pie de cada ficha (su franja de arriba, por detrás) en su franja amarilla de la tira. Empieza por la ficha " + N + " (la más baja) y termina con la ficha 1, que queda encima de todas.",
    "Para usarla: hala la lengüeta hacia abajo. Cada 10 mm, la ficha de encima llega al borde de la banda, se voltea y cae boca abajo sobre el título; su reverso se lee derecho. Al final aparece el mensaje de la tira. Sube la lengüeta para empezar de nuevo."
  ];
}

function piezasDe(geo) {
  const L = [
    { id: "B", w: ANCHO, h: geo.alto, rotable: true, nombre: "B · base" },
    { id: "T1", w: 100, h: geo.largoTira, rotable: true, nombre: "T1 · tira" },
    { id: "T2", w: LENGUETA_W, h: geo.yE, rotable: true, nombre: "T2 · lengüeta" },
    { id: "A", w: ANCHO, h: BANDA, rotable: true, nombre: "A · banda" },
    ...geo.hechos.map((h, i) => ({ id: "F" + (i + 1), w: FICHA.w, h: FICHA.h, rotable: true, nombre: "F" + (i + 1) + " · ficha " + (i + 1) })),
    ...geo.hechos.map((h, i) => ({ id: "R" + (i + 1), w: REV.w, h: REV.h, rotable: true, nombre: "R" + (i + 1) + " · reverso de F" + (i + 1) }))
  ];
  return L;
}
const PLANES = new Map();
/** Acomodo con menos hojas entre varios órdenes (área, lado mayor, alto, ancho). */
export function planHojas(geo) {
  if (!PLANES.has(geo.N)) {
    const ordenes = [(p, q) => q.w * q.h - p.w * p.h, (p, q) => Math.max(q.w, q.h) - Math.max(p.w, p.h), (p, q) => q.h - p.h || q.w - p.w, (p, q) => q.w - p.w || q.h - p.h];
    let mejor = null;
    for (const o of ordenes) {
      const plan = P.acomodar(piezasDe(geo).sort(o)), ult = plan.length ? plan[plan.length - 1].length : 0;
      if (!mejor || plan.length < mejor.plan.length || (plan.length === mejor.plan.length && ult > mejor.ult)) mejor = { plan, ult };
    }
    PLANES.set(geo.N, mejor.plan);
  }
  return PLANES.get(geo.N);
}
export const contarHojas = (geo, instrucciones) => (instrucciones ? 1 : 0) + planHojas(geo).length;

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const plan = planHojas(geo), total = contarHojas(geo, instrucciones), out = [];
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Cascada del tiempo · " + geo.N + " fichas · tarjeta de 13 × " + (geo.alto / 10).toString().replace(".", ",") + " cm · al halar la lengüeta, las fichas caen una a una sobre el título", foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  for (const pg of plan) {
    const [c, ctx] = P.nuevaHoja(k);
    P.encabezado(ctx, titulo, ++n, total, ["corte", "monte", "pegante"]);
    for (const q of pg) {
      P.ponerPieza(ctx, q, 0, (cx) => {
        const id = q.id;
        if (id === "B") pintarBase(cx, geo, e, imgs, "hoja");
        else if (id === "A") pintarBanda(cx, e, "hoja");
        else if (id === "T1") pintarTira(cx, geo, e, "hoja");
        else if (id === "T2") pintarLengueta(cx, geo, e, "hoja");
        else if (id[0] === "F") pintarFicha(cx, geo, +id.slice(1) - 1, e, imgs, "hoja");
        else if (id[0] === "R") { cx.translate(REV.w, REV.h); cx.rotate(Math.PI); pintarReverso(cx, geo, +id.slice(1) - 1, e, "hoja"); }
      });
    }
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: [...new Set(pg.map(q => q.nombre.split(" · ")[0].replace(/\d+$/, "")))].join(", ") });
  }
  return out;
}
