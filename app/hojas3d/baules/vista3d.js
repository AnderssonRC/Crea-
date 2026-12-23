// vista3d.js — el baúl en 3D (Three.js): la red se pliega panel por panel.
// «armado» (0–1) dobla la red paso a paso; «abrir» (0–1) levanta tapas,
// desliza cajones o deja caer las paredes de la caja sorpresa.
// Se gira arrastrando y se acerca con la rueda o pellizcando.

import * as THREE from "../../../vendor/three.module.min.js";
import { doblar, colocacion, mul, traslacion, aplicar, DESPLAZA, segmentos } from "./modelos.js?v=20261218";

export class VistaBaul {
  constructor(contenedor, { interactivo = true, fondo = 0xf1e9de } = {}) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setClearColor(fondo, 1);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;" + (interactivo ? "cursor:grab;" : "");
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 800);
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0xcdbba8, 1.65));
    const sol = new THREE.DirectionalLight(0xffffff, 1.35);
    sol.position.set(30, 60, -45);
    this.escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xfff1e0, 0.45);
    relleno.position.set(-40, 20, 30);
    this.escena.add(relleno);
    this.raiz = new THREE.Group();
    this.escena.add(this.raiz);

    this.orbita = { az: Math.PI - 0.62, el: 0.52, dist: 60, objetivo: new THREE.Vector3() };
    this.armado = 1; this.abrir = 0;
    this.geo = null;
    this.grupos = [];       // { g, pieza, panel }
    this.texturas = [];
    this.recursos = [];
    this.onElegir = null;   // (caraId) => …
    this._ray = new THREE.Raycaster();
    if (interactivo) this._eventos();
    this._ro = new ResizeObserver(() => this._tamano());
    this._ro.observe(contenedor);
    this._tamano();
  }

  _eventos() {
    const el = this.r.domElement;
    const punteros = new Map();
    let inicio = null;
    el.addEventListener("pointerdown", (e) => {
      inicio = { x: e.clientX, y: e.clientY, n: punteros.size };
      el.setPointerCapture(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      el.style.cursor = "grabbing";
    });
    el.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) return;
      const prev = punteros.get(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (punteros.size >= 2) {
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (this._pell) this.zoom(this._pell / d);
        this._pell = d;
        return;
      }
      this.orbita.az -= (e.clientX - prev[0]) * 0.008;
      this.orbita.el = Math.max(-0.2, Math.min(1.45, this.orbita.el + (e.clientY - prev[1]) * 0.006));
      this.dibujar();
    });
    el.addEventListener("pointerup", (e) => {
      if (!inicio || inicio.n || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 5 || !this.onElegir) return;
      const id = this.caraEn(e.clientX, e.clientY);
      if (id) this.onElegir(id);
    });
    const fin = (e) => { punteros.delete(e.pointerId); this._pell = 0; if (!punteros.size) el.style.cursor = "grab"; };
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  zoom(f) { this.orbita.dist = Math.max(this.distMin || 8, Math.min(this.distMax || 300, this.orbita.dist * f)); this.dibujar(); }

  _tamano() {
    const w = Math.max(10, this.cont.clientWidth), h = Math.max(10, this.cont.clientHeight);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.dibujar();
  }

  _limpiar() {
    this.raiz.clear();
    this.recursos.forEach(r => r.dispose());
    this.recursos = [];
    this.grupos = [];
    this.texturas = [];
  }
  _mat(M, o) { const m = new M(o); this.recursos.push(m); return m; }

  /** Carga un modelo construido (modelos.js) con la textura de cada pieza (arte.js, modo "3d"). */
  setModelo(geo, lienzos, colorPapel = "#fbf8f2", { centrar = true } = {}) {
    this._limpiar();
    this.geo = geo;
    if (!geo) { this.dibujar(); return; }
    const papel = new THREE.Color(colorPapel);
    const linea = this._mat(THREE.LineBasicMaterial, { color: 0x3a2a1e, transparent: true, opacity: 0.35 });
    const acetato = this._mat(THREE.MeshLambertMaterial, { color: 0xe4f3ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    geo.piezas.forEach((pieza, pi) => {
      const tex = new THREE.CanvasTexture(lienzos[pi]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.recursos.push(tex);
      this.texturas[pi] = tex;
      const frente = this._mat(THREE.MeshLambertMaterial, { map: tex, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      const reverso = this._mat(THREE.MeshLambertMaterial, { color: papel, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      const c = pieza.caja;
      const { cortes, dobleces } = segmentos(pieza);
      const lineasDe = new Map();
      for (const s of [...cortes, ...dobleces]) { if (!lineasDe.has(s[2])) lineasDe.set(s[2], []); lineasDe.get(s[2]).push(s); }
      for (const p of pieza.paneles) {
        const forma = new THREE.Shape(p.pts.map(q => new THREE.Vector2(q[0], q[1])));
        for (const h of p.agujeros) forma.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
        const g = new THREE.ShapeGeometry(forma);
        const pos = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - c.minX) / c.w, (pos.getY(i) - c.minY) / c.h);
        uv.needsUpdate = true;
        this.recursos.push(g);
        const grupo = new THREE.Group();
        grupo.matrixAutoUpdate = false;
        const m1 = new THREE.Mesh(g, frente), m2 = new THREE.Mesh(g, reverso);
        m1.userData.cara = p.tipo !== "pestana" ? p.cara || null : null;
        m2.userData.cara = null;
        grupo.add(m1, m2);
        const segs = lineasDe.get(p.i);
        if (segs) {
          const arr = [];
          for (const s of segs) arr.push(s[0][0], s[0][1], 0, s[1][0], s[1][1], 0);
          const lg = new THREE.BufferGeometry();
          lg.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
          this.recursos.push(lg);
          grupo.add(new THREE.LineSegments(lg, linea));
        }
        if (p.ventana) for (const h of p.agujeros) {
          const ag = new THREE.ShapeGeometry(new THREE.Shape(h.map(q => new THREE.Vector2(q[0], q[1]))));
          ag.translate(0, 0, -0.01);
          this.recursos.push(ag);
          grupo.add(new THREE.Mesh(ag, acetato));
        }
        this.raiz.add(grupo);
        this.grupos.push({ g: grupo, pieza, panel: p });
      }
    });
    // Sombra suave en la mesa, del tamaño de la caja cerrada.
    const caja = this._cajaCerrada();
    const sc = document.createElement("canvas"); sc.width = sc.height = 128;
    const sx = sc.getContext("2d"), gr = sx.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, "rgba(60,40,25,0.42)"); gr.addColorStop(1, "rgba(60,40,25,0)");
    sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
    const st = new THREE.CanvasTexture(sc); this.recursos.push(st);
    const sg = new THREE.PlaneGeometry(1, 1); this.recursos.push(sg);
    const sombra = new THREE.Mesh(sg, this._mat(THREE.MeshBasicMaterial, { map: st, transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.set((caja.min.x + caja.max.x) / 2, caja.min.y - 0.02, (caja.min.z + caja.max.z) / 2);
    sombra.scale.set((caja.max.x - caja.min.x) * 1.9 + 4, (caja.max.z - caja.min.z) * 1.9 + 4, 1);
    this.raiz.add(sombra);
    if (centrar) {
      const ctr = new THREE.Vector3(); caja.getCenter(ctr);
      const tam = caja.getSize(new THREE.Vector3()).length();
      this.orbita.objetivo.copy(ctr);
      this.orbita.dist = tam * 2.4 + 6;
      this.distMin = tam * 0.8; this.distMax = tam * 8 + 40;
    }
    this._aplicar();
  }

  /** Cambia solo las texturas (al decorar), sin rehacer la geometría. */
  setTexturas(lienzos) {
    lienzos.forEach((c, i) => { const t = this.texturas[i]; if (t) { t.image = c; t.needsUpdate = true; } });
    this.dibujar();
  }

  setPapel(colorPapel) {
    for (const { g } of this.grupos) g.children[1] && g.children[1].material && g.children[1].material.color && g.children[1].material.color.set(colorPapel);
    this.dibujar();
  }

  setEstado(armado, abrir) { this.armado = armado; this.abrir = abrir; this._aplicar(); }

  _cajaCerrada() {
    const b = new THREE.Box3();
    if (!this.geo) return b;
    for (const pieza of this.geo.piezas) {
      const Ms = doblar(pieza, 1, 0), G = colocacion(pieza, 0);
      pieza.paneles.forEach((p, i) => p.pts.forEach(q => { const v = aplicar(mul(G, Ms[i]), [q[0], q[1], 0]); b.expandByPoint(new THREE.Vector3(v[0], v[1], v[2])); }));
    }
    return b;
  }

  _aplicar() {
    if (!this.geo) { this.dibujar(); return; }
    const porPieza = new Map();
    for (const pieza of this.geo.piezas) porPieza.set(pieza, { Ms: doblar(pieza, this.armado, this.abrir), G: colocacion(pieza, this.abrir * (this.armado >= 0.999 ? 1 : 0)) });
    for (const { g, pieza, panel } of this.grupos) {
      const { Ms, G } = porPieza.get(pieza);
      let M = mul(G, Ms[panel.i]);
      if (panel.capa) M = mul(M, traslacion(0, 0, -panel.capa * DESPLAZA));
      g.matrix.fromArray(M);
      g.matrixWorldNeedsUpdate = true;
    }
    this.dibujar();
  }

  dibujar() {
    if (this._pendiente) return;
    this._pendiente = requestAnimationFrame(() => { this._pendiente = 0; this._render(); });
  }
  _render() {
    const o = this.orbita;
    this.cam.position.set(
      o.objetivo.x + o.dist * Math.cos(o.el) * Math.sin(o.az),
      o.objetivo.y + o.dist * Math.sin(o.el),
      o.objetivo.z + o.dist * Math.cos(o.el) * Math.cos(o.az));
    this.cam.lookAt(o.objetivo);
    this.r.render(this.escena, this.cam);
  }

  /** Id de la cara bajo el punto de la pantalla, o null. */
  caraEn(cx, cy) {
    const r = this.r.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this._ray.setFromCamera(p, this.cam);
    const hits = this._ray.intersectObjects(this.raiz.children, true).filter(h => h.object.isMesh && h.object.material && h.object.material.map !== undefined && !h.object.material.transparent);
    for (const h of hits) {
      if (h.object.material.side === THREE.BackSide) return null;
      return h.object.userData.cara || null;
    }
    return null;
  }

  /** Lienzo con la vista actual (para la miniatura y la hoja de instrucciones). */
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
  foto(ancho = 360) { return this.lienzo(ancho).toDataURL("image/jpeg", 0.8); }

  destruir() {
    cancelAnimationFrame(this._pendiente);
    this._ro.disconnect();
    this._limpiar();
    this.r.dispose();
    this.r.domElement.remove();
  }
}
