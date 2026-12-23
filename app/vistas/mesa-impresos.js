// mesa-impresos.js — «Mesa de impresos creativos» (id impresos).
//
//   #/impresos                    → todo lo que se puede crear y, debajo, lo guardado
//   #/impresos/nuevo?t=<tipo>     → editor con ese tipo, en blanco
//   #/impresos/<comic|diagrama>?a=<id>  → abrir un artefacto guardado

import { html, useState, useEffect, useRef } from "../lib.js";
import { db, collection, query, orderBy, limit, onSnapshot, doc, deleteDoc } from "../firebase.js";
import { css, msDe, haceCuanto } from "../ui.js";
import { confirmar, notificar, lugar } from "../dialogo.js";
import { svgLinea, icono, tipoDe } from "../iconos.js";
import { TIPOS, tipoPorId } from "../impresos/catalogo.js?v=20261223b";
import { estadoNuevo } from "../impresos/estado.js?v=20261223b";
import { foto, pintarSuelto, fuentesListas } from "../impresos/arte.js?v=20261223b";
import Editor from "../impresos/editor.js?v=20261223b";

const MESA = "impresos";
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(55% 0.02 58)", NARANJA = "oklch(62% 0.17 48)";

css("v-mesa-impresos", `
  .mi-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};}
  .mi-cuerpo{max-width:1180px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,32px) 48px;box-sizing:border-box;}
  .mi-volver{display:inline-flex;align-items:center;gap:5px;font-size:13.5px;font-weight:800;color:${TINTA2};padding:6px 10px 6px 4px;border-radius:8px;} .mi-volver:hover{color:${TINTA};}
  .mi-raiz h1{font-family:'Fraunces',serif;font-size:clamp(27px,4vw,38px);font-weight:600;color:${TINTA};margin:8px 0 6px;line-height:1.1;}
  .mi-intro{font-size:15px;line-height:1.55;color:${TINTA2};max-width:64ch;margin:0 0 24px;}
  .mi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:16px;}
  .mi-tarjeta{background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;overflow:hidden;display:flex;flex-direction:column;color:inherit;transition:border-color .15s,box-shadow .15s;}
  .mi-tarjeta:hover{border-color:${NARANJA};box-shadow:0 10px 24px -12px oklch(30% 0.06 45 / .4);}
  .mi-libre .mi-img{background:${NARANJA};color:oklch(99% 0.01 75);} .mi-libre:hover .mi-img{background:oklch(57% 0.17 46);}
  .mi-cab{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:22px;} .mi-cab .mi-intro{margin:0;}
  .mi-raiz h2{font-size:19px;font-weight:800;color:${TINTA};margin:38px 0 14px;scroll-margin-top:20px;}
  .mi-ir{margin-left:auto;border:1.5px solid ${BORDE};background:${PAPEL};border-radius:10px;padding:10px 14px;font:inherit;font-size:13.5px;font-weight:800;color:${TINTA};cursor:pointer;} .mi-ir:hover{border-color:${NARANJA};}
  .mi-img{position:relative;aspect-ratio:4/3;background:oklch(93.5% 0.016 70);display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;color:${TINTA3};}
  .mi-img img{position:absolute;inset:10px;margin:auto;max-width:calc(100% - 20px);max-height:calc(100% - 20px);display:block;box-shadow:0 3px 10px oklch(30% 0.04 50 / .18);background:#fff;}
  .mi-pie{padding:12px 14px 14px;} .mi-pie b{display:block;font-size:15px;font-weight:800;color:${TINTA};} .mi-pie span{display:block;font-size:13px;line-height:1.45;color:${TINTA2};margin-top:3px;}
  .mi-borrar{border:none;background:none;color:${TINTA3};cursor:pointer;padding:8px;border-radius:8px;display:flex;} .mi-borrar:hover{background:oklch(95% 0.03 25);color:oklch(50% 0.17 25);}
  .mi-raiz a:focus-visible,.mi-raiz button:focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:3px;}
`);

