# Research · 007 Recurrentes y calendario (fase Plan)

**Qué es este documento.** Recoge, para cada punto que la spec, ADR-016, ADR-017,
ADR-018 y las respuestas C-1 a C-8 dejan a la etapa Plan, la **decisión del plan**,
por qué y qué se descartó. Una «decisión del plan» es local y reversible: no cambia
la spec, Q1–Q19, D1–D7, la decisión 29 ni un ADR aceptado, y el revisor la puede
objetar. Lo que no cabe en esa definición no se decide aquí: va a los fundadores
como `[NECESITA DECISIÓN]` en `plan.md` («Para los fundadores»: D1 a D5, resueltas por los fundadores el 3 de diciembre de 2026; D6 y D7, de la ronda F141, resueltas el mismo día).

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

**Inventario de `execute` (F141-9), conciliado con ADR-016 §11.** La única función
nueva de `juntia_private` con `execute` para `authenticated` es la pura de
calendario, `juntia_private.recurring_positions(...)`, como dice el ADR. **No hay
ninguna otra**:

- el recuento se hace con `count(*)` sobre las posiciones enumeradas (R10), no con
  una función aritmética aparte;
- el **estado derivado no vive en `juntia_private`**: la precedencia de §5 está
  escrita **una sola vez**, en la lectura base `public.recurring_occurrences_between`
  (cuerpo SQL estándar, `security invoker`), y las demás lecturas
  (`recurring_pending`, `recurring_pending_counts`, `recurring_expense_total`,
  `recurring_rule_detail`, `recurring_end_preview` y el módulo de Inicio) la llaman
  a ella. Las funciones de escritura, que corren como `juntia_writer`, llaman a la
  misma lectura para la instancia que operan, bajo su bloqueo, así que el estado
  tiene una sola fuente en SQL (y su gemela en el dominio, R5).

**Sonda de C3** (primera tarea bloqueante de A1, D2). En `juntia-dev`, como
`authenticated` con un JWT de prueba:

1. `select` de cada lectura nueva;
2. `has_schema_privilege('authenticated', 'juntia_data', 'usage')` = `false` antes y
   después;
3. el caso nuevo frente a Planes: la llamada desde un cuerpo estándar de `public` a
   la función `immutable` de `juntia_private` y a otra lectura de `public`;
4. una consulta de catálogo que lista **todas** las funciones de `juntia_private` con
   `execute` para `authenticated` y la compara con la lista de antes de la migración
   más `recurring_positions`: ninguna otra.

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
- **Sin recuento aritmético aparte** (F141-9, F141-10). Los recuentos se hacen
  contando las posiciones enumeradas por la misma función, con su estado (R10).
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

- La precedencia de ADR-016 §5 se escribe una vez en SQL, dentro de
  `public.recurring_occurrences_between` (R3), en este orden: cancelada > omitida >
  confirmada (movimiento efectivo activo) > pendiente por D1 (vínculo vigente con
  movimiento efectivo anulado económicamente) > consumida por una pausa > fuera del
  calendario > pendiente > prevista. El dominio la repite
  (`deriveOccurrenceState`) y se prueban los cuatro casos de §5 y los A–D de §6.4
  en los dos lados (P8).
- **Movimiento efectivo, según el tipo del vínculo** (ADR-016 §8; F141-3):
  - vínculo a un **gasto privado**: se sigue la cadena de ADR-001 desde el gasto
    vinculado (`moved_to_transaction_id` hacia el compartido;
    `restored_from_transaction_id` hacia el privado restaurado, con el índice
    nuevo). Solo la recorre quien ve la instancia privada, que es su dueña, y todas
    las filas de la cadena son visibles para ella (su privado, el compartido de su
    pareja y su privado restaurado);
  - vínculo a un **gasto compartido**, a un **ingreso** o a un **aporte**: el
    efectivo **es el propio movimiento vinculado**, sin cadena. Una lectura de
    Nosotros nunca recorre una cadena ni lee un privado.
  - **P6 (opción C), los dos lados tras el Deshacer de Mover a Pareja**: la
    instancia privada de Sara, vinculada a T1, recorre T1 → T2 → T3 y sigue
    **confirmada** con T3 activo; la instancia compartida, vinculada a T2, no tiene
    cadena, ve T2 anulado y vuelve a **pendiente**. La lectura compartida no
    inspecciona T3 ni sabe que existe (fixture D-6 de contracts/dataset.md).
