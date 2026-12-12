# Casos sintéticos de amortización (28.15, clase 1)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son la tabla esperada de SC-001 y de V2 (ADR-022).

**Cómo se calculó, aparte de la implementación.** El gestor de la spec lo hizo el
11 de diciembre de 2026 con un script de referencia **fuera del repo**, en
`BigInt` a escala **10^60**, y la tasa mensual se trunca a 30 decimales.
ADR-022 usa 10^18, así que la tasa sale de un cálculo distinto. Corrección del
11 de diciembre de 2026, tras la revisión del gestor: la primera versión usaba
10^30 con la potencia truncada a esa escala, y la bisección se pasaba en una
unidad del último decimal. Ninguna fila de las tablas cambió. Sigue las reglas de ADR-022 §3 y §4 y las decisiones
R1 a R5 del Plan. El PR A copia estas cifras a
`tests/fixtures/credits/cases.ts` y a la prueba pgTAP de `credit_validate`
(ADR-022 §5), y **no las recalcula** con el código que
prueba. Si una cifra no coincide al peso, gana la investigación, no la prueba:
es una diferencia de algoritmo y va al gestor.

Tasa común de S1 a S5: **10,8 % E.A.** (`rate_ea_millionths = 108000`).
Mensual de referencia, truncada a 30 decimales: `i = 0,008583006947708344005213549339`.

## S1 · Desembolso sin abonos

$95.000.000, 180 cuotas, sin seguros. Cuota del banco = cuota teórica
redondeada al peso: **$1.038.358**.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 1 | 815.386 | 222.972 | 1.038.358 | 94.777.028 |
| 2 | 813.472 | 224.886 | 1.038.358 | 94.552.142 |
| 24 | 766.952 | 271.406 | 1.038.358 | 89.085.668 |
| 25 | 764.623 | 273.735 | 1.038.358 | 88.811.933 |
| 179 | 17.597 | 1.020.761 | 1.038.358 | 1.029.451 |
| 180 | 8.836 | 1.029.451 | **1.038.287** | 0 |

180 cuotas · intereses totales **$91.904.369** · capital amortizado **$95.000.000**.
La última es $71 menor: absorbe el residuo del redondeo de la cuota.

## S2 · S1 con abono de $4.000.000 tras la cuota 24, «reducir plazo»

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 24 | 766.952 | 271.406 | 1.038.358 | 89.085.668 |
| *abono* | | 4.000.000 | | 85.085.668 |
| 25 | 730.291 | 308.067 | 1.038.358 | 84.777.601 |
| 166 | 10.371 | 1.027.987 | 1.038.358 | 180.351 |
| 167 | 1.548 | 180.351 | **181.899** | 0 |

**167 cuotas** (13 menos) · intereses totales $81.549.327 · intereses que se
dejan de pagar frente a S1: **$10.355.042**. Capital de cuotas $91.000.000 más
el abono = $95.000.000.

**S2 con fecha de cuota.** Si el abono tiene la fecha de vencimiento de la cuota
24, se aplica después de ella (R4; ADR-022 §4) y la tabla es **exactamente** la
de S2. La prueba registra los dos: el abono un día después de la cuota 24 y el
abono el mismo día.

## S3 · S1 con el mismo abono, «reducir cuota»

La cuota se recalcula con la fórmula de ADR-022 §3.5 sobre $85.085.668 y las
156 cuotas que quedan: **$991.735**.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 25 | 730.291 | 261.444 | 991.735 | 84.824.224 |
| 26 | 728.047 | 263.688 | 991.735 | 84.560.536 |
| 179 | 16.807 | 974.928 | 991.735 | 983.262 |
| 180 | 8.439 | 983.262 | **991.701** | 0 |

180 cuotas · intereses totales $88.631.218 · se dejan de pagar **$3.273.151**.

## S4 · Seguros que cambian

Igual que S1, con seguros de $85.000 desde la cuota 1. La cuota del banco es
$1.123.358 (= $1.038.358 + $85.000).

