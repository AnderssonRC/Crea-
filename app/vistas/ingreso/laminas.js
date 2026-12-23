// laminas.js — láminas 2 a 8 del ingreso: el producto funcionando.
//
// Cada lámina recibe `activa` (es la que se está viendo) y `D` (dibujos.js, o
// null mientras se descarga). Solo la lámina activa corre relojes y lienzos;
// el CSS de las demás queda en pausa. Con «reducir movimiento» cada escena
// aparece ya resuelta y nada avanza solo.
import { html, useState, useEffect, useRef } from "../../lib.js";
import { icono, svgLinea } from "../../iconos.js";

export const quieto = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const PAUSA = html`<path d="M9 6v12M15 6v12"/>`, SEGUIR = html`<path d="M8 5.5l10 6.5-10 6.5z"/>`;

/** Título: cada palabra entra girando, 55 ms después de la anterior. */
export function Titulo({ texto, nivel = 2, clase = "" }) {
  const T = "h" + nivel;
  return html`<${T} class=${"tit " + clase} key=${texto}>${texto.split(" ").flatMap((p, k) => [k ? " " : "", html`<span class="pal" style=${"--k:" + k}>${p}</span>`])}<//>`;
}

/** Valor que solo está disponible cuando llegan los dibujos (y puede ser una promesa). */
function useDibujo(D, fn) {
  const [v, setV] = useState(null);
  useEffect(() => {
    if (!D) return;
    let vivo = true;
    const t = setTimeout(() => Promise.resolve().then(() => fn(D)).then(r => { if (vivo) setV(r); }).catch(e => console.error("Dibujos del ingreso:", e)), 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [D]);
  return v;
}

/**
 * Avance automático de escenas: corre 1,7 s, se detiene y muestra el resultado
 * (fase 1); a los 5,2 s pasa a la siguiente. Elegir una lo deja quieto.
 */
function usePasos(n, activa, { corre = 1700, total = 5200 } = {}) {
  const [i, setI] = useState(0), [fase, setFase] = useState(0), [auto, setAuto] = useState(() => !quieto());
  useEffect(() => {
    if (!activa) return;
    if (quieto()) { setFase(1); return; }
    setFase(0);
    const t = setTimeout(() => setFase(1), corre);
    return () => clearTimeout(t);
  }, [i, activa]);
  useEffect(() => {
    if (!activa || !auto) return;
    const t = setTimeout(() => setI(x => (x + 1) % n), total);
    return () => clearTimeout(t);
  }, [i, activa, auto]);
  return { i, fase, auto, setAuto, elegir: (k) => { setAuto(false); setI(k); } };
}

/** Trae a la vista la pestaña elegida sin mover la página. */
function useTraer(i) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, b = c && c.querySelector("[aria-pressed=true]");
    if (b && c.scrollWidth > c.clientWidth + 4) c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: quieto() ? "auto" : "smooth" });
  }, [i]);
  return ref;
}

/* ---------- 2 · Razón ---------- */

export function Razon() {
  return html`<div class="cuerpo razon">
    <${Titulo} texto="Hay cosas que se aprenden con las manos."/>
    <p class="entra">Las otras plataformas de Res Cogitans viven en la pantalla. Crea+ da el paso que faltaba: aquí lo digital es solo el medio. Lo que queda se recorta, se dobla, se pega y se guarda, porque alguien lo hizo.</p>
  </div>`;
}

/* ---------- piezas compartidas ---------- */

/**
 * Cuaderno pop: la hoja izquierda se abre y las capas, que venían acostadas
 * entre las dos hojas, se levantan. `a` va de 0 (cerrado) a 1 (abierto).
 */
function CuadernoPop({ esc, a, directo }) {
  if (!esc) return null;
  const s = esc.suelo, n = esc.capas.length, max = Math.max(...esc.capas.map(c => c.alto));
  const mitad = (lado) => html`
    <div class=${"pop-hoja " + lado} style=${`background:${s.color}`}>
      <span class="pop-marco" style=${"border-color:" + s.colorMarco}></span>
      ${esc.capas.map((c, k) => {
        const h = (c.alto / max) * 31, w = h * c.asp, y = n > 1 ? 15 + (k / (n - 1)) * 19 : 24;
        return html`<div class="pop-capa" key=${k} style=${`--r:${k * 0.08};width:${w / 2}cqw;height:${h}cqw;bottom:${40 - y}cqw;`}>
          <img src=${c.url} alt="" style=${`width:${w}cqw;height:${h}cqw;`}/></div>`;
      })}
    </div>`;
  return html`<div class=${"pop" + (directo ? " directo" : "")} style=${"--a:" + a} aria-hidden="true">
    <div class="pop-mesa">${mitad("der")}<div class="pop-gira">${mitad("izq")}<div class="pop-tapa"><b>Sociales</b><i></i></div></div></div>
  </div>`;
}

