# Evidencia · 008 Presupuesto integral v1 («Distribución mensual») (T073)

**PR de cierre documental, 12 de diciembre de 2026.** Es la tarea T073 (`tasks.md`, «Phase 21: Cierre»). Se escribió después del merge, sin reabrir la implementación. Recoge:

- los PR de la 008, su gate y su paso a producción;
- las migraciones en producción;
- SC-001 a SC-009;
- las `[V]` de ADR-021 (1 a 11) y las de los comps;
- F-1, que está en el nivel C;
- lo que sigue abierto.

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. **Donde no hay una salida verificable, no se marca nada**: va a «Lo que sigue abierto» (sección 7).

**Fuentes de la evidencia:**

| Fuente | Qué es |
| --- | --- |
| **(CI)** | La salida de la CI sobre un commit, con su run |
| **(prod)** | Una comprobación o escritura en producción, con el «sí» de un fundador (32.4) |
| **(PR)** | La descripción o un comentario del PR, con la salida pegada por el agente o por el gestor |
| **(lab)** | Laboratorio en `juntia-dev`: es iteración, no es evidencia del gate (ADR-011 §9.8) |
| **(GPT)** | El veredicto de la revisión externa |
| **(fundadores)** | La respuesta literal de un fundador |

## 1. Los PR de la 008

Todos los fusionó flashwp3-ctrl.

| PR | Contenido | Gate completo sobre el último HEAD | GO de GPT | Merge en `main` |
| --- | --- | --- | --- | --- |
| #170 | Documental: spec (Specify y Clarify; decisión 34) | — | Revisión de GPT sobre el PR (ronda 1, `0e160b1`; 34.13 y 34.14) | `7494416`, 10 dic 2026 |
| #171 | Prompt de diseño, comps aprobados y nombre visible (34.24) | — | — | `635120b`, 10 dic 2026 |
| #172 | ADR-021 · Distribución mensual | — | GO documental sobre `2df98a7` (34.11) | `aaeb38f`, 10 dic 2026 |
| #173 | Plan | — | GO sobre `c83f587`, ronda 3 (`tasks.md`, «Input») | `b4dca4f`, 10 dic 2026 |
| #174 | Tasks | — | GO documental sobre `786b8af` (ronda 2) | `0817cee`, 10 dic 2026 |
| #175 | PR A: base de datos, seguridad, dominio, servidor, exportación, borrado y restauración (T001 a T016 y T021 a T042) | **Verde** en `1fd7cda`, run 48797575312 (CI) | **No transcrito en el repositorio** (decisión 38.2; sección 8) | `67f5655`, 11 dic 2026, 14:20 UTC; Vercel «Deployment has completed» a las 14:21 UTC |
| #176 | PR B: interfaz en `/plan/distribucion` (T045 a T069) | **Verde** en `efd4f13`, run 48876224841 (CI) | **No transcrito en el repositorio** (decisión 38.2; sección 8). El último commit, `efd4f13`, corrige F176-01, un hallazgo de la revisión de GPT sobre `7f8507f` | `4c1aab9`, 11 dic 2026, 21:18 UTC; Vercel «Deployment has completed» a las 21:20 UTC |

**Sobre el gate del PR A.** El primer `gate-completo`, sobre `3258004` (run 48761546676), falló en el job `app`. El último commit, `1fd7cda`, ajusta `scripts/ci-gate.mjs` a los archivos con bloqueos de tabla de `vitest.config.mts`, y sobre él los seis jobs y `gate-completo` están en verde.

**Sobre el gate del PR B.** El primer `gate-completo`, sobre `7924282`, falló solo en `a11y-session`, con dos defectos reales: el foco del conflicto y los campos de importe a 15 px. Se corrigieron en `7f8507f`, con el gate en verde (run 48874321121). Después, `efd4f13` corrigió F176-01 (JT602 con otra versión va al conflicto de D-16), y el gate volvió a pasar en verde sobre ese HEAD.

