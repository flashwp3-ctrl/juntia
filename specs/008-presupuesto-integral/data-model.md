# Data model · 008 Presupuesto integral v1 («Distribución mensual»)

> **Qué es.** La forma exacta de las tablas, restricciones y cifras derivadas que
> ADR-021 decidió (§2 a §4), con los nombres definitivos de
> [research.md](research.md) R3. **Donde este documento y ADR-021 difieran, manda
> el ADR** y este se corrige. Importes en «minor» como el resto de la app:
> centavos de COP en `bigint`, siempre múltiplos de 100 (pesos enteros, ADR-021
> §2.6); en la API viajan como texto. Todo día y mes es de `America/Bogota`.

## 0. Identificadores de código

| Concepto (spec, ADR-021) | Identificador | Dónde |
| --- | --- | --- |
| Distribución (raíz) | `distributions` | `juntia_data` |
| Revisión | `distribution_revisions` | `juntia_data` |
| Asignación | `distribution_allocations` | `juntia_data` |
| Marca de provisión | `distribution_provision_marks` | `juntia_data` |
| Cifra de lo común («Lo de Nosotros») | `distribution_shared_figures` | `juntia_data` |
| Vigente · ajuste · ajuste retirado | `kind`: `standing` · `adjustment` · `adjustment_cleared` | columna |
| Elección de la operación | `op`: `create` · `from_this_month` · `only_this_month` · `future_adjustment` · `clear_adjustment` · `review_base` | columna |
| Base: sin base · propia · heredada | `base_mode`: `none` · `own` · `inherit` | columna |
| Destinos guardados | `destination`: `day_to_day` · `commitments` · `goal` · `other` | columna |
| Destinos mostrados | `day_to_day` · `commitments` · `provisions` · `goals` · `shared` (Lo de Nosotros) · `other` | dominio y API |
| Rol de la proyección | `juntia_figures_reader` | rol |
| Indicador de restauración | `juntia.distribution_restore_load` | GUC local |
| Restricción diferida | `distribution_revisions_month_final` | constraint trigger |
| Horizonte | `distribution_horizon_months()` = 12; `DISTRIBUTION_HORIZON_MONTHS = 12` | SQL y dominio |
| Umbral de desactualización | `BASE_STALE_AFTER_DAYS = 90` | dominio |
| Ruta | `/plan/distribucion?mes=AAAA-MM` | app |
| Módulo de dominio | `src/domain/distribution/` | código |

## 1. `distributions` — la raíz

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `owner_user_id` | `uuid` null → `auth.users(id)` | Yo |
| `group_id` | `uuid` null → `groups(id)` | Nosotros |
| `version` | `integer` not null, ≥ 1 | = mayor `seq` de sus revisiones |
| `created_by`, `updated_by` | `uuid` not null → `auth.users(id)` | `auth.uid()` |
| `created_at`, `updated_at` | `timestamptz` not null | `updated_at` = `recorded_at` de la última operación (R5) |

- `check ((owner_user_id is null) <> (group_id is null))` (XOR).
- Únicos: `distributions_owner_key (owner_user_id)` y
  `distributions_group_key (group_id)`: una por contexto.
- Trigger de **actualización restringida**: solo cambian `version`,
  `updated_by` y `updated_at`, y `version` solo sube de 1 en 1; sin `delete`
  salvo para el dueño de la tabla (borrado administrativo, ADR-021 §2.6).

## 2. `distribution_revisions` — cada revisión, inmutable

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `distribution_id` | `uuid` not null → `distributions(id)` | |
| `seq` | `integer` not null, ≥ 1 | versión de la raíz tras la operación |
| `part` | `smallint` not null, 1 o 2 | orden dentro de la operación |
| `op` | `text` not null | §0 |
| `kind` | `text` not null | §0 |
| `written_month` | `date` not null, día 1 | mes de referencia (R6) |
| `recorded_at` | `timestamptz` not null | instante de referencia (R5) |
| `month` | `date` not null, día 1 | mes que rige (en `standing`, desde el que rige) |
| `base_mode` | `text` not null | §0 |
| `base_minor` | `bigint` null | ≥ 0, múltiplo de 100, ≤ 99.999.999.900 |
| `base_written_on` | `date` null | día de Bogotá |
| `created_by` | `uuid` not null → `auth.users(id)` | |
| `created_at` | `timestamptz` not null default `now()` | |

