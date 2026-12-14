# Casos sintéticos de Proyecciones y escenarios (SC-001)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son el resultado esperado de SC-001 y de FR-010 a FR-091, y
están escritos para las opciones (a) de Clarify
([clarify-preguntas.md](../clarify-preguntas.md)), que los fundadores eligieron
el 13 de diciembre de 2026 (decisión 43). La revisión adversarial del gestor del
mismo día añadió E1d, E1e, E5c, E5d, E5e, E6c, E9b y E10d. La ronda 1 de GPT sobre el
PR #192 añadió E1f, E1g, E7c y E10e, calculados a mano como diferencias sobre
E1, E1d y E7. El checkpoint T004 (14 de diciembre de 2026) añadió E5f a E5i, E6d
y E9c, también a mano.

**Cómo se calculó, aparte de la implementación.** La sesión de documentación de
la spec lo hizo el 13 de diciembre de 2026 con un script de referencia **fuera
del repo**, en `BigInt`, que implementa ADR-022 §3 tal como está escrito (tasa
mensual como la truncación exacta a 10^18 de la raíz duodécima, interés al peso
con empates hacia arriba, cuota teórica de §3.5 redondeada al peso, la última
cuota absorbe el residuo). **Antes de usarlo** se comprobó que reproduce al peso
las tablas S1, S2, S3 y S8 de la 009 (filas publicadas, número de cuotas e
intereses totales). Lo demás son sumas por mes, la banda extremo con extremo, el
reparto de mayor residuo de ADR-002 (el empate va a quien entró antes en la
pareja, nota 20.8) y el rendimiento supuesto truncado al peso. Las cifras de
Flujo salen de los casos F1 a F6 de la 011
([casos-sinteticos.md de la 011](../../011-flujo-liquidez/contracts/casos-sinteticos.md)),
y las de los créditos, de S1, S2 y S6 de la 009
([casos-sinteticos.md de la 009](../../009-creditos-deudas/contracts/casos-sinteticos.md)).
El PR A copia estas cifras a `tests/fixtures/projections/cases.ts` y **no las
recalcula** con el código que prueba. Si una no coincide al peso, gana la
investigación, no la prueba, y va al gestor.

**Fecha de cálculo común («hoy»):** 20 de diciembre de 2026, en
`America/Bogota`. **Mes en curso:** diciembre de 2026; en la proyección, el
«mes 0» es lo que queda de diciembre (del 20 al 31). **Personas:** Ana (entró
primero a la pareja) y Beto. Caro es una tercera cuenta, sin pareja con ninguno.
Los saldos proyectados son **al cierre de cada mes**.

---

## E1 · La base de Ana en Yo, a 4 meses (FR-010 a FR-051)

**Datos** (los de F1, F3, F4 y F6 de la 011):

- **Punto de partida (C-3 (a))**: grupo «a la vista» de F6: Ahorros $3.250.000
  (2026-12-18), Billetera $180.000 (2026-11-05, **desactualizada**, umbral 30
  días), Fondo de inversión $2.400.000 (2026-12-01); Corriente «sin saldo», no
  suma. **Punto de partida: $5.830.000**, fecha más antigua 2026-11-05, «1 de 3
  desactualizado».
- **Recurrentes de Ana** (instancias sin resolver, versión exacta): Salario fijo
  $6.200.000 el día 1; Gimnasio fijo $150.000 el día 5; Internet fijo $120.000 el
  día 22; Servicios públicos estimado $180.000 a $240.000 el día 26; Prima fija
  $3.100.000 (semestral, 2026-12-20); Honorarios estimado $800.000 a $1.200.000
  (una vez, 2026-12-28); Seguro del carro fijo $1.450.000 (anual, 2026-12-28);
  Bono condicional $2.000.000 (2026-12-30, **fuera de la base**); aporte
  programado de $300.000 al Fondo de emergencia el día 25. Las instancias de
  diciembre anteriores a hoy (el Salario del 1 y el Gimnasio del 5) están
  **confirmadas** (F1): ya son reales y no entran (FR-014; su variante es E1e).
- **Crédito de libre inversión (S6)**, sin recurrencia: cuota $277.777 el día 10;
  la cuota 10 venció el 2026-12-10 y se da por pagada (las cuotas de la tabla
  cuentan desde hoy, FR-014).
- **«Tu parte de lo de Nosotros» (C-6 (a))**, de F2 y F4: en lo que queda de
  diciembre, Administración $175.000 y Energía $70.000 a $95.001; desde enero,
  fijo $1.894.179 (arriendo 1.200.000 + administración 175.000 + cuota de la
  vivienda 519.179, de su recurrencia) y Energía $70.000 a $95.001. Las cuatro
  recurrencias de Nosotros son mensuales.
- **«Otros gastos del mes» (C-2 (a))**: $900.000 a $1.300.000, desde enero de
  2027.
- **Resto del patrimonio de Ana**, sin cambios: CDT $8.000.000, Pensión
  voluntaria $15.300.000, Acciones $1.150.000 = **$24.450.000**. Sin bienes ni
  otras deudas.

