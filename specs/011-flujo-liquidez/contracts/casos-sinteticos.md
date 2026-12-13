# Casos sintéticos de Flujo y liquidez (SC-001)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son el resultado esperado de SC-001 y de FR-010 a FR-073 (F11, de FR-018), con las
correcciones de la revisión adversarial del 12 de diciembre de 2026 (F1b, F1c y F3b)
y del GO condicionado de GPT (F2b; F1c sin abonos ni aportes con fecha futura), y
están escritos para las opciones (a) de Clarify ([clarify-preguntas.md](../clarify-preguntas.md)),
que los fundadores eligieron el 12 de diciembre de 2026 (decisión 40).

**Cómo se calculó, aparte de la implementación.** La sesión de documentación de
la spec lo hizo el 12 de diciembre de 2026 a mano y lo comprobó con aritmética
de enteros fuera del repo. No hay algoritmo nuevo: son sumas por contexto y mes,
sumas extremo con extremo de los rangos, el reparto de mayor residuo de ADR-002
(pesos enteros; el empate va a quien entró antes en la pareja, nota 20.8) y una
división entera truncada a un decimal. **Las cuotas no se calculan aquí**: salen
de las tablas S1, S2 y S6 de la 009
([casos-sinteticos.md de la 009](../../009-creditos-deudas/contracts/casos-sinteticos.md)),
y los saldos y la participación de las cuentas, de los casos P1 y P5 de la 010
([casos-sinteticos.md de la 010](../../010-cuentas-activos-patrimonio/contracts/casos-sinteticos.md)).
Los repartos de los gastos **reales** compartidos son los guardados en
`transaction_allocations` al registrarlos: esta spec los lee, no los calcula. El
PR A copia estas cifras a `tests/fixtures/cash-flow/cases.ts` y **no las
recalcula** con el código que prueba. Si una no coincide al peso, gana la
investigación, no la prueba, y va al gestor.

**Fecha de cálculo común («hoy»):** 20 de diciembre de 2026, en
`America/Bogota`. **Mes en curso:** diciembre de 2026. **Personas:** Ana (entró
primero a la pareja) y Beto. Caro es una tercera cuenta, sin pareja con ninguno.

---

## F1 · Yo de Ana, mes en curso (diciembre de 2026)

**Lo real** (movimientos registrados en diciembre, activos):

| Movimiento | Tipo | Fecha | Importe |
| --- | --- | --- | ---: |
| Salario (confirmado desde su recurrencia) | ingreso | 2026-12-01 | 6.200.000 |
| Venta de la bicicleta | ingreso | 2026-12-12 | 350.000 |
| Mercado | gasto privado | 2026-12-03 | 420.000 |
| Gimnasio (confirmado desde su recurrencia) | gasto privado | 2026-12-05 | 150.000 |
| Cuota del crédito libre inversión (anotada a mano, sin recurrencia) | gasto privado | 2026-12-10 | 277.777 |
| Varios | gasto privado | 2026-12-14 | 236.700 |
| Aporte a la meta Viaje (manual) | aporte (no es salida) | 2026-12-02 | 500.000 |

**Entró $6.550.000 · salió $1.084.477 · «En lo tuyo (sin tu parte de Nosotros):
entraron $5.465.523 más de lo que salió»** (FR-021). Apartado para metas: **$500.000**, aparte, sin entrar ni
salir (FR-016). La cuota del 10 de diciembre es la cuota 10 de S6 (abajo, F3): ya
venció, así que no aparece como prevista, y aparece como real solo porque Ana la
anotó (FR-031).

**Lo previsto** (instancias sin resolver con fecha prevista en diciembre):

| Instancia | Tipo | Fecha prevista | Importe | ¿Cuenta? |
| --- | --- | --- | --- | --- |
| Prima | ingreso, fijo, extraordinario | 2026-12-20 | 3.100.000 | Sí (por confirmar) |
| Honorarios | ingreso, estimado | 2026-12-28 | 800.000 a 1.200.000 | Sí |
| Bono «si se cumple la meta del trimestre» | ingreso, condicional, conocido | 2026-12-30 | 2.000.000 | **Aparte, no suma** |
| Internet | gasto privado, fijo | 2026-12-22 | 120.000 | Sí |
| Servicios públicos | gasto privado, estimado | 2026-12-26 | 180.000 a 240.000 | Sí |
| Seguro del carro (anual) | gasto privado, fijo | 2026-12-28 | 1.450.000 | Sí |
| Clases de inglés (una vez) | gasto privado, fijo | 2026-12-18 | 200.000 | **No: omitida** |
| Aporte programado a Fondo de emergencia | aporte programado | 2026-12-25 | 300.000 | **Aparte, no sale** |

