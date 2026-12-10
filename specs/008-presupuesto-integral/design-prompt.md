# Prompt de los comps · 008 Presupuesto integral v1 («distribución mensual»)

> **Nota del 10 de diciembre de 2026 (decisión 34.24).** Este prompt describe el
> **estado anterior a los comps y a las decisiones 34.15 a 34.23**: el nombre
> visible sin elegir, «Quitar ajuste» prohibido y las preguntas de producto
> abiertas. Es histórico y no se reescribe. Lo vigente: los fundadores aprobaron
> los comps («Aprobados, con notas (Recomendado)») y eligieron **«Distribución
> mensual»**; las preguntas de producto de abajo quedaron respondidas por la 34.15
> («Quitar ajuste» existe), la 34.20 (la cifra de lo común entra en el historial
> de Nosotros sin subir su versión) y la 34.23 (el horizonte llega al mes en curso
> + 12); el largo máximo del nombre de «Otro» sigue para el Plan. Lo demás de la
> 34.15 a la 34.23, las notas para la implementación y dónde están los comps:
> `design-comps.md`.

**Estado:** borrador para revisión (9 de diciembre de 2026), **ronda 0**.
**Cambio de herramienta:** el diseño de Juntia ya no se hace en Claude Design,
sino en **artifacts de diseño**. Los fundadores le pasan este prompt a Claude,
que hace los comps como un artifact de diseño **a partir del artifact con el
diseño actual del proyecto**, que es la referencia visual obligatoria:
<https://claude.ai/artifact/7jf4PyxAZb8S1Jm3cPoCma#artboard-10ff2c1220a1>. Así se
mantiene la dirección I2 Bosque & Arena sin reabrirla. **No se pasa hasta el GO**
de la revisión adversarial del gestor y de GPT sobre este PR. Los agentes no
publican el artifact: lo pide Alejandro. Hasta la 007 se usaba Claude Design
(`specs/007-recurrentes-calendario/design-prompt.md`); este prompt conserva su
estructura, su nivel de detalle y su forma de pedir variantes.

**Autosuficiente.** Quien recibe el prompt no tiene el repositorio. Todo lo
necesario de la spec y de la decisión 34 va copiado dentro: los estados, los
casos, los textos obligatorios, los candidatos de nombre, las preguntas `[P]` y
los criterios de aprobación. Las referencias entre paréntesis (FR-0xx, 34.x,
DEC-…) son solo de trazabilidad.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor:

1. el maestro y sus decisiones (§15, en especial la decisión 34 y las 28.3, 28.7,
   28.8, 28.9, 28.11 y 28.16; DEC-R01, DEC-R17, DEC-G04 y §15.3 y §15.4);
2. los ADR (ADR-021 · Distribución mensual cuando se acepte, y los que cita la
   spec: ADR-004, ADR-007, ADR-010, ADR-015 a ADR-018) y los contratos de dinero
   y privacidad;
3. el sistema de diseño de `docs/design/` y las convenciones de
   `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`;
4. la spec 008 (`specs/008-presupuesto-integral/spec.md`);
5. los comps.

Los comps son **propuestas** `[P]`: se aprueban viendo la pantalla y **no deciden
el alcance**. **Un comp no modifica un ADR**, ni la spec, ni una decisión. Si un
comp contradice algo de más arriba, manda lo de arriba y el comp se corrige. Donde
este prompt resume una regla, cita su FR o su decisión: ante cualquier duda, manda
lo citado, no el resumen.

- **El nombre visible no está cerrado** (28.7). «Distribución mensual» es la
  preferencia inicial y aquí es **nombre de trabajo**. El prompt pide un tablero
  con los tres candidatos («Distribución mensual», «Organización mensual» y
  «Presupuesto mensual») para que los fundadores elijan viéndolos. El elegido
  entra en `docs/GLOSSARY.md` solo cuando se apruebe.
- **ADR-021 se escribe en paralelo** (34.11 y 34.12). Este prompt no lo anticipa:
  si ADR-021 fija algo que contradiga una línea de aquí, manda ADR-021 y el prompt
  se corrige antes de pegarse.
- **Las preguntas visuales** que el diseño deja a los fundadores son D-1 a D-22
  («Preguntas visuales», dentro del texto que se pasa). Ningún comp las cierra:
  las cierran los fundadores al aprobar.
- **Preguntas de producto que el prompt no dibuja.** Al redactarlo salieron
  cuatro cosas que la spec no define y que no son visuales, así que no se piden
  en los comps y quedan para el gestor (ADR-021 o el Plan): (1) si se puede
  quitar un ajuste futuro y volver a la vigente; (2) el largo máximo del nombre
  de «Otro»; (3) si el cambio de la cifra de lo común aparece en el historial de
  Nosotros y si sube su versión (FR-022 y FR-083 lo permiten, no lo exigen);
  (4) qué mes exacto es el último del horizonte de 12 meses. El prompt usa
  marcadores neutros en las tres últimas y prohíbe dibujar la primera.
- **Datos ficticios.** El repositorio es público (25.1): todas las cifras de este
  documento son ficticias, redondas a propósito, y no forman parte del dataset
  dorado. Usan a Sara y Tomás, las personas del sistema de diseño; la spec usa a
  Ana y Bruno. Las pruebas usan las cifras de la spec, no las de aquí.

## Qué se pega

**Todo el bloque de texto de abajo, de «Haz los comps» al final de «Criterios de
aprobación», tal cual**, en una conversación con Claude que pueda abrir el
artifact de referencia y publicar artifacts. Va en un bloque de código para que
GitHub muestre el botón de copiar y no se pierda el formato. **No se pegan** este
encabezado, ni la sección «Criterios de aprobación» de fuera del bloque (que es la
versión para los fundadores, con sus referencias), ni «Lo que sigue».

