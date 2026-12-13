# Flujo y liquidez (011) · preguntas de Clarify para los fundadores

> **Respondidas el 12 dic 2026: todas (a).** Literal de Alejandro, en nombre de los fundadores: «Sí, todas (a)». Registro en [spec.md](spec.md), «Session 2026-12-12 · Clarify», y en el maestro, decisión 40 (C-*n* es la 40.*n*). Este archivo queda como registro de lo que se preguntó y de las demás opciones.

12 de diciembre de 2026. Son las marcas `[NEEDS CLARIFICATION]` de [spec.md](spec.md), una por pregunta, con el mismo número (C-1 a C-15). Solo entra lo que no resuelven la decisión 28 (28.9, 28.11, 28.12), la 29.4, la 32, la 34.27, la 34.28, la 35 ni la 37. Todas son **propuestas `[P]`**: ninguna está decidida hasta que ustedes respondan (maestro §15.9). La primera opción de cada una es la recomendada. **Todas las cifras son ficticias** e inventadas aquí; ninguna sale de `docs/propuestas/`.

**Ya decidido, no se pregunta:**

- privado por defecto y sin «total del hogar»; los agregados de Nosotros solo usan lo compartido (28.11); el ingreso es privado en v1 (28.9; §7.3);
- nunca «disponible», «te alcanza» ni «puedes pagarlo» sin una política de inferencia explícita (DEC-R17); esta spec escribe esa política (ADR-024) para **describir**, no para afirmar disponibilidad;
- el total de gastos previstos de Recurrentes, con su forma (fijos y rangos por separado) y su rótulo, no es liquidez (29.4; ADR-017 §4);
- la cuota del crédito es un gasto real y ninguna métrica cambia (35.1); un abono es un evento del crédito, no un gasto (ADR-022); los abonos planeados siguen en «otro» en la Distribución mensual (35.7);
- el saldo de una cuenta es una foto declarada, sin transferencias como movimiento, y la disponibilidad de cada cuenta es un dato descriptivo de la 010 (37.1, 37.9, 37.12); las metas no se suman al patrimonio (37.6);
- las proyecciones con supuestos (saldo futuro, escenarios) son de la spec siguiente (28.12);
- método 34.27.6: un PR documental, uno o dos de implementación, Claude Design solo para patrones nuevos, ninguna spec E2E nueva (6 de 6).

**Cómo responder.** Como en la 009 y la 010, basta con una línea: «Sí, todas (a)», o las que cambien («todas (a) salvo C-7 (b)»). Las respuestas se registran en la spec («Clarifications») y, con su literal, en el maestro.

---

## Bloque 1 · El flujo del mes

**C-1 · ¿Qué es el flujo de cada contexto?** (FR-010 a FR-012)

- **(a) Recomendada. Cada contexto por separado.** El flujo de **Yo** es lo tuyo privado: tus ingresos, tus gastos privados y los abonos a tus créditos. El flujo de **Nosotros** es lo compartido: los gastos de la pareja por su importe completo y los abonos a los créditos de Nosotros; no tiene ingresos, porque el ingreso es privado. Las liquidaciones entre ustedes dos no son entradas ni salidas de ninguno.
- (b) Por caja de cada persona: lo que salió de tu bolsillo, incluidos los gastos compartidos que pagaste y las liquidaciones (el `net_cash_outflow` de §5.1).
- (c) Por consumo: tus gastos privados más tu parte de los compartidos.

*Por qué (a):* respeta Yo y Nosotros tal como ya funcionan, no mezcla lo privado con lo compartido y no necesita una métrica nueva. (b) es la métrica de caja que el maestro define pero nadie ha implementado, y obliga a decidir cómo entran las liquidaciones. (c) ya existe como «consumo personal» en Inicio y Análisis: repetirlo no responde «¿qué entró y qué salió?». *Costo de (a):* en Yo no se ve lo que pagaste por la pareja como salida tuya; se ve aparte (C-2).

**C-2 · En Yo, ¿cómo se ve lo de Nosotros?** (FR-072, FR-073)

