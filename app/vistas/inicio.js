// inicio.js — tablero del docente en Crea+.
//
// Franja izquierda: navegación. En computador se pliega a una columna de mesas pequeñas;
//   en celular se abre encima de la página con el botón de la barra superior.
// Tablero:
//   arriba       → saludo con el nombre, de lado a lado (mesón de trabajo y reloj)
//   al centro    → «Mesas de taller» (definidas en app/rutas.js): puestos iguales, sin huecos.
//                  Caben en una sola fila o, si no hay ancho, uno debajo de otro.
//   a la derecha → «Artefactos creados», que también se pliega. En pantallas angostas va
//                  entre el saludo y las mesas.
// Lo que cada quien deja plegado se recuerda en este navegador (clave creamas_inicio).
// Los dibujos están en taller.js.
import { html, useState, useEffect, useRef } from "../lib.js";
import { db, collection, query, orderBy, limit, onSnapshot } from "../firebase.js";
import { cerrarSesion } from "../session.js";
import { MESAS } from "../rutas.js?v=20261227j";
import { css, msDe, haceCuanto } from "../ui.js";
import { svgLinea, tipoDe } from "../iconos.js?v=20261227h";
import { EscenaMesa, EscenaSaludo, MesaMini } from "./taller.js?v=20261227j";

/** Cuántos artefactos recientes se muestran en la franja. */
const MAX_ARTEFACTOS = 40;

const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(89.5% 0.018 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)";
const CAFE_OSC = "oklch(21% 0.035 42)";
const NARANJA = "oklch(62% 0.17 48)", AMARILLO = "oklch(84% 0.15 88)";

const svg = svgLinea;
const ICONO = {
  inicio: svg(html`<path d="M3.5 10.5L12 4l8.5 6.5"/><path d="M5.500 9v10.500h13V9"/><path d="M10 19.500v-5.500h4v5.500"/>`, 20),
  admin: svg(html`<path d="M12 2.800l7 3.600v5.400c0 4.400-2.900 7.600-7 9.200-4.100-1.600-7-4.800-7-9.200V6.400l7-3.600z"/>`, 20),
  salir: svg(html`<path d="M9 20.500H5.500a1.500 1.500 0 01-1.500-1.500V5a1.500 1.500 0 011.500-1.500H9"/><path d="M15.500 16.500L20 12l-4.500-4.500M20 12H9"/>`, 19),
  flecha: svg(html`<path d="M5 12h14M13 6l6 6-6 6"/>`, 15),
  menu: svg(html`<path d="M4 7h16M4 12h16M4 17h16"/>`, 22),
  izquierda: svg(html`<path d="M14.500 6l-6 6 6 6"/>`, 18),
  buscar: svg(html`<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>`, 15)
};

