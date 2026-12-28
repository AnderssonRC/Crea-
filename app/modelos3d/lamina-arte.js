// lamina-arte.js — el dibujo que reconoce la cámara y la hoja carta que lo lleva.
// El fondo no es adorno: la cámara necesita muchos detalles, y casi ningún modelo los trae.

import { qrcode } from "../../vendor/qrcode.module.js";
import { pieMarca } from "../hojas3d/marca.js?v=20261218";

export const HOJA = { w: 21.59, h: 27.94 }, LADO = 1600;
export const FONDOS = { mosaico: "Mosaico", letras: "Letras", texto: "Mi texto", imagen: "Mi imagen" };
export const PALETAS = {
  ocre: { nombre: "Ocre", papel: "#efe0bd", tintas: ["#2b1c12", "#a8261c", "#c98f2e", "#6d4a2c", "#f7ecd0", "#dcc08a"] },
  azul: { nombre: "Azul", papel: "#dfe9ee", tintas: ["#12263a", "#1f5f8b", "#d9822b", "#6fa3bd", "#f5f9fa", "#a9c6d3"] },
  verde: { nombre: "Verde", papel: "#e6ead3", tintas: ["#1c2b1a", "#3f7140", "#b5452c", "#8aa35a", "#f6f7e8", "#bcc894"] },
  gris: { nombre: "Gris", papel: "#e9e7e3", tintas: ["#1b1b1b", "#5b5b5b", "#8f8f8f", "#3a3a3a", "#fafafa", "#c3c0ba"] }
};

/** Azar que se repite: el mismo número da siempre el mismo dibujo. */
function azar(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function mosaico(c, N, pal, r) {
  const n = 11, p = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) p.push([(j + (j % n ? (r() - 0.5) * 0.75 : 0)) * N / n, (i + (i % n ? (r() - 0.5) * 0.75 : 0)) * N / n]);
  const T = pal.tintas, cara = (a, b, d) => { c.fillStyle = c.strokeStyle = T[(r() * T.length) | 0]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.closePath(); c.fill(); c.stroke(); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j, [a, b, d, e] = [p[q], p[q + 1], p[q + n + 2], p[q + n + 1]]; if (r() < 0.5) { cara(a, b, d); cara(a, d, e); } else { cara(a, b, e); cara(b, d, e); } }
  for (let i = 0; i < 90; i++) { // detalle pequeño
    const x = r() * N, y = r() * N, s = N * (0.008 + r() * 0.016); c.fillStyle = T[(r() * T.length) | 0]; c.beginPath();
    if (r() < 0.5) c.arc(x, y, s, 0, 7); else c.rect(x - s, y - s, s * 2, s * 2);
    c.fill();
  }
}
function letras(c, N, pal, r) {
  c.fillStyle = pal.papel; c.fillRect(0, 0, N, N); c.textAlign = "center"; c.textBaseline = "middle";
  const T = pal.tintas.slice(0, 4), A = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZabdefghkmnqrty&?0123456789", n = 7;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    c.save(); c.translate((j + 0.5 + (r() - 0.5) * 0.3) * N / n, (i + 0.5 + (r() - 0.5) * 0.3) * N / n); c.rotate((r() - 0.5) * 0.7);
    const k = (r() * T.length) | 0, m = N / n * (0.36 + r() * 0.16); // cada una en su ficha, como un tipo de imprenta: la cámara las sigue mejor
    c.fillStyle = T[k]; c.fillRect(-m, -m, m * 2, m * 2); c.fillStyle = k === 2 ? T[0] : pal.tintas[4]; c.font = (r() < 0.6 ? "700 " : "italic 700 ") + Math.round(N * (0.13 + r() * 0.09)) + "px Fraunces, Georgia, serif"; c.fillText(A[(r() * A.length) | 0], 0, 0); c.restore();
  }
}
function parrafos(c, N, pal, r, texto) {
  c.fillStyle = pal.papel; c.fillRect(0, 0, N, N); c.textBaseline = "alphabetic"; c.textAlign = "left";
  const P = texto.split(/\s+/).filter(Boolean), T = pal.tintas, e = N / 1800, alto = 68 * e, an = 785 * e, letra = "600 " + 50 * e + "px Fraunces, Georgia, serif";
  let k = 0;
  for (const x0 of [70 * e, 945 * e]) {
    let y = 125 * e, falta = 0, chica = 0, linea = 0;
    while (y < N - 30 * e) {
      let x = x0, lim = an, recorta = false;
      if (linea++ >= falta && y < N - 140 * e) { // una inicial cada pocas líneas: sirve de referencia a la cámara
        const L = P[k % P.length]; linea = 1; falta = 5 + (r() * 4 | 0); chica = 2; recorta = [...L].length > 1;
        c.fillStyle = T[1 + (r() * 3 | 0)]; c.fillRect(x0, y - 52 * e, 140 * e, 134 * e); c.fillStyle = T[4]; c.textAlign = "center"; c.font = "700 " + 118 * e + "px Fraunces, Georgia, serif"; c.fillText([...L][0].toUpperCase(), x0 + 70 * e, y + 56 * e); c.textAlign = "left";
        if (!recorta) k++;
      }
      if (chica > 0) { x += 158 * e; lim -= 158 * e; chica--; }
      c.font = letra; const ws = []; let w = 0;
      for (;;) { let p = P[k % P.length]; if (recorta) { p = [...p].slice(1).join(""); recorta = false; } while (c.measureText(p).width > lim) p = p.slice(0, -1); const a = c.measureText(p).width; if (ws.length && w + a + ws.length * 13 * e > lim) break; ws.push([p, a]); w += a; k++; }
      const sep = ws.length > 1 ? (lim - w) / (ws.length - 1) : 0;
      for (const [p, a] of ws) { c.fillStyle = r() < 0.12 ? T[1] : T[0]; c.fillText(p, x, y); x += a + sep; }
      y += alto;
    }
  }
}

