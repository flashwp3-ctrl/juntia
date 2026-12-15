---

description: "Lista de tareas de la especificación 009 · Créditos y deudas"
---

# Tasks: 009 · Créditos y deudas

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta. `[V]` sigue siendo **verificación
> pendiente** (maestro §15.9): ninguna tarea la da por cerrada sin su salida.

**Input**: `specs/009-creditos-deudas/`:
- [spec.md](spec.md), con Clarify (C-1 a C-8);
- [ADR-022](../../docs/adr/ADR-022-creditos-y-amortizacion.md), Propuesto;
- [plan.md](plan.md) (R1–R10), [data-model.md](data-model.md),
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) y
  [design-prompt.md](design-prompt.md).

Todo eso está en el mismo PR documental que este archivo (34.27.6).

**Prerequisites**: plan.md, spec.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks. **Ningún código se implementa antes del merge de
este PR y de la aceptación de ADR-022.**

**Cómo se escribió.** `/speckit-tasks` no se puede invocar desde un agente
(`disable-model-invocation`), como en la 006 a la 008. Sí se siguió el
procedimiento de identidad de ADR-012 (`[V]` 4) en el worktree asignado:
`speckit_check` (OK) → `setup-tasks.sh --json` (resolvió la plantilla de
`.specify/templates/overrides/`) → `speckit_check` (OK) y `speckit_scope` (OK).
El contenido se escribió a mano, con la forma de la 008 y el tamaño de la
34.27.5.

## Organización

- **PR A** (base de datos, dominio, servidor sin pantallas, exportación, borrado
  y restauración) va por capas. **Su primera verificación bloqueante** son los
  casos sintéticos S1 a S8 en verde en el dominio, antes de cualquier migración.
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
decidir algo que no está en la spec, ADR-022 o el Plan, la implementación se
detiene y lo reporta (`AGENTS.md` 17).

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre.

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-112; 6 de 6). El
recorrido de punta a punta es **un caso** dentro de `tests/e2e/budgets.e2e.ts` (spec 5, el área de Plan en el selector), en
el PR B (R8). Si ese caso deja el job `e2e` por encima de su presupuesto, se
detiene y se plantea, sin subirlo.

## Reglas que aplican a todas las tareas

- Sin cifras reales. Los importes de las pruebas son los de
  `contracts/casos-sinteticos.md` o ficticios redondos.
- Sin Docker ni Supabase local. Las pruebas de base corren en el gate de CI, o
  contra `juntia-dev` cuando el gestor lo conceda (`docs/TESTING.md`, P1–P8).
- Ningún agente lanza CI a mano (`gh workflow run`, `gh run rerun`) ni toca
  producción. Pushes agrupados, el PR en borrador mientras itera.
- Ninguna escritura del crédito escribe en `transactions`,
  `transaction_allocations`, `goal_ledger_entries`, `recurring_*`, `budgets` ni
  `distribution_*` (ADR-022 §1, §6).
- Ningún `number` de JavaScript en el camino del dinero ni de la tasa (ADR-022 §3).

## Condiciones de entrada (antes de T001)

- [x] T000 Con el GO definitivo de GPT, ADR-022 pasa a Aceptado con la fecha del GO **en este mismo PR, antes del merge**; el merge del PR documental cierra esta tarea, con el texto literal de los fundadores. Sus tres propuestas y la tolerancia del contraste ya están aceptadas (maestro, 35.10) — **fundadores**

---

## Phase 1: PR A · dominio (bloqueante, sin base de datos)

**Purpose**: el motor exacto antes que nada (SC-001; V1, V2).

- [x] T001 [P] Copiar S1 a S8 y las propiedades de `contracts/casos-sinteticos.md` a `tests/fixtures/credits/cases.ts`, **sin recalcularlas** — agente
- [x] T002 Tests de dominio (Vitest) en rojo en `src/domain/credits/*.test.ts`: tasa mensual (barrido de V1: truncación exacta de la referencia); S1 a S8 al peso, incluido S2 con el abono en la fecha de la cuota 24 (R4) y S7 con el ancla a mitad de vida; propiedades (capital más abonos igual al saldo inicial **de cada tramo** cuando hay anclas, saldo nunca negativo, cuota fija salvo la última, determinismo, R4); **equivalencia `simulateCredit(S1, abono de $4.000.000) = S2 / S3`** y el abono mensual simulado igual a S8, con su propiedad; validación sobre la tabla completa (FR-034, el caso de `casos-sinteticos.md`); tasa 0 (R2); fin de la tabla (R3); rechazos de FR-025 (seguros mayores que la cuota, `cuota_ci` por debajo del interés, plazo derivado de más de 480); fechas de cuota con `pay_day` 30 y 31 en febrero y marzo; aviso de cuota sobre `cuota_ci` frente a la teórica del último tramo — agente
- [x] T003 Implementar `src/domain/credits/` (`rate`, `schedule`, `balance`, `simulate`, `shares`, `staleness`, `index`) según ADR-022 §3, §4, §9 y §10 y R1 a R4, hasta T002 en verde — agente
- [x] T004 **Checkpoint bloqueante**: S1 a S8 al peso. Si algo no coincide, se para y va al gestor (es el algoritmo, no la prueba) — agente y gestor

