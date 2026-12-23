// arte.js — «Estantería del tiempo»: dibujo de las láminas, el respaldo, las
// tiras y las bases del tamaño grande (editor, 3D e impresión) y hojas del PDF.
// Todo se dibuja en mm de la lámina normal; al imprimir el grande se escala.

import { ANCHO, ALTO, S, PESTANA, GRANDE } from "./geometria.js?v=20261221";
import * as P from "../comun/papel.js?v=20261218";
import { encabezadoFino, convencionesAlMargen } from "../comun/encaje.js?v=20261221";

const vacio = (s) => !String(s || "").trim();
const colorHecho = (e, i) => (e.fichas[i] && P.esHex(e.fichas[i].color) ? e.fichas[i].color : "#f6c453");
const rot = (r) => (ctx) => ctx.rect(r.x, r.y, r.w, r.h);

/* ---------- lámina ---------- */

/** Qué va en los márgenes: con dos láminas, título y subtítulo arriba; nombre y síntesis abajo. */
export function margenesDe(geo, j) {
  const una = geo.laminas.length === 1;
  return { izq: una || j === 0 ? "titulo" : "nombre", der: una || j === 1 ? "sintesis" : "subtitulo" };
}
const PISTA = { titulo: "TÍTULO", subtitulo: "SUBTÍTULO", nombre: "NOMBRE Y CURSO", sintesis: "SÍNTESIS" };

function pintarMargen(ctx, r, k, e, tinta, modo) {
  let s = String(e[k] || "").trim();
  const o = k === "titulo" ? { max: 15, min: 3, fuente: P.F_TITULO, peso: 700, lineas: 3, inter: 1.1 } : k === "sintesis" ? { max: 5, min: 2, peso: 600, lineas: 6, inter: 1.22 } : { max: 8, min: 2.4, peso: 700, lineas: 3 };
  if (k === "sintesis" && s && !vacio(e.etiquetaSintesis)) s = e.etiquetaSintesis.trim() + ": " + s;
  ctx.save(); ctx.translate(r.x, r.y + r.h); ctx.rotate(-Math.PI / 2);
  const caja = { x: 0, y: 0, w: r.h, h: r.w };
  if (s) P.textoEnCaja(ctx, s, caja, { ...o, color: tinta });
  else if (modo === "editor") P.textoEnCaja(ctx, PISTA[k], caja, { max: 5, min: 2, peso: 700, lineas: 1, color: P.fantasmaDe(tinta) });
  ctx.restore();
  if (modo === "editor") P.guia(ctx, () => rot(r)(ctx));
}

const tamDe = (h) => Math.max(0.6, Math.min(1.1, Math.min(h.rect.w, h.rect.h) / 40));
/** Bandas de fecha y título de la placa (zonas para tocar). */
export const bandas = (h) => P.bandasHecho(h.pts, { tam: tamDe(h) });
function pintarPlaca(ctx, h, e, imgs, modo) {
  const d = e.fichas[h.i] || {}, color = P.colorDe(e, modo, colorHecho(e, h.i)), fondo = P.colorDe(e, modo, P.mezclar(colorHecho(e, h.i), "#ffffff", 0.6));
  const p = h.panel;
  if (!(modo === "hoja" && e.sinColor)) { ctx.fillStyle = color; ctx.fillRect(p.x, p.y, p.w, p.h); }
  ctx.fillStyle = fondo; ctx.beginPath(); P.trazar(ctx, h.pts); ctx.fill();
  P.pintarHecho(ctx, h.pts, d, imgs, { tinta: P.tintaDe(e, modo, fondo), color: fondo, modo, tam: tamDe(h) });
  if (modo === "hoja" && e.sinColor) { ctx.save(); ctx.strokeStyle = P.OSCURA; ctx.lineWidth = 0.3; ctx.beginPath(); P.trazar(ctx, h.pts); ctx.stroke(); ctx.restore(); }
  if (modo === "editor") P.guia(ctx, () => rot(h.rect)(ctx));
}
const hechosDe = (geo, j) => geo.hechos.filter(h => h.lamina === j);