- **Límite de 64 pasos: rechazo, nunca truncado** (ADR-016 §8; F141-2). Si el
  recorrido llega a 64 pasos sin terminar, **la lectura y la escritura fallan**
  con `occurrenceChainTooLong`. Ninguna lectura devuelve un estado, un recuento de
  pendientes ni un total calculado sobre una cadena incompleta: la lectura entera
  falla y la pantalla muestra su error de carga. La prueba de P5 lo alcanza con una
  cadena sintética de 65 pasos, en lecturas (calendario, «Por confirmar», recuentos
  y total) y en escrituras.
- **Anulación económica frente a sustitución técnica**: la anulación del
  movimiento **efectivo** reabre por D1 (en `transactions`, `reason in
  ('delete','undo')`; en el ledger, un asiento `void` con `reason in
  ('undo','void')`); la anulación técnica de un eslabón con sucesor (Mover a Pareja
  o su Deshacer) no reabre una instancia privada, porque su efectivo pasa al
  reemplazo (FR-018a).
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
- **Clave derivada: un UUID determinista con separación de dominio** (F141-1). Las
  funciones de MVP-1 convierten la clave a `uuid` y rechazan otra cosa con
  `invalidIdempotencyKey`, así que la clave interior tiene que ser un UUID. Se
  calcula, sin redefinir nada de MVP-1, como
  `md5('juntia:recurring-confirm:v1|' || <acción interior> || '|' ||
  p_idempotency_key::uuid::text)::uuid`: la exterior se normaliza primero a su
  forma canónica (minúsculas, con guiones), el prefijo con versión separa el
  dominio de cualquier clave generada por un cliente y la acción interior separa
  las tres funciones. `idempotency_records` tiene clave primaria
  `(actor_user_id, action, idempotency_key)`, así que un choque exigiría que la
  misma persona hubiera enviado a mano, para la misma acción, exactamente ese UUID.
  `md5` es nativo de PostgreSQL; no hace falta ninguna extensión.
- **Reintentos.** Un reintento de la exterior con la misma clave devuelve su
  resultado guardado sin llegar a la interior. Si la exterior falló y revirtió, la
  interior también revirtió (misma transacción), y el reintento vuelve a derivar la
  misma clave interior con la misma carga útil (los datos de la versión fijada o
  los del borrador, que forman parte de la carga útil de la exterior): no hay
  `idempotencyKeyReused`.
- **Orden del cuerpo**: idempotencia exterior → autorización de la regla → bloqueos
  (R16) → elegibilidad y precondición (R7) → fecha efectiva ≤ hoy (R18) → llamada
  interior → registro del hecho con la operación única de §5 → **sustitución del
  vínculo** → auditoría `recurring_occurrence / confirm` (privada si la regla lo
  es) → `finish_write`.
- **Sustitución atómica del vínculo** (ADR-016 §7.5; F141-4). Si la instancia
  tiene un vínculo vigente (porque D1 o P6 la reabrieron), la misma transacción lo
  marca con `superseded_at = clock_timestamp()` **antes** de insertar el nuevo, bajo
  el bloqueo de la regla y de la instancia. El índice único parcial de vínculo
  vigente garantiza que nunca haya dos; el antiguo se conserva como historia
  (colección histórica de la exportación, R14). Vale igual para confirmar y para
  vincular. Si la instancia tiene un vínculo vigente con su movimiento efectivo
  **activo**, no es elegible (`occurrenceAlreadyResolved`) y no se sustituye nada.
- **Respuesta**: `{rule_id, position, state: 'confirmed', movement: {kind,
  transaction_id, version} | {kind: 'goal_entry', entry_id}}`. La pantalla usa
  `movement` para el Deshacer de R9.
