// lamina.js — «Crear lámina»: una hoja con QR para ver el modelo en realidad aumentada.
//
// El modelo aligerado va al Drive del docente, compartido con enlace. En arte/{id} (público, la misma
// colección y reglas de «Arte con video») queda lo que lee lamina.html; en usuarios/{uid}/artefactos/{id},
// el dibujo, para volver a imprimir. Un dibujo ya impreso no cambia: si se modifica, nace otra lámina.

import { html, useState, useEffect, useRef } from "../lib.js";
import { css } from "../ui.js";
import { db, doc, getDoc, setDoc, deleteDoc } from "../firebase.js";
import { confirmar, avisar, notificar, lugar } from "../dialogo.js";
import { svgLinea } from "../iconos.js?v=20261227b";
import { crearPDF, descargar, nombreArchivo } from "../hojas3d/popup3d/plantilla.js?v=20261222";
import { marcaLista } from "../hojas3d/marca.js?v=20261218";
import { crearHuella, nivelHuella, LADO_HUELLA } from "../arte/motor.js?v=20261223j";
import { dibujar, hojaLamina, hojasGrandes, reparto, HOJA, FONDOS, PALETAS } from "./lamina-arte.js?v=20261227e";
import * as Drive from "./drive.js?v=20261227b";

export const TIPO = "lamina3d";
const MESA = "modelos3d", FORMATO = "crea-lamina3d", MAX_NUBE = 840000, EXTRA = 970e3; // EXTRA: el programa y la huella que baja el estudiante
const PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)", TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", VERDE = "oklch(42% 0.1 150)", ROJO = "oklch(48% 0.16 25)";

css("v-lamina3d", `
  .l3{display:grid;grid-template-columns:minmax(0,1fr) 370px;flex:1;min-height:0;}
  .l3-hoja{overflow:auto;padding:20px;text-align:center;} .l3-hoja canvas{width:min(100%,620px);height:auto;background:#fff;box-shadow:0 6px 24px oklch(30% 0.04 50 / .22);}
  .l3-panel{background:${PAPEL};border-left:1px solid ${BORDE};overflow-y:auto;}
  @media (max-width:900px){.l3{display:block;overflow-y:auto;} .l3-panel{border-left:none;border-top:1px solid ${BORDE};}}
  .l3-sec{padding:15px 18px;border-bottom:1px solid ${BORDE};} .l3-sec h2{margin:0 0 8px;font-size:15px;font-weight:800;}
  .l3-l{display:block;font-size:13px;font-weight:700;color:${TINTA2};margin-top:10px;} .l3-l:first-child{margin-top:0;}
  .l3-c{display:block;box-sizing:border-box;width:100%;margin-top:4px;padding:9px 10px;border-radius:9px;border:1.5px solid ${BORDE};background:${PAPEL};font:500 14px 'Manrope',sans-serif;color:${TINTA};resize:vertical;}
  .l3-l input[type=range]{width:100%;accent-color:${VERDE};}
  .l3-n{font-size:13px;line-height:1.5;color:${TINTA2};margin:8px 0 0;} .l3-mal{color:${ROJO};font-weight:700;}
  .l3-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;} .l3-chips button{min-height:38px;border:1.5px solid ${BORDE};background:${PAPEL};border-radius:9px;font:700 13px 'Manrope',sans-serif;color:${TINTA2};cursor:pointer;padding:6px 11px;} .l3-chips button.on{border-color:${VERDE};background:oklch(95% 0.04 150);color:oklch(32% 0.09 150);}
  .l3-est{border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.45;font-weight:600;background:oklch(95.5% 0.02 70);} .l3-est.bien{background:oklch(95% 0.04 150);color:oklch(34% 0.09 150);} .l3-est.reg{background:oklch(95% 0.05 80);color:oklch(38% 0.08 60);} .l3-est.mal{background:oklch(95% 0.035 25);color:${ROJO};}
  .l3-fila{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;}
  .l3 :is(input,textarea):focus-visible,.l3 button:focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:2px;}
`);