**Por confirmar · entra:** fijo **$3.100.000**; estimado **$800.000 a
$1.200.000**; 1 condicional ($2.000.000, con su condición), sin sumar.
**Por confirmar · sale:** fijo **$1.570.000**; estimado **$180.000 a
$240.000**. **Aportes programados:** **$300.000**, aparte.

**Ninguna cifra** suma lo real con lo previsto (por ejemplo, $6.550.000 +
$3.100.000), ni resta lo previsto (por ejemplo, $3.100.000 − $1.570.000), ni da
un «cierre estimado del mes» (FR-020 a FR-022). La respuesta de la lectura no
tiene esos campos.

El aporte programado a Fondo de emergencia empieza el **2026-12-25**: esa es su
primera instancia y está **sin confirmar** (no hay instancias en noviembre, F5).
Las «Clases de inglés» son de frecuencia única (`once`): no generan línea de
compromiso con fin (FR-018).

### F1b · Un abono en Yo (FR-021, FR-032)

Variante de F1, **independiente** (F3, F4 y F5 no la incluyen): Ana registra un
abono extraordinario de **$1.000.000** al crédito de libre inversión el
2026-12-15.

- **Entró $6.550.000 · salió $1.084.477** (igual que F1: el abono no es gasto).
- **Abonos a créditos: $1.000.000**, en su propia fila, con su autora.
- **«En lo tuyo (sin tu parte de Nosotros): entraron $5.465.523 más de lo que
  salió»**: la diferencia no cambia. Ninguna cifra da $4.465.523 (entró menos
  salió menos el abono).
- `gasto_consumo` de diciembre no cambia (SC-002).

### F1c · Registrado con fecha futura (FR-011)

Variante de F1, **independiente**. Hoy, 2026-12-20, Ana registra:

| Movimiento | Fecha | Importe | Dónde aparece |
| --- | --- | ---: | --- |
| Almuerzo | 2026-12-20 (hoy) | 45.000 | En «salió»: hoy cuenta |
| Regalo | 2026-12-24 | 95.000 | Aparte, «registrado con fecha futura», **sin sumar** |
| Gasto «Matrícula del curso» | 2027-01-05 | 60.000 | En enero, aparte de lo previsto y sin sumar |

Diciembre: **salió $1.129.477** ($1.084.477 + $45.000); apartado **$500.000**;
diferencia **«entraron $5.420.523 más de
lo que salió»**. Lo registrado con fecha futura no entra en ninguna de esas
cifras. El 24 de diciembre, cuando ya sea «hoy», el regalo pasa a «salió».

**Solo los movimientos** admiten fecha futura (002, Q13). Un abono con fecha
futura no existe: la 009 lo rechaza (FR-031); un abono planeado vive en «otro»
de la Distribución mensual y no es un evento ni una instancia de Flujo (FR-033).
Un aporte o un retiro de meta con fecha futura tampoco: la base de Metas lo
rechaza (JT208). F1c no los usa.

## F2 · Nosotros en diciembre y «tu parte» (FR-010, FR-072)

**Lo real** (gastos de la pareja en diciembre; el reparto es el guardado al
registrarlos):

| Gasto | Pagó | Fecha | Importe | Reparto | Ana | Beto |
| --- | --- | --- | ---: | --- | ---: | ---: |
| Arriendo (confirmado desde su recurrencia) | Beto | 2026-12-01 | 2.400.000 | 50/50 | 1.200.000 | 1.200.000 |
| Mercado | Ana | 2026-12-06 | 380.001 | 50/50 | **190.001** | 190.000 |
| Cena | Ana | 2026-12-09 | 150.000 | 60/40 | 90.000 | 60.000 |
| Cuota de la vivienda (confirmada desde su recurrencia, F3) | Beto | 2026-12-15 | 1.038.358 | 50/50 | 519.179 | 519.179 |
| **Total** | | | **3.968.359** | | **1.999.180** | **1.969.179** |