**Lo que entra y sale cada mes** (bajo = ingresos mínimos y gastos máximos):

| Mes | Entra | Sale propio | Cuota S6 | Tu parte | Otros | Neto bajo | Neto alto |
| --- | --- | --- | ---: | --- | --- | ---: | ---: |
| dic. 2026 (del 20) | 3.100.000 + 800.000 a 1.200.000 | 1.570.000 + 180.000 a 240.000 | — | 175.000 + 70.000 a 95.001 | — | **1.819.999** | **2.305.000** |
| ene. a abr. 2027 (cada uno) | 6.200.000 | 270.000 + 180.000 a 240.000 | 277.777 | 1.894.179 + 70.000 a 95.001 | 900.000 a 1.300.000 | **2.123.043** | **2.608.044** |

**La proyección:**

| Cierre de | Saldo proyectado (banda) | Deuda S6 | Patrimonio proyectado (banda) | Apartado para metas |
| --- | --- | ---: | --- | ---: |
| dic. 2026 | 7.649.999 a 8.135.000 | 7.222.230 | 24.877.769 a 25.362.770 | 4.900.000 |
| ene. 2027 | 9.773.042 a 10.743.044 | 6.944.453 | 27.278.589 a 28.248.591 | 5.200.000 |
| feb. 2027 | 11.896.085 a 13.351.088 | 6.666.676 | 29.679.409 a 31.134.412 | 5.500.000 |
| mar. 2027 | 14.019.128 a 15.959.132 | 6.388.899 | 32.080.229 a 34.020.233 | 5.800.000 |
| abr. 2027 | **16.142.171 a 18.567.176** | **6.111.122** | **34.481.049 a 36.906.054** | 6.100.000 |

- Patrimonio = saldo proyectado + $24.450.000 − deuda S6 (FR-040).
- Apartado = Viaje $2.000.000 (sin aportes en la base) + Fondo de emergencia
  ($2.600.000 + $300.000 cada 25: 2.900.000, 3.200.000, 3.500.000, 3.800.000,
  4.100.000). **No se resta del saldo** (FR-022, FR-051).
- El bono condicional aparece como «fuera de la base», sin importe sumado.
- **«Tu parte» del patrimonio y las deudas de Nosotros**, en un bloque aparte y
  **sin sumarse** (FR-082): cuentas de Nosotros (F6b), a la vista $175.001 y CDT
  $6.000.000, sin cambios; deuda de la vivienda (S2 tras el abono de F3, 50/50
  con `creditShares`):

  | Cierre de | Saldo de la vivienda | Ana | Beto |
  | --- | ---: | ---: | ---: |
  | dic. 2026 | 85.085.668 | 42.542.834 | 42.542.834 |
  | ene. 2027 | 84.777.601 | **42.388.801** | 42.388.800 |
  | feb. 2027 | 84.466.890 | 42.233.445 | 42.233.445 |
  | mar. 2027 | 84.153.512 | 42.076.756 | 42.076.756 |
  | abr. 2027 | 83.837.444 | 41.918.722 | 41.918.722 |

  En enero, el peso impar va a Ana, que entró primero.
- **Ninguna cifra** suma el patrimonio propio con «tu parte», ni da un punto
  medio de la banda (por ejemplo, $17.354.673,5).

### E1b · Sin «otros gastos del mes» (C-2)

Mismos datos sin el supuesto. Abril de 2027: **$21.342.171 a $22.167.176**, y un
aviso visible: «no incluye los gastos que no están en Recurrentes».

### E1c · Sin «tu parte» (supuesto quitado en la base, C-6)

Abril de 2027: **$24.368.892 a $26.668.892**. El bloque aparte de «tu parte» del
patrimonio sigue; solo cambia el saldo, y el supuesto dice que está quitado.

### E1d · «¿Y si gastamos $300.000 menos?»: un cambio de supuesto de la base (C-2; FR-061, ajuste `base_override`)

Escenario «Menos gastos» sobre E1, con un solo ajuste: **«otros gastos del mes»
de $600.000 a $1.000.000 desde el 2027-01-01** (la base dice $900.000 a
$1.300.000). Cada mes de enero a abril sale $300.000 menos en los dos bordes.
Abril de 2027: **$17.342.171 a $19.767.176**, «$1.200.000 más alto que en la
base». La base no cambia; el supuesto del escenario se rotula «en este escenario,
otros gastos del mes: de $600.000 a $1.000.000».

### E1e · Una instancia vencida sin resolver en el mes en curso (FR-014)

Como E1, pero el **Gimnasio del 2026-12-05 ($150.000) sigue «por confirmar»**.
Como en la 011 (FR-013), lo previsto del mes en curso son las instancias sin
resolver **desde el día 1**: entra en diciembre, rotulada «venció el 5 de
diciembre, por confirmar». Diciembre: **$7.499.999 a $7.985.000**; abril de
2027: **$15.992.171 a $18.417.176** ($150.000 menos en todos los meses). La
cuota 10 de S6 (2026-12-10) **no** entra: las cuotas de la tabla cuentan desde
hoy (como `tableInstallments` de la 011).

