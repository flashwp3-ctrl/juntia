# ADR-022 — Créditos y amortización: cálculo, eventos, métricas y privacidad

**Estado:** **Aceptado** (11 de diciembre de 2026, GO definitivo de GPT sobre el PR #178, HEAD `7a2f3c4`). Propuesto el mismo día en el PR documental de la spec 009 (decisión 34.27.6). Es el ADR-e del análisis (`docs/propuestas/analisis-planificacion-financiera.md` §6). Las ocho marcas de Clarify de la spec (C-1 a C-8) las respondieron los fundadores el 11 de diciembre de 2026 («Sí, todas (a)»; spec 009, «Clarifications»); este ADR las cita y no las reabre. **Sus tres propuestas `[P]`** (día de pago, sin prorrateo por días y tolerancia del aviso) **y la tolerancia del contraste externo** las aceptaron los fundadores el 11 de diciembre de 2026, con el literal «Sí, aceptamos» (maestro, decisión 35.10). Con el GO definitivo de GPT pasó a **Aceptado**, en el mismo PR y antes del merge, que cierra T000. **Alcance:** la spec 009.

**Cómo leer este ADR.** Decide **arquitectura**: cómo se calcula, qué se guarda, qué no toca y cómo se protege. Lo de producto está en la decisión 28 (28.10 a 28.16), en la 34.3 y en las respuestas C-1 a C-8 de la spec («Session 2026-12-11 · Clarify»). `[V]` es una verificación pendiente y `[P]` una propuesta que necesita la aprobación de los fundadores (maestro §15.9). Los nombres de tablas, columnas y funciones son **de trabajo**: el Plan los fija. **Todos los importes, tasas y plazos de los ejemplos son ficticios.**

## Contexto

La spec 009 registra créditos declarados y muestra cuánto se debe, cuánto de lo pagado es interés, capital y seguros, y qué cambia con un abono extraordinario. Lo decidido:

- **Crédito v1 (28.14; C-2):** préstamos en COP, tasa fija, cuota fija mensual, método francés, tasa 0 permitida; abonos que reducen plazo o cuota. Sin UVR, tasa variable, tarjetas ni otros sistemas.
- **Métricas (C-1):** la cuota sigue siendo un gasto real completo (28.10) y **ninguna métrica existente cambia**. Los abonos extraordinarios son eventos del crédito, no movimientos. Las cuotas históricas no se reclasifican: solo se vinculan para mostrarse.
- **Contexto (C-3):** un crédito es de Yo **o** de Nosotros desde que se crea, como una meta (DEC-G01). La responsabilidad acordada es informativa y nunca toca Balance.
- **Saldo (C-4):** calculado, con anclaje opcional al extracto y umbral de desactualización de 3 meses (28.16).
- **Cuota (C-5):** manda la que declara la persona; el cálculo reparte interés y capital, y avisa si no cuadra.
- **Simulador (C-6):** de un solo crédito, determinista, no se guarda (28.12).
- **Distribución (C-7) y navegación (C-8):** no cambian; «Créditos» es ruta hija de Plan.

**Lo que no se puede romper:** las métricas de §5.1 y DEC-G04, los presupuestos (ADR-004), la distribución mensual (ADR-021), las recurrencias (ADR-016 y ADR-017), el ledger de metas (ADR-010), el dinero en unidades menores (ADR-002), el acceso a datos (ADR-013) y la privacidad de la 28.11.

## Decisión

### 1. Una capa nueva, fuera de `transactions`

Los créditos y sus eventos viven en tablas propias. **Ningún evento de crédito se inserta en `transactions`**, igual que el ledger de metas (§7.3, «Contrato por tipo»). Por tanto, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, los presupuestos y la distribución dan exactamente lo mismo con o sin créditos (C-1). La única relación con el dinero real es el vínculo opcional con la recurrencia de la cuota (§6), que no cambia ninguna cifra.

**Limitación que se dice donde aparece (28.10, condición 1):** el capital de cada cuota pagada sigue contando como consumo, y un abono no aparece en el gasto del mes. Sacar el capital del consumo, si se decide, va con Cuentas y patrimonio y su modelo de transferencias (ADR-f), con su propio ADR.

### 2. Datos y unidades

- Importes en unidades menores (`bigint`), que cruzan la frontera como texto; en COP se calculan y muestran en **pesos enteros** (múltiplos de 100 unidades menores), como la nota 20.8 de ADR-002.
- **Tasa:** efectiva anual (E.A.), guardada como entero en **millonésimas** (10,8 % E.A. = `108000`), de 0 a `1000000` (100 %). Es lo que publican los extractos colombianos, con dos decimales; las millonésimas dan margen sin flotantes.
- **Fechas:** `date` en `America/Bogota`, como §5.2. Día de pago del 1 al 31; en un mes que no tiene ese día, la cuota cae el último día del mes, y el mes siguiente vuelve al día declarado (un 30 cae el 28 de febrero y el 30 de marzo). *Propuesta aceptada el 11 de diciembre de 2026 (35.10).* La fecha de la primera cuota debe caer en el día de pago así calculado; si no, el crédito no se crea.

### 3. El cálculo: dominio puro, versionado, sin flotantes

El cálculo vive en `src/domain/credits/`, sin React, SDK ni base de datos (§7.2), para la interfaz, el simulador y el contrato de salida. Para **aceptar o rechazar una escritura**, la base hace su propio recálculo con la misma aritmética (§5), y es la autoridad. **Versión 1 del algoritmo**; cambiar cualquier regla de este apartado exige una versión nueva **en las dos implementaciones**, y cada crédito guarda la versión con que se creó.

1. **Tasa mensual.** `i = (1 + EA)^(1/12) − 1`, con aritmética entera de punto fijo a escala 10^18 (`bigint`): la raíz duodécima es la **truncación exacta** a 18 decimales: la mayor `x` con `x^12 ≤ 1 + EA`, con la potencia calculada con dígitos de guarda suficientes para que el truncamiento intermedio no cambie el resultado (una bisección con la potencia truncada a la misma escala puede pasarse en una unidad). Nunca `number` de JavaScript en el camino del dinero.
2. **Interés de cada periodo.** `interés_k = redondeo_a_peso(saldo_{k−1} × i)`, redondeo al peso más cercano y empates hacia arriba. Es el único redondeo de la tabla.
3. **Cuota de capital e interés.** Es la cuota declarada menos los seguros y cargos declarados de ese mes (C-5). `capital_k = cuota_ci − interés_k`.
4. **Última cuota.** Paga el saldo restante más su interés. Así el capital amortizado más los abonos suma **exactamente** el saldo con que empieza cada tramo (el capital sin anclas; ver §4 para el ancla), y el residuo de los redondeos cae en una sola cuota, visible.
5. **Cuota teórica** (para el aviso de C-5 y para el abono por «cuota»): `C = P·i / (1 − (1+i)^−n)`, a escala 10^18 y redondeada al peso, donde `P` es el saldo y `n` las cuotas restantes **del último tramo** (desde el desembolso, el último ancla o el último abono por «cuota»). Con `i = 0`, `C = ⌊P / n⌋`, con el resto en la última.
6. **Plazo desde la cuota.** Si la persona da la cuota y no el plazo, el plazo sale de **iterar la tabla** hasta saldar, sin logaritmos. **Tope: 480 cuotas.** Si el plazo derivado pasaría de 480, se rechaza con un mensaje claro.
6a. **Cuota que no amortiza (FR-025), en toda escritura.** Se rechaza la creación, el evento de cuota del banco o el de seguros si los seguros y cargos superan la cuota declarada, o si la parte de capital e interés no cubre el interés del periodo en que empieza a regir. Nunca se acepta una tabla que no termina.
7. **Tolerancia del aviso (C-5)**, *propuesta aceptada el 11 de diciembre de 2026 (35.10)*: se avisa si `|cuota_ci − cuota teórica| > máx($100, 0,05 % de cuota_ci)`, donde `cuota_ci` es la parte de capital e interés de la cuota del banco (sin seguros ni cargos) y la teórica es la del punto 5. Es una cifra inicial y el aviso nunca bloquea. **No es la tolerancia del contraste externo** (Evidencia, punto 2).

La tabla **se calcula al leer y no se guarda** como fuente de verdad. Con el tope de 480 cuotas (40 años), un cálculo trivial (análisis §7.3).

### 4. Eventos del crédito

Un crédito es su estado inicial más una lista de eventos con fecha, **de solo inserción**. Corregir es anular (ADR-007): el evento anulado se conserva con su auditoría y deja de contar.

| Evento | Efecto en la tabla |
| --- | --- |
| **Abono** (importe, fecha, modo «plazo» o «cuota», autor) | Resta el importe del saldo en su fecha. **Un abono con la fecha de vencimiento de una cuota se aplica después de esa cuota.** El interés del periodo siguiente se calcula sobre el saldo reducido, **sin prorrateo por días** (*propuesta aceptada el 11 de diciembre de 2026, 35.10*; el simulador lo declara como supuesto); la diferencia con el banco la corrige el anclaje (C-4). «Plazo»: la cuota no cambia y el plazo se vuelve a iterar. «Cuota»: el número de cuotas restantes no cambia y la cuota se recalcula con la fórmula del punto 5 |
| **Cuota del banco** (importe, desde una fecha) | La cuota declarada cambia desde esa fecha. Es lo que se registra cuando el banco informa otra cuota tras un abono por «cuota» (C-5 manda sobre lo calculado) |
| **Seguros y cargos** (importe mensual, desde una fecha) | Cambian desde esa fecha (C-5) |
| **Saldo del extracto** (importe, fecha, «tomar como punto de partida» sí o no) | Sin partida: solo se muestra la diferencia con lo calculado. Con partida: la tabla vuelve a empezar desde ese saldo, con la **cuota del banco vigente** (manda, C-5) y el número de cuotas restantes declarado como último periodo; la última cuota absorbe la diferencia y, si la cuota vigente no cuadra con el saldo y esas cuotas más allá de la tolerancia del §3.7, se muestra el aviso. Si el banco informó otra cuota, se registra además el evento de cuota del banco con la misma fecha. Como el abono, un ancla con la fecha de una cuota se aplica después de ella. Lo anterior no se reescribe y la diferencia nunca se presenta como interés ni como capital (28.10, condición 4) |

**Reglas que valida la base** (§5) sobre la tabla **completa** con el cambio aplicado, no solo en la fecha del evento (§5):

- un abono es positivo y no mayor que el saldo calculado en su fecha; si es igual, salda el crédito;
- **toda escritura** (un abono con fecha pasada, una anulación, un evento de cuota o de seguros, una revisión de las condiciones) se rechaza si, recalculada la tabla entera, algún abono posterior pasa del saldo en su fecha o algún saldo queda negativo;
- ningún evento con fecha anterior al último punto de partida;
- un abono con fecha futura no se acepta: el simulador es para lo futuro (C-6).

**Crear un crédito en curso (C-4).** Se crea desde el desembolso (capital, fecha y plazo) o desde un **punto de partida**: el saldo a una fecha, la cuota y las cuotas restantes. En el segundo caso no se inventa la historia anterior: lo pagado antes del punto de partida es «sin desglosar».

**Editar las condiciones** (un error de digitación) crea una revisión auditada con `version + 1` y recalcula; la refinanciación no existe en v1 (se registra un crédito nuevo).

**Estados:** activo, pagado (saldo cero, por la tabla o por un abono) y archivado. «Eliminar» con eventos equivale a archivar.

### 5. La base es la autoridad de la validación

*Enmienda del 11 de diciembre de 2026 (revisión de GPT sobre #178, F178-01).* La primera versión dejaba en la acción del servidor las reglas que necesitan la tabla. Pero las funciones de escritura son RPC públicas, ejecutables por `authenticated`, y la versión esperada protege la concurrencia, **no prueba que el dominio validó**: una llamada directa con una sesión válida podía saltarse FR-031 y FR-034.

**Frontera de confianza.** Todo lo que llega a una RPC de escritura se trata como no validado, venga o no de la acción del servidor. **Ninguna escritura persiste una tabla financieramente inválida**, se llame como se llame a la API.

**El orden dentro de cada función de escritura** (`juntia_private.credit_*`, con `juntia_writer`; ADR-013 §3):

1. **Primero la idempotencia**, con `idempotency_records`, el mecanismo existente de ADR-013 §3, **antes de cualquier validación**. Si la clave ya se aplicó con la misma huella, devuelve el resultado guardado y termina. Un reintento del abono que saldó el crédito recibe su resultado original, nunca un rechazo por saldo cero. Si la misma clave llega con otra huella, devuelve su error propio.
2. **Bloquear el crédito** (`select … for update`) y exigir la versión esperada.
3. Con la fila bloqueada, **leer los eventos en esa misma transacción**. La versión y los eventos validados son, por construcción, del mismo estado.
4. **Recalcular la tabla completa** con el cambio aplicado, en PL/pgSQL (`juntia_private.credit_validate`), y rechazar sin escribir si:
   - algún saldo queda negativo;
   - un abono pasa del saldo en su fecha (FR-031, FR-034);
   - se viola FR-025 (seguros mayores que la cuota, `cuota_ci` por debajo del interés del periodo en que rige, o más de 480 cuotas);
   - hay un evento futuro o anterior al último ancla.
5. Escribir, subir la versión y auditar.

**La misma aritmética, sin raíz en SQL.** El crédito guarda `rate_monthly_e18`, la tasa mensual a escala 10^18 que calcula el dominio. La base **no la calcula, la verifica**: exige `(10^18 + i)^12 · 10^6 ≤ (10^6 + ea) · 10^216 < (10^18 + i + 1)^12 · 10^6`, con `ea` en millonésimas, en `numeric` exacto. Es la truncación exacta del §3.1, comprobada con dos potencias. El resto es un bucle de a lo sumo 480 filas: el interés `round_half_up(saldo × i / 10^18)` en `numeric`, el capital y los eventos en el orden de R4. Las dos implementaciones no divergen sin que se note: pgTAP corre S1 a S8 contra `credit_validate` con las mismas cifras esperadas que las pruebas del dominio.

**TypeScript** sigue calculando para la interfaz, el simulador y el contrato de salida (§10), y la acción del servidor valida antes de llamar para dar un buen mensaje. **Esa validación es solo de experiencia de usuario**: la que acepta o rechaza es la de la base.

*Por qué basta y no hay algo más simple igual de seguro:*

- **Quitar el privilegio de ejecución a `authenticated`** obligaría a llamar con otro rol, que es `service_role` o un rol nuevo con su secreto; las dos cosas están excluidas.
- **Una firma de la acción del servidor** sobre la petición exige gestionar un secreto en la base, que es infraestructura nueva, y sigue sin validar el contenido.
- **Validar solo lo que no necesita la tabla** no detecta que un abono con fecha pasada deje uno posterior por encima del saldo.

El recálculo en la base es la única opción que valida el contenido con los mismos privilegios mínimos.

*Costo aceptado:* el algoritmo vive en dos lenguajes. Se contiene con los casos compartidos (S1 a S8) y con una regla: cambiar el algoritmo exige una versión nueva en las dos implementaciones a la vez.

### 6. Vínculo con la recurrencia de la cuota

- Un crédito puede vincularse con **una** recurrencia de gasto **del mismo contexto** (ADR-016). Un crédito privado nunca se vincula con una recurrencia de Nosotros, ni al revés: el vínculo no puede revelar nada entre contextos.
- El vínculo **no cambia** la recurrencia, sus instancias ni los gastos creados al confirmarlas. Si la cuota cambia (por un abono o por el banco), Juntia lo avisa y ofrece abrir la edición de la recurrencia; nunca la edita en silencio (ADR-016).
- Las instancias confirmadas se muestran en el crédito como **cuotas registradas en Juntia**, con su gasto. La tabla **no** depende de ellas: supone pagos puntuales (F178-03: una cuota vencida de la tabla es **supuesta**, no realizada, y nunca se presenta como pagada), y si un pago se atrasó o no se hizo, se corrige con un saldo del extracto (§4). Esto evita un segundo camino del dinero (C-1) y el doble conteo entre la cuota-gasto y el saldo.
- No se reclasifica ni se migra ningún gasto histórico (C-1; 28.10, condición 3).

### 7. Contexto, responsabilidad y privacidad (C-3; 28.11)

- **Dueño XOR pareja**, como `savings_goals`: `owner_user_id` o `group_id`, nunca los dos. Sin conversión de Yo a Nosotros en v1.
- **RLS:** un crédito de Yo solo lo lee su dueño; uno de Nosotros, los integrantes activos. Las escrituras, solo por funciones `security definer` con `juntia_writer`, sin `BYPASSRLS` (ADR-013).
- **Responsabilidad acordada** (solo Nosotros): porcentajes enteros por integrante que suman 100, 50/50 por defecto. Es informativa: muestra la parte de cada uno del saldo y de la cuota con el mayor residuo y el desempate de ADR-002, y **nunca** crea deuda, liquidación ni cambio en Balance. La titularidad legal es un texto libre aparte.
- **Abonos con autor.** En Nosotros cualquiera registra un abono, con su autor visible; no cambia la responsabilidad.
- **Agregados.** En Nosotros, solo créditos de Nosotros. En Yo, los créditos propios y la parte acordada de los de Nosotros, rotulada como tal, **nunca sumada** como «lo que debemos». No existe un «total del hogar».
- **Nada del Yo del otro** llega a Nosotros: ni recuentos, ni errores, ni la existencia de un crédito privado, ni su vínculo con recurrencias. La exportación de cada persona lleva lo suyo y lo de Nosotros, nunca lo privado del otro.

### 8. Concurrencia, idempotencia y auditoría

Cada escritura lleva clave de idempotencia por `(actor, acción, clave)`, bloquea la fila del crédito y exige la versión esperada; un conflicto se avisa sin sobrescribir (§15.5). Auditoría de solo inserción con actor, fecha y valores anteriores y nuevos (ADR-013 §4). Las ediciones simultáneas de un crédito de Nosotros siguen el patrón de la distribución (ADR-021 §6.2).

### 9. Simulador (C-6; 28.12)

Una función pura del dominio que recibe el estado actual del crédito y abonos hipotéticos (únicos o mensuales, con su modo) y devuelve dos tablas comparables: plazo, cuota, intereses restantes y fecha estimada de terminación. **No se guarda nada**: no hay tabla, acción ni registro, y el resultado solo lo ve quien lo pide. Entre los supuestos visibles está que el abono reduce el interés desde la cuota siguiente, **sin prorrateo por días** (35.10), y que el banco puede calcular distinto. El copy es condicional («con estos supuestos…») y nunca afirma una fecha ni recomienda (N-3; DEC-R17).

### 10. Contrato de salida para las specs siguientes

Para que Cuentas y patrimonio, Flujo y liquidez y Proyecciones no dupliquen el cálculo, el dominio expone funciones puras con la versión del algoritmo:

- `creditBalanceAt(crédito, fecha)`: el saldo de capital a una fecha, con su origen (calculado o anclado) y la fecha del último extracto;
- `creditSchedule(crédito, desde, hasta)`: las cuotas con capital, interés, seguros y cargos. **Contrato de presentación** (F178-03): cada fila lleva `basis: 'assumed_on_time'`, porque sale del supuesto de pagos puntuales. Las cuotas **registradas** salen aparte, de las instancias confirmadas de la recurrencia vinculada (§7), y ninguna interfaz muestra una fila supuesta como pagada;
- `simulateCredit(crédito, abonosHipotéticos)`: el simulador del §9.

**`rate_monthly_e18` en las fronteras.** Supera `Number.MAX_SAFE_INTEGER`, así que en las RPC, el JSON y la frontera con TypeScript viaja **siempre como texto**, nunca como `number`. En TypeScript es `bigint`; en la base, `numeric`.

Lo que esas specs hagan con ellas lo deciden sus ADR. **Este ADR no crea activos, cuentas, transferencias ni escenarios guardados.**

### 11. Inventario de lo nuevo

Dos o tres tablas controladas (crédito, eventos y, si el Plan lo separa, la responsabilidad), cada una con RLS, funciones de escritura, idempotencia, auditoría, exportación, borrado de cuenta (`scope.sql` y `closure.sql`), copia y ensayo de restauración. La nota de ADR-013 que las lista se escribe en el Plan. Con datos reales en producción (34.28), la migración exige copia previa real y el «sí» de un fundador (32.4).

## Evidencia (28.15)

1. **Casos sintéticos en el repo**, con su tabla esperada calculada aparte por el gestor: un crédito sin abonos, uno con abono por «plazo», uno por «cuota», uno con cambio de seguro, uno con punto de partida, uno con tasa 0, uno con un ancla a mitad de vida y uno con abono mensual (S1 a S8 de `contracts/casos-sinteticos.md`), corridos **en el dominio y contra `credit_validate`** (§5), más un abono en la fecha de una cuota y la equivalencia del simulador con los abonos registrados. Más pruebas de propiedad: el capital amortizado más los abonos suma el saldo inicial **de cada tramo** (el capital, sin anclas), la cuota es fija salvo un evento, el saldo nunca es negativo y el resultado es determinista.
2. **Contraste externo**, que hace un fundador en su equipo con su extracto: al repo entra solo el resultado (fecha, tipo de crédito, cuotas comparadas, diferencia máxima por cuota en pesos y su causa, y quién lo hizo). **Tolerancia del contraste**, distinta de la del aviso: **≤ $5 por cuota** en el interés y en el capital de cada fila comparada (aceptada por los fundadores el 11 de diciembre de 2026, 35.10). Si una diferencia la supera por algo que no sea un seguro o una fecha, se corrige el algoritmo con una versión nueva antes de aceptar la spec. **Una tasa publicada redondeada** (por ejemplo, una E.A. con dos decimales que el banco aplica con más) se declara como causa, con su efecto por cuota, y no se absorbe en la tolerancia.

## Verificación pendiente [V]

| # | Qué | Cuándo |
| --- | --- | --- |
| V1 | La raíz duodécima a escala 10^18 es la truncación exacta de una referencia de precisión arbitraria en un barrido de tasas de 0 % a 100 % E.A. | Pruebas del dominio |
| V2 | Los casos sintéticos S1 a S8 reproducen su tabla esperada al peso **en el dominio y en `credit_validate`**, y el simulador da lo mismo que registrar los mismos abonos | Pruebas del dominio |
| V3 | El contraste externo de 28.15 queda dentro de la tolerancia, o su diferencia tiene causa declarada | Antes de aceptar la spec |
| V4 | Un abono concurrente con la misma versión se rechaza sin escribir; una llamada directa a la RPC que se salte la acción del servidor no persiste una tabla inválida; un reintento con la clave de un abono ya aplicado devuelve su resultado | Integración |
| V5 | RLS: ningún crédito de Yo es legible por la otra persona, también por agregados, vínculos, errores o exportación | pgTAP |
| V6 | Con créditos y sin ellos, las métricas de §5.1, DEC-G04, los presupuestos y la distribución dan exactamente lo mismo | Integración |
| V7 | El borrado de cuenta y la restauración cubren las tablas nuevas | Ensayo de restauración y `scope.sql` |
| V8 | Que el interés sin prorrateo por días basta y que la tolerancia del aviso no avisa de más ni de menos, con el contraste de V3 | Antes de aceptar la spec |

## Consecuencias

- **Lo bueno:** ninguna cifra existente cambia; el cálculo es puro, determinista y probado en su capa; el simulador sale del mismo motor; las specs siguientes leen el contrato del §10 sin recalcular.
- **Lo malo:** el consumo sigue incluyendo el capital de las cuotas, y el abono no aparece en el gasto del mes (limitación de C-1, rotulada); la tabla supone pagos puntuales y depende del anclaje para corregirse; el algoritmo vive en dos lenguajes (el dominio y la validación de la base, §5), contenido con los mismos casos S1 a S8 en las dos y con versiones que cambian a la vez.
- **Lo que queda abierto:** sacar el capital del consumo (Cuentas y patrimonio, ADR-f); otros sistemas, UVR, tasa variable y tarjetas (28.14); deudas sin tabla (C-2).

## Alternativas consideradas

- **Desglosar la cuota en las métricas** (C-1 (b)): enmienda §5.1, DEC-G04 y ADR-021. Descartada por los fundadores para v1.
- **Guardar la tabla materializada:** más filas, migraciones al cambiar el algoritmo y riesgo de que la tabla guardada y la calculada difieran. Descartada; el cálculo es barato.
- **Validar solo en el dominio** (primera versión de §5): descartada por F178-01. Una RPC pública podía saltarse la validación.
- **Calcular la tabla solo en SQL, también para la interfaz:** descartada. El simulador y el contrato de salida necesitan el dominio puro (§9, §10).
- **Derivar el saldo de las cuotas confirmadas:** acopla la tabla al uso de Recurrentes y deja el saldo mal si una cuota no se confirmó. Descartada; el anclaje cubre la deriva.

## Referencias

- Maestro §5.1, §5.2, §5.4, §5.6 (DEC-G01, DEC-G04), §7.3, §7.4, §15.5; decisiones 28.10 a 28.16, 32.2, 32.4, 34.3, 34.27 y 34.28
- `specs/009-creditos-deudas/spec.md`, «Clarifications», «Session 2026-12-11 · Clarify» (C-1 a C-8), y FR-020 a FR-025, FR-030 a FR-034, FR-040 a FR-044, FR-050 a FR-055, FR-060 a FR-064, FR-070 a FR-076, FR-080 y FR-081, FR-090 a FR-092 y FR-110 a FR-114
- ADR-002, ADR-007, ADR-010, ADR-013, ADR-016, ADR-021
- `docs/propuestas/analisis-planificacion-financiera.md` §6 (ADR-e), §7.1, §9 (Q8 revisada, Q14, Q15)
