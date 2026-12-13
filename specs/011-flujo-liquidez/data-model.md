# Data Model: 011 · Flujo y liquidez

**Fuente:** ADR-024 (Aceptado el 12 de diciembre de 2026) y la spec, sobre las opciones (a) de Clarify, elegidas el 12 de diciembre de 2026 (decisión 40). Los
nombres son los del Plan; el PR A los puede ajustar solo si una restricción del
esquema existente lo obliga, y lo dice en su descripción. **Todos los importes
son ficticios.**

**Lo esencial de esta spec no se guarda.** El flujo de un mes, los grupos de
disponibilidad y la cobertura se calculan al leer, en el dominio, con las
lecturas que ya existen. Con Clarify (40.9 y 40.10) hay **dos tablas nuevas**, pequeñas,
en `juntia_data`, controladas (ADR-013): el vínculo de una meta con una cuenta
(C-9) y el gasto esencial declarado (C-10). **Ninguna tabla existente gana
columnas**, ninguna función existente se redefine y ninguna escritura de esta
spec toca las tablas de movimientos, metas, recurrencias, distribución, créditos
ni patrimonio.

## `juntia_data.goal_account_links` (C-9; FR-050 a FR-053)

Una meta vinculada a la cuenta donde está su dinero. Tabla aparte para no añadir
columnas a `savings_goals` ni a `net_worth_items`.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `goal_id` | `uuid` PK, FK a `savings_goals` | una meta, a lo sumo una cuenta (PK) |
| `item_id` | `uuid` FK a `net_worth_items`, **nulo** | elemento de clase `account`; nulo = sin vínculo (desvinculada) |
| `version` | `integer` | `> 0`; sube con cada cambio de cuenta |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | como `savings_goals` |

- Un trigger exige el **mismo contexto**: el mismo `owner_user_id` o el mismo
  `group_id` en la meta y en el elemento (FR-051), y que el elemento sea de clase
  `account`.
- Una cuenta puede tener varias metas.
- **La fila nunca se borra** (salvo el borrado de cuenta). Cambiar la cuenta de
  una meta actualiza la fila con su versión esperada y sube la versión;
  **desvincular** deja `item_id` en nulo y **también sube la versión**, para que
  un vínculo nuevo hecho con la versión vieja se rechace. Las dos escrituras
  quedan en la auditoría. No es dinero.
- **Concurrencia (M5; F181-01 y F181-02 de la 010):** cada escritura bloquea
  primero la fila de la meta en `savings_goals` (`SELECT … FOR UPDATE`) y solo
  después valida el contexto, la cuenta y la versión; así, dos escrituras sobre la
  misma meta se serializan aunque todavía no exista fila de vínculo. Con la
  **versión esperada nula** («no había vínculo»): si no existe fila, se inserta
  con versión 1; si ya existe una fila (con o sin cuenta), se **rechaza sin
  escribir** con el error de conflicto, y la interfaz muestra el vínculo vigente.
  Con una versión esperada que ya no es la vigente, el mismo rechazo.
- **Ids ajenos:** una meta o una cuenta de otra persona, o de una pareja a la que
  no pertenece quien escribe, da **el mismo error** que un id inexistente (T007),
  antes de revelar nada de la fila.
- Una meta lograda o archivada conserva su vínculo (se marca al leer); una cuenta
  archivada conserva sus vínculos, que dejan de mostrarse.

Índice: `(item_id)` para «apartado para metas» de cada cuenta.

## `juntia_data.essential_expense_declarations` (C-10; FR-061, FR-064)

El gasto esencial mensual declarado de un contexto, con su historia. **Solo
inserción**, como las fotos de la 010: declarar otro importe es una fila nueva;
rige la más reciente por `declared_on`, luego por `created_at` y luego por `id` (el mayor).

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `owner_user_id` / `group_id` | `uuid` | exactamente uno no nulo (Yo XOR Nosotros) |
| `amount_minor` | `bigint` | `> 0`, múltiplo de 100, ≤ 99.999.999.900 (el tope de un gasto) |
| `declared_on` | `date` | la fecha de la declaración en `America/Bogota`; no futura |
| `author_user_id` | `uuid` | quien la escribe; en Nosotros, cualquiera de los dos (FR-074) |
| `created_at` | `timestamptz` | `clock_timestamp()`; desempata dos del mismo día (y, si coincide, `id`) |