/** Lámina j sin líneas (contenido): lo usan el 3D, la hoja y las tiras. */
function contenido(ctx, geo, j, e, imgs, modo, { placas = true } = {}) {
  const l = geo.laminas[j], fondo = P.colorDe(e, modo, e.colorHoja, "#fbf3e4"), tinta = P.tintaDe(e, modo, fondo), m = margenesDe(geo, j);
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, ANCHO, ALTO);
  pintarMargen(ctx, l.izq, m.izq, e, tinta, modo);
  pintarMargen(ctx, l.der, m.der, e, tinta, modo);
  if (placas) for (const h of hechosDe(geo, j)) pintarPlaca(ctx, h, e, imgs, modo);
}
export function pintarLamina(ctx, geo, j, e, imgs, modo) {
  const l = geo.laminas[j];
  ctx.save();
  contenido(ctx, geo, j, e, imgs, modo);
  if (modo !== "3d") {
    P.valle(ctx, () => l.dobleces.filter(d => d.tipo === "valle").forEach(d => P.segmento(ctx, [d.x, d.y0], [d.x, d.y1])));
    P.monte(ctx, () => l.dobleces.filter(d => d.tipo === "monte").forEach(d => P.segmento(ctx, [d.x, d.y0], [d.x, d.y1])));
    ctx.save(); ctx.strokeStyle = P.ROJO; ctx.lineWidth = 0.9; ctx.beginPath(); l.cortes.forEach(c => P.segmento(ctx, [c.x0, c.y], [c.x1, c.y])); ctx.stroke(); ctx.restore();
    P.corte(ctx, () => ctx.rect(0, 0, ANCHO, ALTO));
  }
  ctx.restore();
}

/* ---------- respaldo (svg/R.svg) ---------- */

/** Respaldo de la lámina j: pegante fuera de los huecos (+5 mm) y del lomo (±3 mm). */
export function pintarRespaldo(ctx, geo, j, e, modo) {
  const l = geo.laminas[j], color = P.colorDe(e, modo, e.colorRespaldo, "#46704f"), tinta = P.tintaDe(e, modo, color), hs = l.filas.filter(f => f.a > 0);
  const hueco = (f, m) => { const x0 = S - f.a - m, y0 = Math.max(0, f.y0 - m), y1 = Math.min(ALTO, f.y1 + m); return [x0, y0, f.a + f.b + 2 * m, y1 - y0]; };
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(0, 0, ANCHO, ALTO);
  if (modo !== "3d") {
    ctx.fillStyle = "#fbeecb"; ctx.fillRect(2, 2, ANCHO - 4, ALTO - 4);
    ctx.fillStyle = color; ctx.fillRect(S - 3, 0, 6, ALTO);
    for (const f of hs) ctx.fillRect(...hueco(f, 5));
    P.gris(ctx, () => hs.forEach(f => ctx.rect(...hueco(f, 0))));
    P.texto(ctx, "Cara interior del respaldo", S, ALTO / 2 - 3, 4, { peso: 800, color: tinta });
    P.texto(ctx, "pegante solo en lo amarillo: detrás de los bloques no va", S, ALTO / 2 + 3, 2.8, { peso: 600, color: tinta });
    P.valle(ctx, () => P.segmento(ctx, [S, 0], [S, ALTO]));
    P.corte(ctx, () => ctx.rect(0, 0, ANCHO, ALTO));
  }
  ctx.restore();
}

/* ---------- tamaño grande: bases y tiras ---------- */

