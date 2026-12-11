# Quickstart · Validar la Distribución mensual

> Guía de validación, no de implementación. Los comandos son los de
> `docs/TESTING.md` §2; los contratos están en [contracts/](contracts/). Todo con
> datos ficticios ([contracts/dataset.md](contracts/dataset.md)). Ningún agente
> lanza CI ni toca producción.

## Requisitos

- Rama del PR con las migraciones de la 008 aplicadas en la base de pruebas.
- Para iterar contra `juntia-dev`: el `.env.test` que crea un fundador, el
  candado y un solo agente a la vez (P1–P8). Sin Docker ni Supabase local.

## 1. Base de datos, seguridad y dominio (PR A)

0. **Primero, lo bloqueante** (F-1; M-8): los selectores de CI con sus pruebas
   (`npm run test -- tests/e2e-select.test.ts tests/a11y-select.test.ts`); con las
   dos migraciones aplicadas en `juntia-dev`, la **medición de `[V]` 8** con el
   protocolo de R10 (estructura con `explain` de L1 a L4, después tiempos en
   caliente, con la parte en frío diferida por la decisión 34.25; script en `tests/perf/distribution/`); y la parte dinámica
   de `[V]` 5. Si la medición falla, el PR A se detiene y vuelve a los
   fundadores.
1. **Dominio:** `npm run test -- --project domain src/domain/distribution` →
   resolución, «Sin asignar», desactualización, horizonte, tramos y oráculo en
   verde.
2. **pgTAP dirigido** contra `juntia-dev`: `npm run test:db:dev --
   supabase/tests/17*.test.sql supabase/tests/01_privileges.test.sql
   supabase/tests/12_restore_schema.test.sql` → escrituras, tablas, privacidad,
   reloj, historial y protocolo.
3. **Integración dirigida:** `npm run test:integration:dev --
   tests/integration/distribution*.test.ts` → conflicto, idempotencia,
   equivalencia, Σ = `total_destinado_neto`, SC-003, comparativas, carreras,
   historial paginado y ciclo mensual.
4. **Restauración y borrado:** el job `restore-drill` del borrador (con N12) y
   `account-deletion.test.ts`; en `juntia-dev`, solo `restore-distribution.test.ts`
   con `rollback`.
5. **Medición de `[V]` 8**: hecha en el paso 0; sus cifras, la semilla y los
   `explain` van a la evidencia.
6. **Resultado esperado:** ADR-021 `[V]` 1, 2, 4, 5, 6, 7, 9 y 10 con su salida en
   el PR; `[V]` 3 (SC-003) en verde; `[V]` 8 con la medición del paso 0.

## 2. Pantallas (PR B)

1. Abrir `/plan/distribucion` con Ana (fixture de sesión): vacío → crear con base
   $1.000.000, día a día, una meta y «Lo de Nosotros» $300.000 → «Sin asignar» con
   la nota fija.
2. Cambiar a Nosotros: la cifra de Ana y «Bruno no indicó nada» (o la suya).
3. Editar el mes en curso: aparece la pregunta «Solo este mes / Desde este mes».
4. Ir a un mes futuro: solo lo asignado; ajustar; «Quitar ajuste».
5. Abrir el historial: una entrada por operación; en Nosotros, los cambios de
   cifra por tramos.
6. A 390 y 1440, claro y oscuro, con el texto al 200 %: sin scroll horizontal,
   importes completos, flechas y chips de 44 × 44.
7. `npm run e2e:dev -- tests/e2e/budgets.e2e.ts` y, con
   `$env:A11Y_ROUTE_AREAS='presupuestos'`, `npm run e2e:dev --
   tests/a11y/routes.a11y.ts tests/a11y/distribution.a11y.ts`.
8. **Resultado esperado:** capturas 08·1–08·12; axe sin violaciones graves ni
   críticas; CLS = 0 en la carga; INP < 200 ms al guardar.

## 3. Migraciones en producción (PR A)

El gestor, con el «sí» de Alejandro antes de cada paso de escritura y el
protocolo de copia de la 32.4: consulta de solo lectura de datos reales; copia si
los hay; aplicar las dos migraciones; verificarlas; pegar `supabase migration
list`; merge del PR A; `closure.sql` en solo lectura. La guardia operativa del
borrado sigue (contracts/inventory.md §2).

## 4. Aceptación (cierre)

- SC-001 y SC-007 con los fundadores, a 390 y 1440, con escenarios ficticios.
- VoiceOver en iPhone con Safari sobre US1, US3 y US7.
- `evidence.md` con cada `[V]` y su salida real; ninguna se marca sin salida.
- **Datos reales:** no se habilitan con esta spec (32.1; *desde la 34.28, el uso real empieza con esta spec aceptada y en producción y todas las filas de «Antes del uso con datos reales» y T092 hechos*). La revalidación con un
  ciclo mensual real queda en el nivel B (32.3).
