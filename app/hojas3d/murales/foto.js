// foto.js — la foto del mural: encuadre, calidad real de impresión y los
// cuatro modos de salida (a color, contorno para colorear, tenue para calcar y
// colorear por números). Sin IA: todo son filtros hechos en el navegador.
//
// Contorno y números NO se amplían como una imagen: el contorno se vuelve a
// trazar a la resolución de impresión y los números son líneas vectoriales, así
// que salen nítidos en cualquier tamaño, incluso con fotos pequeñas.

import { parteEn } from "./geometria.js?v=20261222";
export const ESTILOS_FOTO = {
  color: "A todo color",
  contorno: "Contorno para colorear",
  tenue: "Tenue para calcar",
  numeros: "Colorear por números"
};
export const NITIDO = 150;   // puntos por pulgada desde los que una foto se ve nítida
const respiro = () => new Promise(r => setTimeout(r, 0));
const lerp = (a, b, t) => a + (b - a) * t;
const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** Rectángulo (cm del mural) que ocupa la foto. */
export function rectFoto(f, W, H) {
  const base = f.ajuste === "completa" ? Math.min(W / f.w, H / f.h) : Math.max(W / f.w, H / f.h);
  const s = base * (f.zoom || 1), w = f.w * s, h = f.h * s;
  return { x: (W - w) * (f.fx ?? 0.5), y: (H - h) * (f.fy ?? 0.5), w, h };
}

/** Puntos por pulgada reales de la foto en el papel. */
export const pppFoto = (f, W, H) => (f.w / rectFoto(f, W, H).w) * 2.54;

export function calidad(ppp) {
  if (ppp >= 200) return { nivel: 4, nombre: "Excelente", texto: "Nítida incluso de cerca." };
  if (ppp >= NITIDO) return { nivel: 3, nombre: "Muy buena", texto: "Nítida a la distancia de lectura." };
  if (ppp >= 90) return { nivel: 2, nombre: "Buena de lejos", texto: "Se ve bien a más de un metro; de cerca se nota suave." };
  return { nivel: 1, nombre: "Baja", texto: "La foto es pequeña para este tamaño: a color se verá borrosa." };
}

/** ¿La foto cambia de verdad con este ajuste? (clave para no recalcular de más). */
export function claveFoto(f, geo) {
  if (!f || !f.img) return "";
  const enc = [f.img, f.ajuste, f.zoom, f.fx, f.fy, geo.W, geo.H].join("|");
  if (f.estilo === "contorno") return "c|" + enc + "|" + f.detalle;
  if (f.estilo === "numeros") return "n|" + enc + "|" + f.detalle + "|" + f.colores + "|" + (geo.forma === "circulo" ? "o|" + geo.anillos.join("-") : geo.cols + "|" + geo.filas);
  if (f.mejorar !== false && pppFoto(f, geo.W, geo.H) < NITIDO) return "m|" + enc;
  return "";
}

/** El mural con la foto encuadrada sobre blanco; el lado largo mide `lado` px. */
function componer(f, img, geo, lado) {
  const k = lado / Math.max(geo.W, geo.H), c = lienzo(geo.W * k, geo.H * k), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  const r = rectFoto(f, geo.W, geo.H);
  ctx.drawImage(img, r.x * k, r.y * k, r.w * k, r.h * k);
  return { c, ctx, k };
}

/** Desenfoque suave (tres pasadas de promedio ≈ gaussiano). */
function desenfocar(src, w, h, sigma) {
  let a = Float32Array.from(src), b = new Float32Array(a.length);
  const r0 = Math.sqrt(4 * sigma * sigma + 1), r = Math.max(0, Math.round((r0 - 1) / 2));
  if (!r) {
    // Muy poco: un promedio de vecinos.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; b[i] = (a[i] * 4 + a[x ? i - 1 : i] + a[x < w - 1 ? i + 1 : i] + a[y ? i - w : i] + a[y < h - 1 ? i + w : i]) / 8; }
    return b;
  }
  const n = 2 * r + 1;
  for (let p = 0; p < 3; p++) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = a[o] * (r + 1);
      for (let j = 1; j <= r; j++) s += a[o + Math.min(w - 1, j)];
      for (let x = 0; x < w; x++) { b[o + x] = s / n; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = b[x] * (r + 1);
      for (let j = 1; j <= r; j++) s += b[Math.min(h - 1, j) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
    }
  }
  return a;
}

