// inicio.js — tablero del docente en Crea+.
//
// Computador: barra lateral oscura (café) con la navegación + tablero a la derecha.
// Celular: barra superior con el menú del avatar (igual que Agenda Docente).
// Tablero:
//   arriba     → tarjeta con el nombre de quien ingresó (saludo, reloj, cifras)
//   a la derecha → franja «Artefactos creados» (acceso rápido a lo guardado)
//   abajo      → «Mesas de taller» (definidas en app/rutas.js)
// En pantallas angostas la franja pasa debajo del saludo, con desplazamiento lateral.
import { html, useState, useEffect } from "../lib.js";
import { db, collection, query, orderBy, limit, onSnapshot } from "../firebase.js";
import { cerrarSesion } from "../session.js";
import { MESAS } from "../rutas.js?v=20261226f";
import { css, msDe, haceCuanto } from "../ui.js";
import { svgLinea, icono, TRAZO, tipoDe, iconoMesa } from "../iconos.js?v=20261226c";

/** Cuántos artefactos recientes se muestran en la franja. */
const MAX_ARTEFACTOS = 40;

const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)";
const TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", TINTA3 = "oklch(60% 0.02 58)";
const CAFE = "oklch(46% 0.1 45)", CAFE_OSC = "oklch(21% 0.035 42)";
const NARANJA = "oklch(62% 0.17 48)", AMARILLO = "oklch(84% 0.15 88)";
const MORADO = "oklch(45% 0.15 300)";

const svg = svgLinea;
const ICONO = {
  inicio: svg(html`<path d="M3.5 10.5L12 4l8.5 6.5"/><path d="M5.5 9v10.5h13V9"/><path d="M10 19.5v-5.5h4v5.5"/>`, 19),
  admin: svg(html`<path d="M12 2.8l7 3.6v5.4c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V6.4l7-3.6z"/>`, 19),
  salir: svg(html`<path d="M9 20.5H5.5a1.5 1.5 0 01-1.5-1.5V5a1.5 1.5 0 011.5-1.5H9"/><path d="M15.5 16.5L20 12l-4.5-4.5M20 12H9"/>`, 19),
  flecha: svg(html`<path d="M5 12h14M13 6l6 6-6 6"/>`, 15),
  sol: svg(html`<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>`, 18),
  atardecer: svg(html`<path d="M7.5 16a4.5 4.5 0 019 0"/><path d="M12 5v3M4.2 9.2l1.6 1.6M18.2 10.8l1.6-1.6M2.5 16h2M19.5 16h2M3 19.5h18"/>`, 18),
  luna: svg(html`<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>`, 18),
  candado: svg(html`<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 017 0v3"/>`, 13)
};

