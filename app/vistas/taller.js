// taller.js — dibujos del Inicio: las mesas de trabajo con lo que se hace en cada una.
//
//   EscenaMesa   mesa grande con su artefacto encima (tarjetas del Inicio)
//   MesaMini     la misma idea en pequeño (barra lateral y lista de artefactos)
//   EscenaSaludo mesón del saludo
//
// Todo son siluetas de papel recortado: color plano y una sombra corta, sin contornos.
// Para una mesa nueva: agrega su objeto en OBJETO, su versión pequeña en MINI y su pared en PARED.
import { html } from "../lib.js";

const MADERA = { luz: "#dfb98a", canto: "#b98452", pata: "#7d5030", fondo: "#5f3b23" };
const CREMA = "#fbf2e2", CREMA2 = "#eadbc2", TERRA = "#b5472a", NARANJA = "#e8842c", AMARILLO = "#f3bf45";
const VERDE = "#4d8a5b", VERDE2 = "#35694a", CAFE = "#4a2c1b", AZUL = "#5d8c98";

/** Pared y piso de cada mesa. */
export const PARED = {
  hojas3d: ["#db7a35", "#bd6026"],
  impresos: ["#b04f33", "#943e27"],
  imagenes: ["#dfa93a", "#c28e27"],
  actividades: ["#7a523c", "#64412f"],
  modelos3d: ["#43795a", "#336247"]
};
const paredDe = (id) => PARED[id] || PARED.actividades;

/** Una capa de papel: su sombra corta y su color. */
const capa = (d, color, x = 2, y = 1.5) => html`<path d=${d} fill="#1d0f07" opacity=".17" transform=${"translate(" + x + " " + y + ")"}/><path d=${d} fill=${color}/>`;

/* ---------- objetos: el centro de su base es (0,0) ---------- */

const LibroPop = () => html`<g>
  <path d="M-84 5 L0 9 L84 5 L75 -9 L0 -6 L-75 -9Z" fill="#7c2f1b"/>
  <path d="M-79 2.5 L0 6 L0 -6 L-71 -9Z" fill=${CREMA}/><path d="M79 2.5 L0 6 L0 -6 L71 -9Z" fill=${CREMA2}/>
  <path d="M35 -58h2.4v26H35z" fill="#c98f2d"/>
  <circle cx="38" cy="-66" r="12" fill="#1d0f07" opacity=".17"/><circle cx="36" cy="-67.5" r="12" fill=${AMARILLO}/>
  ${capa("M-62 -7 L-39 -48 L-29 -37 L-6 -80 L15 -43 L28 -57 L61 -7Z", "#f6d3a4")}
  <path d="M-6 -80 L15 -43 L28 -57 L61 -7 L20 -7Z" fill="#eebd85"/>
  ${capa("M-44 -3 V-23 h6 v4 h6 v-4 h6 v4 h6 V-41 h5 v5 h5 v-5 h5 v5 h5 v-5 h5 v5 h5 v-5 h5 V-19 h6 v-4 h6 v4 h6 v-4 h6 V-3Z", CREMA)}
  <path d="M6 -36h4v-5h5v22h6v-4h6v4h6v-4h6v20H6z" fill=${CREMA2}/>
  <path d="M-8 -3v-10a5 5 0 0110 0v10zM-13 -28v-3a2 2 0 014 0v3zM3 -28v-3a2 2 0 014 0v3z" fill=${CAFE}/>
  ${capa("M-67 2 C-58 -17 -40 -19 -28 -6 C-20 -16 -8 -11 0 5Z", VERDE)}
  ${capa("M0 5 C10 -12 25 -17 36 -6 C46 -18 60 -15 67 2Z", VERDE2)}
</g>`;