## Phase 2: PR A · base de datos

- [x] T005 pgTAP en rojo: `supabase/tests/18a_credits_tables.test.sql` (restricciones de `data-model.md`; dueño XOR pareja; solo inserción de `credit_events`; suma 100 de `credit_shares`; vínculo de mismo contexto, R7; `first_due_date` coherente con `pay_day`; `term_months` y `remaining_months` de 1 a 480) — agente
- [x] T006 [P] pgTAP en rojo: `supabase/tests/18b_credits_privacy.test.sql` (V5: con tres cuentas, 0 lecturas de un crédito de Yo por la pareja o un tercero, también por recuentos, errores, vínculos y lecturas de R6; un crédito ajeno y uno inexistente dan el mismo error) — agente
- [x] T007 [P] pgTAP en rojo: `supabase/tests/18_credits.test.sql` (escrituras: versión esperada, idempotencia, auditoría, rechazo de fechas futuras y de eventos anteriores al ancla, anulación; **S1 a S8 contra `credit_validate`** con las cifras de `contracts/casos-sinteticos.md`; verificación de `rate_monthly_e18`; **prueba negativa de llamada directa**: como `authenticated`, llamar a la RPC pública con un abono que pasa del saldo, con uno con fecha pasada que deja un abono posterior por encima del saldo y con seguros mayores que la cuota, y comprobar que se rechaza sin escribir ni auditar) y las ampliaciones de `01_privileges.test.sql` y `12_restore_schema.test.sql` — agente
- [x] T008 Migración `supabase/migrations/<ts>_credits_tables.sql`: las tres tablas, índices, RLS y triggers — agente
- [x] T009 Migración `supabase/migrations/<ts>_credits_functions.sql`: `juntia_private.credit_*` y sus envolturas `public.*` (crear, editar, archivar, `credit_record_event`, anular, fijar responsabilidad), `juntia_private.credit_validate` (recálculo de la tabla en PL/pgSQL, la autoridad de aceptar o rechazar) y las lecturas `credits_screen` y `credit_detail` (R5, R6), con `juntia_writer`, sin `BYPASSRLS` ni `service_role`. Orden en cada escritura: idempotencia, bloqueo y versión, eventos leídos en la misma transacción, validación, escritura (ADR-022 §5) — agente
- [x] T010 Nota de inventario en ADR-013 con las tres tablas — agente

## Phase 3: PR A · servidor, exportación, borrado y restauración

- [x] T011 `src/lib/db/credits.ts` y los errores en `src/lib/db/errors.ts` y `src/lib/copy/es.ts` (solo errores). La acción lee con la versión, valida con el dominio **solo para dar un buen mensaje** y llama a la RPC con la clave de idempotencia y la versión leída. **Esa validación previa nunca impide recuperar un resultado idempotente**: si la clave ya existe, la acción no valida y deja que la RPC devuelva el resultado guardado. `rate_monthly_e18` viaja como texto en la RPC y el JSON y es `bigint` en TypeScript, nunca `number` (ADR-022 §10). La autoridad es la base (R5); ante un conflicto de versión, vuelve a leer — agente
- [x] T012 [P] Integración `tests/integration/credits.test.ts`: crear desde el desembolso y desde un punto de partida (FR-043), abono «plazo» y «cuota», cambio de cuota y seguros, ancla, anulación, edición con `version + 1`, estados; **rechazo por la tabla completa** (FR-034): abono con fecha pasada, anulación y revisión de condiciones que dejan un abono posterior por encima del saldo; rechazos de FR-025 en eventos de cuota y seguros; **prueba negativa de llamada directa** a la RPC con el cliente de una sesión real, saltándose la acción del servidor, que intenta persistir una tabla inválida y se rechaza — agente
- [x] T013 [P] Integración `tests/integration/credits-races.test.ts` (V4): dos abonos con la misma versión no suman más que el saldo; el segundo se rechaza sin escribir; edición concurrente en Nosotros con aviso (FR-033, FR-074); un abono con fecha pasada concurrente con un abono posterior: uno de los dos se rechaza si juntos dejarían un saldo negativo (FR-034); un reintento con la misma clave de idempotencia ya aplicada devuelve el resultado, no un conflicto (R5); **el abono que salda el crédito, con la respuesta perdida**: el reintento con la misma clave devuelve el resultado original, no un rechazo por saldo cero (F178-02), probado **por el recorrido completo** (Server Action → RPC), no solo contra la RPC — agente
- [x] T014 [P] Integración `tests/integration/credits-privacy.test.ts` y la comparación de métricas (V6; SC-003): con y sin créditos, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, presupuestos y distribución dan **exactamente** lo mismo — agente
- [x] T015 Exportación en `src/lib/db/export.ts`: lo propio y lo de Nosotros, nunca lo privado del otro; con su prueba en `tests/integration/export.test.ts` — agente
- [x] T016 Borrado de cuenta (`scope.sql` y `closure.sql`) y `controlled-tables.test.ts`: las tres tablas; un crédito de Nosotros sigue la misma regla que las metas de Nosotros en `scope.sql` (ADR-003 sigue sin salida de la pareja) — agente
- [x] T017 Restauración (V7): ensayo en `tests/integration/restore-credits.test.ts`; si los triggers de solo inserción lo impiden, protocolo `supabase/restore/credits-load-*.sql`, sin suspender triggers (R9) — agente

