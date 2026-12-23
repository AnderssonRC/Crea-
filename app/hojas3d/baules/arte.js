// arte.js — dibujo de los baúles: fondos con patrón, adornos de cada cara
// (fotos, textos, líneas y figuras), líneas de corte y doblez, y las hojas
// del PDF (con hoja de instrucciones).
//
// Todo se dibuja en centímetros: quien llama escala el lienzo (k px por cm).
// Cada cara se pinta en su marco «derecho» (x a la derecha, y hacia abajo,
// como se ve con la caja armada), así los adornos nunca quedan de cabeza.

import { segmentos, construir, medidaArmada } from "./modelos.js?v=20261218";
import { pieMarca } from "../marca.js?v=20261218";
import { paginar } from "../popup3d/plantilla.js?v=20261218";
import { MARGEN, ENCABEZADO, ESTILOS, GRIS_PEGAR } from "../popup3d/piezas.js";

export const nuevoId = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);

/* ---------- catálogos ---------- */

export const PATRONES = {
  liso: "Liso", madera: "Madera", rayas: "Rayas", diagonal: "Diagonales", cuadros: "Cuadros", puntos: "Puntos",
  estrellas: "Estrellas", corazones: "Corazones", ladrillos: "Ladrillos", tejas: "Tejas", paginas: "Páginas", kraft: "Papel kraft"
};
export const FORMAS = {
  rect: "Rectángulo", redondo: "Círculo", corazon: "Corazón", estrella: "Estrella", cinta: "Cinta", candado: "Candado",
  etiqueta: "Etiqueta", sello: "Sello", nube: "Nube"
};
export const LINEAS = { continua: "Continua", discontinua: "Discontinua", punteada: "Punteada", costura: "Costura", ondulada: "Ondulada", zigzag: "Zigzag", doble: "Doble" };
export const FUENTES = {
  fraunces: { nombre: "Con serifa", css: "Fraunces, Georgia, serif" },
  manrope: { nombre: "Moderna", css: "Manrope, Arial, sans-serif" },
  mano: { nombre: "A mano", css: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" },
  maquina: { nombre: "Máquina de escribir", css: "'IBM Plex Mono', 'Courier New', monospace" }
};
export const BORDES_FOTO = { ninguno: "Sin borde", blanco: "Borde blanco", polaroid: "Foto instantánea", redondo: "Redonda" };
export const PAPELES = { blanco: { nombre: "Blanco", color: "#fbf8f2" }, kraft: { nombre: "Kraft", color: "#c9a57a" }, color: { nombre: "De color", color: null } };

export const FONDO_BASE = { color: "#e9d8bf", color2: "#c9a77c", patron: "liso" };
export const BLANCO = { color: "#ffffff", color2: "#ffffff", patron: "liso" };
/** Zonas de actividad: recuadros para que el estudiante complete. */
export const ZONAS = { pegar: "Pega aquí una imagen", dibujar: "Dibuja aquí", responder: "Responde aquí", escribir: "Escribe aquí", colorear: "Colorea aquí" };
export const ALINEAR = { izq: "Izquierda", centro: "Centro", der: "Derecha" };

/** Fondo de una cara: el suyo propio o el de toda la caja (en modo «en blanco», blanco). */
export function fondoDe(deco, caraId) {
  if (deco.blanco) return BLANCO;
  const c = caraId != null && deco.caras && deco.caras[caraId];
  if (c && c.propio) return { color: c.color || deco.fondo.color, color2: c.color2 || deco.fondo.color2, patron: c.patron || "liso" };
  return deco.fondo || FONDO_BASE;
}

/** Cara «Toda la plantilla» de cada pieza: adornos libres que cruzan de una cara a otra. */
const PLANTILLAS = new WeakMap();
export function carasPlantilla(geo) {
  if (!PLANTILLAS.has(geo)) {
    PLANTILLAS.set(geo, geo.piezas.map((pieza, pi) => {
      const c = pieza.caja, m = (q) => [q[0] - c.minX, c.maxY - q[1]];
      const polys = pieza.paneles.filter(p => p.tipo !== "pestana").map(p => ({ pts: p.pts.map(m), agujeros: p.agujeros.map(h => h.map(m)) }));
      return { id: "pl-" + pieza.id, nombre: geo.piezas.length > 1 ? "Toda la plantilla (" + pieza.nombre + ")" : "Toda la plantilla", plantilla: true, pieza: pi, paneles: [], w: c.w, h: c.h, polys };
    }));
  }
  return PLANTILLAS.get(geo);
}

/* ---------- azar con semilla (patrones estables) ---------- */

function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- caminos de figuras (centradas en 0,0; ancho w, alto h) ---------- */

function caminoEstrella(ctx, w, h, puntas = 5, interior = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < puntas * 2; i++) {
    const r = i % 2 ? interior : 1, t = -Math.PI / 2 + i * Math.PI / puntas;
    const x = Math.cos(t) * r * w / 2, y = Math.sin(t) * r * h / 2 + h * 0.04;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}
const CORAZON = (() => {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    pts.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return pts.map(([x, y]) => [(x - x0) / (x1 - x0) - 0.5, (y - y0) / (y1 - y0) - 0.5]);
})();
function caminoCorazon(ctx, w, h) {
  ctx.beginPath();
  CORAZON.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
  ctx.closePath();
}
function caminoRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
function caminoForma(ctx, forma, w, h) {
  switch (forma) {
    case "redondo": ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case "corazon": caminoCorazon(ctx, w, h); break;
    case "estrella": caminoEstrella(ctx, w, h); break;
    case "cinta": {
      const n = Math.min(h * 0.4, w * 0.2);
      ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2 - n, 0); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.lineTo(-w / 2 + n, 0); ctx.closePath();
      break;
    }
    case "etiqueta": {
      const n = Math.min(h * 0.45, w * 0.3);
      ctx.beginPath(); ctx.moveTo(-w / 2 + n, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2 + n, h / 2); ctx.lineTo(-w / 2, 0); ctx.closePath();
      ctx.moveTo(-w / 2 + n * 1.05 + h * 0.09, 0); ctx.arc(-w / 2 + n * 1.05, 0, h * 0.09, 0, Math.PI * 2, true);
      break;
    }
    case "sello": {
      ctx.beginPath();
      const n = 20;
      for (let i = 0; i <= n * 2; i++) {
        const t = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 0.92 : 1;
        const x = Math.cos(t) * r * w / 2, y = Math.sin(t) * r * h / 2;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      break;
    }
    case "nube": {
      ctx.beginPath();
      const cs = [[-0.28, 0.12, 0.24], [0, -0.08, 0.32], [0.28, 0.1, 0.24], [0.08, 0.2, 0.22], [-0.12, 0.2, 0.22]];
      cs.forEach(([x, y, r]) => { ctx.moveTo(x * w + r * w, y * h); ctx.ellipse(x * w, y * h, r * w, r * h * 1.25, 0, 0, Math.PI * 2); });
      break;
    }
    case "candado": caminoRect(ctx, -w / 2, -h / 2 + h * 0.4, w, h * 0.6, Math.min(w, h) * 0.12); break;
    default: caminoRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.08);
  }
}

/* ---------- patrones de fondo ---------- */