css("v-inicio", `
  .in-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;}
  .in-raiz a:focus-visible,.in-raiz button:focus-visible{outline:3px solid ${NARANJA};outline-offset:2px;}
  .in-boton{display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;padding:0;border-radius:10px;border:1px solid transparent;
    background:transparent;color:inherit;cursor:pointer;transition:background .15s,border-color .15s;}
  .in-boton svg{transition:transform .25s;}

  /* ----- franja izquierda ----- */
  .in-lado{display:flex;flex-direction:column;flex:none;box-sizing:border-box;width:256px;height:var(--alto-vista,100vh);padding:18px 14px 16px;overflow-x:hidden;overflow-y:auto;
    background:linear-gradient(180deg, ${CAFE_OSC}, oklch(18% 0.03 40));color:oklch(86% 0.02 65);scrollbar-width:none;}
  .in-lado::-webkit-scrollbar{display:none;}
  .in-lado-cab{display:flex;align-items:center;gap:11px;padding:0 0 6px 6px;}
  .in-lado .in-boton{color:oklch(84% 0.04 65);background:oklch(28% 0.042 44);}
  .in-lado .in-boton:hover{background:oklch(35% 0.055 46);color:oklch(98% 0.01 70);}
  .in-seccion{font-size:12px;font-weight:700;color:oklch(68% 0.035 60);padding:18px 10px 7px;white-space:nowrap;}
  .in-nav{display:flex;align-items:center;gap:12px;height:48px;padding:0 10px;border-radius:12px;color:oklch(86% 0.025 65);font-size:14px;font-weight:600;
    box-sizing:border-box;flex:none;white-space:nowrap;transition:background .15s,color .15s;}
  .in-nav-ic{width:34px;height:34px;display:flex;align-items:center;justify-content:center;flex:none;}
  a.in-nav:hover{background:oklch(30% 0.045 45);color:oklch(97% 0.01 70);}
  .in-nav.on,a.in-nav.on:hover{background:oklch(97% 0.012 70);color:${TINTA};}
  .in-nav.apagado{opacity:.6;}
  .in-nav small{margin-left:auto;font-size:11px;font-weight:700;color:oklch(78% 0.1 70);}
  .in-cuenta{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;background:oklch(27% 0.04 44);flex:none;}
  .in-inicial{width:36px;height:36px;border-radius:50%;background:${AMARILLO};display:flex;align-items:center;justify-content:center;color:oklch(22% 0.04 45);font-weight:800;font-size:15px;flex:none;}
  .in-top{display:flex;align-items:center;gap:12px;padding:10px 16px;background:${CAFE_OSC};color:oklch(97% 0.01 70);position:sticky;top:0;z-index:40;}
  .in-velo{position:fixed;inset:0;z-index:54;background:oklch(16% 0.03 40 / 0.6);}
  @media (min-width:960px){
    .in-lado{position:sticky;top:0;transition:width .25s ease;}
    .in-top,.in-velo{display:none;}
    .in-lado.plegada{width:76px;}
    .in-lado.plegada .in-lado-cab{flex-direction:column;padding:0 0 4px;}
    .in-lado.plegada .in-texto,.in-lado.plegada .in-nav small{display:none;}
    .in-lado.plegada .in-seccion{font-size:0;height:1px;padding:0;margin:12px 8px;background:oklch(36% 0.04 45);flex:none;}
    .in-lado.plegada .in-nav{padding:0 7px;}
    .in-lado.plegada .in-cuenta{flex-direction:column;padding:8px 6px;}
    .in-lado.plegada .in-lado-cab .in-boton svg{transform:rotate(180deg);}
  }
  @media (max-width:959.9px){
    .in-lado{position:fixed;left:0;top:0;z-index:55;width:min(290px,86vw);transform:translateX(-100%);visibility:hidden;transition:transform .25s ease,visibility .25s;}
    .in-lado.abierta{transform:none;visibility:visible;box-shadow:12px 0 40px oklch(15% 0.03 40 / 0.45);}
  }

  /* ----- saludo, de lado a lado ----- */
  .in-main{flex:1;min-width:0;display:flex;flex-direction:column;}
  .in-hero{position:relative;overflow:hidden;container-type:inline-size;color:oklch(98% 0.01 70);
    background:linear-gradient(100deg, oklch(26% 0.05 38), oklch(37% 0.09 40) 55%, oklch(33% 0.075 40));}
  .in-hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:30px;background:linear-gradient(180deg, #dfb98a 0 13px, #b98452 13px 25px, #7d5030 25px);}
  .in-hero-dentro{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,580px) minmax(0,1fr);align-items:center;gap:0 28px;min-height:320px;
    background:radial-gradient(ellipse 44% 120% at var(--foco,50%) 34%, oklch(56% 0.14 52 / 0.85), transparent 100%);
    padding:0 clamp(18px,3cqw,48px) 20px;box-sizing:border-box;}
  .in-hero-texto{padding:26px 0 30px;min-width:0;}
  .in-hero-saludo{font-size:16px;font-weight:600;color:oklch(89% 0.09 82);margin:0;}
  .in-hero h1{font-family:'Fraunces',serif;font-size:clamp(32px,3.500cqw,54px);font-weight:600;margin:4px 0 12px;line-height:1.05;letter-spacing:-.015em;overflow-wrap:break-word;text-wrap:balance;}
  .in-hero-lema{font-size:15px;line-height:1.55;color:oklch(92% 0.025 70);margin:0;max-width:46ch;text-wrap:pretty;}
  .in-hero-cifras{font-size:14px;font-weight:700;color:oklch(89% 0.09 82);margin:14px 0 0;min-height:20px;}
  .in-hero-escena{align-self:end;display:block;width:100%;height:auto;max-height:280px;overflow:visible;}
  .in-reloj{text-align:right;padding-bottom:10px;}
  .in-hora{font-family:'IBM Plex Mono',monospace;font-weight:500;font-size:clamp(28px,2.700cqw,42px);line-height:1;letter-spacing:-.03em;white-space:nowrap;}
  .in-hora span{font-size:.45em;opacity:.75;margin-left:6px;}
  .in-fecha{font-size:13.500px;font-weight:600;color:oklch(90% 0.04 75);margin-top:9px;}
  @container (max-width:1180px){
    .in-hero-dentro{grid-template-columns:minmax(0,1fr) minmax(0,46%);--foco:75%;min-height:290px;}
    .in-hero-texto{padding-bottom:12px;}
    .in-reloj{grid-column:1;grid-row:2;text-align:left;padding-bottom:28px;}
    .in-hero-escena{grid-column:2;grid-row:1 / 3;}
  }
  @container (max-width:700px){
    .in-hero-dentro{grid-template-columns:minmax(0,1fr);min-height:0;--foco:50%;}
    .in-hero-escena{grid-column:1;grid-row:3;max-height:190px;overflow:hidden;}
    .in-reloj{padding-bottom:18px;}
  }

  /* ----- tablero ----- */
  .in-cuerpo{padding:22px clamp(14px,2.200vw,36px) 32px;box-sizing:border-box;container-type:inline-size;}
  .cr-tablero{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:20px;transition:grid-template-columns .25s ease;}
  .cr-tablero.sin-arts{grid-template-columns:minmax(0,1fr) 64px;}
  .in-tarjeta{background:${PAPEL};border:1px solid ${BORDE};border-radius:18px;overflow:hidden;box-sizing:border-box;}
  .in-cab{display:flex;align-items:center;gap:10px;height:58px;padding:0 12px 0 20px;box-sizing:border-box;flex:none;}
  .in-titulo-sec{font-size:17px;font-weight:800;color:${TINTA};margin:0;white-space:nowrap;}
  .in-cab .in-boton{color:${TINTA2};border-color:${BORDE};}
  .in-cab .in-boton:hover{background:oklch(95% 0.02 68);color:${TINTA};}

  /* ----- mesas de taller: --n puestos iguales ----- */
  .cr-mesas{min-width:0;container-type:inline-size;}
  .cr-mesas-grid{display:grid;grid-template-columns:minmax(0,1fr);grid-auto-rows:1fr;gap:1px;background:${BORDE};border-top:1px solid ${BORDE};}
  .mt-puesto{position:relative;display:grid;grid-template-columns:clamp(112px,28cqw,210px) minmax(0,1fr);background:${PAPEL};color:${TINTA};min-width:0;transition:background .2s;}
  a.mt-puesto:focus-visible{outline-offset:-4px;}
  .mt-escena{display:block;width:100%;height:100%;min-height:136px;}
  .mt-objeto{transition:transform .3s cubic-bezier(.2,.8,.3,1);}
  .mt-texto{display:flex;flex-direction:column;gap:6px;padding:16px 18px;min-width:0;}
  .mt-texto h3{font-size:16.500px;font-weight:800;line-height:1.25;margin:0;text-wrap:balance;}
  .mt-texto p{font-size:13.500px;line-height:1.5;color:${TINTA2};margin:0;text-wrap:pretty;}
  .mt-pie{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;margin-top:auto;padding-top:10px;font-size:13px;font-weight:600;color:${TINTA2};}
  .mt-abrir{display:inline-flex;align-items:center;gap:6px;font-weight:800;color:color-mix(in oklab, var(--mod) 82%, black);}
  .mt-abrir svg{transition:transform .2s;}
  a.mt-puesto:hover{background:color-mix(in oklab, var(--mod) 8%, ${PAPEL});}
  a.mt-puesto:hover .mt-objeto{transform:translateY(-5px);}
  a.mt-puesto:hover .mt-abrir svg{transform:translateX(4px);}
  @container (min-width:880px){
    .cr-mesas-grid.en-fila{grid-template-columns:repeat(var(--n),minmax(0,1fr));}
    .en-fila .mt-puesto{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr;}
    .en-fila .mt-escena{height:auto;min-height:0;aspect-ratio:300/222;}
  }

  /* ----- artefactos creados ----- */
  .cr-arts{position:relative;min-width:0;}
  .cr-arts-caja{display:flex;flex-direction:column;}
  .cr-cuantos{font-size:14px;font-weight:700;color:${TINTA2};margin-right:auto;}
  .cr-buscador{position:relative;padding:0 14px 10px;flex:none;}
  .cr-buscador svg{position:absolute;left:26px;top:11px;color:${TINTA2};pointer-events:none;}
  .cr-buscar{width:100%;box-sizing:border-box;display:block;height:38px;padding:0 12px 0 36px;border-radius:10px;border:1px solid ${BORDE};background:${FONDO};font-size:13.500px;color:${TINTA};outline:none;}
  .cr-buscar:focus{border-color:${NARANJA};}
  .cr-arts-lista{display:flex;flex-direction:column;gap:2px;padding:8px;overflow-y:auto;min-height:0;flex:1;border-top:1px solid ${BORDE};}
  .cr-art{display:flex;align-items:center;gap:12px;padding:8px;border-radius:12px;min-width:0;flex:none;box-sizing:border-box;transition:background .15s;}
  a.cr-art:hover{background:oklch(95.500% 0.02 70);}
  .cr-art-foto{width:54px;height:54px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;overflow:hidden;background:oklch(94% 0.03 70);}
  .cr-art-foto img{width:100%;height:100%;object-fit:cover;display:block;}
  .cr-art-datos{min-width:0;flex:1;font-size:12.500px;font-weight:600;color:${TINTA2};line-height:1.4;}
  .cr-art-datos > *{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .cr-art-datos b{display:block;font-size:14px;font-weight:700;color:${TINTA};}
  .cr-aviso{font-size:13.500px;color:${TINTA2};line-height:1.55;margin:0;padding:18px 20px;border-top:1px solid ${BORDE};}
  .cr-arts.plegada .cr-arts-resto{display:none;}
  .cr-arts-resto{display:flex;flex-direction:column;min-height:0;flex:1;}
  @container (min-width:900.1px){
    /* La franja mide lo mismo que las mesas; si hay muchos artefactos, se desplaza por dentro. */
    .cr-arts{min-height:360px;}
    .cr-arts-caja{position:absolute;inset:0;}
    .cr-arts .in-boton svg{transform:rotate(180deg);}
    .cr-arts.plegada .in-boton svg{transform:none;}
    .cr-arts.plegada .in-cab{flex-direction:column;height:auto;padding:11px 0;gap:14px;}
    .cr-arts.plegada .in-boton{order:-2;}
    .cr-arts.plegada .cr-cuantos{order:-1;margin:0;}
    .cr-arts.plegada .in-titulo-sec{writing-mode:vertical-rl;font-size:15px;}
  }
  @container (max-width:900px){
    .cr-tablero,.cr-tablero.sin-arts{grid-template-columns:minmax(0,1fr);}
    .cr-arts{order:-1;}
    .cr-arts .in-boton svg{transform:rotate(90deg);}
    .cr-arts.plegada .in-boton svg{transform:rotate(-90deg);}
    .cr-arts-lista{flex-direction:row;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;}
    .cr-art{flex:0 0 min(260px,80%);scroll-snap-align:start;}
  }
  @media (prefers-reduced-motion:reduce){.in-raiz *{transition:none !important;}}
`);

