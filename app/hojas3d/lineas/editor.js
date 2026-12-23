// editor.js — «Líneas de Tiempo Creativas» (mesa Artefactos en 3D).
//
// Galería de diseños de líneas de tiempo (llegan uno por uno): la giratoria,
// la Torre del tiempo y la Cordillera del tiempo. Cada diseño es un
// adaptador (<diseño>/diseno.js) con su estado, piezas, zonas, paneles, 3D y
// hojas; este editor pone lo común: galería, lista de piezas, pieza grande con
// zonas, panel de cada hecho (fecha, título, foto, texto, color y forma),
// deshacer, guardar, ajustes y PDF carta al 100 %.
// Se guarda en Firestore como artefacto tipo «lineas» SIN las fotos; el
// archivo de ajustes (.crea.json) sí las lleva.

import { html, useState, useEffect, useRef, useMemo } from "../../lib.js";
import { css, uid, haceCuanto } from "../../ui.js";
import { db, doc, getDoc, setDoc } from "../../firebase.js";
import { confirmar, avisar, notificar } from "../../dialogo.js";
import { HOJAS } from "../popup3d/piezas.js";
import { crearPDF, descargar, nombreArchivo } from "../popup3d/plantilla.js?v=20261218";
import { marcaLista } from "../marca.js?v=20261218";
import { area, normalizar, cajaDe, aPlano, poligonoSimple } from "./comun/formas.js?v=20261218";
import { IC, Segmento, Rango, num } from "./comun/ui.js?v=20261218";
import { PALETAS, CENTROS, nuevoId, FORMATO } from "./comun/estado.js?v=20261218";
import giratoria from "./giratoria/diseno.js?v=20261218";
import torre from "./torre/diseno.js?v=20261218";
import cordillera from "./cordillera/diseno.js?v=20261218";
import marco from "./marco/diseno.js?v=20261218";
import teatro from "./teatro/diseno.js?v=20261218";
import cascada from "./cascada/diseno.js?v=20261218";
import mapa from "./mapa/diseno.js?v=20261218";
import meandro from "./meandro/diseno.js?v=20261221";
import estanteria from "./estanteria/diseno.js?v=20261221";

const MESA = "hojas3d", TIPO = "lineas";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
const CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)", NARANJA = "oklch(62% 0.17 48)";
const ROJO = "oklch(50% 0.17 25)";
const MAX_NUBE = 850000;
const K_PDF = 200 / 25.4, K_PREVIA = 2.4;   // px por mm

