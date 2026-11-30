# Data model · 006 Planes

Aplica ADR-015 §1–§5 y ADR-014 §2 y §5, aceptados el 25 de noviembre de 2026.
**No decide nada nuevo:** las columnas y reglas que vienen de un ADR lo citan, y
las pocas que son decisión del plan remiten a `research.md`. Sin cifras reales.

Convenciones heredadas de P0: importes en `bigint` de unidades menores con
`amount_minor % 100 = 0` (COP sin centavos); `uuid` con `gen_random_uuid()`;
`created_at`/`updated_at` `timestamptz`; RLS activada y `revoke all` para
`public`, `anon` y `authenticated` en `juntia_data`; escritura solo por
`juntia_writer` (ADR-013 §2).

## 1. `juntia_data.outings` — el plan (PR A)

| Columna | Tipo | Regla | Fuente |
| --- | --- | --- | --- |
| `id` | `uuid` PK | | |
| `owner_user_id` | `uuid` null, FK `auth.users` | **XOR** con `group_id` | ADR-015 §1; Q4 |
| `group_id` | `uuid` null, FK `groups` | pareja **activa** al crear (`lock_active_couple`) | Q4; edge case «pareja provisional» |
| `name` | `text` | `btrim(name) = name`, 1–60 caracteres; sin unicidad | FR-001; R10 |
| `starts_on`, `ends_on` | `date` null | independientes; si las dos existen, `ends_on >= starts_on`; **no restringen** qué gastos se asocian | FR-001; Q13 |
| `budget_minor` | `bigint` null | `> 0` y `% 100 = 0` si existe; `null` ≠ 0 y nunca se convierte | FR-001; DEC-R01 |
| `outing_type` | `text` null | `trip | outing | event | other` `[P]`: lo usa solo el fallback visual | FR-001; comps 06·2 |
| `cover_id` | `uuid` null, FK `cover_photos` | lo añade el **PR C**; apunta solo a una portada `ready` | ADR-014 §2 |
| `status` | `text` | `active | closed`, por defecto `active` | Q12 |
| `version` | `integer` | `>= 1`; sube al editar, cerrar y reabrir; **no** al etiquetar | 16.15; R10 |
| `created_by`, `updated_by` | `uuid` FK `auth.users` | | ADR-013 |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` **no** cambia al etiquetar | FR-020; R10 |

**RLS.** Lectura: la dueña si `owner_user_id = auth.uid()`; las integrantes
activas si `group_id` es su pareja (`juntia_private.is_group_member`, ADR-013
§5.1). Sin políticas de escritura para `authenticated`. `juntia_writer` tiene las
mismas de lectura más `insert`, `update` y `delete` acotados por el mismo
predicado.

**Transiciones de estado.**

```text
            close (cualquiera de los dos en compartido; la dueña en privado)
  active ─────────────────────────────────────────────▶ closed
     ▲                                                     │
     └──────────────────── reopen ─────────────────────────┘

  delete: solo desde active (Q21). update (nombre, fechas, presupuesto,
  tipo, portada): solo en active (FR-043).
