# COMPONENT_SPECIFICATIONS.md — Juntia v1 · I2 Bosque & Arena
Lote 2 de 5. Visual: `Juntia DS v1 - 02 Componentes.dc.html`. Los tokens vienen de `DESIGN_SYSTEM.md`.
Etiquetas: **[A]** aprobado · **[P]** propuesta · **[V]** pendiente de validación técnica.

Convención de component tokens: `comp.<componente>.<parte>.<propiedad>`, que se convierte en `--comp-button-primary-bg`. Cada token apunta a uno semántico, salvo que se indique lo contrario.

## Datos de referencia (octubre, contexto Nosotros)
| Gasto | Monto | Pagó | Reparto | Sara | Tomás |
| --- | --- | --- | --- | --- | --- |
| Arriendo | 1.600.000 | Sara | Porcentaje 55/45 | 880.000 | 720.000 |
| Carulla Laureles | 186.400 | Tomás | 50/50 | 93.200 | 93.200 |
| Mercado del mes | 453.600 | Tomás | 50/50 | 226.800 | 226.800 |
| Cena en Carmen | 240.000 | Sara | 50/50 | 120.000 | 120.000 |
| Internet fibra | 89.900 | Sara | 50/50 | 44.950 | 44.950 |
| EPM | 270.100 | Tomás | 50/50 | 135.050 | 135.050 |
| **Total** | **2.840.000** | S 1.929.900 · T 910.100 | | **1.500.000** | **1.340.000** |

Saldo: Sara +429.900 y Tomás −429.900, así que **Tomás → Sara 429.900 · Por saldar**. Antes de Carulla el saldo era 523.100: Tomás pagó 186.400 y le corresponde la mitad, así que el saldo baja 93.200. Ahorro de octubre: Sara 500.000 (22 oct) + Tomás 400.000 (15 oct) = **900.000 apartado**, que no se suma al gasto. Japón: 11.340.000 de 18.000.000 (Sara 6.120.000 · Tomás 5.220.000); faltan 6.660.000 en 6 meses, o sea 1.110.000/mes sugerido. **P1, solo referencia:** grupo de 3 (Apto Laureles): total 3.600.000 · 40/35/25 · pagaron 2.100.000/900.000/600.000, así que Tomás → Sara 360.000 y Vale → Sara 300.000.


**DEC-G04 en estos datos:** Nosotros = consumo 2.840.000 · aportes 900.000 · `total_destinado_neto` 3.740.000 (planificación, nunca «Total gastado»). Yo, Sara = consumo 1.912.900 (412.900 privados + 1.500.000 parte) · aportes 500.000 · destinado neto 2.412.900. Las vistas no se suman. Tabla completa con retiros y gastos con meta en `HANDOFF_CLAUDE_CODE.md`. «Porcentaje 55/45» es un reparto configurable, no proporcional a ingresos.

---

## Button
- **Anatomía:** contenedor · ícono opcional (Phosphor Bold 17) · etiqueta (label.m; en tamaño lg 16/600).
- **Variantes:** `primary` (bosque lleno, una sola por vista) · `secondary` (pieza raised) · `ghost` (borde 1.5 subtle) · `danger` (fondo dangerSubtle + texto `coral.700` en claro, 5,39:1; `status.danger` en oscuro, 7,16:1).
- **Tamaños:** sm 36 / radio 12 · md 44 / radio 14 · lg 52–56 / radio 18. Área táctil mínima 44.
- **Tamaño por contexto** (elegido por Alejandro entre opciones del gestor, 17 dic 2026):
  - **La acción principal de un estado vacío:** `md`, 44 px, en todos. Es el `Button` primario, o `AnnotateFirst`. Si la acción navega, es un enlace con `linkStyles.primary`, que también mide 44 px.
  - **El pie fijo de una hoja** (`SheetDock` o `SheetActions`; también Pausar, Reanudar y Terminar una recurrente, en `lifecycle.tsx`): todos los pies de hoja, con el primario, el `danger` y el `secondary` en `lg`, de 52 px (confirmado por Alejandro el 17 dic 2026 a pregunta del gestor, «Sí, 52 px en todos»). Cancelar, en `ghost`, conserva su tamaño. Tampoco cambia «Reintentar» dentro del aviso de una escritura, que sigue en `md` (K). En fila, desde `sm`, el `ghost` de 44 px queda junto a acciones de 52, así que las acciones se centran en vertical.
  - **Las pruebas:** `src/components/shell/empty-state-actions.test.tsx` y `src/components/ui/sheet-anatomy.test.tsx`.
- **Estados:** hover `action.primaryHover` · pressed `action.primaryPressed` + translateY(2px) y la sombra de canto baja a 0 · focus anillo 2 px `focus.ring` con offset 2 · disabled `surface.sunken` + `text.secondary`, sin sombra, con `aria-disabled` · loading: ícono circle-notch girando a 0,8 s/vuelta, etiqueta en gerundio y ancho fijo (sin salto de layout).
- **Tokens:** `comp.button.primary.bg` → action.primary · `.fg` → text.onAction · `.edge` → `0 3px 0 forest.900` (oscuro `#22402F`) · `.highlight` → `inset 0 1px 0 rgba(255,255,255,.18)`.
- **Motion:** press con spring `snappy`; con reduced motion, sin desplazamiento (solo cambia el color).
- **A11y:** `<button>` nativo; los botones de solo ícono llevan `aria-label`. Contraste del primario: 8,7:1 en claro y 5,3:1 en oscuro.

