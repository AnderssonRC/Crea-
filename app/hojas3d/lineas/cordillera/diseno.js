// diseno.js — adaptador de la «Cordillera del tiempo» para el editor de
// Líneas de Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas,
// paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaCordillera } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Segmento, Panel3DApertura } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";

const FORMA0 = { tipo: "tarjeta", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS.map(f => f.id);
const TOTAL = G.N_MAX;
const limpiar = (f) => E.limpiarForma(f, IDS, "tarjeta", { escala: [0.4, 1], mov: 30 });

const EJEMPLO = {
  titulo: "Así viajamos",
  texto: "Nueve inventos que cambiaron la forma de movernos por el mundo. Se leen de atrás hacia adelante y de izquierda a derecha.",
  fichas: [
    ["3500 a. C.", "La rueda", "En Mesopotamia, la rueda ayuda a mover carretas y a hacer vasijas."],
    ["1807", "Barco de vapor", "Robert Fulton navega por el río Hudson con un barco movido por vapor."],
    ["1825", "Ferrocarril", "En Inglaterra empieza a funcionar el primer tren de pasajeros con locomotora."],
    ["1885", "Automóvil", "Karl Benz construye un vehículo con motor de gasolina."],
    ["1903", "Avión", "Los hermanos Wright vuelan por primera vez en un avión con motor."],
    ["1957", "Satélite", "El Sputnik 1 da vueltas alrededor de la Tierra."],
    ["1964", "Tren bala", "Japón inaugura un tren que viaja a más de 200 km/h."],
    ["1969", "Viaje a la Luna", "Dos astronautas caminan por primera vez sobre la Luna."],
    ["Hoy", "¿Y tú?", "¿Cómo viajas tú cada día? ¿Cómo viajaremos mañana?"]
  ]
};

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "cordillera",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    texto: blanco ? "" : EJEMPLO.texto,
    interior: "texto", interiorImg: null,
    n: 9,
    colorBase: "#f6efe4", colorCubierta: "#3d5a6c", colorTitulo: "", portadaImg: null,
    colorT: "#8fb9a8", colorM: "#5f8a8b", colorD: "#b8d4c2",
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id));
  const paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  const img = (v) => (v && ids.has(String(v)) ? String(v) : null);
  return {
    diseno: "cordillera",
    titulo: E.txt(o.titulo, 120), texto: E.txt(o.texto, 600),
    interior: o.interior === "imagen" ? "imagen" : "texto", interiorImg: img(o.interiorImg),
    n: Math.round(E.numero(o.n, 9, G.N_MIN, G.N_MAX)),
    colorBase: E.hex(o.colorBase, "#f6efe4"), colorCubierta: E.hex(o.colorCubierta, "#3d5a6c"), colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    portadaImg: img(o.portadaImg),
    colorT: E.hex(o.colorT, "#8fb9a8"), colorM: E.hex(o.colorM, "#5f8a8b"), colorD: E.hex(o.colorD, "#b8d4c2"),
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0), imagenes
  };
}
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, ["titulo", "texto", "interior", "n", "colorBase", "colorCubierta", "colorTitulo", "colorT", "colorM", "colorD", "paleta", "sinColor", "instrucciones"], [e.portadaImg, e.interiorImg]);
  o.portadaImg = conFotos ? e.portadaImg : null;
  o.interiorImg = conFotos ? e.interiorImg : null;
  return o;
}

/* ---------- 3D ---------- */