- **(a) Recomendada. Aparte, sin sumarlo.** Yo muestra lo tuyo y, en un bloque separado y rotulado, «tu parte de lo de Nosotros»: tu parte de los gastos compartidos del mes (la que ya está registrada en cada gasto) y de los previstos (según el reparto de cada recurrencia, con los rangos extremo por extremo), y lo que aportaste a metas compartidas. Las dos cifras **no se suman**, como en Créditos y Patrimonio. Los abonos y las cuotas de la tabla de un crédito de Nosotros no entran en «tu parte»: se ven en Nosotros.
- (b) Yo suma lo tuyo y tu parte en una sola cifra, con el desglose debajo.
- (c) Yo muestra solo lo tuyo; lo de Nosotros se ve solo en Nosotros.

*Por qué (a):* es el mismo modelo de la 009 y la 010, y responde «¿cuánto de lo compartido me toca este mes?» sin mezclarlo con lo propio. (b) convierte un reparto en un número héroe. (c) obliga a cambiar de contexto para cada respuesta. *Costo de (a):* dos bloques en Yo.

**C-3 · ¿Qué entra en lo previsto de un mes?** (FR-013 a FR-017)

- **(a) Recomendada. Lo que ya está en Recurrentes y en Créditos, sin inventar nada:**
  - las instancias de Recurrentes **sin resolver** del mes: gastos e ingresos fijos o estimados; los ingresos condicionales (con su condición) y los de importe desconocido, listados aparte y **sin sumar**;
  - las cuotas de un crédito **sin** recurrencia vinculada, según su tabla, si vencen después de hoy;
  - los aportes programados a metas, aparte, porque ahorrar no es gastar.
  > *Precisión del 12 de diciembre de 2026 (GO condicionado de GPT, F188), sin cambiar la respuesta:* «si vencen después de hoy» se lee «si todavía no han vencido»: la cuota que vence hoy cuenta, como en Recurrentes (spec, FR-031).
- (b) Solo los gastos previstos de Recurrentes, como su total de hoy.
- (c) Como (a), y usar la base declarada de la Distribución mensual como el ingreso previsto.

*Por qué (a):* muestra lo que ya registraron, con su forma (fijo, rango, condicional) y sin colapsar un rango en un número. (b) deja fuera los ingresos, que son la mitad de «entra y sale». (c) mezcla una cifra que la persona declara para repartir con una previsión de movimientos, y contaría dos veces el ingreso que ya está en Recurrentes. *Costo de (a):* lo previsto solo es tan completo como Recurrentes.

**C-4 · ¿Se combinan lo previsto y lo real?** (FR-020, FR-022)

- **(a) Recomendada. No: lado a lado.** El mes en curso muestra **«ya pasó»** (lo registrado hasta hoy) y **«por confirmar»** (lo previsto que falta), en columnas separadas. Ninguna cifra los suma, los resta ni los compara.
- (b) Además, un «cierre estimado del mes»: lo que ya pasó más lo que está por confirmar.
- (c) Como (b), y además la diferencia de cada recurrencia entre lo previsto y lo registrado.

*Por qué (a):* la 29.4 prohíbe mezclar previsto y real, y DEC-R17 prohíbe inferir sin política; un «cierre estimado» sería una predicción con aspecto de dato. (b) y (c) son lo que hará Proyecciones, con sus supuestos a la vista. *Costo de (a):* la suma la hace quien mira, si quiere.

**C-5 · ¿Se muestra la diferencia entre lo que entra y lo que sale?** (FR-021)

- **(a) Recomendada. Solo en lo real, descrita.** Por ejemplo: «En diciembre entraron $5.465.523 más de lo que salió», o «salió $300.000 más de lo que entró», en tono neutro. En lo previsto, nunca.
- (b) También en lo previsto: «se espera que entre $X más de lo que sale».
- (c) Nunca: solo los totales de cada lado.

*Por qué (a):* lo real es un hecho y la diferencia es aritmética sobre lo registrado; en lo previsto sería un «margen» que se lee como «te alcanza». (c) obliga a restar a mano un dato que no tiene riesgo. *Costo de (a):* la diferencia no dice dónde está ese dinero; para eso está «Dónde está el dinero».