css("v-inicio", `
  .in-raiz{min-height:var(--alto-vista,100vh);background:${FONDO};display:flex;}
  /* ----- barra lateral (computador) ----- */
  .in-lado{display:none;}
  @media (min-width:960px){
    .in-lado{display:flex;flex-direction:column;flex:none;width:248px;position:sticky;top:0;height:var(--alto-vista,100vh);box-sizing:border-box;
      background:linear-gradient(180deg, ${CAFE_OSC}, oklch(18% 0.03 40));color:oklch(86% 0.02 65);padding:20px 14px 16px;overflow-y:auto;}
    .in-top{display:none !important;}
  }
  .in-nav{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:10px;color:oklch(82% 0.025 65);font-size:14px;font-weight:600;
    border:none;background:transparent;cursor:pointer;font-family:inherit;width:100%;text-align:left;box-sizing:border-box;transition:background .15s,color .15s;}
  a.in-nav:hover{background:oklch(30% 0.045 45);color:oklch(97% 0.01 70);}
  .in-nav.on{background:oklch(97% 0.012 70);color:${TINTA};}
  .in-nav.apagado{cursor:default;opacity:.62;}
  .in-nav .in-pronto{margin-left:auto;font-size:9.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:3px 7px;border-radius:999px;
    background:oklch(30% 0.04 45);color:oklch(78% 0.1 70);white-space:nowrap;}
  .in-seccion{font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(62% 0.035 60);padding:18px 12px 7px;}
  /* ----- barra superior (celular) ----- */
  .in-top{display:flex;align-items:center;gap:14px;padding:12px clamp(16px,4vw,28px);background:${CAFE_OSC};position:sticky;top:0;z-index:40;}
  .avatarwrap{position:relative;}
  .avatarbtn{display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none;border:none;background:none;padding:0;font:inherit;}
  .avatarmenu{position:absolute;right:0;top:52px;min-width:220px;background:${PAPEL};border:1px solid oklch(86% 0.02 60);border-radius:14px;padding:7px;
    box-shadow:0 16px 40px oklch(30% 0.04 50 / 0.22);z-index:60;transition:opacity .15s, transform .15s, visibility .15s;}
  .avatarmenu a, .avatarmenu button{width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;
    font-size:14px;font-weight:600;color:oklch(35% 0.03 50);background:transparent;border:none;cursor:pointer;font-family:inherit;text-align:left;box-sizing:border-box;}
  .avatarmenu a:hover, .avatarmenu button:hover{background:oklch(94% 0.02 65);}
  .avatarmenu .sep{height:1px;background:oklch(90% 0.015 60);margin:5px 4px;}

  /* ----- tablero ----- */
  .in-main{flex:1;min-width:0;display:flex;flex-direction:column;}
  .in-cuerpo{width:100%;max-width:1320px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,36px) 44px;box-sizing:border-box;container-type:inline-size;}
  .cr-tablero{display:grid;grid-template-columns:minmax(0,1fr) 330px;grid-template-areas:"hero arts" "mesas arts";gap:22px;align-items:start;}
  .cr-hero{grid-area:hero;}
  .cr-mesas{grid-area:mesas;min-width:0;}
  .cr-arts{grid-area:arts;min-width:0;position:sticky;top:20px;max-height:calc(var(--alto-vista,100vh) - 40px);display:flex;flex-direction:column;min-height:0;}
  @container (max-width:920px){
    .cr-tablero{grid-template-columns:minmax(0,1fr);grid-template-areas:"hero" "arts" "mesas";}
    .cr-arts{position:static;max-height:none;}
    .cr-arts-lista{flex-direction:row !important;overflow-x:auto;overflow-y:hidden !important;padding-bottom:6px !important;scroll-snap-type:x proximity;}
    .cr-art{flex:0 0 min(250px,78%) !important;min-width:0;scroll-snap-align:start;border:1px solid ${BORDE} !important;}
  }

  /* ----- saludo (tarjeta con el nombre) ----- */
  .in-hero{position:relative;overflow:hidden;border-radius:24px;min-height:clamp(250px,28vw,290px);display:flex;align-items:center;
    background:linear-gradient(118deg, oklch(25% 0.05 38) 0%, oklch(38% 0.1 42) 42%, oklch(56% 0.16 52) 82%, oklch(68% 0.16 68) 100%);
    box-shadow:0 18px 40px -18px oklch(30% 0.1 45 / 0.6);}
  .in-hero-fondo{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}
  .in-hero-dentro{position:relative;width:100%;display:flex;align-items:center;justify-content:space-between;gap:22px 32px;flex-wrap:wrap;
    padding:clamp(24px,4.2vw,44px) clamp(22px,4.2vw,46px);box-sizing:border-box;}
  .in-hero-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:oklch(98% 0.01 70 / 0.12);
    border:1px solid oklch(98% 0.01 70 / 0.16);color:oklch(97% 0.01 70);font-size:12.5px;font-weight:700;max-width:100%;box-sizing:border-box;
    -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);}
  .in-hero-reloj{flex:none;min-width:min(100%,240px);padding:18px 22px;border-radius:18px;background:oklch(18% 0.04 40 / 0.28);
    border:1px solid oklch(98% 0.01 70 / 0.14);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-sizing:border-box;}
  .in-reloj{text-align:right;}
  .in-hora{font-size:clamp(32px,4.4vw,46px);}
  @container (max-width:640px){
    .in-hero{min-height:0;border-radius:20px;}
    .in-hero-dentro{padding:22px 20px;gap:18px;}
    .in-hero-fondo{opacity:.5;}
    .in-hero-reloj{width:100%;min-width:0;padding:14px 16px;border-radius:14px;}
    .in-reloj{text-align:left;}
    .in-hora{font-size:clamp(26px,8.5vw,34px);}
    .in-hero-chip{font-size:12px;padding:6px 11px;}
  }

  .in-tarjeta{background:${PAPEL};border:1px solid ${BORDE};border-radius:16px;box-shadow:0 1px 2px oklch(25% 0.02 50 / 0.04);}
  .in-titulo-sec{font-size:15.5px;font-weight:800;color:${TINTA};margin:0;}

  /* ----- Artefactos creados ----- */
  .cr-arts-cab{padding:18px 18px 12px;border-bottom:1px solid oklch(93% 0.012 65);}
  .cr-buscar{width:100%;box-sizing:border-box;display:block;padding:9px 12px 9px 34px;border-radius:10px;border:1.5px solid ${BORDE};background:${FONDO};
    font-size:13.5px;color:${TINTA};outline:none;transition:border-color .15s;}
  .cr-buscar:focus{border-color:${NARANJA};}
  .cr-arts-lista{display:flex;flex-direction:column;gap:2px;padding:8px;overflow-y:auto;min-height:0;flex:1;}
  .cr-art{display:flex;align-items:center;gap:11px;padding:10px;border-radius:12px;border:1px solid transparent;transition:background .15s,border-color .15s;}
  .cr-art:hover{background:oklch(96.5% 0.015 70);border-color:oklch(91% 0.02 65);}
  .cr-art-ic{width:40px;height:40px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:none;}

  /* ----- Mesas de taller ----- */
  .cr-mesas-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px;}
  .in-mod{display:flex;flex-direction:column;color:inherit;overflow:hidden;position:relative;
    border-color:color-mix(in oklab, var(--mod) 22%, ${BORDE});transition:transform .18s, box-shadow .18s, border-color .18s;}
  a.in-mod:hover{transform:translateY(-3px);border-color:var(--mod);box-shadow:0 16px 32px -10px color-mix(in oklab, var(--mod) 45%, transparent);}
  a.in-mod:hover .in-ir{gap:10px;background:var(--mod) !important;color:oklch(98% 0.01 70) !important;}
  .in-mod-banda{position:relative;height:84px;display:flex;align-items:center;gap:12px;padding:0 18px;box-sizing:border-box;flex:none;}
  .in-mod-icono{position:relative;width:50px;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;
    background:oklch(99% 0.005 75 / 0.2);border:1px solid oklch(99% 0.005 75 / 0.35);color:oklch(99% 0.005 75);box-shadow:0 6px 16px oklch(20% 0.03 40 / 0.18);}
  .in-ir{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;transition:gap .18s, background .18s, color .18s;padding:7px 13px;border-radius:999px;}
`);

