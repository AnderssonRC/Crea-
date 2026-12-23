# Línea de tiempo giratoria: especificación para la plataforma

Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en milímetros. `referencia/geo.py` contiene las fórmulas y las pruebas (Python + shapely). No redibujar ni estimar medidas: usar estos datos.

## Convenciones
- Unidades: mm. Origen de cada ficha y de la tapa: el eje de giro.
- `y` negativa = arriba. Ángulos en grados: positivo = horario, 0 = arriba.
- Al pasar a Three.js: `x3 = x`, `y3 = -y`, `rotation.z = -angulo * PI / 180`.

## Piezas
| id | Cant. | Gira | Notas |
|---|---|---|---|
| B1 | 1 | no | Base 195 × 245; eje en (97.5, 99) desde su esquina superior izquierda |
| B2 | 1 | no | Respaldo, detrás de B1 |
| H1…H8 | 8 | H1–H7 sí; H8 no | H1 arriba, H8 abajo, pegada a B1 |
| T1 | 1 | con H1 | Tapa central, pegada a H1 |
| R1 | 1 | no | Arandela detrás de B1 |
| Broche | 1 | no | Se representa en el eje |

Altura de cada ficha sobre la base: `z = (capa + 1) * 0.6` mm. `capa` está en el JSON (H8 = 0, H1 = 7).

## Movimiento
Ángulo de control: `a1`, de 0 (cerrado) a `-paso * (N - 1)` (abierto, −315° con N = 8).
En cada cuadro, después de mover H1:

```js
function arrastrar(ang, a1, paso) {           // ang[0] = H1
  const N = ang.length;
  ang[0] = Math.min(0, Math.max(-paso * (N - 1), a1));
  for (let k = 1; k < N - 1; k++)
    ang[k] = Math.min(Math.max(ang[k], ang[k - 1]), ang[k - 1] + paso);
  ang[N - 1] = 0;                             // pegada a la base
  return ang;
}
```

`ang` conserva el estado entre cuadros. Por eso al cerrar las fichas se recogen en otro orden que al abrir, igual que en papel. Limitar el cambio de `a1` a menos de `paso` por llamada.

Interacciones: arrastrar el borde de H1 alrededor del eje; botones Abrir y Cerrar; avanzar un hecho (`a1 -= paso`). Con `a1 = -paso * (k - 1)`, la ficha k queda descubierta arriba y derecha.

## Formas libres
La forma solo cambia la parte exterior de la ficha. No modificar nunca el centro (radio 34), el hueco, las ranuras ni las lengüetas.

1. El usuario elige una forma de la biblioteca, sube un SVG o la dibuja.
2. Convertirla en un polígono cerrado, sin huecos ni cruces.
3. Escalarla y moverla sobre el eje vertical hasta el mayor tamaño que quepa en `formas.envolvente`. Ver `fit()` en `geo.py`.
4. Unir centro + cuello + forma. Prolongar el cuello hasta el centroide de la forma, recortado a la envolvente. Ver `leaf()`.
5. Validar: todo lo que quede fuera del radio 34 debe estar dentro de la envolvente, y el resultado debe ser un solo polígono.
6. Si el usuario agranda la forma más allá de la envolvente, avisar que las fichas se taparán al abrir y ofrecer el ajuste automático.
7. Zonas editables: recalcularlas con la forma reducida 4 mm hacia dentro y cortada en las franjas de `zonas_editables`. Si una franja queda vacía o muy angosta, usar una sola zona para imagen y texto.

Cada ficha puede tener una forma distinta.

## Cantidad de fichas
N de 6 a 12. Al cambiar N se recalculan paso, envolvente, cuello, ranuras y fichas con las funciones de `geo.py`; no basta con repetir las piezas de 8. Tamaños en `tabla_fichas`.

## Campos editables
- Por ficha: fecha, imagen, título, color, forma. Texto largo: panel lateral al seleccionarla.
- Generales: título (B1), tema (T1), color de base y carátula, N.

## Exportación
PDF carta al 100 %, con las capas: corte (rojo), doblez (azul), pegante (amarillo). Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- Abierto con N = 8: ángulos de H1 a H8 = −315, −270, −225, −180, −135, −90, −45, 0.
- En todo momento: `0 <= ang[k] - ang[k-1] <= paso`.
- Abierto: ningún par de fichas se toca (separación de 1,2 mm con la ficha estándar).
- Cerrado: todas en 0 y solo se ve H1.
- El PDF exportado mide 66,1 mm en lo más ancho de la ficha estándar.
