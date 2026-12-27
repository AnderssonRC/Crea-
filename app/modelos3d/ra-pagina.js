// ra-pagina.js — página pública lamina.html?v=<id>: lee la lámina (arte/{id}) y abre el visor.
// No carga Firebase ni pide cuenta. El modelo baja del Drive del docente, que lo compartió al crear la lámina.

import { portada } from "./ra.js?v=20261227d";
import { urlPublica } from "./publico.js?v=20261227b";

const PROYECTO = "creamas-c15e3"; // el mismo de app/firebase.js
const decir = (t) => { document.getElementById("texto").textContent = t; };
const lista = (v) => (Array.isArray(v) ? v : []).slice(0, 60).map(p => ({ i: Math.trunc(+p.i) || 0, n: String(p.n || "").slice(0, 80) }));

async function iniciar() {
  const id = new URLSearchParams(location.search).get("v") || "";
  if (!/^[\w-]{6,40}$/.test(id)) { decir("Este enlace está incompleto. Escanea de nuevo el código de la lámina."); return; }
  let f, c;
  try {
    const r = await fetch("https://firestore.googleapis.com/v1/projects/" + PROYECTO + "/databases/(default)/documents/arte/" + encodeURIComponent(id));
    if (r.status === 404 || r.status === 403) { decir("Esta lámina ya no está disponible. Pregúntale a tu docente."); return; }
    if (!r.ok) throw new Error("Respuesta " + r.status);
    f = (await r.json()).fields; c = JSON.parse(f.contenido.stringValue);
  } catch (e) { console.error(e); decir("No se pudo abrir. Revisa tu conexión a internet y recarga la página."); return; }
  if (c.tipo !== "lamina3d" || !/^[\w-]{10,100}$/.test(c.archivo || "")) { decir("Este código no es de una lámina en 3D."); return; }
  const titulo = f.titulo.stringValue, huella = JSON.parse(f.huellas.stringValue)[0];
  document.getElementById("titulo").textContent = titulo; document.title = titulo + " · Crea+";
  decir("Permite usar la cámara y apunta al dibujo de la lámina. La cámara solo se usa aquí: no se graba ni se envía nada.");
  portada({
    titulo, modelo: urlPublica(c.archivo), peso: +c.peso || 0, pesoHuella: huella.length * 0.75, huella: async () => huella,
    pasos: lista(c.pasos), todo: c.todo ? lista([c.todo])[0] : null, bucle: !!c.bucle, giro: +c.giro || 0, pared: !!c.pared
  });
}
iniciar();