/* ---------- lo que queda plegado ---------- */
const CLAVE = "creamas_inicio";
function usePreferencias() {
  const [p, setP] = useState(() => {
    const w = window.innerWidth; // en portátiles la franja de artefactos empieza plegada: así las mesas caben en una fila
    let guardado = null;
    try { guardado = JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch {}
    return { lado: w >= 1280, arts: w >= 1440 || w < 960, ...guardado };
  });
  const alternar = (k) => setP(v => {
    const n = { ...v, [k]: !v[k] };
    try { localStorage.setItem(CLAVE, JSON.stringify(n)); } catch {}
    return n;
  });
  return [p, alternar];
}

/* ---------- reloj y saludo ---------- */
function Reloj() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const hora = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true });
  return html`
    <div class="in-reloj">
      <div class="in-hora">${hora}<span aria-hidden="true">${String(now.getSeconds()).padStart(2, "0")}</span></div>
      <div class="in-fecha">${mayuscula(now.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
    </div>`;
}

/** Solo la primera letra en mayúscula («Martes, 15 de diciembre de 2026»). */
const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const saludoTexto = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
const cuantos = (n) => n + (n >= MAX_ARTEFACTOS ? "+" : "") + (n === 1 ? " artefacto" : " artefactos");

/* ---------- Artefactos creados ---------- */

