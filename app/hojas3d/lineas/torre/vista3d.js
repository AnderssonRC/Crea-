// vista3d.js — «Torre del tiempo» en 3D.
//
// Un solo control: apertura (0 cerrada … 180 abierta). Cada cuadro se
// recalcula todo con pose() de la especificación; los paneles no se deforman,
// solo cambian los ángulos. Vista de exhibición: el grupo gira sobre y para
// que la página derecha quede apoyada en la mesa (la izquierda se levanta).
// Capas separadas 0,25 mm para que no parpadeen al cerrar.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { D, ESP, pose, pagina } from "./geometria.js?v=20261218";
import { FORRO, PORTADA, TAPA, LOMO } from "./arte.js?v=20261218";

const PAPEL = 0xfbf8f2;
const suma = (...vs) => [0, 1, 2].map(i => vs.reduce((s, v) => s + v[i], 0));
const por = (v, k) => v.map(x => x * k);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => { const m = Math.hypot(...v) || 1; return v.map(x => x / m); };
const Y = [0, 1, 0];
/** Normal del plano (a, b) del lado de `hacia`. */
const normalHacia = (a, b, hacia) => { const n = unit(cruz(a, b)); return punto(n, hacia) < 0 ? por(n, -1) : n; };

export class VistaTorre extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0.42, el: 0.38, dist: 640, objetivo: new THREE.Vector3(5, 70, 85) }, ...opc });
    this.apertura = 150;
    this.armado = 1;
    this.onCambio = null;
  }

  /** lienzo (x, y hacia abajo) → lámina; se coloca con colocarLienzo. */
  _lamLienzo(w, h, { frente, reverso, uv = true, agujero = null, borde = null }) {
    const pts = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [x, -y]);
    const g = this.lamina(pts, { frente, reverso, uv: uv ? { x0: 0, y0: -h, w, h } : null, borde, agujeros: agujero ? [agujero.map(([x, y]) => [x, -y])] : [] });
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
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.28 });
    const cub = lam({ color: new THREE.Color(colores.cubierta || "#2f5d62"), side: THREE.DoubleSide });
    this.texForro = [this._tex(lienzos.forroIzq), this._tex(lienzos.forroDer)];
    this.texPortada = this._tex(lienzos.portada);
    this.paginas = [-1, 1].map((lado, j) => {
      const tapa = this._lamLienzo(TAPA.w, TAPA.h, { frente: cub, uv: false, borde });
      const forro = this._lamLienzo(FORRO, FORRO, { frente: lam({ map: this.texForro[j] }), reverso: papel });
      const lomo = this._lamLienzo(LOMO.w / 2, LOMO.h, { frente: cub, uv: false });
      tapa.userData.malla.userData.tapa = lado; forro.userData.malla.userData.tapa = lado;
      this.elegibles.push(tapa.userData.malla, forro.userData.malla);
      const r = { lado, tapa, forro, lomo };
      if (lado < 0) {
        r.portada = this._lamLienzo(PORTADA.w, PORTADA.h, { frente: lam({ map: this.texPortada }), reverso: papel });
        r.portada.userData.malla.userData.tapa = lado; this.elegibles.push(r.portada.userData.malla);
      }
      return r;
    });
    this.texFrentes = []; this.texTarjetas = [];
    this.celdas = geo.hechos.map((h, i) => {
      const color = new THREE.Color((colores.cajas || [])[i] || "#f6c453");
      const exterior = lam({ color, side: THREE.FrontSide });
      const tf = this._tex(lienzos.frentes[i]), tt = this._tex(lienzos.tarjetas[i]);
      this.texFrentes[i] = tf; this.texTarjetas[i] = tt;
      const frente = this._lamLienzo(h.a, h.a, { frente: lam({ map: tf }), reverso: papel, agujero: h.ventana.map(([x, y]) => [x + h.a / 2, y + h.a / 2]), borde });
      const atras = this._lamLienzo(h.a, h.a, { frente: exterior, reverso: papel, uv: false, borde });
      const arriba = this._lamLienzo(h.a, D, { frente: exterior, reverso: papel, uv: false, borde });
      const abajo = this._lamLienzo(h.a, D, { frente: exterior, reverso: papel, uv: false });
      const tarjeta = this._lamLienzo(h.tarjeta, h.tarjeta, { frente: lam({ map: tt }), reverso: papel });
      for (const p of [frente, tarjeta, atras, arriba]) { p.userData.malla.userData.hecho = i; this.elegibles.push(p.userData.malla); }
      return { h, i, frente, atras, arriba, abajo, tarjeta, materiales: [exterior] };
    });
    this._aplicar(false);
  }

  setTexturas(lienzos, colores = {}) {
    if (!this.geo) return;
    const pon = (t, c) => { if (t && c) { t.image = c; t.needsUpdate = true; } };
    pon(this.texForro[0], lienzos.forroIzq); pon(this.texForro[1], lienzos.forroDer); pon(this.texPortada, lienzos.portada);
    (lienzos.frentes || []).forEach((c, i) => pon(this.texFrentes[i], c));
    (lienzos.tarjetas || []).forEach((c, i) => pon(this.texTarjetas[i], c));
    if (colores.cajas) this.celdas.forEach((cl, i) => cl.materiales[0].color.set(colores.cajas[i] || "#f6c453"));
    if (colores.cubierta) this.paginas.forEach(p => { p.tapa.userData.malla.material.color.set(colores.cubierta); });
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  setApertura(a, avisar = true) {
    this.apertura = Math.max(0, Math.min(180, a));
    this._aplicar(avisar);
  }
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
    if (!hit || hit.objeto.userData.tapa == null || this.armado < 0.999) return null;
    cancelAnimationFrame(this._anim);
    return { mover: (dx, dy) => this.setApertura(this.apertura - dx * 0.45 + dy * 0.35) };
  }

  /** Matriz de exhibición: gira sobre y para dejar la página derecha en la mesa. */
  _exhibicion(ap) {
    const t = ap * Math.PI / 360, p = [Math.sin(t), 0, Math.cos(t)];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...p), new THREE.Vector3(1, 0, 0));
    return new THREE.Matrix4().makeRotationFromQuaternion(q);
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const geo = this.geo, ap = Math.max(0.6, this.apertura);
    this.g.matrix.copy(this._exhibicion(ap)); this.g.matrixWorldNeedsUpdate = true;
    // Armado: primero la cubierta; luego cada piso baja desde arriba.
    const M = geo.pisos + 1, tt = this.armado * M;
    const bajada = (j) => { const u = Math.max(0, Math.min(1, tt - j)); return { vis: u > 0, alto: (1 - (1 - Math.pow(1 - u, 3))) * 160 }; };
    const b0 = bajada(0);
    for (const pg of this.paginas) {
      const { p, n } = pagina(ap, pg.lado), ext = por(n, -1);
      const up = [0, 0, b0.alto];
      for (const x of [pg.tapa, pg.forro, pg.lomo, pg.portada]) if (x) x.visible = b0.vis;
      this._colocarLienzo(pg.tapa, suma(up, por(p, 1)), p, Y, n);
      // Forro: B4 (derecha) x = dist − 5; B3 (izquierda) x = 145 − dist.
      if (pg.lado > 0) this._colocarLienzo(pg.forro, suma(up, por(p, 5), [0, 5, 0], por(n, ESP)), p, Y, n);
      else this._colocarLienzo(pg.forro, suma(up, por(p, FORRO + 5), [0, 5, 0], por(n, ESP)), por(p, -1), Y, n);
      this._colocarLienzo(pg.lomo, suma(up, por(ext, ESP)), p, Y, ext);
      if (pg.portada) this._colocarLienzo(pg.portada, suma(up, por(p, LOMO.w / 2 + 1), [0, 2, 0], por(ext, 2 * ESP)), p, Y, ext);
    }
    const poses = { [-1]: pose(geo.L, geo.alfa, ap, -1), [1]: pose(geo.L, geo.alfa, ap, 1) };
    for (const cl of this.celdas) {
      const h = cl.h, a = h.a, n = geo.L[h.k], F = n.tipo === "F";
      const { o: o0, u, w, c } = poses[h.lado][h.k];
      const b = bajada(1 + h.k), o = suma(o0, [0, 0, b.alto]);
      for (const x of [cl.frente, cl.atras, cl.arriba, cl.abajo, cl.tarjeta]) x.visible = b.vis;
      const sIn = F ? 1 : -1, qf = F ? 0 : D, qb = F ? D : 0;
      const dirX = h.lado < 0 ? por(u, -1) : u, abajo = por(c, -1);
      const hacia = por(w, -sIn);
      const nf = normalHacia(u, c, hacia), nb = por(nf, -1);
      const esquina = (q, s0) => suma(o, por(w, q), por(c, a - s0), h.lado < 0 ? por(u, a - s0) : por(u, s0));
      this._colocarLienzo(cl.frente, esquina(qf, 0), dirX, abajo, nf);
      this._colocarLienzo(cl.atras, esquina(qb, 0), dirX, abajo, nb);
      this._colocarLienzo(cl.tarjeta, suma(esquina(qb, 2), por(w, -sIn * 0.35)), dirX, abajo, nf);
      // Arriba y abajo: lienzo (s, q) con s a lo largo de u.
      const nt = normalHacia(u, w, c);
      this.colocar(cl.arriba, suma(o, por(c, a)), u, por(w, -1), nt);
      this.colocar(cl.abajo, o, u, por(w, -1), por(nt, -1));
    }
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /** Centro (en coordenadas de Three) y dirección de frente de la celda del hecho i. */
  _frenteDe(i) {
    const cl = this.celdas[i], h = cl.h, a = h.a, F = this.geo.L[h.k].tipo === "F";
    const { o, u, w, c } = pose(this.geo.L, this.geo.alfa, Math.max(0.6, this.apertura), h.lado)[h.k];
    const centro = suma(o, por(w, F ? 0 : D), por(c, a / 2), por(u, a / 2));
    const n = normalHacia(u, c, por(w, F ? -1 : 1));
    const M = this._exhibicion(Math.max(0.6, this.apertura));
    const v = new THREE.Vector3(...centro).applyMatrix4(M), dn = new THREE.Vector3(...n).transformDirection(M);
    return { centro: new THREE.Vector3(v.x, v.z, v.y), normal: new THREE.Vector3(dn.x, dn.z, dn.y) };
  }
  /** Acerca la cámara al hecho i (o vuelve a la vista general si i es null). */
  enfocarHecho(i) {
    if (i == null || !this.celdas[i]) { this.enfocar(new THREE.Vector3(5, 70, 85), 640, 0.42, 0.38); return; }
    const { centro, normal } = this._frenteDe(i), a = this.celdas[i].h.a;
    this.enfocar(centro, 150 + a * 2.2, Math.atan2(normal.x, normal.z), Math.max(0.05, Math.min(0.6, Math.asin(Math.max(-1, Math.min(1, normal.y))) + 0.12)));
  }
}
