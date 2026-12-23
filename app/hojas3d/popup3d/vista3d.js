// vista3d.js — cuaderno en 3D (Three.js) con las piezas montadas.
// Un deslizador abre y cierra el cuaderno (0° a 180°); se gira arrastrando
// y se acerca con la rueda. Los cálculos van en el sistema del cuaderno de
// piezas.js (lomo = y, hoja derecha = +x, arriba = +z) y se pasan a Three.

import * as THREE from "../../../vendor/three.module.min.js";
import { texturasTarjeta } from "./piezas.js";

const aThree = (v) => new THREE.Vector3(v[0], v[2], -v[1]);
const suma = (...vs) => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const por = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const Y = [0, 1, 0];

/** Cuadrilátero que se recoloca en cada ángulo. */
function cuadro(materiales, uv = [0, 0, 1, 1]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  const [u0, v0, u1, v1] = uv;
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mallas = materiales.map(m => new THREE.Mesh(g, m));
  return {
    mallas,
    /** Esquinas: O, O + A·la, O + A·la + B·lb, O + B·lb (normal = A × B). */
    poner(O, A, la, B, lb) {
      const p = g.attributes.position.array;
      const pts = [O, suma(O, por(A, la)), suma(O, por(A, la), por(B, lb)), suma(O, por(B, lb))];
      pts.forEach((q, i) => { const t = aThree(q); p[i * 3] = t.x; p[i * 3 + 1] = t.y; p[i * 3 + 2] = t.z; });
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    }
  };
}

