// iconos.js — íconos de línea propios de Crea+ (en vez de emojis).
// Tamaño en px; color = currentColor. Los usan el ingreso y el Inicio.
import { html } from "./lib.js";

export const svgLinea = (d, t = 22) => html`<svg width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/** Trazos en una cuadrícula de 24 (también se usan sueltos en el fondo del saludo). */
export const TRAZO = {
  tijeras: "M6 9.2a3 3 0 100-6 3 3 0 000 6z M6 20.8a3 3 0 100-6 3 3 0 000 6z M8.2 8l12 12 M8.2 16L20.2 4",
  regla: "M3 16.5L16.5 3 21 7.5 7.5 21z M7 12.5l1.6 1.6 M9.5 10l2.4 2.4 M12 7.5l1.6 1.6 M14.5 5l2.4 2.4",
  pincel: "M14.5 3.5l6 6-8.5 8.5-6-6z M6 12c-2.1 0-3.5 1.7-3.5 3.8V20.5h4.6c2.1 0 3.4-1.5 3.4-3.5",
  lapiz: "M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z M14.5 6.5l3 3",
  pdf: "M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z M14 3v5h5 M9 13h6 M9 17h4",
  imagen: "M5.5 4.5h13a2 2 0 012 2v11a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11a2 2 0 012-2z M9 11.8a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z M20.5 15.5l-5-5L4 19.5",
  actividad: "M6.5 4h11A2.5 2.5 0 0120 6.5v11a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 17.5v-11A2.5 2.5 0 016.5 4z M9 9h.01 M15 9h.01 M12 12h.01 M9 15h.01 M15 15h.01",
  llama: "M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.2 2.3-5.2 3.6-7.8.4 1.7 1.3 2.9 2.4 3.4-.1-3 1.1-5.6 3.6-7.6-.2 2.9 3.4 5.4 3.4 9.5 0 4.3-2.6 8.5-6.5 8.5z",
  destello: "M12 3l1.9 5.6 5.6 1.9-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9z",
  manos: "M7 11V6.5a1.5 1.5 0 013 0V11 M10 10V5a1.5 1.5 0 013 0v5 M13 10V6.5a1.5 1.5 0 013 0v6.3c0 4-2.5 7.2-6.2 7.2-2.4 0-3.9-1-5.2-3l-2.1-3.3a1.5 1.5 0 012.5-1.6L7 13.7",
  carrete: "M6 4h12 M6 20h12 M7.5 4v16 M16.5 4v16 M7.5 8l9 2 M7.5 12l9 2 M7.5 16l9 2",
  papel: "M4 6.5l8-3.5 8 3.5-8 3.5z M4 6.5v11l8 3.5 8-3.5v-11 M12 10v11",
  modelo3d: "M12 6.5l5 2.8v5.7l-5 2.8-5-2.8V9.3z M7 9.3l5 2.8 5-2.8 M12 12.1v5.7 M12 2.5v4 M3 17.3L7 15 M21 17.3L17 15",
  caja: "M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16z M3.5 8L12 12.5 20.5 8 M12 12.5v8",
  popup: "M2.5 17.5l9.5 3 9.5-3 M12 20.5v-6 M7 16.5L12 6l5 10.5 M9.4 11.5h5.2",
  qr: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2.5v2.5H14z M19.5 14H20 M14 19.5v.5 M17 17h3v3h-3z",
  video: "M4 6.5h11a1.5 1.5 0 011.5 1.5v8a1.5 1.5 0 01-1.5 1.5H4A1.5 1.5 0 012.5 16V8A1.5 1.5 0 014 6.5z M16.5 10.5l5-3v9l-5-3",
  arteVideo: "M4 8V5.5A1.5 1.5 0 015.5 4H8 M16 4h2.5A1.5 1.5 0 0120 5.5V8 M20 16v2.5a1.5 1.5 0 01-1.5 1.5H16 M8 20H5.5A1.5 1.5 0 014 18.5V16 M9.5 8l6.5 4-6.5 4z",
  mapa: "M3 6.5L9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z M9 4v13.5 M15 6.5V20",
  baul: "M3.5 11h17v8a1 1 0 01-1 1h-15a1 1 0 01-1-1z M3.5 11V9.5A5.5 5.5 0 019 4h6a5.5 5.5 0 015.5 5.5V11 M10.5 11v3.2h3V11 M7 4.6V11 M17 4.6V11",
  linea: "M9.5 13a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0 M10.6 10.9L7.5 4.5a9 9 0 019 0l-3.1 6.4 M14.3 11.9l6.6-2.9a9 9 0 01-.4 8.6l-6.1-3.3 M3 21h18",
  comic: "M4 4h16v11h-8l-4.5 4.5V15H4z M8 8.5h8 M8 11.5h5",
  diagrama: "M9 3.5h6v5H9z M3 15.5h6v5H3z M15 15.5h6v5h-6z M12 8.5v3.5 M6 15.5V12h12v3.5",
  mural: "M4 5h16v14H4z M12 5v14 M4 12h6.5a1.5 1.5 0 003 0H20"
};

export const icono = (k, t) => svgLinea(html`<path d=${TRAZO[k]}/>`, t);

/** Ícono de cada tipo de artefacto. */
export const TIPO = {
  pdf: { nombre: "PDF", icono: "pdf", color: "oklch(54% 0.16 40)", tinte: "oklch(94% 0.04 50)" },
  imagen: { nombre: "Imagen", icono: "imagen", color: "oklch(48% 0.15 300)", tinte: "oklch(94.5% 0.03 300)" },
  actividad: { nombre: "Actividad", icono: "actividad", color: "oklch(46% 0.11 150)", tinte: "oklch(94.5% 0.035 150)" },
  popup3d: { nombre: "Pop 3D", icono: "popup", color: "oklch(54% 0.16 45)", tinte: "oklch(94% 0.045 60)" },
  baules: { nombre: "Baúl de recuerdo", icono: "baul", color: "oklch(46% 0.1 55)", tinte: "oklch(94% 0.035 70)" },
  lineas: { nombre: "Línea de tiempo", icono: "linea", color: "oklch(48% 0.14 300)", tinte: "oklch(94.5% 0.03 300)" },
  murales: { nombre: "Mural grupal", icono: "mural", color: "oklch(50% 0.13 25)", tinte: "oklch(94.5% 0.03 30)" },
  comic: { nombre: "Cómic", icono: "comic", color: "oklch(52% 0.17 30)", tinte: "oklch(94.5% 0.035 35)" },
  diagrama: { nombre: "Diagrama", icono: "diagrama", color: "oklch(50% 0.12 65)", tinte: "oklch(94.5% 0.04 80)" },
  lamina3d: { nombre: "Lámina en 3D", icono: "modelo3d", color: "oklch(42% 0.1 150)", tinte: "oklch(94.5% 0.04 150)" },
  artevideo: { nombre: "Arte con video", icono: "arteVideo", color: "oklch(48% 0.12 75)", tinte: "oklch(94.5% 0.05 85)" },
  codificador: { nombre: "Símbolos", icono: "manos", color: "oklch(46% 0.08 45)", tinte: "oklch(94% 0.03 60)" },
  otro: { nombre: "Artefacto", icono: "caja", color: "oklch(46% 0.08 50)", tinte: "oklch(94% 0.025 65)" }
};
export const tipoDe = (t) => TIPO[t] || TIPO.otro;

/** Ícono de cada mesa (por id; si no tiene uno propio, una caja). */
const ICONO_MESA_TRAZO = { hojas3d: "popup", impresos: "pdf", imagenes: "arteVideo", actividades: "manos", modelos3d: "modelo3d" };
export const iconoMesa = (id, t) => icono(ICONO_MESA_TRAZO[id] || "caja", t);
