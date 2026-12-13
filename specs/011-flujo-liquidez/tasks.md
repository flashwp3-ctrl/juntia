---

description: "Lista de tareas de la especificación 011 · Flujo y liquidez"
---

# Tasks: 011 · Flujo y liquidez

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta. `[V]` sigue siendo **verificación
> pendiente** (maestro §15.9): ninguna tarea la da por cerrada sin su salida.

**Input**: `specs/011-flujo-liquidez/`:
- [spec.md](spec.md), **con Clarify hecho** (C-1 a C-15, todas en (a), 12 de diciembre de 2026; decisión 40; [clarify-preguntas.md](clarify-preguntas.md));
- [ADR-024](../../docs/adr/ADR-024-flujo-y-liquidez.md), Aceptado el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`);
- [plan.md](plan.md) (R1–R10), [data-model.md](data-model.md) y
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).

Todo eso está en el mismo PR documental que este archivo (34.27.6).

**Prerequisites**: plan.md, spec.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks, **escrita sobre las opciones (a) de Clarify**, que
los fundadores eligieron el 12 de diciembre de 2026 (decisión 40). **Ningún
código se implementa antes del merge de este PR, de la aceptación de ADR-024 y de
la de la 010.**

**Cómo se escribió.** `/speckit-tasks` no se puede invocar desde un agente
(`disable-model-invocation`), como en la 006 a la 010. El contenido se escribió a
mano, con la forma de la 010 y el tamaño de la 34.27.5, en el worktree asignado y
con `speckit_check` y `speckit_scope` en `OK`.

## Organización

- **PR A** (base de datos, dominio, servidor sin pantallas, exportación, borrado
  y restauración) va por capas. **Su primera verificación bloqueante** son los
  casos sintéticos F1 a F11 en verde en el dominio, antes de cualquier migración.
- **PR B** (pantallas) va por historias, en orden de prioridad. Parte de `main`
  con A mergeado y en producción.
- **Cierre**: solo `evidence.md` y el maestro.

**Quién**:

- **Agente**: la sesión que implementa.
- **Gestor**: coordina, concede `juntia-dev` a una sola sesión a la vez, hace la
  pre-revisión adversarial, lleva los briefs a GPT, marca listo el candidato
  final y aplica las migraciones de producción con el «sí» de un fundador.
- **Fundadores**: «los dos» o «un fundador».

**Las tareas no deciden ni amplían el alcance.** Si una no se puede cumplir sin
decidir algo que no está en la spec, ADR-024 o el Plan, la implementación se
detiene y lo reporta (`AGENTS.md` 17).

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre.

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-112; 6 de 6). El
recorrido de punta a punta es **un caso** dentro de `tests/e2e/budgets.e2e.ts`
(spec 5, el área de Plan en el selector), en el PR B (R8). Si ese caso deja el
job `e2e` por encima de su presupuesto, se detiene y se plantea, sin subirlo.

## Reglas que aplican a todas las tareas

- Sin cifras reales. Los importes de las pruebas son los de
  `contracts/casos-sinteticos.md` o ficticios redondos.
- Sin Docker ni Supabase local. Las pruebas de base corren en el gate de CI, o
  contra `juntia-dev` cuando el gestor lo conceda (`docs/TESTING.md`, P1–P8).
- Ningún agente lanza CI a mano (`gh workflow run`, `gh run rerun`) ni toca
  producción. Pushes agrupados, el PR en borrador mientras itera.
- Ninguna escritura de esta spec escribe en `transactions`,
  `transaction_allocations`, `goal_ledger_entries`, `recurring_*`, `budgets`,
  `distribution_*`, las tablas de créditos ni las de patrimonio (FR-086; ADR-024
  §6).
- Nada de esta spec modifica `src/domain/credits/`, `src/domain/net-worth/`,
  `src/domain/recurrences/`, `src/domain/metrics/` ni las funciones de la 007 a
  la 010: se importan y se llaman tal cual (R3, R5, R6).
- Ninguna función ni respuesta devuelve una cifra que combine lo previsto con lo
  real, un saldo con lo previsto, o lo propio con «tu parte» (FR-020, FR-042,
  FR-072).
- Ningún `number` de JavaScript en el camino del dinero.

## Condiciones de entrada (antes de T001)

- [x] T000 Clarify respondido (C-1 a C-15) y registrado en la spec (**hecho** el 12 de diciembre de 2026: todas (a), decisión 40; la tarea sigue abierta: se cierra con el merge del #188); la spec, el Plan, estas Tasks, el modelo de datos, los casos y ADR-024 ajustados a las respuestas; con el GO definitivo de GPT, ADR-024 pasa a Aceptado **en este mismo PR, antes del merge** (**hecho** el 12 de diciembre de 2026, sobre `a88cc72`); el merge del PR documental cierra esta tarea, con el texto literal de los fundadores — **fundadores** y gestor
- [x] T000a La 010 aceptada (28.18, condición 6), con su contrato de salida (ADR-023 §8) igual al que lee R6; los contratos de la 007, la 008 y la 009 iguales a los que leen R3 y R5 — gestor

---

## Phase 1: PR A · dominio (bloqueante, sin base de datos)

**Purpose**: el cálculo exacto antes que nada (SC-001; V1, V2).

- [x] T001 [P] Copiar F1 a F11 y las propiedades de `contracts/casos-sinteticos.md` a `tests/fixtures/cash-flow/cases.ts`, **sin recalcularlas**; F3 toma los créditos de las fixtures S1, S2 y S6 de la 009 (`tests/fixtures/credits/cases.ts`) y F6 las cuentas con el formato de `tests/fixtures/net-worth/cases.ts` — agente
- [x] T002 Tests de dominio (Vitest) en rojo en `src/domain/cash-flow/*.test.ts`: lo real de Yo y de Nosotros (F1, F2, F5), con la diferencia solo en lo real (FR-021) y lo apartado para metas fuera de las salidas (FR-016); lo previsto con fijo, rango extremo por extremo, condicionales y desconocidos sin sumar, y aportes programados aparte (F1, F4; FR-013 a FR-015); el mes pasado solo real, el futuro solo previsto y el horizonte de 12 meses (F4, F5; FR-022 a FR-024); cuotas de una sola fuente, solo las que vencen hoy o después, y el cambio al desvincular la recurrencia (F3; FR-030, FR-031); el abono como salida aparte (FR-032); «tu parte» real y prevista con mayor residuo y desempate por orden de ingreso (F2, F4; FR-072, FR-073); grupos de disponibilidad, «sin saldo», fecha más antigua y recuento de desactualizadas (F6; FR-040 a FR-044); apartado para metas y su aviso (F7; FR-052); cobertura truncada a la décima y sus tres casos sin cifra (F8); desactualización del gasto esencial a 90 y 96 días (F10); compromisos con fin: cuotas mes por mes y lo que falta hasta la última, con versión nueva, cuota sin confirmar, rango, sin recurrencia, terminado y sin total (F11; FR-018); propiedades (separación, partes que suman, una fuente por cuota, determinismo, sin floats); **además** F1b (el abono en su fila, fuera de «salió» y de la diferencia), F1c (los movimientos con fecha futura, aparte y sin sumar), F3b (las cuotas de la tabla en su línea, sin total combinado, con el aviso de posible doble registro), F2b (la instancia con versión fijada conserva el importe y el reparto de su versión, no los de la última) y F11b (el reparto de cada versión) y F11g (las cuotas pasadas sin resolver, aparte); los límites de mes en `America/Bogota` sobre `transaction_date`, `entry_date` y `effective_date`, y la cuota que vence hoy visible — agente
- [x] T003 Implementar `src/domain/cash-flow/` (`month`, `forecast`, `credits`, `liquidity`, `coverage`, `staleness`, `index`) según ADR-024 y R1, R5, R6 y R7, hasta T002 en verde, importando `creditSchedule`, `creditShares`, `netWorthShares` e `isSnapshotStale` sin modificarlos — agente
- [x] T004 **Checkpoint bloqueante**: F1 a F11 al peso (y al decimal truncado). Si algo no coincide, se para y va al gestor; si es una cuota o un saldo de la 009 o la 010, es su contrato y no se toca aquí — agente y gestor

## Phase 2: PR A · base de datos

- [x] T005 pgTAP en rojo: `supabase/tests/20a_cash_flow_tables.test.sql` (restricciones de `data-model.md`: un vínculo por meta; elemento de clase `account`; mismo contexto por trigger; gasto esencial con dueño XOR pareja, mayor que cero, múltiplo de 100, con tope y sin fecha futura; solo inserción); `goal_account_links.item_id` nulo al desvincular, con la versión subida y la fila conservada — agente
- [x] T006 [P] pgTAP en rojo: `supabase/tests/20b_cash_flow_privacy.test.sql` (V3: con tres cuentas, 0 lecturas de un dato de Yo por la pareja o un tercero, también por recuentos, errores, vínculos y `cash_flow_month`; un contexto ajeno y uno inexistente dan el mismo error; vincular una meta de Yo con una cuenta de Nosotros, o al revés, se rechaza) — agente
- [x] T007 [P] pgTAP en rojo: `supabase/tests/20_cash_flow.test.sql` (V4: escrituras con versión esperada en el vínculo y con la declaración vigente vista en el gasto esencial; idempotencia resuelta antes de validar; auditoría; conflicto de dos declaraciones simultáneas en Nosotros sin escribir la segunda (FR-074); **prueba negativa de llamada directa**: como `authenticated`, llamar a las RPC públicas con una meta o una cuenta ajenas, un importe cero o no múltiplo de 100 y una fecha futura, y comprobar que se rechaza sin escribir ni auditar) y las ampliaciones de `01_privileges.test.sql` y `12_restore_schema.test.sql`; con el id de una meta o una cuenta ajena, **el mismo error** que con uno inexistente; el bloqueo de cada escritura (`FOR UPDATE` sobre `savings_goals` antes de validar; `pg_advisory_xact_lock` por contexto en el gasto esencial) con dos sesiones concurrentes; versión esperada nula con un vínculo ya existente: rechazo sin escribir; y que **ninguna escritura inserte ni cambie filas de otras tablas** (FR-086), comparando el recuento de `transactions`, `transaction_allocations`, `settlements`, `goal_ledger_entries`, `recurring_*`, `budgets`, `distribution_*`, créditos y patrimonio antes y después — agente
- [x] T008 Migración `supabase/migrations/<ts>_cash_flow_tables.sql`: las dos tablas, índices, RLS y triggers — agente
- [x] T009 Migración `supabase/migrations/<ts>_cash_flow_functions.sql`: `juntia_private.cash_flow_*` y sus envolturas `public.*` (las tres escrituras de `data-model.md`) y la lectura `cash_flow_month`, con `juntia_writer`, sin `BYPASSRLS` ni `service_role`. Orden en cada escritura: idempotencia, bloqueo y versión, validación, escritura, auditoría. `cash_flow_month` **compone en una sola sentencia** con un único `today` (ADR-021; F188-01) `recurring_occurrences_between` (por mes y, para C-15, por regla), `credits_screen` y `net_worth_screen`, y une a cada instancia los datos de su **versión exacta** por `rule_id + version_no` (pagador, reparto y condición, con la RLS de la regla), más el vínculo de cada movimiento con su instancia; **sin cambiar** las funciones de la 007, la 009 ni la 010 (A2; F188-03) — agente
- [x] T010 Nota de inventario en ADR-013 con las dos tablas — agente

## Phase 3: PR A · servidor, exportación, borrado y restauración

- [x] T011 `src/lib/db/cash-flow.ts` y los errores en `src/lib/db/errors.ts` y `src/lib/copy/es.ts` (solo errores). La lectura de un mes llama a `cash_flow_month` (que ya compone la 007, la 009 y la 010, R2) y al dominio; ninguna respuesta lleva una cifra combinada. **Comprobación de coherencia** antes de calcular (cada `version_no` entre las versiones devueltas; cada vínculo crédito–recurrencia y meta–cuenta casa): si algo no casa, relee una vez lo que falta y, si sigue sin casar, devuelve un error claro; nunca sustituye una versión ni devuelve cifras parciales (F188-01). Importes como texto en la frontera; ante un conflicto de escritura, vuelve a leer. Las escrituras siguen el patrón **F178-02** de la 009 y la 010: la clave de idempotencia se genera una vez por intención en la Server Action y viaja hasta la RPC, y el reintento la reutiliza — agente
- [x] T012 [P] Integración `tests/integration/cash-flow.test.ts`: un mes con movimientos reales, recurrencias de las tres formas, un crédito con recurrencia vinculada y otro sin ella, un abono y aportes; vincular, cambiar y quitar el vínculo de una meta; declarar, confirmar sin cambio y el conflicto del gasto esencial; **prueba negativa de llamada directa** con el cliente de una sesión real (V4); **F11 sobre la lectura real**: `recurring_occurrences_between` por regla, con `p_rule_id` y `p_to` igual a la última cuota, nunca `infinity` sin `p_rule_id` (R4); la tolerancia entre lecturas: una escritura entre `cash_flow_month` y otra lectura compuesta no produce ninguna cifra combinada inconsistente (M6); **coherencia (F188-01)**: una edición real de una recurrencia compartida (importe y reparto nuevos) hecha **entre** dos lecturas, y en cada lectura la instancia conserva el importe y el reparto de su versión; F2b sobre la lectura real (instancia fijada en una versión anterior con otro reparto); la condición de un ingreso condicional sale de su versión exacta y Beto no la lee; **F178-02 por el recorrido completo** (Server Action → RPC): la respuesta perdida y el reintento con la misma clave devuelven el resultado original aunque el reintento ya no pasaría la validación inicial (una declaración del gasto esencial cuya «vigente vista» ya es la propia; un vínculo cuya versión esperada ya subió) — agente
- [x] T013 [P] Integración `tests/integration/cash-flow-privacy.test.ts` (V3, V5; SC-002, SC-003): la equivalencia byte a byte de F9; con y sin vínculos y declaraciones, y antes y después de leer Flujo, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, presupuestos, distribución, recurrentes, metas, créditos y patrimonio dan **exactamente** lo mismo — agente
- [x] T014 Exportación en `src/lib/db/export.ts`: lo propio y lo de Nosotros, nunca lo privado del otro; con su prueba en `tests/integration/export.test.ts` — agente
- [x] T015 Borrado de cuenta (`scope.sql` y `closure.sql`) y `controlled-tables.test.ts`: las dos tablas; una declaración o un vínculo de Nosotros siguen la regla de las metas de Nosotros (ADR-003 sigue sin salida de la pareja) (V5) — agente
- [x] T016 Restauración (V5): ensayo en `tests/integration/restore-cash-flow.test.ts`; si el trigger de solo inserción lo impide, el patrón de carga de la 010, sin suspender triggers (R9) — agente

## Phase 4: PR A · gate y producción

- [x] T017 Candidato final del PR A marcado listo; gate completo; pre-revisión adversarial del gestor por flujo completo y luego GPT — gestor
  - Nota del 13 de diciembre de 2026 (DB-M3 de la pre-revisión del #191): la medición de `cash_flow_month` con el volumen D-8 queda **pendiente**, porque sembrar D-8 en `juntia-dev` requiere la autorización de un fundador y no hay volumen sembrado. El índice `recurring_occurrence_links(transaction_id)` y el recorte de C-15 a `pending` y `forecast` ya están aplicados. `scripts/dev-target/measure-cash-flow-d8.mjs` está listo: solo lee, en rollback, una vez por contexto. La alerta de p95 sigue sin bloquear (34.27.5).
  - Cierre: GPT dio el GO definitivo sobre `6010c47` y los fundadores fusionaron el #191 en `cd08925` ([evidence.md](evidence.md) §1). La medición D-8 sigue pendiente, sin bloquear.
- [x] T018 **Migraciones primero**: consulta de solo lectura, **copia previa real** (32.4), las dos migraciones en producción, verificación, `supabase migration list`, merge del PR A y `closure.sql` en solo lectura — gestor, con el «sí» de un fundador
  - Nota (M4 de la pre-revisión del #193): la copia previa **no se hizo**, con autorización del fundador, porque producción no tiene datos reales (32.4); las palabras y los conteos de antes y después están en [evidence.md](evidence.md) §2, puntos 1, 2 y 6.

---

## Phase 5: PR B · base de la ruta

- [x] T019 Comps aprobados 11·1 a 11·3 ([plan.md](plan.md), «Comps que se piden»), con su referencia inmutable (capturas con SHA-256, como la 008 a la 010) en `specs/011-flujo-liquidez/comps/` (paso 3 del Plan) — fundadores y gestor
  - Aprobados por los fundadores el 12 de diciembre de 2026 (decisión 42, «Sí, con las (a)»), con `SHA256SUMS.txt` en `comps/` (#190).
- [x] T020 Ruta `src/app/(app)/plan/flujo/` con sus dos secciones, esqueleto (CLS = 0), estados vacío, de carga y de error reutilizados y el selector de mes reutilizado con el horizonte (FR-024); la entrada en el resumen de Plan (`src/features/plan/`); Inicio sin cambios (FR-001 a FR-003) — agente

## Phase 6: User Story 1 - Ver qué entró y qué salió este mes (Priority: P1) 🎯 MVP · PR B

- [x] T021 [P] [US1] Componentes (RTL): «ya pasó» y «por confirmar» lado a lado y nunca sumados (FR-020, FR-022); la diferencia solo en lo real, descrita en palabras y sin tono de alarma (FR-021, FR-090); lo apartado para metas y los abonos en sus filas (FR-016, FR-032) — agente
- [x] T022 [US1] «Entra y sale» del mes en curso (comp 11·1) con las listas reutilizadas de Actividad y Recurrentes — agente

## Phase 7: User Story 2 - Ver lo que viene en los próximos meses (Priority: P1) · PR B

- [x] T023 [US2] Lo previsto con los importes de Recurrentes (fijo, rango, condicional con su condición, desconocido), los aportes programados aparte y las cuotas «según la tabla del crédito» (FR-013 a FR-015, FR-030, FR-091); los compromisos con fin con «cuota n de N» y la línea de lo que falta, sin total (FR-018); mes pasado solo real con su nota y mes futuro solo previsto (FR-023, FR-024) — agente

## Phase 8: User Story 3 - Ver dónde está el dinero (Priority: P1) · PR B

- [x] T024 [US3] «Dónde está el dinero» (comp 11·2): grupos con su suma de «saldos declarados», fecha más antigua y recuento de desactualizadas, «sin saldo», vencimientos, sin total general ni «disponible» (FR-040 a FR-045, FR-090); sin cuentas, lleva a Patrimonio — agente

## Phase 9: Historias P2 · PR B

- [x] T025 [P] [US4] Hoja para vincular una meta a una cuenta (reutiliza la de 10·3), solo del mismo contexto; «apartado para metas» y su aviso neutro (FR-050 a FR-053); con la versión de apertura del borrador (F181-01 de la 010) y `GuardedSheet` (F181-02); desvincular deja la fila con la cuenta en nulo — agente
- [x] T026 [P] [US5] Cobertura teórica (comp 11·3) con sus supuestos; hoja para declarar el gasto esencial (reutiliza la de la base de la distribución) con «sin cambio» y el aviso de conflicto; desactualización a 90 días (FR-060 a FR-064, FR-074); con la declaración vigente de apertura del borrador (F181-01 de la 010) y `GuardedSheet` (F181-02) — agente
- [x] T027 [P] [US6] Nosotros: lo compartido, «sin ingresos compartidos registrados», sin liquidaciones; en Yo, «tu parte de lo de Nosotros» aparte y sin sumar; ninguna pista del Yo del otro (FR-070 a FR-073, FR-080) — agente
- [x] T028 [P] [US7] 390 y 1440 px diseñados por separado: en 390, «ya pasó» encima de «por confirmar» con su rótulo; en 1440, lado a lado; lo previsto, lo estimado, lo condicional, lo desactualizado y lo de Nosotros sin depender del color (FR-100, FR-101) — agente

## Phase 10: Transversal · PR B

- [x] T029 Copy en `src/lib/copy/es.ts` (R10) y los términos nuevos en `docs/GLOSSARY.md`; prueba que recorre las cadenas nuevas buscando los términos prohibidos de FR-090 (SC-005) — agente
- [x] T030 [P] axe con sesión en la ruta, claro y oscuro, de 360 a 1440 px (SC-008); la ruta en `tests/a11y/route-registry.ts` — agente
  - Nota (M3 de la pre-revisión del #193): el gate corre axe a 390 px (claro y oscuro, la ruta y las dos hojas). El caso de 1440 lleva `@sweep` y **no corre en el gate**: queda para el barrido manual, como en la 009 y la 010. No se da por cubierto.
- [x] T031 Un caso en `tests/e2e/budgets.e2e.ts`: abrir Flujo, ver «ya pasó» y «por confirmar», pasar al mes siguiente y abrir «Dónde está el dinero» (R8); el gestor confirma el presupuesto de `e2e`, con los casos de la 009 y la 010, antes — agente y gestor. **Hecha en el PR B** (#193): `e2e` en 259 s de 660 s, run 49148292667
- [x] T032 Alerta simple de p95 de la ruta (FR-113) — agente
- [x] T033 Capturas a 390 y 1440 frente a los comps aprobados; candidato listo, gate, pre-revisión y GPT; merge — agente, gestor y fundadores. **Hecha:** GO definitivo de GPT sobre `7a5bdeb`; merge `8b730d2` el 13 dic 2026, desplegado en Vercel

---

## Phase 11: Cierre

- [x] T034 SC-006, SC-007 y VoiceOver en iPhone con Safari sobre US1 a US3 (V6) — los dos fundadores. **Aprobada** el 13 dic 2026, literal: «034 aprobado por nosotros», sin detalle por criterio ([evidence.md](evidence.md) §5)
- [x] T035 `specs/011-flujo-liquidez/evidence.md` con cada `[V]` y su salida; el maestro (§15.1 y la decisión que registre esta spec); la fila de la observación de K en «Revalidación con datos reales» de `specs/005-gate-mvp-1/evidence.md` (32.3), abierta y no superada — gestor

## Dependencies & Execution Order

T000 y T000a → Phase 1 (T004 bloquea todo lo demás) → Phase 2 → Phase 3 → T017
→ T018 (PR A en producción) → T019 y T020 → US1 → US2 → US3 → P2 → transversal →
T033 → cierre. T019 puede correr en paralelo con el PR A desde T000. Las tareas
marcadas `[P]` dentro de una fase no comparten archivos.

## Recuento por PR

| PR | Tareas | Migraciones | Pruebas nuevas |
| --- | --- | --- | --- |
| A | T001–T018 | 2 | dominio, 3 pgTAP, 3 de integración y ampliaciones |
| B | T019–T033 | 0 | componentes, copy, axe y 1 caso E2E en una spec existente |
| Cierre | T034–T035 | 0 | — |

## Trazabilidad

| Requisito o criterio | Tareas |
| --- | --- |
| FR-001 a FR-005 | T020 |
| FR-010 a FR-018; SC-001; V1 | T001 a T004, T011, T012 (F11 en integración), T021 a T023 |
| FR-020 a FR-024; SC-004 | T002, T021, T023 |
| FR-030 a FR-034; V2 | T002, T012, T023 |
| FR-040 a FR-045 | T002, T024 |
| FR-050 a FR-053 | T002, T005, T006, T012, T025 |
| FR-060 a FR-064 | T002, T005, T007, T026 |
| FR-070 a FR-074; SC-003; V3 | T006, T007, T013, T027 |
| FR-080 a FR-082 | T027 |
| FR-085 a FR-089; SC-002; V5 | T013 |
| FR-090 a FR-092; SC-005 | T029 |
| FR-095 a FR-097; V4, V5 | T007, T009, T012, T014 a T016, T018 |
| FR-100 y FR-101; SC-008 | T028, T030 |
| FR-110 a FR-113 | T002, T005 a T007, T031, T032 |
| SC-006 y SC-007; V6 | T034 |
