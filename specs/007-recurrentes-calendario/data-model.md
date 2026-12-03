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
| `goal_ack_version` | `integer` null | obligatoria en `goal_contribution`, nula en las demás; solo la escriben crear y reanudar (ADR-018 §3.2) |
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

`rule_id`, `position` (pk compuesta), `planned_date date` y `rule_version_no`
(**fijados al insertar**, nunca se actualizan, P7 (a)), `skipped_at`, `skipped_by`,
`cancelled_at`, `cancelled_by`, `created_by`, `created_at`. Transiciones permitidas
por trigger: omitir (nulo → valor), deshacer omisión (valor → nulo, con la
precedencia de §6.4), cancelar (nulo → valor, sin vuelta). Una fila se inserta con
el primer hecho (omisión, cancelación o vínculo) por la operación única de §5.

## 5. `recurring_occurrence_links` — vínculos ordinarios (A1, solo inserción)

`id`, `rule_id`, `position`, `transaction_id uuid null` XOR `goal_entry_id uuid
null`, `via` (`confirm` · `link`), `superseded_at null`, `created_by`,
`created_at`. Únicos parciales: **un vínculo vigente** (`superseded_at is null`)
por `(rule_id, position)`; **un vínculo ordinario en toda la historia** por
`transaction_id` y por `goal_entry_id` (§7.5), y por contexto (P5: Ana no vincula
T3 a otra instancia privada suya). Trigger de compatibilidad (§7.4 b y c: tipo,
contexto, meta y aportante) que repite la tabla de la spec aunque se llame por SQL
directo (SC-007, P10). Solo `superseded_at` se actualiza, una vez.

## 6. `goal_status_events` — historia de estados de la meta (A1, ADR-018 §3.1)

`goal_id`, `goal_version` (pk compuesta, cursor), `from_status`, `to_status`,
`occurred_at`, `occurred_on date` (Bogotá), `actor_user_id`. Insertada por un trigger
`after update of status on savings_goals` cuando el estado cambia de verdad, en la
misma transacción (también la reactivación de `goal_void_reactivate`). Rechaza una
transición sin incremento de `version` o que retrocede. `authenticated` y
`juntia_writer` no la escriben ni la borran; el dueño sí, para el borrado de
cuenta. Siembra: un evento por meta ya `completed` o `archived` al aplicar la
migración. **El trigger no lee ni escribe recurrencias** (ADR-016 §11.2).

## 7. Ampliaciones de tablas existentes (A1)

- `audit_events.entity_type` + `recurring_rule`, `recurring_occurrence`;
  `action` + `pause`, `resume`, `end`, `confirm`, `link`, `skip`, `unskip`. Los
  eventos de una regla privada llevan `visible_to_user_id` = su dueña.
- `idempotency_records.action` + las trece acciones de escritura de
  [contracts/db-api.md](contracts/db-api.md).
- Índice `transactions(restored_from_transaction_id) where … is not null`.
- **Nada más**: ninguna columna nueva en tablas ni vistas existentes.

## 8. `home_dismissals` (B; D4, resuelta el 3 dic 2026)

`user_id`, `context` (`me` · `us`) (pk compuesta), `pending_since_max timestamptz`,
`dismissed_at`. RLS: solo su dueña lee; escribe una función `security definer`
(upsert). Fuera de la exportación financiera; dentro del borrado de cuenta.

## 9. `capture_presets` (C; la recoge el ADR corto de los Atajos, D5)

`id`, `owner_user_id` XOR `group_id`, `kind` (`expense` · `income`; ingreso solo
privado), `name` (1–40), `category_id`, `amount_minor null`, `payer_user_id`,
`split_mode`, `split_percents`, `parts`, `note`, `version`, `created_by`, fechas.
Sin estado, calendario ni instancias. Tope en la función de alta: 10 privados por
persona, 10 compartidos por pareja (research R13).

## 10. Funciones y lecturas

Inventario y firmas: [contracts/db-api.md](contracts/db-api.md).

## 11. Cifras derivadas (dominio, `src/domain/recurrences`)

| Función | Qué devuelve | Gemela en SQL |
| --- | --- | --- |
| `positions(calendar, from, toDate)` | posiciones, periodos y fechas | `juntia_private.recurring_positions` |
| `countPositionsThrough(calendar, date)` | recuento aritmético (C-8) | `juntia_private.recurring_count_through` |
| `versionForPosition(versions, p)` | datos y día de la posición | parte de las lecturas |
| `deriveOccurrenceState(facts, pauses, calendar, today)` | estado con la precedencia de §5 | `juntia_private.occurrence_state` |
| `isLinkCompatible(rule, movement)` | tabla de compatibilidad | trigger de §5 |
| `rankSuggestions(instance, candidates, today)` | hasta 3, orden determinista | `public.recurring_link_suggestions` |
| `expenseTotal(instances, month)` | estructura de ADR-017 §4 | `public.recurring_expense_total` |
| `frequencyChangePreview(rule, newCalendar, today)` | c, N′, lo que se cancela y el arranque (R19) | `public.recurring_end_preview` (modo cambio) |

Todas reciben `today`; ninguna lee el reloj (research R18).