**Únicos e índices:** `unique (distribution_id, seq, part)`; índice
`(distribution_id, kind, month, seq desc, part desc)` para la regla de §3.2.

**`check` estáticos** (ADR-021 §2.6), que una fila restaurada cumple igual:

- `extract(day from month) = 1` y `extract(day from written_month) = 1`;
- **la base, campo por campo** (F173-1): `case when base_mode = 'own' then
  base_minor is not null and base_written_on is not null else base_minor is null
  and base_written_on is null end`. Con `own`, los dos presentes; con `none` o
  `inherit`, **los dos nulos**: un campo presente y el otro nulo se rechaza en los
  tres modos;
- **la base por `kind`**, que es lo que una restricción estática puede ver sin
  leer la raíz: `standing` → `none` u `own`; `adjustment` → `none`, `own` o
  `inherit`; `adjustment_cleared` → `none`. Lo que depende del contexto lo pone el
  trigger de contexto (abajo);
- por `op`:

| `op` | `kind` · `part` | `month` |
| --- | --- | --- |
| `create` | `standing` · 1 | `= written_month` |
| `from_this_month` | `adjustment_cleared` · 1 y `standing` · 2, o solo `standing` · 1 | `= written_month` |
| `only_this_month` | `adjustment` · 1 | `= written_month` |
| `future_adjustment` | `adjustment` · 1 | `> written_month` y `≤ written_month + 12 meses` |
| `clear_adjustment` | `adjustment_cleared` · 1 | `> written_month` y `≤ written_month + 12 meses` |
| `review_base` | `standing` · 1 (`= written_month`) o `adjustment` · 1 (`≥ written_month` y `≤ +12`) | según `kind` |

- `part = 2` solo en `from_this_month`.

**Triggers:**

- `distribution_revisions_insert_only`: sin `update` ni `delete` (salvo el dueño
  de la tabla en el borrado administrativo).
- `distribution_revisions_month_guard` (`before insert`): rechaza `month <
  month_bogota(clock_timestamp())`, salvo restauración (R11).
- `distribution_revisions_month_final` (constraint trigger `deferrable initially
  deferred`): `written_month ≥ month_bogota(clock_timestamp())` al final; salvo
  restauración, drenado antes de apagar el indicador (R11).
- `distribution_revisions_context` (`before insert`, lee la raíz): **en Nosotros,
  `base_mode = 'none'` en todo `kind`**, también en los ajustes (FR-010; ADR-021
  §2.2 y §2.6: «`none` en toda revisión de Nosotros»); **en Yo, un `adjustment`
  es `own` o `inherit`, nunca `none`** (34.16; ADR-021 §2.5: «un ajuste nunca
  declara “sin base”», que es la regla de los ajustes de Yo, porque solo Yo tiene
  base). `own` e `inherit` existen solo en Yo.

**Pruebas de la base** (`17a_distribution_tables.test.sql`, filas insertadas como
dueño; F173-1). Aceptadas: Yo `standing` `none` con los dos nulos; Yo `standing`
`own` con los dos; Yo `adjustment` `own` con los dos; Yo `adjustment` `inherit`
con los dos nulos; Nosotros `standing` y `adjustment` `none` con los dos nulos;
`adjustment_cleared` `none` en los dos contextos. Rechazadas: `own` con
`base_minor` nulo; `own` con `base_written_on` nulo; `none` con `base_minor` y
fecha nula; `none` con fecha y `base_minor` nulo; `inherit` con cualquiera de
los dos presente; `inherit` en `standing`; `own` o `inherit` en
`adjustment_cleared`; Yo `adjustment` `none`; Nosotros `adjustment` `own` y
`inherit`; Nosotros `standing` `own`.

