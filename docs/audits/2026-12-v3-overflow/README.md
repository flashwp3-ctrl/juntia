# Hojas que se arrastran de lado (16 de diciembre de 2026)

## El reporte

Alejandro, en la PWA del iPhone 17 Pro Max, con `main` en `3aa0f5ed` (el #211 ya fusionado), literal: «en lso bottom sheet me permite con los gestos como arrastrar el contenido mira un ejemplo en la screen».

En su captura, la hoja «Nueva recurrencia de la pareja» (Recurrentes › Nosotros, oscuro, 440 px) tiene todo el contenido corrido unos 120 px a la derecha:
- el título descentrado;
- el segmentado cortado;
- los campos y «Crear recurrencia» saliéndose por la derecha;
- la × fuera de la vista.

## Lo que se midió

Hay un arnés local de Vite que monta las hojas reales, con las acciones del servidor simuladas: Nueva recurrencia de la pareja, Nueva meta, Presupuesto y Agregar a Patrimonio. Corre en Chromium y en WebKit de Playwright en Windows, a 440, 390 y 375 px, con toque, en oscuro.

| | `scrollWidth` frente a `clientWidth` del área desplazable | `overflow-x` computado | `overscroll-behavior-x` (Chromium) |
| --- | --- | --- | --- |
| Antes (`3aa0f5ed`) | iguales en las 4 hojas, los 3 anchos y los 2 motores | `auto` | `contain` |
| Después (esta rama) | iguales | `clip` (Chromium) / `hidden` (WebKit) | `none` |

- **No se reproduce un desborde.** Ningún descendiente del área pasa de sus bordes ni 0,01 px. Tampoco después de elegir cada opción de los segmentados y llenar todos los campos de texto con un texto largo. El pie fijo (`-mx-5` frente al relleno de 1,25 rem), la × del encabezado, el segmentado de tres opciones (`minmax(0, 1fr)`) y `@container/sheet` no desbordan.
- **Lo que sí muestra el código:** el área tenía `overflow-y: auto` y nada en x, así que `overflow-x` computaba `auto`: el área era un contenedor desplazable también en horizontal. En las hojas `bare` (Recurrentes, Metas, Presupuesto) el título y la × viven dentro de esa área, así que un desplazamiento lateral mueve todo, encabezado incluido, como en la captura. Las mismas clases están en `dd62fd79`, antes del #211, salvo `@container/sheet`.
- **Hipótesis, no verificada:** iOS deja panear o rebotar de lado el área desplazable, y `overscroll-contain` mantiene el rebote dentro de la hoja. La otra posibilidad es un desborde que solo existe en el dispositivo (fuentes, datos reales) y que el arnés no ve. Sin un iPhone, ninguna de las dos se puede confirmar aquí.

## El arreglo

El área desplazable de la hoja (`[data-sheet-body]` en `bottom-sheet.tsx`) lleva `overflow-x-clip` y `overscroll-x-none`: solo se desplaza en vertical, y sin rebote horizontal. Cubre las dos hipótesis. Si algo desborda en el dispositivo, queda recortado en lugar de desplazable. No cambia la maqueta: las capturas de antes y después son idénticas byte a byte.

## Capturas

WebKit, 2x, oscuro, la hoja recién abierta: `recurrence-440`, `recurrence-375`, `goal-440` y `goal-375`, cada una en `-antes` y `-despues`. Son idénticas a propósito. El arrastre lateral no se puede capturar fuera del iPhone.

## Comprobación en el iPhone (pendiente)

1. Abrir «Nueva recurrencia de la pareja» (Recurrentes › Nosotros) y arrastrar el contenido de lado, despacio y rápido: no se mueve.
2. Lo mismo en Nueva meta, Presupuesto, Agregar a Patrimonio, Registrar liquidación y Anotar.
3. El desplazamiento vertical sigue igual, con su rebote dentro de la hoja. El pie fijo sigue abajo, también con el teclado abierto.
4. Los anillos de foco de los campos y de la × no quedan cortados por los bordes.