/** Rellena (x0, y0)–(x1, y1) con el patrón; quien llama ya recortó la zona. */
export function pintarPatron(ctx, f, x0, y0, x1, y1, semilla = 7) {
  const c1 = f.color || "#e9d8bf", c2 = f.color2 || "#c9a77c";
  ctx.fillStyle = c1;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const rnd = azar(semilla);
  ctx.save();
  ctx.fillStyle = c2; ctx.strokeStyle = c2;
  switch (f.patron) {
    case "rayas":
      for (let x = Math.floor(x0); x < x1; x += 1) ctx.fillRect(x, y0, 0.5, y1 - y0);
      break;
    case "diagonal": {
      ctx.lineWidth = 0.32;
      const L = (x1 - x0) + (y1 - y0);
      ctx.beginPath();
      for (let s = -L; s < L; s += 0.9) { ctx.moveTo(x0 + s, y0); ctx.lineTo(x0 + s + (y1 - y0), y1); }
      ctx.stroke();
      break;
    }
    case "cuadros":
      ctx.globalAlpha = 0.45;
      for (let x = Math.floor(x0); x < x1; x += 1) ctx.fillRect(x, y0, 0.5, y1 - y0);
      for (let y = Math.floor(y0); y < y1; y += 1) ctx.fillRect(x0, y, x1 - x0, 0.5);
      break;
    case "puntos": {
      let fila = 0;
      for (let y = Math.floor(y0); y < y1 + 0.7; y += 0.62, fila++) {
        for (let x = Math.floor(x0) + (fila % 2) * 0.35; x < x1 + 0.7; x += 0.7) { ctx.beginPath(); ctx.arc(x, y, 0.11, 0, Math.PI * 2); ctx.fill(); }
      }
      break;
    }
    case "estrellas": case "corazones": {
      for (let y = Math.floor(y0); y < y1 + 1; y += 1.25) for (let x = Math.floor(x0); x < x1 + 1; x += 1.25) {
        const px = x + rnd() * 0.7, py = y + rnd() * 0.7, s = 0.3 + rnd() * 0.25;
        ctx.save(); ctx.translate(px, py); ctx.rotate((rnd() - 0.5) * 0.8);
        if (f.patron === "estrellas") caminoEstrella(ctx, s, s); else caminoCorazon(ctx, s, s * 0.9);
        ctx.fill(); ctx.restore();
      }
      break;
    }
    case "madera": {
      const tabla = 1.7;
      ctx.lineWidth = 0.025;
      for (let y = Math.floor(y0 / tabla) * tabla; y < y1; y += tabla) {
        ctx.globalAlpha = 0.18 + rnd() * 0.12;
        ctx.fillRect(x0, y, x1 - x0, tabla);
        ctx.globalAlpha = 0.55;
        for (let k = 0; k < 4; k++) {
          const yy = y + 0.25 + k * 0.38 + rnd() * 0.1, fase = rnd() * 6, am = 0.04 + rnd() * 0.05;
          ctx.beginPath();
          for (let x = x0; x <= x1 + 0.3; x += 0.3) { const v = yy + Math.sin(x * 0.9 + fase) * am; x === x0 ? ctx.moveTo(x, v) : ctx.lineTo(x, v); }
          ctx.stroke();
        }
        ctx.globalAlpha = 0.85; ctx.fillRect(x0, y, x1 - x0, 0.05);
      }
      break;
    }
    case "ladrillos": {
      const bh = 0.55, bw = 1.3;
      ctx.lineWidth = 0.06; ctx.globalAlpha = 0.8;
      let fila = 0;
      for (let y = Math.floor(y0); y < y1; y += bh, fila++) {
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        for (let x = Math.floor(x0) - (fila % 2) * bw / 2; x < x1; x += bw) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + bh); ctx.stroke(); }
      }
      break;
    }
    case "tejas": {
      const r = 0.45;
      ctx.lineWidth = 0.06;
      let fila = 0;
      for (let y = Math.floor(y0); y < y1 + r; y += r * 1.1, fila++) {
        for (let x = Math.floor(x0) - (fila % 2) * r; x < x1 + r * 2; x += r * 2) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI); ctx.stroke(); }
      }
      break;
    }
    case "paginas":
      ctx.lineWidth = 0.02; ctx.globalAlpha = 0.7;
      ctx.beginPath();
      for (let y = Math.floor(y0); y < y1; y += 0.14) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
      break;
    case "kraft": {
      ctx.globalAlpha = 0.35;
      const n = Math.min(4000, Math.round((x1 - x0) * (y1 - y0) * 14));
      for (let i = 0; i < n; i++) ctx.fillRect(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.03 + rnd() * 0.05, 0.03);
      break;
    }
    default: break;
  }
  ctx.restore();
}

/* ---------- adornos ---------- */

let medidor = null;
function medir(texto, fuente, negrita) {
  if (!medidor) medidor = document.createElement("canvas").getContext("2d");
  medidor.font = (negrita ? "700 " : "500 ") + "100px " + (FUENTES[fuente] || FUENTES.fraunces).css;
  return medidor.measureText(texto).width / 100;
}
const lineasDe = (t) => String(t || "").split("\n");
/** Ancho de una línea en «tam» (1 = alto de la letra), con la separación entre letras. */
function anchoLinea(l, it) {
  const esp = it.espaciado || 0;
  if (!esp) return medir(l, it.fuente, it.negrita);
  const cs = [...l];
  return cs.reduce((s, ch) => s + medir(ch, it.fuente, it.negrita), 0) + esp * Math.max(0, cs.length - 1);
}
const interlinea = (it) => it.interlineado || 1.25;

/** Tamaño (cm) de la caja de un adorno, sin girar. */
export function cajaItem(it) {
  if (it.tipo === "texto") {
    const ls = lineasDe(it.texto);
    const w = Math.max(...ls.map(l => anchoLinea(l || " ", it))) * it.tam;
    return { w: Math.max(w + it.tam * 0.3, it.tam), h: it.tam * 1.25 + (ls.length - 1) * it.tam * interlinea(it) };
  }
  if (it.tipo === "linea") return { w: it.w, h: Math.max((it.grosor || 0.08) * 6, 0.35) };
  return { w: it.w, h: it.h };
}