/** Alisado que respeta bordes (Kuwahara): cada punto toma el promedio del cuadrante más parejo de su vecindad. */
function alisar(can, w, h, r) {
  const A = w + 1, N = A * (h + 1), S = can.map(() => new Float64Array(N)), Q = new Float64Array(N), out = can.map(() => new Float32Array(w * h));
  for (let y = 0; y < h; y++) { const f = [0, 0, 0]; let q = 0; for (let x = 0; x < w; x++) { const i = y * w + x, o = (y + 1) * A + x + 1; for (let c = 0; c < 3; c++) { const v = can[c][i]; f[c] += v; q += v * v; S[c][o] = S[c][o - A] + f[c]; } Q[o] = Q[o - A] + q; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let mv = Infinity, m0 = 0, m1 = 0, m2 = 0;
    for (let k = 0; k < 4; k++) {
      const x0 = Math.max(0, k & 1 ? x : x - r), x1 = Math.min(w, k & 1 ? x + r + 1 : x + 1), y0 = Math.max(0, k & 2 ? y : y - r), y1 = Math.min(h, k & 2 ? y + r + 1 : y + 1);
      const a = y0 * A + x0, b = y0 * A + x1, c = y1 * A + x0, d = y1 * A + x1, n = (x1 - x0) * (y1 - y0);
      const p0 = (S[0][d] - S[0][b] - S[0][c] + S[0][a]) / n, p1 = (S[1][d] - S[1][b] - S[1][c] + S[1][a]) / n, p2 = (S[2][d] - S[2][b] - S[2][c] + S[2][a]) / n;
      const v = (Q[d] - Q[b] - Q[c] + Q[a]) / n - p0 * p0 - p1 * p1 - p2 * p2;
      if (v < mv) { mv = v; m0 = p0; m1 = p1; m2 = p2; }
    }
    const i = y * w + x; out[0][i] = m0; out[1][i] = m1; out[2][i] = m2;
  }
  return out;
}

/** Componentes conectados (4 vecinos) de `lab`; `barrera(i, j)` separa dos celdas. Devuelve { comp, area }. */
function componentes(lab, w, h, barrera) {
  const N = w * h, comp = new Int32Array(N).fill(-1), area = [], pila = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (comp[s] >= 0) continue;
    const id = area.length, v = lab[s]; let t = 0, n = 0;
    pila[t++] = s; comp[s] = id;
    while (t) {
      const i = pila[--t], x = i % w; n++;
      if (x > 0) { const j = i - 1; if (comp[j] < 0 && lab[j] === v && !(barrera && barrera(i, j))) { comp[j] = id; pila[t++] = j; } }
      if (x < w - 1) { const j = i + 1; if (comp[j] < 0 && lab[j] === v && !(barrera && barrera(i, j))) { comp[j] = id; pila[t++] = j; } }
      if (i >= w) { const j = i - w; if (comp[j] < 0 && lab[j] === v && !(barrera && barrera(i, j))) { comp[j] = id; pila[t++] = j; } }
      if (i < N - w) { const j = i + w; if (comp[j] < 0 && lab[j] === v && !(barrera && barrera(i, j))) { comp[j] = id; pila[t++] = j; } }
    }
    area.push(n);
  }
  return { comp, area };
}

/* ---------- contorno para colorear ---------- */

