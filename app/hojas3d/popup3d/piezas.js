// piezas.js — de las capas recortadas a piezas reales (en centímetros):
// figuras con su borde blanco, mecanismos (capas paralelas, pliegue en V,
// corte y doblez), posiciones en el cuaderno, alertas y dibujo de cada pieza.
//
// Sistema del cuaderno abierto (para cálculos y vista 3D):
//   lomo = eje y (0 = borde inferior, cerca del estudiante; H = borde superior)
//   hoja derecha hacia +x, «arriba» (fuera de la hoja) = +z.

import * as M from "./mascara.js";

/* ---------- catálogos ---------- */

export const HOJAS = {
  carta: { nombre: "Carta", w: 21.59, h: 27.94 },
  a4: { nombre: "A4", w: 21.0, h: 29.7 },
  oficio: { nombre: "Oficio", w: 21.59, h: 33.02 }
};

export const CUADERNOS = {
  grande: { nombre: "Cuaderno grande", w: 20.5, h: 27.5 },
  pequeno: { nombre: "Cuaderno pequeño", w: 16.5, h: 21.5 },
  mediacarta: { nombre: "Media carta", w: 14.0, h: 21.5 },
  otro: { nombre: "Otra medida" }
};

export const MECANISMOS = {
  capas: { nombre: "Capas paralelas", corto: "A", resumen: "La foto se separa en 2 a 4 planos que se levantan a distintas profundidades.", apertura: 180 },
  v: { nombre: "Pliegue en V", corto: "B", resumen: "Una figura grande se levanta desde el lomo al abrir el cuaderno.", apertura: 180 },
  escalon: { nombre: "Corte y doblez", corto: "C", resumen: "Una tarjeta que solo se corta y se dobla: la figura sube en un escalón.", apertura: 90 }
};

export const NIVELES = ["Detallado", "Normal", "Sencillo"];
export const IMPRESION = { color: "A color", gris: "Escala de grises", contorno: "Contornos para colorear" };

/** Margen del papel y franja del encabezado de cada hoja (cm). */
export const MARGEN = 1.0, ENCABEZADO = 1.7;
const PESTANA = 1.2;   // alto de las pestañas de pegado (cm)
const HOLGURA = 0.35;  // distancia mínima a los bordes del cuaderno (cm)

export function medidasCuaderno(e) {
  const c = CUADERNOS[e.cuaderno];
  if (c && c.w) return { W: c.w, H: c.h };
  return { W: clamp(+e.cuadernoW || 20, 8, 40), H: clamp(+e.cuadernoH || 27, 10, 45) };
}
export const areaUtil = (hoja) => ({ w: hoja.w - 2 * MARGEN, h: hoja.h - 2 * MARGEN - ENCABEZADO });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- capas por mecanismo ---------- */

export const NOMBRES_CAPAS = { 2: ["Fondo", "Frente"], 3: ["Fondo", "Medio", "Frente"], 4: ["Fondo", "Atrás", "Adelante", "Frente"] };

/* ---------- figura: máscara → pieza con borde blanco ---------- */

const RADIO_NIVEL = [0, 0.08, 0.22];   // suavizado de la silueta (cm)
const EPS_NIVEL = [0.025, 0.05, 0.1];  // simplificación del contorno (cm)
export const RES = 64;                 // resolución del arte de cada pieza (px por cm)

/**
 * Convierte una capa en figura recortable.
 *   capa:   { m, alto (cm), nombre }
 *   fuente: { w, h, lienzo (imagen grande) }
 *   o:      { borde (cm), nivel, impresion, base (true = franja de apoyo abajo) }
 * Devuelve null si la capa está vacía.
 */
export function procesarFigura(capa, fuente, o) {
  const { w, h } = fuente;
  const b = M.caja(capa.m, w, h);
  if (!b) return null;
  const altoPx = b.y1 - b.y0 + 1;
  const kpx = altoPx / Math.max(1, capa.alto);           // píxeles de máscara por cm
  const borde = Math.max(0, o.borde) * kpx;
  const pad = Math.ceil(borde + 0.9 * kpx) + 3;
  const g = M.recortar(capa.m, w, h, b, pad);
  const gw = g.w, gh = g.h;

  // Silueta de la imagen (suavizada según el nivel) y región de corte con borde.
  let img = g.m;
  const rs = RADIO_NIVEL[o.nivel || 0] * kpx;
  if (rs >= 1) img = M.abrir(M.cerrar(img, gw, gh, rs), gw, gh, rs * 0.8);
  if (M.vacia(img)) img = g.m;
  let corte = M.rellenarHuecos(M.dilatar(img, gw, gh, Math.max(borde, 0.5)), gw, gh);

  // Base: la fila más baja; se añade una franja de apoyo de lado a lado.
  const bc = M.caja(corte, gw, gh);
  const yb = bc.y1;
  if (o.base !== false) {
    const banda = Math.max(2, Math.round(0.45 * kpx));
    for (let y = Math.max(0, yb - banda + 1); y <= yb; y++) corte.fill(1, y * gw + bc.x0, y * gw + bc.x1 + 1);
  }
  const con = M.conectadoA(corte, gw, gh, yb);
  corte = M.rellenarHuecos(con.m, gw, gh);
  const bb = M.caja(corte, gw, gh);

  // Contorno en cm: x desde el pliegue central, y hacia arriba desde la base.
  const xf = (bb.x0 + bb.x1 + 1) / 2, yBase = bb.y1 + 1;
  let pts = M.simplificar(M.contorno(corte, gw, gh), EPS_NIVEL[o.nivel || 0] * kpx);
  if ((o.nivel || 0) >= 1) pts = M.suavizar(pts, 2, (o.nivel === 2 ? 0.25 : 0.12) * kpx);
  const contorno = pts.map(([x, y]) => [(x - xf) / kpx, (yBase - y) / kpx]);
  const wL = (xf - bb.x0) / kpx, wR = (bb.x1 + 1 - xf) / kpx, alto = (yBase - bb.y0) / kpx;

  // Arte de la pieza: región blanca + imagen recortada por la silueta.
  const K = RES, s = K / kpx;
  const aw = Math.max(1, Math.round((wL + wR) * K)), ah = Math.max(1, Math.round(alto * K));
  const arte = document.createElement("canvas");
  arte.width = aw; arte.height = ah;
  const ctx = arte.getContext("2d");
  ctx.fillStyle = "#fff";
  trazarPoligono(ctx, contorno.map(([x, y]) => [(x + wL) * K, (alto - y) * K]));
  ctx.fill();

  const tmp = document.createElement("canvas");
  tmp.width = aw; tmp.height = ah;
  const t = tmp.getContext("2d");
  const dx = (pad - b.x0 - bb.x0) * s, dy = (pad - b.y0 - bb.y0) * s;
  t.imageSmoothingQuality = "high";
  t.drawImage(fuente.lienzo, dx, dy, w * s, h * s);
  t.globalCompositeOperation = "destination-in";
  t.imageSmoothingEnabled = true;
  t.drawImage(M.aLienzo(img, gw, gh), -bb.x0 * s, -bb.y0 * s, gw * s, gh * s);
  t.globalCompositeOperation = "source-over";
  if (o.impresion === "gris") aGris(tmp);
  else if (o.impresion === "contorno") aContorno(tmp);
  ctx.drawImage(tmp, 0, 0);

  // Altura sobre el pliegue central (para el doblez del medio).
  const colC = Math.round(xf);
  let top = yBase;
  for (let y = 0; y < gh; y++) if (corte[y * gw + colC]) { top = y; break; }

  return {
    nombre: capa.nombre, contorno, wL, wR, alto, ancho: wL + wR,
    altoCentro: (yBase - top) / kpx, arte, sueltas: con.sueltas
  };
}

