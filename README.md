# Crea+

**Creación de artefactos artesanales de aprendizaje.** Cuarta plataforma del
ecosistema Res Cogitans (junto a Desafíate, Presentaciones Interactivas y
Agenda Docente).

Plataforma que permite materializar objetos que en pedagogía se reconocen como
resultados de aprendizaje, pero que desde la pedagogía que se pretende fomentar
se vuelven artesanías que acompañan al educando en su existir, debido al
significado vital que se les suma. Todo lo anterior gracias a una plataforma
llena de talleres.

Es una **app de una sola página** construida igual que Agenda Docente (Preact +
htm, sin compilar): `index.html` carga Firebase y la sesión una vez, y cada
pantalla se cambia sin recargar (`#/`, `#/admin`, `#/<mesa>`). Se sube tal cual
a GitHub Pages.

## Archivos

```
index.html            Contenedor único
lamina.html           Página pública de las láminas en 3D (la que abre su QR, sin cuenta). No renombrar
ver.html              Página pública de «Arte con video» (la que abre el celular, sin cuenta)
app/
  main.js             Arranque, rutas y avisos de error
  rutas.js            Pantallas y MESAS de taller (aquí se agregan mesas)
  firebase.js         Inicializa Firebase (proyecto creamas-c15e3)
  session.js          Login, registro, perfil y cierre de sesión
  data.js             Datos por usuario en Firestore (watch / saveList)
  ui.js               Utilidades compartidas y modal "Acerca de"
  iconos.js           Íconos de línea y tipos de artefacto
  dialogo.js          confirmar / avisar / pedirTexto / notificar
  lib.js              Preact + htm
  vistas/
    login.js          Ingreso y registro: presentación de ocho láminas
    ingreso/
      estilos.js      Colores, letras, movimiento y adaptación a pantallas
      laminas.js      Láminas 2 a 8 y sus escenas
      dibujos.js      Catálogo, cantidades y dibujos tomados de las herramientas reales
    inicio.js         Tablero: saludo, Mesas de taller, Artefactos creados y franja izquierda
    taller.js         Dibujos del Inicio: las mesas de trabajo (grandes y pequeñas) y el mesón del saludo
    admin.js          Aprobar / bloquear docentes
    mesa-hojas3d.js   Mesa «Artefactos en 3D» (id hojas3d): menú de herramientas y lo creado
    mesa-impresos.js  «Mesa de impresos creativos» (id impresos): galería para crear y lo guardado
    mesa-imagenes.js  «Mesa de arte con video» (id imagenes)
    mesa-actividades.js  «Mesa de Actividades Grupales» (id actividades): menú de herramientas
    mesa-modelos3d.js  «Mesa de Modelos 3D» (id modelos3d): ver modelos GLB, STEP, IGES, 3MF, STL, OBJ, PLY y FBX
  modelos3d/
    config.js         Claves de Google (faltan: ver «Conectar Google Drive»)
    drive.js          Drive de cada docente: conectar, listar, subir, elegir y bajar
    visor.js          El modelo en pantalla: girar, acercar, mover, enderezar, color y animación
    lamina.js         «Crear lámina con QR»: editor, publicar, PDF y láminas guardadas
    lamina-arte.js    El dibujo que reconoce la cámara (mosaico, letras, texto o imagen) y la hoja carta
    aligerar.js       Cualquier formato → .glb comprimido para el celular (hasta 10 MB)
    ra.js             Realidad aumentada en el celular; ra-pagina.js es lo que hace lamina.html
    publico.js        Dirección para bajar sin cuenta un archivo compartido de Drive
    cad.worker.js     STEP e IGES → mallas, aparte de la página
    step-partes.js    Divide un STEP grande para leerlo en paralelo
  actividades/codificador/  Herramienta «Codificador de Símbolos»
    simbolos.js       Los 26 símbolos
    imagen.js         Mensaje → símbolos y JPG con el alfabeto
    cifrado.js        El mensaje en símbolos, en pantalla
    grupal.js         «Crear Actividad Grupal»: una frase por grupo (2 a 20) y PDF con una hoja para cada uno
    mensaje.js        «Un mensaje»: un solo texto y su JPG
    guardado.js       Guardar y abrir ambos con curso y nombre (artefacto tipo codificador)
    editor.js         Pantalla (modo día / noche)
    referencia/       Copia del repositorio original (Codificaci-n-Did-ctico); la app no la usa
  arte/               Imagen impresa que muestra una frase, una pregunta o un video
    motor.js          Huella de cada imagen (MindAR, en el navegador)
    visor.js          Cámara: reconoce la imagen y pone encima su contenido
    contenido.js      Frase, pregunta y video, con su movimiento
    pagina.js         Lo que hace ver.html: lee arte/{id} y abre el visor
    estado.js         Estado, archivo .crea.json y documento público
    guia.js           Hoja guía; las demás hojas las hace hojas3d/murales
    editor.js         Pantalla del editor, probar, PDF y compartir
  impresos/           Cómic y diagramas para escribir, recortar y pegar
    catalogo.js       Los organizadores: cada uno es una función gen(n, área) en DIAGRAMAS
    comic.js          Viñetas (árbol de cortes), plantillas y galería de recortables
    formas.js         Siluetas de las piezas y su zona de escritura
    arte.js           Hoja base, piezas, instrucciones y acomodo de recortables
    estado.js         Estado, cambio de hoja y archivo .crea.json
    editor.js         Pantalla del editor
  hojas3d/popup3d/    Herramienta «Crear página pop 3D»
    editor.js         Pantalla del editor (recortar · 3D · hojas · guardar)
    lienzo.js         Mesa de recorte (varita, lazo, pincel, borrador)
    mascara.js        Selección por píxeles, contornos (sin IA)
    escenarios.js     10 escenarios de ejemplo + «Crear mi escenario», 23 formas, suelo con marcos, letreros y solapas
    piezas.js         Mecanismos A/B/C, medidas, alertas y dibujo de piezas
    plantilla.js      Acomodo en hojas, instrucciones y PDF (sin librerías)
    vista3d.js        Cuaderno en 3D con Three.js
    estado.js         Ajustes, capas y archivo «solo ajustes» (.crea.json)
  hojas3d/baules/     Herramienta «Baúles de recuerdo» (29 cajas plegables, modo en blanco, zonas de actividad, impresión grande por partes)
  hojas3d/lineas/     Herramienta «Líneas de Tiempo Creativas» (9 diseños; cada carpeta trae su referencia/ con el modelo original)
  hojas3d/murales/    Herramienta «Murales Grupales» (4 a 24 hojas, foto o 25 diseños)
    geometria.js      Reparto en hojas, uniones con letra, franja / marcas / rompecabezas
    foto.js           Calidad real de impresión, contorno, tenue, colorear por números
    disenos.js        Colección de diseños dibujados por código y paletas (tierra.js: mapamundi)
    arte.js           Mural completo, hoja imprimible, hoja guía y guía de colores
    vista3d.js        Las hojas uniéndose en la pared, a escala real
    estado.js         Estado, cambio de tamaño y archivo .crea.json
    editor.js         Inicio, editor, 3D, hojas, guardar
  hojas3d/marca.js    Pie de todo lo impreso: logo Res Cogitans, autoría y licencia
    modelos.js        Redes de paneles con bisagras: plantilla, 3D y caras salen de aquí
    arte.js           Fondos, patrones, adornos, líneas de corte/doblez y hojas del PDF
    vista3d.js        La caja plegándose en 3D (armar / abrir)
    editor.js         Galería de modelos, editor por cara, 3D, hojas, guardar
  rescogitans/        Barra Res Cogitans, bienvenida BETA y Términos
ra/imprenta/          PRUEBA de realidad aumentada: lamina.pdf (con QR) y la página que abre el celular, sin cuenta.
                      La carpeta no se puede mover ni renombrar: el QR impreso lleva a ella
vendor/               Preact, hooks, htm y Three.js r160 (copias locales); mindar/ (MindAR 1.2.5, MIT);
                      three/ (lectores de Three.js r160, MIT; 3MFLoader.js modificado para Bambu Studio);
                      occt/ (occt-import-js 0.0.23, LGPL 2.1: lector de STEP e IGES)
firestore.rules       Reglas de seguridad (pegar en la consola de Firebase)
creamas.png           Logo original (logo-*.png, favicon* salen de aquí)
```

