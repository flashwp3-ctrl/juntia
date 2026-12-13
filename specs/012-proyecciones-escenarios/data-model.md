# Data Model: 012 · Proyecciones y escenarios

**Escrito sobre las opciones (a) de Clarify**, pendientes de los fundadores
([clarify-preguntas.md](clarify-preguntas.md)). Con C-13 (b) desaparecen las dos
tablas de escenarios; con C-10 (b), la de marcas. Los nombres de tablas,
columnas y funciones son **de trabajo**: el PR A los fija con ADR-025 y ADR-013.
**Todos los importes son ficticios.**

Reglas comunes a las cuatro tablas (ADR-013; como la 009 a la 011):

- esquema `juntia_data`, controladas (sin `INSERT`/`UPDATE`/`DELETE` directos de
  `authenticated`), RLS por dueño o membresía activa de la pareja;
- **dueño XOR pareja** (`owner_user_id` o `couple_id`, nunca los dos);
- importes en `bigint` (unidades menores), `> 0` salvo donde se dice, múltiplos
  de 100 (pesos enteros, nota 20.8) y con el tope de las metas; tasas en
  millonésimas de 0 a `1000000`, como ADR-022 §2;
- `created_at`, `created_by`, `version` donde hay edición;
- escrituras solo por funciones `security definer` propiedad de
  `juntia_writer`, sin `BYPASSRLS` ni `service_role`, con la idempotencia
  resuelta **antes** de cualquier validación y auditoría de solo inserción.

Ninguna tabla existente gana columnas. Ninguna función existente se redefine.

## `juntia_data.projection_base_assumptions` (FR-012, FR-020, FR-068, FR-082)

Los supuestos de la base de un contexto. **De solo inserción**: rige la más
reciente por `declared_on`, luego `created_at` y luego `id`, como el gasto
esencial de la 011 (ADR-024 §6).

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` | |
| `owner_user_id` / `couple_id` | `uuid` | XOR |
| `start_groups` | `text[]` | Subconjunto no vacío de los grupos de disponibilidad de la 010 (`a la vista` por defecto, C-3); sin repetidos |
| `other_expenses_kind` | `text` | `none`, `fixed` o `range` (C-2) |
| `other_expenses_minor` | `bigint` | Solo con `fixed` |
| `other_expenses_min_minor`, `other_expenses_max_minor` | `bigint` | Solo con `range`, mínimo < máximo (ADR-017 §1) |
| `include_partner_share` | `boolean` | Solo en Yo (nulo en Nosotros); por defecto `true` (C-6) |
| `default_horizon_months` | `smallint` | 1 a 60 (C-5) |
| `declared_on` | `date` | No futura |

Sin fila, la base usa los valores por defecto (a la vista, sin «otros gastos»
con su aviso, con «tu parte», 12 meses). Declarar exige la declaración vigente
vista; si cambió, se rechaza sin escribir, bajo `pg_advisory_xact_lock` por
contexto (como ADR-024 §6).

## `juntia_data.projection_asset_payment_marks` (C-10; FR-041)

Una recurrencia de gasto marcada como pago de un bien, **solo para la
proyección**.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` | |
| `rule_id` | `uuid` | Recurrencia de tipo gasto, no vinculada a un crédito; **única** (una marca por regla) |
| `item_id` | `uuid` nulo | Elemento de patrimonio de clase `asset` (bien); nulo = marca quitada |
| `owner_user_id` / `couple_id` | `uuid` | XOR; igual al contexto de la regla y del bien (trigger) |
| `version` | `int` | Sube en cada cambio |

Como el vínculo meta–cuenta de la 011: quitar la marca deja `item_id` en nulo y
sube la versión, sin borrar la fila; cada escritura bloquea la regla
(`FOR UPDATE` sobre la fila de la marca o, si no existe, sobre la regla) antes de
validar; con versión esperada nula y una marca ya existente, se rechaza.