/** Mural hecho de hojas de verdad que llegan sueltas y se juntan. */
function MuralHojas({ m, junto, nombres, marca = -1 }) {
  if (!m) return null;
  const N = m.cols * m.filas;
  return html`<div class=${"mur" + (junto ? " junto" : "")} style=${`aspect-ratio:${m.asp};grid-template-columns:repeat(${m.cols},1fr);`} aria-hidden="true">
    ${Array.from({ length: N }, (_, i) => {
      const c = i % m.cols, f = Math.floor(i / m.cols), az = Math.sin(i * 12.9898) * 43758.5453, r = az - Math.floor(az);
      return html`<span key=${i} class=${i === marca ? "marca" : ""} style=${`--dx:${((c - (m.cols - 1) / 2) * 34 + (r - 0.5) * 60).toFixed(0)}%;--dy:${((f - (m.filas - 1) / 2) * 34 + (r - 0.5) * 46).toFixed(0)}%;--g:${((r - 0.5) * 34).toFixed(0)}deg;--o:${(i * 7) % N};background-image:url(${m.url});background-size:${m.cols * 100}% ${m.filas * 100}%;background-position:${m.cols > 1 ? (c / (m.cols - 1)) * 100 : 0}% ${m.filas > 1 ? (f / (m.filas - 1)) * 100 : 0}%;`}>${nombres && nombres[i] ? html`<b>${nombres[i]}</b>` : null}</span>`;
    })}
  </div>`;
}

/** Lienzo de una caja que se pliega. `ritmo(ms)` → { armado, abrir, escala }. */
function Caja({ D, id, ritmo, dura, activa, recuerdos }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!D || !c) return;
    let id_ = 0, t0 = 0, ultimo = quieto() || !activa ? dura : 0;
    const pintar = (ms) => {
      ultimo = ms;
      const k = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== Math.round(w * k)) c.width = Math.round(w * k);
      if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
      const r = ritmo(ms);
      D.pintarCaja(c.getContext("2d"), c.width, c.height, id, r.armado, r.abrir || 0, { escala: r.escala || 1, recuerdos: recuerdos || [] });
    };
    const paso = (t) => { t0 = t0 || t; const ms = Math.min(dura, t - t0); pintar(ms); if (ms < dura) id_ = requestAnimationFrame(paso); };
    if (activa && !quieto()) id_ = requestAnimationFrame(paso); else pintar(dura);
    const ro = new ResizeObserver(() => pintar(ultimo));
    ro.observe(c);
    return () => { cancelAnimationFrame(id_); ro.disconnect(); };
  }, [D, id, activa, ritmo, recuerdos]);
  return html`<canvas class="lienzo" ref=${ref} aria-hidden="true"></canvas>`;
}
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/* ---------- 3 · Demostración: pantalla → hoja → cuaderno ---------- */

const PASOS = [
  ["Lo diseñas", "Eliges un escenario y acomodas sus capas."],
  ["Lo imprimes", "Cada capa sale en el PDF con su línea de corte."],
  ["Se levanta", "Se pega en el cuaderno y sube al abrirlo."]
];

