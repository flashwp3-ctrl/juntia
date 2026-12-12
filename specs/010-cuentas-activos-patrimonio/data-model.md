# Data Model: 010 · Cuentas, activos y patrimonio

**Fuente:** ADR-023 (Aceptado el 12 de diciembre de 2026) y la spec, con Clarify (C-1 a C-15 en (a);
decisión 37 del maestro). Los
nombres son los del Plan; el PR A los puede ajustar solo si una restricción del
esquema existente lo obliga, y lo dice en su descripción. **Todos los importes
son ficticios.**

**Cuatro tablas nuevas** en `juntia_data`, controladas (ADR-013). **Ninguna tabla
existente gana columnas**, ninguna función existente se redefine y ninguna
escritura de esta spec toca las tablas de créditos (ADR-022 no cambia).

## `juntia_data.net_worth_items`

Un elemento del patrimonio: cuenta o producto, bien u otra deuda. Patrón de
`savings_goals` y `credits`: dueño XOR pareja, versión, estados con su marca de
tiempo.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `owner_user_id` / `group_id` | `uuid` | exactamente uno no nulo (C-4; FR-050) |
| `item_class` | `text` | `'account'`, `'asset'` o `'liability'` (C-2, C-3) |
| `item_type` | `text` | lista cerrada por clase (abajo); un trigger comprueba que el tipo es de su clase |
| `name` | `text` | `btrim`, 1 a 60 caracteres |
| `note` | `text` nulo | 0 a 280 caracteres |
| `legal_holder` | `text` nulo | 0 a 120 caracteres; informativo (FR-011) |
| `currency` | `text` | `'COP'` |
| `availability` | `text` nulo | solo en `account`: `'on_demand'`, `'term'` o `'restricted'` (C-12); por defecto solo en los tipos de la tabla de abajo; nulo es «sin indicar». No interviene en el umbral de desactualización |
| `maturity_date` | `date` nulo | solo con `availability = 'term'` |
| `final_price_minor` | `bigint` nulo | solo en `asset` de tipo `off_plan`: el precio del inmueble terminado, informativo, nunca suma (C-8); `> 0`, múltiplo de 100 |
| `acquisition_minor` | `bigint` nulo | solo en `asset`: valor de compra, informativo (C-8); `> 0`, múltiplo de 100 |
| `status` | `text` | `'active'` o `'archived'`, con `archived_at` coherente |
| `version` | `integer` | `> 0`; sube con cada escritura sobre el elemento (no con las fotos) |
| `created_by`, `created_at`, `updated_by`, `updated_at` | | como `savings_goals` |

**Tipos por clase** (decisión 37.2; nombres de trabajo). La disponibilidad por
defecto es solo la que da la decisión 37.12, y siempre es editable:

| Clase | Tipos | Disponibilidad por defecto (37.12) |
| --- | --- | --- |
| `account` | `savings`, `checking`, `cash` | `on_demand` |
| `account` | `cdt` | `term` (pide `maturity_date`) |
| `account` | `investment_fund`, `stocks` | **ninguna**: nulo («sin indicar») hasta que la persona elija |
| `account` | `voluntary_pension`, `other_account` | `restricted` |
| `asset` | `home`, `investment_property`, `off_plan`, `vehicle`, `other_asset` | — |
| `liability` | `credit_card`, `informal_debt`, `other_liability` | — |

**Umbral de desactualización por tipo** (decisión 37.13; spec, FR-040). Depende
**solo** de `item_type`, nunca de `availability`. Vive en el dominio
(`src/domain/net-worth/staleness`), no en la base (ADR-023 §7):

| `item_type` | Umbral (días) |
| --- | ---: |
| `savings`, `checking`, `cash` | 30 |
| `cdt`, `investment_fund`, `stocks`, `voluntary_pension`, `other_account` | 90 |
| `credit_card`, `informal_debt`, `other_liability` (toda `liability`) | 30 |
| `home`, `investment_property`, `off_plan`, `vehicle`, `other_asset` (todo `asset`) | 365 |

Índices: `(owner_user_id, id)` y `(group_id, id)`.

## `juntia_data.net_worth_snapshots`

