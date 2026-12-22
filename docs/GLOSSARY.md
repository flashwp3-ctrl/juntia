# GLOSSARY.md — Vocabulario del dominio · Juntia

El puente entre cómo se habla del producto (español), cómo se escribe en el
código (inglés, salvo las cinco métricas de DEC-G04) y qué lee la persona en la
pantalla (español es-CO).

**Cada identificador de esta tabla sale de un documento aprobado.** La columna
**Fuente** dice de cuál. Donde no existía ninguno, el identificador va marcado
**[propuesta]** y lo aprueba la especificación que primero lo necesite.

La columna **Precisión** recoge las distinciones que el producto no puede
perder, tomadas de `docs/design/BRAND_FOUNDATION.md` §4 («Así sí / Así no») y de
las reglas de negocio de `docs/design/HANDOFF_CLAUDE_CODE.md`. **No son estilo:
son el motivo de que el término exista.**

Reglas de nombres e idioma: `docs/CONVENTIONS.md`.

---

## 1. Contextos, personas y pareja

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Contexto personal | `owner_user_id` · literal `'private'` **[propuesta]** | §7.3 «Scope privado **XOR** grupo»; DEC-G01. El eje está decidido; **el literal no** | «Yo» | Los movimientos privados **nunca** se renderizan en el contexto Nosotros, ni en totales ni en búsquedas (handoff, reglas de UI). |
| Contexto compartido | `group_id` · literal `'group'` **[propuesta]** | §7.3; DEC-G01. El eje está decidido; **el literal no** | «Nosotros» | Un grupo nunca ve movimientos privados, aunque sean de las mismas personas (§5.5). |
| Tipo de contexto | `scope: 'private' \| 'group'` **[propuesta]** | §7.3 y DEC-G01 definen el eje privado **XOR** grupo; **no congelan ni el nombre del tipo ni sus literales** | — | **Propuesta completa: nombre del tipo y valores.** La semántica no se discute; el nivel de autoridad del nombre sí. Mientras no se apruebe, `'private'` y `'group'` son marcadores de lectura, no identificadores vigentes. |
| Grupo | `groups` | §7.3 | — | `couple` admite **máximo dos** integrantes activos; `group` N es P1 (§5.5, §15.5). |
| Pareja | `groups` con tipo `couple` | §5.5, §7.3 | «Pareja» · `CoupleStatus` | Exactamente dos en P0. El dominio se modela para N, la UI no lo habilita (§15.5). |
| Integrante | `group_members` | §7.3 | «Integrante» | La membresía es la autoridad, no una lista enviada por el cliente (§7.3). |
| Propietaria del grupo | rol `owner` | §5.5 | — | Solo `owner` administra invitaciones, roles y cierre en P0. |
| Integrante sin rol de administración | rol `member` | §5.5 | — | Registra y consulta según permisos. |
| Invitación | `group_invitations` | §7.3 | «Invitación» · badges PENDIENTE / NO VÁLIDA | 7 días, **un solo uso**, token guardado como hash, una activa por pareja, asociada a un correo verificado (§15.5). |
| Perfil | `profiles` | §7.3 | «Mi cuenta» · `ProfileHeader` | Nombre visible editable; correo visible y **no** editable; avatar con inicial, sin foto (§15.5). |
| Resumen histórico de exintegrante | `member_history_snapshots` | §7.3, ADR-003 | — | Propiedad del exintegrante; **sin datos de terceros**. No da acceso a los registros activos del grupo. |
| Rol de lectura de membresía | `juntia_membership` | ADR-013 §5.1, nota; 003 data-model §1 | — | Sin LOGIN, BYPASSRLS, escritura ni herencia por los roles de la app; dueño de las cuatro auxiliares booleanas. |
| Pareja provisional | `provisional` | 003 FR-010 | «PENDIENTE» | Solo la propietaria; nunca admite dinero compartido. |
| Pareja activa | `active` | 003 FR-010 | «ACTIVA» | Dos integrantes, sin salida en P0. Solo una aceptación válida la activa. |
| Pareja descartada | `discarded` | 003 FR-010a | «Sin pareja» | Final; anular la invitación libera a la propietaria atómicamente. |
| Orden de ingreso | `join_order` | ADR-002, nota 20.8; 003 data-model §2.2 | — | Decide color y desempate; 1 propietaria, 2 integrante. |
| Estado de escritura | `write_status` | 003 contracts/database.md | «Comprobar estado» | Solo actor, acción y clave propios; lee sin repetir ninguna escritura. |

---

## 2. Movimientos

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Movimiento | `transactions` | §7.3 | — | Privado **XOR** de grupo. Nunca se borra: se anula con auditoría (§5.4). |
| Gasto | tipo `expense` | §7.3 | «Gasto» · `ExpenseRow` variante gasto | En P0 puede ser privado o de grupo. Es lo único que consume presupuesto. |
| Ingreso | tipo `income` | §7.3 | «Ingreso» · `ExpenseRow` variante ingreso (+) | **Privado únicamente** en P0. No cuenta como consumo (§5.3). |
| Liquidación | tipo `settlement` · métrica `settlement` | §5.1, §7.3 | **«Liquidado»**, nunca «Pagado» cuando no hubo transferencia verificada | **No es un gasto**: no suma al consumo ni a las categorías. Solo grupal, entre dos miembros, sin categoría presupuestal. Juntia **nunca crea una transferencia**; registra la liquidación declarada. |
| Pagador | `payer_user_id` | §7.3 | «pagó Tomás» | Aplica a gastos. En Mover a Pareja **el pagador original se mantiene** (handoff). Al anotar un gasto compartido, el pagador por defecto es **quien anota**; se puede cambiar a cualquier integrante activo (maestro §15.10, decisiones 20.6 y 23.3). |
| Origen y destino de una liquidación | `from_user_id` / `to_user_id` | §7.3 | «Tomás → Sara» | Aplica solo a liquidaciones. |
| Fecha del movimiento | `transaction_date` | §5.2 | «hoy», «12 oct» | Define el mes presupuestal. `created_at`/`updated_at` son auditoría, no periodo. |
| Anulación | estado `voided` | §5.4; spec 002, FR-013 y data-model §8 | — | Excluye el movimiento de los agregados **conservando** su rastro de auditoría. No es borrado. |
| Reclasificar privado → compartido | `reclassifyToShared()` | ADR-001; spec 003, plan PR A: nombre aprobado por este slice | «Mover a Pareja» | Una transacción **atómica e idempotente** anula el privado y crea el compartido. **Nunca hay dos gastos activos.** Deshacer solo inmediato y solo si el servidor confirma que no hay dependencias. No existe «mover a Yo» general en P0. |

---

