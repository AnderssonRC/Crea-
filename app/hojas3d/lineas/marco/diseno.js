// diseno.js — adaptador del «Marco del tiempo» para el editor de Líneas de
// Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaMarco } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Panel3DApertura } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";
import { cajaDe } from "../comun/formas.js?v=20261218";

const caminoSVG = (pts) => "M" + pts.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join("L") + "Z";

const FORMA0 = { tipo: "circulo", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS_FECHA.map(f => f.id);
const IDS_FIG = G.FORMAS_FIGURA.map(f => f.id);
const TOTAL = 8;
const limpiar = (f) => E.limpiarForma(f, IDS, "circulo", { escala: [0.4, 1], mov: 0 });

const EJEMPLO = {
  titulo: "Del ábaco al bolsillo",
  subtitulo: "Cómo aprendimos a calcular",
  fichas: [
    ["2400 a. C.", "Ábaco", "Cuentas que se deslizan en varillas: la primera calculadora."],
    ["1642", "Pascalina", "Blaise Pascal inventa una máquina de ruedas que suma y resta."],
    ["1843", "Primer programa", "Ada Lovelace escribe un algoritmo para una máquina que aún no existía."],
    ["1946", "ENIAC", "Una computadora que llenaba un salón y pesaba 27 toneladas."],
    ["1971", "Microprocesador", "Toda una computadora cabe en un chip del tamaño de una uña."],
    ["1991", "La web", "Tim Berners-Lee crea páginas enlazadas que cualquiera puede visitar."],
    ["2007", "Teléfono inteligente", "La computadora se vuelve de bolsillo y se maneja con los dedos."],
    ["Hoy", "¿Y mañana?", "¿Qué inventarías tú para calcular, crear o aprender?"]
  ]
};

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "marco",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    subtitulo: blanco ? "" : EJEMPLO.subtitulo,
    n: 6,
    colorBase: "#f6efe4", colorCubierta: "#2f5d62", colorTitulo: "",
    colorMarco: "#c2621f", colorCajas: "#5f8a8b", colorFigura: "#e8b04a", colorFigura2: "#7aa95c",
    figura: { tipo: "estrella" }, figuraImg: null, figuraImg2: null,
    figuraTexto: blanco ? "" : "Ayer", figuraTexto2: blanco ? "" : "Hoy",
    portadaImg: null,
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function limpiarFigura(f) {
  f = f && typeof f === "object" ? f : {};
  if (f.tipo === "propia") {
    const pts = Array.isArray(f.pts) ? f.pts.slice(0, 1000).map(Number).filter(Number.isFinite) : [];
    if (pts.length >= 6 && pts.length % 2 === 0) return { tipo: "propia", pts: pts.map(v => Math.round(Math.max(-2, Math.min(2, v)) * 1000) / 1000) };
  }
  return { tipo: IDS_FIG.includes(f.tipo) ? f.tipo : "estrella" };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id));
  const img = (v) => (v && ids.has(String(v)) ? String(v) : null);
  const paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  return {
    diseno: "marco",
    titulo: E.txt(o.titulo, 120), subtitulo: E.txt(o.subtitulo, 160), n: G.CANTIDADES.includes(+o.n) ? +o.n : 6,
    colorBase: E.hex(o.colorBase, "#f6efe4"), colorCubierta: E.hex(o.colorCubierta, "#2f5d62"), colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    colorMarco: E.hex(o.colorMarco, "#c2621f"), colorCajas: E.hex(o.colorCajas, "#5f8a8b"),
    colorFigura: E.hex(o.colorFigura, "#e8b04a"), colorFigura2: E.hex(o.colorFigura2, "#7aa95c"),
    figura: limpiarFigura(o.figura), figuraImg: img(o.figuraImg), figuraImg2: img(o.figuraImg2),
    figuraTexto: E.txt(o.figuraTexto, 40), figuraTexto2: E.txt(o.figuraTexto2, 40),
    portadaImg: img(o.portadaImg),
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0), imagenes
  };
}
const FOTOS = ["portadaImg", "figuraImg", "figuraImg2"];
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, ["titulo", "subtitulo", "n", "colorBase", "colorCubierta", "colorTitulo", "colorMarco", "colorCajas", "colorFigura", "colorFigura2", "figura", "figuraTexto", "figuraTexto2", "paleta", "sinColor", "instrucciones"], FOTOS.map(k => e[k]));
  for (const k of FOTOS) o[k] = conFotos ? e[k] : null;
  return o;
}

