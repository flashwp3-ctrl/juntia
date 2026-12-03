# Research · 007 Recurrentes y calendario (fase Plan)

**Qué es este documento.** Recoge, para cada punto que la spec, ADR-016, ADR-017,
ADR-018 y las respuestas C-1 a C-8 dejan a la etapa Plan, la **decisión del plan**,
por qué y qué se descartó. Una «decisión del plan» es local y reversible: no cambia
la spec, Q1–Q19, D1–D7, la decisión 29 ni un ADR aceptado, y el revisor la puede
objetar. Lo que no cabe en esa definición no se decide aquí: va a los fundadores
como `[NECESITA DECISIÓN]` en `plan.md` («Para los fundadores», D1 a D5, resueltas por los fundadores el 3 de diciembre de 2026).

Fuentes leídas en `main` (`f50c37c`): las 15 migraciones de
`supabase/migrations/` (en especial `20261105000300_money_functions.sql`,
`20261106000400_shared_money_functions.sql`, `20261107225953_goal_functions.sql`,
`20261107230952_goal_funding.sql`, `20261107221552_goals_tables.sql`,
`20261130120000_outings.sql` y `20261130120100_outings_move_to_pair.sql`);
`src/domain/transactions/index.ts` (`todayInBogota`); `src/lib/db/export.ts`;
`src/lib/db/errors.ts`; `scripts/account-deletion/`; `tests/integration/support/`;
`.github/workflows/ci.yml`; `docs/TESTING.md` y el Plan de la 006.

En este archivo, `[P]` significa **propuesta** y `[V]`, **verificación
pendiente** (maestro §15.9).

---

## R1 · Dónde vive cada pieza

**Decisión del plan.**

| Pieza | Dónde | PR |
| --- | --- | --- |
| Cinco tablas de ADR-016 y `goal_status_events` de ADR-018 | `juntia_data`, controladas, RLS activada, sin escritura para `authenticated` | A1 |
| Funciones de escritura | `juntia_private.*`, `security definer`, dueño `juntia_writer`, con envoltorio `public.*` `language sql security invoker` (el patrón de `create_transaction`) | A1 |
| Función pura de calendario | `juntia_private.recurring_positions(...)`, `immutable`, `execute` para `juntia_writer` y `authenticated` (ADR-016 §2) | A1 |
| Lecturas | vistas `security_invoker` y funciones `stable security invoker` con cuerpo SQL estándar en `public` (R3) | A1 |
| Dominio puro | `src/domain/recurrences/` (calendario, estado, versiones, compatibilidad, sugerencias, total) | A1 |
| Adaptadores | `src/lib/db/recurrences.ts` | A1 |
| Pantallas | `src/features/recurrences/`, rutas en `src/app/(app)/plan/recurrentes/` | A2 y B |
| Atajos | tabla propia `juntia_data.capture_presets`, `src/domain/presets/`, `src/lib/db/presets.ts` | C |

**Por qué.** Es la frontera que ya usan dinero, metas y planes (ADR-013), y ADR-016
§11 la fija para las tablas. `recurrences` evita chocar con `src/features/plan`.

**Descartado.** Un esquema propio (`juntia_recurring`): añade `usage` y permisos
nuevos sin ganar aislamiento; ADR-016 dice `juntia_data`.

## R2 · Migraciones: tres en A1, y la sonda de C1

**Decisión del plan.** Tres migraciones aditivas, en este orden:

1. `<ts>_recurring_tables.sql`: las cinco tablas, sus `check` (ADR-016 §11,
   ADR-017 §1, ADR-018 §1), los triggers de inmutabilidad del contexto, de
   compatibilidad del vínculo, de transición de las cuatro hijas y de protección en
   la raíz; RLS; la ampliación de `audit_events` (borrar y recrear las restricciones
   de `entity_type` y `action` con la lista ampliada, como `20261130120000_outings.sql`)
   y de `idempotency_records.action`; el índice parcial
   `transactions(restored_from_transaction_id) where restored_from_transaction_id is not null`.
