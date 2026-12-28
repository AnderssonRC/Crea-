// ra.js — realidad aumentada: el modelo 3D de pie sobre su lámina impresa.
// Lo usan lamina.html (las láminas que crean los docentes) y ra/imprenta (la primera prueba).
// El modelo no se descarga hasta que el estudiante toca un botón: los datos son suyos.

import { cargarMotor, unirHuellas } from "../arte/motor.js?v=20261223j";

const $ = (id) => document.getElementById(id), ua = navigator.userAgent;
const fallo = (t) => { $("error").textContent = t; $("error").hidden = !t; };

const CSS = `
.ra{position:fixed;inset:0;overflow:hidden;background:#120b07;touch-action:none;user-select:none;-webkit-user-select:none;}
.ra video,.ra canvas{position:absolute;left:0;top:0;max-width:none;}
.ra.pantalla{background:#f1e9de;} .ra.pantalla video{visibility:hidden;}
.ra .aviso{position:absolute;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:max-content;max-width:88vw;box-sizing:border-box;padding:9px 16px;border-radius:22px;background:rgba(29,17,10,.85);font-size:15px;font-weight:700;text-align:center;pointer-events:none;opacity:0;transition:opacity .3s;}
.ra.suelta .aviso{opacity:1;} .ra.pantalla .aviso{opacity:0;}
.ra .guia{position:absolute;left:50%;top:42%;width:min(78vw,52vh);aspect-ratio:1;transform:translate(-50%,-50%);border:3px dashed #fffaf2;border-radius:18px;box-sizing:border-box;pointer-events:none;}
.ra.viendo .guia,.ra.pantalla .guia{display:none;}
.ra .pie{position:absolute;left:0;right:0;bottom:0;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px));background:rgba(29,17,10,.88);display:flex;flex-direction:column;gap:9px;}
.ra .rotulo{text-align:center;font-size:17px;font-weight:700;line-height:1.3;}
.ra .fila{display:flex;gap:8px;justify-content:center;}
.ra .fila button{flex:1 1 0;max-width:210px;min-height:46px;padding:6px 8px;font-size:15px;line-height:1.15;background:#fffaf2;color:#2a1d14;}
.ra .recto{position:absolute;right:12px;bottom:calc(100% + 12px);min-height:44px;padding:6px 14px;font-size:15px;background:rgba(29,17,10,.85);color:#fffaf2;border:1.5px solid #ffd08a;} .ra .recto[hidden],.ra.pantalla .recto{display:none;}
.ra .fila button.suave{background:none;color:#ffd08a;border:1.5px solid #7a5230;}
`;

function mensajeCamara(e) {
  const n = e && e.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "La cámara está bloqueada. Actívala en los permisos de esta página, o toca «Ver sin cámara».";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "Este equipo no tiene cámara. Toca «Ver sin cámara».";
  if (n === "NotReadableError" || n === "AbortError") return "Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.";
  if (n === "SinCamara") return "Este navegador no permite usar la cámara. Abre el enlace en Chrome (en iPhone, en Safari) o toca «Ver sin cámara».";
  if (n === "SinModelo") return "El modelo de esta lámina ya no está disponible. Avísale a tu docente.";
  return "No se pudo abrir. Revisa tu conexión y vuelve a intentarlo.";
}

