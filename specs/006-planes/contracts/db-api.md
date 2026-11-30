# Contrato · API de base de datos de Planes

Funciones `public.*` que llama la app (envoltorios `security invoker` de
`juntia_private.*`, `security definer` de `juntia_writer`), y lecturas. Aplica
ADR-013, ADR-015 y FR-001 a FR-045. Los nombres de error son claves de
`src/lib/copy/es.ts`; los códigos `JT` nuevos se asignan en el PR A, en la serie
libre siguiente a las de metas, y se listan en su migración.

## Reglas comunes

1. **Idempotencia.** Toda escritura recibe `p_idempotency_key` (UUID) y usa
   `begin_write`/`finish_write`. La misma clave con otro cuerpo da
   `idempotencyKeyReused`; la misma clave con el mismo cuerpo devuelve el resultado
   guardado sin escribir nada.
2. **Orden de bloqueo:** pareja → gastos (por `id`) → planes (por `id`) → portada
   (research R9).
3. **Estado del plan** después del bloqueo: si se necesita `active` y está
   `closed`, `outingClosed`.
4. **Visibilidad.** Lo que el llamador no ve responde igual que lo inexistente
   (`outingNotFound`, `transactionNotFound`). Ningún error, recuento ni mensaje
   revela un gasto privado ajeno (FR-020).
5. **Auditoría** según `data-model.md` §3.
6. **Etiquetar no toca** `outings.version`, `outings.updated_at` ni ninguna
   columna de `transactions` (Q15; FR-013; FR-020).

## Escrituras del plan

| Función | Parámetros (además de la clave) | Éxito | Errores propios |
| --- | --- | --- | --- |
| `create_outing` | `p_scope` (`me` o `couple`), `p_name`, `p_starts_on`, `p_ends_on`, `p_budget` (texto de importe o `null`), `p_outing_type` | el plan creado | `coupleNotActive` (alcance `couple` sin pareja activa); `invalidOutingName`; `invalidOutingDates`; `invalidAmount` |
| `update_outing` | `p_outing_id`, `p_expected_version` y los mismos campos | el plan con la versión nueva | `outingClosed`; `versionConflict`; y los de validación |
| `close_outing` / `reopen_outing` | `p_outing_id` | el plan; si ya estaba en ese estado, el mismo sin evento nuevo | `outingNotFound` |
| `delete_outing` | `p_outing_id`, `p_expected_version` | `{ deleted: id }` | `outingClosed` («Reábrelo para eliminarlo», Q21); `versionConflict` |

- **Quién puede.** Plan privado: su dueña. Plan compartido: cualquiera de las dos
  integrantes activas (Q12, regla 4; FR-042).
- **`delete_outing`.** Dentro de la transacción y antes del `delete`: calcula el
  número de gastos **compartidos** etiquetados para el evento `outing / delete`, y
  por cada dueña de gastos privados etiquetados emite un `outing_tag / untag` con
  `visible_to_user_id` = esa dueña. Después borra el plan; la cascada borra todas
  las etiquetas. Con el PR C, si el plan tenía portada, la desenlaza en la misma
  transacción y la borra de Storage después del commit (ADR-014 §5).

## Escrituras de etiqueta

| Función | Parámetros | Éxito | Errores propios |
| --- | --- | --- | --- |
| `tag_expenses` | `p_outing_id`, `p_transaction_ids uuid[]` (1–200) | `{ outing_id, tagged: n }` | `outingClosed`; `outingIncompatible` (FR-012); `outingSelectionChanged` (un gasto se anuló, ya tiene un plan o cambió de contexto: no se aplica ninguno, FR-014) |
| `set_expense_outing` | `p_transaction_id`, `p_outing_id` (o `null` para quitar) | `{ transaction_id, outing_id }` | `outingClosed` (si el plan de origen **o** el de destino está cerrado, FR-013); `outingIncompatible` |

- **Quién puede.** Quien puede editar el gasto: la dueña en privados; cualquiera de
  las dos en compartidos (20.12).
- **Cambiar de plan** (de A a B): bloquea A y B por `id`, borra la etiqueta de A e
  inserta la de B, con un solo evento `outing_tag / tag` que guarda el origen.
- **Gasto ya en el mismo plan:** éxito sin cambio y sin evento.

