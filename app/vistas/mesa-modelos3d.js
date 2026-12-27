// mesa-modelos3d.js — «Mesa de Modelos 3D» (id modelos3d): ver modelos GLB, STEP, 3MF, STL y otros.
//
//   #/modelos3d       → los modelos del Drive del docente, o uno del equipo
//   #/modelos3d/ver   → el modelo abierto (al recargar vuelve a la lista); desde ahí, «Crear lámina»
//   #/modelos3d/lamina3d?a=<id> → una lámina guardada, para volver a imprimirla
// Los archivos viven en el Drive de cada docente (app/modelos3d/drive.js); los modelos no van a Firestore.

import { html, useState, useEffect, useRef } from "../lib.js";
import { css, haceCuanto } from "../ui.js";
import { confirmar, avisar, notificar, lugar } from "../dialogo.js";
import { db, collection, query, orderBy, limit, onSnapshot } from "../firebase.js";
import { svgLinea, icono } from "../iconos.js?v=20261227b";
import * as Drive from "../modelos3d/drive.js?v=20261227b";
import Lamina, { ajustesNuevos, eliminarLamina, TIPO } from "../modelos3d/lamina.js?v=20261227b";

const INICIO = "#/modelos3d", VER = "#/modelos3d/ver", ACEPTA = Drive.EXTENSIONES.join(","), MAX_MB = 200;
const FONDO = "oklch(96.6% 0.012 72)", PAPEL = "oklch(99.5% 0.004 75)", BORDE = "oklch(90.5% 0.014 65)", TINTA = "oklch(27% 0.035 45)", TINTA2 = "oklch(47% 0.025 52)", VERDE = "oklch(42% 0.1 150)", ROJO = "oklch(48% 0.16 25)";

css("v-mesa-modelos3d", `
  .m3{min-height:var(--alto-vista,100vh);background:${FONDO};color:${TINTA};} .m3 main{max-width:1180px;margin:0 auto;padding:clamp(18px,3vw,32px) clamp(16px,3vw,32px) 48px;box-sizing:border-box;}
  .m3-volver{display:inline-flex;align-items:center;gap:5px;font-size:13.5px;font-weight:800;color:${TINTA2};padding:6px 10px 6px 0;}
  .m3 h1{font-family:'Fraunces',serif;font-size:clamp(27px,4vw,38px);font-weight:600;margin:8px 0 6px;line-height:1.1;}
  .m3 h2{font-size:18px;font-weight:800;margin:0 0 5px;} .m3 p{font-size:15px;line-height:1.55;color:${TINTA2};max-width:64ch;margin:0;}
  .m3-b{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:9px 16px;border-radius:10px;border:1.5px solid ${BORDE};background:${PAPEL};color:${TINTA};font:700 14px 'Manrope',sans-serif;cursor:pointer;box-sizing:border-box;}
  .m3-b:hover:not(:disabled){border-color:${VERDE};} .m3-b:disabled{opacity:.55;cursor:default;} .m3-b.fuerte{background:${VERDE};border-color:${VERDE};color:oklch(98% 0.01 150);}
  .m3-fila{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:20px;}
  .m3-caja{margin-top:24px;padding:22px 24px;background:${PAPEL};border:1px solid ${BORDE};border-radius:14px;} .m3-caja .m3-fila{margin-top:16px;}
  .m3-cuenta{font-size:13.5px;color:${TINTA2};overflow-wrap:anywhere;} .m3-enlace{border:none;background:none;padding:6px 0;font:700 13.5px 'Manrope',sans-serif;color:${VERDE};text-decoration:underline;cursor:pointer;}
  .m3-lista{list-style:none;margin:18px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;}
  .m3-item{width:100%;display:flex;align-items:center;gap:13px;padding:14px;text-align:left;background:${PAPEL};border:1px solid ${BORDE};border-radius:12px;font-family:inherit;color:${TINTA};cursor:pointer;box-sizing:border-box;} .m3-item:hover{border-color:${VERDE};}
  .m3-item>span:first-child{display:flex;flex:none;color:${VERDE};} .m3-item>span:last-child{min-width:0;}
  .m3-item b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .m3-item small{font-size:12.5px;color:${TINTA2};}
  .m3-lams{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:14px;margin-top:16px;}
  .m3-lam{border:1px solid ${BORDE};border-radius:12px;overflow:hidden;background:${PAPEL};} .m3-lam:hover{border-color:${VERDE};} .m3-lam img,.m3-lam a>span{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1;object-fit:cover;color:${VERDE};}
  .m3-lam div{display:flex;align-items:center;gap:4px;padding:9px 6px 9px 12px;} .m3-lam b{flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .m3-lam button{display:flex;border:none;background:none;color:${TINTA2};padding:8px;border-radius:8px;cursor:pointer;} .m3-lam button:hover{color:${ROJO};}
  .m3 .m3-error{color:${ROJO};font-weight:700;margin-top:14px;}
  .m3.suelta{outline:3px dashed ${VERDE};outline-offset:-12px;}
  .m3 :is(a,button):focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:2px;}
  .m3v{height:var(--alto-vista,100vh);min-height:320px;display:flex;flex-direction:column;background:${FONDO};color:${TINTA};}
  .m3v-cab{display:flex;align-items:center;gap:12px;padding:8px clamp(12px,2vw,22px);border-bottom:1px solid ${BORDE};} .m3v-cab h1{font:800 15px 'Manrope',sans-serif;margin:0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .m3v-cab .m3-volver{border:none;background:none;font-family:inherit;cursor:pointer;flex:none;}
  .m3v-zona{position:relative;flex:1;min-height:0;background:#f1e9de;} .m3v-lienzo{position:absolute;inset:0;}
  .m3v-aviso{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-size:15px;font-weight:700;color:${TINTA2};pointer-events:none;} .m3v-aviso.mal{color:${ROJO};}
  .m3v-ctl{position:absolute;left:0;right:0;bottom:14px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:0 10px;pointer-events:none;} .m3v-ctl>*{pointer-events:auto;}
  .m3v-ctl input[type=color]{width:28px;height:24px;padding:0;border:none;background:none;cursor:pointer;}
  .m3v-ctl select{max-width:min(46vw,220px);border:none;background:none;color:inherit;font:inherit;cursor:pointer;}
  .m3v-ayuda{padding:8px 14px;text-align:center;font-size:12.5px;color:${TINTA2};border-top:1px solid ${BORDE};}
  .m3v :is(a,button):focus-visible{outline:3px solid oklch(45% 0.1 45);outline-offset:2px;}
`);