- Un `UPDATE` no está permitido; un `DELETE` solo lo hace el borrado de cuenta
  (trigger, como `credit_events` y `net_worth_snapshots`).
- **Bloqueo (M5):** antes de comparar con la declaración vigente, la escritura
  toma `pg_advisory_xact_lock` con una clave derivada del contexto (el
  `owner_user_id` en Yo, el `group_id` en Nosotros, con un prefijo propio de esta
  tabla). No hay fila de contexto que bloquear con `FOR UPDATE` cuando todavía no
  existe ninguna declaración, y el bloqueo consultivo cubre también ese caso.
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
quien lee. **Límites de mes:** del día 1 al último día del mes en
`America/Bogota`, sobre `transaction_date` (movimientos), `entry_date` (aportes y
retiros de metas) y `effective_date` (eventos de crédito). **En el mes en curso,
lo real va hasta hoy, incluido**; un movimiento con fecha posterior se lista
aparte y no suma (FR-011).

| Cifra | Regla | Caso |
| --- | --- | --- |
| Entró (real) de un mes, Yo | Σ ingresos de la persona con fecha en el mes (hasta hoy en el mes en curso), activos | F1, F5 |
| Salió (real) de un mes, Yo | Σ **gastos** privados de la persona en el mes (hasta hoy en el mes en curso), activos; **sin abonos** | F1, F1b, F5 |
| Salió (real) de un mes, Nosotros | Σ gastos de la pareja en el mes, activos (`group_total` del mes); sin abonos | F2 |
| Abonos a créditos (real) | Σ eventos de abono no anulados de los créditos del contexto, también de los ya pagados o archivados, con `effective_date` en el mes; **fila propia**, fuera de «salió» | F1b, F3 |
| Diferencia (real), Yo | entró − **gastos** (salió), solo si los dos tienen algo registrado; con su signo descrito en palabras y el rótulo de alcance «en lo tuyo (sin tu parte de Nosotros)»; los abonos y lo apartado no la cambian | F1, F1b, F5 |
| Registrado con fecha futura | lista de **movimientos** (ingresos y gastos) del contexto con fecha posterior a hoy en el mes en curso (o en un mes futuro); **sin suma**. Los abonos y los aportes no pueden tener fecha futura (009 FR-031; JT208) | F1c |
| Apartado / retirado de metas | aportes (`contribution`) / retiros (`withdrawal`) del mes en las metas del contexto, **sin los anulados** (con un `void` que los anula) **ni los usos** (`usage`, parte de un gasto con meta) (Yo: privadas; Nosotros: compartidas) | F1 |
| Por confirmar · fijo | Σ importes `fixed` de las instancias de Recurrentes sin resolver del mes; **sin las cuotas de la tabla** | F1, F4 |
| Por confirmar · estimado | (Σ mínimos, Σ máximos) de las instancias `range` sin resolver del mes | F1, F4 |
| Cuotas según la tabla del crédito | Σ de `payment + insurance` de las filas de `creditSchedule` (el total del motor, sin sumar otro seguro) que vencen hoy o después, en el mes, de los créditos **activos** del contexto **sin recurrencia vinculada** (un crédito pagado o archivado no aporta); **línea propia**, sin total combinado con las instancias | F3, F4 |
| Aviso de posible doble registro | por cada cuota de la tabla: existe en el contexto una recurrencia de gasto activa, **no vinculada** a ningún crédito, con el mismo importe y el mismo día del mes; solo un aviso, sin cifra | F3b |
| Condicionales y desconocidos | lista, sin suma; la condición, de la versión exacta | F1 |
| Aportes programados | Σ instancias de aporte programado sin resolver del mes (solo Yo; las de metas compartidas, en «tu parte») | F1, F4 |
| Lo que falta de un compromiso con fin | por cada recurrencia de gasto con fecha final o número de cuotas, **no vinculada a un crédito** y de frecuencia distinta de `once`: las instancias sin resolver desde el mes en curso hasta la última, con el importe de su versión, en forma b2, rotulada «desde este mes»; su número y la fecha de la última; las sin resolver de meses pasados, en una lista aparte sin sumar; sin total entre compromisos | F11 |
| «Tu parte» real | Σ `transaction_allocations` de la persona en los gastos compartidos del mes | F2 |
| «Tu parte» prevista de Recurrentes | reparto de cada instancia compartida sin resolver **según su versión exacta** (`rule_id + version_no`: `split_mode`, porcentajes o partes, que trae `cash_flow_month`; la fijada, si la tiene), extremo por extremo; mayor residuo con `splitAmount` (`src/domain/allocations/`) | F2, F4, F11b |
| «Tu parte» de las cuotas de la tabla | cada cuota de la tabla de un crédito de Nosotros repartida según la responsabilidad acordada del crédito, con `creditShares` (009) | F3 |
| Grupo de disponibilidad | Σ fotos vigentes de las cuentas activas con foto del grupo; fecha más antigua; recuento de desactualizadas | F6 |
| «Tu parte» de un grupo | Σ `netWorthShares(saldo, participación)` de la persona en las cuentas de Nosotros del grupo | F6b |
| Apartado para metas de una cuenta | Σ `goal_balance` de sus metas vinculadas (con `item_id` no nulo) | F7 |
| Cobertura teórica | `⌊10 × Σ goal_balance(metas emergency activas) ÷ gasto esencial vigente⌋`, en décimas de mes | F8 |
| Desactualizado | días desde la fecha > umbral (saldos: los de la 010; gasto esencial: 90) | F10 |