export function Demostracion({ D, activa }) {
  const p = usePasos(3, activa, { total: 4600 }), esc = useDibujo(D, d => d.escenario("piramides"));
  const [abre, setAbre] = useState(null); // null = lo maneja la demostración
  useEffect(() => { setAbre(null); }, [p.i]);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    setListo(false);
    if (p.i !== 2 || !activa) return;
    const t = setTimeout(() => setListo(true), quieto() ? 0 : 650);
    return () => clearTimeout(t);
  }, [p.i, activa]);
  const a = abre == null ? (listo ? 1 : 0) : abre;
  const lugar = (k) => "obj " + (k === p.i ? "centro" : k < p.i ? "antes" : "despues") + (Math.abs(k - p.i) > 1 ? " lejos" : "");
  return html`<div class="cuerpo demo">
    <${Titulo} texto="Diseñas, imprimes y el cuaderno se levanta."/>
    <div class="demo-esc">
      <div class=${lugar(0)}><div class="compu" key=${"c" + (p.i === 0)}>
        <div class="compu-barra"><img src="logo-192.png" alt=""/><b>Pirámides</b><span>Descargar PDF</span></div>
        <div class="compu-in">
          <ul>${esc && esc.capas.map((c, k) => html`<li key=${k} style=${"--k:" + k}><img src=${c.url} alt=""/>${c.nombre}</li>`)}</ul>
          <div class="compu-lienzo"><i class="suelo"></i>${esc && esc.capas.map((c, k) => html`<img key=${k} class="cae" src=${c.url} alt="" style=${`--k:${k};width:${c.alto * c.asp * 2.35}cqw;bottom:${11 - k * 3.4}cqw;`}/>`)}</div>
        </div></div></div>
      <div class=${lugar(1)}><div class="papel" key=${"p" + (p.i === 1)}>
        ${esc && esc.capas.map((c, k) => html`<img key=${k} class=${"rec r" + k} src=${c.corte} alt="" style=${"--k:" + k}/>`)}
        <span class="tijera">${icono("tijeras", 40)}</span><small>Res Cogitans · CC BY-NC-ND 4.0</small></div></div>
      <div class=${lugar(2)}><${CuadernoPop} esc=${esc} a=${a} directo=${abre != null}/></div>
    </div>
    <div class="demo-pie">
      <div class="pasos" role="group" aria-label="Pasos">
        ${PASOS.map(([t, d], k) => html`<button type="button" key=${k} aria-pressed=${k === p.i} onClick=${() => p.elegir(k)}><i class=${"linea" + (p.auto && activa && k === p.i ? " corre" : "")} style="--t:4.6s"></i><b>${t}</b><span>${d}</span></button>`)}
      </div>
      <label class=${"abre" + (p.i === 2 ? "" : " oculto")}>Abre y cierra el cuaderno
        <input type="range" min="0" max="100" value=${Math.round(a * 100)} disabled=${p.i !== 2} onInput=${(e) => { p.setAuto(false); setAbre(e.target.value / 100); }}/></label>
    </div>
  </div>`;
}

/* ---------- 4 · Contexto: el salón ---------- */

const RAZONES = [
  ["Papel corriente", "Sale en hojas carta, oficio o A4."],
  ["Tijeras y pegante", "Lo que ya hay en cualquier salón."],
  ["Sin pantallas para el curso", "Solo tú entras; ellos trabajan en la mesa."],
  ["Nada que instalar", "Funciona en el navegador del colegio."]
];

