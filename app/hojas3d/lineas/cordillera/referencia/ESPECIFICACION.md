# Cordillera del tiempo: especificación para la plataforma

Tarjeta de 200 × 150 mm cerrada. Al abrirla a medias se levantan tres tiendas plegadas que sostienen 9 tarjetas en tres filas. Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm. `referencia/cordillera.py` contiene fórmulas y pruebas (Python + numpy). No redibujar ni estimar medidas.

## Convenciones
- mm y grados. Mundo: X derecha, Y hacia quien mira, Z arriba. El lomo es el eje X, con su centro en X = 0.
- Three.js: `(x3, y3, z3) = (X, Z, Y)`. Este cambio invierte la orientación de las caras: usar `DoubleSide` o invertir el orden de los vértices.
- `apertura`: 0 cerrada, 180 abierta y plana. El relieve es máximo a medio abrir. Vista inicial recomendada: 130.
- En la vista de exhibición, girar todo el grupo sobre X para que la mitad delantera quede horizontal.

## Piezas
| id | Cant. | Plano | Función |
|---|---|---|---|
| M | 1 | 90 × 120, solapas 10 | Tienda sobre el lomo; solapas en la base, a 50 mm del lomo |
| T | 1 | 90 × 90, solapas 15 | Entre M y la mitad trasera |
| D | 1 | 90 × 90, solapas 15 | Entre M y la mitad delantera |
| 1–9 | 9 | 52 × 56 | Hechos: T = 1, 2, 3 · M = 4, 5, 6 · D = 7, 8, 9 (izquierda, centro, derecha) |
| B1, B2 | 2 | 200 × 149 | Mitades delantera y trasera, separadas 2 mm |
| B3 | 1 | 200 × 40 | Lomo exterior |

Parámetros: M tiene `h = 20, r = 50`; T y D tienen `h = 18, r = 30`. `w = 45` es el semiancho.

## Movimiento
Todo depende solo de `apertura`. No animar piezas por separado.

```js
const UNI = { T: { h: 18, r: 30, v: [30, 80] }, M: { h: 20, r: 50, v: [50, 50] }, D: { h: 18, r: 30, v: [80, 30] } };
function pose(apertura) {
  const t = apertura * Math.PI / 360, w = 45;
  const f = [0, Math.sin(t), Math.cos(t)];            // mitad delantera
  const b = [0, -Math.sin(t), Math.cos(t)];           // mitad trasera
  const mas = (...p) => [0, 1, 2].map(i => p.reduce((s, [k, v]) => s + k * v[i], 0));
  const X = [1, 0, 0], Z = [0, 0, 1], R = { f, b };
  for (const id in UNI) {
    const { h, r, v } = UNI[id];
    const O = mas([v[0], f], [v[1], b]);              // vértice de la cruz
    const k = h * Math.cos(t) / w;
    const q = -2 * h * Math.cos(t) / (1 + k * k), p = w + k * q;
    const u = { O };
    for (const [n, s] of [['der', 1], ['izq', -1]]) {
      const E = mas([1, O], [s * p, X], [q, Z]);      // punta hundida del costado
      const A = mas([1, O], [-h, f], [s * w, X]);     // esquina de la cara trasera
      const C = mas([1, O], [-h, b], [s * w, X]);     // esquina de la cara delantera
      u[n] = { E, A, C,
        ex: mas([1 / h, A], [-1 / h, E]),             // "arriba" de la tarjeta lateral
        ey: mas([1 / w, E], [-1 / w, O]) };           // "afuera" de la tarjeta lateral
    }
    R[id] = u;
  }
  return R;
}
```

Caras de cada tienda (todas rígidas):
- Delantera, pentágono: `O - r*b ∓ w*X`, `C_der`, `O`, `C_izq`.
- Trasera, pentágono: igual, con `f` en lugar de `b` y `A` en lugar de `C`.
- Cuatro triángulos hundidos: `O, E, A` y `O, E, C` a cada lado.

Tarjetas:
- Centro: pegada a la cara delantera. Su borde inferior está en `O + (bajo - r) * b` y sube en dirección `b`; va centrada en X. `bajo` es 2 en T y D, y 32 en M.
- Lados: pegadas al triángulo `O, E, A`. Cada punto es `O + x*ex + y*ey`, con `x` de 2 a 58 y `y` de 12 a 64.
- Separarlas 0,3 a 0,6 mm de su cara, hacia quien mira, para evitar parpadeo.

Al cerrar por debajo de 8° las capas se tocan, como en papel. Limitar la animación a un mínimo de 8° o separar las capas.

## Formas libres
Se editan las tarjetas, no las tiendas.
1. El usuario elige, sube (SVG) o dibuja una forma.
2. Convertirla en un polígono cerrado, sin cruces ni huecos.
3. Ajustarla a un cuadro de 52 × 56.
4. Unirla con `pie_en_tarjeta` del sitio donde va, mediante un puente (envolvente convexa del pie y un círculo de radio 8 en el centroide de la forma), y recortar todo a 52 × 56.
5. Validar: un solo polígono y pie completo.

No permitir tarjetas de más de 52 × 56: con tamaños mayores, las laterales de atrás atraviesan la base.

## Campos editables
- Por hecho: fecha, imagen, título, color, forma. Texto largo: panel lateral al seleccionarlo.
- Generales: título (B1), texto o portada interior (B2), portada exterior, colores de T, M y D.
- Con menos de 9 hechos, ocultar tarjetas; las tres tiendas siempre se conservan.

## Interacción
Deslizador de apertura, giro de cámara y clic en una tarjeta para acercarla. Orden: de atrás hacia adelante y de izquierda a derecha.

## Exportación
PDF carta al 100 %: corte (rojo), monte (azul), valle (morado), pegante (amarillo), sitio de tarjeta (verde claro). Incluir la regla de 50 mm.

## Pruebas de aceptación
- `pose()` coincide con `poses_de_control` a 30, 60, 90, 120, 150 y 180 grados (tolerancia 0,001).
- En toda apertura: |OE| = 45, |EA| = |EC| = h. Ninguna cara se estira.
- A 180° todo queda en el plano de la base.
- Cerrada, ninguna tarjeta pasa de 144 mm desde el lomo ni de 87 mm desde el centro.
- Entre 8° y 176° ninguna tarjeta atraviesa la base, las tiendas ni otra tarjeta.