const idLargo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b & 31]).join("");
const enlaceDe = (id) => new URL("lamina.html?v=" + id, location.href.split("#")[0]).href;
const mb = (n) => (n / 1048576).toFixed(1).replace(".", ",") + " MB";
const limpio = (n) => String(n).replace(/^.*\|/, "").replace(/^\s*\d+[\s._)-]*/, "").replace(/_+/g, " ").trim().slice(0, 80) || String(n).slice(0, 80);

/** Los movimientos del archivo → { pasos, todo, bucle }. Si vienen numerados son pasos, y el que no tiene número es el completo. */
export function repartirClips(clips, inicial) {
  const c = clips.map((n, i) => ({ i, n: limpio(n), num: /^\s*(\d+)/.exec(n) })), con = c.filter(x => x.num), sin = c.filter(x => !x.num), va = ({ i, n }) => ({ i, n });
  if (!c.length) return { pasos: [], todo: null, bucle: false };
  if (c.length === 1) return { pasos: [], todo: va(c[0]), bucle: true };
  if (con.length > 1 && sin.length <= 1) return { pasos: con.sort((a, b) => a.num[1] - b.num[1]).map(va), todo: sin[0] ? va(sin[0]) : null, bucle: false };
  return { pasos: c.map(va), todo: inicial < 0 ? { i: -1, n: "Todo en movimiento" } : null, bucle: true };
}
export const ajustesNuevos = (nombre) => ({ titulo: nombre.replace(/\.\w+$/, "").replace(/[_-]+/g, " ").trim().replace(/^./, x => x.toUpperCase()).slice(0, 60), frase: "", pared: false, fondo: "mosaico", paleta: "ocre", semilla: (Math.random() * 1e9) | 0, texto: "", claro: 0.85, tam: 0.95 });

const aLienzo = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); return c; };
const reducir = (l, n) => { const c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(l, 0, 0, n, n); return c; };
/** El dibujo en JPG, lo mejor que quepa en el documento. */
function empacar(l, cabe) { for (const [n, q] of [[1600, 0.88], [1600, 0.78], [1400, 0.72], [1200, 0.66], [1000, 0.6]]) { const s = reducir(l, n).toDataURL("image/jpeg", q); if (s.length <= cabe) return s; } throw new Error("El dibujo no cabe"); }

async function bajarPDF(d) {
  await Promise.all([marcaLista, document.fonts.load("600 40px Fraunces"), document.fonts.load("500 20px Manrope"), document.fonts.load("700 20px Manrope")]).catch(() => {});
  const hojas = [], n = d.hojas || 1;
  for (const c of n > 1 ? hojasGrandes(d, n) : [hojaLamina(d, 300 / 2.54)]) {
    const b = await new Promise((ok, mal) => c.toBlob(x => (x ? ok(x) : mal(new Error("Sin memoria"))), "image/jpeg", 0.93));
    hojas.push({ jpg: new Uint8Array(await b.arrayBuffer()), width: c.width, height: c.height }); c.width = 0;
  }
  descargar(crearPDF(hojas, n > 1 ? reparto(n).hoja : HOJA, d.titulo), nombreArchivo("lamina " + (n > 1 ? n + " hojas " : "") + (d.gris ? "bn " : "") + d.titulo, ".pdf"));
}

/** Borra la lámina: el enlace, lo guardado y, si no lo usa otra, el archivo de Drive. Devuelve false si Drive no se dejó. */
export async function eliminarLamina(uid, art, otras) {
  let archivo = "";
  const de = (a) => { try { return JSON.parse(a.contenido).archivo; } catch { return ""; } };
  archivo = de(art);
  await deleteDoc(doc(db, "arte", art.id)); await deleteDoc(doc(db, "usuarios", uid, "artefactos", art.id));
  if (!archivo || otras.some(o => o.id !== art.id && de(o) === archivo)) return true;
  try { if (!Drive.conectado(uid)) return false; await Drive.retirar(archivo); return true; } catch (e) { console.error(e); return false; }
}

