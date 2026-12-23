// formas.js — siluetas de las piezas recortables de la Mesa de impresos creativos.
//
// Una pieza es { forma, w, h, … } en mm, con el origen en su centro.
//   trazo(ctx, p)  traza el contorno (sin pintarlo)
//   zona(p)        rectángulo donde se escribe { x, y, w, h }
//   borde(p, a)    distancia del centro al borde en la dirección a (para las flechas)

import { rectRedondo } from "../hojas3d/lineas/comun/papel.js?v=20261218";

const TAU = Math.PI * 2;
/** Azar repetible: la misma pieza siempre sale igual. */
const azar = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Formas para escribir (las que se ofrecen al editar una pieza de un diagrama). */
export const FORMAS = {
  redondo: "Tarjeta", rect: "Recuadro", elipse: "Óvalo", nube: "Nube", hexagono: "Hexágono", rombo: "Rombo",
  nota: "Nota", etiqueta: "Etiqueta", flecha: "Flecha", hoja: "Hoja", rayo: "Rayo de sol", solcara: "Sol con cara", estrella: "Estrella"
};
export const GLOBOS = { globo: "Diálogo", globoRecto: "Diálogo recto", pensamiento: "Pensamiento", grito: "Grito", susurro: "Susurro", radio: "Radio o teléfono", caja: "Narración" };
export const EXPLOSIONES = { estallido: "Estallido", nubeGolpe: "Nube de golpe", tira: "Cinta", suelta: "Solo letras" };
export const SIMBOLOS = { estrella5: "Estrella", relampago: "Relámpago", corazon: "Corazón", gota: "Gota", bombilla: "Idea", flecha: "Flecha" };
/** Las que cambian de lado (cola del globo, punta del rayo…). */
export const CON_LADO = new Set(["globo", "globoRecto", "pensamiento", "grito", "susurro", "radio", "flecha", "etiqueta", "rayo"]);
const CON_COLA = new Set(["globo", "globoRecto", "pensamiento", "grito", "susurro", "radio"]);
const CUERPO = 0.78;   // parte del alto que ocupa el cuerpo del globo (lo demás es la cola)

export const TODAS = new Set([...Object.keys(FORMAS), ...Object.keys(GLOBOS), ...Object.keys(EXPLOSIONES), ...Object.keys(SIMBOLOS), "circulo", "piramide", "cabeza"]);

function poligono(ctx, pts) { pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }

function nube(ctx, cx, cy, rx, ry) {
  // Bultos del mismo tamaño: se reparten por el largo del contorno, no por el ángulo.
  const n = Math.max(8, Math.min(18, Math.round((rx + ry) / 7))), m = Math.min(rx, ry) * 0.13, a = rx - m, b = ry - m, L = [0], N = 360;
  const E = (t) => [Math.cos(t - 0.3) * a, Math.sin(t - 0.3) * b];
  for (let i = 1; i <= N; i++) { const p = E((i - 1) * TAU / N), q = E(i * TAU / N); L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const en = (f) => { let i = 0; while (i < N && L[i] < f * L[N]) i++; return i * TAU / N; };
  const ini = E(0); ctx.moveTo(cx + ini[0], cy + ini[1]);
  for (let i = 0; i < n; i++) {
    const t = en((i + 0.5) / n), p = E(t), q = E(en((i + 1) / n)), nx = Math.cos(t - 0.3) * b, ny = Math.sin(t - 0.3) * a, l = Math.hypot(nx, ny) || 1;
    ctx.quadraticCurveTo(cx + p[0] + nx / l * m * 2, cy + p[1] + ny / l * m * 2, cx + q[0], cy + q[1]);
  }
  ctx.closePath();
}

function puas(rx, ry, n, dentro, semilla = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? dentro + (azar(i + semilla) - 0.5) * 0.07 : 1 - azar(i + semilla) * 0.15;
    pts.push([Math.cos(a) * rx * r, Math.sin(a) * ry * r]);
  }
  return pts;
}