async function hacerContorno(f, img, geo) {
  const { c, ctx } = componer(f, img, geo, 1800), w = c.width, h = c.height, N = w * h;
  const px = ctx.getImageData(0, 0, w, h).data, hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) hist[(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) | 0]++;
  // Contraste parejo: las fotos oscuras o lavadas también dan buenas líneas.
  let lo = 0, hi = 255, s = 0;
  for (let v = 0; v < 256; v++) { s += hist[v]; if (s > N * 0.01) { lo = v; break; } }
  s = 0; for (let v = 255; v >= 0; v--) { s += hist[v]; if (s > N * 0.01) { hi = v; break; } }
  const esc = 255 / Math.max(40, hi - lo), d = f.detalle ?? 0.5, sigma = lerp(4.2, 1.2, d), eps = lerp(9, 3.2, d), bin = new Uint8Array(N), fuerte = new Uint8Array(N);
  // Línea donde un lado es más oscuro que su entorno. Se mira en rojo, verde y
  // azul: dos colores distintos de igual brillo también quedan separados.
  for (let q = 0; q < 3; q++) {
    const g = new Float32Array(N); for (let i = 0; i < N; i++) g[i] = (px[i * 4 + q] - lo) * esc;
    const g1 = desenfocar(g, w, h, sigma), g2 = desenfocar(g, w, h, sigma * 2.2);
    for (let i = 0; i < N; i++) { const v = g2[i] - g1[i]; if (v > eps) fuerte[i] = bin[i] = 1; else if (v > eps * 0.45) bin[i] = 1; }
    await respiro();
  }
  const { comp, area } = componentes(bin, w, h), minimo = lerp(420, 60, d);
  // Los tramos débiles solo se quedan si continúan una línea clara: así no se corta.
  const claros = new Uint32Array(area.length);
  for (let i = 0; i < N; i++) if (fuerte[i]) claros[comp[i]]++;
  const lin = new Float32Array(N);
  for (let i = 0; i < N; i++) lin[i] = bin[i] && area[comp[i]] >= minimo && claros[comp[i]] >= minimo * 0.3 ? 255 : 0;
  await respiro();
  const suave = desenfocar(lin, w, h, 1.6);
  const campo = ctx.createImageData(w, h);
  for (let i = 0; i < N; i++) { const v = suave[i]; campo.data[i * 4] = campo.data[i * 4 + 1] = campo.data[i * 4 + 2] = v; campo.data[i * 4 + 3] = 255; }
  ctx.putImageData(campo, 0, 0);
  return { tipo: "contorno", campo: c };
}

/** Traza el contorno en la ventana `v` (cm) a k px por cm: se corta por umbral a esa resolución. */
export function pintarContorno(ctx, rec, geo, v, k, color, grosor) {
  const c = lienzo(v.w * k, v.h * k), x = c.getContext("2d", { willReadFrequently: true });
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(rec.campo, -v.x * k, -v.y * k, geo.W * k, geo.H * k);
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data;
  const umbral = lerp(165, 45, grosor ?? 0.4);
  const amp = (geo.W * k) / rec.campo.width, ancho = Math.max(4, 60 / Math.max(1, amp));
  const R = parseInt(color.slice(1, 3), 16), G = parseInt(color.slice(3, 5), 16), B = parseInt(color.slice(5, 7), 16);
  for (let i = 0; i < p.length; i += 4) {
    const a = (p[i] - umbral) / ancho + 0.5;
    p[i] = R; p[i + 1] = G; p[i + 2] = B; p[i + 3] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
  }
  x.putImageData(im, 0, 0);
  ctx.drawImage(c, v.x, v.y, v.w, v.h);
}