## Puesta en marcha (una sola vez)

### 1. Proyecto de Firebase
1. Crea un proyecto nuevo en la consola de Firebase y añade una **App web**.
2. Copia su `firebaseConfig` en `app/firebase.js`. Mientras falte, el ingreso
   muestra un aviso y no intenta conectarse.
3. **Authentication → Método de acceso:** activa *Correo electrónico/contraseña*.
4. **Firestore Database:** créala (modo producción).
5. **Authentication → Settings → Dominios autorizados:** añade `anderssonrc.github.io`.

No hace falta **Storage**: los PDFs e imágenes se generan en el navegador y se
descargan (para proyectos nuevos, Storage exige el plan Blaze).

### 2. Reglas de Firestore
En **Firestore Database → Reglas**, pega el contenido de `firestore.rules` y **Publica**.

### 3. Primer administrador
1. Regístrate desde la app con el correo que será admin.
2. En **Firestore Database → Datos**, abre `usuarios` → tu documento y edita:
   `aprobado` → `true` (booleano) y `rol` → `admin` (texto).
3. Vuelve a entrar: aparecerá **Administrar usuarios**.

### 4. Conectar Google Drive (Mesa de Modelos 3D)
En [console.cloud.google.com](https://console.cloud.google.com), con el proyecto **creamas-c15e3** elegido:

1. **APIs y servicios → Biblioteca:** activa **Google Drive API** y **Google Picker API**.
2. **Google Auth Platform:** completa los datos de la app. Público: **Externo**. En
   **Acceso a los datos** añade solo el permiso `.../auth/drive.file`.
3. En **Público**, toca **Publicar aplicación**. En modo de prueba solo entran las cuentas
   que agregues a mano.
4. **Clientes → Crear cliente → Aplicación web.** En *Orígenes autorizados de JavaScript*
   añade `https://anderssonrc.github.io`. Copia el **ID de cliente**, no el secreto.
5. **APIs y servicios → Credenciales → Crear credenciales → Clave de API.** Restríngela a los
   sitios `https://anderssonrc.github.io/*` y `https://docs.google.com/*`, y a las dos API del paso 1.
6. Pega el ID de cliente y la clave en `app/modelos3d/config.js`.

Los modelos quedan en la carpeta **Crea+ Modelos 3D** del Drive de cada docente. No usan Firestore.

**Láminas con QR:** al crear una, una copia aligerada del modelo («Lámina - …», .glb.gz) va a esa misma
carpeta, compartida con cualquiera que tenga el enlace. Si se borra o se deja de compartir, la lámina
impresa deja de funcionar. En Firestore quedan `arte/{id}` (público: título, pasos, id del archivo y huella;
usa las mismas reglas de «Arte con video») y el artefacto `lamina3d` del docente, con el dibujo para
reimprimir. La clave de API solo responde desde el sitio publicado: en `localhost` no se pueden crear.

## Publicar en GitHub Pages

1. Sube **todos** los archivos, incluidas `app/` y `vendor/`.
2. En el repo → **Settings → Pages** → rama `main`, carpeta `/root`.
3. Abre `https://anderssonrc.github.io/Crea-/`.

## El tablero

- **Franja izquierda:** navegación; se pliega con su botón. En celular se abre desde la barra superior.
- **Arriba:** saludo con el nombre de quien ingresó, de lado a lado, con reloj y cifras.
- **A la derecha:** franja **Artefactos creados**: lee
  `usuarios/{uid}/artefactos` (los 40 más recientes por `editado`), con buscador
  cuando hay más de 5. Se pliega con su botón. En celular pasa debajo del saludo, con
  desplazamiento lateral. Lo plegado se recuerda en el navegador (`creamas_inicio`).
- **Abajo:** **Mesas de taller**, tomadas de `MESAS` en `app/rutas.js`: puestos iguales y sin huecos.
  El dibujo de cada una está en `app/vistas/taller.js` (una mesa nueva necesita el suyo).

### Artefacto

`usuarios/{uid}/artefactos/{id}`:
`{ titulo, mesa, tipo, contenido, creado, editado }`. `mesa` es el `id` de la mesa;
`tipo` es `pdf`, `imagen`, `actividad` u otro; `creado` y `editado`
van en milisegundos (`Date.now()`).

### Enlace de «Arte con video»

`arte/{id}`: `{ duenio, titulo, contenido, huellas, editado }`. Se crea solo al tocar
**Crear enlace** y se lee sin cuenta con el id exacto. No lleva fotos ni videos: solo
textos, enlaces de video o audio y la huella de cada imagen (unos 60 a 90 KB, con una copia
pequeña en grises). Necesita publicadas las reglas de `firestore.rules`. La cámara solo
funciona por `https` (GitHub Pages sirve) o en `localhost`.

### Agregar o abrir una mesa

Para abrir una mesa:

1. Crea `app/vistas/mesa-<id>.js` con `export default function Mesa({ sesion }) {…}`.
2. En su entrada de `MESAS` añade `cargar: () => import("./vistas/mesa-<id>.js")`.
   La tarjeta del Inicio pasa de «En preparación» a «Abrir mesa», y sus
   artefactos en la franja abren `#/<id>?a=<idArtefacto>`.

**Versiones (caché de GitHub Pages):** al cambiar una vista, sube el `?v=` en
`index.html` y en las rutas que la importan.

## Notas

- Al **eliminar** un docente desde el panel se borra su **perfil**; su cuenta de
  Authentication se borra aparte desde la consola.
- La config de Firebase es pública por diseño; la seguridad vive en las reglas.
- Las claves de `localStorage` llevan sufijo propio (`creamas_perfil`,
  `rc_terminos_crea_…`) porque las cuatro plataformas comparten el dominio.