/** Diseños de la galería. Cada diseño nuevo se agrega aquí (y en su carpeta), y su nombre en LINEAS de vistas/ingreso/dibujos.js. */
const DISENOS = [giratoria, torre, cordillera, marco, teatro, cascada, mapa, meandro, estanteria];
const DIS = Object.fromEntries(DISENOS.map(d => [d.id, d]));
const disenoDe = (e) => DIS[e && e.diseno] || giratoria;
function deserializar(o) {
  if (!o || o.formato !== FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  return (DIS[o.diseno] || giratoria).deserializar(o);
}

css("v-lineas", `
  .lt-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;flex-direction:column;}
  .lt-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:${CAFE_OSC};color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .lt-titulo{flex:1;min-width:180px;max-width:520px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;outline:none;}
  .lt-titulo:focus{border-color:${NARANJA};}
  .lt-titulo::placeholder{color:oklch(68% 0.03 60);font-weight:600;}
  .lt-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;}
  .lt-btn:disabled{opacity:.55;cursor:default;}
  .lt-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);}
  .lt-osc:hover:not(:disabled){background:oklch(36% 0.055 45);}
  .lt-prim{background:${NARANJA};color:oklch(99% 0.005 75);}
  .lt-prim:hover:not(:disabled){background:oklch(57% 0.17 46);}
  .lt-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 350px;min-height:0;}
  @media (min-width:961px){ .lt-cuerpo{flex:none;height:calc(var(--alto-vista,100vh) - 56px);min-height:440px;grid-template-rows:minmax(0,1fr);} }
  @media (max-width:960px){ .lt-cuerpo{grid-template-columns:1fr;} .lt-trabajo{height:78vh;} }
  .lt-trabajo{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid ${BORDE};}
  .lt-pestanas{display:flex;gap:4px;padding:10px 14px 0;background:${FONDO};}
  .lt-pest{border:1px solid transparent;border-bottom:none;background:transparent;border-radius:10px 10px 0 0;padding:9px 15px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .lt-pest.on{background:${PAPEL};border-color:${BORDE};color:${TINTA};}
  .lt-area{flex:1;position:relative;background:${PAPEL};border-top:1px solid ${BORDE};min-height:0;display:flex;flex-direction:column;}
  .lt-disenar{flex:1;display:grid;grid-template-columns:150px minmax(0,1fr);min-height:0;}
  @media (max-width:700px){ .lt-disenar{grid-template-columns:1fr;grid-template-rows:120px minmax(0,1fr);} .lt-piezas{flex-direction:row !important;overflow-x:auto;} .lt-pieza{min-width:96px;} }
  .lt-piezas{overflow:auto;padding:10px;border-right:1px solid ${BORDE};background:oklch(97.5% 0.01 72);display:flex;flex-direction:column;gap:8px;min-height:0;}
  .lt-pieza{display:flex;flex-direction:column;align-items:center;gap:4px;border:1.5px solid ${BORDE};border-radius:12px;background:${PAPEL};padding:7px 6px 6px;cursor:pointer;font:inherit;}
  .lt-pieza:hover{border-color:oklch(80% 0.06 60);}
  .lt-pieza.on{border-color:${NARANJA};box-shadow:0 0 0 2px oklch(70% 0.15 55 / 0.2);}
  .lt-pieza canvas{display:block;max-width:100%;}
  .lt-pieza b{font-size:11px;font-weight:800;color:${TINTA2};max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .lt-pieza.aviso b{color:${ROJO};}
  .lt-grande{flex:1;position:relative;min-height:0;overflow:hidden;background:repeating-conic-gradient(oklch(96% 0.006 70) 0% 25%, oklch(98.5% 0.004 70) 0% 50%) 0 0/22px 22px;}
  .lt-grande canvas, .lt-grande svg{position:absolute;}
  .lt-zona{fill:transparent;stroke:transparent;cursor:pointer;}
  .lt-zona:hover{fill:oklch(70% 0.15 150 / 0.14);stroke:oklch(48% 0.12 150);}
  .lt-soltar{position:absolute;inset:10px;border:2.5px dashed ${NARANJA};border-radius:16px;background:oklch(97% 0.03 60 / 0.88);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;color:${CAFE};pointer-events:none;z-index:6;}
  .lt-ayuda{font-size:12px;color:${TINTA3};font-weight:600;padding:6px 14px;border-top:1px solid ${BORDE};background:${PAPEL};}
  .lt-panel{overflow-y:auto;background:${PAPEL};min-height:0;}
  .lt-sec{padding:15px 18px;border-bottom:1px solid oklch(93% 0.012 65);}
  .lt-sec h3{margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${TINTA3};display:flex;align-items:center;gap:8px;}
  .lt-nota{font-size:12px;color:${TINTA3};font-weight:600;margin:8px 0 0;line-height:1.45;}
  .lt-fila{display:flex;align-items:center;gap:8px;}
  .lt-lbl{font-size:12.5px;font-weight:700;color:${TINTA2};}
  .lt-val{font-family:'IBM Plex Mono',monospace;font-size:12px;font-weight:600;color:${TINTA};min-width:52px;text-align:right;}
  .lt-rango{flex:1;accent-color:${NARANJA};min-width:0;}
  .lt-campo{display:block;margin-top:9px;}
  .lt-campo > span{display:block;font-size:12px;font-weight:800;color:${TINTA2};margin-bottom:4px;}
  .lt-txt{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:13.5px;color:${TINTA};resize:vertical;}
  .lt-txt:focus{outline:none;border-color:${NARANJA};}
  .lt-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;}
  .lt-seg button{flex:1;border:none;background:${PAPEL};padding:7px 6px;font:inherit;font-size:12px;font-weight:800;color:${TINTA2};cursor:pointer;}
  .lt-seg button + button{border-left:1px solid ${BORDE};}
  .lt-seg button.on{background:oklch(94% 0.05 60);color:${CAFE};}
  .lt-hb{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;min-width:32px;padding:0 10px;border-radius:9px;border:1px solid ${BORDE};background:${PAPEL};color:${TINTA2};font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;}
  .lt-hb:hover:not(:disabled){background:oklch(96% 0.015 70);}
  .lt-hb:disabled{opacity:.45;cursor:default;}
  .lt-hb.on{background:oklch(94% 0.05 60);border-color:${NARANJA};color:${CAFE};}
  .lt-color{width:34px;height:30px;border:1.5px solid ${BORDE};border-radius:8px;padding:2px;background:${PAPEL};cursor:pointer;flex:none;}
  .lt-muestras{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;}
  .lt-muestra{width:22px;height:22px;border-radius:7px;border:1.5px solid oklch(0% 0 0 / 0.12);cursor:pointer;padding:0;}
  .lt-muestra.on{outline:2.5px solid ${NARANJA};outline-offset:1px;}
  .lt-formas{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;}
  .lt-forma{display:flex;flex-direction:column;align-items:center;gap:2px;border:1.5px solid ${BORDE};border-radius:10px;background:${PAPEL};padding:5px 2px 4px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700;color:${TINTA2};}
  .lt-forma.on{border-color:${NARANJA};background:oklch(97% 0.025 65);color:${TINTA};}
  .lt-forma svg{width:100%;height:46px;}
  .lt-alerta{display:flex;gap:8px;font-size:12.5px;line-height:1.45;font-weight:600;padding:8px 10px;border-radius:10px;margin-top:9px;background:oklch(95.5% 0.035 25);color:${ROJO};align-items:flex-start;}
  .lt-paletas{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:8px;}
  .lt-paleta{border:1.5px solid ${BORDE};border-radius:9px;background:${PAPEL};padding:4px;cursor:pointer;font:inherit;font-size:10.5px;font-weight:700;color:${TINTA2};display:flex;flex-direction:column;gap:3px;align-items:stretch;}
  .lt-paleta i{display:flex;height:12px;border-radius:4px;overflow:hidden;}
  .lt-paleta i span{flex:1;}
  .lt-paleta.on{border-color:${NARANJA};}
  .lt-chk{display:flex;gap:8px;align-items:flex-start;margin-top:10px;font-size:12.5px;font-weight:700;color:${TINTA2};cursor:pointer;}
  .lt-chk input{accent-color:${NARANJA};margin-top:2px;}
  .lt-menu{position:absolute;right:0;top:44px;min-width:270px;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;padding:6px;box-shadow:0 16px 40px oklch(30% 0.04 50 / 0.25);z-index:50;}
  .lt-menu button{display:flex;width:100%;gap:9px;align-items:center;text-align:left;border:none;background:none;padding:9px 11px;border-radius:8px;font:inherit;font-size:13.5px;font-weight:700;color:${TINTA};cursor:pointer;}
  .lt-menu button:hover{background:oklch(95% 0.02 65);}
  .lt-3d{flex:1;position:relative;min-height:0;}
  .lt-3d-ctl{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;background:oklch(99% 0.005 75 / 0.93);border:1px solid ${BORDE};border-radius:14px;padding:9px 12px;box-shadow:0 8px 24px oklch(30% 0.04 50 / 0.12);}
  .lt-tarjeta{position:absolute;top:38px;left:12px;width:min(300px,calc(100% - 24px));background:oklch(99.5% 0.004 75 / 0.95);border:1px solid ${BORDE};border-radius:14px;padding:12px 14px;box-shadow:0 8px 24px oklch(30% 0.04 50 / 0.12);}
  .lt-tarjeta .f{font-family:'Fraunces',serif;font-size:22px;font-weight:600;color:${TINTA};line-height:1.1;}
  .lt-tarjeta .t{font-size:14px;font-weight:800;color:${TINTA};margin-top:3px;}
  .lt-tarjeta p{font-size:13px;font-weight:500;color:${TINTA2};margin:6px 0 0;line-height:1.45;max-height:30vh;overflow:auto;white-space:pre-wrap;}
  .lt-hojas-raiz{flex:1;display:flex;flex-direction:column;min-height:0;}
  .lt-hojas-info{display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center;padding:12px 18px;border-bottom:1px solid ${BORDE};background:oklch(98% 0.01 72);font-size:13px;font-weight:700;color:${TINTA2};}
  .lt-hojas-info b{color:${TINTA};}
  .lt-hojas{flex:1;overflow:auto;padding:18px;display:grid;gap:18px;align-content:start;}
  .lt-hoja{margin:0;background:#fff;border-radius:6px;box-shadow:0 4px 14px oklch(30% 0.04 50 / 0.14);overflow:hidden;}
  .lt-hoja img{display:block;width:100%;height:auto;}
  .lt-hoja figcaption{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-top:1px solid ${BORDE};font-size:12px;font-weight:600;color:${TINTA2};background:${PAPEL};}
  .lt-hoja figcaption b{font-size:12.5px;color:${TINTA};}
  .lt-galeria-raiz{flex:1;overflow:auto;padding:22px clamp(14px,3vw,30px) 40px;}
  .lt-galeria{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;}
  .lt-modelo{display:flex;flex-direction:column;gap:6px;border:1.5px solid ${BORDE};border-radius:16px;background:${PAPEL};padding:8px 8px 12px;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,transform .15s,box-shadow .15s;}
  .lt-modelo:hover:not(.prox){border-color:${NARANJA};transform:translateY(-2px);box-shadow:0 10px 24px oklch(30% 0.04 50 / 0.13);}
  .lt-modelo.prox{cursor:default;border-style:dashed;background:oklch(98% 0.008 70);}
  .lt-modelo .im{width:100%;aspect-ratio:4/3;border-radius:11px;background:oklch(95.5% 0.015 72);display:flex;align-items:center;justify-content:center;color:${TINTA3};overflow:hidden;}
  .lt-modelo .im img{width:100%;height:100%;object-fit:cover;display:block;}
  .lt-modelo b{font-size:15px;font-weight:800;color:${TINTA};padding:0 4px;}
  .lt-modelo span.d{font-size:12.5px;line-height:1.45;font-weight:600;color:${TINTA2};padding:0 4px;}
  .lt-chip{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:oklch(94% 0.05 75);color:oklch(45% 0.1 65);}
  .lt-dibujo{position:fixed;inset:0;z-index:200;background:oklch(20% 0.02 45 / 0.55);display:flex;align-items:center;justify-content:center;padding:16px;}
  .lt-dibujo > div{background:${PAPEL};border-radius:18px;padding:16px;box-shadow:0 24px 60px oklch(20% 0.03 45 / 0.4);width:min(420px,100%);}
  .lt-dibujo canvas{width:100%;aspect-ratio:1;border:1.5px dashed ${BORDE};border-radius:12px;background:#fff;touch-action:none;cursor:crosshair;display:block;}
`);

/* ---------- utilidades ---------- */

const enCampo = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
const esHecho = (id) => typeof id === "number";

function elegirArchivo(accept) {
  return new Promise((ok) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept;
    i.onchange = () => ok(i.files && i.files[0] ? i.files[0] : null);
    i.click();
  });
}

