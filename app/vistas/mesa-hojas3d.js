// mesa-hojas3d.js — Mesa de taller «Artefactos en 3D» (antes «Hojas 3D»; el id
// «hojas3d» se conserva porque así quedaron guardados los artefactos).
//
// Al entrar NO se abre un editor: se muestra el menú de herramientas de la
// mesa; cada herramienta tiene su propio editor.
//   #/hojas3d                     → menú de la mesa
//   #/hojas3d/popup3d             → «Crear página pop 3D» (nueva)
//   #/hojas3d/baules              → «Baúles de recuerdo» (nuevo)
//   #/hojas3d/lineas              → «Líneas de Tiempo Creativas»
//   #/hojas3d/murales             → «Murales Grupales»
//   #/hojas3d/<herramienta>?a=<id>  → abrir un artefacto guardado
//   (#/hojas3d?a=<id> sin herramienta = página pop 3D, enlaces viejos)

import { html, useState, useEffect } from "../lib.js";
import { db, collection, query, orderBy, limit, onSnapshot, doc, deleteDoc } from "../firebase.js";
import { css, msDe, haceCuanto } from "../ui.js";
import { confirmar, notificar, lugar } from "../dialogo.js";
import { svgLinea, icono, tipoDe } from "../iconos.js";

const MESA = "hojas3d";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
const NARANJA = "oklch(62% 0.17 48)", CAFE = "oklch(46% 0.1 45)";

/** Herramientas de la mesa. `editor` = módulo que se carga al abrirla. */
const HERRAMIENTAS = [
  { id: "popup3d", titulo: "Crear página pop 3D", descripcion: "Arma tu propio escenario o parte de uno de 10 ejemplos: capas que se abren solas, figuras, letreros y solapas que se levantan a mano, con tus fotos. Todo sale en el PDF para armar en el cuaderno.", icono: "popup", color: "oklch(56% 0.16 45)",
    editor: () => import("../hojas3d/popup3d/editor.js?v=20261218") },
  { id: "baules", titulo: "Baúles de recuerdo", descripcion: "18 cajas para recortar, doblar y pegar: cofres, baúl pirata, cajón, casita, caja sorpresa y más. Decora cada cara con fotos, textos, líneas y figuras, mírala armarse en 3D y descarga el PDF.", icono: "baul", color: "oklch(46% 0.1 55)",
    editor: () => import("../hojas3d/baules/editor.js?v=20261218") },
  { id: "lineas", titulo: "Líneas de Tiempo Creativas", descripcion: "Líneas de tiempo para recortar y armar: la giratoria, la torre que se levanta al abrir, la cordillera de tarjetas, el marco con una figura que gira, el teatro de ventanas con tres planos, la cascada de fichas que caen al halar una lengüeta, el mapa que se despliega al abrir una carpeta, el libro plegado y la estantería de bloques que se levantan. Escribe fechas y hechos, pon fotos, cambia formas y colores, mírala armarse en 3D y descarga el PDF.", icono: "linea", color: "oklch(48% 0.14 300)",
    editor: () => import("../hojas3d/lineas/editor.js?v=20261223") },
  { id: "murales", titulo: "Murales Grupales", descripcion: "Un mural grande hecho entre todos: de 4 a 24 hojas que se unen fácil. Sube una foto y se reparte sola, o elige entre 25 diseños para colorear, escribir y completar. Asigna una hoja a cada estudiante, míralo armarse en 3D y descarga el PDF.", icono: "mural", color: "oklch(50% 0.13 25)",
    editor: () => import("../hojas3d/murales/editor.js?v=20261222") }
];

css("v-mesa-hojas3d", `
  .mh-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};}
  .mh-cuerpo{max-width:1180px;margin:0 auto;padding:clamp(16px,3vw,30px) clamp(16px,3vw,32px) 44px;box-sizing:border-box;}
  .mh-hero{position:relative;overflow:hidden;border-radius:22px;padding:clamp(22px,4vw,36px);color:oklch(98% 0.01 70);
    background:linear-gradient(120deg, oklch(30% 0.06 40) 0%, oklch(44% 0.12 42) 45%, oklch(62% 0.16 55) 100%);box-shadow:0 18px 40px -18px oklch(30% 0.1 45 / 0.6);}
  .mh-volver{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:oklch(92% 0.04 75);padding:6px 11px 6px 8px;border-radius:999px;background:oklch(98% 0.01 70 / 0.12);border:1px solid oklch(98% 0.01 70 / 0.18);}
  .mh-volver:hover{background:oklch(98% 0.01 70 / 0.2);}
  .mh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px;}
  .mh-her{display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:16px;background:${PAPEL};border:1px solid ${BORDE};color:inherit;position:relative;transition:transform .18s, box-shadow .18s, border-color .18s;}
  a.mh-her:hover{transform:translateY(-3px);border-color:var(--c);box-shadow:0 16px 30px -12px color-mix(in oklab, var(--c) 45%, transparent);}
  .mh-her.apagada{opacity:.72;}
  .mh-ic{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff;background:var(--c);flex:none;}
  .mh-chip{font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;padding:4px 9px;border-radius:999px;}
  .mh-arts{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;}
  .mh-art{background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;overflow:hidden;display:flex;flex-direction:column;transition:border-color .15s, box-shadow .15s;}
  .mh-art:hover{border-color:oklch(80% 0.06 60);box-shadow:0 10px 24px -12px oklch(30% 0.06 45 / 0.4);}
  .mh-mini{aspect-ratio:3/2;background:oklch(94% 0.02 70);display:flex;align-items:center;justify-content:center;color:${TINTA3};}
  .mh-mini img{width:100%;height:100%;object-fit:cover;display:block;}
  .mh-borrar{border:none;background:none;color:${TINTA3};cursor:pointer;padding:6px;border-radius:8px;display:flex;}
  .mh-borrar:hover{background:oklch(95% 0.03 25);color:oklch(50% 0.17 25);}
`);

