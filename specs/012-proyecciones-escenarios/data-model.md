# Data Model: 012 · Proyecciones y escenarios

**Escrito sobre las opciones (a) de Clarify**, que los fundadores eligieron el
13 de diciembre de 2026 (decisión 43; [clarify-preguntas.md](clarify-preguntas.md)),
con la revisión adversarial del gestor del mismo día aplicada. Los nombres de tablas,
columnas y funciones son **de trabajo**: el PR A los fija con ADR-025 y ADR-013.
**Todos los importes son ficticios.**

Reglas comunes a las cuatro tablas (ADR-013; como la 009 a la 011):

- esquema `juntia_data`, controladas (sin `INSERT`/`UPDATE`/`DELETE` directos de
  `authenticated`), RLS por dueño o membresía activa de la pareja;
- **dueño XOR pareja** (`owner_user_id` o `group_id`, nunca los dos) en las
  tres primeras; `projection_adjustments` **no** lleva contexto propio: lo
  hereda de su escenario;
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
| `owner_user_id` / `group_id` | `uuid` | XOR |
| `start_groups` | `text[]` nulo | Solo en Yo: subconjunto no vacío de los grupos de disponibilidad de la 010 (`a la vista` por defecto, C-3), sin repetidos; **nulo en Nosotros**, que no tiene saldo (C-7) |
| `other_expenses_kind` | `text` | `none`, `fixed` o `range` (C-2); **siempre `none` en Nosotros** |
| `other_expenses_minor` | `bigint` | Solo con `fixed` |
| `other_expenses_min_minor`, `other_expenses_max_minor` | `bigint` | Solo con `range`, mínimo < máximo (ADR-017 §1) |
| `include_partner_share` | `boolean` | Solo en Yo (nulo en Nosotros); por defecto `true` (C-6) |
| `default_horizon_months` | `smallint` | 1 a 60 (C-5) |
| `declared_on` | `date` | **La fecha del servidor** (hoy en `America/Bogota`), nunca la que manda el cliente |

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
| `rule_id` | `uuid` | Recurrencia de tipo gasto, **de importe fijo** en su versión vigente al marcar, no vinculada a un crédito; **única** (una marca por regla) |
| `item_id` | `uuid` nulo | Elemento de patrimonio de clase `asset` (bien); nulo = marca quitada |
| `owner_user_id` / `group_id` | `uuid` | XOR; igual al contexto de la regla y del bien (trigger) |
| `version` | `int` | Sube en cada cambio |

Al leer, suman al bien solo las instancias **sin resolver** de versión fija con
fecha **posterior a la foto vigente** del bien (FR-041; E6). Como el vínculo meta–cuenta de la 011: quitar la marca deja `item_id` en nulo y
sube la versión, sin borrar la fila; cada escritura bloquea la regla
(`FOR UPDATE` sobre la fila de la marca o, si no existe, sobre la regla) antes de
validar; con versión esperada nula y una marca ya existente, se rechaza.