Las fotos: el saldo o el valor declarado a una fecha. **Solo inserción** (ADR-023
§2); corregir es anular.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `item_id` | `uuid` FK | `on delete restrict`; el borrado de cuenta lo resuelve `scope.sql` |
| `as_of_date` | `date` | no futura en `America/Bogota` (FR-021) |
| `amount_minor` | `bigint` | `≥ 0`, múltiplo de 100, ≤ 99.999.999.999.900 (FR-023): mil veces el tope de un gasto o de un crédito, porque un bien puede valer más de $1.000 millones. Por eso el reparto de la participación no usa `splitAmount` ni `creditShares`, que lanzan un error por encima de $999.999.999 (R5; P5b) |
| `author_user_id` | `uuid` | quien la registra; visible en Nosotros (FR-052) |
| `confirms_snapshot_id` | `uuid` nulo, FK a esta tabla | solo en una foto «sin cambio» de «Revisar saldos»: la foto vigente que confirma; debe ser del mismo elemento y tener el mismo importe (Plan, R3) |
| `voided_at`, `voided_by` | nulos | la anulación; la foto sigue en la tabla (ADR-007) |
| `created_at` | `timestamptz` | `clock_timestamp()`; desempata dos fotos del mismo día (FR-021) |

Un `UPDATE` solo puede pasar `voided_at` y `voided_by` de nulo a no nulo; un
`DELETE` solo lo hace el borrado de cuenta (trigger, como `credit_events`).
Índice: `(item_id, as_of_date desc, created_at desc, id desc)` para la foto vigente; el `id` desempata de forma determinista si coinciden fecha y `created_at` (FR-021).

## `juntia_data.net_worth_item_shares`

Participación de un elemento de Nosotros (C-4; FR-051). Una fila por integrante
activo, porcentajes enteros de 0 a 100 que suman 100; se crea 50/50 con el
elemento y solo cambia con `set_net_worth_item_shares` (versión y aviso de
conflicto). Mismo patrón que `credit_shares`.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `item_id` | `uuid` FK | elemento de Nosotros |
| `user_id` | `uuid` | integrante activo del grupo del elemento |
| `percent` | `smallint` | 0 a 100; la suma por elemento es 100 (trigger diferido) |

PK `(item_id, user_id)`.

## `juntia_data.net_worth_credit_links`

Vínculo de un bien con un crédito de la 009 (C-7; FR-033). Tabla aparte para no
añadir columnas a `credits`.

| Columna | Tipo | Regla |
| --- | --- | --- |
| `credit_id` | `uuid` PK, FK a `credits` | `on delete cascade` no aplica (los créditos no se borran); el borrado de cuenta lo resuelve `scope.sql` |
| `item_id` | `uuid` FK | elemento de clase `asset` |
| `created_by`, `created_at` | | |

Un crédito, a lo sumo un bien (PK); un bien, varios créditos. Un trigger exige el
**mismo contexto**: mismo `owner_user_id` o mismo `group_id` (FR-081). Desvincular
borra la fila (auditado); no es dinero.

**El vínculo no revela nada** (FR-080). `link_credit_to_item` busca el crédito
**con la visibilidad de quien escribe**: un `credit_id` que existe pero es
privado de la otra persona (o de un tercero) da **exactamente el mismo error**,
con el mismo código y el mismo texto, que un `credit_id` que no existe, sin
escribir ni auditar. El rechazo por contexto distinto (FR-081) solo puede darse
con un crédito que quien escribe ya puede leer (uno de Nosotros frente a un bien
de Yo, o al revés). Lo prueban T006 y P9.

## Cifras derivadas (no se guardan)

Las calcula el dominio al leer (`src/domain/net-worth/`), con las fotos y los
créditos visibles.

**Unidad: pesos enteros en `bigint`** (spec, FR-071), como el dominio de
créditos. Conversiones, **solo en la frontera** `src/lib/db/net-worth.ts`:

| Dato | En la base y el transporte | En el dominio | Conversión |
| --- | --- | --- | --- |
| Foto (`amount_minor`, `final_price_minor`, `acquisition_minor`) | unidades menores, como texto | pesos | ÷ 100 al leer (exacto: múltiplos de 100); × 100 al escribir |
| Saldo de un crédito | `credits_screen` da los términos y eventos en unidades menores | `creditBalanceAt` da pesos | la de la 009 (`src/lib/db/credits.ts`), sin cambios |
| Parte de un crédito | — | `creditShares` da pesos | ninguna |
| Cifra en pantalla | — | pesos | `formatMoney` con pesos × 100, en la interfaz |

