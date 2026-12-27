// step-partes.js — divide un STEP de muchas piezas en varios STEP pequeños y completos.
//
// OpenCascade lee todo de un golpe y en un solo núcleo: una maqueta de miles de piezas tarda
// minutos. Aquí no se interpreta la geometría: cada parte lleva unas piezas y todo lo que
// ellas nombran (#123), más el armazón del ensamble, así cada una queda en su sitio y con su
// color. Si las piezas no se pueden separar, devuelve null y el archivo se lee entero.
// Lo carga cad.worker.js con importScripts (por eso no lleva export).

const SOLIDO = /^(MANIFOLD_SOLID_BREP|BREP_WITH_VOIDS|FACETED_BREP|SHELL_BASED_SURFACE_MODEL|GEOMETRIC_CURVE_SET|GEOMETRIC_SET)$/;
const RAIZ = /^(SHAPE_DEFINITION_REPRESENTATION|CONTEXT_DEPENDENT_SHAPE_REPRESENTATION|SHAPE_REPRESENTATION_RELATIONSHIP)$/;
const ESTILOS = "MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION";

/** STEP (texto) → lista de STEP (textos), o null. tamano: caracteres aproximados por parte. */
function dividirSTEP(texto, tamano = 250000) {
  const ini = texto.indexOf("DATA;"), fin = texto.lastIndexOf("ENDSEC;");
  if (ini < 0 || fin < ini || texto.indexOf("DATA;", ini + 5) >= 0) return null;

  // Índice: número → dónde empieza y termina, y a quién nombra.
  const desde = [], hasta = [], refs = [], tipo = [], nombradas = new Set(), ids = [];
  const uno = /#(\d+)\s*=\s*((?:[^';]|'[^']*')*);/g, ref = /'[^']*'|#(\d+)/g;
  uno.lastIndex = ini + 5;
  for (let m; (m = uno.exec(texto)) && m.index < fin;) {
    const id = +m[1], cuerpo = m[2], r = [];
    for (const x of cuerpo.matchAll(ref)) if (x[1]) { r.push(+x[1]); nombradas.add(+x[1]); }
    desde[id] = m.index; hasta[id] = uno.lastIndex; refs[id] = r; ids.push(id);
    // Entidad compuesta «(A()B()…)»: aquí solo importa si relaciona representaciones.
    tipo[id] = cuerpo[0] === "(" ? (/SHAPE_REPRESENTATION_RELATIONSHIP/.test(cuerpo) ? "SHAPE_REPRESENTATION_RELATIONSHIP" : "") : /^\w*/.exec(cuerpo)[0];
  }

  /** Piezas que alcanza un número (al llegar a una pieza no sigue hacia su geometría). */
  const piezasDe = (id) => {
    const s = new Set(), p = [], cola = [id];
    while (cola.length) { const x = cola.pop(); if (s.has(x) || !refs[x]) continue; s.add(x); if (SOLIDO.test(tipo[x])) p.push(x); else cola.push(...refs[x]); }
    return p;
  };

  // Un ensamble (SHAPE_REPRESENTATION) nombra la posición de TODAS sus piezas: cada parte lleva
  // solo las que usa. Su último número es el contexto (unidades), que siempre hace falta.
  const listas = new Set(ids.filter(id => tipo[id] === "SHAPE_REPRESENTATION" && refs[id].length > 3 && !piezasDe(id).length));
  /** Añade a `s` todo lo que se alcanza desde unos números. */
  const alcanzar = (origen, s = new Set()) => {
    const cola = [...origen];
    while (cola.length) {
      const id = cola.pop();
      if (s.has(id) || !refs[id]) continue;
      s.add(id);
      const r = refs[id];
      for (const x of listas.has(id) ? [r[0], r[r.length - 1]] : r) if (!s.has(x)) cola.push(x);
    }
    return s;
  };
  const escribir = (id, s) => {
    const t = texto.slice(desde[id], hasta[id]);
    return listas.has(id) ? t.replace(/#\d+\s*,/g, (x) => (s.has(parseInt(x.slice(1), 10)) ? x : "")) : t;
  };

  const solidos = ids.filter(id => SOLIDO.test(tipo[id]));
  if (solidos.length < 8) return null;
  const padre = new Map(solidos.map(s => [s, s]));
  const jefe = (s) => { while (padre.get(s) !== s) { padre.set(s, padre.get(padre.get(s))); s = padre.get(s); } return s; };

  const raices = ids.filter(id => RAIZ.test(tipo[id]) && !nombradas.has(id)).map(id => ({ id, piezas: piezasDe(id) }));
  for (const r of raices) for (const p of r.piezas) padre.set(jefe(p), jefe(r.piezas[0])); // lo que va junto no se separa
  const armazon = raices.filter(r => !r.piezas.length).map(r => r.id);

  const grupos = new Map();
  const grupo = (s) => { const j = jefe(s); if (!grupos.has(j)) grupos.set(j, { raices: [], estilos: new Map() }); return grupos.get(j); };
  for (const r of raices) if (r.piezas.length) grupo(r.piezas[0]).raices.push(r.id);
  for (const id of ids) if (tipo[id] === ESTILOS) for (const e of refs[id]) { // los colores se reparten con su pieza
    const p = piezasDe(e);
    if (!p.length) continue;
    const m = grupo(p[0]).estilos;
    m.set(id, [...(m.get(id) || []), e]);
  }
  if (grupos.size < 4) return null;

  const cabeza = texto.slice(0, ini + 5) + "\n", cola = "ENDSEC;\nEND-ISO-10303-21;\n", partes = [];
  let s, largo, estilos;
  const abrir = () => { s = alcanzar(armazon); largo = 0; estilos = new Map(); };
  const cerrar = () => {
    if (!largo) return;
    const t = [cabeza];
    for (const id of s) t.push(escribir(id, s), "\n");
    for (const [id, items] of estilos) { // la misma lista de colores, solo con las piezas de esta parte
      const contexto = /,\s*(#\d+)\s*\)\s*;$/.exec(texto.slice(desde[id], hasta[id]));
      if (contexto) t.push("#" + id + "=" + ESTILOS + "('',(" + items.map(x => "#" + x).join(",") + ")," + contexto[1] + ");\n");
    }
    t.push(cola); partes.push(t.join(""));
  };
  abrir();
  for (const g of grupos.values()) {
    const antes = s.size, nuevos = [...g.raices];
    for (const [id, items] of g.estilos) { nuevos.push(...items, refs[id][refs[id].length - 1]); estilos.set(id, [...(estilos.get(id) || []), ...items]); }
    alcanzar(nuevos, s);
    let i = 0;
    for (const id of s) if (i++ >= antes) largo += hasta[id] - desde[id];
    if (largo >= tamano) { cerrar(); abrir(); }
  }
  cerrar();
  return partes.length > 1 ? partes : null;
}
