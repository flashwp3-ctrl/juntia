# Contrato · Dataset fijo de la Distribución mensual

> **Todo es ficticio.** Personas: **Ana** y **Bruno** (pareja), **Carla** (tercera
> cuenta, sin pareja con ellos). Importes redondos, en pesos. Los meses se
> escriben relativos al mes real en que corre la prueba: **M0** es el mes real
> (las revisiones no pueden ir antes, ADR-021 §3.5), **M−1** el anterior (solo
> hechos de dinero), **M+1…M+13** los siguientes. Las pruebas usan estas cifras,
> no las de los comps (`design-comps.md`). Vive en
> `tests/fixtures/distribution/` y lo comparten el dominio (tabla de casos) y la
> integración (siembra por las funciones públicas, como la 007).

## DS-1 · Base: vacía, $0, propia y heredada (precisión 3)

- Ana: vigente en M0 con base **$1.000.000** (`own`); ajuste de M+2 con base
  propia **$1.500.000**; ajuste de M+3 `inherit`.
- Bruno: vigente en M0 **sin base** (`none`).
- Carla: vigente en M0 con base **$0** (`own`).
- Esperado: M+3 de Ana muestra $1.000.000 con la fecha de M0; Bruno sin «Sin
  asignar» y con el motivo; Carla con «Sin asignar» = $0 − lo asignado.
- Revisar la base de Ana en M0 (34.22): la fecha pasa a la de la operación; M+3
  la hereda; M+2 conserva la suya. Revisar M+2: solo M+2 cambia.
- Desactualización: con el día inyectado, M0 + 91 días → desactualizada; + 90 →
  no.

## DS-2 · Vigencia, ajustes y horizonte

- Ana: `create` en M0; `future_adjustment` en M+4 y M+12; intento en M+13 →
  `JT604` con el último mes M+12 (34.23); `from_this_month` con ajuste en M0
  (`only_this_month` previo) → dos revisiones, una versión; `clear_adjustment` en
  M+4 → M+4 vuelve a la vigente; `clear_adjustment` en M+5 sin ajuste → `JT607`.
- Bruno: `save_distribution_adjustment` sin vigente → `JT606` (34.17).

## DS-3 · Lo común y Nosotros

- Ana declara **$300.000**; Bruno **$400.000**; Nosotros asigna $500.000 →
  «Sin asignar» $200.000, con el desglose por persona.
- Bruno no declara en M+1 (su ajuste de M+1 sin cifra) → «Sin asignar» parcial
  solo con lo de Ana, nombrando a Bruno (FR-025).
- Bruno declara **$0** en M+2 → cuenta como $0, no como «no indicó» (C-3).
- Ninguno declara en M+3 → estado «sin cifras declaradas», sin parcial ni $0
  (precisión 4).
- Sin distribución de Nosotros: el vacío muestra las dos cifras (34.21).
- Ana cambia solo su base → nada de lo que ve Bruno cambia (byte a byte).

## DS-4 · Lo ejecutado (FR-040 a FR-049; ADR-021 §4.4)

En M0, con «Lo de Nosotros» declarado por Ana y no por Bruno:

| Hecho | Yo de Ana | Yo de Bruno | Nosotros |
| --- | --- | --- | --- |
| Gasto privado de Ana $200.000, sin vínculo | día a día 200.000 | — | — |
| Gasto compartido $1.000.000, 50/50, pagado entero con meta compartida con fondos 80/20 (Ana/Bruno) | Lo de Nosotros −300.000 | día a día +300.000 | día a día 0 |
| Gasto compartido $400.000 asignado entero a Bruno, pagado con $400.000 de fondos de Ana (participación cero, precisión 1) | Lo de Nosotros −400.000 | día a día +400.000 | día a día 0 |
| Aporte de Ana $100.000 a meta privada sin marca | metas 100.000 | — | — |
| Aporte de Ana $50.000 y retiro de Ana $80.000 a meta privada marcada como provisión | provisiones −30.000 | — | — |
| Aporte de Bruno $60.000 a meta compartida | — | metas 60.000 | metas 60.000 |
| Gasto privado de Ana $200.000 confirmado de una instancia privada (vínculo ordinario) | compromisos 200.000 | — | — |
| Gasto compartido $300.000 con vínculo ordinario a una instancia compartida, 50/50 | Lo de Nosotros 150.000 | compromisos 150.000 | compromisos 300.000 |
| Ingreso de Ana $2.000.000; liquidación de Bruno a Ana $100.000 | — | — | — |
| Reembolso anotado como ingreso | — (y la nota fija) | — | — |