/** Cuerpo ovalado (o recto) con la cola en un solo contorno. */
function conCola(ctx, p, recto) {
  const { w, h } = p, l = p.lado || 1, ch = h * CUERPO, cy = -h / 2 + ch / 2, rx = w / 2, ry = ch / 2;
  const punta = [l * w * 0.3, h / 2];
  if (recto) {
    const r = Math.min(5, ry * 0.5), y1 = cy + ry, a = l * w * 0.04, b = l * w * 0.22;
    const [p1, p2] = a > b ? [a, b] : [b, a];
    ctx.moveTo(-rx + r, cy - ry); ctx.lineTo(rx - r, cy - ry); ctx.arcTo(rx, cy - ry, rx, cy - ry + r, r);
    ctx.lineTo(rx, y1 - r); ctx.arcTo(rx, y1, rx - r, y1, r);
    ctx.lineTo(p1, y1); ctx.lineTo(punta[0], punta[1]); ctx.lineTo(p2, y1);
    ctx.lineTo(-rx + r, y1); ctx.arcTo(-rx, y1, -rx, y1 - r, r);
    ctx.lineTo(-rx, cy - ry + r); ctx.arcTo(-rx, cy - ry, -rx + r, cy - ry, r); ctx.closePath();
    return;
  }
  const a1 = Math.PI / 2 - l * 0.12, a2 = Math.PI / 2 - l * 0.5, ini = Math.max(a1, a2), fin = Math.min(a1, a2);
  ctx.ellipse(0, cy, rx, ry, 0, ini, fin + TAU);
  ctx.lineTo(punta[0], punta[1]); ctx.closePath();
}

export function trazo(ctx, p) {
  const { w, h } = p, a = w / 2, b = h / 2, l = p.lado || 1;
  ctx.beginPath();
  switch (p.forma) {
    case "poly": poligono(ctx, p.pts); break;
    case "rect": case "caja": ctx.rect(-a, -b, w, h); break;
    case "elipse": case "circulo": case "solcara": ctx.ellipse(0, 0, a, b, 0, 0, TAU); break;
    case "nube": case "nubeGolpe": nube(ctx, 0, 0, a, b); break;
    case "hexagono": { const c = Math.min(h * 0.32, w * 0.2); poligono(ctx, [[-a + c, -b], [a - c, -b], [a, 0], [a - c, b], [-a + c, b], [-a, 0]]); break; }
    case "rombo": poligono(ctx, [[0, -b], [a, 0], [0, b], [-a, 0]]); break;
    case "nota": { const c = Math.min(8, w * 0.2, h * 0.3); poligono(ctx, [[-a, -b], [a, -b], [a, b - c], [a - c, b], [-a, b]]); break; }
    case "etiqueta": { const c = Math.min(h * 0.5, w * 0.2); poligono(ctx, [[-a, -b], [a - c, -b], [a, 0], [a - c, b], [-a, b]].map(([x, y]) => [x * l, y])); break; }
    case "flecha": { const c = Math.min(h * 0.7, w * 0.35); poligono(ctx, [[-a, -b * 0.62], [a - c, -b * 0.62], [a - c, -b], [a, 0], [a - c, b], [a - c, b * 0.62], [-a, b * 0.62]].map(([x, y]) => [x * l, y])); break; }
    case "rayo": {
      const c = Math.min(w * 0.3, h * 0.95);
      ctx.moveTo(-a * l, -b); ctx.lineTo((a - c) * l, -b * 0.92); ctx.quadraticCurveTo((a - c * 0.45) * l, -b * 0.62, a * l, 0);
      ctx.quadraticCurveTo((a - c * 0.45) * l, b * 0.62, (a - c) * l, b * 0.92); ctx.lineTo(-a * l, b); ctx.quadraticCurveTo((-a + Math.min(3, w * 0.05)) * l, 0, -a * l, -b); ctx.closePath(); break;
    }
    case "hoja": ctx.moveTo(-a, 0); ctx.bezierCurveTo(-a * 0.62, -b * 1.32, a * 0.55, -b * 1.32, a, 0); ctx.bezierCurveTo(a * 0.55, b * 1.32, -a * 0.62, b * 1.32, -a, 0); ctx.closePath(); break;
    case "piramide": poligono(ctx, p.tr > 0.01 ? [[-a * p.tr, -b], [a * p.tr, -b], [a, b], [-a, b]] : [[0, -b], [a, b], [-a, b]]); break;
    case "cabeza": ctx.moveTo(-a, -b); ctx.quadraticCurveTo(a * 0.45, -b * 0.95, a, 0); ctx.quadraticCurveTo(a * 0.45, b * 0.95, -a, b); ctx.quadraticCurveTo(-a * 0.72, 0, -a, -b); ctx.closePath(); break;
    case "estrella": case "estallido": poligono(ctx, puas(a, b, Math.max(10, Math.min(18, Math.round((w + h) / 9))), 0.75, w | 0)); break;
    case "tira": poligono(ctx, [[-a, -b * 0.7], [-a * 0.2, -b], [a, -b * 0.8], [a * 0.9, 0], [a, b * 0.75], [a * 0.1, b], [-a, b * 0.85], [-a * 0.9, 0]]); break;
    case "globo": case "susurro": conCola(ctx, p, false); break;
    case "globoRecto": conCola(ctx, p, true); break;
    case "pensamiento": {
      const ch = h * CUERPO, r1 = Math.min(3.4, h * 0.07), r2 = r1 * 0.6;
      nube(ctx, 0, -b + ch / 2, a, ch / 2);
      const x1 = l * w * 0.2, y1 = -b + ch + r1 * 0.5, x2 = l * w * 0.29, y2 = b - r2;
      ctx.moveTo(x1 + r1, y1); ctx.arc(x1, y1, r1, 0, TAU); ctx.moveTo(x2 + r2, y2); ctx.arc(x2, y2, r2, 0, TAU); break;
    }
    case "grito": case "radio": {
      const ch = h * CUERPO, cy = -b + ch / 2, g = p.forma === "grito";
      const n = g ? 14 : Math.max(18, Math.round((w + h) / 4)), pts = g ? puas(a, ch / 2, n, 0.78, 5) : Array.from({ length: n * 2 }, (_, i) => { const t = i * Math.PI / n - Math.PI / 2, r = i % 2 ? 0.91 : 1; return [Math.cos(t) * a * r, Math.sin(t) * ch / 2 * r]; });
      // La púa más cercana a la cola se alarga hasta la punta.
      let k = 0, mejor = Infinity;
      pts.forEach(([x, y], i) => { if (i % 2) return; const d = Math.hypot(x - l * w * 0.2, y - ch / 2); if (d < mejor) { mejor = d; k = i; } });
      const q = pts.map(([x, y]) => [x, y + cy]); q[k] = [l * w * 0.3, b];
      if (!g) q.splice(k + 1, 0);
      poligono(ctx, q); break;
    }
    case "suelta": rectRedondo(ctx, -a, -b, w, h, Math.min(6, b)); break;
    case "estrella5": poligono(ctx, Array.from({ length: 10 }, (_, i) => { const t = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 0.45 : 1; return [Math.cos(t) * a * r, Math.sin(t) * b * r]; })); break;
    case "relampago": poligono(ctx, [[0.15, -1], [-0.75, 0.15], [-0.1, 0.12], [-0.35, 1], [0.75, -0.3], [0.08, -0.22], [0.6, -1]].map(([x, y]) => [x * a, y * b])); break;
    case "corazon": ctx.moveTo(0, b); ctx.bezierCurveTo(-a * 1.35, b * 0.05, -a * 0.95, -b * 1.25, 0, -b * 0.42); ctx.bezierCurveTo(a * 0.95, -b * 1.25, a * 1.35, b * 0.05, 0, b); ctx.closePath(); break;
    case "gota": ctx.moveTo(0, -b); ctx.bezierCurveTo(a * 0.4, -b * 0.3, a, b * 0.05, a, b * 0.4); ctx.bezierCurveTo(a, b * 1.2, -a, b * 1.2, -a, b * 0.4); ctx.bezierCurveTo(-a, b * 0.05, -a * 0.4, -b * 0.3, 0, -b); ctx.closePath(); break;
    case "bombilla": ctx.moveTo(-a * 0.42, b * 0.42); ctx.bezierCurveTo(-a * 0.5, b * 0.1, -a, -b * 0.02, -a, -b * 0.4); ctx.bezierCurveTo(-a, -b * 1.2, a, -b * 1.2, a, -b * 0.4); ctx.bezierCurveTo(a, -b * 0.02, a * 0.5, b * 0.1, a * 0.42, b * 0.42); ctx.lineTo(a * 0.42, b * 0.85); ctx.quadraticCurveTo(0, b * 1.12, -a * 0.42, b * 0.85); ctx.closePath(); break;
    default: rectRedondo(ctx, -a, -b, w, h, Math.min(4, a, b));
  }
}