/** Archivo de imagen → JPEG reducido (data URL). */
async function prepararImagen(archivo, max = 900, calidad = 0.85) {
  if (!archivo || !/^image\//.test(archivo.type)) throw new Error("El archivo no es una imagen.");
  let img;
  try { img = await createImageBitmap(archivo, { imageOrientation: "from-image" }); }
  catch {
    img = await new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error("No se pudo leer la imagen.")); im.src = URL.createObjectURL(archivo); });
  }
  const esc = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * esc)); c.height = Math.max(1, Math.round(img.height * esc));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", calidad);
}

/** SVG → polígono normalizado (la figura más grande del archivo). */
async function formaDeSVG(archivo) {
  const texto = await archivo.text();
  const d = new DOMParser().parseFromString(texto, "image/svg+xml");
  const svg = d.querySelector("svg");
  if (!svg || d.querySelector("parsererror")) throw new Error("El archivo no es un SVG válido.");
  svg.querySelectorAll("script,foreignObject").forEach(n => n.remove());
  const caja = document.createElement("div");
  caja.style.cssText = "position:fixed;left:-10000px;top:0;width:400px;height:400px;overflow:hidden;visibility:hidden;";
  const vivo = document.importNode(svg, true);
  vivo.setAttribute("width", "400"); vivo.setAttribute("height", "400");
  caja.appendChild(vivo); document.body.appendChild(caja);
  try {
    let mejor = null, ar = 0, figuras = 0;
    for (const el of vivo.querySelectorAll("path,polygon,polyline,circle,ellipse,rect")) {
      let b; try { b = el.getBBox(); } catch { continue; }
      const m = el.getCTM();
      const a = b.width * b.height * (m ? Math.abs(m.a * m.d - m.b * m.c) : 1);
      if (a > 0) figuras++;
      if (a > ar && typeof el.getTotalLength === "function") { ar = a; mejor = el; }
    }
    if (!mejor) throw new Error("No encontré ninguna figura en el SVG.");
    const L = mejor.getTotalLength(), M = mejor.getCTM(), n = 260, pts = [];
    for (let i = 0; i < n; i++) {
      const p = mejor.getPointAtLength(L * i / n);
      const q = M ? new DOMPoint(p.x, p.y).matrixTransform(M) : p;
      if (!pts.length || Math.hypot(q.x - pts[pts.length - 1][0], q.y - pts[pts.length - 1][1]) > 1e-6) pts.push([q.x, q.y]);
    }
    if (pts.length < 3 || Math.abs(area(pts)) < 1e-6) throw new Error("La figura del SVG no tiene área.");
    return { pts: normalizar(pts), otras: figuras > 1 };
  } finally { caja.remove(); }
}

/* ---------- galería ---------- */

const MINIS = new Map();
function Galeria({ onElegir, blanco, onBlanco }) {
  const [, setVer] = useState(0);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try { await document.fonts.ready; } catch { /* sin fuentes */ }
      for (const d of DISENOS) {
        if (!vivo || MINIS.has(d.id)) continue;
        try {
          const e = d.nuevo();
          MINIS.set(d.id, d.foto(d.construir(e), e, new Map(), 560, 420).toDataURL("image/jpeg", 0.82));
        } catch (err) { console.error(err); MINIS.set(d.id, ""); }
        setVer(v => v + 1);
        await new Promise(r => setTimeout(r, 30));
      }
    })();
    return () => { vivo = false; };
  }, []);
  return html`
    <div class="lt-galeria-raiz">
      <div style="max-width:1180px;margin:0 auto 16px;">
        <h2 style="font-family:'Fraunces',serif;font-size:clamp(22px,3vw,30px);font-weight:600;color:${TINTA};margin:0;">Elige un diseño de línea de tiempo</h2>
        <p style="font-size:14px;color:${TINTA2};font-weight:600;margin:6px 0 0;max-width:780px;line-height:1.5;">Cada diseño trae sus piezas para recortar y armar. Escribes las fechas y los hechos, pones fotos, cambias colores y formas, lo ves armarse en 3D y descargas el PDF para imprimir al 100 %.</p>
        <div class="lt-fila" style="margin-top:14px;"><span class="lt-lbl">Empezar</span>
          <div style="width:260px;"><${Segmento} opciones=${[[false, "Con ejemplo"], [true, "En blanco"]]} valor=${blanco} onCambio=${onBlanco}/></div></div>
        ${blanco && html`<p class="lt-nota" style="font-size:12.5px;">En blanco: los hechos salen sin fechas ni textos, listos para que los escribas aquí o a mano después de imprimir.</p>`}
      </div>
      <div class="lt-galeria">
        ${DISENOS.map(d => {
          const mini = MINIS.get(d.id);
          return html`
            <button key=${d.id} type="button" class="lt-modelo" onClick=${() => onElegir(d.id)}>
              <div class="im">${mini ? html`<img src=${mini} alt=""/>` : IC.linea}</div>
              <div style="display:flex;align-items:center;gap:6px;padding:2px 4px 0;"><b style="padding:0;flex:1;">${d.nombre}</b><span class="lt-chip">${d.nivel}</span></div>
              <span class="d">${d.desc}</span>
              <span class="d" style="color:${TINTA3};">${d.piezasTxt}</span>
            </button>`;
        })}
        <div class="lt-modelo prox" aria-disabled="true">
          <div class="im" style="background:oklch(97% 0.01 70);">${IC.linea}</div>
          <b>Más diseños en camino</b>
          <span class="d">Aquí irán apareciendo nuevos diseños de líneas de tiempo.</span>
        </div>
      </div>
    </div>`;
}

/* ---------- miniaturas de las formas ---------- */

function caminoSVG(pts) { return "M" + pts.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join("L") + "Z"; }
function MiniForma({ D, e, i, forma }) {
  const s = D.forma.mini(e, i, forma), c = cajaDe(s), m = Math.max(c.w, c.h) * 0.06;
  return html`<svg viewBox=${(c.x0 - m) + " " + (c.y0 - m) + " " + (c.w + 2 * m) + " " + (c.h + 2 * m)} preserveAspectRatio="xMidYMid meet"><path d=${caminoSVG(s)} fill="oklch(85% 0.08 70)" stroke="oklch(45% 0.08 50)" stroke-width=${Math.max(c.w, c.h) / 60}/></svg>`;
}

/* ---------- dibujar una forma ---------- */

