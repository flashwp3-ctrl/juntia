# Data model · 007 Recurrentes y calendario

Concreta ADR-016 §2–§6 y §11–§13, ADR-017 §1 y §4 y ADR-018 §1 y §3 para la
implementación. **No añade ninguna regla de negocio**: donde este documento y un
ADR difieran, manda el ADR, y la diferencia es un error de este documento. Las
columnas exactas las fija la Task de cada migración, que las contrasta con el ADR
línea por línea. Todas las tablas viven en `juntia_data`, con RLS activada y sin
privilegios de escritura para `authenticated` (ADR-013 §2).

## 0. Identificadores de código

Entran en `docs/GLOSSARY.md` con el PR que los usa (los nombres de interfaz ya
están aprobados, 29.14).

| Interfaz | Código |
| --- | --- |
| Recurrentes (ruta) | `plan/recurrentes`; módulo `recurrences` |
| recurrencia | `recurring_rule` (tabla `recurring_rules`); `RecurringRule` en TS |
| Activa · En pausa · Terminó · Finalizada · Archivada | `active` · `paused` · `ended_auto` · `ended_manual` · `archived` (derivado); `lifecycle` guarda `open` · `ended_manual` · `archived` |
| instancia | `occurrence` (`recurring_occurrences`); identidad `(rule_id, position)` |
| Prevista · Por confirmar · Confirmada · Omitida · Cancelada | `forecast` · `pending` · `confirmed` · `skipped` · `cancelled`; además, sin rótulo propio: `consumed` (por una pausa) y `outside` (fuera del calendario) |
| «7 de 24» | `position` / `occurrence_count` |
| Importe fijo · estimado · desconocido | `amount_kind`: `fixed` · `range` · `unknown` |
| aporte programado | `kind = 'goal_contribution'` |
| Atajo | `capture_preset` (`capture_presets`) |
| Gastos de {mes} sin confirmar | `recurring_expense_total` |

