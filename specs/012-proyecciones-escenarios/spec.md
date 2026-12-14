# Feature Specification: 012 · Proyecciones y escenarios

**Feature Branch**: `claude/012-proyecciones-docs-64bd77` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5)

**Created**: 2026-12-13

**Status**: Aprobada (GO definitivo de GPT, PR #192) — Specify, Plan y Tasks en un solo PR documental (decisión 34.27.6; nota de ADR-012 §3.1), **Clarify hecho** el 13 de diciembre de 2026: los fundadores eligieron la opción (a), la recomendada, en las dieciséis preguntas (C-1 a C-16; maestro, decisión 43). La spec, el Plan, las Tasks, el modelo de datos, los casos y ADR-025 ya estaban escritos sobre las opciones (a) y no cambian de fondo. **ADR-025 Aceptado** el 13 de diciembre de 2026 con el GO definitivo de GPT sobre este PR. Spec abierta por el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6), en el worktree asignado y en la rama `claude/012-proyecciones-docs-64bd77`: `speckit_new_target` dio `OK: destino libre … (número 012)`, `create-new-feature.sh --number 12 --short-name proyecciones-escenarios` creó la plantilla, y `speckit_check` y `speckit_scope` dieron `OK` el 13 de diciembre de 2026. **`/speckit-specify` no se invocó**: la skill no se puede invocar desde un agente (`disable-model-invocation`) y esta spec la escribió a mano la sesión de documentación, por encargo del gestor, con la forma de la 011. Si el gestor quiere la invocación humana de ADR-012, se hace sobre este mismo directorio antes del merge. La revisión adversarial del gestor del 13 de diciembre de 2026 sobre `6eb58c0` (A1 a A4, M1 a M12 y catorce bajos) está aplicada sin cambiar la decisión 43: sus decisiones aplican las (a).

**Input**: Encargo del gestor del 13 de diciembre de 2026, que transmite el pedido de GPT de adelantar en paralelo la documentación del último bloque de planificación financiera, **sin implementar nada antes del cierre de la 011** (28.18, condiciones 3 y 6; 34.27.6). Parte de la decisión 28 (28.3, 28.8, 28.9, 28.11, 28.12, 28.16 y «Lo que no cambia»), la 22.9, la 29.4, la 32, la 34 (34.27 y 34.28), la 35 (35.1, 35.6), la 36.3, la 37 (37.5, 37.6, 37.8, 37.14), la 40 (40.2, 40.7, 40.11, 40.12) y la 42, del contrato de salida de la 011 (ADR-024 §9; [spec de la 011](../011-flujo-liquidez/spec.md), «Interfaz hacia la spec siguiente»), de ADR-022 §9 y §10 y de ADR-023 §8, de la propuesta de los fundadores (bloque D, C.7, C.9, §3 y §8.5) y del análisis (§3 fila C-7, §4 fila «E», §6 ADR-g, ADR-h y ADR-i, §7.2). Resumen:

> Proyecciones y escenarios. Una capa nueva y opcional que **simula** cómo podrían evolucionar, mes a mes, **el saldo de las cuentas, las deudas y el patrimonio**, a partir de lo que ya está registrado (Recurrentes, Créditos, Patrimonio, Flujo y Metas), y que permite **comparar escenarios**: abonar al crédito o invertir, comprar un inmueble sobre planos, un viaje o una boda, varios ahorros a la vez, cambios de ingreso. **No reescribe ningún motor**: usa el de cada spec. **No predice ni aconseja**: cada cifra dice «con estos supuestos», y los supuestos están siempre a la vista. Lo único que guarda son supuestos, nunca resultados ni datos reales.

> **Qué es este documento.** Dice **qué** construye Proyecciones y escenarios y
> **por qué**. **No decide nada nuevo**: lo decidido se cita, y lo que no lo está
> se marca `[NEEDS CLARIFICATION]` para Clarify. Jerarquía: maestro (§15
> prevalece) > ADR > paquete de `docs/design/` y `docs/CONVENTIONS.md` > esta
> spec (`AGENTS.md` §2). La propuesta y el análisis (`docs/propuestas/`) **no son
> autoridad**. En este archivo `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9).
>
> **Desviación de la plantilla, a propósito.** Como en la 003 a la 011, hay más
> de tres `[NEEDS CLARIFICATION]` (dieciséis): lo no decidido va a los
> fundadores en lugar de resolverse en la spec. Este bloque es el único que
> calcula el futuro, y toca a la vez lo previsto (ADR-017, ADR-024), los
> créditos (ADR-022), el patrimonio (ADR-023), las metas (ADR-010) y DEC-R17;
> cada marca es una decisión de producto, no de implementación.
>
> **Proporcionalidad (34.27.5).** Esta spec se escribe para dos personas que
> comparten la app. **Bloquean la aceptación:** la exactitud financiera, la
> privacidad directa, la seguridad esencial, la integridad y la recuperación y
> la calidad visual a 390 y 1440 px. Lo que solo importa para abrir Juntia al
> público está en «Nivel C» y no bloquea.
>
> **Contexto de fase.** MVP-1 declarado (nivel A, 2 de diciembre de 2026).
> Planes (006), Recurrentes y calendario (007), la Distribución mensual (008),
> Créditos y deudas (009) y Cuentas, activos y patrimonio (010) están aceptadas
> con salvedades y en producción. Flujo y liquidez (011) tiene su documentación,
> sus comps (decisión 42) y ADR-024 aceptados, y su PR A (#191) con las
> migraciones en producción desde el 13 de diciembre de 2026; su PR B, la
> interfaz, está en curso. **La 011 es la spec en implementación** y esta es la
> spec en documentación activa (28.18, condición 3), la séptima y última de la
> hoja de ruta de la 28.3. **Nada de esta spec se implementa hasta que se mergee
> su PR documental, se acepte ADR-025 y esté aceptada la 011** (28.18, condición
> 6). Esta spec **no cambia ningún contrato de la 011** (condición 7): lee su
> contrato de salida tal como ADR-024 §9 lo fija.
>
> **Uso con datos reales.** Esta spec no habilita nada: rigen la 34.28 y la
> 36.3, y los fundadores completan los siete bloques antes de usar Juntia en el
> día a día. Si hay datos reales en producción cuando llegue el PR A, cada
> migración exige copia previa real y el «sí» de un fundador (32.4).
>
> **Sin cifras reales.** El repositorio es público. Todos los importes y fechas
> de los ejemplos son **ficticios** e inventados aquí o tomados de los casos
> sintéticos de la 009 a la 011; ninguno sale de `docs/propuestas/`.

### Flujo, proyección y escenario: tres cosas distintas

| Palabra | Pregunta | Dónde vive | Qué es |
| --- | --- | --- | --- |
| **Flujo** | ¿Qué entró y qué salió en un mes, y qué falta por confirmar? | Flujo (011) | Lo registrado de un mes y, al lado, lo previsto de ese mes. **Sin saldo acumulado** (40.7) |
| **Proyección** | Si todo sigue como está registrado, ¿cómo evolucionarían el saldo, las deudas y el patrimonio? | «Base» (esta spec) | Una **simulación** mes a mes desde un punto de partida declarado, con supuestos visibles. Nunca una predicción (28.12) |
| **Escenario** | ¿Y si hacemos esto otro? | «Escenarios» (esta spec) | Una **capa de supuestos** sobre la base (un viaje, un abono, un ingreso que se pierde), que no toca ningún dato real |

ADR-024 §9 lo dejó escrito: un saldo acumulado entre meses, un margen previsto o
una fecha de déficit **solo pueden existir aquí**, como simulación con supuestos
visibles. Esta spec los define, con su política, en ADR-025.

### Fuentes que aplica

| Fuente | Qué aporta a Proyecciones y escenarios |
| --- | --- |
| Maestro §2.3, §2.4 y DEC-R17 (§5.3) | Privacidad por defecto; nunca «te alcanza», «puedes pagarlo» ni «es financieramente seguro» sin datos suficientes y una política de inferencia explícita; sin IA ni inversión real (`AGENTS.md` 8) |
| Maestro §5.1 y §15.4 (DEC-G04) | Ninguna métrica cambia ni se rebautiza; `total_destinado_neto` nunca es «Total gastado» ni cifra héroe |
| Maestro §5.2 y ADR-002 | Unidades menores (`bigint`), pesos enteros en COP, mayor residuo con desempate estable, `America/Bogota` |
| Maestro §5.6 (DEC-G01, DEC-G03, DEC-G05) | Una meta no es una cuenta; un aporte no es un gasto; las metas no calculan rendimientos sin fuente independiente |
| Maestro §7.3 y §7.4 | El ingreso es privado; RLS por dueño o membresía |
| Maestro §15.3 y §15.5 | La navegación no gana destinos; pareja de dos; edición concurrente sin sobrescritura silenciosa |
| Decisión 22.9 y GLOSSARY §9 | El Análisis no extrapola; una estimación se dice condicional («si siguen como…, llegan en abril»), nunca «llegarán en abril» |
| Decisión 28.8 | Lo nuevo vive en Plan; avisos solo dentro de la app |
| Decisión 28.9 | Ingreso privado en v1; en Nosotros, «sin ingresos compartidos registrados» no es $0; ADR-j pendiente |
| Decisión 28.11 | Privado por defecto, sin «total del hogar»; escenarios compartidos solo con lo compartido; escenarios privados con lo propio y lo compartido accesible, sin exponer resultados privados |
| Decisión 28.12 | **Simulaciones deterministas con supuestos visibles, nunca predicciones**; las integrales van en esta spec; la 22.9 sigue rigiendo el Análisis |
| Decisión 28.16 | Umbrales de desactualización por tipo, visibles y calibrables |
| Decisión 29.4 y ADR-017 §2 y §3 | Un rango nunca se colapsa en su punto medio; lo previsto no se combina con lo real fuera de lo que una spec decida con su ADR |
| Decisiones 32.2, 32.3 y 32.4 | E se valida con datos ficticios; su revalidación con datos reales va al nivel B; copia previa a cada migración |
| Decisiones 34.27, 34.28 y 36.3 | Criterios proporcionales, un PR documental, Nivel C propio; los siete bloques antes del uso diario |
| Decisión 35 (35.1, 35.6) | Ninguna métrica cambia por un crédito; el simulador de la 009 es de un solo crédito y **no se guarda: guardar escenarios es de Proyecciones** |
| Decisión 37 (37.5, 37.6, 37.8, 37.14) | «Tu parte de lo de Nosotros» aparte y sin sumar; las metas no se suman al patrimonio; el inmueble sobre planos cuenta lo pagado y lo que falta no es deuda; la gráfica de evolución quedó para después |
| Decisión 40 (40.2, 40.7, 40.11, 40.12) y 42 | El flujo de cada contexto; el horizonte de Flujo de 12 meses sin saldo acumulado; el ingreso sigue privado; **el flujo y la rentabilidad de los inmuebles de inversión pasan a esta spec** |
| ADR-010 y ADR-018 | El ledger de metas y su saldo; los aportes programados, privados de quien aporta |
| ADR-011 y `docs/TESTING.md` | Cada invariante en su capa más baja; tope de 6 specs E2E, ocupado |
| ADR-013 | Tablas controladas, escrituras por funciones, idempotencia, auditoría |
| ADR-016 y ADR-017 | Instancias previstas por versión exacta; importes fijo, rango y desconocido; certeza de los ingresos |
| ADR-022 §3, §9 y §10 | El motor del crédito (`creditBalanceAt`, `creditSchedule`, `simulateCredit`), la tasa E.A. a mensual a escala 10^18, el interés al peso; el simulador declara sus supuestos y no recomienda |
| ADR-023 §8 | La función pura del patrimonio a una fecha y el historial de fotos de cada elemento |
| ADR-024 §3, §4 y §9 | Las fuentes del flujo de un mes en una función pura, la disponibilidad declarada de cada cuenta, la cobertura teórica y la política «describir, no inferir», que esta spec **amplía con su ADR (ADR-i)** y no sustituye en silencio |

## Clarifications

### Session 2026-12-13 · Clarify

La sesión de la spec preparó dieciséis preguntas cerradas, una por marca, con una
opción recomendada (a) y su razón ([clarify-preguntas.md](clarify-preguntas.md),
que queda como registro, con las demás opciones), y el gestor las llevó a los
fundadores. Respondieron el 13 de diciembre de 2026, y el gestor transmitió su
texto a esta sesión. `/speckit-clarify` no se invocó: las respuestas se
registran aquí a mano, como en la 007 a la 011. Respuesta literal de Alejandro,
en nombre de los dos, para las dieciséis:

> «si a todas nos vamos con lo recoemndado [recomendado]»

Es decir, **C-1 a C-16, todas en la opción (a)**. El maestro las registra como
la **decisión 43** (43.1 a 43.16, en el mismo orden: C-*n* es la 43.*n*); donde
esta spec decía `[NEEDS CLARIFICATION: C-n · …]`, ahora dice «(C-*n*; decisión
43.*n*)». Lo escrito sobre las opciones (a) queda como estaba.

### Lo que ya está decidido y esta spec no reabre

- Las proyecciones son simulaciones deterministas con supuestos visibles, nunca predicciones (28.12).
- Privado por defecto y sin «total del hogar»; los escenarios compartidos solo usan lo compartido; los privados pueden usar lo propio y lo compartido accesible, y sus resultados nunca se muestran a la pareja (28.11; análisis §7.2, adoptado por la 28.1).
- El ingreso es privado en v1 (28.9; §7.3) y Nosotros no tiene ingresos registrados (40.11).
- Ninguna afirmación de disponibilidad sin política de inferencia (DEC-R17; 28, «Lo que no cambia»): esta spec escribe su política (ADR-025) para **simular con supuestos**, no para afirmar disponibilidad.
- El simulador de un solo crédito existe en la 009 y no se guarda (35.6); esta spec lo usa como motor y no lo duplica.
- Ninguna métrica de §5.1 ni DEC-G04 cambia (35.1, 37.10, 40.1).
- «Tu parte de lo de Nosotros» nunca se suma a lo propio en una cifra de Yo (35.3, 37.5, 40.2).
- El inmueble sobre planos cuenta por lo pagado y lo que falta pagarle a la constructora no es deuda (37.8; 010 FR-034 a FR-036).
- La 22.9 sigue rigiendo el Análisis.
- La validación con datos ficticios y la revalidación con datos reales en el nivel B (32.2, 32.3).
- Método de la 34.27.6 y tope E2E (28.13).

## User Scenarios & Testing *(mandatory)*

Personas ficticias: **Ana** y **Beto**, pareja; Ana entró primero a la pareja.
«Hoy» es el **20 de diciembre de 2026**. Todos los importes son ficticios y
salen de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).

### User Story 1 - Ver cómo evolucionaría lo de hoy (Priority: P1)

Ana abre Proyecciones y ve, mes a mes hasta abril de 2027, cómo evolucionarían el
saldo de sus cuentas a la vista, su deuda y su patrimonio si todo sigue como está
registrado, con los supuestos a la vista.

**Why this priority**: Es la base de todo lo demás y responde las preguntas 6 y
11 de la propuesta (§3: «¿cómo llegaría a enero…?», «¿cuál sería la deuda
pendiente…?»).

**Independent Test**: Con el caso E1, el saldo proyectado (sus dos extremos), la
deuda y el patrimonio de cada mes coinciden al peso con lo esperado, y la
pantalla muestra todos los supuestos.

**Acceptance Scenarios**:

1. **Given** Ana no tiene recurrencias, créditos ni cuentas, **When** abre
   Proyecciones, **Then** ve un estado vacío que explica qué necesita la
   proyección (al menos una cuenta con saldo o una recurrencia), sin cifras ni
   «$0» (DEC-R01).
2. **Given** el caso E1, **When** Ana mira la base a 4 meses, **Then** el saldo
   proyectado de sus cuentas a la vista al cierre de abril de 2027 va **de
   $16.142.171 a $18.567.176**, su deuda del crédito de libre inversión es
   $6.111.122 y su patrimonio proyectado va de $34.481.049 a $36.906.054
   (FR-020 a FR-041; C-1 a C-6).
3. **Given** el caso E1, **When** Ana mira los supuestos, **Then** ve, sin abrir
   nada: el punto de partida ($5.830.000, «saldos declarados» de tres cuentas a la
   vista, con la fecha más antigua y «1 desactualizado»); que la base usa lo que
   está en Recurrentes y en Créditos; «otros gastos del mes» de $900.000 a
   $1.300.000 desde enero; que resta «tu parte de lo de Nosotros»; que los
   ingresos condicionales no están; y que los importes no se reajustan solos
   (FR-100).
4. **Given** el caso E1b (sin «otros gastos del mes»), **When** Ana mira la base,
   **Then** un aviso visible dice que la proyección **no incluye** los gastos que
   no están en Recurrentes (C-2).
5. **Given** cualquier cifra de la proyección, **When** Ana la lee, **Then** dice
   «proyectado» o «con estos supuestos» y nunca «disponible», «te alcanza»,
   «libre» ni «margen» (FR-101).
6. **Given** la base, **When** Ana mira Inicio, Flujo, Patrimonio, Créditos,
   Metas, la distribución o Análisis, **Then** ninguna cifra cambió y ninguna
   cifra proyectada aparece allí (FR-004, FR-090).

---

### User Story 2 - Probar un escenario y compararlo con la base (Priority: P1)

Ana crea el escenario «Viaje» (un gasto de $6.800.000 en febrero) y otro «Sin
salario desde febrero», y los compara con la base.

**Why this priority**: Es la comparación de escenarios que pidieron los
fundadores (propuesta D.2, D.5; §3, preguntas 5 y 8).

**Independent Test**: Con los casos E2 y E3, cada escenario coincide al peso con
lo esperado, la comparación muestra la diferencia con la base descrita y los
datos reales no cambian.

**Acceptance Scenarios**:

1. **Given** el caso E2, **When** Ana añade al escenario «Viaje» un gasto único de
   $6.800.000 el 10 de febrero de 2027, **Then** el saldo proyectado de febrero va
   de $5.096.085 a $6.551.088 y la comparación dice «Con el escenario Viaje, el
   saldo proyectado a abril de 2027 sería $6.800.000 más bajo que en la base»
   (FR-061, FR-065; C-8, C-14).
2. **Given** el caso E2b, **When** el viaje se paga en 4 cuotas de $1.700.000
   desde febrero, **Then** abril queda $5.100.000 por debajo de la base y la
   pantalla avisa de que 1 cuota cae después del horizonte.
3. **Given** el caso E3, **When** Ana quita su salario desde el 1 de febrero de
   2027, **Then** lee «Con estos supuestos, el saldo proyectado bajaría de $0 en
   abril de 2027» (el extremo bajo y también el alto), sin rojo, culpa ni
   recomendación (FR-070; C-15).
4. **Given** el caso E4, **When** Ana añade un segundo ingreso de $4.300.000
   mensuales desde el 15 de marzo de 2027 e incluye el bono condicional de
   $2.000.000, **Then** abril queda $10.600.000 por encima de la base, y el bono
   se rotula «incluido en este escenario; es condicional» (FR-012; C-1, C-8).
5. **Given** cualquier escenario, **When** Ana lo guarda, **Then** se guardan solo
   sus supuestos; al abrirlo otro día, se recalcula con los datos de ese día y no
   muestra resultados viejos (FR-064; C-13).
6. **Given** un escenario, **When** Ana lo crea, lo edita o lo borra, **Then**
   ningún movimiento, recurrencia, crédito, cuenta, bien ni meta cambia
   (FR-060).

---

### User Story 3 - Abonar al crédito o invertir (Priority: P1)

Beto compara qué pasaría con $4.000.000: abonarlos a su crédito o ponerlos en una
inversión con una tasa que él supone.

**Why this priority**: Es la primera comparación que nombraron los fundadores, y
la que más riesgo tiene de leerse como consejo (DEC-R17).

**Independent Test**: Con el caso E5, la deuda, los intereses del horizonte y el
valor supuesto de la inversión coinciden al peso; no hay veredicto.

**Acceptance Scenarios**:

1. **Given** el caso E5 (el crédito de S1 de la 009 en Yo de Beto, tras la cuota
   24), **When** Beto compara a 60 meses «Abonar $4.000.000, reducir plazo» con
   «Invertir $4.000.000 a una tasa que supones de 9 % E.A.», **Then** ve, a
   diciembre de 2031: deuda de la base $67.719.740; con el abono $61.040.009 y
   fecha estimada de terminación en noviembre de 2038 (13 cuotas antes);
   intereses del horizonte $40.935.552 frente a $38.255.821; y la inversión
   supuesta en $6.154.457 (FR-062; C-8, C-9).
2. **Given** el caso E5, **When** Beto mira la comparación, **Then** lee la
   diferencia de patrimonio proyectado frente a la base de cada escenario
   (+$2.679.731 con el abono, +$2.154.457 con la inversión) **sin** «conviene»,
   «mejor», «te recomendamos» ni orden por resultado; la tasa supuesta se rotula
   «tasa que supones; Juntia no la conoce ni la sugiere» (FR-101).
3. **Given** el escenario «Invertir» sin tasa escrita, **When** Beto lo mira,
   **Then** la inversión supuesta conserva su valor, rotulada «sin rendimiento
   supuesto» (C-9).
4. **Given** el caso E5c (el crédito de Beto con su recurrencia vinculada),
   **When** Beto prueba el abono de $4.000.000 «reducir cuota», **Then** desde
   enero la cuota proyectada es $991.735, de la tabla simulada, y la recurrencia
   de $1.038.358 ya no resta; con el abono mensual de E5d, el crédito quedaría
   saldado en octubre de 2029 y después no se proyectan cuotas (FR-030).

---

### User Story 4 - Comprar un inmueble sobre planos (Priority: P2)

Ana y Beto ven, en Nosotros, cómo evolucionaría su patrimonio mientras pagan la
cuota inicial a la constructora y qué pasaría al recibir el inmueble con un
crédito.

**Why this priority**: Es el caso de uso transversal de la propuesta (§3,
preguntas 11 y 12) y el que mezcla más motores.

**Independent Test**: Con el caso E6, el valor proyectado del inmueble, el saldo
del crédito supuesto y el patrimonio de Nosotros coinciden al peso.

**Acceptance Scenarios**:

1. **Given** el caso E6 y la recurrencia «Cuota inicial constructora» marcada
   como pago del inmueble (C-10), **When** miran la base de Nosotros hasta agosto
   de 2027, **Then** el valor proyectado del inmueble sube $1.640.000 con cada
   cuota sin resolver, de $30.000.000 a **$39.840.000** en junio, y el
   patrimonio de Nosotros llega a $50.190.001, con el supuesto visible «las
   cuotas las pagan ustedes desde sus cuentas de Yo; aquí no se restan de ningún
   saldo» (FR-041, FR-080).
2. **Given** el escenario «Entrega» (el inmueble a $250.000.000 desde julio de
   2027 y un crédito supuesto de $200.000.000 al 12 % E.A. a 240 cuotas desde el
   15 de agosto, desembolsado a un tercero el 15 de julio), **When** lo miran,
   **Then** ven la cuota supuesta de $2.117.247, el saldo del crédito supuesto en
   agosto de $199.780.512 y el patrimonio proyectado de agosto en $60.569.489,
   **con sus supuestos al lado**: el valor lo escribieron ellos, el desembolso no
   entra a ninguna cuenta, los $10.160.000 que faltarían pagarle a la
   constructora no están en el escenario y las cuotas se pagarían desde Yo. La
   diferencia con la base no se presenta como ganancia ni sin esos supuestos
   (FR-061, FR-101; E6).
3. **Given** la recurrencia **sin** la marca, **When** miran la base, **Then**
   el valor del inmueble se queda en lo declarado y un aviso dice que hay
   cuotas que no suben el valor de ningún bien en la proyección (C-10).
4. **Given** el escenario, **When** lo miran en Nosotros, **Then** ven la parte
   de cada uno de las cuotas a la constructora ($820.000 y $820.000) y de la
   cuota supuesta ($1.058.624 Ana, que entró primero, y $1.058.623 Beto), con la
   responsabilidad 50/50 escrita en el ajuste; la base de Yo de cada uno, con su
   «tu parte» de las cuotas reales de Nosotros, **no cambia** por un escenario
   de Nosotros (FR-061, FR-083; C-6).

---

### User Story 5 - Varias metas a la vez (Priority: P2)

Ana prueba cómo avanzarían el Viaje, el Fondo de emergencia y una Boda si aporta
a las tres.

**Why this priority**: Es la planificación de objetivos simultáneos (propuesta
D.6; §3, pregunta 7).

**Independent Test**: Con el caso E7, el mes en que cada meta llegaría a su
objetivo coincide con lo esperado; Juntia no reparte ni prioriza por su cuenta.

**Acceptance Scenarios**:

1. **Given** el caso E7, **When** Ana aporta en un escenario $800.000 al mes al
   Viaje y $500.000 a una Boda supuesta desde enero, **Then** lee «Con estos
   supuestos, Viaje llegaría a su objetivo en junio de 2027», Fondo de
   emergencia en diciembre de 2028 y Boda en abril de 2030 (FR-050; C-12).
2. **Given** el escenario, **When** Ana mira el saldo proyectado, **Then** lo
   apartado para metas va en su propia línea y no se resta del saldo; si lo
   apartado pasa del saldo proyectado, un aviso neutro lo dice, sin «faltante»
   (FR-051).
3. **Given** cualquier conjunto de metas, **When** Ana las proyecta, **Then**
   Juntia no decide cuál va primero: el orden y los importes son los que ella
   escribe (C-12).

---

### User Story 6 - Nosotros y la privacidad (Priority: P2)

Beto abre Proyecciones en Nosotros y ve solo lo compartido; nada del Yo de Ana se
filtra, ni por las cifras ni por la diferencia entre escenarios.

**Why this priority**: Privacidad por defecto, no negociable (propuesta §8.5;
28.11).

**Independent Test**: Con el caso E9, las respuestas de Nosotros son idénticas
byte a byte con y sin lo privado de cada uno, y los escenarios de Yo no son
legibles por la otra persona.

**Acceptance Scenarios**:

1. **Given** el caso E9, **When** Beto abre Nosotros, **Then** ve las deudas, el
   patrimonio y los compromisos de Nosotros mes a mes, sin saldo proyectado y con
   «sin ingresos compartidos registrados» (FR-080; C-7).
2. **Given** un escenario de Yo de Ana, **When** Beto busca por cualquier vía
   (lista, recuento, error, exportación), **Then** no lo encuentra; un id ajeno
   da el mismo error que uno inexistente (FR-081).
3. **Given** un escenario de Nosotros, **When** se intenta añadir un ajuste que
   apunta a un crédito, una recurrencia o una meta de Yo, **Then** se rechaza sin
   escribir (FR-066).
4. **Given** un escenario de Nosotros editado por los dos a la vez, **When** el
   segundo guarda, **Then** ve un conflicto y no se sobrescribe nada (FR-067;
   §15.5).

---

### User Story 7 - Uso a 390 y a 1440 px (Priority: P2)

Ana usa Proyecciones en su iPhone y en el escritorio.

**Why this priority**: Calidad visual obligatoria a 390 y 1440 px (`CLAUDE.md`
5; 34.27.5).

**Independent Test**: Capturas a 390 y 1440 px, en claro y oscuro, frente a los
comps aprobados; axe sin violaciones graves.

**Acceptance Scenarios**:

1. **Given** 390 px, **When** Ana abre la base o un escenario, **Then** ve la
   gráfica, la tabla mes a mes y los supuestos sin scroll horizontal de la
   página, con objetivos de 44 px (FR-110).
2. **Given** la gráfica, **When** Ana usa VoiceOver o el teclado, **Then** tiene
   la misma información en una tabla accesible; lo proyectado se distingue de lo
   declarado con patrón y texto, no solo con color (propuesta D.7; FR-111).

---

### Edge Cases

- **Sin punto de partida** (en Yo, ninguna cuenta con saldo en los grupos
  elegidos): no hay saldo proyectado **ni total de patrimonio proyectado**; las
  deudas, los bienes, las inversiones supuestas y las demás cuentas se muestran
  cada uno en su línea, sin sumarlos, y la pantalla dice que falta el punto de
  partida e invita a registrar un saldo en Patrimonio (C-3; FR-040; E1g). Un
  saldo declarado de $0 sí es un punto de partida.
- **Saldo desactualizado en el punto de partida**: sigue sumando, con su fecha,
  y la proyección dice cuántos lo están (C-3; 40.13).
- **Cuenta «sin saldo»**: no suma al punto de partida ni al patrimonio.
- **Instancia vencida sin resolver** (fecha del mes en curso anterior a hoy):
  entra en el mes en curso, rotulada «venció el …, por confirmar», como lo
  previsto de la 011 (FR-013 de la 011; FR-014; E1e). Las de meses anteriores no
  entran. Las cuotas de la tabla de un crédito cuentan desde hoy.
- **Ingreso condicional o de importe desconocido**: fuera de la base; un
  escenario puede incluirlo, y si es desconocido debe escribir un importe
  supuesto (C-1, C-8).
- **Rango**: suma extremo con extremo en la banda; nunca por su punto medio
  (C-4; ADR-017 §2).
- **Compromiso con fin** (la cuota inicial a la constructora): sus cuotas entran
  hasta la última, con el importe de su versión; la última la da la proyección
  de la 007, no esta spec (ADR-024 §4).
- **Crédito con recurrencia vinculada**: una sola fuente por cuota, como en
  Flujo; el saldo de la deuda sale siempre del motor de la 009. Si un ajuste del
  escenario toca ese crédito, desde la fecha del ajuste la cuota sale de la
  tabla simulada y las instancias de la recurrencia vinculada se suprimen
  (FR-030; E5c, E5d).
- **Crédito pagado o archivado**: no proyecta cuotas ni deuda (010 FR-030).
- **Crédito anclado a un extracto**: la proyección parte del ancla, con el
  origen rotulado (009 FR-056).
- **Ajuste cuyo objetivo desaparece** (la recurrencia termina, el crédito se paga
  o se archiva, la meta se archiva): el ajuste queda «sin efecto» y se dice;
  nunca se aplica a otro elemento ni se borra solo, y se conserva al renombrar o
  editar otros ajustes (FR-066; E10e).
- **Dos ajustes sobre lo mismo**: la regla de FR-061 (E1f).
- **Abono supuesto mayor que el saldo proyectado del crédito**: el adaptador lo
  recorta al saldo de esa fecha ante `prepayment_exceeds_balance` y lo dice («se
  aplicarían $X de $Y; el crédito quedaría saldado»); el saldo de las cuentas
  baja solo lo aplicado (ADR-022 §4; E5e). Un abono mensual se recorta en el
  último, como en la 009 (E5d).
- **Crédito supuesto de más de 480 cuotas o con una tasa fuera de rango**: el
  ajuste se rechaza al guardarlo. Su cuota es la teórica de ADR-022 §3.5, que
  siempre amortiza.
- **Escenario sin ajustes**: es igual a la base y lo dice.
- **Horizonte que corta un compromiso o un crédito**: lo que cae después se
  resume («1 cuota después del horizonte», «saldo pendiente al final del
  horizonte»), sin sumarlo.
- **Saldo proyectado negativo**: se muestra con su signo, en tinta normal, y
  genera el aviso de C-15; nunca se oculta ni se pone en cero.
- **Meta que ya llegó a su objetivo**: «ya llegó a su objetivo», sin fecha
  futura.
- **Meta archivada**: no se proyecta; un ajuste que la usa queda «sin efecto».
- **Fecha de un ajuste anterior a hoy**: un ajuste nuevo o cambiado con fecha
  pasada se rechaza al guardar; uno ya guardado cuya fecha pasó queda «ya pasó,
  sin efecto» si es único, o se aplica desde hoy si es mensual (FR-069; E10d).
- **Mes sin el día de un ajuste** (31 en febrero): cae el último día del mes,
  como ADR-022 §2.
- **Inmueble sobre planos sin recurrencia de su cuota inicial**: su valor se
  queda en lo declarado; Proyecciones no infiere cuotas del precio final
  (010 FR-034 a FR-036; ADR-024 §4).
- **Sin pareja activa**: no hay Nosotros que proyectar; la salida de la pareja no
  existe en P0 (ADR-003) y queda pendiente.
- **Muchos ajustes o un horizonte largo**: el cálculo sigue siendo determinista y
  acotado (60 meses, 30 ajustes por escenario; Plan R4).

## Requirements *(mandatory)*

### Functional Requirements

#### Existencia y alcance (propuesta §8.6)

- **FR-001**: Proyecciones es opcional. **Lee** los datos reales y **solo
  guarda supuestos**: los de la base de cada contexto, las marcas de C-10 y los
  escenarios (C-13). Ninguna escritura de esta spec inserta ni cambia filas en
  `transactions`, `transaction_allocations`, `settlements`,
  `goal_ledger_entries`, `recurring_*`, `budgets`, `distribution_*`, las tablas
  de créditos, las de patrimonio ni las de la 011.
- **FR-002**: Sin cuentas con saldo, recurrencias ni créditos en el contexto, la
  ruta muestra un estado vacío que explica qué necesita, sin cifras ni «$0»
  (DEC-R01).
- **FR-003**: Vive en una ruta hija de Plan (C-16; decisión 43.16). Con C-16 (a): «Proyecciones», en
  `/plan/proyecciones`, con «Base» y «Escenarios»; el simulador de un crédito de
  la 009 ofrece «Llevar a un escenario», que abre un escenario nuevo con ese
  abono como ajuste: el importe, la fecha, si es único o mensual y **el modo
  elegido en el simulador** («reducir plazo» o «reducir cuota»).
- **FR-004**: Inicio, la navegación de §15.3 y las demás pantallas no cambian.
  **Ninguna cifra proyectada aparece fuera de la ruta**: ni en Inicio, ni en
  Flujo, Patrimonio, Créditos, Metas, la distribución o Análisis.

#### La base (28.12; ADR-024 §9)

- **FR-010**: La **base** de un contexto es lo que ya está registrado,
  proyectado tal como está (C-1; decisión 43.1).
  Con C-1 (a):
  - las instancias de Recurrentes **sin resolver** desde el día 1 del mes en
    curso (FR-014), cada una con el importe, el reparto y la condición de **su
    versión exacta**
    (ADR-016 §2; ADR-024 §4): gastos e ingresos fijos, y estimados como rango;
  - las cuotas de cada crédito activo, **con una sola fuente por cuota**: la
    recurrencia vinculada o, si no hay, la tabla del crédito (ADR-024 §4, C-6 de
    la 011);
  - los aportes programados a metas (ADR-018), que no salen del saldo (FR-022);
  - los compromisos con fin hasta su última cuota (40.15);
  - **no** entran los ingresos condicionales ni los de importe desconocido (se
    listan como «fuera de la base»; un escenario puede incluirlos, FR-061), ni
    nada calculado del historial.
- **FR-011**: Las fuentes salen del **contrato de salida** de la 011 (ADR-024 §9:
  `forecast`, `forecastShare`, `tableInstallments`, `b2` y
  `occurrenceViewerPart`, llamadas mes a mes; no `cashFlow`, que llega solo a
  +12), de la 009 (ADR-022 §10: `buildSchedule`, `creditBalanceAt`,
  `creditSchedule`) y de la 010 (ADR-023 §8:
  el patrimonio a una fecha). **Esta spec no reimplementa** la expansión de
  recurrencias, la tabla de amortización ni el patrimonio; si una de esas
  funciones no expone algo que la proyección necesita, se para y va al gestor
  (28.18, condición 7).
- **FR-012**: Los gastos que no están en Recurrentes (mercado, salidas, varios)
  (C-2; decisión 43.2). Con C-2 (a): un supuesto **«otros gastos del mes»** que la
  persona escribe por contexto (un importe fijo o un rango, en pesos enteros),
  que se aplica **desde el mes siguiente** al de hoy; sin escribirlo, la base
  muestra un aviso visible de que no los incluye. Juntia no lo calcula del
  historial ni lo propone. Un escenario lo puede cambiar para sí con el ajuste
  «cambiar un supuesto de la base» (FR-061, ajuste 11; FR-068), como promete el
  ejemplo de C-2 («¿y si gastamos $300.000 menos?»; E1d).
- **FR-013**: **Nada se extrapola del historial** (la 22.9 sigue rigiendo el
  Análisis y Proyecciones tampoco extrapola). Los importes son los registrados,
  en pesos nominales: no hay inflación ni reajustes automáticos; un reajuste
  existe si está en una versión de la recurrencia o en un ajuste de un escenario.
- **FR-014**: **La ventana del mes en curso es la de lo previsto de la 011**
  (FR-013 de la 011; `forecast` y `tableInstallments`):
  - las instancias de Recurrentes **sin resolver** con fecha en el mes en curso
    cuentan **desde el día 1**, también las vencidas, rotuladas «venció el …, por
    confirmar» (E1e); las de meses anteriores no entran;
  - las cuotas de la tabla de un crédito sin recurrencia vinculada cuentan
    **desde hoy**; las que ya vencieron se dan por pagadas
    (`basis: 'assumed_on_time'`, ADR-022 §10), con ese supuesto visible.

#### Punto de partida y saldo proyectado

- **FR-020**: El saldo proyectado arranca de un **punto de partida** declarado
  (C-3; decisión 43.3). Con C-3 (a): la
  suma de los saldos declarados de las cuentas del grupo **«a la vista»** del
  contexto (010; ADR-024 §3), cada una con su fecha; la persona puede añadir
  otros grupos como supuesto de la base. El saldo declarado se toma como el de
  hoy (supuesto visible). Las cuentas desactualizadas siguen sumando, con su
  fecha y el recuento; una cuenta «sin saldo» no suma.
- **FR-021**: El saldo proyectado al cierre de cada mes es el del mes anterior
  más lo que entra y menos lo que sale ese mes según la base y los ajustes. Con
  estimados (C-4; decisión 43.4). Con C-4 (a): una **banda** con dos extremos acumulados mes a mes: el
  **bajo** (ingresos en su mínimo y gastos en su máximo) y el **alto** (al
  revés). Nunca un punto medio ni un solo extremo sin el otro.
- **FR-022**: **Qué baja el saldo:** los gastos previstos, las cuotas de los
  créditos (con seguros, `payment + insurance`), «tu parte de lo de Nosotros»
  cuando aplica (FR-082), los gastos y abonos de los ajustes y lo que un ajuste
  aparte para invertir (FR-062). **Qué no lo baja:** los aportes a metas (lo
  apartado sigue en las cuentas, DEC-G03; va en su propia línea, FR-051) y las
  liquidaciones entre los dos (no se proyectan, §5.1).
- **FR-023**: El horizonte (C-5; decisión 43.5). Con C-5 (a): **hasta 60 meses** después del mes en curso, con
  atajos de 3, 6, 12, 36 y 60 meses y un mes elegido dentro del tope. Lo que cae
  después del horizonte se resume sin sumarlo, **solo para lo que tiene fin**:
  - cada crédito, con su tabla (FR-032);
  - cada ajuste en cuotas o con fecha final, con el dominio (E2b);
  - cada recurrencia con fecha final o número de cuotas, leída **por regla**
    (`recurring_occurrences_between` con `p_rule_id` y `p_to` igual a su última
    instancia), como C-15 de la 011 (40.15). Las recurrencias abiertas no tienen
    resumen después del horizonte.
- **FR-024**: La proyección es **mensual**: el saldo es el del cierre de cada mes.
  No detecta una baja dentro de un mes, y lo dice como supuesto.

#### Deudas proyectadas (ADR-022 §10)

- **FR-030**: Cada crédito activo del contexto proyecta su saldo de capital al
  cierre de cada mes con el motor de la 009 (`creditBalanceAt`,
  `creditSchedule`), con el supuesto de pagos puntuales y el origen rotulado
  («según la tabla» o «según el extracto»). Con abonos de un escenario, con
  `buildSchedule` de la 009 y los abonos como eventos simulados (varios únicos y
  como mucho **un abono mensual por crédito y escenario**, la opción `monthly`),
  sin prorrateo por días (35.10); `simulateCredit` solo admite un abono y no
  basta. **Un crédito con recurrencia vinculada y un ajuste:** la fuente de su
  cuota **cambia por período mensual**. El primer mes es el de la primera cuota
  **programada** del crédito (la de la tabla sin los abonos del escenario)
  posterior a la fecha del primer ajuste; la que cae el mismo día va antes que el
  abono (ADR-022 §4) y no cuenta. Desde ese mes la cuota sale de la **tabla
  simulada** (`payment + insurance`) y las instancias de la recurrencia vinculada
  de esos meses **se suprimen**, sea su día anterior o posterior al de la cuota,
  también si la simulación elimina esa cuota porque el crédito queda saldado. Un
  mes cuya instancia ya está resuelta no suma cuota de la tabla. Así un «reducir
  cuota» no sigue restando la cuota vieja, un crédito saldado no sigue
  proyectando cuotas y ningún mes se cuenta dos veces ni se salta (E5c, E5d, E5f
  a E5i). La misma regla rige «tu parte» en Yo (E9c). La tabla simulada se arma
  **una vez por crédito y escenario**.
- **FR-031**: Las otras deudas de la 010 (sin tabla) se mantienen con su saldo
  declarado y su fecha, con el supuesto visible de que no cambian.
- **FR-032**: Al final del horizonte, cada crédito muestra su saldo pendiente y
  su fecha estimada de terminación (aunque caiga después), rotulada «estimada»
  (009 FR-085).

#### Patrimonio proyectado (ADR-023 §8)

- **FR-040**: El patrimonio proyectado de un mes es: el saldo proyectado (banda)
  de las cuentas del punto de partida, más las demás cuentas con su saldo
  declarado sin cambios, más los bienes con su valor declarado (sin valorización
  salvo C-9 y C-10), más las inversiones supuestas de los ajustes, menos las
  deudas proyectadas y las otras deudas. Parte de la función del patrimonio a hoy
  de la 010 y no la reimplementa. Las metas no se suman (37.6). **En Yo, sin
  punto de partida no hay total de patrimonio proyectado** (ni en la base ni en
  un escenario, ni diferencia entre ellos): no se toma el saldo como $0 ni se
  suma lo demás como si fuera el total; cada componente se muestra en su línea
  (E1g). En Nosotros no hay punto de partida: el patrimonio es el de la 010 con
  las cuentas en su saldo declarado, como hasta ahora (E6).
- **FR-041**: El inmueble sobre planos en la proyección (C-10; decisión 43.10). Con C-10
  (a): la persona puede **marcar**, como supuesto de la proyección, que una
  recurrencia de gasto **de importe fijo**, del mismo contexto y sin crédito
  vinculado, paga un bien; cada cuota proyectada de esa recurrencia sale del
  saldo (o de «tu parte») y suma lo mismo al valor proyectado del bien. Solo
  suman las instancias **sin resolver con fecha posterior a la foto vigente del
  bien**; las confirmadas, omitidas o canceladas y las anteriores a la foto no
  (ya están en el valor declarado o no ocurren; E6). Si una versión posterior
  deja de ser fija, sus instancias no suman al bien y se avisa. La marca vive en
  Proyecciones: no cambia la recurrencia (007), el bien (010) ni el patrimonio
  real. Sin marca, el valor del bien se queda en lo declarado y la proyección
  avisa de las cuotas que no suben ningún bien.

#### Metas proyectadas (ADR-010; ADR-018)

- **FR-050**: Cada meta activa del contexto proyecta su saldo con los aportes
  programados y los de los ajustes, y el mes en que llegaría a su objetivo, en
  copy condicional (GLOSSARY §9) (C-12; decisión 43.12). Con C-12 (a): cada meta por su lado, con los importes
  y fechas que la persona escribe; **Juntia no reparte ni prioriza** entre
  metas, ni sugiere importes. **Qué aportes cuentan** (ADR-018; FR-081):
  - en Yo, los aportes programados de la persona a sus metas de Yo, y los de los
    ajustes;
  - en Yo, los aportes programados propios a una meta de Nosotros van en el
    bloque de «tu parte», como en la 011 (son privados de quien aporta);
  - en Nosotros, **solo los aportes de los ajustes** de un escenario de
    Nosotros: los aportes programados de cada uno son privados y no entran, y la
    base de Nosotros lo dice.
- **FR-051**: Lo apartado para metas proyectado va en su propia línea y **no se
  resta** del saldo proyectado; si pasa del extremo bajo del saldo proyectado,
  un aviso neutro lo dice, sin cifra de «faltante» ni «libre» (como ADR-024 §3).

#### Escenarios (D.2 a D.6)

- **FR-060**: Un **escenario** es una **capa de supuestos** sobre la base de un
  contexto: un nombre, un horizonte y una lista de ajustes. **Nunca es una copia
  de los datos** que se edita: si un dato real cambia, el escenario lo refleja al
  recalcularse. Crear, editar o borrar un escenario no cambia ningún dato real.
- **FR-061**: Un escenario usa una **lista cerrada de ajustes** (C-8; decisión 43.8). Con C-8 (a), y
  con pesos enteros y fechas de hoy en adelante (FR-069):
  1. **cambiar o quitar un ingreso** registrado desde una fecha, y opcionalmente
     hasta otra (perder un ingreso, un aumento);
  2. **ingreso nuevo**, mensual (desde, y opcionalmente hasta o un número de
     meses) o único (una prima, un arriendo de un mes);
  3. **incluir un ingreso condicional** o desconocido de la base, con su importe
     o con un importe supuesto si es desconocido;
  4. **gasto único** en una fecha, o repartido en un número de cuotas mensuales
     (un viaje, una boda, una remodelación);
  5. **gasto mensual nuevo, o cambiar o quitar uno** registrado, desde una fecha
     y opcionalmente hasta otra. Si cambia el importe de un gasto de Nosotros
     repartido «por importes», cada parte sale en la **proporción exacta de los
     importes de la versión** de la instancia, con mayor residuo (ADR-002; el
     empate, a quien entró primero) y cada extremo de un rango por separado; las
     partes suman el total y la recurrencia real no cambia (E6d);
  6. **abono extra a un crédito**, único o mensual, «reducir plazo» o «reducir
     cuota», con el motor de la 009 (FR-030): varios únicos por crédito, y como
     mucho **un mensual por crédito y escenario**, que se mantiene hasta saldar
     el crédito: en v1 no tiene fecha final;
  7. **crédito supuesto**: monto, tasa E.A., número de cuotas (1 a 480) y
     primera cuota, con el motor de la 009 (su cuota es la teórica de ADR-022
     §3.5); el **desembolso es el mes anterior a la primera cuota, el mismo día**
     (o el último día del mes si no existe), se paga a un tercero (no entra al
     saldo) y la deuda aparece al cierre de ese mes (E6); en Nosotros, con la
     responsabilidad de cada uno, 50/50 por defecto, como la 35.3;
  8. **aporte a una meta**, mensual o único, a una meta existente o a una meta
     supuesta del escenario (nombre y objetivo, sin crearla);
  9. **bien supuesto o valor supuesto de un bien** desde una fecha (el inmueble
     entregado, un vehículo);
  10. **invertir**: un importe que sale del saldo hacia una inversión supuesta,
      con la tasa de FR-062;
  11. **cambiar un supuesto de la base** (`base_override`), solo en Yo y desde
      una fecha: «otros gastos del mes» (fijo, rango o ninguno) y si se resta
      «tu parte de lo de Nosotros». No es un dato nuevo, sino la promesa del
      ejemplo de C-2 (a) («¿y si gastamos $300.000 menos?») y de FR-068, que los
      fundadores leyeron al elegir; el gestor lo decidió en la revisión del 13
      de diciembre de 2026 aplicando la 43.2 sin cambiarla (E1d). Los grupos
      del punto de partida y las marcas de C-10 no se cambian en un escenario.

  **Qué ajustes valen en cada contexto (matriz por contexto):**

  | Ajuste | Yo | Nosotros |
  | --- | --- | --- |
  | 1 a 3 (ingresos) | Sí | No (Nosotros no tiene ingresos, 28.9) |
  | 4 y 5 (gastos) | Sí | Sí |
  | 6 (abono) y 7 (crédito supuesto) | Sí | Sí |
  | 8 (aporte a una meta) | Sí | Sí |
  | 9 (bien) | Sí | Sí |
  | 10 (invertir) | Sí | No (no hay saldo del que salga) |
  | 11 (supuesto de la base) | Sí | No (Nosotros no tiene grupos de saldo, «otros gastos» ni «tu parte») |

  Desde un escenario de Yo, sobre un elemento **de Nosotros** solo valen el
  abono a un crédito de Nosotros (6) y el aporte a una meta de Nosotros (8)
  (FR-066).

  **Dos ajustes sobre lo mismo** (una sola regla; E1f):

  - **Sobre una misma recurrencia** (ajustes 1, 3 y 5): sus periodos, de «desde»
    a «hasta» (sin «hasta», sin fin), **no se pueden cruzar**. Si se cruzan, el
    guardado se rechaza sin escribir nada y se dice cuáles son; para escalonar,
    el primero lleva «hasta».
  - **Sobre un mismo supuesto de la base** (ajuste 11: «otros gastos» y «tu
    parte», cada uno por separado) y **sobre un mismo bien existente** (ajuste
    9), que solo tienen «desde»: desde su fecha rige el de «desde» más reciente;
    dos con la misma fecha se rechazan.
  - Los demás ajustes crean elementos nuevos o se suman (gastos e ingresos
    nuevos, abonos, aportes, inversiones); los abonos conservan su límite de uno
    mensual por crédito.
- **FR-062**: Rendimiento y valorización (C-9; decisión 43.9). Con C-9 (a): **solo con
  una tasa E.A. que la persona escribe**, en el ajuste «invertir» y en un bien
  supuesto o con valor supuesto; sin tasa escrita, 0 %. La tasa se rotula «tasa
  que supones; Juntia no la conoce ni la sugiere». El rendimiento se calcula al
  cierre de cada mes **posterior al mes de la fecha** del ajuste, con la tasa
  mensual de ADR-022 §3.1, **truncado al peso**, sin prorrateo por días (E5,
  E6c). Juntia no
  propone tasas ni dice qué opción conviene.
- **FR-063**: Los inmuebles de inversión (40.12) (C-11; decisión 43.11). Con C-11
  (a): su flujo se expresa con ajustes (el arriendo como ingreso nuevo de quien
  lo recibe, en su Yo, 28.9; la administración, el predial y los seguros como
  gastos mensuales; la vacancia como meses sin arriendo), y la proyección muestra
  su efecto en el saldo y el patrimonio. **No hay una cifra de «rentabilidad»**
  (bruta, neta ni después de financiación) en v1.
- **FR-064**: Guardar escenarios (C-13; decisión 43.13). Con C-13 (a): un escenario guarda **solo sus supuestos** (nombre,
  horizonte, ajustes), **nunca resultados**; se recalcula al abrirlo, con los
  datos y el «hoy» de ese momento. Los de Yo son de su dueño; los de Nosotros,
  de la pareja, y los dos los editan. Hasta 10 por contexto. Se pueden borrar.
- **FR-065**: Comparar (C-14; decisión 43.14). Con C-14 (a): la base y **hasta dos escenarios del mismo
  contexto** a la vez, en la misma gráfica y en una tabla al final del
  horizonte, con la diferencia frente a la base descrita en palabras («sería
  $6.800.000 más bajo que en la base»). Nunca un escenario de Yo contra uno de
  Nosotros, ni un orden por resultado, ni un «mejor». La comparación usa **el
  horizonte más corto** entre el que se mira en la base y los de los escenarios
  comparados, y lo dice.
- **FR-066**: **A qué puede apuntar un ajuste** (28.11; análisis §7.2):
  - en un escenario de **Nosotros**, solo a elementos de Nosotros; uno de Yo se
    rechaza sin escribir, con el mismo error que un id inexistente;
  - en un escenario de **Yo**, a los elementos propios y, de los de Nosotros que
    su dueño puede leer, **solo** a un crédito (abono, ajuste 6) o a una meta
    (aporte, ajuste 8); cambiar desde Yo un gasto, una recurrencia o un bien de
    Nosotros se rechaza (eso se prueba en un escenario de Nosotros).
  **Cómo se calcula un ajuste de Yo sobre algo de Nosotros** (E9b): el abono de
  Ana a un crédito de Nosotros **baja su saldo por el importe completo**; la
  deuda de Nosotros se proyecta con la tabla simulada (FR-030), y **«tu parte»
  de la deuda** baja según `creditShares`. La diferencia se muestra en una línea
  propia, **«aportado a lo de Nosotros»**, sin esconderla ni sumarla a lo propio.
  Un aporte de Yo a una meta de Nosotros no baja el saldo (FR-022) y va en el
  bloque de «tu parte». Nada de eso cambia la base ni los escenarios de Nosotros
  (FR-083).
  **Referencias sin bloqueo:** los ajustes guardan el id del elemento **sin FK**
  que impida borrar, terminar o archivar ese elemento. Se validan **solo al
  escribir un ajuste nuevo o cambiado** (algún dato distinto del guardado, sin
  contar su posición). **Un ajuste que no cambia se conserva tal cual**, aunque
  su elemento ya no exista o ya no se pueda leer: renombrar el escenario o editar
  otros ajustes se acepta, y su ausencia no es un error (E10e). Si el elemento desaparece (recurrencia terminada, crédito pagado o
  archivado, meta archivada, acceso perdido), el ajuste queda **«sin efecto»**,
  se dice y no se calcula; nunca se reasigna ni se borra solo, y la lectura no
  distingue «borrado» de «sin acceso», para no delatar nada de la otra persona.
- **FR-067**: En Nosotros, cada escritura lleva la versión esperada; si cambió,
  se rechaza sin escribir y se vuelve a leer (§15.5).
- **FR-068**: Los supuestos de la base (los grupos del punto de partida, «otros
  gastos del mes», «tu parte de lo de Nosotros» en Yo y las marcas de C-10) se
  guardan por contexto, con la fecha del servidor (hoy en Bogotá) y su autor, y
  rige el más reciente. Un escenario los hereda; **solo «otros gastos del mes» y
  «tu parte»** los puede cambiar para sí, desde una fecha, con el ajuste 11
  (FR-061; E1d). Los grupos del punto de partida y las marcas son de la base.
- **FR-069**: **Ajustes con fecha ya pasada** (E10d):
  - al guardar, la regla «fecha no anterior a hoy» se valida **solo en los
    ajustes nuevos o cambiados**: renombrar o volver a guardar un escenario con
    ajustes viejos sin tocarlos se acepta;
  - al leer, un ajuste **único** cuya fecha ya pasó queda **«ya pasó, sin
    efecto»**, a la vista, y no se calcula;
  - uno **mensual** o en cuotas se aplica **desde hoy**: sus instancias o cuotas
    anteriores no cuentan;
  - un bien o un valor supuesto con fecha pasada rige desde hoy; un crédito
    supuesto con cuotas pasadas las da por pagadas en su tabla, sin restarlas del
    saldo.

#### Avisos (D.8)

- **FR-070**: Avisos de la proyección (C-15; decisión 43.15). Con C-15 (a), **solo dentro de la proyección**, descriptivos y en
  copy condicional: el primer mes en que el saldo proyectado (cada extremo de la
  banda) bajaría de $0; el mes en que una meta llegaría a su objetivo; el saldo
  pendiente de cada crédito al final del horizonte; meses con varios gastos
  extraordinarios de los ajustes; y lo apartado que pasa del saldo (FR-051).
  Nunca en Inicio, notificaciones ni correo; sin rojo, culpa ni recomendación.

#### Nosotros y privacidad (28.11; ADR-g)

- **FR-080**: Qué proyecta Nosotros (C-7; decisión 43.7). Con C-7 (a): las deudas, el patrimonio y los compromisos de
  Nosotros mes a mes (los gastos compartidos previstos y las cuotas de sus
  créditos, por mes, en forma b2), **sin saldo proyectado**, porque Nosotros no
  tiene ingresos registrados (28.9; 40.11), y lo dice: «sin ingresos compartidos
  registrados». Lleva además el supuesto visible **«las cuotas y los gastos de
  Nosotros los pagan ustedes desde sus cuentas de Yo; aquí no se restan de
  ningún saldo»**: el patrimonio de Nosotros puede subir (con la marca de C-10 o
  con abonos) por pagos que bajan el saldo de cada Yo en su «tu parte», y la
  pantalla no lo presenta como si no costara nada (E6).
- **FR-081**: Un dato de Yo (ingreso, gasto privado, recurrencia privada,
  crédito, cuenta, bien, meta, supuesto o escenario) solo lo lee su dueño.
  Nosotros solo usa lo compartido. La lectura nueva da **el mismo error** para un
  contexto o un escenario ajeno que para uno inexistente, y las lecturas de
  Nosotros son **idénticas byte a byte** con y sin lo privado de cada uno.
- **FR-082**: En Yo, lo de Nosotros (C-6; decisión 43.6). Con C-6 (a): la proyección de Yo
  **resta del saldo, en una línea propia**, tu parte prevista de lo de Nosotros
  (los gastos compartidos de Recurrentes por el reparto de su versión, con
  `splitAmount`; las cuotas de los créditos de Nosotros por tu responsabilidad,
  con `creditShares`), como supuesto visible «pagas tu parte de lo compartido
  desde tus cuentas», que se puede quitar en los supuestos de la base. **Tu parte
  del patrimonio y de las deudas de Nosotros** (`netWorthShares`, `creditShares`)
  va en un bloque aparte y **nunca se suma** al patrimonio propio (37.5).
- **FR-083**: Los resultados de un escenario de Yo nunca se muestran a la pareja
  ni entran en una cifra de Nosotros; la diferencia entre dos escenarios de
  Nosotros solo usa lo compartido, así que no revela nada privado (análisis
  §7.2). **Los escenarios no cruzan contextos**: uno de Nosotros no cambia la
  proyección de Yo de nadie, y uno de Yo no cambia la de Nosotros. «Tu parte» en
  Yo sale siempre de la base de Nosotros (FR-082).
- **FR-084**: Exportación: lo propio y lo de Nosotros (supuestos y escenarios),
  nunca lo privado del otro. Borrado de cuenta: los de Yo se borran; los de
  Nosotros siguen la regla de las metas de Nosotros (ADR-003 sigue sin salida de
  la pareja).

#### Métricas y no doble conteo (§5.1; DEC-G04)

- **FR-090**: **Ninguna métrica existente cambia**: `gasto_consumo`,
  `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, los
  presupuestos, la distribución, Recurrentes, Flujo, las metas, los créditos y el
  patrimonio dan exactamente lo mismo con Proyecciones y sin ella. Ninguna cifra
  proyectada entra en ellas.
- **FR-091**: Un mismo peso no se cuenta dos veces en una proyección: una cuota
  sale de una sola fuente (FR-010, FR-030); un aporte no baja el saldo (FR-022);
  lo propio y «tu parte» nunca se suman en una cifra. Las igualdades de importe
  son **por contexto, no por persona**: con la marca de C-10, en Yo la cuota baja
  el saldo y sube el bien lo mismo; en Nosotros, la cuota completa sube el bien
  de Nosotros y en cada Yo baja el saldo solo su parte. Un abono supuesto baja la
  deuda por el importe aplicado y, en el contexto que paga, el saldo lo mismo; si
  Ana abona desde Yo a un crédito de Nosotros, su saldo baja el importe completo
  y su parte de la deuda solo la suya, con la línea «aportado a lo de Nosotros»
  (FR-066).

#### Exactitud (ADR-002; ADR-022 §3)

- **FR-095**: Todo en enteros: importes en `bigint` (pesos enteros en COP), tasas
  en millonésimas, tasa mensual a escala 10^18 como ADR-022 §3.1, rendimientos
  truncados al peso, repartos con mayor residuo y desempate por orden de ingreso.
  Ningún `number` de JavaScript en el camino del dinero.
- **FR-096**: El cálculo es **determinista**: las mismas entradas y el mismo
  «hoy» dan el mismo resultado. Se calcula al leer y **no se guarda**.

#### Copy, supuestos y tono (DEC-R17; GLOSSARY)

- **FR-100**: **Los supuestos están siempre a la vista**, sin abrir nada, en la
  base y en cada escenario: el punto de partida con su fecha más antigua y lo
  desactualizado, qué incluye la base y qué no, «otros gastos del mes», «tu
  parte», el horizonte, los pagos puntuales de los créditos, la ausencia de
  reajustes y de inflación, la proyección mensual y cada ajuste con sus tasas.
- **FR-101**: Cada cifra proyectada dice «proyectado» o «con estos supuestos».
  **Nunca** «disponible», «libre», «te alcanza», «puedes», «margen», «seguro»,
  «garantizado», «conviene», «mejor», «deberías», «te recomendamos», ni una
  fecha afirmada («llegarás», «terminarás»); siempre condicional («llegaría»,
  «terminaría»). Sin culpa, alarma ni rojo.
- **FR-102**: Lo proyectado se distingue de lo declarado con patrón (punteado),
  texto y forma, no solo con color (propuesta D.7; GLOSSARY, «Ritmo y
  proyección»).
- **FR-103**: Los términos nuevos («proyección», «base», «escenario», «ajuste»,
  «punto de partida», «otros gastos del mes», «tasa que supones») entran en
  `docs/GLOSSARY.md` cuando se aprueben con los comps.

#### Escrituras, exportación, borrado, copia y auditoría (ADR-013)

- **FR-105**: Las escrituras (supuestos de la base, marcas de C-10, guardar y
  borrar un escenario) van por funciones `security definer`, con idempotencia
  resuelta antes de validar, auditoría de solo inserción y el mismo error para
  un id ajeno que para uno inexistente. Las tablas nuevas entran en exportación,
  borrado de cuenta (`scope.sql` y `closure.sql`), copia y ensayo de
  restauración.

#### Accesibilidad, responsive y motion

- **FR-110**: 390 y 1440 px diseñados expresamente; sin scroll horizontal de la
  página de 360 a 1440; objetivos de 44 px; esqueleto con CLS = 0.
- **FR-111**: La gráfica tiene una tabla equivalente accesible; el foco y el
  lector de pantalla recorren meses y líneas; movimiento reducido respetado
  (`docs/design/MOTION_SYSTEM.md`).

#### Pruebas y CI (ADR-011; 34.27.6)

- **FR-115**: El cálculo se prueba con pruebas unitarias del dominio sobre los
  casos sintéticos de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md),
  con su resultado esperado calculado aparte, y con pruebas de propiedad (banda
  ordenada, una fuente por cuota, aportes fuera del saldo, determinismo, sin
  flotantes, un escenario vacío igual a la base).
