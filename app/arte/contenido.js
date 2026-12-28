// contenido.js — lo que aparece sobre la imagen: frase, pregunta o video.
// Lo usan la vista previa del editor y la página pública (ver.html), por eso no
// depende de Preact ni de Firebase. Todo texto entra con textContent.

export const TIPOS_CONTENIDO = { frase: "Frase", pregunta: "Pregunta", video: "Video o audio" };
export const MOVIMIENTOS = { letras: "Se escribe letra por letra", cae: "Las palabras caen", flota: "Flota", late: "Late" };
export const FONDOS = { oscuro: "Velo oscuro", claro: "Velo claro", ninguno: "Sin velo" };

/** Cómo se responde una pregunta, y cómo ocupa un video horizontal una imagen vertical. */
export const MODOS = { opciones: "Elegir una opción", abierta: "Escribir la respuesta" };
export const ENCAJES = { llenar: "Llenar la hoja", completo: "Video completo" };

export const contenidoNuevo = () => ({
  tipo: "frase",
  frase: { texto: "", movimiento: "letras", fondo: "oscuro" },
  pregunta: { texto: "", modo: "opciones", opciones: ["", "", "", ""], correcta: -1, respuesta: "" },
  video: { url: "", encaje: "llenar" }
});

/** Código de un video de YouTube (enlace normal, corto, Shorts o en vivo); "" si no lo es. */
export function idYoutube(url) {
  const m = /^(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i.exec(String(url || "").trim());
  return m ? m[1] : "";
}
/** Enlace directo a un archivo de video por https. */
export const esVideoDirecto = (url) => /^https:\/\/[^\s"'<>]+\.(mp4|webm|m4v)(\?[^\s"'<>]*)?$/i.test(String(url || "").trim());

/**
 * De dónde sale lo que se reproduce: { tipo, nombre, src, id } o null. Todo se
 * reproduce dentro de la página, nunca en un enlace aparte (ver `marco`).
 * `tocable` = su reproductor no recibe órdenes: el usuario lo toca para empezar.
 */
export function fuenteDe(url) {
  const u = String(url || "").trim(), yt = idYoutube(u); let m;
  if (yt) return { tipo: "youtube", nombre: "YouTube", id: yt, corto: /\/shorts\//i.test(u) };
  if ((m = /^(?:https?:\/\/)?(?:www\.|player\.)?vimeo\.com\/(?:[\w-]+\/){0,3}?(\d{6,12})(?:\/([0-9a-f]{6,}))?(?=[/?#]|$)/i.exec(u))) {
    const k = m[2] || (/[?&]h=([0-9a-f]{6,})/i.exec(u) || [])[1]; // clave de los videos «No listados»
    return { tipo: "vimeo", nombre: "Vimeo", src: "https://player.vimeo.com/video/" + m[1] + "?" + (k ? "h=" + k + "&" : "") };
  }
  if ((m = /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|episode|show|album|playlist)\/([A-Za-z0-9]{22})(?![A-Za-z0-9])/i.exec(u))) return { tipo: "spotify", nombre: "Spotify", tocable: true, src: "https://open.spotify.com/embed/" + m[1].toLowerCase() + "/" + m[2] };
  if ((m = /^(?:https?:\/\/)?drive\.google\.com\/(?:a\/[^/]+\/)?(?:file\/(?:u\/\d+\/)?d\/|(?:open|uc)\?(?:[^#\s]*&)?id=)([\w-]{20,80})/i.exec(u))) {
    const k = /[?&]resourcekey=([\w-]+)/i.exec(u);
    return { tipo: "drive", nombre: "Drive", tocable: true, src: "https://drive.google.com/file/d/" + m[1] + "/preview" + (k ? "?resourcekey=" + k[1] : "") };
  }
  if ((m = /^(?:https?:\/\/)?(?:www\.)?archive\.org\/(?:details|embed)\/([\w.-]+)((?:\/[^\s"'<>?#]+)?)/i.exec(u))) return { tipo: "archive", nombre: "Archive.org", tocable: true, src: "https://archive.org/embed/" + m[1] + m[2] };
  if ((m = /^(?:https?:\/\/)?(?:www\.)?streamable\.com\/(?:[eo]\/)?(?!(?:login|signup|pricing|settings|videos|support)(?:[/?#]|$))([a-z0-9]{3,12})(?=[/?#]|$)/i.exec(u))) return { tipo: "streamable", nombre: "Streamable", tocable: true, src: "https://streamable.com/e/" + m[1] };
  // Cloudinary entrega en .mp4 cualquier video subido, aunque el enlace termine en .mov u otro.
  if ((m = /^(https:\/\/res\.cloudinary\.com\/[^\s"'<>?#]+\/video\/upload\/[^\s"'<>?#]+?)(?:\.(?:mp4|mov|webm|m4v|avi|mkv))?(?:[?#].*)?$/i.exec(u))) return { tipo: "directo", nombre: "Cloudinary", src: m[1] + ".mp4" };
  return esVideoDirecto(u) ? { tipo: "directo", nombre: "Video", src: u } : null;
}

/** Reproductor de otra página, encerrado: sin permiso para abrir pestañas ni aplicaciones, ni para cambiar de página. */
function marco(src, w, h, titulo) {
  const f = nodo("iframe"); f.title = titulo; f.style.width = w + "px"; f.style.height = h + "px"; f.referrerPolicy = "strict-origin-when-cross-origin";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-presentation"); f.src = src;
  return f;
}
/** Órdenes que entiende cada reproductor: seguir, pausar y activar el sonido. */
const ORDENES = {
  youtube: (o) => ({ seguir: ["playVideo"], pausar: ["pauseVideo"], sonar: ["unMute", "playVideo"] })[o].map(func => JSON.stringify({ event: "command", func, args: [] })),
  vimeo: (o) => ({ seguir: [["play"]], pausar: [["pause"]], sonar: [["setMuted", false], ["setVolume", 1], ["play"]] })[o].map(([method, value]) => JSON.stringify({ method, value }))
};

/** ¿Hay algo que mostrar? (`local` = video elegido en este equipo, solo para probar). */
export function tieneContenido(c, local = "") {
  if (c.tipo === "video") return !!(local || fuenteDe(c.video.url));
  return !!c[c.tipo].texto.trim();
}

/** Lo que viaja en el enlace: solo el tipo elegido, con límites. Sirve también para validar lo leído. */
export function contenidoPublico(c) {
  const t = (v, n) => String(v ?? "").slice(0, n), tipo = Object.hasOwn(TIPOS_CONTENIDO, c && c.tipo) ? c.tipo : "frase", d = (c && c[tipo]) || {};
  if (tipo === "frase") return { tipo, frase: { texto: t(d.texto, 280), movimiento: Object.hasOwn(MOVIMIENTOS, d.movimiento) ? d.movimiento : "letras", fondo: Object.hasOwn(FONDOS, d.fondo) ? d.fondo : "oscuro" } };
  if (tipo === "video") return { tipo, video: { url: t(d.url, 500), encaje: Object.hasOwn(ENCAJES, d.encaje) ? d.encaje : "llenar" } };
  const op = Array.from({ length: 4 }, (_, i) => t(Array.isArray(d.opciones) ? d.opciones[i] : "", 80));
  return { tipo, pregunta: { texto: t(d.texto, 280), modo: Object.hasOwn(MODOS, d.modo) ? d.modo : "opciones", opciones: op, correcta: Number.isInteger(d.correcta) && d.correcta >= 0 && d.correcta < 4 && op[d.correcta].trim() ? d.correcta : -1, respuesta: t(d.respuesta, 280) } };
}

const CSS = `
.av{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;font-family:'Manrope',Arial,sans-serif;color:#fff;box-sizing:border-box;}
.av *{box-sizing:border-box;} .av-caja > *{flex:none;}
.av-caja{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6%;text-align:center;}
.av-oscuro{background:rgba(24,14,8,.62);} .av-claro{background:rgba(255,252,246,.8);color:#2a1d14;} .av-ninguno{text-shadow:0 2px 3px #000,0 0 16px #000,0 0 4px #000;}
.av-frase{font-family:'Fraunces',Georgia,serif;font-weight:700;line-height:1.15;max-width:100%;overflow-wrap:break-word;}
.av-frase i{font-style:normal;display:inline-block;white-space:nowrap;} .av-frase b{font-weight:inherit;display:inline-block;}
.av-on .av-letras b{animation:av-letra .35s both;} @keyframes av-letra{from{opacity:0;transform:translateY(.35em) scale(.6);}}
.av-on .av-cae i{animation:av-cae .7s both cubic-bezier(.2,1.4,.4,1);} @keyframes av-cae{from{opacity:0;transform:translateY(-3em) rotate(-9deg);}}
.av-on .av-flota{animation:av-flota 3.6s ease-in-out infinite;} @keyframes av-flota{0%,100%{transform:translateY(-3%) rotate(-1.4deg);}50%{transform:translateY(5%) rotate(1.4deg);}}
.av-on .av-late{animation:av-late 1.5s ease-in-out infinite;} @keyframes av-late{0%,100%{transform:scale(.95);}30%{transform:scale(1.06);}}
.av-preg{font-weight:800;line-height:1.2;overflow-wrap:break-word;max-width:100%;} .av-on .av-preg{animation:av-cae .7s both cubic-bezier(.2,1.4,.4,1);}
.av-ops{display:grid;gap:.45em;width:100%;margin-top:.8em;} .av-ops.dos{grid-template-columns:1fr 1fr;}
.av button{font:inherit;font-weight:700;font-size:.72em;line-height:1.2;border:none;border-radius:.6em;padding:.55em .8em;background:#fffaf2;color:#2a1d14;cursor:pointer;overflow-wrap:anywhere;}
.av-on .av-ops button{animation:av-letra .4s both;} .av button:focus-visible{outline:4px solid #ffc04d;}
.av button.si{background:#1f7a45;color:#fff;} .av button.no{background:#a83226;color:#fff;}
.av-resp{margin-top:.7em;font-size:.8em;font-weight:700;line-height:1.3;}
.av-video{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;} .av-video iframe,.av-video video{flex:none;border:0;background:#000;display:block;}
@media (prefers-reduced-motion:reduce){.av *{animation-duration:.01s !important;animation-iteration-count:1 !important;animation-delay:0s !important;}}
`;
function estilos() {
  if (document.getElementById("arte-contenido")) return;
  const s = document.createElement("style"); s.id = "arte-contenido"; s.textContent = CSS; document.head.appendChild(s);
}
const nodo = (tag, clase = "", texto) => { const n = document.createElement(tag); if (clase) n.className = clase; if (texto != null) n.textContent = texto; return n; };

/** La letra más grande con la que el contenido cabe en su caja. */
function ajustar(caja, el, max, min = 12) {
  let a = min, b = max;
  for (let i = 0; i < 9; i++) { const m = (a + b) / 2; el.style.fontSize = m + "px"; if (el.offsetHeight <= caja.clientHeight * 0.9 && el.scrollWidth <= el.clientWidth + 1) a = m; else b = m; }
  el.style.fontSize = a + "px";
}

/**
 * Crea el contenido de una imagen de proporción ar (ancho / alto). Devuelve
 * { el, w, h, entrar, salir, sonido, enSilencio, tocable, enviada, destruir }; `el` mide w × h y
 * quien llama lo ubica con transform. opciones: previa (editor), local (URL blob),
 * silencio (iPhone exige empezar sin sonido), alResponder(i) (la primera opción que se
 * toca; los intentos siguientes no avisan), alEscribir() (tocó «Responder» en una
 * pregunta de respuesta escrita; al enviarla, quien llama usa `enviada`).
 */
export function crearContenido(c, ar, { previa = false, local = "", silencio = false, alResponder = null, alEscribir = null } = {}) {
  estilos();
  const L = 720, w = Math.round(ar >= 1 ? L : L * ar), h = Math.round(ar >= 1 ? L / ar : L), el = nodo("div", "av");
  el.style.width = w + "px"; el.style.height = h + "px";
  const fuente = c.tipo === "video" && !local ? fuenteDe(c.video.url) : null, tocable = !!fuente && !!fuente.tocable;
  let medio = null, callado = silencio || previa, acomodar = () => {}, alEntrar = () => {}, enviada = () => {};
  const orden = (o) => { if (medio && medio.tagName === "IFRAME" && medio.contentWindow && ORDENES[fuente.tipo]) ORDENES[fuente.tipo](o).forEach(m => medio.contentWindow.postMessage(m, "*")); };

  if (c.tipo === "frase") {
    const f = c.frase, caja = nodo("div", "av-caja av-" + f.fondo), t = nodo("div", "av-frase av-" + f.movimiento); let n = 0;
    t.setAttribute("aria-label", f.texto);
    f.texto.split("\n").forEach((renglon, j) => {
      if (j) t.append(document.createElement("br"));
      renglon.split(/\s+/).filter(Boolean).forEach((p, k) => {
        if (k) t.append(" ");
        const pal = nodo("i"); pal.setAttribute("aria-hidden", "true"); pal.style.animationDelay = n * 0.05 + "s";
        for (const ch of p) { const l = nodo("b", "", ch); l.style.animationDelay = n++ * 0.045 + "s"; pal.append(l); }
        t.append(pal);
      });
    });
    caja.append(t); el.append(caja); acomodar = () => ajustar(caja, t, Math.min(w, h) * 0.3);
  } else if (c.tipo === "pregunta") {
    const p = c.pregunta, caja = nodo("div", "av-caja av-oscuro"), t = nodo("div", "", null), ops = p.opciones.map((o, i) => [o.trim(), i]).filter(([o]) => o);
    t.style.width = "100%"; t.append(nodo("div", "av-preg", p.texto));
    const resp = nodo("div", "av-resp"); resp.setAttribute("role", "status");
    const letra = () => ajustar(caja, t, Math.min(w, h) * 0.1); let respondida = false;
    if (p.modo === "abierta") {
      const g = nodo("div", "av-ops"), b = nodo("button", "", "Responder"); b.type = "button"; b.onclick = () => { if (alEscribir) alEscribir(); };
      g.append(b); t.append(g); enviada = () => { g.remove(); resp.textContent = "Respuesta enviada"; letra(); };
    } else if (ops.length) {
      const g = nodo("div", "av-ops" + (ar >= 1 && ops.length > 2 ? " dos" : ""));
      ops.forEach(([o, i], k) => {
        const b = nodo("button", "", o); b.type = "button"; b.style.animationDelay = 0.3 + k * 0.12 + "s";
        b.onclick = () => {
          if (!respondida) { respondida = true; if (alResponder) alResponder(i); }
          if (p.correcta < 0) { for (const x of g.children) x.className = ""; b.className = "si"; } else b.className = i === p.correcta ? "si" : "no";
          if (p.correcta < 0 || i === p.correcta) { resp.textContent = p.respuesta || (p.correcta < 0 ? "" : "¡Correcto!"); letra(); }
          else { resp.textContent = "Inténtalo otra vez"; letra(); }
        };
        g.append(b);
      });
      t.append(g);
    } else if (p.respuesta.trim()) {
      const g = nodo("div", "av-ops"), b = nodo("button", "", "Ver respuesta"); b.type = "button";
      b.onclick = () => { g.remove(); resp.textContent = p.respuesta; letra(); }; g.append(b); t.append(g);
    }
    t.append(resp); caja.append(t); el.append(caja); acomodar = letra;
  } else {
    const caja = nodo("div", "av-video"); el.append(caja);
    alEntrar = () => {
      if (medio) { if (medio.tagName === "VIDEO") medio.play().catch(() => {}); else orden("seguir"); return; }
      const tipo = fuente ? fuente.tipo : "", llenar = h > w && c.video.encaje !== "completo", solo = previa ? 0 : 1, mudo = callado ? 1 : 0;
      // En una imagen vertical el video ocupa todo el alto y se recortan sus lados; un Short ya es vertical y cabe entero.
      const [ancho, alto] = !llenar ? [Math.min(w, (h * 16) / 9), Math.min(h, (w * 9) / 16)] : fuente && fuente.corto ? [w, h] : [(h * 16) / 9, h];
      if (tipo === "spotify") { medio = marco(fuente.src, Math.min(w, 560), h >= 352 ? 352 : 152, "Spotify"); medio.style.background = "transparent"; medio.style.borderRadius = "12px"; }
      else if (tocable) medio = marco(fuente.src, w, h, fuente.nombre);
      // YouTube y Vimeo son horizontales: en una imagen horizontal ocupan todo el ancho posible.
      else if (tipo === "youtube") medio = marco("https://www.youtube-nocookie.com/embed/" + fuente.id + "?playsinline=1&rel=0&enablejsapi=1&loop=1&playlist=" + fuente.id + "&autoplay=" + solo + "&mute=" + mudo, ancho, alto, "Video");
      else if (tipo === "vimeo") medio = marco(fuente.src + "playsinline=1&loop=1&dnt=1&title=0&byline=0&portrait=0&autoplay=" + solo + "&muted=" + mudo, ancho, alto, "Video");
      else if (local || fuente) {
        medio = nodo("video"); medio.src = local || fuente.src; medio.loop = true; medio.playsInline = true; medio.controls = previa; medio.muted = callado;
        medio.style.cssText = "width:100%;height:100%;background:transparent;object-fit:" + (llenar ? "cover" : "contain");
      }
      if (!medio) return;
      caja.append(medio);
      if (medio.tagName === "VIDEO" && !previa) medio.play().catch(() => { callado = true; medio.muted = true; medio.play().catch(() => {}); });
    };
  }
  return {
    el, w, h, acomodar,
    /** La respuesta escrita ya se envió: cambia el botón por el aviso. */
    enviada: () => enviada(),
    /** Muestra el contenido desde el comienzo de su movimiento. */
    entrar() { acomodar(); el.classList.remove("av-on"); void el.offsetWidth; el.classList.add("av-on"); alEntrar(); },
    tocable,
    /** Los «tocables» no se pueden pausar desde aquí: se quita el reproductor para que no siga sonando. */
    salir() { if (tocable && medio) { medio.remove(); medio = null; } if (medio) medio.tagName === "VIDEO" ? medio.pause() : orden("pausar"); },
    enSilencio: () => !!medio && callado && !tocable,
    sonido() { callado = false; if (medio && medio.tagName === "VIDEO") { medio.muted = false; medio.play().catch(() => {}); } else orden("sonar"); },
    destruir() { if (medio && medio.tagName === "VIDEO") { medio.pause(); medio.removeAttribute("src"); medio.load(); } el.remove(); medio = null; }
  };
}