2. `<ts>_goal_status_events.sql`: la tabla de solo inserción, el trigger
   `after update of status on savings_goals` que inserta con `goal_version` como
   cursor, los rechazos del cursor (F110-9) y la **siembra** de las metas ya
   inactivas (ADR-018 §3.1). Aparte, porque es lo único que toca una tabla de
   MVP-1 y su regresión (`13_goals`) se lee sola.
3. `<ts>_recurring_functions.sql`: la función pura de calendario, los auxiliares de
   bloqueo y de estado, las trece funciones de escritura y las once lecturas.

**C1 (primera tarea bloqueante de A1, D2).** Los fundadores trasladaron C1–C3 a
la primera tarea del código («Primera tarea del código (Recomendado)», 3 dic
2026), lo que **difiere del texto de ADR-016** («De construcción, antes de cerrar
el Plan»); la nota de enmienda del ADR lo registra sin cambiar las `[V]`. Si
alguna falla, A1 se para y se vuelve a los fundadores. La sonda crea la migración 1 en
`juntia-dev` y ejecuta los cinco casos de ADR-016 C1 en una transacción por caso,
como `juntia_writer` (con `set role`), como dueño de la tabla y con el script real
de `scripts/account-deletion/` sobre un alcance de prueba. Salida: la tabla de
cinco filas con «rechazado/permitido/revertido» y el `sqlstate`. Si el caso 3 o el 4
necesitan suspender un trigger nuevo, **se para**: nota de compatibilidad en
ADR-016 §12 y en ADR-007, ADR-010 y ADR-013 antes de seguir.

**Por qué.** Cada migración se aplica y se verifica sola en producción (R15), y la
de Metas queda aislada.

**Descartado.** Una sola migración (difícil de revisar y de revertir parcialmente);
una por tabla (el orden de claves foráneas y triggers cruzados la hace frágil).

## R3 · Lecturas sin `usage` sobre `juntia_data` (C3)

**Decisión del plan.** Las lecturas que listan filas son **vistas
`security_invoker`**; las que reciben parámetros (rango de fechas, contexto, regla
y posición) son **funciones `language sql stable security invoker` con cuerpo SQL
estándar** (`begin atomic … end` o `return`), que se resuelven al crearlas. Así lo
hace Planes (`outing_detail`, `outing_delete_preview`) y nada concede `usage`.
La generación de posiciones se hace con `cross join lateral
juntia_private.recurring_positions(...)`, que es la única función de
`juntia_private` nueva con `execute` para `authenticated` (ADR-016 §11).

**Sonda de C3** (primera tarea bloqueante de A1, D2). En `juntia-dev`, como `authenticated` con un JWT de prueba:
`select` de cada lectura nueva, y `has_schema_privilege('authenticated',
'juntia_data', 'usage')` = `false` antes y después. El caso nuevo frente a Planes es
la llamada a la función `immutable` de `juntia_private` desde un cuerpo estándar
de `public`.

**Por qué.** Es el patrón ya probado; el cuerpo estándar fija las dependencias al
crear la función, así que `pg_depend` sirve para ADR-016 P1 y ADR-017 `[V]` 1.

**Descartado.** Funciones `security definer` de lectura (saltan la RLS: un error de
filtro sería una fuga); `plpgsql` con SQL dinámico (sin dependencias registradas).

## R4 · Calendario gemelo y tabla de casos

**Decisión del plan.**

- **Aritmética.** Fechas civiles sin hora. En SQL, `date` y `interval`/`make_date`;
  en TypeScript, enteros de días desde 1970-01-01 y `{y, m, d}`, **sin biblioteca
  nueva** (no hay ninguna en `package.json`). El último día del mes se calcula, no
  se busca en tabla.
- **Contrato de la función** (los dos lados, misma firma lógica):
  `positions(rule_calendar, versions_day_changes, from_position, to_date) →
  [{position, period_start, planned_date}]`, donde `rule_calendar` lleva
  `unit`, `interval`, `origin_period_start`, `ref_day`, `weekday`,
  `semimonth_days`, `once_date`, `end_date` u `occurrence_count`. La versión de
  cada posición (por `effective_from_position` y `day_from_position`) se resuelve
  fuera, en una segunda función pura, para que las dos cosas se prueben por
  separado.
