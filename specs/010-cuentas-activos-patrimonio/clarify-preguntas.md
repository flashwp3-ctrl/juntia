# Cuentas, activos y patrimonio (010) · preguntas de Clarify para los fundadores

> **Respondidas el 12 dic 2026: todas (a).** Literal de los fundadores: «y sobre las decisiones vamos con las recomendadas tuyas». Registro en [spec.md](spec.md), «Session 2026-12-12 · Clarify». Este archivo queda como registro de lo que se preguntó.

12 de diciembre de 2026. Son las marcas `[NEEDS CLARIFICATION]` de [spec.md](spec.md), una por pregunta, con el mismo número (C-1 a C-15). Solo entra lo que no resuelven la decisión 28 (28.3, 28.8, 28.9, 28.11, 28.16), la 32, la 34.27, la 34.28 ni la 35. Todas son **propuestas `[P]`**: ninguna está decidida hasta que ustedes respondan (maestro §15.9). La primera opción de cada una es la recomendada. **Todas las cifras son ficticias** e inventadas aquí; ninguna sale de `docs/propuestas/`.

**Ya decidido, no se pregunta:**

- privado por defecto y sin «total del hogar»; los agregados de Nosotros solo usan lo compartido (28.11);
- umbrales de desactualización por tipo de dato, visibles y calibrables (28.16); C-13 solo propone los valores iniciales;
- nunca «disponible», «te alcanza» ni «puedes pagarlo» sin datos y una política de inferencia; tener cuentas con fecha no demuestra liquidez (DEC-R17; 28, «Lo que no cambia»);
- el crédito de la 009 es un pasivo y su saldo sale del motor de ADR-022 (§10), sin recalcularlo;
- la cuota del crédito sigue siendo un gasto real y ninguna métrica cambió con la 009 (35.1); C-10 pregunta solo si eso cambia ahora;
- la Distribución mensual (ADR-021) y la lista cerrada de destinos no cambian sin enmienda (28.18, condición 7; 35.7);
- método 34.27.6: un PR documental, uno o dos de implementación, Claude Design solo para patrones nuevos, ninguna spec E2E nueva (6 de 6).

**Cómo responder.** Como en la 009, basta con una línea: «Sí, todas (a)», o las que cambien («todas (a) salvo C-3 (b)»). Las respuestas se registran en la spec («Clarifications») y, con su literal, en el maestro.

---

## Bloque 1 · El modelo

**C-1 · ¿De dónde sale el saldo de una cuenta?** (FR-020; es el corazón de ADR-f)

- **(a) Recomendada. Declarado, con fecha.** El saldo de una cuenta es lo que ustedes escriben, con su fecha, como una foto: «Ahorros, $3.200.000 al 12 de diciembre». Actualizarlo es escribir una foto nueva; las anteriores quedan como historial. Ningún gasto, ingreso, aporte ni liquidación mueve el saldo, y ninguna foto crea un gasto o un ingreso. Corregir un saldo es escribir otro, así que nunca hace falta un «ajuste» ficticio.
- (b) Derivado de los movimientos: cada gasto e ingreso se anota contra una cuenta y el saldo se calcula.
- (c) Mixto: derivado, con una conciliación explícita contra el saldo declarado.

*Por qué (a):* es lo único que no toca `transactions` ni ninguna métrica, y cumple a la vez «corregir saldos sin ingresos ni gastos ficticios» (propuesta §8.3) y «no un ERP» (§8.6). (b) obliga a elegir una cuenta en cada gasto, cambia Anotar y es contabilidad de doble partida en la práctica; (c) suma las dos cargas. *Costo de (a):* el saldo solo es tan fresco como la última foto; por eso C-13 marca lo viejo, y el patrimonio dice la fecha de cada dato.

**C-2 · ¿Qué se puede registrar en v1?** (FR-002, FR-010)

