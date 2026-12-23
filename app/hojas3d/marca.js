// marca.js — pie de página de todo lo que se imprime en la mesa Artefactos en 3D:
// logo de Res Cogitans (pequeño), autoría y licencia. Va en la franja del
// margen inferior, así nunca tapa piezas ni instrucciones.

const LOGO = new Image();
/** Se cumple cuando el logo está listo para dibujarse (o si no se pudo cargar). */
export const marcaLista = new Promise((ok) => { LOGO.onload = ok; LOGO.onerror = ok; });
LOGO.src = new URL("../../logo-res-cogitas.png", import.meta.url).href;

export const AUTORIA = "Mg. Andersson Cortes · Res Cogitans";
export const LICENCIA = "Licencia CC BY-NC-ND 4.0 · Uso educativo, sin fines comerciales ni obras derivadas";

/**
 * Dibuja el pie en un lienzo de hoja (k px por cm), centrado a ~0,6 cm del
 * borde inferior. Si no cabe en el ancho útil, se achica entero (nunca se corta).
 */
export function pieMarca(ctx, k, hoja) {
  const y = hoja.h - 0.6, ancho = hoja.w - 2;
  const t1 = AUTORIA, t2 = LICENCIA;
  const f1 = (s) => "700 " + (0.19 * s * k).toFixed(2) + "px Manrope, Arial, sans-serif";
  const f2 = (s) => "500 " + (0.17 * s * k).toFixed(2) + "px Manrope, Arial, sans-serif";
  const medir = (s) => {
    const alto = 0.36 * s, sep = 0.25 * s;
    const lw = LOGO.complete && LOGO.naturalWidth ? alto * LOGO.naturalWidth / LOGO.naturalHeight : 0;
    ctx.font = f1(s); const w1 = ctx.measureText(t1).width / k;
    ctx.font = f2(s); const w2 = ctx.measureText(t2).width / k;
    return { alto, sep, lw, w1, total: lw + (lw ? sep : 0) + w1 + sep + w2 };
  };
  ctx.save();
  let s = 1, m = medir(1);
  if (m.total > ancho) { s = ancho / m.total; m = medir(s); }
  let x = (hoja.w - m.total) / 2;
  ctx.globalAlpha = 0.85;
  if (m.lw) { ctx.drawImage(LOGO, x * k, (y - m.alto / 2) * k, m.lw * k, m.alto * k); x += m.lw + m.sep; }
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.fillStyle = "#4a3a2e"; ctx.font = f1(s);
  ctx.fillText(t1, x * k, y * k); x += m.w1 + m.sep;
  ctx.fillStyle = "#7a6656"; ctx.font = f2(s);
  ctx.fillText(t2, x * k, y * k);
  ctx.restore();
}