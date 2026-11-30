# Data model · 006 Planes

Aplica ADR-015 §1–§5, aceptado el 25 de noviembre de 2026. ADR-014 (portadas) sigue aceptado pero **pendiente de implementación**: los fundadores aplazaron las portadas el 30 nov 2026 (P-1 d), y §4 queda como antecedente no normativo.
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
| `cover_id` | — | **Trasladado (P-1 d).** No se crea en esta spec; lo añadirá la spec de las portadas | ADR-014 §2 |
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
  tipo): solo en active (FR-043).
```

## 2. `juntia_data.outing_transactions` — la etiqueta (PR A)

| Columna | Tipo | Regla | Fuente |
| --- | --- | --- | --- |
| `transaction_id` | `uuid` **PK**, FK `transactions` | como máximo un plan por gasto | ADR-015 §2; FR-010 |
| `outing_id` | `uuid` FK `outings` `on delete cascade` | | ADR-015 §2 |
| `tagged_by` | `uuid` FK `auth.users` | | ADR-015 §2 |
| `tagged_at` | `timestamptz` | | ADR-015 §2 |
| `private_owner_user_id` | `uuid` null, FK `auth.users` | la dueña si el gasto es privado; `null` si es compartido. Lo rellena la función de etiquetar y el trigger de compatibilidad lo contrasta con el gasto. Sirve para auditar la cascada sin leer gastos ajenos | research R11; F125-4 |

**Trigger de compatibilidad** (`before insert`), ADR-015 §3 y FR-012:

| Gasto | Plan privado de su dueña | Plan compartido de su pareja |
| --- | --- | --- |
| Privado (`owner_user_id`) | Sí | Sí, si la dueña es integrante activa |
| Compartido (`group_id`) | **No, nunca** | Sí, solo la misma pareja |
| Ingreso | No | No |

Además: `type = 'expense'`, `status = 'active'` en la inserción (salvo la excepción
de Mover a Pareja, R6), la misma moneda, y una pareja `active`. Las liquidaciones
están en `settlements` y no pueden llevar etiqueta por construcción.

**Trigger de bloqueo** (`before insert or delete`): rechaza si el plan está
`closed`. Su única excepción es la inserción hecha con `current_user =
'juntia_outing_relay'`, es decir, desde dentro de `reclassify_to_shared` o de
`undo_reclassify_to_shared`, que son propiedad de ese rol. Además exige la relación
recíproca, el mismo plan compartido y un sucesor activo (research R6). No usa ni
variables de sesión, ni marcas de tiempo, ni XID.

**Sin `update`.** Nadie tiene el privilegio, y un trigger `before update` lo
rechaza también para el dueño de la tabla. Cambiar de plan es borrar la fila y
crear otra en la misma operación, que pasa por los triggers.

**Trigger de auditoría de la cascada** (`after delete`, `security definer` de
`juntia_writer`): si el plan de `OLD` ya no existe y `OLD.private_owner_user_id` no
es nulo, inserta `outing_tag / untag` con el actor real (`auth.uid()`) y
`visible_to_user_id` = esa dueña. Solo lee `OLD` (research R11). **Sin un usuario
en la petición** (`auth.uid()` nulo), **falla**: nunca escribe un evento con actor
nulo ni inventado. El único camino sin usuario es el borrado administrativo de
cuentas, que **suspende este trigger por nombre**, como ya hace con los de solo
inserción (research R15; F125-17).

**Claves foráneas a `auth.users`** de las tablas nuevas (`outings.owner_user_id`,
`created_by` y `updated_by`; `outing_transactions.tagged_by` y
`private_owner_user_id`; `audit_events.visible_to_user_id`): todas **sin
cascada**. El borrado administrativo borra
esas filas explícitamente, en el orden de research R15, antes de que se borre la
cuenta de Auth.

**Rol `juntia_outing_relay`** (PR A): sin login y sin miembros. Es miembro de
`juntia_writer` (hereda exactamente sus privilegios y sus políticas) y dueño de
`reclassify_to_shared` y `undo_reclassify_to_shared`, y de nada más. Ni
`juntia_writer` ni `authenticated` son miembros de él (research R6; F125-3).

**RLS.** Una etiqueta es visible si quien lee ve **el gasto** (RLS de
`transactions`) **y** el plan (RLS de `outings`) (ADR-015 §2.4). Sin escritura
para `authenticated`.

**Gasto anulado.** Conserva su etiqueta (Q22); las lecturas lo excluyen por
`status = 'active'`.

## 3. Ampliaciones de tablas existentes (PR A)

| Tabla | Cambio | Fuente |
| --- | --- | --- |
| `audit_events` | `entity_type` += `outing`, `outing_tag` y `cover_photo` (este último queda reservado, sin uso hasta que vuelvan las portadas, como pide ADR-015 §1) | ADR-015 §1 |
| `audit_events` | `action` += `close`, `reopen`, `delete`, `tag`, `untag` | ADR-015 §1 |
| `audit_events` | columna `visible_to_user_id uuid null` FK `auth.users`: **clasificación**, no permiso ni filtro | ADR-015 §1 y §5; FR-005 |
| `idempotency_records` | `action` += las escrituras nuevas (§5) | ADR-015 §1 |

Se conservan `audit_events_append_only`, `audit_events_no_truncate`, la inserción
solo por `juntia_writer` con `actor_user_id = auth.uid()` y la ausencia de
cualquier lectura para `authenticated`.

**Eventos que emite Planes.** El `entity_id` de un evento `outing` es el id del
plan; el de un evento `outing_tag` es el `transaction_id` de la etiqueta. Así el
borrado administrativo los encuentra con `del_entities` (research R15).

| Operación | `entity_type` / `action` | Lo que guarda | `visible_to_user_id` |
| --- | --- | --- | --- |
| Crear, editar, cerrar, reabrir | `outing` / `create`, `update`, `close`, `reopen` | antes y después del plan (sin cifras de gastos) | `null` |
| Eliminar | `outing` / `delete` | actor, plan, instante y, como mucho, el **número de gastos compartidos** | `null` |
| Etiquetar o quitar un gasto compartido | `outing_tag` / `tag`, `untag` | plan, gasto | `null` |
| Etiquetar o quitar un gasto privado, incluida la etiqueta que recupera el privado restaurado en el Deshacer de D2 | `outing_tag` / `tag`, `untag` | plan, gasto | la **dueña del gasto** |
| Cada etiqueta privada que cae por la cascada al eliminar (un evento por etiqueta, desde el trigger de auditoría) | `outing_tag` / `untag` | el plan y el gasto de esa etiqueta | la **dueña**, también si el actor es la otra persona |

## 4. `juntia_data.cover_photos` — la portada · **Trasladado (P-1 d), antecedente no normativo**

> No se crea en esta spec. Se conserva el diseño de la ronda de revisión para la
> spec que retome las portadas.

Columnas de ADR-014 §2: `id`; `owner_user_id` **XOR** `group_id`; `full_path` y
`thumb_path` (restricción: igual a `u/{owner}/{id}/full.jpg` o
`g/{group}/{id}/full.jpg`, y lo mismo con `thumb`); `full_bytes` y `thumb_bytes`
(≤ 1,5 MB `[V]`); `width`, `height` (lado largo ≤ 2048 `[V]`); `full_sha256` y
`thumb_sha256` (los calcula el servidor al validar, y la ruta de lectura los
comprueba en cada descarga); `focal_x`, `focal_y` (0–100); `status` (`pending |
ready`); `target_entity` (`outing | goal`) y `target_id` (la entidad para la que se
creó); `created_by`; `created_at`.

- **Enlace.** `outings.cover_id` y `savings_goals.cover_id` (nuevas, null, FK `on
  delete restrict`). Solo `attach_cover` enlaza, con las cinco comprobaciones de
  research R12 (fila `pending` de menos de 23 h, autorización vigente, entidad
  activa, versión y los dos objetos).
- **Huérfano** = `pending` de más de 24 h, o `ready` que ninguna meta ni ningún plan
  enlaza. No hay estado propio (research R12).
- **Bucket `covers`.** Privado, `file_size_limit` 1,5 MB y `allowed_mime_types`
  `image/jpeg`. **Políticas propuestas (P-1, reconciliación de ADR-014 §2;
  research R12):**
  - insertar solo en las rutas de una fila `pending` propia de menos de 23 h, sin
    `upsert`;
  - leer solo objetos de una portada `ready` y enlazada a una entidad que quien
    llama ve;
  - borrar solo objetos de una portada no enlazada;
  - nunca actualizar.

  Si los fundadores no aprueban P-1, rigen las de ADR-014 §2 tal como están, y el
  PR C no empieza hasta resolverlo.

## 5. Funciones de escritura

Todas en `juntia_private`, `security definer` y propiedad de `juntia_writer`, con
**dos excepciones de propietario**: `reclassify_to_shared` y
`undo_reclassify_to_shared` pasan a ser propiedad de `juntia_outing_relay` (research
R6; F125-3 y F125-22). Es lo único que permite su paso de etiqueta en un plan
cerrado, y no cambia su firma ni su envoltorio. Todas están
expuestas por un envoltorio `public.*`. Todas reciben `p_idempotency_key`. Los
errores nuevos siguen la serie `JT` y su texto vive en `src/lib/copy/es.ts`. El
contrato completo está en [contracts/db-api.md](contracts/db-api.md).

| Función | PR | Qué hace |
| --- | --- | --- |
| `create_outing` | A | crea un plan privado o de la pareja activa |
| `update_outing` | A | nombre, fechas, presupuesto y tipo; con `expected_version`; solo `active` |
| `close_outing`, `reopen_outing` | A | con `expected_version`; idempotentes por estado (research R10) |
| `delete_outing` | A | solo `active`; audita y borra (la cascada borra las etiquetas) |
| `tag_expenses` | A | asocia de 1 a 200 gastos (`uuid[]`), todo o nada (Q15; FR-014; research R10) |
| `set_expense_outing` | A | pone, cambia o quita el plan de un gasto desde Editar gasto |
| `create_transaction_in_outing`, `create_shared_expense_in_outing`, `create_expense_with_goal_in_outing` | A | alta con plan en una sola operación, con idempotencia del conjunto (research R8) |
| `reclassify_to_shared`, `undo_reclassify_to_shared` | A | redefinidas con el paso de etiqueta (research R7) y **propiedad de `juntia_outing_relay`**, no de `juntia_writer` (research R6). El Deshacer devuelve al privado restaurado su **asociación original** (la etiqueta que conserva el privado anulado), nunca la del compartido: un plan privado si sigue elegible (existe, activo y del mismo usuario); un plan compartido con el paso interno de la función, también cerrado; y sin plan si no lo tenía o si el plan se cerró (privado) o se eliminó. La etiqueta del compartido se queda en él como historial (D2(a) y F125-5, 30 nov 2026) |
| ~~`begin_cover`, `attach_cover`, `remove_cover`~~ | — | **Trasladado (P-1 d)** |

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
