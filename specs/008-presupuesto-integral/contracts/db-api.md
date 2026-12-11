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
  elección (la función y `p_month`), `p_seen_month`, `p_expected_version`,
  `p_review_base` y `p_review_month`. Misma clave y huella → el resultado guardado, sin escribir;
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
  p_review_base boolean default false,
  p_review_month date default null  -- obligatorio con p_review_base; el mes que se ve (R12)
) returns jsonb
```

- **Crear** (`p_expected_version` nulo, sin raíz): `op = create`, una `standing`
  del mes en curso (34.17).
- **«Desde este mes»** (raíz existente): `op = from_this_month`; si el mes en
  curso tiene un ajuste que rige, primero una `adjustment_cleared` (`part` 1) y
  después la `standing` (`part` 2), con una sola versión nueva.
- **Revisar la base de la vigente** (`p_review_base`, R12): `op = review_base`,
  copia el contenido de la vigente que rige el mes en curso con la fecha nueva, sin
  `adjustment_cleared`. Exige `p_review_month` (del mes en curso al horizonte), y
  que en ese mes rija la base de la vigente, directa o heredada; si no, `JT613`
  (F173-3).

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
- `base` (F173-1): **en `us`, siempre `none` (o ausente), también en los
  ajustes**: Nosotros no tiene base (FR-010), y `own` o `inherit` → `JT611`. **En
  `me`**: en una `standing`, `none` u `own`; en un ajuste, `own` o `inherit`, nunca
  `none` (34.16). `amount_minor` va si y solo si `mode = own`; con `none` o
  `inherit`, un `amount_minor` presente → `JT611`. La fecha de la base la pone la función:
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
  "today": "2026-12-10",
  "current_month": "2026-12-01",
  "horizon_last_month": "2027-12-01",
  "version": 4,
  "effective_revision_id": "…" | null,
  "rule": {"kind": "standing" | "adjustment", "month": "…", "base": {"state": "none" | "own" | "inherited", "amount_minor": "…", "written_on": "…"}},
  "allocations": [{"destination": "day_to_day" | "commitments" | "goal" | "other", "goal_id": "…" | null, "label": "…" | null, "amount_minor": "…"}],
  "provision_goal_ids": ["…"],
  "shared_figure_minor": "…" | null,
  "goals": [{"id": "…", "name": "…", "active": true, "has_target_month": true}],
  "destinations": [{"shown_as": "day_to_day" | "commitments" | "provisions" | "goals" | "shared" | "other", "goal_id": "…" | null, "label": "…" | null,
                    "assigned_minor": "…" | null, "executed_minor": "…" | null, "paid_with_goal_minor": "…" | null}],
  "figures": [{"person": "me" | "partner", "rank": 1 | 2, "name": "…", "amount_minor": "…" | null}] | null
}
```

**Dos vistas de lo mismo, de la misma revisión y la misma instantánea** (F173-6):

- **Lo guardado, para editar sin perder nada:** `allocations`,
  `provision_goal_ids` y `shared_figure_minor` son **exactamente** el contenido de
  la revisión efectiva, en la forma de la carga (`p_payload`). Las marcas van
  **aparte** de las asignaciones: una marca sin asignación (FR-032a), una marca
  sobre una meta inactiva (34.18) y una sobre una meta sin fecha (D-A) están en
  `provision_goal_ids` aunque ninguna fila de `allocations` las nombre. La edición
  parte de estos tres campos y, si la persona no toca nada, guardar envía la misma
  carga: **la ida y vuelta no pierde ninguna marca ni asignación** (prueba abajo).