- **FR-116**: El dinero y la privacidad se prueban en pgTAP (RLS, roles,
  funciones de escritura, la matriz de columnas por tipo y por contexto, a qué puede apuntar cada ajuste, topes) y en integración
  (equivalencia byte a byte de Nosotros; ninguna métrica cambia; un escenario
  guardado se recalcula con los datos de hoy).
- **FR-117**: **Ninguna spec E2E nueva**: el tope está en 6 de 6. El flujo
  principal entra como caso en una spec existente; el Plan elige cuál.
- **FR-118**: Una alerta simple de p95 es el único control de rendimiento.

### Interfaz hacia la spec siguiente

Es el último bloque de la 28.3. No deja contrato de salida para otra spec de
planificación. Si Estadísticas y sugerencias (28.3, Q4) llega a usar algo de
aquí, lo lee del mismo dominio y con su propio ADR; **ninguna spec reimplementa**
el cálculo de la proyección, del flujo (ADR-024 §9), de los créditos (ADR-022
§10) ni del patrimonio (ADR-023 §8).

### Patrones de pantalla

| Pantalla o pieza | Patrón | Va a Claude Design |
| --- | --- | --- |
| Selector Yo/Nosotros y selector de dos secciones | Reutiliza el de Flujo (42.1) | No |
| Lista de supuestos como renglones con su fecha | Reutiliza las filas de «Dónde está el dinero» (11·2) | No |
| Hojas para escribir un importe, una fecha, un rango o una tasa | Reutiliza las hojas de Recurrentes, del abono (09·3) y de la base de la distribución | No |
| Estados vacío, de carga y de error | Reutiliza los aprobados | No |
| **Proyección**: gráfica mes a mes del saldo (banda), las deudas y el patrimonio, con la tabla equivalente, los supuestos a la vista y los avisos | **Patrón nuevo** | **Sí** |
| **Editor de escenario**: la lista de ajustes, el selector de tipo de ajuste y su hoja | **Patrón nuevo** | **Sí** |
| **Comparación**: la base y hasta dos escenarios, la tabla al final del horizonte con la diferencia descrita, y el caso «abonar o invertir» | **Patrón nuevo** | **Sí** |