```

## 2. `juntia_data.outing_transactions` — la etiqueta (PR A)

| Columna | Tipo | Regla | Fuente |
| --- | --- | --- | --- |
| `transaction_id` | `uuid` **PK**, FK `transactions` | como máximo un plan por gasto | ADR-015 §2; FR-010 |
| `outing_id` | `uuid` FK `outings` `on delete cascade` | | ADR-015 §2 |
| `tagged_by` | `uuid` FK `auth.users` | | ADR-015 §2 |
| `tagged_at` | `timestamptz` | | ADR-015 §2 |

**Trigger de compatibilidad** (`before insert or update`), ADR-015 §3 y FR-012:

| Gasto | Plan privado de su dueña | Plan compartido de su pareja |
| --- | --- | --- |
| Privado (`owner_user_id`) | Sí | Sí, si la dueña es integrante activa |
| Compartido (`group_id`) | **No, nunca** | Sí, solo la misma pareja |
| Ingreso | No | No |

Además: `type = 'expense'`, `status = 'active'` en la inserción (salvo la excepción
de Mover a Pareja, R6), la misma moneda, y una pareja `active`. Las liquidaciones
están en `settlements` y no pueden llevar etiqueta por construcción.

**Trigger de bloqueo** (`before insert or delete`): rechaza si el plan está
`closed`, con la única excepción de la inserción del sucesor legítimo en Mover a
Pareja y su Deshacer (research R6).

**Sin `update`.** Cambiar de plan es borrar la fila y crear otra en la misma
operación, que pasa por los dos triggers.

**RLS.** Una etiqueta es visible si quien lee ve **el gasto** (RLS de
`transactions`) **y** el plan (RLS de `outings`) (ADR-015 §2.4). Sin escritura
para `authenticated`.

**Gasto anulado.** Conserva su etiqueta (Q22); las lecturas lo excluyen por
`status = 'active'`.

## 3. Ampliaciones de tablas existentes (PR A)

| Tabla | Cambio | Fuente |
| --- | --- | --- |
| `audit_events` | `entity_type` += `outing`, `outing_tag` y `cover_photo` (este último no se usa hasta el PR C) | ADR-015 §1 |
| `audit_events` | `action` += `close`, `reopen`, `delete`, `tag`, `untag` | ADR-015 §1 |
| `audit_events` | columna `visible_to_user_id uuid null` FK `auth.users`: **clasificación**, no permiso ni filtro | ADR-015 §1 y §5; FR-005 |
| `idempotency_records` | `action` += las escrituras nuevas (§5) | ADR-015 §1 |

Se conservan `audit_events_append_only`, `audit_events_no_truncate`, la inserción
solo por `juntia_writer` con `actor_user_id = auth.uid()` y la ausencia de
cualquier lectura para `authenticated`.

**Eventos que emite Planes.**

| Operación | `entity_type` / `action` | Lo que guarda | `visible_to_user_id` |
| --- | --- | --- | --- |
| Crear, editar, cerrar, reabrir | `outing` / `create`, `update`, `close`, `reopen` | antes y después del plan (sin cifras de gastos) | `null` |
| Eliminar | `outing` / `delete` | actor, plan, instante y, como mucho, el **número de gastos compartidos** | `null` |
| Etiquetar o quitar un gasto compartido | `outing_tag` / `tag`, `untag` | plan, gasto | `null` |
| Etiquetar o quitar un gasto privado, incluida la etiqueta que recupera el privado restaurado en el Deshacer de D2 | `outing_tag` / `tag`, `untag` | plan, gasto | la **dueña del gasto** |
| Etiqueta privada que cae por la cascada al eliminar | `outing_tag` / `untag` | plan y los ids de los gastos de esa dueña | la **dueña**, también si el actor es la otra persona |

## 4. `juntia_data.cover_photos` — la portada (PR C)

Columnas de ADR-014 §2: `id`; `owner_user_id` **XOR** `group_id`; `full_path` y
`thumb_path` (restricción: igual a `u/{owner}/{id}/full.jpg` o
`g/{group}/{id}/full.jpg`, y lo mismo con `thumb`); `full_bytes` y `thumb_bytes`
(≤ 1,5 MB `[V]`); `width`, `height` (lado largo ≤ 2048 `[V]`); `full_sha256` y
`thumb_sha256` (ETag); `focal_x`, `focal_y` (0–100); `status` (`pending | ready`);
`created_by`; `created_at`.

- **Enlace.** `outings.cover_id` y `savings_goals.cover_id` (nuevas, null). Una
  restricción en la función de enlazar exige `ready`, el mismo dueño o la misma
  pareja que la entidad y, en un plan, `status = 'active'`.
- **Huérfano** = portada `ready` que ninguna meta ni ningún plan enlaza, o
  `pending` desde hace más de 24 h. No hay estado propio (research R12).
- **Bucket `covers`.** Privado, `file_size_limit` 1,5 MB, `allowed_mime_types`
  `image/jpeg`, sin `update` en `storage.objects`. Las políticas comparan el primer
  segmento de la ruta (`u` o `g`) y el segundo (`auth.uid()` o una pareja de la que
  quien llama es integrante activa).

## 5. Funciones de escritura

Todas en `juntia_private`, `security definer` y propiedad de `juntia_writer`,
expuestas por un envoltorio `public.*`. Todas reciben `p_idempotency_key`. Los
errores nuevos siguen la serie `JT` y su texto vive en `src/lib/copy/es.ts`. El
contrato completo está en [contracts/db-api.md](contracts/db-api.md).

| Función | PR | Qué hace |
| --- | --- | --- |
| `create_outing` | A | crea un plan privado o de la pareja activa |
| `update_outing` | A | nombre, fechas, presupuesto y tipo; con `expected_version`; solo `active` |
| `close_outing`, `reopen_outing` | A | idempotentes por estado |
| `delete_outing` | A | solo `active`; audita y borra (la cascada borra las etiquetas) |
| `tag_expenses` | A | asocia uno o varios gastos, todo o nada (Q15; FR-014) |
| `set_expense_outing` | A | pone, cambia o quita el plan de un gasto desde Editar gasto |
| `create_transaction_in_outing`, `create_shared_expense_in_outing`, `create_expense_with_goal_in_outing` | A | alta con plan en una sola operación (research R8) |
| `reclassify_to_shared`, `undo_reclassify_to_shared` | A | redefinidas con el paso de etiqueta (research R7). El Deshacer devuelve al privado restaurado su plan privado si sigue elegible (existe, activo y del mismo usuario) y, si no, lo restaura sin plan (D2(a), 30 nov 2026) |
| `begin_cover`, `attach_cover`, `remove_cover` | C | ciclo de la portada (research R12) |

## 6. Lecturas

| Lectura | PR | Qué devuelve |
| --- | --- | --- |
| `public.outings_list` (vista) | A | planes visibles con su **total compartido** (compartidos) o su total privado (privados), estado, fechas, presupuesto y tipo; nunca privados ajenos ni propios en la cifra de un plan compartido |
| `public.outing_detail(p_outing_id)` (función `stable`, `security invoker`) | A | todo el detalle en una sola instantánea (research R3) |
| `public.outing_expenses` (vista) | A | gastos activos del plan que quien lee ve, para la lista paginada; cada fila dice si es compartido o privado propio |
| `public.expense_outings` (vista) | A | la etiqueta visible de cada gasto, para Actividad, Editar gasto y la exportación |
| `public.outing_candidates(p_outing_id)` (función) | A | gastos activos compatibles con el plan y sin plan, con los de las fechas del plan primero (Q13, Q15) |

## 7. Cifras derivadas (dominio, `src/domain/outings`)

Para un plan compartido, sobre los gastos **compartidos y activos** de su pareja
etiquetados en él (FR-021):

- **Total** = Σ A.
- **Desglose** = Σ A por categoría; porcentaje entero con mayor residuo (R5).
- **Presupuesto**: `budgetState(total, budget_minor)` y `displayedPercent` de
  `src/domain/budgets`, que son funciones puras; el plan no lee ni escribe
  `budgets` (Q8).
- **Líneas de meta**: por meta, Σ U de los usos vivos (`goal_ledger_entries` de
  tipo `usage` sin su `void`).
- **`plan_paid`** del pagador += A − U.
- **`plan_share`**: reparte A − U con los pesos de las asignaciones originales
  (research R4).
- **Diferencia en este plan** = `plan_paid` − `plan_share`.
- **Invariantes** que el dominio comprueba y las pruebas afirman: Σ `plan_paid` +
  Σ líneas de meta = total; Σ `plan_share` = Σ `plan_paid`; Σ diferencias = 0;
  0 ≤ U ≤ A.

Para un plan privado, total, desglose y presupuesto sobre los gastos privados
activos de su dueña etiquetados en él; sin «Quién pagó» (FR-033).

**Línea aparte de privados propios** en un plan compartido: Σ A de los gastos
privados activos de quien lee etiquetados en él; nunca entra en ninguna cifra de
arriba (Q6, Q9).

Ninguna de estas cifras se guarda: se derivan en cada lectura (ADR-015 §4).
