// visor.js — muestra un modelo .glb, .stl o .3mf: girar, acercar, mover y animaciones.
// Sin modelo a la vista no se carga nada de esto (la mesa lo importa al abrir uno).

import * as THREE from "../../vendor/three.module.min.js";
import { OrbitControls } from "../../vendor/three/OrbitControls.js";
import { RoomEnvironment } from "../../vendor/three/RoomEnvironment.js";

const FOV = 35;

/** Lee los bytes. Devuelve { objeto, clips, zArriba }. */
async function leer(buffer, formato) {
  if (formato === "stl") {
    const { STLLoader } = await import("../../vendor/three/STLLoader.js");
    const g = new STLLoader().parse(buffer);
    if (!g.attributes.position || !g.attributes.position.count) throw new Error("STL sin triángulos");
    const color = !!g.attributes.color;
    return { objeto: new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: color ? 0xffffff : 0xd9822b, vertexColors: color, roughness: 0.6, side: THREE.DoubleSide })), clips: [], zArriba: true };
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

export class Visor {
  constructor(contenedor) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(0xf1e9de);
    const pm = new THREE.PMREMGenerator(this.r), cuarto = new RoomEnvironment(this.r);
    this.entorno = pm.fromScene(cuarto, 0.04);
    this.escena.environment = this.entorno.texture;
    soltar(cuarto); pm.dispose();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 100);
    const sol = new THREE.DirectionalLight(0xffffff, 1.4);
    sol.position.set(-1, 2, 1.5);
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

  /** Muestra el modelo. Devuelve { animado }. */
  async cargar(buffer, formato) {
    const { objeto, clips, zArriba } = await leer(buffer, formato);
    if (this.muerto) { soltar(objeto); return { animado: false }; }
    this.modelo = objeto;
    this.giro = new THREE.Group(); // aquí se endereza
    if (zArriba) this.giro.rotation.x = -Math.PI / 2; // STL y 3MF traen la altura en Z
    this.giro.add(objeto);
    this.pivote.add(this.giro);
    this._centrar();
    if (clips.length) {
      this.mezcla = new THREE.AnimationMixer(objeto);
      this.mezcla.clipAction(clips[0]).play();
      this.animar(true);
    }
    return { animado: clips.length > 0 };
  }

  _centrar() {
    this.pivote.scale.setScalar(1); this.pivote.position.set(0, 0, 0);
    this.pivote.updateMatrixWorld(true);
    const esfera = new THREE.Box3().setFromObject(this.pivote).getBoundingSphere(new THREE.Sphere());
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
    cancelAnimationFrame(this._cuadro);
    this._ro.disconnect(); this.c.dispose();
    if (this.modelo) soltar(this.modelo);
    this.entorno.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove();
  }
}
