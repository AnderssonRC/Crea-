// editor.js — «Crear página pop 3D» (mesa Hojas 3D).
//
// El docente sube una foto, la recorta en capas con herramientas manuales,
// elige el mecanismo (A capas paralelas, B pliegue en V, C corte y doblez),
// ve el resultado en 3D y descarga el PDF para recortar. Se guardan solo los
// ajustes (en Firestore y/o en un archivo .crea.json); la foto no se guarda.

import { html, useState, useEffect, useRef, useMemo } from "../../lib.js";
import { css, uid, haceCuanto } from "../../ui.js";
import { db, doc, getDoc, setDoc } from "../../firebase.js";
import { confirmar, avisar, notificar } from "../../dialogo.js";
import * as M from "./mascara.js";
import { HOJAS, CUADERNOS, MECANISMOS, NIVELES, IMPRESION, procesarFigura, procesarFondo, montar, medidasCuaderno, medidasSuelo, medidaPlana, ELEMENTOS, conLeyenda } from "./piezas.js";
import { hojas, totalHojas, crearPDF, descargar, nombreArchivo } from "./plantilla.js?v=20261218";
import * as E from "./estado.js";
import * as Esc from "./escenarios.js";
import LienzoRecorte from "./lienzo.js";

const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
const CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)", NARANJA = "oklch(62% 0.17 48)";
const ROJO = "oklch(50% 0.17 25)", VERDE = "oklch(48% 0.11 150)";

const sv = (d, t = 18) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  volver: sv(html`<path d="M15 18l-6-6 6-6"/>`),
  varita: sv(html`<path d="M4 20L15 9M14 4v3M18 6l-2 2M20 10h-3M9.5 4.5l1 1M18.5 13.5l1 1"/>`),
  lazo: sv(html`<path d="M7 17c-2-1.3-3-3.2-3-5.3C4 7.4 7.6 4 12 4s8 3.4 8 7.7-3.6 7.6-8 7.6c-1.1 0-2.1-.2-3-.5"/><path d="M9 18.5c0 1.4-1 2.5-2.5 2.5"/>`),
  pincel: sv(html`<path d="M14.5 3.5l6 6-8.5 8.5-6-6z"/><path d="M6 12c-2.1 0-3.5 1.7-3.5 3.8V20.5h4.6c2.1 0 3.4-1.5 3.4-3.5"/>`),
  borrador: sv(html`<path d="M8.5 20.5H20M4.6 14.6l9.9-9.9a2 2 0 012.8 0l2.9 2.9a2 2 0 010 2.8L11.3 19.3a2 2 0 01-1.4.6H7.4a2 2 0 01-1.4-.6l-1.4-1.4a2 2 0 010-2.8z"/><path d="M9 10l5 5"/>`),
  mover: sv(html`<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>`),
  deshacer: sv(html`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>`),
  rehacer: sv(html`<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>`),
  foto: sv(html`<path d="M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z"/><path d="M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM20.5 15.5l-5-5L4 19.5"/>`),
  guardar: sv(html`<path d="M5 4h11l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1V4z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>`),
  pdf: sv(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/>`),
  ajustes: sv(html`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`),
  mas: sv(html`<path d="M12 5v14M5 12h14"/>`, 16),
  quitar: sv(html`<path d="M6 6l12 12M18 6L6 18"/>`, 15),
  arriba: sv(html`<path d="M6 15l6-6 6 6"/>`, 15),
  abajo: sv(html`<path d="M6 9l6 6 6-6"/>`, 15),
  play: sv(html`<path d="M7 5l12 7-12 7z"/>`, 16),
  centro: sv(html`<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="2.5"/>`, 16),
  alerta: sv(html`<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>`, 16),
  error: sv(html`<circle cx="12" cy="12" r="9"/><path d="M12 7.5v6M12 16.5h.01"/>`, 16),
  ok: sv(html`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 16)
};
const FOTO_GRANDE = sv(html`<path d="M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z"/><path d="M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM20.5 15.5l-5-5L4 19.5"/>`, 30);

css("v-popup3d", `
  .pp-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;}
  .pp-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:${CAFE_OSC};color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .pp-titulo{flex:1;min-width:180px;max-width:520px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;outline:none;}
  .pp-titulo:focus{border-color:${NARANJA};}
  .pp-titulo::placeholder{color:oklch(68% 0.03 60);font-weight:600;}
  .pp-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;transition:background .15s,opacity .15s;}
  .pp-btn:disabled{opacity:.55;cursor:default;}
  .pp-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);}
  .pp-osc:hover:not(:disabled){background:oklch(36% 0.055 45);}
  .pp-prim{background:${NARANJA};color:oklch(99% 0.005 75);}
  .pp-prim:hover:not(:disabled){background:oklch(57% 0.17 46);}
  .pp-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 350px;min-height:0;}
  @media (min-width:961px){ .pp-cuerpo{flex:none;height:calc(var(--alto-vista,100vh) - 56px);min-height:420px;grid-template-rows:minmax(0,1fr);} }
  @media (max-width:960px){ .pp-cuerpo{grid-template-columns:1fr;} .pp-trabajo{height:72vh;} }
  .pp-trabajo{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid ${BORDE};}
  .pp-pestanas{display:flex;gap:4px;padding:10px 14px 0;background:${FONDO};}
  .pp-pest{border:1px solid transparent;border-bottom:none;background:transparent;border-radius:10px 10px 0 0;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .pp-pest.on{background:${PAPEL};border-color:${BORDE};color:${TINTA};}
  .pp-area{flex:1;position:relative;background:${PAPEL};border-top:1px solid ${BORDE};min-height:0;display:flex;flex-direction:column;}
  .pp-herr{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid ${BORDE};flex-wrap:wrap;background:${PAPEL};}
  .pp-hb{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;min-width:34px;padding:0 9px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}
  .pp-hb:hover:not(:disabled){background:oklch(96% 0.015 70);}
  .pp-hb.on{background:oklch(94% 0.05 60);border-color:${NARANJA};color:${CAFE};}
  .pp-hb:disabled{opacity:.45;cursor:default;}
  .pp-sep{width:1px;height:24px;background:${BORDE};margin:0 3px;}
  .pp-ayuda{font-size:12px;color:${TINTA3};font-weight:600;padding:6px 14px;border-top:1px solid ${BORDE};background:${PAPEL};}
  .pp-panel{overflow-y:auto;background:${PAPEL};min-height:0;}
  .pp-sec{padding:16px 18px;border-bottom:1px solid oklch(93% 0.012 65);}
  .pp-sec h3{margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${TINTA3};}
  .pp-mec{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;padding:10px 11px;border-radius:12px;border:1.5px solid ${BORDE};background:${PAPEL};cursor:pointer;font:inherit;margin-bottom:7px;}
  .pp-mec:hover{border-color:oklch(80% 0.06 60);}
  .pp-mec.on{border-color:${NARANJA};background:oklch(97% 0.025 65);}
  .pp-letra{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex:none;background:oklch(94% 0.03 65);color:${CAFE};}
  .pp-mec.on .pp-letra{background:${NARANJA};color:#fff;}
  .pp-capa{border:1.5px solid ${BORDE};border-radius:12px;padding:9px 11px;margin-bottom:8px;cursor:pointer;background:${PAPEL};}
  .pp-capa.on{border-color:var(--c);box-shadow:0 0 0 3px color-mix(in oklab, var(--c) 18%, transparent);}
  .pp-fila{display:flex;align-items:center;gap:8px;}
  .pp-lbl{font-size:12.5px;font-weight:700;color:${TINTA2};}
  .pp-val{font-family:'IBM Plex Mono',monospace;font-size:12px;font-weight:600;color:${TINTA};min-width:58px;text-align:right;}
  .pp-rango{flex:1;accent-color:${NARANJA};min-width:0;}
  .pp-sel{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13px;color:${TINTA};}
  .pp-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;}
  .pp-seg button{flex:1;border:none;background:${PAPEL};padding:7px 6px;font:inherit;font-size:12px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .pp-seg button + button{border-left:1px solid ${BORDE};}
  .pp-seg button.on{background:oklch(94% 0.05 60);color:${CAFE};}
  .pp-alerta{display:flex;gap:8px;font-size:12.5px;line-height:1.45;font-weight:600;padding:8px 10px;border-radius:10px;margin-top:7px;}
  .pp-mini{border:none;background:none;color:${TINTA3};cursor:pointer;padding:4px;border-radius:6px;display:flex;}
  .pp-mini:hover{background:oklch(94% 0.015 65);color:${TINTA};}
  .pp-menu{position:absolute;right:0;top:44px;min-width:260px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;padding:6px;box-shadow:0 16px 40px oklch(30% 0.04 50 / 0.25);z-index:50;}
  .pp-menu button{display:flex;width:100%;gap:9px;align-items:center;text-align:left;border:none;background:none;padding:9px 11px;border-radius:8px;font:inherit;font-size:13.5px;font-weight:700;color:${TINTA};cursor:pointer;}
  .pp-menu button:hover{background:oklch(95% 0.02 65);}
  .pp-vacio{flex:1;display:flex;align-items:center;justify-content:center;padding:24px;}
  .pp-soltar{max-width:520px;width:100%;border:2px dashed oklch(80% 0.05 60);border-radius:20px;padding:34px 26px;text-align:center;background:oklch(98% 0.012 70);transition:border-color .15s,background .15s;}
  .pp-soltar.encima{border-color:${NARANJA};background:oklch(96% 0.03 65);}
  .pp-hojas{flex:1;overflow:auto;padding:18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px;align-content:start;}
  .pp-hoja{background:#fff;border-radius:6px;box-shadow:0 4px 14px oklch(30% 0.04 50 / 0.14);overflow:hidden;}
  .pp-hoja img{display:block;width:100%;height:auto;}
  .pp-inicio{flex:1;overflow:auto;padding:22px clamp(14px,3vw,30px) 30px;display:flex;flex-direction:column;align-items:center;gap:16px;}
  .pp-inicio .pp-soltar{padding:24px 22px;}
  .pp-gtit{width:100%;max-width:1000px;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:4px;}
  .pp-galeria{width:100%;max-width:1000px;display:grid;grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:12px;}
  .pp-esc{display:flex;flex-direction:column;gap:6px;border:1.5px solid ${BORDE};border-radius:14px;background:${PAPEL};padding:8px 8px 11px;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,transform .15s,box-shadow .15s;}
  .pp-esc:hover{border-color:${NARANJA};transform:translateY(-2px);box-shadow:0 8px 20px oklch(30% 0.04 50 / 0.12);}
  .pp-esc img{width:100%;aspect-ratio:300/190;display:block;border-radius:9px;background:oklch(96% 0.018 72);}
  .pp-esc b{font-size:13.5px;font-weight:800;color:${TINTA};padding:0 3px;}
  .pp-esc span{font-size:11.5px;line-height:1.4;font-weight:600;color:${TINTA2};padding:0 3px;}
  .pp-color{width:36px;height:30px;border:1.5px solid ${BORDE};border-radius:8px;padding:2px;background:${PAPEL};cursor:pointer;flex:none;}
  .pp-enlace{border:none;background:none;padding:3px 0;font:inherit;font-size:12px;font-weight:800;color:${CAFE};cursor:pointer;}
  .pp-enlace:hover{text-decoration:underline;}
  .pp-flot{position:fixed;z-index:60;overflow-y:auto;background:${PAPEL};border:1px solid ${BORDE};border-radius:16px;padding:12px 12px 4px;box-shadow:0 18px 48px oklch(30% 0.04 50 / 0.28);}
  .pp-flot .pp-capa{border:none;box-shadow:none;padding:0;cursor:default;}
`);

const OPCIONES_TOL = { min: 2, max: 60 };

/* ---------- utilidades de interfaz ---------- */

function Rango({ etiqueta, valor, min, max, paso = 1, unidad = "", onCambio, fmt }) {
  return html`
    <div style="margin-top:8px;">
      <div class="pp-fila" style="justify-content:space-between;"><span class="pp-lbl">${etiqueta}</span><span class="pp-val">${fmt ? fmt(valor) : valor + unidad}</span></div>
      <input type="range" class="pp-rango" style="width:100%;" min=${min} max=${max} step=${paso} value=${valor} onInput=${(ev) => onCambio(+ev.target.value)}/>
    </div>`;
}

function Segmento({ opciones, valor, onCambio }) {
  return html`<div class="pp-seg">${opciones.map(([v, t]) => html`<button type="button" class=${v === valor ? "on" : ""} onClick=${() => onCambio(v)}>${t}</button>`)}</div>`;
}

const cmTxt = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",") + " cm";

function elegirArchivo(accept) {
  return new Promise((ok) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept;
    i.onchange = () => ok(i.files && i.files[0] ? i.files[0] : null);
    i.click();
  });
}

/* ---------- vista 3D ---------- */