- **(a) Recomendada. Tres clases, con listas cortas y cerradas:**
  - **cuentas y productos financieros:** ahorros, corriente, efectivo, CDT, fondo de inversión, pensión voluntaria, inversión en bolsa y otro;
  - **bienes:** vivienda, inmueble de inversión, inmueble sobre planos, vehículo y otro;
  - **deudas:** los créditos de la 009 y, si C-3 lo admite, otras deudas declaradas.

  Cada elemento tiene nombre, tipo, saldo o valor con fecha y, opcional, una nota. Solo pesos (§5.2): un producto en otra moneda se declara por su equivalente en pesos a la fecha, con una nota que lo dice. Una inversión se declara por su valor total, sin unidades, precios ni rentabilidades.
- (b) Solo cuentas y productos en v1; los bienes, en una spec posterior.
- (c) Como (a), más el detalle de inversiones (unidades, precio, rentabilidad) y multimoneda.

*Por qué (a):* el patrimonio sin la vivienda o el vehículo no responde «¿cuánto tenemos?», y los bienes cuestan lo mismo que las cuentas en el modelo de C-1 (una foto con fecha). (c) es seguimiento de inversiones, que §2.4 y la 28.12 dejan fuera, y multimoneda exige tipos de cambio con fuente. *Costo de (a):* listas cerradas; lo que no encaje va a «otro».

**C-3 · ¿Entran en el patrimonio deudas que no son créditos de la 009?** (FR-031)

- **(a) Recomendada. Sí, como «otra deuda» declarada**: saldo con fecha, sin tabla, sin interés y sin abonos, como la foto de C-1. Sirve para el saldo de una tarjeta de crédito o una deuda con la familia. *(La versión respondida nombraba también lo que falta pagarle a la constructora; se quitó en la revisión del gestor del 12 de diciembre de 2026 porque contradice C-8 (a): FR-036.)* No es un crédito de la 009 y no reabre la 35.2: allí se decidió qué tiene tabla de amortización; aquí solo se cuenta un saldo. Si la deuda ya está registrada como crédito, Juntia avisa al crear la otra para no contarla dos veces.
- (b) No: en v1 los pasivos son solo los créditos de la 009.

*Por qué (a):* sin tarjetas ni deudas informales, el patrimonio neto sale más alto de lo real, y para una foto basta el saldo. *Costo:* un tipo más que mantener actualizado, y el riesgo de duplicar un crédito, que el aviso cubre.

**C-4 · ¿Una cuenta o un bien puede ser de Nosotros?** (FR-050 a FR-052)

- **(a) Recomendada. Sí, como las metas y los créditos (35.3):** cada elemento es de Yo **o** de Nosotros desde que se crea, sin conversión en v1. En Nosotros lo ven y lo actualizan los dos, con autor y fecha en cada foto, sin segunda aprobación (como la 34.6, P-12). Lleva una **participación** por persona en porcentajes enteros que suman 100, 50/50 por defecto, **solo informativa**: muestra la parte de cada uno, nunca crea deuda en Balance ni cambia la titularidad legal, que es un texto aparte.
- (b) Solo de Yo en v1; un bien de los dos lo registra uno solo.
- (c) Como (a), con conversión de Yo a Nosotros.

*Por qué (a):* la vivienda o el CDT de los dos es el caso principal; con (b) uno de ustedes no lo vería, o lo registrarían dos veces. (c) añade una conversión con su propia privacidad (ADR-001) sin un caso que la pida hoy. Es el mismo modelo que los créditos, así que «tu parte» se calcula igual en los dos.

**C-5 · En Yo, ¿cómo se ve lo de Nosotros?** (FR-053, FR-054)

- **(a) Recomendada. Aparte, sin sumarlo.** Yo muestra el patrimonio de lo tuyo (activos, deudas y neto) y, en un bloque separado y rotulado, «tu parte de lo de Nosotros», según la participación (C-4) y la responsabilidad acordada de los créditos (35.3). Las dos cifras **no se suman** en una sola, como ya fija ADR-022 §7 para los créditos. Nosotros muestra solo lo de Nosotros. Sin indicadores combinados en v1 (ni «nivel de endeudamiento» ni «% del ingreso»).
- (b) Yo suma las dos en «tu patrimonio, con tu parte de lo compartido», con el desglose debajo.
- (c) Yo muestra solo lo tuyo; lo de Nosotros se ve solo en Nosotros.

