// visor.js — muestra un modelo (formatos en drive.js): girar, acercar, mover, color y animaciones.
// Sin modelo a la vista no se carga nada de esto (la mesa lo importa al abrir uno).

import * as THREE from "../../vendor/three.module.min.js";
import { OrbitControls } from "../../vendor/three/OrbitControls.js";
import { RoomEnvironment } from "../../vendor/three/RoomEnvironment.js";

const FOV = 35;

/* ---------- luz: la misma en la mesa, en la foto de la lámina y en el celular ---------- */
// Curva de color: deja los colores del archivo como son y solo recoge los blancos, para que no se quemen.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float p = max( color.r, max( color.g, color.b ) ); if ( p < 0.6 ) return color;
  float n = 1.0 - 0.16 / ( p - 0.2 ); color *= n / p;
  return mix( color, vec3( n ), 1.0 - 1.0 / ( 0.15 * ( p - n ) + 1.0 ) );
}`);
export function prepararLuz(r) {
  r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 0.36;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
}
/** Luz principal con sombra; radio = tamaño del modelo alrededor del punto al que apunta. */
export function crearSol(radio, lado) {
  const sol = new THREE.DirectionalLight(0xffffff, 2.3), k = sol.shadow.camera;
  sol.castShadow = true; sol.shadow.mapSize.set(lado, lado); sol.shadow.bias = -0.0006; sol.shadow.normalBias = radio * 0.012; sol.shadow.radius = 3;
  k.left = k.bottom = -radio; k.right = k.top = radio; k.near = 0.01; k.far = 30;
  return sol;
}
export const conSombras = (raiz) => raiz.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

const NEUTRO = "#b9bec4"; // gris para lo que llega sin color

/** STEP e IGES: los convierte cad.worker.js. Un STEP grande se lee por partes, en varios
 *  procesos a la vez. alCrear recibe { terminate } para poder cortarlo; alAvanzar, de 0 a 1. */
async function leerCAD(buffer, formato, alCrear, alAvanzar) {
  const procesos = [], cortes = [];
  let cortado = false;
  const terminate = () => { cortado = true; procesos.forEach(w => w.terminate()); cortes.forEach(f => f(new Error("Cortado"))); };
  alCrear({ terminate });
  const crear = () => { const w = new Worker(new URL("./cad.worker.js?v=20261226f", import.meta.url)); procesos.push(w); return w; };
  const pedir = (w, datos, ceder = []) => new Promise((ok, mal) => {
    if (cortado) return mal(new Error("Cortado"));
    cortes.push(mal);
    w.onerror = (e) => mal(new Error(e.message || "No cargó el lector CAD"));
    w.onmessage = ({ data }) => (data.error ? mal(new Error(data.error)) : ok(data));
    w.postMessage(datos, ceder);
  });
  try {
    const primero = crear();
    let mallas = null;
    const partes = formato === "step" && buffer.byteLength > 2e6 ? (await pedir(primero, { dividir: buffer })).partes : null;
    if (partes) {
      const total = partes.length, n = Math.min(3, total, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
      let hechas = 0;
      const turno = async (w) => {
        const mias = [];
        while (partes.length) { const p = partes.pop(); mias.push(...(await pedir(w, { buffer: p, formato }, [p])).mallas); alAvanzar(++hechas / total); }
        return mias;
      };
      try { mallas = (await Promise.all([primero, ...Array.from({ length: n - 1 }, crear)].map(turno))).flat(); }
      catch (e) { // una parte no se dejó leer sola: se lee el archivo entero, más lento
        if (cortado) throw e;
        console.warn("STEP por partes:", e);
        procesos.splice(0).forEach(w => w.terminate());
      }
    }
    if (!mallas) mallas = (await pedir(procesos[0] || crear(), { buffer, formato })).mallas;
    const grupo = new THREE.Group();
    for (const m of mallas) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(m.posicion, 3));
      g.setIndex(new THREE.BufferAttribute(m.indice, 1));
      if (m.normal) g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); else g.computeVertexNormals();
      if (m.colores) g.setAttribute("color", new THREE.BufferAttribute(m.colores, 3));
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, vertexColors: !!m.colores });
      if (m.color) mat.color.setRGB(...m.color);
      grupo.add(new THREE.Mesh(g, mat));
    }
    return grupo;
  } finally { procesos.forEach(w => w.terminate()); }
}

/** FBX: espera las texturas que trae dentro y descarta las que quedaron en archivos aparte. */
async function leerFBX(buffer) {
  const { FBXLoader } = await import("../../vendor/three/FBXLoader.js");
  const gestor = new THREE.LoadingManager();
  gestor.setURLModifier(u => (/^(blob|data):/.test(u) ? u : "data:,"));
  let empezo = false;
  const fin = new Promise(ok => { gestor.onStart = () => { empezo = true; }; gestor.onLoad = ok; });
  const objeto = new FBXLoader(gestor).parse(buffer, "");
  if (empezo) await fin;
  for (const m of materiales(objeto)) for (const [k, v] of Object.entries(m)) if (v && v.isTexture && !v.image) { m[k] = null; m.needsUpdate = true; }
  return objeto;
}

function materiales(raiz) {
  const s = new Set();
  raiz.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) s.add(m); });
  return [...s];
}

/** 3MF, OBJ y FBX traen materiales que no reciben la luz del entorno: se pasan al estándar. */
function unificar(raiz) {
  const hechos = new Map();
  const pasar = (m) => {
    if (!m.isMeshPhongMaterial && !m.isMeshLambertMaterial) return m;
    if (!hechos.has(m)) {
      const { name, color, map, alphaMap, normalMap, emissive, emissiveMap, vertexColors, flatShading, transparent, opacity, alphaTest } = m;
      hechos.set(m, new THREE.MeshStandardMaterial({ name, color, map, alphaMap, normalMap, emissive, emissiveMap, vertexColors, flatShading, transparent: transparent || opacity < 1, opacity, alphaTest, side: THREE.DoubleSide, roughness: 0.6 }));
      m.dispose();
    }
    return hechos.get(m);
  };
  raiz.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(pasar) : pasar(o.material); });
}

/** Lee los bytes. Devuelve { objeto, clips, zArriba }. */
export async function leer(buffer, formato, alCrear, alAvanzar) {
  if (formato === "step" || formato === "iges") return { objeto: await leerCAD(buffer, formato, alCrear, alAvanzar), clips: [], zArriba: true };
  if (formato === "fbx") { const objeto = await leerFBX(buffer); return { objeto, clips: objeto.animations || [], zArriba: false }; }
  if (formato === "obj") {
    const { OBJLoader } = await import("../../vendor/three/OBJLoader.js");
    return { objeto: new OBJLoader().parse(new TextDecoder().decode(buffer)), clips: [], zArriba: false };
  }
  if (formato === "ply") {
    const { PLYLoader } = await import("../../vendor/three/PLYLoader.js");
    const g = new PLYLoader().parse(buffer), vertexColors = !!g.attributes.color;
    if (!g.index) return { objeto: new THREE.Points(g, new THREE.PointsMaterial({ size: 0.01, vertexColors })), clips: [], zArriba: true };
    if (!g.attributes.normal) g.computeVertexNormals();
    return { objeto: new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors, roughness: 0.6, side: THREE.DoubleSide })), clips: [], zArriba: true };
  }
  if (formato === "stl") {
    const { STLLoader } = await import("../../vendor/three/STLLoader.js");
    const g = new STLLoader().parse(buffer);
    if (!g.attributes.position || !g.attributes.position.count) throw new Error("STL sin triángulos");
    const color = !!g.attributes.color;
    return { objeto: new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: color, roughness: 0.6, side: THREE.DoubleSide })), clips: [], zArriba: true };
  }
  if (formato === "3mf") {
    const { ThreeMFLoader } = await import("../../vendor/three/3MFLoader.js");
    return { objeto: new ThreeMFLoader().parse(buffer), clips: [], zArriba: true };
  }
  const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
    import("../../vendor/three/GLTFLoader.js"), import("../../vendor/three/DRACOLoader.js"), import("../../vendor/three/meshopt_decoder.module.js")]);
  const draco = new DRACOLoader().setDecoderPath(new URL("../../vendor/three/draco/", import.meta.url).href);
  try {
    const r = await new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, "");
    return { objeto: r.scene || r.scenes[0], clips: r.animations, zArriba: false };
  } finally { draco.dispose(); }
}

function soltar(raiz) {
  raiz.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of o.material ? [].concat(o.material) : []) {
      for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
      m.dispose();
    }
  });
}

/** Los movimientos de verdad: sin pistas vacías ni poses fijas. */
export const movimientos = (clips) => clips.filter(c => c.tracks.length && c.duration > 0);

/** La caja del modelo; si se mueve, la de todo su recorrido (dura, en segundos), para que no se salga de la vista. */
export function cajaRecorrido(raiz, modelo, mezcla, dura) {
  const caja = new THREE.Box3();
  raiz.updateMatrixWorld(true);
  if (!mezcla) return caja.setFromObject(raiz);
  const con = [], antes = mezcla.time;
  let puntos = 0;
  modelo.traverse(o => { if (o.isSkinnedMesh) { con.push(o); puntos += o.geometry.attributes.position.count; } });
  const n = puntos > 200000 ? 3 : 12; // con huesos se mide punto por punto
  for (let i = 0; i < n; i++) {
    mezcla.setTime(dura * i / n);
    raiz.updateMatrixWorld(true);
    for (const o of con) o.computeBoundingBox();
    caja.expandByObject(raiz);
  }
  mezcla.setTime(antes);
  return caja;
}

/** Lo que se deforma se sale de la caja de su pose inicial: sin esto desaparece al moverse. */
export const sinRecorte = (raiz) => raiz.traverse(o => { if (o.isSkinnedMesh || o.morphTargetInfluences) o.frustumCulled = false; });

export class Visor {
  constructor(contenedor) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // alpha: solo para foto()
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    prepararLuz(this.r);
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(0xf1e9de);
    const pm = new THREE.PMREMGenerator(this.r), cuarto = new RoomEnvironment(this.r);
    this.entorno = pm.fromScene(cuarto, 0.04);
    this.escena.environment = this.entorno.texture;
    soltar(cuarto); pm.dispose();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 100);
    const sol = crearSol(1.05, 2048);
    sol.position.set(-2.6, 2.8, 0.4);
    this.cam.add(sol); // la luz acompaña la mirada: nunca queda un lado negro
    this.escena.add(this.cam);

    this.pivote = new THREE.Group(); // el modelo, centrado y de radio 1
    this.escena.add(this.pivote);
    this.c = new OrbitControls(this.cam, this.r.domElement);
    this.c.minDistance = 0.05; this.c.maxDistance = 20;
    this.c.addEventListener("change", () => this.dibujar());
    this.reloj = new THREE.Clock(false);
    this._ro = new ResizeObserver(() => this._tamano());
    this._ro.observe(contenedor);
    this._tamano();
  }

  /** Muestra el modelo. Devuelve { clips, clip, color }: los nombres de sus movimientos, el que
   *  empieza andando (-1 = todos a la vez) y el color inicial si el archivo no trae ninguno, o "". */
  async cargar(buffer, formato, alAvanzar = () => {}) {
    const { objeto, clips, zArriba } = await leer(buffer, formato, (w) => { this.lector = w; if (this.muerto) w.terminate(); }, alAvanzar);
    if (this.muerto) { soltar(objeto); return { clips: [], clip: 0, color: "" }; }
    unificar(objeto);
    this.modelo = objeto;
    this.giro = new THREE.Group(); // aquí se endereza
    if (zArriba) this.giro.rotation.x = -Math.PI / 2; // STL y 3MF traen la altura en Z
    this.giro.add(objeto);
    this.pivote.add(this.giro);
    sinRecorte(objeto); conSombras(objeto);
    this.clips = movimientos(clips);
    // Si ningún movimiento toca lo mismo que otro (una animación por pieza), van todos a la vez.
    const pistas = this.clips.flatMap(c => c.tracks.map(t => t.name));
    const clip = this.clips.length > 1 && new Set(pistas).size === pistas.length ? -1 : 0;
    if (this.clips.length) { this.mezcla = new THREE.AnimationMixer(objeto); this.elegirClip(clip); this.animar(true); }
    else this._centrar();
    const mats = materiales(objeto);
    const sinColor = formato !== "glb" && mats.length > 0 && mats.every(m => m.color && m.color.getHex() === 0xffffff && !m.vertexColors && !m.map);
    if (sinColor) this.pintar(NEUTRO);
    return { clips: this.clips.map((c, i) => c.name || "Movimiento " + (i + 1)), clip, color: sinColor ? NEUTRO : "" };
  }

  /** Cambia de movimiento desde su comienzo; -1 los pone todos a la vez. */
  elegirClip(i) {
    this.mezcla.stopAllAction();
    this.activos = i < 0 ? this.clips : [this.clips[i]];
    for (const c of this.activos) this.mezcla.clipAction(c).play();
    this.mezcla.setTime(0);
    this._centrar();
  }

  /** Pinta todo el modelo de un color (solo se ofrece si llegó sin color). */
  pintar(color) { for (const m of materiales(this.modelo)) m.color.set(color); this.dibujar(); }

  _centrar() {
    this.pivote.scale.setScalar(1); this.pivote.position.set(0, 0, 0);
    this.pivote.updateMatrixWorld(true);
    const esfera = cajaRecorrido(this.pivote, this.modelo, this.mezcla, this.mezcla && Math.max(...this.activos.map(c => c.duration))).getBoundingSphere(new THREE.Sphere());
    if (!(esfera.radius > 0) || !isFinite(esfera.radius)) throw new Error("El modelo no tiene piezas visibles");
    this.pivote.scale.setScalar(1 / esfera.radius);
    this.pivote.position.copy(esfera.center).multiplyScalar(-1 / esfera.radius);
    this.encuadrar();
  }

  /** Vuelve a la vista inicial. */
  encuadrar() {
    const medio = THREE.MathUtils.degToRad(FOV / 2), ang = Math.min(medio, Math.atan(Math.tan(medio) * this.cam.aspect));
    this.c.target.set(0, 0, 0);
    this.cam.position.set(0.55, 0.4, 1).setLength(1.05 / Math.sin(ang));
    this.c.update(); this.dibujar();
  }

  /** Foto del modelo desde donde se está mirando, sin fondo y sin márgenes: un lienzo de hasta n px. */
  foto(n = 1500) {
    const cam = this.cam.clone(), dir = this.cam.position.clone().sub(this.c.target), fondo = this.escena.background, razon = this.r.getPixelRatio();
    cam.aspect = 1; cam.updateProjectionMatrix();
    cam.position.copy(dir.setLength(1.05 / Math.sin(THREE.MathUtils.degToRad(FOV / 2)))); cam.lookAt(0, 0, 0);
    this.escena.background = null; this.r.setClearColor(0x000000, 0); this.r.setPixelRatio(1); this.r.setSize(n, n, false);
    this.escena.add(cam); this.cam.visible = false; // cada cámara lleva su luz
    this.r.render(this.escena, cam);
    const c = document.createElement("canvas"); c.width = c.height = n;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(this.r.domElement, 0, 0);
    this.escena.remove(cam); this.cam.visible = true; this.escena.background = fondo; this.r.setPixelRatio(razon); this._tamano();
    const d = x.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 8) { const a = p % n, b = (p / n) | 0; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
    if (x1 < 0) throw new Error("No se ve el modelo");
    const f = document.createElement("canvas"); f.width = x1 - x0 + 1; f.height = y1 - y0 + 1; f.getContext("2d").drawImage(c, -x0, -y0);
    return f;
  }

  /** Acuesta o levanta el modelo un cuarto de vuelta. */
  enderezar() { this.giro.rotation.x += Math.PI / 2; this._centrar(); }

  zoom(f) {
    const d = this.cam.position.clone().sub(this.c.target);
    this.cam.position.copy(this.c.target).add(d.setLength(THREE.MathUtils.clamp(d.length() * f, this.c.minDistance, this.c.maxDistance)));
    this.c.update(); this.dibujar();
  }

  animar(si) { this.andando = si; if (si) this.reloj.start(); else this.reloj.stop(); this.dibujar(); }

  _tamano() {
    const w = Math.max(10, this.cont.clientWidth), h = Math.max(10, this.cont.clientHeight);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.dibujar();
  }

  dibujar() {
    if (this._cuadro || this.muerto) return;
    this._cuadro = requestAnimationFrame(() => {
      this._cuadro = 0;
      if (this.andando) this.mezcla.update(this.reloj.getDelta());
      this.r.render(this.escena, this.cam);
      if (this.andando) this.dibujar();
    });
  }

  destruir() {
    this.muerto = true;
    if (this.lector) this.lector.terminate();
    cancelAnimationFrame(this._cuadro);
    this._ro.disconnect(); this.c.dispose();
    if (this.modelo) soltar(this.modelo);
    this.entorno.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove();
  }
}