**C-6 · ¿Cómo entran las cuotas y los abonos de los créditos?** (FR-030 a FR-033)

- **(a) Recomendada. Una sola fuente por cuota.** Si el crédito tiene una recurrencia vinculada a su cuota (009), la cuota sale de la recurrencia; si no, de la tabla del crédito, con el rótulo «según la tabla del crédito». **Nunca de las dos.** Un abono extraordinario registrado es una salida aparte del mes, que no es gasto. Los abonos planeados siguen como «otro» en la Distribución mensual.
- (b) Solo las recurrencias: un crédito sin recurrencia no muestra cuota prevista.

*Por qué (a):* el crédito de libre inversión sin recurrencia también tiene cuota el mes que viene, y la tabla ya la sabe. (b) es más simple, pero deja huecos. *Costo de (a):* una regla más (de dónde sale la cuota), que los casos prueban también al desvincular.

**C-7 · ¿Qué meses se pueden ver?** (FR-023, FR-024)

- **(a) Recomendada.** Los meses pasados (solo lo real, con una nota si quedaron cosas por confirmar), el mes en curso y **los 12 siguientes** (solo lo previsto), mes por mes. **Sin saldo acumulado** de un mes a otro.
- (b) Solo el mes en curso y el siguiente.

*Por qué (a):* doce meses dejan ver la prima de junio o el seguro anual; mes por mes, sin arrastrar un saldo, sigue siendo descripción y no proyección (28.12). *Costo de (a):* más lejos, menos completa la previsión, y eso se dice.

## Bloque 2 · Dónde está el dinero

**C-8 · ¿Cómo se muestra dónde está el dinero?** (FR-040 a FR-045)

- **(a) Recomendada. Por grupos de disponibilidad, con su suma rotulada.** Las cuentas de la 010 se agrupan por la disponibilidad que ustedes declararon: **a la vista**, **con vencimiento**, **de difícil disponibilidad** y **sin indicar**. Cada grupo muestra la suma de sus saldos, rotulada «saldos declarados», con la fecha más antigua y cuántas están desactualizadas. **Ningún total general** y nada se resta de un grupo.
- (b) Los grupos con sus cuentas, sin sumas.
- (c) Una sola cifra destacada: «a la vista».

*Por qué (a):* «¿cuánto tengo a la vista, según lo que anoté?» es la pregunta, y la suma con su fecha la responde sin afirmar que se pueda gastar. (b) obliga a sumar a mano. (c) es un número héroe que se lee como «disponible», que DEC-R17 prohíbe. *Costo de (a):* la suma es tan fresca como la foto más vieja, y por eso la dice.

**C-9 · ¿Una meta se puede vincular a la cuenta donde está su dinero?** (FR-050 a FR-053)

- **(a) Recomendada. Sí, informativo y del mismo contexto.** Cada meta puede decir en qué cuenta está su dinero; la cuenta muestra «apartado para metas» (la suma de sus metas) y un aviso neutro si eso pasa de su saldo. Nunca calcula un «libre» ni mueve dinero. Una meta de Yo solo con una cuenta de Yo; una de Nosotros, con una de Nosotros.
- (b) No: metas y cuentas siguen sin relación.

*Por qué (a):* la 37.6 lo dejó para esta spec, y responde «¿esta plata de ahorros es del viaje?» sin contar el mismo peso dos veces. *Costo de (a):* una tabla pequeña y una hoja; si el saldo de la cuenta es viejo, el aviso puede saltar sin razón, y por eso es neutro.

**C-10 · ¿Se calcula la cobertura del fondo de emergencia?** (FR-060 a FR-064)

