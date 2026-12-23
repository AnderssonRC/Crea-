// ui.js — piezas de interfaz comunes del taller «Líneas de Tiempo Creativas»:
// iconos, controles pequeños y el panel 3D de los diseños que se abren con
// una «apertura» (Torre y Cordillera). Los estilos (clases lt-*) están en
// editor.js.

import { html, useState, useEffect, useRef } from "../../../lib.js";

export const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
export const BORDE = "oklch(90.5% 0.014 65)", MORADO = "oklch(48% 0.14 300)";

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace(".", ",");

const sv = (d, t = 18) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const IC = {
  volver: sv(html`<path d="M15 18l-6-6 6-6"/>`),
  guardar: sv(html`<path d="M5 4h11l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1V4z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>`),
  pdf: sv(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/>`),
  ajustes: sv(html`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`),
  foto: sv(html`<path d="M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z"/><path d="M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM20.5 15.5l-5-5L4 19.5"/>`, 17),
  deshacer: sv(html`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>`, 17),
  rehacer: sv(html`<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>`, 17),
  borrar: sv(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 16),
  play: sv(html`<path d="M7 5l12 7-12 7z"/>`, 16),
  alerta: sv(html`<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>`, 16),
  izq: sv(html`<path d="M15 18l-6-6 6-6"/>`, 16),
  der: sv(html`<path d="M9 6l6 6-6 6"/>`, 16),
  abrir: sv(html`<path d="M12 4a8 8 0 108 8"/><path d="M12 4l-3-2M12 4l-3 2.5"/>`, 16),
  cerrar: sv(html`<path d="M12 4a8 8 0 11-8 8"/><path d="M12 4l3-2M12 4l3 2.5"/>`, 16),
  libroAbierto: sv(html`<path d="M3 6.5c3-1.3 6-1.3 9 .5 3-1.8 6-1.8 9-.5v12c-3-1.3-6-1.3-9 .5-3-1.8-6-1.8-9-.5z"/><path d="M12 7v12"/>`, 16),
  libroCerrado: sv(html`<path d="M6 4h11a1 1 0 011 1v15H7a1 1 0 01-1-1z"/><path d="M6 17a2 2 0 012-2h10"/>`, 16),
  general: sv(html`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`, 16),
  subir: sv(html`<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>`, 16),
  lapiz: sv(html`<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>`, 16),
  arriba: sv(html`<path d="M12 19V5M6 11l6-6 6 6"/>`, 15),
  abajo: sv(html`<path d="M12 5v14M6 13l6 6 6-6"/>`, 15),
  linea: sv(html`<path d="M9.5 13a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0 M10.6 10.9L7.5 4.5a9 9 0 019 0l-3.1 6.4 M14.3 11.9l6.6-2.9a9 9 0 01-.4 8.6l-6.1-3.3 M3 21h18"/>`, 30),
  hoja: sv(html`<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>`, 16),
  reiniciar: sv(html`<path d="M4 12a8 8 0 108-8 8 8 0 00-5.7 2.3L4 8.5"/><path d="M4 4v4.5h4.5"/>`, 16),
  halar: sv(html`<path d="M12 4v13M7 12l5 5 5-5M6 20h12"/>`, 16),
  girar: sv(html`<path d="M12 3v18"/><path d="M5 9c0-1.5 3-3 7-3s7 1.5 7 3-3 3-7 3"/><path d="M15 9.5l-3 2.5 3 2.5"/>`, 16)
};

export function Segmento({ opciones, valor, onCambio }) {
  return html`<div class="lt-seg">${opciones.map(([v, t]) => html`<button key=${String(v)} type="button" class=${v === valor ? "on" : ""} onClick=${() => onCambio(v)}>${t}</button>`)}</div>`;
}
export function Rango({ etiqueta, valor, min, max, paso = 1, fmt = (v) => num(v), onCambio, onFin }) {
  return html`
    <div style="margin-top:9px;">
      <div class="lt-fila" style="justify-content:space-between;"><span class="lt-lbl">${etiqueta}</span><span class="lt-val">${fmt(valor)}</span></div>
      <input type="range" class="lt-rango" style="width:100%;" min=${min} max=${max} step=${paso} value=${valor} onInput=${(ev) => onCambio(+ev.target.value)} onChange=${onFin}/>
    </div>`;
}
export function Color({ etiqueta, valor, onCambio }) {
  return html`<label class="lt-fila" style="margin-top:8px;cursor:pointer;"><input type="color" class="lt-color" value=${/^#[0-9a-f]{6}$/i.test(valor || "") ? valor : "#888888"} onInput=${(ev) => onCambio(ev.target.value)}/><span class="lt-lbl">${etiqueta}</span></label>`;
}

/**
 * Panel 3D de los diseños que se abren y cierran: botón Armar, deslizador de
 * armado y de apertura, cerrar/abrir, hecho anterior/siguiente (acerca la
 * cámara) y vista general. `Vista` es la clase 3D del diseño.
 */
export function Panel3DApertura({ geo, e, imgs, ver, onFoco, Vista, lienzos, colores, min = 0, max = 180, inicial = 150, ayuda, acciones = [],
  rotulo = (v) => "Apertura " + Math.round(v) + "°", paso = 1, armarEn = null, trasArmar = null,
  extremos = [{ icono: IC.libroCerrado, titulo: "Cerrar" }, { icono: IC.libroAbierto, titulo: "Abrir del todo" }] }) {
  const caja = useRef(null), vista = useRef(null), anim = useRef(0);
  const [armado, setArmado] = useState(1);
  const [ap, setAp] = useState(inicial);
  const [foco, setFoco] = useState(null);
  const elegir = (i) => {
    const v = vista.current; if (!v) return;
    setFoco(i);
    if (i != null) onFoco(i);
    v.enfocarHecho(i);
  };
  useEffect(() => {
    const v = new Vista(caja.current);
    v.apertura = inicial;
    v.onCambio = (s) => setAp(s.apertura);
    v.onElegir = (i) => { if (i != null) elegir(i); };
    vista.current = v;
    return () => { cancelAnimationFrame(anim.current); v.destruir(); vista.current = null; };
  }, []);
  useEffect(() => {
    const v = vista.current;
    v.setModelo(geo, lienzos(geo, e, imgs), colores(e));
    v.setArmado(armado);
    setAp(v.apertura);
    if (foco != null && foco >= geo.N) setFoco(null);
  }, [geo]);
  useEffect(() => {
    const t = setTimeout(() => { if (vista.current) vista.current.setTexturas(lienzos(geo, e, imgs), colores(e)); }, 140);
    return () => clearTimeout(t);
  }, [e, ver]);
  function animarArmado() {
    cancelAnimationFrame(anim.current);
    const v = vista.current;
    setFoco(null); v.enfocarHecho(null);
    const a0 = armarEn == null ? max : armarEn;
    v.setApertura(a0, false); setAp(a0);
    const t0 = performance.now(), dur = 900 * (geo.pisos || 4);
    const cuadro = (t) => {
      const f = Math.min(1, (t - t0) / dur);
      setArmado(f); v.setArmado(f);
      if (f < 1) anim.current = requestAnimationFrame(cuadro);
      else setTimeout(() => {
        if (!vista.current) return;
        if (trasArmar) { trasArmar(vista.current); return; }
        vista.current.animarApertura(min + 2, 1300); setTimeout(() => vista.current && vista.current.animarApertura(inicial, 1600), 1500);
      }, 300);
    };
    anim.current = requestAnimationFrame(cuadro);
  }
  const d = foco != null ? e.fichas[foco] || {} : null;
  const listo = armado >= 0.999;
  return html`
    <div class="lt-3d">
      <div ref=${caja} style="position:absolute;inset:0;"></div>
      <div style="position:absolute;top:10px;left:12px;right:12px;font-size:12px;font-weight:700;color:${TINTA3};pointer-events:none;">${ayuda}</div>
      ${d && listo && html`
        <div class="lt-tarjeta">
          <div style="font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:${MORADO};">Hecho ${foco + 1} de ${geo.N}</div>
          <div class="f">${d.fecha || "—"}</div>
          ${d.titulo && html`<div class="t">${d.titulo}</div>`}
          ${d.texto && html`<p>${d.texto}</p>`}
        </div>`}
      <div class="lt-3d-ctl">
        <button class="lt-hb" onClick=${animarArmado} title="Ver cómo se arma">${IC.play} Armar</button>
        <label style="flex:1;min-width:110px;"><span class="lt-lbl">Armado ${Math.round(armado * 100)} %</span>
          <input type="range" class="lt-rango" style="width:100%;" min="0" max="1" step="0.01" value=${armado} onInput=${(ev) => { cancelAnimationFrame(anim.current); setArmado(+ev.target.value); vista.current.setArmado(+ev.target.value); }}/></label>
        <span style="width:1px;height:26px;background:${BORDE};"></span>
        <button class="lt-hb" disabled=${!listo} onClick=${() => vista.current.animarApertura(min)} title=${extremos[0].titulo}>${extremos[0].icono}</button>
        <label style="flex:1.4;min-width:140px;"><span class="lt-lbl">${rotulo(ap)}</span>
          <input type="range" class="lt-rango" style="width:100%;" min=${min} max=${max} step=${paso} value=${ap} disabled=${!listo} onInput=${(ev) => { cancelAnimationFrame(vista.current._anim); vista.current.setApertura(+ev.target.value); }}/></label>
        <button class="lt-hb" disabled=${!listo} onClick=${() => vista.current.animarApertura(max)} title=${extremos[1].titulo}>${extremos[1].icono}</button>
        <span style="width:1px;height:26px;background:${BORDE};"></span>
        <button class="lt-hb" disabled=${!listo || foco === 0} onClick=${() => elegir(foco == null ? 0 : Math.max(0, foco - 1))} title="Hecho anterior">${IC.izq}</button>
        <button class="lt-hb" disabled=${!listo || foco === geo.N - 1} onClick=${() => elegir(foco == null ? 0 : Math.min(geo.N - 1, foco + 1))} title="Hecho siguiente">${IC.der}</button>
        <button class="lt-hb" disabled=${foco == null} onClick=${() => elegir(null)} title="Ver todo">${IC.general}</button>
        ${acciones.length > 0 && html`<span style="width:1px;height:26px;background:${BORDE};"></span>`}
        ${acciones.map((a, j) => html`<button key=${j} class="lt-hb" disabled=${!listo} onClick=${() => vista.current && a.fn(vista.current)} title=${a.titulo}>${a.icono || ""} ${a.texto || ""}</button>`)}
      </div>
    </div>`;
}
