// arte.js — dibujo (en mm) de la hoja base, las piezas y las hojas para imprimir.

import { pieMarca } from "../hojas3d/marca.js?v=20261218";
import { textoEnCaja, texto, parrafo, recortar, rectRedondo, mezclar, luz, F_TITULO, F_TEXTO, OSCURA, ROJO } from "../hojas3d/lineas/comun/papel.js?v=20261218";
import { trazo, detalles, zona, borde } from "./formas.js?v=20261223b";
import { geometria } from "./comic.js?v=20261223b";
import { tipoPorId } from "./catalogo.js?v=20261223b";
import { medidas, area, colorPieza, esComic, conCabecera } from "./estado.js?v=20261223b";

const TAU = Math.PI * 2, GRIS = "#8d8178", NEGRO = "#1d1511";
export const F_COMIC = "Bangers, Impact, 'Arial Black', sans-serif", F_GLOBO = "'Comic Neue', 'Comic Sans MS', Manrope, sans-serif";

/** Letras de cómic (Google Fonts). Se cumple al cargar o a los 4 s: sin internet usa las del equipo. */
export const fuentesListas = new Promise((ok) => {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Bangers&family=Comic+Neue:wght@700&display=swap";
  l.onload = () => Promise.all([document.fonts.load("40px Bangers", "¡PUM!Á"), document.fonts.load("700 40px 'Comic Neue'", "¿Qué?"), document.fonts.load("700 20px Manrope"), document.fonts.load("600 20px Fraunces")]).then(ok, ok);
  l.onerror = ok; setTimeout(ok, 4000);
  document.head.appendChild(l);
});

/* ---------- contenido de una pieza ---------- */

function renglones(ctx, z, paso, color) {
  const n = Math.floor((z.h + 0.6) / paso);
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 0.25; ctx.beginPath();
  if (n < 1) { ctx.moveTo(z.x, z.y + z.h * 0.85); ctx.lineTo(z.x + z.w, z.y + z.h * 0.85); }
  for (let i = 1; i <= n; i++) { const y = z.y + i * paso - 0.4; ctx.moveTo(z.x, y); ctx.lineTo(z.x + z.w, y); }
  ctx.stroke(); ctx.restore();
}

/** Letras gordas con contorno y sombra, un poco desordenadas. */
function letras(ctx, s, z, relleno, contorno) {
  s = s.trim(); if (!s) return;
  ctx.save(); ctx.font = "100px " + F_COMIC;
  const pal = s.split(/\s+/), opciones = [[s]];
  for (let i = 1; i < pal.length; i++) opciones.push([pal.slice(0, i).join(" "), pal.slice(i).join(" ")]);
  if (pal.length === 3) opciones.push(pal);
  let mejor = null;
  for (const ls of opciones) { const an = Math.max(...ls.map(l => ctx.measureText(l).width + l.length * 6)) / 100, t = Math.min(z.w / an, z.h / (ls.length * 0.98)); if (!mejor || t > mejor.t) mejor = { ls, t }; }
  const { ls, t } = mejor, sig = [];
  ls.forEach((l, k) => {
    const cs = [...l], an = cs.map(c => (ctx.measureText(c).width / 100 + 0.06) * t), total = an.reduce((a, b) => a + b, 0);
    let x = z.x + z.w / 2 - total / 2; const y = z.y + z.h / 2 + (k - (ls.length - 1) / 2) * t * 0.95;
    cs.forEach((c, i) => { sig.push([c, x + an[i] / 2, y + (cs.length > 2 ? (i % 2 ? 0.04 : -0.04) * t : 0), cs.length > 2 ? (i % 2 ? 0.07 : -0.07) : 0]); x += an[i]; });
  });
  ctx.font = t + "px " + F_COMIC; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const pasada = (dx, dy, fn) => { for (const [c, x, y, g] of sig) { ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(g); fn(c); ctx.restore(); } };
  ctx.strokeStyle = contorno; ctx.fillStyle = contorno; ctx.lineWidth = t * 0.15;
  pasada(t * 0.05, t * 0.06, c => ctx.strokeText(c, 0, 0));
  pasada(0, 0, c => ctx.strokeText(c, 0, 0));
  ctx.fillStyle = relleno; pasada(0, 0, c => ctx.fillText(c, 0, 0));
  ctx.restore();
}