/* ---------- reloj y saludo ---------- */
function Reloj() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const hora = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true });
  const seg = String(now.getSeconds()).padStart(2, "0");
  return html`
    <div class="in-reloj" aria-label=${"Hora " + hora}>
      <div class="in-hora" style="font-family:'IBM Plex Mono',monospace;font-weight:600;white-space:nowrap;color:oklch(98% 0.012 72);line-height:1;letter-spacing:-.01em;">
        ${hora}<span style="font-size:.45em;opacity:.65;margin-left:6px;vertical-align:.9em;">${seg}</span>
      </div>
      <div style="font-size:12.5px;font-weight:600;color:oklch(90% 0.04 75);margin-top:8px;">${mayuscula(now.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
    </div>`;
}

/** Solo la primera letra en mayúscula («Martes, 15 de diciembre de 2026»). */
const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const saludoTexto = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
const iconoSaludo = () => { const h = new Date().getHours(); return h < 12 ? ICONO.sol : h < 19 ? ICONO.atardecer : ICONO.luna; };

// Herramientas de taller de fondo: [trazo, x, y, tamaño, giro] en un lienzo de 1000 × 320
// (más densas a la derecha, donde no hay texto).
const DECORADO = [
  ["tijeras", 905, 24, 60, -14], ["regla", 760, 200, 62, 10], ["pincel", 640, 26, 46, 16], ["llama", 965, 205, 48, -6],
  ["papel", 560, 222, 42, -10], ["lapiz", 845, 122, 42, 14], ["pdf", 470, 22, 40, -6], ["carrete", 700, 118, 34, -12],
  ["destello", 600, 150, 24, 0], ["destello", 935, 150, 16, 20], ["destello", 405, 250, 18, 10], ["imagen", 330, 10, 34, -10],
  ["tijeras", 250, 262, 30, -30], ["manos", 520, 112, 28, 12]
];
function FondoTaller() {
  return html`
    <svg class="in-hero-fondo" aria-hidden="true" viewBox="0 0 1000 320" preserveAspectRatio="xMaxYMid slice">
      <defs>
        <pattern id="cr-puntos" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="oklch(95% 0.04 75)"/></pattern>
        <radialGradient id="cr-luz" cx="84%" cy="16%" r="62%"><stop offset="0" stop-color="oklch(88% 0.15 88)" stop-opacity=".5"/><stop offset="1" stop-color="oklch(88% 0.15 88)" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="320" fill="url(#cr-luz)"/>
      <circle cx="990" cy="10" r="150" fill="none" stroke="oklch(94% 0.07 80)" stroke-width="1.5" opacity=".16"/>
      <circle cx="990" cy="10" r="215" fill="none" stroke="oklch(94% 0.07 80)" stroke-width="1" opacity=".1"/>
      <rect x="380" width="620" height="320" fill="url(#cr-puntos)" opacity=".1"/>
      <path d="M380 300 C480 270 540 210 640 222 S800 150 870 168 S960 120 1000 108" fill="none" stroke="oklch(94% 0.07 80)" stroke-width="2" opacity=".25" stroke-dasharray="2 7" stroke-linecap="round"/>
      <g fill="none" stroke="oklch(96% 0.05 78)" stroke-linecap="round" stroke-linejoin="round" opacity=".22">
        ${DECORADO.map(([k, x, y, t, g], i) => html`<g key=${"s" + i} transform=${"translate(" + x + " " + y + ") rotate(" + g + " " + t / 2 + " " + t / 2 + ") scale(" + t / 24 + ")"}><path d=${TRAZO[k]} stroke-width=${(1.7 * 24 / t).toFixed(2)}/></g>`)}
      </g>
    </svg>`;
}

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

