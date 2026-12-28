// ra.js — la primera lámina de realidad aumentada: la imprenta de Gutenberg. El visor es app/modelos3d/ra.js.
//   imprenta.glb.gz  el modelo, comprimido para gastar menos datos
//   huella.txt       lo que reconoce la cámara; sale del dibujo de lamina.pdf (si cambia, hay que reimprimir)

import { portada } from "../../app/modelos3d/ra.js?v=20261227e";

const NOMBRES = ["Entintar los tipos", "Cerrar la frasqueta", "Cerrar el tímpano", "Meter el carro", "Tirar de la barra",
  "Soltar la barra", "Sacar el carro", "Abrir el tímpano", "Abrir la frasqueta", "Retirar la hoja"]; // con tildes: el archivo no las trae

portada({
  titulo: "La imprenta de Gutenberg", modelo: "imprenta.glb.gz?v=20261227a", peso: 897000, pesoHuella: 270000,
  huella: async () => { const r = await fetch("huella.txt?v=20261227a"); if (!r.ok) throw new Error("Huella: " + r.status); return (await r.text()).trim(); },
  todo: { i: 0, n: "Imprimir una página, paso por paso" }, pasos: NOMBRES.map((n, k) => ({ i: k + 1, n })), bucle: false
});
