// editor.js — «Baúles de recuerdo» (mesa Artefactos en 3D).
//
// El docente elige uno de los modelos (con diseño o en blanco), ajusta sus
// medidas, decora cada parte (fondo propio, fotos, textos, líneas, figuras y
// zonas de actividad), o escribe sobre toda la plantilla de una vez; lo ve
// armarse en 3D y descarga el PDF para recortar, doblar y pegar.
// Se guarda en Firestore como artefacto tipo «baules» SIN las fotos (como en
// las páginas pop 3D); el archivo de ajustes sí las lleva.

import { html, useState, useEffect, useRef, useMemo } from "../../lib.js";
import { css, uid, haceCuanto } from "../../ui.js";
import { db, doc, getDoc, setDoc } from "../../firebase.js";
import { confirmar, avisar, notificar } from "../../dialogo.js";
import { MODELOS, modeloPorId, construir, medidasIniciales, cabe, medidaArmada } from "./modelos.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { HOJAS, areaUtil } from "../popup3d/piezas.js";
import { crearPDF, descargar, nombreArchivo, paginar } from "../popup3d/plantilla.js?v=20261218";
import { marcaLista } from "../marca.js?v=20261218";
import { VistaBaul } from "./vista3d.js?v=20261218";

const FORMATO = "crea-baul", VERSION = 2, MESA = "hojas3d", TIPO = "baules";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
const CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)", NARANJA = "oklch(62% 0.17 48)";
const ROJO = "oklch(50% 0.17 25)";
const MAX_NUBE = 850000;

const sv = (d, t = 18) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  volver: sv(html`<path d="M15 18l-6-6 6-6"/>`),
  guardar: sv(html`<path d="M5 4h11l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1V4z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>`),
  pdf: sv(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/>`),
  ajustes: sv(html`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`),
  foto: sv(html`<path d="M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z"/><path d="M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM20.5 15.5l-5-5L4 19.5"/>`, 17),
  fotoGrande: sv(html`<path d="M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z"/><path d="M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM20.5 15.5l-5-5L4 19.5"/>`, 30),
  texto: sv(html`<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>`, 17),
  linea: sv(html`<path d="M4 15c2.5-5 5-5 8 0s5.5 5 8 0"/>`, 17),
  figura: sv(html`<path d="M12 3.5l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/>`, 17),
  actividad: sv(html`<path d="M9 4.5h6v2.5H9z"/><path d="M15 5.5h2.5a1.5 1.5 0 011.5 1.5v12a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 19V7a1.5 1.5 0 011.5-1.5H9"/><path d="M8.5 12l2 2 4-4.5M8.5 17h7"/>`, 17),
  deshacer: sv(html`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>`, 17),
  rehacer: sv(html`<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>`, 17),
  borrar: sv(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 16),
  duplicar: sv(html`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>`, 16),
  frente: sv(html`<path d="M12 19V5M6 11l6-6 6 6"/>`, 16),
  atras: sv(html`<path d="M12 5v14M6 13l6 6 6-6"/>`, 16),
  play: sv(html`<path d="M7 5l12 7-12 7z"/>`, 16),
  alerta: sv(html`<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>`, 16),
  ok: sv(html`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 16),
  mas: sv(html`<path d="M12 5v14M5 12h14"/>`, 15),
  menos: sv(html`<path d="M5 12h14"/>`, 15),
  maximo: sv(html`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`, 15),
  hoja: sv(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>`, 16),
  plantilla: sv(html`<path d="M4 8h5V4h6v4h5v6h-5v6H9v-6H4z"/>`, 16),
  caja: sv(html`<path d="M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16z M3.5 8L12 12.5 20.5 8 M12 12.5v8"/>`, 17)
};

css("v-baules", `
  .bx-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;}
  .bx-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:${CAFE_OSC};color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .bx-titulo{flex:1;min-width:180px;max-width:520px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;outline:none;}
  .bx-titulo:focus{border-color:${NARANJA};}
  .bx-titulo::placeholder{color:oklch(68% 0.03 60);font-weight:600;}
  .bx-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;transition:background .15s,opacity .15s;}
  .bx-btn:disabled{opacity:.55;cursor:default;}
  .bx-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);}
  .bx-osc:hover:not(:disabled){background:oklch(36% 0.055 45);}
  .bx-prim{background:${NARANJA};color:oklch(99% 0.005 75);}
  .bx-prim:hover:not(:disabled){background:oklch(57% 0.17 46);}
  .bx-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 340px;min-height:0;}
  @media (min-width:961px){ .bx-cuerpo{flex:none;height:calc(var(--alto-vista,100vh) - 56px);min-height:440px;grid-template-rows:minmax(0,1fr);} }
  @media (max-width:960px){ .bx-cuerpo{grid-template-columns:1fr;} .bx-trabajo{height:78vh;} }
  .bx-trabajo{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid ${BORDE};}
  .bx-pestanas{display:flex;gap:4px;padding:10px 14px 0;background:${FONDO};}
  .bx-pest{border:1px solid transparent;border-bottom:none;background:transparent;border-radius:10px 10px 0 0;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .bx-pest.on{background:${PAPEL};border-color:${BORDE};color:${TINTA};}
  .bx-area{flex:1;position:relative;background:${PAPEL};border-top:1px solid ${BORDE};min-height:0;display:flex;flex-direction:column;}
  .bx-disenar{flex:1;display:grid;grid-template-columns:minmax(200px,38%) minmax(0,1fr);min-height:0;}
  @media (max-width:700px){ .bx-disenar{grid-template-columns:1fr;grid-template-rows:38% 62%;} }
  .bx-red{overflow:auto;padding:14px;border-right:1px solid ${BORDE};background:oklch(97.5% 0.01 72);min-height:0;}
  .bx-red-pieza{margin-bottom:16px;}
  .bx-red-cab{display:flex;align-items:center;gap:6px;margin:0 0 6px;}
  .bx-red-cab b{flex:1;font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:${TINTA3};}
  .bx-red-lienzo{position:relative;line-height:0;border-radius:6px;}
  .bx-red-lienzo.on{outline:2.5px solid ${NARANJA};outline-offset:3px;}
  .bx-red-lienzo canvas{width:100%;height:auto;display:block;}
  .bx-red-lienzo svg{position:absolute;inset:0;width:100%;height:100%;}
  .bx-cara-poly{fill:transparent;stroke:transparent;cursor:pointer;transition:fill .12s;}
  .bx-cara-poly:hover{fill:oklch(70% 0.15 55 / 0.18);}
  .bx-cara-poly.on{fill:oklch(70% 0.15 55 / 0.12);stroke:${NARANJA};}
  .bx-cara{display:flex;flex-direction:column;min-width:0;min-height:0;}
  .bx-herr{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid ${BORDE};flex-wrap:wrap;background:${PAPEL};}
  .bx-hb{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;min-width:34px;padding:0 10px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}
  .bx-hb:hover:not(:disabled){background:oklch(96% 0.015 70);}
  .bx-hb.on{background:oklch(94% 0.05 60);border-color:${NARANJA};color:${CAFE};}
  .bx-hb:disabled{opacity:.45;cursor:default;}
  .bx-hb.chico{height:28px;padding:0 8px;font-size:11.5px;}
  .bx-sep{width:1px;height:24px;background:${BORDE};margin:0 3px;}
  .bx-lienzo-cara{flex:1;position:relative;min-height:0;overflow:hidden;background:repeating-conic-gradient(oklch(96% 0.006 70) 0% 25%, oklch(98.5% 0.004 70) 0% 50%) 0 0/22px 22px;}
  .bx-lienzo-cara canvas, .bx-lienzo-cara svg{position:absolute;}
  .bx-soltar{position:absolute;inset:10px;border:2.5px dashed ${NARANJA};border-radius:16px;background:oklch(97% 0.03 60 / 0.88);display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;font-size:15px;font-weight:800;color:${CAFE};pointer-events:none;z-index:6;}
  .bx-en-linea{position:absolute;z-index:7;transform:translate(-50%,-50%);min-width:170px;padding:8px 10px;border:2px solid ${NARANJA};border-radius:10px;background:oklch(100% 0 0 / 0.96);box-shadow:0 10px 30px oklch(30% 0.04 50 / 0.25);font:inherit;font-size:15px;font-weight:700;color:${TINTA};text-align:center;resize:both;outline:none;}
  .bx-ayuda{font-size:12px;color:${TINTA3};font-weight:600;padding:6px 14px;border-top:1px solid ${BORDE};background:${PAPEL};}
  .bx-panel{overflow-y:auto;background:${PAPEL};min-height:0;}
  .bx-sec{padding:15px 18px;border-bottom:1px solid oklch(93% 0.012 65);}
  .bx-sec h3{margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${TINTA3};}
  .bx-nota{font-size:12px;color:${TINTA3};font-weight:600;margin:8px 0 0;line-height:1.45;}
  .bx-fila{display:flex;align-items:center;gap:8px;}
  .bx-lbl{font-size:12.5px;font-weight:700;color:${TINTA2};}
  .bx-val{font-family:'IBM Plex Mono',monospace;font-size:12px;font-weight:600;color:${TINTA};min-width:58px;text-align:right;}
  .bx-rango{flex:1;accent-color:${NARANJA};min-width:0;}
  .bx-sel{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13px;color:${TINTA};}
  .bx-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;}
  .bx-seg button{flex:1;border:none;background:${PAPEL};padding:7px 6px;font:inherit;font-size:12px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .bx-seg button + button{border-left:1px solid ${BORDE};}
  .bx-seg button.on{background:oklch(94% 0.05 60);color:${CAFE};}
  .bx-alerta{display:flex;gap:8px;font-size:12.5px;line-height:1.45;font-weight:600;padding:8px 10px;border-radius:10px;margin-top:9px;}
  .bx-medida{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px;}
  .bx-medida div{background:oklch(97% 0.012 70);border-radius:9px;padding:6px 8px;text-align:center;}
  .bx-medida b{display:block;font-family:'IBM Plex Mono',monospace;font-size:13px;color:${TINTA};}
  .bx-medida span{font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:${TINTA3};}
  .bx-color{width:36px;height:30px;border:1.5px solid ${BORDE};border-radius:8px;padding:2px;background:${PAPEL};cursor:pointer;flex:none;}
  .bx-txt{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13.5px;color:${TINTA};resize:vertical;}
  .bx-patrones{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}
  .bx-patron{border:1.5px solid ${BORDE};border-radius:9px;padding:0;background:none;cursor:pointer;overflow:hidden;display:flex;flex-direction:column;font:inherit;}
  .bx-patron img{width:100%;aspect-ratio:2/1;display:block;}
  .bx-patron span{font-size:10.5px;font-weight:700;color:${TINTA2};padding:3px 2px;text-align:center;}
  .bx-patron.on{border-color:${NARANJA};box-shadow:0 0 0 2px oklch(70% 0.15 55 / 0.25);}
  .bx-items{display:flex;flex-direction:column;gap:5px;margin-top:10px;}
  .bx-item{display:flex;align-items:center;gap:8px;padding:7px 9px;border:1.5px solid ${BORDE};border-radius:10px;background:${PAPEL};cursor:pointer;font:inherit;font-size:12.5px;font-weight:700;color:${TINTA2};text-align:left;}
  .bx-item.on{border-color:${NARANJA};background:oklch(97% 0.025 65);color:${TINTA};}
  .bx-mini{border:none;background:none;color:${TINTA3};cursor:pointer;padding:4px;border-radius:6px;display:flex;}
  .bx-mini:hover{background:oklch(94% 0.015 65);color:${TINTA};}
  .bx-menu{position:absolute;right:0;top:44px;min-width:260px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;padding:6px;box-shadow:0 16px 40px oklch(30% 0.04 50 / 0.25);z-index:50;}
  .bx-menu button{display:flex;width:100%;gap:9px;align-items:center;text-align:left;border:none;background:none;padding:9px 11px;border-radius:8px;font:inherit;font-size:13.5px;font-weight:700;color:${TINTA};cursor:pointer;}
  .bx-menu button:hover{background:oklch(95% 0.02 65);}
  .bx-formas{position:absolute;top:40px;right:0;z-index:40;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:8px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;box-shadow:0 14px 34px oklch(30% 0.04 50 / 0.22);width:250px;}
  .bx-formas.lista{grid-template-columns:1fr;width:230px;}
  .bx-formas button{border:1px solid ${BORDE};background:${PAPEL};border-radius:8px;padding:6px 4px;font:inherit;font-size:11.5px;font-weight:700;color:${TINTA2};cursor:pointer;}
  .bx-formas.lista button{padding:9px 10px;font-size:12.5px;text-align:left;}
  .bx-formas button:hover{border-color:${NARANJA};color:${TINTA};}
  .bx-imgs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;}
  .bx-img{position:relative;aspect-ratio:1;border-radius:9px;overflow:hidden;border:1.5px solid ${BORDE};cursor:grab;background:oklch(96% 0.01 70);padding:0;}
  .bx-img img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;}
  .bx-img .x{position:absolute;top:2px;right:2px;width:20px;height:20px;border-radius:999px;border:none;background:oklch(25% 0.03 45 / 0.75);color:#fff;font-size:13px;line-height:20px;cursor:pointer;padding:0;}
  .bx-caida{margin-top:10px;border:2px dashed ${BORDE};border-radius:12px;padding:12px;text-align:center;font-size:12.5px;font-weight:700;color:${TINTA2};cursor:pointer;background:oklch(98% 0.008 70);}
  .bx-caida.encima{border-color:${NARANJA};background:oklch(96% 0.04 60);color:${CAFE};}
  .bx-3d{flex:1;position:relative;min-height:0;}
  .bx-3d-ctl{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;background:oklch(99% 0.005 75 / 0.92);border:1px solid ${BORDE};border-radius:14px;padding:9px 12px;box-shadow:0 8px 24px oklch(30% 0.04 50 / 0.12);}
  .bx-hojas-raiz{flex:1;display:flex;flex-direction:column;min-height:0;}
  .bx-hojas-info{display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center;padding:12px 18px;border-bottom:1px solid ${BORDE};background:oklch(98% 0.01 72);font-size:13px;font-weight:700;color:${TINTA2};}
  .bx-hojas-info b{color:${TINTA};}
  .bx-hojas{flex:1;overflow:auto;padding:18px;display:grid;gap:18px;align-content:start;}
  .bx-hoja{margin:0;background:#fff;border-radius:6px;box-shadow:0 4px 14px oklch(30% 0.04 50 / 0.14);overflow:hidden;}
  .bx-hoja img{display:block;width:100%;height:auto;}
  .bx-hoja figcaption{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-top:1px solid ${BORDE};font-size:12px;font-weight:600;color:${TINTA2};background:${PAPEL};}
  .bx-hoja figcaption b{font-size:12.5px;color:${TINTA};}
  .bx-galeria-raiz{flex:1;overflow:auto;padding:22px clamp(14px,3vw,30px) 40px;}
  .bx-galeria{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px;}
  .bx-modelo{display:flex;flex-direction:column;gap:6px;border:1.5px solid ${BORDE};border-radius:16px;background:${PAPEL};padding:8px 8px 12px;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,transform .15s,box-shadow .15s;}
  .bx-modelo:hover{border-color:${NARANJA};transform:translateY(-2px);box-shadow:0 10px 24px oklch(30% 0.04 50 / 0.13);}
  .bx-modelo .im{width:100%;aspect-ratio:4/3;border-radius:11px;background:oklch(95.5% 0.015 72);display:flex;align-items:center;justify-content:center;color:${TINTA3};overflow:hidden;}
  .bx-modelo .im img{width:100%;height:100%;object-fit:cover;display:block;}
  .bx-modelo b{font-size:14.5px;font-weight:800;color:${TINTA};padding:0 4px;}
  .bx-modelo span.d{font-size:12px;line-height:1.45;font-weight:600;color:${TINTA2};padding:0 4px;}
  .bx-chip{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;}
  .bx-filtros{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
  .bx-filtro{border:1.5px solid ${BORDE};background:${PAPEL};border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .bx-filtro.on{border-color:${NARANJA};background:oklch(94% 0.05 60);color:${CAFE};}
`);

