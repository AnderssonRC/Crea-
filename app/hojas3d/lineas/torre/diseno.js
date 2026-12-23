// diseno.js — adaptador de la «Torre del tiempo» para el editor de Líneas de
// Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaTorre } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Panel3DApertura } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";

const FORMA0 = { tipo: "cuadrado", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS.map(f => f.id);
const TOTAL = 8;
const limpiar = (f) => E.limpiarForma(f, IDS, "cuadrado", { escala: [0.3, 1.3], mov: 20 });

const EJEMPLO = {
  titulo: "La conquista del cielo",
  texto: "De un globo de papel a un helicóptero en Marte: así aprendimos a volar. Lee la torre de abajo hacia arriba y de izquierda a derecha.",
  fichas: [
    ["1783", "Globo aerostático", "Los hermanos Montgolfier elevan un globo de aire caliente con personas a bordo."],
    ["1903", "Primer vuelo con motor", "Los hermanos Wright vuelan 12 segundos en un avión con motor."],
    ["1927", "Cruce del Atlántico", "Charles Lindbergh vuela solo y sin escalas de Nueva York a París."],
    ["1957", "Sputnik 1", "El primer satélite artificial da vueltas alrededor de la Tierra."],
    ["1969", "Llegada a la Luna", "Neil Armstrong y Buzz Aldrin caminan sobre la Luna."],
    ["2021", "Vuelo en Marte", "El pequeño helicóptero Ingenuity vuela por primera vez en otro planeta."],
    ["¿Mañana?", "Tu propio viaje", "¿A dónde te gustaría volar?"],
    ["", "", ""]
  ]
};

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "torre",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    texto: blanco ? "" : EJEMPLO.texto,
    pisos: 3, n: 6,
    colorBase: "#f6efe4", colorCubierta: "#2f5d62", colorTitulo: "", portadaImg: null,
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id));
  const paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  const pisos = G.PISOS.includes(+o.pisos) ? +o.pisos : 3;
  return {
    diseno: "torre",
    titulo: E.txt(o.titulo, 120), texto: E.txt(o.texto, 600), pisos, n: 2 * pisos,
    colorBase: E.hex(o.colorBase, "#f6efe4"), colorCubierta: E.hex(o.colorCubierta, "#2f5d62"), colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    portadaImg: o.portadaImg && ids.has(String(o.portadaImg)) ? String(o.portadaImg) : null,
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0), imagenes
  };
}
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, ["titulo", "texto", "pisos", "n", "colorBase", "colorCubierta", "colorTitulo", "paleta", "sinColor", "instrucciones"], [e.portadaImg]);
  o.portadaImg = conFotos ? e.portadaImg : null;
  return o;
}

/* ---------- 3D ---------- */

