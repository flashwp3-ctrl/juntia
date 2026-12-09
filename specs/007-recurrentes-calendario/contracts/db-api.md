# Contrato · API de base de datos de Recurrentes

Funciones y lecturas que añade el PR A1 (y B y C donde se indica). Las firmas son
**lógicas**: la Task fija tipos y nombres exactos de parámetros con el patrón de
`create_transaction` (`p_idempotency_key` primero; importes y fechas como `text`).
Ninguna función de MVP-1 ni de Planes se redefine.

## Reglas comunes

- **Escrituras**: `juntia_private.<nombre>` `security definer`, dueño
  `juntia_writer`, `set search_path = ''`; envoltorio `public.<nombre>` `language
  sql security invoker`; `revoke all … from public, anon, authenticated` y `grant
  execute … to authenticated` (el patrón de P0). Cada una usa `begin_write` y
  `finish_write` con su acción en `idempotency_records.action`.
- **Autorización**: la regla debe ser visible (RLS) y, en una privada, de quien
  llama. Lo ajeno da `recurrenceNotFound`, igual que lo inexistente.
- **Precondición de instancia** (research R7): `p_rule_id, p_position,
  p_planned_date, p_version_no`. Listas: `p_expected_cancellations jsonb`.
- **Bloqueos**: research R16 (ADR-016 §14 con la nota de ADR-018).
- **Auditoría**: `recurring_rule` o `recurring_occurrence`, con
  `visible_to_user_id` = dueña en lo privado.
- **Errores nuevos**: rango `JT4xx` (research R7).
- **Lecturas**: vistas `security_invoker` o funciones `language sql stable
  security invoker` con cuerpo estándar; `grant select/execute … to
  authenticated`; filtros de contexto **explícitos** además de la RLS.

## Escrituras de la regla (A1)

| Función | Parámetros (además de la clave) | Hace | Errores propios |
| --- | --- | --- | --- |
| `create_recurring_rule` | `kind`, `context` (`me`·`us`), `goal_id`, calendario (`unit`, `interval`, `start_date`, día, `end_date` o `occurrence_count`), `version jsonb` | Crea regla y versión 1; en aporte exige la meta activa bajo su bloqueo y fija `goal_ack_version`; devuelve `{rule_id, past_pending_count}` (R10) | `recurrenceInvalid`, `goalNotOpen` |
| `update_recurring_rule` | `rule_id`, `expected_version`, `changes jsonb` (datos, día, N, fecha final) | Nueva versión desde c + 1 (y regla del periodo en curso); rechaza reducir N o la fecha por debajo de c o de una posición con hechos; termina sola si ya se cumplió | `versionConflict`, `recurrenceNotEditable`, `recurrenceInvalid` |
| `change_recurring_frequency` | `rule_id`, `expected_version`, `expected_cancellations`, `new_rule jsonb`, `allow_no_successor` | Atómica e idempotente: finaliza (con historia) o elimina (sin historia) la anterior con su lista y crea la nueva con N′ (R19) | `occurrenceChanged`, `frequencyChangeEmpty`, `goalNotOpen` |
| `pause_recurring_rule` | `rule_id`, `expected_version` | Abre una pausa `manual` | `recurrenceNotEditable` |
| `resume_recurring_rule` | `rule_id`, `expected_version` | Cierra la pausa abierta; en aporte, materializa la `goal_inactive` derivada, exige meta activa bajo su bloqueo y avanza el ancla | `goalNotOpen` |
| `end_recurring_rule` | `rule_id`, `expected_version`, `expected_cancellations` | `lifecycle = ended_manual` y cancela la lista (P3) | `occurrenceChanged` |
| `delete_recurring_rule` | `rule_id`, `expected_version`, `expected_cancellations` | Sin historia: borra (cascada). Con historia: archiva y cancela la lista | `occurrenceChanged` |

## Escrituras de una instancia (A1)

