# V3 en el iPhone: Inicio vacío, Registrar un crédito y Calendario (17 de diciembre de 2026)

Alejandro probó V3 en el iPhone (PWA, oscuro, ~390 px) sobre `main` = `e8d7a56f` y reportó tres cosas. Este PR corrige las tres; la 1, con la decisión de Alejandro del mismo día.

**Capturas:**
- **Arnés local:** vite y Playwright, con el `AppShell` real, la barra inferior y los formularios reales; las acciones del servidor están simuladas. WebKit a 390×844 y Chromium a 1440×900, en claro y en oscuro.
- **Nombres:** `{vista}-{ancho}-{tema}-{antes|despues}.png`.
  - «antes» es el código de `e8d7a56f`.
  - `-final-` es la misma página desplazada hasta el final.
- **El arnés no está commiteado.** En las capturas el selector marca «Yo» porque arranca sin la cookie del contexto. El formulario sí es el de Nosotros: «Se registra en Nosotros».

## 1 · Inicio en Nosotros, sin datos: «Metas» fuera de lugar · corregido (fila compacta)

> «el inicio se siente raro ese metas q aparece ahi abajo no alineado y como fuera de lugar»

**Causa.** No era una desviación: era **VI1** de la pasada visual (`ae2b3705`, «ya» de los fundadores, 16 dic 2026). `docs/design/` no tiene un comp de «Inicio vacío».
- Con el mes vacío y sin metas salían dos estados vacíos completos, uno debajo del otro: el de gastos, centrado, y el de Metas, a la izquierda, con la misma ficha de 88.
- Se leían como dos pantallas vacías y no como una pantalla con un módulo secundario.

**Decisión.** Alejandro, 17 de diciembre de 2026. El gestor le preguntó: «En Inicio, sin gastos ni metas, aparecen dos estados vacíos seguidos… ¿Cómo lo dejamos?». Las opciones eran fila compacta, centrar Metas o dejarlo como está. Respondió: **«Fila compacta (Recomendado)»**. Sustituye a VI1 solo en ese caso (spec §GoalStack, «Metas en Inicio, sin metas»).

**Arreglo** (`GoalsModule` con `emptyMonth`):
- En el vacío de Inicio y sin metas ni solicitudes, Metas es una fila. En Nosotros, el vacío es «sin gastos compartidos» (04·6, `nothingYet`): ninguna fila en el mes y nunca un pago ni una liquidación. En Yo, «sin movimientos del mes». La fila lleva el título, la bandera a 20 px en línea con la frase actual y «Crear una meta» como enlace de texto del sistema (`textLink`, `min-h-11`: 44 px medidos). `textLink` era de Flujo; pasa a `src/components/ui/text-link.ts` y Flujo lo reexporta, así Inicio no importa Flujo (las guardias de imports de `a11y-select` y `e2e-select` lo exigen).
- Sin la segunda ficha de 88 y, a 1440, sin la tarjeta del módulo. Sin texto nuevo.
- **Fuera de ese vacío y sin metas, sigue VI1.** Eso incluye a Nosotros con historial y el mes vacío. Ahí el módulo es una celda del bento y es el único vacío de la pantalla, así que no compite con otro. No lo cambié.
- **En Yo:** sin movimientos del mes y sin metas ni aportes, el módulo no aparece, así que el caso no existe. Si hay aportes del mes pero ninguna meta en la pila, aplica la misma fila. Esto es una extensión del gestor por coherencia, no una elección del fundador; tiene prueba.

**Capturas:** `inicio-nos-vacio-{390,1440}-{claro,oscuro}-{antes,despues}.png`, de página completa, con el mismo arnés. En el arnés los títulos salen sin la serif, porque no carga `next/font`.

**Pruebas** (`home-goals.test.tsx`):
- Nosotros con el mes vacío y sin metas: la fila, sin ficha, con un solo enlace de 44 px y una sola ficha de 88 en la pantalla. Falla con `e8d7a56f`.
- Con gastos y sin metas: VI1.
- Con el mes vacío y con metas: la pila.
- Yo sin movimientos y sin metas: sin módulo.
- Yo sin movimientos, con aportes del mes y sin metas: la fila compacta.

## 2 · Registrar un crédito (`/plan/creditos/nuevo`): el botón fijo sobre la barra y el hueco al final · corregido

