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

1. **La página no se desplaza al enfocar.** Al pasar el foco a un campo de la hoja, se vuelve a enfocar con `preventScroll` durante el `blur` del anterior. Con «Listo», el foco pasa a la hoja, así que el siguiente toque vuelve a ser un cambio de foco. Es parte de la técnica de React Aria (`overlays/usePreventScroll.ts`, consultado el 22 dic 2026). Difiere en tres cosas: React Aria también bloquea `touchmove` fuera de las áreas desplazables, reemplaza `focus()` en todos los elementos y, con «Listo», mueve el foco dentro del mismo `blur`. Aquí no se bloquea `touchmove` (el zoom con dos dedos sigue), no se toca `focus()` fuera de la hoja y, con «Listo», el foco se mueve en el cuadro siguiente. **Límite:** el campo que ya tenía el foco al abrir (el monto de Anotar) no pasa por ese `blur`, así que iOS aún podría desplazar la página al tocarlo. En el arnés no lo hace, porque el monto está arriba. No hay un arreglo pequeño y seguro ([V]). La de vaul (`use-prevent-scroll.ts`: cancelar `touchend` y enfocar a mano) pierde la posición del cursor y no se usa. No se agregan dependencias.
2. **La hoja se anticipa al teclado.** Al tocar un campo con el teclado cerrado, sube ya con el último alto medido en ese teléfono, esa orientación y ese tipo de teclado (numérico o de texto). El alto se guarda en `localStorage` (`juntia:teclado`): un objeto con el alto en px por tamaño de pantalla y tipo de teclado, por ejemplo `{"390x844|text": 336}`. No identifica a nadie, no sale del dispositivo y **no se borra al cerrar sesión**, porque es del teléfono, no de la cuenta. No se guarda una medida imposible (más del 80 % del alto) ni una tomada a mitad de un giro. Cuando llega la medida real, manda ella; si es menor, se espera hasta 600 ms (el plazo de React Aria) por la medida completa. **La primera vez**, sin medida, no se anticipa: la hoja sube con el aviso del teclado. **Sin teclado en 600 ms** (un teclado físico), baja y se recuerda 0, así que no se vuelve a anticipar. No anticipan un deslizamiento, el foco sin toque (al abrir la hoja), el foco que llega después de tocar otro control (Guardar con errores), los selectores de fecha y hora ni el zoom con dos dedos. La subida empieza con el `click` del toque, no antes, para que el toque no caiga en otro elemento.
3. **Un solo movimiento.** El borde sube con el tween `keyboard` (250 ms, salida cúbica; aproximación, [V]; después de las pruebas en el iPhone, 200 ms con salida quint: ver más abajo). El alto va enganchado a él (#213) y el área se desplaza hasta el campo **en los mismos cuadros**, no al final.
4. **Al pasar de un campo a otro** con el teclado abierto, el desplazamiento es suave.

Android, escritorio, el diálogo desde 768 px, el cierre (spring `sheet`) y «Reducir movimiento» (todo inmediato) no cambian.

## Revisión independiente sobre `fcc9a310`

| Hallazgo | Qué se hizo |
| --- | --- |
| MAYOR 1 · Deslizar desde un campo ya enfocado levantaba la hoja sin teclado | Se guarda el punto del `touchstart`. Si el dedo se mueve más de 10 px, no es un toque. Sobre el campo ya enfocado, la anticipación exige el `click` del toque, sin plazo de respaldo. |
| MAYOR 2 · Con `localStorage` bloqueado, la hoja no subía con el teclado | El almacenamiento se lee dentro del `try`, y la medida se guarda después de colocar la hoja. |
| MAYOR 3 · Se guardaban y usaban alturas imposibles | Tope al leer y al escribir: más de 100 px y no más del 80 % del alto del layout. El revisor propuso cerca del 65 %, pero en horizontal, con la barra de formulario de Safari, un teclado real llega a cerca del 72–76 % (estimación, [V]). Tampoco se guarda nada si el viewport visual no tiene el ancho del layout (a mitad de un giro) o hay zoom. |
| NIT · La hoja peleaba con el dedo | Si la persona desplaza el área durante el movimiento, la hoja deja de escribir el desplazamiento. |
| NIT · Foco programático tras tocar un botón | Solo anticipa si el toque fue en el campo o en su etiqueta. |
| NIT · Clave equivocada | La medida se guarda con la clave del campo enfocado cuando llega el teclado. |
| NIT · El monto ya enfocado al abrir | No hay un arreglo pequeño y seguro. Queda escrito como límite, con [V], aquí y en `COMPONENT_SPECIFICATIONS.md`. |
| NIT · `flushSync` en `settle` | Se quitó. `settle` corre en un `blur`, y un `blur` puede llegar a mitad de un commit de React (al quitar el campo enfocado). Bajar la hoja un cuadro después no se nota. |
| Además | Al cruzar 768 px (la hoja pasa a diálogo) con la anticipación pendiente, deja de esperar el teclado. |

Pruebas nuevas: deslizamiento, toque sobre el campo enfocado, acceso bloqueado (el getter lanza), alturas imposibles al leer y al escribir, giro, botón que enfoca, clave, «Reducir movimiento» con anticipación, cruzar 768 px y cerrar con la anticipación pendiente, y el dedo durante el movimiento. **9 fallan con `fcc9a310`**, entre ellas todas las de los tres MAYOR.

## Antes (`dca630a2`) → después

«Mov.» cuenta los tramos de movimiento: un cambio de sentido o una pausa de dos o más cuadros empieza otro tramo. «Teclado sobre la hoja» es lo máximo que el teclado tapó del borde inferior de la hoja. «Hueco» es lo máximo que la hoja fue por delante del teclado. Avisos del teclado simulados: **A**, un `resize` al empezar (lo que documenta React Aria para WebKit); **B**, uno al terminar (250 ms); **C**, uno al empezar sin la barra de sugerencias (−44 px) y otro con ella a los 300 ms. «Con medida» significa que la memoria ya tenía el alto de una apertura anterior (336 px de texto y 291 px numérico).

Medido con el código final, después de la revisión. Entre una corrida y otra, el teclado sobre la hoja y el hueco varían unos ±40 px y los tiempos ±20 ms, porque el arnés depende de los cuadros de Chromium.

**Movimiento normal**

| Aviso | Campo | Memoria | Desplazamiento de iOS | Mov. del borde superior | Mov. del campo | Teclado sobre la hoja (máx.) | Hueco bajo la hoja (máx.) | Quieta a los |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | descripción | primera vez | 184 px → **0 px** | 3 → **1** | 4 → **1** | 112 px → **108 px** | 0 px → **0 px** | 433 ms → **266 ms** |
| A | descripción | con medida | 184 px → **0 px** | 3 → **1** | 4 → **1** | 108 px → **6 px** | 0 px → **74 px** | 431 ms → **226 ms** |
| A | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 112 px → **126 px** | 0 px → **0 px** | 284 ms → **252 ms** |
| A | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 118 px → **0 px** | 0 px → **70 px** | 283 ms → **199 ms** |
| B | descripción | primera vez | 184 px → **0 px** | 2 → **1** | 3 → **1** | 153 px → **336 px** | 0 px → **0 px** | 668 ms → **508 ms** |
| B | descripción | con medida | 184 px → **0 px** | 2 → **1** | 3 → **1** | 153 px → **20 px** | 0 px → **23 px** | 667 ms → **242 ms** |
| B | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **291 px** | 0 px → **0 px** | 517 ms → **468 ms** |
| B | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **0 px** | 0 px → **58 px** | 534 ms → **202 ms** |
| C | descripción | primera vez | 184 px → **0 px** | 1 → **2** | 2 → **2** | 98 px → **91 px** | 0 px → **0 px** | 717 ms → **522 ms** |
| C | descripción | con medida | 184 px → **0 px** | 1 → **1** | 2 → **1** | 103 px → **21 px** | 0 px → **23 px** | 738 ms → **248 ms** |
| C | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 143 px → **80 px** | 0 px → **0 px** | 341 ms → **250 ms** |
| C | monto | con medida | 0 px → **0 px** | 1 → **1** | 1 → **1** | 184 px → **0 px** | 0 px → **74 px** | 371 ms → **200 ms** |

**Con «Reducir movimiento»**

| Aviso | Campo | Memoria | Desplazamiento de iOS | Mov. del borde superior | Mov. del campo | Teclado sobre la hoja (máx.) | Hueco bajo la hoja (máx.) | Quieta a los |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | descripción | primera vez | 184 px → **0 px** | 1 → **1** | 1 → **1** | 0 px → **1 px** | 297 px → **263 px** | 10 ms → **20 ms** |
| A | descripción | con medida | 184 px → **0 px** | 1 → **0** | 1 → **0** | 1 px → **0 px** | 268 px → **335 px** | 18 ms → **0 ms** |
| A | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 1 px → **2 px** | 236 px → **241 px** | 17 ms → **15 ms** |
| A | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 1 px → **0 px** | 236 px → **290 px** | 17 ms → **0 ms** |
| B | descripción | primera vez | 184 px → **0 px** | 2 → **1** | 1 → **1** | 153 px → **336 px** | 0 px → **0 px** | 281 ms → **275 ms** |
| B | descripción | con medida | 184 px → **0 px** | 2 → **0** | 1 → **0** | 153 px → **0 px** | 0 px → **336 px** | 279 ms → **0 ms** |
| B | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 291 px → **291 px** | 0 px → **0 px** | 325 ms → **286 ms** |
| B | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 291 px → **0 px** | 0 px → **290 px** | 281 ms → **0 ms** |
| C | descripción | primera vez | 184 px → **0 px** | 1 → **1** | 2 → **2** | 44 px → **44 px** | 155 px → **212 px** | 317 ms → **316 ms** |
| C | descripción | con medida | 184 px → **0 px** | 1 → **0** | 2 → **0** | 44 px → **0 px** | 151 px → **334 px** | 327 ms → **0 ms** |
| C | monto | primera vez | 0 px → **0 px** | 1 → **1** | 1 → **1** | 44 px → **44 px** | 175 px → **192 px** | 23 ms → **17 ms** |
| C | monto | con medida | 0 px → **0 px** | 1 → **0** | 1 → **0** | 44 px → **0 px** | 124 px → **290 px** | 42 ms → **0 ms** |

Al final de cada caso, la hoja queda donde quedaba en `dca630a2`: el borde superior a 68 px, el inferior sobre el teclado y el campo a la vista.

**Lo que no mejora, o empeora.**
- **Primera vez con el aviso A:** el teclado tapa la hoja casi lo mismo que antes (108 frente a 112 px) mientras el tween la alcanza, pero en un solo movimiento y sin el desplazamiento de la página.
- **Primera vez con el aviso C** (dos avisos): el borde puede hacer dos tramos, uno por aviso, como antes.
- **Primera vez con el aviso B:** sin memoria y sin aviso hasta los 250 ms, la hoja espera abajo mientras sube el teclado (lo tapa entero). Antes, el desplazamiento de iOS subía la página y se veía una parte. Según React Aria, WebKit no avisa así; desde la segunda apertura ya hay medida.
- **Con medida, la hoja va algo por delante del teclado** (23–74 px de hueco): la curva del teclado del arnés es una suposición. En el iPhone es lo que hay que mirar.
- **Con «Reducir movimiento» y con medida**, la hoja sube de golpe con el toque, antes del primer cuadro medido (por eso marca 0 movimientos y el hueco es el teclado entero mientras sube). Es el comportamiento pedido para movimiento reducido: inmediato.

## Prueba en el iPhone sobre `adc649d5` (22 dic 2026)

Alejandro, en la hoja de prueba de la vista previa, literal: «lo probe funciona muchi mejor pero el boton creo q llega tarde con la animacion pero el salto no lo percibo es mas q el boton de cerrar la hoja llega tarde».

- **El salto ya no se percibe.** La dirección se mantiene.
- **Queda:** el pie («Cerrar la hoja») llega tarde respecto a la animación.
- **No se sabe todavía:** si pasa la primera vez, con la medida guardada o siempre; el modelo de iPhone; la versión de iOS.

**La curva del teclado.** Apple no la publica. Las notificaciones del teclado dan 0,25 s y la curva 7 de UIKit, que no está documentada y no se puede leer desde la web. Para el arnés se usa la aproximación que circula en los foros de desarrolladores de Apple, `cubic-bezier(.38, .7, .125, 1)` en 250 ms. No es la curva real: es una referencia mejor que la suposición anterior (la misma ease-out cúbica de la hoja, con la que el arnés no podía ver ningún retraso).

**Las tres hipótesis, medidas por cuadro en el arnés** (Chromium, 390 × 844, teclado de 336 px con esa curva; el botón cuenta como tapado si el teclado le cubre más de 16 px):

1. **El teclado va por delante de la hoja: sí.** Con `adc649d5` (ease-out cúbica en 250 ms), la hoja va detrás del teclado desde los ~60 ms hasta el final. La primera vez, el aviso de iOS llega con el teclado ya en marcha, y cada cuadro de retraso suma. El botón quedaba tapado de 100 a 167 ms.
2. **`sticky` va detrás en WebKit: no se pudo reproducir.** En Chromium, el pie queda a 0 px del borde inferior de la hoja en todos los cuadros de todos los casos. El WebKit de Playwright en Windows no da cuadros seguidos (de 2 a 9 muestras por apertura), así que ahí no se puede medir por cuadro. No se cambió nada por esta hipótesis. Si con B el blanco de la hoja llega a tiempo y el botón no, es esta, y lo siguiente es sacar el pie de `sticky` durante el movimiento.
3. **El pie pasa al flujo: no.** `data-dock-flow` no cambia en ningún cuadro medido. **El área segura: sí, por el código.** Al llegar el teclado, el render ponía `--sheet-safe-bottom: 0px` de golpe, y el relleno inferior del pie perdía los 34 px del área segura del iPhone en el primer cuadro. El botón bajaba 34 px hacia el teclado que subía. Chromium no tiene área segura, así que el arnés no lo muestra.

**Qué cambia:**

- El borde sube en 200 ms con salida quint, un poco por delante del teclado. Desde el segundo cuadro va a la par o por delante de la curva de referencia.
- El área segura inferior baja con el borde, en la misma fracción, y al terminar queda en 0. Al cerrar el teclado vuelve igual.
- Android, escritorio y el diálogo, sin cambios.

**Dos opciones para el iPhone (solo en la hoja de prueba).** «B · adelantada» es la de la app: 200 ms. «A · a la par» usa la misma curva en 250 ms: va más pegada al teclado y lo deja tapar un poco más. Producción lleva B. Desde `9ee2628b` las dos llevan además los cambios de la sección siguiente, y comparan solo la duración, al abrir y al cerrar. Alejandro eligió B; ver «Elección de la curva», más abajo.

| Caso (botón tapado más de 16 px) | `adc649d5` | B (la app) | A (a la par) |
| --- | --- | --- | --- |
| Hoja de prueba, «Nota de prueba», primera vez | ~134 ms | ~17 ms | ~67 ms |
| Ídem, el aviso de iOS un cuadro tarde | ~150 ms | ~33 ms | ~100 ms |
| Ídem, con la medida guardada | ~33 ms (19 px como máximo) | 0 | 0 |
| Hoja de prueba, «Descripción de prueba», primera vez | ~134 ms | ~17 ms | ~67 ms |
| Ídem, el aviso un cuadro tarde | ~167 ms | ~67 ms | ~100 ms |
| Anotar, descripción, primera vez | ~100 ms | ~17 ms | ~17 ms |
| Ídem, el aviso un cuadro tarde | ~167 ms | ~50 ms | ~100 ms |
| Con la medida guardada (descripción y Anotar) | 0 (14 y 5 px como máximo) | 0 | 0 |

La primera vez, los primeros cuadros siguen tapando el botón con cualquier opción: la hoja no puede saber el alto del teclado hasta que iOS avisa. Desde la segunda apertura hay medida y la hoja arranca con el toque. Con la medida guardada, el botón no queda tapado en ningún cuadro.

## Segunda prueba en el iPhone, sobre `9ee2628b` (22 dic 2026)

Alejandro, literal: «pasa siempre, también las siguientes veces 17 pro mac». Y después: «pero tambien pasa q cuando se cierra el teclado el boton tarda en llegar abajo creo q es por la animacion, deberia sincronizarse con la de la entrada de la hoha y la cerrada del teclado».

- **iPhone 17 Pro Max.** El pie llega tarde siempre, también con la medida guardada (la hoja se anticipa) y también al cerrar el teclado.
- **No se sabe todavía:** la versión de iOS.
- **Lo que pide:** el pie sincronizado con el teclado en los dos sentidos, como una sola pieza con la hoja.

Que pase con la medida guardada le quita peso a «la hoja no sabía el alto». Quedan dos candidatas, ninguna confirmada:

1. **`sticky` se queda atrás en WebKit** mientras cambian en cada cuadro el alto del área y su `scrollTop`. En Chromium no se reproduce; no hay un iPhone aquí.
2. **La hoja arranca tarde o va más lenta que el teclado.** Al abrir, la anticipación espera el `click` del toque, que en iOS llega junto con el foco (`mousedown`), así que arranca a la vez que el teclado. Al cerrar no había anticipación: la hoja esperaba el `resize` de iOS, que llega con el teclado ya bajando.

**Qué cambia (solo iOS, solo como hoja):**

- **El pie sin `sticky` durante el movimiento.** Al empezar el movimiento del borde, el pie pasa a `relative`, en su mismo sitio del flujo. En cada cuadro se lleva al fondo visible del área con `translate`, en la misma pasada en que cambian el alto del área y su `scrollTop`. Al terminar vuelve a `sticky` en el mismo sitio. Es seguro por sí mismo: la posición es la que `sticky` le daría, calculada en el hilo principal. Si el pie está en el flujo (`data-dock-flow`), no se toca. Iba en A y en B, así que A / B solo separaban la curva.
- **El cierre con «Listo».** El foco sale sin destino con el teclado abierto: la hoja empieza a bajar ya, sin esperar el aviso de iOS, con el mismo tween que al subir. Cuidados:
  - pasar de un campo a otro no la baja: el `blur` tiene destino;
  - con un toque en la página en curso o reciente (el segmentado o el botón con el teclado abierto), no se anticipa, para que el `click` no caiga en otro control; espera el aviso de iOS, como antes;
  - si en 600 ms el teclado sigue ahí, la hoja vuelve a subir sobre él;
  - cerrar la hoja con el teclado abierto sigue igual que en el PR 213: la hoja baja con su spring y el cierre no se anticipa.

**Medido por cuadro en el arnés, al cerrar con «Listo»** (Chromium, el teclado de 336 px con la curva de referencia, dos tandas, la hoja de prueba con «Nota de prueba» y «Descripción de prueba», la primera vez y con la medida guardada). «Detrás» es el tiempo en que el botón queda más de 16 px por encima de donde iría pegado al teclado que baja.

| Aviso de iOS | `9ee2628b` (detrás) | Ahora (detrás) | Ahora (delante, botón bajo el teclado) |
| --- | --- | --- | --- |
| Al empezar | 17–33 ms | 17–134 ms | 0–33 ms |
| Un cuadro tarde | 50–117 ms | 17–33 ms | 17–50 ms |
| Dos cuadros tarde | 84–134 ms | 17–84 ms | 0–67 ms |

- Con el aviso de iOS al empezar, ahora sale peor en algunos casos. Es el arnés: el render que coloca la hoja (de 15 a 49 ms en Chromium sin GPU) ocurre en el `blur` y retrasa el primer cuadro, mientras el reloj del teclado simulado sigue corriendo. Antes ese mismo render ocurría con el aviso. Que en el iPhone el render sea más rápido y el aviso no llegue al empezar no está medido: [V].
- Al bajar, la curva rápida va a veces por delante del teclado: el botón queda unos px bajo el teclado que baja, hasta 67 ms. Al cerrar, A (250 ms) iba más pegada que B; en el iPhone se eligió B.
- El pie fuera de `sticky` no cambia nada en Chromium, donde `sticky` no se atrasa. Las pruebas comprueban la colocación.

## Elección de la curva (22 dic 2026, sobre `d40ed23e`)

Alejandro probó las dos opciones de la hoja de prueba en el iPhone 17 Pro Max. Se le preguntó cuál se ve mejor y si el botón todavía llega tarde. Respuesta, literal: «Mejor la B».

- **Queda B:** el token `keyboard`, 200 ms con salida quint, al abrir y al cerrar. Se quitaron la opción A (`keyboardEven`), la prop `keyboardTiming` de `BottomSheet` y el selector de la hoja de prueba. La hoja de prueba se queda.
- **El atraso del pie, resuelto con B.** En esa respuesta no lo mencionó. Se le preguntó aparte: «con la B, ¿el botón ya llega a tiempo al abrir y al cerrar, o todavía se atrasa un poco?». Respuesta, literal: «llega a tiempo». Vale sobre `d40ed23e`, en la hoja de prueba, en Safari de un iPhone 17 Pro Max.
- **La causa exacta no está separada.** No comparó si con A también llegaba a tiempo, así que no se sabe si era el `sticky`, la curva o el arranque del cierre.
- **No se sabe todavía:** la versión de iOS.
- **Alcance de la prueba:** un solo iPhone, en la hoja de prueba. La curva sigue siendo una aproximación. Sin probar: Anotar, Nueva meta, la app instalada y el otro teléfono, [V].

## Segunda revisión independiente, sobre `d40ed23e` (22 dic 2026)

Resultado: no se podía fusionar, por un BLOQUEA y un MAYOR. El revisor midió en Chromium con el área segura de 34 px emulada por CDP. El arnés de aquí no la tenía; ahora sí (`Emulation.setSafeAreaInsetsOverride`).

- **BLOQUEA · el campo quedaba debajo del pie al abrir el teclado.** El desplazamiento hasta el campo se calcula en el primer cuadro del movimiento. Para entonces el pie ya está fijado (`relative`), y `revealGeometry` solo contaba como tapadera un pie `sticky`: contaba 0 px. **Corrección:** cuenta cualquier pie que no esté en el flujo (`position !== "static"`), y mide su alto con el área segura final.
- **MAYOR · el pie pasaba al flujo cuando no debía.** Su alto se medía con el área segura entera (34 px de más) al empezar el movimiento, y la histéresis (136 px del PR 213) lo dejaba ahí. **Corrección:** se mide con el área segura final. Con 126 px libres, el pie sigue fijo.
- **NIT, corregidos:**
  - el área segura ya no queda a medias si una animación se interrumpe y la siguiente sale sin animar;
  - el área segura va de la fracción en que estaba a la final: de un teclado a otro (336 → 290) sigue en 0, y con una barra sin teclado no salta al terminar;
  - «Listo» y enseguida otro campo, sin medida guardada: la hoja deja de esperar el cierre al enfocar el campo. Era real por el código: si iOS no llega a esconder el teclado, la hoja se quedaba abajo hasta los 600 ms;
  - si el pie se sustituye a mitad del movimiento, el nuevo también se fija;
  - la frase sin medir de este documento sobre el render en el iPhone queda marcada [V].
- **El movimiento aprobado no cambia:** ni la curva, ni el arranque, ni el pie fuera de `sticky`. Cambia dónde termina el campo, así que hace falta una prueba corta en el iPhone (los pasos, al final).

**Dónde termina el campo, con el área segura de 34 px emulada** (borde superior del pie menos borde inferior del campo; negativo es el campo detrás del pie; pie de 80 px):

| Caso | `adc649d5` | `d40ed23e` | Ahora |
| --- | --- | --- | --- |
| Hoja de prueba, «Nota de prueba», primera vez y con medida | 24 px | **−56 px** | 24 px |
| Hoja de prueba, «Descripción de prueba» | 113 px | 113 px | 113 px |
| Anotar, descripción, primera vez y con medida | 24 px | **−56 px** | 24 px |

- **No medido en el arnés de aquí:** Anotar en «Nosotros» (el arnés no logró cambiar el contexto: el pie midió lo mismo que en «Yo») y Nueva meta (el arnés no la monta). **Medición del revisor** sobre `7456bad1`, en Chromium con el área segura de 34 px: Anotar en «Nosotros», pie de 132 px con el teclado, la descripción termina 24 px por encima del pie, y el pie sigue fijo en 390 × 844, 440 × 956 y 440 × 760. El MAYOR (126, 138 y 148 px libres) queda cubierto por la prueba de componentes, no por el arnés.
- **El movimiento, medido otra vez:** el botón tapado más de 16 px al abrir dura ~17 ms la primera vez, 50–84 ms con el aviso un cuadro tarde y 0 con medida guardada. Es lo mismo que la B de `d40ed23e`, en tres tandas.

## Revisión de `7456bad1` (22 dic 2026)

El revisor verificó `7456bad1`: el BLOQUEA, el MAYOR y los NIT están bien corregidos, y da el PR por listo para fusionar, a falta de la prueba en el iPhone. Quedaba un ajuste, que va antes de la prueba porque es un salto visible:

- **`withFinalSafe` recortaba el desplazamiento.** Con la hoja desplazada hasta el fondo, medir con el área segura final acorta el contenido 34 px, y el navegador recorta `scrollTop`. Al abrir el teclado, el contenido bajaba 34 px en el primer cuadro (en la medición del revisor, el campo de 690 a 724) y después subía. `d40ed23e` no lo hacía.
- **Corrección (la que probó el revisor):** se guarda el `scrollTop` del área (`[data-sheet-body]`) antes de medir y se devuelve el mismo valor después. Como es el mismo valor, `scrollAt` no lo toma como un desplazamiento de la persona.
- **Prueba:** con la hoja al fondo, al abrir el teclado `scrollTop` no retrocede. En jsdom el recorte se simula. **Falla con `7456bad1`**: queda 34 px atrás.

## Pruebas

- `src/components/ui/bottom-sheet-ios-keyboard.test.tsx` (jsdom con el agente de usuario de iOS): 45 pruebas: 12 de la revisión, 4 de la primera prueba en el iPhone, 8 de la segunda, 6 de la segunda revisión y 1 de la revisión de `7456bad1` (falla con `7456bad1`). Las 6 de la segunda revisión (el BLOQUEA, el MAYOR y cuatro NIT) **fallan con `d40ed23e`**. De la primera prueba, **3 fallan con `adc649d5`** (la curva contra la de referencia, el área segura y los 200 ms) y la de Android es una guarda. De la segunda, **3 fallan con `9ee2628b`** (el cierre con «Listo», el plazo y el pie fuera de `sticky`); las otras 5 son guardas: de campo a campo, el toque en curso, el cierre de la hoja (PR 213) y Android dos veces. De las 14 primeras, **10 fallan con `dca630a2`** (el `preventScroll` en el `blur`, el foco a la hoja con «Listo», la anticipación, la medida mayor, la medida menor, el plazo, la primera vez, la salida del campo y el desplazamiento a la par). Las 4 restantes son guardas que ya pasaban: Android ×2, sin toque y el selector de fecha.
- `src/components/ui/keyboard-anticipation.test.ts`: la detección de iOS, los campos que abren teclado y la memoria.
- `src/app/(internal)/interno/primitivos/keyboard-sheet-demo.test.tsx`: la hoja de prueba para el iPhone (abre, muestra y borra la medida, el botón del pie solo cierra, y ya no tiene selector A / B). En el arnés, tocar su campo de abajo con la medida guardada: el borde superior no se mueve, el campo se mueve una vez y termina a la vista sobre el teclado.
- El arnés no queda en el repositorio: es un andamio local (Vite con stubs del servidor). Su copia está fuera del repo.

## Para probar en el iPhone

Primero en la página de prueba de la vista previa del PR. No pide entrar a Juntia, no guarda nada y no toca ninguna base de datos. En producción no existe.

**Cómo llegar**

- En el iPhone, abrir en Safari el enlace de la vista previa con `/interno/primitivos` al final. El enlace está en el PR.
- Si Vercel pide iniciar sesión, entrar con la cuenta de Vercel del dueño del repositorio.
- Bajar hasta «BottomSheet con teclado» y tocar «Abrir la hoja de prueba».
- Para repetir «la primera vez», cerrar la hoja y tocar «Borrar la medida guardada». Una captura de la medida guardada nos sirve.

**Los pasos**

1. Tocar «Nota de prueba»: el campo queda entero por encima del botón, la primera vez (con «Borrar la medida guardada» antes) y con la medida guardada.
2. «Listo»: el botón baja con el teclado y termina en su sitio.
3. «Listo» y tocar enseguida otro campo; después, pasar de texto a monto.
4. Con el teclado abierto: tocar «Yo / Nosotros», la fecha y fuera de la hoja.
5. Cambiar de app y volver; girar el teléfono.
6. Desplazar la hoja hasta el fondo y tocar el último campo: el contenido no baja antes de subir.

Nos sirve la versión de iOS (Ajustes → General → Información).

**Después del merge, en la app**

- Lo mismo en Anotar y en Nueva meta, sin guardar.
- Lo mismo con la app instalada, abierta desde el ícono.

Si algo salta, ayuda mucho un video de la pantalla y el número del paso.