function pintarLinea(ctx, it) {
  const w = it.w, g = it.grosor || 0.08;
  ctx.strokeStyle = it.color || "#3b2f2a";
  ctx.lineWidth = g;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const x0 = -w / 2, x1 = w / 2;
  ctx.beginPath();
  switch (it.estilo) {
    case "discontinua": ctx.setLineDash([g * 4, g * 2.6]); ctx.lineCap = "butt"; ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); break;
    case "punteada": ctx.setLineDash([0.001, g * 2.4]); ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); break;
    case "costura": ctx.setLineDash([g * 3, g * 2]); ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); break;
    case "ondulada": { const am = g * 2.2, per = Math.max(0.5, g * 9); for (let x = x0; x <= x1 + 1e-6; x += per / 16) { const y = Math.sin(((x - x0) / per) * Math.PI * 2) * am; x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } break; }
    case "zigzag": { const am = g * 2.2, per = Math.max(0.4, g * 7); let i = 0; for (let x = x0; x <= x1 + 1e-6; x += per / 2, i++) { const y = (i % 2 ? am : -am); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } break; }
    case "doble": ctx.moveTo(x0, -g * 1.4); ctx.lineTo(x1, -g * 1.4); ctx.moveTo(x0, g * 1.4); ctx.lineTo(x1, g * 1.4); break;
    default: ctx.moveTo(x0, 0); ctx.lineTo(x1, 0);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function pintarFoto(ctx, it, img, editor) {
  const w = it.w, h = it.h, borde = it.borde || "ninguno";
  let ix = -w / 2, iy = -h / 2, iw = w, ih = h;
  if (borde === "blanco" || borde === "polaroid") {
    ctx.fillStyle = "#ffffff";
    caminoRect(ctx, -w / 2, -h / 2, w, h, 0.05); ctx.fill();
    const m = Math.min(w, h) * (borde === "polaroid" ? 0.07 : 0.06);
    ix += m; iy += m; iw -= 2 * m; ih -= borde === "polaroid" ? m * 3.4 : 2 * m;
  }
  ctx.save();
  if (borde === "redondo") { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else { ctx.beginPath(); ctx.rect(ix, iy, iw, ih); }
  ctx.clip();
  if (img && img.complete && img.naturalWidth) {
    const ar = img.naturalWidth / img.naturalHeight, ar2 = iw / ih;
    let sw = img.naturalWidth, sh = img.naturalHeight;
    if (ar > ar2) sw = sh * ar2; else sh = sw / ar2;
    const fx = it.fx ?? 0.5, fy = it.fy ?? 0.5;
    ctx.drawImage(img, (img.naturalWidth - sw) * fx, (img.naturalHeight - sh) * fy, sw, sh, ix, iy, iw, ih);
  } else {
    // Espacio para la foto: se ve en el editor y también en el PDF (para pegar una foto impresa).
    ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = "rgba(90,70,55,0.55)"; ctx.lineWidth = Math.max(0.02, Math.min(iw, ih) * 0.015);
    ctx.setLineDash([0.18, 0.12]); ctx.strokeRect(ix + 0.08, iy + 0.08, iw - 0.16, ih - 0.16); ctx.setLineDash([]);
    const s = Math.min(iw, ih) * 0.28;
    ctx.fillStyle = "rgba(90,70,55,0.5)";
    caminoRect(ctx, -s / 2, -s * 0.42, s, s * 0.72, s * 0.1); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.arc(0, -s * 0.06, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(90,70,55,0.5)"; ctx.beginPath(); ctx.arc(0, -s * 0.06, s * 0.12, 0, Math.PI * 2); ctx.fill();
    if (s > 0.5) {
      ctx.save(); ctx.translate(0, s * 0.62); ctx.scale(s / 400, s / 400);
      ctx.font = "700 100px Manrope, Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(editor ? "Tu foto" : "Pega aquí tu foto", 0, 0); ctx.restore();
    }
  }
  ctx.restore();
}

function pintarTexto(ctx, it) {
  const ls = lineasDe(it.texto), t = it.tam, esp = (it.espaciado || 0) * 100;
  ctx.save();
  ctx.scale(t / 100, t / 100);
  ctx.font = (it.negrita ? "700 " : "500 ") + "100px " + (FUENTES[it.fuente] || FUENTES.fraunces).css;
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = it.color || "#2a1d14";
  const alto = 100 * interlinea(it), y0 = -((ls.length - 1) * alto) / 2;
  const anchos = ls.map(l => anchoLinea(l, it) * 100), W = Math.max(0, ...anchos);
  const x0 = (i) => (it.alinear === "izq" ? -W / 2 : it.alinear === "der" ? W / 2 - anchos[i] : -anchos[i] / 2);
  const linea = (l, i, fn) => {
    const y = y0 + i * alto;
    if (!esp) { fn(l, x0(i), y); return; }
    let x = x0(i);
    for (const ch of l) { fn(ch, x, y); x += ctx.measureText(ch).width + esp; }
  };
  if (it.contorno) { ctx.strokeStyle = it.contorno; ctx.lineWidth = 14; ctx.lineJoin = "round"; ls.forEach((l, i) => linea(l, i, (s, x, y) => ctx.strokeText(s, x, y))); }
  ls.forEach((l, i) => linea(l, i, (s, x, y) => ctx.fillText(s, x, y)));
  ctx.restore();
}

/* ---------- zonas de actividad ---------- */

function iconoZona(ctx, zona, s, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = s * 0.09; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (zona === "pegar") {
    caminoRect(ctx, -s / 2, -s * 0.36, s, s * 0.72, s * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.12, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.28); ctx.lineTo(-s * 0.05, -s * 0.02); ctx.lineTo(s * 0.12, s * 0.14); ctx.lineTo(s * 0.24, s * 0.04); ctx.lineTo(s * 0.42, s * 0.26); ctx.stroke();
  } else if (zona === "dibujar" || zona === "colorear") {
    ctx.rotate(-Math.PI / 4);
    caminoRect(ctx, -s * 0.12, -s * 0.48, s * 0.24, s * 0.7, s * 0.04); zona === "colorear" ? ctx.fill() : ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.22); ctx.lineTo(0, s * 0.48); ctx.lineTo(s * 0.12, s * 0.22); ctx.closePath(); ctx.stroke();
  } else if (zona === "responder") {
    caminoRect(ctx, -s / 2, -s * 0.42, s, s * 0.62, s * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.2); ctx.lineTo(-s * 0.3, s * 0.46); ctx.lineTo(s * 0.02, s * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.28, -s * 0.2); ctx.lineTo(s * 0.28, -s * 0.2); ctx.moveTo(-s * 0.28, 0); ctx.lineTo(s * 0.12, 0); ctx.stroke();
  } else {
    ctx.beginPath(); for (const y of [-0.3, 0, 0.3]) { ctx.moveTo(-s * 0.45, y * s); ctx.lineTo(s * 0.45, y * s); } ctx.stroke();
  }
  ctx.restore();
}

/** Parte un texto en líneas que caben en `ancho` (cm) con letra de alto `tam`. */
function envolver(texto, ancho, tam, negrita = true) {
  const out = [];
  for (const parrafo of lineasDe(texto)) {
    let lin = "";
    for (const p of parrafo.split(" ")) {
      const prueba = lin ? lin + " " + p : p;
      if (lin && medir(prueba, "manrope", negrita) * tam > ancho) { out.push(lin); lin = p; } else lin = prueba;
    }
    out.push(lin);
  }
  return out;
}

function pintarZona(ctx, it) {
  const w = it.w, h = it.h, col = it.color || "#5a4636", tam = it.tam || 0.42, zona = ZONAS[it.zona] ? it.zona : "escribir";
  const r = Math.min(w, h) * 0.06;
  ctx.save();
  if (it.fondo !== false) { ctx.fillStyle = "rgba(255,255,255,0.9)"; caminoRect(ctx, -w / 2, -h / 2, w, h, r); ctx.fill(); }
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.025, tam * 0.07); ctx.setLineDash([tam * 0.42, tam * 0.28]);
  caminoRect(ctx, -w / 2, -h / 2, w, h, r); ctx.stroke(); ctx.setLineDash([]);
  const pad = Math.min(tam * 0.6, w * 0.08, h * 0.12);
  const fuenteZ = (t) => "800 " + 100 + "px Manrope, Arial, sans-serif";
  const texto = it.texto == null ? ZONAS[zona] : it.texto;
  ctx.fillStyle = col;
  if (zona === "pegar") {
    const s = Math.min(w, h) * 0.3;
    const ls = texto ? envolver(texto, w - 2 * pad, tam) : [];
    const altoT = ls.length * tam * 1.25, y = -(s + (ls.length ? tam * 0.5 + altoT : 0)) / 2;
    ctx.save(); ctx.globalAlpha = 0.75; ctx.translate(0, y + s / 2); iconoZona(ctx, zona, s, col); ctx.restore();
    ctx.save(); ctx.font = fuenteZ(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ls.forEach((l, i) => { ctx.save(); ctx.translate(0, y + s + tam * 0.5 + tam * 0.625 + i * tam * 1.25); ctx.scale(tam / 100, tam / 100); ctx.fillText(l, 0, 0); ctx.restore(); });
    ctx.restore();
  } else {
    const s = tam * 1.15, x0 = -w / 2 + pad, y0 = -h / 2 + pad;
    ctx.save(); ctx.translate(x0 + s / 2, y0 + s / 2); iconoZona(ctx, zona, s, col); ctx.restore();
    const ls = texto ? envolver(texto, w - 2 * pad - s - tam * 0.35, tam) : [];
    ctx.save(); ctx.font = fuenteZ(); ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ls.forEach((l, i) => { ctx.save(); ctx.translate(x0 + s + tam * 0.35, y0 + s / 2 + i * tam * 1.25); ctx.scale(tam / 100, tam / 100); ctx.fillText(l, 0, 0); ctx.restore(); });
    ctx.restore();
    if (zona === "responder" || zona === "escribir") {
      const paso = it.renglon || Math.max(0.6, tam * 1.9);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(0.018, tam * 0.045);
      ctx.beginPath();
      for (let y = y0 + Math.max(s, ls.length * tam * 1.25) + paso * 0.9; y < h / 2 - pad * 0.6; y += paso) { ctx.moveTo(-w / 2 + pad, y); ctx.lineTo(w / 2 - pad, y); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function pintarFigura(ctx, it) {
  const w = it.w, h = it.h;
  ctx.fillStyle = it.color || "#d8a838";
  caminoForma(ctx, it.forma, w, h);
  if (!it.sinRelleno) ctx.fill("evenodd");
  if (it.forma === "candado") {
    ctx.strokeStyle = it.color || "#d8a838"; ctx.lineWidth = w * 0.13;
    const cy = -h / 2 + h * 0.4, r = w * 0.3;
    ctx.beginPath(); ctx.moveTo(-r, cy); ctx.lineTo(-r, cy - h * 0.12); ctx.arc(0, cy - h * 0.12, r, Math.PI, 0); ctx.lineTo(r, cy); ctx.stroke();
    ctx.fillStyle = "rgba(30,20,12,0.55)";
    const k = h * 0.62 / 2 + cy;
    ctx.beginPath(); ctx.arc(0, k - h * 0.04, w * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-w * 0.05, k - h * 0.02); ctx.lineTo(w * 0.05, k - h * 0.02); ctx.lineTo(w * 0.03, k + h * 0.12); ctx.lineTo(-w * 0.03, k + h * 0.12); ctx.closePath(); ctx.fill();
  }
  if (it.borde) {
    ctx.strokeStyle = it.borde; ctx.lineWidth = Math.max(0.03, Math.min(w, h) * 0.04);
    caminoForma(ctx, it.forma, w, h); ctx.stroke();
  }
}

/** Un adorno, en el marco de su cara. */
export function pintarItem(ctx, it, cara, imgs, editor = false) {
  ctx.save();
  ctx.translate(it.x * cara.w, it.y * cara.h);
  if (it.rot) ctx.rotate(it.rot * Math.PI / 180);
  if (it.opacidad != null && it.opacidad < 1) ctx.globalAlpha = it.opacidad;
  if (it.tipo === "imagen") pintarFoto(ctx, it, it.img ? imgs.get(it.img) : null, editor);
  else if (it.tipo === "texto") pintarTexto(ctx, it);
  else if (it.tipo === "linea") pintarLinea(ctx, it);
  else if (it.tipo === "zona") pintarZona(ctx, it);
  else pintarFigura(ctx, it);
  ctx.restore();
}

/** Camino de la cara (con sus agujeros) en su marco. */
export function caminoCara(ctx, cara) {
  ctx.beginPath();
  for (const p of cara.polys) {
    p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    for (const h of p.agujeros) { h.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  }
}

/** Fondo y adornos de una cara, en su marco (cm). */
export function pintarCara(ctx, cara, deco, imgs, editor = false) {
  ctx.save();
  caminoCara(ctx, cara);
  ctx.clip("evenodd");
  pintarPatron(ctx, fondoDe(deco, cara.id), -0.6, -0.6, cara.w + 0.6, cara.h + 0.6, cara.id.length * 31 + 7);
  const items = (deco.caras && deco.caras[cara.id] && deco.caras[cara.id].items) || [];
  for (const it of items) pintarItem(ctx, it, cara, imgs, editor);
  ctx.restore();
}

/* ---------- red completa de una pieza ---------- */

const trazar = (ctx, pts, caja) => { pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - caja.minX, caja.maxY - y) : ctx.moveTo(x - caja.minX, caja.maxY - y))); ctx.closePath(); };

/**
 * Dibuja la red de una pieza con el lienzo en cm y el origen en la esquina
 * superior izquierda de la pieza.
 *   modo "hoja"   para imprimir: sangrado de color y líneas de corte/doblez
 *        "editor" líneas suaves
 *        "3d"     sin líneas (textura de la vista 3D)
 *        "plano"  solo líneas, sin color (miniaturas)
 */
export function dibujarPieza(ctx, geo, pi, deco, imgs, modo = "editor", parte = null) {
  const pieza = geo.piezas[pi], caja = parte ? parte.caja : pieza.caja;
  const solo = parte ? parte.paneles : null, esta = (i) => !solo || solo.has(i);
  const caras = geo.caras.filter(c => c.pieza === pi && (!solo || c.paneles.some(esta)));
  const colorCara = (id) => fondoDe(deco, id).color;
  if (modo !== "plano") {
    // Sangrado: un borde de color hacia afuera, para que al recortar no quede blanco.
    if (modo === "hoja" && !deco.blanco) {
      for (const p of pieza.paneles) {
        if (p.tipo === "pestana" || !esta(p.i)) continue;
        ctx.beginPath(); trazar(ctx, p.pts, caja);
        const c = colorCara(p.cara);
        ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 0.28; ctx.lineJoin = "round";
        ctx.fill(); ctx.stroke();
      }
    }
    // Una parte (caja grande por partes): todo se recorta a sus paneles.
    if (solo) {
      ctx.save();
      ctx.beginPath();
      for (const p of pieza.paneles) if (esta(p.i)) trazar(ctx, p.pts, caja);
      ctx.clip();
    }
    for (const p of pieza.paneles) {
      if ((p.cara && p.tipo !== "pestana") || !esta(p.i)) continue;
      ctx.save();
      ctx.beginPath(); trazar(ctx, p.pts, caja); p.agujeros.forEach(h => trazar(ctx, h, caja));
      ctx.clip("evenodd");
      if (p.tipo === "pestana") { ctx.fillStyle = GRIS_PEGAR; ctx.fillRect(-1, -1, caja.w + 2, caja.h + 2); }
      else pintarPatron(ctx, fondoDe(deco, null), -0.5, -0.5, caja.w + 0.5, caja.h + 0.5, 3);
      ctx.restore();
    }
    for (const cara of caras) {
      ctx.save();
      ctx.transform(cara.R[0], -cara.R[1], -cara.Up[0], cara.Up[1], cara.O[0] - caja.minX, caja.maxY - cara.O[1]);
      pintarCara(ctx, cara, deco, imgs, modo === "editor");
      ctx.restore();
    }
    // Adornos libres de «Toda la plantilla»: pueden cruzar de una cara a otra.
    const libre = deco.caras && deco.caras["pl-" + pieza.id];
    if (libre && libre.items && libre.items.length) {
      const pc = carasPlantilla(geo)[pi];
      ctx.save();
      ctx.translate(pieza.caja.minX - caja.minX, caja.maxY - pieza.caja.maxY);
      caminoCara(ctx, pc); ctx.clip("evenodd");
      for (const it of libre.items) pintarItem(ctx, it, pc, imgs, modo === "editor");
      ctx.restore();
    }
    if (solo) {
      ctx.restore();
      // Pestañas de unión (donde se cortó la plantilla): grises, con su letra.
      for (const u of parte.pestanas) {
        ctx.save(); ctx.beginPath(); trazar(ctx, u.pts, caja);
        ctx.fillStyle = GRIS_PEGAR; ctx.fill(); ctx.restore();
      }
    }
  }
  if (modo === "3d") return;
  // Líneas: cortes continuos, dobleces punteados.
  let { cortes, dobleces } = segmentos(pieza);
  if (solo) {
    cortes = cortes.filter(s => esta(s[2]));
    dobleces = dobleces.filter(s => esta(s[2]) && esta(pieza.paneles[s[2]].padre));
    // El borde por donde esta parte se separó de la otra se recorta.
    for (const p of pieza.paneles) if (esta(p.i) && p.padre >= 0 && !esta(p.padre)) cortes.push([p.pts[0], p.pts[1], p.i]);
    for (const u of parte.pestanas) {
      dobleces.push([u.pts[0], u.pts[1], -1, 1]);
      for (let j = 1; j < u.pts.length; j++) cortes.push([u.pts[j], u.pts[(j + 1) % u.pts.length], -1]);
    }
  }
  const pinta = (segs, est, alfa = 1) => {
    ctx.save();
    ctx.globalAlpha = alfa;
    ctx.strokeStyle = est.color; ctx.lineWidth = modo === "hoja" ? est.ancho : Math.max(est.ancho, 0.035);
    ctx.setLineDash(est.guion || []); ctx.lineCap = "butt";
    ctx.beginPath();
    for (const s of segs) { ctx.moveTo(s[0][0] - caja.minX, caja.maxY - s[0][1]); ctx.lineTo(s[1][0] - caja.minX, caja.maxY - s[1][1]); }
    ctx.stroke(); ctx.restore();
  };
  const suave = modo === "editor" ? 0.65 : 1;
  pinta(dobleces.filter(d => d[3] > 0), ESTILOS.valle, suave);
  pinta(dobleces.filter(d => d[3] < 0), ESTILOS.monte, suave);
  pinta(cortes, ESTILOS.corte, modo === "editor" ? 0.8 : 1);
  if (solo) letrasParte(ctx, parte, caja);
}

/** Letras de unión: «A» en la pestaña y «Pega A aquí» en el borde que la recibe. */
function letrasParte(ctx, parte, caja) {
  const e = parte.escala || 1;
  const rotulo = (x, y, s, tam, circulo) => {
    ctx.save();
    ctx.translate(x - caja.minX, caja.maxY - y); ctx.scale(tam / 100, tam / 100);
    ctx.font = "800 100px Manrope, Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (circulo) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#2a1d14"; ctx.lineWidth = 9; ctx.stroke();
    }
    ctx.fillStyle = "#2a1d14"; ctx.fillText(s, 0, 4);
    ctx.restore();
  };
  // En la pestaña, la letra grande; en el borde que la recibe, la misma letra
  // pequeña en un círculo (queda junto al doblez, casi no se ve con la caja armada).
  for (const u of parte.pestanas) {
    const c = u.pts.reduce((s, p) => [s[0] + p[0] / u.pts.length, s[1] + p[1] / u.pts.length], [0, 0]);
    rotulo(c[0], c[1], u.letra, 0.42 / e, false);
  }
  for (const r of parte.recibe) rotulo(r.x, r.y, r.letra, 0.3 / e, true);
}

/**
 * Caja grande por partes: separa cada pieza en partes que caben en (w × h) cm
 * de hoja, ya ampliadas por `escala`. Donde se separa una bisagra, la parte
 * de arriba del árbol lleva una pestaña gris con una letra y la otra parte el
 * rótulo «Pega X aquí». Devuelve [{ pieza, nombre, paneles: Set, caja, pestanas, recibe, escala }].
 */
export function partesDe(geo, w, h, escala) {
  const out = [];
  let n = 0;
  const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  geo.piezas.forEach((pieza, pi) => {
    const P = pieza.paneles, hijos = P.map(() => []);
    P.forEach(p => { if (p.padre >= 0) hijos[p.padre].push(p.i); });
    const sub = (i) => [i, ...hijos[i].flatMap(sub)];
    const tab = 1.1 / escala;
    const pestanaDe = (c) => {
      const p = P[c], a = p.pts[0], b = p.pts[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.min(tab, L * 0.35), bb = Math.min(t, L * 0.25);
      return [a, b, [b[0] + p.V[0] * t - u[0] * bb, b[1] + p.V[1] * t - u[1] * bb], [a[0] + p.V[0] * t + u[0] * bb, a[1] + p.V[1] * t + u[1] * bb]];
    };
    const cajaDe = (set, extra = []) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const ver = (q) => { minX = Math.min(minX, q[0]); minY = Math.min(minY, q[1]); maxX = Math.max(maxX, q[0]); maxY = Math.max(maxY, q[1]); };
      set.forEach(i => P[i].pts.forEach(ver));
      extra.forEach(pts => pts.forEach(ver));
      return { minX: minX - 0.15 / escala, minY: minY - 0.15 / escala, maxX: maxX + 0.15 / escala, maxY: maxY + 0.15 / escala, get w() { return this.maxX - this.minX; }, get h() { return this.maxY - this.minY; } };
    };
    const entra = (b) => { const W = b.w * escala, H = b.h * escala; return (W <= w && H <= h) || (H <= w && W <= h); };
    const area = (i) => { const b = cajaDe(new Set(sub(i))); return b.w * b.h; };
    const partir = (raiz, letraRecibe) => {
      const set = new Set(sub(raiz)), sueltos = [];
      const huecos = () => sueltos.map(pestanaDe);
      if (!entra(cajaDe(set, huecos()))) {
        // Se separan primero los hijos más grandes (nunca una pestaña sola).
        const cand = [...set].filter(i => i !== raiz && set.has(P[i].padre) && P[i].tipo !== "pestana")
          .sort((a, b) => area(b) - area(a));
        for (const c of cand) {
          if (entra(cajaDe(set, huecos()))) break;
          if (!set.has(c)) continue;
          sub(c).forEach(i => set.delete(i));
          sueltos.push(c);
        }
      }
      const letras = sueltos.map(() => LETRAS[n++ % 26] + (n > 26 ? Math.ceil(n / 26) : ""));
      const pestanas = sueltos.map((c, j) => ({ hijo: c, letra: letras[j], pts: pestanaDe(c) }));
      const recibe = [];
      if (letraRecibe) {
        const p = P[raiz], a = p.pts[0], b = p.pts[1], d = 0.35 / escala;
        recibe.push({ letra: letraRecibe, x: (a[0] + b[0]) / 2 + p.V[0] * d, y: (a[1] + b[1]) / 2 + p.V[1] * d });
      }
      const parte = { pieza: pi, nombre: pieza.nombre, raiz, paneles: set, pestanas, recibe, escala, caja: cajaDe(set, pestanas.map(t => t.pts)) };
      parte.cabe = entra(parte.caja);
      out.push(parte);
      sueltos.forEach((c, j) => partir(c, letras[j]));
    };
    partir(0, null);
  });
  return out;
}

/** Lienzo con la red de una pieza a k px por cm. */
export function lienzoPieza(geo, pi, deco, imgs, k, modo) {
  const caja = geo.piezas[pi].caja;
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(caja.w * k)); c.height = Math.max(2, Math.round(caja.h * k));
  const ctx = c.getContext("2d");
  if (modo === "hoja" || modo === "plano") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.scale(k, k);
  dibujarPieza(ctx, geo, pi, deco, imgs, modo);
  return c;
}

/* ---------- hojas para imprimir ---------- */

function fuente(k, tam, peso = 700) { return peso + " " + Math.max(8, Math.round(tam * k)) + "px Manrope, Arial, sans-serif"; }
function recortarTexto(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 3 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

function encabezado(ctx, k, hoja, titulo, n, total, tipos) {
  const x0 = MARGEN, y0 = MARGEN;
  ctx.save();
  ctx.fillStyle = "#2a1d14"; ctx.font = fuente(k, 0.4, 800); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillText(recortarTexto(ctx, "Crea+ · " + (titulo || "Baúl de recuerdo"), (hoja.w - 2 * MARGEN - 4) * k), x0 * k, (y0 + 0.45) * k);
  ctx.textAlign = "right"; ctx.fillStyle = "#7a6656"; ctx.font = fuente(k, 0.3, 700);
  ctx.fillText("Hoja " + n + " de " + total, (hoja.w - MARGEN) * k, (y0 + 0.45) * k);
  ctx.restore();
  let x = x0;
  const yl = y0 + 1.0;
  const item = (tipo, rotulo) => {
    ctx.save();
    if (tipo === "pegar") { ctx.fillStyle = GRIS_PEGAR; ctx.fillRect(x * k, (yl - 0.17) * k, 0.8 * k, 0.34 * k); }
    else {
      const e = ESTILOS[tipo];
      ctx.strokeStyle = e.color; ctx.lineWidth = Math.max(1.2, e.ancho * k); ctx.setLineDash(e.guion ? e.guion.map(v => v * k) : []);
      ctx.beginPath(); ctx.moveTo(x * k, yl * k); ctx.lineTo((x + 0.8) * k, yl * k); ctx.stroke();
    }
    ctx.fillStyle = "#4a3a2e"; ctx.font = fuente(k, 0.24, 700); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.setLineDash([]);
    ctx.fillText(rotulo, (x + 0.95) * k, yl * k);
    const ancho = ctx.measureText(rotulo).width / k;
    ctx.restore();
    x += 0.95 + ancho + 0.4;
  };
  item("corte", "Cortar");
  if (tipos.valle) item("valle", "Doblar");
  if (tipos.monte) item("monte", "Doblar al revés");
  if (tipos.pegar) item("pegar", "Pegar");
  const rx = hoja.w - MARGEN - 5, ry = y0 + 1.42;
  ctx.save();
  ctx.strokeStyle = "#2a1d14"; ctx.lineWidth = Math.max(1, 0.02 * k);
  ctx.beginPath(); ctx.moveTo(rx * k, ry * k); ctx.lineTo((rx + 5) * k, ry * k);
  for (let i = 0; i <= 5; i++) { ctx.moveTo((rx + i) * k, (ry - (i % 5 ? 0.1 : 0.18)) * k); ctx.lineTo((rx + i) * k, ry * k); }
  ctx.stroke();
  ctx.fillStyle = "#7a6656"; ctx.font = fuente(k, 0.2, 700); ctx.textAlign = "right"; ctx.textBaseline = "bottom";
  ctx.fillText("Debe medir 5 cm", (rx - 0.15) * k, (ry + 0.06) * k);
  ctx.restore();
  ctx.fillStyle = "#e9e1d8";
  ctx.fillRect(MARGEN * k, (MARGEN + ENCABEZADO - 0.12) * k, (hoja.w - 2 * MARGEN) * k, Math.max(1, 0.02 * k));
}

function parrafo(ctx, k, s, x, y, ancho, tam = 0.3, color = "#3a2a1e", peso = 500) {
  ctx.save();
  ctx.fillStyle = color; ctx.font = fuente(k, tam, peso); ctx.textBaseline = "top"; ctx.textAlign = "left";
  const palabras = s.split(" ");
  let lin = "", yy = y;
  const alto = tam * 1.45;
  for (const p of palabras) {
    const prueba = lin ? lin + " " + p : p;
    if (ctx.measureText(prueba).width > ancho * k && lin) { ctx.fillText(lin, x * k, yy * k); lin = p; yy += alto; }
    else lin = prueba;
  }
  if (lin) { ctx.fillText(lin, x * k, yy * k); yy += alto; }
  ctx.restore();
  return yy;
}

const cmTxt = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",") + " cm";

/** Los tres tamaños de la caja grande por partes (nivel 1, 2, 3). */
export const TAMANOS_GRANDES = [
  { id: 1, nombre: "Grande" },
  { id: 2, nombre: "Muy grande" },
  { id: 3, nombre: "Gigante" }
];
/**
 * Factores de ampliación de los tres tamaños para esta caja y esta hoja.
 * «Gigante» es lo más grande en que cada cara aún cabe entera en una hoja
 * (nunca se corta una cara: la caja no pierde firmeza), con tope ×3.
 */
export function factoresGrandes(geo, hoja) {
  const cabeEn = (f) => partesGrandes(geo, hoja, f).every(p => p.cabe);
  let lo = 1, hi = 3;
  if (cabeEn(hi)) lo = hi;
  else for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (cabeEn(m)) lo = m; else hi = m; }
  const max = Math.floor(lo * 10) / 10;
  if (max < 1.3) return null;
  const r = (v) => Math.round(v * 10) / 10;
  return [r(1 + (max - 1) * 0.45), r(1 + (max - 1) * 0.75), max];
}
const COTA = 0.6, INFO = 0.75;
/** Área (cm) donde cabe una parte en una hoja: se descuentan la línea de datos y las cotas. */
export const areaParte = (hoja) => ({ w: hoja.w - 2 * MARGEN - COTA, h: hoja.h - 2 * MARGEN - ENCABEZADO - INFO - COTA });

