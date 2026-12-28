// guardado.js — guardar y abrir lo del codificador, con curso y nombre de la actividad.
// Lo comparten «Un mensaje» (mensaje.js) y «Crear Actividad Grupal» (grupal.js).
// Queda en la cuenta del docente como artefacto de la mesa «actividades», tipo
// «codificador»; contenido.modo es "uno" en los mensajes sueltos (sin modo = grupos).
// El borrador sin guardar queda en este navegador para no perderlo al recargar.

import { html, useState, useEffect, useLayoutEffect, useRef } from "../../lib.js";
import { css, uid as idNuevo, msDe, haceCuanto } from "../../ui.js";
import { db, collection, query, where, onSnapshot, doc, getDoc, setDoc, deleteDoc } from "../../firebase.js";
import { confirmar, notificar, lugar } from "../../dialogo.js";

const MESA = "actividades", TIPO = "codificador", MAX_NUBE = 850000;

css("v-codificador-guardado", `
  .cod .gr-ficha{background:var(--bg2);border:1px solid var(--border);padding:18px 22px;margin-bottom:20px;}
  .cod .gr-ficha .btn{font-size:.68rem;letter-spacing:.12em;color:var(--text);} .cod .gr-ficha .btn.accent{color:var(--gold2);}
  .cod .gr-datos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:16px 20px;}
  .cod .gr-datos label{display:block;font-size:1.1rem;}
  .cod .gr-datos input{display:block;width:100%;margin-top:6px;background:var(--bg3);border:1px solid var(--border);color:var(--text);font-family:'Crimson Text',serif;font-size:1.15rem;padding:10px 14px;outline:none;}
  .cod .gr-datos input:focus{border-color:var(--gold);} .cod .gr-datos input::placeholder{color:var(--tdim);font-style:italic;}
  .cod .gr-acc{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:16px;} .cod .gr-acc p{margin-right:auto;font-size:1rem;opacity:.8;}
  .cod .gr-lista{list-style:none;margin-top:16px;border-top:1px solid var(--border);max-height:340px;overflow-y:auto;}
  .cod .gr-lista li{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--border);}
  .cod .gr-abrir{flex:1;min-width:0;text-align:left;background:none;border:none;color:var(--text);font-family:'Crimson Text',serif;font-size:1.15rem;padding:11px 6px;cursor:pointer;overflow-wrap:anywhere;}
  .cod .gr-abrir:hover,.cod .gr-lista .on .gr-abrir{color:var(--gold2);} .cod .gr-abrir small{display:block;font-size:.95rem;opacity:.8;}
  .cod .gr-lista button:focus-visible{outline-offset:-2px;}
  .cod .gr-nada{margin-top:16px;font-size:1.05rem;}
  @media(max-width:680px){.cod .gr-datos{grid-template-columns:minmax(0,1fr);}}
`);

const modoDe = (c) => c.modo === "uno" ? "uno" : "grupos";
const ponerURL = (id) => history.replaceState(null, "", "#/" + MESA + "/" + TIPO + (id ? "?a=" + encodeURIComponent(id) : ""));

/** Todo lo guardado del codificador, lo más reciente primero. `lista` es null mientras carga. */
function useGuardadas(uid) {
  const [r, setR] = useState({ lista: null, error: false });
  useEffect(() => {
    if (!uid || !db) return;
    return onSnapshot(query(collection(db, "usuarios", uid, "artefactos"), where("tipo", "==", TIPO)),
      (s) => setR({ error: false, lista: s.docs.map((d) => {
        const x = d.data(); let c = {};
        try { c = JSON.parse(x.contenido || "{}"); } catch { /* contenido dañado: queda el título */ }
        return { id: d.id, curso: c.curso || "", actividad: c.actividad || x.titulo || "Sin nombre", que: modoDe(c) === "uno" ? "Un mensaje" : c.n ? c.n + " grupos" : "", editado: msDe(x.editado) };
      }).sort((a, b) => b.editado - a.editado) }),
      (err) => { console.error("Actividades guardadas:", err); setR({ lista: [], error: true }); });
  }, [uid]);
  return r;
}

/** Estado de un modo del codificador, con su borrador y su ficha para guardar.
 *  cfg: { modo, clave, nueva(), desde(o), contenido(e), escrito(e), falta(e) }
 *    desde      lo propio del modo a partir de lo guardado
 *    contenido  lo propio del modo que va a la nube
 *    escrito    true si hay algo escrito; falta: qué impide guardar ("" si nada)
 *  abrir: id que pide el enlace; onAbierto() al atenderlo; onOtroModo(id, modo) si es del otro. */