function Panel3D({ montaje, refVista, onElegir }) {
  const elegir = useRef(onElegir);
  elegir.current = onElegir;
  const [medidas, setMedidas] = useState(true);
  const caja = useRef(null);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  const [ang, setAng] = useState(montaje && montaje.mecanismo === "escalon" ? 90 : 180);
  const anim = useRef(0);

  useEffect(() => {
    let vivo = true;
    import("./vista3d.js").then((m) => {
      if (!vivo) return;
      try {
        refVista.current = new m.Vista3D(caja.current);
        refVista.current.onElegir = (id, x, y) => elegir.current && elegir.current(id, x, y);
        refVista.current.medidas = medidas;
        refVista.current.angulo = ang;
        refVista.current.setModelo(montaje);
        setListo(true);
      } catch (err) {
        console.error(err);
        setError("Este navegador no puede mostrar la vista 3D (WebGL desactivado). Las hojas para imprimir funcionan igual.");
      }
    }).catch((err) => { console.error(err); setError("No se pudo cargar la vista 3D. Revisa tu conexión."); });
    return () => { vivo = false; cancelAnimationFrame(anim.current); if (refVista.current) refVista.current.destruir(); refVista.current = null; };
  }, []);

  const [mano, setMano] = useState(1);
  const nManuales = montaje && montaje.manuales ? montaje.manuales.length : 0;
  const mec = montaje ? montaje.mecanismo : "";
  useEffect(() => { if (refVista.current) { refVista.current.manual = mano; refVista.current.setModelo(montaje); } }, [montaje]);
  const ponerMano = (t) => { setMano(t); if (refVista.current) refVista.current.setManual(t); };
  useEffect(() => {
    const a = mec === "escalon" ? 90 : 180;
    setAng(a);
    if (refVista.current) { refVista.current.setAngulo(a); refVista.current.vistaInicial(); }
  }, [mec]);

  const poner = (a) => { setAng(a); if (refVista.current) refVista.current.setAngulo(a); };
  const animar = () => {
    cancelAnimationFrame(anim.current);
    const fin = mec === "escalon" ? 90 : 180, t0 = performance.now(), dur = 2600;
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / dur);
      // Cierra y vuelve a abrir con suavidad.
      const k = u < 0.4 ? 1 - ease(u / 0.4) : ease((u - 0.4) / 0.6);
      poner(Math.round(fin * k * 10) / 10);
      if (u < 1) anim.current = requestAnimationFrame(paso);
    };
    anim.current = requestAnimationFrame(paso);
  };

  return html`
    <div style="position:relative;flex:1;min-height:0;">
      <div ref=${caja} style="position:absolute;inset:0;"></div>
      ${error && html`<div class="pp-vacio" style="position:absolute;inset:0;"><p style="max-width:420px;text-align:center;color:${TINTA2};font-weight:600;">${error}</p></div>`}
      ${!montaje && !error && html`<div class="pp-vacio" style="position:absolute;inset:0;pointer-events:none;"><p style="color:${TINTA3};font-weight:700;">Sube una foto y recorta una capa para verla en 3D.</p></div>`}
      ${listo && html`
        <div style="position:absolute;left:14px;right:14px;bottom:14px;display:flex;align-items:center;gap:12px;background:oklch(99% 0.005 75 / 0.92);border:1px solid ${BORDE};border-radius:14px;padding:10px 14px;box-shadow:0 6px 20px oklch(30% 0.04 50 / 0.12);flex-wrap:wrap;">
          <button class="pp-hb" onClick=${animar} title="Cerrar y abrir el cuaderno">${IC.play} Animar</button>
          <span class="pp-lbl">Apertura</span>
          <input type="range" class="pp-rango" min="0" max="180" step="1" value=${ang} onInput=${(ev) => { cancelAnimationFrame(anim.current); poner(+ev.target.value); }}/>
          <span class="pp-val" style="min-width:42px;">${Math.round(ang)}°</span>
          <button class="pp-hb" onClick=${() => refVista.current && refVista.current.vistaInicial()} title="Volver a la vista inicial">${IC.centro}</button>
          <button class=${"pp-hb" + (medidas ? " on" : "")} aria-pressed=${medidas} onClick=${() => { setMedidas(!medidas); if (refVista.current) refVista.current.setMedidas(!medidas); }} title="Mostrar el ancho y el alto de cada pieza">↔ Medidas</button>
          ${nManuales > 0 && html`
            <span style="flex-basis:100%;height:0;"></span>
            <span class="pp-lbl" title="Figuras de pie, letreros y solapas: el estudiante las levanta con la mano">Levantar a mano (${nManuales})</span>
            <input type="range" class="pp-rango" min="0" max="1" step="0.01" value=${mano} onInput=${(ev) => ponerMano(+ev.target.value)} aria-label="Cuánto se levantan las piezas manuales"/>
            <span class="pp-val" style="min-width:42px;">${mano < 0.05 ? "acostadas" : mano > 0.95 ? "arriba" : Math.round(mano * 100) + " %"}</span>`}
        </div>
        <div style="position:absolute;left:14px;top:12px;font-size:12px;font-weight:700;color:${TINTA3};background:oklch(99% 0.005 75 / 0.85);padding:5px 10px;border-radius:999px;">Arrastra para girar · rueda para acercar · clic en una pieza para editarla</div>`}
    </div>`;
}
const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

/* ---------- vista de hojas ---------- */

function PanelHojas({ montaje, e }) {
  const [imgs, setImgs] = useState([]);
  useEffect(() => {
    if (!montaje || !montaje.piezas.length) { setImgs([]); return; }
    const t = setTimeout(() => {
      const ls = hojas(montaje, HOJAS[e.hoja] || HOJAS.carta, 34, e.titulo || "Página pop 3D", e.instrucciones);
      setImgs(ls.map(c => c.toDataURL("image/png")));
    }, 60);
    return () => clearTimeout(t);
  }, [montaje, e.hoja, e.titulo, e.instrucciones]);
  if (!imgs.length) return html`<div class="pp-vacio"><p style="color:${TINTA3};font-weight:700;">Aquí verás las hojas para imprimir cuando recortes una capa.</p></div>`;
  return html`
    <div class="pp-hojas">
      ${imgs.map((src, i) => html`
        <figure key=${i} style="margin:0;">
          <div class="pp-hoja"><img src=${src} alt=${"Hoja " + (i + 1)}/></div>
          <figcaption style="font-size:12px;font-weight:700;color:${TINTA3};margin-top:7px;text-align:center;">Hoja ${i + 1}${e.instrucciones && i === 0 ? " · instrucciones" : ""}</figcaption>
        </figure>`)}
    </div>`;
}

/* ---------- acomodar: el suelo visto desde arriba ---------- */

const COLOR_TIPO = { pie: "#c0410c", solapa: "#2f74c0", plana: "#3f8a4e" };

/**
 * Plano del suelo (las dos hojas abiertas, vistas desde arriba) con las líneas
 * de pegado de las capas y los elementos, que se arrastran para acomodarlos.
 */
