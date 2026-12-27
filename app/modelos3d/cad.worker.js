// cad.worker.js — convierte STEP e IGES en mallas (occt-import-js, el motor de OpenCascade).
// Corre aparte para que la página no se congele. Recibe:
//   { dividir: buffer }     → { partes: [buffer] } o { partes: null } (step-partes.js)
//   { buffer, formato }     → { mallas: [{ posicion, normal, indice, color, colores }] }
// Si algo falla responde { error }. Las piezas del mismo color salen unidas en una malla.

importScripts("./step-partes.js?v=20261226f");

let motor = null;
function cargarMotor() {
  if (!motor) {
    importScripts("../../vendor/occt/occt-import-js.js");
    motor = occtimportjs({ locateFile: (n) => new URL("../../vendor/occt/" + n, self.location.href).href });
  }
  return motor;
}

/** Colores por vértice de una pieza con caras pintadas. */
function pintarCaras(m, caras, total) {
  const c = new Float32Array(total), base = m.color || [0.485, 0.515, 0.552];
  for (let i = 0; i < total; i += 3) c.set(base, i);
  for (const f of caras) for (let i = f.first * 3; i < (f.last + 1) * 3; i++) c.set(f.color, m.index.array[i] * 3);
  return c;
}

function unir(piezas) {
  const grupos = new Map();
  for (const m of piezas) {
    const caras = (m.brep_faces || []).filter(c => c.color), normal = !!m.attributes.normal;
    const clave = (caras.length ? "caras" : m.color ? m.color.join() : "") + (normal ? "|n" : "");
    if (!grupos.has(clave)) grupos.set(clave, { color: caras.length ? null : m.color || null, pintada: !!caras.length, normal, piezas: [], v: 0, i: 0 });
    const g = grupos.get(clave);
    g.piezas.push([m, caras]); g.v += m.attributes.position.array.length; g.i += m.index.array.length;
  }
  return [...grupos.values()].filter(g => g.i).map(g => {
    const posicion = new Float32Array(g.v), normal = g.normal ? new Float32Array(g.v) : null, indice = new Uint32Array(g.i), colores = g.pintada ? new Float32Array(g.v) : null;
    let v = 0, i = 0;
    for (const [m, caras] of g.piezas) {
      const p = m.attributes.position.array, x = m.index.array;
      posicion.set(p, v);
      if (normal) normal.set(m.attributes.normal.array, v);
      if (colores) colores.set(pintarCaras(m, caras, p.length), v);
      for (let k = 0; k < x.length; k++) indice[i + k] = x[k] + v / 3;
      v += p.length; i += x.length;
    }
    return { posicion, normal, indice, color: g.color, colores };
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.dividir) {
      const letras = new TextEncoder(), partes = dividirSTEP(new TextDecoder("latin1").decode(data.dividir));
      const listas = partes && partes.map(t => letras.encode(t).buffer);
      return postMessage({ partes: listas }, listas || []);
    }
    const occt = await cargarMotor();
    const r = (data.formato === "iges" ? occt.ReadIgesFile : occt.ReadStepFile)(new Uint8Array(data.buffer), null);
    if (!r.success) throw new Error("OpenCascade no pudo leer el archivo");
    const mallas = unir(r.meshes);
    postMessage({ mallas }, mallas.flatMap(m => [m.posicion, m.normal, m.indice, m.colores].filter(Boolean).map(a => a.buffer)));
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};