- En cada contexto, Σ destinos = `total_destinado_neto` de `metric_months`
  (`[V]` 2); «Pagado con meta» no se suma.
- Correcciones (FR-048): anular el gasto privado de $200.000; editar el
  compartido de $300.000 a $400.000; cambiar la fecha de un gasto a M−1 (sale de
  M0 y entra en M−1); anular el aporte de $100.000 (22.13); «Quitar el uso de la
  meta» (22.17); **un reembolso completo representado como anulación** del gasto
  privado de Ana de $200.000 confirmado de una instancia (sale de compromisos);
  y el reembolso anotado como ingreso de la tabla, que **no** baja nada. Cada una
  recalcula y mantiene Σ. El esperado de cada corrección se escribe **a mano** en
  el fixture, antes de correr, y no se deriva del oráculo (SC-002).
- **Sin solapes (SC-002):** cada fila de la tabla nombra un solo destino por
  contexto; la prueba lo afirma hecho por hecho con el detalle por hecho del
  oráculo y de la sentencia, no solo con la suma.

## DS-5 · Fondos ajenos pendientes (precisión 5; §15.5)

- Gasto compartido $600.000, 50/50, con $200.000 de fondos propios de Ana
  **aplicados** y $300.000 de fondos de Bruno **pendientes** de aprobación:
  Yo de Ana = 300.000 − 200.000 = **100.000**; Yo de Bruno = 300.000 − 0 =
  **300.000** (lo pendiente no es uso de nadie); Nosotros = 600.000 − 200.000 =
  **400.000**.
- Aprobar → Bruno 0, Nosotros 100.000; rechazar o retirar → como antes; anular
  el gasto → sale.

## DS-6 · Comparativas de privacidad (FR-112; precisión 2)

Dos bases de datos idénticas salvo:

- (a) un gasto compartido que viene de una recurrencia privada de Ana por Mover a
  Pareja, frente al mismo gasto anotado a mano;
- (b) un aporte de Ana confirmado desde un aporte programado, frente al manual
  equivalente;
- (c) Ana con Yo sin «Lo de Nosotros», frente a Ana sin Yo.

Para Bruno, **byte a byte** iguales: `distribution_screen` en Nosotros y en su
Yo, `distribution_history` en los dos contextos, su exportación y los errores de
sus escrituras de Nosotros. T3 (el privado restaurado tras deshacer Mover a
Pareja) va al día a día de Ana (ADR-021 §4.5).

## DS-7 · Metas logradas o archivadas (34.18) y planes (FR-034)

- Meta privada de Ana con asignación en la vigente; se archiva; «Desde este mes»
  con otro importe → aceptado y marcado «ya no está activa»; quitarla y volver a
  añadirla en otra operación → `JT609`; añadir una nueva sobre otra meta
  archivada → `JT609`; marca de provisión, igual.
- **Provisión cuya meta pierde la fecha** (D-A): meta privada de Ana con fecha y
  marcada como provisión en la vigente, con un aporte en M0; Ana le quita la fecha
  en Metas. Esperado: la marca se conserva y el aporte sigue en provisiones; la
  pantalla trae la meta sin fecha para la nota; «Desde este mes» con la marca tal
  cual → aceptado; quitar la marca y volver a ponerla en otra operación → `JT611`
  (`provisionNeedsDate`); marcar otra meta sin fecha → `JT611`.
- Gasto de un plan sin vínculo → día a día; gasto de un plan con vínculo
  ordinario → compromisos (por el vínculo, no por el plan).

## DS-8 · Pareja formada a mitad de la historia (ADR-021 §2.3)

- Ana sin pareja ajusta M+3 (fila con `group_id` nulo); después forma la pareja
  con Bruno y cambia la vigente con $500.000 para lo común. Bruno ve «no indicó» en
  M+3 y $500.000 en los demás meses, igual que el Yo de Ana.

