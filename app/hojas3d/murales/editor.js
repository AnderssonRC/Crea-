// editor.js — «Murales Grupales» (mesa Artefactos en 3D).
//
// El docente sube una foto o elige un diseño; el mural se reparte en 4 a 24
// hojas (siempre en par) con un punto de conexión discreto entre ellas. Puede
// agregar textos, figuras y actividades, dar una consigna a cada hoja, dejar
// hojas por completar, verlo armarse en 3D y descargar el PDF.
// Se guarda en Firestore como artefacto tipo «murales» SIN las fotos; el
// archivo de ajustes sí las lleva.

import { html, useState, useEffect, useRef, useMemo } from "../../lib.js";
import { css, uid, haceCuanto } from "../../ui.js";
import { db, doc, getDoc, setDoc } from "../../firebase.js";
import { confirmar, avisar, notificar } from "../../dialogo.js";
import * as A from "../baules/arte.js?v=20261218";
import { HOJAS } from "../popup3d/piezas.js";
import { crearPDF, descargar, nombreArchivo } from "../popup3d/plantilla.js?v=20261222";
import { marcaLista } from "../marca.js?v=20261218";
import { CONEXIONES, CANTIDADES, FORMAS_MURAL, distribuciones, construir, medidas, mejorDistribucion, opcionesAnillos, parteEn, contornoDe } from "./geometria.js?v=20261222";
import * as F from "./foto.js?v=20261222";
import { DISENOS, CATEGORIAS, ESTILOS_DISENO, PALETAS, disenoPorId, valorParam, quedaRedondo, itemsDeDiseno, pintarDiseno } from "./disenos.js?v=20261222";
import { pintarBase, lienzoMural, hojaMural, hojaGuia, hojaColores, vacia, medidaTxt } from "./arte.js?v=20261222";
import { FOTO_BASE, estadoNuevo, redimensionar, consignaDe, consignaEn, serializar, deserializar, imagenesUsadas } from "./estado.js?v=20261222";
import { VistaMural } from "./vista3d.js?v=20261222";

const MESA = "hojas3d", TIPO = "murales", MAX_NUBE = 850000;
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(54% 0.02 58)";
const CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)", NARANJA = "oklch(62% 0.17 48)", ROJO = "oklch(50% 0.17 25)";

