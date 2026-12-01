# Contrato · API de base de datos de Planes

Funciones `public.*` que llama la app (envoltorios `security invoker` de
`juntia_private.*`, `security definer` de `juntia_writer`, con **dos excepciones de
propietario**: `reclassify_to_shared` y `undo_reclassify_to_shared` son propiedad
de `juntia_outing_relay`, research R6), y lecturas. Aplica
ADR-013, ADR-015 y FR-001 a FR-045. Los nombres de error son claves de
`src/lib/copy/es.ts`; los códigos `JT` nuevos se asignan en el PR A, en la serie
libre siguiente a las de metas, y se listan en su migración.

## Reglas comunes

1. **Idempotencia.** Toda escritura recibe `p_idempotency_key` (UUID) y usa
   `begin_write`/`finish_write`. La misma clave con otro cuerpo da
   `idempotencyKeyReused`; la misma clave con el mismo cuerpo devuelve el resultado
   guardado sin escribir nada.
2. **Orden de bloqueo:** idempotencia → ámbito (advisory del usuario o pareja) →
   gastos (por `id`) → metas → confirmaciones de uso → planes (por `id`)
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
| `close_outing` / `reopen_outing` | `p_outing_id`, `p_expected_version` | el plan. Si ya estaba en el estado pedido, el mismo plan sin evento ni versión nueva, aunque la versión no coincida; si no, cambia el estado y sube la versión (research R10) | `outingNotFound`; `versionConflict` (solo si hay que cambiar el estado y la versión no coincide) |
| `delete_outing` | `p_outing_id`, `p_expected_version` | `{ deleted: id }` | `outingClosed` («Reábrelo para eliminarlo», Q21); `versionConflict` |

- **Quién puede.** Plan privado: su dueña. Plan compartido: cualquiera de las dos
  integrantes activas (Q12, regla 4; FR-042).
- **`delete_outing`** (research R11; F125-4):
  1. Dentro de la transacción, cuenta las etiquetas visibles con
     `private_owner_user_id` nulo, es decir, los gastos **compartidos**, para el
     evento `outing / delete`. No lee ningún gasto privado ajeno.
  2. Borra el plan; la cascada borra todas sus etiquetas.
  3. El trigger de auditoría emite un `outing_tag / untag` por cada etiqueta
     privada que cae, con el actor real y `visible_to_user_id` = su dueña.
  4. Devuelve solo `{ deleted: id }`, sin recuentos.

  Las portadas se trasladaron (P-1 d): en esta spec un plan no tiene portada que
  borrar.

## Escrituras de etiqueta

| Función | Parámetros | Éxito | Errores propios |
| --- | --- | --- | --- |
| `tag_expenses` | `p_outing_id`, `p_transaction_ids uuid[]` (1–200, sin repetidos; es la única firma) | `{ outing_id, tagged: n }`, sin contar los que ya estaban en este plan | `outingClosed`; `outingSelectionChanged` con los ids afectados, que el llamador ya ve: un gasto no existe o no es visible, está anulado, ya no es compatible o ya está en **otro** plan. Se detecta bajo el bloqueo, y no se aplica ninguno (FR-014; research R10) |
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

**Idempotencia del conjunto (F125-1; research R8).** Cada función compuesta:

1. hace **primero** su propio `begin_write`, con su acción y la clave del cliente.
   El fingerprint cubre todos los parámetros, incluido `p_outing_id`. Si la clave
   ya está completa, devuelve el resultado guardado; si es la misma clave con otro
   cuerpo, `idempotencyKeyReused`;
2. llama a la función de P0 **sin cambiar su firma**, con una clave acuñada en la
   llamada (`gen_random_uuid()`; precisión del PR A, F128-15 y F128-16, research R8),
   después de tomar el ámbito del plan;
3. etiqueta con la función interna y la clave derivada `md5(clave ‖ ':' ‖ acción ‖
   ':tag')::uuid`;
4. cierra con `finish_write` y el resultado completo: el del gasto y `outing: {
   id, name }`.

Todo va en una transacción: si la etiqueta falla, no queda ni el gasto ni ningún
registro de idempotencia. Los errores son los de la función de P0 más
`outingClosed`, `outingIncompatible` e `idempotencyKeyReused`.
`idempotency_records.action` admite las tres acciones compuestas.

## Mover a Pareja y Deshacer

`reclassify_to_shared` y `undo_reclassify_to_shared` conservan su firma y sus
errores, y ganan:

- `outingClosed`, con el texto «{plan} está cerrado. Reábrelo para mover este
  gasto» (Q23, plan privado cerrado). Se comprueba **antes** de anular nada;
- en el resultado de `reclassify_to_shared`, `outing: { id, name } | null` y
  `outing_dropped: boolean` (plan privado activo cuya etiqueta no pasa al gasto
  compartido), para que la confirmación y el aviso lo digan;