**Nada de esta tabla** devuelve una cifra que combine una fila de lo real con una
de lo previsto, ni un saldo con lo previsto, ni lo propio con «tu parte», ni las
cuotas de la tabla con las instancias de Recurrentes, ni un abono con los gastos
(SC-004).

## Lecturas

Con Clarify (decisión 40), el PR A añade **una sola lectura nueva**, de solo
lectura, `public.cash_flow_month(p_context, p_month)`, que **compone dentro de
la misma sentencia** las lecturas que ya existen, **sin redefinir sus
contratos**. Las tres son funciones SQL `stable security invoker`: llamadas
dentro de una sentencia, ven su misma instantánea.

| Fuente, llamada dentro de la sentencia | Qué aporta |
| --- | --- |
| `public.recurring_occurrences_between(p_from, p_to, p_context, p_rule_id)` (007) | las instancias del mes, con la proyección autorizada de ADR-016 §7.6, cada una con su `rule_id` y su `version_no` |
| `juntia_data.recurring_rule_versions`, unida por **`rule_id + version_no`**, bajo la misma RLS | los datos de la **versión exacta** de cada instancia: pagador, reparto (`split_mode`, porcentajes o partes) y texto de la condición. Para una instancia con valores fijados (ADR-016 §2) es la versión fijada, no la última (F2b) |
| `public.credits_screen(p_context)` (009) | los créditos del contexto con sus términos, sus eventos, su estado y su vínculo con una recurrencia (`recurring_rule_id`), para elegir la fuente de cada cuota y calcular `creditSchedule` y `creditShares` en el dominio |
| `public.net_worth_screen(p_context)` (010) | las cuentas con su disponibilidad, su vencimiento, su foto vigente y su participación |
| las tablas de esta spec y de Metas, bajo su RLS | los vínculos meta–cuenta visibles, los movimientos del ledger de las metas del contexto (el dominio calcula `goal_balance` con `src/domain/goals/`) y el gasto esencial vigente |

Además devuelve:

- los movimientos reales del mes del contexto (ingresos y gastos privados de
  quien lee, en Yo; gastos de la pareja con la parte de quien lee, en Nosotros),
  con el vínculo de cada movimiento a la instancia de Recurrentes que lo creó, si
  lo hay, para «cuota n de N» en lo real (FR-018);
- los abonos del mes (eventos de abono no anulados, también de créditos ya
  pagados o archivados) y los aportes y retiros del mes, sin anulados ni usos;
- los movimientos con fecha posterior a hoy, marcados aparte (FR-011).

**Un único `today`** (la fecha de Bogotá calculada una vez) sirve a toda la
sentencia, como ADR-021. Devuelve filas por tipo, **nunca** combinadas con lo
previsto. Un contexto ajeno da **el mismo error** que uno que no existe (FR-070).
Los contratos de la 007, la 009 y la 010 **no cambian**.