/** Media base (0 izquierda, 1 derecha). La izquierda lleva la aleta que las une por detrás. */
export const ALETA = 12;
function pintarBase(ctx, geo, j, lado, e, imgs) {
  const l = geo.laminas[j], x0 = lado ? S : 0;
  ctx.save(); ctx.translate(-x0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, S, ALTO); ctx.clip();
  contenido(ctx, geo, j, e, imgs, "hoja", { placas: false });
  l.filas.forEach(f => {
    if (!f.a) return;
    const x = lado ? S + f.b : S - f.a - PESTANA;
    P.relleno(ctx, P.SITIO, () => ctx.rect(x, f.y0, PESTANA, f.y1 - f.y0));
    P.gris(ctx, () => ctx.rect(x, f.y0, PESTANA, f.y1 - f.y0));
    P.texto(ctx, "tira " + tira(geo, j, f.bloque), x + PESTANA / 2, (f.y0 + f.y1) / 2, 2.4, { peso: 800, giro: -Math.PI / 2 });
  });
  ctx.restore();
  if (lado) P.corte(ctx, () => ctx.rect(S, 0, S, ALTO));
  else {
    P.relleno(ctx, P.AMARILLO, () => ctx.rect(S, 0, ALETA, ALTO));
    P.texto(ctx, "aleta: va pegada detrás de la base derecha", S + ALETA / 2, ALTO / 2, 2.6, { peso: 700, giro: -Math.PI / 2 });
    P.valle(ctx, () => P.segmento(ctx, [S, 0], [S, ALTO]));
    P.corte(ctx, () => ctx.rect(0, 0, S + ALETA, ALTO));
  }
  ctx.restore();
}
const tira = (geo, j, i) => j * geo.porLamina + i + 1;
function pintarTira(ctx, geo, j, f, e, imgs) {
  const x0 = S - f.a - PESTANA, w = f.a + f.b + 2 * PESTANA, h = f.y1 - f.y0;
  ctx.save(); ctx.translate(-x0, -f.y0);
  ctx.save(); ctx.beginPath(); ctx.rect(S - f.a, f.y0, f.a + f.b, h); ctx.clip();
  for (const q of hechosDe(geo, j)) if (q.fila === f) pintarPlaca(ctx, q, e, imgs, "hoja");
  ctx.restore();
  for (const [x, t] of [[x0, "pegante por el dorso"], [S + f.b, "pegante por el dorso"]]) {
    P.relleno(ctx, P.AMARILLO, () => ctx.rect(x, f.y0, PESTANA, h));
    P.texto(ctx, t, x + PESTANA / 2, f.y0 + h / 2, 2, { peso: 700, giro: -Math.PI / 2 });
  }
  P.valle(ctx, () => [S - f.a, S + f.b].forEach(x => P.segmento(ctx, [x, f.y0], [x, f.y1])));
  P.monte(ctx, () => P.segmento(ctx, [S - f.a + f.b, f.y0], [S - f.a + f.b, f.y1]));
  P.corte(ctx, () => ctx.rect(x0, f.y0, w, h));
  ctx.restore();
}

/* ---------- lienzos para el 3D ---------- */

export function lienzos3D(geo, e, imgs, k = 6) {
  return geo.laminas.map((_, j) => {
    const c = document.createElement("canvas"); c.width = ANCHO * k; c.height = ALTO * k;
    const ctx = c.getContext("2d"); ctx.scale(k, k); pintarLamina(ctx, geo, j, e, imgs, "3d");
    return c;
  });
}

/* ---------- hojas ---------- */

const REFUERZO = { w: 100, h: 30 };
const cm = (v) => (Math.round(v) / 10).toString().replace(".", ",");
export const medidas = (geo) => ({ w: ANCHO * geo.escala, h: geo.alto * geo.escala });