const FLECHA = svgLinea(html`<path d="M15 18l-6-6 6-6"/>`, 17);
const peso = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const enVer = () => location.hash === VER;
const laminaDe = () => { const m = new RegExp("^" + INICIO + "/" + TIPO + "\\?a=([\\w-]+)").exec(location.hash); return m ? m[1] : ""; };

/** "" si el archivo se puede abrir; si no, la razón. */
function reparo(f) {
  if (!Drive.formatoDe(f.nombre)) return /\.gltf$/i.test(f.nombre) ? "Los .gltf dependen de otros archivos. Guarda el modelo como .glb." : "«" + f.nombre + "» no se puede abrir. Formatos: " + Drive.EXTENSIONES.join(", ") + ".";
  return f.peso > MAX_MB * 1048576 ? "«" + f.nombre + "» pesa más de " + MAX_MB + " MB." : "";
}

/* ---------- el modelo abierto ---------- */
function Modelo({ m, sesion, onSalir }) {
  const zona = useRef(null), lienzo = useRef(null), visor = useRef(null);
  const [aviso, setAviso] = useState("Abriendo…");
  const [error, setError] = useState("");
  const [clips, setClips] = useState([]); // nombres de los movimientos que trae
  const [clip, setClip] = useState(0); // -1 = todos a la vez
  const [juntos, setJuntos] = useState(false); // sus movimientos no se estorban entre sí
  const [andando, setAndando] = useState(true);
  const [color, setColor] = useState("");
  const [origen, setOrigen] = useState(null), [foto, setFoto] = useState(null); // foto = la lámina está abierta
  const [ajustes, setAjustes] = useState(() => ajustesNuevos(m.nombre));

  useEffect(() => {
    let vivo = true;
    const corte = new AbortController();
    (async () => {
      try {
        const [{ Visor }, datos] = await Promise.all([
          import("../modelos3d/visor.js?v=20261227b"),
          m.archivo ? m.archivo.arrayBuffer() : Drive.bajar(m, (p) => vivo && setAviso("Descargando de tu Drive… " + Math.round(p * 100) + " %"), corte.signal)
        ]);
        if (!vivo) return;
        setAviso(/^(step|iges)$/.test(Drive.formatoDe(m.nombre)) ? "Armando el modelo… Los STEP e IGES tardan un poco más." : "Armando el modelo…");
        await new Promise(r => setTimeout(r, 30)); // deja pintar el aviso
        if (!vivo) return;
        try { visor.current = new Visor(lienzo.current); }
        catch (e) { console.error(e); throw Object.assign(new Error("Este navegador no pudo iniciar el 3D."), { codigo: "3d" }); }
        const r = await visor.current.cargar(datos, Drive.formatoDe(m.nombre), (p) => vivo && setAviso("Armando el modelo… " + Math.round(p * 100) + " %"));
        if (vivo) { setOrigen({ visor: visor.current, datos, formato: Drive.formatoDe(m.nombre), clips: r.clips, clip: r.clip }); setClips(r.clips); setClip(r.clip); setJuntos(r.clip < 0); setColor(r.color); setAviso(""); }
      } catch (e) {
        if (!vivo) return;
        console.error(e);
        setAviso("");
        setError("codigo" in e ? e.message : /KTX2/.test(e.message) ? "Este .glb usa texturas KTX2, que aún no se pueden mostrar. Expórtalo con texturas PNG o JPG." : "No se pudo leer el modelo. El archivo puede estar dañado o incompleto.");
      }
    })();
    return () => { vivo = false; corte.abort(); if (visor.current) { visor.current.destruir(); visor.current = null; } };
  }, [m]);

  const listo = !aviso && !error;
  const pantalla = () => (document.fullscreenElement ? document.exitFullscreen() : zona.current.requestFullscreen().catch(() => {}));
  function lamina(ev) {
    try { const f = visor.current.foto(); visor.current.animar(false); setFoto(f); }
    catch (e) { console.error(e); notificar("No se pudo tomar la foto del modelo", lugar(ev), "error"); }
  }
  const volver = () => { setFoto(null); if (clips.length) visor.current.animar(andando); };
  // El visor sigue vivo, escondido, mientras se arma la lámina: así se vuelve a él para cambiar el ángulo.
  return html`${origen && (foto || origen.usada) && html`<div hidden=${!foto}><${Lamina} sesion=${sesion} origen=${origen} foto=${foto || origen.usada} a=${ajustes} ponerA=${setAjustes} tono=${color} onAngulo=${() => { origen.usada = foto; volver(); }}/></div>`}
  <div class="m3v" style=${foto ? "display:none;" : ""}>
    <div class="m3v-cab"><button class="m3-volver" onClick=${onSalir}>${FLECHA} Modelos</button><h1 title=${m.nombre}>${m.nombre}</h1>${listo && html`<button class="m3-b fuerte" onClick=${lamina}>Crear lámina con QR</button>`}</div>
    <div class="m3v-zona" ref=${zona}>
      <div class="m3v-lienzo" ref=${lienzo} role="img" aria-label=${"Modelo 3D " + m.nombre}></div>
      ${!listo && html`<div class=${"m3v-aviso" + (error ? " mal" : "")} role="status">${error || aviso}</div>`}
      ${listo && html`<div class="m3v-ctl">
        <button class="m3-b" onClick=${() => visor.current.zoom(1 / 1.25)} aria-label="Acercar">+</button>
        <button class="m3-b" onClick=${() => visor.current.zoom(1.25)} aria-label="Alejar">−</button>
        <button class="m3-b" onClick=${() => visor.current.encuadrar()}>Centrar</button>
        <button class="m3-b" onClick=${() => visor.current.enderezar()}>Enderezar</button>
        ${color && html`<label class="m3-b">Color <input type="color" value=${color} onInput=${(e) => { setColor(e.target.value); visor.current.pintar(e.target.value); }}/></label>`}
        ${clips.length > 1 && html`<label class="m3-b">Movimiento <select value=${clip} onChange=${(e) => { const i = +e.target.value; setClip(i); visor.current.elegirClip(i); }}>
          ${juntos && html`<option value="-1">Todos a la vez</option>`}${clips.map((n, i) => html`<option value=${i}>${n}</option>`)}</select></label>`}
        ${clips.length > 0 && html`<button class="m3-b" onClick=${() => { visor.current.animar(!andando); setAndando(!andando); }}>${andando ? "Pausar" : "Reproducir"}</button>`}
        ${document.fullscreenEnabled && html`<button class="m3-b" onClick=${pantalla}>Pantalla completa</button>`}
      </div>`}
    </div>
    <div class="m3v-ayuda">Girar: arrastra. Acercar: rueda o dos dedos. Mover: clic derecho o dos dedos.</div>
  </div>`;
}