## `juntia_data.projection_scenarios` (C-13; FR-060, FR-064)

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` | |
| `owner_user_id` / `group_id` | `uuid` | XOR |
| `name` | `text` | 1 a 60 caracteres recortados; único por contexto |
| `horizon_months` | `smallint` | 1 a 60 |
| `version` | `int` | Sube en cada guardado |

Tope: **10 escenarios por contexto** (validado bajo `pg_advisory_xact_lock` por
contexto al crear). **Borrar** elimina el escenario y sus ajustes (no son hechos
financieros) y deja la auditoría de solo inserción con el id, el contexto, el
autor y el instante, sin el contenido.

## `juntia_data.projection_adjustments` (C-8, C-9; FR-061, FR-062, FR-066)

Los ajustes de un escenario, en orden. Se escriben **solo junto con su
escenario** (guardar envía la lista entera, con la versión esperada del
escenario; lo que no viene se borra). Cada ajuste conserva su `id` entre
guardados. Es **nuevo** si su `id` no está guardado en ese escenario y
**cambiado** si difiere de la fila guardada en algo distinto de `position`; la
comparación la hace el servidor. Un ajuste **sin cambios no se vuelve a insertar
ni se revalida** (solo se puede mover su `position`), así que el trigger de
referencias no se dispara para él (FR-066, FR-069).

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` | Estable entre guardados; lo genera el cliente al crear el ajuste. La clave primaria es (`scenario_id`, `id`) |
| `scenario_id` | `uuid` | FK; `on delete cascade` (la única FK de la tabla) |
| `position` | `smallint` | 1 a 30, única por escenario (trigger diferido, no `unique` diferible: el respaldo carga con `ON CONFLICT DO NOTHING`) |
| `kind` | `text` | Uno de los once de FR-061: `income_change`, `income_new`, `income_include_conditional`, `expense_once`, `expense_monthly`, `credit_extra_payment`, `credit_hypothetical`, `goal_contribution`, `asset_value`, `invest`, `base_override` |
| `label` | `text` nulo | 1 a 60 caracteres (gasto o ingreso nuevo, meta supuesta, bien supuesto) |
| `rule_id` | `uuid` nulo, **sin FK** | Recurrencia a la que apunta (`income_change`, `income_include_conditional`, `expense_monthly` al cambiar o quitar) |
| `credit_id` | `uuid` nulo, **sin FK** | Crédito de la 009 (`credit_extra_payment`) |
| `goal_id` | `uuid` nulo, **sin FK** | Meta (`goal_contribution`); nulo con `goal_target_minor` = meta supuesta |
| `item_id` | `uuid` nulo, **sin FK** | Bien de la 010 (`asset_value` sobre un bien existente) |
| `amount_minor` | `bigint` nulo | Importe; `0` solo en `income_change` y `expense_monthly` (quitar) |
| `amount_min_minor`, `amount_max_minor` | `bigint` nulo | Solo en `expense_monthly` e `income_new` estimados, y en `base_override` con rango (ADR-017 §1) |
| `other_expenses_kind` | `text` nulo | Solo `base_override`: `none`, `fixed` o `range`, o nulo si el ajuste no toca «otros gastos» |
| `include_partner_share` | `boolean` nulo | Solo `base_override`: si se resta «tu parte», o nulo si no lo toca. Un `base_override` toca al menos uno de los dos |
| `goal_target_minor` | `bigint` nulo | Objetivo de una meta supuesta |
| `starts_on` | `date` | No anterior a hoy **si el ajuste es nuevo o cambió** (FR-069); en `credit_hypothetical`, la fecha de la primera cuota (el desembolso es el mes anterior, el mismo día) |
| `ends_on` | `date` nulo | ≥ `starts_on` |
| `installments` | `smallint` nulo | `expense_once` en cuotas (2 a 60), o número de meses de un mensual; o cuotas de `credit_hypothetical` (1 a 480) |
| `frequency` | `text` nulo | `once` o `monthly` (`income_new`, `credit_extra_payment`, `goal_contribution`); como mucho **un `credit_extra_payment` mensual por crédito y escenario** (Plan R5) |
| `credit_mode` | `text` nulo | `term` o `payment` (`credit_extra_payment`, ADR-022 §4) |
| `rate_ea_millionths` | `int` nulo | `credit_hypothetical` (obligatoria), `invest` y `asset_value` (opcional; nula = 0 %, C-9) |
| `share_first_member_bp` | `int` nulo | Solo en Nosotros, `credit_hypothetical`, `expense_once` y `expense_monthly` nuevos: la parte de quien entró primero en puntos básicos (por defecto 5000) |

**Matriz de columnas por `kind` y por contexto.** La base exige exactamente las
columnas de cada tipo y nulas las demás (como el contrato de integridad de
ADR-017 §1), y solo los tipos que valen en el contexto del escenario (FR-061):

| `kind` | Yo | Nosotros |
| --- | --- | --- |
| `income_change`, `income_new`, `income_include_conditional` | Sí | No |
| `expense_once`, `expense_monthly` | Sí (sobre lo propio) | Sí |
| `credit_extra_payment` | Sí (crédito propio o de Nosotros) | Sí (de Nosotros) |
| `credit_hypothetical` | Sí | Sí, con `share_first_member_bp` |
| `goal_contribution` | Sí (meta propia, de Nosotros o supuesta) | Sí (de Nosotros o supuesta) |
| `asset_value` | Sí (bien propio o supuesto) | Sí (de Nosotros o supuesto) |
| `invest` | Sí | No |
| `base_override` | Sí | No |