Más un **abono extraordinario** de **$4.000.000** al crédito de la vivienda el
2026-12-16, registrado por Ana (F3).

**Nosotros · ya pasó:** salió en gastos compartidos **$3.968.359**; abonos a
créditos **$4.000.000**, aparte (FR-032); entró: **«sin ingresos compartidos
registrados»**, nunca $0, y por eso no hay diferencia (FR-021, FR-080). Una
liquidación de Ana a Beto de $500.000 el 2026-12-18 **no aparece** en ningún
flujo (FR-010); sigue en Balance.

**Lo previsto** de Nosotros en diciembre:

| Instancia | Fecha prevista | Importe | Reparto de la versión |
| --- | --- | --- | --- |
| Administración | 2026-12-27 | 350.000 | partes iguales |
| Energía | 2026-12-29 | 140.000 a 190.001 | partes iguales |

**Nosotros · por confirmar · sale:** fijo **$350.000**; estimado **$140.000 a
$190.001**.

**«Tu parte de lo de Nosotros»** (aparte en el Yo de cada uno, sin sumarse a lo
propio):

| | Ya pasó (gastos) | Por confirmar, fijo | Por confirmar, estimado |
| --- | ---: | ---: | --- |
| Ana | 1.999.180 | 175.000 | 70.000 a **95.001** |
| Beto | 1.969.179 | 175.000 | 70.000 a 95.000 |
| **Suma** | **3.968.359** | **350.000** | **140.000 a 190.001** |

- El extremo de $190.001 da 95.000,5 y 95.000,5: empatan en el residuo, y el peso
  va a Ana, que entró primero (FR-073).
- Los abonos (F3) no entran en «tu parte»: se ven solo en Nosotros (FR-072).
  Las cuotas de la tabla de un crédito de Nosotros sin recurrencia vinculada sí
  tienen «tu parte», con `creditShares` (F3).
- **Ninguna lectura de Yo** devuelve un campo con lo propio más «tu parte» (por
  ejemplo, $1.084.477 + $1.999.180 = $3.083.657 para Ana).

### F2b · Una instancia que conserva una versión anterior (F188-03; ADR-016 §2)

Variante **independiente** de F2 (F2 y F4 no la incluyen). Regla «Administración»
de Nosotros, mensual el día 27:

| Paso | Fecha | Qué pasa |
| --- | --- | --- |
| 1 | — | Versión 1: fija de $350.000, partes iguales |
| 2 | 2026-12-15 | Se omite la instancia del 2026-12-27: queda **fijada en la versión 1** (su primer hecho) |
| 3 | 2026-12-16 | Se deshace la omisión: vuelve a estar sin resolver y **conserva la versión 1 fijada** (P7 (a)) |
| 4 | 2026-12-20 (hoy) | Se edita la regla: versión 2, fija de $400.000, reparto 60/40 (Ana/Beto). El corte c es noviembre, así que la versión 2 rige desde diciembre para las posiciones **sin valores fijados** |

| Mes | Instancia | Versión exacta | Importe | «Tu parte» de Ana | «Tu parte» de Beto |
| --- | --- | --- | ---: | ---: | ---: |
| Diciembre de 2026 | 2026-12-27 | **1** (fijada) | **350.000** | **175.000** | **175.000** |
| Enero de 2027 | 2027-01-27 | 2 | 400.000 | 240.000 | 160.000 |

La lectura trae los datos de la versión **por `rule_id + version_no`** de cada
instancia. Si tomara la última versión de la regla, diciembre daría $400.000 y
$240.000 / $160.000: **es el error que este caso detecta**. Lo mismo vale para
el texto de la condición de un ingreso condicional: sale de la versión exacta de
la instancia, y solo lo lee la dueña de la regla.

## F3 · Créditos en el flujo (FR-030 a FR-034)

- **Vivienda, de Nosotros** = **S1 de la 009** ($95.000.000 al 10,8 % E.A., 180
  cuotas, sin seguros), primera cuota el 2025-01-15, día de pago 15; cuota
  **$1.038.358**; responsabilidad acordada **50/50** (dato de este caso). La
  cuota 24 vence el 2026-12-15 y la 25, el 2027-01-15. Tiene vinculada la
  recurrencia «Cuota de la vivienda» (mensual, día 15, fija, $1.038.358, partes
  iguales, paga Beto, sin fin). El abono de $4.000.000 del 2026-12-16 es el de
  **S2**, «reducir plazo»: la cuota sigue en $1.038.358. Como está vinculada a un
  crédito, esa recurrencia nunca genera línea de compromiso con fin, aunque
  tuviera número de cuotas (FR-018).
