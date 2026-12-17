# Teclado y hoja: el borde superior salía por arriba (B1 del pase de Impeccable sobre `5ccaded4`)

17 de diciembre de 2026. Hallazgo B1 del pase de Impeccable sobre `main` = `5ccaded4`: al abrir o cerrar el teclado, la hoja sale por arriba de la pantalla, en 20 de 28 hojas. La evidencia original (video, tira y medidas tras el pintado) está en las notas de la auditoría, fuera del repositorio. Aquí están la causa, el arreglo y las medidas de antes y después.

## Causa raíz

iOS no avisa del teclado con un solo `resize` del viewport visual: manda varios, de forma progresiva. En `5ccaded4`:

1. Con cada aviso, el efecto `lift` volvía a fijar el objetivo del `bottom` de la hoja (de 0 a 336 px) con el spring `sheet`.
2. El alto del área se interpolaba por otro camino:
   - el `ResizeObserver` lo arrancaba un cuadro tarde;
   - mientras se interpolaba, el máximo nuevo no se escribía (`if (resizing.current) return`) y los resizes se ignoraban.
3. Así, los avisos 2 a 5 no cambiaban el objetivo del alto. El `bottom` subía hasta 336 px y el alto seguía hacia el objetivo del primer aviso. Solo al terminar se volvía a medir y arrancaba una segunda interpolación.
4. Resultado: el borde superior llegaba a −171/−194 px, una excursión de hasta 264 px. Con un solo aviso casi no pasaba.

Un primer intento, que volvía a fijar el objetivo del alto con su propio spring en el mismo commit, dejó 46–92 px. Los dos springs se desfasaban: a los 60 ms el borde llevaba el 35 % de su recorrido y el alto, el 18 %.

Con «Reducir movimiento», la causa era otra. Cuando iOS desplaza el viewport visual (`offsetTop`), el `bottom` llegaba en un render de React un cuadro después del evento. En ese cuadro, la hoja se veía desplazada lo que se movió la página.

## Arreglo (`src/components/ui/bottom-sheet.tsx`)

- Cuando el teclado cambia el máximo, el alto nuevo se mide en el mismo commit y queda **enganchado al spring del borde inferior**: en cada cuadro recorre la misma fracción. Con cada aviso, los dos retoman juntos desde su valor actual. Si el borde no se mueve, el alto conserva su propio spring (cambios de contenido, como Anotar ↔ «Cómo se pagó»).
- El spring mueve solo lo que tapa el teclado. El desplazamiento del viewport visual (`offsetTop`) se resta en el mismo cuadro, sin spring.
- Los avisos de `visualViewport` se aplican antes del pintado (`flushSync`).
- Con «Reducir movimiento», todo es inmediato.

## Medidas (arnés con vite y Playwright, 375×667, Chromium y WebKit)

El arnés monta las hojas reales (Meta, Presupuesto y Patrimonio) y simula 5 avisos progresivos de `visualViewport`, 50 ms entre uno y otro, con un teclado de 336 px. Tras cada pintado registra el borde superior visible de la hoja.

| | Abrir: borde superior mínimo | Cerrar: borde superior mínimo |
| --- | --- | --- |
| `5ccaded4` (reposo en 68 px) | −171 a −194 px en las 6 combinaciones | 1 px en Meta de WebKit (bajaba hasta 298 y volvía); 65–68 en el resto |
| Después | 68 px en las 6 | 67–68 px en las 6 |
| Después, con «Reducir movimiento» | 68 px | 68 px |
| Desplazamiento del viewport visual (72 y 144 px), con el teclado abierto | antes: −4 px con movimiento reducido y −19/−40 px sin él | después: 68 px en todos |

**Desplazamientos al enfocar (M1)**, mismo arnés: se enfoca cada campo y llegan los 5 avisos.
- Después: una sola ráfaga, al terminar, en todos los campos de las tres hojas.
- `5ccaded4`: dos ráfagas en Presupuesto y en tres de los cuatro campos de Patrimonio (Chromium).
- En ningún caso el campo quedó bajo el pie o el teclado.

Tiras de cuadros, dibujadas con las posiciones medidas (no son capturas):

- `tira-abrir-chromium-patrimonio.png`: Patrimonio, abrir el teclado (Chromium).
- `tira-abrir-webkit-meta.png`: Meta, abrir el teclado (WebKit).
- `tira-cerrar-webkit-meta.png`: Meta, cerrar el teclado (WebKit).

## Pruebas

`src/components/ui/bottom-sheet-height.test.tsx`:

- Cinco avisos progresivos al abrir y al cerrar: el borde superior se queda en su reposo en cada cuadro.
- Lo mismo con «Reducir movimiento», sin interpolaciones.
- El desplazamiento del viewport visual corrige el borde en el mismo commit, sin spring.

Las dos primeras pruebas y la del desplazamiento fallan con `5ccaded4`. Se actualizaron tres pruebas del #210: el alto ya no lleva un spring propio con el teclado, va enganchado al del borde. El doble de `offsetHeight` ahora respeta el máximo escrito, como el navegador.

## Fuera de este PR

- **M2** (a 375, el campo enfocado queda 8–36 px bajo el pie). Con el teclado abierto, el área de la hoja mide 235 px y el pie fijo ocupa 148–195. En los 40–87 px que quedan no caben la etiqueta y el campo, y la regla vigente (`revealDelta`) da prioridad a la etiqueta. Corregirlo pide más sitio: por ejemplo, que el pie vuelva al flujo con el teclado cuando el área es corta, como ya pasa con el texto ampliado. Es una decisión de diseño, no un arreglo del mismo mecanismo.
- **M3** (la perilla del segmentado en WebKit), **M4** y **P3** (contraste): son otros mecanismos.

## Sin verificar

No hay iPhone. Que iOS mande los avisos como los simula el arnés y que el resultado se vea así en Safari y en la PWA queda **[V]**:

1. Abrir Anotar en la PWA y tocar el monto: el encabezado «Anotar gasto» no sale de la pantalla ni baja y vuelve.
2. Cerrar el teclado (tocar fuera, o «OK»): el borde superior no salta.
3. Lo mismo con «Reducir movimiento» activado, en liquidar y en crear presupuesto.
4. Enfocar campos más abajo con el teclado abierto: la hoja se desplaza una sola vez.
