# Data Model: 011 · Flujo y liquidez

**Fuente:** ADR-024 (Propuesto) y la spec, sobre las opciones (a) de Clarify. Los
nombres son los del Plan; el PR A los puede ajustar solo si una restricción del
esquema existente lo obliga, y lo dice en su descripción. **Todos los importes
son ficticios.** Si una respuesta de Clarify es otra, este archivo se reescribe
antes del GO.

**Lo esencial de esta spec no se guarda.** El flujo de un mes, los grupos de
disponibilidad y la cobertura se calculan al leer, en el dominio, con las
lecturas que ya existen. Con las opciones (a) hay **dos tablas nuevas**, pequeñas,
en `juntia_data`, controladas (ADR-013): el vínculo de una meta con una cuenta
(C-9) y el gasto esencial declarado (C-10). **Ninguna tabla existente gana
columnas**, ninguna función existente se redefine y ninguna escritura de esta
spec toca las tablas de movimientos, metas, recurrencias, distribución, créditos
ni patrimonio. Si C-9 y C-10 quedan en (b), no hay ninguna tabla nueva y el PR A
no tiene migración de tablas.

## `juntia_data.goal_account_links` (C-9; FR-050 a FR-053)

Una meta vinculada a la cuenta donde está su dinero. Tabla aparte para no añadir
columnas a `savings_goals` ni a `net_worth_items`.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `goal_id` | `uuid` PK, FK a `savings_goals` | una meta, a lo sumo una cuenta (PK) |
| `item_id` | `uuid` FK a `net_worth_items` | elemento de clase `account` |
| `version` | `integer` | `> 0`; sube con cada cambio de cuenta |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | como `savings_goals` |

- Un trigger exige el **mismo contexto**: el mismo `owner_user_id` o el mismo
  `group_id` en la meta y en el elemento (FR-051), y que el elemento sea de clase
  `account`.
- Una cuenta puede tener varias metas.
- Cambiar la cuenta de una meta actualiza la fila con su versión esperada;
  quitar el vínculo borra la fila. Las dos escrituras quedan en la auditoría. No
  es dinero.
- Una meta lograda o archivada conserva su vínculo (se marca al leer); una cuenta
  archivada conserva sus vínculos, que dejan de mostrarse.

Índice: `(item_id)` para «apartado para metas» de cada cuenta.

## `juntia_data.essential_expense_declarations` (C-10; FR-061, FR-064)

El gasto esencial mensual declarado de un contexto, con su historia. **Solo
inserción**, como las fotos de la 010: declarar otro importe es una fila nueva;
rige la más reciente.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `owner_user_id` / `group_id` | `uuid` | exactamente uno no nulo (Yo XOR Nosotros) |
| `amount_minor` | `bigint` | `> 0`, múltiplo de 100, ≤ 99.999.999.900 (el tope de un gasto) |
| `declared_on` | `date` | la fecha de la declaración en `America/Bogota`; no futura |
| `author_user_id` | `uuid` | quien la escribe; en Nosotros, cualquiera de los dos (FR-074) |
| `created_at` | `timestamptz` | `clock_timestamp()`; desempata dos del mismo día |

- Un `UPDATE` no está permitido; un `DELETE` solo lo hace el borrado de cuenta
  (trigger, como `credit_events` y `net_worth_snapshots`).
- **Concurrencia en Nosotros** (FR-074): declarar exige el identificador de la
  declaración vigente que la persona vio (o «ninguna»). Si ya no es la vigente,
  la base rechaza sin escribir y Juntia avisa con la vigente nueva, como «sin
  cambio» en la 010 (FR-025 de la 010). En Yo se exige igual, por simetría.
- «Confirmar sin cambio» es una fila nueva con el mismo importe y la fecha de
  hoy: renueva la fecha, como la base de la distribución (34.22).

Índices: `(owner_user_id, declared_on desc, created_at desc)` y
`(group_id, declared_on desc, created_at desc)`.

## Cifras derivadas (no se guardan)

Las calcula el dominio al leer (`src/domain/cash-flow/`), con lo visible para
quien lee:

| Cifra | Regla | Caso |
| --- | --- | --- |
| Entró (real) de un mes, Yo | Σ ingresos de la persona con `transaction_date` en el mes, activos | F1, F5 |
| Salió (real) de un mes, Yo | Σ gastos privados de la persona en el mes, activos | F1, F5 |
| Salió (real) de un mes, Nosotros | Σ gastos de la pareja en el mes, activos (`group_total` del mes) | F2 |
| Abonos a créditos (real) | Σ eventos de abono no anulados de los créditos del contexto, con fecha en el mes | F3 |
| Diferencia (real) | entró − salió, solo si los dos tienen algo registrado; con su signo descrito en palabras | F1, F5 |
| Apartado / retirado de metas | aportes / retiros del mes en las metas del contexto (Yo: privadas; Nosotros: compartidas) | F1 |
| Por confirmar · fijo | Σ importes `fixed` de las instancias sin resolver del mes + Σ cuotas de la tabla posteriores a hoy (créditos sin recurrencia vinculada) | F1, F4 |
| Por confirmar · estimado | (Σ mínimos, Σ máximos) de las instancias `range` sin resolver del mes | F1, F4 |
| Condicionales y desconocidos | lista, sin suma | F1 |
| Aportes programados | Σ instancias de aporte programado sin resolver del mes (solo Yo) | F1, F4 |
| Lo que falta de un compromiso con fin | por cada recurrencia de gasto con fecha final o número de cuotas: las instancias sin resolver desde el mes en curso hasta la última, con el importe de su versión, en forma b2; su número y la fecha de la última; sin total entre compromisos | F11 |
| «Tu parte» real | Σ `transaction_allocations` de la persona en los gastos compartidos del mes | F2 |
| «Tu parte» prevista | reparto de cada instancia compartida sin resolver según su versión, extremo por extremo; mayor residuo con `creditShares` | F2, F4 |
| Grupo de disponibilidad | Σ fotos vigentes de las cuentas activas con foto del grupo; fecha más antigua; recuento de desactualizadas | F6 |
| «Tu parte» de un grupo | Σ `netWorthShares(saldo, participación)` de la persona en las cuentas de Nosotros del grupo | F6b |
| Apartado para metas de una cuenta | Σ `goal_balance` de sus metas vinculadas | F7 |
| Cobertura teórica | `⌊10 × Σ goal_balance(metas emergency activas) ÷ gasto esencial vigente⌋`, en décimas de mes | F8 |
| Desactualizado | días desde la fecha > umbral (saldos: los de la 010; gasto esencial: 90) | F10 |

**Nada de esta tabla** devuelve una cifra que combine una fila de lo real con una
de lo previsto, ni un saldo con lo previsto, ni lo propio con «tu parte»
(SC-004).

## Lecturas

Con las opciones (a), el PR A **compone las lecturas que ya existen**, sin
cambiar su contrato, y añade una sola lectura nueva, de solo lectura:

- **Recurrentes:** `public.recurring_occurrences_between(p_from, p_to,
  p_context)` (007), con la proyección autorizada de ADR-016 §7.6.
- **Créditos:** `public.credits_screen` y los términos y eventos del dominio de
  la 009, para `creditSchedule` y los abonos (ADR-022 §10).
- **Patrimonio:** `public.net_worth_screen(p_context)` (010), con la
  disponibilidad, el vencimiento, la foto vigente y la participación.
- **Metas:** las lecturas de metas existentes, con su `goal_balance` y su
  `goal_type`.
- **Nueva: `public.cash_flow_month(p_context, p_month)`**: los movimientos
  reales del mes del contexto (ingresos y gastos privados de quien lee, en Yo;
  gastos de la pareja con la parte de quien lee, en Nosotros), los aportes y
  retiros del mes, los vínculos meta–cuenta visibles y el gasto esencial vigente
  del contexto. Devuelve filas y totales por tipo, **nunca** combinados con lo
  previsto. Un contexto ajeno da **el mismo error** que uno que no existe
  (FR-070). El Plan (R2) explica por qué es una lectura nueva y no un cálculo en
  el cliente sobre las de Actividad.

## Escrituras

Todas `security definer`, propiedad de `juntia_writer`, sin `BYPASSRLS` ni
`service_role`, con idempotencia resuelta **antes** de cualquier validación y
auditoría de solo inserción (ADR-013; ADR-024 §6):

| Función | Versión esperada | Qué hace |
| --- | --- | --- |
| `link_goal_to_account` | la del vínculo, si existe | crea o cambia el vínculo de una meta con una cuenta del mismo contexto |
| `unlink_goal_from_account` | la del vínculo | quita el vínculo |
| `declare_essential_expense` | el identificador de la declaración vigente vista (o ninguna) | inserta una declaración nueva, también «sin cambio» |