- **Recuento sin enumerar.** `count_positions_through(rule_calendar, date)` es
  aritmético por unidad (`day`, `week`: división entera; `month`: diferencia de
  meses / intervalo, con corrección del día del mes; `semimonth`: dos por mes con
  corrección de los extremos; `once`: 0 o 1). Lo usan el aviso de C-8 (R10) y los
  recuentos de «Por confirmar».
- **Tabla de casos única**: `tests/fixtures/recurrences/calendar-cases.json`, con
  todas las filas de ADR-016 `[V]` P2 (cada frecuencia, días 29–31 y 29 de febrero
  en años bisiestos y no, la quincenal en meses de 28 a 31 días, fin por fecha y
  por N, posición ↔ periodo, orden cronológico tras ediciones del día, regla del
  periodo en curso, origen fijo de F103-22, límites de pausa de §6.4). La recorren
  `src/domain/recurrences/calendar.test.ts` y
  `tests/integration/recurrences-calendar-twin.test.ts`, que llama a la función SQL
  con la conexión de `tests/integration/support/sql.ts` y compara fila a fila.

**Por qué.** ADR-016 §2 exige el mismo algoritmo en los dos lados y P2 exige la
misma tabla. Un JSON compartido evita dos tablas que diverjan.

**Descartado.** Generar los casos en pgTAP (pgTAP no lee el JSON y duplicaría la
tabla); una biblioteca de fechas (no hace falta y añade dependencia, `AGENTS.md` 19).

## R5 · El estado derivado y el movimiento efectivo

**Decisión del plan.**

- Un auxiliar `juntia_private.occurrence_state(...)`, `stable security invoker`,
  aplica la precedencia de ADR-016 §5 en este orden: cancelada > omitida >
  confirmada (movimiento efectivo activo) > pendiente por D1 (vínculo vigente con
  movimiento anulado económicamente) > consumida por una pausa > fuera del
  calendario > pendiente > prevista. El dominio repite la misma función
  (`deriveOccurrenceState`) y se prueban los cuatro casos de §5 y los A–D de §6.4
  en los dos lados (P8).
- **Movimiento efectivo** (ADR-016 §8): desde el movimiento del vínculo se sigue
  `moved_to_transaction_id` hacia delante y, en una restauración,
  `restored_from_transaction_id` (con el índice nuevo), con un **límite de 64
  pasos**; al superarlo, la lectura devuelve el estado de la última fila alcanzada
  y la escritura falla con un error reintentable (`occurrenceChainTooLong`), que la
  prueba de P5 alcanza con una cadena sintética.
- **Anulación económica frente a sustitución técnica**: una anulación con
  `reason in ('delete','undo')` en `transactions`, o de un aporte con `reason in ('undo','void')` en el ledger, sobre el movimiento efectivo, reabre por D1; la
  anulación técnica de Mover a Pareja o su Deshacer no reabre, porque el efectivo
  pasa al reemplazo (FR-018a).
- **Estado de la regla** (`active | paused | ended_auto | ended_manual |
  archived`): `lifecycle` guarda `open | ended_manual | archived`; `paused` y
  `ended_auto` se derivan de las pausas (manuales y `goal_inactive`, ADR-018) y del
  calendario.

**Por qué.** Una sola fuente del estado (ADR-016 §2, «Regla de los hechos») y la
misma en las lecturas, las escrituras y el total (ADR-017 §5).

**Descartado.** Guardar el estado en una columna (duplicaría la fuente y exigiría
reescribirla en cada anulación de MVP-1, que no puede leer estas tablas).

## R6 · Confirmar: llamada anidada y clave derivada (C2)

**Decisión del plan.**

- Tres funciones, una por tipo (ADR-016 §7.3): `confirm_expense_occurrence`,
  `confirm_income_occurrence` y `confirm_contribution_occurrence`. La de gasto
  elige por contexto y por meta entre `juntia_private.create_transaction`,
  `create_shared_expense` y `create_expense_with_goal` (28.10); la de ingreso llama
  a `create_transaction` con `p_type = 'income'`; la de aporte, a
  `contribute_to_goal`. Las firmas de MVP-1 no cambian.
