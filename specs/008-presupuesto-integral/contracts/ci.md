# Contrato · Pruebas y CI de la Distribución mensual

> Matriz de pruebas por capa, PR y archivo, con las pruebas de ADR-021 §8. Cada
> invariante, en la capa más baja que detecta su fallo (`docs/TESTING.md` §1).
> **0 specs E2E nuevas** (FR-113; 6 de 6). Ningún agente lanza CI (`gh workflow
> run`, `gh run rerun`); los borradores corren con el push (AGENTS 15a).

## Specs E2E

| Spec | Cambio | PR |
| --- | --- | --- |
| `tests/e2e/budgets.e2e.ts` (5) | **Un caso** nuevo (R16) | B |
| Las otras cinco | Ninguno | — |

Tope: 6 de 6, sin cambio. Si el caso deja el job `e2e` por encima de 600 s en el
gate del PR B, se detiene y se plantea (`docs/TESTING.md` §9).

## Matriz por capa

| Capa | Archivo | Qué prueba (ADR-021 §8 y research) | PR |
| --- | --- | --- | --- |
| Dominio | `src/domain/distribution/resolve.test.ts` | §3.2 con vigentes, ajustes, `adjustment_cleared`, ajuste que llega al mes en curso; base `own`, `inherit` (con su fecha), `none` y $0 como casos distintos; horizonte M0 + 12 (34.23); «Quitar ajuste» (34.15) | A |
| Dominio | `unassigned.test.ts` | «Sin asignar» en Yo y Nosotros, parcial, $0 declarado, «nadie declaró» sin fabricar nada; asignado de más | A |
| Dominio | `staleness.test.ts` | 90 días con el día inyectado; revisión que la renueva en la vigente y en un ajuste (34.22) | A |
| Dominio | `figures.test.ts` | Proyección por persona con filas de `group_id` nulo; tramos canónicos (R8, casos a–f) | A |
| Dominio | `classify.test.ts` | Oráculo §4.2 y §4.3: cada fila de DS-4 y DS-5, negativos, participación cero, pendiente ajeno, planes con y sin vínculo, metas inactivas | A |
| Dominio | `horizon.test.ts` | La constante 12 igual a la de SQL (prueba que compara con `distribution_horizon_months()` en integración) | A |
| pgTAP | `supabase/tests/01_privileges.test.sql` (ampliado) | Inventario exacto de `execute` (db-api, «Privilegios»); núcleos sin `execute` | A |
| pgTAP | `17_distribution.test.sql` | Escrituras: versión, idempotencia (misma y otra huella), mes pasado, mes visto, horizonte, «Desde este mes» con y sin ajuste (dos revisiones, una versión, un evento, un resultado), «Solo este mes», futuro, «Quitar ajuste», revisión sin `adjustment_cleared`, ajuste sin vigente, cifra sin pareja, metas inactivas (nueva, conservada con otro importe, quitada y vuelta a añadir), `changes_figure` (vigente que cambia solo más allá del horizonte, sin ajustes, enmascarada), guardar Yo no cambia Nosotros (versión, fecha, historial) ni lo hace un cambio de cifra (34.20) | A |
| pgTAP | `17a_distribution_tables.test.sql` | `check` de §2.6 con filas insertadas como dueño (cada `op`), únicos, pesos enteros, `label` 1–40, solo inserción, raíz restringida, contexto de metas, base solo en Yo, 1:1 de la cifra | A |
| pgTAP | `17b_distribution_privacy.test.sql` | RLS con Ana, Bruno y Carla; Bruno no lee ninguna fila de cifras de Ana por ninguna vía; proyección solo con la cifra resuelta y cambios; `juntia_figures_reader` solo lo de su política; **componentes llamados directamente** (R9) | A |
| pgTAP | `17c_distribution_clock.test.sql` | `month_bogota` con instantes fijos (23:59:59 de Bogotá del último día; 00:00 UTC del día 1 = 19:00 de Bogotá); predicado final con `ref` y comprobación en instantes fijos; trigger contra `clock_timestamp()`; `p_today` anterior al real y anterior al de la raíz (`JT612`); monotonía de `recorded_at` (R5); la restricción diferida existe y se dispara en las seis formas de `op` | A |
| pgTAP | `17d_distribution_history.test.sql` | Historial: una entrada por operación; tramos de R8 en SQL iguales a los del dominio; cursor con empates (R7); nada de Yo en Nosotros | A |
| pgTAP | `12_restore_schema.test.sql` (ampliado) | Protocolo de R11; `authenticated` no usa la excepción ni con el indicador encendido; controles negativos | A |
| Integración | `tests/integration/distribution.test.ts` | Conflicto en Nosotros y en Yo entre dispositivos (SC-005); dos creaciones a la vez sin `idempotency_records` pendiente; reintentos; pareja formada a mitad (DS-8); constante del horizonte | A |
| Integración | `distribution-executed.test.ts` | Equivalencia SQL = oráculo sobre el dataset; Σ = `total_destinado_neto` en cada contexto y mes (`[V]` 2); SC-003 con y sin distribución con el comparador de 007-T014 | A |
| Integración | `distribution-privacy.test.ts` | Comparativas DS-6 para Bruno en Nosotros y en su Yo, historial, exportación byte a byte y errores (`[V]` 4) | A |
| Integración | `distribution-races.test.ts` | Dos conexiones con `lock_timeout` corto (Yo con cambio de cifra, sin él y solo base, frente a Nosotros abierto y a dinero compartido de P0, en los dos órdenes); pantalla con una escritura intercalada (envoltorio de prueba) y control con componentes separados; historial paginado (tres casos y confirmación tardía) (`[V]` 5, 10) | A |
| Integración | `distribution-cycle.test.ts` | FR-114 con DS-10 (`[V]` 9) | A |
| Integración | `restore-distribution.test.ts` (`integration-locks`) | Carga real con `rollback` (R11) | A |
| Integración | `account-deletion.test.ts`, `export.test.ts`, `planning-export.test.ts` (ampliados) | Inventario de contracts/inventory.md | A |
| Unidad de scripts | `tests/restore-data.test.ts`, `tests/e2e-select.test.ts`, `tests/a11y-select.test.ts` (ampliados) | Ordenador y protocolos; selectores con la distribución en presupuestos | A (restore) y B (selectores) |
| Componentes (RTL) | `src/features/distribution/*.test.tsx` | Diálogo «Solo este mes / Desde este mes»; conflicto con `JT601`; error de guardado que conserva lo escrito; anuncios de estado; copy prohibido (SC-006) | B |
| E2E | `budgets.e2e.ts`, un caso | R16 | B |
| Axe con sesión | `tests/a11y/route-registry.ts` (estados de la ruta) y `tests/a11y/distribution.a11y.ts` (interactivos, geometría de R17, foco de teclado) | SC-008 | B |
| Evidencia | `scripts/cls-frames`, `tests/evidence/release-cls.capture.ts` | CLS = 0 en la carga | B |
| Ensayo | `restore-drill.sh` con N12 | `[V]` 6 | A |
| Medición | `juntia-dev`, R10 | `[V]` 8 | A (según F-1) |
| Humano | Gate visual | SC-001, SC-007, VoiceOver, capturas | B y cierre |