El PR A la fija en el dominio y en pgTAP, **una fila por tipo y contexto**.

**Dos ajustes sobre lo mismo** (FR-061), validado al escribir para cada par en
que alguno es nuevo o cambió: con el mismo `rule_id`, los periodos
`[starts_on, ends_on]` (`ends_on` nulo = sin fin) no se cruzan; con
`base_override` sobre el mismo supuesto, o `asset_value` sobre el mismo
`item_id` (ambos sin `ends_on`), no comparten `starts_on`, y desde cada fecha
rige el de `starts_on` más reciente.

**A qué apunta cada ajuste (FR-066), validado al escribir un ajuste nuevo o cambiado:** `rule_id`,
`credit_id`, `goal_id` e `item_id` deben ser del contexto del escenario; en un
escenario de Yo, también de Nosotros si su dueño es miembro activo, **solo** con
`credit_extra_payment` y `goal_contribution`; en uno de Nosotros, **nunca** de
Yo (el mismo error que un id inexistente). Además deben seguir **elegibles**:
recurrencia sin terminar (en pausa vale; si tiene fin, le queda alguna instancia de hoy en
adelante sin confirmar ni omitir: la de hoy cuenta mientras esté pendiente), crédito activo, meta sin archivar y
bien activo; lo que dejó de serlo se rechaza con ese mismo error (F197-02).
**Sin FK**: borrar, terminar o
archivar el elemento nunca se bloquea por un escenario, y la validación se hace
solo al escribir; si después el elemento desaparece o se pierde el acceso, el
ajuste se conserva y la lectura lo marca «sin efecto», sin distinguir un caso del
otro.

**Crédito supuesto:** la base solo valida los rangos (monto mayor que cero y
múltiplo de 100, plazo de 1 a 480, tasa de 0 a `1000000`). La tabla la arma el
dominio; con la cuota teórica de ADR-022 §3.5 siempre amortiza.

## Cifras derivadas (no se guardan)

Las calcula `src/domain/projections/` al leer, por contexto, horizonte y
escenario (ADR-025 §3):

| Cifra | Definición |
| --- | --- |
| Punto de partida | Σ saldos vigentes de las cuentas activas de los grupos elegidos, con al menos una foto; fecha más antigua; recuento de desactualizadas (`isSnapshotStale`) |
| Flujo del mes *m* (bajo, alto) | Σ entradas (mínimos, máximos) − Σ salidas (máximos, mínimos) de la base y los ajustes en *m* (FR-021, FR-022). En *m* = 0, las instancias sin resolver desde el día 1 y las cuotas de la tabla desde hoy (FR-014) |
| Saldo proyectado *m* (bajo, alto) | Saldo *m−1* + flujo *m* (bajo, alto); *m* = 0 es lo que queda del mes en curso |
| Deuda *m* por crédito | `creditBalanceAt` al cierre de *m*; con abonos del escenario, la tabla de `buildSchedule` con los abonos únicos como eventos simulados (recortados al saldo) y como mucho uno mensual, armada una vez por crédito y escenario. En un crédito con recurrencia vinculada, desde el mes de la primera cuota programada posterior al primer ajuste la cuota sale de esa tabla y se suprimen las instancias de la recurrencia de esos meses; un mes ya resuelto no suma cuota (FR-030). Un crédito supuesto, su tabla desde el desembolso (el mes anterior a la primera cuota) |
| Bien *m* | Valor vigente + Σ cuotas marcadas (C-10) sin resolver, de versión fija y posteriores a la foto, hasta *m*; o el valor supuesto de un ajuste desde su fecha; con tasa, valorización al cierre de cada mes posterior al de la fecha, truncada al peso |
| Inversión supuesta *m* | Importe invertido + rendimientos mensuales truncados al peso (FR-062) |
| Patrimonio *m* (bajo, alto) | Saldo proyectado + demás cuentas + bienes + inversiones − deudas − otras deudas. **En Yo, nulo sin punto de partida** (como el saldo): los componentes van por línea, sin total (FR-040). En Nosotros, sin saldo proyectado: cuentas declaradas + bienes − deudas − otras deudas |
| Meta *m* | `goal_balance` + aportes hasta *m*: en Yo, los programados propios y los de los ajustes; en Nosotros, solo los de los ajustes (FR-050); mes del objetivo |
| Aportado a lo de Nosotros (Yo) | Σ de los abonos de un escenario de Yo a créditos de Nosotros, en su línea, junto a cuánto baja «tu parte» de la deuda (FR-066; E9b) |
| Después del horizonte | Por crédito, su saldo pendiente y fecha estimada; por ajuste en cuotas, las que quedan; por recurrencia con fin, sus instancias leídas por regla (FR-023) |
| Parte de cada uno de un gasto cambiado | En un reparto «por importes», en la proporción exacta de los importes de la versión, mayor residuo, cada extremo por separado (FR-061; E6d) |
| «Tu parte» (Yo) | Gastos compartidos previstos por el reparto de su versión (`splitAmount`) y cuotas de créditos de Nosotros por responsabilidad (`creditShares`); patrimonio y deudas de Nosotros por participación (`netWorthShares`, `creditShares`), aparte |
| Avisos | Primer mes con saldo bajo y alto < 0; mes del objetivo de cada meta; saldo pendiente de cada crédito al final; meses con más de un gasto único; apartado > saldo bajo |
| Diferencia frente a la base | Por línea y extremo, al final del horizonte |

