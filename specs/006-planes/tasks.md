---

description: "Lista de tareas de la especificación 006 · Planes: viajes, salidas y eventos (MVP-2)"
---

# Tasks: 006 · Planes: viajes, salidas y eventos (MVP-2)

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta.

**Input**: `specs/006-planes/`:
- [spec.md](spec.md): PR #94, con Q1–Q24 y la «Session 2026-11-30» (D1, D2, F125-5, P-1 d y la sonda);
- [plan.md](plan.md), [research.md](research.md) (R1–R19), [data-model.md](data-model.md), [quickstart.md](quickstart.md) y [contracts/](contracts/): PR #125, mergeado en `148ab3b` con el GO de la revisión adversarial F125.

**Prerequisites**: plan.md, spec.md, research.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks. No avanza a Implement sin el merge de su PR documental (ADR-012 §3.1). Por la decisión 31.7, con la precisión del PR #124, este PR **no espera a 005-T109**; el código, las migraciones y los despliegues, sí.

**Cómo se escribió.** Con `/speckit-tasks`, que invocó Alejandro (ADR-012 §1.4), sobre la plantilla `.specify/templates/overrides/tasks-template.md`. Las fases siguen la plantilla: arranque bloqueante, fundacional e historias en orden de prioridad. Pero el reparto del plan es por **PR**:
- **PR A:** base de datos, seguridad y dominio, sin pantallas;
- **PR B:** pantallas, apiladas sobre A;
- el PR C de portadas está **trasladado** (P-1 d).

Por eso cada tarea dice a qué PR pertenece. El **orden de ejecución** es: todas las tareas `PR A` en orden de ID; después, todas las `PR B`; y por último, las del cierre. Las historias sirven para la trazabilidad y para probar cada incremento por separado, no para entregar una historia entera en un PR.

**Quién**: cada tarea nombra a su responsable.

- **Agente**: la sesión que implementa el PR A o el PR B, a partir de este archivo mergeado.
- **Gestor**: la sesión que coordina. Marca los PR como listos, lanza los runs a mano, aplica las migraciones de producción con el «sí» de Alejandro y registra la evidencia.
- **Fundadores**: «los dos», «un fundador» o «Alejandro», según la tarea.