- **Libre inversión, de Ana** = **S6 de la 009** ($10.000.000, tasa 0, 36
  cuotas), primera cuota el 2026-03-10, día de pago 10; cuota **$277.777** (la 36
  es $277.805). **Sin** recurrencia vinculada. La cuota 10 vence el 2026-12-10 y
  la 11, el 2027-01-10.

| Situación | Lo que entra en lo previsto |
| --- | --- |
| Diciembre, vivienda | Nada: la instancia del 15 se confirmó (es real, F2) y la cuota 24 de la tabla **no** aparece |
| Enero, vivienda | La instancia del 2027-01-15 de la recurrencia, $1.038.358, en el fijo de Recurrentes. La cuota 25 de la tabla **no** aparece |
| Enero, vivienda, **si se desvincula la recurrencia y se termina** | La cuota 25 de la tabla, $1.038.358, en la línea «según la tabla del crédito», **una sola vez**; fuera del fijo de Recurrentes. «Tu parte» de esa cuota con `creditShares` 50/50: Ana $519.179, Beto $519.179 |
| Diciembre, libre inversión | Nada: la cuota 10 venció el 10 (antes de hoy) |
| Diciembre, libre inversión, **si hoy fuera el 2026-12-10** | La cuota 10 de la tabla, $277.777, en su línea: la que vence hoy sigue visible (FR-031) |
| Enero, libre inversión | La cuota 11 de la tabla, $277.777, en su línea «según la tabla del crédito», fuera del fijo |
| Crédito pagado con la recurrencia vinculada activa | Las instancias de la recurrencia siguen, con el aviso `paidRule` (FR-034); la tabla no aporta nada |

**Abonos:** el de $4.000.000 sale en Nosotros · ya pasó · «abonos a créditos»,
con su autora, fuera de «salió»; `gasto_consumo`, `group_total` y DEC-G04 de
diciembre no cambian (SC-002).

### F3b · Recurrencia desvinculada y activa: posible doble registro (FR-030)

Variante de F3: se **desvincula** «Cuota de la vivienda» del crédito y la
recurrencia **sigue activa** (mismo importe, mismo día 15). En enero de 2027,
Nosotros · por confirmar muestra:

| Línea | Importe | Nota |
| --- | ---: | --- |
| Gastos previstos de Recurrentes · fijo | 3.788.358 | Arriendo 2.400.000 + Administración 350.000 + «Cuota de la vivienda» 1.038.358 (como en F4) |
| Cuotas según la tabla del crédito | 1.038.358 | Cuota 25 de la vivienda, con el aviso neutro de **posible doble registro**: hay una recurrencia no vinculada con el mismo importe y el mismo día |

**Ninguna cifra** suma las dos líneas (no existe $4.826.716). La misma situación
se da con una recurrencia «Cuota carro» que la persona creó aparte sin vincular:
las dos líneas, el aviso y ningún total combinado. Si la recurrencia no
vinculada tiene otro importe u otro día, no hay aviso; las dos líneas siguen sin
sumarse.

## F4 · Un mes futuro: enero de 2027 (FR-024)

Recurrencias de F1 a F3 que caen en enero (la prima es semestral, el seguro es
anual, los honorarios, el bono y las clases eran de una vez):

**Yo de Ana · por confirmar:**

| | Fijo | Estimado |
| --- | ---: | --- |
| Entra (Salario, mensual, día 1) | 6.200.000 | — |
| Sale (Recurrentes): Internet 120.000 + Gimnasio 150.000 | **270.000** | Servicios públicos, **180.000 a 240.000** |
| Cuotas según la tabla del crédito: cuota 11 de S6 | **277.777**, en su línea, sin sumarse al fijo | — |
| Aportes programados (Fondo de emergencia, día 25) | 300.000, aparte | — |

Aviso sin importe: **«Vence CDT a 180 días · 15 de enero»** (FR-044; F6).