export function Contexto({ D }) {
  const m = useDibujo(D, d => d.mural("relieve", 4, 2, "color", 900));
  const estudiante = (x, y, piel, pelo, ropa, k) => html`<g transform=${`translate(${x} ${y})`}>
    <path d="M-62 150 C-62 78 -40 62 0 62 C40 62 62 78 62 150 Z" fill=${ropa}/><rect x="-13" y="40" width="26" height="30" fill=${piel}/>
    <circle cx="0" cy="14" r="37" fill=${piel}/><circle cx="-13" cy="26" r="3.4" fill="#2a1006"/><circle cx="13" cy="26" r="3.4" fill="#2a1006"/><path d="M-9 37q9 8 18 0" fill="none" stroke="#2a1006" stroke-width="3" stroke-linecap="round"/>
    ${k === 0 ? html`<path d="M-41 26 C-48 -36 48 -36 41 26 C44 62 26 66 22 40 L-22 40 C-26 66 -44 62 -41 26Z" fill=${pelo}/>` : k === 1 ? html`<path d="M-39 20 C-46 -34 46 -34 39 20 C30 34 -30 34 -39 20Z" fill=${pelo}/>` : html`<g fill=${pelo}><path d="M-39 22 C-46 -34 46 -34 39 22 C30 36 -30 36 -39 22Z"/><circle cx="-40" cy="-14" r="17"/><circle cx="40" cy="-14" r="17"/></g>`}
  </g>`;
  return html`<div class="salon">
    <i class="piso" aria-hidden="true"></i>
    <svg class="salon-dib" viewBox="0 0 1000 720" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Un salón con un mural hecho por el curso, una impresora y estudiantes que recortan y pegan">
      <!-- mural en la pared -->
      <g class="s-mural"><rect x="206" y="26" width="548" height="374" fill="#8a4b1c" opacity=".18" transform="translate(8 10)"/><rect x="206" y="26" width="548" height="374" fill="#fffdf6"/>
        ${m && html`<image href=${m.url} x="214" y="34" width="532" height="358" preserveAspectRatio="none"/>`}
        <path d="M347 34V392M480 34V392M613 34V392M214 213H746" stroke="#fffdf6" stroke-width="2.5" opacity=".85"/></g>
      <!-- impresora -->
      <g><rect x="800" y="420" width="190" height="16" rx="3" fill="#8a4b1c"/><path d="M820 436V640M970 436V640" stroke="#8a4b1c" stroke-width="12"/>
        <path d="M838 336h114v-52h-114z" fill="#fffdf6"/><rect x="814" y="332" width="162" height="88" rx="10" fill="#4a2b1a"/><rect x="814" y="332" width="162" height="26" rx="10" fill="#6a3f26"/><circle cx="956" cy="345" r="5" fill="#8be08a"/>
        <g class="s-hoja"><path d="M836 392h118v70h-118z" fill="#fffdf6" stroke="#e6c98f"/><path d="M856 446l26-40 26 40z" fill="none" stroke="#d8322a" stroke-width="3" stroke-dasharray="6 4"/><path d="M916 446h22v-24h-22z" fill="none" stroke="#d8322a" stroke-width="3" stroke-dasharray="6 4"/></g>
        <rect x="830" y="384" width="130" height="10" rx="4" fill="#23120a"/></g>
      <!-- estudiantes detrás de la mesa -->
      ${estudiante(262, 392, "#c98a5e", "#2b170d", "#e4572e", 0)}${estudiante(470, 380, "#8d5a3b", "#1c100a", "#3f8f6b", 1)}${estudiante(668, 394, "#e6b48c", "#5b3118", "#7d5ab8", 2)}
      <!-- mesa -->
      <path d="M120 520H820L880 600H60Z" fill="#c9793a"/><path d="M60 600H880V622H60Z" fill="#9c5524"/><path d="M104 622V720M836 622V720" stroke="#9c5524" stroke-width="20"/>
      <!-- lo que hay encima -->
      <g><path d="M170 548h150l14 34H156z" fill="#fffdf6"/><path d="M196 574l22-22 24 22z" fill="#e8b94c"/><path d="M262 556h36l5 18h-44z" fill="#3f8f6b"/></g>
      <g class="s-corta"><g transform="translate(366 566) rotate(-14) scale(2.5)" fill="none" stroke="#3a1a0a" stroke-width="2.4" stroke-linecap="round"><g transform="translate(-12 -12)"><path d="M6 9.2a3 3 0 100-6 3 3 0 000 6z M6 20.8a3 3 0 100-6 3 3 0 000 6z" stroke="#d8322a"/><path d="M8.2 8l12 12M8.2 16L20.2 4"/></g></g></g>
      <g transform="translate(470 506)"><path d="M0 28h96v46H0z" fill="#b06a30"/><path d="M0 28c0-34 96-34 96 0z" fill="#8f501f"/><path d="M14 5v69M82 5v69" stroke="#ffc94d" stroke-width="8"/><rect x="38" y="22" width="20" height="18" rx="3" fill="#ffc94d"/></g>
      <g transform="translate(610 520)"><rect x="0" y="16" width="26" height="54" rx="5" fill="#fffdf6"/><rect x="0" y="34" width="26" height="20" fill="#e4572e"/><path d="M5 16l5-16h6l5 16z" fill="#f29a2e"/></g>
      <g><path d="M668 552h112l18 32H664z" fill="#fff"/><path d="M690 578c14-28 26-28 34-4s24 8 44-8" fill="none" stroke="#7d5ab8" stroke-width="4"/></g>
    </svg>
    <div class="cuerpo salon-txt">
      <${Titulo} texto="Si hay una impresora, hay taller."/>
      <ul>${RAZONES.map(([t, d], k) => html`<li class="entra" key=${k} style=${"--k:" + k}><b>${t}</b><span>${d}</span></li>`)}</ul>
    </div>
  </div>`;
}

/* ---------- 5 · Catálogo ---------- */

const TINTAS = { popup3d: "#ff9a5c", baules: "#ffcf4a", lineas: "#c9b2ff", murales: "#7fe0a7", impresos: "#8fd0ff" };
const ICONOS = { popup3d: "popup", baules: "baul", lineas: "linea", murales: "mural", impresos: "comic" };

