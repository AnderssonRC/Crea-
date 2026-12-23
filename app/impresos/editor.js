// editor.js — editor de la Mesa de impresos creativos (cómic y diagramas).
//
// Diseñar tiene todo a la vista: páginas a la izquierda, la hoja ya armada en el
// centro (con botones junto a lo elegido), los recortables que se van a imprimir
// abajo y el panel a la derecha. La otra pestaña son las hojas para imprimir. Se guarda en Firestore como
// artefacto de la mesa «impresos», tipo «comic» o «diagrama».

import { html, useState, useEffect, useRef, useMemo } from "../lib.js";
import { css, uid, haceCuanto } from "../ui.js";
import { db, doc, getDoc, setDoc } from "../firebase.js";
import { confirmar, avisar, notificar } from "../dialogo.js";
import { HOJAS } from "../hojas3d/popup3d/piezas.js";
import { crearPDF, descargar, nombreArchivo } from "../hojas3d/popup3d/plantilla.js?v=20261218";
import { marcaLista } from "../hojas3d/marca.js?v=20261218";
import { IC } from "../hojas3d/lineas/comun/ui.js?v=20261218";
import { tipoPorId, PALETAS } from "./catalogo.js?v=20261223b";
import { FORMAS, CON_LADO, trazo } from "./formas.js?v=20261223b";
import { PLANTILLAS, BORDES, FONDOS, GALERIA, JUEGOS, geometria, contar, nodoEn, ponerNodo, quitarVineta, dividir, suelto, igual, SONIDO, GLOBO, idNuevo } from "./comic.js?v=20261223b";
import { estadoNuevo, reconfigurar, generar, serializar, deserializar, claseDe, esComic, medidas, area, colorPieza, MAX_PAGINAS, agregarPagina, duplicarPagina, quitarPagina, moverPagina, sitioLibre } from "./estado.js?v=20261223b";
import { pintarBase, pintarSuelto, recorrido, plan, dibujarHoja, foto, fuentesListas } from "./arte.js?v=20261223b";

const MESA = "impresos";
const PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)", FONDO = "oklch(96.6% 0.012 72)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(55% 0.02 58)", CAFE = "oklch(46% 0.1 45)", NARANJA = "oklch(62% 0.17 48)";
const K_PDF = 200 / 25.4, K_PREVIA = 2.6, MAX_NUBE = 850000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

css("v-impresos-editor", `
  .im-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;}
  .im-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:oklch(21% 0.035 42);color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .im-titulo{flex:1;min-width:180px;max-width:480px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;outline:none;}
  .im-titulo:focus{border-color:${NARANJA};} .im-titulo::placeholder{color:oklch(72% 0.03 60);font-weight:600;}
  .im-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;}
  .im-btn:disabled{opacity:.5;cursor:default;}
  .im-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);} .im-osc:hover:not(:disabled){background:oklch(37% 0.055 45);}
  .im-prim{background:${NARANJA};color:oklch(99% 0.005 75);} .im-prim:hover:not(:disabled){background:oklch(57% 0.17 46);}
  .im-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 350px;min-height:0;}
  @media (min-width:961px){.im-cuerpo{flex:none;height:calc(var(--alto-vista,100vh) - 58px);min-height:440px;grid-template-rows:minmax(0,1fr);}}
  @media (max-width:960px){.im-cuerpo{grid-template-columns:1fr;} .im-trabajo{height:74vh;}}
  .im-trabajo{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid ${BORDE};}
  .im-pestanas{display:flex;gap:4px;padding:10px 14px 0;overflow-x:auto;flex:none;}
  .im-pest{border:1px solid transparent;border-bottom:none;background:transparent;border-radius:10px 10px 0 0;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA2};cursor:pointer;white-space:nowrap;}
  .im-pest.on{background:${PAPEL};border-color:${BORDE};color:${TINTA};}
  .im-area{flex:1;background:${PAPEL};border-top:1px solid ${BORDE};min-height:0;display:flex;flex-direction:column;}
  .im-mesa{flex:1;position:relative;min-height:0;overflow:hidden;background:oklch(93.5% 0.014 70);}
  .im-hojabase{position:absolute;box-shadow:0 8px 28px oklch(30% 0.04 50 / 0.2);background:#fff;}
  .im-hojabase canvas,.im-hojabase svg{position:absolute;inset:0;width:100%;height:100%;display:block;}
  .im-hojabase svg{touch-action:none;}
  .im-toca{fill:transparent;stroke:transparent;cursor:pointer;} .im-toca:hover{stroke:oklch(62% 0.17 48 / .6);}
  .im-toca.on{stroke:${NARANJA};} .im-toca.mover{cursor:move;}
  .im-corte{stroke:transparent;fill:none;} .im-corte:hover,.im-corte.on{stroke:oklch(62% 0.17 48 / .45);}
  .im-asa{fill:#fff;stroke:${NARANJA};}
  .im-herr{display:flex;gap:7px;align-items:center;padding:8px 12px;border-bottom:1px solid ${BORDE};flex-wrap:wrap;flex:none;}
  .im-ayuda{font-size:12.5px;color:${TINTA3};font-weight:600;padding:7px 14px;border-top:1px solid ${BORDE};flex:none;}
  .im-panel{overflow-y:auto;background:${PAPEL};min-height:0;}
  .im-sec{padding:15px 18px;border-bottom:1px solid oklch(93% 0.012 65);}
  .im-sec h3{margin:0 0 10px;font-size:14px;font-weight:800;color:${TINTA};}
  .im-nota{font-size:12.5px;color:${TINTA3};font-weight:600;margin:8px 0 0;line-height:1.45;}
  .im-campo{display:block;margin-top:11px;} .im-campo > span{display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;color:${TINTA2};margin-bottom:5px;}
  .im-campo output{font-family:'IBM Plex Mono',monospace;color:${TINTA};}
  .im-txt{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13.5px;color:${TINTA};resize:vertical;}
  .im-txt:focus{outline:none;border-color:${NARANJA};}
  .im-rango{width:100%;accent-color:${NARANJA};margin:0;}
  .im-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;}
  .im-seg button{flex:1;border:none;background:${PAPEL};padding:7px 5px;font:inherit;font-size:12px;font-weight:800;color:${TINTA2};cursor:pointer;} .im-seg button + button{border-left:1px solid ${BORDE};}
  .im-seg button.on{background:oklch(94% 0.05 60);color:${CAFE};}
  .im-fila{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
  .im-hb{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:33px;min-width:33px;padding:0 10px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}
  .im-hb:hover:not(:disabled){background:oklch(96% 0.015 70);} .im-hb:disabled{opacity:.45;cursor:default;} .im-hb.on{background:oklch(94% 0.05 60);border-color:${NARANJA};color:${CAFE};}
  .im-hb.rojo{color:oklch(50% 0.17 25);}
  .im-color{width:38px;height:33px;border:1.5px solid ${BORDE};border-radius:8px;padding:2px;background:${PAPEL};cursor:pointer;}
  .im-muestra{width:24px;height:24px;border-radius:7px;border:1.5px solid oklch(0% 0 0 / .12);cursor:pointer;padding:0;} .im-muestra.on{outline:2.5px solid ${NARANJA};outline-offset:1px;}
  .im-chk{display:flex;gap:8px;align-items:flex-start;margin-top:11px;font-size:13px;font-weight:700;color:${TINTA2};cursor:pointer;line-height:1.4;} .im-chk input{accent-color:${NARANJA};margin-top:3px;}
  .im-plantillas{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;}
  .im-plantilla{border:1.5px solid ${BORDE};border-radius:9px;background:${PAPEL};padding:6px 3px 5px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700;color:${TINTA2};line-height:1.2;} .im-plantilla:hover{border-color:${NARANJA};}
  .im-plantilla svg{display:block;height:50px;margin:0 auto 4px;}
  .im-lado{flex:1;display:flex;min-height:0;}
  .im-centro{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0;}
  .im-paginas{width:112px;flex:none;overflow-y:auto;border-right:1px solid ${BORDE};padding:10px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;}
  .im-pag{border:2px solid ${BORDE};border-radius:8px;background:#fff;padding:3px;cursor:pointer;font:inherit;font-size:11.5px;font-weight:800;color:${TINTA2};display:block;width:100%;box-sizing:border-box;} .im-pag:hover{border-color:oklch(75% 0.09 55);} .im-pag.on{border-color:${NARANJA};color:${CAFE};}
  .im-pag canvas{display:block;width:100%;height:auto;margin-bottom:2px;}
  .im-pagacc{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:4px;} .im-pagacc button{border:none;background:oklch(95% 0.015 70);border-radius:6px;height:26px;padding:0;cursor:pointer;color:${TINTA2};display:flex;align-items:center;justify-content:center;} .im-pagacc button:hover:not(:disabled){background:oklch(90% 0.04 65);} .im-pagacc button:disabled{opacity:.35;cursor:default;}
  .im-mas{border:2px dashed oklch(75% 0.09 55);border-radius:8px;background:none;color:${CAFE};font:inherit;font-size:12px;font-weight:800;padding:10px 4px;cursor:pointer;width:100%;line-height:1.3;flex:none;} .im-mas:hover:not(:disabled){background:oklch(95% 0.04 65);} .im-mas:disabled{opacity:.4;cursor:default;} .im-mas big{display:block;font-size:22px;line-height:1;}
  .im-forma{width:42px;height:36px;padding:0;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;} .im-forma:hover{border-color:${NARANJA};background:oklch(96% 0.03 65);}
  .im-flota{position:absolute;z-index:5;transform:translateX(-50%);display:flex;gap:3px;background:oklch(24% 0.035 42);border-radius:11px;padding:4px;box-shadow:0 8px 22px oklch(20% 0.04 45 / .35);white-space:nowrap;}
  .im-flota button{border:none;background:none;color:oklch(96% 0.01 70);font:inherit;font-size:12.5px;font-weight:800;border-radius:8px;height:32px;padding:0 9px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;} .im-flota button:hover{background:oklch(38% 0.06 45);}
  .im-dock{flex:none;border-top:1px solid ${BORDE};display:flex;align-items:stretch;gap:8px;padding:8px 10px;overflow-x:auto;background:oklch(97.5% 0.01 72);}
  .im-suelto{flex:none;width:92px;border:1.5px solid ${BORDE};border-radius:10px;background:#fff;overflow:hidden;} .im-suelto.on{border-color:${NARANJA};}
  .im-suelto > button{border:none;background:none;padding:4px;cursor:pointer;height:50px;width:100%;display:flex;align-items:center;justify-content:center;}
  .im-cant{display:flex;align-items:center;justify-content:space-between;border-top:1px solid ${BORDE};font-size:12.5px;font-weight:800;color:${TINTA};} .im-cant button{border:none;background:none;font:inherit;font-size:16px;width:30px;height:27px;cursor:pointer;color:${CAFE};} .im-cant button:hover:not(:disabled){background:oklch(94% 0.05 60);}
  .im-dock .im-mas{width:92px;padding:6px 4px;}
  .im-ptabs{position:sticky;top:0;z-index:4;background:${PAPEL};padding:10px 18px;border-bottom:1px solid ${BORDE};}
  .im-chips{display:flex;flex-wrap:wrap;gap:5px;} .im-chips button{border:none;border-radius:8px;background:oklch(95% 0.02 70);color:${TINTA2};font:inherit;font-size:12px;font-weight:800;padding:6px 9px;cursor:pointer;} .im-chips button:hover{background:oklch(91% 0.05 62);}
  .im-grupo{scroll-margin-top:60px;}
  @media (max-width:960px){.im-lado{flex-direction:column;} .im-paginas{width:auto;flex-direction:row;overflow-x:auto;border-right:none;border-bottom:1px solid ${BORDE};} .im-paginas > *{width:84px;flex:none;}}
  .im-galeria{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;} .im-galeria b{position:absolute;right:2px;top:2px;min-width:18px;height:18px;border-radius:6px;background:${CAFE};color:#fff;font-size:11px;line-height:18px;text-align:center;} .im-galeria button{position:relative;border:1.5px solid ${BORDE};border-radius:10px;background:#fff;height:60px;padding:3px;cursor:pointer;display:flex;align-items:center;justify-content:center;} .im-galeria button:hover{border-color:${NARANJA};}
  .im-hojas{flex:1;overflow:auto;padding:18px;display:grid;gap:18px;align-content:start;grid-auto-rows:max-content;background:oklch(95% 0.012 70);}
  .im-hojas figure{margin:0;background:#fff;border-radius:6px;box-shadow:0 4px 14px oklch(30% 0.04 50 / .14);overflow:hidden;} .im-hojas img{display:block;width:100%;height:auto;} .im-hojas figcaption{padding:8px 10px;border-top:1px solid ${BORDE};font-size:12.5px;font-weight:700;color:${TINTA2};}
  .im-raiz button:focus-visible,.im-raiz input:focus-visible{outline:2.5px solid ${NARANJA};outline-offset:2px;}
`);

