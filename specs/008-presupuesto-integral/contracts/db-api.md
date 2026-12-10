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
- `shared_figure_minor`: solo en `me`; con un importe y sin pareja activa →
  `JT608` (34.19); `null` → fila con importe nulo.
- Duplicados, destinos desconocidos, `label` fuera de 1–40, importes inválidos →
  `JT611`.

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
  "allocations": [{"shown_as": "day_to_day" | "commitments" | "provisions" | "goals" | "other", "goal": {"id": "…", "name": "…", "active": true} | null, "label": null, "amount_minor": "…"}],
  "shared_figure_minor": "…" | null,
  "executed": [{"shown_as": "…", "goal_id": "…" | null, "amount_minor": "-30000000"}] | null,
  "paid_with_goal_minor": "…" | null,
  "figures": [{"person": "me" | "partner", "name": "…", "amount_minor": "…" | null}] | null
}
```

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
     "operation": {"choice": "from_this_month", "month": "…", "version_before": 3, "version_after": 4, "revisions": [{…contenido…}]} | null,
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

## Componentes (`juntia_private`, autorización propia, R9)

| Firma | Devuelve |
| --- | --- |
| `distribution_effective(p_context text, p_month date) returns jsonb` | La revisión que rige, su base resuelta con fecha y origen, asignaciones, marcas y, en `me`, la cifra propia |
| `distribution_executed(p_context text, p_month date, p_revision_id uuid) returns jsonb` | Lo ejecutado por destino y por meta, y «Pagado con meta»; `null` en un mes futuro |
| `distribution_figures(p_from date, p_to date, p_cursor text default null, p_limit integer default null) returns jsonb` | Las cifras resueltas por persona y mes de la pareja activa de quien llama, y, con `p_limit`, los cambios de cifra paginados (R7) |

## Errores

| Código | Mensaje | Cuándo |
| --- | --- | --- |
| `JT601` | `distributionVersionConflict` | La versión cambió, o la raíz ya existía al crear (ADR-021 §6.2); devuelve la versión actual en el detalle |
| `JT602` | `distributionMonthChanged` | El mes visto no es el de referencia, o la comprobación final ve otro mes (R6) |
| `JT603` | `distributionPastMonth` | Un mes anterior al en curso (FR-005, FR-054) |
| `JT604` | `distributionBeyondHorizon` | Un mes más allá del mes en curso + 12; el detalle lleva el último mes (US6.5) |
| `JT605` | `distributionNotFound` | Sin sesión, sin pareja activa en `us`, o una distribución que quien llama no ve: **igual que inexistente** |
| `JT606` | `distributionMissing` | Un ajuste sin vigente (34.17) |
| `JT607` | `distributionNoAdjustmentToClear` | «Quitar ajuste» sin ajuste que rija (34.15) |
| `JT608` | `distributionSharedFigureWithoutCouple` | Cifra de lo común sin pareja activa (34.19) |
| `JT609` | `distributionGoalInactive` | Asignación o marca **nueva** sobre una meta lograda o archivada (34.18) |
| `JT610` | `distributionGoalOutOfContext` | Meta de otro contexto o de otra persona (FR-031) |
| `JT611` | `distributionInvalidPayload` | Carga, mes, contexto, cursor o rango inválidos |
| `JT612` | `distributionSimulatedDayInPast` | Solo núcleos: `p_today` anterior al día real o al de la última operación de la raíz (R6) |
| `JT613` | `distributionReviewScopeMismatch` | Revisar una base que no rige en ese alcance, o sin base (R12) |

`src/lib/db/errors.ts` traduce cada uno a su copy (`src/lib/copy/es.ts`). Ningún
mensaje de Nosotros menciona ni depende del Yo de nadie (FR-083).

## Privilegios (sonda de `01_privileges.test.sql`)

- `authenticated`: `execute` sobre los tres envoltorios de escritura, sus tres
  funciones `juntia_private`, las dos lecturas expuestas, los dos componentes
  invoker y la proyección. Nada más de la distribución.
- `anon`: nada.
- Sin `execute` para `authenticated` ni `anon`: los tres núcleos `…_at`,
  `month_bogota`, `distribution_horizon_months`,
  `distribution_reference_instant` y las funciones de los triggers.
- `juntia_figures_reader`: `nologin`, sin `BYPASSRLS`; `usage` sobre
  `juntia_data`; `select` solo sobre `distribution_shared_figures` y
  `group_members`, como dice ADR-021 §2.3 («sobre esta tabla y sobre la
  pertenencia a parejas»), sin `groups`; política propia sobre
  `distribution_shared_figures` que le deja leer las filas de quien llama y de los
  integrantes activos de las parejas de las que quien llama es integrante activo.
  Basta con `group_members`: una pareja sin su segundo integrante no tiene otras
  filas que leer, y una cifra solo lleva `group_id` si la pareja estaba activa al
  escribir (trigger de §5 del data model). Si la implementación necesitara leer
  `groups`, se detiene y se plantea, porque cambiaría la frontera del ADR.
- Ninguna de las cinco tablas tiene `insert`, `update` ni `delete` para
  `authenticated`, ni `usage` sobre `juntia_data` (ADR-013 §2.1).