/**
 * Fondo de la tarjeta (mecanismo C): la imagen recortada por la máscara, sin
 * borde ni base; luego se ajusta a la mitad superior de la tarjeta.
 */
export function procesarFondo(capa, fuente, o) {
  const { w, h } = fuente;
  const b = M.caja(capa.m, w, h);
  if (!b) return null;
  const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
  const esc = Math.min(1600 / bw, 1600 / bh, fuente.lienzo.width / w);
  const arte = document.createElement("canvas");
  arte.width = Math.max(1, Math.round(bw * esc)); arte.height = Math.max(1, Math.round(bh * esc));
  const ctx = arte.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fuente.lienzo, -b.x0 * esc, -b.y0 * esc, w * esc, h * esc);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(M.aLienzo(capa.m, w, h), -b.x0 * esc, -b.y0 * esc, w * esc, h * esc);
  ctx.globalCompositeOperation = "source-over";
  if (o.impresion === "gris") aGris(arte);
  else if (o.impresion === "contorno") aContorno(arte);
  return { nombre: capa.nombre, arte, fondo: true, sueltas: 0 };
}

/**
 * Texto impreso sobre una pieza (nombre, fecha, dato): una etiqueta clara,
 * recortada por la silueta para que nunca se salga del corte.
 *   pos: [x, y] centro elegido por el docente (fracciones del arte) o null:
 *        entonces va solo a la parte más ancha, cerca de la base.
 * Devuelve una copia de la figura con el arte nuevo (no toca la del caché) y
 * `leyendaCaja` { x, y, w, h } (fracciones) para poder arrastrar la etiqueta.
 */
export function conLeyenda(fig, texto, anchoCm = 0, pos = null) {
  texto = String(texto || "").trim();
  if (!fig || !fig.arte || !texto) return fig;
  const src = fig.arte, W = src.width, H = src.height;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.drawImage(src, 0, 0);
  // Escala: px por cm (las figuras traen sus medidas; los fondos, no).
  const K = anchoCm > 0 ? W / anchoCm : fig.alto ? H / fig.alto : RES;
  const altoCm = H / K, anchoPieza = W / K;
  const manual = Array.isArray(pos) && pos.length === 2 && pos.every(Number.isFinite);
  const cx = manual ? Math.max(0, Math.min(1, pos[0])) * W : fig.wL != null ? fig.wL * K : W / 2;
  // Ancho libre de cada fila alrededor de cx (la silueta puede ser angosta:
  // un tronco, unas piernas), para que el texto quepa dentro de la pieza.
  const alfa = src.getContext("2d").getImageData(0, 0, W, H).data;
  const icx = Math.max(0, Math.min(W - 1, Math.round(cx)));
  const medio = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    const fila = y * W;
    if (alfa[(fila + icx) * 4 + 3] < 40) continue;
    let a = icx, b = icx;
    while (a > 0 && alfa[(fila + a - 1) * 4 + 3] >= 40) a--;
    while (b < W - 1 && alfa[(fila + b + 1) * 4 + 3] >= 40) b++;
    medio[y] = Math.min(cx - a, b + 1 - cx);
  }
  const libre = (y0, y1) => { let m = Infinity; for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) m = Math.min(m, medio[y]); return m === Infinity ? 0 : 2 * m * 0.92; };
  const yFondo = H - Math.max(0.55 * K, altoCm * 0.08 * K);   // por encima de la base
  let maxW = Math.max(1, (fig.wL != null && !manual ? Math.min(fig.wL, fig.wR) * 2 : anchoPieza) * 0.88 * K);
  // Corta en hasta 2 líneas y elige el tamaño de letra que quepa.
  let fs = Math.max(0.3, Math.min(0.85, altoCm * 0.1)) * K;
  const fuente = (s) => "800 " + Math.round(s) + "px Manrope, Arial, sans-serif";
  const partir = () => {
    ctx.font = fuente(fs);
    if (ctx.measureText(texto).width <= maxW) return [texto];
    const pal = texto.split(/\s+/);
    if (pal.length < 2) return [texto];
    let mejor = null;
    for (let i = 1; i < pal.length; i++) {
      const l = [pal.slice(0, i).join(" "), pal.slice(i).join(" ")];
      const w = Math.max(...l.map(x => ctx.measureText(x).width));
      if (!mejor || w < mejor.w) mejor = { l, w };
    }
    return mejor.l;
  };
  const minFs = 0.22 * K;
  let lineas, tw, lh, padX, padY, bw, bh, yc;
  const medir = () => {
    ctx.font = fuente(fs);
    tw = Math.max(...lineas.map(x => ctx.measureText(x).width));
    lh = fs * 1.15; padX = fs * 0.45; padY = fs * 0.3;
    bw = tw + 2 * padX; bh = lineas.length * lh + 2 * padY;
  };
  for (let n = 0; n < 10; n++) {
    lineas = partir();
    medir();
    let mejor;
    if (manual) {
      // Donde lo puso el docente: solo se ajusta el tamaño para que quepa.
      yc = Math.max(bh / 2, Math.min(H - bh / 2, pos[1] * H));
      const a = libre(yc - bh / 2, yc + bh / 2);
      // Fuera de la silueta no hay ancho: se deja un tamaño razonable.
      mejor = { yc, ancho: a > K ? a : Math.max(2 * K, W * 0.5) };
    } else {
      // La franja más ancha entre la base y el 30 % de arriba (se prefiere abajo).
      mejor = { yc: Math.max(bh / 2 + 2, yFondo - bh / 2), ancho: -1 };
      const paso = Math.max(2, bh / 5);
      for (let y = yFondo - bh / 2; y - bh / 2 >= H * 0.3; y -= paso) {
        const a = libre(y - bh / 2, y + bh / 2);
        if (a > mejor.ancho * 1.12) mejor = { yc: y, ancho: a };
      }
      yc = mejor.yc;
    }
    if (bw <= mejor.ancho || fs <= minFs) break;
    // No cabe: se achica la letra (y se permite partir en 2 líneas).
    maxW = Math.max(1, mejor.ancho - 2 * padX);
    fs = Math.max(minFs, fs * Math.max(0.6, mejor.ancho / bw));
  }
  medir();
  // Aun con la letra mínima: las letras se estrechan para caber (fillText con ancho máximo).
  if (tw > maxW) { tw = maxW; bw = tw + 2 * padX; }
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  const r = Math.min(bh / 2, fs * 0.4);
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2 + r, yc - bh / 2);
  ctx.arcTo(cx + bw / 2, yc - bh / 2, cx + bw / 2, yc + bh / 2, r);
  ctx.arcTo(cx + bw / 2, yc + bh / 2, cx - bw / 2, yc + bh / 2, r);
  ctx.arcTo(cx - bw / 2, yc + bh / 2, cx - bw / 2, yc - bh / 2, r);
  ctx.arcTo(cx - bw / 2, yc - bh / 2, cx + bw / 2, yc - bh / 2, r);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = Math.max(1, fs * 0.07); ctx.strokeStyle = "#2a1c12"; ctx.stroke();
  ctx.fillStyle = "#2a1c12"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  lineas.forEach((l, i) => ctx.fillText(l, cx, yc - bh / 2 + padY + lh * (i + 0.5), maxW));
  ctx.restore();
  return { ...fig, arte: c, leyendaCaja: { x: (cx - bw / 2) / W, y: (yc - bh / 2) / H, w: bw / W, h: bh / H } };
}