/** Pasos de armado: generales + los del modelo (+ cómo unir las partes, si es grande). */
export function pasosDe(geo, grande = null) {
  const m = geo.modelo;
  return [
    "Imprime al 100 % (sin «ajustar a la página»). La regla de arriba debe medir 5 cm.",
    "Usa cartulina delgada o papel grueso (de 150 a 220 g): la caja queda firme y se dobla bien.",
    ...(grande ? [
      "Esta caja viene por partes: cada hoja trae una parte. Recórtalas todas antes de pegar.",
      "Une las partes por la letra: la pestaña gris con la letra A va por dentro del borde que tiene la A pequeña en un círculo, y así con cada letra. Pégala bien plana y deja secar antes de doblar: así la caja no se abre ni se tuerce."
    ] : []),
    "Recorta por las líneas continuas. Las ventanas y ranuras también se recortan.",
    "Antes de doblar, repasa cada línea punteada con una regla y un bolígrafo sin tinta: así el doblez queda recto.",
    ...m.pasos,
    "Las zonas grises son pestañas: van por dentro y se pegan con pegante en barra o cinta doble faz."
  ];
}

function hojaInstrucciones(geo, hoja, k, titulo, n, total, foto, grande) {
  const c = document.createElement("canvas");
  c.width = Math.round(hoja.w * k); c.height = Math.round(hoja.h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  const x0 = MARGEN, ancho = hoja.w - 2 * MARGEN, f = grande ? grande.f : 1;
  ctx.fillStyle = "#2a1d14"; ctx.font = "600 " + Math.round(0.75 * k) + "px Fraunces, Georgia, serif"; ctx.textBaseline = "top";
  ctx.fillText(recortarTexto(ctx, titulo || geo.modelo.nombre, (ancho - 3) * k), x0 * k, MARGEN * k);
  ctx.fillStyle = "#7a6656"; ctx.font = fuente(k, 0.3, 700); ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, (hoja.w - MARGEN) * k, (MARGEN + 0.12) * k);
  ctx.textAlign = "left";
  const arm = medidaArmada(geo);
  const medidas = "Armada mide " + cmTxt(arm.ancho * f).replace(" cm", "") + " × " + cmTxt(arm.fondo * f).replace(" cm", "") + " × " + cmTxt(arm.alto * f) + " (ancho × fondo × alto)";
  const piezas = grande ? grande.nPartes + " partes, una por hoja (tamaño " + grande.nombre.toLowerCase() + ")" : geo.piezas.length + (geo.piezas.length === 1 ? " pieza" : " piezas") + " (" + geo.piezas.map(p => p.nombre).join(", ") + ")";
  let y = parrafo(ctx, k, geo.modelo.nombre + " — " + medidas + " · " + piezas, x0, MARGEN + 1.05, ancho, 0.3, "#7a6656", 700) + 0.35;
  if (foto) {
    const fw = Math.min(ancho, 12), fh = Math.min(fw * foto.height / foto.width, 7.5);
    const fw2 = fh * foto.width / foto.height;
    ctx.save();
    ctx.fillStyle = "#f5efe7"; caminoRect(ctx, x0 * k, y * k, ancho * k, (fh + 0.4) * k, 0.3 * k); ctx.fill();
    ctx.drawImage(foto, (x0 + (ancho - fw2) / 2) * k, (y + 0.2) * k, fw2 * k, fh * k);
    ctx.restore();
    y += fh + 0.9;
  }
  ctx.fillStyle = "#2a1d14"; ctx.font = fuente(k, 0.42, 800);
  ctx.fillText("Cómo armarla", x0 * k, y * k);
  y += 0.8;
  pasosDe(geo, grande).forEach((p, i) => {
    ctx.save();
    ctx.fillStyle = "#c2621f"; ctx.beginPath(); ctx.arc((x0 + 0.3) * k, (y + 0.22) * k, 0.27 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = fuente(k, 0.3, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), (x0 + 0.3) * k, (y + 0.23) * k);
    ctx.restore();
    y = parrafo(ctx, k, p, x0 + 0.85, y, ancho - 0.85, 0.32) + 0.22;
  });
  pieMarca(ctx, k, hoja);
  return c;
}

