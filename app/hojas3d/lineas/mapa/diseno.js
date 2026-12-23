// diseno.js — adaptador del «Mapa del tiempo» para el editor de Líneas de
// Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaMapa } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Rango, Panel3DApertura } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";
import { cajaDe } from "../comun/formas.js?v=20261218";

const caminoSVG = (pts) => "M" + pts.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join("L") + "Z";

const FORMA0 = { tipo: "tarjeta", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS_NOTA.map(f => f.id);
const IDS_ZONA = G.FORMAS_ZONA.map(f => f.id);
const TOTAL = G.N;
const limpiar = (f) => E.limpiarForma(f, IDS, "tarjeta", { escala: [0.5, 1], mov: 0 });

const EJEMPLO = {
  titulo: "La conquista del aire",
  sintesis: "En menos de 250 años pasamos de flotar en un globo a volar en otro planeta. ¿Cuál será el próximo paso?",
  fichas: [
    ["1783", "Globo aerostático", "Un globo de aire caliente de los hermanos Montgolfier lleva por primera vez a dos personas."],
    ["1903", "Primer avión", "Los hermanos Wright vuelan 12 segundos en un avión con motor."],
    ["1969", "Llegada a la Luna", "El Apolo 11 lleva a Neil Armstrong y Buzz Aldrin a caminar sobre la Luna."],
    ["2021", "Vuelo en Marte", "El helicóptero Ingenuity vuela por primera vez en otro planeta."]
  ]
};

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "mapa",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    sintesis: blanco ? "" : EJEMPLO.sintesis,
    etiquetaSintesis: "Síntesis",
    n: G.N,
    colorHoja: "#fbf6ec", colorTapas: "#2f5d62", colorTema: "#e8b04a", colorSintesis: "#7aa95c", colorTitulo: "",
    formaTema: { tipo: "cuadro", escala: 1 }, formaSintesis: { tipo: "cuadro", escala: 1 },
    temaImg: null, tapas: true,
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function limpiarFormaZona(f) {
  f = f && typeof f === "object" ? f : {};
  const escala = E.numero(f.escala, 1, 0.5, 1);
  if (f.tipo === "propia") {
    const pts = Array.isArray(f.pts) ? f.pts.slice(0, 1000).map(Number).filter(Number.isFinite) : [];
    if (pts.length >= 6 && pts.length % 2 === 0) return { tipo: "propia", escala, pts: pts.map(v => Math.round(Math.max(-2, Math.min(2, v)) * 1000) / 1000) };
  }
  return { tipo: IDS_ZONA.includes(f.tipo) ? f.tipo : "cuadro", escala };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id));
  const paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  return {
    diseno: "mapa",
    titulo: E.txt(o.titulo, 120), sintesis: E.txt(o.sintesis, 400), etiquetaSintesis: E.txt(o.etiquetaSintesis ?? "Síntesis", 30),
    n: G.N,
    colorHoja: E.hex(o.colorHoja, "#fbf6ec"), colorTapas: E.hex(o.colorTapas, "#2f5d62"),
    colorTema: E.hex(o.colorTema, "#e8b04a"), colorSintesis: E.hex(o.colorSintesis, "#7aa95c"),
    colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    formaTema: limpiarFormaZona(o.formaTema), formaSintesis: limpiarFormaZona(o.formaSintesis),
    temaImg: o.temaImg && ids.has(String(o.temaImg)) ? String(o.temaImg) : null,
    tapas: o.tapas !== false,
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0), imagenes
  };
}
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, ["titulo", "sintesis", "etiquetaSintesis", "n", "colorHoja", "colorTapas", "colorTema", "colorSintesis", "colorTitulo", "formaTema", "formaSintesis", "tapas", "paleta", "sinColor", "instrucciones"], [e.temaImg]);
  o.temaImg = conFotos ? e.temaImg : null;
  return o;
}

/* ---------- 3D ---------- */