function planTiras(geo) {
  const ps = [];
  geo.laminas.forEach((l, j) => l.filas.forEach(f => { if (f.a) ps.push({ id: ps.length, j, f, w: (f.a + f.b + 2 * PESTANA) * GRANDE, h: (f.y1 - f.y0) * GRANDE, rotable: false, nombre: "Tira " + tira(geo, j, f.bloque) + " · hechos " + (2 * tira(geo, j, f.bloque) - 1) + " y " + 2 * tira(geo, j, f.bloque) }); }));
  return { ps, pags: P.acomodar(ps) };
}
export function contarHojas(geo, instrucciones) {
  const L = geo.laminas.length, piezas = geo.grande ? 2 * L + planTiras(geo).pags.length : L * (geo.respaldo ? 2 : 1);
  return (instrucciones ? 1 : 0) + piezas + (L > 1 ? 1 : 0);
}

export function pasosDe(geo) {
  const dos = geo.laminas.length > 1, m = medidas(geo), p = ["Imprime al 100 % (sin «ajustar a la página»): la regla de cada hoja debe medir 5 cm. Usa cartulina de 180 a 200 g" + (geo.respaldo ? "; para el respaldo, una más gruesa y de otro color si quieres." : ".")];
  const lam = dos ? "cada lámina" : "la lámina";
  if (geo.grande) {
    p.push("Recorta las bases y las tiras por la línea roja. Marca los dobleces con una regla: morado es valle (se hunde) y azul es monte (sale hacia ti).");
    p.push("Une las dos mitades de " + (dos ? "cada base" : "la base") + ": pega la aleta amarilla de la izquierda detrás de la mitad derecha, borde con borde. El doblez del centro es el lomo.");
    p.push("Dobla cada tira: los dos dobleces de los extremos en valle y el del medio en monte.");
    p.push("Pega las pestañas de cada tira, por el dorso, sobre los sitios verdes con su mismo número: la izquierda en la base izquierda y la derecha en la base derecha. Hazlo con la base un poco cerrada, para que la tira quede en su lugar.");
  } else {
    p.push("Recorta el contorno de " + lam + " y corta solo las líneas rojas gruesas de adentro. Marca los dobleces con una regla: morado es valle (se hunde) y azul es monte (sale hacia ti).");
    p.push("Dobla " + lam + " por el lomo, con lo impreso hacia adentro. Empuja cada bloque hacia adelante: el monte avanza y los dos valles lo siguen. Cierra la tarjeta y aplánala bien.");
    p.push(geo.respaldo
      ? "Dobla el respaldo por la mitad. Pon pegante solo en lo amarillo y pega la lámina encima, con los lomos alineados. Donde no hay amarillo no va pegante: por ahí salen los bloques."
      : "Pega la lámina sobre una cartulina de 26 × 19,5 cm doblada por la mitad, con los lomos alineados. No pongas pegante detrás de los bloques, ni a menos de 5 mm de ellos, ni sobre el lomo.");
  }
  if (dos) p.push("Une las dos láminas: pon la 1 arriba y la 2 abajo, con los lomos en una sola línea, y pega por detrás los dos refuerzos, uno en cada página, sin tapar el lomo.");
  p.push("Abre despacio hasta 90°: los bloques salen solos y se guardan al cerrar. Abierta del todo mide " + cm(m.w) + " × " + cm(m.h) + " cm.");
  p.push("Se lee de arriba hacia abajo y, en cada bloque, de izquierda a derecha.");
  return p;
}