/* ---------- utilidades ---------- */

const cmTxt = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",") + " cm";
const num = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const k3 = (pieza) => Math.min(40, 4096 / Math.max(pieza.caja.w, pieza.caja.h));
const papelColor = (e) => (e.papel === "color" ? e.colorPapel || "#f3d9b8" : (A.PAPELES[e.papel] || A.PAPELES.blanco).color);
const esHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const hex = (v, def) => (esHex(v) ? v : def);
const enCampo = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
const tipoImg = "text/crea-img";
const traeImagen = (ev) => { const t = ev.dataTransfer && ev.dataTransfer.types; return !!t && ([...t].includes("Files") || [...t].includes(tipoImg)); };
/** Lo soltado: { archivo } o { imgId } (una imagen de «Tus imágenes»). */
function soltado(ev) {
  const dt = ev.dataTransfer;
  const id = dt.getData(tipoImg);
  if (id) return { imgId: id };
  const archivo = [...(dt.files || [])].find(f => /^image\//.test(f.type));
  return archivo ? { archivo } : null;
}

function Rango({ etiqueta, valor, min, max, paso = 0.1, fmt = cmTxt, onCambio }) {
  return html`
    <div style="margin-top:8px;">
      <div class="bx-fila" style="justify-content:space-between;"><span class="bx-lbl">${etiqueta}</span><span class="bx-val">${fmt(valor)}</span></div>
      <input type="range" class="bx-rango" style="width:100%;" min=${min} max=${max} step=${paso} value=${valor} onInput=${(ev) => onCambio(+ev.target.value)}/>
    </div>`;
}
function Segmento({ opciones, valor, onCambio }) {
  return html`<div class="bx-seg">${opciones.map(([v, t]) => html`<button type="button" class=${v === valor ? "on" : ""} onClick=${() => onCambio(v)}>${t}</button>`)}</div>`;
}
function Color({ etiqueta, valor, onCambio }) {
  return html`<label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="color" class="bx-color" value=${hex(valor, "#888888")} onInput=${(ev) => onCambio(ev.target.value)}/><span class="bx-lbl">${etiqueta}</span></label>`;
}

function elegirArchivo(accept, varios = false) {
  return new Promise((ok) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = varios;
    i.onchange = () => ok(varios ? [...(i.files || [])] : i.files && i.files[0] ? i.files[0] : null);
    i.click();
  });
}

/** Archivo de imagen → JPEG reducido (data URL) con sus medidas. */
async function prepararImagen(archivo, max = 1000, calidad = 0.85) {
  if (!archivo || !/^image\//.test(archivo.type)) throw new Error("El archivo no es una imagen.");
  let img;
  try { img = await createImageBitmap(archivo, { imageOrientation: "from-image" }); }
  catch {
    img = await new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error("No se pudo leer la imagen.")); im.src = URL.createObjectURL(archivo); });
  }
  return reducir(img, img.width, img.height, max, calidad);
}
function reducir(img, iw, ih, max, calidad) {
  const esc = Math.min(1, max / Math.max(iw, ih));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(iw * esc)); c.height = Math.max(1, Math.round(ih * esc));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return { data: c.toDataURL("image/jpeg", calidad), w: c.width, h: c.height };
}

/* ---------- vista 3D oculta (miniaturas, foto de instrucciones) ---------- */

let OCULTA = null;
function vistaOculta() {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaBaul(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  return OCULTA;
}
function fotoCaja(geo, deco, imgs, papel, w, h, abrir = 0) {
  const v = vistaOculta();
  v.setModelo(geo, geo.piezas.map((p, i) => A.lienzoPieza(geo, i, deco, imgs, Math.min(30, k3(p)), "3d")), papel);
  v.setEstado(1, abrir);
  return v.lienzo(w, h);
}

/* ---------- estado, archivo y validación ---------- */

function estadoNuevo(modeloId, previo = null, blanco = false) {
  const m = modeloPorId(modeloId), medidas = medidasIniciales(m);
  const { fondo, caras } = blanco ? { fondo: { ...A.FONDO_BASE }, caras: {} } : A.adornosIniciales(m.id, medidas);
  return {
    titulo: previo ? previo.titulo : "", modelo: m.id, medidas,
    hoja: previo ? previo.hoja : "carta", papel: previo ? previo.papel : "blanco", colorPapel: previo ? previo.colorPapel : "#f3d9b8",
    instrucciones: previo ? previo.instrucciones : true, blanco, grande: previo ? previo.grande || 0 : 0,
    fondo, caras, imagenes: previo ? previo.imagenes || [] : []
  };
}

/** Para el archivo de ajustes van las fotos que se usan; para la nube, ninguna. */
function serializar(e, conFotos = true) {
  const usadas = new Set();
  Object.values(e.caras || {}).forEach(c => (c.items || []).forEach(it => { if (it.tipo === "imagen" && it.img) usadas.add(it.img); }));
  return {
    formato: FORMATO, version: VERSION, titulo: e.titulo || "", modelo: e.modelo, medidas: e.medidas,
    hoja: e.hoja, papel: e.papel, colorPapel: e.colorPapel, instrucciones: !!e.instrucciones, blanco: !!e.blanco, grande: e.grande || 0,
    fondo: e.fondo, caras: e.caras, imagenes: conFotos ? (e.imagenes || []).filter(i => usadas.has(i.id)) : []
  };
}

const TIPOS_ITEM = ["imagen", "texto", "linea", "forma", "zona"];
function limpiarItem(it) {
  if (!it || !TIPOS_ITEM.includes(it.tipo)) return null;
  const n = (v, d, a, b) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
  const o = { id: String(it.id || A.nuevoId()).slice(0, 30), tipo: it.tipo, x: n(it.x, 0.5, -1, 2), y: n(it.y, 0.5, -1, 2), rot: n(it.rot, 0, -360, 360) };
  if (it.opacidad != null) o.opacidad = n(it.opacidad, 1, 0.05, 1);
  if (it.tipo === "imagen") Object.assign(o, { w: n(it.w, 3, 0.2, 60), h: n(it.h, 3, 0.2, 60), img: it.img ? String(it.img).slice(0, 30) : null, borde: A.BORDES_FOTO[it.borde] ? it.borde : "ninguno", fx: n(it.fx, 0.5, 0, 1), fy: n(it.fy, 0.5, 0, 1) });
  if (it.tipo === "texto") Object.assign(o, {
    texto: String(it.texto || "").slice(0, 400), tam: n(it.tam, 0.6, 0.1, 8), fuente: A.FUENTES[it.fuente] ? it.fuente : "fraunces", color: hex(it.color, "#2a1d14"), negrita: !!it.negrita,
    ...(esHex(it.contorno) ? { contorno: it.contorno } : {}),
    ...(it.espaciado ? { espaciado: n(it.espaciado, 0, -0.1, 1.5) } : {}),
    ...(it.interlineado ? { interlineado: n(it.interlineado, 1.25, 0.7, 3.5) } : {}),
    ...(A.ALINEAR[it.alinear] && it.alinear !== "centro" ? { alinear: it.alinear } : {})
  });
  if (it.tipo === "linea") Object.assign(o, { w: n(it.w, 4, 0.2, 80), estilo: A.LINEAS[it.estilo] ? it.estilo : "continua", grosor: n(it.grosor, 0.08, 0.01, 1), color: hex(it.color, "#3b2f2a") });
  if (it.tipo === "forma") Object.assign(o, { w: n(it.w, 2, 0.1, 80), h: n(it.h, 2, 0.1, 80), forma: A.FORMAS[it.forma] ? it.forma : "rect", color: hex(it.color, "#e0b84a"), ...(esHex(it.borde) ? { borde: it.borde } : {}), ...(it.sinRelleno ? { sinRelleno: true } : {}) });
  if (it.tipo === "zona") Object.assign(o, {
    w: n(it.w, 5, 0.5, 80), h: n(it.h, 4, 0.5, 80), zona: A.ZONAS[it.zona] ? it.zona : "escribir", texto: String(it.texto ?? "").slice(0, 300),
    tam: n(it.tam, 0.42, 0.15, 2), color: hex(it.color, "#5a4636"), ...(it.fondo === false ? { fondo: false } : {}), ...(it.renglon ? { renglon: n(it.renglon, 0.8, 0.4, 3) } : {})
  });
  return o;
}
function limpiarFondo(f, def) {
  f = f || {};
  return { color: hex(f.color, def.color), color2: hex(f.color2, def.color2), patron: A.PATRONES[f.patron] ? f.patron : "liso" };
}
function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de un baúl de recuerdo de Crea+.");
  const m = modeloPorId(o.modelo);
  const medidas = {};
  for (const x of m.medidas) medidas[x.id] = Number.isFinite(+(o.medidas || {})[x.id]) ? clamp(+o.medidas[x.id], x.min, x.max) : x.def;
  const caras = {};
  for (const [id, c] of Object.entries(o.caras || {}).slice(0, 120)) {
    if (!/^[\w-]{1,30}$/.test(id) || !c || typeof c !== "object") continue;
    caras[id] = { ...(c.propio ? { propio: true, ...limpiarFondo(c, A.FONDO_BASE) } : {}), items: (Array.isArray(c.items) ? c.items.slice(0, 80) : []).map(limpiarItem).filter(Boolean) };
  }
  const imagenes = (Array.isArray(o.imagenes) ? o.imagenes.slice(0, 40) : [])
    .filter(i => i && typeof i.data === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(i.data) && i.data.length < 1500000)
    .map(i => ({ id: String(i.id).slice(0, 30), data: i.data }));
  return {
    titulo: String(o.titulo || "").slice(0, 120), modelo: m.id, medidas,
    hoja: HOJAS[o.hoja] ? o.hoja : "carta", papel: A.PAPELES[o.papel] ? o.papel : "blanco", colorPapel: hex(o.colorPapel, "#f3d9b8"),
    instrucciones: o.instrucciones !== false, blanco: !!o.blanco, grande: A.TAMANOS_GRANDES.some(x => x.id === o.grande) ? o.grande : 0, fondo: limpiarFondo(o.fondo, A.FONDO_BASE), caras, imagenes
  };
}