**La pre-revisión adversarial del gestor** de cada PR está en su descripción: la de #176 encontró cuatro defectos y una comprobación, todos corregidos con pruebas en `review-176.test.tsx`, 11 casos (PR).

## 2. Migraciones en producción (T044)

Aplicadas el **11 de diciembre de 2026** (prod) en `enwaxmwgldqohfawxhdm`, desde un worktree aislado. La salida está en el comentario del gestor en el PR #175.

- **Antes de escribir** (solo lectura): recuento de `juntia_data` por `pg_stat_user_tables.n_live_tup`, con 7 movimientos, 2 perfiles, 2 grupos y el resto de tablas de dinero en 0. Alejandro confirmó: «Solo pruebas».
- **Copia previa (32.4):** no se hizo, porque producción solo tenía datos de prueba. Es lo esperado.
- **`db push --dry-run`:** solo quedaban `20261211120000_distribution_tables.sql` y `20261211120100_distribution_functions.sql`.
- **Aplicación:** Alejandro respondió «sí, aplica». `supabase db push --linked` aplicó las dos sin errores.
- **Verificación:**
  - `migration list --linked`: las dos, con local igual a remoto;
  - 5 tablas `distribution*` en `juntia_data`, todas con RLS activa;
  - 12 políticas y 20 funciones `distribution*`.
- **Etiqueta:** `db-prod-2026-12-11`, ligera, sobre `1fd7cda` (el HEAD del PR A). Después se desenlazó el worktree, y la carpeta principal sigue en `juntia-dev`.
- **La guardia operativa del borrado** siguió activa durante todo el paso, y 007-T050 sigue abierta.
- **`closure.sql` en solo lectura después del merge** (prod). Lo cubre la corrida del 12 de diciembre de 2026, que se hizo después del merge del #181 (`82deebe`; `specs/009-creditos-deudas/evidence.md` §2). Esa corrida usó el `scope.sql` de `main`, que ya incluía la distribución desde el PR A, con los 2 usuarios y el grupo de pareja. Corrió dentro de `begin … rollback`. La salida literal de `COUNTS`, que el gestor transcribió el 12 de diciembre de 2026, es:

  ```
  {"groups": 2, "budgets": 0, "credits": 0, "outings": 0, "profiles": 2, "settlements": 0, "audit_events": 15, "transactions": 7, "credit_events": 0, "credit_shares": 0, "distributions": 0, "group_members": 3, "savings_goals": 0, "budget_versions": 0, "capture_presets": 0, "home_dismissals": 0, "recurring_rules": 0, "signup_allowlist": 2, "group_invitations": 2, "goal_status_events": 0, "goal_ledger_entries": 0, "idempotency_records": 15, "outing_transactions": 0, "recurring_occurrences": 0, "recurring_rule_pauses": 0, "distribution_revisions": 0, "goal_usage_allocations": 0, "recurring_rule_versions": 0, "transaction_allocations": 0, "distribution_allocations": 0, "goal_usage_confirmations": 0, "recurring_occurrence_links": 0, "distribution_shared_figures": 0, "distribution_provision_marks": 0}
  ```

  - `users_in_scope: 2`.
  - Las cinco tablas `distribution*` aparecen, todas en 0.
  - El alcance cerró sin error.

  Con esto T044 queda cerrada. La guardia del borrado sigue activa hasta 007-T050.

## 3. Criterios de éxito