## Phase 4: PR A · gate y producción

- [x] T018 Candidato final del PR A marcado listo; gate completo; pre-revisión adversarial del gestor por flujo completo y luego GPT — gestor
- [x] T019 **Migraciones primero**: consulta de solo lectura, **copia previa real** (32.4), las dos migraciones en producción, verificación, `supabase migration list`, merge del PR A y `closure.sql` en solo lectura — gestor, con el «sí» de un fundador

---

## Phase 5: PR B · base de la ruta

- [x] T020 Comps aprobados de 09·1 a 09·3, con su referencia inmutable (capturas con SHA-256, como la 008) en `specs/009-creditos-deudas/comps/` (paso 2 del Plan) — fundadores y gestor
- [x] T021 Ruta `src/app/(app)/plan/creditos/` (lista) y `[id]` (detalle), con esqueleto (CLS = 0), estados vacío, de carga y de error reutilizados; la entrada en el resumen de Plan (`src/features/plan/`); Inicio sin cambios (FR-001, FR-003) — agente

## Phase 6: User Story 1 - Registrar un crédito en curso y ver cuánto debo (Priority: P1) 🎯 MVP · PR B

- [x] T022 [P] [US1] Componentes (RTL): el estado vacío sin cifras (DEC-R01), el formulario de alta con desembolso o punto de partida (FR-010, FR-043) y el rechazo de una cuota que no cubre el interés (FR-025) — agente
- [x] T023 [US1] Detalle del crédito (patrón 09·1): saldo con su origen, próxima cuota con su desglose, pagado por componente «según la tabla, con pagos puntuales» con la nota de FR-064 (nunca como pago realizado, FR-056), fecha «estimada» y los estados a–f — agente

## Phase 7: User Story 2 - Registrar un abono extraordinario (Priority: P1) · PR B

- [x] T024 [P] [US2] Componentes: hoja de abono (reutiliza Anotar y aportar) con «reducir plazo» y «reducir cuota» sin preselección (FR-030); rechazo de un abono mayor que el saldo y de una fecha futura; anulación (FR-031, FR-032) — agente
- [x] T025 [US2] Hoja de abono conectada; aviso de la cuota nueva y enlace a revisar la recurrencia vinculada, sin editarla (FR-053) — agente

## Phase 8: User Story 3 - Lo pagado y la tabla de cuotas (Priority: P1) · PR B

- [x] T026 [US3] Tabla de cuotas (patrón 09·2): vencida según la tabla, futura y registrada en Juntia sin depender del color, sin mostrar una cuota supuesta como pagada (FR-056), la línea del abono, la última cuota explicada y el tramo «sin desglosar»; a 390 sin scroll horizontal de la página (FR-041, FR-101) — agente

## Phase 9: Historias P2 · PR B

