// mesa-actividades.js — «Mesa de Actividades Grupales» (id actividades).
//
//   #/actividades               → herramientas de la mesa
//   #/actividades/codificador   → «Codificador de Símbolos»
//   #/actividades/codificador?a=<id>  → abrir un mensaje o una actividad grupal guardados
// Para agregar otra: su carpeta en app/actividades/ y una entrada en HERRAMIENTAS.

import { html, useState, useEffect } from "../lib.js";
import { css } from "../ui.js";
import { svgLinea } from "../iconos.js";
import Codificador from "../actividades/codificador/editor.js?v=20261227i";
import { Simbolo } from "../actividades/codificador/cifrado.js?v=20261226b";

const MESA = "actividades";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)", TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", NARANJA = "oklch(62% 0.17 48)";

const HERRAMIENTAS = [
  { id: "codificador", titulo: "Codificador de Símbolos", Editor: Codificador,
    descripcion: "Escribe un mensaje y se convierte en símbolos. Crea uno solo o una actividad grupal con una frase distinta para cada grupo.",
    portada: html`<div class="mg-cifra">${[..."crea"].map(l => html`<${Simbolo} letra=${l}/>`)}</div>` }
];

css("v-mesa-actividades", `
  .mg{min-height:var(--alto-vista,100vh);background:${FONDO};color:${TINTA};} .mg main{max-width:1180px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,32px) 48px;box-sizing:border-box;}
  .mg-volver{display:inline-flex;align-items:center;gap:5px;font-size:13.5px;font-weight:800;color:${TINTA2};padding:6px 10px 6px 0;}
  .mg h1{font-family:'Fraunces',serif;font-size:clamp(27px,4vw,38px);font-weight:600;margin:8px 0 6px;line-height:1.1;}
  .mg p{font-size:15px;line-height:1.55;color:${TINTA2};max-width:64ch;margin:0;}
  .mg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:18px;margin-top:24px;}
  .mg-t{display:block;background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;overflow:hidden;transition:border-color .15s;} .mg-t:hover{border-color:${NARANJA};}
  .mg-t h2{font-size:18px;font-weight:800;margin:0 0 5px;} .mg-pie{padding:16px 18px 20px;}
  .mg-cifra{height:150px;background:#14110c;color:#e8c870;display:flex;align-items:center;justify-content:center;gap:12px;} .mg-cifra svg{width:50px;height:50px;}
  .mg a:focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:3px;}
`);

const leerHash = () => location.hash.replace(/^#\/?/, "").split("?")[0].split("/")[1] || "";

export default function MesaActividades({ sesion }) {
  const [sub, setSub] = useState(leerHash);
  useEffect(() => { const f = () => { setSub(leerHash()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);

  const her = HERRAMIENTAS.find(h => h.id === sub);
  if (her) return html`<${her.Editor} sesion=${sesion} onSalir=${() => { location.hash = "#/" + MESA; }}/>`;

  return html`<div class="mg"><main>
    <a class="mg-volver" href="#/">${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17)} Inicio</a>
    <h1>Mesa de Actividades Grupales</h1>
    <p>Dinámicas, juegos y retos que se viven con las manos y en grupo.</p>
    <div class="mg-grid">${HERRAMIENTAS.map(h => html`<a key=${h.id} class="mg-t" href=${"#/" + MESA + "/" + h.id}>${h.portada}<div class="mg-pie"><h2>${h.titulo}</h2><p>${h.descripcion}</p></div></a>`)}</div>
  </main></div>`;
}
