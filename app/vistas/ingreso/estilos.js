// estilos.js — CSS del ingreso por láminas.
//
// Color: cada lámina ocupa la pantalla con el suyo (naranja de marca, papel,
// café, amarillo, verde, cinco mundos, lila y dos mitades opuestas).
// Letras: Bricolage Grotesque en títulos, Manrope para leer.
// Medidas: dependen del ancho y del alto (--h = alto de una lámina), para que
// todo quepa en 1920 × 930, 1366 × 650 y 390 × 800.
// Se mueve solo lo de la lámina activa (.on); el resto queda en pausa.
import { css } from "../../ui.js";

css("v-ingreso", `
@property --a{syntax:"<number>";inherits:true;initial-value:0}
html.ingreso{scroll-snap-type:y mandatory;scrollbar-width:none;}
html.ingreso::-webkit-scrollbar{display:none;}
html.ingreso .rc-pie{background:#1a0d06;-webkit-backdrop-filter:none;backdrop-filter:none;}
.lg{--h:var(--alto-vista,100vh);--sale:cubic-bezier(.16,1,.3,1);--cambia:cubic-bezier(.7,0,.15,1);
  --naranja:#ff8a1f;--tinta:#2a1006;--papel:#fdf4e3;
  position:relative;font-family:'Manrope',system-ui,sans-serif;color:var(--tinta);-webkit-font-smoothing:antialiased;}
.lg *,.lg *::before,.lg *::after{box-sizing:border-box;}
.lg button{font:inherit;color:inherit;cursor:pointer;}
.lg :focus-visible{outline:3px solid currentColor;outline-offset:3px;}
.lg .marcas{position:absolute;inset:0;pointer-events:none;}
.lg .marcas i{display:block;height:var(--h);scroll-snap-align:start;scroll-snap-stop:always;}

/* Láminas: la nueva tapa a la anterior, que retrocede y se oscurece. */
.lg .lam{position:sticky;top:0;height:var(--h);overflow:hidden;background:#120904;}
.lg .lam-in{--p:0;position:absolute;inset:0;transform:scale(calc(1 - .07*var(--p)));transform-origin:50% 40%;overflow:hidden;}
.lg .lam-in::after{content:"";position:absolute;inset:0;background:#120904;opacity:calc(.6*var(--p));pointer-events:none;z-index:9;}
.lg .lam:not(.on) *,.lg .lam:not(.on) *::before,.lg .lam:not(.on) *::after{animation-play-state:paused!important;}
.lg .cuerpo{height:100%;width:min(100%,1920px);margin:0 auto;padding:clamp(66px,11vh,104px) clamp(24px,5.4vw,96px) clamp(18px,4vh,44px);}
.lg .cuerpo-ancho{height:100%;padding:clamp(66px,11vh,104px) 0 clamp(16px,3.4vh,36px);}

.lg .tit{font-family:'Bricolage Grotesque','Manrope',sans-serif;font-weight:800;font-size:clamp(30px,min(4.3vw,7.6vh),84px);line-height:1.04;letter-spacing:-.03em;margin:0;text-wrap:balance;}
.lg .pal{display:inline-block;transform-origin:0 100%;opacity:0;}
.lg .visto .pal{animation:lg-pal .8s var(--sale) both;animation-delay:calc(var(--k)*55ms + .1s);}
.lg .entra{opacity:0;}
.lg .visto .entra{animation:lg-entra .9s var(--sale) both;animation-delay:calc(var(--k,0)*90ms + .35s);}
@keyframes lg-pal{from{opacity:0;transform:translateY(.5em) rotate(9deg)}to{opacity:1;transform:none}}
@keyframes lg-entra{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}

/* Barra de arriba y puntos: toman el color de texto de la lámina. */
.lg .arriba{position:fixed;z-index:40;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;padding:clamp(10px,2vh,20px) clamp(18px,3vw,44px);pointer-events:none;color:var(--tinta);transition:color .4s;}
.lg .arriba>*{pointer-events:auto;}
.lg.oscura .arriba,.lg.oscura .puntos,.lg.mixta .arriba>.btn,.lg.mixta .puntos{color:#fff6e6;}
.lg .marca-b{display:flex;align-items:center;gap:10px;border:0;background:none;padding:0;min-height:44px;font-family:'Bricolage Grotesque','Manrope',sans-serif!important;font-weight:800!important;font-size:calc(var(--logo)*.62)!important;letter-spacing:-.03em;line-height:1!important;--logo:clamp(52px,8.4vh,76px);transform-origin:0 0;transition:transform .5s var(--sale);}
/* En la primera lámina hay espacio: el logo va todavía más grande. */
.lg.inicio .marca-b{transform:scale(1.3);}
.lg .marca-b img{width:var(--logo);height:var(--logo);border-radius:24%;}
.lg .btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:0 22px;border-radius:12px;border:2px solid transparent;font-weight:800;font-size:16px;transition:transform .2s var(--sale),background .2s,color .2s;}
.lg .btn:hover{transform:translateY(-2px);} .lg .btn:active{transform:none;}
.lg .btn:disabled{opacity:.6;transform:none;cursor:default;}
.lg .btn.oscuro{background:var(--tinta);color:#fff3df;}
.lg .btn.oscuro:hover{background:#451d0b;}
.lg .btn.fuerte{background:var(--naranja);color:var(--tinta);}
.lg .btn.fuerte:hover{background:#ffa047;}
.lg .btn.linea-b{border-color:currentColor;background:none;}
.lg .arriba .btn{border-color:currentColor;background:none;min-height:44px;font-size:15px;}
.lg.oscura .arriba .btn{background:rgba(18,9,4,.35);}
.lg .puntos{position:fixed;z-index:40;right:clamp(6px,1.1vw,18px);top:calc(var(--h)/2);transform:translateY(-50%);display:flex;flex-direction:column;color:var(--tinta);transition:color .4s;}
.lg .puntos button{width:28px;height:28px;border:0;background:none;padding:0;display:grid;place-items:center;border-radius:50%;}
.lg .puntos i{width:9px;height:9px;border-radius:9px;background:currentColor;opacity:.42;transition:height .4s var(--sale),opacity .3s;}
.lg .puntos button:hover i{opacity:.85;} .lg .puntos [aria-current] i{height:24px;opacity:1;}

/* 1 · Ingreso */
.lg .ing{height:100%;background:var(--naranja);position:relative;overflow-y:auto;overflow-x:hidden;}
.lg .ing-in{position:relative;min-height:100%;display:grid;grid-template-columns:1.2fr minmax(330px,430px);gap:clamp(28px,6vw,110px);align-items:center;}
.lg .ing .tit{font-size:clamp(42px,min(7.6vw,15vh),124px);line-height:.98;letter-spacing:-.045em;}
.lg .ing-txt p{font-size:clamp(16px,min(1.5vw,2.9vh),23px);line-height:1.4;font-weight:600;margin:clamp(14px,3vh,28px) 0 clamp(18px,4vh,38px);max-width:30em;}
.lg .btn.mas{min-height:54px;font-size:18px;padding:0 26px;}
.lg .hoja-f{background:var(--papel);border-radius:4px 34px 4px 4px;padding:clamp(20px,3.6vh,36px) clamp(20px,2.2vw,34px);position:relative;box-shadow:0 26px 50px -22px rgba(90,34,0,.6);
  clip-path:polygon(0 0,calc(100% - 46px) 0,100% 46px,100% 100%,0 100%);border-radius:4px;}
.lg .hoja-f::before{content:"";position:absolute;right:0;top:0;width:46px;height:46px;background:linear-gradient(45deg,#e6cfa6 50%,transparent 50.5%);}
.lg .hoja-f h2{font-family:'Bricolage Grotesque','Manrope',sans-serif;font-weight:800;letter-spacing:-.03em;font-size:clamp(25px,4vh,34px);margin:0 0 clamp(12px,2.4vh,22px);line-height:1.05;}
.lg .campo{margin-bottom:clamp(10px,1.9vh,17px);}
.lg .campo label{display:block;font-weight:700;font-size:14.5px;margin-bottom:5px;}
.lg .campo small{font-weight:500;font-size:13.5px;color:#6d4a35;}
.lg .campo input{width:100%;height:48px;padding:0 14px;border:2px solid #b98f69;border-radius:9px;background:#fff;color:var(--tinta);font:600 16px 'Manrope',sans-serif;}
.lg .campo input::placeholder{color:#7d6353;font-weight:500;}
.lg .campo input:focus{outline:3px solid #ffb469;outline-offset:0;border-color:#8a3f06;}
.lg .hoja-f .btn{width:100%;min-height:50px;font-size:17px;margin-top:4px;}
.lg .cambia{margin:clamp(10px,2vh,18px) 0 0;font-size:15px;text-align:center;}
.lg .cambia button{border:0;background:none;padding:8px 4px;font-weight:800;text-decoration:underline;text-underline-offset:3px;}
.lg .aviso{border-radius:9px;padding:10px 13px;font-size:14.5px;line-height:1.4;font-weight:600;margin-bottom:14px;}
.lg .aviso.err{background:#ffdcd2;color:#7d1606;} .lg .aviso.info{background:#d9f0d5;color:#17431a;}

/* 2 · Razón */
.lg .l-razon .lam-in{background:var(--papel);}
.lg .razon{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:clamp(20px,4.6vh,46px);}
.lg .razon .tit{font-size:clamp(40px,min(6.6vw,13.4vh),116px);max-width:11.5em;line-height:1;}
.lg .razon p{font-size:clamp(17px,min(1.65vw,3.2vh),25px);line-height:1.45;max-width:35em;margin:0;color:#54301b;font-weight:500;}

/* Cuaderno pop */
.lg .pop{container-type:inline-size;width:100%;aspect-ratio:100/54;position:relative;transition:--a 1.5s var(--cambia);}
.lg .pop.directo{transition:none;}
.lg .pop-mesa{position:absolute;left:50%;bottom:4cqw;width:0;height:40cqw;transform-origin:50% 100%;transform:perspective(130cqw) rotateX(60deg);transform-style:preserve-3d;}
.lg .pop-hoja{position:absolute;bottom:0;width:36cqw;height:40cqw;transform-style:preserve-3d;border-radius:.4cqw;box-shadow:inset 0 0 0 .25cqw rgba(40,20,5,.2);}
.lg .pop-hoja.der{left:0;} .lg .pop-hoja.izq{right:0;backface-visibility:hidden;}
.lg .pop-gira{position:absolute;inset:0;transform-style:preserve-3d;transform-origin:0 100%;transform:rotateY(calc(180deg*(1 - min(1,var(--a)/.6))));}
.lg .pop-tapa{position:absolute;right:0;bottom:0;width:36cqw;height:40cqw;border-radius:.4cqw;background:#c0392b;transform:translateZ(-.5cqw) rotateY(180deg);backface-visibility:hidden;display:grid;place-items:center;color:#fff;font-size:4.4cqw;}
.lg .pop-tapa b{background:#fff7e6;color:#3a1408;padding:.5em 1em;border-radius:.2em;} .lg .pop-tapa i{position:absolute;left:3cqw;top:0;bottom:0;width:1.4cqw;background:#8e261b;}
.lg .pop-marco{position:absolute;left:18%;right:18%;bottom:1.6cqw;height:4.4cqw;background:#fff;border:.5cqw solid;}
.lg .pop-capa{position:absolute;overflow:hidden;opacity:clamp(0,(var(--a) - .12)*20,1);transform-origin:50% 100%;transform:translateZ(.08cqw) rotateX(calc(-90deg*clamp(0,(var(--a) - .56 - var(--r))/.28,1)));}
.lg .pop-capa img{display:block;max-width:none;}
.lg .der>.pop-capa{left:0;} .lg .der>.pop-capa img{margin-left:-100%;} .lg .izq>.pop-capa{right:0;}

/* 3 · Demostración */
.lg .l-demo .lam-in{background:#28140b;color:#fff3df;}
.lg .demo{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(8px,2vh,22px);justify-items:center;}
.lg .demo .tit{text-align:center;}
.lg .demo-esc{position:relative;width:min(100%,calc((var(--h) - 270px)*1.8),1050px);height:100%;}
.lg .obj{position:absolute;left:50%;top:50%;width:100%;transform:translate(-50%,-50%);display:grid;place-items:center;container-type:inline-size;transition:transform .75s var(--cambia),opacity .75s var(--cambia);}
.lg .obj.lejos{opacity:0!important;} .lg .obj.antes{transform:translate(-104%,-50%) scale(.42);opacity:.35;} .lg .obj.despues{transform:translate(4%,-50%) scale(.42);opacity:.35;}
.lg .compu{width:86cqw;aspect-ratio:16/8.8;background:#f7efe3;border:1.1cqw solid #120904;border-radius:2cqw;overflow:hidden;display:flex;flex-direction:column;color:var(--tinta);box-shadow:0 3cqw 5cqw -2cqw #000;}
.lg .compu-barra{display:flex;align-items:center;gap:1.2cqw;background:#3a1c0e;color:#fff3df;padding:.9cqw 1.6cqw;font-size:2cqw;} .lg .compu-barra img{width:3cqw;border-radius:.7cqw;} .lg .compu-barra span{margin-left:auto;background:var(--naranja);color:var(--tinta);font-weight:800;padding:.5cqw 1.4cqw;border-radius:.8cqw;font-size:1.7cqw;}
.lg .compu-in{flex:1;display:grid;grid-template-columns:24cqw 1fr;min-height:0;}
.lg .compu ul{list-style:none;margin:0;padding:1.6cqw;display:grid;gap:1.1cqw;align-content:start;background:#fffaf0;font-weight:700;font-size:1.75cqw;}
.lg .compu li{display:flex;align-items:center;gap:1.2cqw;background:#f5e4c7;border-radius:.8cqw;padding:.8cqw 1.1cqw;animation:lg-entra .6s var(--sale) both;animation-delay:calc(var(--k)*.4s + .3s);} .lg .compu li img{width:5cqw;height:3.6cqw;object-fit:contain;}
.lg .compu-lienzo{position:relative;overflow:hidden;background:#dcebf2;}
.lg .compu-lienzo .suelo{position:absolute;left:0;right:0;bottom:0;height:15cqw;background:#f3dc98;}
.lg .cae{position:absolute;left:50%;transform:translateX(-50%);animation:lg-cae .7s var(--sale) both;animation-delay:calc(var(--k)*.4s + .4s);} .lg .cae:nth-of-type(2){left:70%;} .lg .cae:nth-of-type(3){left:23%;}
.lg .papel{position:relative;height:50cqw;aspect-ratio:.773;background:#fff;box-shadow:0 2cqw 4cqw -1cqw #000;}
.lg .papel small{position:absolute;left:0;right:0;bottom:1cqw;text-align:center;font-size:1.1cqw;color:#6d4a35;}
.lg .rec{position:absolute;animation:lg-imprime .8s var(--sale) both;animation-delay:calc(var(--k)*.25s + .3s);} .lg .r0{width:82%;left:9%;top:5%;} .lg .r1{width:62%;left:4%;top:59%;} .lg .r2{width:20%;right:7%;top:56%;}
.lg .tijera{position:absolute;color:#28140b;left:0;top:0;offset-path:path("M0 0");animation:lg-tijera 2.6s .9s cubic-bezier(.45,0,.4,1) both;} .lg .tijera svg{width:5.4cqw;height:5.4cqw;stroke-width:2.4;}
@keyframes lg-tijera{0%{left:4%;top:50%;transform:rotate(-100deg)}48%{left:44%;top:2%;transform:rotate(-58deg)}52%{left:46%;top:2%;transform:rotate(58deg)}100%{left:88%;top:46%;transform:rotate(58deg)}}
@keyframes lg-cae{from{opacity:0;transform:translate(-50%,-9cqw)}to{opacity:1;transform:translate(-50%,0)}}
@keyframes lg-imprime{from{opacity:0;transform:translateY(-3cqw)}to{opacity:1;transform:none}}
.lg .demo-pie{width:min(100%,980px);display:grid;gap:clamp(6px,1.4vh,14px);justify-items:center;}
.lg .pasos{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(10px,2vw,30px);width:100%;}
.lg .pasos button{position:relative;display:flex;flex-direction:column;justify-content:flex-start;border:0;background:none;text-align:left;padding:12px 0 4px;opacity:.66;transition:opacity .3s;min-height:44px;} .lg .pasos button[aria-pressed=true]{opacity:1;}
.lg .pasos b{display:block;font-size:clamp(16px,1.5vw,21px);} .lg .pasos span{font-size:clamp(14px,1.1vw,16px);line-height:1.35;color:#f0d9bd;}
.lg .linea{position:absolute;left:0;right:0;top:0;height:4px;border-radius:4px;background:currentColor;opacity:1;overflow:hidden;background:color-mix(in srgb,currentColor 28%,transparent);}
.lg .linea::before{content:"";position:absolute;inset:0;background:var(--c,#ffb84d);transform:scaleX(0);transform-origin:0 50%;}
.lg [aria-pressed=true]>.linea::before{transform:none;} .lg .linea.corre::before{animation:lg-corre var(--t) linear both;}
@keyframes lg-corre{from{transform:scaleX(0)}to{transform:none}}
.lg .abre{display:flex;align-items:center;gap:14px;font-weight:700;font-size:15px;transition:opacity .3s;min-height:32px;} .lg .abre.oculto{opacity:0;visibility:hidden;}
.lg input[type=range]{accent-color:#ffb84d;width:min(38vw,260px);height:28px;cursor:pointer;}

/* 4 · Salón */
.lg .l-salon .lam-in{background:#ffd968;}
.lg .salon{height:100%;position:relative;} .lg .piso{position:absolute;left:0;right:0;bottom:0;height:21%;background:#f3b63f;}
.lg .salon-dib{position:absolute;right:clamp(20px,3.4vw,70px);bottom:0;height:min(88%,64vw*.72);width:min(60%,1120px);}
.lg .salon-txt{position:relative;display:flex;flex-direction:column;justify-content:center;gap:clamp(16px,3.6vh,40px);pointer-events:none;}
.lg .salon-txt>*{width:min(36%,540px);}
.lg .salon ul{list-style:none;margin:0;padding:0;display:grid;gap:clamp(10px,2.1vh,22px);}
.lg .salon li b{display:block;font-size:clamp(17px,min(1.45vw,3vh),23px);line-height:1.2;} .lg .salon li span{font-size:clamp(15px,min(1.15vw,2.5vh),18px);line-height:1.4;color:#4c270d;font-weight:500;}
.lg .s-hoja{transform:translateY(-64px);clip-path:inset(0);} .lg .visto .s-hoja{animation:lg-sale 1.6s .7s var(--cambia) both;}
@keyframes lg-sale{from{transform:translateY(-70px)}to{transform:none}}
.lg .visto .s-corta{animation:lg-corta 1.5s .9s var(--cambia) both;} @keyframes lg-corta{from{transform:translate(-70px,14px)}to{transform:none}}

/* 5 · Catálogo */
.lg .l-cat .lam-in{background:#0c2b20;color:#f2f8ea;}
.lg .catalogo{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(12px,2.6vh,30px);}
.lg .catalogo .tit,.lg .explica{padding:0 clamp(24px,5.4vw,96px);}
.lg .cintas{display:flex;flex-direction:column;justify-content:space-evenly;min-height:0;}
.lg .cinta{display:grid;grid-template-columns:calc(clamp(24px,5.4vw,96px) + clamp(212px,14.5vw,272px)) minmax(0,1fr);align-items:center;padding-right:clamp(40px,3.6vw,64px);}
.lg .cinta-nom{display:flex;align-items:center;gap:10px;padding-left:clamp(24px,5.4vw,96px);color:var(--c);font-size:clamp(14px,1.05vw,17px);white-space:nowrap;} .lg .cinta-nom svg{flex:none;} .lg .cinta-nom span{font-weight:800;opacity:.85;}
.lg .cinta-in{overflow:hidden;padding:4px 0;-webkit-mask:linear-gradient(90deg,transparent,#000 3%,#000 97%,transparent);mask:linear-gradient(90deg,transparent,#000 3%,#000 97%,transparent);scrollbar-width:none;}
.lg .pista{display:flex;width:max-content;animation:lg-cinta var(--dur) linear infinite;} .lg .pista.rev{animation-direction:reverse;}
.lg .tramo{display:flex;gap:10px;padding-right:10px;}
.lg .cinta-in:hover .pista,.lg .cinta-in.quieta .pista{animation-play-state:paused!important;} .lg .cinta-in.manual{overflow-x:auto;} .lg .cinta-in.manual .pista{animation:none;}
@keyframes lg-cinta{to{transform:translateX(-50%)}}
.lg .ficha{border:0;background:color-mix(in srgb,var(--c) 15%,#0c2b20);color:#f7fbf0;min-height:clamp(44px,6.2vh,58px);padding:0 clamp(16px,1.5vw,26px);font-weight:700;font-size:clamp(15px,min(1.25vw,2.6vh),20px);white-space:nowrap;border-radius:4px;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%);transition:background .2s,color .2s;}
.lg .ficha:hover{background:color-mix(in srgb,var(--c) 34%,#0c2b20);} .lg .ficha[aria-pressed=true]{background:var(--c);color:#14200f;} .lg .ficha:focus-visible{outline-offset:-4px;}
.lg .explica{display:flex;align-items:center;gap:clamp(16px,2.4vw,38px);height:clamp(118px,21vh,196px);position:relative;}
.lg .explica-img{height:100%;aspect-ratio:1.45;flex:none;display:grid;place-items:center;color:var(--c);animation:lg-gira .5s var(--sale) both;} .lg .explica-img img{max-width:100%;max-height:100%;position:absolute;} .lg .explica-img{position:relative;}
.lg .explica-txt{animation:lg-entra .5s var(--sale) both;max-width:38em;} .lg .explica h3{font-family:'Bricolage Grotesque','Manrope',sans-serif;font-weight:800;letter-spacing:-.02em;font-size:clamp(22px,min(2.2vw,4.4vh),38px);margin:0;line-height:1.1;color:var(--c);}
.lg .explica p{margin:6px 0 4px;font-size:clamp(15px,min(1.2vw,2.6vh),19px);line-height:1.4;} .lg .explica span{font-size:14px;color:#bdd3c1;font-weight:600;} .lg .explica>small{margin-left:auto;font-size:14.5px;color:#bdd3c1;max-width:9em;text-align:right;padding-right:16px;}
@keyframes lg-gira{from{opacity:0;transform:rotate(-7deg) scale(.86)}to{opacity:1;transform:none}}

/* 6 · Función estrella */
.lg .l-est .lam-in{color:#fff7ea;} .lg .estrella{height:100%;transition:background .75s var(--cambia);}
.lg .estrella-in{display:grid;grid-template-columns:minmax(0,.72fr) minmax(0,1.6fr);grid-template-rows:minmax(0,1fr) auto;gap:clamp(12px,2.6vh,30px) clamp(24px,3.4vw,64px);align-items:center;}
.lg .estrella .tit{color:var(--c);} .lg .estrella p{font-size:clamp(16px,min(1.35vw,2.8vh),21px);line-height:1.45;margin:clamp(12px,2.6vh,26px) 0 0;max-width:26em;}
.lg .estrella-esc{position:relative;container-type:inline-size;width:min(100%,calc((var(--h) - 190px)*1.62));aspect-ratio:1.62;justify-self:center;animation:lg-mundo .75s var(--cambia) both;}
@keyframes lg-mundo{from{opacity:0;transform:translateX(7%) scale(.94)}to{opacity:1;transform:none}}
.lg .escena{position:absolute;inset:0;transition:filter .5s;} .lg .estrella-esc.fin .escena{filter:brightness(.86);}
.lg .escena>.izq{position:absolute;left:0;top:0;width:70%;height:100%;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;}
.lg .escena>.izq:has(.lienzo){width:66%;} .lg .escena>.izq>.pop{width:118%;margin:0 -9%;} .lg .escena>.izq:has(.mur){width:67%;}
.lg .lienzo{display:block;width:100%;height:100%;}
.lg .nota{position:absolute;right:0;top:50%;width:29%;background:#fffdf6;color:var(--tinta);padding:2.4cqw 2.2cqw;border-radius:.4cqw;border-top:1cqw solid var(--c);opacity:0;transform:translate(14%,-50%) rotate(5deg);transition:none;box-shadow:0 2cqw 4cqw -1.4cqw rgba(0,0,0,.7);}
.lg .fin .nota{opacity:1;transform:translate(0,-50%) rotate(-1.2deg);transition:transform .8s var(--sale),opacity .4s;}
.lg .nota b{font-size:max(12px,1.75cqw);color:#7a3a12;display:block;line-height:1.25;} .lg .nota strong{font-family:'Bricolage Grotesque','Manrope',sans-serif;font-weight:800;font-size:max(15px,2.9cqw);line-height:1.08;letter-spacing:-.02em;display:block;margin:.9cqw 0 1.4cqw;}
.lg .nota i{display:block;border-bottom:1.5px solid #cbb79c;height:2.5cqw;} .lg .nota span{display:block;margin-top:1.5cqw;font-size:max(12px,1.7cqw);line-height:1.35;color:#54301b;}
.lg .tabs-fila{grid-column:1/-1;display:flex;align-items:center;gap:14px;min-width:0;} .lg .pausa{flex:none;width:48px;height:48px;border-radius:50%;border:0;background:var(--c);color:var(--f);display:grid;place-items:center;transition:background .5s;}
.lg .tabs{position:relative;display:flex;gap:8px;flex:1;min-width:0;} .lg .tabs button{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:9px;min-height:52px;border:0;background:none;padding:6px 12px 0;font-weight:700;font-size:clamp(14.5px,1.12vw,18px);white-space:nowrap;opacity:.75;transition:opacity .3s,color .3s;}
.lg .tabs button:hover{opacity:1;} .lg .tabs button[aria-pressed=true]{opacity:1;color:var(--c);}
.lg .gira{height:min(100%,66cqw);width:100%;overflow:visible;} .lg .gajo{transform:rotate(var(--g));animation:lg-abanico 1.5s .1s var(--cambia) both;} .lg .ano{font:800 13px 'Bricolage Grotesque','Manrope',sans-serif;fill:#2a1006;} .lg .hecho{font:700 5.9px 'Manrope',sans-serif;fill:#54301b;}
@keyframes lg-abanico{from{transform:rotate(0)}to{transform:rotate(var(--g))}}
.lg .hoja-comic{position:relative;height:96%;box-shadow:0 2cqw 5cqw -1cqw #000;} .lg .hoja-comic>img:first-child{width:100%;height:100%;display:block;}
.lg .pega{position:absolute;transform:rotate(var(--g));animation:lg-pega .55s var(--sale) both;animation-delay:calc(var(--k)*.24s + .35s);} @keyframes lg-pega{from{opacity:0;transform:translate(30cqw,-12cqw) rotate(50deg) scale(1.5)}to{opacity:1;transform:rotate(var(--g))}}

/* Mural de hojas */
.lg .mur{display:grid;width:100%;} .lg .mur span{position:relative;background-color:#fff;transform:translate(var(--dx),var(--dy)) rotate(var(--g));box-shadow:0 6px 16px -6px rgba(0,0,0,.6);transition:transform 1.1s var(--cambia),box-shadow .6s;transition-delay:calc(var(--o)*28ms);}
.lg .mur.junto span{transform:none;box-shadow:inset 0 0 0 .5px rgba(60,30,10,.22);}
.lg .mur.junto .marca{transform:scale(1.07) rotate(-1.5deg);z-index:2;box-shadow:0 0 0 3px var(--c),0 14px 26px -8px #000;transition-delay:0s;transition-duration:.5s;}

/* 7 · Herramientas */
.lg .l-herr .lam-in{background:#e6daf7;color:#24123f;}
.lg .herr{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);gap:clamp(26px,4.4vw,80px);align-items:center;}
.lg .ventana{container-type:inline-size;width:min(100%,calc((var(--h) - 130px)*1.36));justify-self:center;border-radius:12px;overflow:hidden;background:#fffaf0;box-shadow:0 30px 60px -30px #24123f;border:1px solid #24123f;}
.lg .ventana-barra{display:flex;align-items:center;gap:10px;background:#24123f;color:#f5ecff;padding:9px 14px;font-size:14.5px;} .lg .ventana-barra img{width:24px;border-radius:6px;}
.lg .ventana-in{position:relative;aspect-ratio:1.6;overflow:hidden;} .lg .ventana-in>div{position:absolute;inset:0;animation:lg-aparece .4s both;} @keyframes lg-aparece{from{opacity:0}}
.lg .herr-lista{position:relative;display:grid;margin-top:clamp(12px,2.8vh,34px);} .lg .herr-lista button{position:relative;text-align:left;border:0;background:none;padding:clamp(8px,1.7vh,16px) 0;min-height:44px;}
.lg .herr-lista b{font-size:clamp(17px,min(1.5vw,3.1vh),24px);display:block;line-height:1.2;opacity:.76;transition:opacity .3s;} .lg .herr-lista span{display:block;font-size:clamp(15px,min(1.15vw,2.5vh),18px);line-height:1.4;font-weight:500;max-height:0;opacity:0;overflow:hidden;transition:max-height .5s var(--sale),opacity .4s;}
.lg .herr-lista [aria-pressed=true] b{opacity:1;color:#6a28b8;} .lg .herr-lista [aria-pressed=true] span{max-height:4.4em;opacity:1;padding-top:3px;} .lg .herr-lista .linea{--c:#6a28b8;top:auto;bottom:0;height:3px;} .lg .herr-linea{display:none;}
.lg .h-varita{background:repeating-conic-gradient(#efe4d2 0 25%,#fffaf0 0 50%) 0 0/28px 28px;} .lg .h-varita img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;} .lg .ventana .h-foto{z-index:1;animation:lg-borra .7s 1.7s var(--cambia) both;}
@keyframes lg-borra{to{opacity:0;visibility:hidden}} .lg .h-cursor{position:absolute;z-index:3;left:22%;top:40%;color:#24123f;animation:lg-toca 1.7s var(--sale) both;} .lg .h-cursor svg{stroke-width:2.6;}
.lg .h-cursor::after{content:"";position:absolute;left:-10px;top:26px;width:40px;height:40px;border-radius:50%;border:4px solid #6a28b8;animation:lg-onda .7s 1.45s ease-out both;} @keyframes lg-toca{from{transform:translate(46cqw,30cqw)}65%,to{transform:none}} @keyframes lg-onda{from{opacity:1;transform:scale(.2)}to{opacity:0;transform:scale(2.2)}}
.lg .h-estilos figure{margin:0;position:absolute;inset:0;background:#fffaf0;} .lg .h-estilos figure:not(:first-child){animation:lg-cortina .75s var(--cambia) both;animation-delay:calc(var(--k)*1.35s);} .lg .h-estilos img{width:100%;height:100%;object-fit:cover;} .lg .h-estilos figcaption{position:absolute;left:0;bottom:0;background:#24123f;color:#fff;font-weight:700;padding:9px 16px;font-size:max(15px,2.6cqw);} @keyframes lg-cortina{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0)}}
.lg .h-3d{padding:4% 4% 11%;} .lg .h-riel{position:absolute;left:14%;right:14%;bottom:6%;height:8px;border-radius:8px;background:#dccbb0;} .lg .h-riel i{position:absolute;left:0;top:-9px;width:26px;height:26px;border-radius:50%;background:#6a28b8;animation:lg-riel 2.2s .3s linear both;} @keyframes lg-riel{to{left:calc(100% - 26px)}}
.lg .h-tam{padding:2% 4% 13%;} .lg .h-tam ol{list-style:none;margin:0;padding:0 3%;position:absolute;left:0;right:0;bottom:4%;display:flex;justify-content:space-between;} .lg .h-tam li{font-weight:800;font-size:max(13px,2.4cqw);padding:4px 10px;border-radius:6px;color:#24123f;animation:lg-talla 1.1s both;} .lg .h-tam li:nth-child(1){animation-duration:.95s;} .lg .h-tam li:nth-child(2){animation-delay:.95s;} .lg .h-tam li:nth-child(3){animation-delay:2.05s;} .lg .h-tam li:nth-child(4){animation:lg-tallaf .3s 3.15s both;}
@keyframes lg-talla{0%,99%{background:#6a28b8;color:#fff}} @keyframes lg-tallaf{to{background:#6a28b8;color:#fff}}
.lg .h-nombres{display:grid;place-items:center;padding:3%;} .lg .h-nombres .mur{width:94%;} .lg .h-nombres b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#6a28b8;color:#fff;font-size:max(12px,2.3cqw);padding:.35em .7em;border-radius:5px;white-space:nowrap;animation:lg-nombre .5s var(--sale) both;} ${[1, 2, 3, 4, 5, 6, 7, 8].map(k => `.lg .h-nombres span:nth-child(${k}) b{animation-delay:${0.2 + k * 0.28}s}`).join(" ")} @keyframes lg-nombre{from{opacity:0;transform:translate(-50%,40%) scale(.7)}to{opacity:1;transform:translate(-50%,-50%)}}

/* 8 · Cierre */
.lg .cierre{height:100%;position:relative;} .lg .mitades{display:flex;height:100%;} .lg .mitad{position:relative;flex:1 1 0;min-width:0;transition:flex-grow .75s var(--cambia);display:flex;flex-direction:column;justify-content:center;padding:clamp(60px,10vh,96px) clamp(20px,3.6vw,64px) clamp(84px,15vh,130px);overflow:hidden;cursor:default;}
.lg .mitad.mira{flex-grow:1.7;} .lg .uno{background:#ffb52e;color:var(--tinta);} .lg .todos{background:#24114a;color:#fbf3ff;padding-right:clamp(44px,5vw,92px);}
.lg .mitad-dib{flex:1;min-height:0;display:grid;place-items:center;container-type:size;} .lg .mitad-dib .mur{width:min(100cqw,calc(100cqh*var(--asp,1.9)));} .lg .mitad-dib .lienzo{position:absolute;inset:0;}
.lg .uno .mitad-dib{position:relative;} .lg .mitad-txt{padding-top:clamp(12px,3vh,32px);min-height:clamp(140px,25vh,230px);} .lg .mitad .tit{font-size:clamp(28px,min(3.3vw,6.4vh),62px);} .lg .mitad p{margin:clamp(8px,1.6vh,14px) 0 0;font-size:clamp(16px,min(1.35vw,2.8vh),21px);line-height:1.4;max-width:30em;font-weight:500;}
.lg .cierre-pie{position:absolute;left:50%;bottom:clamp(18px,4vh,40px);transform:translateX(-50%);display:flex;gap:10px;background:#fdf4e3;padding:9px;border-radius:18px;box-shadow:0 16px 34px -14px rgba(0,0,0,.6);} .lg .cierre-pie .btn{min-height:50px;white-space:nowrap;}

/* Portátil bajito: primero se van las descripciones secundarias. */
@media (max-height:700px) and (min-width:861px){
  .lg .pasos span{display:none;} .lg .demo-esc{width:min(100%,calc((var(--h) - 222px)*1.8));}
  .lg .campo input{height:44px;} .lg .hoja-f .btn{min-height:46px;}
}
/* Celular: una columna, la escena arriba y el texto debajo; paso más libre. */
@media (max-width:860px){
  html.ingreso{scroll-snap-type:y proximity;}
  .lg{--h:calc(100vh - 44px - env(safe-area-inset-bottom,0px));}
  @supports (height:100svh){.lg{--h:calc(100svh - 44px - env(safe-area-inset-bottom,0px));}}
  .lg .marcas i{scroll-snap-stop:normal;}
  .lg .marca-b{--logo:50px;} .lg.inicio .marca-b{transform:scale(1.14);}
  .lg .cuerpo{padding:74px 26px 18px 22px;} .lg .cuerpo-ancho{padding:74px 0 14px;}
  .lg .puntos{right:0;} .lg .puntos button{width:22px;height:26px;} .lg .puntos i{width:6px;height:6px;} .lg .puntos [aria-current] i{height:18px;}
  .lg .ing-in{grid-template-columns:1fr;align-content:center;gap:clamp(14px,3vh,28px);max-width:520px;} .lg .ing .tit{font-size:clamp(36px,min(12.4vw,7.6vh),64px);} .lg .ing-txt{display:contents;} .lg .ing-txt p{display:none;} .lg .btn.mas{order:3;justify-self:center;} .lg .ing-in.reg .tit,.lg .ing-in.reg .mas{display:none;}
  .lg .razon .tit{font-size:clamp(38px,12vw,64px);} .lg .razon p{font-size:clamp(16px,4.6vw,20px);}
  .lg .demo-esc{width:100%;} .lg .demo{align-content:center;grid-template-rows:auto minmax(0,1fr) auto;} .lg .obj:not(.centro){opacity:0;} .lg .obj .compu{width:100cqw;aspect-ratio:16/10.5;} .lg .obj .papel{height:88cqw;} .lg .obj .pop{width:116%;} .lg .tijera svg{width:9cqw;height:9cqw;}
  .lg .pasos{gap:12px;} .lg .pasos b{font-size:15.5px;} .lg .pasos span{display:block;font-size:13.5px;} .lg .abre{font-size:14px;} .lg input[type=range]{width:36vw;height:44px;}
  .lg .salon-dib{left:0;right:0;top:62px;bottom:auto;width:100%;height:auto;aspect-ratio:1000/720;} .lg .piso{height:auto;top:calc(62px + 58vw);} .lg .salon-txt{justify-content:flex-start;padding-top:calc(62px + 72vw + 14px);gap:14px;} .lg .salon-txt>*{width:100%;} .lg .salon ul{grid-template-columns:1fr 1fr;gap:14px 18px;} .lg .salon li b{font-size:16px;} .lg .salon li span{font-size:14.5px;}
  .lg.mixta .arriba>.btn{color:var(--tinta);} .lg.mixta .puntos{color:var(--tinta);background:var(--papel);border-radius:12px 0 0 12px;}
  .lg .cinta{display:block;padding-right:0;} .lg .cinta-nom{padding-left:22px;font-size:14px;} .lg .catalogo .tit,.lg .explica{padding:0 22px;} .lg .ficha{min-height:44px;} .lg .explica{height:148px;gap:14px;} .lg .explica>small{display:none;} .lg .explica-img{width:34%;aspect-ratio:auto;} .lg .explica p{font-size:15px;line-height:1.35;} .lg .explica h3{font-size:21px;}
  .lg .estrella-in{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;gap:12px;} .lg .estrella-esc{grid-row:1;width:100%;aspect-ratio:.94;max-height:calc(var(--h) - 330px);} .lg .estrella-txt{align-self:start;min-height:160px;} .lg .estrella p{font-size:16px;margin-top:10px;}
  .lg .escena>.izq,.lg .escena>.izq:has(.mur),.lg .escena>.izq:has(.lienzo){width:100%;height:64%;} .lg .escena .pop{width:112%;margin-left:-6%;} .lg .hoja-comic{height:100%;}
  .lg .nota{width:70%;right:0;top:auto;bottom:0;padding:12px 16px;transform:translate(0,30%) rotate(4deg);} .lg .fin .nota{transform:rotate(-1deg);} .lg .nota i{display:none;} .lg .nota strong{font-size:20px;margin:3px 0;} .lg .nota span{font-size:13.5px;margin-top:2px;} .lg .nota b{font-size:13.5px;}
  .lg .tabs{overflow-x:auto;scrollbar-width:none;} .lg .tabs button{flex:none;padding:6px 10px 0;}
  .lg .herr{grid-template-columns:minmax(0,1fr);align-content:center;gap:20px;} .lg .herr-lista{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-top:14px;} .lg .herr-lista button{flex:none;padding:10px 12px;} .lg .herr-lista b{font-size:16px;white-space:nowrap;} .lg .herr-lista span{display:none;} .lg .herr-linea{display:block;font-size:17px;line-height:1.4;margin:14px 0 0;min-height:4.2em;font-weight:500;}
  .lg .mitades{flex-direction:column;} .lg .mitad{padding:14px 26px 12px;} .lg .uno{padding-top:62px;} .lg .todos{padding-bottom:88px;} .lg .mitad-txt{min-height:0;padding-top:8px;} .lg .mitad .tit{font-size:26px;} .lg .mitad p{font-size:15px;margin-top:4px;} .lg .mitad.mira{flex-grow:1.35;}
  .lg .cierre-pie{bottom:12px;} .lg .cierre-pie .btn{padding:0 16px;font-size:15px;min-height:46px;}
}
/* Menos movimiento: todo aparece resuelto y nada se repite. */
@media (prefers-reduced-motion:reduce){
  .lg *,.lg *::before,.lg *::after{animation-duration:.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;}
  .lg .pal,.lg .entra{opacity:1!important;} .lg .pista{animation:none!important;} .lg .cinta-in{overflow-x:auto;} .lg .lam-in{transform:none;}
  .lg .linea.corre::before{animation:none!important;}
}
`);