- en el resultado de `undo_reclassify_to_shared` (F125-18):
  - `outing: { id, name } | null`, el plan del restaurado;
  - `outing_skipped: { id, name } | null`, un plan original que sigue existiendo
    pero no se pudo recuperar (solo un plan privado cerrado).

  Un plan eliminado y la ausencia de plan dan los dos `null`. No se conserva nada
  para distinguirlos (research R7).

**Qué recupera el Deshacer (D2 (a) y F125-5, 30 nov 2026).** La **asociación
original**: la etiqueta que conserva el privado anulado por Mover a Pareja. Nunca
la del gasto compartido al deshacer. Cuatro casos:

| Asociación original | Resultado del privado restaurado |
| --- | --- |
| Plan **privado elegible** (existe, `status = 'active'`, `owner_user_id = auth.uid()`) | se recupera, con la función interna de etiquetar; `outing` = ese plan |
| Plan privado **cerrado** | sin plan; `outing: null`, `outing_skipped` = ese plan; el Deshacer **no falla** |
| Plan privado **eliminado**, o **sin plan** original | sin plan; `outing: null`, `outing_skipped: null` |
| Plan **compartido** de la pareja, activo o cerrado | se recupera con el paso interno de la función (propiedad de `juntia_outing_relay`), incluida la excepción del plan cerrado (ADR-015 §5; Q6; Q23); `outing` = ese plan. Si se eliminó, no queda asociación original: los dos `null` |
| Cualquiera, con una etiqueta puesta, cambiada o quitada en el **gasto compartido** durante los 60 s | no influye: esa etiqueta se queda en el compartido anulado como historial, sin cifras, y el restaurado sigue la fila que le toque arriba |

Garantías (research R7): atomicidad (una transacción), privacidad (evento con
`visible_to_user_id` = quien deshace; ninguna cifra compartida cambia),
idempotencia (la misma clave del Deshacer devuelve el mismo resultado sin escribir)
y sin doble conteo (solo el restaurado está activo). La ventana de 60 s no cambia.

Las reglas de cada caso están en research R7.

## Lecturas

| Lectura | Clase | Columnas o forma | Filtro que define la cifra |
| --- | --- | --- | --- |
| `outings_list` | vista `security_invoker` | `id`, `scope` (`me` o `couple`), `name`, `starts_on`, `ends_on`, `budget_minor`, `outing_type`, `status`, `version`, `total_minor`, `created_at` | compartido: gastos compartidos activos de su pareja; privado: gastos privados activos de su dueña |
| `outing_detail(p_outing_id)` | función `stable`, `security invoker` | `jsonb`: `outing`, `total_minor`, `categories[]` (`category_id`, `amount_minor`), `payer_inputs[]` (por gasto compartido: `amount_minor`, `payer_user_id`, `allocations[]`, `goal_usage[]` con `goal_id`, `goal_name` y `used_minor`), `own_private_minor` y `own_private_count` (solo los del llamador; `null` en un plan privado), `members[]` con `join_order` | el mismo; `own_private_*` por `owner_user_id = auth.uid()` |
| `outing_expenses` | vista | las columnas de la fila de Actividad, más `outing_id` y `is_own_private` | gastos activos del plan que quien lee ve |
| `expense_outings` | vista | `transaction_id`, `outing_id`, `outing_name`, `outing_status`, `outing_scope` | etiqueta visible (gasto y plan visibles) |
| `outing_candidates(p_outing_id)` | función `stable`, `security invoker` | filas de gasto, con `in_dates` | compatibles con el plan, activos y **sin plan**; primero los de las fechas. Un gasto que ya está en otro plan se cambia desde Editar gasto (decisión del plan: «Añadir gastos» nunca saca un gasto de otro plan sin decirlo) |
| `outing_delete_preview(p_outing_id)` | función `stable`, `security invoker` | `{ visible_count }` | gastos activos del plan que **quien elimina** ve, incluidos sus privados; se lee de las tablas, nunca de `audit_events` (FR-005) |

**Precisión del PR A (implementación, sin cambio de alcance).** Las tres funciones de lectura tienen cuerpo SQL
estándar, resuelto al crearse como las vistas, porque `authenticated` no tiene `USAGE` en `juntia_data` ([V7] de
`01_privileges.test.sql`). Por eso no lanzan errores: con un plan que quien lee no ve, `outing_detail` y
`outing_delete_preview` devuelven `null` y `outing_candidates` no da filas, exactamente igual que con un plan
inexistente (regla 4). El adaptador (`src/lib/db/outings.ts`) convierte ese `null` en `outingNotFound`.

**Prueba de que las cifras compartidas no dependen de quién lee** (ADR-015 V6;
US-3, escenario 5): `outings_list.total_minor` y todas las cifras de
`outing_detail` salvo `own_private_*` son idénticas leídas por Sara y por Tomás,
antes y después de que Sara etiquete un gasto privado.
