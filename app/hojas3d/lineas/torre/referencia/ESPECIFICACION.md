# Torre del tiempo: especificación para la plataforma

Tarjeta de 150 × 150 mm que al abrirse levanta tres pisos de cajas con ventana: 6 hechos. Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm. `referencia/torre.py` contiene fórmulas y pruebas (Python + shapely + numpy). No redibujar ni estimar medidas.

## Convenciones
- mm y grados. Mundo: x derecha, y hacia quien mira, z arriba. El lomo es la recta x = 0, z = 0.
- `bisagra_y` se mide desde el borde de atrás de la tarjeta.
- La mitad izquierda es el espejo en x de la derecha.
- Three.js: `(x3, y3, z3) = (x, z, y)`. Este cambio de ejes invierte la orientación de las caras: usar `DoubleSide` o invertir el orden de los vértices.

## Estructura
Cada piso es una pieza plana de `2a × (2a + 45)`, con franjas `15 | a | 15 | a | 15` (pestaña 1, frente, arriba, atrás, pestaña 2). Se dobla en las cuatro líneas y se cierra con las pestañas: queda un tubo de sección `a × 15`. El corte central lo separa en dos celdas unidas solo por una bisagra.

| Piso | a | Tipo | Bisagra | Forma en planta |
|---|---|---|---|---|
| C1 | 70 | F | panel frontal | V abierta hacia quien mira |
| C2 | 60 | T | panel trasero | V invertida |
| C3 | 50 | F | panel frontal | V abierta hacia quien mira |

## Movimiento
Un solo control: `apertura` de 0 (cerrada) a 180 (abierta). Todo lo demás se calcula; no hay animaciones independientes por piso.

```js
// lado: +1 derecha, -1 izquierda. alfa = 60.
function pose(cajas, alfa, apertura, lado) {
  const a = alfa * Math.PI / 180, t = apertura * Math.PI / 360;
  const S = Math.sin(a), C = Math.cos(a);
  const p = [lado * Math.sin(t), 0, Math.cos(t)];        // dirección de la página
  let base = [0, 0, 0];
  return cajas.map(n => {
    const g = n.sg;
    const u = [S * p[0], C * g, S * p[2]];               // a lo largo del brazo
    const w = [C * p[0], -S * g, C * p[2]];              // fondo de la caja
    let c = [0, -g * S * Math.cos(t), C];                // altura de la caja
    const m = Math.hypot(...c); c = c.map(v => v / m);
    const o = [base[0], base[1] + n.bisagra_y, base[2]]; // pie de la bisagra
    base = base.map((v, i) => v + n.lado * c[i]);
    return { id: n.id, o, u, w, c };
  });
}
```

Cada punto de la caja es `o + s*u + q*w + h*c`, con `s` en 0..a, `q` en 0..15 y `h` en 0..a.
- Bisagra: `s = 0, q = 0`.
- Cara de abajo: `h = 0`. Cara de arriba: `h = a`.
- Tipo F: frente en `q = 0`, atrás en `q = 15`. Tipo T: frente en `q = 15`, atrás en `q = 0`.
- Cada tapa de la cubierta: `x*p + (0, y, 0)`, con `x` y `y` en 0..150.
- Hecho: pegado al panel trasero, por dentro, centrado, de lado `a - 4`.

Los paneles no se deforman: solo cambian los ángulos entre ellos. Para evitar parpadeo al cerrar, separar cada capa 0,25 mm.

## Formas libres
Solo cambia la ventana. No modificar dobleces, pestañas, cortes centrales ni bisagra.
1. El usuario elige, sube (SVG) o dibuja una forma.
2. Convertirla en un polígono cerrado, sin cruces. Si tiene islas interiores, avisar que se caerán al recortar.
3. Escalarla y centrarla en un cuadro de `a - 20`. Ver `ajustar()`.
4. Validar que conserve 10 mm de marco en los cuatro lados.

Cada ventana puede tener una forma distinta.

## Cantidad de pisos
Usar solo `configuraciones_validas`: 2 pisos (4 hechos), 3 pisos (6) o 4 pisos (8). Con 4 pisos, `alfa` pasa a 65 para que la torre quepa cerrada. Para cualquier otra combinación, ejecutar `revisar()` y aceptar solo si `cabe` es verdadero.

## Campos editables
- Por hecho: fecha, imagen, título, color de la caja, forma de la ventana. Texto largo: panel lateral al seleccionarlo.
- Generales: título y texto de los forros (B3, B4), portada (B1), colores.

## Interacción
Deslizador y arrastre para abrir y cerrar, giro de cámara, y clic en una celda para acercarse al hecho. Orden de lectura: de abajo hacia arriba y de izquierda a derecha.

## Exportación
PDF carta al 100 %: corte (rojo), doblez (azul), pegante (amarillo). Las guías editables no se imprimen. Incluir la regla de 50 mm.

## Pruebas de aceptación
- Los vectores de `pose()` para la derecha coinciden con `poses_de_control` a 0, 45, 90, 135 y 180 grados (tolerancia 0,001).
- En toda apertura, la bisagra de cada piso es la misma recta calculada desde la izquierda y desde la derecha.
- Cerrada (0°): la torre llega a 140,8 mm del lomo y no sale de los 150.
- Abierta (180°): pisos verticales, altura total de 180 mm.
- Cada celda izquierda queda con x <= 0 y cada celda derecha con x >= 0.