function contenidoPieza(ctx, p, e, tinta) {
  let z = zona(p); if (z.w < 3 || z.h < 2) return;
  const raya = mezclar(tinta, "#ffffff", 0.55), rot = (p.rotulo || "").trim(), txt = (p.texto || "").trim();
  if (p.contenido === "blanco" && !txt) {
    if (p.enlace && !rot) renglones(ctx, { x: z.x, y: z.y, w: z.w, h: z.h }, Math.max(z.h - 0.5, 4), raya);
    else if (rot) {
      const grande = z.h > 15;
      textoEnCaja(ctx, rot, { ...z, h: Math.min(z.h, grande ? 5 : z.h * 0.42) }, { max: grande ? 3.6 : 2.9, min: 1.6, peso: 800, lineas: 1, color: tinta });
      const y = z.y + (grande ? 5 : z.h * 0.42); renglones(ctx, { ...z, y, h: z.y + z.h - y }, Math.max(4, Math.min(e.renglon, z.y + z.h - y)), raya);
    }
    return;
  }
  if (rot) {
    const h = Math.min(z.h, z.h > 24 ? 5.4 : 4.2);
    textoEnCaja(ctx, rot, { ...z, h }, { max: h > 5 ? 3.7 : 3, min: 1.5, peso: 800, lineas: 1, color: tinta });
    z = { ...z, y: z.y + h, h: z.h - h };
  }
  if (z.h < 2.5) return;
  if (txt) textoEnCaja(ctx, txt, z, { max: 5, min: 1.8, peso: 600, lineas: 30, color: tinta, inter: 1.25 });
  else if (p.contenido === "dibujo") {
    ctx.save(); ctx.strokeStyle = raya; ctx.lineWidth = 0.3; ctx.setLineDash([1.6, 1.2]); ctx.beginPath(); rectRedondo(ctx, z.x, z.y + 0.6, z.w, z.h - 1.2, 2); ctx.stroke(); ctx.restore();
    textoEnCaja(ctx, "Dibuja o pega una imagen", { x: z.x + 2, y: z.y + z.h - 6, w: z.w - 4, h: 4 }, { max: 2.5, min: 1.4, peso: 700, lineas: 1, color: raya });
  } else renglones(ctx, z, e.renglon, raya);
}

/** Contorno de tijera: un borde blanco alrededor y la línea roja de corte. */
function calcomania(ctx, p, m) {
  ctx.save(); ctx.lineJoin = "round"; trazo(ctx, p);
  ctx.strokeStyle = ROJO; ctx.lineWidth = 2 * m + 0.35; ctx.stroke();
  ctx.strokeStyle = "#ffffff"; ctx.fillStyle = "#ffffff"; ctx.lineWidth = 2 * m - 0.35; ctx.stroke(); ctx.fill(); ctx.restore();
}

/** Pieza de un diagrama, centrada en el origen. */
export function pintarPieza(ctx, p, e, { corte = 0 } = {}) {
  const c = colorPieza(e, p), fuerte = p.forma === "solcara", fondo = e.sinColor ? "#ffffff" : mezclar(c, "#ffffff", fuerte ? 0.25 : 0.76);
  if (corte) calcomania(ctx, p, corte);
  const tinta = e.sinColor ? OSCURA : mezclar(c, "#20140d", luz(c) > 0.35 ? 0.68 : 0.5);
  ctx.save(); trazo(ctx, p); ctx.fillStyle = fondo; ctx.fill();
  ctx.strokeStyle = e.sinColor ? NEGRO : mezclar(c, "#20140d", 0.18); ctx.lineWidth = 0.7; ctx.lineJoin = "round"; ctx.stroke(); ctx.restore();
  detalles(ctx, p, tinta);
  contenidoPieza(ctx, p, e, tinta);
}

/** Globo, onomatopeya, símbolo o palabra, centrado en el origen. */
export function pintarSuelto(ctx, s, e, { corte = 0 } = {}) {
  const sola = s.forma === "suelta", z = zona(s), t = (s.texto || "").trim(), color = e.sinColor ? "#ffffff" : s.color;
  if (corte) calcomania(ctx, s, sola ? 0.8 : corte);
  if (!sola) {
    ctx.save(); trazo(ctx, s); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = NEGRO; ctx.lineWidth = s.clase === "palabra" ? 0.5 : 0.9; ctx.lineJoin = "round";
    if (s.forma === "susurro") ctx.setLineDash([2.4, 1.6]);
    ctx.stroke(); ctx.restore();
    detalles(ctx, s, NEGRO);
  }
  if (s.clase === "ono") { letras(ctx, t, z, e.sinColor ? "#ffffff" : s.tinta || "#e02b20", NEGRO); return; }
  if (s.clase === "simbolo") return;
  if (!t) { if (s.clase === "palabra") renglones(ctx, z, z.h - 0.6, "#b8aba0"); return; }
  const g = s.forma === "grito";
  textoEnCaja(ctx, t, z, s.clase === "palabra" ? { max: 4, min: 1.8, peso: 800, lineas: 2, color: OSCURA } : { max: g ? 8 : 5.4, min: 2, peso: g ? 400 : 700, lineas: 6, color: NEGRO, fuente: g ? F_COMIC : F_GLOBO, inter: g ? 1.05 : 1.15 });
}

