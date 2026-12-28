// visor.js — la cámara: reconoce la imagen impresa y pone encima su contenido.
// Lo usan ver.html (enlace público) y el botón «Probar con la cámara» del editor.

import { cargarMotor, unirHuellas } from "./motor.js?v=20261223j";
import { crearContenido } from "./contenido.js?v=20261227b";

const CSS = `
.vz{position:fixed;inset:0;z-index:2000;background:#120b07;overflow:hidden;font-family:'Manrope',Arial,sans-serif;color:#fffaf2;touch-action:manipulation;}
.vz video.vz-cam{position:absolute;left:0;top:0;max-width:none;}
.vz-velo{position:absolute;inset:0;background:rgba(18,11,7,.86);opacity:0;pointer-events:none;transition:opacity .25s;} .vz.fija .vz-velo{opacity:1;}
.vz-capa{position:absolute;inset:0;}
.vz-guia{position:absolute;left:50%;top:46%;width:min(74vw,58vh);aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none;transition:opacity .25s;
  background:linear-gradient(#fffaf2,#fffaf2) 0 0/34px 3px,linear-gradient(#fffaf2,#fffaf2) 0 0/3px 34px,linear-gradient(#fffaf2,#fffaf2) 100% 0/34px 3px,linear-gradient(#fffaf2,#fffaf2) 100% 0/3px 34px,
  linear-gradient(#fffaf2,#fffaf2) 0 100%/34px 3px,linear-gradient(#fffaf2,#fffaf2) 0 100%/3px 34px,linear-gradient(#fffaf2,#fffaf2) 100% 100%/34px 3px,linear-gradient(#fffaf2,#fffaf2) 100% 100%/3px 34px;background-repeat:no-repeat;}
.vz.viendo .vz-guia{opacity:0;}
.vz-pie{position:absolute;left:0;right:0;bottom:0;padding:14px 14px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;background:linear-gradient(transparent,rgba(18,11,7,.72));}
.vz-txt{flex:1 1 100%;text-align:center;font-size:15px;font-weight:700;line-height:1.4;text-shadow:0 1px 4px #000;}
.vz-btn{font:inherit;font-size:15px;font-weight:800;min-height:46px;padding:10px 18px;border:none;border-radius:12px;background:#fffaf2;color:#2a1d14;cursor:pointer;} .vz-btn[hidden]{display:none;}
.vz-btn:focus-visible{outline:3px solid #ffb347;outline-offset:2px;}
.vz-hoja{position:absolute;inset:0;z-index:4;overflow:auto;background:rgba(18,11,7,.9);padding:calc(16px + env(safe-area-inset-top,0px)) 16px 24px;}
.vz-hoja form{max-width:460px;margin:0 auto;background:#fffaf2;color:#2a1d14;border-radius:16px;padding:20px;box-sizing:border-box;}
.vz-hoja h2{font-size:19px;line-height:1.3;margin:0 0 12px;overflow-wrap:anywhere;} .vz-hoja p{color:#5b4534;font-size:14.5px;line-height:1.5;margin:12px 0 0;overflow-wrap:anywhere;white-space:pre-line;} .vz-hoja .mal{color:#a83226;font-weight:700;}
.vz-hoja label{display:block;font-size:14.5px;font-weight:700;margin-top:12px;} .vz-hoja input,.vz-hoja textarea{display:block;box-sizing:border-box;width:100%;margin-top:5px;padding:11px 12px;border:1.5px solid #bfa48c;border-radius:10px;background:#fff;color:#2a1d14;font:inherit;font-size:17px;font-weight:500;resize:vertical;} .vz-hoja :is(input,textarea):focus-visible{outline:3px solid #ffb347;outline-offset:1px;}
.vz-fila{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;} .vz-hoja .vz-btn{background:#efe0cf;} .vz-hoja .vz-prim{background:#a84a10;color:#fff;} .vz-btn:disabled{opacity:.6;}
.vz-x{position:absolute;right:12px;top:calc(12px + env(safe-area-inset-top,0px));z-index:3;}
`;

/** Cuadro de 1 × 1 → cuatro esquinas [ai, ad, bd, bi]: matriz de perspectiva para un elemento de w × h. */
export function matriz(q, w, h) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, d = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, c = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return "matrix3d(" + [a / w, c / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map(v => +v.toFixed(9)).join(",") + ")";
}

