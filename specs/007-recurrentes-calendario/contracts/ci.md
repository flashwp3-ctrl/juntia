# Contrato · Pruebas y CI de Recurrentes

Aplica ADR-011, `docs/TESTING.md`, Q19 y FR-090 a FR-093. **Las cifras de tiempo
son estimaciones** sobre los jobs del gate (`app`, `db`, `e2e`, `a11y-session`);
las mide el gate de cada PR. Ningún presupuesto se mueve porque una medición lo
supere (`AGENTS.md` 13a).

## Specs E2E

Hoy hay **5** de un tope de 4 a 6 para todo P0 (`access-account`, `annotate`,
`couple-settle`, `goals`, `budgets`). **D3, resuelta el 3 de diciembre de 2026**
(«Sí, las dos (Recomendado)»): `tests/e2e/recurrences.e2e.ts` en el PR B (crear con
fecha pasada, confirmar en un toque desde «Por confirmar», ver el gasto en
Actividad, deshacer). Ocupa el sexto hueco: **tope 6 de 6**, sin aumentarlo (Q19;
28.13).

**Consecuencia para el Presupuesto integral:** tendrá que caber en las suites
existentes (por ejemplo, ampliando `budgets.e2e.ts`), porque no queda hueco.

## Pruebas por PR y capa

| PR | pgTAP (`supabase/tests/`) | Dominio | Integración (`tests/integration/`) | Componentes | a11y |
| --- | --- | --- | --- | --- | --- |
| **A1** | `15_recurring` (escrituras, transiciones de la tabla de estados, P8, idempotencia, auditoría con `visible_to_user_id`, P6); `15a_recurring_tables` (columnas, `check` de ADR-017 `[V]` 5 y ADR-018 `[V]` 7, triggers de transición y de la raíz, permisos, **C1**, primera tarea bloqueante, D2); `15b_recurring_privacy` (tres cuentas en cada vista y función, recuentos, errores, sugerencias, enlace de Actividad, C3); `15c_recurring_chain` (P5, P10, compatibilidad por SQL directo); `15d_goal_status_events` (ADR-018 `[V]` 1, 2, 4 y 7); `15e_recurring_total` (ADR-017 `[V]` 1, 2 y 5; `pg_depend`, `pg_get_functiondef()` y `pg_get_viewdef()` de P1; F141-30) | `src/domain/recurrences`: tabla de casos del calendario (P2), estado (P8), versiones, compatibilidad, sugerencias, total (ADR-017 `[V]` 4), vista previa de C-8 y R19, «hoy» cerca de medianoche | `recurrences.test.ts` (confirmación idempotente, C2, vínculo 1:1, D1, P3, P4 y la equivalencia de F101-2, SC-001); `recurrences-races.test.ts` (P9 y ADR-018 `[V]` 5); `recurrences-calendar-twin.test.ts` (P2 contra la función SQL); `export.test.ts` y `planning-export.test.ts` ampliados (byte a byte para Tomás); `account-deletion.test.ts` ampliado (ensayo con las seis tablas, C1 caso 4 y 5); `goal-races.test.ts` ampliado | — | — |
| **A2** | — | — | ampliaciones de lectura que salgan de las pantallas | hojas de confirmar, vincular, omitir; `UndoToast`; estados de 07·15; copy prohibido | área `recurrentes` (lista, detalle, crear) |
| **B** | `15f_home_dismissals` (D4: conjunto reconocido, una entrada ajena descartada, tres cuentas, deshacer una omisión y regla retroactiva reaparecen) | marca de R11 | `account-deletion.test.ts` y el restaurador ampliados con `home_dismissals` | calendario, total b2, módulo de Inicio | calendario y «Por confirmar» |
| **T093 · solución** | `15g_recurring_between_o1` (la referencia de antes de O1 es fiel; `eff2` materializada; firma, seguridad, dueño y permisos sin cambios) y, al final de `15_recurring`, `15b`, `15c`, `15e` y `15f`, la **equivalencia canónica** con la RLS real de Sara, Tomás y Ana (`tests.between_equivalence()`, en `seed.sql`) | — | — | `condition-history.test.ts` (la condición de la versión efectiva en «Por confirmar» y en el detalle) | — |
| **C** | `16_capture_presets` (RLS con tres cuentas, tope) | `src/domain/presets` | `presets.test.ts` (tope con carrera, exportación); `account-deletion.test.ts` y el restaurador ampliados con `capture_presets` | fila de Atajos | — |

**Lo que añade la ronda F141 a A1**, en los archivos de arriba:

- **`15a`:**
  - el rol `juntia_goal_history` y la función `juntia_private.record_goal_status_event()`;
  - el trigger `goals_guard_version`, que rechaza que `version` retroceda;
  - el rol `juntia_recurring_anchor` y `resume_goal_contribution`, con la prueba
    negativa de invocación directa y el catálogo de permisos mínimos de los dos
    roles, que no heredan `juntia_writer` (R20; F141-21); `lock_goal_resume` sin
    escrituras y la función del trigger del ancla como `security invoker`
    (F141-28);
  - el reloj: no existe tabla ni parámetro de sustitución, y la definición de
    `today_bogota()` y de las lecturas, leída con `pg_get_functiondef()` y
    `pg_get_viewdef()`, usa la expresión canónica (R18; F141-24, F141-30);
  - el inventario exacto de `execute`: las escrituras autorizadas, solo
    `recurring_positions` entre los auxiliares de lectura, y los auxiliares
    internos sin `execute` para `authenticated` (C3; R3; F141-22);
- **`recurrences-races.test.ts`:** el orden de bloqueo de la reanudación: con la
  meta o la pareja bloqueadas, la reanudación espera de verdad, y con la meta
  lograda falla sin cambios (R20; F141-28).
- **Ensayo de medianoche, fuera de la CI:** `tests/rehearsals/resume-midnight.ts`,
  lanzado a mano en `juntia-dev` antes de las 00:00 de Bogotá, con su salida en
  el PR A1, con sus tres variantes: sin cambios, meta lograda y el contraejemplo
  de F110-10, en el que, pasada la medianoche, la meta se archiva y se reactiva
  al anular un asiento `usage`, solo con transiciones de MVP-1 (R18; ADR-018
  `[V]` 4; F141-29, F141-32, F141-33).
- **`15b`:** que `recurring_pending_counts` sea igual a la lista paginada completa
  (R10).
- **`15c`:**
  - la cadena de 65 pasos, que rechaza la lectura y la escritura;
  - la opción C con P6, con la privada confirmada y la compartida pendiente;
  - la sustitución atómica del vínculo vigente (R5 y R6).
- **`recurrences.test.ts`:** la colisión deliberada de C2, puntos 7 a 9, en secuencia, concurrente en los dos órdenes de bloqueo (con el interbloqueo `40P01` y su reintento seguro; F141-31) y con la procedencia por `xmin`, en las cuatro acciones interiores (F141-27):
  confirmar nunca reutiliza un movimiento manual y aborta sin efectos (R6; F141-19). También las listas permitidas del borrador, el importe mostrado
  del ingreso fijo y el rechazo del toque único con una sugerencia compatible
  pendiente, en gasto, ingreso y aporte (F141-25).
- **Restauración:**
  - `restore-planning.test.ts` y `12_restore_schema.test.sql`, ampliados con las
    seis tablas;
  - `check-invariants.sql`, con los invariantes de los vínculos, de la historia
    de estados y del ancla;
  - el ensayo de `restore-drill.sh` (R14; F141-5);
  - la vía administrativa del ancla histórica, con una regla de aporte de D-5
    sobre una meta lograda y otra archivada, y el rechazo posterior de una regla
    nueva sobre una meta inactiva (R14; F141-20).
- **`15f` (B):** el caso E de D-7, en el que una omisión deshecha de una
  instancia reabierta con fecha futura vuelve a mostrar el módulo (R11; F141-23).
  La medición del tamaño del `jsonb` y de la respuesta va con el rendimiento de B.

## Estimación por job

| PR | `app` | `db` | `e2e` | `a11y-session` |
| --- | --- | --- | --- | --- |
| A1 | +10–15 s | +90–150 s (seis archivos pgTAP y tres de integración nuevos, tres ampliados) | 0 | 0 |
| A2 | +15–25 s | 0–5 s | 0 | +40–70 s (tres rutas, claro y oscuro) |
| B | +10–20 s | 0–10 s | +40–60 s (spec nueva, D3) | +30–50 s |
| C | +5–10 s | +15–25 s | 0 | 0 |

El `db` es el riesgo: pgTAP e integración corren en serie en un solo job
(`.github/workflows/ci.yml`, sin shards). Si el primer gate de A1 lo deja por
encima de ~570 s, los archivos 15 y las integraciones nuevas pasan a un segundo
job antes de pedir el siguiente gate, sin quitar casos. Lo decide la medición.

## Iteración y gate

- Se itera en borrador contra `juntia-dev` con `npm run verify` y solo las pruebas
  afectadas (`npm run test:db:dev`, `test:integration:dev`, `e2e:dev -- <archivo>`);
  `npm run e2e:dev` completo antes de cada push.
- Ningún agente lanza CI; el gestor marca cada PR como listo (CI corre en
  `ready_for_review`).

## Coste en minutos de Actions

Un gate por PR de código: unos 10 min facturados cada uno, 40 en total para A1,
A2, B y C, más 10–20 min del laboratorio de CLS lanzado a mano en B. Dentro de
los 2.000 min mensuales con margen; las rondas de revisión en borrador no gastan.