/** Imagen → escala de grises (en el lugar). */
export function aGris(c) {
  const ctx = c.getContext("2d");
  const im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(im, 0, 0);
}

/** Imagen → líneas negras sobre blanco (bordes de Sobel), para colorear. */
export function aContorno(c) {
  const ctx = c.getContext("2d");
  const W = c.width, H = c.height;
  const im = ctx.getImageData(0, 0, W, H), d = im.data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  // Suavizado ligero para que no salga «ruido».
  const s = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    s[i] = (g[i] * 4 + g[i - 1] * 2 + g[i + 1] * 2 + g[i - W] * 2 + g[i + W] * 2 + g[i - W - 1] + g[i - W + 1] + g[i + W - 1] + g[i + W + 1]) / 16;
  }
  const mag = new Float32Array(W * H);
  let max = 1;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const gx = -s[i - W - 1] - 2 * s[i - 1] - s[i + W - 1] + s[i - W + 1] + 2 * s[i + 1] + s[i + W + 1];
    const gy = -s[i - W - 1] - 2 * s[i - W] - s[i - W + 1] + s[i + W - 1] + 2 * s[i + W] + s[i + W + 1];
    mag[i] = Math.hypot(gx, gy);
    if (mag[i] > max) max = mag[i];
  }
  const umbral = max * 0.16;
  for (let i = 0; i < W * H; i++) {
    const a = d[i * 4 + 3];
    // Borde de la silueta: también es línea.
    const x = i % W, y = (i - x) / W;
    const orilla = a > 127 && (x === 0 || y === 0 || x === W - 1 || y === H - 1 || d[(i - 1) * 4 + 3] < 128 || d[(i + 1) * 4 + 3] < 128 || d[(i - W) * 4 + 3] < 128 || d[(i + W) * 4 + 3] < 128);
    const v = orilla || mag[i] > umbral ? 25 : 255;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
  }
  ctx.putImageData(im, 0, 0);
}