/** Esquinas de la imagen (mw × mh) en los píxeles de la cámara (W × H). */
function esquinas(P, M, mw, mh, W, H) {
  return [[0, mh], [mw, mh], [mw, 0], [0, 0]].map(([x, y]) => {
    const v = [0, 1, 2, 3].map(i => M[i] * x + M[4 + i] * y + M[12 + i]), c = [0, 1, 3].map(i => P[i] * v[0] + P[4 + i] * v[1] + P[8 + i] * v[2] + P[12 + i] * v[3]);
    return [((c[0] / c[2] + 1) / 2) * W, ((1 - c[1] / c[2]) / 2) * H];
  });
}

export function mensajeCamara(err) {
  const n = err && err.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "La cámara está bloqueada. Toca el ícono junto a la dirección de la página, entra a «Permisos», activa «Cámara» y vuelve a intentarlo.";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "Este equipo no tiene una cámara disponible.";
  if (n === "NotReadableError" || n === "AbortError") return "Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.";
  if (n === "SinCamara") return "Este navegador no permite usar la cámara. Abre el enlace en Google Chrome (en iPhone, en Safari).";
  return "No se pudo preparar la cámara. Revisa tu conexión y vuelve a intentarlo.";
}

/**
 * Abre la cámara a pantalla completa. Hay que llamarla desde un toque del usuario
 * (permiso de cámara y sonido). piezas: [{ ar, contenido, local }], huellas: [base64].
 * alResponder(pieza, opcion): primera respuesta a cada pregunta desde que se abrió.
 * alEnviar(pieza, { nombre, texto, clave }): envía una respuesta escrita y promete true si
 * se guardó; sin él es una prueba y no se envía nada. `clave` no cambia al reintentar.
 * Lanza el error de la cámara si no se puede (ver mensajeCamara). Devuelve { cerrar }.
 */