**Invariantes de la copia** (`check-invariants.sql`; ADR-021 §7.4): `seq` de 1 a
`version` sin huecos; `part` desde 1 sin huecos y dos solo en
`from_this_month`; `written_month = month_bogota(recorded_at)` y
`written_month ≥ month_bogota(created_at)`; `recorded_at` igual dentro de una
operación y **estrictamente creciente** con `seq` en cada raíz (R5).

## 3. `distribution_allocations` — asignaciones de una revisión

| Columna | Tipo | Regla |
| --- | --- | --- |
| `revision_id` | `uuid` not null → `distribution_revisions(id)` | |
| `destination` | `text` not null | `day_to_day` · `commitments` · `goal` · `other` |
| `goal_id` | `uuid` null → `savings_goals(id)` | sí y solo sí `goal` |
| `label` | `text` null | sí y solo sí `other`; `label = btrim(label)` y de 1 a 40 caracteres (R4) |
| `amount_minor` | `bigint` not null | ≥ 0, múltiplo de 100, ≤ 99.999.999.900 |

- Únicos parciales: `(revision_id, destination) where destination <> 'goal'` y
  `(revision_id, goal_id) where destination = 'goal'`.
- **No hay fila** = «sin asignación»; fila con `0` = «$0 asignado» (C-3; ADR-021
  §2.5).
- Trigger **de contexto** (`distribution_allocations_context`): en Yo, la meta es
  privada de la dueña de la raíz; en Nosotros, compartida de esa pareja (ADR-021
  §2.4). Lee sin `for share`.
- Trigger de **solo inserción**. Ninguna fila en una revisión
  `adjustment_cleared`.

## 4. `distribution_provision_marks` — marcas de provisión

| Columna | Tipo | Regla |
| --- | --- | --- |
| `revision_id` | `uuid` not null → `distribution_revisions(id)` | |
| `goal_id` | `uuid` not null → `savings_goals(id)` | |

- Único `(revision_id, goal_id)`. La marca existe sin asignación (FR-032a).
- **Exclusividad por construcción:** el destino mostrado de una fila `goal` es
  `provisions` si su meta está marcada en la misma revisión, y `goals` si no.
- Mismo trigger de contexto y de solo inserción que §3. Ninguna en
  `adjustment_cleared`.
- **Metas no cambia**: ni `savings_goals`, ni su tipo, estado o ledger (34.6, P-7).

## 5. `distribution_shared_figures` — la cifra de lo común

| Columna | Tipo | Regla |
| --- | --- | --- |
| `revision_id` | `uuid` not null, **único** → `distribution_revisions(id)` | una por revisión de Yo |
| `user_id` | `uuid` not null | la dueña de la revisión |
| `group_id` | `uuid` null | pareja activa al escribir, o nulo |
| `kind`, `month`, `seq`, `part`, `recorded_at` | copia de su revisión | para resolver sin leer Yo |
| `amount_minor` | `bigint` null | nulo = no declarada; ≥ 0, múltiplo de 100, ≤ 99.999.999.900 (N-4); **siempre nulo si `group_id` es nulo** (34.19) |
| `changes_figure` | `boolean` not null | de la operación entera (R8) |
| `written_on` | `date` not null | día de la operación (R6) |
| `created_at` | `timestamptz` not null | |

- **Clave foránea** `(group_id, user_id)` → `group_members(group_id, user_id)`
  (no a `groups`; ADR-021 §6.4, R14).
- Índices: `(user_id, kind, month, seq desc, part desc)` y parcial
  `(user_id, recorded_at) where changes_figure` (ADR-021 §5.4).
