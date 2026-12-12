# Feature Specification: 009 · Créditos y deudas

**Feature Branch**: `claude/009-creditos-deudas-docs-c2dbd1` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5)

**Created**: 2026-12-11

**Status**: Draft · Specify y Clarify. **Clarify hecho** el 11 de diciembre de 2026: Alejandro respondió las ocho marcas en nombre de los dos fundadores («Session 2026-12-11 · Clarify»). Un solo PR documental con Specify, Clarify, Plan y Tasks (decisión 34.27.6; nota de ADR-012 §3.1). Spec abierta por el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6): `speckit_new_target`, `create-new-feature.sh`, `speckit_check` y `speckit_scope` dieron `OK` el 11 de diciembre de 2026, antes y después de `/speckit-specify`.

**Input**: Descripción con que Alejandro invocó `/speckit-specify` el 11 de diciembre de 2026, redactada por la sesión de la spec a partir de la decisión 28 (28.3, 28.8, 28.10 a 28.16), la 34.3, la 34.27 y la 34.28, la propuesta de los fundadores (C.5, C.6 y D.4) y el análisis (§4 fila «D», §6 ADR-e, §7, §9). Resumen:

> Créditos y deudas. Una capa nueva y opcional para responder tres preguntas sobre un crédito declarado: cuánto se debe hoy, cuánto de lo pagado es interés, capital y seguros, y qué cambia con un abono extraordinario a capital. Quien no registra créditos ve Juntia igual que hoy. No es un ERP, ni una cuenta bancaria, ni asesoría financiera.

> **Qué es este documento.** Dice **qué** construye Créditos y deudas y **por
> qué**. **No decide nada nuevo**: lo decidido se cita; lo que no, queda marcado
> `[NEEDS CLARIFICATION]` para Clarify. Jerarquía: maestro (§15 prevalece) > ADR
> > paquete de `docs/design/` y `docs/CONVENTIONS.md` > esta spec (`AGENTS.md`
> §2). La propuesta y el análisis (`docs/propuestas/`) **no son autoridad**. En
> este archivo `[P]` significa **propuesta** y `[V]` **verificación pendiente**
> (maestro §15.9).
>
> **Desviación de la plantilla, a propósito.** Como en la 003 a la 008, hay más
> de tres `[NEEDS CLARIFICATION]` (ocho): lo no decidido va a los fundadores en
> lugar de resolverse en la spec. Están resueltas en «Session 2026-12-11 · Clarify».
>
> **Proporcionalidad (34.27.5).** Esta spec se escribe para dos personas que
> comparten la app. **Bloquean la aceptación:** la exactitud financiera, la
> privacidad directa, la seguridad esencial, la integridad y la recuperación,
> la calidad visual a 390 y 1440 px y el contraste externo de la 28.15. Lo que
> solo importa para abrir Juntia al público está en «Nivel C» y no bloquea.
>
> **Contexto de fase.** MVP-1 declarado (nivel A, 2 de diciembre de 2026).
> Planes (006), Recurrentes y calendario (007) y la Distribución mensual (008)
> están en producción. Esta es la cuarta spec de la hoja de ruta de la 28.3 y la
> spec en documentación activa (28.18). Nada se implementa hasta que se mergee su
> PR documental (ADR-012). **Esta spec no habilita nada sobre el uso con datos
> reales**, que rige la 34.28; como el uso real empieza tras la 008, cada
> migración de esta spec exige copia previa real y el «sí» de un fundador (32.4).
>
> **Sin cifras reales.** El repositorio es público. Todos los importes, tasas,
> plazos y fechas de los ejemplos son **ficticios** e inventados aquí; ninguno
> sale de `docs/propuestas/`.

### Fuentes que aplica

| Fuente | Qué aporta a Créditos y deudas |
| --- | --- |
| Maestro §2.3, §2.4 y DEC-R17 | Privacidad por defecto, también en agregados; nunca «te alcanza», «puedes pagarlo» ni «disponible» |
| Maestro §5.1 y §15.4 (DEC-G04) | Las métricas existentes no se rebautizan; `total_destinado_neto` nunca es «Total gastado» |
| Maestro §5.2 y ADR-002 | Unidades menores (`bigint`), pesos enteros en COP, redondeo versionado, `America/Bogota` |
| Maestro §5.4 y ADR-007 | Correcciones auditadas: anular, no borrar en silencio |
| Maestro §7.3 y §7.4 | Lo que no es un gasto no se inserta en `transactions`; RLS por dueño o membresía |
| Maestro §15.5 | Pareja de dos; edición concurrente sin sobrescritura silenciosa |
| Decisión 22.9 | Análisis sigue sin extrapolar; el simulador no es Análisis |
| Decisión 28.8 | Lo nuevo vive en Plan; avisos solo dentro de la app |
| Decisión 28.10 | La cuota es un gasto real «sin desglosar» hasta esta spec; ninguna reclasificación inventa capital ni intereses |
| Decisión 28.11 | Privado por defecto, sin «total del hogar» |
| Decisión 28.12 | Simulador determinista con supuestos visibles; el integral es de Proyecciones |
| Decisión 28.14 | COP, tasa fija, cuota fija, método francés, componentes separados, abonos que reducen plazo o cuota |
| Decisión 28.15 | Dos clases de evidencia; el contraste externo bloquea la aceptación |
| Decisión 28.16 | Umbrales de desactualización por tipo, visibles y calibrables |
| Decisión 32.2 y 32.4 | D conserva su contraste externo; copia previa a cada migración |
| Decisión 34.3 | Los abonos planeados van a «otro» en la distribución hasta esta spec |
| Decisiones 34.27 y 34.28 | Criterios proporcionales, un PR documental, Nivel C propio; uso real tras la 008 |
| ADR-010 | El ledger de metas y el gasto con meta no cambian |
| ADR-011 y `docs/TESTING.md` | Cada invariante en su capa más baja; tope de 6 specs E2E, ocupado |
| ADR-013 | Tablas controladas, escrituras por funciones, idempotencia, auditoría |
| ADR-016 y ADR-017 | La cuota es una recurrencia de gasto; lo previsto no se mezcla con lo real |
| ADR-021 | La Distribución mensual y su lista cerrada de destinos no cambian sin enmienda |

