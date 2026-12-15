---

description: "Lista de tareas de la especificación 012 · Proyecciones y escenarios"
---

# Tasks: 012 · Proyecciones y escenarios

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta. `[V]` sigue siendo **verificación
> pendiente** (maestro §15.9): ninguna tarea la da por cerrada sin su salida.

**Input**: `specs/012-proyecciones-escenarios/`:
- [spec.md](spec.md), **con Clarify hecho** (C-1 a C-16, todas en (a), 13 de diciembre de 2026; decisión 43; [clarify-preguntas.md](clarify-preguntas.md));
- [ADR-025](../../docs/adr/ADR-025-proyecciones-y-escenarios.md), **Aceptado**;
- [plan.md](plan.md) (R1–R11), [data-model.md](data-model.md) y
  [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md).

Todo eso está en el mismo PR documental que este archivo (34.27.6).

**Prerequisites**: plan.md, spec.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks, **escrita sobre las opciones (a) de Clarify**, que
los fundadores eligieron el 13 de diciembre de 2026 (decisión 43). **Ningún
código se implementa antes del merge de este PR, de la aceptación de ADR-025 y
de la de la 011.**

**Cómo se escribió.** `/speckit-tasks` no se puede invocar desde un agente
(`disable-model-invocation`), como en la 006 a la 011. El contenido se escribió a
mano, con la forma de la 011 y el tamaño de la 34.27.5, en el worktree asignado y
con `speckit_check` y `speckit_scope` en `OK`.

## Organización

- **PR A** (base de datos, dominio, servidor sin pantallas, exportación, borrado
  y restauración) va por capas. **Su primera verificación bloqueante** son los
  casos sintéticos E1 a E10 en verde en el dominio, antes de cualquier
  migración.
- **PR B** (pantallas) va por historias, en orden de prioridad. Parte de `main`
  con A mergeado y en producción.
- **Cierre**: solo `evidence.md` y el maestro.

**Quién**:

- **Agente**: la sesión que implementa.
- **Gestor**: coordina, hace la
  pre-revisión adversarial, lleva los briefs a GPT, marca listo el candidato
  final y aplica las migraciones de producción con el «sí» de un fundador.
- **Fundadores**: «los dos» o «un fundador».

**Las tareas no deciden ni amplían el alcance.** Si una no se puede cumplir sin
decidir algo que no está en la spec, ADR-025 o el Plan, la implementación se
detiene y lo reporta (`AGENTS.md` 17).

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre.

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-117; 6 de 6). El
recorrido de punta a punta es **un caso** dentro de `tests/e2e/budgets.e2e.ts`
(spec 5, el área de Plan), en el PR B (R9). Si ese caso deja el job `e2e` por
encima de su presupuesto, se detiene y se plantea, sin subirlo.

## Reglas que aplican a todas las tareas

- Sin cifras reales. Los importes de las pruebas son los de
  `contracts/casos-sinteticos.md` o ficticios redondos.
- Sin Docker ni Supabase local. Las pruebas de base, de integración y E2E corren
  solo en GitHub Actions; `juntia-dev` está bloqueado para pruebas, siembras y
  mediciones (decisión 45; `docs/TESTING.md`, «Consumo de infraestructura»).
- Ningún agente lanza CI a mano (`gh workflow run`, `gh run rerun`) ni toca
  producción. Pushes agrupados, el PR en borrador mientras itera.
- Ninguna escritura de esta spec escribe en tablas de la 001 a la 011
  (`transactions`, `transaction_allocations`, `goal_ledger_entries`,
  `recurring_*`, `budgets`, `distribution_*`, créditos, patrimonio, flujo)
  (FR-001, FR-090; ADR-025 §7).
- Nada de esta spec modifica `src/domain/credits/`, `src/domain/net-worth/`,
  `src/domain/cash-flow/`, `src/domain/recurrences/`, `src/domain/metrics/` ni
  las funciones SQL de la 007 a la 011: se importan y se llaman tal cual (R3,
  R5, R7). Un adaptador, si hace falta, vive en `src/domain/projections/`.