/* ---------- galería de modelos ---------- */

const MINIS = new Map();
const NIVEL_COLOR = { "Fácil": ["oklch(94% 0.05 150)", "oklch(40% 0.1 150)"], "Medio": ["oklch(94% 0.05 75)", "oklch(45% 0.1 65)"], "Reto": ["oklch(94% 0.04 25)", "oklch(48% 0.14 25)"] };

function miniModelo(m) {
  const med = medidasIniciales(m), geo = construir(m.id, med), deco = A.adornosIniciales(m.id, med), imgs = new Map();
  const c3 = fotoCaja(geo, deco, imgs, "#fbf8f2", 480, 360, m.id === "explosiva" ? 0.6 : 0.3);
  const ctx = c3.getContext("2d");
  const red = A.lienzoPieza(geo, 0, deco, imgs, 8, "hoja");
  const bw = 150, bh = 116, esc = Math.min((bw - 14) / red.width, (bh - 14) / red.height);
  const x = c3.width - bw - 10, y = c3.height - bh - 10;
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bw, bh, 10) : ctx.rect(x, y, bw, bh); ctx.fill();
  ctx.drawImage(red, x + (bw - red.width * esc) / 2, y + (bh - red.height * esc) / 2, red.width * esc, red.height * esc);
  return c3.toDataURL("image/jpeg", 0.82);
}

function Galeria({ onElegir, blanco, onBlanco }) {
  const [, setVer] = useState(0);
  const [nivel, setNivel] = useState("");
  useEffect(() => {
    let vivo = true;
    (async () => {
      try { await document.fonts.ready; } catch { /* sin fuentes */ }
      for (const m of MODELOS) {
        if (!vivo) return;
        if (!MINIS.has(m.id)) {
          try { MINIS.set(m.id, miniModelo(m)); } catch (err) { console.error(err); MINIS.set(m.id, ""); }
          setVer(v => v + 1);
          await new Promise(r => setTimeout(r, 16));
        }
      }
    })();
    return () => { vivo = false; };
  }, []);
  const lista = MODELOS.filter(m => !nivel || m.nivel === nivel);
  return html`
    <div class="bx-galeria-raiz">
      <div style="max-width:1180px;margin:0 auto 16px;">
        <h2 style="font-family:'Fraunces',serif;font-size:clamp(22px,3vw,30px);font-weight:600;color:${TINTA};margin:0;">Elige un baúl para empezar</h2>
        <p style="font-size:14px;color:${TINTA2};font-weight:600;margin:6px 0 0;max-width:760px;line-height:1.5;">${MODELOS.length} modelos con su plantilla para recortar, doblar y pegar. Decoras cada parte con fotos, textos, líneas, figuras y zonas de actividad, lo ves armarse en 3D y descargas el PDF.</p>
        <div style="display:flex;gap:14px 24px;flex-wrap:wrap;align-items:center;margin-top:14px;">
          <div class="bx-fila"><span class="bx-lbl">Empezar</span>
            <div style="width:250px;"><${Segmento} opciones=${[[false, "Con diseño"], [true, "En blanco"]]} valor=${blanco} onCambio=${onBlanco}/></div></div>
          <div class="bx-filtros">
            ${[["", "Todos"], ["Fácil", "Fáciles"], ["Medio", "Medios"], ["Reto", "Reto"]].map(([v, t]) => html`<button key=${v} type="button" class=${"bx-filtro" + (nivel === v ? " on" : "")} onClick=${() => setNivel(v)}>${t}</button>`)}
          </div>
        </div>
        ${blanco && html`<p class="bx-nota" style="font-size:12.5px;">En blanco: la caja sale sin colores ni adornos, solo con las líneas de corte y doblez. Puedes agregar textos y zonas como «Dibuja aquí» o «Responde aquí».</p>`}
      </div>
      <div class="bx-galeria">
        ${lista.map(m => {
          const mini = MINIS.get(m.id);
          const [fondoChip, tintaChip] = NIVEL_COLOR[m.nivel] || NIVEL_COLOR["Medio"];
          const n = m.crear(medidasIniciales(m)).length;
          return html`
            <button key=${m.id} type="button" class="bx-modelo" onClick=${() => onElegir(m.id)}>
              <div class="im">${mini ? html`<img src=${mini} alt=""/>` : IC.caja}</div>
              <div style="display:flex;align-items:center;gap:6px;padding:2px 4px 0;">
                <b style="padding:0;flex:1;">${m.nombre}</b>
                <span class="bx-chip" style="background:${fondoChip};color:${tintaChip};">${m.nivel}</span>
              </div>
              <span class="d">${m.desc}</span>
              <span class="d" style="color:${TINTA3};">${n === 1 ? "1 pieza" : n + " piezas"}</span>
            </button>`;
        })}
      </div>
    </div>`;
}

/* ---------- plantilla completa (para elegir cara) ---------- */

function VistaRed({ geo, e, imgs, ver, cara, onCara, onSoltar }) {
  const lienzos = useRef([]);
  useEffect(() => {
    const t = setTimeout(() => {
      geo.piezas.forEach((p, i) => {
        const c = lienzos.current[i];
        if (!c) return;
        const k = Math.min(28, 2400 / Math.max(p.caja.w, p.caja.h));
        c.width = Math.round(p.caja.w * k); c.height = Math.round(p.caja.h * k);
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.save(); ctx.scale(k, k);
        A.dibujarPieza(ctx, geo, i, e, imgs, "editor");
        ctx.restore();
      });
    }, 30);
    return () => clearTimeout(t);
  }, [geo, e, ver]);
  const soltar = (ev, id) => { ev.preventDefault(); ev.stopPropagation(); const s = soltado(ev); if (s) onSoltar({ ...s, caraId: id }); };
  return html`
    <div class="bx-red" onDragOver=${(ev) => { if (traeImagen(ev)) ev.preventDefault(); }}>
      ${geo.piezas.map((p, i) => {
        const idPl = "pl-" + p.id;
        return html`
        <div key=${p.id} class="bx-red-pieza">
          <div class="bx-red-cab">
            <b>${geo.piezas.length > 1 ? p.nombre : "Plantilla"}</b>
            <button class=${"bx-hb chico" + (cara === idPl ? " on" : "")} onClick=${() => onCara(idPl)} title="Escribir o poner adornos sobre toda la plantilla, pasando de una cara a otra">${IC.plantilla} Toda la plantilla</button>
          </div>
          <div class=${"bx-red-lienzo" + (cara === idPl ? " on" : "")} onDrop=${(ev) => soltar(ev, idPl)}>
            <canvas ref=${(el) => { lienzos.current[i] = el; }} style=${"aspect-ratio:" + p.caja.w + "/" + p.caja.h}></canvas>
            <svg viewBox=${"0 0 " + p.caja.w + " " + p.caja.h} preserveAspectRatio="none">
              ${geo.caras.filter(c => c.pieza === i).map(c => html`
                <g key=${c.id} onClick=${() => onCara(c.id)} onDrop=${(ev) => soltar(ev, c.id)}>
                  <title>${c.nombre}</title>
                  ${c.paneles.map(pi => html`<polygon class=${"bx-cara-poly" + (c.id === cara ? " on" : "")} stroke-width="0.08" points=${p.paneles[pi].pts.map(q => (q[0] - p.caja.minX).toFixed(3) + "," + (p.caja.maxY - q[1]).toFixed(3)).join(" ")}/>`)}
                </g>`)}
            </svg>
          </div>
        </div>`;
      })}
      <div style="font-size:11.5px;color:${TINTA3};font-weight:600;line-height:1.45;">Toca cualquier parte (también las solapas) para decorarla sola. Las grises son pestañas para pegar. Puedes soltar una imagen encima de una parte.</div>
    </div>`;
}

/* ---------- editor de una cara (derecha, interactivo) ---------- */