### E1f · Dos ajustes sobre lo mismo (FR-061)

Sobre «Menos gastos» (E1d):

- un segundo cambio de «otros gastos del mes», **$500.000 a $900.000 desde el
  2027-03-01**: enero y febrero usan $600.000 a $1.000.000, marzo y abril el
  nuevo. Abril de 2027: **$17.542.171 a $19.967.176**;
- el segundo con fecha **2027-01-01**, la misma del primero: **rechazado**.

Sobre E1, sobre la recurrencia del Gimnasio ($150.000):

- «cambiar a $200.000 desde el 2027-01-01» (sin «hasta») y «quitar desde el
  2027-03-01»: **rechazado**, los periodos se cruzan;
- el primero con «hasta el 2027-02-28»: aceptado. Enero y febrero restan $50.000
  más; marzo y abril, $150.000 menos. Abril de 2027: **$16.342.171 a
  $18.767.176**.

### E1g · Sin punto de partida (FR-040)

Como E1, pero las cuentas del grupo «a la vista» están todas «sin saldo». **No
hay saldo proyectado ni total de patrimonio proyectado**, y la pantalla dice que
falta el punto de partida. A abril de 2027 se muestran, cada uno en su línea y
sin sumarlos: las demás cuentas $24.450.000, la deuda S6 $6.111.122 y lo
apartado $6.100.000. No aparece ningún «$0» de saldo ni de patrimonio.

---

## E2 · Escenario «Viaje» en Yo de Ana (FR-061 ajuste 4, FR-065)

Sobre E1. Ajuste: **gasto único de $6.800.000 el 2027-02-10**.

| Cierre de | Base | Viaje |
| --- | --- | --- |
| feb. 2027 | 11.896.085 a 13.351.088 | **5.096.085 a 6.551.088** |
| abr. 2027 | 16.142.171 a 18.567.176 | **9.342.171 a 11.767.176** |

Comparación: «Con el escenario Viaje, el saldo proyectado a abril de 2027 sería
**$6.800.000 más bajo** que en la base» (en los dos bordes); el patrimonio, lo
mismo. Sin «conviene», sin orden.

### E2b · El viaje en 4 cuotas

Ajuste: gasto de $6.800.000 en **4 cuotas mensuales de $1.700.000** desde el
2027-02-10. Abril: **$11.042.171 a $13.467.176**, $5.100.000 por debajo de la
base, y «1 cuota después del horizonte» (mayo), sin sumarla.

## E3 · «Sin salario desde febrero» y el aviso de bajar de $0 (FR-070)

Sobre E1. Ajuste: **quitar el Salario desde el 2027-02-01**.

| Cierre de | Neto | Saldo proyectado |
| --- | --- | --- |
| ene. 2027 | 2.123.043 a 2.608.044 | 9.773.042 a 10.743.044 |
| feb. 2027 | −4.076.957 a −3.591.956 | 5.696.085 a 7.151.088 |
| mar. 2027 | −4.076.957 a −3.591.956 | 1.619.128 a 3.559.132 |
| abr. 2027 | −4.076.957 a −3.591.956 | **−2.457.829 a −32.824** |

Aviso: «Con estos supuestos, el saldo proyectado bajaría de $0 en **abril de
2027**» (el borde bajo y también el alto). El negativo se muestra con su signo,
en tinta normal (Edge Cases).

## E4 · Segundo ingreso e ingreso condicional incluido (FR-061 ajustes 2 y 3)

Sobre E1. Ajustes: **ingreso nuevo de $4.300.000 mensuales, día 15, desde el
2027-03-15**; **incluir el Bono condicional** ($2.000.000, 2026-12-30), rotulado
«incluido en este escenario; es condicional».

| Cierre de | Saldo proyectado |
| --- | --- |
| dic. 2026 | 9.649.999 a 10.135.000 |
| mar. 2027 | 20.319.128 a 22.259.132 |
| abr. 2027 | **26.742.171 a 29.167.176** |

A abril, **$10.600.000 más** que la base (2.000.000 + 2 × 4.300.000).

---

## E5 · Abonar al crédito o invertir, en Yo de Beto (FR-061 ajustes 6 y 10, FR-062)

**Variante independiente.** Beto tiene en su Yo un crédito igual a **S1 de la
009** ($95.000.000 al 10,8 % E.A., 180 cuotas, cuota $1.038.358), con la primera
cuota el 2025-01-15: la cuota 24 venció el 2026-12-15 y se da por pagada (saldo
$89.085.668). Horizonte de **60 meses**: de enero de 2027 (cuota 25) a diciembre
de 2031 (cuota 84).

- **Escenario «Abonar»**: abono único de **$4.000.000 el 2026-12-21, «reducir
  plazo»**. Como el abono cae entre la cuota 24 y la 25, la tabla es
  **exactamente S2** (ADR-022 §4; sin prorrateo por días).