Si un solo mensaje se queda corto, se puede pasar en dos: el primero, de «Haz los
comps» al final de 08·6, y el segundo, de 08·7 al final, en la misma
conversación, pidiendo que añada las pantallas al mismo artifact.

## Prompt

```text
Haz los comps de la DISTRIBUCIÓN MENSUAL de Juntia (nombre de trabajo; ver
08·11) como un ARTIFACT DE DISEÑO, con una mesa de trabajo (artboard) por
pantalla y estado.

REFERENCIA VISUAL OBLIGATORIA: el artifact con el diseño actual de Juntia,
https://claude.ai/artifact/7jf4PyxAZb8S1Jm3cPoCma#artboard-10ff2c1220a1
Ábrelo antes de empezar y parte de él: sus tokens, tipografía, componentes,
navegación y pantallas de Plan. Es la dirección I2 · Bosque & Arena, que está
elegida y NO se reabre: no propongas otra paleta, otras fuentes ni otro estilo.
Si no puedes abrirlo, detente y dilo; no inventes el sistema.

Juntia es una app de finanzas para parejas (dos personas, cada una con su
contexto privado «Yo» y uno compartido «Nosotros», que se eligen con un
selector Yo/Nosotros). Este texto trae todo lo que necesitas; las referencias
entre paréntesis (FR-0xx, 34.x, DEC-…, ADR-…) son solo de trazabilidad para
los revisores: no tienes que buscarlas.

Del sistema, usa tal cual: tokens de color de I2 en claro y oscuro, Brygada
1918 para titulares, Onest con cifras tabulares para interfaz y dinero, Spline
Sans Mono solo para metadatos (fechas, versiones), radios, sombras y los
componentes del artifact de referencia (hoja inferior, modal anclado arriba
desde 768 px con las confirmaciones centradas, segmentado, ficha de categoría,
badge de estado, vista previa de cambios, toast, skeleton, y los patrones de
Plan y de Recurrentes si están). Si un componente no está en la referencia,
créalo con el mismo lenguaje y márcalo `[P]`. Iconos SOLO Phosphor con los pesos
del sistema (Regular en línea, Fill activo, Bold en botones, Duotone en
fichas); nada de emojis. Copy en español de Colombia, tuteo, frases cortas, el
nombre propio primero («Sara planea…»), COP sin decimales ($1.500.000), sin
exclamaciones de alarma y sin culpa.

QUÉ ES. Una capa NUEVA y OPCIONAL de planificación mensual. Cada persona, en
Yo, escribe la BASE del mes (lo que indica para repartir; no es un ingreso
registrado) y la reparte entre unos pocos DESTINOS. Luego ve, por destino, lo
ASIGNADO frente a lo EJECUTADO real del mes. En Nosotros, la pareja reparte lo
que cada uno declaró en su Yo para el destino «Lo de Nosotros». No es liquidez,
ni saldo, ni flujo de caja: no dice cuánto dinero hay ni cuánto queda en
ninguna cuenta. No cambia NINGUNA cifra de Inicio, Actividad, Balance,
presupuestos por categoría, Análisis ni Metas.

Destinos (lista cerrada; no se crean otros):
- Día a día;
- Compromisos recurrentes;
- Provisiones (por meta: una meta normal, con fecha, marcada como «provisión»
  dentro de la distribución);
- Metas (por meta);
- «Lo de Nosotros» (solo en Yo: lo que la persona planea destinar a lo común);
- «Otro», UNO solo, con un nombre que pone la persona (por ejemplo, «Abonos a
  la tarjeta»).
En Yo, provisiones y metas solo admiten metas PRIVADAS propias; en Nosotros,
solo metas COMPARTIDAS. En Yo no hay asignaciones a metas compartidas.

REGLAS QUE EL DISEÑO NO PUEDE ROMPER:
1. Nunca «te alcanza», «puedes pagarlo», «dinero disponible», «tienes
   disponible», «saldo», «sobra», «excedente», «queda para gastar» ni nada que
   suponga liquidez o capacidad de pago (DEC-R17).
2. «SIN ASIGNAR» lleva SIEMPRE una nota fija: es lo que falta repartir en la
   distribución, NO dinero disponible (FR-070). Propón el texto exacto (D-9).
   Asignar de más se dice en tono neutro, sin rojo de alarma, y se puede
   guardar.
3. Ninguna cifra héroe de «total ejecutado», ni el rótulo «Total gastado» ni
   «gastado» para una suma de destinos (DEC-G04; FR-071). No propongas la suma
   de lo ejecutado como cifra destacada; si crees que hace falta mostrarla,
   va como variante `[P]` aparte, secundaria y sin «gastado». «Destinado
   neto» no aparece en estas pantallas.
4. LA AUSENCIA NO ES CERO (DEC-R01). Sin distribución, sin base, un destino
   sin asignación o alguien que no declaró lo común: nunca «$0», ni un guion
   que se lea como cero, ni una barra vacía. Al revés, un 0 ESCRITO sí es una
   decisión: «$0 asignado», visiblemente distinto de «sin asignación» (34.9).
5. Un destino puede quedar NEGATIVO (las metas propias pagaron más que la parte
   propia de un gasto compartido, 34.13; o se retiró de una meta más de lo que
   se aportó). Se muestra en tono neutro, con su signo explicado, nunca en rojo
   de alarma.
6. «Pagado con meta» es una LÍNEA INFORMATIVA: no se suma a nada y no se lee
   como un sumando (FR-042).
7. PRIVACIDAD (28.11; FR-080 a FR-083). La base, los destinos, lo ejecutado y
   lo sin asignar de Yo solo los ve su dueña. De Yo a Nosotros solo pasa la
   cifra de lo común de cada uno, por persona. Nada de Nosotros (cifras,
   recuentos, fechas de actualización, versiones, avisos, errores, rótulos)
   cambia cuando alguien cambia su base o su Yo. Sin «total del hogar» ni
   ninguna cifra que combine lo privado de los dos. Yo y Nosotros no se suman.
8. Lo PREVISTO no entra. Nada se precarga ni se deriva de Recurrentes ni de
   los aportes programados (29.4; ADR-017 §3; ADR-018 §5). Lo que está por
   confirmar no aparece como ejecutado ni como comprometido: hay un enlace a
   Recurrentes (34.4). Nunca «ingreso previsto frente a real», ni la base
   comparada con los ingresos reales.
9. La cifra de lo común es una INTENCIÓN, no un movimiento ni un ingreso:
   nunca «aportaste», «recibió», «ingreso» ni «transferencia» (FR-024).
10. Sin sugerencias ni promedios (28.6): nada de «te sugerimos» ni de cifras
   rellenadas por Juntia.
11. No dibujes acciones que la spec no define: no hay «Eliminar
   distribución» (SC-003) ni «Quitar ajuste». Si crees que falta una, anótala
   como pregunta en la nota de la pantalla, sin dibujarla.

ESCRITURAS: el contrato de resultado que la app ya usa en producción (el
mismo de Recurrentes). Toda acción que escribe (crear la
distribución, guardar cambios, cambiar la base, «Solo este mes» / «Desde este
mes», crear o editar un ajuste, marcar una provisión) tiene cuatro estados, y
hay que diseñarlos en GUARDAR LA DISTRIBUCIÓN y en el DIÁLOGO DE 08·7:
- guardando: el botón con su indicador y los campos bloqueados;
- éxito;
- rechazo confirmado: el servidor dijo que no y se sabe por qué (el conflicto
  de 08·9 es uno). Nada se guardó, y lo escrito se conserva;
- resultado desconocido: se envió y no hubo respuesta (red caída o 15 s sin
  respuesta). NO se dice que no se guardó. Texto de la app: «No pudimos
  confirmar si se hizo. No lo des por hecho: reintenta lo mismo sin riesgo o
  comprueba el estado», con «Reintentar» (reenvía lo mismo con la misma clave:
  no crea versiones ni duplicados, FR-062) y «Comprobar estado»
  («Comprobando…»), que consulta sin reenviar. Si todavía no consta:
  «Todavía no consta. Reintentar es seguro: no se hace dos veces».
Y aparte, el ERROR DE CARGA de la ruta, con «Reintentar», que nunca pinta una
distribución vacía ni ceros en su lugar (FR-004).

NAVEGACIÓN (28.8; §15.3). No hay pestaña nueva: la barra móvil sigue siendo
Inicio · Actividad · + · Metas · Plan, y en escritorio, el rail de 76 px desde
1024 y el sidebar de 248 px desde 1280, con Balance solo en escritorio. La
distribución es una RUTA HIJA DE PLAN, como Análisis y Recurrentes (ruta de
trabajo /plan/distribucion; se fija más adelante). Desde el resumen de
Plan, que hoy tiene los presupuestos por categoría (límites opcionales por
categoría, una capa aparte que no cambia) y la entrada a Recurrentes (las
reglas de gastos, ingresos y aportes que se repiten, con sus fechas por
confirmar), se llega con una
tarjeta o fila propia (08·1). Dentro de la ruta, dos enlaces visibles:
«Presupuestos por categoría» (vuelve a Plan; la distribución no los suma ni
los muestra, FR-033) y «Recurrentes». INICIO NO CAMBIA: ningún módulo, aviso ni
cifra nueva en Inicio. Sin badge en la pestaña Plan. El selector Yo/Nosotros
funciona como en el resto de la app.

PANTALLAS. Cada una a 390 px y a 1440 px, en claro y en oscuro, en Yo y en
Nosotros donde aplique, con carga (skeleton sin saltos), vacío y error. Todo
con contraste WCAG AA. Usa «Distribución mensual» como nombre de trabajo en
todas, salvo en el tablero de 08·11.

08·1 ENTRADA DESDE PLAN (28.8; FR-002). El resumen de Plan en Yo y en
Nosotros, con la entrada a la distribución junto a la de Recurrentes y a los
presupuestos por categoría, sin que se confunda con ellos. Dos variantes `[P]`
lado a lado (D-2):
(a) sin ninguna cifra: el nombre y una frase de estado («Sin crear»,
    «Enero repartido», «Base por revisar»…);
(b) con UNA cifra, que solo puede ser lo sin asignar de este mes (con su nota
    fija) o lo asignado, nunca lo ejecutado ni una suma de destinos.
Sin distribución, la entrada invita sin presionar y sin «$0». Inicio, en Yo y
en Nosotros, se muestra igual que hoy, como referencia de que no cambia.

08·2 SIN DISTRIBUCIÓN (FR-001, FR-003; DEC-R01). Vacío diseñado con el mismo
cuidado que un estado lleno, en Yo y en Nosotros: ficha Duotone de 88 px, una
frase que explica para qué sirve («Reparte tu mes entre lo que te importa y
mira cómo va», o tu propuesta) y UN solo llamado a crearla. Sin ceros, sin
barras vacías, sin «todavía no has…», sin empujar: es opcional. En Nosotros,
además: la pareja sin distribución pero con cifras de lo común declaradas
(«Sara planea destinar $1.500.000 a lo común en enero»), y Nosotros sin
pareja, con el estado que ya tiene la referencia.

08·3 CREAR Y EDITAR EN YO (FR-010 a FR-016, FR-020, FR-030 a FR-036).
Propón dónde se edita a 390 y a 1440 (hoja, en línea o pantalla propia, D-13).
- BASE del mes: un importe en pesos enteros, opcional, con su fecha («Escrita
  el 2 ene») y la ayuda «Solo tú la ves». Sin base se puede repartir igual
  (estado parcial, abajo).
- Cada DESTINO con su importe, que puede quedar VACÍO (sin asignación) o en 0
  ($0 asignado). En provisiones y metas, elegir metas privadas propias
  (las activas; las archivadas o logradas, D-20) y, por cada una, el
  importe. Marcar una meta como PROVISIÓN es
  exclusivo: está en provisiones o en metas, no en los dos, y la ayuda dice
  que la meta no cambia en Metas (FR-032; D-8).
- «LO DE NOSOTROS»: lo que planeas destinar a lo común, con la ayuda «Tu
  pareja verá esta cifra, no tu base».
- «OTRO»: un nombre propio y su importe, con la nota fija de que lo
  real que pienses para él aparece en el día a día o en compromisos (FR-036).
- «SIN ASIGNAR» en vivo mientras se edita: base menos lo asignado, con su nota
  fija (regla 2).
Estados de 08·3, todos con los datos de ejemplo:
- parcial con base (el caso principal de Sara, con $200.000 sin asignar);
- parcial SIN base (Tomás): no hay «Sin asignar» y se dice por qué, sin
  tratar la base como cero;
- completa: todo repartido; propón cómo se dice sin un «$0» que parezca
  dinero (D-22);
- asignado de más: «Asignaste $200.000 más de lo que indicaste», neutro, y se
  puede guardar;
- un destino con «$0 asignado» junto a otro «sin asignación» (34.9);
- validación: importe no entero, negativo o por encima del límite de captura.

08·4 EL MES EN YO: ASIGNADO FRENTE A EJECUTADO (FR-040 a FR-049, FR-070,
FR-071). La vista principal de Sara a mitad de enero. Propón qué ocupa la
cabecera, que NO puede ser un total ejecutado (D-3). Cada destino, una fila
editorial (sin bento) con su ícono (D-19), su nombre, lo asignado y lo
ejecutado leídos juntos en la misma vista a 390, sin cortar importes (D-4).
Las metas y provisiones, con una subfila por meta. Casos que se tienen que
ver:
- un destino con lo ejecutado POR ENCIMA de lo asignado, en tono neutro
  (D-5);
- un destino SIN asignación que muestra lo ejecutado sin barra ni porcentaje;
- «$0 asignado» frente a «sin asignación» (34.9);
- «PAGADO CON META» como línea informativa bajo su destino: las gafas de
  $400.000 pagadas con la meta privada «Salud» ejecutan $0 en el día a día y
  aparecen como «Pagado con meta · $400.000», que no se suma (D-7);
- un DESTINO NEGATIVO en tono neutro, con su explicación (34.13; D-6): la
  variante del 5 de enero de los datos de ejemplo (la nevera);
- PROVISIÓN frente a META: «Revisión del carro» (provisión, con su fecha) y
  «Viaje a Cartagena» (meta) se distinguen por forma y texto, no solo por
  color (D-8);
- «Lo de Nosotros» en Yo: lo asignado y lo ejecutado, que es tu parte de los
  gastos compartidos y tus aportes a metas compartidas (34.10), con una ayuda
  que lo explique en una línea;
- compromisos recurrentes con el enlace «Lo que está por confirmar está en
  Recurrentes» (34.4), sin ninguna cifra prevista;
- notas fijas, sin ocupar la vista (D-21): «Otro» no ejecuta; un reembolso
  anotado como ingreso no se descuenta; una cuota de crédito entra completa,
  sin desglosar.
Los enlaces a Presupuestos por categoría y a Recurrentes, visibles.

08·5 NOSOTROS (FR-020 a FR-027, FR-046, FR-047b; 34.1 y 34.6). La
distribución de la pareja, vista por Sara y por Tomás.
- Arriba, LO DECLARADO POR PERSONA, nunca sumado con nada de Yo: la propia en
  segunda persona («Lo que planeas destinar a lo común · $1.500.000») y la del
  otro en tercera («Lo que Tomás planea destinar a lo común · $1.000.000»).
  Rotuladas como intención (regla 9). Junto a ellas, «Sin asignar» de
  Nosotros con su nota fija (D-15).
- Los destinos de la pareja (día a día, compromisos, provisiones y metas
  compartidas, otro), con lo asignado y lo ejecutado de la pareja (el total
  de cada gasto compartido). En provisiones y metas, los aportes reales del
  mes con su autor («Sara · $100.000», «Tomás · $50.000»). Lo que cada uno
  PROGRAMÓ en Recurrentes no aparece (ADR-018 §5).
- La fecha de actualización y quién la hizo («Actualizada por Tomás el
  3 ene»), con acceso al historial (08·10).
Variantes de Nosotros, con los datos de ejemplo:
- ALGUIEN NO DECLARÓ: «Tomás no indicó nada para enero»; «Sin asignar» se
  rotula como PARCIAL y nombra a quien no indicó nada; la falta nunca se suma
  como $0 (FR-023, FR-025);
- alguien declaró $0: «Tomás indicó $0 para enero», que sí cuenta (34.9);
- NADIE DECLARÓ: no hay «Sin asignar», ni parcial, ni $0; se dice que ninguno
  indicó nada este mes;
- asignado de más en Nosotros, neutro.

08·6 MESES: VIGENTE, AJUSTES, FUTURO Y PASADO (FR-050 a FR-056; 34.5). Un
selector de mes (propón la forma, D-11; por ejemplo, flechas como en el
calendario de Recurrentes, si está en la referencia) y cómo se ve cada tipo
de mes:
- el mes en curso, con ejecutado;
- un MES FUTURO SIN AJUSTE (febrero): rige la distribución vigente, repetida;
  solo lo asignado, sin ejecutado ni barras;
- un MES FUTURO CON AJUSTE (marzo, el viaje): una marca clara de «Ajuste de
  marzo» y qué cambia frente a la vigente;
- un AJUSTE CON BASE PROPIA (junio, la prima, 34.7): la base de junio con su
  fecha, distinta de la vigente, y la nota de que julio vuelve a la base
  vigente;
- un ajuste SIN base propia: hereda la base vigente CON SU FECHA (FR-052a);
- un MES PASADO (diciembre): solo lectura, lo asignado tal como quedó y lo
  ejecutado; sin acciones de edición. Un mes pasado sin distribución no
  permite crearla: se dice, sin ceros;
- el LÍMITE DEL HORIZONTE: más allá del último mes no se puede ajustar, y se
  dice hasta dónde llega («Puedes planear hasta {mes}»; el mes exacto
  se fija más adelante).

08·7 EDITAR EL MES EN CURSO: «SOLO ESTE MES» O «DESDE ESTE MES» (34.14;
FR-053a). Al guardar un cambio en el mes en curso, Juntia pregunta. Diseña el
diálogo con sus dos opciones y su consecuencia en una línea cada una:
- «Solo este mes»: crea o edita el ajuste de enero; febrero sigue con la
  vigente;
- «Desde este mes»: cambia la vigente desde enero; los meses pasados no
  cambian y los ajustes de marzo y junio se conservan. Si enero ya tenía un
  ajuste, se dice que se reemplaza.
Un MES FUTURO no muestra el diálogo: siempre se guarda como ajuste, y la
interfaz lo dice antes de guardar. Con los cuatro estados de escritura. Propón
los textos exactos (D-12).

08·8 BASE DESACTUALIZADA (FR-013; 28.16; 34.8). La base que rige el mes se
escribió hace más de 90 días (2 sep, con hoy 14 ene): una marca visible con
su fecha, sin culpa ni alarma («Escribiste esta base el 2 sep. ¿Sigue
igual?» o tu propuesta), y la acción «Revisar base» (D-18). En un ajuste con
base propia, la marca se juzga por la fecha de esa base. Un ingreso real o una
prima NO cambian la base solos ni generan una comparación.

08·9 CONFLICTO DE EDICIÓN (FR-060; §15.5). En Nosotros: Tomás edita la
versión 4; mientras tanto, Sara guarda la versión 5 (día a día de $800.000 a
$900.000). Al guardar, Tomás recibe un rechazo confirmado: «Sara cambió esta
distribución mientras la editabas. Revisa sus cambios», con una vista previa
de lo que cambió ella; nada se sobrescribe; lo que escribió Tomás se conserva
y él decide (D-16). Variante en Yo: la misma persona en dos dispositivos, sin
nombrar a nadie. Y la cifra de lo común de Sara, de solo lectura para Tomás
en Nosotros: «Solo Sara la cambia, desde su Yo» (FR-027).

08·10 HISTORIAL (FR-061, FR-083). Lista de cambios con autor, fecha y hora y
versión, y qué cambió en una línea. El de Yo, solo su dueña. El de Nosotros,
los dos, y NO contiene nada de Yo salvo la cifra de lo común y su autor. Texto
al 200 % sin scroll horizontal. Propón dónde vive (D-17).

08·11 NOMBRE VISIBLE: TABLERO DE CANDIDATOS (28.7; D-1). Lado a lado, la
entrada de 08·1 y la cabecera de 08·4 con cada uno de los tres candidatos, en
Yo y en Nosotros, a 390, y al menos uno a 1440:
- «Distribución mensual» (preferencia inicial, sin cerrar);
- «Organización mensual»;
- «Presupuesto mensual»: con el riesgo de confundirse con los presupuestos
  por categoría, que viven en la misma pantalla de Plan. Muéstralo junto a
  ellos para que el riesgo se vea.
Ninguno empieza por «Mi…», que no se lee en Nosotros. No uses «plan del mes»:
«Plan» ya es la pestaña y «Planes» son las salidas. Puedes proponer un cuarto
nombre si alguno no se entiende, marcado `[P]`.

08·12 PRIVACIDAD, ESTADOS Y LÍMITES.
- COMPARACIÓN DE TOMÁS (FR-022, FR-043, FR-043a, FR-112): Nosotros de Tomás y
  su Yo, en dos escenarios lado a lado que deben ser IDÉNTICOS: (1) Sara con
  base de $4.000.000 frente a Sara con base de $9.000.000 o sin base, y Sara
  guardando cambios en su Yo que no tocan lo común (mismas cifras, misma fecha y autor de
  actualización, misma versión, sin avisos); (2) el gasto compartido «Plan de
  celular», que viene de una recurrencia privada de Sara pasada a la pareja,
  frente al mismo gasto anotado a mano; y un aporte confirmado desde un
  aporte programado frente a uno manual.
- ERROR DE CARGA (sin ceros ni distribución vacía en su lugar) y ERROR DE
  GUARDADO, que conserva lo escrito y permite reintentar sin duplicar, además
  del resultado desconocido de las escrituras.
- META ARCHIVADA O LOGRADA con asignación: en los meses pasados se conserva;
  en los futuros se dice que la meta ya no está activa (D-20).
- Carga con skeleton que replica la geometría final (CLS 0).
- Límites: un nombre largo de «Otro» (usa 40 caracteres de ejemplo; el
  límite se fija más adelante), nombres de metas largos, el importe más largo que
  admite la captura de movimientos, texto al 200 %, de 360 a 1440 px sin scroll
  horizontal.

MOTION (describe, no animes de más): al cambiar un importe, «Sin asignar» se
actualiza con un counter breve; al cambiar de mes, crossfade de cifras. Sin
celebraciones al «completar» la distribución ni animaciones de pérdida. Con
movimiento reducido, fundidos y el valor final.

ACCESIBILIDAD (WCAG AA). Contraste AA en claro y en oscuro, también en los
negativos neutros y en las marcas de ajuste, provisión y desactualizada; cada
estado con ícono + texto, nunca solo color; cada destino con nombre completo
para el lector («Día a día: asignado 1.000.000 de pesos, ejecutado 450.000
pesos»); un negativo se lee con su signo en palabras («menos 300.000 pesos»);
las barras, si las propones, con role="img" y sus cifras; foco que vuelve al
disparador al cerrar hojas y diálogos; resultados de escritura con aria-live;
44 × 44 como mínimo.

ENTREGA: UN artifact de diseño, con una sección por pantalla (08·1 a 08·12)
y, en cada una, sus mesas de trabajo a 390 y a 1440, claro y oscuro, Yo y
Nosotros donde aplique, con los estados pedidos. Cada mesa con un título que
diga pantalla, estado, contexto, ancho y tema («08·4 · Yo · 390 · claro ·
destino negativo»). Junto a cada sección, una nota con lo que propones
(`[P]`, con el número de la pregunta D que responde) y lo que habría que
verificar (`[V]`), sin dar nada por verificado. Las variantes de 08·1, el
tablero de 08·11 y la comparación de Tomás van lado a lado.

DATOS DE EJEMPLO (ficticios, redondos, solo para el diseño). Hoy es el 14 de
enero de 2027 en los comps; el mes en curso es enero. Sara (petróleo) y
Tomás (arena), como en el resto del sistema.

Yo de Sara, enero (vigente desde el 2 de enero; base $4.000.000 escrita el
2 ene):
| Destino                         | Asignado          | Ejecutado a 14 ene |
| Día a día                       | $1.000.000        | $450.000 (+ «Pagado con meta · $400.000», las gafas, informativa) |
| Compromisos recurrentes         | $800.000          | $520.000           |
| Provisiones · Revisión del carro (fecha: 30 jun) | $200.000 | $200.000  |
| Metas · Viaje a Cartagena (fecha: 15 abr) | $300.000 | $100.000        |
| Metas · Portátil nuevo          | $0 asignado       | sin movimientos    |
| Lo de Nosotros                  | $1.500.000        | $1.050.000 (su parte de gastos compartidos, $850.000, y sus aportes a metas compartidas, $200.000) |
| Otro · Abonos a la tarjeta      | sin asignación    | (no ejecuta)       |
Sin asignar: $200.000 (base $4.000.000 menos $3.800.000 asignados).
Variantes de Sara: completa (Abonos a la tarjeta, $200.000); asignado de más
(Abonos a la tarjeta, $400.000: $200.000 más de lo indicado); base
desactualizada (base escrita el 2 sep 2026).

Variante del 5 de enero (34.13, el destino negativo): el único gasto
compartido del mes es una nevera, y todavía no hay aportes a metas
compartidas. La nevera es de $1.000.000, 50/50, pagada entera con la
meta compartida «Hogar», cuyos fondos son 80 % de Sara y 20 % de Tomás. En el
Yo de Sara, «Lo de Nosotros» ejecuta −$300.000 ($500.000 de su parte menos
$800.000 de sus fondos); en el Yo de Tomás, +$300.000 ($500.000 menos
$200.000); en Nosotros, $0 en día a día, porque las metas compartidas pagaron
todo. Cada uno ve «Pagado con meta» como línea informativa.

Yo de Tomás, enero: sin base (estado parcial). Lo de Nosotros $1.000.000; día
a día $600.000; los demás destinos sin asignación. No hay «Sin asignar».

Meses de Sara:
- diciembre de 2026: pasado, solo lectura (una versión anterior: base
  $3.500.000 y $3.400.000 asignados);
- febrero: sin ajuste, rige la vigente;
- marzo: ajuste («el viaje»): Viaje a Cartagena $800.000, día a día $500.000;
  el resto como la vigente; misma base, heredada con su fecha (2 ene);
- junio: ajuste con base propia de $6.000.000 (la prima, escrita el 14 ene):
  Revisión del carro sube a $1.200.000 y Portátil nuevo a $1.000.000; el
  resto como la vigente; sin asignar, $200.000. Julio vuelve a la base de
  $4.000.000.

Nosotros, enero (Sara planea $1.500.000; Tomás, $1.000.000; declarado por los
dos: $2.500.000):
| Destino                                   | Asignado    | Ejecutado a 14 ene |
| Compromisos recurrentes                   | $1.200.000  | $1.200.000 (el arriendo, confirmado) |
| Día a día                                 | $800.000    | $500.000    |
| Provisiones · Seguro del carro (compartida, fecha: 3 mar) | $150.000 | $150.000 (Sara $100.000 · Tomás $50.000) |
| Metas · Fondo de emergencia (compartida)  | $200.000    | $150.000 (Sara $100.000 · Tomás $50.000) |
| Otro                                      | sin asignación | (no ejecuta) |
Sin asignar de Nosotros: $150.000. Actualizada por Tomás el 3 ene (versión 4).
Variantes de Nosotros:
- Tomás no indicó nada (no tiene distribución): asignado solo compromisos,
  $1.200.000; «Sin asignar» parcial de $300.000, solo con lo que indicó Sara;
- Tomás indicó $0: el mismo asignado; «Sin asignar» de $300.000, no parcial;
- nadie indicó nada: sin «Sin asignar»;
- asignado de más: asignado $2.700.000 sobre $2.500.000 declarados.

Historial de Nosotros (para 08·10, después del conflicto de 08·9):
- 14 ene, 9:12 · Sara · día a día de $800.000 a $900.000 · versión 5;
- 3 ene, 20:40 · Tomás · marcó «Seguro del carro» como provisión · versión 4;
- 2 ene, 8:05 · Sara · cambió lo que planea destinar a lo común, de
  $1.200.000 a $1.500.000 (si esta línea va en el historial de Nosotros, y
  con qué versión, se decide aparte: márcalo `[V]`).

PREGUNTAS VISUALES. Cada comp responde en su nota las que le tocan, con una
propuesta `[P]`; ninguna se da por cerrada:
D-1  Nombre visible: los tres candidatos de 08·11, en Yo y en Nosotros.
D-2  Entrada en Plan: forma, posición frente a los presupuestos y
     Recurrentes, y variante (a) sin cifra o (b) con una cifra.
D-3  Cabecera de la ruta: qué ocupa el lugar del número héroe (la base, lo
     sin asignar, el mes, o ninguna cifra), nunca un total ejecutado.
D-4  Fila de destino: cómo se leen juntos lo asignado y lo ejecutado; si hay
     barra; si se dice «Quedan $X» o «$X de $Y», sabiendo que «quedan» no
     puede leerse como dinero disponible (DEC-R17).
D-5  Ejecutado por encima de lo asignado: cómo se dice, en tono neutro.
D-6  Destino negativo: forma, signo y explicación en una línea.
D-7  «Pagado con meta»: dónde va y cómo se ve que no suma.
D-8  Provisión frente a meta: cómo se marca en la edición y cómo se distingue
     en la vista, sin solo color.
D-9  Texto exacto de la nota fija de «Sin asignar», en Yo y en Nosotros. La
     spec propone «Es lo que falta repartir en tu plan, no dinero
     disponible»; ojo con «plan» (Plan es la pestaña y Planes, las salidas).
D-10 Asignado de más: texto y forma, en Yo y en Nosotros.
D-11 Selector de mes y marcas de vigente, ajuste, base propia, futuro y
     pasado.
D-12 Diálogo «Solo este mes» / «Desde este mes»: textos y consecuencias.
D-13 Dónde se edita a 390 y a 1440 (hoja, en línea o pantalla).
D-14 Composición a 1440 (por ejemplo, destinos y un panel de detalle, de
     historial o de edición) sin estirar el móvil.
D-15 Nosotros: cómo se presentan las cifras por persona, «no indicó nada»,
     «indicó $0» y el «Sin asignar» parcial.
D-16 Conflicto: acciones que se ofrecen (revisar, volver a aplicar lo mío,
     descartar) y su texto.
D-17 Historial: dónde vive y cómo se abre.
D-18 Base desactualizada: marca, texto y acción.
D-19 Iconos Phosphor de cada destino (por ejemplo, Basket, Repeat, Umbrella,
     Flag, UsersThree, DotsThreeCircle), sin repetir los de categorías ni el
     badge CON META.
D-20 Meta archivada o lograda con asignación en un mes futuro.
D-21 Notas fijas (Otro no ejecuta; reembolso anotado como ingreso; cuota de
     crédito completa; lo por confirmar está en Recurrentes): dónde viven sin
     ocupar la vista.
D-22 Distribución completa: cómo se dice que no falta nada por repartir sin
     un «$0» que parezca dinero.

CRITERIOS DE APROBACIÓN. Los fundadores aprueban los comps viéndolos;
compruébalos tú antes de entregar y di en una nota final cuáles cumples y
cuáles no:
1. Están 08·1 a 08·12, a 390 y a 1440, en claro y oscuro, en Yo y en Nosotros
   donde aplica.
2. Están todos los estados: sin distribución (sin «$0» y sin empujar),
   parcial con y sin base, completa, asignado de más, base desactualizada,
   conflicto de edición (Nosotros y Yo), error de carga y de guardado, y los
   cuatro estados de escritura.
3. Están todos los casos: mes futuro con ajuste; diálogo «Solo este mes /
   Desde este mes»; ajuste con base propia (la prima); «$0 asignado» frente a
   «sin asignación»; destino negativo neutro; «Pagado con meta» informativo;
   provisión frente a meta; «Lo de Nosotros» en Yo; en Nosotros, la cifra
   por persona con la del otro en tercera persona; alguien que no declaró
   nada; nadie que declaró nada.
4. La nota fija de «Sin asignar» dice que no es dinero disponible en todas
   sus apariciones. Ninguna pantalla usa «te alcanza», «puedes pagarlo»,
   «disponible» (salvo en esa negación), «saldo», «sobra», «excedente»,
   «Total gastado», «gastado» para una suma de destinos, ni «aportaste»,
   «recibió», «ingreso» o «transferencia» para la cifra de lo común.
5. Ninguna cifra héroe de total ejecutado.
6. Ningún «$0», guion ni barra vacía por algo que no existe; el «$0
   asignado» escrito se distingue a simple vista.
7. La comparación de Tomás de 08·12 sale idéntica en sus escenarios. Nada de
   Yo aparece en Nosotros salvo la cifra de lo común por persona.
8. La distribución es una ruta hija de Plan, con su entrada en el resumen de
   Plan y los enlaces a Presupuestos por categoría y a Recurrentes. Inicio no
   cambia y la pestaña Plan no lleva badge.
9. El tablero de 08·11 muestra los tres candidatos de nombre en Yo y en
   Nosotros.
10. Dirección I2 del artifact de referencia sin reabrir, iconos solo
   Phosphor, sin bento fuera de Inicio, contraste AA, estados con ícono y
   texto, 44 × 44, texto al 200 % sin scroll horizontal ni importes cortados.
11. Cada pregunta D-1 a D-22 tiene su propuesta `[P]` en la nota de su
   pantalla.
12. Nada se da por verificado (`[V]`) y ningún comp añade alcance: lo que
   falte va como pregunta en la nota, sin dibujarlo.
```