export function Catalogo({ D, activa }) {
  const [sel, setSel] = useState({ g: "baules", id: "baul" }), [mini, setMini] = useState(null), [tocado, setTocado] = useState(false);
  const grupos = D ? D.CATALOGO : [], grupo = grupos.find(g => g.id === sel.g), item = grupo && grupo.items.find(x => x.id === sel.id);
  const visto = useRef(false); if (activa) visto.current = true;
  useEffect(() => {
    if (!D || !visto.current) return;
    let vivo = true;
    setMini(null);
    D.miniatura(sel.g, sel.id).then(u => { if (vivo) setMini(u); }).catch(e => console.error("Miniatura:", e));
    return () => { vivo = false; };
  }, [D, sel, visto.current]);
  const elegir = (g, id) => { setTocado(true); setSel({ g, id }); };
  // Con el teclado la cinta se detiene y la ficha enfocada se trae a la vista.
  const enfocar = (e) => {
    if (!e.target.matches(":focus-visible")) return;
    const c = e.currentTarget; c.classList.add("manual");
    c.scrollLeft = e.target.offsetLeft - c.clientWidth / 2;
  };
  const ficha = (g, x, copia) => html`<button type="button" key=${(copia ? "c" : "") + x.id} class="ficha" aria-pressed=${sel.g === g.id && sel.id === x.id} aria-hidden=${copia ? "true" : null} tabindex=${copia ? -1 : null} onClick=${() => elegir(g.id, x.id)}>${x.nombre}</button>`;
  return html`<div class="cuerpo-ancho catalogo">
    <${Titulo} texto=${D ? D.TOTAL + " maneras de empezar." : "Muchas maneras de empezar."}/>
    <div class="cintas">
      ${grupos.map((g, k) => html`<div class="cinta" key=${g.id} style=${`--c:${TINTAS[g.id]};--dur:${Math.max(38, g.items.length * 4.6)}s`}>
        <div class="cinta-nom">${icono(ICONOS[g.id], 20)}<b>${g.nombre}</b><span>${g.items.length}</span></div>
        <div class=${"cinta-in" + (tocado && sel.g === g.id ? " quieta" : "")} onFocusIn=${enfocar}><div class=${"pista" + (k % 2 ? " rev" : "")}>
          ${[0, 1].map(c => html`<div class="tramo" key=${c}>${(g.items.length < 12 ? [0, 1] : [0]).flatMap(r => g.items.map(x => html`${ficha(g, x, c + r > 0)}`))}</div>`)}
        </div></div></div>`)}
    </div>
    <div class="explica" style=${`--c:${TINTAS[sel.g]}`} aria-live="polite">
      ${item && html`<div class="explica-img" key=${sel.g + sel.id}>${mini ? html`<img src=${mini} alt=""/>` : icono(ICONOS[sel.g], 58)}</div>
        <div key=${"t" + sel.g + sel.id} class="explica-txt"><h3>${item.nombre}</h3><p>${item.desc}</p><span>${grupo.nombre}</span></div>`}
      <small>Toca cualquiera para ver qué es.</small>
    </div>
  </div>`;
}

/* ---------- 6 · Función estrella: cinco artefactos ---------- */

const HECHOS = [["1781", "Comuneros"], ["1810", "Independencia"], ["1811", "Cartagena"], ["1816", "Reconquista"], ["1819", "Boyacá"], ["1821", "Cúcuta"], ["1830", "Bolívar"], ["1851", "Abolición"]];
const TONOS = ["#f29a2e", "#d9572b", "#f2c230", "#7a9e4b", "#8a63b8", "#3f8fa8", "#e58a6a", "#c9a227"];