const Tijeras = ({ mango = TERRA, hoja = "#e9e2d6" }) => html`<g>
  <path d="M-8 -13 L-3 -15 L4.500 -1 L7 41 L-3 3Z" fill=${hoja}/><path d="M8 -13 L3 -15 L-4.500 -1 L-7 41 L3 3Z" fill=${hoja} opacity=".82"/>
  <ellipse cx="-10" cy="-22" rx="6.500" ry="9" transform="rotate(-18 -10 -22)" fill="none" stroke=${mango} stroke-width="4.500"/>
  <ellipse cx="10" cy="-22" rx="6.500" ry="9" transform="rotate(18 10 -22)" fill="none" stroke=${mango} stroke-width="4.500"/>
  <circle r="2" fill=${CAFE}/>
</g>`;

const Vaso = ({ color = AZUL }) => html`<g>
  <g transform="rotate(-11)"><path d="M-6 -54h6v40h-6z" fill=${AMARILLO}/><path d="M-6 -54L-3 -63 0 -54z" fill=${CREMA}/><path d="M-4.200 -59.500L-3 -63l1.200 3.500z" fill=${CAFE}/></g>
  <g transform="rotate(15)"><path d="M1 -56h8v44H1z" fill=${CREMA}/><path d="M1 -52h3.500M1 -47h5M1 -42h3.500M1 -37h5M1 -32h3.500" stroke=${CAFE} stroke-width="1"/></g>
  <g transform="rotate(2)"><path d="M-1 -56h3.600v40H-1z" fill=${TERRA}/><path d="M-1.600 -56h4.800v-5h-4.800z" fill="#cfc6b8"/><path d="M-1.600 -61C-3 -67 -.5 -70 .8 -74 2 -70 4.600 -67 3.200 -61z" fill=${CAFE}/></g>
  <path d="M-11 0L-13.500 -27h27L11 0z" fill=${color}/><path d="M3 0L4 -27h9.500L11 0z" fill="#1d0f07" opacity=".14"/><path d="M-12.900 -20.500l-.4 -4.500h26.600l-.4 4.500z" fill=${CREMA} opacity=".85"/>
</g>`;

const COLS = [-34, -21.6, -9.2, 3.2, 15.6, 28];
const Templo = () => html`<g>
  <path d="M-33 -52h66v38h-66z" fill="#8d8069"/><path d="M-6 -40h12v26H-6z" fill="#3c3225"/>
  <path d="M-47 -5h94v5h-94z" fill=${CREMA2}/><path d="M-43 -10h86v5h-86z" fill="#f3e7d2"/><path d="M-39 -14.500h78v4.500h-78z" fill=${CREMA}/>
  ${COLS.map(x => html`<g key=${x} transform=${"translate(" + x + " 0)"}><path d="M0 -14.500L.8 -50h4.800L6.400 -14.500z" fill=${CREMA}/><path d="M4 -14.500L3.900 -50h1.700L6.400 -14.500z" fill="#d3c2a4"/><path d="M-.8 -52.500h8v3h-8z" fill="#f3e7d2"/></g>`)}
  <path d="M-39 -59h78v7h-78z" fill="#f3e7d2"/><path d="M-39 -53.600h78v1.600h-78z" fill="#d3c2a4"/>
  <path d="M-44 -59L0 -82 44 -59z" fill=${CREMA}/><path d="M-31 -61.500L0 -77.500 31 -61.500z" fill="#d3c2a4"/><circle cy="-67" r="3.600" fill=${CREMA}/>
</g>`;