function leerHash() {
  const [ruta, qs] = location.hash.replace(/^#\/?/, "").split("?"), p = new URLSearchParams(qs || "");
  return { sub: ruta.split("/")[1] || "", a: p.get("a") || "", t: p.get("t") || "" };
}
function useHash() {
  const [h, setH] = useState(leerHash);
  useEffect(() => { const f = () => { setH(leerHash()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return h;
}
const Volver = ({ a, children }) => html`<a class="mi-volver" href=${a}>${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17)} ${children}</a>`;

const MINIS = new Map();
/** Miniatura de la galería; la del cómic lleva encima algunos recortables. */
function miniatura(id) {
  const e = estadoNuevo(id), c = foto(e, 560);
  if (id === "comic") {
    const ctx = c.getContext("2d"), k = 560 / 215.9, S = e.sueltos, sitios = [[S[0], 62, 50, 1], [S[5], 158, 72, 1.3], [S[2], 58, 134, 1], [S[7], 155, 150, 1.25], [S[1], 60, 212, 1], [S[8], 156, 226, 1.25]];
    for (const [s, x, y, z] of sitios) { ctx.setTransform(k * z, 0, 0, k * z, x * k, y * k); pintarSuelto(ctx, s, e); }
  }
  return c.toDataURL("image/jpeg", 0.85);
}
function Galeria() {
  const [, ver] = useState(0);
  useEffect(() => {
    let vivo = true;
    (async () => {
      await fuentesListas;
      for (const t of TIPOS) {
        if (!vivo) return;
        if (MINIS.has(t.id) || t.id === "libre") continue;
        try { MINIS.set(t.id, miniatura(t.id)); } catch (err) { console.error(err); }
        ver(v => v + 1); await new Promise(r => setTimeout(r, 0));
      }
    })();
    return () => { vivo = false; };
  }, []);
  return html`<div class="mi-grid">${TIPOS.map(t => html`<a key=${t.id} class=${"mi-tarjeta" + (t.id === "libre" ? " mi-libre" : "")} href=${"#/" + MESA + "/nuevo?t=" + t.id}><div class="mi-img">${t.id === "libre" ? svgLinea(html`<path d="M12 4v16M4 12h16"/>`, 64) : MINIS.has(t.id) && html`<img src=${MINIS.get(t.id)} alt=""/>`}</div><div class="mi-pie"><b>${t.nombre}</b><span>${t.para}</span></div></a>`)}</div>`;
}

export default function MesaImpresos({ sesion }) {
  const { sub, a, t } = useHash(), uid = sesion.user && sesion.user.uid;
  const [lista, setLista] = useState(null), [error, setError] = useState(false), guardados = useRef(null);
  useEffect(() => {
    if (!uid || !db) return;
    return onSnapshot(query(collection(db, "usuarios", uid, "artefactos"), orderBy("editado", "desc"), limit(200)),
      (s) => { setError(false); setLista(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.mesa === MESA)); },
      (err) => { console.error("Artefactos de la mesa:", err); setError(true); setLista([]); });
  }, [uid]);

  const salir = () => { location.hash = "#/" + MESA; };
  if (a) return html`<${Editor} key=${"a" + a} sesion=${sesion} artefactoId=${a} onSalir=${salir}/>`;
  if (sub === "nuevo" && tipoPorId(t)) return html`<${Editor} key=${"t" + t} sesion=${sesion} tipoNuevo=${t} onSalir=${salir}/>`;

  async function borrar(ev, art) {
    const ancla = lugar(ev);
    if (!(await confirmar({ titulo: "¿Eliminar «" + (art.titulo || "Sin título") + "»?", mensaje: "Los PDF que ya descargaste no se ven afectados.", aceptar: "Eliminar", peligro: true }))) return;
    try { await deleteDoc(doc(db, "usuarios", uid, "artefactos", art.id)); notificar("Eliminado", ancla); } catch (err) { console.error(err); notificar("No se pudo eliminar", ancla, "error"); }
  }
  return html`<div class="mi-raiz"><main class="mi-cuerpo"><${Volver} a="#/">Inicio<//>
    <h1>Mesa de impresos creativos</h1>
    <div class="mi-cab"><p class="mi-intro">Elige qué crear. El estudiante escribe, recorta, ordena y pega.</p>${lista && lista.length > 0 && html`<button class="mi-ir" onClick=${() => guardados.current.scrollIntoView({ behavior: "smooth" })}>Ver lo guardado (${lista.length})</button>`}</div>
    <${Galeria}/>
    <h2 ref=${guardados}>Lo que has guardado</h2>
    <div class="mi-grid">
      ${(lista || []).map(art => html`<div key=${art.id} class="mi-tarjeta"><a href=${"#/" + MESA + "/" + art.tipo + "?a=" + encodeURIComponent(art.id)} style="flex:1;" aria-label=${"Abrir " + (art.titulo || "Sin título")}><div class="mi-img">${art.miniatura ? html`<img src=${art.miniatura} alt="" loading="lazy"/>` : icono(tipoDe(art.tipo).icono, 34)}</div></a>
        <div class="mi-pie" style="display:flex;align-items:center;gap:6px;padding-right:8px;"><div style="flex:1;min-width:0;"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${art.titulo || "Sin título"}</b><span>${tipoDe(art.tipo).nombre} · ${haceCuanto(msDe(art.editado) || msDe(art.creado))}</span></div><button class="mi-borrar" title="Eliminar" aria-label=${"Eliminar " + (art.titulo || "artefacto")} onClick=${(ev) => borrar(ev, art)}>${svgLinea(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 17)}</button></div></div>`)}
    </div>
    ${lista === null ? html`<p class="mi-intro">Cargando…</p>` : !lista.length && !error && html`<p class="mi-intro">Aún no has guardado nada en esta mesa.</p>`}
    ${error && html`<p class="mi-intro" style="color:oklch(48% 0.16 25);">No se pudo leer lo que has guardado. Revisa tu conexión y recarga la página.</p>`}
  </main></div>`;
}