### Nivel C (no bloquea la aceptación; 34.27.5)

Solo importa para abrir Juntia al público:

- canales laterales y temporales (deducir lo privado del otro por tiempos de
  cálculo);
- mediciones estadísticas de rendimiento y pruebas de carga;
- laboratorios de dispositivos y compatibilidad amplia de navegadores;
- revisión legal del copy de las proyecciones como información y no asesoría
  financiera ni de inversión;
- proyecciones de terceros o de grupos de más de dos.

**Sí bloquean:** la exactitud financiera (la banda, el motor del crédito, el
rendimiento truncado, los repartos y el no doble conteo; idempotencia y
concurrencia de las escrituras), la privacidad directa (RLS, roles y que nadie
vea lo privado del otro, tampoco por la diferencia entre escenarios), la
seguridad esencial, la integridad y la recuperación (migración reversible o con
copia, exportación, borrado y restauración de las tablas nuevas) y la calidad
visual a 390 y 1440 px.

### Fuera de alcance (explícito)

Lo que **no** es v1, con su motivo:

- **Probabilidades, Monte Carlo o «escenario más probable»**: serían una
  predicción (28.12).
- **Optimizar, ordenar o recomendar** escenarios, metas o destinos del dinero
  («la mejor opción», «abona primero»): DEC-R17; `AGENTS.md` 8.