/** Escucha los artefactos del docente (usuarios/{uid}/artefactos), del más reciente al más antiguo. */
function useArtefactos(uid) {
  const [estado, setEstado] = useState({ lista: null, error: false });
  useEffect(() => {
    if (!uid || !db) return;
    const q = query(collection(db, "usuarios", uid, "artefactos"), orderBy("editado", "desc"), limit(MAX_ARTEFACTOS));
    return onSnapshot(q,
      (snap) => setEstado({ lista: snap.docs.map(d => ({ id: d.id, ...d.data() })), error: false }),
      (err) => { console.error("Artefactos:", err); setEstado({ lista: [], error: true }); });
  }, [uid]);
  return estado;
}

const MESA_POR_ID = new Map(MESAS.map(m => [m.id, m]));
const nombreMesa = (m) => m ? m.corto || m.titulo : "";

function Artefacto({ a }) {
  const mesa = MESA_POR_ID.get(a.mesa);
  const destino = mesa && mesa.cargar ? "#/" + mesa.id + (a.tipo ? "/" + a.tipo : "") + "?a=" + encodeURIComponent(a.id) : null;
  const foto = typeof a.miniatura === "string" && a.miniatura.startsWith("data:image/") ? a.miniatura : "";
  const cuerpo = html`
    <span class="cr-art-foto">${foto ? html`<img src=${foto} alt=""/>` : html`<${MesaMini} id=${a.mesa} t=${40}/>`}</span>
    <span class="cr-art-datos">
      <b>${a.titulo || "Sin título"}</b>
      <div>${tipoDe(a.tipo).nombre}</div>
      <div>${haceCuanto(msDe(a.editado) || msDe(a.creado))}</div>
    </span>`;
  const ayuda = (a.titulo || "Sin título") + (mesa ? " · " + nombreMesa(mesa) : "");
  return destino
    ? html`<a class="cr-art" href=${destino} title=${ayuda}>${cuerpo}</a>`
    : html`<div class="cr-art" title=${ayuda}>${cuerpo}</div>`;
}

