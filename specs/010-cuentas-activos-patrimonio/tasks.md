---

description: "Lista de tareas de la especificación 010 · Cuentas, activos y patrimonio"
---

# Tasks: 010 · Cuentas, activos y patrimonio

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta. `[V]` sigue siendo **verificación
> pendiente** (maestro §15.9): ninguna tarea la da por cerrada sin su salida.

**Input**: `specs/010-cuentas-activos-patrimonio/`:
- [spec.md](spec.md), con Clarify (C-1 a C-15, todas en (a));
- [ADR-023](../../docs/adr/ADR-023-cuentas-bienes-y-patrimonio.md), Aceptado el 12 de diciembre de 2026;
- [plan.md](plan.md) (R1–R11), [data-model.md](data-model.md) y
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).

Todo eso está en el mismo PR documental que este archivo (34.27.6).

**Prerequisites**: plan.md, spec.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks. **Ningún
código se implementa antes del merge de este PR, de la aceptación de ADR-023 y de
la de la 009.**

**Cómo se escribió.** `/speckit-tasks` no se puede invocar desde un agente
(`disable-model-invocation`), como en la 006 a la 009. El contenido se escribió a
mano, con la forma de la 009 y el tamaño de la 34.27.5, en el worktree asignado y
con `speckit_check` y `speckit_scope` en `OK`.

## Organización

- **PR A** (base de datos, dominio, servidor sin pantallas, exportación, borrado
  y restauración) va por capas. **Su primera verificación bloqueante** son los
  casos sintéticos P1 a P10 en verde en el dominio, antes de cualquier migración.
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
decidir algo que no está en la spec, ADR-023 o el Plan, la implementación se
detiene y lo reporta (`AGENTS.md` 17).

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre.

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-112; 6 de 6). El
recorrido de punta a punta es **un caso** dentro de `tests/e2e/budgets.e2e.ts`
(spec 5, el área de Plan en el selector), en el PR B (R7). Si ese caso deja el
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
  `distribution_*` ni en las tablas de créditos (FR-063; ADR-023 §1).
- Nada de esta spec modifica `src/domain/credits/` ni las funciones de créditos:
  se importan y se llaman tal cual (R4, R5).
- Ningún `number` de JavaScript en el camino del dinero.

## Condiciones de entrada (antes de T001)