/** Lienzo de silueta (blanco = papel) para el reverso de las piezas. */
function silueta(c) {
  const s = document.createElement("canvas");
  s.width = c.width; s.height = c.height;
  const ctx = s.getContext("2d");
  ctx.drawImage(c, 0, 0);
  const im = ctx.getImageData(0, 0, s.width, s.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; d[i] = d[i + 1] = d[i + 2] = a; d[i + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  return s;
}

/**
 * Hoja del cuaderno con su mitad del suelo impreso pegada contra el lomo.
 * El lienzo se ve desde arriba: a la izquierda el borde exterior (hoja
 * izquierda) o el lomo (hoja derecha); abajo, el borde inferior.
 */
function hojaConSuelo(W, H, S, lado) {
  const K = 36, c = papel(W, H, K), ctx = c.getContext("2d");
  const KA = S.arte.height / S.fh;
  const dx = lado === "izq" ? (W - S.fw) * K : 0, dy = (H - S.oy - S.fh) * K;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(S.arte, lado === "izq" ? 0 : S.fw * KA, 0, S.fw * KA, S.fh * KA, dx, dy, S.fw * K, S.fh * K);
  return c;
}

const cmTxt = (v) => (Math.round(v * 10) / 10).toString().replace(".", ",") + " cm";

/** Papel cuadriculado del cuaderno. */
function papel(W, H, K = 24) {
  const c = document.createElement("canvas");
  c.width = Math.round(W * K); c.height = Math.round(H * K);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fffdf8"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "rgba(90,140,200,0.22)"; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 0.5) { ctx.moveTo(x * K + 0.5, 0); ctx.lineTo(x * K + 0.5, c.height); }
  for (let y = 0; y <= H; y += 0.5) { ctx.moveTo(0, y * K + 0.5); ctx.lineTo(c.width, y * K + 0.5); }
  ctx.stroke();
  return c;
}

export class Vista3D {
  constructor(contenedor) {
    this.cont = contenedor;
    this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setClearColor(0xf1e9de, 1);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    contenedor.appendChild(this.r.domElement);

    this.escena = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 600);
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0xcdbba8, 1.7));
    const sol = new THREE.DirectionalLight(0xffffff, 1.5);
    sol.position.set(-25, 50, 40);
    this.escena.add(sol);
    this.raiz = new THREE.Group();
    this.escena.add(this.raiz);

    this.orbita = { az: 0, el: 0.72, dist: 70, objetivo: new THREE.Vector3(0, 2, 0) };
    this.angulo = 180;
    this.manual = 1;       // 0 = piezas manuales acostadas, 1 = levantadas
    this.piezas = [];
    this.manuales = [];
    this.recursos = [];
    this.anclas = [];      // medidas sobre cada pieza: { id, nombre, texto, p }
    this.medidas = true;
    this.onElegir = null;  // (id) => … al hacer clic en una pieza
    this.capaEtq = document.createElement("div");
    this.capaEtq.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;";
    if (getComputedStyle(contenedor).position === "static") contenedor.style.position = "relative";
    contenedor.appendChild(this.capaEtq);
    this._ray = new THREE.Raycaster();
    this._eventos();
    this._ro = new ResizeObserver(() => this._tamano());
    this._ro.observe(contenedor);
    this._tamano();
  }

  _eventos() {
    const el = this.r.domElement;
    let arrastre = null;
    const punteros = new Map();
    let inicio = null;
    el.addEventListener("pointerdown", (e) => {
      inicio = { x: e.clientX, y: e.clientY, n: punteros.size };
      el.setPointerCapture(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      arrastre = { x: e.clientX, y: e.clientY };
      el.style.cursor = "grabbing";
    });
    el.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) return;
      const prev = punteros.get(e.pointerId);
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (punteros.size >= 2) {
        // Pellizco: acercar / alejar.
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (this._pell) this.zoom(this._pell / d);
        this._pell = d;
        return;
      }
      if (!arrastre) return;
      this.orbita.az -= (e.clientX - prev[0]) * 0.008;
      this.orbita.el = Math.max(0.08, Math.min(1.5, this.orbita.el + (e.clientY - prev[1]) * 0.006));
      this.dibujar();
    });
    el.addEventListener("pointerup", (e) => {
      // Clic sin arrastrar: ¿qué pieza se tocó?
      if (!inicio || inicio.n || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 5 || !this.onElegir) return;
      const id = this.piezaEn(e.clientX, e.clientY);
      if (id) this.onElegir(id, e.clientX, e.clientY);
    });
    const fin = (e) => { punteros.delete(e.pointerId); this._pell = 0; if (!punteros.size) { arrastre = null; el.style.cursor = "grab"; } };
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  zoom(f) {
    this.orbita.dist = Math.max(15, Math.min(220, this.orbita.dist * f));
    this.dibujar();
  }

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
    this.piezas = [];
    this.manuales = [];
    this.anclas = [];
  }

  _textura(c) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.recursos.push(t);
    return t;
  }
  _mat(o) { const m = new THREE.MeshLambertMaterial(o); this.recursos.push(m); return m; }

  /** Pieza de papel con frente (textura) y reverso blanco. */
  _papel(lienzo, uv, id = null) {
    const frente = this._mat({ map: this._textura(lienzo), alphaTest: 0.5, side: THREE.FrontSide });
    const reverso = this._mat({ color: 0xfbf8f2, alphaMap: this._textura(silueta(lienzo)), alphaTest: 0.5, side: THREE.BackSide });
    const q = cuadro([frente, reverso], uv);
    q.mallas.forEach(m => { m.userData.id = id; this.raiz.add(m); });
    return q;
  }

  /** Carga un montaje de piezas.js (y la medida del cuaderno). */
  setModelo(montaje) {
    this._limpiar();
    if (!montaje) { this.dibujar(); return; }
    const { W, H } = montaje;
    this.W = W; this.H = H;
    this.mecanismo = montaje.mecanismo;

    // Tapas y hojas.
    const tapa = this._mat({ color: 0x7a4a2c, side: THREE.DoubleSide });
    let hojaD, hojaI;
    if (montaje.suelo && montaje.suelo.arte) {
      hojaI = this._mat({ map: this._textura(hojaConSuelo(W, H, montaje.suelo, "izq")), side: THREE.DoubleSide });
      hojaD = this._mat({ map: this._textura(hojaConSuelo(W, H, montaje.suelo, "der")), side: THREE.DoubleSide });
    } else {
      hojaI = hojaD = this._mat({ map: this._textura(papel(W, H)), side: THREE.DoubleSide });
    }
    this.tapaD = cuadro([tapa]); this.tapaI = cuadro([tapa]);
    this.hojaD = cuadro([hojaD]); this.hojaI = cuadro([hojaI]);
    [this.tapaD, this.tapaI, this.hojaD, this.hojaI].forEach(q => q.mallas.forEach(m => this.raiz.add(m)));

    if (montaje.mecanismo === "escalon") {
      const T = montaje.tarjeta;
      if (T) {
        const tx = texturasTarjeta(T);
        this.tarjeta = {
          T,
          fondo: cuadro([this._mat({ map: this._textura(tx.fondo), alphaTest: 0.5 })]),
          suelo: cuadro([this._mat({ map: this._textura(tx.suelo), alphaTest: 0.5 })]),
          frente: tx.frente ? this._papel(tx.frente) : null,
          techo: tx.techo ? this._papel(tx.techo) : null
        };
        [this.tarjeta.fondo, this.tarjeta.suelo].forEach(q => q.mallas.forEach(m => this.raiz.add(m)));
      } else this.tarjeta = null;
    } else {
      this.tarjeta = null;
      this.alfa = (montaje.alfa || 70) * Math.PI / 180;
      for (const c of montaje.capas3d) {
        const f = c.figura, corte = f.wL / f.ancho;
        this.piezas.push({
          f, y0: c.y0, id: c.id,
          izq: this._papel(f.arte, [0, 0, corte, 1], c.id),
          der: this._papel(f.arte, [corte, 0, 1, 1], c.id)
        });
      }
      // Figuras de pie y solapas (se levantan a mano).
      this.suelo = montaje.suelo || null;
      for (const m of montaje.manuales || []) {
        if (m.tipo === "pie") this.manuales.push({ ...m, q: this._papel(m.f.arte, undefined, m.el.id) });
        else if (m.arte) this.manuales.push({ ...m, q: this._papel(m.arte, [1, 1, 0, 0], m.el.id) });
      }
    }
    this.vistaInicial();
    this.setAngulo(this.angulo);
  }

  vistaInicial() {
    const W = this.W || 20, H = this.H || 27;
    if (this.mecanismo === "escalon") {
      this.orbita = { az: Math.PI / 2 - 0.35, el: 0.42, dist: Math.max(W, H) * 2.4, objetivo: new THREE.Vector3(W * 0.3, 5, 0) };
    } else {
      this.orbita = { az: -0.28, el: 0.62, dist: Math.max(W, H) * 2.5, objetivo: new THREE.Vector3(0, 3, 0) };
    }
    this.dibujar();
  }

  /** Ángulo de apertura del cuaderno, en grados (0 = cerrado, 180 = plano). */
  setAngulo(g) {
    this.angulo = Math.max(0, Math.min(180, g));
    if (!this.hojaD) { this.dibujar(); return; }
    const W = this.W, H = this.H;
    const psi = Math.max(0.004, this.angulo * Math.PI / 360);
    const uR = [Math.sin(psi), 0, Math.cos(psi)], uL = [-Math.sin(psi), 0, Math.cos(psi)];
    const nR = [-Math.cos(psi), 0, Math.sin(psi)], nL = [Math.cos(psi), 0, Math.sin(psi)];
    const m = 0.45, g0 = 0.18;
    // Hojas y tapas (la tapa sobresale un poco y va detrás de la hoja).
    this.hojaD.poner([0, 0, 0], uR, W, Y, H);
    this.hojaI.poner(por(uL, W), por(uL, -1), W, Y, H);
    this.tapaD.poner(suma(por(nR, -g0), [0, -m, 0]), uR, W + m, Y, H + 2 * m);
    this.tapaI.poner(suma(por(uL, W + m), por(nL, -g0), [0, -m, 0]), por(uL, -1), W + m, Y, H + 2 * m);

    if (this.tarjeta) {
      const { T } = this.tarjeta, ys = (H - T.Wc) / 2, e = 0.04;
      this.tarjeta.fondo.poner(suma([0, ys, 0], por(nL, e)), Y, T.Wc, uL, T.D);
      this.tarjeta.suelo.poner(suma([0, ys, 0], por(uR, T.D), por(nR, e)), Y, T.Wc, por(uR, -1), T.D);
      if (this.tarjeta.frente) {
        const y1 = ys + T.x0;
        this.tarjeta.frente.poner(suma([0, y1, 0], por(uR, T.a)), Y, T.w, uL, T.a + T.e);
        this.tarjeta.techo.poner(suma([0, y1, 0], por(uR, T.a), por(uL, T.a)), Y, T.w, por(uR, -1), T.a);
      }
    }

    const sa = Math.sin(this.alfa || 1.2), ca = Math.cos(this.alfa || 1.2);
    const l1 = [sa * uR[0], ca, sa * uR[2]], l2 = [sa * uL[0], ca, sa * uL[2]];
    const c = norm([0, -sa * Math.cos(psi), ca]);
    const anclas = [];
    for (const p of this.piezas) {
      const P = [0, p.y0, 0];
      p.der.poner(P, l1, p.f.wR, c, p.f.alto);
      p.izq.poner(suma(P, por(l2, p.f.wL)), por(l2, -1), p.f.wL, c, p.f.alto);
      anclas.push({ id: p.id, nombre: p.f.nombre, ancho: p.f.ancho, alto: p.f.alto, p: suma(P, por(c, p.f.alto)) });
    }

    // Piezas manuales: se ubican sobre su hoja y giran sobre su doblez.
    if (this.manuales.length && this.suelo) {
      const S = this.suelo;
      for (const m of this.manuales) {
        const cx = m.tipo === "pie" ? m.el.x : m.el.x;
        const der = cx >= S.fw;
        const u = der ? uR : uL, n = der ? nR : nL;
        const A = der ? uR : por(uL, -1);         // «derecha» vista desde el estudiante
        const punto = (xs, ys) => suma([0, S.oy + S.fh - ys, 0], por(u, der ? xs - S.fw : S.fw - xs), por(n, 0.04));
        if (m.tipo === "pie") {
          const th = this.manual * Math.PI / 2;
          const B = suma(por(Y, Math.cos(th)), por(n, Math.sin(th)));
          const O = punto(m.el.x - m.f.wL, m.el.y);
          m.q.poner(O, A, m.f.ancho, B, m.f.alto);
          anclas.push({ id: m.el.id, nombre: m.el.nombre, ancho: m.f.ancho, alto: m.f.alto, p: suma(O, por(A, m.f.ancho / 2), por(B, m.f.alto)) });
        } else {
          const th = this.manual * Math.PI * 0.62, w = m.el.alto, h = m.el.h;
          const B = suma(por(Y, -Math.cos(th)), por(n, Math.sin(th)));
          const O = punto(m.el.x + w / 2, m.el.y - h / 2);
          m.q.poner(O, por(A, -1), w, B, h);
          anclas.push({ id: m.el.id, nombre: m.el.nombre, ancho: w, alto: h, p: suma(O, por(A, -w / 2), por(B, h)) });
        }
      }
    }

    this.anclas = anclas;
    // Mostrar con la hoja derecha siempre apoyada en la mesa.
    this.raiz.rotation.set(0, 0, psi - Math.PI / 2);
    this.raiz.position.set(0, 0, H / 2);
    this.dibujar();
  }

  /** Cuánto se levantan las piezas manuales (0 = acostadas, 1 = de pie / solapas abiertas). */
  setManual(t) {
    this.manual = Math.max(0, Math.min(1, t));
    this.setAngulo(this.angulo);
  }

  dibujar() {
    if (this._pendiente) return;
    this._pendiente = requestAnimationFrame(() => {
      this._pendiente = 0;
      this._render();
    });
  }

  _render() {
    const o = this.orbita;
    this.cam.position.set(
      o.objetivo.x + o.dist * Math.cos(o.el) * Math.sin(o.az),
      o.objetivo.y + o.dist * Math.sin(o.el),
      o.objetivo.z + o.dist * Math.cos(o.el) * Math.cos(o.az)
    );
    this.cam.lookAt(o.objetivo);
    this.r.render(this.escena, this.cam);
    this._etiquetas();
  }

  /** Muestra u oculta las medidas sobre las piezas. */
  setMedidas(si) { this.medidas = !!si; this.dibujar(); }

  /** Etiquetas HTML con el ancho y el alto de cada pieza, sobre su punto más alto. */
  _etiquetas() {
    const capa = this.capaEtq, lista = this.medidas ? this.anclas || [] : [];
    while (capa.children.length > lista.length) capa.lastChild.remove();
    const w = this.cont.clientWidth, h = this.cont.clientHeight;
    const v = new THREE.Vector3();
    lista.forEach((a, i) => {
      let d = capa.children[i];
      if (!d) {
        d = document.createElement("button");
        d.type = "button";
        d.style.cssText = "position:absolute;transform:translate(-50%,-100%);pointer-events:auto;cursor:pointer;border:1px solid rgba(90,64,44,.35);background:rgba(255,253,249,.94);border-radius:8px;padding:3px 8px;font:700 11.5px/1.3 Manrope,Arial,sans-serif;color:#3b2a1d;white-space:nowrap;box-shadow:0 2px 8px rgba(60,40,20,.18);text-align:center;";
        d.addEventListener("click", (ev) => { ev.stopPropagation(); if (this.onElegir && d.dataset.id) this.onElegir(d.dataset.id, ev.clientX, ev.clientY); });
        capa.appendChild(d);
      }
      const txt = (a.nombre ? a.nombre + "\n" : "") + "↔ " + cmTxt(a.ancho) + "  ↕ " + cmTxt(a.alto);
      if (d.dataset.txt !== txt) { d.textContent = ""; const b = document.createElement("b"); b.textContent = a.nombre || ""; d.append(b, document.createElement("br"), "↔ " + cmTxt(a.ancho) + "  ·  ↕ " + cmTxt(a.alto)); d.dataset.txt = txt; }
      d.dataset.id = a.id || "";
      d.title = "Ancho " + cmTxt(a.ancho) + " · alto " + cmTxt(a.alto) + (a.id ? " — clic para editar" : "");
      // Mismo cambio de ejes que las piezas (cuaderno → Three.js).
      const q = aThree(a.p);
      v.set(q.x, q.y, q.z).applyMatrix4(this.raiz.matrixWorld).project(this.cam);
      const fuera = v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1;
      d.style.display = fuera ? "none" : "block";
      d.style.left = ((v.x + 1) / 2) * w + "px";
      d.style.top = ((1 - v.y) / 2) * h - 6 + "px";
    });
  }

  /** Id de la pieza bajo el punto (coordenadas de pantalla), o null. */
  piezaEn(cx, cy) {
    const r = this.r.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this._ray.setFromCamera(p, this.cam);
    const hits = this._ray.intersectObjects(this.raiz.children, false);
    for (const h of hits) {
      // Ignora lo transparente del recorte (el material usa alphaTest).
      const m = h.object, mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (m.userData && m.userData.id) {
        if (mat && mat.map && mat.map.image && h.uv) {
          const img = mat.map.image, cx2 = Math.floor(h.uv.x * img.width), cy2 = Math.floor((1 - h.uv.y) * img.height);
          try { if (img.getContext("2d").getImageData(Math.max(0, Math.min(img.width - 1, cx2)), Math.max(0, Math.min(img.height - 1, cy2)), 1, 1).data[3] < 128) continue; } catch { /* sin lectura */ }
        }
        return m.userData.id;
      }
      // Lo primero que se toca es la hoja: no hay pieza ahí.
      if (!m.userData || !m.userData.id) return null;
    }
    return null;
  }

  /** Foto pequeña (JPEG) para la miniatura del artefacto. */
  foto(ancho = 360) {
    this._render();
    const src = this.r.domElement;
    const c = document.createElement("canvas");
    c.width = ancho; c.height = Math.round(ancho * 0.66);
    const ctx = c.getContext("2d");
    const esc = Math.max(c.width / src.width, c.height / src.height);
    const w = src.width * esc, h = src.height * esc;
    ctx.drawImage(src, (c.width - w) / 2, (c.height - h) / 2, w, h);
    return c.toDataURL("image/jpeg", 0.78);
  }

  destruir() {
    cancelAnimationFrame(this._pendiente);
    this._ro.disconnect();
    this._limpiar();
    this.capaEtq.remove();
    this.r.dispose();
    this.r.domElement.remove();
  }
}