- **Lo que se muestra:** `destinations`, una fila por destino mostrado (y por meta
  en `goals` y `provisions`), calculada en SQL por `distribution_executed` y
  `distribution_effective` en la misma sentencia:
  - `shown_as` sale de las marcas de la revisión (exclusividad por construcción,
    data-model §4); `shared` es «Lo de Nosotros», solo en Yo;
  - `assigned_minor`: el importe asignado, o nulo si no hay asignación («sin
    asignación», 34.9); en `shared`, la cifra propia;
  - `executed_minor`: lo ejecutado (puede ser negativo, 34.13), o nulo en un mes
    futuro (FR-056). **Una fila que la revisión muestra** (asignación, marca o «Lo
    de Nosotros») **sin hechos** en un mes pasado o en curso lleva `"0"`: es un cero
    calculado, no fabricado (errata del PR A, decidida por el gestor); nulo solo en
    un mes futuro y en `other`. Una meta con aportes y sin asignación ni marca también tiene
    fila, con `assigned_minor` nulo;
  - **`paid_with_goal_minor`, por destino** (D-7): la suma de lo que las metas
    pagaron de los gastos que caen en **ese** destino ese mes (en Yo, de las metas
    propias sobre la parte propia; en Nosotros, de las metas de la pareja), o nulo
    si ninguna meta pagó nada ahí o el mes es futuro. Es **informativo**: ya está
    descontado de `executed_minor` (ADR-021 §4.2) y no se suma a nada; la suma de
    `executed_minor` de todas las filas sigue siendo `total_destinado_neto`
    (DEC-G04, FR-071), sin tocar `metric_months`. No hay un «Pagado con meta»
    total.
  - `other` lleva `executed_minor` nulo siempre: «Otro» no ejecuta (FR-036).
- `goals`: una entrada por cada meta que nombran `allocations`,
  `provision_goal_ids` o `destinations`, con lo que la interfaz necesita para
  rotularla (nombre, `active` para «ya no está activa», `has_target_month` para
  «Esta meta ya no tiene fecha»).
- **Sin cálculos financieros en el cliente** (F173-6): el PR B no recalcula lo
  ejecutado, «Pagado con meta» ni la clasificación; los muestra. El dominio solo
  hace lo que ADR-021 §4.7 le asigna: la regla de §3.2 para la edición, «Sin
  asignar» a partir de la base y las asignaciones, la desactualización con `today`
  y el horizonte. El oráculo del dominio (`classify`) se usa en las pruebas, no en
  la interfaz.
- `figures`: solo en `us`; los dos integrantes de la pareja activa, con su rango
  (R7) y su cifra o nulo («La identidad y el rango de los dos integrantes»).

**Pruebas de la forma** (pgTAP `17_distribution.test.sql` y RTL; F173-6): una
revisión con una marca sin asignación, una marca sobre una meta archivada, una
sobre una meta sin fecha y una asignación a una meta sin marca devuelve las tres
marcas en `provision_goal_ids` y las filas correctas en `destinations`; **ida y
vuelta**: pantalla → carga con `allocations`, `provision_goal_ids` y
`shared_figure_minor` → guardar con «Desde este mes» → la revisión nueva tiene el
mismo contenido, marca por marca; `paid_with_goal_minor` en cada destino de DS-4
y DS-5 igual al esperado escrito a mano, y Σ `executed_minor` =
`total_destinado_neto`; en RTL, la línea «Pagado con meta · $X» aparece bajo su
destino y en ningún otro sitio.

- **Meses admitidos (M-3):** cualquier mes pasado y hasta el mes en curso + 12. Un
  `p_month` posterior al horizonte falla con `JT604` y el último mes en el
  detalle, como las escrituras (research R9, punto 7); la pantalla no deja navegar
  más allá (US6.5), así que solo una llamada directa lo encuentra.
- En un mes futuro, `executed_minor` y `paid_with_goal_minor` son nulos en todas
  las filas (FR-056).
- `figures` solo en `us`, también sin distribución de Nosotros (34.21).
- Sin distribución: `effective_revision_id` nulo, `allocations` y
  `provision_goal_ids` vacías, y `destinations` solo con lo ejecutado (todas las
  filas con `assigned_minor` nulo); nunca ceros fabricados.
