// respuestas.js — lo que responden quienes abren el enlace de un «Arte con video»:
// las de opciones sin nombre y las escritas con él, por día y hora, y con borrado por día o completo.
// Las escribe pagina.js en usuarios/{uid}/artefactos/{id}/respuestas.

import { html, useState, useEffect } from "../lib.js";
import { css } from "../ui.js";
import { db, collection, query, where, orderBy, limit, onSnapshot, getDocs, writeBatch } from "../firebase.js";
import { confirmar, notificar } from "../dialogo.js";

const MAX_VISTAS = 1000, LOTE = 500; // 500 = máximo de Firestore por lote
const coleccion = (uid, id) => collection(db, "usuarios", uid, "artefactos", id, "respuestas");

/** Borra las respuestas de un artefacto: todas, o solo las de [desde, hasta). */
export async function borrarRespuestas(uid, id, desde, hasta) {
  const rango = desde ? [where("creado", ">=", desde), where("creado", "<", hasta)] : [];
  try {
    for (;;) {
      const s = await getDocs(query(coleccion(uid, id), ...rango, limit(LOTE))); if (s.empty) return;
      const lote = writeBatch(db); s.docs.forEach(d => lote.delete(d.ref)); await lote.commit();
      if (s.size < LOTE) return;
    }
  } catch (err) { if (err.code !== "permission-denied") throw err; } // reglas sin publicar: no puede haber respuestas
}

css("v-arte-resp", `
  .arr{width:100%;border-collapse:collapse;font-size:14px;} .arr td{padding:7px 8px 7px 0;border-top:1px solid oklch(90.5% 0.014 65);vertical-align:top;overflow-wrap:anywhere;}
  .arr td:first-child{white-space:nowrap;font-variant-numeric:tabular-nums;color:oklch(47% 0.025 52);} .arr td:last-child{text-align:right;white-space:nowrap;font-weight:700;}
  .arr-dia{display:flex;align-items:center;gap:10px;margin:22px 0 4px;} .arr-dia h3{flex:1;margin:0;font-size:15.5px;font-weight:800;} .arr-dia h3::first-letter{text-transform:uppercase;}
  .arr-p{margin:12px 0 5px;font-size:14px;font-weight:700;line-height:1.4;overflow-wrap:anywhere;} .arr-t{white-space:pre-line;} .arr-t b{display:block;}
  .arr-p span{display:block;font-size:13px;font-weight:600;color:oklch(47% 0.025 52);}
`);

const inicioDia = (f) => new Date(f.getFullYear(), f.getMonth(), f.getDate());
const cuantas = (n) => n + (n === 1 ? " respuesta" : " respuestas");
const agrupar = (lista, clave) => { const m = new Map(); for (const r of lista) { const k = clave(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m]; };
/** «A: 5 · B: 2», de la más elegida a la menos. */
const conteo = (rs) => agrupar(rs, r => r.respuesta).sort((a, b) => b[1].length - a[1].length).map(([o, x]) => o + ": " + x.length).join(" · ");

export function PanelRespuestas({ uid, id, onCerrar }) {
  const [lista, setLista] = useState(null), [error, setError] = useState(""), [borrando, setBorrando] = useState(false);
  // Solo se lee mientras el panel está abierto; las que van llegando aparecen solas.
  useEffect(() => onSnapshot(query(coleccion(uid, id), orderBy("creado", "desc"), limit(MAX_VISTAS)),
    (s) => { setError(""); setLista(s.docs.map(d => ({ id: d.id, ...d.data(), fecha: d.data().creado.toDate() }))); },
    (err) => { console.error("Respuestas:", err); setError(err.code === "permission-denied" ? "Falta publicar las reglas nuevas: copia el archivo firestore.rules en la consola de Firebase → Firestore Database → Reglas → Publicar." : "No se pudieron leer las respuestas. Revisa tu conexión."); }), [uid, id]);
  useEffect(() => { const f = (ev) => { if (ev.key === "Escape") onCerrar(); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);

  async function borrar(ev, titulo, desde, hasta) {
    const ancla = ev.currentTarget; if (!(await confirmar({ titulo, mensaje: "No se pueden recuperar.", aceptar: "Borrar", peligro: true }))) return;
    setBorrando(true);
    try { await borrarRespuestas(uid, id, desde, hasta); notificar("Respuestas borradas", ancla); } catch (err) { console.error(err); notificar("No se pudieron borrar. Revisa tu conexión.", ancla, "error"); } finally { setBorrando(false); }
  }
  const dias = agrupar(lista || [], r => +inicioDia(r.fecha)), rojo = "color:oklch(48% 0.16 25);";
  return html`<div class="ar-modal" onClick=${(ev) => { if (ev.target === ev.currentTarget) onCerrar(); }}><div role="dialog" aria-modal="true" aria-labelledby="ar-resp" style="max-width:640px;">
    <h2 id="ar-resp">Respuestas</h2>
    ${error ? html`<p class="ar-n" role="alert" style=${rojo}>${error}</p>` : lista === null ? html`<p class="ar-n">Cargando…</p>` : !lista.length ? html`<p class="ar-n" style="font-size:14px;">Aún no hay respuestas. Llegan cuando alguien abre el enlace y responde una pregunta: las de opciones llegan sin nombre y las escritas, con él.</p>`
      : html`<p class="ar-n" style="font-size:14px;margin:0;">${lista.length === MAX_VISTAS ? "Se muestran las " + MAX_VISTAS + " más recientes." : cuantas(lista.length) + " en total."} En las de opciones cuenta la primera elección, sin nombre.</p>
        ${dias.map(([dia, rs]) => { const d = new Date(dia), nombre = d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), sigue = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return html`<section key=${dia}>
          <div class="arr-dia"><h3>${nombre}</h3><button class="ar-b ar-sua" style=${rojo} disabled=${borrando} aria-label=${"Borrar las respuestas del " + nombre} onClick=${(ev) => borrar(ev, "¿Borrar las respuestas del " + nombre + "?", d, sigue)}>Borrar día</button></div>
          ${agrupar(rs, r => (r.nombre ? "e" : "o") + r.pregunta).map(([q, xs]) => html`<div key=${q}><p class="arr-p">${xs[0].pregunta}<span>${cuantas(xs.length)}${xs[0].nombre ? "" : " · " + conteo(xs)}</span></p>
            <table class="arr"><tbody>${xs.map(r => html`<tr key=${r.id}><td>${r.fecha.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}</td><td class="arr-t" style="width:100%;">${r.nombre && html`<b>${r.nombre}</b>`}${r.respuesta}</td><td style=${r.bien === 1 ? "color:oklch(40% 0.1 150);" : rojo}>${r.bien === 1 ? "Correcta" : r.bien === 0 ? "Incorrecta" : ""}</td></tr>`)}</tbody></table></div>`)}
        </section>`; })}`}
    <div class="ar-fila">${lista && lista.length > 0 && html`<button class="ar-b ar-sua" style=${rojo} disabled=${borrando} onClick=${(ev) => borrar(ev, "¿Borrar todas las respuestas?")}>${borrando ? "Borrando…" : "Borrar todas"}</button>`}<button class="ar-b ar-sua" onClick=${onCerrar}>Cerrar</button></div>
  </div></div>`;
}