## 3. Reparto, saldos y liquidación

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Reparto | `transaction_allocations` · `domain/allocations` | §7.2, §7.3 | «50/50» · «Porcentaje» · «Importe» | La suma de las partes es **exactamente** el importe del gasto. **Nunca se asume 50/50** (handoff). |
| Modo de reparto | `split_mode` | 003 data-model §3.1 | «50/50» · «Porcentaje» · «Importe» | `equal`, `percent`, `amount`; las partes guardadas son la verdad del dinero. |
| Liquidaciones registradas | `settlements` | 003 data-model §2.5; ADR-007, enmienda | «Liquidaciones» | Tabla propia; anular no edita ni borra el pago declarado y no altera el consumo. |
| Porcentaje personalizado | — (modo de reparto) | §15.5, handoff | «Porcentaje 55/45» | Es un reparto porcentual **configurable**; **no** significa proporcional a ingresos (handoff, §Terminología; BRAND §4). |
| Parte que le corresponde | parte de `transaction_allocations` | §5.1 «partes asignadas» | «le corresponde $1.500.000» | Es lo distinto de «pagó». Separarlos es la razón de ser de `SharedBalance`. |
| Total pagado | `gross_paid` | §5.1 | «pagó $186.500» | Refleja pagos, **no consumo**: no altera presupuesto. |
| Consumo personal | `personal_consumption` | §5.1 | — | Gastos privados propios **más** las partes que le corresponden en gastos de grupo. Sí altera presupuestos personales. |
| Total del grupo | `group_total` | §5.1 | — | Gastos activos del grupo y periodo. Nunca incorpora gastos privados (§5.3). |
| Flujo neto en el sistema | `net_cash_outflow` | §5.1 | — | Salidas por gastos + liquidaciones enviadas − recibidas. **Sin fingir saldo bancario.** |
| Saldo neto | `net_owed` · `computeBalance(expenses, settlements, members)` · `domain/balances` | §5.1, §7.2, handoff §Orden de implementación | «Le deben» · «Debe» · «Al día» · `SharedBalance` | Positivo = el grupo le debe a la persona. La suma de balances del grupo **da cero**. Las metas **no** alteran `net_owed` (§5.1, DEC-G06). |
| Sugerencia de liquidación | — | §15.5, handoff | «Tomás → Sara $186.500» | Determinista, deudor → acreedor, por el saldo pendiente real. **Nunca crea una transferencia.** |
| Por saldar | estado | `COMPONENT_SPECIFICATIONS.md` §Badge de estado | «POR SALDAR» (badge neutro punteado) | Se dice «Tomás le debe a Sara», **no** «Tomás está en deuda» (BRAND §4). |

---

## 4. Presupuesto y categorías

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Presupuesto | `budgets` · `domain/budgets` | §7.2, §7.3 | «Presupuesto» · `BudgetIndicator` | **Opcional siempre.** Ausencia ≠ cero: el frontend recibe `budget: null` o un estado tipado, nunca un `COALESCE` a 0 (DEC-R01). |
| Sin presupuesto | `budget === null` | §5.3, §7.3 | «Sin presupuesto · Crear presupuesto (opcional)» | **Nunca** «Presupuesto $0 · excedido» ni una barra vacía fingiendo límite (BRAND §4, DEC-R01). |
| Restante | `budget_remaining` | §5.2 | «Quedan $X» | **Existe solo si hay presupuesto activo.** Puede ser negativo y se dice «Se pasaron por X», no se oculta en cero. |
| Excedido | estado | `COMPONENT_SPECIFICATIONS.md` | «EXCEDIDO» · «CERCA DEL LÍMITE» (≥ 85%) | — |
| Categoría | `categories` | §7.3 | «Mercado», «Restaurantes»… · `CategoryIcon` | Catálogo canónico del sistema en P0; categorías propias son P1. Las no asignadas **sí** cuentan en el total del contexto (§5.2). Desde el 21 dic 2026 son doce de gasto (Mercado, Restaurantes, Domicilios, Hogar, Transporte, Salud, Ocio, Compras, Servicios, Oficina, Ropa y Otra, la última) más Ingresos; «Ocio» es el texto de la clave `entertainment` (spec 005, decisiones de los fundadores). **Domicilios** (`delivery`; Alejandro, 21 dic 2026: «sí, agrega Domicilios antes de T092»): **la comida lista pedida por app** (Rappi, Didi), para saber a fin de mes cuánto se va en domicilios en vez de cocinar. **El mercado pedido por app va en Mercado**, y **salir a comer sigue en Restaurantes**. La interfaz no explica la regla. |
| Asequibilidad | — | DEC-R17 | — | Juntia **nunca** dice «te alcanza», «puedes pagarlo» ni «es financieramente seguro». Un presupuesto holgado no demuestra tener el dinero. |

---

## 5. Metas

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Meta | `savings_goals` · `goal` · `domain/goals` | §7.2, §7.3, DEC-G01 | «Meta» · `GoalCard`, `GoalStack` | Propietario privado (`owner_user_id`) **XOR** grupo (`group_id`). **No** es cuenta bancaria, instrumento de inversión ni billetera custodiada (DEC-G01). |
| Monto objetivo | `target` | DEC-G05 | «$11.340.000» | Positivo. La fecha objetivo es **opcional**. |
| Estado de la meta | `active \| completed \| archived` | DEC-G01 | «Lo lograron» (completada) | Alcanzar el objetivo **no** implica que se haya comprado nada (DEC-G05). |
| Asiento del libro de la meta | `goal_ledger_entries` | §7.3 | — | Registro inmutable y auditado. **No** se inserta como gasto ficticio en `transactions` (§7.3). |
| Aporte a una meta (operación) | `goal_contribution` | §5.1, DEC-G02 | **«Registrar aporte»**, nunca «Depositar» ni «Invertir» (BRAND §4) | Es **destinación de dinero, no gasto de consumo**. No altera presupuesto, `net_owed` ni `group_total`. Un aporte **no es una transferencia**: «el dinero sigue donde lo tengan» (handoff). |
| Retiro de una meta (operación) | `goal_withdrawal` | §5.1, DEC-G02 | **«Retiro de la meta»**, con su motivo, nunca «Ingreso» (BRAND §4). Hasta el 12 de noviembre de 2026, «Retiro de meta · reasignación» (maestro §15.10, decisión 23.4) | Desasignación auditada de aportes **propios no consumidos**, con motivo. **No es ingreso ganado**: es reasignación, aunque la interfaz ya no lo diga en el rótulo. |
| Uso de fondos de una meta | `goal_usage` | §5.1, DEC-G02 | «Pagar con una meta» | Siempre vinculado a **un gasto real** (`transaction_id`). El gasto vinculado sí cuenta; el uso **no cuenta dos veces**. |
| Reparto del uso por aportante | `goal_usage_allocations` | §7.3, DEC-G04 | `FundingLedger`: «Fondos de la meta · de quién son» | La suma es **exactamente** el uso total. El uso se atribuye a **los aportantes cuyos fondos se consumen**, no automáticamente al 50/50 del gasto. |
| Confirmación de uso de fondos ajenos | `goal_usage_confirmations` | §7.3, DEC-G02, DEC-G06 | «PENDIENTE DE Tomás» · `ConfirmationBadge` | Sin confirmación **no se ejecuta**; no hay autorización implícita. **No vence.** Mientras está pendiente, esos fondos **no se descuentan ni cuentan como financiación**. Si se rechaza o cancela, **el gasto permanece** (§15.5). |
| Modo de financiación | `funding_mode` | DEC-G03, §7.3 | — | Dos valores, abajo. Ninguno permite inferir saldo bancario real ni liquidez. |
| Dinero apartado dentro de Juntia | `reserved` | DEC-G03 | **«Apartado en Juntia»**, nunca «Depositado en tu cuenta» (BRAND §4) | Asignación **virtual**, sin salida bancaria demostrada. |
| Transferencia declarada por la persona | `transferred_declared` | DEC-G03 | **«Transferencia declarada»**, nunca «Transferencia verificada» (BRAND §4) | Movimiento declarado **sin verificación externa**. P0 no concilia con bancos. |
| Saldo de la meta | `goal_balance` | DEC-G05 | «$8.340.000 de $11.340.000» | `Σ contributions − Σ withdrawals − Σ usages`, **siempre ≥ 0**. Una operación no puede forzarlo negativo. |
| Progreso | `progress` | DEC-G05 | «74%» · cinta de `GoalCard` | `goal_balance / target`. Si se supera, el excedente se muestra de forma neutra. |
| Ritmo y proyección | — | `COMPONENT_SPECIFICATIONS.md` §GoalCard | «Si siguen como en los últimos tres meses, llegan en abril» | **Siempre como estimación**, con patrón punteado. Nunca «Llegarán en abril» (BRAND §4, handoff). |