function DibujarForma({ titulo, nota, onListo, onCancelar }) {
  const lienzo = useRef(null), trazo = useRef([]), activo = useRef(false);
  const [hay, setHay] = useState(false);
  const pintar = () => {
    const c = lienzo.current; if (!c) return;
    const ctx = c.getContext("2d"), t = trazo.current;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#e9e1d8"; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * c.width / 8, 0); ctx.lineTo(i * c.width / 8, c.height); ctx.moveTo(0, i * c.height / 8); ctx.lineTo(c.width, i * c.height / 8); ctx.stroke(); }
    if (t.length < 2) return;
    ctx.beginPath(); ctx.moveTo(t[0][0], t[0][1]); for (const p of t) ctx.lineTo(p[0], p[1]);
    if (!activo.current) ctx.closePath();
    ctx.fillStyle = "rgba(242,158,76,0.35)"; if (!activo.current) ctx.fill();
    ctx.strokeStyle = "#c2621f"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();
  };
  useEffect(() => { const c = lienzo.current; c.width = c.height = 720; pintar(); }, []);
  const punto = (ev) => { const r = lienzo.current.getBoundingClientRect(); return [(ev.clientX - r.left) * 720 / r.width, (ev.clientY - r.top) * 720 / r.height]; };
  return html`
    <div class="lt-dibujo" onPointerDown=${(ev) => { if (ev.target === ev.currentTarget) onCancelar(); }}>
      <div>
        <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:${TINTA};">${titulo}</div>
        <p class="lt-nota" style="margin:4px 0 10px;">Traza el contorno de un solo trazo. Al soltar, se cierra sola. ${nota}</p>
        <canvas ref=${lienzo}
          onPointerDown=${(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); activo.current = true; trazo.current = [punto(ev)]; setHay(false); pintar(); }}
          onPointerMove=${(ev) => { if (!activo.current) return; const p = punto(ev), u = trazo.current[trazo.current.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > 4) { trazo.current.push(p); pintar(); } }}
          onPointerUp=${() => { activo.current = false; setHay(trazo.current.length > 12); pintar(); }}></canvas>
        <div class="lt-fila" style="margin-top:12px;justify-content:flex-end;">
          <button class="lt-hb" onClick=${() => { trazo.current = []; setHay(false); pintar(); }}>Borrar</button>
          <div style="flex:1;"></div>
          <button class="lt-hb" onClick=${onCancelar}>Cancelar</button>
          <button class="lt-btn lt-prim" disabled=${!hay} onClick=${() => {
            const t = trazo.current;
            if (t.length < 12 || Math.abs(area(t)) < 2000) { avisar("Dibuja una forma más grande y cerrada."); return; }
            onListo(normalizar(t));
          }}>Usar esta forma</button>
        </div>
      </div>
    </div>`;
}

/* ---------- lista de piezas y pieza grande ---------- */

function ListaPiezas({ D, geo, e, imgs, ver, sel, onSel, onSoltar }) {
  const refs = useRef({});
  const piezas = D.piezas(geo, e);
  useEffect(() => {
    const t = setTimeout(() => {
      for (const p of piezas) {
        const c = refs.current[p.id]; if (!c) continue;
        const caja = p.caja, k = Math.min(110 / caja.w, 92 / caja.h) * 2;
        c.width = Math.round(caja.w * k); c.height = Math.round(caja.h * k);
        c.style.width = (c.width / 2) + "px"; c.style.height = (c.height / 2) + "px";
        const ctx = c.getContext("2d");
        ctx.setTransform(k, 0, 0, k, -caja.x0 * k, -caja.y0 * k);
        D.pintar(ctx, geo, p.id, e, imgs, "mini");
      }
    }, 60);
    return () => clearTimeout(t);
  }, [geo, e, ver]);
  return html`
    <div class="lt-piezas">
      ${piezas.map(p => html`
        <button key=${String(p.id)} type="button" class=${"lt-pieza" + (sel === p.id ? " on" : "") + (p.aviso ? " aviso" : "")}
          onClick=${() => onSel(p.id)} title=${p.nombre}
          onDragOver=${(ev) => { if (esHecho(p.id)) ev.preventDefault(); }}
          onDrop=${(ev) => { if (!esHecho(p.id)) return; ev.preventDefault(); const f = [...(ev.dataTransfer.files || [])].find(x => /^image\//.test(x.type)); if (f) onSoltar(p.id, f); }}>
          <canvas ref=${(el) => { refs.current[p.id] = el; }}></canvas>
          <b>${p.nombre}</b>
        </button>`)}
    </div>`;
}

function PiezaGrande({ D, geo, e, imgs, ver, sel, onZona, onSoltar }) {
  const caja = useRef(null), lienzo = useRef(null);
  const [tam, setTam] = useState({ w: 400, h: 300 });
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(() => { const r = caja.current.getBoundingClientRect(); setTam({ w: Math.max(50, r.width), h: Math.max(50, r.height) }); });
    ro.observe(caja.current);
    return () => ro.disconnect();
  }, []);
  const cp = D.cajaGrande(geo, sel);
  const esc = Math.min((tam.w - 30) / cp.w, (tam.h - 30) / cp.h);
  const w = cp.w * esc, h = cp.h * esc, x = (tam.w - w) / 2, y = (tam.h - h) / 2;
  useEffect(() => {
    const c = lienzo.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), k = esc * dpr;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(k, 0, 0, k, -cp.x0 * k, -cp.y0 * k);
    D.pintar(ctx, geo, sel, e, imgs, "editor");
  }, [geo, e, ver, sel, tam.w, tam.h]);
  const zonas = D.zonas(geo, sel, e);
  const ancho = Math.max(cp.w, cp.h) / 300;
  return html`
    <div class="lt-grande" ref=${caja}
      onDragOver=${(ev) => { if (esHecho(sel) && [...(ev.dataTransfer.types || [])].includes("Files")) { ev.preventDefault(); setEncima(true); } }}
      onDragLeave=${() => setEncima(false)}
      onDrop=${(ev) => { ev.preventDefault(); setEncima(false); if (!esHecho(sel)) return; const a = [...(ev.dataTransfer.files || [])].find(x => /^image\//.test(x.type)); if (a) onSoltar(sel, a); }}>
      <canvas ref=${lienzo} style=${"left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;"}></canvas>
      <svg style=${"left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;"} viewBox=${cp.x0 + " " + cp.y0 + " " + cp.w + " " + cp.h}>
        ${zonas.map((z, j) => {
          const t = html`<title>${z.titulo}</title>`;
          if (z.poly) return html`<path key=${j} class="lt-zona" stroke-width=${ancho} d=${caminoSVG(z.poly)} onClick=${() => onZona(z.k)}>${t}</path>`;
          if (z.circulo) return html`<circle key=${j} class="lt-zona" stroke-width=${ancho} cx=${z.circulo.cx} cy=${z.circulo.cy} r=${z.circulo.r} onClick=${() => onZona(z.k)}>${t}</circle>`;
          return html`<rect key=${j} class="lt-zona" stroke-width=${ancho} x=${z.rect.x} y=${z.rect.y} width=${z.rect.w} height=${z.rect.h} onClick=${() => onZona(z.k)}>${t}</rect>`;
        })}
      </svg>
      ${encima && html`<div class="lt-soltar">Suelta la foto para ponerla en este hecho</div>`}
    </div>`;
}

/* ---------- vista previa de las hojas ---------- */