- **Clave derivada** (determinista): `'rec:' || p_idempotency_key`. Como la acción
  interior es distinta (`create_transaction`, etc.), la clave podría repetirse,
  pero el prefijo hace visible la procedencia en `idempotency_records`, que es por
  actor y no se lee desde la app. Un reintento de la exterior devuelve el
  resultado guardado sin llegar a la interior.
- **Orden del cuerpo**: idempotencia exterior → autorización de la regla → bloqueos
  (R16) → elegibilidad y precondición (R7) → fecha efectiva ≤ hoy (R18) → llamada
  interior → registro del hecho con la operación única de §5 → vínculo → auditoría
  `recurring_occurrence / confirm` (privada si la regla lo es) → `finish_write`.
- **Respuesta**: `{rule_id, position, state: 'confirmed', movement: {kind,
  transaction_id, version} | {kind: 'goal_entry', entry_id}}`. La pantalla usa
  `movement` para el Deshacer de R9.

**Sonda de C2** (primera tarea bloqueante de A1, D2). En `juntia-dev`, desde dos clientes:
(1) `current_uid()` dentro de la interior es el de quien llama; (2) la interior ve
lo que la RLS deja; (3) volver a bloquear pareja o meta ya bloqueadas no espera,
con un aporte privado a una meta compartida y un gasto con meta compartida;
(4) un reintento de la exterior no duplica; (5) un fallo forzado al insertar el
vínculo revierte el movimiento y **las dos** idempotencias, y un reintento con la
misma clave crea el movimiento una vez.

**Por qué.** El movimiento, su auditoría y su efecto en las cifras son idénticos a
los manuales (F101-2, ADR-016 P4) sin tocar MVP-1.

**Descartado.** Insertar en `transactions` desde la función de confirmar (duplica
validaciones de MVP-1 y rompe la equivalencia); una sola función genérica con
`kind` (mezcla tres órdenes de bloqueo distintos).

## R7 · Precondición, listas y errores

**Decisión del plan.**

- **Precondición común** (ADR-016 §7.1): toda operación sobre una instancia recibe
  `p_rule_id, p_position, p_planned_date, p_version_no`. Bajo el bloqueo se
  recalcula; si cambia alguno, `occurrenceChanged` sin escribir.
- **Listas** (finalizar, eliminar con historia, cambiar frecuencia): la vista
  previa devuelve la lista exacta de instancias a cancelar como
  `[{position, planned_date, version_no}]`, y la escritura la recibe en
  `p_expected_cancellations jsonb`. Bajo el bloqueo se recalcula; si difiere en un
  solo elemento, `occurrenceChanged`.
- **Errores nuevos** en el rango `JT4xx`, libre en `src/lib/db/errors.ts` en
  `f50c37c` (los códigos exactos los fija la Task):
  `recurrenceNotFound` (también para una regla que no se ve, ADR-016 §11.4),
  `occurrenceChanged`, `occurrenceAlreadyResolved`, `occurrenceNotEligible`,
  `linkNotAllowed`, `recurrenceNotEditable`, `recurrenceInvalid` (los `check` de
  ADR-017 §1 y ADR-018 §1 traducidos), `frequencyChangeEmpty` (N′ ≤ 0 sin
  confirmación, R19), `occurrenceChainTooLong` (R5) y `skipNotReversible`
  (los casos de §6.4 que no se deshacen). Se reutilizan `goalNotOpen` y
  `versionConflict`. Una fecha efectiva futura se rechaza en la función exterior
  con `occurrenceDateInFuture`, del rango nuevo, antes de llamar a la interior
  (las de MVP-1 solo conocen `invalidDate` e `invalidEntryDate`).
- **Mismo error que lo inexistente** para lo ajeno; los rechazos de vínculo dan
  siempre `linkNotAllowed`, sin decir por qué fila de la tabla de compatibilidad.

**Por qué.** P6 de ADR-016 exige que lo obsoleto falle sin escribir, también en
listas.

**Descartado.** Un hash de la lista (no permite decir qué cambió en la pantalla).

## R8 · Vincular, sugerencias y búsqueda

**Decisión del plan.** Lo que fija ADR-016 §7.4 y §7.6, sin ajustes:

- ventana w = mitad del intervalo de la regla en días, acotada a 3–15 (15 en
  `once`), nunca después de hoy; **como mucho tres** sugerencias, en el orden
  determinista del ADR (importe, categoría, distancia, `created_at`, `id`);
- búsqueda manual con el mismo filtro duro, sin ventana, texto en la descripción y
  cursor `(transaction_date, id)` como la exportación;
- cada sugerencia lleva la identidad esperada de la instancia (R7);
- vincular un aporte histórico a una meta lograda o archivada se permite con las
  condiciones de ADR-018 §6 (P2 (b)) y no crea asiento;
- con P6 («coexistencia»), el reemplazo compartido es candidato para la instancia
  compartida aunque una instancia privada lo tenga como efectivo (ADR-016 §9).

**Por qué.** El ADR permite ajustar w y el número con evidencia; no hay evidencia
todavía. Se revisa en la verificación humana si las sugerencias fallan.

**Descartado.** Sugerencias por similitud de texto (no deterministas y lentas).

## R9 · Deshacer de 6 s tras confirmar (C-3; P-14; FR-013a)

**Decisión del plan.** **Ninguna función nueva**: el Deshacer llama a la anulación
que ya corresponde al movimiento creado, con `reason = 'undo'`, y la instancia
vuelve a «Por confirmar» por D1 **sin escribir nada en las tablas nuevas** (su
estado es derivado, R5).

| Confirmación | Anulación que llama el Deshacer | Quién puede | Ventana del servidor |
| --- | --- | --- | --- |
| Gasto o ingreso privado | `void_transaction(key, id, version, 'undo')` | su dueña (la misma que confirmó) | sin límite en el servidor, salvo si está financiado con meta (60 s, `goalUndoNotAvailable`) |
| Gasto compartido | `void_shared_expense(key, id, version, 'undo')` | **solo se ofrece a quien confirmó**; la función de MVP-1 deja anular a cualquiera de la pareja, y eso no cambia | 60 s |
| Gasto con meta (28.10) | `void_transaction` o `void_shared_expense` según el contexto; la anulación de MVP-1 devuelve el uso y, si la meta estaba archivada, la reactiva (`goal_void_reactivate`) | como arriba | 60 s (`goalUndoNotAvailable` o `undoNotAvailable`) |
| Aporte programado | `void_goal_entry(key, entry_id, 'undo')` | solo quien aportó (`member_user_id`), que es la dueña de la regla | 60 s; además, **solo si sus fondos siguen disponibles** (ADR-010; `insufficientMemberFunds`) |

**Autorización.** El toast con «Deshacer» solo aparece en la sesión que confirmó.
La anulación usa la autorización de MVP-1: no se amplía ningún permiso (29.14). La
auditoría es la de un Deshacer de Anotar (`transaction / void / undo` o
`goal_entry / void / undo`), idéntica a la manual (F101-2); el vínculo vigente se
conserva como historia (ADR-016 §7.5).

**Concurrencia dentro de los 6 s.**

- La otra persona edita o anula el gasto compartido: el Deshacer falla con
  `versionConflict` o `transactionVoided`; el toast dice «Ya no se puede deshacer»
  y la lista se recarga con el estado real (si lo anuló ella, la instancia ya está
  en «Por confirmar»).
- La otra persona confirma la misma instancia compartida: no puede, porque está
  confirmada (`occurrenceAlreadyResolved`); tras el Deshacer, sí, ordenada por el
  bloqueo de la regla.
- La dueña usa o retira fondos de la meta antes de deshacer un aporte: la
  anulación falla con `insufficientMemberFunds`, como un Deshacer manual.
- La meta pasa a lograda: la anulación de un aporte sigue permitida (MVP-1 solo
  rechaza `archived`, y archivar exige saldo cero, que el aporte recién hecho
  impide salvo usos intermedios, que ya cubre la fila anterior).
- Mover a Pareja del gasto privado dentro de los 6 s: el Deshacer falla con
  `versionConflict` o `transactionVoided` (el original queda anulado técnicamente);
  la instancia sigue confirmada por el efectivo (FR-018a).