/** Cota de dibujo técnico (cm de la hoja): línea con topes y la medida en el centro. */
function cota(ctx, k, x1, y1, x2, y2, texto, vertical) {
  ctx.save();
  ctx.strokeStyle = "#6b5a4c"; ctx.fillStyle = "#4a3a2e"; ctx.lineWidth = Math.max(1, 0.018 * k);
  const t = 0.12;
  ctx.beginPath();
  ctx.moveTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k);
  if (vertical) { ctx.moveTo((x1 - t) * k, y1 * k); ctx.lineTo((x1 + t) * k, y1 * k); ctx.moveTo((x2 - t) * k, y2 * k); ctx.lineTo((x2 + t) * k, y2 * k); }
  else { ctx.moveTo(x1 * k, (y1 - t) * k); ctx.lineTo(x1 * k, (y1 + t) * k); ctx.moveTo(x2 * k, (y2 - t) * k); ctx.lineTo(x2 * k, (y2 + t) * k); }
  ctx.stroke();
  ctx.translate(((x1 + x2) / 2) * k, ((y1 + y2) / 2) * k);
  if (vertical) ctx.rotate(-Math.PI / 2);
  ctx.font = fuente(k, 0.22, 700); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const tw = ctx.measureText(texto).width + 0.16 * k;
  ctx.fillStyle = "#fff"; ctx.fillRect(-tw / 2, -0.15 * k, tw, 0.3 * k);
  ctx.fillStyle = "#4a3a2e"; ctx.fillText(texto, 0, 0);
  ctx.restore();
}