**Nosotros · por confirmar · sale:** Arriendo 2.400.000 + Administración 350.000
+ instancia de la cuota de la vivienda 1.038.358 = fijo **$3.788.358**; Energía,
estimado **$140.000 a $190.001**.

**«Tu parte» en enero:** Ana, fijo **$1.894.179** (1.200.000 + 175.000 +
519.179) y estimado de 70.000 a 95.001; Beto, fijo **$1.894.179** y estimado de
70.000 a 95.000. Suman $3.788.358 y de $140.000 a $190.001.

Nada suma diciembre y enero, ni arrastra un saldo de un mes al otro. El mes en
curso + 12 (diciembre de 2027) se puede abrir; el + 13 (enero de 2028), no.

## F5 · Un mes pasado: noviembre de 2026 (FR-023)

Yo de Ana. **Lo real** (movimientos de noviembre, activos):

| Movimiento | Tipo | Fecha | Importe |
| --- | --- | --- | ---: |
| Salario (confirmado desde su recurrencia) | ingreso | 2026-11-01 | 6.200.000 |
| Aporte a la meta Viaje (manual) | aporte (no es salida) | 2026-11-02 | 500.000 |
| Mercado | gasto privado | 2026-11-04 | 610.000 |
| Gimnasio (confirmado desde su recurrencia) | gasto privado | 2026-11-05 | 150.000 |
| Cuota 9 de S6 (anotada a mano, sin recurrencia) | gasto privado | 2026-11-10 | 277.777 |
| Restaurante | gasto privado | 2026-11-15 | 263.900 |
| Ropa | gasto privado | 2026-11-20 | 1.000.000 |
| Internet (confirmado desde su recurrencia) | gasto privado | 2026-11-22 | 120.000 |

Entró **$6.200.000**; salió **$2.421.677** (gastos privados por $2.143.900 =
610.000 + 150.000 + 263.900 + 1.000.000 + 120.000, más la cuota 9 de S6,
$277.777); **«En lo tuyo (sin tu parte de Nosotros): entraron $3.778.323 más de
lo que salió»**. Apartado para metas: $500.000 (Viaje, manual). **Lo previsto:**
no se muestra; una nota dice **«1 por confirmar de noviembre»** (Servicios
públicos del 2026-11-26, sin confirmar) y enlaza a Recurrentes, sin su importe.
El aporte programado a Fondo de emergencia empieza el 2026-12-25 (F1): no tiene
instancias en noviembre y no entra en la nota.

## F6 · Dónde está el dinero de Ana (FR-040 a FR-044)

Cuentas de la 010 (las de P1, más tres), con su foto vigente. **Una diferencia
adrede con P1:** aquí la Billetera tiene su foto del **2026-11-05**, no la del
2026-12-01 de P1, para que «A la vista» tenga un saldo desactualizado (F10). El
importe es el mismo ($180.000); las demás cuentas de P1 son iguales a P1.

| Cuenta | Tipo | Disponibilidad | Saldo | Fecha | Días | ¿Vieja? (umbral) |
| --- | --- | --- | ---: | --- | ---: | --- |
| Ahorros | ahorros | a la vista | 3.250.000 | 2026-12-18 | 2 | No (30) |
| Billetera | efectivo | a la vista | 180.000 | 2026-11-05 | 45 | **Sí** (30) |
| Fondo de inversión | fondo | a la vista (elegida) | 2.400.000 | 2026-12-01 | 19 | No (90) |
| Corriente | corriente | a la vista | *sin foto* | — | — | — |
| CDT a 180 días | CDT | con vencimiento (2027-01-15) | 8.000.000 | 2026-11-30 | 20 | No (90) |
| Pensión voluntaria | pensión | de difícil disponibilidad | 15.300.000 | 2026-10-15 | 66 | No (90) |
| Acciones | bolsa | sin indicar | 1.150.000 | 2026-12-10 | 10 | No (90) |

| Grupo | Suma de saldos declarados | Fecha más antigua | Desactualizados |
| --- | ---: | --- | --- |
| A la vista | **5.830.000** | 2026-11-05 | 1 de 3 (Corriente, «sin saldo», no suma ni cuenta) |
| Con vencimiento | **8.000.000** | 2026-11-30 | 0 · vence el 15 de enero de 2027 |
| De difícil disponibilidad | **15.300.000** | 2026-10-15 | 0 |
| Sin indicar | **1.150.000** | 2026-12-10 | 0 |