| Función | Parámetros (además de clave y precondición) | Hace | Errores propios |
| --- | --- | --- | --- |
| `confirm_expense_occurrence` | `effective_date`, `draft jsonb null`. Campos permitidos del borrador: importe, categoría, pagador, reparto, descripción; con meta, `goal_id`, `own_minor` y `requested_minor`, que nunca salen de la regla. Un gasto con meta va siempre por borrador | Llama a `create_transaction`, `create_shared_expense` o `create_expense_with_goal` con la clave derivada y las comprobaciones previa y posterior de `assert_fresh_inner_write` (research R6; F141-19). Registra el hecho, marca `superseded_at` en el vínculo anterior si la instancia estaba reabierta e inserta el nuevo | `occurrenceAlreadyResolved`, `occurrenceNotEligible`, `occurrenceDateInFuture`, `occurrenceChanged`, `recurrenceInvalid` (un campo fuera de la lista), `confirmKeyCollision` (interno, sin efectos) y los de la interior |
| `confirm_income_occurrence` | `effective_date`, `draft jsonb null`, `shown_amount_minor text null`. Es texto, como todo importe en la frontera (spec 002 FR-008 y su T023; ADR-013 §4.3). Si viene, se lee con `juntia_private.parse_amount_minor` antes de la clave de idempotencia; uno inválido es `invalidAmount` sin efectos. La huella guarda el importe normalizado (ADR-013 §3.1): `0800000000` y `800000000` son la misma petición, y otro importe con la misma clave es `idempotencyKeyReused`. El toque único exige además certeza fija y `shown_amount_minor`, que debe ser igual al importe de la versión en el servidor; si no, `occurrenceChanged` (ADR-016 §7.2). Con borrador, el importe es obligatorio | `create_transaction` con `p_type = 'income'` | ídem |
| `confirm_contribution_occurrence` | `effective_date`, `draft jsonb null`; el único campo permitido del borrador es `funding_mode` | `contribute_to_goal`; meta activa bajo bloqueo; solo la dueña | ídem y `goalNotOpen` |
| `link_occurrence` | `transaction_id` o `goal_entry_id` | Vínculo ordinario tras el filtro duro de §7.4 y el recorrido de la cadena (solo si el movimiento es un gasto privado); sustitución atómica del vigente; aporte histórico a meta inactiva con ADR-018 §6 | `linkNotAllowed`, `occurrenceChainTooLong` |
| `skip_occurrence` | — | Omisión, también por adelantado (D3) | `occurrenceNotEligible` |
| `unskip_occurrence` | — | Deshace con la precedencia de §6.4 (casos A–D) | `skipNotReversible` |

**Toque único, igual en las tres** (SC-004; research R6; F141-25). `draft` nulo
es el toque único. El servidor lo acepta solo si se cumplen tres condiciones:

- la versión es de importe fijo (en ingresos, además, de certeza fija);
- nada cambió;
- la consulta de `recurring_link_suggestions`, bajo el mismo bloqueo, no
  devuelve **ningún movimiento compatible por resolver**.

Si no, da `occurrenceNotEligible`. Con un borrador, la persona puede **elegir
crear** aunque haya sugerencias: es la opción que SC-004 conserva, y vale igual
para gasto, ingreso y aporte.

El **Deshacer de 6 s** no tiene función propia: usa `void_transaction`,
`void_shared_expense` o `void_goal_entry` con `reason = 'undo'` (research R9).

## Lecturas (A1)