/* ---------- 3D ---------- */

const colores = (e) => ({ cubierta: e.colorCubierta, marco: e.colorMarco, cajas: e.colorCajas });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaMarco(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.32; v.orbita.el = 0.26; v.orbita.dist = 560; v.orbita.objetivo.set(0, -4, 40);
  v.alfa = 62; v.setArmado(1); v.setApertura(118, false);
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaMarco} lienzos=${A.lienzos3D} colores=${colores} min=${0} max=${180} inicial=${G.AP_INICIAL}
  acciones=${[{ icono: IC.girar, texto: "Girar", titulo: "Dar un impulso a la figura", fn: (v) => v.girarFigura(16) }]}
  ayuda="Arrastra una base para abrir o cerrar · toca o arrastra la figura para hacerla girar · toca una tarjeta para leer el hecho · arrastra afuera para girar la vista"/>`;

/* ---------- paneles ---------- */

function MiniFigura({ forma }) {
  const s = G.figuraDe(forma), c = cajaDe(s), m = Math.max(c.w, c.h) * 0.06;
  return html`<svg viewBox=${(c.x0 - m) + " " + (c.y0 - m) + " " + (c.w + 2 * m) + " " + (c.h + 2 * m)} preserveAspectRatio="xMidYMid meet"><path d=${caminoSVG(s)} fill="oklch(85% 0.08 70)" stroke="oklch(45% 0.08 50)" stroke-width=${Math.max(c.w, c.h) / 60}/></svg>`;
}

function PanelPieza({ sel, e, geo, cambiar, campos, fotoGeneral, quitarFotoGeneral, subirForma, dibujarForma }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  const colorTitulo = html`
    <div class="lt-fila" style="margin-top:8px;">
      <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(sel === "portada" ? e.colorCubierta : e.colorBase)} onCambio=${set("colorTitulo")}/>
      ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
    </div>`;
  const titulo = html`<label class="lt-campo"><span>Título de la línea de tiempo</span>
    <input class="lt-txt" ref=${(el) => { campos.current["g:titulo"] = el; }} value=${e.titulo} maxlength="120" placeholder="Va en la base izquierda y en la portada" onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/></label>`;
  const subtitulo = html`<label class="lt-campo"><span>Subtítulo</span>
    <input class="lt-txt" ref=${(el) => { campos.current["g:texto"] = el; }} value=${e.subtitulo} maxlength="160" placeholder="Va en la base derecha y en la portada" onInput=${(ev) => cambiar(p => ({ ...p, subtitulo: ev.target.value }), "subtitulo")}/></label>`;
  const foto = (k, t) => html`
    <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
      <button class="lt-hb" onClick=${() => fotoGeneral(k)}>${IC.foto} ${e[k] ? "Cambiar foto" : t}</button>
      ${e[k] && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral(k)}>${IC.borrar} Quitar</button>`}
    </div>`;
  if (sel === "portada") return html`
    <div class="lt-sec">
      <h3>Portada (por fuera)</h3>
      ${titulo}${subtitulo}${foto("portadaImg", "Poner una foto")}
      <${Color} etiqueta="Color de la cubierta y la portada" valor=${e.colorCubierta} onCambio=${set("colorCubierta")}/>
      ${colorTitulo}
      <p class="lt-nota">La portada se pega por fuera de la base izquierda: es lo que se ve con la tarjeta cerrada.</p>
    </div>`;
  if (sel === "baseIzq" || sel === "baseDer") return html`
    <div class="lt-sec">
      <h3>${sel === "baseIzq" ? "Base izquierda (B1) · título" : "Base derecha (B2) · subtítulo"}</h3>
      ${sel === "baseIzq" ? titulo : subtitulo}
      <${Color} etiqueta="Color de las bases" valor=${e.colorBase} onCambio=${set("colorBase")}/>
      ${sel === "baseIzq" && colorTitulo}
      <p class="lt-nota">Las tarjetas de los hechos se pegan en los sitios punteados. Las zonas amarillas del PDF (costillas, cajas y la solapa de la pata) no se ven una vez armada.</p>
    </div>`;
  if (sel === "marcos") return html`
    <div class="lt-sec">
      <h3>Marcos y cajas</h3>
      <${Color} etiqueta="Color del marco" valor=${e.colorMarco} onCambio=${set("colorMarco")}/>
      <${Color} etiqueta="Color de las cajas" valor=${e.colorCajas} onCambio=${set("colorCajas")}/>
      <p class="lt-nota">El marco sube 15 mm sobre cada base y sostiene las fichas de fecha. Las dos cajas, arriba y abajo, forman el frente y sostienen el hilo de la figura. Sus medidas no cambian.</p>
    </div>`;
  if (sel === "figura1" || sel === "figura2") {
    const c = sel === "figura1" ? 1 : 2, kT = c === 1 ? "figuraTexto" : "figuraTexto2", kI = c === 1 ? "figuraImg" : "figuraImg2", kC = c === 1 ? "colorFigura" : "colorFigura2";
    const hiloCorto = geo && geo.hilo < G.HILO_MIN;
    const poner = (pts) => cambiar(p => ({ ...p, figura: { tipo: "propia", pts: pts.flat().map(v => Math.round(v * 1000) / 1000) } }));
    return html`
      <div class="lt-sec">
        <h3>Figura que gira · cara ${c}</h3>
        <label class="lt-campo"><span>Texto de esta cara</span>
          <input class="lt-txt" ref=${(el) => { campos.current["g:figura"] = el; }} value=${e[kT]} maxlength="40" placeholder=${c === 1 ? "Ayer" : "Hoy"} onInput=${(ev) => cambiar(p => ({ ...p, [kT]: ev.target.value }), kT)}/></label>
        ${foto(kI, "Poner una foto en esta cara")}
        <${Color} etiqueta=${"Color de la cara " + c} valor=${e[kC]} onCambio=${set(kC)}/>
        <p class="lt-nota">${c === 2 ? "La cara 2 se imprime en espejo: así, pegada espalda con espalda con la cara 1, las dos coinciden." : "Si pones una foto, cubre toda la cara y el texto no se ve."}</p>
      </div>
      <div class="lt-sec">
        <h3>Forma de la figura</h3>
        <div class="lt-formas">
          ${G.FORMAS_FIGURA.map(x => html`<button key=${x.id} type="button" class=${"lt-forma" + (e.figura.tipo === x.id ? " on" : "")} onClick=${() => cambiar(p => ({ ...p, figura: { tipo: x.id } }))}><${MiniFigura} forma=${{ tipo: x.id }}/>${x.nombre}</button>`)}
          ${e.figura.tipo === "propia" && html`<button type="button" class="lt-forma on"><${MiniFigura} forma=${e.figura}/>Propia</button>`}
        </div>
        <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
          <button class="lt-hb" onClick=${() => subirForma(poner)}>${IC.subir} Subir SVG</button>
          <button class="lt-hb" onClick=${() => dibujarForma(poner, "Dibuja la figura", "Se centra sola: el hilo pasa por su centro y cabe en 60 × 90 mm.")}>${IC.lapiz} Dibujarla</button>
        </div>
        ${hiloCorto && html`<div class="lt-alerta">${IC.alerta}<span>El hilo solo cruza ${geo.hilo.toFixed(1)} mm de la figura por el centro (mínimo ${G.HILO_MIN} mm): se puede despegar. Usa una forma más llena por el medio.</span></div>`}
        <p class="lt-nota">Cualquier forma sirve: se ajusta sola a 60 × 90 mm con el hilo por su centro de masa, para que gire pareja sin tocar el marco.</p>
      </div>`;
  }
  return null;
}

