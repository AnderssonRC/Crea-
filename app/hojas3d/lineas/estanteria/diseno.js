// diseno.js — adaptador de la «Estantería del tiempo» para el editor de Líneas
// de Tiempo Creativas: estado (ejemplo, archivo), piezas, zonas, paneles, 3D y hojas.

import { html } from "../../../lib.js";
import * as G from "./geometria.js?v=20261221";
import * as A from "./arte.js?v=20261221";
import { VistaEstanteria } from "./vista3d.js?v=20261221";
import * as E from "../comun/estado.js?v=20261218";
import { IC, Color, Rango, Segmento, Panel3DApertura } from "../comun/ui.js?v=20261218";

const FORMA0 = { tipo: "tarjeta", escala: 1, dx: 0, dy: 0 };
const IDS = G.FORMAS.map(f => f.id);
const limpiar = (f) => E.limpiarForma(f, IDS, "tarjeta", { escala: [0.5, 1], mov: 0 });

const EJEMPLO = {
  titulo: "Grandes inventos", subtitulo: "Ideas que cambiaron la vida diaria",
  sintesis: "Cada invento se apoyó en los anteriores y cambió la forma de vivir, moverse y comunicarse.",
  fichas: [
    ["3500 a. C.", "La rueda", "Facilita mover cargas y hacer vasijas."],
    ["105", "El papel", "Cai Lun mejora su fabricación en China."],
    ["1450", "La imprenta", "Los tipos móviles multiplican los libros y las ideas viajan más rápido."],
    ["1769", "La máquina de vapor", "James Watt patenta una mejora que mueve fábricas, barcos y trenes."],
    ["1879", "La bombilla", "Edison logra una lámpara eléctrica duradera."],
    ["1989", "La web", "Tim Berners-Lee propone una red de páginas enlazadas."]
  ]
};
const TEXTOS = { titulo: 120, subtitulo: 160, sintesis: 400, etiquetaSintesis: 30, nombre: 100 };
/** Los bloques guardados siempre alcanzan para dos láminas de `k` bloques. */
const juego = (k) => [...G.bloquesDe(k), ...G.bloquesDe(k)];
const entero = (v, d, a, b) => Math.round(E.numero(v, d, a, b));

function nuevo({ blanco = false, previo = null } = {}) {
  return {
    diseno: "estanteria",
    titulo: blanco ? (previo ? previo.titulo : "") : EJEMPLO.titulo, subtitulo: blanco ? "" : EJEMPLO.subtitulo,
    sintesis: blanco ? "" : EJEMPLO.sintesis, etiquetaSintesis: "Síntesis", nombre: "",
    porLamina: 3, laminas: 1, tam: "normal", respaldo: true, bloques: juego(3),
    colorHoja: "#fbf3e4", colorRespaldo: "#46704f",
    paleta: "calida", sinColor: false, instrucciones: true,
    fichas: E.fichasDe(EJEMPLO.fichas, G.TOTAL, blanco, "calida", FORMA0),
    imagenes: previo ? previo.imagenes || [] : []
  };
}
function deserializar(o) {
  if (!o || o.formato !== E.FORMATO) throw new Error("Este archivo no es de una línea de tiempo de Crea+.");
  const imagenes = E.limpiarImagenes(o), ids = new Set(imagenes.map(i => i.id)), paleta = E.PALETAS[o.paleta] ? o.paleta : "calida";
  const porLamina = entero(o.porLamina, 3, 1, G.BLOQUES_MAX), base = juego(porLamina), bs = Array.isArray(o.bloques) ? o.bloques : [];
  const e = {
    diseno: "estanteria", porLamina, laminas: entero(o.laminas, 1, 1, G.LAMINAS_MAX), tam: o.tam === "grande" ? "grande" : "normal", respaldo: o.respaldo !== false,
    bloques: base.map((q, i) => G.limpiarBloque(bs[i] && typeof bs[i] === "object" ? { ...q, ...bs[i] } : q)),
    colorHoja: E.hex(o.colorHoja, "#fbf3e4"), colorRespaldo: E.hex(o.colorRespaldo, "#46704f"),
    paleta, sinColor: !!o.sinColor, instrucciones: o.instrucciones !== false,
    fichas: E.limpiarFichas(o, G.TOTAL, paleta, ids, limpiar, FORMA0), imagenes
  };
  for (const [k, max] of Object.entries(TEXTOS)) e[k] = E.txt(o[k] ?? (k === "etiquetaSintesis" ? "Síntesis" : ""), max);
  return e;
}
const serializar = (e, conFotos) => E.serializarComun(e, conFotos, [...Object.keys(TEXTOS), "porLamina", "laminas", "tam", "respaldo", "bloques", "colorHoja", "colorRespaldo", "paleta", "sinColor", "instrucciones"]);

