// diseno.js — adaptador de la «Línea de tiempo giratoria» para el editor de
// Líneas de Tiempo Creativas (lista de piezas, zonas, paneles, 3D y hojas).

import { html, useState, useEffect, useRef } from "../../../lib.js";
import * as G from "./geometria.js?v=20261218";
import * as A from "./arte.js?v=20261218";
import * as S from "./estado.js?v=20261218";
import { VistaGiratoria } from "./vista3d.js?v=20261218";
import { IC, Color, num, TINTA3, BORDE, MORADO } from "../comun/ui.js?v=20261218";

/* ---------- 3D ---------- */

function lienzos3D(geo, e, imgs, k = 7) {
  return {
    base: A.lienzoBase(geo, e, 4, "3d"),
    tapa: A.lienzoTapa(geo, e, 8, "3d"),
    fichas: geo.fichas.map((_, i) => A.lienzoFicha(geo, i, e, imgs, k, "3d"))
  };
}
let OCULTA = null;
function foto(geo, e, imgs, w, h) {
  if (!OCULTA) {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-12000px;top:0;width:640px;height:440px;pointer-events:none;";
    document.body.appendChild(d);
    OCULTA = new VistaGiratoria(d, { interactivo: false, fondo: 0xf4ede3 });
  }
  const v = OCULTA;
  v.setModelo(geo, lienzos3D(geo, e, imgs, 5));
  v.orbita.dist = 470; v.orbita.az = 0.1; v.orbita.el = 0.28;
  v.setArmado(1);
  v.setAngulos(G.angulosAbiertos(geo.N));
  return v.lienzo(w, h);
}

function Panel3D({ geo, e, imgs, ver, onFoco }) {
  const caja = useRef(null), vista = useRef(null), anim = useRef(0);
  const [armado, setArmado] = useState(1);
  const [estado, setEstado] = useState({ a1: 0, actual: 0 });
  useEffect(() => {
    const v = new VistaGiratoria(caja.current);
    v.onCambio = (s) => setEstado({ a1: s.a1, actual: s.actual });
    vista.current = v;
    return () => { cancelAnimationFrame(anim.current); v.destruir(); vista.current = null; };
  }, []);
  useEffect(() => {
    const v = vista.current;
    v.onElegir = (i) => { onFoco(i); v.animarA1(-geo.paso * i, 200); };
    v.setModelo(geo, lienzos3D(geo, e, imgs));
    v.setArmado(armado);
    setEstado({ a1: v.a1, actual: v.actual() });
  }, [geo]);
  useEffect(() => {
    const t = setTimeout(() => { if (vista.current) vista.current.setTexturas(lienzos3D(geo, e, imgs)); }, 140);
    return () => clearTimeout(t);
  }, [e, ver]);
  function animarArmado() {
    cancelAnimationFrame(anim.current);
    const v = vista.current; v.setA1(0);
    const t0 = performance.now(), dur = 700 * (geo.N + 3);
    const paso = (t) => {
      const f = Math.min(1, (t - t0) / dur);
      setArmado(f); v.setArmado(f);
      if (f < 1) anim.current = requestAnimationFrame(paso);
      else setTimeout(() => vista.current && vista.current.abrir(), 350);
    };
    anim.current = requestAnimationFrame(paso);
  }
  const k = estado.actual, d = e.fichas[k] || {};
  const max = geo.paso * (geo.N - 1);
  return html`
    <div class="lt-3d">
      <div ref=${caja} style="position:absolute;inset:0;"></div>
      <div style="position:absolute;top:10px;left:12px;right:12px;font-size:12px;font-weight:700;color:${TINTA3};pointer-events:none;">Arrastra la ficha de arriba alrededor del centro para girarla · arrastra afuera para mirar desde otro lado · rueda para acercar</div>
      ${armado >= 0.999 && html`
        <div class="lt-tarjeta">
          <div style="font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${MORADO};">Hecho ${k + 1} de ${geo.N}</div>
          <div class="f">${d.fecha || "—"}</div>
          ${d.titulo && html`<div class="t">${d.titulo}</div>`}
          ${d.texto && html`<p>${d.texto}</p>`}
        </div>`}
      <div class="lt-3d-ctl">
        <button class="lt-hb" onClick=${animarArmado} title="Ver cómo se arma">${IC.play} Armar</button>
        <label style="flex:1;min-width:120px;"><span class="lt-lbl">Armado ${Math.round(armado * 100)} %</span>
          <input type="range" class="lt-rango" style="width:100%;" min="0" max="1" step="0.01" value=${armado} onInput=${(ev) => { cancelAnimationFrame(anim.current); setArmado(+ev.target.value); vista.current.setArmado(+ev.target.value); }}/></label>
        <span style="width:1px;height:26px;background:${BORDE};"></span>
        <button class="lt-hb" disabled=${armado < 0.999} onClick=${() => vista.current.cerrar()} title="Cerrar todas">${IC.cerrar}</button>
        <button class="lt-hb" disabled=${armado < 0.999 || k <= 0} onClick=${() => vista.current.avanzar(-1)} title="Hecho anterior">${IC.izq}</button>
        <button class="lt-hb" disabled=${armado < 0.999 || k >= geo.N - 1} onClick=${() => vista.current.avanzar(1)} title="Siguiente hecho">${IC.der}</button>
        <button class="lt-hb" disabled=${armado < 0.999} onClick=${() => vista.current.abrir()} title="Abrir todas">${IC.abrir}</button>
        <label style="flex:1;min-width:140px;"><span class="lt-lbl">Giro de H1: ${Math.round(-estado.a1)}°</span>
          <input type="range" class="lt-rango" style="width:100%;" min="0" max=${max} step="1" value=${-estado.a1} disabled=${armado < 0.999} onInput=${(ev) => vista.current.setA1(-(+ev.target.value))}/></label>
      </div>
    </div>`;
}

