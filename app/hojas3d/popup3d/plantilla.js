// plantilla.js — hojas para imprimir: acomodo de piezas, encabezado con
// convenciones de líneas, hoja de instrucciones y PDF (sin librerías).

import { MARGEN, ENCABEZADO, areaUtil, ESTILOS, GRIS_PEGAR, linea, trazarPoligono } from "./piezas.js";
import { pieMarca } from "../marca.js?v=20261218";

const SEP = 0.45; // espacio entre piezas (cm)
const COTA = 0.55; // espacio para las medidas de cada pieza (cm)

const medidaTxt = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",") + " cm";

/**
 * Cota de dibujo técnico: línea con topes y la medida en el centro.
 * (x1, y1) → (x2, y2) en cm; vertical = el texto va girado.
 */
function cota(ctx, k, x1, y1, x2, y2, texto, vertical) {
  ctx.save();
  ctx.strokeStyle = "#6b5a4c"; ctx.fillStyle = "#6b5a4c";
  ctx.lineWidth = Math.max(1, 0.018 * k);
  const t = 0.12;
  ctx.beginPath();
  ctx.moveTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k);
  if (vertical) {
    ctx.moveTo((x1 - t) * k, y1 * k); ctx.lineTo((x1 + t) * k, y1 * k);
    ctx.moveTo((x2 - t) * k, y2 * k); ctx.lineTo((x2 + t) * k, y2 * k);
  } else {
    ctx.moveTo(x1 * k, (y1 - t) * k); ctx.lineTo(x1 * k, (y1 + t) * k);
    ctx.moveTo(x2 * k, (y2 - t) * k); ctx.lineTo(x2 * k, (y2 + t) * k);
  }
  ctx.stroke();
  // Flechas pequeñas hacia los topes.
  const L = Math.hypot(x2 - x1, y2 - y1);
  if (L > 0.8) {
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L, a = 0.14, b = 0.06;
    for (const [px, py, s] of [[x1, y1, 1], [x2, y2, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px * k, py * k);
      ctx.lineTo((px + s * ux * a - uy * b) * k, (py + s * uy * a + ux * b) * k);
      ctx.lineTo((px + s * ux * a + uy * b) * k, (py + s * uy * a - ux * b) * k);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.translate(((x1 + x2) / 2) * k, ((y1 + y2) / 2) * k);
  if (vertical) ctx.rotate(-Math.PI / 2);
  ctx.font = "700 " + Math.max(8, Math.round(0.22 * k)) + "px Manrope, Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const tw = ctx.measureText(texto).width + 0.16 * k;
  if (tw < L * k) {
    ctx.fillStyle = "#fff"; ctx.fillRect(-tw / 2, -0.15 * k, tw, 0.3 * k);
    ctx.fillStyle = "#4a3a2e"; ctx.fillText(texto, 0, 0);
  } else {
    // Pieza muy pequeña: la medida va al lado de la línea.
    ctx.fillStyle = "#4a3a2e"; ctx.fillText(texto, 0, -0.24 * k);
  }
  ctx.restore();
}

/** Medidas de una pieza: ancho encima y alto a la derecha de la parte que se ve (sin pestañas). */
function cotasPieza(ctx, k, p) {
  const m = p.medida, y0 = m.y0 || 0;
  cota(ctx, k, 0, COTA * 0.45, m.ancho, COTA * 0.45, medidaTxt(m.ancho) + " de ancho", false);
  cota(ctx, k, p.ancho + COTA * 0.55, COTA + y0, p.ancho + COTA * 0.55, COTA + y0 + m.alto, medidaTxt(m.alto) + " de alto", true);
}

/** Medida escrita dentro de la pieza (cuando no hay espacio afuera, p. ej. el suelo). */
function medidaDentro(ctx, k, p) {
  const s = medidaTxt(p.medida.ancho) + " × " + medidaTxt(p.medida.alto);
  ctx.save();
  ctx.font = "700 " + Math.max(8, Math.round(0.22 * k)) + "px Manrope, Arial, sans-serif";
  const tw = ctx.measureText(s).width + 0.24 * k;
  const x = (p.ancho / 2) * k, y = (p.alto - 0.45) * k;
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(x - tw / 2, y - 0.17 * k, tw, 0.34 * k);
  ctx.fillStyle = "#4a3a2e"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
  ctx.restore();
}

/**
 * Acomoda las piezas en hojas (estantes, de la más alta a la más baja).
 * Devuelve [{ piezas: [{ p, x, y, giro }] }] con x, y en cm dentro del área útil.
 */
export function paginar(piezas, hoja) {
  const U = areaUtil(hoja);
  const orden = piezas.slice().sort((a, b) => Math.max(b.alto, b.ancho) - Math.max(a.alto, a.ancho));
  const paginas = [];
  let pag = null, x = 0, y = 0, altoEstante = 0;
  const nueva = () => { pag = { piezas: [] }; paginas.push(pag); x = 0; y = 0; altoEstante = 0; };
  const cabe = (a, b) => (a <= U.w && b <= U.h) || (b <= U.w && a <= U.h);
  for (const p of orden) {
    // Cotas (ancho arriba y alto a la derecha) fuera de la pieza, si hay espacio;
    // si no (el suelo ocupa toda la hoja), la medida va escrita dentro.
    const cotas = !!p.medida && !p.suelo && cabe(p.ancho + COTA, p.alto + COTA);
    const pw = p.ancho + (cotas ? COTA : 0), ph = p.alto + (cotas ? COTA : 0);
    // Orientación: tal cual si cabe; si no, girada; si tampoco, tal cual (se avisa aparte).
    let giro = false;
    if (!(pw <= U.w && ph <= U.h) && ph <= U.w && pw <= U.h) giro = true;
    const w = giro ? ph : pw, h = giro ? pw : ph;
    if (!pag) nueva();
    if (x > 0 && x + w > U.w + 1e-6) { y += altoEstante + SEP; x = 0; altoEstante = 0; }
    if (y > 0 && y + h > U.h + 1e-6) nueva();
    pag.piezas.push({ p, x, y, giro, w, h, cotas });
    x += w + SEP;
    altoEstante = Math.max(altoEstante, h);
  }
  return paginas;
}

/* ---------- dibujo de una hoja ---------- */

function fuente(k, tam, peso = 700) { return peso + " " + Math.max(8, Math.round(tam * k)) + "px Manrope, Arial, sans-serif"; }

/** Encabezado: título, número de hoja, convenciones y regla de 5 cm. */
function encabezado(ctx, k, hoja, titulo, n, total) {
  const x0 = MARGEN, y0 = MARGEN;
  ctx.save();
  ctx.fillStyle = "#2a1d14";
  ctx.font = fuente(k, 0.4, 800);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(recortarTexto(ctx, "Crea+ · " + (titulo || "Página pop 3D"), (hoja.w - 2 * MARGEN - 4) * k), x0 * k, (y0 + 0.45) * k);
  ctx.textAlign = "right";
  ctx.fillStyle = "#7a6656";
  ctx.font = fuente(k, 0.3, 700);
  ctx.fillText("Hoja " + n + " de " + total, (hoja.w - MARGEN) * k, (y0 + 0.45) * k);
  ctx.restore();

  // Convenciones.
  let x = x0;
  const yl = y0 + 1.0;
  const item = (tipo, rotulo) => {
    if (tipo === "pegar") {
      ctx.fillStyle = GRIS_PEGAR;
      ctx.fillRect(x * k, (yl - 0.17) * k, 0.8 * k, 0.34 * k);
    } else linea(ctx, k, tipo, [[x, yl], [x + 0.8, yl]]);
    ctx.save();
    ctx.fillStyle = "#4a3a2e"; ctx.font = fuente(k, 0.24, 700); ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.fillText(rotulo, (x + 0.95) * k, yl * k);
    const ancho = ctx.measureText(rotulo).width / k;
    ctx.restore();
    x += 0.95 + ancho + 0.45;
  };
  item("corte", "Cortar");
  item("valle", "Doblar hacia adentro");
  item("monte", "Doblar hacia afuera");
  item("pegar", "Pegar aquí");
  // Regla de control: debe medir 5 cm al imprimir.
  const rx = hoja.w - MARGEN - 5, ry = y0 + 1.42;
  ctx.save();
  ctx.strokeStyle = "#2a1d14"; ctx.lineWidth = Math.max(1, 0.02 * k);
  ctx.beginPath();
  ctx.moveTo(rx * k, ry * k); ctx.lineTo((rx + 5) * k, ry * k);
  for (let i = 0; i <= 5; i++) { ctx.moveTo((rx + i) * k, (ry - (i % 5 ? 0.1 : 0.18)) * k); ctx.lineTo((rx + i) * k, ry * k); }
  ctx.stroke();
  ctx.fillStyle = "#7a6656"; ctx.font = fuente(k, 0.2, 700); ctx.textAlign = "right"; ctx.textBaseline = "bottom";
  ctx.fillText("Esta línea debe medir 5 cm", (rx - 0.15) * k, (ry + 0.06) * k);
  ctx.restore();
  ctx.fillStyle = "#e9e1d8";
  ctx.fillRect(MARGEN * k, (MARGEN + ENCABEZADO - 0.12) * k, (hoja.w - 2 * MARGEN) * k, Math.max(1, 0.02 * k));
}

function recortarTexto(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 3 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

/** Dibuja una hoja de piezas en un lienzo nuevo a k px por cm. */
export function dibujarHoja(pagina, hoja, k, titulo, n, total) {
  const c = document.createElement("canvas");
  c.width = Math.round(hoja.w * k); c.height = Math.round(hoja.h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  encabezado(ctx, k, hoja, titulo, n, total);
  const ox = MARGEN, oy = MARGEN + ENCABEZADO;
  for (const it of pagina.piezas) {
    ctx.save();
    ctx.translate((ox + it.x) * k, (oy + it.y) * k);
    if (it.giro) { ctx.translate(it.w * k, 0); ctx.rotate(Math.PI / 2); }
    if (it.cotas) {
      cotasPieza(ctx, k, it.p);
      ctx.translate(0, COTA * k);
    }
    it.p.dibujar(ctx, k);
    if (!it.cotas && it.p.medida) medidaDentro(ctx, k, it.p);
    ctx.restore();
  }
  pieMarca(ctx, k, hoja);
  return c;
}

/* ---------- hoja de instrucciones ---------- */

function parrafo(ctx, k, s, x, y, ancho, tam = 0.3, color = "#3a2a1e", peso = 500) {
  ctx.save();
  ctx.fillStyle = color; ctx.font = fuente(k, tam, peso); ctx.textBaseline = "top"; ctx.textAlign = "left";
  const palabras = s.split(" ");
  let lineaAct = "", yy = y;
  const alto = tam * 1.45;
  for (const p of palabras) {
    const prueba = lineaAct ? lineaAct + " " + p : p;
    if (ctx.measureText(prueba).width > ancho * k && lineaAct) {
      ctx.fillText(lineaAct, x * k, yy * k);
      lineaAct = p; yy += alto;
    } else lineaAct = prueba;
  }
  if (lineaAct) { ctx.fillText(lineaAct, x * k, yy * k); yy += alto; }
  ctx.restore();
  return yy;
}

const cm = (v) => v.toFixed(1).replace(".", ",") + " cm";

/** Pasos de armado según el mecanismo. */
export function pasos(montaje) {
  if (montaje.mecanismo === "escalon") {
    return [
      "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba debe medir 5 cm.",
      "Recorta la tarjeta por su borde exterior.",
      "Corta las dos líneas verticales del escalón y la silueta de la figura por encima de la línea del medio. No cortes la base de la figura.",
      "Dobla la tarjeta por la mitad hacia adentro (línea azul), con el dibujo hacia dentro.",
      "Empuja el escalón hacia adentro: su línea del medio se dobla hacia afuera (línea naranja) y las dos líneas de sus extremos hacia adentro (líneas azules). Cierra y aprieta bien.",
      "Pon pegante en la parte de atrás de la tarjeta, pero NO detrás del escalón. La mitad de arriba va en la hoja izquierda y la de abajo en la derecha, con el doblez justo sobre el lomo.",
      "Abre el cuaderno en L (90°) para ver la figura de pie. Abierto del todo (180°), el escalón se aplana."
    ];
  }
  const varias = montaje.posiciones.length > 1;
  const S = montaje.suelo;
  if (S) {
    const man = montaje.manuales || [];
    const hayV = montaje.posiciones.length > 0;
    const pies = man.some(m => m.tipo === "pie"), solapas = man.some(m => m.tipo === "solapa");
    return [
      "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba debe medir 5 cm.",
      "Recorta las dos mitades del suelo. Con el cuaderno abierto, pega cada una en su hoja: el borde que dice «LOMO» va justo contra el lomo, a " + cm(S.oy) + " del borde inferior.",
      ...(hayV ? [
        "Recorta las piezas que se levantan solas (las de pestañas a los lados) por la línea continua, con sus pestañas grises.",
        "Dobla la línea central de cada una hacia atrás (línea naranja) y luego las pestañas grises, también hacia atrás.",
        "Las líneas blancas del suelo muestran dónde va cada pestaña; el número es el de la pieza. Pega las pestañas sobre ellas, con la figura mirando hacia ti" + (varias ? ". Empieza por la de atrás (la de número más bajo)." : ".")
      ] : []),
      ...(man.length ? [
        "Recorta " + [pies ? "las figuras de pie" : "", solapas ? "las solapas" : ""].filter(Boolean).join(" y ") + ". Dobla por la línea punteada y pega solo la pestaña gris en el recuadro «PEGAR» del suelo que tiene su mismo número."
      ] : []),
      ...(pies ? ["Las figuras de pie se levantan con la mano: marca bien el doblez para que queden paradas. Al cerrar el cuaderno se acuestan hacia atrás."] : []),
      ...(solapas ? ["Las solapas se levantan para descubrir lo que hay debajo (una imagen o un espacio para escribir)."] : []),
      ...(S.marcos.length ? ["Pega fotos o dibujos en los marcos del suelo, o escribe en ellos."] : []),
      hayV ? "Cierra el cuaderno despacio para que todo se doble solo. Al abrirlo, ¡el escenario se levanta!" : "Cierra el cuaderno despacio, acostando antes las figuras de pie. ¡Tu escenario queda listo!"
    ];
  }
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba debe medir 5 cm.",
    "Recorta cada pieza por la línea continua, con sus pestañas grises. Recorta también la escuadra.",
    "Dobla la línea central de cada pieza hacia atrás (línea naranja) y luego las pestañas grises, también hacia atrás.",
    "Abre el cuaderno del todo (180°). Sobre el lomo, marca el punto de " + (varias ? "cada capa" : "la figura") + " a la distancia del borde inferior que dice la tabla.",
    "Pon la escuadra con su lado «lomo» sobre el lomo y su punta en la marca. Traza la línea inclinada hacia arriba (lejos de ti) en la hoja derecha; voltea la escuadra y repite en la izquierda.",
    "Pon pegante en las pestañas y pégalas sobre esas líneas, con la figura mirando hacia ti" + (varias ? ". Empieza por la capa de atrás (la de número más bajo)." : "."),
    "Cierra el cuaderno despacio para que todo se doble solo. Al abrirlo, ¡la escena se levanta!"
  ];
}

/** Hoja de instrucciones (tabla de medidas, plano del cuaderno y pasos). */
export function dibujarInstrucciones(montaje, hoja, k, titulo, n, total) {
  const c = document.createElement("canvas");
  c.width = Math.round(hoja.w * k); c.height = Math.round(hoja.h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  encabezado(ctx, k, hoja, titulo, n, total);
  const x0 = MARGEN, ancho = hoja.w - 2 * MARGEN;
  let y = MARGEN + ENCABEZADO + 0.3;

  ctx.save();
  ctx.fillStyle = "#2a1d14"; ctx.font = "600 " + Math.round(0.62 * k) + "px Fraunces, Georgia, serif"; ctx.textBaseline = "top";
  ctx.fillText("Cómo armar tu página pop 3D", x0 * k, y * k);
  ctx.restore();
  y += 1.0;

  // Plano del cuaderno (a escala) con las líneas de pegado.
  const planoAlto = 6.2;
  const { W, H } = montaje;
  const esc = Math.min(planoAlto / H, (ancho * 0.48) / (2 * W));
  const pw = 2 * W * esc, ph = H * esc, px0 = x0, py0 = y;
  ctx.save();
  ctx.fillStyle = "#faf6f0"; ctx.strokeStyle = "#b8a593"; ctx.lineWidth = Math.max(1, 0.02 * k);
  ctx.fillRect(px0 * k, py0 * k, pw * k, ph * k);
  ctx.strokeRect(px0 * k, py0 * k, pw * k, ph * k);
  ctx.setLineDash([0.12 * k, 0.1 * k]);
  ctx.beginPath(); ctx.moveTo((px0 + pw / 2) * k, py0 * k); ctx.lineTo((px0 + pw / 2) * k, (py0 + ph) * k); ctx.stroke();
  ctx.restore();
  const gx = px0 + pw / 2;
  const P = (s, yy) => [gx + s * esc, py0 + ph - yy * esc]; // s: + derecha, yy desde el borde inferior
  if (montaje.mecanismo === "escalon") {
    const T = montaje.tarjeta;
    if (T) {
      const y1 = (H - T.Wc) / 2;
      ctx.save();
      ctx.fillStyle = "#f3dfc2";
      const [ax, ay] = P(-T.D, y1 + T.Wc), [bx, by] = P(T.D, y1);
      ctx.fillRect(ax * k, ay * k, (bx - ax) * k, (by - ay) * k);
      ctx.restore();
      texto2(ctx, k, "tarjeta", gx, py0 + ph / 2, 0.24);
    }
  } else {
    const S = montaje.suelo;
    if (S) {
      // El suelo y sus marcos, a escala.
      const [ax, ay] = P(-S.fw, S.oy + S.fh), [bx, by] = P(S.fw, S.oy);
      ctx.save();
      ctx.fillStyle = "#eef0e2";
      ctx.fillRect(ax * k, ay * k, (bx - ax) * k, (by - ay) * k);
      ctx.strokeStyle = "#b8a593"; ctx.lineWidth = Math.max(1, 0.015 * k);
      for (const r of S.marcos) {
        const [mx, my] = P(r.x - S.fw, S.oy + S.fh - r.y);
        ctx.strokeRect(mx * k, my * k, r.w * esc * k, r.h * esc * k);
      }
      // Elementos: lo que ocupan (claro) y su recuadro de pegar (con número).
      const rect = (r, relleno, borde) => {
        const [mx, my] = P(r.x - S.fw, S.oy + S.fh - r.y);
        ctx.fillStyle = relleno; ctx.fillRect(mx * k, my * k, r.w * esc * k, r.h * esc * k);
        if (borde) { ctx.strokeStyle = borde; ctx.strokeRect(mx * k, my * k, r.w * esc * k, r.h * esc * k); }
        return [mx + (r.w * esc) / 2, my + (r.h * esc) / 2];
      };
      for (const p of montaje.planas || []) rect(p.huella.ocupa, "rgba(120,140,170,0.22)", "#8fa0b8");
      for (const m of montaje.manuales || []) {
        rect(m.huella.ocupa, "rgba(224,120,47,0.15)", "#e0a070");
        const [cx, cy] = rect(m.huella.pega, "#c0410c", null);
        texto2(ctx, k, String(m.numero), cx, cy - 0.28, 0.2, "#c0410c");
      }
      ctx.restore();
    }
    const ra = montaje.alfa * Math.PI / 180;
    montaje.posiciones.forEach(p => {
      const O = P(0, p.y0);
      const R = P(p.largoDer * Math.sin(ra), p.y0 + p.largoDer * Math.cos(ra));
      const L = P(-p.largoIzq * Math.sin(ra), p.y0 + p.largoIzq * Math.cos(ra));
      ctx.save();
      ctx.strokeStyle = "#c0410c"; ctx.lineWidth = Math.max(1.5, 0.04 * k);
      ctx.beginPath(); ctx.moveTo(L[0] * k, L[1] * k); ctx.lineTo(O[0] * k, O[1] * k); ctx.lineTo(R[0] * k, R[1] * k); ctx.stroke();
      ctx.fillStyle = "#3a2a1e";
      ctx.beginPath(); ctx.arc(O[0] * k, O[1] * k, 0.07 * k, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      texto2(ctx, k, String(p.numero), O[0] + 0.25, O[1] + 0.05, 0.22, "#c0410c");
    });
  }
  texto2(ctx, k, "borde inferior (hacia ti)", gx, py0 + ph + 0.3, 0.2, "#8a7b6e");

  // Tabla de medidas a la derecha del plano.
  const tx = px0 + pw + 0.8, tw = x0 + ancho - tx;
  let ty = py0;
  ctx.save();
  ctx.fillStyle = "#2a1d14"; ctx.font = fuente(k, 0.32, 800); ctx.textBaseline = "top";
  ctx.fillText(montaje.mecanismo === "escalon" ? "Medidas" : "Dónde pegar cada pieza", tx * k, ty * k);
  ctx.restore();
  ty += 0.6;
  if (montaje.mecanismo === "escalon") {
    const T = montaje.tarjeta;
    if (T) {
      ty = parrafo(ctx, k, "Tarjeta: " + cm(T.Wc) + " × " + cm(2 * T.D) + ". Doblez centrado sobre el lomo, a " + cm((H - T.Wc) / 2) + " de cada borde.", tx, ty, tw, 0.27);
      if (T.fig) ty = parrafo(ctx, k, "Escalón: " + cm(T.w) + " de ancho y " + cm(T.a) + " de alto. La figura mide " + cm(T.fig.alto) + ".", tx, ty + 0.1, tw, 0.27);
    }
  } else {
    ty = parrafo(ctx, k, montaje.suelo
      ? "Las líneas de pegado ya vienen impresas en el suelo (" + montaje.alfa + "° con el lomo). Suelo: " + cm(montaje.suelo.fw) + " × " + cm(montaje.suelo.fh) + " por hoja."
      : "Ángulo de las líneas con el lomo: " + montaje.alfa + "° (usa la escuadra).", tx, ty, tw, 0.27);
    ty += 0.15;
    for (const p of montaje.posiciones) {
      ty = parrafo(ctx, k, p.numero + ". " + p.nombre + ": punto a " + cm(p.y0) + " del borde inferior. Líneas de " + cm(p.largoIzq) + " (izq.) y " + cm(p.largoDer) + " (der.).", tx, ty, tw, 0.27);
      ty += 0.08;
    }
    const S = montaje.suelo;
    for (const m of montaje.manuales || []) {
      const hoja = m.huella.pega.x + m.huella.pega.w / 2 < S.fw ? "hoja izquierda" : "hoja derecha";
      ty = parrafo(ctx, k, m.numero + ". " + (m.el.nombre || (m.tipo === "pie" ? "Figura de pie" : "Solapa")) + " (" + (m.tipo === "pie" ? "de pie, se levanta a mano" : "solapa") + "): recuadro " + m.numero + " del suelo, " + hoja + ".", tx, ty, tw, 0.27);
      ty += 0.08;
    }
    if ((montaje.planas || []).length) {
      ty = parrafo(ctx, k, "Imágenes ya impresas en el suelo: " + montaje.planas.map(p => p.el.nombre).join(", ") + ".", tx, ty, tw, 0.27);
    }
  }
  y = Math.max(py0 + ph + 0.9, ty + 0.3);

  // Pasos.
  ctx.save();
  ctx.fillStyle = "#2a1d14"; ctx.font = fuente(k, 0.34, 800); ctx.textBaseline = "top";
  ctx.fillText("Pasos", x0 * k, y * k);
  ctx.restore();
  y += 0.65;
  pasos(montaje).forEach((s, i) => {
    ctx.save();
    ctx.fillStyle = "#c0410c";
    ctx.beginPath(); ctx.arc((x0 + 0.3) * k, (y + 0.22) * k, 0.26 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = fuente(k, 0.28, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), (x0 + 0.3) * k, (y + 0.23) * k);
    ctx.restore();
    y = parrafo(ctx, k, s, x0 + 0.85, y, ancho - 0.85, 0.3) + 0.28;
  });
  pieMarca(ctx, k, hoja);
  return c;
}

function texto2(ctx, k, s, x, y, tam, color = "#5b4a3d") {
  ctx.save();
  ctx.fillStyle = color; ctx.font = fuente(k, tam, 700); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(s, x * k, y * k);
  ctx.restore();
}

/* ---------- todas las hojas ---------- */

/** Lienzos de todas las hojas (instrucciones primero, si se piden). */
export function hojas(montaje, hoja, k, titulo, conInstrucciones) {
  const pags = paginar(montaje.piezas, hoja);
  const total = pags.length + (conInstrucciones ? 1 : 0);
  const out = [];
  if (conInstrucciones) out.push(dibujarInstrucciones(montaje, hoja, k, titulo, 1, total));
  pags.forEach((p, i) => out.push(dibujarHoja(p, hoja, k, titulo, i + 1 + (conInstrucciones ? 1 : 0), total)));
  return out;
}

export const totalHojas = (montaje, hoja, conInstrucciones) =>
  (montaje.piezas.length ? paginar(montaje.piezas, hoja).length : 0) + (conInstrucciones && montaje.piezas.length ? 1 : 0);

/* ---------- PDF mínimo: una imagen JPEG por página ---------- */

function bytesDeDataURL(url) {
  const b = atob(url.split(",")[1]);
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/** Texto PDF en UTF-16BE (para tildes y eñes en el título). */
function textoPDF(s) {
  let hex = "FEFF";
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c > 0xffff) { const v = c - 0x10000; hex += (0xd800 + (v >> 10)).toString(16).padStart(4, "0") + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, "0"); }
    else hex += c.toString(16).padStart(4, "0");
  }
  return "<" + hex.toUpperCase() + ">";
}

/** Lienzos → Blob PDF del tamaño de la hoja (cm). */
export function crearPDF(lienzos, hoja, titulo) {
  const enc = new TextEncoder();
  const partes = [];
  let largo = 0;
  const offsets = [];
  const poner = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; partes.push(b); largo += b.length; };
  const obj = (n, cuerpo) => { offsets[n] = largo; poner(n + " 0 obj\n"); cuerpo(); poner("\nendobj\n"); };

  const wpt = (hoja.w / 2.54 * 72).toFixed(2), hpt = (hoja.h / 2.54 * 72).toFixed(2);
  const n = lienzos.length;
  // 1 catálogo, 2 páginas, 3 info; por página: página, contenido, imagen.
  const idPag = (i) => 4 + i * 3;
  poner("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => poner("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => poner("<< /Type /Pages /Count " + n + " /Kids [" + lienzos.map((_, i) => idPag(i) + " 0 R").join(" ") + "] >>"));
  obj(3, () => poner("<< /Title " + textoPDF(titulo || "Página pop 3D") + " /Creator " + textoPDF("Crea+ · Res Cogitans") + " >>"));
  lienzos.forEach((c, i) => {
    const jpg = c.jpg || bytesDeDataURL(c.toDataURL("image/jpeg", 0.9)); // Murales entrega el JPG ya hecho, hoja por hoja (ahorra memoria).
    const p = idPag(i);
    const contenido = "q " + wpt + " 0 0 " + hpt + " 0 0 cm /Im0 Do Q";
    obj(p, () => poner("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + wpt + " " + hpt + "] /Resources << /XObject << /Im0 " + (p + 2) + " 0 R >> >> /Contents " + (p + 1) + " 0 R >>"));
    obj(p + 1, () => { poner("<< /Length " + contenido.length + " >>\nstream\n" + contenido + "\nendstream"); });
    obj(p + 2, () => {
      poner("<< /Type /XObject /Subtype /Image /Width " + c.width + " /Height " + c.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpg.length + " >>\nstream\n");
      poner(jpg);
      poner("\nendstream");
    });
  });
  const total = 4 + n * 3;
  const xref = largo;
  let tabla = "xref\n0 " + total + "\n0000000000 65535 f \n";
  for (let i = 1; i < total; i++) tabla += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  poner(tabla + "trailer\n<< /Size " + total + " /Root 1 0 R /Info 3 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  return new Blob(partes, { type: "application/pdf" });
}

/** Descarga un Blob con el nombre dado. */
export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Nombre de archivo seguro a partir del título. */
export function nombreArchivo(titulo, ext) {
  const base = (titulo || "pagina-pop-3d").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase().slice(0, 60) || "pagina-pop-3d";
  return base + ext;
}

// Reexporta para la vista previa de la leyenda en el editor.
export { ESTILOS, trazarPoligono };