function EscenaPop({ D }) {
  const esc = useDibujo(D, d => d.escenario("volcan")), [a, setA] = useState(quieto() ? 1 : 0);
  useEffect(() => { if (!esc) return; const t = setTimeout(() => setA(1), 60); return () => clearTimeout(t); }, [esc]);
  return html`<div class="izq"><${CuadernoPop} esc=${esc} a=${a}/></div>`;
}
const pliega = (ms) => ({ armado: suave(ms / 1500), abrir: suave((ms - 1900) / 900) });
function EscenaBaul({ D, activa }) {
  return html`<div class="izq"><${Caja} D=${D} id="baul" ritmo=${pliega} dura=${2900} activa=${activa}/></div>`;
}
function EscenaLinea() {
  const n = HECHOS.length, ang = 360 / n, r = 100, p = (a, q = r) => [Math.sin((a * Math.PI) / 180) * q, -Math.cos((a * Math.PI) / 180) * q].map(v => v.toFixed(2)).join(" ");
  return html`<div class="izq"><svg class="gira" viewBox="-108 -108 216 216" aria-hidden="true">
    ${HECHOS.map(([f, t], k) => html`<g key=${k} class="gajo" style=${`--g:${(k - 4) * ang}deg`}>
      <path d=${`M0 0L${p(-ang / 2)}A${r} ${r} 0 0 1 ${p(ang / 2)}Z`} fill=${TONOS[k]} stroke="#1d1038" stroke-width="1"/>
      <path d=${`M${p(-ang / 2 + 3, 92)}A92 92 0 0 1 ${p(ang / 2 - 3, 92)}L${p(ang / 2 - 5, 46)}A46 46 0 0 0 ${p(-ang / 2 + 5, 46)}Z`} fill="#fffaf0"/>
      <text y="-74" text-anchor="middle" class="ano">${f}</text><text y="-63" text-anchor="middle" class="hecho">${t}</text></g>`)}
    <circle r="13" fill="#ffd24a" stroke="#1d1038"/><circle r="5" fill="#b98a10"/>
  </svg></div>`;
}
function EscenaMural({ D, fase }) {
  const m = useDibujo(D, d => d.mural("mapamundi", 4, 2, "color", 1000)), [j, setJ] = useState(quieto());
  useEffect(() => { if (!m) return; const t = setTimeout(() => setJ(true), 120); return () => clearTimeout(t); }, [m]);
  return html`<div class="izq"><${MuralHojas} m=${m} junto=${j} marca=${fase ? 2 : -1}/></div>`;
}
const SITIOS = [[4, 14, -5], [47, 7, 8], [38, 33, 4], [3, 60, -8], [66, 68, 7]];
function EscenaComic({ D }) {
  const c = useDibujo(D, d => d.comic());
  return html`<div class="izq">${c && html`<div class="hoja-comic" style=${`aspect-ratio:${c.asp}`}><img src=${c.hoja} alt=""/>
    ${c.sueltos.map((s, k) => html`<img key=${k} class="pega" src=${s.url} alt="" style=${`--k:${k};--g:${SITIOS[k][2]}deg;left:${SITIOS[k][0]}%;top:${SITIOS[k][1]}%;width:${s.w * 118}%;`}/>`)}</div>`}</div>`;
}

const ESTRELLAS = [
  { id: "popup3d", nombre: "Página pop 3D", fondo: "#330c06", acento: "#ff8a4d", titulo: "La lava sube al abrir el cuaderno.", linea: "Capas, figuras y letreros que se levantan solos, con tus fotos o con dibujos listos.",
    Escena: EscenaPop, tarjeta: ["Levanta la solapa", "¿Por qué sale la lava?", "Debajo hay espacio para responder."] },
  { id: "baules", nombre: "Baúl de recuerdo", fondo: "#2f1d02", acento: "#ffc93f", titulo: "Una hoja plana se vuelve baúl.", linea: "Cajas para recortar, doblar y pegar. Cada cara se decora con fotos, textos y actividades.",
    Escena: EscenaBaul, tarjeta: ["Pega aquí una imagen", "Un día que quieras guardar.", "La actividad va impresa en la cara que elijas."] },
  { id: "lineas", nombre: "Línea de tiempo", fondo: "#1d1038", acento: "#c6adff", titulo: "La historia gira alrededor de un broche.", linea: "Escribes fechas y hechos, eliges la forma y el diseño reparte las piezas.",
    Escena: EscenaLinea, tarjeta: ["7 de agosto de 1819", "Batalla de Boyacá", "¿Qué cambió después de ese día?"] },
  { id: "murales", nombre: "Mural grupal", fondo: "#04291f", acento: "#66dda2", titulo: "Cada quien hace una hoja.", linea: "El mapa se reparte solo, y cada hoja sabe con cuál se une.",
    Escena: EscenaMural, tarjeta: ["Hoja 3 de 8", "La hace Valentina", "Colorea, escribe y une con la hoja 4."] },
  { id: "impresos", nombre: "Cómic recortable", fondo: "#08233f", acento: "#84ccff", titulo: "El ¡PUM! también se recorta.", linea: "Viñetas en blanco y una hoja de globos, golpes y símbolos para escribir y pegar.",
    Escena: EscenaComic, tarjeta: ["Escribe el diálogo", "¿Qué dice cada personaje?", "Recorta el globo y pégalo en su viñeta."] }
];

