// diseno.js — adaptador del «Teatro del tiempo» para el editor de Líneas de
// Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import { VistaTeatro } from "./vista3d.js?v=20261218";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Panel3DApertura } from "../comun/ui.js?v=20261218";
import { tintaSobre } from "../comun/papel.js?v=20261218";
import { cajaDe } from "../comun/formas.js?v=20261218";

const caminoSVG = (pts) => "M" + pts.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join("L") + "Z";
const FORMA0 = { tipo: "rectangulo", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS_VENTANA.map(f => f.id);
const IDS_SIL = G.FORMAS_SILUETA.map(f => f.id);
const IDS_FIG = G.FORMAS_FIGURA.map(f => f.id);
const TOTAL = 6;
const limpiar = (f) => E.limpiarForma(f, IDS, "rectangulo", { escala: [0.5, 1], mov: 0 });

const EJEMPLO = {
  titulo: "Lugares que cuentan historias",
  subtitulo: "Asómate a cada ventana",
  texto1: "Abre la tarjeta a 90° y mira por cada ventana: el fondo, la silueta y el frente están a distintas profundidades.",
  texto2: "Se lee el teatro izquierdo de arriba hacia abajo y luego el derecho.",
  rotulos: ["Antigüedad", "Siglos XV–XX", "Egipto y Grecia", "América y más"],
  fichas: [
    ["2560 a. C.", "Gran Pirámide", "En Guiza, Egipto, se termina la pirámide de Keops: fue la construcción más alta del mundo durante casi 4000 años."],
    ["447 a. C.", "Partenón", "En Atenas empiezan a construir un templo de mármol para la diosa Atenea."],
    ["1450", "Machu Picchu", "Los incas levantan una ciudad de piedra en lo alto de los Andes."],
    ["1492", "Viaje de Colón", "Tres barcos cruzan el océano Atlántico y llegan a América."],
    ["1872", "Yellowstone", "Nace el primer parque nacional del mundo, para cuidar la naturaleza."],
    ["1931", "Rascacielos", "En Nueva York se termina el Empire State, de 102 pisos."]
  ],
  siluetas: ["piramides", "templo", "montanas", "olas", "bosque", "ciudad"],
  ventanas: ["rectangulo", "arco", "ovalo", "boleto", "nube", "hexagono"]
};

function nuevo({ blanco = false, previo = null } = {}) {
  const fichas = E.fichasDe(EJEMPLO.fichas, TOTAL, blanco, "calida", FORMA0).map((f, i) => ({
    ...f, centro: "imagen",
    forma: blanco ? { ...FORMA0 } : { ...FORMA0, tipo: EJEMPLO.ventanas[i] },
    silueta: { tipo: EJEMPLO.siluetas[i], alto: G.ALTO_SIL.defecto }
  }));
  return {
    diseno: "teatro",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo,
    subtitulo: blanco ? "" : EJEMPLO.subtitulo,
    texto1: blanco ? "" : EJEMPLO.texto1, texto2: blanco ? "" : EJEMPLO.texto2,
    rotulos: blanco ? ["", "", "", ""] : [...EJEMPLO.rotulos],
    n: 4,
    colorBase: "#f6efe4", colorCubierta: "#2f5d62", colorTitulo: "",
    colorTeatro: "#7b2d3b", colorCajas: "#2f5d62", colorFigura: "#e8b04a", colorFigura2: "#7aa95c",
    figura: { tipo: "estrella" }, figuraImg: null, figuraImg2: null,
    figuraTexto: blanco ? "" : "Mira", figuraTexto2: blanco ? "" : "Imagina",
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas,
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function limpiarSilueta(s, i) {
  s = s && typeof s === "object" ? s : {};
  const alto = E.numero(s.alto, G.ALTO_SIL.defecto, G.ALTO_SIL.min, G.ALTO_SIL.max);
  if (s.tipo === "propia") {
    const p = Array.isArray(s.perfil) ? s.perfil.slice(0, 400).map(Number).filter(Number.isFinite) : [];
    if (p.length >= 4 && p.length % 2 === 0) return { tipo: "propia", alto, perfil: p.map(v => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000), unida: !!s.unida };
  }
  return { tipo: IDS_SIL.includes(s.tipo) ? s.tipo : EJEMPLO.siluetas[i % 6], alto };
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
  const lista = Array.isArray(o.fichas) ? o.fichas : [];
  const rot = Array.isArray(o.rotulos) ? o.rotulos : [];
  return {
    diseno: "teatro",
    titulo: E.txt(o.titulo, 120), subtitulo: E.txt(o.subtitulo, 160), texto1: E.txt(o.texto1, 300), texto2: E.txt(o.texto2, 300),
    rotulos: [0, 1, 2, 3].map(k => E.txt(rot[k], 40)),
    n: G.CANTIDADES.includes(+o.n) ? +o.n : 4,
    colorBase: E.hex(o.colorBase, "#f6efe4"), colorCubierta: E.hex(o.colorCubierta, "#2f5d62"), colorTitulo: E.esHex(o.colorTitulo) ? o.colorTitulo : "",
    colorTeatro: E.hex(o.colorTeatro, "#7b2d3b"), colorCajas: E.hex(o.colorCajas, "#2f5d62"),
    colorFigura: E.hex(o.colorFigura, "#e8b04a"), colorFigura2: E.hex(o.colorFigura2, "#7aa95c"),
    figura: limpiarFigura(o.figura), figuraImg: img(o.figuraImg), figuraImg2: img(o.figuraImg2),
    figuraTexto: E.txt(o.figuraTexto, 40), figuraTexto2: E.txt(o.figuraTexto2, 40),
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, TOTAL, paleta, ids, limpiar, FORMA0).map((f, i) => ({ ...f, silueta: limpiarSilueta(lista[i] && lista[i].silueta, i) })),
    imagenes
  };
}
const FOTOS = ["figuraImg", "figuraImg2"];
function serializar(e, conFotos) {
  const o = E.serializarComun(e, conFotos, ["titulo", "subtitulo", "texto1", "texto2", "rotulos", "n", "colorBase", "colorCubierta", "colorTitulo", "colorTeatro", "colorCajas", "colorFigura", "colorFigura2", "figura", "figuraTexto", "figuraTexto2", "paleta", "sinColor", "instrucciones"], FOTOS.map(k => e[k]));
  for (const k of FOTOS) o[k] = conFotos ? e[k] : null;
  return o;
}

/* ---------- 3D ---------- */

const colores = (e) => ({ cubierta: e.colorCubierta, teatro: e.colorTeatro });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaTeatro(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 5), colores(e));
  v.orbita.az = 0.18; v.orbita.el = 0.3; v.orbita.dist = 560; v.orbita.objetivo.set(0, -2, 50);
  v.alfa = 60; v.setArmado(1); v.setApertura(96, false);
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaTeatro} lienzos=${A.lienzos3D} colores=${colores} min=${2} max=${178} inicial=${G.AP_INICIAL}
  acciones=${[{ icono: IC.girar, texto: "Girar", titulo: "Dar un impulso a la figura", fn: (v) => v.girarFigura(16) }]}
  ayuda="Mueve el cursor para ver la profundidad · toca una ventana para acercarte · arrastra una base para abrir o cerrar · toca la figura para hacerla girar"/>`;

/* ---------- paneles ---------- */

function Mini({ pts }) {
  const c = cajaDe(pts), m = Math.max(c.w, c.h) * 0.06;
  return html`<svg viewBox=${(c.x0 - m) + " " + (c.y0 - m) + " " + (c.w + 2 * m) + " " + (c.h + 2 * m)} preserveAspectRatio="xMidYMid meet"><path d=${caminoSVG(pts)} fill="oklch(85% 0.08 70)" stroke="oklch(45% 0.08 50)" stroke-width=${Math.max(c.w, c.h) / 60}/></svg>`;
}
const ZONA_MINI = { x: 0, y: 0, w: 80, h: 40 };
const miniSilueta = (sil) => {
  const p = G.perfilDe(sil);
  return p ? G.silueta(p, ZONA_MINI, 0.8) : [[0, 40], [80, 40], [80, 39], [0, 39]];
};

function PanelPieza({ sel, e, geo, cambiar, campos, fotoGeneral, quitarFotoGeneral, subirForma, dibujarForma }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  const campo = (k, etiqueta, max, ph, ref, filas = 0) => html`<label class="lt-campo"><span>${etiqueta}</span>
    ${filas ? html`<textarea class="lt-txt" rows=${filas} ref=${(el) => { campos.current[ref] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}></textarea>`
      : html`<input class="lt-txt" ref=${(el) => { campos.current[ref] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}/>`}</label>`;
  if (sel === "baseIzq") return html`
    <div class="lt-sec">
      <h3>Base izquierda (B1) · título y texto</h3>
      ${campo("titulo", "Título de la línea de tiempo", 120, "Va arriba, en la base izquierda", "g:titulo")}
      ${campo("texto1", "Texto de abajo", 300, "Una introducción o una pregunta", "g:texto", 3)}
      <${Color} etiqueta="Color de las bases" valor=${e.colorBase} onCambio=${set("colorBase")}/>
      <div class="lt-fila" style="margin-top:8px;">
        <${Color} etiqueta="Color del título" valor=${e.colorTitulo || tintaSobre(e.colorBase)} onCambio=${set("colorTitulo")}/>
        ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
      </div>
      <p class="lt-nota">El rectángulo punteado es el lugar del teatro izquierdo: ahí van el fondo E1 y el frente D1.</p>
    </div>`;
  if (sel === "baseDer") return html`
    <div class="lt-sec">
      <h3>Base derecha (B2) · subtítulo y texto</h3>
      ${campo("subtitulo", "Subtítulo", 160, "Va arriba, en la base derecha", "g:subtitulo")}
      ${campo("texto2", "Texto de abajo", 300, "Cómo leerla, las fuentes o una pregunta", "g:texto2", 3)}
      <${Color} etiqueta="Color de las bases" valor=${e.colorBase} onCambio=${set("colorBase")}/>
      <${Color} etiqueta="Color de la cubierta y el lomo" valor=${e.colorCubierta} onCambio=${set("colorCubierta")}/>
    </div>`;
  if (sel === "cajas") {
    const rot = (k, et) => html`<label class="lt-campo"><span>${et}</span>
      <input class="lt-txt" ref=${(el) => { campos.current["g:rotulo" + k] = el; }} value=${(e.rotulos || [])[k] || ""} maxlength="40" placeholder="Por ejemplo, una época" onInput=${(ev) => cambiar(p => { const r = [...(p.rotulos || ["", "", "", ""])]; r[k] = ev.target.value; return { ...p, rotulos: r }; }, "rotulo" + k)}/></label>`;
    return html`
      <div class="lt-sec">
        <h3>Cajas del lomo · rótulos de época</h3>
        ${rot(0, "Caja de arriba · cara izquierda")}${rot(1, "Caja de arriba · cara derecha")}
        ${rot(2, "Caja de abajo · cara izquierda")}${rot(3, "Caja de abajo · cara derecha")}
        <${Color} etiqueta="Color de las cajas" valor=${e.colorCajas} onCambio=${set("colorCajas")}/>
        <p class="lt-nota">Las dos cajas se abren en el lomo y sostienen el hilo de la figura. Cada cara mira hacia su teatro: úsalas para nombrar la época de los hechos de ese lado.</p>
      </div>`;
  }
  if (sel === "figura1" || sel === "figura2") {
    const c = sel === "figura1" ? 1 : 2, kT = c === 1 ? "figuraTexto" : "figuraTexto2", kI = c === 1 ? "figuraImg" : "figuraImg2", kC = c === 1 ? "colorFigura" : "colorFigura2";
    const poner = (pts) => cambiar(p => ({ ...p, figura: { tipo: "propia", pts: pts.flat().map(v => Math.round(v * 1000) / 1000) } }));
    const hiloCorto = geo && geo.hilo < G.HILO_MIN;
    return html`
      <div class="lt-sec">
        <h3>Figura que gira · cara ${c}</h3>
        ${campo(kT, "Texto de esta cara", 40, c === 1 ? "Mira" : "Imagina", "g:figura")}
        <div class="lt-fila" style="margin-top:9px;flex-wrap:wrap;">
          <button class="lt-hb" onClick=${() => fotoGeneral(kI)}>${IC.foto} ${e[kI] ? "Cambiar foto" : "Poner una foto en esta cara"}</button>
          ${e[kI] && html`<button class="lt-hb" onClick=${() => quitarFotoGeneral(kI)}>${IC.borrar} Quitar</button>`}
        </div>
        <${Color} etiqueta=${"Color de la cara " + c} valor=${e[kC]} onCambio=${set(kC)}/>
        <p class="lt-nota">${c === 2 ? "La cara 2 se imprime en espejo para que coincida con la cara 1 al pegarlas espalda con espalda." : "Si pones una foto, cubre toda la cara y el texto no se ve."}</p>
      </div>
      <div class="lt-sec">
        <h3>Forma de la figura</h3>
        <div class="lt-formas">
          ${G.FORMAS_FIGURA.map(x => html`<button key=${x.id} type="button" class=${"lt-forma" + (e.figura.tipo === x.id ? " on" : "")} onClick=${() => cambiar(p => ({ ...p, figura: { tipo: x.id } }))}><${Mini} pts=${G.figuraDe({ tipo: x.id })}/>${x.nombre}</button>`)}
          ${e.figura.tipo === "propia" && html`<button type="button" class="lt-forma on"><${Mini} pts=${G.figuraDe(e.figura)}/>Propia</button>`}
        </div>
        <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
          <button class="lt-hb" onClick=${() => subirForma(poner)}>${IC.subir} Subir SVG</button>
          <button class="lt-hb" onClick=${() => dibujarForma(poner, "Dibuja la figura", "Se centra sola: el hilo pasa por su centro y cabe en 30 × 60 mm.")}>${IC.lapiz} Dibujarla</button>
        </div>
        ${hiloCorto && html`<div class="lt-alerta">${IC.alerta}<span>El hilo solo cruza ${geo.hilo.toFixed(1)} mm de la figura por el centro: puede despegarse. Usa una forma más llena por el medio.</span></div>`}
        <p class="lt-nota">La figura se ajusta sola a 30 × 60 mm con el hilo por su centro de masa, así gira entre los teatros sin tocar los frentes.</p>
      </div>`;
  }
  return null;
}

/** Silueta del hecho (debajo de la forma de la ventana). */
function PanelHecho({ i, f, geo, modFicha, cortarGrupo, subirForma, dibujarForma }) {
  const sil = f.silueta || { tipo: "ninguna", alto: G.ALTO_SIL.defecto };
  const alto = Number.isFinite(sil.alto) ? sil.alto : G.ALTO_SIL.defecto;
  const poner = (pts) => { const r = G.perfilDeForma(pts); modFicha(i, { silueta: { tipo: "propia", alto, perfil: r.perfil.flat(), unida: r.sueltas } }); };
  return html`
    <div class="lt-sec">
      <h3>Silueta (plano del medio)</h3>
      <div class="lt-formas">
        ${G.FORMAS_SILUETA.map(x => html`<button key=${x.id} type="button" class=${"lt-forma" + (sil.tipo === x.id ? " on" : "")} onClick=${() => { cortarGrupo(); modFicha(i, { silueta: { tipo: x.id, alto } }); }}><${Mini} pts=${miniSilueta({ tipo: x.id })}/>${x.nombre}</button>`)}
        ${sil.tipo === "propia" && html`<button type="button" class="lt-forma on"><${Mini} pts=${miniSilueta(sil)}/>Propia</button>`}
      </div>
      <div class="lt-fila" style="margin-top:8px;flex-wrap:wrap;">
        <button class="lt-hb" onClick=${() => subirForma(poner)}>${IC.subir} Subir SVG</button>
        <button class="lt-hb" onClick=${() => dibujarForma(poner, "Dibuja la silueta", "Dibuja el contorno de lo que se ve recortado: montañas, edificios, árboles… Se apoya sola en el piso de la ventana.")}>${IC.lapiz} Dibujarla</button>
      </div>
      ${sil.tipo !== "ninguna" && html`
        <label style="display:block;margin-top:10px;"><span class="lt-lbl">Alto de la silueta: ${Math.round(alto * 100)} % de la abertura</span>
          <input type="range" class="lt-rango" style="width:100%;" min=${G.ALTO_SIL.min} max=${G.ALTO_SIL.max} step="0.01" value=${alto} onInput=${(ev) => modFicha(i, { silueta: { ...sil, alto: +ev.target.value } }, "silAlto" + i)} onChange=${cortarGrupo}/></label>`}
      ${geo.hechos[i] && geo.hechos[i].altoAlto && html`<div class="lt-alerta">${IC.alerta}<span>Una silueta de más del 55 % tapa buena parte del fondo. Se puede, pero el fondo casi no se verá (máximo 80 %).</span></div>`}
      ${sil.tipo === "propia" && sil.unida && html`<div class="lt-alerta">${IC.alerta}<span>La silueta tenía partes sueltas o huecos: se unieron al piso para que no se caigan al recortar.</span></div>`}
      <p class="lt-nota">La silueta va en el plano del medio, entre el fondo y el frente, y siempre toca el piso de su abertura. La abertura es la ventana agrandada 3 mm por lado.</p>
    </div>`;
}

function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <${Color} etiqueta="Color de los teatros" valor=${e.colorTeatro} onCambio=${set("colorTeatro")}/>
    <${Color} etiqueta="Color de las cajas" valor=${e.colorCajas} onCambio=${set("colorCajas")}/>
    <${Color} etiqueta="Color de las bases" valor=${e.colorBase} onCambio=${set("colorBase")}/>`;
}