- **Escenario «Invertir»**: **invertir $4.000.000 el 2026-12-21** a una tasa que
  Beto supone de **9 % E.A.** (`90000` millonésimas). Tasa mensual a 10^18:
  `7207323316136690`. El rendimiento se suma al cierre de cada mes completo
  después de la fecha (el primero, enero de 2027), **truncado al peso**: enero
  +28.829 ($4.028.829), febrero +29.037 ($4.057.866), marzo +29.246
  ($4.087.112)…

**A diciembre de 2031:**

| | Base | Abonar | Invertir |
| --- | ---: | ---: | ---: |
| Saldo del crédito (tras la cuota 84) | 67.719.740 | **61.040.009** | 67.719.740 |
| Intereses de las cuotas 25 a 84 | 40.935.552 | **38.255.821** | 40.935.552 |
| Inversión supuesta | — | — | **6.154.457** |
| Fecha estimada de terminación | diciembre de 2039 (cuota 180) | **noviembre de 2038** (cuota 167) | diciembre de 2039 |
| Patrimonio proyectado frente a la base | — | **+2.679.731** | **+2.154.457** |

- En los dos escenarios el saldo de las cuentas baja $4.000.000 el 2026-12-21, y
  las cuotas siguen en $1.038.358 dentro del horizonte («reducir plazo»): **la
  línea del saldo es la misma** en los dos.
- La diferencia de «Abonar» frente a la base son los intereses que no se pagan
  dentro del horizonte (40.935.552 − 38.255.821 = 2.679.731). A lo largo de toda
  la vida del crédito se dejarían de pagar **$10.355.042** (S2), dato del
  simulador de la 009.
- La comparación **no** dice cuál conviene ni ordena las columnas por resultado;
  la tasa del 9 % se rotula «tasa que supones; Juntia no la conoce ni la
  sugiere» (FR-062, FR-101).
- **E5b · sin tasa escrita**: la inversión supuesta conserva **$4.000.000**,
  «sin rendimiento supuesto», y su patrimonio frente a la base es $0.

### E5c · Crédito con recurrencia vinculada y abono «reducir cuota» (FR-030, FR-091)

Como E5, pero el crédito de Beto **tiene una recurrencia vinculada** «Cuota del
crédito», fija de $1.038.358, día 15, de la que sale la cuota en la base (una
sola fuente, ADR-024 §4). Escenario «Abonar, cuota»: abono único de
**$4.000.000 el 2026-12-21, «reducir cuota»**.

- **Desde el mes de la primera cuota programada posterior al ajuste (enero de
  2027), la fuente de ese crédito es la tabla simulada** y las instancias de su
  recurrencia vinculada de esos meses se suprimen (FR-030). La tabla es **exactamente S3** de la 009: cuota de **$991.735** desde la 25
  (2027-01-15).
- Cada mes desde enero de 2027 sale **$46.623 menos** que en la base
  (1.038.358 − 991.735). Si la recurrencia siguiera restando $1.038.358, la
  proyección contaría $46.623 de más cada mes: eso es lo que esta regla evita.
- A diciembre de 2031: saldo del crédito **$64.679.091** (base $67.719.740);
  intereses de las cuotas 25 a 84 **$39.097.523** (base $40.935.552); saldo de las
  cuentas **$1.202.620 más bajo** que en la base (−4.000.000 + 60 × 46.623);
  patrimonio proyectado **+$1.838.029** frente a la base (−1.202.620 +
  3.040.649). La fecha estimada de terminación no cambia (diciembre de 2039,
  cuota 180 de $991.701).

### E5d · Abono mensual que salda el crédito dentro del horizonte (FR-030, FR-032)

Como E5c (recurrencia vinculada). Escenario «Abono mensual»: **$2.000.000 cada
mes, «reducir plazo», desde la cuota del 2027-01-15**, un abono después de cada
cuota (`buildSchedule` con `monthly`; uno por crédito y escenario, Plan R5).

| Cuota | Fecha | Cuota | Abono | Saldo después |
| --- | --- | ---: | ---: | ---: |
| 25 | 2027-01-15 | 1.038.358 | 2.000.000 | 86.811.933 |
| 26 | 2027-02-15 | 1.038.358 | 2.000.000 | 84.518.682 |
| 57 | 2029-09-15 | 1.038.358 | 2.000.000 | 2.772.468 |
| 58 | 2029-10-15 | 1.038.358 | **1.757.906** | **0** |

- El primer abono cae el mismo día que la cuota 25 y va después de ella
  (ADR-022 §4): **la cuota de enero de 2027 sale de la recurrencia** y la tabla
  manda desde febrero. Las cifras no cambian.
- El último abono se recorta al saldo (**$1.757.906**), a la vista. El crédito
  queda **saldado en octubre de 2029**, dentro del horizonte.
- Las **26 instancias** de la recurrencia vinculada de noviembre de 2029 a
  diciembre de 2031 **se suprimen**: no se proyectan cuotas de un crédito ya
  pagado.