export function trazarPoligono(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/* ---------- líneas de la plantilla ---------- */

export const ESTILOS = {
  corte: { color: "#1a1410", ancho: 0.03, guion: null },
  valle: { color: "#1f5fae", ancho: 0.028, guion: [0.28, 0.16] },
  monte: { color: "#c0410c", ancho: 0.028, guion: [0.32, 0.12, 0.05, 0.12] }
};
export const GRIS_PEGAR = "#e4ded6";

/** Dibuja una polilínea en cm (k = px por cm) con el estilo dado. */
export function linea(ctx, k, tipo, pts, cerrada = false) {
  const e = ESTILOS[tipo];
  ctx.save();
  ctx.strokeStyle = e.color;
  ctx.lineWidth = Math.max(1.2, e.ancho * k);
  ctx.lineCap = "butt"; ctx.lineJoin = "round";
  ctx.setLineDash(e.guion ? e.guion.map(v => v * k) : []);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
  if (cerrada) ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function insignia(ctx, k, x, y, n, color = "#3a2a1e") {
  const r = 0.32 * k;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x * k, y * k, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "800 " + Math.round(0.36 * k) + "px Manrope, Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(n), x * k, y * k + 0.02 * k);
  ctx.restore();
}

function texto(ctx, k, s, x, y, tam, color = "#5b4a3d", peso = 700, alin = "center") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = peso + " " + Math.max(8, Math.round(tam * k)) + "px Manrope, Arial, sans-serif";
  ctx.textAlign = alin; ctx.textBaseline = "middle";
  ctx.fillText(s, x * k, y * k);
  ctx.restore();
}

/* ---------- pieza en V (mecanismos A y B) ---------- */

function piezaV(f, numero) {
  const t = PESTANA;
  const pestanas = [[-f.wL + 0.15, -0.15], [0.15, f.wR - 0.15]].filter(([a, b]) => b - a >= 0.6);
  return {
    nombre: f.nombre, numero,
    ancho: f.ancho, alto: f.alto + t, medida: { ancho: f.ancho, alto: f.alto },
    dibujar(ctx, k) {
      // (x, y) de la pieza → cm de la hoja (arriba-izquierda = 0, 0)
      const P = ([x, y]) => [x + f.wL, f.alto - y];
      ctx.drawImage(f.arte, 0, 0, f.ancho * k, f.alto * k);
      // Pestañas de pegado.
      pestanas.forEach(([a, b], j) => {
        const ch = Math.min(t * 0.7, (b - a) / 2.6);
        const poli = [[a, 0], [b, 0], [b - ch, -t], [a + ch, -t]].map(P);
        ctx.save();
        ctx.fillStyle = GRIS_PEGAR;
        trazarPoligono(ctx, poli.map(([x, y]) => [x * k, y * k]));
        ctx.fill();
        ctx.restore();
        // Izquierda: «PEGAR»; derecha: el número de la pieza.
        if (j === pestanas.length - 1 && pestanas.length > 1) insignia(ctx, k, ...P([(a + b) / 2, -t / 2]), numero);
        else if (b - a > 1.5) texto(ctx, k, "PEGAR", ...P([(a + b) / 2, -t / 2]), 0.26, "#8a7b6e", 800);
        linea(ctx, k, "corte", [P([a, 0]), P([a + ch, -t]), P([b - ch, -t]), P([b, 0])]);
      });
      // Contorno de la figura.
      linea(ctx, k, "corte", f.contorno.map(P), true);
      // La base, donde van las pestañas, no se corta: se dobla.
      for (const [a, b] of pestanas) {
        ctx.save();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(2, 0.06 * k);
        ctx.beginPath(); ctx.moveTo(...P([a + 0.02, 0]).map(v => v * k)); ctx.lineTo(...P([b - 0.02, 0]).map(v => v * k)); ctx.stroke();
        ctx.restore();
        linea(ctx, k, "monte", [P([a, 0]), P([b, 0])]);
      }
      // Pliegue central (solo dentro de la figura).
      ctx.save();
      trazarPoligono(ctx, f.contorno.map(P).map(([x, y]) => [x * k, y * k]));
      ctx.clip();
      linea(ctx, k, "monte", [P([0, -0.05]), P([0, f.alto + 0.1])]);
      ctx.restore();
      // Con una sola pestaña, el número va en la base de la figura.
      if (pestanas.length < 2) insignia(ctx, k, ...P([0, 0.5]), numero);
    }
  };
}

/** Escuadra del ángulo de las líneas de pegado (A y B). */
function piezaEscuadra(alfa, numero) {
  const L = 7, r = alfa * Math.PI / 180;
  const tx = L * Math.sin(r), ty = L * Math.cos(r);
  const ancho = Math.max(tx, 2.2) + 0.2, alto = Math.max(ty, 1.2) + 0.2;
  return {
    nombre: "Escuadra", numero, ancho, alto, escuadra: true,
    dibujar(ctx, k) {
      // O abajo-izquierda (va sobre el punto del lomo); lado izquierdo = lomo.
      const O = [0.1, alto - 0.1], G = [0.1, alto - 0.1 - ty], T = [0.1 + tx, alto - 0.1 - ty];
      ctx.save();
      ctx.fillStyle = "#fff5e6";
      trazarPoligono(ctx, [O, G, T].map(([x, y]) => [x * k, y * k]));
      ctx.fill();
      ctx.restore();
      linea(ctx, k, "corte", [O, G, T], true);
      texto(ctx, k, alfa + "°", O[0] + 0.3, O[1] - Math.min(ty * 0.6, 0.95), 0.34, "#c0410c", 800, "left");
      texto(ctx, k, "lomo", G[0] + 0.12, (G[1] + O[1]) / 2 + 0.05, 0.22, "#8a7b6e", 700, "left");
      texto(ctx, k, "Escuadra", G[0] + tx * 0.55, G[1] + 0.32, 0.24, "#5b4a3d", 800, "center");
    }
  };
}

/* ---------- suelo impreso (escenarios) ---------- */

/**
 * Medidas del suelo: dos mitades de fw × fh (una por hoja del cuaderno),
 * centradas en alto y pegadas contra el lomo. Los marcos van abajo (hacia el
 * estudiante); las capas se levantan detrás de ellos (yMin, desde el borde
 * inferior del cuaderno).
 *   marcos: [{ x, y, w, h }] en cm del suelo completo (x: 0 = borde exterior
 *           izquierdo, fw = lomo; y: 0 = arriba).
 */
export function medidasSuelo(e) {
  const { W, H } = medidasCuaderno(e);
  const util = areaUtil(HOJAS[e.hoja] || HOJAS.carta);
  const fw = Math.min(W - 0.3, util.w), fh = Math.min(H - 0.6, util.h);
  const oy = (H - fh) / 2;
  const n = e.suelo ? e.suelo.marcos || 0 : 0;
  const marcos = [];
  let zona = 0;
  if (n) {
    const porPag = n / 2, gap = 0.9, ext = 1.0, lomo = 1.4;
    const disp = fw - ext - lomo;
    const mw = Math.max(2, Math.min((disp - gap * (porPag - 1)) / porPag, porPag === 1 ? 8.5 : 7));
    const mh = Math.max(2, Math.min(mw * 0.72, fh * 0.24, 5.5));
    const total = porPag * mw + (porPag - 1) * gap;
    const y = fh - 1.1 - mh;
    for (const lado of [0, 1]) {
      const x0 = lado === 0 ? ext + (disp - total) / 2 : fw + lomo + (disp - total) / 2;
      for (let j = 0; j < porPag; j++) marcos.push({ x: x0 + j * (mw + gap), y, w: mw, h: mh });
    }
    zona = 1.1 + mh + 0.9;
  }
  return { fw, fh, oy, marcos, yMin: n ? oy + zona : 0 };
}

/** Guía de pegado sobre el suelo: línea blanca con borde y su número. */
function guia(ctx, k, A, B, numero) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 0.2 * k;
  ctx.beginPath(); ctx.moveTo(A[0] * k, A[1] * k); ctx.lineTo(B[0] * k, B[1] * k); ctx.stroke();
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = Math.max(1, 0.03 * k);
  ctx.setLineDash([0.2 * k, 0.12 * k]);
  ctx.beginPath(); ctx.moveTo(A[0] * k, A[1] * k); ctx.lineTo(B[0] * k, B[1] * k); ctx.stroke();
  ctx.restore();
  insignia(ctx, k, B[0] + (B[0] - A[0]) / Math.max(0.01, Math.hypot(B[0] - A[0], B[1] - A[1])) * 0.45, B[1] + (B[1] - A[1]) / Math.max(0.01, Math.hypot(B[0] - A[0], B[1] - A[1])) * 0.45, numero, "#c0410c");
}