## Alta con plan (research R8)

| Función | Compone | Parámetros extra |
| --- | --- | --- |
| `create_transaction_in_outing` | `create_transaction` | `p_outing_id` |
| `create_shared_expense_in_outing` | `create_shared_expense` | `p_outing_id` |
| `create_expense_with_goal_in_outing` | `create_expense_with_goal` | `p_outing_id` |

Llaman a la función de P0 con la clave recibida y etiquetan con una clave derivada
determinista (`uuid` v5 de la clave original y la acción), dentro de la misma
transacción. Si el etiquetado falla, falla todo y no queda gasto. Los errores son
los de la función de P0 más `outingClosed` y `outingIncompatible`. Las funciones de
P0 no cambian.

## Mover a Pareja y Deshacer

`reclassify_to_shared` y `undo_reclassify_to_shared` conservan su firma y sus
errores, y ganan:

- `outingClosed`, con el texto «{plan} está cerrado. Reábrelo para mover este
  gasto» (Q23, plan privado cerrado). Se comprueba **antes** de anular nada;
- en el resultado de `reclassify_to_shared`, `outing: { id, name } | null` y
  `outing_dropped: boolean` (plan privado activo cuya etiqueta no pasa al gasto
  compartido), para que la confirmación y el aviso lo digan;
- en el resultado de `undo_reclassify_to_shared`, `outing: { id, name } | null` y
  `outing_restored: boolean`.

**Deshacer con plan privado (D2 (a), 30 nov 2026).** Si el privado original estaba
en un plan privado, el privado restaurado recupera esa etiqueta solo si el plan es
**elegible**: existe, `status = 'active'` y `owner_user_id = auth.uid()`. Si no,
se restaura sin plan, con `outing_restored: false`, y el Deshacer **no falla**.
Atomicidad, privacidad (`visible_to_user_id` = quien deshace), idempotencia (la
misma clave del Deshacer) y sin doble conteo (solo el restaurado está activo):
research R7.

Las reglas de cada caso están en research R7.

## Lecturas

| Lectura | Clase | Columnas o forma | Filtro que define la cifra |
| --- | --- | --- | --- |
| `outings_list` | vista `security_invoker` | `id`, `scope` (`me` o `couple`), `name`, `starts_on`, `ends_on`, `budget_minor`, `outing_type`, `status`, `version`, `cover_id` (PR C), `total_minor`, `created_at` | compartido: gastos compartidos activos de su pareja; privado: gastos privados activos de su dueña |
| `outing_detail(p_outing_id)` | función `stable`, `security invoker` | `jsonb`: `outing`, `total_minor`, `categories[]` (`category_id`, `amount_minor`), `payer_inputs[]` (por gasto compartido: `amount_minor`, `payer_user_id`, `allocations[]`, `goal_usage[]` con `goal_id`, `goal_name` y `used_minor`), `own_private_minor` y `own_private_count` (solo los del llamador; `null` en un plan privado), `members[]` con `join_order` | el mismo; `own_private_*` por `owner_user_id = auth.uid()` |
| `outing_expenses` | vista | las columnas de la fila de Actividad, más `outing_id` y `is_own_private` | gastos activos del plan que quien lee ve |
| `expense_outings` | vista | `transaction_id`, `outing_id`, `outing_name`, `outing_status`, `outing_scope` | etiqueta visible (gasto y plan visibles) |
| `outing_candidates(p_outing_id)` | función `stable`, `security invoker` | filas de gasto, con `in_dates` | compatibles con el plan, activos y **sin plan**; primero los de las fechas. Un gasto que ya está en otro plan se cambia desde Editar gasto (decisión del plan: «Añadir gastos» nunca saca un gasto de otro plan sin decirlo) |
| `outing_delete_preview(p_outing_id)` | función `stable`, `security invoker` | `{ visible_count }` | gastos activos del plan que **quien elimina** ve, incluidos sus privados; se lee de las tablas, nunca de `audit_events` (FR-005) |

**Prueba de que las cifras compartidas no dependen de quién lee** (ADR-015 V6;
US-3, escenario 5): `outings_list.total_minor` y todas las cifras de
`outing_detail` salvo `own_private_*` son idénticas leídas por Sara y por Tomás,
antes y después de que Sara etiquete un gasto privado.