- A diciembre de 2031: intereses dentro del horizonte **$13.976.410** (base
  $40.935.552); saldo de las cuentas **$40.760.598 más bajo** que en la base;
  deuda $0 (base $67.719.740); patrimonio proyectado **+$26.959.142**, que son
  los intereses que no se pagan dentro del horizonte.

### E5f a E5i · El corte es por mes (FR-030)

Como E5c, variando el día de la recurrencia vinculada (la cuota del crédito es
el día 15):

| Caso | Recurrencia | Abono | Enero de 2027 | Febrero de 2027 |
| --- | --- | --- | --- | --- |
| E5f | día 25 | 2027-01-20 | la instancia del 25 (el abono es posterior a la cuota) | la tabla (15) |
| E5g | día 5 | 2027-01-10 | **solo** la tabla (15); la instancia del 5 se suprime | la tabla |
| E5g, ya resuelta (hoy 2027-01-08, la del 5 confirmada) | día 5 | 2027-01-10 | **nada** | la tabla |
| E5h, abono de $200.000.000 (saldado) | día 25 | 2027-01-10 | **nada**; el abono se recorta a $89.085.668 | nada |
| E5i | día 15 | 2027-01-15 | la instancia del 15 (mismo día: la cuota va antes) | la tabla |

### E5e · Abono mayor que el saldo (Edge Cases)

Sobre E1 (S6 de Ana, sin recurrencia). Escenario: abono único de **$8.000.000 el
2027-01-20**. Tras la cuota 11 (2027-01-10) el saldo es $6.944.453: el adaptador
**recorta** el abono a **$6.944.453** ante `prepayment_exceeds_balance` y lo dice
(«se aplicarían $6.944.453 de $8.000.000; el crédito quedaría saldado»). El saldo
de las cuentas baja $6.944.453, no $8.000.000. Desde febrero no hay cuota de S6.
Abril de 2027: saldo **$6.111.122 más bajo** que en la base (−6.944.453 +
3 × 277.777), deuda $0 (base $6.111.122) y patrimonio igual al de la base.

---

## E6 · Inmueble sobre planos y su entrega, en Nosotros (FR-041, FR-061 ajustes 7 y 9, FR-080)

**Variante independiente** (sin el crédito de vivienda de F3). En Nosotros:

- **Inmueble sobre planos**: valor declarado (lo pagado) **$30.000.000** al
  **2026-12-06**, después de la cuota del 5 de diciembre; precio final
  informativo $250.000.000 (010 FR-034).
- **Recurrencia «Cuota inicial constructora»**: gasto de Nosotros, mensual, día 5,
  **fijo** $1.640.000 en todas sus versiones, partes iguales, 24 cuotas, la
  última el **2027-06-05**. La del 2026-12-05 está confirmada (es real y ya está
  en el valor declarado); quedan **6 sin resolver** (enero a junio de 2027).
- **Cuentas de Nosotros** (F6b): Efectivo de la casa $350.001 y CDT de los dos
  $10.000.000 = **$10.350.001**, sin cambios.
- **Marca de C-10**: la recurrencia paga el inmueble. Suma al bien **solo** las
  instancias sin resolver con fecha posterior a la foto vigente del bien; excluye
  las confirmadas, omitidas y canceladas (ya reales o que no ocurren) y las
  anteriores a la foto (FR-041).

**La base de Nosotros** (sin saldo proyectado, C-7 (a): «sin ingresos
compartidos registrados»). Lleva el supuesto visible **«las cuotas las pagan
ustedes desde sus cuentas de Yo; aquí no se restan de ningún saldo»** (FR-080):
el patrimonio de Nosotros sube con pagos que bajan el saldo de cada Yo, en su
«tu parte».

| Cierre de | Valor proyectado del inmueble | Patrimonio de Nosotros | Compromisos del mes |
| --- | ---: | ---: | ---: |
| dic. 2026 | 30.000.000 | 40.350.001 | — |
| ene. 2027 | 31.640.000 | 41.990.001 | 1.640.000 |
| feb. 2027 | 33.280.000 | 43.630.001 | 1.640.000 |
| mar. 2027 | 34.920.000 | 45.270.001 | 1.640.000 |
| abr. 2027 | 36.560.000 | 46.910.001 | 1.640.000 |
| may. 2027 | 38.200.000 | 48.550.001 | 1.640.000 |
| jun. 2027 | **39.840.000** | **50.190.001** | 1.640.000 |
| jul. 2027 | 39.840.000 | 50.190.001 | — |
| ago. 2027 | 39.840.000 | 50.190.001 | — |

La parte de cada uno de cada cuota: **$820.000** y **$820.000**. En el Yo de cada
uno, esos $820.000 bajan el saldo en «tu parte» (C-6 (a)), y su parte del
inmueble (participación 50/50, `netWorthShares`) sube en el bloque aparte.

**E6b · sin la marca**: el valor del inmueble se queda en $30.000.000 y el
patrimonio de Nosotros en $40.350.001 todos los meses, con el aviso «6 cuotas de
"Cuota inicial constructora" no suben el valor de ningún bien en esta
proyección».