const colores = (e) => ({ cubierta: e.colorCubierta, cajas: e.fichas.map(f => f.color) });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaTorre(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.5; v.orbita.el = 0.36; v.orbita.dist = 560; v.orbita.objetivo.set(5, 62 + geo.pisos * 4, 80);
  v.setArmado(1); v.setApertura(155, false);
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaTorre} lienzos=${A.lienzos3D} colores=${colores} min=${0} max=${180} inicial=${150}
  ayuda="Arrastra una tapa para abrir o cerrar · toca una ventana para acercarte al hecho · arrastra afuera para girar · rueda para acercar"/>`;

/* ---------- paneles ---------- */

function PanelPieza({ sel, e, cambiar, campos, fotoGeneral, quitarFotoGeneral }) {
  const colorTitulo = html`
    <div class="lt-fila" style="margin-top:8px;">
      <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(sel === "portada" ? e.colorCubierta : e.colorBase)} onCambio=${(v) => cambiar(p => ({ ...p, colorTitulo: v }), "colorTitulo")}/>
      ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
    </div>`;
  const titulo = html`<label class="lt-campo"><span>Título de la línea de tiempo</span>
    <input class="lt-txt" ref=${(el) => { campos.current["g:titulo"] = el; }} value=${e.titulo} maxlength="120" placeholder="Va en el forro izquierdo y en la portada" onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/></label>`;
  if (sel === "portada") return html`
    <div class="lt-sec">
      <h3>Portada (por fuera)</h3>
      ${titulo}
      <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
        <button class="lt-hb" onClick=${() => fotoGeneral("portadaImg")}>${IC.foto} ${e.portadaImg ? "Cambiar foto" : "Poner una foto"}</button>
        ${e.portadaImg && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral("portadaImg")}>${IC.borrar} Quitar</button>`}
      </div>
      <${Color} etiqueta="Color de la cubierta y la portada" valor=${e.colorCubierta} onCambio=${(v) => cambiar(p => ({ ...p, colorCubierta: v }), "colorCubierta")}/>
      ${colorTitulo}
      <p class="lt-nota">La portada se pega por fuera de la cubierta izquierda, al lado del lomo: es lo que se ve con la tarjeta cerrada.</p>
    </div>`;
  if (sel === "forroIzq") return html`
    <div class="lt-sec">
      <h3>Forro izquierdo (B3) · título</h3>
      ${titulo}
      <${Color} etiqueta="Color de los forros" valor=${e.colorBase} onCambio=${(v) => cambiar(p => ({ ...p, colorBase: v }), "colorBase")}/>
      ${colorTitulo}
      <p class="lt-nota">La zona amarilla «PISO 1» (solo en el PDF) marca dónde se pega la base de C1.</p>
    </div>`;
  if (sel === "forroDer") return html`
    <div class="lt-sec">
      <h3>Forro derecho (B4) · texto</h3>
      <label class="lt-campo"><span>Texto</span>
        <textarea class="lt-txt" rows="5" ref=${(el) => { campos.current["g:texto"] = el; }} value=${e.texto} maxlength="600" placeholder="Una introducción, una pregunta o las fuentes" onInput=${(ev) => cambiar(p => ({ ...p, texto: ev.target.value }), "textoGeneral")}></textarea></label>
      <${Color} etiqueta="Color de los forros" valor=${e.colorBase} onCambio=${(v) => cambiar(p => ({ ...p, colorBase: v }), "colorBase")}/>
    </div>`;
  return null;
}

/* ---------- adaptador ---------- */