function leerHash() {
  const h = location.hash.replace(/^#\/?/, "");
  const [ruta, qs] = h.split("?");
  const partes = ruta.split("/");
  const p = new URLSearchParams(qs || "");
  return { herramienta: partes[1] || "", a: p.get("a") || "" };
}

function useHash() {
  const [h, setH] = useState(leerHash);
  useEffect(() => {
    const f = () => setH(leerHash());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return h;
}

/** Carga perezosa del editor de una herramienta. */
const editores = {};
function Editor({ herramienta, sesion, a }) {
  const [Comp, setComp] = useState(() => editores[herramienta.id] || null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (Comp) return;
    let vivo = true;
    herramienta.editor()
      .then(m => { editores[herramienta.id] = m.default; if (vivo) setComp(() => m.default); })
      .catch(err => { console.error(err); if (vivo) setError(true); });
    return () => { vivo = false; };
  }, []);
  if (error) return html`<div style="padding:60px 20px;text-align:center;color:${TINTA2};font-weight:600;">No se pudo cargar la herramienta. <a href="" style="text-decoration:underline;">Recargar</a></div>`;
  if (!Comp) return html`<div style="min-height:var(--alto-vista,100vh);display:flex;align-items:center;justify-content:center;color:${TINTA3};font-weight:700;">Preparando la mesa…</div>`;
  return html`<${Comp} sesion=${sesion} artefactoId=${a || null} onSalir=${() => { location.hash = "#/" + MESA; }}/>`;
}

/** Artefactos de esta mesa (del más reciente al más antiguo). */
function useArtefactosMesa(uid) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!uid || !db) return;
    const q = query(collection(db, "usuarios", uid, "artefactos"), orderBy("editado", "desc"), limit(80));
    return onSnapshot(q,
      (snap) => setLista(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(a => a.mesa === MESA)),
      (err) => { console.error("Artefactos de la mesa:", err); setLista([]); });
  }, [uid]);
  return lista;
}