## Lecturas

**Una lectura nueva, `projection_inputs(contexto, horizonte, escenarios)`**, `stable security
invoker`, que **compone en una sola sentencia**, con una sola instantánea y un
único `today` (como ADR-021 y `cash_flow_month`, F188-01):

- las instancias de `recurring_occurrences_between` del contexto
  (y, en Yo, las de Nosotros para «tu parte»), con su estado (las ya resueltas
  también viajan: D1 las necesita para no repetir la cuota del mes), **desde el día 1 del mes en curso
  hasta el cierre del horizonte efectivo** (lo pedido o, sin pedirlo, el de los
  supuestos vigentes; 12 sin declaración; recortado al del escenario elegido más
  corto; se resuelve en la misma sentencia; F197-01), en una sola llamada acotada, con los datos de su **versión
  exacta** por `rule_id + version_no`; y, para el resumen después del horizonte,
  las de cada regla con fecha final o número de cuotas, **por regla**
  (`p_rule_id`, `p_to` igual a su última instancia), nunca de reglas abiertas
  (FR-023; como C-15 de la 011);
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
crédito–recurrencia igual en las dos fuentes), relee una vez lo que falta y, si
no casa, devuelve un error claro; nunca mezcla versiones ni devuelve cifras
parciales. **Un ajuste cuyo elemento no está en las entradas no es un error de
coherencia**: queda «sin efecto» (FR-066), sin releer y sin decir por qué falta. El mismo error para un contexto o un
escenario ajeno que para uno inexistente. En Nosotros, la respuesta es idéntica
byte a byte con y sin lo privado de cada uno (E9).

`hasta` es como máximo el último día del mes en curso + 60 (C-5); la expansión
de recurrencias es acotada (R4 del Plan).

## Escrituras

| Función (trabajo) | Qué hace | Concurrencia |
| --- | --- | --- |
| `projection_declare_base_assumptions` | Inserta los supuestos de la base | Declaración vigente vista, bajo `pg_advisory_xact_lock` por contexto |
| `projection_set_asset_mark` | Crea, cambia o quita (nulo) la marca de una regla | Versión esperada; `FOR UPDATE` |
| `projection_save_scenario` | Crea o reemplaza un escenario con su lista de ajustes, validando la matriz, los topes, el crédito supuesto, los ajustes sobre lo mismo y, en los ajustes nuevos o cambiados, el contexto de la referencia y las fechas | Versión esperada del escenario; tope de 10 bajo `pg_advisory_xact_lock` al crear |
| `projection_delete_scenario` | Borra un escenario y sus ajustes | Versión esperada |

Orden en cada escritura: idempotencia, bloqueo y versión, validación, escritura,
auditoría. Ninguna escribe en tablas de otras specs (FR-001). Con un id ajeno,
el mismo error que con uno inexistente; una llamada directa inválida se rechaza
sin escribir ni auditar.
