# Teatro del tiempo: especificación para la plataforma

Tarjeta de 150 × 200 mm cerrada. Al abrirla se levantan dos teatros con ventanas y tres planos de profundidad, dos cajas en el lomo y una figura que cuelga de un hilo. Lleva 2, 4 o 6 hechos. Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm (versión de 4 hechos). `referencia/teatro.py` contiene fórmulas y pruebas (Python + numpy + shapely). No redibujar ni estimar medidas.

## Convenciones
- mm y grados. Mundo: X derecha, Y arriba, Z hacia quien mira. Coincide con Three.js. El lomo es el eje Y.
- `v` = altura en las piezas, de 0 (arriba) a 200 (abajo): `Y = 100 - v`.
- `apertura`: 0 cerrada, 180 plana. Vista inicial recomendada: 90, con la cámara un poco por encima. A 90 la profundidad es máxima.

## Movimiento
Cada punto tiene dos coordenadas fijas, `a` y `b`, que nunca cambian. Solo giran las direcciones de las dos mitades de la base.

```js
function dirs(apertura) {
  const t = apertura * Math.PI / 360;
  return { I: [-Math.sin(t), 0, Math.cos(t)], D: [Math.sin(t), 0, Math.cos(t)] };
}
// lado: 'izq' o 'der'. a = distancia al lomo sobre su propia base; b = avance en la dirección de la otra base.
function punto(lado, a, b, v, apertura) {
  const { I, D } = dirs(apertura), p = lado === 'izq' ? I : D, q = lado === 'izq' ? D : I;
  return [a * p[0] + b * q[0], 100 - v, a * p[2] + b * q[2]];
}
// La figura gira libre entre 50 y 130 grados. Fuera de ahí se alinea para no chocar.
function alfaSegura(apertura, alfa) {
  if (apertura >= 50 && apertura <= 130) return alfa;
  const cerrar = apertura < 50;
  const meta = cerrar ? Math.round(alfa / 180) * 180 : Math.round((alfa - 90) / 180) * 180 + 90;
  const k = cerrar ? Math.max(0, (apertura - 40) / 10) : Math.max(0, (140 - apertura) / 10);
  return meta + (alfa - meta) * k;
}
```

Superficies de cada lado (`punto(lado, a, b, v, apertura)`):

| Superficie | a | b | v |
|---|---|---|---|
| Base | 0 a 150 | 0 | 0 a 200 |
| Fondo (E) | 28 a 118 | 0 (+0,5) | 42 a 158 |
| Silueta (S) | 28 a 118 | 12,5 | 42 a 158 |
| Frente (D) | 28 a 118 | 25 | 42 a 158 |
| Pared interior | 28 | 0 a 25 | 42 a 158 |
| Pared exterior | 118 | 0 a 25 | 42 a 158 |
| Cara de la caja de arriba (C1) | 50 | 0 a 50 | 10 a 40 |
| Cara de la caja de abajo (C2) | 50 | 0 a 50 | 160 a 190 |
| Oreja de arriba | 50 a 62 | 25 | 24 a 42 |
| Oreja de abajo | 50 a 62 | 25 | 158 a 176 |

En las piezas D, S y E, vistas de frente, `x` va de 0 a 90 e `y` de 0 a 116, con `v = 42 + y`. Lado izquierdo: `a = 118 - x`. Lado derecho: `a = 28 + x`. Así los textos nunca salen invertidos.

Hilo: recta vertical en `punto('izq', 50, 50, v)`, de `v = 40` a `v = 160`. Figura: el punto `(x, y)` de la forma está en el hilo más `x * [sin(alfa), 0, cos(alfa)]`, con `Y = -y`.

No animar piezas por separado: todo sale de `punto()`. Crear los vértices con esa función en cada cuadro, o actualizar la matriz de cada superficie. A 0° y 180° las capas coinciden: limitar la animación a 2°–178° o separar las capas 0,25 mm.

## Ventanas, siluetas y fondos
- Las medidas por cantidad de hechos están en `frente["1"]`, `["2"]` y `["3"]` (hechos por teatro). Rectángulos como `[x0, y0, x1, y1]`.
- Abertura de la silueta: la ventana agrandada 3 mm por lado, menos la silueta. Ver `capa()`.
- La imagen de fondo debe cubrir toda la ventana más 5 mm por lado, porque al mirar de costado se ve más allá del borde.

## Formas libres
Se editan ventanas, siluetas y figura colgante. No modificar paredes, orejas, cajas ni dobleces.
1. El usuario elige, sube (SVG) o dibuja una forma. Convertirla en un polígono cerrado, sin cruces ni huecos.
2. **Ventana:** encajarla en su rectángulo. Ver `encajar()`.
3. **Silueta:** debe tocar el borde de abajo de la abertura. Si tiene partes sueltas, unirlas al suelo o avisar que se caerán al recortar. Alto recomendado: hasta 55 % de la abertura; máximo 80 %.
4. **Figura:** centro de masa en `x = 0`, máximo 15 mm a cada lado y 60 mm de alto. Ver `centrar()`.

## Campos editables
- Por hecho: fecha, título, imagen de fondo, silueta, color, forma de ventana. Texto largo: panel lateral al seleccionarlo.
- Generales: título y subtítulo (base), dos textos de la base, cuatro rótulos de época en las cajas, figura de dos caras, colores.

Orden de lectura: teatro izquierdo de arriba hacia abajo y luego el derecho.

## Interacción
Deslizador de apertura, giro de cámara, clic en una ventana para acercarse y giro de la figura al tocarla. Un leve movimiento de cámara al pasar el cursor hace visible la profundidad entre los tres planos.

## Exportación
PDF carta al 100 %: corte (rojo), monte (azul), valle (morado), pegante (amarillo). La segunda cara de la figura se exporta en espejo. Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- `dirs()` y `punto()` coinciden con `poses_de_control` a 1, 45, 90, 135 y 180 grados (tolerancia 0,001).
- En toda apertura: frentes de 90 mm, paredes de 25 y caras de las cajas de 50.
- A 90°: paredes perpendiculares a la base y 25 mm de fondo.
- Cerrada: teatros a 143 mm del lomo, cajas a 100 y figura a 115 como máximo.
- Con `alfaSegura`, la figura no atraviesa los frentes en ninguna apertura.