/* ---------- colorear por números ---------- */

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i));
function lab(r, g, b, out, o) {
  const R = LIN[r | 0], G = LIN[g | 0], B = LIN[b | 0], f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  out[o] = 116 * y - 16; out[o + 1] = 500 * (x - y); out[o + 2] = 200 * (y - z);
}
function azar(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** k colores representativos de los puntos Lab (k-medias con arranque k-means++). */
function agrupar(L, N, k) {
  const rnd = azar(11), M = Math.min(N, 7000), m = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) { const j = Math.floor(((i + rnd()) * N) / M) * 3; m[i * 3] = L[j]; m[i * 3 + 1] = L[j + 1]; m[i * 3 + 2] = L[j + 2]; }
  const C = [], d = new Float32Array(M).fill(1e9);
  let j = Math.floor(rnd() * M);
  while (C.length < k) {
    C.push([m[j * 3], m[j * 3 + 1], m[j * 3 + 2]]);
    const q = C[C.length - 1]; let s = 0;
    for (let i = 0; i < M; i++) { const e = (m[i * 3] - q[0]) ** 2 + (m[i * 3 + 1] - q[1]) ** 2 + (m[i * 3 + 2] - q[2]) ** 2; if (e < d[i]) d[i] = e; s += d[i]; }
    if (s < 1) break;
    let t = rnd() * s; for (j = 0; j < M - 1 && (t -= d[j]) > 0; j++);
  }
  for (let it = 0; it < 14; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < M; i++) {
      let b = 0, bd = 1e9;
      for (let c = 0; c < C.length; c++) { const e = (m[i * 3] - C[c][0]) ** 2 + (m[i * 3 + 1] - C[c][1]) ** 2 + (m[i * 3 + 2] - C[c][2]) ** 2; if (e < bd) { bd = e; b = c; } }
      const s = S[b]; s[0] += m[i * 3]; s[1] += m[i * 3 + 1]; s[2] += m[i * 3 + 2]; s[3]++;
    }
    S.forEach((s, c) => { if (s[3]) C[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return C;
}

async function hacerNumeros(f, img, geo) {
  const { c, ctx } = componer(f, img, geo, 900), w = c.width, h = c.height, N = w * h;
  const px = ctx.getImageData(0, 0, w, h).data, d = f.detalle ?? 0.5;
  let can = [0, 1, 2].map(j => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = px[i * 4 + j]; return a; });
  // Alisa sin mezclar los bordes: así no aparecen franjas delgadas entre dos colores.
  for (const r of [Math.round(lerp(7, 3, d)), Math.round(lerp(5, 2, d))]) { can = alisar(can, w, h, r); await respiro(); }
  const L = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) lab(can[0][i], can[1][i], can[2][i], L, i * 3);
  const C = agrupar(L, N, f.colores || 10), K = C.length;
  await respiro();
  let et = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    let b = 0, bd = 1e9;
    for (let q = 0; q < K; q++) { const e = (L[i * 3] - C[q][0]) ** 2 + (L[i * 3 + 1] - C[q][1]) ** 2 + (L[i * 3 + 2] - C[q][2]) ** 2; if (e < bd) { bd = e; b = q; } }
    et[i] = b;
  }
  // Lo que queda fuera de la foto (foto completa) no se colorea.
  const FUERA = 255, r = rectFoto(f, geo.W, geo.H), k = w / geo.W;
  const fuera = (x, y) => x + 0.5 < r.x * k || y + 0.5 < r.y * k || x + 0.5 > (r.x + r.w) * k || y + 0.5 > (r.y + r.h) * k;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (fuera(x, y)) et[i] = FUERA;
  // Bordes más limpios: cada celda toma el color más común de su vecindad.
  for (let p = 0; p < 2; p++) {
    const n = new Uint8Array(et), cu = new Uint8Array(256);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x; if (et[i] === FUERA) continue;
      cu.fill(0); let b = et[i], m = 0;
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const e = et[i + v * w + u]; if (e !== FUERA && ++cu[e] > m) { m = cu[e]; b = e; } }
      n[i] = b;
    }
    et = n;
  }
  await respiro();
  // Zonas demasiado pequeñas para pintarlas: pasan a la vecina con más borde en común.
  const minArea = lerp(420, 70, d);
  for (let p = 0; p < 6; p++) {
    const { comp, area } = componentes(et, w, h), votos = new Map();
    const voto = (a, b) => { if (area[comp[a]] >= minArea || et[a] === FUERA || et[b] === FUERA) return; let m = votos.get(comp[a]); if (!m) votos.set(comp[a], m = new Map()); m.set(et[b], (m.get(et[b]) || 0) + (area[comp[b]] >= minArea ? 3 : 1)); };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (x < w - 1 && comp[i] !== comp[i + 1]) { voto(i, i + 1); voto(i + 1, i); }
      if (y < h - 1 && comp[i] !== comp[i + w]) { voto(i, i + w); voto(i + w, i); }
    }
    if (!votos.size) break;
    const nuevo = new Map([...votos].map(([id, m]) => [id, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
    for (let i = 0; i < N; i++) { const v = nuevo.get(comp[i]); if (v !== undefined) et[i] = v; }
  }
  await respiro();
  // Paleta: solo los colores usados, de claro a oscuro; el color impreso es el promedio real.
  const S = C.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) if (et[i] !== FUERA) { const s = S[et[i]]; s[0] += px[i * 4]; s[1] += px[i * 4 + 1]; s[2] += px[i * 4 + 2]; s[3]++; }
  const orden = S.map((s, i) => i).filter(i => S[i][3]).sort((a, b) => C[b][0] - C[a][0]);
  const num = new Uint8Array(256), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
  const paleta = orden.map((i, n) => { num[i] = n + 1; const s = S[i]; return { n: n + 1, color: "#" + hx(s[0] / s[3]) + hx(s[1] / s[3]) + hx(s[2] / s[3]) }; });
  // Mapa a color (guía) y un número por zona EN CADA HOJA: cada estudiante sabe qué color va en su parte.
  const rgb = paleta.map(p => [1, 3, 5].map(j => parseInt(p.color.slice(j, j + 2), 16))), mapa = ctx.createImageData(w, h);
  for (let i = 0; i < N; i++) { const q = et[i] === FUERA ? [255, 255, 255] : rgb[num[et[i]] - 1]; mapa.data[i * 4] = q[0]; mapa.data[i * 4 + 1] = q[1]; mapa.data[i * 4 + 2] = q[2]; mapa.data[i * 4 + 3] = 255; }
  ctx.putImageData(mapa, 0, 0);
  const deHoja = geo.forma === "circulo" ? Int16Array.from({ length: N }, (_, i) => parteEn(geo, (i % w + 0.5) / k, (((i / w) | 0) + 0.5) / k) ?? -1) : null;
  const colDe = Uint8Array.from({ length: w }, (_, x) => Math.min(geo.cols - 1, Math.floor(((x + 0.5) / w) * geo.cols)));
  const filDe = Uint8Array.from({ length: h }, (_, y) => Math.min(geo.filas - 1, Math.floor(((y + 0.5) / h) * geo.filas)));
  const bar = deHoja ? (i, j) => deHoja[i] !== deHoja[j] : (i, j) => colDe[i % w] !== colDe[j % w] || filDe[(i / w) | 0] !== filDe[(j / w) | 0];
  const { comp, area } = componentes(et, w, h, bar), dist = new Float32Array(N), D = Math.SQRT2;
  const ve = (i, j, q) => (comp[i] === comp[j] ? dist[j] + q : 0.5);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    dist[i] = !x || !y || x === w - 1 || y === h - 1 ? 0.5 : Math.min(1e6, ve(i, i - 1, 1), ve(i, i - w, 1), ve(i, i - w - 1, D), ve(i, i - w + 1, D));
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; dist[i] = Math.min(dist[i], ve(i, i + 1, 1), ve(i, i + w, 1), ve(i, i + w + 1, D), ve(i, i + w - 1, D)); }
  const cima = new Int32Array(area.length).fill(-1);
  for (let i = 0; i < N; i++) { const q = comp[i]; if (cima[q] < 0 || dist[i] > dist[cima[q]]) cima[q] = i; }
  const numeros = [];
  for (const i of cima) if (et[i] !== FUERA && dist[i] > 1.6) numeros.push({ x: (i % w + 0.5) / k, y: (((i / w) | 0) + 0.5) / k, n: num[et[i]], r: dist[i] / k });
  await respiro();
  return { tipo: "numeros", mapa: c, paleta, numeros, lineas: trazarBordes(et, w, h, 1 / k) };
}

