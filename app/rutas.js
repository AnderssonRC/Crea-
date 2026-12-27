// rutas.js — pantallas y Mesas de taller.
//
// PARA ABRIR UNA MESA DE TALLER:
//   1. Crea app/vistas/mesa-<id>.js con `export default function Mesa({ sesion }) {…}`.
//   2. En su entrada de MESAS, añade `cargar: () => import("./vistas/mesa-<id>.js")`.
//      Con `cargar`, la tarjeta del Inicio se vuelve un enlace a index.html#/<id>.
//
// `corto` es el nombre en la barra lateral del Inicio.
// «Artefactos en 3D» (id hojas3d, se conserva por los artefactos guardados), «Impresos creativos»,
// «Arte con video» (id imagenes), «Actividades Grupales» (id actividades) y «Modelos 3D» (id modelos3d) ya están abiertas.

export const MESAS = [
  {
    id: "hojas3d",
    titulo: "Artefactos en 3D", corto: "Artefactos 3D",
    descripcion: "Páginas pop 3D, baúles de recuerdo, murales grupales y más artefactos que salen del cuaderno.",
    tag: "Artefactos",
    color: "oklch(55% 0.16 42)",
    band: "linear-gradient(135deg, oklch(70% 0.16 58), oklch(48% 0.15 35))",
    cargar: () => import("./vistas/mesa-hojas3d.js?v=20261223b")
  },
  {
    id: "impresos",
    titulo: "Mesa de impresos creativos", corto: "Impresos creativos",
    descripcion: "Cómics, diagramas y mapas en PDF: el estudiante escribe, recorta, ordena y pega.",
    tag: "PDF",
    color: "oklch(56% 0.16 45)",
    band: "linear-gradient(135deg, oklch(68% 0.16 55), oklch(50% 0.15 38))",
    cargar: () => import("./vistas/mesa-impresos.js?v=20261223b")
  },
  {
    id: "imagenes",
    titulo: "Mesa de arte con video", corto: "Arte con video",
    descripcion: "Imágenes impresas que cobran vida: apuntas con el celular y aparece una frase, una pregunta o un video.",
    tag: "Cámara",
    color: "oklch(58% 0.13 80)",
    band: "linear-gradient(135deg, oklch(82% 0.15 90), oklch(64% 0.14 70))",
    cargar: () => import("./vistas/mesa-imagenes.js?v=20261223j")
  },
  {
    id: "actividades",
    titulo: "Mesa de Actividades Grupales", corto: "Actividades grupales",
    descripcion: "Dinámicas, juegos y retos que se viven con las manos y en grupo.",
    tag: "Actividad",
    color: "oklch(46% 0.08 45)",
    band: "linear-gradient(135deg, oklch(56% 0.09 50), oklch(36% 0.06 40))",
    cargar: () => import("./vistas/mesa-actividades.js?v=20261226b")
  },
  {
    id: "modelos3d",
    titulo: "Mesa de Modelos 3D", corto: "Modelos 3D",
    descripcion: "Abre modelos GLB, STEP, 3MF, STL y más desde tu Google Drive: gíralos, acércalos y muévelos.",
    tag: "Modelos",
    color: "oklch(46% 0.1 150)",
    band: "linear-gradient(135deg, oklch(60% 0.11 145), oklch(40% 0.09 155))",
    cargar: () => import("./vistas/mesa-modelos3d.js?v=20261227d")
  }
];

export const RUTAS = {
  "": { titulo: "Crea+", cargar: () => import("./vistas/inicio.js?v=20261227d") },
  admin: { titulo: "Administración · Crea+", soloAdmin: true, cargar: () => import("./vistas/admin.js") },
  login: { titulo: "Crea+ · Ingreso", cargar: () => import("./vistas/login.js?v=20261223g") }
};
for (const m of MESAS) if (m.cargar) RUTAS[m.id] = { titulo: m.titulo + " · Crea+", cargar: m.cargar };