## 1. `recurring_rules` — la regla (A1)

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` pk | |
| `kind` | `text` | `expense` · `income` · `goal_contribution`; inmutable |
| `owner_user_id` | `uuid` null | XOR con `group_id`; inmutable |
| `group_id` | `uuid` null | solo `expense`; inmutable (`check`) |
| `goal_id` | `uuid` null | sí y solo sí `goal_contribution`; inmutable |
| `unit` | `text` | `once` · `day` · `week` · `month` · `semimonth`; inmutable (§3.4) |
| `interval` | `smallint` | ≥ 1; inmutable |
| `origin_period_start` | `date` | origen fijo de la rejilla (§3.1, F103-22); inmutable |
| `start_date` | `date` | |
| `end_date` | `date` null | XOR con `occurrence_count` (o ninguno) |
| `occurrence_count` | `integer` null | N ≥ 1 |
| `lifecycle` | `text` | `open` · `ended_manual` · `archived` |
| `ended_on`, `ended_by`, `archived_at` | | coherentes con `lifecycle` (`check`) |
| `goal_ack_version` | `integer` null | obligatoria en `goal_contribution`, nula en las demás; al crear va en el `insert` (igual a la versión de la meta activa); al reanudar la mueve solo `juntia_private.resume_goal_contribution`, que cierra la pausa en la misma transacción; nunca retrocede ni supera la versión de la meta (ADR-018 §3.2; research R20) |
| `version` | `integer` | control optimista (ADR-013 §3.5) |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | |

Triggers: inmutabilidad del contexto y de la rejilla; transición de `lifecycle`
(`open` → `ended_manual` | `archived`, sin vuelta); protección en la raíz `before
delete` (rechaza el borrado de una regla con historia salvo para el dueño de la
tabla, §12); ancla que no retrocede ni supera la versión de la meta (F110-9).

## 2. `recurring_rule_versions` — datos por posición (A1, solo inserción)

| Columna | Regla |
| --- | --- |
| `rule_id`, `version_no` | pk compuesta; `version_no` empieza en 1 |
| `effective_from_position`, `day_from_position` | §4; 1 en la versión 1 |
| `name` | 1–60 caracteres |
| `amount_kind`, `amount_minor`, `amount_min_minor`, `amount_max_minor` | ADR-017 §1: `fixed` → solo `amount_minor`; `range` → mínimo < máximo; `unknown` → ninguno y solo en ingreso condicional; todo > 0 y en pesos enteros |
| `income_type` (`usual`·`extraordinary`), `certainty` (`fixed`·`estimated`·`conditional`), `condition_text` (1–140) | solo en `income`, obligatorios ahí; `condition_text` sí y solo sí `conditional` |
| `category_id` | gasto |
| `payer_user_id`, `split_mode`, `split_percents`, `parts` | gasto compartido, con las reglas de `create_shared_expense` |
| `responsible_user_id` | quién confirma por costumbre (no autoriza nada) |
| `funding_mode` | `reserved` · `transferred_declared`, solo en aporte (ADR-018 §1); aporte solo `fixed` |
| `ref_day`, `weekday`, `semimonth_days smallint[2]`, `once_date` | el día dentro del periodo (§3.2–§3.3): quincenal, el primero en 1–15 y el segundo en 16–31 |
| `created_by`, `created_at` | |

Trigger de compatibilidad con el `kind` de su regla. Ningún `update` ni `delete`
salvo como dueño en cascada.

## 3. `recurring_rule_pauses` — historial de pausas (A1)

`id`, `rule_id`, `reason` (`manual` · `goal_inactive`), `started_on date`,
`ended_on date null`, `created_by`, `ended_by`. Índice único parcial: **una pausa
abierta por regla**. Intervalo de consumo: `started_on < d < ended_on` (§6.2). Solo
`ended_on`/`ended_by` se actualizan, una vez. Las pausas `goal_inactive` se
**materializan al reanudar** con su inicio derivado de `goal_status_events`
(ADR-018 §3.2).

## 4. `recurring_occurrences` — hechos de omisión y cancelación (A1)

`id` (pk), `rule_id`, `position` (único compuesto), `planned_date date` y
`rule_version_no` (**fijados al insertar**, nunca se actualizan, P7 (a)),
`skipped_at`, `skipped_by`, `cancelled_at`, `cancelled_by`, `created_by`,
`created_at`, `unskipped_at` y `unskipped_by` (**D7, resuelta**: «Sí, que reaparezca (Recomendado)», 3 dic 2026). Las dos últimas solo las escribe
`unskip_occurrence`, y un trigger las permite solo en esa transición; amplían las columnas actualizables de ADR-016 §12 con su nota de compatibilidad (research R11). Transiciones permitidas por trigger: omitir (nulo
→ valor), deshacer omisión (valor → nulo, con la precedencia de §6.4), cancelar
(nulo → valor, sin vuelta). Una fila se inserta con el primer hecho (omisión,
cancelación o vínculo) por la operación única de §5; el vínculo la necesita porque
apunta a `occurrence_id`.

## 5. `recurring_occurrence_links` — vínculos ordinarios (A1, solo inserción)

Las columnas de ADR-016 §7.5: `id`, `occurrence_id`, `transaction_id uuid null`
XOR `goal_entry_id uuid null`, `mode` (`created` · `linked`), `created_by`,
`created_at` y `superseded_at null`.

- `unique (transaction_id)` y `unique (goal_entry_id)`: un vínculo ordinario por
  movimiento en toda su historia.
- Índice único parcial `(occurrence_id) where superseded_at is null`: un vínculo
  vigente por instancia.
- **Sustitución** (F141-4): cuando una instancia reabierta (D1 o P6) se vuelve a
  confirmar o vincular, la misma transacción marca el vigente con `superseded_at` y
  después inserta el nuevo (research R6). Solo `superseded_at` se actualiza, una vez.
- Unicidad por contexto del movimiento efectivo (ADR-016 §9): la garantizan estas
  claves y el recorrido de la cadena bajo bloqueo de §7.4 (e).
- Trigger de compatibilidad **estática** (§7.4 b y c: tipo, contexto, meta y
  aportante), que actúa también por SQL directo (SC-007, P10). Que el movimiento
  esté activo y tenga fecha ≤ hoy lo comprueban las funciones. Por eso la
  restauración puede cargar vínculos históricos (research R14).

## 6. `goal_status_events` — historia de estados de la meta (A1, ADR-018 §3.1)

Las columnas de ADR-018 §3.1: `goal_id`, `goal_version` (pk compuesta, cursor),
`status` (`active` · `completed` · `archived`) y `occurred_at`. La fecha civil en
Bogotá se deriva de `occurred_at`.

- **Vía de escritura protegida** (F141-8; research R20): la función de trigger
  `juntia_private.record_goal_status_event()`.
  - Es `security definer` y su dueño es el rol `juntia_goal_history`, que es
    `NOLOGIN`, no tiene miembros, no hereda `juntia_writer` y solo tiene `usage`
    sobre los esquemas, `insert` en esta tabla y su política de RLS de inserción
    (research R20; F141-21).
  - No tiene `execute` para nadie.
  - Inserta un evento cuando `OLD.status is distinct from NEW.status`, también en
    la reactivación de `goal_void_reactivate`.
- **Trigger `goals_guard_version`** (`before update` sobre `savings_goals`, nuevo):
  - rechaza que `version` retroceda en cualquier actualización;
  - rechaza un cambio de estado sin incremento de `version`.
- `authenticated`, `juntia_writer` y `juntia_goal_history` no tienen `update`,
  `delete` ni `truncate`. Un trigger rechaza `update` y `delete` salvo para el
  dueño de la tabla, en el borrado de cuenta.
- **Siembra:** un evento por cada meta ya `completed` o `archived` al aplicar la
  migración.
- **Ni la función ni los triggers leen o escriben recurrencias** (ADR-016 §11.2).

## 6b. Ancla y reloj (A1)

- **`recurring_rules.goal_ack_version`** (research R20; F141-21):
  - `juntia_writer` no tiene `update` sobre la columna;
  - **al crear**, va en el propio `insert`. Un trigger exige que la meta esté
    `active` y que el ancla sea igual a su versión actual;
  - **al reanudar**, la mueve solo `juntia_private.resume_goal_contribution(rule_id)`.
    Es `security definer`, su dueño es el rol `juntia_recurring_anchor`, que no
    hereda `juntia_writer`, y solo `juntia_writer` la puede ejecutar. En la misma
    transacción cierra la pausa (o materializa la derivada) y pone el ancla en la
    versión actual de la meta;
  - el trigger `before insert or update` rechaza que el ancla retroceda, que
    supere la versión de la meta, que aparezca en una regla que no es de aporte,
    que cambie con la meta no activa o que cambie con una pausa abierta;
  - **única excepción:** la carga de restauración, como dueño de la tabla y con el
    indicador `juntia.restore_load` (research R14; F141-20).
- **Reloj** (research R18; F141-24): **no hay tabla ni parámetro de sustitución.**
  `juntia_private.today_bogota()`, solo para `juntia_writer`, y las lecturas usan
  la misma expresión sobre `clock_timestamp()`. Las pruebas controlan las fechas
  con datos relativos al día real de la base.

## 7. Ampliaciones de tablas existentes (A1)

- `audit_events.entity_type` + `recurring_rule`, `recurring_occurrence`;
  `action` + `pause`, `resume`, `end`, `confirm`, `link`, `skip`, `unskip`. Los
  eventos de una regla privada llevan `visible_to_user_id` = su dueña.
- `idempotency_records.action` + las trece acciones de escritura de
  [contracts/db-api.md](contracts/db-api.md).
- Índice `transactions(restored_from_transaction_id) where … is not null`.
- **Nada más**: ninguna columna nueva en tablas ni vistas existentes.

## 8. `home_dismissals` (B; D4, resuelta el 3 dic 2026)

Columnas: `user_id` y `context` (`me` · `us`), que forman la clave primaria
compuesta; `acknowledged jsonb`; y `dismissed_at`.

- `acknowledged` es el conjunto de entradas reconocidas
  `[{rule_id, position, entered_at}]`, que es la intersección de lo que la persona
  vio con lo que el servidor ve (research R11; F141-7).
- RLS: solo su dueña lee la fila.
- Escribe solo `dismiss_home_pending`, una función `security definer`, con un
  upsert.
- La tabla queda fuera de la exportación financiera y dentro del borrado de cuenta y
  del restaurador (research R14).

## 9. `capture_presets` (C; la recoge el ADR corto de los Atajos, D5)

`id`, `owner_user_id` XOR `group_id`, `kind` (`expense` · `income`; ingreso solo
privado), `name` (1–40), `category_id`, `amount_minor null`, `payer_user_id`,
`split_mode`, `split_percents`, `parts`, `note`, `version`, `created_by`, fechas.
Sin estado, calendario ni instancias. Tope en la función de alta: 10 privados por
persona, 10 compartidos por pareja (research R13).

**Ajuste de ADR-019** (9 dic 2026; manda el ADR): la tabla lleva también
`updated_by`, como `outings`, para el alcance del borrado de cuenta (ADR-019 §1 y
§10). Las dos altas usan idempotencia (`idempotency_records.action` + las dos) y las
cuatro escrituras se auditan en `audit_events` (`entity_type` + `capture_preset`; los
eventos de un atajo privado con `visible_to_user_id` = su dueña) (ADR-019 §8). El
contexto no se edita.

**Lo que fijó la implementación del PR C** (`20261210120000_capture_presets.sql`;
detalles de implementación dentro del ADR, que la revisión puede objetar):

- un reparto lleva siempre pagador (`split_mode is null or payer_user_id is not null`).
  Un atajo de la pareja puede llevar solo el pagador: así se crea desde un gasto con
  reparto por importe (precisión de P2 del 9 dic 2026, «Copiar pagador, no el reparto
  (Recomendado)»; ADR-019 §5), y el reparto se elige al anotar.
  `split_percents` solo en `percent` y `parts` solo en `amount` (en `equal` y
  `percent` las partes se derivan del importe al guardar, con ADR-002, como en
  Anotar). Un atajo de la pareja sin reparto usa el reparto inicial de Anotar;
- sin importe, las partes de `amount` se guardan como plantilla y Anotar las
  contrasta con el importe que se escriba;
- desde un movimiento, la descripción se copia como nota (hasta 140 caracteres);
- el evento de auditoría lleva solo `{scope, version}`, nunca los campos del
  atajo, para que sobreviva al borrado sin copiar datos;
- el tope privado se serializa con el advisory lock por la persona que usan las
  escrituras privadas de P0; el de la pareja, con `lock_active_couple`;
- la lectura es `public.capture_presets_list` (`security_invoker`), con `scope`
  `me` · `couple` y el importe como texto.

## 10. Funciones y lecturas

Inventario y firmas: [contracts/db-api.md](contracts/db-api.md).

## 11. Cifras derivadas (dominio, `src/domain/recurrences`)

| Función | Qué devuelve | Gemela en SQL |
| --- | --- | --- |
| `positions(calendar, from, toDate)` | posiciones, periodos y fechas | `juntia_private.recurring_positions` |
| `pastPositionsCount(calendar, today)` | aviso previo de C-8, contando las posiciones enumeradas (no es el recuento de pendientes, R10) | `count(*)` sobre `recurring_positions` en `create_recurring_rule` |
| `versionForPosition(versions, p)` | datos y día de la posición | parte de las lecturas |
| `deriveOccurrenceState(facts, pauses, chain, calendar, today)` | estado con la precedencia de §5 y el movimiento efectivo según el tipo del vínculo (R5) | escrito una vez en `public.recurring_occurrences_between` |
| `effectiveMovement(link, chain)` | cadena solo para un gasto privado; si no, el propio vínculo; error si pasa de 64 pasos | parte de `recurring_occurrences_between` |
| `isLinkCompatible(rule, movement)` | tabla de compatibilidad | trigger de §5 |
| `rankSuggestions(instance, candidates, today)` | hasta 3, orden determinista | `public.recurring_link_suggestions` |
| `expenseTotal(instances, month)` | estructura de ADR-017 §4 | `public.recurring_expense_total` |
| `frequencyChangePreview(rule, newCalendar, today)` | c, N′, lo que se cancela y el arranque (R19) | `public.recurring_end_preview` (modo cambio) |

Todas reciben `today`; ninguna lee el reloj (research R18).