/* ---------- controles ---------- */

const Seg = ({ op, valor, on }) => html`<div class="im-seg">${op.map(([v, t]) => html`<button key=${String(v)} type="button" aria-pressed=${v === valor} class=${v === valor ? "on" : ""} onClick=${() => on(v)}>${t}</button>`)}</div>`;
const Rango = ({ et, valor, min, max, paso = 1, fmt = (v) => v, on, fin }) => html`<label class="im-campo"><span>${et}<output>${fmt(valor)}</output></span><input type="range" class="im-rango" min=${min} max=${max} step=${paso} value=${valor} onInput=${(ev) => on(+ev.target.value)} onChange=${fin}/></label>`;
const Campo = ({ et, children }) => html`<div class="im-campo"><span>${et}</span>${children}</div>`;
const mm = (v) => (v / 10).toFixed(1).replace(".", ",") + " cm";
const enCampo = (t) => t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
const redondear = (v) => Math.round(v * 2) / 2;

function MiniSuelto({ s, e, w, h }) {
  const ref = useRef(null);
  useEffect(() => {
    let vivo = true;
    const pintar = () => { const c = ref.current; if (!vivo || !c) return; const k = Math.min(w / (s.w + 3), h / (s.h + 3)) * 2; c.width = Math.round((s.w + 3) * k); c.height = Math.round((s.h + 3) * k); c.style.width = c.width / 2 + "px"; const ctx = c.getContext("2d"); ctx.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); pintarSuelto(ctx, s, e); };
    pintar(); fuentesListas.then(pintar);
    return () => { vivo = false; };
  }, [s, e.sinColor, w, h]);
  return html`<canvas ref=${ref}></canvas>`;
}

const MINIS = PLANTILLAS.map(p => ({ ...p, v: geometria(p.crear(), { x: 0, y: 0, w: 60, h: 78 }, 3).vinetas }));

function MiniForma({ f }) {
  const ref = useRef(null);
  useEffect(() => { const c = ref.current, x = c.getContext("2d"); c.width = 60; c.height = 44; x.translate(30, 22); trazo(x, { forma: f, lado: 1, ...(f === "solcara" ? { w: 34, h: 34 } : f === "rayo" || f === "etiqueta" ? { w: 50, h: 22 } : { w: 50, h: 32 }) }); x.fillStyle = "#fbe3c4"; x.fill(); x.lineWidth = 2.6; x.lineJoin = "round"; x.strokeStyle = "#7a4a22"; x.stroke(); }, []);
  return html`<canvas ref=${ref} style="width:30px;height:22px;"></canvas>`;
}
function MiniPagina({ e, pag }) {
  const ref = useRef(null);
  useEffect(() => {
    let vivo = true;
    const pintar = () => { const c = ref.current; if (!vivo || !c) return; const f = foto(e, 260, pag); c.width = f.width; c.height = f.height; c.getContext("2d").drawImage(f, 0, 0); };
    const t = setTimeout(() => fuentesListas.then(pintar), ref.current.dataset.ya ? 250 : 0); ref.current.dataset.ya = "1";
    return () => { vivo = false; clearTimeout(t); };
  }, [e, pag]);
  return html`<canvas ref=${ref}></canvas>`;
}

/* ---------- lienzo de la hoja base ---------- */

