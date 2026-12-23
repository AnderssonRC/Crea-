// motor.js — reconocimiento de imágenes para la «Mesa de arte con video».
//
// Usa MindAR 1.2.5 (MIT, vendor/mindar): corre en el navegador, sin servidor.
// La «huella» de una imagen son los puntos que permiten reconocerla y una copia
// pequeña en grises (256 px); pesa unos 60 KB comprimida. No lleva la foto original.

let lib = null;
export const cargarMotor = () => (lib = lib || import("../../vendor/mindar/controller-mGt1s8dJ.js")
  .then(m => ({ Controller: m.C, Compiler: m.a }))
  .catch(e => { lib = null; throw e; }));

/** Lado largo (px) con el que se calcula la huella: suficiente para reconocer y liviano. */
export const LADO_HUELLA = 480;

const pasar = (datos, T) => new Response(new Blob([datos]).stream().pipeThrough(T)).arrayBuffer();
const aBase64 = (buf) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
const deBase64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** Lienzo → { huella (base64), puntos, guia }. `guia` = zonas que sirven para seguir la imagen. */
export async function crearHuella(lienzo, onProgreso = () => {}) {
  const { Compiler } = await cargarMotor(), c = new Compiler();
  const [d] = await c.compileImageTargets([lienzo], onProgreso);
  return {
    huella: aBase64(await pasar(c.exportData(), new CompressionStream("gzip"))),
    puntos: d.matchingData.reduce((s, m) => s + m.maximaPoints.length + m.minimaPoints.length, 0),
    guia: d.trackingData[1].points.length
  };
}

/** Qué tan fácil es reconocer la imagen: 0 difícil, 1 regular, 2 bien. */
export function nivelHuella(p) {
  if (p.puntos < 60 || p.guia < 5) return 0;
  return p.puntos < 110 || p.guia < 7 ? 1 : 2;
}

/** Varias huellas → un solo archivo para el reconocedor. */
export async function unirHuellas(huellas) {
  const { Compiler } = await cargarMotor(), todo = new Compiler(); todo.data = [];
  for (const h of huellas) todo.data.push(...new Compiler().importData(await pasar(deBase64(h), new DecompressionStream("gzip"))));
  return todo.exportData();
}
