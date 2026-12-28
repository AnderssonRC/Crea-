// editor.js — «Mesa de arte con video»: el docente sube imágenes, elige qué
// muestra cada una (frase, pregunta o video), las imprime por partes y comparte
// un enlace. Quien lo abre apunta la cámara a la imagen y ve su contenido encima.
//
// Privado: usuarios/{uid}/artefactos/{id}. Público, solo al crear el enlace: arte/{id}
// (textos, enlaces de video y huellas). Fotos y videos del equipo nunca se suben.

import { html, useState, useEffect, useRef, useMemo } from "../lib.js";
import { css, haceCuanto } from "../ui.js";
import { db, doc, getDoc, setDoc, deleteDoc } from "../firebase.js";
import { confirmar, avisar, notificar, copiarConAviso } from "../dialogo.js";
import { svgLinea } from "../iconos.js";
import { HOJAS } from "../hojas3d/popup3d/piezas.js";
import { crearPDF, descargar, nombreArchivo } from "../hojas3d/popup3d/plantilla.js?v=20261222";
import { marcaLista } from "../hojas3d/marca.js?v=20261218";
import { CONEXIONES, distribuciones } from "../hojas3d/murales/geometria.js?v=20261222";
import * as F from "../hojas3d/murales/foto.js?v=20261222";
import { lienzoMural, hojaMural, medidaTxt } from "../hojas3d/murales/arte.js?v=20261222";
import { hojaGuiaArte } from "./guia.js?v=20261223j";
import { crearHuella, nivelHuella, LADO_HUELLA } from "./motor.js?v=20261223j";
import { crearContenido, tieneContenido, fuenteDe, TIPOS_CONTENIDO, MODOS, ENCAJES, MOVIMIENTOS, FONDOS } from "./contenido.js?v=20261227b";

/** Qué debe saber el docente de cada página de video. */
const NOTAS = {
  youtube: "¿El video es tuyo? Súbelo a YouTube como «No listado»: es gratis y solo lo ve quien tenga el enlace.",
  vimeo: "En Vimeo, el video debe permitir insertarse en otras páginas (Privacidad → Insertar). Empieza solo al apuntar.",
  drive: "En Drive, el archivo debe estar compartido como «Cualquier persona con el enlace». Se reproduce al tocarlo.",
  spotify: "Se reproduce al tocarlo. Sin una cuenta de Spotify abierta en el navegador puede sonar solo una muestra de unos 30 segundos.",
  archive: "Se reproduce al tocarlo. Lo que se sube a Archive.org es público.",
  streamable: "Se reproduce al tocarlo. Con la cuenta gratuita, Streamable borra los videos a los 90 días.",
  directo: "Enlace directo al archivo de video. Empieza solo al apuntar."
};
function avisoEnlace(u) {
  if (/spotify\.link|spotify\.app\.link/i.test(u)) return "Ese es un enlace corto. Ábrelo en el navegador y copia la dirección completa que aparece arriba.";
  if (/tiktok\.com/i.test(u)) return "TikTok no deja ver sus videos dentro de otra página: manda a su aplicación. Si el video es tuyo, súbelo a YouTube como «No listado».";
  if (/drive\.google\.com\/drive/i.test(u)) return "Ese enlace es de una carpeta. Abre el archivo y copia su enlace.";
  return "Ese enlace no se reconoce. Copia el del video, no el de la página principal ni el del perfil.";
}
import { PanelRespuestas } from "./respuestas.js?v=20261227b";
import { abrirVisor, mensajeCamara } from "./visor.js?v=20261227b";
import { MESA, TIPO, MAX_PIEZAS, CANTIDADES, idLargo, estadoNuevo, piezaNueva, repartir, comoMural, geoDe, claveDe, serializar, deserializar, listas, documentoPublico } from "./estado.js?v=20261227b";

const MAX_NUBE = 850000;
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)", NARANJA = "oklch(62% 0.17 48)", ROJO = "oklch(48% 0.16 25)";
const sv = (d, t = 17) => svgLinea(html`<path d=${d}/>`, t);
const IC = {
  volver: sv("M15 18l-6-6 6-6"), mas: sv("M12 5v14 M5 12h14", 22), borrar: sv("M4 7h16 M9 7V4.5h6V7 M6.5 7l1 13h9l1-13", 16), camara: sv("M4 8h3.5L9 5.5h6L16.5 8H20v11H4z M12 16.5a3.3 3.3 0 100-6.6 3.3 3.3 0 000 6.6z"),
  compartir: sv("M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1 M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"), foto: sv("M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z M20.5 15.5l-5-5L4 19.5", 40)
};

