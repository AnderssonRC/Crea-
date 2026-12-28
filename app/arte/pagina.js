// pagina.js — página pública ver.html?v=<id>: lee lo compartido y abre la cámara.
// No carga Firebase ni pide cuenta: lee un solo documento (arte/{id}) por la
// dirección REST de Firestore, así abre rápido en el celular. Al responder una
// pregunta con opciones guarda la elección, sin ningún dato de quien responde; las
// respuestas escritas se envían con el nombre que la persona escribe.

import { abrirVisor, mensajeCamara } from "./visor.js?v=20261227b";
import { cargarMotor } from "./motor.js?v=20261223j";
import { contenidoPublico, tieneContenido } from "./contenido.js?v=20261227b";

const PROYECTO = "creamas-c15e3"; // el mismo de app/firebase.js
const BASE = "projects/" + PROYECTO + "/databases/(default)/documents", REST = "https://firestore.googleapis.com/v1/";
const $ = (id) => document.getElementById(id), ua = navigator.userAgent;
const decir = (t) => { $("texto").textContent = t; };
const fallo = (t) => { $("error").textContent = t; $("error").hidden = !t; };

/** En Android, si no es Chrome (o es el navegador interno de otra app), se ofrece pasar a Chrome. */
function ofrecerChrome() {
  const interno = /; wv\)|FBAN|FBAV|Instagram|Line\//.test(ua), otro = /SamsungBrowser|OPR\/|EdgA|Firefox|MiuiBrowser|HuaweiBrowser/.test(ua);
  if (!/Android/.test(ua) || !(interno || otro)) return;
  $("chrome").href = "intent://" + location.host + location.pathname + location.search + "#Intent;scheme=https;package=com.android.chrome;end";
  $("chrome").hidden = false;
}

async function leer(id) {
  const r = await fetch(REST + BASE + "/arte/" + encodeURIComponent(id));
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error("Respuesta " + r.status);
  const f = (await r.json()).fields || {}, piezas = JSON.parse(f.contenido.stringValue), huellas = JSON.parse(f.huellas.stringValue);
  return {
    duenio: (f.duenio && f.duenio.stringValue) || "",
    titulo: (f.titulo && f.titulo.stringValue) || "",
    huellas, piezas: piezas.map(p => ({ ar: Math.max(0.1, Math.min(10, +p.ar || 1)), contenido: contenidoPublico(p.contenido) }))
  };
}

/**
 * Guarda una respuesta en usuarios/{duenio}/artefactos/{id}/respuestas (ver
 * firestore.rules). La hora la pone el servidor. Si falla la red se reintenta con
 * el mismo identificador, para que nunca quede repetida. Promete true si se guardó.
 */
const claveNueva = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b & 31]).join("");
async function guardarRespuesta(id, duenio, p, { respuesta, bien = -1, nombre = "", clave = claveNueva() }, esperas) {
  const texto = (t) => ({ stringValue: t.trim().replace(/[\ud800-\udbff]$/, "") }); // sin medio emoji al final
  const cuerpo = JSON.stringify({ writes: [{
    update: { name: BASE + "/usuarios/" + duenio + "/artefactos/" + id + "/respuestas/" + clave, fields: {
      pregunta: texto(p.texto.trim().slice(0, 120)), respuesta: texto(respuesta), bien: { integerValue: String(bien) }, ...(nombre ? { nombre: texto(nombre) } : {})
    } },
    updateTransforms: [{ fieldPath: "creado", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false }
  }] });
  for (const espera of esperas) {
    if (espera) await new Promise(r => setTimeout(r, espera));
    try {
      const r = await fetch(REST + BASE + ":commit", { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo, keepalive: true });
      if (r.ok || (r.status === 409 && (await r.json()).error.status === "ALREADY_EXISTS")) return true;
      if (r.status < 500 && r.status !== 409 && r.status !== 429) { console.warn("Respuesta no guardada:", r.status); return false; }
    } catch { /* sin red: se reintenta */ }
  }
  return false;
}

async function iniciar() {
  ofrecerChrome();
  const id = new URLSearchParams(location.search).get("v") || "";
  if (!/^[\w-]{6,40}$/.test(id)) { decir("Este enlace está incompleto. Pide que te lo envíen de nuevo."); return; }
  if (typeof DecompressionStream === "undefined") { decir("Este navegador es muy antiguo para esta actividad. Actualízalo o abre el enlace en Google Chrome."); return; }
  let d;
  try { d = await leer(id); } catch (err) { console.error(err); decir("No se pudo abrir. Revisa tu conexión a internet y recarga la página."); return; }
  if (!d || !d.piezas.some(p => tieneContenido(p.contenido))) { decir("Este enlace ya no está disponible. Pregúntale a quien te lo envió."); return; }
  if (d.titulo) { $("titulo").textContent = d.titulo; document.title = d.titulo + " · Crea+"; }
  const preguntas = d.duenio ? d.piezas.filter(p => p.contenido.tipo === "pregunta" && tieneContenido(p.contenido)).map(p => p.contenido.pregunta) : [];
  const abiertas = preguntas.some(p => p.modo === "abierta"), conOpciones = preguntas.some(p => p.modo !== "abierta" && p.opciones.some(o => o.trim()));
  decir("Permite usar la cámara y apunta a la imagen impresa. La cámara solo se usa aquí: la imagen no se graba ni se envía." + (conOpciones ? " La opción que elijas se guarda sin tu nombre." : "") + (abiertas ? " Si escribes una respuesta, se envía con el nombre que pongas." : ""));
  const b = $("abrir"); b.hidden = false; cargarMotor().catch(() => {}); // se adelanta la descarga mientras lee
  b.onclick = async () => {
    fallo(""); b.disabled = true;
    try { await abrirVisor({ piezas: d.piezas, huellas: d.huellas, alCerrar: () => {}, 
      alResponder: (i, o) => { const p = d.piezas[i].contenido.pregunta; if (d.duenio) guardarRespuesta(id, d.duenio, p, { respuesta: p.opciones[o], bien: p.correcta < 0 ? -1 : +(p.correcta === o) }, [0, 2000, 6000, 15000]); },
      alEnviar: (i, r) => { r.clave.id = r.clave.id || claveNueva(); return guardarRespuesta(id, d.duenio, d.piezas[i].contenido.pregunta, { respuesta: r.texto, nombre: r.nombre, clave: r.clave.id }, [0, 1500, 4000]); } }); }
    catch (err) { console.error(err); fallo(mensajeCamara(err)); }
    b.disabled = false;
  };
}
iniciar();