**Escenario «Entrega»** (de Nosotros):

- ajuste 9: **valor supuesto del inmueble $250.000.000 desde el 2027-07-01**;
- ajuste 7: **crédito supuesto de $200.000.000 al 12 % E.A.** (`120000`), **240
  cuotas**, primera el **2027-08-15**, desembolso a un tercero, responsabilidad
  50/50. **El desembolso es el mes anterior a la primera cuota**, el mismo día
  (2027-07-15, FR-061): la deuda aparece al cierre de julio. Tasa mensual a
  10^18: `9488792934582974`. Cuota teórica (ADR-022 §3.5): **$2.117.247**.
  Cuota 1: interés $1.897.759, capital $219.488, saldo **$199.780.512**. La
  cuota 240 sería $2.116.986.

| Cierre de | Patrimonio de Nosotros: base | Entrega |
| --- | ---: | ---: |
| jul. 2027 | 50.190.001 | 60.350.001 |
| ago. 2027 | 50.190.001 | 60.569.489 |

- **Estas cifras dicen lo que dicen sus supuestos, no un resultado:** el valor
  de $250.000.000 lo escribieron ustedes; el crédito va a un tercero y no entra a
  ninguna cuenta; los $10.160.000 entre el precio final menos el crédito
  ($50.000.000) y lo pagado ($39.840.000) **no están en el escenario** (si los
  pagan, es otro ajuste, un gasto único); y las cuotas, como en la base, las
  pagarían desde sus cuentas de Yo, donde aquí no se restan. La pantalla lista
  esos supuestos junto a la cifra y no la presenta como «ganancia» frente a la
  base: la diferencia (+$10.379.488 en agosto) solo se muestra con ellos al lado.
- Compromisos de agosto en «Entrega»: la cuota supuesta $2.117.247; la parte de
  cada uno, **$1.058.624** (Ana, que entró primero) y **$1.058.623** (Beto).
- La base de Yo de Ana y de Beto **no cambia** por este escenario (FR-083).

### E6d · Cambiar un gasto compartido repartido «por importes» (FR-061)

Gasto de Nosotros de $1.000.000, con la versión repartida $600.000 (Ana) y
$400.000 (Beto). Un escenario de Nosotros lo cambia:

| Importe nuevo | Ana | Beto |
| --- | ---: | ---: |
| fijo $1.000.001 | 600.001 | 400.000 |
| rango, extremo bajo $900.000 | 540.000 | 360.000 |
| rango, extremo alto $1.100.001 | 660.001 | 440.000 |

### E6c · El inmueble entregado con una valorización supuesta (FR-062)

«Entrega» con una **tasa de valorización que suponen de 6 % E.A.** (`60000`) en
el ajuste 9. Tasa mensual a 10^18: `4867550565343037`. La valorización se suma
al cierre de cada mes **posterior al mes de la fecha** del ajuste (julio no
valoriza; el primero es agosto), truncada al peso: agosto +$1.216.887, valor
**$251.216.887**; patrimonio de agosto **$61.786.376**, con «tasa que supones;
Juntia no la conoce ni la sugiere».

---

## E7 · Varias metas a la vez, en Yo de Ana (FR-050, FR-051)

Metas de Ana: **Viaje**, objetivo $6.800.000, saldo $2.000.000; **Fondo de
emergencia**, objetivo $10.000.000, saldo $2.600.000, con el aporte programado de
$300.000 el día 25 desde el 2026-12-25. Escenario «Tres metas», horizonte 60
meses, ajustes:

- aporte mensual de **$800.000 a Viaje**, día 2, desde el 2027-01-02, **6 meses**;
- **meta supuesta «Boda»**, objetivo $20.000.000, saldo $0, con un aporte mensual
  de **$500.000**, día 2, desde el 2027-01-02, sin fin.

| Meta | Mes en que llegaría a su objetivo | Saldo ese mes |
| --- | --- | ---: |
| Viaje | **junio de 2027** (6.º aporte) | 6.800.000 |
| Fondo de emergencia | **diciembre de 2028** (2.900.000 en diciembre de 2026 + 24 aportes) | 10.100.000 |
| Boda | **abril de 2030** (40.º aporte) | 20.000.000 |

- Copy: «Con estos supuestos, Viaje llegaría a su objetivo en junio de 2027»
  (GLOSSARY §9); nunca «llegará».
- Desde mayo de 2030 la Boda pasaría su objetivo: el excedente se muestra
  neutro (DEC-G05), sin aviso de error.
- **El saldo proyectado es el mismo que en la base** (E1): los aportes no lo
  bajan. A abril de 2027, lo apartado es $5.200.000 + $4.100.000 + $2.000.000 =
  **$11.300.000**, menor que el borde bajo del saldo ($16.142.171): sin aviso.
- **E7b**: con «Tres metas» y además el ajuste de E3, a abril de 2027 lo
  apartado ($11.300.000) pasa del borde bajo del saldo proyectado
  (−$2.457.829): aviso neutro, sin cifra de «faltante» ni «libre» (FR-051).
