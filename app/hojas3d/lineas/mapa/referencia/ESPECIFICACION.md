# Mapa del tiempo: especificación para la plataforma

Hoja cuadrada de 170 mm doblada en «base preliminar» y pegada dentro de una carpeta. Dos cuartos opuestos de la hoja (C0 y C2) van pegados a las tapas. Al abrir la carpeta, los otros dos cuartos se despliegan y el mapa queda plano, como un rombo con el lomo sobre su diagonal horizontal. Lleva tema, 4 hechos y síntesis.

Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm. `referencia/mapa2.py` contiene fórmulas y pruebas. No redibujar ni estimar medidas.

## Convenciones
- **Hoja:** centro O en el origen, x derecha, y arriba, contenido hacia +z. Vértices nombrados en `vertices_hoja`.
- **Carpeta:** X = lomo; Y hacia la tapa de arriba; Z hacia quien mira. La tapa de abajo está fija en z = 0.
- Three.js: `(x3, y3, z3) = (X, Z, -Y)` si la mesa es el plano XZ, o usar directamente Y arriba con la carpeta de pie.
- `phi` = apertura de la carpeta en grados: 0 cerrada, 180 abierta y plana.

## Paneles (6, rígidos)
| id | Vértices | Qué es |
|---|---|---|
| Q0 | O, Mx+, C0, My+ | Cuarto pegado a la tapa de arriba (tema) |
| Q2 | O, Mx−, C2, My− | Cuarto pegado a la tapa de abajo (síntesis) |
| A1, B1 | O, My+, C1 / O, C1, Mx− | Cuarto izquierdo, partido por la diagonal del lomo |
| A3, B3 | O, Mx+, C3 / O, C3, My− | Cuarto derecho |

Dobleces: las 4 medianas en valle; la diagonal C1–C3 en monte. La diagonal C0–C2 no se dobla.

## Movimiento (exacto, un solo control)
```js
const R2 = Math.SQRT2, L = 170, h = L / 2;
const V = { O:[0,0], 'Mx+':[h,0], 'My+':[0,h], 'Mx-':[-h,0], 'My-':[0,-h], C0:[h,h], C1:[-h,h], C2:[-h,-h], C3:[h,-h] };
function rot(u, a) {                       // matriz 4x4 de giro alrededor de un eje por el origen
  const n = Math.hypot(...u), [x, y, z] = u.map(v => v / n), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t*x*x+c, t*x*y-s*z, t*x*z+s*y, 0,  t*x*y+s*z, t*y*y+c, t*y*z-s*x, 0,
          t*x*z-s*y, t*y*z+s*x, t*z*z+c, 0,  0, 0, 0, 1];
}
function mul(A, B) { const C = new Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[4*i+j] += A[4*i+k] * B[4*k+j];
  return C; }
function poses(phi) {                      // devuelve matrices 4x4 por filas, para puntos (x, y, 0, 1) de la hoja
  const p = phi * Math.PI / 180;
  const rho = phi >= 180 ? 0 : phi <= 0 ? Math.PI : 2 * Math.atan(R2 / Math.tan(p / 2));   // medianas
  const R45 = rot([0, 0, 1], Math.PI / 4);                     // la diagonal C1-C3 queda sobre el lomo
  const Q2 = R45, Q0 = mul(rot([1, 0, 0], Math.PI - p), R45);
  const bis = (T, k, a) => mul(T, rot([V[k][0], V[k][1], 0], a));   // bisagra por O hacia el vértice k
  return { Q0, Q2, A1: bis(Q0, 'My+', rho), B1: bis(Q2, 'Mx-', -rho), A3: bis(Q0, 'Mx+', -rho), B3: bis(Q2, 'My-', rho) };
}
```

Relaciones exactas:
- `tan(rho/2) = √2 · cot(phi/2)`.
- La diagonal del lomo gira `−(180° − phi)`.
- La tapa de arriba gira `180° − phi` sobre X.

Comprobado en todo el recorrido: las mitades A y B de cada cuarto lateral coinciden en su diagonal (error < 1e−13), ningún panel atraviesa otro y todo queda entre las tapas.

Las tapas miden 250 × 128 cada una. La de abajo va de Y = −128 a 0 y la de arriba de 0 a 128, girada por `rot([1,0,0], π − phi)`. Separar las capas 0,3 mm para evitar parpadeo y limitar `phi` a 2°–180°.

## Zonas editables
`zonas_carpeta` da los rectángulos en coordenadas de la carpeta abierta: derechos para leer y en mm. `zonas_hoja` da los mismos en coordenadas de la hoja, girados 45°, para dibujarlos sobre cada panel.

| Zona | Panel | Contenido |
|---|---|---|
| tema | Q0 | Tema o título, con imagen |
| hecho1 | A1 | Fecha, título y texto, con imagen circular (`hecho1_img`) |
| hecho2 | A3 | Ídem (`hecho2_img`) |
| hecho3 | B1 | Ídem (`hecho3_img`) |
| hecho4 | B3 | Ídem (`hecho4_img`) |
| sintesis | Q2 | Síntesis o conclusión |

Orden de lectura: tema, hechos 1 y 2 (fila de arriba, de izquierda a derecha), hechos 3 y 4 (fila de abajo), síntesis.

## Formas libres
Cada zona admite cualquier forma de nota.
1. El usuario elige, sube (SVG) o dibuja una forma. Convertirla en un polígono cerrado, sin cruces.
2. Escalarla y centrarla dentro de `zonas_maximas_carpeta[zona]` (el panel reducido 4 mm).
3. Validar que quede dentro. Una nota nunca puede cruzar un doblez.

## Interacción
Deslizador o arrastre de la tapa de arriba para abrir y cerrar, y botón «Abrir» animado de 0 a 180. Clic en una zona para acercarse y editar; texto largo en un panel lateral.

## Exportación
PDF carta al 100 %: hoja con los dobleces (valle morado, monte azul, guía gris), tapas con el rombo de pegante y lomo. Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- `poses()` coincide con `poses_de_control` a 2, 30, 60, 90, 120, 150 y 180 grados (tolerancia 0,001).
- En toda `phi`, los vértices C1 de A1 y B1 coinciden, y lo mismo C3 de A3 y B3.
- Con `phi` = 180, todos los paneles quedan en z = 0. Con `phi` → 0, todo cabe en la mitad de una tapa: |X| ≤ 60,1 e Y entre −120,2 y 0.
