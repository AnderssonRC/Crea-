// grupal.js — «Crear Actividad Grupal»: un espacio de escritura por grupo, cada uno
// con su frase. Sale un PDF con una hoja por grupo, o el JPG de un grupo suelto.
// El borrador, guardar y abrir están en guardado.js.

import { html, useState, useEffect } from "../../lib.js";
import { css } from "../../ui.js";
import { confirmar } from "../../dialogo.js";
import { Cifrado } from "./cifrado.js?v=20261226b";
import { separar, usadas, crearJPG, crearHojas, CARTA } from "./imagen.js?v=20261226b";
import { useGuardado, Abriendo } from "./guardado.js?v=20261227i";

const MIN = 2, MAX = 20, INICIAL = 4;

css("v-codificador-grupal", `
  .cod .gr-barra{display:flex;flex-wrap:wrap;align-items:center;gap:14px 22px;background:var(--bg2);border:1px solid var(--border);padding:16px 22px;margin-bottom:20px;}
  .cod .gr-num{display:flex;align-items:center;gap:10px;font-size:1.1rem;}
  .cod .gr-num button{width:38px;height:38px;border:1px solid var(--gold);background:transparent;color:var(--gold2);font-size:1.3rem;line-height:1;cursor:pointer;}
  .cod .gr-num button:hover:not(:disabled){background:rgba(200,153,74,.14);} .cod .gr-num button:disabled{opacity:.35;cursor:not-allowed;}
  .cod .gr-num output{font-family:'Cinzel',serif;font-size:1.4rem;color:var(--gold2);min-width:2ch;text-align:center;}
  .cod .gr-fin{display:flex;flex-wrap:wrap;gap:10px;margin-left:auto;}
  .cod .gr-barra .btn,.cod .gr-panel .btn{font-size:.68rem;letter-spacing:.12em;color:var(--text);} .cod .gr-barra .btn.accent{color:var(--gold2);}
  .cod .gr-panel{min-width:0;display:flex;flex-direction:column;gap:14px;}
  .cod .gr-panel textarea{min-height:96px;} .cod .gr-panel .output{min-height:96px;max-height:260px;overflow-y:auto;flex:1 0 auto;} .cod .gr-panel .actions{margin-top:0;}
  .cod .gr-nombre{width:100%;background:transparent;border:none;border-bottom:1px solid var(--border);color:var(--gold2);font-family:'Cinzel',serif;font-size:1.05rem;font-weight:600;letter-spacing:.06em;padding:4px 0 8px;outline:none;}
  .cod .gr-nombre:focus{border-color:var(--gold);} .cod .gr-nombre::placeholder{color:var(--gold2);opacity:1;}
  @media(max-width:680px){.cod .gr-fin{margin-left:0;}}
`);

const grupos = (de = []) => Array.from({ length: MAX }, (_, i) => ({ nombre: String(de[i]?.nombre || ""), frase: String(de[i]?.frase || "") }));
const CFG = {
  modo: "grupos", clave: "creamas_codificador_grupos_",
  nueva: () => ({ n: INICIAL, grupos: grupos() }),
  desde: (o) => ({ n: Math.min(MAX, Math.max(MIN, Math.round(o.n) || INICIAL)), grupos: grupos(Array.isArray(o.grupos) ? o.grupos : []) }),
  contenido: (e) => ({ n: e.n, grupos: e.grupos.slice(0, e.n) }), // solo los grupos a la vista
  escrito: (e) => e.grupos.some((g) => g.nombre || g.frase),
  falta: (e) => e.grupos.slice(0, e.n).some((g) => g.frase.trim()) ? "" : "Escribe al menos una frase"
};

const nombreDe = (g, i) => g.nombre.trim() || "Grupo " + (i + 1);