/* ---------- dibujo fijo de la hoja base ---------- */

function pintarDeco(ctx, d, e) {
  const col = (c, m = 0.55) => (e.sinColor ? "#a79d95" : mezclar(colorPieza(e, { c }), "#ffffff", m)), suave = (c) => (e.sinColor ? "#ffffff" : mezclar(colorPieza(e, { c }), "#ffffff", 0.86));
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  switch (d.forma) {
    case "halo":
      ctx.fillStyle = e.sinColor ? "#ffffff" : col(2, 0.35); ctx.strokeStyle = e.sinColor ? GRIS : col(0, 0.1); ctx.lineWidth = 0.4;
      for (let i = 0; i < d.n; i++) {
        // Destello entre dos rayos: arranca donde ya hay sitio para no quedar tapado.
        const t = -Math.PI / 2 + (i + 0.5) * TAU / d.n, r0 = d.r + 11, hueco = r0 * Math.sin(Math.PI / d.n) - d.ancho / 2 * Math.cos(Math.PI / d.n), q = Math.max(1, Math.min(6, hueco - 1)), c = Math.cos(t), s = Math.sin(t);
        ctx.beginPath(); ctx.moveTo(d.x + c * r0 - s * q, d.y + s * r0 + c * q); ctx.lineTo(d.x + c * (r0 + 20), d.y + s * (r0 + 20)); ctx.lineTo(d.x + c * r0 + s * q, d.y + s * r0 - c * q); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      break;
    case "eje":
      ctx.fillStyle = col(1, 0.45); ctx.beginPath(); ctx.rect(d.x, d.y - 1.8, d.w - 8, 3.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(d.x + d.w, d.y); ctx.lineTo(d.x + d.w - 9, d.y - 5); ctx.lineTo(d.x + d.w - 9, d.y + 5); ctx.closePath(); ctx.fill(); break;
    case "espina":
      ctx.strokeStyle = col(1, 0.4); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(d.x + 12, d.y); ctx.lineTo(d.x + d.w, d.y); ctx.stroke();
      ctx.fillStyle = suave(1); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(d.x + 15, d.y); ctx.lineTo(d.x, d.y - 20); ctx.quadraticCurveTo(d.x + 8, d.y, d.x, d.y + 20); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case "trazo":
      ctx.strokeStyle = e.sinColor ? GRIS : col(1, 0.4); ctx.lineWidth = d.g || 0.6; if (d.puntos) ctx.setLineDash([0.4, 1.6]);
      ctx.beginPath(); d.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); break;
    case "llave": {
      const a = d.h / 2, r = 3; ctx.strokeStyle = e.sinColor ? NEGRO : col(1, 0.1); ctx.lineWidth = 0.9; ctx.beginPath();
      ctx.moveTo(d.x + r, d.y - a); ctx.quadraticCurveTo(d.x, d.y - a, d.x, d.y - a + r); ctx.lineTo(d.x, d.y - r); ctx.quadraticCurveTo(d.x, d.y, d.x - r, d.y); ctx.quadraticCurveTo(d.x, d.y, d.x, d.y + r); ctx.lineTo(d.x, d.y + a - r); ctx.quadraticCurveTo(d.x, d.y + a, d.x + r, d.y + a); ctx.stroke(); break;
    }
    case "circulos":
      for (const [x, y, c] of d.cs) { ctx.globalAlpha = 0.5; ctx.fillStyle = suave(c); ctx.beginPath(); ctx.arc(x, y, d.r, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
      for (const [x, y, c] of d.cs) { ctx.strokeStyle = e.sinColor ? NEGRO : col(c, 0.1); ctx.beginPath(); ctx.arc(x, y, d.r, 0, TAU); ctx.stroke(); } break;
    case "tabla":
      ctx.strokeStyle = e.sinColor ? GRIS : col(1, 0.35); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.rect(d.x, d.y, d.w, d.h);
      for (let i = 0; i < d.f; i++) { const y = d.y + d.hh + i * (d.h - d.hh) / d.f; ctx.moveTo(d.x, y); ctx.lineTo(d.x + d.w, y); }
      for (let j = 0; j < d.n; j++) { const x = d.x + d.w0 + j * (d.w - d.w0) / d.n; ctx.moveTo(x, d.y); ctx.lineTo(x, d.y + d.h); } ctx.stroke(); break;
    case "arbol": {
      const cx = d.x + d.w / 2, y1 = d.y + d.h, v = e.sinColor ? "#ffffff" : mezclar("#6fa84f", "#ffffff", 0.78), m = e.sinColor ? "#ffffff" : mezclar("#9a6638", "#ffffff", 0.62), bv = e.sinColor ? GRIS : "#8cbb70", bm = e.sinColor ? GRIS : "#b98a5e";
      ctx.lineWidth = 0.7; ctx.fillStyle = m; ctx.strokeStyle = bm; ctx.beginPath(); ctx.moveTo(cx - 22, d.y + d.h * 0.3); ctx.bezierCurveTo(cx - 17, d.cy, cx - 22, d.cy + 14, cx - d.w * 0.34, y1 - d.h * 0.2);
      ctx.bezierCurveTo(cx - d.w * 0.16, y1 - d.h * 0.25, cx - 16, y1 - d.h * 0.26, cx, y1 - d.h * 0.12); ctx.bezierCurveTo(cx + 16, y1 - d.h * 0.26, cx + d.w * 0.16, y1 - d.h * 0.25, cx + d.w * 0.34, y1 - d.h * 0.2);
      ctx.bezierCurveTo(cx + 22, d.cy + 14, cx + 17, d.cy, cx + 22, d.y + d.h * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = v; ctx.strokeStyle = bv; const copa = { forma: "nube", w: d.w, h: d.h * 0.42 }; ctx.translate(cx, d.y + d.h * 0.2); trazo(ctx, copa); ctx.fill(); ctx.stroke(); break;
    }
  }
  ctx.restore();
}

function punta(ctx, x, y, a, t) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a - 0.42) * t, y - Math.sin(a - 0.42) * t); ctx.lineTo(x - Math.cos(a + 0.42) * t, y - Math.sin(a + 0.42) * t); ctx.closePath(); ctx.fill(); }

/** Recorrido de una línea entre dos piezas: { p, c (control, si es curva), q, codo }. */
export function recorrido(e, l) {
  const A = e.piezas.find(p => p.id === l.a), B = e.piezas.find(p => p.id === l.b);
  if (!A || !B) return null;
  if (l.estilo === "codo") {
    const s = B.y >= A.y ? 1 : -1, p = [A.x, A.y + s * A.h / 2], q = [B.x, B.y - s * B.h / 2], ym = (p[1] + q[1]) / 2;
    return { p, q, codo: [[A.x, ym], [B.x, ym]] };
  }
  const a = Math.atan2(B.y - A.y, B.x - A.x), en = (P, t, g = 1.2) => { const r = borde(P, t) + g; return [P.x + Math.cos(t) * r, P.y + Math.sin(t) * r]; };
  if (l.estilo === "arco") {
    const p = en(A, a - 0.35), q = en(B, a + Math.PI + 0.35), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { p, q, c: [(p[0] + q[0]) / 2 + Math.sin(a) * L * 0.18, (p[1] + q[1]) / 2 - Math.cos(a) * L * 0.18] };
  }
  const p = en(A, a, 0.5), q = en(B, a + Math.PI, l.estilo === "linea" || l.estilo === "rama" ? 0 : 1);
  if (l.estilo === "rama") return { p, q, c: [(p[0] + q[0]) / 2, p[1] + (q[1] - p[1]) * 0.9] };
  return { p, q };
}
function pintarLinea(ctx, e, l) {
  const r = recorrido(e, l); if (!r) return;
  const B = e.piezas.find(p => p.id === l.b), color = e.sinColor ? "#5d524a" : l.estilo === "rama" ? colorPieza(e, B) : "#7a5a42", { p, q, c, codo } = r;
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = l.estilo === "rama" ? 1.8 : 0.8;
  if (l.estilo === "puntos") ctx.setLineDash([0.5, 2]);
  const conPunta = ["flecha", "doble", "arco"].includes(l.estilo), an = c ? Math.atan2(q[1] - c[1], q[0] - c[0]) : Math.atan2(q[1] - p[1], q[0] - p[0]);
  const fin = conPunta ? [q[0] - Math.cos(an) * 2.5, q[1] - Math.sin(an) * 2.5] : q;
  ctx.beginPath(); ctx.moveTo(p[0], p[1]);
  if (codo) for (const k of codo) ctx.lineTo(k[0], k[1]);
  if (c) ctx.quadraticCurveTo(c[0], c[1], fin[0], fin[1]); else ctx.lineTo(fin[0], fin[1]);
  ctx.stroke(); ctx.setLineDash([]);
  if (conPunta) punta(ctx, q[0], q[1], an, 4.2);
  if (l.estilo === "doble") punta(ctx, p[0], p[1], an + Math.PI, 4.2);
  ctx.restore();
}

/** Lugar vacío donde se pega una pieza. */
function lugar(ctx, p, e) {
  if (e.pistas === "nada") return;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
  trazo(ctx, p); ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.strokeStyle = "#a59a90"; ctx.lineWidth = 0.35; ctx.setLineDash([1.8, 1.4]); ctx.stroke(); ctx.setLineDash([]);
  const r = (p.rotulo || (p.enlace ? "enlace" : "")).trim();
  if (e.pistas === "nombres" && r) { const z = zona(p), h = Math.min(z.h, 9); textoEnCaja(ctx, r, { x: z.x, w: z.w, h, y: p.encima ? z.y + (z.h - h) / 2 : z.y + (z.h - h) / 2 }, { max: 3.2, min: 1.4, peso: 700, lineas: 2, color: "#a0948a" }); }
  ctx.restore();
}

/* ---------- cómic ---------- */

function pintarVineta(ctx, v, e, num, armado) {
  const { poly, caja, hoja } = v, cx = caja.x + caja.w / 2, cy = caja.y + caja.h / 2;
  const camino = () => { ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  ctx.save();
  if (e.recortarVinetas && !armado) {
    camino(); ctx.strokeStyle = "#a59a90"; ctx.lineWidth = 0.35; ctx.setLineDash([1.8, 1.4]); ctx.stroke(); ctx.restore();
    if (e.pistas === "nombres") texto(ctx, "Viñeta " + num, cx, cy, 4, { color: "#a0948a" });
    return;
  }
  ctx.save(); camino(); ctx.clip();
  const g = "#d5cdc6";
  if (hoja.fondo === "noche") { ctx.fillStyle = "#e3dfe8"; ctx.fillRect(caja.x, caja.y, caja.w, caja.h); }
  if (hoja.fondo === "puntos") {
    ctx.fillStyle = "#e4dcd5"; const s = 3.2;
    for (let j = 0, y = caja.y; y < caja.y + caja.h; y += s, j++) { const r = 0.25 + 1.05 * (1 - (y - caja.y) / caja.h); for (let x = caja.x + (j % 2) * s / 2; x < caja.x + caja.w; x += s) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } }
  }
  if (hoja.fondo === "rayos") {
    ctx.fillStyle = g; const R = Math.hypot(caja.w, caja.h);
    for (let i = 0; i < 44; i++) { const t = i * TAU / 44, k = 0.3 + 0.12 * Math.abs(Math.sin(i * 7.3)), ab = 0.02 + 0.018 * Math.abs(Math.sin(i * 3.1)); ctx.beginPath(); ctx.moveTo(cx + Math.cos(t) * caja.w * k, cy + Math.sin(t) * caja.h * k); ctx.lineTo(cx + Math.cos(t - ab) * R, cy + Math.sin(t - ab) * R); ctx.lineTo(cx + Math.cos(t + ab) * R, cy + Math.sin(t + ab) * R); ctx.closePath(); ctx.fill(); }
  }
  if (hoja.fondo === "velocidad") {
    ctx.fillStyle = g;
    for (let i = 0, y = caja.y + 2; y < caja.y + caja.h; y += 3.4, i++) { const L = caja.w * (0.12 + 0.2 * Math.abs(Math.sin(i * 5.7))), h = 0.3 + 0.7 * Math.abs(Math.sin(i * 2.3)); for (const s of [0, 1]) { const x = s ? caja.x + caja.w : caja.x, k = s ? -1 : 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + k * L, y + h / 2); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); } }
  }
  if (hoja.narr) {
    const h = Math.min(12, caja.h * 0.3), y = hoja.narr === "arriba" ? caja.y : caja.y + caja.h - h;
    ctx.fillStyle = e.sinColor ? "#ffffff" : "#fff0b8"; ctx.strokeStyle = NEGRO; ctx.lineWidth = e.grosor * 0.6; ctx.beginPath(); ctx.rect(caja.x - 1, y, caja.w + 2, h); ctx.fill(); ctx.stroke();
    renglones(ctx, { x: caja.x + 4, y: y + 1, w: caja.w - 8, h: h - 2.5 }, Math.max(4, (h - 2.5) / 2), "#b8a37a");
  }
  if (hoja.guia.trim()) { const y = caja.y + (hoja.narr === "arriba" ? Math.min(12, caja.h * 0.3) : 0) + 2; textoEnCaja(ctx, hoja.guia, { x: caja.x + caja.w * 0.1, y, w: caja.w * 0.8, h: Math.min(12, caja.h * 0.4) }, { max: 3, min: 1.6, peso: 600, lineas: 3, color: "#8f8379" }); }
  ctx.restore();
  if (hoja.borde !== "sin") { camino(); ctx.strokeStyle = NEGRO; ctx.lineJoin = "miter"; ctx.lineWidth = e.grosor * (hoja.borde === "grueso" ? 2.2 : 1); if (hoja.borde === "punteado") ctx.setLineDash([2.6, 1.8]); ctx.stroke(); }
  ctx.restore();
}