## Clarifications

### Session 2026-12-11 · Clarify

La sesión de la spec preparó ocho preguntas cerradas, una por marca, con una
opción recomendada (a) y su razón, y el gestor las llevó a los fundadores.
Alejandro respondió el 11 de diciembre de 2026 en nombre de los dos, y el gestor
transmitió su texto a esta sesión. `/speckit-clarify` no se invocó: ADR-012 no
exige una invocación humana para Clarify, y las respuestas se registran aquí a
mano, como en la 007 y la 008. Respuesta literal, para las ocho:

> «Sí, todas (a)»

| # | Marca | Opción (a) elegida | Lo que queda |
| --- | --- | --- | --- |
| C-1 | FR-060 · ¿Cómo cuenta el dinero que va a un crédito? | La cuota sigue siendo un gasto real completo, como hoy (28.10), y **ninguna métrica cambia**. Los abonos extraordinarios son eventos del crédito, no gastos. Sacar el capital de la cuota del consumo queda para Cuentas y patrimonio (ADR-f). Las cuotas históricas no se reclasifican, solo se vinculan | FR-060, FR-054, SC-003 |
| C-2 | FR-002 · ¿Qué es una deuda en v1? | Solo préstamos con tasa fija y cuota fija (hipotecario, vehículo, libre inversión, personal), con tasa 0 permitida. La cuota inicial a la constructora sigue como recurrencia (007) | FR-002 |
| C-3 | FR-070 · ¿Puede un crédito ser de Nosotros? | Sí. Cada crédito es de Yo **o** de Nosotros desde que se crea, como las metas. **Responsabilidad acordada** por persona (por ejemplo 50/50), solo informativa: nunca crea deuda en Balance ni cambia la titularidad legal. Los abonos llevan autor y no cambian la responsabilidad. Sin conversión de Yo a Nosotros en v1 | FR-070, FR-075, FR-076 |
| C-4 | FR-040 · ¿De dónde sale el saldo? | Lo calcula Juntia. Además, el saldo del extracto con su fecha, con la diferencia a la vista y la opción de tomarlo como nuevo punto de partida. Un crédito en curso se registra desde el saldo de hoy o desde el desembolso. El saldo del extracto se marca desactualizado a los **3 meses**, calibrable | FR-040, FR-043, FR-044 |
| C-5 | FR-050 · ¿Qué cuota manda y cómo se declaran los seguros? | Manda la cuota del banco. Juntia separa interés y capital y avisa sin bloquear si no cuadra más allá de una tolerancia pequeña, que fija el ADR. Seguros y cargos son un importe fijo mensual declarado, editable con fecha | FR-050, FR-055 |
| C-6 | FR-080 · ¿Entra el simulador en v1? | Sí, para un solo crédito: abono único o mensual, plazo frente a cuota, intereses que se dejarían de pagar y la nueva fecha estimada, en copy condicional. **No se guarda** | FR-080 |
| C-7 | FR-063 · ¿Qué pasa con la distribución mensual? | Nada cambia: los abonos planeados siguen en «otro» (34.3) y la cuota entra completa en compromisos (28.10). **ADR-021 no se toca** | FR-063 |
| C-8 | FR-003 · ¿Dónde vive en la app? | «Créditos», ruta hija de Plan, como Recurrentes y Distribución (28.8). **Inicio no cambia** | FR-003 |

**Comprobaciones tras Clarify** (sin decisión nueva):

- **Ningún peso contado dos veces (FR-061).** La cuota es gasto una sola vez, por
  su recurrencia. El crédito solo la **desglosa** para mostrarla y no crea otro
  movimiento. El abono no es gasto, así que no puede contarse junto a la cuota.
  El saldo es una lectura, no un flujo.
- **La limitación de la 28.10 sigue y se dice.** El capital de la cuota cuenta
  como consumo hasta Cuentas y patrimonio (C-1). Donde Créditos muestre lo
  pagado en capital, lo dice sin contradecir el gasto del mes (FR-064).
- **El abono no aparece en el gasto del mes ni en la distribución.** Se ve en el
  crédito. Así C-1 y C-7 son coherentes: la distribución no puede ejecutar algo
  que no es un movimiento real.
- **La responsabilidad acordada no toca Balance (C-3).** Balance sigue saliendo
  solo de gastos y liquidaciones (§5.1). Que la cuota de un crédito de Nosotros
  se reparta en su gasto es cosa del reparto de ese gasto, no del crédito.

**Efecto documental** (lo concreta el Plan):

- **ADR-022 · Créditos y amortización**, Propuesto en este PR (lo pide 28.15).
- **ADR-021, ADR-016 y ADR-010 no llevan enmienda.** §5.1 y DEC-G04 no cambian.
- Las notas de inventario (ADR-013, `scope.sql`, `closure.sql`, exportación)
  van en el Plan.

### Session 2026-12-11 · Comps