const sv = (d, t = 17) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d}/></svg>`;
const IC = {
  volver: sv("M15 18l-6-6 6-6"), guardar: sv("M5 4h11l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1V4z M8 4v5h7V4 M8 20v-6h8v6"),
  pdf: sv("M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z M14 3v5h5 M12 11v6 M9.5 14.5L12 17l2.5-2.5"), ajustes: sv("M4 7h10 M18 7h2 M4 17h4 M12 17h8 M16 9a2 2 0 100-4 2 2 0 000 4z M10 19a2 2 0 100-4 2 2 0 000 4z"),
  foto: sv("M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z M20.5 15.5l-5-5L4 19.5"),
  texto: sv("M5 6V4.5h14V6 M12 4.5v15 M9 19.5h6"), linea: sv("M4 15c2.5-5 5-5 8 0s5.5 5 8 0"), figura: sv("M12 3.5l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z"),
  actividad: sv("M9 4.5h6V7H9z M15 5.5h2.5A1.5 1.5 0 0119 7v12a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 19V7a1.5 1.5 0 011.5-1.5H9 M8.5 12l2 2 4-4.5 M8.5 17h7"),
  deshacer: sv("M9 14L4 9l5-5 M4 9h10.5a5.5 5.5 0 010 11H11"), rehacer: sv("M15 14l5-5-5-5 M20 9H9.5a5.5 5.5 0 000 11H13"),
  borrar: sv("M4 7h16 M9 7V4.5h6V7 M6.5 7l1 13h9l1-13", 16), duplicar: sv("M10 8h8a2 2 0 012 2v8a2 2 0 01-2 2h-8a2 2 0 01-2-2v-8a2 2 0 012-2z M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2", 16),
  frente: sv("M12 19V5 M6 11l6-6 6 6", 16), atras: sv("M12 5v14 M6 13l6 6 6-6", 16), play: sv("M7 5l12 7-12 7z", 16), mural: sv("M4 5h16v14H4z M12 5v14 M4 12h16", 18), mas: sv("M12 5v14 M5 12h14", 16), menos: sv("M5 12h14", 16)
};

css("v-murales", `
  .mu-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;color:${TINTA};}
  .mu-raiz button:focus-visible,.mu-raiz [tabindex]:focus-visible{outline:2.5px solid ${NARANJA};outline-offset:2px;}
  .mu-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:${CAFE_OSC};color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .mu-titulo{flex:1;min-width:180px;max-width:520px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;outline:none;}
  .mu-titulo:focus{border-color:${NARANJA};} .mu-titulo::placeholder{color:oklch(72% 0.03 60);font-weight:600;}
  .mu-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;}
  .mu-btn:disabled{opacity:.55;cursor:default;}
  .mu-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);} .mu-osc:hover:not(:disabled){background:oklch(36% 0.055 45);}
  .mu-prim{background:${NARANJA};color:oklch(99% 0.005 75);} .mu-prim:hover:not(:disabled){background:oklch(57% 0.17 46);}
  .mu-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 350px;min-height:0;}
  @media (min-width:961px){.mu-cuerpo{flex:none;height:calc(var(--alto-vista,100vh) - 56px);min-height:440px;grid-template-rows:minmax(0,1fr);}}
  @media (max-width:960px){.mu-cuerpo{grid-template-columns:minmax(0,1fr);} .mu-trabajo{height:78vh;}}
  .mu-trabajo{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid ${BORDE};}
  .mu-pestanas{display:flex;gap:4px;padding:10px 14px 0;overflow-x:auto;flex:none;}
  .mu-pest{border:1px solid transparent;border-bottom:none;background:transparent;border-radius:10px 10px 0 0;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA2};cursor:pointer;white-space:nowrap;}
  .mu-pest.on{background:${PAPEL};border-color:${BORDE};color:${TINTA};}
  .mu-area{flex:1;position:relative;background:${PAPEL};border-top:1px solid ${BORDE};min-height:0;display:flex;flex-direction:column;}
  .mu-herr{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid ${BORDE};flex-wrap:wrap;}
  .mu-hb{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;min-width:34px;padding:4px 10px;box-sizing:border-box;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}
  .mu-hb:hover:not(:disabled){background:oklch(96% 0.015 70);} .mu-hb.on{background:oklch(94% 0.05 60);border-color:${NARANJA};color:${CAFE};} .mu-hb:disabled{opacity:.45;cursor:default;}
  .mu-lienzo{flex:1;min-height:0;overflow:auto;position:relative;background:oklch(94% 0.012 70);}
  .mu-hojon{position:relative;box-shadow:0 6px 24px oklch(30% 0.04 50 / .22);background:#fff;}
  .mu-hojon canvas,.mu-hojon svg{position:absolute;inset:0;width:100%;height:100%;display:block;}
  .mu-ayuda{font-size:12px;color:${TINTA3};font-weight:600;padding:7px 14px;border-top:1px solid ${BORDE};}
  .mu-soltar{position:absolute;inset:10px;border:2.5px dashed ${NARANJA};border-radius:16px;background:oklch(97% 0.03 60 / .9);display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center;font-size:15px;font-weight:800;color:${CAFE};pointer-events:none;z-index:6;}
  .mu-en-linea{position:absolute;z-index:7;transform:translate(-50%,-50%);min-width:190px;padding:8px 10px;border:2px solid ${NARANJA};border-radius:10px;background:#fff;box-shadow:0 10px 30px oklch(30% 0.04 50 / .25);font:inherit;font-size:15px;font-weight:700;color:${TINTA};text-align:center;outline:none;}
  .mu-panel{overflow-y:auto;background:${PAPEL};min-height:0;}
  .mu-sec{padding:15px 18px;border-bottom:1px solid oklch(93% 0.012 65);}
  .mu-sec h3{margin:0 0 10px;font-size:14.5px;font-weight:800;color:${TINTA};}
  .mu-nota{font-size:12px;color:${TINTA3};font-weight:600;margin:8px 0 0;line-height:1.45;}
  .mu-fila{display:flex;align-items:center;gap:8px;} .mu-lbl{font-size:12.5px;font-weight:700;color:${TINTA2};}
  .mu-val{font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;color:${TINTA};}
  .mu-rango{accent-color:${NARANJA};width:100%;min-width:0;margin:3px 0 0;}
  .mu-sel,.mu-txt{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13px;color:${TINTA};} .mu-txt{resize:vertical;}
  .mu-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;} .mu-seg button{flex:1;border:none;background:${PAPEL};padding:7px 6px;font:inherit;font-size:12px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .mu-seg button + button{border-left:1px solid ${BORDE};} .mu-seg button.on{background:oklch(94% 0.05 60);color:${CAFE};}
  .mu-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;}
  .mu-chip{border:1.5px solid ${BORDE};background:${PAPEL};border-radius:8px;min-width:34px;padding:6px 8px;font:inherit;font-size:12.5px;font-weight:800;color:${TINTA2};cursor:pointer;font-variant-numeric:tabular-nums;}
  .mu-chip.on{border-color:${NARANJA};background:oklch(94% 0.05 60);color:${CAFE};}
  .mu-color{width:36px;height:30px;border:1.5px solid ${BORDE};border-radius:8px;padding:2px;background:${PAPEL};cursor:pointer;flex:none;}
  .mu-caja{border-radius:11px;padding:10px 12px;font-size:12.5px;font-weight:600;line-height:1.45;margin-top:10px;}
  .mu-menu{position:absolute;right:0;top:42px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;padding:6px;box-shadow:0 16px 40px oklch(30% 0.04 50 / .25);z-index:50;min-width:230px;}
  .mu-menu button{display:block;width:100%;text-align:left;border:none;background:none;padding:9px 11px;border-radius:8px;font:inherit;font-size:13px;font-weight:700;color:${TINTA};cursor:pointer;} .mu-menu button:hover{background:oklch(95% 0.02 65);}
  .mu-hojas{flex:1;overflow:auto;padding:18px;display:grid;gap:18px;align-content:start;grid-auto-rows:max-content;}
  .mu-hoja{margin:0;background:#fff;border-radius:6px;box-shadow:0 4px 14px oklch(30% 0.04 50 / .14);overflow:hidden;align-self:start;} .mu-hoja img{display:block;width:100%;height:auto;}
  .mu-hoja figcaption{padding:8px 10px;border-top:1px solid ${BORDE};font-size:12.5px;font-weight:700;color:${TINTA2};}
  .mu-inicio{flex:1;overflow:auto;padding:26px clamp(14px,3vw,30px) 44px;} .mu-inicio > div{max-width:1180px;margin:0 auto;}
  .mu-foto-entrada{display:flex;align-items:center;gap:18px;width:100%;box-sizing:border-box;border:2.5px dashed oklch(75% 0.09 60);background:${PAPEL};border-radius:18px;padding:clamp(18px,3vw,30px);cursor:pointer;font:inherit;text-align:left;color:${TINTA};}
  .mu-foto-entrada:hover,.mu-foto-entrada.encima{border-color:${NARANJA};background:oklch(97.5% 0.025 65);}
  .mu-galeria{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:12px;}
  .mu-modelo{display:flex;flex-direction:column;gap:5px;border:1.5px solid ${BORDE};border-radius:14px;background:${PAPEL};padding:8px 8px 12px;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,box-shadow .15s;}
  .mu-modelo:hover{border-color:${NARANJA};box-shadow:0 10px 24px oklch(30% 0.04 50 / .13);}
  .mu-modelo .im{aspect-ratio:1.56;border-radius:8px;background:oklch(95.5% 0.015 72);overflow:hidden;display:flex;align-items:center;justify-content:center;} .mu-modelo img{width:100%;height:100%;object-fit:contain;display:block;}
  .mu-modelo b{font-size:14.5px;padding:0 4px;} .mu-modelo span{font-size:12px;line-height:1.45;font-weight:600;color:${TINTA2};padding:0 4px;}
`);

/* ---------- utilidades ---------- */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace(".", ",");
const cmTxt = (v) => num(v) + " cm", pct = (v) => Math.round(v * 100) + " %";
const enCampo = (t) => t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable);
const traeArchivo = (ev) => ev.dataTransfer && [...ev.dataTransfer.types].includes("Files");
const imagenDe = (lista) => [...(lista || [])].find(f => /^image\//.test(f.type));

function Rango({ etiqueta, valor, min, max, paso = 0.1, fmt = cmTxt, onCambio }) {
  return html`<label style="display:block;margin-top:9px;"><span class="mu-fila" style="justify-content:space-between;"><span class="mu-lbl">${etiqueta}</span><span class="mu-val">${fmt(valor)}</span></span>
    <input type="range" class="mu-rango" min=${min} max=${max} step=${paso} value=${valor} onInput=${(ev) => onCambio(+ev.target.value)}/></label>`;
}
const Segmento = ({ opciones, valor, onCambio }) => html`<div class="mu-seg">${opciones.map(([v, t]) => html`<button type="button" aria-pressed=${v === valor} class=${v === valor ? "on" : ""} onClick=${() => onCambio(v)}>${t}</button>`)}</div>`;
const Color = ({ etiqueta, valor, onCambio }) => html`<label class="mu-fila" style="margin-top:9px;cursor:pointer;"><input type="color" class="mu-color" value=${valor} onInput=${(ev) => onCambio(ev.target.value)}/><span class="mu-lbl">${etiqueta}</span></label>`;
const Casilla = ({ etiqueta, valor, onCambio }) => html`<label class="mu-fila" style="margin-top:9px;cursor:pointer;"><input type="checkbox" checked=${valor} onChange=${(ev) => onCambio(ev.target.checked)}/><span class="mu-lbl">${etiqueta}</span></label>`;
const Lista = ({ opciones, valor, onCambio, rotulo }) => html`<select class="mu-sel" aria-label=${rotulo} value=${valor} onChange=${(ev) => onCambio(ev.target.value)}>${Object.entries(opciones).map(([k, n]) => html`<option key=${k} value=${k}>${typeof n === "string" ? n : n.nombre}</option>`)}</select>`;

function elegirArchivo(accept) {
  return new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.onchange = () => ok((i.files && i.files[0]) || null); i.click(); });
}
const leerDataURL = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(blob); });
/** Carga la imagen ORIGINAL (sin reducirla: de ella depende la nitidez del mural). */
async function cargarImagen(blob) {
  const im = new Image(); im.src = URL.createObjectURL(blob);
  try { await im.decode(); } catch { URL.revokeObjectURL(im.src); throw new Error("No se pudo leer la imagen. Usa JPG, PNG o WebP (las fotos HEIC del iPhone hay que convertirlas a JPG)."); }
  return im;
}

/** Para una foto: la mayor cantidad de hojas que se imprime nítida, o 0. */
function hojasNitidas(e, f) {
  for (const n of CANTIDADES.slice().reverse()) {
    const d = mejorDistribucion(e, n, f.w / f.h), m = medidas({ ...e, ...d });
    if (F.pppFoto(f, m.W, m.H) >= F.NITIDO) return n;
  }
  return 0;
}

/* ---------- inicio: foto o diseño ---------- */

const MINIS = new Map();
function Inicio({ onFoto, onDiseno, onLibre, estilo, onEstilo }) {
  const [, setV] = useState(0), [encima, setEncima] = useState(false);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try { await document.fonts.ready; } catch { /* sin fuentes */ }
      const recta = construir({ hoja: "carta", giro: "v", cols: 4, filas: 2, conexion: "franja" }), redonda = construir({ hoja: "carta", cols: 4, filas: 2, conexion: "franja", forma: "circulo" });
      for (const d of DISENOS) {
        const clave = d.id + estilo;
        if (!vivo) return;
        if (MINIS.has(clave)) continue;
        const geo = d.circular ? redonda : recta, k = 460 / geo.W, c = document.createElement("canvas"); c.width = 460; c.height = Math.round(geo.H * k);
        const ctx = c.getContext("2d"), dis = { id: d.id, estilo, paleta: "crea", grosor: 1.6 }; ctx.scale(k, k); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, geo.W, geo.H);
        if (d.circular) { ctx.beginPath(); ctx.arc(geo.R, geo.R, geo.R, 0, Math.PI * 2); ctx.clip(); }
        pintarDiseno(ctx, dis, geo);
        for (const it of itemsDeDiseno({ diseno: dis }, geo)) A.pintarItem(ctx, it, { w: geo.W, h: geo.H }, new Map());
        MINIS.set(clave, c.toDataURL("image/jpeg", 0.85)); setV(v => v + 1);
        await new Promise(r => setTimeout(r, 0));
      }
    })();
    return () => { vivo = false; };
  }, [estilo]);
  const h2 = "font-family:'Fraunces',serif;font-size:clamp(20px,2.6vw,27px);font-weight:600;margin:0;";
  return html`
  <div class="mu-inicio"><div>
    <h2 style=${h2}>Con una foto</h2>
    <p class="mu-nota" style="font-size:14px;margin:5px 0 12px;">Se reparte en las hojas que elijas: a todo color, en contorno para colorear, tenue para calcar o por números.</p>
    <button type="button" class=${"mu-foto-entrada" + (encima ? " encima" : "")} onClick=${async () => { const a = await elegirArchivo("image/*"); if (a) onFoto(a); }}
      onDragOver=${(ev) => { if (traeArchivo(ev)) { ev.preventDefault(); setEncima(true); } }} onDragLeave=${() => setEncima(false)}
      onDrop=${(ev) => { ev.preventDefault(); setEncima(false); const a = imagenDe(ev.dataTransfer.files); if (a) onFoto(a); else avisar("Ese archivo no es una imagen."); }}>
      <span style="color:${NARANJA};flex:none;">${sv("M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z M20.5 15.5l-5-5L4 19.5", 44)}</span>
      <span><b style="font-size:17px;">Sube una foto o arrástrala aquí</b><br/><span style="font-size:13px;font-weight:600;color:${TINTA2};">Usa la foto original, la más grande que tengas: el editor te dice con cuántas hojas se imprime nítida.</span></span>
    </button>

    <div class="mu-fila" style="margin-top:34px;flex-wrap:wrap;gap:12px 24px;">
      <h2 style=${h2 + "flex:1;min-width:240px;"}>Con una actividad para completar</h2>
      <div style="width:270px;"><${Segmento} opciones=${[["colorear", "Para colorear"], ["color", "A todo color"]]} valor=${estilo} onCambio=${onEstilo}/></div>
    </div>
    <p class="mu-nota" style="font-size:14px;margin:5px 0 0;">Elige un diseño y cambia sus textos, preguntas, colores y hojas, o empieza con un mural vacío.</p>
    <div class="mu-galeria">
      <button type="button" class="mu-modelo" onClick=${() => onLibre("recta")}><div class="im" style="border:2px dashed ${BORDE};box-sizing:border-box;color:${NARANJA};">${sv("M12 5v14 M5 12h14", 40)}</div><b>Lienzo libre</b><span>Un mural vacío para poner tus textos, imágenes, figuras y actividades.</span></button>
      <button type="button" class="mu-modelo" onClick=${() => onLibre("circulo")}><div class="im" style="color:${NARANJA};">${sv("M12 3a9 9 0 100 18 9 9 0 000-18z M12 3v18 M3 12h18", 74)}</div><b>Lienzo circular</b><span>Un disco vacío, repartido en porciones que se unen alrededor del centro.</span></button>
    </div>
    ${CATEGORIAS.map(cat => html`<section key=${cat}><h3 style="font-size:16px;font-weight:800;margin:26px 0 0;">${cat}</h3><div class="mu-galeria">
      ${DISENOS.filter(d => d.cat === cat).map(d => { const m = MINIS.get(d.id + estilo); return html`<button key=${d.id} type="button" class="mu-modelo" onClick=${() => onDiseno(d.id)}><div class="im">${m && html`<img src=${m} alt=""/>`}</div><b>${d.nombre}</b><span>${d.desc}</span></button>`; })}
    </div></section>`)}
  </div></div>`;
}

/* ---------- mesa de diseño: el mural completo ---------- */

function Mesa({ e, geo, rec, imgs, ver, sel, onSel, hojaSel, onHoja, onMod, onFin, onSoltar, editando, onEditar, zoom }) {
  const caja = useRef(null), cBase = useRef(null), cItems = useRef(null), svg = useRef(null), campo = useRef(null), gesto = useRef(null);
  const [tam, setTam] = useState({ w: 600, h: 400 }), [encima, setEncima] = useState(false);
  useEffect(() => { const ro = new ResizeObserver(() => { const c = caja.current; if (c) setTam({ w: c.offsetWidth, h: c.offsetHeight }); }); ro.observe(caja.current); return () => ro.disconnect(); }, []);
  const { W, H } = geo, M = 22, k = Math.max(0.5, Math.min((tam.w - 2 * M) / W, (tam.h - 2 * M) / H)) * zoom, w = W * k, h = H * k;
  const kk = Math.min(k * Math.min(window.devicePixelRatio || 1, 2), 4000 / W, 4000 / H);
  const claveBase = JSON.stringify([e.base, e.base === "foto" ? e.foto : e.base === "diseno" ? e.diseno : 0, e.fondo, geo.partes.map(p => (vacia(e, p.i) ? 1 : 0)).join(""), W, H, geo.cols, geo.anillos]);
  useEffect(() => {
    const t = setTimeout(() => {
      const c = cBase.current; if (!c) return;
      c.width = Math.round(W * kk); c.height = Math.round(H * kk);
      const x = c.getContext("2d"); x.scale(kk, kk); pintarBase(x, e, geo, rec, imgs, { x: 0, y: 0, w: W, h: H }, kk);
    }, 25);
    return () => clearTimeout(t);
  }, [claveBase, rec, ver, kk]);
  useEffect(() => {
    const c = cItems.current; if (!c) return;
    c.width = Math.round(W * kk); c.height = Math.round(H * kk);
    const x = c.getContext("2d"); x.scale(kk, kk); for (const it of e.items) A.pintarItem(x, it, { w: W, h: H }, imgs, true);
  }, [e.items, ver, kk, W, H]);
  const itEd = editando && e.items.find(i => i.id === editando);
  useEffect(() => { if (itEd && campo.current) { campo.current.focus(); campo.current.select(); } }, [editando]);

  const punto = (ev) => { const r = svg.current.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * W, ((ev.clientY - r.top) / r.height) * H]; };
  const hojaEn = ([x, y]) => parteEn(geo, x, y);
  const redondo = geo.forma === "circulo", num = (p) => (redondo ? [geo.R + Math.cos(p.am) * (p.r1 - 13 / k), geo.R + Math.sin(p.am) * (p.r1 - 13 / k)] : [p.x + 14 / k, p.y + 14 / k]);
  function empezar(ev, it, modo) { ev.stopPropagation(); ev.preventDefault(); onSel(it.id); svg.current.setPointerCapture(ev.pointerId); gesto.current = { modo, p0: punto(ev), it, c: [it.x * W, it.y * H] }; }
  function mover(ev) {
    const g = gesto.current; if (!g) return;
    const p = punto(ev), it = g.it;
    if (g.modo === "mover") {
      let x = g.c[0] + p[0] - g.p0[0], y = g.c[1] + p[1] - g.p0[1]; const iman = 7 / k;
      // Imán: centro del mural y centro de cada hoja.
      const hj = geo.partes[hojaEn([x, y])];
      for (const q of [W / 2, hj ? hj.cx : W / 2]) if (Math.abs(x - q) < iman) x = q;
      for (const q of [H / 2, hj ? hj.cy : H / 2]) if (Math.abs(y - q) < iman) y = q;
      onMod(it.id, { x: x / W, y: y / H }, "gesto");
    } else if (g.modo === "escala") {
      const s = clamp(Math.hypot(p[0] - g.c[0], p[1] - g.c[1]) / (Math.hypot(g.p0[0] - g.c[0], g.p0[1] - g.c[1]) || 1), 0.03, 40);
      if (it.tipo === "texto") onMod(it.id, { tam: clamp(it.tam * s, 0.2, 60) }, "gesto");
      else if (it.tipo === "linea") onMod(it.id, { w: clamp(it.w * s, 0.5, 800) }, "gesto");
      else if (it.tipo === "zona") { const a = (-(it.rot || 0) * Math.PI) / 180, dx = p[0] - g.c[0], dy = p[1] - g.c[1]; onMod(it.id, { w: clamp(Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) * 2, 2, 800), h: clamp(Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) * 2, 1.5, 800) }, "gesto"); }
      else onMod(it.id, { w: clamp(it.w * s, 0.3, 800), h: clamp(it.h * s, 0.3, 800) }, "gesto");
    } else {
      let a = (Math.atan2(p[1] - g.c[1], p[0] - g.c[0]) * 180) / Math.PI + 90; a = ((a + 540) % 360) - 180;
      const r = Math.round(a / 45) * 45; onMod(it.id, { rot: Math.abs(a - r) < 5 ? r : Math.round(a) }, "gesto");
    }
  }
  const soltar = () => { if (gesto.current) { gesto.current = null; onFin(); } };
  const hr = 6.5 / k;
  return html`
  <div style="flex:1;min-height:0;position:relative;display:flex;" onDragOver=${(ev) => { if (traeArchivo(ev)) { ev.preventDefault(); setEncima(true); } }} onDragLeave=${(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) setEncima(false); }}
    onDrop=${(ev) => { ev.preventDefault(); setEncima(false); const a = imagenDe(ev.dataTransfer.files); if (a) onSoltar(a, punto(ev)); }}>
    <div class="mu-lienzo" ref=${caja}><div style=${`box-sizing:border-box;padding:${M}px;min-width:100%;min-height:100%;width:max-content;display:flex;align-items:center;justify-content:center;`}>
      <div class="mu-hojon" style=${`width:${w}px;height:${h}px;flex:none;`}>
        <canvas ref=${cBase}></canvas><canvas ref=${cItems}></canvas>
        <svg ref=${svg} viewBox=${`0 0 ${W} ${H}`} style="touch-action:manipulation;overflow:visible;" onPointerMove=${mover} onPointerUp=${soltar} onPointerCancel=${soltar}
          onPointerDown=${(ev) => { onSel(null); onEditar(null); onHoja(hojaEn(punto(ev))); }}>
          ${redondo && html`<path d=${`M-1 -1H${W + 1}V${H + 1}H-1Z M${W} ${H / 2}A${W / 2} ${W / 2} 0 1 0 0 ${H / 2}A${W / 2} ${W / 2} 0 1 0 ${W} ${H / 2}Z`} fill-rule="evenodd" fill="#efe6da" fill-opacity=".93" style="pointer-events:none;"/><circle cx=${W / 2} cy=${H / 2} r=${W / 2} fill="none" stroke="#5a4636" stroke-width=${1.1 / k}/>`}
          ${hojaSel != null && geo.partes[hojaSel] && html`<polygon points=${contornoDe(geo, geo.partes[hojaSel]).map(q => q.join(",")).join(" ")} fill="oklch(70% 0.15 55 / .08)" stroke=${NARANJA} stroke-width=${2.5 / k}/>`}
          ${geo.uniones.map(u => { const pts = (u.pts || u.lin).map(q => q.join(",")).join(" "); return html`<g key=${u.letra} fill="none"><polyline points=${pts} stroke="#fff" stroke-opacity=".75" stroke-width=${3 / k}/><polyline points=${pts} stroke="#5a4636" stroke-width=${1.1 / k} stroke-dasharray=${`${5 / k} ${4 / k}`}/></g>`; })}
          ${e.items.map(it => {
            const b = A.cajaItem(it), on = it.id === sel, escr = it.tipo === "texto" || it.tipo === "zona";
            return html`<g key=${it.id} transform=${`translate(${it.x * W} ${it.y * H}) rotate(${it.rot || 0})`}>
              <rect x=${-b.w / 2} y=${-b.h / 2} width=${b.w} height=${b.h} fill="transparent" stroke=${on ? NARANJA : "transparent"} stroke-width=${1.6 / k} style="cursor:move;touch-action:none;" onPointerDown=${(ev) => empezar(ev, it, "mover")} onDblClick=${escr ? (ev) => { ev.stopPropagation(); onEditar(it.id); } : null}/>
              ${on && html`<line x1="0" y1=${-b.h / 2} x2="0" y2=${-b.h / 2 - hr * 3} stroke=${NARANJA} stroke-width=${1.5 / k}/>
                <circle cx="0" cy=${-b.h / 2 - hr * 3} r=${hr} fill="#fff" stroke=${NARANJA} stroke-width=${2 / k} style="cursor:grab;touch-action:none;" onPointerDown=${(ev) => empezar(ev, it, "girar")}><title>Girar</title></circle>
                ${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => html`<rect x=${(a * b.w) / 2 - hr} y=${(c * b.h) / 2 - hr} width=${hr * 2} height=${hr * 2} rx=${hr * 0.3} fill=${NARANJA} stroke="#fff" stroke-width=${1.5 / k} style="cursor:nwse-resize;touch-action:none;" onPointerDown=${(ev) => empezar(ev, it, "escala")}><title>Cambiar tamaño</title></rect>`)}`}
            </g>`;
          })}
          ${geo.partes.map(p => [p, ...num(p)]).map(([p, nx, ny]) => html`<g key=${p.i} style="cursor:pointer;" onPointerDown=${(ev) => { ev.stopPropagation(); onSel(null); onHoja(p.i); }}><title>Elegir la hoja ${p.n}</title><circle cx=${nx} cy=${ny} r=${9.5 / k} fill="#fff" fill-opacity=".92" stroke=${p.i === hojaSel ? NARANJA : "#8d7f72"} stroke-width=${1.2 / k}/><text x=${nx} y=${ny + 0.5 / k} font-size=${11 / k} font-weight="800" fill="#2a1d14" text-anchor="middle" dominant-baseline="central">${p.n}</text></g>`)}
        </svg>
        ${itEd && html`<textarea ref=${campo} class="mu-en-linea" rows=${clamp(String(itEd.texto || "").split("\n").length + 1, 2, 7)} style=${`left:${itEd.x * w}px;top:${itEd.y * h}px;`} value=${itEd.texto} maxlength="400" aria-label="Escribe el texto"
          onInput=${(ev) => onMod(itEd.id, { texto: ev.target.value }, "texto")} onKeyDown=${(ev) => { if (ev.key === "Escape" || (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); onEditar(null); } }} onBlur=${() => onEditar(null)}></textarea>`}
      </div></div></div>
    ${encima && html`<div class="mu-soltar">Suelta la imagen aquí<span style="font-size:12.5px;font-weight:600;">Se agrega encima del mural, donde la sueltes.</span></div>`}
  </div>`;
}

/* ---------- 3D ---------- */

function Panel3D({ e, geo, rec, imgs, ver }) {
  const caja = useRef(null), vista = useRef(null), anim = useRef(0), [t, setT] = useState(1), [persona, setPersona] = useState(true);
  const lienzo = () => lienzoMural(e, geo, rec, imgs, 3200, 3200, true);
  useEffect(() => { vista.current = new VistaMural(caja.current); return () => { cancelAnimationFrame(anim.current); vista.current.destruir(); vista.current = null; }; }, []);
  useEffect(() => { vista.current.setMural(geo, lienzo()); }, [geo]);
  const primera = useRef(true);
  useEffect(() => { if (primera.current) { primera.current = false; return; } const q = setTimeout(() => vista.current && vista.current.setTextura(lienzo()), 200); return () => clearTimeout(q); }, [e.items, e.foto, e.diseno, e.fondo, e.hojas, rec, ver]);
  useEffect(() => { vista.current.setArmado(t); }, [t]);
  useEffect(() => { vista.current.setPersona(persona); }, [persona]);
  function armar() {
    cancelAnimationFrame(anim.current); const t0 = performance.now(), d = 1800 + geo.partes.length * 170;
    const paso = (n) => { const f = Math.min(1, (n - t0) / d); setT(f); if (f < 1) anim.current = requestAnimationFrame(paso); }; anim.current = requestAnimationFrame(paso);
  }
  return html`<div style="flex:1;position:relative;min-height:0;"><div ref=${caja} style="position:absolute;inset:0;"></div>
    <div class="mu-fila" style="position:absolute;left:12px;right:12px;bottom:12px;flex-wrap:wrap;gap:8px 16px;background:oklch(99% 0.005 75 / .94);border:1px solid ${BORDE};border-radius:14px;padding:9px 13px;">
      <button class="mu-hb" onClick=${armar}>${IC.play} Armar</button>
      <label style="flex:1;min-width:150px;"><span class="mu-lbl">${t < 0.01 ? "Hojas sueltas" : t > 0.99 ? "Mural armado" : "Armando…"}</span><input type="range" class="mu-rango" min="0" max="1" step="0.005" value=${t} onInput=${(ev) => { cancelAnimationFrame(anim.current); setT(+ev.target.value); }}/></label>
      <label class="mu-fila" style="cursor:pointer;"><input type="checkbox" checked=${persona} onChange=${(ev) => setPersona(ev.target.checked)}/><span class="mu-lbl">Estudiante de 1,40 m</span></label>
      <span class="mu-val">${medidaTxt(geo)}</span>
    </div></div>`;
}

/* ---------- hojas para imprimir ---------- */

function Hojas({ e, geo, rec, imgs, ver, titulo, elegidas, onElegidas, onDescargar, ocupado }) {
  const [urls, setUrls] = useState([]), [grandes, setGrandes] = useState(false);
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      await marcaLista; const out = [], k = 42 / 2.54 * 1.25;
      const poner = async (c, que) => { out.push({ u: c.toDataURL("image/jpeg", 0.85), que }); if (vivo) setUrls(out.slice()); await new Promise(r => setTimeout(r, 0)); };
      try {
        for (const p of geo.partes) { if (!vivo) return; await poner(hojaMural(e, geo, rec, imgs, p.i, k, titulo), p.i); }
        if (vivo && e.guia) await poner(hojaGuia(e, geo, rec, imgs, k, titulo), "guia");
        if (vivo && rec && rec.tipo === "numeros" && e.foto.estilo === "numeros" && e.base === "foto") await poner(hojaColores(e, geo, rec, k, titulo), "colores");
      } catch (err) { console.error(err); }
    }, 200);
    return () => { vivo = false; clearTimeout(t); };
  }, [e, geo, rec, ver, titulo]);
  const alternar = (i) => { const s = new Set(elegidas); s.has(i) ? s.delete(i) : s.add(i); onElegidas(s); };
  return html`<div style="flex:1;display:flex;flex-direction:column;min-height:0;">
    <div class="mu-fila" style="flex-wrap:wrap;gap:8px 16px;padding:11px 18px;border-bottom:1px solid ${BORDE};font-size:13px;font-weight:600;color:${TINTA2};">
      <span style="flex:1;min-width:230px;">Imprime al 100 %: la regla de cada hoja debe medir 5 cm. ¿Se dañó una hoja? Márcala y descarga solo esa.</span>
      ${elegidas.size > 0 && html`<button class="mu-hb" onClick=${() => onElegidas(new Set())}>Quitar marcas</button><button class="mu-btn mu-prim" disabled=${!!ocupado} onClick=${(ev) => onDescargar(ev, [...elegidas].sort((a, b) => a - b))}>${IC.pdf} Descargar ${elegidas.size} ${elegidas.size === 1 ? "hoja" : "hojas"}</button>`}
      <div style="width:180px;"><${Segmento} opciones=${[[false, "Pequeñas"], [true, "Grandes"]]} valor=${grandes} onCambio=${setGrandes}/></div>
    </div>
    <div class="mu-hojas" style=${`grid-template-columns:repeat(auto-fill,minmax(min(100%,${grandes ? 480 : 220}px),1fr));`}>
      ${!urls.length && html`<p class="mu-nota">Preparando las hojas…</p>`}
      ${urls.map(({ u, que }) => { const p = geo.partes[que]; return html`<figure key=${que} class="mu-hoja" style=${elegidas.has(que) ? `outline:3px solid ${NARANJA};` : ""}><img src=${u} style=${`aspect-ratio:${geo.pag.w}/${geo.pag.h};`} alt=${p ? "Hoja " + p.n : "Hoja guía"}/>
        <figcaption>${p ? html`<label class="mu-fila" style="cursor:pointer;"><input type="checkbox" checked=${elegidas.has(que)} onChange=${() => alternar(que)}/><span>Hoja ${p.n}${e.hojas[que] && e.hojas[que].nombre ? " · " + e.hojas[que].nombre : ""}${vacia(e, que) ? " · por completar" : ""}</span></label>` : que === "guia" ? "Hoja guía de armado" : "Guía de colores"}</figcaption></figure>`; })}
    </div></div>`;
}

/* ---------- editor ---------- */

const NOMBRE = { imagen: "Imagen", texto: "Texto", linea: "Línea", forma: "Figura", zona: "Actividad" };
const TITULO_BASE = (e) => (e.base === "diseno" ? disenoPorId(e.diseno.id).nombre : "Mural grupal");

export default function EditorMurales({ sesion, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(null), [cargando, setCargando] = useState(!!artefactoId), [docId, setDocId] = useState(artefactoId || null), [creado, setCreado] = useState(null);
  const [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(""), [guardadoEn, setGuardadoEn] = useState(0);
  const [galeria, setGaleria] = useState(!artefactoId), [estiloIni, setEstiloIni] = useState("colorear"), [pestana, setPestana] = useState("disenar"), [menu, setMenu] = useState("");
  const [sel, setSel] = useState(null), [hojaSel, setHojaSel] = useState(null), [editando, setEditando] = useState(null), [zoom, setZoom] = useState(1);
  const [ver, setVer] = useState(0), [rec, setRec] = useState(null), [procesando, setProcesando] = useState(false), [elegidas, setElegidas] = useState(new Set());
  const imgs = useRef(new Map()), blobs = useRef(new Map()), pasado = useRef([]), futuro = useRef([]), ultimo = useRef({ clave: "", t: 0 }), menuRef = useRef(null), recRef = useRef(null);

  const claveGeo = e ? [e.hoja, e.giro, e.cols, e.filas, e.conexion, e.forma, e.forma === "circulo" && e.anillos].join() : "";
  const geo = useMemo(() => (e ? construir(e) : null), [claveGeo]);
  const itemSel = (e && e.items.find(i => i.id === sel)) || null;

  /* --- cambios con historial --- */
  function cambiar(fn, clave = "") {
    setE(prev => {
      const sig = fn(prev); if (sig === prev) return prev;
      const t = Date.now();
      if (!(clave && ultimo.current.clave === clave && t - ultimo.current.t < 1200)) { pasado.current.push(prev); if (pasado.current.length > 80) pasado.current.shift(); futuro.current = []; }
      ultimo.current = { clave, t }; return sig;
    });
    setSucio(true);
  }
  const cortar = () => { ultimo.current = { clave: "", t: 0 }; };
  function deshacer() { if (!pasado.current.length) return; const p = pasado.current.pop(); cortar(); setE(a => { futuro.current.push(a); return p; }); setSucio(true); }
  function rehacer() { if (!futuro.current.length) return; const p = futuro.current.pop(); cortar(); setE(a => { pasado.current.push(a); return p; }); setSucio(true); }
  const poner = (c, clave) => cambiar(p => ({ ...p, ...c }), clave);
  const ponerFoto = (c, clave = Object.keys(c)[0]) => cambiar(p => ({ ...p, foto: { ...p.foto, ...c } }), "foto-" + clave);
  const ponerDiseno = (c, clave) => cambiar(p => { const n = { ...p, diseno: { ...p.diseno, ...c } }; return p.tocado ? n : { ...n, items: itemsDeDiseno(n, construir(n)) }; }, clave);
  const ponerMural = (c) => { cortar(); setElegidas(new Set()); setSel(null); cambiar(p => redimensionar(p, c)); if (c.cols || c.filas || c.forma || c.anillos) setHojaSel(null); };
  const ponerForma = (forma) => { if (forma !== e.forma) ponerMural({ forma, ...(forma === "circulo" ? { foto: { ...e.foto, ajuste: "cubrir" } } : {}) }); };
  const ponerItems = (fn, clave) => cambiar(p => ({ ...p, tocado: true, items: fn(p.items, p) }), clave);
  const modItem = (id, c, clave = "item") => ponerItems(xs => xs.map(i => (i.id === id ? { ...i, ...c } : i)), clave + id);
  const ponerHoja = (i, c, clave = "") => cambiar(p => ({ ...p, hojas: Array.from({ length: Math.max(p.hojas.length, i + 1) }, (_, j) => (j === i ? { ...(p.hojas[j] || {}), ...c } : p.hojas[j] || {})) }), clave);
  const ponerVacias = (fn) => { cortar(); cambiar(p => ({ ...p, hojas: geo.partes.map(q => ({ ...(p.hojas[q.i] || {}), vacia: fn(q) })) })); };

  /* --- foto procesada (contorno, números, mejora) --- */
  const clave = e && e.base === "foto" && geo ? F.claveFoto(e.foto, geo) : "";
  const imgFoto = e && e.foto.img ? imgs.current.get(e.foto.img) : null;
  useEffect(() => {
    if (!clave || !imgFoto) { setProcesando(false); if (recRef.current) { recRef.current = null; setRec(null); } return; }
    if (recRef.current && recRef.current.clave === clave) return;
    let vivo = true; setProcesando(true);
    const t = setTimeout(async () => {
      try { const r = await F.procesar(e.foto, imgFoto, geo); if (!vivo) return; recRef.current = { ...(r || { tipo: "igual" }), clave }; setRec(recRef.current); }
      catch (err) { console.error(err); if (vivo) avisar("No se pudo preparar la foto en este estilo. Prueba con otra foto."); }
      if (vivo) setProcesando(false);
    }, 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [clave, ver]);
  // Un resultado de otro tamaño o de otro estilo no sirve; con otro nivel de detalle se muestra mientras llega el nuevo.
  const base7 = (c) => c.split("|").slice(0, 8).join("|"), recOk = rec && clave && base7(rec.clave) === base7(clave) && (rec.tipo !== "numeros" || rec.clave.split("|").slice(-2).join() === clave.split("|").slice(-2).join()) ? rec : null;

  useEffect(() => { document.fonts && document.fonts.ready.then(() => setVer(v => v + 1)); }, []);
  useEffect(() => {
    if (!artefactoId) return; let vivo = true;
    (async () => {
      try {
        const s = await getDoc(doc(db, "usuarios", uidU, "artefactos", artefactoId)); if (!vivo) return;
        if (!s.exists()) { await avisar("Puede que se haya eliminado.", "No se encontró este artefacto"); onSalir(); return; }
        const d = s.data(); if (d.tipo !== TIPO) { await avisar("Este artefacto no es un mural."); onSalir(); return; }
        setE(deserializar(JSON.parse(d.contenido || "{}")).e); setCreado(d.creado || null); setGuardadoEn(d.editado || 0); setGaleria(false);
      } catch (err) { console.error(err); if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir el mural"); onSalir(); } } finally { if (vivo) setCargando(false); }
    })();
    return () => { vivo = false; };
  }, [artefactoId]);
  useEffect(() => { if (!sucio) return; const f = (ev) => { ev.preventDefault(); ev.returnValue = ""; }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [sucio]);
  useEffect(() => () => { for (const i of imgs.current.values()) if (i.src.startsWith("blob:")) URL.revokeObjectURL(i.src); }, []);
  useEffect(() => {
    if (!menu) return;
    const f = (ev) => { if (menuRef.current && !menuRef.current.contains(ev.target)) setMenu(""); }, g = (ev) => { if (ev.key === "Escape") setMenu(""); };
    document.addEventListener("pointerdown", f, true); document.addEventListener("keydown", g);
    return () => { document.removeEventListener("pointerdown", f, true); document.removeEventListener("keydown", g); };
  }, [menu]);
  useEffect(() => {
    if (!e || galeria) return;
    const f = (ev) => {
      if (enCampo(ev.target)) return; const c = ev.ctrlKey || ev.metaKey, q = ev.key.toLowerCase();
      if (c && q === "z") { ev.preventDefault(); ev.shiftKey ? rehacer() : deshacer(); return; }
      if (c && q === "y") { ev.preventDefault(); rehacer(); return; }
      if (!itemSel || pestana !== "disenar") return;
      if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); quitar(itemSel.id); return; }
      if (ev.key === "Escape") { setSel(null); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      if (d) { ev.preventDefault(); const s = ev.shiftKey ? 2 : 0.2; modItem(itemSel.id, { x: itemSel.x + (d[0] * s) / geo.W, y: itemSel.y + (d[1] * s) / geo.H }, "flechas"); }
    };
    const pegar = (ev) => { if (enCampo(ev.target)) return; const a = imagenDe(ev.clipboardData && ev.clipboardData.files); if (a) { ev.preventDefault(); agregarImagen(a); } };
    window.addEventListener("keydown", f); window.addEventListener("paste", pegar);
    return () => { window.removeEventListener("keydown", f); window.removeEventListener("paste", pegar); };
  });

  /* --- empezar --- */
  async function nuevaImagen(archivo) { const im = await cargarImagen(archivo), id = A.nuevoId(); imgs.current.set(id, im); blobs.current.set(id, archivo); setVer(v => v + 1); return { id, w: im.naturalWidth, h: im.naturalHeight }; }
  const confirmarCambio = async () => !e || !sucio || (await confirmar({ titulo: "¿Cambiar la base del mural?", mensaje: "Se reemplazan el diseño y sus textos. Las hojas y los nombres se conservan. Puedes deshacerlo.", aceptar: "Cambiar" }));
  function abrir(n) {
    if (e) { pasado.current.push(e); futuro.current = []; } cortar();
    setE(n); setSucio(true); setGaleria(false); setPestana("disenar"); setSel(null); setHojaSel(null); setEditando(null); setZoom(1);
    setTimeout(() => { for (const x of document.querySelectorAll(".mu-raiz, .mu-cuerpo")) x.scrollTop = 0; window.scrollTo(0, 0); }, 0);
  }
  const conservar = () => (e ? { titulo: e.titulo, hoja: e.hoja, giro: e.giro, cols: e.cols, filas: e.filas, forma: e.forma, anillos: e.anillos, conexion: e.conexion, calidad: e.calidad, guia: e.guia, hojas: e.hojas.map(h => ({ nombre: (h || {}).nombre })) } : {});
  async function empezarFoto(archivo) {
    if (!(await confirmarCambio())) return;
    try {
      const r = await nuevaImagen(archivo), n = estadoNuevo("foto", conservar()), foto = { ...FOTO_BASE, img: r.id, w: r.w, h: r.h };
      abrir({ ...n, ...mejorDistribucion(n, n.cols * n.filas, r.w / r.h), foto });
    } catch (err) { avisar(err.message); }
  }
  async function cambiarArchivoFoto() {
    const a = await elegirArchivo("image/*"); if (!a) return;
    try { const r = await nuevaImagen(a); cortar(); const misma = Math.abs(r.w / r.h - e.foto.w / e.foto.h) < 0.01; ponerFoto({ img: r.id, w: r.w, h: r.h, ...(misma ? {} : { fx: 0.5, fy: 0.5, zoom: 1 }) }); } catch (err) { avisar(err.message); }
  }
  async function empezarDiseno(id) { if (!(await confirmarCambio())) return; const n = estadoNuevo("diseno", conservar()); n.diseno = { ...n.diseno, id, estilo: estiloIni }; if (disenoPorId(id).circular) n.forma = "circulo"; n.items = itemsDeDiseno(n, construir(n)); abrir(n); }
  async function empezarLibre(forma) { if (await confirmarCambio()) abrir({ ...estadoNuevo("libre", conservar()), forma }); }

  /* --- textos, figuras y actividades --- */
  const centro = () => { const p = hojaSel != null && geo.partes[hojaSel]; return p ? [p.zona.x / geo.W, p.zona.y / geo.H] : [0.5, 0.5]; };
  function agregar(it) { cortar(); const n = { id: A.nuevoId(), rot: 0, x: centro()[0], y: centro()[1], ...it }; ponerItems(xs => [...xs, n]); setSel(n.id); setPestana("disenar"); return n; }
  function agregarTexto() { const n = agregar({ tipo: "texto", texto: "Escribe aquí", tam: geo.ph * 0.08, fuente: "fraunces", color: "#2a1d14", negrita: true }); setTimeout(() => setEditando(n.id), 30); }
  async function agregarImagen(a, p) {
    try { const r = await nuevaImagen(a), w = Math.min(geo.pw * 0.7, (geo.ph * 0.7 * r.w) / r.h); agregar({ tipo: "imagen", img: r.id, w, h: (w * r.h) / r.w, borde: "ninguno", ...(p ? { x: p[0] / geo.W, y: p[1] / geo.H } : {}) }); } catch (err) { avisar(err.message); }
  }
  const quitar = (id) => { cortar(); ponerItems(xs => xs.filter(i => i.id !== id)); setSel(null); setEditando(null); };
  const orden = (it, d) => { cortar(); ponerItems(xs => { const r = xs.filter(i => i.id !== it.id); return d > 0 ? [...r, it] : [it, ...r]; }); };
  function duplicar(it) { agregar({ ...it, id: A.nuevoId(), x: it.x + 1.5 / geo.W, y: it.y + 1.5 / geo.H }); }
  function consignasEnTodas() { const faltan = geo.partes.filter(p => !consignaEn(e, geo, p.i)); if (!faltan.length) { avisar("Todas las hojas ya tienen su recuadro. Toca una hoja para cambiar su consigna."); return; } cortar(); ponerItems(xs => [...xs, ...faltan.map(p => consignaDe(geo, p.i, "escribir", "Hoja " + p.n + ": escribe aquí la consigna"))]); }
  const cons = e && hojaSel != null ? consignaEn(e, geo, hojaSel) : null;

  /* --- guardar, abrir, PDF --- */
  const tituloFinal = () => (e.titulo || "").trim() || TITULO_BASE(e);
  async function guardar(ev) {
    const ancla = ev.currentTarget, titulo = tituloFinal(); setOcupado("guardar");
    try {
      const contenido = JSON.stringify(serializar({ ...e, titulo }));
      if (contenido.length > MAX_NUBE) { await avisar("Tiene demasiados elementos para la nube. Usa «Descargar archivo de ajustes».", "No se pudo guardar"); return; }
      const id = docId || uid(), ahora = Date.now(), c = document.createElement("canvas"); c.width = 320; c.height = 212;
      const x = c.getContext("2d"), m = lienzoMural(e, geo, recOk, imgs.current, 300, 192); x.fillStyle = "#f0e6d8"; x.fillRect(0, 0, 320, 212); x.drawImage(m, (320 - m.width) / 2, (212 - m.height) / 2);
      const mini = c.toDataURL("image/jpeg", 0.8), datos = { titulo, mesa: MESA, tipo: TIPO, contenido, miniatura: mini.length <= 100000 ? mini : "", creado: creado || ahora, editado: ahora };
      await setDoc(doc(db, "usuarios", uidU, "artefactos", id), datos);
      setDocId(id); setCreado(datos.creado); setSucio(false); setGuardadoEn(ahora); if (!e.titulo.trim()) setE(p => ({ ...p, titulo }));
      history.replaceState(null, "", "#/" + MESA + "/" + TIPO + "?a=" + encodeURIComponent(id));
      notificar(imagenesUsadas(e).size ? "Guardado (las fotos no se guardan en la nube)" : "Guardado en tus artefactos", ancla);
    } catch (err) { console.error(err); notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error"); } finally { setOcupado(""); }
  }
  /** PDF hoja por hoja: cada lienzo se convierte y se libera antes de seguir. `solo` = hojas sueltas. */
  async function descargarPDF(ev, solo = null) {
    const ancla = ev.currentTarget, titulo = tituloFinal();
    if (e.base === "foto" && !imgFoto) { await avisar("Las fotos no se guardan en la nube. Vuelve a elegir la foto en el panel de la derecha.", "Falta la foto del mural"); return; }
    const faltan = e.items.filter(i => i.tipo === "imagen" && i.img && !imgs.current.has(i.img)).length;
    if (faltan && !(await confirmar({ titulo: faltan === 1 ? "Falta 1 imagen" : "Faltan " + faltan + " imágenes", mensaje: "Las imágenes no se guardan en la nube y hay que volver a elegirlas. En su lugar saldrá un recuadro para pegar una foto.", aceptar: "Descargar así" }))) return;
    setOcupado("Preparando…"); await new Promise(r => setTimeout(r, 30));
    try {
      await marcaLista;
      let r = recRef.current; if (clave && (!r || r.clave !== clave)) { r = { ...((await F.procesar(e.foto, imgFoto, geo)) || { tipo: "igual" }), clave }; recRef.current = r; setRec(r); }
      if (!clave) r = null;
      const k = e.calidad / 2.54, hojas = [], partes = solo || geo.partes.map(p => p.i);
      const meter = async (c) => { const b = await new Promise((ok, mal) => c.toBlob(x => (x ? ok(x) : mal(new Error("Sin memoria"))), "image/jpeg", 0.92)); hojas.push({ jpg: new Uint8Array(await b.arrayBuffer()), width: c.width, height: c.height }); c.width = c.height = 1; };
      if (!solo && e.guia) await meter(hojaGuia(e, geo, r, imgs.current, 200 / 2.54, titulo));
      if (!solo && r && r.tipo === "numeros") await meter(hojaColores(e, geo, r, 200 / 2.54, titulo));
      for (const [j, i] of partes.entries()) { setOcupado("Hoja " + (j + 1) + " de " + partes.length); await new Promise(q => setTimeout(q, 0)); await meter(hojaMural(e, geo, r, imgs.current, i, k, titulo)); }
      descargar(crearPDF(hojas, geo.pag, titulo), nombreArchivo(titulo + (solo ? " hojas " + solo.map(i => i + 1).join("-") : ""), ".pdf"));
      notificar("PDF descargado (" + hojas.length + (hojas.length === 1 ? " hoja)" : " hojas)"), ancla);
    } catch (err) { console.error(err); await avisar("Prueba con la calidad «Liviana» o con menos hojas.", "No se pudo crear el PDF"); } finally { setOcupado(""); }
  }
  async function descargarAjustes(ev) {
    const ancla = ev.currentTarget; setMenu("");
    try {
      const fotos = []; for (const id of imagenesUsadas(e)) if (blobs.current.has(id)) fotos.push({ id, data: await leerDataURL(blobs.current.get(id)) });
      descargar(new Blob([JSON.stringify(serializar({ ...e, titulo: tituloFinal() }, fotos))], { type: "application/json" }), nombreArchivo(tituloFinal(), ".crea.json"));
    } catch (err) { console.error(err); notificar("No se pudo crear el archivo", ancla, "error"); }
  }
  async function abrirAjustes() {
    setMenu(""); const a = await elegirArchivo(".json,application/json"); if (!a) return; let r;
    try { r = deserializar(JSON.parse(await a.text())); } catch (err) { await avisar(err instanceof SyntaxError ? "El archivo está dañado o no es un archivo de ajustes." : err.message); return; }
    if (sucio && !(await confirmar({ titulo: "¿Reemplazar lo que estás editando?", mensaje: "Los cambios sin guardar se perderán.", aceptar: "Abrir archivo", peligro: true }))) return;
    for (const i of r.imagenes) { try { const b = await (await fetch(i.data)).blob(); imgs.current.set(i.id, await cargarImagen(b)); blobs.current.set(i.id, b); } catch (err) { console.error(err); } }
    pasado.current = []; futuro.current = []; setE(null); setVer(v => v + 1); setTimeout(() => abrir(r.e), 0);
  }
  async function salir() { if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return; setSucio(false); onSalir(); }

  /* --- vista --- */
  if (cargando) return html`<div class="mu-raiz"><p style="margin:auto;font-weight:700;color:${TINTA3};">Abriendo tu mural…</p></div>`;
  const enInicio = !e || galeria;
  const barra = html`<div class="mu-barra">
    <button class="mu-btn mu-osc" onClick=${e && galeria ? () => setGaleria(false) : salir}>${IC.volver}<span>${e && galeria ? "Volver al mural" : "Mesa"}</span></button>
    ${enInicio ? html`<h1 style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;margin:0;flex:1;">Murales Grupales</h1><button class="mu-btn mu-osc" onClick=${abrirAjustes}>Abrir archivo de ajustes</button>` : html`
      <input class="mu-titulo" value=${e.titulo} maxlength="120" aria-label="Nombre del mural" placeholder=${"Nombre del mural (p. ej. " + TITULO_BASE(e) + " de 5.º B)"} onInput=${(ev) => poner({ titulo: ev.target.value }, "titulo")}/>
      <span style="font-size:12px;color:oklch(78% 0.03 60);font-weight:600;flex:1;">${sucio ? "Cambios sin guardar" : guardadoEn ? "Guardado " + haceCuanto(guardadoEn) : ""}</span>
      <div style="position:relative;" ref=${menu === "ajustes" ? menuRef : null}><button class="mu-btn mu-osc" aria-label="Más opciones" onClick=${() => setMenu(menu === "ajustes" ? "" : "ajustes")}>${IC.ajustes}</button>
        ${menu === "ajustes" && html`<div class="mu-menu"><button onClick=${descargarAjustes}>Descargar archivo de ajustes (con las fotos)</button><button onClick=${abrirAjustes}>Abrir un archivo de ajustes…</button></div>`}</div>
      <button class="mu-btn mu-osc" onClick=${guardar} disabled=${!!ocupado}>${IC.guardar}<span>${ocupado === "guardar" ? "Guardando…" : "Guardar"}</span></button>
      <button class="mu-btn mu-prim" onClick=${(ev) => descargarPDF(ev)} disabled=${!!ocupado}>${IC.pdf}<span>${ocupado && ocupado !== "guardar" ? ocupado : "Descargar PDF"}</span></button>`}
  </div>`;
  if (enInicio) return html`<div class="mu-raiz">${barra}<${Inicio} onFoto=${empezarFoto} onDiseno=${empezarDiseno} onLibre=${empezarLibre} estilo=${estiloIni} onEstilo=${setEstiloIni}/></div>`;

  const N = e.cols * e.filas, f = e.foto, d = disenoPorId(e.diseno.id), ppp = F.pppFoto(f, geo.W, geo.H), q = F.calidad(ppp), deColor = f.estilo === "color" || f.estilo === "tenue";
  const nitidas = e.base === "foto" && deColor && q.nivel < 3 ? hojasNitidas(e, f) : 0, s = itemSel, mod = (c, cl) => modItem(s.id, c, cl), maxM = Math.max(geo.W, geo.H);
  const extra = (e.guia ? 1 : 0) + (e.base === "foto" && f.estilo === "numeros" ? 1 : 0), sinFoto = e.base === "foto" && !imgFoto;
  const Menu = (id, icono, rotulo, ops) => html`<div style="position:relative;" ref=${menu === id ? menuRef : null}><button class=${"mu-hb" + (menu === id ? " on" : "")} onClick=${() => setMenu(menu === id ? "" : id)}>${icono} ${rotulo}</button>${menu === id && html`<div class="mu-menu" style="left:0;right:auto;">${ops.map(([k, n, fn]) => html`<button key=${k} onClick=${() => { setMenu(""); fn(); }}>${n}</button>`)}</div>`}</div>`;
  const fondoPanel = html`<div class="mu-fila" style="gap:16px;flex-wrap:wrap;"><${Color} etiqueta="Color de fondo" valor=${e.fondo.color} onCambio=${(v) => poner({ fondo: { ...e.fondo, color: v } }, "fondo")}/>${e.fondo.patron !== "liso" && html`<${Color} etiqueta="Color del patrón" valor=${e.fondo.color2} onCambio=${(v) => poner({ fondo: { ...e.fondo, color2: v } }, "fondo2")}/>`}</div>
    <div style="margin-top:9px;"><${Lista} rotulo="Patrón de fondo" opciones=${A.PATRONES} valor=${e.fondo.patron} onCambio=${(v) => poner({ fondo: { ...e.fondo, patron: v } })}/></div>`;

  return html`<div class="mu-raiz">${barra}<div class="mu-cuerpo">
    <section class="mu-trabajo">
      <div class="mu-pestanas">${[["disenar", "Diseñar"], ["3d", "Ver en 3D"], ["hojas", "Hojas para imprimir (" + (N + extra) + ")"]].map(([id, t]) => html`<button key=${id} class=${"mu-pest" + (pestana === id ? " on" : "")} onClick=${() => setPestana(id)}>${t}</button>`)}</div>
      <div class="mu-area">
        ${pestana === "disenar" && html`
          <div class="mu-herr">
            <button class="mu-hb" onClick=${agregarTexto}>${IC.texto} Texto</button>
            ${Menu("actividad", IC.actividad, "Actividad", Object.entries(A.ZONAS).map(([k, n]) => [k, n, () => agregar({ ...consignaDe(geo, 0, k, n), id: A.nuevoId(), x: centro()[0], y: centro()[1] })]))}
            <button class="mu-hb" onClick=${async () => { const a = await elegirArchivo("image/*"); if (a) agregarImagen(a); }}>${IC.foto} Imagen</button>
            ${Menu("figura", IC.figura, "Figura", Object.entries(A.FORMAS).map(([k, n]) => [k, n, () => agregar({ tipo: "forma", forma: k, w: geo.pw * (k === "cinta" || k === "etiqueta" ? 0.7 : 0.4), h: geo.pw * (k === "cinta" || k === "etiqueta" ? 0.22 : 0.4), color: "#ffffff", borde: "#2a1d14" })]))}
            <button class="mu-hb" onClick=${() => agregar({ tipo: "linea", w: geo.pw, estilo: "continua", grosor: 0.2, color: "#3b2f2a" })}>${IC.linea} Línea</button>
            <span style="flex:1;"></span>
            <button class="mu-hb" aria-label="Alejar" disabled=${zoom <= 1} onClick=${() => setZoom(z => Math.max(1, z / 1.5))}>${IC.menos}</button><span class="mu-val" style="min-width:42px;text-align:center;">${pct(zoom)}</span><button class="mu-hb" aria-label="Acercar" disabled=${zoom >= 5} onClick=${() => setZoom(z => Math.min(5.0625, z * 1.5))}>${IC.mas}</button>
            <button class="mu-hb" onClick=${deshacer} disabled=${!pasado.current.length} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">${IC.deshacer}</button><button class="mu-hb" onClick=${rehacer} disabled=${!futuro.current.length} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">${IC.rehacer}</button>
          </div>
          <${Mesa} e=${e} geo=${geo} rec=${recOk} imgs=${imgs.current} ver=${ver} sel=${sel} onSel=${setSel} hojaSel=${hojaSel} onHoja=${(i) => setHojaSel(i)} onMod=${modItem} onFin=${cortar} onSoltar=${agregarImagen} editando=${editando} onEditar=${(id) => { setEditando(id); if (id) setSel(id); }} zoom=${zoom}/>
          <div class="mu-ayuda" role="status">${procesando ? "Preparando la foto…" : "Toca una hoja para asignarla o darle una consigna. Doble clic en un texto para escribir. Las líneas punteadas son las uniones."}</div>`}
        ${pestana === "3d" && html`<${Panel3D} e=${e} geo=${geo} rec=${recOk} imgs=${imgs.current} ver=${ver}/>`}
        ${pestana === "hojas" && html`<${Hojas} e=${e} geo=${geo} rec=${recOk} imgs=${imgs.current} ver=${ver} titulo=${tituloFinal()} elegidas=${elegidas} onElegidas=${setElegidas} onDescargar=${descargarPDF} ocupado=${ocupado}/>`}
      </div>
    </section>

    <aside class="mu-panel">
      ${s && html`<div class="mu-sec" style="background:oklch(98% 0.014 70);"><h3>${NOMBRE[s.tipo]}</h3>
        ${s.tipo === "texto" && html`<textarea class="mu-txt" rows="3" aria-label="Texto" value=${s.texto} maxlength="600" onInput=${(ev) => mod({ texto: ev.target.value }, "texto")}></textarea>
          <div style="margin-top:8px;"><${Lista} rotulo="Letra" opciones=${A.FUENTES} valor=${s.fuente} onCambio=${(v) => mod({ fuente: v })}/></div>
          <${Rango} etiqueta="Tamaño de letra" valor=${s.tam} min="0.4" max=${Math.max(geo.ph * 0.6, s.tam)} onCambio=${(v) => mod({ tam: v })}/>
          <div style="margin-top:9px;"><${Segmento} opciones=${Object.entries(A.ALINEAR)} valor=${s.alinear || "centro"} onCambio=${(v) => mod({ alinear: v })}/></div>
          <div class="mu-fila" style="gap:16px;flex-wrap:wrap;"><${Color} etiqueta="Color" valor=${s.color} onCambio=${(v) => mod({ color: v })}/><${Casilla} etiqueta="Negrita" valor=${!!s.negrita} onCambio=${(v) => mod({ negrita: v })}/><${Casilla} etiqueta="Contorno" valor=${!!s.contorno} onCambio=${(v) => mod({ contorno: v ? "#ffffff" : undefined })}/></div>
          ${s.contorno && html`<${Color} etiqueta="Color del contorno" valor=${s.contorno} onCambio=${(v) => mod({ contorno: v })}/>`}
          <button class="mu-hb" style="margin-top:9px;" onClick=${() => mod({ color: "#ffffff", contorno: "#1f1712", negrita: true })}>Letras huecas para colorear</button>`}
        ${s.tipo === "zona" && html`<${Lista} rotulo="Tipo de actividad" opciones=${A.ZONAS} valor=${s.zona} onCambio=${(v) => mod({ zona: v, ...(Object.values(A.ZONAS).includes(s.texto) ? { texto: A.ZONAS[v] } : {}) })}/>
          <textarea class="mu-txt" style="margin-top:8px;" rows="2" aria-label="Indicación o pregunta" value=${s.texto} maxlength="400" placeholder="Indicación o pregunta" onInput=${(ev) => mod({ texto: ev.target.value }, "texto")}></textarea>
          <${Rango} etiqueta="Tamaño de letra" valor=${s.tam} min="0.4" max="3" paso="0.05" onCambio=${(v) => mod({ tam: v })}/>
          <${Rango} etiqueta="Ancho" valor=${s.w} min="3" max=${Math.max(geo.W, s.w)} onCambio=${(v) => mod({ w: v })}/><${Rango} etiqueta="Alto" valor=${s.h} min="2" max=${Math.max(geo.H, s.h)} onCambio=${(v) => mod({ h: v })}/>
          ${(s.zona === "escribir" || s.zona === "responder") && html`<${Rango} etiqueta="Separación entre renglones" valor=${s.renglon || 1.1} min="0.7" max="3" paso="0.05" fmt=${(v) => num(v, 2) + " cm"} onCambio=${(v) => mod({ renglon: v })}/>`}
          <div class="mu-fila" style="gap:16px;"><${Color} etiqueta="Color" valor=${s.color} onCambio=${(v) => mod({ color: v })}/><${Casilla} etiqueta="Fondo blanco" valor=${s.fondo !== false} onCambio=${(v) => mod({ fondo: v ? undefined : false })}/></div>`}
        ${s.tipo === "imagen" && html`${s.img && imgs.current.has(s.img) ? (() => { const im = imgs.current.get(s.img), r = Math.min(im.naturalWidth / s.w, im.naturalHeight / s.h) * 2.54; return r < 120 && html`<p class="mu-nota" style="color:${ROJO};margin-top:0;">A este tamaño se verá borrosa (${Math.round(r)} puntos por pulgada). Hazla más pequeña o usa una imagen más grande.</p>`; })() : html`<p class="mu-nota" style="margin-top:0;">Las imágenes no se guardan en la nube: vuelve a elegirla.</p>`}
          <button class="mu-hb" style="margin-top:6px;" onClick=${async () => { const a = await elegirArchivo("image/*"); if (!a) return; try { const r = await nuevaImagen(a); mod({ img: r.id, h: (s.w * r.h) / r.w }); } catch (err) { avisar(err.message); } }}>${IC.foto} Cambiar imagen</button>
          <div style="margin-top:9px;"><${Lista} rotulo="Borde" opciones=${A.BORDES_FOTO} valor=${s.borde} onCambio=${(v) => mod({ borde: v })}/></div>`}
        ${s.tipo === "forma" && html`<${Lista} rotulo="Figura" opciones=${A.FORMAS} valor=${s.forma} onCambio=${(v) => mod({ forma: v })}/>
          <div class="mu-fila" style="gap:16px;flex-wrap:wrap;"><${Color} etiqueta="Relleno" valor=${s.color} onCambio=${(v) => mod({ color: v, sinRelleno: undefined })}/><${Casilla} etiqueta="Borde" valor=${!!s.borde} onCambio=${(v) => mod({ borde: v ? "#2a1d14" : undefined, sinRelleno: undefined })}/></div>${s.borde && html`<${Color} etiqueta="Color del borde" valor=${s.borde} onCambio=${(v) => mod({ borde: v })}/>`}`}
        ${(s.tipo === "forma" || s.tipo === "imagen") && html`<${Rango} etiqueta="Ancho" valor=${s.w} min="0.5" max=${Math.max(geo.W, s.w)} onCambio=${(v) => mod({ w: v })}/><${Rango} etiqueta="Alto" valor=${s.h} min="0.5" max=${Math.max(geo.H, s.h)} onCambio=${(v) => mod({ h: v })}/>`}
        ${s.tipo === "linea" && html`<${Lista} rotulo="Tipo de línea" opciones=${A.LINEAS} valor=${s.estilo} onCambio=${(v) => mod({ estilo: v })}/><${Rango} etiqueta="Largo" valor=${s.w} min="1" max=${Math.max(maxM * 1.4, s.w)} onCambio=${(v) => mod({ w: v })}/><${Rango} etiqueta="Grosor" valor=${s.grosor} min="0.03" max="3" paso="0.01" fmt=${(v) => num(v * 10) + " mm"} onCambio=${(v) => mod({ grosor: v })}/><${Color} etiqueta="Color" valor=${s.color} onCambio=${(v) => mod({ color: v })}/>`}
        <${Rango} etiqueta="Giro" valor=${s.rot || 0} min="-180" max="180" paso="1" fmt=${(v) => Math.round(v) + "°"} onCambio=${(v) => mod({ rot: v })}/>
        <div class="mu-fila" style="margin-top:12px;gap:6px;flex-wrap:wrap;"><button class="mu-hb" onClick=${() => duplicar(s)}>${IC.duplicar} Duplicar</button><button class="mu-hb" onClick=${() => orden(s, 1)} title="Traer al frente" aria-label="Traer al frente">${IC.frente}</button><button class="mu-hb" onClick=${() => orden(s, -1)} title="Enviar atrás" aria-label="Enviar atrás">${IC.atras}</button><button class="mu-hb" style="color:${ROJO};" onClick=${() => quitar(s.id)}>${IC.borrar} Eliminar</button></div>
      </div>`}

      ${hojaSel != null && geo.partes[hojaSel] && html`<div class="mu-sec" style="background:oklch(98% 0.014 70);"><div class="mu-fila"><h3 style="flex:1;margin:0;">Hoja ${hojaSel + 1}</h3><button class="mu-hb" onClick=${() => setHojaSel(null)}>Cerrar</button></div>
        <label style="display:block;margin-top:9px;"><span class="mu-lbl">Quién la hace</span><input class="mu-sel" style="margin-top:4px;" maxlength="60" placeholder="Nombre del estudiante o del equipo" value=${(e.hojas[hojaSel] || {}).nombre || ""} onInput=${(ev) => ponerHoja(hojaSel, { nombre: ev.target.value }, "nombre" + hojaSel)}/></label>
        <label style="display:block;margin-top:9px;"><span class="mu-lbl">Consigna de esta hoja</span><textarea class="mu-txt" style="margin-top:4px;" rows="2" maxlength="400" placeholder="Pregunta o tarea que sale impresa en la hoja" value=${cons ? cons.texto : ""} onInput=${(ev) => { const t = ev.target.value, i = hojaSel; ponerItems(xs => (cons ? xs.map(x => (x.id === cons.id ? { ...x, texto: t } : x)) : [...xs, consignaDe(geo, i, "escribir", t)]), "consigna" + i); }}></textarea></label>
        ${cons && html`<button class="mu-hb" style="margin-top:7px;" onClick=${() => setSel(cons.id)}>Ajustar el recuadro de la consigna</button>`}
        <${Casilla} etiqueta="Por completar: solo salen pistas en los bordes" valor=${vacia(e, hojaSel)} onCambio=${(v) => ponerHoja(hojaSel, { vacia: v })}/>
      </div>`}

      <div class="mu-sec"><h3>Hojas del mural</h3>
        <div style="margin-bottom:10px;"><${Segmento} opciones=${Object.entries(FORMAS_MURAL)} valor=${e.forma} onCambio=${ponerForma}/></div>
        <div class="mu-caja" style="margin:0 0 12px;background:oklch(96.5% 0.02 70);display:flex;align-items:baseline;gap:8px;"><b style="font-size:19px;font-variant-numeric:tabular-nums;">${medidaTxt(geo)}</b><span style="color:${TINTA2};">mural armado</span></div>
        <span class="mu-lbl">Cantidad de hojas</span>
        <div class="mu-chips">${CANTIDADES.map(n => html`<button key=${n} type="button" class=${"mu-chip" + (n === N ? " on" : "")} aria-pressed=${n === N} onClick=${() => { if (n === N) return; if (e.base === "foto") ponerMural(mejorDistribucion(e, n, f.w / f.h)); else { const [c, r] = distribuciones(n).filter(([a, b]) => a >= b)[0]; ponerMural({ cols: c, filas: r }); } }}>${n}</button>`)}</div>
        ${e.forma === "circulo" ? html`<div style="margin-top:11px;"><span class="mu-lbl">Anillos, del centro hacia afuera</span>
          <div class="mu-chips">${opcionesAnillos(e, N).map(a => { const on = a.join() === geo.anillos.join(); return html`<button key=${a.join()} type="button" class=${"mu-chip" + (on ? " on" : "")} aria-pressed=${on} onClick=${() => ponerMural({ anillos: a })}>${a.length > 1 ? a.join(" + ") : a[0] + " porciones"}</button>`; })}</div>
          <p class="mu-nota">Los bordes se recortan en curva y las hojas se unen alrededor del centro. Cada porción se acomoda sola en el papel.</p></div>` : html`<div style="margin-top:11px;"><span class="mu-lbl">Cómo se acomodan (ancho × alto)</span>
          <div class="mu-chips">${distribuciones(N).map(([c, r]) => html`<button key=${c + "x" + r} type="button" class=${"mu-chip" + (c === e.cols ? " on" : "")} aria-pressed=${c === e.cols} onClick=${() => ponerMural({ cols: c, filas: r })}>${c} × ${r}</button>`)}</div></div>`}
        <div style="margin-top:12px;"><${Segmento} opciones=${Object.entries(HOJAS).map(([k, h]) => [k, h.nombre])} valor=${e.hoja} onCambio=${(v) => ponerMural({ hoja: v })}/></div>
        ${e.forma !== "circulo" && html`<div style="margin-top:7px;"><${Segmento} opciones=${[["v", "Hoja vertical"], ["h", "Hoja horizontal"]]} valor=${e.giro} onCambio=${(v) => ponerMural({ giro: v })}/></div>`}
        <div style="margin-top:13px;"><span class="mu-lbl">Punto de conexión</span><div style="margin-top:5px;"><${Segmento} opciones=${Object.entries(CONEXIONES).map(([k, c]) => [k, c.nombre])} valor=${e.conexion} onCambio=${(v) => ponerMural({ conexion: v })}/></div><p class="mu-nota">${CONEXIONES[e.conexion].desc}</p></div>
      </div>

      ${e.base === "foto" && html`<div class="mu-sec"><div class="mu-fila"><h3 style="flex:1;margin:0;">Foto</h3><button class="mu-hb" onClick=${() => setGaleria(true)}>Usar un diseño</button></div>
        ${sinFoto ? html`<div class="mu-caja" style="background:oklch(95.5% 0.045 75);color:oklch(38% 0.08 55);">Las fotos no se guardan en la nube. Elige de nuevo la misma foto: el encuadre se conserva.<br/><button class="mu-btn mu-prim" style="margin-top:9px;" onClick=${cambiarArchivoFoto}>${IC.foto} Elegir la foto</button></div>` : html`<button class="mu-hb" style="margin-top:10px;" onClick=${cambiarArchivoFoto}>${IC.foto} Cambiar foto</button>`}
        <div style="margin-top:10px;"><${Lista} rotulo="Cómo sale impresa" opciones=${F.ESTILOS_FOTO} valor=${f.estilo} onCambio=${(v) => { cortar(); ponerFoto({ estilo: v }); }}/></div>
        ${deColor ? html`<div class="mu-caja" style=${q.nivel >= 3 ? "background:oklch(95.5% 0.035 150);color:oklch(34% 0.09 150);" : q.nivel === 2 ? "background:oklch(95.5% 0.045 80);color:oklch(38% 0.08 60);" : "background:oklch(95% 0.035 25);color:oklch(42% 0.15 25);"}><b>Impresión: ${q.nombre}</b> (${Math.round(ppp)} puntos por pulgada). ${q.texto}
            ${q.nivel < 3 && html`<div class="mu-fila" style="flex-wrap:wrap;gap:6px;margin-top:8px;">${nitidas > 0 && nitidas < N && html`<button class="mu-hb" onClick=${() => ponerMural(mejorDistribucion(e, nitidas, f.w / f.h))}>Usar ${nitidas} hojas (nítido)</button>`}<button class="mu-hb" onClick=${() => { cortar(); ponerFoto({ estilo: "contorno" }); }}>Pasar a contorno (nítido)</button></div>`}</div>
            ${ppp < F.NITIDO && html`<${Casilla} etiqueta="Mejorar la ampliación (sin cuadros)" valor=${f.mejorar !== false} onCambio=${(v) => ponerFoto({ mejorar: v })}/>`}
            ${f.estilo === "tenue" && html`<${Rango} etiqueta="Intensidad" valor=${f.intensidad} min="0.1" max="0.6" paso="0.01" fmt=${pct} onCambio=${(v) => ponerFoto({ intensidad: v })}/>`}`
          : html`<div class="mu-caja" style="background:oklch(95.5% 0.035 150);color:oklch(34% 0.09 150);"><b>Impresión: nítida</b> en cualquier tamaño. Las líneas se trazan de nuevo para la impresión.</div>
            <${Rango} etiqueta="Detalle" valor=${f.detalle} min="0" max="1" paso="0.05" fmt=${pct} onCambio=${(v) => ponerFoto({ detalle: v })}/><${Rango} etiqueta="Grosor de las líneas" valor=${f.grosor} min="0" max="1" paso="0.05" fmt=${pct} onCambio=${(v) => ponerFoto({ grosor: v })}/>
            ${f.estilo === "numeros" && html`<${Rango} etiqueta="Colores" valor=${f.colores} min="4" max="18" paso="1" fmt=${String} onCambio=${(v) => ponerFoto({ colores: v })}/><p class="mu-nota">El PDF incluye la guía con el color de cada número.</p>`}`}
        ${e.forma !== "circulo" && html`<div style="margin-top:12px;"><${Segmento} opciones=${[["cubrir", "Llenar el mural"], ["completa", "Foto completa"]]} valor=${f.ajuste} onCambio=${(v) => { cortar(); ponerFoto({ ajuste: v }); }}/></div>`}
        <${Rango} etiqueta="Acercar" valor=${f.zoom} min="1" max="4" paso="0.02" fmt=${(v) => "× " + num(v, 2)} onCambio=${(v) => ponerFoto({ zoom: v })}/><${Rango} etiqueta="Mover a los lados" valor=${f.fx} min="0" max="1" paso="0.01" fmt=${pct} onCambio=${(v) => ponerFoto({ fx: v })}/><${Rango} etiqueta="Mover arriba o abajo" valor=${f.fy} min="0" max="1" paso="0.01" fmt=${pct} onCambio=${(v) => ponerFoto({ fy: v })}/>
        ${f.ajuste === "completa" && deColor && fondoPanel}
      </div>`}
      ${e.base === "diseno" && html`<div class="mu-sec"><div class="mu-fila"><h3 style="flex:1;margin:0;">${d.nombre}</h3><button class="mu-hb" onClick=${() => setGaleria(true)}>Cambiar</button></div>
        ${e.forma === "circulo" && !quedaRedondo(d) && html`<p class="mu-nota">Este diseño es rectangular: el círculo recorta sus esquinas y sus recuadros pasan a cada hoja. Quedan mejor los de «Murales circulares», la rueda, el mandala o la espiral.</p>`}
        <div style="margin-top:10px;"><${Lista} rotulo="Estilo del diseño" opciones=${ESTILOS_DISENO} valor=${e.diseno.estilo} onCambio=${(v) => ponerDiseno({ estilo: v })}/></div>
        ${e.diseno.estilo === "color" && html`<div style="margin-top:9px;"><${Lista} rotulo="Paleta de colores" opciones=${PALETAS} valor=${e.diseno.paleta} onCambio=${(v) => ponerDiseno({ paleta: v })}/></div>`}
        ${d.param && html`<${Rango} etiqueta=${d.param.nombre} valor=${valorParam(d, geo, e.diseno.n)} min=${d.param.min} max=${d.param.max} paso=${d.param.paso || 1} fmt=${String} onCambio=${(v) => ponerDiseno({ n: v }, "param")}/>`}
        <${Rango} etiqueta="Grosor del trazo" valor=${e.diseno.grosor} min="0.5" max="2.5" paso="0.1" fmt=${(v) => "× " + num(v)} onCambio=${(v) => ponerDiseno({ grosor: v }, "grosor")}/>
        ${e.tocado && html`<button class="mu-hb" style="margin-top:10px;" onClick=${async () => { if (await confirmar({ titulo: "¿Volver a los textos del diseño?", mensaje: "Se reemplazan los textos y actividades que hay en el mural. Puedes deshacerlo.", aceptar: "Reemplazar" })) { cortar(); setSel(null); cambiar(p => ({ ...p, tocado: false, items: itemsDeDiseno(p, geo) })); } }}>Volver a los textos del diseño</button>`}
      </div>`}
      ${e.base === "libre" && html`<div class="mu-sec"><div class="mu-fila"><h3 style="flex:1;margin:0;">Fondo</h3><button class="mu-hb" onClick=${() => setGaleria(true)}>Usar foto o diseño</button></div>${fondoPanel}</div>`}

      <div class="mu-sec"><h3>Trabajo en grupo</h3>
        <span class="mu-lbl">Qué hojas quedan por completar</span>
        <div class="mu-chips"><button class="mu-chip" onClick=${() => ponerVacias(() => false)}>Ninguna</button><button class="mu-chip" onClick=${() => ponerVacias(p => (p.c + p.r) % 2 === 1)}>Alternadas</button><button class="mu-chip" onClick=${() => ponerVacias(() => true)}>Todas</button></div>
        <p class="mu-nota">En esas hojas solo asoma el dibujo junto a las uniones: el estudiante continúa las líneas. También puedes tocar una hoja y marcarla.</p>
        <button class="mu-hb" style="margin-top:10px;" onClick=${consignasEnTodas}>${IC.actividad} Poner una consigna en cada hoja</button>
        <div style="margin-top:14px;"><span class="mu-lbl">Quién hace cada hoja</span>
          <textarea class="mu-txt" style="margin-top:5px;" rows="4" aria-label="Quién hace cada hoja" placeholder="Pega la lista del grupo: un nombre por línea, en el orden de las hojas" value=${geo.partes.map(p => (e.hojas[p.i] || {}).nombre || "").join("\n").replace(/\n+$/, "")} onChange=${(ev) => { const l = ev.target.value.split("\n"); cambiar(p => ({ ...p, hojas: geo.partes.map(x => ({ ...(p.hojas[x.i] || {}), nombre: (l[x.i] || "").trim().slice(0, 60) })) })); }}></textarea></div>
        <${Casilla} etiqueta="Incluir la hoja guía de armado" valor=${e.guia} onCambio=${(v) => poner({ guia: v })}/>
      </div>
      <div class="mu-sec"><h3>Calidad del PDF</h3><${Segmento} opciones=${[[300, "Alta (300 ppp)"], [200, "Liviana (200 ppp)"]]} valor=${e.calidad} onCambio=${(v) => poner({ calidad: v })}/><p class="mu-nota">Usa la liviana si el archivo queda muy pesado para enviarlo.</p></div>
    </aside>
  </div></div>`;
}