/* ---------- la hoja en pantalla ---------- */
function Hoja({ d }) {
  const r = useRef(null);
  useEffect(() => {
    let vivo = true;
    const pintar = () => { if (!vivo || !r.current || !d.dibujo) return; const c = hojaLamina(d, 44); r.current.width = c.width; r.current.height = c.height; const x = r.current.getContext("2d"); x.drawImage(c, 0, 0);
      if (d.hojas > 1) { // por dónde se parte
        const g = reparto(d.hojas), k = 44 / g.e; x.strokeStyle = "#0b6b3a"; x.lineWidth = 3; x.setLineDash([12, 8]); x.beginPath();
        for (let i = 1; i < g.cols; i++) { const v = (i * (g.w - 1) - g.x) * k; x.moveTo(v, 0); x.lineTo(v, c.height); }
        for (let i = 1; i < g.filas; i++) { const v = (i * (g.h - 1) - g.y) * k; x.moveTo(0, v); x.lineTo(c.width, v); }
        x.stroke();
      } };
    pintar(); marcaLista.then(() => document.fonts.ready).then(pintar);
    return () => { vivo = false; };
  }, [d.dibujo, d.titulo, d.frase, d.pared, d.enlace, d.gris, d.hojas]);
  return html`<div class="l3-hoja"><canvas ref=${r} role="img" aria-label="Así saldrá la lámina"></canvas></div>`;
}

/**
 * Editor. Nueva: origen = { visor, datos, formato, clips, clip }, foto (lienzo), a (ajustes) y ponerA.
 * Guardada: artefactoId; el dibujo ya no se toca, solo los textos.
 */