/* ---------- elementos libres: figuras de pie, imágenes pegadas, solapas ---------- */

export const ELEMENTOS = {
  pie: { nombre: "Figura de pie", resumen: "Se pega donde quieras con una pestaña y se levanta con la mano." },
  plana: { nombre: "Imagen pegada", resumen: "Va impresa directamente en el suelo: mapas, fotos, documentos." },
  solapa: { nombre: "Solapa para levantar", resumen: "Una tarjeta que se levanta para descubrir una imagen o un texto." }
};

/** Medidas (cm) de una imagen pegada: el ancho lo elige el docente. */
export function medidaPlana(el, f) {
  const w = el.alto;
  return { w, h: f && f.arte ? (w * f.arte.height) / f.arte.width : w * 0.75 };
}

/**
 * Rectángulos (cm del suelo completo) que ocupa cada elemento:
 *   pega  zona de la pestaña · ocupa  lo que cubre acostado o cerrado.
 */
export function huellaElemento(el, f) {
  if (el.tipo === "pie") {
    if (!f) return null;
    return {
      pega: { x: el.x - f.wL + 0.1, y: el.y, w: Math.max(0.5, f.ancho - 0.2), h: PESTANA },
      ocupa: { x: el.x - f.wL, y: el.y - f.alto, w: f.ancho, h: f.alto }
    };
  }
  if (el.tipo === "solapa") {
    const w = el.alto, h = el.h, top = el.y - h / 2;
    return { pega: { x: el.x - w / 2 + 0.1, y: top - PESTANA, w: w - 0.2, h: PESTANA }, ocupa: { x: el.x - w / 2, y: top, w, h } };
  }
  const m = medidaPlana(el, f);
  return { pega: null, ocupa: { x: el.x - m.w / 2, y: el.y - m.h / 2, w: m.w, h: m.h } };
}

/** Figura de pie: la figura con una pestaña abajo (doblez valle) para pegar en el suelo. */
function piezaPie(f, numero, nombre) {
  const t = PESTANA, a = -f.wL + 0.1, b = f.wR - 0.1;
  return {
    nombre, numero, ancho: f.ancho, alto: f.alto + t, medida: { ancho: f.ancho, alto: f.alto },
    dibujar(ctx, k) {
      const P = ([x, y]) => [x + f.wL, f.alto - y];
      ctx.drawImage(f.arte, 0, 0, f.ancho * k, f.alto * k);
      const poli = [[a, 0], [b, 0], [b, -t], [a, -t]].map(P);
      ctx.save();
      ctx.fillStyle = GRIS_PEGAR;
      trazarPoligono(ctx, poli.map(([x, y]) => [x * k, y * k]));
      ctx.fill();
      ctx.restore();
      if (b - a > 2.2) texto(ctx, k, "PEGAR", ...P([(a + b) / 2 - 0.5, -t / 2]), 0.26, "#8a7b6e", 800);
      insignia(ctx, k, ...P([b - 0.45, -t / 2]), numero);
      linea(ctx, k, "corte", [P([a, 0]), P([a, -t]), P([b, -t]), P([b, 0])]);
      linea(ctx, k, "corte", f.contorno.map(P), true);
      ctx.save();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(2, 0.06 * k);
      ctx.beginPath(); ctx.moveTo(...P([a + 0.02, 0]).map(v => v * k)); ctx.lineTo(...P([b - 0.02, 0]).map(v => v * k)); ctx.stroke();
      ctx.restore();
      linea(ctx, k, "valle", [P([a, 0]), P([b, 0])]);
    }
  };
}

/** Solapa: tarjeta con su pestaña arriba (bisagra) para pegar en el suelo. */
function piezaSolapa(el, arte, numero) {
  const t = PESTANA, w = el.alto, h = el.h;
  return {
    nombre: el.nombre || "Solapa", numero, ancho: w, alto: h + t, medida: { ancho: w, alto: h, y0: t },
    dibujar(ctx, k) {
      ctx.save();
      ctx.fillStyle = GRIS_PEGAR;
      ctx.fillRect(0.1 * k, 0, (w - 0.2) * k, t * k);
      ctx.restore();
      if (w > 3) texto(ctx, k, "PEGAR", w / 2 - 0.5, t / 2, 0.26, "#8a7b6e", 800);
      insignia(ctx, k, w - 0.55, t / 2, numero);
      if (arte) ctx.drawImage(arte, 0, t * k, w * k, h * k);
      linea(ctx, k, "corte", [[0.1, t], [0.1, 0], [w - 0.1, 0], [w - 0.1, t], [w, t], [w, t + h], [0, t + h], [0, t]], true);
      linea(ctx, k, "monte", [[0.1, t], [w - 0.1, t]]);
    }
  };
}

/** Recuadro de «pegar aquí» sobre el suelo, con el número de la pieza. */
function zonaPegar(ctx, k, r, numero) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = Math.max(1, 0.03 * k);
  ctx.setLineDash([0.18 * k, 0.12 * k]);
  ctx.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k);
  ctx.setLineDash([]);
  ctx.lineWidth = Math.max(1.5, 0.06 * k);
  ctx.beginPath(); ctx.moveTo(r.x * k, r.y * k); ctx.lineTo((r.x + r.w) * k, r.y * k); ctx.stroke();
  ctx.restore();
  if (r.w > 2.4) texto(ctx, k, "PEGAR", r.x + r.w / 2 - 0.3, r.y + r.h / 2, 0.24, "#5b4a3d", 800);
  insignia(ctx, k, r.x + (r.w > 2.4 ? r.w / 2 + 0.75 : r.w / 2), r.y + r.h / 2, numero, "#c0410c");
}