const colores = (e) => ({ cubierta: e.colorCubierta, tiendas: A.coloresTiendas(e) });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaCordillera(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.22; v.orbita.el = 0.42; v.orbita.dist = 520; v.orbita.objetivo.set(0, 45, 5);
  v.setArmado(1); v.setApertura(G.AP_INICIAL, false);
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaCordillera} lienzos=${A.lienzos3D} colores=${colores} min=${G.AP_MIN} max=${180} inicial=${G.AP_INICIAL}
  ayuda="Arrastra la mitad de atrás hacia arriba o hacia abajo para cerrar o abrir · toca una tarjeta para acercarte · arrastra afuera para girar"/>`;

/* ---------- paneles ---------- */

function PanelPieza({ sel, e, cambiar, campos, fotoGeneral, quitarFotoGeneral }) {
  const colorTitulo = (fondo) => html`
    <div class="lt-fila" style="margin-top:8px;">
      <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(fondo)} onCambio=${(v) => cambiar(p => ({ ...p, colorTitulo: v }), "colorTitulo")}/>
      ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
    </div>`;
  const titulo = html`<label class="lt-campo"><span>Título de la línea de tiempo</span>
    <input class="lt-txt" ref=${(el) => { campos.current["g:titulo"] = el; }} value=${e.titulo} maxlength="120" placeholder="Va en B1 y en la portada" onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/></label>`;
  const fotoBotones = (campo) => html`
    <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
      <button class="lt-hb" onClick=${() => fotoGeneral(campo)}>${IC.foto} ${e[campo] ? "Cambiar foto" : "Poner una foto"}</button>
      ${e[campo] && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral(campo)}>${IC.borrar} Quitar</button>`}
    </div>`;
  if (sel === "b1") return html`
    <div class="lt-sec">
      <h3>Mitad delantera (B1) · título</h3>
      ${titulo}
      <${Color} etiqueta="Color de las mitades" valor=${e.colorBase} onCambio=${(v) => cambiar(p => ({ ...p, colorBase: v }), "colorBase")}/>
      ${colorTitulo(e.colorBase)}
      <p class="lt-nota">Las zonas amarillas del PDF marcan dónde se pegan las solapas de M y D.</p>
    </div>`;
  if (sel === "b2") return html`
    <div class="lt-sec">
      <h3>Mitad trasera (B2) · interior</h3>
      <div class="lt-campo"><span>Arriba, en el interior</span>
        <${Segmento} opciones=${[["texto", "Texto"], ["imagen", "Imagen"]]} valor=${e.interior} onCambio=${(v) => cambiar(p => ({ ...p, interior: v }))}/></div>
      ${e.interior === "imagen" ? fotoBotones("interiorImg") : html`
        <label class="lt-campo"><span>Texto</span>
          <textarea class="lt-txt" rows="5" ref=${(el) => { campos.current["g:texto"] = el; }} value=${e.texto} maxlength="600" placeholder="Una introducción, una pregunta o las fuentes" onInput=${(ev) => cambiar(p => ({ ...p, texto: ev.target.value }), "textoGeneral")}></textarea></label>`}
      <${Color} etiqueta="Color de las mitades" valor=${e.colorBase} onCambio=${(v) => cambiar(p => ({ ...p, colorBase: v }), "colorBase")}/>
    </div>`;
  if (sel === "portada") return html`
    <div class="lt-sec">
      <h3>Portada (por fuera)</h3>
      ${titulo}
      ${fotoBotones("portadaImg")}
      <${Color} etiqueta="Color de la portada y del exterior" valor=${e.colorCubierta} onCambio=${(v) => cambiar(p => ({ ...p, colorCubierta: v }), "colorCubierta")}/>
      ${colorTitulo(e.colorCubierta)}
      <p class="lt-nota">La portada se pega por fuera de B2, con su borde de arriba junto al lomo: es lo que se ve con la tarjeta cerrada.</p>
    </div>`;
  return null;
}

function PanelGeneral({ e, cambiar }) {
  return html`
    <div class="lt-campo"><span>Colores de las tiendas</span>
      <div class="lt-fila" style="gap:14px;flex-wrap:wrap;">
        <${Color} etiqueta="T (atrás)" valor=${e.colorT} onCambio=${(v) => cambiar(p => ({ ...p, colorT: v }), "colorT")}/>
        <${Color} etiqueta="M (centro)" valor=${e.colorM} onCambio=${(v) => cambiar(p => ({ ...p, colorM: v }), "colorM")}/>
        <${Color} etiqueta="D (adelante)" valor=${e.colorD} onCambio=${(v) => cambiar(p => ({ ...p, colorD: v }), "colorD")}/>
      </div></div>`;
}

/* ---------- adaptador ---------- */

