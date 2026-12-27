// config.js — claves de Google para conectar el Drive de cada docente.
//
// Se sacan de la consola de Google Cloud, proyecto creamas-c15e3 (pasos en el README,
// «Conectar Google Drive»). Son públicas por diseño: las protege la lista de sitios
// autorizados. NO pegar aquí el «secreto del cliente»: no hace falta.
// Mientras falte alguna, la mesa solo abre archivos del equipo.

export const GOOGLE = {
  clientId: "376492454239-vg16q3dlr6428i16kvih40puu89odujo.apps.googleusercontent.com",               // termina en .apps.googleusercontent.com
  apiKey: "AIzaSyCkMReaO6WMxHwyP4lp1rdyl85RrPXnx-w",                 // clave de API con Google Picker API y Google Drive API
  proyecto: "376492454239"    // número del proyecto: el mismo con que empieza clientId
};
