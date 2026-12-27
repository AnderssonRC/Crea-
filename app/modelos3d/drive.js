// drive.js — el Google Drive personal de cada docente.
//
// Permiso «drive.file»: Crea+ solo ve los archivos que el docente sube desde aquí o
// elige en la ventana de Drive; nunca el resto. Todo va del navegador a Google: nada pasa
// por Firebase. El acceso dura cerca de una hora y vive solo en memoria (al recargar la
// página se vuelve a pedir). Se guarda en el navegador el correo, para no preguntar la cuenta.

import { GOOGLE } from "./config.js?v=20261226e";
import { urlPublica } from "./publico.js?v=20261227b";

const ALCANCE = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3/", SUBIR = "https://www.googleapis.com/upload/drive/v3/files";
const CARPETA = "Crea+ Modelos 3D", MIME_CARPETA = "application/vnd.google-apps.folder";
const MIME = { glb: "model/gltf-binary", stl: "model/stl", "3mf": "model/3mf", step: "model/step", iges: "model/iges", obj: "model/obj" };
/** Extensión → formato que entiende visor.js. */
const FORMATOS = { glb: "glb", stl: "stl", "3mf": "3mf", step: "step", stp: "step", iges: "iges", igs: "iges", obj: "obj", ply: "ply", fbx: "fbx" };
export const EXTENSIONES = Object.keys(FORMATOS).map(x => "." + x);

export const activado = !!(GOOGLE.clientId && GOOGLE.apiKey);

/** Formato por la extensión del nombre, o "" si no se puede abrir. */
export const formatoDe = (nombre) => { const m = /\.(\w+)$/.exec(nombre || ""); return (m && FORMATOS[m[1].toLowerCase()]) || ""; };

const falla = (mensaje, codigo = "") => Object.assign(new Error(mensaje), { codigo });

/* ---------- librerías de Google ---------- */
const guiones = {};
function guion(src) {
  return guiones[src] ||= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = src; s.async = true; s.onload = ok;
    s.onerror = () => { delete guiones[src]; s.remove(); mal(falla("No se pudo cargar Google. Revisa la conexión y recarga la página.")); };
    document.head.appendChild(s);
  });
}
/** Se llama al abrir la mesa: así la ventana de Google sale en el mismo clic y no se bloquea. */
export const preparar = () => Promise.all([
  guion("https://accounts.google.com/gsi/client"),
  guion("https://apis.google.com/js/api.js").then(() => new Promise((ok, mal) => window.gapi.load("picker", { callback: ok, onerror: () => mal(falla("No se pudo cargar la ventana de Drive.")) })))
]);

/* ---------- acceso ---------- */
let acceso = null; // { uid, token, vence }
const claveCorreo = (uid) => "creamas_drive_" + uid;
const leerCorreo = (uid) => { try { return localStorage.getItem(claveCorreo(uid)) || ""; } catch { return ""; } };

export const conectado = (uid) => !!acceso && acceso.uid === uid && Date.now() < acceso.vence;
export const correo = leerCorreo;

export function olvidar(uid) {
  acceso = null;
  try { localStorage.removeItem(claveCorreo(uid)); } catch {}
}

/** Abre la ventana de Google. Llamar directamente desde un clic. */
export function conectar(uid) {
  return new Promise((ok, mal) => {
    if (!window.google || !window.google.accounts) return mal(falla("Google todavía está cargando. Intenta de nuevo."));
    const previo = leerCorreo(uid);
    window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE.clientId, scope: ALCANCE,
      ...(previo ? { login_hint: previo, prompt: "" } : { prompt: "select_account" }),
      callback: async (r) => {
        if (r.error) return mal(falla(r.error === "access_denied" ? "No se dio el permiso para usar Drive." : "Google no permitió la conexión (" + r.error + ").", r.error));
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, ALCANCE)) return mal(falla("Falta marcar el permiso de Drive en la ventana de Google."));
        acceso = { uid, token: r.access_token, vence: Date.now() + (Number(r.expires_in) - 60) * 1000 };
        try {
          const c = (await pedir(API + "about?fields=user(emailAddress)")).user.emailAddress;
          try { localStorage.setItem(claveCorreo(uid), c); } catch {}
        } catch (e) { console.error("Drive:", e); } // sin el correo también funciona
        ok();
      },
      error_callback: (e) => mal(e.type === "popup_closed" ? falla("", "cerrada")
        : falla(e.type === "popup_failed_to_open" ? "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes de esta página." : "No se pudo conectar con Google."))
    }).requestAccessToken();
  });
}