export default {
  id: "cordillera", nombre: "Cordillera del tiempo", nivel: "Avanzado",
  desc: "Una tarjeta de 20 × 15 cm que, al abrirla a medias, levanta tres tiendas plegadas como montañas con hasta 9 tarjetas en tres filas. Cada tarjeta con su forma.",
  piezasTxt: "Dos mitades, lomo, portada, tres tiendas y tarjetas · carta",
  tituloDefecto: "Cordillera del tiempo",
  comoFunciona: "Tres tiendas plegadas (T atrás, M sobre el lomo y D adelante) se pegan a las dos mitades de la tarjeta. Al abrirla a medias, el centro de cada tienda se hunde y sus lados se levantan como montañas que sostienen las tarjetas. Se lee de atrás hacia adelante y de izquierda a derecha. Abierta del todo, todo queda plano.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => [e.portadaImg, e.interiorImg],

  claveGeo: (e) => e.n + "|" + JSON.stringify(e.fichas.slice(0, e.n).map(f => f.forma)),
  construir: (e) => G.construir(e.n, e.fichas.slice(0, e.n).map(f => f.forma)),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Hecho " + (i + 1) + " · " + geo.hechos[i].nombre,

  piezas(geo, e) {
    return [
      { id: "b1", nombre: "B1 · título", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "b2", nombre: "B2 · interior", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "portada", nombre: "Portada", caja: { x0: 0, y0: 0, w: A.PORTADA.w, h: A.PORTADA.h } },
      ...geo.hechos.map((h, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: { x0: 0, y0: 0, w: G.TARJ.w, h: G.TARJ.h }, aviso: !!(h.excede || h.sueltas) }))
    ];
  },
  cajaGrande(geo, sel) {
    if (sel === "b1" || sel === "b2") return { x0: -3, y0: -3, w: G.MITAD.w + 6, h: G.MITAD.h + 6 };
    if (sel === "portada") return { x0: -3, y0: -3, w: A.PORTADA.w + 6, h: A.PORTADA.h + 6 };
    return { x0: -3, y0: -3, w: G.TARJ.w + 6, h: G.TARJ.h + 6 };
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "b1") A.pintarB1(ctx, geo, e, imgs, m);
    else if (sel === "b2") A.pintarB2(ctx, geo, e, imgs, m);
    else if (sel === "portada") A.pintarPortada(ctx, geo, e, imgs, m);
    else A.pintarTarjeta(ctx, geo, sel, e, imgs, modo);
  },
  zonas(geo, sel, e) {
    if (sel === "b1") return [{ k: "g:titulo", rect: A.ZONA_TITULO, titulo: "Título" }];
    if (sel === "b2") return [{ k: e.interior === "imagen" ? "foto:interiorImg" : "g:texto", rect: A.ZONA_TEXTO, titulo: e.interior === "imagen" ? "Imagen interior" : "Texto" }];
    if (sel === "portada") { const z = A.zonasPortada(e); return [{ k: "g:titulo", rect: z.titulo, titulo: "Título" }, { k: "foto:portadaImg", rect: z.foto, titulo: "Foto de la portada" }]; }
    const z = A.zonasTarjeta(geo, sel), o = [{ k: "imagen", poly: z.forma, titulo: "Foto o texto" }];
    if (z.fecha) o.push({ k: "fecha", rect: z.fecha, titulo: "Fecha" });
    if (z.titulo) o.push({ k: "titulo", rect: z.titulo, titulo: "Título" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "Toca la fecha, la foto o el título para editarlos · suelta o pega (Ctrl+V) una foto · verde claro: el pie que se pega a la tienda · naranja: tamaño máximo (52 × 56 mm)"
    : "Toca la zona verde para escribir o poner la imagen"),
  PanelPieza,

  forma: {
    titulo: "Forma de la tarjeta",
    lista: G.FORMAS,
    defecto: FORMA0,
    mini: (e, i, forma) => G.formaDe({ ...forma, escala: 1, dy: 0 }),
    escala: [0.5, 1], dy: [-20, 20], dx: null,
    aviso: (geo, i) => ({ excede: geo.hechos[i].excede, sueltas: geo.hechos[i].sueltas }),
    textoExcede: "La forma se sale del cuadro de 52 × 56 mm: se recorta en el borde (con tarjetas más grandes, las de atrás atravesarían la base).",
    textoSueltas: "Una parte de la forma quedó separada del pie: no se recorta. Muévela o agrándala.",
    nota: "La tarjeta se une a su pie (la parte que se pega a la tienda) con un puente. Las tiendas no cambian.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de hechos", min: G.N_MIN, max: G.N_MAX, fmt: (v) => v + " hechos",
    get: (e) => e.n, set: (p, v) => ({ ...p, n: v }),
    nota: (geo) => (geo.N < 9 ? "Con menos de 9 hechos se dejan sitios vacíos; las tres tiendas siempre se conservan." : "Tres filas de tres tarjetas: T atrás, M en el centro y D adelante.")
  },
  PanelGeneral,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => geo.N + " tarjetas de 52 × 56 mm · tarjeta cerrada de 20 × 15 cm",
  avisoPDF: (geo) => { const p = geo.hechos.filter(h => h.sueltas); return p.length ? { titulo: "Hay tarjetas con partes sueltas", mensaje: "En los hechos " + p.map(h => h.i + 1).join(", ") + " una parte de la forma quedó separada del pie y no se imprimirá. ¿Descargar de todos modos?" } : null; }
};
