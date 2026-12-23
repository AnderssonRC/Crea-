// login.js — inicio de sesión, registro y vitrina de Crea+.
//
// Misma estructura que el ingreso de Agenda Docente: primera pantalla con la
// presentación + formulario; debajo, dos cintas y una vitrina con el porqué
// de la plataforma, lo que se crea y el ecosistema Res Cogitans.
// Movimiento solo con transform/opacity; con «reducir movimiento» del sistema
// todo queda quieto y visible.
import { html, useState, useEffect, useRef } from "../lib.js";
import { iniciarSesion, registrar } from "../session.js";
import { css, AboutModal } from "../ui.js";
import { svgLinea, icono } from "../iconos.js";

css("v-login", `
  .lg{
    --bg:oklch(17% 0.03 50); --panel:oklch(23% 0.035 50); --line:oklch(37% 0.05 50);
    --ink:oklch(95% 0.02 75); --muted:oklch(73% 0.035 62);
    --neon:oklch(76% 0.17 58); --neon-strong:oklch(85% 0.16 82); --neon-ink:oklch(20% 0.045 45);
    --danger:oklch(70% 0.16 25); --danger-bg:oklch(30% 0.06 25);
    --ok:oklch(80% 0.13 150); --ok-bg:oklch(29% 0.05 150);
    --glow:0 0 22px oklch(74% 0.17 55 / 0.3); --glow-soft:0 0 14px oklch(74% 0.17 55 / 0.2);
    /* Paleta: naranja, amarillo y café; verde y morado solo como acentos. */
    --c-naranja:oklch(74% 0.17 52); --c-amarillo:oklch(86% 0.15 92); --c-cafe:oklch(70% 0.08 55);
    --c-verde:oklch(78% 0.13 150); --c-morado:oklch(74% 0.13 300);
    font-family:'Manrope',sans-serif;color:var(--ink);
    background:var(--bg);
    min-height:var(--alto-vista,100vh);position:relative;overflow-x:clip;
  }
  .lg *{box-sizing:border-box}
  /* Fondo: cuadrícula de mesa de trabajo + tres auras cálidas que se mueven despacio. */
  .lg .fondo{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
  .lg .fondo::before{
    content:"";position:absolute;inset:0;opacity:0.5;
    background-image:
      linear-gradient(oklch(62% 0.06 55 / 0.05) 1px, transparent 1px),
      linear-gradient(90deg, oklch(62% 0.06 55 / 0.05) 1px, transparent 1px);
    background-size:46px 46px;
    -webkit-mask-image:radial-gradient(ellipse 90% 70% at 50% 30%, #000 40%, transparent 100%);
            mask-image:radial-gradient(ellipse 90% 70% at 50% 30%, #000 40%, transparent 100%);
  }
  .lg .aura{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;will-change:transform;}
  .lg .aura.a1{width:46vmax;height:46vmax;left:-12vmax;top:-16vmax;background:oklch(36% 0.1 50);animation:lg-deriva1 22s ease-in-out infinite alternate;}
  .lg .aura.a2{width:40vmax;height:40vmax;right:-14vmax;bottom:-16vmax;background:oklch(31% 0.08 35);animation:lg-deriva2 26s ease-in-out infinite alternate;}
  .lg .aura.a3{width:22vmax;height:22vmax;right:18vw;top:8vh;background:oklch(50% 0.15 70 / .45);animation:lg-deriva1 30s ease-in-out infinite alternate-reverse;}

  .lg .wrap{position:relative;z-index:1;width:100%;max-width:1180px;margin:0 auto;min-height:var(--alto-vista,100vh);
    display:grid;grid-template-columns:1.05fr 0.95fr;align-items:center;}
  .lg .hero{padding:clamp(28px,5vw,64px);display:flex;flex-direction:column;justify-content:center;gap:22px;position:relative;}
  .lg .brand{display:flex;align-items:center;gap:12px;}
  .lg .brand .mark{width:48px;height:48px;border-radius:13px;object-fit:cover;box-shadow:var(--glow-soft);}
  .lg .brand .name{line-height:1.05;}
  .lg .brand .name b{display:block;font-family:'Fraunces',serif;font-weight:700;font-size:21px;color:var(--ink);}
  .lg .brand .name span{display:block;font-size:12px;font-weight:700;letter-spacing:0.02em;color:var(--neon);text-shadow:var(--glow-soft);}
  .lg .eyebrow{font-size:12.5px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:var(--neon);text-shadow:var(--glow-soft);}
  .lg .hero h1{font-family:'Fraunces',serif;font-weight:600;font-size:clamp(34px,5vw,58px);line-height:1.03;margin:0;color:var(--ink);letter-spacing:-0.01em;}
  .lg .hero h1 .hl{color:var(--neon-strong);text-shadow:var(--glow);font-style:italic;
    background:linear-gradient(100deg, var(--neon) 20%, oklch(95% 0.1 92) 45%, var(--neon-strong) 70%);background-size:220% 100%;
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:lg-brillo 6s ease-in-out infinite;}
  /* Frase que rota: «Para crear … ». */
  .lg .rota{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:clamp(15px,1.7vw,18px);color:var(--muted);min-height:38px;}
  .lg .rota .caja{display:inline-grid;overflow:hidden;padding:6px 14px;border-radius:999px;border:1px solid oklch(72% 0.16 58 / .45);
    background:oklch(74% 0.17 55 / .1);color:var(--neon-strong);font-weight:700;box-shadow:var(--glow-soft);}
  .lg .rota .caja > span{grid-area:1/1;animation:lg-palabra .55s cubic-bezier(.2,.8,.2,1) both;white-space:nowrap;}
  .lg .lead{font-size:clamp(15px,1.5vw,16.5px);line-height:1.65;color:var(--muted);max-width:54ch;margin:0;}
  .lg .lead b{color:var(--ink);font-weight:600;}
  /* Lo que sale del taller, como fichas de color. */
  .lg .mods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:520px;}
  .lg .mod{--c:var(--neon);display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:14px;
    background:linear-gradient(135deg, color-mix(in oklch, var(--c) 14%, transparent), oklch(21% 0.03 50 / .6));
    border:1px solid color-mix(in oklch, var(--c) 35%, transparent);font-size:13.5px;font-weight:700;color:var(--ink);line-height:1.2;}
  .lg .mod small{display:block;font-weight:500;font-size:11.5px;color:var(--muted);margin-top:2px;}
  .lg .mod .ic{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--c);
    background:color-mix(in oklch, var(--c) 16%, oklch(19% 0.03 50));box-shadow:0 0 16px color-mix(in oklch, var(--c) 25%, transparent);}
  .lg.anim .mod .ic{animation:lg-flota 5s ease-in-out infinite;animation-delay:var(--fd,0s);}
  .lg .bajar{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;margin-top:2px;padding:8px 4px;border:0;background:none;
    color:var(--muted);font:inherit;font-size:13px;font-weight:700;cursor:pointer;}
  .lg .bajar:hover{color:var(--neon);}
  .lg .bajar svg{animation:lg-rebote 1.8s ease-in-out infinite;}

  .lg .formside{display:flex;align-items:center;justify-content:center;padding:clamp(24px,4vw,56px);position:relative;}
  .lg .card{position:relative;width:100%;max-width:420px;background:oklch(23% 0.035 50 / .88);border:1px solid var(--line);border-radius:20px;
    -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
    padding:clamp(26px,3.5vw,36px);box-shadow:0 24px 60px oklch(10% 0.02 50 / 0.55), inset 0 1px 0 oklch(90% 0.06 75 / 0.06);}
  /* Línea de luz que recorre el borde superior de la tarjeta. */
  .lg .card::before{content:"";position:absolute;left:18px;right:18px;top:-1px;height:1px;
    background:linear-gradient(90deg, transparent, var(--neon-strong), transparent);background-size:40% 100%;background-repeat:no-repeat;
    animation:lg-borde 5s ease-in-out infinite;opacity:.9;}
  .lg .kicker{font-size:11.5px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:var(--neon);margin-bottom:6px;text-shadow:var(--glow-soft);}
  .lg h2{font-family:'Fraunces',serif;font-size:27px;font-weight:600;margin:0 0 6px;color:var(--ink);}
  .lg .sub{font-size:13.5px;color:var(--muted);margin:0 0 22px;line-height:1.5;}
  .lg label{display:block;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--neon);margin:0 0 6px;opacity:0.9;}
  .lg .field{margin-bottom:15px;}
  .lg input{width:100%;padding:13px 15px;border:1.5px solid var(--line);border-radius:11px;font-size:14.5px;font-family:inherit;
    background:oklch(19% 0.03 50);color:var(--ink);transition:border-color .15s, box-shadow .15s;}
  .lg input::placeholder{color:oklch(58% 0.035 58);}
  .lg input:focus{outline:none;border-color:var(--neon);box-shadow:var(--glow-soft);}
  .lg button.primary{position:relative;overflow:hidden;width:100%;padding:14px;border:none;border-radius:11px;background:linear-gradient(180deg, var(--neon-strong), var(--neon));
    color:var(--neon-ink);font-size:15.5px;font-weight:700;font-family:'Fraunces',serif;cursor:pointer;margin-top:6px;box-shadow:var(--glow);
    display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .12s, box-shadow .15s, filter .15s;}
  .lg button.primary::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;
    background:linear-gradient(100deg, transparent, oklch(100% 0 0 / .35), transparent);animation:lg-destello 4.5s ease-in-out infinite;}
  .lg button.primary:hover{filter:brightness(1.05);box-shadow:0 0 30px oklch(74% 0.17 55 / 0.42);}
  .lg button.primary:hover svg{transform:translateX(3px);}
  .lg button.primary svg{width:17px;height:17px;transition:transform .2s;}
  .lg button.primary:active{transform:translateY(1px);}
  .lg button.primary:disabled{opacity:.6;cursor:default;filter:none;box-shadow:none;}
  .lg button.primary:disabled::after{display:none;}
  .lg .switch{margin-top:18px;font-size:13.5px;color:var(--muted);text-align:center;}
  .lg .switch button, .lg .credit button{border:0;background:none;padding:0;font:inherit;color:var(--neon);font-weight:700;cursor:pointer;text-shadow:var(--glow-soft);}
  .lg .switch button:hover, .lg .credit button:hover{text-decoration:underline;}
  .lg .msg{font-size:13px;border-radius:11px;padding:11px 13px;margin-bottom:16px;line-height:1.45;animation:lg-sube .35s ease both;}
  .lg .msg.err{background:var(--danger-bg);color:var(--danger);border:1px solid oklch(50% 0.1 25 / 0.5);}
  .lg .msg.info{background:var(--ok-bg);color:var(--ok);border:1px solid oklch(50% 0.08 150 / 0.5);}
  .lg .hint{font-weight:400;text-transform:none;letter-spacing:0;color:var(--muted);}
  .lg form{animation:lg-sube .45s ease both;}

  /* Cinta que corre de lado a lado. */
  .lg .cinta{position:relative;z-index:1;overflow:hidden;padding:14px 0;border-block:1px solid oklch(40% 0.04 50 / .45);
    background:oklch(15% 0.025 50 / .7);
    -webkit-mask-image:linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
            mask-image:linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);}
  .lg .cinta + .cinta{border-top:0;padding-top:0;}
  .lg .pista{display:flex;width:max-content;gap:10px;padding-right:10px;animation:lg-cinta 60s linear infinite;}
  .lg .cinta.rev .pista{animation-direction:reverse;animation-duration:70s;}
  .lg .cinta:hover .pista{animation-play-state:paused;}
  .lg .pill{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:600;
    color:var(--ink);background:oklch(23% 0.035 50);border:1px solid var(--line);}
  .lg .pill svg{color:var(--c,var(--neon));}

  /* Vitrina. */
  .lg .vitrina{position:relative;z-index:1;max-width:1180px;margin:0 auto;padding:clamp(48px,7vw,92px) clamp(20px,4vw,48px) 40px;}
  .lg .v-cab{text-align:center;max-width:720px;margin:0 auto clamp(30px,4vw,48px);}
  .lg .v-cab h2{font-size:clamp(28px,3.6vw,42px);line-height:1.1;margin:8px 0 12px;}
  .lg .v-cab p{color:var(--muted);font-size:15.5px;line-height:1.6;margin:0;}
  .lg .porque{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;}
  .lg .vm{--c:var(--neon);position:relative;overflow:hidden;border-radius:20px;padding:24px 24px 22px;
    background:linear-gradient(160deg, color-mix(in oklch, var(--c) 11%, oklch(22% 0.035 50)), oklch(20% 0.03 50) 60%);
    border:1px solid color-mix(in oklch, var(--c) 28%, var(--line));transition:transform .25s ease, border-color .25s, box-shadow .25s;}
  .lg .vm:hover{transform:translateY(-4px);border-color:color-mix(in oklch, var(--c) 60%, transparent);box-shadow:0 18px 40px oklch(10% 0.02 50 / .5), 0 0 28px color-mix(in oklch, var(--c) 18%, transparent);}
  .lg .vm::after{content:"";position:absolute;width:180px;height:180px;right:-60px;top:-60px;border-radius:50%;
    background:radial-gradient(circle, color-mix(in oklch, var(--c) 28%, transparent), transparent 70%);pointer-events:none;}
  .lg .vm .ic{flex:none;width:46px;height:46px;border-radius:13px;display:grid;place-items:center;color:var(--c);margin-bottom:14px;
    background:color-mix(in oklch, var(--c) 16%, oklch(18% 0.03 50));border:1px solid color-mix(in oklch, var(--c) 35%, transparent);}
  .lg .vm h3{margin:0;font-family:'Fraunces',serif;font-size:21px;font-weight:600;}
  .lg .vm .lema{display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--c);margin-top:3px;}
  .lg .vm > p{color:var(--muted);font-size:14px;line-height:1.6;margin:12px 0 0;}

  /* Del archivo al artefacto: tres pasos. */
  .lg .pasos{margin-top:18px;border-radius:20px;padding:26px;border:1px solid color-mix(in oklch, var(--c-amarillo) 26%, var(--line));
    background:linear-gradient(135deg, oklch(26% 0.05 70 / .55), oklch(20% 0.03 50));}
  .lg .pasos-cab{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 24px;margin-bottom:18px;}
  .lg .pasos-cab h3{margin:4px 0 0;font-family:'Fraunces',serif;font-size:clamp(21px,2.4vw,26px);font-weight:600;}
  .lg .pasos-cab p{margin:0;color:var(--muted);font-size:14px;line-height:1.5;max-width:46ch;}
  .lg .pasos .eyebrow{color:var(--c-amarillo);text-shadow:none;}
  .lg .flujo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;counter-reset:paso;}
  .lg .paso{position:relative;border-radius:16px;padding:16px;background:oklch(18% 0.025 50 / .8);border:1px solid var(--line);}
  .lg .paso b{display:block;font-size:14.5px;margin-top:12px;}
  .lg .paso b::before{counter-increment:paso;content:counter(paso) ". ";color:var(--c-amarillo);}
  .lg .paso small{display:block;color:var(--muted);font-size:12.8px;line-height:1.45;margin-top:4px;}
  .lg .demo{height:96px;border-radius:12px;background:oklch(14% 0.02 50);border:1px solid oklch(33% 0.04 50);
    display:grid;place-items:center;position:relative;overflow:hidden;color:var(--c-amarillo);}
  /* Demo 1: la hoja se llena de líneas. */
  .lg .d-hoja{width:58px;height:74px;border-radius:5px;background:oklch(95% 0.02 80);padding:10px 8px;display:grid;gap:6px;align-content:start;}
  .lg .d-hoja i{display:block;height:4px;border-radius:2px;background:oklch(70% 0.14 55);transform-origin:left;animation:lg-linea 3.6s ease infinite;animation-delay:calc(var(--i) * .25s);}
  /* Demo 2: la impresora entrega la hoja. */
  .lg .d-imp{position:relative;width:78px;height:70px;}
  .lg .d-imp .cuerpo{position:absolute;left:0;right:0;top:22px;height:28px;border-radius:7px;background:oklch(40% 0.05 50);border:1.5px solid oklch(55% 0.06 55);}
  .lg .d-imp .hoja{position:absolute;left:16px;right:16px;top:30px;height:34px;border-radius:3px;background:oklch(95% 0.02 80);animation:lg-imprime 3s ease-in-out infinite;}
  .lg .d-imp .luz{position:absolute;right:8px;top:30px;width:6px;height:6px;border-radius:50%;background:var(--c-verde);box-shadow:0 0 8px var(--c-verde);animation:lg-parpadea 1s step-end infinite;}
  /* Demo 3: las tijeras cortan la línea punteada. */
  .lg .d-corte{position:relative;width:120px;height:40px;}
  .lg .d-corte::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:2px dashed oklch(60% 0.05 55);}
  .lg .d-corte span{position:absolute;top:50%;left:0;transform:translate(-50%,-50%) rotate(90deg);animation:lg-corta 3s ease-in-out infinite;}

  /* Ecosistema: las cuatro plataformas. */
  .lg .eco{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:18px;}
  .lg .cm{border-radius:16px;padding:18px;background:oklch(20% 0.03 50 / .85);border:1px solid var(--line);transition:border-color .2s, transform .2s;}
  .lg .cm:hover{border-color:oklch(72% 0.16 58 / .5);transform:translateY(-3px);}
  .lg .cm.yo{border-color:oklch(72% 0.16 58 / .6);background:linear-gradient(160deg, oklch(30% 0.08 50 / .8), oklch(20% 0.03 50 / .85));box-shadow:var(--glow-soft);}
  .lg .cm .ic{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:var(--c,var(--neon));background:color-mix(in oklch, var(--c,var(--neon)) 12%, transparent);margin-bottom:12px;}
  .lg .cm b{display:block;font-size:14.5px;}
  .lg .cm small{display:block;margin-top:4px;color:var(--muted);font-size:12.8px;line-height:1.45;}
  .lg .cierre{text-align:center;margin-top:clamp(34px,5vw,56px);}
  .lg .cierre button{display:inline-flex;width:auto;padding:14px 26px;}

  .lg .credit{position:relative;z-index:1;text-align:center;padding:16px;font-size:12.5px;color:var(--muted);border-top:1px solid oklch(40% 0.04 50 / 0.4);}
  .lg .credit b{color:var(--ink);}

  /* Entrada de la primera pantalla y aparición al hacer scroll. */
  .lg .ent{animation:lg-sube .8s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s);}
  .lg .card.ent{animation-name:lg-acerca;}
  .lg.anim .rv{opacity:0;transform:translateY(26px);transition:opacity .7s ease, transform .7s cubic-bezier(.2,.8,.2,1);transition-delay:var(--d,0s);}
  .lg.anim .rv.visto{opacity:1;transform:none;}

  @keyframes lg-sube{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
  @keyframes lg-acerca{from{opacity:0;transform:translateY(16px) scale(.97)}to{opacity:1;transform:none}}
  @keyframes lg-palabra{from{opacity:0;transform:translateY(70%)}to{opacity:1;transform:none}}
  @keyframes lg-brillo{0%,100%{background-position:100% 0}50%{background-position:0 0}}
  @keyframes lg-deriva1{to{transform:translate(8vmax,6vmax) scale(1.12)}}
  @keyframes lg-deriva2{to{transform:translate(-7vmax,-5vmax) scale(1.08)}}
  @keyframes lg-flota{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
  @keyframes lg-rebote{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}
  @keyframes lg-borde{0%{background-position:-40% 0}60%,100%{background-position:140% 0}}
  @keyframes lg-destello{0%,70%{left:-60%}100%{left:130%}}
  @keyframes lg-cinta{to{transform:translateX(-50%)}}
  @keyframes lg-parpadea{50%{opacity:0}}
  @keyframes lg-linea{0%,8%{transform:scaleX(0)}30%,85%{transform:scaleX(1)}100%{transform:scaleX(0)}}
  @keyframes lg-imprime{0%,15%{transform:translateY(-14px);opacity:0}25%{opacity:1}60%,85%{transform:translateY(12px);opacity:1}100%{transform:translateY(12px);opacity:0}}
  @keyframes lg-corta{0%,10%{left:0}80%,100%{left:100%}}

  @media (max-width:960px){
    .lg .eco{grid-template-columns:repeat(2,minmax(0,1fr));}
  }
  @media (max-width:860px){
    .lg .wrap{grid-template-columns:1fr;max-width:540px;min-height:0;}
    .lg .hero{padding:34px 24px 6px;gap:18px;}
    .lg .formside{padding:18px 20px 34px;}
    .lg .hero h1{font-size:clamp(30px,9vw,44px);}
    .lg .lead{font-size:15px;}
    .lg .bajar{display:none;}
    .lg .porque{grid-template-columns:1fr;}
    .lg .flujo{grid-template-columns:1fr;}
    .lg .paso{display:grid;grid-template-columns:110px 1fr;gap:4px 14px;align-items:center;}
    .lg .paso .demo{grid-row:span 2;height:84px;}
    .lg .paso b{margin-top:0;align-self:end;}
    .lg .paso small{align-self:start;}
    .lg .pasos{padding:20px;}
    .lg .vm{padding:20px;}
  }
  @media (max-width:520px){
    .lg .lead{display:none;}
    .lg .mods{grid-template-columns:1fr 1fr;gap:8px;}
    .lg .mod{padding:9px 10px;font-size:12.5px;gap:9px;}
    .lg .mod small{display:none;}
    .lg .mod .ic{width:30px;height:30px;}
    .lg .eco{grid-template-columns:1fr;}
  }
  @media (max-width:400px){
    .lg .card{padding:22px 18px;border-radius:16px;}
    .lg h2{font-size:23px;}
    .lg .paso{grid-template-columns:90px 1fr;}
  }
  @media (prefers-reduced-motion: reduce){
    .lg *, .lg *::before, .lg *::after{animation:none !important;transition:none !important;}
    .lg.anim .rv{opacity:1;transform:none;}
    .lg .pista{flex-wrap:wrap;width:auto;justify-content:center;padding:0 16px;}
    .lg .pista .copia{display:none;}
  }
`);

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