function FranjaArtefactos({ lista, error }) {
  const [filtro, setFiltro] = useState("");
  const cargando = lista === null;
  const f = filtro.trim().toLowerCase();
  const vistos = cargando ? [] : lista.filter(a => !f || (a.titulo || "").toLowerCase().includes(f) || (MESA_POR_ID.get(a.mesa)?.titulo || "").toLowerCase().includes(f));

  return html`
    <aside class="in-tarjeta cr-arts" aria-labelledby="cr-arts-titulo">
      <div class="cr-arts-cab">
        <div style="display:flex;align-items:center;gap:11px;">
          <span style="width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:none;background:oklch(94% 0.05 60);color:${CAFE};">${icono("caja", 20)}</span>
          <div style="flex:1;min-width:0;">
            <h2 id="cr-arts-titulo" class="in-titulo-sec">Artefactos creados</h2>
            <div style="font-size:12px;color:${TINTA3};font-weight:600;margin-top:1px;">Acceso rápido a lo que has guardado</div>
          </div>
          ${!cargando && html`<span style="font-family:'IBM Plex Mono',monospace;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:${lista.length ? "oklch(94% 0.05 60)" : "oklch(95% 0.012 70)"};color:${lista.length ? CAFE : TINTA3};">${lista.length}${lista.length >= MAX_ARTEFACTOS ? "+" : ""}</span>`}
        </div>
        ${!cargando && lista.length > 5 && html`
          <div style="position:relative;margin-top:12px;">
            <span style="position:absolute;left:11px;top:50%;transform:translateY(-50%);color:${TINTA3};display:flex;pointer-events:none;">${svg(html`<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>`, 15)}</span>
            <input class="cr-buscar" type="search" placeholder="Buscar artefacto…" aria-label="Buscar artefacto" value=${filtro} onInput=${(e) => setFiltro(e.target.value)}/>
          </div>`}
      </div>

      ${cargando ? html`<div style="font-size:13px;color:${TINTA3};padding:22px 18px;">Cargando…</div>`
      : error ? html`
        <div style="padding:20px 18px;font-size:13px;color:oklch(48% 0.16 25);line-height:1.5;">
          No se pudieron leer tus artefactos. Revisa tu conexión o que las reglas de Firestore estén publicadas.
        </div>`
      : lista.length === 0 ? html`
        <div style="padding:26px 20px 28px;text-align:center;">
          <div style="width:64px;height:64px;margin:0 auto 12px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg, oklch(95% 0.05 85), oklch(92% 0.06 60));color:${NARANJA};">${icono("tijeras", 30)}</div>
          <div style="font-family:'Fraunces',serif;font-size:16px;font-weight:600;color:${TINTA};">Tu repisa está vacía</div>
          <p style="font-size:13px;color:${TINTA2};line-height:1.5;margin:6px 0 0;">Lo que crees y guardes en las mesas de taller aparecerá aquí, a la mano.</p>
        </div>`
      : html`
        <div class="cr-arts-lista" role="list">
          ${vistos.length === 0 && html`<div style="font-size:13px;color:${TINTA3};padding:14px 10px;">Ningún artefacto coincide con «${filtro}».</div>`}
          ${vistos.map(a => {
            const t = tipoDe(a.tipo);
            const mesa = MESA_POR_ID.get(a.mesa);
            const ms = msDe(a.editado) || msDe(a.creado);
            const destino = mesa && mesa.cargar ? "#/" + mesa.id + (a.tipo ? "/" + a.tipo : "") + "?a=" + encodeURIComponent(a.id) : null;
            const cuerpo = html`
              <span class="cr-art-ic" style="background:${t.tinte};color:${t.color};">${icono(t.icono, 20)}</span>
              <div style="min-width:0;flex:1;">
                <div style="font-size:14px;font-weight:700;color:${TINTA};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.titulo || "Sin título"}</div>
                <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:${TINTA3};font-weight:600;margin-top:2px;min-width:0;">
                  <span style="color:${t.color};font-weight:800;flex:none;">${t.nombre}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${mesa ? "· " + mesa.titulo : ""}</span>
                </div>
              </div>
              <span style="flex:none;font-size:11.5px;font-weight:700;color:${TINTA3};white-space:nowrap;">${haceCuanto(ms)}</span>`;
            return destino
              ? html`<a key=${a.id} role="listitem" class="cr-art" href=${destino} title=${a.titulo || ""}>${cuerpo}</a>`
              : html`<div key=${a.id} role="listitem" class="cr-art" title=${a.titulo || ""}>${cuerpo}</div>`;
          })}
        </div>`}
    </aside>`;
}