- Trigger de **pareja activa al escribir** (`distribution_shared_figures_pair`):
  `user_id` es la dueña de la revisión y `group_id`, nula o una pareja de la que es
  miembro activo **y cuyo grupo tiene `groups.status = 'active'`** (M-7: la pareja
  provisional también tiene fila `active` en `group_members`, así que ser
  miembro activo no basta); salvo restauración (R11). La escritura calcula
  `group_id` con la misma condición, y con un importe sin pareja así responde
  `JT608`. Trigger de **solo inserción**. Prueba (34.19): Ana con su pareja
  provisional (invitación pendiente) declara una cifra → `JT608`; con la cifra
  nula → fila con `group_id` nulo.
- RLS: **solo su dueña** lee las filas (política para `authenticated` y
  `juntia_writer`). Las políticas de lectura de las cuatro tablas de la
  distribución son **por fila** (errata C1 de [contracts/db-api.md](contracts/db-api.md)):
  la raíz elige su contexto con un `case` y las hijas comprueban su padre con una
  sonda escalar. La pareja ve la cifra solo por `distribution_figures` (§8),
  cuyo rol tiene su propia política y los permisos de
  [contracts/db-api.md](contracts/db-api.md), «`juntia_figures_reader`: el juego
  completo».
- **Funciones de trigger** de las cinco tablas: `security invoker`, `set
  search_path = ''`, sin `execute` para `public`, `anon`, `authenticated` ni
  `juntia_writer` (N-2; precedente `recurring_rules_anchor` y
  `goal_status_events_guard`).
- Invariantes de la copia: 1:1 con las revisiones de Yo, ninguna en Nosotros;
  copia igual a su revisión; nulo con `group_id` nulo; mismo `changes_figure` en
  toda la operación.

## 6. Ampliaciones de tablas existentes

Una sola migración versionada (R2) amplía, sin cambiar nada más:

- `audit_events_entity_type_check`: + `distribution`;
- la restricción de `action` de `audit_events`: + `adjust`;
- `idempotency_records_action_check`: + `save_distribution_standing`,
  `save_distribution_adjustment`, `clear_distribution_adjustment`.

**Auditoría** (ADR-021 §6.5): un evento por operación, `entity_type =
distribution`, `entity_id` = la raíz, acción `create` (crear), `update` («Desde
este mes» y revisar la vigente) o `adjust` (ajustes, «Quitar ajuste» y revisar un
ajuste), `after = {revision_ids, op, month, version}` y nada más;
`visible_to_user_id` = la dueña en Yo, nulo en Nosotros.

## 7. Estados y transiciones

```text
(sin raíz) ──create──▶ standing(mes en curso)
standing ──from_this_month──▶ [adjustment_cleared(mes en curso) si había ajuste que regía] + standing(mes en curso)
         ──only_this_month──▶ adjustment(mes en curso)
         ──future_adjustment──▶ adjustment(m), mes en curso < m ≤ +12
         ──clear_adjustment──▶ adjustment_cleared(m), si m tiene un ajuste que rige
         ──review_base──▶ standing(mes en curso) | adjustment(m), mismo contenido, fecha nueva
```

Un mes pasado no admite ninguna (ADR-021 §3.5). Un ajuste del mes `m` sigue
rigiendo cuando `m` pasa a ser el mes en curso, sin escribir nada.

## 8. Funciones (resumen; firmas en [contracts/db-api.md](contracts/db-api.md))