function tiposDe(geo, grande) {
  const tipos = { valle: !!grande, monte: false, pegar: !!grande };
  geo.piezas.forEach(p => {
    segmentos(p).dobleces.forEach(d => { if (d[3] > 0) tipos.valle = true; else tipos.monte = true; });
    if (p.paneles.some(q => q.tipo === "pestana")) tipos.pegar = true;
  });
  return tipos;
}

/** Partes de la caja grande para una hoja y un tamaño (f). */
export function partesGrandes(geo, hoja, f) {
  const a = areaParte(hoja);
  return partesDe(geo, a.w, a.h, f);
}

/**
 * Hojas del PDF (lienzos a k px por cm): primero las instrucciones (si se
 * piden), luego las piezas acomodadas o, si `grande` = { f, nombre }, una
 * parte ampliada por hoja. `foto` = lienzo con la caja en 3D.
 */
export function hojasImprimir(geo, deco, imgs, hoja, k, titulo, { instrucciones = true, foto = null, grande = null } = {}) {
  const tipos = tiposDe(geo, grande);
  const nueva = () => {
    const c = document.createElement("canvas");
    c.width = Math.round(hoja.w * k); c.height = Math.round(hoja.h * k);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    return [c, ctx];
  };
  const out = [];
  if (grande) {
    const partes = partesGrandes(geo, hoja, grande.f), f = grande.f;
    const total = partes.length + (instrucciones ? 1 : 0);
    if (instrucciones) out.push(hojaInstrucciones(geo, hoja, k, titulo, 1, total, foto, { ...grande, nPartes: partes.length }));
    const area = areaParte(hoja);
    partes.forEach((parte, i) => {
      const [c, ctx] = nueva();
      encabezado(ctx, k, hoja, titulo, i + 1 + (instrucciones ? 1 : 0), total, tipos);
      const W = parte.caja.w * f, H = parte.caja.h * f;
      const giro = !(W <= area.w && H <= area.h) && H <= area.w && W <= area.h;
      const pw = giro ? H : W, ph = giro ? W : H;
      const y0 = MARGEN + ENCABEZADO;
      const letras = parte.pestanas.map(u => u.letra), recibe = parte.recibe.map(r => r.letra);
      ctx.save();
      ctx.fillStyle = "#2a1d14"; ctx.font = fuente(k, 0.3, 800); ctx.textBaseline = "middle";
      ctx.fillText("Parte " + (i + 1) + " de " + partes.length + (geo.piezas.length > 1 ? " · " + parte.nombre : "") + " · mide " + cmTxt(W).replace(" cm", "") + " × " + cmTxt(H), MARGEN * k, (y0 + 0.25) * k);
      ctx.fillStyle = "#7a6656"; ctx.font = fuente(k, 0.24, 700); ctx.textAlign = "right";
      const union = [letras.length ? "Pestañas: " + letras.join(", ") : "", recibe.length ? "Recibe: " + recibe.join(", ") : ""].filter(Boolean).join(" · ");
      if (union) ctx.fillText(union, (hoja.w - MARGEN) * k, (y0 + 0.25) * k);
      ctx.restore();
      const px = MARGEN + (area.w - pw) / 2, py = y0 + INFO + COTA;
      cota(ctx, k, px, py - COTA * 0.5, px + pw, py - COTA * 0.5, cmTxt(pw), false);
      cota(ctx, k, px + pw + COTA * 0.5, py, px + pw + COTA * 0.5, py + ph, cmTxt(ph), true);
      ctx.save();
      ctx.translate(px * k, py * k);
      if (giro) { ctx.translate(pw * k, 0); ctx.rotate(Math.PI / 2); }
      ctx.scale(k * f, k * f);
      dibujarPieza(ctx, geo, parte.pieza, deco, imgs, "hoja", parte);
      ctx.restore();
      pieMarca(ctx, k, hoja);
      out.push(c);
    });
    return out;
  }
  const items = geo.piezas.map(p => ({ ancho: p.caja.w, alto: p.caja.h, nombre: p.nombre, i: p.i }));
  const pags = paginar(items, hoja);
  const total = pags.length + (instrucciones ? 1 : 0);
  if (instrucciones) out.push(hojaInstrucciones(geo, hoja, k, titulo, 1, total, foto, null));
  pags.forEach((pag, n) => {
    const [c, ctx] = nueva();
    encabezado(ctx, k, hoja, titulo, n + 1 + (instrucciones ? 1 : 0), total, tipos);
    for (const it of pag.piezas) {
      ctx.save();
      ctx.translate((MARGEN + it.x) * k, (MARGEN + ENCABEZADO + it.y) * k);
      if (it.giro) { ctx.translate(it.w * k, 0); ctx.rotate(Math.PI / 2); }
      ctx.scale(k, k);
      dibujarPieza(ctx, geo, it.p.i, deco, imgs, "hoja");
      ctx.save(); ctx.scale(0.01, 0.01);
      ctx.fillStyle = "#7a6656"; ctx.font = "800 28px Manrope, Arial, sans-serif"; ctx.textBaseline = "top";
      ctx.fillText((geo.piezas.length > 1 ? "Pieza: " + it.p.nombre + " · " : "") + cmTxt(it.p.ancho).replace(" cm", "") + " × " + cmTxt(it.p.alto), 4, 4);
      ctx.restore();
      ctx.restore();
    }
    pieMarca(ctx, k, hoja);
    out.push(c);
  });
  return out;
}

/* ---------- adornos de partida de cada modelo ---------- */

