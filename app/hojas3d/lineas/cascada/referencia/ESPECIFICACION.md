# Cascada del tiempo: especificación para la plataforma

Tarjeta de 130 × 210 mm (con 4 fichas). Una tira pasa bajo una banda fija, da la vuelta sobre su borde superior y baja por delante con las fichas pegadas por su borde superior. Al halar la lengüeta hacia abajo, la parte delantera sube: la ficha de encima llega al borde de la banda, se voltea hacia arriba y cae boca abajo sobre la zona del título. Así se ve la siguiente. Al final aparece un mensaje impreso en la tira.

Fuente de verdad: `modelo.json`. Los SVG de `svg/` son las mismas piezas en mm (versión de 4 fichas). `referencia/cascada.py` contiene fórmulas y pruebas. No redibujar ni estimar medidas.

## Convenciones
- mm y grados. Mundo: X derecha, Y arriba, Z hacia quien mira. Coincide con Three.js.
- La base está en Z = 0, con su borde inferior en Y = 0 y su centro en X = 0.
- Ficha en coordenadas locales: `x` de −50 a 50 y `r` = distancia desde su borde superior, de 0 a 75.
- `u` = cuánto se ha halado la lengüeta, de 0 a `recorrido`.
- Piezas planas: `x` a la derecha y `v` hacia abajo desde el borde superior.

## Fórmulas (N = número de fichas, de 3 a 6)
| Valor | Fórmula | N = 4 |
|---|---|---|
| Parte delantera de la tira | 10·N + 80 | 120 |
| Borde superior de la banda, `yE` | delantera + 5 | 125 |
| Alto de la base | yE + 85 | 210 |
| Inicio del giro de la ficha k, `a_k` | 10·(k − 1) + 1 | 1, 11, 21, 31 |
| Recorrido total | 10·(N − 1) + 11 | 41 |
| Mensaje final en la tira (`c`) | de 10·N + 8 a 10·N + 60 | 48 a 100 |

## Movimiento
Un solo control: `u`. Nada se anima por separado.

```js
function params(N) {
  const frente = 10 * N + 80, yE = frente + 5;
  return { N, frente, yE, alto: yE + 85, recorrido: 10 * (N - 1) + 11,
           a: Array.from({ length: N }, (_, i) => 10 * i + 1) };
}
const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// Ficha k (1 = la de encima). Devuelve la bisagra (y, z) y el giro theta (0 = boca arriba, 180 = caída).
function ficha(k, u, p) {
  const a = p.a[k - 1], T = 0.3, z0 = 0.6 + (2 * p.N - k + 1) * T, z1 = 0.6 + k * T;
  if (u <= a) return { y: p.yE - (a - u), z: z0, theta: 0 };
  const th = 180 * suave((u - a) / 8), b = Math.max(0, (th - 90) / 90);
  return { y: p.yE, z: z0 + (z1 - z0) * b, theta: th };
}
function puntoFicha(k, u, p, x, r) {
  const f = ficha(k, u, p), t = f.theta * Math.PI / 180;
  return [x, f.y - r * Math.cos(t), f.z + r * Math.sin(t)];
}
// Punto de la tira con coordenada c (0 = doblez de la vuelta en reposo). Delante sobre la banda o detrás bajo ella.
function puntoTira(c, u, p) {
  const d = c - u;
  return d >= 0 ? [p.yE - d, 0.45] : [p.yE + d, 0.15];
}
```

Las capas Z (`0.3` por ficha) evitan el parpadeo y garantizan que una ficha que gira nunca atraviese otra. La pila sin girar queda unos 1,2 mm más alta que la girada; es intencional.

Superficies:
- **Base:** rectángulo de 130 × alto. Zona de título: Y de yE + 2 a yE + 71, X de −48 a 48.
- **Banda:** X de −65 a 65, Y de yE − 20 a yE, Z de 0 a 0,4.
- **Tira delantera:** X de −50 a 50, de `puntoTira(u)` hasta `puntoTira(frente)`. Mensaje final en su rango de `c`.
- **Lengüeta:** 70 mm de ancho, centrada. Va de yE − 20 hacia abajo y baja `u`; en reposo sobresale 25 mm de la base.
- **Fichas:** cara frontal con normal `(0, sin θ, cos θ)`; el reverso, con la opuesta. Con θ > 90 se ve el reverso.

## Interacción
- Arrastrar la lengüeta hacia abajo y botón «Siguiente», que suma 10 a `u` hasta la próxima ficha.
- Reiniciar llevando `u` a 0 de forma animada, en orden inverso.
- Clic en una ficha caída: ver su reverso de cerca.
- Las fichas de abajo asoman 10 mm: mostrarlas como vista previa con su fecha.

## Formas libres
Se edita la forma de las fichas.
1. El usuario elige, sube (SVG) o dibuja una forma. Convertirla en un polígono cerrado, sin cruces ni huecos.
2. Ajustarla a 100 × 75, centrada.
3. Unirla con el pie (rectángulo x 20–80, r 0–10) mediante la envolvente convexa del pie y un círculo de radio 10 en el centroide de la forma. Recortar todo a 100 × 75.
4. Validar: un solo polígono y pie completo.

No permitir fichas de más de 100 × 75: al caer no cabrían en la zona del título. Recomendar la misma forma en todas.

## Campos editables
- Por ficha: fecha, imagen, título, color, forma y reverso (pregunta, dato o fuente).
- Generales: título de la base, mensaje final, color de la tira, número de fichas (3 a 6).

## Exportación
PDF carta al 100 %: corte (rojo), doblez (azul), pegante (amarillo). Los reversos van como piezas R aparte, de 96 × 71, porque casi nadie imprime a doble cara. Su contenido se gira 180° respecto al frente: después de caer, la ficha queda con el borde superior abajo. Incluir la regla de 50 mm.

## Pruebas de aceptación
- `ficha()` coincide con `poses_de_control` (tolerancia 0,001).
- Las fichas giran en orden 1, 2, … y nunca dos a la vez.
- En toda `u`, ningún punto de una ficha que gira queda por debajo de una ficha plana en la misma zona.
- En reposo, el mensaje final está tapado. Con `u` = recorrido, todo se ve.
- Con la base de `params(N).alto`, las fichas caídas no salen de la base.