**La ventana de 6 s es de la interfaz**; la del servidor, cuando existe, es de
60 s y cubre la latencia. Un Deshacer que llega tarde no se convierte en
«eliminar»: la pantalla lo da por no disponible. Tras vincular no hay Deshacer (29.14).

**Por qué.** Cumple C-3 «respetando el contrato de anulación correspondiente, las
autorizaciones y la concurrencia», sin cambiar ADR-016, ADR-018 ni MVP-1.

**Descartado.** Una función `undo_confirm_occurrence` que borre el vínculo (los
vínculos son de solo inserción, ADR-016 §12, y el estado D1 ya lo cubre); ofrecer
el Deshacer a las dos personas (la otra no hizo la acción).

## R10 · Aviso exacto con fecha inicial pasada (C-8)

**Decisión del plan.** Al crear o al cambiar frecuencia, la vista previa calcula en
el dominio, con la función pura y `today` del servidor (R18),
`count_positions_through(calendar, today)`: las posiciones con fecha prevista ≤ hoy.
Al crear no hay pausas ni hechos, así que ese número es exacto. El aviso dice el
número y, hasta seis, sus fechas («quedan por confirmar: 4 (12 ago, 12 sep, 12 oct,
12 nov)»); con más, el número y la primera y la última. La función de crear
devuelve el mismo número calculado en SQL; si difiere del de la vista previa
(cambio de día entre medias), la pantalla de éxito enseña el del servidor.
**Nada se materializa** (C-8): ni filas de instancias ni movimientos.

«Por confirmar» lista con cursor `(planned_date, rule_id, position)` en páginas de
30, y su recuento usa la misma función aritmética.

**Por qué.** Número exacto sin límite funcional, como pidieron los fundadores, y
la errata de 07·2f cuenta 4 (contracts/dataset.md, D-3).

**Descartado.** Un tope de fechas pasadas (cambio de spec, rechazado en C-8);
precondición sobre el número (un cambio de día bloquearía la creación sin
necesidad).

## R11 · El descarte del módulo de Inicio (C-4; P-10)

**Decisión del plan** (dónde se guarda: **D4**; lo demás, aquí).

- Contextos: Yo (las privadas propias; la línea «De la pareja: n, aparte» cuenta
  solo compartidas) y Nosotros (solo compartidas). Cada persona descarta el suyo
  por contexto.
- **Marca opaca**: `pending_since_max`, el mayor «momento en que pasó a Por
  confirmar» de las instancias autorizadas del contexto, donde ese momento es el
  inicio del día de su fecha prevista en Bogotá o, si la reabrió D1 o P6, el
  `voided_at` del movimiento que la reabrió (visible para quien consulta). El
  módulo vuelve si alguna instancia autorizada tiene un momento mayor que la
  marca guardada.
- La marca se calcula en el servidor sobre lo que quien consulta ve, con filtros
  explícitos; nunca se muestra; un cambio en las programaciones privadas de la otra
  persona no la altera.

**Por qué.** Es la regla literal de C-4 («hasta que otra instancia autorizada del
contexto pase a Por confirmar») con un solo número comparable.

**Descartado.** Guardar la lista de instancias vistas (más datos y sin ganancia);
descartar hasta una fecha fija (no es lo que pidió C-4).

## R12 · El total de gastos previstos (ADR-017; P-1 a P-3)

**Decisión del plan.**
`public.recurring_expense_total(p_month text, p_context text) returns jsonb` con la
estructura de ADR-017 §4: `included_count`, `fixed_count`, `fixed_minor`,
`range_count`, `range_min_minor`, `range_max_minor`, `unknown_count` (siempre 0 en
gastos), importes como texto y acumulador `numeric`. Incluye solo instancias de
**gasto** en estado prevista o por confirmar con fecha prevista (fijada o calculada)
dentro del mes civil en Bogotá (P1(a)); Yo, solo privadas propias; Nosotros, solo
compartidas (P2(a)); se muestra solo en Recurrentes y su calendario (P3(a)).
`src/domain/recurrences/total.ts` repite el cálculo para la tabla de casos de
ADR-017 `[V]` 4. Presentación b2: fijos y estimados por separado, ausencia sin
cifra.