Los comps de los tres patrones nuevos (09·1, 09·2 y 09·3) dejaron cuatro
preguntas que la spec no resolvía. El gestor las llevó a los fundadores junto con
los comps. Alejandro los aprobó el 11 de diciembre de 2026 con el literal
«Aprobadas» y respondió las cuatro; el gestor transmitió su texto a la sesión de
los comps. La referencia inmutable está en [comps/](comps/README.md) y el registro
de la aprobación en [design-comps.md](design-comps.md).

| # | Pregunta | Respuesta de los fundadores | Aplica a |
| --- | --- | --- | --- |
| K-1 | ¿Un crédito pasa solo a «pagado» cuando la tabla llega a su última cuota? | **No.** Muestra «Terminado según la tabla», que es un supuesto. «Pagado» solo con un abono que salde el crédito o con un saldo del extracto en /usr/bin/bash | FR-004, FR-056; 09·1f |
| K-2 | Un crédito pagado con la recurrencia vinculada todavía activa | «Revisar la recurrencia», sin cambiarla | FR-053; 09·1f |
| K-3 | Un crédito sin seguros | «Sin seguros declarados» y la columna oculta en la tabla; **nunca /usr/bin/bash** | FR-051, FR-055, DEC-R01; 09·1 y 09·2 |
| K-4 | «Registrar como abono real» desde el simulador | Abre la hoja de abono con el importe y la fecha ya puestos (la `[P]` queda aceptada) | FR-080; 09·3 |

**Efecto.** Son precisiones de copy y de estado, no decisiones nuevas de dinero
ni de privacidad: ADR-022 no cambia. K-1 no se dibujó como estado propio: 09·1f
muestra el caso del abono que salda el crédito, que la respuesta confirma. El PR B
implementa «Terminado según la tabla» con el mismo lenguaje de supuesto que
«vencida según la tabla» (FR-056).

### Lo que ya está decidido y esta spec no reabre

- Crédito v1 (28.14): COP, tasa fija, cuota fija, método francés, componentes separados y abonos con reducción de plazo o de cuota. Sin UVR, tasa variable ni tarjetas.
- Evidencia (28.15): casos sintéticos en el repo y contraste externo fuera de él, que bloquea la aceptación (32.2).
- La cuota antes de esta spec (28.10) y que ninguna reclasificación inventa capital ni intereses.
- El simulador de un solo crédito es aritmética determinista (28.12); el integral es de Proyecciones.
- Privado por defecto, sin «total del hogar» (28.11).
- Umbrales de desactualización por tipo (28.16).
- Método de la 34.27.6 y tope E2E (28.13).

## User Scenarios & Testing *(mandatory)*

Personas ficticias: **Ana** y **Beto**, pareja. Todos los importes son ficticios.

### User Story 1 - Registrar un crédito en curso y ver cuánto debo (Priority: P1)

Ana tiene un crédito de vehículo que empezó hace dos años. Lo registra con los datos mínimos y ve cuánto debe hoy, cuánto es la próxima cuota y cuánto de ella es interés, capital y seguros, y la fecha estimada de terminación.

**Why this priority**: Es la pregunta base («¿cuánto debo?») y la entrada de todo lo demás.

**Independent Test**: Crear un crédito ficticio en curso y comprobar que el saldo, el desglose de la próxima cuota y la fecha estimada coinciden con la tabla esperada calculada aparte.

**Acceptance Scenarios**:

1. **Given** Ana no tiene créditos, **When** abre Créditos, **Then** ve un estado vacío que explica para qué sirve, sin cifras ni «$0 de deuda» (DEC-R01), y la acción para registrar uno.
2. **Given** un crédito ficticio en curso, **When** Ana lo registra con los datos mínimos (desde el saldo de hoy o desde el desembolso, FR-040, C-4), **Then** ve el saldo de hoy, la próxima cuota con su desglose y la fecha estimada de terminación, rotulada como estimación.
3. **Given** datos incoherentes (cuota que no cubre el interés del primer mes), **When** Ana intenta guardar, **Then** se le explica por qué el crédito nunca terminaría y no se guarda.
4. **Given** el crédito registrado, **When** Ana mira Inicio, Actividad, Balance, presupuestos o la distribución, **Then** ninguna cifra cambió por haberlo registrado.

---

### User Story 2 - Registrar un abono extraordinario a capital (Priority: P1)

Ana hace un abono de $4.000.000 a su crédito y elige si reduce el plazo o la cuota. Ve el efecto: el saldo nuevo y el plazo o la cuota que resultan.

**Why this priority**: Los abonos son la razón principal por la que los fundadores pidieron esta spec.

**Independent Test**: Registrar un abono por «plazo» y otro por «cuota» sobre el mismo crédito ficticio y comparar con las tablas esperadas.

**Acceptance Scenarios**:

1. **Given** un crédito activo, **When** Ana registra un abono y elige «reducir plazo», **Then** la cuota no cambia, el saldo baja por el importe y la fecha estimada de terminación se adelanta.
2. **Given** lo mismo, **When** elige «reducir cuota», **Then** el número de cuotas restantes no cambia y la cuota nueva se muestra, con la indicación de que el banco puede informar otra cifra.
3. **Given** un abono mayor que el saldo, **When** Ana intenta guardarlo, **Then** se rechaza con un mensaje claro; uno igual al saldo salda el crédito.
4. **Given** un abono registrado por error, **When** Ana lo anula, **Then** el crédito vuelve a calcularse sin él y la anulación queda auditada.
5. **Given** el abono registrado, **When** Ana mira su gasto del mes, sus presupuestos o la distribución, **Then** el abono no aparece: es un evento del crédito, no un gasto (FR-060, C-1), y se ve en el crédito.