**Ninguna cifra** resta de «A la vista» lo que está por confirmar en diciembre
($1.570.000 fijo, F1), ni suma los cuatro grupos (FR-042). La respuesta de la
lectura no tiene esos campos.

**F6b · Nosotros y «tu parte».** Cuentas de Nosotros (P5 de la 010):
«Efectivo de la casa», efectivo, a la vista, $350.001 al 2026-12-19, 50/50; «CDT
de los dos», CDT, con vencimiento el 2027-06-01, $10.000.000 al 2026-12-01,
60/40. **Nosotros:** a la vista **$350.001**; con vencimiento **$10.000.000**
(aviso sin importe en junio de 2027). **«Tu parte»:** Ana, a la vista
**$175.001** (empate al peso, va a Ana) y con vencimiento **$6.000.000**; Beto,
**$175.000** y **$4.000.000**. Suman lo de Nosotros, grupo por grupo.

## F7 · Metas y cuentas (FR-050 a FR-053)

Metas privadas de Ana: «Viaje», saldo **$2.000.000**; «Fondo de emergencia»
(`emergency`), saldo **$2.600.000**.

| Variante | Vínculos | Lo que muestra Ahorros ($3.250.000) |
| --- | --- | --- |
| F7a | Viaje → Ahorros | «Apartado para metas: **$2.000.000**». Ningún campo con $1.250.000 («libre») |
| F7b | Viaje y Fondo de emergencia → Ahorros | «Apartado para metas: **$4.600.000**» y el aviso neutro de que pasa del saldo declarado ($3.250.000). Ningún campo con −$1.350.000 ni «faltante» |
| F7c | Una meta privada de Ana → «CDT de los dos» (Nosotros) | **Se rechaza** sin escribir (FR-051) |
| F7d | Una meta compartida → «Efectivo de la casa» (Nosotros) | Se acepta; Beto ve el mismo apartado |

En todas: los activos de Ana en Patrimonio (las cuentas de F6: 3.250.000 +
180.000 + 2.400.000 + 8.000.000 + 15.300.000 + 1.150.000 = **$30.280.000**, la
misma suma que los cuatro grupos de F6), el saldo de las metas y
`total_destinado_neto` de diciembre dan lo mismo con y sin vínculos (FR-053).

## F8 · Cobertura teórica del fondo de emergencia (FR-060 a FR-063)

Cobertura = `⌊10 × saldo ÷ gasto esencial⌋ ÷ 10`, en meses.

| Variante | Saldo de las metas de emergencia | Gasto esencial declarado | Cálculo | Cobertura |
| --- | ---: | ---: | --- | --- |
| F8a (Ana, Yo) | 2.600.000 | 1.950.000 (al 2026-12-01) | ⌊26.000.000 ÷ 1.950.000⌋ = 13 | **1,3 meses** |
| F8b (Ana, con otra meta «Emergencias del carro», $1.300.000) | 3.900.000 | 1.950.000 | ⌊39.000.000 ÷ 1.950.000⌋ = 20 | **2,0 meses** |
| F8c (Ana, sin gasto esencial declarado) | 2.600.000 | — | — | **Sin cobertura**; invitación a declararlo |
| F8d (Nosotros, meta compartida de emergencia) | 1.000.000 | 3.000.000 (Nosotros) | ⌊10.000.000 ÷ 3.000.000⌋ = 3 | **0,3 meses** |
| F8e (una meta de emergencia activa con saldo $0) | 0 | 1.950.000 | 0 | **0,0 meses** |
| F8f (sin ninguna meta de emergencia activa) | — | 1.950.000 | — | **Sin cobertura**, no 0,0 |

En F8a, con el vínculo de F7b, la cobertura dice que la meta está en una cuenta a
la vista con saldo al 18 de diciembre y que lo apartado en esa cuenta pasa de su
saldo; la cifra sigue siendo **1,3 meses**. Nunca dice «estás cubierta».

## F9 · Privacidad por equivalencia (FR-070, FR-071; SC-003)

Con las cuentas de Ana, Beto y Caro:

1. Las lecturas del flujo de Nosotros de diciembre y enero (F2, F4) y de «Dónde
   está el dinero» de Nosotros (F6b), hechas por Ana y por Beto, son **idénticas
   byte a byte** con y sin lo privado de Ana (F1, F5, F6, F7a, F8a) y con y sin
   lo privado de Beto (una recurrencia de ingreso, un gasto privado y una cuenta
   de Yo).
2. Beto y Caro leen cero datos del Yo de Ana por cualquier lectura pública
   (flujo, disponibilidad, vínculos, gasto esencial, cobertura); pedir uno por
   su identificador da **el mismo error** que uno que no existe.
3. «Tu parte» de Beto (F2, F4, F6b) no cambia con lo privado de Ana.
4. Con todo en Yo (sin nada compartido), el flujo y la disponibilidad de
   Nosotros devuelven su estado vacío, no una cifra (FR-071).
5. Vincular una meta privada con una cuenta de Nosotros, o una compartida con
   una de Yo, se rechaza sin escribir (FR-051; F7c). Con el id de una meta o una cuenta
   ajena, el error es el mismo que con un id inexistente (T007).
6. **Reparto por versión (A2):** las versiones de las reglas compartidas que
   devuelve `cash_flow_month` a Beto (con su pagador y su reparto) son las mismas,
   byte a byte, con y sin las recurrencias privadas de Ana, y no incluyen
   ninguna regla privada. «Tu parte» prevista de cada uno usa el reparto de la
   versión de cada instancia (F11b).

## F10 · Desactualización (FR-043, FR-064; C-13)

- **Saldos:** los de F6, con los umbrales de la 010 (37.13): la Billetera, a los
  45 días, está desactualizada y **sigue sumando** en «A la vista» ($5.830.000),
  que dice «1 desactualizado».
- **Gasto esencial** (umbral de 90 días; un dato está desactualizado si **han
  pasado más días que el umbral**):

| Fecha de la declaración | Días al 2026-12-20 | ¿Desactualizado? |
| --- | ---: | --- |
| 2026-09-21 | 90 | No (límite) |
| 2026-09-15 | 96 | **Sí** |

  Desactualizado, la cobertura se calcula igual y lleva su marca.

- **Gasto esencial vigente:** con dos declaraciones del mismo `declared_on`,
  rige la de `created_at` mayor; si también coinciden, la de `id` mayor. El
  resultado nunca depende del orden de lectura.

## F11 · Compromisos con fin: la cuota inicial a la constructora (FR-018; C-15)

**Fixture independiente:** no se mezcla con F1 a F10 (sus totales no cambian).
Solo tiene estas recurrencias, la misma pareja y el mismo «hoy».

- **«Cuota inicial · Apartamento»**: recurrencia de gasto de **Nosotros**, fija
  de $1.500.000, mensual el día 10, desde el 2026-01-10, **24 cuotas** (la última
  el 2027-12-10), pagada por Ana, 50/50. Las cuotas 1 a 12 (enero a diciembre de
  2026) están confirmadas: la de diciembre, el 2026-12-10, es un gasto real de
  $1.500.000. El inmueble sobre planos está en Patrimonio por lo pagado (010)
  y no cambia nada aquí.

| Variante | Diciembre de 2026 en Nosotros | Línea de C-15 (a) |
| --- | --- | --- |
| **F11a** (base) | Ya pasó: $1.500.000 («cuota 12 de 24», porque el movimiento está vinculado a su instancia). Por confirmar: nada de este compromiso | «Desde este mes faltan 12 cuotas: $18.000.000 por confirmar; la última, el 10 de diciembre de 2027» (cuotas 13 a 24 × $1.500.000) |
| **F11b**: el 2026-12-20 (hoy, con la cuota 12 ya confirmada) se crea una versión nueva de $1.600.000 con reparto **60/40** (Ana/Beto), que rige **desde la cuota 13** (la siguiente a la vigente, como en la 007) | Igual que F11a: la cuota 12 conserva su importe y su reparto guardado (750.000 y 750.000) | «Desde este mes faltan 12 cuotas: $19.200.000» (12 × $1.600.000) |
| **F11c**: la cuota 12 sin confirmar | Ya pasó: nada de este compromiso. Por confirmar: fijo $1.500.000 («cuota 12 de 24») | «Desde este mes faltan 13 cuotas: $19.500.000» |
| **F11d**: la recurrencia no existe | Nada | Ninguna línea. No hay deuda, ni aviso, ni inferencia desde el inmueble |
| **F11g**: la cuota 11 (2026-11-10) quedó sin confirmar y la 12 está confirmada | Igual que F11a | «Desde este mes faltan 12 cuotas: $18.000.000» y, **aparte**, «1 cuota de un mes pasado sin resolver: cuota 11 de 24, 10 de noviembre de 2026», con enlace a Recurrentes, **sin sumarse** a la línea |

