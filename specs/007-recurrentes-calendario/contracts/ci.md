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
| **A1** | `15_recurring` (escrituras, transiciones de la tabla de estados, P8, idempotencia, auditoría con `visible_to_user_id`, P6); `15a_recurring_tables` (columnas, `check` de ADR-017 `[V]` 5 y ADR-018 `[V]` 7, triggers de transición y de la raíz, permisos, **C1**, primera tarea bloqueante, D2); `15b_recurring_privacy` (tres cuentas en cada vista y función, recuentos, errores, sugerencias, enlace de Actividad, C3); `15c_recurring_chain` (P5, P10, compatibilidad por SQL directo); `15d_goal_status_events` (ADR-018 `[V]` 1, 2, 4 y 7); `15e_recurring_total` (ADR-017 `[V]` 1, 2 y 5; `pg_depend` y `prosrc` de P1) | `src/domain/recurrences`: tabla de casos del calendario (P2), estado (P8), versiones, compatibilidad, sugerencias, total (ADR-017 `[V]` 4), vista previa de C-8 y R19, «hoy» cerca de medianoche | `recurrences.test.ts` (confirmación idempotente, C2, vínculo 1:1, D1, P3, P4 y la equivalencia de F101-2, SC-001); `recurrences-races.test.ts` (P9 y ADR-018 `[V]` 5); `recurrences-calendar-twin.test.ts` (P2 contra la función SQL); `export.test.ts` y `planning-export.test.ts` ampliados (byte a byte para Tomás); `account-deletion.test.ts` ampliado (ensayo con las seis tablas, C1 caso 4 y 5); `goal-races.test.ts` ampliado | — | — |
| **A2** | — | — | ampliaciones de lectura que salgan de las pantallas | hojas de confirmar, vincular, omitir; `UndoToast`; estados de 07·15; copy prohibido | área `recurrentes` (lista, detalle, crear) |
| **B** | `15f_home_dismissals` (D4: conjunto reconocido, una entrada ajena descartada, tres cuentas, deshacer una omisión y regla retroactiva reaparecen) | marca de R11 | `account-deletion.test.ts` y el restaurador ampliados con `home_dismissals` | calendario, total b2, módulo de Inicio | calendario y «Por confirmar» |
| **C** | `16_capture_presets` (RLS con tres cuentas, tope) | `src/domain/presets` | `presets.test.ts` (tope con carrera, exportación); `account-deletion.test.ts` y el restaurador ampliados con `capture_presets` | fila de Atajos | — |

**Lo que añade la ronda F141 a A1**, en los archivos de arriba:

- **`15a`:**
  - el rol `juntia_goal_history` y la función `juntia_private.record_goal_status_event()`;
  - el trigger `goals_guard_version`, que rechaza que `version` retroceda;
  - el rol `juntia_recurring_anchor` y `advance_goal_ack` (R20);
  - el reloj de pruebas: sin privilegios para los roles de la app, inalcanzable
    desde las RPC públicas y con cero filas exigidas (R18);
  - el inventario de `execute`, en el que solo `recurring_positions` es ejecutable
    por `authenticated` (C3; R3).
- **`15b`:** que `recurring_pending_counts` sea igual a la lista paginada completa
  (R10).
- **`15c`:**
  - la cadena de 65 pasos, que rechaza la lectura y la escritura;
  - la opción C con P6, con la privada confirmada y la compartida pendiente;
  - la sustitución atómica del vínculo vigente (R5 y R6).
- **`recurrences.test.ts`:** la clave derivada es estable y es un uuid válido (C2,
  punto 6, R6). También las listas permitidas del borrador, el importe mostrado
  del ingreso fijo y el rechazo del toque único sin elegibilidad.
- **Restauración:**
  - `restore-planning.test.ts` y `12_restore_schema.test.sql`, ampliados con las
    seis tablas;
  - `check-invariants.sql`, con los invariantes de los vínculos, de la historia
    de estados y del reloj;
  - el ensayo de `restore-drill.sh` (R14; F141-5).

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