- **Toque único, borrador y campos permitidos** (ADR-016 §7.2; F141-13). El
  servidor decide la elegibilidad del toque único; la pantalla solo la anticipa:
  - **toque único** = `p_draft` nulo. Se acepta solo si la versión de la instancia
    es `fixed` y, en ingresos, de certeza fija. En un **ingreso fijo**, además,
    `p_shown_amount_minor` es obligatorio y tiene que coincidir con el importe de
    la versión (confirmación explícita, Q4); si no coincide, `occurrenceChanged`.
    En cualquier otro caso, `p_draft` nulo da `occurrenceNotEligible`;
  - **borrador** = `p_draft` con una **lista blanca de campos por tipo**:
    gasto privado (`amount_minor`, `category_id`, `description`); gasto compartido
    (además `payer_user_id`, `split_mode`, `split_percents`, `parts`); gasto con
    meta (además `goal_id`, `own_minor`, `requested_minor`, que son los parámetros
    de `create_expense_with_goal`; la financiación **nunca** se rellena desde la
    regla, porque la versión no la guarda, así que un gasto con meta siempre va por
    borrador); ingreso (`amount_minor`, `description`); aporte (`funding_mode`,
    que puede cambiar el de la versión, ADR-018 `[V]` 6). Un campo fuera de la
    lista, o el contexto, el tipo, la meta de un aporte o la fecha prevista, da
    `recurrenceInvalid`. La fecha efectiva va aparte (`p_effective_date`);
  - la validación de importes, repartos y fondos es la de la función interior de
    MVP-1, que recibe los valores ya resueltos.

**Sonda de C2** (primera tarea bloqueante de A1, D2). En `juntia-dev`, desde dos clientes:
(1) `current_uid()` dentro de la interior es el de quien llama; (2) la interior ve
lo que la RLS deja; (3) volver a bloquear pareja o meta ya bloqueadas no espera,
con un aporte privado a una meta compartida y un gasto con meta compartida;
(4) un reintento de la exterior no duplica; (5) un fallo forzado al insertar el
vínculo revierte el movimiento y **las dos** idempotencias, y un reintento con la
misma clave crea el movimiento una vez; (6) la **clave derivada** (F141-1) es
estable (la misma exterior da siempre el mismo UUID, también con la exterior en
mayúsculas), es un `uuid` válido para las tres funciones interiores, es distinta
para cada acción interior y no coincide con la exterior; y una clave de cliente
aleatoria nunca colisiona con una derivada en la tabla de casos.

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

**Decisión del plan.** Son **dos números distintos** y no se mezclan (F141-10):

1. **El aviso previo de C-8**, al crear o al cambiar frecuencia: las posiciones de
   la regla **nueva** con fecha prevista ≤ hoy. La vista previa lo calcula en el
   dominio con `positions(...)` y `today` del servidor (R18). Una regla nueva no
   tiene pausas ni hechos, así que ese número coincide con las pendientes que va a
   tener al crearse. El aviso dice el número y, hasta seis, sus fechas («quedan por
   confirmar: 4 (12 ago, 12 sep, 12 oct, 12 nov)»); con más, el número y la primera
   y la última. La función de crear devuelve el mismo número, contado en SQL sobre
   la misma enumeración; si difiere del de la vista previa (cambio de día entre
   medias), la pantalla de éxito enseña el del servidor.
2. **Los recuentos de «Por confirmar»** (`recurring_pending_counts`, la entrada de
   Recurrentes, la tarjeta de Plan y el módulo de Inicio): el **número de
   instancias elegibles** en estado pendiente, con la precedencia completa de §5
   (omitidas, canceladas, confirmadas, consumidas por pausas, fuera del calendario,
   reabiertas por D1 y P6, reglas archivadas con pendientes por P5). Se calcula
   como `count(*)` sobre **la misma consulta** que alimenta la lista paginada
   `recurring_pending`, sin cursor ni límite. Una prueba pgTAP comprueba, con el
   dataset D-1 a D-7, que el recuento es igual al número de filas que devuelve
   recorrer la lista entera página a página.

**Nada se materializa** (C-8): ni filas de instancias ni movimientos. «Por
confirmar» lista con cursor `(planned_date, rule_id, position)` en páginas de 30.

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
- **La marca es el conjunto de entradas reconocidas, no una fecha** (F141-7). La
  primera versión guardaba el mayor «momento de entrada» y fallaba: Sara descarta
  el 2 de diciembre, crea una mensual que empieza en agosto y aparecen cuatro
  pendientes con fechas anteriores a la marca, y el módulo seguía oculto.
