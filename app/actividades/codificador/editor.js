// editor.js — «Codificador de Símbolos»: escribe un mensaje y sale cifrado en 26
// símbolos. Traído del repositorio Codificaci-n-Did-ctico (copia en referencia/);
// conserva su aspecto y su modo día / noche. Los estilos viven bajo .cod.

import { html, useState } from "../../lib.js";
import { css } from "../../ui.js";
import { svgLinea } from "../../iconos.js";
import { ALFABETO } from "./simbolos.js";
import { Simbolo, Cifrado } from "./cifrado.js?v=20261226b";
import Grupal from "./grupal.js?v=20261226b";
import { separar, usadas, crearJPG } from "./imagen.js?v=20261226b";

const FUENTES = "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=Crimson+Text:ital,wght@0,400;1,400&display=swap";
if (!document.getElementById("cod-fuentes")) {
  const l = document.createElement("link");
  l.id = "cod-fuentes"; l.rel = "stylesheet"; l.href = FUENTES;
  document.head.appendChild(l);
}

css("v-codificador", `
  .cod{--bg:#0a0906;--bg2:#14110c;--bg3:#1c1812;--border:#352e22;--gold:#c8994a;--gold2:#e8c870;--gdim:#6a5228;--text:#e0d4bc;--tdim:#7a6e58;--noise:.5;
    position:relative;min-height:var(--alto-vista,100vh);background:var(--bg);color:var(--text);font-family:'Crimson Text',Georgia,serif;transition:background .3s,color .3s;}
  .cod[data-tema="dia"]{--bg:#e8dcc4;--bg2:#f6efe0;--bg3:#fffdf6;--border:#b89f6f;--gold:#8a5e12;--gold2:#5f3f08;--gdim:#9c7d3e;--text:#2e2614;--tdim:#6b5a3a;--noise:.28;}
  .cod *{box-sizing:border-box;margin:0;padding:0;}
  .cod::after{content:'';position:absolute;inset:0;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E");opacity:var(--noise);}
  .cod-barra{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 0;}
  .cod-volver{display:inline-flex;align-items:center;gap:6px;border:none;background:none;color:var(--gold2);font-family:'Manrope',sans-serif;font-size:13.5px;font-weight:700;cursor:pointer;padding:8px 10px 8px 0 !important;}
  .cod-tema{width:42px;height:42px;border-radius:50%;border:1px solid var(--border);background:var(--bg2);color:var(--gold);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .2s;}
  .cod-tema:hover{border-color:var(--gold);background:rgba(200,153,74,.1);}
  .cod .wrap{max-width:1080px;margin:0 auto;padding:6px clamp(16px,3vw,28px) 56px;}
  .cod .header{text-align:center;margin-bottom:30px;}
  .cod .modos{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-bottom:30px;}
  .cod .modos button{font-family:'Cinzel',serif;font-size:.82rem;font-weight:600;letter-spacing:.06em;padding:12px 22px;border:1px solid var(--border);background:var(--bg2);color:var(--text);cursor:pointer;transition:all .18s;}
  .cod .modos button:hover{border-color:var(--gold);}
  .cod .modos button[aria-pressed="true"]{background:var(--gold);border-color:var(--gold);color:var(--bg3);}
  .cod .header-eye{width:36px;height:36px;margin:0 auto 14px;color:var(--gold);display:block;}
  .cod h1{font-family:'Cinzel',serif;font-size:clamp(22px,4vw,44px);font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--gold2);line-height:1.1;}
  .cod .lema{margin-top:8px;font-size:1rem;font-style:italic;color:var(--tdim);letter-spacing:.05em;}
  .cod .rule{display:flex;align-items:center;gap:14px;margin:18px auto 0;width:fit-content;}
  .cod .rule span{width:80px;height:1px;background:linear-gradient(to right,transparent,var(--gdim));}
  .cod .rule span:last-child{background:linear-gradient(to left,transparent,var(--gdim));}
  .cod .rule-dot{width:4px;height:4px;border-radius:50%;background:var(--gold);opacity:.5;}
  .cod .grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-bottom:20px;}
  .cod .panel{background:var(--bg2);border:1px solid var(--border);padding:22px 22px 18px;}
  .cod .panel-lbl{font-family:'Cinzel',serif;font-size:.6rem;font-weight:400;letter-spacing:.25em;text-transform:uppercase;color:var(--gdim);display:flex;align-items:center;gap:10px;margin-bottom:14px;}
  .cod .panel-lbl::after{content:'';flex:1;height:1px;background:var(--border);}
  .cod textarea{display:block;width:100%;min-height:150px;resize:vertical;background:var(--bg3);border:1px solid var(--border);color:var(--text);font-family:'Crimson Text',serif;font-size:1.15rem;line-height:1.7;padding:14px 16px;outline:none;transition:border-color .2s;}
  .cod textarea:focus{border-color:var(--gold);}
  .cod textarea::placeholder{color:var(--tdim);font-style:italic;}
  .cod .output{min-height:150px;background:var(--bg3);border:1px solid var(--border);padding:12px 14px;display:flex;flex-wrap:wrap;align-content:flex-start;}
  .cod .out-word{display:inline-flex;flex-wrap:wrap;align-items:center;margin-right:10px;margin-bottom:6px;gap:2px;}
  .cod .out-ch{display:flex;flex-direction:column;align-items:center;gap:3px;width:30px;}
  .cod .out-ch svg{width:26px;height:26px;color:var(--gold);flex-shrink:0;}
  .cod .out-ltr{font-family:'Cinzel',serif;font-size:.48rem;letter-spacing:.08em;text-transform:uppercase;color:var(--tdim);opacity:.7;}
  .cod .out-empty{color:var(--tdim);font-style:italic;font-size:.95rem;align-self:center;width:100%;text-align:center;padding:20px;}
  .cod .out-plain{color:var(--tdim);font-size:1.1rem;line-height:26px;margin-bottom:6px;}
  .cod .out-esp{display:inline-flex;align-items:center;gap:4px;color:var(--tdim);font-size:1.3rem;line-height:28px;font-family:monospace;}
  .cod .actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:14px;}
  .cod .wordcount{margin-left:auto;font-family:'Cinzel',serif;font-size:.55rem;letter-spacing:.15em;text-transform:uppercase;color:var(--tdim);}
  .cod .btn{font-family:'Cinzel',serif;font-size:.58rem;letter-spacing:.2em;text-transform:uppercase;padding:9px 20px;border:1px solid var(--border);background:transparent;color:var(--tdim);cursor:pointer;transition:all .18s;}
  .cod .btn:hover{border-color:var(--gold);color:var(--gold);background:rgba(200,153,74,.07);}
  .cod .btn.accent{border-color:var(--gold);color:var(--gold2);background:linear-gradient(135deg,rgba(200,153,74,.18),rgba(200,153,74,.06));}
  .cod .btn.accent:hover{background:linear-gradient(135deg,rgba(200,153,74,.3),rgba(200,153,74,.12));}
  .cod .btn:disabled{opacity:.35;cursor:not-allowed;}
  .cod button:focus-visible{outline:2px solid var(--gold2);outline-offset:2px;}
  .cod .sep{display:flex;align-items:center;gap:16px;margin:8px 0 20px;}
  .cod .sep span{flex:1;height:1px;background:var(--border);}
  .cod .sep em{font-family:'Cinzel',serif;font-size:.6rem;letter-spacing:.3em;color:var(--gdim);font-style:normal;white-space:nowrap;}
  .cod .abc{background:var(--bg2);border:1px solid var(--border);padding:22px;}
  .cod .abc-grid{display:grid;grid-template-columns:repeat(13,1fr);border-top:1px solid var(--border);border-left:1px solid var(--border);}
  .cod .abc-cell{border-right:1px solid var(--border);border-bottom:1px solid var(--border);padding:10px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;background:var(--bg3);transition:background .15s;}
  .cod .abc-cell:hover{background:rgba(200,153,74,.07);}
  .cod .abc-cell.lit{background:rgba(200,153,74,.13);border-color:var(--gdim);}
  .cod .abc-cell svg{width:28px;height:28px;color:var(--gold);}
  .cod .abc-letter{font-family:'Cinzel',serif;font-size:.55rem;letter-spacing:.1em;color:var(--tdim);text-transform:uppercase;}
  .cod[data-tema="dia"] .out-ch svg,.cod[data-tema="dia"] .abc-cell svg{stroke-width:1.9;}
  .cod[data-tema="dia"] .abc-cell.lit{background:rgba(138,94,18,.16);}
  .cod[data-tema="dia"] .panel,.cod[data-tema="dia"] .abc{box-shadow:0 1px 3px rgba(90,60,10,.08);}
  .cod .toast{position:fixed;bottom:76px;left:50%;transform:translateX(-50%) translateY(14px);background:var(--bg2);border:1px solid var(--gold);color:var(--gold2);font-family:'Cinzel',serif;font-size:.62rem;letter-spacing:.2em;text-transform:uppercase;padding:12px 28px;z-index:90;opacity:0;transition:all .35s;pointer-events:none;}
  .cod .toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
  @media(max-width:680px){
    .cod .grid{grid-template-columns:minmax(0,1fr);}
    .cod .abc{padding:14px;}
    .cod .abc-grid{grid-template-columns:repeat(auto-fill,minmax(38px,1fr));}
  }
`);

