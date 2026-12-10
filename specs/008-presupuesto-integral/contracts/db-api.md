# Contrato · API de base de datos de la Distribución mensual

> Firmas, resultados, errores, bloqueos y privilegios de las funciones de
> ADR-021 §6 y §4.7, con los nombres de [research.md](../research.md) R3. Todas
> son del PR A. Donde difiera de ADR-021, manda el ADR.

## Reglas comunes

- **Patrón de ADR-013:** cada escritura es un envoltorio `public` `security
  invoker` que llama a `juntia_private.<nombre>` (`security definer`, dueño
  `juntia_writer`, sin `BYPASSRLS`), que llama al núcleo
  `juntia_private.<nombre>_at(p_today date, …)` con `p_today` nulo. Los núcleos no
  tienen `execute` para `authenticated` ni `anon` (ADR-021 §3.7).
- **Importes** como texto de pesos enteros en minor (`'100000000'` =
  $1.000.000), validados: dígitos, múltiplo de 100, entre 0 y 99.999.999.900
  (mismos límites que la captura, FR-016). Meses como `'AAAA-MM-01'`.
- **Idempotencia** primero (ADR-013 §3; ADR-021 §6.3): `idempotency_records`
  con la acción, la clave y la huella de la carga normalizada, que incluye la
  elección (la función y `p_month`), `p_seen_month`, `p_expected_version` y
  `p_review_base`. Misma clave y huella → el resultado guardado, sin escribir;
  otra huella → el error de reutilización de clave existente.
- **Orden de cada escritura** (ADR-021 §6.4, R5, R6): 1. idempotencia; 2. en
  `us`, `lock_active_couple()`; 3. la raíz (`for update`; en la creación de Yo,
  `insert … on conflict do nothing` y después `for update`); 4. el instante de
  referencia `ref` (R5), el día y el mes de referencia (R6); 5. validaciones
  contra el mes de referencia (mes visto, modo, horizonte, ajuste que rige,
  alcance de la revisión); 6. validación de metas (contexto, estado, 34.18); 7.
  `changes_figure` (Yo, R8); 8. inserciones; 9. versión, auditoría y cierre de la
  idempotencia con `set constraints all immediate` (comprobación final, R6).
- **Sin bloques `exception`** que traguen errores: todo error deshace la
  transacción entera, también el registro de idempotencia (ADR-021 §6.2).
- **Reintento en el servidor** (N-6; ADR-021 §6.4): `src/lib/db/distribution.ts`
  reintenta la misma llamada, **con la misma clave de idempotencia y la misma
  carga**, ante `40P01` (interbloqueo) y `40001` (serialización), hasta 3 veces
  con espera corta y creciente; ante cualquier otro error no reintenta. Una
  prueba de integración fuerza un `40P01` con `locked-race.ts` y comprueba una
  sola operación escrita.

## Escrituras

### `public.save_distribution_standing`

```sql
save_distribution_standing(
  p_idempotency_key text,
  p_context text,               -- 'me' | 'us'
  p_expected_version integer,   -- null = crear
  p_seen_month date,            -- el mes que la persona vio como en curso
  p_payload jsonb,              -- null solo con p_review_base
  p_review_base boolean default false
) returns jsonb
```

- **Crear** (`p_expected_version` nulo, sin raíz): `op = create`, una `standing`
  del mes en curso (34.17).
- **«Desde este mes»** (raíz existente): `op = from_this_month`; si el mes en
  curso tiene un ajuste que rige, primero una `adjustment_cleared` (`part` 1) y
  después la `standing` (`part` 2), con una sola versión nueva.
- **Revisar la base de la vigente** (`p_review_base`, R12): `op = review_base`,
  copia el contenido de la vigente que rige el mes en curso con la fecha nueva, sin
  `adjustment_cleared`.

### `public.save_distribution_adjustment`

```sql
save_distribution_adjustment(
  p_idempotency_key text, p_context text, p_expected_version integer,
  p_seen_month date, p_month date, p_payload jsonb, p_review_base boolean default false
) returns jsonb
```