/** Detalles por encima del relleno (cara del sol, ojo del pez, dobleces…). */
export function detalles(ctx, p, tinta) {
  const { w, h } = p, a = w / 2, b = h / 2;
  ctx.save(); ctx.strokeStyle = tinta; ctx.fillStyle = tinta; ctx.lineWidth = 0.55; ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (p.forma === "solcara") {
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * a * 0.3, -b * 0.62, a * 0.055, b * 0.09, 0, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, b * 0.52, a * 0.36, b * 0.26, 0, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.globalAlpha = 0.28; ctx.fillStyle = "#e8572a";
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * a * 0.6, b * 0.56, a * 0.1, b * 0.075, 0, 0, TAU); ctx.fill(); }
  } else if (p.forma === "nota") {
    const c = Math.min(8, w * 0.2, h * 0.3);
    ctx.beginPath(); ctx.moveTo(a - c, b); ctx.lineTo(a - c, b - c); ctx.lineTo(a, b - c); ctx.stroke();
  } else if (p.forma === "cabeza") {
    ctx.beginPath(); ctx.arc(a * 0.42, -b * 0.3, Math.min(2.2, b * 0.09), 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(a * 0.9, b * 0.08); ctx.quadraticCurveTo(a * 0.72, b * 0.14, a * 0.6, b * 0.3); ctx.stroke();
  } else if (p.forma === "bombilla") {
    ctx.beginPath(); ctx.moveTo(-a * 0.42, b * 0.44); ctx.lineTo(a * 0.42, b * 0.44); ctx.moveTo(-a * 0.42, b * 0.66); ctx.lineTo(a * 0.42, b * 0.66);
    ctx.moveTo(-a * 0.2, b * 0.4); ctx.lineTo(-a * 0.3, -b * 0.25); ctx.lineTo(0, -b * 0.05); ctx.lineTo(a * 0.3, -b * 0.25); ctx.lineTo(a * 0.2, b * 0.4); ctx.stroke();
  }
  ctx.restore();
}