**Por qué.** El ADR fija la estructura y el filtro; el plan solo nombra la función.

**Descartado.** Calcular el total en el cliente con las instancias del mes (expone
el cálculo a desajustes de paginación).

## R13 · Atajos: entidad, tope y campos (28.6; FR-070 a FR-075)

**Decisión del plan**, que recogerá el ADR corto de los Atajos antes del PR C (D5,
resuelta el 3 dic 2026). Ese ADR puede cambiar el tope.

- **Entidad propia** `juntia_data.capture_presets`: no comparte tabla ni
  funciones con las recurrencias. Un atajo no tiene calendario, estado ni
  instancias; compartir tabla obligaría a excluirlos en cada lectura de lo
  previsto (FR-072).
- Campos de FR-073: tipo, contexto (privado XOR pareja), categoría, importe
  opcional, reparto, pagador y nota; nombre visible. Creado a mano o desde un
  movimiento propio o compartido visible, copiando solo los campos permitidos.
- **Tope** `[P]` del plan: **10 privados por persona y 10 compartidos por pareja**,
  con `check` en la función y prueba de carrera (dos altas simultáneas no superan
  el tope: bloqueo de la pareja o del perfil).
- Anotar carga los atajos con la hoja (como el selector de plan de la 006); sin
  atajos, la fila no existe y el flujo E1–E5 no cambia (US-12).

**Por qué.** Cumple «presets ≠ recurrencias» y un tope bajo que cabe en una fila
horizontal a 390 px.

**Descartado.** Compartir entidad con `recurring_rules` (28.6 lo permitía; mezcla
conceptos que la spec separa); sin tope (FR-075 lo exige).

## R14 · Exportación y borrado de cuenta

**Decisión del plan.**

- **Exportación** (`src/lib/db/export.ts`): `planningMoney` gana cuatro colecciones
  al final, sin tocar las existentes ni su orden (F103-18): `recurrences` (reglas
  con contexto, estado derivado y versiones), `recurrence_pauses`,
  `recurrence_occurrences` (las de fecha ≤ exportación, todas las que tienen
  hechos y las previstas hasta el último día del mes siguiente, con posición,
  fecha y versión **fijadas** cuando las hay, también tras una omisión deshecha:
  pendiente de ADR-016 para el Plan) y `recurrence_link_history` (la colección
  histórica aparte, con «anulado en este contexto» para lo que quien exporta no
  puede clasificar). Los vínculos vigentes van como referencia local
  `movement_ref` al movimiento de la misma exportación, como `outing_ref` en la
  006: sin UUID internos. Más adelante, `capture_presets` en el PR C.
- **Borrado administrativo**: la tabla de ADR-016 §13, más `goal_status_events`
  (con `goal_id` y el actor) y `home_dismissals` (D4). Ninguno de los
  triggers nuevos se suspende si C1 lo confirma.

**Por qué.** Es lo que ADR-016 §13 y ADR-018 «Consecuencias» piden.

**Descartado.** Exportar solo reglas (no reconstruye el calendario con P7).

## R15 · Migraciones y despliegues: primero la base, después el código

**Decisión del plan.** Como en la 006 (R18): cada migración es aditiva y se aplica y
verifica en producción **antes** del merge del PR que la usa, por el gestor y con
el «sí» de Alejandro antes de cada paso de escritura. El código de `main` sigue
funcionando con el esquema nuevo porque ninguna función de MVP-1 cambia y ninguna
vista existente gana columnas. El trigger de `goal_status_events` empieza a
registrar al aplicarse; la siembra cubre lo anterior. Guardia del borrado
administrativo: plan.md, paso 7.

**Por qué.** Sin ventana con código desplegado contra un esquema que no existe.

**Descartado.** Merge primero (rompería producción hasta aplicar).

## R16 · Concurrencia: auxiliares y órdenes

**Decisión del plan.**

- Auxiliar nuevo `juntia_private.lock_recurring_rule(p_rule_id) returns
  juntia_data.recurring_rules` (`select … for update`), que da `recurrenceNotFound`
  si quien llama no la ve. Se reutilizan `lock_active_couple` y
  `lock_planning_goal`.
