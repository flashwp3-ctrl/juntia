# Casos sintéticos de amortización (28.15, clase 1)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son la tabla esperada de SC-001 y de V2 (ADR-022).

**Cómo se calculó, aparte de la implementación.** El gestor de la spec lo hizo el
11 de diciembre de 2026 con un script de referencia **fuera del repo**, en
`BigInt` a escala **10^30**. ADR-022 usa 10^18, así que la tasa mensual sale de
una bisección distinta. Sigue las reglas de ADR-022 §3 y §4 y las decisiones
R1 a R4 del Plan. El PR A copia estas cifras a
`tests/fixtures/credits/cases.ts` y **no las recalcula** con el código que
prueba. Si una cifra no coincide al peso, gana la investigación, no la prueba:
es una diferencia de algoritmo y va al gestor.

Tasa común de S1 a S5: **10,8 % E.A.** (`rate_ea_millionths = 108000`).
Mensual de referencia: `i = 0,008583006947708344005213549340`.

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

## Propiedades (todas las pruebas)

- El capital amortizado más los abonos es exactamente el capital o el saldo de
  partida.
- Ningún saldo es negativo.
- Sin eventos, la cuota es fija salvo la última.
- Las mismas entradas dan la misma tabla, con o sin reordenar los eventos que
  tienen la misma fecha (R4).
- Tasa mensual de referencia en el barrido de V1 (escala 10^30), contra la que la
  implementación a 10^18 no puede diferir en más de 1 unidad de 10^−18:
  0 % → 0 · 0,0001 % → 0,000000083333295138913290877269 · 25 % →
  0,018769265121506027331890710787 · 100 % → 0,059463094359295264561825294946.

## Tolerancia del aviso

Para S1, `máx($100, 0,05 % × 1.038.358)` = **$519**. Una cuota del banco de
$1.038.800 no avisa; una de $1.039.000 sí.
