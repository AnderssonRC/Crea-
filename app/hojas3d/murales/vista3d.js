// vista3d.js — el mural en la pared (Three.js): las hojas llegan sueltas y se
// unen en orden. «armado» va de 0 (sueltas) a 1 (mural completo). Una silueta de
// estudiante de 1,40 m da la escala real.

import * as THREE from "../../../vendor/three.module.min.js";

const ALTO_CENTRO = 125, PERSONA = 140;
const suave = (t) => t * t * (3 - 2 * t);
function azar(a) { return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

export class VistaMural {
  constructor(cont) {
    this.cont = cont;
    this.r = new THREE.WebGLRenderer({ antialias: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setClearColor(0xf1e9de, 1);
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    cont.appendChild(this.r.domElement);
    this.escena = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 5, 6000);
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0xe6d8c6, 2.1));
    const sol = new THREE.DirectionalLight(0xffffff, 1.1); sol.position.set(-120, 260, 300); this.escena.add(sol);
    const plano = (w, h, color) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color }));
    const pared = plano(6000, 3000, 0xf3e6d2); pared.position.set(0, 1500, -1.5); this.escena.add(pared);
    const piso = plano(6000, 3000, 0xc79a6b); piso.rotation.x = -Math.PI / 2; piso.position.z = 1498; this.escena.add(piso);
    const guarda = plano(6000, 9, 0xffffff); guarda.position.set(0, 4.5, -1); this.escena.add(guarda);
    this.persona = this._persona(); this.escena.add(this.persona);
    this.raiz = new THREE.Group(); this.escena.add(this.raiz);
    this.o = { az: 0.28, el: 0.05, dist: 300, obj: new THREE.Vector3(0, ALTO_CENTRO, 0) };
    this.armado = 1; this.partes = []; this.recursos = []; this.tex = null;
    this._eventos();
    this._ro = new ResizeObserver(() => this._tamano()); this._ro.observe(cont); this._tamano();
  }

  _persona() {
    const s = new THREE.Shape(), g = new THREE.Group(), h = PERSONA;
    s.moveTo(-h * 0.075, 0); s.lineTo(-h * 0.085, h * 0.42); s.lineTo(-h * 0.125, h * 0.42); s.quadraticCurveTo(-h * 0.145, h * 0.76, -h * 0.085, h * 0.79); s.lineTo(-h * 0.03, h * 0.81); s.lineTo(-h * 0.03, h * 0.88); s.lineTo(h * 0.03, h * 0.88); s.lineTo(h * 0.03, h * 0.81);
    s.lineTo(h * 0.085, h * 0.79); s.quadraticCurveTo(h * 0.145, h * 0.76, h * 0.125, h * 0.42); s.lineTo(h * 0.085, h * 0.42); s.lineTo(h * 0.075, 0); s.lineTo(h * 0.015, 0); s.lineTo(0, h * 0.4); s.lineTo(-h * 0.015, 0); s.closePath();
    const m = new THREE.MeshLambertMaterial({ color: 0xcdb497, side: THREE.DoubleSide });
    const cab = new THREE.Mesh(new THREE.CircleGeometry(h * 0.077, 32), m); cab.position.y = h * 0.921;
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 16), m), cab); g.position.z = 1;
    return g;
  }

  _eventos() {
    const el = this.r.domElement, P = new Map(); let pell = 0;
    el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); el.style.cursor = "grabbing"; });
    el.addEventListener("pointermove", (e) => {
      const a = P.get(e.pointerId); if (!a) return;
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size > 1) { const [p, q] = [...P.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pell) this.zoom(pell / d); pell = d; return; }
      this.o.az = Math.max(-1.35, Math.min(1.35, this.o.az - (e.clientX - a[0]) * 0.006));
      this.o.el = Math.max(-0.1, Math.min(0.9, this.o.el + (e.clientY - a[1]) * 0.005));
      this.dibujar();
    });
    const fin = (e) => { P.delete(e.pointerId); pell = 0; if (!P.size) el.style.cursor = "grab"; };
    el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }
  zoom(f) { this.o.dist = Math.max(40, Math.min(2500, this.o.dist * f)); this.dibujar(); }

  _tamano() {
    const w = Math.max(10, this.cont.clientWidth), h = Math.max(10, this.cont.clientHeight);
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (this.geo) this._encuadrar();
    this.dibujar();
  }
  _limpiar() { this.raiz.clear(); this.recursos.forEach(r => r.dispose()); this.recursos = []; this.partes = []; }

  setMural(geo, lienzo) {
    this._limpiar(); this.geo = geo;
    const g2 = (r) => { this.recursos.push(r); return r; }, { W, H } = geo, N = geo.partes.length, rnd = azar(91);
    const tex = g2(new THREE.CanvasTexture(lienzo)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; this.tex = tex;
    const frente = g2(new THREE.MeshBasicMaterial({ map: tex })), rev = g2(new THREE.MeshLambertMaterial({ color: 0xfbf8f2, side: THREE.BackSide }));
    const borde = g2(new THREE.LineBasicMaterial({ color: 0x5a4636, transparent: true, opacity: 0.3 }));
    const cy = Math.max(ALTO_CENTRO, H / 2 + 25);
    for (const p of geo.partes) {
      const cx0 = p.cx, cy0 = p.cy;
      const g = g2(new THREE.ShapeGeometry(new THREE.Shape(p.poly.map(([x, y]) => new THREE.Vector2(x - cx0, cy0 - y)))));
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + cx0) / W, 1 - (cy0 - pos.getY(i)) / H);
      const lg = g2(new THREE.BufferGeometry()); lg.setAttribute("position", new THREE.Float32BufferAttribute(p.poly.flatMap(([x, y]) => [x - cx0, cy0 - y, 0.02]), 3));
      const gr = new THREE.Group(); gr.add(new THREE.Mesh(g, frente), new THREE.Mesh(g, rev), new THREE.LineLoop(lg, borde));
      this.raiz.add(gr);
      const fin = new THREE.Vector3(cx0 - W / 2, cy + H / 2 - cy0, p.i * 0.05);
      this.partes.push({ gr, fin, ini: new THREE.Vector3(fin.x * 1.32 + (rnd() - 0.5) * 8, cy + (fin.y - cy) * 1.2 - 12 + (rnd() - 0.5) * 8, 32 + rnd() * 30), r: [(rnd() - 0.6) * 0.7, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.5], orden: p.i / N });
    }
    this.persona.position.x = W / 2 + 32; this.o.obj.set(0, cy, 0);
    this._encuadrar(); this.setArmado(this.armado);
  }
  setTextura(lienzo) { if (!this.tex) return; this.tex.dispose(); this.tex.image = lienzo; this.tex.needsUpdate = true; this.dibujar(); }
  setPersona(v) { this.persona.visible = v; this._encuadrar(); this.dibujar(); }

  _encuadrar() {
    const { W, H } = this.geo || { W: 80, H: 50 }, per = this.persona.visible, t = Math.tan((16 * Math.PI) / 180), cy = Math.max(ALTO_CENTRO, H / 2 + 25);
    const arriba = Math.max(cy + H / 2, per ? PERSONA : 0), abajo = cy - H / 2 - (per ? 22 : 8), w = W + (per ? 60 : 0);
    this.o.obj.set(per ? 26 : 0, (arriba + abajo) / 2, 0);
    this.o.dist = Math.max((arriba - abajo) / 2 / t, w / 2 / t / this.cam.aspect) * 1.22;
  }

  setArmado(t) {
    this.armado = t;
    for (const p of this.partes) {
      const f = suave(Math.max(0, Math.min(1, (t - p.orden * 0.72) / 0.28)));
      p.gr.position.lerpVectors(p.ini, p.fin, f);
      p.gr.rotation.set(p.r[0] * (1 - f), p.r[1] * (1 - f), p.r[2] * (1 - f));
    }
    this.dibujar();
  }
  dibujar() {
    if (this._p) return;
    this._p = requestAnimationFrame(() => {
      this._p = 0; const o = this.o;
      this.cam.position.set(o.obj.x + o.dist * Math.cos(o.el) * Math.sin(o.az), Math.max(3, o.obj.y + o.dist * Math.sin(o.el)), o.obj.z + o.dist * Math.cos(o.el) * Math.cos(o.az));
      this.cam.lookAt(o.obj); this.r.render(this.escena, this.cam);
    });
  }
  destruir() { cancelAnimationFrame(this._p); this._ro.disconnect(); this._limpiar(); this.r.dispose(); this.r.domElement.remove(); }
}
