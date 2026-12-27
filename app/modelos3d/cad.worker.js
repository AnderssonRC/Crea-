// cad.worker.js — convierte STEP e IGES en mallas (occt-import-js, el motor de OpenCascade).
// Corre aparte para que la página no se congele. Recibe { buffer, formato } y responde
// { mallas: [{ nombre, posicion, normal, indice, color, caras }] } o { error }.

importScripts("../../vendor/occt/occt-import-js.js");

onmessage = async ({ data: { buffer, formato } }) => {
  try {
    const occt = await occtimportjs({ locateFile: (n) => new URL("../../vendor/occt/" + n, self.location.href).href });
    const r = (formato === "iges" ? occt.ReadIgesFile : occt.ReadStepFile)(new Uint8Array(buffer), null);
    if (!r.success) throw new Error("OpenCascade no pudo leer el archivo");
    const mallas = r.meshes.map(m => ({
      nombre: m.name || "",
      posicion: new Float32Array(m.attributes.position.array),
      normal: m.attributes.normal ? new Float32Array(m.attributes.normal.array) : null,
      indice: new Uint32Array(m.index.array),
      color: m.color || null,
      caras: (m.brep_faces || []).filter(c => c.color)
    }));
    postMessage({ mallas }, mallas.flatMap(m => [m.posicion.buffer, m.indice.buffer, ...(m.normal ? [m.normal.buffer] : [])]));
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};
