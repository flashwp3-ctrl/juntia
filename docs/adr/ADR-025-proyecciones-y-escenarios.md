# ADR-025 — Proyecciones y escenarios: capa de simulación calculada al leer, escenarios como supuestos y la política de DEC-R17 ampliada

**Estado:** **Aceptado** (13 de diciembre de 2026, GO definitivo de GPT sobre el PR #192, HEAD `3618c9a`), en el mismo PR y antes de su merge (ADR-012). Propuesto el mismo día en el PR documental de la spec 012 (decisión 34.27.6). Es el **ADR-i** del análisis (`docs/propuestas/analisis-planificacion-financiera.md` §6), con la parte de **ADR-g** (privacidad) y de **ADR-h** (frescura) que toca a esta capa. Amplía, **solo dentro de la ruta de Proyecciones**, la política de inferencia de ADR-024 §3, como ADR-024 §3 («Ampliación futura») y §9 prevén, y **también ADR-017 §3**, porque el saldo proyectado combina un saldo declarado con lo previsto (§5). ADR-024 §3 y ADR-017 §3 llevan una nota que remite aquí. **Aplica Clarify**: las dieciséis preguntas de la spec (C-1 a C-16, `specs/012-proyecciones-escenarios/clarify-preguntas.md`), respondidas el 13 de diciembre de 2026 por los fundadores, todas en la opción (a) (literal de Alejandro: «si a todas nos vamos con lo recoemndado [recomendado]»; maestro, decisión 43). No tiene propuestas `[P]` propias. **Alcance:** la spec 012.

**Cómo leer este ADR.** Decide **arquitectura**: qué se calcula, de qué fuentes, qué cifras pueden existir y con qué rótulo, qué se guarda y cómo se protege. Lo de producto está en la decisión 28 (28.3, 28.11, 28.12), la 22.9, la 35.6, la 40.12 y las respuestas de Clarify. `[V]` es una verificación pendiente (maestro §15.9). Los nombres de tablas, columnas y funciones son **de trabajo**: el Plan los fija. **Todos los importes de los ejemplos son ficticios.**

## Contexto

La spec 012 responde «si las cosas siguen como están, ¿cómo evolucionarían el saldo, las deudas, el patrimonio y las metas?» y «¿qué cambia si hacemos esto otro?» (abonar al crédito o invertir, comprar un inmueble sobre planos, un viaje o una boda, varias metas a la vez, un cambio de ingreso). Todas las piezas ya existen: lo previsto de Recurrentes (ADR-016 a ADR-018), las metas (ADR-010), los créditos y su motor (ADR-022), las cuentas, los bienes y el patrimonio (ADR-023) y las reglas del flujo de un mes (ADR-024).

Cuatro reglas vigentes limitan lo que se puede mostrar:

- **DEC-R17:** ninguna afirmación de disponibilidad sin datos y una política de inferencia explícita. ADR-024 §3 la fijó como «describir, no inferir» y dejó a esta spec las únicas cifras que la exceden: **saldo acumulado, margen y fecha de déficit**, solo como simulación con supuestos visibles (ADR-024 §9).
- **28.12:** las proyecciones son **simulaciones deterministas con supuestos visibles**, nunca predicciones.
- **22.9:** nada se extrapola del historial; eso es de Estadísticas y sugerencias.
- **ADR-017 §2 y §3:** un rango no se colapsa en un punto; fuera de las rutas que lo amplían, lo previsto no se combina con lo real.

**Lo que no se puede romper:** las métricas de §5.1 y DEC-G04, DEC-G05 (las metas no rinden), los presupuestos (ADR-004), el ledger de metas (ADR-010), Recurrentes, la distribución (ADR-021), los créditos (ADR-022), el patrimonio (ADR-023), el flujo (ADR-024), el dinero en unidades menores (ADR-002), el acceso a datos (ADR-013) y la privacidad de la 28.11.

## Decisión

### 1. Una capa de simulación calculada al leer

La proyección **no se guarda**: la calcula el dominio (`src/domain/projections/`, sin React, SDK ni base de datos, §7.2) cada vez que se lee, a partir de lo registrado y de los supuestos guardados. **Ninguna** cifra de esta capa es una métrica de §5.1 ni cambia otra: con Proyecciones y sin ella, todas las métricas, presupuestos, metas, créditos, patrimonio y flujo dan exactamente lo mismo. **Ninguna cifra proyectada sale de la ruta** (FR-004): ni Inicio, ni Plan, ni Flujo, ni notificaciones.

### 2. La base y sus fuentes (C-1, C-2, C-3, C-6)

La **base** de un contexto es lo registrado, proyectado sin cambios, más tres supuestos que la persona escribe:

- **Fuentes**, por los contratos de salida y sin reimplementar ningún motor: las instancias sin resolver de `recurring_occurrences_between` con los datos de su versión exacta, clasificadas mes a mes con las funciones puras de `src/domain/cash-flow/` que sirven para cualquier mes (`forecast`, `forecastShare`, `tableInstallments`, `b2`, `occurrenceViewerPart`; ADR-024 §9). `cashFlow` y `cashFlowMonth` no, porque solo llegan al mes en curso + 12. Los créditos con `buildSchedule`, `creditSchedule` y `creditBalanceAt` (ADR-022 §10); las cuentas, los bienes y las otras deudas del patrimonio a una fecha (ADR-023 §8); las metas con su saldo y sus aportes programados.
- **Punto de partida** (C-3): la suma de los saldos vigentes de los grupos de disponibilidad que la persona elige (por defecto, «a la vista»), con su fecha más antigua.
- **Otros gastos del mes** (C-2): un importe o un rango escrito por la persona para lo que no está en Recurrentes. Sin él, la base lo dice con un aviso. **Nunca** se deriva del historial (22.9).
- **«Tu parte» de lo de Nosotros** (C-6), en Yo: restada del saldo como supuesto visible, que se puede quitar.

Una cuota de crédito tiene **una sola fuente** (la regla de ADR-024 §4) y, con un ajuste sobre el crédito, la de §4 de este ADR. Los aportes a metas no bajan el saldo: van a la meta, y lo apartado va en su línea. En Nosotros solo cuentan los aportes de los ajustes; los programados de cada uno son privados y, en su Yo, van en «tu parte» (ADR-018).

### 3. El cálculo, mes a mes y en enteros (C-4, C-5)

1. **Mensual**, del mes en curso hasta el horizonte: de 1 a 60 meses, 12 por defecto. **La ventana del mes en curso es la de lo previsto de la 011:** las instancias sin resolver desde el día 1 (también las vencidas, rotuladas) y las cuotas de la tabla desde hoy. Después del horizonte solo se resume lo que tiene fin: cada crédito, cada ajuste en cuotas y cada recurrencia con fecha final o número de cuotas, leída por regla.
2. **Banda**: cada rango se suma extremo por extremo; el saldo tiene un valor bajo y uno alto, nunca un punto medio (ADR-017 §2). Los desconocidos y los condicionales no se suman, salvo un ajuste que los incluya con un importe.
3. **Saldo** *m* = saldo *m−1* + entradas − salidas de *m*; deudas, bienes, patrimonio y metas, con las definiciones de `specs/012-proyecciones-escenarios/data-model.md` («Cifras derivadas»).
4. **Créditos**, reales o supuestos, con el motor de ADR-022 sin cambios: tasa mensual de §3.1, interés redondeado al peso, cuota teórica de §3.5, la última cuota absorbe el residuo, tope de 480 cuotas, abonos sin prorrateo (35.10). Los abonos de un escenario van a `buildSchedule` como eventos simulados: varios únicos, recortados al saldo de su fecha si lo pasan (a la vista), y como mucho un mensual por crédito y escenario (`simulateCredit` solo admite uno). La tabla se arma una vez por crédito y escenario. Un crédito supuesto es una entrada del motor sin fila en la base, desembolsada el mes anterior a su primera cuota.
5. **Rendimiento y valorización** (C-9): solo con una **tasa efectiva anual escrita por la persona**, convertida a mensual con la misma conversión de ADR-022 §3.1 y aplicada al cierre de cada mes posterior al mes de la fecha, **truncando al peso**. Sin tasa, el bien o la inversión mantienen su valor. Juntia **no propone ninguna tasa**. Es un supuesto de una **inversión supuesta** o de un **bien**, no de una meta: DEC-G05 no cambia y ninguna meta rinde.
6. **Determinista**: las mismas entradas y el mismo `today` dan el mismo resultado; sin flotantes en el camino del dinero ni de las tasas.

### 4. Un escenario es una capa de supuestos (C-8, C-11, C-13, C-14)

- Un escenario **no copia** la base: guarda solo sus ajustes, que se aplican sobre la base **del momento en que se lee**. Si los datos cambiaron, el resultado cambia; un ajuste cuyo elemento ya no existe queda «sin efecto», visible.
- **Lista cerrada de ajustes** (FR-061): los diez de C-8 (a) (cambiar o quitar un ingreso; un ingreso nuevo; incluir un ingreso condicional o desconocido con un importe; un gasto único o en cuotas; un gasto mensual nuevo, o cambiar o quitar uno; un abono extra a un crédito; un crédito supuesto, con su desembolso; un aporte a una meta; un bien supuesto o el valor supuesto de un bien; invertir) y **el cambio de un supuesto de la base** («otros gastos del mes» o «tu parte», solo en Yo), que cumple la promesa del ejemplo de C-2 (a). Con una **matriz por tipo y por contexto**: en Nosotros no valen los ingresos, invertir ni el cambio de supuestos. Nada de ajustes libres por mes.
- **Un crédito con recurrencia vinculada y un ajuste:** desde la fecha del primer ajuste sobre ese crédito, su cuota sale de la tabla simulada y las instancias de la recurrencia vinculada desde ese día se suprimen. Así un «reducir cuota» no sigue restando la cuota vieja, ni un crédito saldado sigue proyectando cuotas.
- **Dos ajustes sobre lo mismo:** sobre una misma recurrencia sus periodos no se cruzan (se rechaza); sobre un mismo supuesto de la base o un mismo bien, rige desde su fecha el más reciente y dos con la misma fecha se rechazan. Los demás se suman.
- **Sin punto de partida** (en Yo) no hay saldo ni total de patrimonio proyectado: los componentes se muestran por línea; nunca se supone $0.
- **Fechas pasadas:** al guardar, la fecha se valida solo en los ajustes nuevos o cambiados; al leer, un ajuste único vencido queda «ya pasó, sin efecto», y uno mensual o en cuotas se aplica desde hoy.
- Un **inmueble de inversión** (40.12) entra como bien y su arriendo como ingreso añadido; **no** se calcula rentabilidad (C-11).
- Hasta **10 escenarios por contexto**, con nombre y horizonte; la **comparación** es de la base con hasta dos escenarios, con la diferencia descrita por línea y extremo, **sin veredicto ni orden**.
- **A qué apunta un ajuste** (FR-066; 28.11): en Nosotros, solo a elementos de Nosotros; en Yo, a los propios y, de los de Nosotros que su dueño puede leer, solo a un crédito (abono) o a una meta (aporte). Un abono de Yo a un crédito de Nosotros baja el saldo de esa persona por el importe completo y su parte de la deuda según `creditShares`; la diferencia se muestra en la línea «aportado a lo de Nosotros». Las referencias **no llevan FK**: se validan al escribir un ajuste nuevo o cambiado (uno sin cambios se conserva aunque su elemento haya desaparecido), nunca bloquean borrar o archivar el elemento, y la lectura no distingue «borrado» de «sin acceso».

### 5. La política de DEC-R17, ampliada dentro de la ruta: «simular con supuestos visibles»

**Solo dentro de la ruta de Proyecciones** se permiten, además de las cifras de ADR-024 §3:

| Cifra | Rótulo obligatorio |
| --- | --- |
| Saldo proyectado al cierre de cada mes (banda) | «proyectado» o «con estos supuestos»; el punto de partida con su fecha; la banda como rango |
| Flujo de cada mes de la proyección (entradas − salidas, banda) | «proyectado», con los supuestos a la vista |
| Mes en que el saldo proyectado baja de $0 | «con estos supuestos, el saldo bajaría de $0 en …»; nunca «déficit» como hecho ni «no te alcanza» |
| Deuda proyectada por crédito; intereses de la tabla | «según la tabla del crédito», «proyectado» |
| Patrimonio proyectado | «proyectado», con sus componentes |
| Mes en que una meta llegaría a su objetivo | «con estos aportes, llegaría en …» |
| Valor de un bien o de una inversión supuesta con tasa | «con la tasa que escribiste», la tasa a la vista |
| Diferencia de un escenario frente a la base | «frente a la base», por línea, sin calificarla |

**Siguen prohibidos**, también dentro de la ruta: «disponible», «libre», «te alcanza», «puedes gastar», «capacidad de pago», «recomendado», «mejor opción», «conviene», cualquier ganador en una comparación, cualquier tasa propuesta por Juntia, cualquier predicción presentada como hecho y cualquier consejo de gastar, ahorrar, invertir, abonar o vender. **Los supuestos están siempre a la vista**, sin abrir nada (FR-100). Los avisos son descriptivos y solo dentro de la ruta (C-15).

**Esta tabla amplía también ADR-017 §3** dentro de la ruta: el saldo proyectado suma un saldo declarado y lo previsto, mes a mes. Es la única combinación de lo previsto con otra cifra que existe, y siempre con sus supuestos a la vista.

**Fuera de la ruta**, ADR-024 §3, ADR-017 §3 y la 22.9 siguen exactamente igual.

### 6. Contexto y privacidad (C-6, C-7; 28.11)

- **Yo** proyecta los datos de la persona y, como supuesto aparte, «tu parte» de lo de Nosotros.
- **Nosotros** proyecta solo lo compartido: gastos, créditos, bienes, cuentas y metas de la pareja. **Sin saldo proyectado** mientras no exista el ingreso compartido (28.9; ADR-j): lo dice en lugar de mostrar un saldo que solo baja, con el supuesto visible de que lo pagan desde sus cuentas de Yo, donde no se resta aquí. El patrimonio de Nosotros que sube por esos pagos nunca se presenta sin ese supuesto. Un crédito supuesto de Nosotros se reparte por responsabilidad, 50/50 por defecto.
- Un escenario de Yo nunca se muestra a la pareja; un escenario de Nosotros solo usa lo compartido. **Los escenarios no cruzan contextos**: un escenario de Nosotros no cambia el Yo de nadie, y uno de Yo que abona a un crédito de Nosotros no cambia la base de Nosotros.
- Ningún dato de Yo es legible por la otra persona, tampoco por recuentos, errores, la diferencia entre escenarios o la exportación; las lecturas de Nosotros son idénticas byte a byte con y sin lo privado de cada uno.

### 7. Lo único que se guarda: supuestos, en cuatro tablas pequeñas

`projection_base_assumptions` (solo inserción, con la fecha del servidor; la vigente es la última), `projection_asset_payment_marks` (C-10: qué recurrencia de cuotas sube el valor de qué bien), `projection_scenarios` y `projection_adjustments` (`specs/012-proyecciones-escenarios/data-model.md`). **Nunca resultados.** Ninguna escritura de esta capa escribe en tablas de otras specs. Cuatro escrituras con idempotencia resuelta antes de validar, versión esperada o declaración vigente vista, el bloqueo de cada una, auditoría y el mismo error para un id ajeno que para uno inexistente. Una lectura nueva, `projection_inputs`, que compone las existentes en una sola sentencia con un único `today`, sin redefinirlas.

### 8. Frescura (28.16)

El punto de partida usa los umbrales de la 010 (`isSnapshotStale`) sin cambiarlos: un saldo viejo sigue contando, con su fecha, y la base lo avisa. Los supuestos de la base muestran su fecha. Un escenario guardado se recalcula siempre con los datos de hoy (SC-008).

### 9. Inventario de lo nuevo

Cuatro tablas controladas, cada una con RLS, funciones de escritura, idempotencia, auditoría, exportación (lo propio y lo de Nosotros, nunca lo privado del otro ni cifras calculadas), borrado de cuenta (`scope.sql` y `closure.sql`), copia y ensayo de restauración; si el trigger de solo inserción lo exige, con el patrón de carga de la 010, sin suspender triggers. La nota de ADR-013 la escribe el PR A. La migración exige copia previa real y el «sí» de un fundador (32.4).

### Precisiones del checkpoint T004 (14 de diciembre de 2026)

Con los casos E1 a E10 al peso en el dominio, GPT dio GO al checkpoint del PR A (#197, HEAD `aa08570`) con dos precisiones. No cambian ninguna cifra de E1 a E10.

- **La fuente de una cuota cambia por período mensual** (precisa el punto «Un crédito con recurrencia vinculada y un ajuste» de §4). El corte es el mes de la primera cuota **programada** del crédito posterior a la fecha del primer ajuste (la del mismo día va antes que el abono, ADR-022 §4), aunque la simulación elimine esa cuota por amortización completa. Desde ese mes se suprimen las instancias de la recurrencia vinculada y cuentan las filas de la tabla simulada, salvo en un mes cuya instancia ya esté resuelta. La misma regla rige «tu parte» en Yo. Sustituye «las instancias desde ese día se suprimen», que con días distintos contaba un mes dos veces o ninguna (casos E5f a E5i y E9c).
- **Un importe nuevo de un gasto compartido «por importes»** se reparte en la proporción exacta de los importes de la versión de la instancia, en `bigint` y con mayor residuo, cada extremo de un rango por separado (E6d). La recurrencia y los motores existentes no cambian.
- **Menores, confirmadas:** «otros gastos del mes» rige desde el mes siguiente al de hoy (FR-012) y, en un escenario, desde el mes de su fecha; el abono mensual simulado se mantiene hasta saldar el crédito, sin fecha final en v1; el importe de un gasto en cuotas es el total y los pesos sobrantes van a las primeras; el aviso de lo apartado y el de cuotas que no suben ningún bien son los de `specs/012-proyecciones-escenarios/contracts/casos-sinteticos.md`.

## Evidencia

Casos sintéticos E1 a E10 en `specs/012-proyecciones-escenarios/contracts/casos-sinteticos.md`, con su resultado esperado calculado aparte con un script de enteros que reproduce primero las fixtures S1, S2, S3 y S8 de la 009 al peso. Pruebas de propiedad: la banda nunca se colapsa; los aportes no bajan el saldo; una cuota tiene una sola fuente; las partes suman su total; la base es igual con y sin escenarios guardados; ninguna métrica cambia; el resultado es determinista y sin flotantes. **Sin contraste externo**: el motor del crédito ya tiene el suyo (36.1) y no cambia.

## Verificación pendiente [V]

| # | Qué | Cuándo |
| --- | --- | --- |
| V1 | E1 a E10, con sus variantes, coinciden al peso en el dominio | Pruebas del dominio |
| V2 | Ningún peso se cuenta dos veces (una cuota, una fuente, también con un ajuste sobre un crédito vinculado, E5c y E5d; los aportes fuera del saldo; «tu parte» en su línea; el abono de Yo a Nosotros con su línea, E9b); la banda nunca se colapsa; cada instancia usa su versión exacta y una edición entre dos lecturas no mezcla versiones | Pruebas del dominio e integración |
| V3 | RLS: ningún supuesto, marca, escenario ni ajuste de Yo es legible por la otra persona, tampoco por recuentos, errores, diferencias o exportación; las lecturas de Nosotros son idénticas con y sin lo privado (E9) | pgTAP e integración |
| V4 | Las cuatro escrituras: a qué puede apuntar cada ajuste, matriz de columnas por tipo y por contexto, fechas validadas solo en ajustes nuevos o cambiados, topes (10 escenarios, 30 ajustes, 60 meses, 480 cuotas), idempotencia antes de validar, versión, bloqueo, el mismo error para un id ajeno y rechazo sin escribir ni auditar en una llamada directa inválida; ninguna inserción en otras tablas | pgTAP e integración |
| V5 | Con Proyecciones y sin ella, todas las métricas y lecturas existentes dan exactamente lo mismo; el resultado se recalcula al leer; el borrado de cuenta, la exportación y la restauración cubren las tablas nuevas | Integración y ensayo de restauración |
| V6 | El copy no usa los términos prohibidos de §5 y cada cifra lleva su rótulo; los fundadores explican sin ayuda por qué es una simulación, qué supuestos usa, por qué hay una banda y por qué «abonar o invertir» no tiene ganador (SC-005 a SC-007) | Prueba de copy y verificación humana |

## Consecuencias

- **Lo bueno:** responde las preguntas de planificación (propuesta, bloque D) con lo que ya existe, sin reimplementar motores ni cambiar una métrica; la simulación queda separada de los hechos por ruta, rótulo y patrón; la política de DEC-R17 queda completa y escrita.
- **Lo malo:** la proyección es tan completa como lo registrado y tan fresca como las fotos; «otros gastos» depende de lo que la persona escriba; Nosotros no tiene saldo proyectado hasta el ingreso compartido; sin historial, no hay sugerencias.
- **Lo que queda abierto:** ADR-j (ingreso compartido) y una proyección de Nosotros con saldo; la rentabilidad de los inmuebles de inversión; Estadísticas y sugerencias (28.3), que no reimplementa esta proyección si llega.

## Alternativas consideradas

- **Extrapolar el historial** (C-1 (c), C-2 (b)): Juntia inventaría un supuesto que la persona no ve escrito; choca con la 22.9.
- **Una sola línea** (solo el borde bajo, C-4 (b), o un punto medio): esconde la incertidumbre de los rangos o inventa precisión (ADR-017 §2).
- **Guardar resultados** (C-13 (c)): una segunda fuente de verdad que se desincroniza con cada dato.
- **Escenarios como copias de la base:** se desincronizan; los ajustes sobre la base de hoy no.
- **Ajustes libres por mes:** una hoja de cálculo sin protección contra el doble conteo.
- **Tasas por defecto de Juntia:** serían una recomendación de inversión.
- **Sin tasas** (C-9 (b)): «invertir» quedaría siempre al 0 % y la comparación «abonar o invertir» no respondería nada.
- **Un ganador en «abonar o invertir»:** consejo financiero, prohibido por DEC-R17.
- **Calcular en SQL:** reimplementaría la expansión de recurrencias, el motor del crédito y el patrimonio en PL/pgSQL.
- **Saldo proyectado en Nosotros** (C-7 (b), (c)): una entrada supuesta o tomada de la Distribución se leería como el ingreso compartido, que aún no existe (ADR-j); sin entrada, un saldo que solo baja sería una alarma falsa.
- **Avisos fuera de la ruta** (C-15 (c)): una cifra simulada en Inicio o en notificaciones se leería como hecho.

## Referencias

- Maestro §2.4, §5.1, DEC-R17, §5.6 (DEC-G04, DEC-G05), §7.2, §15.3, §15.5; decisiones 22.9, 28.3, 28.9, 28.11, 28.12, 28.16, 28.18, 29.4, 32.2 a 32.4, 34.27, 34.28, 35.6, 35.10, 36.1, 36.3 y 40.12
- `specs/012-proyecciones-escenarios/spec.md`, `clarify-preguntas.md` (C-1 a C-16), `plan.md`, `data-model.md` y `contracts/casos-sinteticos.md`
- ADR-002, ADR-010, ADR-013, ADR-016, ADR-017, ADR-018, ADR-021, ADR-022, ADR-023, ADR-024
- `docs/propuestas/analisis-planificacion-financiera.md` §6 (ADR-g, ADR-h, ADR-i, ADR-j)