## DS-9 · Volumen (`[V]` 8; R10)

- Hechos de dinero: el D-8 de la 007 (`specs/007-recurrentes-calendario/contracts/dataset.md`).
- Distribución: parejas «pocas», «pocas′» y «muchas» de R10, punto 2 (50, 50 y
  1.000 operaciones de Yo de su primera integrante; **los mismos 45 cambios de
  cifra, en el mismo orden, en las tres**). En «muchas», los 45 cambios van
  **intercalados** con 955 operaciones privadas (21 o 22 antes de cada uno), para
  que el recálculo de tramos con `seq < k` (R8, punto 8) tenga que atravesarlas
  (I-2). En las tres, 5 cambios de cifra de la segunda integrante y 30 operaciones
  de Nosotros, iguales: el historial ocupa **varias páginas de verdad** (3 en L2 y
  4 en L4 con `p_limit = 20`; F173-5).
- Solo en `juntia-dev` (P1–P8), nunca en el CI ni en producción.

## DS-10 · Ciclo mensual (FR-114; SC-009; §8 de la spec y FR-048)

**Personas nuevas** para esta prueba (N-1): una Ana y un Bruno creados solo para
el ciclo, porque sus raíces se escriben con `p_today` y después no admiten el
reloj real (research R6, punto 6). Las escrituras de la distribución van por los
núcleos `…_at`, con la invocación de research R6, punto 7 (conexión directa,
claims de la persona, rol `juntia_writer`); los hechos de dinero, por las
funciones de siempre, con su fecha dentro de cada mes (los gastos admiten fecha
futura; la liquidación no, así que va en M0, que es el mes real).

**Una referencia temporal para todo** (F173-4; research R6, punto 8): toda la
prueba corre en **una transacción que siempre se deshace**, con
`distribution_today()` sustituido por el día simulado `D` en esa transacción.
Cada paso fija `D`; las escrituras usan `p_today = D` y las lecturas (pantalla e
historial, como `authenticated`) ven el mismo `D`. Los hechos de dinero también
van por esa conexión, como `authenticated` con los claims de la persona, llamando
a las funciones públicas de siempre. Las personas se crean antes (confirmadas),
pero nada de lo que escribe el ciclo queda en la base al terminar.

1. **M0 · distribución y base:** Yo de Ana con base, destinos, una meta marcada
   como provisión y «Lo de Nosotros»; Yo de Bruno sin «Lo de Nosotros»; Nosotros.
2. **M0 · todos los hechos de §8 de la spec:** gastos privados y compartidos;
   instancias confirmadas (privada y compartida); aportes y retiros; gastos con
   meta con fondos propios y con fondos ajenos **aprobados, rechazados y
   retirados** (DS-5); una **liquidación** de Bruno a Ana (que no es gasto de
   nadie); y un ingreso.
3. **M0 · las correcciones de FR-048**, cada una con su esperado a mano:
   anulación; edición; anulación de aporte (22.13); reembolso completo como
   anulación; reembolso como ingreso (no baja). Σ = `total_destinado_neto` y sin
   solapes después de cada una.
4. **Cierre de M0:** se pasa `D` a M+1. Lo asignado de M0 es inmutable (una
   escritura sobre M0 da `JT603`); **una corrección posterior** sobre un gasto de
   M0 cambia lo ejecutado de M0, leído con `D` en M+1, y nada de lo asignado
   (FR-054). Antes de pasar, con `D` en M0, la pantalla de M+1 trae lo ejecutado
   nulo (FR-056).
5. **M+1:** la vigente rige sin escribir; gastos, un aporte y un gasto con meta
   fechados en M+1, y **lo ejecutado de M+1**, leído con `D` en M+1, igual al
   esperado escrito a mano; un ajuste de M+2; «Solo este mes»; «Desde este mes»
   (que reemplaza el ajuste del mes en curso y conserva el de M+2); «Quitar
   ajuste» de M+2. Al final del paso, **las asignaciones de M0 son idénticas** a
   las capturadas al cerrar M0 (pantalla de M0, campo por campo).
6. **A los 91 días de la base:** la marca de desactualizada; su revisión la quita
   (34.22).
7. **Negativos:** las escrituras con `p_today` anterior al último de la raíz fallan
   con `JT612`.