## Pruebas que necesitan un envoltorio de prueba

Las de ADR-021 §8 que hacen esperar a una operación a mitad («escritura
intercalada», «confirmación tardía») usan funciones de soporte creadas **solo en
la base de pruebas** por el soporte de integración (`tests/integration/support/`),
nunca por una migración: un envoltorio que toma un bloqueo consultivo entre los
componentes o entre el instante de referencia y el `commit`. Se coordinan con
`tests/integration/support/locked-race.ts` (que ya sigue cadenas de bloqueos por
`pg_blocking_pids`).

## Selectores

- `scripts/e2e-select.mjs`: `BUDGETS` gana `src/features/distribution/`,
  `src/domain/distribution/`, `src/lib/db/distribution.ts` y
  `supabase/(migrations|tests)/*_distribution*.sql` (la ruta ya está por
  `src/app/(app)/plan/`). Caso nuevo en `tests/e2e-select.test.ts`.
- `scripts/a11y-select.mjs`: `distribution.a11y.ts` en el área de presupuestos;
  la ruta en `route-registry.ts` con `routeArea: "presupuestos"`.
- `scripts/db-select.mjs`: las migraciones y pruebas `*_distribution*` y los
  archivos de restauración activan `db-sql`, `db-integration` y `restore-drill`.

## Estimación por job (a confirmar con la medición del PR)

| Job | Añade (estimación) | Presupuesto |
| --- | --- | --- |
| `app` (Vitest dominio y componentes, axe sin sesión) | +10 a +20 s | `verify` < 90 s |
| `db-sql` | +25 a +40 s (cinco archivos pgTAP) | aviso a 360 s |
| `db-integration` | +60 a +120 s (seis archivos, carreras con `lock_timeout`) | aviso a 360 s; umbral operativo ~570 s |
| `restore-drill` | +30 a +60 s | aviso a 360 s |
| `e2e` | +20 a +30 s | 660 s; se planta en 600 s |
| `a11y-session` | +30 a +50 s | 660 s |

Si una medición supera un presupuesto, no se mueve el presupuesto: se detiene y
se plantea (ADR-011; `docs/TESTING.md` §9).

## Iteración y gate

- PR A y PR B en **borrador** mientras se itera; CI `partial` en cada push.
- Contra `juntia-dev`, solo pruebas dirigidas (P1–P8), con el `.env.test` de un
  fundador; su salida no es evidencia.
- El gestor marca listo el candidato final; el gate es `gate-completo` en verde
  sobre el último HEAD.
- Correcciones de una revisión, **un solo push**.