| Función | Tipo | `execute` para `authenticated` |
| --- | --- | --- |
| `public.save_distribution_standing`, `public.save_distribution_adjustment`, `public.clear_distribution_adjustment` | invoker | sí |
| `juntia_private.save_distribution_standing` (y las otras dos) | definer, `juntia_writer` | sí |
| `juntia_private.save_distribution_standing_at` (y las otras dos) | definer, `juntia_writer` | **no**: solo `postgres` y `juntia_writer` (I-3; research R6, punto 7) |
| `public.distribution_screen`, `public.distribution_history` | invoker, `stable`, `enable_seqscan = off` (errata B1) | sí |
| `juntia_private.distribution_effective`, `juntia_private.distribution_executed` | invoker, `stable`, `enable_seqscan = off` (errata B1) | sí (con autorización propia, R9) |
| `juntia_private.distribution_figures` | definer, `juntia_figures_reader`, `stable`, `enable_seqscan = off` (errata B1) | sí (con autorización propia, R9; `p_to` hasta el horizonte, M-3) |
| `juntia_private.distribution_raise` | invoker, `volatile`, sin acceso a tablas | sí, solo `authenticated`: lanza `JT604`, `JT605` o `JT611` por las lecturas de cuerpo SQL estándar (errata del PR A) |
| `juntia_private.distribution_today` | invoker, `stable`, sin parámetros | sí, y para `juntia_writer` y `juntia_figures_reader` (F173-2, F173-4) |
| `juntia_private.active_partner_id` | definer, `juntia_membership`, `stable`, sin parámetros: la otra integrante activa de la pareja activa de quien llama, o nulo (errata A1) | **no**: solo `juntia_figures_reader`, para resolver a quién lee la proyección sin recorrer la tabla de la cifra |
| `juntia_private.active_couple_id` | definer, `juntia_membership`, `stable`, sin parámetros: el grupo de la membresía activa de quien llama en un grupo activo, o nulo (opción 4) | **no**: solo `juntia_figures_reader`, que la llama una vez por llamada y ya no ejecuta `is_couple_member` |
| `juntia_private.month_bogota`, `juntia_private.distribution_horizon_months`, `juntia_private.distribution_reference_instant`, funciones de triggers | internas | **no** (las tres primeras, solo `juntia_writer`); la matriz completa, en [contracts/db-api.md](contracts/db-api.md) |

## 9. Cifras derivadas (dominio, `src/domain/distribution/`)

Funciones puras; ninguna fabrica ceros (DEC-R01):

| Función | Qué devuelve |
| --- | --- |
| `resolveMonth(revisions, month)` | La revisión que rige, por la regla de ADR-021 §3.2, o «sin distribución» |
| `resolveBase(effective, standingForMonth)` | `{state: 'none' \| 'own' \| 'inherited', amount, writtenOn}`; base vacía, $0 y heredada son tres casos |
| `isBaseStale(writtenOn, today)` | `today − writtenOn > 90` días |
| `unassignedMe(base, allocations, sharedFigure)` | `null` sin base; si no, base − Σ asignaciones − cifra declarada (negativo = asignado de más) |
| `unassignedUs(figures, allocations)` | Estado «sin cifras declaradas» si nadie declaró; si no, Σ declaradas − Σ asignaciones, con `partial` y quién no declaró (FR-025) |
| `horizon(currentMonth)` | `[currentMonth, currentMonth + 12]` |
| `figureProjection(rows, groupId, month)` | La cifra o «no indicó» (ADR-021 §2.3) |
| `figureSegments(before, after, fromMonth)` | Los tramos canónicos de R8 |
| `classify(facts, context, marks, hasShared)` | El oráculo de ADR-021 §4.2 y §4.3, por destino y meta, y «Pagado con meta» |
| `signTone(amount)` | `neutral` siempre; el signo se escribe, no se colorea como alarma |

**Lo ejecutado de una fila mostrada sin hechos** (errata del PR A, decidida por el
gestor; contracts/db-api.md, `executed_minor`): una fila de `destinations` que la
revisión efectiva muestra (asignación, marca o «Lo de Nosotros»), en un mes pasado
o en curso y sin hechos clasificados ahí, lleva `executed_minor = "0"`: es un cero
calculado sobre el estado efectivo, no un cero fabricado (DEC-R01 rige lo
asignado: sin asignación sigue siendo nulo). En un mes futuro (FR-056) y en `other`
(FR-036), `executed_minor` es nulo. Sin distribución, solo salen las filas con
hechos. Pruebas de los tres casos en `17_distribution.test.sql`.
