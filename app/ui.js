// ui.js — utilidades y piezas de interfaz compartidas.
import { html } from "./lib.js";

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/** Inserta un bloque de CSS una sola vez (cada vista trae sus estilos). */
export function css(id, texto) {
  if (document.getElementById(id)) return;
  const s = document.createElement("style");
  s.id = id;
  s.textContent = texto;
  document.head.appendChild(s);
}

/** Cierra un modal solo si el clic fue en el fondo oscuro, no dentro de la tarjeta. */
export const enFondo = (fn) => (e) => { if (e.target === e.currentTarget) fn(); };

/** Milisegundos de un campo de fecha (número o Timestamp de Firestore). */
export function msDe(x) {
  if (typeof x === "number") return x;
  if (x && typeof x.toMillis === "function") return x.toMillis();
  return 0;
}

/** «hace 5 min», «ayer», «12 dic». */
export function haceCuanto(ms) {
  if (!ms) return "";
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return "hace " + Math.floor(s / 60) + " min";
  if (s < 86400) return "hace " + Math.floor(s / 3600) + " h";
  const d = Math.floor(s / 86400);
  if (d === 1) return "ayer";
  if (d < 7) return "hace " + d + " días";
  return new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");
}

/* ---------- Acerca de Res Cogitans ---------- */

const TEXTO_ABOUT = "Res Cogitans es un proyecto que busca reivindicar el arte creador de los docentes, pues son Artesanos en su enseñar. Por esa razón, y sin descanso, se busca crear herramientas digitales, físicas y epistémicas que permitan al docente reivindicarse en su hacer social y político, mostrándose como un sabedor que une intelecto y materialidad (producción real), además de estar autorizado a ejercer bajo su razón intelectual y sus años de experiencia, cualquier tipo de transformación y decisión. Esto reivindica al docente como experto de la enseñanza, pues nadie más que él sabe el complejo Arte de Educar.";

/** oscuro = estilo del login; claro = estilo de la app. */
export function AboutModal({ abierto, onCerrar, oscuro }) {
  const c = oscuro
    ? { overlay: "oklch(12% 0.02 50 / 0.72)", panel: "oklch(23% 0.035 50)", borde: "1px solid oklch(38% 0.05 50)", sombra: "0 24px 60px oklch(6% 0.02 50 / 0.6)",
        titulo: "oklch(95% 0.02 75)", lema: "oklch(80% 0.16 65)", lemaSombra: "0 0 14px oklch(78% 0.16 60 / 0.2)",
        cerrar: "oklch(72% 0.03 60)", cerrarBg: "oklch(19% 0.03 50)", texto: "oklch(94% 0.02 70)", linea: "oklch(38% 0.05 50)", firma: "oklch(72% 0.03 60)" }
    : { overlay: "oklch(20% 0.03 45 / 0.55)", panel: "oklch(99% 0.005 75)", borde: "none", sombra: "0 24px 60px oklch(15% 0.03 50 / 0.4)",
        titulo: "oklch(28% 0.03 50)", lema: "oklch(55% 0.14 50)", lemaSombra: "none",
        cerrar: "oklch(55% 0.02 50)", cerrarBg: "oklch(95% 0.01 65)", texto: "oklch(35% 0.02 50)", linea: "oklch(90% 0.015 60)", firma: "oklch(45% 0.03 50)" };
  return html`
    <div onClick=${enFondo(onCerrar)} style="position:fixed;inset:0;background:${c.overlay};display:flex;align-items:center;justify-content:center;padding:20px;z-index:200;opacity:${abierto ? 1 : 0};visibility:${abierto ? "visible" : "hidden"};transition:opacity .18s, visibility .18s;">
      <div style="background:${c.panel};border:${c.borde};max-width:560px;width:100%;max-height:86vh;overflow-y:auto;border-radius:20px;padding:clamp(26px,4vw,38px);box-shadow:${c.sombra};box-sizing:border-box;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
          <img src="logo-res-cogitas.png" alt="" style="width:44px;height:44px;border-radius:11px;object-fit:cover;"/>
          <div style="line-height:1.1;">
            <div style="font-family:'Fraunces',serif;font-size:21px;font-weight:700;color:${c.titulo};">Res Cogitans</div>
            <div style="font-size:12px;font-weight:700;letter-spacing:0.04em;color:${c.lema};text-shadow:${c.lemaSombra};">EL ARTE DE EDUCAR</div>
          </div>
          <div style="flex:1;"></div>
          <button onClick=${onCerrar} aria-label="Cerrar" style="cursor:pointer;font-size:24px;line-height:1;color:${c.cerrar};width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:none;background:${c.cerrarBg};">×</button>
        </div>
        <p style="font-size:15px;line-height:1.72;color:${c.texto};margin:0 0 16px;font-family:'Fraunces',serif;">${TEXTO_ABOUT}</p>
        <div style="border-top:1px solid ${c.linea};padding-top:14px;font-size:13.5px;color:${c.firma};font-style:italic;">Att: Andersson Cortes y Res Cogitans</div>
      </div>
    </div>`;
}