export function useGuardado({ cfg, uid, abrir, onAbierto, onOtroModo }) {
  const clave = cfg.clave + (uid || "");
  // id y creado: los de lo guardado que se edita. sucio: hay cambios sin guardar.
  const nueva = () => ({ curso: "", actividad: "", id: "", creado: 0, sucio: false, ...cfg.nueva() });
  const hayAlgo = (e) => !!(e.curso || e.actividad || cfg.escrito(e));
  const contenidoDe = (e) => JSON.stringify({ v: 1, curso: e.curso.trim(), actividad: e.actividad.trim(), ...cfg.contenido(e) });
  function desde(o) {
    if (!o) return nueva();
    const e = { ...nueva(), curso: String(o.curso || ""), actividad: String(o.actividad || ""), ...cfg.desde(o) };
    return { ...e, id: String(o.id || ""), creado: Number(o.creado) || 0, sucio: o.sucio ?? hayAlgo(e) };
  }
  const leer = () => { try { return desde(JSON.parse(localStorage.getItem(clave) || "null")); } catch { return nueva(); } };
  const anotar = (e) => { try { localStorage.setItem(clave, JSON.stringify(e)); } catch { /* sin almacenamiento */ } };

  const [e, setE] = useState(leer);
  const [guardando, setGuardando] = useState(false), [abriendo, setAbriendo] = useState(false), [verLista, setVerLista] = useState(false);
  const { lista, error } = useGuardadas(uid);
  const campoCurso = useRef(null), campoActividad = useRef(null), vivo = useRef(true);

  // useLayoutEffect: se anota ya mismo; con useEffect se perdía al cambiar de modo enseguida.
  useLayoutEffect(() => { anotar(e); }, [e]);
  useEffect(() => { vivo.current = true; if (!abrir) ponerURL(e.id); return () => { vivo.current = false; }; }, []);
  useEffect(() => { if (abrir) abrirGuardada(abrir).then((pasoAlOtro) => { if (!pasoAlOtro) onAbierto(); }); }, [abrir]);

  const editar = (campos) => setE((p) => ({ ...p, ...(typeof campos === "function" ? campos(p) : campos), sucio: true }));
  const puedeReemplazar = async () => !e.sucio || !hayAlgo(e)
    || confirmar({ titulo: "¿Seguir sin guardar?", mensaje: "Lo que estás editando tiene cambios sin guardar y se perderán.", aceptar: "Seguir", peligro: true });

  /** Resuelve true si lo pedido es del otro modo (allá se abre). */
  async function abrirGuardada(id) {
    if (id === e.id && e.sucio) { setVerLista(false); return; } // es la que ya se edita: se conservan los cambios
    setAbriendo(true);
    try {
      const s = await getDoc(doc(db, "usuarios", uid, "artefactos", id));
      if (!vivo.current) return;
      if (!s.exists()) { ponerURL(e.id); notificar("Esa actividad ya no existe", null, "error"); return; }
      const d = s.data(), c = JSON.parse(d.contenido);
      if (modoDe(c) !== cfg.modo) { onOtroModo(id, modoDe(c)); return true; } // el borrador de este modo queda guardado
      if (!(await puedeReemplazar())) { ponerURL(e.id); return; }
      setE({ ...desde(c), id, creado: msDe(d.creado), sucio: false });
      ponerURL(id); setVerLista(false);
    } catch (err) { console.error(err); ponerURL(e.id); notificar("No se pudo abrir. Revisa tu conexión.", null, "error"); }
    finally { setAbriendo(false); }
  }
  async function empezarOtra() {
    if (!(await puedeReemplazar())) return;
    setE(nueva()); ponerURL(""); setVerLista(false);
  }
  async function guardar(ev) {
    const ancla = lugar(ev), curso = e.curso.trim(), actividad = e.actividad.trim(), falta = cfg.falta(e);
    if (!curso) { campoCurso.current.focus(); notificar("Escribe el curso", campoCurso.current, "info"); return; }
    if (!actividad) { campoActividad.current.focus(); notificar("Escribe el nombre de la actividad", campoActividad.current, "info"); return; }
    if (falta) { notificar(falta, ancla, "info"); return; }
    const contenido = contenidoDe(e), ahora = Date.now(), id = e.id || idNuevo(), creado = e.creado || ahora;
    if (contenido.length > MAX_NUBE) { notificar("El texto es demasiado largo para guardarlo", ancla, "error"); return; }
    setGuardando(true);
    try {
      await setDoc(doc(db, "usuarios", uid, "artefactos", id), { titulo: actividad + " · " + curso, mesa: MESA, tipo: TIPO, contenido, creado, editado: ahora });
      // Si siguió escribiendo mientras se guardaba, esos cambios quedan pendientes.
      const listo = (p) => ({ ...p, id, creado, sucio: contenidoDe(p) !== contenido });
      if (vivo.current) { setE(listo); ponerURL(id); } else anotar(listo(leer())); // cambió de pantalla: que el borrador sepa su id
      notificar("Actividad guardada", ancla);
    } catch (err) { console.error(err); notificar("No se pudo guardar. Revisa tu conexión.", ancla, "error"); }
    setGuardando(false);
  }
  async function eliminar(ev, a) {
    const ancla = lugar(ev);
    if (!(await confirmar({ titulo: "¿Eliminar «" + a.actividad + "»" + (a.curso ? " de " + a.curso : "") + "?", mensaje: "Los archivos que ya descargaste no se ven afectados.", aceptar: "Eliminar", peligro: true }))) return;
    try {
      await deleteDoc(doc(db, "usuarios", uid, "artefactos", a.id));
      if (a.id === e.id) { setE((p) => ({ ...p, id: "", creado: 0, sucio: true })); ponerURL(""); }
      notificar("Eliminada", ancla);
    } catch (err) { console.error(err); notificar("No se pudo eliminar", ancla, "error"); }
  }

  const cursos = [...new Set((lista || []).map((a) => a.curso).filter(Boolean))];
  const estado = e.id ? (e.sucio ? "Cambios sin guardar" : "Guardada") : hayAlgo(e) ? "Sin guardar" : "";
  const ficha = html`<section class="gr-ficha" aria-label="Guardar la actividad">
    <div class="gr-datos">
      <label>Curso<input ref=${campoCurso} value=${e.curso} maxlength="40" list="gr-cursos" autocomplete="off" placeholder="p. ej. 801" onInput=${(ev) => editar({ curso: ev.target.value })}/></label>
      <label>Nombre de la actividad<input ref=${campoActividad} value=${e.actividad} maxlength="70" autocomplete="off" placeholder="p. ej. Frases de Sócrates" onInput=${(ev) => editar({ actividad: ev.target.value })}/></label>
      <datalist id="gr-cursos">${cursos.map((c) => html`<option key=${c} value=${c}></option>`)}</datalist>
    </div>
    <div class="gr-acc">
      <p role="status">${estado}</p>
      <button type="button" class="btn" aria-expanded=${verLista} onClick=${() => setVerLista(!verLista)}>Mis actividades${lista && !error ? " (" + lista.length + ")" : ""}</button>
      ${(e.id || hayAlgo(e)) && html`<button type="button" class="btn" disabled=${guardando} onClick=${empezarOtra}>Nueva actividad</button>`}
      <button type="button" class="btn accent" disabled=${guardando || (!!e.id && !e.sucio)} onClick=${guardar}>${guardando ? "Guardando…" : e.id ? "Guardar cambios" : "Guardar"}</button>
    </div>
    ${verLista && (error ? html`<p class="gr-nada" role="alert">No se pudieron leer tus actividades. Revisa tu conexión y recarga la página.</p>`
      : !lista ? html`<p class="gr-nada">Cargando…</p>`
      : !lista.length ? html`<p class="gr-nada">Aún no has guardado actividades.</p>`
      : html`<ul class="gr-lista">${lista.map((a) => html`<li key=${a.id} class=${a.id === e.id ? "on" : ""}>
          <button type="button" class="gr-abrir" disabled=${guardando} onClick=${() => abrirGuardada(a.id)}>${a.actividad}<small>${[a.curso, a.que, haceCuanto(a.editado)].filter(Boolean).join(" · ")}</small></button>
          <button type="button" class="btn" disabled=${guardando} aria-label=${"Eliminar " + a.actividad} onClick=${(ev) => eliminar(ev, a)}>Eliminar</button>
        </li>`)}</ul>`)}
  </section>`;
  return { e, editar, ficha, abriendo, titulo: [e.actividad.trim(), e.curso.trim()].filter(Boolean).join(" ") };
}

export const Abriendo = () => html`<p class="gr-nada" role="status" style="text-align:center;padding:60px 0;">Abriendo la actividad…</p>`;
