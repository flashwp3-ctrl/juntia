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
| pgTAP | `supabase/tests/01_privileges.test.sql` (ampliado) | Inventario exacto de `execute` (db-api, «Privilegios»); los tres núcleos con `execute` solo para `postgres` y `juntia_writer` (I-3); el juego completo de `juntia_figures_reader` (I-1: rol, `usage`, `select` por columnas, `execute` sobre `current_uid`, `is_couple_member`, `shares_couple_with` y `distribution_today`, dueño solo de la proyección, sin miembros ni `create`); **la matriz de rol efectivo y funciones auxiliares** (F173-2: cada auxiliar con `execute` para el rol que la ejecuta; ninguna función de rol `authenticated` nombra `current_uid`, `month_bogota`, `distribution_horizon_months`, `today_bogota` ni `clock_timestamp`: el día de las lecturas sale solo de `distribution_today()`, con `statement_timestamp()`, F173-4a); funciones de trigger `security invoker` sin `execute` (N-2); **`distribution_today`**: dueño `postgres`, sin `create` sobre `juntia_private` para los tres roles, y su sustitución con `create or replace` como `authenticated`, `juntia_writer` o `juntia_figures_reader` falla con `42501` | A |
| pgTAP | `17_distribution.test.sql` | Escrituras: versión, idempotencia (misma y otra huella), mes pasado, mes visto, horizonte, «Desde este mes» con y sin ajuste (dos revisiones, una versión, un evento, un resultado), «Solo este mes», futuro, «Quitar ajuste», revisión sin `adjustment_cleared`, ajuste sin vigente, cifra sin pareja, metas inactivas (nueva, conservada con otro importe, quitada y vuelta a añadir), **provisión cuya meta pierde la fecha** (D-A, DS-7: la marca guardada se conserva y se vuelve a guardar; una marca nueva o quitada y vuelta a poner sobre una meta sin fecha da `JT611`), `changes_figure` (vigente que cambia solo más allá del horizonte, sin ajustes, enmascarada), **Yo frente a Nosotros** (34.20; F174-2): una edición solo privada de Yo no deja rastro en Nosotros (ni versión, ni fecha, ni historial); un cambio de la cifra de lo común **sí** deja una entrada visible en el historial de Nosotros, sin versión, y **no** sube la versión de escritura de Nosotros ni causa `JT601` | A |
| pgTAP | `17a_distribution_tables.test.sql` | `check` de §2.6 con filas insertadas como dueño (cada `op`), únicos, pesos enteros, `label` 1–40, solo inserción, raíz restringida, contexto de metas, base solo en Yo, **la base campo por campo y por contexto** (F173-1: `own` con los dos campos, los demás modos con los dos nulos; Nosotros `none` también en ajustes; Yo ajuste nunca `none`; positivas y negativas de data-model §2), 1:1 de la cifra | A |
| pgTAP | `17b_distribution_privacy.test.sql` | RLS con Ana, Bruno y Carla; Bruno no lee ninguna fila de cifras de Ana por ninguna vía; proyección solo con la cifra resuelta y cambios; `juntia_figures_reader` solo lo de su política; **componentes llamados directamente** (R9), con `p_to` y `p_month` más allá del horizonte (`JT604`, M-3); **pareja provisional**: sin cifra visible y `JT608` al declarar (M-7, 34.19); **FR-112, la cifra solo la edita su dueña**: Bruno no puede insertar ni cambiar la fila de Ana (`insert`/`update` directos denegados, ninguna escritura de Nosotros ni de su Yo la toca) y la fila de Ana solo aparece tras una escritura del Yo de Ana; meta inexistente y ajena con el mismo `JT610` (N-5) | A |
| pgTAP | `17c_distribution_clock.test.sql` | `month_bogota` con instantes fijos (23:59:59 de Bogotá del último día; 00:00 UTC del día 1 = 19:00 de Bogotá); predicado final con `ref` y comprobación en instantes fijos; trigger contra `clock_timestamp()`; `p_today` anterior al real y anterior al de la raíz (`JT612`); monotonía de `recorded_at` (R5) con `distribution_reference_instant` pura: sin `p_today`, reloj igual o anterior al `prev` → `JT614`, nunca `prev + 1 µs` (F173-5); la restricción diferida existe y se dispara en las seis formas de `op`; **la definición confirmada de `distribution_today()` es la expresión canónica con `statement_timestamp()`**, y varias evaluaciones dentro de una sentencia, separadas por `pg_sleep`, dan el mismo día (F173-4, F173-4a) | A |
| pgTAP | `17d_distribution_history.test.sql` | Historial: una entrada por operación; tramos de R8 en SQL iguales a los del dominio; cursor con empates (R7); 34.20: un cambio de la cifra de lo común entra en el historial de Nosotros sin versión, y una edición solo privada no entra; nada de Yo en Nosotros | A |
| pgTAP | `12_restore_schema.test.sql` (ampliado) | Protocolo de R11; `authenticated` no usa la excepción ni con el indicador encendido; controles negativos | A |
| Integración | `tests/integration/distribution.test.ts` | Conflicto en Nosotros y en Yo entre dispositivos (SC-005); dos creaciones a la vez sin `idempotency_records` pendiente; reintentos; pareja formada a mitad (DS-8); constante del horizonte | A |
| Integración | `distribution-executed.test.ts` | Equivalencia SQL = oráculo sobre el dataset; Σ = `total_destinado_neto` en cada contexto y mes (`[V]` 2); **SC-002, sin solapes**: con el detalle por hecho del oráculo y de la sentencia, cada peso de cada hecho cae en **exactamente un** destino (ningún hecho, ni parte de él, aparece en dos destinos ni en dos metas, y la suma por hecho es su importe neto); **FR-048**: anulación, edición, anulación de aporte, reembolso completo como anulación y reembolso como ingreso (que no baja lo ejecutado), cada uno sobre un hecho de DS-4/DS-5 con su esperado a mano; SC-003 con y sin distribución con el comparador de 007-T014 | A |
| Integración | `distribution-privacy.test.ts` | Comparativas DS-6 para Bruno en Nosotros y en su Yo, historial, exportación byte a byte y errores (`[V]` 4) | A |
| Integración | `distribution-races.test.ts` | Dos conexiones con `lock_timeout` corto (Yo con cambio de cifra, sin él y solo base, frente a Nosotros abierto y a dinero compartido de P0, en los dos órdenes); pantalla con una escritura intercalada (envoltorio de prueba) y control con componentes separados; historial paginado (tres casos y confirmación tardía) (`[V]` 5, 10) | A |
| Integración | `distribution-cycle.test.ts` | FR-114 con DS-10 (`[V]` 9), **con todo §8 y FR-048** (ver DS-10): gastos privados y compartidos, instancias confirmadas, aportes, retiros, gastos con meta (fondos ajenos aprobados, rechazados y retirados), liquidaciones, las cinco correcciones de FR-048, el cierre del mes y una corrección posterior sobre el mes cerrado. **En `integration-locks`, en una sola transacción que siempre se deshace, con `distribution_today()` sustituido por el día simulado** (F173-4; research R6, punto 8): lo ejecutado de M+1, las asignaciones de M0 sin cambio y el recálculo posterior; una segunda conexión ve la definición canónica durante la prueba; prueba estática de que el soporte no tiene `commit` | A |
| Integración | `restore-distribution.test.ts` (`integration-locks`) | Carga real con `rollback` (R11) | A |
| Integración | `account-deletion.test.ts`, `export.test.ts` (ampliados) y `distribution-export.test.ts` (nuevo) | Inventario de contracts/inventory.md; exportación de research R15 (vocabulario de `choice`, primer mes de `by_month`). **`planning-export.test.ts` no se toca** (T019, M-2) | A |
| Unidad de scripts | `tests/restore-data.test.ts`, `tests/e2e-select.test.ts`, `tests/a11y-select.test.ts`, la prueba de `db-select` (ampliados) | Ordenador y protocolos; selectores con la distribución en presupuestos (M-8) | A (la ruta en `route-registry.ts`, B) |
| Componentes (RTL) | `src/features/distribution/*.test.tsx` | Diálogo «Solo este mes / Desde este mes»; conflicto con `JT601`; error de guardado que conserva lo escrito; anuncios de estado; nota «Esta meta ya no tiene fecha» y selector «Meta \| Provisión» de D-A; copy prohibido (SC-006), **también el de FR-015**: ningún texto compara la base con ingresos reales ni dice «ingreso previsto», «ingreso real», «previsto vs. real» o «te faltó/sobró ingreso»; **FR-046 y FR-082**: en Yo y en Nosotros no hay ningún total que sume las dos vistas ni un «total del hogar», y cambiar de vista no acumula importes (se comprueban los textos y los `aria-label` renderizados) | B |
| E2E | `budgets.e2e.ts`, un caso | R16 | B |
| Axe con sesión | `tests/a11y/route-registry.ts` (estados de la ruta) y `tests/a11y/distribution.a11y.ts` (interactivos, geometría de R17, foco de teclado) | SC-008 | B |
| Evidencia | `scripts/cls-frames`, `tests/evidence/release-cls.capture.ts` | CLS = 0 en la carga | B |
| Ensayo | `restore-drill.sh` con N12 | `[V]` 6 | A |
| Medición | `juntia-dev`, R10 (L1 a L4: estructura con planes internos, filas examinadas, filas devueltas por nodo, correspondencia de planes, bucles, contadores de las cinco tablas, accesos solo por índice y la trampa de accesos a Yo con controles positivos, tras las erratas A1, B1 y C1 y la opción 4, con el criterio revisado de la opción 3 y la decisión 34.26 (research R10); tiempos en caliente con TOST bilateral y Holm; F173-5; la parte en frío, diferida por la decisión 34.25) | `[V]` 8 | A, **primera tarea bloqueante** (F-1) |
| Humano | Gate visual | SC-001, SC-007, VoiceOver, capturas | B y cierre |