const SOL = html`<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2L7 7M17 17l1.8 1.8M18.8 5.2L17 7M7 17l-1.8 1.8"/>`;
const LUNA = html`<path d="M20,14.5 A8,8 0 1,1 9.5,4 A6.2,6.2 0 0,0 20,14.5 Z"/>`;

function descargar(blob, nombre) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export default function Codificador({ sesion, onSalir }) {
  const [modo, setModo] = useState("uno"); // "uno" | "grupos"
  const [usoGrupos, setUsoGrupos] = useState(() => new Set());
  const [texto, setTexto] = useState("");
  const [letras, setLetras] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [aviso, setAviso] = useState({ texto: "", ver: false });
  const [tema, setTema] = useState("noche");

  const partes = separar(texto), enUso = modo === "grupos" ? usoGrupos : usadas(partes), hay = texto.trim().length > 0;
  const nPalabras = hay ? texto.trim().split(/\s+/).length : 0, nLetras = texto.length;

  async function exportar() {
    setExportando(true);
    let msg = "Imagen guardada";
    try { descargar(await crearJPG(partes), "mensaje-cifrado.jpg"); }
    catch (err) { console.error(err); msg = "No se pudo crear la imagen"; }
    setExportando(false);
    avisar(msg);
  }
  function avisar(msg) {
    setAviso({ texto: msg, ver: true });
    setTimeout(() => setAviso((a) => ({ ...a, ver: false })), 2600);
  }

  const cambioTema = tema === "noche" ? "Modo día" : "Modo noche";
  return html`
<div class="cod" data-tema=${tema}>
  <div class="cod-barra">
    <button type="button" class="cod-volver" onClick=${onSalir}>${svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17)} Actividades grupales</button>
    <button type="button" class="cod-tema" onClick=${() => setTema(tema === "noche" ? "dia" : "noche")} title=${cambioTema} aria-label=${cambioTema}>${svgLinea(tema === "noche" ? SOL : LUNA, 20)}</button>
  </div>
  <main class="wrap">
    <div class="header">
      <svg class="header-eye" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3,18 Q10,8 18,8 Q26,8 33,18 Q26,28 18,28 Q10,28 3,18 Z"/><circle cx="18" cy="18" r="5"/><circle cx="18" cy="18" r="2" fill="currentColor" stroke="none"/></svg>
      <h1>Codificador de Símbolos</h1>
      <p class="lema">Transforma palabras en un lenguaje cifrado</p>
      <div class="rule"><span></span><div class="rule-dot"></div><span></span></div>
    </div>

    <div class="modos" role="group" aria-label="Qué vas a crear">
      <button type="button" aria-pressed=${modo === "uno"} onClick=${() => setModo("uno")}>Un mensaje</button>
      <button type="button" aria-pressed=${modo === "grupos"} onClick=${() => setModo("grupos")}>Crear Actividad Grupal</button>
    </div>

    ${modo === "grupos" ? html`<${Grupal} uid=${sesion?.user?.uid} letras=${letras} onLetras=${() => setLetras(!letras)} onAviso=${avisar} onUso=${setUsoGrupos}/>` : html`<div class="grid">
      <section class="panel">
        <h2 class="panel-lbl">Texto original</h2>
        <textarea value=${texto} onInput=${(e) => setTexto(e.target.value)} placeholder="Escribe aquí tu mensaje secreto…" aria-label="Texto original" spellcheck="false"></textarea>
        <div class="actions">
          <button type="button" class="btn" onClick=${() => setTexto("")}>Limpiar</button>
          <span class="wordcount">${nPalabras} ${nPalabras === 1 ? "palabra" : "palabras"} · ${nLetras} ${nLetras === 1 ? "letra" : "letras"}</span>
          <button type="button" class="btn" onClick=${() => setLetras(!letras)}>${letras ? "Ocultar letras" : "Mostrar letras"}</button>
        </div>
      </section>
      <section class="panel">
        <h2 class="panel-lbl">Mensaje cifrado</h2>
        <${Cifrado} partes=${partes} letras=${letras} hay=${hay}/>
        <div class="actions"><button type="button" class="btn accent" onClick=${exportar} disabled=${!hay || exportando}>${exportando ? "Generando…" : "↓ Exportar JPG"}</button></div>
      </section>
    </div>`}

    <div class="sep"><span></span><em>∴ Alfabeto Cifrado ∴</em><span></span></div>
    <div class="abc"><div class="abc-grid">
      ${ALFABETO.map((l) => html`<div key=${l} class=${"abc-cell" + (enUso.has(l) ? " lit" : "")}><${Simbolo} letra=${l}/><div class="abc-letter">${l}</div></div>`)}
    </div></div>
  </main>
  <div class=${"toast" + (aviso.ver ? " show" : "")} role="status">${aviso.texto}</div>
</div>`;
}