function Hojas({ D, geo, e, imgs, ver, titulo }) {
  const [hojas, setHojas] = useState(null);
  const [grandes, setGrandes] = useState(false);
  useEffect(() => {
    let vivo = true;
    setHojas(null);
    const t = setTimeout(async () => {
      try {
        await marcaLista;
        if (!vivo) return;
        const foto = e.instrucciones ? D.foto(geo, e, imgs, 640, 400) : null;
        setHojas(D.hojasImprimir(geo, e, imgs, titulo, K_PREVIA, { instrucciones: e.instrucciones, foto }).map(h => ({ url: h.c.toDataURL("image/jpeg", 0.85), leyenda: h.leyenda })));
      } catch (err) { console.error(err); setHojas([]); }
    }, 180);
    return () => { vivo = false; clearTimeout(t); };
  }, [geo, e, ver, titulo]);
  return html`
    <div class="lt-hojas-raiz">
      <div class="lt-hojas-info">
        <span>${IC.hoja} <b>${hojas ? hojas.length : "…"} hojas</b> carta (21,6 × 27,9 cm)</span>
        <span>${D.infoHojas(geo)}</span>
        <span>Imprime al 100 %: la regla de cada hoja debe medir 5 cm.</span>
        <div style="flex:1;"></div>
        <div style="width:190px;"><${Segmento} opciones=${[[false, "Pequeñas"], [true, "Grandes"]]} valor=${grandes} onCambio=${setGrandes}/></div>
      </div>
      ${!hojas ? html`<div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Preparando las hojas…</div>`
        : html`<div class="lt-hojas" style=${"grid-template-columns:repeat(auto-fill,minmax(" + (grandes ? 460 : 230) + "px,1fr));"}>
          ${hojas.map((h, i) => html`<figure key=${i} class="lt-hoja"><img src=${h.url} alt=${"Hoja " + (i + 1)}/>
            <figcaption><b>Hoja ${i + 1} de ${hojas.length}</b><span>${h.leyenda}</span></figcaption></figure>`)}
        </div>`}
    </div>`;
}

/* ---------- editor principal ---------- */