/* ---------- cambios a los bloques ---------- */

/** Aplica fn a los bloques de la lámina j. */
const enLamina = (p, j, fn) => { const k = p.porLamina, bs = p.bloques.slice(); bs.splice(j * k, k, ...fn(bs.slice(j * k, (j + 1) * k))); return { ...p, bloques: bs }; };
const conBloque = (p, i, fn) => ({ ...p, bloques: p.bloques.map((q, x) => (x === i ? fn(q) : q)) });

/* ---------- 3D ---------- */

const colores = (e) => ({ respaldo: e.tam === "grande" ? e.colorHoja : e.colorRespaldo });
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaEstanteria(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, A.lienzos3D(geo, e, imgs, 4), colores(e));
  v.setArmado(1); v.setApertura(105, false);
  v._general(true); v.orbita.az = 0.2; v.orbita.el = 0.28; v.orbita.dist *= 0.88;
  return v.lienzo(w, h);
}
const Panel3D = (p) => html`<${Panel3DApertura} ...${p} Vista=${VistaEstanteria} lienzos=${A.lienzos3D} colores=${colores} min=${G.APERTURA_MIN} max=${180} inicial=${100} armarEn=${90}
  extremos=${[{ icono: IC.libroCerrado, titulo: "Cerrar la tarjeta" }, { icono: IC.libroAbierto, titulo: "Abrir del todo (plana)" }]}
  acciones=${[{ icono: IC.play, texto: "90°", titulo: "Posición de lectura", fn: (v) => v.animarApertura(90) }]}
  ayuda="Arrastra una de las páginas para abrir o cerrar · toca un hecho para acercarte y leerlo · arrastra afuera para girar la vista"/>`;

/* ---------- paneles ---------- */

const mm = (esc) => (v) => (Math.round(v * esc) / 10).toString().replace(".", ",") + " cm";

