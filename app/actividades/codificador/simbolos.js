// simbolos.js — los 26 símbolos del codificador, tal como venían en el repositorio
// original (copia en referencia/). Cuadrícula de 32; el color es currentColor.

export const SIMBOLOS = {
  a: `<path d="M8,24 A10,10 0 0,1 24,24"/><path d="M11,20 A6,6 0 0,1 21,20"/><circle cx="16" cy="26" r="1.5" fill="currentColor" stroke="none"/>`,
  b: `<rect x="7" y="7" width="18" height="18"/><polygon points="16,11 21,16 16,21 11,16"/>`,
  c: `<path d="M16,16 m0,-7 a7,7 0 1,0 7,7 a4.5,4.5 0 1,0 -4.5,-4.5 a2,2 0 1,0 2,2"/>`,
  d: `<polygon points="16,26 5,8 27,8"/><circle cx="16" cy="15" r="3.5"/>`,
  e: `<polygon points="16,5 18.5,13.5 27,16 18.5,18.5 16,27 13.5,18.5 5,16 13.5,13.5"/>`,
  f: `<circle cx="16" cy="16" r="6"/><line x1="16" y1="10" x2="16" y2="4"/><line x1="10.8" y1="19" x2="6.5" y2="25.4"/><line x1="21.2" y1="19" x2="25.5" y2="25.4"/>`,
  g: `<path d="M22,8 A9,9 0 1,0 22,24 A6,6 0 1,1 22,8"/><circle cx="16" cy="5" r="1.8" fill="currentColor" stroke="none"/>`,
  h: `<circle cx="9" cy="16" r="5"/><circle cx="23" cy="16" r="5"/><line x1="14" y1="16" x2="18" y2="16"/>`,
  i: `<polygon points="16,5 25,10.5 25,21.5 16,27 7,21.5 7,10.5"/>`,
  j: `<path d="M16,8 C22,8 26,13 24,18 C22,23 16,24 16,24 C16,24 10,23 8,18 C6,13 10,8 16,8 Z"/><line x1="16" y1="24" x2="16" y2="29"/><line x1="12" y1="27" x2="20" y2="27"/>`,
  k: `<path d="M5,16 Q10,8 16,8 Q22,8 27,16 Q22,24 16,24 Q10,24 5,16 Z"/><ellipse cx="16" cy="16" rx="2.5" ry="5" fill="currentColor" fill-opacity="0.35"/><ellipse cx="16" cy="16" rx="2.5" ry="5"/>`,
  l: `<polygon points="16,5 28,26 4,26"/><polygon points="16,22 7.5,10 24.5,10"/>`,
  m: `<line x1="16" y1="5" x2="16" y2="27"/><line x1="5" y1="16" x2="27" y2="16"/><circle cx="16" cy="5" r="2" fill="currentColor" stroke="none"/><circle cx="16" cy="27" r="2" fill="currentColor" stroke="none"/><circle cx="5" cy="16" r="2" fill="currentColor" stroke="none"/><circle cx="27" cy="16" r="2" fill="currentColor" stroke="none"/>`,
  n: `<path d="M5,19 Q8,10 12,19 Q16,28 20,19 Q24,10 27,19"/><circle cx="16" cy="9" r="3.5"/>`,
  o: `<rect x="8" y="8" width="16" height="16"/><rect x="8" y="8" width="16" height="16" transform="rotate(45 16 16)"/>`,
  p: `<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="6.5"/><circle cx="16" cy="16" r="2.5"/>`,
  q: `<polyline points="20,4 11,17 17,17 12,28"/>`,
  r: `<path d="M16,16 L16,6 L26,6 L26,26 L6,26 L6,10 L22,10"/><polyline points="18,8 22,10 18,12"/>`,
  s: `<path d="M10,6 Q22,6 22,13 Q22,20 10,20 Q10,26 16,27"/><path d="M22,12 Q10,12 10,19 Q10,26 22,26 Q22,20 16,19"/>`,
  t: `<polygon points="16,5 27,13 23,26 9,26 5,13"/><circle cx="16" cy="17" r="2.5" fill="currentColor" stroke="none"/>`,
  u: `<polygon points="16,4 28,16 16,28 4,16"/><line x1="6" y1="16" x2="26" y2="16"/>`,
  v: `<line x1="9" y1="10" x2="23" y2="10"/><line x1="9" y1="16" x2="23" y2="16"/><line x1="9" y1="22" x2="23" y2="22"/><circle cx="6" cy="13" r="1.8" fill="currentColor" stroke="none"/><circle cx="6" cy="19" r="1.8" fill="currentColor" stroke="none"/>`,
  w: `<line x1="16" y1="16" x2="16" y2="4"/><line x1="16" y1="16" x2="26.4" y2="22"/><line x1="16" y1="16" x2="26.4" y2="10"/><line x1="16" y1="16" x2="16" y2="28"/><line x1="16" y1="16" x2="5.6" y2="22"/><line x1="16" y1="16" x2="5.6" y2="10"/>`,
  x: `<path d="M8,8 Q24,8 24,16 Q24,24 8,24"/><path d="M24,8 Q8,8 8,16 Q8,24 24,24"/><circle cx="10" cy="16" r="2" fill="currentColor" stroke="none"/><circle cx="22" cy="16" r="2" fill="currentColor" stroke="none"/>`,
  y: `<polygon points="6,5 26,5 16,16"/><polygon points="6,27 26,27 16,16"/>`,
  z: `<circle cx="16" cy="16" r="11"/><line x1="7.2" y1="7.2" x2="24.8" y2="24.8"/><line x1="24.8" y1="7.2" x2="7.2" y2="24.8"/><path d="M16,5 Q27,5 24.8,7.2 L16,16 Z" fill="currentColor" fill-opacity="0.6" stroke="none"/>`
};

export const ALFABETO = Object.keys(SIMBOLOS);

/** SVG suelto de una letra, para dibujarlo en un lienzo. */
export const svgDe = (letra, color, lado) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${lado}" height="${lado}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${SIMBOLOS[letra].replaceAll("currentColor", color)}</svg>`;