css("v-arte", `
  .ar{min-height:var(--alto-vista,100vh);background:${FONDO};color:${TINTA};display:flex;flex-direction:column;}
  .ar button:focus-visible,.ar input:focus-visible,.ar textarea:focus-visible,.ar select:focus-visible{outline:2.5px solid ${NARANJA};outline-offset:2px;}
  .ar-barra{display:flex;align-items:center;gap:10px;padding:10px clamp(12px,2vw,22px);background:${CAFE_OSC};color:oklch(95% 0.01 70);position:sticky;top:0;z-index:30;flex-wrap:wrap;}
  .ar-titulo{flex:1;min-width:170px;max-width:440px;background:oklch(28% 0.04 44);border:1.5px solid oklch(36% 0.05 45);color:oklch(97% 0.01 70);border-radius:10px;padding:9px 12px;font-size:14.5px;font-weight:700;} .ar-titulo::placeholder{color:oklch(76% 0.03 60);}
  .ar-b{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:none;border-radius:10px;padding:9px 13px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;} .ar-b:disabled{opacity:.55;cursor:default;}
  .ar-osc{background:oklch(30% 0.045 45);color:oklch(94% 0.02 70);} .ar-osc:hover:not(:disabled){background:oklch(36% 0.055 45);}
  .ar-prim{background:oklch(54% 0.16 45);color:#fff;} .ar-prim:hover:not(:disabled){background:oklch(49% 0.155 44);}
  .ar-sua{background:${PAPEL};border:1.5px solid ${BORDE};color:${TINTA};} .ar-sua:hover:not(:disabled){border-color:${NARANJA};}
  .ar-cuerpo{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 370px;}
  .ar-tira{display:flex;gap:10px;padding:14px 16px;overflow-x:auto;border-bottom:1px solid ${BORDE};}
  .ar-mini{flex:none;width:96px;height:72px;border-radius:10px;border:2.5px solid ${BORDE};padding:0;background:oklch(93% 0.016 70);cursor:pointer;overflow:hidden;display:flex;align-items:center;justify-content:center;color:${CAFE};} .ar-mini img{width:100%;height:100%;object-fit:cover;display:block;} .ar-mini.on{border-color:${NARANJA};}
  .ar-pest{display:flex;gap:6px;padding:12px 16px 0;flex-wrap:wrap;}
  .ar-vista{padding:16px;display:flex;justify-content:center;} .ar-marco{position:relative;box-shadow:0 6px 24px oklch(30% 0.04 50 / .24);background:#fff;overflow:hidden;} .ar-marco canvas,.ar-marco > img{display:block;width:100%;height:100%;}
  .ar-hojas{padding:16px;display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));} .ar-hojas img{width:100%;display:block;background:#fff;box-shadow:0 4px 14px oklch(30% 0.04 50 / .16);}
  .ar-panel{background:${PAPEL};border-left:1px solid ${BORDE};} @media (min-width:961px){.ar-panel{position:sticky;top:56px;height:calc(var(--alto-vista,100vh) - 56px);overflow-y:auto;}}
  @media (max-width:960px){.ar-cuerpo{grid-template-columns:minmax(0,1fr);} .ar-panel{border-left:none;border-top:1px solid ${BORDE};}}
  .ar-sec{padding:16px 18px;border-bottom:1px solid ${BORDE};} .ar-sec h2{margin:0 0 10px;font-size:15px;font-weight:800;}
  .ar-l{display:block;font-size:13px;font-weight:700;color:${TINTA2};margin-top:11px;} .ar-c{display:block;box-sizing:border-box;width:100%;margin-top:4px;padding:9px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:inherit;font-size:14px;font-weight:500;color:${TINTA};resize:vertical;}
  .ar-l input[type=range]{width:100%;accent-color:${NARANJA};}
  .ar-n{font-size:13px;line-height:1.5;color:${TINTA2};margin:9px 0 0;font-weight:500;}
  .ar-seg{display:flex;border:1.5px solid ${BORDE};border-radius:10px;overflow:hidden;} .ar-seg button{flex:1;border:none;background:${PAPEL};padding:9px 6px;font:inherit;font-size:13px;font-weight:800;color:${TINTA2};cursor:pointer;} .ar-seg button + button{border-left:1px solid ${BORDE};} .ar-seg button.on{background:oklch(93% 0.055 60);color:oklch(38% 0.1 45);}
  .ar-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;} .ar-chips button{min-width:38px;min-height:36px;border:1.5px solid ${BORDE};background:${PAPEL};border-radius:9px;font:inherit;font-size:13px;font-weight:800;color:${TINTA2};cursor:pointer;padding:5px 9px;} .ar-chips button.on{border-color:${NARANJA};background:oklch(94% 0.05 60);color:oklch(38% 0.1 45);}
  .ar-op{display:flex;align-items:center;gap:8px;margin-top:6px;} .ar-op .ar-c{margin:0;} .ar-op input[type=radio]{width:19px;height:19px;accent-color:oklch(48% 0.12 150);flex:none;}
  .ar-est{border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.45;font-weight:600;}
  .ar-inicio{flex:1;display:flex;align-items:center;justify-content:center;padding:24px;} .ar-soltar{max-width:560px;width:100%;box-sizing:border-box;border:2.5px dashed oklch(75% 0.09 60);border-radius:18px;background:${PAPEL};padding:44px 26px;text-align:center;cursor:pointer;font:inherit;color:${TINTA};} .ar-soltar:hover{border-color:${NARANJA};}
  .ar-modal{position:fixed;inset:0;z-index:1500;background:oklch(20% 0.02 50 / .55);display:flex;align-items:center;justify-content:center;padding:16px;} .ar-modal > div{background:${PAPEL};border-radius:16px;padding:22px;width:100%;max-width:500px;max-height:86vh;overflow:auto;box-sizing:border-box;} .ar-modal h2{font-family:'Fraunces',serif;font-weight:600;font-size:22px;margin:0 0 8px;}
  .ar-fila{display:flex;gap:9px;flex-wrap:wrap;margin-top:14px;}
`);

