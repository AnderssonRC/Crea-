// vista3d.js — «Línea de tiempo giratoria» en 3D (Three.js).
//
// Convenciones del modelo: x3 = x, y3 = −y, rotation.z = −ángulo·π/180.
// Cada ficha va a z = (capa + 1)·0,6 mm sobre la base (H_N = capa 0, H1 = N−1).
// Se gira arrastrando la ficha de arriba alrededor del eje (o con los botones);
// en cada cuadro se aplica arrastrar() del modelo, con pasos menores que «paso».
// Arrastrar fuera de las fichas gira la cámara; la rueda o el pellizco acercan.

import * as THREE from "../../../../vendor/three.module.min.js";
import { CENTRO, CAPA_MM, HUECO, llevar, arrastrar } from "./geometria.js?v=20261218";
import { B_ANCHO, B_ALTO, EJE } from "./arte.js?v=20261218";

const GROSOR_BASE = 1.2;   // cartulina doble (B1 + B2)

export class VistaGiratoria {
  constructor(contenedor, { interactivo = true, fondo = 0xf1e9de } = {}) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setClearColor(fondo, 1);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;" + (interactivo ? "cursor:grab;" : "");
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 5, 4000);
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0xcdbba8, 1.7));
    const sol = new THREE.DirectionalLight(0xffffff, 1.25);
    sol.position.set(-120, 260, 420);
    this.escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xfff1e0, 0.4);
    relleno.position.set(200, -80, 160);
    this.escena.add(relleno);
    this.raiz = new THREE.Group();
    this.escena.add(this.raiz);

    this.orbita = { az: 0.18, el: 0.32, dist: 560, objetivo: new THREE.Vector3(0, -20, 0) };
    this.geo = null;
    this.ang = [];
    this.armado = 1;
    this.fichas = [];       // { g, mesh, i }
    this.texFichas = [];
    this.recursos = [];
    this.onCambio = null;   // ({ a1, ang, actual }) => …
    this.onElegir = null;   // (i) => …  (toque sin arrastrar sobre una ficha)
    this._ray = new THREE.Raycaster();
    this._anim = 0;
    if (interactivo) this._eventos();
    this._ro = new ResizeObserver(() => this._tamano());
    this._ro.observe(contenedor);
    this._tamano();
  }

  /* ---------- eventos ---------- */

  _eventos() {
    const el = this.r.domElement;
    const punteros = new Map();
    let inicio = null, giro = null;
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      const hit = punteros.size === 1 ? this._fichaEn(e.clientX, e.clientY) : null;
      inicio = { x: e.clientX, y: e.clientY, n: punteros.size - 1, hit };
      giro = null;
      if (hit && this.armado >= 0.999) {
        const a = this._anguloEn(e.clientX, e.clientY);
        if (a != null) { giro = { previo: a, a1: this.ang[0] }; cancelAnimationFrame(this._anim); }
      }
      el.style.cursor = "grabbing";
    });
    el.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) {
        if (this.armado >= 0.999) el.style.cursor = this._fichaEn(e.clientX, e.clientY) ? "pointer" : "grab";
        return;
      }
      const prev = punteros.get(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (punteros.size >= 2) {
        giro = null;
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (this._pell) this.zoom(this._pell / d);
        this._pell = d;
        return;
      }
      if (giro) {
        const a = this._anguloEn(e.clientX, e.clientY);
        if (a == null) return;
        let d = a - giro.previo;
        while (d > 180) d -= 360;
        while (d < -180) d += 360;
        giro.previo = a;
        giro.a1 = Math.min(0, Math.max(-this.geo.paso * (this.geo.N - 1), giro.a1 + d));
        llevar(this.ang, giro.a1, this.geo.paso);
        this._aplicar(true);
        return;
      }
      this.orbita.az -= (e.clientX - prev[0]) * 0.006;
      this.orbita.el = Math.max(-0.6, Math.min(1.35, this.orbita.el + (e.clientY - prev[1]) * 0.005));
      this.dibujar();
    });
    const fin = (e) => {
      if (inicio && !inicio.n && inicio.hit && this.onElegir && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) this.onElegir(inicio.hit.i);
      punteros.delete(e.pointerId); this._pell = 0;
      if (!punteros.size) { el.style.cursor = "grab"; giro = null; inicio = null; }
    };
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  zoom(f) { this.orbita.dist = Math.max(140, Math.min(1600, this.orbita.dist * f)); this.dibujar(); }

  _rayo(cx, cy) {
    const r = this.r.domElement.getBoundingClientRect();
    this._ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.cam);
    return this._ray;
  }
  /** Ficha (o tapa) bajo el puntero: { i } o null. */
  _fichaEn(cx, cy) {
    if (!this.geo) return null;
    const objs = this.fichas.map(f => f.mesh).concat(this.tapa ? [this.tapa] : []);
    const h = this._rayo(cx, cy).intersectObjects(objs, false)[0];
    if (!h) return null;
    return { i: h.object.userData.ficha ?? 0 };
  }
  /** Ángulo (0 = arriba, + horario) del puntero sobre el plano de las fichas. */
  _anguloEn(cx, cy) {
    const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(this.geo.N * CAPA_MM));
    const p = new THREE.Vector3();
    if (!this._rayo(cx, cy).ray.intersectPlane(plano, p)) return null;
    if (Math.hypot(p.x, p.y) < 6) return null;
    return Math.atan2(p.x, p.y) * 180 / Math.PI;
  }

  _tamano() {
    const w = Math.max(10, this.cont.clientWidth), h = Math.max(10, this.cont.clientHeight);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.dibujar();
  }

  /* ---------- modelo ---------- */

  _limpiar() {
    this.raiz.clear();
    this.recursos.forEach(r => r.dispose());
    this.recursos = [];
    this.fichas = [];
    this.texFichas = [];
    this.tapa = null;
  }
  _mat(M, o) { const m = new M(o); this.recursos.push(m); return m; }
  _geo(g) { this.recursos.push(g); return g; }
  _tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.recursos.push(t); return t; }

  /**
   * Carga el modelo. `lienzos` = { base, tapa, fichas: [{ c, caja }] } (arte.js, modo "3d").
   * Conserva los ángulos si la cantidad de fichas no cambia.
   */
  setModelo(geo, lienzos, colorPapel = "#fbf8f2") {
    const mismoN = this.geo && this.geo.N === geo.N && this.ang.length === geo.N;
    this._limpiar();
    this.geo = geo;
    if (!mismoN) this.ang = new Array(geo.N).fill(0);
    const papel = this._mat(THREE.MeshLambertMaterial, { color: new THREE.Color(colorPapel) });
    const borde = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.3 });

    // Base: B1 (con su dibujo) y B2 detrás, como un cartón de 1,2 mm.
    const forma = new THREE.Shape();
    const x0 = -EJE[0], y0 = EJE[1], rr = 3;
    const rect = (s) => {
      s.moveTo(x0 + rr, y0); s.lineTo(x0 + B_ANCHO - rr, y0); s.quadraticCurveTo(x0 + B_ANCHO, y0, x0 + B_ANCHO, y0 - rr);
      s.lineTo(x0 + B_ANCHO, y0 - B_ALTO + rr); s.quadraticCurveTo(x0 + B_ANCHO, y0 - B_ALTO, x0 + B_ANCHO - rr, y0 - B_ALTO);
      s.lineTo(x0 + rr, y0 - B_ALTO); s.quadraticCurveTo(x0, y0 - B_ALTO, x0, y0 - B_ALTO + rr);
      s.lineTo(x0, y0 - rr); s.quadraticCurveTo(x0, y0, x0 + rr, y0);
    };
    rect(forma);
    const cuerpo = this._geo(new THREE.ExtrudeGeometry(forma, { depth: GROSOR_BASE, bevelEnabled: false, curveSegments: 6 }));
    cuerpo.translate(0, 0, -GROSOR_BASE);
    this.raiz.add(new THREE.Mesh(cuerpo, this._mat(THREE.MeshLambertMaterial, { color: 0xe8dccb })));
    const cara = this._geo(new THREE.ShapeGeometry(forma, 6));
    this._uv(cara, (x, y) => [(x - x0) / B_ANCHO, 1 - (y0 - y) / B_ALTO]);
    this.texBase = this._tex(lienzos.base);
    const mBase = new THREE.Mesh(cara, this._mat(THREE.MeshLambertMaterial, { map: this.texBase, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    mBase.position.z = 0.02;
    this.base = mBase;
    this.raiz.add(mBase);

    // Arandela R1 detrás (se ve si se gira la cámara).
    const ar = this._geo(new THREE.RingGeometry(HUECO, 9, 40));
    const mAr = new THREE.Mesh(ar, this._mat(THREE.MeshLambertMaterial, { color: 0xf3ede4, side: THREE.DoubleSide }));
    mAr.position.z = -GROSOR_BASE - 0.3;
    this.arandela = mAr;
    this.raiz.add(mAr);

    // Fichas: forma con textura propia; reverso del color del papel.
    geo.fichas.forEach((f, i) => {
      const { c, caja } = lienzos.fichas[i];
      const s = new THREE.Shape(f.contorno.map(([x, y]) => new THREE.Vector2(x, -y)));
      const g = this._geo(new THREE.ShapeGeometry(s));
      this._uv(g, (x, y) => [(x - caja.x0) / caja.w, 1 - (-y - caja.y0) / caja.h]);
      const tex = this._tex(c);
      this.texFichas[i] = tex;
      const frente = this._mat(THREE.MeshLambertMaterial, { map: tex, side: THREE.FrontSide });
      const reverso = this._mat(THREE.MeshLambertMaterial, { color: new THREE.Color(colorPapel), side: THREE.BackSide });
      const grupo = new THREE.Group();
      const m1 = new THREE.Mesh(g, frente), m2 = new THREE.Mesh(g, reverso);
      m1.userData.ficha = i; m2.userData.ficha = i;
      const lg = this._geo(new THREE.BufferGeometry().setFromPoints(f.contorno.map(([x, y]) => new THREE.Vector3(x, -y, 0.01))));
      grupo.add(m1, m2, new THREE.LineLoop(lg, borde));
      grupo.userData.z = (f.capa + 1) * CAPA_MM;
      grupo.position.z = grupo.userData.z;
      this.raiz.add(grupo);
      this.fichas.push({ g: grupo, mesh: m1, i });
    });

    // Tapa T1 (gira con H1) y broche.
    const zTapa = geo.N * CAPA_MM + 0.3;
    const gt = this._geo(new THREE.CircleGeometry(CENTRO, 96));
    this.texTapa = this._tex(lienzos.tapa);
    const tapa = new THREE.Mesh(gt, this._mat(THREE.MeshLambertMaterial, { map: this.texTapa }));
    tapa.userData.ficha = 0;
    const gTapa = new THREE.Group();
    const lt = this._geo(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 97 }, (_, k) => new THREE.Vector3(CENTRO * Math.cos(k * Math.PI / 48), CENTRO * Math.sin(k * Math.PI / 48), 0.01))));
    gTapa.add(tapa, new THREE.Line(lt, borde));
    gTapa.position.z = zTapa;
    gTapa.userData.z = zTapa;
    this.tapa = tapa; this.gTapa = gTapa;
    this.raiz.add(gTapa);
    const cabeza = this._geo(new THREE.SphereGeometry(4.6, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2));
    cabeza.rotateX(Math.PI / 2);
    cabeza.scale(1, 1, 0.45);
    const broche = new THREE.Mesh(cabeza, this._mat(THREE.MeshPhongMaterial, { color: 0xc9a24a, shininess: 70, specular: 0x886633 }));
    broche.position.z = zTapa + 0.05;
    broche.userData.z = broche.position.z;
    this.broche = broche;
    this.raiz.add(broche);
    // Sombra suave bajo la base (en la «mesa» detrás).
    this._aplicar(false);
  }

  _uv(g, fn) {
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const [u, v] = fn(pos.getX(i), pos.getY(i)); uv.setXY(i, u, v); }
    uv.needsUpdate = true;
  }

  /** Cambia solo las texturas (al editar textos, colores o fotos). */
  setTexturas(lienzos) {
    if (!this.geo) return;
    if (lienzos.base && this.texBase) { this.texBase.image = lienzos.base; this.texBase.needsUpdate = true; }
    if (lienzos.tapa && this.texTapa) { this.texTapa.image = lienzos.tapa; this.texTapa.needsUpdate = true; }
    (lienzos.fichas || []).forEach((l, i) => { const t = this.texFichas[i]; if (t && l) { t.image = l.c; t.needsUpdate = true; } });
    this.dibujar();
  }

  /* ---------- giro ---------- */

  get a1() { return this.ang[0] || 0; }
  /** Ficha que queda descubierta arriba (índice 0…N−1). */
  actual() {
    if (!this.geo) return 0;
    return Math.max(0, Math.min(this.geo.N - 1, Math.round(-this.a1 / this.geo.paso)));
  }
  /** Lleva H1 a `a1` de inmediato (con pasos menores que «paso»). */
  setA1(a1) {
    if (!this.geo) return;
    cancelAnimationFrame(this._anim);
    llevar(this.ang, a1, this.geo.paso);
    this._aplicar(true);
  }
  /** Anima H1 hasta `a1` (grados por segundo). */
  animarA1(a1, vel = 220) {
    if (!this.geo) return;
    cancelAnimationFrame(this._anim);
    const fin = Math.min(0, Math.max(-this.geo.paso * (this.geo.N - 1), a1));
    let t0 = performance.now();
    const paso = (t) => {
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      const act = this.ang[0], d = fin - act, mov = Math.sign(d) * Math.min(Math.abs(d), vel * dt);
      llevar(this.ang, act + mov, this.geo.paso);
      this._aplicar(true);
      if (Math.abs(fin - this.ang[0]) > 1e-6) this._anim = requestAnimationFrame(paso);
    };
    this._anim = requestAnimationFrame(paso);
  }
  abrir() { this.animarA1(-this.geo.paso * (this.geo.N - 1)); }
  cerrar() { this.animarA1(0); }
  avanzar(n = 1) {
    const k = Math.max(0, Math.min(this.geo.N - 1, this.actual() + n));
    this.animarA1(-this.geo.paso * k, 160);
  }
  /** Ángulos actuales (copia). */
  angulos() { return this.ang.slice(); }
  /** Pone los ángulos tal cual (para miniaturas). */
  setAngulos(ang) { this.ang = ang.slice(); arrastrar(this.ang, this.ang[0], this.geo.paso); this._aplicar(false); }

  /** Armado 0–1: las piezas bajan una a una (R1, H_N … H1, T1, broche). */
  setArmado(t) { this.armado = Math.max(0, Math.min(1, t)); this._aplicar(false); }

  _aplicar(avisar) {
    if (!this.geo) { this.dibujar(); return; }
    const N = this.geo.N, orden = [];
    orden.push({ o: this.arandela, z: this.arandela.position.z, atras: true });
    for (let k = N - 1; k >= 0; k--) orden.push({ o: this.fichas[k].g, z: this.fichas[k].g.userData.z, ficha: k });
    orden.push({ o: this.gTapa, z: this.gTapa.userData.z, tapa: true });
    orden.push({ o: this.broche, z: this.broche.userData.z });
    const M = orden.length, t = this.armado * M;
    orden.forEach((p, j) => {
      const u = Math.max(0, Math.min(1, t - j)), e = 1 - Math.pow(1 - u, 3);
      p.o.visible = u > 0;
      const alto = (1 - e) * 140;
      p.o.position.z = p.atras ? p.z - alto : p.z + alto;
      p.o.position.x = (1 - e) * (p.atras ? 0 : 30);
      const giro = p.ficha != null ? this.ang[p.ficha] : p.tapa ? this.ang[0] : 0;
      p.o.rotation.z = -(giro + (1 - e) * 35) * Math.PI / 180;
    });
    this.dibujar();
    if (avisar && this.onCambio) this.onCambio({ a1: this.ang[0], ang: this.ang.slice(), actual: this.actual() });
  }

  /* ---------- dibujo ---------- */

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

  /** Lienzo con la vista actual (miniatura, hoja de instrucciones). */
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
    cancelAnimationFrame(this._anim);
    this._ro.disconnect();
    this._limpiar();
    this.r.dispose();
    this.r.domElement.remove();
  }
}
