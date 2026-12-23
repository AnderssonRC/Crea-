// diseno.js — adaptador de la «Cascada del tiempo» para el editor de Líneas de
// Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaCascada } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Segmento, Panel3DApertura, num } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";

const FORMA0 = { tipo: "rectangulo", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS_FICHA.map(f => f.id);
const TOTAL = 6;
const TIPOS = A.TIPOS_REVERSO.map(t => t[0]);
const limpiar = (f) => E.limpiarForma(f, IDS, "rectangulo", { escala: [0.6, 1], mov: 0 });

const EJEMPLO = {
  titulo: "Historia de la escritura",
  subtitulo: "Hala la lengüeta: cada ficha cae y deja ver la siguiente",
  mensaje: "Escribir es hablar con quien vendrá después. ¿Qué escribirías tú?",
  fichas: [
    ["3200 a. C.", "Escritura cuneiforme", "En Mesopotamia se escribe con cuñas sobre tablillas de barro."],
    ["105", "El papel", "En China, Cai Lun mezcla corteza, trapos y agua para hacer hojas."],
    ["1450", "La imprenta", "Gutenberg imprime con letras de metal que se pueden mover y volver a usar."],
    ["1868", "Máquina de escribir", "Christopher Sholes patenta una máquina de escribir; años después crea el teclado QWERTY."],
    ["1971", "Correo electrónico", "Ray Tomlinson envía un mensaje entre dos computadoras y usa la @."],
    ["Hoy", "Mensajes al instante", "Escribimos con los dedos, con la voz y hasta con emojis."]
  ],
  reversos: [
    ["pregunta", "¿Con qué escribirías tú si no tuvieras papel?"],
    ["dato", "Antes del papel se escribía en seda, bambú, papiro y pergamino."],
    ["dato", "La Biblia de Gutenberg tardó unos dos años en imprimirse: unas 180 copias."],
    ["pregunta", "¿Por qué crees que las letras del teclado no van en orden alfabético?"],
    ["dato", "La @ ya se usaba siglos antes en el comercio, para medir y contar."],
    ["pregunta", "¿Cómo crees que escribiremos dentro de 50 años?"]
  ]
};

const reversoVacio = () => ({ tipo: "pregunta", texto: "" });
function limpiarReverso(r) {
  r = r && typeof r === "object" ? r : {};
  return { tipo: TIPOS.includes(r.tipo) ? r.tipo : "pregunta", texto: E.txt(r.texto, 400) };
}

function nuevo({ blanco = false, previo = null } = {}) {
  const fichas = E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0).map((f, i) => ({
    ...f, centro: blanco ? "imagen" : "texto",
    reverso: blanco ? reversoVacio() : { tipo: EJEMPLO.reversos[i][0], texto: EJEMPLO.reversos[i][1] }
  }));
  return {
    diseno: "cascada",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    subtitulo: blanco ? "" : EJEMPLO.subtitulo,
    mensaje: blanco ? "" : EJEMPLO.mensaje,
    n: 4,
    colorBase: "#f6efe4", colorBanda: "#2f5d62", colorTira: "#e8b04a", colorTitulo: "",
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas,
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id));
  const paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  const lista = Array.isArray(o.fichas) ? o.fichas : [];
  return {
    diseno: "cascada",
    titulo: E.txt(o.titulo, 120), subtitulo: E.txt(o.subtitulo, 160), mensaje: E.txt(o.mensaje, 200),
    n: G.CANTIDADES.includes(+o.n) ? +o.n : 4,
    colorBase: E.hex(o.colorBase, "#f6efe4"), colorBanda: E.hex(o.colorBanda, "#2f5d62"), colorTira: E.hex(o.colorTira, "#e8b04a"),
    colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0).map((f, i) => ({ ...f, reverso: limpiarReverso(lista[i] && lista[i].reverso) })),
    imagenes
  };
}
function serializar(e, conFotos) {
  return E.serializarComun(e, conFotos, ["titulo", "subtitulo", "mensaje", "n", "colorBase", "colorBanda", "colorTira", "colorTitulo", "paleta", "sinColor", "instrucciones"]);
}