- `p_month` = mes en curso → `op = only_this_month` («Solo este mes»).
- `p_month` futuro dentro del horizonte → `op = future_adjustment`.
- Con `p_review_base` → `op = review_base`, solo si rige la base propia de un
  ajuste de `p_month` (R12).
- Sin distribución → `JT606` (34.17).

### `public.clear_distribution_adjustment`

```sql
clear_distribution_adjustment(
  p_idempotency_key text, p_context text, p_expected_version integer,
  p_seen_month date, p_month date
) returns jsonb
```

- `p_month` futuro dentro del horizonte con un ajuste que rige → `op =
  clear_adjustment`, una `adjustment_cleared`. Sin ajuste → `JT607` (34.15).

### La carga (`p_payload`)

```json
{
  "base": {"mode": "none" | "own" | "inherit", "amount_minor": "100000000"},
  "allocations": [
    {"destination": "day_to_day", "amount_minor": "40000000"},
    {"destination": "commitments", "amount_minor": "20000000"},
    {"destination": "goal", "goal_id": "…", "amount_minor": "10000000"},
    {"destination": "other", "label": "Abono tarjeta", "amount_minor": "5000000"}
  ],
  "provision_goal_ids": ["…"],
  "shared_figure_minor": "30000000" | null
}
```

- **Reemplaza, no fusiona** (ADR-021 §6.1): lo que no viene no rige.
- `base`: en `us` solo `none` (o ausente); en una `standing`, `none` u `own`; en
  un ajuste, `own` o `inherit` (34.16). La fecha de la base la pone la función:
  se conserva si el importe no cambia (ADR-021 §3.6).
- `shared_figure_minor`: solo en `me`; mismos límites que cualquier importe (de 0
  a 99.999.999.900, múltiplo de 100; N-4); con un importe y sin pareja activa
  (miembro activo de un grupo con `groups.status = 'active'`: una pareja
  provisional no cuenta, M-7) → `JT608` (34.19); `null` → fila con importe nulo.
- Metas: una `goal_id` que no existe y una que existe pero es de otro contexto u
  otra persona dan **el mismo `JT610`**, con el mismo mensaje y sin detalle (N-5):
  no se distingue «no existe» de «no es tuya».
- Duplicados, destinos desconocidos, `label` fuera de 1–40, importes inválidos →
  `JT611`.
- Una marca de provisión **nueva** sobre una meta sin fecha (`target_month` nulo)
  → `JT611` con el detalle `provisionNeedsDate` (FR-032; D-8 en research R18).
  «Nueva» es como en la 34.18: no estaba en la revisión que regía ese alcance. Una
  marca **ya guardada** cuya meta perdió la fecha **se conserva** y se puede volver
  a guardar tal cual (D-A, «Se conserva con nota»); quitarla y volver a ponerla en
  otra operación es nueva y da `JT611`. `distribution_effective` devuelve, por
  cada marca, si su meta no tiene fecha (`goal.has_target_month`), para la nota de
  la vista.

### Resultado

```json
{"status": "ok" | "completed", "version": 4, "revision_ids": ["…", "…"], "recorded_at": "…"}
```

`completed` es la respuesta idempotente (ADR-020 G1: la Server Action invalida
con `ok` y con `completed`).

## Lecturas expuestas

### `public.distribution_screen(p_context text, p_month date) returns jsonb`

Una sola llamada, una sola instantánea (ADR-021 §4.7). Compone
`distribution_effective`, `distribution_executed` con la **misma** revisión
efectiva y, en `us`, `distribution_figures`:

```json
{
  "context": "me",
  "month": "2027-01-01",
  "current_month": "2026-12-01",
  "horizon_last_month": "2027-12-01",
  "version": 4,
  "effective_revision_id": "…" | null,
  "rule": {"kind": "standing" | "adjustment", "month": "…", "base": {"state": "none" | "own" | "inherited", "amount_minor": "…", "written_on": "…"}},
  "allocations": [{"shown_as": "day_to_day" | "commitments" | "provisions" | "goals" | "other", "goal": {"id": "…", "name": "…", "active": true, "has_target_month": true} | null, "label": null, "amount_minor": "…"}],
  "shared_figure_minor": "…" | null,
  "executed": [{"shown_as": "…", "goal_id": "…" | null, "amount_minor": "-30000000"}] | null,
  "paid_with_goal_minor": "…" | null,
  "figures": [{"person": "me" | "partner", "name": "…", "amount_minor": "…" | null}] | null
}
```

- **Meses admitidos (M-3):** cualquier mes pasado y hasta el mes en curso + 12. Un
  `p_month` posterior al horizonte falla con `JT604` y el último mes en el
  detalle, como las escrituras (research R9, punto 7); la pantalla no deja navegar
  más allá (US6.5), así que solo una llamada directa lo encuentra.
- `executed` y `paid_with_goal_minor` son `null` en un mes futuro (FR-056).
- `figures` solo en `us`, también sin distribución de Nosotros (34.21).
- Sin distribución: `effective_revision_id` nulo y `allocations` vacía; nunca
  ceros fabricados.
- `version` y `effective_revision_id` viajan como «versión vista» al guardar.

### `public.distribution_history(p_context text, p_cursor text default null, p_limit integer default 20) returns jsonb`

```json
{
  "entries": [
    {"source": "us" | "me" | "partner", "recorded_at": "…", "author": "me" | "partner",
     "kind": "operation" | "figure_change",
     "operation": {"choice": "from_now_on", "month": "…", "version_before": 3, "version_after": 4, "revisions": [{…contenido…}]} | null,
     "segments": [{"from": "2027-08", "to": null, "before_minor": "30000000", "after_minor": "40000000"}] | null}
  ],
  "next_cursor": "…" | null,
  "newest": "…"
}
```

- En `us`: operaciones de Nosotros (`kind = operation`, con versiones de
  Nosotros) y cambios de cifra de los dos (`kind = figure_change`, con tramos de
  R8, **sin versión**). En `me`: solo operaciones de Yo de quien llama, con su
  versión.
- Cursor y `newest`: R7. Sin `seq` ni `version` de Yo en Nosotros; sin `part`,
  `op` crudo ni identificadores de revisión de Yo.
- `choice` usa el vocabulario propio de research R15 (`first_distribution`,
  `from_now_on`, `this_month_only`, `one_future_month`, `adjustment_removed`,
  `base_reviewed`), nunca un literal de `op` (M-5).

## Componentes (`juntia_private`, autorización propia, R9)

| Firma | Devuelve |
| --- | --- |
| `distribution_effective(p_context text, p_month date) returns jsonb` | La revisión que rige, su base resuelta con fecha y origen, asignaciones, marcas y, en `me`, la cifra propia |
| `distribution_executed(p_context text, p_month date, p_revision_id uuid) returns jsonb` | Lo ejecutado por destino y por meta, y «Pagado con meta»; `null` en un mes futuro |
| `distribution_figures(p_from date, p_to date, p_cursor text default null, p_limit integer default null) returns jsonb` | Las cifras resueltas por persona y mes de la pareja activa de quien llama, y, con `p_limit`, los cambios de cifra paginados (R7). `p_to` no puede pasar del mes en curso + 12 (`JT604`) y el rango no pasa de 25 meses (`JT611`) (M-3) |

## Errores