## Criterios de aprobación

Los aplican **los fundadores** al ver los comps, como en la 007 (decisión 29.14).
Son la versión de los fundadores, con sus referencias; el bloque del prompt lleva una versión autosuficiente. Aprobar los comps cumple el punto 3 de «Lo que hace
falta para pasar a Plan» de la spec (34.12) solo si se cumple todo lo de abajo; lo
que falte se pide en una ronda nueva de comps o queda escrito como salvedad en la
aprobación.

1. **Cobertura.** Están 08·1 a 08·12, cada pantalla a 390 y a 1440 px, en claro y
   en oscuro, en Yo y en Nosotros donde aplica (34.12; FR-100).
2. **Estados de FR-003 y FR-004.** Sin distribución (con el mismo cuidado, sin
   «$0» y sin empujar), parcial (con y sin base), completa, asignado de más, base
   desactualizada, conflicto de edición en Nosotros (y en Yo) y error de carga y
   de guardado, con los cuatro estados de escritura.
3. **Casos.** Mes futuro con ajuste; diálogo «Solo este mes / Desde este mes»
   (34.14); ajuste con base propia (34.7); «$0 asignado» frente a «sin
   asignación» (34.9); destino negativo en tono neutro (34.13); «Pagado con meta»
   como línea informativa; provisión frente a meta; «Lo de Nosotros» en Yo; en
   Nosotros, la cifra por persona, la del otro en tercera persona; alguien que no
   declaró nada, sin cero fabricado; nadie que declaró nada.
