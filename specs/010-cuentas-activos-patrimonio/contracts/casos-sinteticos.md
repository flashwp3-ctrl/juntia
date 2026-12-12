# Casos sintéticos del patrimonio (SC-001)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son el resultado esperado de SC-001 y de FR-070 a FR-072, y
están escritos para las opciones (a) de Clarify ([clarify-preguntas.md](../clarify-preguntas.md)):
si una respuesta es otra, el caso que dependa de ella se reescribe antes del GO.

**Cómo se calculó, aparte de la implementación.** La sesión de documentación de
la spec lo hizo el 12 de diciembre de 2026 a mano y lo comprobó con una
calculadora de enteros fuera del repo. No hay algoritmo nuevo: son sumas, una
resta y el reparto de mayor residuo de ADR-002 (pesos enteros; el empate va a
quien entró antes en la pareja). El saldo del crédito **no** se calcula aquí:
sale de la tabla S1 de la 009 ([casos-sinteticos.md de la 009](../../009-creditos-deudas/contracts/casos-sinteticos.md)).
El PR A copia estas cifras a `tests/fixtures/net-worth/cases.ts` y **no las
recalcula** con el código que prueba. Si una no coincide al peso, gana la
investigación, no la prueba, y va al gestor.

**Fecha de cálculo común («hoy»):** 20 de diciembre de 2026, en `America/Bogota`.
**Personas:** Ana (entró primero a la pareja) y Beto. Caro es una tercera cuenta,
sin pareja con ninguno.

---

## P1 · Yo, solo cuentas (Ana)

| Elemento | Tipo | Foto vigente | Fecha |
| --- | --- | ---: | --- |
| Ahorros | ahorros | 3.250.000 | 2026-12-18 |
| Billetera | efectivo | 180.000 | 2026-12-01 |
| CDT a 180 días | CDT | 8.000.000 | 2026-11-30 |
| Corriente | corriente | *sin foto* | — |

**Activos $11.430.000 · deudas: ninguna registrada · patrimonio neto
$11.430.000.** «Corriente» aparece «sin saldo», no suma y no es $0 (FR-001,
FR-023). Sin ningún elemento de deuda, la sección de deudas muestra su estado
vacío, no «$0» (DEC-R01); el neto es igual a los activos.

## P2 · La foto vigente (FR-021)

Fotos de «Ahorros», en el orden en que se registraron:

| # | Fecha de la foto | Importe | Estado |
| --- | --- | ---: | --- |
| 1 | 2026-11-01 | 2.900.000 | |
| 2 | 2026-12-10 | 3.120.000 | |
| 3 | 2026-12-10 | 3.050.000 | registrada después de la 2 |
| 4 | 2026-12-15 | 3.400.000 | **anulada** |
| 5 | 2026-11-20 | 9.999.900 | con fecha pasada, registrada al final |

**Vigente: la 3, $3.050.000.** La 4 está anulada; entre las del 10 de diciembre
gana la registrada después; la 5 tiene una fecha anterior y no gana aunque sea la
última registrada. Si se anula también la 3, rige la 2 ($3.120.000); si se anulan
todas, «Ahorros» vuelve a «sin saldo».

## P3 · Patrimonio neto negativo (Ana, otro escenario)

| Elemento | Clase | Foto vigente |
| --- | --- | ---: |
| Ahorros | cuenta | 1.200.000 |
| Tarjeta | otra deuda (C-3) | 2.450.000 |

**Activos $1.200.000 · deudas $2.450.000 · patrimonio neto −$1.250.000**, con su
signo y en tono neutro (US3, escenario 3).

## P4 · Nosotros: un bien con su crédito

Crédito de vivienda de Nosotros = **S1 de la 009** ($95.000.000 al 10,8 % E.A., 180
cuotas, sin seguros), con la primera cuota el 15 de enero de 2025 y día de pago
15. La cuota 24 vence el 15 de diciembre de 2026 y la 25, el 15 de enero de 2027.
Al 20 de diciembre de 2026, `creditBalanceAt` da el saldo después de la cuota 24:
**$89.085.668**, con origen «según la tabla, con pagos puntuales» (009, fila 24
de S1). Si el contrato de la 009 da otra cifra en esa fecha, se para: es una
diferencia de contrato, no de esta spec.

| Elemento | Clase | Valor o saldo | Fecha |
| --- | --- | ---: | --- |
| Apartamento | bien (vivienda) | 230.000.000 | 2026-08-01 |
| CDT de los dos | cuenta (CDT) | 10.000.000 | 2026-12-01 |
| Crédito de vivienda | crédito (009), vinculado al apartamento | 89.085.668 | calculado |

**Activos $240.000.000 · deudas $89.085.668 · patrimonio neto $150.914.332.**
En el apartamento, «valor menos lo que se debe»: **$140.914.332**, rotulado como
estimado. El vínculo no cambia ninguna suma: el crédito resta una sola vez
(FR-064).

**P4b.** Con el crédito pagado (un abono que lo salda, 009), las deudas son $0 y
el patrimonio neto, $240.000.000. Con el crédito activo y el CDT archivado, activos $230.000.000 y neto $140.914.332.

## P5 · Participación y residuos (FR-051, FR-072)

P4, más «Efectivo de la casa», de Nosotros, $350.001 al 2026-12-19. Participación
y responsabilidad:

| Elemento | Valor o saldo | Reparto | Ana | Beto |
| --- | ---: | --- | ---: | ---: |
| Apartamento | 230.000.000 | 50/50 | 115.000.000 | 115.000.000 |
| CDT de los dos | 10.000.000 | 60/40 | 6.000.000 | 4.000.000 |
| Efectivo de la casa | 350.001 | 50/50 | **175.001** | 175.000 |
| Crédito de vivienda | 89.085.668 | 60/40 (responsabilidad, 35.3) | **53.451.401** | 35.634.267 |

- Efectivo: 175.000,5 y 175.000,5 empatan en el residuo; el peso va a Ana, que
  entró primero (ADR-002, nota 20.8).
- Crédito: 53.451.400,8 y 35.634.267,2; el peso sobrante va al mayor residuo
  (Ana, 0,8). La parte del crédito la da el reparto de la 009 (ADR-022 §7), no esta
  spec.

**Nosotros:** activos $240.350.001 · deudas $89.085.668 · neto **$151.264.333**.

**«Tu parte de lo de Nosotros»:**

| | Activos | Deudas | Neto |
| --- | ---: | ---: | ---: |
| Ana | 121.175.001 | 53.451.401 | **67.723.600** |
| Beto | 119.175.000 | 35.634.267 | **83.540.733** |

Las partes suman exactamente lo de Nosotros: 67.723.600 + 83.540.733 =
151.264.333, y lo mismo en activos y en deudas, elemento por elemento.

## P6 · La vista de Yo de Ana (FR-053, C-5)

P1 más P5: **lo tuyo, neto $11.430.000**; **tu parte de lo de Nosotros, neto
$67.723.600**, en un bloque aparte. La respuesta de la lectura **no tiene ningún
campo con la suma de las dos** ($79.153.600), y ninguna pantalla la muestra.

## P7 · Las metas no suman (FR-060, C-6)

P1, más una meta privada de Ana, «Viaje», con saldo de $2.000.000 (aportes
`reserved`). **Activos siguen en $11.430.000.** La nota fija de las metas aparece.
`total_destinado_neto` y el resto de métricas de DEC-G04 de diciembre dan lo
mismo con y sin los elementos de P1 (SC-002).

## P8 · Inmueble sobre planos (FR-034, C-8)

Beto, en Yo: «Apartamento sobre planos», bien de tipo inmueble sobre planos, con
lo pagado hasta hoy **$42.000.000** al 2026-12-05, y precio del inmueble
terminado **$310.000.000** como dato informativo.

**Activos $42.000.000 · patrimonio neto $42.000.000.** Los $310.000.000 no suman
en ningún total.

## P9 · Privacidad por equivalencia (FR-080, FR-082; SC-003)

Con las cuentas de Ana, Beto y Caro:

1. Las lecturas de Nosotros de P5, hechas por Ana y por Beto, son **idénticas
   byte a byte** con y sin los elementos de Yo de Ana (P1) y de Beto (P8).
2. Beto y Caro leen cero elementos de Yo de Ana por cualquier lectura pública;
   pedir uno por su identificador da **el mismo error** que uno que no existe.
3. Con todo en Yo (sin elementos de Nosotros), el patrimonio de Nosotros devuelve
   su estado vacío, no una cifra (FR-082).
4. Vincular un bien de Yo con un crédito de Nosotros, o al revés, se rechaza sin
   escribir (FR-081).

## P10 · Desactualización (FR-040 a FR-042, C-13)

Umbrales de C-13 (a), en días; un dato está desactualizado si **han pasado más
días que el umbral** desde su fecha.

| Elemento | Tipo | Umbral | Fecha de la foto | Días | ¿Desactualizado? |
| --- | --- | ---: | --- | ---: | --- |
| Ahorros | ahorros | 30 | 2026-11-20 | 30 | No (límite) |
| Ahorros 2 | ahorros | 30 | 2026-11-19 | 31 | **Sí** |
| Billetera | efectivo | 30 | 2026-11-05 | 45 | **Sí** |
| CDT | CDT | 90 | 2026-11-30 | 20 | No |
| Tarjeta | otra deuda | 30 | 2026-11-10 | 40 | **Sí** |
| Apartamento | vivienda | 365 | 2026-08-01 | 141 | No |
| Carro | vehículo | 365 | 2025-12-20 | 365 | No (límite) |
| Moto | vehículo | 365 | 2025-12-19 | 366 | **Sí** |

El patrimonio dice **«4 datos desactualizados»** y los sigue sumando con su fecha.

---

## Propiedades (todas las pruebas)

- **Neto:** patrimonio neto = activos − deudas, siempre, por contexto.
- **Partes:** en cada elemento de Nosotros, la suma de las partes es exactamente
  su valor; por tanto, la suma de «tu parte» de los dos es exactamente lo de
  Nosotros (en activos, deudas y neto).
- **Foto vigente:** no depende del orden de lectura; anular la vigente devuelve
  la anterior no anulada.
- **Determinismo:** las mismas entradas dan siempre el mismo resultado.
- **Sin efecto en métricas:** con y sin elementos, toda métrica de §5.1, DEC-G04,
  presupuestos, distribución, metas y créditos dan lo mismo.
- **Sin flotantes:** importes en `bigint`; las partes, con aritmética entera.