export default function Lamina({ sesion, origen, foto, a: ajustes, ponerA, tono = "", artefactoId, onAngulo, onSalir }) {
  const uid = sesion.user.uid, [propios, setPropios] = useState(null), a = ajustes || propios, poner = (c) => (ponerA || setPropios)(x => ({ ...x, ...c }));
  const [id, setId] = useState(() => artefactoId || idLargo()), [dibujo, setDibujo] = useState(null), [imagen, setImagen] = useState(null);
  const [huella, setHuella] = useState(null), [avance, setAvance] = useState(0), [modelo, setModelo] = useState(null), [mov, setMov] = useState(() => origen ? repartirClips(origen.clips, origen.clip) : null);
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState(""), [hecha, setHecha] = useState(null), elegir = useRef(null), archivo = useRef(null); // hecha = { dibujo, clave } de la ya publicada
  const viejo = !!artefactoId, [gris, setGris] = useState(false), [hojas, setHojas] = useState(1); // solo cambia la impresión: el código y la huella son los mismos

  /* --- una guardada --- */
  useEffect(() => {
    if (!viejo) return;
    let vivo = true;
    (async () => {
      try {
        const s = await getDoc(doc(db, "usuarios", uid, "artefactos", artefactoId)), c = s.exists() && JSON.parse(s.data().contenido || "{}");
        if (!vivo) return;
        if (!c || c.formato !== FORMATO) { await avisar("Puede que se haya eliminado.", "No se encontró esta lámina"); onSalir(); return; }
        const l = await aLienzo(c.dibujo); if (!vivo) return;
        setPropios({ titulo: c.titulo, frase: c.frase, pared: c.pared }); setMov({ pasos: c.pasos, todo: c.todo, bucle: c.bucle }); setDibujo(l); setHecha({ guardado: c, creado: s.data().creado, miniatura: s.data().miniatura, clave: JSON.stringify([c.titulo, c.frase, c.pared, c.pasos, c.todo]) });
      } catch (e) { console.error(e); if (vivo) { await avisar("Revisa tu conexión e inténtalo de nuevo.", "No se pudo abrir"); onSalir(); } }
    })();
    return () => { vivo = false; };
  }, []);

  /* --- el modelo para el celular: una vez, o de nuevo si se le cambió el color --- */
  const tonoListo = useRef(null), preparando = useRef(false);
  useEffect(() => {
    if (viejo || tonoListo.current === tono) return;
    let vivo = true;
    tonoListo.current = tono; preparando.current = true; setModelo(null); archivo.current = null;
    (async () => {
      try {
        const { prepararModelo, PESO_MAX, PESO_BIEN } = await import("./aligerar.js?v=20261227c");
        await new Promise(r => setTimeout(r, 60));
        const gz = await prepararModelo(origen.visor, origen.datos, origen.formato);
        if (vivo) preparando.current = false;
        if (vivo) setModelo({ gz, pasa: gz.length <= PESO_MAX, bien: gz.length <= PESO_BIEN });
      } catch (e) { console.error("Preparar el modelo:", e); if (vivo) preparando.current = false; if (vivo) setModelo({ falla: /dynamically imported|Importing a module|Load failed/i.test(e.message) ? "No cargó una parte de la página. Recárgala e inténtalo de nuevo." : "No se pudo preparar este modelo para el celular (" + String(e.message || e).slice(0, 140) + ")." }); }
    })();
    return () => { vivo = false; if (preparando.current) tonoListo.current = null; }; // a medias: se repite al volver
  }, [foto]);

  /* --- dibujo y huella, cuando los ajustes quedan quietos --- */
  const claveD = viejo ? "" : JSON.stringify([a.fondo, a.paleta, a.semilla, a.fondo === "texto" ? a.texto : "", a.claro, a.tam]);
  useEffect(() => {
    if (viejo) return;
    let vivo = true;
    setHuella(null); setAvance(0);
    const t = setTimeout(async () => {
      await document.fonts.load("700 40px Fraunces").catch(() => {});
      if (!vivo) return;
      const l = dibujar(a, foto, imagen); setDibujo(l);
      await new Promise(r => setTimeout(r, 700));
      if (!vivo) return;
      try { const h = await crearHuella(reducir(l, LADO_HUELLA), (x) => vivo && setAvance(Math.round(x))); if (vivo) setHuella(h); }
      catch (e) { console.error(e); if (vivo) setHuella({ falla: true }); }
    }, 120);
    return () => { vivo = false; clearTimeout(t); };
  }, [claveD, foto, imagen]);

  async function ponerImagen(f) {
    if (!f) return;
    const u = URL.createObjectURL(f);
    try { const l = await aLienzo(u), e = Math.min(1, 2000 / Math.max(l.width, l.height)), c = document.createElement("canvas"); c.width = l.width * e; c.height = l.height * e; c.getContext("2d").drawImage(l, 0, 0, c.width, c.height); setImagen(c); poner({ fondo: "imagen", claro: 0.4 }); }
    catch { setError("No se pudo leer esa imagen. Usa JPG, PNG o WebP."); } finally { URL.revokeObjectURL(u); }
  }

  const titulo = a ? a.titulo.trim() || "Modelo en 3D" : "", hoja = a && { titulo, frase: a.frase.trim(), pared: a.pared, dibujo, enlace: enlaceDe(id), gris, hojas };
  const claveT = a && mov ? JSON.stringify([a.titulo, a.frase, a.pared, mov.pasos, mov.todo]) : "", nivel = huella && !huella.falla ? nivelHuella(huella) : -1;
  const publicada = !!hecha && (viejo || hecha.dibujo === dibujo), alDia = publicada && hecha.clave === claveT;

  const publico = (c, huellas) => ({ duenio: uid, titulo: c.titulo, contenido: JSON.stringify({ tipo: TIPO, archivo: c.archivo, peso: c.peso, giro: c.giro, pared: c.pared, pasos: c.pasos, todo: c.todo, bucle: c.bucle }), huellas, editado: Date.now() });
  async function escribir(idL, c, huellas, creado, miniatura) {
    const ahora = Date.now();
    await setDoc(doc(db, "usuarios", uid, "artefactos", idL), { titulo: c.titulo, mesa: MESA, tipo: TIPO, contenido: JSON.stringify(c), miniatura, creado: creado || ahora, editado: ahora });
    await setDoc(doc(db, "arte", idL), publico(c, huellas));
  }

  /** Sube, comparte, comprueba, guarda y descarga. Si algo falla se puede repetir sin duplicar el archivo de Drive. */
  async function crear(ev) {
    const ancla = lugar(ev); setError(""); setOcupado("Conectando con Drive…");
    try {
      if (!Drive.conectado(uid)) await Drive.conectar(uid); // primero: la ventana de Google sale en el mismo clic
      if (!archivo.current) {
        const sub = await Drive.subirLamina(modelo.gz, titulo, (p) => setOcupado("Subiendo a tu Drive… " + Math.round(p * 100) + " %"));
        archivo.current = { id: sub };
      }
      if (!archivo.current.listo) {
        setOcupado("Compartiendo…"); await Drive.compartir(archivo.current.id);
        setOcupado("Comprobando que se abra sin cuenta…"); await Drive.comprobar(archivo.current.id, modelo.gz.length);
        archivo.current.listo = true;
      }
      // Si el dibujo cambió después de crear una, esa sigue sirviendo y esta es otra.
      const idL = hecha && !publicada ? idLargo() : id;
      setOcupado("Guardando…");
      const c = { formato: FORMATO, version: 1, titulo, frase: a.frase.trim(), pared: a.pared, archivo: archivo.current.id, peso: modelo.gz.length, giro: origen.visor.giro.rotation.x, ...mov, dibujo: "" };
      c.dibujo = empacar(dibujo, MAX_NUBE - JSON.stringify(c).length);
      await escribir(idL, c, JSON.stringify([huella.huella]), publicada ? hecha.creado : 0, reducir(dibujo, 320).toDataURL("image/jpeg", 0.75));
      setId(idL); setHecha({ dibujo, clave: claveT, creado: publicada ? hecha.creado : Date.now() });
      setOcupado("Preparando el PDF…"); await bajarPDF({ ...hoja, enlace: enlaceDe(idL) });
      notificar("Lámina creada y descargada", ancla);
    } catch (e) {
      if (e.codigo !== "cerrada") { console.error(e); setError("codigo" in e ? e.message : e.code === "permission-denied" ? "Firebase no dejó guardar la lámina. Revisa que las reglas de firestore.rules estén publicadas." : "No se pudo crear la lámina. Revisa tu conexión y vuelve a intentarlo."); }
    }
    setOcupado("");
  }
  /** En una guardada: guarda los textos nuevos sin tocar el dibujo ni el código. */
  async function guardarTextos(ev) {
    const ancla = lugar(ev); setError(""); setOcupado("Guardando…");
    try {
      const s = await getDoc(doc(db, "arte", id)); if (!s.exists()) throw Object.assign(new Error("Esta lámina ya no tiene enlace. Créala de nuevo desde el modelo."), { codigo: "" });
      const c = { ...hecha.guardado, titulo, frase: a.frase.trim(), pared: a.pared, ...mov };
      await escribir(id, c, s.data().huellas, hecha.creado, hecha.miniatura || ""); setHecha({ ...hecha, guardado: c, clave: claveT }); notificar("Guardado", ancla);
    } catch (e) { console.error(e); setError("codigo" in e ? e.message : "No se pudo guardar. Revisa tu conexión."); }
    setOcupado("");
  }
  async function pdf(ev) { const ancla = lugar(ev); setOcupado("Preparando el PDF…"); try { await bajarPDF(hoja); notificar("PDF descargado", ancla); } catch (e) { console.error(e); setError("No se pudo crear el PDF. Cierra otras pestañas e inténtalo de nuevo."); } setOcupado(""); }
  async function volver() {
    if (viejo && hecha && !alDia && !(await confirmar({ titulo: "¿Salir sin guardar?", mensaje: "Los cambios en los textos se perderán.", aceptar: "Salir", peligro: true }))) return;
    (onAngulo || onSalir)();
  }

  if (!a || !mov) return html`<div class="m3v"><p style="margin:auto;font-weight:700;">Abriendo…</p></div>`;
  const total = modelo && modelo.gz ? modelo.gz.length + EXTRA : 0, puede = Drive.activado && modelo && modelo.pasa && huella && !huella.falla && nivel > 0 && dibujo && !ocupado;
  const nombrar = (k, n) => setMov(m => (k < 0 ? { ...m, todo: { ...m.todo, n } } : { ...m, pasos: m.pasos.map((p, i) => (i === k ? { ...p, n } : p)) }));
  const chips = (op, v, on) => html`<div class="l3-chips">${op.map(([k, n]) => html`<button key=${k} type="button" class=${k === v ? "on" : ""} aria-pressed=${k === v} onClick=${() => on(k)}>${n}</button>`)}</div>`;
  return html`<div class="m3v">
    <div class="m3v-cab"><button class="m3-volver" disabled=${!!ocupado} onClick=${volver}>${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17)} ${viejo ? "Mesa" : "Volver al modelo"}</button><h1>${viejo ? titulo : "Crear lámina"}</h1></div>
    <div class="l3">
      <${Hoja} d=${hoja}/>
      <aside class="l3-panel">
        <div class="l3-sec">
          <label class="l3-l">Título<input class="l3-c" maxlength="60" value=${a.titulo} onInput=${(e) => poner({ titulo: e.target.value })}/></label>
          <label class="l3-l">Frase (si quieres)<input class="l3-c" maxlength="90" value=${a.frase} onInput=${(e) => poner({ frase: e.target.value })}/></label>
          <div class="l3-l">Dónde irá la lámina</div>${chips([[false, "En la mesa"], [true, "En la pared"]], a.pared, (v) => poner({ pared: v }))}
        </div>
        ${!viejo && html`<div class="l3-sec"><h2>Dibujo</h2>
          <button class="m3-b" disabled=${!!ocupado} onClick=${onAngulo}>Cambiar el ángulo del modelo</button>
          <div class="l3-l">Fondo</div>${chips(Object.entries(FONDOS), a.fondo, (f) => (f === "imagen" && !imagen ? elegir.current.click() : poner({ fondo: f })))}
          <input ref=${elegir} type="file" accept="image/*" hidden onChange=${(e) => { const f = e.target.files[0]; e.target.value = ""; ponerImagen(f); }}/>
          ${a.fondo === "imagen" ? html`<div class="l3-fila"><button class="m3-b" onClick=${() => elegir.current.click()}>Cambiar imagen</button></div>`
            : html`<div class="l3-l">Color</div>${chips(Object.entries(PALETAS).map(([k, p]) => [k, p.nombre]), a.paleta, (p) => poner({ paleta: p }))}`}
          ${a.fondo === "texto" && html`<label class="l3-l">Texto del fondo<textarea class="l3-c" rows="4" maxlength="2500" placeholder="Pega un texto sobre el tema: un poema, una definición…" value=${a.texto} onInput=${(e) => poner({ texto: e.target.value })}></textarea></label>`}
          ${/mosaico|letras/.test(a.fondo) && html`<div class="l3-fila"><button class="m3-b" onClick=${() => poner({ semilla: (Math.random() * 1e9) | 0 })}>Otra combinación</button></div>`}
          <label class="l3-l">Tamaño del modelo<input type="range" min="0.5" max="1" step="0.01" value=${a.tam} onInput=${(e) => poner({ tam: +e.target.value })}/></label>
          <label class="l3-l">Aclarar detrás del modelo<input type="range" min="0" max="1" step="0.05" value=${a.claro} onInput=${(e) => poner({ claro: +e.target.value })}/></label>
        </div>`}
        ${(mov.pasos.length > 0 || mov.todo) && html`<div class="l3-sec"><h2>${mov.pasos.length ? (mov.bucle ? "Movimientos" : "Pasos") : "Movimiento"}</h2>
          <p class="l3-n" style="margin:0 0 6px;">Son los nombres que verá el estudiante. Corrige tildes o cámbialos.</p>
          ${mov.todo && html`<input class="l3-c" maxlength="80" aria-label="Nombre del movimiento completo" value=${mov.todo.n} onInput=${(e) => nombrar(-1, e.target.value)}/>`}
          ${mov.pasos.map((p, k) => html`<input key=${p.i} class="l3-c" maxlength="80" aria-label=${"Nombre del paso " + (k + 1)} value=${p.n} onInput=${(e) => nombrar(k, e.target.value)}/>`)}</div>`}
        ${!viejo && html`<div class="l3-sec"><h2>Revisión</h2>
          <div class=${"l3-est " + (huella && (huella.falla || nivel === 0) ? "mal" : nivel === 1 ? "reg" : nivel === 2 ? "bien" : "")} role="status">${!huella ? "Revisando si la cámara reconoce el dibujo… " + (avance ? avance + " %" : "") : huella.falla ? "No se pudo revisar el dibujo. Recarga la página." : nivel === 2 ? "La cámara reconocerá bien el dibujo." : nivel === 1 ? "Se reconoce de cerca y con buena luz. Un fondo con más detalles funcionaría mejor." : "Al dibujo le faltan detalles. Cambia el fondo o aclara menos."}</div>
          <div class=${"l3-est " + (!modelo ? "" : modelo.falla || !modelo.pasa ? "mal" : modelo.bien ? "bien" : "reg")} style="margin-top:8px;" role="status">${!modelo ? "Aligerando el modelo…" : modelo.falla ? modelo.falla : !modelo.pasa ? "Aun aligerado, el modelo pesa " + mb(modelo.gz.length) + ". El máximo es 10 MB: guárdalo con menos detalle." : "Cada estudiante gastará unos " + mb(total) + " la primera vez." + (modelo.bien ? "" : " Es bastante para datos móviles.")}</div>
        </div>`}
        <div class="l3-sec" style="border-bottom:none;"><h2>Impresión</h2>
          ${chips([[false, "A color"], [true, "Blanco y negro"]], gris, setGris)}
          <p class="l3-n">El modelo siempre aparece a color en el celular.</p>
          <div class="l3-l">Tamaño</div>${chips([[1, "1 hoja"], [2, "2 hojas"], [4, "4 hojas"], [9, "9 hojas"]], hojas, setHojas)}
          <p class="l3-n" style="margin-bottom:12px;">${hojas === 1 ? "Hoja carta, con el dibujo de 18 cm." : "Hojas carta que se recortan y se pegan: el dibujo queda de " + reparto(hojas).dibujo + " cm. Cada hoja dice dónde va; imprímelas todas con la misma escala."}</p>
          ${viejo ? html`<div class="l3-fila" style="margin-top:0;"><button class="m3-b fuerte" disabled=${!!ocupado || !dibujo || !alDia} onClick=${pdf}>Descargar PDF</button><button class="m3-b" disabled=${!!ocupado || alDia} onClick=${guardarTextos}>Guardar cambios</button></div>
              <p class="l3-n">El dibujo y el código no cambian: lo que ya imprimiste sigue sirviendo.</p>`
            : alDia ? html`<button class="m3-b fuerte" disabled=${!!ocupado} onClick=${pdf}>Descargar PDF otra vez</button>`
            : html`<button class="m3-b fuerte" disabled=${!puede} onClick=${crear}>${publicada ? "Guardar y descargar PDF" : "Crear lámina y descargar PDF"}</button>
              <p class="l3-n">${!Drive.activado ? "Falta activar la conexión con Google Drive." : hecha && !publicada ? "Cambiaste el dibujo: se creará otra lámina. La anterior sigue sirviendo." : "Se guarda una copia del modelo en tu Drive. Quien tenga la lámina podrá verlo sin cuenta."}</p>`}
          ${publicada && html`<p class="l3-n"><a href=${enlaceDe(id)} target="_blank" rel="noopener" style=${"color:" + VERDE + ";font-weight:700;text-decoration:underline;"}>Abrir como estudiante</a></p>`}
          <p class="l3-n" role="status"><b>${ocupado}</b></p>
          ${error && html`<p class="l3-n l3-mal" role="alert">${error}</p>`}
        </div>
      </aside>
    </div>
  </div>`;
}