/* ---------- Mesas de taller ---------- */
function TarjetaMesa({ m, n }) {
  const abierta = !!m.cargar;
  const contenido = html`
    <div class="in-mod-banda" style="background:${m.band};">
      <svg aria-hidden="true" viewBox="0 0 200 90" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;">
        <circle cx="178" cy="12" r="46" fill="none" stroke="oklch(98% 0.01 70)" stroke-width="1.5" opacity=".22"/>
        <circle cx="178" cy="12" r="70" fill="none" stroke="oklch(98% 0.01 70)" stroke-width="1" opacity=".14"/>
      </svg>
      <span class="in-mod-icono">${iconoMesa(m.id, 26)}</span>
      <span style="position:relative;margin-left:auto;align-self:flex-start;margin-top:14px;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:oklch(98% 0.01 70);opacity:.92;">${m.tag}</span>
    </div>
    <div style="padding:14px 18px 0;display:flex;flex-direction:column;gap:6px;flex:1;">
      <h3 style="font-size:16.5px;font-weight:800;color:${TINTA};margin:0;line-height:1.25;">${m.titulo}</h3>
      <p style="font-size:13px;color:${TINTA2};margin:0;line-height:1.45;">${m.descripcion}</p>
      <div style="font-size:12px;color:${m.color};font-weight:800;min-height:15px;margin-top:2px;">${n ? n + (n === 1 ? " artefacto" : " artefactos") : ""}</div>
    </div>
    <div style="padding:12px 18px 16px;">
      ${abierta
        ? html`<span class="in-ir" style="background:color-mix(in oklab, ${m.color} 12%, ${PAPEL});color:${m.color};">Abrir mesa ${ICONO.flecha}</span>`
        : html`<span class="in-ir" style="background:oklch(95% 0.012 70);color:${TINTA3};">${ICONO.candado} En preparación</span>`}
    </div>`;
  const estilo = "--mod:" + m.color + ";background:linear-gradient(180deg, color-mix(in oklab, " + m.color + " 6%, " + PAPEL + "), " + PAPEL + " 55%);";
  return abierta
    ? html`<a class="in-tarjeta in-mod" href=${"#/" + m.id} style=${estilo}>${contenido}</a>`
    : html`<div class="in-tarjeta in-mod" style=${estilo} aria-disabled="true">${contenido}</div>`;
}

