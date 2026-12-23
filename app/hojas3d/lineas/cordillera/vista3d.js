// vista3d.js — «Cordillera del tiempo» en 3D.
//
// Todo depende de la apertura (8 … 180; vista inicial 130). Cada cuadro se
// recalcula con pose(): caras rígidas de las tres tiendas y marco de cada
// tarjeta. Vista de exhibición: el grupo gira sobre X para que la mitad
// delantera quede en la mesa; la de atrás se levanta.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { pose, caras, marcoTarjeta, MITAD, TARJ, ORDEN_U, ESP, AP_MIN, AP_INICIAL } from "./geometria.js?v=20261218";
import { PORTADA, LOMO } from "./arte.js?v=20261218";

const PAPEL = 0xfbf8f2;
const suma = (...vs) => [0, 1, 2].map(i => vs.reduce((s, v) => s + v[i], 0));
const por = (v, k) => v.map(x => x * k);
const X = [1, 0, 0];

export class VistaCordillera extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0.3, el: 0.5, dist: 600, objetivo: new THREE.Vector3(0, 40, 10) }, ...opc });
    this.apertura = AP_INICIAL;
    this.armado = 1;
    this.onCambio = null;
  }

  _lamLienzo(w, h, { frente, reverso, uv = true, contorno = null, borde = null }) {
    const base = contorno || [[0, 0], [w, 0], [w, h], [0, h]];
    const g = this.lamina(base.map(([x, y]) => [x, -y]), { frente, reverso, uv: uv ? { x0: 0, y0: -h, w, h } : null, borde });
    this.g.add(g);
    return g;
  }
  _colocarLienzo(g, p00, dirX, dirAbajo, normal) { this.colocar(g, p00, dirX, por(dirAbajo, -1), normal); }

  setModelo(geo, lienzos, colores = {}) {
    this._limpiar();
    this.geo = geo;
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false;
    this.mundo.add(this.g);
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const papel = lam({ color: PAPEL, side: THREE.BackSide });
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.3 });
    this.matCub = lam({ color: new THREE.Color(colores.cubierta || "#3d5a6c"), side: THREE.FrontSide });
    this.texB1 = this._tex(lienzos.b1); this.texB2 = this._tex(lienzos.b2); this.texPortada = this._tex(lienzos.portada);
    this.b1 = this._lamLienzo(MITAD.w, MITAD.h, { frente: lam({ map: this.texB1 }), reverso: this.matCub, borde });
    this.b2 = this._lamLienzo(MITAD.w, MITAD.h, { frente: lam({ map: this.texB2 }), reverso: this.matCub, borde });
    this.b2.userData.malla.userData.mitad = "B2"; this.b2.children[1].userData.mitad = "B2";
    this.elegibles.push(this.b2.userData.malla, this.b2.children[1]);
    this.portada = this._lamLienzo(PORTADA.w, PORTADA.h, { frente: lam({ map: this.texPortada }), reverso: papel });
    this.portada.userData.malla.userData.mitad = "B2"; this.elegibles.push(this.portada.userData.malla);
    this.lomos = [0, 1].map(() => this._lamLienzo(MITAD.w, LOMO.h / 2, { frente: this.matCub, uv: false }));
    // Tiendas: una malla por tienda con sus 10 triángulos (posiciones por cuadro).
    this.tiendas = {};
    for (const id of ORDEN_U) {
      const g = this._geo(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(30 * 3), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(30 * 3), 3));
      const m = new THREE.Mesh(g, lam({ color: new THREE.Color((colores.tiendas || {})[id] || "#7aa6a1"), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      const lg = this._geo(new THREE.BufferGeometry());
      lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
      const l = new THREE.LineSegments(lg, borde);
      this.g.add(m, l);
      this.tiendas[id] = { m, l };
    }
    // Tarjetas.
    this.texTarjetas = [];
    this.tarjetas = geo.hechos.map((h, i) => {
      const t = this._tex(lienzos.tarjetas[i]);
      this.texTarjetas[i] = t;
      const g = this._lamLienzo(TARJ.w, TARJ.h, { frente: lam({ map: t, side: THREE.FrontSide }), reverso: papel, contorno: h.contorno, borde });
      g.userData.malla.userData.hecho = i; this.elegibles.push(g.userData.malla);
      return { h, g };
    });
    this._aplicar(false);
  }

  setTexturas(lienzos, colores = {}) {
    if (!this.geo) return;
    const pon = (t, c) => { if (t && c) { t.image = c; t.needsUpdate = true; } };
    pon(this.texB1, lienzos.b1); pon(this.texB2, lienzos.b2); pon(this.texPortada, lienzos.portada);
    (lienzos.tarjetas || []).forEach((c, i) => pon(this.texTarjetas[i], c));
    if (colores.tiendas) for (const id of ORDEN_U) this.tiendas[id].m.material.color.set(colores.tiendas[id]);
    if (colores.cubierta) this.matCub.color.set(colores.cubierta);
    this.dibujar();
  }

  setApertura(a, avisar = true) { this.apertura = Math.max(AP_MIN, Math.min(180, a)); this._aplicar(avisar); }
  animarApertura(fin, ms = 900) {
    cancelAnimationFrame(this._anim);
    const a0 = this.apertura, t0 = performance.now();
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / ms), k = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.setApertura(a0 + (fin - a0) * k);
      if (u < 1) this._anim = requestAnimationFrame(paso);
    };
    this._anim = requestAnimationFrame(paso);
  }
  setArmado(t) { this.armado = Math.max(0, Math.min(1, t)); this._aplicar(false); }

  agarrar(cx, cy, hit) {
    if (!hit || hit.objeto.userData.mitad !== "B2" || this.armado < 0.999) return null;
    cancelAnimationFrame(this._anim);
    return { mover: (dx, dy) => this.setApertura(this.apertura + dy * 0.45) };
  }

  _exhibicion(ap) {
    const t = ap * Math.PI / 360, f = [0, Math.sin(t), Math.cos(t)];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...f), new THREE.Vector3(0, 1, 0));
    return new THREE.Matrix4().makeRotationFromQuaternion(q);
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const ap = this.apertura, Pz = pose(ap), { f, b, t } = Pz;
    this.g.matrix.copy(this._exhibicion(ap)); this.g.matrixWorldNeedsUpdate = true;
    const nf = [0, -Math.cos(t), Math.sin(t)], nb = [0, Math.cos(t), Math.sin(t)];
    // Armado: mitades; luego T, M y D (con sus tarjetas) bajan una a una.
    const M = 4, tt = this.armado * M;
    const bajada = (j) => { const u = Math.max(0, Math.min(1, tt - j)); return { vis: u > 0, alto: Math.pow(1 - u, 3) * 150 }; };
    const b0 = bajada(0), up0 = [0, 0, b0.alto];
    for (const x of [this.b1, this.b2, this.portada, ...this.lomos]) x.visible = b0.vis;
    this._colocarLienzo(this.b1, suma(up0, por(X, -100), f), X, f, nf);
    this._colocarLienzo(this.b2, suma(up0, por(X, -100), por(b, MITAD.h + 1)), X, por(b, -1), nb);
    this._colocarLienzo(this.portada, suma(up0, por(X, -PORTADA.w / 2), por(b, LOMO.h / 2 + 1), por(nb, -ESP)), X, b, por(nb, -1));
    this._colocarLienzo(this.lomos[0], suma(up0, por(X, -100), por(nf, -ESP)), X, f, por(nf, -1));
    this._colocarLienzo(this.lomos[1], suma(up0, por(X, -100), por(nb, -ESP)), X, b, por(nb, -1));
    ORDEN_U.forEach((id, j) => {
      const bj = bajada(1 + j), up = [0, 0, bj.alto];
      const { m, l } = this.tiendas[id];
      m.visible = l.visible = bj.vis;
      const C = caras(Pz, id), pos = m.geometry.attributes.position, lin = l.geometry.attributes.position;
      let k = 0, kl = 0;
      const tri = (a, c, d) => { for (const p of [a, c, d]) { const q = suma(p, up); pos.setXYZ(k++, q[0], q[1], q[2]); } };
      const seg = (a, c) => { for (const p of [a, c]) { const q = suma(p, up); lin.setXYZ(kl++, q[0], q[1], q[2]); } };
      for (const n of ["frente", "atras"]) { const p = C[n]; tri(p[0], p[1], p[2]); tri(p[0], p[2], p[3]); tri(p[0], p[3], p[4]); for (let i = 0; i < 5; i++) seg(p[i], p[(i + 1) % 5]); }
      for (const n of ["tri_atras_der", "tri_atras_izq", "tri_frente_der", "tri_frente_izq"]) { const p = C[n]; tri(p[0], p[1], p[2]); seg(p[0], p[1]); seg(p[1], p[2]); }
      pos.needsUpdate = true; lin.needsUpdate = true;
      m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); l.geometry.computeBoundingSphere();
      for (const tj of this.tarjetas) {
        if (tj.h.id !== id) continue;
        tj.g.visible = bj.vis;
        const mc = marcoTarjeta(Pz, id, tj.h.lugar, 0.35 + (tj.h.lugar === "centro" ? 0 : 0.1));
        this._colocarLienzo(tj.g, suma(mc.origen, por(mc.arriba, TARJ.h), up), mc.ejeX, por(mc.arriba, -1), mc.normal);
      }
    });
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /** Acerca la cámara a la tarjeta del hecho i (o vuelve a la vista general). */
  enfocarHecho(i) {
    if (i == null || !this.tarjetas[i]) { this.enfocar(new THREE.Vector3(0, 40, 10), 600, 0.3, 0.5); return; }
    const h = this.tarjetas[i].h, mc = marcoTarjeta(pose(this.apertura), h.id, h.lugar);
    const centro = suma(mc.origen, por(mc.ejeX, TARJ.w / 2), por(mc.arriba, TARJ.h / 2));
    const M = this._exhibicion(this.apertura);
    const v = new THREE.Vector3(...centro).applyMatrix4(M), n = new THREE.Vector3(...mc.normal).transformDirection(M);
    const n3 = new THREE.Vector3(n.x, n.z, n.y);
    this.enfocar(new THREE.Vector3(v.x, v.z, v.y), 230, Math.atan2(n3.x, n3.z), Math.max(0.08, Math.min(0.9, Math.asin(Math.max(-1, Math.min(1, n3.y))) + 0.1)));
  }
}
