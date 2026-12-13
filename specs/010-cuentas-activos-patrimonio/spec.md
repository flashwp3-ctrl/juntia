# Feature Specification: 010 · Cuentas, activos y patrimonio

**Feature Branch**: `claude/010-cuentas-activos-patrimonio-docs` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5)

**Created**: 2026-12-12

**Status**: Specify, Clarify, Plan y Tasks con el GO definitivo de GPT (12 de diciembre de 2026, PR #182, HEAD `6f033bc`); ADR-023 **Aceptado** ese día; el merge del PR documental cierra T000. **Clarify hecho** el 12 de diciembre de 2026: los fundadores eligieron la opción (a), la recomendada, en las quince marcas (C-1 a C-15; «Session 2026-12-12 · Clarify»), registradas en el maestro como la **decisión 37** (C-*n* es la 37.*n*). Un solo PR documental con Specify, Clarify, Plan y Tasks (decisión 34.27.6; nota de ADR-012 §3.1). Spec abierta por el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6): `speckit_new_target` dio `OK: destino libre … (número 010)`, `create-new-feature.sh --number 010 --short-name cuentas-activos-patrimonio` creó la plantilla, y `speckit_check` y `speckit_scope` dieron `OK` el 12 de diciembre de 2026. **`/speckit-specify` no se invocó**: la skill no se puede invocar desde un agente (`disable-model-invocation`) y esta spec la escribió a mano la sesión de documentación, por encargo del gestor, con la forma de la 009. Si el gestor quiere la invocación humana de ADR-012, se hace sobre este mismo directorio antes del merge.

**Input**: Encargo del gestor del 12 de diciembre de 2026, a partir de la decisión 28 (28.3, 28.8, 28.9, 28.11, 28.16), la 32, la 34.27, la 34.28 y la 35, la propuesta de los fundadores (C.1 a C.4, C.7, C.8, §4, §8.3, §8.5 y §8.6) y el análisis (§4 fila «K», §6 ADR-f, ADR-g, ADR-h y ADR-j, §7). Resumen:

> Cuentas, activos y patrimonio. Una capa nueva y opcional para responder una pregunta: **¿cuánto tenemos y cuánto debemos, a la fecha de cada dato?** Cuentas, productos financieros y bienes declarados con su fecha, las deudas (los créditos de la 009 y otras deudas declaradas) y el patrimonio neto en Yo y en Nosotros. Quien no registra nada ve Juntia igual que hoy. No es contabilidad, ni conexión bancaria, ni una cifra de dinero disponible.

> **Qué es este documento.** Dice **qué** construye Cuentas, activos y
> patrimonio y **por qué**. **No decide nada nuevo**: lo decidido se cita; lo que
> no lo estaba se marcó `[NEEDS CLARIFICATION]` y Clarify lo resolvió. Jerarquía: maestro (§15
> prevalece) > ADR > paquete de `docs/design/` y `docs/CONVENTIONS.md` > esta spec
> (`AGENTS.md` §2). La propuesta y el análisis (`docs/propuestas/`) **no son
> autoridad**. En este archivo `[P]` significa **propuesta** y `[V]`
> **verificación pendiente** (maestro §15.9).
>
> **Desviación de la plantilla, a propósito.** Como en la 003 a la 009, hay más
> de tres `[NEEDS CLARIFICATION]` (quince): lo no decidido fue a los fundadores en
> lugar de resolverse en la spec. Están resueltas en «Session 2026-12-12 · Clarify». Este bloque es más ancho que el de la 009
> (cuentas, bienes, deudas y su suma), y la propuesta deja abiertas muchas
> preguntas de alcance; cada marca es una decisión de producto, no de
> implementación.
>
> **Proporcionalidad (34.27.5).** Esta spec se escribe para dos personas que
> comparten la app. **Bloquean la aceptación:** la exactitud financiera, la
> privacidad directa, la seguridad esencial, la integridad y la recuperación y
> la calidad visual a 390 y 1440 px. Lo que solo importa para abrir Juntia al
> público está en «Nivel C» y no bloquea.
>
> **Contexto de fase.** MVP-1 declarado (nivel A, 2 de diciembre de 2026).
> Planes (006), Recurrentes y calendario (007) y la Distribución mensual (008)
> están en producción; Créditos y deudas (009) quedó aceptada con salvedades el
> 12 de diciembre de 2026 y está en producción (decisión 36). Esta es la quinta
> spec de la hoja de ruta de la 28.3 y la spec en documentación activa (28.18).
> Nada se implementa hasta que se mergee su PR documental y se acepte ADR-023
> (decisión 37, «Lo que esta decisión no autoriza»). **Esta spec no habilita
> nada sobre el uso con datos reales**, que rige la 34.28: con el uso real ya
> empezado, cada migración de esta spec exige copia previa real y el «sí» de un
> fundador (32.4).
>
> **Sin cifras reales.** El repositorio es público. Todos los importes y fechas
> de los ejemplos son **ficticios** e inventados aquí; ninguno sale de
> `docs/propuestas/`.

### Fuentes que aplica

| Fuente | Qué aporta a Cuentas, activos y patrimonio |
| --- | --- |
| Maestro §2.3, §2.4 y DEC-R17 | Privacidad por defecto, también en agregados; nunca «disponible», «te alcanza» ni «puedes pagarlo»; sin rentabilidades ni inversión real |
| Maestro §5.1 y §15.4 (DEC-G04) | Las métricas existentes no se rebautizan ni cambian; `total_destinado_neto` nunca es «Total gastado» |
| Maestro §5.2 y ADR-002 | Unidades menores (`bigint`), pesos enteros en COP, mayor residuo con desempate estable, `America/Bogota` |
| Maestro §5.4 y ADR-007 | Correcciones auditadas: anular, no borrar en silencio |
| Maestro §5.6 (DEC-G01, DEC-G03) | Una meta no es una cuenta bancaria; una reserva no prueba saldo ni liquidez |
| Maestro §7.3 y §7.4 | Lo que no es un gasto no se inserta en `transactions`; el ingreso es privado; RLS por dueño o membresía |
| Maestro §15.3 y §15.5 | La navegación no gana destinos; pareja de dos; edición concurrente sin sobrescritura silenciosa |
| Decisión 28.8 | Lo nuevo vive en Plan; el lugar del patrimonio se evalúa con comps; avisos solo dentro de la app |
| Decisión 28.9 | Ingreso privado en v1; ADR-f y ADR-j pendientes; el ingreso compartido se revisa antes de esta spec |
| Decisión 28.11 | Privado por defecto, sin «total del hogar»; los agregados compartidos solo usan lo compartido |
| Decisión 28.16 | Umbrales de desactualización por tipo, visibles y calibrables |
| Decisión 28, «Lo que no cambia» | Tener cuentas con fecha es un prerrequisito que por sí solo no demuestra liquidez |
| Decisiones 32.2, 32.3 y 32.4 | K se valida con datos ficticios; su observación con datos reales (un ciclo de actualización de saldos) va al nivel B; copia previa a cada migración |
| Decisiones 34.27 y 34.28 | Criterios proporcionales, un PR documental, Nivel C propio; uso real tras la 008 |
| Decisión 35 (35.1, 35.2, 35.3, 35.4) | La cuota no cambió ninguna métrica; sacar el capital del consumo quedó para esta spec; qué es un crédito; Yo XOR Nosotros con responsabilidad informativa |
| ADR-010 | El ledger de metas y el gasto con meta no cambian |
| ADR-011 y `docs/TESTING.md` | Cada invariante en su capa más baja; tope de 6 specs E2E, ocupado |
| ADR-013 | Tablas controladas, escrituras por funciones, idempotencia, auditoría |
| ADR-021 | La Distribución mensual y su lista cerrada de destinos no cambian sin enmienda |
| ADR-022 §7 y §10 | El saldo de cada crédito sale de `creditBalanceAt`; en Yo, la parte acordada de lo de Nosotros nunca se suma como «lo que debemos» |

## Clarifications

### Session 2026-12-12 · Clarify

La sesión de la spec preparó quince preguntas cerradas, una por marca, con una
opción recomendada (a) y su razón ([clarify-preguntas.md](clarify-preguntas.md),
que queda como registro), y el gestor las llevó a los fundadores. Respondieron el
12 de diciembre de 2026, y el gestor transmitió su texto a esta sesión.
`/speckit-clarify` no se invocó: las respuestas se registran aquí a mano, como en
la 007 a la 009. Respuesta literal, para las quince:

> «y sobre las decisiones vamos con las recomendadas tuyas»

Es decir, **C-1 a C-15, todas en la opción (a)**. El maestro las registra como
la **decisión 37** (37.1 a 37.15, en el mismo orden: C-*n* es la 37.*n*); donde
esta spec cita una C-*n*, la autoridad es la 37.*n*.

| # | Marca | Opción (a) elegida | Lo que queda |
| --- | --- | --- | --- |
| C-1 | FR-020 · ¿De dónde sale el saldo de una cuenta? | **Declarado**, como una foto con fecha; ningún movimiento lo mueve y ninguna foto crea un gasto, un ingreso ni un ajuste | FR-020, FR-021 |
| C-2 | FR-002 · ¿Qué se puede registrar en v1? | Tres clases con listas cortas y cerradas: cuentas y productos financieros, bienes y deudas. Solo COP; sin unidades, precios ni rentabilidades | FR-002, FR-010, FR-012 |
| C-3 | FR-031 · ¿Otras deudas que no son créditos de la 009? | Sí, como «otra deuda» con saldo declarado y fecha, sin tabla, interés ni abonos; aviso de posible doble conteo con un crédito | FR-031 |
| C-4 | FR-050 · ¿Elementos de Nosotros? | Yo **o** Nosotros desde que se crea, como metas y créditos (35.3), sin conversión; los dos actualizan con autor, sin segunda aprobación; **participación** informativa, 50/50 por defecto | FR-050 a FR-052 |
| C-5 | FR-053 · ¿Cómo se ve lo de Nosotros en Yo? | «Tu parte de lo de Nosotros» **aparte y sin sumarla** a lo propio (como ADR-022 §7); sin indicadores combinados | FR-053, FR-054 |
| C-6 | FR-060 · ¿Metas y cuentas? | Ninguna relación en v1; las metas no se suman al patrimonio, con nota fija | FR-060 |
| C-7 | FR-033 · ¿Vínculo bien–crédito? | Sí, informativo, del mismo contexto y a lo sumo un bien por crédito; no cambia ninguna suma | FR-033, FR-081 |
| C-8 | FR-034 · ¿Qué valor cuenta? | El valor estimado actual; el inmueble sobre planos, por lo pagado hasta hoy, con el precio final informativo y fuera de la suma; lo que falta pagarle a la constructora no es deuda | FR-034 a FR-036 |
| C-9 | FR-022 · ¿Transferencias entre cuentas? | No como movimiento en v1; se ve actualizando las dos fotos | FR-022 |
| C-10 | FR-061 · ¿Sale el capital de la cuota del consumo? | **No**: ninguna métrica cambia; el patrimonio refleja el capital como menos deuda | FR-061 |
| C-11 | FR-062 · ¿Ingreso compartido y arriendos? | No: el ingreso sigue privado (§7.3); ADR-j y la rentabilidad de los inmuebles de inversión pasan a Flujo y liquidez | FR-062 |
| C-12 | FR-024 · ¿Liquidez de cada cuenta? | Un dato descriptivo de disponibilidad por cuenta («a la vista», «con vencimiento», «de difícil disponibilidad»), que agrupa y nunca suma un «disponible» | FR-024 |
| C-13 | FR-040 · ¿Umbrales de desactualización? | 30 días cuentas a la vista y efectivo; 90 días CDT, fondos, pensiones, bolsa y otros productos; 30 días otras deudas; 12 meses (365 días) bienes; calibrables (28.16) | FR-040 a FR-042 |
| C-14 | FR-055 · ¿Evolución del patrimonio? | En v1, la foto de hoy y el historial de cada elemento; la gráfica, después | FR-055 |
| C-15 | FR-003 · ¿Dónde vive y cómo se llama? | «Patrimonio» en `/plan/patrimonio`, con «Cuentas», «Bienes» y «Deudas»; Inicio no cambia; los nombres se confirman con los comps | FR-003, FR-004 |

**Comprobaciones tras Clarify** (sin decisión nueva):

- **Ningún peso contado dos veces (FR-064).** Las fotos no son movimientos; un
  crédito resta una vez como deuda; el vínculo con un bien solo agrupa; las metas
  no suman.
- **Ninguna métrica cambia (C-10, C-11).** No hace falta un ADR de métricas ni
  ADR-j; §5.1, DEC-G04, §7.3, ADR-010, ADR-021 y ADR-022 no se enmiendan.
- **Sin cifra de «disponible» (C-12).** La política de inferencia de DEC-R17
  sigue siendo de Flujo y liquidez.

**Efecto documental:** ADR-023 · Cuentas, bienes y patrimonio, escrito sobre estas
opciones, quedó **Aceptado** el 12 de diciembre de 2026 con el GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`. El
maestro lo registra en la decisión 37.

### Lo que ya está decidido y esta spec no reabre

- Privado por defecto y sin «total del hogar» (28.11).
- Umbrales de desactualización por tipo (28.16); Clarify solo fija los valores iniciales.
- Ninguna cifra de dinero «disponible» sin la política de inferencia de DEC-R17, que no es de esta spec (28, «Lo que no cambia»).
- Qué es un crédito con tabla (28.14, 35.2) y su motor (ADR-022): esta spec lo lee y no lo recalcula.
- La cuota del crédito es un gasto real (28.10, 35.1), y ninguna métrica cambia: el patrimonio refleja el capital como menos deuda (decisión 37.10).
- La Distribución mensual no cambia (35.7; ADR-021).
- La validación con datos ficticios y la observación con datos reales en el nivel B (32.2, 32.3).
- Método de la 34.27.6 y tope E2E (28.13).

## User Scenarios & Testing *(mandatory)*

Personas ficticias: **Ana** y **Beto**, pareja. Todos los importes son ficticios.

### User Story 1 - Registrar mis cuentas y ver cuánto tengo (Priority: P1)

Ana registra su cuenta de ahorros, su efectivo y un CDT, cada uno con su saldo y la fecha, y ve el total de lo que tiene, con la fecha de cada dato.

**Why this priority**: Es la primera mitad de la pregunta («¿cuánto tenemos?») y la entrada de todo lo demás.

**Independent Test**: Registrar tres cuentas ficticias y comprobar que el total coincide al peso con la suma esperada y que cada saldo muestra su fecha.

**Acceptance Scenarios**:

1. **Given** Ana no tiene cuentas, **When** abre Patrimonio, **Then** ve un estado vacío que explica para qué sirve, sin cifras ni «$0» (DEC-R01), y la acción para registrar la primera.
2. **Given** tres cuentas con saldo, **When** Ana mira Patrimonio, **Then** ve cada saldo con su fecha y la suma de sus cuentas, rotulada como suma de saldos declarados y nunca como dinero disponible (DEC-R17).
3. **Given** una cuenta registrada sin saldo todavía, **When** Ana mira la suma, **Then** la cuenta aparece «sin saldo» y no suma como $0.
4. **Given** las cuentas registradas, **When** Ana mira Inicio, Actividad, Balance, presupuestos, Análisis, la distribución o sus metas, **Then** ninguna cifra cambió por haberlas registrado.

---

### User Story 2 - Actualizar un saldo sin inventar movimientos (Priority: P1)

Ana actualiza el saldo de su cuenta de ahorros. El historial conserva el anterior y nada aparece como gasto ni como ingreso.

**Why this priority**: Mantener los saldos sin convertirlo en una carga ni fabricar movimientos es la condición para que la foto sirva (propuesta §8.3).

**Independent Test**: Escribir un saldo nuevo, comprobar que es el vigente, que el anterior sigue en el historial y que ninguna métrica cambió.

**Acceptance Scenarios**:

1. **Given** una cuenta con saldo, **When** Ana escribe uno nuevo con la fecha de hoy (FR-020, C-1), **Then** el nuevo es el vigente, el anterior queda en el historial y no se crea ningún gasto, ingreso ni ajuste.
2. **Given** un saldo escrito por error, **When** Ana lo anula, **Then** vuelve a regir el anterior y la anulación queda auditada (ADR-007).
3. **Given** varias cuentas con saldos viejos, **When** Ana abre «Revisar saldos», **Then** ve todas las desactualizadas en una sola hoja, escribe los saldos nuevos o confirma los que no cambiaron, y guarda de una vez.
4. **Given** un saldo con fecha futura, **When** Ana intenta guardarlo, **Then** se rechaza: una foto es de hoy o del pasado.

---

### User Story 3 - Registrar un bien y su deuda, y ver el patrimonio neto (Priority: P1)

Ana registra su vehículo por su valor estimado y lo vincula con el crédito del vehículo que ya tiene en Créditos. Ve lo que tiene, lo que debe y el patrimonio neto.

**Why this priority**: Es la pregunta completa («¿cuánto tenemos y cuánto debemos?») y lo que justifica la spec.

**Independent Test**: Con datos ficticios, comprobar que activos, deudas y patrimonio neto coinciden al peso con la suma esperada, y que el saldo del crédito es el que da el motor de la 009 a la fecha.

**Acceptance Scenarios**:

1. **Given** un vehículo con valor estimado y un crédito de la 009, **When** Ana mira Patrimonio, **Then** ve el total de lo que tiene (cuentas y bienes, rotulado «Lo que tienes», como fijó el comp 10·1; FR-087), sus deudas y el patrimonio neto, con la fecha de cada dato; el saldo del crédito se rotula como «según la tabla» o «según el extracto», según su origen (009, FR-056).
2. **Given** el crédito vinculado al vehículo (FR-033, C-7), **When** Ana abre el vehículo, **Then** ve su valor, el saldo del crédito y la diferencia, rotulada como estimada; el patrimonio neto no cambia por el vínculo.
3. **Given** un patrimonio neto negativo, **When** Ana lo mira, **Then** se muestra con su signo y en tono neutro, sin alarmas ni culpa.
4. **Given** un crédito ya pagado o uno archivado, **When** Ana mira las deudas, **Then** no suma, por su estado, aunque el archivado no esté pagado (FR-030); un bien o una cuenta archivados tampoco.

---

### User Story 4 - Lo de Nosotros (Priority: P2)

Ana y Beto tienen una vivienda y un CDT de los dos. Los dos los ven en Nosotros, con la participación de cada uno.

**Why this priority**: Es el caso principal de los fundadores y toca la privacidad; su forma la fijan las decisiones 37.4 y 37.5.

**Independent Test**: Con tres cuentas ficticias, lo de Nosotros lo ven solo Ana y Beto, y lo de Yo de cada uno no aparece en Nosotros ni por agregados.

**Acceptance Scenarios**:

1. **Given** una vivienda de Nosotros con participación 50/50 (FR-050, C-4), **When** Beto la abre, **Then** ve lo mismo que Ana: el valor, la parte de cada uno rotulada como acuerdo informativo y cada foto con su autor. Balance no cambia.
2. **Given** que Ana tiene además una cuenta de Yo, **When** Beto mira el patrimonio de Nosotros, **Then** no hay ninguna pista de esa cuenta: ni en totales, recuentos, errores, vínculos ni exportación.
3. **Given** el patrimonio de Yo de Ana, **When** lo mira (FR-053, C-5), **Then** ve lo suyo y, en un bloque aparte, «tu parte de lo de Nosotros», sin sumarlos en una sola cifra.
4. **Given** que Ana y Beto editan a la vez la participación de un bien de Nosotros, **When** el segundo guarda, **Then** recibe un aviso de conflicto y nada se sobrescribe en silencio (§15.5).

---

### User Story 5 - Un inmueble sobre planos y otras deudas (Priority: P2)

Ana y Beto pagan la cuota inicial de un apartamento sobre planos y tienen un saldo en una tarjeta de crédito.

**Why this priority**: Son los dos casos en los que el patrimonio sale mal si se cuenta de más o de menos (propuesta C.4; C-3, C-8).

**Independent Test**: El inmueble cuenta por lo pagado y no por el precio final; el saldo de la tarjeta resta una sola vez.

**Acceptance Scenarios**:

1. **Given** un inmueble sobre planos (FR-034, C-8), **When** registran lo pagado hasta hoy, **Then** cuenta por ese valor; el precio del inmueble terminado se ve como dato informativo y no se suma.
2. **Given** una tarjeta con saldo (FR-031, C-3), **When** la registran como otra deuda con su saldo y fecha, **Then** resta del patrimonio, con su fecha y sin interés ni tabla.
3. **Given** que intentan registrar como otra deuda algo que ya es un crédito de la 009 del mismo contexto, **When** guardan, **Then** Juntia avisa del posible doble conteo, sin bloquear.
4. **Given** un inmueble sobre planos en el contexto (FR-036, decisión 37.8), **When** intentan registrar como otra deuda lo que falta pagarle a la constructora, **Then** Juntia avisa, sin bloquear, que ese saldo no se registra como deuda porque el inmueble ya cuenta solo lo pagado.

---

### User Story 6 - Saber qué está viejo (Priority: P2)

Ana ve qué datos de su patrimonio están desactualizados y cuántos.

**Why this priority**: Una foto vieja que parece actual es el riesgo principal de esta capa (análisis §7.4).

**Independent Test**: Con fotos de distintas fechas, las que pasan su umbral por tipo se marcan, y el patrimonio dice cuántos datos usa desactualizados.

**Acceptance Scenarios**:

1. **Given** un saldo de ahorros de hace 45 días y una vivienda valorada hace 5 meses (FR-040, C-13), **When** Ana mira Patrimonio, **Then** el saldo se marca desactualizado y la vivienda no.
2. **Given** datos desactualizados, **When** Ana mira el patrimonio neto, **Then** sigue sumándolos con su fecha y dice cuántos lo están, sin ocultarlos ni ponerlos en cero.

---

### User Story 7 - Uso a 390 y a 1440 px (Priority: P2)

Ana usa Patrimonio en el teléfono y Beto en el escritorio.

**Why this priority**: La calidad visual a 390 y 1440 px bloquea la aceptación (34.27.5).

**Independent Test**: Recorrer US1 a US6 en los dos anchos, en claro y oscuro, con teclado y lector de pantalla.

**Acceptance Scenarios**:

1. **Given** 390 px, **When** Ana recorre el patrimonio, **Then** se lee sin scroll horizontal de la página y cada cifra conserva su fecha.
2. **Given** 1440 px, **When** Beto abre Patrimonio, **Then** ve una composición de escritorio, no el móvil estirado.
3. **Given** movimiento reducido, **When** Ana revisa saldos en lote, **Then** todo funciona sin animaciones expresivas.

### Edge Cases

- **Elemento sin ninguna foto:** aparece «sin saldo» o «sin valor» y no suma; nunca $0 (DEC-R01). Un 0 escrito sí es un saldo declarado de $0.
- **Sin deudas vigentes** (ninguna registrada, o todos los créditos pagados o archivados): las deudas son «ninguna», no $0, y el neto es igual a lo que tienen (FR-073). Una otra deuda declarada en $0 sí da deudas de $0.
- **Lo que falta pagarle a la constructora** de un inmueble sobre planos: no se registra como deuda; si se intenta, Juntia avisa sin bloquear (FR-036; caso P8b).
- **Dos fotos con la misma fecha:** rige la registrada después; las dos quedan en el historial.
- **Foto con fecha pasada, anterior a la vigente:** se guarda en el historial y no cambia la vigente.
- **Foto anulada:** vuelve a regir la anterior no anulada; si no queda ninguna, el elemento vuelve a «sin saldo».
- **Saldo negativo de una cuenta** (sobregiro): no se admite en una cuenta; un sobregiro se registra como otra deuda (C-3). Una otra deuda tampoco es negativa.
- **Eliminar un elemento con fotos:** equivale a archivarlo; deja de sumar y conserva el historial.
- **Crédito de la 009 pagado o archivado:** no suma como deuda, por su estado; uno archivado puede no estar pagado (FR-030).
- **Crédito vinculado a un bien que se archiva:** el vínculo se conserva en el historial y deja de mostrarse.
- **Patrimonio neto negativo:** se muestra con su signo, en tono neutro.
- **Producto en otra moneda:** se declara por su equivalente en pesos a la fecha, con una nota (C-2).
- **Participación con residuo:** las partes de cada persona suman exactamente el valor (mayor residuo, ADR-002), también para un bien de más de $999.999.999 (FR-051; caso P5b).
- **Sin pareja activa:** no hay elementos de Nosotros que crear; la salida de la pareja no existe en P0 (ADR-003) y queda pendiente.
- **Muchos elementos:** la pantalla se lee igual con uno que con treinta.

## Requirements *(mandatory)*

### Functional Requirements

#### Existencia y alcance (propuesta §8.6)

- **FR-001**: Patrimonio es opcional. Sin elementos, ninguna pantalla existente cambia y Patrimonio muestra un estado vacío sin cifras (DEC-R01).
- **FR-002**: En v1 se registran tres clases, con listas de tipos cortas y cerradas: cuentas y productos financieros (ahorros, corriente, efectivo, CDT, fondo de inversión, pensión voluntaria, inversión en bolsa y otro), bienes (vivienda, inmueble de inversión, inmueble sobre planos, vehículo y otro) y deudas (los créditos de la 009 y otras deudas declaradas). Sin unidades, precios, rentabilidades ni multimoneda (C-2).
- **FR-003**: Vive en «Patrimonio», ruta hija de Plan (`/plan/patrimonio`), con tres secciones: «Cuentas», «Bienes» y «Deudas»; Deudas enlaza a Créditos (`/plan/creditos` no se mueve). La navegación no gana destinos (§15.3) e Inicio no cambia (C-15).
- **FR-004**: Los nombres visibles se confirman con los comps, aprobados el 12 de diciembre de 2026 con el literal «Sí, con las (a)» (decisión 39; PR #185; [design-comps.md](design-comps.md)), y entran en `docs/GLOSSARY.md` en el PR B, como la 28.7. «Cuentas» no se confunde con «Mi cuenta» (`/cuenta`).
- **FR-005**: Estados de un elemento: activo y archivado. Eliminar un elemento con fotos equivale a archivarlo; uno archivado no suma y conserva su historial.

#### Datos de cada elemento

- **FR-010**: Cada elemento tiene nombre, clase, tipo de una lista cerrada, contexto (Yo o Nosotros) y una nota opcional (C-2). Las clases y los tipos son los de FR-002 (decisión 37.2).
- **FR-011**: Titularidad legal, como texto informativo opcional, distinta de la participación (propuesta C.4; C-4).
- **FR-012**: Los importes se escriben en pesos enteros y se guardan en unidades menores (ADR-002). Solo COP (§5.2). Una foto admite hasta $999.999.999.999, por encima del tope de un gasto o de un crédito ($999.999.999), y se escribe, edita y actualiza en lote con exactitud en todo ese rango, con una variante de la entrada monetaria que no sube el tope de las demás (Plan, R11).

#### El saldo y las fotos (ADR-f)

- **FR-020**: El saldo de una cuenta y el valor de un bien se declaran con su fecha; Juntia no los deriva de los movimientos: cada uno es una foto declarada con fecha (C-1). Ninguna foto crea un gasto, un ingreso, un aporte ni un ajuste.
- **FR-021**: Las fotos son de solo inserción: corregir es anular (ADR-007) o escribir otra. Rige la foto no anulada con la fecha más reciente; entre las del mismo día, la registrada después (`created_at`), y si también coinciden, la de `id` mayor, para que el resultado sea siempre determinista. No se admiten fechas futuras. Anular una foto **no** anula los «sin cambio» que la confirmaron: estos siguen vigentes con el mismo importe y, si también están mal, se anulan aparte (revisión del PR #186).
- **FR-022**: Mover dinero entre cuentas propias no es un gasto ni un ingreso, y en v1 no existe como movimiento: se ve actualizando los dos saldos (C-9). La transferencia entre la pareja sigue sin representarse (28.9).
- **FR-023**: Una cuenta no admite saldo negativo; un sobregiro se registra como deuda (C-3). Un 0 escrito es un saldo declarado de $0, distinto de «sin saldo».
- **FR-024**: Ninguna pantalla muestra una cifra de dinero «disponible» o de «liquidez» (DEC-R17). Cada cuenta lleva un dato descriptivo de **disponibilidad**: «a la vista», «con vencimiento» (con su fecha) o «de difícil disponibilidad». Valor por defecto, solo donde la decisión 37.12 lo da: «a la vista» en ahorros, corriente y efectivo; «con vencimiento» en el CDT; «de difícil disponibilidad» en la pensión voluntaria y en otro producto. El fondo de inversión y la inversión en bolsa **no tienen valor por defecto**: la persona lo elige, y mientras no lo haga se ve «sin indicar». Sirve para agrupar, nunca suma un «disponible» y no cambia el umbral de desactualización (FR-040) (C-12).
- **FR-025**: «Revisar saldos» reúne en una hoja los elementos desactualizados o todos los del contexto; cada uno se actualiza con un importe nuevo o se confirma sin cambio (una foto nueva con el mismo importe y la fecha de hoy), y se guarda de una vez. **«Sin cambio» confirma una foto concreta**: lleva el identificador de la foto vigente que la persona vio al abrir la hoja. Si, antes de guardar, esa foto dejó de ser la vigente (la pareja escribió un saldo nuevo o la anuló), la base rechaza el lote entero sin escribir nada; Juntia avisa en esas filas, muestra el saldo vigente nuevo para revisarlo y **conserva los demás borradores del lote**. Un importe nuevo escrito a mano nunca se rechaza porque exista otra foto (Plan, R3).

#### Deudas y bienes

- **FR-030**: Las deudas del patrimonio incluyen los créditos de la 009 del contexto con estado activo, con el saldo de capital a la fecha que da `creditBalanceAt` (ADR-022 §10) y su origen rotulado: «según la tabla, con pagos puntuales» o «según el extracto» (009, FR-056). Esta spec no recalcula ni cambia ningún crédito. Un crédito pagado o **archivado** se excluye **por su estado**: archivarlo no significa que esté pagado, y su saldo según la tabla puede no ser cero; es la decisión de producto vigente y esta spec no la cambia.
- **FR-031**: Además de los créditos, se pueden registrar otras deudas con su saldo declarado y fecha, sin tabla, interés ni abonos: una tarjeta o una deuda informal (C-3). Si se registra como otra deuda algo con el mismo nombre que un crédito del mismo contexto, Juntia avisa sin bloquear. El aviso es **una ayuda, no una garantía**: compara nombres, así que una deuda con otro nombre no avisa, y no impide registrar dos veces lo mismo. El aviso lo calcula una función pura del dominio solo con los créditos del mismo contexto que quien escribe ya puede leer, así que nunca considera lo privado del otro (Plan, R10).
- **FR-032**: Un bien cuenta en el patrimonio por su valor declarado vigente. Una valorización es una foto nueva y nunca un ingreso ni un movimiento.
- **FR-033**: Un crédito de la 009 se puede vincular con un bien del mismo contexto, a lo sumo un bien por crédito. Es informativo: el bien muestra su valor menos el saldo, rotulado como estimado, y no cambia ninguna suma (C-7). El vínculo no cambia el crédito (ADR-022 no se toca).
- **FR-034**: Un bien cuenta por su valor estimado actual, con el valor de compra opcional e informativo. Un inmueble sobre planos cuenta por lo pagado hasta hoy; el precio del inmueble terminado es informativo y no suma (C-8).
- **FR-035**: Las cuotas iniciales de un inmueble sobre planos siguen siendo gastos reales o gastos con meta (28.10). El bien solo refleja lo pagado como su valor declarado; no reclasifica ni vincula esos gastos.
- **FR-036**: Lo que falta pagarle a la constructora de un inmueble sobre planos **no se registra como deuda**: el inmueble cuenta solo lo pagado (FR-034), y registrar además el saldo pendiente restaría un dinero que el bien nunca sumó (caso P8b: el neto pasaría de $42.000.000 a −$226.000.000). Si en un contexto con un inmueble sobre planos activo se crea una otra deuda, Juntia lo recuerda con un aviso, **sin bloquear**; el aviso sale de la misma función que el de FR-031 (Plan, R10).

#### Desactualización (28.16)

- **FR-040**: Cada tipo de elemento tiene un umbral de desactualización, visible y calibrable con evidencia de uso. El umbral depende **solo del tipo** (`item_type`), nunca de la disponibilidad (FR-024). Valores iniciales (decisión 37.13):

  | Tipos | Umbral |
  | --- | ---: |
  | ahorros, corriente, efectivo | 30 días |
  | CDT, fondo de inversión, inversión en bolsa, pensión voluntaria, otro producto | 90 días |
  | toda otra deuda (clase deuda) | 30 días |
  | todo bien (clase bien) | 365 días |

  Un dato está desactualizado cuando han pasado más días que el umbral.
- **FR-041**: Todo dato declarado muestra su fecha. Uno desactualizado lleva además una marca que no depende solo del color.
- **FR-042**: Un dato desactualizado sigue sumando con su fecha; el patrimonio dice cuántos de sus datos lo están. Nunca se oculta ni se pone en cero.
- **FR-043**: El saldo calculado de un crédito no se desactualiza; su saldo del extracto sigue el umbral de la 009 (35.4). Patrimonio muestra la marca del crédito tal como la da la 009.
- **FR-044**: Los avisos de desactualización son solo dentro de la app (28.8): la marca, el recuento y «Revisar saldos». Sin notificaciones.

#### Nosotros, participación y la vista de Yo (28.11; §15.5)

- **FR-050**: Cada elemento es de Yo **o** de Nosotros desde que se crea, como las metas y los créditos (35.3), sin conversión en v1. Uno de Nosotros lo ven y lo actualizan los dos, con autor, sin segunda aprobación (C-4).
- **FR-051**: Un elemento de Nosotros declara la **participación** de cada integrante en porcentajes enteros que suman 100 (por defecto 50/50). Es **solo informativa**: muestra la parte de cada uno, nunca crea deuda en Balance y no cambia la titularidad legal (FR-011). Las partes se calculan por elemento, en pesos enteros, con mayor residuo y el desempate de ADR-002, y suman exactamente el valor. El reparto **no tiene el tope de un gasto** ($999.999.999): un bien puede valer más y su parte se calcula igual (caso P5b; Plan, R5).
- **FR-052**: Cada foto de un elemento de Nosotros lleva su autor y no cambia la participación; solo una edición explícita, auditada y con aviso de conflicto, la cambia.
- **FR-053**: El patrimonio de Yo muestra lo propio y, aparte, «tu parte de lo de Nosotros», **sin sumarlas** en una sola cifra, como ADR-022 §7. Sin indicadores combinados («nivel de endeudamiento», «% del ingreso») (C-5). La parte de los créditos de Nosotros sale de la responsabilidad acordada (35.3).
- **FR-054**: El patrimonio de Nosotros usa solo elementos y créditos de Nosotros. No existe un «total del hogar» que combine lo privado de los dos (28.11).
- **FR-055**: La pantalla muestra el patrimonio a hoy y el historial de fotos de cada elemento. La gráfica de evolución no entra en v1 (C-14).

#### Métricas y no doble conteo (§5.1; DEC-G04)

- **FR-060**: Las metas no se suman al patrimonio ni se vinculan a cuentas, con la nota fija «Tus metas son apartados dentro de este dinero; no se suman» (C-6); en Nosotros, «Las metas de ustedes son apartados dentro de este dinero; no se suman» (decisión 39.6, comp 10·1). ADR-010 y DEC-G04 no cambian.
- **FR-061**: **Ninguna métrica existente cambia**: `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, presupuestos, Análisis y la distribución dan lo mismo con o sin patrimonio. El capital de la cuota no sale del consumo: el patrimonio lo refleja como menos deuda (C-10; 28.10, 35.1).
- **FR-062**: El ingreso sigue privado (§7.3). ADR-j (ingreso compartido), los arriendos y la rentabilidad de los inmuebles de inversión pasan a Flujo y liquidez (C-11).
- **FR-063**: Ninguna escritura de esta spec inserta en `transactions`, `transaction_allocations`, `goal_ledger_entries`, `recurring_*`, `budgets`, `distribution_*` ni en las tablas de créditos.
- **FR-064**: Un mismo peso nunca se cuenta dos veces: un elemento suma una vez en su contexto; un crédito resta una vez como deuda; un bien vinculado a su crédito no resta el crédito otra vez; las metas no suman (FR-060). Esto es del **cálculo**: lo que la persona declara dos veces (una otra deuda que repite un crédito con otro nombre) suma dos veces; los avisos de FR-031 y FR-036 ayudan a evitarlo sin garantizarlo.
- **FR-065**: `total_destinado_neto` no se rebautiza ni se presenta como «Total gastado» (DEC-G04); el patrimonio neto no es una métrica de consumo y nunca se compara con el gasto del mes.

#### Cálculo del patrimonio

- **FR-070**: Para un contexto y una fecha: **activos** = suma de los valores vigentes de las cuentas y los bienes activos del contexto con al menos una foto; **deudas** = suma de los saldos de los créditos activos del contexto a esa fecha (FR-030) y de las otras deudas vigentes (FR-031); **patrimonio neto** = activos − deudas. Puede ser negativo.
- **FR-071**: El cálculo es una función pura del dominio, determinista y sin aritmética de punto flotante; las mismas entradas dan siempre el mismo resultado. No se guarda: se calcula al leer. **Unidad del dominio: pesos enteros en `bigint`**, como el dominio de créditos (`creditBalanceAt` y `creditShares` ya dan pesos). Las conversiones viven **solo en la frontera** (`src/lib/db/net-worth.ts`): al leer, `amount_minor` ÷ 100 (exacto: las fotos son múltiplos de 100); al escribir, pesos × 100; la interfaz formatea con `formatMoney` a partir de pesos × 100. Ningún módulo del dominio recibe ni devuelve unidades menores.
- **FR-073**: **Sin deudas vigentes** (ninguna otra deuda activa con foto y ningún crédito activo del contexto), las deudas son «ninguna», no 0, y el neto es igual a lo que tienen; lo mismo para lo que tienen sin ninguna cuenta ni bien con foto. «Ninguna» vale 0 solo dentro de la resta del neto. Con alguna deuda vigente, las deudas son su suma, aunque sea 0 (una otra deuda declarada en $0). Sin nada que sume en ninguno de los dos lados, el patrimonio muestra su estado vacío (FR-001). Casos P1 y P4b.
- **FR-072**: «Tu parte de lo de Nosotros» (FR-053) suma, elemento por elemento, la parte de la persona según la participación (FR-051) y, en los créditos, según la responsabilidad acordada (35.3), con el mismo redondeo de ADR-002.

#### Privacidad (28.11; análisis §7.2)

- **FR-080**: Un elemento de Yo solo lo lee su dueño. Nada de él llega a Nosotros ni al Yo de la otra persona: ni totales, recuentos, errores, vínculos, avisos ni exportación. Los canales temporales son de nivel C (34.27.1).
- **FR-081**: Un vínculo entre un bien y un crédito solo existe dentro del mismo contexto; un elemento de Yo nunca se vincula con un crédito de Nosotros, ni al revés.
- **FR-082**: Funciona aunque una persona no comparta nada: con todo en Yo, el patrimonio de Nosotros muestra su estado vacío y no una cifra (propuesta §8.5; análisis §7.2, punto 7).
- **FR-083**: Las ediciones simultáneas avisan y no sobrescriben en silencio (§15.5).

#### Copy y tono (DEC-R17; GLOSSARY)

- **FR-085**: Ninguna pantalla dice «disponible», «te alcanza», «puedes gastar», «tienes para» ni afirma liquidez o solvencia, y ninguna recomienda vender, comprar, invertir ni pagar algo. La suma de cuentas se rotula como saldos declarados con su fecha. Sin culpa ni alarmas, también con patrimonio negativo.
- **FR-086**: Los términos nuevos (por ejemplo, «patrimonio neto», «bien», «participación», «revisar saldos», «otra deuda», «sin saldo») entran en `docs/GLOSSARY.md` en el PR B, con los comps aprobados el 12 de diciembre de 2026 con el literal «Sí, con las (a)» (decisión 39; PR #185; [design-comps.md](design-comps.md)).
- **FR-087**: **«Activos» y «pasivos» son términos internos** (dominio, datos, pruebas y esta documentación). Ninguna pantalla los muestra. El rótulo visible del total de cuentas y bienes es **«Lo que tienes» en Yo y «Lo que tienen» en Nosotros**, con «Cuentas y bienes» debajo (comp 10·1; decisión 39.1); «Deudas» ya es el nombre visible de su sección (FR-003). El barrido de copy (SC-005) busca «Activos» y «Pasivos».

#### Ciclo de vida, exportación, borrado, copia y auditoría (ADR-013)

- **FR-090**: Toda escritura es idempotente por intención, va por funciones con `juntia_writer` y deja auditoría de solo inserción. Las que cambian el elemento (nombre, tipo, participación, estado, vínculo) exigen la versión esperada; las fotos, de solo inserción, no la necesitan. **La base es la autoridad**: valida antes de escribir, aunque se la llame directo.
- **FR-091**: Las tablas nuevas entran en la exportación (lo propio y lo de Nosotros, nunca lo privado del otro), en el borrado de cuenta (`scope.sql` y `closure.sql`) y en el ensayo de restauración. El Plan concreta las notas de inventario.
- **FR-092**: La migración es reversible o lleva copia previa real y el «sí» de un fundador (32.4; 34.28).

#### Accesibilidad, responsive y motion

- **FR-100**: 390 y 1440 px diseñados por separado; claro y oscuro; teclado y lector de pantalla; movimiento reducido; estados vacío, de carga y de error (`docs/design/`).
- **FR-101**: Activos, deudas, lo desactualizado, «sin saldo» y lo de Nosotros se distinguen sin depender solo del color.

#### Pruebas y CI (ADR-011; 34.27.6)

- **FR-110**: El cálculo se prueba con pruebas unitarias del dominio sobre los casos sintéticos de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md), con su resultado esperado calculado aparte, y con pruebas de propiedad (las partes suman el valor, el neto es activos menos deudas, determinismo, la foto vigente).
- **FR-111**: El dinero y la privacidad se prueban en pgTAP (RLS, roles, funciones de escritura, fotos de solo inserción, vínculo de mismo contexto).
- **FR-112**: **Ninguna spec E2E nueva**: el tope está en 6 de 6. El flujo principal entra como caso en una spec existente; el Plan elige cuál.
- **FR-113**: Una alerta simple de p95 es el único control de rendimiento.

### Interfaz hacia las specs siguientes (contrato de salida)

Esta spec deja, sin diseñar esas specs:

- **Para Flujo y liquidez:** el saldo vigente de cada cuenta con su fecha, su tipo, su disponibilidad y su vencimiento; las otras deudas con su fecha. La política de inferencia de DEC-R17 y cualquier cifra de liquidez son de esa spec.
- **Para Proyecciones y escenarios:** la función pura del patrimonio a una fecha (FR-070, FR-072) y el historial de fotos de cada elemento, para que el simulador integral no recalcule por su cuenta. **Calcular a una fecha no es reconstruir la historia exacta**: la función usa las fotos de hasta esa fecha, pero con el estado, el tipo, la participación y los vínculos **actuales** de cada elemento, y los créditos con sus condiciones actuales. La 010 no versiona en el tiempo ni las condiciones ni las participaciones; si una spec siguiente necesita la reconstrucción exacta, la decide ella.

Todo sale del mismo dominio. Ninguna de esas specs reimplementa el cálculo del patrimonio ni el de los créditos (ADR-022 §10).

### Patrones de pantalla

| Pantalla o pieza | Patrón | Va a Claude Design |
| --- | --- | --- |
| Lista de cuentas, de bienes y de otras deudas | Reutiliza la lista de Recurrentes, Metas y Créditos | No |
| Estado vacío, de carga y de error | Reutiliza los aprobados | No |
| Formulario de alta y edición de un elemento | Reutiliza los formularios y hojas aprobados | No |
| Hoja de una foto (saldo o valor nuevo, con fecha) | Reutiliza las hojas de Anotar, aportar y saldo del extracto (09) | No |
| Historial de fotos de un elemento | Reutiliza el historial del detalle del crédito (09·1) | No |
| **Resumen del patrimonio**: activos por clase, deudas, patrimonio neto, fechas, lo desactualizado y, en Yo, «tu parte de lo de Nosotros» aparte | **Patrón nuevo** | **Sí** |
| **Revisar saldos**: una hoja con varios elementos, importe nuevo o «sin cambio» por fila, y un solo guardado | **Patrón nuevo** | **Sí** |
| **Bien con su crédito vinculado** (valor, saldo, diferencia estimada) | Patrón nuevo, pequeño | **Sí**, dentro de la misma tanda |

### Nivel C (no bloquea la aceptación; 34.27.5)

Solo importa para abrir Juntia al público:

- canales laterales y temporales (deducir lo privado del otro por tiempos);
- mediciones estadísticas de rendimiento y pruebas de carga;
- laboratorios de dispositivos y compatibilidad amplia de navegadores;
- revisión legal del copy del patrimonio como información y no asesoría;
- patrimonio de terceros o de grupos de más de dos;
- importación de extractos o saldos desde archivos.

**Sí bloquean:** la exactitud financiera (cálculo, redondeo de las partes, invariantes, idempotencia y concurrencia de escritura), la privacidad directa (RLS, roles y que nadie vea lo privado del otro), la seguridad esencial, la integridad y la recuperación (migración reversible o con copia, exportación, borrado y restauración de las tablas nuevas) y la calidad visual a 390 y 1440 px.

### Fuera de alcance (explícito)

Saldos derivados de movimientos y conciliación línea a línea, transferencias como movimiento, conexión bancaria e importación de extractos, unidades, precios y rentabilidad de inversiones, multimoneda y tipos de cambio, valorizaciones automáticas o con fuente externa, rentabilidad y flujo de los inmuebles de inversión, arriendos e ingreso compartido, cualquier cifra de liquidez o «disponible», el fondo de emergencia, proyecciones y escenarios, indicadores combinados (endeudamiento, % del ingreso), cambios en las métricas de §5.1, la gráfica de evolución, cambios en los créditos de la 009, en Metas o en la Distribución mensual, notificaciones push o por correo, IA y recomendaciones. La salida de la pareja no existe en P0 (ADR-003): queda pendiente.

### Key Entities *(conceptuales; la forma la fijan el ADR y el Plan)*

- **Elemento de patrimonio**: cuenta o producto financiero, bien u otra deuda; nombre, clase, tipo, contexto (Yo o Nosotros), titularidad legal, estado y versión; en las cuentas, la disponibilidad y el vencimiento (FR-024); en los bienes, el valor de compra y, en un inmueble sobre planos, el precio final, informativos (FR-034).
- **Foto**: el saldo o el valor declarado de un elemento a una fecha, con autor y anulación auditada; de solo inserción.
- **Participación**: la parte de cada integrante en un elemento de Nosotros (FR-051), informativa.
- **Vínculo bien–crédito**: un bien con un crédito de la 009 del mismo contexto (FR-033).
- **Patrimonio**: no se guarda; se calcula al leer (FR-070 a FR-072).

## Success Criteria *(mandatory)*

### Measurable Outcomes

Todos se verifican con datos ficticios (32.2); la revalidación con datos reales va al nivel B (32.3): la observación longitudinal de K es **un ciclo de actualización de saldos** con los umbrales de C-13, y no bloquea la aceptación.

- **SC-001**: Con los casos sintéticos P1 a P10, con sus variantes P2b, P4b, P5b y P8b, de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md), activos, deudas, patrimonio neto y «tu parte de lo de Nosotros» coinciden con lo esperado al peso en el 100 % de los casos, y las partes de cada elemento de Nosotros suman exactamente su valor.
- **SC-002**: Registrar, actualizar, anular o archivar elementos y fotos deja exactamente iguales (0 diferencias) Inicio, Actividad, Balance, presupuestos, Análisis, la distribución, las metas, los créditos y DEC-G04 (FR-061, FR-063).
- **SC-003**: En las pruebas con tres cuentas, 0 lecturas de un elemento de Yo por la otra persona o por un tercero, por cualquier vía (FR-080).
- **SC-004**: En el 100 % de las ediciones concurrentes simuladas de un elemento de Nosotros, la segunda recibe el aviso y nada se sobrescribe; dos fotos simultáneas quedan las dos en el historial y rige la registrada después.
- **SC-005**: 0 afirmaciones de disponibilidad, liquidez, solvencia o recomendación en los textos de Patrimonio (FR-085), y 0 apariciones visibles de «Activos» o «Pasivos» (FR-087).
- **SC-006**: Una persona registra dos cuentas y un bien y ve su patrimonio neto en menos de 4 minutos a 390 px, sin ayuda.
- **SC-007**: Una persona actualiza cinco saldos desactualizados con «Revisar saldos» en menos de 2 minutos a 390 px (carga de mantenimiento; propuesta §8.3).
- **SC-008**: Los dos fundadores recorren US1 a US7 con escenarios ficticios a 390 y 1440 px y explican, sin ayuda, por qué las metas no se suman al patrimonio y qué significa «tu parte de lo de Nosotros».
- **SC-009**: 0 violaciones graves o críticas de axe en claro y oscuro, sin scroll horizontal de la página de 360 a 1440 px, y la alerta de p95 configurada. La p95 es **una alerta que no bloquea** la aceptación (34.27.5).