/* ---------- el modelo (se descarga una sola vez) ---------- */
let listo = null;
const traerModelo = (url, avance) => (listo = listo || (async () => {
  const [THREE, { OrbitControls }, { RoomEnvironment }, V, r] = await Promise.all([
    import("../../vendor/three.module.min.js"), import("../../vendor/three/OrbitControls.js"), import("../../vendor/three/RoomEnvironment.js"),
    import("./visor.js?v=20261227e"), fetch(url)]);
  if (!r.ok) throw Object.assign(new Error("Modelo: " + r.status), { name: r.status === 404 || r.status === 403 ? "SinModelo" : "Red" });
  let n = 0;
  const contar = new TransformStream({ transform(b, c) { n += b.length; avance(n); c.enqueue(b); } });
  const datos = await new Response(r.body.pipeThrough(contar).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return { THREE, OrbitControls, RoomEnvironment, V, ...(await V.leer(datos, "glb")) };
})().catch(e => { listo = null; throw e; }));

/* ---------- la escena, con o sin cámara ---------- */
async function abrir(conCamara, d) {
  if (!$("css-ra")) { const e = document.createElement("style"); e.id = "css-ra"; e.textContent = CSS; document.head.append(e); }
  const nodo = (tag, clase = "", texto = "") => { const n = document.createElement(tag); n.className = clase; n.textContent = texto; return n; };
  const boton = (texto, fn, clase = "") => { const b = nodo("button", clase, texto); b.type = "button"; b.onclick = fn; return b; };
  const raiz = nodo("div", "ra"), cam = nodo("video"), pie = nodo("div", "pie"), rotulo = nodo("div", "rotulo", "Descargando…");
  rotulo.setAttribute("role", "status");
  cam.muted = cam.playsInline = true; cam.setAttribute("playsinline", ""); cam.setAttribute("muted", "");
  pie.append(rotulo); raiz.append(cam, nodo("div", "guia"), nodo("div", "aviso", "Apunta al dibujo para volver a fijarlo"), pie); document.body.append(raiz);

  let vivo = true, flujo = null, ctl = null, huella = null, W = 0, H = 0, cuadro = 0, rearmar = 0, perdida = 0, r = null, orbita = null, listoYa = false;
  function cerrar() {
    vivo = false; cancelAnimationFrame(cuadro); clearTimeout(rearmar); clearTimeout(perdida);
    window.removeEventListener("resize", medir); document.removeEventListener("visibilitychange", alVolver);
    if (ctl) ctl.dispose(); if (flujo) flujo.getTracks().forEach(t => t.stop());
    if (orbita) orbita.dispose(); if (r) { r.dispose(); r.forceContextLoss(); } raiz.remove();
  }
  const alVolver = () => { if (!document.hidden && flujo) cam.play().catch(() => {}); };
  let medir = () => {};

  try {
    const bajada = traerModelo(d.modelo, (n) => { if (vivo && d.peso && !listoYa) rotulo.textContent = "Descargando… " + Math.min(100, Math.round(100 * n / d.peso)) + " %"; }); bajada.catch(() => {});
    if (conCamara) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("Sin cámara"), { name: "SinCamara" });
      huella = d.huella().then(t => unirHuellas([t]));
      huella.catch(() => {});
      flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } } });
      cam.srcObject = flujo;
      if (!cam.videoWidth) await new Promise(ok => cam.addEventListener("loadedmetadata", ok, { once: true }));
      await cam.play();
    }
    const { THREE, OrbitControls, RoomEnvironment, V, objeto, clips: todos } = await bajada; listoYa = true;

    /* --- luz, igual que en la Mesa de Modelos 3D --- */
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    V.prepararLuz(r);
    cam.after(r.domElement);
    const escena = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
    escena.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();

    /* --- ancla (la lámina) → apoyo (mesa o pared) → usuario (giro y tamaño) → modelo --- */
    const ancla = new THREE.Group(), apoyo = new THREE.Group(), usuario = new THREE.Group(), modelo = new THREE.Group(), giro = new THREE.Group();
    ancla.matrixAutoUpdate = false; escena.add(ancla); ancla.add(apoyo); apoyo.add(usuario);
    giro.rotation.x = d.giro || 0; giro.add(objeto); modelo.add(giro); V.sinRecorte(objeto); V.conSombras(objeto); // giro: cómo lo enderezó el docente
    const clips = V.movimientos(todos), hay = clips.length > 0, mezcla = hay ? new THREE.AnimationMixer(objeto) : null;
    const pasos = d.pasos.filter(p => clips[p.i]), completo = hay && (d.todo && (d.todo.i < 0 || clips[d.todo.i]) ? d.todo : pasos.length ? null : { i: -1, n: d.titulo });
    const clipsDe = (p) => (p.i < 0 ? clips : [clips[p.i]]);

    // Se mide en todo el recorrido: la base ocupa el ancho del dibujo, sin que lo muy alto se dispare.
    const base = hay ? clipsDe(completo || pasos[0]) : []; for (const c of base) mezcla.clipAction(c).play();
    const caja = V.cajaRecorrido(modelo, objeto, mezcla, Math.max(0, ...base.map(c => c.duration)));
    const t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3()), esc = Math.min(0.95 / Math.max(t.x, t.z), 1.3 / t.y), alto = t.y * esc, fondo = t.z * esc;
    modelo.scale.setScalar(esc); modelo.position.set(-c.x * esc, -caja.min.y * esc, -c.z * esc);
    usuario.add(modelo);

    const radio = Math.hypot(alto, t.x * esc, fondo) / 2, sol = V.crearSol(radio * 1.15, 1024);
    sol.target.position.set(0, alto / 2, 0); sol.position.set(-1.5, 2.2 + alto / 2, 1.1); usuario.add(sol, sol.target);
    r.shadowMap.autoUpdate = hay; r.shadowMap.needsUpdate = true; // si no se mueve, la sombra se calcula una sola vez

    const l = document.createElement("canvas"); l.width = l.height = 128; // sombra suave: lo asienta sobre el papel
    const x2 = l.getContext("2d"), g = x2.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, "rgba(20,10,4,.4)"); g.addColorStop(1, "rgba(20,10,4,0)"); x2.fillStyle = g; x2.fillRect(0, 0, 128, 128);
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(t.x * esc * 1.35, fondo * 1.35), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(l), transparent: true, depthWrite: false, toneMapped: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.renderOrder = -1; usuario.add(sombra);
    const proyectada = new THREE.Mesh(new THREE.PlaneGeometry(radio * 6, radio * 6), new THREE.ShadowMaterial({ opacity: 0.38, depthWrite: false })); // la que cae sobre el papel
    proyectada.rotation.x = -Math.PI / 2; proyectada.receiveShadow = true; proyectada.renderOrder = -1; usuario.add(proyectada);

    /* --- pasos --- */
    let paso = completo ? -1 : 0, andando = true; // -1 = el completo
    function poner(i) {
      paso = i; andando = true;
      if (hay) {
        mezcla.stopAllAction();
        const repite = i < 0 || d.bucle;
        for (const c of clipsDe(i < 0 ? completo : pasos[i])) { const a = mezcla.clipAction(c).reset(); a.setLoop(repite ? THREE.LoopRepeat : THREE.LoopOnce, repite ? Infinity : 1); a.clampWhenFinished = true; a.play(); }
      }
      rotular();
    }
    const seguido = () => paso < 0 || d.bucle; // se repite solo: se pausa; si no, se vuelve a ver
    function rotular() {
      const visto = !conCamara || pantalla || raiz.classList.contains("viendo");
      rotulo.textContent = !visto ? "Apunta al dibujo de la lámina" : !hay ? d.titulo : paso < 0 ? completo.n : (d.bucle ? "" : (paso + 1) + ". ") + pasos[paso].n;
      bAntes.disabled = paso <= (completo ? -1 : 0); bDespues.disabled = paso === pasos.length - 1;
      bMedio.textContent = !seguido() ? "Repetir" : andando ? "Pausar" : "Seguir";
      bTodo.disabled = paso < 0;
      bVista.textContent = pantalla ? "Volver a la cámara" : "Ver en pantalla";
      bApoyo.textContent = pared ? "Lámina en la mesa" : "Lámina en la pared"; bApoyo.hidden = pantalla;
    }
    const bAntes = boton("Anterior", () => poner(paso - 1)), bDespues = boton("Siguiente", () => poner(paso + 1));
    const bMedio = boton("Pausar", () => { if (!seguido()) poner(paso); else { andando = !andando; rotular(); } });
    const bTodo = boton("Ver completo", () => poner(-1), "suave");
    const bVista = boton("", () => verEnPantalla(!pantalla), "suave"), bApoyo = boton("", () => { pared = !pared; apoyar(); rotular(); }, "suave");
    const f1 = nodo("div", "fila"), f2 = nodo("div", "fila");
    if (pasos.length) f1.append(bAntes, bMedio, bDespues); else if (hay) f1.append(bMedio);
    if (pasos.length && completo) f2.append(bTodo);
    if (conCamara) f2.append(bVista, bApoyo); else f2.append(boton("Salir", cerrar, "suave"));
    if (hay) pie.append(f1);
    const bRecto = boton("Volver a su lugar", () => { enderezar(); if (raiz.classList.contains("suelta")) soltar(); }, "recto"); bRecto.hidden = true;
    pie.append(f2, bRecto);

    /* --- dónde está parado --- */
    let pantalla = !conCamara, pared = !!d.pared;
    const ojo = new THREE.Camera(), mirador = new THREE.PerspectiveCamera(35, 1, 0.05, 50); // ojo = la cámara del celular
    ojo.matrixAutoUpdate = false;
    orbita = new OrbitControls(mirador, r.domElement); orbita.minDistance = 0.4; orbita.maxDistance = 8;
    function apoyar() {
      const enPared = pared && !pantalla;
      apoyo.rotation.x = pantalla || enPared ? 0 : Math.PI / 2; // en la mesa se para sobre el papel
      apoyo.position.set(0, enPared ? -alto / 2 : 0, enPared ? fondo / 2 : 0);
      sombra.visible = proyectada.visible = !enPared;
    }
    function verEnPantalla(si) {
      pantalla = si; raiz.classList.toggle("pantalla", si); orbita.enabled = si;
      if (si) { enderezar(); ancla.matrix.identity(); ancla.visible = true; }
      else ancla.visible = !!meta;
      apoyar(); medir(); if (si) encuadrar(); else if (meta) soltar(); rotular();
    }
    function encuadrar() {
      const medio = THREE.MathUtils.degToRad(mirador.fov / 2), ang = Math.min(medio, Math.atan(Math.tan(medio) * mirador.aspect));
      orbita.target.set(0, alto / 2, 0); mirador.position.set(0.55, 0.4, 1).setLength(radio * 1.06 / Math.sin(ang)).add(orbita.target); orbita.update();
    }

    medir = () => {
      if (!vivo) return;
      const vw = raiz.clientWidth, vh = raiz.clientHeight; let w = vw, h = vh, ox = 0, oy = 0;
      if (W) { // la cámara llena la ventana, y el 3D ocupa exactamente lo mismo
        const e = Math.max(vw / W, vh / H); cam.style.width = W * e + "px"; cam.style.height = H * e + "px";
        cam.style.transform = `translate(${(vw - W * e) / 2}px,${(vh - H * e) / 2}px)`;
        if (!pantalla) { w = W * e; h = H * e; ox = (vw - w) / 2; oy = (vh - h) / 2; }
      }
      if (pantalla) h = Math.max(120, vh - pie.offsetHeight);
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, pantalla ? 2 : 1.5)); // con cámara, menos puntos: deja tiempo para seguir la lámina
      r.setSize(w, h); r.domElement.style.transform = `translate(${ox}px,${oy}px)`;
      mirador.aspect = w / h; mirador.updateProjectionMatrix();
    };

    /* --- con los dedos: uno lo gira hacia cualquier lado, dos lo agrandan y lo mueven (en pantalla lo hace orbita) --- */
    const dedos = new Map(), corrido = new THREE.Vector3(), medio = new THREE.Vector3(0, alto / 2, 0), Y = new THREE.Vector3(0, 1, 0); let abertura = 0, vertical = 0;
    const separacion = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const eje = () => Y.clone().applyQuaternion(usuario.quaternion); // hacia dónde apunta la parte de arriba del modelo
    /** Gira alrededor del centro del modelo, no de su base, y crece sin despegarse del papel. */
    function colocar() {
      const k = usuario.scale.x; usuario.position.copy(medio).multiplyScalar(k).add(corrido).sub(medio.clone().multiplyScalar(k).applyQuaternion(usuario.quaternion));
      const piso = Math.max(0, 1 - eje().angleTo(Y) / 0.35); // inclinado ya no se apoya: su sombra en el papel se va
      sombra.material.opacity = piso; proyectada.material.opacity = 0.38 * piso;
      bRecto.hidden = Math.abs(k - 1) < 0.02 && corrido.length() < 0.02 && usuario.quaternion.angleTo(new THREE.Quaternion()) < 0.02;
    }
    function enderezar() { usuario.quaternion.identity(); usuario.scale.setScalar(1); corrido.set(0, 0, 0); colocar(); }
    /** Lleva una dirección de la vista (derecha, arriba) a la lámina. */
    const enLamina = (v) => v.applyQuaternion(q.clone().multiply(apoyo.quaternion).invert());
    r.domElement.addEventListener("pointerdown", e => { dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); abertura = dedos.size === 2 ? separacion() : 0; if (dedos.size === 1) vertical = 0; });
    window.addEventListener("pointermove", e => {
      const d = dedos.get(e.pointerId); if (!d || !vivo) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (pantalla || !meta) return;
      if (dedos.size === 1) {
        const alReves = eje().applyQuaternion(q.clone().multiply(apoyo.quaternion)).y < -0.2; // de cabeza, que siga al dedo
        usuario.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(Y, dx * (alReves ? -0.01 : 0.01)));
        vertical += dy; // un giro de lado con el pulso torcido no lo inclina
        if (Math.abs(vertical) > 14) { vertical = Infinity; usuario.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(enLamina(new THREE.Vector3(1, 0, 0)), dy * 0.01)); }
        usuario.quaternion.normalize(); colocar();
      }
      else if (dedos.size === 2 && abertura) { const s = separacion(); usuario.scale.setScalar(THREE.MathUtils.clamp(usuario.scale.x * s / abertura, 0.4, 5)); abertura = s;
        const D = -medio.clone().applyMatrix4(usuario.matrixWorld).z, P = ojo.projectionMatrix.elements, por = D / meta.s.x / 2; // cada dedo aporta la mitad
        corrido.add(enLamina(new THREE.Vector3(dx * por / (r.domElement.clientWidth / 2) / P[0], -dy * por / (r.domElement.clientHeight / 2) / P[5], 0))).clampLength(0, 2.5); colocar(); }
    });
    for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, e => { if (!dedos.delete(e.pointerId)) return; abertura = 0; vertical = 0;
      const u = eje(); if (vivo && !pantalla && u.angleTo(Y) < 0.14) { usuario.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(u, Y)); colocar(); } // casi derecho: se asienta
    });

    /* --- la cámara dice dónde está la lámina --- */
    let meta = null; // { p, q, s }: posición, giro y tamaño a los que se desliza
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
    function alLeer(d) {
      if (!vivo || d.type !== "updateMatrix" || pantalla) return;
      if (d.worldMatrix) {
        clearTimeout(perdida); perdida = 0;
        const [mw, mh] = ctl.markerDimensions[0], nueva = !meta;
        m.fromArray(d.worldMatrix).multiply(new THREE.Matrix4().makeTranslation(mw / 2, mh / 2, 0)).scale(new THREE.Vector3(mw, mw, mw));
        meta = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }; m.decompose(meta.p, meta.q, meta.s);
        if (nueva) { p.copy(meta.p); q.copy(meta.q); s.copy(meta.s); ancla.visible = true; raiz.classList.add("viendo"); rotular(); }
        raiz.classList.remove("suelta");
      } else if (meta && !perdida && !raiz.classList.contains("suelta")) perdida = setTimeout(() => { perdida = 0; if (!pantalla) soltar(); }, 350);
    }
    /** La lámina salió de la vista: el modelo no se quita. Se queda donde está y, si no se ve bien ahí, pasa al centro. */
    function soltar() {
      raiz.classList.add("suelta");
      const vw = raiz.clientWidth, vh = raiz.clientHeight, e = Math.max(vw / W, vh / H), util = vh - pie.offsetHeight; // lo que dejan libre los botones
      const fx = vw / (W * e), fy = util / (H * e), subir = pie.offsetHeight / (H * e), P = ojo.projectionMatrix.elements;
      usuario.updateMatrix(); apoyo.updateMatrix();
      const centro = medio.clone().applyMatrix4(usuario.matrix).applyMatrix4(apoyo.matrix);
      const brazo = centro.multiply(meta.s).applyQuaternion(meta.q), aqui = brazo.clone().add(meta.p), R = radio * usuario.scale.x * meta.s.x;
      const cabe = Math.max(P[0] * R / (0.95 * fx), P[5] * R / (0.95 * fy)), D = -aqui.z; // distancia a la que llena la vista
      const x = P[0] * aqui.x / D, y = P[5] * aqui.y / D - subir;
      if (D > cabe * 0.8 && D < cabe * 1.7 && Math.abs(x) < fx * 0.4 && Math.abs(y) < fy * 0.4) return;
      const lejos = Math.min(cabe * 1.25, Math.max(cabe, D));
      meta = { ...meta, p: new THREE.Vector3(0, subir * lejos / P[5], -lejos).sub(brazo) };
    }
    async function armar() { // se rehace al girar el celular
      const { Controller } = await cargarMotor(), datos = await huella; if (!vivo) return;
      if (ctl) ctl.dispose();
      W = cam.width = cam.videoWidth; H = cam.height = cam.videoHeight;
      ctl = new Controller({ inputWidth: W, inputHeight: H, maxTrack: 1, warmupTolerance: 2, missTolerance: 8, onUpdate: alLeer });
      ojo.projectionMatrix.fromArray(ctl.getProjectionMatrix()); ojo.projectionMatrixInverse.copy(ojo.projectionMatrix).invert();
      medir(); if (meta && !pantalla) soltar(); ctl.addImageTargetsFromBuffer(datos); ctl.dummyRun(cam); ctl.processVideo(cam);
    }

    const reloj = new THREE.Clock();
    function dibujar() {
      if (!vivo) return; cuadro = requestAnimationFrame(dibujar);
      const dt = Math.min(reloj.getDelta(), 0.1);
      if (!ancla.visible) return void r.clear(); // sin lámina a la vista la animación espera
      if (hay && andando) mezcla.update(dt);
      if (pantalla) orbita.update();
      else if (meta) { // quieto no tiembla; si se mueve de verdad, lo sigue rápido
        const mueve = q.angleTo(meta.q) * 1.5 + p.distanceTo(meta.p) / meta.s.x, f = 1 - Math.exp(-dt * (raiz.classList.contains("suelta") ? 5 : Math.min(16, 3 + mueve * 110)));
        p.lerp(meta.p, f); q.slerp(meta.q, f); s.lerp(meta.s, f); ancla.matrix.compose(p, q, s);
      }
      ancla.matrixWorldNeedsUpdate = true;
      r.render(escena, pantalla ? mirador : ojo);
    }

    window.addEventListener("resize", () => medir()); document.addEventListener("visibilitychange", alVolver);
    ancla.visible = pantalla; poner(paso); verEnPantalla(pantalla);
    if (conCamara) {
      rotulo.textContent = "Preparando la cámara…"; await armar(); rotular();
      cam.addEventListener("resize", () => { clearTimeout(rearmar); rearmar = setTimeout(() => { if (vivo && (cam.videoWidth !== W || cam.videoHeight !== H)) armar().catch(console.error); }, 250); });
    }
    dibujar();
  } catch (e) { cerrar(); throw e; }
}