function FranjaArtefactos({ lista, error, abierta, alternar }) {
  const [filtro, setFiltro] = useState("");
  const cargando = lista === null;
  const f = filtro.trim().toLowerCase();
  const vistos = cargando ? [] : lista.filter(a => !f || (a.titulo || "").toLowerCase().includes(f) || (MESA_POR_ID.get(a.mesa)?.titulo || "").toLowerCase().includes(f));
  const accion = abierta ? "Plegar artefactos creados" : "Desplegar artefactos creados";

  return html`
    <aside class=${"cr-arts" + (abierta ? "" : " plegada")} aria-labelledby="cr-arts-titulo">
      <div class="in-tarjeta cr-arts-caja">
        <div class="in-cab">
          <h2 id="cr-arts-titulo" class="in-titulo-sec">Artefactos creados</h2>
          <span class="cr-cuantos">${cargando || error ? "" : lista.length + (lista.length >= MAX_ARTEFACTOS ? "+" : "")}</span>
          <button type="button" class="in-boton" onClick=${alternar} aria-expanded=${abierta ? "true" : "false"} aria-controls="cr-arts-resto" aria-label=${accion} title=${accion}>${ICONO.izquierda}</button>
        </div>
        <div id="cr-arts-resto" class="cr-arts-resto">
          ${cargando ? html`<p class="cr-aviso">Cargando…</p>`
          : error ? html`<p class="cr-aviso" style="color:oklch(48% 0.16 25);">No se pudieron leer tus artefactos. Revisa tu conexión o que las reglas de Firestore estén publicadas.</p>`
          : lista.length === 0 ? html`<p class="cr-aviso">Tu repisa está vacía. Lo que crees y guardes en las mesas de taller aparecerá aquí, a la mano.</p>`
          : html`
            ${lista.length > 5 && html`
              <div class="cr-buscador">${ICONO.buscar}
                <input class="cr-buscar" type="search" placeholder="Buscar artefacto" aria-label="Buscar artefacto" value=${filtro} onInput=${(e) => setFiltro(e.target.value)}/>
              </div>`}
            ${vistos.length === 0
              ? html`<p class="cr-aviso">Ningún artefacto coincide con «${filtro}».</p>`
              : html`<div class="cr-arts-lista">${vistos.map(a => html`<${Artefacto} key=${a.id} a=${a}/>`)}</div>`}`}
        </div>
      </div>
    </aside>`;
}