## Assumptions

- COP fija y día en `America/Bogota` (§5.2); «hoy» es la fecha de Bogotá.
- La pareja es de exactamente dos (§15.5); grupos de más de dos, detrás de la hoja de ruta (28.4).
- La 009 está aceptada con salvedades y en producción desde el 12 de diciembre de 2026 (decisión 36), lo que cumple la 28.18, condición 6; su contrato de salida (ADR-022 §10) no cambia.
- Los fundadores mantienen los saldos a mano; la carga se mide con SC-007 y se calibra en el nivel B (32.3).
- Los avisos (desactualizado, conflicto, posible doble conteo) son solo dentro de la app (28.8).

## Lo que hace falta para pasar a Plan

1. ~~**Clarify** de las quince marcas `[NEEDS CLARIFICATION]` (C-1 a C-15).~~ **Hecho** el 12 de diciembre de 2026, todas en (a) («Session 2026-12-12 · Clarify»).
2. **ADR-023 · Cuentas, bienes y patrimonio** (ADR-f del análisis, con la parte de ADR-g y ADR-h que toca a esta capa), **Aceptado** el 12 de diciembre de 2026 en este mismo PR, con el GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`.
3. ~~**Comps** de los patrones nuevos (resumen del patrimonio, revisar saldos y el bien con su crédito) a 390 y 1440 px, en Yo y en Nosotros.~~ **Hechos**: aprobados el 12 de diciembre de 2026 con el literal «Sí, con las (a)» (decisión 39; PR #185; [design-comps.md](design-comps.md)), con P-1 a P-10 en la opción (a). Lista en [plan.md](plan.md), «Comps que se piden».
4. Las notas de inventario (ADR-013, `scope.sql`, `closure.sql`, exportación y restauración) se escriben en el Plan.