---

## 6. Las cinco métricas de DEC-G04

**Única excepción a la regla de inglés** (ver `docs/CONVENTIONS.md` §2): son los
nombres de un contrato financiero con fórmula aprobada y tabla de verificación.

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Gasto de consumo | `gasto_consumo` | §15.4, DEC-G04, handoff | «Gasto» | Compras y servicios reales: privados **más** la parte asignada según la vista. **No incluye aportes a metas.** |
| Aporte a metas (métrica del periodo) | `aporte_a_metas` | §15.4, DEC-G04, handoff | «Apartado para metas» · «Guardaron $900.000 para sus metas. Es ahorro, no gasto.» | **Agregado del periodo**, no un asiento (ver §8). En Nosotros es el total; en Yo solo los aportes propios. **No se suman entre vistas.** |
| Retiro de metas (métrica del periodo) | `retiro_de_metas` | §15.4, DEC-G04, handoff | «Retiros» | Dinero liberado en el periodo. **Reasignación, no ingreso.** |
| Gasto financiado con meta | `gasto_financiado_con_meta` | §15.4, DEC-G04, handoff | «Pagado con una meta» | Porción de un gasto real pagada con fondos ya asignados. **El gasto sigue contando en `gasto_consumo`**; esto solo lo identifica. |
| Destinado neto | `total_destinado_neto` | §15.4, DEC-G04, handoff | **«Destinado neto (para planificar)»** · `PlanningNote` | `gasto_consumo + aporte_a_metas − retiro_de_metas − gasto_financiado_con_meta`. **Métrica de planificación, no de consumo ni de liquidez.** **Nunca** se rotula «Total gastado» (BRAND §4, DEC-G04, §15.4), **nunca** es el número héroe, puede ser **negativa** y entonces se explica el signo: «Negativo: liberaron de metas más de lo que destinaron». Solo aparece como nota secundaria explicada, en Análisis. |

Los cálculos deben reproducir **fila por fila** la tabla de verificación de
siete casos de `docs/design/HANDOFF_CLAUDE_CODE.md` §DEC-G04.

---

## 7. Dinero, integridad y auditoría

| Término (español) | Identificador | Fuente | String de interfaz | Precisión |
| --- | --- | --- | --- | --- |
| Importe | `Money` · `domain/money` | §7.2 | `$186.500` | Entero de **unidades menores ISO 4217** (`bigint`), nunca `float`. Formato: `Intl.NumberFormat('es-CO', …)` con `maximumFractionDigits: 0` y `tabular-nums` (handoff). |
| Moneda | código ISO 4217 | §5.2 | «COP» | COP fija en P0. Una operación con moneda distinta **se rechaza**, no se convierte en silencio. |
| Clave de idempotencia | `idempotency_key` · `idempotency_records` | §5.4, §7.3, handoff | — | La genera el cliente por **intención de escritura**; el servidor impone unicidad por actor/acción/contexto. Evita duplicados por doble toque o reintento. |
| Atomicidad | — | §5.4, §7.3, §15.6.3 | — | Gasto + reparto, aporte, retiro y uso de meta con gasto enlazado se confirman o revierten **como una unidad**. Nunca queda un gasto sin reparto válido. |
| Auditoría | `audit_events` | §7.3, §5.4 | — | Actor, instante, valor anterior y nuevo. **Sin edición directa desde el cliente.** |
| Vista previa del cambio | `ChangePreview` | `COMPONENT_SPECIFICATIONS.md` | «antes → después» | Solo cifras visibles para quien mira; **nunca** movimientos privados del otro. |
| Limitación explicada | `LimitNote` | `COMPONENT_SPECIFICATIONS.md` | «Salir de la pareja», «Eliminar tu cuenta», «No se puede mover este gasto» | Lo que la app **no** hace se explica con texto, **no** se muestra como un control deshabilitado. |
| Privado | — | §5.5, §7.4, handoff | badge «PRIVADO» (candado) | Los gastos privados **jamás** son visibles para la otra persona, ni por agregados ni por actividad compartida. Una aportación privada tampoco (DEC-G06). |

---

## 8. `goal_contribution` vs. `aporte_a_metas` — resuelto

Conviven en los documentos y se parecen; **no son lo mismo** y confundirlos
produce exactamente el doble conteo que DEC-G04 existe para evitar.

| | `goal_contribution` | `aporte_a_metas` |
| --- | --- | --- |
| **Qué es** | Un **asiento individual**: una aportación concreta a una meta | Una **métrica agregada de un periodo y una vista** |
| **Dónde vive** | Fila de `goal_ledger_entries` (§7.3) | Resultado de una función pura del dominio (§15.4) |
| **Granularidad** | Un aporte, un actor, un instante, un `funding_mode` | Suma de las asignaciones del periodo |
| **Idioma** | Inglés, como el resto del esquema | Español, por la excepción DEC-G04 |
| **Fuente** | §5.1 lo define como «aporte registrado a una meta»; DEC-G02 lo nombra como la **operación** «aportar (`goal_contribution`)»; §7.3 lo ubica en `goal_ledger_entries` | DEC-G04 y §15.4 lo definen como «**nuevas asignaciones en el periodo**», en paralelo a las otras cuatro métricas |

**Relación:** `aporte_a_metas` de un periodo y una vista = suma de los
`goal_contribution` de ese periodo visibles en esa vista. En «Nosotros» es el
total; en «Yo» **solo los aportes propios**, y los dos **no se suman entre sí**
(DEC-G04).