- **Al guardar viaja** la `version` (`p_expected_version`), `current_month`
  (`p_seen_month`) y, al revisar la vigente, `month` (`p_review_month`).
  **`effective_revision_id` no viaja a ninguna escritura** (F173-3; research R12):
  la versión detecta cualquier cambio de la raíz y lo que rige se recalcula bajo
  el bloqueo. La interfaz lo usa para «Aplicar lo mío» (D-16).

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
| `distribution_executed(p_context text, p_month date, p_revision_id uuid) returns jsonb` | `[{shown_as, goal_id, executed_minor, paid_with_goal_minor}]`: lo ejecutado y «Pagado con meta» **por destino** y por meta (F173-6); los dos nulos en un mes futuro |
| `distribution_figures(p_from date, p_to date, p_bounds jsonb default null, p_limit integer default null) returns jsonb` | `{"months": [{user_id, month, amount_minor}], "changes": [{user_id, recorded_at, segments}]}`: solo los pares con importe de quien llama y de su pareja actual (sin enumerar la pareja, «La identidad y el rango de los dos integrantes»), y, con `p_bounds` y `p_limit`, los cambios de cifra anteriores a cada límite (R7); un `user_id` que no puede ver se ignora. `p_to` no puede pasar del mes en curso + 12 (`JT604`) y el rango no pasa de 25 meses (`JT611`) (M-3) |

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
| `JT613` | `distributionReviewScopeMismatch` | Revisar una base que no rige en el mes objetivo en ese alcance, o sin base (R12) |
| `JT614` | `distributionClockBehind` | Solo sin `p_today`: el reloj leído tras los bloqueos no supera el `recorded_at` de la última operación de la raíz (R5). No escribe nada; el servidor lo reintenta con la misma clave hasta 2 s y después devuelve el error con «No pudimos guardar. Intenta de nuevo en un momento.» |

**Errores existentes que también lanzan las escrituras** (M-6). No son nuevos ni
cambian; se documentan porque las tres escrituras pasan por las funciones de P0:

| Código | Mensaje | Quién lo lanza y cuándo |
| --- | --- | --- |
| `JT001` | `notAuthenticated` | `juntia_private.begin_write` (`20261106000400_shared_money_functions.sql`, línea 12), primer paso de toda escritura: sin sesión |
| `JT105` | `coupleNotActive` | `juntia_private.lock_active_couple()` (misma migración, línea 41): una escritura de `us` sin pareja activa |

`src/lib/db/errors.ts` ya traduce `JT001` y `JT105` (su tabla actual); el PR A
añade `JT601` a `JT614` y una prueba de que **cada** código que puede salir de una
escritura o una lectura de la distribución (los catorce nuevos, `JT001`, `JT105` y
los de idempotencia que ya existen) tiene traducción y copy (`src/lib/copy/es.ts`).
Ningún mensaje de Nosotros menciona ni depende del Yo de nadie (FR-083).

## Privilegios (sonda de `01_privileges.test.sql`)

- `authenticated`: `execute` sobre los tres envoltorios de escritura, sus tres
  funciones `juntia_private`, las dos lecturas expuestas, los dos componentes
  invoker, la proyección, `distribution_today` (sin parámetros, F173-2) y
  `distribution_raise` (errata del PR A). Nada más
  de la distribución. La matriz completa, abajo.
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

### Matriz de rol efectivo y funciones auxiliares (F173-2)

**Por qué hace falta.** Las lecturas invoker corren como `authenticated`. Sus
cuerpos son SQL estándar (`begin atomic`, ADR-016 §11), así que los nombres se
resuelven al crearlas y `authenticated` no necesita `usage` sobre `juntia_data`
(no lo tiene, ADR-013 §2.1); pero **`execute` sí se comprueba al ejecutar**, y
`authenticated` no lo tiene sobre `current_uid()` (`foundation.sql:29`,
`couple_foundation.sql:48`), ni lo tendrá sobre `month_bogota` ni
`distribution_horizon_months` (ADR-021 §6.6). Por eso las lecturas no llaman a
esas tres:

- **identidad:** `(select auth.uid())`, como las lecturas de la 007
  (`recurring_functions.sql`, líneas 150 y 259);
- **día y mes:** una sola función nueva, `juntia_private.distribution_today()`
  (abajo), y el mes como `date_trunc('month', distribution_today())::date`;
- **horizonte:** el literal `interval '12 months'` en el cuerpo, con la sonda de
  abajo que lo ata a `distribution_horizon_months()`.

**`juntia_private.distribution_today() returns date`**: `language sql stable
security invoker`, cuerpo `return (statement_timestamp() at time zone
'America/Bogota')::date`. **Usa `statement_timestamp()`, no `clock_timestamp()`**
(F173-4a): `stable` no garantiza que la función se evalúe una sola vez, ni una
instantánea MVCC congela el reloj físico, así que con `clock_timestamp()` una
lectura compuesta que cruzara la medianoche podría ver meses distintos en la
pantalla, los componentes y la proyección. `statement_timestamp()` es el instante
en que empezó la sentencia que mandó el cliente: igual en todas las funciones
anidadas de esa llamada, por muchas veces que se evalúe. Las **escrituras** y las
**comprobaciones finales** siguen con `clock_timestamp()` (`today_bogota()`,
`distribution_reference_instant`, los triggers y la restricción diferida, R5 y
R6), porque tienen que leer el día **después** de tomar los bloqueos. **Sin
parámetros: no deja elegir la fecha a nadie** (ADR-021 §3.7). Es el único punto
del que las lecturas sacan el día; existe para que la prueba del ciclo pueda
sustituirlo (research R6, punto 8). No es ninguna de las funciones internas que
ADR-021 §6.6 deja sin `execute` (el horizonte, `month_bogota`, los triggers).

| Función | Tipo · dueño | Rol efectivo dentro | `execute` para | Auxiliares que usa (todas con `execute` para ese rol) |
| --- | --- | --- | --- | --- |
| `public.save_distribution_standing`, `…_adjustment`, `clear_…` | invoker | `authenticated` | `authenticated` | Solo su `juntia_private.<nombre>` |
| `juntia_private.save_distribution_standing`, `…_adjustment`, `clear_…` | definer · `juntia_writer` | `juntia_writer` | `authenticated` | Su núcleo `…_at` con `p_today` nulo |
| `juntia_private.<nombre>_at` (los tres núcleos) | definer · `juntia_writer` | `juntia_writer` | `postgres`, `juntia_writer` | `current_uid`, `today_bogota`, `begin_write`/`finish_write`, `lock_active_couple`, `is_couple_member` (ya concedidas a `juntia_writer` en P0 y la 007); `month_bogota`, `distribution_horizon_months`, `distribution_reference_instant` (nuevas, `execute` solo para `juntia_writer`) |
| Funciones de los triggers | invoker | el rol que inserta: `juntia_writer`, o `postgres` en la restauración | nadie (`revoke all`; un trigger no comprueba `execute` al dispararse) | `month_bogota` (`juntia_writer`; `postgres` es dueño); `select` de `distributions` y `savings_goals` con las políticas de `juntia_writer` |
| `public.distribution_screen`, `public.distribution_history` | invoker, `begin atomic` | `authenticated` | `authenticated` | `auth.uid()`; `distribution_today`; `is_couple_member` (P0, ya concedida); los dos componentes y la proyección; `select` de `group_members` y `groups` con las políticas de P0 (`members_read`, `groups_read`) |
| `juntia_private.distribution_effective`, `…_executed` | invoker, `begin atomic` | `authenticated` | `authenticated` | `auth.uid()`; `distribution_today`; `is_couple_member`; `select` de las cuatro tablas de la distribución (nuevo, con RLS) y de su propia fila de cifra (política de la dueña); `select` ya existente de `transactions`, `transaction_allocations`, `settlements`, `savings_goals`, `goal_ledger_entries`, `goal_usage_allocations` y `goal_usage_confirmations` |
| `juntia_private.distribution_raise(p_code, p_message, p_detail) returns jsonb` | invoker · `postgres`, `plpgsql volatile`, `set search_path = ''`, sin acceso a tablas | `authenticated` | `authenticated` | Ninguna. Solo admite `JT604`, `JT605` y `JT611`, cada uno con su mensaje; cualquier otro código, `22023` (errata del PR A: un cuerpo SQL estándar no puede lanzar un error propio) |
| `juntia_private.distribution_figures` (proyección) | definer · `juntia_figures_reader` | `juntia_figures_reader` | `authenticated` | `current_uid` y `shares_couple_with` (P0, aditivas; `is_couple_member` ya no, opción 4), `distribution_today`, `active_partner_id` y `active_couple_id` (nuevas); el literal del horizonte; `select` por columnas de `distribution_shared_figures` |
| `juntia_private.active_partner_id() returns uuid` (errata A1) | definer · `juntia_membership`, `sql stable`, `set search_path = ''`, sin parámetros | `juntia_membership` | **solo** `juntia_figures_reader` | `current_uid` (ya concedida a `juntia_membership` en P0); `select` de `group_members` y `groups` con el rol de P0 |
| `juntia_private.active_couple_id() returns uuid` (opción 4) | definer · `juntia_membership`, `sql stable`, `set search_path = ''`, sin parámetros | `juntia_membership` | **solo** `juntia_figures_reader` | `current_uid`; `select` de `group_members` y `groups` con el rol de P0 |