- **Extrapolar el historial** (promedios de gasto, tendencias) para la base:
  22.9; es de Estadísticas y sugerencias (DEC-R01-S).
- **Inflación, reajustes automáticos, impuestos, retenciones y primas de ley**
  calculadas por Juntia: solo entran como ajustes escritos.
- **Tasas variables, UVR y tarjetas** en créditos supuestos (28.14).
- **Una cifra de «rentabilidad»** de un inmueble de inversión (bruta, neta o
  después de financiación), y su valorización sugerida (C-11).
- **Inversiones reales**, precios de mercado, cotizaciones o tasas sugeridas
  (`AGENTS.md` 8; DEC-G05).
- **El ingreso compartido** (ADR-j) y un saldo proyectado de Nosotros (C-7).
- **Un «total del hogar»** o una proyección que combine los dos Yo (28.11).
- **El historial real en la gráfica** (la evolución pasada del patrimonio; 37.14
  la dejó para después): la proyección empieza hoy.
- **Escenarios que se vuelven reales** (crear un movimiento, una recurrencia o
  un crédito desde un ajuste), salvo «Registrar como abono real», que ya existe
  en el simulador de la 009 (K-4).
- **Compartir un escenario de Yo** con la pareja o convertirlo a Nosotros.
- **Transferencias entre cuentas** como movimiento (37.9).
- **Notificaciones** push o por correo; IA; modo offline.
- **Cambios** en las métricas de §5.1, Recurrentes, la Distribución mensual,
  Flujo, Metas, Créditos o Patrimonio.