/* ---------- Mesas de taller ---------- */

/** Mesas por fila para que todas queden iguales y sin huecos (0 = una debajo de otra). */
const porFila = (n) => n <= 5 ? n : [5, 4, 3].find(c => n % c === 0) || 0;

function Puesto({ m, n }) {
  const contenido = html`
    <${EscenaMesa} id=${m.id}/>
    <div class="mt-texto">
      <h3>${m.titulo}</h3>
      <p>${m.descripcion}</p>
      <div class="mt-pie">
        ${m.cargar ? html`<span class="mt-abrir">Abrir mesa ${ICONO.flecha}</span>` : html`<span>En preparación</span>`}
        ${n > 0 && html`<span>${cuantos(n)}</span>`}
      </div>
    </div>`;
  return m.cargar
    ? html`<a class="mt-puesto" href=${"#/" + m.id} style=${"--mod:" + m.color}>${contenido}</a>`
    : html`<div class="mt-puesto" style=${"--mod:" + m.color}>${contenido}</div>`;
}

/* ---------- franja izquierda ---------- */
function Lateral({ userName, isAdmin, desplegada, cajon, alternar, cerrarCajon }) {
  const accion = cajon ? "Cerrar menú" : desplegada ? "Plegar menú" : "Desplegar menú";
  return html`
  <aside id="in-lado" class=${"in-lado" + (desplegada ? "" : " plegada") + (cajon ? " abierta" : "")} aria-label="Navegación">
    <div class="in-lado-cab">
      <img src="logo-192.png" alt="" style="width:38px;height:38px;border-radius:11px;object-fit:cover;flex:none;"/>
      <div class="in-texto" style="line-height:1.15;min-width:0;flex:1;white-space:nowrap;">
        <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:700;color:oklch(97% 0.01 70);">Crea+</div>
        <div style="font-size:12px;font-weight:700;color:${AMARILLO};">Res Cogitans</div>
      </div>
      <button type="button" id="in-lado-boton" class="in-boton" onClick=${cajon ? cerrarCajon : alternar} aria-expanded=${desplegada || cajon ? "true" : "false"} aria-controls="in-lado" aria-label=${accion} title=${accion}>${ICONO.izquierda}</button>
    </div>
    <div class="in-seccion">General</div>
    <a class="in-nav on" href="#/" aria-current="page" aria-label="Inicio" title="Inicio" onClick=${cerrarCajon}><span class="in-nav-ic">${ICONO.inicio}</span><span class="in-texto">Inicio</span></a>
    <div class="in-seccion">Mesas de taller</div>
    ${MESAS.map(m => {
      const dentro = html`<span class="in-nav-ic"><${MesaMini} id=${m.id}/></span><span class="in-texto">${nombreMesa(m)}</span>`;
      return m.cargar
        ? html`<a key=${m.id} class="in-nav" href=${"#/" + m.id} aria-label=${nombreMesa(m)} title=${nombreMesa(m)}>${dentro}</a>`
        : html`<div key=${m.id} class="in-nav apagado" title=${nombreMesa(m) + " · En preparación"}>${dentro}<small>Pronto</small></div>`;
    })}
    ${isAdmin && html`
      <div class="in-seccion">Configuración</div>
      <a class="in-nav" href="#/admin" aria-label="Administrar usuarios" title="Administrar usuarios"><span class="in-nav-ic">${ICONO.admin}</span><span class="in-texto">Administrar usuarios</span></a>`}
    <div style="flex:1;min-height:16px;"></div>
    <div class="in-cuenta">
      <div class="in-inicial" title=${userName}>${(userName.charAt(0) || "D").toUpperCase()}</div>
      <div class="in-texto" style="min-width:0;flex:1;line-height:1.3;">
        <div style="font-size:13.5px;font-weight:700;color:oklch(96% 0.01 70);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${userName}</div>
        <div style="font-size:12px;color:oklch(74% 0.025 65);">${isAdmin ? "Administrador" : "Docente"}</div>
      </div>
      <button type="button" class="in-boton" onClick=${cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión">${ICONO.salir}</button>
    </div>
  </aside>`;
}

