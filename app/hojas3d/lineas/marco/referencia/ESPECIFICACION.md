# Marco del tiempo: especificación para la plataforma

Tarjeta de 150 × 200 mm cerrada. Al abrirla, un marco sube 15 mm sobre la base, dos cajas avanzan desde el lomo y entre ellas queda tenso un hilo con una figura que gira. Lleva 4, 6 u 8 hechos. Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm. `referencia/marco.py` contiene fórmulas y pruebas (Python + numpy + shapely). No redibujar ni estimar medidas.

## Convenciones
- mm y grados. Mundo: X derecha, Y arriba, Z hacia quien mira. Coincide con Three.js. El lomo es el eje Y.
- `d` = distancia al lomo. `v` = altura en las piezas, de 0 (arriba) a 200 (abajo): `Y = 100 - v`.
- `apertura`: 0 cerrada, 180 plana. Vista inicial recomendada: 120.

## Movimiento
Dos controles: `apertura` y `alfa` (giro de la figura). Nada más se anima por separado.

```js
function pose(apertura, alfa) {
  const t = apertura * Math.PI / 360, a = alfa * Math.PI / 180, ALTO = 15, CAJA = 50;
  const lado = s => {
    const p = [s * Math.sin(t), 0, Math.cos(t)];                    // dirección de la base
    return { p, C: [CAJA * p[0], 0, CAJA * p[2] + ALTO] };          // doblez caja-marco
  };
  return {
    der: lado(1), izq: lado(-1),
    H: [0, 0, ALTO],                                                // unión de las mitades del marco
    F: [0, 0, ALTO + 2 * CAJA * Math.cos(t)],                       // arista de las cajas = hilo
    fig: [Math.sin(a), 0, Math.cos(a)]                              // dirección "x" de la figura
  };
}

// La figura gira libre entre 50 y 130 grados de apertura. Fuera de ahí se alinea para no chocar.
function alfaSegura(apertura, alfa) {
  if (apertura >= 50 && apertura <= 130) return alfa;
  const cerrar = apertura < 50;
  const meta = cerrar ? Math.round(alfa / 180) * 180 : Math.round((alfa - 90) / 180) * 180 + 90;
  const k = cerrar ? Math.max(0, (apertura - 40) / 10) : Math.max(0, (140 - apertura) / 10);
  return meta + (alfa - meta) * k;
}
```

Posición de cada superficie, para cada lado (con su `p` y su `C`):
- Base: `d * p`, `d` de 0 a 150, `v` de 0 a 200. Las tarjetas van pegadas a ella.
- Marco: `d * p + (0, 0, 15)`, con los brazos de `marco.brazos`. Siempre paralelo a la base.
- Pata: de `125 * p` a `125 * p + (0, 0, 15)`, `v` de 40 a 160.
- Costilla: de `(0, 0, 0)` a `H`, `v` de 25 a 40 y de 160 a 175.
- Frente de la caja: de `C` a `F`, en los tramos `v` de cada caja. Mide siempre 50.
- Pared de la caja: de `50 * p` a `C`, en `v_pared`.
- Hilo: recta vertical en `F`, de `v = 40` a `v = 160`.
- Figura: el punto `(x, y)` de la forma está en `F + x * fig`, con `Y = -y`. Centro en `v = 100`.

Las solapas y pestañas pegadas no hace falta dibujarlas en 3D. Separar las capas 0,25 mm para evitar parpadeo.

## Giro de la figura
- Arrastrar o tocar la figura le da velocidad; frenado suave (por ejemplo, `vel *= 0.98` por cuadro).
- Guardar `alfa` libre y dibujar siempre con `alfaSegura(apertura, alfa)`.
- Cara frontal visible con `alfa` cerca de 90. La cara trasera lleva su propia imagen, sin texto invertido.

## Formas libres
Se editan la figura giratoria y las fichas de fecha. No modificar marco, cajas ni costillas.
1. El usuario elige, sube (SVG) o dibuja una forma.
2. Convertirla en un polígono cerrado, sin cruces ni huecos.
3. Figura: mover el centro de masa a `x = 0`, escalar para que no pase de 30 mm a cada lado ni de 90 mm de alto, y centrar en altura. Ver `centrar()`.
4. Validar que el hilo cruce la forma en un tramo de al menos 15 mm, para que haya dónde pegarlo.
5. Fichas de fecha: máximo 26 × 26 mm, centradas en `d = 117.5`, a la altura de su tarjeta. Con 8 hechos, máximo 26 × 24.

No permitir figuras más anchas: al cerrar se saldrían de la tarjeta.

## Campos editables
- Por hecho: fecha, título, imagen, texto breve, color. Texto largo: panel lateral al seleccionarlo.
- Generales: título, subtítulo, dos caras de la figura, colores de marco, cajas y base, portada.
- Cantidad de hechos: 4, 6 u 8, con las posiciones de `tarjetas` (clave = hechos por lado).

Orden de lectura: lado izquierdo de arriba hacia abajo y luego lado derecho.

## Exportación
PDF carta al 100 %: corte (rojo), monte (azul), valle (morado), pegante (amarillo). La segunda cara de la figura se exporta en espejo. Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- `pose()` coincide con `poses_de_control` a 0, 45, 90, 135 y 180 grados (tolerancia 0,001).
- En toda apertura: |F − C| = 50, |C − 50p| = 15 y el marco es paralelo a la base.
- Con `alfaSegura`, la figura no atraviesa el marco ni la base en ninguna apertura.
- Cerrada: marco a 140 mm del lomo, cajas a 115 y figura a 145 como máximo.
- Plana (180°): frente de las cajas y marco quedan a 15 mm de la base.