/* ---------- 3D ---------- */

const colores = (e) => ({ cubierta: e.colorBanda });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaCascada(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.42; v.orbita.el = 0.2; v.orbita.dist = 455; v.orbita.objetivo.set(0, geo.alto / 2 + 2, 0);
  v.setArmado(1); v.setApertura(15, false);
  return v.lienzo(w, h);
}
function trasArmar(v) {
  v.animarApertura(v.recorrido, 3400);
  setTimeout(() => { if (v.r.domElement.isConnected && v.geo) v.animarApertura(0, 1800); }, 5200);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaCascada} lienzos=${A.lienzos3D} colores=${colores} min=${0} max=${p.geo.recorrido} inicial=${0}
  paso=${0.5} armarEn=${0} trasArmar=${trasArmar} rotulo=${(v) => "Lengüeta halada " + num(v) + " de " + p.geo.recorrido + " mm"}
  extremos=${[{ icono: IC.reiniciar, titulo: "Reiniciar: subir todas las fichas" }, { icono: IC.halar, titulo: "Halar hasta el final" }]}
  acciones=${[{ icono: IC.der, texto: "Siguiente", titulo: "Halar hasta la próxima ficha", fn: (v) => v.siguiente() }]}
  ayuda="Arrastra la lengüeta hacia abajo o usa «Siguiente» · toca una ficha caída para leer su reverso · a la derecha, las fechas de las fichas que siguen"/>`;

/* ---------- paneles ---------- */

function PanelPieza({ sel, e, cambiar, campos }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  const campo = (k, etiqueta, max, ph, ref, filas = 0) => html`<label class="lt-campo"><span>${etiqueta}</span>
    ${filas ? html`<textarea class="lt-txt" rows=${filas} ref=${(el) => { campos.current[ref] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}></textarea>`
      : html`<input class="lt-txt" ref=${(el) => { campos.current[ref] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}/>`}</label>`;
  if (sel === "base") return html`
    <div class="lt-sec">
      <h3>Base (B) · título</h3>
      ${campo("titulo", "Título de la línea de tiempo", 120, "Va arriba, donde caen las fichas", "g:titulo")}
      ${campo("subtitulo", "Subtítulo", 160, "Una frase o una instrucción", "g:subtitulo", 2)}
      <${Color} etiqueta="Color de la base" valor=${e.colorBase} onCambio=${set("colorBase")}/>
      <${Color} etiqueta="Color de la banda" valor=${e.colorBanda} onCambio=${set("colorBanda")}/>
      <div class="lt-fila" style="margin-top:8px;">
        <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(e.colorBase)} onCambio=${set("colorTitulo")}/>
        ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
      </div>
      <p class="lt-nota">El título se ve al empezar. Al halar la lengüeta, cada ficha cae boca abajo sobre él y lo va tapando con los reversos.</p>
    </div>`;
  if (sel === "tira") return html`
    <div class="lt-sec">
      <h3>Tira (T1) · mensaje final</h3>
      ${campo("mensaje", "Mensaje final", 200, "Aparece cuando ya cayeron todas las fichas", "g:mensaje", 3)}
      <${Color} etiqueta="Color de la tira y la lengüeta" valor=${e.colorTira} onCambio=${set("colorTira")}/>
      <p class="lt-nota">El mensaje está impreso en la tira, tapado por las fichas. Solo se ve al final, cuando la lengüeta se haló del todo.</p>
    </div>`;
  return null;
}

/** Reverso de la ficha: pregunta, dato o fuente. */
function PanelHecho({ i, f, modFicha, cortarGrupo, campos }) {
  const rv = f.reverso || reversoVacio();
  return html`
    <div class="lt-sec">
      <h3>Reverso (se lee cuando la ficha cae)</h3>
      <div class="lt-campo"><span>Tipo</span>
        <${Segmento} opciones=${A.TIPOS_REVERSO} valor=${rv.tipo} onCambio=${(v) => { cortarGrupo(); modFicha(i, { reverso: { ...rv, tipo: v } }); }}/></div>
      <label class="lt-campo"><span>${rv.tipo === "pregunta" ? "Pregunta" : rv.tipo === "dato" ? "Dato curioso" : "Fuente"}</span>
        <textarea class="lt-txt" rows="3" ref=${(el) => { if (campos) campos.current["g:reverso"] = el; }} value=${rv.texto} maxlength="400"
          placeholder=${rv.tipo === "pregunta" ? "¿Qué te gustaría preguntar sobre este hecho?" : rv.tipo === "dato" ? "Algo sorprendente sobre este hecho" : "Libro, página o sitio de donde sale el dato"}
          onInput=${(ev) => modFicha(i, { reverso: { ...rv, texto: ev.target.value } }, "reverso" + i)}></textarea></label>
      <p class="lt-nota">El reverso se imprime aparte (pieza R${i + 1}) y se pega detrás de la ficha. Va al revés a propósito: al caer, la ficha queda con su borde de arriba abajo y el reverso se lee derecho.</p>
    </div>`;
}

function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <${Color} etiqueta="Color de la tira y la lengüeta" valor=${e.colorTira} onCambio=${set("colorTira")}/>
    <${Color} etiqueta="Color de la banda" valor=${e.colorBanda} onCambio=${set("colorBanda")}/>
    <${Color} etiqueta="Color de la base" valor=${e.colorBase} onCambio=${set("colorBase")}/>`;
}