function Lienzo({ e, pag, sel, setSel, conectar, onConectar, cambiar, fin, onTexto, onVacio, acciones }) {
  const caja = useRef(null), lienzo = useRef(null), svg = useRef(null), arr = useRef(null);
  const [tam, setTam] = useState({ w: 600, h: 500 }), [ver, setVer] = useState(0);
  const m = medidas(e), esc = Math.max(0.2, Math.min((tam.w - 36) / m.w, (tam.h - 36) / m.h)), w = m.w * esc, h = m.h * esc, u = 1 / esc;
  useEffect(() => { const ro = new ResizeObserver(() => { const r = caja.current.getBoundingClientRect(); setTam({ w: r.width, h: r.height }); }); ro.observe(caja.current); return () => ro.disconnect(); }, []);
  useEffect(() => { let v = true; fuentesListas.then(() => v && setVer(1)); return () => { v = false; }; }, []);
  useEffect(() => {
    const c = lienzo.current, k = esc * Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(m.w * k); c.height = Math.round(m.h * k);
    const ctx = c.getContext("2d"); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, m.w, m.h); pintarBase(ctx, e, { armado: true, pag });
  }, [e, pag, esc, ver]);

  const punto = (ev) => { const r = svg.current.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * m.w, (ev.clientY - r.top) / r.height * m.h]; };
  const tomar = (ev, d) => { ev.stopPropagation(); ev.preventDefault(); svg.current.setPointerCapture(ev.pointerId); arr.current = { ...d, ini: punto(ev), movio: false }; fin(); };
  const mover = (ev) => {
    const d = arr.current; if (!d) return;
    const p = punto(ev), dx = p[0] - d.ini[0], dy = p[1] - d.ini[1];
    if (!d.movio && Math.hypot(dx, dy) < 2 * u * 2) return;
    d.movio = true;
    if (d.k === "mover") cambiar(q => ({ ...q, movido: true, piezas: q.piezas.map(z => (z.id === d.p.id ? { ...z, x: clamp(redondear(d.p.x + dx), 8, m.w - 8), y: clamp(redondear(d.p.y + dy), 8, m.h - 12) } : z)) }), "arr");
    else if (d.k === "tam") {
      const t = -d.p.rot * Math.PI / 180, lx = (p[0] - d.p.x) * Math.cos(t) - (p[1] - d.p.y) * Math.sin(t), ly = (p[0] - d.p.x) * Math.sin(t) + (p[1] - d.p.y) * Math.cos(t);
      cambiar(q => ({ ...q, movido: true, piezas: q.piezas.map(z => (z.id === d.p.id ? { ...z, w: clamp(redondear(Math.abs(lx) * 2), 12, m.w - 20), h: clamp(redondear(Math.abs(ly) * 2), 8, m.h - 30) } : z)) }), "arr");
    } else {
      const c = d.c, col = c.d === "c", v = col ? (p[0] - c.caja.x) / c.caja.w : (p[1] - c.caja.y) / c.caja.h, n = c.nodo;
      let t = n.t, s = n.s;
      if (d.k === "corte") t = v; else { let A = n.t + n.s, B = n.t - n.s; if (d.k === "p") A = v; else B = v; if (Math.abs(A - B) < 0.02) B = A; t = (A + B) / 2; s = (A - B) / 2; }
      s = clamp(s, -0.35, 0.35); const lim = Math.min(0.45, 0.08 + Math.abs(s)); t = clamp(t, lim, 1 - lim);
      cambiar(q => ({ ...q, paginas: q.paginas.map((g, i) => (i === pag ? { ...g, arbol: ponerNodo(g.arbol, c.ruta, x => ({ ...x, t, s })) } : g)) }), "arr");
    }
  };
  const soltar = () => { if (arr.current) { arr.current = null; fin(); } };
  const g = esComic(e) ? geometria(e.paginas[pag].arbol, area(e, pag), e.sep) : null;
  const pts = (P) => P.map(q => q.join(",")).join(" ");
  const suyas = g ? [] : e.piezas.filter(p => p.pag === e.paginas[pag].id), hay = new Set(suyas.map(p => p.id));
  const pieza = sel && sel.k === "pieza" && suyas.find(p => p.id === sel.id);
  // Botones flotantes junto a lo elegido.
  let flota = null;
  if (acciones && !conectar) {
    const v = g && sel && sel.k === "vineta" && g.vinetas.find(z => z.hoja.id === sel.id), ox = (tam.w - w) / 2, oy = (tam.h - h) / 2;
    if (v) flota = { x: ox + (v.caja.x + v.caja.w / 2) * esc, y: oy + (v.caja.y + v.caja.h / 2) * esc - 20 };
    else if (pieza) { const t = pieza.rot * Math.PI / 180, alto = (pieza.w * Math.abs(Math.sin(t)) + pieza.h * Math.abs(Math.cos(t))) / 2, arriba = oy + (pieza.y - alto) * esc - 50; flota = { x: ox + pieza.x * esc, y: arriba > 4 ? arriba : oy + (pieza.y + alto) * esc + 12 }; }
    if (flota) flota.x = clamp(flota.x, 150, Math.max(150, tam.w - 150));
  }
  return html`
    <div class="im-mesa" ref=${caja} onPointerDown=${() => setSel(null)}>
      <div class="im-hojabase" style=${"width:" + w + "px;height:" + h + "px;left:" + (tam.w - w) / 2 + "px;top:" + (tam.h - h) / 2 + "px;"}>
        <canvas ref=${lienzo}></canvas>
        <svg ref=${svg} viewBox=${"0 0 " + m.w + " " + m.h} onPointerMove=${mover} onPointerUp=${soltar} onPointerCancel=${soltar} onDblClick=${(ev) => { if (!g && !conectar && ev.target === ev.currentTarget) onVacio(punto(ev)); }} role="group" aria-label="Hoja base">
          ${g && g.vinetas.map((v, i) => html`<polygon key=${v.hoja.id} class=${"im-toca" + (sel && sel.k === "vineta" && sel.id === v.hoja.id ? " on" : "")} stroke-width=${3 * u} points=${pts(v.poly)} onPointerDown=${(ev) => { ev.stopPropagation(); setSel({ k: "vineta", id: v.hoja.id }); }}><title>Viñeta ${i + 1}</title></polygon>`)}
          ${g && g.cortes.map(c => { const on = sel && sel.k === "corte" && sel.id === c.ruta, md = [(c.p[0] + c.q[0]) / 2, (c.p[1] + c.q[1]) / 2], cur = "cursor:" + (c.d === "c" ? "ew-resize" : "ns-resize"); return html`
            <g key=${"c" + c.ruta}>
              <line class=${"im-corte" + (on ? " on" : "")} style=${cur} stroke-width=${Math.max(e.sep, 12 * u)} x1=${c.p[0]} y1=${c.p[1]} x2=${c.q[0]} y2=${c.q[1]} onPointerDown=${(ev) => { setSel({ k: "corte", id: c.ruta }); tomar(ev, { k: "corte", c }); }}><title>Arrastra para cambiar el tamaño de las viñetas</title></line>
              <circle class="im-asa" style=${cur + ";pointer-events:none"} cx=${md[0]} cy=${md[1]} r=${(on ? 6 : 4) * u} stroke-width=${2 * u}/>
              ${on && ["p", "q"].map(k => html`<rect key=${k} class="im-asa" style=${cur} x=${c[k][0] - 6 * u} y=${c[k][1] - 6 * u} width=${12 * u} height=${12 * u} stroke-width=${2 * u} onPointerDown=${(ev) => tomar(ev, { k, c })}><title>Arrastra para inclinar</title></rect>`)}
            </g>`; })}
          ${!g && e.lineas.map(l => { const r = hay.has(l.a) && recorrido(e, l); if (!r) return null; const d = "M" + r.p + (r.codo ? "L" + r.codo[0] + "L" + r.codo[1] + "L" + r.q : r.c ? "Q" + r.c + " " + r.q : "L" + r.q); return html`<path key=${l.id} d=${d} class=${"im-corte" + (sel && sel.k === "linea" && sel.id === l.id ? " on" : "")} style="cursor:pointer" stroke-width=${12 * u} onPointerDown=${(ev) => { ev.stopPropagation(); setSel({ k: "linea", id: l.id }); }}><title>Conexión</title></path>`; })}
          ${suyas.map(p => html`<rect key=${p.id} class=${"im-toca mover" + ((pieza && pieza.id === p.id) || conectar === p.id ? " on" : "")} stroke-width=${2 * u} rx="2" x=${-p.w / 2} y=${-p.h / 2} width=${p.w} height=${p.h} transform=${"translate(" + p.x + " " + p.y + ") rotate(" + p.rot + ")"}
            onPointerDown=${(ev) => { if (conectar) { ev.stopPropagation(); onConectar(p.id); return; } setSel({ k: "pieza", id: p.id }); tomar(ev, { k: "mover", p }); }} onDblClick=${onTexto}><title>${p.rotulo || "Pieza"}</title></rect>`)}
          ${pieza && !conectar && html`<g transform=${"translate(" + pieza.x + " " + pieza.y + ") rotate(" + pieza.rot + ")"}><rect class="im-asa" style="cursor:nwse-resize" x=${pieza.w / 2 - 6 * u} y=${pieza.h / 2 - 6 * u} width=${12 * u} height=${12 * u} stroke-width=${2 * u} onPointerDown=${(ev) => tomar(ev, { k: "tam", p: pieza })}><title>Cambiar tamaño</title></rect></g>`}
        </svg>
      </div>
      ${flota && html`<div class="im-flota" style=${"left:" + flota.x + "px;top:" + flota.y + "px;"} onPointerDown=${(ev) => ev.stopPropagation()}>${acciones}</div>`}
    </div>`;
}

