// encaje.js — formas libres dentro de una zona rectangular (Libro meandro y
// Estantería): se escala la forma a la caja de la zona, se centra y así siempre
// queda contenida (regla «Formas libres» de sus especificaciones). También el
// encabezado de una línea para las piezas que casi llenan la hoja carta.

import { pares, cajaDe, normalizar } from "./formas.js?v=20261218";
import * as P from "./papel.js?v=20261218";

const escalaDe = (f) => (f && Number.isFinite(f.escala) ? Math.max(0.3, Math.min(1, f.escala)) : 1);
export const rectPts = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];

/** Polígono de `forma` dentro del rectángulo r. ejemplos: { id: pts }; un id desconocido usa toda la zona. */
export function formaEnRect(forma, ejemplos, r) {
  const f = forma || {}, s = escalaDe(f), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const pts = f.tipo === "propia" && Array.isArray(f.pts) && f.pts.length >= 6 ? normalizar(pares(f.pts)) : ejemplos[f.tipo];
  if (!pts) return rectPts({ x: cx - r.w * s / 2, y: cy - r.h * s / 2, w: r.w * s, h: r.h * s });
  const c = cajaDe(pts), m = Math.min(r.w / (c.w || 1), r.h / (c.h || 1)) * s, x0 = (c.x0 + c.x1) / 2, y0 = (c.y0 + c.y1) / 2;
  return pts.map(([x, y]) => [cx + (x - x0) * m, cy + (y - y0) * m]);
}

/** Encabezado de una sola línea (4 mm de alto, línea base en y): título, regla de 50 mm y número de hoja. */
export function encabezadoFino(ctx, titulo, n, total, y = 8.6) {
  const x0 = 10.5, x1 = P.CARTA.w - 10.5;
  ctx.save();
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = P.OSCURA; ctx.textAlign = "left";
  ctx.font = "800 3px " + P.F_TEXTO;
  ctx.fillText(P.recortar(ctx, "Crea+ · " + titulo, 78), x0, y);
  ctx.font = "700 2.4px " + P.F_TEXTO; ctx.fillStyle = "#7a6656"; ctx.textAlign = "right";
  ctx.fillText("Hoja " + n + " de " + total, x1, y);
  const rx = x1 - 24 - 50;
  ctx.fillText("Debe medir 5 cm", rx - 1.5, y);
  ctx.strokeStyle = P.OSCURA; ctx.lineWidth = 0.25; ctx.beginPath();
  ctx.moveTo(rx, y); ctx.lineTo(rx + 50, y);
  for (let i = 0; i <= 50; i += 5) { ctx.moveTo(rx + i, y); ctx.lineTo(rx + i, y - (i % 10 ? 1 : 1.8)); }
  ctx.stroke();
  ctx.restore();
}
/** Convenciones escritas en vertical, en el margen izquierdo. */
export function convencionesAlMargen(ctx, s, y, x = 7.6) { P.texto(ctx, s, x, y, 2.3, { peso: 700, color: "#7a6656", giro: -Math.PI / 2 }); }