## Input
- **Anatomía:** label (12/500 soft) · campo 46–48 px radio 14 `surface.sunken` con sombra interior · ícono final opcional · ayuda o error. El placeholder y el prefijo «$» del monto van en `linen.800` en claro (7,32:1 sobre sunken) y en `text.secondary` en oscuro (5,59:1).
- **Estados:** focus anillo 2 px `focus.ring` (sin cambiar el tamaño) · error borde 1.5 `status.danger` + ícono warning-circle + mensaje que dice cómo corregir, con el texto en `coral.700` en claro y `status.danger` en oscuro · disabled fondo canvas + borde punteado.
- **Monto:** `inputmode="numeric"`, máscara COP con puntos de miles, sin decimales, `aria-describedby` hacia la ayuda. Valor máximo 999.999.999; los importes largos reducen el tamaño con `clamp`, sin cortar el texto.
- **A11y:** el error se anuncia con `aria-live="polite"` y se enlaza con `aria-invalid` y `aria-errormessage`.

## Tabs / Segmented
- **Segmented** (Yo/Nosotros, reparto): riel sunken radio 14 · perilla radio 11 con elevación `elevation.raised` y fondo `surface.overlay` en claro y `charcoal.600` en oscuro · etiqueta 13/600 en `text.primary` (12,95:1 sobre sunken). `role="tablist"` o radiogroup según el caso, con flechas de teclado. La perilla se desliza con el spring `snappy` (x, y y ancho, desde la posición del segmento anterior) solo cuando cambia el valor: si el control se mueve en la página sin cambiar de valor (una hoja que crece, el teclado), no se anima; al montar tampoco, y con movimiento reducido salta (PR #207, causa raíz del «salto raro», 15 dic 2026). *Constancia:* hasta el 16 dic 2026 decía «con un layout animation spring `snappy`»; el layout animation animaba también los movimientos del control. Relleno horizontal de cada segmento: 12 px. **Excepción: el selector de contexto por debajo de 410 px lleva 8 px** (fundadores, 16 dic 2026, literal: «la combinación, saludo más chico y selector más angosto»; PR #207, variante 3), para que «Yo» y «Nosotros» queden iguales junto al saludo en todos los iPhone, de 375 a 440 px (el corte quedó en 410 px y no en 400 por los iPhone de 402 px; pre-revisión del gestor, 16 dic 2026). Conserva el alto de 38 px, que con el riel da 44 px de objetivo táctil, la etiqueta 13/600 y el contraste. El Segmented del reparto conserva sus 12 px. *Constancia:* hasta el 16 dic 2026 el relleno no estaba escrito aquí; el código usaba 12 px en todos los segmentados.
- **Subrayado** (filtros de lista): 14/600 · indicador de 2 px en tinta.
- **Contexto Yo/Nosotros:** siempre visible arriba en móvil y en el sidebar en escritorio. Cambiarlo dispara el motion «Context Transition».

## CategoryIcon
- **Tamaños:** sm 32/17 · md 40/20 (filas) · lg 48/24 (selector) · xl 64/30 (detalle). Radio = 32% del lado.
- **Color:** fondo y pictograma de la tabla 1.3 de DESIGN_SYSTEM, con contraste del pictograma ≥ 5:1 en claro y ≥ 7,5:1 en oscuro.
- **Forma = tipo:** cuadrada (gasto o ingreso) · círculo de ahorro (aporte) · círculo de contorno (liquidación).
- **Peso:** Duotone dentro de la ficha. Seleccionado: anillo 2 px de tinta, sin cambiar el fondo.
- Es decorativo (`aria-hidden`); la categoría se nombra en el texto de la fila.

## ExpenseRow
- **Anatomía:** ficha 40 · título 15/600 con elipsis · meta 12 (avatar 16 de quien pagó + reparto + fecha) · importe 15/600 tabular · badge de estado opcional.
- **Variantes:** gasto (tinta, sin signo) · ingreso (+, ficha arena) · aporte (+, verde ahorro, «ahorro, no es consumo») · liquidación (ícono ⇄, «no es un gasto») · privado (candado; **nunca aparece en el contexto Nosotros**) · por saldar (badge neutro punteado).
- **Estados:** hover fondo sunken radio 14 · pressed scale .99 · nueva (fondo savingSubtle que se desvanece en 1,2 s) · eliminando (colapsa la altura en 240 ms).
- **Responsive:** en móvil va en 3 columnas; desde md pasa a 4 (título · meta · reparto · importe).
- **A11y:** la fila es un enlace al detalle, con nombre accesible «Carulla Laureles, 186.400 pesos, pagó Tomás, 50/50, hoy».

## SharedBalance  [P]
- **Propósito:** separar lo que **pagó** cada persona de lo que **le corresponde**, y mostrar el saldo resultante.
- **Anatomía:** encabezado (title.l + resumen) · fila por persona: avatar + nombre + «pagó X · le corresponde Y (pct)» + estado («Le deben» / «Debe» / «Al día») · barra de 30 px radio 10 · leyenda · sugerencias de liquidación (deudor → acreedor, monto, badge) · acciones.
- **Codificación de la barra (misma escala para todas las personas):** tramo de color = lo pagado hasta la marca · marca vertical de 2 px en tinta = lo que le corresponde · tramo con contorno de tinta pasada la marca = puso de más · hueco punteado = le falta · tramo rayado en tinta al 55% = liquidó · contorno punteado pasada la marca = recibió.
- **Alcance:** P0 = pareja de exactamente dos. Grupos de 3 o más = P1 (la variante «Apto Laureles» es referencia, no criterio de aceptación).
- **Cálculo P0:** `share_i = Σ (parte_i de cada gasto según su reparto)`; `net_i = paid_i − share_i + settled_out_i − settled_in_i`. Repartos 50/50, porcentaje o importe; liquidaciones parciales. Sugerencia determinista: quien tiene `net < 0` → quien tiene `net > 0` por `|net|`. Nunca crea una transferencia. **[V]** Tests de la función pura en Claude Code.
- **P1:** optimización de liquidaciones para N personas, a definir con una decisión de dominio.
- **Reglas:** las liquidaciones no son consumo, no suman al gasto del mes y se listan aparte. No se asume 50/50. Los gastos privados no entran. Los colores de persona son configurables y cada uno lleva un patrón (sólido, rayado o punteado).
- **Estados:** por saldar · liquidado (barras justo en la marca, badge LIQUIDADO) · sin gastos compartidos (vacío con explicación) · cargando (skeleton de las filas).
- **N personas (P1):** una fila por persona; con más de 4 se muestran las 4 con mayor saldo y «Ver todas». Altura máxima de la sección: 4 filas.
- **A11y:** cada fila tiene texto completo. La barra lleva `role="img"` y `aria-label` («Sara pagó 1.929.900; le corresponden 1.500.000; le deben 429.900»). La tabla de desglose está disponible como alternativa.
- **Motion:** ver «Shared Balance» en MOTION_SYSTEM.

## GoalCard
- **Anatomía:** foto (focal point configurable) · scrim · metadatos (overline: COMPARTIDA/PERSONAL + fecha) · nombre (Brygada 1918 a 500, 32 en móvil y 56–132 en el inmersivo: el 88 % de los tamaños anteriores, como la escala de `DESIGN_SYSTEM.md` §1.4; GoalCard no existe en la 001 y su slice confirma los valores con el comp) · % · cinta · importe.
- **Cinta:** riel radio pill de 8–16 px · un tramo por persona (color + patrón) · tramo punteado = próximo aporte planeado (proyección, no certeza) · marca de ritmo = dónde deberían ir para llegar a la fecha (solo si la meta tiene fecha).
- **Fotografía** (**no aplica a MVP-1**: las metas no tienen foto en MVP-1 y esta regla pasa a MVP-2 con ADR-014; decisión de los fundadores del 17 de noviembre de 2026, maestro §15.10, decisión 24.13)**:** scrim degradado `rgba(10,12,13,.42)` arriba hasta 30%, transparente en el centro y `.82` abajo (claro); en oscuro +0,1 de opacidad. Texto siempre blanco con contraste ≥ 4,5:1 medido sobre la zona del scrim. **Focal point** guardado como `{x,y}` 0–1 → `object-position`. Crop: 4:3 en tarjeta, 9:16 en inmersivo móvil y 4:5 en escritorio. Fotos muy claras: el scrim inferior sube a .9 (detección por luminancia media [V]). Sujeto en el borde: el focal point manda y el título nunca se superpone a la zona de 30% alrededor del foco [V].
- **Fallback sin foto:** tinte del tipo de meta (`color.goal.tint.{tipo}.bg`; BRAND_FOUNDATION, «tinte de la categoría de la meta»; decisión del fundador del 10 de noviembre de 2026, Juntia DS v1 «08 Tintes de meta») + inicial gigante en serif en `.initial` + ícono Duotone del tipo en `.icon` (viaje airplane-tilt, vivienda house-line, boda heart, vehículo car-profile, educación graduation-cap, emergencias lifebuoy, otra flag-banner). Texto principal en tinta y secundario en `status.pending`. Sobre el tinte, el riel de la cinta lleva un borde interior de 1,5 px en `.edge`. En la pila y el abanico cada tarjeta conserva su tinte al 100 %; las traseras no se atenúan: la profundidad sale del desplazamiento, la sombra de la frontal y un filete de 1 px. El «+» de crear no lleva tinte. Lograda: ficha rellena de tinta con flag-checkered; archivada: ficha con contorno y archive; el ícono del tipo se queda.
- **Estados:** cargando foto (fondo #2A2D31 + skeleton del texto) · error de foto (fallback) · completada (flag-checkered + «Lo lograron», cinta llena).

## GoalStack  [P]
- **Anatomía:** hasta 3 capas visibles: la frontal completa, la segunda asoma 60 px con nombre y % y la tercera solo un canto de color. Pie con «N metas» + «Ver todas» (siempre visible, alternativa al gesto).
- **Metas en Inicio, sin metas.**
  - Fuera del vacío de Inicio (por ejemplo, Nosotros con historial y el mes vacío, que pinta el bento): **VI1** (pasada visual, «ya» de los fundadores, 16 dic 2026). Va la ficha de 88 de los estados vacíos con la frase y una sola acción, «Crear una meta», sin caja punteada.
  - **En el vacío de Inicio: una fila compacta**, que sustituye a VI1 solo en ese caso. En Nosotros, el vacío de Inicio es «sin gastos compartidos» (04·6): ninguna fila en el mes y nunca un pago ni una liquidación. En Yo, «sin movimientos del mes». Lleva el título «Metas», la bandera a 20 px en línea con la frase y «Crear una meta» como enlace de texto (`textLink`, 44 px). No lleva la segunda ficha, y a 1440 tampoco la tarjeta del módulo. El único vacío grande de la pantalla es el de gastos.
  - En Yo, sin movimientos del mes y sin metas ni aportes, el módulo no aparece. Si hay aportes del mes pero ninguna meta en la pila, aplica la misma fila. Esa línea es una extensión del gestor por coherencia, no una elección del fundador.
  - *Constancia:* Alejandro, 17 de diciembre de 2026, a la pregunta del gestor «En Inicio, sin gastos ni metas, aparecen dos estados vacíos seguidos… ¿Cómo lo dejamos?». Las opciones eran fila compacta, centrar Metas o dejarlo como está. Respondió: «Fila compacta (Recomendado)». Antes y después en `docs/audits/2026-12-v3-layout/`.
- **Cantidades:** 0 → estado vacío · 1 → solo la tarjeta, sin pila · 2 → frontal + 1 asomando · 3 o más → frontal + 2 · más de 3 → el conteo en el pie.
- **Gestos:** tocar la frontal la abre · tocar la que asoma la trae al frente (spring `card`) · deslizar horizontal recorre la pila: a la izquierda trae la siguiente y a la derecha la anterior, y el desplazamiento vertical empezado sobre la tarjeta sigue moviendo la página (decisión de los fundadores del 11 de noviembre de 2026; antes, deslizar vertical). Con movimiento reducido, el cambio es inmediato y sin elasticidad. Teclado: Tab entre tarjetas y Enter abre. Lector de pantalla: lista de metas, no un carrusel.
- **Escritorio:** la pila se abre en abanico horizontal (la segunda girada 4°) con «+» punteado para crear meta.
- **Abanico · hover y foco** (decisión del fundador del 10 de noviembre de 2026; Juntia DS v1, «08·7 Abanico · hover y foco»; MOTION_SYSTEM §4.1). Solo con `(hover: hover) and (pointer: fine)` y desde lg:
  - la tarjeta con hover o `focus-visible` sube 8 px, escala a 1,02 desde el centro inferior y, si estaba girada, se endereza a 0° (spring `card`); su sombra pasa de `elevation.float` a `elevation.overlay` en 180 ms con `ease.standard`, y las traseras conservan su filete de 1 px. En reposo, la frontal lleva `elevation.float`;
  - reacciona al instante y vuelve al reposo a los 60 ms; si el puntero pasa a otra tarjeta dentro de ese margen, va directo a la nueva;
  - hover en la frontal: las demás quietas. Hover en una trasera: esa y las de su derecha se desplazan 24 px a la derecha para que su franja (ícono, inicial y %) asome más; las de la izquierda no se mueven. El «+», a la derecha de todas, se desplaza con ellas para conservar la separación; el paso del abanico no cambia (tres capas como máximo);
  - «+» Crear meta: el contorno punteado pasa a tinta y el fondo toma un 3 % de tinta; el botón interior sube 3 px, escala a 1,04 y su sombra pasa de `raised` a `float`, con el mismo spring;
  - foco de teclado: el mismo efecto y el anillo de 2 px `focus.ring` con offset de 2 px;
  - movimiento reducido: sin escala ni desplazamiento, y la segunda conserva sus 4°; solo cambia la sombra, en 120 ms lineal.

## BudgetIndicator (opcional)
- Barra de 8 px · color del pictograma de la categoría · texto «Quedan X».
- **Cerca** (≥ 85%): texto ámbar con ícono warning. **Excedido:** barra rayada coral + «Se pasaron por X» + warning-circle. **Sin presupuesto:** fila punteada + «Crear presupuesto» (nunca un 0%).
- **P0:** cualquiera de los dos integrantes crea, edita o desactiva; se registra autor, fecha e historial; sin segunda aprobación ni activación automática. **Conflicto [V]:** si el otro guardó antes, no se sobrescribe: se muestra «Tomás cambió este presupuesto» con su valor y la opción de revisar.
- **P1:** presupuesto sugerido por historial, siempre con confirmación explícita.

## AppShell / Navigation
- **Móvil (< 768):** barra inferior flotante radio 24, raised, con sombra difusa sutil (0 10px 28px; 10% claro / 45% oscuro) · Inicio · Actividad · Anotar · Metas · Plan · Anotar integrado al centro, a ras de la barra: 54×54, radio 18, bosque, canto de 3 px, sin elevación ni anillo · columnas flexibles con 64 px al centro · etiquetas 11/500 en una línea · la activa en Fill sobre ficha. Respeta `env(safe-area-inset-bottom)`.
- **Tablet (768–1023):** barra inferior + contenido en 2 columnas.
- **Escritorio (≥ 1280):** sidebar de 248 px (fondo `surface.raised` en claro y `charcoal.950` en oscuro; destinos inactivos en `linen.800` en claro y `charcoal.200` en oscuro; el rail de 1024 comparte el fondo, pero sus destinos inactivos van en `text.secondary`) · logotipo · segmented de contexto · destinos de 46 px (Inicio, Actividad, Metas, Plan, Balance) · Anotar como bloque bosque fijo · perfil abajo. **Entre 1024 y 1279:** rail de 76 px (ver `RESPONSIVE_SPECIFICATIONS.md`).
- Skip link «Ir al contenido». `nav` con `aria-label` y `aria-current="page"`.

## BottomSheet
- `surface.overlay`, radio superior 30, asa de 36×5, scrim de carbón al 38% (claro) o 62% (oscuro).
- Alturas de parada: `peek` 380 px · `full` = viewport − 96. Se arrastra desde el asa o el contenido cuando el scroll está en 0.
- Spring `sheet`. Cierre con gesto hacia abajo, botón ×, Escape o toque en el scrim, salvo que haya cambios sin guardar (en ese caso pide confirmación).
- El área desplazable de la hoja solo se desplaza en vertical: `overflow-x: clip`, `overscroll-behavior` `contain` en vertical y `none` en horizontal, y `touch-action: pan-y pinch-zoom` (el zoom con dos dedos sigue). Ningún gesto la arrastra de lado, tampoco el encabezado de las hojas `bare`, que vive dentro de ella. Rebote elástico horizontal visto en la PWA del iPhone el 16 de diciembre de 2026, anterior al #211 (`docs/audits/2026-12-v3-overflow/`).
- **Anatomía de las hojas con formulario** (decisión de los fundadores del 16 de diciembre de 2026 sobre la auditoría de UX, PR 2 de anatomía; Alejandro, literal: «voy con lo q me recomiendas»; maestro §15.10, decisión 52):
  - **Solo en hojas.** Un formulario que también vive en una página (el alta de crédito, `/plan/creditos/nuevo`) lleva sus acciones en el flujo, al final de la tarjeta: el pie fijo en la página se pegaba al borde del viewport, sobre la barra inferior, y dejaba el relleno del área segura como hueco al final (V3 de Alejandro en el iPhone, 17 dic 2026; `docs/audits/2026-12-v3-layout/`).
  - **Pie fijo con la acción principal**, como Guardar en Anotar: va al fondo del área desplazable y se ve siempre, también con el teclado abierto y en las hojas largas. Lleva `20px + env(safe-area-inset-bottom)` de relleno inferior (20 px con el teclado) y, encima del botón, el aviso o el resumen que le corresponda. La hoja se apoya en el borde inferior visible que da `visualViewport`, así que el pie queda sobre el teclado y, si Safari la reporta, sobre su barra inferior [V]. Desde md (diálogo), el pie no es fijo. Con el texto ampliado, cuando el área de la hoja mide 16 rem o menos, el pie vuelve al flujo y ya no es fijo, como el de Anotar (M4 del #207): fijo, taparía casi todo el formulario. **Con el teclado abierto, el pie también vuelve al flujo, al final del contenido, si lo que queda del área por encima de él no alcanza para un campo con su etiqueta: menos de 120 px** (lo visible − 96 − el alto del pie). Para volver a fijo hacen falta 136 px (16 de histéresis), así que no oscila si el pie crece al escribir. 120 px es el campo más alto (el monto de Anotar, 62 px), más su etiqueta y la separación (26) y los márgenes con que se lleva a la vista (12 + 12), redondeado. A 375×667 con el teclado, el área mide 235 px y el pie 136–195: va al flujo. A 440×956, el área mide 524 px y sigue fijo. Sin teclado y como diálogo, nada cambia. El pie fijo ya ocupa su sitio al final del contenido, así que pasar al flujo no cambia el alto ni mueve el borde superior; solo deja de tapar el campo, que se lleva a la vista una sola vez, al terminar. Al cerrar el teclado vuelve a fijo. *Constancia:* M2 del pase de Impeccable sobre `5ccaded4`: a 375, el campo enfocado quedaba 8–36 px bajo el pie. Lo aprobó Alejandro el 17 de diciembre de 2026, a la pregunta del gestor «¿Hago que el pie baje con el contenido cuando el teclado deja poco espacio?», con el literal «me voy con tus recoemdnaciones pero q se pruebe bien». El criterio está en `dockInFlow` (keyboard-geometry.ts).
  - **La × en el encabezado** de todas las hojas, a la derecha y de 44 × 44, como en los marcos `bare`. Ya no hay «Cerrar» al final.
  - **Descartar cambios:** con algo escrito o elegido, cerrar por cualquier vía (Escape, la ×, el scrim o el gesto) pide confirmación con el texto de Anotar («¿Descartar los cambios?», «Lo que escribiste no se guardará.», «Seguir editando», «Descartar»). Vale también para las variantes de escritorio en `Modal` (Registrar liquidación, Mover e Invitar). Enviar no deja la hoja limpia: si la validación o el servidor rechazan el envío, lo escrito sigue protegido. Mientras una escritura está en curso o tiene resultado desconocido, manda la protección de esa escritura y no se pregunta por descartar. Un conflicto de versión tampoco pregunta (Editar presupuesto): lo escrito ya no se puede guardar, el campo pasa a lo vigente y lo de la persona queda solo como referencia («Tu cambio: $Y»); tras «Revisar», cuenta solo lo que se escriba sobre la versión nueva. Un buscador que no forma parte de lo que se guarda (Vincular) no cuenta como un cambio.
  - *Límite conocido, pendiente de gate (no es decisión):* «Cancelar», donde existe dentro del formulario, cierra sin preguntar. El literal de la decisión no lo resuelve.
  - Las hojas con formulario que no llevan pie fijo, y por qué: Vincular recurrente (cada candidato trae su propio «Vincular»; no hay una acción principal) y el editor de distribución (es una página; su hoja de metas lleva «Listo» al final y la × se llama «Cerrar»).
  - *Constancia:* hasta esta decisión, el primitivo de la 001 cerraba las hojas sin `bare` con un botón «Cerrar» al final del contenido, sin ×, y no pedía confirmación aunque hubiera cambios. Esta viñeta ya lo exigía, pero solo Anotar lo cumplía. La acción principal iba dentro del contenido desplazable: en hojas largas quedaba fuera de la vista desde la apertura, y con el teclado abierto, debajo de él.
- **K, corrección de accesibilidad de la auditoría de UX (no es parte de la decisión 52):** «Reintentar» y «Cargar lo vigente» de las hojas de flujo de caja, crédito, patrimonio y proyecciones usan el botón de tamaño normal, de 44 px visibles, y no el pequeño de 36 px.
- Por debajo de md, la hoja se apoya abajo. Cuando su contenido cambia de alto (otra vista, como Anotar ↔ «Cómo se pagó», o un pie que crece, como el resumen de Nosotros), el **alto** se interpola con el spring `sheet`: la hoja crece o se acorta por arriba y el pie no se mueve. Con el teclado, el borde inferior sube con el mismo spring, así que el borde superior queda quieto mientras la hoja se apoya en el teclado; el campo enfocado se lleva a la vista una sola vez, al terminar. **En iOS** (teclado sin saltos, 22 dic 2026; V3 de Alejandro: «cuando se abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan»; `docs/audits/2026-12-teclado-sin-saltos/`): (1) al pasar el foco de un campo a otro de la hoja, el campo se vuelve a enfocar con `preventScroll`, y con «Listo» el foco pasa a la hoja (parte de la técnica de `usePreventScroll` de React Aria; antes iOS desplazaba el viewport visual y la hoja lo compensaba después: subía, bajaba y volvía a subir). Límite: el campo que ya tenía el foco al abrir la hoja (el monto de Anotar) no pasa por ese `blur`, y al tocarlo iOS aún podría desplazar la página [V]; (2) al tocar un campo con el teclado cerrado, la hoja sube ya con el último alto de teclado medido en ese teléfono, orientación y tipo de teclado (numérico o de texto), y la medida real manda cuando llega (si es menor, solo al cumplirse 600 ms); la primera vez no se anticipa; sin teclado en 600 ms (uno físico) baja y recuerda 0; no anticipan un deslizamiento, el foco sin toque ni el que llega tras tocar otro control (Guardar con errores), ni los selectores de fecha y hora. La medida se guarda en `localStorage` del teléfono (`juntia:teclado`: el alto en px por pantalla y tipo de teclado), no se borra al cerrar sesión y no se guarda si es imposible (más del 80 % del alto) o se tomó a mitad de un giro; (3) el borde sube con el tween `keyboard` (200 ms con salida quint, un poco por delante del teclado; elegida en un iPhone 17 Pro Max en la hoja de prueba, «Mejor la B», 22 dic 2026; [V]) en vez del spring, y el área segura inferior del pie baja con él en la misma fracción (antes pasaba a 0 en el primer cuadro y el pie bajaba los 34 px del área segura hacia el teclado: «el boton de cerrar la hoja llega tarde», Alejandro en el iPhone, 22 dic 2026); mientras el borde se mueve, el pie (`data-sheet-dock`) deja `sticky` y se coloca en cada cuadro con el alto y el desplazamiento del área, y al terminar vuelve a `sticky` en el mismo sitio (salvo con `data-dock-flow`); fijado así, sigue contando como tapadera para llevar el campo a la vista, con su alto final (sin el área segura que pierde con el teclado), y con ese mismo alto se decide si pasa al flujo; con «Listo», la hoja baja con el `blur` sin esperar el aviso de iOS (no con un toque en la página en curso ni al pasar de un campo a otro; si en 600 ms el teclado sigue, vuelve a subir), y el campo llega a la vista **durante** ese movimiento, no al final; si la persona desplaza el área mientras tanto, la hoja deja de mover el desplazamiento; (4) al pasar de un campo a otro con el teclado abierto, el desplazamiento es suave. Cerrar la hoja sigue con el spring `sheet`. Android, escritorio y el diálogo no cambian. El alto no lleva un spring propio: con cada aviso del teclado (iOS manda varios, de forma progresiva), el alto y el borde inferior vuelven a fijar su objetivo juntos desde donde van, y en cada cuadro el alto recorre la misma fracción que el borde. Lo que iOS desplaza el viewport visual (`offsetTop`) no es un movimiento de la hoja: se corrige en el mismo cuadro, sin spring. El borde superior nunca sube por encima de su reposo ni sale de la vista (B1 del pase de Impeccable sobre `5ccaded4`, 17 de diciembre de 2026: con varios avisos, llegaba a −189 px en la auditoría (−171 a −194 px en el arnés)). Al cerrar la hoja con el teclado abierto, el borde baja con el mismo spring. Con `holdKey`, la hoja no se acorta dentro de la misma vista y el mismo contexto (decisión del 12 nov 2026: Gasto → Ingreso en Anotar); si cambia la vista o el contexto, sí se acorta, y mientras el alto se interpola la retención no lo fija. Corrección de un defecto, no un diseño nuevo: Alejandro reportó «cuando en la bottomsheet de anotar cambio entre solo tu y nosotros aparece lo del pago 50 y 50 y se tapan el switch de tu y nosotros». Por eso, si un cambio hace crecer el pie fijo de Anotar, la hoja se desplaza lo justo para que el control recién tocado o el campo enfocado no queden debajo de él. El final de la hoja lleva `20px + env(safe-area-inset-bottom)` de relleno inferior sin teclado y 20 px con teclado, también en las hojas sin pie propio (Nueva meta, planes, presupuesto). Con «Reducir movimiento», todo es inmediato. (Regresión del PR #207 en la PWA del iPhone, 16 de diciembre de 2026; no cambia el diseño.)
- Desde md se convierte en diálogo de 520 px de ancho, centrado en horizontal y **anclado arriba**: empieza a `max(48px, 8dvh)` más el inset seguro superior y, si el contenido cambia de alto, crece o se acorta por abajo; si no cabe, se desplaza por dentro y nunca pasa de 16 px (más el inset inferior) del borde inferior. Foco atrapado; al cerrar vuelve al disparador. (Decisión de los fundadores del 12 de noviembre de 2026, PR #81; antes «diálogo centrado».)

## Modal
- 400–480 px, radio 26, overlay, elevación overlay. Título serif 28 · cuerpo body.m · acciones a la derecha (la destructiva al final).
- Desde md, anclado arriba como el BottomSheet adaptativo (mismo borde superior y mismo crecimiento hacia abajo), **salvo las confirmaciones** (el tamaño de confirmación, 440 px), que siguen centradas; por debajo de md, centrado. (Decisión de los fundadores del 12 de noviembre de 2026, PR #81.)
- `role="alertdialog"` para las destructivas. El foco inicial va en Cancelar.

## Chart
- Barras mensuales radio 8/3, el mes actual en tinta y el resto en sunken. Etiquetas sobre la barra en 11/600.
- Nunca se apilan ahorro y gasto. Tabla equivalente oculta para lectores de pantalla y tooltip accesible por teclado.
- **En Análisis (decisión de los fundadores del 11 de noviembre de 2026, F71-3 del PR #71):** el tooltip por teclado y la tabla oculta se sustituyen por una **tabla visible desplegable** bajo el gráfico, «Ver cifras exactas» / «Ocultar cifras exactas», con el patrón de «Cómo se calcula» de la PlanningNote (botón de 44 px con `aria-expanded` y `aria-controls`). El gráfico queda decorativo para el lector de pantalla y la tabla desplegable es su equivalencia accesible, para teclado y para lector.
- **Motion:** las barras crecen desde la base (stagger de 40 ms); al cambiar de mes hacen crossfade de valores con counter.

## Skeleton
- Replica la geometría exacta del componente final (alto de fila 60, ficha 40, tarjeta de meta 228).
- Color `skel` (#E7DFD0 / #22262A). Pulso de opacidad 1 → .55 en 1,6 s, ease-in-out. Sin shimmer.
- Reduced motion: estático. `aria-busy="true"` en el contenedor y un texto oculto «Cargando movimientos».

## Toast
- Fondo inverse, radio 16, 14/500, ícono Fill. Acción opcional (Deshacer o Reintentar).
- Duración: 6 s con acción, 4 s sin acción. Se pausa con hover o foco.
- Error: dangerSubtle + texto en tinta + ícono danger. `role="status"` (éxito) o `role="alert"` (error).
- Sube 16 px con spring `gentle`; con reduced motion solo aparece por opacidad.

## ChangePreview  [P]
- Lista de cifras que cambian: etiqueta · antes (tachado, `text.secondary`) → después (`text.primary` 15/600) · nota opcional 12. Solo cifras visibles para quien mira; nunca privados del otro.
- A11y: `role="list"`; cada fila tiene `aria-label` «X: antes …, después …».

## FundingLedger (reparto ≠ fondos)  [P]
- Dos bloques con borde 1.5 `border.subtle`, radio 18 y título overline: «Reparto del gasto · quién lo asume» (barra por persona, define el balance) y «Fondos de la meta · de quién son» (un campo de importe por aportante, con un tope en lo que tiene disponible).
- Validación: la suma de los fondos = importe usado (si no, Guardar se bloquea y se dice cuánto falta); el uso nunca supera el gasto. Badge «Pide aprobación» en la fila del otro integrante. Los fondos propios se aplican al registrar; los ajenos, solo al aprobar.

## ConfirmationBadge y solicitud pendiente  [P]
- Seis estados: PENDIENTE DE {nombre} (neutro, borde punteado, hourglass) · APROBADO (savingSubtle, check-circle) · {nombre} NO APROBÓ (sunken, minus-circle, sin rojo) · SOLICITUD CANCELADA (sunken, x, sin rojo) · NO SE REGISTRÓ (danger, solo errores del sistema) · CON META (savingSubtle, piggy-bank).
- SOLICITUD CANCELADA la añade el PR #111 (C-6, maestro §15.10, decisión 30.3), con la forma de NO APROBÓ. **Aprobada visualmente por los fundadores el 26 de noviembre de 2026**, con este texto:
  > Aprobamos visualmente la variante «SOLICITUD CANCELADA» de ConfirmationBadge, conservando la anatomía, el tono neutro y el lenguaje visual del componente existente.
- La tarjeta pendiente aclara que el gasto ya está registrado y que solo falta el uso de los fondos del otro; ofrece «Cancelar solicitud». No vence.

## PlanningNote (destinado neto)  [P]
- Nota secundaria en `surface.sunken`, radio 16: overline «Destinado neto · para planificar» · valor 17/600 · frase fija «No es lo gastado ni un saldo bancario» (si es negativo: «Negativo: liberaron de metas más de lo que destinaron»).
- «Cómo se calcula»: botón (≥ 44 px) con `aria-expanded` que despliega un `<dl>` con Gasto, + Aportes, − Retiros, − Gastos pagados con metas, = Destinado neto. Los signos tienen texto accesible («más», «menos», «igual a»).
- Nunca es el número héroe ni se rotula «Total gastado». Se usa en Análisis; se puede reutilizar en cualquier resumen de periodo.

## Flujo Mover a Pareja  [A]
A1 detalle personal (botón secundario «Mover a Pareja») · A2 importe, participantes y reparto; el pagador original se muestra fijo · A3 ChangePreview + aviso de visibilidad · A3b confirmando · A4 resultado con fila «movido desde Yo» y toast con «Deshacer» (solo si el servidor lo permite) · A5 error sin conexión con Reintentar (misma clave). Con financiación de una meta personal: en lugar del botón, LimitNote que explica que primero hay que revertir ese uso. Escritorio: diálogo de 520 px.

## Flujo Gasto con meta  [A]
B1 «Cómo se pagó: Con una meta» + metas del mismo contexto (las personales, deshabilitadas en Nosotros con el motivo) · B2 importe + FundingLedger · B3 efecto «ahora» y «si aprueba» · B4 gasto ya registrado + tarjeta de solicitud pendiente (cancelable, no vence) · B5 la otra persona aprueba o rechaza la cantidad exacta · B6 aprobado · B7 rechazado: el gasto sigue y solo cuentan los fondos propios. Errores: fondos insuficientes por aportante, aportes cambiados antes de aprobar, sin conexión.

> Nota de implementación (PR D de la 004): desviación aprobada por los fundadores el 10 de noviembre de 2026: en lugar de una fila propia (comp 04·11), «Cómo se pagó» es una ficha en la fila «Hoy · Solo tú» que abre una subhoja, para que la hoja de 390 px respete su altura máxima (UX 2); «Dinero del mes» sigue por defecto y la ruta mínima no cambia. B1 ofrece metas activas o logradas, nunca archivadas (FR-050 de la spec 004).

## Cuenta (02·9–02·10, pantallas 04·14–04·19)  [P]
### AccountButton
- **Anatomía:** avatar 40 (radio 14, color y patrón de persona) en un área de 44 · anillo de 1,5 px `border.strong` con separación `surface.canvas` · ficha de engranaje de 20 en `surface.raised`.
- **Props:** `user`, `onOpen`. **Estados:** normal, foco (anillo 2 px `focus.ring`), presionado (scale .96). **A11y:** `<button aria-label="Mi cuenta">`, title en escritorio. **Posición:** a la izquierda del encabezado de Inicio, Actividad, Metas y Plan.
- **Sidebar:** fila de 56 «Nombre · Mi cuenta · con {pareja}» + caret; `aria-current="page"` dentro de Cuenta. Rail de 1024: avatar 36 en un área de 48.
### ProfileHeader
Avatar 72 (inicial en Brygada 1918, color del sistema, no editable) · nombre `title.xl` · correo `body.m` (`overflow-wrap:anywhere`) · botón secundario «Editar perfil» de 44. Sin datos financieros.
### AccountMenuItem
Reutiliza la fila de lista. Ficha de 40 con fondo de categoría · título 15/600 · subtítulo 13 · valor + caret. Variantes: navegación, valor, externa (`role="link"`, arrow-up-right) y cargando. Lo que la app no hace no se muestra como fila: se usa LimitNote. Alto mínimo 64. «Cerrar sesión» va separado por un borde `border.strong`, en tinta y no en rojo.
### ThemeSelector
`radiogroup` de 3 tarjetas con miniatura. Flechas cambian y aplican. Seleccionada: anillo 2 px + ícono Fill. El tema cambia con la transición de color de 180 ms de MOTION_SYSTEM (instantáneo con reduced motion). Persistencia [P][V]: `profiles` + cookie leída por el script bloqueante.
### CoupleStatus
Avatares superpuestos (el pendiente con contorno punteado) · badge (ACTIVA, PENDIENTE, SOLO TÚ, NO VÁLIDA) · título serif 32 · línea de contexto. Nunca muestra saldos ni el correo del otro.
### SensitiveActionConfirmation
`alertdialog`, consecuencia en una frase, foco inicial en la opción segura, Escape cancela, botón `danger` con estado «…ando» y error que dice qué quedó igual. Solo para acciones irreversibles (anular invitación). No se usa para cerrar sesión.
### LimitNote
Nota informativa en `surface.sunken`, radio 16, ícono info + título 14/600 + texto 13. No es un control: sin caret, botón ni badge técnico. Se usa en «Salir de la pareja», «Eliminar tu cuenta» y «No se puede mover este gasto». `role="note"`.
### Seguridad y sesión, Exportar
- **Seguridad y sesión:** correo de solo lectura · «Cambiar contraseña» envía un enlace seguro (estado enviado) · «Esta sesión» con Cerrar sesión ghost.
- **Exportar:** hoja con radiogroup JSON/CSV, qué incluye y qué no, estados preparando, listo (Descargar) y error (no se descargó nada). Aclara que no sirve para restaurar.

## Badge de estado
POR SALDAR (neutro, borde punteado, clock) · LIQUIDADO (savingSubtle, check-circle) · EXCEDIDO (danger, texto `coral.700` sobre dangerSubtle en claro y `status.danger` en oscuro) · CERCA DEL LÍMITE (warning) · PRIVADO (sunken, texto `text.primary`, lock). Siempre ícono + texto, 11/600, tracking .06em.

## Anotar gasto (flujo)  [P]
1. **E1 · Monto + categoría:** la hoja abre con foco en el monto y teclado nativo. Muestra las 5 categorías recientes y un resumen editable (fecha, pagador, reparto), con Guardar habilitado al tener monto + categoría.
2. **E2 · Detalles:** descripción, fecha, contexto, pagó, participantes y reparto (50/50 · Porcentaje · Importe).
3. **E3 · Error:** si el personalizado no suma el total, Guardar queda deshabilitado y aparece «Faltan $20.000 por asignar».
4. **E4 · Guardando:** spinner en el botón y campos bloqueados. Sin promesa offline.
5. **E5 · Guardado:** la hoja se cierra, el total cuenta hacia arriba, la fila nueva queda resaltada y el saldo se tacha y se actualiza. Toast con Deshacer de 6 s.
- **Teclado:** nativo `inputmode="numeric"` [P] (ver la comparación en el archivo visual).
- **Escritorio:** diálogo de 520 px con atajo `N`, Enter guarda y Escape cierra.
- **Registro único (DEC-G04):** el mismo flujo registra privado o compartido con el campo Contexto. Un gasto compartido se guarda una vez.
- **Reclasificar privado → compartido:** desde Editar gasto, cambiar Contexto a Nosotros y confirmar el reparto es una sola acción. Anula el privado y crea el compartido de forma atómica y auditada (ADR-001); nunca quedan dos gastos activos. **[V]**
- **Pagar con una meta:** el gasto sigue siendo uno solo; el uso de la meta se asigna por aportante y pide confirmación si usa aportes del otro integrante. **[V]**