## Pruebas que necesitan un envoltorio de prueba

Las de ADR-021 §8 que hacen esperar a una operación a mitad («escritura
intercalada», «confirmación tardía») usan funciones de soporte creadas **solo en
la base de pruebas** por el soporte de integración
(`tests/integration/support/distribution-wrappers.ts`), nunca por una migración:
un envoltorio que toma un bloqueo consultivo entre los componentes o entre el
instante de referencia y el `commit`. Se coordinan con
`tests/integration/support/locked-race.ts` (que ya sigue cadenas de bloqueos por
`pg_blocking_pids`).

**El envoltorio de la instantánea se deriva, no se copia (N-3).** El soporte lee
el cuerpo real de `distribution_screen` con `pg_get_functiondef` y crea el
envoltorio de prueba insertando el bloqueo consultivo en el punto marcado entre
dos componentes (un comentario-ancla fijo en la migración, por ejemplo `--
@test-seam: between-components`). Si el ancla no está o aparece más de una vez,
la prueba falla en vez de seguir con una copia vieja. Así la prueba ejercita
siempre la función que está en la base, y un cambio de la función no deja la
prueba probando otra cosa.

## Selectores (M-8: van en el **PR A**)

Los archivos de la distribución los crea el PR A; si los selectores esperaran al
PR B, cada push del borrador A los vería «sin clasificar» y correría las seis
specs (`scripts/e2e-select.mjs`, regla 6). Por eso la **primera tarea del PR A**
los añade, con sus casos en `tests/e2e-select.test.ts`, `tests/a11y-select` y la
prueba de `db-select`:

- `scripts/e2e-select.mjs`: `BUDGETS` gana `src/features/distribution/`,
  `src/domain/distribution/`, `src/lib/db/distribution.ts` y
  `supabase/(migrations|tests)/*_distribution*.sql` (la ruta ya está por
  `src/app/(app)/plan/`). Las pruebas y el soporte propios de la distribución
  tienen nombres propios que también entran en `BUDGETS`:
  `tests/integration/[^/]*distribution[^/]*\.test\.ts`,
  `tests/integration/support/distribution-[^/]*\.ts`,
  `tests/fixtures/distribution/` y `tests/perf/distribution/`. **No se reclasifica ningún archivo existente**: lo compartido
  sigue pidiendo las seis.
- `scripts/a11y-select.mjs`: `distribution.a11y.ts` en el área de presupuestos;
  la ruta en `route-registry.ts` con `routeArea: "presupuestos"` (esta parte,
  con la ruta, en el PR B).
- `scripts/db-select.mjs`: las migraciones y pruebas `*_distribution*` y los
  archivos de restauración activan `db-sql`, `db-integration` y `restore-drill`.

**Lo que los selectores no evitan en el PR A.** Comprobado con
`selectSpecs` sobre `635120b`: el PR A tiene que tocar archivos que hoy caen en
«compartido o sin clasificar» y piden **las seis** (`scripts/e2e-select.mjs`
mismo, `scripts/account-deletion/`, `scripts/order-restore-data.mjs`,
`scripts/restore-drill.sh`, `supabase/restore/*`, `src/lib/db/export.ts`,
`vitest.config.mts`, `tests/restore-data.test.ts`), y `src/lib/copy/es.ts` y
`src/lib/db/errors.ts` están en `RECURRENCES_DEPS` y suman la 6. Como el selector
compara contra la base del PR, **desde el primer push del PR A corren las seis
specs en cada push**. No se reclasifican esos archivos para ahorrar minutos: eso
cambiaría la política del selector para todo el repositorio, fuera de este slice.
La mitigación es de proceso: pocos pushes agrupados (el presupuesto mensual de
minutos de CI es limitado), iteración local contra `juntia-dev` con pruebas dirigidas, y la
estimación de abajo. En el **PR B** (con base en la rama de A mientras se apila, o en `main` tras su merge),
los selectores sí reducen: `src/features/distribution/`, la ruta y `budgets.e2e.ts`
piden 1, 2, 3 y 5, y `es.ts` suma la 6.