La salida de la pareja no existe en P0 (ADR-003): queda pendiente.

### Key Entities *(conceptuales; la forma la fijan el ADR y el Plan)*

- **Proyección**: no se guarda; se calcula al leer por contexto, horizonte y
  escenario, con el saldo (banda), las deudas, el patrimonio, las metas y los
  avisos (FR-020 a FR-070).
- **Supuestos de la base**: por contexto, con fecha y autor; rige el más reciente
  (FR-068).
- **Marca de pago de un bien**: una recurrencia de gasto con un bien del mismo
  contexto, solo para la proyección (FR-041).
- **Escenario**: nombre, horizonte, contexto, versión y una lista ordenada de
  ajustes (FR-060 a FR-067).
- **Ajuste**: un tipo de la lista cerrada de FR-061, con sus importes, fechas,
  tasa y el elemento al que apunta, si lo hay.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Todos se verifican con datos ficticios (32.2); la revalidación con datos reales
de E va al nivel B (32.3), según la evidencia de K y de P2, y no bloquea la
aceptación.

- **SC-001**: Con los casos sintéticos E1 a E10, con sus variantes, de
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md), el saldo
  proyectado (los dos extremos), las deudas, el patrimonio, «tu parte», los
  saldos de las metas, sus meses estimados, la inversión supuesta, las
  diferencias entre escenarios y los avisos coinciden con lo esperado al peso en
  el 100 % de los casos.
