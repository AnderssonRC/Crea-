// lienzo.js — mesa de recorte: la foto con la capa activa resaltada y las
// herramientas manuales (varita, lazo, pincel, borrador, mover).

import { html, useRef, useEffect, useMemo } from "../../lib.js";
import * as M from "./mascara.js";
import { COLORES_CAPA } from "./estado.js";

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** Capa visible sobre la foto: lo de otras capas teñido; lo de ninguna, oscurecido. */
function capaVisual(fuente, capas, activa) {
  const { w, h } = fuente;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const im = ctx.createImageData(w, h), d = im.data;
  const act = capas[activa] && capas[activa].m.length === w * h ? capas[activa].m : null;
  const otras = capas.map((cp, i) => ({ m: cp.m, i, col: rgb(COLORES_CAPA[i % COLORES_CAPA.length]) }))
    .filter(o => o.i !== activa && capas[o.i].fuente === (capas[activa] ? capas[activa].fuente : 0) && o.m.length === w * h);
  for (let i = 0; i < w * h; i++) {
    if (act && act[i]) continue;
    let pintado = false;
    for (const o of otras) {
      if (o.m[i]) { d[i * 4] = o.col[0]; d[i * 4 + 1] = o.col[1]; d[i * 4 + 2] = o.col[2]; d[i * 4 + 3] = 120; pintado = true; break; }
    }
    if (!pintado) { d[i * 4] = 28; d[i * 4 + 1] = 18; d[i * 4 + 2] = 10; d[i * 4 + 3] = 150; }
  }
  ctx.putImageData(im, 0, 0);
  return c;
}

/** Borde (contorno) de la capa activa, para ver bien dónde termina. */
function bordeVisual(fuente, m, color) {
  const { w, h } = fuente;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const im = ctx.createImageData(w, h), d = im.data;
  const [r, g, b] = rgb(color);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!m[i]) continue;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !m[i - 1] || !m[i + 1] || !m[i - w] || !m[i + w]) {
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return c;
}

/**
 * props: fuente, capas, activa, herr { tipo, modo, tol, grosor },
 *        onAplicar(parte, valor)  (parte = máscara; valor 1 agrega, 0 quita)
 */