| Lectura | Forma | Devuelve |
| --- | --- | --- |
| `recurring_rules_overview` | vista | reglas visibles con contexto, versión vigente, estado derivado, siguiente fecha y «n de N» |
| `recurring_rule_detail(rule_id)` | función → `jsonb` | regla, versiones, pausas, posiciones consumidas, terminó sola o finalizada |
| `recurring_occurrences_between(from, to, context)` | función → `setof` | instancias del rango con estado, importe de su versión, fecha, «n de N» y referencia al movimiento efectivo autorizado |
| `recurring_pending(context, cursor, limit)` | función → `setof` | «Por confirmar», cursor `(planned_date, rule_id, position)`, incluidas las reabiertas por D1 y las de reglas archivadas (P5) |
| `recurring_pending_counts(context)` | función → `jsonb` | `{own, couple}` para la entrada y el módulo de Inicio; en Nosotros solo `couple`. Es `count(*)` sobre la misma consulta que `recurring_pending`. Una prueba pgTAP exige que sea igual a la lista paginada completa (R10). No es el aviso previo de C-8 |
| `recurring_expense_total(month, context)` | función → `jsonb` | estructura de ADR-017 §4 (research R12) |
| `recurring_end_preview(rule_id, mode, new_rule)` | función → `jsonb` | lista exacta a cancelar, lo que desaparece sin historia, c y N′ (R19) |
| `recurring_link_suggestions(rule_id, position)` | función → `setof` | hasta 3, ventana y orden de ADR-016 §7.6 |
| `recurring_link_search(rule_id, position, query, cursor)` | función → `setof` | búsqueda manual con el filtro duro |
| `occurrence_links` | vista | enlaces de quien consulta (FR-019), que la capa de servidor une a Actividad |
| `recurring_link_history` | vista | colección histórica de la exportación (ADR-016 §13) |

**Inventario exacto de `execute` en `juntia_private`** (ADR-016 §11; research
R3; F141-9, F141-22). La sonda C3 lo compara con el catálogo, uno por uno:

1. **Escrituras autorizadas**, con `execute` para `authenticated` por el patrón
   de P0, porque su envoltorio invoker las llama como quien llama:
   - las 13 de A1 de las tablas de arriba;
   - `dismiss_home_pending` (B);
   - las 4 de `capture_presets` (C).
2. **Auxiliar de lectura con `execute` para `authenticated`:** solo
   `recurring_positions`, que es pura e `immutable`.
3. **Auxiliares internos sin `execute` para `authenticated`:**
   - para `juntia_writer`: `today_bogota()`, la cadena,
     `assert_fresh_inner_write` y `resume_goal_contribution`;
   - para `juntia_recurring_anchor`: `lock_goal_resume`, que solo bloquea en
     orden y no escribe (research R20; F141-28);
   - para nadie: `record_goal_status_event()`.

Reglas de las lecturas:

- Las lecturas no llaman a `today_bogota()`. Escriben en su cuerpo la expresión
  canónica sobre `clock_timestamp()`, así que no necesitan privilegios sobre
  ninguna tabla ni función nueva (research R18).
- La precedencia de estados está escrita una sola vez, dentro de
  `public.recurring_occurrences_between`. Las demás lecturas la llaman, y las
  escrituras la llaman bajo bloqueo.
- No hay `occurrence_state` ni `recurring_count_through`.

**Cadena:** toda lectura que resuelve el movimiento efectivo de un vínculo a un
gasto privado falla con `occurrenceChainTooLong` si la cadena pasa de 64 pasos.
Nunca devuelve un estado, un pendiente ni un total con la cadena truncada (R5;
F141-2).

## B y C

| PR | Función | Hace |
| --- | --- | --- |
| B (D4) | `dismiss_home_pending(context, entries jsonb)` | Guarda la intersección de `entries` con las entradas visibles hoy para quien llama (research R11). Una entrada ajena o inventada se descarta sin error y sin revelar nada. No usa idempotencia: repetir la llamada da el mismo resultado |
| B (D4) | `home_pending_module(context)` | `{own, couple, entries, show}`. `entries` son las entradas `(rule_id, position, entered_at)` visibles para quien llama. `show` es verdadero si alguna no está en el conjunto reconocido |
| C | `create_capture_preset`, `create_capture_preset_from_transaction`, `update_capture_preset`, `delete_capture_preset` | con tope y versión; borrado físico (un atajo no es un movimiento). Ajuste de ADR-019 §8: idempotencia en las dos altas, auditoría de las cuatro escrituras y el contexto no editable |
| C | vista `capture_presets_list` | los atajos visibles por contexto: en Yo, los privados de quien llama y los de su pareja; en Nosotros, los de la pareja (ADR-019 §3) |
