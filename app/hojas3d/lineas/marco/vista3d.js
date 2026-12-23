// vista3d.js — «Marco del tiempo» en 3D.
//
// Dos controles: apertura (0 cerrada … 180 plana) y alfa (giro de la figura).
// Todo sale de pose(); la figura se dibuja siempre con alfaSegura(). Mundo de
// la especificación = Three.js (X derecha, Y arriba por el lomo, Z hacia quien
// mira), así que el grupo `mundo` no cambia ejes. Capas separadas 0,25 mm.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { ALTO, CAJA, ESP, MITAD, pose, alfaSegura, normalBase, enLado } from "./geometria.js?v=20261218";
import { PORTADA, zonasFecha, zonasFigura, marcoPlano } from "./arte.js?v=20261218";

const PAPEL = 0xfbf8f2;
const suma = (...vs) => [0, 1, 2].map(i => vs.reduce((s, v) => s + v[i], 0));
const por = (v, k) => v.map(x => x * k);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const m = Math.hypot(...v) || 1; return v.map(x => x / m); };
const Y = [0, 1, 0];
/** Dirección «derecha» de un lienzo vertical que mira hacia n (así el texto se lee bien). */
const derecha = (n) => unit(cruz(Y, n));

export class VistaMarco extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0.38, el: 0.3, dist: 660, objetivo: new THREE.Vector3(0, -4, 45) }, ...opc });
    this.mundo.matrix.identity();
    this.apertura = 120; this.alfa = 90; this.vel = 0;
    this.armado = 1;
    this.onCambio = null;
  }

  /** Lámina de un lienzo w × h (x a la derecha, y hacia abajo). */
  _lam(w, h, o) {
    const pts = (o.pts || [[0, 0], [w, 0], [w, h], [0, h]]).map(([x, y]) => [x, -y]);
    const g = this.lamina(pts, { frente: o.frente, reverso: o.reverso, uv: o.uv === false ? null : { x0: 0, y0: -h, w, h }, borde: o.borde });
    this.g.add(g);
    return g;
  }
  /** Coloca un lienzo: p00 = esquina (0, 0), x hacia `dx`, y hacia abajo (−Y), frente hacia n; `ox` = desplazamiento del armado. */
  _pon(g, p00, dx, n, ox = [0, 0, 0]) { this.colocar(g, suma(p00, ox), dx, Y, n); }

  setModelo(geo, lz, colores = {}) {
    this._limpiar();
    this.geo = geo;
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.mundo.add(this.g);
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const papel = lam({ color: PAPEL, side: THREE.BackSide });
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.25 });
    this.mat = {
      cubierta: lam({ color: new THREE.Color(colores.cubierta || "#2f5d62"), side: THREE.BackSide }),
      marco: lam({ color: new THREE.Color(colores.marco || "#c2621f"), side: THREE.DoubleSide }),
      cajas: lam({ color: new THREE.Color(colores.cajas || "#5f8a8b"), side: THREE.DoubleSide }),
      blanco: lam({ color: PAPEL, side: THREE.DoubleSide })
    };
    this.tex = { bases: lz.bases.map(c => this._tex(c)), tarjetas: lz.tarjetas.map(c => this._tex(c)), fechas: lz.fechas.map(c => this._tex(c)), figura: lz.figura.map(c => this._tex(c)), portada: this._tex(lz.portada) };
    this.lados = [-1, 1].map((s, j) => {
      const base = this._lam(MITAD.w, MITAD.h, { frente: lam({ map: this.tex.bases[j] }), reverso: this.mat.cubierta, borde });
      base.userData.malla.userData.mitad = s; this.elegibles.push(base.userData.malla);
      const marco = this._lam(150, 150, { pts: marcoPlano(s), frente: this.mat.marco, uv: false, borde });
      const pata = this._lam(120, ALTO, { frente: this.mat.marco, uv: false, borde });
      const costillas = [0, 1].map(() => this._lam(15, ALTO, { frente: this.mat.blanco, uv: false, borde }));
      const frentes = [0, 1].map(() => this._lam(CAJA, 30, { frente: this.mat.cajas, uv: false, borde }));
      const paredes = [0, 1].map(() => this._lam(ALTO, 15, { frente: this.mat.cajas, uv: false, borde }));
      const r = { s, base, marco, pata, costillas, frentes, paredes };
      if (s < 0) { r.portada = this._lam(PORTADA.w, PORTADA.h, { frente: lam({ map: this.tex.portada }), reverso: papel }); r.portada.userData.malla.userData.mitad = s; this.elegibles.push(r.portada.userData.malla); }
      return r;
    });
    this.tarjetas = geo.hechos.map((h, i) => {
      const t = this._lam(h.w, h.h, { frente: lam({ map: this.tex.tarjetas[i] }), reverso: papel, borde });
      const z = zonasFecha(geo, i);
      const f = this._lam(z.caja.w, z.caja.h, { pts: z.pts, frente: lam({ map: this.tex.fechas[i] }), reverso: papel, borde });
      for (const x of [t, f]) { x.userData.malla.userData.hecho = i; this.elegibles.push(x.userData.malla); }
      return { h, t, f, z };
    });
    const z1 = zonasFigura(geo, 1), z2 = zonasFigura(geo, 2);
    this.figura = [
      this._lam(z1.caja.w, z1.caja.h, { pts: z1.pts, frente: lam({ map: this.tex.figura[0] }), borde }),
      this._lam(z2.caja.w, z2.caja.h, { pts: z2.pts, frente: lam({ map: this.tex.figura[1] }), borde })
    ];
    this.zFig = [z1, z2];
    for (const f of this.figura) { f.userData.malla.userData.figura = true; this.elegibles.push(f.userData.malla); }
    const hg = this._geo(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 60, 0), new THREE.Vector3(0, -60, 0)]));
    this.hilo = new THREE.Line(hg, this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e }));
    this.hilo.matrixAutoUpdate = false;
    this.g.add(this.hilo);
    this._aplicar(false);
  }

  setTexturas(lz, colores = {}) {
    if (!this.geo) return;
    const pon = (t, c) => { if (t && c) { t.image = c; t.needsUpdate = true; } };
    lz.bases.forEach((c, j) => pon(this.tex.bases[j], c));
    lz.tarjetas.forEach((c, i) => pon(this.tex.tarjetas[i], c));
    lz.fechas.forEach((c, i) => pon(this.tex.fechas[i], c));
    lz.figura.forEach((c, j) => pon(this.tex.figura[j], c));
    pon(this.tex.portada, lz.portada);
    for (const k of ["cubierta", "marco", "cajas"]) if (colores[k]) this.mat[k].color.set(colores[k]);
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  setApertura(a, avisar = true) { this.apertura = Math.max(0, Math.min(180, a)); this._aplicar(avisar); }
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
  setAlfa(a) { this.alfa = a; this._aplicar(false); }

  /** Impulso a la figura (grados por cuadro); frena suave (vel *= 0,98). */
  girarFigura(impulso = 14) {
    this.vel += impulso;
    if (this._giro) return;
    const paso = () => {
      this.alfa = (this.alfa + this.vel) % 360;
      this.vel *= 0.98;
      this._aplicar(false);
      if (Math.abs(this.vel) > 0.04) this._giro = requestAnimationFrame(paso);
      else { this.vel = 0; this._giro = 0; }
    };
    this._giro = requestAnimationFrame(paso);
  }

  agarrar(cx, cy, hit) {
    if (!hit || this.armado < 0.999) return null;
    const o = hit.objeto.userData;
    if (o.figura) {
      let movido = 0;
      return {
        mover: (dx) => { movido += Math.abs(dx); this.alfa += dx * 0.9; this.vel = dx * 0.6; this._aplicar(false); },
        soltar: () => { if (movido < 4) this.girarFigura(14); else if (Math.abs(this.vel) > 0.2) this.girarFigura(0); }
      };
    }
    if (o.mitad != null) {
      cancelAnimationFrame(this._anim);
      return { mover: (dx, dy) => this.setApertura(this.apertura + o.mitad * dx * 0.5 - dy * 0.2) };
    }
    return null;
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const geo = this.geo, ap = this.apertura, q = pose(ap, alfaSegura(ap, this.alfa));
    // Armado: base → tarjetas → marco → cajas → figura; cada etapa llega desde adelante.
    const E = 5, tt = this.armado * E;
    const etapa = (j) => { const u = Math.max(0, Math.min(1, tt - j)), k = 1 - Math.pow(1 - u, 3); return { vis: u > 0, ox: [0, 0, (1 - k) * 140] }; };
    const [e0, e1, e2, e3, e4] = [0, 1, 2, 3, 4].map(etapa);
    for (const L of this.lados) {
      const s = L.s, n = normalBase(s, ap), dx = derecha(n), p = s < 0 ? q.izq.p : q.der.p;
      const vis = (xs, e) => xs.forEach(x => { x.visible = e.vis; });
      vis([L.base, L.portada].filter(Boolean), e0); vis([L.marco, L.pata, ...L.costillas], e2); vis([...L.frentes, ...L.paredes], e3);
      // Base: B1 x = 150 − d, B2 x = d − 1.
      this._pon(L.base, enLado(s, s < 0 ? 150 : 1, 0, ap), dx, n, e0.ox);
      if (L.portada) {
        const no = por(n, -1), c = suma(enLado(s, 84, 100, ap), por(no, ESP));
        this._pon(L.portada, suma(c, por(derecha(no), -PORTADA.w / 2), [0, PORTADA.h / 2, 0]), derecha(no), no, e0.ox);
      }
      // Marco: la base corrida (0, 0, 15); M1 x = 150 − d, M2 x = d; y = v − 25.
      this._pon(L.marco, suma(enLado(s, s < 0 ? 150 : 0, 25, ap, ALTO), por(n, ESP)), dx, n, e2.ox);
      // Pata: de 125 p a 125 p + (0, 0, 15), v de 40 a 160.
      // (lienzo: x a lo largo de +Y, y hacia abajo = −(−Z) → sube en Z)
      this.colocar(L.pata, suma(enLado(s, 125, 160, ap), e2.ox), [0, 1, 0], [0, 0, -1], [s, 0, 0]);
      L.costillas.forEach((k, j) => this.colocar(k, suma([s * ESP, 100 - (j ? 175 : 40), 0], e2.ox), [0, 1, 0], [0, 0, -1], [s, 0, 0]));
      // Cajas: frente de C a F (50) y pared de 50 p a C, en los tramos de cada caja.
      const C = s < 0 ? q.izq.C : q.der.C, f = unit(suma(q.F, por(C, -1)));
      [[10, 40], [160, 190]].forEach(([v0], j) => {
        const nf = unit(cruz(f, Y));
        this.colocar(L.frentes[j], suma(C, [0, 100 - v0, 0], e3.ox), f, Y, nf);
        const vp = j ? [175, 190] : [10, 25];
        this.colocar(L.paredes[j], suma(por(p, CAJA), [0, 100 - vp[0], 0], e3.ox), [0, 0, 1], Y, unit(cruz([0, 0, 1], Y)));
      });
    }
    for (const T of this.tarjetas) {
      const h = T.h, s = h.s, n = normalBase(s, ap), dx = derecha(n);
      T.t.visible = e1.vis; T.f.visible = e2.vis;
      // Tarjeta: esquina (0, 0) = d mayor en B1, d menor en B2.
      this._pon(T.t, suma(enLado(s, s < 0 ? h.d1 : h.d0, h.v0, ap), por(n, ESP)), dx, n, e1.ox);
      // Ficha de fecha: centrada en d = 117,5 sobre el marco.
      const c = suma(enLado(s, 117.5, h.vc, ap, ALTO), por(n, 3 * ESP));
      this._pon(T.f, suma(c, por(dx, -T.z.caja.w / 2), [0, T.z.caja.h / 2, 0]), dx, n, e2.ox);
    }
    // Hilo y figura (cara 1 hacia fig × Y, cara 2 espalda con espalda).
    this.hilo.visible = e4.vis; this.figura.forEach(f => { f.visible = e4.vis; });
    this.hilo.matrix.makeTranslation(q.F[0] + e4.ox[0], q.F[1] + e4.ox[1], q.F[2] + e4.ox[2]); this.hilo.matrixWorldNeedsUpdate = true;
    const nf = cruz(q.fig, Y);
    this.zFig.forEach((z, j) => {
      const n = j ? por(nf, -1) : nf, dx = derecha(n), sep = por(n, ESP / 2);
      this._pon(this.figura[j], suma(q.F, sep, por(dx, -z.hiloX), [0, z.caja.h / 2, 0]), dx, n, e4.ox);
    });
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /** Acerca la cámara a la tarjeta del hecho i (o vuelve a la vista general). */
  enfocarHecho(i) {
    if (i == null || !this.tarjetas || !this.tarjetas[i]) { this.enfocar(new THREE.Vector3(0, -4, 45), 660, 0.38, 0.3); return; }
    const h = this.tarjetas[i].h, ap = this.apertura, n = normalBase(h.s, ap);
    const c = enLado(h.s, (h.d0 + h.d1) / 2 + 8, h.vc, ap);
    this.enfocar(new THREE.Vector3(...c), 250, Math.atan2(n[0], n[2]), 0.12);
  }
}