- **E7c**: «Tres metas» con horizonte de **12 meses** (hasta diciembre de 2027).
  Viaje llega en junio. **El Fondo de emergencia queda en $6.500.000 de
  $10.000.000** (2.900.000 + 12 × 300.000) y **la Boda en $6.000.000 de
  $20.000.000** (12 × 500.000): «con estos supuestos, no llegaría a su objetivo
  dentro del horizonte», sin proponer importes.
- Juntia no reparte, no ordena y no sugiere importes.

## E8 · Un inmueble de inversión, en Yo de Ana (FR-063)

Sobre E1. Ajustes:

- **ingreso nuevo «Arriendo» de $1.800.000**, mensual, día 5, **desde el
  2027-03-05 hasta el 2027-03-31**;
- **ingreso nuevo «Arriendo» de $1.800.000**, mensual, día 5, **desde el
  2027-05-05** (abril queda sin arriendo: la vacancia es el hueco entre los dos);
- **gasto mensual nuevo «Administración del apartamento» de $250.000**, día 5,
  desde el 2027-03-05.

«Cambiar o quitar un ingreso» (ajuste 1) solo apunta a recurrencias registradas;
un ingreso que solo existe en el escenario se corta con sus fechas.

| Cierre de | Saldo proyectado | Frente a la base |
| --- | --- | ---: |
| mar. 2027 | 15.569.128 a 17.509.132 | +1.550.000 |
| abr. 2027 | **17.442.171 a 19.867.176** | **+1.300.000** |

Sin cifra de rentabilidad (C-11 (a)).

---

## E9 · Privacidad (FR-066, FR-080 a FR-083; SC-003)

Ana tiene el escenario de Yo «Viaje» (E2), sus supuestos de la base (E1) y su
crédito S6. Nosotros tiene el escenario «Entrega» (E6).

| Comprobación | Resultado esperado |
| --- | --- |
| Beto lista los escenarios de Nosotros | Solo «Entrega» |
| Beto pide el escenario «Viaje» por su id | El **mismo error** que un id inexistente |
| Caro pide cualquier escenario o la base de Nosotros de la pareja | El mismo error |
| Base y escenarios de Nosotros, con y sin las recurrencias privadas, el crédito S6, las cuentas, los supuestos y los escenarios de Yo de Ana y de Beto | **Idénticos byte a byte** |
| Añadir a «Entrega» un abono al crédito S6 de Ana | **Rechazado** sin escribir ni auditar, con el mismo error que un id inexistente |
| Añadir a «Viaje» de Ana un abono al crédito de vivienda de Nosotros | Aceptado: es lo compartido que Ana puede leer (E9b); el resultado solo lo ve Ana |
| Añadir a «Viaje» de Ana un cambio en la recurrencia compartida del Arriendo | Rechazado: desde Yo, sobre lo de Nosotros, solo valen el abono a un crédito y el aporte a una meta (FR-066) |
| Beto archiva el crédito de vivienda o termina una recurrencia compartida a la que apunta un escenario de Yo de Ana | Se archiva o termina sin bloqueo (no hay FK); el ajuste de Ana queda «sin efecto», igual que si el elemento no existiera, y a Beto nada le avisa del escenario de Ana |
| Recuentos, exportación de Beto, errores | Ningún dato ni escenario de Yo de Ana |

### E9b · Un abono de Yo a un crédito de Nosotros (FR-066, FR-082)

El crédito de vivienda de Nosotros es S2 tras el abono de F3, 50/50, con su
recurrencia vinculada (de ahí los $519.179 de «tu parte»). Escenario de Yo de
Ana «Abono a la vivienda»: abono único de **$2.000.000 el 2027-01-20, «reducir
plazo»**, después de la cuota 25.

- **El saldo de Ana baja el importe completo** ($2.000.000 en enero), porque sale
  de sus cuentas.
- La deuda de la vivienda se proyecta con la tabla simulada desde el 2027-01-20 y
  la cuota sale de ella desde febrero, el mes de la primera cuota programada
  posterior al abono (FR-030): como es «reducir plazo», la cuota sigue en $1.038.358 y «tu parte» de
  la cuota no cambia ($519.179).
- **«Tu parte» de la deuda** baja según `creditShares` (50/50):

  | Cierre de | Saldo de la vivienda: base | Escenario | Tu parte: base | Escenario |
  | --- | ---: | ---: | ---: | ---: |
  | ene. 2027 | 84.777.601 | 82.777.601 | 42.388.801 | 41.388.801 |
  | feb. 2027 | 84.466.890 | 82.449.724 | 42.233.445 | 41.224.862 |
  | abr. 2027 | 83.837.444 | 81.785.503 | 41.918.722 | 40.892.752 |

- La diferencia se ve en una línea propia, **«aportado a lo de Nosotros:
  $2.000.000»**, junto a «tu parte de la deuda baja $1.000.000 en enero»: Ana ve
  que la otra mitad del abono reduce la parte de Beto, sin esconderlo. Lo propio
  y «tu parte» siguen sin sumarse.