export function Estrella({ D, activa }) {
  const p = usePasos(ESTRELLAS.length, activa), e = ESTRELLAS[p.i], ref = useTraer(p.i);
  return html`<div class="estrella" style=${`--f:${e.fondo};--c:${e.acento};background:${e.fondo}`}>
    <div class="cuerpo estrella-in">
      <div class="estrella-txt" key=${"t" + p.i}><${Titulo} texto=${e.titulo}/><p class="entra">${e.linea}</p></div>
      <div class=${"estrella-esc" + (p.fase ? " fin" : "")} key=${"e" + p.i}>
        <div class="escena"><${e.Escena} D=${D} activa=${activa} fase=${p.fase}/></div>
        <div class="nota"><b>${e.tarjeta[0]}</b><strong>${e.tarjeta[1]}</strong><i></i><i></i><span>${e.tarjeta[2]}</span></div>
      </div>
      <div class="tabs-fila">
        <button type="button" class="pausa" aria-label=${p.auto ? "Pausar la demostración" : "Seguir la demostración"} onClick=${() => p.setAuto(!p.auto)}>${svgLinea(p.auto ? PAUSA : SEGUIR, 22)}</button>
        <div class="tabs" role="group" aria-label="Artefactos" ref=${ref}>${ESTRELLAS.map((x, k) => html`<button type="button" key=${x.id} style=${"--c:" + x.acento} aria-pressed=${k === p.i} onClick=${() => p.elegir(k)}>${icono(ICONOS[x.id], 22)}${x.nombre}<i class=${"linea" + (p.auto && activa && k === p.i ? " corre" : "")} style="--t:5.2s"></i></button>`)}</div>
      </div>
    </div>
  </div>`;
}

/* ---------- 7 · Herramientas ---------- */

function HVarita({ D }) {
  const f = useDibujo(D, d => d.fotoCastillo());
  return html`<div class="h-varita">${f && html`<img class="h-foto" src=${f.foto} alt=""/><img src=${f.recorte} alt=""/>`}<span class="h-cursor">${svgLinea(html`<path d="M4 20L15 9M14 4v3M18 6l-2 2M20 10h-3M9.5 4.5l1 1M18.5 13.5l1 1"/>`, 44)}</span></div>`;
}
const ESTILOS = [["color", "A todo color"], ["colorear", "Para colorear"], ["tenue", "Tenue para calcar"], ["silueta", "Solo siluetas"]];
function HEstilos({ D }) {
  const u = useDibujo(D, d => ESTILOS.map(([e]) => d.mural("barco", 4, 2, e, 800)));
  return html`<div class="h-estilos">${u && u.map((m, k) => html`<figure key=${k} style=${"--k:" + k}><img src=${m.url} alt=""/><figcaption>${ESTILOS[k][1]}</figcaption></figure>`)}</div>`;
}
const vaiven = (ms) => ({ armado: suave((ms - 300) / 2200), abrir: suave((ms - 2800) / 700) - suave((ms - 3900) / 700) });
const H3D = ({ D, activa }) => html`<div class="h-3d"><${Caja} D=${D} id="casita" ritmo=${vaiven} dura=${4700} activa=${activa}/><span class="h-riel"><i></i></span></div>`;
const crece = (ms) => ({ armado: 1, escala: 0.34 + 0.2 * suave((ms - 900) / 500) + 0.2 * suave((ms - 2000) / 500) + 0.22 * suave((ms - 3100) / 500) });
const HTamanos = ({ D, activa }) => html`<div class="h-tam"><${Caja} D=${D} id="cofre" ritmo=${crece} dura=${3700} activa=${activa}/><ol><li>En una hoja</li><li>Grande</li><li>Muy grande</li><li>Gigante</li></ol></div>`;
const NOMBRES = ["Sara", "Mateo", "Valentina", "Samuel", "Luciana", "Tomás", "Emilia", "Juan José"];
function HNombres({ D }) {
  const m = useDibujo(D, d => d.mural("plaza", 4, 2, "tenue", 900));
  return html`<div class="h-nombres"><${MuralHojas} m=${m} junto=${true} nombres=${NOMBRES}/></div>`;
}