4. **Copy.** La nota fija de «Sin asignar» dice que no es dinero disponible en
   todas sus apariciones. Ninguna pantalla usa «te alcanza», «puedes pagarlo»,
   «disponible» (salvo en esa negación), «saldo», «sobra», «excedente», «Total
   gastado», «gastado» para una suma de destinos, ni «aportaste», «recibió»,
   «ingreso» o «transferencia» para la cifra de lo común (FR-071; SC-006).
5. **Sin cifra héroe de total ejecutado**: si algún comp propone mostrar la suma
   de lo ejecutado, va aparte, secundaria y sin «gastado», y se decide como
   pregunta; `total_destinado_neto` no aparece (DEC-G04; FR-071).
6. **Ausencia ≠ cero.** Ningún «$0», guion ni barra vacía por algo que no existe;
   el «$0 asignado» escrito se distingue a simple vista (DEC-R01; 34.9).
7. **Privacidad.** La comparación de Tomás de 08·12 sale idéntica en sus dos
   escenarios, con las mismas cifras, fechas, versiones, avisos y errores
   (FR-022, FR-083). Nada de Yo aparece en Nosotros salvo la cifra de lo común por
   persona. No hay agregado que combine lo privado de los dos.
8. **Navegación.** La distribución es una ruta hija de Plan con su entrada en el
   resumen de Plan, con los enlaces a Presupuestos por categoría y a Recurrentes.
   Inicio no cambia y la pestaña Plan no lleva badge (28.8; 34.6, P-11).