/* ---------- hoja base ---------- */

function cabecera(ctx, e) {
  const m = medidas(e), t = e.titulo.trim();
  if (t) { ctx.save(); let tam = 7; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = OSCURA; do { ctx.font = "600 " + tam + "px " + F_TITULO; tam -= 0.3; } while (ctx.measureText(t).width > m.w - 20 && tam > 3.2); ctx.fillText(recortar(ctx, t, m.w - 20), 10, 15.5); ctx.restore(); }
  else { ctx.save(); ctx.strokeStyle = "#b8aba0"; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(24, 15.5); ctx.lineTo(m.w - 10, 15.5); ctx.stroke(); ctx.restore(); texto(ctx, "Título:", 10, 14, 3.6, { alinear: "left", color: "#6d5c4f" }); }
  if (!e.datos) return;
  const w = m.w - 20, partes = [["Nombre:", 0, 0.56], ["Curso:", 0.58, 0.76], ["Fecha:", 0.78, 1]];
  for (const [s, a, b] of partes) { texto(ctx, s, 10 + w * a, 21.4, 3, { alinear: "left", color: "#6d5c4f" }); ctx.save(); ctx.strokeStyle = "#b8aba0"; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(10 + w * a + 13, 22.6); ctx.lineTo(10 + w * b, 22.6); ctx.stroke(); ctx.restore(); }
}

