# Teclado y hoja: el borde superior salía por arriba (B1 del pase de Impeccable sobre `5ccaded4`)

17 de diciembre de 2026. Hallazgo B1 del pase de Impeccable sobre `main` = `5ccaded4`: al abrir o cerrar el teclado, la hoja sale por arriba de la pantalla, en 20 de 28 hojas. La evidencia original (video, tira y medidas tras el pintado) está en las notas de la auditoría, fuera del repositorio. Aquí están la causa, el arreglo y las medidas de antes y después.

## Causa raíz

iOS no avisa del teclado con un solo `resize` del viewport visual: manda varios, de forma progresiva. En `5ccaded4`:

1. Con cada aviso, el efecto `lift` volvía a fijar el objetivo del `bottom` de la hoja (de 0 a 336 px) con el spring `sheet`.
2. El alto del área se interpolaba por otro camino:
   - el `ResizeObserver` lo arrancaba un cuadro tarde;
   - mientras se interpolaba, el máximo nuevo no se escribía (`if (resizing.current) return`) y los resizes se ignoraban.
3. Así, los avisos 2 a 5 no cambiaban el objetivo del alto. El `bottom` subía hasta 336 px y el alto seguía hacia el objetivo del primer aviso. Solo al terminar se volvía a medir y arrancaba una segunda interpolación.
4. Resultado: el borde superior llegaba a −189 px en la auditoría (−171 a −194 px en el arnés), una excursión de hasta 264 px. Con un solo aviso casi no pasaba.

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

## Revisión 1 del #213

- **MAYOR 1.** Si iOS desplaza el viewport visual con el spring en marcha, cambia el máximo, pero `lift` no reinicia su spring. El alto, enganchado de nuevo, contaba la fracción desde el inicio del spring y saltaba (unos 84 px). Ahora se engancha desde el valor que tiene el borde en ese momento.
- **MAYOR 2.** Al cerrar con el teclado abierto y el viewport desplazado, el desplazamiento pasaba a 0 en el commit del cierre y la hoja subía de golpe 72 px en el primer cuadro de la salida. Ahora conserva el desplazamiento durante la salida y baja de forma continua.
- **NIT 1.** Si el alto no cambia y venía interpolándose, termina con `finish()`, así el desplazamiento pendiente se hace una sola vez y no queda colgado.
- Cada MAYOR tiene una prueba que falla con `c9a6ccdb`. Las dos también fallan con `5ccaded4`; en la de MAYOR 2 es porque `5ccaded4` no restaba el desplazamiento del viewport, no porque la hoja subiera.

### Qué pruebas fallan con `5ccaded4`

En `bottom-sheet-height.test.tsx` fallan 7, con `bottom-sheet.tsx` de `5ccaded4`:
- el alto baja con el mismo spring que el borde;
- cinco avisos al abrir y al cerrar;
- el desplazamiento del viewport, sin spring;
- el desplazamiento con el spring en marcha;
- `holdKey` al cerrar el teclado;
- M2 del #210;
- cerrar con el viewport desplazado.

La de «Reducir movimiento» pasa con `5ccaded4`: en jsdom no hay cuadro de retraso. Ese caso lo cubre la prueba del desplazamiento y lo midió el arnés: −4 px antes, 68 px después.

En `segmented.test.tsx` falla 1 con `5ccaded4`, la de M3: la perilla arrancaba con ancho 0.

## M3 · La perilla de Base/Escenarios en WebKit [V]

En los datos de la auditoría (`ui/webkit-seg.json`), tras el clic la perilla **desaparece** unos 180 ms y reaparece a media carrera: 154 px de ancho a 390 y 96 px a 1440, creciendo hasta 176 y 207. Encaja con una perilla que retoma (`persistKey`) desde (0, 0) con ancho 0. Es lo que mide `getBoundingClientRect` si, al desmontar la página vieja, su árbol ya está oculto con `display: none`, como hace Suspense al navegar.

Arreglo (`segmented.tsx`):
- al cambiar de valor, se guarda el punto de partida de la perilla;
- al desmontar, solo se sustituye si la medida es real (ancho mayor que 0);
- así, la página nueva retoma desde «Base» y no desde ancho 0.

Prueba en `segmented.test.tsx`: falla con `5ccaded4` y pasa ahora. Que WebKit oculte la página vieja antes de desmontarla es la explicación que encaja con los datos, pero no la pude ver en la app real: **queda [V]**, en Safari y en la PWA, con Proyecciones.

## M4 y P3 · Contraste

| | Antes | Después |
| --- | --- | --- |
| «Copia», «No copia» (11 px) y su texto (13 px), en claro | 4,30:1 (`text.secondary` sobre `surface.sunken`) | 4,63:1 (sobre `surface.raised`) |
| Lo mismo, en oscuro | 5,59:1 | 6,28:1 |
| Primario en hover, en oscuro | 4,33:1 (`#487A61`) | 4,56:1 (`#46765E`, sigue siendo más claro que el primario) |

- M4 usa un token que ya existe (`surface.raised`) y no agrega colores.
- P3 cambia el valor del token `action.primaryHover` en oscuro (DESIGN_SYSTEM, con constancia).
- Medido con los colores calculados en el arnés.
- Capturas: `atajo-copia-{light,dark}-{antes,despues}.png` y `primario-hover-oscuro-{antes,despues}.png`.

## Fuera de este PR

- **M2** (a 375, el campo enfocado queda 8–36 px bajo el pie). Con el teclado abierto, el área de la hoja mide 235 px y el pie fijo ocupa 148–195. En los 40–87 px que quedan no caben la etiqueta y el campo, y la regla vigente (`revealDelta`) da prioridad a la etiqueta. Está **pendiente de la decisión de los fundadores**.

## Sin verificar

No hay iPhone. Que iOS mande los avisos como los simula el arnés y que el resultado se vea así en Safari y en la PWA queda **[V]**:

1. Abrir Anotar en la PWA y tocar el monto: el encabezado «Anotar gasto» no sale de la pantalla ni baja y vuelve.
2. Cerrar el teclado (tocar fuera, o «OK»): el borde superior no salta.
3. Lo mismo con «Reducir movimiento» activado, en liquidar y en crear presupuesto.
4. Enfocar campos más abajo con el teclado abierto: la hoja se desplaza una sola vez.
5. Con el teclado abierto, tocar un campo que obligue a Safari a desplazar la página, y cerrar la hoja con la página desplazada: ni el alto ni el borde saltan.
6. Proyecciones, pasar de Base a Escenarios: la perilla se desliza sin encogerse (M3).