/** Controles de un bloque: mover, voltear, alto y las dos caras. */
function Bloque({ i, e, geo, cambiar }) {
  const k = e.porLamina, j = Math.floor(i / k), en = i - j * k, q = geo.laminas[j].bloques[en], alto = geo.laminas[j].altos[en], f = mm(geo.escala);
  const mover = (d) => cambiar(p => enLamina(p, j, bs => { const r = bs.slice(); [r[en], r[en + d]] = [r[en + d], r[en]]; return r; }));
  return html`
    <div style="margin-top:12px;padding-top:10px;border-top:1px dashed oklch(90.5% 0.014 65);">
      <div class="lt-fila"><b style="flex:1;font-size:13px;">Bloque ${i + 1} · hechos ${2 * i + 1} y ${2 * i + 2}</b>
        <button class="lt-hb" style="height:26px;min-width:26px;padding:0 6px;" disabled=${en === 0} onClick=${() => mover(-1)} title="Subir este bloque">${IC.arriba}</button>
        <button class="lt-hb" style="height:26px;min-width:26px;padding:0 6px;" disabled=${en === k - 1} onClick=${() => mover(1)} title="Bajar este bloque">${IC.abajo}</button>
        <button class="lt-hb" style="height:26px;" onClick=${() => cambiar(p => conBloque(p, i, x => ({ ...x, a: x.b, b: x.a })))} title="Intercambiar las dos caras">Voltear</button></div>
      ${k > 1 && html`<${Rango} etiqueta="Alto" valor=${alto} min=${G.ALTO_MIN} max=${G.UTIL - G.ALTO_MIN * (k - 1)} paso="0.5" fmt=${f} onCambio=${(v) => cambiar(p => enLamina(p, j, bs => G.conAlto(bs, en, v)), "alto" + i)}/>`}
      <${Rango} etiqueta="Cara izquierda" valor=${q.b} min=${G.LADO_MIN} max=${G.LADO_MAX} paso="1" fmt=${f} onCambio=${(v) => cambiar(p => conBloque(p, i, x => G.limpiarBloque({ ...x, b: v }, "b")), "b" + i)}/>
      <${Rango} etiqueta="Cara derecha" valor=${q.a} min=${G.LADO_MIN} max=${G.LADO_MAX} paso="1" fmt=${f} onCambio=${(v) => cambiar(p => conBloque(p, i, x => G.limpiarBloque({ ...x, a: v }, "a")), "a" + i)}/>
    </div>`;
}
const NOTA_BLOQUES = "Las dos caras de un bloque suman como máximo el ancho de una página (si una crece de más, la otra se achica): así la tarjeta siempre cierra sin que nada sobresalga. Al mover un bloque, los hechos conservan su orden.";