/* ---------- peticiones ---------- */
function errorDe(estado, cuerpo) {
  let razon = "";
  try { razon = JSON.parse(cuerpo).error.errors[0].reason; } catch {}
  if (estado === 401) { acceso = null; return falla("La conexión con Drive se venció. Vuelve a conectarla.", "vencida"); }
  if (razon === "storageQuotaExceeded") return falla("Tu Drive está lleno.");
  if (razon === "accessNotConfigured") return falla("Falta activar Google Drive API en la consola de Google.");
  if (estado === 404) return falla("Ese archivo ya no está en tu Drive.");
  return falla("Google Drive respondió con un error (" + estado + (razon ? ", " + razon : "") + ").");
}
async function ir(url, o = {}) {
  if (!acceso) throw errorDe(401);
  let r;
  try { r = await fetch(url, { ...o, headers: { ...o.headers, Authorization: "Bearer " + acceso.token } }); }
  catch (e) { if (e.name === "AbortError") throw e; throw falla("No hay conexión con Google Drive."); }
  if (!r.ok) throw errorDe(r.status, await r.text());
  return r;
}
const pedir = async (url, o) => (await ir(url, o)).json();
const buscar = (q, campos, pagina = "") => pedir(API + "files?" + new URLSearchParams({ q, fields: "nextPageToken,files(" + campos + ")", pageSize: "200", orderBy: "modifiedTime desc", ...(pagina ? { pageToken: pagina } : {}) }));

/** Modelos que Crea+ puede ver en el Drive conectado, del más reciente al más antiguo. */
export async function listar() {
  const todos = [];
  let pagina = "";
  do {
    const r = await buscar("trashed=false and mimeType!='" + MIME_CARPETA + "'", "id,name,size,modifiedTime", pagina);
    todos.push(...r.files); pagina = r.nextPageToken || "";
  } while (pagina);
  return todos.filter(a => formatoDe(a.name)).map(a => ({ id: a.id, nombre: a.name, peso: Number(a.size) || 0, fecha: Date.parse(a.modifiedTime) || 0 }));
}

/** Descarga un modelo. alAvanzar recibe de 0 a 1. */
export async function bajar({ id, peso }, alAvanzar, signal) {
  const r = await ir(API + "files/" + encodeURIComponent(id) + "?alt=media", { signal });
  const total = peso || Number(r.headers.get("content-length")) || 0, partes = [], lector = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value); n += value.length;
    if (total) alAvanzar(Math.min(1, n / total));
  }
  return new Blob(partes).arrayBuffer();
}

