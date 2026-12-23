// vista3d.js — «Libro meandro del tiempo» en 3D.
//
// Armado: las hojas planas se pliegan en acordeón, desde la última cara hacia
// la primera, y el bloque entra en la tapa. Después, un solo control s (0 cerrado …
// última doble página), con la fórmula exacta hoja(i, s) de la especificación.
// El libro queda sobre la mesa: Three.js (x3, y3, z3) = (X, Z, −Y).

import { Vista3D, THREE } from "../comun/vista.js?v=20261218";
import { hoja, plegar, angulos, CAPA } from "./geometria.js?v=20261221";

const PLEGADO = 0.7;      // parte del armado dedicada a plegar
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export class VistaLibro extends Vista3D {
  constructor(cont, opc = {}) {
    super(cont, { orbita: { az: 0, el: 1.02, dist: 420, objetivo: new THREE.Vector3(0, 0, -31) }, ...opc });
    this.mundo.matrix.set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
    this.apertura = 2; this.armado = 1;
    this.onCambio = null;
  }

  setModelo(geo, lz, colores = {}) {
    this._limpiar();
    const cambia = !this.geo || this.geo.tam !== geo.tam;
    this.geo = geo;
    this.apertura = Math.min(this.apertura, geo.ultima);
    const { W, H, tapa: t, ultima: N } = geo, my = (t.h - H) / 2;
    const lam = (o) => this._mat(THREE.MeshLambertMaterial, o);
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.35 });
    this.tex = { caras: lz.caras.map(c => this._tex(c)) };
    for (const k of ["portada", "contraportada", "dentroD", "dentroT"]) this.tex[k] = this._tex(lz[k]);
    const mat = (tx) => lam({ map: tx });
    const mCaras = this.tex.caras.map(mat), papel = lam({ color: 0xfbf8f2, side: THREE.BackSide });
    this.matLomo = lam({ color: new THREE.Color(colores.tapas || "#7a3e2b"), side: THREE.DoubleSide });

    // El libro: cada hoja lleva dos láminas, el frente y el dorso.
    this.libro = new THREE.Group(); this.mundo.add(this.libro);
    this.hojas = [];
    const pts = rect(0, 0, W, H), uv = { x0: 0, y0: 0, w: W, h: H }, pT = rect(0, 0, t.tablero, t.h), uT = { x0: 0, y0: 0, w: t.tablero, h: t.h };
    for (let i = 0; i <= N; i++) {
      const esTapa = i === 0 || i === N;
      const par = i === 0 ? [this.tex.portada, this.tex.dentroD].map(mat) : i === N ? [this.tex.dentroT, this.tex.contraportada].map(mat) : [mCaras[2 * i - 1], mCaras[2 * i]];
      const [f, d] = par.map(m => this.lamina(esTapa ? pT : pts, { frente: m, uv: esTapa ? uT : uv, borde }));
      const cara = (g, c) => { const m = g.userData.malla, r = c > 0 && c < geo.caras - 1 ? geo.paginas[c] : null; if (r && r.hecho != null) m.userData.hecho = r.hecho; m.userData.hoja = i; this.elegibles.push(m); };
      cara(f, i === N ? -1 : 2 * i - 1); cara(d, i === 0 || i === N ? -1 : 2 * i);
      this.libro.add(f, d);
      this.hojas.push({ f, d, w: esTapa ? t.tablero : W, y0: esTapa ? -my : 0 });
    }
    this.lomo = this.lamina(rect(0, 0, 1, t.h), { frente: this.matLomo });
    this.libro.add(this.lomo);

    // Las hojas planas que se pliegan.
    this.planas = new THREE.Group(); this.mundo.add(this.planas);
    const sep = 14, ancho = geo.hojas.reduce((a, h) => a + h.w, 0) + sep * (geo.hojas.length - 1);
    let x = -ancho / 2;
    this.pliegues = geo.hojas.map(h => {
      const pz = h.paneles.map(q => { const g = this.lamina(pts, { frente: mCaras[q.cara], reverso: papel, uv, borde }); this.planas.add(g); return g; });
      const o = { plan: h, pz, x, y: -(h.h - H) / 2 };
      x += h.w + sep;
      return o;
    });
    this.anchoPlano = ancho;
    if (cambia) this._general(true);
    this._aplicar(false);
  }

  setTexturas(lz, colores = {}) {
    if (!this.geo) return;
    if (lz.caras.length !== this.tex.caras.length) return;      // llega un modelo nuevo
    lz.caras.forEach((c, i) => { this.tex.caras[i].image = c; this.tex.caras[i].needsUpdate = true; });
    for (const k of ["portada", "contraportada", "dentroD", "dentroT"]) { this.tex[k].image = lz[k]; this.tex[k].needsUpdate = true; }
    if (colores.tapas) this.matLomo.color.set(colores.tapas);
    this.dibujar();
  }

  /* ---------- movimiento ---------- */

  setApertura(s, avisar = true) { this.apertura = Math.max(0, Math.min(this.geo ? this.geo.ultima : 99, s)); this._aplicar(avisar); }
  animarApertura(fin, ms) {
    cancelAnimationFrame(this._anim);
    const s0 = this.apertura, t0 = performance.now(), dur = ms || Math.min(2600, 250 + 550 * Math.abs(fin - s0));
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / dur);
      this.setApertura(s0 + (fin - s0) * u);      // cada hoja ya arranca y frena suave
      if (u < 1) this._anim = requestAnimationFrame(paso);
    };
    this._anim = requestAnimationFrame(paso);
  }
  /** Pasa una página hacia adelante (1) o hacia atrás (−1). */
  pasar(d) { this.animarApertura(Math.max(0, Math.min(this.geo.ultima, d > 0 ? Math.floor(this.apertura + 1e-6) + 1 : Math.ceil(this.apertura - 1e-6) - 1))); }

  setArmado(t) {
    this.armado = Math.max(0, Math.min(1, t));
    if (this.armado < 1 && this.geo) {
      // La cámara abarca las hojas planas y se acerca a medida que se pliegan.
      cancelAnimationFrame(this._cam);
      const u = Math.min(1, this.armado / PLEGADO), k = u * u * (3 - 2 * u), g = this._dist(), alto = Math.max(...this.geo.hojas.map(h => h.h));
      const lejos = Math.max(alto * 2.3, this.anchoPlano * 2.3 / Math.min(2, Math.max(0.6, this.cam.aspect)));
      this.orbita.dist = lejos + (g - lejos) * k; this.orbita.az = 0; this.orbita.el = 1.02;
      this.orbita.objetivo.set(0, 0, -this.geo.H / 2);
    }
    this._aplicar(false);
  }

  agarrar(cx, cy, hit) {
    if (!hit || this.armado < 0.999) return null;
    cancelAnimationFrame(this._anim);
    let mov = 0;
    return {
      mover: (dx) => { mov += Math.abs(dx); this.setApertura(this.apertura - dx * 0.006); },
      soltar: () => { if (mov >= 5) this.animarApertura(Math.round(this.apertura), 350); }
    };
  }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const N = this.geo.ultima, H = this.geo.H, a = this.armado, plegando = a < PLEGADO;
    this.planas.visible = plegando; this.libro.visible = !plegando;
    if (plegando) {
      const u = a / PLEGADO, junta = Math.max(0, (u - 0.75) / 0.25);
      for (const p of this.pliegues) {
        const T = plegar(p.plan, angulos(p.plan, u, 178.6)), px = p.x * (1 - junta), py = p.y * (1 - u);
        p.pz.forEach((g, i) => {
          const q = p.plan.paneles[i], M = T[i], s = q.girada ? -1 : 1, ox = q.x0 + (q.girada ? this.geo.W : 0), oy = q.y0 + (q.girada ? H : 0);
          const e = (j) => [M[j] * s, M[4 + j] * s, M[8 + j] * s];
          this.colocar(g, [M[0] * ox + M[1] * oy + M[3] + px, M[4] * ox + M[5] * oy + M[7] + py, M[8] * ox + M[9] * oy + M[11]], e(0), e(1), [M[2], M[6], M[10]]);
        });
      }
    } else {
      const s = a >= 0.999 ? this.apertura : 0, u = Math.min(1, (a - PLEGADO) / (1 - PLEGADO)), k = 1 - Math.pow(1 - u, 3);
      this.hojas.forEach((h, i) => {
        const { theta, z } = hoja(i, s, N), t = theta * Math.PI / 180, c = Math.cos(t), n = Math.sin(t);
        const dz = (i === 0 ? 110 : i === N ? -60 : 0) * (1 - k), esp = i === 0 || i === N ? 0.12 : 0;
        const o = [0, h.y0, z + dz], eje = [c, 0, n], nor = [-n, 0, c];
        // Un pelo de grosor entre el frente y el dorso (menos que CAPA).
        const de = (e) => [o[0] + nor[0] * e, o[1], o[2] + nor[2] * e];
        this.colocar(h.f, de(CAPA * 0.1 + esp * 0.5), eje, [0, 1, 0], nor);
        const b = de(-CAPA * 0.1 - esp * 0.5);
        this.colocar(h.d, [b[0] + eje[0] * h.w, b[1], b[2] + eje[2] * h.w], [-c, 0, -n], [0, 1, 0], [n, 0, -c]);
      });
      const zt = hoja(0, s, N).z;
      this.lomo.visible = u >= 1;
      this.colocar(this.lomo, [-0.15, this.hojas[0].y0, 0], [0, 0, zt], [0, 1, 0], [-1, 0, 0]);
    }
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ apertura: this.apertura });
  }

  /* ---------- cámara ---------- */

  _dist() { const g = this.geo; return Math.max(g.H * 3.4, 2 * g.tapa.tablero * 3.1 / Math.min(1.7, Math.max(0.5, this.cam.aspect))); }
  _general(ya) {
    const p = new THREE.Vector3(0, 0, -this.geo.H / 2);
    if (ya) { this.orbita.dist = this._dist(); this.orbita.objetivo.copy(p); return; }
    this.enfocar(p, this._dist(), 0, 1.02);
  }
  /** Abre el libro en el hecho i y acerca la cámara, o vuelve a la vista general. */
  enfocarHecho(i) {
    if (!this.geo) return;
    if (i == null || i >= this.geo.N) { this._general(false); return; }
    this.animarApertura(i + 2);
    this.enfocar(new THREE.Vector3(0, 0, -this.geo.H / 2), this._dist() * 0.8, 0, 1.25);
  }

  destruir() { cancelAnimationFrame(this._anim); super.destruir(); }
}