/** Hoja de cómic sobre un atril. */
const HojaComic = () => html`<g>
  <path d="M-56 0L-46 -88H46L56 0z" fill="#8a5a36"/><path d="M-60 -4H60V3H-60z" fill="#6d4527"/>
  ${capa("M-44 -8L-37 -83H37L44 -8z", CREMA)}
  <path d="M-38 -45L-34.800 -79H6L5.400 -45z" fill=${AZUL}/><path d="M-38 -45l1.100 -11C-26 -66 -14 -60 5.600 -56L5.400 -45z" fill=${VERDE}/><circle cx="-7" cy="-69" r="5.500" fill=${AMARILLO}/>
  <path d="M10 -79H34.600L37.800 -45H9.400z" fill=${NARANJA}/><path d="M14.500 -74h16v12h-8l-5 5v-5h-3z" fill=${CREMA}/><path d="M17.500 -70.500h10M17.500 -66.500h7" stroke=${CAFE} stroke-width="1.400"/>
  <path d="M-38.600 -40.500H-12L-13 -13H-41.200z" fill=${AMARILLO}/><path d="M-33 -13v-13l7 -7 7 7v13z" fill=${TERRA}/><path d="M-28 -13v-7h4v7z" fill=${CAFE}/>
  <path d="M-7.500 -40.500H38.200L40.800 -13H-8.500z" fill=${TERRA}/><path d="M9 -13c0 -8 3 -11 7 -11s7 3 7 11z" fill=${AMARILLO}/><circle cx="16" cy="-30" r="5" fill=${CREMA}/>
</g>`;

/** La misma pintura en el cuadro y en el celular. */
const Pintura = () => html`<g>
  <path d="M0 0h64v50H0z" fill="#f4c98d"/><circle cx="43" cy="17" r="8" fill=${TERRA}/>
  <path d="M0 33C12 20 22 24 32 30s20 2 32 -4v24H0z" fill=${AZUL}/><path d="M0 41c14 -8 24 -2 34 0s20 -2 30 -5v14H0z" fill="#3d6873"/>
  <path d="M18 34h18l-4 5H22z" fill=${CAFE}/><path d="M27 33V15l10 18zM25.500 33V19l-7 14z" fill=${CREMA}/>
</g>`;
const CuadroYCelular = () => html`<g>
  <path d="M-30 -8L-40 1M-6 -8L4 1" stroke=${CAFE} stroke-width="4" stroke-linecap="round"/>
  ${capa("M-62 -84H22V-5H-62z", CAFE)}<path d="M-57 -79H17V-10H-57z" fill=${CREMA}/>
  <svg x="-51" y="-73" width="62" height="57" viewBox="0 0 64 50" preserveAspectRatio="xMidYMid slice"><${Pintura}/></svg>
  <path d="M26 -6H66L70 3H22z" fill=${CAFE}/>
  <rect x="26" y="-73" width="42" height="72" rx="6" fill="#1d0f07" opacity=".2"/><rect x="24" y="-75" width="42" height="73" rx="6" fill="#23150d"/>
  <svg x="27" y="-70" width="36" height="63" viewBox="14 0 28.600 50" preserveAspectRatio="xMidYMid slice"><${Pintura}/></svg>
  <circle cx="45" cy="-38" r="11" fill=${CREMA}/><path d="M41.500 -44v12l10 -6z" fill=${TERRA}/>
</g>`;

const PZ = [
  ["M0 0H42V16a7 7 0 1 1 0 10V42H26a7 7 0 1 1 -10 0H0Z", NARANJA],
  ["M42 0H84V42H68a7 7 0 1 0 -10 0H42V26a7 7 0 1 0 0 -10V0Z", AMARILLO],
  ["M0 42H16a7 7 0 1 0 10 0H42V58a7 7 0 1 0 0 10V84H0Z", VERDE],
  ["M42 42H58a7 7 0 1 1 10 0H84V84H42V68a7 7 0 1 1 0 -10V42Z", CREMA]
];
const MuralGrupal = () => html`<g transform="translate(-45 -85)">
  ${PZ.map(([d, c], i) => html`<g key=${i} transform=${i === 3 ? "translate(8 1) rotate(5 63 84)" : i === 1 ? "translate(1.500 -1)" : ""}>${capa(d, c)}</g>`)}
</g>`;

const TorneTemplo = () => html`<g>
  <path d="M-9 3h18l4 5h-26z" fill=${CAFE}/><ellipse cy="1" rx="60" ry="6.500" fill="#23180f"/><ellipse cy="-2" rx="60" ry="6.500" fill="#6f675c"/>
  <g transform="translate(0 -2)"><${Templo}/></g>
</g>`;
const Bobina = () => html`<g><circle cy="-15" r="15" fill="#23180f"/><circle cy="-15" r="11.500" fill=${NARANJA}/><circle cy="-15" r="8.500" fill="none" stroke="#c96a1c" stroke-width="1"/><circle cy="-15" r="5" fill=${CREMA}/><circle cy="-15" r="2" fill="#23180f"/></g>`;

