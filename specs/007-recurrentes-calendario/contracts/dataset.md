# Contrato · Dataset fijo de Recurrentes

Escenarios **ficticios** (el repositorio es público, 25.1): personas Sara y Tomás
(la pareja) y Ana (tercera cuenta, sin pareja con ellos), como la 006. Importes en
pesos enteros inventados. Vive en `tests/fixtures/recurrences/` (PR A1) y lo usan
dominio, integración y la spec E2E `recurrences.e2e.ts` (D3). «Hoy» se inyecta (research R18).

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
diaria desde hace 400 días, para el recuento aritmético y la paginación.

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

Recurrencia privada de Sara vinculada a T1; Mover a Pareja → T2; Tomás vincula T2 a
la compartida «Internet»; Deshacer de Sara → T3; anulación económica de T3. Momentos
y cifras del total de Nosotros en b2 (design-comps, `[V]`): antes $160.000 fijos y
$180.000–$240.000 estimados; vinculado $95.000 y el mismo rango; deshecho $160.000 y
el mismo rango. Variante con varias conversiones y una cadena de 65 pasos
sintética para el límite de 64.

## D-7 · Omisiones y pausas (ADR-016 §6.4, casos A–D)

A: dos pausas; B: terminación automática durante una pausa; C: edición durante una
omisión (P7 (a)); D: omisión de la última posición. Con P7: omitir el 10 de febrero
(versión 1, $100.000), deshacer, editar al día 20 ($150.000) y confirmar → 10 de
febrero, versión 1, $100.000.

## D-8 · Volumen

Por pareja: 40 reglas (20 privadas de Sara, 10 de Tomás, 10 compartidas), 24 meses
de historia con hechos en el 30 % de las posiciones pasadas, y D-3 diaria. Es el
volumen de ADR-016 `[V]` P7 y ADR-017 `[V]` 8.

## D-9 · Atajos (PR C)

10 privados de Sara (el tope) y el undécimo rechazado; 1 compartido creado desde un
gasto compartido; Ana no ve ninguno.
