// mesa-imagenes.js — «Mesa de arte con video» (id imagenes, el de siempre).
//
//   #/imagenes                      → crear y lo guardado
//   #/imagenes/nuevo                → editor en blanco
//   #/imagenes/artevideo?a=<id>     → abrir uno guardado
// La página que abre el celular es ver.html (pública, sin cuenta).

import { html, useState, useEffect } from "../lib.js";
import { db, collection, query, orderBy, limit, onSnapshot, doc, deleteDoc } from "../firebase.js";
import { css, msDe, haceCuanto } from "../ui.js";
import { confirmar, notificar, lugar } from "../dialogo.js";
import { svgLinea, icono } from "../iconos.js?v=20261223j";
import { borrarRespuestas } from "../arte/respuestas.js?v=20261227b";
import Editor, { quitarEnlace } from "../arte/editor.js?v=20261227b";

const MESA = "imagenes";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)", TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", NARANJA = "oklch(62% 0.17 48)";

css("v-mesa-arte", `
  .ma{min-height:var(--alto-vista,100vh);background:${FONDO};color:${TINTA};} .ma main{max-width:1180px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,32px) 48px;box-sizing:border-box;}
  .ma-volver{display:inline-flex;align-items:center;gap:5px;font-size:13.5px;font-weight:800;color:${TINTA2};padding:6px 10px 6px 0;}
  .ma h1{font-family:'Fraunces',serif;font-size:clamp(27px,4vw,38px);font-weight:600;margin:8px 0 6px;line-height:1.1;} .ma h2{font-size:19px;font-weight:800;margin:38px 0 14px;}
  .ma p{font-size:15px;line-height:1.55;color:${TINTA2};max-width:64ch;margin:0 0 22px;}
  .ma-crear{display:inline-flex;align-items:center;gap:9px;background:oklch(54% 0.16 45);color:#fff;border-radius:12px;padding:14px 22px;font-size:16px;font-weight:800;} .ma-crear:hover{background:oklch(49% 0.155 44);}
  .ma-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:16px;}
  .ma-t{background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;overflow:hidden;} .ma-t:hover{border-color:${NARANJA};}
  .ma-img{aspect-ratio:4/3;background:oklch(93.5% 0.016 70);display:flex;align-items:center;justify-content:center;color:${TINTA2};} .ma-img img{width:100%;height:100%;object-fit:cover;display:block;}
  .ma-pie{display:flex;align-items:center;gap:6px;padding:11px 8px 12px 14px;} .ma-pie div{flex:1;min-width:0;} .ma-pie b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .ma-pie span{font-size:13px;color:${TINTA2};}
  .ma-x{border:none;background:none;color:${TINTA2};cursor:pointer;padding:9px;border-radius:8px;display:flex;} .ma-x:hover{background:oklch(95% 0.03 25);color:oklch(48% 0.16 25);}
  .ma a:focus-visible,.ma button:focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:3px;}
`);

function leerHash() { const [r, q] = location.hash.replace(/^#\/?/, "").split("?"); return { sub: r.split("/")[1] || "", a: new URLSearchParams(q || "").get("a") || "" }; }

export default function MesaArte({ sesion }) {
  const uid = sesion.user && sesion.user.uid, [h, setH] = useState(leerHash), [lista, setLista] = useState(null), [error, setError] = useState(false);
  useEffect(() => { const f = () => { setH(leerHash()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  useEffect(() => {
    if (!uid || !db) return;
    return onSnapshot(query(collection(db, "usuarios", uid, "artefactos"), orderBy("editado", "desc"), limit(200)),
      (s) => { setError(false); setLista(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.mesa === MESA)); },
      (err) => { console.error("Artefactos de la mesa:", err); setError(true); setLista([]); });
  }, [uid]);
  const salir = () => { location.hash = "#/" + MESA; };
  if (h.a) return html`<${Editor} key=${h.a} sesion=${sesion} artefactoId=${h.a} onSalir=${salir}/>`;
  if (h.sub === "nuevo") return html`<${Editor} key="nuevo" sesion=${sesion} onSalir=${salir}/>`;

  async function borrar(ev, art) {
    const ancla = lugar(ev);
    if (!(await confirmar({ titulo: "¿Eliminar «" + (art.titulo || "Sin título") + "»?", mensaje: "Si lo compartiste, el enlace deja de funcionar. También se borran sus respuestas.", aceptar: "Eliminar", peligro: true }))) return;
    try { await quitarEnlace(art.id); await borrarRespuestas(uid, art.id); await deleteDoc(doc(db, "usuarios", uid, "artefactos", art.id)); notificar("Eliminado", ancla); } catch (err) { console.error(err); notificar("No se pudo eliminar", ancla, "error"); }
  }
  return html`<div class="ma"><main>
    <a class="ma-volver" href="#/">${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17)} Inicio</a>
    <h1>Mesa de arte con video</h1>
    <p>Imprime una imagen en grande y dale movimiento: al apuntarle con el celular aparece encima una frase, una pregunta o un video.</p>
    <a class="ma-crear" href=${"#/" + MESA + "/nuevo"}>${svgLinea(html`<path d="M12 5v14M5 12h14"/>`, 20)} Subir imágenes</a>
    <h2>Lo que has guardado</h2>
    <div class="ma-grid">${(lista || []).map(art => html`<div key=${art.id} class="ma-t"><a href=${"#/" + MESA + "/" + art.tipo + "?a=" + encodeURIComponent(art.id)} aria-label=${"Abrir " + (art.titulo || "Sin título")}><div class="ma-img">${art.miniatura ? html`<img src=${art.miniatura} alt="" loading="lazy"/>` : icono("arteVideo", 34)}</div></a>
      <div class="ma-pie"><div><b>${art.titulo || "Sin título"}</b><span>${haceCuanto(msDe(art.editado) || msDe(art.creado))}</span></div><button class="ma-x" title="Eliminar" aria-label=${"Eliminar " + (art.titulo || "artefacto")} onClick=${(ev) => borrar(ev, art)}>${svgLinea(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 17)}</button></div></div>`)}</div>
    ${error ? html`<p style="color:oklch(48% 0.16 25);">No se pudo leer lo que has guardado. Revisa tu conexión y recarga la página.</p>` : lista === null ? html`<p>Cargando…</p>` : !lista.length && html`<p>Aún no has guardado nada en esta mesa.</p>`}
  </main></div>`;
}