- **Entrada a Por confirmar.** Cada instancia pendiente tiene una **entrada**
  `(rule_id, position, entered_at)`, donde `entered_at` es el mayor de estos
  momentos que se apliquen:
  - el inicio de su día previsto en Bogotá (llegó su fecha);
  - el `created_at` de su regla (una regla creada con fechas pasadas);
  - el momento en que se deshizo su última omisión, `unskipped_at` (**D7, resuelta**: «Sí, que reaparezca (Recomendado)», 3 dic 2026);
  - el `voided_at` del movimiento efectivo cuya anulación la reabrió (D1), o del
    compartido vinculado cuyo Deshacer de Mover a Pareja la reabrió (P6). En las
    dos, el movimiento es uno que quien consulta ya ve.
  Una misma instancia que sale de «Por confirmar» y vuelve a entrar tiene otra
  `entered_at`, así que cuenta como entrada nueva.
- **Descartar.** `home_pending_module(context)` devuelve los recuentos y la lista
  de entradas visibles en ese momento, opaca para la interfaz. Al descartar, la
  pantalla devuelve esa lista a `dismiss_home_pending(context, entries)`, que guarda
  su **intersección** con las entradas que el servidor ve en ese momento. Así nunca
  se reconoce una entrada que la persona no pudo ver (cambios concurrentes durante
  el descarte) ni una fabricada.
- **Mostrar.** El módulo vuelve si alguna entrada pendiente actual del contexto **no
  está** en el conjunto reconocido. Cubre las recurrencias retroactivas (entradas
  nuevas), una omisión deshecha (D7), una reapertura por D1 o P6 y las instancias
  que llegan a su fecha.
- **Privacidad.** El conjunto vive en la fila privada de su dueña (D4: tabla
  `home_dismissals`, RLS solo de su dueña). Solo contiene entradas que ella ve con
  filtros explícitos: en Yo, sus privadas y, en la línea aparte, las compartidas;
  en Nosotros, solo las compartidas. Nada privado de la otra persona entra, sale ni
  cambia el resultado. Pruebas pgTAP con tres cuentas: el módulo de Tomás es
  idéntico con y sin las programaciones privadas de Sara, en los dos contextos.
- **Tamaño.** El conjunto está acotado por las pendientes visibles en el momento
  del descarte (con D-3 diaria, unas 400 entradas).

**Por qué.** Es la regla literal de C-4 («hasta que otra instancia autorizada del
contexto pase a Por confirmar»), y resiste el contraejemplo de F141-7.

**Descartado.**
- Un solo número o una fecha (falla con las retroactivas, F141-7).
- Descartar hasta una fecha fija (no es lo que pidió C-4).
- Calcular el conjunto solo en el servidor al descartar (reconocería entradas que
  la persona no vio).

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

## R14 · Exportación, borrado de cuenta y restauración

**Decisión del plan.**

**Exportación** (`src/lib/db/export.ts`). `planningMoney` gana cuatro colecciones al
final. Las existentes no cambian: ni sus filas, ni su orden (F103-18).

- `recurrences`: las reglas, con su contexto, su estado derivado y sus versiones.
- `recurrence_pauses`: el **historial efectivo** de pausas (F141-11), que incluye:
  - las filas de `recurring_rule_pauses`;
  - en un aporte programado, la pausa `goal_inactive` **derivada** que todavía no
    tiene fila (ADR-018 §3.2 y `[V]` 4). Se exporta con su inicio derivado,
    `ended_on` vacío y la marca `derived: true`, para que el estado y las posiciones
    consumidas se puedan reconstruir.
- `recurrence_occurrences`: las de fecha ≤ exportación, todas las que tienen hechos
  y las previstas hasta el último día del mes siguiente. Llevan posición, estado,
  fecha y versión, **fijadas** cuando las hay, también tras una omisión deshecha
  (pendiente de ADR-016 para el Plan). Cada una lleva su referencia al movimiento:
  - `movement_ref` apunta al **movimiento efectivo autorizado** de la misma
    exportación (como `outing_ref` en la 006, sin UUID internos). En una instancia
    privada con cadena es T2 o T3, que quien exporta ve; en las demás, el propio
    movimiento vinculado;
  - si el efectivo no está activo, la referencia va a la colección histórica.
- `recurrence_link_history`: la colección histórica aparte. Lleva «anulado en este
  contexto» para lo que quien exporta no puede clasificar, y los vínculos con
  `superseded_at` (R6).