## Estimación por job (a confirmar con la medición del PR)

| Job | Añade (estimación) | Presupuesto |
| --- | --- | --- |
| `app` (Vitest dominio y componentes, axe sin sesión) | +10 a +20 s | `verify` < 90 s |
| `db-sql` | +25 a +40 s (cinco archivos pgTAP) | aviso a 360 s |
| `db-integration` | +60 a +120 s (siete archivos, carreras con `lock_timeout`) | aviso a 360 s; umbral operativo ~570 s |
| `restore-drill` | +30 a +60 s | aviso a 360 s |
| `e2e` | PR A: **las seis specs en cada push** (arriba), sin caso nuevo: el job completo actual, hasta 660 s por push. PR B: specs 1, 2, 3, 5 y 6, más el caso nuevo (+20 a +30 s) | 660 s; se planta en 600 s |
| `a11y-session` | +30 a +50 s | 660 s |

**Minutos de `e2e` (M-8).** El PR A se itera en local y contra `juntia-dev`, y
sube como mucho **6 pushes** agrupados: hasta ~66 min de `e2e` (6 × ≤ 11 min), más
el gate completo. El PR B, como mucho 6 pushes de 1, 2, 3, 5 y 6: menos que el job
completo. Si el PR A necesitara más pushes, el gestor lo decide antes con el
presupuesto mensual a la vista; no se lanza CI a mano.

Si una medición supera un presupuesto, no se mueve el presupuesto: se detiene y
se plantea (ADR-011; `docs/TESTING.md` §9).

## Iteración y gate

- PR A y PR B en **borrador** mientras se itera; CI `partial` en cada push.
- Contra `juntia-dev`, solo pruebas dirigidas (P1–P8), con el `.env.test` de un
  fundador; su salida no es evidencia.
- El gestor marca listo el candidato final; el gate es `gate-completo` en verde
  sobre el último HEAD.
- Correcciones de una revisión, **un solo push**.