«Activos» y «deudas» son nombres **internos** (FR-087).

| Cifra | Regla | Caso |
| --- | --- | --- |
| Foto vigente de un elemento | la no anulada con la `as_of_date` mayor; empate por `created_at` mayor y, si persiste, por `id` mayor | P2 |
| Activos de un contexto | Σ fotos vigentes de `account` y `asset` activos con alguna foto; `null` («ninguno») si no hay ninguna | P1, P4 |
| Deudas de un contexto | Σ `creditBalanceAt(hoy)` de los créditos del contexto con estado `active` (uno `paid` o `archived` se excluye por su estado, FR-030) + Σ fotos vigentes de `liability` activas; `null` («ninguna») si no hay ninguna deuda vigente, aunque haya créditos pagados o archivados (FR-073) | P1, P3, P4, P4b |
| Patrimonio neto | activos − deudas, con `null` como 0 solo en la resta; `null` (estado vacío) si los dos son `null` | P1–P5 |
| Parte de una persona en un **elemento** de Nosotros | `netWorthShares(valor, participación)` de `src/domain/net-worth/shares`: mayor residuo y desempate de ADR-002 (nota 20.8), **sin tope** (R5) | P5, P5b |
| Parte de una persona en un **crédito** de Nosotros | `creditShares(saldo, responsabilidad)` de la 009, sin cambios: un crédito nunca supera $999.999.999 | P5 |
| «Tu parte de lo de Nosotros» | Σ partes de la persona en elementos y créditos de Nosotros | P5, P6 |
| Valor menos lo que se debe (bien vinculado) | foto vigente del bien − Σ saldos de sus créditos vinculados | P4 |
| Desactualizado | días desde `as_of_date` > umbral del tipo (tabla de arriba) | P10 |
| Avisos al crear una otra deuda | `netWorthWarnings` de `src/domain/net-worth/warnings` (R10): nombre igual al de un crédito del mismo contexto (FR-031) o inmueble sobre planos activo en el contexto (FR-036) | P8b, P9 |

## Lecturas

- `public.net_worth_screen(p_context)`: los elementos visibles del contexto con
  su foto vigente, su participación (Nosotros) y sus vínculos; en Yo, además, los
  elementos de Nosotros con su participación, para «tu parte». Los créditos **no**
  se duplican aquí: la pantalla los lee con `public.credits_screen`, que ya
  devuelve en Yo los propios y los de Nosotros con su responsabilidad (009).
- `public.net_worth_item_detail(p_item_id)`: un elemento con todas sus fotos
  (también las anuladas, para el historial) y sus créditos vinculados visibles.
  Uno ajeno da **el mismo error** que uno que no existe (FR-080).

## Escrituras

Todas `security definer`, propiedad de `juntia_writer`, sin `BYPASSRLS` ni
`service_role`, con idempotencia resuelta **antes** de cualquier validación y
auditoría de solo inserción (ADR-013; ADR-023 §4):

| Función | Versión esperada | Qué hace |
| --- | --- | --- |
| `create_net_worth_item` | — | crea el elemento, 50/50 si es de Nosotros, y su primera foto opcional |
| `update_net_worth_item` | sí | nombre, tipo dentro de la clase, nota, titular, disponibilidad, vencimiento, valores informativos |
| `archive_net_worth_item` | sí | archiva |
| `set_net_worth_item_shares` | sí | participación (Nosotros) |
| `record_net_worth_snapshots` | no (bloquea las filas de los elementos, sin subir la versión) | una o varias fotos de una vez («Revisar saldos», FR-025), todas o ninguna; cada «sin cambio» comprueba, dentro de la transacción, que su `confirms_snapshot_id` sigue siendo la foto vigente, y si no, rechaza el lote sin escribir (R3) |
| `void_net_worth_snapshot` | no | anula una foto |
| `link_credit_to_item` / `unlink_credit_from_item` | sí, la del elemento | vínculo de mismo contexto |