/* ---------- hojas para imprimir ---------- */

function Hojas({ e, P }) {
  const [urls, setUrls] = useState(null), [grandes, setGrandes] = useState(false);
  useEffect(() => {
    let vivo = true; setUrls(null);
    const t = setTimeout(async () => {
      await Promise.all([marcaLista, fuentesListas]);
      const out = [];
      for (let i = 0; i < P.hojas.length && vivo; i++) { out.push(dibujarHoja(e, P, i, K_PREVIA).toDataURL("image/jpeg", 0.85)); await new Promise(r => setTimeout(r, 0)); }
      if (vivo) setUrls(out);
    }, 120);
    return () => { vivo = false; clearTimeout(t); };
  }, [e, P]);
  return html`
    <div class="im-herr" style="font-size:13px;font-weight:700;color:${TINTA2};">
      <span style="flex:1;">${P.hojas.length} ${P.hojas.length === 1 ? "hoja" : "hojas"} ${HOJAS[e.hoja].nombre.toLowerCase()}${P.piezas ? " · " + P.piezas + " piezas para recortar" : ""}. Imprime al 100 %.</span>
      <div style="width:180px;"><${Seg} op=${[[false, "Pequeñas"], [true, "Grandes"]]} valor=${grandes} on=${setGrandes}/></div>
    </div>
    ${!urls ? html`<div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Preparando las hojas…</div>`
      : !urls.length ? html`<div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;padding:20px;text-align:center;">No hay nada para imprimir. Activa la hoja base o las instrucciones en el panel.</div>`
      : html`<div class="im-hojas" style=${"grid-template-columns:repeat(auto-fill,minmax(min(100%," + (grandes ? 560 : 270) + "px),1fr));"}>${urls.map((s, i) => html`<figure key=${i}><img src=${s} alt=${"Hoja " + (i + 1) + ": " + P.hojas[i].leyenda}/><figcaption>${i + 1}. ${P.hojas[i].leyenda}</figcaption></figure>`)}</div>`}`;
}

/* ---------- editor ---------- */

export default function EditorImpresos({ sesion, tipoNuevo, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(() => (artefactoId ? null : estadoNuevo(tipoNuevo)));
  const [docId, setDocId] = useState(artefactoId || null), [creado, setCreado] = useState(null);
  const [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(""), [guardadoEn, setGuardadoEn] = useState(0);
  const [pest, setPest] = useState("disenar"), [sel, setSel] = useState(null), [selS, setSelS] = useState(null), [pag, setPag] = useState(0);
  const [conectar, setConectar] = useState(null), [menu, setMenu] = useState(false), [ptab, setPtab] = useState("obj"), [propio, setPropio] = useState("");
  const panelRef = useRef(null), dockRef = useRef(null);
  const pasado = useRef([]), futuro = useRef([]), ultimo = useRef({ clave: "", t: 0 }), campo = useRef(null), menuRef = useRef(null);

  function cambiar(fn, clave = "") {
    setE(prev => {
      const sig = fn(prev); if (sig === prev) return prev;
      const t = Date.now();
      if (!(clave && ultimo.current.clave === clave && t - ultimo.current.t < 1200)) { pasado.current.push(prev); if (pasado.current.length > 80) pasado.current.shift(); futuro.current = []; }
      ultimo.current = { clave, t };
      return sig;
    });
    setSucio(true);
  }
  const fin = () => { ultimo.current = { clave: "", t: 0 }; };
  const paso = (de, a) => { if (!de.current.length) return; const x = de.current.pop(); setE(act => { a.current.push(act); return x; }); setSucio(true); fin(); };
  const deshacer = () => paso(pasado, futuro), rehacer = () => paso(futuro, pasado);
  const pon = (c, clave) => { if (!clave) fin(); cambiar(p => ({ ...p, ...c }), clave); };
  const configurar = (c, clave) => { if (!clave) fin(); cambiar(p => reconfigurar(p, c), clave); };

  useEffect(() => {
    if (!artefactoId) return;
    let vivo = true;
    (async () => {
      try {
        const s = await getDoc(doc(db, "usuarios", uidU, "artefactos", artefactoId));
        if (!vivo) return;
        if (!s.exists()) { await avisar("Puede que se haya eliminado.", "No se encontró este artefacto"); onSalir(); return; }
        const d = s.data(); setE(deserializar(JSON.parse(d.contenido || "{}"))); setCreado(d.creado || null); setGuardadoEn(d.editado || 0);
      } catch (err) { console.error(err); if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir el artefacto"); onSalir(); } }
    })();
    return () => { vivo = false; };
  }, []);
  useEffect(() => { if (!sucio) return; const f = (ev) => { ev.preventDefault(); ev.returnValue = ""; }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [sucio]);
  useEffect(() => { if (!menu) return; const f = (ev) => { if (menuRef.current && !menuRef.current.contains(ev.target)) setMenu(false); }; document.addEventListener("pointerdown", f, true); return () => document.removeEventListener("pointerdown", f, true); }, [menu]);

  const pagina = e ? Math.min(pag, Math.max(0, e.paginas.length - 1)) : 0;
  const pieza = e && sel && sel.k === "pieza" ? e.piezas.find(p => p.id === sel.id) : null;
  const linea = e && sel && sel.k === "linea" ? e.lineas.find(l => l.id === sel.id) : null;
  const vin = e && esComic(e) && sel && sel.k === "vineta" ? geometria(e.paginas[pagina].arbol, area(e, pagina), e.sep).vinetas.find(v => v.hoja.id === sel.id) : null;
  const S = e && e.sueltos.find(s => s.id === selS);
  const pid = e && e.paginas[pagina].id;
  const irPanel = (t) => { setPtab(t); if (panelRef.current) panelRef.current.scrollTop = 0; };
  /** Elegir algo en la hoja abre de una vez sus opciones. */
  const elegir = (s) => { setSel(s); if (s) { setSelS(null); irPanel("obj"); } };
  const comic = !!e && esComic(e);
  const irPagina = (i) => { setPag(i); setSel(null); setConectar(null); };
  const P = useMemo(() => (e ? plan(e) : null), [e]);

  /* piezas y conexiones */
  const modPieza = (c, clave) => { if (!clave) fin(); cambiar(p => ({ ...p, piezas: p.piezas.map(z => (z.id === pieza.id ? { ...z, ...c } : z)) }), clave); };
  const quitarPieza = () => { fin(); cambiar(p => ({ ...p, movido: true, piezas: p.piezas.filter(z => z.id !== pieza.id), lineas: p.lineas.filter(l => l.a !== pieza.id && l.b !== pieza.id) })); setSel(null); };
  const duplicar = () => { const q = { ...pieza, id: idNuevo("x"), x: pieza.x + 8, y: pieza.y + 8, color: colorPieza(e, pieza) }; fin(); cambiar(p => ({ ...p, movido: true, piezas: [...p.piezas, q] })); setSel({ k: "pieza", id: q.id }); };
  const MEDIDA = { rayo: [60, 24], solcara: [60, 60], hoja: [60, 40], etiqueta: [48, 16], estrella: [60, 46] };
  const piezaNueva = (forma, w, h, c, donde) => ({ id: idNuevo("x"), pag: pid, forma, ...donde, w, h, rot: 0, lado: 1, rotulo: "", texto: "", contenido: "renglones", modo: "recortar", c });
  const agregar = (forma, punto = null) => {
    const [w, h] = MEDIDA[forma] || [56, 32], a = area(e), n = e.piezas.filter(p => p.pag === pid).length;
    const donde = punto ? { x: clamp(Math.round(punto[0]), a.x + w / 2, a.x + a.w - w / 2), y: clamp(Math.round(punto[1]), a.y + h / 2, a.y + a.h - h / 2) } : sitioLibre(e, pid, w, h);
    const q = piezaNueva(forma, w, h, n % 6, donde);
    fin(); cambiar(p => ({ ...p, movido: true, piezas: [...p.piezas, q] })); elegir({ k: "pieza", id: q.id });
  };
  /** Otra pieza unida a la elegida. La elegida sigue activa: cada clic suma una rama. */
  const agregarUnida = () => {
    const simple = ["redondo", "rect", "elipse", "nube", "hexagono", "nota", "hoja"].includes(pieza.forma) && pieza.w <= 80 && pieza.h <= 50;
    const forma = simple ? pieza.forma : "redondo", w = simple ? pieza.w : 56, h = simple ? pieza.h : 32, mias = e.lineas.filter(l => l.a === pieza.id);
    const q = { ...piezaNueva(forma, w, h, (pieza.c || 0) + 1 + mias.length, sitioLibre(e, pid, w, h, pieza)) };
    const l = { id: idNuevo("x"), a: pieza.id, b: q.id, estilo: mias.length ? mias[mias.length - 1].estilo : "linea" };
    fin(); cambiar(p => ({ ...p, movido: true, piezas: [...p.piezas, q], lineas: [...p.lineas, l] }));
  };
  const alConectar = (id) => {
    if (conectar === "?") { setConectar(id); return; }
    if (id !== conectar) { const l = { id: idNuevo("x"), a: conectar, b: id, estilo: "flecha" }; fin(); cambiar(p => ({ ...p, movido: true, lineas: [...p.lineas, l] })); elegir({ k: "linea", id: l.id }); }
    setConectar(null);
  };
  const quitarLinea = () => { fin(); cambiar(p => ({ ...p, movido: true, lineas: p.lineas.filter(l => l.id !== linea.id) })); setSel(null); };

  /* cómic */
  const modArbol = (fn, clave) => { if (!clave) fin(); cambiar(p => ({ ...p, paginas: p.paginas.map((g, i) => (i === pagina ? { ...g, arbol: fn(g.arbol) } : g)) }), clave); };
  const modVin = (c, clave) => modArbol(a => ponerNodo(a, vin.ruta, h => ({ ...h, ...c })), clave);
  async function usarPlantilla(p) {
    const usado = JSON.stringify(e.paginas[pagina].arbol).match(/"guia":"[^"]|"narr":"[^"]|"fondo":"(?!blanco)/);
    if (usado && !(await confirmar({ titulo: "¿Cambiar las viñetas de esta página?", mensaje: "Se pierden los fondos, narraciones y guías de esta página. Puedes deshacerlo.", aceptar: "Cambiar" }))) return;
    modArbol(() => p.crear()); setSel(null);
  }
  const masPagina = (blanca) => { fin(); cambiar(p => agregarPagina(p, pagina, blanca)); irPagina(pagina + 1); if (comic) irPanel("obj"); };
  const otraPagina = () => { fin(); cambiar(p => duplicarPagina(p, pagina)); irPagina(pagina + 1); };
  const menosPagina = () => { fin(); cambiar(p => quitarPagina(p, pagina)); irPagina(Math.max(0, pagina - 1)); };
  const correrPagina = (d) => { fin(); cambiar(p => moverPagina(p, pagina, d)); irPagina(pagina + d); };

  /* recortables sueltos */
  /** Un clic suma un recortable; repetirlo sube la cantidad. */
  const agregarSuelto = (x, aparte = false) => {
    fin();
    cambiar(p => {
      const i = aparte ? -1 : p.sueltos.findIndex(s => igual(s, x));
      if (i >= 0) return { ...p, sueltos: p.sueltos.map((s, j) => (j === i ? { ...s, cant: Math.min(40, s.cant + 1) } : s)) };
      return p.sueltos.length >= 80 ? p : { ...p, sueltos: [...p.sueltos, suelto(x)] };
    });
    setTimeout(() => { const d = dockRef.current; if (d) { const i = aparte ? -1 : e.sueltos.findIndex(s => igual(s, x)); d.scrollTo({ left: i >= 0 ? Math.max(0, i * 100 - 100) : d.scrollWidth, behavior: "smooth" }); } }, 60);
  };
  const conTexto = (x) => { const t = propio.trim(); if (!t) return; agregarSuelto({ ...x, texto: x === SONIDO ? t.toUpperCase() : t }); setPropio(""); };
  const editarSuelto = (id) => { setSel(null); setSelS(id); irPanel("rec"); };
  const modS = (id, c, clave) => { if (!clave) fin(); cambiar(p => ({ ...p, sueltos: p.sueltos.map(s => (s.id === id ? { ...s, ...c } : s)) }), clave); };
  const quitarS = (id) => { fin(); cambiar(p => ({ ...p, sueltos: p.sueltos.filter(s => s.id !== id) })); };
  async function juego(j) { if (e.sueltos.length && !(await confirmar({ titulo: "¿Cambiar los recortables?", mensaje: "Se reemplazan los que tienes por el juego «" + j.nombre + "». Puedes deshacerlo.", aceptar: "Cambiar" }))) return; pon({ sueltos: j.crear() }); setSelS(null); }

  useEffect(() => {
    if (!e) return;
    const f = (ev) => {
      if (enCampo(ev.target) || document.querySelector('[role="dialog"],[role="alertdialog"]')) return;
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (mod && k === "z") { ev.preventDefault(); ev.shiftKey ? rehacer() : deshacer(); return; }
      if (mod && k === "y") { ev.preventDefault(); rehacer(); return; }
      if (k === "escape") { setConectar(null); setSel(null); return; }
      if (pest !== "disenar") return;
      if (k === "delete" || k === "backspace") { if (pieza) quitarPieza(); else if (linea) quitarLinea(); else if (vin && vin.ruta) { modArbol(a => quitarVineta(a, vin.ruta)); setSel(null); } else return; ev.preventDefault(); return; }
      if (pieza && mod && k === "d") { ev.preventDefault(); duplicar(); return; }
      const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (d && pieza) { ev.preventDefault(); const n = ev.shiftKey ? 5 : 1; cambiar(p => ({ ...p, movido: true, piezas: p.piezas.map(z => (z.id === pieza.id ? { ...z, x: z.x + d[0] * n, y: z.y + d[1] * n } : z)) }), "flechas"); }
    };
    document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f);
  });

  if (!e) return html`<div class="im-raiz"><div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Abriendo tu impreso…</div></div>`;
  const T = tipoPorId(e.tipo), tituloFinal = () => e.titulo.trim() || T.nombre;

  async function guardar(ev) {
    const ancla = ev.currentTarget; setOcupado("guardar");
    try {
      const contenido = JSON.stringify(serializar(e)), id = docId || uid(), ahora = Date.now();
      if (contenido.length > MAX_NUBE) { await avisar("Este impreso es demasiado grande para la nube. Descarga el archivo de ajustes.", "No se pudo guardar"); return; }
      const mini = foto(e, 340).toDataURL("image/jpeg", 0.75);
      await setDoc(doc(db, "usuarios", uidU, "artefactos", id), { titulo: tituloFinal(), mesa: MESA, tipo: claseDe(e), contenido, miniatura: mini.length <= 100000 ? mini : "", creado: creado || ahora, editado: ahora });
      setDocId(id); setCreado(creado || ahora); setSucio(false); setGuardadoEn(ahora);
      history.replaceState(null, "", "#/" + MESA + "/" + claseDe(e) + "?a=" + encodeURIComponent(id));
      notificar("Guardado en tus artefactos", ancla);
    } catch (err) { console.error(err); notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error"); }
    finally { setOcupado(""); }
  }
  async function pdf(ev) {
    const ancla = ev.currentTarget;
    if (!P.hojas.length) { notificar("Activa la hoja base o las instrucciones", ancla, "info"); return; }
    setOcupado("pdf"); await new Promise(r => setTimeout(r, 40));
    try {
      await Promise.all([marcaLista, fuentesListas]);
      const m = medidas(e), hs = [];
      for (let i = 0; i < P.hojas.length; i++) { const c = dibujarHoja(e, P, i, K_PDF), b = await new Promise(r => c.toBlob(r, "image/jpeg", 0.92)); hs.push({ width: c.width, height: c.height, jpg: new Uint8Array(await b.arrayBuffer()) }); c.width = 0; }
      descargar(crearPDF(hs, { w: m.w / 10, h: m.h / 10 }, tituloFinal()), nombreArchivo(tituloFinal(), ".pdf"));
      notificar("PDF descargado (" + hs.length + (hs.length === 1 ? " hoja)" : " hojas)"), ancla);
    } catch (err) { console.error(err); notificar("No se pudo crear el PDF", ancla, "error"); }
    finally { setOcupado(""); }
  }
  function bajarAjustes() { setMenu(false); descargar(new Blob([JSON.stringify(serializar(e))], { type: "application/json" }), nombreArchivo(tituloFinal(), ".crea.json")); }
  function abrirAjustes() {
    setMenu(false);
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      const a = i.files && i.files[0]; if (!a) return;
      let n; try { n = deserializar(JSON.parse(await a.text())); } catch (err) { avisar(err instanceof SyntaxError ? "El archivo está dañado o no es un archivo de ajustes." : err.message); return; }
      if (sucio && !(await confirmar({ titulo: "¿Reemplazar lo que estás editando?", mensaje: "Puedes deshacerlo.", aceptar: "Abrir archivo" }))) return;
      fin(); cambiar(() => n); setSel(null); setSelS(null); setPag(0);
    };
    i.click();
  }
  async function salir() { if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return; onSalir(); }

  /* ---------- paneles ---------- */
  const muestras = (valor, on) => html`<div class="im-fila"><input type="color" class="im-color" aria-label="Color" value=${valor} onInput=${(ev) => on(ev.target.value, "color")}/>${[...new Set(PALETAS[e.paleta].colores)].map(c => html`<button key=${c} type="button" aria-label=${"Color " + c} class=${"im-muestra" + (c === valor ? " on" : "")} style=${"background:" + c} onClick=${() => on(c)}></button>`)}</div>`;

  const panelPieza = pieza && html`<div class="im-sec"><h3>Pieza</h3>
    <label class="im-campo"><span>Título impreso (pista)</span><input class="im-txt" ref=${campo} maxlength="120" value=${pieza.rotulo} placeholder="p. ej. Causa económica" onInput=${(ev) => modPieza({ rotulo: ev.target.value, propio: true }, "rot" + pieza.id)}/></label>
    <label class="im-campo"><span>Texto ya escrito (opcional)</span><textarea class="im-txt" rows="3" maxlength="600" value=${pieza.texto} placeholder="Vacío: lo escribe el estudiante" onInput=${(ev) => modPieza({ texto: ev.target.value }, "txt" + pieza.id)}></textarea></label>
    ${!pieza.texto && html`<${Campo} et="Espacio para"><${Seg} op=${[["renglones", "Escribir"], ["dibujo", "Dibujar"], ["blanco", "Una palabra"]]} valor=${pieza.contenido} on=${(v) => modPieza({ contenido: v })}/><//>`}
    <${Campo} et="En la impresión"><${Seg} op=${[["recortar", "Se recorta y pega"], ["fijo", "Ya viene pegada"]]} valor=${pieza.modo} on=${(v) => modPieza({ modo: v })}/><//>
    ${pieza.forma !== "piramide" && html`<label class="im-campo"><span>Forma</span><select class="im-txt" value=${pieza.forma} onChange=${(ev) => modPieza({ forma: ev.target.value })}>${FORMAS[pieza.forma] ? "" : html`<option value=${pieza.forma}>${pieza.forma === "cabeza" ? "Cabeza de pez" : "Círculo"}</option>`}${Object.entries(FORMAS).map(([k, n]) => html`<option key=${k} value=${k}>${n}</option>`)}</select></label>`}
    <${Campo} et="Color">${muestras(colorPieza(e, pieza), (c, k) => modPieza({ color: c }, k && "col" + pieza.id))}<//>
    <${Rango} et="Giro" valor=${Math.round(((pieza.rot + 540) % 360) - 180)} min=${-180} max=${180} paso=${5} fmt=${(v) => v + "°"} on=${(v) => modPieza({ rot: v }, "rot°" + pieza.id)} fin=${fin}/>
    <p class="im-nota">Mide ${mm(pieza.w)} × ${mm(pieza.h)}. Arrastra el cuadrito de la esquina para cambiarla.</p>
    <div class="im-fila" style="margin-top:10px;"><button class="im-hb" onClick=${duplicar}>Duplicar</button>${CON_LADO.has(pieza.forma) && html`<button class="im-hb" onClick=${() => modPieza({ lado: -pieza.lado })}>Voltear</button>`}<button class="im-hb rojo" onClick=${quitarPieza}>${IC.borrar} Quitar</button></div></div>`;

  const panelLinea = linea && html`<div class="im-sec"><h3>Conexión</h3><${Seg} op=${[["linea", "Línea"], ["flecha", "Flecha"], ["doble", "Doble"]]} valor=${linea.estilo} on=${(v) => { fin(); cambiar(p => ({ ...p, lineas: p.lineas.map(l => (l.id === linea.id ? { ...l, estilo: v } : l)) })); }}/><div style="height:6px"></div>
    <${Seg} op=${[["arco", "Curva"], ["rama", "Rama"], ["codo", "En ángulo"], ["puntos", "Puntos"]]} valor=${linea.estilo} on=${(v) => { fin(); cambiar(p => ({ ...p, lineas: p.lineas.map(l => (l.id === linea.id ? { ...l, estilo: v } : l)) })); }}/>
    <button class="im-hb rojo" style="margin-top:10px;" onClick=${quitarLinea}>${IC.borrar} Quitar conexión</button></div>`;

  const panelVineta = vin && html`<div class="im-sec"><h3>Viñeta</h3>
    <${Campo} et="Dividir en columnas"><div class="im-fila">${[2, 3, 4].map(n => html`<button key=${n} class="im-hb" onClick=${() => modArbol(a => dividir(a, vin.ruta, "c", n))}>${n}</button>`)}</div><//>
    <${Campo} et="Dividir en filas"><div class="im-fila">${[2, 3, 4].map(n => html`<button key=${n} class="im-hb" onClick=${() => modArbol(a => dividir(a, vin.ruta, "f", n))}>${n}</button>`)}</div><//>
    <${Campo} et="Borde"><select class="im-txt" aria-label="Borde" value=${vin.hoja.borde} onChange=${(ev) => modVin({ borde: ev.target.value })}>${Object.entries(BORDES).map(([k, n]) => html`<option key=${k} value=${k}>${n}</option>`)}</select><//>
    <${Campo} et="Fondo suave"><select class="im-txt" aria-label="Fondo" value=${vin.hoja.fondo} onChange=${(ev) => modVin({ fondo: ev.target.value })}>${Object.entries(FONDOS).map(([k, n]) => html`<option key=${k} value=${k}>${n}</option>`)}</select><//>
    <${Campo} et="Franja de narración"><${Seg} op=${[["", "Ninguna"], ["arriba", "Arriba"], ["abajo", "Abajo"]]} valor=${vin.hoja.narr} on=${(v) => modVin({ narr: v })}/><//>
    <label class="im-campo"><span>Guía para el estudiante</span><textarea class="im-txt" rows="2" maxlength="160" placeholder="p. ej. Presenta a los personajes" value=${vin.hoja.guia} onInput=${(ev) => modVin({ guia: ev.target.value }, "guia" + vin.hoja.id)}></textarea></label>
    <button class="im-hb rojo" style="margin-top:10px;" disabled=${!vin.ruta} onClick=${() => { modArbol(a => quitarVineta(a, vin.ruta)); setSel(null); }}>${IC.borrar} Quitar viñeta</button></div>`;

  const corte = comic && sel && sel.k === "corte" ? nodoEn(e.paginas[pagina].arbol, sel.id) : null;
  const panelCorte = corte && corte.d && html`<div class="im-sec"><h3>Separación entre viñetas</h3><div class="im-fila"><button class="im-hb" onClick=${() => modArbol(a => ponerNodo(a, sel.id, x => ({ ...x, s: 0 })))}>Enderezar</button><button class="im-hb" onClick=${() => modArbol(a => ponerNodo(a, sel.id, x => ({ ...x, t: contar(x.a) / contar(x), s: 0 })))}>Repartir igual</button></div><p class="im-nota">Arrastra la línea para cambiar los tamaños y los cuadritos de las puntas para inclinarla.</p></div>`;

  const panelComic = comic && html`<div class="im-sec"><h3>Viñetas de la página ${pagina + 1}</h3>
    <div class="im-plantillas">${MINIS.map(p => html`<button key=${p.id} class="im-plantilla" onClick=${() => usarPlantilla(p)}><svg viewBox="-1 -1 62 80" aria-hidden="true">${p.v.map((v, i) => html`<polygon key=${i} points=${v.poly.map(q => q.join(",")).join(" ")} fill="oklch(95% 0.04 70)" stroke="oklch(40% 0.06 45)" stroke-width="1.6"/>`)}</svg>${p.nombre}</button>`)}</div>
    <${Rango} et="Espacio entre viñetas" valor=${e.sep} min=${0} max=${12} paso=${0.5} fmt=${(v) => String(v).replace(".", ",") + " mm"} on=${(v) => pon({ sep: v }, "sep")} fin=${fin}/>
    <${Rango} et="Grosor del borde" valor=${e.grosor} min=${0.3} max=${2.5} paso=${0.1} fmt=${(v) => String(v).replace(".", ",") + " mm"} on=${(v) => pon({ grosor: v }, "grosor")} fin=${fin}/>
    <label class="im-chk"><input type="checkbox" checked=${e.recortarVinetas} onChange=${(ev) => pon({ recortarVinetas: ev.target.checked })}/><span>Recortar también las viñetas: se dibujan aparte y se pegan en su lugar</span></label></div>`;

  const panelDiagrama = !comic && html`<div class="im-sec"><h3>${T.nombre}</h3>
    ${T.n && html`<${Rango} et=${T.que} valor=${e.n} min=${T.n[0]} max=${T.n[1]} paso=${T.paso || 1} on=${(v) => { if (v !== e.n) { configurar({ n: v }, "n"); setSel(null); } }} fin=${fin}/>`}
    ${!comic && html`<${Campo} et="Colores"><div class="im-fila">${Object.entries(PALETAS).map(([k, p]) => html`<button key=${k} class=${"im-hb" + (k === e.paleta ? " on" : "")} title=${p.nombre} aria-label=${"Colores " + p.nombre} onClick=${() => { fin(); cambiar(q => ({ ...q, paleta: k, piezas: q.piezas.map(({ color, ...z }) => z) })); }}><span style="display:flex;border-radius:4px;overflow:hidden;">${p.colores.slice(0, 4).map(c => html`<i key=${c} style=${"width:9px;height:16px;background:" + c}></i>`)}</span></button>`)}</div><//>`}
    <p class="im-nota">Doble clic en un espacio vacío agrega una tarjeta. Con una pieza elegida, «+ Unida» le suma una rama.</p>
    ${e.movido && e.tipo !== "libre" && html`<button class="im-hb" style="margin-top:12px;" onClick=${() => { fin(); cambiar(p => generar(p)); setSel(null); }}>Volver a ordenar las piezas</button>`}</div>`;

  const panelHoja = html`<div class="im-sec"><h3>Hoja</h3>
    ${!comic && html`<${Campo} et="En la hoja base, cada lugar muestra"><${Seg} op=${[["nombres", "Pista"], ["contornos", "Solo contorno"], ["nada", "Nada"]]} valor=${e.pistas} on=${(v) => pon({ pistas: v })}/><//>
      <p class="im-nota">${e.pistas === "nombres" ? "El estudiante ve qué va en cada lugar." : e.pistas === "contornos" ? "Ve la forma del lugar, pero decide qué pegar." : "Reto mayor: organiza las piezas por su cuenta."}</p>
      <${Rango} et="Altura de los renglones" valor=${e.renglon} min=${5} max=${12} paso=${0.5} fmt=${(v) => String(v).replace(".", ",") + " mm"} on=${(v) => pon({ renglon: v }, "ren")} fin=${fin}/>`}
    <${Campo} et="Papel"><${Seg} op=${Object.entries(HOJAS).map(([k, h]) => [k, h.nombre])} valor=${e.hoja} on=${(v) => configurar({ hoja: v })}/><//>
    <${Campo} et="Orientación"><${Seg} op=${[["v", "Vertical"], ["h", "Horizontal"]]} valor=${e.giro} on=${(v) => configurar({ giro: v })}/><//>
    <label class="im-chk"><input type="checkbox" checked=${e.sinColor} onChange=${(ev) => pon({ sinColor: ev.target.checked })}/><span>Sin color, para colorear a mano</span></label>
    <label class="im-chk"><input type="checkbox" checked=${e.datos} onChange=${(ev) => configurar({ datos: ev.target.checked })}/><span>Espacio para nombre, curso y fecha</span></label>
    <label class="im-chk"><input type="checkbox" checked=${e.instrucciones} onChange=${(ev) => pon({ instrucciones: ev.target.checked })}/><span>Hoja de instrucciones para el estudiante</span></label>
    ${!comic && html`<label class="im-chk"><input type="checkbox" checked=${e.base} onChange=${(ev) => pon({ base: ev.target.checked })}/><span>Hoja base para pegar. Sin ella, se arma en el cuaderno o en una cartelera</span></label>`}</div>`;

  const panelSuelto = S && html`<div class="im-sec"><h3 style="display:flex;align-items:center;">Recortable elegido<span style="flex:1"></span><button class="im-hb" onClick=${() => setSelS(null)}>Listo</button></h3>
    ${S.clase !== "simbolo" && html`<label class="im-campo"><span>${S.clase === "ono" ? "Sonido" : "Texto"}</span><input class="im-txt" maxlength="200" value=${S.texto} placeholder="Vacío: lo escribe el estudiante" onInput=${(ev) => modS(S.id, { texto: ev.target.value }, "s" + S.id)}/></label>`}
    <${Rango} et="Tamaño" valor=${Math.round(S.w)} min=${12} max=${150} fmt=${mm} on=${(v) => modS(S.id, { w: v, h: clamp(S.h * v / S.w, 6, 160) }, "t" + S.id)} fin=${fin}/>
    ${S.forma !== "suelta" && html`<${Campo} et="Fondo">${muestras(S.color, (c, k) => modS(S.id, { color: c }, k && "c" + S.id))}<//>`}
    ${S.clase === "ono" && html`<${Campo} et="Letras">${muestras(S.tinta || "#e02b20", (c, k) => modS(S.id, { tinta: c }, k && "l" + S.id))}<//>`}
    <div class="im-fila" style="margin-top:11px;">${CON_LADO.has(S.forma) && html`<button class="im-hb" onClick=${() => modS(S.id, { lado: -S.lado })}>Voltear</button>`}<button class="im-hb" onClick=${() => agregarSuelto(S, true)}>Duplicar</button><button class="im-hb rojo" onClick=${() => quitarS(S.id)}>${IC.borrar} Quitar</button></div></div>`;

  const grupos = comic || e.tipo === "libre" ? GALERIA : GALERIA.slice().reverse();
  const usados = (x) => e.sueltos.reduce((a, s) => a + (igual(s, x) ? s.cant : 0), 0);
  const panelGaleria = html`<div class="im-sec">
      <label class="im-campo" style="margin-top:0;"><span>Escribe el tuyo</span><input class="im-txt" maxlength="80" value=${propio} placeholder="p. ej. ¡CATAPLUM! o ¡Tierra a la vista!" onInput=${(ev) => setPropio(ev.target.value)} onKeyDown=${(ev) => { if (ev.key === "Enter") conTexto(GLOBO); }}/></label>
      <div class="im-fila" style="margin-top:8px;"><button class="im-hb" disabled=${!propio.trim()} onClick=${() => conTexto(GLOBO)}>+ Globo</button><button class="im-hb" disabled=${!propio.trim()} onClick=${() => conTexto(SONIDO)}>+ Sonido</button></div>
      ${comic && html`<${Campo} et="Cambiar todo por un juego listo"><div class="im-chips">${JUEGOS.map(j => html`<button key=${j.id} onClick=${() => juego(j)}>${j.nombre}</button>`)}</div><//>`}
      <${Campo} et="Ir a"><div class="im-chips">${grupos.map(g => html`<button key=${g.id} onClick=${() => { const el = document.getElementById("im-g-" + g.id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }}>${g.nombre}</button>`)}</div><//></div>
    ${grupos.map(g => html`<div key=${g.id} id=${"im-g-" + g.id} class="im-sec im-grupo"><h3>${g.nombre}</h3><div class="im-galeria">${g.items.map((x, i) => { const n = usados(x); return html`<button key=${i} title="Agregar uno" aria-label=${"Agregar " + (x.texto || x.forma)} onClick=${() => agregarSuelto(x)}><${MiniSuelto} s=${x} e=${e} w=${64} h=${50}/>${n > 0 && html`<b>${n}</b>`}</button>`; })}</div></div>`)}`;

  /* botones junto a lo elegido */
  const acciones = vin ? html`<button onClick=${() => { modArbol(a => dividir(a, vin.ruta, "c", 2)); }} title="Partir en dos columnas">◫ Columnas</button><button onClick=${() => modArbol(a => dividir(a, vin.ruta, "f", 2))} title="Partir en dos filas">⊟ Filas</button>${vin.ruta && html`<button onClick=${() => { modArbol(a => quitarVineta(a, vin.ruta)); setSel(null); }} title="Quitar viñeta (Supr)" aria-label="Quitar viñeta">${IC.borrar}</button>`}`
    : pieza ? html`<button onClick=${agregarUnida} title="Agregar otra pieza unida a esta">+ Unida</button><button onClick=${() => setConectar(pieza.id)} title="Unir con otra pieza que ya existe">Conectar</button><button onClick=${duplicar} title="Duplicar (Ctrl+D)">Duplicar</button><button onClick=${quitarPieza} title="Quitar (Supr)" aria-label="Quitar pieza">${IC.borrar}</button>` : null;

  const tiraPaginas = html`<div class="im-paginas" role="group" aria-label="Páginas">
    ${e.paginas.map((g, i) => html`<div key=${g.id}><button class=${"im-pag" + (i === pagina ? " on" : "")} aria-pressed=${i === pagina} onClick=${() => irPagina(i)}><${MiniPagina} e=${e} pag=${i}/>Página ${i + 1}</button>
      ${i === pagina && html`<div class="im-pagacc"><button title="Duplicar página" aria-label="Duplicar página" disabled=${e.paginas.length >= MAX_PAGINAS} onClick=${otraPagina}>⧉</button><button title="Subir" aria-label="Mover antes" disabled=${!i} onClick=${() => correrPagina(-1)}>${IC.arriba}</button><button title="Bajar" aria-label="Mover después" disabled=${i === e.paginas.length - 1} onClick=${() => correrPagina(1)}>${IC.abajo}</button><button title="Quitar página" aria-label="Quitar página" disabled=${e.paginas.length < 2} onClick=${menosPagina}>${IC.borrar}</button></div>`}</div>`)}
    <button class="im-mas" disabled=${e.paginas.length >= MAX_PAGINAS} onClick=${() => masPagina(false)}><big>+</big>Página</button>
    ${!comic && e.tipo !== "libre" && html`<button class="im-mas" disabled=${e.paginas.length >= MAX_PAGINAS} onClick=${() => masPagina(true)}><big>+</big>En blanco</button>`}
  </div>`;

  const dock = html`<div class="im-dock" ref=${dockRef} role="group" aria-label="Recortables que se imprimen">
    ${ptab !== "rec" && html`<button class="im-mas" onClick=${() => { setSelS(null); irPanel("rec"); }}><big>+</big>Recortables</button>`}
    ${e.sueltos.map(s => html`<div key=${s.id} class=${"im-suelto" + (s.id === selS ? " on" : "")}><button title="Editar" aria-label=${"Editar " + (s.texto || s.forma)} onClick=${() => editarSuelto(s.id)}><${MiniSuelto} s=${s} e=${e} w=${80} h=${42}/></button><div class="im-cant"><button aria-label="Uno menos" onClick=${() => (s.cant > 1 ? modS(s.id, { cant: s.cant - 1 }) : quitarS(s.id))}>−</button>${s.cant}<button aria-label="Uno más" disabled=${s.cant >= 40} onClick=${() => modS(s.id, { cant: s.cant + 1 })}>+</button></div></div>`)}
    ${ptab === "rec" && !e.sueltos.length && html`<span style="align-self:center;font-size:12.5px;font-weight:700;color:${TINTA3};">Toca los recortables del panel para sumarlos a la impresión.</span>`}
  </div>`;

  return html`