/** Bordes entre zonas como líneas suavizadas (cm). Dos zonas vecinas comparten la misma línea. */
function trazarBordes(et, w, h, cm) {
  const A = w + 1, nodo = new Uint8Array(A * (h + 1)); // bits: 1 derecha, 2 abajo, 4 izquierda, 8 arriba
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) if (et[y * w + x] !== et[y * w + x - 1]) { nodo[y * A + x] |= 2; nodo[(y + 1) * A + x] |= 8; }
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if (et[y * w + x] !== et[(y - 1) * w + x]) { nodo[y * A + x] |= 1; nodo[y * A + x + 1] |= 4; }
  const grado = (v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1) + ((v >> 3) & 1);
  const cruce = Uint8Array.from(nodo, v => (v && grado(v) !== 2 ? 1 : 0)), paso = { 1: 1, 2: A, 4: -1, 8: -A }, inv = { 1: 4, 2: 8, 4: 1, 8: 2 };
  const out = [];
  const seguir = (i0, b0) => {
    const pts = [i0]; let i = i0, b = b0;
    for (;;) {
      nodo[i] &= ~b; i += paso[b]; nodo[i] &= ~inv[b]; pts.push(i);
      if (cruce[i] || i === i0 || !nodo[i]) break;
      b = nodo[i] & -nodo[i];
    }
    const n = pts.length, cerrada = pts[0] === pts[n - 1];
    let X = Float32Array.from(pts, p => p % A), Y = Float32Array.from(pts, p => (p / A) | 0);
    for (let it = 0; it < 5; it++) {
      const x2 = X.slice(), y2 = Y.slice();
      for (let j = 0; j < n; j++) {
        const a = j ? j - 1 : cerrada && !cruce[i0] ? n - 2 : -1, z = j < n - 1 ? j + 1 : cerrada && !cruce[i0] ? 1 : -1;
        if (a < 0 || z < 0) continue;
        x2[j] = (X[a] + 2 * X[j] + X[z]) / 4; y2[j] = (Y[a] + 2 * Y[j] + Y[z]) / 4;
      }
      X = x2; Y = y2;
    }
    const q = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let j = 0; j < n; j++) {
      if (j && j < n - 1 && j % 2) continue;
      const x = X[j] * cm, y = Y[j] * cm; q.push(x, y);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    out.push({ q: Float32Array.from(q), x0, y0, x1, y1 });
  };
  for (let i = 0; i < nodo.length; i++) if (cruce[i]) while (nodo[i]) seguir(i, nodo[i] & -nodo[i]);
  for (let i = 0; i < nodo.length; i++) if (nodo[i]) seguir(i, nodo[i] & -nodo[i]);
  return out;
}

