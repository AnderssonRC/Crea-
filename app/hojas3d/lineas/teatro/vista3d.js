// vista3d.js — «Teatro del tiempo» en 3D.
//
// Todo sale de punto(lado, a, b, v, apertura): cada superficie se coloca con
// esa función en cada cuadro. Mundo de la especificación = Three.js, así que
// el grupo `mundo` no cambia ejes. La apertura va de 2° a 178° (a 0° y 180°
// las capas coinciden). Un leve paralaje al pasar el cursor deja ver la
// profundidad entre el fondo, las siluetas y el frente.

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { FONDO, A0, A1, V0, AN, AL, CAJA, CAJAS_V, OREJA, B_SILUETA, ESP, MITAD, punto, dirs, alfaSegura, normalBase, aDeX } from "./geometria.js?v=20261218";
import { zonasFigura, PIEZA_C } from "./arte.js?v=20261218";

const PAPEL = 0xfbf8f2;
const suma = (...vs) => [0, 1, 2].map(i => vs.reduce((s, v) => s + v[i], 0));
const por = (v, k) => v.map(x => x * k);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const m = Math.hypot(...v) || 1; return v.map(x => x / m); };
const Y = [0, 1, 0];
const derecha = (n) => unit(cruz(Y, n));
const MIN = 2, MAX = 178;