function PanelPlano({ montaje, elementos, sel, onElegir, onMover, onAgregar, onAbrir, escalon }) {
  const caja = useRef(null), lienzo = useRef(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const arr = useRef(null);            // { k, x0, y0, dx, dy } mientras se arrastra
  const toque = useRef(null);          // clic sobre la línea de una capa
  const [, setPinta] = useState(0);

  useEffect(() => {
    if (!caja.current) return;
    const ro = new ResizeObserver(([en]) => setTam({ w: en.contentRect.width, h: en.contentRect.height }));
    ro.observe(caja.current);
    return () => ro.disconnect();
  }, []);

  const S = montaje && montaje.suelo;
  // Huella actual de cada elemento: la del montaje, corrida a su posición de ahora.
  const datos = elementos.map((el) => {
    if (!montaje) return { el };
    const m = (montaje.manuales || []).find(x => x.el.id === el.id) || (montaje.planas || []).find(x => x.el.id === el.id);
    if (!m || !m.huella) return { el, m };
    const dx = el.x - m.el.x, dy = el.y - m.el.y;
    const mover = (r) => (r ? { ...r, x: r.x + dx, y: r.y + dy } : null);
    return { el, m, pega: mover(m.huella.pega), ocupa: mover(m.huella.ocupa) };
  });
  const geo = () => {
    const fw = S.fw, fh = S.fh, pad = 18;
    const k = Math.max(1, Math.min((tam.w - 2 * pad) / (2 * fw), (tam.h - 2 * pad) / fh));
    return { fw, fh, k, ox: (tam.w - 2 * fw * k) / 2, oy: (tam.h - fh * k) / 2 };
  };

  useEffect(() => {
    const c = lienzo.current;
    if (!c || !S || !tam.w) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(tam.w * dpr); c.height = Math.round(tam.h * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, tam.w, tam.h);
    const { fw, fh, k, ox, oy } = geo();
    const X = (x) => ox + x * k, Y = (y) => oy + y * k;
    ctx.save();
    ctx.shadowColor = "rgba(60,40,20,.22)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#fff"; ctx.fillRect(X(0), Y(0), 2 * fw * k, fh * k);
    ctx.restore();
    if (S.arte) ctx.drawImage(S.arte, X(0), Y(0), 2 * fw * k, fh * k);
    // Lomo.
    ctx.save();
    ctx.strokeStyle = "rgba(40,28,18,.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(X(fw), Y(0) - 6); ctx.lineTo(X(fw), Y(fh) + 6); ctx.stroke();
    ctx.restore();
    // Líneas de pegado de las capas que se abren solas.
    const ra = (montaje.alfa || 70) * Math.PI / 180, sa = Math.sin(ra), ca = Math.cos(ra);
    ctx.save();
    ctx.lineCap = "round";
    for (const p of montaje.posiciones || []) {
      const yy = fh - (p.y0 - S.oy);
      for (const [dir, largo] of [[-1, p.largoIzq], [1, p.largoDer]]) {
        if (!(largo > 0)) continue;
        ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(X(fw), Y(yy)); ctx.lineTo(X(fw + dir * largo * sa), Y(yy - largo * ca)); ctx.stroke();
        ctx.strokeStyle = "#7a4a1c"; ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = "#7a4a1c"; ctx.font = "800 11px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillText(String(p.numero), X(fw + p.largoDer * sa) + 9, Y(yy - p.largoDer * ca) - 2);
    }
    ctx.restore();
    // Elementos.
    const a = arr.current;
    datos.forEach((d, i) => {
      const des = a && a.k === i ? [a.dx, a.dy] : [0, 0];
      const R = (r) => [X(r.x + des[0]), Y(r.y + des[1]), r.w * k, r.h * k];
      const col = COLOR_TIPO[d.el.tipo] || "#c0410c", on = i === sel;
      ctx.save();
      if (d.ocupa) {
        const img = d.el.tipo === "pie" ? d.m.f.arte : d.el.tipo === "solapa" ? d.m.arte : d.m.f.arte;
        if (d.el.tipo === "pie") ctx.globalAlpha = 0.6;
        // Las imágenes pegadas ya están en el suelo: solo se redibujan al moverlas.
        if (img && (d.el.tipo !== "plana" || (a && a.k === i))) ctx.drawImage(img, ...R(d.ocupa));
        ctx.globalAlpha = 1;
        ctx.strokeStyle = col; ctx.lineWidth = on ? 3 : 1.5;
        ctx.setLineDash(d.el.tipo === "solapa" ? [] : [5, 4]);
        ctx.strokeRect(...R(d.ocupa));
        if (d.pega) {
          ctx.setLineDash([]);
          ctx.fillStyle = col; ctx.globalAlpha = 0.85;
          ctx.fillRect(...R(d.pega));
          ctx.globalAlpha = 1;
          if (d.m.numero) {
            const [px, py, pw, ph] = R(d.pega);
            ctx.fillStyle = "#fff"; ctx.font = "800 11px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(String(d.m.numero), px + pw / 2, py + ph / 2 + 0.5);
          }
        }
        if (on) {
          const [rx, ry] = R(d.ocupa);
          const t = d.el.nombre || "";
          ctx.font = "800 12px system-ui,sans-serif"; ctx.textBaseline = "bottom"; ctx.textAlign = "left";
          const tw = ctx.measureText(t).width + 12;
          ctx.fillStyle = col; ctx.fillRect(rx, ry - 20, tw, 18);
          ctx.fillStyle = "#fff"; ctx.fillText(t, rx + 6, ry - 4);
        }
      } else {
        // Aún sin figura: un punto donde irá.
        ctx.fillStyle = col; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(X(d.el.x + des[0]), Y(d.el.y + des[1]), on ? 9 : 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
    // Rótulos de las hojas.
    ctx.fillStyle = "rgba(60,44,30,.6)"; ctx.font = "800 11px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText("HOJA IZQUIERDA", X(fw / 2), Y(fh) + 5);
    ctx.fillText("HOJA DERECHA", X(fw * 1.5), Y(fh) + 5);
  });

  if (escalon) return html`<div class="pp-vacio"><p style="max-width:420px;text-align:center;color:${TINTA2};font-weight:600;line-height:1.5;">Con «Corte y doblez» la tarjeta ya es todo el escenario. Para acomodar figuras, solapas e imágenes elige el mecanismo «Capas paralelas» o «Pliegue en V».</p></div>`;

  const aCm = (ev) => {
    const r = lienzo.current.getBoundingClientRect(), { k, ox, oy } = geo();
    return [(ev.clientX - r.left - ox) / k, (ev.clientY - r.top - oy) / k];
  };
  const tocar = ([x, y]) => {
    for (let i = datos.length - 1; i >= 0; i--) {
      const d = datos[i];
      const zonas = d.ocupa ? [d.ocupa, d.pega].filter(Boolean) : [{ x: d.el.x - 0.6, y: d.el.y - 0.6, w: 1.2, h: 1.2 }];
      if (zonas.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)) return i;
    }
    return -1;
  };
  // ¿Tocó la línea de pegado de una capa? Devuelve el id de la capa.
  const tocarCapa = ([x, y]) => {
    const ra = (montaje.alfa || 70) * Math.PI / 180, sa = Math.sin(ra), ca = Math.cos(ra);
    let mejor = null, dMin = 0.6;
    (montaje.posiciones || []).forEach((p, j) => {
      const yy = S.fh - (p.y0 - S.oy), c3 = (montaje.capas3d || [])[j];
      for (const [dir, largo] of [[-1, p.largoIzq], [1, p.largoDer]]) {
        if (!(largo > 0) || !c3) continue;
        const ax = S.fw, ay = yy, bx = S.fw + dir * largo * sa, by = yy - largo * ca;
        const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
        const d = Math.hypot(x - ax - t * vx, y - ay - t * vy);
        if (d < dMin) { dMin = d; mejor = c3.id; }
      }
    });
    return mejor;
  };
  const abajo = (ev) => {
    if (!S) return;
    const p = aCm(ev), i = tocar(p);
    toque.current = null;
    if (i < 0) { const id = tocarCapa(p); if (id) toque.current = { id, x: ev.clientX, y: ev.clientY }; return; }
    onElegir(i);
    arr.current = { k: i, x0: p[0], y0: p[1], dx: 0, dy: 0 };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const mueve = (ev) => {
    const a = arr.current;
    if (a) { const p = aCm(ev); a.dx = p[0] - a.x0; a.dy = p[1] - a.y0; setPinta(x => x + 1); }
    else if (S) { const p = aCm(ev); ev.currentTarget.style.cursor = tocar(p) >= 0 ? "grab" : tocarCapa(p) ? "pointer" : "default"; }
  };
  const suelta = (ev) => {
    const a = arr.current;
    arr.current = null;
    // Clic (sin arrastrar) sobre una línea de capa: abre su editor.
    if (!a) { const t = toque.current; toque.current = null; if (t && ev && Math.hypot(ev.clientX - t.x, ev.clientY - t.y) < 6 && onAbrir) onAbrir(t.id, ev.clientX, ev.clientY); return; }
    if (Math.abs(a.dx) + Math.abs(a.dy) <= 0.05) { if (onAbrir && ev) onAbrir(elementos[a.k].id, ev.clientX, ev.clientY); }
    else {
      const el = elementos[a.k];
      onMover(a.k, Math.round(Math.max(0, Math.min(2 * S.fw, el.x + a.dx)) * 10) / 10, Math.round(Math.max(0, Math.min(S.fh, el.y + a.dy)) * 10) / 10);
    }
    setPinta(x => x + 1);
  };
  const tecla = (ev) => {
    const el = elementos[sel];
    if (!el || !S) return;
    const p = ev.shiftKey ? 1 : 0.2;
    const d = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    onMover(sel, Math.round(Math.max(0, Math.min(2 * S.fw, el.x + d[0])) * 10) / 10, Math.round(Math.max(0, Math.min(S.fh, el.y + d[1])) * 10) / 10);
  };

  return html`
    <div style="display:flex;flex-direction:column;flex:1;min-height:0;">
      <div class="pp-herr">
        <span class="pp-lbl" style="margin-right:2px;">Agregar:</span>
        <button class="pp-hb" onClick=${() => onAgregar("pie")} title=${ELEMENTOS.pie.resumen}>${IC.mas} Figura de pie</button>
        <button class="pp-hb" onClick=${() => onAgregar("rotulo")} title="Un letrero de pie con el texto que escribas">${IC.mas} Letrero</button>
        <button class="pp-hb" onClick=${() => onAgregar("solapa")} title=${ELEMENTOS.solapa.resumen}>${IC.mas} Solapa</button>
        <button class="pp-hb" onClick=${() => onAgregar("plana")} title=${ELEMENTOS.plana.resumen}>${IC.mas} Imagen pegada</button>
      </div>
      <div ref=${caja} style="flex:1;position:relative;min-height:0;background:oklch(96% 0.014 70);">
        <canvas ref=${lienzo} tabindex="0" aria-label="Plano del suelo: arrastra los elementos o usa las flechas para moverlos"
          style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none;"
          onPointerDown=${abajo} onPointerMove=${mueve} onPointerUp=${suelta} onPointerCancel=${suelta} onKeyDown=${tecla}></canvas>
        ${!S && html`<div class="pp-vacio" style="position:absolute;inset:0;pointer-events:none;"><p style="max-width:420px;text-align:center;color:${TINTA3};font-weight:700;line-height:1.5;">Agrega figuras, letreros, solapas o imágenes: aparecerán aquí, sobre el suelo del cuaderno abierto, para que las acomodes.</p></div>`}
      </div>
      <div class="pp-ayuda">Vista desde arriba del cuaderno abierto. Arrastra cada elemento (o selecciónalo y usa las flechas; con Mayús, de a 1 cm). Haz clic en un elemento o en una línea de capa para editarlo. El color fuerte es la pestaña que se pega; las líneas cafés numeradas son las capas que se abren solas.</div>
    </div>`;
}

/* ---------- galería de escenarios ---------- */

function Galeria({ onElegir }) {
  const [minis, setMinis] = useState({});
  // Las miniaturas se dibujan después de mostrar la galería (no traban la carga).
  useEffect(() => {
    let vivo = true;
    const pend = Esc.ESCENARIOS.slice();
    const paso = () => {
      if (!vivo || !pend.length) return;
      const esc = pend.shift();
      try { const url = Esc.miniaturaEscenario(esc); setMinis(m => ({ ...m, [esc.id]: url })); } catch (err) { console.error(err); }
      setTimeout(paso, 0);
    };
    paso();
    return () => { vivo = false; };
  }, []);
  return html`
    <div class="pp-galeria">
      <button type="button" class="pp-esc" onClick=${() => onElegir("libre")} title="Empezar con el cuaderno vacío y agregar tus propias piezas">
        <div style=${"width:100%;aspect-ratio:300/190;border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:oklch(95% 0.04 62);color:" + NARANJA + ";border:2px dashed oklch(80% 0.08 58);"}>
          ${sv(html`<path d="M12 5v14M5 12h14"/>`, 34)}
          <span style="font-size:11.5px;font-weight:800;color:${CAFE};">Cuaderno en blanco</span>
        </div>
        <b>Crear mi escenario</b>
        <span>Arma tu escena pieza por pieza: capas que se abren solas, figuras, letreros, solapas e imágenes.</span>
      </button>
      ${Esc.ESCENARIOS.map(esc => html`
        <button key=${esc.id} type="button" class="pp-esc" onClick=${() => onElegir(esc.id)} title=${"Empezar con «" + esc.nombre + "»"}>
          ${minis[esc.id] ? html`<img src=${minis[esc.id]} alt=""/>` : html`<div style="width:100%;aspect-ratio:300/190;border-radius:9px;background:oklch(96% 0.018 72);"></div>`}
          <b>${esc.nombre}</b>
          <span>${esc.desc}</span>
        </button>`)}
    </div>`;
}

/** Campo de texto de una pieza (el texto del letrero o el que se imprime sobre la pieza). */
function CampoTexto({ etiqueta, valor, onCambio, ayuda, max = 80, alCambiar = false }) {
  const props = alCambiar ? { onChange: (ev) => onCambio(ev.target.value) } : { onInput: (ev) => onCambio(ev.target.value.slice(0, max)) };
  return html`
    <label style="display:block;margin-top:9px;" onClick=${(ev) => ev.stopPropagation()}>
      <span class="pp-lbl">${etiqueta}</span>
      <input class="pp-sel" style="margin-top:4px;" maxlength=${max} value=${valor || ""} placeholder=${ayuda || ""} ...${props}/>
    </label>`;
}

/**
 * Vista de la pieza con su texto: se arrastra la etiqueta (o se hace clic donde
 * se quiere) para moverla. pos = [x, y] centro en fracciones, o null = automático.
 */
function MoverTexto({ fig, pos, onPos }) {
  const caja = useRef(null);
  const [arr, setArr] = useState(null);   // { x0, y0, dx, dy } en fracciones
  const src = useMemo(() => {
    try { return fig && fig.arte ? fig.arte.toDataURL("image/png") : ""; } catch { return ""; }
  }, [fig && fig.arte]);
  if (!fig || !fig.arte || !fig.leyendaCaja || !src) return null;
  const L = fig.leyendaCaja, asp = fig.arte.width / fig.arte.height;
  const frac = (ev) => {
    const r = caja.current.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
  };
  const dx = arr ? arr.dx : 0, dy = arr ? arr.dy : 0;
  const soltar = () => {
    if (!arr) return;
    const c = [L.x + L.w / 2 + arr.dx, L.y + L.h / 2 + arr.dy].map(v => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000);
    setArr(null);
    if (Math.abs(arr.dx) + Math.abs(arr.dy) > 0.005) onPos(c);
  };
  return html`
    <div style="margin-top:8px;" onClick=${(ev) => ev.stopPropagation()}>
      <div class="pp-fila" style="justify-content:space-between;">
        <span class="pp-lbl" style="font-size:11.5px;">Arrastra el texto a donde quieras</span>
        ${pos && html`<button class="pp-enlace" onClick=${() => onPos(null)} title="Vuelve a ponerlo solo en la parte más ancha">Ubicar solo</button>`}
      </div>
      <div ref=${caja} style=${"position:relative;margin:6px auto 0;touch-action:none;cursor:crosshair;border-radius:8px;background:repeating-conic-gradient(oklch(95% 0.01 70) 0 25%, #fff 0 50%) 0 0/14px 14px;width:min(100%," + Math.round(190 * asp) + "px);"}
        onPointerDown=${(ev) => {
          // Clic fuera de la etiqueta: el texto salta ahí.
          if (ev.target === caja.current || ev.target.tagName === "IMG") { const p = frac(ev); onPos(p.map(v => Math.round(v * 1000) / 1000)); }
        }}>
        <img src=${src} alt="Vista de la pieza" style="display:block;width:100%;height:auto;pointer-events:auto;" draggable="false"/>
        <div title="Arrastra para mover el texto"
          style=${"position:absolute;border:2px dashed " + NARANJA + ";border-radius:6px;cursor:grab;background:oklch(70% 0.15 50 / 0.12);left:" + (L.x + dx) * 100 + "%;top:" + (L.y + dy) * 100 + "%;width:" + L.w * 100 + "%;height:" + L.h * 100 + "%;"}
          onPointerDown=${(ev) => { ev.stopPropagation(); ev.currentTarget.setPointerCapture(ev.pointerId); const p = frac(ev); setArr({ x0: p[0], y0: p[1], dx: 0, dy: 0 }); }}
          onPointerMove=${(ev) => { if (!arr) return; const p = frac(ev); setArr({ ...arr, dx: p[0] - arr.x0, dy: p[1] - arr.y0 }); }}
          onPointerUp=${soltar} onPointerCancel=${soltar}></div>
      </div>
    </div>`;
}

/** Selector de forma (o «foto recortada») para una capa. */
function SelectorForma({ valor, onCambio }) {
  return html`
    <select class="pp-sel" style="padding:6px 8px;font-size:12.5px;" value=${valor} onClick=${(ev) => ev.stopPropagation()} onChange=${(ev) => onCambio(ev.target.value)}>
      <option value="foto">Foto o dibujo recortado</option>
      ${Esc.GRUPOS_FORMAS.map(([g, fs]) => html`<optgroup label=${g}>${fs.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</optgroup>`)}
    </select>`;
}

/* ---------- editor ---------- */

export default function EditorPopup({ sesion, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(E.estadoInicial);
  const [fuentes, setFuentes] = useState([]);
  const [pendiente, setPendiente] = useState(null);   // ajustes abiertos que esperan sus fotos
  const [activa, setActiva] = useState(0);
  const [herr, setHerr] = useState({ tipo: "varita", modo: "agregar", tol: 18, grosor: 26 });
  const [pestana, setPestana] = useState("recorte");
  const [visto3D, setVisto3D] = useState(false);
  const [montaje, setMontaje] = useState(null);
  const [cargando, setCargando] = useState(!!artefactoId);
  const [docId, setDocId] = useState(artefactoId || null);
  const [creado, setCreado] = useState(null);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState("");
  const [guardadoEn, setGuardadoEn] = useState(0);
  const [menu, setMenu] = useState(false);
  const [flot, setFlot] = useState(null);       // editor flotante: { id, x, y }
  const menuRef = useRef(null), flotRef = useRef(null);
  const [encima, setEncima] = useState(false);
  const [, setTick] = useState(0);
  const hist = useRef(new Map());
  const cache = useRef(new Map());
  const sueloCache = useRef({ clave: "", arte: null });
  const vista3d = useRef(null);
  const lienzoRef = useRef(null);

  const cambiar = (f) => { setE(f); setSucio(true); };
  const poner = (campo, valor) => cambiar(p => ({ ...p, [campo]: valor }));

  /* --- abrir un artefacto guardado --- */
  useEffect(() => {
    if (!artefactoId) return;
    let vivo = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "usuarios", uidU, "artefactos", artefactoId));
        if (!vivo) return;
        if (!snap.exists()) { await avisar("Puede que se haya eliminado.", "No se encontró este artefacto"); onSalir(); return; }
        const d = snap.data();
        if (d.tipo !== "popup3d") { await avisar("Este artefacto no es una página pop 3D."); onSalir(); return; }
        abrirAjustes(JSON.parse(d.contenido || "{}"));
        setCreado(d.creado || null);
        setGuardadoEn(d.editado || 0);
        setSucio(false);
      } catch (err) {
        console.error(err);
        if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir el artefacto"); onSalir(); }
      } finally { if (vivo) setCargando(false); }
    })();
    return () => { vivo = false; };
  }, [artefactoId]);

  // Aviso al cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return;
    const f = (ev) => { ev.preventDefault(); ev.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [sucio]);

  // Menús y editores flotantes: se cierran al hacer clic afuera o con Esc.
  useEffect(() => {
    if (!menu && !flot) return;
    const afuera = (ev) => {
      if (menu && menuRef.current && !menuRef.current.contains(ev.target)) setMenu(false);
      if (flot && flotRef.current && !flotRef.current.contains(ev.target)) setFlot(null);
    };
    const esc = (ev) => { if (ev.key === "Escape") { setMenu(false); setFlot(null); } };
    document.addEventListener("pointerdown", afuera, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", afuera, true); document.removeEventListener("keydown", esc); };
  }, [menu, flot]);

  // Refresca el «guardado hace…».
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 30000); return () => clearInterval(t); }, []);

  /* --- capas + elementos («ítems»): las capas primero, luego los elementos --- */
  const elementos = e.elementos || [];
  const nC = e.capas.length;
  const items = [...e.capas, ...elementos];
  /** Cambia el ítem i (capa o elemento) con fn. */
  function modItem(i, fn) {
    cambiar(p => {
      const n = p.capas.length;
      if (i < n) return { ...p, capas: E.renombrar(p.capas.map((c, j) => (j === i ? fn(c) : c)), p.mecanismo) };
      return { ...p, elementos: (p.elementos || []).map((c, j) => (j === i - n ? fn(c) : c)) };
    });
  }

  /** Ajustes leídos → estado; las capas esperan a que se suban sus fotos. */
  function abrirAjustes(o) {
    const { e: ne, fuentes: fm, capas: ct, elementos: et } = E.deserializar(o);
    hist.current.clear();
    // Las formas dibujadas se rehacen solas; las fotos que ya están abiertas
    // y coinciden se usan sin pedirlas otra vez.
    const listas = fm.map(meta => {
      if (meta.gen && !meta.gen.img) {
        try { return Esc.fuenteForma(meta.gen, null, meta.id); } catch (err) { console.error(err); return null; }
      }
      const f = fuentes.find(f => E.distanciaHuella(f.huella, meta.huella) < 1.2 && Math.abs(f.w / f.h - meta.w / meta.h) < 0.02);
      return f ? { ...f, id: meta.id, uso: meta.uso } : null;
    });
    if (listas.every(Boolean)) {
      setFuentes(listas);
      setE({ ...ne, capas: E.capasConMascaras(ct, fm, listas), elementos: E.elementosConMascaras(et, fm, listas) });
      setPendiente(null);
    } else {
      setFuentes([]);
      setE({ ...ne, capas: [], elementos: [] });
      setPendiente({ fm, ct, et, ne, subidas: listas });
    }
    setActiva(Math.max(0, ct.length - 1));
  }

  /* --- fotos --- */
  async function leerFoto(archivo) {
    try { return await E.prepararFuente(archivo); }
    catch (err) { await avisar(err.message || "No se pudo leer la imagen."); return null; }
  }

  async function subirPrincipal(archivo) {
    if (!archivo) return;
    const f = await leerFoto(archivo);
    if (!f) return;
    if (fuentes.length) {
      const conRecorte = e.capas.some(c => c.fuente === 0 && !M.vacia(c.m));
      if (conRecorte && !(await confirmar({ titulo: "¿Cambiar la foto?", mensaje: "Los recortes hechos sobre la foto actual se borrarán.", aceptar: "Cambiar foto", peligro: true }))) return;
      setFuentes(fs => [f, ...fs.slice(1)]);
      cambiar(p => ({ ...p, capas: p.capas.map(c => c.fuente === 0 ? { ...c, m: M.nueva(f.w, f.h), ver: c.ver + 1 } : c) }));
      hist.current.clear();
      return;
    }
    setFuentes([f]);
    const capas = E.capasPara(e.mecanismo, f.w, f.h);
    cambiar(p => ({ ...p, capas, titulo: p.titulo || archivo.name.replace(/\.[^.]+$/, "").slice(0, 80) }));
    setActiva(capas.length - 1);
  }

  const sinExtension = (n) => String(n || "").replace(/\.[^.]+$/, "").slice(0, 60);

  /** Otra imagen para el ítem i. En los elementos se toma la foto entera (luego se puede recortar). */
  async function otraImagenParaCapa(i) {
    const archivo = await elegirArchivo("image/*");
    if (!archivo) return;
    const f = await leerFoto(archivo);
    if (!f) return;
    const idx = fuentes.length, esEl = i >= nC;
    const m = M.nueva(f.w, f.h);
    if (esEl) m.fill(1);
    setFuentes(fs => [...fs, f]);
    modItem(i, c => ({ ...c, fuente: idx, m, ver: c.ver + 1, ...(esEl ? (c.auto ? { nombre: sinExtension(archivo.name), auto: false } : {}) : { propio: false }) }));
    hist.current.delete(items[i].id);
    setActiva(i);
  }

  function usarPrincipal(i) {
    const f = fuentes[0];
    modItem(i, c => ({ ...c, fuente: 0, m: M.nueva(f.w, f.h), ver: c.ver + 1, propio: false }));
    hist.current.delete(items[i].id);
  }

  /* --- escenarios, formas y suelo --- */
  async function empezarEscenario(id) {
    const libre = id === "libre";
    const esc = libre ? { id: "libre", nombre: "Mi escenario", mecanismo: "capas" } : Esc.ESCENARIOS.find(x => x.id === id);
    if (!esc) return;
    if ((fuentes.length || items.length || pendiente) && !(await confirmar({ titulo: libre ? "¿Crear un escenario nuevo?" : "¿Empezar con «" + esc.nombre + "»?", mensaje: "Se reemplazarán las capas, los elementos, los recortes y el suelo que tienes ahora.", aceptar: libre ? "Crear escenario" : "Usar escenario", peligro: true }))) return;
    const { W, H } = medidasCuaderno(e);
    let r;
    try {
      r = libre ? Esc.escenarioLibre()
        : Esc.armarEscenario(esc, Math.min(1, W / 20.5, H / 27.5), medidasSuelo({ ...e, suelo: esc.suelo ? { ...Esc.SUELO_BASE, ...esc.suelo } : null }));
    } catch (err) { console.error(err); await avisar("No se pudo preparar el escenario."); return; }
    hist.current.clear();
    setPendiente(null);
    setFuentes(r.fuentes);
    cambiar(p => ({ ...p, escena: esc.id, mecanismo: esc.mecanismo, capas: r.capas, elementos: r.elementos || [], suelo: r.suelo, titulo: p.titulo || (libre ? "" : esc.nombre) }));
    setActiva(Math.max(0, r.capas.length - 1));
    if (libre) setPestana("plano");
  }

  /** Pone una fuente nueva en el ítem i (reemplaza la forma anterior si solo era de ese ítem). */
  function fuenteEnCapa(i, nf, cambios = {}) {
    const c = items[i], vieja = c.fuente != null ? fuentes[c.fuente] : null;
    const propia = !!(vieja && vieja.gen) && !items.some((x, j) => j !== i && x.fuente === c.fuente);
    const idx = propia ? c.fuente : fuentes.length;
    setFuentes(fs => (propia ? fs.map((f, j) => (j === idx ? nf : f)) : [...fs, nf]));
    modItem(i, x => ({ ...x, fuente: idx, ver: x.ver + 1, ...cambios }));
  }

  function ponerForma(i, forma) {
    const c = items[i];
    if (!c) return;
    setActiva(i);
    if (forma === "foto") {
      if (i < nC && fuentes[0] && !fuentes[0].gen && c.fuente !== 0) usarPrincipal(i);
      else otraImagenParaCapa(i);
      return;
    }
    const vieja = c.fuente != null ? fuentes[c.fuente] : null;
    const nf = Esc.fuenteForma(Esc.genDe(forma), vieja && vieja.gen && vieja.relleno ? vieja.relleno : null);
    hist.current.delete(c.id);
    const nombre = i < nC ? { nombre: nf.nombre, propio: true } : c.auto ? { nombre: nf.nombre } : {};
    fuenteEnCapa(i, nf, { m: nf.mascara, ...nombre });
  }

  // Colores e imagen de relleno: la silueta no cambia, así que se conserva el recorte.
  const fuenteDe = (i) => (items[i] && items[i].fuente != null ? fuentes[items[i].fuente] : null);
  function ponerColor(i, cual, hex) {
    const f = fuenteDe(i);
    if (f && f.gen) fuenteEnCapa(i, Esc.fuenteForma({ ...f.gen, [cual]: hex }, f.relleno));
  }
  async function rellenarForma(i) {
    const f = fuenteDe(i);
    if (!f || !f.gen) return;
    const archivo = await elegirArchivo("image/*");
    if (!archivo) return;
    const img = await leerFoto(archivo);
    if (img) fuenteEnCapa(i, Esc.fuenteForma(f.gen, img.lienzo));
  }
  function quitarRelleno(i) {
    const f = fuenteDe(i);
    if (f && f.gen) fuenteEnCapa(i, Esc.fuenteForma({ ...f.gen, img: false }));
  }
  /** Texto de un letrero (cambia su ancho: se rehace la silueta). */
  function ponerTextoLetrero(i, texto) {
    const f = fuenteDe(i);
    if (!f || !f.gen) return;
    const nf = Esc.fuenteForma({ ...f.gen, texto }, f.relleno);
    hist.current.delete(items[i].id);
    fuenteEnCapa(i, nf, { m: nf.mascara, ...(items[i].auto || items[i].nombre === "Letrero" ? { nombre: texto.slice(0, 60) || "Letrero" } : {}) });
  }

  const ponerSuelo = (cambios) => cambiar(p => ({ ...p, suelo: p.suelo ? { ...p.suelo, ...cambios } : null }));
  /** Imagen para el suelo (cual = "suelo") o para el marco j (cual = "marco"). */
  async function imagenSuelo(cual, j = 0) {
    const archivo = await elegirArchivo("image/*");
    if (!archivo) return;
    const f = await leerFoto(archivo);
    if (!f) return;
    f.uso = cual;
    const idx = fuentes.length;
    setFuentes(fs => [...fs, f]);
    if (cual === "suelo") ponerSuelo({ img: idx });
    else cambiar(p => ({ ...p, suelo: { ...p.suelo, imgsMarcos: p.suelo.imgsMarcos.map((v, k) => (k === j ? idx : v)) } }));
  }
  const quitarImgMarco = (j) => cambiar(p => ({ ...p, suelo: { ...p.suelo, imgsMarcos: p.suelo.imgsMarcos.map((v, k) => (k === j ? null : v)) } }));

  /* --- elementos libres del escenario --- */
  const sueloOLibre = (p) => p.suelo || { ...Esc.SUELO_LIBRE, imgsMarcos: [null, null, null, null] };
  async function agregarElemento(tipo) {
    if (e.mecanismo === "escalon") return;
    const g = medidasSuelo({ ...e, suelo: sueloOLibre(e) });
    const k = elementos.length;
    // Se alternan las hojas y la altura, lejos del lomo, para no amontonarlos.
    const x = g.fw * (k % 2 ? 0.42 : 1.58), y = g.fh * (0.3 + (Math.floor(k / 2) % 3) * 0.17);
    let el, nueva = null, aRecortar = false;
    if (tipo === "solapa") el = E.elementoNuevo("solapa", "¿Qué hay debajo?", x, y, { auto: true });
    else if (tipo === "rotulo") {
      nueva = Esc.fuenteForma(Esc.genDe("rotulo"));
      el = E.elementoNuevo("pie", "Letrero", x, y, { fuente: fuentes.length, m: nueva.mascara, alto: 2.5, auto: true });
    } else {
      // Figura de pie o imagen pegada: se pide la imagen; si se cancela, queda una forma de ejemplo.
      const archivo = await elegirArchivo("image/*");
      const foto = archivo ? await leerFoto(archivo) : null;
      let m;
      if (foto) { nueva = foto; m = M.nueva(foto.w, foto.h); m.fill(1); aRecortar = tipo === "pie"; }
      else { nueva = Esc.fuenteForma(Esc.genDe(tipo === "pie" ? "personaje" : "casa")); m = nueva.mascara; }
      el = E.elementoNuevo(tipo, foto ? sinExtension(archivo.name) : (tipo === "pie" ? "Figura de pie" : "Imagen pegada"), x, y,
        { fuente: fuentes.length, m, auto: !foto, ...(tipo === "plana" && foto ? { alto: 8 } : {}) });
    }
    if (nueva) setFuentes(fs => [...fs, nueva]);
    cambiar(p => ({ ...p, escena: p.escena || (fuentes.length ? null : "libre"), suelo: sueloOLibre(p), elementos: [...(p.elementos || []), el] }));
    setActiva(nC + k);
    setPestana(aRecortar ? "recorte" : "plano");
    if (aRecortar) notificar("Recorta la figura con la varita o el lazo (o déjala como tarjeta)", null, "info");
  }
  const ponerEl = (k, cambios) => cambiar(p => ({ ...p, elementos: (p.elementos || []).map((x, j) => (j === k ? { ...x, ...cambios } : x)) }));
  async function quitarElemento(k) {
    const el = elementos[k];
    if (!el || !(await confirmar({ titulo: "¿Quitar «" + el.nombre + "»?", mensaje: "Se quitará del escenario y del PDF.", aceptar: "Quitar", peligro: true }))) return;
    cambiar(p => ({ ...p, elementos: (p.elementos || []).filter((_, j) => j !== k) }));
    setActiva(Math.max(0, Math.min(activa, items.length - 2)));
  }
  function duplicarElemento(k) {
    const el = elementos[k];
    if (!el) return;
    const copia = { ...el, id: uid(), nombre: (el.nombre + " (copia)").slice(0, 60), x: el.x + 1.5, y: el.y + 1, ver: 0 };
    cambiar(p => ({ ...p, elementos: [...(p.elementos || []), copia] }));
    setActiva(nC + elementos.length);
  }
  /** Imagen de una solapa: cual = "fuente" (el frente) o "debajo" (lo escondido). */
  async function imagenSolapa(k, cual) {
    const archivo = await elegirArchivo("image/*");
    if (!archivo) return;
    const f = await leerFoto(archivo);
    if (!f) return;
    f.uso = cual === "fuente" ? "solapa" : "debajo";
    const idx = fuentes.length;
    setFuentes(fs => [...fs, f]);
    ponerEl(k, { [cual]: idx });
  }

  async function subirPendiente(idx, archivo) {
    if (!archivo || !pendiente) return;
    const f = await leerFoto(archivo);
    if (!f) return;
    const meta = pendiente.fm[idx];
    let lista = f;
    if (meta.gen) {
      // Forma rellena con una imagen: se vuelve a dibujar con la imagen elegida.
      lista = Esc.fuenteForma(meta.gen, f.lienzo, meta.id);
    } else if (meta.uso) {
      lista.uso = meta.uso;
    } else if (Math.abs(f.w / f.h - meta.w / meta.h) > 0.03) {
      if (!(await confirmar({ titulo: "Esta foto tiene otra forma", mensaje: "No coincide con la original: los recortes pueden quedar corridos. ¿Usarla de todos modos?", aceptar: "Usarla" }))) return;
    } else if (E.distanciaHuella(f.huella, meta.huella) > 2.5) {
      if (!(await confirmar({ titulo: "Parece otra foto", mensaje: "No se parece a la original. ¿Usarla de todos modos?", aceptar: "Usarla" }))) return;
    }
    lista.id = meta.id;
    const subidas = pendiente.subidas.slice();
    subidas[idx] = lista;
    if (subidas.every(Boolean)) {
      setFuentes(subidas);
      setE(p => ({ ...p, capas: E.capasConMascaras(pendiente.ct, pendiente.fm, subidas), elementos: E.elementosConMascaras(pendiente.et, pendiente.fm, subidas) }));
      setPendiente(null);
    } else setPendiente({ ...pendiente, subidas });
  }

  /* --- máscaras e historial --- */
  const capa = items[activa];
  const fuenteActiva = capa && capa.fuente != null && capa.m ? fuentes[capa.fuente] : null;
  const pilas = (id) => { let h = hist.current.get(id); if (!h) { h = { atras: [], adelante: [] }; hist.current.set(id, h); } return h; };

  function ponerMascara(m) {
    if (!capa) return;
    const h = pilas(capa.id);
    h.atras.push(capa.m);
    if (h.atras.length > 30) h.atras.shift();
    h.adelante = [];
    modItem(activa, c => ({ ...c, m, ver: c.ver + 1 }));
  }
  const aplicar = (parte, valor) => ponerMascara(M.combinar(capa.m, parte, valor));

  function deshacer(adelante = false) {
    if (!capa || !capa.m) return;
    const h = pilas(capa.id);
    const de = adelante ? h.adelante : h.atras, a = adelante ? h.atras : h.adelante;
    if (!de.length) return;
    a.push(capa.m);
    const m = de.pop();
    modItem(activa, c => ({ ...c, m, ver: c.ver + 1 }));
  }

  useEffect(() => {
    const f = (ev) => {
      if (/input|textarea|select/i.test((ev.target && ev.target.tagName) || "")) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); deshacer(ev.shiftKey); }
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") { ev.preventDefault(); deshacer(true); }
      else if (!ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const t = { w: "varita", l: "lazo", b: "pincel", e: "borrador", h: "mover" }[ev.key.toLowerCase()];
        if (t && pestana === "recorte") setHerr(x => ({ ...x, tipo: t }));
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  function accion(tipo) {
    if (!capa || !fuenteActiva) return;
    const f = fuenteActiva, { w, h } = f;
    if (tipo === "fondo") ponerMascara(M.invertir(M.fondoDesdeBordes(f.px, w, h, herr.tol)));
    else if (tipo === "todo") { const m = M.nueva(w, h); m.fill(1); ponerMascara(m); }
    else if (tipo === "nada") ponerMascara(M.nueva(w, h));
    else if (tipo === "invertir") ponerMascara(M.invertir(capa.m));
    else if (tipo === "huecos") ponerMascara(M.rellenarHuecos(capa.m, w, h));
    else if (tipo === "suavizar") ponerMascara(M.abrir(M.cerrar(capa.m, w, h, 2.5), w, h, 1.5));
  }

  /* --- montaje (debounce) --- */
  useEffect(() => {
    const conEls = elementos.length && e.mecanismo !== "escalon";
    if (!e.capas.length && !conEls) { setMontaje(null); return; }
    const t = setTimeout(() => {
      const opts = { borde: e.borde / 10, nivel: e.nivel, impresion: e.impresion };
      const usadas = new Set();
      const proc = (c, f, tipo) => {
        const clave = [c.id, c.ver, c.alto, c.h, c.nombre, c.color, c.leyenda || "", (c.leyendaPos || []).join(","), e.borde, e.nivel, e.impresion, f ? f.id : "-", tipo].join("|");
        usadas.add(clave);
        let r = cache.current.get(clave);
        if (r === undefined) {
          try {
            r = tipo === "f" ? procesarFondo(c, f, opts)
              : tipo === "plana" ? procesarFondo(c, f, { ...opts, impresion: "color" })
              : tipo === "solapa" ? Esc.arteSolapa(c, f ? f.lienzo : null, e.impresion)
              : procesarFigura(c, f, opts);
            // Texto impreso sobre la pieza (no en el fondo de la tarjeta ni en las solapas).
            if (r && c.leyenda && (tipo === "p" || tipo === "plana")) r = conLeyenda(r, c.leyenda, tipo === "plana" ? c.alto : 0, c.leyendaPos || null);
          } catch (err) { console.error(err); r = null; }
          cache.current.set(clave, r);
        }
        return r;
      };
      const figs = e.capas.map((c, i) => {
        const f = fuentes[c.fuente];
        if (!f || !c.m || c.m.length !== f.w * f.h) return null;
        return proc(c, f, e.mecanismo === "escalon" && i === 0 && e.capas.length > 1 ? "f" : "p");
      });
      const elems = e.mecanismo === "escalon" ? [] : elementos.map(el => {
        const f = el.fuente != null ? fuentes[el.fuente] : null;
        if (el.tipo === "solapa") return proc(el, f, "solapa");
        if (!f || !el.m || el.m.length !== f.w * f.h) return null;
        return proc(el, f, el.tipo === "plana" ? "plana" : "p");
      });
      for (const k of [...cache.current.keys()]) if (!usadas.has(k) && cache.current.size > 40) cache.current.delete(k);
      // Arte del suelo (se rehace solo si cambia algo que se ve en él).
      let sueloArte = null;
      if (e.suelo && e.mecanismo !== "escalon") {
        const g = medidasSuelo(e);
        const extras = [], firma = [];
        elementos.forEach((el, k) => {
          if (el.tipo === "plana" && elems[k]) {
            const { w, h } = medidaPlana(el, elems[k]);
            extras.push({ tipo: "img", canvas: elems[k].arte, x: el.x - w / 2, y: el.y - h / 2, w, h });
            firma.push([el.id, el.ver, el.x, el.y, el.alto, fuentes[el.fuente] && fuentes[el.fuente].id]);
          } else if (el.tipo === "solapa") {
            const d = el.debajo != null ? fuentes[el.debajo] : null;
            extras.push({ tipo: "debajo", img: d ? d.lienzo : null, texto: el.texto || "", x: el.x - el.alto / 2, y: el.y - el.h / 2, w: el.alto, h: el.h });
            firma.push([el.id, el.x, el.y, el.alto, el.h, el.texto, d && d.id]);
          }
        });
        const ids = [e.suelo.img, ...e.suelo.imgsMarcos].map(i => (i != null && fuentes[i] ? fuentes[i].id : "")).join(",");
        const clave = JSON.stringify([e.suelo, g.fw, g.fh, g.marcos, e.impresion, ids, firma]);
        if (sueloCache.current.clave !== clave) {
          try { sueloCache.current = { clave, arte: Esc.arteSuelo(e.suelo, fuentes, g, e.impresion, undefined, extras) }; }
          catch (err) { console.error(err); sueloCache.current = { clave, arte: null }; }
        }
        sueloArte = sueloCache.current.arte;
      }
      try { setMontaje(montar(e.mecanismo === "escalon" ? { ...e, suelo: null } : e, figs, sueloArte, elems)); }
      catch (err) { console.error(err); setMontaje(null); }
    }, 160);
    return () => clearTimeout(t);
  }, [e.capas, e.elementos, e.escena, e.mecanismo, e.borde, e.nivel, e.impresion, e.angulo, e.separacion, e.hoja, e.cuaderno, e.cuadernoW, e.cuadernoH, e.suelo, fuentes]);

  /* --- mecanismo y capas --- */
  async function elegirMecanismo(mec) {
    if (mec === e.mecanismo) return;
    if (!fuentes.length || !e.capas.length) { poner("mecanismo", mec); return; }
    const f = fuentes[0];
    const r = E.reacomodar(e.capas, mec, f.w, f.h);
    if (r.perdidas && !(await confirmar({ titulo: "¿Cambiar a «" + MECANISMOS[mec].nombre + "»?", mensaje: r.perdidas === 1 ? "Se quitará una capa que ya tiene recorte." : "Se quitarán " + r.perdidas + " capas que ya tienen recorte.", aceptar: "Cambiar", peligro: true }))) return;
    let capas = r.capas;
    if (f.gen) {
      // Escenario: cada capa nueva lleva su propia forma.
      const viejas = new Set(e.capas.map(c => c.id)), nuevas = [];
      capas = capas.map(c => {
        if (viejas.has(c.id)) return c;
        const nf = Esc.fuenteForma(Esc.genDe(mec === "escalon" ? "cielo" : "nubes"));
        nuevas.push(nf);
        return { ...c, fuente: fuentes.length + nuevas.length - 1, m: nf.mascara, nombre: nf.nombre, propio: true };
      });
      if (nuevas.length) setFuentes(fs => [...fs, ...nuevas]);
    }
    cambiar(p => ({ ...p, mecanismo: mec, capas }));
    setActiva(capas.length - 1);
  }

  function agregarCapa() {
    if (e.capas.length >= 4) return;
    const f = fuentes[0], n = e.capas.length;
    const alto = n === 0 ? 14 : n === 1 ? Math.max(4, e.capas[0].alto - 4) : Math.round((e.capas[n - 2].alto + e.capas[n - 1].alto) / 2);
    let nueva;
    if (f && !f.gen && !e.escena) nueva = E.capaNueva("Capa", alto, f.w, f.h);
    else {
      const nf = Esc.fuenteForma(Esc.genDe(n === 0 ? "montana" : "nubes")), idx = fuentes.length;
      setFuentes(fs => [...fs, nf]);
      nueva = { ...E.capaNueva("Capa", alto, nf.w, nf.h, idx), m: nf.mascara, nombre: nf.nombre, propio: true };
    }
    const capas = E.renombrar(n === 0 ? [nueva] : [...e.capas.slice(0, n - 1), nueva, e.capas[n - 1]], e.mecanismo);
    cambiar(p => ({ ...p, capas }));
    setActiva(Math.max(0, n - 1));
  }
  const sePuedeQuitarCapa = () => e.mecanismo === "capas" && (e.capas.length > 1 || !!e.escena);
  async function quitarCapa(i) {
    if (!sePuedeQuitarCapa()) return;
    const c = e.capas[i];
    if (!(await confirmar({ titulo: "¿Quitar «" + c.nombre + "»?", mensaje: "Se quitará del escenario" + (M.vacia(c.m) ? "." : " con su recorte."), aceptar: "Quitar", peligro: true }))) return;
    const capas = E.renombrar(e.capas.filter((_, j) => j !== i), e.mecanismo);
    cambiar(p => ({ ...p, capas }));
    setActiva(Math.max(0, Math.min(activa, capas.length - 1)));
  }
  function moverCapa(i, d) {
    const j = i + d;
    if (j < 0 || j >= e.capas.length) return;
    const cs = e.capas.slice();
    [cs[i], cs[j]] = [cs[j], cs[i]];
    // Los nombres van con la posición; las alturas, con la capa.
    cambiar(p => ({ ...p, capas: E.renombrar(cs, p.mecanismo) }));
    setActiva(j);
  }
  const ponerAlto = (i, alto) => cambiar(p => ({ ...p, capas: p.capas.map((c, j) => j === i ? { ...c, alto } : c) }));

  /* --- guardar, PDF y archivo de ajustes --- */
  const tituloFinal = () => (e.titulo || "").trim() || "Página pop 3D";

  function miniatura() {
    try {
      if (vista3d.current) return vista3d.current.foto(320);
      const p = montaje && montaje.piezas[0];
      if (!p) return "";
      const c = document.createElement("canvas");
      c.width = 320; c.height = 212;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#f1e9de"; ctx.fillRect(0, 0, c.width, c.height);
      const k = Math.min((c.width - 24) / p.ancho, (c.height - 24) / p.alto);
      ctx.translate((c.width - p.ancho * k) / 2, (c.height - p.alto * k) / 2);
      p.dibujar(ctx, k);
      return c.toDataURL("image/jpeg", 0.78);
    } catch (err) { console.error(err); return ""; }
  }

  async function guardar(ev) {
    const ancla = ev.currentTarget;
    if (pendiente) { notificar("Sube primero la foto original", ancla, "error"); return; }
    if (!fuentes.length && !e.escena) { notificar("Sube una foto primero", ancla, "error"); return; }
    const titulo = tituloFinal();
    const contenido = JSON.stringify(E.serializar({ ...e, titulo }, fuentes));
    if (contenido.length > 850000) {
      await avisar("Los recortes son demasiado detallados para guardarlos en la nube. Usa «Descargar archivo de ajustes» para conservarlos en tu equipo.", "No se pudo guardar");
      return;
    }
    setOcupado("guardar");
    const id = docId || uid();
    const ahora = Date.now();
    const mini = miniatura();
    const datos = { titulo, mesa: "hojas3d", tipo: "popup3d", contenido, miniatura: mini.length <= 100000 ? mini : "", creado: creado || ahora, editado: ahora };
    try {
      await setDoc(doc(db, "usuarios", uidU, "artefactos", id), datos);
      setDocId(id); setCreado(datos.creado); setSucio(false); setGuardadoEn(ahora);
      if (!e.titulo.trim()) setE(p => ({ ...p, titulo }));
      history.replaceState(null, "", "#/hojas3d/popup3d?a=" + encodeURIComponent(id));
      notificar("Guardado en tus artefactos", ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error");
    } finally { setOcupado(""); }
  }

  async function descargarPDF(ev) {
    const ancla = ev.currentTarget;
    if (!montaje || !montaje.piezas.length) { notificar("Agrega o recorta al menos una pieza", ancla, "error"); return; }
    const errores = montaje.alertas.filter(a => a.nivel === "error").length;
    if (errores && !(await confirmar({ titulo: "Hay " + errores + (errores === 1 ? " problema" : " problemas") + " sin resolver", mensaje: "Revisa las alertas del panel: la página podría no cerrar bien o alguna pieza no cabe en la hoja. ¿Descargar de todos modos?", aceptar: "Descargar" }))) return;
    setOcupado("pdf");
    await new Promise(r => setTimeout(r, 40));
    try {
      const hoja = HOJAS[e.hoja] || HOJAS.carta, titulo = tituloFinal();
      const ls = hojas(montaje, hoja, 200 / 2.54, titulo, e.instrucciones);
      descargar(crearPDF(ls, hoja, titulo), nombreArchivo(titulo, ".pdf"));
      notificar("PDF descargado (" + ls.length + (ls.length === 1 ? " hoja)" : " hojas)"), ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo crear el PDF", ancla, "error");
    } finally { setOcupado(""); }
  }

  function descargarAjustes(ev) {
    setMenu(false);
    if (!fuentes.length && !e.escena) { notificar("Sube una foto primero", ev.currentTarget, "error"); return; }
    const titulo = tituloFinal();
    const blob = new Blob([JSON.stringify(E.serializar({ ...e, titulo }, fuentes))], { type: "application/json" });
    descargar(blob, nombreArchivo(titulo, ".crea.json"));
  }

  async function cargarAjustes() {
    setMenu(false);
    const archivo = await elegirArchivo(".json,application/json");
    if (!archivo) return;
    let o;
    try { o = JSON.parse(await archivo.text()); }
    catch { await avisar("El archivo está dañado o no es un archivo de ajustes."); return; }
    if (sucio && !(await confirmar({ titulo: "¿Reemplazar lo que estás editando?", mensaje: "Los cambios sin guardar se perderán.", aceptar: "Cargar ajustes", peligro: true }))) return;
    try {
      abrirAjustes(o);
      setSucio(true);
    } catch (err) { await avisar(err.message || "No se pudo leer el archivo."); }
  }

  async function salir() {
    if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return;
    setSucio(false);
    onSalir();
  }

  /* --- vista --- */
  if (cargando) {
    return html`<div class="pp-raiz"><div class="pp-vacio"><p style="color:${TINTA3};font-weight:700;">Abriendo tu página pop 3D…</p></div></div>`;
  }

  const hoja = HOJAS[e.hoja] || HOJAS.carta;
  const nHojas = montaje ? totalHojas(montaje, hoja, e.instrucciones) : 0;
  const alertas = montaje ? montaje.alertas : [];
  const nErr = alertas.filter(a => a.nivel === "error").length;
  const { W, H } = medidasCuaderno(e);
  const mec = e.mecanismo;
  const conFoto = fuentes.length > 0 || !!e.escena;

  const estadoGuardado = ocupado === "guardar" ? "Guardando…" : sucio ? "Cambios sin guardar" : guardadoEn ? "Guardado " + haceCuanto(guardadoEn) : "";

  /* Figura ya procesada (con su texto) de una capa o elemento, desde el montaje. */
  const figDe = (id) => {
    if (!montaje) return null;
    const c = (montaje.capas3d || []).find(x => x.id === id);
    if (c) return c.figura;
    const m = (montaje.manuales || []).find(x => x.el.id === id);
    if (m) return m.f || null;
    const p = (montaje.planas || []).find(x => x.el.id === id);
    return p ? p.f : null;
  };
  /** Medida exacta (ancho × alto en cm) de lo que se ve de la pieza. */
  const medidaDe = (it, f) => {
    if (it.tipo === "solapa") return { w: it.alto, h: it.h };
    if (it.tipo === "plana") { if (!f) return null; const m = medidaPlana(it, f); return { w: m.w, h: m.h }; }
    return f && f.ancho ? { w: f.ancho, h: f.alto } : null;
  };
  const lineaMedida = (it, f) => {
    const m = medidaDe(it, f);
    return m && html`<div style="display:flex;gap:6px;align-items:center;margin-top:7px;font-size:12px;font-weight:700;color:${TINTA2};">
      <span style="font-family:'IBM Plex Mono',monospace;background:oklch(96% 0.02 70);border-radius:6px;padding:2px 7px;">↔ ${cmTxt(m.w)}</span>
      <span style="font-family:'IBM Plex Mono',monospace;background:oklch(96% 0.02 70);border-radius:6px;padding:2px 7px;">↕ ${cmTxt(m.h)}</span>
      <span style="color:${TINTA3};font-weight:600;">medida impresa</span></div>`;
  };

  /** Abre el editor de una pieza junto al punto donde se hizo clic. */
  function abrirEditor(id, x, y) {
    const i = items.findIndex(c => c.id === id);
    if (i < 0) return;
    setActiva(i);
    setFlot({ id, x, y });
  }

  /* Tarjetas de edición de cada pieza (en el panel y en el editor flotante). */
  const tarjetaCapa = (c, i) => {
            const fondoC = mec === "escalon" && i === 0;
            const col = E.COLORES_CAPA[i % 4];
            const vacia = M.vacia(c.m);
            const fu = fuentes[c.fuente], esForma = !!(fu && fu.gen);
            return html`
              <div key=${c.id} class=${"pp-capa" + (i === activa ? " on" : "")} style=${"--c:" + col} onClick=${() => setActiva(i)}>
                <div class="pp-fila">
                  <span style=${"width:12px;height:12px;border-radius:50%;flex:none;background:" + col + ";"}></span>
                  ${e.escena
                    ? html`<input class="pp-sel" style="flex:1;min-width:0;padding:4px 7px;font-size:13.5px;font-weight:800;" maxlength="60" value=${c.nombre} aria-label="Nombre de la capa"
                        onClick=${(ev) => ev.stopPropagation()} onInput=${(ev) => modItem(i, x => ({ ...x, nombre: ev.target.value.slice(0, 60), propio: true }))}/>`
                    : html`<span style="font-size:14px;font-weight:800;color:${TINTA};flex:1;">${c.nombre}${fondoC ? html` <span style="font-weight:600;color:${TINTA3};font-size:12px;">(opcional)</span>` : ""}</span>`}
                  ${vacia ? html`<span style="font-size:11px;font-weight:800;color:${TINTA3};">sin recorte</span>` : html`<span style="color:${VERDE};display:flex;" title="Tiene recorte">${IC.ok}</span>`}
                  ${mec === "capas" && html`
                    <button class="pp-mini" onClick=${(ev) => { ev.stopPropagation(); moverCapa(i, -1); }} disabled=${i === 0} title="Más atrás" aria-label="Mover más atrás">${IC.arriba}</button>
                    <button class="pp-mini" onClick=${(ev) => { ev.stopPropagation(); moverCapa(i, 1); }} disabled=${i === e.capas.length - 1} title="Más adelante" aria-label="Mover más adelante">${IC.abajo}</button>
                    ${sePuedeQuitarCapa() && html`<button class="pp-mini" onClick=${(ev) => { ev.stopPropagation(); quitarCapa(i); }} title="Quitar capa" aria-label="Quitar capa">${IC.quitar}</button>`}`}
                </div>
                ${fondoC
                  ? html`<div style="font-size:12px;color:${TINTA3};font-weight:600;margin-top:6px;line-height:1.45;">Se imprime en la mitad de atrás de la tarjeta y se ajusta a su tamaño.</div>`
                  : html`<${Rango} etiqueta="Altura de la figura" valor=${c.alto} min=${2} max=${30} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => ponerAlto(i, v)}/>`}
                ${!fondoC && lineaMedida(c, figDe(c.id))}
                <div style="margin-top:9px;">
                  <${SelectorForma} valor=${esForma ? fu.gen.forma : "foto"} onCambio=${(v) => ponerForma(i, v)}/>
                </div>
                ${esForma && fu.gen.forma === "rotulo" && html`
                  <${CampoTexto} etiqueta="Texto del letrero" valor=${fu.gen.texto} max=${40} alCambiar=${true} onCambio=${(v) => ponerTextoLetrero(i, v)}/>`}
                ${esForma ? html`
                  <div class="pp-fila" style="margin-top:7px;gap:10px;flex-wrap:wrap;">
                    ${!fu.gen.img && html`
                      <label class="pp-fila" style="gap:5px;cursor:pointer;" onClick=${(ev) => ev.stopPropagation()}>
                        <input type="color" class="pp-color" value=${fu.gen.c1} onChange=${(ev) => ponerColor(i, "c1", ev.target.value)}/>
                        <span class="pp-lbl" style="font-size:11.5px;">Color</span></label>
                      <label class="pp-fila" style="gap:5px;cursor:pointer;" onClick=${(ev) => ev.stopPropagation()}>
                        <input type="color" class="pp-color" value=${fu.gen.c2} onChange=${(ev) => ponerColor(i, "c2", ev.target.value)}/>
                        <span class="pp-lbl" style="font-size:11.5px;">${(Esc.FORMAS[fu.gen.forma] || {}).nom2 || "Detalle"}</span></label>`}
                    <span style="flex:1;"></span>
                    ${fu.gen.img
                      ? html`<button class="pp-enlace" onClick=${(ev) => { ev.stopPropagation(); quitarRelleno(i); }}>Quitar imagen</button>`
                      : html`<button class="pp-enlace" onClick=${(ev) => { ev.stopPropagation(); rellenarForma(i); }} title=${fu.gen.forma === "rotulo" ? "La imagen llena el letrero y el texto queda encima" : "La imagen llena la silueta de la forma"}>${fu.gen.forma === "rotulo" ? "Poner imagen de fondo" : "Rellenar con imagen"}</button>`}
                  </div>
                  <button class="pp-hb" style="margin-top:8px;width:100%;" onClick=${(ev) => { ev.stopPropagation(); otraImagenParaCapa(i); }} title="Cambia esta forma por una foto o dibujo tuyo, que luego recortas">${IC.foto} Usar mi foto en lugar de la forma</button>`
                : html`
                  <div class="pp-fila" style="margin-top:7px;gap:10px;font-size:12px;font-weight:700;">
                    ${c.fuente > 0 && fuentes[0] && !fuentes[0].gen
                      ? html`<span style="color:${TINTA3};">Otra imagen</span>
                          <button class="pp-enlace" onClick=${(ev) => { ev.stopPropagation(); usarPrincipal(i); }}>Usar la foto principal</button>`
                      : html`<button class="pp-enlace" onClick=${(ev) => { ev.stopPropagation(); otraImagenParaCapa(i); }}>${fuentes[0] && fuentes[0].gen ? "Cambiar la imagen" : "Usar otra imagen"}</button>`}
                  </div>`}
                ${!fondoC && !(esForma && fu.gen.forma === "rotulo") && html`
                  <${CampoTexto} etiqueta="Texto sobre la pieza (opcional)" valor=${c.leyenda} ayuda="Ej.: Palacio de Versalles, 1682"
                    onCambio=${(v) => modItem(i, x => ({ ...x, leyenda: v }))}/>
                  ${(c.leyenda || "").trim() && html`<${MoverTexto} fig=${figDe(c.id)} pos=${c.leyendaPos} onPos=${(p) => modItem(i, x => ({ ...x, leyendaPos: p }))}/>`}`}
              </div>`;
  };
  const tarjetaElemento = (el, k) => {
            const i = nC + k, col = COLOR_TIPO[el.tipo];
            const fu = el.fuente != null ? fuentes[el.fuente] : null, esForma = !!(fu && fu.gen);
            const esRotulo = esForma && fu.gen.forma === "rotulo";
            const pare = (ev) => ev.stopPropagation();
            const lado = montaje && montaje.suelo ? (el.x < montaje.suelo.fw ? "hoja izquierda" : "hoja derecha") : "";
            const man = montaje && (montaje.manuales || []).find(m => m.el.id === el.id);
            return html`
              <div key=${el.id} class=${"pp-capa" + (i === activa ? " on" : "")} style=${"--c:" + col} onClick=${() => setActiva(i)}>
                <div class="pp-fila">
                  <span style=${"width:12px;height:12px;border-radius:3px;flex:none;background:" + col + ";"}></span>
                  <input class="pp-sel" style="flex:1;min-width:0;padding:4px 7px;font-size:13.5px;font-weight:800;" maxlength="60" value=${el.nombre} aria-label="Nombre del elemento"
                    onClick=${pare} onInput=${(ev) => ponerEl(k, { nombre: ev.target.value.slice(0, 60), auto: false })}/>
                  <button class="pp-mini" onClick=${(ev) => { pare(ev); duplicarElemento(k); }} title="Duplicar" aria-label="Duplicar elemento">${IC.mas}</button>
                  <button class="pp-mini" onClick=${(ev) => { pare(ev); quitarElemento(k); }} title="Quitar" aria-label="Quitar elemento">${IC.quitar}</button>
                </div>
                <div style="font-size:11.5px;font-weight:700;color:${TINTA3};margin-top:5px;">
                  ${esRotulo ? "Letrero de pie" : ELEMENTOS[el.tipo].nombre}${man ? " · pieza " + man.numero : ""}${lado ? " · " + lado : ""}
                  <button class="pp-enlace" style="margin-left:6px;" onClick=${(ev) => { pare(ev); setActiva(i); setPestana("plano"); }}>Ubicar</button>
                </div>
                ${el.tipo === "pie" && html`<${Rango} etiqueta=${esRotulo ? "Alto del letrero" : "Altura de la figura"} valor=${el.alto} min=${1.5} max=${22} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => ponerEl(k, { alto: v })}/>`}
                ${el.tipo === "plana" && html`<${Rango} etiqueta="Ancho de la imagen" valor=${el.alto} min=${2} max=${18} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => ponerEl(k, { alto: v })}/>`}
                ${el.tipo !== "solapa" && lineaMedida(el, figDe(el.id))}
                ${esRotulo && html`
                  <${CampoTexto} etiqueta="Texto del letrero" valor=${fu.gen.texto} max=${40} alCambiar=${true} onCambio=${(v) => ponerTextoLetrero(i, v)}/>`}
                ${el.tipo !== "solapa" && !esRotulo && html`
                  <div style="margin-top:9px;"><${SelectorForma} valor=${esForma ? fu.gen.forma : "foto"} onCambio=${(v) => ponerForma(i, v)}/></div>`}
                ${el.tipo !== "solapa" && esForma && html`
                  <div class="pp-fila" style="margin-top:7px;gap:10px;flex-wrap:wrap;">
                    ${!fu.gen.img && html`
                      <label class="pp-fila" style="gap:5px;cursor:pointer;" onClick=${pare}>
                        <input type="color" class="pp-color" value=${fu.gen.c1} onChange=${(ev) => ponerColor(i, "c1", ev.target.value)}/>
                        <span class="pp-lbl" style="font-size:11.5px;">Color</span></label>
                      <label class="pp-fila" style="gap:5px;cursor:pointer;" onClick=${pare}>
                        <input type="color" class="pp-color" value=${fu.gen.c2} onChange=${(ev) => ponerColor(i, "c2", ev.target.value)}/>
                        <span class="pp-lbl" style="font-size:11.5px;">${(Esc.FORMAS[fu.gen.forma] || {}).nom2 || "Detalle"}</span></label>`}
                    <span style="flex:1;"></span>
                    ${fu.gen.img
                      ? html`<button class="pp-enlace" onClick=${(ev) => { pare(ev); quitarRelleno(i); }}>Quitar imagen</button>`
                      : html`<button class="pp-enlace" onClick=${(ev) => { pare(ev); rellenarForma(i); }} title=${esRotulo ? "La imagen llena el letrero y el texto queda encima" : "La imagen llena la silueta de la forma"}>${esRotulo ? "Poner imagen de fondo" : "Rellenar con imagen"}</button>`}
                  </div>`}
                ${el.tipo !== "solapa" && !esRotulo && html`
                  <button class="pp-hb" style="margin-top:8px;width:100%;" onClick=${(ev) => { pare(ev); otraImagenParaCapa(i); }}>${IC.foto} ${esForma ? "Usar mi foto en lugar de la forma" : "Cambiar la imagen"}</button>
                  ${!esForma && el.tipo === "pie" && html`<div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:5px;line-height:1.4;">Recórtala en la pestaña «Recortar» (o déjala entera, como tarjeta).</div>`}
                  <${CampoTexto} etiqueta="Texto sobre la pieza (opcional)" valor=${el.leyenda} ayuda=${el.tipo === "plana" ? "Ej.: Mapa de Bogotá, 1948" : "Ej.: Jorge Eliécer Gaitán"}
                    onCambio=${(v) => ponerEl(k, { leyenda: v })}/>
                  ${(el.leyenda || "").trim() && html`<${MoverTexto} fig=${figDe(el.id)} pos=${el.leyendaPos} onPos=${(p) => ponerEl(k, { leyendaPos: p })}/>`}`}
                ${el.tipo === "solapa" && html`
                  <div class="pp-fila" style="gap:10px;margin-top:8px;">
                    <label class="pp-fila" style="gap:5px;cursor:pointer;" onClick=${pare}>
                      <input type="color" class="pp-color" value=${el.color} onChange=${(ev) => ponerEl(k, { color: ev.target.value })}/>
                      <span class="pp-lbl" style="font-size:11.5px;">Color</span></label>
                    <span style="flex:1;"></span>
                    <span class="pp-lbl" style="font-size:11.5px;">Frente:</span>
                    ${fu ? html`<button class="pp-enlace" onClick=${(ev) => { pare(ev); ponerEl(k, { fuente: null }); }}>Quitar imagen</button>`
                      : html`<button class="pp-enlace" onClick=${(ev) => { pare(ev); imagenSolapa(k, "fuente"); }}>Poner imagen</button>`}
                  </div>
                  <${Rango} etiqueta="Ancho" valor=${el.alto} min=${2.5} max=${12} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => ponerEl(k, { alto: v })}/>
                  <${Rango} etiqueta="Alto" valor=${el.h} min=${2} max=${10} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => ponerEl(k, { h: v })}/>
                  ${lineaMedida(el, null)}
                  <div style="margin-top:10px;padding:8px 9px;border-radius:10px;background:oklch(97% 0.015 70);" onClick=${pare}>
                    <div class="pp-fila" style="gap:8px;">
                      <span class="pp-lbl" style="flex:1;">Debajo (sorpresa)</span>
                      ${el.debajo != null && fuentes[el.debajo] ? html`<button class="pp-enlace" onClick=${() => ponerEl(k, { debajo: null })}>Quitar imagen</button>`
                        : html`<button class="pp-enlace" onClick=${() => imagenSolapa(k, "debajo")}>Poner imagen</button>`}
                    </div>
                    <textarea class="pp-sel" rows="2" maxlength="200" style="margin-top:5px;resize:vertical;font-size:12.5px;" placeholder="Texto escondido (o déjalo vacío para que escriban)"
                      value=${el.texto || ""} onInput=${(ev) => ponerEl(k, { texto: ev.target.value.slice(0, 200) })}></textarea>
                  </div>`}
              </div>`;
  };

  const ayuda = {
    varita: "Clic sobre un color: se agregan las zonas parecidas y conectadas. Con Alt (o el modo «Quitar») se quitan. Ajusta la tolerancia si toma de más o de menos.",
    lazo: "Arrastra para rodear una zona, o haz clic punto por punto y cierra en el primer punto (o doble clic / Enter). Esc cancela.",
    pincel: "Pinta para agregar a la capa. Rueda: acercar · espacio + arrastrar: mover.",
    borrador: "Pinta para quitar de la capa. Rueda: acercar · espacio + arrastrar: mover.",
    mover: "Arrastra para mover la foto; usa la rueda para acercar."
  }[herr.tipo];

  return html`
<div class="pp-raiz">
  <header class="pp-barra">
    <button class="pp-btn pp-osc" onClick=${salir} title="Volver a la mesa Hojas 3D">${IC.volver} Hojas 3D</button>
    <input class="pp-titulo" type="text" maxlength="120" placeholder="Nombre del PDF (ej.: El ciclo del agua)" aria-label="Nombre del PDF"
      value=${e.titulo} onInput=${(ev) => poner("titulo", ev.target.value)}/>
    <span style="font-size:12px;font-weight:700;color:${sucio ? "oklch(80% 0.12 75)" : "oklch(75% 0.03 65)"};white-space:nowrap;">${estadoGuardado}</span>
    <div style="flex:1;"></div>
    <button class="pp-btn pp-osc" onClick=${guardar} disabled=${!!ocupado}>${IC.guardar} ${ocupado === "guardar" ? "Guardando…" : "Guardar"}</button>
    <button class="pp-btn pp-prim" onClick=${descargarPDF} disabled=${!!ocupado || !montaje || !montaje.piezas.length}>${IC.pdf} ${ocupado === "pdf" ? "Creando PDF…" : "Descargar PDF"}</button>
    <div style="position:relative;" ref=${menuRef}>
      <button class="pp-btn pp-osc" onClick=${() => setMenu(m => !m)} aria-expanded=${menu} title="Archivo de ajustes">${IC.ajustes}</button>
      ${menu && html`
        <div class="pp-menu" role="menu">
          <button role="menuitem" onClick=${descargarAjustes}>${IC.guardar} Descargar archivo de ajustes</button>
          <button role="menuitem" onClick=${cargarAjustes}>${IC.ajustes} Cargar archivo de ajustes</button>
          <div style="font-size:11.5px;color:${TINTA3};font-weight:600;padding:6px 11px 4px;line-height:1.45;">El archivo guarda solo los recortes y medidas, no la foto. Al abrirlo te pedirá la misma foto.</div>
        </div>`}
    </div>
  </header>

  <div class="pp-cuerpo">
    <section class="pp-trabajo">
      <div class="pp-pestanas" role="tablist">
        ${[["recorte", "1 · Recortar"], ["plano", "2 · Acomodar"], ["3d", "3 · Ver en 3D"], ["hojas", "4 · Hojas para imprimir"]].map(([k, t]) => html`
          <button role="tab" aria-selected=${pestana === k} class=${"pp-pest" + (pestana === k ? " on" : "")} onClick=${() => { setPestana(k); if (k === "3d") setVisto3D(true); }}>${t}</button>`)}
      </div>
      <div class="pp-area">
        ${pestana === "recorte" && (pendiente ? html`<${PedirFotos} pendiente=${pendiente} onSubir=${subirPendiente}/>`
          : !conFoto ? html`
            <div class="pp-inicio"
              onDragOver=${(ev) => { ev.preventDefault(); setEncima(true); }} onDragLeave=${() => setEncima(false)}
              onDrop=${(ev) => { ev.preventDefault(); setEncima(false); subirPrincipal(ev.dataTransfer.files[0]); }}>
              <div class=${"pp-soltar" + (encima ? " encima" : "")}>
                <div style="width:56px;height:56px;margin:0 auto 12px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:oklch(94% 0.05 60);color:${NARANJA};">${FOTO_GRANDE}</div>
                <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:${TINTA};">Sube la foto o el dibujo</div>
                <p style="font-size:13.5px;color:${TINTA2};line-height:1.55;margin:8px 0 16px;">Arrástrala aquí o elígela. Funciona mejor con un fondo liso. La foto se queda en tu equipo: no se sube a ningún lado.</p>
                <button class="pp-btn pp-prim" onClick=${async () => subirPrincipal(await elegirArchivo("image/*"))}>${IC.foto} Elegir imagen</button>
              </div>
              <div class="pp-gtit">
                <span style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;color:${TINTA};">O empieza con un escenario</span>
                <span style="font-size:12.5px;font-weight:600;color:${TINTA3};">Cada pieza se puede recolorear, rellenar con tus imágenes o cambiar por una foto recortada.</span>
              </div>
              <${Galeria} onElegir=${empezarEscenario}/>
            </div>`
          : html`
            <div class="pp-herr">
              ${items.map((c, i) => (c.fuente == null || !c.m) ? null : html`
                <button key=${c.id} class=${"pp-hb" + (i === activa ? " on" : "")} onClick=${() => setActiva(i)} title=${"Recortar «" + c.nombre + "»"}>
                  <span style=${"width:10px;height:10px;border-radius:" + (i < nC ? "50%" : "3px") + ";background:" + (i < nC ? E.COLORES_CAPA[i % 4] : COLOR_TIPO[c.tipo]) + ";"}></span>${c.nombre.length > 22 ? c.nombre.slice(0, 21) + "…" : c.nombre}</button>`)}
              <span class="pp-sep"></span>
              ${[["varita", "Varita (W)"], ["lazo", "Lazo (L)"], ["pincel", "Pincel (B)"], ["borrador", "Borrador (E)"], ["mover", "Mover (H)"]].map(([t, nom]) => html`
                <button class=${"pp-hb" + (herr.tipo === t ? " on" : "")} onClick=${() => setHerr(x => ({ ...x, tipo: t }))} title=${nom} aria-label=${nom}>${IC[t]}</button>`)}
              <span class="pp-sep"></span>
              ${(herr.tipo === "varita" || herr.tipo === "lazo") && html`
                <div style="width:150px;"><${Segmento} opciones=${[["agregar", "Agregar"], ["quitar", "Quitar"]]} valor=${herr.modo} onCambio=${(m) => setHerr(x => ({ ...x, modo: m }))}/></div>`}
              ${herr.tipo === "varita" && html`
                <label class="pp-fila" style="gap:6px;" title="Qué tan parecidos deben ser los colores">
                  <span class="pp-lbl">Tolerancia</span>
                  <input type="range" class="pp-rango" style="width:90px;" min=${OPCIONES_TOL.min} max=${OPCIONES_TOL.max} value=${herr.tol} onInput=${(ev) => setHerr(x => ({ ...x, tol: +ev.target.value }))}/>
                  <span class="pp-val" style="min-width:24px;">${herr.tol}</span>
                </label>`}
              ${(herr.tipo === "pincel" || herr.tipo === "borrador") && html`
                <label class="pp-fila" style="gap:6px;">
                  <span class="pp-lbl">Grosor</span>
                  <input type="range" class="pp-rango" style="width:100px;" min="3" max="120" value=${herr.grosor} onInput=${(ev) => setHerr(x => ({ ...x, grosor: +ev.target.value }))}/>
                </label>`}
              <span class="pp-sep"></span>
              <button class="pp-hb" onClick=${() => deshacer(false)} disabled=${!capa || !pilas(capa.id).atras.length} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">${IC.deshacer}</button>
              <button class="pp-hb" onClick=${() => deshacer(true)} disabled=${!capa || !pilas(capa.id).adelante.length} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">${IC.rehacer}</button>
              <button class="pp-hb" onClick=${() => lienzoRef.current && lienzoRef.current.ajustar()} title="Ver la foto completa" aria-label="Ajustar a la vista">${IC.centro}</button>
            </div>
            <div class="pp-herr" style="padding-top:6px;padding-bottom:6px;">
              <span class="pp-lbl" style="margin-right:2px;">Rápido:</span>
              <button class="pp-hb" onClick=${() => accion("fondo")} title="Quita el fondo por color, desde los bordes de la foto (usa la tolerancia de la varita)">Quitar fondo por color</button>
              <button class="pp-hb" onClick=${() => accion("todo")}>Toda la foto</button>
              <button class="pp-hb" onClick=${() => accion("invertir")}>Invertir</button>
              <button class="pp-hb" onClick=${() => accion("huecos")}>Rellenar huecos</button>
              <button class="pp-hb" onClick=${() => accion("suavizar")}>Suavizar</button>
              <button class="pp-hb" onClick=${() => accion("nada")}>Vaciar capa</button>
              <span style="flex:1;"></span>
              ${!e.escena && fuentes[0] && !fuentes[0].gen && html`<button class="pp-hb" onClick=${async () => subirPrincipal(await elegirArchivo("image/*"))} title="Usar otra foto principal">${IC.foto} Cambiar foto</button>`}
            </div>
            <div style="flex:1;position:relative;min-height:0;">
              ${fuenteActiva && html`<${LienzoRecorte} fuente=${fuenteActiva} capas=${items.filter(c => c.m && c.fuente === capa.fuente)}
                activa=${items.filter(c => c.m && c.fuente === capa.fuente).indexOf(capa)} herr=${herr} onAplicar=${aplicar} vistaRef=${lienzoRef}/>`}
              ${!fuenteActiva && html`
                <div class="pp-vacio" style="position:absolute;inset:0;">
                  <p style="max-width:440px;text-align:center;color:${TINTA2};font-weight:600;line-height:1.55;">
                    ${!items.length ? "Tu escenario está vacío. Agrega capas que se abren solas (panel «Capas») o figuras, letreros, solapas e imágenes (pestaña «Acomodar»)."
                      : capa && capa.tipo === "solapa" ? "«" + capa.nombre + "» es una solapa: no se recorta. Cambia su texto, colores e imágenes en el panel de la derecha y ubícala en «Acomodar»."
                      : "Elige arriba la pieza que quieres recortar."}</p>
                </div>`}
            </div>
            <div class="pp-ayuda">${ayuda}</div>`)}
        ${pestana === "plano" && html`<${PanelPlano} montaje=${montaje} elementos=${elementos} sel=${activa - nC} escalon=${mec === "escalon"}
          onElegir=${(k) => setActiva(nC + k)} onMover=${(k, x, y) => ponerEl(k, { x, y })} onAgregar=${agregarElemento} onAbrir=${abrirEditor}/>`}
        ${visto3D && html`<div style=${"flex:1;display:" + (pestana === "3d" ? "flex" : "none") + ";flex-direction:column;min-height:0;"}><${Panel3D} montaje=${montaje} refVista=${vista3d} onElegir=${abrirEditor}/></div>`}
        ${pestana === "hojas" && html`<${PanelHojas} montaje=${montaje} e=${e}/>`}
      </div>
    </section>

    <aside class="pp-panel" aria-label="Ajustes">
      <div class="pp-sec">
        <h3>Escenario</h3>
        <select class="pp-sel" value=${e.escena || ""} aria-label="Escenario de partida"
          onChange=${async (ev) => { const v = ev.target.value; ev.target.value = e.escena || ""; if (v) await empezarEscenario(v); }}>
          <option value="">${e.escena ? "—" : conFoto ? "Foto propia (sin escenario)" : "Elegir un escenario…"}</option>
          <option value="libre">✚ Crear mi escenario (en blanco)</option>
          <optgroup label="Ejemplos para empezar">
            ${Esc.ESCENARIOS.map(x => html`<option value=${x.id}>${x.nombre}</option>`)}
          </optgroup>
        </select>
        <div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:6px;line-height:1.45;">
          ${e.escena === "libre" ? "Tu propio escenario: agrega capas que se abren solas y elementos que se levantan a mano. Todo sale en el PDF."
            : e.escena ? (Esc.ESCENARIOS.find(x => x.id === e.escena) || {}).desc + " Es un ejemplo: cambia, quita o reemplaza cualquier pieza por tus fotos."
            : "Diez escenarios de ejemplo con piezas, suelo y marcos, o uno en blanco para armar el tuyo."}
        </div>
      </div>

      <div class="pp-sec">
        <h3>Mecanismo</h3>
        ${Object.entries(MECANISMOS).map(([k, m]) => html`
          <button key=${k} class=${"pp-mec" + (mec === k ? " on" : "")} onClick=${() => elegirMecanismo(k)} aria-pressed=${mec === k}>
            <span class="pp-letra">${m.corto}</span>
            <span style="min-width:0;">
              <span style="display:block;font-size:14px;font-weight:800;color:${TINTA};">${m.nombre}</span>
              <span style="display:block;font-size:12px;color:${TINTA2};line-height:1.4;margin-top:2px;">${m.resumen}</span>
              <span style="display:block;font-size:11px;color:${TINTA3};font-weight:700;margin-top:3px;">Se ve con el cuaderno abierto a ${m.apertura}°</span>
            </span>
          </button>`)}
      </div>

      ${conFoto && html`
        <div class="pp-sec">
          <div class="pp-fila" style="justify-content:space-between;margin-bottom:10px;">
            <h3 style="margin:0;">Capas que se abren solas</h3>
            ${(mec === "capas" || !e.capas.length) && e.capas.length < 4 && html`<button class="pp-hb" onClick=${agregarCapa}>${IC.mas} Capa</button>`}
          </div>
          ${mec === "capas" && html`<p style="font-size:12px;color:${TINTA3};margin:-4px 0 10px;line-height:1.45;font-weight:600;">Se levantan al abrir el cuaderno. La primera va atrás y la última adelante; las de atrás deben ser más altas.</p>`}
          ${!e.capas.length && html`<p style="font-size:12px;color:${TINTA3};margin:0;line-height:1.45;font-weight:600;">Ninguna. Agrega una capa o arma la escena solo con elementos.</p>`}
          ${e.capas.map((c, i) => tarjetaCapa(c, i))}
        </div>`}

      ${conFoto && mec !== "escalon" && html`
        <div class="pp-sec">
          <h3>Elementos que se levantan a mano</h3>
          <p style="font-size:12px;color:${TINTA3};margin:-4px 0 10px;line-height:1.45;font-weight:600;">Piezas que el estudiante pega en el suelo y levanta, despliega o mueve: personajes, edificios, letreros, solapas con sorpresa debajo e imágenes pegadas.</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:${elementos.length ? 12 : 0}px;">
            <button class="pp-hb" onClick=${() => agregarElemento("pie")} title=${ELEMENTOS.pie.resumen}>${IC.mas} Figura de pie</button>
            <button class="pp-hb" onClick=${() => agregarElemento("rotulo")} title="Un letrero de pie con el texto que escribas">${IC.mas} Letrero</button>
            <button class="pp-hb" onClick=${() => agregarElemento("solapa")} title=${ELEMENTOS.solapa.resumen}>${IC.mas} Solapa</button>
            <button class="pp-hb" onClick=${() => agregarElemento("plana")} title=${ELEMENTOS.plana.resumen}>${IC.mas} Imagen pegada</button>
          </div>
          ${elementos.map((el, k) => tarjetaElemento(el, k))}
        </div>`}

      ${conFoto && html`
        <div class="pp-sec">
          <h3>Suelo y marcos</h3>
          ${mec === "escalon"
            ? html`<p style="font-size:12px;color:${TINTA3};margin:0;line-height:1.45;font-weight:600;">Con «Corte y doblez» la tarjeta ya es el escenario: el suelo no se usa.</p>`
            : !e.suelo
            ? html`
              <p style="font-size:12px;color:${TINTA3};margin:0 0 10px;line-height:1.45;font-weight:600;">Una lámina impresa que cubre las dos hojas del cuaderno, con marcos para pegar fotos o escribir. Las líneas de pegado de las piezas vienen dibujadas en ella.</p>
              <button class="pp-hb" onClick=${() => poner("suelo", { ...Esc.SUELO_BASE, imgsMarcos: [null, null, null, null] })}>${IC.mas} Agregar suelo</button>`
            : html`
              <label><span class="pp-lbl">Patrón</span>
                <select class="pp-sel" style="margin-top:4px;" value=${e.suelo.patron} onChange=${(ev) => ponerSuelo({ patron: ev.target.value })}>
                  ${Object.entries(Esc.PATRONES).map(([k, n]) => html`<option value=${k}>${n}</option>`)}
                </select></label>
              <div class="pp-fila" style="gap:14px;margin-top:9px;">
                <label class="pp-fila" style="gap:6px;cursor:pointer;"><input type="color" class="pp-color" value=${e.suelo.color} onChange=${(ev) => ponerSuelo({ color: ev.target.value })}/><span class="pp-lbl">Color</span></label>
                <label class="pp-fila" style="gap:6px;cursor:pointer;"><input type="color" class="pp-color" value=${e.suelo.color2} onChange=${(ev) => ponerSuelo({ color2: ev.target.value })}/><span class="pp-lbl">Detalle</span></label>
              </div>
              <div class="pp-fila" style="gap:10px;margin-top:9px;">
                <span class="pp-lbl" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  ${e.suelo.img != null && fuentes[e.suelo.img] ? "Imagen: " + fuentes[e.suelo.img].nombre : "Imagen de fondo (opcional)"}</span>
                ${e.suelo.img != null
                  ? html`<button class="pp-enlace" onClick=${() => ponerSuelo({ img: null })}>Quitar</button>`
                  : html`<button class="pp-enlace" onClick=${() => imagenSuelo("suelo")}>Elegir</button>`}
              </div>
              <div class="pp-lbl" style="margin:12px 0 6px;">Marcos para fotos</div>
              <${Segmento} opciones=${[[0, "Sin marcos"], [2, "2 marcos"], [4, "4 marcos"]]} valor=${e.suelo.marcos} onCambio=${(v) => ponerSuelo({ marcos: v })}/>
              ${e.suelo.marcos > 0 && html`
                <div class="pp-fila" style="gap:8px;margin-top:8px;">
                  <select class="pp-sel" style="flex:1;" value=${e.suelo.estilo} onChange=${(ev) => ponerSuelo({ estilo: ev.target.value })} aria-label="Estilo de los marcos">
                    ${Object.entries(Esc.ESTILOS_MARCO).map(([k, n]) => html`<option value=${k}>${n}</option>`)}
                  </select>
                  <input type="color" class="pp-color" title="Color del marco" aria-label="Color del marco" value=${e.suelo.colorMarco} onChange=${(ev) => ponerSuelo({ colorMarco: ev.target.value })}/>
                </div>
                ${Array.from({ length: e.suelo.marcos }, (_, j) => {
                  const fi = e.suelo.imgsMarcos[j], f = fi != null ? fuentes[fi] : null;
                  return html`
                    <div key=${j} class="pp-fila" style="gap:8px;margin-top:6px;">
                      <span class="pp-lbl" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;">
                        Marco ${j + 1} (${j < e.suelo.marcos / 2 ? "izq." : "der."}): ${f ? f.nombre : "vacío, para pegar"}</span>
                      ${f ? html`<button class="pp-enlace" onClick=${() => quitarImgMarco(j)}>Quitar</button>`
                        : html`<button class="pp-enlace" onClick=${() => imagenSuelo("marco", j)}>Poner foto</button>`}
                    </div>`;
                })}`}
              ${elementos.length
                ? html`<div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:12px;line-height:1.4;">Los elementos que se levantan a mano se pegan sobre el suelo: para quitarlo, quita primero los elementos.</div>`
                : html`<button class="pp-enlace" style="margin-top:12px;color:${ROJO};" onClick=${() => poner("suelo", null)}>Quitar el suelo</button>`}`}
        </div>`}

      <div class="pp-sec">
        <h3>Medidas</h3>
        <div class="pp-fila" style="gap:10px;">
          <label style="flex:1;"><span class="pp-lbl">Hoja</span>
            <select class="pp-sel" style="margin-top:4px;" value=${e.hoja} onChange=${(ev) => poner("hoja", ev.target.value)}>
              ${Object.entries(HOJAS).map(([k, h]) => html`<option value=${k}>${h.nombre}</option>`)}
            </select></label>
          <label style="flex:1.4;"><span class="pp-lbl">Cuaderno</span>
            <select class="pp-sel" style="margin-top:4px;" value=${e.cuaderno} onChange=${(ev) => poner("cuaderno", ev.target.value)}>
              ${Object.entries(CUADERNOS).map(([k, c]) => html`<option value=${k}>${c.nombre}${c.w ? " (" + String(c.w).replace(".", ",") + " × " + String(c.h).replace(".", ",") + ")" : ""}</option>`)}
            </select></label>
        </div>
        ${e.cuaderno === "otro" && html`
          <div class="pp-fila" style="gap:10px;margin-top:8px;">
            <label style="flex:1;"><span class="pp-lbl">Ancho de una hoja (cm)</span>
              <input class="pp-sel" style="margin-top:4px;" type="number" min="8" max="40" step="0.5" value=${e.cuadernoW} onChange=${(ev) => poner("cuadernoW", +ev.target.value)}/></label>
            <label style="flex:1;"><span class="pp-lbl">Alto (cm)</span>
              <input class="pp-sel" style="margin-top:4px;" type="number" min="10" max="45" step="0.5" value=${e.cuadernoH} onChange=${(ev) => poner("cuadernoH", +ev.target.value)}/></label>
          </div>`}
        <div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:6px;">Cada hoja del cuaderno: ${cmTxt(W)} × ${cmTxt(H)}</div>
        ${mec !== "escalon" && html`<${Rango} etiqueta="Ángulo de las pestañas con el lomo" valor=${e.angulo} min=${50} max=${85} unidad="°" onCambio=${(v) => poner("angulo", v)}/>
          <div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:2px;line-height:1.4;">Menos grados: la figura se dobla más en V y es más firme. Más grados: se ve más plana.</div>`}
        ${mec === "capas" && html`<${Rango} etiqueta="Separación entre capas" valor=${e.separacion} min=${1} max=${6} paso=${0.5} fmt=${cmTxt} onCambio=${(v) => poner("separacion", v)}/>`}
        <${Rango} etiqueta="Borde blanco alrededor" valor=${e.borde} min=${0} max=${8} unidad=" mm" onCambio=${(v) => poner("borde", v)}/>
      </div>

      <div class="pp-sec">
        <h3>Impresión</h3>
        <${Segmento} opciones=${Object.entries(IMPRESION).map(([k, t]) => [k, k === "contorno" ? "Para colorear" : k === "gris" ? "Grises" : "Color"])} valor=${e.impresion} onCambio=${(v) => poner("impresion", v)}/>
        <div class="pp-lbl" style="margin:12px 0 6px;">Nivel de detalle del recorte</div>
        <${Segmento} opciones=${NIVELES.map((t, i) => [i, t])} valor=${e.nivel} onCambio=${(v) => poner("nivel", v)}/>
        <div style="font-size:11.5px;color:${TINTA3};font-weight:600;margin-top:5px;line-height:1.4;">«Sencillo» redondea la silueta y quita partes finas: más fácil de recortar para los pequeños.</div>
        <label class="pp-fila" style="margin-top:12px;cursor:pointer;">
          <input type="checkbox" checked=${e.instrucciones} onChange=${(ev) => poner("instrucciones", ev.target.checked)} style="accent-color:${NARANJA};width:16px;height:16px;"/>
          <span class="pp-lbl">Incluir hoja de instrucciones</span>
        </label>
      </div>

      <div class="pp-sec" style="border-bottom:none;">
        <h3>Resultado</h3>
        ${montaje && montaje.piezas.length
          ? html`<div style="display:flex;align-items:baseline;gap:8px;">
              <span style="font-family:'Fraunces',serif;font-size:30px;font-weight:600;color:${TINTA};line-height:1;">${nHojas}</span>
              <span style="font-size:13.5px;font-weight:700;color:${TINTA2};">${nHojas === 1 ? "hoja" : "hojas"} ${hoja.nombre.toLowerCase()}${e.instrucciones ? " (1 de instrucciones)" : ""}</span>
            </div>
            <div style="font-size:12px;color:${TINTA3};font-weight:600;margin-top:4px;">${montaje.piezas.length} ${montaje.piezas.length === 1 ? "pieza" : "piezas"} para recortar</div>`
          : html`<div style="font-size:13px;color:${TINTA3};font-weight:600;">${conFoto ? "Recorta una capa para ver cuántas hojas saldrán." : "Sube una foto para empezar."}</div>`}
        ${alertas.map((a, i) => html`
          <div key=${i} class="pp-alerta" style=${a.nivel === "error" ? "background:oklch(95.5% 0.03 25);color:" + ROJO + ";" : "background:oklch(96.5% 0.04 85);color:oklch(42% 0.09 70);"}>
            <span style="flex:none;display:flex;margin-top:1px;">${a.nivel === "error" ? IC.error : IC.alerta}</span><span>${a.texto}</span>
          </div>`)}
        ${montaje && montaje.piezas.length > 0 && !nErr && html`
          <div class="pp-alerta" style="background:oklch(95.5% 0.035 150);color:${VERDE};">
            <span style="flex:none;display:flex;margin-top:1px;">${IC.ok}</span><span>Todo cabe y el cuaderno cierra sin que nada se asome.</span>
          </div>`}
      </div>
    </aside>
  </div>
  ${flot && (() => {
    const i = items.findIndex(c => c.id === flot.id);
    if (i < 0) return null;
    const ancho = 340, vw = window.innerWidth, vh = window.innerHeight;
    // A la derecha del clic si cabe; si no, a la izquierda. Siempre dentro de la pantalla.
    const left = flot.x + 16 + ancho < vw ? flot.x + 16 : Math.max(8, flot.x - 16 - ancho);
    const top = Math.max(64, Math.min(flot.y - 40, vh - 240));
    return html`
      <div ref=${flotRef} class="pp-flot" role="dialog" aria-label=${"Editar «" + items[i].nombre + "»"}
        style=${"left:" + left + "px;top:" + top + "px;width:" + ancho + "px;max-height:" + (vh - top - 12) + "px;"}>
        <div class="pp-fila" style="justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:${TINTA3};">${i < nC ? "Capa que se abre sola" : "Elemento a mano"}</span>
          <button class="pp-mini" onClick=${() => setFlot(null)} title="Cerrar (Esc)" aria-label="Cerrar">${IC.quitar}</button>
        </div>
        ${i < nC ? tarjetaCapa(items[i], i) : tarjetaElemento(items[i], i - nC)}
      </div>`;
  })()}