- **SC-002**: Ver la base, crear, editar, comparar y borrar escenarios, y
  guardar supuestos deja exactamente iguales (0 diferencias) Inicio, Actividad,
  Balance, presupuestos, Análisis, la distribución, Recurrentes, Flujo, las
  metas, los créditos, el patrimonio y DEC-G04 (FR-090).
- **SC-003**: En las pruebas con tres cuentas, 0 lecturas de un dato o un
  escenario de Yo por la otra persona o por un tercero, por cualquier vía
  (FR-081), y las lecturas de Nosotros son idénticas byte a byte con y sin lo
  privado de cada uno (E9).
- **SC-004**: 0 cifras proyectadas fuera de la ruta (FR-004); 0 puntos medios de
  un rango (FR-021); 0 cuotas contadas desde dos fuentes (FR-010); 0 aportes que
  bajen el saldo (FR-022); 0 cifras que sumen lo propio con «tu parte» (FR-082).
- **SC-005**: 0 apariciones de los términos prohibidos de FR-101 en el copy
  nuevo, y 0 recomendaciones u órdenes por resultado en la comparación.
- **SC-006**: Una persona responde, sin ayuda y en menos de 3 minutos a 390 px,
  cuánto cambiaría su saldo proyectado con un viaje, en qué mes llegaría una meta
  a su objetivo con un aporte mensual y cuánto debería del crédito al final del
  horizonte.