## `juntia_data.projection_scenarios` (C-13; FR-060, FR-064)

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` | |
| `owner_user_id` / `couple_id` | `uuid` | XOR |
| `name` | `text` | 1 a 60 caracteres recortados; único por contexto entre los no borrados |
| `horizon_months` | `smallint` | 1 a 60 |
| `version` | `int` | Sube en cada guardado |

Tope: **10 escenarios por contexto** (validado bajo `pg_advisory_xact_lock` por
contexto al crear). **Borrar** elimina el escenario y sus ajustes (no son hechos
financieros) y deja la auditoría de solo inserción con el id, el contexto, el
autor y el instante, sin el contenido.

## `juntia_data.projection_adjustments` (C-8, C-9; FR-061, FR-062, FR-066)

Los ajustes de un escenario, en orden. Se escriben **solo junto con su
escenario** (guardar reemplaza la lista entera, con la versión esperada del
escenario).

| Columna | Tipo | Regla |
| --- | --- | --- |
| `scenario_id` | `uuid` | FK; `on delete cascade` |
| `position` | `smallint` | 1 a 30, única por escenario |
| `kind` | `text` | Uno de los diez de FR-061: `income_change`, `income_new`, `income_include_conditional`, `expense_once`, `expense_monthly`, `credit_extra_payment`, `credit_hypothetical`, `goal_contribution`, `asset_value`, `invest` |
| `label` | `text` nulo | 1 a 60 caracteres (gasto o ingreso nuevo, meta supuesta, bien supuesto) |
| `rule_id` | `uuid` nulo | Recurrencia a la que apunta (`income_change`, `income_include_conditional`, `expense_monthly` al cambiar o quitar) |
| `credit_id` | `uuid` nulo | Crédito de la 009 (`credit_extra_payment`) |
| `goal_id` | `uuid` nulo | Meta (`goal_contribution`); nulo con `goal_target_minor` = meta supuesta |
| `item_id` | `uuid` nulo | Bien de la 010 (`asset_value` sobre un bien existente) |
| `amount_minor` | `bigint` nulo | Importe; `0` solo en `income_change` y `expense_monthly` (quitar) |
| `amount_min_minor`, `amount_max_minor` | `bigint` nulo | Solo en `expense_monthly` y `income_new` estimados (rango, ADR-017 §1) |
| `goal_target_minor` | `bigint` nulo | Objetivo de una meta supuesta |
| `starts_on` | `date` | No anterior al día del guardado |
| `ends_on` | `date` nulo | ≥ `starts_on` |
| `installments` | `smallint` nulo | `expense_once` en cuotas (2 a 60), o número de meses de un mensual; o cuotas de `credit_hypothetical` (1 a 480) |
| `frequency` | `text` nulo | `once` o `monthly` (`income_new`, `credit_extra_payment`, `goal_contribution`) |
| `credit_mode` | `text` nulo | `term` o `payment` (`credit_extra_payment`, ADR-022 §4) |
| `rate_ea_millionths` | `int` nulo | `credit_hypothetical` (obligatoria), `invest` y `asset_value` (opcional; nula = 0 %, C-9) |
| `share_first_member_bp` | `int` nulo | Solo en Nosotros, `credit_hypothetical`, `expense_once` y `expense_monthly` nuevos: la parte de quien entró primero en puntos básicos (por defecto 5000) |

**Matriz de columnas por `kind`.** La base exige exactamente las columnas de
cada tipo y nulas las demás (como el contrato de integridad de ADR-017 §1); el PR
A la fija en `data-model` del código y en pgTAP, una fila por tipo.

**Mismo contexto (FR-066), por trigger de la escritura:** `rule_id`,
`credit_id`, `goal_id` e `item_id` deben ser del contexto del escenario; en un
escenario de Yo, también de Nosotros si su dueño es miembro activo; en uno de
Nosotros, **nunca** de Yo. Se valida al guardar; si después el elemento
desaparece o se pierde el acceso, el ajuste se conserva y la lectura lo marca
«sin efecto».

**Crédito supuesto:** al guardar, la base recalcula su tabla con la aritmética de
ADR-022 §3 (como `credit_validate`) y rechaza el que no amortiza o pasa de 480
cuotas (ADR-022 §3.6, §3.6a).

## Cifras derivadas (no se guardan)

Las calcula `src/domain/projections/` al leer, por contexto, horizonte y
escenario (ADR-025 §3):

| Cifra | Definición |
| --- | --- |
| Punto de partida | Σ saldos vigentes de las cuentas activas de los grupos elegidos, con al menos una foto; fecha más antigua; recuento de desactualizadas (`isSnapshotStale`) |
| Flujo del mes *m* (bajo, alto) | Σ entradas (mínimos, máximos) − Σ salidas (máximos, mínimos) de la base y los ajustes en *m* (FR-021, FR-022) |
| Saldo proyectado *m* (bajo, alto) | Saldo *m−1* + flujo *m* (bajo, alto); *m* = 0 es lo que queda del mes en curso |
| Deuda *m* por crédito | `creditBalanceAt` al cierre de *m*, o `simulateCredit` con los abonos del escenario; un crédito supuesto, su tabla desde su primera cuota |
| Bien *m* | Valor vigente + Σ cuotas marcadas (C-10) sin resolver hasta *m*, o el valor supuesto de un ajuste desde su fecha; con tasa, valorización mensual truncada al peso |
| Inversión supuesta *m* | Importe invertido + rendimientos mensuales truncados al peso (FR-062) |
| Patrimonio *m* (bajo, alto) | Saldo proyectado + demás cuentas + bienes + inversiones − deudas − otras deudas |
| Meta *m* | `goal_balance` + aportes programados y de ajustes hasta *m*; mes del objetivo, si lo hay |
| «Tu parte» (Yo) | Gastos compartidos previstos por el reparto de su versión (`splitAmount`) y cuotas de créditos de Nosotros por responsabilidad (`creditShares`); patrimonio y deudas de Nosotros por participación (`netWorthShares`, `creditShares`), aparte |
| Avisos | Primer mes con saldo bajo y alto < 0; mes del objetivo de cada meta; saldo pendiente de cada crédito al final; meses con más de un gasto único; apartado > saldo bajo |
| Diferencia frente a la base | Por línea y extremo, al final del horizonte |

## Lecturas

**Una lectura nueva, `projection_inputs(contexto, hasta)`**, `stable security
invoker`, que **compone en una sola sentencia**, con una sola instantánea y un
único `today` (como ADR-021 y `cash_flow_month`, F188-01):

- las instancias sin resolver de `recurring_occurrences_between(today, hasta)`
  del contexto (y, en Yo, las de Nosotros para «tu parte»), con los datos de su
  **versión exacta** por `rule_id + version_no`;
- `credits_screen` (con lo necesario para `creditSchedule`, `creditShares` y el
  vínculo con su recurrencia);
- `net_worth_screen` (cuentas con su foto, disponibilidad y vencimiento; bienes;
  otras deudas; participación);
- el saldo de las metas activas (`goal_balance`), su objetivo y sus aportes
  programados;
- los supuestos de la base vigentes y las marcas de C-10;
- la lista de escenarios del contexto (sin ajustes) y, si se pide uno o dos, sus
  ajustes.

**Sin redefinir** ninguna de esas funciones. El servidor comprueba la coherencia
antes de calcular (cada `version_no` entre las versiones devueltas; cada vínculo
crédito–recurrencia igual en las dos fuentes; cada ajuste con su elemento), relee
una vez lo que falta y, si no casa, devuelve un error claro; nunca mezcla
versiones ni devuelve cifras parciales. El mismo error para un contexto o un
escenario ajeno que para uno inexistente. En Nosotros, la respuesta es idéntica
byte a byte con y sin lo privado de cada uno (E9).

`hasta` es como máximo el último día del mes en curso + 60 (C-5); la expansión
de recurrencias es acotada (R4 del Plan).

## Escrituras

| Función (trabajo) | Qué hace | Concurrencia |
| --- | --- | --- |
| `projection_declare_base_assumptions` | Inserta los supuestos de la base | Declaración vigente vista, bajo `pg_advisory_xact_lock` por contexto |
| `projection_set_asset_mark` | Crea, cambia o quita (nulo) la marca de una regla | Versión esperada; `FOR UPDATE` |
| `projection_save_scenario` | Crea o reemplaza un escenario con su lista de ajustes, validando la matriz, el mismo contexto, las fechas, los topes y el crédito supuesto | Versión esperada del escenario; tope de 10 bajo `pg_advisory_xact_lock` al crear |
| `projection_delete_scenario` | Borra un escenario y sus ajustes | Versión esperada |

Orden en cada escritura: idempotencia, bloqueo y versión, validación, escritura,
auditoría. Ninguna escribe en tablas de otras specs (FR-001). Con un id ajeno,
el mismo error que con uno inexistente; una llamada directa inválida se rechaza
sin escribir ni auditar.
