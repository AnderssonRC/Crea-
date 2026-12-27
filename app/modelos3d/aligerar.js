// aligerar.js — deja un modelo listo para el celular del estudiante: siempre .glb comprimido (gzip).
//
// Un .glb que ya es liviano pasa tal cual. Si pesa: texturas de hasta 1024 px y medidas redondeadas.
// Los demás formatos se convierten; si no traen texturas ni movimiento, sus piezas se unen por
// color y se simplifican hasta MAX_TRI triángulos.

import * as THREE from "../../vendor/three.module.min.js";
import { mergeGeometries, mergeVertices } from "../../vendor/three/BufferGeometryUtils.js";

export const PESO_BIEN = 5 * 1048576, PESO_MAX = 10 * 1048576;
const PESO_REDONDEAR = 3 * 1048576, LADO = 1024, MAX_TRI = 250000;

const comprimir = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
const respirar = () => new Promise(r => setTimeout(r, 0));

/* ---------- el archivo .glb por dentro ---------- */
function abrirGLB(buffer) {
  const v = new DataView(buffer), n = v.getUint32(12, true);
  if (v.getUint32(0, true) !== 0x46546c67) throw new Error("No es un .glb");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n))), i = 20 + n;
  return { json, bin: i + 8 <= buffer.byteLength ? new Uint8Array(buffer, i + 8, v.getUint32(i, true)) : new Uint8Array() };
}
/** Arma de nuevo el .glb; `cambios` = Map(número de bufferView → bytes nuevos). */
function cerrarGLB(json, bin, cambios) {
  const vistas = json.bufferViews || [], trozos = [];
  let largo = 0;
  vistas.forEach((b, i) => {
    const d = cambios.get(i) || bin.subarray(b.byteOffset || 0, (b.byteOffset || 0) + b.byteLength);
    b.byteOffset = largo; b.byteLength = d.length; trozos.push([largo, d]); largo += (d.length + 7) & ~7;
  });
  json.buffers = [{ byteLength: largo }];
  const t = new TextEncoder().encode(JSON.stringify(json)), nj = (t.length + 3) & ~3, out = new Uint8Array(28 + nj + largo), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true); v.setUint32(12, nj, true); v.setUint32(16, 0x4e4f534a, true);
  out.fill(32, 20, 20 + nj); out.set(t, 20); v.setUint32(20 + nj, largo, true); v.setUint32(24 + nj, 0x004e4942, true);
  for (const [o, d] of trozos) out.set(d, 28 + nj + o);
  return out.buffer;
}

/** Textura más pequeña, o null si no vale la pena. */
async function achicar(bytes, tipo) {
  const im = await createImageBitmap(new Blob([bytes], { type: tipo }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const e = Math.min(1, LADO / Math.max(im.width, im.height));
  if (e === 1 && bytes.length < 200000) return null;
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * e)); c.height = Math.max(1, Math.round(im.height * e));
  const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, c.width, c.height); im.close();
  let calado = false;
  if (tipo !== "image/jpeg") { const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { calado = true; break; } }
  const mime = calado ? "image/png" : "image/jpeg", b = await new Promise(ok => c.toBlob(ok, mime, 0.85));
  return b && b.size < bytes.length ? { bytes: new Uint8Array(await b.arrayBuffer()), mime } : null;
}