export class VistaTeatro extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0, el: 0.3, dist: 640, objetivo: new THREE.Vector3(0, -2, 52) }, ...opc });
    this.mundo.matrix.identity();
    this.apertura = 90; this.alfa = 90; this.vel = 0;
    this.armado = 1;
    this.onCambio = null;
    this._par = [0, 0]; this._parMeta = [0, 0];
    if (opc.interactivo !== false) {
      const el = this.r.domElement;
      el.addEventListener("pointermove", (ev) => {
        if (ev.buttons) { this._parMeta = [0, 0]; return; }
        const r = el.getBoundingClientRect();
        this._parMeta = [((ev.clientX - r.left) / r.width - 0.5) * 0.14, ((ev.clientY - r.top) / r.height - 0.5) * 0.08];
        this._paralaje();
      });
      el.addEventListener("pointerleave", () => { this._parMeta = [0, 0]; this._paralaje(); });
    }
  }

  _paralaje() {
    if (this._parAnim) return;
    const paso = () => {
      const d0 = this._parMeta[0] - this._par[0], d1 = this._parMeta[1] - this._par[1];
      this._par = [this._par[0] + d0 * 0.12, this._par[1] + d1 * 0.12];
      this.dibujar();
      this._parAnim = Math.abs(d0) + Math.abs(d1) > 1e-4 ? requestAnimationFrame(paso) : 0;
    };
    this._parAnim = requestAnimationFrame(paso);
  }
  _render() {
    const o = this.orbita, az = o.az, el = o.el;
    o.az += this._par[0]; o.el = Math.max(-0.2, Math.min(1.4, o.el + this._par[1]));
    super._render();
    o.az = az; o.el = el;
  }

  _lam(w, h, o) {
    const loc = (ps) => ps.map(([x, y]) => [x, -y]);
    const pts = loc(o.pts || [[0, 0], [w, 0], [w, h], [0, h]]);
    const g = this.lamina(pts, { frente: o.frente, reverso: o.reverso, uv: o.uv === false ? null : (o.uv || { x0: 0, y0: -h, w, h }), borde: o.borde, agujeros: (o.agujeros || []).map(loc) });
    this.g.add(g);
    return g;
  }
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
      teatro: lam({ color: new THREE.Color(colores.teatro || "#7b2d3b"), side: THREE.DoubleSide }),
      teatroAtras: lam({ color: new THREE.Color(colores.teatro || "#7b2d3b"), side: THREE.BackSide })
    };
    const T = (c) => this._tex(c);
    this.tex = { bases: lz.bases.map(T), fondos: lz.fondos.map(T), siluetas: lz.siluetas.map(T), frentes: lz.frentes.map(T), cajas: lz.cajas.map(T), figura: lz.figura.map(T) };
    this.lados = [-1, 1].map((s, j) => {
      const hs = geo.hechos.filter(h => h.s === s);
      const base = this._lam(MITAD.w, MITAD.h, { frente: lam({ map: this.tex.bases[j] }), reverso: this.mat.cubierta, borde });
      base.userData.malla.userData.mitad = s; this.elegibles.push(base.userData.malla);
      const E = this._lam(AN, AL, { frente: lam({ map: this.tex.fondos[j] }), reverso: papel, borde });
      const S = this._lam(AN, AL, { frente: lam({ map: this.tex.siluetas[j] }), reverso: papel, borde, agujeros: hs.map(h => h.abertura) });
      const D = this._lam(AN, AL, { frente: lam({ map: this.tex.frentes[j] }), reverso: this.mat.teatroAtras, borde, agujeros: hs.map(h => h.ventana) });
      for (const x of [E, S, D]) { x.userData.malla.userData.teatro = s; this.elegibles.push(x.userData.malla); }
      const paredes = [0, 1].map(() => this._lam(FONDO, AL, { frente: this.mat.teatro, uv: false, borde }));
      const orejas = [0, 1].map(() => this._lam(OREJA, 18, { frente: this.mat.teatro, uv: false, borde }));
      // Caras de las cajas: la izquierda usa x 12..62 de C, la derecha x 62..112.
      const caras = [0, 1].map(k => this._lam(CAJA, PIEZA_C.h, { frente: lam({ map: this.tex.cajas[k], side: THREE.DoubleSide }), uv: { x0: s < 0 ? -12 : -62, y0: -PIEZA_C.h, w: PIEZA_C.w, h: PIEZA_C.h }, borde }));
      return { s, base, E, S, D, paredes, orejas, caras };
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
    for (const k of ["bases", "fondos", "siluetas", "frentes", "cajas", "figura"]) lz[k].forEach((c, j) => pon(this.tex[k][j], c));
    if (colores.cubierta) this.mat.cubierta.color.set(colores.cubierta);
    if (colores.teatro) { this.mat.teatro.color.set(colores.teatro); this.mat.teatroAtras.color.set(colores.teatro); }
    this.dibujar();
  }

  /** Toque sobre un teatro: el hecho sale de la altura del punto tocado. */
  objetoEn(cx, cy) {
    const h = super.objetoEn(cx, cy);
    if (!h || h.objeto.userData.teatro == null || !this.geo) return h;
    const s = h.objeto.userData.teatro, n = this.geo.n, y = (100 - h.punto.y) - V0;
    const k = Math.max(0, Math.min(n - 1, Math.floor(y / (AL / n))));
    return { ...h, hecho: (s < 0 ? 0 : n) + k };
  }

  /* ---------- movimiento ---------- */

  setApertura(a, avisar = true) { this.apertura = Math.max(MIN, Math.min(MAX, a)); this._aplicar(avisar); }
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
    const ap = this.apertura, { I, D } = dirs(ap);
    const E = 6, tt = this.armado * E;
    const etapa = (j) => { const u = Math.max(0, Math.min(1, tt - j)), k = 1 - Math.pow(1 - u, 3); return { vis: u > 0, ox: [0, 0, (1 - k) * 150] }; };
    const et = [0, 1, 2, 3, 4, 5].map(etapa);
    const vis = (xs, e) => xs.forEach(x => { x.visible = e.vis; });
    for (const L of this.lados) {
      const s = L.s, n = normalBase(s, ap), dx = derecha(n), q = s < 0 ? D : I;
      const P = (a, b, v) => punto(s, a, b, v, ap);
      vis([L.base], et[0]); vis([L.E], et[1]); vis([L.S], et[2]); vis([L.D, ...L.paredes, ...L.orejas], et[3]); vis(L.caras, et[4]);
      // Base: B1 x = 150 − a, B2 x = a − 1.
      this._pon(L.base, P(s < 0 ? 150 : 1, 0, 0), dx, n, et[0].ox);
      // Capas del teatro: x del frente → a = 118 − x (izquierda) o 28 + x (derecha).
      const capa = (g, b, e) => this._pon(g, suma(P(aDeX(s, 0), b, V0), por(n, ESP)), dx, n, e.ox);
      capa(L.E, 0.5, et[1]); capa(L.S, B_SILUETA, et[2]); capa(L.D, FONDO, et[3]);
      // Paredes (a = 28 y a = 118, b de 0 a 25) y orejas (a 50..62, b = 25).
      const nq = normalBase(-s, ap);
      [A0, A1].forEach((a, j) => this.colocar(L.paredes[j], suma(P(a, 0, V0), et[3].ox), q, Y, nq));
      [24, 158].forEach((v, j) => this._pon(L.orejas[j], suma(P(s < 0 ? CAJA + OREJA : CAJA, FONDO, v), por(n, ESP)), dx, n, et[3].ox));
      // Caras de las cajas: a = 50, b de 0 a 50 (izquierda: x = b; derecha: x = 50 − b).
      CAJAS_V.forEach(([v0], k) => {
        if (s < 0) this.colocar(L.caras[k], suma(P(CAJA, 0, v0), et[4].ox), D, Y, normalBase(1, ap));
        else this.colocar(L.caras[k], suma(P(CAJA, CAJA, v0), et[4].ox), por(I, -1), Y, normalBase(-1, ap));
      });
    }
    // Hilo y figura en punto('izq', 50, 50, v).
    const F = punto("izq", CAJA, CAJA, 100, ap), ox = et[5].ox;
    this.hilo.visible = et[5].vis; this.figura.forEach(f => { f.visible = et[5].vis; });
    this.hilo.matrix.makeTranslation(F[0] + ox[0], F[1] + ox[1], F[2] + ox[2]); this.hilo.matrixWorldNeedsUpdate = true;
    const a = alfaSegura(ap, this.alfa) * Math.PI / 180, fig = [Math.sin(a), 0, Math.cos(a)], nf = cruz(fig, Y);
    this.zFig.forEach((z, j) => {
      const n = j ? por(nf, -1) : nf, dx = derecha(n), sep = por(n, ESP / 2);
      this._pon(this.figura[j], suma(F, sep, por(dx, -z.hiloX), [0, z.caja.h / 2, 0]), dx, n, ox);
    });
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /** Acerca la cámara a la ventana del hecho i (o vuelve a la vista general). */
  enfocarHecho(i) {
    if (i == null || !this.geo || !this.geo.hechos[i]) { this.enfocar(new THREE.Vector3(0, -2, 52), 640, 0, 0.3); return; }
    const h = this.geo.hechos[i], ap = this.apertura, n = normalBase(h.s, ap), v = h.ventanaRect;
    const c = punto(h.s, aDeX(h.s, v.x + v.w / 2), FONDO, V0 + v.y + v.h / 2, ap);
    this.enfocar(new THREE.Vector3(...c), 230, Math.atan2(n[0], n[2]), 0.08);
  }
}