/** Media lámina de suelo (lado «izq» o «der») con las guías de pegado. */
function piezaSuelo(lado, S, posiciones, alfa) {
  const { fw, fh, oy, arte } = S;
  const ra = alfa * Math.PI / 180, sa = Math.sin(ra), ca = Math.cos(ra);
  const izq = lado === "izq";
  return {
    nombre: izq ? "Suelo izquierdo" : "Suelo derecho", numero: 0, ancho: fw, alto: fh, suelo: true, medida: { ancho: fw, alto: fh },
    dibujar(ctx, k) {
      if (arte) {
        const K = arte.height / fh;
        ctx.drawImage(arte, izq ? 0 : fw * K, 0, fw * K, fh * K, 0, 0, fw * k, fh * k);
      }
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, fw * k, fh * k); ctx.clip();
      for (const p of posiciones) {
        const Y = fh - (p.y0 - oy), largo = izq ? p.largoIzq : p.largoDer;
        if (Y < 0 || Y > fh || largo <= 0) continue;
        const X0 = izq ? fw : 0, dir = izq ? -1 : 1;
        guia(ctx, k, [X0, Y], [X0 + dir * largo * sa, Y - largo * ca], p.numero);
      }
      // Dónde va la pestaña de cada figura de pie y de cada solapa.
      const dx = izq ? 0 : -fw;
      for (const m of S.manuales || []) {
        if (m.huella && m.huella.pega) zonaPegar(ctx, k, { ...m.huella.pega, x: m.huella.pega.x + dx }, m.numero);
      }
      ctx.restore();
      // Rótulos: qué mitad es y cuál es el borde del lomo.
      const xl = izq ? fw - 0.3 : 0.3;
      ctx.save();
      ctx.translate(xl * k, 2.1 * k);
      ctx.rotate(izq ? Math.PI / 2 : -Math.PI / 2);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fillRect(-1.6 * k, -0.22 * k, 3.2 * k, 0.44 * k);
      ctx.restore();
      ctx.save();
      ctx.translate(xl * k, 2.1 * k);
      ctx.rotate(izq ? Math.PI / 2 : -Math.PI / 2);
      texto(ctx, k, "LOMO · " + (izq ? "IZQUIERDA" : "DERECHA"), 0, 0, 0.22, "#5b4a3d", 800);
      ctx.restore();
      linea(ctx, k, "corte", [[0, 0], [fw, 0], [fw, fh], [0, fh]], true);
    }
  };
}

/* ---------- montaje de los mecanismos ---------- */

/**
 * Calcula posiciones, piezas para imprimir, datos de la vista 3D y alertas.
 *   e:         estado (ajustes)
 *   figuras:   [figura | null] en el mismo orden que e.capas
 *   sueloArte: lienzo del suelo completo (escenarios.arteSuelo) o null
 *   elems:     por cada e.elementos: figura (pie), fondo (plana) o arte de la
 *              solapa (lienzo), o null si aún no está listo
 */