**Atributo de planificación de las cinco lecturas (errata B1 del PR A).** La
pantalla, el historial, `distribution_effective`, `distribution_executed` y la
proyección llevan, además de `set search_path = ''`, el atributo de función
`set enable_seqscan = off`. Las cinco tablas de Yo y de Nosotros son las mismas, y
son pequeñas: sin el atributo, el planificador prefiere recorrer la tabla entera y
RLS descarta las filas de Yo después de leerlas, lo que incumple ADR-021 §5.4 (las
lecturas de Nosotros no leen filas de Yo). Con el atributo, y con las consultas
escritas por ramas (`me` y `us`, cada una por su índice único de la raíz) y las
asignaciones de una revisión leídas por los dos índices parciales que ya existen
(`destination <> 'goal'` y `destination = 'goal'`), cada acceso va por índice. Es
un atributo de la función: rige solo mientras corre y PostgreSQL restaura el valor
de la sesión al salir; no es una configuración global ni del harness, y no cambia
`statement_timeout`. **No es una garantía por sí solo**: T018 acredita que los
planes son realmente acotados (`Index Scan` o `Index Only Scan`, filas devueltas
por nodo, número y forma de los planes internos, bucles y contadores iguales entre
«pocas» y «muchas»; la trampa, aparte). **Sondas** (`01`): `proconfig` exacto
(`search_path=""` y `enable_seqscan=off`) en las cinco, en ninguna otra función, y
las cinco `stable`.

**Errata C1, opción 4 y sondas acotadas (revalidaciones 1 a 3 de T018; veredictos de
GPT sobre `de3381e` y `1944479`).** Decisiones posteriores a las fallas observadas,
que siguen siendo FAIL (`evidence/f1/`); ninguna relaja O175-1, O175-2 ni FR-022.