/** El dibujo cuadrado. o = { fondo, paleta, semilla, texto, claro (0 a 1), tam (0,5 a 1) }; foto = lienzo del modelo. */
export function dibujar(o, foto, imagen) {
  const N = LADO, l = document.createElement("canvas"), c = l.getContext("2d"), pal = PALETAS[o.paleta] || PALETAS.ocre, r = azar(o.semilla); l.width = l.height = N;
  if (o.fondo === "imagen" && imagen) { const e = Math.max(N / imagen.width, N / imagen.height), w = imagen.width * e, h = imagen.height * e; c.imageSmoothingQuality = "high"; c.fillStyle = "#fff"; c.fillRect(0, 0, N, N); c.drawImage(imagen, (N - w) / 2, (N - h) / 2, w, h); }
  else if (o.fondo === "letras") letras(c, N, pal, r);
  else if (o.fondo === "texto" && o.texto.trim()) parrafos(c, N, pal, r, o.texto);
  else mosaico(c, N, pal, r);
  const e = N * 0.9 * o.tam / Math.max(foto.width, foto.height), w = foto.width * e, h = foto.height * e;
  if (o.claro > 0) { // claro detrás del modelo, a su medida, para que resalte
    c.save(); c.translate(N / 2, N / 2); c.scale(Math.max(w, N * 0.3) / N, Math.max(h, N * 0.3) / N);
    const g = c.createRadialGradient(0, 0, N * 0.12, 0, 0, N * 0.72); g.addColorStop(0, "rgba(255,250,238," + o.claro + ")"); g.addColorStop(0.6, "rgba(255,250,238," + o.claro * 0.75 + ")"); g.addColorStop(1, "rgba(255,250,238,0)");
    c.fillStyle = g; c.fillRect(-N * 2, -N * 2, N * 4, N * 4); c.restore();
  }
  c.save(); c.imageSmoothingQuality = "high"; c.shadowColor = "rgba(20,12,6,.5)"; c.shadowBlur = 26; c.shadowOffsetY = 10; c.drawImage(foto, (N - w) / 2, (N - h) / 2, w, h); c.restore();
  c.strokeStyle = pal.tintas[0]; c.lineWidth = 12; c.strokeRect(6, 6, N - 12, N - 12);
  return l;
}

export const pasosHoja = (pared) => ["Escanea el código con la cámara del celular.", "Toca «Abrir la cámara» y da permiso.", pared ? "Apunta al dibujo, de frente a la lámina." : "Pon la lámina en la mesa y apunta al dibujo."];