const HERRAMIENTAS = [
  { nombre: "Varita", linea: "Un toque quita el fondo de tu foto y deja la figura lista para recortar.", archivo: "Página pop 3D · Castillo", V: HVarita },
  { nombre: "Vista en 3D", linea: "Mira cómo se arma antes de gastar una sola hoja.", archivo: "Baúles de recuerdo · Casita", V: H3D },
  { nombre: "Cuatro estilos", linea: "El mismo mural a color, para colorear, para calcar o en siluetas.", archivo: "Murales grupales · Barco y mar", V: HEstilos },
  { nombre: "Más grande", linea: "La caja crece hasta tres tamaños y se imprime por partes.", archivo: "Baúles de recuerdo · Cofre con tapa", V: HTamanos },
  { nombre: "Una hoja para cada quien", linea: "Escribe quién hace cada parte del mural y sale con su nombre.", archivo: "Murales grupales · Plaza de pueblo", V: HNombres }
];

export function Herramientas({ D, activa }) {
  const p = usePasos(HERRAMIENTAS.length, activa, { total: 6200 }), h = HERRAMIENTAS[p.i], ref = useTraer(p.i);
  return html`<div class="cuerpo herr">
    <div class="ventana"><div class="ventana-barra"><img src="logo-192.png" alt=""/><b>${h.archivo}</b></div><div class="ventana-in" key=${p.i}><${h.V} D=${D} activa=${activa}/></div></div>
    <div class="herr-txt">
      <${Titulo} texto="El trabajo fino lo hace la mesa."/>
      <div class="herr-lista" role="group" aria-label="Herramientas" ref=${ref}>${HERRAMIENTAS.map((x, k) => html`<button type="button" key=${k} aria-pressed=${k === p.i} onClick=${() => p.elegir(k)}><b>${x.nombre}</b><span>${x.linea}</span><i class=${"linea" + (p.auto && activa && k === p.i ? " corre" : "")} style="--t:6.2s"></i></button>`)}</div>
      <p class="herr-linea" key=${"l" + p.i}>${h.linea}</p>
    </div>
  </div>`;
}

/* ---------- 8 · Cierre ---------- */

const abreBaul = (ms) => ({ armado: 1, abrir: suave((ms - 300) / 1500) });
const useImagenes = (urls) => {
  const [l, setL] = useState([]);
  useEffect(() => {
    if (!urls) return;
    let vivo = true;
    Promise.all(urls.map(u => new Promise(ok => { const i = new Image(); i.onload = i.onerror = () => ok(i); i.src = u; }))).then(r => { if (vivo) setL(r); });
    return () => { vivo = false; };
  }, [urls]);
  return l;
};

export function Cierre({ D, activa, onEntrar, onRegistro }) {
  const [mira, setMira] = useState("");
  const urls = useDibujo(D, async d => [await d.miniatura("popup3d", "isla"), await d.miniatura("popup3d", "castillo"), await d.miniatura("popup3d", "montana")]);
  const imgs = useImagenes(urls), [rec, setRec] = useState([]);
  useEffect(() => { if (imgs.length) setRec([{ img: imgs[0], x: -2.3, w: 4.2, sube: 1.75, giro: -0.2 }, { img: imgs[1], x: 2.2, w: 4.2, sube: 1.6, giro: 0.18 }, { img: imgs[2], x: 0, w: 4, sube: 1.15, giro: -0.04 }]); }, [imgs]);
  const m = useDibujo(D, d => d.mural("mandala", 6, 4, "color", 1200, "h"));
  const lado = (id) => ({ class: "mitad " + id + (mira === id ? " mira" : mira ? " espera" : ""), onPointerEnter: (e) => { if (e.pointerType === "mouse") setMira(id); }, onClick: () => setMira(id) });
  return html`<div class="cierre">
    <div class="mitades" onPointerLeave=${() => setMira("")}>
      <section ...${lado("uno")}><div class="mitad-dib"><${Caja} D=${D} id="baul" ritmo=${abreBaul} dura=${1900} activa=${activa && rec.length > 0} recuerdos=${rec}/></div>
        <div class="mitad-txt"><${Titulo} texto="Uno se lo lleva a casa."/><p>Un baúl con lo que cada estudiante quiso guardar.</p></div></section>
      <section ...${lado("todos")}><div class="mitad-dib"><${MuralHojas} m=${m} junto=${activa && !!m}/></div>
        <div class="mitad-txt"><${Titulo} texto="Otro no cabe en una sola mano."/><p>Un mural de hasta ${D ? D.MAX_HOJAS : 24} hojas que solo existe si participan todos.</p></div></section>
    </div>
    <div class="cierre-pie"><button type="button" class="btn fuerte" onClick=${onEntrar}>Iniciar sesión</button><button type="button" class="btn linea-b" onClick=${onRegistro}>Crear una cuenta</button></div>
  </div>`;
}
