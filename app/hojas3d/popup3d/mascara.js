// mascara.js — selección por píxeles, sin IA: varita mágica, fondo desde los
// bordes, lazo, pincel, operaciones de forma y contorno para recortar.
//
// Una máscara es un Uint8Array de ancho × alto con 1 (dentro) o 0 (fuera).

/* ---------- utilidades ---------- */

export const nueva = (w, h) => new Uint8Array(w * h);
export const copia = (m) => new Uint8Array(m);

/** ¿Hay algo seleccionado? */
export function vacia(m) {
  for (let i = 0; i < m.length; i++) if (m[i]) return false;
  return true;
}

/** Caja que encierra lo seleccionado: { x0, y0, x1, y1 } (inclusiva) o null. */
export function caja(m, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const f = y * w;
    for (let x = 0; x < w; x++) {
      if (m[f + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

export function invertir(m) {
  const o = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) o[i] = m[i] ? 0 : 1;
  return o;
}

/** Combina `parte` en `m`: valor 1 = agregar, 0 = quitar. Devuelve una máscara nueva. */
export function combinar(m, parte, valor) {
  const o = new Uint8Array(m);
  for (let i = 0; i < o.length; i++) if (parte[i]) o[i] = valor;
  return o;
}

/** Cambia el tamaño de una máscara (vecino más cercano). */
export function reescalar(m, w, h, w2, h2) {
  if (w === w2 && h === h2) return new Uint8Array(m);
  const o = new Uint8Array(w2 * h2);
  for (let y = 0; y < h2; y++) {
    const sy = Math.min(h - 1, Math.floor((y + 0.5) * h / h2)) * w;
    for (let x = 0; x < w2; x++) o[y * w2 + x] = m[sy + Math.min(w - 1, Math.floor((x + 0.5) * w / w2))];
  }
  return o;
}

/** Copia un recorte de la máscara en una cuadrícula nueva con margen `pad`. */
export function recortar(m, w, h, b, pad) {
  const gw = b.x1 - b.x0 + 1 + 2 * pad, gh = b.y1 - b.y0 + 1 + 2 * pad;
  const o = new Uint8Array(gw * gh);
  for (let y = b.y0; y <= b.y1; y++) {
    const f = y * w, g = (y - b.y0 + pad) * gw + pad - b.x0;
    for (let x = b.x0; x <= b.x1; x++) o[g + x] = m[f + x];
  }
  return { m: o, w: gw, h: gh };
}

/* ---------- varita mágica y fondo ---------- */

const limite = (tol) => { const t = (Math.max(0, Math.min(100, tol)) / 100) * 441.7; return t * t; };

/** Varita mágica: pinta lo conectado al punto (x, y) cuyo color se parece al del punto. */
export function varita(px, w, h, x, y, tol) {
  const sel = new Uint8Array(w * h);
  x = Math.max(0, Math.min(w - 1, Math.round(x)));
  y = Math.max(0, Math.min(h - 1, Math.round(y)));
  const i0 = y * w + x, lim = limite(tol);
  const r0 = px[i0 * 4], g0 = px[i0 * 4 + 1], b0 = px[i0 * 4 + 2];
  const pila = new Int32Array(w * h);
  let n = 0;
  pila[n++] = i0; sel[i0] = 1;
  const prueba = (j) => {
    if (sel[j]) return;
    const dr = px[j * 4] - r0, dg = px[j * 4 + 1] - g0, db = px[j * 4 + 2] - b0;
    if (dr * dr + dg * dg + db * db <= lim && px[j * 4 + 3] > 20) { sel[j] = 1; pila[n++] = j; }
  };
  while (n) {
    const i = pila[--n], cx = i % w;
    if (cx > 0) prueba(i - 1);
    if (cx < w - 1) prueba(i + 1);
    if (i >= w) prueba(i - w);
    if (i < w * (h - 1)) prueba(i + w);
  }
  return sel;
}

/** Color más frecuente del borde de la imagen (cuantizado). */
function colorDelBorde(px, w, h) {
  const cuenta = new Map();
  const suma = (i) => {
    const k = ((px[i * 4] >> 4) << 8) | ((px[i * 4 + 1] >> 4) << 4) | (px[i * 4 + 2] >> 4);
    cuenta.set(k, (cuenta.get(k) || 0) + 1);
  };
  for (let x = 0; x < w; x++) { suma(x); suma((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { suma(y * w); suma(y * w + w - 1); }
  let mejor = 0, k = 0;
  cuenta.forEach((v, c) => { if (v > mejor) { mejor = v; k = c; } });
  return [((k >> 8) & 15) * 16 + 8, ((k >> 4) & 15) * 16 + 8, (k & 15) * 16 + 8];
}

/**
 * Fondo desde los bordes: se extiende desde el marco de la foto por los
 * colores parecidos a los del borde. Devuelve la máscara del FONDO.
 */
export function fondoDesdeBordes(px, w, h, tol) {
  const lim = limite(tol);
  const [rb, gb, bb] = colorDelBorde(px, w, h);
  const limBorde = limite(Math.max(tol * 1.6, 18));
  const fondo = new Uint8Array(w * h);
  const semilla = new Int32Array(w * h);
  const cola = new Int32Array(w * h);
  let ini = 0, fin = 0;
  const sembrar = (i) => {
    if (fondo[i]) return;
    const dr = px[i * 4] - rb, dg = px[i * 4 + 1] - gb, db = px[i * 4 + 2] - bb;
    if (dr * dr + dg * dg + db * db > limBorde && px[i * 4 + 3] > 20) return;
    fondo[i] = 1; semilla[i] = i; cola[fin++] = i;
  };
  for (let x = 0; x < w; x++) { sembrar(x); sembrar((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { sembrar(y * w); sembrar(y * w + w - 1); }
  const prueba = (j, s) => {
    if (fondo[j]) return;
    const transparente = px[j * 4 + 3] <= 20;
    const dr = px[j * 4] - px[s * 4], dg = px[j * 4 + 1] - px[s * 4 + 1], db = px[j * 4 + 2] - px[s * 4 + 2];
    if (transparente || dr * dr + dg * dg + db * db <= lim) { fondo[j] = 1; semilla[j] = s; cola[fin++] = j; }
  };
  while (ini < fin) {
    const i = cola[ini++], s = semilla[i], cx = i % w;
    if (cx > 0) prueba(i - 1, s);
    if (cx < w - 1) prueba(i + 1, s);
    if (i >= w) prueba(i - w, s);
    if (i < w * (h - 1)) prueba(i + w, s);
  }
  return fondo;
}

/* ---------- lazo y pincel (se dibujan en un lienzo y se leen) ---------- */

let lienzo = null;
function lienzoDe(w, h) {
  if (!lienzo) lienzo = document.createElement("canvas");
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
function leer(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  const o = new Uint8Array(w * h);
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
  return o;
}

/** Polígono cerrado [[x, y], …] → máscara. */
export function poligono(w, h, pts) {
  const ctx = lienzoDe(w, h);
  ctx.fillStyle = "#000";
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  return leer(ctx, w, h);
}

/** Trazo de pincel redondo por los puntos dados → máscara. */
export function trazo(w, h, pts, grosor) {
  const ctx = lienzoDe(w, h);
  ctx.strokeStyle = ctx.fillStyle = "#000";
  ctx.lineWidth = grosor; ctx.lineCap = ctx.lineJoin = "round";
  if (pts.length === 1) {
    ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], grosor / 2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  return leer(ctx, w, h);
}

/** Máscara → lienzo en blanco/transparente (para recortar imágenes con ella). */
export function aLienzo(m, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const im = ctx.createImageData(w, h);
  for (let i = 0; i < m.length; i++) if (m[i]) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  return c;
}

/* ---------- forma: distancia, dilatar, erosionar, huecos ---------- */

/** Distancia (en píxeles, aprox. chaflán) de cada píxel al píxel con 1 más cercano. */
export function distancia(m, w, h) {
  const INF = 1e9, D = 1.4142;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : INF;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (!v) continue;
      if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1;
      if (y > 0) {
        if (d[i - w] + 1 < v) v = d[i - w] + 1;
        if (x > 0 && d[i - w - 1] + D < v) v = d[i - w - 1] + D;
        if (x < w - 1 && d[i - w + 1] + D < v) v = d[i - w + 1] + D;
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (!v) continue;
      if (x < w - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
      if (y < h - 1) {
        if (d[i + w] + 1 < v) v = d[i + w] + 1;
        if (x < w - 1 && d[i + w + 1] + D < v) v = d[i + w + 1] + D;
        if (x > 0 && d[i + w - 1] + D < v) v = d[i + w - 1] + D;
      }
      d[i] = v;
    }
  }
  return d;
}

export function dilatar(m, w, h, r) {
  if (r <= 0) return new Uint8Array(m);
  const d = distancia(m, w, h), o = new Uint8Array(m.length);
  for (let i = 0; i < o.length; i++) o[i] = d[i] <= r ? 1 : 0;
  return o;
}
export function erosionar(m, w, h, r) {
  if (r <= 0) return new Uint8Array(m);
  const d = distancia(invertir(m), w, h), o = new Uint8Array(m.length);
  for (let i = 0; i < o.length; i++) o[i] = m[i] && d[i] > r ? 1 : 0;
  return o;
}
/** Quita salientes delgados (más finos que 2r). */
export const abrir = (m, w, h, r) => dilatar(erosionar(m, w, h, r), w, h, r);
/** Tapa entradas y grietas pequeñas (más angostas que 2r). */
export const cerrar = (m, w, h, r) => erosionar(dilatar(m, w, h, r), w, h, r);

/** Rellena los huecos interiores (lo que no se alcanza desde el borde). */
export function rellenarHuecos(m, w, h) {
  const fuera = new Uint8Array(w * h), cola = new Int32Array(w * h);
  let ini = 0, fin = 0;
  const met = (i) => { if (!m[i] && !fuera[i]) { fuera[i] = 1; cola[fin++] = i; } };
  for (let x = 0; x < w; x++) { met(x); met((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { met(y * w); met(y * w + w - 1); }
  while (ini < fin) {
    const i = cola[ini++], x = i % w;
    if (x > 0) met(i - 1);
    if (x < w - 1) met(i + 1);
    if (i >= w) met(i - w);
    if (i < w * (h - 1)) met(i + w);
  }
  const o = new Uint8Array(w * h);
  for (let i = 0; i < o.length; i++) o[i] = fuera[i] ? 0 : 1;
  return o;
}

/**
 * Deja solo las partes conectadas a la fila `fila` (la base de la figura).
 * Devuelve { m, sueltas } (sueltas = cuántas partes se descartaron).
 */
export function conectadoA(m, w, h, fila) {
  const o = new Uint8Array(w * h), cola = new Int32Array(w * h);
  let ini = 0, fin = 0;
  const met = (i) => { if (m[i] && !o[i]) { o[i] = 1; cola[fin++] = i; } };
  for (let x = 0; x < w; x++) met(fila * w + x);
  while (ini < fin) {
    const i = cola[ini++], x = i % w;
    if (x > 0) met(i - 1);
    if (x < w - 1) met(i + 1);
    if (i >= w) met(i - w);
    if (i < w * (h - 1)) met(i + w);
  }
  // Cuenta las partes descartadas que no son ruido (más de 30 píxeles).
  const visto = new Uint8Array(o);
  let sueltas = 0;
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || visto[s]) continue;
    let n = 0; ini = 0; fin = 0;
    visto[s] = 1; cola[fin++] = s;
    while (ini < fin) {
      const i = cola[ini++], x = i % w; n++;
      const v = (j) => { if (m[j] && !visto[j]) { visto[j] = 1; cola[fin++] = j; } };
      if (x > 0) v(i - 1);
      if (x < w - 1) v(i + 1);
      if (i >= w) v(i - w);
      if (i < w * (h - 1)) v(i + w);
    }
    if (n > 30) sueltas++;
  }
  return { m: o, sueltas };
}

/* ---------- contorno ---------- */

/**
 * Contorno exterior de la región que contiene el primer píxel (en orden de
 * lectura), siguiendo los bordes de los píxeles. Vértices en esquinas de píxel.
 */
export function contorno(m, w, h) {
  let inicio = -1;
  for (let i = 0; i < m.length; i++) if (m[i]) { inicio = i; break; }
  if (inicio < 0) return [];
  const en = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  const sx = inicio % w, sy = (inicio - sx) / w;
  // Direcciones: 0 = este, 1 = sur, 2 = oeste, 3 = norte (y hacia abajo).
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  let x = sx, y = sy, d = 0;
  const pts = [[x, y]];
  const tope = 4 * (w + 1) * (h + 1);
  for (let paso = 0; paso < tope; paso++) {
    x += DX[d]; y += DY[d];
    if (x === sx && y === sy && d === 0) break;
    // Píxeles delante del vértice (izquierda / derecha según la dirección).
    let izq, der;
    if (d === 0) { izq = en(x, y - 1); der = en(x, y); }
    else if (d === 1) { izq = en(x, y); der = en(x - 1, y); }
    else if (d === 2) { izq = en(x - 1, y); der = en(x - 1, y - 1); }
    else { izq = en(x - 1, y - 1); der = en(x, y - 1); }
    let nd;
    if (izq) nd = (d + 3) % 4;
    else if (der) nd = d;
    else nd = (d + 1) % 4;
    if (nd !== d) pts.push([x, y]);
    d = nd;
    if (x === sx && y === sy && d === 0) break;
  }
  const u = pts[pts.length - 1];
  if (pts.length > 1 && u[0] === sx && u[1] === sy) pts.pop();
  return pts;
}

/** Simplifica una polilínea cerrada (Douglas-Peucker). */
export function simplificar(pts, eps) {
  if (pts.length < 4 || eps <= 0) return pts.slice();
  // Parte el anillo por los dos puntos más alejados entre sí (aprox.).
  let a = 0, b = 0, mejor = -1;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - pts[0][0], dy = pts[i][1] - pts[0][1], dd = dx * dx + dy * dy;
    if (dd > mejor) { mejor = dd; b = i; }
  }
  mejor = -1;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - pts[b][0], dy = pts[i][1] - pts[b][1], dd = dx * dx + dy * dy;
    if (dd > mejor) { mejor = dd; a = i; }
  }
  const [i0, i1] = a < b ? [a, b] : [b, a];
  const tramo1 = pts.slice(i0, i1 + 1);
  const tramo2 = pts.slice(i1).concat(pts.slice(0, i0 + 1));
  const s1 = dp(tramo1, eps), s2 = dp(tramo2, eps);
  return s1.slice(0, -1).concat(s2.slice(0, -1));
}
function dp(pts, eps) {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const guardar = new Uint8Array(n);
  guardar[0] = guardar[n - 1] = 1;
  const pila = [[0, n - 1]];
  while (pila.length) {
    const [i, j] = pila.pop();
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let k = -1, dmax = eps;
    for (let t = i + 1; t < j; t++) {
      const dd = Math.abs((pts[t][0] - ax) * dy - (pts[t][1] - ay) * dx) / L;
      if (dd > dmax) { dmax = dd; k = t; }
    }
    if (k >= 0) { guardar[k] = 1; pila.push([i, k], [k, j]); }
  }
  return pts.filter((_, i) => guardar[i]);
}

/**
 * Suaviza un polígono cerrado (Chaikin), `n` veces. Cada esquina se recorta
 * como mucho `maxCorte` (en las mismas unidades), para que los lados largos
 * sigan rectos y solo se redondeen las puntas.
 */
export function suavizar(pts, n = 1, maxCorte = Infinity) {
  let p = pts;
  for (let k = 0; k < n; k++) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = Math.min(0.25, maxCorte / L);
      q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t]);
    }
    p = q;
  }
  return p;
}

/* ---------- guardar: codificación por tramos ---------- */

/** Máscara → texto compacto (largos de tramos alternos 0/1, en base 36). */
export function aTexto(m) {
  const out = [];
  let actual = 0, n = 0;
  for (let i = 0; i < m.length; i++) {
    const v = m[i] ? 1 : 0;
    if (v === actual) n++;
    else { out.push(n); actual = v; n = 1; }
  }
  out.push(n);
  return out.map(v => v.toString(36)).join(".");
}

/** Texto → máscara de w × h. */
export function deTexto(s, w, h) {
  const o = new Uint8Array(w * h);
  if (!s) return o;
  let i = 0, v = 0;
  for (const parte of s.split(".")) {
    const n = parseInt(parte, 36) || 0;
    if (v) o.fill(1, i, Math.min(o.length, i + n));
    i += n; v = 1 - v;
    if (i >= o.length) break;
  }
  return o;
}