function Grupo({ g, i, letras, onCambio, onJPG, ocupado }) {
  const partes = separar(g.frase), hay = !!g.frase.trim(), nombre = nombreDe(g, i);
  return html`<section class="panel gr-panel" aria-label=${nombre}>
    <input class="gr-nombre" value=${g.nombre} maxlength="40" placeholder=${"Grupo " + (i + 1)} aria-label=${"Nombre del grupo " + (i + 1)} onInput=${(e) => onCambio({ nombre: e.target.value })}/>
    <textarea value=${g.frase} placeholder="Escribe la frase de este grupo…" aria-label=${"Frase de " + nombre} spellcheck="false" onInput=${(e) => onCambio({ frase: e.target.value })}></textarea>
    <${Cifrado} partes=${partes} letras=${letras} hay=${hay}/>
    <div class="actions">
      <button type="button" class="btn" disabled=${!g.frase} onClick=${() => onCambio({ frase: "" })}>Limpiar</button>
      <button type="button" class="btn" style="margin-left:auto;" disabled=${!hay || ocupado} onClick=${() => onJPG(partes, nombre)}>↓ JPG</button>
    </div>
  </section>`;
}

/** onUso(Set) avisa qué letras se usan, para encenderlas en el alfabeto. */
export default function Grupal({ uid, letras, onLetras, onAviso, onUso, abrir, onAbierto, onOtroModo }) {
  const { e, editar, ficha, abriendo, titulo } = useGuardado({ cfg: CFG, uid, abrir, onAbierto, onOtroModo });
  const [ocupado, setOcupado] = useState(false);
  const activos = e.grupos.slice(0, e.n), listos = activos.map((g, i) => ({ g, i })).filter(({ g }) => g.frase.trim());

  useEffect(() => { onUso(usadas(separar(activos.map((g) => g.frase).join(" ")))); }, [e]);

  const cambiar = (i, campos) => editar((p) => ({ grupos: p.grupos.map((g, j) => j === i ? { ...g, ...campos } : g) }));
  // Al quitar grupos sus frases se conservan: vuelven si se agregan de nuevo.
  const poner = (d) => editar((p) => ({ n: Math.min(MAX, Math.max(MIN, p.n + d)) }));

  async function hacer(fn, bien) {
    setOcupado(true);
    try { const m = await import("../../hojas3d/popup3d/plantilla.js?v=20261222"); await fn(m); onAviso(bien); }
    catch (err) { console.error(err); onAviso("No se pudo crear el archivo"); }
    setOcupado(false);
  }
  const jpg = (partes, nombre) => hacer(async (m) => m.descargar(await crearJPG(partes, nombre), m.nombreArchivo("mensaje cifrado " + nombre, ".jpg")), "Imagen guardada");
  const pdf = () => hacer(async (m) => {
    const hojas = [], t = titulo || "Mensajes cifrados grupos";
    for (const { g, i } of listos) hojas.push(...await crearHojas(separar(g.frase), nombreDe(g, i)));
    m.descargar(m.crearPDF(hojas, CARTA, t), m.nombreArchivo(t, ".pdf"));
  }, "PDF guardado");
  async function vaciar() {
    if (await confirmar({ titulo: "¿Vaciar todos los grupos?", mensaje: "Se borran los nombres y las frases que escribiste.", aceptar: "Vaciar", peligro: true })) editar({ grupos: grupos() });
  }

  if (abriendo) return html`<${Abriendo}/>`;
  return html`${ficha}
    <div class="gr-barra">
      <div class="gr-num" role="group" aria-label="Número de grupos">
        <span>Número de grupos</span>
        <button type="button" aria-label="Quitar un grupo" disabled=${e.n <= MIN} onClick=${() => poner(-1)}>−</button>
        <output>${e.n}</output>
        <button type="button" aria-label="Agregar un grupo" disabled=${e.n >= MAX} onClick=${() => poner(1)}>+</button>
      </div>
      <div class="gr-fin">
        <button type="button" class="btn" disabled=${!CFG.escrito(e)} onClick=${vaciar}>Vaciar todo</button>
        <button type="button" class="btn" onClick=${onLetras}>${letras ? "Ocultar letras" : "Mostrar letras"}</button>
        <button type="button" class="btn accent" disabled=${!listos.length || ocupado} onClick=${pdf}>${ocupado ? "Generando…" : "↓ PDF · " + listos.length + " de " + e.n + " grupos"}</button>
      </div>
    </div>
    <div class="grid">
      ${activos.map((g, i) => html`<${Grupo} key=${i} g=${g} i=${i} letras=${letras} ocupado=${ocupado} onCambio=${(c) => cambiar(i, c)} onJPG=${jpg}/>`)}
    </div>`;
}
