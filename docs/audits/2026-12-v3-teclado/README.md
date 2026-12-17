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
| Lo mismo, en oscuro | 5,59:1 | 5,59:1 (sin cambio: sigue en `surface.sunken`) |
| Primario en hover, en oscuro | 4,33:1 (`#487A61`) | 4,56:1 (`#46765E`, sigue siendo más claro que el primario) |

- M4 no agrega colores. Usa el token de componente `--comp-preset-copy-bg`: `surface.raised` en claro y `surface.sunken` en oscuro, como `--comp-badge-pending-bg`.
  - En la ronda 1 iba `raised` también en oscuro (6,28:1). La revisión 2 (NIT 5) señaló que en oscuro `raised` (#191C1F) es más oscuro que la hoja (`overlay`, #1E2125) y la caja casi desaparecía. Volvió a `sunken`, que en oscuro ya cumplía (5,59:1) y es más claro que la hoja.
  - Caja contra la hoja: 1,18:1 en claro y 1,06:1 en oscuro, como cualquier superficie oscura sobre `overlay`; la marca el borde interior (`--comp-field-inset`).
  - *Constancia:* el bloque es informativo. No es pulsable, no tiene foco ni cursor, y no lleva borde de control ni icono de acción, así que no se confunde con una pieza táctil, aunque en claro use `surface.raised` (que el sistema reserva a «piezas táctiles, tarjetas»).
- P3 cambia el valor del token `action.primaryHover` en oscuro (DESIGN_SYSTEM, con constancia).
- Medido con los colores calculados en el arnés.
- Capturas: `atajo-copia-{light,dark}-{antes,despues}.png` y `primario-hover-oscuro-{antes,despues}.png`.

## M2 · Con el teclado, el pie vuelve al flujo cuando no deja sitio al campo

**Decisión.** Alejandro, 17 de diciembre de 2026, a la pregunta del gestor «¿Hago que el pie baje con el contenido cuando el teclado deja poco espacio?»: «me voy con tus recoemdnaciones pero q se pruebe bien».

**Causa.** A 375×667 con el teclado abierto, el área de la hoja mide 235 px y el pie fijo, 136–195. En los 40–99 px que quedan no caben la etiqueta y el campo. Como `revealDelta` da prioridad a la etiqueta, el campo quedaba 8–36 px bajo el pie.

**Regla** (`dockInFlow`, keyboard-geometry.ts; spec §BottomSheet):
- Con el teclado abierto, si quedan **menos de 120 px** por encima del pie (lo visible − 96 − el alto del pie), la hoja lleva `data-dock-flow` y el pie pasa a `static`, al final del contenido.
- Vuelve a fijo con 136 px (16 de histéresis).
- 120 px es el campo más alto (el monto de Anotar, 62 px), su etiqueta y la separación (26) y los márgenes de `revealDelta` (12 + 12), redondeado.
- Sin teclado, a 440 (quedan 336 px) y como diálogo, nada cambia.

No se pudo hacer solo con CSS: una consulta de contenedor sobre el alto obliga a `container-type: size` en el área desplazable, y su alto depende del contenido. Lo decide un efecto de layout, antes de pintar:
- usa el alto visible final del teclado, no uno intermedio de la interpolación;
- el alto del pie se vuelve a medir si cambia (`ResizeObserver`, por ejemplo con el resumen de Nosotros);
- como el pie fijo ya ocupa su sitio al final del contenido (`sticky`), pasar a `static` no cambia el alto ni mueve el borde superior.

**Medidas** (arnés, 375×667, Chromium y WebKit; Presupuesto editar y crear, Meta y Patrimonio; cada campo, con su etiqueta):

| | 5 avisos | 1 aviso |
| --- | --- | --- |
| `5ccaded4` | 2 de 16 campos tapados («Límite mensual» de Presupuesto editar, 44 px bajo el pie, en los dos motores) | 6 de 16 |
| Este PR | 0 de 16 | 0 de 16 |

- Con este PR, el borde superior se quedó en 67–68 px en todos los casos mientras el pie cambiaba de modo.
- Presupuesto (crear) y Meta siguen con el pie fijo: les queda sitio. Presupuesto editar y Patrimonio pasan al flujo.
- Capturas: `presupuesto-editar-limite-375x667-teclado-{antes,despues}.png`.
- Anotar en Nosotros, editar gasto en Nosotros y Patrimonio revisar no se montan en el arnés: necesitan servidor. Los cubren las pruebas unitarias con las medidas de la auditoría (pie de 148 y 195 px, campos de 62 y 24 px).

**Pruebas:**
- `keyboard-geometry.test.ts`: el umbral en los dos sentidos con histéresis; sin teclado y a 440, fijo; los cinco casos de M2 de la auditoría (pie al flujo, y la etiqueta y el campo enteros tras `revealDelta`, cuando antes quedaban bajo el pie).
- `bottom-sheet-keyboard.test.tsx`: la hoja pone y quita `data-dock-flow` al abrir y cerrar el teclado, entra una sola vez con cinco avisos, y a 440 y sin teclado no lo pone.
- Con `bottom-sheet.tsx` y `keyboard-geometry.ts` de `5ccaded4`, fallan 10.
- Las pruebas de a11y y e2e no simulan el teclado (`visualViewport` no se achica), así que el pie sigue fijo en ellas. El caso de outings que mira la sugerencia sobre «Guardar» no cambia.

## Revisión 2 (`c912019a`)

- **NIT 1 · Un solo desplazamiento, y el justo, al pasar el pie al flujo.** El desplazamiento al campo enfocado (`revealFocused`) es un efecto pasivo. Con «Reducir movimiento», o cuando el alto no se interpola, corría antes del render que pone `data-dock-flow`, así que contaba el pie todavía fijo como tapado y subía el campo de más.
  - Ahora el efecto que decide el modo escribe el atributo en el nodo en el mismo momento, además del estado.
  - Prueba integrada (`bottom-sheet-keyboard.test.tsx`), con y sin «Reducir movimiento»: 375 con el teclado y el campo enfocado. El pie pasa al flujo y `scrollTop` se escribe una sola vez, con 49 px. Sin la corrección escribe 172.
- **NIT 6 · La retención de Anotar con el viewport desplazado** (anterior a este PR). La clave de la retención llevaba la cadena del máximo, que incluye `inset`. Cuando iOS desplaza el viewport visual con el teclado abierto, `inset` cambia aunque el máximo efectivo no, así que la retención (Gasto → Ingreso) se reiniciaba y la hoja se acortaba.
  - Ahora la clave usa el máximo efectivo: lo visible − 96.
  - Prueba en `bottom-sheet-height.test.tsx`; falla con `5ccaded4`.
- NIT 2 y 3: el comentario del pie de Anotar menciona las excepciones, y la cifra del pie queda unificada en 136–195 px.
- NIT 4: M3 queda como [V] en la lista del iPhone.
- NIT 5: M4 en oscuro, en la sección de contraste.

## Sin verificar

No hay iPhone. Que iOS mande los avisos como los simula el arnés y que el resultado se vea así en Safari y en la PWA queda **[V]**:

1. Abrir Anotar en la PWA y tocar el monto: el encabezado «Anotar gasto» no sale de la pantalla ni baja y vuelve.
2. Cerrar el teclado (tocar fuera, o «OK»): el borde superior no salta.
3. Lo mismo con «Reducir movimiento» activado, en liquidar y en crear presupuesto.
4. Enfocar campos más abajo con el teclado abierto: la hoja se desplaza una sola vez.
5. Con el teclado abierto, tocar un campo que obligue a Safari a desplazar la página, y cerrar la hoja con la página desplazada: ni el alto ni el borde saltan.
6. Proyecciones, pasar de Base a Escenarios: la perilla se desliza sin encogerse (M3). **[V] en Safari:** se guarda el punto de partida del deslizamiento; si la página vieja alcanzó a mostrar parte del recorrido, la perilla nueva vuelve hasta «Base» y lo repite. Mirar si se nota (revisión 2, NIT 4).
7. En un iPhone de 375 (o con la PWA en uno pequeño): editar un presupuesto y tocar «Límite mensual», y en Anotar en Nosotros, tocar el monto. Se ven la etiqueta y el campo enteros, y «Guardar» queda al final del contenido, sin saltos. Al cerrar el teclado, el pie vuelve a fijo sin brinco. En un iPhone grande (440), el pie sigue fijo con el teclado (M2).