*Por qué (a):* da la respuesta individual que pide la propuesta (C.8) sin mezclar una cifra informativa (la participación) con una propia, y es coherente con los créditos. (b) es cómodo, pero convierte un acuerdo informativo en un número héroe. (c) es lo más simple, pero obliga a sumar a mano. Ninguna de las tres filtra nada: Yo solo usa lo propio y lo compartido a lo que la persona ya tiene acceso (28.11).

## Bloque 2 · Relación con lo que ya existe

**C-6 · ¿Qué relación tienen las metas con las cuentas y el patrimonio?** (FR-060)

- **(a) Recomendada. Ninguna en v1, y las metas no se suman.** Una meta es un apartado dentro de su dinero, no dinero adicional (DEC-G01, DEC-G03): sumar el saldo de las metas al de las cuentas contaría el mismo peso dos veces. El patrimonio cuenta solo cuentas, bienes y deudas, con una nota fija: «Tus metas son apartados dentro de este dinero; no se suman». Una meta no se vincula a una cuenta.
- (b) Una meta se puede vincular a la cuenta donde está su dinero; la cuenta muestra cuánto de su saldo está apartado para metas y avisa si lo apartado pasa del saldo. Informativo, sin cambiar el ledger.
- (c) Las metas cuentan como activos en el patrimonio.

*Por qué (a):* no toca ADR-010 ni DEC-G04 y evita el doble conteo por construcción. (b) es útil y es la base de «dinero reservado» (propuesta C.2) y del fondo de emergencia real, que la 34.6 (P-10) dejó para Flujo y liquidez: encaja mejor allí. (c) cuenta dos veces. *Costo de (a):* no se ve en qué cuenta está cada meta.

**C-7 · ¿Se puede vincular un bien con su crédito?** (FR-033)

- **(a) Recomendada. Sí, informativo.** Un crédito de la 009 se puede vincular con un bien **del mismo contexto** (la hipoteca con la vivienda, el crédito del carro con el vehículo), a lo sumo un bien por crédito. El bien muestra su valor, el saldo del crédito y la diferencia («valor menos lo que se debe»), rotulada como estimada. El patrimonio sigue sumando activos y restando deudas por separado: el vínculo **no cambia ninguna suma**, solo agrupa. El crédito no cambia (ADR-022 no se toca).
- (b) Sin vínculo en v1.

*Por qué (a):* «¿cuánto de la vivienda es nuestro?» es la pregunta natural, y el vínculo no toca el dinero. Es la mitad de ADR-022 §10 que quedaba para esta spec («sin activo asociado: vincularlo es de esa spec»).

**C-8 · ¿Qué valor cuenta para un bien y para un inmueble sobre planos?** (FR-034, FR-035)

- **(a) Recomendada.** Un bien cuenta en el patrimonio por su **valor estimado actual**, declarado con fecha. El valor de compra es opcional e informativo. Una valorización nunca es un ingreso: es una foto nueva y no entra en ninguna métrica. Un **inmueble sobre planos** cuenta por **lo pagado hasta hoy** (los derechos adquiridos), declarado con fecha, no por el precio del inmueble terminado, que se puede escribir como dato informativo y no se suma. Así, lo que falta por pagarle a la constructora **no se registra como deuda**: el bien no lo suma, y restarlo como deuda hundiría el patrimonio neto. *(Corregido en la revisión del gestor del 12 de diciembre de 2026, sin cambiar la opción elegida: la versión respondida decía «se puede, pero no es necesario», que contradice esta misma opción; spec, FR-036 y caso P8b.)*
- (b) El inmueble sobre planos cuenta por su precio total, y lo que falta por pagar entra como deuda (exige C-3 (a)).

*Por qué (a):* es lo que la propuesta (C.4) pide distinguir, y evita un patrimonio inflado por un valor futuro que todavía no existe. Las cuotas iniciales siguen siendo gastos reales o gastos con meta, como fijó la 28.10; el bien solo las refleja como valor.

**C-9 · ¿Existen las transferencias entre cuentas?** (FR-022; ADR-f)