export default function EditorLineas({ sesion, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(null);
  const [cargando, setCargando] = useState(!!artefactoId);
  const [docId, setDocId] = useState(artefactoId || null);
  const [creado, setCreado] = useState(null);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState("");
  const [guardadoEn, setGuardadoEn] = useState(0);
  const [menu, setMenu] = useState(false);
  const [galeria, setGaleria] = useState(!artefactoId);
  const [blancoInicio, setBlancoInicio] = useState(false);
  const [pestana, setPestana] = useState("disenar");
  const [sel, setSel] = useState(0);
  const [dibujando, setDibujando] = useState(false);
  const [ver, setVer] = useState(0);
  const imgs = useRef(new Map());
  const pasado = useRef([]), futuro = useRef([]), ultimo = useRef({ clave: "", t: 0 });
  const menuRef = useRef(null);
  const campos = useRef({});

  const D = disenoDe(e);
  const claveGeo = e ? D.id + "|" + D.claveGeo(e) : "";
  const geo = useMemo(() => (e ? D.construir(e) : null), [claveGeo]);
  const nHojas = useMemo(() => (geo ? D.contarHojas(geo, e) : 0), [geo, e && e.instrucciones]);
  const piezas = geo ? D.piezas(geo, e) : [];
  const selOk = esHecho(sel) ? (geo && sel < geo.N ? sel : 0) : (piezas.some(p => p.id === sel) ? sel : 0);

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
  const modFicha = (i, cambios, clave) => cambiar(p => ({ ...p, fichas: p.fichas.map((f, j) => (j === i ? { ...f, ...(typeof cambios === "function" ? cambios(f) : cambios) } : f)) }), clave);

  // Fotos: una imagen del navegador por cada foto (viven solo en este equipo y en el archivo de ajustes).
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
        if (d.tipo !== TIPO) { await avisar("Este artefacto no es una línea de tiempo."); onSalir(); return; }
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
    const afuera = (ev) => { if (menuRef.current && !menuRef.current.contains(ev.target)) setMenu(false); };
    const esc = (ev) => { if (ev.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", afuera, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", afuera, true); document.removeEventListener("keydown", esc); };
  }, [menu]);

  // Teclado: deshacer / rehacer; pegar una imagen en el hecho elegido.
  useEffect(() => {
    if (!e || galeria) return;
    const tecla = (ev) => {
      if (enCampo(ev.target)) return;
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key.toLowerCase() === "z" && !ev.shiftKey) { ev.preventDefault(); deshacer(); }
      else if (mod && (ev.key.toLowerCase() === "y" || (ev.key.toLowerCase() === "z" && ev.shiftKey))) { ev.preventDefault(); rehacer(); }
    };
    const pegar = (ev) => {
      if (enCampo(ev.target) || !esHecho(selOk)) return;
      const a = [...(ev.clipboardData && ev.clipboardData.files || [])].find(x => /^image\//.test(x.type));
      if (a) { ev.preventDefault(); ponerFoto(selOk, a); }
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("paste", pegar);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("paste", pegar); };
  }, [e, galeria, selOk]);

  /* --- acciones --- */
  /** Imágenes que siguen en uso (sin contar `menos`, que se va a reemplazar). */
  const enUso = (p, menos = () => false) => {
    const ids = new Set(p.fichas.filter((f, j) => !menos("f", j)).map(f => f.img).concat(disenoDe(p).imagenesEstado(p).filter((x, j) => !menos("g", j))).filter(Boolean));
    return (p.imagenes || []).filter(im => ids.has(im.id));
  };
  function elegirDiseno(id) {
    pasado.current = []; futuro.current = [];
    setE(DIS[id].nuevo({ blanco: blancoInicio, previo: e }));
    setGaleria(false); setSel(0); setPestana("disenar"); setSucio(true);
  }
  async function ponerFoto(i, archivo) {
    try {
      const data = await prepararImagen(archivo);
      const id = nuevoId();
      cortarGrupo();
      cambiar(p => ({ ...p, imagenes: [...enUso(p, (t, j) => t === "f" && j === i), { id, data }], fichas: p.fichas.map((f, j) => (j === i ? { ...f, img: id, centro: "imagen" } : f)) }));
      setSel(i);
    } catch (err) { avisar(err.message || "No se pudo usar la imagen."); }
  }
  async function botonFoto(i) { const a = await elegirArchivo("image/*"); if (a) ponerFoto(i, a); }
  /** Foto de una pieza del diseño (portada, imagen interior…): campo del estado. */
  async function fotoGeneral(campo) {
    const a = await elegirArchivo("image/*");
    if (!a) return;
    try {
      const data = await prepararImagen(a, 1200);
      const id = nuevoId();
      cortarGrupo();
      cambiar(p => { const q = { ...p, [campo]: null }; return { ...q, [campo]: id, imagenes: [...enUso(q), { id, data }] }; });
    } catch (err) { avisar(err.message || "No se pudo usar la imagen."); }
  }
  function quitarFotoGeneral(campo) { cortarGrupo(); cambiar(p => ({ ...p, [campo]: null })); }
  function ponerFormaPropia(i, pts, otras = false) {
    let final = pts, aviso = "";
    if (D.forma.limpiar) {
      const r = poligonoSimple(pts);
      final = r.pts;
      if (r.islas) aviso = "La forma tenía huecos por dentro: al recortar, esas islas se caen. Se usó solo el contorno de afuera.";
      else if (r.partes || otras) aviso = "La forma tenía varias partes: se usó solo la más grande.";
    }
    cortarGrupo();
    modFicha(i, { forma: { ...D.forma.defecto, tipo: "propia", pts: aPlano(final) } });
    if (aviso) avisar(aviso, "Forma ajustada");
  }
  async function subirSVG(i) {
    const a = await elegirArchivo(".svg,image/svg+xml");
    if (!a) return;
    try { const r = await formaDeSVG(a); ponerFormaPropia(i, r.pts, r.otras); }
    catch (err) { avisar(err.message || "No se pudo leer el SVG."); }
  }
  /** Forma libre limpia (sin cruces ni islas) para piezas del diseño: cb(pts normalizados). */
  function formaLibre(pts, otras, cb) {
    const r = poligonoSimple(pts);
    cortarGrupo();
    cb(r.pts);
    if (r.islas) avisar("La forma tenía huecos por dentro: al recortar, esas islas se caen. Se usó solo el contorno de afuera.", "Forma ajustada");
    else if (r.partes || otras) avisar("La forma tenía varias partes: se usó solo la más grande.", "Forma ajustada");
  }
  async function subirForma(cb) {
    const a = await elegirArchivo(".svg,image/svg+xml");
    if (!a) return;
    try { const r = await formaDeSVG(a); formaLibre(r.pts, r.otras, cb); }
    catch (err) { avisar(err.message || "No se pudo leer el SVG."); }
  }
  const dibujarForma = (cb, titulo = "Dibuja la forma", nota = "") => setDibujando({ titulo, nota, cb: (pts) => formaLibre(pts, false, cb) });
  function moverFicha(i, d) {
    const j = i + d;
    if (j < 0 || j >= D.nHechos(e)) return;
    cortarGrupo();
    cambiar(p => { const fs = p.fichas.slice(); [fs[i], fs[j]] = [fs[j], fs[i]]; return { ...p, fichas: fs }; });
    setSel(j);
  }
  function aplicarPaleta(id) {
    cortarGrupo();
    cambiar(p => ({ ...p, paleta: id, fichas: p.fichas.map((f, i) => ({ ...f, color: PALETAS[id].colores[i % 12] })) }));
  }
  function irAZona(z) {
    if (z.startsWith("foto:")) { fotoGeneral(z.slice(5)); return; }
    if (z === "imagen" && esHecho(selOk)) {
      const f = e.fichas[selOk];
      if ((f.centro || "imagen") === "imagen") { botonFoto(selOk); return; }
      z = f.centro === "texto" ? "texto" : null;
    }
    const el = z && campos.current[z];
    if (el) { el.focus(); el.select && el.tagName !== "TEXTAREA" && z !== "texto" && z !== "g:texto" && z !== "g:reverso" && el.select(); }
  }

  /* --- guardar, PDF, ajustes --- */
  const tituloFinal = () => (e.titulo || "").trim() || D.tituloDefecto;

  async function guardar(ev) {
    const ancla = ev.currentTarget;
    const titulo = tituloFinal();
    setOcupado("guardar");
    try {
      const contenido = JSON.stringify(D.serializar({ ...e, titulo }, false));
      if (contenido.length > MAX_NUBE) { await avisar("Tiene demasiadas formas dibujadas para guardarla en la nube. Usa «Descargar archivo de ajustes».", "No se pudo guardar"); return; }
      const id = docId || uid(), ahora = Date.now();
      let mini = "";
      try { mini = D.foto(geo, e, imgs.current, 320, 212).toDataURL("image/jpeg", 0.78); } catch (err) { console.error(err); }
      const datos = { titulo, mesa: MESA, tipo: TIPO, contenido, miniatura: mini.length <= 100000 ? mini : "", creado: creado || ahora, editado: ahora };
      await setDoc(doc(db, "usuarios", uidU, "artefactos", id), datos);
      setDocId(id); setCreado(datos.creado); setSucio(false); setGuardadoEn(ahora);
      if (!e.titulo.trim()) setE(p => ({ ...p, titulo }));
      history.replaceState(null, "", "#/" + MESA + "/" + TIPO + "?a=" + encodeURIComponent(id));
      const conFotos = e.fichas.slice(0, D.nHechos(e)).some(f => f.img) || D.imagenesEstado(e).some(Boolean);
      notificar(conFotos ? "Guardado (las fotos no se guardan en la nube)" : "Guardado en tus artefactos", ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error");
    } finally { setOcupado(""); }
  }

  async function descargarPDF(ev) {
    const ancla = ev.currentTarget;
    const aviso = D.avisoPDF(geo);
    if (aviso && !(await confirmar({ titulo: aviso.titulo, mensaje: aviso.mensaje, aceptar: "Descargar" }))) return;
    setOcupado("pdf");
    await new Promise(r => setTimeout(r, 40));
    try {
      const titulo = tituloFinal();
      await marcaLista;
      const foto = e.instrucciones ? D.foto(geo, e, imgs.current, 1100, 680) : null;
      const ls = D.hojasImprimir(geo, e, imgs.current, titulo, K_PDF, { instrucciones: e.instrucciones, foto }).map(h => h.c);
      descargar(crearPDF(ls, HOJAS.carta, titulo), nombreArchivo(titulo, ".pdf"));
      notificar("PDF descargado (" + ls.length + " hojas)", ancla);
    } catch (err) {
      console.error(err);
      notificar("No se pudo crear el PDF", ancla, "error");
    } finally { setOcupado(""); }
  }
  function descargarAjustes() {
    setMenu(false);
    const titulo = tituloFinal();
    descargar(new Blob([JSON.stringify(D.serializar({ ...e, titulo }, true))], { type: "application/json" }), nombreArchivo(titulo, ".crea.json"));
  }
  async function cargarAjustes() {
    setMenu(false);
    const archivo = await elegirArchivo(".json,application/json");
    if (!archivo) return;
    let o;
    try { o = JSON.parse(await archivo.text()); } catch { await avisar("El archivo está dañado o no es un archivo de ajustes."); return; }
    if (sucio && !(await confirmar({ titulo: "¿Reemplazar lo que estás editando?", mensaje: "Los cambios sin guardar se perderán.", aceptar: "Cargar ajustes", peligro: true }))) return;
    try {
      const n = deserializar(o);
      pasado.current = []; futuro.current = [];
      setE(n); setGaleria(false); setSel(0); setSucio(true);
    } catch (err) { await avisar(err.message || "No se pudo leer el archivo."); }
  }
  async function vaciarTodo() {
    setMenu(false);
    if (!(await confirmar({ titulo: "¿Vaciar todos los hechos?", mensaje: "Se borran las fechas, títulos, textos y fotos de todos los hechos. Los colores y las formas se conservan. Puedes deshacerlo.", aceptar: "Vaciar", peligro: true }))) return;
    cortarGrupo();
    cambiar(p => ({ ...p, fichas: p.fichas.map(f => ({ ...f, fecha: "", titulo: "", texto: "", img: null, centro: "imagen" })) }));
  }
  async function salir() {
    if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return;
    setSucio(false);
    onSalir();
  }

  /* --- vista --- */
  if (cargando) return html`<div class="lt-raiz"><div style="flex:1;display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Abriendo tu línea de tiempo…</div></div>`;

  const barra = html`
    <div class="lt-barra">
      <button class="lt-btn lt-osc" onClick=${e && galeria ? () => setGaleria(false) : salir} title=${e && galeria ? "Volver al diseño" : "Volver a la mesa"}>${IC.volver}<span>${e && galeria ? "Volver" : "Mesa"}</span></button>
      ${e && !galeria ? html`
        <input class="lt-titulo" value=${e.titulo} maxlength="120" placeholder=${"Título de la línea de tiempo (" + D.nombre + ")"} onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/>
        <span style="font-size:12px;color:oklch(75% 0.03 60);font-weight:600;">${sucio ? "Cambios sin guardar" : guardadoEn ? "Guardado " + haceCuanto(guardadoEn) : ""}</span>
        <div style="flex:1;"></div>
        <button class="lt-btn lt-osc" onClick=${deshacer} disabled=${!pasado.current.length} title="Deshacer (Ctrl+Z)">${IC.deshacer}</button>
        <button class="lt-btn lt-osc" onClick=${rehacer} disabled=${!futuro.current.length} title="Rehacer (Ctrl+Y)">${IC.rehacer}</button>
        <div style="position:relative;" ref=${menuRef}>
          <button class="lt-btn lt-osc" onClick=${() => setMenu(!menu)} title="Más opciones">${IC.ajustes}</button>
          ${menu && html`<div class="lt-menu">
            <button onClick=${descargarAjustes}>Descargar archivo de ajustes (.crea.json, con las fotos)</button>
            <button onClick=${cargarAjustes}>Abrir un archivo de ajustes…</button>
            <button onClick=${vaciarTodo}>Vaciar todos los hechos…</button>
            <button onClick=${() => { setMenu(false); setGaleria(true); }}>Ver los diseños…</button>
          </div>`}
        </div>
        <button class="lt-btn lt-osc" onClick=${guardar} disabled=${!!ocupado}>${IC.guardar}<span>${ocupado === "guardar" ? "Guardando…" : "Guardar"}</span></button>
        <button class="lt-btn lt-prim" onClick=${descargarPDF} disabled=${!!ocupado}>${IC.pdf}<span>${ocupado === "pdf" ? "Creando PDF…" : "Descargar PDF"}</span></button>`
      : html`<div style="font-family:'Fraunces',serif;font-size:19px;font-weight:600;">Líneas de Tiempo Creativas</div>`}
    </div>`;

  if (!e || galeria) return html`<div class="lt-raiz">${barra}<${Galeria} onElegir=${async (id) => {
    if (e && sucio && !(await confirmar({ titulo: "¿Empezar de nuevo?", mensaje: "Se reemplaza la línea de tiempo que estás editando (puedes deshacerlo con «Volver» antes de elegir).", aceptar: "Empezar", peligro: true }))) return;
    elegirDiseno(id);
  }} blanco=${blancoInicio} onBlanco=${setBlancoInicio}/></div>`;

  const N = D.nHechos(e);
  const f = esHecho(selOk) ? e.fichas[selOk] : null;
  const forma = f ? f.forma || D.forma.defecto : null;
  const formaCon = (c, clave) => modFicha(selOk, (x) => ({ forma: { ...(x.forma || D.forma.defecto), ...c } }), clave);
  const av = f ? D.forma.aviso(geo, selOk) : {};

  const panelFicha = f && html`
    <div class="lt-sec">
      <h3><span style="flex:1;">${D.nombreHecho(geo, selOk)} · hecho ${selOk + 1} de ${N}</span>
        <button class="lt-hb" style="height:26px;min-width:26px;padding:0 6px;" disabled=${selOk === 0} onClick=${() => moverFicha(selOk, -1)} title="Mover este hecho antes">${IC.arriba}</button>
        <button class="lt-hb" style="height:26px;min-width:26px;padding:0 6px;" disabled=${selOk === N - 1} onClick=${() => moverFicha(selOk, 1)} title="Mover este hecho después">${IC.abajo}</button>
      </h3>
      <label class="lt-campo"><span>Fecha</span>
        <input class="lt-txt" ref=${(el) => { campos.current.fecha = el; }} value=${f.fecha} maxlength="40" placeholder="p. ej. 1810, Siglo XV, Marzo 2020" onInput=${(ev) => modFicha(selOk, { fecha: ev.target.value }, "fecha" + selOk)}/></label>
      <label class="lt-campo"><span>Título del hecho</span>
        <input class="lt-txt" ref=${(el) => { campos.current.titulo = el; }} value=${f.titulo} maxlength="120" placeholder="¿Qué pasó?" onInput=${(ev) => modFicha(selOk, { titulo: ev.target.value }, "titulo" + selOk)}/></label>
      <div class="lt-campo"><span>En el centro</span>
        <${Segmento} opciones=${CENTROS} valor=${f.centro || "imagen"} onCambio=${(v) => { cortarGrupo(); modFicha(selOk, { centro: v }); }}/></div>
      ${(f.centro || "imagen") === "imagen" && html`
        <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
          <button class="lt-hb" onClick=${() => botonFoto(selOk)}>${IC.foto} ${f.img ? "Cambiar foto" : "Elegir foto"}</button>
          ${f.img && html`<button class="lt-hb" onClick=${() => { cortarGrupo(); modFicha(selOk, { img: null }); }}>${IC.borrar} Quitar</button>`}
        </div>
        <p class="lt-nota">También puedes arrastrar una foto sobre la pieza o pegarla con Ctrl+V. Las fotos no se guardan en la nube: van en el PDF y en el archivo de ajustes.</p>`}
      <label class="lt-campo"><span>Texto largo ${D.notaTexto || (f.centro || "imagen") === "texto" && "(se imprime en el centro)" || "(se muestra al presentar en 3D)"}</span>
        <textarea class="lt-txt" rows="4" ref=${(el) => { campos.current.texto = el; }} value=${f.texto} maxlength="1200" placeholder="Cuenta más sobre este hecho…" onInput=${(ev) => modFicha(selOk, { texto: ev.target.value }, "texto" + selOk)}></textarea></label>
      <div class="lt-campo"><span>Color</span>
        <div class="lt-fila"><input type="color" class="lt-color" value=${f.color} onInput=${(ev) => modFicha(selOk, { color: ev.target.value }, "color" + selOk)}/>
          <div class="lt-muestras" style="margin:0;">${PALETAS[e.paleta].colores.slice(0, 10).map(c => html`<button key=${c} type="button" class=${"lt-muestra" + (c === f.color ? " on" : "")} style=${"background:" + c} onClick=${() => { cortarGrupo(); modFicha(selOk, { color: c }); }} title=${c}></button>`)}</div>
        </div></div>
    </div>
    <div class="lt-sec">
      <h3>${D.forma.titulo}</h3>
      <div class="lt-formas">
        ${D.forma.lista.map(x => html`<button key=${x.id} type="button" class=${"lt-forma" + (forma.tipo === x.id ? " on" : "")} onClick=${() => { cortarGrupo(); formaCon({ tipo: x.id, escala: 1, dx: 0, dy: 0, pts: undefined }); }}><${MiniForma} D=${D} e=${e} i=${selOk} forma=${{ tipo: x.id }}/>${x.nombre}</button>`)}
        ${forma.tipo === "propia" && html`<button type="button" class="lt-forma on"><${MiniForma} D=${D} e=${e} i=${selOk} forma=${forma}/>Propia</button>`}
      </div>
      <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
        <button class="lt-hb" onClick=${() => subirSVG(selOk)}>${IC.subir} Subir SVG</button>
        <button class="lt-hb" onClick=${() => setDibujando(true)}>${IC.lapiz} Dibujarla</button>
      </div>
      <${Rango} etiqueta="Tamaño" valor=${forma.escala ?? 1} min=${D.forma.escala[0]} max=${D.forma.escala[1]} paso="0.01" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => formaCon({ escala: v }, "escala" + selOk)} onFin=${cortarGrupo}/>
      ${D.forma.dx && html`<${Rango} etiqueta="Posición (izquierda / derecha)" valor=${forma.dx ?? 0} min=${D.forma.dx[0]} max=${D.forma.dx[1]} paso="0.5" fmt=${(v) => num(v) + " mm"} onCambio=${(v) => formaCon({ dx: v }, "dx" + selOk)} onFin=${cortarGrupo}/>`}
      ${D.forma.dy && html`<${Rango} etiqueta="Posición (arriba / abajo)" valor=${-(forma.dy ?? 0)} min=${D.forma.dy[0]} max=${D.forma.dy[1]} paso="0.5" fmt=${(v) => num(v) + " mm"} onCambio=${(v) => formaCon({ dy: -v }, "dy" + selOk)} onFin=${cortarGrupo}/>`}
      ${av.excede && html`<div class="lt-alerta">${IC.alerta}<div style="flex:1;">${D.forma.textoExcede}
        <div style="margin-top:6px;"><button class="lt-hb" onClick=${() => { cortarGrupo(); formaCon({ escala: 1, dx: 0, dy: 0 }); }}>Ajustar automáticamente</button></div></div></div>`}
      ${av.sueltas > 0 && html`<div class="lt-alerta">${IC.alerta}<span>${D.forma.textoSueltas}</span></div>`}
      <div class="lt-fila" style="margin-top:10px;">
        <button class="lt-hb" onClick=${() => { cortarGrupo(); cambiar(p => ({ ...p, fichas: p.fichas.map(x => ({ ...x, forma: { ...forma } })) })); }}>Usar esta forma en todos los hechos</button>
      </div>
      <p class="lt-nota">${D.forma.nota}</p>
    </div>
    ${D.PanelHecho && html`<${D.PanelHecho} i=${selOk} f=${f} e=${e} geo=${geo} campos=${campos} modFicha=${modFicha} cambiar=${cambiar} cortarGrupo=${cortarGrupo} subirForma=${subirForma} dibujarForma=${dibujarForma}/>`}`;

  const panelPieza = !f && D.PanelPieza && html`<${D.PanelPieza} sel=${selOk} e=${e} geo=${geo} cambiar=${cambiar} campos=${campos} fotoGeneral=${fotoGeneral} quitarFotoGeneral=${quitarFotoGeneral} subirForma=${subirForma} dibujarForma=${dibujarForma}/>`;

  const C = D.cantidad;
  const panelGeneral = html`
    <div class="lt-sec">
      <h3>Línea de tiempo · ${D.nombre}</h3>
      ${C.opciones
        ? html`<div class="lt-campo"><span>${C.etiqueta}</span><${Segmento} opciones=${C.opciones} valor=${C.get(e)} onCambio=${(v) => { if (v !== C.get(e)) { cortarGrupo(); cambiar(p => C.set(p, v)); } }}/></div>`
        : html`<${Rango} etiqueta=${C.etiqueta} valor=${C.get(e)} min=${C.min} max=${C.max} paso="1" fmt=${C.fmt}
            onCambio=${(v) => { if (v !== C.get(e)) cambiar(p => C.set(p, v), "cantidad"); }} onFin=${cortarGrupo}/>`}
      <p class="lt-nota">${C.nota(geo, e)}</p>
      <div class="lt-campo"><span>Colores de los hechos</span>
        <div class="lt-paletas">${Object.entries(PALETAS).map(([id, p]) => html`<button key=${id} type="button" class=${"lt-paleta" + (e.paleta === id ? " on" : "")} onClick=${() => aplicarPaleta(id)} title=${"Pintar todos los hechos: " + p.nombre}><i>${p.colores.slice(0, 5).map((c, i) => html`<span key=${i} style=${"background:" + c}></span>`)}</i>${p.nombre}</button>`)}</div></div>
      ${D.PanelGeneral && html`<${D.PanelGeneral} e=${e} cambiar=${cambiar}/>`}
      <label class="lt-chk"><input type="checkbox" checked=${!!e.sinColor} onChange=${(ev) => { cortarGrupo(); cambiar(p => ({ ...p, sinColor: ev.target.checked })); }}/><span>Imprimir sin colores de fondo (para colorear a mano o usar cartulina de color)</span></label>
      <label class="lt-chk"><input type="checkbox" checked=${!!e.instrucciones} onChange=${(ev) => { cortarGrupo(); cambiar(p => ({ ...p, instrucciones: ev.target.checked })); }}/><span>Incluir la hoja de instrucciones de armado</span></label>
    </div>`;

  return html`
<div class="lt-raiz">
  ${barra}
  <div class="lt-cuerpo">
    <section class="lt-trabajo">
      <div class="lt-pestanas">
        ${[["disenar", "Diseñar"], ["3d", "Ver en 3D"], ["hojas", "Hojas para imprimir (" + nHojas + ")"]].map(([id, tt]) => html`<button key=${id} class=${"lt-pest" + (pestana === id ? " on" : "")} onClick=${() => setPestana(id)}>${tt}</button>`)}
      </div>
      <div class="lt-area">
        ${pestana === "disenar" && html`
          <div class="lt-disenar">
            <${ListaPiezas} D=${D} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} sel=${selOk} onSel=${setSel} onSoltar=${ponerFoto}/>
            <div style="display:flex;flex-direction:column;min-width:0;min-height:0;">
              <${PiezaGrande} D=${D} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} sel=${selOk} onZona=${irAZona} onSoltar=${ponerFoto}/>
              <div class="lt-ayuda">${D.ayuda(selOk)}</div>
            </div>
          </div>`}
        ${pestana === "3d" && html`<${D.Panel3D} key=${D.id} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} onFoco=${(i) => setSel(i)}/>`}
        ${pestana === "hojas" && html`<${Hojas} D=${D} geo=${geo} e=${e} imgs=${imgs.current} ver=${ver} titulo=${tituloFinal()}/>`}
      </div>
    </section>
    <aside class="lt-panel">
      ${panelFicha}${panelPieza}
      ${panelGeneral}
      <div class="lt-sec">
        <h3>Cómo funciona</h3>
        <p class="lt-nota" style="margin:0;">${D.comoFunciona}</p>
      </div>
    </aside>
  </div>
  ${dibujando && html`<${DibujarForma} titulo=${dibujando.titulo || "Dibuja la " + D.forma.titulo.toLowerCase()} nota=${dibujando.titulo ? dibujando.nota : D.forma.nota} onCancelar=${() => setDibujando(false)} onListo=${(pts) => { const d = dibujando; setDibujando(false); if (d.cb) d.cb(pts); else ponerFormaPropia(selOk, pts); }}/>`}
</div>`;
}