/** Hoja base. armado = true la muestra como queda con las piezas pegadas. */
export function pintarBase(ctx, e, { armado = false, pag = 0 } = {}) {
  if (conCabecera(e, pag)) cabecera(ctx, e);
  if (esComic(e)) { geometria(e.paginas[pag].arbol, area(e, pag), e.sep).vinetas.forEach((v, i) => pintarVineta(ctx, v, e, i + 1, armado)); return; }
  const id = e.paginas[pag].id, suyas = e.piezas.filter(p => p.pag === id), hay = new Set(suyas.map(p => p.id));
  e.decos.forEach(d => { if (d.pag === id) pintarDeco(ctx, d, e); });
  e.lineas.forEach(l => { if (hay.has(l.a)) pintarLinea(ctx, e, l); });
  for (const p of suyas) {
    if (!armado && p.modo === "recortar") { lugar(ctx, p, e); continue; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180); pintarPieza(ctx, p, e); ctx.restore();
  }
}

/* ---------- hojas de recortables ---------- */

const ARRIBA = 17, CORTE = 1.6, CORTE_COMIC = 2.4;

/** Todas las piezas que salen para recortar: { w, h (con borde de corte), pintar(ctx) }. */
function recortables(e) {
  const out = [];
  const poner = (w, h, m, pintar, grupo) => out.push({ w: w + 2 * m + 0.6, h: h + 2 * m + 0.6, pintar, grupo });
  if (esComic(e)) {
    if (e.recortarVinetas) e.paginas.forEach((pg, k) => geometria(pg.arbol, area(e, k), e.sep).vinetas.forEach((v, i) => {
      const { caja: c } = v, dx = c.x + c.w / 2, dy = c.y + c.h / 2, p = { forma: "poly", w: c.w, h: c.h, pts: v.poly.map(([x, y]) => [x - dx, y - dy]) };
      poner(c.w, c.h, 0.7, (ctx) => { calcomania(ctx, p, 0.7); ctx.translate(-dx, -dy); pintarVineta(ctx, v, e, i + 1, true); if (e.pistas === "nombres") texto(ctx, (e.paginas.length > 1 ? "Pág. " + (k + 1) + " · " : "") + "Viñeta " + (i + 1), c.x + c.w - 2.5, c.y + c.h - 3, 2.2, { alinear: "right", color: "#b5aaa1" }); }, 0);
    }));
  } else for (const p of e.piezas) if (p.modo === "recortar") poner(p.w, p.h, CORTE, (ctx) => pintarPieza(ctx, p, e, { corte: CORTE }), e.paginas.findIndex(g => g.id === p.pag));
  for (const s of e.sueltos) for (let i = 0; i < s.cant; i++) poner(s.w, s.h, CORTE_COMIC, (ctx) => pintarSuelto(ctx, s, e, { corte: CORTE_COMIC }), 99);
  return out;
}