/* ---------- adaptador ---------- */

const CAJAS_ALTO = 66;   // C1 arriba, C2 36 mm más abajo (vista del editor)

export default {
  id: "teatro", nombre: "Teatro del tiempo", nivel: "Avanzado",
  desc: "Una tarjeta de 15 × 20 cm que al abrirse levanta dos teatros con ventanas y tres planos: fondo, silueta y frente. Una figura cuelga entre las cajas del lomo. 2, 4 o 6 hechos, cada ventana con su forma y su silueta.",
  piezasTxt: "Bases, lomo, frentes, siluetas, fondos, cajas y figura · carta",
  tituloDefecto: "Teatro del tiempo",
  comoFunciona: "Cada teatro es una caja de 25 mm de fondo pegada sobre una mitad de la tarjeta. Al abrirla a 90°, el frente con ventanas queda a 25 mm del fondo y, en la mitad, un panel de siluetas: al mirar por una ventana se ven tres planos a distintas profundidades. En el lomo, dos cajas sostienen un hilo con una figura de dos caras. Se lee el teatro izquierdo de arriba hacia abajo y luego el derecho.",

  nuevo, deserializar, serializar,
  imagenesEstado: (e) => FOTOS.map(k => e[k]),

  claveGeo: (e) => e.n + "|" + JSON.stringify(e.fichas.slice(0, e.n).map(f => [f.forma, f.silueta])) + "|" + JSON.stringify(e.figura),
  construir: (e) => G.construir(e.n, e.fichas.slice(0, e.n), e.figura),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => geo.hechos[i].nombre.replace(/^t/, "T"),

  piezas(geo, e) {
    const fg = geo.cajaFigura;
    return [
      { id: "baseIzq", nombre: "B1 · título", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "baseDer", nombre: "B2 · subtítulo", caja: { x0: 0, y0: 0, w: G.MITAD.w, h: G.MITAD.h } },
      { id: "cajas", nombre: "Cajas · rótulos", caja: { x0: 0, y0: 0, w: A.PIEZA_C.w, h: CAJAS_ALTO } },
      { id: "figura1", nombre: "Figura · cara 1", caja: { x0: 0, y0: 0, w: fg.w, h: fg.h } },
      { id: "figura2", nombre: "Figura · cara 2", caja: { x0: 0, y0: 0, w: fg.w, h: fg.h } },
      ...geo.hechos.map((h, i) => ({ id: i, hecho: i, nombre: (i + 1) + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: { x0: 0, y0: h.modulo.y0, w: G.AN, h: h.modulo.y1 - h.modulo.y0 }, aviso: h.altoAlto }))
    ];
  },
  cajaGrande(geo, sel) {
    const m = (w, h, y0 = 0) => ({ x0: -3, y0: y0 - 3, w: w + 6, h: h + 6 });
    if (sel === "baseIzq" || sel === "baseDer") return m(G.MITAD.w, G.MITAD.h);
    if (sel === "cajas") return m(A.PIEZA_C.w, CAJAS_ALTO);
    if (sel === "figura1" || sel === "figura2") return m(geo.cajaFigura.w, geo.cajaFigura.h);
    const h = geo.hechos[sel];
    return m(G.AN, h.modulo.y1 - h.modulo.y0, h.modulo.y0);
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "baseIzq") A.pintarBase(ctx, geo, -1, e, imgs, m);
    else if (sel === "baseDer") A.pintarBase(ctx, geo, 1, e, imgs, m);
    else if (sel === "cajas") { A.pintarCaja(ctx, 0, e, m); ctx.save(); ctx.translate(0, 36); A.pintarCaja(ctx, 1, e, m); ctx.restore(); }
    else if (sel === "figura1") A.pintarFigura(ctx, geo, e, imgs, 1, m);
    else if (sel === "figura2") A.pintarFigura(ctx, geo, e, imgs, 2, m);
    else A.pintarModulo(ctx, geo, sel, e, imgs, m);
  },
  zonas(geo, sel, e) {
    if (sel === "baseIzq") return [{ k: "g:titulo", rect: A.zonaTexto(-1, 0), titulo: "Título" }, { k: "g:texto", rect: A.zonaTexto(-1, 1), titulo: "Texto" }];
    if (sel === "baseDer") return [{ k: "g:subtitulo", rect: A.zonaTexto(1, 0), titulo: "Subtítulo" }, { k: "g:texto2", rect: A.zonaTexto(1, 1), titulo: "Texto" }];
    if (sel === "cajas") return [0, 1, 2, 3].map(k => { const r = A.zonaRotulo(k >> 1, k & 1); return { k: "g:rotulo" + k, rect: { ...r, y: r.y + (k >> 1) * 36 }, titulo: "Rótulo de época" }; });
    if (sel === "figura1" || sel === "figura2") {
      const c = sel === "figura1" ? 1 : 2, z = A.zonasFigura(geo, c);
      return [{ k: "foto:" + (c === 1 ? "figuraImg" : "figuraImg2"), poly: z.pts, titulo: "Foto de esta cara" }, { k: "g:figura", rect: z.texto, titulo: "Texto de esta cara" }];
    }
    const h = geo.hechos[sel], z = A.zonasTira(h);
    return [{ k: "imagen", poly: h.ventana, titulo: "Fondo: foto, texto o dibujo" }, { k: "fecha", rect: z.fecha, titulo: "Fecha" }, { k: "titulo", rect: z.titulo, titulo: "Título" }];
  },
  ayuda: (sel) => (typeof sel === "number" ? "Así se ve por la ventana: fondo, silueta y frente · toca la ventana para el fondo, o la fecha y el título · suelta o pega (Ctrl+V) una foto · el texto largo se lee en 3D"
    : sel === "cajas" ? "Toca un rótulo para escribirlo" : sel === "figura1" || sel === "figura2" ? "Toca la figura para ponerle una foto o el centro para escribir" : "Toca la zona verde para escribir"),
  PanelPieza,
  PanelHecho,

  forma: {
    titulo: "Forma de la ventana",
    lista: G.FORMAS_VENTANA,
    defecto: FORMA0,
    mini: (e, i, forma) => G.ventanaDe({ ...forma, escala: 1 }, { x: 0, y: 0, w: 74, h: 37 }),
    escala: [0.5, 1], dy: null, dx: null,
    aviso: () => ({}),
    textoExcede: "",
    textoSueltas: "",
    nota: "La ventana se encaja sola en su lugar del frente; el rectángulo la llena entera. Las paredes, las orejas y los dobleces no cambian.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Cantidad de hechos",
    opciones: [[2, "2 · uno por teatro"], [4, "4 · dos por teatro"], [6, "6 · tres por teatro"]],
    get: (e) => e.n, set: (p, v) => ({ ...p, n: v }),
    nota: (geo) => "Ventanas de " + geo.hechos[0].ventanaRect.w + " × " + Math.round(geo.hechos[0].ventanaRect.h) + " mm. Se lee el teatro izquierdo de arriba hacia abajo y luego el derecho."
  },
  PanelGeneral,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => geo.N + " hechos · tarjeta cerrada de 15 × 20 cm",
  avisoPDF: (geo) => {
    const p = geo.hechos.filter(h => h.altoAlto);
    if (geo.hilo < G.HILO_MIN) return { titulo: "La figura queda poco sujeta", mensaje: "El hilo cruza solo " + geo.hilo.toFixed(1) + " mm de la figura por el centro: puede despegarse al girar. ¿Descargar de todos modos?" };
    return p.length ? { titulo: "Hay siluetas muy altas", mensaje: "Las siluetas de los hechos " + p.map(h => h.i + 1).join(", ") + " pasan del 55 % de la abertura: tapan buena parte del fondo. ¿Descargar de todos modos?" } : null;
  }
};
