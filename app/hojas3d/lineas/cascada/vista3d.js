// vista3d.js — «Cascada del tiempo» en 3D.
//
// Un solo control: u (cuánto se ha halado la lengüeta, 0 … recorrido). Se
// guarda en `apertura` para usar el panel 3D común. Todo sale de ficha() y
// puntoTira(). Mundo de la especificación = Three.js, así que `mundo` no
// cambia ejes. Capas Z de la especificación: base 0, tira de atrás 0,15, banda
// 0,4, tira de adelante 0,45, fichas desde 0,6 (0,3 por ficha).

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { ficha, lengueta, siguienteU, FICHA, ANCHO, BANDA, DETRAS, LENGUETA_W } from "./geometria.js?v=20261218";

const PAPEL = 0xfbf8f2;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const suma = (...vs) => [0, 1, 2].map(i => vs.reduce((s, v) => s + v[i], 0));
const por = (v, k) => v.map(x => x * k);

export class VistaCascada extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0.3, el: 0.16, dist: 600, objetivo: new THREE.Vector3(0, 92, 0) }, ...opc });
    this.mundo.matrix.identity();
    this.apertura = 0; this.armado = 1;
    this.onCambio = null;
    if (opc.interactivo !== false) {
      this.capa = document.createElement("div");
      this.capa.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;";
      cont.appendChild(this.capa);
    }
  }

  /** Lámina de un lienzo w × h (x a la derecha, y hacia abajo). */
  _lam(w, h, o) {
    const pts = (o.pts || [[0, 0], [w, 0], [w, h], [0, h]]).map(([x, y]) => [x, -y]);
    const g = this.lamina(pts, { frente: o.frente, reverso: o.reverso, uv: { x0: 0, y0: -h, w, h }, borde: o.borde });
    this.g.add(g);
    return g;
  }
  /** Cuadrilátero que cambia de largo (la tira): posiciones y uv se escriben en cada cuadro. */
  _cuad(mat) {
    const g = this._geo(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(8), 2));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const m = new THREE.Mesh(g, mat);
    m.matrixAutoUpdate = false; m.frustumCulled = false;
    this.g.add(m);
    return m;
  }
  /** x0..x1, de yArriba a yAbajo, en z; v0..v1 = fracción del lienzo (0 arriba). */
  _ponCuad(m, x0, x1, yA, yB, z, v0, v1) {
    const g = m.geometry, p = g.attributes.position, uv = g.attributes.uv;
    p.setXYZ(0, x0, yA, z); p.setXYZ(1, x1, yA, z); p.setXYZ(2, x1, yB, z); p.setXYZ(3, x0, yB, z);
    uv.setXY(0, 0, 1 - v0); uv.setXY(1, 1, 1 - v0); uv.setXY(2, 1, 1 - v1); uv.setXY(3, 0, 1 - v1);
    p.needsUpdate = true; uv.needsUpdate = true;
    g.computeBoundingSphere();
    m.visible = yA - yB > 1e-3;
  }

  setModelo(geo, lz, colores = {}) {
    this._limpiar();
    this.geo = geo;
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.mundo.add(this.g);
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const papel = lam({ color: PAPEL, side: THREE.BackSide });
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.25 });
    this.mat = { cubierta: lam({ color: new THREE.Color(colores.cubierta || "#2f5d62"), side: THREE.BackSide }) };
    this.tex = {
      base: this._tex(lz.base), banda: this._tex(lz.banda), tira: this._tex(lz.tira), lengueta: this._tex(lz.lengueta),
      frentes: lz.frentes.map(c => this._tex(c)), reversos: lz.reversos.map(c => this._tex(c))
    };
    this.fechas = lz.fechas || [];
    this.base = this._lam(ANCHO, geo.alto, { frente: lam({ map: this.tex.base }), reverso: this.mat.cubierta, borde });
    this.banda = this._lam(ANCHO, BANDA, { frente: lam({ map: this.tex.banda }), reverso: papel, borde });
    this.tiraFrente = this._cuad(lam({ map: this.tex.tira, side: THREE.DoubleSide }));
    this.tiraAtras = this._cuad(lam({ color: PAPEL, side: THREE.DoubleSide }));
    this.leng = this._lam(LENGUETA_W, geo.yE, { frente: lam({ map: this.tex.lengueta }), reverso: papel, borde });
    this.leng.userData.malla.userData.lengueta = true; this.elegibles.push(this.leng.userData.malla);
    this.fichas = geo.hechos.map((h, i) => {
      const f = this._lam(FICHA.w, FICHA.h, { pts: h.pts, frente: lam({ map: this.tex.frentes[i] }), borde });
      const r = this._lam(FICHA.w, FICHA.h, { pts: h.pts.map(([x, v]) => [x, FICHA.h - v]), frente: lam({ map: this.tex.reversos[i] }), borde });
      f.userData.malla.userData.hecho = i; r.userData.malla.userData.hecho = i; r.userData.malla.userData.reverso = true;
      this.elegibles.push(f.userData.malla, r.userData.malla);
      return { h, f, r };
    });
    if (this.capa) {
      this.capa.innerHTML = "";
      this.chips = geo.hechos.map(() => {
        const d = document.createElement("div");
        d.style.cssText = "position:absolute;left:0;top:0;display:none;white-space:nowrap;font:700 11px Manrope,Arial,sans-serif;color:#3a2a1e;background:rgba(255,252,246,0.92);border:1px solid rgba(58,42,30,0.18);border-radius:7px;padding:1px 7px;box-shadow:0 1px 3px rgba(58,42,30,0.12);";
        this.capa.appendChild(d);
        return d;
      });
    }
    this.setApertura(this.apertura, false);
  }

  setTexturas(lz, colores = {}) {
    if (!this.geo) return;
    const pon = (t, c) => { if (t && c) { t.image = c; t.needsUpdate = true; } };
    for (const k of ["base", "banda", "tira", "lengueta"]) pon(this.tex[k], lz[k]);
    lz.frentes.forEach((c, i) => pon(this.tex.frentes[i], c));
    lz.reversos.forEach((c, i) => pon(this.tex.reversos[i], c));
    this.fechas = lz.fechas || this.fechas;
    if (colores.cubierta) this.mat.cubierta.color.set(colores.cubierta);
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  get recorrido() { return this.geo ? this.geo.recorrido : 0; }
  setApertura(u, avisar = true) { this.apertura = Math.max(0, Math.min(this.recorrido, u)); this._aplicar(avisar); }
  /** Lleva u a `fin`, animado (por defecto, a 22 mm por segundo más un arranque). */
  animarApertura(fin, ms) {
    cancelAnimationFrame(this._anim);
    const a0 = this.apertura, t0 = performance.now();
    fin = Math.max(0, Math.min(this.recorrido, fin));
    ms = ms || 350 + Math.abs(fin - a0) * 45;
    const paso = (t) => {
      const v = Math.min(1, (t - t0) / ms), k = v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2;
      this.setApertura(a0 + (fin - a0) * k);
      if (v < 1) this._anim = requestAnimationFrame(paso);
    };
    this._anim = requestAnimationFrame(paso);
  }
  siguiente() { if (this.geo) this.animarApertura(siguienteU(this.apertura, this.geo.p), 750); }
  reiniciar() { this.animarApertura(0); }
  setArmado(t) { this.armado = Math.max(0, Math.min(1, t)); this._aplicar(false); }

  _mmPorPx() { return 2 * this.orbita.dist * Math.tan(this.cam.fov * Math.PI / 360) / Math.max(1, this.cont.clientHeight); }

  agarrar(cx, cy, hit) {
    this._abajo = { hit, t: performance.now() };
    if (!hit || this.armado < 0.999) return null;
    if (hit.objeto.userData.lengueta) {
      cancelAnimationFrame(this._anim);
      let movido = 0;
      return {
        mover: (dx, dy) => { movido += Math.abs(dy) + Math.abs(dx); this.setApertura(this.apertura + dy * this._mmPorPx()); },
        soltar: () => { if (movido < 4) this.siguiente(); }
      };
    }
    return null;
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const geo = this.geo, p = geo.p, u = this.apertura;
    // Armado: base → tira y lengüeta → banda → fichas (de la más baja a la de encima), cada una desde adelante.
    const E = 4, tt = this.armado * E;
    const desde = (x) => { const v = Math.max(0, Math.min(1, x)), k = 1 - Math.pow(1 - v, 3); return { vis: v > 0, ox: [0, 0, (1 - k) * 140] }; };
    const e0 = desde(tt), e1 = desde(tt - 1), e2 = desde(tt - 2);
    this.base.visible = e0.vis;
    this.colocar(this.base, suma([-ANCHO / 2, geo.alto, 0], e0.ox), X, Y, Z);
    this.colocar(this.banda, suma([-ANCHO / 2, p.yE, 0.4], e2.ox), X, Y, Z);
    this.banda.visible = e2.vis;
    // Tira: adelante, de c = u (en el borde de la banda) a c = frente; atrás, de c = −40 a c = u.
    const L = geo.largoTira, z1 = e1.ox[2];
    this._ponCuad(this.tiraFrente, -50, 50, p.yE, p.yE - (p.frente - u), 0.45 + z1, (u + DETRAS) / L, 1);
    this._ponCuad(this.tiraAtras, -50, 50, p.yE, p.yE - DETRAS - u, 0.15 + z1, 0, (u + DETRAS) / L);
    if (!e1.vis) { this.tiraFrente.visible = false; this.tiraAtras.visible = false; }
    const lg = lengueta(u, p);
    this.colocar(this.leng, suma([-LENGUETA_W / 2, lg.arriba, 0.1], e1.ox), X, Y, Z);
    this.leng.visible = e1.vis;
    // Fichas: bisagra (0, y, z); D = dirección en que crece r; frente hacia n = (0, sen θ, cos θ).
    const N = geo.N;
    for (const F of this.fichas) {
      const k = F.h.k, f = ficha(k, u, p), t = f.theta * Math.PI / 180;
      const D = [0, -Math.cos(t), Math.sin(t)], n = [0, Math.sin(t), Math.cos(t)], b = [0, f.y, f.z];
      const ek = desde((tt - 3) * N - (N - k));
      this.colocar(F.f, suma(b, [-FICHA.w / 2, 0, 0], ek.ox), X, por(D, -1), n);
      this.colocar(F.r, suma(b, [-FICHA.w / 2, 0, 0], por(D, FICHA.h), ek.ox), X, D, por(n, -1));
      F.f.visible = F.r.visible = ek.vis;
    }
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  _render() {
    super._render();
    if (!this.chips || !this.geo) return;
    const p = this.geo.p, u = this.apertura, w = this.cont.clientWidth, h = this.cont.clientHeight;
    const listo = this.armado >= 0.999;
    let arriba = 0;
    for (let k = 1; k <= p.N; k++) if (ficha(k, u, p).theta === 0) { arriba = k; break; }
    const v = new THREE.Vector3();
    this.fichas.forEach((F, i) => {
      const c = this.chips[i], k = F.h.k, f = ficha(k, u, p);
      if (!listo || !arriba || k <= arriba || f.theta !== 0) { c.style.display = "none"; return; }
      v.set(FICHA.w / 2 + 3, f.y - FICHA.h + 5, f.z).project(this.cam);
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      if (v.z > 1 || x < 0 || x > w - 20 || y < 0 || y > h) { c.style.display = "none"; return; }
      c.textContent = this.fechas[i] || "Ficha " + k;
      c.style.display = "block";
      c.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px) translateY(-50%)";
    });
  }

  /** Vista general, el frente de la ficha i (la cascada llega hasta ella) o su reverso si se tocó caída. */
  enfocarHecho(i) {
    const p = this.geo && this.geo.p;
    if (i == null || !p || !this.fichas || !this.fichas[i]) { this.enfocar(new THREE.Vector3(0, 92, 0), 600, 0.3, 0.16); return; }
    const ab = this._abajo; this._abajo = null;
    const caida = ficha(i + 1, this.apertura, p).theta >= 179.99;
    if (caida && ab && ab.hit && ab.hit.objeto.userData.reverso && ab.hit.hecho === i && performance.now() - ab.t < 4000) {
      this.enfocar(new THREE.Vector3(0, p.yE + FICHA.h / 2, 2), 300, 0, 0.05);
      return;
    }
    const meta = 10 * i;
    if (Math.abs(this.apertura - meta) > 0.01) this.animarApertura(meta);
    this.enfocar(new THREE.Vector3(0, p.yE - FICHA.h / 2, 3), 300, 0, 0.05);
  }

  destruir() { cancelAnimationFrame(this._anim); if (this.capa) this.capa.remove(); super.destruir(); }
}