/** Acomoda las piezas en hojas, sin encimarlas (primer rincón libre, de arriba abajo). */
export function acomodar(e) {
  const m = medidas(e), X = 8, W = m.w - 16, H = m.h - ARRIBA - 11, G = 1.5, paginas = [];
  const cabe = (pg, w, h) => { let b = null; for (const l of pg.libres) if (w <= l.w + 1e-6 && h <= l.h + 1e-6 && (!b || l.y < b.y - 1e-6 || (Math.abs(l.y - b.y) < 1e-6 && l.x < b.x))) b = l; return b; };
  const ocupar = (pg, r) => {
    const s = [];
    for (const l of pg.libres) {
      if (r.x >= l.x + l.w || r.x + r.w <= l.x || r.y >= l.y + l.h || r.y + r.h <= l.y) { s.push(l); continue; }
      if (r.x > l.x) s.push({ ...l, w: r.x - l.x });
      if (r.x + r.w < l.x + l.w) s.push({ ...l, x: r.x + r.w, w: l.x + l.w - r.x - r.w });
      if (r.y > l.y) s.push({ ...l, h: r.y - l.y });
      if (r.y + r.h < l.y + l.h) s.push({ ...l, y: r.y + r.h, h: l.y + l.h - r.y - r.h });
    }
    const dentro = (a, b) => a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9;
    pg.libres = s.filter((a, i) => a.w > 6 && a.h > 5 && !s.some((b, j) => j !== i && dentro(a, b) && (!dentro(b, a) || j < i)));
  };
  const piezas = recortables(e).map((p, i) => ({ ...p, i })).sort((a, b) => a.grupo - b.grupo || b.h - a.h || b.w - a.w || a.i - b.i);
  for (const p of piezas) {
    // Una pieza más grande que la hoja se gira; si aun así no cabe, se achica lo justo.
    const e1 = Math.min(1, W / p.w, H / p.h), e2 = Math.min(1, W / p.h, H / p.w), giro = e2 > e1 + 0.01, esc = giro ? e2 : e1;
    const w = (giro ? p.h : p.w) * esc, h = (giro ? p.w : p.h) * esc, wg = Math.min(W, w + G), hg = Math.min(H, h + G);
    let pg = paginas.find(q => cabe(q, wg, hg));
    if (!pg) { pg = { libres: [{ x: X, y: ARRIBA, w: W, h: H }], puestas: [] }; paginas.push(pg); }
    const l = cabe(pg, wg, hg);
    ocupar(pg, { x: l.x, y: l.y, w: wg, h: hg });
    pg.puestas.push({ x: l.x + w / 2, y: l.y + h / 2, giro, esc, pintar: p.pintar });
  }
  return paginas.map(p => p.puestas);
}

