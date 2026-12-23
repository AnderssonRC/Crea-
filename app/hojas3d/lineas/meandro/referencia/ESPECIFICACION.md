# Libro meandro del tiempo: especificación para la plataforma

Libro de 16 caras hecho con una sola hoja de 4 × 4 paneles (48 × 62 mm cada uno). Tres cortes en zigzag y un plegado en acordeón lo convierten en un bloque de 48 × 62 mm. Las dos caras de los extremos entran en los bolsillos de una tapa de cartulina. Contenido: título, 6 hechos en dobles páginas, síntesis, nombre y fuentes.

Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las piezas en mm. `referencia/libro.py` contiene el plegado, la verificación y el movimiento. No redibujar ni estimar medidas.

## Convenciones
- **Hoja plana:** x derecha, y arriba, fila 0 abajo; cara impresa hacia +z. Todas las páginas van en la misma cara.
- **Libro 3D:** el lomo es el eje Y en x = 0. Una hoja sin pasar está a la derecha (x > 0) con su frente hacia +z; Y es el «arriba» de la página.
- Three.js: usar X, Y, Z tal cual con la cámara mirando hacia −Z, o girar el grupo −90° sobre X para que el libro quede sobre la mesa.

## La hoja (plan de 4 filas en `planes["4"]`)
- `paneles`: página, fila, columna, origen y si va girada 180° (filas impares: sí).
- `dobleces`: entre qué páginas, tipo y segmento. **Valle** = cara con cara, forma el lomo. **Monte** = espalda con espalda, forma el canto o un doblez horizontal en los giros de fila.
- `cortes`: los tres segmentos entre filas. Cada corte deja unida solo la celda donde gira el acordeón.
- Orden del acordeón: TI, 1, 2 … 14, TF. Fila 0 de izquierda a derecha, fila 1 de derecha a izquierda, y así en zigzag.
- Hay planes de 2 y 3 filas (8 y 12 caras) con las mismas reglas.

Verificado: al componer los 15 dobleces a 180°, las 16 caras caen sobre la misma huella de 48 × 62, todas derechas, y los 8 lomos quedan en una sola recta.

## Libro en 3D
Hojas (`planes["4"].hojas_3d`):
- Hoja 0: tapa delantera (frente: portada; dorso: TI).
- Hojas 1 a 7: pliegos (frente: página impar; dorso: la par siguiente).
- Hoja 8: tapa trasera (frente: TF; dorso: contraportada), fija.

Un solo control `s`, de 0 (cerrado) a 8 (abierto en la última doble página):

```js
const CAPA = 0.3;
const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function hoja(i, s, R = 4) {                 // devuelve { theta (grados), z de la bisagra }
  const N = 2 * R, th = i >= N ? 0 : 180 * suave(s - i);
  return { theta: th, z: th < 90 ? (N - i) * CAPA : (i + 1) * CAPA };
}
function punto(i, s, x, y, R = 4) {          // x = distancia al lomo (0 a 48; tapas 0 a 51), y = altura (0 a 62)
  const h = hoja(i, s, R), t = h.theta * Math.PI / 180;
  return [x * Math.cos(t), y, h.z + x * Math.sin(t)];
}
```

- Solo gira una hoja a la vez. La altura de la bisagra cambia a los 90°, cuando la hoja está vertical, para que nunca atraviese las pilas. Verificado en todo el recorrido.
- **Frente** de la hoja: normal `(−sin θ, 0, cos θ)`, contenido con `x` hacia la derecha.
- **Dorso:** se lee como página izquierda; su contenido usa `u = ancho − x`.
- Tapas: tablero de 51 × 66, de y = −2 a 64.

Con `s` entero se ve la doble página: s = 1 → TI y 1; s = 2 → 2 y 3; … s = 8 → 14 y TF.

## Contenido y zonas
`roles` asigna un rol a cada página y `zonas_por_rol` da sus rectángulos en coordenadas de la página (x a la derecha, y hacia abajo, de 48 × 62):

| Rol | Páginas | Zonas |
|---|---|---|
| guarda | TI | nombre / curso |
| titulo | 1 | título y subtítulo |
| imagen | 2, 4 … 12 | imagen y pie de foto |
| texto | 3, 5 … 13 | fecha, título y texto |
| sintesis | 14 | síntesis |
| guarda2 | TF | fuentes |

El hecho n ocupa las páginas 2n y 2n + 1. Al exportar, las filas impares de la hoja se giran 180°.

## Formas libres
Los marcos de imagen o texto pueden tener cualquier forma.
1. Convertirla en un polígono cerrado, sin cruces.
2. Escalarla y centrarla dentro de `zona_segura` (4 mm de margen).
3. Validar que quede dentro.

No se cambia la forma de las páginas: sus bordes son dobleces.

## Interacción
Clic o arrastre en la esquina de la página para pasarla (anima `s` hasta el siguiente entero); botones Anterior y Siguiente; vista «hoja plana» con la plantilla editable.

## Exportación
PDF carta al 100 %: hoja de 192 × 248 (corte rojo grueso, valle morado, monte azul) y tapa de 157 × 66 con bolsillos. Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- `hoja()` coincide con `poses_de_control` (tolerancia 0,001).
- Para s en [0, 8], nunca hay dos hojas girando a la vez.
- En la vista plana, cada página aparece en la celda y con la orientación de `planes["4"].paneles`.
