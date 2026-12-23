// vista3d.js — «Mapa del tiempo» en 3D.
//
// Un solo control: phi (apertura de la carpeta, 2…180). Los seis paneles de
// la hoja se colocan con las matrices exactas de poses(phi); la tapa de arriba
// gira 180° − phi sobre el lomo. La carpeta queda sobre la mesa:
// Three.js (x3, y3, z3) = (X, Z, −Y). Todo el mapa es una sola textura (la
// carpeta abierta y plana); cada panel toma su parte con coordenadas uv.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { PAN, V, DIAG, TAPA, CAPA, PHI_MIN, PHI_MAX, poses, tapaArriba, mul, aplicar, aCarpeta, aHoja } from "./geometria.js?v=20261218";
import { cajaDe } from "../comun/formas.js?v=20261218";

const PAPEL = 0xfbf8f2;
const HECHO_DE = { A1: 0, A3: 1, B1: 2, B3: 3 };
const Tz = (z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, z, 0, 0, 0, 1];
const ID = Tz(0);
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const a3 = (p) => new THREE.Vector3(p[0], p[2], -p[1]);   // carpeta → Three.js

export class VistaMapa extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0, el: 0.95, dist: 720, objetivo: new THREE.Vector3(0, 0, 0) }, ...opc });
    this.mundo.matrix.set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
    this.apertura = 180; this.armado = 1;
    this.onCambio = null;
  }

  setModelo(geo, lz, colores = {}) {
    this._limpiar();
    this.geo = geo;
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.mundo.add(this.g);
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.3 });
    const ct = new THREE.Color(colores.tapas || "#2f5d62");
    this.mat = { tapas: lam({ color: ct, side: THREE.DoubleSide }), lomo: lam({ color: ct.clone().multiplyScalar(0.72), side: THREE.DoubleSide }) };
    this.tex = this._tex(lz.mapa);
    const frente = lam({ map: this.tex }), papel = lam({ color: PAPEL, side: THREE.BackSide });
    this.paneles = {};
    for (const id of Object.keys(PAN)) {
      const g = this.lamina(PAN[id].map(k => V[k]), { frente, reverso: papel, borde });
      const m = g.userData.malla, pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) { const [X, Y] = aCarpeta([pos.getX(i), pos.getY(i)]); uv.setXY(i, (X + DIAG) / (2 * DIAG), (Y + DIAG) / (2 * DIAG)); }
      uv.needsUpdate = true;
      if (id in HECHO_DE) m.userData.hecho = HECHO_DE[id];
      if (id === "Q0") m.userData.arriba = true;
      this.elegibles.push(m);
      this.g.add(g);
      this.paneles[id] = g;
    }
    const x = TAPA.largo / 2, y = TAPA.ancho;
    this.tapaAbajo = this.lamina(rect(-x, -y, x, 0), { frente: this.mat.tapas, borde });
    this.tapaArriba = this.lamina(rect(-x, 0, x, y), { frente: this.mat.tapas, borde });
    this.tapaArriba.userData.malla.userData.arriba = true;
    this.elegibles.push(this.tapaArriba.userData.malla);
    this.lomos = [this.lamina(rect(-x, -15, x, 0), { frente: this.mat.lomo }), this.lamina(rect(-x, 0, x, 15), { frente: this.mat.lomo })];
    for (const t of [this.tapaAbajo, this.tapaArriba, ...this.lomos]) this.g.add(t);
    this._aplicar(false);
  }

  setTexturas(lz, colores = {}) {
    if (!this.geo) return;
    this.tex.image = lz.mapa; this.tex.needsUpdate = true;
    if (colores.tapas) { this.mat.tapas.color.set(colores.tapas); this.mat.lomo.color.set(colores.tapas).multiplyScalar(0.72); }
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  setApertura(a, avisar = true) { this.apertura = Math.max(PHI_MIN, Math.min(PHI_MAX, a)); this._aplicar(avisar); }
  animarApertura(fin, ms = 1400) {
    cancelAnimationFrame(this._anim);
    const a0 = this.apertura, t0 = performance.now();
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / ms), k = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.setApertura(a0 + (fin - a0) * k);
      if (u < 1) this._anim = requestAnimationFrame(paso);
    };
    this._anim = requestAnimationFrame(paso);
  }
  /** Botón «Abrir»: de cerrada a plana. */
  abrir() { this.setApertura(PHI_MIN); this.animarApertura(PHI_MAX, 2600); }
  setArmado(t) { this.armado = Math.max(0, Math.min(1, t)); this._aplicar(false); }

  agarrar(cx, cy, hit) {
    if (!hit || this.armado < 0.999 || !hit.objeto.userData.arriba) return null;
    cancelAnimationFrame(this._anim);
    return { mover: (dx, dy) => this.setApertura(this.apertura - dy * 0.45) };
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const phi = this.apertura, T = poses(phi);
    // Armado: primero las tapas (suben desde la mesa), luego la hoja (baja desde arriba).
    const tt = this.armado * 2;
    const etapa = (j, d) => { const u = Math.max(0, Math.min(1, tt - j)), k = 1 - Math.pow(1 - u, 3); return { vis: u > 0, dz: (1 - k) * d }; };
    const e0 = etapa(0, -70), e1 = etapa(1, 170);
    const pon = (g, M, e) => { g.visible = e.vis; g.matrix.set(...mul(Tz(e.dz), M)); g.matrixWorldNeedsUpdate = true; };
    pon(this.tapaAbajo, Tz(-CAPA), e0);
    pon(this.tapaArriba, mul(tapaArriba(phi), Tz(-CAPA)), e0);
    pon(this.lomos[0], Tz(-2 * CAPA), e0);
    pon(this.lomos[1], mul(tapaArriba(phi), Tz(-2 * CAPA)), e0);
    for (const id of Object.keys(PAN)) pon(this.paneles[id], T[id] || ID, e1);
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /** Acerca la cámara a la nota del hecho i (abre la carpeta si hace falta), o vuelve a la vista general. */
  enfocarHecho(i) {
    if (i == null || !this.geo || !this.geo.hechos[i]) { this.enfocar(new THREE.Vector3(0, 0, 0), 720, 0, 0.95); return; }
    // Cerrada o casi: se abre del todo mientras la cámara ya va hacia la nota (con la pose final).
    if (this.apertura < 170) { this.animarApertura(PHI_MAX, 900); this._foco(i, PHI_MAX); return; }
    this._foco(i, this.apertura);
  }
  _foco(i, phi) {
    if (!this.geo) return;
    const h = this.geo.hechos[i], n = h.nota, c = cajaDe(n.pts.concat(n.circulo || []));
    const [x, y] = aHoja([(c.x0 + c.x1) / 2, -(c.y0 + c.y1) / 2]);
    const M = poses(phi)[h.panel], p = a3(aplicar(M, x, y)), nn = a3([M[2], M[6], M[10]]);
    const az = Math.hypot(nn.x, nn.z) < 0.05 ? 0 : Math.atan2(nn.x, nn.z);   // mapa plano: de frente, derecho
    this.enfocar(p, 300, az,Math.max(-0.2, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, nn.y))))));
  }

  destruir() { cancelAnimationFrame(this._anim); super.destruir(); }
}