function EditorCara({ geo, cara, e, imgs, ver, sel, onSel, onMod, onFin, onSoltar, editando, onEditar }) {
  const caja = useRef(null), lienzo = useRef(null), svg = useRef(null), gesto = useRef(null), campo = useRef(null);
  const [tam, setTam] = useState({ w: 400, h: 300 });
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(() => { const el = caja.current; if (el) setTam({ w: el.clientWidth, h: el.clientHeight }); });
    ro.observe(caja.current);
    return () => ro.disconnect();
  }, []);
  const m = Math.max(cara.w, cara.h) * 0.08 + 0.4;
  const vw = cara.w + 2 * m, vh = cara.h + 2 * m;
  const k = Math.max(1, Math.min(tam.w / vw, tam.h / vh));
  const pw = vw * k, ph = vh * k, ox = (tam.w - pw) / 2, oy = (tam.h - ph) / 2;
  const items = (e.caras[cara.id] && e.caras[cara.id].items) || [];
  const itEd = editando && items.find(it => it.id === editando);

  useEffect(() => {
    const c = lienzo.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(pw * dpr); c.height = Math.round(ph * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * k * m, dpr * k * m);
    ctx.clearRect(-m, -m, vw, vh);
    ctx.save();
    ctx.shadowColor = "rgba(60,40,25,0.25)"; ctx.shadowBlur = 14 * dpr; ctx.shadowOffsetY = 3 * dpr;
    A.caminoCara(ctx, cara); ctx.fillStyle = "#fff"; ctx.fill("evenodd");
    ctx.restore();
    if (cara.plantilla) A.dibujarPieza(ctx, geo, cara.pieza, e, imgs, "editor");
    else A.pintarCara(ctx, cara, e, imgs, true);
    // Lo que sale de la cara se ve tenue (en el papel se recorta).
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.rect(-m, -m, vw, vh); A.caminoCara(ctx, cara); ctx.clip("evenodd");
    for (const it of items) A.pintarItem(ctx, it, cara, imgs, true);
    ctx.restore();
    ctx.strokeStyle = "rgba(42,29,20,0.55)"; ctx.lineWidth = 1.2 / k;
    A.caminoCara(ctx, cara); ctx.stroke();
  }, [cara, e, ver, pw, ph]);

  useEffect(() => { if (itEd && campo.current) { campo.current.focus(); campo.current.select(); } }, [editando]);

  const punto = (ev) => {
    const s = svg.current, pt = s.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const q = pt.matrixTransform(s.getScreenCTM().inverse());
    return [q.x, q.y];
  };
  function empezar(ev, it, modo) {
    ev.stopPropagation(); ev.preventDefault();
    onSel(it.id);
    svg.current.setPointerCapture(ev.pointerId);
    gesto.current = { modo, id: it.id, p0: punto(ev), it0: { ...it }, c: [it.x * cara.w, it.y * cara.h] };
  }
  function mover(ev) {
    const g = gesto.current;
    if (!g) return;
    const p = punto(ev), it = g.it0;
    if (g.modo === "mover") {
      let x = (it.x * cara.w + p[0] - g.p0[0]), y = (it.y * cara.h + p[1] - g.p0[1]);
      if (Math.abs(x - cara.w / 2) < 0.18) x = cara.w / 2;
      if (Math.abs(y - cara.h / 2) < 0.18) y = cara.h / 2;
      onMod(g.id, { x: x / cara.w, y: y / cara.h }, "gesto");
    } else if (g.modo === "escala") {
      const d0 = Math.hypot(g.p0[0] - g.c[0], g.p0[1] - g.c[1]) || 1, d1 = Math.hypot(p[0] - g.c[0], p[1] - g.c[1]);
      const s = clamp(d1 / d0, 0.05, 30);
      if (it.tipo === "texto") onMod(g.id, { tam: clamp(it.tam * s, 0.1, 8) }, "gesto");
      else if (it.tipo === "linea") onMod(g.id, { w: clamp(it.w * s, 0.2, 80) }, "gesto");
      else onMod(g.id, { w: clamp(it.w * s, 0.1, 80), h: clamp(it.h * s, 0.1, 80) }, "gesto");
    } else if (g.modo === "girar") {
      let a = Math.atan2(p[1] - g.c[1], p[0] - g.c[0]) * 180 / Math.PI + 90;
      a = ((a + 540) % 360) - 180;
      const r45 = Math.round(a / 45) * 45;
      if (Math.abs(a - r45) < 5) a = r45;
      onMod(g.id, { rot: Math.round(a) }, "gesto");
    }
  }
  function soltar() { if (gesto.current) { gesto.current = null; onFin(); } }

  /** Imagen soltada: sobre una foto la cambia; si no, agrega una nueva donde cayó. */
  function alSoltar(ev) {
    ev.preventDefault(); setEncima(false);
    const s = soltado(ev);
    if (!s) return;
    const [px, py] = punto(ev);
    const bajo = items.slice().reverse().find(it => {
      if (it.tipo !== "imagen") return false;
      const b = A.cajaItem(it), a = -(it.rot || 0) * Math.PI / 180;
      const dx = px - it.x * cara.w, dy = py - it.y * cara.h;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
    });
    onSoltar({ ...s, caraId: cara.id, x: px / cara.w, y: py / cara.h, destinoId: bajo ? bajo.id : null });
  }

  const hr = 7 / k;
  return html`
    <div class="bx-lienzo-cara" ref=${caja}
      onDragOver=${(ev) => { if (traeImagen(ev)) { ev.preventDefault(); setEncima(true); } }}
      onDragLeave=${(ev) => { if (!caja.current.contains(ev.relatedTarget)) setEncima(false); }}
      onDrop=${alSoltar}>
      <canvas ref=${lienzo} style=${`left:${ox}px;top:${oy}px;width:${pw}px;height:${ph}px;`}></canvas>
      <svg ref=${svg} viewBox=${`${-m} ${-m} ${vw} ${vh}`} style=${`left:${ox}px;top:${oy}px;width:${pw}px;height:${ph}px;touch-action:none;`}
        onPointerMove=${mover} onPointerUp=${soltar} onPointerCancel=${soltar} onPointerDown=${() => { onSel(null); if (editando) onEditar(null); }}>
        ${items.map(it => {
          const b = A.cajaItem(it), on = it.id === sel, escribible = it.tipo === "texto" || it.tipo === "zona";
          return html`
            <g key=${it.id} transform=${`translate(${it.x * cara.w} ${it.y * cara.h}) rotate(${it.rot || 0})`}>
              <rect x=${-b.w / 2} y=${-b.h / 2} width=${b.w} height=${b.h} fill="transparent" stroke=${on ? "oklch(62% 0.17 48)" : "transparent"} stroke-width=${1.5 / k}
                style="cursor:move;" onPointerDown=${(ev) => empezar(ev, it, "mover")} onDblClick=${escribible ? (ev) => { ev.stopPropagation(); onEditar(it.id); } : null}>${escribible && html`<title>Doble clic para escribir</title>`}</rect>
              ${on && html`
                <line x1="0" y1=${-b.h / 2} x2="0" y2=${-b.h / 2 - hr * 3.2} stroke="oklch(62% 0.17 48)" stroke-width=${1.5 / k}/>
                <circle cx="0" cy=${-b.h / 2 - hr * 3.2} r=${hr} fill="#fff" stroke="oklch(62% 0.17 48)" stroke-width=${2 / k} style="cursor:grab;" onPointerDown=${(ev) => empezar(ev, it, "girar")}><title>Girar</title></circle>
                ${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => html`<rect x=${sx * b.w / 2 - hr} y=${sy * b.h / 2 - hr} width=${hr * 2} height=${hr * 2} rx=${hr * 0.3} fill="oklch(62% 0.17 48)" stroke="#fff" stroke-width=${1.5 / k} style="cursor:nwse-resize;" onPointerDown=${(ev) => empezar(ev, it, "escala")}><title>Cambiar tamaño</title></rect>`)}`}
            </g>`;
        })}
      </svg>
      ${itEd && html`
        <textarea ref=${campo} class="bx-en-linea" rows=${Math.min(6, Math.max(1, String(itEd.texto || "").split("\n").length))}
          style=${`left:${ox + (m + itEd.x * cara.w) * k}px;top:${oy + (m + itEd.y * cara.h) * k}px;`}
          value=${itEd.texto} maxlength="400" placeholder="Escribe aquí"
          onInput=${(ev) => onMod(itEd.id, { texto: ev.target.value }, "texto")}
          onKeyDown=${(ev) => { if (ev.key === "Escape" || (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); onEditar(null); } }}
          onBlur=${() => onEditar(null)}></textarea>`}
      ${encima && html`<div class="bx-soltar">${IC.fotoGrande}<span>Suelta la imagen aquí</span><span style="font-size:12px;font-weight:600;color:${TINTA2};">Sobre una foto, la cambia; en otro lugar, agrega una nueva.</span></div>`}
    </div>`;
}

/* ---------- vista 3D ---------- */

function Panel3D({ geo, e, imgs, ver, onCara, onSoltar }) {
  const caja = useRef(null), vista = useRef(null);
  const [armado, setArmado] = useState(1), [abrir, setAbrir] = useState(0);
  const anim = useRef(0);
  useEffect(() => {
    vista.current = new VistaBaul(caja.current);
    return () => { cancelAnimationFrame(anim.current); vista.current.destruir(); vista.current = null; };
  }, []);
  useEffect(() => { if (vista.current) vista.current.onElegir = onCara; }, [onCara]);
  useEffect(() => {
    const v = vista.current;
    v.setModelo(geo, geo.piezas.map((p, i) => A.lienzoPieza(geo, i, e, imgs, k3(p), "3d")), papelColor(e));
    v.setEstado(armado, abrir);
  }, [geo]);
  useEffect(() => {
    const t = setTimeout(() => { if (vista.current) vista.current.setTexturas(geo.piezas.map((p, i) => A.lienzoPieza(geo, i, e, imgs, k3(p), "3d"))); }, 120);
    return () => clearTimeout(t);
  }, [e.fondo, e.caras, e.blanco, ver]);
  useEffect(() => { if (vista.current) vista.current.setPapel(papelColor(e)); }, [e.papel, e.colorPapel]);
  useEffect(() => { if (vista.current) vista.current.setEstado(armado, abrir); }, [armado, abrir]);

  function animar() {
    cancelAnimationFrame(anim.current);
    const t0 = performance.now(), dur = 900 * Math.min(6, geo.piezas.reduce((s, p) => Math.max(s, p.maxPaso), 1)) + 600;
    setAbrir(0);
    const paso = (t) => {
      const f = Math.min(1, (t - t0) / dur);
      setArmado(f < 0.08 ? 0 : (f - 0.08) / 0.92);
      if (f < 1) anim.current = requestAnimationFrame(paso);
    };
    anim.current = requestAnimationFrame(paso);
  }
  function alSoltar(ev) {
    ev.preventDefault();
    const s = soltado(ev), id = s && vista.current && vista.current.caraEn(ev.clientX, ev.clientY);
    if (id) onSoltar({ ...s, caraId: id });
    else if (s) avisar("Suelta la imagen justo encima de una cara de la caja.");
  }
  return html`
    <div class="bx-3d" onDragOver=${(ev) => { if (traeImagen(ev)) ev.preventDefault(); }} onDrop=${alSoltar}>
      <div ref=${caja} style="position:absolute;inset:0;"></div>
      <div class="bx-3d-ctl">
        <button class="bx-hb" onClick=${animar} title="Ver cómo se arma">${IC.play} Armar</button>
        <label style="flex:1;min-width:150px;"><span class="bx-lbl">Armado ${Math.round(armado * 100)} %</span>
          <input type="range" class="bx-rango" style="width:100%;" min="0" max="1" step="0.01" value=${armado} onInput=${(ev) => { cancelAnimationFrame(anim.current); setArmado(+ev.target.value); }}/></label>
        ${geo.abre && html`<label style="flex:1;min-width:150px;"><span class="bx-lbl">Abrir ${Math.round(abrir * 100)} %</span>
          <input type="range" class="bx-rango" style="width:100%;" min="0" max="1" step="0.01" value=${abrir} onInput=${(ev) => { cancelAnimationFrame(anim.current); setArmado(1); setAbrir(+ev.target.value); }}/></label>`}
      </div>
      <div style="position:absolute;top:10px;left:12px;right:12px;font-size:12px;font-weight:700;color:${TINTA3};pointer-events:none;">Arrastra para girar · rueda para acercar · toca una parte para decorarla · suelta una imagen sobre una cara</div>
    </div>`;
}

/* ---------- vista previa de las hojas ---------- */

function Hojas({ geo, e, imgs, ver, titulo, cabeTodo, onAjustar, grande, partes }) {
  const [urls, setUrls] = useState(null);
  const [grandes, setGrandes] = useState(false);
  const hoja = HOJAS[e.hoja] || HOJAS.carta;
  const pags = useMemo(() => paginar(geo.piezas.map(p => ({ ancho: p.caja.w, alto: p.caja.h, nombre: p.nombre, i: p.i })), hoja), [geo, e.hoja]);
  const arm = useMemo(() => medidaArmada(geo), [geo]), f = grande ? grande.f : 1;
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      try {
        await marcaLista;
        if (!vivo) return;
        const foto = e.instrucciones ? fotoCaja(geo, e, imgs, papelColor(e), 640, 400, 0) : null;
        setUrls(A.hojasImprimir(geo, e, imgs, hoja, 48 / 2.54, titulo, { instrucciones: e.instrucciones, foto, grande }).map(c => c.toDataURL("image/jpeg", 0.85)));
      } catch (err) { console.error(err); setUrls([]); }
    }, 150);
    return () => { vivo = false; clearTimeout(t); };
  }, [geo, e, ver, titulo]);
  const leyendas = [
    ...(e.instrucciones ? ["Instrucciones de armado y foto de la caja"] : []),
    ...(grande
      ? partes.map((p, i) => "Parte " + (i + 1) + (geo.piezas.length > 1 ? " (" + p.nombre + ")" : "") + ": " + num(p.caja.w * f) + " × " + num(p.caja.h * f) + " cm" + (p.pestanas.length ? " · pestañas " + p.pestanas.map(u => u.letra).join(", ") : "") + (p.recibe.length ? " · recibe " + p.recibe.map(r => r.letra).join(", ") : ""))
      : pags.map(pg => "Recortar: " + pg.piezas.map(x => x.p.nombre + " (" + num(x.p.ancho) + " × " + num(x.p.alto) + " cm)").join(" · ")))
  ];
  const total = (grande ? partes.length : pags.length) + (e.instrucciones ? 1 : 0);
  return html`
    <div class="bx-hojas-raiz">
      <div class="bx-hojas-info">
        <span>${IC.hoja} <b>${total} ${total === 1 ? "hoja" : "hojas"}</b> tamaño ${hoja.nombre} (${num(hoja.w)} × ${num(hoja.h)} cm)</span>
        <span>Caja armada: <b>${num(arm.ancho * f)} × ${num(arm.fondo * f)} × ${num(arm.alto * f)} cm</b> (ancho × fondo × alto)${grande ? " · tamaño " + grande.nombre.toLowerCase() + ", una parte por hoja" : ""}</span>
        <span>Imprime al 100 %: la regla de cada hoja debe medir 5 cm.</span>
        <div style="flex:1;"></div>
        <div style="width:190px;"><${Segmento} opciones=${[[false, "Pequeñas"], [true, "Grandes"]]} valor=${grandes} onCambio=${setGrandes}/></div>
      </div>
      ${!cabeTodo && html`<div class="bx-alerta" style="margin:10px 18px 0;background:oklch(95.5% 0.035 25);color:${ROJO};align-items:center;">${IC.alerta}<span style="flex:1;">${grande ? "Hay una parte que no cabe en una hoja " + hoja.nombre + ": elige un tamaño menor o una hoja más grande." : "Una pieza no cabe en la hoja " + hoja.nombre + ": saldría cortada."}</span>${!grande && html`<button class="bx-hb" onClick=${onAjustar}>Ajustar a la hoja</button>`}</div>`}
      ${!urls ? html`<div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Preparando las hojas…</div>`
        : html`<div class="bx-hojas" style=${"grid-template-columns:repeat(auto-fill,minmax(" + (grandes ? 460 : 230) + "px,1fr));"}>
          ${urls.map((u, i) => html`<figure key=${i} class="bx-hoja"><img src=${u} alt=${"Hoja " + (i + 1)}/>
            <figcaption><b>Hoja ${i + 1} de ${urls.length}</b><span>${leyendas[i] || ""}</span></figcaption></figure>`)}
        </div>`}
    </div>`;
}

/* ---------- miniaturas de patrones ---------- */