export default function LienzoRecorte({ fuente, capas, activa, herr, onAplicar, vistaRef }) {
  const cont = useRef(null), cv = useRef(null);
  const v = useRef({ zoom: 1, px: 0, py: 0, raton: null, lazo: [], arrastre: null, trazo: null, espacio: false });
  const capa = capas[activa];
  const color = COLORES_CAPA[activa % COLORES_CAPA.length];

  const claveCapas = capas.map(c => c.id + ":" + c.ver).join(",");
  const visual = useMemo(() => capa ? capaVisual(fuente, capas, activa) : null, [fuente, claveCapas, activa]);
  const borde = useMemo(() => capa ? bordeVisual(fuente, capa.m, color) : null, [fuente, capa && capa.m, color]);
  const props = useRef({});
  props.current = { fuente, herr, onAplicar, visual, borde, color };

  const geo = () => {
    const c = cv.current, f = props.current.fuente;
    const cw = c.width, ch = c.height, s0 = Math.min(cw / f.w, ch / f.h) * 0.94;
    const s = s0 * v.current.zoom;
    return { s, ox: (cw - f.w * s) / 2 + v.current.px, oy: (ch - f.h * s) / 2 + v.current.py };
  };
  const aImagen = (e) => {
    const r = cv.current.getBoundingClientRect(), dpr = cv.current.width / r.width;
    const g = geo();
    return [((e.clientX - r.left) * dpr - g.ox) / g.s, ((e.clientY - r.top) * dpr - g.oy) / g.s];
  };

  const pintar = () => {
    const c = cv.current;
    if (!c) return;
    const { fuente: f, visual: vis, borde: bor, herr: h, color: col } = props.current;
    const ctx = c.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#e8dfd3"; ctx.fillRect(0, 0, c.width, c.height);
    const { s, ox, oy } = geo();
    // Damero bajo la foto (por si tiene transparencias).
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, f.w * s, f.h * s); ctx.clip();
    ctx.fillStyle = "#fff"; ctx.fillRect(ox, oy, f.w * s, f.h * s);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(f.trabajo, ox, oy, f.w * s, f.h * s);
    ctx.imageSmoothingEnabled = s < 1.5;
    if (vis) ctx.drawImage(vis, ox, oy, f.w * s, f.h * s);
    if (bor) ctx.drawImage(bor, ox, oy, f.w * s, f.h * s);
    ctx.restore();
    ctx.strokeStyle = "rgba(60,40,25,.35)"; ctx.lineWidth = 1;
    ctx.strokeRect(ox - 0.5, oy - 0.5, f.w * s + 1, f.h * s + 1);
    const P = ([x, y]) => [ox + x * s, oy + y * s];
    const st = v.current;
    // Lazo en curso.
    if (st.lazo.length) {
      ctx.save();
      ctx.strokeStyle = h.modo === "quitar" ? "#d23c2a" : col;
      ctx.lineWidth = 2 * (window.devicePixelRatio || 1);
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      st.lazo.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      if (st.raton && !st.arrastre) { const [x, y] = P(st.raton); ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fff";
      const [x0, y0] = P(st.lazo[0]);
      ctx.beginPath(); ctx.arc(x0, y0, 5 * (window.devicePixelRatio || 1), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Trazo de pincel en curso.
    if (st.trazo && st.trazo.length) {
      ctx.save();
      ctx.strokeStyle = h.tipo === "borrador" ? "rgba(210,60,42,.55)" : "rgba(224,120,47,.55)";
      ctx.lineWidth = h.grosor * s; ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      st.trazo.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      if (st.trazo.length === 1) { const [x, y] = P(st.trazo[0]); ctx.lineTo(x + 0.1, y); }
      ctx.stroke();
      ctx.restore();
    }
    // Círculo del pincel bajo el ratón.
    if (st.raton && (h.tipo === "pincel" || h.tipo === "borrador")) {
      const [x, y] = P(st.raton);
      ctx.save();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, h.grosor * s / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#2a1d14"; ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  };
  const pedir = useRef(0);
  const repintar = () => { if (pedir.current) return; pedir.current = requestAnimationFrame(() => { pedir.current = 0; pintar(); }); };

  // Tamaño del lienzo = tamaño de la caja.
  useEffect(() => {
    const ajustar = () => {
      const c = cv.current, b = cont.current;
      if (!c || !b) return;
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.max(10, Math.round(b.clientWidth * dpr));
      c.height = Math.max(10, Math.round(b.clientHeight * dpr));
      pintar();
    };
    const ro = new ResizeObserver(ajustar);
    ro.observe(cont.current);
    ajustar();
    return () => { ro.disconnect(); cancelAnimationFrame(pedir.current); };
  }, []);

  useEffect(() => { repintar(); });
  useEffect(() => { v.current.zoom = 1; v.current.px = 0; v.current.py = 0; v.current.lazo = []; repintar(); }, [fuente]);
  useEffect(() => { v.current.lazo = []; v.current.trazo = null; repintar(); }, [herr.tipo, activa]);

  // Acciones expuestas (ajustar a la vista).
  if (vistaRef) vistaRef.current = { ajustar: () => { v.current.zoom = 1; v.current.px = 0; v.current.py = 0; repintar(); } };

  const cerrarLazo = () => {
    const st = v.current, { fuente: f, herr: h, onAplicar: ap } = props.current;
    if (st.lazo.length >= 3) ap(M.poligono(f.w, f.h, st.lazo), h.modo === "quitar" ? 0 : 1);
    st.lazo = [];
    repintar();
  };

  // Teclado: Esc cancela el lazo, Enter lo cierra, espacio = mover.
  useEffect(() => {
    const abajo = (e) => {
      if (/input|textarea|select/i.test((e.target && e.target.tagName) || "")) return;
      if (e.key === "Escape") { v.current.lazo = []; v.current.trazo = null; repintar(); }
      if (e.key === "Enter") cerrarLazo();
      if (e.code === "Space") { v.current.espacio = true; e.preventDefault(); }
    };
    const arriba = (e) => { if (e.code === "Space") v.current.espacio = false; };
    window.addEventListener("keydown", abajo);
    window.addEventListener("keyup", arriba);
    return () => { window.removeEventListener("keydown", abajo); window.removeEventListener("keyup", arriba); };
  }, []);

  const modoReal = (e) => {
    const m = props.current.herr.modo;
    return e.altKey ? (m === "quitar" ? "agregar" : "quitar") : m;
  };

  const down = (e) => {
    const st = v.current, h = props.current.herr;
    cv.current.setPointerCapture(e.pointerId);
    const p = aImagen(e);
    st.raton = p;
    if (e.button === 1 || e.button === 2 || h.tipo === "mover" || st.espacio) {
      st.arrastre = { tipo: "mover", x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button !== 0) return;
    const f = props.current.fuente;
    if (h.tipo === "varita") {
      if (p[0] < 0 || p[1] < 0 || p[0] >= f.w || p[1] >= f.h) return;
      props.current.onAplicar(M.varita(f.px, f.w, f.h, p[0], p[1], h.tol), modoReal(e) === "quitar" ? 0 : 1);
    } else if (h.tipo === "lazo") {
      st.arrastre = { tipo: "lazo", x: e.clientX, y: e.clientY, libre: false, modo: modoReal(e) };
    } else if (h.tipo === "pincel" || h.tipo === "borrador") {
      st.arrastre = { tipo: "trazo" };
      st.trazo = [p];
      repintar();
    }
  };
  const move = (e) => {
    const st = v.current, a = st.arrastre;
    const p = aImagen(e);
    st.raton = p;
    if (a && a.tipo === "mover") {
      const dpr = cv.current.width / cv.current.getBoundingClientRect().width;
      st.px += (e.clientX - a.x) * dpr; st.py += (e.clientY - a.y) * dpr;
      a.x = e.clientX; a.y = e.clientY;
    } else if (a && a.tipo === "lazo") {
      if (!a.libre && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) {
        a.libre = true;
        if (!st.lazo.length) st.lazo = [aImagen({ clientX: a.x, clientY: a.y })];
      }
      if (a.libre) st.lazo.push(p);
    } else if (a && a.tipo === "trazo") {
      st.trazo.push(p);
    }
    repintar();
  };
  const up = (e) => {
    const st = v.current, a = st.arrastre, { fuente: f, herr: h, onAplicar: ap } = props.current;
    st.arrastre = null;
    if (!a) return;
    if (a.tipo === "lazo") {
      const p = aImagen(e);
      if (a.libre) {
        if (st.lazo.length >= 3) ap(M.poligono(f.w, f.h, st.lazo), a.modo === "quitar" ? 0 : 1);
        st.lazo = [];
      } else {
        // Clic: agrega un punto; cerca del primero (o doble clic), cierra.
        const g = geo();
        if (st.lazo.length >= 3) {
          const [x0, y0] = st.lazo[0];
          const d = Math.hypot((p[0] - x0) * g.s, (p[1] - y0) * g.s) / (window.devicePixelRatio || 1);
          if (d < 10) { cerrarLazo(); return; }
        }
        st.lazo.push(p);
      }
    } else if (a.tipo === "trazo") {
      if (st.trazo && st.trazo.length) ap(M.trazo(f.w, f.h, st.trazo, h.grosor), h.tipo === "borrador" ? 0 : 1);
      st.trazo = null;
    }
    repintar();
  };
  const salir = () => { v.current.raton = null; repintar(); };
  const rueda = (e) => {
    e.preventDefault();
    const st = v.current, c = cv.current;
    const r = c.getBoundingClientRect(), dpr = c.width / r.width;
    const mx = (e.clientX - r.left) * dpr, my = (e.clientY - r.top) * dpr;
    const g0 = geo();
    const ix = (mx - g0.ox) / g0.s, iy = (my - g0.oy) / g0.s;
    st.zoom = Math.max(0.4, Math.min(12, st.zoom * (e.deltaY > 0 ? 1 / 1.15 : 1.15)));
    const g1 = geo();
    st.px += mx - (g1.ox + ix * g1.s); st.py += my - (g1.oy + iy * g1.s);
    repintar();
  };
  useEffect(() => {
    const c = cv.current;
    c.addEventListener("wheel", rueda, { passive: false });
    return () => c.removeEventListener("wheel", rueda);
  }, []);

  const cursor = herr.tipo === "mover" ? "grab" : herr.tipo === "pincel" || herr.tipo === "borrador" ? "none" : "crosshair";
  return html`
    <div ref=${cont} style="position:absolute;inset:0;">
      <canvas ref=${cv} style=${"display:block;width:100%;height:100%;touch-action:none;cursor:" + cursor + ";"}
        onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} onPointerLeave=${salir}
        onDblClick=${(e) => { if (props.current.herr.tipo === "lazo") { v.current.lazo.pop(); cerrarLazo(); } }}
        onContextMenu=${(e) => e.preventDefault()}/>
    </div>`;
}