- **(a) Recomendada. Sí, teórica.** Es el saldo de sus metas de emergencia dividido entre un **gasto esencial mensual que ustedes declaran**, en meses con un decimal, truncado. Por ejemplo, $3.900.000 entre $3.000.000 es «1,3 meses de cobertura teórica». Muestra sus dos supuestos: el gasto esencial declarado (con su fecha) y que el dinero de la meta se puede usar. Si no hay gasto esencial declarado o no hay metas de emergencia, no hay cifra.
- (b) Igual, pero con el gasto esencial derivado del historial de gastos.
- (c) No en v1.

*Por qué (a):* el maestro (34.6, P-10) dejó la cobertura para esta spec, y declarar el gasto esencial evita que Juntia decida qué es esencial. (b) es una inferencia (¿el mercado es esencial? ¿el gimnasio?) que pertenece a Estadísticas y sugerencias. *Costo de (a):* un dato más que declarar y mantener (C-13).

## Bloque 3 · Límites, frescura y lugar

**C-11 · ¿Entran el ingreso compartido y los arriendos?** (FR-080)

- **(a) Recomendada. No en v1.** El ingreso sigue privado: un arriendo de algo de los dos lo registra, como ingreso propio, quien lo recibe. Nosotros dice «sin ingresos compartidos registrados». El ADR del ingreso compartido (ADR-j) no se escribe ahora.
- (b) Escribir ADR-j ahora y que Nosotros tenga ingresos.

*Por qué (a):* el ingreso compartido cambia §7.3, la privacidad y varias métricas; merece su propia decisión, no una esquina de esta spec. *Costo de (a):* el arriendo del apartamento de los dos se ve solo en el Yo de quien lo recibe.

**C-12 · ¿Se calcula el flujo o la rentabilidad de un inmueble de inversión?** (FR-081)

- **(a) Recomendada. No en v1:** pasa a Proyecciones y escenarios.
- (b) Sí: el arriendo menos la cuota y los gastos del inmueble, cada mes.

*Por qué (a):* necesita el ingreso compartido (C-11) y supuestos de valorización; es una proyección. *Costo de (a):* el inmueble se ve en Patrimonio, no su rendimiento.

**C-13 · ¿Qué pasa con los datos viejos y cuándo se vence el gasto esencial?** (FR-043, FR-064)

- **(a) Recomendada.** Los saldos desactualizados (umbrales de la 010) **siguen sumando**, con su fecha, y cada grupo dice cuántos lo están, como en Patrimonio. El gasto esencial declarado se desactualiza **a los 90 días**; la cobertura se sigue mostrando, marcada, con «confirmar sin cambio» a mano.
- (b) Los saldos desactualizados no suman en su grupo.

*Por qué (a):* es coherente con Patrimonio, y un saldo de hace 45 días suele estar más cerca de la verdad que cero. 90 días es el umbral de la base de la distribución. *Costo de (a):* una suma con un dato viejo, marcada como tal.

**C-14 · ¿Dónde vive en la app y cómo se llama?** (FR-003, FR-004)

- **(a) Recomendada. «Flujo», ruta hija de Plan (`/plan/flujo`)**, como Créditos y Patrimonio, con dos secciones: **«Entra y sale»** y **«Dónde está el dinero»** (con la cobertura). Inicio no cambia y la navegación no gana destinos (§15.3). Los nombres se confirman con los comps.
- (b) La liquidez dentro de Patrimonio, y Flujo solo con «Entra y sale».
- (c) Un destino de navegación nuevo.

*Por qué (a):* Plan agrupa todo lo que planifica sin tocar la barra, y juntar el mes y el dinero en una pantalla responde la pregunta completa. (b) parte la respuesta en dos sitios. (c) cambia §15.3.

## Bloque 4 · Añadida tras la revisión de GPT

**C-15 · ¿Se muestra lo que falta de un compromiso con fin, como la cuota inicial a la constructora?** (FR-018)

**Ya decidido, no se pregunta:** la cuota inicial a la constructora es una recurrencia de gasto con fecha final o número de cuotas, no un crédito (35.2; 007 Q13); cada cuota pagada es un gasto real o un gasto con meta (28.10); el inmueble sobre planos cuenta en el patrimonio por lo pagado, y lo que falta pagar **no es una deuda** (37.8; 010 FR-034 a FR-036). Con C-3 (a), cada cuota pendiente ya aparece, mes por mes, en «por confirmar» de su mes, con «cuota n de N». Si no crearon la recurrencia, no aparece en ningún lado. Lo que se pregunta es solo si, además, se muestra lo que falta hasta el final.

