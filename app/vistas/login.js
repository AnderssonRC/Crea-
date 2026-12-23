// login.js — ingreso de Crea+: una presentación de ocho láminas.
//
// Primero entrar, después conocer: la lámina 1 trae el formulario y está
// quieta; «Conocer más» baja a las demás, que muestran el producto funcionando
// (ingreso/laminas.js) con los dibujos y las cantidades del catálogo real
// (ingreso/dibujos.js, que se descarga después para no demorar el ingreso).
//
// Cada lámina es `position: sticky`: la nueva tapa a la anterior. Los puntos de
// ajuste del desplazamiento van aparte (.marcas), porque una lámina pegada
// arriba no sirve de referencia.
import { html, useState, useEffect, useRef } from "../lib.js";
import { iniciarSesion, registrar } from "../session.js";
import { svgLinea } from "../iconos.js";
import "./ingreso/estilos.js?v=20261223g";
import { Titulo, Razon, Demostracion, Contexto, Catalogo, Estrella, Herramientas, Cierre, quieto } from "./ingreso/laminas.js?v=20261223g";

const MOTIVOS = {
  "pendiente": ["Tu cuenta aún no ha sido aprobada por un administrador.", "info"],
  "sin-perfil": ["No encontramos tu perfil. Regístrate de nuevo o contacta al administrador.", "err"],
  "error": ["No pudimos verificar tu cuenta. Revisa tu conexión e intenta de nuevo.", "err"],
  "sin-config": ["Crea+ todavía no está conectada a su proyecto de Firebase. Falta pegar la configuración en app/firebase.js.", "err"]
};

function errorLegible(code) {
  const m = {
    "sin-config": MOTIVOS["sin-config"][0],
    "auth/invalid-email": "El correo no es válido.",
    "auth/missing-password": "Escribe tu contraseña.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No existe una cuenta con ese correo.",
    "auth/email-already-in-use": "Ese correo ya está registrado.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento e intenta de nuevo.",
    "auth/network-request-failed": "Sin conexión. Revisa tu internet e intenta de nuevo."
  };
  return m[code] || "Ocurrió un error. Intenta de nuevo.";
}

const LAMINAS = [
  { id: "l-ing", nombre: "Ingreso" },
  { id: "l-razon", nombre: "Por qué existe", V: Razon },
  { id: "l-demo", nombre: "Cómo se usa", oscura: true, V: Demostracion },
  { id: "l-salon", nombre: "En el salón", V: Contexto },
  { id: "l-cat", nombre: "Qué trae", oscura: true, V: Catalogo },
  { id: "l-est", nombre: "Los artefactos", oscura: true, V: Estrella },
  { id: "l-herr", nombre: "Herramientas", V: Herramientas },
  { id: "l-cierre", nombre: "Para uno y para todos", mixta: true, V: Cierre }
];