const Seg = ({ op, v, on, rotulo }) => html`<div class="ar-seg" role="group" aria-label=${rotulo}>${op.map(([k, n]) => html`<button key=${k} type="button" class=${k === v ? "on" : ""} aria-pressed=${k === v} onClick=${() => on(k)}>${n}</button>`)}</div>`;
const Rango = ({ n, v, min = 0, max = 1, on }) => html`<label class="ar-l">${n}<input type="range" min=${min} max=${max} step="0.01" value=${v} onInput=${(ev) => on(+ev.target.value)}/></label>`;
const elegir = (accept, multiple = false) => new Promise(ok => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple; i.onchange = () => ok([...i.files]); i.click(); });
const leerDataURL = (b) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(b); });
async function cargarImagen(blob) {
  const im = new Image(); im.src = URL.createObjectURL(blob);
  try { await im.decode(); } catch { URL.revokeObjectURL(im.src); throw new Error("No se pudo leer «" + (blob.name || "la imagen") + "». Usa JPG, PNG o WebP (las fotos HEIC del iPhone hay que convertirlas a JPG)."); }
  return im;
}
const enlaceDe = (id) => new URL("ver.html?v=" + id, location.href.split("#")[0]).href;
/** Lectura de arte/{id}; sin permiso o sin documento = no hay enlace. */
const existeEnlace = async (id) => { try { return (await getDoc(doc(db, "arte", id))).exists(); } catch (err) { if (err.code === "permission-denied") return false; throw err; } };
/** Quita el enlace público de un artefacto (también lo usa la mesa al eliminar). */
export async function quitarEnlace(id) { if (await existeEnlace(id)) await deleteDoc(doc(db, "arte", id)); }

/* ---------- vista previa: la imagen con su contenido en movimiento ---------- */
function Previa({ p, img, local }) {
  const marco = useRef(null), lienzo = useRef(null), capa = useRef(null), vista = useRef(null), [ancho, setAncho] = useState(600);
  const m = comoMural(p), geo = geoDe(p), ar = geo.W / geo.H, w = Math.min(ancho, 620 * ar), wAhora = useRef(w); wAhora.current = w;
  useEffect(() => { const caja = marco.current.parentElement, ro = new ResizeObserver(() => setAncho(caja.clientWidth - 32)); ro.observe(caja); return () => ro.disconnect(); }, []);
  useEffect(() => { const c = lienzo.current; if (!c || !img) return; const f = lienzoMural(m, geo, null, new Map([[p.foto.img, img]]), 1000); c.width = f.width; c.height = f.height; c.getContext("2d").drawImage(f, 0, 0); }, [claveDe(p), img]);
  const clave = JSON.stringify([p.contenido.tipo, p.contenido[p.contenido.tipo], ar.toFixed(3), local]);
  const escalar = () => { if (vista.current) vista.current.el.style.transform = "scale(" + wAhora.current / vista.current.w + ")"; };
  useEffect(() => {
    if (!tieneContenido(p.contenido, local)) return;
    const t = setTimeout(() => { const v = crearContenido(p.contenido, ar, { previa: true, local }); vista.current = v; capa.current.append(v.el); escalar(); v.entrar(); }, 250);
    return () => { clearTimeout(t); if (vista.current) vista.current.destruir(); vista.current = null; };
  }, [clave]);
  useEffect(escalar, [w]);
  return html`<div class="ar-vista"><div class="ar-marco" ref=${marco} style=${`width:${w}px;height:${w / ar}px;`}>${img ? html`<canvas ref=${lienzo}></canvas>` : p.mini && html`<img src=${p.mini} alt=""/>`}<div ref=${capa}></div></div></div>`;
}