/* ---------- tablero ---------- */
export default function Inicio({ sesion }) {
  const perfil = sesion.perfil || {};
  const userName = perfil.nombre || (sesion.user && sesion.user.email) || "Docente";
  const isAdmin = sesion.esAdmin;
  const [menu, setMenu] = useState(false);
  const { lista, error } = useArtefactos(sesion.user && sesion.user.uid);

  // Cerrar el menú del avatar (celular) al hacer clic fuera o con Esc.
  useEffect(() => {
    if (!menu) return;
    const f = (e) => { const w = document.getElementById("avatarwrap"); if (w && !w.contains(e.target)) setMenu(false); };
    const k = (e) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("click", f);
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("click", f); document.removeEventListener("keydown", k); };
  }, [menu]);

  const arts = lista || [];
  const porMesa = new Map();
  arts.forEach(a => porMesa.set(a.mesa, (porMesa.get(a.mesa) || 0) + 1));
  const semana = arts.filter(a => Date.now() - (msDe(a.editado) || msDe(a.creado)) < 7 * 86400000).length;
  const abiertas = MESAS.filter(m => m.cargar).length;
  const inicial = (userName.charAt(0) || "D").toUpperCase();
  const listo = lista !== null;

  return html`
<div class="in-raiz">

  <aside class="in-lado" aria-label="Navegación">
    <div style="display:flex;align-items:center;gap:11px;padding:2px 8px 6px;">
      <img src="logo-192.png" alt="" style="width:40px;height:40px;border-radius:11px;object-fit:cover;flex:none;"/>
      <div style="line-height:1.1;min-width:0;">
        <div style="font-family:'Fraunces',serif;font-size:19px;font-weight:700;color:oklch(97% 0.01 70);">Crea+</div>
        <div style="font-size:10.5px;font-weight:800;letter-spacing:.08em;color:${AMARILLO};">RES COGITANS</div>
      </div>
    </div>
    <div class="in-seccion">General</div>
    <a class="in-nav on" href="#/" aria-current="page">${ICONO.inicio} Inicio</a>
    <div class="in-seccion">Mesas de taller</div>
    ${MESAS.map(m => m.cargar
      ? html`<a key=${m.id} class="in-nav" href=${"#/" + m.id}>
          <span style="display:flex;width:28px;height:28px;border-radius:8px;align-items:center;justify-content:center;flex:none;background:${m.band};color:oklch(99% 0.005 75);">${iconoMesa(m.id, 16)}</span>
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.corto || m.titulo}</span></a>`
      : html`<div key=${m.id} class="in-nav apagado" title="En preparación">
          <span style="display:flex;width:28px;height:28px;border-radius:8px;align-items:center;justify-content:center;flex:none;background:${m.band};color:oklch(99% 0.005 75);">${iconoMesa(m.id, 16)}</span>
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.corto || m.titulo}</span>
          <span class="in-pronto">Pronto</span></div>`)}
    ${isAdmin && html`<div class="in-seccion">Configuración</div><a class="in-nav" href="#/admin">${ICONO.admin} Administrar usuarios</a>`}
    <div style="flex:1;min-height:16px;"></div>
    <div style="display:flex;align-items:center;gap:10px;padding:12px 10px;border-radius:12px;background:oklch(27% 0.04 44);">
      <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(145deg, ${AMARILLO}, ${NARANJA});display:flex;align-items:center;justify-content:center;color:oklch(22% 0.04 45);font-weight:800;font-size:15px;flex:none;">${inicial}</div>
      <div style="min-width:0;flex:1;line-height:1.25;">
        <div style="font-size:13px;font-weight:700;color:oklch(96% 0.01 70);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${userName}</div>
        <div style="font-size:11.5px;color:oklch(70% 0.025 65);">${isAdmin ? "Administrador" : "Docente"}</div>
      </div>
      <button onClick=${cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión" style="width:34px;height:34px;border-radius:9px;border:none;background:transparent;color:oklch(78% 0.08 45);cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;">${ICONO.salir}</button>
    </div>
  </aside>

  <div class="in-main">
    <header class="in-top">
      <img src="logo-192.png" alt="" style="width:36px;height:36px;border-radius:10px;object-fit:cover;flex:none;"/>
      <div style="line-height:1.05;min-width:0;flex:1;">
        <div style="font-family:'Fraunces',serif;font-size:17.5px;font-weight:700;color:oklch(97% 0.01 70);white-space:nowrap;">Crea+</div>
        <div style="font-size:10.5px;font-weight:800;letter-spacing:.06em;color:${AMARILLO};">RES COGITANS</div>
      </div>
      <div class="avatarwrap" id="avatarwrap">
        <button class="avatarbtn" onClick=${() => setMenu(m => !m)} aria-expanded=${menu} aria-haspopup="menu" aria-label="Menú de la cuenta">
          <div style="width:38px;height:38px;border-radius:50%;background:linear-gradient(145deg, ${AMARILLO}, ${NARANJA});display:flex;align-items:center;justify-content:center;color:oklch(22% 0.04 45);font-weight:800;font-size:15px;">${inicial}</div>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" style="color:oklch(80% 0.03 65);flex:none;transform:rotate(${menu ? 180 : 0}deg);transition:transform .15s;"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="avatarmenu" role="menu" style="opacity:${menu ? 1 : 0};visibility:${menu ? "visible" : "hidden"};transform:translateY(${menu ? 0 : -6}px);">
          <div style="padding:9px 12px 6px;">
            <div style="font-size:14px;font-weight:700;color:${TINTA};">${userName}</div>
            <div style="font-size:12px;color:${TINTA3};margin-top:2px;">${isAdmin ? "Administrador" : "Docente"}</div>
          </div>
          <div class="sep"></div>
          ${isAdmin && html`<a href="#/admin" role="menuitem"><span style="color:${MORADO};display:flex;">${ICONO.admin}</span> Administrar usuarios</a><div class="sep"></div>`}
          <button onClick=${cerrarSesion} role="menuitem"><span style="color:oklch(50% 0.14 30);display:flex;">${ICONO.salir}</span> Cerrar sesión</button>
        </div>
      </div>
    </header>

    <main class="in-cuerpo">
      <div class="cr-tablero">

        <section class="in-hero cr-hero" aria-label="Tu taller">
          <${FondoTaller}/>
          <div class="in-hero-dentro">
            <div style="min-width:min(100%,280px);flex:1;">
              <span class="in-hero-chip" style="background:oklch(98% 0.01 70 / 0.14);">${icono("llama", 15)} Taller del artesano</span>
              <div style="display:flex;align-items:center;gap:8px;margin-top:16px;font-size:14px;font-weight:700;color:oklch(90% 0.09 80);letter-spacing:.02em;">
                ${iconoSaludo()} ${saludoTexto()}
              </div>
              <h1 style="font-family:'Fraunces',serif;font-size:clamp(30px,5vw,48px);font-weight:600;color:oklch(98.5% 0.01 70);margin:4px 0 10px;line-height:1.05;letter-spacing:-.01em;overflow-wrap:anywhere;">${userName}</h1>
              <p style="font-size:clamp(14px,1.6vw,16px);color:oklch(93% 0.025 70);margin:0;max-width:560px;line-height:1.55;">
                Creación de artefactos artesanales de aprendizaje: lo que hagas aquí terminará en las manos de tus estudiantes.
              </p>
              ${listo && html`
                <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:18px;">
                  <span class="in-hero-chip">${icono("caja", 15)} ${arts.length === 0 ? "Ningún artefacto aún" : arts.length + (arts.length >= MAX_ARTEFACTOS ? "+" : "") + (arts.length === 1 ? " artefacto" : " artefactos")}</span>
                  ${semana > 0 && html`<span class="in-hero-chip">${icono("destello", 15)} ${semana} esta semana</span>`}
                  <span class="in-hero-chip">${icono("manos", 15)} ${MESAS.length} mesas de taller${abiertas < MESAS.length ? " · " + abiertas + " abiertas" : ""}</span>
                </div>`}
            </div>
            <div class="in-hero-reloj"><${Reloj}/></div>
          </div>
        </section>

        <${FranjaArtefactos} lista=${lista} error=${error}/>

        <section class="cr-mesas" aria-labelledby="cr-mesas-titulo">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 12px;">
            <h2 id="cr-mesas-titulo" class="in-titulo-sec" style="font-size:17px;">Mesas de taller</h2>
            <span style="font-size:12px;font-weight:600;color:${TINTA3};">Cada mesa tiene su propio objetivo</span>
          </div>
          <div class="cr-mesas-grid">
            ${MESAS.map(m => html`<${TarjetaMesa} key=${m.id} m=${m} n=${porMesa.get(m.id) || 0}/>`)}
          </div>
        </section>

      </div>
    </main>
  </div>
</div>`;
}
