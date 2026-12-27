// ra.js — PRUEBA de realidad aumentada: la imprenta de Gutenberg sobre su lámina impresa.
// Es una página suelta: no toca la Mesa de Modelos 3D ni pide cuenta.
//   imprenta.glb.gz  el modelo, comprimido para gastar menos datos
//   huella.txt       lo que reconoce la cámara (ver app/arte/motor.js); sale del dibujo de lamina.pdf
//                    Si cambia el dibujo hay que volver a sacar la huella y reimprimir.

import { cargarMotor, unirHuellas } from "../../app/arte/motor.js?v=20261223j";

const NOMBRES = ["Entintar los tipos", "Cerrar la frasqueta", "Cerrar el tímpano", "Meter el carro", "Tirar de la barra",
  "Soltar la barra", "Sacar el carro", "Abrir el tímpano", "Abrir la frasqueta", "Retirar la hoja"]; // con tildes: el archivo no las trae
const MB_CAMARA = "2 MB", MB_SIN = "1,2 MB"; // medidos con los archivos comprimidos
const $ = (id) => document.getElementById(id), ua = navigator.userAgent;
const fallo = (t) => { $("error").textContent = t; $("error").hidden = !t; };

function mensajeCamara(e) {
  const n = e && e.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "La cámara está bloqueada. Actívala en los permisos de esta página, o toca «Ver sin cámara».";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "Este equipo no tiene cámara. Toca «Ver sin cámara».";
  if (n === "NotReadableError" || n === "AbortError") return "Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.";
  if (n === "SinCamara") return "Este navegador no permite usar la cámara. Abre el enlace en Chrome (en iPhone, en Safari) o toca «Ver sin cámara».";
  return "No se pudo abrir. Revisa tu conexión y vuelve a intentarlo.";
}

/* ---------- el modelo (se descarga una sola vez, al tocar un botón) ---------- */
let listo = null;
const traerModelo = () => (listo = listo || (async () => {
  const [THREE, { GLTFLoader }, { RoomEnvironment }, { OrbitControls }, r] = await Promise.all([
    import("../../vendor/three.module.min.js"), import("../../vendor/three/GLTFLoader.js"), import("../../vendor/three/RoomEnvironment.js"),
    import("../../vendor/three/OrbitControls.js"), fetch("imprenta.glb.gz?v=20261227a")]);
  if (!r.ok) throw new Error("Modelo: " + r.status);
  const datos = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return { THREE, RoomEnvironment, OrbitControls, glb: await new GLTFLoader().parseAsync(datos, "") };
})().catch(e => { listo = null; throw e; }));