export default function MesaHojas3D({ sesion }) {
  const { herramienta, a } = useHash();
  const uid = sesion.user && sesion.user.uid;
  const lista = useArtefactosMesa(uid);

  // Editor: herramienta pedida, o la del artefacto que se abre desde el Inicio.
  const her = HERRAMIENTAS.find(h => h.id === (herramienta || (a ? "popup3d" : "")) && h.editor);
  if (her) return html`<${Editor} key=${her.id + ":" + a} herramienta=${her} sesion=${sesion} a=${a}/>`;

  async function borrar(ev, art) {
    ev.preventDefault();
    const ancla = lugar(ev);
    if (!(await confirmar({ titulo: "¿Eliminar «" + (art.titulo || "Sin título") + "»?", mensaje: "Se borrarán sus ajustes guardados. Los PDF que ya descargaste no se ven afectados.", aceptar: "Eliminar", peligro: true }))) return;
    try { await deleteDoc(doc(db, "usuarios", uid, "artefactos", art.id)); notificar("Eliminado", ancla); }
    catch (err) { console.error(err); notificar("No se pudo eliminar", ancla, "error"); }
  }

  return html`
<div class="mh-raiz">
  <main class="mh-cuerpo">
    <section class="mh-hero">
      <svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" style="position:absolute;inset:0;width:100%;height:100%;opacity:.22;">
        <g fill="none" stroke="oklch(96% 0.05 78)" stroke-width="1.6" stroke-linejoin="round">
          <path d="M250 120 L320 105 L390 120 M320 105 L320 40 M300 112 L320 70 L340 112"/>
          <path d="M260 60 l18 -22 l18 22 z M350 70 l12 -16 l12 16 z"/>
          <circle cx="380" cy="18" r="70"/><circle cx="380" cy="18" r="110"/>
        </g>
      </svg>
      <div style="position:relative;">
        <a class="mh-volver" href="#/">${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 16)} Inicio</a>
        <div style="display:flex;align-items:center;gap:14px;margin-top:16px;">
          <span style="width:58px;height:58px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:oklch(99% 0.005 75 / 0.18);border:1px solid oklch(99% 0.005 75 / 0.3);">${icono("popup", 30)}</span>
          <div>
            <div style="font-size:11.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(88% 0.1 85);">Mesa de taller · Artefactos</div>
            <h1 style="font-family:'Fraunces',serif;font-size:clamp(28px,4.5vw,42px);font-weight:600;margin:2px 0 0;line-height:1.05;">Artefactos en 3D</h1>
          </div>
        </div>
        <p style="font-size:15px;line-height:1.55;color:oklch(93% 0.025 70);max-width:600px;margin:14px 0 0;">Artefactos que salen del cuaderno: páginas con figuras que se levantan, baúles para guardar recuerdos, líneas de tiempo que giran y murales entre todos. Elige una herramienta para empezar.</p>
      </div>
    </section>

    <h2 style="font-size:17px;font-weight:800;color:${TINTA};margin:26px 0 12px;">Herramientas</h2>
    <div class="mh-grid">
      ${HERRAMIENTAS.map(h => {
        const dentro = html`
          <div style="display:flex;align-items:center;gap:12px;">
            <span class="mh-ic">${icono(h.icono, 24)}</span>
            <span class="mh-chip" style=${h.editor ? "margin-left:auto;background:oklch(94% 0.05 60);color:" + CAFE + ";" : "margin-left:auto;background:oklch(95% 0.012 70);color:" + TINTA3 + ";"}>${h.editor ? "Abrir" : "Próximamente"}</span>
          </div>
          <h3 style="font-size:16px;font-weight:800;color:${TINTA};margin:4px 0 0;">${h.titulo}</h3>
          <p style="font-size:13px;color:${TINTA2};margin:0;line-height:1.5;">${h.descripcion}</p>`;
        return h.editor
          ? html`<a key=${h.id} class="mh-her" style=${"--c:" + h.color} href=${"#/" + MESA + "/" + h.id}>${dentro}</a>`
          : html`<div key=${h.id} class="mh-her apagada" style=${"--c:" + h.color} aria-disabled="true">${dentro}</div>`;
      })}
    </div>

    <h2 style="font-size:17px;font-weight:800;color:${TINTA};margin:30px 0 12px;">Lo que has creado en esta mesa</h2>
    ${lista === null ? html`<div style="font-size:13px;color:${TINTA3};font-weight:600;">Cargando…</div>`
      : lista.length === 0 ? html`
        <div style="padding:22px;border:1.5px dashed ${BORDE};border-radius:16px;text-align:center;color:${TINTA2};font-size:13.5px;font-weight:600;">
          Aún no hay nada aquí. Empieza con <a href=${"#/" + MESA + "/popup3d"} style="color:${NARANJA};font-weight:800;">Crear página pop 3D</a>, <a href=${"#/" + MESA + "/baules"} style="color:${NARANJA};font-weight:800;">Baúles de recuerdo</a>, <a href=${"#/" + MESA + "/lineas"} style="color:${NARANJA};font-weight:800;">Líneas de Tiempo Creativas</a> o <a href=${"#/" + MESA + "/murales"} style="color:${NARANJA};font-weight:800;">Murales Grupales</a>.
        </div>`
      : html`
        <div class="mh-arts">
          ${lista.map(art => html`
            <a key=${art.id} class="mh-art" href=${"#/" + MESA + "/" + (art.tipo || "popup3d") + "?a=" + encodeURIComponent(art.id)}>
              <div class="mh-mini">${art.miniatura ? html`<img src=${art.miniatura} alt="" loading="lazy"/>` : icono(tipoDe(art.tipo).icono, 34)}</div>
              <div style="display:flex;align-items:center;gap:8px;padding:10px 10px 10px 13px;">
                <div style="min-width:0;flex:1;">
                  <div style="font-size:14px;font-weight:800;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${art.titulo || "Sin título"}</div>
                  <div style="font-size:12px;color:${TINTA3};font-weight:600;margin-top:1px;">${art.tipo === "baules" ? "Baúl de recuerdo" : art.tipo === "lineas" ? "Línea de tiempo" : art.tipo === "murales" ? "Mural grupal" : "Página pop 3D"} · ${haceCuanto(msDe(art.editado) || msDe(art.creado))}</div>
                </div>
                <button class="mh-borrar" onClick=${(ev) => borrar(ev, art)} title="Eliminar" aria-label=${"Eliminar " + (art.titulo || "artefacto")}>
                  ${svgLinea(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 17)}
                </button>
              </div>
            </a>`)}
        </div>`}
  </main>
</div>`;
}