- **SC-007**: Los dos fundadores recorren US1 a US7 con escenarios ficticios a
  390 y 1440 px y explican, sin ayuda, por qué es una simulación y no una
  predicción, qué supuestos usa, por qué el saldo es una banda y por qué la
  comparación «abonar o invertir» no dice cuál conviene.
- **SC-008**: Un escenario guardado y reabierto con otros datos o en otro mes se
  recalcula con los datos y el «hoy» del momento; 0 resultados guardados
  (FR-064).
- **SC-009**: 0 violaciones graves o críticas de axe en claro y oscuro, sin scroll
  horizontal de la página de 360 a 1440 px, y la alerta de p95 configurada. La
  p95 es **una alerta que no bloquea** la aceptación (34.27.5).

## Assumptions

- COP fija y día en `America/Bogota` (§5.2); «hoy» es la fecha de Bogotá.
- La pareja es de exactamente dos (§15.5); grupos de más de dos, detrás de la
  hoja de ruta (28.4).
- La 011 se acepta antes del PR A de esta spec (28.18, condición 6), con su
  contrato de salida (ADR-024 §9) igual al de hoy; si su PR B lo cambia, el
  gestor revisa el Plan.
- Las funciones de la 009 (`buildSchedule`, `creditBalanceAt`,
  `creditSchedule`, `creditShares`), de la 010 (el patrimonio a una fecha,
  `netWorthShares`, `isSnapshotStale`) y de la 011 (`forecast`,
  `forecastShare`, `tableInstallments`, `b2`, `occurrenceViewerPart`) aceptan
  sus entradas por mes y un crédito o un bien **supuesto** (sin fila en la base);
  si no, el Plan lo resuelve con un adaptador sin cambiar sus contratos o va al
  gestor (Plan R3, R5). `cashFlow` y `cashFlowMonth` de la 011 **no** sirven más
  allá del mes en curso + 12 (lanzan `outOfHorizon`) y no se usan.
- Los fundadores mantienen sus recurrencias, saldos y créditos a mano; la
  proyección solo es tan completa como lo registrado, y lo dice.

## Lo que hace falta para pasar a Plan

1. **Clarify** de las dieciséis preguntas (C-1 a C-16): **hecho** el 13 de
   diciembre de 2026, todas en (a) (decisión 43; «Clarifications»).
2. **ADR-025 · Proyecciones y escenarios** (el ADR-i del análisis, con la parte
   de ADR-g y ADR-h que toca a esta capa, y la ampliación de la política de
   ADR-024 §3 dentro de la ruta), **Propuesto** en este PR; se acepta con el GO
   definitivo de GPT, antes del merge.
3. **Comps** de los patrones nuevos (la proyección, el editor de escenario y la
   comparación) a 390 y 1440 px, en Yo y en Nosotros, aprobados por los
   fundadores antes del PR B. Lista en [plan.md](plan.md), «Comps que se piden».
4. La 011 aceptada (28.18, condición 6).