Más adelante, `capture_presets` en el PR C. **`goal_status_events` no se exporta como
colección propia (D6, resuelta: «No (Recomendado)», 3 dic 2026).** El estado de la meta y la historia efectiva de pausas ya salen (plan.md, D6).

**Borrado administrativo**: la tabla de ADR-016 §13, más `goal_status_events` (con
`goal_id`) y, en sus PR, `home_dismissals` y `capture_presets`. Ninguno de los
triggers nuevos se suspende si C1 lo confirma. **Cada PR con tablas nuevas tiene su
gate completo** (F141-12), con los mismos elementos que A1:

- alcance y recuento (`scope.sql`);
- cierre (`closure.sql`);
- bloqueos con `lock_timeout`;
- orden de borrado;
- columnas que nombran personas;
- la consulta independiente de la fase 3 de `run.mjs`;
- `check-invariants.sql`;
- `specs/005-gate-mvp-1/contracts/account-deletion.md`;
- el ensayo en `account-deletion.test.ts`.

La guardia operativa (plan.md, paso 7) no se levanta hasta que ese PR esté mergeado,
su ensayo en verde y `closure.sql` ejecutado en producción sin paradas.

**Restauración** (F141-5). `scripts/order-restore-data.mjs` rechaza cualquier tabla
que no esté en su inventario (`tableOrder`), así que cada PR amplía el restaurador
con sus tablas.

- **Orden de carga.** En A1:
  - `goal_status_events`, después de `savings_goals` y de `goal_ledger_entries`;
  - `recurring_rules`, `recurring_rule_versions`, `recurring_rule_pauses` y
    `recurring_occurrences`, después de las metas;
  - `recurring_occurrence_links`, después de `transactions` y de
    `goal_ledger_entries`.

  Todas van antes de `audit_events`. En B, `home_dismissals`, después de
  `profiles`. En C, `capture_presets`, después de `categories` y de `groups`.
- **Historiales protegidos, sin suspender ningún trigger nuevo ni duplicar
  eventos.** Antes de A1 queda definido así:
  - la carga solo **inserta**, y los triggers nuevos de transición y de la raíz
    solo actúan en `update` o `delete`;
  - el trigger de compatibilidad del vínculo comprueba solo lo **estático** (tipo,
    contexto, meta y aportante, ADR-016 §11). Por eso acepta los vínculos
    históricos a movimientos anulados. Que el movimiento esté activo y su fecha sea
    ≤ hoy lo comprueban las funciones (§7.4), no el trigger;
  - `goal_status_events` se carga tal cual desde el respaldo, sin regenerarse:
    - la carga de `savings_goals` es un `insert`, que no dispara el trigger
      `after update`;
    - `goal_void_reactivate` ya se suspende durante la carga
      (`supabase/restore/planning-load-start.sql`), así que ninguna reactivación
      fabrica un evento;
    - la tabla solo exige la clave `(goal_id, goal_version)`; el crecimiento
      estricto se comprueba en la función que registra el evento, no en la carga,
      y no hace falta ordenar las filas.
- **Invariantes.** `check-invariants.sql` gana estos:
  - un vínculo vigente por instancia;
  - un vínculo por movimiento;
  - compatibilidad estática;
  - una pausa abierta por regla;
  - el ancla ≤ la versión de su meta;
  - las versiones de los eventos ≤ la de su meta;
  - ningún evento de una meta inexistente.
- **Ensayos.** Cada PR los ejecuta:
  - `12_restore_schema.test.sql` y el inventario;
  - `restore-planning.test.ts` ampliado con una meta archivada que tuvo un uso
    anulado y reactivado, comprobando que el número de eventos y la versión de cada
    meta son idénticos a los del respaldo;
  - `restore-drill.sh`, con recuento y huella de las tablas nuevas.
- **Si el ensayo demuestra que hace falta suspender algún trigger nuevo**, se para:
  como en la 006, una suspensión durante la carga necesita una autorización
  expresa de los fundadores (AGENTS §17).

**Por qué.** Es lo que ADR-016 §13 y ADR-018 «Consecuencias» piden, y lo que la 006
aprendió con su protocolo de restauración.

**Descartado.**
- Exportar solo reglas: no reconstruye el calendario con P7.
- Regenerar los eventos de Metas al restaurar: duplicaría o inventaría historia.