- **S4a.** Desde la cuota 13, seguros de $92.000 **y** un evento de cuota del
  banco de $1.130.358. La parte de capital e interés no cambia: **la tabla de
  capital e interés es idéntica a S1**. Seguros pagados en total: 12 × 85.000 +
  168 × 92.000 = **$16.476.000**.
- **S4b.** Desde la cuota 13, seguros de $92.000 **sin** evento de cuota: la
  parte de capital e interés baja a $1.031.358. Cuota 24: interés 767.642 y
  capital 263.716, con saldo 89.173.746 después. Cuota 180: interés 31.006 y
  capital 3.612.502, total **$3.643.508**. Intereses totales $93.340.590. Es
  el caso que prueba que la última cuota absorbe un residuo grande y que el
  aviso de FR-050 aparece.

## S5 · Punto de partida

Crédito en curso registrado desde el saldo de hoy: **$60.000.000**, 96 cuotas
restantes y cuota del banco **$919.990**, que es la teórica.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 1 | 514.980 | 405.010 | 919.990 | 59.594.990 |
| 95 | 15.591 | 904.399 | 919.990 | 912.094 |
| 96 | 7.829 | 912.094 | **919.923** | 0 |

Intereses totales $28.318.973. Lo pagado antes del punto de partida es «sin
desglosar» y no aparece en ninguna suma.

## S6 · Tasa 0

$10.000.000 a 36 cuotas. La cuota es `⌊P / n⌋` = **$277.777** (R2). La cuota 36
es **$277.805**: lleva el resto. Intereses $0.

## S7 · Ancla a mitad de vida

S1 sin abonos hasta la cuota 60, cuyo saldo calculado después es $77.596.277.
Con la fecha de la cuota 60 se registra un saldo del extracto de
**$80.000.000** como punto de partida, con **120 cuotas restantes**, y sin
evento de cuota del banco. **Manda la cuota vigente** ($1.038.358, C-5) y las
120 cuotas fijan el último periodo (ADR-022 §4). La teórica de ese tramo es
$1.070.523: pasa la tolerancia ($519), así que **aparece el aviso**.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 60 | 669.178 | 369.180 | 1.038.358 | 77.596.277 |
| *ancla* | | | | 80.000.000 |
| 61 | 686.641 | 351.717 | 1.038.358 | 79.648.283 |
| 62 | 683.622 | 354.736 | 1.038.358 | 79.293.547 |
| 179 | 74.156 | 964.202 | 1.038.358 | 7.675.615 |
| 180 | 65.880 | 7.675.615 | **7.741.495** | 0 |

La diferencia de $2.403.723 entre el ancla y lo calculado **no** es interés ni
capital (28.10, condición 4): no entra en lo pagado por componente. Desde el
ancla, el capital amortizado suma exactamente $80.000.000.

## S8 · Abono mensual (simulador y registrado)

S1 con un abono de $300.000, «reducir plazo», después de cada cuota desde la 24.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 25 | 762.048 | 276.310 | 1.038.358 | 88.509.358 |
| 122 | 18.018 | 1.020.340 | 1.038.358 | 1.078.889 |
| 123 | 6.685 | 778.889 | **785.574** | 0 |

**123 cuotas**, 99 abonos ($29.700.000), intereses totales $62.165.250. Se dejan
de pagar **$29.739.119** frente a S1. El capital de las cuotas más los abonos
suma $95.000.000.

## S9 · «Reducir cuota» después de «reducir plazo»

S1, más un abono de $4.000.000 «reducir plazo» con la fecha de la cuota 24, más
uno de $3.000.000 «reducir cuota» con la fecha de la cuota 36; cada uno se aplica
después de su cuota (R4). La cuota se recalcula con la fórmula de ADR-022 §3.5
sobre el saldo y las cuotas que le quedan a la tabla **vigente**: la de S2
termina en la 167, así que quedan 167 − 36 = **131**, no las 144 del plazo
original. El tramo nuevo termina en su última cuota, que paga el saldo. Cifras
calculadas aparte con un motor independiente que reproduce S1 y S2 al peso.