- [x] T027 [P] [US4] Simulador (patrón 09·3): único y mensual, plazo frente a cuota, copy condicional, «Esto no se guarda», nada persistido ni visible para la pareja (FR-080, FR-081) — agente
- [x] T028 [P] [US5] Vincular y desvincular la recurrencia de la cuota, solo del mismo contexto; cuotas registradas; recurrencia pausada, terminada o con otro importe indicada (FR-052 a FR-054) — agente
- [x] T029 [P] [US6] Hoja del saldo del extracto con «tomar como punto de partida» y la diferencia; desactualización a los 90 días (FR-040, FR-044) — agente
- [x] T030 [US7] Nosotros: responsabilidad acordada informativa (FR-075, FR-076), abonos con autor, conflicto de edición; ninguna pista del Yo del otro (FR-071, FR-072) — agente

## Phase 10: Transversal · PR B

- [x] T031 Copy en `src/lib/copy/es.ts` (R10) y los términos nuevos en `docs/GLOSSARY.md`; barrido de textos prohibidos (SC-006; FR-085) — agente
- [x] T032 [P] axe con sesión en la ruta, claro y oscuro, de 360 a 1440 px (SC-009); la ruta en `tests/a11y/route-registry.ts` — agente
- [x] T033 Un caso en `tests/e2e/budgets.e2e.ts`: crear un crédito en curso, ver el saldo y registrar un abono (R8); el gestor confirma el presupuesto de `e2e` antes — agente y gestor
- [x] T034 Alerta simple de p95 de la ruta (FR-113) — agente
- [x] T035 Capturas a 390 y 1440 frente a los comps aprobados; candidato listo, gate, pre-revisión y GPT; merge — agente, gestor y fundadores

---

## Phase 11: Cierre

- [x] T036 **Contraste externo** (28.15; V3, V8): un fundador compara en su equipo la tabla de Juntia con un extracto real; a `evidence.md` entra solo el resultado (fecha, tipo de crédito, cuotas comparadas, diferencia máxima por cuota en pesos y su causa, quién lo hizo). **Tolerancia del contraste: ≤ $5 por cuota** en el interés y en el capital de cada fila, distinta de la del aviso (ADR-022, «Evidencia»). Una tasa publicada redondeada se declara como causa, con su efecto por cuota, y no se absorbe. **Bloquea la aceptación** — un fundador — **Sustituida** (decisión 36, 12 dic 2026): contraste sintético con un banco de referencia independiente, en `evidence.md` §4
- [x] T037 SC-007, SC-008 y VoiceOver en iPhone con Safari sobre US1 a US3 — los dos fundadores — **Pendiente, salvedad expresa de la aceptación** (decisión 36). **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en la verificación con agentes del #200, el 15 dic 2026; **no verificada por los fundadores**. Salvedades: VoiceOver real en iPhone y el tiempo de SC-007, para el feedback del uso real ([evidence.md](evidence.md) §5)
- [x] T038 `specs/009-creditos-deudas/evidence.md` con cada `[V]` y su salida; el maestro (§15.1 y la decisión que registre esta spec) — gestor

## Dependencies & Execution Order

T000 → Phase 1 (T004 bloquea todo lo demás) → Phase 2 → Phase 3 → T018 → T019
(PR A en producción) → T020 y T021 → US1 → US2 → US3 → P2 → transversal → T035
→ cierre. T020 puede correr en paralelo con el PR A desde T000. Las tareas
marcadas `[P]` dentro de una fase no comparten archivos.

## Recuento por PR

| PR | Tareas | Migraciones | Pruebas nuevas |
| --- | --- | --- | --- |
| A | T001–T019 | 2 | dominio, 3 pgTAP, 4 de integración y ampliaciones |
| B | T020–T035 | 0 | componentes, axe y 1 caso E2E en una spec existente |
| Cierre | T036–T038 | 0 | — |

## Trazabilidad

| Requisito o criterio | Tareas |
| --- | --- |
| FR-001 a FR-004 | T021, T022 |
| FR-010 a FR-012 | T005, T022 |
| FR-020 a FR-025; SC-001; V1, V2 | T001 a T004, T012 |
| FR-030 a FR-034; V4 | T007, T012, T013, T024, T025 |
| FR-040 a FR-044 | T012, T029 |
| FR-050 a FR-056 | T002, T023, T025, T026, T028 |
| FR-060 a FR-064; SC-003; V6 | T014, T023 |
| FR-070 a FR-076; SC-004; V5 | T006, T013, T014, T030 |
| FR-080 y FR-081 | T002, T027 |
| FR-085 y FR-086; SC-006 | T031 |
| FR-090 a FR-092; V7 | T007, T015 a T017, T019 |
| FR-100 y FR-101; SC-009 | T026, T032 |
| FR-110 a FR-114 | T002, T005 a T007, T033, T034, T036 |
| SC-002; V3, V8 | T036 |
| SC-005 | T013 |
| SC-007 y SC-008 | T037 |