**Las tareas no deciden y no amplían el alcance.** Si una no se puede cumplir sin decidir algo que no está en la spec, el plan o sus contratos, la implementación se detiene y lo reporta (`AGENTS.md` 17). Todo lo que trae «Trasladado (P-1 d)» queda fuera: no hay tareas de fotos.

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre. **No** se genera un contract test por endpoint ni por interfaz: una
tarea de test que contradiga la matriz de capas está mal aunque la haya
generado la skill (ADR-012 §4). La auditoría está en el [Anexo A](#anexo-a--auditoría-de-las-tareas-de-test-adr-012-4).

**Specs E2E que añade este slice (obligatorio)**: **0** (Q20; FR-082; MVP-2 mantiene el tope de P0). El total sigue en **5**, de un tope de 4–6. La spec E2E **3, «Pareja 50/50 y liquidación»** (`tests/e2e/couple-settle.e2e.ts`), gana **un paso** en el PR B: anotar un gasto compartido con un plan y leer su total en el detalle (T064).

**Organization**: tareas agrupadas por historia de usuario, con el PR de cada una.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable con las demás `[P]` **de su grupo**: archivos distintos, sin dependencias entre ellas y **sin competir por `juntia-dev`, por el mismo checkout, servidor o puerto, ni por un run de CI**. Una tarea que usa `juntia-dev`, compila, sirve la app o lanza CI no lleva `[P]`.
- **[Story]**: historia de la spec (US1…US6). La US7 (foto de portada) está **trasladada** y no tiene tareas. El arranque, lo fundacional y el cierre no llevan etiqueta.
- Cada tarea empieza por **(PR A · agente)**, **(PR B · agente)**, **(gestor)** o **(fundadores)**, y termina con **Cumple**: los FR, SC, Q, decisiones o hallazgos que aplica.

## Reglas que aplican a todas las tareas

1. **Capa más baja y prueba primero** (`docs/TESTING.md` §4 y §6). Cada test copia como comentario el criterio literal que cubre, con su referencia. El código nuevo se escribe **con su prueba primero y en rojo**. Las pruebas de comportamiento que ya existe (Mover a Pareja sin plan, exportación actual) pasan desde el principio; su capacidad de detectar el fallo se demuestra rompiendo el código a propósito en local, sin commitearlo, y se dice en la descripción del PR.
2. **Iterar contra `juntia-dev`, nunca contra el CI** (decisión 18): `npm run db:dev:reset`, `test:db:dev`, `test:integration:dev` y `e2e:dev`, con su guardia y un solo agente a la vez. Su salida no es evidencia.
3. **Los agentes no lanzan CI** (`AGENTS.md` 15a). Cada PR de código tiene **una** pasada del gate, la de marcarlo listo, que hace el gestor tras el GO de la revisión adversarial con el PR en borrador. Las correcciones de una revisión van en **un solo push**.
4. **Presupuestos que no se mueven** (`AGENTS.md` 13a): `e2e` y `a11y-session` < 660 s; ninguna prueba nueva lleva un job por encima de ~600 s. Si el `db` pasa de ~570 s, los archivos `14*` se reparten en un segundo shard sin quitar casos ([contracts/ci.md](contracts/ci.md)).
5. **Nada se mergea ni se despliega antes de 005-T109** (decisión 31.7). **Migraciones primero, después el merge del código que las usa** (research R18): el gestor aplica y verifica en producción, con el «sí» de Alejandro antes de cada paso de escritura.
6. **Privacidad y dinero:** ninguna tarea toca `gross_paid`, `transaction_allocations`, `net_owed`, Balance ni DEC-G04. Ninguna cifra compartida incluye un gasto privado (FR-021).
7. **Sin cifras reales:** las pruebas usan [contracts/dataset.md](contracts/dataset.md), con importes hipotéticos.
8. **Un archivo, una tarea a la vez:** las dos migraciones de A se escriben en orden, nunca en paralelo, y las tareas que tocan la misma migración van en serie.

## Condiciones de entrada (antes de T001)

No son tareas, sino lo que debe ser cierto para empezar. Las comprueba el gestor:

- este PR de Tasks está mergeado (ADR-012 §3.1);
- el PR A tiene rama y worktree propios (`AGENTS.md` 14b), creados desde `main` después de ese merge;
- existe `.env.test`, creado por un fundador, para iterar contra `juntia-dev` (decisión 18);
- la documentación de Recurrentes (007) sigue pausada hasta el merge de este PR, y se reanuda después (28.18). No se implementa hasta que Planes esté aceptada.

---

## Phase 1: Arranque del PR A — sonda bloqueante

**Purpose**: confirmar la `[V]` que decide cómo se construye la auditoría de la cascada (ADR-015 V1; research R11; decisión de los fundadores del 30 nov 2026, «Sí, las dos»).

**⚠️ CRITICAL**: si T001 falla, **el PR A se para** y el plan vuelve a revisión. No se escribe ninguna otra tarea del PR A antes de su resultado.

- [ ] T001 (PR A · agente) Prueba definitiva de la cascada y del trigger de auditoría con los roles, los permisos y el `auth.uid()` reales, en `supabase/tests/14_v1_cascade_probe.test.sql`. Parte de la sonda de research R11 y la acerca al entorno real:
  - dos tablas desechables dentro de la transacción de pgTAP, con RLS y sin políticas en la hija;
  - una FK `on delete cascade`;
  - un trigger `after delete` cuya función es `security definer` y propiedad de `juntia_writer`;
  - el borrado hecho con `set local role authenticated` y `request.jwt.claims` con el `sub` de Tomás.

  Afirma cuatro cosas: la fila hija **ajena** se borra físicamente (recuento 0, leído como dueño); el trigger recibe `OLD` completo; `auth.uid()` dentro del trigger es Tomás; y no se ejecuta sin `request.jwt.claims` (el trigger falla). **Ejecución:** `npm run test:db:dev -- 14_v1_cascade_probe` contra `juntia-dev`; la salida se pega en la descripción del PR A. **Si falla: parada**, y el gestor lo lleva a la revisión del plan. Cumple: ADR-015 V1; research R11; F125-4.

**Checkpoint**: T001 en verde y con su salida pegada. Solo entonces empieza la fase 2.

---

## Phase 2: Foundational (PR A · bloquea todas las historias)

**Purpose**: esquema, seguridad, auditoría, rol dedicado, lecturas y adaptadores que todas las historias usan.

**⚠️ CRITICAL**: ninguna tarea de historia empieza hasta terminar esta fase.

### Pruebas de esquema primero

- [ ] T002 [P] (PR A · agente) Dataset fijo en `tests/fixtures/outings/dataset.ts`: D-1 a D-10 de [contracts/dataset.md](contracts/dataset.md), con las personas Sara (`join_order` 1), Tomás (2) y Ana (tercera cuenta) y los importes **en pesos y en `bigint`**, tal cual. Sin cifras reales. Cumple: FR-080; regla 7.
- [ ] T003 [P] (PR A · agente) pgTAP de tablas y permisos en `supabase/tests/14a_outing_tables.test.sql`, escrito antes de la migración (en rojo):
  - **`outings`:**
    - `owner_user_id` **XOR** `group_id`;
    - `name`: «`btrim(name) = name`, 1–60 caracteres; sin unicidad»;
    - `starts_on` y `ends_on`: «independientes; si las dos existen, `ends_on >= starts_on`»;
    - `budget_minor`: «`> 0` y `% 100 = 0` si existe; `null` ≠ 0»;
    - `outing_type` ∈ `trip | outing | event | other`;
    - `status` ∈ `active | closed`, por defecto `active`;
    - `version` ≥ 1;
    - **sin** `cover_id` (trasladado);
  - **`outing_transactions`:** `transaction_id` es PK y FK; `outing_id` es FK `on delete cascade`; `tagged_by`, `tagged_at` y `private_owner_user_id` son null para un gasto compartido;
  - **permisos:** RLS activada; `revoke all` para `public`, `anon` y `authenticated`; sin políticas de escritura para `authenticated`; ningún privilegio de `update` sobre `outing_transactions`, ni para el dueño de la tabla, por trigger;
  - todas las FK a `auth.users`, **sin cascada**.

  Cumple: FR-001, FR-002, FR-010; data-model §1 y §2; F125-17.
- [ ] T004 [P] (PR A · agente) pgTAP de la auditoría ampliada en `supabase/tests/14_outings.test.sql`, sección «auditoría»:
  - `entity_type` admite `outing`, `outing_tag` y `cover_photo` (este último reservado);
  - `action` admite `close`, `reopen`, `delete`, `tag` y `untag`;
  - existe la columna `visible_to_user_id uuid null`;
  - `idempotency_records.action` admite las acciones nuevas;
  - se conservan `audit_events_append_only` y `audit_events_no_truncate`, y `authenticated` sigue sin ninguna lectura.

  Cumple: FR-004, FR-005; ADR-015 §1; data-model §3.

### Migración 1: `outings`

- [ ] T005 (PR A · agente) Crear `supabase/migrations/<ts>_outings.sql` con las tablas `juntia_data.outings` y `juntia_data.outing_transactions` exactamente como `data-model.md` §1 y §2: columnas, restricciones de T003, RLS de lectura (dueña o integrante activa vía `juntia_private.is_group_member`; etiqueta visible solo si quien lee ve el gasto **y** el plan), las mismas políticas para `juntia_writer` con `insert`, `update` y `delete` acotados, y los `revoke` y `grant` del patrón de P0. Sin portadas. Depende de: T001, T003. Cumple: FR-001–FR-003, FR-010; ADR-013; ADR-015 §1 y §2.
- [ ] T006 (PR A · agente) Misma migración: ampliar las restricciones de `audit_events` y de `idempotency_records.action` con el patrón de `20261107221547_budgets.sql`, líneas 52–56 (`drop constraint` y `add constraint` con la lista ampliada), y añadir `audit_events.visible_to_user_id` como FK a `auth.users` **sin cascada**. Depende de: T005, T004. Cumple: FR-004, FR-005; research R2.
- [ ] T007 (PR A · agente) Misma migración: los cuatro triggers de `outing_transactions` (data-model §2):
  1. **compatibilidad** (`before insert`): la tabla de ADR-015 §3, `type = 'expense'`, `status = 'active'` en la inserción, la misma moneda y la pareja `active`, y contraste de `private_owner_user_id` con el gasto;
  2. **bloqueo del plan cerrado** (`before insert or delete`, nombre `outing_tags_closed_guard`): rechaza si el plan está `closed`. Su única excepción es una inserción con `current_user = 'juntia_outing_relay'`, con la relación recíproca, el mismo plan compartido, el sucesor activo y la compatibilidad, **sin XID ni marcas de tiempo**;
  3. **sin `update`** (`before update`): rechaza siempre;
  4. **auditoría de la cascada** (`after delete`, nombre `outing_tags_cascade_audit`, `security definer` de `juntia_writer`): solo si el plan de `OLD` ya no existe y `OLD.private_owner_user_id` no es nulo, inserta `outing_tag / untag` con `actor_user_id = auth.uid()` y `visible_to_user_id = OLD.private_owner_user_id`. **Falla si `auth.uid()` es nulo.**

  Depende de: T006. Cumple: FR-012, FR-043, FR-005; research R6 y R11; F125-3, F125-4, F125-17.
- [ ] T008 (PR A · agente) Misma migración: las lecturas de `contracts/db-api.md`, «Lecturas»:
  - las vistas `security_invoker`: `public.outings_list` (sin `cover_id`), `public.outing_expenses` y `public.expense_outings`;
  - las funciones `stable` y `security invoker`: `public.outing_detail(p_outing_id)`, que devuelve todo el detalle en **una sola sentencia** (research R3), `public.outing_candidates(p_outing_id)`, solo con gastos **sin plan** y con los de las fechas primero, y `public.outing_delete_preview(p_outing_id)`.

  Cada cifra compartida lleva el filtro explícito `t.group_id = o.group_id and t.status = 'active'`, y la línea de privados propios sale de su propia rama, `owner_user_id = auth.uid()` (FR-021). Depende de: T007. Cumple: FR-021, FR-030–FR-034, FR-040, FR-041; research R3, R11.
- [ ] T009 (PR A · agente) Misma migración: la base de las escrituras. Los envoltorios `public.*` `security invoker` y las funciones `juntia_private.*` `security definer` **propiedad de `juntia_writer`**, con `begin_write` y `finish_write`, siguiendo `20261106000400_shared_money_functions.sql`, y el orden de bloqueo de research R9 (idempotencia → ámbito → gastos por `id` → metas → confirmaciones → planes por `id`). Los errores nuevos van en la serie `JT` libre siguiente a las de metas, listados en la cabecera de la migración. Las funciones concretas las añade cada historia. Depende de: T008. Cumple: FR-003; ADR-013; research R1, R9, R10.

### Migración 2: rol dedicado y Mover a Pareja

- [ ] T010 (PR A · agente) pgTAP de catálogo del rol, escrito antes de la migración (en rojo), en `supabase/tests/14c_outings_move.test.sql`, sección «rol». Comprueba lo que exige F125-22 (research R6, «Requisitos que las Tasks del PR A deben incorporar»):
  - `juntia_outing_relay` tiene `rolcanlogin`, `rolbypassrls`, `rolsuper`, `rolcreatedb`, `rolcreaterole` y `rolreplication` en falso;
  - su única membresía es la de `juntia_writer`, con `inherit_option` verdadero y `admin_option` falso;
  - **ninguna** fila de `pg_auth_members` con `roleid = juntia_outing_relay`. Es el estado final: el migrador no queda como miembro;
  - `set role juntia_outing_relay` falla para `juntia_writer` y para `authenticated`;
  - `pg_proc.proowner` de `juntia_private.reclassify_to_shared` y de `juntia_private.undo_reclassify_to_shared` es `juntia_outing_relay`, y el rol no es dueño de ningún otro objeto (`pg_class`, `pg_proc` y `pg_namespace`);
  - sus privilegios efectivos (`has_table_privilege`, `has_function_privilege` y `has_schema_privilege`) son iguales a los de `juntia_writer` en cada objeto de `juntia_data`, `juntia_private` y `public`;
  - las dos funciones conservan `prosecdef` verdadero y `proconfig` con `search_path=''`.

  Cumple: F125-22; research R6.
- [ ] T011 (PR A · agente) Crear `supabase/migrations/<ts>_outings_move_to_pair.sql`:
  1. `create role juntia_outing_relay nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication`;
  2. `grant juntia_writer to juntia_outing_relay with inherit true`, sin `admin option`;
  3. `create or replace` de `juntia_private.reclassify_to_shared` y `juntia_private.undo_reclassify_to_shared`, con el cuerpo **copiado literal** de `20261106000400_shared_money_functions.sql`, líneas 186–254, más el paso de etiqueta de research R7:
     - el id del sucesor sale de su propio `insert … returning`, en una variable local;
     - en Mover a Pareja, un plan privado **cerrado** se rechaza con `outingClosed` **antes de anular nada**;
     - un plan privado activo no pasa la etiqueta (`outing_dropped`);
     - en el Deshacer, se recupera la **asociación original** del privado anulado (D2 y F125-5), y el resultado lleva `outing` y `outing_skipped`;
     - firmas, errores e idempotencia, sin cambios;
  4. temporalmente, `grant juntia_outing_relay to postgres`; después, los dos `alter function … owner to juntia_outing_relay`; y `revoke juntia_outing_relay from postgres` **en la misma migración**.

  Depende de: T009, T010. Cumple: FR-015, FR-045; ADR-001; ADR-015 §5; research R6, R7; F125-3, F125-5, F125-18, F125-22.

### Adaptadores y copy

- [ ] T012 [P] (PR A · agente) Adaptadores tipados de lectura y escritura en `src/lib/db/outings.ts`, con `paginate.ts` para `outing_expenses`. Los tipos de los nuevos campos de Mover a Pareja (`outing`, `outing_dropped` y `outing_skipped`) se añaden como **opcionales** en `src/lib/db/reclassify.ts`, sin romper a quien no los lee. Depende de: T009, T011. Cumple: FR-003; research R18.
- [ ] T013 [P] (PR A · agente) Mensajes de los errores nuevos (`outingClosed`, `outingIncompatible`, `outingSelectionChanged`, `outingNotFound`, `outingRelayDenied` e `invalidOutingName` y `invalidOutingDates`) en `src/lib/copy/es.ts`, sin las palabras prohibidas de GLOSSARY §9. Cumple: FR-070.
- [ ] T014 [P] (PR A · agente) Entradas del glosario en `docs/GLOSSARY.md`: «Plan» (`outings`, interfaz «Planes»), «etiqueta de plan», `plan_paid`, `plan_share` y «Diferencia en este plan», con la precisión de que no son `gross_paid` ni una deuda. Cumple: Q2; FR-033; `AGENTS.md` §2b.

**Checkpoint**: las migraciones aplican en `juntia-dev` (`npm run db:dev:reset`); T003, T004 y T010 en verde.

---

## Phase 3: User Story 1 - Crear un plan y anotar en él (Priority: P1) 🎯 MVP

**Goal**: crear un plan privado o de la pareja y anotar un gasto con él en una sola operación, sin cambiar ninguna cifra existente.

**Independent Test**: crear un plan y anotar un gasto compartido con él. Debe aparecer en el detalle y seguir en Actividad, Inicio, Balance, presupuestos y Análisis con las mismas cifras de antes (SC-001).

### Tests for User Story 1 — por capas (`docs/TESTING.md` §4) ⚠️

- [ ] T015 [P] [US1] (PR A · agente) pgTAP de crear y editar un plan en `supabase/tests/14_outings.test.sql`:
  - un plan privado lo crea su dueña;
  - un plan compartido exige una pareja activa (`coupleNotActive` en una provisional o descartada);
  - las validaciones de T003 dan sus errores;
  - editar exige `active` y `expected_version` (`versionConflict`);
  - los eventos `outing / create` y `outing / update`, con el actor correcto y sin poder editarse ni borrarse (ADR-015 V7);
  - la misma clave de idempotencia no escribe dos veces.

  Cumple: US-1, escenario 1; FR-001–FR-004; ADR-015 V7.
- [ ] T016 [P] [US1] (PR A · agente) Integración del alta compuesta en `tests/integration/outings.test.ts`, sección «Anotar con plan», con los **cinco casos** de research R8 en las tres variantes (privado, compartido y con meta):
  - repetición idéntica: un solo gasto y una sola etiqueta;
  - la misma clave con otro plan u otro importe: `idempotencyKeyReused`, sin escribir;
  - respuesta perdida después del commit: el resultado completo guardado;
  - fallo de la etiqueta después de crear el gasto (plan cerrado o incompatible): no queda ni el gasto ni ningún registro de idempotencia;
  - dos envíos concurrentes con la misma clave.

  Cumple: FR-013; research R8; F125-1.
- [ ] T017 [P] [US1] (PR A · agente) Integración de **invariancia por etiqueta** en `tests/integration/outings.test.ts`: con D-1, las cifras de Inicio, Balance, presupuestos mensuales, Análisis y las cinco métricas de DEC-G04 son **idénticas** con y sin etiquetas, y `gross_paid`, `net_owed` y `transaction_allocations` no cambian. Cumple: SC-001; FR-011; ADR-015 V4; US-1, escenario 3.
- [ ] T018 [P] [US1] (PR A · agente) Dominio de la sugerencia en `src/domain/outings/suggest.test.ts`, con D-10:
  - solo planes activos y compatibles;
  - fechas parciales (solo inicio: hoy ≥ inicio; solo fin: hoy ≤ fin; sin fechas, no es elegible);
  - desempate `starts_on` más reciente → `created_at` más reciente → mayor `id`, con los planes sin inicio detrás;
  - «hoy» en `America/Bogota` a las 23:59, 00:00 y 00:01 (04:59, 05:00 y 05:01 UTC).

  Cumple: FR-050, FR-040a; D1(b); research R19; F125-15.

### Implementation for User Story 1

- [ ] T019 [US1] (PR A · agente) En `supabase/migrations/<ts>_outings.sql`: `create_outing` y `update_outing` según `contracts/db-api.md`, «Escrituras del plan» (parámetros, errores, quién puede y bloqueos de R9), con sus eventos de auditoría. Depende de: T009, T015. Cumple: FR-001–FR-004, FR-042.
- [ ] T020 [US1] (PR A · agente) En la misma migración: `create_transaction_in_outing`, `create_shared_expense_in_outing` y `create_expense_with_goal_in_outing`. Cada una:
  1. hace **primero** su propio `begin_write`, con un fingerprint de todos los parámetros, incluido `p_outing_id`;
  2. llama a la función de P0 **sin cambiar su firma**, con la clave `md5(clave‖':'‖acción‖':expense')::uuid`;
  3. etiqueta con la función interna y la clave `md5(clave‖':'‖acción‖':tag')::uuid`;
  4. termina con `finish_write` y el resultado completo.

  Las acciones compuestas se añaden a `idempotency_records.action`. Depende de: T019, T016. Cumple: FR-013; research R8; F125-1.
- [ ] T021 [P] [US1] (PR A · agente) `pickSuggestedOuting(plans, context, today)` en `src/domain/outings/suggest.ts`: pura, `today` como parámetro y nunca el reloj. Depende de: T018. Cumple: FR-050; D1(b); research R19.
- [ ] T022 [US1] (PR B · agente) Ruta y segmentado: `src/app/(app)/actividad/planes/page.tsx` y el segmentado «Movimientos · Planes» en `src/features/activity/activity-screen.tsx`, con la lista de 06·1 en `src/features/outings/outings-list.tsx`:
  - activos primero y después «Histórico»;
  - en Yo, los personales y, aparte, «De la pareja», sin un total común, y cada plan de la pareja con su total compartido;
  - en Nosotros, solo los de la pareja;
  - `OutingCard` siempre con el **fallback** (tinte, inicial en serif e ícono por `outing_type`, propuesta §15.9 que se aprueba viendo la pantalla);
  - a 1440, la rejilla editorial.

  Depende de: T012. Cumple: FR-040, FR-041; Q3; comps 06·1 y 06·6.
- [ ] T023 [US1] (PR B · agente) Crear y editar un plan (06·2), sin campo de foto, en `src/features/outings/outing-form-sheet.tsx`: `BottomSheet` en móvil y `Modal` de 520 px en escritorio. Campos: nombre (máx. 60), de quién es, tipo visual opcional, fechas opcionales con el error «La fecha de fin no puede ser anterior a la de inicio», y presupuesto opcional con «Opcional. Sin presupuesto también funciona». Un conflicto de versión se explica. Depende de: T012, T013. Cumple: FR-001, FR-071; 06·2.
- [ ] T024 [US1] (PR B · agente) Selector de plan en Anotar (06·5) en `src/features/outings/outing-picker.tsx`, integrado en `src/features/expenses/annotate-sheet.tsx`:
  - una fila opcional bajo la rejilla de 4 × 3, cerrada («Plan · Sin plan») y con alto fijo;
  - la sugerencia de `pickSuggestedOuting`, **sin preseleccionar**;
  - una lista de planes activos y compatibles, con «Crear plan» al final;
  - el aviso «{plan} es de la pareja; este gasto ya no lleva plan» al cambiar de contexto;
  - sin plan, las funciones de P0 de siempre; con plan, las compuestas de T020. Si fallan por plan cerrado o incompatible, la hoja conserva lo escrito y ofrece «Guardar sin plan»;
  - la lista de planes se carga con los datos de la hoja, para no añadir espera.

  Depende de: T020, T021. Cumple: FR-050, FR-051; Q18; US-1, escenarios 2 y 4; research R8.
- [ ] T025 [P] [US1] (PR B · agente) Componentes del selector en `src/features/outings/outing-picker.test.tsx`:
  - la sugerencia nunca queda seleccionada, y guardar sin tocarla deja el gasto sin plan;
  - un plan cerrado no aparece nunca;
  - el aviso al cambiar de contexto;
  - «Guardar sin plan» después de un `outingClosed`.

  Cumple: US-1, escenario 2; FR-050, FR-051.

**Checkpoint**: se puede crear un plan y anotar en él; ninguna cifra existente cambia.

---

## Phase 4: User Story 2 - Ver el detalle de un plan (Priority: P1)

**Goal**: el detalle con total, presupuesto, desglose, «Quién pagó» y la lista, con las cifras exactas del dataset.

**Independent Test**: con D-1, D-2 y D-4, el detalle reproduce exactamente el total, el porcentaje, el desglose y el pagó/le corresponde por persona.

### Tests for User Story 2 — por capas ⚠️

- [ ] T026 [P] [US2] (PR A · agente) Dominio de cifras en `src/domain/outings/figures.test.ts`, todo en `bigint`:
  - D-1: total 2.400.000; desglose 38/33/17/8/4 % con mayor residuo; presupuesto `within`, «Quedan 600.000»; Sara pagó 1.280.000 y le corresponden 1.230.000; Tomás pagó 1.120.000 y le corresponden 1.170.000;
  - variantes `near` (2.550.000), `over` (3.300.000, «Se pasaron por 300.000») y `none`;
  - D-2: línea de meta de 400.000; +70.000 y −70.000;
  - D-4: los cuatro casos de `plan_share`, con 125.001 y 125.000 en el de base impar;
  - límites de research R4: `MAX_COP_PESOS` con U = 0, U = A − 1 peso y U = A; asignaciones de 1 peso; 200 gastos máximos; asignación de 0;
  - las tres igualdades: Σ `plan_paid` + Σ metas = total, Σ `plan_share` = Σ `plan_paid` y Σ diferencias = 0.

  Cumple: FR-030–FR-033, FR-080; Q24; research R4, R5; F125-8.
- [ ] T027 [P] [US2] (PR A · agente) Integración de la **matriz de Q24** en `tests/integration/outings.test.ts`, con los nueve casos de D-3 y, en cada uno, las **dos comparaciones**:
  - invariancia por etiqueta: `gross_paid`, `net_owed`, `transaction_allocations`, Balance y DEC-G04, idénticos con y sin plan;
  - transición de financiación: antes y después de aprobar, quitar, editar o anular, las métricas canónicas cambian como dice la spec 004, igual con y sin etiqueta.

  Además: las sumas SQL de `outing_detail` coinciden con las del dominio. Cumple: FR-033, FR-080; ADR-015 V8; US-2, escenarios 5 y 6.

### Implementation for User Story 2

- [ ] T028 [US2] (PR A · agente) `src/domain/outings/figures.ts`:
  - `planFigures(detail)`, que devuelve el total, el desglose con porcentaje entero y mayor residuo (desempate por `categories.sort_order`), el presupuesto con `budgetState` y `displayedPercent` de `src/domain/budgets`, las líneas por meta, `plan_paid`, `plan_share` (mayor residuo sobre la proporción de las asignaciones originales; desempate por `join_order`, ADR-002) y las diferencias;
  - `invariants`, con las tres igualdades;
  - todo en `bigint`, sin librerías.

  Depende de: T026. Cumple: FR-030–FR-033; research R4, R5.
- [ ] T029 [US2] (PR B · agente) Detalle en `src/app/(app)/actividad/planes/[id]/page.tsx` y `src/features/outings/outing-detail.tsx` (06·3 y 06·3h):
  - el héroe «Gastaron en {plan}» o «Gastaste en {plan}», con el **fallback** en lugar de la foto;
  - `OutingBudget` con texto y forma, además del color;
  - `OutingCategories` con `CategoryIcon`, un máximo de seis y «Ver todas»;
  - `OutingPayers`, solo en compartidos, con «Pagó», «Le corresponde», «Diferencia en este plan», la línea «Pagado con la meta {meta}» y «Ver el balance de la pareja», y **nunca** «le debe»;
  - la lista paginada con `ExpenseRow` y la marca «Pagado con una meta»;
  - a 1440, la columna fija a la izquierda.

  Depende de: T012, T028. Cumple: FR-030–FR-035; Q7–Q11, Q24.
- [ ] T030 [P] [US2] (PR B · agente) Componentes del detalle en `src/features/outings/outing-detail.test.tsx`:
  - sin presupuesto, no hay barra, ni restante, ni exceso, ni «$0»;
  - excedido, con texto y forma;
  - «Quién pagó» no aparece en un plan privado;
  - ninguna cadena contiene «debe» ni «Total gastado»;
  - «Ver todas» con más de seis categorías.

  Cumple: US-2, escenarios 1–4; FR-031, FR-033; DEC-R17.

**Checkpoint**: el detalle reproduce D-1, D-2 y D-4.

---

## Phase 5: User Story 3 - Un gasto privado en un plan compartido (Priority: P1)

**Goal**: un privado propio se ve solo en una línea aparte y nunca llega a la otra persona por ningún camino.

**Independent Test**: con dos cuentas, por la interfaz y por consultas directas, nada del privado de Sara llega a Tomás.

### Tests for User Story 3 — por capas ⚠️

- [ ] T031 [P] [US3] (PR A · agente) pgTAP de privacidad en `supabase/tests/14b_outings_privacy.test.sql`, con Sara, Tomás y Ana, sobre **cada** vista y función de lectura de T008, llamadas también sin filtros de cliente:
  - las ocho cifras compartidas (total, desglose y porcentajes, consumido y restante, «pagó», «le corresponde» y «diferencia») son idénticas en las **cuatro lecturas** (Sara y Tomás, antes y después de que Sara etiquete un privado);
  - solo cambia `own_private_*` de Sara;
  - Tomás no ve ni recuento, ni `max(updated_at)`, ni id, ni error distinto;
  - `outings.version` y `updated_at` no cambian al etiquetar;
  - Ana no ve nada.

  Cumple: FR-020–FR-022; SC-002; ADR-015 V2 y V6; US-3, escenarios 1, 2 y 5.

### Implementation for User Story 3

- [ ] T032 [US3] (PR B · agente) `OwnPrivateLine` en `src/features/outings/own-private-line.tsx`: «Tus gastos privados en este plan · ${x} · Solo tú lo ves», debajo y aparte del total, **sin sumarse** a ninguna cifra, y solo si `own_private_count > 0`. Depende de: T029. Cumple: FR-021; Q6; US-3, escenario 1.
- [ ] T033 [P] [US3] (PR B · agente) Componentes en `src/features/outings/own-private-line.test.tsx`: la línea aparece para la dueña con el texto completo; para la otra persona no existe ni con cero; el total compartido mostrado es el mismo en las dos vistas. Cumple: US-3, escenarios 1 y 2.

**Checkpoint**: la privacidad de Q6 se cumple en la base de datos y en la interfaz.

---

## Phase 6: User Story 4 - Asociar después gastos ya anotados (Priority: P2)

**Goal**: añadir varios gastos a la vez, y poner, cambiar o quitar el plan desde Editar gasto, sin subir la versión del gasto.

**Independent Test**: asociar cuatro gastos de una vez (D-5); repetir no duplica nada.

### Tests for User Story 4 — por capas ⚠️

- [ ] T034 [P] [US4] (PR A · agente) pgTAP de etiquetas en `supabase/tests/14_outings.test.sql`:
  - **`tag_expenses`:**
    - de 1 a 200 ids, sin repetidos;
    - todo o nada, con `outingSelectionChanged` y los ids afectados si uno está anulado, ya no es visible o compatible, o ya está en **otro** plan;
    - un gasto ya en **este** plan cuenta como hecho, sin escribir;
  - **compatibilidad de FR-012:** un compartido en un plan privado se rechaza también por llamada directa;
  - **`set_expense_outing`:** quitar y cambiar; cambiar de A a B con los dos bloqueados por `id`;
  - **sin efectos sobre el gasto:** etiquetar **no** sube `transactions.version` ni toca ninguna columna del gasto;
  - **eventos:** con `visible_to_user_id` = la dueña para un privado.

  Cumple: FR-012–FR-014; Q15; US-4, escenarios 1–3.

### Implementation for User Story 4

- [ ] T035 [US4] (PR A · agente) En `supabase/migrations/<ts>_outings.sql`: `tag_expenses(p_outing_id, p_transaction_ids uuid[])` y `set_expense_outing(p_transaction_id, p_outing_id)`, según `contracts/db-api.md`, «Escrituras de etiqueta», con los bloqueos de R9, el gasto `for share`, `private_owner_user_id` rellenado desde el gasto, y los eventos de data-model §3. Depende de: T034, T009. Cumple: FR-012–FR-014; research R9, R10.
- [ ] T036 [US4] (PR B · agente) «Añadir gastos» (06·4) en `src/features/outings/outing-expense-picker.tsx`:
  - la lista de `outing_candidates` (solo gastos sin plan, con los de las fechas primero), con buscador y selección múltiple;
  - el botón «Añadir N gastos»;
  - el error «Uno de los gastos cambió. Revisa la selección».

  Depende de: T012, T035. Cumple: FR-014; Q15; 06·4.
- [ ] T037 [US4] (PR B · agente) Campo «Plan» en Editar gasto, en `src/features/expenses/` (la hoja de edición de privados y de compartidos), con `set_expense_outing`: solo planes activos, y solo lectura con «{plan} está cerrado. Reábrelo para quitar este gasto» si el plan del gasto está cerrado. La etiqueta del plan en la fila de Actividad va en `src/features/activity/activity-view.tsx`, **sin cambiar su altura a 390** (propuesta §15.9, FR-053, se aprueba viendo la pantalla). Depende de: T035. Cumple: FR-052, FR-053.
- [ ] T038 [P] [US4] (PR B · agente) Componentes en `src/features/outings/outing-expense-picker.test.tsx` y `src/features/expenses/edit-outing-field.test.tsx`: selección múltiple y error de selección obsoleta; campo de solo lectura con un plan cerrado; ninguna marca «Editado por» después de cambiar el plan. Cumple: US-4, escenario 2; FR-052.

**Checkpoint**: D-5 se asocia en una operación.

---

## Phase 7: User Story 5 - Cerrar, reabrir y consultar el histórico (Priority: P2)

**Goal**: cerrar bloquea el plan; reabrir lo libera. El dinero sigue editable. Mover a Pareja y su Deshacer siguen Q23, D2 y F125-5.

**Independent Test**: cerrar, comprobar el histórico, la salida de Anotar y de Editar, y el rechazo por API; reabrir, cambiar y volver a cerrar (D-6).

### Tests for User Story 5 — por capas ⚠️

- [ ] T039 [P] [US5] (PR A · agente) pgTAP del bloqueo en `supabase/tests/14_outings.test.sql` (ADR-015 V3), por llamada directa:
  - asociar, quitar, cambiar desde o hacia un plan cerrado, editar el plan y eliminarlo cerrado se rechazan;
  - editar el importe de un gasto del plan cerrado y anularlo **funcionan**, y el total lo refleja (D-6);
  - `close_outing` y `reopen_outing` con `p_expected_version`: idempotentes por estado, y `versionConflict` solo si hay que cambiar el estado;
  - los eventos `close` y `reopen`.

  Cumple: FR-042, FR-043; Q12, Q21, Q22; US-5, escenarios 1–6.
- [ ] T040 [P] [US5] (PR A · agente) pgTAP de Mover a Pareja en `supabase/tests/14c_outings_move.test.sql`, sección «casos»:
  - **los cuatro casos de research R7:** sin plan, compartido activo o cerrado, privado activo y privado cerrado. En el privado cerrado, la operación se rechaza **antes de anular nada**;
  - **D-9:** elegible, plan cerrado en la ventana y plan eliminado en la ventana, más la repetición con la misma clave, con `outing` y `outing_skipped` y el evento privado de R;
  - **F1–F7 de F125-5:** el inverso, el privado elegible, el compartido cambiado o quitado, el compartido cerrado, el compartido eliminado y la repetición. En cada uno, las cifras de los planes afectados son idénticas antes de mover y después de deshacer, y no queda rastro de R para Tomás;
  - **la excepción del plan cerrado:** un `insert` directo, rechazado como `authenticated`, como `juntia_writer` y desde otras funciones; las cadenas histórica y con `update`, sin camino; la relación no recíproca, el sucesor anulado, otro plan o un plan privado, rechazados por el trigger;
  - **`savepoint`:** Mover a Pareja y Deshacer dentro de un `savepoint` activo, liberado y abortado;
  - **regresión:** `public.reclassify_to_shared` y `public.undo_reclassify_to_shared` como `authenticated`, con la misma firma, errores e idempotencia, y `supabase/tests/11_shared_money.test.sql` sin cambios y en verde.

  Cumple: FR-015, FR-045; Q23; D2(a); F125-3, F125-5, F125-16, F125-18, F125-22.
- [ ] T041 [P] [US5] (PR A · agente) Concurrencia en `tests/integration/outings-races.test.ts`, con dos clientes:
  - cerrar frente a asociar, y eliminar frente a asociar;
  - reasignar A→B frente a B→A;
  - Mover a Pareja frente a cerrar el plan compartido (con el dueño nuevo de la función);
  - Deshacer frente a eliminar el plan privado;
  - Anotar con meta y plan frente a aprobar una solicitud de la misma meta;
  - editar el plan con una versión vieja;
  - **cadena concurrente:** la sesión 2 crea y confirma una cadena después de que empiece la sesión 1, y la sesión 1 no tiene ningún camino para etiquetarla en un plan cerrado.

  Cumple: research R9; F125-3, F125-6.
- [ ] T042 [P] [US5] (PR A · agente) Integración de compatibilidad de despliegue en `tests/integration/outings.test.ts`: con el adaptador de `src/lib/db/reclassify.ts` de `main` (antes de T012), Mover a Pareja y su Deshacer siguen funcionando contra las migraciones de A. Así A.1 puede aplicarse antes de A.2. Cumple: research R18; F125-11.

### Implementation for User Story 5

- [ ] T043 [US5] (PR A · agente) En `supabase/migrations/<ts>_outings.sql`: `close_outing(p_outing_id, p_expected_version)` y `reopen_outing(p_outing_id, p_expected_version)`, según `contracts/db-api.md` y research R10. Depende de: T039, T009. Cumple: FR-042.
- [ ] T044 [US5] (PR B · agente) Estado cerrado en la interfaz (06·9) en `src/features/outings/outing-detail.tsx` y `src/features/outings/outing-actions.tsx`:
  - las acciones «Cerrar plan» y «Reabrir», con la confirmación de cerrar de 06·8 sin mencionar la foto;
  - con el plan cerrado, la interfaz no ofrece asociar, quitar, editar ni eliminar, y explica «{plan} está cerrado. Reábrelo para cambiarlo»;
  - el histórico, del más reciente al más antiguo, con «Gastaron $X».

  Depende de: T043, T029. Cumple: FR-040, FR-043; Q12; 06·8 y 06·9.
- [ ] T045 [US5] (PR B · agente) Confirmación y avisos de Mover a Pareja y de su Deshacer en `src/features/expenses/reclassify-dialog.tsx` y `src/features/expenses/reclassify-move.tsx`:
  - con un plan privado cerrado: «{plan} está cerrado. Reábrelo para mover este gasto»;
  - con un plan privado activo, que el gasto saldrá del plan;
  - en el Deshacer, el aviso siempre verdadero de `contracts/ui.md`: «Gasto restaurado en Yo, en {plan}», «Gasto restaurado en Yo, sin plan. {plan} está cerrado» o «Gasto restaurado en Yo, sin plan».

  Depende de: T011, T012. Cumple: FR-015, FR-045; Q23; D2; F125-18.
- [ ] T046 [P] [US5] (PR B · agente) Componentes del bloqueo en la interfaz en `src/features/outings/outing-closed.test.tsx` y `src/features/expenses/reclassify-outing.test.tsx`: un plan cerrado no ofrece acciones de cambio; los mensajes de reabrir; el plan cerrado no aparece en Anotar ni en Editar; los tres avisos del Deshacer. Cumple: FR-082 (segunda capa del bloqueo); US-5, escenarios 2, 3, 7 y 8.

**Checkpoint**: D-6 y D-9 se cumplen; el bloqueo no se puede saltar por API.

---

## Phase 8: User Story 6 - Eliminar un plan sin perder gastos (Priority: P2)

**Goal**: eliminar quita el plan y sus etiquetas, deja los gastos intactos, no filtra privados y audita cada etiqueta privada para su dueña.

**Independent Test**: eliminar un plan con gastos; todos siguen activos, con el mismo importe, reparto, contexto, categoría, fecha y versión (SC-004).

### Tests for User Story 6 — por capas ⚠️

- [ ] T047 [P] [US6] (PR A · agente) pgTAP de eliminar en `supabase/tests/14_outings.test.sql`, con D-7 y las tablas reales (prueba definitiva de V1 y V5 después de T001):
  - `outing_delete_preview` cuenta 3 para Sara y 2 para Tomás, leído de las tablas;
  - eliminar como Sara y, sobre un plan igual, como Tomás: el evento `outing / delete` dice «2»; el evento `outing_tag / untag` del privado lleva `actor_user_id` = quien elimina y `visible_to_user_id` = Sara; la etiqueta se borra físicamente (recuento 0, leído como dueño);
  - `delete_outing` devuelve solo `{ deleted: id }`;
  - Sara, Tomás y Ana no leen `audit_events`;
  - los gastos siguen intactos;
  - eliminar un plan cerrado se rechaza.

  Cumple: FR-044; SC-004; Q14, Q21; ADR-015 V1 y V5; US-3, escenarios 3 y 4; US-6, escenarios 1 y 3; F125-4.
- [ ] T048 [P] [US6] (PR A · agente) Ensayo de borrado administrativo de cuentas en `tests/integration/account-deletion.test.ts`, según research R15 (F125-17, F125-19 y F125-23). **Positivo**:
  - una pareja con un plan compartido cerrado y uno activo, un privado de Sara en el compartido, un plan privado de cada uno y un evento con actor Tomás y `visible_to_user_id` = Sara;
  - después del borrado, cero filas del alcance en `outings`, `outing_transactions` y `audit_events` (por actor y por clasificación);
  - ningún evento con actor nulo;
  - los triggers reactivados;
  - la otra pareja intacta;
  - la verificación independiente de la fase 3 de `run.mjs` en verde.

  **Negativos:**
  - mismos recuentos con otros ids: `indeterminate`, sin borrar;
  - una referencia externa (actor externo o clasificación cruzada): `ACCOUNT_DELETION_CLOSURE` **antes de cualquier `delete`**;
  - un fallo intermedio: se revierte todo, con los mismos `del_ids`;
  - una fila de cada rama nueva de la fase 3 insertada después de la fase 1: la fase 3 se para con «quedan filas».

  Cumple: F125-17, F125-19, F125-23; ADR-015 «Consecuencias».

### Implementation for User Story 6

- [ ] T049 [US6] (PR A · agente) En `supabase/migrations/<ts>_outings.sql`: `delete_outing(p_outing_id, p_expected_version)`, solo `active`. Cuenta los compartidos por `private_owner_user_id` nulo para el evento, borra, y deja que la cascada y el trigger `outing_tags_cascade_audit` auditen. Según `contracts/db-api.md`. Depende de: T047, T007, T009. Cumple: FR-044; research R11.
- [ ] T050 [US6] (PR A · agente) Borrado administrativo en `scripts/account-deletion/scope.sql` y `scripts/account-deletion/delete-account.sql`, con los nueve pasos de research R15:
  1. `lock table` de `outings` y `outing_transactions`;
  2. `del_outings`, `del_outing_tags` y `del_audit_classified`;
  3. `del_entities` ampliada;
  4. el cierre en `$closure$`, con las referencias cruzadas y F87-1 ampliada a `visible_to_user_id`, **antes de los `delete`**;
  5. `del_ids` y `del_counts` ampliados (F87-10);
  6. suspensión y reactivación por nombre de `outing_tags_cascade_audit` y `outing_tags_closed_guard`;
  7. el orden de borrado (etiquetas → planes, antes de los gastos) y la auditoría por actor o clasificación;
  8. `$leftovers$` ampliado;
  9. una sola transacción.

  Depende de: T048, T049. Cumple: F125-17, F125-19.
- [ ] T051 [US6] (PR A · agente) Verificación independiente de la fase 3 en `scripts/account-deletion/run.mjs` (fase «verified»): las ramas `union all` de `outings` (`owner_user_id`, `created_by` y `updated_by`), `outing_transactions` (`tagged_by` y `private_owner_user_id`), `audit_events.visible_to_user_id` y, si el manifiesto trae `group_id`, `outings` de esa pareja. Depende de: T048, T050. Cumple: F125-23; research R15, punto 10.
- [ ] T052 [US6] (PR A · agente) Actualizar el contrato `specs/005-gate-mvp-1/contracts/account-deletion.md` con los pasos de T050 y T051. El de Storage no, porque está trasladado. Se mergea después de 005-T109, con el PR A. Depende de: T050, T051. Cumple: F125-17; ADR-015 «Consecuencias».
- [ ] T053 [US6] (PR B · agente) Confirmación de eliminar (06·8) en `src/features/outings/outing-actions.tsx`: «¿Eliminar {plan}? Los {n} gastos seguirán en Actividad, sin plan.», con `n` de `outing_delete_preview` y **sin** «La foto se borra». Con un plan cerrado, la acción no se ofrece y la interfaz dice «Reábrelo para eliminarlo». Depende de: T044, T049. Cumple: FR-044; Q14, Q21; 06·8.

**Checkpoint**: D-7 se cumple; el borrado de cuentas conoce Planes.

---

## Phase 9: Tarjeta del plan activo en Inicio (FR-040a; D1) — bloqueada por su comp

**Purpose**: la tarjeta de Inicio de D1(b). **No se implementa sin un comp aprobado** (Inicio a 390 y 1440, claro y oscuro). No bloquea ninguna otra fase.

- [ ] T054 (gestor) Pedir a Claude Design el comp de la tarjeta de Inicio, con las condiciones de D1(b): el plan de `pickSuggestedOuting` en el contexto de Inicio y, en Yo, un plan de la pareja con su total compartido. Registrarlo en `specs/006-planes/design-comps.md` en un PR documental. Cumple: FR-040a; D1(b).
- [ ] T055 (fundadores) Aprobar o pedir ajustes del comp de T054. Cumple: FR-040a; FR-072.
- [ ] T056 [US1] (PR B · agente, solo si T055 está aprobada antes del gate de B; si no, en un PR propio después) Tarjeta en `src/features/home/` con `pickSuggestedOuting` y su prueba de componentes en `src/features/home/outing-card.test.tsx`: sin plan elegible, no hay tarjeta; en Yo, solo el total compartido. Depende de: T055, T021. Cumple: FR-040a; D1(b); 27.5.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: exportación, restauración, accesibilidad, CI, despliegue con guardias, verificaciones humanas y cierre.

### PR A

- [ ] T057 [P] (PR A · agente) Exportación en `src/lib/db/export.ts`, según research R14:
  - en JSON, la colección `outings` con los planes visibles, **sin portada**, y `outing_id` en cada movimiento;
  - en CSV, la columna final `outing_name`.

  Pruebas en `tests/integration/export.test.ts`: un gasto privado ajeno no se exporta, ni su etiqueta. Cumple: Q19 (sin fotos); ADR-015 «Consecuencias»; research R14.
- [ ] T058 [P] (PR A · agente) Inventario de restauración: `supabase/tests/12_restore_schema.test.sql` y el inventario de tablas que usa `scripts/restore-drill.sh` incluyen `outings` y `outing_transactions`. Cumple: research R15.
- [ ] T059 (PR A · agente) Validación del quickstart, §1, contra `juntia-dev`: `npm run db:dev:reset`, `npm run test:db:dev`, `npm run test:integration:dev`, `npm run test:unit` y `npm run verify`, con un solo agente. Las salidas se resumen en la descripción del PR A (no son evidencia). Depende de: T001–T052, T057, T058. Cumple: [quickstart.md](quickstart.md) §1.
- [ ] T060 (PR A · agente) Descripción del PR A: objetivo, archivos, la salida de T001, las salidas de V1–V8 de ADR-015, la demostración de que las pruebas detectan el fallo (regla 1) y la medición del `db` frente a ~570 s. Cumple: `AGENTS.md` 15.
- [ ] T061 (gestor) Revisión adversarial del PR A con el PR en borrador y, tras el GO, marcarlo listo: una sola pasada del gate. Depende de: T060. Cumple: regla 3.
- [ ] T062 (gestor, con el «sí» de Alejandro) **Paso A.1, después de 005-T109:**
  - **guardia operativa de F125-20:** suspender el borrado administrativo de cuentas;
  - aplicar en producción las dos migraciones de A;
  - verificarlas con `supabase migration list` y una consulta de diagnóstico de las tablas, las vistas, las funciones, el rol (con las comprobaciones de catálogo de T010) y la firma intacta de `reclassify_to_shared`;
  - pegar la salida en el PR A.

  Depende de: T061; 005-T109. Cumple: research R18; F125-11, F125-20.
- [ ] T063 (gestor) **Paso A.2:** merge del PR A (despliegue automático), una prueba de la exportación en producción con la cuenta de un fundador y, para **levantar la guardia de F125-20**: el ensayo de borrado en verde en el gate (T061) y `closure.sql` ejecutado en solo lectura contra producción, sin ninguna parada. Depende de: T062. Cumple: research R15, R18; F125-20.

### PR B

- [ ] T064 (PR B · agente) Spec E2E **3, «Pareja 50/50 y liquidación»** (`tests/e2e/couple-settle.e2e.ts`): un paso que anota un gasto compartido eligiendo un plan y comprueba su total en `/actividad/planes/[id]`. **Ninguna spec E2E nueva.** Depende de: T024, T029. Cumple: Q20; FR-082.
- [ ] T065 [P] (PR B · agente) Accesibilidad:
  - un área nueva, `planes`, en `tests/a11y/route-registry.ts`, y el archivo `tests/a11y/outings.a11y.ts` con la lista y el detalle, en claro y en oscuro;
  - estados de FR-071 (vacío, carga, error, sin presupuesto, cerca, excedido, cerrado, 200 gastos, nombre de 60 caracteres, texto al 200 % y movimiento reducido);
  - 360, 390, 430, 1024 y 1440 sin scroll horizontal.

  Cumple: FR-071; SC-007.
- [ ] T066 [P] (PR B · agente) Copy de las pantallas en `src/lib/copy/es.ts`, según `contracts/ui.md`, «Reglas de copy», sin las palabras prohibidas de GLOSSARY §9 y sin copy de foto. Cumple: FR-070.
- [ ] T067 [P] (PR B · agente) Arnés de CLS: añadir `actividad-planes` y `actividad-planes-detalle` a `CLS_ROUTES` en `scripts/release-leg.mjs` y a sus rutas de prueba, sin lanzar el job. Cumple: SC-007; `contracts/ci.md`.
- [ ] T068 (PR B · agente) Validación del quickstart, §2, contra `juntia-dev` (`npm run verify` y `npm run e2e:dev` completo una vez antes del push final), con capturas a 390 y 1440 px, en claro y en oscuro, de 06·1–06·6, 06·8 y 06·9, **siempre con el fallback**, guardadas como PNG. Depende de: T022–T053, T064–T067. Cumple: [quickstart.md](quickstart.md) §2; FR-071, FR-072.
- [ ] T069 (fundadores) Aprobar, viendo las pantallas del PR B, las propuestas §15.9 de la tabla de `plan.md`: la navegación en Actividad, el selector de Anotar, el tipo visual y sus íconos, la etiqueta en la fila de Actividad y la fila mínima del selector. Depende de: T068. Cumple: FR-072; maestro §15.9.
- [ ] T070 (gestor) Revisión adversarial del PR B y, tras el GO y T069, marcarlo listo y, **después de A.2**, mergearlo (sin migraciones). Depende de: T063, T069. Cumple: research R18; regla 3.

### Cierre

- [ ] T071 (gestor) Lanzar a mano el job `release` solo con los tramos de CLS de las rutas nuevas (`release_legs`), una vez, después de T070; registrar CLS = 0 o el fallo. Depende de: T070. Cumple: SC-007; `contracts/ci.md`.
- [ ] T072 [P] (fundadores) SC-003: un fundador cronometra en su iPhone el gasto habitual sin plan (mediana < 10 s) y, con plan, como mucho un toque más. Solo se registran los tiempos. Depende de: T070. Cumple: SC-003; US-1, escenario 4.
- [ ] T073 [P] (fundadores) SC-006: cada fundador lee sin ayuda el total, el presupuesto y «Quién pagó» de un plan real, y dice si interpreta la diferencia como una deuda. Solo se registran las respuestas, sin cifras. Depende de: T070. Cumple: SC-006.
- [ ] T074 (agente, PR de cierre solo documental) `specs/006-planes/evidence.md`:
  - las `[V]` cerradas con su salida y su run (ADR-015 V1–V8);
  - T071–T073;
  - la corrección de una palabra en `spec.md`, «Key Entities»: `cover_photo_id` → `cover_id` (ya marcada como trasladada);
  - la tabla final de la trazabilidad del Anexo B.

  Solo `.md` y `.png`. Depende de: T071–T073. Cumple: plan, «Orden de ejecución», paso 6.
- [ ] T075 (agente) Auditar las tareas de test contra la matriz de capas de `docs/TESTING.md` §4 (ADR-012 §4) antes de pedir el gate de cada PR: retirar las redundantes y dejar constancia en la descripción del PR. Cumple: ADR-012 §4; Anexo A.

---

## Dependencies & Execution Order

### Orden por PR (el que manda)

1. **PR A**: T001 (parada si falla) → T002–T014 (fundacional) → las tareas `PR A` de las fases 3–8 (T015–T021, T026–T028, T031, T034–T035, T039–T043, T047–T052) → T057–T063.
2. **PR B**, apilado sobre A: las tareas `PR B` de las fases 3–8 (T022–T025, T029–T030, T032–T033, T036–T038, T044–T046, T053) → T064–T070. T056 solo si T055 llega a tiempo.
3. **Cierre:** T071–T075.

### Phase Dependencies

- **Fase 1 (T001):** sin dependencias; **bloquea todo el PR A**.
- **Fase 2:** depende de T001; bloquea todas las historias.
- **Fases 3–8:** dependen de la fase 2. En el PR A, las historias pueden avanzar en el orden que se quiera, salvo que **todas las funciones van en `supabase/migrations/<ts>_outings.sql` y se escriben en serie** (regla 8). Las tareas de pantallas dependen de los adaptadores (T012) y de la función de la que leen.
- **Fase 9:** depende de T055 (comp aprobado); independiente del resto.
- **Fase 10:** el PR A, de las fases 1–8 en su parte A; el PR B, de su parte B; el cierre, de los dos merges.

### User Story Dependencies

- **US1 (P1)**: tras la fase 2. Es el MVP: crear y anotar.
- **US2 (P1)**: tras la fase 2; su pantalla usa la lista de US1 para llegar al detalle.
- **US3 (P1)**: tras la fase 2; su pantalla vive dentro del detalle de US2.
- **US4 (P2)**: tras la fase 2; sus pantallas usan el detalle (US2) y Editar gasto.
- **US5 (P2)**: tras la fase 2 y T011; su pantalla, sobre el detalle (US2).
- **US6 (P2)**: tras la fase 2; su pantalla, sobre las acciones de US5 (T044).
- **US7 (P3)**: **trasladada** (P-1 d); sin tareas.

### Within Each User Story

- Prueba primero y en rojo, después la implementación (regla 1).
- La función SQL antes que el adaptador y la pantalla.
- El PR A entero antes que cualquier tarea del PR B.

### Parallel Opportunities

- En la fase 2: T002, T003 y T004 entre sí; T012, T013 y T014 entre sí.
- Las tareas de test `[P]` de cada historia entre sí (archivos distintos). Las que comparten `14_outings.test.sql` o `outings.test.ts` llevan `[P]` respecto a las de **otros** archivos, no entre ellas: se escriben por secciones, en serie, dentro del mismo archivo.
- En el PR B, las pruebas de componentes `[P]` entre sí.
- **Nunca en paralelo:** las tareas que tocan una misma migración, las que usan `juntia-dev` (T001, T059 y T068) y las del gestor que lanzan CI.

---

## Parallel Example: User Story 2

```bash
# Pruebas del PR A de US2, archivos distintos:
Task: "T026 Dominio de cifras en src/domain/outings/figures.test.ts"
Task: "T027 Integración de la matriz de Q24 en tests/integration/outings.test.ts"

# Después, en el PR B:
Task: "T030 Componentes del detalle en src/features/outings/outing-detail.test.tsx"
```

---

## Implementation Strategy

### MVP primero (User Story 1)

1. T001: la sonda. Si falla, parada.
2. La fase 2, fundacional.
3. La parte A de US1: crear y anotar con plan, con la invariancia de SC-001.
4. **Parar y validar**: T016 y T017 en verde contra `juntia-dev`.

### Entrega incremental

1. **PR A** completo (todas las historias en la base de datos y el dominio) → revisión → gate → **A.1 y A.2 después de 005-T109**, con la guardia de F125-20.
2. **PR B** completo (pantallas de US1–US6) → revisión → aprobación de las propuestas §15.9 viendo la pantalla → gate → merge.
3. La tarjeta de Inicio, cuando su comp esté aprobado.
4. El cierre documental.

### Estrategia con varias sesiones

Un solo agente implementa cada PR (A y luego B), en su worktree. No hay dos escritores sobre los mismos archivos (`AGENTS.md` 14b). El gestor coordina las revisiones, los gates y la producción.

---

## Anexo A — Auditoría de las tareas de test (ADR-012 §4)

| Criterio | Capa elegida | Tarea | Por qué no más abajo ni más arriba |
| --- | --- | --- | --- |
| Restricciones de columnas, RLS, permisos y rol | pgTAP | T003, T004, T010 | Solo la base de datos puede comprobar el catálogo y la RLS |
| Cascada y auditoría con roles reales | pgTAP | T001, T047 | La cascada y el trigger solo existen en la base de datos |
| Bloqueo del plan cerrado y su excepción | pgTAP + componentes | T039, T040, T046 | FR-082 pide las dos capas: la de la API y la de la interfaz |
| Privacidad con tres cuentas | pgTAP | T031 | Una prueba de componentes no detecta una fuga en una vista |
| Cifras del plan (`plan_paid`, `plan_share`, desglose, presupuesto) | dominio | T026 | Es aritmética pura |
| Matriz de Q24 e invariancia de métricas canónicas | integración | T017, T027 | Cruza las funciones de metas, Balance y DEC-G04 con la base de datos |
| Idempotencia del alta compuesta | integración | T016 | Necesita la respuesta perdida y la concurrencia reales |
| Concurrencia y orden de bloqueo | integración | T041 | Dos sesiones; pgTAP corre en una sola |
| Compatibilidad del adaptador al desplegar | integración | T042 | Contrato entre el código de `main` y la migración nueva |
| Borrado administrativo | integración | T048 | Ensayo del procedimiento real (`run.mjs`) |
| Selector, detalle, privados, bloqueo en la interfaz y avisos | componentes | T025, T030, T033, T038, T046 | Comportamiento de la interfaz sin navegador |
| Recorrido de anotar con plan | E2E (spec 3, un paso) | T064 | Q20: ninguna spec nueva; el paso confirma el cableado de punta a punta |
| Accesibilidad y responsive | a11y | T065 | Necesita el navegador |
| Tiempo real en iPhone y lectura sin ayuda | humana | T072, T073 | No se puede automatizar (SC-003, SC-006) |

No hay ningún contract test por endpoint. Ninguna prueba duplica en una capa superior lo que ya detecta una inferior. La única excepción, el bloqueo en dos capas, la pide FR-082.

## Anexo B — Trazabilidad

| Requisito | Tareas |
| --- | --- |
| FR-001–FR-005 | T003–T009, T013, T015, T019 |
| FR-010–FR-015 | T003, T007, T011, T016, T020, T034, T035, T040, T045 |
| FR-020–FR-022 | T008, T031, T032, T033 |
| FR-030–FR-035 | T008, T026–T030 (FR-035, siempre con el fallback) |
| FR-040–FR-045, FR-040a | T022, T039, T043, T044, T047, T049, T053, T054–T056 |
| FR-050–FR-053 | T018, T021, T024, T025, T036–T038 |
| FR-060–FR-063 | **trasladados** (P-1 d) |
| FR-070–FR-072 | T013, T023, T065, T066, T068, T069 |
| FR-080–FR-082 | T002, T026, T027, T031, T039–T041, T046, T064 |
| SC-001 · SC-002 · SC-003 · SC-004 · SC-006 · SC-007 | T017 · T031 · T072 · T047 · T073 · T065, T067, T071 |
| SC-005 | **trasladado** (P-1 d) |
| ADR-015 V1–V8 | T001, T047 (V1); T031 (V2, V6); T039, T040 (V3); T017 (V4); T047 (V5); T015 (V7); T027 (V8) |
| F125-1 · F125-3 · F125-4 · F125-5 · F125-8 · F125-11 · F125-15 · F125-17/19 · F125-18 · F125-20 · F125-22 · F125-23 | T016, T020 · T007, T010, T011, T040, T041 · T001, T007, T047 · T011, T040 · T026 · T042, T062 · T018 · T048, T050, T052 · T045 · T062, T063 · T010, T011, T040 · T048, T051 |
| D1 · D2 | T018, T021, T024, T054–T056 · T011, T040, T045 |

## Notes

- `[P]` = archivos distintos y sin dependencias dentro de su grupo; nunca dos escrituras en la misma migración a la vez.
- `[Story]` liga cada tarea a su historia para la trazabilidad. La entrega es por PR.
- Commit por tarea o por grupo lógico; el PR, en borrador hasta el GO de la revisión adversarial.
- Ninguna tarea lanza CI: lo hace el gestor (regla 3).
- Lo trasladado (US7, FR-060–FR-063, SC-005, 06·7 y el PR C) no tiene tareas aquí.
