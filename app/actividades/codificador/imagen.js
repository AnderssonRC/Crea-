// imagen.js — el JPG del codificador: mensaje cifrado y, debajo, el alfabeto de
// referencia. Mismo dibujo del original, más el pie de marca de todo lo impreso.
// Por grupos sale en hojas carta, con el nombre del grupo como título.

import { SIMBOLOS, ALFABETO, svgDe } from "./simbolos.js";
import { marcaLista, pieMarca } from "../../hojas3d/marca.js";

/** Sin tildes ni mayúsculas. La ñ usa el símbolo de la n, como en el original. */
const normalizar = (ch) => ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Texto → palabras, espacios y saltos de línea. */
export function separar(texto) {
  return texto.normalize("NFC").split(/( +|\n)/).filter(Boolean).map((parte) => {
    if (parte === "\n") return { tipo: "salto" };
    if (/^ +$/.test(parte)) return { tipo: "espacio", n: parte.length };
    return { tipo: "palabra", letras: [...parte].map((ch) => { const letra = normalizar(ch); return { ch, letra, simbolo: Object.hasOwn(SIMBOLOS, letra) }; }) };
  });
}

/** Letras del alfabeto que aparecen en el texto. */
export const usadas = (partes) => new Set(partes.flatMap((p) => p.tipo === "palabra" ? p.letras.filter((l) => l.simbolo).map((l) => l.letra) : []));

function cargarSimbolo(letra, color, lado) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(new Blob([svgDe(letra, color, lado)], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("No se pudo dibujar el símbolo " + letra)); };
    img.src = url;
  });
}
async function cargarSimbolos(letras, color, lado) {
  return Object.fromEntries(await Promise.all([...letras].map(async (l) => [l, await cargarSimbolo(l, color, lado)])));
}

const W = 1000, MARGEN = 48, UTIL = W - MARGEN * 2;
const SIMBOLO = 40, PASO = SIMBOLO + 2, SUELTO = 12, ESPACIO = 18, RENGLON = SIMBOLO + 14;
const COLS = 13, CELDA_W = Math.floor(UTIL / COLS), CELDA_H = Math.floor(UTIL / COLS) + 22, SIMBOLO_ABC = 36;
const FONDO = "#f5f0e8", LINEA = "#d0c0a0", TINTA = "#5a3800", TENUE = "#8a7a62", ORO = "#a08040";
/** Alto máximo que los navegadores aceptan en un lienzo, con holgura. */
const ALTO_MAX = 32000;
/** Hoja carta en cm; el dibujo mide W de ancho. */
export const CARTA = { w: 21.6, h: 27.9 };
const K = W / CARTA.w;
/** Alto de todo menos los renglones: encabezado, alfabeto y pie. */
const ALTO_FIJO = MARGEN + 100 + 28 + 28 + 40 + CELDA_H * 2 + 86;

/** Reparte el mensaje en renglones; una palabra más larga que el renglón se parte. */
function enRenglones(partes) {
  const renglones = [[]], tope = UTIL - 20;
  let x = 0;
  const bajar = () => { renglones.push([]); x = 0; };
  const poner = (it) => { renglones[renglones.length - 1].push(it); x += it.w; };
  for (const p of partes) {
    if (p.tipo === "salto") { bajar(); continue; }
    if (p.tipo === "espacio") { for (let i = 0; i < p.n; i++) { if (x + ESPACIO > tope) bajar(); poner({ tipo: "espacio", w: ESPACIO }); } continue; }
    const letras = p.letras.map((l) => ({ ...l, tipo: l.simbolo ? "simbolo" : "suelto", w: l.simbolo ? PASO : SUELTO }));
    if (x > 0 && x + letras.reduce((s, l) => s + l.w, 0) > tope) bajar();
    for (const l of letras) { if (x + l.w > tope) bajar(); poner(l); }
  }
  return renglones;
}

const cargarTodos = async (partes) => {
  const [abc, msg] = await Promise.all([
    cargarSimbolos(ALFABETO, "#8a6010", SIMBOLO_ABC * 4),
    cargarSimbolos(usadas(partes), TINTA, SIMBOLO * 4),
    marcaLista
  ]);
  return { abc, msg };
};

/** El JPG de un mensaje (Blob), del alto que necesite. Con `grupo`, su nombre es el título. */
export async function crearJPG(partes, grupo) {
  const renglones = enRenglones(partes), H = ALTO_FIJO + renglones.length * RENGLON;
  const cv = pintar(renglones, await cargarTodos(partes), H, Math.min(3, ALTO_MAX / H), grupo);
  return aBlob(cv, 1);
}