</div>`;
}

/* ---------- pedir de nuevo las fotos ---------- */

function PedirFotos({ pendiente, onSubir }) {
  return html`
    <div class="pp-vacio">
      <div class="pp-soltar" style="border-style:solid;">
        <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:${TINTA};">Sube la foto original</div>
        <p style="font-size:13.5px;color:${TINTA2};line-height:1.55;margin:8px 0 16px;">Los ajustes guardan los recortes y las medidas, pero no la foto. Elige la misma imagen que usaste para seguir editando.</p>
        ${pendiente.fm.map((f, i) => html`
          <div key=${f.id} class="pp-fila" style="justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid ${BORDE};border-radius:12px;margin-top:8px;background:${PAPEL};text-align:left;">
            <span style="min-width:0;">
              <span style="display:block;font-size:13.5px;font-weight:800;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.nombre}</span>
              <span style="font-size:11.5px;color:${TINTA3};font-weight:600;">${f.gen ? "Imagen que rellena la forma «" + f.nombre + "»" : f.uso === "suelo" ? "Imagen del suelo" : f.uso === "marco" ? "Foto de un marco" : f.uso === "solapa" ? "Frente de una solapa" : f.uso === "debajo" ? "Imagen escondida bajo una solapa" : i === 0 ? "Foto principal" : "Otra imagen"} · proporción ${(f.w / f.h).toFixed(2)}</span>
            </span>
            ${pendiente.subidas[i]
              ? html`<span style="color:${VERDE};display:flex;align-items:center;gap:5px;font-size:12.5px;font-weight:800;">${IC.ok} Lista</span>`
              : html`<button class="pp-btn pp-prim" onClick=${async () => onSubir(i, await elegirArchivo("image/*"))}>${IC.foto} Elegir</button>`}
          </div>`)}
      </div>
    </div>`;
}