<div class="im-raiz">
  <div class="im-barra">
    <button class="im-btn im-osc" onClick=${salir}>${IC.volver} Mesa</button>
    <input class="im-titulo" aria-label="Título" maxlength="120" value=${e.titulo} placeholder=${"Título (" + T.nombre + ")"} onInput=${(ev) => pon({ titulo: ev.target.value }, "titulo")}/>
    <span style="font-size:12px;color:oklch(78% 0.03 60);font-weight:600;">${sucio ? "Cambios sin guardar" : guardadoEn ? "Guardado " + haceCuanto(guardadoEn) : ""}</span>
    <div style="flex:1;"></div>
    <button class="im-btn im-osc" onClick=${deshacer} disabled=${!pasado.current.length} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">${IC.deshacer}</button>
    <button class="im-btn im-osc" onClick=${rehacer} disabled=${!futuro.current.length} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">${IC.rehacer}</button>
    <div style="position:relative;" ref=${menuRef}><button class="im-btn im-osc" onClick=${() => setMenu(!menu)} aria-expanded=${menu} title="Más opciones" aria-label="Más opciones">${IC.ajustes}</button>
      ${menu && html`<div style="position:absolute;right:0;top:44px;width:250px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;padding:8px;box-shadow:0 16px 40px oklch(30% 0.04 50 / .25);display:grid;gap:6px;"><button class="im-hb" onClick=${bajarAjustes}>Descargar archivo de ajustes</button><button class="im-hb" onClick=${abrirAjustes}>Abrir archivo de ajustes…</button></div>`}</div>
    <button class="im-btn im-osc" onClick=${guardar} disabled=${!!ocupado}>${IC.guardar} ${ocupado === "guardar" ? "Guardando…" : "Guardar"}</button>
    <button class="im-btn im-prim" onClick=${pdf} disabled=${!!ocupado}>${IC.pdf} ${ocupado === "pdf" ? "Creando PDF…" : "Descargar PDF"}</button>
  </div>
  <div class="im-cuerpo">
    <section class="im-trabajo">
      <div class="im-pestanas">${[["disenar", "Diseñar"], ["hojas", "Hojas para imprimir (" + P.hojas.length + ")"]].map(([k, t]) => html`<button key=${k} class=${"im-pest" + (pest === k ? " on" : "")} aria-pressed=${pest === k} onClick=${() => { setPest(k); setConectar(null); }}>${t}</button>`)}</div>
      <div class="im-area">
        ${pest === "disenar" && html`<div class="im-lado">${tiraPaginas}<div class="im-centro">
          ${!comic && html`<div class="im-herr"><span style="font-size:12.5px;font-weight:800;color:${TINTA2};">Agregar</span>${Object.entries(FORMAS).map(([k, n]) => html`<button key=${k} class="im-forma" title=${n} aria-label=${"Agregar " + n} onClick=${() => agregar(k)}><${MiniForma} f=${k}/></button>`)}
            <button class=${"im-hb" + (conectar ? " on" : "")} aria-pressed=${!!conectar} onClick=${() => { setConectar(conectar ? null : pieza ? pieza.id : "?"); }}>Conectar</button>${conectar && html`<span role="status" style="font-size:12.5px;font-weight:700;color:${CAFE};">${conectar === "?" ? "Toca la primera pieza" : "Toca la pieza de destino"}</span>`}</div>`}
          <${Lienzo} e=${e} pag=${pagina} sel=${sel} setSel=${elegir} conectar=${conectar} onConectar=${alConectar} cambiar=${cambiar} fin=${fin} onTexto=${() => campo.current && campo.current.focus()} onVacio=${(p) => agregar("redondo", p)} acciones=${acciones}/>
          ${dock}
        </div></div>`}
        ${pest === "hojas" && html`<${Hojas} e=${e} P=${P}/>`}
      </div>
    </section>
    <aside class="im-panel" ref=${panelRef}>
      ${pest === "hojas" ? panelHoja : html`
        <div class="im-ptabs"><${Seg} op=${[["obj", comic ? "Viñetas" : "Diseño"], ["rec", "Recortables"], ["hoja", "Hoja"]]} valor=${ptab} on=${irPanel}/></div>
        ${ptab === "obj" ? html`${panelPieza}${panelLinea}${panelVineta}${panelCorte}${panelComic}${panelDiagrama}` : ptab === "rec" ? html`${panelSuelto}${panelGaleria}` : panelHoja}`}
    </aside>
  </div>
</div>`;
}
