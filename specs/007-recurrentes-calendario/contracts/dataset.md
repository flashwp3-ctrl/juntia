# Contrato · Dataset fijo de Recurrentes

Escenarios **ficticios** (el repositorio es público, 25.1): personas Sara y Tomás
(la pareja) y Ana (tercera cuenta, sin pareja con ellos), como la 006. Importes en
pesos enteros inventados. Vive en `tests/fixtures/recurrences/` (PR A1) y lo usan
dominio, integración y la spec E2E `recurrences.e2e.ts` (D3). En el dominio, «hoy» se inyecta. En SQL e integración, las fechas son relativas al día real de la base (research R18).

## D-1 · Gastos privados de Sara

- «Arriendo», mensual día 5, fijo $1.800.000, privado.
- «Servicios públicos», mensual día 20, estimado $180.000–$240.000, privado.
- «Gimnasio», mensual día 31, fijo $120.000 (cae el último día en meses cortos).
- «Cuota inicial del apartamento», mensual día 10, N = 24, fijo $2.000.000:
  posición 7 vista como «7 de 24».

Comprueba: estados por fecha, día 31 en febrero bisiesto y no bisiesto, «n de N»,
total de Yo (b2).

## D-2 · Gastos compartidos de la pareja

- «Internet», mensual día 12, fijo $95.000, reparto 50/50, paga Sara.
- «Plan de celular», mensual día 8, fijo $65.000, paga Tomás.
- «Mercado», quincenal días 1 y 16, estimado $180.000–$240.000.

Comprueba: confirmación simultánea desde las dos cuentas (un solo gasto), total de
Nosotros, recuentos sin privados.

## D-3 · Fecha inicial pasada (C-8 y la errata de 07·2f)

Regla mensual del día 12 que empieza el 12 de agosto de 2026, con hoy 14 de
noviembre de 2026: el aviso dice **4** (12 ago, 12 sep, 12 oct, 12 nov). Variante:
diaria desde hace 400 días, para el aviso previo (que cuenta las posiciones enumeradas) y para la igualdad entre `recurring_pending_counts` y la lista paginada (R10).

## D-4 · Ingresos

- «Salario», quincenal días 15 y 30, fijo, certeza fija: toque único.
- «Bonificación», anual, condicional con condición de 140 caracteres e importe
  desconocido: borrador con importe obligatorio, nunca $0.
- «Clases particulares», semanal, estimado.

## D-5 · Aporte programado (ADR-018)

Sara: aporte mensual de $300.000 a una meta compartida «Viaje», `reserved`.
Secuencias: lograr la meta antes, durante y después de confirmar (US6.6, tres
órdenes); archivar y reactivar con `goal_void_reactivate`; reanudar alrededor de la
medianoche de Bogotá (ADR-018 `[V]` 4). Tomás ve el aporte confirmado igual que uno
manual (F101-2).

## D-6 · Cadena de P6 y opción C

La secuencia:

1. Una recurrencia privada de Sara se vincula a T1.
2. Mover a Pareja produce T2.
3. Tomás vincula T2 a la compartida **«Plan de celular» ($65.000)**.
4. El Deshacer de Sara produce T3.
5. Se anula económicamente T3.

Las cifras del total de Nosotros salen de b2 (design-comps, `[V]`). Los fijos
compartidos de D-2 suman $160.000 (Internet $95.000 + Plan de celular $65.000):

| Momento | Fijos | Estimados |
| --- | --- | --- |
| Antes | $160.000 | $180.000–$240.000 |
| Vinculado | $95.000 | $180.000–$240.000 |
| Deshecho | $160.000 | $180.000–$240.000 |

Al vincular el Plan de celular, queda Internet: $95.000. Si se vinculara Internet,
quedarían $65.000, que no es la cifra de los comps (F141-16).

Lo que comprueba la opción C de ADR-016 §9:

- tras el Deshacer, la instancia privada sigue confirmada con T3, por la cadena;
- la compartida vuelve a «Por confirmar», porque T2 no tiene cadena;
- ninguna lectura de Tomás inspecciona T3.

Variantes:

- varias conversiones;
- una cadena sintética de 65 pasos, para comprobar que el límite de 64 rechaza la
  lectura y la escritura con `occurrenceChainTooLong` y que nunca trunca la cadena
  (F141-2).

## D-7 · Omisiones y pausas (ADR-016 §6.4, casos A–D; caso E del módulo de Inicio)

A: dos pausas; B: terminación automática durante una pausa; C: edición durante una
omisión (P7 (a)); D: omisión de la última posición. Con P7: omitir el 10 de febrero
(versión 1, $100.000), deshacer, editar al día 20 ($150.000) y confirmar → 10 de
febrero, versión 1, $100.000.

**Caso E · entrada a «Por confirmar» con fecha futura** (R11; F141-23). Es una
mensual privada de Sara con fecha prevista dentro de 10 días:

1. Sara la confirma hoy, antes de su fecha.
2. Anula el movimiento, y D1 la reabre.
3. Descarta el módulo de Inicio.
4. La omite y deshace la omisión, todavía antes de la fecha: el módulo **reaparece**.
5. Descarta otra vez.
6. Llega la fecha prevista: el
   módulo **no reaparece**, porque la instancia ya estaba en «Por confirmar».

Las fechas se construyen desde el día real de la base (R18). La base no sustituye
el reloj, así que SQL e integración prueban los pasos 1 a 5 y comprueban que
`entered_at` no depende de la fecha prevista. El paso 6 se prueba en el dominio,
con `today` inyectado.

## D-8 · Volumen

Por pareja: 40 reglas (20 privadas de Sara, 10 de Tomás, 10 compartidas), 24 meses
de historia con hechos en el 30 % de las posiciones pasadas, y D-3 diaria. Es el
volumen de ADR-016 `[V]` P7 y ADR-017 `[V]` 8.

## D-9 · Atajos (PR C)

10 privados de Sara (el tope) y el undécimo rechazado; 1 compartido creado desde un
gasto compartido; Ana no ve ninguno.