const MINI_PATRON = new Map();
function miniPatron(f) {
  const clave = f.patron + f.color + f.color2;
  if (!MINI_PATRON.has(clave)) {
    const c = document.createElement("canvas"); c.width = 96; c.height = 48;
    const ctx = c.getContext("2d"); ctx.scale(24, 24);
    A.pintarPatron(ctx, f, 0, 0, 4, 2);
    MINI_PATRON.set(clave, c.toDataURL());
    if (MINI_PATRON.size > 300) MINI_PATRON.clear();
  }
  return MINI_PATRON.get(clave);
}
function Patrones({ f, onCambio }) {
  return html`<div class="bx-patrones" style="margin-top:9px;">
    ${Object.entries(A.PATRONES).map(([id, nombre]) => html`
      <button key=${id} type="button" class=${"bx-patron" + (f.patron === id ? " on" : "")} onClick=${() => onCambio(id)} title=${nombre}>
        <img src=${miniPatron({ ...f, patron: id })} alt=""/><span>${nombre}</span>
      </button>`)}
  </div>`;
}

/* ---------- editor principal ---------- */

const NOMBRE_ITEM = { imagen: "Foto", texto: "Texto", linea: "Línea", forma: "Figura", zona: "Actividad" };

export default function EditorBaules({ sesion, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(null);
  const [cargando, setCargando] = useState(!!artefactoId);
  const [docId, setDocId] = useState(artefactoId || null);
  const [creado, setCreado] = useState(null);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState("");
  const [guardadoEn, setGuardadoEn] = useState(0);
  const [menu, setMenu] = useState(""); // "" | "ajustes" | "formas" | "actividad"
  const [galeria, setGaleria] = useState(!artefactoId);
  const [blancoInicio, setBlancoInicio] = useState(false);
  const [pestana, setPestana] = useState("disenar");
  const [cara, setCara] = useState(null);
  const [sel, setSel] = useState(null);
  const [editando, setEditando] = useState(null);
  const [encimaLib, setEncimaLib] = useState(false);
  const [ver, setVer] = useState(0);
  const [, setTick] = useState(0);
  const imgs = useRef(new Map());
  const pasado = useRef([]), futuro = useRef([]), ultimo = useRef({ clave: "", t: 0 });
  const menuRef = useRef(null), formasRef = useRef(null), actRef = useRef(null);

  const geo = useMemo(() => (e ? construir(e.modelo, e.medidas) : null), [e && e.modelo, e && JSON.stringify(e.medidas)]);
  const plantillas = useMemo(() => (geo ? A.carasPlantilla(geo) : []), [geo]);
  const todas = geo ? [...geo.caras, ...plantillas] : [];
  const caraObj = geo && (todas.find(c => c.id === cara) || geo.caras[0]);
  const items = (e && caraObj && e.caras[caraObj.id] && e.caras[caraObj.id].items) || [];
  const itemSel = items.find(it => it.id === sel) || null;
  const fotoLista = (it) => !!(it && it.img && imgs.current.has(it.img));

  /** Cambio con historial (deshacer). `clave` agrupa cambios seguidos (deslizadores, arrastres). */
  function cambiar(fn, clave = "") {
    setE(prev => {
      const sig = typeof fn === "function" ? fn(prev) : fn;
      if (sig === prev) return prev;
      const ahora = Date.now();
      if (!(clave && ultimo.current.clave === clave && ahora - ultimo.current.t < 1200)) {
        pasado.current.push(prev);
        if (pasado.current.length > 80) pasado.current.shift();
        futuro.current = [];
      }
      ultimo.current = { clave, t: ahora };
      return sig;
    });
    setSucio(true);
  }
  const cortarGrupo = () => { ultimo.current = { clave: "", t: 0 }; };
  function deshacer() { if (!pasado.current.length) return; const p = pasado.current.pop(); setE(act => { futuro.current.push(act); return p; }); setSucio(true); }
  function rehacer() { if (!futuro.current.length) return; const f = futuro.current.pop(); setE(act => { pasado.current.push(act); return f; }); setSucio(true); }

  const modCara = (id, fn, clave) => cambiar(p => ({ ...p, caras: { ...p.caras, [id]: fn({ items: [], ...(p.caras[id] || {}) }) } }), clave);
  const modItem = (itemId, cambios, clave = "item:" + itemId) => caraObj && modCara(caraObj.id, c => ({ ...c, items: c.items.map(it => (it.id === itemId ? { ...it, ...cambios } : it)) }), clave);

  // Fotos: una imagen del navegador por cada foto (viven solo en este equipo).
  useEffect(() => {
    if (!e) return;
    for (const im of e.imagenes || []) {
      if (imgs.current.has(im.id)) continue;
      const i = new Image();
      i.onload = () => setVer(v => v + 1);
      i.src = im.data;
      imgs.current.set(im.id, i);
    }
  }, [e && e.imagenes]);
  // Las fuentes del texto pueden llegar después del primer dibujo.
  useEffect(() => { document.fonts && document.fonts.ready.then(() => setVer(v => v + 1)); }, []);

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
        if (d.tipo !== TIPO) { await avisar("Este artefacto no es un baúl de recuerdo."); onSalir(); return; }
        setE(deserializar(JSON.parse(d.contenido || "{}")));
        setCreado(d.creado || null); setGuardadoEn(d.editado || 0); setSucio(false); setGaleria(false);
      } catch (err) {
        console.error(err);
        if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir el artefacto"); onSalir(); }
      } finally { if (vivo) setCargando(false); }
    })();
    return () => { vivo = false; };
  }, [artefactoId]);

  useEffect(() => {
    if (!sucio) return;
    const f = (ev) => { ev.preventDefault(); ev.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [sucio]);

  useEffect(() => {
    if (!menu) return;
    const ref = { ajustes: menuRef, formas: formasRef, actividad: actRef }[menu];
    const afuera = (ev) => { if (ref && ref.current && !ref.current.contains(ev.target)) setMenu(""); };
    const esc = (ev) => { if (ev.key === "Escape") setMenu(""); };
    document.addEventListener("pointerdown", afuera, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", afuera, true); document.removeEventListener("keydown", esc); };
  }, [menu]);

  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 30000); return () => clearInterval(t); }, []);

  // Teclado: borrar, mover con flechas, deshacer. Pegar una imagen (Ctrl+V) la pone en la parte elegida.
  useEffect(() => {
    if (!e || galeria) return;
    const f = (ev) => {
      if (enCampo(ev.target)) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); ev.shiftKey ? rehacer() : deshacer(); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") { ev.preventDefault(); rehacer(); return; }
      if (!itemSel || pestana !== "disenar") return;
      if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); quitarItem(itemSel.id); return; }
      if (ev.key === "Enter" && (itemSel.tipo === "texto" || itemSel.tipo === "zona")) { ev.preventDefault(); setEditando(itemSel.id); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      if (d) {
        ev.preventDefault();
        const paso = ev.shiftKey ? 0.5 : 0.1;
        modItem(itemSel.id, { x: itemSel.x + (d[0] * paso) / caraObj.w, y: itemSel.y + (d[1] * paso) / caraObj.h }, "flechas");
      }
    };
    const pegar = (ev) => {
      if (enCampo(ev.target)) return;
      const archivo = [...((ev.clipboardData && ev.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
      if (archivo) { ev.preventDefault(); ponerFoto({ archivo, caraId: caraObj.id }); }
    };
    window.addEventListener("keydown", f);
    window.addEventListener("paste", pegar);
    return () => { window.removeEventListener("keydown", f); window.removeEventListener("paste", pegar); };
  });

  /* --- modelo y tamaño --- */
  async function elegirModelo(id) {
    if (e && sucio && !(await confirmar({ titulo: "¿Cambiar de modelo?", mensaje: "Se cambian la plantilla y los adornos por los del nuevo modelo (tus imágenes se conservan). Puedes deshacer el cambio.", aceptar: "Cambiar" }))) return;
    const n = estadoNuevo(id, e, blancoInicio);
    if (e) { pasado.current.push(e); futuro.current = []; } else { pasado.current = []; futuro.current = []; }
    setE(n); setGaleria(false); setPestana("disenar"); setSel(null); setEditando(null);
    const g = construir(n.modelo, n.medidas);
    setCara((g.caras.find(c => c.id === "frente") || g.caras.find(c => c.id === "tapa") || g.caras[0]).id);
    setSucio(true);
  }
  const ponerMedida = (id, v) => cambiar(p => ({ ...p, medidas: { ...p.medidas, [id]: v } }), "medida:" + id);
  const hoja = e ? HOJAS[e.hoja] || HOJAS.carta : HOJAS.carta;
  const area = areaUtil(hoja);
  const factores = useMemo(() => (geo && e && e.grande ? A.factoresGrandes(geo, hoja) : null), [geo, e && e.hoja, !!(e && e.grande)]);
  const nivel = e && e.grande ? A.TAMANOS_GRANDES.find(x => x.id === e.grande) : null;
  const grande = nivel && factores ? { id: factores[nivel.id - 1], nivel: nivel.id, nombre: nivel.nombre } : null;
  const grandeInfo = grande ? { f: grande.id, nombre: grande.nombre } : null;
  const partes = useMemo(() => (geo && grande ? A.partesGrandes(geo, hoja, grande.id) : []), [geo, e && e.hoja, grande && grande.id]);
  const cabeTodo = geo ? (grande ? partes.every(p => p.cabe) : cabe(geo, area.w, area.h)) : true;
  const nHojas = geo ? (grande ? partes.length : paginar(geo.piezas.map(p => ({ ancho: p.caja.w, alto: p.caja.h })), hoja).length) + (e.instrucciones ? 1 : 0) : 0;
  const arm0 = useMemo(() => (geo ? medidaArmada(geo) : null), [geo]);
  const fG = grande ? grande.id : 1;
  const arm = arm0 && { ancho: arm0.ancho * fG, fondo: arm0.fondo * fG, alto: arm0.alto * fG };

  const escaladas = (s) => Object.fromEntries(geo.modelo.medidas.map(x => [x.id, clamp(Math.round(e.medidas[x.id] * s * 10) / 10, x.min, x.max)]));
  function escalar(f) { cortarGrupo(); cambiar(p => ({ ...p, medidas: escaladas(f) })); }
  /** La caja más grande (con sus proporciones) que cabe en la hoja elegida. */
  function lomasGrande() {
    const m = geo.modelo;
    let lo = 0.1, hi = 4, mejor = null;
    for (let i = 0; i < 22; i++) {
      const s = (lo + hi) / 2;
      const med = Object.fromEntries(m.medidas.map(x => [x.id, clamp(Math.floor(e.medidas[x.id] * s * 10) / 10, x.min, x.max)]));
      if (cabe(construir(m.id, med), area.w, area.h)) { mejor = med; lo = s; } else hi = s;
    }
    if (!mejor) { avisar("Ni con las medidas mínimas cabe en esta hoja. Prueba con la hoja Oficio.", "No cabe"); return; }
    cortarGrupo();
    cambiar(p => ({ ...p, medidas: mejor }));
  }

  /* --- adornos --- */
  function agregar(tipo, extra = {}, c = caraObj) {
    if (!c) return null;
    const mn = Math.min(c.w, c.h, 9);
    const base = { id: A.nuevoId(), tipo, x: 0.5, y: 0.5, rot: 0 };
    let it;
    if (tipo === "texto") it = { ...base, texto: "Escribe aquí", tam: c.plantilla ? 0.7 : clamp(mn / 6, 0.3, 1.2), fuente: "fraunces", color: "#2a1d14", negrita: true };
    else if (tipo === "linea") it = { ...base, w: Math.min(c.w, 14) * 0.7, estilo: "continua", grosor: 0.08, color: "#3b2f2a" };
    else if (tipo === "forma") it = { ...base, forma: "estrella", w: mn * 0.35, h: mn * 0.35, color: "#e0b84a" };
    else if (tipo === "zona") {
      const z = extra.zona || "escribir", w = Math.min(c.w * 0.84, 12);
      const h = Math.min(c.h * 0.8, z === "pegar" ? w * 0.75 : z === "escribir" ? Math.max(2, c.h * 0.5) : Math.max(2.5, c.h * 0.65));
      it = A.ZONA(0.5, 0.5, w, h, z);
    } else it = { ...base, w: mn * 0.6, h: mn * 0.48, img: null, borde: "blanco" };
    it = { ...it, ...extra };
    cortarGrupo();
    modCara(c.id, cc => ({ ...cc, items: [...cc.items, it] }));
    setSel(it.id);
    return it;
  }
  function agregarTexto() { const it = agregar("texto"); if (it) setTimeout(() => setEditando(it.id), 30); }
  function quitarItem(id) { cortarGrupo(); modCara(caraObj.id, c => ({ ...c, items: c.items.filter(it => it.id !== id) })); setSel(null); setEditando(null); }
  function duplicar(it) {
    const n = { ...it, id: A.nuevoId(), x: it.x + 0.4 / caraObj.w, y: it.y + 0.4 / caraObj.h };
    cortarGrupo(); modCara(caraObj.id, c => ({ ...c, items: [...c.items, n] })); setSel(n.id);
  }
  function orden(it, d) {
    cortarGrupo();
    modCara(caraObj.id, c => {
      const xs = c.items.filter(x => x.id !== it.id);
      return { ...c, items: d > 0 ? [...xs, it] : [it, ...xs] };
    });
  }

  /* --- imágenes (solo en este equipo; no se guardan en la nube) --- */
  async function nuevaImagen(archivo) {
    const r = await prepararImagen(archivo);
    const id = A.nuevoId();
    const im = new Image(); im.onload = () => setVer(v => v + 1); im.src = r.data;
    imgs.current.set(id, im);
    cambiar(p => ({ ...p, imagenes: [...(p.imagenes || []), { id, data: r.data }] }));
    return { id, w: r.w, h: r.h };
  }
  /**
   * Pone una imagen (archivo nuevo o una de «Tus imágenes») en una parte:
   * reemplaza la foto `destinoId` o agrega una nueva en (x, y).
   */
  async function ponerFoto({ archivo = null, imgId = null, caraId, x = 0.5, y = 0.5, destinoId = null }) {
    let id = imgId, iw, ih;
    try {
      if (archivo) { cortarGrupo(); const r = await nuevaImagen(archivo); id = r.id; iw = r.w; ih = r.h; }
      else {
        const im = imgs.current.get(id);
        if (!im) return;
        iw = im.naturalWidth || 4; ih = im.naturalHeight || 3;
      }
    } catch (err) { avisar(err.message || "No se pudo leer la imagen."); return; }
    const c = todas.find(k => k.id === caraId) || caraObj;
    setCara(c.id); setPestana(p => (p === "hojas" ? "disenar" : p));
    cortarGrupo();
    if (destinoId) {
      modCara(c.id, cc => ({ ...cc, items: cc.items.map(it => (it.id === destinoId ? { ...it, img: id, fx: 0.5, fy: 0.5, h: it.w * ih / iw * (it.borde === "polaroid" ? 1.18 : 1) } : it)) }));
      setSel(destinoId);
      return;
    }
    const mn = Math.min(c.w, c.h, 9) * 0.6, w = iw >= ih ? mn : mn * iw / ih;
    agregar("imagen", { img: id, w, h: w * ih / iw, borde: "blanco", x, y }, c);
  }
  async function botonFoto() {
    const archivo = await elegirArchivo("image/*");
    if (!archivo) return;
    const vacia = itemSel && itemSel.tipo === "imagen" && !fotoLista(itemSel);
    ponerFoto({ archivo, caraId: caraObj.id, destinoId: vacia ? itemSel.id : null });
  }
  async function subirALaBiblioteca(archivos) {
    for (const a of archivos.filter(f => /^image\//.test(f.type)).slice(0, 20)) {
      try { cortarGrupo(); await nuevaImagen(a); } catch (err) { avisar(err.message || "No se pudo leer la imagen."); }
    }
  }
  function quitarImagen(id) { cortarGrupo(); cambiar(p => ({ ...p, imagenes: (p.imagenes || []).filter(i => i.id !== id) })); imgs.current.delete(id); setVer(v => v + 1); }
  function usarImagen(id) {
    const vacia = itemSel && itemSel.tipo === "imagen" && !fotoLista(itemSel);
    ponerFoto({ imgId: id, caraId: caraObj.id, destinoId: vacia ? itemSel.id : null });
  }

  /* --- guardar, PDF, ajustes --- */
  const tituloFinal = () => (e.titulo || "").trim() || geo.modelo.nombre;

  async function guardar(ev) {
    const ancla = ev.currentTarget;
    const titulo = tituloFinal();
    setOcupado("guardar");
    try {
      const contenido = JSON.stringify(serializar({ ...e, titulo }, false));
      if (contenido.length > MAX_NUBE) {
        await avisar("Tiene demasiados adornos para guardarlo en la nube. Quita algunos o usa «Descargar archivo de ajustes».", "No se pudo guardar");
        return;
      }
      const id = docId || uid(), ahora = Date.now();
      let mini = "";
      try { mini = fotoCaja(geo, e, imgs.current, papelColor(e), 320, 212, 0).toDataURL("image/jpeg", 0.78); } catch (err) { console.error(err); }
      const datos = { titulo, mesa: MESA, tipo: TIPO, contenido, miniatura: mini.length <= 100000 ? mini : "", creado: creado || ahora, editado: ahora };
      await setDoc(doc(db, "usuarios", uidU, "artefactos", id), datos);
      setDocId(id); setCreado(datos.creado); setSucio(false); setGuardadoEn(ahora);
      if (!e.titulo.trim()) setE(p => ({ ...p, titulo }));
      history.replaceState(null, "", "#/" + MESA + "/" + TIPO + "?a=" + encodeURIComponent(id));
      const conFotos = Object.values(e.caras).some(c => (c.items || []).some(it => it.tipo === "imagen" && it.img));
      notificar(conFotos ? "Guardado (las fotos no se guardan en la nube)" : "Guardado en tus artefactos", ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error");
    } finally { setOcupado(""); }
  }

  async function descargarPDF(ev) {
    const ancla = ev.currentTarget;
    if (!cabeTodo && !(await confirmar({ titulo: "Una pieza no cabe en la hoja", mensaje: grande ? "Saldrá cortada al imprimir. Elige un tamaño menor o una hoja más grande. ¿Descargar de todos modos?" : "Saldrá cortada al imprimir. Usa «Ajustar a la hoja» o elige una hoja más grande. ¿Descargar de todos modos?", aceptar: "Descargar" }))) return;
    setOcupado("pdf");
    await new Promise(r => setTimeout(r, 40));
    try {
      const titulo = tituloFinal();
      await marcaLista;
      const foto = e.instrucciones ? fotoCaja(geo, e, imgs.current, papelColor(e), 1100, 680, 0) : null;
      const ls = A.hojasImprimir(geo, e, imgs.current, hoja, 200 / 2.54, titulo, { instrucciones: e.instrucciones, foto, grande: grandeInfo });
      descargar(crearPDF(ls, hoja, titulo), nombreArchivo(titulo, ".pdf"));
      notificar("PDF descargado (" + ls.length + (ls.length === 1 ? " hoja)" : " hojas)"), ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo crear el PDF", ancla, "error");
    } finally { setOcupado(""); }
  }
  function descargarAjustes() {
    setMenu("");
    const titulo = tituloFinal();
    descargar(new Blob([JSON.stringify(serializar({ ...e, titulo }, true))], { type: "application/json" }), nombreArchivo(titulo, ".crea.json"));
  }
  async function cargarAjustes() {
    setMenu("");
    const archivo = await elegirArchivo(".json,application/json");
    if (!archivo) return;
    let o;
    try { o = JSON.parse(await archivo.text()); } catch { await avisar("El archivo está dañado o no es un archivo de ajustes."); return; }
    if (sucio && !(await confirmar({ titulo: "¿Reemplazar lo que estás editando?", mensaje: "Los cambios sin guardar se perderán.", aceptar: "Cargar ajustes", peligro: true }))) return;
    try {
      const n = deserializar(o);
      pasado.current = []; futuro.current = [];
      setE(n); setGaleria(false); setSel(null); setCara(null); setEditando(null); setSucio(true);
    } catch (err) { await avisar(err.message || "No se pudo leer el archivo."); }
  }
  async function quitarAdornos() {
    setMenu("");
    if (!(await confirmar({ titulo: "¿Quitar todos los adornos?", mensaje: "Se borran los textos, fotos, líneas, figuras y fondos propios de todas las partes. Puedes deshacerlo.", aceptar: "Quitar todo", peligro: true }))) return;
    cortarGrupo(); cambiar(p => ({ ...p, caras: {} })); setSel(null);
  }
  async function salir() {
    if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return;
    setSucio(false);
    onSalir();
  }

  /* --- vista --- */
  if (cargando) return html`<div class="bx-raiz"><div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Abriendo tu baúl…</div></div>`;

  const barra = html`
    <div class="bx-barra">
      <button class="bx-btn bx-osc" onClick=${e && galeria ? () => setGaleria(false) : salir} title=${e && galeria ? "Volver al diseño" : "Volver a la mesa"}>${IC.volver}<span>${e && galeria ? "Volver" : "Mesa"}</span></button>
      ${e && !galeria ? html`
        <input class="bx-titulo" value=${e.titulo} maxlength="120" placeholder=${"Nombre del PDF (p. ej. " + geo.modelo.nombre + " de Ana)"} onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/>
        <span style="font-size:12px;color:oklch(75% 0.03 60);font-weight:600;">${sucio ? "Cambios sin guardar" : guardadoEn ? "Guardado " + haceCuanto(guardadoEn) : ""}</span>
        <div style="flex:1;"></div>
        <div style="position:relative;" ref=${menuRef}>
          <button class="bx-btn bx-osc" onClick=${() => setMenu(menu === "ajustes" ? "" : "ajustes")} title="Más opciones">${IC.ajustes}</button>
          ${menu === "ajustes" && html`<div class="bx-menu">
            <button onClick=${descargarAjustes}>Descargar archivo de ajustes (.crea.json, con las fotos)</button>
            <button onClick=${cargarAjustes}>Abrir un archivo de ajustes…</button>
            <button onClick=${quitarAdornos}>Quitar todos los adornos…</button>
          </div>`}
        </div>
        <button class="bx-btn bx-osc" onClick=${guardar} disabled=${!!ocupado}>${IC.guardar}<span>${ocupado === "guardar" ? "Guardando…" : "Guardar"}</span></button>
        <button class="bx-btn bx-prim" onClick=${descargarPDF} disabled=${!!ocupado}>${IC.pdf}<span>${ocupado === "pdf" ? "Creando PDF…" : "Descargar PDF"}</span></button>`
      : html`<div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;">Baúles de recuerdo</div>`}
    </div>`;

  if (!e || galeria) return html`<div class="bx-raiz">${barra}<${Galeria} onElegir=${elegirModelo} blanco=${blancoInicio} onBlanco=${setBlancoInicio}/></div>`;

  const esPlantilla = !!caraObj.plantilla;
  const fondoCara = A.fondoDe({ ...e, blanco: false }, caraObj.id);
  const propio = !!(e.caras[caraObj.id] && e.caras[caraObj.id].propio);
  const cambiarFondoCara = (cambios, clave) => modCara(caraObj.id, c => ({ ...c, propio: true, color: c.color || fondoCara.color, color2: c.color2 || fondoCara.color2, patron: c.patron || fondoCara.patron, ...cambios }), clave);
  const mnCara = Math.min(Math.max(caraObj.w, caraObj.h), 20);
  const irACara = (id) => { setCara(id); setSel(null); setEditando(null); setPestana("disenar"); };
  const soltarFoto = (o) => ponerFoto(o);
  const nombreItem = (it) => NOMBRE_ITEM[it.tipo] + (it.tipo === "texto" ? ": " + it.texto.split("\n")[0] : it.tipo === "forma" ? ": " + (A.FORMAS[it.forma] || "")
    : it.tipo === "zona" ? ": " + ((it.texto || A.ZONAS[it.zona]).split("\n")[0]) : it.tipo === "imagen" && !it.img ? " (vacía)" : it.tipo === "imagen" && !fotoLista(it) ? " (vuelve a elegir la foto)" : "");
  const formaRapida = (id) => {
    setMenu("");
    const mn = Math.min(caraObj.w, caraObj.h, 9) * 0.35;
    agregar("forma", { forma: id, w: id === "cinta" || id === "etiqueta" ? mn * 2 : mn, h: id === "cinta" || id === "etiqueta" ? mn * 0.7 : id === "candado" ? mn * 1.25 : mn });
  };

  return html`
<div class="bx-raiz">
  ${barra}
  <div class="bx-cuerpo">
    <section class="bx-trabajo">
      <div class="bx-pestanas">
        ${[["disenar", "Diseñar"], ["3d", "Ver en 3D"], ["hojas", "Hojas para imprimir (" + nHojas + ")"]].map(([id, t]) => html`<button key=${id} class=${"bx-pest" + (pestana === id ? " on" : "")} onClick=${() => setPestana(id)}>${t}</button>`)}
      </div>
      <div class="bx-area">
        ${pestana === "disenar" && html`
          <div class="bx-disenar">
            <${VistaRed} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} cara=${caraObj.id} onCara=${irACara} onSoltar=${soltarFoto}/>
            <div class="bx-cara">
              <div class="bx-herr">
                <b style="font-size:13px;color:${TINTA};margin-right:4px;">${caraObj.nombre}</b>
                <span style="font-size:11.5px;color:${TINTA3};font-weight:700;">${cmTxt(caraObj.w)} × ${cmTxt(caraObj.h)}</span>
                <div style="flex:1;"></div>
                <button class="bx-hb" onClick=${botonFoto} title="Agregar una foto (también puedes arrastrarla o pegarla con Ctrl+V)">${IC.foto} Foto</button>
                <button class="bx-hb" onClick=${agregarTexto} title="Agregar texto">${IC.texto} Texto</button>
                <button class="bx-hb" onClick=${() => agregar("linea")} title="Agregar una línea">${IC.linea} Línea</button>
                <div style="position:relative;" ref=${formasRef}>
                  <button class=${"bx-hb" + (menu === "formas" ? " on" : "")} onClick=${() => setMenu(menu === "formas" ? "" : "formas")} title="Agregar una figura">${IC.figura} Figura</button>
                  ${menu === "formas" && html`<div class="bx-formas">${Object.entries(A.FORMAS).map(([id, n]) => html`<button key=${id} onClick=${() => formaRapida(id)}>${n}</button>`)}
                    <button onClick=${() => { setMenu(""); agregar("imagen", { borde: "polaroid" }); }}>Espacio para foto</button></div>`}
                </div>
                <div style="position:relative;" ref=${actRef}>
                  <button class=${"bx-hb" + (menu === "actividad" ? " on" : "")} onClick=${() => setMenu(menu === "actividad" ? "" : "actividad")} title="Agregar una zona para que el estudiante complete">${IC.actividad} Actividad</button>
                  ${menu === "actividad" && html`<div class="bx-formas lista">${Object.entries(A.ZONAS).map(([id, n]) => html`<button key=${id} onClick=${() => { setMenu(""); agregar("zona", { zona: id }); }}>${n}</button>`)}</div>`}
                </div>
                <span class="bx-sep"></span>
                <button class="bx-hb" onClick=${deshacer} disabled=${!pasado.current.length} title="Deshacer (Ctrl+Z)">${IC.deshacer}</button>
                <button class="bx-hb" onClick=${rehacer} disabled=${!futuro.current.length} title="Rehacer (Ctrl+Y)">${IC.rehacer}</button>
              </div>
              <${EditorCara} geo=${geo} cara=${caraObj} e=${e} imgs=${imgs.current} ver=${ver} sel=${sel} onSel=${setSel}
                onMod=${(id, c, clave) => modItem(id, c, clave + ":" + id)} onFin=${cortarGrupo} onSoltar=${soltarFoto}
                editando=${editando} onEditar=${(id) => { setEditando(id); if (id) setSel(id); }}/>
              <div class="bx-ayuda">${esPlantilla ? "Toda la plantilla: lo que pongas aquí puede pasar de una cara a otra. " : ""}Doble clic en un texto para escribir · arrastra para mover · cuadritos: tamaño · círculo: girar · suelta o pega (Ctrl+V) una imagen.</div>
            </div>
          </div>`}
        ${pestana === "3d" && html`<${Panel3D} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} onCara=${irACara} onSoltar=${soltarFoto}/>`}
        ${pestana === "hojas" && html`<${Hojas} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} titulo=${tituloFinal()} cabeTodo=${cabeTodo} onAjustar=${lomasGrande} grande=${grandeInfo} partes=${partes}/>`}
      </div>
    </section>

    <aside class="bx-panel">
      <div class="bx-sec">
        <h3>Modelo y tamaño</h3>
        <div class="bx-fila">
          <b style="flex:1;font-size:15px;color:${TINTA};">${geo.modelo.nombre}</b>
          <button class="bx-hb" onClick=${() => { setBlancoInicio(!!e.blanco); setGaleria(true); }}>Cambiar</button>
        </div>
        ${arm && html`<div class="bx-medida" title="Medidas de la caja armada y cerrada">
          <div><b>${num(arm.ancho)}</b><span>ancho</span></div><div><b>${num(arm.fondo)}</b><span>fondo</span></div><div><b>${num(arm.alto)}</b><span>alto (cm)</span></div></div>`}
        ${geo.modelo.medidas.map(x => html`<${Rango} key=${x.id} etiqueta=${x.nombre} valor=${e.medidas[x.id]} min=${x.min} max=${x.max} paso="0.1" onCambio=${(v) => ponerMedida(x.id, v)}/>`)}
        <div class="bx-fila" style="margin-top:10px;gap:6px;flex-wrap:wrap;">
          <button class="bx-hb chico" onClick=${() => escalar(0.9)} title="Toda la caja un 10 % más pequeña">${IC.menos} Más pequeña</button>
          <button class="bx-hb chico" onClick=${() => escalar(1.1)} title="Toda la caja un 10 % más grande">${IC.mas} Más grande</button>
          <button class="bx-hb chico" onClick=${lomasGrande} title="La más grande que cabe en la hoja, con las mismas proporciones">${IC.maximo} Lo más grande que quepa</button>
        </div>
        <div style="margin-top:12px;"><span class="bx-lbl">Cómo imprimir</span>
          <div style="margin-top:5px;"><${Segmento} opciones=${[[false, "Tamaño normal"], [true, "Grande por partes"]]} valor=${!!nivel} onCambio=${(v) => { cortarGrupo(); cambiar(p => ({ ...p, grande: v ? 2 : 0 })); }}/></div>
          ${nivel && !factores && html`<p class="bx-nota">Esta caja ya ocupa casi toda la hoja: no se puede ampliar sin cortar sus caras. Prueba una hoja más grande.</p>`}
          ${grande && html`
            <div style="margin-top:6px;"><${Segmento} opciones=${A.TAMANOS_GRANDES.map((x, i) => [x.id, x.nombre + " ×" + num(factores[i])])} valor=${grande.nivel} onCambio=${(v) => cambiar(p => ({ ...p, grande: v }))}/></div>
            <p class="bx-nota">La misma caja, ampliada ${num(grande.id)} veces: mide <b>${num(arm.ancho)} × ${num(arm.fondo)} × ${num(arm.alto)} cm</b>. Sale en <b>${partes.length} partes</b>, una por hoja; cada unión lleva una pestaña con letra que se pega por dentro, para que la caja quede firme.</p>`}
        </div>
        <div style="margin-top:12px;"><span class="bx-lbl">Hoja</span>
          <div style="margin-top:5px;"><${Segmento} opciones=${Object.entries(HOJAS).map(([k, h]) => [k, h.nombre])} valor=${e.hoja} onCambio=${(v) => cambiar(p => ({ ...p, hoja: v }))}/></div></div>
        ${cabeTodo
          ? html`<div class="bx-alerta" style="background:oklch(96% 0.03 150);color:oklch(38% 0.09 150);align-items:center;">${IC.ok}<span style="flex:1;">Cabe en ${hoja.nombre}: <b>${nHojas} ${nHojas === 1 ? "hoja" : "hojas"}</b> en el PDF.</span><button class="bx-hb chico" onClick=${() => setPestana("hojas")}>Revisar</button></div>`
          : html`<div class="bx-alerta" style="background:oklch(95.5% 0.035 25);color:${ROJO};flex-direction:column;">
              <div class="bx-fila" style="align-items:flex-start;">${IC.alerta}<span>Con estas medidas una pieza no cabe en la hoja ${hoja.nombre}.</span></div>
              <button class="bx-hb" style="align-self:flex-start;" onClick=${lomasGrande}>Ajustar a la hoja</button></div>`}
        <label class="bx-fila" style="margin-top:10px;cursor:pointer;"><input type="checkbox" checked=${e.instrucciones} onChange=${(ev) => cambiar(p => ({ ...p, instrucciones: ev.target.checked }))}/><span class="bx-lbl">Incluir hoja de instrucciones</span></label>
      </div>

      <div class="bx-sec">
        <h3>Parte que estás editando</h3>
        <select class="bx-sel" value=${caraObj.id} onChange=${(ev) => irACara(ev.target.value)}>
          ${geo.piezas.map((p, i) => html`<optgroup key=${p.id} label=${geo.piezas.length > 1 ? p.nombre : geo.modelo.nombre}>
            ${geo.caras.filter(c => c.pieza === i && !c.solapa).map(c => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}
            ${geo.caras.filter(c => c.pieza === i && c.solapa).map(c => html`<option key=${c.id} value=${c.id}>${c.nombre}</option>`)}
            <option value=${plantillas[i].id}>✦ ${plantillas[i].nombre} (texto libre)</option>
          </optgroup>`)}
        </select>
        ${esPlantilla
          ? html`<p class="bx-nota">Aquí los textos, líneas y actividades pueden cruzar de una cara a otra (por ejemplo, un título que da la vuelta a la caja). El fondo de cada parte se cambia eligiéndola.</p>`
          : e.blanco
            ? html`<p class="bx-nota">Estás en modo <b>en blanco</b>: todas las partes salen blancas. Puedes agregar textos, fotos y zonas de actividad. Para colorear, cambia a «Con diseño» en «Toda la caja».</p>`
            : html`
              <p class="bx-nota" style="margin-top:9px;">${propio ? "Esta parte tiene su propio fondo: los cambios de «Toda la caja» no la afectan." : "Si cambias el color o el patrón aquí, cambia solo esta parte."}</p>
              <div class="bx-fila" style="gap:14px;flex-wrap:wrap;">
                <${Color} etiqueta="Color" valor=${fondoCara.color} onCambio=${(v) => cambiarFondoCara({ color: v }, "cara-color:" + caraObj.id)}/>
                <${Color} etiqueta="Color del patrón" valor=${fondoCara.color2} onCambio=${(v) => cambiarFondoCara({ color2: v }, "cara-color2:" + caraObj.id)}/>
              </div>
              <${Patrones} f=${fondoCara} onCambio=${(v) => { cortarGrupo(); cambiarFondoCara({ patron: v }); }}/>
              ${propio && html`<div class="bx-fila" style="margin-top:9px;gap:6px;flex-wrap:wrap;">
                <button class="bx-hb chico" onClick=${() => { cortarGrupo(); modCara(caraObj.id, c => ({ items: c.items })); }}>Volver al fondo de toda la caja</button>
                <button class="bx-hb chico" onClick=${() => { cortarGrupo(); cambiar(p => ({ ...p, fondo: { ...fondoCara } })); }} title="Usa este fondo para todas las partes que no tienen fondo propio">Usarlo en toda la caja</button>
              </div>`}`}
        ${items.length > 0 && html`<div class="bx-items">
          ${items.slice().reverse().map(it => html`
            <button key=${it.id} class=${"bx-item" + (it.id === sel ? " on" : "")} onClick=${() => setSel(it.id)}>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nombreItem(it)}</span>
              <span class="bx-mini" title="Eliminar" onClick=${(ev) => { ev.stopPropagation(); quitarItem(it.id); }}>${IC.borrar}</span>
            </button>`)}
        </div>`}
        ${!items.length && html`<p class="bx-nota">Esta parte no tiene adornos. Agrega una foto, un texto, una línea, una figura o una actividad con los botones de arriba.</p>`}
      </div>

      ${itemSel && html`
        <div class="bx-sec">
          <h3>${NOMBRE_ITEM[itemSel.tipo]} seleccionada</h3>
          ${itemSel.tipo === "imagen" && html`
            <button class="bx-hb" style="width:100%;" onClick=${botonFoto}>${IC.foto} ${fotoLista(itemSel) ? "Cambiar foto" : "Elegir foto"}</button>
            ${!itemSel.img && html`<p class="bx-nota">Si la dejas vacía, en el PDF sale un recuadro para pegar una foto impresa.</p>`}
            ${itemSel.img && !fotoLista(itemSel) && html`<p class="bx-nota">Las fotos no se guardan en la nube: vuelve a elegirla o arrástrala aquí.</p>`}
            <div style="margin-top:10px;"><select class="bx-sel" value=${itemSel.borde} onChange=${(ev) => modItem(itemSel.id, { borde: ev.target.value })}>${Object.entries(A.BORDES_FOTO).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></div>
            <${Rango} etiqueta="Ancho" valor=${itemSel.w} min="0.3" max=${Math.max(mnCara * 1.5, itemSel.w)} onCambio=${(v) => modItem(itemSel.id, { w: v })}/>
            <${Rango} etiqueta="Alto" valor=${itemSel.h} min="0.3" max=${Math.max(mnCara * 1.5, itemSel.h)} onCambio=${(v) => modItem(itemSel.id, { h: v })}/>
            ${fotoLista(itemSel) && html`
              <${Rango} etiqueta="Encuadre horizontal" valor=${itemSel.fx ?? 0.5} min="0" max="1" paso="0.01" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => modItem(itemSel.id, { fx: v })}/>
              <${Rango} etiqueta="Encuadre vertical" valor=${itemSel.fy ?? 0.5} min="0" max="1" paso="0.01" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => modItem(itemSel.id, { fy: v })}/>`}`}
          ${itemSel.tipo === "texto" && html`
            <textarea class="bx-txt" rows="3" value=${itemSel.texto} maxlength="400" onInput=${(ev) => modItem(itemSel.id, { texto: ev.target.value }, "texto:" + itemSel.id)}></textarea>
            <p class="bx-nota" style="margin-top:4px;">Enter para otra línea. También puedes hacer doble clic en el texto para escribir encima.</p>
            <div style="margin-top:8px;"><select class="bx-sel" value=${itemSel.fuente} onChange=${(ev) => modItem(itemSel.id, { fuente: ev.target.value })}>${Object.entries(A.FUENTES).map(([k, f]) => html`<option value=${k}>${f.nombre}</option>`)}</select></div>
            <${Rango} etiqueta="Tamaño de letra" valor=${itemSel.tam} min="0.15" max=${Math.max(3, itemSel.tam)} paso="0.05" onCambio=${(v) => modItem(itemSel.id, { tam: v })}/>
            <${Rango} etiqueta="Separación entre letras" valor=${itemSel.espaciado || 0} min="-0.05" max="1" paso="0.01" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => modItem(itemSel.id, { espaciado: v })}/>
            <${Rango} etiqueta="Separación entre líneas" valor=${itemSel.interlineado || 1.25} min="0.8" max="3" paso="0.05" fmt=${(v) => "× " + v.toFixed(2).replace(".", ",")} onCambio=${(v) => modItem(itemSel.id, { interlineado: v })}/>
            <div style="margin-top:9px;"><${Segmento} opciones=${Object.entries(A.ALINEAR)} valor=${itemSel.alinear || "centro"} onCambio=${(v) => modItem(itemSel.id, { alinear: v })}/></div>
            <div class="bx-fila" style="gap:14px;flex-wrap:wrap;">
              <${Color} etiqueta="Color" valor=${itemSel.color} onCambio=${(v) => modItem(itemSel.id, { color: v })}/>
              <label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="checkbox" checked=${itemSel.negrita} onChange=${(ev) => modItem(itemSel.id, { negrita: ev.target.checked })}/><span class="bx-lbl">Negrita</span></label>
              <label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="checkbox" checked=${!!itemSel.contorno} onChange=${(ev) => modItem(itemSel.id, { contorno: ev.target.checked ? "#ffffff" : undefined })}/><span class="bx-lbl">Contorno</span></label>
            </div>
            ${itemSel.contorno && html`<${Color} etiqueta="Color del contorno" valor=${itemSel.contorno} onCambio=${(v) => modItem(itemSel.id, { contorno: v })}/>`}`}
          ${itemSel.tipo === "zona" && html`
            <select class="bx-sel" value=${itemSel.zona} onChange=${(ev) => modItem(itemSel.id, { zona: ev.target.value, texto: Object.values(A.ZONAS).includes(itemSel.texto) ? A.ZONAS[ev.target.value] : itemSel.texto })}>${Object.entries(A.ZONAS).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select>
            <div style="margin-top:8px;"><span class="bx-lbl">Indicación (puede ser una pregunta)</span>
              <textarea class="bx-txt" style="margin-top:5px;" rows="2" value=${itemSel.texto} maxlength="300" placeholder="Sin texto" onInput=${(ev) => modItem(itemSel.id, { texto: ev.target.value }, "texto:" + itemSel.id)}></textarea></div>
            <${Rango} etiqueta="Tamaño de letra" valor=${itemSel.tam || 0.42} min="0.2" max="1.2" paso="0.02" onCambio=${(v) => modItem(itemSel.id, { tam: v })}/>
            <${Rango} etiqueta="Ancho" valor=${itemSel.w} min="1" max=${Math.max(mnCara * 1.2, itemSel.w)} onCambio=${(v) => modItem(itemSel.id, { w: v })}/>
            <${Rango} etiqueta="Alto" valor=${itemSel.h} min="1" max=${Math.max(mnCara * 1.2, itemSel.h)} onCambio=${(v) => modItem(itemSel.id, { h: v })}/>
            ${(itemSel.zona === "responder" || itemSel.zona === "escribir") && html`<${Rango} etiqueta="Separación entre renglones" valor=${itemSel.renglon || Math.max(0.6, (itemSel.tam || 0.42) * 1.9)} min="0.4" max="2" paso="0.05" onCambio=${(v) => modItem(itemSel.id, { renglon: v })}/>`}
            <div class="bx-fila" style="gap:14px;flex-wrap:wrap;">
              <${Color} etiqueta="Color" valor=${itemSel.color} onCambio=${(v) => modItem(itemSel.id, { color: v })}/>
              <label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="checkbox" checked=${itemSel.fondo !== false} onChange=${(ev) => modItem(itemSel.id, { fondo: ev.target.checked ? undefined : false })}/><span class="bx-lbl">Fondo blanco</span></label>
            </div>`}
          ${itemSel.tipo === "linea" && html`
            <select class="bx-sel" value=${itemSel.estilo} onChange=${(ev) => modItem(itemSel.id, { estilo: ev.target.value })}>${Object.entries(A.LINEAS).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select>
            <${Rango} etiqueta="Largo" valor=${itemSel.w} min="0.3" max=${Math.max(mnCara * 1.6, itemSel.w)} onCambio=${(v) => modItem(itemSel.id, { w: v })}/>
            <${Rango} etiqueta="Grosor" valor=${itemSel.grosor} min="0.02" max="0.6" paso="0.01" fmt=${(v) => (v * 10).toFixed(1).replace(".", ",") + " mm"} onCambio=${(v) => modItem(itemSel.id, { grosor: v })}/>
            <${Color} etiqueta="Color" valor=${itemSel.color} onCambio=${(v) => modItem(itemSel.id, { color: v })}/>`}
          ${itemSel.tipo === "forma" && html`
            <select class="bx-sel" value=${itemSel.forma} onChange=${(ev) => modItem(itemSel.id, { forma: ev.target.value })}>${Object.entries(A.FORMAS).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select>
            <${Rango} etiqueta="Ancho" valor=${itemSel.w} min="0.2" max=${Math.max(mnCara * 1.6, itemSel.w)} onCambio=${(v) => modItem(itemSel.id, { w: v })}/>
            <${Rango} etiqueta="Alto" valor=${itemSel.h} min="0.2" max=${Math.max(mnCara * 1.6, itemSel.h)} onCambio=${(v) => modItem(itemSel.id, { h: v })}/>
            <div class="bx-fila" style="gap:14px;flex-wrap:wrap;">
              <${Color} etiqueta="Relleno" valor=${itemSel.color} onCambio=${(v) => modItem(itemSel.id, { color: v, sinRelleno: false })}/>
              <label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="checkbox" checked=${!!itemSel.borde} onChange=${(ev) => modItem(itemSel.id, { borde: ev.target.checked ? "#2a1d14" : undefined, ...(ev.target.checked ? {} : { sinRelleno: false }) })}/><span class="bx-lbl">Borde</span></label>
            </div>
            ${itemSel.borde && html`
              <${Color} etiqueta="Color del borde" valor=${itemSel.borde} onCambio=${(v) => modItem(itemSel.id, { borde: v })}/>
              <label class="bx-fila" style="margin-top:8px;cursor:pointer;"><input type="checkbox" checked=${!!itemSel.sinRelleno} onChange=${(ev) => modItem(itemSel.id, { sinRelleno: ev.target.checked })}/><span class="bx-lbl">Solo el borde (sin relleno)</span></label>`}`}
          <${Rango} etiqueta="Giro" valor=${itemSel.rot || 0} min="-180" max="180" paso="1" fmt=${(v) => Math.round(v) + "°"} onCambio=${(v) => modItem(itemSel.id, { rot: v })}/>
          <${Rango} etiqueta="Opacidad" valor=${itemSel.opacidad ?? 1} min="0.1" max="1" paso="0.05" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => modItem(itemSel.id, { opacidad: v })}/>
          <div class="bx-fila" style="margin-top:12px;gap:6px;flex-wrap:wrap;">
            <button class="bx-hb" onClick=${() => duplicar(itemSel)} title="Duplicar">${IC.duplicar} Duplicar</button>
            <button class="bx-hb" onClick=${() => orden(itemSel, 1)} title="Traer al frente">${IC.frente}</button>
            <button class="bx-hb" onClick=${() => orden(itemSel, -1)} title="Enviar atrás">${IC.atras}</button>
            <button class="bx-hb" style="color:${ROJO};" onClick=${() => quitarItem(itemSel.id)} title="Eliminar">${IC.borrar} Eliminar</button>
          </div>
        </div>`}

      <div class="bx-sec">
        <h3>Tus imágenes</h3>
        ${(e.imagenes || []).length > 0 && html`<div class="bx-imgs">
          ${e.imagenes.map(im => html`
            <div key=${im.id} class="bx-img" draggable="true" title="Toca para ponerla en la parte elegida, o arrástrala a una cara"
              onDragStart=${(ev) => { ev.dataTransfer.setData(tipoImg, im.id); ev.dataTransfer.effectAllowed = "copy"; }}
              onClick=${() => usarImagen(im.id)}>
              <img src=${im.data} alt=""/>
              <button class="x" title="Quitar de la lista" onClick=${(ev) => { ev.stopPropagation(); quitarImagen(im.id); }}>×</button>
            </div>`)}
        </div>`}
        <div class=${"bx-caida" + (encimaLib ? " encima" : "")}
          onClick=${async () => subirALaBiblioteca(await elegirArchivo("image/*", true))}
          onDragOver=${(ev) => { if (traeImagen(ev)) { ev.preventDefault(); setEncimaLib(true); } }} onDragLeave=${() => setEncimaLib(false)}
          onDrop=${(ev) => { ev.preventDefault(); setEncimaLib(false); subirALaBiblioteca([...(ev.dataTransfer.files || [])]); }}>
          Arrastra aquí tus imágenes o <u>elígelas</u>
        </div>
        <p class="bx-nota">Las imágenes se quedan en tu equipo: no se suben ni se guardan en la nube. Al volver a abrir el baúl, los recuadros quedan listos para elegir la foto de nuevo. El archivo de ajustes sí las guarda.</p>
      </div>

      <div class="bx-sec">
        <h3>Toda la caja</h3>
        <${Segmento} opciones=${[[false, "Con diseño"], [true, "En blanco"]]} valor=${!!e.blanco} onCambio=${(v) => { cortarGrupo(); cambiar(p => ({ ...p, blanco: v })); }}/>
        ${e.blanco
          ? html`<p class="bx-nota">Sin colores ni patrones: solo las líneas para recortar y doblar, y lo que agregues (textos, fotos, actividades). Tu diseño anterior se conserva: vuelve a «Con diseño» para verlo.</p>`
          : html`
            <p class="bx-nota">Cambia todas las partes que no tienen fondo propio.</p>
            <div class="bx-fila" style="gap:14px;flex-wrap:wrap;">
              <${Color} etiqueta="Color" valor=${e.fondo.color} onCambio=${(v) => cambiar(p => ({ ...p, fondo: { ...p.fondo, color: v } }), "fondo-color")}/>
              <${Color} etiqueta="Color del patrón" valor=${e.fondo.color2} onCambio=${(v) => cambiar(p => ({ ...p, fondo: { ...p.fondo, color2: v } }), "fondo-color2")}/>
            </div>
            <${Patrones} f=${e.fondo} onCambio=${(v) => cambiar(p => ({ ...p, fondo: { ...p.fondo, patron: v } }))}/>`}
        <div style="margin-top:12px;"><span class="bx-lbl">Papel en que vas a imprimir</span>
          <div style="margin-top:5px;"><${Segmento} opciones=${Object.entries(A.PAPELES).map(([k, p]) => [k, p.nombre])} valor=${e.papel} onCambio=${(v) => cambiar(p => ({ ...p, papel: v }))}/></div>
          ${e.papel === "color" && html`<${Color} etiqueta="Color de la cartulina (se ve por dentro)" valor=${e.colorPapel} onCambio=${(v) => cambiar(p => ({ ...p, colorPapel: v }), "papel-color")}/>`}
        </div>
        <button class="bx-hb chico" style="margin-top:12px;" onClick=${quitarAdornos}>${IC.borrar} Quitar todos los adornos</button>
      </div>
    </aside>
  </div>
</div>`;
}