- **C1, políticas de lectura por fila.** Con PAREJA = el grupo de la membresía activa
  de quien llama en una pareja activa (`is_couple_member`, P0):
  `distributions_read using(case when group_id is not null then group_id = PAREJA
  else owner_user_id = (select auth.uid()) end)`; las revisiones, `using(coalesce((select
  true from distributions d where d.id = distribution_id), false))`; las asignaciones
  y las marcas, lo mismo sobre su revisión. Cada hija hereda la decisión de su padre,
  que ya pasa por la política de la raíz; ninguna depende del orden de un `or`. La
  del lector de la cifra: `user_id = (select current_uid()) or user_id = (select
  active_partner_id())`, cuyo segundo InitPlan es perezoso (solo corre cuando una
  sentencia llega a una fila que no es de quien llama). Insertar y actualizar no
  cambian. La prueba `17e` compara, persona a persona y tabla a tabla, los
  identificadores visibles con los de los predicados anteriores, con los tres roles
  reales (`authenticated`, `juntia_writer` y `juntia_figures_reader`), incluidas las
  parejas inactivas con membresías activas, y acredita que esos estados
  inconsistentes no se pueden confirmar (`JT119`).
- **Opción 4.** La proyección llama una vez por llamada a `active_partner_id()` y a
  `active_couple_id()` y compara `group_id` con esta última; no llama a
  `is_couple_member` por fila, y `juntia_figures_reader` pierde su `execute`.
- **Sondas de un mes.** El mes de la vigente que rige y la revisión de `3a` se
  resuelven en una lateral con `offset 0`: así son condición de índice y no un
  `coalesce` que, por no ser a prueba de fugas, quedaría como filtro detrás de las
  políticas. Las dos sondas del mes de la vigente (la de `wm` y la del último mes
  anterior con vigente) se evalúan siempre y solo después se elige, para que el
  número de sondas no dependa de las operaciones privadas (criterio revisado de
  T018, research R10).
- **Ninguna clave nula (revalidación 4 de T018, que sigue siendo FAIL).** Cuando nadie
  tiene una vigente que rija el mes, la sonda final de la vigente buscaba con una
  clave nula, y el btree descarta esa búsqueda sin bajar por el índice ni contar
  `idx_scan`: el contador dependía de las vigentes privadas. La clave de esa sonda,
  en el recálculo de tramos (`r_before` y `r_after`) y en la vigente de cada mes de la
  parte de meses, es `coalesce(…, '-infinity'::date)` (`month` es `date`): la sonda
  baja siempre y, como ningún `month` es `-infinity`, no encuentra filas, igual que
  con la clave nula. `17d` lo cubre con el oráculo. Las demás sondas de la
  proyección y de las lecturas de Nosotros tienen claves que nunca son nulas o que
  dependen solo de la membresía y de los datos de Nosotros (inventario en
  `evidence/f1/revalidacion-5/README.md`).

**Sondas** (`01_privileges.test.sql`): para cada fila de la tabla,
`has_function_privilege` del rol de la columna «`execute` para» (verdadero) y de
`authenticated`, `anon`, `juntia_writer`, `juntia_membership` y
`juntia_figures_reader` (falso donde la tabla no lo da). Para cada auxiliar de la
última columna, `has_function_privilege(<rol efectivo>, <auxiliar>, 'execute')`
verdadero: así una lectura que llamara a una auxiliar sin permiso falla en la
sonda y no en producción. Y, con `pg_get_functiondef`, que ninguna función de rol
efectivo `authenticated` nombra `current_uid`, `month_bogota`,
`distribution_horizon_months`, `today_bogota` ni `clock_timestamp` (F173-4a). **El literal del horizonte**: una
prueba de comportamiento en `17b` llama a la pantalla, a `distribution_effective`
y a la proyección con el mes en curso + `distribution_horizon_months()` (aceptado)
y + 1 (`JT604`), así que si el literal y la constante divergen, falla.

**Pruebas directas de cada componente** (`17b`, como Ana, Bruno y Carla): cada uno
corre sin error con su rol efectivo (ninguno depende de un permiso que solo tenga
la pantalla) y devuelve lo mismo que la parte correspondiente de la pantalla.