- **Meses siguientes (F11a):** enero de 2027 muestra en «por confirmar» fijo
  $1.500.000 («cuota 13 de 24»), y en el Yo de cada uno «tu parte» prevista
  de $750.000 (C-2). **Con F11b**, enero muestra $1.600.000 y «tu parte» con el
  reparto de la versión nueva: Ana **$960.000** y Beto **$640.000** (suman
  $1.600.000), mientras «tu parte» real de diciembre sigue en $750.000 cada uno.
  Este es el caso que prueba que `cash_flow_month` trae el reparto de cada
  versión (A2). Diciembre de 2027 (mes en curso + 12) muestra la cuota 24
  de 24. Enero de 2028 no se puede abrir (C-7), y además ya no hay cuotas.
- **«Tu parte» y la línea de C-15:** la línea de lo que falta solo está en
  Nosotros. En Yo no hay línea de «tu parte de lo que falta».
- **Un compromiso con rango, en Yo (F11e):** «Matrícula», recurrencia de gasto
  privada de Ana, estimada entre $900.000 y $1.100.000, mensual el día 5, desde
  el 2026-11-05, **4 cuotas**. Las cuotas 1 y 2 (noviembre y diciembre) están
  confirmadas. Resultado: «Desde este mes faltan 2 cuotas: entre $1.800.000 y $2.200.000 por
  confirmar; la última, el 5 de febrero de 2027». En el Yo de Beto no aparece
  nada (F9).
- **Sin total:** ninguna respuesta suma la línea de F11a con la de F11e, ni con
  ninguna otra, y ninguna cifra de «Dónde está el dinero», del patrimonio ni de
  la cobertura cambia con F11.
- **Terminado (F11f):** si la recurrencia se finaliza a mano después de la cuota
  12, no hay línea ni cuotas previstas, y nada dice que el compromiso esté pagado
  (007, Q13).
- **Dominio e integración:** F11 se prueba en el dominio y **también en
  integración, sobre la lectura real**: `recurring_occurrences_between` por regla
  (`p_rule_id`); las dos reglas de F11 tienen número de cuotas, así que se leen
  sin tope de fecha pero siempre con `p_rule_id`, y nunca con `p_to = infinity`
  sin `p_rule_id` (R4). La última cuota (2027-12-10 en F11a; 2027-02-05 en F11e)
  es **la última instancia que devuelve la proyección**, no un cálculo de Flujo;
  en F11f, la proyección no devuelve instancias después del fin a mano.

---

## Propiedades (todas las pruebas)

- **Separación:** ninguna cifra de la respuesta combina un importe real con uno
  previsto, ni un saldo con un importe previsto.
- **Rangos:** el total estimado suma mínimo con mínimo y máximo con máximo; nunca
  aparece un punto medio.
- **Una sola fuente por cuota:** para cada crédito y mes, la cuota prevista sale
  de su recurrencia vinculada o de su tabla, nunca de las dos; las cuotas de la
  tabla nunca entran en el total de gastos previstos de Recurrentes (F3b).
- **Abonos fuera de «salió»:** ningún abono cambia «salió» ni la diferencia (F1b).
- **Fecha futura:** nada registrado con fecha posterior a hoy suma en el mes en
  curso (F1c).
- **Partes:** en cada línea de lo previsto de Nosotros (fijo, cada extremo del
  estimado y las cuotas de la tabla) y en cada grupo de disponibilidad, la suma de
  «tu parte» de los dos es exactamente lo de Nosotros.
- **Sin efecto en métricas:** con y sin vínculos ni gasto esencial, toda métrica
  de §5.1, DEC-G04, presupuestos, distribución, Recurrentes, metas, créditos y
  patrimonio dan lo mismo.
- **Determinismo:** las mismas entradas dan siempre el mismo resultado.
- **Sin flotantes:** importes en `bigint`; la cobertura, con división entera.