| SC | Resultado | Fuente |
| --- | --- | --- |
| SC-001 · Primera distribución en menos de 3 minutos a 390 px | **Pendiente (T071).** No se ha medido con personas | — |
| SC-002 · Lo ejecutado coincide con el esperado; Σ destinos = `total_destinado_neto` | **Pasa.** `tests/integration/distribution-executed.test.ts` (T031): SQL igual al oráculo por destino, por meta y en «Pagado con meta», en cada contexto y mes del dataset, con Σ = `total_destinado_neto`. El dominio, en `src/domain/distribution/` (T024 y T025) | CI (`db-integration` y `app` en `1fd7cda`) |
| SC-003 · 0 diferencias en Inicio, Actividad, Balance, presupuestos, Análisis, DEC-G04 y §5.1 | **Pasa.** La comparación con y sin distribución está en T031, presupuestos incluidos (T042). Ninguna migración existente cambia ni se redefine ninguna función (T042) | CI, PR |
| SC-004 · Privacidad con tres cuentas | **Pasa.** pgTAP `17b_distribution_privacy` y `17e_distribution_policies`, y `distribution-privacy.test.ts` (T032), con las comparativas DS-6 (a), (b) y (c) byte a byte para Bruno. El PR A encontró y corrigió un defecto de privacidad del historial común (`c8fdde5`: tras cambiar de pareja, se veían fechas de cambios de la anterior, sin importes), con una prueba que falló antes del arreglo | CI, PR |
| SC-005 · Escrituras concurrentes | **Pasa.** `distribution.test.ts` (T030), con conflicto en Nosotros y en Yo, y `distribution-races.test.ts` (T021 y T033). En la interfaz, el conflicto de D-16 y F176-01 | CI, PR |
| SC-006 · Sin afirmaciones de disponibilidad | **Pasa.** `src/features/distribution/copy.test.tsx` (T063), sobre los textos y los `aria-label` de Yo y Nosotros | CI (`app` en `efd4f13`) |
| SC-007 · Los fundadores explican «Sin asignar» y el ejecutado negativo | **Pendiente (T071)** | — |
| SC-008 · axe, scroll horizontal y CLS | **Parcial.**<br>- **axe:** `a11y-session` en verde sobre `efd4f13`, con `tests/a11y/distribution.a11y.ts` (T064): 0 violaciones graves o críticas en claro y oscuro (CI). Queda un moderado sin resolver, `landmark-unique` en la edición a 1440 (PR).<br>- **Sin scroll horizontal** de 360 a 1440: 42 de 42, y el texto al 200 % no corta importes: 6 de 6 (lab, `evidence/captures/README.md`).<br>- **CLS = 0 en la carga de la ruta: sin salida registrada.** El PR B añadió la ruta al arnés de CLS (`CLS_FRAMES_SET=distribucion`), pero el job `release` aún no la elige y ninguna salida con la cifra está en el PR ni en el repo (sección 7) | CI, lab |
| SC-009 · Ciclo mensual completo con reloj controlado | **Pasa.** `tests/integration/distribution-cycle.test.ts` (T034), con DS-10 en una transacción que se deshace. Con datos reales, el ciclo se revalida en el nivel B (32.3) | CI |

## 4. Las `[V]` de ADR-021

La tabla sigue la numeración de ADR-021, «Verificación pendiente». La lista de T042 en la descripción del PR #175 enlaza las mismas pruebas, pero agrupa algunos números de otra forma (por ejemplo, su «9» es la privacidad). Todas las pruebas de abajo corrieron en el gate de `1fd7cda` (CI).