/* ---------- la mesa ---------- */

const OBJETO = {
  hojas3d: () => html`<g transform="translate(150 143)"><${LibroPop}/></g>`,
  impresos: () => html`<g transform="translate(136 143)"><${HojaComic}/></g><g transform="translate(226 146) scale(.92)"><${Vaso} color=${AMARILLO}/></g>`,
  imagenes: () => html`<g transform="translate(148 145)"><${CuadroYCelular}/></g>`,
  actividades: () => html`<g transform="translate(150 145)"><${MuralGrupal}/></g>`,
  modelos3d: () => html`<g transform="translate(138 142)"><${TorneTemplo}/></g><g transform="translate(228 147)"><${Bobina}/></g>`
};

/** Algo más del puesto: lo que cuelga o rodea la mesa (una sola cosa). */
const ALREDEDOR = {
  hojas3d: () => html`<g transform="translate(52 62)"><circle cy="-34" r="2.500" fill=${CAFE}/><${Tijeras} mango=${CAFE}/></g>`,
  actividades: () => html`${[[66, NARANJA], [122, AMARILLO], [178, VERDE], [234, CREMA]].map(([x, c]) => html`<g key=${x} transform=${"translate(" + x + " 0)"}><path d="M-11 185l-4 27h4l4 -27zM11 185l4 27h-4l-4 -27z" fill="#3c2417"/><rect x="-17" y="179" width="34" height="7" rx="3" fill=${c}/></g>`)}`
};

const Mesa = () => html`<g>
  <ellipse cx="150" cy="209" rx="122" ry="6" fill="#1d0f07" opacity=".22"/>
  <path d="M64 158h8v43h-8zM228 158h8v43h-8zM68 182h164v5H68z" fill=${MADERA.fondo}/>
  <path d="M44 158h11l-2 51h-7zM245 158h11l-2 51h-7z" fill=${MADERA.pata}/>
  <path d="M50 158h200v11H50z" fill=${MADERA.pata}/>
  <path d="M34 152L54 134H246L266 152z" fill=${MADERA.luz}/><path d="M34 152H266V160H34z" fill=${MADERA.canto}/>
  <path d="M70 145h70M178 140h44M196 147.500h40" stroke=${MADERA.canto} stroke-width="1" opacity=".55" stroke-linecap="round"/>
</g>`;

export function EscenaMesa({ id }) {
  const [pared, piso] = paredDe(id);
  const Objeto = OBJETO[id], Extra = ALREDEDOR[id];
  return html`
    <svg class="mt-escena" viewBox="0 0 300 220" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style=${"background:" + pared}>
      <defs><radialGradient id="mt-luz"><stop offset="0" stop-color="#fff0cc" stop-opacity=".34"/><stop offset="1" stop-color="#fff0cc" stop-opacity="0"/></radialGradient></defs>
      <path d="M-300 196h900v600h-900z" fill=${piso}/>
      <ellipse cx="150" cy="92" rx="170" ry="104" fill="url(#mt-luz)"/>
      ${id === "hojas3d" && html`<${Extra}/>`}
      <${Mesa}/>
      ${Objeto && html`<g class="mt-objeto"><${Objeto}/></g>`}
      ${Extra && id !== "hojas3d" && html`<${Extra}/>`}
    </svg>`;
}

/* ---------- mesa pequeña ---------- */