| Cuota | Interés | Capital | Cuota | Saldo después |
| --- | ---: | ---: | ---: | ---: |
| 24 | 766.952 | 271.406 | 1.038.358 | 89.085.668 |
| *abono 1 (plazo)* | | 4.000.000 | | 85.085.668 |
| 25 | 730.291 | 308.067 | 1.038.358 | 84.777.601 |
| 36 | 699.924 | 338.434 | 1.038.358 | 81.209.257 |
| *abono 2 (cuota)* | | 3.000.000 | | 78.209.257 |
| 37 | 671.271 | 325.298 | 996.569 | 77.883.959 |
| 38 | 668.479 | 328.090 | 996.569 | 77.555.869 |
| 166 | 16.889 | 979.680 | 996.569 | 988.024 |
| 167 | 8.480 | 988.024 | **996.504** | 0 |

Cuota nueva **$996.569** · **167 cuotas** · última $996.504 (residuo de −$65) ·
intereses totales $79.931.362 · se dejan de pagar **$11.973.007** frente a S1 y
**$1.617.965** frente a S2 · capital amortizado $88.000.000.

La variante incorrecta (recalcular sobre 180 − 36 = 144) da una cuota de
$948.248, 180 cuotas y un «ahorro» frente a S2 de −$4.379.396: un abono que
alarga el crédito. Las pruebas exigen las 167 cuotas y un ahorro positivo
frente a S2.

## Propiedades (todas las pruebas)

- **Por tramo**: entre un ancla y la siguiente (o el final), el capital
  amortizado más los abonos es exactamente el saldo con que empieza el tramo (el
  capital, el saldo de partida o el del ancla). Sin anclas, es el capital. La
  diferencia de un ancla con lo calculado no es capital (S7).
- Ningún saldo es negativo.
- Sin eventos, la cuota es fija salvo la última.
- Las mismas entradas dan la misma tabla, con o sin reordenar los eventos que
  tienen la misma fecha (R4).
- **Un abono nunca alarga el crédito ni da interés ahorrado negativo**: sobre
  cualquier tabla (con abonos «plazo» o «cuota», cambios de cuota o de seguros, o
  un ancla), un abono más después del último ancla, en «plazo» o en «cuota», no
  deja más cuotas ni más interés total.
- **Equivalencia del simulador** (FR-081): `simulateCredit(S1, abono de
  $4.000.000 tras la cuota 24)` da, en «plazo», la tabla de S2 y, en «cuota», la
  de S3, fila por fila. Con el abono mensual, da la tabla de S8.
- **Propiedad del abono mensual simulado:** para cualquier abono mensual
  `a > 0`, el resultado es igual a registrar la misma serie de abonos. El número
  de cuotas y los intereses totales no crecen al subir `a`, y con `a = 0` la
  tabla es la de S1.
- **Validación sobre la tabla completa** (FR-034): sobre S1, un abono que salda
  el crédito tras la cuota 30 ($87.407.609, el saldo en esa fecha) se acepta y
  lo deja pagado. Después, un abono **con fecha pasada** de $4.000.000 tras la
  cuota 24 se **rechaza**: recalculada la tabla, el abono de la cuota 30 pasaría
  del saldo. Lo mismo pasa con una revisión de las condiciones que baje el
  capital. Anular el abono que salda el crédito lo devuelve a activo.
- Tasa mensual de referencia en el barrido de V1, **truncada** a 30 decimales.
  La implementación a 10^18 debe ser su truncación exacta a 18:
  0 % → 0 · 0,0001 % → 0,000000083333295138913290877268 · 25 % →
  0,018769265121506027331890710787 · 100 % → 0,059463094359295264561825294946.

## Tolerancia del aviso

Sobre la parte de capital e interés (`cuota_ci`), frente a la teórica del último
tramo (ADR-022 §3.7). Para S1, `máx($100, 0,05 % × 1.038.358)` = **$519**. Una cuota del banco de
$1.038.800 no avisa; una de $1.039.000 sí.