export default {
  id: "torre", nombre: "Torre del tiempo", nivel: "Avanzado",
  desc: "Una tarjeta de 15 × 15 cm que al abrirse levanta una torre de cajas con ventana: en cada piso, dos hechos. De 2 a 4 pisos (4, 6 u 8 hechos), cada ventana con su forma.",
  piezasTxt: "Cubierta, lomo, forros, portada, pisos y tarjetas · carta",
  tituloDefecto: "Torre del tiempo",
  comoFunciona: "Cada piso es una tira de cartulina que se dobla como un tubo y se parte en dos celdas unidas por una bisagra. Al abrir la tarjeta, las celdas giran sobre la bisagra y los pisos se levantan uno sobre otro. Por la ventana de cada celda se ve el hecho pegado por dentro. Se lee de abajo hacia arriba y de izquierda a derecha.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => [e.portadaImg],

  claveGeo: (e) => e.pisos + "|" + JSON.stringify(e.fichas.slice(0, 2 * e.pisos).map(f => f.forma)),
  construir: (e) => G.construir(e.pisos, e.fichas.slice(0, 2 * e.pisos).map(f => f.forma)),
  nHechos: (e) => 2 * e.pisos,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Hecho " + (i + 1) + " · " + geo.hechos[i].id,

  piezas(geo, e) {
    return [
      { id: "portada", nombre: "Portada", caja: { x0: 0, y0: 0, w: A.PORTADA.w, h: A.PORTADA.h } },
      { id: "forroIzq", nombre: "B3 · título", caja: { x0: 0, y0: 0, w: A.FORRO, h: A.FORRO } },
      { id: "forroDer", nombre: "B4 · texto", caja: { x0: 0, y0: 0, w: A.FORRO, h: A.FORRO } },
      ...geo.hechos.map((h, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: { x0: 0, y0: 0, w: h.a, h: h.a }, aviso: h.excede }))
    ];
  },
  cajaGrande(geo, sel) {
    if (sel === "portada") return { x0: -3, y0: -3, w: A.PORTADA.w + 6, h: A.PORTADA.h + 6 };
    if (sel === "forroIzq" || sel === "forroDer") return { x0: -3, y0: -3, w: A.FORRO + 6, h: A.FORRO + 6 };
    const a = geo.hechos[sel].a;
    return { x0: -3, y0: -3, w: a + 6, h: a + 6 };
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "portada") A.pintarPortada(ctx, geo, e, imgs, m);
    else if (sel === "forroIzq") A.pintarForro(ctx, geo, -1, e, imgs, m);
    else if (sel === "forroDer") A.pintarForro(ctx, geo, 1, e, imgs, m);
    else A.pintarFrente(ctx, geo, sel, e, imgs, modo);
  },
  zonas(geo, sel, e) {
    if (sel === "portada") { const z = A.zonasPortada(e); return [{ k: "g:titulo", rect: z.titulo, titulo: "Título" }, { k: "foto:portadaImg", rect: z.foto, titulo: "Foto de la portada" }]; }
    if (sel === "forroIzq") return [{ k: "g:titulo", rect: A.ZONA_TITULO, titulo: "Título" }];
    if (sel === "forroDer") return [{ k: "g:texto", rect: A.ZONA_TEXTO, titulo: "Texto" }];
    const z = A.zonasFrente(geo, sel), o = [{ k: "imagen", poly: z.ventana, titulo: "Lo que se ve por la ventana: foto o texto" }];
    if (z.fecha) o.push({ k: "fecha", rect: z.fecha, titulo: "Fecha" });
    if (z.titulo) o.push({ k: "titulo", rect: z.titulo, titulo: "Título" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "Así se ve la celda por fuera: toca la ventana, la fecha o el título para editarlos · suelta o pega (Ctrl+V) una foto · línea naranja: 10 mm de marco"
    : sel === "portada" ? "Toca el título o el espacio de la foto" : "Toca la zona verde para escribir"),
  PanelPieza,

  forma: {
    titulo: "Forma de la ventana",
    lista: G.FORMAS,
    defecto: FORMA0,
    mini: (e, i, forma) => G.ventanaDe(50, { ...forma, escala: 1, dx: 0, dy: 0 }),
    escala: [0.3, 1.2], dy: [-15, 15], dx: [-15, 15],
    aviso: (geo, i) => ({ excede: geo.hechos[i].excede }),
    textoExcede: "La ventana deja menos de 10 mm de marco: el panel queda débil y se puede romper al doblarlo.",
    nota: "Solo cambia la ventana: los dobleces, las pestañas, el corte del centro y la bisagra no se tocan. La línea punteada naranja marca el espacio máximo (10 mm de marco).",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Pisos de la torre",
    opciones: [[2, "2 · 4 hechos"], [3, "3 · 6 hechos"], [4, "4 · 8 hechos"]],
    get: (e) => e.pisos, set: (p, v) => ({ ...p, pisos: v, n: 2 * v }),
    nota: (geo) => "Cajas de " + geo.L.map(n => n.lado).join(", ") + " mm de lado y 15 mm de fondo. " + (geo.pisos === 4 ? "Con 4 pisos los brazos se abren a 65° para que la torre quepa cerrada." : "Cerrada, la torre cabe en la tarjeta de 15 × 15 cm.")
  },
  PanelGeneral: null,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => geo.pisos + " pisos · " + geo.N + " hechos · tarjeta de 15 × 15 cm",
  avisoPDF: (geo) => { const p = geo.hechos.filter(h => h.excede); return p.length ? { titulo: "Hay ventanas sin marco suficiente", mensaje: "Las ventanas de los hechos " + p.map(h => h.i + 1).join(", ") + " dejan menos de 10 mm de marco: el panel puede romperse al doblarlo. ¿Descargar de todos modos?" } : null; }
};