const MINI = {
  hojas3d: html`<circle cx="28" cy="9" r="4" fill=${AMARILLO}/><path d="M6 26L17 7l11 19z" fill=${NARANJA}/><path d="M17 26l9 -12 8 12z" fill="#cf5a35"/>`,
  impresos: html`<path d="M10 5h20v21H10z" fill="#f7ead2"/><path d="M12.500 7.500h8v7.500h-8z" fill=${NARANJA}/><path d="M22.500 7.500h5v7.500h-5z" fill=${AMARILLO}/><path d="M12.500 17h15v6.500h-15z" fill="#cf5a35"/>`,
  imagenes: html`<path d="M5 7h20v19H5z" fill="#a8703f"/><path d="M7.500 9.500h15v14h-15z" fill="#f7ddb0"/><path d="M7.500 23.500v-5l5 -4 10 6v3z" fill=${AZUL}/><rect x="22" y="9" width="12" height="18" rx="2.200" fill="#8a5426"/><path d="M24 11.500h8v12.500h-8z" fill=${AMARILLO}/><path d="M26.500 15v5.500l4 -2.750z" fill="#5c3416"/>`,
  actividades: html`<path d="M9 5h10.500v10H9z" fill=${NARANJA}/><path d="M20.500 5H31v10H20.500z" fill=${AMARILLO}/><path d="M9 16h10.500v10H9z" fill="#5fa06f"/><path d="M20.500 16H31v10H20.500z" fill="#d8b48c"/><circle cx="20.500" cy="10" r="2.400" fill=${NARANJA}/><circle cx="25.800" cy="15.500" r="2.400" fill=${AMARILLO}/><circle cx="14.200" cy="15.500" r="2.400" fill="#5fa06f"/>`,
  modelos3d: html`<path d="M7 12L20 4.500 33 12z" fill="#6bb07e"/><path d="M8.500 13.500h23v2h-23zM10 17h4v6.500h-4zM18 17h4v6.500h-4zM26 17h4v6.500h-4zM7.500 24h25v2.500h-25z" fill="#5fa06f"/>`
};

export const MesaMini = ({ id, t = 34 }) => html`
  <svg width=${t} height=${t} viewBox="0 0 40 40" aria-hidden="true" style="display:block;flex:none;">
    <path d="M7.500 29h3.500l-.6 8.500H8zM29 29h3.500l-.5 8.500h-2.400z" fill="#96643c"/>
    ${MINI[id] || html`<path d="M10 12h20v14H10z" fill=${NARANJA}/>`}
    <path d="M3 26.500h34v4H3z" fill="#c4925f"/>
  </svg>`;

/* ---------- mesón del saludo ---------- */

export function EscenaSaludo() {
  return html`
    <svg class="in-hero-escena" viewBox="0 0 600 270" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs><linearGradient id="cr-cono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdf9a" stop-opacity=".42"/><stop offset="1" stop-color="#ffdf9a" stop-opacity=".04"/></linearGradient></defs>
      <path d="M262 50H338L500 264H100z" fill="url(#cr-cono)"/>
      <path d="M299 -400h2v422h-2z" fill="#1d0f07"/>
      <ellipse cx="300" cy="51" rx="20" ry="6" fill="#fff1c4"/><path d="M258 50C262 28 282 20 300 20s38 8 42 30z" fill=${AMARILLO}/><path d="M300 20c18 0 38 8 42 30h-20c-2 -14 -10 -26 -22 -30z" fill="#d79a2b"/>
      <g opacity=".9">
        <path d="M112 47h100v5H112z" fill="#6d4227"/>
        <g transform="translate(138 84) scale(.95)"><${Tijeras} mango=${NARANJA} hoja="#cbbba5"/></g>
        <path d="M178 52v64l34 0z M184 72v38h20z" fill-rule="evenodd" fill="#cf9a5f"/>
      </g>
      <g transform="translate(112 264) scale(1.450)"><${Vaso}/></g>
      <g transform="translate(300 259) scale(1.720)"><${LibroPop}/></g>
      <path d="M452 248h122v16H452z" fill="#8c3a22"/><path d="M458 251h116v10H458z" fill=${CREMA2}/>
      <path d="M460 234h106v14H460z" fill=${VERDE2}/><path d="M460 237h101v8H460z" fill=${CREMA}/>
      <g transform="translate(513 234) scale(.98)"><${Templo}/></g>
    </svg>`;
}