- **(a) Recomendada. No como movimiento en v1.** Con saldos declarados (C-1), pasar dinero de ahorros a un CDT se ve actualizando las dos fotos; nada es gasto ni ingreso, así que no hay doble conteo que evitar. La transferencia entre ustedes dos sigue sin representarse, como dice la 28.9.
- (b) Sí: una transferencia mueve un importe de una cuenta a otra y actualiza los dos saldos. Exige que los saldos se deriven, al menos en parte (C-1 (b) o (c)).

*Por qué (a):* con C-1 (a) una transferencia no tendría nada que mover, y crearla solo para registrar el hecho añade un tipo de movimiento con sus reglas de privacidad entre Yo y Nosotros. Si Flujo y liquidez lo necesita, llega allí con su ADR.

**C-10 · ¿Sale el capital de la cuota del gasto de consumo?** (FR-061; la 35.1 lo dejó para esta spec)

- **(a) Recomendada. No: ninguna métrica cambia.** La cuota sigue siendo un gasto real completo (28.10, 35.1), y la limitación se sigue rotulando donde aparece (009, FR-064). El patrimonio sí refleja que la deuda baja, porque el saldo del crédito baja: la parte de capital de la cuota se ve como menos deuda, no como menos consumo.
- (b) Sí: la parte de capital de cada cuota sale de `gasto_consumo` como una dimensión nueva («amortización»). Exige un ADR que enmiende §5.1, DEC-G04, los presupuestos y ADR-021, y decidir qué pasa con los meses ya cerrados.

*Por qué (a):* el patrimonio ya muestra el efecto económico del capital sin tocar ninguna cifra que usan cada día, y la 008 acaba de entrar en producción con su contrato (28.18, condición 7). (b) es lo más correcto en lo económico, pero cambia el gasto del mes, los presupuestos y la distribución de toda la app; si lo quieren, encaja mejor con Flujo y liquidez, donde se separan las salidas de caja del consumo. *Costo de (a):* el capital pagado sigue contando como consumo.

**C-11 · ¿El ingreso compartido y los arriendos entran ahora?** (FR-062; 28.9 pide revisarlo antes de esta spec)

- **(a) Recomendada. No: el ingreso sigue privado en v1** (§7.3 no cambia) y ADR-j pasa a Flujo y liquidez, donde el arriendo es un flujo. Un inmueble de inversión es un bien más, con su marca de tipo; su rentabilidad, el arriendo recibido, la administración y la vacancia (propuesta C.7) van a Flujo y liquidez y a Proyecciones. La limitación de la 28.9 (la transferencia entre ustedes no se representa) se sigue diciendo.
- (b) Sí: se escribe ADR-j ahora, con un ingreso de Nosotros y su reparto.

*Por qué (a):* el patrimonio es una foto de existencias, no de flujos; el ingreso compartido no cambia ninguna cifra de esta spec. Abrir ADR-j aquí toca §7.3, Balance y la privacidad del ingreso sin que el patrimonio lo necesite.

**C-12 · ¿Se dice algo de la liquidez de cada cuenta?** (FR-024; propuesta C.2)

- **(a) Recomendada. Solo un dato descriptivo, sin cifra de «disponible».** Cada cuenta o producto lleva su **disponibilidad** declarada, con un valor por defecto según el tipo: «a la vista» (ahorros, corriente, efectivo), «con vencimiento» (CDT, con su fecha) o «de difícil disponibilidad» (pensión voluntaria, otro). El patrimonio puede agrupar por esa marca, **nunca** suma una cifra de «disponible» ni de «liquidez» y nunca dice «tienen X para gastar». La política de inferencia de DEC-R17 y la cifra de liquidez son de Flujo y liquidez, que leerá este dato.
- (b) Nada en v1: la disponibilidad entra con Flujo y liquidez.
- (c) Mostrar ya un total «a la vista».

*Por qué (a):* el dato cuesta poco, es lo que Flujo y liquidez necesitará, y agrupar no afirma nada. (c) es la cifra que DEC-R17 prohíbe sin política de inferencia: un total «a la vista» de saldos de hace un mes no es dinero disponible.

## Bloque 3 · Frescura, evolución y pantallas

**C-13 · ¿Cuándo se marca desactualizado un saldo o un valor?** (FR-040; valores iniciales de la 28.16)