async function carpeta() {
  const r = await buscar("trashed=false and mimeType='" + MIME_CARPETA + "' and name='" + CARPETA + "'", "id");
  if (r.files.length) return r.files[0].id;
  return (await pedir(API + "files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: CARPETA, mimeType: MIME_CARPETA }) })).id;
}

/** Sube un Blob a una carpeta y devuelve su id. avance recibe de 0 a 1. */
async function subirUno(blob, nombre, mime, dentro, avance) {
  avance(0);
  const r = await ir(SUBIR + "?uploadType=resumable&fields=id", {
    method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": mime },
    body: JSON.stringify({ name: nombre, mimeType: mime, parents: [dentro] })
  });
  return new Promise((ok, mal) => { // XMLHttpRequest: fetch no avisa el avance de subida
    const x = new XMLHttpRequest();
    x.open("PUT", r.headers.get("location"));
    x.upload.onprogress = (e) => { if (e.lengthComputable) avance(e.loaded / e.total); };
    x.onload = () => { if (x.status >= 300) return mal(errorDe(x.status, x.responseText)); try { ok(JSON.parse(x.responseText).id); } catch { mal(falla("Google Drive no confirmó la subida. Intenta de nuevo.")); } };
    x.onerror = () => mal(falla("Se cortó la conexión al subir «" + nombre + "»."));
    x.send(blob);
  });
}
/** Sube archivos (File) a la carpeta «Crea+ Modelos 3D». alAvanzar(i, de 0 a 1). */
export async function subir(archivos, alAvanzar) {
  const dentro = await carpeta();
  for (let i = 0; i < archivos.length; i++) { const f = archivos[i]; await subirUno(f, f.name, MIME[formatoDe(f.name)] || "application/octet-stream", dentro, (p) => alAvanzar(i, p)); }
}

/* ---------- láminas: el modelo aligerado, compartido con enlace ---------- */
/** Sube los bytes .glb.gz. Termina en .gz: así no sale entre los modelos de la mesa. */
export const subirLamina = async (bytes, titulo, avance) => subirUno(new Blob([bytes], { type: "application/gzip" }), "Lámina - " + titulo + " (no borrar).glb.gz", "application/gzip", await carpeta(), avance);
/** Cualquiera con el enlace puede leerlo. Solo se usa con los archivos de las láminas. */
export async function compartir(id) {
  try { await ir(API + "files/" + encodeURIComponent(id) + "/permissions?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) }); }
  catch (e) { if (!/\(40[03]/.test(e.message)) throw e; console.error(e); throw falla("Tu cuenta de Google no permite compartir archivos con quien no es de tu institución. Desconecta Drive y usa una cuenta personal."); }
}
/** ¿Lo puede bajar un celular sin cuenta? Se comprueba antes de imprimir; Google a veces tarda unos segundos. */
export async function comprobar(id, bytes) {
  for (let i = 0; i < 5; i++) {
    if (i) await new Promise(r => setTimeout(r, 1500 * i));
    try { const r = await fetch(urlPublica(id), { cache: "no-store" }); if (r.ok && (await r.arrayBuffer()).byteLength === bytes) return; console.warn("Lámina sin cuenta:", r.status); } catch (e) { console.warn(e); }
  }
  throw falla("El modelo se subió, pero Google todavía no deja abrirlo sin cuenta. Espera un minuto y vuelve a intentarlo.");
}
/** Deja de compartirlo y lo manda a la papelera. */
export async function retirar(id) {
  const f = API + "files/" + encodeURIComponent(id);
  await ir(f + "/permissions/anyoneWithLink", { method: "DELETE" }).catch(e => console.warn(e));
  await ir(f, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) });
}

/** Ventana de Drive para elegir modelos que ya estaban allí. Resuelve cuando se cierra: lista elegida. */
export function elegir() {
  return new Promise((ok) => {
    const P = window.google.picker;
    const vista = new P.DocsView().setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
    new P.PickerBuilder().addView(vista).enableFeature(P.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(acceso.token).setDeveloperKey(GOOGLE.apiKey).setAppId(GOOGLE.proyecto)
      .setLocale("es").setTitle("Elige tus modelos 3D")
      .setCallback((d) => {
        if (d.action === P.Action.PICKED) ok(d.docs.map(a => ({ id: a.id, nombre: a.name, peso: Number(a.sizeBytes) || 0, fecha: Number(a.lastEditedUtc) || Date.now() })));
        else if (d.action === P.Action.CANCEL) ok([]);
      }).build().setVisible(true);
  });
}