const T = (x, y, texto, tam, extra = {}) => ({ id: nuevoId(), tipo: "texto", x, y, rot: 0, texto, tam, fuente: "fraunces", color: "#2a1d14", negrita: true, ...extra });
const FIG = (x, y, forma, w, h, color, extra = {}) => ({ id: nuevoId(), tipo: "forma", x, y, rot: 0, forma, w, h, color, ...extra });
const LIN = (x, y, w, estilo, color, grosor = 0.08, extra = {}) => ({ id: nuevoId(), tipo: "linea", x, y, rot: 0, w, estilo, color, grosor, ...extra });
const FOTO = (x, y, w, h, borde = "polaroid", extra = {}) => ({ id: nuevoId(), tipo: "imagen", x, y, rot: 0, w, h, img: null, borde, ...extra });
export const ZONA = (x, y, w, h, zona, extra = {}) => ({ id: nuevoId(), tipo: "zona", x, y, rot: 0, w, h, zona, texto: ZONAS[zona], tam: Math.max(0.28, Math.min(0.5, Math.min(w, h) / 6)), color: "#5a4636", ...extra });

/** Fondo y adornos con los que arranca cada modelo (el docente los cambia). */
export function adornosIniciales(modeloId, medidas) {
  const geo = construir(modeloId, medidas);
  const cara = (id) => geo.caras.find(c => c.id === id) || { w: 6, h: 6 };
  const caras = {};
  const pon = (id, items, fondo) => { caras[id] = { ...(fondo ? { propio: true, ...fondo } : {}), items }; };
  let fondo = { ...FONDO_BASE };
  const min = (id) => Math.min(cara(id).w, cara(id).h);
  switch (modeloId) {
    case "cofre":
      fondo = { color: "#b07a4a", color2: "#7c5230", patron: "madera" };
      pon("frente", [FIG(0.5, 0.32, "candado", min("frente") * 0.3, min("frente") * 0.4, "#e0b84a")]);
      pon("tapa", [T(0.5, 0.5, "Mis recuerdos", Math.min(1, cara("tapa").w / 8), { color: "#fff3dc" })]);
      break;
    case "baul": {
      fondo = { color: "#8a5530", color2: "#5a341c", patron: "madera" };
      const banda = (id) => [FIG(0.16, 0.5, "rect", 0.6, cara(id).h + 1, "#3b302b"), FIG(0.84, 0.5, "rect", 0.6, cara(id).h + 1, "#3b302b")];
      pon("frente", [...banda("frente"), T(0.5, 0.6, "Tesoro", Math.min(1.1, cara("frente").w / 7), { color: "#f3d27a" })]);
      pon("atras", banda("atras"));
      pon("tapa", banda("tapa"));
      pon("broche", [FIG(0.5, 0.55, "candado", min("broche") * 0.6, min("broche") * 0.8, "#e0b84a")], { color: "#3b302b", color2: "#3b302b", patron: "liso" });
      break;
    }
    case "cajon":
      fondo = { color: "#efe1c8", color2: "#cfa983", patron: "puntos" };
      pon("c_frente", [FIG(0.5, 0.5, "etiqueta", Math.min(3.4, cara("c_frente").w * 0.6), Math.min(1.3, cara("c_frente").h * 0.5), "#fffaf0", { borde: "#8a6a4a" }),
        T(0.53, 0.5, "Cartas", Math.min(0.6, cara("c_frente").h * 0.25), { fuente: "mano" })], { color: "#7c4dbd", color2: "#5b3592", patron: "liso" });
      pon("f_tapa", [T(0.5, 0.5, "Guardado con cariño", Math.min(0.75, cara("f_tapa").w / 12), { fuente: "mano", negrita: false })]);
      break;
    case "regalo":
      fondo = { color: "#c8414b", color2: "#a0303a", patron: "liso" };
      pon("tapa", [FIG(0.5, 0.5, "rect", 1.1, cara("tapa").h + 1, "#f3d27a"), FIG(0.5, 0.5, "rect", cara("tapa").w + 1, 1.1, "#f3d27a"), FIG(0.5, 0.5, "sello", 2.2, 2.2, "#e8b84a")]);
      for (const id of ["t_frente", "t_atras", "t_lado1", "t_lado2", "frente", "atras", "izquierda", "derecha"]) pon(id, [FIG(0.5, 0.5, "rect", 1.1, 20, "#f3d27a")]);
      break;
    case "bandeja":
      fondo = { color: "#8fb996", color2: "#ffffff", patron: "cuadros" };
      break;
    case "explosiva":
      fondo = { color: "#2f6f8f", color2: "#f7d774", patron: "estrellas" };
      ["pared1", "pared2", "pared3", "pared4"].forEach((id, i) => pon(id, [
        FOTO(0.5, 0.45, cara(id).w * 0.62, cara(id).h * 0.62, "polaroid", { rot: i % 2 ? 4 : -4 }),
        T(0.5, 0.88, ["Te quiero", "Gracias", "Recuerda", "Sonríe"][i], Math.min(0.7, cara(id).w / 9), { fuente: "mano", color: "#7a2e3a" })
      ], { color: "#fff6e8", color2: "#f2c6cf", patron: "corazones" }));
      pon("piso", [T(0.5, 0.5, "¡Sorpresa!", Math.min(0.9, cara("piso").w / 7), { color: "#c2621f" })], { color: "#fff6e8", color2: "#f2c6cf", patron: "liso" });
      pon("tapa", [T(0.5, 0.5, "Ábreme", Math.min(1, cara("tapa").w / 5.5), { color: "#fff3dc" })]);
      break;
    case "hexagonal":
      fondo = { color: "#6c4f9e", color2: "#f3d27a", patron: "estrellas" };
      pon("tapa", [FIG(0.5, 0.5, "estrella", min("tapa") * 0.5, min("tapa") * 0.5, "#f3d27a")]);
      break;
    case "octagonal":
      fondo = { color: "#2f7d6b", color2: "#d6efe5", patron: "puntos" };
      pon("tapa", [FIG(0.5, 0.5, "corazon", min("tapa") * 0.45, min("tapa") * 0.4, "#f28fad")]);
      break;
    case "redonda":
      fondo = { color: "#e07a3f", color2: "#f6c28b", patron: "rayas" };
      pon("contorno", [LIN(0.5, 0.12, cara("contorno").w + 1, "zigzag", "#fff3dc", 0.1), LIN(0.5, 0.88, cara("contorno").w + 1, "zigzag", "#fff3dc", 0.1)]);
      pon("tapa", [T(0.5, 0.5, "Botones", Math.min(0.8, min("tapa") / 5), { color: "#fff3dc", fuente: "mano" })], { color: "#b8552a", color2: "#f6c28b", patron: "liso" });
      break;
    case "triangular":
      fondo = { color: "#5b3a29", color2: "#7a5240", patron: "liso" };
      pon("cara1", [T(0.5, 0.5, "Recuerdos", Math.min(1, cara("cara1").w / 8), { color: "#f3d27a" })]);
      pon("cara2", [LIN(0.5, 0.3, cara("cara2").w * 0.8, "costura", "#f3d27a", 0.06), LIN(0.5, 0.7, cara("cara2").w * 0.8, "costura", "#f3d27a", 0.06)]);
      break;
    case "piramide":
      fondo = { color: "#e3c06f", color2: "#c99a3c", patron: "ladrillos" };
      pon("frente", [FIG(0.5, 0.82, "redondo", 0.5, 0.5, "#7a4a2a")]);
      break;
    case "casita": {
      fondo = { color: "#f2e3c9", color2: "#d9b98c", patron: "ladrillos" };
      const fr = cara("frente");
      pon("frente", [FIG(0.5, 1 - (fr.h * 0.3) / fr.h, "rect", Math.min(1.8, fr.w * 0.28), fr.h * 0.6, "#7a4a2a"), FIG(0.5 + 0.06, 0.72, "redondo", 0.2, 0.2, "#e0b84a"),
        FIG(0.17, 0.42, "rect", Math.min(1.3, fr.w * 0.18), Math.min(1.3, fr.h * 0.28), "#9fd0e8", { borde: "#ffffff" }), FIG(0.83, 0.42, "rect", Math.min(1.3, fr.w * 0.18), Math.min(1.3, fr.h * 0.28), "#9fd0e8", { borde: "#ffffff" })]);
      const ventanita = (id) => [FIG(0.5, 0.55, "rect", Math.min(1.5, cara(id).w * 0.3), Math.min(1.3, cara(id).h * 0.25), "#9fd0e8", { borde: "#ffffff" })];
      pon("izquierda", ventanita("izquierda")); pon("derecha", ventanita("derecha"));
      pon("techo1", [], { color: "#b5523b", color2: "#7e3424", patron: "tejas" });
      pon("techo2", [], { color: "#b5523b", color2: "#7e3424", patron: "tejas" });
      break;
    }
    case "ventana":
      fondo = { color: "#f0b6c0", color2: "#ffffff", patron: "corazones" };
      pon("tapa", [T(0.5, 0.5, "Para ti", Math.min(0.8, cara("tapa").w / 4.5), { fuente: "mano", color: "#7a2e3a" })]);
      break;
    case "exhibidor":
      fondo = { color: "#d9a066", color2: "#b07a45", patron: "kraft" };
      pon("frente", [T(0.5, 0.5, "Mi colección", Math.min(0.6, cara("frente").h * 0.3), { color: "#5a341c", fuente: "mano" })]);
      pon("techo", [], { color: "#c98d52", color2: "#a06a38", patron: "kraft" });
      pon("vitrina", [], { color: "#c98d52", color2: "#a06a38", patron: "kraft" });
      break;
    case "vitrina":
      fondo = { color: "#264653", color2: "#2a9d8f", patron: "liso" };
      pon("frente", [T(0.5, 0.5, "Mi colección", Math.min(0.8, cara("frente").w / 8), { color: "#e9c46a" })]);
      break;
    case "maletin": {
      fondo = { color: "#9c5b34", color2: "#7a4423", patron: "liso" };
      const fr = cara("frente");
      pon("frente", [FIG(0.25, 0.5, "rect", 0.6, fr.h + 1, "#5a341c"), FIG(0.75, 0.5, "rect", 0.6, fr.h + 1, "#5a341c"),
        FIG(0.25, 0.45, "rect", 0.9, 0.7, "#e0b84a"), FIG(0.75, 0.45, "rect", 0.9, 0.7, "#e0b84a"), LIN(0.5, 0.08, fr.w + 1, "costura", "#f3d9b8", 0.05), LIN(0.5, 0.92, fr.w + 1, "costura", "#f3d9b8", 0.05)]);
      pon("atras", [FIG(0.25, 0.5, "rect", 0.6, fr.h + 1, "#5a341c"), FIG(0.75, 0.5, "rect", 0.6, fr.h + 1, "#5a341c")]);
      break;
    }
    case "libro": {
      fondo = { color: "#7b2d3b", color2: "#5a1f2b", patron: "liso" };
      const pag = { color: "#f6efdf", color2: "#cdbb9c", patron: "paginas" };
      pon("paginas", [], pag); pon("frente", [], pag); pon("atras", [], pag);
      const tp = cara("tapa");
      pon("tapa", [FIG(0.5, 0.5, "rect", tp.w - 1, tp.h - 1, "#e0b84a", { borde: "#e0b84a", sinRelleno: true }), T(0.5, 0.42, "Mi libro\nde recuerdos", Math.min(0.85, tp.w / 9), { color: "#f3d27a" }), FIG(0.5, 0.72, "estrella", 0.7, 0.7, "#e0b84a")]);
      pon("lomo", [LIN(0.5, 0.2, cara("lomo").w + 1, "doble", "#e0b84a", 0.05), LIN(0.5, 0.8, cara("lomo").w + 1, "doble", "#e0b84a", 0.05)]);
      break;
    }
    case "flor":
      fondo = { color: "#fff4e0", color2: "#f2b8c6", patron: "puntos" };
      ["#f28fad", "#f7b267", "#9bc995", "#8fb8e8"].forEach((c, i) => pon("petalo" + (i + 1), [FIG(0.5, 0.6, "corazon", 0.9, 0.8, "#ffffff", { opacidad: 0.8 })], { color: c, color2: c, patron: "liso" }));
      break;
    case "sobre":
      fondo = { color: "#d8c3a5", color2: "#a88a64", patron: "kraft" };
      pon("sol_arriba", [FIG(0.5, 0.72, "sello", 1.8, 1.8, "#b5323b"), FIG(0.5, 0.72, "corazon", 0.8, 0.7, "#f6d3d7")]);
      pon("reverso", [T(0.5, 0.42, "Para:", Math.min(0.7, cara("reverso").w / 12), { fuente: "mano", negrita: false }), LIN(0.6, 0.5, cara("reverso").w * 0.5, "continua", "#6b5a4c", 0.03)]);
      break;
    case "corazon":
      fondo = { color: "#e2546f", color2: "#f7b8c4", patron: "corazones" };
      pon("tapa", [T(0.5, 0.42, "Te quiero", Math.min(0.75, cara("tapa").w / 7), { fuente: "mano", color: "#fff3f5" })], { color: "#c93a57", color2: "#f7b8c4", patron: "liso" });
      break;
    case "estrella":
      fondo = { color: "#28407a", color2: "#f3d27a", patron: "estrellas" };
      pon("tapa", [FIG(0.5, 0.52, "estrella", min("tapa") * 0.42, min("tapa") * 0.42, "#f3d27a")], { color: "#f0c84a", color2: "#28407a", patron: "liso" });
      pon("contorno", [T(0.5, 0.5, "Eres una estrella", Math.min(0.6, cara("contorno").h / 4), { color: "#fff3dc", espaciado: 0.08 })]);
      break;
    case "pastel":
      fondo = { color: "#f7e1c7", color2: "#f2b8c6", patron: "liso" };
      for (const id of ["lado1", "lado2"]) {
        const c = cara(id);
        pon(id, [FIG(0.5, 0.36, "rect", c.w + 1, c.h * 0.14, "#f2b8c6"), FIG(0.5, 0.68, "rect", c.w + 1, c.h * 0.14, "#f2b8c6")]);
      }
      pon("tapa", [FIG(0.25, 0.5, "corazon", 0.9, 0.8, "#d64561")], { color: "#fff5f7", color2: "#f2b8c6", patron: "puntos" });
      pon("corteza", [LIN(0.5, 0.15, cara("corteza").w + 1, "ondulada", "#ffffff", 0.12)], { color: "#d99a5b", color2: "#b8743a", patron: "liso" });
      break;
    case "pentagonal":
      fondo = { color: "#8fb8e8", color2: "#ffffff", patron: "puntos" };
      ["lado1", "lado2", "lado3", "lado4", "lado5"].forEach((id, i) => pon(id, [T(0.5, 0.5, String(i + 1), Math.min(1.4, cara(id).w * 0.35), { color: "#ffffff", contorno: "#28407a" })]));
      break;
    case "gema":
      fondo = { color: "#3aa39a", color2: "#bdf0ea", patron: "diagonal" };
      pon("punta1", [FIG(0.5, 0.62, "corazon", 0.8, 0.7, "#ffffff")]);
      break;
    case "canasta":
      fondo = { color: "#c99a5b", color2: "#9c6f38", patron: "cuadros" };
      pon("frente", [FIG(0.5, 0.5, "etiqueta", Math.min(4, cara("frente").w * 0.5), Math.min(1.4, cara("frente").h * 0.4), "#fffaf0", { borde: "#8a6a4a" }), T(0.53, 0.5, "Para ti", Math.min(0.6, cara("frente").h * 0.2), { fuente: "mano" })]);
      pon("asa", [], { color: "#9c6f38", color2: "#7a5228", patron: "liso" });
      break;
    case "palomitas":
      fondo = { color: "#d7263d", color2: "#ffffff", patron: "rayas" };
      pon("frente", [FIG(0.5, 0.55, "etiqueta", cara("frente").w * 0.62, Math.min(1.8, cara("frente").h * 0.22), "#fff3dc", { borde: "#d7263d" }), T(0.53, 0.55, "Sorpresas", Math.min(0.6, cara("frente").w / 10), { color: "#d7263d" })]);
      break;
    case "bolsa":
      fondo = { color: "#e9b44c", color2: "#f6dca0", patron: "puntos" };
      pon("frente", [FIG(0.5, 0.55, "sello", min("frente") * 0.55, min("frente") * 0.55, "#ffffff", { opacidad: 0.9 }), T(0.5, 0.55, "Para ti", Math.min(0.75, cara("frente").w / 8), { fuente: "mano", color: "#b0452f" })]);
      break;
    case "dado": {
      fondo = { color: "#ffffff", color2: "#f3d27a", patron: "liso" };
      const colores = ["#f28fad", "#8fb8e8", "#9bc995", "#f7b267", "#c3a6e8", "#f3d27a"];
      ["tapa", "frente", "izquierda", "atras", "derecha", "fondo"].forEach((id, i) => {
        const c = cara(id);
        pon(id, [FIG(0.13, 0.11, "redondo", c.w * 0.14, c.w * 0.14, colores[i]), T(0.13, 0.11, String(i + 1), c.w * 0.08, { fuente: "manrope", color: "#ffffff" }),
          ZONA(0.5, 0.58, c.w * 0.84, c.h * 0.7, "responder", { texto: "Escribe aquí una pregunta" })], { color: "#ffffff", color2: colores[i], patron: "liso" });
      });
      break;
    }
    case "buzon":
      fondo = { color: "#2f6f8f", color2: "#24576f", patron: "liso" };
      pon("frente", [T(0.5, 0.3, "Buzón de\nmensajes", Math.min(0.8, cara("frente").w / 9), { color: "#fff3dc", interlineado: 1.1 }), FIG(0.5, 0.68, "sello", min("frente") * 0.3, min("frente") * 0.3, "#f3d27a"), FIG(0.5, 0.68, "corazon", min("frente") * 0.14, min("frente") * 0.12, "#d64561")]);
      break;
    default: break;
  }
  return { fondo, caras };
}
