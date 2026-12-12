# Casos sintéticos del patrimonio (SC-001)

**Todo es ficticio.** Ninguna cifra sale de los fundadores ni de
`docs/propuestas/`. Son el resultado esperado de SC-001 y de FR-070 a FR-072, y
siguen las respuestas de Clarify (C-1 a C-15, todas en (a); spec, «Session
2026-12-12 · Clarify»), que el maestro registra como la decisión 37.

**Unidad y nombres.** Todos los importes están en **pesos enteros**, la unidad
del dominio de patrimonio (spec, FR-071); las fotos se guardan en unidades
menores y la frontera las divide entre 100. «Activos» y «deudas» son los nombres
**internos** de los totales (FR-087): el rótulo visible de lo que tienen lo fija
el comp 10·1. **Sin deudas vigentes**, las deudas son «ninguna» y no 0, y el
neto es igual a los activos (FR-073); la fixture lo representa como `null`.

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

**Activos $11.430.000 · deudas: ninguna (`null`) · patrimonio neto
$11.430.000.** «Corriente» aparece «sin saldo», no suma y no es $0 (FR-001,
FR-023). Sin deudas vigentes, la sección de deudas muestra su estado vacío, no
«$0» (DEC-R01; FR-073); el neto es igual a los activos.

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
todas, «Ahorros» vuelve a «sin saldo». Si dos fotos coincidieran en fecha y en
`created_at`, gana la de `id` mayor (FR-021): el resultado nunca depende del
orden de lectura.

### P2b · «Sin cambio» sobre una foto vieja (FR-025; Plan, R3)

En este caso, «Ahorros» y «Billetera» son elementos **de Nosotros** (no los de Yo
de Ana de P1 y P2): solo así Beto puede escribir en «Ahorros». Las cifras no cambian.

Ana abre «Revisar saldos» con «Ahorros» en la foto 3 ($3.050.000) y «Billetera»
en $180.000. Antes de que guarde, Beto escribe en «Ahorros» un saldo nuevo de
$2.700.000 con fecha de hoy. Ana guarda «sin cambio» en «Ahorros»
(`confirms_snapshot_id` = la 3) y un importe nuevo de $150.000 en «Billetera».

1. La base rechaza el lote entero: no se escribe ninguna foto, tampoco la de
   «Billetera». Rige la foto de Beto, $2.700.000.
2. Juntia marca «Ahorros», muestra los $2.700.000 para revisarlos y conserva el
   borrador de $150.000 de «Billetera».
3. Si en vez de «sin cambio» Ana hubiera escrito un importe nuevo en «Ahorros»,
   el lote se guarda: rige el de Ana, registrado después, y la foto de Beto queda
   en el historial (R2).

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

**P4b.** Con el crédito pagado (un abono que lo salda, 009), no queda ninguna
deuda vigente: las deudas son «ninguna» (`null`), como en P1 (FR-073), y el
patrimonio neto, $240.000.000. Si en lugar de pagarse el crédito se **archiva**,
el resultado es el mismo, por su estado, aunque su saldo según la tabla siga
siendo $89.085.668 (FR-030). Con el crédito activo y el CDT archivado, activos $230.000.000 y neto $140.914.332.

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
  (Ana, 0,8). La parte del crédito la da `creditShares` de la 009 (ADR-022 §7);
  la de los elementos, el reparto propio de `src/domain/net-worth/shares` (Plan,
  R5). Con las mismas entradas, los dos dan lo mismo.

**Nosotros:** activos $240.350.001 · deudas $89.085.668 · neto **$151.264.333**.

**«Tu parte de lo de Nosotros»:**

| | Activos | Deudas | Neto |
| --- | ---: | ---: | ---: |
| Ana | 121.175.001 | 53.451.401 | **67.723.600** |
| Beto | 119.175.000 | 35.634.267 | **83.540.733** |

Las partes suman exactamente lo de Nosotros: 67.723.600 + 83.540.733 =
151.264.333, y lo mismo en activos y en deudas, elemento por elemento.

### P5b · Un bien de más de $999.999.999 (FR-051; Plan, R5)

El reparto de los elementos no tiene el tope de un gasto (`MAX_COP_PESOS =
999.999.999`, que `splitAmount` hace cumplir lanzando un error). Dos elementos
sueltos de Nosotros, aparte de P5:

| Elemento | Valor | Reparto | Ana | Beto |
| --- | ---: | --- | ---: | ---: |
| Finca | 1.234.567.891 | 60/40 | **740.740.735** | 493.827.156 |
| Edificio (en el tope de la foto) | 999.999.999.999 | 50/50 | **500.000.000.000** | 499.999.999.999 |

- Finca: 740.740.734,6 y 493.827.156,4; el peso sobrante va al mayor residuo
  (Ana, 0,6). Suma: 1.234.567.891.
- Edificio: 499.999.999.999,5 y 499.999.999.999,5 empatan; el peso va a Ana, que
  entró primero. Suma: 999.999.999.999, el tope de una foto
  (99.999.999.999.900 en unidades menores; `data-model.md`).

La lectura de Nosotros **no falla** con estos valores, y la entrada monetaria de
Patrimonio los admite, los edita y los actualiza en lote al peso (Plan, R11). Una prueba comprueba que
el reparto de patrimonio da estas cifras con valores en los que `creditShares`
lanzaría el error: por eso el reparto de los elementos no lo reutiliza.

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

**Activos $42.000.000 · deudas: ninguna · patrimonio neto $42.000.000.** Los
$310.000.000 no suman en ningún total.

### P8b · Lo que falta pagarle a la constructora no es deuda (FR-036)

P8, y Beto intenta crear en Yo una otra deuda «Saldo constructora» por
$268.000.000 (310.000.000 − 42.000.000) al 2026-12-05.

1. **Al crearla**, Juntia muestra el aviso de FR-036 (hay un inmueble sobre
   planos activo en el mismo contexto), **sin bloquear**.
2. **Si Beto la guarda de todos modos**, el cálculo hace lo declarado: activos
   $42.000.000 · deudas $268.000.000 · neto **−$226.000.000**. Es el resultado
   equivocado que el aviso existe para evitar: resta un saldo que el bien nunca
   sumó.
3. **Sin el inmueble sobre planos** (o con él archivado), la misma otra deuda
   no da el aviso de FR-036.
4. El aviso de FR-036 en Yo de Beto no considera un inmueble sobre planos de Yo
   de Ana, ni al revés (R10).

## P9 · Privacidad por equivalencia (FR-080, FR-082; SC-003)

Con las cuentas de Ana, Beto y Caro:

1. Las lecturas de Nosotros de P5, hechas por Ana y por Beto, son **idénticas
   byte a byte** con y sin los elementos de Yo de Ana (P1) y de Beto (P8).
2. Beto y Caro leen cero elementos de Yo de Ana por cualquier lectura pública;
   pedir uno por su identificador da **el mismo error** que uno que no existe.
   Vincular un bien propio con el `credit_id` de un crédito **privado de Ana**
   da también **el mismo error** que un `credit_id` inexistente, sin escribir
   ni auditar: el vínculo no revela que el crédito existe.
3. Ana tiene un crédito privado «Crédito carro». Beto crea una otra deuda
   «Crédito carro» en su Yo y otra en Nosotros: **ninguna da el aviso de doble
   conteo** de FR-031, porque el crédito de Ana no está entre los que Beto puede
   leer (R10).
4. Con todo en Yo (sin elementos de Nosotros), el patrimonio de Nosotros devuelve
   su estado vacío, no una cifra (FR-082).
5. Vincular un bien de Yo con un crédito de Nosotros, o al revés, se rechaza sin
   escribir (FR-081).

## P10 · Desactualización (FR-040 a FR-042, C-13)

Umbrales por tipo de la decisión 37.13 (spec, FR-040), en días; dependen solo
del tipo, no de la disponibilidad. Un dato está desactualizado si **han pasado
más días que el umbral** desde su fecha.

| Elemento | Tipo | Umbral | Fecha de la foto | Días | ¿Desactualizado? |
| --- | --- | ---: | --- | ---: | --- |
| Ahorros | ahorros | 30 | 2026-11-20 | 30 | No (límite) |
| Ahorros 2 | ahorros | 30 | 2026-11-19 | 31 | **Sí** |
| Billetera | efectivo | 30 | 2026-11-05 | 45 | **Sí** |
| CDT | CDT | 90 | 2026-11-30 | 20 | No |
| Fondo, marcado «a la vista» | fondo de inversión | 90 | 2026-10-01 | 80 | No (con 30 lo estaría: el umbral no depende de la disponibilidad) |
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