- **Ninguna cifra proyectada sale de la ruta** (FR-004): ni Inicio, ni el resumen
  de Plan, ni Flujo, ni Patrimonio, ni Créditos, ni notificaciones muestran una
  cifra de la proyección.
- Ninguna respuesta combina un rango en un punto medio (ADR-017 §2), un saldo con
  un aporte a una meta (FR-022), ni lo propio con «tu parte» en un número sin su
  rótulo (FR-082).
- Ningún `number` de JavaScript en el camino del dinero ni de las tasas.

## Condiciones de entrada (antes de T001)

- [x] T000 Clarify respondido (C-1 a C-16) y registrado en la spec y en el maestro (**hecho** el 13 de diciembre de 2026: todas (a), decisión 43; se cerró con el merge del #192, el 14 de diciembre de 2026); la spec, el Plan, estas Tasks, el modelo de datos, los casos y ADR-025 ajustados a las respuestas; con el GO definitivo de GPT, ADR-025 pasa a Aceptado **en este mismo PR, antes del merge**, con la nota en ADR-024 §3 que remite a él; el merge del PR documental cierra esta tarea, con el texto literal de los fundadores — **fundadores** y gestor
- [x] T000a La 011 aceptada (28.18, condición 6), con su contrato de salida (ADR-024 §9) igual al que leen R2 y R3; los contratos de la 007 a la 010 iguales a los que leen R5 y R7 — gestor (**hecho**: la 011, aceptada con salvedades el 13 de diciembre de 2026, decisión 44)

---

## Phase 1: PR A · dominio (bloqueante, sin base de datos)

**Purpose**: el cálculo exacto antes que nada (SC-001; V1, V2).

- [X] T001 [P] Copiar E1 a E10, sus variantes y las propiedades de `contracts/casos-sinteticos.md` a `tests/fixtures/projections/cases.ts`, **sin recalcularlas**; E5 toma el crédito de la fixture S1 de la 009 (`tests/fixtures/credits/cases.ts`) y E1 y E6 las cuentas y los bienes con el formato de `tests/fixtures/net-worth/cases.ts` — agente
- [X] T002 Tests de dominio (Vitest) en rojo en `src/domain/projections/*.test.ts`: la base de Yo mes a mes con banda bajo–alto, rango extremo por extremo y desconocidos sin sumar, «otros gastos del mes» como supuesto y su aviso cuando falta (E1, E1b; FR-010 a FR-014, FR-021); el punto de partida con el grupo declarado y el aviso de datos viejos (E1, E10; FR-020); los aportes a metas fuera del saldo y lo apartado en su línea (E1, E7; FR-022, FR-051); «tu parte» de lo de Nosotros restada como supuesto visible y su variante sin ella (E1, E1c; FR-082); el horizonte de 1 a 60 meses; el mes en curso con las instancias sin resolver desde el día 1 y las cuotas de la tabla desde hoy (E1e; FR-014); el resumen después del horizonte solo de lo que tiene fin, por regla (E2b; FR-023); las deudas con `creditSchedule` y las otras deudas constantes (E1, E5; FR-030 a FR-032); los abonos con `buildSchedule` (varios únicos y uno mensual), la tabla simulada como fuente desde el ajuste y la recurrencia vinculada suprimida (E5c, E5d; FR-030), y el abono que pasa del saldo, recortado y avisado (E5e); el patrimonio proyectado, con la marca solo sobre instancias fijas sin resolver posteriores a la foto (E1, E6; FR-040, FR-041); las metas con su mes estimado y «no llega en el horizonte», y en Nosotros solo los aportes de los ajustes (E7, E7c; FR-050); lo apartado que pasa del saldo (E7b; FR-051); dos ajustes sobre lo mismo (E1f; FR-061); sin punto de partida no hay saldo ni total de patrimonio (E1g; FR-040); un ajuste sin cambios se conserva y uno nuevo o cambiado se valida (E10e; FR-066); los once tipos de ajuste, cada uno con su caso (E1d, E2, E2b, E3, E4, E5, E5b, E6, E8; FR-061) y la matriz por contexto; los ajustes con fecha pasada (E10d; FR-069); el abono de Yo a un crédito de Nosotros con la línea «aportado a lo de Nosotros» (E9b; FR-066); el crédito supuesto con la cuota teórica de ADR-022 §3.5 y la última cuota que absorbe el residuo (E6 entrega); la tasa de rendimiento y de valorización con la conversión de ADR-022 §3.1, desde el mes posterior al de la fecha (E5, E6c; FR-062); el inmueble de inversión sin rentabilidad calculada (E8; FR-063); la comparación base + 2 con la diferencia descrita, sin veredicto (E2, E5; FR-065); el ajuste «sin efecto» (E10; FR-066); los avisos descriptivos del mes de bajar de $0, de lo apartado y de la meta que no llega (E3, E7b, E7c; FR-070); Nosotros sin saldo, con su responsabilidad 50/50 en el crédito supuesto y el reparto con mayor residuo (E6; FR-080); propiedades (determinismo, sin floats, partes que suman, una sola fuente por cuota, base igual con y sin escenarios guardados); los límites de mes en `America/Bogota` — agente
- [X] T003 Implementar `src/domain/projections/` (`base`, `balance`, `debts`, `net-worth`, `goals`, `scenarios`, `alerts`, `compare`, `index`) según ADR-025 y R1, R3, R5, R6 y R7, hasta T002 en verde, importando `buildSchedule`, `creditSchedule`, `creditBalanceAt`, `creditShares`, `netWorthShares`, `isSnapshotStale`, `splitAmount`, `forecast`, `forecastShare`, `tableInstallments`, `b2` y `occurrenceViewerPart` sin modificarlos (nunca `cashFlow` ni `cashFlowMonth`, que lanzan `outOfHorizon` después de +12) — agente
- [x] T004 **Checkpoint bloqueante**: E1 a E10 y sus variantes al peso. Si algo no coincide, se para y va al gestor; si es una cuota, un saldo o una regla de la 009 a la 011, es su contrato y no se toca aquí — agente y gestor (**hecho** el 14 de diciembre de 2026: GO de GPT sobre `aa08570`, run 49212179791 en verde, con las precisiones D1 y D2 aplicadas: ADR-025, E5f a E5i, E6d y E9c)

## Phase 2: PR A · base de datos

- [x] T005 pgTAP en rojo: `supabase/tests/21a_projections_tables.test.sql` (restricciones de `data-model.md`: supuestos de la base de solo inserción con dueño XOR pareja y `declared_on` del servidor; los grupos y «otros gastos» nulos o `none` en Nosotros; marca única por regla con elemento nulable; escenario con nombre, horizonte de 1 a 60 y tope de 10 por contexto; ajustes con `id` estable, posición de 1 a 30, `kind` de la lista cerrada y **la matriz de columnas por tipo y por contexto, una fila por tipo y contexto**; un solo abono mensual por crédito y escenario; la fecha y las referencias validadas solo en ajustes nuevos o cambiados, y un ajuste sin cambios cuyo elemento desapareció se conserva al guardar (E10e); dos ajustes sobre lo mismo según FR-061 (E1f); referencias sin FK (archivar el elemento no se bloquea); importes mayores que cero y múltiplos de 100; tasas en su rango; a qué puede apuntar cada ajuste, por trigger (desde Yo a lo de Nosotros, solo abono y aporte); crédito supuesto con plazo de 1 a 480, tasa de 0 a 1.000.000 y monto mayor que cero, sin recalcular su tabla) — agente
- [x] T006 [P] pgTAP en rojo: `supabase/tests/21b_projections_privacy.test.sql` (V3: con tres cuentas, 0 lecturas de un supuesto, una marca, un escenario o un ajuste de Yo por la pareja o un tercero, también por recuentos, errores y `projection_inputs`; un contexto o un escenario ajeno y uno inexistente dan el mismo error; un ajuste de un escenario de Nosotros que apunte a algo de Yo se rechaza con el mismo error que un id inexistente; uno de Yo que cambie un gasto o un bien de Nosotros se rechaza; un ajuste que quedó «sin efecto» se lee igual si el elemento se borró o si se perdió el acceso) — agente
- [x] T007 [P] pgTAP en rojo: `supabase/tests/21_projections.test.sql` (V4: las cuatro escrituras con la versión esperada o la declaración vigente vista; idempotencia resuelta antes de validar; auditoría; el tope de 10 con dos sesiones concurrentes que crean el undécimo; conflicto de dos ediciones simultáneas de un escenario de Nosotros sin escribir la segunda (FR-067); borrar un escenario borra sus ajustes y deja auditoría; **prueba negativa de llamada directa**: como `authenticated`, llamar a las RPC públicas con un elemento ajeno, una matriz inválida o un tipo que no vale en el contexto, un importe cero o no múltiplo de 100, una tasa fuera de rango y un horizonte de 61, y comprobar que se rechaza sin escribir ni auditar) y las ampliaciones de `01_privileges.test.sql` y `12_restore_schema.test.sql`; y que **ninguna escritura inserte ni cambie filas de otras tablas** (FR-001, FR-090), comparando recuentos antes y después — agente
- [x] T008 Migración `supabase/migrations/<ts>_projections_tables.sql`: las cuatro tablas, índices, RLS y triggers — agente
- [x] T009 Migración `supabase/migrations/<ts>_projections_functions.sql`: `juntia_private.projection_*` y sus envolturas `public.*` (las cuatro escrituras de `data-model.md`) y la lectura `projection_inputs`, con `juntia_writer`, sin `BYPASSRLS` ni `service_role`. Orden en cada escritura: idempotencia, bloqueo y versión, validación, escritura, auditoría. `projection_inputs` **compone en una sola sentencia** con un único `today` las lecturas de la 007, la 008, la 009 y la 010 que lista `data-model.md`, con los datos de cada instancia por `rule_id + version_no`, y llama a `recurring_occurrences_between` **una vez**, con `p_to` acotado al horizonte (R4); **sin cambiar** ninguna función existente — agente
- [x] T010 Nota de inventario en ADR-013 con las cuatro tablas — agente

## Phase 3: PR A · servidor, exportación, borrado y restauración

- [x] T011 `src/lib/db/projections.ts` y los errores en `src/lib/db/errors.ts` y `src/lib/copy/es.ts` (solo errores). La lectura llama a `projection_inputs` y al dominio. **Comprobación de coherencia** antes de calcular (cada `version_no` entre las versiones devueltas; cada vínculo crédito–recurrencia igual en las dos fuentes): si algo no casa, relee una vez y, si sigue sin casar, devuelve un error claro; nunca mezcla versiones ni devuelve cifras parciales. Un ajuste cuyo elemento no está en las entradas **no** es un error de coherencia: queda «sin efecto» (FR-066, E10e). Importes y tasas como texto en la frontera; ante un conflicto de escritura, vuelve a leer. Las escrituras siguen el patrón **F178-02** de la 009 a la 011: la clave de idempotencia se genera una vez por intención en la Server Action, viaja hasta la RPC y el reintento la reutiliza — agente
- [x] T012 [P] Integración `tests/integration/projections.test.ts`: la base de un contexto con cuentas, recurrencias de las tres formas, un crédito con recurrencia vinculada y otro sin ella, metas con aportes y un inmueble con su marca; declarar y cambiar los supuestos de la base; crear, editar, comparar y borrar un escenario con varios ajustes; el ajuste que apunta a un elemento borrado queda «sin efecto» (E10); la expansión acotada de 60 meses y su tiempo; **coherencia**: una edición real de una recurrencia compartida hecha entre dos lecturas, y en cada lectura la instancia conserva el importe y el reparto de su versión; **prueba negativa de llamada directa** con el cliente de una sesión real (V4); **F178-02 por el recorrido completo**: la respuesta perdida y el reintento con la misma clave devuelven el resultado original — agente
- [x] T013 [P] Integración `tests/integration/projections-privacy.test.ts` (V3, V5; SC-003, SC-004): la equivalencia byte a byte de E9; con y sin supuestos, marcas y escenarios, y antes y después de leer Proyecciones, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, presupuestos, distribución, recurrentes, metas, créditos, patrimonio y flujo dan **exactamente** lo mismo (FR-090) — agente
- [x] T014 Exportación en `src/lib/db/export.ts`: lo propio y lo de Nosotros (supuestos, marcas, escenarios y ajustes), nunca lo privado del otro ni cifras calculadas (FR-084); con su prueba en `tests/integration/export.test.ts` — agente
- [x] T015 Borrado de cuenta (`scope.sql` y `closure.sql`) y `controlled-tables.test.ts`: las cuatro tablas; lo de Nosotros sigue la regla de las metas de Nosotros (ADR-003 sigue sin salida de la pareja) (V5) — agente
- [x] T016 Restauración (V5): ensayo en `tests/integration/restore-projections.test.ts`; si el trigger de solo inserción de los supuestos lo impide, el patrón de carga de la 010, sin suspender triggers (R8) — agente

## Phase 4: PR A · gate y producción

- [x] T017 Candidato final del PR A marcado listo; gate completo; pre-revisión adversarial del gestor por flujo completo y luego GPT — gestor (GPT: **NO GO** el 14 de diciembre de 2026 sobre `38bcbfa`, run 49306629082; F197-01 y F197-02 corregidos en `03b42a1`, run 49327873158; segundo **NO GO** acotado sobre ese SHA por F197-02a, la última instancia de hoy sin resolver: corregido en `daeb7e1`, con **GO definitivo** (run 49385214719). El fallo de `a11y-session` del run 49303927013 sobre `fe2443d`, en `tests/a11y/home-plan.a11y.ts`, queda como **intermitente de causa no determinada**: pasó en el run siguiente sin ningún cambio dirigido a él)
- [x] T018 **Migraciones primero**: consulta de solo lectura, **copia previa real** (32.4), las dos migraciones en producción, verificación, `supabase migration list`, merge del PR A y `closure.sql` en solo lectura — gestor, con el «sí» de un fundador
  - La copia previa **no se hizo**, por decisión del fundador y sin datos reales (32.4): [evidence.md](evidence.md) §2.

---

## Phase 5: PR B · base de la ruta

- [x] T019 Comps aprobados 12·1 a 12·3 ([plan.md](plan.md), «Comps que se piden»), con su referencia inmutable (capturas con SHA-256, como la 008 a la 011) en `specs/012-proyecciones-escenarios/comps/` (paso 3 del Plan) — fundadores y gestor
- [x] T020 Ruta `src/app/(app)/plan/proyecciones/` con sus dos secciones («Base» y «Escenarios»), esqueleto (CLS = 0), estados vacío, de carga y de error reutilizados y el selector de horizonte; la entrada en el resumen de Plan (`src/features/plan/`) **sin cifras**; Inicio sin cambios (FR-001 a FR-004) — agente

## Phase 6: User Story 1 - Ver cómo evolucionaría lo de hoy (Priority: P1) 🎯 MVP · PR B

- [x] T021 [P] [US1] Componentes (RTL): la gráfica SVG con la banda, el punto de partida sólido y lo proyectado punteado, y su tabla equivalente (R10; FR-102, FR-111); los supuestos siempre visibles (FR-100); cada cifra con «proyectado» o «con estos supuestos» (FR-101); «tu parte de lo de Nosotros» en su línea (FR-082); la nota «la proyección es mensual: no ve una baja dentro de un mes» (FR-024) — agente
- [x] T022 [US1] «Base» (comp 12·1): saldo, deudas, patrimonio y metas mes a mes; la hoja de supuestos de la base (grupos del punto de partida, «otros gastos del mes», «tu parte») con la declaración vigente de apertura (F181-01 de la 010) y `GuardedSheet` (F181-02); la hoja de la marca del inmueble (C-10); los avisos descriptivos solo dentro de la ruta (FR-070) — agente

## Phase 7: User Story 2 - Probar un escenario y compararlo con la base (Priority: P1) · PR B

- [x] T023 [US2] «Escenarios» y el editor (comp 12·2): crear, nombrar, elegir horizonte, añadir los once tipos de ajuste que valen en el contexto con su hoja, el ajuste «sin efecto» y el «ya pasó, sin efecto» (FR-069), el tope de 10 y el conflicto de edición en Nosotros; guardar solo supuestos (FR-060 a FR-067); con la versión de apertura del borrador y `GuardedSheet` — agente
- [x] T024 [US2] Comparación (comp 12·3): la base y hasta dos escenarios en la misma gráfica y en la tabla al final del horizonte, con la diferencia descrita en palabras y sin veredicto (FR-065) — agente

## Phase 8: User Story 3 - Abonar al crédito o invertir (Priority: P1) · PR B

- [x] T025 [US3] El caso «abonar o invertir» en la comparación: saldo e intereses del crédito con el abono, valor de la inversión supuesta con su tasa rotulada como de la persona, sin tasa por defecto y sin ganador (FR-061, FR-062; E5, E5b); el botón «Llevar a un escenario» del simulador de la 009 (`src/features/credits/`), que solo navega con los datos del abono (C-16) — agente

## Phase 9: Historias P2 · PR B

- [x] T026 [P] [US4] Inmueble sobre planos en Nosotros: los pagos marcados como hacia un bien, el ajuste de entrega con crédito supuesto (desembolso el mes anterior a la primera cuota) y la parte de cada uno, con los supuestos al lado de la diferencia; el Yo de cada uno sin cambios (E6, E6c; FR-041, FR-061, FR-083) — agente
- [x] T027 [P] [US5] Varias metas: cada meta con su mes estimado, la que no llega con su aviso y lo apartado en su línea (E7, E7b, E7c; FR-050, FR-051) — agente
- [x] T028 [P] [US6] Nosotros: sin saldo, «sin ingresos compartidos registrados», solo lo compartido; el supuesto visible de que las cuotas se pagan desde Yo; ninguna pista del Yo del otro, tampoco por la diferencia entre escenarios ni por un ajuste «sin efecto» (E9, E9b; FR-080 a FR-083) — agente
- [x] T029 [P] [US7] 390 y 1440 px diseñados por separado: en 390, la tabla debajo de la gráfica y la comparación por pestañas o en columnas que caben; en 1440, lado a lado; lo proyectado, la banda, lo de Nosotros y los avisos sin depender del color (FR-102, FR-110) — agente

## Phase 10: Transversal · PR B

- [x] T030 Copy en `src/lib/copy/es.ts` (R11) y los términos nuevos en `docs/GLOSSARY.md` (FR-103); prueba que recorre las cadenas nuevas buscando los términos prohibidos de FR-101 (SC-005) y que cada cifra proyectada lleve su rótulo — agente
- [x] T031 [P] axe con sesión en la ruta, claro y oscuro, de 360 a 1440 px (SC-009); la ruta en `tests/a11y/route-registry.ts` — agente. **Hecha en el PR B** (#198) a 390, en el gate (run 49467984123); axe con sesión a 1440 lleva `@sweep` y queda como salvedad ([evidence.md](evidence.md) §9)
- [x] T032 Un caso en `tests/e2e/budgets.e2e.ts`: abrir Proyecciones, ver la base, crear el escenario «Viaje» con un gasto único, compararlo y borrarlo (R9); el gestor confirma el presupuesto de `e2e`, con los casos de la 009 a la 011, antes — agente y gestor. **Hecha en el PR B** (#198): `e2e` en verde con 57 casos, run 49467984123
- [x] T033 Alerta simple de p95 de la ruta (FR-118) — agente
- [x] T034 Capturas a 390 y 1440 frente a los comps aprobados; candidato listo, gate, pre-revisión y GPT; merge — agente, gestor y fundadores. **Hecha:** GO definitivo de GPT sobre `34e1f74`; merge `e94adc3` el 15 dic 2026, desplegado en Vercel

---

## Phase 11: Cierre

- [x] T035 SC-006, SC-007 y VoiceOver en iPhone con Safari sobre US1 a US3 (V6) — los dos fundadores. **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en la verificación con agentes del #200, el 15 dic 2026; **no verificada por personas**. Salvedades: VoiceOver real en iPhone con Safari y el tiempo de SC-006, para el feedback del uso real ([evidence.md](evidence.md) §8)
- [x] T036 `specs/012-proyecciones-escenarios/evidence.md` con cada `[V]` y su salida; el maestro (§15.1 y la decisión que registre esta spec); la fila de la revalidación de E en «Revalidación con datos reales» de `specs/005-gate-mvp-1/evidence.md` (32.3), abierta y no superada — gestor. **Hecha** en el PR documental de cierre ([evidence.md](evidence.md) §6 a §10; maestro, decisión 48)

## Dependencies & Execution Order

T000 y T000a → Phase 1 (T004 bloquea todo lo demás) → Phase 2 → Phase 3 → T017
→ T018 (PR A en producción) → T019 y T020 → US1 → US2 → US3 → P2 → transversal →
T034 → cierre. T019 puede correr en paralelo con el PR A desde T000. Las tareas
marcadas `[P]` dentro de una fase no comparten archivos.

## Recuento por PR

| PR | Tareas | Migraciones | Pruebas nuevas |
| --- | --- | --- | --- |
| A | T001–T018 | 2 | dominio, 3 pgTAP, 3 de integración y ampliaciones |
| B | T019–T034 | 0 | componentes, copy, axe y 1 caso E2E en una spec existente |
| Cierre | T035–T036 | 0 | — |

## Trazabilidad

| Requisito o criterio | Tareas |
| --- | --- |
| FR-001 a FR-004; SC-004 | T013, T020 |
| FR-010 a FR-014; SC-001; V1 | T001 a T004, T011, T012, T022 |
| FR-020 a FR-024; V2 | T002, T021, T022 |
| FR-030 a FR-032 | T002, T012, T022 |
| FR-040 y FR-041 | T002, T022, T026 |
| FR-050 y FR-051 | T002, T027 |
| FR-060 a FR-069 | T002, T005, T007, T012, T023 a T026 |
| FR-070 | T002, T022 |
| FR-080 a FR-083; SC-003; V3 | T006, T013, T028 |
| FR-084 | T014 |
| FR-090 y FR-091; V5 | T007, T013 |
| FR-095 y FR-096 | T002, T003 |
| FR-100 a FR-103; SC-005 | T021, T030 |
| FR-105; V4 | T007, T009, T011, T012, T015 a T018 |
| FR-110 y FR-111; SC-009 | T021, T029, T031 |
| FR-115 a FR-118 | T002, T005 a T007, T032, T033 |
| SC-002 | T012, T013, T032 |
| SC-006 y SC-007; V6 | T035 |
| SC-008 | T012 |