/* ---------- tablero ---------- */
export default function Inicio({ sesion }) {
  const perfil = sesion.perfil || {};
  const userName = perfil.nombre || (sesion.user && sesion.user.email) || "Docente";
  const { lista, error } = useArtefactos(sesion.user && sesion.user.uid);
  const [pref, alternar] = usePreferencias();
  const [cajon, setCajon] = useState(false);
  const abridor = useRef(null);
  const cerrarCajon = () => { if (cajon) { setCajon(false); if (abridor.current) abridor.current.focus(); } };

  // Menú abierto en celular: el foco pasa a él; se cierra con Esc o si la ventana se ensancha.
  useEffect(() => {
    if (!cajon) return;
    const b = document.getElementById("in-lado-boton");
    if (b) b.focus();
    const k = (e) => { if (e.key === "Escape") cerrarCajon(); };
    const ancho = matchMedia("(min-width:960px)"), alEnsanchar = () => setCajon(false);
    document.addEventListener("keydown", k);
    ancho.addEventListener("change", alEnsanchar);
    return () => { document.removeEventListener("keydown", k); ancho.removeEventListener("change", alEnsanchar); };
  }, [cajon]);

  const arts = lista || [];
  const porMesa = new Map();
  arts.forEach(a => porMesa.set(a.mesa, (porMesa.get(a.mesa) || 0) + 1));
  const semana = arts.filter(a => Date.now() - (msDe(a.editado) || msDe(a.creado)) < 7 * 86400000).length;
  const cifras = arts.length === 0 ? "Aún no has guardado artefactos" : cuantos(arts.length) + (semana ? ", " + semana + " esta semana" : "");
  const fila = porFila(MESAS.length);

  return html`
<div class="in-raiz">
  <${Lateral} userName=${userName} isAdmin=${sesion.esAdmin} desplegada=${pref.lado} cajon=${cajon} alternar=${() => alternar("lado")} cerrarCajon=${cerrarCajon}/>
  ${cajon && html`<div class="in-velo" onClick=${cerrarCajon}></div>`}

  <div class="in-main">
    <header class="in-top">
      <button type="button" ref=${abridor} class="in-boton" style="width:42px;height:42px;" onClick=${() => setCajon(true)} aria-expanded=${cajon ? "true" : "false"} aria-controls="in-lado" aria-label="Abrir menú">${ICONO.menu}</button>
      <img src="logo-192.png" alt="" style="width:34px;height:34px;border-radius:10px;object-fit:cover;flex:none;"/>
      <div style="font-family:'Fraunces',serif;font-size:18px;font-weight:700;">Crea+</div>
    </header>

    <main>
      <section class="in-hero" aria-label="Tu taller">
        <div class="in-hero-dentro">
          <div class="in-hero-texto">
            <p class="in-hero-saludo">${saludoTexto()}</p>
            <h1>${userName}</h1>
            <p class="in-hero-lema">Creación de artefactos artesanales de aprendizaje: lo que hagas aquí terminará en las manos de tus estudiantes.</p>
            <p class="in-hero-cifras">${lista !== null && !error ? cifras : ""}</p>
          </div>
          <${EscenaSaludo}/>
          <${Reloj}/>
        </div>
      </section>

      <div class="in-cuerpo">
        <div class=${"cr-tablero" + (pref.arts ? "" : " sin-arts")}>
          <section class="in-tarjeta cr-mesas" aria-labelledby="cr-mesas-titulo">
            <div class="in-cab"><h2 id="cr-mesas-titulo" class="in-titulo-sec">Mesas de taller</h2></div>
            <div class=${"cr-mesas-grid" + (fila ? " en-fila" : "")} style=${"--n:" + (fila || 1)}>
              ${MESAS.map(m => html`<${Puesto} key=${m.id} m=${m} n=${porMesa.get(m.id) || 0}/>`)}
            </div>
          </section>
          <${FranjaArtefactos} lista=${lista} error=${error} abierta=${pref.arts} alternar=${() => alternar("arts")}/>
        </div>
      </div>
    </main>
  </div>
</div>`;
}