export function pintarNumeros(ctx, rec, v, { color = "#6f6259", grosor = 0.4, conColor = false, geo } = {}) {
  if (conColor) { ctx.imageSmoothingQuality = "high"; ctx.drawImage(rec.mapa, 0, 0, geo.W, geo.H); }
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = lerp(0.03, 0.12, grosor); ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  for (const l of rec.lineas) {
    if (l.x1 < v.x || l.x0 > v.x + v.w || l.y1 < v.y || l.y0 > v.y + v.h) continue;
    const q = l.q, n = q.length;
    ctx.moveTo(q[0], q[1]);
    for (let i = 2; i < n - 2; i += 2) ctx.quadraticCurveTo(q[i], q[i + 1], (q[i] + q[i + 2]) / 2, (q[i + 1] + q[i + 3]) / 2);
    ctx.lineTo(q[n - 2], q[n - 1]);
  }
  ctx.stroke();
  if (!conColor) {
    ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "600 100px Manrope, Arial, sans-serif";
    for (const m of rec.numeros) {
      if (m.x < v.x || m.x > v.x + v.w || m.y < v.y || m.y > v.y + v.h) continue;
      const t = Math.max(0.2, Math.min(0.62, m.r * (m.n > 9 ? 0.95 : 1.25)));
      ctx.save(); ctx.translate(m.x, m.y); ctx.scale(t / 100, t / 100); ctx.fillText(String(m.n), 0, 6); ctx.restore();
    }
  }
  ctx.restore();
}