## R15 · Migraciones y despliegues: primero la base, después el código

**Decisión del plan.** Como en la 006 (R18): cada migración es aditiva y se aplica y
verifica en producción **antes** del merge del PR que la usa. La aplica el gestor.
El código de `main` sigue funcionando con el esquema nuevo porque ninguna función de
MVP-1 cambia y ninguna vista existente gana columnas. El trigger de
`goal_status_events` empieza a registrar al aplicarse; la siembra cubre lo
anterior. Guardia del borrado administrativo: plan.md, paso 7.

**Copia y «sí» antes de cada migración** (FR-065 de la 005; decisión 32.4;
F141-6). El protocolo vale para cada una de las **cinco** migraciones (tres de A1,
una de B y una de C):

1. **Comprobación de solo lectura** de que producción no tiene datos reales: la
   consulta del caso 002-T097, con su salida pegada en el PR.
2. **Sin datos reales:** se registra «no hay copia, lo esperado» (32.4).
   **Con el primer dato real, la copia es obligatoria** antes de migrar, y su
   verificación va en el PR.
3. **El «sí» de un fundador antes de cada paso de escritura** en producción. El
   «Sí, sin copia» de Planes se limitó a sus dos migraciones (maestro, desviaciones
   ratificadas el 2 de diciembre de 2026) y **no se reutiliza**.
4. Aplicar, verificar (`supabase migration list` y las comprobaciones de catálogo
   del PR) y solo entonces hacer el merge.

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

**Decisión del plan.** En SQL, todas las funciones llaman a un auxiliar
`juntia_private.today_bogota()`, que devuelve `(clock_timestamp() at time zone
'America/Bogota')::date`.

**Reloj de pruebas sin parámetro de sesión** (F141-15). La primera versión leía
`juntia.test_today` según `current_user`. Dentro de una función `security definer`,
`current_user` es el dueño de la función, y cualquier sesión puede fijar un
parámetro personalizado. Se descarta. En su lugar:

- **La sustitución vive en una tabla**, `juntia_private.test_clock` (una fila
  opcional con la fecha).
  - Ningún rol de la app tiene privilegios sobre ella: ni `authenticated`, ni
    `anon`, ni `juntia_writer`, ni los demás roles de la app. `today_bogota()` la
    lee como dueño.
  - Solo el dueño de las tablas puede escribirla. En `juntia-dev` y en CI lo hacen
    las pruebas, con la conexión de `tests/integration/support/sql.ts`.
- **En producción la tabla está vacía y lo seguirá.** La verificación de cada
  migración y `check-invariants.sql` exigen cero filas. Ninguna RPC ni ningún rol
  de la app pueden escribirla.
- **Prueba desde las RPC públicas**, no solo llamando al auxiliar. En pgTAP, como
  `authenticated`:
  1. `set juntia.test_today = '2030-01-01'` y `set_config(...)` no cambian lo que
     devuelven `confirm_expense_occurrence` (fecha efectiva futura) ni
     `recurring_pending`;
  2. `insert`/`update` sobre `test_clock` se rechazan como `authenticated` y como
     `juntia_writer`;
  3. una consulta de catálogo confirma que ningún rol de la app tiene privilegios
     sobre la tabla.
- Las pruebas que la usan corren en serie dentro del job `db` (ya es así) y la
  vacían al terminar.

En TypeScript, `todayInBogota()` y las funciones puras reciben `today` como
argumento, como `src/domain/outings/suggest.ts`.

**Por qué.** FR-012b, la ventana de sugerencias, R10 y los casos de medianoche de
ADR-018 `[V]` 4 dependen del día civil.

**Descartado.** `current_date` (zona del servidor); falsear el reloj del sistema en
CI.

> **Para el revisor:** el reloj de pruebas es lo único de este plan que podría
> afectar a producción si se implementa mal. Lo protegen tres cosas:
> - ningún privilegio de la app sobre `test_clock`;
> - cero filas exigidas en producción;
> - la prueba pgTAP desde las RPC públicas.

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

## R20 · Escritura protegida de la historia de la meta y del ancla (ADR-018 §3.1; F141-8)

**Decisión del plan.** ADR-018 fija las garantías; esto es el mecanismo físico.
Sigue el patrón de `juntia_outing_relay` de la 006: un rol sin login dueño de una
sola función.