export function montar(e, figuras, sueloArte = null, elems = []) {
  const { W, H } = medidasCuaderno(e);
  const hoja = HOJAS[e.hoja] || HOJAS.carta;
  const util = areaUtil(hoja);
  const alertas = [];
  const err = (texto) => alertas.push({ nivel: "error", texto });
  const av = (texto) => alertas.push({ nivel: "aviso", texto });
  const res = { mecanismo: e.mecanismo, W, H, alertas, piezas: [], capas3d: [], tarjeta: null, posiciones: [] };

  figuras.forEach((f, i) => { if (f && f.sueltas) av("«" + e.capas[i].nombre + "»: " + f.sueltas + (f.sueltas === 1 ? " parte suelta quedó" : " partes sueltas quedaron") + " fuera porque no tocan la base de la figura."); });

  if (e.mecanismo === "escalon") return montarEscalon(e, figuras, res, util, err, av);

  const alfa = clamp(+e.angulo || 70, 45, 85);
  const ra = alfa * Math.PI / 180, sa = Math.sin(ra), ca = Math.cos(ra);
  res.alfa = alfa;
  const sep = clamp(+e.separacion || 2.5, 1, 8);
  const usadas = figuras.map((f, i) => ({ f, i })).filter(x => x.f);
  const suelo = e.suelo ? medidasSuelo(e) : null;
  const elementos = suelo ? e.elementos || [] : [];
  if (!usadas.length && !(suelo && elementos.length)) {
    av(e.escena ? "Agrega una capa o un elemento al escenario para ver las piezas." : "Recorta al menos una capa para ver las piezas.");
    return res;
  }

  // De adelante hacia atrás: cada capa, lo bastante lejos del borde para
  // poder cerrarse sin asomarse, y separada de la anterior.
  // Con suelo, las capas se levantan detrás de la zona de los marcos.
  let yPrev = suelo && suelo.yMin ? suelo.yMin - sep : -Infinity;
  const pos = new Map();
  for (let j = usadas.length - 1; j >= 0; j--) {
    const { f, i } = usadas[j];
    let necesita = 0;
    for (const [x, y] of f.contorno) necesita = Math.max(necesita, y * sa - Math.abs(x) * ca);
    const y0 = Math.max(necesita + HOLGURA + 0.2, yPrev + sep);
    pos.set(i, y0);
    yPrev = y0;
  }

  let n = 0;
  usadas.forEach(({ f, i }) => {
    const y0 = pos.get(i), nombre = e.capas[i].nombre;
    n++;
    res.capas3d.push({ figura: f, y0, indice: i, id: e.capas[i].id });
    res.piezas.push(piezaV(f, n));
    res.posiciones.push({ numero: n, nombre, y0, largoIzq: Math.max(0, f.wL - 0.15), largoDer: Math.max(0, f.wR - 0.15) });
    // Cerrado: la figura queda acostada dentro de la hoja.
    let sMax = 0, yMax = -Infinity;
    for (const [x, y] of f.contorno) {
      const s = Math.abs(x) * sa + Math.max(0, y) * ca;
      const yy = y0 + Math.abs(x) * ca - Math.max(0, y) * sa;
      if (s > sMax) sMax = s;
      if (yy > yMax) yMax = yy;
    }
    // Abierto: la base (líneas de pegado) dentro de la hoja.
    const yBaseMax = y0 + Math.max(f.wL, f.wR) * ca, sBaseMax = Math.max(f.wL, f.wR) * sa;
    if (sMax > W - HOLGURA) err("«" + nombre + "» se asoma por el borde lateral al cerrar el cuaderno. Reduce su altura o el ángulo.");
    if (Math.max(yMax, yBaseMax) > H - HOLGURA) err("«" + nombre + "» se sale por el borde superior del cuaderno. Reduce su tamaño" + (usadas.length > 1 ? " o la separación entre capas." : "."));
    if (sBaseMax > W - HOLGURA) err("La base de «" + nombre + "» es más ancha que la hoja del cuaderno.");
    if (f.alto < 3) av("«" + nombre + "» es muy pequeña (" + f.alto.toFixed(1) + " cm): será difícil de recortar y pegar.");
    if (f.wL < 1 || f.wR < 1) av("«" + nombre + "» es muy angosta en uno de sus lados: el pliegue central queda casi en el borde.");
  });

  // Capas de atrás más bajas que las de adelante quedan tapadas.
  for (let a = 0; a < usadas.length; a++) {
    for (let b = a + 1; b < usadas.length; b++) {
      const fa = usadas[a].f, fb = usadas[b].f;
      if (fa.alto <= fb.alto + 0.4 && fa.ancho <= fb.ancho + 0.4) {
        av("«" + e.capas[usadas[a].i].nombre + "» está detrás de «" + e.capas[usadas[b].i].nombre + "» y no es más alta ni más ancha: quedará tapada.");
      }
    }
  }
  if (e.mecanismo === "capas" && usadas.length === 1 && !elementos.length) av("Las capas paralelas necesitan al menos dos capas recortadas.");

  // Elementos libres: figuras de pie y solapas son piezas; las imágenes pegadas van en el suelo.
  const manuales = [], planas = [];
  if (suelo) {
    const { fw, fh } = suelo;
    elementos.forEach((el, k) => {
      const f = elems[k] || null;
      const nombre = el.nombre || ELEMENTOS[el.tipo].nombre;
      const hu = huellaElemento(el, el.tipo === "solapa" ? null : f);
      if (el.tipo === "pie") {
        if (!f) { av("«" + nombre + "» aún no tiene figura: elige una forma o recorta una imagen."); return; }
        n++;
        res.piezas.push(piezaPie(f, n, nombre));
        manuales.push({ tipo: "pie", el, f, numero: n, huella: hu });
        if (f.sueltas) av("«" + nombre + "»: hay partes sueltas que no tocan la base y quedaron fuera.");
      } else if (el.tipo === "solapa") {
        n++;
        res.piezas.push(piezaSolapa(el, f, n));
        manuales.push({ tipo: "solapa", el, arte: f, numero: n, huella: hu });
      } else {
        if (!f) return;
        planas.push({ el, f, huella: hu });
      }
      // Revisiones de lugar.
      const r = hu ? hu.ocupa : null;
      const zonas = hu ? [hu.ocupa, hu.pega].filter(Boolean) : [];
      if (el.tipo !== "plana" && zonas.some(z => z.x < fw - 0.05 && z.x + z.w > fw + 0.05)) err("«" + nombre + "» cruza el lomo: muévela a una sola hoja (pestaña «Acomodar»).");
      if (el.tipo !== "plana" && zonas.some(z => z.x < -0.05 || z.x + z.w > 2 * fw + 0.05 || z.y + z.h > fh + 0.05 || (z === hu.pega && z.y < -0.05))) err("«" + nombre + "» se sale del suelo: acércala al centro.");
      if (el.tipo === "pie" && r && r.y < -0.05) av("Acostada, «" + nombre + "» sobresale del suelo por arriba: bájala o hazla más pequeña.");
      if (el.tipo === "plana" && r && (r.x < 0 || r.y < 0 || r.x + r.w > 2 * fw || r.y + r.h > fh)) av("Parte de «" + nombre + "» queda fuera del suelo y no se imprimirá.");
      if (el.tipo === "solapa" && (el.alto < 2.5 || el.h < 2)) av("«" + nombre + "» es muy pequeña para levantarla con los dedos.");
    });
  }
  res.manuales = manuales;
  res.planas = planas;

  if (suelo) {
    // Las líneas de pegado van impresas en el suelo: no hace falta escuadra.
    res.suelo = { ...suelo, arte: sueloArte, manuales };
    res.piezas.push(piezaSuelo("izq", res.suelo, res.posiciones, alfa), piezaSuelo("der", res.suelo, res.posiciones, alfa));
  } else res.piezas.push(piezaEscuadra(alfa, ++n));
  revisarTamano(res.piezas, util, err);
  return res;
}

function revisarTamano(piezas, util, err) {
  for (const p of piezas) {
    const cabe = (p.ancho <= util.w && p.alto <= util.h) || (p.alto <= util.w && p.ancho <= util.h);
    if (!cabe) err("La pieza «" + p.nombre + "» (" + p.ancho.toFixed(1) + " × " + p.alto.toFixed(1) + " cm) no cabe en la hoja. Reduce su altura o usa una hoja más grande.");
  }
}

/* ---------- C: corte y doblez (tarjeta con escalón) ---------- */

function montarEscalon(e, figuras, res, util, err, av) {
  const { W, H } = res;
  const fondoF = e.capas.length > 1 ? e.capas[0] : null;
  const fig = figuras[figuras.length - 1];
  const nombreFig = e.capas[e.capas.length - 1].nombre;
  // Tarjeta: ancho a lo largo del lomo; cada mitad, hacia una hoja.
  const Wc = Math.min(util.w, H - 2 * HOLGURA);
  const D = Math.min(util.h / 2, W - HOLGURA);
  if (!fig) { av("Recorta la figura para ver la tarjeta."); }

  let a = 0, ew = 0, x0 = 0, w = 0;
  if (fig) {
    a = Math.max((fig.alto + 0.35) / 2, 1.5);
    ew = fig.alto - a;
    w = fig.ancho + 0.4;
    x0 = (Wc - w) / 2;
    if (a > D - 1.2) err("«" + nombreFig + "» es muy alta para la tarjeta: con esta hoja y este cuaderno, la figura puede medir hasta " + (2 * (D - 1.2) - 0.35).toFixed(1) + " cm.");
    if (w > Wc - 1) err("«" + nombreFig + "» es más ancha que la tarjeta (máximo " + (Wc - 1.4).toFixed(1) + " cm).");
    if (fig.alto < 3) av("«" + nombreFig + "» es muy pequeña: será difícil de recortar.");
  }
  const T = { Wc, D, a, e: ew, x0, w, fig, nombreFig, fondo: null };
  if (fondoF) {
    const ff = figuras[0];
    if (ff) T.fondo = ff;
  }
  T.arte = arteTarjeta(T);
  res.tarjeta = T;
  res.piezas.push({
    nombre: "Tarjeta", numero: 1, ancho: Wc, alto: 2 * D, tarjeta: true, medida: { ancho: Wc, alto: 2 * D },
    dibujar(ctx, k) { dibujarTarjeta(ctx, k, T); }
  });
  res.posiciones.push({ numero: 1, nombre: "Tarjeta", Wc, D });
  revisarTamano(res.piezas, util, err);
  return res;
}

