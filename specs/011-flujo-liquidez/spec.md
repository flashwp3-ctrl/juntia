# Feature Specification: 011 · Flujo y liquidez

**Feature Branch**: `claude/011-flujo-liquidez-docs` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5)

**Created**: 2026-12-12

**Status**: Draft — Specify, Plan y Tasks en un solo PR documental (decisión 34.27.6; nota de ADR-012 §3.1), **Clarify hecho** el 12 de diciembre de 2026: los fundadores eligieron la opción (a), la recomendada, en las quince preguntas (C-1 a C-15; maestro, decisión 40). ADR-024 quedó **Aceptado** el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`); el merge del PR documental cierra T000. Spec abierta por el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6), en el worktree asignado y en la rama `claude/011-flujo-liquidez-docs`: `speckit_new_target` dio `OK: destino libre … (número 011)`, `create-new-feature.sh --number 11 --short-name flujo-liquidez` creó la plantilla, y `speckit_check` y `speckit_scope` dieron `OK` el 12 de diciembre de 2026. **`/speckit-specify` no se invocó**: la skill no se puede invocar desde un agente (`disable-model-invocation`) y esta spec la escribió a mano la sesión de documentación, por encargo del gestor, con la forma de la 010. Si el gestor quiere la invocación humana de ADR-012, se hace sobre este mismo directorio antes del merge. La revisión adversarial del gestor del mismo día (A1, A2, M1 a M11 y los bajos) está aplicada sin cambiar la decisión 40.

**Input**: Encargo del gestor del 12 de diciembre de 2026, que transmite el pedido de GPT de adelantar en paralelo la documentación de Flujo y liquidez (28.18, condición 3; 34.27.6), a partir de la decisión 28 (28.3, 28.8, 28.9, 28.11, 28.12, 28.16 y «Lo que no cambia»), la 29.4, la 32, la 34 (34.3, 34.6 P-10, 34.27 y 34.28), la 35 (35.1 y 35.7), la 36.3 y la 37 (37.6, 37.9, 37.11 y 37.12), la propuesta de los fundadores (B.7, C.2, C.7, C.9, §3 y §4) y el análisis (§2, §3 fila C-3, §4 fila «P2», §6 ADR-f, ADR-g, ADR-h y ADR-j, §7.1). Resumen:

> Flujo y liquidez. Una capa nueva y opcional, **solo de lectura sobre lo que ya existe**, para responder dos preguntas: **¿qué entra y qué sale cada mes, lo que ya pasó separado de lo que está por venir?** y **¿dónde está nuestro dinero, según qué tan rápido se puede usar?** Junta lo que ya registran Recurrentes (007), la Distribución mensual (008), Créditos (009), Patrimonio (010), Metas y los movimientos reales, sin cambiar ninguna de sus cifras. Quien no usa nada de eso ve Juntia igual que hoy. No es una cifra de dinero «disponible», ni un «te alcanza», ni una proyección de saldos, ni una conexión bancaria.

> **Qué es este documento.** Dice **qué** construye Flujo y liquidez y **por
> qué**. **No decide nada nuevo**: lo decidido se cita, y lo que no lo está se
> marcó `[NEEDS CLARIFICATION]` y Clarify lo resolvió (decisión 40). Jerarquía: maestro (§15 prevalece)
> > ADR > paquete de `docs/design/` y `docs/CONVENTIONS.md` > esta spec
> (`AGENTS.md` §2). La propuesta y el análisis (`docs/propuestas/`) **no son
> autoridad**. En este archivo `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9).
>
> **Desviación de la plantilla, a propósito.** Como en la 003 a la 010, hay más
> de tres `[NEEDS CLARIFICATION]` (quince preguntas): lo no decidido fue a los fundadores
> en lugar de resolverse en la spec. Este bloque toca a la vez lo previsto
> (ADR-017), los créditos (ADR-022), el patrimonio (ADR-023), las metas
> (ADR-010) y la regla más delicada del producto (DEC-R17); cada marca es una
> decisión de producto, no de implementación.
>
> **Proporcionalidad (34.27.5).** Esta spec se escribe para dos personas que
> comparten la app. **Bloquean la aceptación:** la exactitud financiera, la
> privacidad directa, la seguridad esencial, la integridad y la recuperación y
> la calidad visual a 390 y 1440 px. Lo que solo importa para abrir Juntia al
> público está en «Nivel C» y no bloquea.
>
> **Contexto de fase.** MVP-1 declarado (nivel A, 2 de diciembre de 2026).
> Planes (006), Recurrentes y calendario (007), la Distribución mensual (008) y
> Créditos y deudas (009) están aceptadas con salvedades y en producción.
> Cuentas, activos y patrimonio (010) tiene su PR A en producción y su PR B
> (#187) en revisión, y es la spec en implementación. Esta es la sexta spec de la
> hoja de ruta de la 28.3 y la spec en documentación activa (28.18, condición
> 3). Nada se implementa hasta que se mergee su PR documental, se acepte ADR-024
> y esté aceptada la 010 (28.18, condición 6). **Esta spec no habilita nada
> sobre el uso con datos reales**, que rigen la 34.28 y la 36.3: los fundadores
> completan los siete bloques antes de usar Juntia en el día a día. Si hay datos
> reales en producción cuando llegue el PR A, cada migración exige copia previa
> real y el «sí» de un fundador (32.4).
>
> **Sin cifras reales.** El repositorio es público. Todos los importes y fechas
> de los ejemplos son **ficticios** e inventados aquí; ninguno sale de
> `docs/propuestas/`.

### Patrimonio, liquidez y flujo: tres preguntas distintas

Esta spec usa tres palabras que no son sinónimos. Ninguna cifra de una se
presenta como la de otra.

| Palabra | Pregunta | Dónde vive | Qué es |
| --- | --- | --- | --- |
| **Patrimonio** | ¿Cuánto tenemos y cuánto debemos, a la fecha de cada dato? | Patrimonio (010) | Una foto: activos menos deudas, con su fecha |
| **Liquidez** | ¿Qué tan rápido se puede usar lo que tenemos? | «Dónde está el dinero» (esta spec) | Las cuentas agrupadas por la disponibilidad que la persona declaró; **describe**, no dice cuánto se puede gastar (DEC-R17) |
| **Flujo** | ¿Qué entró y qué salió en un mes, y qué falta por confirmar? | «Entra y sale» (esta spec) | Movimientos de un periodo: lo registrado y, aparte, lo previsto |

Un inmueble sobre planos lo muestra bien: su valor pagado está en el
patrimonio; no está en la liquidez, porque no es una cuenta; y sus cuotas
pendientes están en el flujo previsto, mes por mes (FR-018).

### Fuentes que aplica

| Fuente | Qué aporta a Flujo y liquidez |
| --- | --- |
| Maestro §2.3, §2.4 y DEC-R17 (§5.3) | Privacidad por defecto, también en agregados; nunca «disponible», «te alcanza», «puedes pagarlo» ni «es financieramente seguro» sin datos suficientes y una política de inferencia explícita |
| Maestro §5.1 y §15.4 (DEC-G04) | Las métricas existentes no se rebautizan ni cambian; `net_cash_outflow` ya está definida; `total_destinado_neto` nunca es «Total gastado» |
| Maestro §5.2 y ADR-002 | Unidades menores (`bigint`), pesos enteros en COP, mayor residuo con desempate estable, `America/Bogota` |
| Maestro §5.6 (DEC-G01, DEC-G03, DEC-G05) | Una meta no es una cuenta bancaria; una reserva no prueba saldo ni liquidez; un aporte no es un gasto |
| Maestro §7.3 y §7.4 | El ingreso es privado; lo que no es un gasto no se inserta en `transactions`; RLS por dueño o membresía |
| Maestro §15.3 y §15.5 | La navegación no gana destinos; pareja de dos; edición concurrente sin sobrescritura silenciosa |
| Decisión 28.8 | Lo nuevo vive en Plan; avisos solo dentro de la app |
| Decisión 28.9 | Ingreso privado en v1; en Nosotros, «sin ingresos compartidos registrados» no es $0; la transferencia entre la pareja no se representa; ADR-f y ADR-j pendientes |
| Decisión 28.11 | Privado por defecto, sin «total del hogar»; los agregados compartidos solo usan lo compartido |
| Decisión 28.12 | Proyecciones: simulaciones deterministas con supuestos visibles, en la spec siguiente; la 22.9 sigue rigiendo el Análisis |
| Decisión 28.16 | Umbrales de desactualización por tipo, visibles y calibrables |
| Decisión 28, «Lo que no cambia» | La restricción de DEC-R17 es sobre la **disponibilidad financiera o liquidez inferida**; tener cuentas con fecha es un prerrequisito que por sí solo no demuestra liquidez; no afecta al disponible presupuestario ni a «Tu disponible» de una meta |
| Decisión 29.4 y ADR-017 §3 | El total de gastos previstos (b2) no es liquidez; ninguna cifra prevista se combina con una real **dentro de la 007**; ADR-017 §3 (F106-7) deja a Flujo y liquidez decidir, con su propia aprobación |
| Decisiones 32.2, 32.3 y 32.4 | P2 se valida con datos ficticios; su revalidación con datos reales va al nivel B; copia previa a cada migración |
| Decisiones 34.3, 34.6 (P-10) | Los abonos van a «otro» en la distribución; la cobertura del fondo de emergencia llega con Flujo y liquidez |
| Decisiones 34.27, 34.28 y 36.3 | Criterios proporcionales, un PR documental, Nivel C propio; los siete bloques antes del uso diario |
| Decisión 35.2, 37.8; 007 (Q13); 009 FR-002; 010 FR-034 a FR-036 | La cuota inicial a una constructora es una recurrencia de gasto, no un crédito; un compromiso puede tener fecha final o número de cuotas («cuota n de N»); el inmueble sobre planos cuenta por lo pagado y lo que falta pagar no es deuda |
| Decisión 35 (35.1, 35.7) | La cuota es un gasto real completo y ninguna métrica cambió; un abono extraordinario es un evento del crédito, no un gasto; los abonos planeados siguen en «otro» «salvo una decisión futura (por ejemplo, con Flujo y liquidez)» |
| Decisión 37 (37.6, 37.9, 37.11, 37.12) | El vínculo de las metas con las cuentas, ADR-j y los arriendos pasan a esta spec; no hay transferencias como movimiento; la liquidez de cada cuenta es un dato descriptivo, nunca una cifra de «disponible» |
| ADR-010 | El ledger de metas, el gasto con meta y «Tu disponible» de una meta no cambian |
| ADR-011 y `docs/TESTING.md` | Cada invariante en su capa más baja; tope de 6 specs E2E, ocupado |
| ADR-013 | Tablas controladas, escrituras por funciones, idempotencia, auditoría |
| ADR-016, ADR-017 y ADR-018 | Instancias previstas, sus estados y sus importes (fijo, rango, desconocido); certeza de los ingresos; aportes programados siempre privados de quien aporta |
| ADR-021 | La Distribución mensual, su base declarada y su lista cerrada de destinos no cambian sin enmienda |
| ADR-022 §10 | El calendario de cuotas de cada crédito sale de su motor (`creditSchedule`), sin recalcularlo; un crédito puede tener una recurrencia de su cuota vinculada (009, FR-052) |
| ADR-023 §8 | El saldo vigente de cada cuenta con su fecha, su tipo, su disponibilidad y su vencimiento; la política de inferencia de DEC-R17 es de esta spec |

## Clarifications

### Session 2026-12-12 · Clarify

La sesión de la spec preparó quince preguntas cerradas, una por marca, con una
opción recomendada (a) y su razón ([clarify-preguntas.md](clarify-preguntas.md),
que queda como registro, con las demás opciones), y el gestor las llevó a los
fundadores. Respondieron el 12 de diciembre de 2026, y el gestor transmitió su
texto a esta sesión. `/speckit-clarify` no se invocó: las respuestas se
registran aquí a mano, como en la 007 a la 010. Respuesta literal de Alejandro,
en nombre de los dos, para las quince:

> «Sí, todas (a)»

Es decir, **C-1 a C-15, todas en la opción (a)**. El maestro las registra como
la **decisión 40** (40.1 a 40.15, en el mismo orden: C-*n* es la 40.*n*); donde
esta spec cita una C-*n*, la autoridad es la 40.*n*.

| # | Marca | Opción (a) elegida | Lo que queda |
| --- | --- | --- | --- |
| C-1 | FR-010 · ¿Qué es el flujo de cada contexto? | Lo que entra y sale **de cada contexto por separado**: en Yo, lo privado; en Nosotros, lo compartido. Las liquidaciones entre los dos no son entradas ni salidas de ninguno | FR-010 a FR-012 |
| C-2 | FR-072 · ¿Cómo se ve lo de Nosotros en Yo? | «Tu parte de lo de Nosotros», **aparte y sin sumarla**, como en Créditos y Patrimonio | FR-072, FR-073 |
| C-3 | FR-013 · ¿Qué entra en lo previsto? | Las instancias de Recurrentes sin resolver (gastos, ingresos fijos y estimados; condicionales y desconocidos aparte), las cuotas de la tabla de un crédito sin recurrencia vinculada y, aparte, los aportes programados | FR-013 a FR-017 |
| C-4 | FR-020 · ¿Se combinan lo previsto y lo real? | **No**: lado a lado, sin sumarlos, restarlos ni compararlos en una sola cifra | FR-020, FR-022 |
| C-5 | FR-021 · ¿Se muestra la diferencia entre lo que entra y lo que sale? | **Solo en lo real**, descrita («entró $X más de lo que salió»), nunca en lo previsto | FR-021 |
| C-6 | FR-030 · ¿Cómo entran las cuotas y los abonos de los créditos? | La cuota, de la recurrencia vinculada si la hay y, si no, de la tabla, rotulada, **nunca las dos**; un abono real es una salida aparte que no es gasto | FR-030 a FR-033 |
| C-7 | FR-024 · ¿Qué meses se pueden ver? | Los pasados (solo lo real), el en curso y los 12 siguientes (solo lo previsto), mes por mes, **sin saldo acumulado** | FR-023, FR-024 |
| C-8 | FR-040 · ¿Cómo se muestra dónde está el dinero? | Las cuentas de la 010 agrupadas por disponibilidad, con una suma por grupo rotulada «saldos declarados» y su fecha más antigua; **nunca** «disponible» ni restada de nada | FR-040 a FR-042 |
| C-9 | FR-050 · ¿Una meta se puede vincular a la cuenta donde está su dinero? | Sí, **informativo** y del mismo contexto: la cuenta dice cuánto de su saldo está apartado para metas; nunca calcula un «libre» | FR-050 a FR-053 |
| C-10 | FR-060 · ¿Se calcula la cobertura del fondo de emergencia? | Sí, **teórica**: el saldo de las metas de emergencia entre un gasto esencial mensual que la persona declara, en meses con un decimal, con sus supuestos a la vista | FR-060 a FR-064 |
| C-11 | FR-080 · ¿Entran el ingreso compartido y los arriendos? | **No**: el ingreso sigue privado (§7.3); un arriendo de algo de los dos lo registra quien lo recibe; ADR-j no se escribe en v1 | FR-080 |
| C-12 | FR-081 · ¿Se calcula el flujo o la rentabilidad de un inmueble de inversión? | **No en v1**: pasa a Proyecciones y escenarios | FR-081 |
| C-13 | FR-043 · ¿Qué pasa con los datos viejos y cuándo se vence el gasto esencial? | Los viejos suman con su fecha y se cuentan en cada grupo, como en Patrimonio; el gasto esencial declarado se desactualiza a los 90 días | FR-043, FR-064 |
| C-14 | FR-003 · ¿Dónde vive y cómo se llama? | «Flujo», ruta hija de Plan (`/plan/flujo`), con dos secciones: «Entra y sale» y «Dónde está el dinero»; Inicio no cambia; los nombres se confirman con los comps | FR-003, FR-004 |
| C-15 | FR-018 · ¿Se muestra lo que falta de un compromiso con fin? | Sí, **una línea por compromiso** (como la cuota inicial a la constructora): las cuotas por confirmar hasta la última, su suma (fijo y rango por separado) y la fecha de la última; **sin total** de todos los compromisos y sin restarlo de nada | FR-018 |

**Pendientes de los bloques anteriores que llegan a esta spec**, y dónde se
tratan (ninguno se reabre):

| Pendiente | Origen | Aquí |
| --- | --- | --- |
| La política de inferencia de DEC-R17 | ADR-023 §8; 37.12 | ADR-024 §3; C-4, C-5, C-8 |
| El vínculo de las metas con las cuentas | 37.6 | C-9 |
| La cobertura del fondo de emergencia | 34.6 (P-10) | C-10 |
| El ingreso compartido (ADR-j) y los arriendos | 28.9; 37.11 | C-11 |
| El flujo y la rentabilidad de los inmuebles de inversión | 37.11; propuesta C.7 | C-12 |
| Los abonos planeados en la distribución | 35.7 («salvo una decisión futura») | Siguen en «otro»; esta spec no los cambia (FR-033) |
| El capital de la cuota como consumo | 28.10; 37.10 | No cambia (FR-085); fuera de alcance |
| Las transferencias entre cuentas | 28.9; 37.9 | Siguen sin existir (FR-082) |
| Lo que falta de un compromiso con fin (constructora) | 007 Q13 («para una spec posterior»); propuesta A.5 | FR-018; C-15 |
| Saldo futuro, déficit, escenarios, deuda a la entrega de un inmueble | 28.12; propuesta D y §3 (preguntas 6, 11 y 12) | Proyecciones; contrato de salida |

**Comprobaciones tras Clarify** (sin decisión nueva):

- **Ningún peso contado dos veces (FR-088).** Lo previsto y lo real no se suman
  (C-4); una cuota sale de una sola fuente (C-6); los aportes no son salidas; una
  meta vinculada a una cuenta no suma nada (C-9).
- **Ninguna métrica cambia (FR-085).** No hace falta un ADR de métricas ni ADR-j
  (C-11); §5.1, DEC-G04, §7.3, ADR-010, ADR-021, ADR-022 y ADR-023 no se
  enmiendan. ADR-017 §3 se **amplía** solo dentro de esta spec, como él mismo
  prevé (F106-7), con ADR-024.
- **Sin cifra de «disponible» (C-4, C-5, C-8).** La política de inferencia de
  DEC-R17 que fija ADR-024 es «describir, no inferir»: ninguna cifra resta lo
  previsto de un saldo, ni suma lo que vendrá a lo que hay.

**Efecto documental:** ADR-024 · Flujo y liquidez, ajustado a estas respuestas y
**Aceptado** el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`), en este PR y antes del merge.

### Lo que ya está decidido y esta spec no reabre

- Privado por defecto y sin «total del hogar» (28.11); el ingreso es privado en v1 (28.9; §7.3), y la transferencia entre la pareja no se representa (28.9).
- Ninguna cifra de dinero «disponible» sin la política de inferencia de DEC-R17 (28, «Lo que no cambia»); esta spec escribe esa política (ADR-024) y no la usa para afirmar disponibilidad.
- El total de gastos previstos de Recurrentes, con su forma b2 y su rótulo (29.4; ADR-017 §4), y que no es liquidez.
- La cuota es un gasto real completo y ninguna métrica cambia por un crédito (28.10, 35.1); el capital de la cuota no sale del consumo (37.10).
- Los abonos planeados siguen en «otro» en la Distribución mensual (35.7); esta spec no la cambia (ADR-021).
- El saldo de una cuenta es una foto declarada; no hay transferencias como movimiento (37.1, 37.9); la disponibilidad de cada cuenta es un dato de la 010 (37.12).
- Las metas no se suman al patrimonio (37.6); un aporte no es un gasto (DEC-G04).
- Las proyecciones con supuestos son de la spec siguiente (28.12).
- La validación con datos ficticios y la revalidación con datos reales en el nivel B (32.2, 32.3).
- Método de la 34.27.6 y tope E2E (28.13).

## User Scenarios & Testing *(mandatory)*

Personas ficticias: **Ana** y **Beto**, pareja; Ana entró primero a la pareja.
Todos los importes son ficticios y salen de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).

### User Story 1 - Ver qué entró y qué salió este mes (Priority: P1)

Ana abre Flujo en diciembre y ve lo que ya entró y salió de su Yo este mes, y,
aparte, lo que todavía está por confirmar.

**Why this priority**: Es la primera pregunta de la propuesta («¿cuánto gasto
realmente cada mes?», «¿cuánto representan mis obligaciones?», §3) y la entrada
de todo lo demás.

**Independent Test**: Con el caso F1, comprobar que lo que ya pasó y lo que está
por confirmar coinciden al peso con lo esperado y que ninguna cifra los suma.

**Acceptance Scenarios**:

1. **Given** Ana no tiene ingresos, gastos, recurrencias ni créditos, **When**
   abre Flujo, **Then** ve un estado vacío que explica para qué sirve, sin cifras
   ni «$0» (DEC-R01).
2. **Given** el caso F1, **When** Ana mira «Entra y sale» de diciembre, **Then**
   ve, en lo que ya pasó, «Entró $6.550.000» y «Salió $1.084.477» y, aparte, en
   lo que está por confirmar, entradas fijas de $3.100.000, estimadas de $800.000
   a $1.200.000 y un ingreso condicional sin sumar, y salidas fijas de $1.570.000
   y estimadas de $180.000 a $240.000 (FR-013, FR-014; C-3, C-4).
3. **Given** el caso F1, **When** Ana mira lo que ya pasó, **Then** lee «En lo
   tuyo (sin tu parte de Nosotros): entraron $5.465.523 más de lo que salió»,
   descrito y en tono neutro, y en lo que está por confirmar no hay ninguna resta
   (FR-021; C-5). Con un abono de $1.000.000 a su crédito (caso F1b), el abono
   aparece en su fila y «salió» y la diferencia no cambian (FR-032).
4. **Given** un aporte de $500.000 a su meta Viaje, **When** Ana mira el mes,
   **Then** lo ve en «Apartado para metas», que no es una salida ni se resta de
   nada (FR-016).
5. **Given** el flujo del mes, **When** Ana mira Inicio, Actividad, Balance,
   presupuestos, Análisis, la distribución, sus metas, sus créditos o su
   patrimonio, **Then** ninguna cifra cambió (FR-085).

---

### User Story 2 - Ver lo que viene en los próximos meses (Priority: P1)

Ana mira enero y febrero para ver qué ingresos y compromisos ya tiene previstos.

**Why this priority**: Es la mitad «prevista» de la pregunta (propuesta B.7) y
lo que hace útil la capa antes de Proyecciones.

**Independent Test**: Con el caso F4, enero muestra solo lo previsto, mes por
mes, sin saldo acumulado.

**Acceptance Scenarios**:

1. **Given** el caso F4, **When** Ana abre enero, **Then** ve entradas fijas
   previstas de $6.200.000, salidas fijas de $270.000 y estimadas de $180.000 a
   $240.000, y, en su propia línea, la cuota de $277.777 «según la tabla del
   crédito», sin sumarse a las salidas fijas; y un aporte programado de $300.000
   aparte (FR-013 a FR-017, FR-030).
2. **Given** cualquier mes futuro, **When** Ana lo mira, **Then** no hay una
   cifra que sume meses, ni un saldo que arrastre lo de un mes al siguiente, ni
   «margen», «excedente» o «sobrante» (FR-021, FR-024; C-5, C-7). La única
   excepción es la línea de lo que falta de un compromiso con fin, que suma las
   cuotas de ese compromiso hasta la última aunque pase de 12 meses (FR-018;
   C-15; caso F11).
3. **Given** el mes en curso + 13, **When** Ana intenta avanzar, **Then** no
   puede: el horizonte es de 12 meses (C-7).
4. **Given** noviembre, ya pasado (caso F5), **When** Ana lo abre, **Then** ve
   solo lo real y una nota con el número de instancias que siguen por confirmar,
   que lleva a Recurrentes (FR-023).

---

### User Story 3 - Ver dónde está el dinero (Priority: P1)

Ana ve sus cuentas agrupadas según qué tan rápido puede usar el dinero, con la
fecha de cada saldo.

**Why this priority**: Es la segunda pregunta de la spec («¿cuánto dinero tengo
efectivamente disponible?», propuesta §3, pregunta 3), respondida sin afirmar
disponibilidad (DEC-R17; C-8).

**Independent Test**: Con el caso F6, cada grupo suma al peso lo esperado, dice
su fecha más antigua y cuántos datos viejos tiene, y ninguna cifra resta los
compromisos.

**Acceptance Scenarios**:

1. **Given** Ana sin cuentas en Patrimonio, **When** abre «Dónde está el
   dinero», **Then** ve un estado vacío que la lleva a Patrimonio, sin cifras.
2. **Given** el caso F6, **When** Ana lo mira, **Then** ve «A la vista»
   $5.830.000 (saldos declarados, el más antiguo del 5 de noviembre, 1
   desactualizado), «Con vencimiento» $8.000.000 (vence el 15 de enero de 2027),
   «De difícil disponibilidad» $15.300.000 y «Sin indicar» $1.150.000; la cuenta
   «sin saldo» aparece y no suma (FR-040 a FR-043; C-8).
3. **Given** el mes en curso tiene compromisos por confirmar, **When** Ana mira
   los grupos, **Then** ningún grupo les resta nada ni dice «disponible», «libre»
   o «te alcanza» (FR-042, FR-090).
4. **Given** un CDT que vence dentro del horizonte, **When** Ana mira ese mes en
   «Entra y sale», **Then** el vencimiento aparece como un aviso con su fecha, sin
   importe en las entradas: no es un ingreso (FR-044).

---

### User Story 4 - Metas y cuentas (Priority: P2)

Ana vincula sus metas Viaje y Fondo de emergencia a su cuenta de ahorros.

**Why this priority**: Responde «¿cuánto tengo reservado?» (propuesta §3,
pregunta 4; C.2) con lo que la 010 dejó para esta spec (37.6).

**Independent Test**: Con el caso F7, la cuenta muestra lo apartado sin calcular
lo que queda libre, y avisa en tono neutro si lo apartado pasa del saldo.

**Acceptance Scenarios**:

1. **Given** Viaje ($2.000.000) vinculada a Ahorros ($3.250.000) (FR-050, C-9),
   **When** Ana mira la cuenta, **Then** lee «Apartado para metas: $2.000.000»,
   y ninguna cifra dice cuánto queda libre.
2. **Given** además Fondo de emergencia ($2.600.000) vinculada a la misma
   cuenta, **When** Ana la mira, **Then** lee en tono neutro que lo apartado
   ($4.600.000) pasa del saldo declarado ($3.250.000), sin rojo ni culpa
   (FR-052).
3. **Given** una meta privada de Ana, **When** intenta vincularla a una cuenta
   de Nosotros, **Then** no se ofrece y la base lo rechaza (FR-051).
4. **Given** el vínculo, **When** Ana mira su patrimonio, sus metas o
   `total_destinado_neto`, **Then** nada cambió (FR-053).

---

### User Story 5 - El fondo de emergencia (Priority: P2)

Ana declara su gasto esencial mensual y ve para cuántos meses alcanzaría,
en teoría, lo apartado en su meta de emergencia.

**Why this priority**: La 34.6 (P-10) dejó la cobertura para esta spec; es la
pregunta 7 de la propuesta (§3) y C.9.

**Independent Test**: Con el caso F8, la cobertura sale al decimal truncado y
lleva sus supuestos.

**Acceptance Scenarios**:

1. **Given** una meta de emergencia de $2.600.000 y un gasto esencial declarado
   de $1.950.000 (FR-060, C-10), **When** Ana mira la cobertura, **Then** lee
   «1,3 meses (teórica)», con los dos supuestos a la vista.
2. **Given** que no declaró su gasto esencial, **When** mira la cobertura,
   **Then** no hay cifra: hay una invitación a declararlo (FR-061).
3. **Given** la meta vinculada a una cuenta con saldo viejo (FR-062), **When**
   Ana mira la cobertura, **Then** se marca, sin cambiar el cálculo.
4. **Given** cualquier cobertura, **When** Ana la lee, **Then** nunca dice
   «estás cubierta», «es seguro» ni «te alcanza» (FR-090).

---

### User Story 6 - Lo de Nosotros (Priority: P2)

Ana y Beto ven el flujo de lo compartido en Nosotros, y cada uno su parte en Yo.

**Why this priority**: Es el caso principal de los fundadores y toca la
privacidad; su forma depende de C-1 y C-2.

**Independent Test**: Con los casos F2, F3 y F9, Nosotros usa solo lo
compartido, «tu parte» suma exactamente lo de Nosotros entre los dos, y nada de
Yo llega a Nosotros.

**Acceptance Scenarios**:

1. **Given** el caso F2, **When** Beto mira Nosotros en diciembre, **Then** ve
   salidas reales de $3.968.359 en gastos compartidos y, aparte, $4.000.000 en
   abonos a créditos; en entradas, «sin ingresos compartidos registrados», nunca
   $0 (28.9; FR-011, FR-032).
2. **Given** el caso F2, **When** Ana mira su Yo, **Then** ve, en un bloque
   aparte, «tu parte de lo de Nosotros»: $1.999.180 ya pasado y, por confirmar,
   $175.000 fijos y de $70.000 a $95.001 estimados, sin sumarlos a lo suyo
   (FR-072; C-2).
3. **Given** las recurrencias, ingresos, metas y cuentas privadas de Ana, **When**
   Beto mira Nosotros, **Then** no hay ninguna pista de ellos: ni en totales,
   recuentos, errores, avisos ni exportación (FR-070; F9).
4. **Given** la cuota de la vivienda con su recurrencia vinculada, **When**
   cualquiera mira enero, **Then** la cuota aparece una sola vez, desde la
   recurrencia, y no otra vez desde la tabla (FR-030; F3).

---

### User Story 7 - Uso a 390 y a 1440 px (Priority: P2)

Ana usa Flujo en el teléfono y Beto en el escritorio.

**Why this priority**: La calidad visual a 390 y 1440 px bloquea la aceptación
(34.27.5).

**Independent Test**: Recorrer US1 a US6 en los dos anchos, en claro y oscuro,
con teclado y lector de pantalla.

**Acceptance Scenarios**:

1. **Given** 390 px, **When** Ana recorre el mes, **Then** se lee sin scroll
   horizontal de la página, y lo que ya pasó y lo que está por confirmar se
   distinguen sin depender del color (FR-101).
2. **Given** 1440 px, **When** Beto abre Flujo, **Then** ve una composición de
   escritorio, no el móvil estirado.
3. **Given** movimiento reducido, **When** Ana cambia de mes, **Then** todo
   funciona sin animaciones expresivas.

### Edge Cases

- **Sin nada en un lado**: sin ingresos registrados, «Entró» dice «ninguno
  registrado», no $0; lo mismo para las salidas y para lo previsto (DEC-R01). Sin
  nada en los dos lados ni en lo previsto, el mes muestra su estado vacío.
- **Nosotros nunca tiene entradas** con C-11 (a): dice «sin ingresos compartidos
  registrados», nunca $0, y por eso tampoco muestra la diferencia de C-5 (28.9).
- **Instancia omitida o cancelada**: no cuenta en lo previsto (ADR-016). Una
  confirmada cuenta solo en lo real, por el movimiento creado, con su fecha
  efectiva.
- **Instancia por confirmar de un mes pasado**: no pasa al mes en curso; su mes
  la cuenta en la nota de FR-023 (por fecha prevista, como el total de ADR-017
  §4).
- **Ingreso condicional o de importe desconocido**: se lista con su condición o
  como «importe desconocido», nunca suma y nunca es $0 (ADR-017 §2; C-3).
- **Rango**: se muestra con sus dos extremos y suma extremo con extremo, nunca
  por su punto medio (ADR-017 §2).
- **Cuota de la tabla que ya venció este mes** en un crédito sin recurrencia: no
  aparece como prevista (ya no está por venir) ni como real (lo real es lo
  anotado); el crédito sugiere vincular su recurrencia (FR-031).
- **Crédito con recurrencia vinculada pausada, terminada o de otro importe**:
  manda la recurrencia, como dice; la diferencia con la tabla se indica en el
  crédito (009, K-2), no aquí.
- **Crédito pagado o archivado**: no aporta cuotas de la tabla; si tiene una
  recurrencia vinculada activa, sus instancias siguen con el aviso `paidRule`
  (FR-034). Un abono real registrado antes de pagarlo sigue en su mes.
- **Recurrencia no vinculada con la misma cuota que la tabla** (creada aparte, o
  desvinculada y activa): las dos aparecen, en líneas distintas que ninguna
  cifra suma, con el aviso de posible doble registro (FR-030; F3b).
- **Movimiento con fecha futura** en el mes en curso: se lista aparte,
  «registrado con fecha futura», sin sumarse (FR-011; F1c).
- **Cuota inicial a la constructora sin recurrencia**: no aparece en lo
  previsto ni en ningún lado (FR-018); Flujo no la infiere del inmueble sobre
  planos ni de su precio final, y no hay vínculo entre el inmueble y la
  recurrencia.
- **Compromiso con fin cuyo importe cambia** (una versión nueva de la
  recurrencia, por ejemplo un reajuste de la constructora): cada cuota usa el
  importe de su versión, en el mes y en lo que falta (C-15; F11b).
- **Instancia con versión fijada** (ADR-016 §2; por ejemplo, una omisión
  deshecha): conserva el importe, el reparto y la condición de su versión
  fijada aunque la regla tenga una versión más nueva con otro reparto (F2b).
- **Compromiso con fin terminado**: no aporta cuotas previstas; «terminado» no
  prueba que se haya pagado (007, Q13).
- **Gasto con meta**: el gasto cuenta una vez en lo que salió; el uso de la meta
  no es una entrada ni otra salida (DEC-G04).
- **Retiro de una meta**: se muestra como «retirado de metas», aparte; no es una
  entrada ni un ingreso (DEC-G04, `retiro_de_metas`).
- **Liquidación entre los dos**: no es una entrada ni una salida de ningún
  contexto con C-1 (a); sigue en Balance (§5.1).
- **Gasto compartido sin reparto en su versión prevista** (por importe con
  partes): «tu parte» usa las partes de la versión; con porcentajes, el mayor
  residuo extremo por extremo.
- **Cuenta «sin saldo»** (sin ninguna foto): aparece en su grupo y no suma; un 0
  escrito sí suma $0 (FR-041).
- **Cuenta de difícil disponibilidad o «sin indicar»**: está en su grupo; nunca
  se reclasifica sola.
- **Lo apartado pasa del saldo de la cuenta**: aviso neutro, sin rojo ni culpa,
  y sin cifra de «faltante» (FR-052).
- **Meta lograda o archivada vinculada**: el vínculo se conserva y se marca; su
  saldo sigue contando como apartado mientras lo tenga (DEC-G05).
- **Cuenta archivada con metas vinculadas**: el vínculo se conserva en el
  historial y deja de mostrarse.
- **Gasto esencial no declarado o de $0**: sin cobertura; con $0 no se divide y
  se pide declarar un importe mayor que cero (FR-061).
- **Varias metas de emergencia**: sus saldos se suman en la cobertura del
  contexto (FR-060; F8b).
- **Sin pareja activa**: no hay Nosotros que mostrar; la salida de la pareja no
  existe en P0 (ADR-003) y queda pendiente.
- **Muchos movimientos**: la pantalla se lee igual con uno que con cien; la
  lectura pagina lo que lista, nunca lo que suma.

## Requirements *(mandatory)*

### Functional Requirements

#### Existencia y alcance (propuesta §4)

- **FR-001**: Flujo es opcional y **solo lee**: no crea ingresos, gastos,
  aportes, instancias ni eventos de crédito. Sin datos, ninguna pantalla
  existente cambia y Flujo muestra un estado vacío sin cifras (DEC-R01).
- **FR-002**: Tiene dos partes: **«Entra y sale»** (el flujo de un mes, B.7) y
  **«Dónde está el dinero»** (la disponibilidad declarada, C.2, con las metas
  apartadas y el fondo de emergencia, C.9).
- **FR-003**: Vive en **«Flujo»**, ruta hija de Plan (`/plan/flujo`), con esas
  dos secciones. La navegación no gana destinos (§15.3) e Inicio no cambia
  (C-14; decisión 40.14).
- **FR-004**: Los nombres visibles se confirman con los comps y entran en
  `docs/GLOSSARY.md` en el PR B, como la 28.7.
- **FR-005**: Los avisos son solo dentro de la app (28.8): sin notificaciones.

#### El flujo del mes

- **FR-010**: El flujo de un mes es **lo que entra y lo que sale de cada
  contexto por separado** (C-1; decisión 40.1):
  - **En Yo**: entra lo que la persona registra como ingreso; sale lo que paga
    en gastos **privados**.
  - **En Nosotros**: sale lo que se registra en gastos **compartidos**; no hay
    entradas mientras el ingreso sea privado (FR-080).
  - Los **abonos** a los créditos del contexto van en su **propia fila**,
    «abonos a créditos»: no son gasto (C-6) y **no entran en «salió»** (FR-032).
  - Las **liquidaciones** entre los dos no son entradas ni salidas de ningún
    contexto: son compensaciones, y siguen en Balance (§5.1).
- **FR-011**: Lo real de un mes sale de los movimientos registrados con fecha en
  ese mes, en `America/Bogota` (`transaction_date` de los movimientos,
  `entry_date` de los aportes y retiros de metas, `effective_date` de los
  eventos de crédito), activos y no anulados: en Yo, los ingresos y los gastos
  privados de la persona; en Nosotros, los gastos de la pareja por su importe
  completo (`group_total`); los abonos reales, de los eventos de abono de los
  créditos (FR-032).
  - **En el mes en curso, lo real cuenta hasta hoy, incluido.** Un **movimiento**
    (ingreso o gasto) registrado con una fecha posterior a hoy, que la 002 permite
    (Q13), se lista aparte, «registrado con fecha futura», **sin sumarse** a
    nada. En un mes futuro, los movimientos registrados con fecha de ese mes se
    listan igual, aparte y sin sumar, junto a lo previsto (caso F1c). Los
    **abonos** y los **aportes y retiros** de metas no pueden tener fecha futura
    (009 FR-031; la base de Metas los rechaza, JT208): no hay nada de ellos que
    listar así. Un abono planeado sigue en «otro» de la Distribución (FR-033).
- **FR-012**: El flujo **no es** una métrica nueva de §5.1 ni sustituye ninguna:
  no es `net_cash_outflow`, `gasto_consumo`, `group_total` ni
  `total_destinado_neto`, y no se rotula como ellas (FR-085).
- **FR-013**: Lo previsto de un mes (C-3; decisión 40.3) son:
  - las **instancias de Recurrentes sin resolver** (previstas y por confirmar)
    con fecha prevista en el mes, del contexto: gastos (privados en Yo,
    compartidos en Nosotros) e ingresos (solo en Yo);
  - en **su propia línea**, las **cuotas de la tabla** de los créditos del
    contexto **sin recurrencia vinculada** que vencen **hoy o después**
    (FR-030, FR-031);
  - **aparte**, los **aportes programados** (ADR-018) de la persona en Yo.
  Las omitidas, canceladas y confirmadas no cuentan como previstas (ADR-016).
- **FR-014**: Los importes previstos de las instancias de Recurrentes se suman
  **con la forma b2** del total de Recurrentes (29.4; ADR-017 §4): los fijos por
  un lado y los estimados (rangos) por otro, extremo con extremo. Nunca se suma
  el punto medio de un rango. **Las cuotas de la tabla no entran en esos
  totales**: tienen su línea y su propia suma (FR-030).
- **FR-015**: Los **ingresos condicionales** (con su condición) y los de
  **importe desconocido** se listan aparte y **nunca suman**: no forman parte de
  lo previsto que se muestra como total (propuesta D.3; ADR-017 §2). El texto
  de la condición sale de la **versión exacta** de la instancia (`rule_id` y
  `version_no`), con la misma privacidad que la regla privada: solo lo lee su
  dueña.
- **FR-016**: Los **aportes a metas** no son salidas (DEC-G04; «el ahorro no es
  gasto»). Se muestran aparte: en lo real, «apartado para metas» (aportes del
  mes) y «retirado de metas» (retiros del mes), cada uno por su lado, **sin los
  movimientos anulados ni los usos de la meta** (un uso es parte de un gasto con
  meta, que ya cuenta una vez en lo que salió); en lo previsto, los aportes
  programados. En Yo, los de las metas privadas; en Nosotros, los aportes
  **confirmados** a las metas compartidas, con su autor; en «tu parte», los
  propios a metas compartidas, confirmados y programados (FR-072). Un aporte
  programado a una meta compartida **no** aparece en Nosotros mientras no se
  confirme: es privado de quien aporta (ADR-018; 007 Q12). Ninguno entra ni
  sale, y no se rotulan como la métrica `aporte_a_metas` ni la sustituyen.
- **FR-017**: Lo previsto se calcula con la misma proyección autorizada que usa
  Recurrentes (ADR-016 §7.6; ADR-017 §6): cada contexto ve solo lo que su
  contexto autoriza. Los aportes programados, siempre privados de quien aporta,
  nunca aparecen en Nosotros (ADR-018).
- **FR-018**: Los **compromisos con fin** son las recurrencias de gasto con fecha
  final o número de cuotas (007, Q13; propuesta A.5). El caso principal es la
  cuota inicial de un inmueble sobre planos, que **ya está decidida**: es una
  recurrencia de gasto (35.2; 009 FR-002), cada cuota pagada es un gasto real o
  un gasto con meta (28.10; 010 FR-035), y lo que falta pagarle a la constructora
  **no es una deuda** (010 FR-036). En Flujo:
  - cada cuota pendiente aparece, **mes por mes**, en lo previsto de su mes
    (FR-013), como cualquier instancia, con «cuota n de N»;
  - una cuota pagada aparece en lo real de su mes, como el gasto que es, con
    «cuota n de N» cuando el movimiento está vinculado a su instancia (el
    vínculo que ya devuelve la lectura de Recurrentes, ADR-016);
  - si no se registró la recurrencia, la cuota **no aparece en ningún lado**:
    Flujo no la deduce del inmueble ni de su precio final (010 FR-034);
  - lo que falta pagar **nunca** se resta del patrimonio, de un grupo de
    disponibilidad ni de la cobertura (FR-042).

  Además se muestra **lo que falta de cada compromiso hasta su fin**
  (C-15; decisión 40.15): una línea por compromiso, rotulada «desde este mes»,
  con las cuotas sin resolver desde el mes en curso hasta la última, su suma con
  la forma b2 (FR-014) y la fecha de la última; las cuotas de **meses pasados**
  que siguen sin resolver se listan aparte, sin sumarse a la línea. **No hay un
  total de todos los compromisos.** No generan línea: las recurrencias
  vinculadas a un crédito (su saldo ya está en Créditos), las de frecuencia
  única (`once`) ni las que no tienen fecha final ni número de cuotas. Esta
  línea es la **única cifra de Flujo que puede abarcar más de 12 meses**: no es
  un mes ni un saldo acumulado (FR-024; caso F11). **Las cuotas y la última
  salen de la proyección de la 007**, con sus límites efectivos (versiones,
  pausas, omisiones, número de cuotas, fecha final y fin a mano): Flujo no
  calcula por su cuenta cuál es la última cuota ni su fecha.

#### Lo previsto y lo real

- **FR-020**: Lo previsto y lo real se muestran **lado a lado y nunca se
  combinan**: ni suma, ni resta, ni diferencia, ni porcentaje, ni barra de
  avance entre los dos (C-4; decisión 40.4). Es la ampliación acotada de
  ADR-017 §3 que fija ADR-024: dentro de Flujo pueden convivir en la misma
  pantalla, y siguen sin mezclarse en una cifra.
- **FR-021**: La **diferencia entre lo que entra y lo que sale** se muestra
  **solo en lo real**: es lo que entró menos los **gastos** registrados del mes;
  los abonos y lo apartado para metas no la cambian, porque van en sus filas
  (FR-016, FR-032). Se describe en tono neutro y **con su alcance**: en Yo,
  «En lo tuyo (sin tu parte de Nosotros): entraron $X más de lo que salió» (o
  «salió $X más de lo que entró»). Solo aparece si los dos lados tienen algo
  registrado (C-5; decisión 40.5). **Nunca** en lo previsto: ni «margen»,
  «excedente», «sobrante», «capacidad de pago» ni «disponible» (29.4; DEC-R17).
- **FR-022**: En el **mes en curso**, «ya pasó» (lo real hasta hoy) y «por
  confirmar» (lo previsto que queda) son dos bloques; no existe un «cierre
  estimado del mes» que los sume.
- **FR-023**: Un **mes pasado** muestra solo lo real, con una nota del número de
  instancias de ese mes que siguen por confirmar y un enlace a Recurrentes, sin
  sus importes.
- **FR-024**: Se pueden ver los meses pasados, el en curso y **los 12 meses
  siguientes** (el mismo horizonte que la distribución, 34.23), **mes por mes**
  (C-7; decisión 40.7). No hay cifra que sume meses ni saldo que pase de un mes
  al siguiente: eso es una proyección, de la spec siguiente (28.12). **La única
  excepción** es la línea de lo que falta de un compromiso con fin (FR-018;
  40.15), que suma las cuotas de un solo compromiso hasta su última, aunque pase
  de 12 meses.

#### Créditos en el flujo (ADR-022 §10; 009)

- **FR-030**: La cuota de un crédito entra en lo previsto **desde una sola
  fuente** (C-6; decisión 40.6):
  - con una **recurrencia vinculada** (009, FR-052), solo por sus instancias,
    como cualquier gasto previsto;
  - sin ella, por las **cuotas de la tabla** (`creditSchedule`, ADR-022 §10), con
    su importe total **tal como lo da el motor de Créditos**: `payment` (capital
    más interés) más `insurance` (el seguro de esa fila) de cada fila de
    `creditSchedule`, como el detalle del crédito de la 009; no se suma otro
    seguro ni se recalcula nada. Va en **su propia línea**,
    rotulada «según la tabla del crédito», con su propia suma y **sin un total
    combinado** con las instancias de Recurrentes (FR-014).
  **Nunca las dos para el mismo crédito.** Esta spec no recalcula ni cambia
  ningún crédito.
  - **Posible doble registro:** si en el contexto hay una recurrencia de gasto
    **no vinculada** a ningún crédito, activa, con el mismo importe que la cuota
    de la tabla y el mismo día del mes, la línea de la tabla lleva un **aviso
    neutro** de posible doble registro, sin bloquear ni descontar nada, como
    `possibleDoubleCount` de la 010. Pasa, por ejemplo, con una recurrencia
    «Cuota carro» creada aparte, o con una recurrencia que se desvinculó y
    sigue activa (caso F3b). Como las dos fuentes están en líneas distintas,
    ninguna suma las cuenta juntas.
- **FR-031**: Una cuota de la tabla cuenta como prevista si **vence hoy o
  después**, como las instancias de Recurrentes. Es la lectura de «después de
  hoy» en C-3 y en la 40.3: «que todavía no ha vencido»; la cuota que vence hoy
  sigue por confirmar hasta que termina el día. Es una precisión, no cambia la
  decisión. Las que vencieron antes de hoy
  no aparecen como previstas ni como reales: lo real es lo anotado. El crédito
  sin recurrencia muestra la sugerencia de vincularla.
- **FR-032**: Un **abono extraordinario** registrado (evento de abono, ADR-022)
  es una **salida real en su propia fila**, «abonos a créditos», en el contexto
  del crédito y con su autor. **No es un gasto**: no entra en «salió», ni en la
  diferencia de FR-021, ni en `gasto_consumo` ni en ninguna métrica (35.1;
  caso F1b).
- **FR-033**: Los abonos planeados siguen siendo una asignación a «otro» en la
  Distribución mensual (35.7) y no aparecen como previstos aquí: un plan de abono
  no es una instancia.
- **FR-034**: **Créditos pagados y archivados.** En lo previsto, un crédito
  pagado o archivado **no aporta cuotas de la tabla**. Si tiene una recurrencia
  vinculada todavía activa, sus instancias siguen apareciendo, porque la
  recurrencia manda; en un crédito pagado, con el aviso `paidRule` de la 009
  («la recurrencia vinculada sigue activa»). Juntia no la pausa sola. En lo
  real, sus **eventos de abono no anulados** siguen en su mes, como siempre: el
  estado posterior del crédito no borra su historia.

#### Dónde está el dinero (C.2; ADR-023 §8)

- **FR-040**: Las cuentas y productos de la 010 del contexto (clase `account`,
  activos) se agrupan por su **disponibilidad declarada**: «a la vista», «con
  vencimiento», «de difícil disponibilidad» y «sin indicar» (37.12). Cada grupo
  muestra **la suma de sus saldos vigentes**, rotulada «saldos declarados», con
  la fecha del saldo más antiguo del grupo (C-8; decisión 40.8).
- **FR-041**: Una cuenta sin ninguna foto aparece «sin saldo» en su grupo y no
  suma; un 0 escrito suma $0. Un grupo sin ninguna cuenta con foto no muestra
  suma (DEC-R01).
- **FR-042**: **Ninguna cifra** resta de un grupo lo previsto, los compromisos,
  las cuotas ni lo apartado para metas, ni suma lo que vendrá a lo que hay. No
  hay un total de todos los grupos en esta sección (el total de lo que se tiene
  vive en Patrimonio, 39.1).
- **FR-043**: Un saldo desactualizado (umbral de la 010 por tipo, 37.13) **sigue
  sumando** con su fecha, y cada grupo dice cuántos de sus saldos lo están
  (C-13; decisión 40.13). Nunca se oculta
  ni se pone en cero.
- **FR-044**: Una cuenta «con vencimiento» muestra su fecha. Si vence dentro del
  horizonte, el mes de su vencimiento lo dice en «Entra y sale» como un **aviso
  con su fecha, sin importe**: el dinero de un CDT que vence no es un ingreso
  (37.9).
- **FR-045**: Las otras deudas y los créditos no forman parte de esta sección:
  restar deudas de saldos es el patrimonio neto, que vive en Patrimonio.

#### Metas y cuentas (37.6)

- **FR-050**: Una meta se puede vincular a **una** cuenta (clase `account`) del
  **mismo contexto**: una meta privada, a una cuenta de su dueño; una compartida,
  a una de Nosotros. Una cuenta puede tener varias metas (C-9; decisión 40.9).
- **FR-051**: Un vínculo de distinto contexto no se ofrece y la base lo rechaza
  sin escribir.
- **FR-052**: La cuenta muestra **«apartado para metas»**: la suma de los saldos
  de sus metas vinculadas (`goal_balance`, DEC-G05). Si pasa del saldo vigente
  de la cuenta, lo dice en tono neutro, sin cifra de «faltante». **Nunca** se
  calcula ni se muestra lo que queda «libre» (saldo menos apartado).
- **FR-053**: El vínculo es **informativo**: no mueve dinero, no cambia el ledger
  de la meta (ADR-010), no cambia el patrimonio (37.6) ni ninguna métrica. Se
  crea, cambia y quita con su escritura auditada.

#### Fondo de emergencia (C.9; 34.6 P-10)

- **FR-060**: La **cobertura teórica** de un contexto es la suma de los saldos
  de sus metas activas de tipo emergencia (`goal_type = 'emergency'`) dividida
  entre el **gasto esencial mensual declarado** del mismo contexto, en meses con
  un decimal **truncado** (enteros: `⌊10 × saldo ÷ gasto⌋ ÷ 10`) (C-10; decisión 40.10).
- **FR-061**: El **gasto esencial mensual** lo declara la persona, en Yo para su
  Yo y en Nosotros para Nosotros (cualquiera de los dos, con autor), con su
  fecha; es un importe mayor que cero. Sin declaración, no hay cobertura: hay una
  invitación a declararlo. No se deriva de los gastos ni de la distribución.
  La vigente es la más reciente por `declared_on`, luego por `created_at` y
  luego por `id` (el mayor).
- **FR-062**: La cobertura se rotula **«teórica»** y muestra sus dos supuestos:
  el gasto esencial declarado, con su fecha, y que el dinero de la meta se puede
  usar (ADR-024 §3). Si una meta de emergencia está vinculada a una cuenta (FR-050), dice
  la disponibilidad de esa cuenta y marca si su saldo está desactualizado o si
  lo apartado pasa de él; esas marcas no cambian el cálculo.
- **FR-063**: La cobertura **nunca** afirma solvencia ni autoriza un gasto:
  nunca «estás cubierta», «es seguro», «te alcanza» ni «puedes» (DEC-R17).
- **FR-064**: El gasto esencial declarado se **desactualiza a los 90 días**,
  como la base de la distribución (34.8), calibrable (28.16) (C-13; decisión 40.13). Desactualizado, la cobertura sigue con su marca.

#### Nosotros y privacidad (28.11; §15.5)

- **FR-070**: Un dato de Yo (ingreso, gasto privado, recurrencia privada, aporte
  programado, meta privada, cuenta de Yo, su vínculo, su gasto esencial) solo lo
  lee su dueño. Nada de él llega a Nosotros ni al Yo de la otra persona: ni
  totales, recuentos, errores, avisos, vínculos ni exportación. Los canales
  temporales son de nivel C (34.27.1).
- **FR-071**: Nosotros usa solo lo compartido. No existe un «total del hogar»
  que combine lo privado de los dos (28.11). Funciona aunque una persona no
  comparta nada: con todo en Yo, Nosotros muestra su estado vacío.
- **FR-072**: Yo muestra lo propio y, en un bloque aparte, **«tu parte de lo de
  Nosotros»**, **sin sumarlos** en una sola cifra, como ADR-022 §7 y la 37.5
  (C-2; decisión 40.2). «Tu parte»
  incluye: en lo real, la parte asignada a la persona en los gastos compartidos
  del mes (`transaction_allocations`, tal como están guardadas); en lo previsto,
  su parte de los gastos compartidos sin resolver según el reparto de **la
  versión exacta** de cada instancia (la fijada, si la tiene; ADR-016 §2)
  (porcentajes, partes iguales o partes por importe), extremo por extremo en los
  rangos; sus propios aportes a metas compartidas; y, en «Dónde está el dinero»,
  su parte de cada grupo según la participación de la 010 (FR-051 de la 010);
  y su parte de las **cuotas de la tabla** de los créditos de Nosotros, según la
  responsabilidad acordada del crédito (009; `creditShares`). Los **abonos** de
  los créditos de Nosotros se ven solo en Nosotros: son eventos del crédito, no
  un reparto.
- **FR-073**: Los repartos usan el mayor residuo con el desempate de ADR-002
  (nota 20.8), cada uno con la función que ya existe para su fuente: las
  instancias compartidas de Recurrentes, con el reparto de su versión
  (`splitAmount`, `src/domain/allocations/`); las cuotas de la tabla de un
  crédito de Nosotros, con su responsabilidad (`creditShares`, 009); los grupos
  de disponibilidad, con la participación (`netWorthShares`, 010). En cada línea
  de lo previsto de Nosotros (gastos fijos, gastos estimados por extremo y cuotas
  de la tabla) y en cada grupo, las partes de los dos suman exactamente lo de
  Nosotros.
- **FR-074**: El gasto esencial de Nosotros y los vínculos de metas compartidas
  los escriben los dos, con autor, versión y aviso de conflicto: nada se
  sobrescribe en silencio (§15.5).

#### Ingreso compartido, arriendos e inmuebles (37.11; 28.9)

- **FR-080**: El ingreso sigue **privado** (§7.3). Un arriendo de un bien de
  Nosotros lo registra **quien lo recibe**, en su Yo, por lo recibido. Nosotros
  dice «sin ingresos compartidos registrados» y la limitación de la 28.9 se
  sigue diciendo (C-11; decisión 40.11).
- **FR-081**: El flujo y la rentabilidad de un inmueble de inversión (propuesta
  C.7) **no** entran en v1; pasan a Proyecciones y escenarios (C-12; decisión 40.12). Sus movimientos
  sí están en el flujo, sin agruparse por inmueble: el arriendo, como ingreso de
  quien lo recibe (FR-080), y la administración, el predial, el seguro y la cuota
  de su crédito, como los gastos o las cuotas que ya son (FR-011, FR-013,
  FR-030). El inmueble se ve en Patrimonio por su valor declarado (ADR-023).
- **FR-082**: Las transferencias entre cuentas propias siguen sin existir como
  movimiento (37.9), y la transferencia entre la pareja sigue sin representarse
  (28.9): ninguna es una entrada ni una salida.

#### Métricas y no doble conteo (§5.1; DEC-G04)

- **FR-085**: **Ninguna métrica existente cambia**: `gasto_consumo`,
  `group_total`, `personal_consumption`, `net_owed`, `net_cash_outflow`,
  `total_destinado_neto`, presupuestos, Análisis, la distribución, Recurrentes,
  las metas, los créditos y el patrimonio dan lo mismo con o sin Flujo.
- **FR-086**: Ninguna escritura de esta spec inserta en `transactions`,
  `transaction_allocations`, `settlements`, `goal_ledger_entries`,
  `recurring_*`, `budgets`, `distribution_*`, las tablas de créditos ni las de
  patrimonio.
- **FR-087**: Ninguna métrica de §5.1, de DEC-G04, de presupuestos, de Balance,
  de Análisis ni de Metas incluye nada previsto (ADR-017 §3, protección
  permanente).
- **FR-088**: Un mismo peso nunca se cuenta dos veces **en el cálculo**: lo
  previsto y lo real no se suman (FR-020); una cuota sale de una sola fuente
  (FR-030), y las cuotas de la tabla tienen su propia línea, sin total combinado
  con las instancias de Recurrentes (FR-014); un abono no es un gasto (FR-032);
  un aporte no es una salida (FR-016); un gasto con meta sale una vez; una meta
  vinculada no suma a su cuenta (FR-053). Lo que la persona registra dos veces
  (una recurrencia «Cuota carro» no vinculada y la cuota de la tabla del mismo
  crédito) se ve en dos líneas que ninguna cifra suma, con el aviso de posible
  doble registro de FR-030 (caso F3b).
- **FR-089**: `total_destinado_neto` no se rebautiza ni se presenta como «Total
  gastado» (DEC-G04); el flujo nunca se compara con él.

#### Copy y tono (DEC-R17; GLOSSARY)

- **FR-090**: Ninguna pantalla dice «disponible», «libre», «te alcanza», «puedes
  gastar», «tienes para», «margen», «excedente», «sobrante» ni «estás cubierta»,
  ni afirma liquidez, solvencia o capacidad de pago, ni recomienda gastar,
  ahorrar, invertir, abonar o vender. Sin culpa ni alarmas.
- **FR-091**: Lo previsto siempre se rotula como tal («por confirmar»,
  «previsto», «según la tabla del crédito»), con los estimados como rango y los
  condicionales con su condición; lo real, como lo registrado.
- **FR-092**: Los términos nuevos (por ejemplo, «Entra y sale», «Dónde está el
  dinero», «apartado para metas», «gasto esencial», «cobertura teórica», «tu
  parte de lo de Nosotros» en el flujo) entran en `docs/GLOSSARY.md` en el PR B,
  con los comps aprobados.

#### Escrituras, exportación, borrado, copia y auditoría (ADR-013)

- **FR-095**: Las únicas escrituras nuevas son, con Clarify (40.9 y 40.10), el
  **vínculo de una meta con una cuenta** (C-9) y la **declaración del gasto
  esencial** (C-10). Cada una es idempotente por intención, va por funciones con
  `juntia_writer`, exige la versión esperada donde cambia algo existente y deja
  auditoría de solo inserción. **La base es la autoridad**: valida antes de
  escribir, aunque se la llame directo.
- **FR-096**: Las tablas nuevas entran en la exportación (lo propio y lo de
  Nosotros, nunca lo privado del otro), en el borrado de cuenta (`scope.sql` y
  `closure.sql`) y en el ensayo de restauración. El Plan concreta las notas de
  inventario.
- **FR-097**: La migración es reversible o lleva copia previa real y el «sí» de
  un fundador (32.4; 34.28).

#### Accesibilidad, responsive y motion

- **FR-100**: 390 y 1440 px diseñados por separado; claro y oscuro; teclado y
  lector de pantalla; movimiento reducido; estados vacío, de carga y de error
  (`docs/design/`).
- **FR-101**: Lo real y lo previsto, los fijos y los estimados, lo condicional,
  lo desactualizado, «sin saldo» y lo de Nosotros se distinguen sin depender
  solo del color (propuesta D.7; maestro §6.1.1, regla 4).

#### Pruebas y CI (ADR-011; 34.27.6)

- **FR-110**: El cálculo se prueba con pruebas unitarias del dominio sobre los
  casos sintéticos de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md),
  con su resultado esperado calculado aparte, y con pruebas de propiedad (las
  partes suman lo de Nosotros en cada línea, lo previsto y lo real nunca se
  combinan, las cuotas de la tabla nunca entran en el total de Recurrentes, un
  abono nunca entra en «salió», determinismo).
- **FR-111**: El dinero y la privacidad se prueban en pgTAP (RLS, roles,
  funciones de escritura, vínculo de mismo contexto, gasto esencial mayor que
  cero) y en integración (equivalencia de las lecturas de Nosotros con y sin lo
  privado; ninguna métrica cambia).
- **FR-112**: **Ninguna spec E2E nueva**: el tope está en 6 de 6. El flujo
  principal entra como caso en una spec existente; el Plan elige cuál.
- **FR-113**: Una alerta simple de p95 es el único control de rendimiento.

### Interfaz hacia la spec siguiente (contrato de salida)

Esta spec deja, sin diseñar Proyecciones y escenarios:

- **Las fuentes del flujo de un mes**, en una función pura del dominio, por
  contexto: lo real, lo previsto (con su forma fija, estimada, condicional o
  desconocida), los abonos y los compromisos con fin con su última cuota
  (FR-018). Proyecciones parte de ellas para sus supuestos y
  no las reimplementa.
- **La disponibilidad declarada** de cada cuenta, con su fecha, su grupo y sus
  metas vinculadas, y **la cobertura teórica** con su gasto esencial declarado.
- **La política de inferencia de DEC-R17** de ADR-024: Proyecciones la amplía
  con su ADR (ADR-i), y no la sustituye en silencio. Un saldo acumulado entre
  meses, un «margen» previsto o una fecha de déficit solo pueden existir allí,
  como simulación con supuestos visibles (28.12).

Todo sale del mismo dominio. Ninguna spec reimplementa el cálculo del flujo, ni
el de los créditos (ADR-022 §10), ni el del patrimonio (ADR-023 §8).

### Patrones de pantalla

| Pantalla o pieza | Patrón | Va a Claude Design |
| --- | --- | --- |
| Selector de mes (atrás y adelante, con el horizonte) | Reutiliza el del calendario de Recurrentes y el de la distribución | No |
| Lista de movimientos de un renglón (lo que entró o salió) | Reutiliza la lista de Actividad y la de Recurrentes | No |
| Importes previstos fijo, rango, condicional y desconocido | Reutiliza los de Recurrentes (ADR-017 §2; comps 07·x, b2) | No |
| Estado vacío, de carga y de error | Reutiliza los aprobados | No |
| Hoja para vincular una meta a una cuenta | Reutiliza la hoja de vincular un crédito con un bien (10·3) | No |
| Hoja para declarar el gasto esencial | Reutiliza la hoja de la base de la distribución (08·x) | No |
| **Resumen del mes, «Entra y sale»**: «ya pasó» y «por confirmar» lado a lado, entradas y salidas, fijo y estimado, condicionales aparte, apartado para metas, abonos, cuotas de la tabla, la diferencia de lo real, y en Yo «tu parte de lo de Nosotros» aparte | **Patrón nuevo** | **Sí** |
| **«Dónde está el dinero»**: grupos por disponibilidad con su suma de saldos declarados, la fecha más antigua y lo desactualizado; vencimientos; «apartado para metas» por cuenta con su aviso | **Patrón nuevo** | **Sí** |
| **Cobertura teórica del fondo de emergencia**, con sus supuestos y sus marcas | Patrón nuevo, pequeño | **Sí**, dentro de la misma tanda |

### Nivel C (no bloquea la aceptación; 34.27.5)

Solo importa para abrir Juntia al público:

- canales laterales y temporales (deducir lo privado del otro por tiempos);
- mediciones estadísticas de rendimiento y pruebas de carga;
- laboratorios de dispositivos y compatibilidad amplia de navegadores;
- revisión legal del copy del flujo y de la cobertura como información y no
  asesoría;
- flujo de terceros o de grupos de más de dos;
- importación de extractos o saldos desde archivos.

**Sí bloquean:** la exactitud financiera (cálculo, rangos, repartos, no doble
conteo, idempotencia y concurrencia de las dos escrituras), la privacidad
directa (RLS, roles y que nadie vea lo privado del otro, tampoco por lo
previsto), la seguridad esencial, la integridad y la recuperación (migración
reversible o con copia, exportación, borrado y restauración de las tablas
nuevas) y la calidad visual a 390 y 1440 px.

### Fuera de alcance (explícito)

Cualquier cifra de «disponible», «libre», margen o capacidad de pago; saldos
acumulados entre meses, proyecciones de saldo, fechas de déficit y escenarios
(Proyecciones, 28.12); combinar lo previsto con lo real; saldos derivados de
movimientos y conciliación; transferencias como movimiento; conexión bancaria e
importación de extractos; el ingreso compartido (ADR-j) y la parte de cada uno de
un arriendo; el flujo y la rentabilidad de los inmuebles de inversión;
indicadores combinados (endeudamiento, % del ingreso, tasa de ahorro); sacar el
capital de la cuota del consumo; cambios en las métricas de §5.1, en Recurrentes,
la Distribución mensual, Metas, Créditos o Patrimonio; derivar el gasto esencial
del historial (Estadísticas y sugerencias); notificaciones push o por correo; IA,
recomendaciones y modo offline. La salida de la pareja no existe en P0 (ADR-003):
queda pendiente.

### Key Entities *(conceptuales; la forma la fijan el ADR y el Plan)*

- **Flujo de un mes**: no se guarda; se calcula al leer por contexto y mes, con
  lo real, lo previsto y los abonos (FR-010 a FR-033).
- **Grupo de disponibilidad**: no se guarda; las cuentas de la 010 agrupadas por
  su disponibilidad declarada, con su suma y su frescura (FR-040 a FR-045).
- **Vínculo meta–cuenta**: una meta con una cuenta del mismo contexto,
  informativo (FR-050 a FR-053).
- **Gasto esencial declarado**: un importe mensual por contexto, con su fecha,
  su autor y su historial (FR-061).
- **Cobertura teórica**: no se guarda; se calcula al leer (FR-060).

## Success Criteria *(mandatory)*

### Measurable Outcomes

Todos se verifican con datos ficticios (32.2); la revalidación con datos reales
va al nivel B (32.3): la de P2 se hace **según la evidencia de K** (análisis
§8.3; 32.3), y no bloquea la aceptación.

- **SC-001**: Con los casos sintéticos F1 a F11, con sus variantes, de
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md), lo real, lo
  previsto (fijo y estimado), los abonos, «tu parte de lo de Nosotros», las sumas
  por grupo de disponibilidad, lo apartado por cuenta y la cobertura coinciden
  con lo esperado al peso (y al decimal truncado) en el 100 % de los casos.
- **SC-002**: Ver Flujo, vincular metas y declarar el gasto esencial deja
  exactamente iguales (0 diferencias) Inicio, Actividad, Balance, presupuestos,
  Análisis, la distribución, Recurrentes, las metas, los créditos, el patrimonio
  y DEC-G04 (FR-085, FR-086).
- **SC-003**: En las pruebas con tres cuentas, 0 lecturas de un dato de Yo por la
  otra persona o por un tercero, por cualquier vía (FR-070), y las lecturas de
  Nosotros son idénticas byte a byte con y sin lo privado de cada uno (F9).
- **SC-004**: 0 cifras que combinen lo previsto con lo real, o un saldo con lo
  previsto, en las respuestas de lectura y en las pantallas (FR-020, FR-042); 0
  cuotas contadas desde dos fuentes en una misma cifra (FR-030): las cuotas de la
  tabla nunca entran en un total con las instancias de Recurrentes, y una
  recurrencia no vinculada con la misma cuota lleva el aviso de posible doble
  registro (F3b); 0 abonos dentro de «salió» o de la diferencia (FR-032; F1b).
- **SC-005**: 0 afirmaciones de disponibilidad, liquidez, solvencia, cobertura
  asegurada o recomendación en los textos de Flujo (FR-090), y 0 apariciones de
  los términos prohibidos de FR-090 en el copy nuevo.
- **SC-006**: Una persona responde, sin ayuda y en menos de 2 minutos a 390 px,
  cuánto entró y salió este mes, qué le queda por confirmar y cuánto tiene a la
  vista según sus saldos declarados.
- **SC-007**: Los dos fundadores recorren US1 a US7 con escenarios ficticios a
  390 y 1440 px y explican, sin ayuda, por qué lo previsto y lo real no se
  suman, por qué un grupo «a la vista» no es dinero disponible, por qué la
  cobertura es teórica y de qué alcance es la diferencia de Yo («en lo tuyo,
  sin tu parte de Nosotros», FR-021). La prueba de componentes verifica ese
  rótulo en cada diferencia de Yo (V6).
- **SC-008**: 0 violaciones graves o críticas de axe en claro y oscuro, sin
  scroll horizontal de la página de 360 a 1440 px, y la alerta de p95
  configurada. La p95 es **una alerta que no bloquea** la aceptación (34.27.5).

## Assumptions

- COP fija y día en `America/Bogota` (§5.2); «hoy» es la fecha de Bogotá.
- La pareja es de exactamente dos (§15.5); grupos de más de dos, detrás de la
  hoja de ruta (28.4).
- La 010 se acepta antes del PR A de esta spec (28.18, condición 6), con su
  contrato de salida (ADR-023 §8) igual al de hoy en `main`; si su PR B (#187)
  lo cambia, el gestor revisa el Plan.
- Las lecturas de Recurrentes (`recurring_occurrences_between`), de créditos
  (`credits_screen` y el dominio de la 009), de patrimonio (`net_worth_screen`)
  y de metas existen y se reutilizan sin cambiar su contrato.
- Los fundadores mantienen sus recurrencias y saldos a mano; lo previsto solo es
  tan completo como Recurrentes, y la disponibilidad, tan fresca como sus fotos.

## Lo que hace falta para pasar a Plan

1. ~~**Clarify** de las quince preguntas (C-1 a C-15).~~ **Hecho** el 12 de
   diciembre de 2026, todas en (a) («Session 2026-12-12 · Clarify»; decisión 40).
   La spec, el Plan, las Tasks, el modelo de datos, los casos y ADR-024 ya estaban
   escritos sobre esas opciones.
2. **ADR-024 · Flujo y liquidez** (la parte de ADR-f sobre la política de
   inferencia de DEC-R17 que ADR-023 dejó a esta spec, con la de ADR-g y ADR-h
   que toca a esta capa, y la ampliación acotada de ADR-017 §3), **Aceptado** en
   este mismo PR el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`).
3. **Comps** de los patrones nuevos (el resumen del mes, «Dónde está el dinero»
   y la cobertura) a 390 y 1440 px, en Yo y en Nosotros, aprobados por los
   fundadores antes del PR B. Lista en [plan.md](plan.md), «Comps que se piden».
4. Las notas de inventario (ADR-013, `scope.sql`, `closure.sql`, exportación y
   restauración) se escriben en el Plan.