---

### User Story 3 - Ver lo pagado y la tabla de cuotas (Priority: P1)

Ana ve cuánto se ha pagado hasta hoy según la tabla, con pagos puntuales, separado en capital, interés y seguros, y la tabla de las cuotas futuras con su desglose. Lo que está registrado en Juntia se distingue de lo que la tabla supone (FR-056).

**Why this priority**: Responde «¿cuánto de lo que pago es interés?».

**Independent Test**: Con un crédito ficticio sin abonos, la suma del capital de todas las cuotas es exactamente el capital, y cada fila coincide con la tabla esperada.

**Acceptance Scenarios**:

1. **Given** un crédito con cuotas pasadas y futuras, **When** Ana abre la tabla, **Then** ve cada cuota con su fecha, capital, interés, seguros y saldo después de pagarla. Lo vencido según la tabla se distingue de lo futuro sin depender del color, y **no se presenta como pagado**: es un supuesto de pagos puntuales, y las cuotas registradas en Juntia se rotulan aparte (FR-056).
2. **Given** la última cuota, **When** Ana la mira, **Then** es la que absorbe el residuo del redondeo y salda el crédito exactamente.
3. **Given** un crédito registrado desde un punto intermedio, **When** Ana mira lo pagado antes de ese punto, **Then** aparece como «sin desglosar», sin inventar capital ni interés (28.10).

---

### User Story 4 - Simular un abono sin registrarlo (Priority: P2)

Ana prueba qué pasaría con un abono único o con un abono mensual, comparando reducir plazo con reducir cuota y viendo cuánto interés dejaría de pagar.

**Why this priority**: Es la pregunta 10 del caso de los fundadores, pero depende del motor de US1 a US3.

**Independent Test**: Con el crédito ficticio, el simulador da para «plazo» y para «cuota» los mismos resultados que registrar ese abono y calcular la tabla.

**Acceptance Scenarios**:

1. **Given** un crédito activo, **When** Ana simula un abono (FR-080, C-6), **Then** ve las dos alternativas lado a lado, con los supuestos a la vista y copy condicional («con estos supuestos, terminarías en…»).
2. **Given** una simulación, **When** Ana sale, **Then** nada del crédito cambió y nada de la simulación lo ve Beto.

---

### User Story 5 - Vincular el crédito con la recurrencia de su cuota (Priority: P2)

Ana ya tiene en Recurrentes la cuota de su crédito. La vincula al crédito para verla junto a él.

**Why this priority**: Une lo que ya usa con lo nuevo, sin anotar dos veces.

**Independent Test**: Vincular y desvincular sin que cambie la recurrencia, sus instancias ni los gastos ya confirmados.

**Acceptance Scenarios**:

1. **Given** una recurrencia de gasto del mismo contexto, **When** Ana la vincula, **Then** el crédito muestra las cuotas confirmadas en Juntia con su gasto, y la recurrencia no cambia.
2. **Given** un abono que reduce la cuota, **When** el crédito tiene una recurrencia vinculada, **Then** Juntia avisa que la cuota cambió y ofrece abrir la edición de la recurrencia; nunca la edita sola (ADR-016).
3. **Given** la recurrencia pausada, terminada o con otro importe, **When** Ana abre el crédito, **Then** lo ve indicado, y el cálculo del crédito no depende de eso.
4. **Given** una recurrencia de otro contexto (Nosotros para un crédito de Yo, o al revés), **When** Ana intenta vincularla, **Then** no se ofrece.

---

### User Story 6 - Declarar el saldo del extracto (Priority: P2)

Ana escribe el saldo que dice su extracto, con su fecha, y ve la diferencia con lo que calcula Juntia.

**Why this priority**: Corrige la deriva por redondeos o abonos no anotados.

**Independent Test**: Declarar un saldo distinto del calculado y comprobar la diferencia mostrada y, si se elige, el nuevo punto de partida.

**Acceptance Scenarios**:

1. **Given** un crédito, **When** Ana declara el saldo del extracto con su fecha (FR-040, C-4), **Then** ve la diferencia con lo calculado, sin presentarla como interés ni como capital, y puede tomarlo como nuevo punto de partida.
2. **Given** un saldo declarado viejo, **When** pasa el umbral de desactualización, **Then** se marca como desactualizado, con su fecha visible.

---

### User Story 7 - Un crédito de Nosotros (Priority: P2)

Ana y Beto tienen un crédito hipotecario de los dos. Los dos lo ven en Nosotros.

**Why this priority**: Es el caso principal de los fundadores, y Clarify lo admitió (C-3), pero toca la privacidad.

**Independent Test**: Con tres cuentas ficticias, el crédito de Nosotros lo ven solo Ana y Beto, y los créditos de Yo de cada uno no aparecen en Nosotros ni por agregados.

**Acceptance Scenarios**:

1. **Given** un crédito de Nosotros con responsabilidad acordada 50/50 (FR-070, C-3), **When** Beto lo abre, **Then** ve lo mismo que Ana: la parte de cada uno del saldo y de la cuota, rotulada como acuerdo informativo, y los abonos de cada uno con su autor. Balance no cambia.
2. **Given** que Ana tiene además un crédito de Yo, **When** Beto mira Nosotros, **Then** no hay ninguna pista de ese crédito: ni en totales, recuentos, errores, vínculos ni exportación.
3. **Given** que Ana y Beto editan el mismo crédito a la vez, **When** el segundo guarda, **Then** recibe un aviso de conflicto y nada se sobrescribe en silencio (§15.5).