### La identidad y el rango de los dos integrantes (F173-2)

`juntia_figures_reader` no puede enumerar `group_members` (no tiene `select` ni
política allí, y no se le da). Por eso **la proyección nunca enumera la pareja**:

- **A quién resuelve (errata A1 del PR A, veredicto de GPT sobre `bdbf092`).**
  A quien llama y a la persona que devuelve `juntia_private.active_partner_id()`:
  la otra integrante activa de la pareja activa de quien llama, o nulo (sin
  pareja, pareja provisional o descartada, membresía liberada, sin identidad). La
  auxiliar es `security definer` de `juntia_membership`, como `shares_couple_with`;
  el rol solo recibe ese identificador, sin `select` ni política sobre
  `group_members` ni `groups`. Se evalúa una vez por llamada, y cada persona se
  resuelve solo si tiene alguna fila, con una sonda de una fila del índice. Antes
  de la errata, las personas salían de recorrer la tabla entera de la cifra, que
  crece con las filas de todas las parejas (falla 1 de T018,
  `evidence/f1/falla-1/`). Ninguna función de P0 cambia.

- **Qué ve.** Su política deja ver **todas** las filas de quien llama y **todas**
  las de la persona con la que hoy comparte pareja activa (`user_id =
  (select current_uid()) or user_id = (select active_partner_id())`, errata C1), incluidas las escritas sin
  pareja o con otra: la cifra se resuelve **por persona, sobre todas sus filas**
  (ADR-021 §2.3), y una fila sin pareja que rige un mes tiene que tapar la vigente
  de ese mes (el ejemplo de Ana en julio del ADR). Las filas de un antiguo
  integrante dejan de verse cuando deja la pareja.
- **Qué devuelve.** Resuelve cada persona visible y devuelve **solo** los pares
  `(user_id, mes)` cuya fila que rige tiene `group_id` de la pareja activa de quien
  llama (`group_id = active_couple_id()`, resuelta una vez por llamada; opción 4) **y** un importe: el importe, también `0`.
  Todo lo demás (sin filas, importe nulo, fila sin pareja o de otra pareja) **no
  sale**, sin distinguir el motivo (ADR-021 §2.3). Nunca necesita conocer `g` ni
  el `user_id` de quien no tiene filas.
- **Quién completa.** La capa invoker (la pantalla y el historial, como
  `authenticated`) lee la membresía autorizada: `group_members` de la pareja de
  quien llama con `m.status = 'active'` y `g.status = 'active'`, con las
  políticas de P0. De ahí salen los **dos** `user_id`, quién es «yo» y quién
  «pareja», y el **rango** de R7 (1 y 2 por `user_id` ascendente). Para cada
  integrante y cada mes, la cifra es la de la proyección si está y **nula** («no
  indicó», FR-023) si no.
- **El historial.** La pantalla de historial traduce el cursor (R7) a límites por
  persona y se los pasa a la proyección como `p_bounds` (`[{user_id, before_us,
  before_rank, own_rank}]`); la proyección **ignora** cualquier `user_id` que no
  pueda ver (no devuelve nada para él, igual que una fuente sin entradas, sin
  error), así que un límite inventado no abre nada. **Una lista vacía o con un `user_id`
  repetido** falla con `JT611`, como el resto de las formas inválidas (errata del
  PR A, decidida por el gestor).

**Pruebas** (`17b`, llamando a la proyección directamente y a la pantalla):