export function hojasImprimir(geo, e, imgs, titulo, k, { instrucciones = true, foto = null } = {}) {
  const total = contarHojas(geo, instrucciones), out = [], L = geo.laminas.length, m = medidas(geo);
  let n = 0;
  if (instrucciones) out.push({ c: P.hojaInstrucciones({ titulo, datos: "Estantería del tiempo · " + geo.N + " hechos en " + geo.N / 2 + (geo.N > 2 ? " bloques" : " bloque") + " · abierta mide " + cm(m.w) + " × " + cm(m.h) + " cm" + (L > 1 ? " · dos láminas unidas" : ""), foto, pasos: pasosDe(geo), k, n: ++n, total }), leyenda: "Instrucciones de armado" + (foto ? " y foto" : "") });
  // La lámina casi llena la carta: va de lado, con el encabezado en una línea.
  const deLado = (nombre, conv, pintar) => {
    const [c, ctx] = P.nuevaHoja(k), x = (P.CARTA.w - ALTO) / 2, y = 10.6;
    encabezadoFino(ctx, titulo, ++n, total);
    convencionesAlMargen(ctx, nombre + " · " + conv, y + ANCHO / 2, 6.8);
    ctx.save(); ctx.translate(x + ALTO, y); ctx.rotate(Math.PI / 2); pintar(ctx); ctx.restore();
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: nombre });
  };
  const nom = (j) => (L > 1 ? " " + (j + 1) + (j ? " (abajo)" : " (arriba)") : "");
  if (geo.grande) {
    for (let j = 0; j < L; j++) for (const lado of [0, 1]) {
      const [c, ctx] = P.nuevaHoja(k), w = (S + (lado ? 0 : ALETA)) * GRANDE;
      P.encabezado(ctx, titulo, ++n, total, lado ? ["corte", "sitio"] : ["corte", "valle", "pegante", "sitio"]);
      ctx.save(); ctx.translate((P.CARTA.w - w) / 2, P.ARRIBA + 1); ctx.scale(GRANDE, GRANDE); pintarBase(ctx, geo, j, lado, e, imgs); ctx.restore();
      P.cerrarHoja(c, ctx, k);
      out.push({ c, leyenda: "Base" + nom(j) + " · mitad " + (lado ? "derecha" : "izquierda") });
    }
    const { ps, pags } = planTiras(geo);
    for (const pg of pags) {
      const [c, ctx] = P.nuevaHoja(k);
      P.encabezado(ctx, titulo, ++n, total, ["corte", "valle", "monte", "pegante"]);
      for (const q of pg) P.ponerPieza(ctx, q, 0, (cx) => { cx.scale(GRANDE, GRANDE); pintarTira(cx, geo, ps[q.id].j, ps[q.id].f, e, imgs); });
      P.cerrarHoja(c, ctx, k);
      out.push({ c, leyenda: pg.map(q => "Tira " + (q.id + 1)).join(", ") });
    }
  } else {
    for (let j = 0; j < L; j++) deLado("Lámina" + nom(j), "rojo: cortar · morado: valle · azul: monte", (ctx) => pintarLamina(ctx, geo, j, e, imgs, "hoja"));
    if (geo.respaldo) for (let j = 0; j < L; j++) deLado("Respaldo" + nom(j), "rojo: cortar · morado: valle · amarillo: pegante", (ctx) => pintarRespaldo(ctx, geo, j, e, "hoja"));
  }
  if (L > 1) {
    const [c, ctx] = P.nuevaHoja(k), r = REFUERZO;
    P.encabezado(ctx, titulo, ++n, total, ["corte", "pegante"]);
    [0, 1].forEach(i => {
      const x = (P.CARTA.w - r.w) / 2, y = 40 + i * (r.h + 14);
      P.relleno(ctx, P.AMARILLO, () => ctx.rect(x, y, r.w, r.h));
      P.gris(ctx, () => P.segmento(ctx, [x, y + r.h / 2], [x + r.w, y + r.h / 2]));
      P.texto(ctx, "Refuerzo " + (i ? "derecho" : "izquierdo") + ": por detrás, mitad en cada lámina", P.CARTA.w / 2, y + r.h / 4, 3, { peso: 700 });
      P.corte(ctx, () => ctx.rect(x, y, r.w, r.h));
    });
    P.parrafo(ctx, "Pon las láminas boca abajo, la 1 arriba y la 2 abajo. La línea gris de cada refuerzo va sobre la unión. No tapes el lomo: debe doblar libre.", 40, 132, 136, 3.4);
    P.cerrarHoja(c, ctx, k);
    out.push({ c, leyenda: "Refuerzos para unir las dos láminas" });
  }
  return out;
}