---

### User Story 8 - Uso a 390 y a 1440 px (Priority: P2)

Ana usa Créditos en el teléfono y Beto en el escritorio.

**Why this priority**: La calidad visual a 390 y 1440 px bloquea la aceptación (34.27.5).

**Independent Test**: Recorrer US1 a US7 en los dos anchos, en claro y oscuro, con teclado y lector de pantalla.

**Acceptance Scenarios**:

1. **Given** la tabla de cuotas a 390 px, **When** Ana la recorre, **Then** se lee sin scroll horizontal de la página y sin perder el desglose.
2. **Given** 1440 px, **When** Beto abre un crédito, **Then** ve una composición de escritorio (lista y detalle), no el móvil estirado.
3. **Given** movimiento reducido, **When** registra un abono, **Then** todo funciona sin animaciones expresivas.

### Edge Cases

- **Tasa 0:** la cuota es el capital entre el número de cuotas y el residuo va en la última.
- **Abono que salda el crédito:** el crédito pasa a pagado; uno mayor que el saldo se rechaza.
- **Abono con fecha pasada:** se aplica en su fecha y recalcula lo posterior; no se admite antes del último punto de partida, ni si, recalculada la tabla, un abono posterior pasaría del saldo (FR-034). **El mismo día que una cuota:** se aplica después de esa cuota. **Con fecha futura:** no se registra; para eso está el simulador.
- **Cuota declarada que no cuadra** con la tasa y el plazo: manda la cuota del banco y se avisa sin bloquear (FR-050, C-5).
- **Seguro que cambia:** se declara desde una fecha y no reescribe las cuotas anteriores.
- **Crédito pagado:** se distingue de uno archivado; no admite abonos.
- **Editar las condiciones por un error de digitación:** revisión auditada que recalcula todo; la refinanciación no existe en v1 (es un crédito nuevo).
- **Anular un abono:** recalcula; la anulación queda auditada.
- **Recurrencia de la cuota pausada, terminada o con otro importe:** se indica; el crédito no depende de ella.
- **Sin pareja activa:** no hay créditos de Nosotros que crear; la salida de la pareja no existe en P0 (ADR-003) y queda pendiente.
- **Plazo largo:** hasta 480 cuotas se calculan y se muestran sin degradar la pantalla.
- **Muchos créditos:** la lista se lee igual con uno que con diez.

## Requirements *(mandatory)*

### Functional Requirements

#### Existencia y alcance (28.14; propuesta §8.6)

- **FR-001**: Créditos es opcional. Sin créditos, ninguna pantalla existente cambia y Créditos muestra un estado vacío sin cifras (DEC-R01).
- **FR-002**: Un crédito v1 es un préstamo en COP con tasa fija efectiva anual, cuota fija mensual y método francés: hipotecario, vehículo, libre inversión o personal, con tasa 0 permitida (C-2). Los compromisos sin interés (como la cuota inicial a una constructora, que sigue en Recurrentes) y las deudas informales sin tabla no son créditos en v1.
- **FR-003**: Vive en «Créditos», una ruta hija de Plan, como Recurrentes y la Distribución mensual (28.8; C-8). La navegación no gana destinos (§15.3) e **Inicio no cambia**.
- **FR-004**: Estados del crédito: activo, pagado y archivado. Eliminar un crédito con eventos equivale a archivarlo.

#### Datos del crédito

- **FR-010**: Datos mínimos: nombre, capital o saldo de partida, tasa efectiva anual, cuota o plazo (uno se deriva del otro), día de pago y fecha de la próxima cuota. Seguros y cargos, opcionales.
- **FR-011**: Titularidad legal, como texto informativo opcional, distinta de la responsabilidad acordada (propuesta C.5).
- **FR-012**: Los importes se escriben en pesos enteros y se guardan en unidades menores (ADR-002). La tasa admite al menos dos decimales.

#### El cálculo (28.14; 28.15; ADR-002)

- **FR-020**: La tasa efectiva anual se convierte a la periódica mensual con un algoritmo **versionado**; el ADR fija la fórmula, la precisión y el redondeo, sin aritmética de punto flotante en el camino del dinero.
- **FR-021**: El interés de cada cuota se calcula sobre el saldo anterior; el capital es la cuota de capital e interés menos el interés.
- **FR-022**: La suma del capital de todas las cuotas es **exactamente** el capital de partida; la última cuota absorbe el residuo.
- **FR-023**: La tabla se calcula y no se guarda como fuente de verdad, salvo lo que diga el ADR. El resultado es determinista: las mismas entradas dan siempre la misma tabla.
- **FR-024**: Cada crédito conserva la versión del algoritmo con que se calcula; cambiar el algoritmo exige versión nueva.
- **FR-025**: Una tabla que no termina nunca se acepta: al crear el crédito y en todo cambio de cuota o de seguros, se rechaza si los seguros y cargos superan la cuota o si la parte de capital e interés no cubre el interés del periodo en que empieza a regir. El plazo tiene un tope de 480 cuotas; uno derivado mayor se rechaza con un mensaje claro.

#### Abonos (28.14)