/* ---------- hojas para imprimir ---------- */

export function nuevaHoja(e, k) {
  const m = medidas(e), c = document.createElement("canvas"); c.width = Math.round(m.w * k); c.height = Math.round(m.h * k);
  const ctx = c.getContext("2d"); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height); ctx.scale(k, k);
  return [c, ctx];
}
function pie(ctx, e, k) { const m = medidas(e); ctx.setTransform(1, 0, 0, 1, 0, 0); pieMarca(ctx, k * 10, { w: m.w / 10, h: m.h / 10 }); }

/** Imagen de la hoja ya armada (miniaturas e instrucciones). */
export function foto(e, ancho, pag = 0) { const [c, ctx] = nuevaHoja(e, ancho / medidas(e).w); pintarBase(ctx, e, { armado: true, pag }); return c; }

function muestrario(ctx, e, x, y, w, h) {
  const s = e.sueltos.filter((q, i, a) => a.findIndex(z => z.forma === q.forma && z.texto === q.texto) === i).slice(0, 6); if (!s.length) return;
  const cw = w / 2, ch = h / Math.ceil(s.length / 2);
  s.forEach((q, i) => { const k = Math.min((cw - 3) / q.w, (ch - 3) / q.h, 1); ctx.save(); ctx.translate(x + cw * (i % 2 + 0.5), y + ch * ((i >> 1) + 0.5)); ctx.scale(k, k); pintarSuelto(ctx, q, e); ctx.restore(); });
}

