// vista.js — base 3D común de los diseños de líneas de tiempo (Three.js).
//
// Mundo de los modelos: X derecha, Y hacia quien mira, Z arriba. Three.js:
// (x3, y3, z3) = (X, Z, Y); el grupo `mundo` hace ese cambio (invierte la
// orientación: Three.js lo compensa con el determinante de la matriz).
// Arrastrar: si la subclase devuelve un «agarre» (p. ej. una tapa) lo mueve;
// si no, gira la cámara. Rueda o pellizco: acercar. Toque sin arrastrar sobre
// un objeto con userData.hecho: onElegir(hecho).

import * as THREE from "../../../../vendor/three.module.min.js";

export { THREE };
export const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Vista3D {
  constructor(contenedor, { interactivo = true, fondo = 0xf1e9de, orbita = {} } = {}) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setClearColor(fondo, 1);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;" + (interactivo ? "cursor:grab;" : "");
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 5, 5000);
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0xcdbba8, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.2);
    sol.position.set(-160, 380, 300);
    this.escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xfff1e0, 0.45);
    relleno.position.set(220, 120, -200);
    this.escena.add(relleno);
    this.mundo = new THREE.Group();
    this.mundo.matrixAutoUpdate = false;
    this.mundo.matrix.set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
    this.escena.add(this.mundo);

    this.orbita = { az: 0, el: 0.5, dist: 600, objetivo: new THREE.Vector3(0, 40, 0), ...orbita };
    this.recursos = [];
    this.elegibles = [];
    this.onElegir = null;
    this._ray = new THREE.Raycaster();
    this._cam = 0;
    if (interactivo) this._eventos();
    this._ro = new ResizeObserver(() => this._tamano());
    this._ro.observe(contenedor);
    this._tamano();
  }

  /* ---------- recursos ---------- */

  _mat(M, o) { const m = new M(o); this.recursos.push(m); return m; }
  _geo(g) { this.recursos.push(g); return g; }
  _tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.recursos.push(t); return t; }
  _limpiar() {
    this.mundo.clear();
    this.recursos.forEach(r => r.dispose());
    this.recursos = [];
    this.elegibles = [];
  }

  /**
   * Lámina plana con forma (puntos locales [lx, ly]) que se coloca cada cuadro
   * con colocar(m, origen, ejeX, ejeY, normal). Frente: textura (u = lx / w,
   * v = ly / h, con la caja `uv`); reverso: color del papel.
   */
  lamina(pts, { frente, reverso, uv = null, borde = null, agujeros = [] }) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const a of agujeros) s.holes.push(new THREE.Path(a.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = this._geo(new THREE.ShapeGeometry(s, 8));
    if (uv) {
      const pos = g.attributes.position, u = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) u.setXY(i, (pos.getX(i) - uv.x0) / uv.w, (pos.getY(i) - uv.y0) / uv.h);
      u.needsUpdate = true;
    }
    const grupo = new THREE.Group();
    grupo.matrixAutoUpdate = false;
    const m1 = new THREE.Mesh(g, frente);
    grupo.add(m1);
    if (reverso) grupo.add(new THREE.Mesh(g, reverso));
    if (borde) {
      const lg = this._geo(new THREE.BufferGeometry().setFromPoints(pts.concat([pts[0]]).map(([x, y]) => new THREE.Vector3(x, y, 0))));
      grupo.add(new THREE.Line(lg, borde));
    }
    grupo.userData.malla = m1;
    return grupo;
  }
  /** Coloca un grupo de lámina: punto local (x, y) → origen + x·ejeX + y·ejeY; frente hacia `normal`. */
  colocar(g, origen, ejeX, ejeY, normal) {
    g.matrix.set(
      ejeX[0], ejeY[0], normal[0], origen[0],
      ejeX[1], ejeY[1], normal[1], origen[1],
      ejeX[2], ejeY[2], normal[2], origen[2],
      0, 0, 0, 1);
    g.matrixWorldNeedsUpdate = true;
  }

  /* ---------- eventos ---------- */

  /** Subclases: devuelve { mover(dx, dy, cx, cy), soltar() } para arrastrar algo, o null. */
  agarrar() { return null; }

  _eventos() {
    const el = this.r.domElement;
    const punteros = new Map();
    let inicio = null, agarre = null;
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      const hit = punteros.size === 1 ? this.objetoEn(e.clientX, e.clientY) : null;
      inicio = { x: e.clientX, y: e.clientY, n: punteros.size - 1, hit };
      agarre = punteros.size === 1 ? this.agarrar(e.clientX, e.clientY, hit) : null;
      if (agarre) cancelAnimationFrame(this._cam);
      el.style.cursor = "grabbing";
    });
    el.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) {
        el.style.cursor = this.objetoEn(e.clientX, e.clientY) ? "pointer" : "grab";
        return;
      }
      const prev = punteros.get(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (punteros.size >= 2) {
        agarre = null;
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (this._pell) this.zoom(this._pell / d);
        this._pell = d;
        return;
      }
      if (agarre) { agarre.mover(e.clientX - prev[0], e.clientY - prev[1], e.clientX, e.clientY); return; }
      cancelAnimationFrame(this._cam);
      this.orbita.az -= (e.clientX - prev[0]) * 0.006;
      this.orbita.el = Math.max(-0.2, Math.min(1.45, this.orbita.el + (e.clientY - prev[1]) * 0.005));
      this.dibujar();
    });
    const fin = (e) => {
      if (inicio && !inicio.n && inicio.hit && this.onElegir && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) this.onElegir(inicio.hit.hecho);
      if (agarre && agarre.soltar) agarre.soltar();
      punteros.delete(e.pointerId); this._pell = 0;
      if (!punteros.size) { el.style.cursor = "grab"; agarre = null; inicio = null; }
    };
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  zoom(f) { this.orbita.dist = Math.max(120, Math.min(2000, this.orbita.dist * f)); this.dibujar(); }

  rayo(cx, cy) {
    const r = this.r.domElement.getBoundingClientRect();
    this._ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.cam);
    return this._ray;
  }
  /** Objeto elegible bajo el puntero: { hecho, objeto, punto } o null. */
  objetoEn(cx, cy) {
    const vis = this.elegibles.filter(o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; });
    if (!vis.length) return null;
    const h = this.rayo(cx, cy).intersectObjects(vis, false)[0];
    return h ? { hecho: h.object.userData.hecho, objeto: h.object, punto: h.point } : null;
  }

  /** Lleva la cámara (animada) a mirar `objetivo` (Vector3 de Three) desde `dist`. */
  enfocar(objetivo, dist, az = this.orbita.az, el = this.orbita.el, ms = 650) {
    cancelAnimationFrame(this._cam);
    const o = this.orbita, a = { x: o.objetivo.clone(), d: o.dist, az: o.az, el: o.el };
    let daz = az - a.az; while (daz > Math.PI) daz -= 2 * Math.PI; while (daz < -Math.PI) daz += 2 * Math.PI;
    const t0 = performance.now();
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / ms), k = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      o.objetivo.lerpVectors(a.x, objetivo, k);
      o.dist = a.d + (dist - a.d) * k; o.az = a.az + daz * k; o.el = a.el + (el - a.el) * k;
      this._render();
      if (u < 1) this._cam = requestAnimationFrame(paso);
    };
    this._cam = requestAnimationFrame(paso);
  }

  _tamano() {
    const w = Math.max(10, this.cont.clientWidth), h = Math.max(10, this.cont.clientHeight);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.dibujar();
  }

  dibujar() {
    if (this._pendiente) return;
    this._pendiente = requestAnimationFrame(() => { this._pendiente = 0; this._render(); });
  }
  _render() {
    const o = this.orbita;
    this.cam.up.set(0, 1, 0);
    this.cam.position.set(
      o.objetivo.x + o.dist * Math.cos(o.el) * Math.sin(o.az),
      o.objetivo.y + o.dist * Math.sin(o.el),
      o.objetivo.z + o.dist * Math.cos(o.el) * Math.cos(o.az));
    this.cam.lookAt(o.objetivo);
    this.r.render(this.escena, this.cam);
  }

  /** Lienzo con la vista actual (miniaturas y hoja de instrucciones). */
  lienzo(ancho = 360, alto = Math.round(ancho * 0.66)) {
    this._render();
    const src = this.r.domElement;
    const c = document.createElement("canvas");
    c.width = ancho; c.height = alto;
    const ctx = c.getContext("2d");
    const esc = Math.max(c.width / src.width, c.height / src.height);
    const w = src.width * esc, h = src.height * esc;
    ctx.drawImage(src, (c.width - w) / 2, (c.height - h) / 2, w, h);
    return c;
  }

  destruir() {
    cancelAnimationFrame(this._pendiente);
    cancelAnimationFrame(this._cam);
    this._ro.disconnect();
    this._limpiar();
    this.r.dispose();
    this.r.domElement.remove();
  }
}
