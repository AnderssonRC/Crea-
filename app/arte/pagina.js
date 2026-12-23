// pagina.js — página pública ver.html?v=<id>: lee lo compartido y abre la cámara.
// No carga Firebase ni pide cuenta: lee un solo documento (arte/{id}) por la
// dirección REST de Firestore, así abre rápido en el celular.

import { abrirVisor, mensajeCamara } from "./visor.js?v=20261223h";
import { cargarMotor } from "./motor.js?v=20261223h";
import { contenidoPublico, tieneContenido } from "./contenido.js?v=20261223h";

const PROYECTO = "creamas-c15e3"; // el mismo de app/firebase.js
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
  const r = await fetch("https://firestore.googleapis.com/v1/projects/" + PROYECTO + "/databases/(default)/documents/arte/" + encodeURIComponent(id));
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error("Respuesta " + r.status);
  const f = (await r.json()).fields || {}, piezas = JSON.parse(f.contenido.stringValue), huellas = JSON.parse(f.huellas.stringValue);
  return {
    titulo: (f.titulo && f.titulo.stringValue) || "",
    huellas, piezas: piezas.map(p => ({ ar: Math.max(0.1, Math.min(10, +p.ar || 1)), contenido: contenidoPublico(p.contenido) }))
  };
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
  decir("Permite usar la cámara y apunta a la imagen impresa. La cámara solo se usa aquí: no se graba ni se envía nada.");
  const b = $("abrir"); b.hidden = false; cargarMotor().catch(() => {}); // se adelanta la descarga mientras lee
  b.onclick = async () => {
    fallo(""); b.disabled = true;
    try { await abrirVisor({ piezas: d.piezas, huellas: d.huellas, alCerrar: () => {} }); }
    catch (err) { console.error(err); fallo(mensajeCamara(err)); }
    b.disabled = false;
  };
}
iniciar();