9. **Nombre visible.** El tablero de 08·11 muestra al menos dos candidatos (se
   piden los tres) en Yo y en Nosotros, y los fundadores eligen uno, que entra en
   `docs/GLOSSARY.md` con la aprobación (28.7).
10. **Sistema.** Dirección I2 sin reabrir, iconos solo Phosphor (DEC-V03), sin
    bento fuera de Inicio, contraste AA, estados con ícono y texto, 44 × 44,
    texto al 200 % sin scroll horizontal ni importes cortados.
11. **Preguntas.** Cada una de D-1 a D-22 tiene una respuesta de los fundadores, o
    queda escrita como pendiente con el motivo.
12. **Lo que no deciden.** Ningún comp cambia la spec, ADR-021 ni una decisión.
    Si una propuesta lo exigiera, vuelve a los fundadores o va a un ADR antes del
    Plan; no se aprueba dentro de los comps. Las `[V]` siguen abiertas tras la
    aprobación.

## Lo que sigue

El mismo camino que la 007 (PR #113 a #115 y decisión 29.14), con una diferencia:
los comps ya no se hacen en Claude Design sino como **artifact de diseño**, a
partir del artifact de referencia, y los genera Claude con el prompt que le pasa
Alejandro.

1. Revisión adversarial del gestor y GPT sobre este PR, hasta el GO; los
   fundadores lo fusionan.
2. Alejandro pasa el bloque «Prompt» a Claude, que hace los comps como artifact
   de diseño.
3. Un PR documental con `design-comps.md` (cobertura, dónde está el artifact, las
   respuestas propuestas a D-1 a D-22 y las `[V]`) y una captura PNG por sección
   en `specs/008-presupuesto-integral/comps/`, como el PR #114. Sin aprobación
   visual todavía.
4. La aprobación visual de los fundadores, con su texto literal, y el nombre
   visible elegido: se registran en el maestro y en `docs/GLOSSARY.md`, y la spec
   se reconcilia, como el PR #115. Junto con ADR-021 aceptado, cumple lo que
   falta de la 34.12 para pasar a Plan.