/* ---------- la escena, con o sin cámara ---------- */
async function abrir(conCamara) {
  const nodo = (tag, clase = "", texto = "") => { const n = document.createElement(tag); n.className = clase; n.textContent = texto; return n; };
  const boton = (texto, fn, clase = "") => { const b = nodo("button", clase, texto); b.type = "button"; b.onclick = fn; return b; };
  const raiz = nodo("div", "ra"), cam = nodo("video"), pie = nodo("div", "pie"), rotulo = nodo("div", "rotulo", "Descargando…");
  rotulo.setAttribute("role", "status");
  cam.muted = cam.playsInline = true; cam.setAttribute("playsinline", ""); cam.setAttribute("muted", "");
  pie.append(rotulo); raiz.append(cam, nodo("div", "guia"), pie); document.body.append(raiz);

  let vivo = true, flujo = null, ctl = null, huella = null, W = 0, H = 0, cuadro = 0, rearmar = 0, perdida = 0, r = null, orbita = null;
  function cerrar() {
    vivo = false; cancelAnimationFrame(cuadro); clearTimeout(rearmar); clearTimeout(perdida);
    window.removeEventListener("resize", medir); document.removeEventListener("visibilitychange", alVolver);
    if (ctl) ctl.dispose(); if (flujo) flujo.getTracks().forEach(t => t.stop());
    if (orbita) orbita.dispose(); if (r) { r.dispose(); r.forceContextLoss(); } raiz.remove();
  }
  const alVolver = () => { if (!document.hidden && flujo) cam.play().catch(() => {}); };
  let medir = () => {};

  try {
    const bajada = traerModelo(); bajada.catch(() => {});
    if (conCamara) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("Sin cámara"), { name: "SinCamara" });
      huella = fetch("huella.txt?v=20261227a").then(x => { if (!x.ok) throw new Error("Huella: " + x.status); return x.text(); }).then(t => unirHuellas([t.trim()]));
      huella.catch(() => {});
      flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } } });
      cam.srcObject = flujo;
      if (!cam.videoWidth) await new Promise(ok => cam.addEventListener("loadedmetadata", ok, { once: true }));
      await cam.play();
    }
    const { THREE, RoomEnvironment, OrbitControls, glb } = await bajada;

    /* --- luz, igual que en la Mesa de Modelos 3D --- */
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 0.45;
    cam.after(r.domElement);
    const escena = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
    escena.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();

    /* --- ancla (la lámina) → apoyo (mesa o pared) → usuario (giro y tamaño) → modelo --- */
    const ancla = new THREE.Group(), apoyo = new THREE.Group(), usuario = new THREE.Group(), modelo = glb.scene;
    ancla.matrixAutoUpdate = false; escena.add(ancla); ancla.add(apoyo); apoyo.add(usuario);
    modelo.removeFromParent(); modelo.position.set(0, 0, 0); modelo.scale.setScalar(1);
    const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(-1, 2, 1.5); usuario.add(sol, sol.target);
    const mezcla = new THREE.AnimationMixer(modelo);
    const todo = glb.animations.find(c => !/^\d/.test(c.name)), pasos = glb.animations.filter(c => /^\d/.test(c.name)).sort((a, b) => parseInt(a.name) - parseInt(b.name));

    // Se mide en todo el recorrido: el lado más largo de la base ocupa el ancho del dibujo.
    const caja = new THREE.Box3(); mezcla.clipAction(todo).play();
    for (let i = 0; i < 12; i++) { mezcla.setTime(todo.duration * i / 12); modelo.updateMatrixWorld(true); caja.expandByObject(modelo); }
    const t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3()), esc = 0.95 / Math.max(t.x, t.z), alto = t.y * esc, fondo = t.z * esc;
    modelo.scale.setScalar(esc); modelo.position.set(-c.x * esc, -caja.min.y * esc, -c.z * esc);
    usuario.add(modelo);

    const l = document.createElement("canvas"); l.width = l.height = 128; // sombra suave: lo asienta sobre el papel
    const x2 = l.getContext("2d"), g = x2.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, "rgba(20,10,4,.55)"); g.addColorStop(1, "rgba(20,10,4,0)"); x2.fillStyle = g; x2.fillRect(0, 0, 128, 128);
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(t.x * esc * 1.35, fondo * 1.35), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(l), transparent: true, depthWrite: false, toneMapped: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.renderOrder = -1; usuario.add(sombra);

    /* --- pasos --- */
    let paso = -1, andando = true;
    function poner(i) {
      paso = i; andando = true; mezcla.stopAllAction();
      const a = mezcla.clipAction(i < 0 ? todo : pasos[i]); a.reset();
      a.setLoop(i < 0 ? THREE.LoopRepeat : THREE.LoopOnce, i < 0 ? Infinity : 1); a.clampWhenFinished = true; a.play();
      rotular();
    }
    function rotular() {
      const visto = !conCamara || pantalla || raiz.classList.contains("viendo");
      rotulo.textContent = !visto ? "Apunta al dibujo de la lámina" : paso < 0 ? "Imprimir una página, paso por paso" : (paso + 1) + ". " + NOMBRES[paso];
      bAntes.disabled = paso < 0; bDespues.disabled = paso === pasos.length - 1;
      bMedio.textContent = paso >= 0 ? "Repetir" : andando ? "Pausar" : "Seguir";
      bTodo.disabled = paso < 0;
      bVista.textContent = pantalla ? "Volver a la cámara" : "Ver en pantalla";
      bApoyo.textContent = pared ? "Lámina en la mesa" : "Lámina en la pared"; bApoyo.hidden = pantalla;
    }
    const bAntes = boton("Anterior", () => poner(paso - 1)), bDespues = boton("Siguiente", () => poner(paso + 1));
    const bMedio = boton("Pausar", () => { if (paso >= 0) poner(paso); else { andando = !andando; rotular(); } });
    const bTodo = boton("Ver completo", () => poner(-1), "suave");
    const bVista = boton("", () => verEnPantalla(!pantalla), "suave"), bApoyo = boton("", () => { pared = !pared; apoyar(); rotular(); }, "suave");
    const f1 = nodo("div", "fila"), f2 = nodo("div", "fila"); f1.append(bAntes, bMedio, bDespues); f2.append(bTodo);
    if (conCamara) f2.append(bVista, bApoyo); else f2.append(boton("Salir", () => { cerrar(); }, "suave"));
    pie.append(f1, f2);

    /* --- dónde está parado --- */
    let pantalla = !conCamara, pared = false;
    const ojo = new THREE.Camera(), mirador = new THREE.PerspectiveCamera(35, 1, 0.05, 50); // ojo = la cámara del celular
    ojo.matrixAutoUpdate = false;
    orbita = new OrbitControls(mirador, r.domElement); orbita.minDistance = 0.4; orbita.maxDistance = 8;
    function apoyar() {
      const enPared = pared && !pantalla;
      apoyo.rotation.x = pantalla || enPared ? 0 : Math.PI / 2; // en la mesa se para sobre el papel
      apoyo.position.set(0, enPared ? -alto / 2 : 0, enPared ? fondo / 2 : 0);
      sombra.visible = !enPared;
    }
    function verEnPantalla(si) {
      pantalla = si; raiz.classList.toggle("pantalla", si); orbita.enabled = si;
      if (si) { usuario.rotation.y = 0; usuario.scale.setScalar(1); ancla.matrix.identity(); ancla.visible = true; }
      else { raiz.classList.remove("viendo"); ancla.visible = false; meta = null; }
      apoyar(); medir(); if (si) encuadrar(); rotular();
    }
    function encuadrar() {
      const medio = THREE.MathUtils.degToRad(mirador.fov / 2), ang = Math.min(medio, Math.atan(Math.tan(medio) * mirador.aspect)), radio = Math.hypot(alto, t.x * esc, fondo) / 2;
      orbita.target.set(0, alto / 2, 0); mirador.position.set(0.55, 0.4, 1).setLength(radio * 0.95 / Math.sin(ang)).add(orbita.target); orbita.update();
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
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h); r.domElement.style.transform = `translate(${ox}px,${oy}px)`;
      mirador.aspect = w / h; mirador.updateProjectionMatrix();
    };

    /* --- con los dedos: girar con uno, agrandar con dos (en pantalla lo hace orbita) --- */
    const dedos = new Map(); let abertura = 0;
    const separacion = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    r.domElement.addEventListener("pointerdown", e => { dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); abertura = dedos.size === 2 ? separacion() : 0; });
    window.addEventListener("pointermove", e => {
      const d = dedos.get(e.pointerId); if (!d || !vivo) return;
      const dx = e.clientX - d.x; d.x = e.clientX; d.y = e.clientY;
      if (pantalla) return;
      if (dedos.size === 1) usuario.rotation.y += dx * 0.01;
      else if (dedos.size === 2 && abertura) { const s = separacion(); usuario.scale.setScalar(THREE.MathUtils.clamp(usuario.scale.x * s / abertura, 0.4, 5)); abertura = s; }
    });
    for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, e => { dedos.delete(e.pointerId); abertura = 0; });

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
      } else if (meta && !perdida) perdida = setTimeout(() => { perdida = 0; if (pantalla) return; meta = null; ancla.visible = false; raiz.classList.remove("viendo"); rotular(); }, 900);
    }
    async function armar() { // se rehace al girar el celular
      const { Controller } = await cargarMotor(), datos = await huella; if (!vivo) return;
      if (ctl) ctl.dispose();
      W = cam.width = cam.videoWidth; H = cam.height = cam.videoHeight;
      ctl = new Controller({ inputWidth: W, inputHeight: H, maxTrack: 1, warmupTolerance: 2, missTolerance: 8, onUpdate: alLeer });
      ojo.projectionMatrix.fromArray(ctl.getProjectionMatrix()); ojo.projectionMatrixInverse.copy(ojo.projectionMatrix).invert();
      medir(); ctl.addImageTargetsFromBuffer(datos); ctl.dummyRun(cam); ctl.processVideo(cam);
    }

    const reloj = new THREE.Clock();
    function dibujar() {
      if (!vivo) return; cuadro = requestAnimationFrame(dibujar);
      const dt = Math.min(reloj.getDelta(), 0.1);
      if (!ancla.visible) return void r.clear(); // sin lámina a la vista la animación espera
      if (andando) mezcla.update(dt);
      if (pantalla) orbita.update();
      else if (meta) { const f = 1 - Math.exp(-dt * 14); p.lerp(meta.p, f); q.slerp(meta.q, f); s.lerp(meta.s, f); ancla.matrix.compose(p, q, s); }
      ancla.matrixWorldNeedsUpdate = true;
      r.render(escena, pantalla ? mirador : ojo);
    }

    window.addEventListener("resize", () => medir()); document.addEventListener("visibilitychange", alVolver);
    ancla.visible = pantalla; poner(-1); verEnPantalla(pantalla);
    if (conCamara) {
      rotulo.textContent = "Preparando la cámara…"; await armar(); rotular();
      cam.addEventListener("resize", () => { clearTimeout(rearmar); rearmar = setTimeout(() => { if (vivo && (cam.videoWidth !== W || cam.videoHeight !== H)) armar().catch(console.error); }, 250); });
    }
    dibujar();
  } catch (e) { cerrar(); throw e; }
}

/* ---------- portada ---------- */
$("datos").textContent = "La primera vez gasta unos " + MB_CAMARA + " de datos (" + MB_SIN + " sin cámara).";
if (typeof DecompressionStream === "undefined") {
  $("camara").disabled = $("sin").disabled = true; fallo("Este navegador es muy antiguo para esta actividad. Actualízalo o usa Google Chrome.");
}
if (/Android/.test(ua) && /; wv\)|FBAN|FBAV|Instagram|Line\/|SamsungBrowser|OPR\/|EdgA|Firefox|MiuiBrowser|HuaweiBrowser/.test(ua)) {
  $("chrome").href = "intent://" + location.host + location.pathname + "#Intent;scheme=https;package=com.android.chrome;end"; $("chrome").hidden = false;
}
for (const [id, conCamara] of [["camara", true], ["sin", false]]) $(id).onclick = async () => {
  fallo(""); $("camara").disabled = $("sin").disabled = true;
  try { await abrir(conCamara); } catch (e) { console.error(e); fallo(mensajeCamara(e)); }
  $("camara").disabled = $("sin").disabled = false;
};