export async function abrirVisor({ piezas, huellas, alCerrar, alResponder, alEnviar, padre = document.body }) {
  if (!document.getElementById("arte-visor")) { const s = document.createElement("style"); s.id = "arte-visor"; s.textContent = CSS; document.head.appendChild(s); }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("Sin cámara"), { name: "SinCamara" });
  const crear = (tag, clase, texto = "") => { const n = document.createElement(tag); n.className = clase; n.textContent = texto; return n; };
  const raiz = crear("div", "vz"), cam = crear("video", "vz-cam"), capa = crear("div", "vz-capa"), pie = crear("div", "vz-pie"), txt = crear("div", "vz-txt", "Permite usar la cámara…"), bFija = crear("button", "vz-btn", "Ver en pantalla"), bSon = crear("button", "vz-btn", "Activar sonido");
  txt.setAttribute("role", "status"); bFija.type = bSon.type = "button"; bFija.hidden = bSon.hidden = true;
  cam.muted = true; cam.playsInline = true; cam.setAttribute("playsinline", ""); cam.setAttribute("muted", "");
  pie.append(txt, bFija, bSon); raiz.append(cam, crear("div", "vz-velo"), crear("div", "vz-guia"), capa, pie);
  if (alCerrar) { const x = crear("button", "vz-btn vz-x", "Cerrar"); x.type = "button"; x.onclick = () => { cerrar(); alCerrar(); }; raiz.append(x); }
  padre.append(raiz);

  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let vivo = true, flujo = null, ctl = null, datos = null, W = 0, H = 0, cuadro = 0, perdida = 0, rearmar = 0;
  let soltada = -1; // la que el usuario acaba de cerrar: no vuelve a ocupar la pantalla hasta apuntarle de nuevo
  let actual = -1, fija = false, meta = null, pos = null; // pieza a la vista, y sus esquinas en pantalla (meta) y dibujadas (pos)
  const vistas = piezas.map(() => null);

  function cerrar() {
    if (!vivo) return; vivo = false;
    cancelAnimationFrame(cuadro); clearTimeout(perdida); clearTimeout(rearmar);
    window.removeEventListener("resize", ubicarCamara); document.removeEventListener("visibilitychange", alVolver);
    if (ctl) ctl.dispose(); if (flujo) flujo.getTracks().forEach(t => t.stop());
    vistas.forEach(v => v && v.destruir()); raiz.remove();
  }

  /* --- cámara en pantalla: llena la ventana, centrada --- */
  let esc = 1, ox = 0, oy = 0;
  function ubicarCamara() {
    if (!W) return; const vw = raiz.clientWidth, vh = raiz.clientHeight;
    esc = Math.max(vw / W, vh / H); ox = (vw - W * esc) / 2; oy = (vh - H * esc) / 2;
    cam.style.width = W * esc + "px"; cam.style.height = H * esc + "px"; cam.style.transform = `translate(${ox}px,${oy}px)`;
    if (fija) meta = centrado();
  }
  const alVolver = () => { if (document.hidden) { if (actual >= 0) vistas[actual].salir(); } else { cam.play().catch(() => {}); if (actual >= 0) vistas[actual].entrar(); } };
  function centrado() {
    const v = vistas[actual], vw = raiz.clientWidth, vh = raiz.clientHeight - 150, s = Math.min((vw - 20) / v.w, (vh - 60) / v.h), w = v.w * s, h = v.h * s, x = (vw - w) / 2, y = 60 + (vh - 60 - h) / 2;
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  }

  /* --- mostrar y ocultar --- */
  function mostrar(i) {
    clearTimeout(perdida); perdida = 0;
    if (actual === i) return;
    ocultar(); actual = i; pos = null;
    const p = piezas[i]; let v = vistas[i];
    if (!v) { v = vistas[i] = crearContenido(p.contenido, p.ar, { local: p.local, silencio: iphone, alResponder: alResponder && ((o) => alResponder(i, o)), alEscribir: () => escribir(i) }); capa.append(v.el); }
    v.el.style.display = ""; v.entrar();
    raiz.classList.add("viendo"); txt.textContent = ""; bFija.hidden = false;
    // Su reproductor hay que tocarlo: pasa solo a la pantalla para no tener que sostener el celular.
    if (v.tocable && soltada !== i) setTimeout(() => { if (vivo && actual === i && !fija) bFija.onclick(); }, 900);
    setTimeout(() => { if (vivo && actual === i) bSon.hidden = !v.enSilencio(); }, 300);
  }
  function ocultar() {
    if (actual < 0) return;
    const v = vistas[actual]; v.salir(); v.el.style.display = "none"; actual = -1; meta = pos = null;
    raiz.classList.remove("viendo"); bFija.hidden = bSon.hidden = true; txt.textContent = "Apunta a la imagen impresa";
  }
  bFija.onclick = () => {
    fija = !fija; raiz.classList.toggle("fija", fija); bFija.textContent = fija ? "Volver a la cámara" : "Ver en pantalla";
    if (fija) { clearTimeout(perdida); perdida = 0; meta = centrado(); } else { soltada = actual; ocultar(); }
  };
  bSon.onclick = () => { if (actual >= 0) vistas[actual].sonido(); bSon.hidden = true; };

  /* --- respuesta escrita: en una hoja quieta, no sobre la imagen que se mueve --- */
  let nombre = ""; // se propone de nuevo en la siguiente pregunta
  function escribir(i) {
    if (raiz.querySelector(".vz-hoja")) return;
    const p = piezas[i].contenido.pregunta, hoja = crear("div", "vz-hoja"), form = crear("form", ""), titulo = crear("h2", "", p.texto), clave = {};
    const campo = (tag, rotulo, max) => { const l = crear("label", "", rotulo), c = crear(tag, ""); c.maxLength = max; c.required = true; l.append(c); return [l, c]; };
    const [lN, cN] = campo("input", "Tu nombre", 60), [lR, cR] = campo("textarea", "Tu respuesta", 500), nota = crear("p", "", alEnviar ? "Tu nombre y tu respuesta le llegan a quien te compartió el enlace." : "Es una prueba: no se guarda nada."), aviso = crear("p", "mal"), fila = crear("div", "vz-fila"), bEnviar = crear("button", "vz-btn vz-prim", "Enviar"), bNo = crear("button", "vz-btn", "Cancelar");
    cN.value = nombre; cN.autocomplete = "name"; cR.rows = 5; bNo.type = "button"; aviso.setAttribute("role", "alert"); hoja.setAttribute("role", "dialog"); hoja.setAttribute("aria-label", p.texto);
    bNo.onclick = () => hoja.remove(); fila.append(bEnviar, bNo); form.append(titulo, lN, lR, nota, aviso, fila); hoja.append(form); raiz.append(hoja); (nombre ? cR : cN).focus();
    form.onsubmit = async (ev) => {
      ev.preventDefault(); if (bEnviar.disabled) return; const n = cN.value.trim(), texto = cR.value.trim(); aviso.textContent = "";
      if (!n || !texto) { aviso.textContent = "Escribe tu nombre y tu respuesta."; (n ? cR : cN).focus(); return; }
      nombre = n; bEnviar.disabled = bNo.disabled = cN.disabled = cR.disabled = true; bEnviar.textContent = "Enviando…";
      const bien = !alEnviar || await alEnviar(i, { nombre: n, texto, clave }); if (!vivo) return;
      if (!bien) { bEnviar.disabled = bNo.disabled = cN.disabled = cR.disabled = false; bEnviar.textContent = "Enviar"; aviso.textContent = "No se pudo enviar. Revisa tu conexión y vuelve a intentarlo."; return; }
      if (vistas[i]) vistas[i].enviada();
      const fin = crear("button", "vz-btn vz-prim", "Volver a la cámara"), pie2 = crear("div", "vz-fila"), t = crear("h2", "", alEnviar ? "Respuesta enviada" : "Así termina la prueba"); t.setAttribute("role", "status");
      fin.type = "button"; fin.onclick = () => hoja.remove(); pie2.append(fin); form.replaceChildren(t, crear("p", "", p.respuesta), pie2); fin.focus();
    };
  }

  /* --- entre dos lecturas de la cámara el contenido se desliza, sin temblar --- */
  function dibujar() {
    if (!vivo) return; cuadro = requestAnimationFrame(dibujar);
    if (actual < 0 || !meta) return;
    const lejos = pos && Math.max(...pos.map((p, i) => Math.hypot(p[0] - meta[i][0], p[1] - meta[i][1]))), f = lejos > 40 || fija ? 0.3 : 0.18 + lejos * 0.006;
    pos = pos ? pos.map((p, i) => [p[0] + (meta[i][0] - p[0]) * f, p[1] + (meta[i][1] - p[1]) * f]) : meta;
    const v = vistas[actual]; v.el.style.transform = matriz(pos, v.w, v.h);
  }

  function alLeer(d) {
    if (!vivo || d.type !== "updateMatrix") return;
    if (!d.worldMatrix && d.targetIndex === soltada) soltada = -1;
    if (fija) return;
    if (d.worldMatrix) {
      const [mw, mh] = ctl.markerDimensions[d.targetIndex], q = esquinas(ctl.getProjectionMatrix(), d.worldMatrix, mw, mh, W, H);
      if (!q.flat().every(Number.isFinite)) return;
      mostrar(d.targetIndex); meta = q.map(([x, y]) => [x * esc + ox, y * esc + oy]);
    } else if (d.targetIndex === actual && !perdida) perdida = setTimeout(ocultar, 700); // un parpadeo de la mano no corta el video
  }

  /** Reconocedor a la medida de la cámara (se rehace al girar el celular). */
  async function armar() {
    const { Controller } = await cargarMotor(); if (!vivo) return;
    if (ctl) { ctl.dispose(); ctl = null; }
    W = cam.width = cam.videoWidth; H = cam.height = cam.videoHeight; ubicarCamara();
    ctl = new Controller({ inputWidth: W, inputHeight: H, maxTrack: 1, warmupTolerance: 2, missTolerance: 8, onUpdate: alLeer });
    ctl.addImageTargetsFromBuffer(datos); ctl.dummyRun(cam); ctl.processVideo(cam);
  }

  try {
    const motor = unirHuellas(huellas); motor.catch(() => {});
    flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } } });
    if (!vivo) { flujo.getTracks().forEach(t => t.stop()); return { cerrar }; }
    txt.textContent = "Preparando…"; cam.srcObject = flujo;
    if (!cam.videoWidth) await new Promise(ok => cam.addEventListener("loadedmetadata", ok, { once: true }));
    await cam.play(); W = cam.videoWidth; H = cam.videoHeight; ubicarCamara();
    datos = await motor; await armar(); if (!vivo) return { cerrar };
    txt.textContent = "Apunta a la imagen impresa";
    window.addEventListener("resize", ubicarCamara); document.addEventListener("visibilitychange", alVolver);
    cam.addEventListener("resize", () => { clearTimeout(rearmar); rearmar = setTimeout(() => { if (vivo && (cam.videoWidth !== W || cam.videoHeight !== H)) armar().catch(console.error); }, 250); });
    dibujar();
  } catch (err) { cerrar(); throw err; }
  return { cerrar };
}