/** Redondea puntos, normales y texturas a un paso que no se nota: comprimen mucho mejor. */
function redondear(json, bin) {
  const hechos = new Set();
  for (const m of json.meshes || []) for (const p of m.primitives) for (const [nombre, a] of Object.entries(p.attributes)) {
    const ac = json.accessors[a], paso = nombre === "POSITION" ? 0 : /^(NORMAL|TANGENT)$/.test(nombre) ? 2 ** -8 : /^TEXCOORD/.test(nombre) ? 2 ** -13 : -1;
    if (paso < 0 || hechos.has(a) || ac.componentType !== 5126 || ac.bufferView === undefined || ac.sparse) continue;
    hechos.add(a);
    const b = json.bufferViews[ac.bufferView], nc = { VEC2: 2, VEC3: 3, VEC4: 4 }[ac.type], salto = b.byteStride || nc * 4, ini = (b.byteOffset || 0) + (ac.byteOffset || 0);
    const v = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
    let s = paso;
    if (!s) { // se mide aquí: hay archivos que no traen min y max
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < ac.count; i++) for (let k = 0; k < 3; k++) { const x = v.getFloat32(ini + i * salto + k * 4, true); if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
      const g = Math.max(...hi.map((x, i) => x - lo[i])); if (!(g > 0 && g < Infinity)) continue; s = 2 ** Math.floor(Math.log2(g / 32768)); }
    for (let i = 0; i < ac.count; i++) for (let k = 0; k < nc; k++) { const o = ini + i * salto + k * 4; v.setFloat32(o, Math.round(v.getFloat32(o, true) / s) * s, true); }
  }
}

async function aligerarGLB(buffer) {
  const { json, bin: original } = abrirGLB(buffer), usa = json.extensionsUsed || [];
  if ((json.buffers || []).length > 1 || (json.buffers && json.buffers[0] && json.buffers[0].uri) || usa.includes("EXT_meshopt_compression")) return buffer;
  const bin = original.slice(), cambios = new Map();
  for (const im of json.images || []) {
    if (im.bufferView === undefined || !/^image\/(png|jpeg)$/.test(im.mimeType)) continue;
    const b = json.bufferViews[im.bufferView], o = b.byteOffset || 0;
    try { const r = await achicar(bin.subarray(o, o + b.byteLength), im.mimeType); if (r) { cambios.set(im.bufferView, r.bytes); im.mimeType = r.mime; } }
    catch (e) { console.warn("Textura:", e); } // se queda como estaba
  }
  if (!usa.includes("KHR_draco_mesh_compression")) redondear(json, bin);
  return cerrarGLB(json, bin, cambios);
}

