// mensaje.js — «Un mensaje»: un solo texto cifrado, que sale en JPG y se puede guardar.

import { html, useState, useEffect } from "../../lib.js";
import { Cifrado } from "./cifrado.js?v=20261226b";
import { separar, usadas, crearJPG } from "./imagen.js?v=20261226b";
import { useGuardado, Abriendo } from "./guardado.js?v=20261227i";

const CFG = {
  modo: "uno", clave: "creamas_codificador_mensaje_",
  nueva: () => ({ texto: "" }),
  desde: (o) => ({ texto: String(o.texto || "") }),
  contenido: (e) => ({ modo: "uno", texto: e.texto }),
  escrito: (e) => !!e.texto,
  falta: (e) => e.texto.trim() ? "" : "Escribe el mensaje"
};

export default function Mensaje({ uid, letras, onLetras, onAviso, onUso, abrir, onAbierto, onOtroModo }) {
  const { e, editar, ficha, abriendo, titulo } = useGuardado({ cfg: CFG, uid, abrir, onAbierto, onOtroModo });
  const [exportando, setExportando] = useState(false);
  const texto = e.texto, partes = separar(texto), hay = texto.trim().length > 0;
  const nPalabras = hay ? texto.trim().split(/\s+/).length : 0, nLetras = texto.length;
  useEffect(() => { onUso(usadas(partes)); }, [texto]);

  async function exportar() {
    setExportando(true);
    let msg = "Imagen guardada";
    try {
      const m = await import("../../hojas3d/popup3d/plantilla.js?v=20261222");
      m.descargar(await crearJPG(partes), m.nombreArchivo(titulo || "mensaje cifrado", ".jpg"));
    } catch (err) { console.error(err); msg = "No se pudo crear la imagen"; }
    setExportando(false);
    onAviso(msg);
  }

  if (abriendo) return html`<${Abriendo}/>`;
  return html`${ficha}
    <div class="grid">
      <section class="panel">
        <h2 class="panel-lbl">Texto original</h2>
        <textarea value=${texto} onInput=${(ev) => editar({ texto: ev.target.value })} placeholder="Escribe aquí tu mensaje secreto…" aria-label="Texto original" spellcheck="false"></textarea>
        <div class="actions">
          <button type="button" class="btn" disabled=${!texto} onClick=${() => editar({ texto: "" })}>Limpiar</button>
          <span class="wordcount">${nPalabras} ${nPalabras === 1 ? "palabra" : "palabras"} · ${nLetras} ${nLetras === 1 ? "letra" : "letras"}</span>
          <button type="button" class="btn" onClick=${onLetras}>${letras ? "Ocultar letras" : "Mostrar letras"}</button>
        </div>
      </section>
      <section class="panel">
        <h2 class="panel-lbl">Mensaje cifrado</h2>
        <${Cifrado} partes=${partes} letras=${letras} hay=${hay}/>
        <div class="actions"><button type="button" class="btn accent" onClick=${exportar} disabled=${!hay || exportando}>${exportando ? "Generando…" : "↓ Exportar JPG"}</button></div>
      </section>
    </div>`;
}