function PanelHecho({ i, e, geo, cambiar }) {
  const h = geo.hechos[i];
  return h && html`<div class="lt-sec"><h3>El bloque de este hecho</h3><${Bloque} i=${h.bloque} e=${e} geo=${geo} cambiar=${cambiar}/><p class="lt-nota">${NOTA_BLOQUES}</p></div>`;
}
const Campo = ({ t, k, e, cambiar, campos, max, filas = 0, ph = "" }) => html`
  <label class="lt-campo"><span>${t}</span>
    ${filas ? html`<textarea class="lt-txt" rows=${filas} ref=${(el) => { campos.current["g:" + k] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}></textarea>`
      : html`<input class="lt-txt" ref=${(el) => { campos.current["g:" + k] = el; }} value=${e[k]} maxlength=${max} placeholder=${ph} onInput=${(ev) => cambiar(p => ({ ...p, [k]: ev.target.value }), k)}/>`}</label>`;

function PanelPieza({ sel, e, geo, cambiar, campos }) {
  const c = { e, cambiar, campos };
  if (sel === "resp") return html`
    <div class="lt-sec"><h3>Respaldo</h3>
      <${Color} etiqueta="Color del respaldo" valor=${e.colorRespaldo} onCambio=${(v) => cambiar(p => ({ ...p, colorRespaldo: v }), "colorRespaldo")}/>
      <p class="lt-nota">Se pega detrás de la lámina y se ve por los huecos que dejan los bloques. El pegante va solo en lo amarillo.</p>
    </div>`;
  const j = sel === "lamina1" ? 1 : 0, m = A.margenesDe(geo, j), hay = (k) => m.izq === k || m.der === k, k0 = j * e.porLamina;
  return html`
    <div class="lt-sec"><h3>Textos de los márgenes</h3>
      ${hay("titulo") && html`<${Campo} t="Título (margen izquierdo)" k="titulo" max=${120} ph="¿De qué trata tu línea de tiempo?" ...${c}/>`}
      ${hay("nombre") && html`<${Campo} t="Nombre y curso (margen izquierdo)" k="nombre" max=${100} ph="Nombre · Curso" ...${c}/>`}
      ${hay("subtitulo") && html`<${Campo} t="Subtítulo (margen derecho)" k="subtitulo" max=${160} ...${c}/>`}
      ${hay("sintesis") && html`<${Campo} t="Encabezado de la síntesis" k="etiquetaSintesis" max=${30} ...${c}/><${Campo} t="Síntesis (margen derecho)" k="sintesis" max=${400} filas=${4} ph="¿Qué une a estos hechos?" ...${c}/>`}
    </div>
    <div class="lt-sec"><h3>Bloques${geo.laminas.length > 1 ? " de esta lámina" : ""}</h3>
      ${geo.laminas[j].bloques.map((_, i) => html`<${Bloque} key=${k0 + i} i=${k0 + i} e=${e} geo=${geo} cambiar=${cambiar}/>`)}
      <div class="lt-fila" style="margin-top:12px;"><button class="lt-hb" onClick=${() => cambiar(p => enLamina(p, j, () => G.bloquesDe(p.porLamina)))}>${IC.reiniciar} Volver a las medidas del diseño</button></div>
      <p class="lt-nota">${NOTA_BLOQUES}</p>
    </div>`;
}
function PanelGeneral({ e, cambiar }) {
  const set = (k) => (v) => cambiar(p => ({ ...p, [k]: v }), k);
  return html`
    <div class="lt-campo"><span>Láminas</span>
      <${Segmento} opciones=${[[1, "Una"], [2, "Dos en columna"]]} valor=${e.laminas} onCambio=${set("laminas")}/></div>
    <p class="lt-nota">${e.laminas > 1 ? "Dos láminas, una sobre otra con el mismo lomo: el doble de alto y de hechos." : "Con dos láminas en columna se duplican el alto y los hechos."}</p>
    <div class="lt-campo"><span>Tamaño</span>
      <${Segmento} opciones=${[["normal", "Normal · 26 cm"], ["grande", "Grande · 32,5 cm"]]} valor=${e.tam} onCambio=${set("tam")}/></div>
    ${e.tam === "grande" && html`<p class="lt-nota">En grande la lámina no cabe en una hoja: los bloques se imprimen como tiras con pestañas que se pegan sobre una base de dos mitades.</p>`}
    <${Color} etiqueta="Color de la lámina" valor=${e.colorHoja} onCambio=${set("colorHoja")}/>
    ${e.tam !== "grande" && html`<${Color} etiqueta="Color del respaldo" valor=${e.colorRespaldo} onCambio=${set("colorRespaldo")}/>
      <label class="lt-chk"><input type="checkbox" checked=${e.respaldo} onChange=${(ev) => set("respaldo")(ev.target.checked)}/><span>Imprimir el respaldo (si no, usa una cartulina de 26 × 19,5 cm por lámina)</span></label>`}`;
}

/* ---------- piezas ---------- */

const LAMINA = { x0: 0, y0: 0, w: G.ANCHO, h: G.ALTO };
const jDe = (geo, sel) => (sel === "lamina1" && geo.laminas.length > 1 ? 1 : 0);
const cajaHecho = (h) => ({ x0: h.panel.x, y0: h.panel.y, w: h.panel.w, h: h.panel.h });

export default {
  id: "estanteria", nombre: "Estantería del tiempo", nivel: "Intermedio",
  desc: "Una tarjeta que se abre y levanta bloques como repisas: cada bloque muestra dos hechos. Mueve, voltea y ajusta los bloques, elige de 1 a 4, únela con otra lámina para llegar a 16 hechos o imprímela en grande.",
  piezasTxt: "Lámina y respaldo · carta",
  tituloDefecto: "Estantería del tiempo",
  comoFunciona: "Cada bloque es una tira entre dos cortes con tres dobleces: valle, monte y valle. Una cara es paralela a la página izquierda y la otra a la derecha, así que al abrir la tarjeta el bloque avanza solo, y al cerrarla se guarda. Se lee mejor abierta a 90°. El respaldo se pega detrás y le da firmeza.",

  nuevo, deserializar, serializar,
  imagenesEstado: () => [],

  claveGeo: (e) => JSON.stringify([e.bloques, e.porLamina, e.laminas, e.tam, e.respaldo, e.fichas.map(f => f.forma)]),
  construir: (e) => G.construir({ ...e, formas: e.fichas.map(f => f.forma) }),
  nHechos: (e) => 2 * e.porLamina * e.laminas,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Bloque " + (geo.hechos[i].bloque + 1) + ", cara " + (geo.hechos[i].cara === 1 ? "izquierda" : "derecha"),

  piezas: (geo, e) => [
    ...geo.laminas.map((_, j) => ({ id: "lamina" + j, nombre: geo.laminas.length > 1 ? "Lámina " + (j + 1) : "Lámina completa", caja: LAMINA })),
    ...geo.hechos.map(h => ({ id: h.i, hecho: h.i, nombre: (h.i + 1) + " · " + ((e.fichas[h.i].fecha || "").trim() || "sin fecha"), caja: cajaHecho(h) })),
    ...(geo.respaldo ? [{ id: "resp", nombre: "Respaldo", caja: LAMINA }] : [])
  ],
  cajaGrande(geo, sel) {
    const c = typeof sel === "number" ? cajaHecho(geo.hechos[sel]) : LAMINA, m = typeof sel === "number" ? 2 : 4;
    return { x0: c.x0 - m, y0: c.y0 - m, w: c.w + 2 * m, h: c.h + 2 * m };
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "resp") { A.pintarRespaldo(ctx, geo, 0, e, "editor"); return; }
    if (typeof sel !== "number") { A.pintarLamina(ctx, geo, jDe(geo, sel), e, imgs, m); return; }
    const h = geo.hechos[sel], p = h.panel;
    ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    A.pintarLamina(ctx, geo, h.lamina, e, imgs, m);
    ctx.restore();
  },
  zonas(geo, sel) {
    if (sel === "resp") return [];
    if (typeof sel !== "number") {
      const j = jDe(geo, sel), l = geo.laminas[j], m = A.margenesDe(geo, j), n = { titulo: "Título", subtitulo: "Subtítulo", nombre: "Nombre y curso", sintesis: "Síntesis" };
      return [{ k: "g:" + m.izq, rect: l.izq, titulo: n[m.izq] }, { k: "g:" + m.der, rect: l.der, titulo: n[m.der] }];
    }
    const h = geo.hechos[sel], b = A.bandas(h), o = [{ k: "imagen", poly: h.pts, titulo: "Foto, texto o dibujo" }];
    if (b.fecha) o.push({ k: "fecha", rect: b.fecha, titulo: "Fecha" });
    if (b.titulo) o.push({ k: "titulo", rect: b.titulo, titulo: "Título" });
    return o;
  },
  ayuda: (sel) => (typeof sel === "number" ? "Una cara de un bloque · toca la fecha, el título o el centro para editarlos · suelta o pega (Ctrl+V) una foto"
    : sel === "resp" ? "El respaldo por dentro: pegante solo en lo amarillo" : "La lámina abierta y plana. Toca un margen para escribir; cambia los bloques en el panel"),
  PanelPieza, PanelHecho,

  forma: {
    titulo: "Forma de la placa", lista: G.FORMAS, defecto: FORMA0,
    mini: (e, i, forma) => G.placa({ ...forma, escala: 1 }, { x: 0, y: 0, w: 63, h: 40 }),
    escala: [0.5, 1], dx: null, dy: null, aviso: () => ({}), textoExcede: "", textoSueltas: "",
    nota: "Cualquier forma sirve: se escala y se centra en su cara, a 6 mm de los dobleces y los cortes. Va impresa; no se recorta.",
    limpiar: true
  },
  cantidad: {
    etiqueta: "Bloques por lámina (2 hechos cada uno)",
    opciones: [1, 2, 3, 4].map(k => [k, String(k)]),
    get: (e) => e.porLamina, set: (p, v) => ({ ...p, porLamina: v, bloques: juego(v) }),
    nota: (geo) => geo.N + " hechos en total. Al cambiar la cantidad, los bloques vuelven a sus medidas de diseño."
  },
  PanelGeneral, Panel3D, foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: A.hojasImprimir,
  infoHojas: (geo) => { const m = A.medidas(geo); return "Abierta: " + Math.round(m.w) / 10 + " × " + Math.round(m.h) / 10 + " cm"; },
  avisoPDF: () => null
};