/* ---------- portada ---------- */
const mb = (n) => Math.max(0.1, n / 1048576).toFixed(1).replace(".", ",") + " MB";
const PROGRAMA = 330e3, CAMARA = 370e3; // el programa, comprimido: el 3D, y reconocer la lámina
/**
 * Activa los botones de la portada. d = { titulo, modelo (dirección del .glb.gz), peso (bytes), huella: () => Promise(texto),
 * pesoHuella, pasos: [{ i, n }], todo: { i, n } | null, bucle, giro, pared }; i = movimiento del archivo, -1 = todos.
 */
export function portada(d) {
  $("datos").textContent = "La primera vez gasta unos " + mb(d.peso + d.pesoHuella + PROGRAMA + CAMARA) + " de datos.";
  $("datos").hidden = $("camara").hidden = $("sin").hidden = false;
  if (typeof DecompressionStream === "undefined") {
    $("camara").disabled = $("sin").disabled = true; fallo("Este navegador es muy antiguo para esta actividad. Actualízalo o usa Google Chrome."); return;
  }
  if (/Android/.test(ua) && /; wv\)|FBAN|FBAV|Instagram|Line\/|SamsungBrowser|OPR\/|EdgA|Firefox|MiuiBrowser|HuaweiBrowser/.test(ua)) {
    $("chrome").href = "intent://" + location.host + location.pathname + location.search + "#Intent;scheme=https;package=com.android.chrome;end"; $("chrome").hidden = false;
  }
  for (const [id, conCamara] of [["camara", true], ["sin", false]]) $(id).onclick = async () => {
    fallo(""); $("camara").disabled = $("sin").disabled = true;
    try { await abrir(conCamara, d); } catch (e) { console.error(e); fallo(mensajeCamara(e)); }
    $("camara").disabled = $("sin").disabled = false;
  };
}
