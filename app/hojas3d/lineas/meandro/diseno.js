// diseno.js — adaptador del «Libro meandro del tiempo» para el editor de Líneas
// de Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261221";
import * as A from "./arte.js?v=20261221";
import { VistaLibro } from "./vista3d.js?v=20261221";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Segmento, Panel3DApertura } from "../comun/ui.js?v=20261218";

const FORMA0 = { tipo: "marco", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS.map(f => f.id), TOTAL = G.N_MAX;
const limpiar = (f) => E.limpiarForma(f, IDS, "marco", { escala: [0.5, 1], mov: 0 });

const EJEMPLO = {
  titulo: "Historia de la escritura", subtitulo: "De la arcilla a la pantalla",
  sintesis: "Cada nueva forma de escribir hizo que más personas pudieran guardar y compartir lo que saben.",
  contraportada: "Un libro hecho con papel, cortes y dobleces.",
  fuentes: "",
  fichas: [
    ["3300 a. C.", "Tablillas de arcilla", "En Mesopotamia se marcan signos con una caña sobre arcilla húmeda para llevar cuentas."],
    ["3000 a. C.", "Papiro egipcio", "Con tallos de una planta del Nilo se hacen láminas livianas que se enrollan."],
    ["105", "El papel", "En China, Cai Lun mejora la forma de hacer papel con corteza, trapos y redes viejas."],
    ["1450", "Imprenta de Gutenberg", "Los tipos móviles de metal permiten imprimir muchas copias del mismo libro."],
    ["1868", "Máquina de escribir", "Se patenta la máquina que hizo popular el teclado que todavía usamos."],
    ["1971", "Libro electrónico", "Michael Hart digitaliza un texto y empieza el Proyecto Gutenberg."]
  ]
};
const TEXTOS = { titulo: 120, subtitulo: 160, sintesis: 600, etiquetaSintesis: 30, nombre: 100, fuentes: 600, contraportada: 400 };

const parN = (v) => { const n = Math.round(E.numero(v, 6, G.N_MIN, G.N_MAX)); return n % 2 ? n + 1 : n; };

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "meandro",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    subtitulo: blanco ? "" : EJEMPLO.subtitulo, sintesis: blanco ? "" : EJEMPLO.sintesis, etiquetaSintesis: "Síntesis",
    nombre: "", fuentes: "", contraportada: blanco ? "" : EJEMPLO.contraportada,
    n: 6, tam: "bolsillo", orden: "imagen", bolsillos: true,
    colorHoja: "#fffaf0", colorTapas: "#7a3e2b", portadaImg: null,
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0).map(f => ({ ...f, pie: "" })),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id)), paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  const crudas = Array.isArray(o.fichas) ? o.fichas : [];
  const e = {
    diseno: "meandro", n: parN(o.n), tam: G.TAMANOS[o.tam] ? o.tam : "bolsillo", orden: o.orden === "texto" ? "texto" : "imagen", bolsillos: o.bolsillos !== false,
    colorHoja: E.hex(o.colorHoja, "#fffaf0"), colorTapas: E.hex(o.colorTapas, "#7a3e2b"),
    portadaImg: o.portadaImg && ids.has(String(o.portadaImg)) ? String(o.portadaImg) : null,
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0).map((f, i) => ({ ...f, pie: E.txt(crudas[i] && crudas[i].pie, 120) })), imagenes
  };
  for (const [k, max] of Object.entries(TEXTOS)) e[k] = E.txt(o[k] ?? (k === "etiquetaSintesis" ? "Síntesis" : ""), max);
  return e;
}
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, [...Object.keys(TEXTOS), "n", "tam", "orden", "bolsillos", "colorHoja", "colorTapas", "paleta", "sinColor", "instrucciones"], [e.portadaImg]);
  o.portadaImg = conFotos ? e.portadaImg : null;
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
    OCULTA = new VistaLibro(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 330), colores(e));
  v.setArmado(1); v.setApertura(Math.min(2.28, geo.ultima), false);
  v._general(true); v.orbita.az = -0.35; v.orbita.el = 0.75; v.orbita.dist *= 0.92;
  return v.lienzo(w, h);
}
const rotulo = (geo) => (v) => {
  const s = Math.round(v), N = geo.ultima;
  if (Math.abs(v - s) > 0.02) return "Pasando la página…";
  return s === 0 ? "Libro cerrado" : s === 1 ? "Guarda y página 1" : s === N ? "Página " + (2 * N - 2) + " y guarda" : "Páginas " + (2 * s - 2) + " y " + (2 * s - 1);
};
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaLibro} lienzos=${A.lienzos3D} colores=${colores} min=${0} max=${p.geo.ultima} inicial=${2} paso=${0.01}
  armarEn=${0} trasArmar=${(v) => v.animarApertura(2)} rotulo=${rotulo(p.geo)}
  extremos=${[{ icono: IC.libroCerrado, titulo: "Cerrar el libro" }, { icono: IC.libroAbierto, titulo: "Ir a la última doble página" }]}
  acciones=${[{ icono: IC.izq, texto: "Página", titulo: "Página anterior", fn: (v) => v.pasar(-1) }, { icono: IC.der, texto: "Página", titulo: "Página siguiente", fn: (v) => v.pasar(1) }]}
  ayuda="Arrastra una página hacia la izquierda o la derecha para pasarla · toca un hecho para leerlo · arrastra afuera para girar la vista · «Armar» muestra cómo se pliega la hoja"/>`;

/* ---------- paneles ---------- */

const Campo = ({ t, k, e, cambiar, campos, max, filas = 0, ph = "" }) => html`
  <label class="lt-campo"><span>${t}</span>
    ${filas ? html`<textarea class="lt-txt" rows=${filas} ref=${(el) => { campos.current["g:" + k] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}></textarea>`
      : html`<input class="lt-txt" ref=${(el) => { campos.current["g:" + k] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}/>`}</label>`;

function PanelPieza({ sel, e, geo, cambiar, campos, fotoGeneral, quitarFotoGeneral }) {
  const c = { e, cambiar, campos };
  const fotoPortada = html`
    <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
      <button class="lt-hb" onClick=${() => fotoGeneral("portadaImg")}>${IC.foto} ${e.portadaImg ? "Cambiar foto" : "Foto de portada"}</button>
      ${e.portadaImg && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral("portadaImg")}>${IC.borrar} Quitar</button>`}
    </div>`;
  if (sel === "tapa") return html`
    <div class="lt-sec"><h3>Tapa</h3>
      <${Campo} t="Título" k="titulo" max=${120} ph="Título del libro" ...${c}/>
      <${Campo} t="Texto de la contraportada" k="contraportada" max=${400} filas=${3} ph="¿De qué trata el libro?" ...${c}/>
      ${fotoPortada}
      <${Color} etiqueta="Color de la tapa" valor=${e.colorTapas} onCambio=${(v) => cambiar(p => ({ ...p, colorTapas: v }), "colorTapas")}/>
      <div class="lt-campo"><span>Cómo se une el libro a la tapa</span>
        <${Segmento} opciones=${[[true, "En bolsillos"], [false, "Pegado"]]} valor=${e.bolsillos} onCambio=${(v) => cambiar(p => ({ ...p, bolsillos: v }))}/></div>
      <p class="lt-nota">${e.bolsillos ? "En bolsillos, el libro se puede sacar. La solapa tapa parte de las guardas, así que el nombre y las fuentes van de lado, en la franja que queda a la vista." : "Pegado, las guardas quedan completas para el nombre y las fuentes."}</p>
    </div>`;
  if (sel === "inicio") return html`
    <div class="lt-sec"><h3>Guarda y página del título</h3>
      <${Campo} t="Nombre y curso (vacío: líneas para escribir a mano)" k="nombre" max=${100} ph="Nombre · Curso" ...${c}/>
      <${Campo} t="Título" k="titulo" max=${120} ...${c}/>
      <${Campo} t="Subtítulo" k="subtitulo" max=${160} filas=${2} ...${c}/>
      ${fotoPortada}
      <p class="lt-nota">Con foto de portada, la foto reemplaza el subtítulo.</p>
    </div>`;
  if (sel === "final") return html`
    <div class="lt-sec"><h3>Síntesis y fuentes</h3>
      <${Campo} t="Encabezado" k="etiquetaSintesis" max=${30} ph="Síntesis, Conclusión…" ...${c}/>
      <${Campo} t="Síntesis" k="sintesis" max=${600} filas=${5} ph="¿Qué une a estos hechos?" ...${c}/>
      <${Campo} t="Fuentes" k="fuentes" max=${600} filas=${3} ph="Libros, páginas web, entrevistas…" ...${c}/>
    </div>`;
  return html`
    <div class="lt-sec"><h3>La hoja plana</h3>
      <p class="lt-nota" style="margin:0;">Así se imprime: ${geo.hojas.length > 1 ? "son " + geo.hojas.length + " hojas que se pegan espalda con espalda" : "todo el libro sale de una sola hoja"}. Rojo grueso: cortes. Morado: valle. Azul: monte. Las filas de cabeza quedan derechas al plegar. Para editar una página, elígela en la lista.</p>
    </div>`;
}
function PanelHecho({ i, f, geo, campos, modFicha }) {
  return html`
    <div class="lt-sec"><h3>Pie de foto</h3>
      <input class="lt-txt" ref=${(el) => { campos.current.pie = el; }} value=${f.pie || ""} maxlength="120" placeholder="Qué se ve en la imagen, autor…" onInput=${(ev) => modFicha(i, { pie: ev.target.value }, "pie" + i)}/>
      <p class="lt-nota">Este hecho ocupa las páginas ${2 * i + 2} y ${2 * i + 3}: ${geo.orden === "texto" ? "el texto a la izquierda y la imagen a la derecha" : "la imagen a la izquierda y el texto a la derecha"}.</p>
    </div>`;
}
function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <div class="lt-campo"><span>Tamaño de la página</span>
      <${Segmento} opciones=${Object.entries(G.TAMANOS).map(([id, t]) => [id, t.nombre])} valor=${e.tam} onCambio=${set("tam")}/></div>
    <p class="lt-nota">${(G.TAMANOS[e.tam].W / 10).toString().replace(".", ",")} × ${(G.TAMANOS[e.tam].H / 10).toString().replace(".", ",")} cm por página. Los tamaños grandes usan más hojas, que se pegan espalda con espalda.</p>
    <div class="lt-campo"><span>Orden de cada doble página</span>
      <${Segmento} opciones=${[["imagen", "Imagen · texto"], ["texto", "Texto · imagen"]]} valor=${e.orden} onCambio=${set("orden")}/></div>
    <${Color} etiqueta="Color de las páginas" valor=${e.colorHoja} onCambio=${set("colorHoja")}/>
    <${Color} etiqueta="Color de la tapa" valor=${e.colorTapas} onCambio=${set("colorTapas")}/>`;
}

/* ---------- piezas ---------- */

const esHoja = (id) => typeof id === "string" && id.startsWith("hoja");
const doble = (geo, sel) => (sel === "inicio" ? 0 : sel === "final" ? geo.caras - 2 : typeof sel === "number" ? 2 * sel + 2 : null);
function cajaDePieza(geo, sel) {
  if (esHoja(sel)) { const h = geo.hojas[+sel.slice(4)] || geo.hojas[0]; return { x0: 0, y0: 0, w: h.w, h: h.h }; }
  if (sel === "tapa") return { x0: 0, y0: 0, w: geo.tapa.w, h: geo.tapa.h };
  return { x0: 0, y0: 0, w: 2 * geo.W, h: geo.H };
}
const CLAVES = {
  nombre: ["g:nombre", "Nombre y curso"], subtitulo: ["g:subtitulo", "Subtítulo"], sintesis: ["g:sintesis", "Síntesis"], fuentes: ["g:fuentes", "Fuentes"],
  imagen: ["imagen", "Foto o dibujo"], pie: ["pie", "Pie de foto"], fecha: ["fecha", "Fecha"], texto: ["texto", "Texto"]
};

export default {
  id: "meandro", nombre: "Libro meandro del tiempo", nivel: "Intermedio",
  desc: "Un librito de verdad hecho con papel, unos cortes en zigzag y un plegado en acordeón. Cada hecho ocupa una doble página: imagen y texto. Elige de 2 a 14 hechos y tres tamaños de página; si hace falta, une varias hojas.",
  piezasTxt: "1 a 8 hojas y una tapa · carta",
  tituloDefecto: "Libro del tiempo",
  notaTexto: "(se imprime en la página del texto)",
  comoFunciona: "La hoja se corta en zigzag y se pliega en acordeón: los dobleces en valle forman el lomo y los dobleces en monte forman el canto. Para más hechos o páginas más grandes se usan varias hojas: se pega la espalda de la última cara de una con la espalda de la primera de la siguiente. Las dos guardas se unen a la tapa.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => [e.portadaImg],

  claveGeo: (e) => JSON.stringify([e.n, e.tam, e.orden, e.bolsillos, e.fichas.slice(0, e.n).map(f => f.forma)]),
  construir: (e) => G.construir({ ...e, formas: e.fichas.slice(0, e.n).map(f => f.forma) }),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Páginas " + (2 * i + 2) + " y " + (2 * i + 3),

  piezas: (geo, e) => [
    { id: "tapa", nombre: "Tapa", caja: cajaDePieza(geo, "tapa") },
    { id: "inicio", nombre: "Título", caja: cajaDePieza(geo, "inicio") },
    ...Array.from({ length: geo.N }, (_, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: cajaDePieza(geo, i) })),
    { id: "final", nombre: "Síntesis y fuentes", caja: cajaDePieza(geo, "final") },
    ...geo.hojas.map((h, j) => ({ id: "hoja" + j, nombre: "Hoja plana" + (geo.hojas.length > 1 ? " " + (j + 1) : ""), caja: cajaDePieza(geo, "hoja" + j) }))
  ],
  cajaGrande(geo, sel) { const c = cajaDePieza(geo, sel); return { x0: -3, y0: -3, w: c.w + 6, h: c.h + 6 }; },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (esHoja(sel)) A.pintarHoja(ctx, geo, Math.min(+sel.slice(4), geo.hojas.length - 1), e, imgs, m);
    else if (sel === "tapa") A.pintarTapa(ctx, geo, e, imgs, m);
    else A.pintarDoble(ctx, geo, doble(geo, sel), e, imgs, m);
  },
  zonas(geo, sel, e) {
    if (esHoja(sel)) return [];
    if (sel === "tapa") {
      const z = A.zonasTapa(geo, !!e.portadaImg), o = [{ k: "g:contraportada", rect: z.contraportada, titulo: "Contraportada" }, { k: "g:titulo", rect: z.titulo, titulo: "Título" }];
      if (e.portadaImg) o.push({ k: "foto:portadaImg", rect: z.foto, titulo: "Foto de portada" });
      return o;
    }
    const izq = doble(geo, sel), o = [];
    [izq, izq + 1].forEach((c, j) => {
      const { rol, hecho } = geo.paginas[c];
      for (const [id, r] of Object.entries(A.zonasCara(geo, c))) {
        const [k, titulo] = id === "titulo" ? (rol === "titulo" ? ["g:titulo", "Título"] : ["titulo", "Título del hecho"]) : id === "subtitulo" && e.portadaImg ? ["foto:portadaImg", "Foto de portada"] : CLAVES[id];
        if (id === "imagen") o.push({ k, poly: geo.marcos[hecho].map(([x, y]) => [x + j * geo.W, y]), titulo });
        else o.push({ k, rect: { ...r, x: r.x + j * geo.W }, titulo });
      }
    });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "La doble página del hecho · toca la fecha, el título, el texto o la imagen para editarlos · suelta o pega (Ctrl+V) una foto"
    : sel === "tapa" ? "La tapa por fuera: solapa, contraportada, lomo, portada y solapa" : esHoja(sel) ? "La plantilla como se imprime. Elige una página en la lista para editarla" : "Toca un texto para escribirlo"),
  PanelPieza, PanelHecho,

  forma: {
    titulo: "Forma de la imagen", lista: G.FORMAS, defecto: FORMA0,
    mini: (e, i, forma) => G.marcoImagen({ ...forma, escala: 1 }, 48, 62),
    escala: [0.5, 1], dx: null, dy: null, aviso: () => ({}), textoExcede: "", textoSueltas: "",
    nota: "Cualquier forma sirve: se escala y se centra dentro de la zona de la imagen. La página no cambia de forma, porque sus bordes son dobleces.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de hechos",
    opciones: Array.from({ length: G.N_MAX / 2 }, (_, i) => [2 * i + 2, String(2 * i + 2)]),
    get: (e) => e.n, set: (p, v) => ({ ...p, n: parN(v) }),
    nota: (geo) => geo.caras + " caras en " + (geo.hojas.length === 1 ? "una sola hoja" : geo.hojas.length + " hojas unidas") + ". Los hechos van de dos en dos para que el acordeón cierre con todas las páginas derechas."
  },
  PanelGeneral, Panel3D, foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: A.hojasImprimir,
  infoHojas: (geo) => "Páginas de " + geo.W / 10 + " × " + geo.H / 10 + " cm · lomo de " + Math.round(geo.tapa.lomo) + " mm",
  avisoPDF: () => null
};