| Código | Mensaje | Cuándo |
| --- | --- | --- |
| `JT601` | `distributionVersionConflict` | La versión cambió, o la raíz ya existía al crear (ADR-021 §6.2); devuelve la versión actual en el detalle |
| `JT602` | `distributionMonthChanged` | El mes visto no es el de referencia, o la comprobación final ve otro mes (R6) |
| `JT603` | `distributionPastMonth` | Un mes anterior al en curso (FR-005, FR-054) |
| `JT604` | `distributionBeyondHorizon` | Un mes más allá del mes en curso + 12; el detalle lleva el último mes (US6.5) |
| `JT605` | `distributionNotFound` | **Lecturas y componentes:** sin pareja activa en `us`, o una distribución o revisión que quien llama no ve: **igual que inexistente**. En las escrituras no aparece por falta de sesión ni de pareja: esos casos los lanzan antes las funciones de P0 (abajo) |
| `JT606` | `distributionMissing` | Un ajuste sin vigente (34.17) |
| `JT607` | `distributionNoAdjustmentToClear` | «Quitar ajuste» sin ajuste que rija (34.15) |
| `JT608` | `distributionSharedFigureWithoutCouple` | Cifra de lo común sin pareja activa: sin fila `active` en `group_members` **o** con un grupo que no tenga `groups.status = 'active'` (la pareja provisional tiene fila `active`, M-7) (34.19) |
| `JT609` | `distributionGoalInactive` | Asignación o marca **nueva** sobre una meta lograda o archivada (34.18) |
| `JT610` | `distributionGoalOutOfContext` | Meta de otro contexto, de otra persona **o inexistente**, sin distinguirlas (FR-031; N-5) |
| `JT611` | `distributionInvalidPayload` | Carga, mes, contexto, cursor o rango inválidos |
| `JT612` | `distributionSimulatedDayInPast` | Solo núcleos: `p_today` anterior al día real o al de la última operación de la raíz (R6) |
| `JT613` | `distributionReviewScopeMismatch` | Revisar una base que no rige en ese alcance, o sin base (R12) |

**Errores existentes que también lanzan las escrituras** (M-6). No son nuevos ni
cambian; se documentan porque las tres escrituras pasan por las funciones de P0:

| Código | Mensaje | Quién lo lanza y cuándo |
| --- | --- | --- |
| `JT001` | `notAuthenticated` | `juntia_private.begin_write` (`20261106000400_shared_money_functions.sql`, línea 12), primer paso de toda escritura: sin sesión |
| `JT105` | `coupleNotActive` | `juntia_private.lock_active_couple()` (misma migración, línea 41): una escritura de `us` sin pareja activa |

`src/lib/db/errors.ts` ya traduce `JT001` y `JT105` (su tabla actual); el PR A
añade `JT601` a `JT613` y una prueba de que **cada** código que puede salir de una
escritura o una lectura de la distribución (los trece nuevos, `JT001`, `JT105` y
los de idempotencia que ya existen) tiene traducción y copy (`src/lib/copy/es.ts`).
Ningún mensaje de Nosotros menciona ni depende del Yo de nadie (FR-083).

## Privilegios (sonda de `01_privileges.test.sql`)

- `authenticated`: `execute` sobre los tres envoltorios de escritura, sus tres
  funciones `juntia_private`, las dos lecturas expuestas, los dos componentes
  invoker y la proyección. Nada más de la distribución.
- `anon`: nada.
- **Los tres núcleos `…_at`** (I-3; research R6, punto 7): `execute` solo para
  `postgres` y para `juntia_writer` (que los llama desde la función privada); la
  sonda comprueba con `has_function_privilege` que `authenticated`, `anon`,
  `juntia_membership` y `juntia_figures_reader` no lo tienen.
- Sin `execute` para `authenticated` ni `anon`: `month_bogota`,
  `distribution_horizon_months`, `distribution_reference_instant` y las funciones
  de los triggers. Las funciones de trigger son **`security invoker`** (N-2;
  precedente `recurring_tables.sql`, `recurring_rules_anchor`), con
  `revoke all … from public, anon, authenticated, juntia_writer`.
- Ninguna de las cinco tablas tiene `insert`, `update` ni `delete` para
  `authenticated`, ni `usage` sobre `juntia_data` (ADR-013 §2.1).

### `juntia_figures_reader`: el juego completo (I-1)