- **FR-030**: Un abono tiene importe, fecha, autor y modo: «reducir plazo» (la cuota no cambia y el plazo se recalcula) o «reducir cuota» (las cuotas restantes no cambian y la cuota se recalcula). La persona elige el modo en cada abono; no hay uno preseleccionado como recomendación.
- **FR-031**: Un abono es positivo y no mayor que el saldo en su fecha; si es igual, salda el crédito. No se admiten abonos con fecha futura. Un abono con la fecha de una cuota se aplica después de ella.
- **FR-032**: Un abono se anula, no se edita ni se borra (ADR-007); la anulación recalcula y queda auditada.
- **FR-033**: Dos abonos simultáneos sobre el mismo crédito no pueden sumar más que el saldo: el segundo se rechaza sin escribir.
- **FR-034**: Toda escritura (un abono con fecha pasada, una anulación, un cambio de cuota o de seguros, una revisión de las condiciones) se valida sobre la tabla **completa** recalculada: se rechaza si algún abono posterior pasaría del saldo en su fecha o si algún saldo quedaría negativo.

#### Saldo, punto de partida y desactualización (28.16)

- **FR-040**: Juntia **calcula** el saldo con las condiciones y los eventos registrados. Además, la persona puede declarar el **saldo del extracto** con su fecha: Juntia muestra la diferencia con lo calculado y permite tomarlo como **nuevo punto de partida** (C-4).
- **FR-041**: Lo anterior a un punto de partida no se reconstruye: es «sin desglosar» y la diferencia con lo calculado nunca se presenta como interés ni como capital (28.10, condición 4).
- **FR-042**: Todo dato declarado muestra su fecha.
- **FR-043**: Un crédito en curso se registra, a elección, desde el **saldo de hoy** (saldo, cuotas restantes y tasa) o desde el **desembolso**.
- **FR-044**: El saldo del extracto se marca desactualizado a los **3 meses** (90 días) desde su fecha, calibrable con evidencia de uso (28.16). El saldo calculado no se desactualiza.

#### Cuota, seguros y recurrencia (28.10; ADR-016)

- **FR-050**: **Manda la cuota del banco**, la que la persona escribe. Juntia separa con la tasa cuánto es interés y cuánto capital. Si la cuota no cuadra con la tasa y el plazo más allá de una tolerancia pequeña, que fija el ADR, lo avisa **sin bloquear** (C-5).
- **FR-051**: Seguros y cargos se muestran como componentes separados del capital y el interés.
- **FR-052**: Un crédito puede vincularse con **una** recurrencia de gasto **del mismo contexto**. El vínculo no cambia la recurrencia, sus instancias ni sus gastos.
- **FR-053**: Si la cuota cambia, Juntia avisa y ofrece abrir la edición de la recurrencia vinculada; nunca la edita en silencio.
- **FR-054**: El crédito muestra las cuotas confirmadas en Juntia desde la recurrencia vinculada. **Las cuotas históricas no se reclasifican** (C-1): siguen siendo el gasto que eran, sin desglosar, y solo se vinculan para mostrarse. Ninguna lectura les inventa capital ni intereses (28.10).
- **FR-056**: **Supuesto frente a registrado** (revisión de GPT, F178-03). La tabla y sus componentes salen del supuesto de pagos puntuales. Una cuota cuya fecha ya pasó es **vencida según la tabla**, no **pagada**: nunca se muestra como un pago realizado. Lo que sí está registrado en Juntia son las cuotas confirmadas desde la recurrencia vinculada (FR-054), y se rotulan aparte. Las sumas por componente hasta hoy se rotulan «según la tabla, con pagos puntuales». Es solo copy y contrato: no hay conciliación con el banco, y C-4 no cambia (lo que se aparte se corrige con el saldo del extracto).
- **FR-055**: Seguros y cargos son un **importe fijo mensual declarado**; cuando cambia, se declara el nuevo desde una fecha, sin reescribir las cuotas anteriores (C-5).

#### Métricas y no doble conteo (§5.1; DEC-G04; 34.3)

- **FR-060**: La cuota sigue siendo un gasto real completo, como hoy (28.10), y **ninguna métrica cambia**: `gasto_consumo`, DEC-G04, presupuestos, Balance, Análisis y la distribución. Los **abonos extraordinarios son eventos del crédito, no gastos**: bajan el saldo y no entran en el consumo, en Actividad ni en la distribución (C-1). Sacar el capital de la cuota del consumo queda para Cuentas y patrimonio (ADR-f).
- **FR-061**: Un mismo peso nunca se cuenta dos veces entre la cuota-gasto, el abono y el saldo.
- **FR-062**: `total_destinado_neto` no se rebautiza ni se presenta como «Total gastado» (DEC-G04).
- **FR-063**: La Distribución mensual **no cambia**: lo planeado para abonos sigue en «otro» (34.3) y la cuota entra completa en compromisos (28.10). ADR-021 no se toca (C-7). La distribución puede enlazar a Créditos.
- **FR-064**: Donde Créditos muestre lo pagado en capital, dice que esa parte de la cuota sigue contando como gasto del mes (la limitación de la 28.10), sin contradecir las cifras de gasto.

#### Nosotros, responsabilidad y privacidad (28.11; §15.5)

- **FR-070**: Cada crédito es de Yo **o** de Nosotros desde que se crea, como las metas; sin conversión de Yo a Nosotros en v1 (C-3). En Nosotros lo ven los dos integrantes activos.
- **FR-071**: Un crédito de Yo solo lo lee su dueño. Nada de él llega a Nosotros ni al Yo de la otra persona: ni totales, recuentos, errores, vínculos ni exportación. Los canales temporales son de nivel C (34.27.1).
- **FR-072**: No existe un «total del hogar». En Nosotros solo cuenta lo de Nosotros; en Yo, cualquier cifra que incluya algo de Nosotros lo dice.
- **FR-073**: Ningún indicador combinado (por ejemplo, «% del ingreso» o «nivel de endeudamiento») se calcula en esta spec.
- **FR-074**: Las ediciones simultáneas avisan y no sobrescriben en silencio.
- **FR-075**: Un crédito de Nosotros declara la **responsabilidad acordada** de cada integrante en porcentajes enteros que suman 100 (por defecto 50/50). Es **solo informativa**: muestra la parte de cada uno del saldo y de la cuota, nunca crea deuda en Balance y no cambia la titularidad legal (FR-011).
- **FR-076**: Los abonos de un crédito de Nosotros llevan su autor y **no cambian** la responsabilidad acordada; solo una edición explícita, auditada y con aviso de conflicto, la cambia.