- El crédito terminaría en la cuota 160 en lugar de la 167.
- **La base de Nosotros y la de Beto no cambian** (FR-083); Beto no ve nada del
  escenario.

### E9c · La misma regla de corte en «tu parte» (FR-030, FR-082)

Como E9b con «reducir plazo» (la cuota no cambia): con la recurrencia de la
vivienda el día 25, 5 o 15 y el abono el 2027-01-20, 01-10 o 01-15, «tu parte»
de cada mes es **la misma que en la base**. Si el abono es de $200.000.000 el
2027-01-10 (saldado antes de la cuota de enero), con la recurrencia el día 25,
«tu parte» de enero queda en **$1.445.000 a $1.470.001** (sin los $519.179).

## E10 · Datos viejos y ajustes sin efecto (FR-020, FR-066, FR-069)

- **E10a**: el punto de partida de E1 dice «1 de 3 desactualizado» y su fecha más
  antigua es 2026-11-05 (la Billetera). La Billetera **sigue sumando**.
- **E10b**: si la foto de Ahorros fuera del 2026-10-01 (80 días), diría «2 de 3
  desactualizados» y la fecha más antigua sería 2026-10-01; las cifras de E1 no
  cambian.
- **E10c**: un escenario con el ajuste «cambiar el Gimnasio a $200.000 desde
  enero»; después, Ana termina la recurrencia del Gimnasio en diciembre. El
  ajuste queda **«sin efecto»** (se dice) y el escenario calcula como si no
  existiera; no se aplica a otra recurrencia ni se borra.
- **E10d · ajustes con fecha ya pasada** (FR-069). Ana guardó el 2026-12-20 un
  escenario con un gasto único de $6.800.000 el 2027-02-10 (E2) y un ingreso
  nuevo de $4.300.000 mensuales desde el 2027-01-15. Lo abre el **2027-03-01**:
  el gasto único queda **«ya pasó, sin efecto»**, a la vista, y no resta nada; el
  ingreso mensual se aplica **desde hoy** (la primera instancia es la del
  2027-03-15). Ese día **renombra** el escenario y lo guarda: se acepta, porque
  los dos ajustes no cambiaron. Si añade un gasto único con fecha 2027-02-20, ese
  ajuste nuevo se rechaza («la fecha ya pasó»), sin escribir nada.

---

- **E10e · guardar con un ajuste sin efecto** (FR-066). En el escenario de E10c,
  Ana **renombra** y añade un gasto único nuevo: **se acepta**, y el ajuste del
  Gimnasio se conserva igual, «sin efecto». Si cambia su importe a $210.000, se
  **rechaza** sin escribir, con el mismo error que un id inexistente. Lo mismo
  con un abono de Ana a un crédito de Nosotros que Beto archivó (E9): se conserva
  y la lectura no dice si fue archivado o si Ana perdió el acceso.

## Propiedades (todas las pruebas)

- **Banda ordenada:** en cada mes, el borde bajo ≤ el borde alto; sin estimados,
  son iguales. Nunca aparece un punto medio.
- **Una sola fuente por cuota:** como en la 011 (F3), una cuota sale de su
  recurrencia vinculada o de su tabla, nunca de las dos; con un ajuste sobre el
  crédito, desde su fecha, de la tabla simulada, y la recurrencia vinculada se
  suprime (E5c, E5d).
- **Aportes fuera del saldo:** ningún aporte a una meta, real, programado o de
  un ajuste, cambia el saldo proyectado.
- **Marca de C-10:** con la marca, cada cuota fija sin resolver posterior a la
  foto sube el bien de su contexto por el importe completo y, en cada Yo, baja el
  saldo (o «tu parte») por su parte: las igualdades son por contexto, no por
  persona (FR-091); sin marca, el bien no cambia.
- **Escenario vacío:** un escenario sin ajustes da exactamente la base.
- **Datos intactos:** crear, editar, comparar y borrar escenarios no cambia
  ninguna métrica de §5.1, DEC-G04, presupuestos, distribución, Recurrentes,
  Flujo, metas, créditos ni patrimonio.
- **Sin contextos cruzados:** un escenario de Nosotros no cambia la proyección de
  Yo, y uno de Yo no cambia la base ni los escenarios de Nosotros (E9b).
- **Matriz por contexto:** cada tipo de ajuste solo se acepta en los contextos de
  la matriz de FR-061; en Nosotros no hay ingresos, invertir ni `base_override`.
- **Ajustes con fecha pasada:** un único vencido no cambia nada; uno mensual solo
  cuenta desde hoy (E10d).
- **Partes:** en cada línea de Nosotros que tiene parte de cada uno, las dos
  partes suman exactamente lo de Nosotros.
- **Determinismo:** las mismas entradas y el mismo «hoy» dan el mismo resultado.
- **Recalculado al leer:** un escenario guardado y abierto con otro «hoy» o con
  otros datos da el resultado de ese momento (SC-008).
- **Sin flotantes:** importes en `bigint`; tasas en millonésimas y a 10^18.