const colores = (e) => ({ tapas: e.colorTapas });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaMapa(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.25; v.orbita.el = 0.62; v.orbita.dist = 600; v.orbita.objetivo.set(0, 30, -30);
  v.setArmado(1); v.setApertura(140, false);
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaMapa} lienzos=${A.lienzos3D} colores=${colores} min=${G.PHI_MIN} max=${G.PHI_MAX} inicial=${180}
  rotulo=${(v) => "Apertura de la carpeta " + Math.round(v) + "°"}
  extremos=${[{ icono: IC.libroCerrado, titulo: "Cerrar la carpeta" }, { icono: IC.libroAbierto, titulo: "Abrir del todo" }]}
  acciones=${[{ icono: IC.play, texto: "Abrir", titulo: "Abrir la carpeta despacio, de cerrada a plana", fn: (v) => v.abrir() }]}
  ayuda="Arrastra la tapa de arriba (o el tema) para abrir o cerrar · toca un hecho para acercarte y leerlo · arrastra afuera para girar la vista"/>`;

/* ---------- paneles ---------- */

function MiniZona({ forma }) {
  const s = G.miniNota(forma, true), c = cajaDe(s), m = Math.max(c.w, c.h) * 0.06;
  return html`<svg viewBox=${(c.x0 - m) + " " + (c.y0 - m) + " " + (c.w + 2 * m) + " " + (c.h + 2 * m)} preserveAspectRatio="xMidYMid meet"><path d=${caminoSVG(s)} fill="oklch(85% 0.08 70)" stroke="oklch(45% 0.08 50)" stroke-width=${Math.max(c.w, c.h) / 60}/></svg>`;
}

/** Forma de la nota del tema o de la síntesis. */
function FormaZona({ k, e, cambiar, subirForma, dibujarForma }) {
  const f = e[k] || { tipo: "cuadro", escala: 1 };
  const poner = (pts) => cambiar(p => ({ ...p, [k]: { tipo: "propia", escala: 1, pts: pts.flat().map(v => Math.round(v * 1000) / 1000) } }));
  return html`
    <div class="lt-sec">
      <h3>Forma de la nota</h3>
      <div class="lt-formas">
        ${G.FORMAS_ZONA.map(x => html`<button key=${x.id} type="button" class=${"lt-forma" + (f.tipo === x.id ? " on" : "")} onClick=${() => cambiar(p => ({ ...p, [k]: { tipo: x.id, escala: 1 } }))}><${MiniZona} forma=${{ tipo: x.id }}/>${x.nombre}</button>`)}
        ${f.tipo === "propia" && html`<button type="button" class="lt-forma on"><${MiniZona} forma=${f}/>Propia</button>`}
      </div>
      <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
        <button class="lt-hb" onClick=${() => subirForma(poner)}>${IC.subir} Subir SVG</button>
        <button class="lt-hb" onClick=${() => dibujarForma(poner, "Dibuja la forma de la nota", "Se ajusta sola dentro de su cuarto, sin cruzar ningún doblez.")}>${IC.lapiz} Dibujarla</button>
      </div>
      <${Rango} etiqueta="Tamaño" valor=${f.escala ?? 1} min=${0.5} max=${1} paso="0.01" fmt=${(v) => Math.round(v * 100) + " %"} onCambio=${(v) => cambiar(p => ({ ...p, [k]: { ...f, escala: v } }), "escala" + k)}/>
      <p class="lt-nota">Cualquier forma sirve: se escala y se centra dentro del cuarto reducido 4 mm, así nunca cruza un doblez.</p>
    </div>`;
}

function PanelPieza({ sel, e, cambiar, campos, fotoGeneral, quitarFotoGeneral, subirForma, dibujarForma }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  if (sel === "mapa") return html`
    <div class="lt-sec">
      <h3>Mapa completo (hoja H)</h3>
      <${Color} etiqueta="Color de la hoja" valor=${e.colorHoja} onCambio=${set("colorHoja")}/>
      <p class="lt-nota">Así queda el mapa abierto: un rombo con el lomo en la diagonal horizontal. Arriba el tema, a los lados los hechos (1 y 2 arriba, 3 y 4 abajo) y abajo la síntesis. Elige cada parte en la lista para editarla.</p>
    </div>`;
  if (sel === "tema") return html`
    <div class="lt-sec">
      <h3>Tema (se pega a la tapa de arriba)</h3>
      <label class="lt-campo"><span>Tema o título</span>
        <input class="lt-txt" ref=${(el) => { campos.current["g:titulo"] = el; }} value=${e.titulo} maxlength="120" placeholder="¿De qué trata tu mapa?" onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/></label>
      <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
        <button class="lt-hb" onClick=${() => fotoGeneral("temaImg")}>${IC.foto} ${e.temaImg ? "Cambiar foto" : "Poner una foto"}</button>
        ${e.temaImg && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral("temaImg")}>${IC.borrar} Quitar</button>`}
      </div>
      <${Color} etiqueta="Color de la nota del tema" valor=${e.colorTema} onCambio=${set("colorTema")}/>
      <div class="lt-fila" style="margin-top:8px;">
        <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(e.colorTema)} onCambio=${set("colorTitulo")}/>
        ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
      </div>
      <p class="lt-nota">Con foto, la foto llena la nota y el título va en una franja abajo.</p>
    </div>
    <${FormaZona} k="formaTema" e=${e} cambiar=${cambiar} subirForma=${subirForma} dibujarForma=${dibujarForma}/>`;
  if (sel === "sintesis") return html`
    <div class="lt-sec">
      <h3>Síntesis (se pega a la tapa de abajo)</h3>
      <label class="lt-campo"><span>Encabezado</span>
        <input class="lt-txt" ref=${(el) => { campos.current["g:etiqueta"] = el; }} value=${e.etiquetaSintesis} maxlength="30" placeholder="Síntesis, Conclusión, ¿Y ahora?…" onInput=${(ev) => cambiar(p => ({ ...p, etiquetaSintesis: ev.target.value }), "etiquetaSintesis")}/></label>
      <label class="lt-campo"><span>Síntesis o conclusión</span>
        <textarea class="lt-txt" rows="4" ref=${(el) => { campos.current["g:sintesis"] = el; }} value=${e.sintesis} maxlength="400" placeholder="¿Qué une a estos hechos? ¿Qué aprendiste?" onInput=${(ev) => cambiar(p => ({ ...p, sintesis: ev.target.value }), "sintesis")}></textarea></label>
      <${Color} etiqueta="Color de la nota de la síntesis" valor=${e.colorSintesis} onCambio=${set("colorSintesis")}/>
    </div>
    <${FormaZona} k="formaSintesis" e=${e} cambiar=${cambiar} subirForma=${subirForma} dibujarForma=${dibujarForma}/>`;
  if (sel === "tapas") return html`
    <div class="lt-sec">
      <h3>Tapas y lomo</h3>
      <${Color} etiqueta="Color de las tapas" valor=${e.colorTapas} onCambio=${set("colorTapas")}/>
      <label class="lt-chk"><input type="checkbox" checked=${e.tapas} onChange=${(ev) => cambiar(p => ({ ...p, tapas: ev.target.checked }))}/><span>Imprimir las tapas y el lomo (2 hojas más). Si no, usa una carpeta de cartulina de al menos 25 × 13 cm por tapa.</span></label>
      <p class="lt-nota">Cada tapa mide 25 × 12,8 cm. Los rombos amarillos marcan dónde se pegan el tema (T1) y la síntesis (T2). El lomo L va por fuera, con 2 mm entre las tapas.</p>
    </div>`;
  return null;
}