- Órdenes: la tabla de ADR-016 §14 con la nota de ADR-018 (reglas de aporte:
  pareja si la meta es compartida → meta → regla → instancias, en toda operación
  que depende del estado de la meta). Las instancias se bloquean por
  `(rule_id, position)` en orden creciente de posición.
- Pruebas en `tests/integration/recurrences-races.test.ts` con
  `tests/integration/support/locked-race.ts`: las de ADR-016 P9 y ADR-018 `[V]` 5,
  incluida la reanudación que espera de verdad el bloqueo de la meta alrededor de
  la medianoche de Bogotá (con la hora inyectada por R18).

**Por qué.** El ADR fija los órdenes; el plan solo nombra el auxiliar.

**Descartado.** `pg_advisory_xact_lock` por regla (no bloquea la fila frente a
lecturas `for update` de otras funciones).

## R17 · Pruebas y E2E

**Decisión del plan.** Las capas de [contracts/ci.md](contracts/ci.md). Cada
invariante va a su capa (ADR-011): fechas y estados en el dominio; privacidad en
pgTAP con tres cuentas (Sara, Tomás y Ana, como la 006); idempotencia,
concurrencia y equivalencia en integración. La spec E2E es `recurrences.e2e.ts`, en el sexto hueco (D3, resuelta).

**Prueba de equivalencia de F101-2** (nota de la spec para el Plan): en
integración, `recurrences.test.ts` compara para Tomás (vistas, exportación byte a
byte con la fecha fijada, errores y `goals_overview.last_contribution_at`) un aporte
manual de Sara y el mismo aporte confirmado desde su programación privada.

## R18 · «Hoy» y la zona horaria

**Decisión del plan.** En SQL, `today := (clock_timestamp() at time zone
'America/Bogota')::date` en un auxiliar `juntia_private.today_bogota()` que las
pruebas pueden sustituir con un parámetro de sesión **solo en `juntia-dev` y en
CI** (`juntia.test_today`, leído únicamente si el rol es el de pruebas). En
TypeScript, `todayInBogota()` y las funciones puras reciben `today` como argumento,
como `src/domain/outings/suggest.ts`.

**Por qué.** FR-012b, la ventana de sugerencias, R10 y los casos de medianoche de
ADR-018 `[V]` 4 dependen del día civil.

**Descartado.** `current_date` (zona del servidor); falsear el reloj del sistema en
CI.

> **Para el revisor:** el parámetro de prueba es lo único de este plan que podría
> afectar a producción si se implementa mal. La Task lo protege con una
> comprobación de rol y una prueba pgTAP que demuestra que `authenticated` no
> puede cambiar «hoy».

## R19 · Lo que ADR-016 deja «pendiente para el Plan»

**Decisión del plan.**

- **Cambiar frecuencia con c = 0** (la anterior aún no llegó a su primera fecha):
  la anterior se **elimina** (no tiene historia) y la nueva arranca por omisión en
  la **fecha inicial de la anterior**, editable en el mismo paso antes de
  confirmar. Así la persona no pierde la fecha que eligió.
- **N′ = 0**: la vista previa dice que el resultado es finalizar la anterior **sin**
  regla nueva y ofrece dos acciones: «Finalizar sin nueva» o ampliar N. La función
  recibe `p_allow_no_successor boolean`; sin él, `frequencyChangeEmpty`.
- **Eliminar una regla sin historia**: la vista previa (`recurring_end_preview`)
  nombra las pendientes calculadas que desaparecen; no hay lista que cancelar,
  pero la precondición de R7 sigue aplicando sobre esa lista.
- **Exportación con P7 (a)**: R14.

**Por qué.** Son los cuatro puntos que el ADR deja al Plan, con el comportamiento
menos sorprendente para la persona.

**Descartado.** Arrancar la nueva «hoy» con c = 0 (cambia la fecha que la persona
eligió sin decírselo).

## Lo que no necesita investigación

- Formato de importes como texto y `numeric` (ADR-013 §4; ya en P0).
- Copy y palabras prohibidas (GLOSSARY §9, BRAND §4; las mismas comprobaciones de
  la 006).
- Movimiento reducido, 200 % y `AppIcon` (patrones de P0).
