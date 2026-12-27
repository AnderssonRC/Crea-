// publico.js — dirección para bajar sin cuenta un archivo de Drive compartido con enlace.
// La clave es la de config.js, que solo sirve desde el sitio de Crea+ (por eso en localhost responde 403).

import { GOOGLE } from "./config.js?v=20261226e";

export const urlPublica = (id) => "https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?alt=media&key=" + encodeURIComponent(GOOGLE.apiKey);
