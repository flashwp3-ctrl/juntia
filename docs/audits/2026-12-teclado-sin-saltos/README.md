# Teclado sin saltos en las hojas (iOS) · 22 de diciembre de 2026

**Origen.** V3 de Alejandro en el iPhone, literal: «lo q vemos raro sigue siendo cuando se abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan». A la pregunta del gestor «¿Dejamos el arreglo del teclado para después de T092?», respondió «Arréglalo antes». El video no había llegado cuando se escribió esto.

**Esto no es un iPhone.** Las cifras salen de un arnés en Chromium con el perfil del iPhone 13 (390 × 844, táctil) que **simula** la secuencia de iOS: un `visualViewport` falso, el desplazamiento de la página al enfocar (si el campo no se enfocó con `preventScroll`) y el teclado subiendo en 250 ms con una curva supuesta. Renderiza la hoja real de Anotar (`AnnotateProvider`) con acciones que no llegan al servidor. Nada aquí está verificado en iOS: lo confirma el fundador en su iPhone ([V]).

## Causas

| Hipótesis del gestor | Resultado en el arnés |
| --- | --- |
| 1. Un `resize` o `scroll` tardío del viewport da dos movimientos | **Solo con el aviso B** (un único `resize` al final). React Aria documenta que WebKit avisa **al empezar** la animación (`runAfterKeyboard.ts`: «WebKit only fires a single resize event at the start of an opening transition»), que es el aviso A. No es la causa principal. |
| 2. iOS desplaza el viewport visual al enfocar y la hoja compensa después | **Confirmada.** Con la descripción, iOS desplazaba 184 px. El borde superior iba 142 → 96 → 114 → 68 px: sube, baja y vuelve a subir. |
| 3. `revealFocused` al final de la interpolación es un tercer movimiento | **Confirmada.** El campo quedaba bajo el teclado hasta los 430–500 ms y saltaba de 582 a 380 px en un solo cuadro. |
| Además: el spring `sheet` es más lento que el teclado | El teclado tapaba hasta 108–184 px de la hoja (el pie con «Guardar») mientras la hoja lo alcanzaba. |

## Qué cambia (solo iOS, solo como hoja)

