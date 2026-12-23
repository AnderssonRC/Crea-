// escenarios.js — escenarios listos para la página pop 3D.
//
//  · FORMAS: figuras dibujadas por código (montaña, castillo, árbol…). Cada
//    una se convierte en una «fuente» igual a una foto ya recortada, así que
//    pasa por el mismo camino que las fotos (piezas en V, 3D, PDF). Se pueden
//    recolorear, rellenar con una imagen o retocar con las herramientas.
//  · SUELO: lámina impresa que cubre las dos hojas del cuaderno (pasto,
//    arena, hielo…) con marcos para pegar fotos o escribir.
//  · ESCENARIOS: los 10 puntos de partida que combinan formas y suelo.

import { uid } from "../../ui.js";
import { huellaDe, elementoNuevo } from "./estado.js";
import { RES, aGris, aContorno } from "./piezas.js";

/* ---------- utilidades ---------- */

function lienzo(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

/** Números pseudoaleatorios repetibles (el mismo dibujo cada vez). */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Mezcla dos colores #rrggbb (t = 0 → a, t = 1 → b). */
export function mezclar(a, b, t) {
  const x = hexRgb(a), y = hexRgb(b);
  return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")";
}

/** Dibuja una imagen cubriendo el rectángulo (recorta lo que sobra). */
function cubrir(ctx, img, x, y, w, h) {
  const iw = img.width, ih = img.height, s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function rectRedondo(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- pincel de formas ---------- */

/** Colores fijos que usan los detalles (además de «base» y «acento»). */
const TONOS = {
  nieve: "#f7f9fb", nube: "#ffffff", agua: "#5fb8e3", espuma: "#e6f6fd", oscuro: "#3a3038",
  luz: "#ffd264", tronco: "#8a5a35", hoja: "#5da34a", lava: "#ff7a1f", lava2: "#ffc23a",
  arena: "#efd38a", rojo: "#d9493e", blanco: "#ffffff", piel: "#f1c7a0", pantalon: "#3f4a6b"
};

/**
 * Coordenadas normalizadas: u de 0 a 1 a lo ancho, v de 0 (arriba) a 1 (la
 * base). Los radios y grosores van en fracción del alto.
 */
function pincel(ctx, w, h, col) {
  const m = Math.max(2, Math.round(Math.min(w, h) * 0.015));
  const W = w - 2 * m, H = h - 2 * m;
  const X = (u) => m + u * W, Y = (v) => m + v * H;
  const tono = (t) => (t && /^(#|rgb)/.test(t)) ? t : (col[t] || TONOS[t] || col.base);
  const rellenar = (t) => { ctx.fillStyle = tono(t); ctx.fill(); };
  const g = {
    W, H, X, Y, ctx, tono,
    poly(pts, t = "base") {
      ctx.beginPath();
      pts.forEach(([u, v], i) => (i ? ctx.lineTo(X(u), Y(v)) : ctx.moveTo(X(u), Y(v))));
      ctx.closePath(); rellenar(t);
    },
    rect(u0, v0, u1, v1, t) { g.poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], t); },
    circ(u, v, r, t) { ctx.beginPath(); ctx.arc(X(u), Y(v), r * H, 0, Math.PI * 2); rellenar(t); },
    elip(u, v, ru, rv, t, giro = 0) { ctx.beginPath(); ctx.ellipse(X(u), Y(v), ru * W, rv * H, giro, 0, Math.PI * 2); rellenar(t); },
    capsula(u0, v0, u1, v1, t) {
      const x = X(u0), y = Y(v0), ww = X(u1) - x, hh = Y(v1) - y;
      rectRedondo(ctx, x, y, ww, hh, Math.min(ww, hh) / 2); rellenar(t);
    },
    /** Rectángulo con arco arriba (puertas y ventanas). */
    puerta(u0, v0, u1, v1, t) {
      const x0 = X(u0), x1 = X(u1), y0 = Y(v0), y1 = Y(v1), r = Math.min((x1 - x0) / 2, y1 - y0);
      ctx.beginPath();
      ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + r);
      ctx.arc(x0 + r, y0 + r, r, Math.PI, 0);
      ctx.lineTo(x1, y1); ctx.closePath(); rellenar(t);
    },
    /** Línea gruesa; con curva = true y 3 puntos, el del medio es de control. */
    trazo(pts, ancho, t, curva = false) {
      ctx.beginPath();
      ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
      if (curva && pts.length === 3) ctx.quadraticCurveTo(X(pts[1][0]), Y(pts[1][1]), X(pts[2][0]), Y(pts[2][1]));
      else pts.slice(1).forEach(([u, v]) => ctx.lineTo(X(u), Y(v)));
      ctx.lineWidth = Math.max(1, ancho * H); ctx.lineCap = ctx.lineJoin = "round";
      ctx.strokeStyle = tono(t); ctx.stroke();
    },
    arco(u, v, r, a0, a1, ancho, t) {
      ctx.beginPath(); ctx.arc(X(u), Y(v), r * H, a0, a1);
      ctx.lineWidth = Math.max(1, ancho * H); ctx.lineCap = "butt";
      ctx.strokeStyle = tono(t); ctx.stroke();
    },
    /** Hoja (elipse) que sale del punto (u, v) en el ángulo dado (grados; 0 = derecha). */
    hoja(u, v, largo, ang, ancho, t) {
      const a = ang * Math.PI / 180, L = largo * H;
      ctx.beginPath();
      ctx.ellipse(X(u) + Math.cos(a) * L / 2, Y(v) + Math.sin(a) * L / 2, L / 2, ancho * H / 2, a, 0, Math.PI * 2);
      rellenar(t);
    }
  };
  return g;
}

/** Pico triangular con su base en v = 1. */
const pico = (u, vt, bw) => [[u - bw, 1], [u, vt], [u + bw, 1]];
const lineasH = (g, vs, ancho, t) => vs.forEach(v => g.trazo([[0, v], [1, v]], ancho, t));

/* ---------- catálogo de formas ---------- */
// asp = ancho / alto. c1 = color principal, c2 = color secundario.
// partes() dibuja la silueta (todo debe tocar la base); detalles() pinta
// solo dentro de ella. sombra: la mitad derecha se oscurece un poco, como el
// papel doblado en V.

export const FORMAS = {
  montana: {
    nombre: "Montaña", grupo: "Paisaje", asp: 1.35, c1: "#9b958c", c2: "#ffffff", nom2: "Nubes",
    partes(g) {
      g.poly([[0, 1], [0.2, 0.42], [0.43, 1]]);
      g.poly([[0.57, 1], [0.8, 0.48], [1, 1]]);
      g.poly([[0.1, 1], [0.5, 0], [0.9, 1]]);
      [[0.3, 0.36, 0.065], [0.36, 0.32, 0.08], [0.43, 0.37, 0.06], [0.37, 0.39, 0.06]].forEach(([u, v, r]) => g.circ(u, v, r, "acento"));
      [[0.6, 0.29, 0.06], [0.67, 0.25, 0.08], [0.74, 0.3, 0.065], [0.67, 0.31, 0.06]].forEach(([u, v, r]) => g.circ(u, v, r, "acento"));
    },
    detalles(g) {
      g.poly([[0.5, 0], [0.41, 0.22], [0.45, 0.18], [0.48, 0.23], [0.52, 0.17], [0.555, 0.22], [0.59, 0.21]], "nieve");
      g.poly([[0.2, 0.42], [0.165, 0.51], [0.2, 0.48], [0.235, 0.51]], "nieve");
      g.poly([[0.8, 0.48], [0.768, 0.56], [0.8, 0.53], [0.83, 0.56]], "nieve");
    }
  },
  cordillera: {
    nombre: "Cordillera", grupo: "Paisaje", asp: 1.55, c1: "#c79ab0", c2: "#a57690", nom2: "Picos de atrás",
    picos: {
      atras: [[0.15, 0.22, 0.17], [0.42, 0.12, 0.16], [0.68, 0, 0.18], [0.9, 0.25, 0.14]],
      frente: [[0.05, 0.45, 0.12], [0.28, 0.3, 0.15], [0.55, 0.2, 0.16], [0.8, 0.32, 0.15], [0.97, 0.5, 0.1]]
    },
    partes(g) {
      const quebrado = (u, vt, bw) => {
        const f = (p) => vt + (1 - vt) * p;
        return [[u - bw, 1], [u - bw * 0.42, f(0.42)], [u - bw * 0.3, f(0.36)], [u, vt], [u + bw * 0.22, f(0.22)], [u + bw * 0.3, f(0.26)], [u + bw, 1]];
      };
      this.picos.atras.forEach(p => g.poly(quebrado(...p), "acento"));
      this.picos.frente.forEach(p => g.poly(quebrado(...p), "base"));
    },
    detalles(g) {
      [...this.picos.atras, ...this.picos.frente].filter(p => p[1] < 0.26).forEach(([u, vt, bw]) => {
        const f = (p) => vt + (1 - vt) * p;
        g.poly([[u, vt], [u - bw * 0.2, f(0.2)], [u - bw * 0.06, f(0.15)], [u + bw * 0.06, f(0.2)], [u + bw * 0.2, f(0.17)]], "nieve");
      });
    }
  },
  picos_hielo: {
    nombre: "Picos de hielo", grupo: "Paisaje", asp: 1.4, c1: "#a9cdef", c2: "#6f9fd6", sombra: false, nom2: "Cara en sombra",
    picos: [[0.5, 0, 0.13], [0.79, 0.18, 0.1], [0.2, 0.22, 0.1], [0.66, 0.36, 0.09], [0.33, 0.42, 0.08], [0.93, 0.45, 0.08], [0.08, 0.5, 0.09]],
    partes(g) {
      this.picos.forEach(([u, vt, bw]) => {
        g.poly([[u - bw, 1], [u, vt], [u, 1]], "base");
        g.poly([[u, vt], [u + bw, 1], [u, 1]], "acento");
      });
    },
    detalles(g) {
      this.picos.forEach(([u, vt, bw]) => {
        g.poly([[u, vt], [u - bw * 0.18, vt + (1 - vt) * 0.5], [u - bw * 0.05, vt + (1 - vt) * 0.42]], "rgba(255,255,255,0.55)");
        g.poly([[u, vt], [u + bw * 0.5, vt + (1 - vt) * 0.75], [u + bw * 0.3, vt + (1 - vt) * 0.8]], "rgba(20,40,90,0.15)");
      });
    }
  },
  volcan: {
    nombre: "Volcán", grupo: "Paisaje", asp: 1.35, c1: "#4a3a3a", c2: "#ff7a1f", nom2: "Lava",
    partes(g) {
      g.poly([[0, 1], [0.06, 0.8], [0.1, 0.78], [0.16, 0.62], [0.2, 0.6], [0.27, 0.42], [0.31, 0.4], [0.37, 0.16], [0.42, 0.1], [0.46, 0.13], [0.5, 0.08],
        [0.55, 0.12], [0.59, 0.09], [0.64, 0.17], [0.7, 0.4], [0.74, 0.42], [0.8, 0.6], [0.85, 0.62], [0.9, 0.78], [0.95, 0.8], [1, 1]]);
      [[[0.2, 0.62], [0.16, 0.44], [0.25, 0.56]], [[0.8, 0.62], [0.85, 0.43], [0.76, 0.56]], [[0.3, 0.43], [0.27, 0.27], [0.34, 0.37]],
       [[0.7, 0.43], [0.74, 0.26], [0.67, 0.37]], [[0.08, 0.82], [0.04, 0.66], [0.12, 0.76]], [[0.92, 0.82], [0.96, 0.65], [0.88, 0.76]]].forEach(p => g.poly(p));
    },
    detalles(g) {
      g.poly([[0.42, 0.1], [0.46, 0.13], [0.5, 0.08], [0.55, 0.12], [0.59, 0.09], [0.57, 0.17], [0.5, 0.19], [0.44, 0.16]], "acento");
      g.trazo([[0.47, 0.15], [0.44, 0.34], [0.47, 0.5], [0.42, 0.68]], 0.024, "acento");
      g.trazo([[0.54, 0.15], [0.58, 0.33], [0.55, 0.52]], 0.02, "acento");
      g.trazo([[0.47, 0.17], [0.445, 0.34], [0.47, 0.5]], 0.008, "lava2");
      g.trazo([[0.54, 0.17], [0.575, 0.33]], 0.007, "lava2");
      [[0.3, 0.75, 0.04], [0.62, 0.7, 0.035], [0.75, 0.86, 0.05], [0.2, 0.9, 0.045]].forEach(([u, v, r]) => g.circ(u, v, r, "rgba(0,0,0,0.18)"));
    }
  },
  meseta: {
    nombre: "Mesetas del cañón", grupo: "Paisaje", asp: 1.6, c1: "#e07b3c", c2: "#c45d2c", nom2: "Mesetas de atrás",
    partes(g) {
      g.poly([[0.48, 1], [0.55, 0.02], [0.58, 0], [0.7, 0], [0.73, 0.03], [0.78, 1]], "acento");
      g.poly([[0.16, 1], [0.25, 0.18], [0.28, 0.15], [0.45, 0.15], [0.48, 0.19], [0.56, 1]], "base");
      g.poly([[0.7, 1], [0.77, 0.36], [0.8, 0.33], [0.95, 0.34], [0.98, 0.38], [1, 1]], "base");
      g.poly([[0, 1], [0, 0.46], [0.04, 0.43], [0.18, 0.44], [0.22, 0.48], [0.27, 1]], "acento");
    },
    detalles(g) {
      lineasH(g, [0.3, 0.5, 0.68, 0.84], 0.01, "rgba(90,30,10,0.25)");
      lineasH(g, [0.4, 0.6, 0.76], 0.008, "rgba(255,225,190,0.3)");
    }
  },
  cascada: {
    nombre: "Montaña con cascada", grupo: "Paisaje", asp: 1.3, c1: "#8f7f6a", c2: "#5fb8e3", nom2: "Agua",
    partes(g) {
      g.poly([[0, 1], [0.12, 0.62], [0.22, 0.5], [0.32, 0.24], [0.4, 0.12], [0.5, 0], [0.6, 0.1], [0.7, 0.3], [0.8, 0.46], [0.9, 0.62], [1, 1]]);
    },
    detalles(g) {
      g.poly([[0.5, 0], [0.42, 0.1], [0.46, 0.09], [0.5, 0.13], [0.55, 0.08], [0.59, 0.09]], "nieve");
      g.rect(0.455, 0.09, 0.545, 1, "acento");
      g.trazo([[0.48, 0.12], [0.48, 0.95]], 0.007, "espuma");
      g.trazo([[0.515, 0.18], [0.515, 0.9]], 0.007, "espuma");
      ["#e5484d", "#f59f3a", "#f6d54a", "#57b65f", "#4a8fe0"].forEach((c, i) => g.arco(0.5, 0.95, 0.34 - i * 0.03, Math.PI, Math.PI * 2, 0.03, c));
      g.elip(0.5, 0.97, 0.12, 0.045, "espuma");
      [[0.1, 0.72], [0.17, 0.78], [0.83, 0.74], [0.9, 0.8]].forEach(([u, v]) => g.poly([[u - 0.035, v + 0.2], [u, v], [u + 0.035, v + 0.2]], "hoja"));
    }
  },
  piramide: {
    nombre: "Pirámide", grupo: "Paisaje", asp: 1.5, c1: "#e8b94c", c2: "#6b4a1c", nom2: "Entrada",
    partes(g) { g.poly([[0.05, 1], [0.5, 0], [0.95, 1]]); },
    detalles(g) {
      lineasH(g, [0.2, 0.4, 0.6, 0.8], 0.008, "rgba(120,80,20,0.35)");
      g.puerta(0.465, 0.84, 0.535, 1, "acento");
    }
  },
  piramides: {
    nombre: "Pirámides pequeñas", grupo: "Paisaje", asp: 2.0, c1: "#e8b94c", c2: "#d9a43a", nom2: "Pirámides de atrás",
    partes(g) {
      g.poly([[0, 1], [0.2, 0.25], [0.4, 1]], "acento");
      g.poly([[0.62, 1], [0.82, 0.3], [1, 1]], "acento");
      g.poly([[0.28, 1], [0.52, 0], [0.76, 1]], "base");
    },
    detalles(g) { lineasH(g, [0.25, 0.45, 0.65, 0.85], 0.01, "rgba(120,80,20,0.3)"); }
  },
  castillo: {
    nombre: "Castillo de cuento", grupo: "Construcciones", asp: 1.1, c1: "#efe0bd", c2: "#d0607a", nom2: "Techos",
    partes(g) {
      g.rect(0.14, 0.56, 0.86, 1);
      for (let i = 0; i < 8; i++) g.rect(0.14 + i * 0.0957, 0.51, 0.14 + i * 0.0957 + 0.05, 0.57);
      g.rect(0.04, 0.32, 0.26, 1); g.rect(0.74, 0.32, 0.96, 1);
      g.poly([[0.01, 0.33], [0.15, 0.1], [0.29, 0.33]], "acento");
      g.poly([[0.71, 0.33], [0.85, 0.1], [0.99, 0.33]], "acento");
      g.rect(0.36, 0.26, 0.64, 1);
      g.poly([[0.33, 0.27], [0.5, 0.06], [0.67, 0.27]], "acento");
      g.rect(0.495, 0, 0.505, 0.08, "oscuro");
      g.poly([[0.505, 0], [0.59, 0.022], [0.505, 0.045]], "rojo");
    },
    detalles(g) {
      g.puerta(0.43, 0.76, 0.57, 1, "oscuro");
      g.puerta(0.46, 0.36, 0.54, 0.47, "oscuro");
      g.puerta(0.12, 0.44, 0.18, 0.53, "oscuro"); g.puerta(0.82, 0.44, 0.88, 0.53, "oscuro");
      g.puerta(0.29, 0.66, 0.34, 0.73, "oscuro"); g.puerta(0.66, 0.66, 0.71, 0.73, "oscuro");
      lineasH(g, [0.62, 0.7, 0.8, 0.9], 0.004, "rgba(120,90,50,0.18)");
    }
  },
  fortaleza: {
    nombre: "Fortaleza de piedra", grupo: "Construcciones", asp: 1.0, c1: "#b9b5ae", c2: "#9b968e", nom2: "Muralla",
    partes(g) {
      g.rect(0.33, 0.16, 0.67, 1);
      [0.33, 0.423, 0.517, 0.61].forEach(u => g.rect(u, 0.1, u + 0.06, 0.17));
      g.rect(0.06, 0.34, 0.3, 1); g.rect(0.7, 0.34, 0.94, 1);
      [0.06, 0.15, 0.24, 0.7, 0.79, 0.88].forEach(u => g.rect(u, 0.29, u + 0.06, 0.35));
      g.rect(0.18, 0.6, 0.82, 1, "acento");
      for (let i = 0; i < 8; i++) g.rect(0.18 + i * 0.0843, 0.55, 0.18 + i * 0.0843 + 0.045, 0.61, "acento");
      g.rect(0.495, 0, 0.505, 0.11, "oscuro");
      g.poly([[0.505, 0], [0.6, 0.025], [0.505, 0.05]], "base");
    },
    detalles(g) {
      lineasH(g, [0.22, 0.3, 0.4, 0.48, 0.56, 0.68, 0.76, 0.84, 0.92], 0.004, "rgba(0,0,0,0.13)");
      g.puerta(0.42, 0.75, 0.58, 1, "oscuro");
      [[0.38, 0.24, 0.43, 0.32], [0.57, 0.24, 0.62, 0.32], [0.47, 0.38, 0.53, 0.47], [0.15, 0.42, 0.21, 0.5], [0.79, 0.42, 0.85, 0.5],
       [0.15, 0.62, 0.21, 0.7], [0.79, 0.62, 0.85, 0.7], [0.26, 0.68, 0.3, 0.75], [0.7, 0.68, 0.74, 0.75]].forEach(p => g.puerta(...p, "luz"));
    }
  },
  casa: {
    nombre: "Casa", grupo: "Construcciones", asp: 1.1, c1: "#f3e3c3", c2: "#c0503a", nom2: "Techo",
    partes(g) {
      g.rect(0.68, 0.12, 0.78, 0.36, "acento");
      g.rect(0.14, 0.46, 0.86, 1);
      g.poly([[0.04, 0.5], [0.5, 0.08], [0.96, 0.5]], "acento");
    },
    detalles(g) {
      g.puerta(0.42, 0.68, 0.58, 1, "tronco");
      g.rect(0.2, 0.58, 0.34, 0.72, "agua"); g.rect(0.66, 0.58, 0.8, 0.72, "agua");
      g.trazo([[0.27, 0.58], [0.27, 0.72]], 0.012, "blanco"); g.trazo([[0.73, 0.58], [0.73, 0.72]], 0.012, "blanco");
      g.trazo([[0.2, 0.65], [0.34, 0.65]], 0.012, "blanco"); g.trazo([[0.66, 0.65], [0.8, 0.65]], 0.012, "blanco");
      g.circ(0.5, 0.33, 0.05, "luz");
    }
  },
  ciudad: {
    nombre: "Ciudad", grupo: "Construcciones", asp: 1.8, c1: "#7f8fb0", c2: "#5d6d91", nom2: "Edificios de atrás",
    edificios: [[0, 0.12, 0.45, "acento"], [0.1, 0.22, 0.2, "base"], [0.2, 0.3, 0.35, "acento"], [0.28, 0.42, 0.06, "base"], [0.4, 0.5, 0.3, "acento"],
      [0.48, 0.6, 0.12, "base"], [0.58, 0.7, 0.4, "acento"], [0.68, 0.8, 0.18, "base"], [0.78, 0.9, 0.32, "acento"], [0.88, 1, 0.5, "base"]],
    partes(g) {
      this.edificios.forEach(([a, b, vt, t]) => g.rect(a, vt, b, 1, t));
      g.rect(0.345, 0, 0.355, 0.07, "oscuro");
    },
    detalles(g) {
      const r = azar(11);
      this.edificios.forEach(([a, b, vt]) => {
        for (let v = vt + 0.05; v < 0.92; v += 0.075) for (let u = a + 0.02; u < b - 0.025; u += 0.032) {
          g.rect(u, v, u + 0.016, v + 0.035, r() < 0.55 ? "luz" : "rgba(0,0,0,0.22)");
        }
      });
    }
  },
  iglu: {
    nombre: "Iglú", grupo: "Construcciones", asp: 1.4, c1: "#eef6fd", c2: "#9fc0e3", nom2: "Juntas y entrada",
    partes(g) {
      const pts = [];
      for (let i = 0; i <= 32; i++) { const a = Math.PI * i / 32; pts.push([0.5 + 0.5 * Math.cos(a), 1 - Math.sin(a)]); }
      g.poly(pts);
    },
    detalles(g) {
      const filas = [1, 0.8, 0.6, 0.42, 0.26];
      lineasH(g, filas.slice(1), 0.01, "acento");
      filas.slice(0, -1).forEach((v, i) => {
        const v2 = filas[i + 1];
        for (let u = (i % 2 ? 0.07 : 0.14); u < 1; u += 0.14) g.trazo([[u, v], [u, v2]], 0.009, "acento");
      });
      g.puerta(0.38, 0.6, 0.62, 1, "acento");
      g.puerta(0.42, 0.68, 0.58, 1, "#4e6f96");
    }
  },
  arbol: {
    nombre: "Árbol con casita", grupo: "Naturaleza", asp: 0.95, c1: "#64a852", c2: "#b8693f", nom2: "Casita",
    partes(g) {
      g.poly([[0.3, 1], [0.42, 0.84], [0.58, 0.84], [0.7, 1]], "tronco");
      g.rect(0.41, 0.45, 0.59, 1, "tronco");
      [[0.5, 0.24, 0.22], [0.27, 0.34, 0.17], [0.73, 0.34, 0.17], [0.33, 0.17, 0.15], [0.67, 0.17, 0.15], [0.5, 0.42, 0.14]].forEach(([u, v, r]) => g.circ(u, v, r));
      g.rect(0.33, 0.66, 0.67, 0.69, "tronco");
      g.rect(0.38, 0.52, 0.62, 0.66, "acento");
      g.poly([[0.35, 0.53], [0.5, 0.44], [0.65, 0.53]], "rojo");
    },
    detalles(g) {
      [[0.32, 0.22, 0.06], [0.6, 0.12, 0.05], [0.72, 0.3, 0.05], [0.24, 0.38, 0.04]].forEach(([u, v, r]) => g.circ(u, v, r, "rgba(255,255,255,0.16)"));
      g.puerta(0.465, 0.56, 0.535, 0.64, "luz");
      g.trazo([[0.63, 0.69], [0.63, 0.98]], 0.012, "#5a3a22"); g.trazo([[0.68, 0.69], [0.68, 0.98]], 0.012, "#5a3a22");
      for (let v = 0.73; v < 0.98; v += 0.05) g.trazo([[0.63, v], [0.68, v]], 0.01, "#5a3a22");
      g.trazo([[0.46, 0.75], [0.47, 0.95]], 0.006, "rgba(0,0,0,0.2)");
      g.trazo([[0.54, 0.72], [0.53, 0.9]], 0.006, "rgba(0,0,0,0.2)");
    }
  },
  bosque: {
    nombre: "Pinos", grupo: "Naturaleza", asp: 1.8, c1: "#4f8f45", c2: "#7a5a3a", nom2: "Troncos",
    pinos: [[0.06, 0.38], [0.17, 0.12], [0.29, 0.3], [0.41, 0], [0.53, 0.22], [0.65, 0.06], [0.77, 0.28], [0.88, 0.1], [0.96, 0.4]],
    partes(g) {
      g.rect(0, 0.9, 1, 1);
      this.pinos.forEach(([u, vt]) => {
        g.rect(u - 0.012, 0.78, u + 0.012, 0.93, "acento");
        const alto = 0.82 - vt;
        for (let t = 0; t < 3; t++) {
          const top = vt + alto * t * 0.25, bot = vt + alto * (0.42 + t * 0.29), bw = alto * (0.05 + t * 0.025);
          g.poly([[u - bw, bot], [u, top], [u + bw, bot]]);
        }
      });
    },
    detalles(g) {
      this.pinos.forEach(([u, vt]) => {
        const alto = 0.82 - vt;
        g.poly([[u, vt], [u - alto * 0.1, vt + alto], [u, vt + alto]], "rgba(255,255,255,0.12)");
      });
    }
  },
  palmeras: {
    nombre: "Isla con palmeras", grupo: "Naturaleza", asp: 1.4, c1: "#4f9a45", c2: "#efd38a", nom2: "Arena",
    palmas: [[0.3, 0.25, 0.32], [0.55, 0.6, 0.2], [0.8, 0.84, 0.38]],
    partes(g) {
      g.poly([[0, 1], [0.06, 0.86], [0.2, 0.8], [0.5, 0.77], [0.8, 0.8], [0.94, 0.86], [1, 1]], "acento");
      this.palmas.forEach(([ub, ut, vt]) => {
        g.trazo([[ub, 0.84], [(ub + ut) / 2 + 0.04, (0.84 + vt) / 2], [ut, vt]], 0.035, "tronco", true);
        [-150, -110, -70, -30, 15, 165].forEach(a => g.hoja(ut, vt, 0.21, a, 0.06, "base"));
        g.circ(ut - 0.012, vt + 0.025, 0.018, "tronco"); g.circ(ut + 0.014, vt + 0.028, 0.018, "tronco");
      });
    },
    detalles(g) {
      this.palmas.forEach(([ub, ut, vt]) => {
        g.trazo([[ub, 0.84], [(ub + ut) / 2 + 0.04, (0.84 + vt) / 2], [ut, vt]], 0.006, "rgba(0,0,0,0.2)", true);
      });
      const r = azar(5);
      for (let i = 0; i < 40; i++) g.circ(0.05 + r() * 0.9, 0.86 + r() * 0.12, 0.006, "rgba(150,110,40,0.4)");
    }
  },
  cactus: {
    nombre: "Cactus", grupo: "Naturaleza", asp: 1.6, c1: "#5aa55a", c2: "#e9c27a", nom2: "Arena",
    cactus: [[0.22, 0.25, 0.8], [0.52, 0.05, 1], [0.8, 0.35, 0.75]],
    partes(g) {
      g.poly([[0, 1], [0.05, 0.9], [0.5, 0.86], [0.95, 0.9], [1, 1]], "acento");
      this.cactus.forEach(([u, vt, s]) => {
        g.capsula(u - 0.035 * s, vt, u + 0.035 * s, 0.93, "base");
        g.capsula(u - 0.105 * s, vt + 0.18, u - 0.06 * s, vt + 0.48, "base");
        g.capsula(u - 0.105 * s, vt + 0.4, u, vt + 0.48, "base");
        g.capsula(u + 0.06 * s, vt + 0.1, u + 0.105 * s, vt + 0.38, "base");
        g.capsula(u, vt + 0.3, u + 0.105 * s, vt + 0.38, "base");
      });
    },
    detalles(g) {
      this.cactus.forEach(([u, vt]) => {
        g.trazo([[u - 0.012, vt + 0.04], [u - 0.012, 0.9]], 0.007, "rgba(0,60,0,0.25)");
        g.trazo([[u + 0.012, vt + 0.04], [u + 0.012, 0.9]], 0.007, "rgba(0,60,0,0.25)");
      });
      g.circ(0.52, 0.06, 0.025, "#ff6f91");
    }
  },
  rocas: {
    nombre: "Rocas", grupo: "Naturaleza", asp: 2.0, c1: "#8c8279", c2: "#6f665e", nom2: "Rocas de atrás",
    partes(g) {
      g.poly([[0, 1], [0.02, 0.6], [0.1, 0.4], [0.22, 0.45], [0.28, 0.7], [0.3, 1]], "acento");
      g.poly([[0.5, 1], [0.56, 0.5], [0.66, 0.3], [0.78, 0.35], [0.84, 0.6], [0.86, 1]], "acento");
      g.poly([[0.2, 1], [0.24, 0.35], [0.34, 0.1], [0.46, 0.05], [0.56, 0.25], [0.6, 1]], "base");
      g.poly([[0.78, 1], [0.82, 0.7], [0.9, 0.55], [0.98, 0.65], [1, 1]], "base");
    },
    detalles(g) {
      g.trazo([[0.38, 0.2], [0.36, 0.45], [0.4, 0.6]], 0.012, "rgba(0,0,0,0.2)");
      g.trazo([[0.7, 0.45], [0.72, 0.7]], 0.012, "rgba(0,0,0,0.2)");
      g.trazo([[0.1, 0.55], [0.13, 0.8]], 0.012, "rgba(0,0,0,0.2)");
    }
  },
  nubes: {
    nombre: "Nubes", grupo: "Naturaleza", asp: 2.2, c1: "#f1f6fb", c2: "#cfdde9", nom2: "Sombra",
    partes(g) {
      [[0.15, 0.68, 0.3], [0.33, 0.55, 0.4], [0.55, 0.5, 0.46], [0.75, 0.56, 0.38], [0.88, 0.7, 0.28]].forEach(([u, v, r]) => g.circ(u, v, r));
      g.rect(0.08, 0.7, 0.92, 1);
    },
    detalles(g) { g.rect(0, 0.86, 1, 1, "acento"); }
  },
  barco: {
    nombre: "Barco de vela", grupo: "Objetos", asp: 1.0, c1: "#ffffff", c2: "#c2593a", nom2: "Casco",
    partes(g) {
      const olas = [[0, 1]];
      for (let i = 0; i <= 12; i++) olas.push([i / 12, 0.88 + (i % 2 ? 0.03 : 0)]);
      olas.push([1, 1]);
      g.poly(olas, "agua");
      g.poly([[0.08, 0.7], [0.92, 0.7], [0.8, 0.9], [0.2, 0.9]], "acento");
      g.rect(0.48, 0.02, 0.52, 0.72, "tronco");
      g.poly([[0.52, 0.08], [0.52, 0.64], [0.88, 0.64]], "base");
      g.poly([[0.48, 0.14], [0.48, 0.64], [0.18, 0.64]], "base");
      g.poly([[0.52, 0.02], [0.64, 0.045], [0.52, 0.07]], "rojo");
    },
    detalles(g) {
      g.rect(0.1, 0.735, 0.9, 0.765, "blanco");
      [0.35, 0.5, 0.65].forEach(u => g.circ(u, 0.82, 0.022, "agua"));
      g.trazo([[0.52, 0.3], [0.66, 0.3]], 0.006, "rgba(0,0,0,0.12)");
      g.trazo([[0.52, 0.47], [0.77, 0.47]], 0.006, "rgba(0,0,0,0.12)");
      g.trazo([[0.48, 0.4], [0.35, 0.4]], 0.006, "rgba(0,0,0,0.12)");
    }
  },
  personaje: {
    nombre: "Personaje", grupo: "Objetos", asp: 0.62, c1: "#7c4dbd", c2: "#f1c7a0", nom2: "Piel",
    partes(g) {
      g.capsula(0.24, 0.93, 0.49, 1, "oscuro"); g.capsula(0.51, 0.93, 0.76, 1, "oscuro");
      g.rect(0.3, 0.68, 0.47, 0.95, "pantalon"); g.rect(0.53, 0.68, 0.7, 0.95, "pantalon");
      g.circ(0.19, 0.68, 0.06, "acento"); g.circ(0.81, 0.68, 0.06, "acento");
      g.capsula(0.12, 0.32, 0.27, 0.68, "base"); g.capsula(0.73, 0.32, 0.88, 0.68, "base");
      g.poly([[0.27, 0.31], [0.73, 0.31], [0.8, 0.74], [0.2, 0.74]], "base");
      g.rect(0.44, 0.24, 0.56, 0.33, "acento");
      g.circ(0.5, 0.15, 0.13, "acento");
    },
    detalles(g) {
      g.elip(0.5, 0.06, 0.24, 0.07, "tronco");
      g.circ(0.44, 0.15, 0.013, "oscuro"); g.circ(0.56, 0.15, 0.013, "oscuro");
      g.arco(0.5, 0.165, 0.045, 0.15 * Math.PI, 0.85 * Math.PI, 0.012, "oscuro");
    }
  },
  rotulo: {
    nombre: "Letrero con texto", grupo: "Objetos", asp: 2.6, c1: "#f6e7c8", c2: "#6d4529", nom2: "Letras y postes", conTexto: true, sombra: false,
    /** El ancho depende del texto. */
    aspDe(gen) {
      const c = lienzo(4, 4).getContext("2d");
      c.font = "800 100px Manrope, Arial, sans-serif";
      return Math.max(1.3, Math.min(7.5, (c.measureText(textoRotulo(gen)).width / 100) * 0.36 + 0.34));
    },
    partes(g) {
      const pw = (0.075 * g.H) / g.W;
      g.rect(0.22 - pw / 2, 0.5, 0.22 + pw / 2, 1, "acento");
      g.rect(0.78 - pw / 2, 0.5, 0.78 + pw / 2, 1, "acento");
      rectRedondo(g.ctx, g.X(0), g.Y(0), g.X(1) - g.X(0), g.Y(0.66) - g.Y(0), 0.08 * g.H);
      g.ctx.fillStyle = g.tono("base"); g.ctx.fill();
    },
    detalles(g) {
      const { ctx } = g, a = 0.045 * g.H;
      rectRedondo(ctx, g.X(0) + a, g.Y(0) + a, g.X(1) - g.X(0) - 2 * a, g.Y(0.66) - g.Y(0) - 2 * a, 0.05 * g.H);
      ctx.lineWidth = 0.025 * g.H; ctx.strokeStyle = g.tono("acento"); ctx.stroke();
      ctx.font = "800 " + Math.round(0.36 * g.H) + "px Manrope, Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (g.gen.img) {
        // Sobre una imagen: letras con borde blanco para que se lean.
        ctx.lineJoin = "round"; ctx.lineWidth = 0.09 * g.H; ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.strokeText(textoRotulo(g.gen), g.X(0.5), g.Y(0.345));
      }
      ctx.fillStyle = g.tono("acento");
      ctx.fillText(textoRotulo(g.gen), g.X(0.5), g.Y(0.345));
    }
  },
  cielo: {
    nombre: "Cielo de noche", grupo: "Fondos", asp: 1.3, c1: "#27406e", c2: "#ffd264", sombra: false, nom2: "Luna y estrellas",
    partes(g) { g.rect(0, 0, 1, 1); },
    detalles(g) {
      const { ctx } = g;
      const gr = ctx.createLinearGradient(0, g.Y(0), 0, g.Y(1));
      gr.addColorStop(0, "rgba(0,0,0,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0.22)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      const r = azar(3);
      for (let i = 0; i < 34; i++) g.circ(r(), r() * 0.65, 0.004 + r() * 0.008, "acento");
      g.circ(0.78, 0.22, 0.1, "acento");
      g.circ(0.75, 0.2, 0.02, "rgba(0,0,0,0.1)"); g.circ(0.81, 0.26, 0.015, "rgba(0,0,0,0.1)");
      g.poly([[0, 1], [0, 0.8], [0.2, 0.72], [0.4, 0.8], [0.6, 0.7], [0.8, 0.78], [1, 0.72], [1, 1]], "rgba(0,0,0,0.25)");
    }
  }
};

/** Formas agrupadas para el selector. */
export const GRUPOS_FORMAS = ["Paisaje", "Construcciones", "Naturaleza", "Objetos", "Fondos"]
  .map(gr => [gr, Object.entries(FORMAS).filter(([, f]) => f.grupo === gr).map(([k, f]) => [k, f.nombre])]);

function textoRotulo(gen) { return String((gen && gen.texto) || "").trim().slice(0, 60) || "Letrero"; }

export const genDe = (forma) => {
  const f = FORMAS[forma] || FORMAS.montana;
  const g = { forma: FORMAS[forma] ? forma : "montana", c1: f.c1, c2: f.c2 };
  if (f.conTexto) g.texto = "Letrero";
  return g;
};

/** Proporción (ancho / alto) de una forma; la del letrero depende de su texto. */
export const aspDe = (gen) => { const d = FORMAS[gen.forma] || FORMAS.montana; return d.aspDe ? d.aspDe(gen) : d.asp; };

/** Dibuja una forma en un lienzo nuevo de w × h (relleno = imagen opcional). */
export function dibujoForma(gen, w, h, relleno = null) {
  const def = FORMAS[gen.forma] || FORMAS.montana;
  const c = lienzo(w, h), ctx = c.getContext("2d");
  const g = pincel(ctx, c.width, c.height, { base: gen.c1 || def.c1, acento: gen.c2 || def.c2 });
  g.gen = gen;
  def.partes(g);
  ctx.globalCompositeOperation = "source-atop";
  if (relleno) {
    cubrir(ctx, relleno, 0, 0, c.width, c.height);
    // Las formas con texto (letrero) lo conservan encima de la imagen.
    if (def.conTexto && def.detalles) def.detalles(g);
  } else {
    if (def.detalles) def.detalles(g);
    if (def.sombra !== false) { ctx.fillStyle = "rgba(25,12,0,0.13)"; ctx.fillRect(c.width / 2, 0, c.width / 2, c.height); }
  }
  ctx.globalCompositeOperation = "source-over";
  return c;
}

const MAX_TRABAJO = 760, MAX_IMPRESION = 1400;
const medidas = (asp, max) => asp >= 1 ? [max, Math.max(1, Math.round(max / asp))] : [Math.max(1, Math.round(max * asp)), max];

/**
 * Forma → fuente (como una foto): { w, h, trabajo, lienzo, px, huella, gen,
 * relleno, mascara }. La máscara ya viene recortada con la silueta.
 */
export function fuenteForma(gen, relleno = null, id = uid()) {
  const base = genDe(gen.forma);
  const g2 = { forma: base.forma, c1: gen.c1 || base.c1, c2: gen.c2 || base.c2, img: !!relleno };
  if (base.texto != null) g2.texto = gen.texto != null ? String(gen.texto).slice(0, 60) : base.texto;
  const def = FORMAS[g2.forma];
  const asp = aspDe(g2);
  const [w, h] = medidas(asp, MAX_TRABAJO);
  const [lw, lh] = medidas(asp, MAX_IMPRESION);
  const trabajo = dibujoForma(g2, w, h, relleno);
  const grande = dibujoForma(g2, lw, lh, relleno);
  const px = trabajo.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const mascara = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mascara[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  return { id, nombre: def.nombre, w, h, trabajo, lienzo: grande, px, huella: huellaDe(trabajo), gen: g2, relleno, mascara };
}

/* ---------- suelo impreso y marcos ---------- */

export const PATRONES = {
  liso: "Liso", pasto: "Pasto", arena: "Arena", hielo: "Hielo", lava: "Lava", olas: "Agua con olas",
  rio: "Pasto con río", cuadros: "Baldosas", puntos: "Lunares"
};
export const ESTILOS_MARCO = { madera: "Tablas de madera", esquinas: "Esquinas de álbum", simple: "Borde grueso", cinta: "Con cinta", polaroid: "Foto instantánea" };

export const SUELO_BASE = {
  color: "#cfe3a5", color2: "#9cbf6a", patron: "pasto", marcos: 2, estilo: "madera", colorMarco: "#c99257",
  img: null, imgsMarcos: [null, null, null, null]
};
/** Suelo para «Crear escenario»: papel claro, sin marcos (el docente decide). */
export const SUELO_LIBRE = { ...SUELO_BASE, color: "#fbf8f2", color2: "#e8dfd2", patron: "liso", marcos: 0, estilo: "esquinas", colorMarco: "#5b4a3d" };

/** Parte un texto en líneas que caben en maxW px (con la fuente ya puesta). */
function envolver(ctx, texto, maxW) {
  const out = [];
  for (const parrafo of String(texto || "").split("\n")) {
    let linea = "";
    for (const p of parrafo.split(" ")) {
      const prueba = linea ? linea + " " + p : p;
      if (ctx.measureText(prueba).width > maxW && linea) { out.push(linea); linea = p; } else linea = prueba;
    }
    out.push(linea);
  }
  return out;
}

/** Texto centrado en un rectángulo, achicando la letra si no cabe. */
function textoEnCaja(ctx, texto, x, y, w, h, tam, color, peso = 800) {
  let t = tam, lineas;
  for (; t > 6; t *= 0.9) {
    ctx.font = peso + " " + Math.round(t) + "px Manrope, Arial, sans-serif";
    lineas = envolver(ctx, texto, w);
    if (lineas.length * t * 1.25 <= h && lineas.every(l => ctx.measureText(l).width <= w)) break;
  }
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const y0 = y + h / 2 - ((lineas.length - 1) * t * 1.25) / 2;
  lineas.forEach((l, i) => ctx.fillText(l, x + w / 2, y0 + i * t * 1.25));
}

/** Lo que queda escondido bajo una solapa: imagen o renglones con texto. */
function debajoSolapa(ctx, d, K) {
  const x = (d.x + 0.15) * K, y = (d.y + 0.15) * K, w = (d.w - 0.3) * K, h = (d.h - 0.3) * K;
  ctx.save();
  ctx.fillStyle = "#fff"; ctx.fillRect(x, y, w, h);
  if (d.img) cubrir(ctx, d.img, x, y, w, h);
  if (!d.img) {
    ctx.strokeStyle = "#ddd3c6"; ctx.lineWidth = Math.max(1, 0.025 * K);
    ctx.beginPath();
    for (let ly = y + 0.8 * K; ly < y + h - 0.2 * K; ly += 0.7 * K) { ctx.moveTo(x + 0.3 * K, ly); ctx.lineTo(x + w - 0.3 * K, ly); }
    ctx.stroke();
  }
  if (d.texto) {
    const bh = d.img ? Math.min(h * 0.4, 1.6 * K) : h - 0.3 * K;
    const by = d.img ? y + h - bh : y + 0.15 * K;
    if (d.img) { ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(x, by, w, bh); }
    textoEnCaja(ctx, d.texto, x + 0.25 * K, by, w - 0.5 * K, bh, 0.42 * K, "#2a1d14", 700);
  }
  ctx.strokeStyle = "#a89c8f"; ctx.lineWidth = Math.max(1, 0.03 * K); ctx.setLineDash([0.15 * K, 0.1 * K]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/**
 * Frente de una solapa (w × h cm): la imagen elegida o una tarjeta de color
 * con su nombre (sirve como pregunta: «¿Dónde cayó Gaitán?»).
 */
export function arteSolapa(el, img, impresion, K = RES) {
  const c = lienzo(el.alto * K, el.h * K), ctx = c.getContext("2d");
  ctx.fillStyle = img ? "#fff" : el.color || "#2f74c0";
  ctx.fillRect(0, 0, c.width, c.height);
  if (img) cubrir(ctx, img, 0, 0, c.width, c.height);
  else textoEnCaja(ctx, el.nombre || "Levanta", 0.4 * K, 0.3 * K, c.width - 0.8 * K, c.height - 1.3 * K, 0.6 * K, "#ffffff");
  // «Levanta» abajo, en una pastilla blanca.
  const pw = Math.min(c.width * 0.6, 2.6 * K), ph = 0.5 * K;
  rectRedondo(ctx, (c.width - pw) / 2, c.height - ph - 0.15 * K, pw, ph, ph / 2);
  ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fill();
  ctx.fillStyle = "#2a1d14"; ctx.font = "800 " + Math.round(0.27 * K) + "px Manrope, Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("▲ LEVANTA", c.width / 2, c.height - ph / 2 - 0.15 * K);
  if (impresion === "gris") aGris(c);
  else if (impresion === "contorno") aContorno(c);
  return c;
}

function patron(ctx, s, W, H, K) {
  const r = azar(97 + Object.keys(PATRONES).indexOf(s.patron) * 131);
  const c2 = s.color2;
  const cuantos = (dens) => Math.round((W * H) / (K * K) * dens);
  const pasto = () => {
    ctx.save();
    ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1, 0.05 * K); ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < cuantos(0.3); i++) {
      const x = r() * W, y = r() * H, l = (0.16 + r() * 0.12) * K;
      ctx.moveTo(x - l * 0.45, y - l); ctx.lineTo(x, y); ctx.lineTo(x + l * 0.4, y - l * 0.9);
    }
    ctx.stroke(); ctx.restore();
  };
  switch (s.patron) {
    case "pasto": pasto(); break;
    case "arena": {
      ctx.fillStyle = c2;
      for (let i = 0; i < cuantos(2); i++) { ctx.beginPath(); ctx.arc(r() * W, r() * H, (0.03 + r() * 0.05) * K, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case "puntos": {
      ctx.fillStyle = c2;
      const p = 1.6 * K;
      for (let j = 0, y = p / 2; y < H + p; y += p, j++) for (let x = (j % 2 ? p / 2 : 0); x < W + p; x += p) { ctx.beginPath(); ctx.arc(x, y, 0.28 * K, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case "cuadros": {
      ctx.fillStyle = c2;
      const p = 2 * K;
      for (let j = 0; j * p < H; j++) for (let i = 0; i * p < W; i++) if ((i + j) % 2) ctx.fillRect(i * p, j * p, p, p);
      break;
    }
    case "olas": {
      ctx.save();
      ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1, 0.07 * K); ctx.lineCap = "round";
      const paso = 1.3 * K, per = 2.2 * K, amp = 0.16 * K;
      for (let j = 0, y = paso / 2; y < H + paso; y += paso, j++) {
        ctx.beginPath();
        for (let x = -per; x < W + per; x += per / 8) {
          const yy = y + Math.sin((x + j * per * 0.4) / per * Math.PI * 2) * amp;
          x === -per ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      for (let i = 0; i < cuantos(0.05); i++) { const x = r() * W, y = r() * H; ctx.beginPath(); ctx.arc(x, y, 0.25 * K, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      ctx.restore();
      break;
    }
    case "hielo": {
      const paso = 2.6 * K, cols = Math.ceil(W / paso) + 1, filas = Math.ceil(H / paso) + 1;
      const P = [];
      for (let j = 0; j <= filas; j++) for (let i = 0; i <= cols; i++) {
        const jx = i > 0 && i < cols ? (r() - 0.5) * paso * 0.7 : 0, jy = j > 0 && j < filas ? (r() - 0.5) * paso * 0.7 : 0;
        P.push([i * paso + jx, j * paso + jy]);
      }
      const at = (i, j) => P[j * (cols + 1) + i];
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = Math.max(1, 0.03 * K);
      const tri = (a, b, c) => {
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.closePath();
        ctx.fillStyle = mezclar(s.color, r() < 0.5 ? "#ffffff" : c2, r() * 0.5); ctx.fill(); ctx.stroke();
      };
      for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
        tri(at(i, j), at(i + 1, j), at(i, j + 1));
        tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
      ctx.restore();
      break;
    }
    case "lava": {
      ctx.fillStyle = c2;
      for (let i = 0; i < 12; i++) {
        const cx = r() * W, cy = r() * H, rad = (1.2 + r() * 2.8) * K;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * Math.PI * 2, rr = rad * (0.65 + r() * 0.5);
          k ? ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7) : ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7);
        }
        ctx.closePath(); ctx.fill();
      }
      ctx.save();
      ctx.strokeStyle = "#ffb03b"; ctx.lineWidth = Math.max(1, 0.08 * K); ctx.lineCap = ctx.lineJoin = "round";
      for (let i = 0; i < 14; i++) {
        let x = r() * W, y = r() * H;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 2.4 * K; y += (r() - 0.5) * 2.4 * K; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case "rio": {
      pasto();
      const pts = [];
      for (let y = -K; y <= H + K; y += 0.5 * K) pts.push([W / 2 + Math.sin(y / (6 * K) * Math.PI * 2) * 1.1 * K, y]);
      const camino = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
      ctx.save();
      ctx.lineCap = ctx.lineJoin = "round";
      camino(); ctx.strokeStyle = "#3f8fc0"; ctx.lineWidth = 2.6 * K; ctx.stroke();
      camino(); ctx.strokeStyle = "#5fb8e3"; ctx.lineWidth = 2.2 * K; ctx.stroke();
      camino(); ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 0.08 * K; ctx.setLineDash([0.6 * K, 0.9 * K]); ctx.stroke();
      ctx.restore();
      break;
    }
    default: break;
  }
}

/** Ícono de «aquí va una foto» (gris claro). */
function icono(ctx, x, y, w, h, K) {
  const s = Math.min(w, h) * 0.34, cx = x + w / 2, cy = y + h / 2;
  ctx.save();
  ctx.strokeStyle = "#cfc7bd"; ctx.lineWidth = Math.max(1, 0.06 * K); ctx.lineJoin = ctx.lineCap = "round";
  rectRedondo(ctx, cx - s / 2, cy - s * 0.4, s, s * 0.8, s * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - s * 0.4, cy + s * 0.3); ctx.lineTo(cx - s * 0.1, cy - s * 0.02); ctx.lineTo(cx + s * 0.1, cy + s * 0.16); ctx.lineTo(cx + s * 0.22, cy + s * 0.06); ctx.lineTo(cx + s * 0.4, cy + s * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + s * 0.2, cy - s * 0.16, s * 0.08, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** Un marco en px (x, y, w, h); img = fuente opcional que llena el marco. */
function marco(ctx, estilo, col, x, y, w, h, img, K) {
  const interior = (fondo = "#fff") => {
    ctx.fillStyle = fondo; ctx.fillRect(x, y, w, h);
    if (img) cubrir(ctx, img.lienzo, x, y, w, h); else icono(ctx, x, y, w, h, K);
  };
  const borde = (c, a) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, a * K); ctx.strokeRect(x, y, w, h); };
  ctx.save();
  if (estilo === "madera") {
    interior();
    const t = 0.55 * K, ext = 0.45 * K, oscuro = mezclar(col, "#000000", 0.3);
    const tabla = (x0, y0, x1, y1) => {
      ctx.fillStyle = col; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = oscuro; ctx.lineWidth = Math.max(1, 0.03 * K); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.beginPath();
      if (x1 - x0 > y1 - y0) { [0.35, 0.68].forEach(f => { ctx.moveTo(x0 + 0.3 * K, y0 + (y1 - y0) * f); ctx.lineTo(x1 - 0.3 * K, y0 + (y1 - y0) * f); }); }
      else { [0.35, 0.68].forEach(f => { ctx.moveTo(x0 + (x1 - x0) * f, y0 + 0.3 * K); ctx.lineTo(x0 + (x1 - x0) * f, y1 - 0.3 * K); }); }
      ctx.lineWidth = Math.max(1, 0.025 * K); ctx.stroke();
    };
    tabla(x - t / 2, y - ext, x + t / 2, y + h + ext);
    tabla(x + w - t / 2, y - ext, x + w + t / 2, y + h + ext);
    tabla(x - ext, y - t / 2, x + w + ext, y + t / 2);
    tabla(x - ext, y + h - t / 2, x + w + ext, y + h + t / 2);
    ctx.fillStyle = oscuro;
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 0.07 * K, 0, Math.PI * 2); ctx.fill(); });
  } else if (estilo === "esquinas") {
    interior();
    borde("#cfc6bb", 0.03);
    const s = 1.1 * K, o = 0.12 * K;
    ctx.fillStyle = col;
    [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1], [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]].forEach(([a, b, sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + sx * s, b); ctx.lineTo(a, b + sy * s); ctx.closePath(); ctx.fill();
    });
  } else if (estilo === "simple") {
    interior();
    ctx.strokeStyle = col; ctx.lineWidth = 0.45 * K;
    rectRedondo(ctx, x, y, w, h, 0.25 * K); ctx.stroke();
  } else if (estilo === "cinta") {
    interior();
    borde("#d6cdc2", 0.03);
    ctx.globalAlpha = 0.82; ctx.fillStyle = col;
    [[x + 0.2 * K, y + 0.2 * K, -0.6], [x + w - 0.2 * K, y + 0.2 * K, 0.6]].forEach(([a, b, giro]) => {
      ctx.save(); ctx.translate(a, b); ctx.rotate(giro); ctx.fillRect(-1.4 * K, -0.45 * K, 2.8 * K, 0.9 * K); ctx.restore();
    });
    ctx.globalAlpha = 1;
  } else {
    // Foto instantánea: borde blanco ancho, más grueso abajo.
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - 0.45 * K, y - 0.45 * K, w + 0.9 * K, h + 1.25 * K);
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.05 * K);
    ctx.strokeRect(x - 0.45 * K, y - 0.45 * K, w + 0.9 * K, h + 1.25 * K);
    interior("#f3efe9");
  }
  ctx.restore();
}

/**
 * Arte del suelo completo (las dos hojas, izquierda + derecha) a K px por cm.
 *   s:      ajustes del suelo (color, patrón, marcos, imágenes)
 *   geo:    medidasSuelo() de piezas.js ({ fw, fh, marcos })
 */
export function arteSuelo(s, fuentes, geo, impresion, K = RES, extras = []) {
  const { fw, fh } = geo;
  const c = lienzo(2 * fw * K, fh * K), ctx = c.getContext("2d");
  ctx.fillStyle = s.color; ctx.fillRect(0, 0, c.width, c.height);
  const img = s.img != null ? fuentes[s.img] : null;
  if (img) cubrir(ctx, img.lienzo, 0, 0, c.width, c.height);
  else patron(ctx, s, c.width, c.height, K);
  geo.marcos.forEach((r, i) => {
    const f = s.imgsMarcos && s.imgsMarcos[i] != null ? fuentes[s.imgsMarcos[i]] : null;
    marco(ctx, s.estilo, s.colorMarco, r.x * K, r.y * K, r.w * K, r.h * K, f, K);
  });
  // Elementos que van impresos en el suelo: imágenes pegadas y lo que esconden las solapas.
  for (const x of extras) {
    if (x.tipo === "img") ctx.drawImage(x.canvas, x.x * K, x.y * K, x.w * K, x.h * K);
    else if (x.tipo === "debajo") debajoSolapa(ctx, x, K);
  }
  if (impresion === "gris") aGris(c);
  else if (impresion === "contorno") aContorno(c);
  return c;
}

/* ---------- los 10 escenarios ---------- */

export const ESCENARIOS = [
  {
    id: "montana", nombre: "Montaña nevada", desc: "Un gran pico con nubes, pinos y una casita al frente.", mecanismo: "capas",
    piezas: [{ nombre: "Montaña", forma: "montana", alto: 15 }, { nombre: "Pinos", forma: "bosque", alto: 7 }, { nombre: "Casa", forma: "casa", alto: 5 }],
    suelo: { color: "#cfe3a5", color2: "#9cbf6a", patron: "pasto", marcos: 2, estilo: "esquinas", colorMarco: "#3b5d2a" }
  },
  {
    id: "castillo", nombre: "Castillo de cuento", desc: "Montañas al fondo, un castillo con torres y tu personaje.", mecanismo: "capas",
    piezas: [{ nombre: "Montañas", forma: "cordillera", alto: 13 }, { nombre: "Castillo", forma: "castillo", alto: 11 }, { nombre: "Personaje", forma: "personaje", alto: 5.5 }],
    suelo: { color: "#f1e08a", color2: "#d4bf55", patron: "pasto", marcos: 2, estilo: "madera", colorMarco: "#e48a3a" },
    elementos: [
      { tipo: "pie", forma: "rotulo", texto: "El reino", nombre: "Letrero", alto: 2.5, fx: 0.11, fy: 0.45 },
      { tipo: "solapa", nombre: "¿Quién vive en el castillo?", texto: "Escribe aquí tu respuesta", alto: 5.5, h: 4, fx: 0.86, fy: 0.42, color: "#c0503a" }
    ]
  },
  {
    id: "arbol", nombre: "Casa del árbol", desc: "Un árbol gigante con su casita y un personaje al pie.", mecanismo: "capas",
    piezas: [{ nombre: "Árbol", forma: "arbol", alto: 17 }, { nombre: "Personaje", forma: "personaje", alto: 6 }],
    suelo: { color: "#5aa58f", color2: "#3f8a74", patron: "pasto", marcos: 2, estilo: "madera", colorMarco: "#c99257" }
  },
  {
    id: "hielo", nombre: "Reino de hielo", desc: "Picos de cristal, un iglú y un personaje sobre el hielo.", mecanismo: "capas",
    piezas: [{ nombre: "Picos de hielo", forma: "picos_hielo", alto: 15 }, { nombre: "Iglú", forma: "iglu", alto: 7 }, { nombre: "Personaje", forma: "personaje", alto: 5, c1: "#2f74c0" }],
    suelo: { color: "#bcd8f3", color2: "#93bde6", patron: "hielo", marcos: 2, estilo: "simple", colorMarco: "#2a4f86" }
  },
  {
    id: "volcan", nombre: "Tierra del volcán", desc: "Un volcán con lava, un personaje y rocas al frente.", mecanismo: "capas",
    piezas: [{ nombre: "Volcán", forma: "volcan", alto: 14 }, { nombre: "Personaje", forma: "personaje", alto: 6, c1: "#d9493e" }, { nombre: "Rocas", forma: "rocas", alto: 4.5, c1: "#5a4a48", c2: "#43373a" }],
    suelo: { color: "#e0533c", color2: "#2b1d1d", patron: "lava", marcos: 2, estilo: "esquinas", colorMarco: "#2a1d1d" }
  },
  {
    id: "desierto", nombre: "Cañón del desierto", desc: "Mesetas rojizas, cactus y un explorador.", mecanismo: "capas",
    piezas: [{ nombre: "Mesetas", forma: "meseta", alto: 12 }, { nombre: "Cactus", forma: "cactus", alto: 6 }, { nombre: "Personaje", forma: "personaje", alto: 5, c1: "#8a5a35" }],
    suelo: { color: "#f6b25a", color2: "#d9822f", patron: "arena", marcos: 2, estilo: "simple", colorMarco: "#8a4a20" }
  },
  {
    id: "cascada", nombre: "Cascada y arcoíris", desc: "Una montaña con cascada, arcoíris, pinos y un río.", mecanismo: "capas",
    piezas: [{ nombre: "Cascada", forma: "cascada", alto: 15 }, { nombre: "Pinos", forma: "bosque", alto: 5.5 }],
    suelo: { color: "#a9cf5a", color2: "#86b03f", patron: "rio", marcos: 2, estilo: "madera", colorMarco: "#b07a45" }
  },
  {
    id: "piramides", nombre: "Pirámides", desc: "Una gran pirámide, otras más pequeñas y un viajero.", mecanismo: "capas",
    piezas: [{ nombre: "Pirámide grande", forma: "piramide", alto: 12 }, { nombre: "Pirámides", forma: "piramides", alto: 7 }, { nombre: "Personaje", forma: "personaje", alto: 5, c1: "#2f9e6b" }],
    suelo: { color: "#f3dc98", color2: "#d6b866", patron: "arena", marcos: 2, estilo: "esquinas", colorMarco: "#7a5a20" },
    elementos: [
      { tipo: "pie", forma: "rotulo", texto: "Egipto", nombre: "Letrero", alto: 2.5, fx: 0.11, fy: 0.45 },
      { tipo: "solapa", nombre: "¿Para qué servían?", texto: "Escribe aquí tu respuesta", alto: 5.5, h: 4, fx: 0.86, fy: 0.42, color: "#7a5a20" }
    ]
  },
  {
    id: "isla", nombre: "Isla tropical", desc: "Palmeras sobre la arena y un barco en el mar.", mecanismo: "capas",
    piezas: [{ nombre: "Palmeras", forma: "palmeras", alto: 13 }, { nombre: "Barco", forma: "barco", alto: 7 }],
    suelo: { color: "#8fd3e8", color2: "#5fb5d4", patron: "olas", marcos: 2, estilo: "cinta", colorMarco: "#f06a8a" }
  },
  {
    id: "tarjeta", nombre: "Castillo en tarjeta", desc: "Corte y doblez: un castillo de piedra bajo el cielo de noche (cuaderno en L).", mecanismo: "escalon",
    piezas: [{ nombre: "Cielo", forma: "cielo", alto: 10 }, { nombre: "Castillo", forma: "fortaleza", alto: 11 }],
    suelo: null
  }
];

/**
 * Escenario → { fuentes, capas, suelo } listos para el editor.
 * escala < 1 achica las alturas para cuadernos pequeños.
 */
export function armarEscenario(esc, escala = 1, geo = null) {
  const fuentes = [], capas = [], elementos = [];
  esc.piezas.forEach((p, i) => {
    const gen = genDe(p.forma);
    const f = fuenteForma({ ...gen, c1: p.c1 || gen.c1, c2: p.c2 || gen.c2 });
    fuentes.push(f);
    capas.push({ id: uid(), nombre: p.nombre, propio: true, fuente: i, alto: Math.max(2, Math.round(p.alto * escala * 2) / 2), m: f.mascara, ver: 0 });
  });
  const suelo = esc.suelo ? { ...SUELO_BASE, ...esc.suelo, img: null, imgsMarcos: [null, null, null, null] } : null;
  // Elementos de ejemplo (posiciones relativas al suelo).
  if (geo && suelo) {
    for (const d of esc.elementos || []) {
      const x = d.fx * 2 * geo.fw, y = d.fy * geo.fh, extra = { alto: Math.max(1.5, Math.round(d.alto * escala * 2) / 2) };
      if (d.tipo === "solapa") elementos.push(elementoNuevo("solapa", d.nombre, x, y, { ...extra, h: d.h * escala, color: d.color || "#2f74c0", texto: d.texto || "" }));
      else {
        const gen = genDe(d.forma);
        const f = fuenteForma({ ...gen, ...(d.texto ? { texto: d.texto } : {}), ...(d.c1 ? { c1: d.c1 } : {}) });
        fuentes.push(f);
        elementos.push(elementoNuevo(d.tipo, d.nombre, x, y, { ...extra, fuente: fuentes.length - 1, m: f.mascara }));
      }
    }
  }
  return { fuentes, capas, suelo, elementos };
}

/** «Crear escenario»: suelo claro y nada más; el docente agrega sus piezas. */
export function escenarioLibre() {
  return { fuentes: [], capas: [], suelo: { ...SUELO_LIBRE, imgsMarcos: [null, null, null, null] }, elementos: [] };
}

/* ---------- miniaturas de la galería ---------- */

const MINIS = new Map();

/** Miniatura (data URL) de un escenario: suelo en perspectiva y piezas de pie. */
export function miniaturaEscenario(esc) {
  if (MINIS.has(esc.id)) return MINIS.get(esc.id);
  const W = 300, H = 190, c = lienzo(W, H), ctx = c.getContext("2d");
  const pieza = (p, alto, cx, base) => {
    const gen = genDe(p.forma), def = FORMAS[gen.forma];
    const img = dibujoForma({ ...gen, c1: p.c1 || gen.c1, c2: p.c2 || gen.c2 }, alto * def.asp, alto);
    ctx.drawImage(img, cx - img.width / 2, base - img.height);
  };
  if (esc.mecanismo === "escalon") {
    ctx.fillStyle = "#f4ede4";
    ctx.beginPath(); ctx.moveTo(40, 176); ctx.lineTo(260, 176); ctx.lineTo(232, 138); ctx.lineTo(68, 138); ctx.closePath(); ctx.fill();
    const cielo = dibujoForma(genDe(esc.piezas[0].forma), 164, 126);
    ctx.drawImage(cielo, 68, 12, 164, 126);
    ctx.strokeStyle = "rgba(60,40,20,.2)"; ctx.strokeRect(68.5, 12.5, 163, 125);
    pieza(esc.piezas[1], 112, 150, 160);
  } else {
    const s = esc.suelo;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.moveTo(12, 184); ctx.lineTo(288, 184); ctx.lineTo(252, 96); ctx.lineTo(48, 96); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.14)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(150, 96); ctx.lineTo(150, 184); ctx.stroke();
    // Marcos.
    [[44, 152, 120, 178], [180, 152, 256, 178]].forEach(([x0, y0, x1, y1]) => {
      ctx.fillStyle = "#fff"; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = s.colorMarco; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    });
    const n = esc.piezas.length, max = Math.max(...esc.piezas.map(p => p.alto));
    const k = 116 / max;
    esc.piezas.forEach((p, i) => pieza(p, p.alto * k, 150, 122 + (n > 1 ? i * 24 / (n - 1) : 0)));
  }
  const url = c.toDataURL("image/png");
  MINIS.set(esc.id, url);
  return url;
}