**Resuelto con los documentos, no escalado.** La distinción estaba implícita en
§5.1 + DEC-G02 (operación) frente a DEC-G04 + §15.4 (métrica del periodo), pero
no escrita en ningún sitio. Esta sección la hace explícita; no decide nada
nuevo. Lo mismo vale para los otros dos pares: `goal_withdrawal` (asiento) ↔
`retiro_de_metas` (métrica), y `goal_usage` (asiento) ↔
`gasto_financiado_con_meta` (métrica).

---

## 9. Palabras prohibidas

De `docs/design/BRAND_FOUNDATION.md` §4. Un string que use la columna derecha es
un defecto, no una preferencia de estilo.

| Se dice | No se dice |
| --- | --- |
| Tomás le debe a Sara $186.500 · Por saldar | Tomás está en deuda |
| Guardaron $900.000 para sus metas. Es ahorro, no gasto. | Total gastado $3.740.000 |
| Apartado en Juntia | Depositado en tu cuenta |
| Transferencia declarada | Transferencia verificada |
| Si siguen como en los últimos tres meses, llegan en abril. | Llegarán en abril |
| Sin presupuesto. Crear presupuesto (opcional) | Presupuesto $0 · excedido |
| Liquidado | Pagado (cuando no hubo transferencia verificada) |
| Registrar aporte | Depositar / Invertir |
| Destinado neto (para planificar) | Total gastado (para gasto + aportes) |
| Porcentaje 55/45 | Proporcional (si no es por ingresos) |
| Retiro de la meta (antes «Retiro de meta · reasignación», decisión 23.4) | Ingreso |

Además: tuteo, frases cortas, es-CO, COP sin decimales, el nombre propio
primero («Sara pagó»), sin emojis, sin exclamaciones de alarma y sin rankings de
pareja.

---

## 10. Identificadores propuestos

**Tres identificadores** de este glosario son propuestas, porque los documentos
aprobados describen el concepto pero no lo nombran. Los aprueba la primera
especificación que los necesite; hasta entonces **no son autoridad**.

La marca **[propuesta]** aparece en **cinco filas**: las tres de la tabla de
abajo y, además, «Contexto personal» y «Contexto compartido», porque usan los
literales del tipo propuesto.

| Propuesta | Concepto que nombra | Dónde está descrito sin nombre |
| --- | --- | --- |
| `scope: 'private' \| 'group'` **y sus dos literales** | El tipo del eje privado/compartido y los valores que lo nombran | §7.3 «Scope privado **XOR** grupo» y DEC-G01 (`owner_user_id` XOR `group_id`) definen el eje, **no los literales** |
| `voided` (aprobado por spec 002) | El estado de un movimiento anulado | §5.4; spec 002, FR-013 y data-model §8 |
| `reclassifyToShared()` | La operación «Mover a Pareja» | §15.5, handoff §Flujos, ADR-001 |

La propuesta del tipo **incluye sus dos literales**: donde las filas de las
secciones 1 y 2 escriben `'private'` o `'group'`, lo hacen como marcador de lectura
y no como identificador vigente. Lo que está decidido es el eje privado **XOR**
grupo y sus columnas (`owner_user_id`, `group_id`), no cómo se escriben los valores.

Todo lo demás de este glosario **ya estaba escrito** en el maestro o en el
paquete de diseño.

---

## 11. Cómo se mantiene

### Identificadores incorporados por la 004 (PR A)