/** Hojas carta de un grupo, listas para crearPDF. Una frase muy larga sigue en otra hoja. */
export async function crearHojas(partes, grupo) {
  const H = CARTA.h * K, porHoja = Math.floor((H - ALTO_FIJO) / RENGLON);
  const renglones = enRenglones(partes), simbolos = await cargarTodos(partes), hojas = [];
  while (renglones.length > 1 && !renglones[renglones.length - 1].length) renglones.pop();
  const total = Math.ceil(renglones.length / porHoja);
  for (let i = 0; i < total; i++) {
    const cv = pintar(renglones.slice(i * porHoja, (i + 1) * porHoja), simbolos, H, 2.5, grupo + (total > 1 ? " (" + (i + 1) + "/" + total + ")" : ""));
    hojas.push({ width: cv.width, height: cv.height, jpg: new Uint8Array(await (await aBlob(cv, 0.92)).arrayBuffer()) });
    cv.width = 0; // libera la memoria antes de la siguiente
  }
  return hojas;
}

async function aBlob(cv, calidad) {
  const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", calidad));
  if (!blob) throw new Error("El navegador no pudo crear la imagen");
  return blob;
}

function pintar(renglones, { abc, msg }, H, escala, grupo) {
  const altoMsg = renglones.length * RENGLON + 28;
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * escala); cv.height = Math.round(H * escala);
  const ctx = cv.getContext("2d");
  ctx.scale(escala, escala);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);

  const centrado = (t, y, fuente, color, aire) => { ctx.fillStyle = color; ctx.font = fuente; ctx.textAlign = "center"; ctx.letterSpacing = aire; ctx.fillText(t, W / 2, y); };
  const raya = (y, color) => { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(MARGEN, y); ctx.lineTo(W - MARGEN, y); ctx.stroke(); };

  let y = MARGEN;
  centrado(grupo ? "∴  MENSAJE CIFRADO  ∴" : "∴  ARCANUM  ∴", y + 18, "11px serif", ORO, "6px");
  const titulo = (grupo || "Mensaje cifrado").toUpperCase();
  ctx.font = "bold 28px serif"; ctx.letterSpacing = "4px";
  const cabe = Math.min(1, UTIL / ctx.measureText(titulo).width);
  centrado(titulo, y + 52, "bold " + 28 * cabe + "px serif", TINTA, 4 * cabe + "px");
  raya(y + 68, LINEA);
  y += 100;

  ctx.fillStyle = FONDO; ctx.fillRect(MARGEN - 1, y, UTIL + 2, altoMsg);
  ctx.strokeStyle = LINEA; ctx.strokeRect(MARGEN - 1, y, UTIL + 2, altoMsg);
  ctx.letterSpacing = "0px"; ctx.textAlign = "left";
  renglones.forEach((renglon, i) => {
    let x = MARGEN + 10;
    const ry = y + 14 + i * RENGLON;
    for (const it of renglon) {
      ctx.fillStyle = TENUE;
      if (it.tipo === "simbolo") ctx.drawImage(msg[it.letra], x, ry, SIMBOLO, SIMBOLO);
      else if (it.tipo === "suelto") { ctx.font = "14px monospace"; ctx.fillText(it.ch, x, ry + SIMBOLO * 0.7); }
      else { ctx.font = "bold 20px monospace"; ctx.fillText("_", x, ry + SIMBOLO * 0.75); }
      x += it.w;
    }
  });
  y += altoMsg + 28;

  const degradado = ctx.createLinearGradient(MARGEN, 0, W - MARGEN, 0);
  degradado.addColorStop(0, "transparent"); degradado.addColorStop(0.5, "#c0a060"); degradado.addColorStop(1, "transparent");
  raya(y, degradado);
  centrado("ALFABETO DE REFERENCIA", y + 26, "11px serif", TINTA, "5px");
  y += 40;

  ALFABETO.forEach((l, i) => {
    const cx = MARGEN + (i % COLS) * CELDA_W, cy = y + Math.floor(i / COLS) * CELDA_H;
    ctx.fillStyle = FONDO; ctx.fillRect(cx, cy, CELDA_W, CELDA_H);
    ctx.strokeStyle = LINEA; ctx.lineWidth = 1; ctx.strokeRect(cx, cy, CELDA_W, CELDA_H);
    ctx.drawImage(abc[l], cx + (CELDA_W - SIMBOLO_ABC) / 2, cy + 8, SIMBOLO_ABC, SIMBOLO_ABC);
    ctx.fillStyle = TENUE; ctx.font = "bold 14px serif"; ctx.textAlign = "center"; ctx.letterSpacing = "1px";
    ctx.fillText(l.toUpperCase(), cx + CELDA_W / 2, cy + CELDA_H - 5);
  });
  y += CELDA_H * 2;
  centrado("∴  CODIFICADOR DE SÍMBOLOS  ∴", y + 26, "8px serif", ORO, "3px");

  // Pie de marca: la imagen equivale a una hoja carta de ancho.
  ctx.letterSpacing = "0px";
  pieMarca(ctx, K, { w: CARTA.w, h: H / K });
  return cv;
}