function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <${Color} etiqueta="Color del marco" valor=${e.colorMarco} onCambio=${set("colorMarco")}/>
    <${Color} etiqueta="Color de las cajas" valor=${e.colorCajas} onCambio=${set("colorCajas")}/>
    <${Color} etiqueta="Color de las bases" valor=${e.colorBase} onCambio=${set("colorBase")}/>`;
}

/* ---------- pieza del hecho: tarjeta + ficha de fecha ---------- */

const SEP = 8;
function posFecha(geo, i) {
  const h = geo.hechos[i], c = A.zonasFecha(geo, i).caja;
  return { x: h.w + SEP, y: (h.h - c.h) / 2, w: c.w, h: c.h };
}
const mover = (r, p) => r && { x: r.x + p.x, y: r.y + p.y, w: r.w, h: r.h };

/* ---------- adaptador ---------- */

export default {
  id: "marco", nombre: "Marco del tiempo", nivel: "Avanzado",
  desc: "Una tarjeta de 15 × 20 cm: al abrirla, un marco sube sobre las dos bases y una figura cuelga de un hilo entre dos cajas y gira. Hechos en tarjetas a los lados y fechas en fichas de la forma que quieras. 4, 6 u 8 hechos.",
  piezasTxt: "Bases, lomo, portada, marcos, cajas, costillas, figura, tarjetas y fechas · carta",
  tituloDefecto: "Marco del tiempo",
  comoFunciona: "Las dos bases se unen por el lomo. Sobre cada una, un marco queda paralelo a 15 mm, sostenido por una pata y dos costillas. Dos cajas, arriba y abajo, se pliegan al abrir y forman el frente; entre ellas va tenso un hilo con una figura de dos caras. Con la tarjeta abierta entre 50° y 130° la figura gira libre. Se lee el lado izquierdo de arriba hacia abajo y luego el derecho.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => FOTOS.map(k => e[k]),

  claveGeo: (e) => e.n + "|" + JSON.stringify(e.fichas.slice(0, e.n).map(f => f.forma)) + "|" + JSON.stringify(e.figura),
  construir: (e) => G.construir(e.n, e.fichas.slice(0, e.n).map(f => f.forma), e.figura),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Lado " + geo.hechos[i].nombre,

  piezas(geo, e) {
    const fg = geo.cajaFigura;
    return [
      { id: "portada", nombre: "Portada", caja: { x0: 0, y0: 0, w: A.PORTADA.w, h: A.PORTADA.h } },
      { id: "baseIzq", nombre: "B1 · título", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "baseDer", nombre: "B2 · subtítulo", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "marcos", nombre: "Marco y cajas", caja: { x0: 0, y0: 0, w: 150, h: 150 } },
      { id: "figura1", nombre: "Figura · cara 1", caja: { x0: 0, y0: 0, w: fg.w, h: fg.h }, aviso: geo.hilo < G.HILO_MIN },
      { id: "figura2", nombre: "Figura · cara 2", caja: { x0: 0, y0: 0, w: fg.w, h: fg.h }, aviso: geo.hilo < G.HILO_MIN },
      ...geo.hechos.map((h, i) => { const f = posFecha(geo, i); return { id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: { x0: 0, y0: 0, w: f.x + f.w, h: Math.max(h.h, f.h) } }; })
    ];
  },
  cajaGrande(geo, sel) {
    const m = (w, h, y0 = 0) => ({ x0: -3, y0: y0 - 3, w: w + 6, h: h + 6 });
    if (sel === "portada") return m(A.PORTADA.w, A.PORTADA.h);
    if (sel === "baseIzq" || sel === "baseDer") return m(G.MITAD.w, G.MITAD.h);
    if (sel === "marcos") return m(150, 150);
    if (sel === "figura1" || sel === "figura2") return m(geo.cajaFigura.w, geo.cajaFigura.h);
    const h = geo.hechos[sel], f = posFecha(geo, sel);
    return { x0: -3, y0: Math.min(0, f.y) - 3, w: f.x + f.w + 6, h: Math.max(h.h, f.y + f.h) - Math.min(0, f.y) + 6 };
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "portada") A.pintarPortada(ctx, geo, e, imgs, m);
    else if (sel === "baseIzq") A.pintarBase(ctx, geo, -1, e, imgs, m);
    else if (sel === "baseDer") A.pintarBase(ctx, geo, 1, e, imgs, m);
    else if (sel === "marcos") A.pintarMarco(ctx, geo, -1, e, "3d");
    else if (sel === "figura1") A.pintarFigura(ctx, geo, e, imgs, 1, m);
    else if (sel === "figura2") A.pintarFigura(ctx, geo, e, imgs, 2, m);
    else {
      A.pintarTarjeta(ctx, geo, sel, e, imgs, m);
      const f = posFecha(geo, sel);
      ctx.save(); ctx.translate(f.x, f.y); A.pintarFecha(ctx, geo, sel, e, m); ctx.restore();
    }
  },
  zonas(geo, sel, e) {
    if (sel === "portada") { const z = A.zonasPortada(e); return [{ k: "g:titulo", rect: z.titulo, titulo: "Título" }, { k: "g:texto", rect: z.subtitulo, titulo: "Subtítulo" }, { k: "foto:portadaImg", rect: z.foto, titulo: "Foto de la portada" }]; }
    if (sel === "baseIzq") return [{ k: "g:titulo", rect: A.zonaTexto(-1), titulo: "Título" }];
    if (sel === "baseDer") return [{ k: "g:texto", rect: A.zonaTexto(1), titulo: "Subtítulo" }];
    if (sel === "marcos") return [];
    if (sel === "figura1" || sel === "figura2") {
      const c = sel === "figura1" ? 1 : 2, z = A.zonasFigura(geo, c);
      return [{ k: "foto:" + (c === 1 ? "figuraImg" : "figuraImg2"), poly: z.pts, titulo: "Foto de esta cara" }, { k: "g:figura", rect: z.texto, titulo: "Texto de esta cara" }];
    }
    const z = A.zonasTarjeta(geo, sel, e.fichas[sel] || {}), f = posFecha(geo, sel), zf = A.zonasFecha(geo, sel), o = [];
    if (z.imagen) o.push({ k: "imagen", rect: z.imagen, titulo: "Foto o dibujo" });
    o.push({ k: "titulo", rect: z.titulo, titulo: "Título" }, { k: "texto", rect: z.texto, titulo: "Texto breve" });
    o.push({ k: "fecha", poly: zf.pts.map(([x, y]) => [x + f.x, y + f.y]), titulo: "Fecha" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "La tarjeta va en la base y la ficha de fecha sobre el marco · toca la foto, el título, el texto o la fecha para editarlos · suelta o pega (Ctrl+V) una foto"
    : sel === "marcos" ? "El marco izquierdo (el derecho es igual, en espejo): los sitios verdes son las fichas de fecha"
    : sel === "figura1" || sel === "figura2" ? "Toca la figura para ponerle una foto o el centro para escribir" : "Toca la zona verde para escribir"),
  PanelPieza,

  forma: {
    titulo: "Forma de la ficha de fecha",
    lista: G.FORMAS_FECHA,
    defecto: FORMA0,
    mini: (e, i, forma) => G.fechaDe({ ...forma, escala: 1 }, { w: 26, h: 26 }),
    escala: [0.4, 1], dy: null, dx: null,
    aviso: () => ({}),
    textoExcede: "",
    textoSueltas: "",
    nota: "La ficha se centra sola sobre el marco, a la altura de su tarjeta, y nunca pasa de 26 × 26 mm (26 × 24 con 8 hechos).",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de hechos",
    opciones: [[4, "4 hechos"], [6, "6 hechos"], [8, "8 hechos"]],
    get: (e) => e.n, set: (p, v) => ({ ...p, n: v }),
    nota: (geo) => geo.n + " tarjetas por lado (" + Math.round(geo.hechos[0].w) + " × " + Math.round(geo.hechos[0].h) + " mm). Se lee el lado izquierdo de arriba hacia abajo y luego el derecho."
  },
  PanelGeneral,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => geo.N + " hechos · tarjeta cerrada de 15 × 20 cm",
  avisoPDF: (geo) => (geo.hilo < G.HILO_MIN ? { titulo: "La figura queda poco sujeta", mensaje: "El hilo cruza solo " + geo.hilo.toFixed(1) + " mm de la figura por el centro (mínimo " + G.HILO_MIN + " mm): puede despegarse al girar. ¿Descargar de todos modos?" } : null)
};