/* ---------- la mesa ---------- */
export default function MesaModelos3D({ sesion }) {
  const uid = sesion.user.uid;
  const [abierto, setAbierto] = useState(null);
  const [ver, setVer] = useState(false);
  const [google, setGoogle] = useState(""); // "" cargando · "listo" · "falla"
  const [unido, setUnido] = useState(() => Drive.conectado(uid));
  const [lista, setLista] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [suelta, setSuelta] = useState(false);
  const local = useRef(null), subida = useRef(null);
  const [lam, setLam] = useState(laminaDe), [laminas, setLaminas] = useState([]);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(query(collection(db, "usuarios", uid, "artefactos"), orderBy("editado", "desc"), limit(200)),
      (s) => setLaminas(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.tipo === TIPO)), (e) => console.error("Láminas:", e));
  }, [uid]);
  async function borrarLamina(ev, l) {
    const ancla = lugar(ev);
    if (!(await confirmar({ titulo: "¿Eliminar la lámina «" + l.titulo + "»?", mensaje: "Las copias impresas dejarán de funcionar.", aceptar: "Eliminar", peligro: true }))) return;
    try {
      if (await eliminarLamina(uid, l, laminas)) notificar("Lámina eliminada", ancla);
      else avisar("Como Drive no está conectado, el archivo «Lámina - " + l.titulo + "» quedó en la carpeta «Crea+ Modelos 3D» de tu Drive. Puedes borrarlo allí.", "Lámina eliminada");
    } catch (e) { console.error(e); notificar("No se pudo eliminar. Revisa tu conexión.", ancla, "error"); }
  }

  useEffect(() => {
    if (enVer()) location.replace(INICIO); // recargó con un modelo abierto: ya no está en memoria
    const f = () => { setLam(laminaDe()); setVer(enVer()); if (!enVer()) setAbierto(null); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { if (Drive.activado) Drive.preparar().then(() => setGoogle("listo"), (e) => { setGoogle("falla"); setError(e.message); }); }, []);

  const cargarLista = async () => { setLista(await Drive.listar()); };
  /** Corre una acción de Drive mostrando qué hace y los errores. */
  async function hacer(texto, fn) {
    setError(""); setOcupado(texto);
    try { await fn(); }
    catch (e) {
      if (e.codigo !== "cerrada") { console.error(e); setError(e.message); }
    }
    setUnido(Drive.conectado(uid)); setOcupado("");
  }
  // Volver a la mesa con la conexión viva: trae la lista de una vez.
  useEffect(() => { if (unido && !lista) hacer("Buscando tus modelos…", cargarLista); }, []);

  /** Si la conexión se venció, la renueva en el mismo clic. */
  const asegurar = () => (Drive.conectado(uid) ? null : Drive.conectar(uid));
  const conectar = () => hacer("Conectando…", async () => { await Drive.conectar(uid); setUnido(true); await cargarLista(); });
  const abrir = (m) => { const malo = reparo(m); if (malo) { setError(malo); return; } setError(""); setAbierto(m); location.hash = VER; };
  const abrirLocal = (f) => f && abrir({ nombre: f.name, peso: f.size, archivo: f });
  const abrirDrive = (m) => (Drive.conectado(uid) ? abrir(m) : hacer("Conectando…", async () => { await asegurar(); abrir(m); }));

  const elegir = () => hacer("Esperando a Drive…", async () => {
    await asegurar();
    const nuevos = await Drive.elegir();
    if (!nuevos.length) return;
    const buenos = nuevos.filter(a => Drive.formatoDe(a.nombre));
    const l = await Drive.listar();
    setLista([...buenos.filter(b => !l.some(a => a.id === b.id)), ...l]);
    if (buenos.length < nuevos.length) setError("Se omitieron archivos que no son modelos 3D compatibles.");
  });
  const pedirSubida = () => (Drive.conectado(uid) ? subida.current.click() : hacer("Conectando…", async () => { await asegurar(); }));
  const subir = (e) => {
    const fs = [...e.target.files], ancla = lugar(subida.current.previousElementSibling);
    e.target.value = "";
    const malo = fs.map(f => reparo({ nombre: f.name, peso: f.size })).find(Boolean);
    if (malo) { setError(malo); return; }
    if (fs.length) hacer("Subiendo…", async () => {
      await Drive.subir(fs, (i, p) => setOcupado("Subiendo " + fs[i].name + "… " + Math.round(p * 100) + " %"));
      await cargarLista();
      notificar(fs.length > 1 ? "Modelos guardados en tu Drive" : "Modelo guardado en tu Drive", ancla);
    });
  };
  const olvidar = () => { Drive.olvidar(uid); setUnido(false); setLista(null); setError(""); };

  if (lam) return html`<${Lamina} key=${lam} sesion=${sesion} artefactoId=${lam} onSalir=${() => { location.hash = INICIO; }}/>`;
  if (ver && abierto) return html`<${Modelo} m=${abierto} sesion=${sesion} onSalir=${() => { location.hash = INICIO; }}/>`;

  const soltar = (e) => { e.preventDefault(); setSuelta(false); abrirLocal(e.dataTransfer.files[0]); };
  return html`<div class=${"m3" + (suelta ? " suelta" : "")} onDragOver=${(e) => { e.preventDefault(); setSuelta(true); }} onDragLeave=${(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSuelta(false); }} onDrop=${soltar}><main>
    <a class="m3-volver" href="#/">${FLECHA} Inicio</a>
    <h1>Mesa de Modelos 3D</h1>
    <p>Abre modelos hechos con Claude o con cualquier otro programa, en GLB, STEP, 3MF, STL, IGES, OBJ, PLY o FBX. Los GLB y FBX con movimiento se ven animados. Con el modelo abierto puedes crear una lámina con QR: al apuntarle con el celular, el modelo aparece encima.</p>
    <div class="m3-fila">
      <button class="m3-b" onClick=${() => local.current.click()}>Abrir desde este equipo</button>
      <input ref=${local} type="file" accept=${ACEPTA} hidden onChange=${(e) => { const f = e.target.files[0]; e.target.value = ""; abrirLocal(f); }}/>
      <span class="m3-cuenta">También puedes arrastrar el archivo hasta aquí.</span>
    </div>
    ${error && html`<p class="m3-error" role="alert">${error}</p>`}

    <section class="m3-caja" aria-label="Google Drive">
      <h2>Tu Google Drive</h2>
      ${!Drive.activado ? html`<p>La conexión con Google Drive todavía no está activada.${sesion.esAdmin ? " Faltan las claves de Google en app/modelos3d/config.js; los pasos están en el README." : ""}</p>`
      : !unido && !lista ? html`
        <p>Conecta tu cuenta para guardar tus modelos y abrirlos desde cualquier equipo. Crea+ solo ve los archivos que subas o elijas aquí.</p>
        <div class="m3-fila"><button class="m3-b fuerte" disabled=${google !== "listo" || !!ocupado} onClick=${conectar}>${ocupado || "Conectar Google Drive"}</button></div>`
      : html`
        <p class="m3-cuenta">${unido ? "Conectado" : "La conexión se venció; se renueva al usarla"}${Drive.correo(uid) ? " · " + Drive.correo(uid) : ""} <button class="m3-enlace" disabled=${!!ocupado} onClick=${olvidar}>Desconectar</button></p>
        <div class="m3-fila">
          <button class="m3-b fuerte" disabled=${!!ocupado || google !== "listo"} onClick=${pedirSubida}>Subir modelo</button>
          <input ref=${subida} type="file" accept=${ACEPTA} multiple hidden onChange=${subir}/>
          <button class="m3-b" disabled=${!!ocupado || google !== "listo"} onClick=${elegir}>Elegir de mi Drive</button>
          <span class="m3-cuenta" role="status">${ocupado}</span>
        </div>
        ${lista && (lista.length ? html`<ul class="m3-lista">${lista.map(m => html`<li key=${m.id}><button class="m3-item" disabled=${!!ocupado} onClick=${() => abrirDrive(m)} title=${m.nombre}>
            <span>${icono("modelo3d", 30)}</span><span><b>${m.nombre}</b><small>${[Drive.formatoDe(m.nombre).toUpperCase(), m.peso ? peso(m.peso) : "", haceCuanto(m.fecha)].filter(Boolean).join(" · ")}</small></span></button></li>`)}</ul>`
          : html`<p style="margin-top:16px;">Aún no hay modelos. Sube uno o elígelo de tu Drive.</p>`)}`}
    </section>
    ${laminas.length > 0 && html`<section class="m3-caja" aria-label="Láminas"><h2>Tus láminas</h2>
      <div class="m3-lams">${laminas.map(l => html`<div key=${l.id} class="m3-lam"><a href=${INICIO + "/" + TIPO + "?a=" + l.id} aria-label=${"Abrir la lámina " + l.titulo}>${l.miniatura ? html`<img src=${l.miniatura} alt="" loading="lazy"/>` : html`<span>${icono("modelo3d", 40)}</span>`}</a>
        <div><b title=${l.titulo}>${l.titulo}</b><button title="Eliminar" aria-label=${"Eliminar la lámina " + l.titulo} onClick=${(ev) => borrarLamina(ev, l)}>${svgLinea(html`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>`, 17)}</button></div></div>`)}</div></section>`}
  </main></div>`;
}