function Hojas({ p, img, titulo }) {
  const [urls, setUrls] = useState([]), clave = [claveDe(p), p.hoja, p.conexion, p.cols, p.filas, p.giro, titulo].join();
  useEffect(() => {
    let vivo = true; const t = setTimeout(async () => {
      await marcaLista; const m = comoMural(p), geo = geoDe(p), im = new Map([[p.foto.img, img]]), k = 18, out = [];
      for (let i = -1; i < geo.partes.length && vivo; i++) { out.push((i < 0 ? hojaGuiaArte(m, geo, null, im, k, titulo) : hojaMural(m, geo, null, im, i, k, titulo)).toDataURL("image/jpeg", 0.85)); setUrls(out.slice()); await new Promise(r => setTimeout(r, 0)); }
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [clave, img]);
  return html`<div class="ar-hojas">${urls.map((u, i) => html`<img key=${i} src=${u} alt=${i ? "Hoja " + i : "Hoja guía"}/>`)}</div>`;
}

export default function EditorArte({ sesion, artefactoId, onSalir }) {
  const uidU = sesion.user.uid;
  const [e, setE] = useState(estadoNuevo), [cargando, setCargando] = useState(!!artefactoId), [creado, setCreado] = useState(0), [guardado, setGuardado] = useState(0), [sucio, setSucio] = useState(false);
  const [sel, setSel] = useState(""), [vista, setVista] = useState("previa"), [ocupado, setOcupado] = useState(""), [calc, setCalc] = useState({ id: "", pct: 0, error: "" }), [enlace, setEnlace] = useState(false), [modal, setModal] = useState(false), [verResp, setVerResp] = useState(false), [, repintar] = useState(0);
  const idDoc = useRef(artefactoId || idLargo()), imgs = useRef(new Map()), blobs = useRef(new Map()), videos = useRef(new Map()), visor = useRef(null), actual = useRef(e); actual.current = e;
  const p = e.piezas.find(q => q.id === sel) || e.piezas[0] || null, img = p && imgs.current.get(p.foto.img), local = p ? videos.current.get(p.id) || "" : "", geo = p && geoDe(p);

  const cambiar = (fn) => { setE(fn); setSucio(true); };
  const enPieza = (id, c) => cambiar(a => ({ ...a, piezas: a.piezas.map(q => (q.id === id ? { ...q, ...(typeof c === "function" ? c(q) : c) } : q)) }));
  const poner = (c) => enPieza(p.id, c), ponerFoto = (c) => enPieza(p.id, q => ({ foto: { ...q.foto, ...c } }));
  const ponerCont = (c) => enPieza(p.id, q => ({ contenido: { ...q.contenido, [q.contenido.tipo]: { ...q.contenido[q.contenido.tipo], ...c } } }));

  useEffect(() => {
    if (!artefactoId) return; let vivo = true;
    (async () => {
      try {
        const s = await getDoc(doc(db, "usuarios", uidU, "artefactos", artefactoId)); if (!vivo) return;
        if (!s.exists() || s.data().tipo !== TIPO) { await avisar("Puede que se haya eliminado.", "No se encontró este artefacto"); onSalir(); return; }
        const d = s.data(); setE(deserializar(JSON.parse(d.contenido || "{}")).e); setCreado(d.creado || 0); setGuardado(d.editado || 0);
        existeEnlace(artefactoId).then(x => vivo && setEnlace(x)).catch(() => {});
      } catch (err) { console.error(err); if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir"); onSalir(); } } finally { if (vivo) setCargando(false); }
    })();
    return () => { vivo = false; };
  }, []);
  useEffect(() => { if (!sucio) return; const f = (ev) => { ev.preventDefault(); ev.returnValue = ""; }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [sucio]);
  useEffect(() => () => { if (visor.current) visor.current.cerrar(); for (const i of imgs.current.values()) URL.revokeObjectURL(i.src); for (const v of videos.current.values()) URL.revokeObjectURL(v); }, []);

  /* --- huellas: una a la vez, cuando el encuadre queda quieto --- */
  const pendiente = e.piezas.find(q => imgs.current.has(q.foto.img) && q.claveHuella !== claveDe(q)), claveP = pendiente ? pendiente.id + claveDe(pendiente) : "";
  useEffect(() => {
    if (!claveP) return; let vivo = true;
    const q = pendiente, clave = claveDe(q), t = setTimeout(async () => {
      const g = geoDe(q), im = new Map([[q.foto.img, imgs.current.get(q.foto.img)]]), m = comoMural(q); setCalc({ id: q.id, pct: 0, error: "" });
      let r = { huella: "", puntos: 0, guia: 0 }, error = "";
      try { r = await crearHuella(lienzoMural(m, g, null, im, LADO_HUELLA), (x) => vivo && setCalc({ id: q.id, pct: Math.round(x), error: "" })); } catch (err) { console.error(err); error = "No se pudo preparar esta imagen para la cámara. Prueba con otra o recarga la página."; }
      if (!vivo) return;
      const c = lienzoMural(m, g, null, im, 220); setCalc({ id: error ? q.id : "", pct: 0, error });
      enPieza(q.id, { ...r, claveHuella: clave, mini: c.toDataURL("image/jpeg", 0.7) });
    }, 900);
    return () => { vivo = false; clearTimeout(t); };
  }, [claveP]);

  async function agregar(archivos) {
    const fotos = archivos.filter(a => /^image\//.test(a.type)), cupo = MAX_PIEZAS - actual.current.piezas.length;
    if (!fotos.length) { if (archivos.length) avisar("Ese archivo no es una imagen."); return; }
    for (const a of fotos.slice(0, cupo)) {
      try { const im = await cargarImagen(a), id = idLargo().slice(0, 10); imgs.current.set(id, im); blobs.current.set(id, a); const n = piezaNueva({ id, w: im.naturalWidth, h: im.naturalHeight }, a.name.replace(/\.\w+$/, "")); cambiar(x => ({ ...x, piezas: [...x.piezas, n] })); setSel(n.id); setVista("previa"); } catch (err) { await avisar(err.message); }
    }
    if (fotos.length > cupo) avisar("Cada enlace lleva hasta " + MAX_PIEZAS + " imágenes. Para las demás, crea otro.");
  }
  const subir = async () => agregar(await elegir("image/*", true));
  async function cambiarFoto() {
    const [a] = await elegir("image/*"); if (!a) return;
    try { const im = await cargarImagen(a), id = idLargo().slice(0, 10), f = { ...p.foto, img: id, w: im.naturalWidth, h: im.naturalHeight }; imgs.current.set(id, im); blobs.current.set(id, a); const igual = Math.abs(f.w / f.h - p.foto.w / p.foto.h) < 0.01; poner(q => ({ foto: igual ? f : { ...f, zoom: 1, fx: 0.5, fy: 0.5 }, ...(igual ? {} : repartir({ ...q, foto: f }, q.cols * q.filas)) })); } catch (err) { avisar(err.message); }
  }
  async function quitar() { if (await confirmar({ titulo: "¿Quitar esta imagen?", mensaje: "Se quita también lo que muestra.", aceptar: "Quitar", peligro: true })) { cambiar(a => ({ ...a, piezas: a.piezas.filter(q => q.id !== p.id) })); setSel(""); } }
  async function videoLocal() { const [a] = await elegir("video/*"); if (!a) return; const v = videos.current.get(p.id); if (v) URL.revokeObjectURL(v); videos.current.set(p.id, URL.createObjectURL(a)); repintar(n => n + 1); }
  const quitarLocal = () => { URL.revokeObjectURL(local); videos.current.delete(p.id); repintar(n => n + 1); };

  /* --- probar, PDF, guardar y compartir --- */
  const tituloFinal = () => e.titulo.trim() || "Arte con video";
  async function probar() {
    const ps = e.piezas.filter(q => q.huella && tieneContenido(q.contenido, videos.current.get(q.id)));
    if (!ps.length) { avisar("Primero escribe la frase o la pregunta, o pon el video de una imagen."); return; }
    try { visor.current = await abrirVisor({ piezas: ps.map(q => { const g = geoDe(q); return { ar: g.W / g.H, contenido: q.contenido, local: videos.current.get(q.id) || "" }; }), huellas: ps.map(q => q.huella), alCerrar: () => { visor.current = null; } }); }
    catch (err) { console.error(err); avisar(mensajeCamara(err), "No se pudo abrir la cámara"); }
  }
  async function pdf(ev) {
    const ancla = ev.currentTarget; if (!img) { avisar("Las fotos no se guardan en la nube. Elige de nuevo la foto para imprimirla.", "Falta la foto"); return; }
    setOcupado("Preparando…"); await new Promise(r => setTimeout(r, 30));
    try {
      await marcaLista; const m = comoMural(p), im = new Map([[p.foto.img, img]]), rec = F.claveFoto(m.foto, geo) ? await F.procesar(m.foto, img, geo) : null, titulo = p.nombre.trim() || tituloFinal(), out = [];
      const meter = async (c) => { const b = await new Promise((ok, mal) => c.toBlob(x => (x ? ok(x) : mal(new Error("Sin memoria"))), "image/jpeg", 0.92)); out.push({ jpg: new Uint8Array(await b.arrayBuffer()), width: c.width, height: c.height }); c.width = c.height = 1; };
      await meter(hojaGuiaArte(m, geo, rec, im, 80, titulo));
      for (const q of geo.partes) { setOcupado("Hoja " + q.n + " de " + geo.partes.length); await new Promise(r => setTimeout(r, 0)); await meter(hojaMural(m, geo, rec, im, q.i, 300 / 2.54, titulo)); }
      descargar(crearPDF(out, geo.pag, titulo), nombreArchivo(titulo, ".pdf")); notificar("PDF descargado (" + out.length + " hojas)", ancla);
    } catch (err) { console.error(err); avisar("Prueba con menos hojas o cierra otras pestañas.", "No se pudo crear el PDF"); } finally { setOcupado(""); }
  }
  /** Guarda en privado y, si ya hay enlace (o se pide), actualiza lo público. */
  async function guardar(ancla, publicar = enlace) {
    const titulo = tituloFinal(), ahora = Date.now(), contenido = JSON.stringify(serializar({ ...e, titulo })), publico = documentoPublico(e, uidU, titulo); setOcupado("guardar");
    try {
      if (contenido.length > MAX_NUBE) { await avisar("Estas imágenes tienen mucho detalle. Quita una y ponla en otro arte con video.", "No cabe en la nube"); return false; }
      if (publicar && !listas(e).length) { await avisar("El enlace quedaría sin nada que mostrar. Si ya no lo quieres, usa «Quitar enlace» en Compartir.", "Ninguna imagen está lista"); return false; }
      await setDoc(doc(db, "usuarios", uidU, "artefactos", idDoc.current), { titulo, mesa: MESA, tipo: TIPO, contenido, miniatura: (e.piezas.find(q => q.mini) || {}).mini || "", creado: creado || ahora, editado: ahora });
      setCreado(creado || ahora); setGuardado(ahora); if (actual.current === e) setSucio(false);
      history.replaceState(null, "", "#/" + MESA + "/" + TIPO + "?a=" + idDoc.current);
      if (publicar) {
        try { await setDoc(doc(db, "arte", idDoc.current), publico); setEnlace(true); }
        catch (err) { console.error(err); await avisar(err.code === "permission-denied" ? "Se guardó en tus artefactos, pero falta publicar las reglas nuevas: copia el archivo firestore.rules en la consola de Firebase → Firestore Database → Reglas → Publicar." : "Se guardó en tus artefactos, pero el enlace no se actualizó. Revisa tu conexión.", "El enlace no se pudo crear"); return false; }
      }
      notificar(publicar ? "Guardado y enlace al día" : "Guardado en tus artefactos", ancla); return true;
    } catch (err) { console.error(err); notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error"); return false; } finally { setOcupado(""); }
  }
  async function borrarEnlace(ev) {
    const ancla = ev.currentTarget; if (!(await confirmar({ titulo: "¿Quitar el enlace?", mensaje: "Quien lo tenga ya no podrá ver nada. Tu trabajo y las respuestas recibidas se conservan.", aceptar: "Quitar enlace", peligro: true }))) return;
    try { await quitarEnlace(idDoc.current); setEnlace(false); } catch (err) { console.error(err); notificar("No se pudo quitar. Revisa tu conexión.", ancla, "error"); }
  }
  async function bajarAjustes() { const fotos = []; for (const q of e.piezas) if (blobs.current.has(q.foto.img)) fotos.push({ id: q.foto.img, data: await leerDataURL(blobs.current.get(q.foto.img)) }); descargar(new Blob([JSON.stringify(serializar({ ...e, titulo: tituloFinal() }, fotos))], { type: "application/json" }), nombreArchivo(tituloFinal(), ".crea.json")); }
  async function abrirAjustes() {
    const [a] = await elegir(".json,application/json"); if (!a) return;
    try { const r = deserializar(JSON.parse(await a.text())); for (const i of r.imagenes) { const b = await (await fetch(i.data)).blob(); imgs.current.set(i.id, await cargarImagen(b)); blobs.current.set(i.id, b); } cambiar(() => r.e); setSel(""); } catch (err) { avisar(err instanceof SyntaxError ? "El archivo está dañado o no es un archivo de ajustes." : err.message); }
  }
  async function salir() { if (sucio && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios desde la última vez que guardaste se perderán.", aceptar: "Salir", peligro: true }))) return; onSalir(); }

  if (cargando) return html`<div class="ar"><p style="margin:auto;font-weight:700;">Abriendo…</p></div>`;
  const hay = e.piezas.length > 0, c = p && p.contenido, calculando = p && (calc.id === p.id && !calc.error || (img && p.claveHuella !== claveDe(p))), nivel = p && p.huella ? nivelHuella(p) : -1, faltan = e.piezas.filter(q => !listas(e).includes(q)), soloLocal = e.piezas.filter(q => q.contenido.tipo === "video" && videos.current.has(q.id));
  const ppp = p ? F.pppFoto(comoMural(p).foto, geo.W, geo.H) : 0, url = enlaceDe(idDoc.current), fuente = c ? fuenteDe(c.video.url) : null;
  return html`<div class="ar" onDragOver=${(ev) => ev.preventDefault()} onDrop=${(ev) => { ev.preventDefault(); agregar([...ev.dataTransfer.files]); }}>
    <div class="ar-barra">
      <button class="ar-b ar-osc" onClick=${salir}>${IC.volver} Mesa</button>
      <input class="ar-titulo" value=${e.titulo} maxlength="120" aria-label="Nombre" placeholder="Nombre (lo ve quien abre el enlace)" onInput=${(ev) => { const t = ev.target.value; cambiar(a => ({ ...a, titulo: t })); }}/>
      <span style="flex:1;font-size:12.5px;font-weight:600;color:oklch(80% 0.03 60);">${sucio ? "Cambios sin guardar" : guardado ? "Guardado " + haceCuanto(guardado) : ""}</span>
      ${hay ? html`<button class="ar-b ar-osc" disabled=${!!ocupado} onClick=${(ev) => guardar(ev.currentTarget)}>${ocupado === "guardar" ? "Guardando…" : "Guardar"}</button>
        <button class="ar-b ar-osc" onClick=${probar}>${IC.camara} Probar con la cámara</button>
        ${guardado > 0 && html`<button class="ar-b ar-osc" onClick=${() => setVerResp(true)}>Respuestas</button>`}
        <button class="ar-b ar-prim" onClick=${() => setModal(true)}>${IC.compartir} Compartir</button>` : html`<button class="ar-b ar-osc" onClick=${abrirAjustes}>Abrir archivo de ajustes</button>`}
    </div>
    ${!hay ? html`<div class="ar-inicio"><button class="ar-soltar" onClick=${subir}><span style="color:${NARANJA};">${IC.foto}</span><h1 style="font-family:'Fraunces',serif;font-weight:600;font-size:27px;margin:12px 0 8px;">Sube una o varias imágenes</h1><span style="font-size:15px;line-height:1.5;color:${TINTA2};">También puedes arrastrarlas aquí. Funcionan mejor las que tienen muchos detalles y contrastes; un dibujo de pocas líneas o un fondo liso cuesta reconocerlo.</span></button></div>` : html`<div class="ar-cuerpo">
      <section style="min-width:0;">
        <div class="ar-tira">${e.piezas.map((q, i) => html`<button key=${q.id} class=${"ar-mini" + (q === p ? " on" : "")} aria-pressed=${q === p} aria-label=${"Imagen " + (i + 1) + (q.nombre ? ": " + q.nombre : "")} title=${q.nombre} onClick=${() => setSel(q.id)}>${imgs.current.has(q.foto.img) || q.mini ? html`<img src=${q.mini || imgs.current.get(q.foto.img).src} alt=""/>` : i + 1}</button>`)}
          ${e.piezas.length < MAX_PIEZAS && html`<button class="ar-mini" style="border-style:dashed;" aria-label="Agregar imagen" title="Agregar imagen" onClick=${subir}>${IC.mas}</button>`}</div>
        <div class="ar-pest"><div style="width:min(100%,340px);"><${Seg} rotulo="Vista" op=${[["previa", "Lo que se verá"], ["hojas", "Hojas para imprimir"]]} v=${vista} on=${setVista}/></div><span style="flex:1;"></span><button class="ar-b ar-prim" disabled=${!!ocupado} onClick=${pdf}>${ocupado && ocupado !== "guardar" ? ocupado : "Descargar PDF de esta imagen"}</button></div>
        ${vista === "previa" ? html`<${Previa} key=${p.id} p=${p} img=${img} local=${local}/>` : img ? html`<${Hojas} key=${p.id} p=${p} img=${img} titulo=${p.nombre.trim() || tituloFinal()}/>` : html`<p class="ar-n" style="padding:16px;">Elige de nuevo la foto para ver e imprimir sus hojas.</p>`}
      </section>
      <aside class="ar-panel">
        <div class="ar-sec"><h2>Qué aparece sobre la imagen</h2>
          <${Seg} rotulo="Tipo" op=${Object.entries(TIPOS_CONTENIDO)} v=${c.tipo} on=${(t) => poner({ contenido: { ...c, tipo: t } })}/>
          ${c.tipo === "frase" && html`<label class="ar-l">Frase<textarea class="ar-c" rows="3" maxlength="280" value=${c.frase.texto} onInput=${(ev) => ponerCont({ texto: ev.target.value })}></textarea></label>
            <label class="ar-l">Movimiento<select class="ar-c" value=${c.frase.movimiento} onChange=${(ev) => ponerCont({ movimiento: ev.target.value })}>${Object.entries(MOVIMIENTOS).map(([k, n]) => html`<option key=${k} value=${k}>${n}</option>`)}</select></label>
            <div style="margin-top:11px;"><${Seg} rotulo="Fondo" op=${Object.entries(FONDOS)} v=${c.frase.fondo} on=${(v) => ponerCont({ fondo: v })}/></div>`}
          ${c.tipo === "pregunta" && html`<label class="ar-l">Pregunta<textarea class="ar-c" rows="2" maxlength="280" value=${c.pregunta.texto} onInput=${(ev) => ponerCont({ texto: ev.target.value })}></textarea></label>
            <div style="margin-top:11px;"><${Seg} rotulo="Cómo se responde" op=${Object.entries(MODOS)} v=${c.pregunta.modo} on=${(v) => ponerCont({ modo: v })}/></div>
            ${c.pregunta.modo === "abierta" ? html`<p class="ar-n">Quien responde escribe su nombre y su respuesta. Las lees en «Respuestas», arriba.</p>` : html`<div class="ar-l">Opciones (si quieres). Marca la correcta.</div>
            ${c.pregunta.opciones.map((o, i) => html`<div key=${i} class="ar-op"><input type="radio" name="correcta" aria-label=${"La opción " + (i + 1) + " es la correcta"} checked=${c.pregunta.correcta === i} disabled=${!o.trim()} onChange=${() => ponerCont({ correcta: i })}/><input class="ar-c" maxlength="80" aria-label=${"Opción " + (i + 1)} placeholder=${"Opción " + (i + 1)} value=${o} onInput=${(ev) => ponerCont({ opciones: c.pregunta.opciones.map((x, j) => (j === i ? ev.target.value : x)), ...(!ev.target.value.trim() && c.pregunta.correcta === i ? { correcta: -1 } : {}) })}/></div>`)}`}
            <label class="ar-l">Lo que se lee después de responder<textarea class="ar-c" rows="2" maxlength="280" value=${c.pregunta.respuesta} onInput=${(ev) => ponerCont({ respuesta: ev.target.value })}></textarea></label>`}
          ${c.tipo === "video" && html`<label class="ar-l">Enlace del video o audio<input class="ar-c" type="url" maxlength="500" placeholder="Pega aquí el enlace" value=${c.video.url} onInput=${(ev) => ponerCont({ url: ev.target.value })}/></label>
            ${c.video.url.trim() && !fuente && html`<p class="ar-n" style="color:${ROJO};">${avisoEnlace(c.video.url)}</p>`}
            ${geo.H > geo.W && (local || (fuente && !fuente.tocable)) && html`<div class="ar-l">En esta hoja vertical</div><div style="margin-top:5px;"><${Seg} rotulo="Cómo ocupa la hoja" op=${Object.entries(ENCAJES)} v=${c.video.encaje} on=${(v) => ponerCont({ encaje: v })}/></div>
              ${c.video.encaje === "llenar" && !(fuente && fuente.corto && !local) && html`<p class="ar-n">Si el video es horizontal, se ve la parte del centro y se recortan los lados.</p>`}`}
            <p class="ar-n">${(fuente && NOTAS[fuente.tipo]) || NOTAS.youtube}</p>
            <p class="ar-n">Sirven enlaces de YouTube, Vimeo, Drive, Spotify, Archive.org, Cloudinary, Streamable o un archivo .mp4. Todo se reproduce dentro de la página.</p>
            ${local ? html`<p class="ar-n"><b>Usando un video de este equipo.</b> Sirve para probar aquí; no viaja en el enlace.</p><button class="ar-b ar-sua" style="margin-top:8px;" onClick=${quitarLocal}>Dejar de usarlo</button>` : html`<button class="ar-b ar-sua" style="margin-top:10px;" onClick=${videoLocal}>Probar con un video de este equipo</button>`}`}
        </div>
        <div class="ar-sec"><h2>Reconocimiento con la cámara</h2>
          ${calc.id === p.id && calc.error ? html`<div class="ar-est" style="background:oklch(95% 0.035 25);color:${ROJO};">${calc.error}</div>` : calculando ? html`<div class="ar-est" role="status" style="background:oklch(95.5% 0.02 70);">Preparando la imagen… ${calc.id === p.id && calc.pct ? calc.pct + " %" : ""}</div>`
            : nivel === 2 ? html`<div class="ar-est" style="background:oklch(95% 0.04 150);color:oklch(34% 0.09 150);">Se reconoce bien: tiene suficientes detalles.</div>`
            : nivel === 1 ? html`<div class="ar-est" style="background:oklch(95% 0.05 80);color:oklch(38% 0.08 60);">Se reconoce de cerca y con buena luz. Con más detalles o contraste funcionaría mejor.</div>`
            : html`<div class="ar-est" style="background:oklch(95% 0.035 25);color:${ROJO};">Le faltan detalles y es probable que la cámara no la reconozca. Acércala con el encuadre o usa otra imagen.</div>`}
        </div>
        <div class="ar-sec"><h2>Tamaño impreso</h2>
          <p class="ar-n" style="margin:0;"><b style="font-size:19px;color:${TINTA};">${medidaTxt(geo)}</b> ya armada</p>
          <div class="ar-l">Hojas</div><div class="ar-chips">${CANTIDADES.map(n => html`<button key=${n} class=${n === p.cols * p.filas ? "on" : ""} aria-pressed=${n === p.cols * p.filas} disabled=${!img} onClick=${() => poner(q => repartir(q, n))}>${n}</button>`)}</div>
          ${img ? html`${p.cols * p.filas > 1 && html`<div class="ar-l">Cómo se acomodan (ancho × alto)</div><div class="ar-chips">${distribuciones(p.cols * p.filas).map(([a, b]) => html`<button key=${a} class=${a === p.cols ? "on" : ""} aria-pressed=${a === p.cols} onClick=${() => poner({ cols: a, filas: b })}>${a} × ${b}</button>`)}</div>`}
            <div style="margin-top:12px;"><${Seg} rotulo="Papel" op=${Object.entries(HOJAS).map(([k, h]) => [k, h.nombre])} v=${p.hoja} on=${(v) => poner({ hoja: v })}/></div>
            <div style="margin-top:8px;"><${Seg} rotulo="Sentido de la hoja" op=${[["v", "Hoja vertical"], ["h", "Hoja horizontal"]]} v=${p.giro} on=${(v) => poner({ giro: v })}/></div>
            ${p.cols * p.filas > 1 && html`<div class="ar-l">Cómo se unen</div><div style="margin-top:5px;"><${Seg} rotulo="Unión" op=${Object.entries(CONEXIONES).map(([k, x]) => [k, x.nombre])} v=${p.conexion} on=${(v) => poner({ conexion: v })}/></div>`}
            <p class="ar-n" style=${ppp < 90 ? "color:" + ROJO : ""}>${F.calidad(ppp).texto}</p>
            <div class="ar-l">Encuadre</div><div style="margin-top:5px;"><${Seg} rotulo="Encuadre" op=${[["cubrir", "Llenar"], ["completa", "Foto completa"]]} v=${p.foto.ajuste} on=${(v) => ponerFoto({ ajuste: v })}/></div>
            <${Rango} n="Acercar" v=${p.foto.zoom} min=${1} max=${4} on=${(v) => ponerFoto({ zoom: v })}/><${Rango} n="Mover a los lados" v=${p.foto.fx} on=${(v) => ponerFoto({ fx: v })}/><${Rango} n="Mover arriba o abajo" v=${p.foto.fy} on=${(v) => ponerFoto({ fy: v })}/>` : html`<p class="ar-n">Las fotos no se guardan en la nube. El enlace y lo ya impreso siguen funcionando; para imprimir de nuevo o cambiar el tamaño, elige otra vez la foto.</p>`}
          <label class="ar-l">Nombre de la imagen (sale en las hojas)<input class="ar-c" maxlength="60" value=${p.nombre} onInput=${(ev) => poner({ nombre: ev.target.value })}/></label>
          <div class="ar-fila"><button class="ar-b ar-sua" onClick=${cambiarFoto}>${img ? "Cambiar foto" : "Elegir la foto"}</button><button class="ar-b ar-sua" style="color:${ROJO};" onClick=${quitar}>${IC.borrar} Quitar imagen</button></div>
        </div>
        <div class="ar-sec"><h2>Copia con las fotos</h2><p class="ar-n" style="margin:0;">Guarda en tu equipo un archivo con las fotos y todos los ajustes, para seguir otro día.</p><div class="ar-fila"><button class="ar-b ar-sua" onClick=${bajarAjustes}>Descargar</button><button class="ar-b ar-sua" onClick=${abrirAjustes}>Abrir uno</button></div></div>
      </aside></div>`}
    ${verResp && html`<${PanelRespuestas} uid=${uidU} id=${idDoc.current} onCerrar=${() => setVerResp(false)}/>`}
    ${modal && html`<div class="ar-modal" onClick=${(ev) => { if (ev.target === ev.currentTarget) setModal(false); }} onKeyDown=${(ev) => { if (ev.key === "Escape") setModal(false); }}><div role="dialog" aria-modal="true" aria-labelledby="ar-comp">
      <h2 id="ar-comp">Compartir</h2>
      ${enlace ? html`<p class="ar-n" style="font-size:14px;margin:0;">Quien lo abra en el celular permite la cámara y apunta a la imagen impresa. No necesita cuenta. Lo que elija en las preguntas con opciones llega sin su nombre a «Respuestas»; lo que escriba, con el nombre que ponga.</p>
        <input class="ar-c" style="margin-top:12px;" readonly aria-label="Enlace" value=${url} onFocus=${(ev) => ev.target.select()}/>
        ${sucio && html`<p class="ar-n" style="color:${ROJO};">Hay cambios que el enlace todavía no muestra.</p>`}
        <div class="ar-fila">${sucio && html`<button class="ar-b ar-prim" disabled=${!!ocupado} onClick=${(ev) => guardar(ev.currentTarget, true)}>Actualizar el enlace</button>`}<a class=${"ar-b " + (sucio ? "ar-sua" : "ar-prim")} href=${"https://wa.me/?text=" + encodeURIComponent(tituloFinal() + "\nAbre el enlace, permite la cámara y apunta a la imagen:\n" + url)} target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="ar-b ar-sua" onClick=${(ev) => copiarConAviso(url, ev.currentTarget)}>Copiar enlace</button><button class="ar-b ar-sua" style="color:${ROJO};" onClick=${borrarEnlace}>Quitar enlace</button></div>`
        : html`<p class="ar-n" style="font-size:14px;margin:0;">Se crea un enlace para enviar por WhatsApp. Cualquiera que lo tenga podrá ver el nombre, las frases, las preguntas y los videos o audios enlazados. Las fotos originales no se suben: solo viaja una copia muy pequeña en grises, que la cámara necesita para reconocerlas.</p>
        <div class="ar-fila"><button class="ar-b ar-prim" disabled=${!!ocupado || !!pendiente || !listas(e).length} onClick=${(ev) => guardar(ev.currentTarget, true)}>${ocupado ? "Creando…" : pendiente ? "Preparando las imágenes…" : "Crear enlace"}</button></div>`}
      ${faltan.length > 0 && !pendiente && html`<p class="ar-n" style="color:${ROJO};">${faltan.length === 1 ? "Una imagen no saldrá" : faltan.length + " imágenes no saldrán"} en el enlace porque no ${faltan.length === 1 ? "tiene" : "tienen"} nada que mostrar${soloLocal.length ? ". Los videos de tu equipo solo sirven para probar: usa un enlace de YouTube o Drive" : ""}.</p>`}
      <div class="ar-fila"><button class="ar-b ar-sua" onClick=${() => setModal(false)}>Cerrar</button></div>
    </div></div>`}
  </div>`;
}