function instrucciones(ctx, e, titulo, datos) {
  const m = medidas(e), T = tipoPorId(e.tipo), ap = e.giro === "h", x = 12, w = m.w - 24;
  texto(ctx, (e.tipo === "libre" ? "Cómo se hace" : "Cómo se hace: " + T.nombre.toLowerCase()), x, 15, 7, { fuente: F_TITULO, peso: 600, alinear: "left", color: OSCURA });
  let y = parrafo(ctx, (titulo ? "«" + titulo + "». " : "") + (e.tipo === "libre" ? "Escribe, recorta, ordena y pega." : T.para), x, 21, w, 3.4, "#7a6656", 600) + 1.5;
  y = parrafo(ctx, "Necesitas: " + datos + ", tijeras, pegante, lápiz y colores.", x, y, w, 3.4, "#3a2a1e", 700) + 5;
  const extra = esComic(e) && e.sueltos.length, wf = ap ? w * 0.5 : extra ? w * 0.56 : w * 0.8, hf = Math.min(wf * m.h / m.w, ap ? m.h - y - 20 : 112), wr = hf * m.w / m.h;
  const xf = ap || extra ? x : x + (w - wr) / 2;
  ctx.save(); ctx.translate(xf, y); ctx.beginPath(); ctx.rect(0, 0, wr, hf); ctx.fillStyle = "#fff"; ctx.fill(); ctx.scale(wr / m.w, wr / m.w); pintarBase(ctx, e, { armado: true }); ctx.restore();
  ctx.save(); ctx.strokeStyle = "#cbbfb4"; ctx.lineWidth = 0.4; ctx.strokeRect(xf, y, wr, hf); ctx.restore();
  if (extra && !ap) muestrario(ctx, e, xf + wr + 4, y, x + w - xf - wr - 4, hf);
  const xp = ap ? xf + wr + 8 : x, wp = ap ? x + w - xp : w; let yp = ap ? y : y + hf + 8;
  let pasos = T.pasos;
  if (esComic(e) && e.recortarVinetas) pasos = [...pasos.slice(0, 3), "Recorta las viñetas y pégalas en su lugar en la hoja base.", ...pasos.slice(3)];
  if (!e.base) pasos = [...pasos, "Pega todo en el cuaderno, en una cartulina o en una cartelera, siguiendo el ejemplo. Dibuja tú las líneas que faltan."];
  pasos.forEach((s, i) => {
    ctx.save(); ctx.fillStyle = "#c2621f"; ctx.beginPath(); ctx.arc(xp + 3, yp + 2.4, 3, 0, TAU); ctx.fill(); ctx.restore();
    texto(ctx, String(i + 1), xp + 3, yp + 2.6, 3.4, { color: "#fff", peso: 800 });
    yp = parrafo(ctx, s, xp + 9, yp, wp - 9, 3.7) + 2.6;
  });
}

/** Lista de hojas del PDF, en orden, sin dibujarlas: { tipo, leyenda, … }. */
export function plan(e) {
  const rec = acomodar(e), conBase = e.base || (esComic(e) && !e.recortarVinetas), bases = conBase ? e.paginas.length : 0;
  const L = [];
  if (e.instrucciones) L.push({ tipo: "instrucciones", leyenda: "Instrucciones para el estudiante" });
  for (let i = 0; i < bases; i++) L.push({ tipo: "base", pag: i, leyenda: esComic(e) ? "Página " + (i + 1) + " del cómic" : "Hoja base" + (bases > 1 ? " " + (i + 1) : "") + ": aquí se pega" });
  rec.forEach((puestas, i) => L.push({ tipo: "recortables", puestas, leyenda: "Recortables " + (i + 1) + " de " + rec.length + " · " + puestas.length + " piezas" }));
  return { hojas: L, piezas: rec.reduce((a, p) => a + p.length, 0), nRec: rec.length, bases };
}

/** Dibuja una hoja del plan a k px por mm. */
export function dibujarHoja(e, P, i, k) {
  const h = P.hojas[i], [c, ctx] = nuevaHoja(e, k), m = medidas(e), titulo = e.titulo.trim();
  if (h.tipo === "instrucciones") instrucciones(ctx, e, titulo, [P.bases ? (P.bases > 1 ? P.bases + " hojas base" : "la hoja base") : "", P.nRec ? (P.nRec > 1 ? "las " + P.nRec + " hojas de recortables" : "la hoja de recortables") : ""].filter(Boolean).join(" y ") || "tu cuaderno");
  else if (h.tipo === "base") pintarBase(ctx, e, { pag: h.pag });
  else {
    ctx.save(); ctx.font = "800 3.6px " + F_TEXTO; ctx.fillStyle = OSCURA; ctx.textBaseline = "alphabetic"; ctx.fillText(recortar(ctx, "Recortables" + (titulo ? " · " + titulo : ""), m.w * 0.42), 10, 11.5); ctx.restore();
    texto(ctx, "Nombre: ______________________", m.w * 0.5, 10.6, 3, { alinear: "left", color: "#6d5c4f" });
    ctx.save(); ctx.strokeStyle = ROJO; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(m.w - 43, 10.6); ctx.lineTo(m.w - 34, 10.6); ctx.stroke(); ctx.restore();
    texto(ctx, "Corta por aquí", m.w - 10, 10.6, 3, { alinear: "right", color: "#6d5c4f" });
    for (const q of h.puestas) { ctx.save(); ctx.translate(q.x, q.y); if (q.giro) ctx.rotate(Math.PI / 2); ctx.scale(q.esc, q.esc); q.pintar(ctx); ctx.restore(); }
  }
  pie(ctx, e, k);
  return c;
}