/* ---------- unir y simplificar ---------- */
const TEXTURAS = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap"];
/** Texturas que no llegaron a cargar: el conversor no puede con ellas y el modelo se ve sin color igual. */
function sinRotas(raiz) {
  raiz.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k of TEXTURAS) { const i = m[k] && m[k].image; if (m[k] && !(i && (i.width || i.naturalWidth || i.data))) { m[k] = null; m.needsUpdate = true; } } });
}
/** ¿Se puede unir? Solo mallas quietas y sin texturas. */
function unible(raiz) {
  let si = true, n = 0;
  raiz.traverse(o => { if (o.isMesh) { n++; if (o.isSkinnedMesh || o.isInstancedMesh || o.morphTargetInfluences || [].concat(o.material).some(m => TEXTURAS.some(k => m[k]))) si = false; } else if (o.isPoints || o.isLine) si = false; });
  return si && n > 0;
}
async function unir(raiz, facetado) {
  raiz.updateWorldMatrix(true, true);
  const inversa = new THREE.Matrix4().copy(raiz.parent ? raiz.parent.matrixWorld : new THREE.Matrix4()).invert(), grupos = new Map();
  raiz.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    const g0 = o.geometry, mats = [].concat(o.material), total = g0.index ? g0.index.count : g0.attributes.position.count;
    const partes = Array.isArray(o.material) && g0.groups.length ? g0.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const p of partes) {
      const m = mats[p.materialIndex] || mats[0], g = new THREE.BufferGeometry(), fin = Math.min(total, p.start + p.count);
      if (fin - p.start < 3) continue;
      for (const k of ["position", "normal", "color"]) {
        const a = g0.attributes[k]; if (!a || (k === "normal" && (facetado || m.flatShading)) || (k === "color" && !m.vertexColors)) continue;
        const n = k === "color" ? 3 : a.itemSize, f = new Float32Array((fin - p.start) * n);
        for (let i = p.start, j = 0; i < fin; i++) { const v = g0.index ? g0.index.getX(i) : i; for (let c = 0; c < n; c++) f[j++] = a.getComponent(v, c); }
        g.setAttribute(k, new THREE.BufferAttribute(f, n));
      }
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inversa, o.matrixWorld));
      const clave = [m.color ? m.color.getHexString() : "", m.opacity, m.metalness, m.roughness, m.emissive ? m.emissive.getHexString() : "", Object.keys(g.attributes)].join("|");
      if (!grupos.has(clave)) grupos.set(clave, { m, gs: [] });
      grupos.get(clave).gs.push(g);
    }
  });
  const salida = [];
  for (const { m, gs } of grupos.values()) {
    const junta = gs.length > 1 ? mergeGeometries(gs) : gs[0]; gs.forEach(g => g !== junta && g.dispose());
    junta.computeBoundingSphere(); await respirar();
    salida.push({ m, g: mergeVertices(junta, Math.max(1e-9, junta.boundingSphere.radius * 1e-5)) });
    await respirar();
  }
  return salida;
}
async function simplificar(piezas) {
  const tri = piezas.reduce((s, p) => s + p.g.index.count / 3, 0);
  if (tri <= MAX_TRI) return tri;
  const { MeshoptSimplifier: S } = await import("../../vendor/three/meshopt_simplifier.module.js"); await S.ready;
  let queda = 0;
  for (const p of piezas) {
    const n = p.g.index.count, meta = Math.max(3, Math.floor(n / 3 * MAX_TRI / tri) * 3);
    const [ind] = S.simplify(new Uint32Array(p.g.index.array), p.g.attributes.position.array, 3, meta, 0.02);
    if (ind.length >= 3) { // solo los puntos que siguen en uso
      const nuevo = new Int32Array(p.g.attributes.position.count).fill(-1), viejos = [], ix = new Uint32Array(ind.length);
      ind.forEach((v, i) => { if (nuevo[v] < 0) { nuevo[v] = viejos.length; viejos.push(v); } ix[i] = nuevo[v]; });
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(ix, 1));
      for (const [k, a] of Object.entries(p.g.attributes)) { const f = new Float32Array(viejos.length * a.itemSize); viejos.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.array[v * a.itemSize + c]; }); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); }
      p.g.dispose(); p.g = g;
    }
    queda += p.g.index.count / 3; await respirar();
  }
  return queda;
}
async function convertir(raiz, clips, facetado) {
  const { GLTFExporter } = await import("../../vendor/three/GLTFExporter.js");
  let que = raiz, piezas = null;
  sinRotas(raiz);
  if (!clips.length && unible(raiz)) {
    try {
      piezas = await unir(raiz, facetado);
      try { await simplificar(piezas); } catch (e) { console.warn("Simplificar:", e); }
      que = new THREE.Group();
      for (const { m, g } of piezas) que.add(new THREE.Mesh(g, m));
    } catch (e) { console.warn("Unir piezas:", e); que = raiz; piezas = null; } // va como está
  }
  try { return await new GLTFExporter().parseAsync(que, { binary: true, animations: clips, onlyVisible: false }); }
  finally { if (piezas) piezas.forEach(p => p.g.dispose()); } // los materiales son los del visor: no se tocan
}

/** Modelo abierto en el visor → bytes .glb.gz para el celular. `datos` = el archivo original. */
export async function prepararModelo(visor, datos, formato) {
  let glb = formato === "glb" ? datos : await convertir(visor.modelo, visor.clips, formato === "stl"), gz = await comprimir(glb);
  /** Aligerar es una mejora: si falla, sirve lo que ya hay. */
  const probar = async (hacer) => { try { const b = await hacer(), z = await comprimir(b); if (z.length < gz.length) { glb = b; gz = z; } } catch (e) { console.warn("Aligerar:", e); } };
  if (gz.length > PESO_REDONDEAR) await probar(() => aligerarGLB(glb));
  if (gz.length > PESO_BIEN && formato === "glb" && !visor.clips.length && unible(visor.modelo)) // muchas piezas o triángulos
    await probar(async () => aligerarGLB(await convertir(visor.modelo, [], false)));
  return gz;
}
