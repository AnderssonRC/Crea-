// vista3d.js — «Estantería del tiempo» en 3D.
//
// Un solo control: theta (3 cerrada … 180 plana). Cada tramo entre dobleces es
// una lámina plana que se coloca con mapa() (popup.js). Las coordenadas de la
// especificación ya son las de Three.js (Y arriba, Z hacia quien mira).
// Armado: llega el respaldo (o las tiras del tamaño grande) y la tarjeta,
// plana, se cierra hasta la posición de lectura: los bloques salen solos.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { ANCHO, ALTO, S, APERTURA_MIN, dirs, mapa, tramosDe } from "./geometria.js?v=20261221";

const JUNTAR = 0.4;
const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
/** Normal de un tramo: hacia adentro de la tarjeta. */
const normal = (d) => [-d[2], 0, d[0]];
const neg = (v) => v.map(x => -x);

export class VistaEstanteria extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0.12, el: 0.3, dist: 640, objetivo: new THREE.Vector3(0, 0, 50) }, ...opc });
    this.mundo.matrix.identity();
    this.apertura = 90; this.armado = 1;
    this.onCambio = null;
  }

  setModelo(geo, lz, colores = {}) {
    this._limpiar();
    const cambia = !this.geo || this.geo.laminas.length !== geo.laminas.length;
    this.geo = geo;
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.4 });
    const papel = lam({ color: 0xf6f1e7, side: THREE.BackSide });
    this.matResp = lam({ color: new THREE.Color(colores.respaldo || "#46704f"), side: THREE.DoubleSide });
    this.tex = lz.map(c => this._tex(c));
    this.tramos = []; this.resp = [];
    geo.laminas.forEach((l, j) => {
      const frente = lam({ map: this.tex[j] });
      for (const f of l.filas) tramosDe(f).forEach(([x0, x1, lado], t) => {
        if (x1 - x0 < 1e-6) return;
        const h = f.y1 - f.y0, g = this.lamina(rect(x1 - x0, h), { frente, reverso: papel, borde: f.a && (t === 1 || t === 2) ? borde : null, uv: { x0: -x0, y0: f.y1 - ALTO, w: ANCHO, h: ALTO } });
        const m = g.userData.malla, bloque = f.a > 0 && (t === 1 || t === 2);
        if (bloque) m.userData.hecho = geo.hechos.find(q => q.fila === f && q.cara === t).i;
        else m.userData.lado = x0 < S ? -1 : 1;
        this.elegibles.push(m); this.mundo.add(g);
        this.tramos.push({ g, f, j, x0, lado, bloque });
      });
      for (const lado of ["L", "R"]) { const g = this.lamina(rect(S, ALTO), { frente: this.matResp, borde }); g.userData.malla.userData.lado = lado === "L" ? -1 : 1; this.elegibles.push(g.userData.malla); this.mundo.add(g); this.resp.push({ g, j, lado }); }
    });
    if (cambia) this._general(true);
    this._aplicar(false);
  }

  setTexturas(lz, colores = {}) {
    if (!this.geo || lz.length !== this.tex.length) return;
    lz.forEach((c, j) => { this.tex[j].image = c; this.tex[j].needsUpdate = true; });
    if (colores.respaldo) this.matResp.color.set(colores.respaldo);
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  setApertura(a, avisar = true) { this.apertura = Math.max(APERTURA_MIN, Math.min(180, a)); this._aplicar(avisar); }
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
  setArmado(t) { this.armado = Math.max(0, Math.min(1, t)); this._aplicar(false); }

  agarrar(cx, cy, hit) {
    const l = hit && hit.objeto.userData.lado;
    if (!l || this.armado < 0.999) return null;
    cancelAnimationFrame(this._anim);
    return { mover: (dx) => this.setApertura(this.apertura + dx * l * 0.45) };
  }

  _y(j) { return ALTO * (this.geo.laminas.length - 1) / 2 - ALTO * j; }
  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const a = this.armado, u = Math.max(0, Math.min(1, (a - JUNTAR) / (1 - JUNTAR))), k = u * u * (3 - 2 * u), j0 = 1 - Math.pow(1 - Math.min(1, a / JUNTAR), 3);
    const th = 180 + (this.apertura - 180) * k, { eL, eR } = dirs(th), grande = this.geo.grande;
    for (const t of this.tramos) {
      const p = mapa(t.f, t.x0, t.f.y1, th), ej = t.lado === "L" ? neg(eL) : eR;
      const dz = grande && t.bloque ? (1 - j0) * 140 : 0;
      this.colocar(t.g, [p[0], p[1] + this._y(t.j), p[2] + dz], ej, [0, 1, 0], normal(ej));
    }
    for (const r of this.resp) {
      const ej = r.lado === "L" ? neg(eL) : eR, n = normal(ej), o = r.lado === "L" ? eL.map(v => v * S) : [0, 0, 0], e = 0.8;
      r.g.visible = grande || a > 0;
      this.colocar(r.g, [o[0] - n[0] * e, this._y(r.j) - ALTO / 2, o[2] - n[2] * e - (grande ? 0 : (1 - j0) * 160)], ej, [0, 1, 0], n);
    }
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /* ---------- cámara ---------- */

  _dist() { const L = this.geo.laminas.length; return Math.max(ALTO * L * 2.7, 640 / Math.min(1.3, Math.max(0.5, this.cam.aspect)) * 1.1); }
  _general(ya) {
    const p = new THREE.Vector3(0, 0, 45);
    if (ya) { this.orbita.dist = this._dist(); this.orbita.objetivo.copy(p); return; }
    this.enfocar(p, this._dist(), 0.12, 0.3);
  }
  enfocarHecho(i) {
    if (!this.geo) return;
    const h = i == null ? null : this.geo.hechos[i];
    if (!h) { this._general(false); return; }
    if (this.apertura < 60 || this.apertura > 150) this.animarApertura(100, 900);
    const th = this.apertura < 60 || this.apertura > 150 ? 100 : this.apertura, r = h.panel, p = mapa(h.fila, r.x + r.w / 2, r.y + r.h / 2, th);
    const { eL, eR } = dirs(th), n = normal(h.cara === 1 ? eR : neg(eL));
    this.enfocar(new THREE.Vector3(p[0], p[1] + this._y(h.lamina), p[2]), 150 + 2.2 * Math.max(r.w * 0.8, r.h), Math.atan2(n[0], n[2]), 0.12);
  }

  destruir() { cancelAnimationFrame(this._anim); super.destruir(); }
}