Fuente de todas las filas: spec 004, `data-model.md` §§2–9 y `contracts/database.md`.

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Versiones del presupuesto | `budget_versions` | Historial; límite vigente por mes, `null` al desactivar |
| Categoría presupuestable | `category_kind = 'expense'` | Solo categorías de gasto; discriminador de la FK |
| Tipo visual de meta | `goal_type` | Viaje, vivienda, boda, vehículo, educación, emergencias, otra |
| Aporte registrado | `contribution` | Aporte a meta, nunca consumo |
| Retiro propio | `withdrawal` | «Retiro de la meta» (antes «Retiro de meta · reasignación», decisión 23.4) |
| Uso aplicado | `usage` | Uso de meta vinculado a un gasto real |
| Asiento de anulación | `void`, `voids_entry_id` | Anulado; no cambia ni borra el asiento original |
| Asignación de un uso | `entry_kind = 'usage'` | Fondos por aportante; discriminador de la FK |
| Estado de solicitud | `goal_usage_confirmations.status` | `pending`, `approved`, `rejected`, `cancelled`; no vence |
| Propiedad de la meta | `goal_scope` | `personal` / `shared`; distinto del contexto de presentación |
| Contexto de presentación | `context` | `me` / `us`; Yo / Nosotros, sin sumar vistas |
| Presupuesto del mes | `budget_months` | Límite, consumo y restante; sin límite fabricado |
| Historial de presupuesto | `budget_history` | Autor, vigencia, anterior y nuevo |
| Metas visibles | `goals_overview` | Una fila por meta, con `goal_scope` |
| Totales de metas | `goals_totals` | Una fila por `goal_scope`; nunca suma personales y compartidas |
| Disponible por aportante | `goal_member_balances` | Aportado, retirado, usado y disponible. En Metas · Yo y en la meta inmersiva, lo propio se rotula **«Tu disponible»** (antes «Tus aportes»; maestro §15.10, decisión 23.4); «Tus aportes» se queda, a propósito, desde el 19 de noviembre de 2026 solo en los mensajes de error y en las notas de rechazo de la solicitud (`rejectNote` y `rejected` en `src/lib/copy/es.ts`): ese día los fundadores aprobaron que B5 diga «Tu disponible en {meta}: $X → $Y» («Sí, apruebo»; PR #91) |
| Historial de meta | `goal_entries` | Aportes, retiros y usos; anulación marcada, no fila de consumo |
| Actividad de metas | `goal_activity` | Asientos por contexto y mes |
| Solicitudes visibles | `usage_requests` | Uso ajeno pendiente o resuelto |
| Financiación del gasto | `expense_goal_funding` | Uso aplicado y solicitud; independiente del reparto |
| Métricas mensuales | `metric_months` | Las cinco métricas DEC-G04, en una lectura consistente |
| Meta reactivada | `reactivated_goals`, `reactivate` | Fondos devueltos al quitar o anular un uso archivado |

### Identificadores incorporados por la 006 (PR A)

Fuente de todas las filas: spec 006 (Planes), `data-model.md` §§1–7 y
`contracts/db-api.md`; ADR-015. Un plan **agrupa** gastos que ya existen: no es
un contexto, ni una cuenta, ni un presupuesto mensual, y no cambia ninguna cifra
de Inicio, Balance, Yo ni las métricas de DEC-G04 (FR-011).

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Plan | `outings` · `domain/outings` | «Plan» · «Planes» (Q2). Privado (`owner_user_id`) **XOR** de la pareja (`group_id`); `active` o `closed`. Un plan cerrado no acepta etiquetas nuevas ni quitar las que tiene, pero sus gastos se siguen editando y anulando |
| Etiqueta de plan | `outing_transactions` | Une un gasto con un plan, como mucho uno por gasto. **No** cambia el gasto, su versión ni su reparto. Una etiqueta privada solo la ve su dueña |
| Pagado en este plan | `plan_paid` | Por persona, lo que pagó de los gastos compartidos del plan, sin la parte pagada con una meta (A − U). **No es** `gross_paid` ni el saldo de la pareja |
| Le corresponde en este plan | `plan_share` | Por persona, A − U repartido con la proporción de las asignaciones originales (mayor residuo, desempate por orden de ingreso) |
| Diferencia en este plan | `plan_paid − plan_share` | «Diferencia en este plan». **Solo informativa: no es una deuda** ni se liquida; el saldo de la pareja sigue en Balance. Nunca «le debe» |
| Línea de meta del plan | `goalLines` | «Pagado con la meta {meta} · $X». No se asigna a nadie |
| Tus gastos privados en este plan | `own_private_minor` | Línea aparte, solo para su dueña; nunca entra en el total, el desglose ni Quién pagó del plan compartido. Si no hay, no existe (ni con cero) |

### Nombres visibles aprobados por la 007 (decisión 29.14)

Fuente de todas las filas: los comps de la spec 007, aprobados por los fundadores
el 26 de noviembre de 2026 («P-4 / Q2: aprobamos los nombres propuestos»; maestro
§15.10, decisión 29.14; `specs/007-recurrentes-calendario/design-comps.md`). Son
**nombres de interfaz**: los identificadores de código los fija el Plan de la 007,
y entran aquí con su fila cuando se aprueben. Nada de esto se implementa antes de
declarar MVP-1 ni de que Planes esté aceptada (28.18).

| Término | String de interfaz | Precisión |
| --- | --- | --- |
| Ruta de recurrencias | «Recurrentes» | Ruta hija de Plan (28.8); no es un destino nuevo de la navegación (§15.3) |
| Recurrencia | «recurrencia» | La regla de un movimiento esperado. **Nunca crea por sí sola** un gasto, un ingreso ni un aporte real |
| Instancia prevista | «Prevista» («Prevista el 20 nov») | Es un **estado**: una instancia existente, sin hechos vigentes, cuya fecha prevista resuelta aún no llegó, conforme a la precedencia de ADR-016 §5. No es una posición consumida por una pausa ni una que quedó fuera del calendario. No toda instancia con fecha futura está prevista: puede estar confirmada por adelantado (D2), por confirmar por D1 u omitida. Lo previsto **no es real**: no modifica cifras reales ni consume presupuesto (A.2; ADR-016; ADR-017 §3). Puede entrar en el total de gastos previstos de Q15 únicamente si es una instancia de gasto y cumple los filtros de estado, contexto autorizado y mes de ADR-017 §4–§6. |
| Instancia pendiente de resolución | «Por confirmar» | **Estado** de la instancia: llegó su fecha, o volvió a quedar pendiente por D1 o por P6. No es una deuda ni algo atrasado (C-2) |
| Rótulo del total de gastos previstos | «Gastos de {mes} sin confirmar · solo tuyos» · «· de la pareja» | «Sin confirmar» es del **rótulo**: el total suma las previstas y las por confirmar del mes (ADR-017 §4, P1(a)). La nota dice qué incluye y que **no es lo pagado ni dinero disponible** (P-3; DEC-R17) |
| Instancia resuelta con un movimiento real | «Confirmada» | Confirmar crea el movimiento real **una vez**, o lo vincula. Nunca «pagada» (ADR-017 `[V]` 7; FR-037) |
| Instancia omitida | «Omitida» | No crea nada real |
| Instancia cancelada | «Cancelada» | Al finalizar a mano, cambiar frecuencia o eliminar con historia |
| Resumen del mes del calendario | «4 por confirmar · 3 previstas · 2 confirmadas» (y «omitidas», «canceladas») | Bajo el título de cada mes (07·6a). Solo recuentos por estado, nunca importes; un estado sin instancias no se nombra |
| Tipo de la fila en el calendario | «Ingreso habitual» · «Ingreso extraordinario» · «Solo tú lo ves» (aporte) | Bajo el nombre (07·6a). El gasto no lleva línea visible: «Gasto» y «Aporte a una meta» van en el nombre accesible. La ficha punteada lleva el glifo de la categoría |
| Ayuda de «Por confirmar» | «Llegó su fecha y todavía no se ha confirmado: Juntia no sabe si ya se pagó.» (o «se recibió», «se hizo el aporte») | Describe el estado sin suponer si el dinero se movió (DEC-R17). No en una reabierta por D1, que lleva su propia nota |
| Nota de «Omitida» en el calendario | «Se omitió esta vez: no se registró nada.» | Explica la insignia «Omitida» en la fila |
| Estados de la recurrencia | «Activa», «En pausa», «Terminó», «Finalizada», «Archivada» | **«Terminó»** (sola, por fecha final o por número de ocurrencias) y **«Finalizada»** (a mano) se distinguen siempre. Una recurrencia terminada no prueba que una deuda esté pagada |
| Posición en un compromiso con número de ocurrencias | «n de N» («7 de 24») | Indicador neutro en **todos** los compromisos, sin excepción por tipo (C-5). «Cuota» puede ir en el **nombre** de una recurrencia («Cuota inicial del apartamento»), nunca en este indicador. n es la ocurrencia programada, **no** el número de cuotas pagadas; sin N, no se inventa |
| Importe desconocido | «Importe desconocido» | Nunca $0 ni un guion (P-5; ADR-017 §1 y §2) |
| Preset de captura | «Atajo» («Atajos») | Rellena el borrador de Anotar y nunca guarda solo. **No es una recurrencia**: no prevé nada (28.6) |

### Identificadores incorporados por la 007 (PR A1)

Fuente de todas las filas: spec 007, `data-model.md` §§0–7 y
`contracts/db-api.md`; ADR-016, ADR-017 y ADR-018. Solo los que usa el PR A1
(base de datos, dominio, adaptadores y exportación); la ruta `plan/recurrentes`,
el módulo de pantallas y los Atajos (`capture_presets`) entran con sus PR.

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Recurrencia | `recurring_rule` (`recurring_rules`); `RecurringRule` en TS | «recurrencia». Nunca crea sola un movimiento real |
| Versión de la recurrencia | `recurring_rule_versions`, `version_no` | Datos por posición, solo inserción; una edición crea una versión nueva |
| Pausa | `recurring_rule_pauses`, `reason`: `manual` · `goal_inactive` | «En pausa». `goal_inactive` es la pausa derivada de una meta lograda o archivada |
| Estado de la recurrencia | `active` · `paused` · `ended_auto` · `ended_manual` · `archived` | «Activa», «En pausa», «Terminó», «Finalizada», «Archivada». Derivado; la columna `lifecycle` guarda solo `open` · `ended_manual` · `archived` |
| Instancia | `occurrence` (`recurring_occurrences`); identidad `(rule_id, position)` | Solo se guardan los hechos (omisión, cancelación); las previstas se calculan |
| Estado de la instancia | `forecast` · `pending` · `confirmed` · `skipped` · `cancelled` | «Prevista», «Por confirmar», «Confirmada», «Omitida», «Cancelada». Sin rótulo propio: `consumed` (posición consumida por una pausa) y `outside` (fuera del calendario) |
| Vínculo | `recurring_occurrence_links`, `superseded_at` | Une una instancia con su movimiento real; solo inserción, a lo sumo uno vigente por instancia y por movimiento |
| Posición en el compromiso | `position` / `occurrence_count` | «7 de 24». Es la posición programada, no un número de cuotas pagadas |
| Tipo de importe | `amount_kind`: `fixed` · `range` · `unknown` | Importe fijo, estimado o «Importe desconocido» (nunca $0) |
| Aporte programado | `kind = 'goal_contribution'` | Junto a `expense` e `income`. Confirmarlo registra un aporte real; nunca es gasto |
| Historia de estados de la meta | `goal_status_events`, `goal_version` | Una fila por cambio de estado de la meta (ADR-018 §3.1); la escribe un trigger |
| Ancla de la meta | `goal_ack_version` | Versión de la meta que la recurrencia de aporte ya conoce (ADR-018) |
| Total de gastos previstos | `recurring_expense_total` | «Gastos de {mes} sin confirmar». Suma previstas y por confirmar del mes; no es un total gastado |
| Exportación | `recurrences` · `recurrence_pauses` · `recurrence_occurrences` · `recurrence_link_history`; `recurrence_ref`, `movement_ref` | Referencias locales del archivo, sin identificadores internos |

### Identificadores incorporados por la 007 (A1 a C, los que no entraron con su PR)

Añadidos en el cierre documental de la 007 (T121), porque no entraron con sus PR.
Fuente: los nombres tal como están en las migraciones y en el código de `main`
(`0a5ff14`); data-model §8 y §9; ADR-019. No renombra nada.

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Ruta de recurrencias | `/plan/recurrentes`; `?vista=calendario&mes=AAAA-MM` | «Recurrentes», con el segmentado «Calendario · Recurrentes» (P-7) |
| Lista de pendientes | `/plan/recurrentes/por-confirmar`; `recurring_pending` y `recurring_pending_counts` | «Por confirmar». El recuento es el de la lista, autorizado por contexto |
| Módulo de Inicio | `home_pending_module`; `HomePendingModule` en TS | Solo recuentos, sin importes; «Revisar» lleva a «Por confirmar» (C-1) |
| Descarte del módulo | `home_dismissals`; `dismiss_home_pending` | Conjunto opaco de entradas descartadas; el módulo reaparece con una entrada nueva (C-4) |
| Tarjeta del total | `ExpenseTotalCard` en TS, sobre `recurring_expense_total` | «Gastos de {mes} sin confirmar». Fijos y estimados por separado (b2) |
| Preset de captura | `capture_presets`; vista `capture_presets_list`; `PresetRow` en TS | «Atajo». Rellena el borrador de Anotar y nunca guarda solo. Tope de 10 privados por persona y 10 de la pareja (ADR-019) |
| Escrituras de los atajos | `create_capture_preset` · `create_capture_preset_from_transaction` · `update_capture_preset` · `delete_capture_preset` | Con versión y borrado físico; las cuatro se auditan con `entity_type = 'capture_preset'` |
| Errores de los atajos | `presetNotFound` · `presetLimitReached` · `presetInvalid` | El del tope dice qué tope se alcanzó, nunca un recuento (FR-061) |
| Ruta de los atajos | `/cuenta/atajos` | «Mi cuenta › Atajos» |
| Exportación de los atajos | `capture_presets` | Colección de la exportación financiera |

### Nombre visible aprobado por la 008 (decisión 34.24)

Fuente: los comps de la spec 008, aprobados por los fundadores el 10 de diciembre
de 2026, que eligieron el nombre entre los tres candidatos de la 28.7 (literal:
«Distribución mensual (Recomendado)»; maestro §15.10, decisión 34.24;
`specs/008-presupuesto-integral/design-comps.md`). Es un **nombre de interfaz**:
los identificadores de código los fija el Plan de la 008.

| Término | String de interfaz | Precisión |
| --- | --- | --- |
| Presupuesto integral v1 (capa de planificación mensual) | «Distribución mensual» | Ruta hija de Plan (28.8); no es un destino nuevo de la navegación (§15.3) ni cambia Inicio. Distinta de los presupuestos por categoría (ADR-004, 22.7 y 22.8), que no suma ni muestra. Se evita «plan del mes» (28.7). No es liquidez ni dinero disponible (DEC-R17) |

### Identificadores incorporados por la 008 (PR A)

Fuente de todas las filas: spec 008, `research.md` R3, `data-model.md` §0 y
`contracts/db-api.md`; ADR-021. Solo el esquema y el dominio; la ruta
`/plan/distribucion` entra con el PR B (fila de abajo).

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Ruta de la distribución (PR B) | `/plan/distribucion`; `?mes=AAAA-MM`; la edición en `/plan/distribucion/editar?contexto=me&mes=AAAA-MM` (o `contexto=us`) | «Distribución mensual», ruta hija de Plan; el contexto lo da el selector Yo · Nosotros |
| Distribución (raíz) | `distributions`; `owner_user_id` (Yo) o `group_id` (Nosotros) | Una raíz por persona y una por pareja, independientes; la versión vive en la raíz |
| Revisión | `distribution_revisions`; `seq`, `part` | Solo inserción. Una operación escribe una o dos revisiones con la misma `seq` |
| Tipo de revisión | `kind`: `standing` · `adjustment` · `adjustment_cleared` | La vigente, el ajuste de un mes y su retirada |
| Operación | `op`: `create` · `from_this_month` · `only_this_month` · `future_adjustment` · `clear_adjustment` · `review_base` | Nunca sale en la interfaz ni en la exportación; la exportación usa el vocabulario propio de `choice` |
| Destino | `distribution_allocations`; `destination`: `day_to_day` · `commitments` · `goal` · `other` | Los nombres visibles los fija el PR B con las pantallas |
| Marca de provisión | `distribution_provision_marks` | Meta con fecha marcada como provisión; no cambia Metas |
| Cifra de lo común | `distribution_shared_figures`; `changes_figure` | «Lo de Nosotros» declarado en Yo. La pareja la ve solo por la proyección, nunca las filas |
| Proyección | `juntia_private.distribution_figures`; rol `juntia_figures_reader` | La cifra resuelta por persona y mes y los cambios de cifra de la pareja activa |
| Escrituras | `save_distribution_standing` · `save_distribution_adjustment` · `clear_distribution_adjustment` | Con versión e idempotencia; sus núcleos `juntia_private.*_at` |
| Lecturas | `distribution_screen` · `distribution_history` | Una instantánea por pantalla; historial paginado por cursor |
| Componentes | `juntia_private.distribution_effective` · `distribution_executed` | Lo que rige cada mes y lo ejecutado por destino |
| Auxiliares | `month_bogota` · `distribution_horizon_months` · `distribution_reference_instant` · `distribution_today` | Internas, sin `execute` para `authenticated` salvo `distribution_today` |
| Restauración | `juntia.distribution_restore_load`; `distribution_revisions_month_final` | Indicador de carga y restricción diferida (ADR-021 §7.4) |
| Errores | `JT601` a `JT614` | La tabla está en `contracts/db-api.md` |
| Exportación | `distribution_me` · `distribution_us` · `distribution_shared_figures`; `entry_ref`, `choice`, `revision_ref`, `revision_effect` | Referencias locales del archivo, sin identificadores internos (R15) |
| Dominio | `src/domain/distribution/` | Resolución, horizonte, desactualización, «Sin asignar», clasificación y elección |

- Un término de negocio nuevo entra al código **con su fila aquí**, no después.
- Si el maestro o un documento de `docs/design/` ya da un identificador, se usa
  **tal cual**; este glosario no renombra nada.
- Cuando una especificación aprueba un identificador **[propuesta]**, se quita
  la marca y se cita la especificación en la columna Fuente.
- Las reglas de idioma y de git están en `docs/CONVENTIONS.md`.

### Términos e identificadores de la 009 · Créditos y deudas (PR B)

Fuente: spec 009 (FR-086; K-1 a K-4), ADR-022, `contracts/` de la 009 y los comps aprobados 09·1 a 09·3
(`specs/009-creditos-deudas/design-comps.md`). Los identificadores del esquema y del dominio llegaron con el PR A; aquí
entran con su texto visible.

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Ruta | `/plan/creditos`; `/plan/creditos/nuevo`; `/plan/creditos/[id]`, `/tabla` y `/simular`; `?abono=&fecha=` desde el simulador | «Créditos», ruta hija de Plan. El simulador lleva importe y fecha a la hoja del abono, nunca el modo (K-4) |
| Crédito | `credits`; `src/domain/credits/`; `src/lib/db/credits.ts` | «Crédito». Cuota fija; los importes en pesos enteros (bigint) en el dominio |
| Abono a capital | evento `prepayment` (`credit_events`) | «Abono». Baja el saldo y **no es gasto**: no aparece en Actividad. Se registra con el modo que pidió al banco, sin modo preseleccionado |
| Reducir plazo | `prepayment_mode = 'term'` | «Reducir plazo»: la cuota no cambia y termina antes |
| Reducir cuota | `prepayment_mode = 'installment'` | «Reducir cuota»: las cuotas que faltan no cambian y la cuota baja. Juntia no cambia la recurrencia sola (FR-053) |
| Saldo del extracto | evento `statement` | «Saldo del extracto». Se compara con lo calculado; la diferencia **no es interés ni capital** |
| Punto de partida | `start_kind = 'anchor'` o `statement` con `is_anchor` | «Punto de partida» o «desde el saldo de hoy». La tabla empieza desde ese saldo |
| Sin desglosar | lo anterior a `startDate` o al último ancla | «Antes del … sin desglosar». Juntia no reconstruye capital ni interés de antes del punto de partida |
| Vencida según la tabla | `basis: 'assumed_on_time'` | «Vencida según la tabla»: un supuesto de pagos puntuales, **nunca** «pagada» (FR-056) |
| Registrada en Juntia | instancias confirmadas de la recurrencia vinculada | «Registrada en Juntia»: lo único que consta como hecho; sigue siendo el gasto que era |
| Pagado | `status = 'paid'` | «PAGADO» solo con un evento que saldó el crédito (un abono o un extracto en $0); sin evento, «Terminado según la tabla» (K-1) |
| Sin seguros declarados | ningún evento `insurance` por encima de $0 | «Sin seguros declarados»; la tabla oculta la columna, nunca muestra $0 (K-3) |
| Responsabilidad acordada | `credit_shares` | «Responsabilidad acordada · informativa». No crea deudas en Balance ni cambia el titular ante el banco |
| Terminación estimada | última cuota de la tabla | Siempre con «estimada»: supone pagos puntuales y sin abonos nuevos |

### Términos e identificadores de la 010 · Patrimonio (PR B)

Fuente: spec 010 (FR-024, FR-085 a FR-087), ADR-023, la decisión 39 y los comps aprobados 10·1 a 10·3
(`specs/010-cuentas-activos-patrimonio/design-comps.md`, P-1 a P-10 con la opción (a)). Los identificadores del esquema y
del dominio llegaron con el PR A; aquí entran con su texto visible. «Activos» y «Pasivos» nunca salen en pantalla (FR-087).

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Ruta | `/plan/patrimonio`; `/plan/patrimonio/[id]` | «Patrimonio», ruta hija de Plan. El alta va en una hoja desde el resumen, sin ruta propia |
| Patrimonio neto | `netWorth().net` (`src/domain/net-worth/`) | «Patrimonio neto · a hoy, <fecha>». Suma de saldos y valores declarados, cada uno a su fecha. Nunca «disponible» ni «te alcanza» |
| Lo que tienes / Lo que tienen | `netWorth().assets` | «Lo que tienes» en Yo y «Lo que tienen» en Nosotros (39.1); nunca «Activos» |
| Deudas | `netWorth().debts` | «Deudas»: créditos de la 009 (saldo de capital a hoy) y otras deudas declaradas; nunca «Pasivos» |
| Cuenta / Bien / Otra deuda | `item_class` = `account` / `asset` / `liability` | «Cuenta», «Bien», «Otra deuda». Un crédito de la 009 no es una otra deuda |
| Foto | `net_worth_snapshots` | «Saldo» o «valor» con su fecha. No crea un gasto, un ingreso ni un movimiento |
| Sin saldo | elemento sin foto vigente | «Sin saldo»: no suma y no es $0 (FR-073) |
| Sin cambio | fila `confirm` (`confirms_snapshot_id`) | «Sin cambio»: confirma la foto vigente que se vio. Anular esa foto no anula la confirmación (FR-021) |
| Revisar saldos | `record_net_worth_snapshots` en lote | «Revisar saldos»: todo con la fecha de hoy y en una sola escritura. Si una foto confirmada cambió (JT808), no se guarda nada y la fila se marca (F182-02) |
| Desactualizado | `STALE_AFTER_DAYS` por tipo | «Desactualizado · N días», con ícono y texto. Sigue sumando con su fecha |
| Disponibilidad | `availability` = `on_demand` / `term` / `restricted` | «A la vista», «Con vencimiento», «De difícil disponibilidad», «Sin indicar». Dato descriptivo: no crea un «disponible» |
| Valor menos lo que se debe | `assetEquity()` | Siempre con «Estimado». Informativo: el crédito resta una sola vez, en Deudas (FR-033) |
| Inmueble sobre planos | `item_type = 'off_plan'` | Cuenta «lo pagado hasta hoy»; el precio del inmueble terminado es informativo y no suma (FR-034) |
| Participación | `net_worth_item_shares` | «Participación · informativa». No crea deudas en Balance ni cambia la titularidad legal |
| Tu parte de lo de Nosotros | `personShare()` en Yo | Aparte, con borde punteado, y nunca sumada a lo propio (FR-053) |
| Parte de cada uno | `personShare()` en Nosotros | «Parte de cada uno · informativa» (39.5) |

### Términos e identificadores de la 011 · Flujo y liquidez (PR B)

Fuente: spec 011 (FR-090 a FR-092), ADR-024, la decisión 42 y los comps aprobados 11·1 a 11·3
(`specs/011-flujo-liquidez/design-comps.md`). Los identificadores del esquema y del dominio llegaron con el PR A; aquí entran
con su texto visible. Ninguna pantalla de Flujo dice «disponible», «libre», «te alcanza», «puedes gastar», «tienes para»,
«margen», «excedente», «sobrante» ni «estás cubierta» (DEC-R17, FR-090); `src/features/cash-flow/cash-flow.test.tsx` lo
recorre en pantalla y en el copy.

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Ruta | `/plan/flujo` (`?mes=AAAA-MM`, `?seccion=dinero`) | «Flujo», ruta hija de Plan, con dos secciones: «Entra y sale» y «Dónde está el dinero» (P-1) |
| Ya pasó | `MonthFlow.real` | Lo registrado del mes (hasta hoy en el mes en curso), con la marca «Registrado» y borde sólido |
| Por confirmar / Previsto para <mes> | `MonthFlow.forecast` | Lo previsto que queda del mes en curso, o un mes futuro entero, con la marca «Previsto» y borde punteado. Nunca se suma con «Ya pasó» (FR-020) |
| Entró / Salió | `real.income` / `real.expenses` | Ingresos y gastos registrados. En Nosotros, «Sin ingresos compartidos registrados»: el ingreso de cada uno es privado |
| Entra / Sale | `forecast.income` / `forecast.expenses` | En dos filas, «Fijo» y «Estimado» (rango), nunca sumadas entre sí. Un ingreso condicional va «Aparte · no suma» |
| La diferencia | `real.difference` | Una frase con su alcance: «En lo tuyo (sin tu parte de Nosotros): entraron $X más de lo que salió». Sin color de alerta (P-2) |
| Fuera de entró y salió | `real.prepayments`, `real.contributions`, `real.withdrawals` | «Abonos a créditos», «Apartado para metas» y «Retirado de metas»: cada uno en su fila; un abono no es un gasto |
| Registrado con fecha futura · no suma | `MonthFlow.futureDated` | Se lista y no suma hasta que llegue su fecha (FR-011) |
| Cuotas según la tabla del crédito | `forecast.tableInstallments` | En su propia línea: no entra en «Sale» ni se suma con ella (R4) |
| Posible doble registro | `TableInstallment.possibleDoubleCount` | Aviso neutro cuando una recurrencia no vinculada tiene el mismo importe y el mismo día que la cuota |
| Por confirmar desde hoy / desde el <fecha> | `InstanceRow.pending` (`plannedDate` ≤ hoy) | DB-B1: una instancia cuya fecha ya llegó y sigue sin resolver se ve pendiente; una posterior, futura. No redefine los estados de la 007 |
| Compromisos con fin | `CashFlow.commitments` (C-15) | «Desde este mes faltan N cuotas», una línea por compromiso y sin total. No es una deuda. Solo en el mes en curso (P-5) |
| Dónde está el dinero | `Liquidity.groups` | «A la vista», «Con vencimiento», «De difícil disponibilidad» y «Sin indicar», con «Saldos declarados» y la fecha más antigua. Sin total de los grupos ni resta de lo previsto |
| Apartado para metas | `goal_account_links` (`LiquidityAccount.earmarked`) | El vínculo es informativo: no mueve dinero ni cambia la meta. «Vincular una meta» y «Quitar el vínculo» |
| Cobertura teórica | `Coverage.theoretical.tenths` | «X,Y meses de gasto esencial, en teoría. Es una división, no una garantía», con la marca «Teórica» y sus dos supuestos siempre a la vista |
| Gasto esencial | `essential_expense_declarations` | «Gasto esencial que declaraste / declararon». Lo deciden ustedes; Juntia no lo calcula. «Sigue igual» lo confirma con la fecha de hoy |
| Sin cobertura | `Coverage.noDeclaration` / `noEmergencyGoal` | «Sin cobertura: falta el gasto esencial» o «Sin cobertura» sin metas de emergencia, con el camino para completarla |
| Tu parte de lo de Nosotros | `MonthFlow.yourShare`, `Liquidity.yourShare` en Yo | «Aparte · no se suma a lo tuyo», con borde punteado (patrón 39.4) |

### Términos e identificadores de la 012 · Proyecciones y escenarios (PR B)

Capa de simulación calculada al leer (ADR-025): no guarda cifras ni cambia ningún dato real. Cada cifra proyectada va
con su texto visible. Ninguna pantalla dice «disponible», «libre», «te alcanza», «puedes», «margen», «conviene», «mejor»
ni califica u ordena escenarios (FR-101, DEC-R17).

| Término | Identificador | Interfaz / precisión |
| --- | --- | --- |
| Proyecciones | `/plan/proyecciones` (`?seccion`, `?meses`, `?escenario`, `?compara`) | Ruta hija de Plan, con «Base» y «Escenarios». La entrada en Plan no lleva cifras |
| Base | `Projection` sin escenario | Lo registrado, proyectado tal como está, con sus supuestos a la vista |
| Escenario | `projection_scenarios` | Capa de supuestos con nombre y horizonte; hasta 10 por contexto. Nunca guarda resultados |
| Ajuste | `projection_adjustments` | Un supuesto de un escenario; once tipos en Yo y seis en Nosotros; hasta 30 |
| Horizonte | `horizonMonths` (1 a 60) | El mes en curso y los N siguientes |
| Proyectado / Con estos supuestos | marca punteada | La marca acompaña a toda cifra calculada hacia adelante |
| Punto de partida | `StartPoint` | Los saldos declarados de los grupos elegidos, con la fecha más antigua. Sin él no hay saldo ni total de patrimonio |
| Otros gastos del mes | `otherExpenses` | Lo declara la persona (fijo o rango); Juntia no lo calcula ni lo sugiere |
| Sin efecto / Ya pasó, sin efecto | `AdjustmentStatus` | Lo que apunta a algo que no está, o con fecha pasada. No dice por qué |
| Tasa que supones | `rateEaMillionths` | La escribe la persona; Juntia no la conoce ni la sugiere |
| Llevar a un escenario | `carryToScenarioHref` | Del simulador de Créditos; solo navega con los datos del abono |