/* ---------- mejorar la ampliación de una foto pequeña ---------- */

async function hacerMejora(f, img, geo) {
  // Se amplía por pasos (sin cuadros) y se realzan los bordes sin inventar detalle.
  const r = rectFoto(f, geo.W, geo.H);
  let esc = Math.min(4, ((r.w / 2.54) * 200) / f.w);
  esc = Math.min(esc, Math.sqrt(12e6 / (f.w * f.h)));
  if (esc <= 1.15) return null;
  let act = img, w = f.w, h = f.h; const W = Math.round(f.w * esc), H = Math.round(f.h * esc);
  while (w < W) {
    const w2 = Math.min(W, Math.round(w * 1.7)), h2 = w2 === W ? H : Math.round((w2 * f.h) / f.w), c = lienzo(w2, h2), x = c.getContext("2d", { willReadFrequently: true });
    x.imageSmoothingQuality = "high"; x.drawImage(act, 0, 0, w2, h2); act = c; w = w2; h = h2;
  }
  await respiro();
  const ctx = act.getContext("2d"), im = ctx.getImageData(0, 0, W, H), p = im.data, N = W * H, y = new Float32Array(N);
  for (let i = 0; i < N; i++) y[i] = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2];
  const b = desenfocar(y, W, H, esc * 0.9); await respiro();
  for (let i = 0; i < N; i++) {
    let d = (y[i] - b[i]) * 0.9; d = d > 26 ? 26 : d < -26 ? -26 : Math.abs(d) < 1.2 ? 0 : d;
    p[i * 4] += d; p[i * 4 + 1] += d; p[i * 4 + 2] += d;
  }
  ctx.putImageData(im, 0, 0);
  return { tipo: "mejora", img: act };
}

/** Prepara lo que necesite el modo de salida elegido (null = la foto tal cual). */
export async function procesar(f, img, geo) {
  if (f.estilo === "contorno") return hacerContorno(f, img, geo);
  if (f.estilo === "numeros") return hacerNumeros(f, img, geo);
  return hacerMejora(f, img, geo);
}

/** Dibuja la foto en su estilo dentro de la ventana v (cm), a k px por cm. */
export function pintarFotoMural(ctx, f, img, rec, geo, v, k) {
  const listo = img && img.complete && img.naturalWidth, r = rectFoto(f, geo.W, geo.H);
  if (f.estilo === "contorno" && rec && rec.tipo === "contorno") { pintarContorno(ctx, rec, geo, v, k, f.tinta || "#2a1d14", f.grosor); return; }
  if (f.estilo === "numeros" && rec && rec.tipo === "numeros") { pintarNumeros(ctx, rec, v, { grosor: f.grosor, color: f.tinta || "#6f6259", geo }); return; }
  ctx.save();
  if (listo) {
    // Mientras se prepara el contorno o los números, la foto se ve muy clara.
    ctx.globalAlpha = f.estilo === "tenue" ? f.intensidad ?? 0.28 : f.estilo === "color" ? 1 : 0.15;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const src = rec && rec.tipo === "mejora" ? rec.img : img;
    ctx.drawImage(src, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = "#efe7dc"; ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
}