**Causa.**
- El #211 (`a6a167f2`, anatomía de las hojas, decisión 51) puso `SheetDock` en `CreditForm`. Ese formulario se usa en la hoja de edición (`CreditFormSheet`) y en la página del alta (`NewCreditForm`).
- `SHEET_DOCK` es `max-md:sticky bottom-0`, con `-mx-5 px-5` y un relleno inferior de 20 px más el área segura. Está pensado para el área desplazable de una hoja.
- En la página se pegaba al borde inferior del viewport, a la altura de la barra flotante, y tapaba a medias «Cuota del banco».
- Al final de la página, ese relleno quedaba como hueco bajo «Cancelar»: 20 px + el área segura (34 en el iPhone) + los 18 de la tarjeta.
- La decisión 51 habla de «toda hoja con formulario»; los formularios de página no quedaron cubiertos.
- El #212 no cambió el pie, y a `lg` no aplica, porque todo es `max-md`.

**Otros formularios de página.** Revisé todos los usos de `SheetDock`. El alta de crédito es el único formulario de página que lo usa:
- Patrimonio es una hoja.
- La Distribución en página no usa `SheetDock`: su «Listo» está dentro de un `BottomSheet`.
- La pareja va en `Modal` o `BottomSheet`.
- La exportación de la cuenta es una hoja.

**Arreglo.** `SheetDock` recibe `inFlow`, y `CreditForm` se lo pasa con `page`, que solo pone `NewCreditForm`. En la página, las acciones van en el flujo, al final de la tarjeta (`data-page-actions`), sin `sticky`, sin el relleno del área segura y sin margen negativo. En la hoja siguen en el pie fijo. La prueba de anatomía de las hojas (`sheet-anatomy.test.tsx`), que lee `<SheetDock>` en el código, sigue valiendo.

**Medidas** (390, WebKit):

| | `e8d7a56f` | Este PR |
| --- | --- | --- |
| «Registrar el crédito» al entrar | 720–772 px: sobre «Cuota del banco» (708) y tocando la barra (770) | al final del formulario (1377 px), fuera de la vista inicial |
| De «Cancelar» al borde de la tarjeta, al final | 38 px en el arnés, sin área segura (unos 72 en el iPhone) | 18 px, el relleno de la tarjeta |

Capturas: `credito-nuevo-390-{claro,oscuro}-{antes,despues}.png` y `credito-nuevo-390-{claro,oscuro}-final-{antes,despues}.png`. A 1440 no cambia nada, porque todo el pie fijo es `max-md`: las capturas de antes y después eran idénticas y no se incluyen.

**Prueba** (`credits.test.tsx`): en la página, «Registrar el crédito» no está en `[data-sheet-dock]` y sus acciones no llevan `sticky`, área segura ni `-mx-5`; en la hoja sigue en el pie fijo. Falla con `e8d7a56f`.

## 3 · Recurrentes → Calendario: la fila del mes pegada al segmentado · corregido

**Causa.** El contenedor de `Calendar` no tenía relleno superior.
- La vista hermana, la lista (`RecurrencesLayout`), usa `pt-4` y, desde `lg`, `pt-6`.
- El esqueleto del propio calendario usaba `pt-5`, así que además había un salto de 4 px al cargar.

**Arreglo.** `pt-4 lg:pt-6` en el calendario y en su esqueleto, de la escala del sistema, igual que la lista.

| Del segmentado a la fila del mes | `e8d7a56f` | Este PR |
| --- | --- | --- |
| 390 | 0 px | 16 px |
| 1440 | 24 px (solo el relleno de la tarjeta) | 48 px (24 + 24, como la lista: 24 + 20) |

Capturas: `recurrentes-calendario-{390,1440}-{claro,oscuro}-{antes,despues}.png`.

**Prueba** (`calendar.test.tsx`): el calendario y su esqueleto llevan `pt-4` y `lg:pt-6`. Falla con `e8d7a56f`.

## Para comprobar en el iPhone

1. Inicio en Nosotros con el mes vacío y sin metas: un solo vacío grande, el de gastos. Debajo, «Metas» en una fila, con la bandera pequeña, la frase y «Crear una meta» como enlace, fácil de tocar.
2. Plan → Créditos → Registrar, en Nosotros: al entrar, «Cuota del banco» se ve entera y no hay botón fijo sobre la barra. Al final están «Registrar el crédito» y «Cancelar» dentro de la tarjeta, sin hueco grande debajo.
3. En el detalle de un crédito, editar: la hoja sigue con el pie fijo, como antes.
4. Recurrentes → Calendario: hay aire entre el segmentado y las flechas del mes, y al cargar no salta.