/* ---------- paneles de base y tapa ---------- */

function PanelPieza({ sel, e, cambiar, campos }) {
  if (sel === "base") return html`
    <div class="lt-sec">
      <h3>Base (B1) y título</h3>
      <label class="lt-campo"><span>Título de la línea de tiempo</span>
        <input class="lt-txt" ref=${(el) => { campos.current["g:titulo"] = el; }} value=${e.titulo} maxlength="120" placeholder="Va abajo, en la base" onInput=${(ev) => cambiar(p => ({ ...p, titulo: ev.target.value }), "titulo")}/></label>
      <${Color} etiqueta="Color de la base" valor=${e.colorBase} onCambio=${(v) => cambiar(p => ({ ...p, colorBase: v }), "colorBase")}/>
      <div class="lt-fila" style="margin-top:8px;">
        <${Color} etiqueta="Color del título" valor=${e.colorTitulo || A.tintaSobre(e.colorBase)} onCambio=${(v) => cambiar(p => ({ ...p, colorTitulo: v }), "colorTitulo")}/>
        ${e.colorTitulo && html`<button class="lt-hb" style="margin-top:8px;height:28px;" onClick=${() => cambiar(p => ({ ...p, colorTitulo: "" }))}>Automático</button>`}
      </div>
      <p class="lt-nota">Los números del borde marcan hasta dónde llega cada ficha al abrirla.</p>
    </div>`;
  if (sel === "tapa") return html`
    <div class="lt-sec">
      <h3>Tapa (T1) · tema</h3>
      <label class="lt-campo"><span>Tema</span>
        <input class="lt-txt" ref=${(el) => { campos.current["g:tema"] = el; }} value=${e.tema} maxlength="80" placeholder="p. ej. La independencia, Mi vida, El agua" onInput=${(ev) => cambiar(p => ({ ...p, tema: ev.target.value }), "tema")}/></label>
      <${Color} etiqueta="Color de la tapa" valor=${e.colorTapa} onCambio=${(v) => cambiar(p => ({ ...p, colorTapa: v }), "colorTapa")}/>
      <p class="lt-nota">La tapa se pega sobre H1 y gira con ella. La flecha recuerda hacia dónde se abre.</p>
    </div>`;
  return null;
}

/* ---------- adaptador ---------- */

const TITULOS_ZONA = { fecha: "Fecha", imagen: "Foto o texto", titulo: "Título", unica: "Foto o texto" };