/* ---------- pieza del hecho: frente + reverso ---------- */

const REV_X = G.FICHA.w + 8;

/* ---------- adaptador ---------- */

export default {
  id: "cascada", nombre: "Cascada del tiempo", nivel: "Intermedio",
  desc: "Una tarjeta de 13 cm de ancho con fichas en cascada: al halar la lengüeta, la ficha de encima se voltea y cae boca abajo sobre el título, y aparece la siguiente. Cada ficha tiene reverso (pregunta, dato o fuente) y al final aparece un mensaje. De 3 a 6 fichas.",
  piezasTxt: "Base, banda, tira, lengüeta, fichas y reversos · carta",
  tituloDefecto: "Cascada del tiempo",
  comoFunciona: "Una tira pasa bajo una banda fija, da la vuelta sobre su borde de arriba y baja por delante con las fichas pegadas por su borde superior, una sobre otra. Al halar la lengüeta hacia abajo, la parte de adelante sube: cada 10 mm, la ficha de encima llega al borde de la banda, se voltea y cae boca abajo sobre el título, y se ve la siguiente. Cuando caen todas, aparece el mensaje impreso en la tira.",

  nuevo, deserializar, serializar,
  imagenesEstado: () => [],

  claveGeo: (e) => e.n + "|" + JSON.stringify(e.fichas.slice(0, e.n).map(f => f.forma)),
  construir: (e) => G.construir(e.n, e.fichas.slice(0, e.n).map(f => f.forma)),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => geo.hechos[i].nombre,

  piezas(geo, e) {
    return [
      { id: "base", nombre: "B · título", caja: { x0: 0, y0: 0, w: G.ANCHO, h: geo.alto } },
      { id: "tira", nombre: "T1 · mensaje final", caja: { x0: 0, y0: 0, w: 100, h: geo.largoTira } },
      ...geo.hechos.map((h, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: { x0: 0, y0: 0, w: REV_X + G.FICHA.w, h: G.FICHA.h }, aviso: !h.pieOk || h.sueltas > 0 }))
    ];
  },
  cajaGrande(geo, sel) {
    const m = (w, h) => ({ x0: -3, y0: -3, w: w + 6, h: h + 6 });
    if (sel === "base") return m(G.ANCHO, geo.alto);
    if (sel === "tira") return m(100, geo.largoTira);
    return m(REV_X + G.FICHA.w, G.FICHA.h);
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "base") A.pintarBase(ctx, geo, e, imgs, m);
    else if (sel === "tira") A.pintarTira(ctx, geo, e, m);
    else {
      A.pintarFicha(ctx, geo, sel, e, imgs, m);
      ctx.save(); ctx.translate(REV_X, 0); A.pintarReversoFicha(ctx, geo, sel, e, m); ctx.restore();
    }
  },
  zonas(geo, sel, e) {
    if (sel === "base") { const z = A.zonasBase(geo); return [{ k: "g:titulo", rect: z.titulo, titulo: "Título" }, { k: "g:subtitulo", rect: z.subtitulo, titulo: "Subtítulo" }]; }
    if (sel === "tira") return [{ k: "g:mensaje", rect: A.zonaFinal(geo), titulo: "Mensaje final" }];
    const z = A.zonasFicha(geo, sel), r = A.zonaReverso(geo, sel), d = (G.FICHA.w - G.REV.w) / 2, o = [];
    o.push({ k: "imagen", poly: z.imagen, titulo: "Foto, texto o dibujo" });
    if (z.fecha) o.push({ k: "fecha", rect: z.fecha, titulo: "Fecha" });
    if (z.titulo) o.push({ k: "titulo", rect: z.titulo, titulo: "Título" });
    o.push({ k: "g:reverso", rect: { x: r.x + REV_X + d, y: r.y + d, w: r.w, h: r.h }, titulo: "Reverso" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "A la izquierda, el frente de la ficha; a la derecha, su reverso tal como se lee cuando cae · toca la fecha, la foto, el título o el reverso para editarlos · suelta o pega (Ctrl+V) una foto"
    : sel === "tira" ? "Toca el mensaje final para escribirlo: aparece cuando ya cayeron todas las fichas"
    : "Toca el título o el subtítulo para escribirlos: las fichas caen boca abajo sobre esta zona"),
  PanelPieza,
  PanelHecho,

  forma: {
    titulo: "Forma de la ficha",
    lista: G.FORMAS_FICHA,
    defecto: FORMA0,
    mini: (e, i, forma) => G.formaMini(forma),
    escala: [0.6, 1], dy: null, dx: null,
    aviso: (geo, i) => ({ sueltas: geo.hechos[i] ? geo.hechos[i].sueltas : 0 }),
    textoExcede: "",
    textoSueltas: "Partes de la forma no tocaban el pie de la ficha y se quitaron: se caerían al recortar.",
    nota: "La forma se ajusta sola a 100 × 75 mm (no puede ser más grande: al caer no cabría en la zona del título) y se une al pie, la franja de arriba que se pega a la tira. Conviene usar la misma forma en todas las fichas.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de fichas",
    opciones: [[3, "3"], [4, "4"], [5, "5"], [6, "6"]],
    get: (e) => e.n, set: (p, v) => ({ ...p, n: v }),
    nota: (geo) => "Tarjeta de 13 × " + num(geo.alto / 10) + " cm. Halando " + geo.recorrido + " mm caen todas las fichas y aparece el mensaje final."
  },
  PanelGeneral,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => geo.N + " fichas · tarjeta de 13 × " + num(geo.alto / 10) + " cm",
  avisoPDF: (geo) => {
    const malas = geo.hechos.filter(h => !h.pieOk);
    return malas.length ? { titulo: "Fichas sin pie completo", mensaje: "Las fichas " + malas.map(h => h.k).join(", ") + " no cubren todo el pie (la franja de arriba que se pega a la tira): pueden despegarse. ¿Descargar de todos modos?" } : null;
  }
};