Con solo `select`, el rol no leería nada: `group_members` tiene RLS con políticas
solo para `authenticated`, `juntia_writer` y `juntia_membership`
(`couple_foundation.sql`, líneas 37, 43 y 80–85); `current_uid()` solo tiene
`execute` para `juntia_writer`, `juntia_membership` y `juntia_recurring_anchor`; y
le faltaría `usage` sobre `juntia_private`. El juego se fija con el patrón de
`juntia_goal_history` (`goal_status_events.sql`) y de `juntia_recurring_anchor`
(`recurring_functions.sql`, líneas 464–545). Los pasos 1 a 5 van en la migración
de tablas (el rol existe antes que la política que lo nombra, research R2); el 6,
con la función, en la de funciones, que concede y revoca los permisos temporales
en la misma migración:

1. **El rol**, si falta: `create role juntia_figures_reader nologin nobypassrls
   nosuperuser nocreatedb nocreaterole noreplication` (los roles sobreviven a
   `db reset`).
2. **`usage`** sobre `juntia_data` y `juntia_private`.
3. **`select`** sobre `juntia_data.distribution_shared_figures`, **solo** las
   columnas que lee la proyección (`user_id`, `group_id`, `kind`, `month`,
   `seq`, `part`, `recorded_at`, `amount_minor`, `changes_figure`); ningún otro
   `select`, y **ninguno sobre `group_members` ni `groups`**.
4. **La pertenencia a parejas, por las funciones que ya existen** (ADR-021 §2.3,
   «la pertenencia a parejas»): `execute` sobre
   `juntia_private.current_uid()`, `juntia_private.is_couple_member(uuid)` y
   `juntia_private.shares_couple_with(uuid)`. Las dos últimas son `security
   definer` de `juntia_membership`, leen `group_members` y `groups` con su propio
   rol y **ya exigen `g.status = 'active'`** (`couple_foundation.sql`, líneas
   54–62), así que una pareja provisional no cuenta (M-7). Son **concesiones
   aditivas** sobre funciones de P0, sin redefinirlas ni tocar sus políticas, con
   el precedente de la 007 (`grant execute on function
   juntia_private.current_uid() … to juntia_recurring_anchor`). **No se añade
   ninguna política a `group_members`**: eso sí sería un cambio de P0.
5. **La política propia**, `distribution_shared_figures_reader_read`, `for select
   to juntia_figures_reader using(user_id = juntia_private.current_uid() or
   (group_id is not null and juntia_private.is_couple_member(group_id) and
   juntia_private.shares_couple_with(user_id)))`: las filas propias, y las de la
   otra persona escritas **para la pareja activa de quien llama** y mientras siga
   en ella. Una fila con `group_id` nulo (escrita sin pareja) nunca es visible
   para la otra persona, y su importe siempre es nulo (34.19).
6. **Permisos temporales para la propiedad** (regla 11): `grant create on schema
   juntia_private to juntia_figures_reader` y `grant juntia_figures_reader to
   postgres`; `create function juntia_private.distribution_figures(…) … security
   definer set search_path = ''`; `alter function … owner to
   juntia_figures_reader`; `revoke all on function … from public, anon`; `grant
   execute … to authenticated`; y, **en la misma migración**, `revoke
   juntia_figures_reader from postgres` y `revoke create on schema juntia_private
   from juntia_figures_reader`.

**Sonda** (`01_privileges.test.sql`, ampliada): el rol existe con `nologin`, sin
`BYPASSRLS` ni miembros; tiene `usage` sobre los dos esquemas y no `create`; su
único `select` es el de las columnas de `distribution_shared_figures`
(`has_table_privilege` falso sobre `group_members`, `groups`, `profiles`,
`transactions` y las otras cuatro tablas de la distribución); tiene `execute`
exactamente sobre `current_uid`, `is_couple_member` y `shares_couple_with` entre
las funciones de P0; es dueño solo de `distribution_figures`; y
`distribution_shared_figures` tiene exactamente dos políticas de `select` (la de
la dueña y la del lector). **Prueba de humo** (`17b`): como Bruno, la proyección
devuelve la cifra de Ana; como Carla, nada; como Ana con su pareja provisional,
nada.