**Historia de estados (`goal_status_events`).**

- **Rol `juntia_goal_history`.**
  - Es `NOLOGIN`, `NOBYPASSRLS` y no tiene miembros en el estado final. El
    migrador solo es miembro el tiempo de transferir la propiedad, dentro de la
    misma migración.
  - Su único privilegio es `insert` sobre `goal_status_events`, más la lectura de
    `savings_goals` que necesite. No tiene nada sobre `recurring_*`.
- **Función de trigger `juntia_private.record_goal_status_event()`.**
  - Es `security definer`, propiedad de ese rol, con `set search_path = ''`.
  - No tiene `execute` para nadie: `revoke all … from public`, y ningún `grant`.
  - Solo la invoca el trigger.
  - Inserta `(goal_id, NEW.version, NEW.status, clock_timestamp())` cuando
    `OLD.status is distinct from NEW.status`.
- **Trigger nuevo `before update` sobre `savings_goals`, `goals_guard_version`.**
  Es independiente de `goals_guard_transition`, que no se toca. Rechaza:
  - cualquier `update` con `NEW.version < OLD.version`, aunque no cambie el estado;
  - un cambio de `status` con `NEW.version <= OLD.version`.

  Así el cursor crece de forma estricta en cada evento, y la clave
  `(goal_id, goal_version)` impide que dos eventos compartan versión. No cambia
  ninguna función de MVP-1: todas incrementan `version` al cambiar el estado. La
  regresión `13_goals` lo comprueba.
- **Sin cambios posteriores.** `authenticated`, `juntia_writer` y
  `juntia_goal_history` no tienen `update`, `delete` ni `truncate`. Un trigger
  rechaza `update` y `delete` salvo para el dueño de la tabla, que solo los hace en
  el borrado de cuenta.
- **Pruebas** (`15d_goal_status_events`):
  - inserción directa como `authenticated` y como `juntia_writer`: rechazada;
  - `update` que baja `version` sin cambiar el estado: rechazado;
  - cambio de estado sin incremento: rechazado, sin evento y sin cambiar la meta;
  - catálogo del rol, de sus membresías y de quién tiene `execute` sobre la
    función.

**Ancla (`recurring_rules.goal_ack_version`).**

- **Rol `juntia_recurring_anchor`**, con las mismas condiciones. Su único privilegio
  es `update (goal_ack_version)` sobre `recurring_rules`. **`juntia_writer` no
  tiene `update` sobre esa columna.**
- **Función `juntia_private.advance_goal_ack(rule_id, new_version)`.**
  - Es `security definer`, propiedad de ese rol, con `execute` solo para
    `juntia_writer`.
  - La llaman solo `create_recurring_rule` (al insertar, el ancla va en el propio
    `insert`), `resume_recurring_rule` y `change_recurring_frequency`.
- **Trigger `before insert or update` sobre `recurring_rules`.** Rechaza un ancla que:
  - retrocede;
  - supera la versión actual de la meta (que la operación ya bloqueó, R16);
  - aparece en una regla que no es de aporte;
  - cambia sin que la meta esté `active`.
- **Pruebas** (`15a_recurring_tables`):
  - `update` directo del ancla como `juntia_writer`: rechazado por privilegios;
  - las cuatro escrituras incorrectas: rechazadas sin alterar el historial;
  - una búsqueda en `pg_proc.prosrc` confirma que ninguna otra función llama a
    `advance_goal_ack`.

**Por qué.** ADR-018 §3.1 pide privilegio mínimo y prohíbe que un dueño sin
restricciones o `juntia_writer` escriban la historia. Un trigger `after update of
status` sin rol propio no basta: correría con los privilegios de quien actualiza
la meta.

**Descartado.**
- Dar `insert` sobre `goal_status_events` a `juntia_writer`: cualquier función
  expuesta podría fabricar eventos.
- Una variable de sesión que autorice el ancla: es falsificable.

## Lo que no necesita investigación

- Formato de importes como texto y `numeric` (ADR-013 §4; ya en P0).
- Copy y palabras prohibidas (GLOSSARY §9, BRAND §4; las mismas comprobaciones de
  la 006).
- Movimiento reducido, 200 % y `AppIcon` (patrones de P0).