export default {
  id: "giratoria", nombre: "Línea de tiempo giratoria", nivel: "Medio",
  desc: "Fichas apiladas alrededor de un broche: al girar la de arriba, las demás se arrastran y aparece un hecho nuevo cada vez. De 6 a 12 fichas, cada una con su forma.",
  piezasTxt: "Base, respaldo, fichas, tapa y arandela · carta",
  tituloDefecto: "Línea de tiempo giratoria",
  comoFunciona: "Las fichas van una encima de otra, unidas por un broche en el centro. H1 queda arriba y muestra el primer hecho; al girarla hacia la izquierda arrastra a las demás y va apareciendo un hecho nuevo, hasta abrir todas en círculo. Las lengüetas de cada ficha, metidas en la ranura de la de abajo, hacen el arrastre.",

  nuevo: (o) => S.estadoNuevo(o),
  deserializar: (o) => S.deserializar(o),
  serializar: (e, conFotos) => S.serializar(e, conFotos),
  imagenesEstado: () => [],

  claveGeo: (e) => e.n + "|" + JSON.stringify(e.fichas.slice(0, e.n).map(f => f.forma)),
  construir: (e) => G.construir(e.n, e.fichas.slice(0, e.n).map(f => f.forma)),
  nHechos: (e) => e.n,
  hechoDe: (id) => (typeof id === "number" ? id : null),
  nombreHecho: (geo, i) => "Ficha " + geo.fichas[i].id,

  piezas(geo, e) {
    return [
      { id: "base", nombre: "Base y título", caja: { x0: 0, y0: 0, w: A.B_ANCHO, h: A.B_ALTO } },
      { id: "tapa", nombre: "Tapa · tema", caja: { x0: -G.CENTRO, y0: -G.CENTRO, w: 2 * G.CENTRO, h: 2 * G.CENTRO } },
      ...geo.fichas.map((f, i) => ({ id: i, hecho: i, nombre: f.id + " · " + ((e.fichas[i].fecha || "").trim() || "sin fecha"), caja: G.cajaDe(f.contorno), aviso: !!(f.excede || f.sueltas) }))
    ];
  },
  cajaGrande(geo, sel) {
    if (sel === "base") return { x0: -2, y0: -2, w: A.B_ANCHO + 4, h: A.B_ALTO + 4 };
    if (sel === "tapa") return { x0: -G.CENTRO - 2, y0: -G.CENTRO - 2, w: 2 * G.CENTRO + 4, h: 2 * G.CENTRO + 4 };
    const env = G.cajaDe(geo.envolvente), b = geo.fichas[sel].caja;
    const x0 = Math.min(env.x0, b.x0) - 3, x1 = Math.max(env.x1, b.x1) + 3, y0 = Math.min(env.y0, b.y0) - 3, y1 = Math.max(G.CENTRO, b.y1) + 3;
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  },
  pintar(ctx, geo, sel, e, imgs, modo) {
    const m = modo === "mini" ? "3d" : modo;
    if (sel === "base") A.pintarBase(ctx, geo, e, m);
    else if (sel === "tapa") A.pintarTapa(ctx, geo, e, m);
    else A.pintarFicha(ctx, geo, sel, e, imgs, m);
  },
  zonas(geo, sel) {
    if (sel === "base") { const z = A.ZONA_TITULO; return [{ k: "g:titulo", rect: { x: z.x, y: z.y, w: z.ancho, h: z.alto }, titulo: "Título" }]; }
    if (sel === "tapa") return [{ k: "g:tema", circulo: { cx: 0, cy: 0, r: 30 }, titulo: "Tema" }];
    const f = geo.fichas[sel];
    return Object.entries(f.zonas || {}).map(([k, z]) => ({ k: k === "unica" ? "imagen" : k, poly: z.poly, titulo: TITULOS_ZONA[k] }));
  },
  ayuda: (sel) => (typeof sel === "number" ? "Toca la fecha, la foto o el título de la ficha para editarlos · suelta o pega (Ctrl+V) una foto · verde: zonas editables (no se imprimen)"
    : sel === "base" ? "Toca el título para escribirlo · los números del borde muestran hasta dónde llega cada ficha" : "Toca el centro para escribir el tema"),
  PanelPieza,

  forma: {
    titulo: "Forma de la ficha",
    lista: G.FORMAS,
    defecto: { tipo: "estandar", escala: 1, dy: 0 },
    mini: (e, i, forma) => G.formaAjustada(e.n, forma),
    escala: [0.6, 1.3], dy: [-20, 20], dx: null,
    aviso: (geo, i) => ({ excede: geo.fichas[i].excede, sueltas: geo.fichas[i].sueltas }),
    textoExcede: "La forma se sale de su espacio: al abrir la línea de tiempo, esta ficha tapará a sus vecinas.",
    textoSueltas: "Una parte de la forma quedó separada del centro: no se recorta. Prueba otra forma o muévela.",
    nota: "La forma solo cambia la parte de afuera: el centro, el agujero, las ranuras y las lengüetas no se tocan. La línea punteada naranja marca el espacio máximo de cada ficha.",
    limpiar: false
  },
  cantidad: {
    etiqueta: "Cantidad de fichas (hechos)", min: G.N_MIN, max: G.N_MAX, fmt: (v) => v + " fichas",
    get: (e) => e.n, set: (p, v) => ({ ...p, n: v }),
    nota: (geo) => { const t = geo.tabla; return "Cada ficha gira " + num(geo.paso) + "°." + (t ? " Ficha estándar de " + num(t.ficha_estandar[0]) + " × " + num(t.ficha_estandar[1]) + " mm; cabe un círculo de " + num(t.circulo_max) + " mm." : "") + " Al cambiar la cantidad se recalculan las ranuras, las lengüetas y el espacio de cada ficha."; }
  },
  PanelGeneral: null,

  Panel3D,
  foto,
  contarHojas: (geo, e) => A.contarHojas(geo, e.instrucciones),
  hojasImprimir: (geo, e, imgs, titulo, k, o) => A.hojasImprimir(geo, e, imgs, titulo, k, o),
  infoHojas: (geo) => { const t = geo.tabla; return geo.N + " fichas de " + (t ? num(t.ficha_estandar[0]) + " × " + num(t.ficha_estandar[1]) + " mm" : "—") + " (forma estándar) · base de 19,5 × 24,5 cm"; },
  avisoPDF: (geo) => { const p = geo.fichas.filter(f => f.excede); return p.length ? { titulo: "Hay fichas que se salen de su espacio", mensaje: "Las fichas " + p.map(f => f.id).join(", ") + " son más grandes que su espacio: al abrir la línea de tiempo se taparán entre sí. ¿Descargar de todos modos?" } : null; }
};