function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <${Color} etiqueta="Color de la hoja" valor=${e.colorHoja} onCambio=${set("colorHoja")}/>
    <${Color} etiqueta="Color de las tapas" valor=${e.colorTapas} onCambio=${set("colorTapas")}/>
    <label class="lt-chk"><input type="checkbox" checked=${e.tapas} onChange=${(ev) => cambiar(p => ({ ...p, tapas: ev.target.checked }))}/><span>Imprimir las tapas y el lomo (si no, usa una carpeta)</span></label>`;
}

/* ---------- piezas ---------- */

const PANEL = { tema: "Q0", sintesis: "Q2" };
const cajaPanel = (id) => { const c = cajaDe(G.panelLienzo(id)); return { x0: c.x0, y0: c.y0, w: c.w, h: c.h }; };
const CAJA_MAPA = { x0: -G.DIAG, y0: -G.DIAG, w: 2 * G.DIAG, h: 2 * G.DIAG };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function zonasTema(geo, e) {
  const z = A.zonasTema(geo, e), o = [{ k: "foto:temaImg", poly: z.foto, titulo: "Foto del tema" }];
  if (z.titulo) o.push({ k: "g:titulo", rect: z.titulo, titulo: "Tema" });
  return o;
}
function zonasSintesis(geo) {
  const z = A.zonasSintesis(geo), o = [];
  if (z.etiqueta) o.push({ k: "g:etiqueta", rect: z.etiqueta, titulo: "Encabezado de la síntesis" });
  o.push({ k: "g:sintesis", rect: z.texto, titulo: "Síntesis" });
  return o;
}

/* ---------- adaptador ---------- */

export default {
  id: "mapa", nombre: "Mapa del tiempo", nivel: "Intermedio",
  desc: "Una hoja de 17 × 17 cm plegada dentro de una carpeta: al abrirla, el mapa se despliega solo y queda plano como un rombo. Tema arriba, cuatro hechos a los lados del lomo y la síntesis abajo. Cada nota puede tener la forma que quieras.",
  piezasTxt: "Hoja del mapa, tapas y lomo · carta",
  tituloDefecto: "Mapa del tiempo",
  comoFunciona: "La hoja cuadrada se dobla en «base preliminar»: las cuatro medianas en valle y la diagonal del lomo en monte. El cuarto del tema se pega a la tapa de arriba y el de la síntesis a la de abajo. Al abrir la carpeta, los cuartos de los hechos se despliegan solos (cada mitad gira por su mediana) y el mapa queda plano, con el lomo en la diagonal. Se lee: tema, hechos 1 y 2, hechos 3 y 4, síntesis.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => [e.temaImg],

  claveGeo: (e) => JSON.stringify([e.fichas.slice(0, G.N).map(f => f.forma), e.formaTema, e.formaSintesis, e.tapas]),
  construir: (e) => G.construir(e.fichas.slice(0, G.N).map(f => f.forma), e.formaTema, e.formaSintesis, e.tapas),
  nHechos: () => G.N,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => capital(geo.hechos[i].nombre),

  piezas(geo, e) {
    const aviso = (n) => !n.ok;
    return [
      { id: "mapa", nombre: "Mapa completo", caja: CAJA_MAPA },
      { id: "tema", nombre: "Tema", caja: cajaPanel("Q0"), aviso: aviso(geo.tema) },
      ...geo.hechos.map((h, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: cajaPanel(h.panel), aviso: aviso(h.nota) })),
      { id: "sintesis", nombre: "Síntesis", caja: cajaPanel("Q2"), aviso: aviso(geo.sintesis) },
      { id: "tapas", nombre: "Tapas y lomo", caja: { x0: 0, y0: 0, w: A.TAPAS_JUNTAS.w, h: A.TAPAS_JUNTAS.h } }
    ];
  },
  cajaGrande(geo, sel) {
    const m = (c) => ({ x0: c.x0 - 3, y0: c.y0 - 3, w: c.w + 6, h: c.h + 6 });
    if (sel === "mapa") return m(CAJA_MAPA);
    if (sel === "tapas") return m({ x0: 0, y0: 0, w: A.TAPAS_JUNTAS.w, h: A.TAPAS_JUNTAS.h });
    if (PANEL[sel]) return m(cajaPanel(PANEL[sel]));
    return m(cajaPanel(geo.hechos[sel].panel));
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "mapa") A.pintarMapa(ctx, geo, e, imgs, m);
    else if (sel === "tapas") A.pintarTapas(ctx, e, m);
    else A.pintarPaneles(ctx, geo, e, imgs, m, [PANEL[sel] || geo.hechos[sel].panel]);
  },
  zonas(geo, sel, e) {
    if (sel === "mapa") return [...zonasTema(geo, e), ...zonasSintesis(geo)];
    if (sel === "tema") return zonasTema(geo, e);
    if (sel === "sintesis") return zonasSintesis(geo);
    if (sel === "tapas") return [];
    const z = A.zonasHecho(geo, sel, e.fichas[sel] || {}), o = [];
    o.push(z.circulo ? { k: "imagen", circulo: z.circulo, titulo: "Foto o dibujo" } : { k: "imagen", poly: z.poly, titulo: "Foto, texto o dibujo" });
    if (z.fecha) o.push({ k: "fecha", rect: z.fecha, titulo: "Fecha" });
    if (z.titulo) o.push({ k: "titulo", rect: z.titulo, titulo: "Título" });
    if (z.texto) o.push({ k: "texto", rect: z.texto, titulo: "Texto breve" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "La nota va en su cuarto del mapa y nunca cruza un doblez · toca la fecha, el título, el texto o la foto para editarlos · suelta o pega (Ctrl+V) una foto"
    : sel === "mapa" ? "El mapa abierto. Toca el tema o la síntesis para escribir; elige un hecho en la lista para editarlo. Las líneas punteadas marcan hasta dónde puede llegar cada nota"
    : sel === "tapas" ? "Las tapas por dentro: el tema se pega en el rombo de T1 y la síntesis en el de T2"
    : sel === "tema" ? "Toca el título para escribirlo o el resto de la nota para poner una foto" : "Toca el encabezado o el texto para escribirlos"),
  PanelPieza,

  forma: {
    titulo: "Forma de la nota",
    lista: G.FORMAS_NOTA,
    defecto: FORMA0,
    mini: (e, i, forma) => G.miniNota(forma),
    escala: [0.5, 1], dy: null, dx: null,
    aviso: () => ({}),
    textoExcede: "",
    textoSueltas: "",
    nota: "La «tarjeta» es la del modelo: texto de 50 × 20 mm y foto circular. Cualquier otra forma se escala y se centra sola dentro de su triángulo (el panel reducido 4 mm): una nota nunca cruza un doblez.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de hechos",
    opciones: [[4, "4 hechos"]],
    get: () => G.N, set: (p) => p,
    nota: () => "El mapa lleva siempre 4 hechos: dos arriba y dos abajo del lomo, entre el tema y la síntesis."
  },
  PanelGeneral,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => "Hoja de 17 × 17 cm · carpeta de 25 × 13 cm" + (geo.tapas ? "" : " (la tuya)"),
  avisoPDF: (geo) => {
    const malas = [geo.tema, ...geo.hechos.map(h => h.nota), geo.sintesis].filter(n => !n.ok);
    return malas.length ? { titulo: "Una nota no cabe en su cuarto", mensaje: "Alguna forma no se pudo encajar dentro de su zona: cruzaría un doblez. Prueba otra forma o un tamaño menor. ¿Descargar de todos modos?" } : null;
  }
};