export default function Login({ sesion }) {
  const [vista, setVista] = useState("login");
  const [msg, setMsg] = useState(null); // [texto, tipo]
  const [ocupado, setOcupado] = useState(false);
  const [f, setF] = useState({ email: "", pass: "", nombre: "", rEmail: "", rPass: "" });
  const [activa, setActiva] = useState(0), [D, setD] = useState(null);
  const raiz = useRef(null), vistas = useRef(new Set([0]));
  vistas.current.add(activa);
  const campo = (k) => (e) => setF(prev => ({ ...prev, [k]: e.target.value }));

  // Cada vez que la sesión responde (p. ej. "pendiente"), mostramos el motivo.
  useEffect(() => {
    setOcupado(false);
    if (sesion.motivo && MOTIVOS[sesion.motivo]) setMsg(MOTIVOS[sesion.motivo]);
  }, [sesion]);

  async function entrar(e) {
    e.preventDefault();
    setMsg(null);
    const email = f.email.trim();
    if (!email || !f.pass) { setMsg(["Completa correo y contraseña.", "err"]); return; }
    setOcupado(true);
    try {
      await iniciarSesion(email, f.pass);
      // La sesión verifica la aprobación y abre la app sola.
    } catch (err) {
      setMsg([errorLegible(err.code), "err"]);
      setOcupado(false);
    }
  }

  async function crear(e) {
    e.preventDefault();
    setMsg(null);
    const nombre = f.nombre.trim(), email = f.rEmail.trim();
    if (!nombre || !email || !f.rPass) { setMsg(["Completa todos los campos.", "err"]); return; }
    setOcupado(true);
    try {
      await registrar(nombre, email, f.rPass);
      setVista("login");
      setF(prev => ({ ...prev, email, pass: "" }));
      setMsg(["¡Cuenta creada! Un administrador debe aprobarte antes de que puedas entrar.", "info"]);
    } catch (err) {
      setMsg([errorLegible(err.code), "err"]);
    } finally {
      setOcupado(false);
    }
  }

  const cambiar = (v) => { setMsg(null); setVista(v); };
  const alto = () => (raiz.current && raiz.current.querySelector(".lam").offsetHeight) || 1;
  const ir = (i, golpe) => window.scrollTo({ top: i * alto(), behavior: golpe || quieto() ? "instant" : "smooth" });
  /** Vuelve al formulario con el cursor en el primer campo. */
  const alFormulario = (v) => {
    if (v !== vista) cambiar(v);
    ir(0);
    setTimeout(() => raiz.current?.querySelector("form input")?.focus({ preventScroll: true }), 0);
  };

  // Lámina activa y retroceso de la que se va.
  useEffect(() => {
    const el = raiz.current, dentro = [...el.querySelectorAll(".lam-in")];
    let pedido = 0, ultima = 0, ancho = window.innerWidth;
    const medir = () => {
      pedido = 0;
      const y = window.scrollY / alto();
      dentro.forEach((n, i) => n.style.setProperty("--p", Math.max(0, Math.min(1, y - i)).toFixed(3)));
      ultima = Math.max(0, Math.min(LAMINAS.length - 1, Math.round(y)));
      setActiva(ultima);
    };
    const pedir = () => { pedido = pedido || requestAnimationFrame(medir); };
    // Al girar el equipo o cambiar la ventana se conserva la lámina.
    const cambio = () => { if (window.innerWidth !== ancho) { ancho = window.innerWidth; ir(ultima, true); } pedir(); };
    // Con el teclado, la lámina que tiene el foco es la que se ve.
    const foco = (e) => {
      const l = e.target.closest(".lam");
      if (!l || !e.target.matches(":focus-visible")) return;
      if (+l.dataset.i !== Math.round(window.scrollY / alto())) ir(+l.dataset.i, l.dataset.i !== "0");
    };
    document.documentElement.classList.add("ingreso");
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", cambio);
    el.addEventListener("focusin", foco);
    return () => {
      cancelAnimationFrame(pedido);
      document.documentElement.classList.remove("ingreso");
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", cambio);
      el.removeEventListener("focusin", foco);
    };
  }, []);

  // Los dibujos llegan cuando el formulario ya se puede usar.
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => import("./ingreso/dibujos.js?v=20261223g").then(m => { if (vivo) setD(m); }).catch(e => console.error("Dibujos del ingreso:", e)), 300);
    return () => { vivo = false; clearTimeout(t); };
  }, []);

  const Campo = (id, nombre, clave, tipo, auto, ejemplo, nota) => html`<div class="campo">
    <label for=${id}>${nombre}${nota && html` <small>${nota}</small>`}</label>
    <input id=${id} type=${tipo} autocomplete=${auto} placeholder=${ejemplo} value=${f[clave]} onInput=${campo(clave)}/></div>`;
  const aviso = msg && html`<div class=${"aviso " + msg[1]} role=${msg[1] === "err" ? "alert" : "status"}>${msg[0]}</div>`;

  const ingreso = html`
    <div class="ing"><div class=${"cuerpo ing-in" + (vista === "registro" ? " reg" : "")}>
      <div class="ing-txt">
        <${Titulo} nivel=${1} texto="De la pantalla a tus manos."/>
        <p>Crea aquí artefactos de papel que tus estudiantes recortan, doblan, pegan y guardan.</p>
        <button type="button" class="btn oscuro mas" onClick=${() => ir(1)}>Conocer más ${svgLinea(html`<path d="M12 5v14M6 13l6 6 6-6"/>`, 20)}</button>
      </div>
      <div class="hoja-f">
        ${vista === "login" ? html`
          <form key="login" onSubmit=${entrar} novalidate>
            <h2>Entra a tu taller</h2>
            ${aviso}
            ${Campo("lEmail", "Correo electrónico", "email", "email", "email", "docente@colegio.edu")}
            ${Campo("lPass", "Contraseña", "pass", "password", "current-password", "")}
            <button class="btn fuerte" type="submit" disabled=${ocupado}>${ocupado ? "Entrando…" : "Entrar"}</button>
            <p class="cambia">¿Primera vez? <button type="button" onClick=${() => cambiar("registro")}>Crea una cuenta</button></p>
          </form>` : html`
          <form key="registro" onSubmit=${crear} novalidate>
            <h2>Crea tu cuenta</h2>
            ${aviso}
            ${Campo("rNombre", "Nombre", "nombre", "text", "name", "Andrea Gómez")}
            ${Campo("rEmail", "Correo electrónico", "rEmail", "email", "email", "docente@colegio.edu")}
            ${Campo("rPass", "Contraseña", "rPass", "password", "new-password", "", "mínimo 6 caracteres")}
            <button class="btn fuerte" type="submit" disabled=${ocupado}>${ocupado ? "Creando…" : "Crear cuenta"}</button>
            <p class="cambia">Un administrador aprueba tu acceso. <button type="button" onClick=${() => cambiar("login")}>Ya tengo cuenta</button></p>
          </form>`}
      </div>
    </div></div>`;

  return html`
    <div class=${"lg" + (activa === 0 ? " inicio" : "") + (LAMINAS[activa].oscura ? " oscura" : LAMINAS[activa].mixta ? " mixta" : "")} ref=${raiz}>
      <header class="arriba">
        <button type="button" class="marca-b" onClick=${() => ir(0)} aria-label="Crea+, ir al inicio"><img src="logo-192.png" alt=""/>Crea+</button>
        <button type="button" class="btn" onClick=${() => alFormulario("login")}>Iniciar sesión</button>
      </header>
      <nav class="puntos" aria-label="Láminas">${LAMINAS.map((l, i) => html`<button type="button" key=${i} title=${l.nombre} aria-label=${`Lámina ${i + 1} de ${LAMINAS.length}: ${l.nombre}`} aria-current=${i === activa ? "true" : null} onClick=${() => ir(i)}><i></i></button>`)}</nav>
      <div class="marcas" aria-hidden="true">${LAMINAS.map((l, i) => html`<i key=${i}></i>`)}</div>
      ${LAMINAS.map((l, i) => html`<section key=${l.id} data-i=${i} class=${"lam " + l.id + (i === activa ? " on" : "") + (vistas.current.has(i) ? " visto" : "")} aria-label=${l.nombre}>
        <div class="lam-in">${l.V ? html`<${l.V} D=${D} activa=${i === activa} onEntrar=${() => alFormulario("login")} onRegistro=${() => alFormulario("registro")}/>` : ingreso}</div></section>`)}
    </div>`;
}
