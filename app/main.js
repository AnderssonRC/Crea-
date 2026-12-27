// main.js — arranque de la app de una sola página (igual que Agenda Docente).
// Carga Firebase y la sesión una vez; cada pantalla se descarga solo cuando
// se abre (y luego queda en memoria). Las rutas van en el hash: #/, #/admin…

import { html, render, useState, useEffect } from "./lib.js";
import { getSession, onSession } from "./session.js";
import { onDataError } from "./data.js";
import { RUTAS } from "./rutas.js?v=20261227b";
// Marca Res Cogitans BETA 1.1: barra inferior + "El proyecto", bienvenida y Términos.
import { ResCogitasFooter, RcPieEspacio, RC_PIE_ALTO } from "./rescogitans/pie.js";
import { TerminosGate } from "./rescogitans/terminos.js";

const cargadas = {}; // ruta -> componente ya descargado

function rutaActual() {
  const r = location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
  return Object.prototype.hasOwnProperty.call(RUTAS, r) && r !== "login" ? r : "";
}

function useRuta() {
  const [ruta, setRuta] = useState(rutaActual);
  useEffect(() => {
    const f = () => setRuta(rutaActual());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return ruta;
}

function Splash() {
  return html`
    <div style="min-height:var(--alto-vista,100vh);display:flex;align-items:center;justify-content:center;background:oklch(96.6% 0.012 72);">
      <img src="logo-192.png" alt="" style="width:64px;height:64px;border-radius:16px;opacity:.85;"/>
    </div>`;
}

/* Las demás pantallas se descargan en segundo plano, cuando la primera ya se ve,
 * para que después abran al instante. */
let precargadas = false;
function precargarPantallas() {
  if (precargadas) return;
  precargadas = true;
  setTimeout(() => {
    for (const r of Object.keys(RUTAS)) {
      if (!cargadas[r]) RUTAS[r].cargar().then(m => { cargadas[r] = m.default; }).catch(() => {});
    }
  }, 800);
}

function Vista({ nombre, props }) {
  const [Comp, setComp] = useState(() => cargadas[nombre] || null);
  const [error, setError] = useState(false);
  useEffect(() => { if (Comp || error) precargarPantallas(); }, [Comp, error]);

  useEffect(() => {
    if (cargadas[nombre]) return;
    let vivo = true;
    RUTAS[nombre].cargar()
      .then(m => { cargadas[nombre] = m.default; if (vivo) setComp(() => m.default); })
      .catch(e => { console.error(e); if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [nombre]);

  if (error) {
    return html`<div style="padding:60px 20px;text-align:center;font-family:'Fraunces',serif;color:oklch(45% 0.02 55);">
      No se pudo cargar esta sección. <a href="" style="text-decoration:underline;">Recargar</a></div>`;
  }
  if (!Comp) return html`<${Splash}/>`;
  return html`<${Comp} ...${props}/>`;
}

/** Aviso flotante para errores de guardado/carga. */
function Avisos() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    let t;
    const off = onDataError(m => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(""), 6000); });
    return () => { off(); clearTimeout(t); };
  }, []);
  if (!msg) return null;
  return html`<div role="alert" style="position:fixed;left:50%;bottom:calc(20px + ${RC_PIE_ALTO});transform:translateX(-50%);z-index:1000;background:oklch(30% 0.06 25);color:oklch(96% 0.02 25);padding:12px 18px;border-radius:10px;font-size:14px;font-weight:600;box-shadow:0 10px 30px oklch(20% 0.03 25 / 0.35);max-width:calc(100% - 32px);">${msg}</div>`;
}

function App() {
  const [ses, setSes] = useState(getSession);
  const ruta = useRuta();
  useEffect(() => onSession(setSes), []);

  const dentro = ses.status === "dentro";
  let nombre = !dentro ? "login" : ruta;
  if (dentro && RUTAS[nombre].soloAdmin && !ses.esAdmin) nombre = "";

  // Sin espacio reservado para la barra de desplazamiento en el ingreso (fondo oscuro).
  useEffect(() => { document.documentElement.classList.toggle("sin-margen", nombre === "login"); }, [nombre]);

  useEffect(() => {
    document.title = RUTAS[nombre].titulo;
    window.scrollTo(0, 0);
  }, [nombre]);

  // Marca Res Cogitans: fuera de las vistas, para que no se reinicie al cambiar
  // de pantalla. TerminosGate solo actúa con la sesión iniciada.
  const marca = html`<${ResCogitasFooter} key="rc-pie"/><${TerminosGate} key="rc-terminos"/>`;

  if (ses.status === "cargando") return html`<${Splash}/>${marca}`;

  return html`
    <${Vista} key=${nombre} nombre=${nombre} props=${{ sesion: ses }}/>
    <${RcPieEspacio}/>
    <${Avisos}/>
    ${marca}`;
}

render(html`<${App}/>`, document.getElementById("app"));