| Caso | Proyección | Pantalla de Nosotros |
| --- | --- | --- |
| Vacío: ninguno de los dos tiene filas | `months` y `changes` vacíos | Los dos integrantes, con cifra nula |
| Ausencia: solo Ana tiene filas | Solo los meses de Ana | Ana con su cifra, Bruno nulo, cada uno con su rango |
| Cero: Ana declaró `0` | `"0"` para Ana | `"0"`, distinto de nulo (FR-032a) |
| Nulo declarado | Nada para ese mes | Nulo, igual que la ausencia |
| Fila de Ana escrita sin pareja que rige julio | Nada en julio, la vigente en los demás | Nulo en julio |
| `p_bounds` con el `user_id` de Carla | Nada para Carla | — |
| Como Carla | Vacío | `JT605` |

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
   **4a (errata A1).** `juntia_private.active_partner_id()`, nueva, `sql stable
   security definer set search_path = ''`, dueño `juntia_membership`, sin
   parámetros, identidad por `current_uid()`; `revoke all … from public, anon,
   authenticated, juntia_writer` y `execute` **solo** para
   `juntia_figures_reader`. Para la propiedad, `grant create on schema juntia_private to
   juntia_membership` antes de crearla y `revoke` en la misma migración, como en
   `couple_foundation.sql` (la sonda de `01` afirma que `juntia_membership` sigue sin
   `create`).
   **4b (opción 4).** `juntia_private.active_couple_id()`, nueva, con los mismos
   atributos, dueño, `revoke` y `execute` que `active_partner_id`: el grupo de la
   membresía activa de quien llama en un grupo activo (`order by group_id limit 1`), o
   nulo. `juntia_figures_reader` deja de tener `execute` sobre `is_couple_member`.
5. **La política propia**, `distribution_shared_figures_reader_read`, `for select
   to juntia_figures_reader using(user_id = (select juntia_private.current_uid()) or
   user_id = (select juntia_private.active_partner_id()))` (errata C1; antes,
   `… or shares_couple_with(user_id)`): todas las filas propias y todas
   las de la persona con la que hoy se comparte pareja activa, porque la cifra se
   resuelve por persona sobre todas sus filas (ADR-021 §2.3; F173-2, arriba). Lo
   que sale de la función es solo lo proyectado: una fila con `group_id` nulo o de
   otra pareja rige su mes pero nunca entrega su importe, que en las filas sin
   pareja siempre es nulo (34.19).
6. **Permisos temporales para la propiedad** (regla 11): `grant create on schema
   juntia_private to juntia_figures_reader` y `grant juntia_figures_reader to
   postgres`; `create function juntia_private.distribution_figures(…) … security
   definer set search_path = ''`; `alter function … owner to
   juntia_figures_reader`; `revoke all on function … from public, anon`; `grant
   execute … to authenticated`; y, **en la misma migración**, `revoke
   juntia_figures_reader from postgres` y `revoke create on schema juntia_private
   from juntia_figures_reader`.

**Sonda** (`01_privileges.test.sql`, ampliada): el rol existe con `nologin`, sin
`BYPASSRLS` ni miembros salvo la fila automática de la plataforma (errata del PR A: PostgreSQL ≥ 16 da a `postgres`, creador no superusuario, una membresía `admin` sin `inherit` ni `set` concedida por `supabase_admin`, que no se puede revocar; se afirma esa fila exacta, como `juntia_outing_relay` en la 14c, y que `postgres` no hereda ni asume el rol); tiene `usage` sobre los dos esquemas y no `create`; su
único `select` es el de las columnas de `distribution_shared_figures`
(`has_table_privilege` falso sobre `group_members`, `groups`, `profiles`,
`transactions` y las otras cuatro tablas de la distribución); tiene `execute`
exactamente sobre `current_uid` y `shares_couple_with` entre
las funciones de P0 (ya no `is_couple_member`, opción 4), y sobre `distribution_today`, `active_partner_id` (errata A1) y `active_couple_id` (opción 4) entre las nuevas; es dueño solo de `distribution_figures`; y
`distribution_shared_figures` tiene exactamente dos políticas de `select` (la de
la dueña y la del lector). **Prueba de humo** (`17b`): como Bruno, la proyección
devuelve la cifra de Ana; como Carla, nada; como Ana con su pareja provisional,
nada.