- **(a) Recomendada. Una línea por compromiso, en «Entra y sale».** Por ejemplo: «Cuota inicial · Apartamento: faltan 12 cuotas, $18.000.000 por confirmar; la última, el 10 de diciembre de 2027». Cuenta las cuotas sin resolver desde el mes en curso hasta la última, cada una con el importe de su versión (fijos y rangos por separado; las de importe desconocido se cuentan sin sumarlas). Va solo para las recurrencias de gasto con fecha final o número de cuotas, de cualquier tipo, no solo la constructora. En Yo, los compromisos privados; en Nosotros, los compartidos, por su importe completo. **Sin un total** de todos los compromisos. **Nunca** se resta del patrimonio, de un grupo de «Dónde está el dinero» ni de la cobertura. No es una deuda y no se rotula como tal.
- (b) Solo mes por mes, dentro de los 12 meses de C-7, sin la línea de lo que falta. Para ver cuántas cuotas faltan, van a Recurrentes («cuota n de N»).
- (c) Como (a), más un total de todos los compromisos con fin.

*Por qué (a):* «¿cuánto nos falta pagarle a la constructora y hasta cuándo?» es una pregunta concreta, y la respuesta ya está en la recurrencia, sin inventar nada. Es lo previsto sin mezclarlo con lo real (29.4), con la misma forma del total de Recurrentes, y no contradice que no sea deuda: es lo que falta de un compromiso, no un saldo que reste. La 007 (Q13) dejó la terminación registrada para «una spec posterior». (b) deja la cifra fuera cuando el compromiso va más allá de 12 meses, que es lo normal en un inmueble sobre planos. (c) junta cosas distintas en un número que se lee como una deuda total, y compite con el patrimonio. *Costo de (a):* una cifra prevista nueva (la amplía ADR-024 §2), que solo es tan buena como la recurrencia. Si la constructora reajusta la cuota y no actualizan la recurrencia, la cifra queda corta, y se rotula «por confirmar». La deuda que quedará al recibir el inmueble (el crédito hipotecario futuro) **no** es esto: es una pregunta de Proyecciones.

---

## Lo que sale de las respuestas (para el gestor, no para preguntar)

- **ADR-024 · Flujo y liquidez** (la parte de ADR-f sobre la política de inferencia de DEC-R17 que ADR-023 dejó a esta spec, con la de ADR-g y ADR-h que toca a esta capa, y la ampliación acotada de ADR-017 §3), **Propuesto** en este mismo PR y escrito sobre las opciones (a). Si alguna respuesta es otra, se reescribe antes del GO. Si C-4 es (b) o (c), C-5 es (b) o C-8 es (c), la política cambia de «describir» a «inferir» y la spec vuelve a Specify en esa parte. Si C-11 es (b), hace falta ADR-j antes del PR A. Si C-1 es (b), hace falta un ADR de métricas para `net_cash_outflow`. Si C-15 es (b), se quita de ADR-024 §2 la cifra de lo que falta de un compromiso, y F11 se reduce a la parte mes por mes.
- **Claude Design**, solo para los patrones nuevos (spec, «Patrones de pantalla»): «Entra y sale» (11·1), «Dónde está el dinero» (11·2) y la cobertura teórica (11·3). Con C-14 (b), 11·2 se rediseña dentro de Patrimonio.
- **Con C-9 y C-10 en (b) o (c)**, no hay tablas nuevas ni migración de tablas; el PR A queda en la lectura, el dominio y las pruebas.
- **E2E:** ninguna spec nueva (6 de 6); el flujo principal entra como un caso en una existente (Plan, R8).
- **Maestro:** las respuestas, con su literal, van a una decisión nueva de §15.10, que escribe el gestor.
- **Sin contraste externo:** la exactitud se prueba con los casos sintéticos de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).
