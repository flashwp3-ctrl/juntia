# Hojas que se arrastran de lado (16 de diciembre de 2026)

## El reporte

Alejandro, en la PWA del iPhone 17 Pro Max, con `main` en `3aa0f5ed` (el #211 ya fusionado), literal: «en lso bottom sheet me permite con los gestos como arrastrar el contenido mira un ejemplo en la screen».

En su captura, la hoja «Nueva recurrencia de la pareja» (Recurrentes › Nosotros, oscuro, 440 px) tiene todo el contenido corrido unos 120 px a la derecha:
- el título descentrado;
- el segmentado cortado;
- los campos y «Crear recurrencia» saliéndose por la derecha;
- la × fuera de la vista.

Después lo precisó, literal: «no no a ver cuando esta normal se ve bien es porq con el dedo le hice hacia la izquierda no es q haya scroll es como cuando te permite con el dedo arrastrar el contenido». Y sobre la descripción del rebote: «eso es la desscripcion como un rebote elastico». Es decir, en reposo la hoja está bien; lo que pasa es que el dedo la arrastra de lado durante el gesto y vuelve sola.

## Lo que se midió

Hay un arnés local de Vite que monta las hojas reales, con las acciones del servidor simuladas: Nueva recurrencia de la pareja, Nueva meta, Presupuesto y Agregar a Patrimonio. Corre en Chromium y en WebKit de Playwright en Windows, a 440, 390 y 375 px, con toque, en oscuro.

| | `scrollWidth` frente a `clientWidth` del área desplazable | `overflow-x` computado | `overscroll-behavior-x` (Chromium) |
| --- | --- | --- | --- |
| Antes (`3aa0f5ed`) | iguales en las 4 hojas, los 3 anchos y los 2 motores | `auto` | `contain` |
| Después (esta rama) | iguales | `clip` (Chromium) / `hidden` (WebKit) | `none` |

- **No se reproduce un desborde.** Ningún descendiente del área pasa de sus bordes ni 0,01 px. Tampoco después de elegir cada opción de los segmentados y llenar todos los campos de texto con un texto largo. El pie fijo (`-mx-5` frente al relleno de 1,25 rem), la × del encabezado, el segmentado de tres opciones (`minmax(0, 1fr)`) y `@container/sheet` no desbordan.
- **Lo que sí muestra el código:** el área tenía `overflow-y: auto` y nada en x, así que `overflow-x` computaba `auto`: el área era un contenedor desplazable también en horizontal. En las hojas `bare` (Recurrentes, Metas, Presupuesto) el título y la × viven dentro de esa área, así que un desplazamiento lateral mueve todo, encabezado incluido, como en la captura. Las mismas clases están en `dd62fd79`, antes del #211, salvo `@container/sheet`.
- **Causa:** el rebote elástico horizontal de iOS sobre ese contenedor, que es desplazable en los dos ejes. No es un desborde de diseño: lo confirman la precisión de Alejandro y las mediciones. `overscroll-contain` solo mantenía el rebote dentro de la hoja. **Es anterior al #211:** las mismas clases (`overflow-y-auto overscroll-contain`, sin nada en x) están en `dd62fd79`.

## El arreglo

El área desplazable de la hoja (`[data-sheet-body]` en `bottom-sheet.tsx`, el marco común de todas las hojas) lleva:
- `overflow-x: clip` con `overflow-y: auto`: solo se desplaza en vertical;
- `overscroll-behavior`: `contain` en vertical (el rebote no arrastra la página de fondo) y `none` en horizontal;
- `touch-action: pan-y pinch-zoom`: el dedo solo desplaza en vertical. `pinch-zoom` conserva el zoom con dos dedos, que `pan-y` solo quitaría.

Lo que no rompe:
- **El arrastre para cerrar Anotar** va en el asa, que tiene su propio `touch-none`, fuera del área.
- **Ningún control de las hojas usa gestos horizontales.** Los cuatro desplazables horizontales de la app (filtros de categoría de Actividad, en Yo y en Nosotros, desglose de Balance y tabla de crédito) están en páginas, no en hojas. Un desplazable horizontal dentro del área seguiría funcionando: es su propio contenedor de desplazamiento.

No cambia la maqueta: las capturas de antes y después son idénticas byte a byte.

## Capturas

WebKit, 2x, oscuro, la hoja recién abierta: `recurrence-440`, `recurrence-375`, `goal-440` y `goal-375`, cada una en `-antes` y `-despues`. Son idénticas a propósito. El arrastre lateral no se puede capturar fuera del iPhone.

## Comprobación en el iPhone (pendiente)

1. **[V]** Arrastrar con el dedo hacia los lados no mueve el contenido de la hoja, tampoco el título ni la ×. Probar en «Nueva recurrencia de la pareja» (Recurrentes › Nosotros), despacio y rápido.
2. Lo mismo en Nueva meta, Presupuesto, Agregar a Patrimonio, Registrar liquidación y Anotar.
3. El desplazamiento vertical sigue igual, con su rebote dentro de la hoja y sin mover la página de fondo. El pie fijo sigue abajo, también con el teclado abierto. Anotar se sigue cerrando arrastrando el asa hacia abajo.
4. Los anillos de foco de los campos y de la × no quedan cortados por los bordes.
5. El zoom con dos dedos sigue funcionando dentro de la hoja.
6. **[V]** `touch-action` en iOS: el área desplazable de la hoja tiene `pan-y pinch-zoom` y no `auto`. En Safari Web Inspector, mira el estilo computado de `[data-sheet-body]`. Revisión del PR 212, N1. En el WebKit de Playwright el valor computado es `pan-y pinch-zoom`, el mismo que en Chromium. Lo comprobé con un arnés y lo fija la prueba `@sweep` de `routes.a11y.ts`; falta el WebKit de iOS.
7. **[V]** Arrastrar hacia los lados **sobre el asa** y **sobre la cabecera** (título y ×) no mueve la hoja ni su contenido. Revisión del PR 212, N2. El contenedor de la hoja también lleva `overscroll-behavior-x: none`. No es un contenedor desplazable, así que solo actúa si alguna vez llega a serlo; si el rebote viene de ahí, hace falta otro arreglo.
8. **[V]** Cambiar cualquier selector (Yo/Nosotros, Movimientos/Planes, Base/Escenarios, Gasto/Ingreso, Fijo/Estimado, Cuenta/Bien/Otra deuda): la selección va directo al nuevo valor, sin volver al anterior. Pedido de Alejandro, 17 dic 2026. La causa y el arreglo están en la sección «Segmentados» de abajo.

## Segmentados: A → B → A → B (PR 212)

Alejandro lo vio en producción, en todos los selectores y también en el escritorio. Literal: «cambia a nosotros despues vuelve a yo y despues vuelve y cambia a nosotros».

- **Medición:** un arnés con un `Segmented` local, en Chromium y WebKit a 1440. Después de cada pintado, se leen la perilla y la marca.
- **Lo medido:** al hacer clic, la marca pasa a «Nosotros» en el acto. La perilla, en cambio, **arranca hacia atrás**: su centro va de 22 a −7 px, más allá de «Yo», y su ancho baja de 44 a 18 px. Recién después se desliza hasta «Nosotros», en 83 px.
- **Causa raíz** (`segmented.tsx`): la perilla fijaba su punto de partida con `MotionValue.set`. Ese salto, de 0 al desplazamiento en x y de "100%" al ancho en px, Motion lo guarda como velocidad, y `animate` la hereda. Por eso el spring empezaba moviéndose en contra.
- **Arreglo:** `jump`, que deja la velocidad en 0. Ahora el recorrido es monótono: el centro va de 22 a 83 sin retroceder. Lo único que queda es un sobrepaso de 0,4 px más allá de B al final, que nunca vuelve hacia A.
- **Las pestañas de ruta:** usan la misma perilla, y `persistKey` también pasa a `jump`. En `useRouteTab`, el valor de la ruta y la URL cambian en el mismo commit, así que no encontré una segunda causa. No pude correr la app de Next en local: lo dirá la prueba de CI.
- **Pruebas:**
  - `segmented.test.tsx` exige que el spring arranque sin velocidad. Falla con `3aa0f5ed`.
  - `routes.a11y.ts` registra cuadro a cuadro la marca y la perilla, y exige A → B sin vuelta. Corre en dos niveles:
    - **En el gate** (`a11y-session`, nivel del PR, área `/actividad`): Yo/Nosotros y Movimientos → Planes a 440, esta con la red retenida.
    - **En el barrido** (`@sweep`): Yo/Nosotros a 1440. La decisión 21 deja 1440 para el barrido, y el mecanismo no depende del ancho.
  - Espera la hidratación, no usa esperas fijas, y un `try/finally` suelta la red y cierra el contexto. No se corrió en local.
- **Capturas:** `segmentados/segmentado-1440-{antes,despues}.png`. Son una tira dibujada con la posición medida en Chromium a 1440, un renglón por pintado. Antes, el centro de la perilla iba 25 → 14 → −2 → −4 → 5 → … → 87 px: sale del riel por la izquierda antes de ir a Nosotros. Después va 25 → 26 → 31 → … → 86 px, monótono.