- **(a) Recomendada. Por tipo, calibrable con el uso:**
  - cuentas a la vista y efectivo: **30 días**;
  - CDT, fondos, pensiones, bolsa y otros productos: **90 días**;
  - otras deudas declaradas (C-3): **30 días**;
  - bienes (vivienda, inmuebles, vehículo, otro): **12 meses**.

  Un dato desactualizado se ve con su fecha y una marca, y el patrimonio dice cuántos de sus datos lo están; no se oculta ni deja de sumar. El saldo calculado de un crédito no se desactualiza; su saldo del extracto sigue en 90 días (35.4).
- (b) Un solo umbral de 90 días para todo.
- (c) Solo la fecha, sin marca.

*Por qué (a):* un saldo de ahorros cambia cada semana y una vivienda, una vez al año: un solo umbral marcaría la vivienda cada trimestre o dejaría pasar un saldo de hace dos meses. (c) va contra la 28.16. *Costo:* cuatro valores que calibrar.

**C-14 · ¿Se ve la evolución del patrimonio?** (FR-055)

- **(a) Recomendada. En v1, la foto de hoy y el historial de cada elemento.** La pantalla muestra el patrimonio a hoy, con la fecha de cada dato, y cada cuenta o bien tiene su lista de fotos anteriores. La gráfica de evolución del patrimonio entra después, cuando haya meses de datos.
- (b) Además, una gráfica mensual del patrimonio, calculada al leer con el último dato conocido de cada mes y marcando los meses que usan datos viejos.

*Por qué (a):* el primer mes habría un solo punto, y una línea suave sobre fotos manuales escasas aparenta una precisión que no hay (análisis §7.4). (b) no necesita guardar nada más, así que se puede añadir sin migración cuando el historial lo justifique; es un patrón visual nuevo. *Costo de (a):* la pregunta «¿cómo vamos?» espera unos meses.

**C-15 · ¿Dónde vive en la app y cómo se llama?** (FR-003, FR-004)

- **(a) Recomendada. «Patrimonio», ruta hija de Plan (`/plan/patrimonio`)**, como Créditos, Recurrentes y la Distribución mensual (28.8, 35.8). Dentro, tres secciones: **«Cuentas»**, **«Bienes»** y **«Deudas»**; Deudas enlaza a Créditos (`/plan/creditos` no se mueve) y muestra las otras deudas de C-3. **Inicio no cambia** y la navegación no gana destinos (§15.3). Se usa «Bienes» en lugar de «Activos» porque es como se habla, y «Cuentas» vive dentro de Plan, lejos de «Mi cuenta» (`/cuenta`), para que no se confundan. Los nombres se confirman con los comps, como la 28.7.
- (b) Un destino de navegación nuevo, «Patrimonio», que cambia §15.3.
- (c) Como (a), con «Activos» y «Pasivos» como nombres visibles.

*Por qué (a):* la 28.8 pidió evaluar con comps dónde vive el patrimonio, y Plan ya agrupa todo lo que planifica sin tocar la barra. (c) es el vocabulario contable que la propuesta (§8.6) quiere evitar.

---

## Lo que sale de las respuestas (para el gestor, no para preguntar)

- **ADR-023 · Cuentas, bienes y patrimonio** (ADR-f del análisis, con la parte de ADR-g y ADR-h que toca a esta capa), **Propuesto** en este mismo PR y escrito sobre las opciones (a). Si alguna respuesta es otra, se reescribe antes del GO. Si C-10 es (b) o C-11 es (b), hace falta además un ADR propio (métricas o ADR-j) y la spec vuelve a Specify en esa parte.
- **Claude Design**, solo para los patrones nuevos (spec, «Patrones de pantalla»): el resumen del patrimonio en Yo y en Nosotros, la revisión de saldos en lote y, si C-7 es (a), el bien con su crédito. Con C-14 (b), además la gráfica.
- **E2E:** ninguna spec nueva (6 de 6); el flujo principal entra como un caso en una existente (Plan, R7).
- **Maestro:** las respuestas, con su literal, van a una decisión nueva de §15.10, que escribe el gestor.
- **Sin contraste externo:** a diferencia de la 009 (28.15), aquí no hay un algoritmo que contrastar con un banco; la exactitud se prueba con los casos sintéticos de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).