| `[V]` | Salida | Estado |
| --- | --- | --- |
| 1 · Regla de §3.2 igual en el dominio y en SQL | `distribution.test.ts`; dominio `resolve.test.ts` (T024) | Pasa (CI) |
| 2 · Σ destinos = `total_destinado_neto` | `distribution-executed.test.ts` (SC-002) | Pasa (CI) |
| 3 · SC-003 | pgTAP `17` y T031 | Pasa (CI) |
| 4 · Privacidad con tres cuentas | pgTAP `17b`, `17d` y `17e`; `distribution-privacy.test.ts` | Pasa (CI) |
| 5 · Concurrencia, idempotencia e inventario de bloqueos | **Parte estática (T004):** ningún `for update` sobre `group_members`, y las funciones de metas compartidas toman la pareja antes que la meta (tabla en el PR #175). **Parte dinámica (T021):** `distribution-races.test.ts`, 50/50 en `juntia-dev` (lab) y en verde en el gate. El caso 40P01 forzado de T033 se salta en `juntia-dev` y solo corre en CI | Pasa (PR, CI) |
| 6 · Borrado de cuenta y restauración | `account-deletion.test.ts` (+16 casos, T037) y `restore-distribution.test.ts` (T039 y T040), con el ensayo de restauración del gate. El PR A corrigió también el manifiesto de respaldo (`b23f701`), que con tablas sin clave primaria habría roto la copia | Pasa (CI) |
| 7 · El reloj | pgTAP `17c_distribution_clock` | Pasa (CI) |
| 8 · Rendimiento y privacidad temporal | **La parte de privacidad temporal (F-1) está en el nivel C** (34.27.1): no se declara superada (sección 5). **La parte de rendimiento** queda, por la 34.27.5, como «una alerta simple de p95». La alerta p95 existe en `src/lib/perf/p95-alert.ts` desde la 009, pero la 008 no la usa, y el p95 de servidor de `distribution_screen` con D-8 (T019) no se midió porque T019 se detuvo | **Abierta** (sección 7) |
| 9 · FR-114 y SC-009 | `distribution-cycle.test.ts` (T034) | Pasa (CI) |
| 10 · Una sola instantánea y el historial paginado | `distribution-races.test.ts` (T033) y pgTAP `17d` | Pasa (CI) |
| 11 · SC-001 y SC-007 | T071 | **Pendiente** |

**Las `[V]` de los comps** (T067; R18): la tabla está en la descripción del PR #176.
- Las frases de la entrada de Plan, «Por confirmar» en Nosotros sin recuento, el historial de Yo y los iconos de D-19 **cumplen**.
- Los meses y las cifras de ejemplo no afectan a la implementación.
- «Pagado con meta» sin el desglose por persona es una **diferencia con el comp**. Los fundadores la aceptaron al aprobar las capturas (sección 6).

## 5. F-1, en el nivel C (34.27.1)

La verificación de canal temporal (`[V]` 8; T017 a T020 y la parte de F-1 de T022) **pasó al nivel C** el 11 de diciembre de 2026 (34.27.1). **No se declara superada.**

- **La evidencia se conserva** en `evidence/f1/`:
  - la falla 1 de T018;
  - las revalidaciones 1 a 6;
  - el preflight 1 de T019 («preflight fallido; no medido; cero muestras»);
  - la corrida 1 de T019, detenida de forma controlada a las 05:05:34 UTC del 11 de diciembre de 2026, con 8.980 de 20.000 medidas (34.27.2). No es «pasa» ni «falla»: su CSV no se abrió ni se analizó.
- **El instrumento** sigue en `tests/perf/distribution/`.
- **Siguen en el nivel C**, absorbidas por la 34.27: la medición en frío (34.25) y la igualdad estructural exacta (34.26).
- **Se recupera** antes de abrir Juntia a terceros o de ampliar materialmente el modelo de amenazas.

## 6. Verificaciones humanas

- **Capturas (T066):** 129 PNG de 08·1 a 08·12, a 390 y 1440 px, en claro y oscuro, en `evidence/captures/`, con su SHA-256. Alejandro respondió «Aprobadas» el 11 de diciembre de 2026 (fundadores; `evidence/captures/README.md`, «Aprobación»). Con ellas aceptaron «Pagado con meta» sin el desglose por persona. Las otras diferencias con los comps están en el mismo README. Después de la aprobación, los campos de importe pasaron de 15 a 16 px con el mismo alto, y se regeneraron solo las 47 capturas de la edición.
- **INP al guardar (T062):** en **alerta, no cumple en todas las corridas** (lab, CPU 4×, peor de 5).
  - Corrida 1: 72, 56, 64 y 80 ms.
  - Corrida 2: 176 ms en Yo a 390, **384** en Nosotros a 390, **200** en Yo a 1440 y **208** en Nosotros a 1440.
  - La mediana está entre 32 y 64 ms. Por la 34.27.5 queda como alerta, sin más iteración (PR #176).
- **SC-001 y SC-007 (T071):** pendientes.
- **VoiceOver en iPhone con Safari (T072):** pendiente.
- **T071 y T072, sustituidas (decisión 48; 15 dic 2026):** cuatro agentes «usuario nuevo» con datos ficticios crearon la distribución con base y cuatro destinos y explicaron «Sin asignar» y el ejecutado negativo, y un sustituto de VoiceOver (axe, árbol, teclado y un agente «lector de pantalla») recorrió US1, US3 y US7: pasan con observaciones (D1, D4, D7, M2 y M8, corregidos en el #200). No las hicieron los fundadores: el tiempo de SC-001 y VoiceOver real en iPhone quedan para el feedback del uso real (maestro, 48.3).

## 7. Lo que sigue abierto

| Qué | Responsable | Estado |
| --- | --- | --- |
| **T071:** SC-001 y SC-007 ([V] 11) | Los dos fundadores | Salvedad de la aceptación (38.1) |
| **T072:** VoiceOver en iPhone con Safari sobre US1, US3 y US7 | Un fundador | Salvedad (38.1) |
| **SC-008, CLS = 0 en la carga de `/plan/distribucion`** (T065): sin cifra registrada | El gestor, con una corrida dirigida del arnés de CLS | Salvedad (38.1) |
| **`[V]` 8, la alerta p95 de la 34.27.5:** sin conectar a la distribución | El gestor, con un fundador (34.27.5) | Salvedad (38.1) |
| **T062, INP en alerta:** picos de 384 ms en Nosotros a 390 | Backlog, o revisión en el nivel B con datos reales | Salvedad (38.1) |
| **F-1 temporal**, es decir T017 a T020 y la parte de F-1 de T022 (sección 5) | Nivel C (31.4) | Salvedad (38.1; 34.27.1) |
| **El GO de GPT de #175 y de #176:** no está transcrito en el repositorio | — | Registrado con su evidencia indirecta (38.2). No se reconstruye |
| Moderado de axe `landmark-unique` en la edición a 1440 | Backlog | No |
| Las diferencias con los comps aprobadas con las capturas, como el desglose por persona de «Pagado con meta» | Backlog | No |

## 8. Aceptación

**Presupuesto integral v1 (spec 008) queda aceptada con salvedades el 12 de diciembre de 2026** (decisión 38, T074). Alejandro respondió en nombre de los fundadores, literalmente: «Aceptada con salvedades». El gestor transmitió su texto.

**Las salvedades** (38.1) quedan abiertas, sin darse por superadas. Son las filas de la sección 7:
- SC-001 y SC-007 (T071) y VoiceOver (T072);
- SC-008 parcial, sin una cifra de CLS registrada (T065);
- la alerta p95 sin conectar a la distribución;
- el INP en alerta (T062);
- F-1, es decir T017 a T020 y T022, en el nivel C.

**El GO de GPT de #175 y #176** (38.2) **no está transcrito en el repositorio**, y este documento no reconstruye su texto. La evidencia indirecta es esta:
- los fundadores fusionaron los dos PR;
- el `gate-completo` está en verde sobre el último HEAD de cada uno: `1fd7cda` (run 48797575312) y `efd4f13` (run 48876224841);
- la ronda de GPT sobre #176 dejó el hallazgo F176-01, corregido en `efd4f13` antes del merge.

**Lo que significa para el uso con datos reales (34.28; 38.3).** Con la 008 aceptada y en producción, se cumple la condición de los bloques. El uso con datos reales sigue esperando a que estén cerradas todas las filas de «Antes del uso con datos reales» (`specs/005-gate-mvp-1/evidence.md`) y a que se haga el escenario humano de §4 (005-T092). Esta aceptación no cierra ninguna de ellas. **Además**, por la decisión **36.3**, los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día: ni T094 ni el nivel B empiezan antes.
