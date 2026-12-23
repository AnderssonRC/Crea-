# Estantería del tiempo — especificación para Claude Code

Tarjeta pop-up de **pliegues paralelos** (arquitectura origámica a 90°) con tres bloques: arriba, centro alto y abajo. Dos piezas:
- **L · Lámina** 260 × 195 mm, lomo en x = 130.
- **R · Respaldo** 260 × 195 mm.

Todas las medidas están en mm, sobre la cara impresa de la lámina, con x de izquierda a derecha y y de arriba hacia abajo.

## Filas (fuente de verdad: `modelo.json → filas`)
| fila | y0–y1 | a (cara paralela a la página izq.) | b (cara paralela a la página der.) |
|---|---|---|---|
| margen_sup | 0–8 | 0 | 0 |
| arriba | 8–50 | 50 | 75 |
| centro | 50–145 | 75 | 45 |
| abajo | 145–187 | 45 | 80 |
| margen_inf | 187–195 | 0 | 0 |

Cada bloque tiene tres dobleces:
- x = S − a, valle
- x = S − a + b, monte
- x = S + b, valle

En las filas de margen solo está el lomo (x = S, valle). Los cortes son líneas horizontales en los bordes de cada fila: cada uno cubre la unión de los tramos de las dos filas vecinas (ver `cortes`).

**Reglas para que el editor genere bloques nuevos:**
- 0 < a, 0 < b y a + b ≤ S.
- Dos bloques en filas vecinas siempre quedan separados por un corte.
- Una fila sin bloque es una fila de margen.

Con esas reglas el bloque abre y cierra de forma exacta a cualquier ángulo θ de 0 a 180°, sin deformarse. Verificación:
- Error de longitud: 3e-14.
- Todo queda dentro de la cuña formada por las dos páginas.
- Con la tarjeta cerrada, nada sobresale de la página.

## Cinemática (`popup.js`)
- **Abertura:** θ = 0 es cerrada y θ = 180 es plana. eL y eR son los vectores de las páginas izquierda y derecha. Ver `dirs`.
- **Posición 3D:** `mapa(modelo, x, y, θ)` da la posición de cualquier punto de la hoja. Para animar, triangula cada tramo entre dobleces y aplica `mapa` a sus vértices.
- **Verificación:** probado contra `poses_de_control` (θ = 0, 45, 90, 135, 180). El error máximo es 5e-6 mm, que es solo redondeo.
- **Respaldo:** cada mitad es un plano rígido pegado detrás de su página, a −0,8 mm en la dirección normal.

## Contenido editable
- `zonas.hecho1..6`: dos caras por bloque, en orden de lectura. Cada zona deja 6 mm de margen a los dobleces y a los cortes.
- `zonas.titulo` (margen izquierdo) y `zonas.sintesis` (margen derecho).
- Las placas pueden tener **cualquier forma**, siempre que quepan dentro de su zona: se escala la forma a su caja y se valida que quede contenida. Hay ejemplos en `formas_ejemplo`.
- No se usan corazones por defecto.

## Respaldo
El pegante va solo fuera de `huecos_respaldo` (agrandados 5 mm) y fuera de una franja de 3 mm a cada lado del lomo. Detrás de los huecos no va pegante, porque por ahí salen los bloques.

## Archivos
- `svg/L.svg` y `svg/R.svg`: capas de la hoja:

  | Capa | Color | Línea |
  |---|---|---|
  | Corte | Rojo | Continua |
  | Monte | Azul | Punto y raya |
  | Valle | Morado | Discontinua |
  | Pegante | Amarillo | — |
  | Editable | Verde | — |

- `modelo.json`: geometría completa.
- `popup.js`: cinemática.
- `referencia/`: scripts Python que generan los planos y la verificación.

## Nota sobre la imagen original
Las medidas de la foto no cierran como tarjeta. Por eso el modelo conserva la composición (caja arriba, bloque central alto y caja abajo) y la reconstruye con reglas exactas.