#### Simulador (28.12)

- **FR-080**: Entra un simulador de abonos **de un solo crédito**: un abono único o mensual, comparando reducir plazo frente a reducir cuota, con los intereses que se dejarían de pagar y la nueva fecha estimada (C-6). **No se guarda**: es de quien lo usa, nadie más lo ve y se pierde al salir. Guardar escenarios es de Proyecciones.
- **FR-081**: Usa el mismo motor que la tabla, muestra sus supuestos y su copy es condicional; nunca afirma una fecha ni recomienda una opción.

#### Copy y tono (DEC-R17; GLOSSARY)

- **FR-085**: Ninguna pantalla dice «disponible», «te alcanza», «puedes pagarlo», «ahorrarás» como certeza ni recomienda una opción. Las fechas de terminación se rotulan «estimada». Sin culpa ni alarmas.
- **FR-086**: Los términos nuevos («abono a capital», «reducir plazo», «reducir cuota», «saldo del extracto», «punto de partida», «sin desglosar») entran en `docs/GLOSSARY.md` cuando se aprueben con los comps.

#### Ciclo de vida, exportación, borrado, copia y auditoría (ADR-013)

- **FR-090**: Toda escritura es idempotente por intención, bloquea el crédito, exige la versión esperada y deja auditoría de solo inserción. **La base es la autoridad**: valida la tabla completa antes de escribir, aunque se la llame directo, y resuelve la idempotencia antes que cualquier validación (ADR-022 §5; F178-01, F178-02).
- **FR-091**: Las tablas nuevas entran en la exportación (lo propio y lo de Nosotros, nunca lo privado del otro), en el borrado de cuenta (`scope.sql` y `closure.sql`) y en el ensayo de restauración. El Plan concreta las notas de inventario.
- **FR-092**: La migración es reversible o lleva copia previa real y el «sí» de un fundador (32.4; 34.28).

#### Accesibilidad, responsive y motion

- **FR-100**: 390 y 1440 px diseñados por separado; claro y oscuro; teclado y lector de pantalla; movimiento reducido; estados vacío, de carga y de error (`docs/design/`).
- **FR-101**: La tabla de cuotas distingue lo vencido según la tabla, lo futuro y lo registrado en Juntia (FR-056), y capital, interés y seguros, sin depender solo del color.

#### Pruebas y CI (ADR-011; 34.27.6)

- **FR-110**: El cálculo se prueba con pruebas unitarias del dominio sobre casos sintéticos con su tabla esperada calculada aparte, y con pruebas de propiedad (FR-022, FR-023, saldo nunca negativo, cuota fija salvo evento).
- **FR-111**: El dinero y la privacidad se prueban en pgTAP (RLS, roles, funciones de escritura, concurrencia de FR-033).
- **FR-112**: **Ninguna spec E2E nueva**: el tope está en 6 de 6. El flujo principal entra como caso en una spec existente; el Plan elige cuál.
- **FR-113**: Una alerta simple de p95 es el único control de rendimiento.
- **FR-114**: El contraste externo de la 28.15 lo hace un fundador fuera del repo; al repo entra solo el resultado, sin datos. Bloquea la aceptación y no es una prueba de CI.

### Interfaz hacia las specs siguientes (contrato de salida)

Esta spec deja, sin diseñar esas specs:

- **Para Cuentas, activos y patrimonio:** el saldo de capital de cada crédito a una fecha, su contexto (Yo o Nosotros) y, en los de Nosotros, la parte de cada persona según la responsabilidad acordada. Sin activo asociado: vincularlo es de esa spec.
- **Para Flujo y liquidez:** las salidas futuras de cada crédito (cuota, seguros y cargos por fecha) y los abonos registrados con su fecha.
- **Para Proyecciones y escenarios:** las condiciones del crédito y el motor determinista (y el simulador), para que el simulador integral no recalcule por su cuenta.

Todo sale del mismo motor y lleva la versión del algoritmo. Ninguna de esas specs reimplementa la tabla.

### Patrones de pantalla

| Pantalla o pieza | Patrón | Va a Claude Design |
| --- | --- | --- |
| Lista de créditos en Yo y en Nosotros | Reutiliza la lista de Recurrentes y Metas | No |
| Estado vacío, de carga y de error | Reutiliza los aprobados | No |
| Formulario de alta y edición del crédito | Reutiliza los formularios y hojas aprobados | No |
| Hoja de abono y de saldo del extracto | Reutiliza las hojas de Anotar y aportar | No |
| **Detalle del crédito**: saldo, próxima cuota con su desglose, lo pagado en capital, interés y seguros, fecha estimada | **Patrón nuevo** | **Sí** |
| **Tabla de cuotas** a 390 y 1440 px | **Patrón nuevo** | **Sí** |
| **Comparación del simulador** (plazo frente a cuota) | **Patrón nuevo** | **Sí** |

### Nivel C (no bloquea la aceptación; 34.27.5)

Solo importa para abrir Juntia al público:

- canales laterales y temporales (deducir lo privado del otro por tiempos);
- mediciones estadísticas de rendimiento y pruebas de carga;
- laboratorios de dispositivos y compatibilidad amplia de navegadores;
- revisión legal del copy del simulador y de los créditos como información y no asesoría;
- créditos de terceros o de grupos de más de dos.

**Sí bloquean:** la exactitud financiera (cálculo, redondeo, invariantes, idempotencia y concurrencia de escritura), la privacidad directa (RLS, roles y que nadie vea lo privado del otro), la seguridad esencial, la integridad y la recuperación (migración reversible o con copia, exportación, borrado y restauración de las tablas nuevas), la calidad visual a 390 y 1440 px y el contraste externo de la 28.15.

### Fuera de alcance (explícito)

UVR, tasa variable, tarjetas de crédito, leasing, sistemas distintos del francés (por ejemplo, abono constante a capital), periodicidad distinta de la mensual, refinanciación o cambio de condiciones (es un crédito nuevo), cuentas y saldos bancarios, transferencias, activos e inmuebles (incluida la valorización y el activo asociado al crédito), patrimonio neto, liquidez y flujo previsto, el simulador integral y los escenarios guardados, el fondo de emergencia, ingreso compartido y arriendos, multimoneda, conexión bancaria, notificaciones push o por correo, IA y recomendaciones. La salida de la pareja no existe en P0 (ADR-003): queda pendiente.

### Key Entities *(conceptuales; la forma la fijan el ADR y el Plan)*

- **Crédito**: nombre, contexto (Yo o Nosotros), condiciones (capital o saldo de partida, tasa, cuota o plazo, día de pago), seguros y cargos, titularidad legal, estado, versión y versión del algoritmo.
- **Evento del crédito**: abono, cambio de cuota, cambio de seguros o saldo del extracto, con fecha, autor y anulación auditada.
- **Responsabilidad acordada**: la parte de cada integrante en un crédito de Nosotros (FR-075), informativa.
- **Vínculo con la recurrencia**: un crédito con una recurrencia de gasto del mismo contexto.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Todos se verifican con datos ficticios (32.2); la revalidación con datos reales va al nivel B (32.3). Crédito de referencia, ficticio: $95.000.000 al 10,8 % E.A. a 180 meses, y un abono de $4.000.000. Las tablas esperadas las calcula el gestor en el Plan, no esta spec.

- **SC-001**: Con los casos sintéticos (sin abonos, abono por plazo, abono por cuota, abono en la fecha de una cuota, cambio de seguro, punto de partida, tasa 0, ancla a mitad de vida y abono mensual), la tabla de Juntia coincide con la esperada al peso en el 100 % de las filas, y el capital amortizado más los abonos suma exactamente el saldo inicial de cada tramo (el capital, sin anclas).
- **SC-002**: El contraste externo de la 28.15 queda dentro de la tolerancia que fije el ADR, o cada diferencia tiene una causa declarada, antes de aceptar la spec.
- **SC-003**: Registrar o anular créditos y abonos deja exactamente iguales (0 diferencias) Inicio, Actividad, Balance, presupuestos, Análisis, la distribución y DEC-G04 (FR-060, FR-063).
- **SC-004**: En las pruebas con tres cuentas, 0 lecturas de un crédito de Yo por la otra persona o por un tercero, por cualquier vía.
- **SC-005**: En el 100 % de las escrituras concurrentes simuladas, la segunda recibe el aviso o el rechazo y nada se sobrescribe ni se suma de más.
- **SC-006**: 0 afirmaciones de disponibilidad, solvencia o recomendación en los textos de Créditos.
- **SC-007**: Una persona registra un crédito en curso y ve su saldo y el desglose de la próxima cuota en menos de 3 minutos a 390 px, sin ayuda.
- **SC-008**: Los dos fundadores recorren US1 a US8 con escenarios ficticios a 390 y 1440 px y explican, sin ayuda, qué parte de la cuota es interés y qué cambia entre reducir plazo y reducir cuota.
- **SC-009**: 0 violaciones graves o críticas de axe en claro y oscuro, sin scroll horizontal de la página de 360 a 1440 px, y la alerta de p95 configurada. La p95 es **una alerta que no bloquea** la aceptación (34.27.5): si se dispara, se revisa.

## Assumptions

- COP fija y mes en `America/Bogota` (§5.2).
- Solo cuotas mensuales; el día de pago se adapta a los meses cortos como fije el ADR.
- La tabla supone pagos puntuales; lo que se aparte de eso se corrige con el saldo del extracto (FR-040).
- La pareja es de exactamente dos (§15.5); grupos de más de dos, detrás de la hoja de ruta (28.4).
- Los avisos (cuota cambiada, saldo desactualizado, conflicto) son solo dentro de la app (28.8).

## Lo que hace falta para pasar a Plan

1. ~~**Clarify** de las ocho marcas `[NEEDS CLARIFICATION]` (FR-002, FR-003, FR-040, FR-050, FR-060, FR-063, FR-070 y FR-080).~~ **Hecho** el 11 de diciembre de 2026 («Session 2026-12-11 · Clarify»).
2. **ADR-022 · Créditos y amortización** (ADR-e del análisis), Propuesto en este mismo PR: algoritmo, precisión y redondeo, tolerancia del aviso de la cuota, eventos, métricas, privacidad y contrato de salida.
3. **Comps** de los patrones nuevos (detalle del crédito, tabla de cuotas y comparación del simulador) a 390 y 1440 px, en Yo y en Nosotros.
4. Las notas de inventario (ADR-013, `scope.sql`, `closure.sql`, exportación y restauración) se escriben en el Plan.