/** A grises con el promedio de los tres colores: es la misma cuenta que hace la cámara, así la reconoce igual que a color. */
function aGrises(l) {
  const c = l.getContext("2d");
  for (let y = 0; y < l.height; y += 256) { const h = Math.min(256, l.height - y), i = c.getImageData(0, y, l.width, h), d = i.data; for (let k = 0; k < d.length; k += 4) d[k] = d[k + 1] = d[k + 2] = (d[k] + d[k + 1] + d[k + 2]) / 3; c.putImageData(i, 0, y); }
}
/* ---------- en grande: la lámina repartida en varias hojas carta que se pegan ---------- */
const MARGEN = 1, PEGA = 1, UTIL = { x: 0.9, y: 0.8, w: 19.79, h: 26.9 }; // cm. PEGA: lo que una hoja monta sobre otra; UTIL: la lámina sin sus bordes blancos
/** Medidas del reparto. n = 2 (hojas acostadas), 4 o 9. dibujo = lado del dibujo ya pegado, en cm. */
export function reparto(n) {
  const cols = n === 9 ? 3 : n === 4 ? 2 : 1, filas = n / cols, hoja = n === 2 ? { w: HOJA.h, h: HOJA.w } : HOJA, w = hoja.w - 2 * MARGEN, h = hoja.h - 2 * MARGEN;
  const W = cols * (w - PEGA) + PEGA, H = filas * (h - PEGA) + PEGA, e = Math.min(W / UTIL.w, H / UTIL.h);
  return { n, cols, filas, hoja, w, h, W, H, e, x: (W - UTIL.w * e) / 2 - UTIL.x * e, y: (H - UTIL.h * e) / 2 - UTIL.y * e, dibujo: Math.round(18 * e) };
}
/** Las hojas, una por una para no llenar la memoria. d es la misma de hojaLamina. */
export function* hojasGrandes(d, n) {
  const g = reparto(n), k = 78.74, entera = hojaLamina(d, Math.min(160, k * g.e)), z = entera.width / HOJA.w, q = (v) => Math.round(v * k);
  for (let i = 0; i < n; i++) {
    const col = i % g.cols, fila = (i / g.cols) | 0, l = document.createElement("canvas"), c = l.getContext("2d"); l.width = q(g.hoja.w); l.height = q(g.hoja.h);
    c.fillStyle = "#fff"; c.fillRect(0, 0, l.width, l.height); c.imageSmoothingQuality = "high";
    c.save(); c.beginPath(); c.rect(q(MARGEN), q(MARGEN), q(g.w), q(g.h)); c.clip();
    c.drawImage(entera, (g.x + MARGEN - col * (g.w - PEGA)) * k, (g.y + MARGEN - fila * (g.h - PEGA)) * k, entera.width * g.e * k / z, entera.height * g.e * k / z); c.restore();
    c.strokeStyle = "#555"; c.lineWidth = 0.03 * k; c.setLineDash([0.25 * k, 0.18 * k]); c.beginPath(); // por aquí se recorta
    if (col) { c.moveTo(q(MARGEN), 0); c.lineTo(q(MARGEN), l.height); } if (fila) { c.moveTo(0, q(MARGEN)); c.lineTo(l.width, q(MARGEN)); } c.stroke();
    const sobre = [col && i, fila && i + 1 - g.cols].filter(Boolean).sort((a, b) => a - b); // las hojas que tapa
    c.fillStyle = "#555"; c.font = "500 " + 0.3 * k + "px Manrope, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; // en un borde que se recorta o queda tapado
    c.fillText("Hoja " + (i + 1) + " de " + n + ". " + (sobre.length ? "Recorta por la línea punteada y pégala sobre " + (sobre.length > 1 ? "las hojas " : "la hoja ") + sobre.join(" y ") + "." : "No la recortes: las demás se pegan encima."), l.width / 2, fila < g.filas - 1 ? l.height - 0.6 * k + 0.1 * k : 0.6 * k);
    yield l;
  }
}
/** La hoja completa, a k píxeles por cm. d = { titulo, frase, dibujo, enlace, pared, gris }. */
export function hojaLamina(d, k) {
  const l = document.createElement("canvas"), c = l.getContext("2d"); l.width = Math.round(HOJA.w * k); l.height = Math.round(HOJA.h * k);
  c.fillStyle = "#fff"; c.fillRect(0, 0, l.width, l.height); c.imageSmoothingQuality = "high";
  /** Escribe centrado y achica la letra hasta que quepa. */
  const centrado = (t, y, tam, estilo, color) => { let s = tam; do c.font = estilo.replace("#", (s * k).toFixed(2)); while (c.measureText(t).width > 18.6 * k && (s -= 0.03) > 0.3); c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText(t, l.width / 2, y * k); };
  centrado(d.titulo, 2.15, 1.05, "600 #px Fraunces, Georgia, serif", "#2a1d14");
  if (d.frase) centrado(d.frase, 3, 0.46, "500 #px Manrope, Arial, sans-serif", "#5c4636");
  const y0 = 3.5, L = 18; c.drawImage(d.dibujo, (HOJA.w - L) / 2 * k, y0 * k, L * k, L * k);
  const q = qrcode(0, "M"); q.addData(d.enlace); q.make();
  const n = q.getModuleCount(), m = 4.2 / n, qx = 2.1, qy = 22.05; c.fillStyle = "#000";
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) { const x = Math.round((qx + j * m) * k), y = Math.round((qy + i * m) * k); c.fillRect(x, y, Math.round((qx + (j + 1) * m) * k) - x, Math.round((qy + (i + 1) * m) * k) - y); }
  c.textAlign = "left"; c.fillStyle = "#2a1d14";
  pasosHoja(d.pared).forEach((t, i) => { c.font = "700 " + 0.46 * k + "px Manrope, Arial, sans-serif"; c.fillText(i + 1 + ".", 7.3 * k, (23.1 + i * 0.85) * k); c.font = "500 " + 0.46 * k + "px Manrope, Arial, sans-serif"; c.fillText(t, 8.1 * k, (23.1 + i * 0.85) * k); });
  c.fillStyle = "#5c4636"; c.font = "500 " + 0.35 * k + "px Manrope, Arial, sans-serif"; c.fillText("Un dedo gira el modelo; dos dedos lo agrandan y lo mueven.", 7.3 * k, 25.75 * k);
  pieMarca(c, k, HOJA);
  if (d.gris) aGrises(l);
  return l;
}