const Flecha = () => html`<svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const bajar = (t) => svgLinea(html`<path d="M12 5v14M6 13l6 6 6-6"/>`, t);

/* ---------- contenido ---------- */
const FRASES = [
  "guías para imprimir",
  "fichas para recortar",
  "tarjetas para el aula",
  "carteles e imágenes",
  "juegos que se tocan",
  "artefactos con sentido"
];

// Lo que sale del taller (primera pantalla).
const SALIDAS = [
  { icono: "pdf", color: "var(--c-naranja)", nombre: "PDFs", lema: "Listos para imprimir" },
  { icono: "imagen", color: "var(--c-amarillo)", nombre: "Imágenes", lema: "Para el muro y la mesa" },
  { icono: "manos", color: "var(--c-cafe)", nombre: "Actividades", lema: "Que se viven con las manos" },
  { icono: "caja", color: "var(--c-verde)", nombre: "Artefactos", lema: "Guardados a la mano" }
];

// Por qué nace Crea+ (justificación de la plataforma).
const PORQUE = [
  {
    icono: "manos", color: "var(--c-naranja)", titulo: "De la pantalla a las manos", lema: "Lo digital es el medio",
    texto: "Las otras plataformas de Res Cogitans viven casi por completo en la pantalla. Crea+ da el paso a lo material: lo digital deja de ser el fin y se vuelve el medio para crear cosas presentes en el aula, que se pueden tocar y palpar."
  },
  {
    icono: "carrete", color: "var(--c-amarillo)", titulo: "Un hilo conductor", lema: "Tu trabajo, en orden",
    texto: "Muchas veces el docente solo necesita un lugar donde organizar ese trabajo artesanal. Aquí cada artefacto queda guardado y conectado con la mesa donde nació."
  },
  {
    icono: "llama", color: "var(--c-cafe)", titulo: "Cierra el ecosistema", lema: "La cuarta plataforma",
    texto: "Crea+ es el taller del ecosistema: el lugar para crear rápido PDFs, imágenes y actividades que se convierten en artefactos artesanales de aprendizaje."
  }
];

const ECOSISTEMA = [
  { icono: "destello", color: "var(--c-morado)", nombre: "Desafíate", texto: "Cuestionarios y dinámicas de aula." },
  { icono: "imagen", color: "var(--c-verde)", nombre: "Presentaciones Interactivas", texto: "Presentaciones con actividades interactivas." },
  { icono: "lapiz", color: "var(--c-amarillo)", nombre: "Agenda Docente", texto: "Planeación y gestión docente." },
  { icono: "llama", color: "var(--c-naranja)", nombre: "Crea+", texto: "El taller: artefactos artesanales de aprendizaje.", yo: true }
];

// Cinta: [icono, texto, color].
const CINTA_A = [
  ["pdf", "Guías en PDF", "var(--c-naranja)"], ["tijeras", "Fichas para recortar", "var(--c-amarillo)"],
  ["imagen", "Carteles para el aula", "var(--c-amarillo)"], ["actividad", "Juegos de mesa", "var(--c-verde)"],
  ["regla", "Plantillas a medida", "var(--c-cafe)"], ["manos", "Actividades en grupo", "var(--c-naranja)"],
  ["papel", "Plegados y maquetas", "var(--c-cafe)"], ["destello", "Tarjetas de reto", "var(--c-morado)"]
];
const CINTA_B = [
  ["pincel", "Ilustraciones", "var(--c-amarillo)"], ["caja", "Artefactos guardados", "var(--c-naranja)"],
  ["carrete", "Un hilo conductor", "var(--c-cafe)"], ["pdf", "Listo para imprimir", "var(--c-naranja)"],
  ["tijeras", "Recortables", "var(--c-amarillo)"], ["llama", "Mesas de taller", "var(--c-naranja)"],
  ["lapiz", "Hecho por docentes", "var(--c-cafe)"], ["actividad", "Para tocar y palpar", "var(--c-verde)"]
];

/* ---------- piezas ---------- */
function Rotador() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI(x => (x + 1) % FRASES.length), 2600);
    return () => clearInterval(t);
  }, []);
  return html`<span class="caja" aria-hidden="true"><span key=${i}>${FRASES[i]}</span></span>`;
}

function Cinta({ items, rev }) {
  const pills = (copia) => items.map(([ic, t, c]) =>
    html`<span class=${"pill" + (copia ? " copia" : "")} style=${"--c:" + c} aria-hidden=${copia ? "true" : null}>${icono(ic, 15)}${t}</span>`);
  // Dos copias seguidas para que la cinta corra sin cortes.
  return html`<div class=${"cinta" + (rev ? " rev" : "")}><div class="pista">${pills(false)}${pills(true)}</div></div>`;
}

function DelArchivoAlArtefacto() {
  return html`
    <div class="pasos rv">
      <div class="pasos-cab">
        <div><div class="eyebrow">Del archivo al artefacto</div><h3>Lo creas aquí, vive en el aula</h3></div>
        <p>Todo se genera en tu navegador y se descarga al instante. Sin subir archivos, sin esperas.</p>
      </div>
      <div class="flujo">
        <div class="paso rv" style="--d:.05s">
          <div class="demo"><div class="d-hoja">${[0, 1, 2, 3, 4].map(k => html`<i key=${k} style=${"--i:" + k + ";width:" + [100, 80, 92, 64, 86][k] + "%"}></i>`)}</div></div>
          <b>Crea en una mesa</b><small>Elige la mesa de taller y arma tu guía, imagen o actividad.</small>
        </div>
        <div class="paso rv" style="--d:.15s">
          <div class="demo"><div class="d-imp"><span class="hoja"></span><span class="cuerpo"></span><span class="luz"></span></div></div>
          <b>Descarga e imprime</b><small>Sale en PDF o imagen, lista para la impresora del colegio.</small>
        </div>
        <div class="paso rv" style="--d:.25s">
          <div class="demo"><div class="d-corte"><span>${icono("tijeras", 26)}</span></div></div>
          <b>Hazlo artefacto</b><small>Recorta, arma y llévalo al salón. Queda guardado para la próxima vez.</small>
        </div>
      </div>
    </div>`;
}

export default function Login({ sesion }) {
  const [vista, setVista] = useState("login");
  const [msg, setMsg] = useState(null); // [texto, tipo]
  const [ocupado, setOcupado] = useState(false);
  const [about, setAbout] = useState(false);
  const [f, setF] = useState({ email: "", pass: "", nombre: "", rEmail: "", rPass: "" });
  const raiz = useRef(null), tarjeta = useRef(null), vitrina = useRef(null);
  const campo = (k) => (e) => setF(prev => ({ ...prev, [k]: e.target.value }));

  // Cada vez que la sesión responde (p. ej. "pendiente"), mostramos el motivo.
  useEffect(() => {
    setOcupado(false);
    if (sesion.motivo && MOTIVOS[sesion.motivo]) setMsg(MOTIVOS[sesion.motivo]);
  }, [sesion]);

  // Aparición al hacer scroll. Sin IntersectionObserver todo queda visible.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !("IntersectionObserver" in window)) return;
    el.classList.add("anim");
    const io = new IntersectionObserver((es) => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    el.querySelectorAll(".rv").forEach(n => io.observe(n));
    return () => io.disconnect();
  }, []);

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
  const suave = () => !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const irA = (ref) => ref.current?.scrollIntoView({ behavior: suave() ? "smooth" : "auto", block: "start" });
  const irAlFormulario = (v) => {
    if (v) cambiar(v);
    tarjeta.current?.scrollIntoView({ behavior: suave() ? "smooth" : "auto", block: "center" });
    setTimeout(() => tarjeta.current?.querySelector("input")?.focus({ preventScroll: true }), 450);
  };

  return html`
    <div class="lg" ref=${raiz}>
      <div class="fondo" aria-hidden="true"><span class="aura a1"></span><span class="aura a2"></span><span class="aura a3"></span></div>

      <div class="wrap">
        <section class="hero">
          <div class="brand ent" style="--d:.05s">
            <img class="mark" src="logo-192.png" alt=""/>
            <div class="name"><b>Crea+</b><span>RES COGITANS</span></div>
          </div>
          <div class="eyebrow ent" style="--d:.12s">Creación de artefactos artesanales de aprendizaje</div>
          <h1 class="ent" style="--d:.2s">De la pantalla, <span class="hl">a tus manos</span>.</h1>
          <div class="rota ent" style="--d:.3s"><span>Para crear</span><${Rotador}/></div>
          <p class="lead ent" style="--d:.38s">
            <b>Lo digital no es el fin, sino el medio.</b> Crea rápido PDFs, imágenes y actividades que se
            convierten en artefactos artesanales: cosas presentes en el aula, que se pueden tocar.
          </p>
          <div class="mods">
            ${SALIDAS.map((m, k) => html`
              <div class="mod ent" style=${`--c:${m.color};--d:${0.46 + k * 0.08}s;--fd:${k * 0.6}s`}>
                <span class="ic">${icono(m.icono, 19)}</span>
                <div>${m.nombre}<small>${m.lema}</small></div>
              </div>`)}
          </div>
          <button class="bajar ent" style="--d:.85s" onClick=${() => irA(vitrina)}>${bajar(16)} Descubre por qué nace Crea+</button>
        </section>

        <section class="formside">
          <div class="card ent" style="--d:.25s" ref=${tarjeta}>
            ${msg && html`<div class=${"msg " + msg[1]} role=${msg[1] === "err" ? "alert" : "status"}>${msg[0]}</div>`}

            ${vista === "login" ? html`
              <form key="login" onSubmit=${entrar} novalidate>
                <div class="kicker">Tu cuenta de docente</div>
                <h2>Inicia sesión</h2>
                <p class="sub">Entra a tu taller para crear y guardar tus artefactos.</p>
                <div class="field">
                  <label for="lEmail">Correo electrónico</label>
                  <input id="lEmail" type="email" autocomplete="email" placeholder="docente@colegio.edu" value=${f.email} onInput=${campo("email")}/>
                </div>
                <div class="field">
                  <label for="lPass">Contraseña</label>
                  <input id="lPass" type="password" autocomplete="current-password" placeholder="••••••••" value=${f.pass} onInput=${campo("pass")}/>
                </div>
                <button class="primary" type="submit" disabled=${ocupado}>${ocupado ? "Entrando…" : "Entrar al taller"} ${Flecha()}</button>
                <div class="switch">¿Primera vez? <button type="button" onClick=${() => cambiar("registro")}>Crea una cuenta nueva</button></div>
              </form>
            ` : html`
              <form key="registro" onSubmit=${crear} novalidate>
                <div class="kicker">Nueva cuenta</div>
                <h2>Crear cuenta</h2>
                <p class="sub">Regístrate y un administrador aprobará tu acceso.</p>
                <div class="field">
                  <label for="rNombre">Nombre</label>
                  <input id="rNombre" type="text" autocomplete="name" placeholder="Andrea Gómez" value=${f.nombre} onInput=${campo("nombre")}/>
                </div>
                <div class="field">
                  <label for="rEmail">Correo electrónico</label>
                  <input id="rEmail" type="email" autocomplete="email" placeholder="docente@colegio.edu" value=${f.rEmail} onInput=${campo("rEmail")}/>
                </div>
                <div class="field">
                  <label for="rPass">Contraseña <span class="hint">· mínimo 6 caracteres</span></label>
                  <input id="rPass" type="password" autocomplete="new-password" placeholder="••••••••" value=${f.rPass} onInput=${campo("rPass")}/>
                </div>
                <button class="primary" type="submit" disabled=${ocupado}>${ocupado ? "Creando…" : "Crear cuenta"} ${Flecha()}</button>
                <div class="switch">¿Ya tienes cuenta? <button type="button" onClick=${() => cambiar("login")}>Inicia sesión</button></div>
              </form>
            `}
          </div>
        </section>
      </div>

      <${Cinta} items=${CINTA_A}/>
      <${Cinta} items=${CINTA_B} rev=${true}/>

      <section class="vitrina" ref=${vitrina} aria-labelledby="vTitulo">
        <div class="v-cab rv">
          <div class="eyebrow">Por qué nace Crea+</div>
          <h2 id="vTitulo">Un taller para lo que se toca</h2>
          <p>Crea+ es la cuarta plataforma de Res Cogitans: el lugar donde lo digital se convierte en material de aula.</p>
        </div>

        <div class="porque">
          ${PORQUE.map((m, k) => html`
            <article class="vm rv" style=${`--c:${m.color};--d:${k * 0.1}s`}>
              <span class="ic">${icono(m.icono, 24)}</span>
              <h3>${m.titulo}</h3>
              <span class="lema">${m.lema}</span>
              <p>${m.texto}</p>
            </article>`)}
        </div>

        <${DelArchivoAlArtefacto}/>

        <div class="v-cab rv" style="margin-top:clamp(40px,6vw,72px);margin-bottom:0;">
          <div class="eyebrow">Ecosistema Res Cogitans</div>
          <h2 style="font-size:clamp(24px,3vw,32px);">Cuatro plataformas, un mismo oficio</h2>
        </div>
        <div class="eco">
          ${ECOSISTEMA.map((p, k) => html`
            <div class=${"cm rv" + (p.yo ? " yo" : "")} style=${"--c:" + p.color + ";--d:" + k * 0.08 + "s"}>
              <span class="ic">${icono(p.icono, 20)}</span><b>${p.nombre}</b><small>${p.texto}</small>
            </div>`)}
        </div>

        <div class="cierre rv">
          <button class="primary" onClick=${() => irAlFormulario(vista === "login" ? null : "login")}>Entra a tu taller ${Flecha()}</button>
        </div>
      </section>

      <div class="credit">Creado por <b>Andersson Cortes</b> y <button type="button" onClick=${() => setAbout(true)}>Res Cogitans</button></div>
      <${AboutModal} abierto=${about} onCerrar=${() => setAbout(false)} oscuro=${true}/>
    </div>`;
}