1. **La página no se desplaza al enfocar.** Al pasar el foco a un campo de la hoja, se vuelve a enfocar con `preventScroll` durante el `blur` del anterior. Con «Listo», el foco pasa a la hoja, así que el siguiente toque vuelve a ser un cambio de foco. Es la técnica de React Aria (`overlays/usePreventScroll.ts`, consultado el 22 dic 2026). La de vaul (`use-prevent-scroll.ts`: cancelar `touchend` y enfocar a mano) pierde la posición del cursor y no se usa. No se agregan dependencias.
2. **La hoja se anticipa al teclado.** Al tocar un campo con el teclado cerrado, sube ya con el último alto medido en ese teléfono, esa orientación y ese tipo de teclado (numérico o de texto). El alto se guarda en `localStorage` (`juntia:teclado`) y no sale del dispositivo. Cuando llega la medida real, manda ella; si es menor, se espera hasta 600 ms (el plazo de React Aria) por la medida completa. **La primera vez**, sin medida, no se anticipa: la hoja sube con el aviso del teclado. **Sin teclado en 600 ms** (un teclado físico), baja y se recuerda 0, así que no se vuelve a anticipar. No anticipan el foco sin toque (al abrir la hoja), los selectores de fecha y hora, ni el zoom con dos dedos. La subida empieza con el `click` del toque, no antes, para que el toque no caiga en otro elemento.
3. **Un solo movimiento.** El borde sube con el tween `keyboard` (250 ms, salida cúbica; aproximación, [V]). El alto va enganchado a él (#213) y el área se desplaza hasta el campo **en los mismos cuadros**, no al final.
4. **Al pasar de un campo a otro** con el teclado abierto, el desplazamiento es suave.

Android, escritorio, el diálogo desde 768 px, el cierre (spring `sheet`) y «Reducir movimiento» (todo inmediato) no cambian.

## Antes (`dca630a2`) → después

«Mov.» cuenta los tramos de movimiento: un cambio de sentido o una pausa de dos o más cuadros empieza otro tramo. «Teclado sobre la hoja» es lo máximo que el teclado tapó del borde inferior de la hoja. «Hueco» es lo máximo que la hoja fue por delante del teclado. Avisos del teclado simulados: **A**, un `resize` al empezar (lo que documenta React Aria para WebKit); **B**, uno al terminar (250 ms); **C**, uno al empezar sin la barra de sugerencias (−44 px) y otro con ella a los 300 ms. «Con medida» significa que la memoria ya tenía el alto de una apertura anterior (336 px de texto y 291 px numérico).

**Movimiento normal**

| Aviso | Campo | Memoria | Desplazamiento de iOS | Mov. del borde superior | Mov. del campo | Teclado sobre la hoja (máx.) | Hueco bajo la hoja (máx.) | Quieta a los |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | descripción | primera vez | 184 px → **0 px** | 3 → **1** | 4 → **1** | 112 px → **69 px** | 0 px → **0 px** | 433 ms → **256 ms** |
| A | descripción | con medida | 184 px → **0 px** | 3 → **1** | 4 → **1** | 108 px → **43 px** | 0 px → **0 px** | 431 ms → **246 ms** |
| A | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 112 px → **60 px** | 0 px → **0 px** | 284 ms → **235 ms** |
| A | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 118 px → **0 px** | 0 px → **55 px** | 283 ms → **204 ms** |
| B | descripción | primera vez | 184 px → **0 px** | 2 → **1** | 3 → **1** | 153 px → **336 px** | 0 px → **0 px** | 668 ms → **501 ms** |
| B | descripción | con medida | 184 px → **0 px** | 2 → **1** | 3 → **1** | 153 px → **24 px** | 0 px → **32 px** | 667 ms → **245 ms** |
| B | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **291 px** | 0 px → **0 px** | 517 ms → **484 ms** |
| B | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **0 px** | 0 px → **78 px** | 534 ms → **203 ms** |
| C | descripción | primera vez | 184 px → **0 px** | 1 → **1** | 2 → **2** | 98 px → **148 px** | 0 px → **0 px** | 717 ms → **525 ms** |
| C | descripción | con medida | 184 px → **0 px** | 1 → **1** | 2 → **1** | 103 px → **19 px** | 0 px → **22 px** | 738 ms → **250 ms** |
| C | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 143 px → **95 px** | 0 px → **0 px** | 341 ms → **250 ms** |
| C | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 184 px → **0 px** | 0 px → **73 px** | 371 ms → **183 ms** |

**Con «Reducir movimiento»**

| Aviso | Campo | Memoria | Desplazamiento de iOS | Mov. del borde superior | Mov. del campo | Teclado sobre la hoja (máx.) | Hueco bajo la hoja (máx.) | Quieta a los |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | descripción | primera vez | 184 px → **0 px** | 1 → **1** | 1 → **1** | 0 px → **1 px** | 297 px → **281 px** | 10 ms → **15 ms** |
| A | descripción | con medida | 184 px → **0 px** | 1 → **0** | 1 → **0** | 1 px → **0 px** | 268 px → **335 px** | 18 ms → **0 ms** |
| A | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 1 px → **0 px** | 236 px → **237 px** | 17 ms → **17 ms** |
| A | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 1 px → **0 px** | 236 px → **289 px** | 17 ms → **0 ms** |
| B | descripción | primera vez | 184 px → **0 px** | 2 → **1** | 1 → **1** | 153 px → **336 px** | 0 px → **0 px** | 281 ms → **292 ms** |
| B | descripción | con medida | 184 px → **0 px** | 2 → **0** | 1 → **0** | 153 px → **0 px** | 0 px → **332 px** | 279 ms → **0 ms** |
| B | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **291 px** | 0 px → **0 px** | 325 ms → **305 ms** |
| B | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 291 px → **0 px** | 0 px → **290 px** | 281 ms → **0 ms** |
| C | descripción | primera vez | 184 px → **0 px** | 1 → **1** | 2 → **2** | 44 px → **44 px** | 155 px → **178 px** | 317 ms → **328 ms** |
| C | descripción | con medida | 184 px → **0 px** | 1 → **0** | 2 → **0** | 44 px → **0 px** | 151 px → **336 px** | 327 ms → **0 ms** |
| C | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 44 px → **44 px** | 175 px → **135 px** | 23 ms → **37 ms** |
| C | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 44 px → **0 px** | 124 px → **290 px** | 42 ms → **0 ms** |

Al final de cada caso, la hoja queda donde quedaba en `dca630a2`: el borde superior a 68 px, el inferior sobre el teclado y el campo a la vista.

**Lo que no mejora, o empeora.**
- **Primera vez con el aviso B:** sin memoria y sin aviso hasta los 250 ms, la hoja espera abajo mientras sube el teclado (lo tapa entero). Antes, el desplazamiento de iOS subía la página y se veía una parte. Según React Aria, WebKit no avisa así; desde la segunda apertura ya hay medida.
- **Con medida, la hoja va algo por delante del teclado** (22–78 px de hueco): la curva del teclado del arnés es una suposición. En el iPhone es lo que hay que mirar.
- **Con «Reducir movimiento» y con medida**, la hoja sube de golpe con el toque, antes del primer cuadro medido (por eso marca 0 movimientos y el hueco es el teclado entero mientras sube). Es el comportamiento pedido para movimiento reducido: inmediato.

## Pruebas

- `src/components/ui/bottom-sheet-ios-keyboard.test.tsx` (jsdom con el agente de usuario de iOS): 14 pruebas. **10 fallan con `dca630a2`** (el `preventScroll` en el `blur`, el foco a la hoja con «Listo», la anticipación, la medida mayor, la medida menor, el plazo, la primera vez, la salida del campo y el desplazamiento a la par). Las 4 restantes son guardas que ya pasaban: Android ×2, sin toque y el selector de fecha.
- `src/components/ui/keyboard-anticipation.test.ts`: la detección de iOS, los campos que abren teclado y la memoria.
- El arnés no queda en el repositorio: es un andamio local (Vite con stubs del servidor). Su copia está fuera del repo.

## Para probar en el iPhone

1. Abrir Anotar y tocar **Descripción**. La hoja debería subir una sola vez, junto con el teclado, sin bajar ni volver a subir.
2. Cerrar con «Listo» y tocar **Descripción** otra vez: con la medida ya guardada, la hoja debería ir a la par del teclado desde el primer cuadro.
3. Tocar el **monto** (ya enfocado al abrir): el teclado numérico debería abrir con el primer toque y la hoja subir a la par.
4. Pasar de monto a descripción y volver: sin saltos; el cursor donde se tocó.
5. Girar a horizontal con el teclado abierto, y cerrar la hoja con el teclado abierto.
6. Con un teclado Bluetooth, si hay uno a mano: la hoja no debe quedarse arriba.
