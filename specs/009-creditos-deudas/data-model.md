# Data Model: 009 · Créditos y deudas

**Fuente:** ADR-022 (Propuesto) y la spec. Los nombres son los del Plan; el PR A
los puede ajustar solo si una restricción del esquema existente lo obliga, y lo
dice en su descripción. **Todos los importes son ficticios.**

Tres tablas nuevas en `juntia_data`, controladas (ADR-013). **Ninguna tabla
existente gana columnas** y ninguna función existente se redefine.

## `juntia_data.credits`

Un crédito y sus condiciones vigentes. Patrón de `savings_goals`: dueño XOR
pareja, versión, estados con su marca de tiempo.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `owner_user_id` / `group_id` | `uuid` | exactamente uno no nulo (C-3; FR-070) |
| `name` | `text` | `btrim`, 1 a 60 caracteres |
| `legal_holder` | `text` nulo | 0 a 120 caracteres; informativo (FR-011) |
| `currency` | `text` | `'COP'` |
| `start_kind` | `text` | `'disbursement'` o `'anchor'` (FR-043) |
| `start_date` | `date` | fecha del desembolso o del saldo de partida |
| `principal_minor` | `bigint` | capital o saldo de partida; `> 0`, múltiplo de 100, ≤ 99.999.999.900 |
| `rate_ea_millionths` | `integer` | 0 a 1.000.000 (ADR-022 §2) |
| `installment_minor` | `bigint` | **cuota del banco**, total con seguros y cargos (C-5); `> 0`, múltiplo de 100 |
| `insurance_minor` | `bigint` | seguros y cargos **iniciales**, vigentes desde la cuota 1; `≥ 0`, múltiplo de 100, ≤ 99.999.999.900; `0` sin ellos (revisión del PR #180) |
| `term_months` | `smallint` | cuotas totales (desembolso) o restantes (punto de partida); 1 a 480, el mismo tope que el plazo derivado (ADR-022 §3.6) |
| `first_due_date` | `date` | fecha de la primera cuota del tramo; posterior a `start_date` |
| `pay_day` | `smallint` | 1 a 31. Cada cuota vence el `min(pay_day, último día del mes)`, y el mes siguiente vuelve a `pay_day` (un 30 cae el 28 de febrero y el 30 de marzo; ADR-022 §2). Un trigger exige que `first_due_date` caiga en ese día |
| `rate_monthly_e18` | `numeric(19,0)` | tasa mensual a escala 10^18 que calcula el dominio; la base solo la **verifica** como truncación exacta de `rate_ea_millionths` con dos potencias (ADR-022 §5), y se rechaza si no lo es |
| `algorithm_version` | `smallint` | `1` (ADR-022 §3); el dominio y `credit_validate` cambian de versión a la vez |
| `status` | `text` | `'active'`, `'paid'` o `'archived'`, con `paid_at` y `archived_at` coherentes |
| `recurring_rule_id` | `uuid` nulo | FK a `recurring_rules` con `on delete set null`: eliminar la recurrencia deja el crédito sin vínculo, sin tocar su versión; mismo contexto, comprobado por trigger (FR-052). Vincular una ya vinculada, también en paralelo, da JT712 |
| `version` | `integer` | `> 0`; sube con cada escritura sobre el crédito o sus eventos |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | como `savings_goals` |

Los seguros y cargos iniciales son la columna `insurance_minor` de las condiciones:
rigen desde la cuota 1 y siguen a las fechas al editarlas (revisión del PR #180;
antes eran un evento con la fecha de inicio, que al mover el inicio dejaba la
cuota 1 sin seguro o daba un JT709 falso). Los eventos `insurance` son solo los
cambios posteriores.

Índices: `(owner_user_id, id)`, `(group_id, id)` y un único parcial sobre
`recurring_rule_id` no nulo (una recurrencia, a lo sumo un crédito).

## `juntia_data.credit_events`

Solo inserción (ADR-022 §4). Corregir es anular.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `credit_id` | `uuid` FK | `on delete restrict`; el borrado de cuenta lo resuelve `scope.sql` |
| `kind` | `text` | `'prepayment'`, `'installment'`, `'insurance'` o `'statement'` |
| `effective_date` | `date` | no futura para `prepayment` y `statement`; ≥ el último punto de partida vigente |
| `amount_minor` | `bigint` | `prepayment` y `installment` `> 0`; `insurance` y `statement` `≥ 0`; múltiplo de 100 |
| `prepayment_mode` | `text` nulo | `'term'` o `'installment'`, solo y siempre en `prepayment` |
| `is_anchor` | `boolean` nulo | solo y siempre en `statement` («tomar como punto de partida») |
| `remaining_months` | `smallint` nulo | en un `statement` ancla, y solo ahí: cuotas restantes desde ahí, 1 a 480 (FR-040). Manda la cuota del banco vigente; estas cuotas fijan el último periodo (ADR-022 §4) |
| `author_user_id` | `uuid` | quien lo registra; visible en Nosotros (FR-076) |
| `voided_at`, `voided_by` | nulos | la anulación; el evento sigue en la tabla (ADR-007) |
| `created_at` | `timestamptz` | `clock_timestamp()` |

Un `UPDATE` solo puede pasar `voided_at` y `voided_by` de nulo a no nulo; un
`DELETE` solo lo hace el borrado de cuenta (trigger, como el ledger de metas).

## `juntia_data.credit_shares`

Responsabilidad acordada de un crédito de Nosotros (C-3; FR-075). Una fila por
integrante.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `credit_id` | `uuid` FK | el crédito debe tener `group_id` |
| `user_id` | `uuid` | miembro activo del grupo al escribir |
| `percent` | `smallint` | 0 a 100 |

PK `(credit_id, user_id)`. Trigger diferido: por crédito de Nosotros, las filas
suman 100 y hay una por integrante activo. Se reemplazan juntas en una sola
escritura versionada.

## Cifras derivadas (no se guardan)

Las calcula `src/domain/credits/` al leer (ADR-022 §3 y §10):

- **Tabla** (`creditSchedule`): por cuota, fecha, interés, capital, seguros y
  cargos, y saldo después; pasado y futuro según la fecha de hoy en Bogotá.
- **Saldo de hoy** (`creditBalanceAt`), con su origen: calculado o anclado, y la
  fecha del último extracto.
- **Pagado hasta hoy**: capital, interés y seguros desde el último punto de
  partida; lo anterior, «sin desglosar» (FR-041).
- **Fecha estimada de terminación** y **cuotas restantes**.
- **Aviso de cuota** (FR-050): `|cuota_ci − cuota teórica| > máx($100, 0,05 % de cuota_ci)`, donde `cuota_ci` es la cuota del banco menos seguros y cargos, y la teórica sale del saldo y las cuotas restantes del último tramo (ADR-022 §3.5 y §3.7).
- **Desactualización** (FR-044): último `statement` con más de 90 días.
- **Parte acordada** (FR-075): saldo y cuota por persona, con mayor residuo y el
  desempate de ADR-002.
- **Simulación** (`simulateCredit`): no se guarda nada (FR-080).

## Lo que **no** cambia

`transactions`, `transaction_allocations`, `goal_ledger_entries`,
`recurring_*`, `budgets`, `distribution_*` y todas las vistas de métricas. La
prueba de V6 lo comprueba con el dataset con y sin créditos.