**Lo que falta de un compromiso con fin (C-15).** Se lee **por regla**
(`p_rule_id`), solo para las reglas de gasto con número de cuotas o fecha final,
no vinculadas a un crédito y no `once`, también dentro de la sentencia: con
`p_to` igual a la fecha final de la regla si la tiene; con número de cuotas, sin
tope de fecha pero **siempre con `p_rule_id`**, porque la proyección se detiene
en la posición N. **Nunca** con `p_to = infinity` sin `p_rule_id` (R4). La
última cuota y su fecha son **la última instancia que devuelve la proyección**,
con sus versiones, pausas, omisiones y fin a mano: Flujo no la calcula por su
cuenta.

**La exportación (precisión del 13 de diciembre de 2026, PR A).** Una segunda
lectura, `public.cash_flow_export()` (`stable security invoker`, solo
`authenticated`), devuelve la historia completa que FR-096 necesita: los
vínculos meta–cuenta, incluidos los quitados, y todas las declaraciones del gasto
esencial, con lo propio y lo de Nosotros, nunca lo privado del otro, y las personas como
me/partner. `cash_flow_month` solo trae la vigente. La declaran ADR-024 §10 y la
nota de ADR-013.

**Lo descriptivo de la lectura (F191-01, revisión del PR A, 13 de diciembre de
2026).** `cash_flow_month` trae, además de las cifras, lo descriptivo que
muestran los comps aprobados (decisión 42), de columnas que ya existen, en la
misma sentencia y con su RLS:

- de cada movimiento, también si su fecha es futura: el concepto
  (`description`; sin él, la categoría), la categoría y, en un gasto de la pareja,
  quién pagó y el reparto guardado;
- de cada versión: la categoría, la frecuencia de la regla (unidad e intervalo)
  y el día;
- de cada meta: su nombre, con su estado;
- de la declaración vigente del gasto esencial: su autor (FR-061, FR-074).

El autor de cada foto de una cuenta ya venía en `net_worth_screen`; el
adaptador lo conserva. Las personas viajan como me/partner. Nada de esto es una
cifra ni entra en un cálculo: el dominio financiero no lo usa.

### Política de coherencia (F188-01)

Hay datos que dependen unos de otros: cada instancia y el reparto de su versión;
cada vínculo meta–cuenta y el saldo de su meta; la fuente de cada cuota y el
vínculo entre el crédito y su recurrencia.

1. **Primera opción, la que se implementa:** todo lo que una cifra de Flujo
   combina sale de **la misma sentencia** de `cash_flow_month`, como dice la
   tabla de arriba. Ninguna cifra mezcla datos de dos instantáneas.
2. **Si alguna parte no pudiera componerse en la sentencia** (el PR A lo dice en
   su descripción, con su motivo), el servidor **comprueba la coherencia antes de
   calcular**: cada instancia tiene su `(rule_id, version_no)` entre las
   versiones devueltas; cada crédito sin recurrencia vinculada sigue sin ella en
   la lectura de Recurrentes (y al revés); cada vínculo meta–cuenta tiene su meta
   y su ledger. Si algo falta o no casa, **relee una vez**, acotado a lo que
   falta (las versiones de esas reglas, o esa regla); si sigue sin casar, la
   sección muestra **un estado de error claro**, con «Reintentar».
3. **Nunca** se sustituye en silencio una versión por otra (por ejemplo, la
   última en vez de la fijada) ni se muestran cifras parciales.
4. Sin Realtime ni transacciones distribuidas: una lectura es una foto
   coherente; el cambio siguiente se ve en la siguiente carga.

La integración lo prueba (T012): una **edición real de una recurrencia** entre
dos lecturas, y la instancia conserva el importe y el reparto de su versión.

## Escrituras

Todas `security definer`, propiedad de `juntia_writer`, sin `BYPASSRLS` ni
`service_role`, con idempotencia resuelta **antes** de cualquier validación y
auditoría de solo inserción (ADR-013; ADR-024 §6):

| Función | Versión esperada | Qué hace |
| --- | --- | --- |
| `link_goal_to_account` | la del vínculo, si existe | crea o cambia el vínculo de una meta con una cuenta del mismo contexto |
| `unlink_goal_from_account` | la del vínculo | deja `item_id` en nulo y sube la versión; nunca borra la fila |
| `declare_essential_expense` | el identificador de la declaración vigente vista (o ninguna) | inserta una declaración nueva, también «sin cambio» |