/** Rectángulo donde se escribe. */
export function zona(p) {
  const { w, h } = p, l = p.lado || 1, m = Math.min(3, w * 0.07, h * 0.12);
  const centro = (fx, fy, dy = 0) => ({ x: -w * fx / 2, y: -h * fy / 2 + dy, w: w * fx, h: h * fy });
  if (CON_COLA.has(p.forma)) {
    const f = { globo: [0.72, 0.68], susurro: [0.72, 0.68], globoRecto: [0.88, 0.8], pensamiento: [0.68, 0.62], grito: [0.62, 0.58], radio: [0.7, 0.66] }[p.forma], ch = h * CUERPO;
    return { x: -w * f[0] / 2, y: -h / 2 + ch * (1 - f[1]) / 2, w: w * f[0], h: ch * f[1] };
  }
  switch (p.forma) {
    case "elipse": case "circulo": return centro(0.74, 0.66);
    case "solcara": return centro(0.76, 0.4, -h * 0.02);
    case "nube": case "nubeGolpe": return centro(0.7, 0.64);
    case "hexagono": return centro(0.76, 0.84);
    case "rombo": return centro(0.54, 0.5);
    case "hoja": return centro(0.68, 0.62);
    case "estrella": case "estallido": return centro(0.62, 0.58);
    case "tira": return centro(0.84, 0.72);
    case "suelta": return centro(0.94, 0.9);
    case "corazon": return centro(0.6, 0.4, -h * 0.05);
    case "estrella5": case "relampago": case "gota": case "bombilla": return centro(0.4, 0.3);
    case "etiqueta": { const c = Math.min(h * 0.5, w * 0.2), ww = w - c - m * 1.6; return { x: l > 0 ? -w / 2 + m : w / 2 - m - ww, y: -h / 2 + m, w: ww, h: h - 2 * m }; }
    case "flecha": { const c = Math.min(h * 0.7, w * 0.35), ww = w - c * 0.6 - m * 1.5; return { x: l > 0 ? -w / 2 + m : w / 2 - m - ww, y: -h * 0.27, w: ww, h: h * 0.54 }; }
    case "rayo": { const c = Math.min(w * 0.3, h * 0.95), ww = w - c * 0.72 - 5, mm = Math.min(2, h * 0.09); return { x: l > 0 ? -w / 2 + 4 : w / 2 - 4 - ww, y: -h / 2 + mm, w: ww, h: h - 2 * mm }; }
    case "piramide": { const t = p.tr || 0, y0 = t < 0.01 ? -h * 0.02 : -h / 2 + m, ww = w * (t + (1 - t) * (t < 0.01 ? 0.46 : 0.1)) * 0.94; return { x: -ww / 2, y: y0, w: ww, h: h / 2 - m - y0 }; }
    case "cabeza": return { x: -w * 0.4, y: -h * 0.3, w: w * 0.62, h: h * 0.62 };
    case "poly": return { x: p.caja.x + 3, y: p.caja.y + 3, w: p.caja.w - 6, h: p.caja.h - 6 };
    default: return { x: -w / 2 + m, y: -h / 2 + m, w: w - 2 * m, h: h - 2 * m };
  }
}

const OVALADAS = new Set(["elipse", "circulo", "solcara", "nube", "estrella", "hoja", "rombo"]);
export function borde(p, ang) {
  const t = ang - (p.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), a = p.w / 2, b = p.h / 2;
  if (OVALADAS.has(p.forma)) return 1 / Math.sqrt((c / a) ** 2 + (s / b) ** 2);
  return Math.min(c > 1e-6 ? a / c : Infinity, s > 1e-6 ? b / s : Infinity);
}
