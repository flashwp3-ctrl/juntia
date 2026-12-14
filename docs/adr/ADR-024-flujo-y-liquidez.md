# ADR-024 — Flujo y liquidez: capa de solo lectura, previsto junto a lo real y la política de inferencia de DEC-R17

**Estado:** **Aceptado** (12 de diciembre de 2026, GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`), en el mismo PR y antes de su merge (ADR-012). Propuesto el mismo día en el PR documental de la spec 011 (decisión 34.27.6). Toma la parte de **ADR-f** del análisis (`docs/propuestas/analisis-planificacion-financiera.md` §6) que ADR-023 dejó a Flujo y liquidez, es decir, **la política de inferencia que exige DEC-R17**, con la parte de **ADR-g** (privacidad) y de **ADR-h** (frescura) que toca a esta capa, y una **ampliación acotada de ADR-017 §3** dentro de Flujo. **Aplica Clarify**: las quince preguntas de la spec (C-1 a C-15, `specs/011-flujo-liquidez/clarify-preguntas.md`), respondidas el 12 de diciembre de 2026 por los fundadores, todas en la opción (a) (literal de Alejandro: «Sí, todas (a)»; maestro, decisión 40). No tiene propuestas `[P]` propias: sus decisiones de arquitectura salen de esas respuestas. **Alcance:** la spec 011.

**Cómo leer este ADR.** Decide **arquitectura**: qué se calcula, de qué fuentes, qué cifras pueden existir y cuáles no, qué se guarda y cómo se protege. Lo de producto está en la decisión 28 (28.9, 28.11, 28.12), la 29.4, la 35, la 37 y las respuestas de Clarify. `[V]` es una verificación pendiente (maestro §15.9). Los nombres de tablas, columnas y funciones son **de trabajo**: el Plan los fija. **Todos los importes de los ejemplos son ficticios.**

## Contexto

La spec 011 responde dos preguntas: «¿qué entró y qué salió este mes, y qué falta por confirmar?» y «¿dónde está el dinero, según lo que hemos anotado?». Todo lo necesario ya existe: los movimientos (§5.1), las instancias previstas de Recurrentes (ADR-016, ADR-017, ADR-018), los créditos y su tabla (ADR-022), las cuentas con su disponibilidad declarada (ADR-023) y las metas (ADR-010).

Tres reglas vigentes limitan lo que se puede mostrar:

- **DEC-R17:** ninguna afirmación de disponibilidad o liquidez sin datos y **una política de inferencia explícita**. ADR-023 §8 dejó esa política a esta spec.
- **29.4 y ADR-017 §3:** ninguna cifra mezcla lo previsto con lo real. Su alcance es la 007 (F106-7), y deja que Flujo y liquidez decida, con su propia aprobación, cómo se muestran.
- **El total de previstos de ADR-017 §4** existe solo para los gastos y no es liquidez. Totales de ingresos previstos o de aportes programados no existen todavía.

Con Clarify (decisión 40), la política es **«describir, no inferir»**: Flujo muestra lo registrado, lo previsto y lo declarado, cada uno con su naturaleza y su fecha, y no produce ninguna cifra que diga cuánto se puede gastar.

**Lo que no se puede romper:** las métricas de §5.1 y DEC-G04, los presupuestos (ADR-004), el ledger de metas (ADR-010), Recurrentes (ADR-016 a ADR-018), la distribución mensual (ADR-021), los créditos (ADR-022), el patrimonio (ADR-023), el dinero en unidades menores (ADR-002), el acceso a datos (ADR-013), el ingreso privado de §7.3 y la privacidad de la 28.11.

## Decisión

### 1. Una capa de solo lectura, calculada al leer, sin métrica nueva

El flujo de un mes, los grupos de disponibilidad y la cobertura **no se guardan**: los calcula el dominio (`src/domain/cash-flow/`, sin React, SDK ni base de datos, §7.2) a partir de las lecturas existentes. **Ninguna** cifra de esta capa es una métrica de §5.1 ni sustituye a una: `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, los presupuestos, la distribución, Recurrentes, las metas, los créditos y el patrimonio dan exactamente lo mismo con Flujo y sin él. `net_cash_outflow` sigue sin implementarse; esta capa no lo usa (C-1 (a)).

**El flujo de cada contexto (C-1):**

- **Yo:** los ingresos de la persona y sus gastos privados. Los abonos a sus créditos de Yo van en su fila, fuera de «salió» (un abono no es gasto, C-6). Lo apartado y retirado de metas privadas va en su fila, nunca como salida.
- **Nosotros:** los gastos de la pareja por su importe completo; los abonos a los créditos de Nosotros, en su fila. No hay ingresos (28.9; C-11). Lo apartado a metas compartidas va en su fila; un aporte programado a una meta compartida es privado de quien aporta y va en su «tu parte» de Yo, no en Nosotros, hasta que se confirma.
- Las liquidaciones entre los dos no son entradas ni salidas de ningún contexto.

### 2. Lo previsto y lo real: ampliación acotada de ADR-017 §3 dentro de Flujo

**Dentro de la ruta de Flujo y solo allí**, se permiten estos totales, cada uno con su rótulo y **ninguno combinado con otro**. Los de lo previsto usan la forma b2 de ADR-017 §4: fijos en una cifra, rangos en otra (Σ mínimos – Σ máximos), condicionales y desconocidos listados sin sumar.

**De lo real** (lo registrado del mes, hasta hoy en el mes en curso):

1. **Entró**, en Yo: Σ ingresos de la persona.
2. **Salió**: Σ **gastos** del contexto (privados en Yo; de la pareja, por su importe completo, en Nosotros). **No incluye abonos.**
3. **Abonos a créditos**: Σ eventos de abono no anulados del contexto, en su fila. Un abono no es gasto (C-6).
4. **Diferencia**, en Yo: entró − salió (los gastos), descrita en palabras, con su signo y el rótulo de alcance «en lo tuyo (sin tu parte de Nosotros)», solo si los dos lados tienen algo (C-5). Es aritmética sobre hechos, no una inferencia. Los abonos y lo apartado no la cambian.
5. **Apartado para metas** y **retirado de metas**: Σ aportes y Σ retiros del mes, cada uno por su lado, sin anulados ni usos.
6. **«Tu parte» real**, en Yo: Σ de las asignaciones guardadas de la persona en los gastos compartidos del mes; aparte, sin sumarse a lo propio.

**De lo previsto** (lo que queda del mes en curso, o un mes futuro):

7. **Gastos previstos** de Recurrentes: fijo y estimado (b2). Es el total de ADR-017 §4, por mes y por contexto.
8. **Ingresos previstos**, en Yo: fijo y estimado (b2), sin condicionales ni desconocidos.
9. **Cuotas según la tabla del crédito**: Σ cuotas de `creditSchedule` (`payment + insurance`) de los créditos activos sin recurrencia vinculada que vencen hoy o después, en el mes. **Línea propia: no entra en el total 7** ni se combina con él (A1).
10. **Aportes programados**, en Yo, aparte de las salidas.
11. **«Tu parte» prevista**, en Yo: su parte de 7 (con el reparto de la versión de cada instancia) y de 9 (con la responsabilidad del crédito), cada una por separado, y sus aportes programados a metas compartidas.
12. **Lo que falta de un compromiso con fin** (C-15): por cada recurrencia de gasto con fecha final o número de cuotas, no vinculada a un crédito y de frecuencia distinta de `once`, las instancias sin resolver **desde este mes** hasta la última, con el importe de su versión, en forma b2, con su número y la fecha de la última. Una línea por compromiso, **sin total** entre compromisos. Las cuotas de meses pasados sin resolver se listan aparte, sin sumar. Es lo previsto de un compromiso, no un saldo: no es deuda (010 FR-036) y no se resta de nada. Es la **única** cifra que puede pasar del horizonte de 12 meses, porque no es un mes ni un saldo acumulado.

**De lo que se tiene** (§3 y §7): la suma de cada grupo de disponibilidad, «tu parte» de cada grupo, lo apartado para metas de una cuenta y la cobertura teórica.

Ningún otro total existe en Flujo. Lo que **sigue prohibido**, igual que en ADR-017 §3:

- cualquier cifra que sume, reste o compare lo previsto con lo real (un «cierre estimado», un «te falta», una desviación por instancia);
- la diferencia entre entradas y salidas previstas (un «margen» previsto);
- un saldo acumulado de un mes a otro;
- un total que sume el 7 con el 9, lo propio con «tu parte», o un abono con los gastos.

El mes en curso muestra «ya pasó» y «por confirmar» **lado a lado**; un mes pasado, solo lo real (con una nota del número de instancias que quedaron sin resolver); un mes futuro, hasta 12 meses después del en curso, solo lo previsto (C-7), más los movimientos registrados con fecha de ese mes, listados aparte y sin sumar. ADR-017 no cambia fuera de Flujo.

### 3. La política de inferencia de DEC-R17: «describir, no inferir»

**Cifras permitidas** (cada una con su rótulo, su naturaleza y su fecha):

| Cifra | Rótulo obligatorio |
| --- | --- |
| Entró, salió (gastos), abonos y la diferencia de lo real de un mes | lo registrado; la diferencia de Yo, con «en lo tuyo (sin tu parte de Nosotros)» |
| Totales previstos con forma b2 (§2, 7, 8, 10 y 11) | «por confirmar» o «previsto»; los estimados como rango |
| Cuotas según la tabla del crédito (§2, 9) | «según la tabla del crédito»; con el aviso de posible doble registro cuando aplica |
| Lo que falta de un compromiso con fin, por compromiso | «por confirmar» y «desde este mes», con el número de cuotas y la fecha de la última; nunca «deuda» ni «saldo» |
| Suma de los saldos de las cuentas de un grupo de disponibilidad | «saldos declarados», con la fecha más antigua y el recuento de desactualizadas |
| «Apartado para metas» de una cuenta | la suma de sus metas; un aviso neutro si pasa del saldo |
| Cobertura teórica del fondo de emergencia | «teórica», con sus dos supuestos (el gasto esencial declarado con su fecha, y que el dinero de la meta se puede usar) |

**Cifras prohibidas** en esta capa: «disponible», «libre», «te alcanza», «puedes gastar», margen, capacidad de pago, saldo proyectado, fecha de déficit, un total general de liquidez, un grupo menos lo previsto o menos lo apartado, y cualquier recomendación de gastar, ahorrar, invertir, abonar o vender. Ninguna cifra se presenta como garantía.

**Por qué la suma de un grupo no es inferencia:** dice cuánto suman los saldos que la persona declaró, a sus fechas, en las cuentas que ella misma clasificó. No afirma que ese dinero se pueda gastar, porque no descuenta compromisos ni metas, y lo dice.

**Ampliación futura:** Proyecciones y escenarios amplía esta política con su ADR (ADR-i), con supuestos visibles (28.12). No la sustituye en silencio.

**Nota (13 de diciembre de 2026).** Esa ampliación es [ADR-025](ADR-025-proyecciones-y-escenarios.md) §5 (Aceptado), que rige solo dentro de la ruta de Proyecciones. Fuera de ella, esta sección no cambia.

### 4. Fuentes y ningún peso contado dos veces

- **Lo real:** los movimientos activos con fecha en el mes, por contexto, con la parte de quien lee en Nosotros (las asignaciones guardadas).
- **Lo previsto:** las instancias **sin resolver** de `recurring_occurrences_between`, con la proyección autorizada de ADR-016 §7.6, sin redefinirla, cada una con los datos de su versión exacta. La condición de un ingreso condicional sale de esa versión, con la privacidad de la regla. Una instancia resuelta ya está en lo real.
- **Compromisos con fin (35.2; 007 Q13):** la cuota inicial a una constructora es una recurrencia de gasto; sus cuotas pendientes entran en lo previsto mes por mes, como cualquier instancia, y sin recurrencia no aparecen. Flujo no las infiere del inmueble sobre planos ni de su precio final (010 FR-034 a FR-036).
- **Cuotas de crédito (C-6):** **una sola fuente por crédito.** Con recurrencia vinculada (009), la de la recurrencia; sin ella, la de `creditSchedule` (ADR-022 §10), con el importe total del motor (`payment + insurance` de cada fila, sin sumar otro seguro), rotulada «según la tabla del crédito», si vence hoy o después, en **su propia línea**, que **no se suma** al total de gastos previstos de Recurrentes (A1). Así, una recurrencia que la persona creó aparte (o que desvinculó y sigue activa) y la tabla del mismo crédito nunca caen en la misma cifra; si la recurrencia no vinculada tiene el mismo importe y el mismo día que la cuota de la tabla, la línea lleva un aviso neutro de posible doble registro, como `possibleDoubleCount` de la 010. Un crédito pagado o archivado no aporta cuotas de la tabla; si su recurrencia vinculada sigue activa, sus instancias siguen (en uno pagado, con el aviso `paidRule` de la 009). Sus abonos no anulados siguen en lo real de su mes.
- **Abonos:** los eventos de abono no anulados del mes, en su fila, que no es gasto: no entran en «salió» ni en la diferencia. Los abonos planeados siguen en «otro» de la Distribución mensual (35.7).
- **Aportes:** nunca son salidas (DEC-G04). Lo apartado y lo retirado excluyen los movimientos anulados y los usos (un uso es parte de un gasto con meta, que ya cuenta en «salió»).
- **Fechas:** cada fuente cae en su mes por su fecha en `America/Bogota` (`transaction_date`, `entry_date`, `effective_date`). En el mes en curso, lo real cuenta hasta hoy; un movimiento con fecha posterior (la 002 lo permite) se lista aparte y no suma. Los abonos (009 FR-031) y los aportes y retiros (Metas) no admiten fecha futura.
- **Coherencia (F188-01): una sola sentencia.** Hay datos que dependen unos de otros (cada instancia y el reparto de su versión; cada vínculo meta–cuenta y el saldo de su meta; la fuente de cada cuota y el vínculo entre el crédito y su recurrencia). Por eso `cash_flow_month` **compone dentro de la misma sentencia**, con una sola instantánea y un único `today` (como ADR-021), las lecturas existentes (`recurring_occurrences_between`, `credits_screen`, `net_worth_screen`, funciones `stable security invoker`) sin redefinir sus contratos, y une a cada instancia los datos de **su versión exacta** por `rule_id + version_no` (pagador, reparto, texto de la condición; la versión fijada si la tiene, ADR-016 §2). Si alguna parte quedara fuera de la sentencia, el servidor comprueba la coherencia antes de calcular (por ejemplo, que cada `version_no` esté entre las versiones devueltas), relee una vez lo que falta y, si sigue sin casar, muestra un estado de error claro. **Nunca** sustituye una versión por otra en silencio ni muestra cifras parciales. Sin Realtime ni transacciones distribuidas.
- **Lo que falta de un compromiso con fin:** las cuotas y la última salen de la proyección de la 007 por regla, con sus límites efectivos (versiones, pausas, omisiones, número de cuotas, fecha final y fin a mano). Flujo no calcula la última cuota por su cuenta.
- **Disponibilidad:** la foto vigente de `net_worth_screen`, su disponibilidad y su vencimiento (ADR-023 §8), sin recalcular. Las otras deudas y los créditos no forman parte de los grupos.
- **Metas vinculadas:** `goal_balance`; el vínculo no resta nada de nada.

### 5. Contexto y privacidad (C-2; 28.11)

- Un dato de Yo (ingreso, gasto privado, recurrencia privada, aporte, cuenta, meta o gasto esencial) solo lo lee su dueño. Nosotros usa solo lo compartido.
- **En Yo, «tu parte de lo de Nosotros» va aparte y nunca se suma** a lo propio, como ADR-022 §7 y ADR-023 §6. Incluye la parte real (asignaciones guardadas), la parte prevista de Recurrentes (reparto de la versión de cada instancia, extremo por extremo en los rangos, con `splitAmount`), la parte de las cuotas de la tabla de los créditos de Nosotros (su responsabilidad, con `creditShares`), los aportes propios a metas compartidas, confirmados y programados, y la parte de cada grupo de disponibilidad por participación (`netWorthShares`). Los tres repartos usan el mayor residuo con el desempate de ADR-002 (nota 20.8), y en cada línea las partes de los dos suman exactamente lo de Nosotros.
- La lectura nueva da **el mismo error** para un contexto ajeno que para uno inexistente. Las lecturas de Nosotros son idénticas byte a byte con y sin lo privado de cada uno.
- Nosotros dice «sin ingresos compartidos registrados»: el ingreso compartido queda fuera de v1 (C-11).

### 6. Lo único que se guarda: dos tablas pequeñas

Con C-9 y C-10 (40.9 y 40.10), y sin columnas nuevas en tablas existentes:

- **Vínculo meta–cuenta:** una meta, a lo sumo una cuenta de clase `account` **del mismo contexto** (trigger), con versión. Informativo: no mueve dinero, no cambia el ledger ni el saldo. Desvincular deja la cuenta en nulo y sube la versión: la fila no se borra. Cada escritura bloquea la meta (`FOR UPDATE` sobre `savings_goals`) antes de validar; con versión esperada nula y un vínculo ya existente, se rechaza sin escribir.
- **Gasto esencial declarado:** un importe mensual por contexto (dueño XOR pareja), `> 0`, múltiplo de 100, con fecha y autor. **De solo inserción**; rige la más reciente. Rige la más reciente por `declared_on`, luego `created_at` y luego `id` (el mayor). Declarar exige la declaración vigente vista; si cambió, se rechaza sin escribir (concurrencia en Nosotros). La comparación va bajo `pg_advisory_xact_lock` por contexto, que cubre también el caso sin ninguna declaración previa.

Tres escrituras (vincular, desvincular, declarar), `security definer`, propiedad de `juntia_writer`, sin `BYPASSRLS` ni `service_role`, con la idempotencia resuelta **antes** de cualquier validación y auditoría de solo inserción (ADR-013). Ninguna escribe en `transactions`, el ledger de metas, Recurrentes, presupuestos, distribución, créditos ni patrimonio.

### 7. Cobertura teórica (C-10)

`⌊10 × Σ goal_balance(metas de tipo emergency activas del contexto) ÷ gasto esencial vigente⌋`, en décimas de mes, **truncado**, en enteros. Sin gasto esencial declarado o sin metas de emergencia, no hay cifra. La cobertura de Nosotros usa solo metas y gasto esencial de Nosotros. El gasto esencial no se deriva del historial.

### 8. Frescura (C-13; 28.16)

Los saldos usan los umbrales de la 010 por tipo (`isSnapshotStale`), sin cambiarlos; un saldo desactualizado **sigue sumando** en su grupo, con su fecha, y el grupo dice cuántos lo están. El gasto esencial declarado se desactualiza a los **90 días**: la cobertura se sigue mostrando, marcada. Los umbrales son constantes versionadas en el dominio. Los avisos son solo dentro de la app.

### 9. Contrato de salida para Proyecciones y escenarios

- **Las fuentes del flujo de un mes**, en una función pura del dominio, por contexto: lo real, lo previsto con su forma, los abonos y los compromisos con fin con su última cuota.
- **La disponibilidad declarada** de cada cuenta, con su fecha, su grupo y sus metas vinculadas, y **la cobertura teórica** con su gasto esencial.
- **La política de §3**, que Proyecciones amplía con ADR-i. Un saldo acumulado entre meses, un margen previsto o una fecha de déficit solo pueden existir allí, como simulación con supuestos visibles.

Ninguna spec reimplementa el cálculo del flujo, ni el de los créditos (ADR-022 §10), ni el del patrimonio (ADR-023 §8).

### 10. Inventario de lo nuevo

Dos tablas controladas, cada una con RLS, funciones de escritura, idempotencia, auditoría, exportación (lo propio y lo de Nosotros, nunca lo privado del otro), borrado de cuenta (`scope.sql` y `closure.sql`), copia y ensayo de restauración; si el trigger de solo inserción lo exige, con el patrón de carga de la 010, sin suspender triggers. Dos lecturas nuevas: `cash_flow_month` y `cash_flow_export` (ver la nota del 13 de diciembre). La nota de ADR-013 que las lista la escribe el PR A. Con datos reales en producción (34.28), la migración exige copia previa real y el «sí» de un fundador (32.4).

**Nota del 13 de diciembre de 2026 (precisión de implementación del PR A, #191).** La exportación necesita la historia completa de las declaraciones del gasto esencial y de los vínculos meta–cuenta (FR-096). `cash_flow_month` solo devuelve la declaración vigente. Por eso el PR A añade una segunda lectura, `public.cash_flow_export()`. Es `stable security invoker` con la RLS de quien exporta, solo para `authenticated`, y devuelve lo propio y lo de Nosotros, nunca lo privado del otro, con las personas como me/partner. No cambia ninguna decisión de este ADR. El PR A añade también un índice parcial sobre una tabla de la 007, `recurring_occurrence_links(transaction_id) where superseded_at is null`, que no cambia su contrato.

## Evidencia

Casos sintéticos F1 a F11 en `specs/011-flujo-liquidez/contracts/casos-sinteticos.md`, con su resultado esperado calculado aparte, más pruebas de propiedad: lo previsto y lo real nunca se combinan; los rangos se suman extremo por extremo; una cuota tiene una sola fuente; las partes de Nosotros suman exactamente su total; ninguna métrica cambia; el resultado es determinista y sin flotantes. **Sin contraste externo**: no hay un algoritmo que contrastar con un banco.

## Verificación pendiente [V]

| # | Qué | Cuándo |
| --- | --- | --- |
| V1 | F1 a F11, con sus variantes (F1b, F1c, F3b, F2b, F11a a F11f), coinciden al peso (y al decimal truncado) en el dominio | Pruebas del dominio |
| V2 | Ninguna cuota se cuenta desde dos fuentes en una misma cifra, también al vincular y desvincular la recurrencia: las cuotas de la tabla nunca entran en el total de Recurrentes y una recurrencia no vinculada con la misma cuota lleva el aviso (F3b); lo que falta de un compromiso con fin no se suma entre compromisos ni se resta de nada (F11); ningún abono entra en «salió» ni en la diferencia (F1b) y ningún aporte es salida; lo registrado con fecha futura no suma (F1c); cada instancia usa su versión exacta (F2b) y una edición de la recurrencia entre dos lecturas no mezcla versiones (F188-01) | Pruebas del dominio e integración |
| V3 | RLS (también la versión exacta y la condición de una regla privada): ningún dato de Yo es legible por la otra persona, también por lo previsto, recuentos, vínculos, errores o exportación; las lecturas de Nosotros son idénticas con y sin lo privado | pgTAP e integración |
| V4 | Las dos escrituras: mismo contexto, idempotencia antes de validar, versión o declaración vigente, el bloqueo de cada una (la meta con `FOR UPDATE`; el contexto con `pg_advisory_xact_lock`), desvincular sin borrar la fila, el mismo error para un id ajeno que para uno inexistente, rechazo sin escribir ni auditar en una llamada directa inválida, y ninguna inserción en otras tablas | pgTAP e integración |
| V5 | Con Flujo y sin él, las métricas de §5.1, DEC-G04, los presupuestos, la distribución, Recurrentes, las metas, los créditos y el patrimonio dan exactamente lo mismo; el borrado de cuenta y la restauración cubren las tablas nuevas | Integración y ensayo de restauración |
| V6 | El copy no usa los términos prohibidos de §3, y los fundadores explican sin ayuda por qué lo previsto y lo real no se suman, por qué «a la vista» no es disponible y por qué la cobertura es teórica; la diferencia de Yo lleva siempre su rótulo de alcance (SC-005, SC-007) | Prueba de copy y verificación humana |

## Consecuencias

- **Lo bueno:** responde las dos preguntas sin una cifra nueva que pueda leerse como «te alcanza»; ninguna métrica cambia; las fuentes se leen de su motor sin duplicarlo; la política de DEC-R17 queda escrita y Proyecciones parte de ella.
- **Lo malo:** la persona hace la suma si la quiere; lo previsto es tan completo como Recurrentes, y la disponibilidad tan fresca como sus fotos; en Yo no se ve como salida propia lo que se pagó por la pareja (C-1 (a)); el ingreso compartido sigue sin representarse.
- **Lo que queda abierto:** ADR-j (ingreso compartido) y la rentabilidad de los inmuebles de inversión (C-12), para después; ADR-i (Proyecciones), que amplía la política de §3; `net_cash_outflow`, si algún día se decide, con su ADR de métricas.

## Alternativas consideradas

- **Flujo por caja de cada persona** (C-1 (b)): exige implementar `net_cash_outflow` y decidir las liquidaciones; es un ADR de métricas.
- **Un cierre estimado del mes** (C-4 (b), (c)): una predicción con aspecto de dato; viola la 29.4 y DEC-R17 sin política de proyección.
- **Margen previsto** (C-5 (b)): se lee como «te alcanza».
- **Una sola cifra «a la vista»** (C-8 (c)): número héroe que se lee como «disponible».
- **Lo que falta a la constructora como deuda:** ya descartado por la 010 (FR-036): el inmueble cuenta lo pagado y restar lo pendiente lo descontaría dos veces.
- **Un total de todos los compromisos con fin** (C-15 (c)): se lee como una deuda total y compite con el patrimonio.
- **Sumar las cuotas de la tabla al «fijo» de Recurrentes:** con una recurrencia no vinculada que repite la cuota (creada aparte o desvinculada), la misma cuota caería dos veces en una cifra; separarlas en su línea lo evita sin adivinar qué recurrencia corresponde a qué crédito (A1).
- **Meter los abonos en «salió»:** un abono no es gasto (C-6); en la diferencia se leería como consumo.
- **Calcular el flujo en SQL:** reimplementaría la expansión por versiones y la tabla de la 009 en PL/pgSQL.
- **Gasto esencial derivado del historial** (C-10 (b)): Juntia decidiría qué es esencial; es de Estadísticas y sugerencias.
- **Guardar el flujo calculado:** una segunda fuente de verdad que se desincroniza con cada movimiento o instancia.

## Referencias

- Maestro §2.4, §5.1, §5.2, DEC-R17 (§2 y §5.3), §5.6 (DEC-G01, DEC-G04), §7.3, §15.3, §15.5; decisiones 28.9, 28.11, 28.12, 28.16, 29.4, 32.2 a 32.4, 34.6 (P-10), 34.27, 34.28, 35 y 37
- `specs/011-flujo-liquidez/spec.md` y `clarify-preguntas.md` (C-1 a C-15)
- ADR-002, ADR-010, ADR-013, ADR-016, ADR-017, ADR-018, ADR-021, ADR-022, ADR-023
- `docs/propuestas/analisis-planificacion-financiera.md` §6 (ADR-f, ADR-g, ADR-h, ADR-i, ADR-j)