/** Contorno de la figura en cm de la tarjeta (base sobre el pliegue inferior del escalón). */
function contornoEnTarjeta(T) {
  const f = T.fig, cx = T.Wc / 2, yb = T.D + T.a;
  return f.contorno.map(([x, y]) => [cx + x, yb - y]);
}

/** Arte de la tarjeta (sin líneas): fondo arriba, figura en el escalón. */
function arteTarjeta(T) {
  const K = RES, { Wc, D, a, x0, w, fig } = T;
  const c = document.createElement("canvas");
  c.width = Math.round(Wc * K); c.height = Math.round(2 * D * K);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  if (T.fondo) {
    // El fondo cubre la mitad superior (se recorta lo que sobra).
    const f = T.fondo, ar = f.arte;
    const esc = Math.max(c.width / ar.width, (D * K) / ar.height);
    const dw = ar.width * esc, dh = ar.height * esc;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, c.width, D * K); ctx.clip();
    ctx.drawImage(ar, (c.width - dw) / 2, D * K - dh, dw, dh);
    ctx.restore();
  }
  if (fig) {
    // La franja del escalón queda en blanco (es papel que se mueve).
    ctx.fillStyle = "#fff";
    ctx.fillRect(x0 * K, (D - a) * K, w * K, 2 * a * K);
    ctx.drawImage(fig.arte, (Wc / 2 - fig.wL) * K, (D + a - fig.alto) * K, fig.ancho * K, fig.alto * K);
  }
  return c;
}

function dibujarTarjeta(ctx, k, T) {
  const { Wc, D, a, x0, w, fig } = T;
  ctx.drawImage(T.arte, 0, 0, Wc * k, 2 * D * k);
  linea(ctx, k, "corte", [[0, 0], [Wc, 0], [Wc, 2 * D], [0, 2 * D]], true);
  if (!fig) {
    linea(ctx, k, "valle", [[0, D], [Wc, D]]);
    return;
  }
  const silueta = contornoEnTarjeta(T);
  const x1 = x0 + w;
  // Cortes del escalón.
  linea(ctx, k, "corte", [[x0, D - a], [x0, D + a]]);
  linea(ctx, k, "corte", [[x1, D - a], [x1, D + a]]);
  // Silueta de la figura por encima del pliegue central (la parte que se suelta).
  ctx.save();
  ctx.beginPath(); ctx.rect(x0 * k, (D - a - 0.1) * k, w * k, (a + 0.1) * k); ctx.clip();
  linea(ctx, k, "corte", silueta, true);
  ctx.restore();
  // Pliegue de la tarjeta (valle) a los lados del escalón.
  linea(ctx, k, "valle", [[0, D], [x0, D]]);
  linea(ctx, k, "valle", [[x1, D], [Wc, D]]);
  // Pliegue central del escalón (monte), salvo donde pasa la figura.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 * k, (D - 0.5) * k, w * k, k);
  silueta.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
  ctx.closePath();
  ctx.clip("evenodd");
  linea(ctx, k, "monte", [[x0, D], [x1, D]]);
  ctx.restore();
  // Dobleces del escalón (valle).
  linea(ctx, k, "valle", [[x0, D - a], [x1, D - a]]);
  linea(ctx, k, "valle", [[x0, D + a], [x1, D + a]]);
  insignia(ctx, k, 0.55, 2 * D - 0.55, 1);
}

/* ---------- texturas de la tarjeta para la vista 3D ---------- */

export function texturasTarjeta(T) {
  const K = RES, { Wc, D, a, e, x0, w, fig } = T;
  const src = T.arte;
  const parte = (sx, sy, sw, sh) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw * K)); c.height = Math.max(1, Math.round(sh * K));
    c.getContext("2d").drawImage(src, sx * K, sy * K, sw * K, sh * K, 0, 0, c.width, c.height);
    return c;
  };
  const fondo = parte(0, 0, Wc, D), suelo = parte(0, D, Wc, D);
  if (!fig) return { fondo, suelo };
  const borra = (c, x, y, ww, hh) => c.getContext("2d").clearRect(x * K, y * K, ww * K, hh * K);
  borra(fondo, x0, D - a, w, a);
  borra(suelo, x0, 0, w, a);
  const sil = contornoEnTarjeta(T);
  // Frente del escalón + silueta que sobresale.
  const frente = document.createElement("canvas");
  frente.width = Math.max(1, Math.round(w * K)); frente.height = Math.max(1, Math.round((a + e) * K));
  const cf = frente.getContext("2d");
  cf.drawImage(src, x0 * K, D * K, w * K, a * K, 0, e * K, w * K, a * K);
  cf.save();
  trazarPoligono(cf, sil.map(([x, y]) => [(x - x0) * K, (y - (D - e)) * K]));
  cf.clip();
  cf.drawImage(src, x0 * K, (D - e) * K, w * K, e * K, 0, 0, w * K, e * K);
  cf.restore();
  // Techo del escalón con el hueco de la silueta.
  const techo = parte(x0, D - a, w, a);
  const ct = techo.getContext("2d");
  ct.globalCompositeOperation = "destination-out";
  trazarPoligono(ct, sil.map(([x, y]) => [(x - x0) * K, (y - (D - a)) * K]));
  ct.fill();
  return { fondo, suelo, frente, techo };
}