- [x] T000 Clarify respondido el 12 de diciembre de 2026 (C-1 a C-15, todas en (a)), registrado en la spec y en el maestro como la decisión 37; ADR-023 pasó a **Aceptado** el 12 de diciembre de 2026 con el GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`, **en este mismo PR, antes del merge**; el merge del PR documental cierra esta tarea, con el texto literal de los fundadores — **fundadores** y gestor
- [x] T000a La 009 aceptada (28.18, condición 6): aceptada con salvedades el 12 de diciembre de 2026 (decisión 36), con su contrato de salida (ADR-022 §10) igual al que lee R4 — gestor

---

## Phase 1: PR A · dominio (bloqueante, sin base de datos)

**Purpose**: el cálculo exacto antes que nada (SC-001; V1). **Prioridad del PR A** (GO definitivo de GPT): los casos P1 a P10, con P2b, P4b, P5b y P8b, al peso.

- [x] T001 [P] Copiar P1 a P10 (con P2b, P4b, P5b y P8b), en pesos enteros, y las propiedades de `contracts/casos-sinteticos.md` a `tests/fixtures/net-worth/cases.ts`, **sin recalcularlas**; P4 y P5 toman el crédito de la fixture S1 de la 009 (`tests/fixtures/credits/cases.ts`) — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T002 Tests de dominio (Vitest) en rojo en `src/domain/net-worth/*.test.ts`: foto vigente (P2, con empate del mismo día, anulación y fecha pasada); activos, deudas y neto (P1, P3, P4, P4b, P8, P8b), con «ninguna» (`null`) y no 0 sin deudas vigentes (P1, P4b; FR-073); «sin saldo» que no suma (P1); partes por mayor residuo y su suma exacta (P5), también por encima de $999.999.999 sin error (P5b), e igual a `creditShares` por debajo del tope (propiedad, R5); los avisos de `netWorthWarnings` (R10): doble conteo por nombre del mismo contexto y constructora con un inmueble sobre planos (P8b); umbral por tipo, independiente de la disponibilidad (P10, fila del fondo); «tu parte» separada y sin total combinado (P6); metas que no suman (P7); desactualización con los límites de 30, 31, 365 y 366 días (P10); propiedades (neto = activos − deudas, partes que suman, foto vigente independiente del orden, determinismo); el saldo del crédito al 20 de diciembre de 2026 por `creditBalanceAt` igual a $89.085.668 — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T003 Implementar `src/domain/net-worth/` (`snapshot`, `totals`, `shares` con `netWorthShares` sin tope, `staleness` con la tabla `item_type → umbral` de `data-model.md`, `warnings`, `index`) según ADR-023 §3 y R5, R6 y R10, hasta T002 en verde. Todo en pesos enteros `bigint` (FR-071). Importa `creditBalanceAt` y `creditShares` (este, solo para los créditos) de `src/domain/credits/` sin modificarlos; no usa `splitAmount` — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T004 **Checkpoint bloqueante**: P1 a P10 al peso. Si algo no coincide, se para y va al gestor; si es el saldo del crédito, es el contrato de la 009 y no se toca aquí — agente y gestor. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)

## Phase 2: PR A · base de datos

- [x] T005 pgTAP en rojo: `supabase/tests/19a_net_worth_tables.test.sql` (restricciones de `data-model.md`; dueño XOR pareja; tipo de su clase; disponibilidad y vencimiento solo en cuentas; precio final solo en `off_plan`; fotos de solo inserción, no negativas, sin fecha futura; suma 100 de `net_worth_item_shares`; vínculo bien–crédito de mismo contexto y de clase `asset`, un bien por crédito) — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T006 [P] pgTAP en rojo: `supabase/tests/19b_net_worth_privacy.test.sql` (V3: con tres cuentas, 0 lecturas de un elemento de Yo por la pareja o un tercero, también por recuentos, errores, vínculos y las dos lecturas públicas; un elemento ajeno y uno inexistente dan el mismo error; **`link_credit_to_item` con el `credit_id` de un crédito privado de la otra persona da el mismo error, con el mismo código y texto, que con un `credit_id` inexistente, sin escribir ni auditar** (`data-model.md`, «El vínculo no revela nada»; P9); vincular un bien de Yo con un crédito de Nosotros se rechaza) — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T007 [P] pgTAP en rojo: `supabase/tests/19_net_worth.test.sql` (escrituras: versión esperada en las que cambian el elemento, ninguna en las fotos (R2), idempotencia resuelta antes de validar, auditoría, rechazo de fecha futura y de importe negativo, anulación; `record_net_worth_snapshots` todo o nada (R3); **«sin cambio» sobre una foto vieja** (P2b): con un `confirms_snapshot_id` que ya no es la foto vigente, el lote entero se rechaza sin escribir ni auditar y el error lleva los `item_id` afectados; un importe nuevo explícito en el mismo elemento se inserta aunque otra foto se haya escrito después de abrir la hoja; `confirms_snapshot_id` de otro elemento o con otro importe se rechaza; desempate por `id` de la foto vigente (FR-021); **prueba negativa de llamada directa**: como `authenticated`, llamar a la RPC pública con una foto de un elemento ajeno, con fecha futura y con un tipo de otra clase, y comprobar que se rechaza sin escribir ni auditar) y las ampliaciones de `01_privileges.test.sql` y `12_restore_schema.test.sql` — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T008 Migración `supabase/migrations/<ts>_net_worth_tables.sql`: las cuatro tablas, índices, RLS y triggers — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T009 Migración `supabase/migrations/<ts>_net_worth_functions.sql`: `juntia_private.net_worth_*` y sus envolturas `public.*` (las ocho escrituras de `data-model.md`) y las lecturas `net_worth_screen` y `net_worth_item_detail`, con `juntia_writer`, sin `BYPASSRLS` ni `service_role`. Orden en cada escritura: idempotencia, bloqueo y versión (si aplica), validación, escritura, auditoría — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T010 Nota de inventario en ADR-013 con las cuatro tablas — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)

## Phase 3: PR A · servidor, exportación, borrado y restauración

- [x] T011 `src/lib/db/net-worth.ts` y los errores en `src/lib/db/errors.ts` y `src/lib/copy/es.ts` (solo errores). La lectura combina `net_worth_screen` con `credits_screen` (R4) y llama al dominio; ninguna respuesta lleva el total combinado de Yo y «tu parte» (P6). Importes en unidades menores como texto en el transporte y en pesos en el dominio: la conversión (÷ 100 al leer, × 100 al escribir) vive solo aquí (FR-071). Alimenta `netWorthWarnings` solo con lo del mismo contexto que quien escribe ya lee (R10). **Idempotencia primero (F178-02), como `guardedWrite` de `src/lib/db/credits.ts`:** cada Server Action de escritura consulta la clave de idempotencia **antes** de leer o validar nada; si ya está completada, no lee ni valida y deja que la RPC devuelva el resultado guardado; si la validación previa falla, vuelve a mirar la clave una vez antes de dar el error. Ante un conflicto de versión, vuelve a leer — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T012 [P] Integración `tests/integration/net-worth.test.ts`: crear elementos de las tres clases en Yo y en Nosotros; fotos, anulación y «Revisar saldos» en lote; archivar; vínculo y desvínculo con un crédito real de la 009; **prueba negativa de llamada directa** a la RPC con el cliente de una sesión real; dos fotos simultáneas quedan las dos y rige la registrada después, y una edición simultánea de la participación avisa (SC-004, FR-083); **P2b con dos sesiones reales**, sobre un elemento **de Nosotros**: Beto escribe un saldo nuevo entre la apertura y el guardado de Ana, y el «sin cambio» de Ana rechaza el lote sin escribir; además, con las dos escrituras lanzadas a la vez, el bloqueo común de la fila del elemento (R3) protege la confirmación: o la confirmación se aplica antes y la foto de Beto queda después, o se rechaza, y nunca se confirma una foto que ya no era la vigente (precisión del GO definitivo de GPT); **transporte de un bien de $1.234.567.891 y de $999.999.999.999** (R11): alta, edición y lote en `record_net_worth_snapshots`, con `amount_minor` como texto exacto de ida y vuelta; **reintento con la respuesta perdida (F178-02)**, en el recorrido acción → RPC: la primera llamada se aplica y su respuesta se descarta; el reintento con la misma clave, aunque ya no pasaría la validación previa (la versión subió, o el elemento quedó archivado), devuelve el resultado original y no escribe otra vez, para `update_net_worth_item`, `record_net_worth_snapshots` y `link_credit_to_item` — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T013 [P] Integración `tests/integration/net-worth-privacy.test.ts` (V3, V4; SC-002, SC-003): la equivalencia byte a byte de P9; **el aviso de doble conteo no revela nada** (P9, punto 3; R10): con un crédito privado de Ana «Crédito carro», Beto crea una otra deuda con ese nombre en su Yo y otra en Nosotros, con sesiones reales, y ninguna devuelve el aviso; las entradas que `src/lib/db/net-worth.ts` arma para `netWorthWarnings` de Beto no contienen el crédito de Ana; lo mismo con un inmueble sobre planos de Yo de Ana y el aviso de FR-036; con y sin elementos de patrimonio, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, presupuestos, distribución, metas y créditos dan **exactamente** lo mismo — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T014 Exportación en `src/lib/db/export.ts`: lo propio y lo de Nosotros, nunca lo privado del otro; con su prueba en `tests/integration/export.test.ts` — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T015 Borrado de cuenta (`scope.sql` y `closure.sql`) y `controlled-tables.test.ts`: las cuatro tablas, incluida la referencia `confirms_snapshot_id` entre fotos (el borrado no deja una foto apuntando a otra ya borrada ni falla por esa FK; precisión del GO definitivo de GPT); un elemento de Nosotros sigue la regla de las metas y los créditos de Nosotros (ADR-003 sigue sin salida de la pareja) (V5) — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)
- [x] T016 Restauración (V5): ensayo en `tests/integration/restore-net-worth.test.ts`, que cubre `confirms_snapshot_id` (la foto confirmada se restaura antes que la que la confirma, o la FK se comprueba al final de la carga; precisión del GO definitivo de GPT); si los triggers de solo inserción lo impiden, protocolo `supabase/restore/net-worth-load-*.sql`, sin suspender triggers (R8) — agente. **Hecha en el PR A** (#186, fusionado en `f2f98f5`)

## Phase 4: PR A · gate y producción

- [x] T017 Candidato final del PR A marcado listo; gate completo; pre-revisión adversarial del gestor por flujo completo y luego GPT — gestor. **Hecha en el PR A** (#186, fusionado en `f2f98f5`): GO definitivo de GPT sobre `0e5016e`, gate 49041308849
- [x] T018 **Migraciones primero**: consulta de solo lectura, **copia previa real** (32.4), las dos migraciones en producción, verificación, `supabase migration list`, merge del PR A y `closure.sql` en solo lectura — gestor, con el «sí» de un fundador. **Hecha el 12 dic 2026** (`evidence.md` §2): etiqueta `db-prod-2026-12-12-patrimonio` sobre `0e5016e` y merge del #186 en `f2f98f5`

---

## Phase 5: PR B · base de la ruta

- [x] T019 Comps aprobados 10·1 a 10·3 ([plan.md](plan.md), «Comps que se piden»), con su referencia inmutable (capturas con SHA-256, como la 008 y la 009) en `specs/010-cuentas-activos-patrimonio/comps/` (paso 3 del Plan) — fundadores y gestor. **Hecha** el 12 de diciembre de 2026: aprobados con el literal «Sí, con las (a)» (decisión 39; PR #185)
- [x] T020 Ruta `src/app/(app)/plan/patrimonio/` (resumen) y `[id]` (detalle), con esqueleto (CLS = 0), estados vacío, de carga y de error reutilizados; la entrada en el resumen de Plan (`src/features/plan/`); Inicio sin cambios (FR-001, FR-003). **Todas las hojas de escritura del PR B** (alta y edición, foto, anulación, «Revisar saldos», participación, vínculo, archivo) reutilizan lo de la 009: **F181-01**, el borrador se abre sobre una versión y se envía con ella, y tras un conflicto (JT702) se descarta y se carga lo vigente; **F181-02**, `GuardedSheet` (`src/features/credits/guarded-sheet.tsx`, importado sin modificarlo) no deja cerrar la hoja mientras una escritura está pendiente o su resultado es desconocido, y reintentar usa la misma clave. Si hace falta cambiarlo, se para y va al gestor — agente. **Hecha en el PR B** (#187): `src/app/(app)/plan/patrimonio/` (`page`, `loading`, `[id]`), `src/features/net-worth/{paths,load,model,entry}`, `plan-screen.tsx`; tsc y RTL (entrada sin cifras) y route-registry

## Phase 6: User Story 1 - Registrar mis cuentas y ver cuánto tengo (Priority: P1) 🎯 MVP · PR B

- [x] T021 [P] [US1] Componentes (RTL): el estado vacío sin cifras (DEC-R01); el formulario de alta con clase, tipo y primera foto opcional (FR-010), con la entrada monetaria en `limit="netWorth"` (R11); «sin saldo» que no suma; la suma rotulada «saldos declarados» con la fecha de cada dato y sin «disponible» (FR-024, FR-085) — agente. **Hecha en el PR B** (#187): `item-form.tsx`, `AmountInput` con `limit="netWorth"`; RTL en `net-worth.test.tsx` (vacío sin cifras, alta de $1.234.567.891 al peso, alta sin foto, la entrada por defecto con su tope)
- [x] T022 [US1] Resumen del patrimonio (comp 10·1) con las cuentas: total por clase, fechas, nota de las metas (FR-060) — agente. **Hecha en el PR B** (#187): `summary.tsx`; RTL («sin saldo» no suma, fechas, nota de las metas)

## Phase 7: User Story 2 - Actualizar un saldo sin inventar movimientos (Priority: P1) · PR B

- [x] T023 [P] [US2] Hoja de una foto (reutiliza la del saldo del extracto de la 009) con fecha no futura; anulación con historial (FR-021) — agente. **Hecha en el PR B** (#187): `sheets.tsx` (foto y anulación) e historial en `item-detail.tsx`; RTL (la anulada tachada, la explicación de FR-021)
- [x] T024 [US2] «Revisar saldos» (comp 10·2): elementos desactualizados o todos, importe nuevo o «sin cambio» por fila, un solo guardado, error de una fila sin perder las demás (FR-025, R3); **P2b en la interfaz**: el rechazo por una foto confirmada que cambió marca esas filas, muestra el saldo vigente nuevo y conserva los demás borradores, con `GuardedSheet` (F181-02); **la entrada en `limit="netWorth"` (R11)**: prueba de componente que escribe, edita y guarda en lote $1.234.567.891 al peso, y que la entrada por defecto sigue rechazando más de $999.999.999 — agente. **Hecha en el PR B** (#187): `review-sheet.tsx` y `BottomSheet` con `wide`; RTL (lote, «sin cambio» como conmutador, F182-02 con JT808 y clave nueva, JT808 sin detalle)

## Phase 8: User Story 3 - Un bien y su deuda, y el patrimonio neto (Priority: P1) · PR B

- [x] T025 [US3] Bienes y deudas en el resumen: créditos de la 009 con su origen rotulado (FR-030), otras deudas (FR-031), neto con su signo y en tono neutro — agente. **Hecha en el PR B** (#187): Bienes y Deudas en `summary.tsx`; RTL (créditos en Deudas con su enlace, neto negativo)
- [x] T026 [US3] Bien con su crédito (comp 10·3): vincular y desvincular, solo del mismo contexto, con la versión de apertura (F181-01); valor, saldo y diferencia estimada (FR-033, FR-081) — agente. **Hecha en el PR B** (#187): `item-detail.tsx` y `sheets.tsx` (vincular y desvincular); RTL (estimado rotulado, pagado sin resta P-9, archivado con texto neutro, M1)

## Phase 9: Historias P2 · PR B

- [x] T027 [P] [US4] Nosotros: participación informativa y su edición con aviso de conflicto, con la versión de apertura del borrador (F181-01) y `GuardedSheet` (F181-02) (FR-051, FR-052, FR-083); en Yo, «tu parte de lo de Nosotros» aparte y sin sumar (FR-053); ninguna pista del Yo del otro (FR-080, FR-082) — agente. **Hecha en el PR B** (#187): `SharesSheet` en `sheets.tsx`, «Tu parte de lo de Nosotros» y «Parte de cada uno» en `summary.tsx`; RTL («tu parte» aparte y sin sumar)
- [x] T028 [P] [US5] Inmueble sobre planos por lo pagado, con el precio final informativo fuera de la suma (FR-034); aviso de posible doble conteo al crear una otra deuda con el nombre de un crédito del mismo contexto (FR-031) y aviso de la constructora con un inmueble sobre planos en el contexto (FR-036; P8b), los dos sin bloquear — agente. **Hecha en el PR B** (#187): sobre planos en `item-detail.tsx` y avisos en `item-form.tsx`; RTL (precio final informativo)
- [x] T029 [P] [US6] Marca y recuento de lo desactualizado con los umbrales por tipo, sin depender del color (FR-040 a FR-042) — agente. **Hecha en el PR B** (#187): `StaleChip` y aviso en `summary.tsx`; RTL (marca con ícono y texto)

## Phase 10: Transversal · PR B

- [x] T030 Copy en `src/lib/copy/es.ts` (R9) y los términos nuevos en `docs/GLOSSARY.md`; barrido de textos prohibidos (SC-005; FR-085), que incluye «Activos» y «Pasivos» (FR-087): ninguno visible en Patrimonio; el rótulo de lo que tienen es el del comp 10·1 aprobado («Lo que tienes» en Yo, «Lo que tienen» en Nosotros; decisión 39.1) — agente. **Hecha en el PR B** (#187): `src/lib/copy/es.ts` y `docs/GLOSSARY.md`; RTL (barrido sobre todo `copy.netWorth`)
- [x] T031 [P] axe con sesión en la ruta, claro y oscuro, de 360 a 1440 px (SC-009); la ruta en `tests/a11y/route-registry.ts` — agente. **Hecha en el PR B** (#187): `tests/a11y/route-registry.ts`, `tests/a11y/net-worth.a11y.ts` y `scripts/a11y-select.mjs`; a11y-session en verde (423 s), run 49048508282
- [x] T032 Un caso en `tests/e2e/budgets.e2e.ts`: crear una cuenta y un bien, ver el patrimonio neto y actualizar un saldo con «Revisar saldos» (R7); el gestor confirma el presupuesto de `e2e`, con el caso de la 009, antes — agente y gestor. **Presupuesto confirmado por el gestor (12 dic 2026):** el job `e2e` tardó 257 s en el último gate verde (#186, run 49020468522), con un presupuesto de 660 s; el caso de Patrimonio cabe con holgura. Si el gate lo sube de 360 s, se avisa al gestor. **Hecha en el PR B** (#187): e2e en verde, 224 s de 660 s, run 49048508282
- [x] T033 Alerta simple de p95 de la ruta (FR-113) — agente. **Hecha en el PR B** (#187): `timed` de `src/lib/perf/p95-alert.ts` en `src/features/net-worth/load.ts` (800 ms, ventana de 50)
- [x] T034 Capturas a 390 y 1440 frente a los comps aprobados; candidato listo, gate, pre-revisión y GPT; merge — agente, gestor y fundadores. **Hecha:** capturas frente a los comps; pre-revisión del gestor (2 ALTOS, 3 MEDIOS y 4 BAJOS, corregidos); GO definitivo de GPT sobre `54b5303` con el gate 49052797478 en verde; merge `802f8ef` el 12 dic 2026, desplegado en Vercel

---

## Phase 11: Cierre

- [x] T035 SC-006, SC-007, SC-008 y VoiceOver en iPhone con Safari sobre US1 a US3 (V6) — los dos fundadores. **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en la verificación con agentes del #200, el 15 dic 2026; **no verificada por los fundadores**. Salvedades: VoiceOver real en iPhone y los tiempos de SC-006 y SC-007, para el feedback del uso real ([evidence.md](evidence.md) §4)
- [x] T036 `specs/010-cuentas-activos-patrimonio/evidence.md` con cada `[V]` y su salida; el maestro (§15.1 y la decisión que registre esta spec); la fila de la observación de K en «Revalidación con datos reales» de `specs/005-gate-mvp-1/evidence.md` (32.3), abierta y no superada — gestor

## Dependencies & Execution Order

T000 y T000a → Phase 1 (T004 bloquea todo lo demás) → Phase 2 → Phase 3 → T017
→ T018 (PR A en producción) → T019 y T020 → US1 → US2 → US3 → P2 → transversal →
T034 → cierre. T019 puede correr en paralelo con el PR A desde T000. Las tareas
marcadas `[P]` dentro de una fase no comparten archivos.

## Recuento por PR

| PR | Tareas | Migraciones | Pruebas nuevas |
| --- | --- | --- | --- |
| A | T001–T018 | 2 | dominio, 3 pgTAP, 3 de integración y ampliaciones |
| B | T019–T034 | 0 | componentes, axe y 1 caso E2E en una spec existente |
| Cierre | T035–T036 | 0 | — |

## Trazabilidad

| Requisito o criterio | Tareas |
| --- | --- |
| FR-001 a FR-005 | T020, T021 |
| FR-010 a FR-012 | T005, T021 |
| FR-020 a FR-025 | T002, T007, T012, T023, T024 |
| FR-030 a FR-036 | T002, T005, T012, T013, T025, T026, T028 |
| FR-040 a FR-044 | T002, T029 |
| FR-050 a FR-055 | T002, T006, T012, T027 |
| FR-060 a FR-065; SC-002; V4 | T002, T013, T022 |
| FR-070 a FR-073; SC-001; V1 | T001 a T004, T011 |
| FR-080 a FR-083; SC-003, SC-004; V3 | T006, T012, T013, T027 |
| FR-085 a FR-087; SC-005 | T030 |
| FR-090 a FR-092; V2, V5 | T007, T014 a T016, T018 |
| FR-100 y FR-101; SC-009 | T029, T031 |
| FR-110 a FR-113 | T002, T005 a T007, T032, T033 |
| SC-006 a SC-008; V6 | T035 |
