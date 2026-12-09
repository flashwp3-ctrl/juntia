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

**Status**: **Aceptada con salvedades el 3 de diciembre de 2026** (fundadores: «Sí, aceptada con salvedades (Recomendado)»; [evidence.md](evidence.md)). Lo siguiente es Recurrentes (spec 007).

*Antecedente:* Draft — fase Tasks. No avanza a Implement sin el merge de su PR documental (ADR-012 §3.1). Por la decisión 31.7, con la precisión del PR #124, este PR **no espera a 005-T109**.

**Qué espera a 005-T109 y qué no** (decisión 31.7). Esperan los **merges de código** a `main` y las **migraciones de producción**. **No esperan** la implementación en ramas, la iteración contra `juntia-dev` ni las revisiones con el PR en borrador.

**Cómo se escribió.** Con `/speckit-tasks`, que invocó Alejandro (ADR-012 §1.4), sobre la plantilla `.specify/templates/overrides/tasks-template.md`.

**Los ID siguen el orden de ejecución efectivo** (ronda 2 de la revisión, F127-4). Cada prueba va antes de la implementación que la pone en verde, y las escrituras de cada migración van juntas, para poder ejecutarla completa.
- El **PR A** (base de datos, seguridad y dominio) no se organiza por historias, sino por capas: la sonda, las pruebas en rojo, la migración 1 completa, la migración 2 completa, el dominio, los adaptadores y los scripts, y la validación. Cada tarea lleva la etiqueta `[USn]` de la historia que sirve.
- El **PR B** (pantallas, apilado sobre A) sí va por historias, en orden de prioridad, con las pruebas de componentes antes que cada componente.
- El **PR C** de portadas está **trasladado** (P-1 d) y no tiene tareas.

**Quién**: cada tarea nombra a su responsable.

- **Agente**: la sesión que implementa el PR A o el PR B, a partir de este archivo mergeado.
- **Gestor**: la sesión que coordina. Marca los PR como listos (eso lanza el gate), lanza los runs a mano, aplica las migraciones de producción con el «sí» de Alejandro y registra la evidencia.
- **Fundadores**: «los dos», «un fundador» o «Alejandro», según la tarea.

**Las tareas no deciden y no amplían el alcance.** Si una no se puede cumplir sin decidir algo que no está en la spec, el plan o sus contratos, la implementación se detiene y lo reporta (`AGENTS.md` 17). Todo lo que trae «Trasladado (P-1 d)» queda fuera.

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre. **No** se genera un contract test por endpoint ni por interfaz: una
tarea de test que contradiga la matriz de capas está mal aunque la haya
generado la skill (ADR-012 §4). La auditoría está en el [Anexo A](#anexo-a--auditoría-de-las-tareas-de-test-adr-012-4).

**Specs E2E que añade este slice (obligatorio)**: **0** (Q20; FR-082; MVP-2 mantiene el tope de P0). El total sigue en **5**, de un tope de 4–6. La spec E2E **3, «Pareja 50/50 y liquidación»** (`tests/e2e/couple-settle.e2e.ts`), gana **un paso** en el PR B (T069).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable con las demás `[P]` **de su grupo**:
  - archivos distintos y sin dependencias entre ellas;
  - sin competir por `juntia-dev`, por el mismo checkout, servidor o puerto, ni por un run de CI.

  **Dos tareas que escriben en el mismo archivo nunca llevan `[P]` entre sí**, y una tarea que usa `juntia-dev`, compila, sirve la app o lanza CI tampoco.
- **[Story]**: historia de la spec (US1…US6). La US7 (foto de portada) está **trasladada**. Las tareas transversales no llevan etiqueta.
- Cada tarea empieza por **(PR A · agente)**, **(PR B · agente)**, **(gestor)** o **(fundadores)**, y termina con **Cumple**: los FR, SC, Q, decisiones o hallazgos que aplica, y con **Depende de** si no basta con el orden de los ID.

## Reglas que aplican a todas las tareas

1. **Prueba primero y en rojo** (`docs/TESTING.md` §4 y §6). Cada test copia como comentario el criterio literal que cubre, con su referencia. Las pruebas de comportamiento que ya existe (Mover a Pareja sin plan, exportación actual) pasan desde el principio; su capacidad de detectar el fallo se demuestra rompiendo el código a propósito en local, sin commitearlo, y se dice en la descripción del PR.
2. **Iterar contra `juntia-dev`, nunca contra el CI** (decisión 18): `npm run db:dev:reset`, `test:db:dev`, `test:integration:dev` y `e2e:dev`, con su guardia y un solo agente a la vez. **Su salida no es evidencia**: sirve para decidir si se sigue. La evidencia es el gate de CI sobre el HEAD final.
3. **Ningún agente de implementación lanza CI** (`AGENTS.md` 15a). El gestor sí: marca cada PR como listo, lo que lanza **una** pasada del gate, y lanza a mano los runs que este archivo nombra. Las correcciones de una revisión van en **un solo push**.
4. **Presupuestos que no se mueven** (`AGENTS.md` 13a): `e2e` y `a11y-session` < 660 s; ninguna prueba nueva lleva un job por encima de ~600 s. Si el `db` pasa de ~570 s, los archivos `14*` se reparten en un segundo shard sin quitar casos ([contracts/ci.md](contracts/ci.md)).
5. **Migraciones primero, después el merge del código que las usa** (research R18), y las dos cosas después de 005-T109.
6. **Privacidad y dinero:** ninguna tarea toca `gross_paid`, `transaction_allocations`, `net_owed`, Balance ni DEC-G04. Ninguna cifra compartida incluye un gasto privado (FR-021).
7. **Sin cifras reales:** las pruebas usan [contracts/dataset.md](contracts/dataset.md), con importes hipotéticos.
8. **Una migración se escribe en serie:** las tareas de la migración 1 (T021–T030) y la de la migración 2 (T031) no llevan `[P]` y van en el orden de sus ID.
9. **Sin permisos permanentes nuevos:** los `grant` temporales de una migración se revocan en esa misma migración (patrón de `20261105000300_money_functions.sql`, líneas 19 y 141).

## Condiciones de entrada (antes de T001)

No son tareas, sino lo que debe ser cierto para empezar. Las comprueba el gestor:
- este PR de Tasks está mergeado (ADR-012 §3.1);
- el PR A tiene rama y worktree propios, creados desde `main` después de ese merge (`AGENTS.md` 14b);
- existe `.env.test`, creado por un fundador (decisión 18);
- la documentación de Recurrentes (007) se reanuda con el merge de este PR, y no se implementa hasta que Planes esté aceptada (28.18).

---

## Phase 1: PR A · sonda bloqueante

**Purpose**: confirmar la `[V]` que decide cómo se construye la auditoría de la cascada (ADR-015 V1; research R11; fundadores, 30 nov 2026: «Sí, las dos»).

**⚠️ CRITICAL**: si T001 falla, **el PR A se para** y el plan vuelve a revisión. No se escribe ninguna otra tarea del PR A antes de su resultado local.

> **Constancia del bloque T001–T041 (fases 1 a 5), al cierre de T079 (3 dic 2026; F140-1):**
>
> - **Dónde están:** las tareas se entregaron en el PR A, #128 (merge `1a14a38`). Su descripción las ubica:
>   - «Objetivo»: T001–T044;
>   - «Archivos»: archivo por tarea, de T021 a T041;
>   - «Salida local de T001»;
>   - «Las pruebas detectan el fallo (regla 1)»: las pruebas, escritas en rojo en `0baf983`.
> - **Qué las acredita:** el gate completo, en verde, sobre el HEAD final `7a5146c` (run 46813178156; T045).
> - **Una desviación de ruta:** el dataset de T002 está en `src/domain/golden/outings-2026.ts`, con un reexport en la ruta de la tarea.

- [x] T001 (PR A · agente) Sonda de la **frontera real** en `supabase/tests/14_v1_cascade_probe.test.sql`, con tablas desechables equivalentes dentro de la transacción de pgTAP, que termina en `rollback` (research R11). Pasos:
  1. **Montaje, como dueño:**
     - un esquema desechable con `p` (el plan), `c` (la etiqueta, con `private_owner_user_id` y FK a `p` con `on delete cascade`) y `a` (la auditoría, con la misma forma que `audit_events`);
     - **la RLS de `p` como la de `outings`:** lectura para la integrante de la pareja y, para `juntia_writer`, las mismas políticas de **lectura y borrado** acotadas al ámbito que tendrá `outings`;
     - **la RLS de `c` como la de `outing_transactions`:** una fila privada solo la ve su dueña, y una compartida la ven las dos. `authenticated` tiene `select` sobre `c`, así que un rechazo viene de la **RLS** y no de la falta de permisos;
     - **la RLS de `a`:** sin lectura para `authenticated`, e inserción solo para `juntia_writer` con `actor_user_id = auth.uid()`;
     - una función interna `security definer` **propiedad de `juntia_writer`** que borra de `p`, y su envoltorio público `security invoker` con `execute` para `authenticated`;
     - el trigger `after delete` de `c`, `security definer` y **propiedad de `juntia_writer`**, que inserta en `a` con `OLD`, `auth.uid()` y `visible_to_user_id = OLD.private_owner_user_id` si `p` ya no existe;
     - los `grant create` temporales sobre el esquema desechable que exige el cambio de dueño (como en la regla 9), revocados antes de seguir.
  2. **Antes del borrado**, con `set local role authenticated` y `request.jwt.claims` con el `sub` de Tomás:
     - **control positivo:** Tomás **sí lee** una etiqueta compartida de `c` que puede ver;
     - Tomás **no lee** la etiqueta privada de Sara;
     - `has_table_privilege('authenticated', c, 'select')` es verdadero, lo que demuestra que el rechazo es de la RLS.
  3. **El borrado:** Tomás llama al **envoltorio público**, que llama a la función de `juntia_writer`, que borra el plan bajo las políticas de borrado de `p`. La cascada borra las etiquetas y el trigger audita.
  4. **Qué se afirma:**
     - la etiqueta ajena se borró físicamente: recuento 0, leído como dueño;
     - en `a` hay un evento con `OLD` completo, actor Tomás y `visible_to_user_id` = Sara, insertado **bajo la RLS** de `a`;
     - **negativo sin JWT:** sobre otro plan igual, se **limpian los claims** (`request.jwt.claims` vacío), se comprueba que `auth.uid()` es **nulo** **antes** de operar, y el borrado falla en el trigger sin dejar ningún evento.

  **Ejecución local:** `npm run test:db:dev` completo contra `juntia-dev` (el runner reinicia la base y corre todo `supabase/tests`; no admite filtro de archivo y no se cambia). Se identifica en la salida TAP el bloque de `14_v1_cascade_probe.test.sql`. Esa salida decide si se sigue y se pega en el PR A. **No es la evidencia definitiva**, que es el gate (T045, regla 2). **Si falla: parada.** Cumple: ADR-015 V1; research R11; F125-4, F127-1, F127-14, F127-20, F127-21.

**Checkpoint**: T001 en verde en local. Solo entonces empieza la fase 2.

---

## Phase 2: PR A · pruebas en rojo (bloquea las fases 3–5)

**Purpose**: todas las pruebas del PR A, antes del código que las pone en verde.

- [x] T002 [P] (PR A · agente) Dataset fijo en `tests/fixtures/outings/dataset.ts`: D-1 a D-10 de [contracts/dataset.md](contracts/dataset.md), con Sara (`join_order` 1), Tomás (2) y Ana (tercera cuenta), y los importes en pesos y en `bigint`. Cumple: FR-080; regla 7.
- [x] T003 [P] (PR A · agente) pgTAP de tablas y permisos en `supabase/tests/14a_outing_tables.test.sql`:
  - **`outings`:**
    - `owner_user_id` **XOR** `group_id`;
    - `name`: «`btrim(name) = name`, 1–60 caracteres; sin unicidad»;
    - `starts_on` y `ends_on`: «independientes; si las dos existen, `ends_on >= starts_on`»;
    - `budget_minor`: «`> 0` y `% 100 = 0` si existe; `null` ≠ 0»;
    - `outing_type` ∈ `trip | outing | event | other`;
    - `status` ∈ `active | closed`, por defecto `active`;
    - `version` ≥ 1;
    - **sin** `cover_id` (trasladado);
  - **`outing_transactions`:**
    - `transaction_id` es PK y FK; `outing_id` es FK `on delete cascade`;
    - `tagged_by` y `tagged_at` **no nulos**, también en una asociación compartida (que conserva el actor y la fecha);
    - **solo** `private_owner_user_id` es nulo en un gasto compartido, y no nulo en uno privado;
  - **permisos:** RLS activada; `revoke all` para `public`, `anon` y `authenticated`; sin políticas de escritura para `authenticated`; ningún `update` sobre `outing_transactions`, ni siquiera para el dueño, por trigger;
  - todas las FK a `auth.users`, **sin cascada**.

  Cumple: FR-001, FR-002, FR-010; data-model §1 y §2; F125-17, F127-2.
- [x] T004 (PR A · agente) pgTAP en `supabase/tests/14_outings.test.sql`, sección «auditoría»:
  - `entity_type` admite `outing`, `outing_tag` y `cover_photo` (reservado);
  - `action` admite `close`, `reopen`, `delete`, `tag` y `untag`;
  - existe `visible_to_user_id uuid null`, como FK sin cascada;
  - `idempotency_records.action` admite las acciones nuevas, incluidas las compuestas;
  - se conservan `audit_events_append_only` y `audit_events_no_truncate`, y `authenticated` sigue sin ninguna lectura.

  Cumple: FR-004, FR-005; ADR-015 §1.
- [x] T005 [US1] (PR A · agente) Mismo archivo, sección «crear y editar»:
  - `create_outing(p_idempotency_key, …)`: un plan privado lo crea su dueña; uno compartido exige una pareja activa (`coupleNotActive`);
  - las validaciones de T003;
  - `update_outing(p_idempotency_key, p_outing_id, p_expected_version, …)` exige `active` y la versión (`versionConflict`);
  - los eventos `outing / create` y `outing / update`, con el actor correcto y sin poder editarse ni borrarse (V7);
  - la misma clave no escribe dos veces.

  Cumple: US-1, escenario 1; FR-001–FR-004; ADR-015 V7.
- [x] T006 [US4] (PR A · agente) Mismo archivo, sección «etiquetas»:
  - **`tag_expenses(p_idempotency_key, p_outing_id, p_transaction_ids uuid[])`:**
    - de 1 a 200 ids, sin repetidos;
    - todo o nada, con `outingSelectionChanged` y los ids afectados (anulado, no visible, incompatible o en **otro** plan);
    - un gasto ya en **este** plan cuenta como hecho, sin escribir;
  - **compatibilidad de FR-012:** un compartido en un plan privado, rechazado también por llamada directa;
  - **`set_expense_outing(p_idempotency_key, p_transaction_id, p_outing_id)`:** quitar, y cambiar de A a B;
  - **sin efectos sobre el gasto:** etiquetar no sube `transactions.version` ni toca ninguna columna del gasto;
  - **etiqueta:** `tagged_by` y `tagged_at` rellenos y `private_owner_user_id` según el gasto;
  - **eventos:** con `visible_to_user_id` = la dueña para un privado;
  - **`tag_expense_internal` no es una vía alternativa** (F127-22): `authenticated` y `anon` no tienen `execute`, no hay envoltorio público, y llamada como `juntia_writer` sobre un plan cerrado se rechaza (solo el relevo dentro de las dos funciones de `juntia_outing_relay` puede insertar ahí).

  Cumple: FR-012–FR-014; Q15; US-4, escenarios 1–3.
- [x] T007 [US5] (PR A · agente) Mismo archivo, sección «bloqueo» (ADR-015 V3), por llamada directa:
  - asociar, quitar, cambiar desde o hacia un plan cerrado, editarlo y eliminarlo cerrado se rechazan;
  - editar el importe de un gasto del plan cerrado y anularlo **funcionan**, y el total lo refleja (D-6);
  - `close_outing(p_idempotency_key, p_outing_id, p_expected_version)` y `reopen_outing(…)` son idempotentes por estado, con `versionConflict` solo si hay que cambiar el estado;
  - los eventos `close` y `reopen`.

  Cumple: FR-042, FR-043; Q12, Q21, Q22; US-5, escenarios 1–6.
- [x] T008 [US6] (PR A · agente) Mismo archivo, sección «eliminar», con D-7 y las tablas reales: es la **prueba definitiva** de V1 y V5, también con parada si falla.
  - `outing_delete_preview` da 3 para Sara y 2 para Tomás, leído de las tablas;
  - eliminar con `delete_outing(p_idempotency_key, p_outing_id, p_expected_version)`, como Sara y, sobre un plan igual, como Tomás, en los dos casos como `authenticated` y por el envoltorio público:
    - `outing / delete` dice «2»;
    - el `outing_tag / untag` del privado lleva el actor real y `visible_to_user_id` = Sara;
    - la etiqueta se borra físicamente;
  - la función devuelve solo `{ deleted: id }`;
  - nadie lee `audit_events`;
  - los gastos siguen intactos;
  - un plan cerrado no se puede eliminar.

  Cumple: FR-044; SC-004; Q14, Q21; ADR-015 V1 y V5; US-3, escenarios 3 y 4; US-6.
- [x] T009 [P] [US3] (PR A · agente) pgTAP de privacidad en `supabase/tests/14b_outings_privacy.test.sql`, con Sara, Tomás y Ana, sobre **cada** vista y función de lectura, llamadas también sin filtros de cliente:
  - las ocho cifras compartidas son idénticas en las **cuatro lecturas**, y solo cambia `own_private_*` de Sara;
  - Tomás no ve ni recuento, ni `max(updated_at)`, ni id, ni error distinto;
  - `outings.version` y `updated_at` no cambian al etiquetar;
  - Ana no ve nada.

  Cumple: FR-020–FR-022; SC-002; ADR-015 V2 y V6; US-3, escenarios 1, 2 y 5.
- [x] T010 [US5] (PR A · agente) pgTAP en `supabase/tests/14c_outings_move.test.sql`, sección «rol» (F125-22, F127-3; research R6):
  - **atributos:** `juntia_outing_relay` tiene `rolcanlogin`, `rolbypassrls`, `rolsuper`, `rolcreatedb`, `rolcreaterole` y `rolreplication` en falso;
  - **membresías:** su única membresía es `juntia_writer`, con `inherit_option` verdadero y `admin_option` falso, y **no hay ninguna fila** de `pg_auth_members` con `roleid = juntia_outing_relay` (estado final);
  - **`set role`:** falla para `juntia_writer` y para `authenticated`;
  - **propietarios:** `proowner` de las dos funciones es `juntia_outing_relay`, y el rol no es dueño de ningún otro objeto (`pg_class`, `pg_proc` y `pg_namespace`);
  - **privilegios efectivos iguales a los de `juntia_writer`:** `has_table_privilege`, `has_column_privilege` (columna por columna, incluidos los `grant update(…)` de P0), `has_function_privilege` y `has_schema_privilege`, en cada objeto de `juntia_data`, `juntia_private` y `public`;
  - **ningún permiso temporal sobrevive:** ni `juntia_outing_relay` ni `juntia_writer` conservan `create` sobre `juntia_private`, y `postgres` no es miembro de `juntia_outing_relay`;
  - **las dos funciones:** `prosecdef` verdadero y `proconfig` con `search_path=''`;
  - **`execute` y aislamiento:** `execute` sobre las dos funciones solo para `authenticated` (por el envoltorio) y para quien ya lo tenía; `public` y `anon` sin él; los envoltorios `public.*` intactos.

  Cumple: F125-22, F127-3.
- [x] T011 [US5] (PR A · agente) Mismo archivo, sección «casos»:
  - **los cuatro casos de research R7.** Con un plan privado cerrado, rechazo **antes de anular nada**;
  - **D-9** (elegible, cerrado o eliminado en la ventana, y repetición), con `outing` y `outing_skipped`;
  - **F1–F7 de F125-5**, cada uno con los resultados **específicos** de [contracts/dataset.md](contracts/dataset.md), D-9:
    - en F1–F5, las cifras de los planes afectados, idénticas antes de mover y después de deshacer;
    - en **F6** (plan eliminado), no hay cifras del plan que comparar: se comprueba que R queda sin plan, con los dos campos nulos, que S está anulado con su etiqueta borrada por la cascada y que las cifras de los demás planes no cambian;
    - en F7, que la repetición no escribe;
  - **sin rastro para Tomás:** ni de R ni de su asociación privada, aunque sí ve la etiqueta compartida de S (F125-16);
  - **excepción del plan cerrado:** `insert` directo rechazado como `authenticated`, como `juntia_writer` y desde otras funciones; cadenas histórica y con `update`, sin camino; relación no recíproca, sucesor anulado, otro plan o un plan privado, rechazados por el trigger;
  - **`savepoint`:** activo, liberado y abortado;
  - **regresión:** `public.reclassify_to_shared` y `public.undo_reclassify_to_shared` como `authenticated`, con la misma firma, errores e idempotencia, y `supabase/tests/11_shared_money.test.sql` sin cambios.

  Cumple: FR-015, FR-045; Q23; D2(a); F125-3, F125-5, F125-16, F125-18, F125-22, F127-10.
- [x] T012 [US1] (PR A · agente) Integración en `tests/integration/outings.test.ts`, sección «Anotar con plan»: los **cinco casos** de research R8 en las tres variantes (privado, compartido y con meta):
  - repetición idéntica: un solo gasto y una sola etiqueta;
  - la misma clave con otro plan u otro importe: `idempotencyKeyReused`, sin escribir;
  - respuesta perdida después del commit: el resultado completo guardado;
  - la etiqueta falla después de crear el gasto: no queda ni el gasto ni ningún registro de idempotencia;
  - dos envíos concurrentes.

  Cumple: FR-013; research R8; F125-1.
- [x] T013 [US1] (PR A · agente) Mismo archivo, sección «invariancia»: con D-1, las cifras de Inicio, Balance, presupuestos, Análisis y DEC-G04 son idénticas con y sin etiquetas; `gross_paid`, `net_owed` y `transaction_allocations`, intactos. Cumple: SC-001; FR-011; ADR-015 V4.
- [x] T014 [US2] (PR A · agente) Mismo archivo, sección «Q24»: los nueve casos de D-3, con la **invariancia por etiqueta** y la **transición de financiación** en cada uno, y las sumas SQL de `outing_detail` iguales a las del dominio. Cumple: FR-033, FR-080; ADR-015 V8.
- [x] T015 [US5] (PR A · agente) Mismo archivo, sección «compatibilidad de despliegue»: con el adaptador de `src/lib/db/reclassify.ts` tal como está en `main`, Mover a Pareja y su Deshacer siguen funcionando contra las migraciones de A. Cumple: research R18; F125-11.
- [x] T016 [P] [US5] (PR A · agente) Concurrencia en `tests/integration/outings-races.test.ts`, con dos clientes:
  - cerrar frente a asociar, y eliminar frente a asociar;
  - reasignar A→B frente a B→A;
  - Mover a Pareja frente a cerrar el plan compartido;
  - Deshacer frente a eliminar el plan privado;
  - Anotar con meta y plan frente a aprobar una solicitud de la misma meta;
  - editar con una versión vieja;
  - **cadena concurrente:** creada y confirmada después de empezar la otra transacción, sin ningún camino a un plan cerrado.

  Cumple: research R9; F125-3, F125-6.
- [x] T017 [P] [US6] (PR A · agente) Ensayo de borrado administrativo en `tests/integration/account-deletion.test.ts` (research R15; F125-17, F125-19, F125-23).
  - **Positivo:**
    - una pareja con un plan compartido cerrado y uno activo, un privado de Sara en el compartido, un plan privado de cada uno y un evento con actor Tomás y `visible_to_user_id` = Sara;
    - después: cero filas del alcance en `outings`, `outing_transactions` y `audit_events` (por actor y por clasificación), ningún evento con actor nulo, los triggers reactivados y la otra pareja intacta;
    - la verificación independiente de la **fase 3** de `run.mjs`, en verde.
  - **Negativos** (F127-11, sin cambiar `run.mjs`):
    - **ids distintos antes de la fase 1:** entre el plan y la fase 1, un plan del alcance se cambia por otro con los mismos recuentos. `run.mjs` se para con «el alcance cambió desde el plan (identificadores distintos): se detiene antes de la fase 1», sin borrar;
    - **ids distintos al conciliar una fase 1 interrumpida:** con `phase1_started` guardado, el alcance tiene un identificador que no estaba en el plan. `run.mjs` pasa a `indeterminate` y se para;
    - **referencia externa** (actor externo o clasificación cruzada): `ACCOUNT_DELETION_CLOSURE` **antes de cualquier `delete`**;
    - **fallo intermedio:** se revierte todo, con los mismos `del_ids`;
    - **filas tardías:** una fila de cada rama nueva de la fase 3, insertada después de la fase 1, hace que la fase 3 se pare con «quedan filas».

  Cumple: F125-17, F125-19, F125-23, F127-11.
- [x] T018 [P] (PR A · agente) Exportación en `tests/integration/export.test.ts`, según research R14:
  - en JSON, la colección `outings` (sin portada) y ~~`outing_id`~~ `outing_ref` por movimiento, propio del archivo (opción (b) de los fundadores, 30 nov 2026; research R14);
  - en CSV, la columna final `outing_name`;
  - un gasto privado ajeno no se exporta, ni su etiqueta.

  Cumple: ADR-015 «Consecuencias»; research R14.
- [x] T019 [P] [US2] (PR A · agente) Dominio de cifras en `src/domain/outings/figures.test.ts`, todo en `bigint`:
  - D-1 (2.400.000; 38/33/17/8/4 %; `within` y «Quedan 600.000»; 1.280.000 frente a 1.230.000 y 1.120.000 frente a 1.170.000);
  - las variantes `near`, `over` («Se pasaron por 300.000») y `none`;
  - D-2;
  - D-4 (125.001 y 125.000);
  - los límites de research R4 (`MAX_COP_PESOS` con U = 0, U = A − 1 peso y U = A; asignaciones de 1 peso; 200 gastos máximos; asignación de 0);
  - las tres igualdades.

  Cumple: FR-030–FR-033, FR-080; Q24; research R4, R5; F125-8.
- [x] T020 [P] [US1] (PR A · agente) Dominio de la sugerencia en `src/domain/outings/suggest.test.ts`, con D-10:
  - solo planes activos y compatibles;
  - las fechas parciales;
  - el desempate `starts_on` → `created_at` → `id`, con los planes sin inicio detrás;
  - «hoy» en `America/Bogota` a las 23:59, 00:00 y 00:01 (04:59, 05:00 y 05:01 UTC).

  Cumple: FR-050, FR-040a; D1(b); research R19; F125-15.

**Checkpoint**: todas las pruebas de A existen y están en rojo, salvo las que cubren un comportamiento que ya existe (la regresión de T011 y la parte de T018 sobre la exportación actual), que pasan y no se fuerzan a fallar (regla 1).

---

## Phase 3: PR A · migración 1, `supabase/migrations/<ts>_outings.sql` (completa y en serie)

**Purpose**: todas las escrituras de la migración 1, juntas, para poder ejecutarla completa. Al final de la fase, T003–T009, T012–T014 y T018 quedan en verde.

- [x] T021 (PR A · agente) Tablas `juntia_data.outings` y `juntia_data.outing_transactions` exactamente como `data-model.md` §1 y §2, con las restricciones de T003. RLS de lectura: la dueña, o la integrante activa vía `juntia_private.is_group_member`; una etiqueta es visible solo si quien lee ve el gasto **y** el plan. Las mismas políticas para `juntia_writer`, con `insert`, `update` y `delete` acotados, y los `revoke` y `grant` de P0. Sin portadas. Cumple: FR-001–FR-003, FR-010; ADR-013; ADR-015 §1 y §2.
- [x] T022 (PR A · agente) Ampliar las restricciones de `audit_events` y de `idempotency_records.action` con el patrón de `20261107221547_budgets.sql`, líneas 52–56, y añadir `audit_events.visible_to_user_id` como FK sin cascada. Cumple: FR-004, FR-005; research R2.
- [x] T023 (PR A · agente) Los cuatro triggers de `outing_transactions` (data-model §2):
  1. **compatibilidad** (`before insert`): ADR-015 §3, `expense` activo, la misma moneda, la pareja `active`, y contraste de `private_owner_user_id`;
  2. **`outing_tags_closed_guard`** (`before insert or delete`): su única excepción es una inserción con `current_user = 'juntia_outing_relay'`, con la relación recíproca, el mismo plan compartido, el sucesor activo y la compatibilidad, **sin XID ni marcas de tiempo**;
  3. **sin `update`**: rechaza siempre;
  4. **`outing_tags_cascade_audit`** (`after delete`, `security definer` de `juntia_writer`): si el plan de `OLD` ya no existe y `OLD.private_owner_user_id` no es nulo, inserta el evento con `auth.uid()` y la dueña. **Falla sin `auth.uid()`**.

  Usa `grant create` temporal a `juntia_writer` sobre `juntia_private` para el cambio de dueño, y lo revoca al final de la migración (regla 9). Cumple: FR-012, FR-043, FR-005; research R6, R11; F125-3, F125-4, F125-17.
- [x] T024 (PR A · agente) Lecturas:
  - las vistas `security_invoker` `public.outings_list` (sin `cover_id`), `public.outing_expenses` y `public.expense_outings`;
  - las funciones `stable` y `security invoker` `public.outing_detail(p_outing_id)` (una sola sentencia), `public.outing_candidates(p_outing_id)` (solo gastos sin plan, con los de las fechas primero) y `public.outing_delete_preview(p_outing_id)`.

  Cada cifra compartida filtra con `t.group_id = o.group_id and t.status = 'active'`, y los privados propios salen de su propia rama. Las lecturas de T009 quedan disponibles; **T009 entero** necesita además las escrituras de etiquetas (T027) para el «antes y después» de etiquetar. Cumple: FR-020, FR-021, FR-030–FR-034, FR-040, FR-041; research R3, R11.
- [x] T025 (PR A · agente) Base de las escrituras:
  - los envoltorios `public.*` `security invoker` y las funciones `juntia_private.*` `security definer` **propiedad de `juntia_writer`**, con `begin_write` y `finish_write` y el orden de bloqueo de research R9;
  - la **función interna de etiquetar**, `juntia_private.tag_expense_internal(p_idempotency_key, p_transaction_id, p_outing_id)`, sin envoltorio público, que rellena `tagged_by`, `tagged_at` y `private_owner_user_id` y emite el evento. La usan las funciones de etiquetas, el alta compuesta (T030) y el Deshacer de D2 (T031). **Permisos** (F127-22): `revoke execute` de `public`, `anon` y `authenticated`, y `grant execute` solo a `juntia_writer`, que es el dueño de las funciones que la llaman (y lo hereda `juntia_outing_relay` para el Deshacer de D2). Comprueba el estado del plan y rechaza uno cerrado, así que **no es una vía alternativa** al relevo, que sigue **dentro de las dos funciones de `juntia_outing_relay`** (research R6);
  - los errores nuevos en la serie `JT` libre siguiente a las de metas.

  Cumple: FR-003; ADR-013; research R1, R8, R9, R10; F127-4.
- [x] T026 [US1] (PR A · agente) `create_outing` y `update_outing`, según `contracts/db-api.md`, con sus eventos. Pone T005 en verde. Cumple: FR-001–FR-004, FR-042.
- [x] T027 [US4] (PR A · agente) `tag_expenses` y `set_expense_outing`, sobre la función interna de T025, con el gasto `for share` y los planes por `id`. Pone T006 en verde. Cumple: FR-012–FR-014; research R9, R10.
- [x] T028 [US5] (PR A · agente) `close_outing` y `reopen_outing`, con `p_expected_version`. Pone en verde **T007 salvo** el caso «eliminar un plan cerrado», que necesita T029. Cumple: FR-042, FR-043; research R10.
- [x] T029 [US6] (PR A · agente) `delete_outing`, solo `active`: cuenta los compartidos (`private_owner_user_id` nulo), borra, y la cascada y `outing_tags_cascade_audit` auditan. Pone T008 en verde y completa T007. Cumple: FR-044; research R11.
- [x] T030 [US1] (PR A · agente) `create_transaction_in_outing`, `create_shared_expense_in_outing` y `create_expense_with_goal_in_outing`. Cada una:
  1. hace **primero** su `begin_write`, con un fingerprint de todos los parámetros, incluido `p_outing_id`;
  2. llama a la función de P0 **sin cambiar su firma**, con la clave `md5(clave‖':'‖acción‖':expense')::uuid`;
  3. etiqueta con la función interna de T025 y la clave `md5(clave‖':'‖acción‖':tag')::uuid`;
  4. termina con `finish_write` y el resultado completo.

  Pone T012 en verde. Cumple: FR-013; research R8; F125-1.

**Checkpoint parcial, por capacidad disponible** (F127-19): la migración 1 aplica completa en `juntia-dev` (`npm run db:dev:reset`), y quedan en verde **T003–T009, T012 y T013**. Siguen pendientes, porque dependen de algo posterior: T010, T011, T015 y T016 (migración 2, T031), T014 (dominio, T032), T017 (scripts, T037 y T038), T018 (exportación, T040), T019 (T032) y T020 (T033).

---

## Phase 4: PR A · migración 2, `supabase/migrations/<ts>_outings_move_to_pair.sql` (completa)

- [x] T031 [US5] (PR A · agente) La migración entera, en este orden:
  1. `create role juntia_outing_relay nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication`;
  2. `grant juntia_writer to juntia_outing_relay with inherit true`, sin `admin option`;
  3. **permisos temporales:** `grant create on schema juntia_private to juntia_writer, juntia_outing_relay` (los exige PostgreSQL para crear y transferir funciones en ese esquema) y `grant juntia_outing_relay to postgres`;
  4. `create or replace` de `juntia_private.reclassify_to_shared` y `juntia_private.undo_reclassify_to_shared`, con el cuerpo **copiado literal** de `20261106000400_shared_money_functions.sql`, líneas 186–254, más el paso de etiqueta de research R7:
     - el sucesor sale de su propio `insert … returning`;
     - un plan privado cerrado, `outingClosed` antes de anular nada;
     - `outing_dropped` con un privado activo;
     - en el Deshacer, la **asociación original** del privado anulado: con un privado elegible, por la función interna de T025; con un compartido, por el paso interno con el dueño nuevo. El resultado lleva `outing` y `outing_skipped`;
     - firmas, errores e idempotencia, sin cambios;
  5. `alter function … owner to juntia_outing_relay` de las dos funciones;
  6. **revocación en la misma migración:** `revoke juntia_outing_relay from postgres` y `revoke create on schema juntia_private from juntia_writer, juntia_outing_relay`;
  7. que se conserven el `execute` y los envoltorios de antes.

  Pone T010, T011, T015 y T016 en verde. Cumple: FR-015, FR-045; ADR-001; ADR-015 §5; research R6, R7; F125-3, F125-5, F125-18, F125-22, F127-3.

**Checkpoint parcial, por capacidad disponible** (F127-19): las dos migraciones aplican en `juntia-dev`, y se suman en verde **T010, T011, T015 y T016**. Siguen pendientes T014, T017, T018, T019 y T020, que se ponen en verde con T032, T037–T038, T040 y T033 en la fase 5.

---

## Phase 5: PR A · dominio, adaptadores, scripts y exportación

- [x] T032 [P] [US2] (PR A · agente) `src/domain/outings/figures.ts`:
  - `planFigures(detail)`: total, desglose con porcentaje entero y mayor residuo (desempate por `categories.sort_order`), presupuesto con `budgetState` y `displayedPercent`, líneas por meta, `plan_paid`, `plan_share` (mayor residuo sobre la proporción de las asignaciones originales, desempate por `join_order`) y diferencias;
  - `invariants`;
  - todo en `bigint`.

  Pone T019 y T014 en verde. Cumple: FR-030–FR-033; research R4, R5.
- [x] T033 [P] [US1] (PR A · agente) `pickSuggestedOuting(plans, context, today)` en `src/domain/outings/suggest.ts`: pura, con `today` como parámetro. **Sus consumidores** (T054 y T068) le pasan siempre `todayInBogota()` de `src/domain/transactions/index.ts` (research R19), nunca la fecha local del navegador ni la UTC (F127-25). Pone T020 en verde. Cumple: FR-050; D1(b); research R19.
- [x] T034 (PR A · agente) Adaptadores en `src/lib/db/outings.ts`, **después de** las funciones de T026–T031: lecturas, escrituras y `paginate.ts` para `outing_expenses`. En `src/lib/db/reclassify.ts`, los campos `outing`, `outing_dropped` y `outing_skipped`, opcionales. Depende de: T024–T031. Cumple: FR-003; research R18; F127-4.
- [x] T035 [P] (PR A · agente) Errores nuevos en `src/lib/copy/es.ts` (`outingClosed`, `outingIncompatible`, `outingSelectionChanged`, `outingNotFound`, `outingRelayDenied`, `invalidOutingName` e `invalidOutingDates`), sin las palabras de GLOSSARY §9. Cumple: FR-070.
- [x] T036 [P] (PR A · agente) Glosario en `docs/GLOSSARY.md`: «Plan» (`outings`, «Planes»), «etiqueta de plan», `plan_paid`, `plan_share` y «Diferencia en este plan», que no son `gross_paid` ni una deuda. Cumple: Q2; FR-033.
- [x] T037 (PR A · agente) Borrado administrativo en `scripts/account-deletion/scope.sql` y `scripts/account-deletion/delete-account.sql`, con los nueve pasos de research R15:
  1. `lock table` de las dos tablas;
  2. `del_outings`, `del_outing_tags` y `del_audit_classified`;
  3. `del_entities` ampliada;
  4. cierre en `$closure$` **antes de los `delete`**;
  5. `del_ids` y `del_counts` (F87-10);
  6. suspensión y reactivación por nombre de los dos triggers;
  7. el orden de borrado y la auditoría por actor o clasificación;
  8. `$leftovers$`;
  9. una sola transacción.

  Cumple: F125-17, F125-19.
- [x] T038 (PR A · agente) Fase 3 de `scripts/account-deletion/run.mjs`: las ramas `union all` de `outings` (`owner_user_id`, `created_by` y `updated_by`), de `outing_transactions` (`tagged_by` y `private_owner_user_id`), de `audit_events.visible_to_user_id` y, con `group_id`, de los `outings` de esa pareja. Junto con T037, pone T017 en verde. Cumple: F125-23; research R15, punto 10.
- [x] T039 (PR A · agente) Contrato `specs/005-gate-mvp-1/contracts/account-deletion.md` con los pasos de T037 y T038 (sin Storage, que está trasladado). Se mergea con el PR A, después de 005-T109. Cumple: F125-17.
- [x] T040 [P] (PR A · agente) Exportación en `src/lib/db/export.ts` (research R14). Pone T018 en verde. Cumple: research R14.
- [x] T041 [P] (PR A · agente) Restauración, **primero la prueba y después el inventario** (F127-26): se amplía `supabase/tests/12_restore_schema.test.sql` para exigir `outings` y `outing_transactions` (en rojo), **conservando todos sus controles actuales**, y después se añaden las dos tablas al inventario que usa `scripts/restore-drill.sh`, con lo que pasa a verde. Cumple: research R15.

---

## Phase 6: PR A · validación, gate y producción

> **Constancia del bloque T042–T044, al cierre de T079 (3 dic 2026; F140-1):**
>
> - **T042 y T044:** constan en la descripción del PR #128. T042 en la sección «T042 · Auditoría de capas»; T044 en sus secciones de objetivo, archivos, salida de T001, regla 1, medición del `db` y T042.
> - **T043, hecha por equivalencia ratificada.** La sección «Validación local contra `juntia-dev` (T043…)» del #128 registra:
>   - `test:db:dev` en verde;
>   - `test:unit` en verde;
>   - `e2e:dev` completo en verde;
>   - `test:integration:dev` completo con 194 pasadas y 10 fallidas: 9 de T014, corregidas después, y 1 intermitente de la 003. Después del arreglo solo se repitieron `outings` y `concurrency` (29/29);
>   - `verify` con 2 fallos del entorno local.
> - **Lo que no consta:** el «conjunto completo en verde» que exige la tarea (F127-19), es decir, una corrida completa de la integración en verde. El gate (run 46813178156) sí pasó entero. **Ratificación de los fundadores (3 dic 2026),** transmitida por el gestor: a la pregunta de si el gate completo de la CI sobre la versión final equivale a esa validación local, que no quedó toda en verde, respondieron literalmente «Ratificar equivalencia (Recomendado)». Con eso, el gate completo equivale a la validación local, sin repetirla.

- [x] T042 (PR A · agente) **Precondición del gate de A:** auditar las tareas de test de A contra la matriz de capas de `docs/TESTING.md` §4 (ADR-012 §4), retirar las redundantes y dejar constancia en la descripción del PR A. Cumple: ADR-012 §4; Anexo A; F127-8.
- [x] T043 (PR A · agente) Validación del quickstart, §1, contra `juntia-dev`: `npm run db:dev:reset`, `npm run test:db:dev`, `npm run test:integration:dev`, `npm run test:unit` y `npm run verify`, con un solo agente. **Aquí se exige el conjunto completo en verde**: T001–T020 sin ninguna pendiente (F127-19). Solo informa: la evidencia es el gate (regla 2). Depende de: T001–T041 (**solo tareas del PR A**). Cumple: [quickstart.md](quickstart.md) §1; F127-5.
- [x] T044 (PR A · agente) Descripción del PR A:
  - objetivo y archivos;
  - la salida **local** de T001;
  - la demostración de que las pruebas detectan el fallo (regla 1);
  - la medición local del `db` frente a ~570 s;
  - la constancia de T042.

  Cumple: `AGENTS.md` 15.
- [x] T045 (gestor) Revisión adversarial del PR A en borrador. Con el **GO sobre el HEAD final**, marcarlo listo: el **gate completo, sobre ese mismo HEAD**, es la evidencia definitiva de ADR-015 V1–V8 (T001, T003–T017). Si el gate falla, no hay A.1. Depende de: T042, T044. Cumple: regla 3; F127-6, F127-14.
  - **Estado: hecho por equivalencia aprobada, con desviación temporal registrada (2 dic 2026; comentario de A.1 en el PR A, #128).**
    - El GO definitivo de la revisión adversarial fue sobre `f69dbc5`; el gate completo, en verde, sobre el HEAD final `7a5146c` (run 46813178156). **Son SHA distintos:** el criterio pedía el GO sobre el HEAD final, y no se cumplió así.
    - Entre los dos solo entraron F128-17, la corrección menor pedida en ese GO, y `database.types.ts`, generado del artefacto del runner.
    - **La equivalencia técnica la acreditó GPT en la revisión del PR #134, después del despliegue:** revisó `f69dbc5..7a5146c` (F128-17 en `research.md`, solo comentarios en `20261130120000_outings.sql` y 71 líneas de `database.types.ts`). Esa acreditación posterior **no convierte el GO original en una aprobación previa sobre el HEAD final**.
    - Cierre: la ratificación de los fundadores del 2 dic 2026 (bloque literal en T074 y T075).
- [x] T046 (gestor, con el «sí» de Alejandro) **Paso A.1.** Solo empieza si todas estas precondiciones son ciertas a la vez:
  1. GO adversarial sobre el HEAD del PR A;
  2. gate completo **en verde** sobre ese mismo HEAD (T045);
  3. **005-T109 mergeado**;
  4. **copia cifrada previa** de producción y las guardias de 005 **FR-065**, con el «sí» de Alejandro **antes de cada paso de escritura**;
  5. la **guardia de F125-20 activa**: el borrado administrativo de cuentas suspendido **antes de la primera escritura en producción**.

  Entonces aplica en producción las dos migraciones de A y las **verifica**:
  - `supabase migration list`;
  - una consulta de diagnóstico de las tablas, las vistas, las funciones y el rol, con las comprobaciones de catálogo de T010;
  - la firma intacta de `reclassify_to_shared`.

  La salida se pega en el PR A. El merge no empieza sin esa verificación. Cumple: research R18; FR-065 (005); F125-11, F125-20, F127-6.
  - **Estado: ejecutado con excepción expresa, limitada a esas dos migraciones (2 dic 2026; comentario de A.1 en el PR A, #128).** Lo aplicó el gestor con el «sí, aplícalas» de Alejandro, desde `7a5146c`.
    - Precondiciones 1 y 2: con la desviación de T045 (el GO sobre `f69dbc5` y el gate sobre `7a5146c`, con la equivalencia acreditada después del despliegue). Precondición 3: 005-T109 mergeado (#133).
    - **Precondición 4, sin copia:** los fundadores decidieron el 2 dic 2026 «Sí, sin copia», por el caso válido de 002-T097 (decisión 31, F131-14): producción no tenía ningún dato real (2 cuentas y 7 gastos de prueba, sin metas ni presupuestos). **Ese literal autoriza solo esta excepción**, para las dos migraciones de Planes ya ejecutadas: `20261130120000_outings` y `20261130120100_outings_move_to_pair`.
    - **Las migraciones siguientes** se rigen por la regla general de los fundadores, la decisión 32.4 (PR #135), no por ese literal.
    - Cierre: la ratificación de los fundadores del 2 dic 2026 (bloque literal en T074 y T075).
    - Precondición 5: guardia de F125-20 activa desde antes de la primera escritura.
    - **Verificación:** `supabase migration list` con 15 de 15 coincidentes (de `20261105000100` a `20261130120100`); las tablas, las vistas, las funciones y los roles de Planes; la firma intacta de `reclassify_to_shared` y de `undo_reclassify_to_shared`.
    - Etiqueta `db-prod-2026-12-02`, sobre `7a5146c`.
- [x] T047 (gestor) **Paso A.2:** con A.1 verificado, merge del PR A (despliegue automático) y una prueba de la exportación en producción con la cuenta de un fundador. **La guardia de F125-20 se levanta** solo cuando se cumplen las dos cosas: el ensayo de borrado está en verde en el gate (T045) y `closure.sql` se ha ejecutado en solo lectura contra producción, sin ninguna parada. Depende de: T046. Cumple: research R15, R18; F125-20.
  - **Estado: hecho, con el alcance de la prueba de exportación precisado (2 dic 2026; comentarios de A.2 y de la exportación en el PR A, #128).**
    - Merge `1a14a38`, desplegado en producción con estado `success`.
    - **Exportación probada** en producción por un fundador con su cuenta. **Acredita solo la estructura:** la cuenta no tenía movimientos ni planes. El JSON lleva la colección `outings: []`, sin ids internos, y el CSV termina en `outing_name` (27.11).
    - **Guardia de F125-20 levantada:** el ensayo de borrado pasó en verde en el gate (run 46813178156) y `closure.sql` se corrió en solo lectura contra producción, dentro de `begin … rollback`, sin ninguna parada.

---

## Phase 7: PR B · base

> **Constancia del bloque T048–T066 y T069–T071 (fases 7 a 13 y 15), al cierre de T079 (3 dic 2026; F140-1):**
>
> - **Dónde están:** las tareas se entregaron en el PR B, #130 (merge `20c0511`). Su descripción las ubica, pantalla por pantalla, en la tabla «Qué entrega (T048–T073, sin T067/T068)»: tareas, comp y archivos.
> - **Qué las acredita:** la CI en verde sobre el HEAD final `a4b59fa` (run 46813703770; T075). Pasaron los jobs `app`, `db`, `e2e` (45 pruebas, con `couple-settle.e2e.ts` de T069) y `a11y-session` (131, con `outings.a11y.ts` de T070).

- [x] T048 (PR B · agente) Copy de las pantallas en `src/lib/copy/es.ts`, según `contracts/ui.md`, «Reglas de copy», sin las palabras de GLOSSARY §9 y sin copy de foto. Va antes de los componentes que lo usan. **El PR B empieza en borrador, apilado sobre el HEAD del PR A con GO** (T045; plan, «Orden de ejecución», paso 3): no espera a A.2. Su **merge**, en cambio, sí depende de A.2 (T047, en T075; F127-23). Cumple: FR-070.

---

## Phase 8: User Story 1 - Crear un plan y anotar en él (Priority: P1) 🎯 MVP · PR B

**Goal**: la lista, crear y editar, y anotar con plan desde Anotar.

**Independent Test**: crear un plan y anotar un gasto compartido con él; aparece en el detalle y en Actividad, y ninguna cifra cambia (SC-001, ya probado en A por T013).

### Tests for User Story 1 — por capas ⚠️

- [x] T049 [P] [US1] (PR B · agente) Componentes de la lista en `src/features/outings/outings-list.test.tsx`:
  - activos primero y después «Histórico»;
  - en Yo, los personales y, aparte, «De la pareja», sin un total común, y cada plan de la pareja con su total compartido (27.5);
  - en Nosotros, solo los de la pareja;
  - siempre con el fallback.

  Cumple: FR-040, FR-041.
- [x] T050 [P] [US1] (PR B · agente) Componentes del selector en `src/features/outings/outing-picker.test.tsx`:
  - la sugerencia nunca queda seleccionada, y guardar sin tocarla deja el gasto sin plan;
  - un plan cerrado nunca aparece;
  - el aviso al cambiar de contexto;
  - «Guardar sin plan» después de un `outingClosed`.

  Cumple: US-1, escenario 2; FR-050, FR-051.
- [x] T051 [P] [US1] (PR B · agente) Componentes del formulario en `src/features/outings/outing-form-sheet.test.tsx`: el error de fechas, el presupuesto opcional, el conflicto de versión y la ausencia de campo de foto. Cumple: FR-001, FR-071.

### Implementation for User Story 1

- [x] T052 [US1] (PR B · agente) La ruta `src/app/(app)/actividad/planes/page.tsx`, el segmentado «Movimientos · Planes» en `src/features/activity/activity-screen.tsx` y la lista (06·1) en `src/features/outings/outings-list.tsx`, con `OutingCard` siempre con el fallback (tinte, inicial en serif e ícono por `outing_type`; propuesta §15.9 que se aprueba viendo la pantalla) y, a 1440, la rejilla editorial. Pone T049 en verde. Cumple: FR-040, FR-041; Q3; 06·1 y 06·6.
- [x] T053 [US1] (PR B · agente) Crear y editar (06·2), sin foto, en `src/features/outings/outing-form-sheet.tsx`: `BottomSheet` en móvil y `Modal` de 520 px en escritorio. Pone T051 en verde. Cumple: FR-001, FR-071; 06·2.
- [x] T054 [US1] (PR B · agente) Selector (06·5) en `src/features/outings/outing-picker.tsx`, dentro de `src/features/expenses/annotate-sheet.tsx`:
  - una fila opcional y cerrada bajo la rejilla de 4 × 3, con alto fijo;
  - la sugerencia de `pickSuggestedOuting(…, todayInBogota())`, sin preseleccionar, nunca con la fecha local del navegador ni la UTC (research R19; F127-25);
  - «Crear plan» al final;
  - sin plan, las funciones de P0; con plan, las compuestas de T030;
  - «Guardar sin plan» después de un fallo;
  - la lista se carga con los datos de la hoja.

  Pone T050 en verde. Cumple: FR-050, FR-051; Q18; research R8.

**Checkpoint**: crear y anotar funcionan en la interfaz.

---

## Phase 9: User Story 2 - Ver el detalle de un plan (Priority: P1) · PR B

**Goal**: el detalle con las cifras del dominio.

**Independent Test**: con D-1, D-2 y D-4, la pantalla muestra exactamente las cifras de `planFigures` (probadas en A por T019 y T014).

- [x] T055 [P] [US2] (PR B · agente) Componentes del detalle en `src/features/outings/outing-detail.test.tsx`:
  - sin presupuesto, no hay barra, ni restante, ni exceso, ni «$0»;
  - excedido, con texto y forma;
  - «Quién pagó» no aparece en un plan privado;
  - ninguna cadena contiene «debe» ni «Total gastado»;
  - «Ver todas» con más de seis categorías.

  Cumple: US-2, escenarios 1–4; FR-031, FR-033; DEC-R17.
- [x] T056 [US2] (PR B · agente) Detalle en `src/app/(app)/actividad/planes/[id]/page.tsx` y `src/features/outings/outing-detail.tsx` (06·3 y 06·3h):
  - el héroe con el fallback;
  - `OutingBudget`;
  - `OutingCategories`;
  - `OutingPayers`, solo en compartidos, con la línea de meta y «Ver el balance de la pareja»;
  - la lista paginada con `ExpenseRow`;
  - a 1440, la columna fija a la izquierda.

  Pone T055 en verde. Cumple: FR-030–FR-035; Q7–Q11, Q24.

---

## Phase 10: User Story 3 - Un gasto privado en un plan compartido (Priority: P1) · PR B

**Goal**: la línea aparte de privados propios.

**Independent Test**: la dueña ve la línea; la otra persona no ve rastro (probado en A por T009).

- [x] T057 [P] [US3] (PR B · agente) Componentes en `src/features/outings/own-private-line.test.tsx`: la línea aparece para la dueña con el texto completo; para la otra persona no existe ni con cero; el total compartido es el mismo en las dos vistas. Cumple: US-3, escenarios 1 y 2.
- [x] T058 [US3] (PR B · agente) `OwnPrivateLine` en `src/features/outings/own-private-line.tsx`: «Tus gastos privados en este plan · ${x} · Solo tú lo ves», aparte y sin sumarse a nada, solo si `own_private_count > 0`. Pone T057 en verde. Cumple: FR-021; Q6.

---

## Phase 11: User Story 4 - Asociar después gastos ya anotados (Priority: P2) · PR B

**Goal**: «Añadir gastos», el campo «Plan» de Editar gasto y la etiqueta en Actividad.

**Independent Test**: D-5 se asocia en una operación desde la interfaz (la idempotencia está probada en A por T006).

- [x] T059 [P] [US4] (PR B · agente) Componentes en `src/features/outings/outing-expense-picker.test.tsx` y `src/features/expenses/edit-outing-field.test.tsx`:
  - la selección múltiple y el error de selección obsoleta;
  - el campo de solo lectura con un plan cerrado;
  - ninguna marca «Editado por» después de cambiar el plan;
  - la etiqueta en la fila de Actividad sin cambiar su altura a 390.

  Cumple: US-4, escenario 2; FR-052, FR-053.
- [x] T060 [US4] (PR B · agente) «Añadir gastos» (06·4) en `src/features/outings/outing-expense-picker.tsx`: la lista de `outing_candidates`, el buscador, «Añadir N gastos» y el error «Uno de los gastos cambió. Revisa la selección». Cumple: FR-014; 06·4.
- [x] T061 [US4] (PR B · agente) Campo «Plan» en las hojas de Editar gasto de `src/features/expenses/`, con `set_expense_outing`: solo planes activos, y solo lectura con un plan cerrado. Además, la etiqueta del plan en `src/features/activity/activity-view.tsx` (propuesta §15.9, FR-053). Junto con T060, pone T059 en verde. Cumple: FR-052, FR-053.

---

## Phase 12: User Story 5 - Cerrar, reabrir y consultar el histórico (Priority: P2) · PR B

**Goal**: el estado cerrado en la interfaz y los avisos de Mover a Pareja y su Deshacer.

**Independent Test**: un plan cerrado no ofrece cambios y lo explica; los tres avisos del Deshacer son verdaderos (el bloqueo por API está probado en A por T007 y T011).

- [x] T062 [P] [US5] (PR B · agente) Componentes en `src/features/outings/outing-closed.test.tsx` y `src/features/expenses/reclassify-outing.test.tsx`:
  - un plan cerrado no ofrece acciones de cambio;
  - los mensajes de reabrir;
  - el plan cerrado no aparece en Anotar ni en Editar;
  - los tres avisos del Deshacer de `contracts/ui.md`.

  Cumple: FR-082 (segunda capa del bloqueo); US-5, escenarios 2, 3, 7 y 8.
- [x] T063 [US5] (PR B · agente) Estado cerrado (06·9) en `src/features/outings/outing-detail.tsx` y `src/features/outings/outing-actions.tsx`:
  - «Cerrar plan» y «Reabrir», con la confirmación de 06·8 sin la foto;
  - «{plan} está cerrado. Reábrelo para cambiarlo»;
  - el histórico, con «Gastaron $X».

  Cumple: FR-040, FR-043; Q12.
- [x] T064 [US5] (PR B · agente) Confirmación y avisos en `src/features/expenses/reclassify-dialog.tsx` y `src/features/expenses/reclassify-move.tsx`:
  - con un plan privado cerrado: «{plan} está cerrado. Reábrelo para mover este gasto»;
  - con un plan privado activo, que el gasto sale del plan;
  - en el Deshacer, «Gasto restaurado en Yo, en {plan}», «Gasto restaurado en Yo, sin plan. {plan} está cerrado» o «Gasto restaurado en Yo, sin plan».

  Junto con T063, pone T062 en verde. Cumple: FR-015, FR-045; Q23; D2; F125-18.

---

## Phase 13: User Story 6 - Eliminar un plan sin perder gastos (Priority: P2) · PR B

**Goal**: la confirmación de eliminar.

**Independent Test**: la confirmación cuenta los gastos de quien elimina; con un plan cerrado no se ofrece (la semántica está probada en A por T008).

- [x] T065 [P] [US6] (PR B · agente) Componentes en `src/features/outings/outing-delete.test.tsx`: el número viene de `outing_delete_preview`; no aparece «La foto se borra»; con un plan cerrado, la acción no se ofrece y se lee «Reábrelo para eliminarlo». Cumple: FR-044; Q14, Q21.
- [x] T066 [US6] (PR B · agente) Confirmación de eliminar (06·8) en `src/features/outings/outing-actions.tsx`: «¿Eliminar {plan}? Los {n} gastos seguirán en Actividad, sin plan.». Pone T065 en verde. Cumple: FR-044; 06·8.

---

## Phase 14: Tarjeta del plan activo en Inicio (FR-040a; D1) — comp 12 aprobado el 2 dic 2026 (hasta entonces, bloqueada por su comp)

**Purpose**: la tarjeta de D1(b). **No se implementa sin un comp aprobado** (Inicio a 390 y 1440, claro y oscuro). No bloquea el merge del resto del PR B.

**Si la tarjeta no entra en el PR B** por falta de comp, **FR-040a queda pendiente**, y la spec no se declara aceptada del todo hasta implementarla o hasta un traslado autorizado expresamente por los fundadores (F127-12).

> **Nota de cierre (T079, 3 dic 2026; F138-1):** este párrafo ya no aplica. La tarjeta se implementó en T068, en el PR #137 (merge `1122895`), y FR-040a está implementada ([evidence.md](evidence.md), §3).

- [x] T067 (gestor) Pedir el comp a Claude Design, con las condiciones de D1(b): el plan de `pickSuggestedOuting` en el contexto de Inicio y, en Yo, un plan de la pareja con su total compartido. Registrarlo en `specs/006-planes/design-comps.md` en un PR documental. Cumple: FR-040a; D1(b). **Hecho:** comp «Juntia DS v1 - 12 Planes en Inicio», aprobado el 2 de diciembre de 2026 y registrado en `design-comps.md` (spec, «Session 2026-12-02»).
- [x] T068 [US1] (PR B · agente; si el comp T067 no está aprobado por los fundadores antes del gate de B, en un PR propio después) Primero, la prueba de componentes en rojo en `src/features/home/outing-card.test.tsx` (sin plan elegible, no hay tarjeta; en Yo, solo el total compartido). Después, la tarjeta en `src/features/home/`, con `pickSuggestedOuting(…, todayInBogota())` (research R19; F127-25). Depende de: la aprobación del comp por los fundadores (FR-072), T033. Cumple: FR-040a; D1(b); 27.5; F127-12.
  - **Comp aprobado** el 2 dic 2026 (12; `design-comps.md`). Solo se adopta la tarjeta.
  - `pickSuggestedOuting` recibe la elegibilidad por contexto (en Inicio · Yo, también los planes de la pareja, D3) sin una segunda lógica de fechas, y Anotar sigue igual.
  - La variante de pantallas bajas (menos de 740 px de alto útil) se prueba con un viewport de 390×667, además de 390×844 y 1440, en claro y en oscuro. **Adenda del 9 dic 2026 (PR #165):** el umbral es ahora **810 px** (`max-height: 809px`), aprobado por Alejandro (literal: «810 px (Recomendado)», que sustituye a «Sí, 784 px (Recomendado)»); `home-plan.a11y.ts` comprueba 390×810 y 390×809 ([evidence.md](evidence.md) §6; maestro, 27.17). El texto de 740 px se conserva como estaba al cerrar T068. Las demás `[V]` del comp siguen pendientes, con la clasificación de `design-comps.md` («Comp 12»). **Al cerrar T068 (F138-1):** las `[V]` (I) quedaron cerradas. Siguen pendientes las (D), en los niveles B y C ([evidence.md](evidence.md), §4).
  - **Pruebas que acreditan D3** (dataset D-10b en [contracts/dataset.md](contracts/dataset.md)):
    - en Inicio · Yo, un plan personal propio y uno de la pareja elegibles compiten, y gana el del desempate común (el de `starts_on` más reciente);
    - nunca sale un plan personal ajeno, ni en Yo ni en Nosotros;
    - Inicio · Nosotros, solo los de la pareja;
    - regresión: Anotar · Yo, solo los personales (con los mismos planes, Anotar sugiere el personal);
    - **D-10c** (F136-7): con el plan de la pareja como ganador para los dos, Sara y Tomás ven, en Yo y en Nosotros, la misma tarjeta, con «Gastaron $2.400.000», un consumo del 80 % y «Quedan $600.000». La respuesta de Inicio de cada uno (HTML y carga RSC) no trae el plan personal ni el gasto privado del otro, ni de Sara a Tomás ni de Tomás a Sara. Se prueba con las dos sesiones contra `juntia-dev`.
  - **Criterio de privacidad** (Q6, Q9 y 27.5): con los $150.000 privados de Sara asociados al plan de la pareja, quedan fuera de la tarjeta en Yo y en Nosotros, del consumo del presupuesto, del porcentaje y de lo que queda del plan («Quedan»). Las dos tarjetas muestran el mismo total compartido.
  - **D4 (spec, «Session 2026-12-02»):** la continuidad `plan-photo-{id}` hasta el héroe del detalle, desde la tarjeta de Inicio y desde la de la lista (06·1), con `spring.card`; con movimiento reducido, un fundido de 120 ms; sin cambio de layout, con INP y CLS medidos en Inicio, la lista y el detalle.
  - **D6:** la lista de movimientos y su esqueleto pasan a `actividad/(movimientos)/`, sin cambiar las URL. Hay que comprobar que `/actividad`, `/actividad/[id]`, `/actividad/planes` y `/actividad/planes/[id]` no pierden ni duplican sus estados de carga ni de error, y que el CLS y el INP no empeoran. Pruebas: Inicio → detalle anima, también con movimiento reducido. Si la espera al servidor empeora claramente el tiempo hasta ver el detalle, se avisa al gestor antes del push. **Ampliada** («Sí, ampliar D6 (Recomendado)»): Inicio y su esqueleto pasan también a `(app)/(inicio)/`. Pruebas: recargar Inicio sigue mostrando su esqueleto; las rutas con esqueleto propio no cambian. Se verifica la meta que crece desde la pila de Inicio y se reporta el resultado, sin darlo por hecho.
  - **D7 (limitación aceptada):** con el «atrás» del navegador o con el gesto, la vuelta no anima. «Volver la devuelve a su sitio» se prueba con el «Volver» de la app, y el «atrás» del navegador, sin salto ni cambio de layout.
  - **D9 («Atrás instantáneo (Recomendado)»; limitación aceptada, junto a D7):** desde la tarjeta de Inicio, «Volver» es el atrás del historial, con el origen recordado como `rememberOrigin` de goal-journey; sin origen, el respaldo `?desde=inicio` validado contra una lista cerrada. Pruebas:
    - tarjeta → detalle → «Volver» da Inicio con el mismo scroll y sin esqueleto, sin historial duplicado ni salida del sitio;
    - un enlace directo al detalle → «Volver» da la lista;
    - `?desde=inicio` sin origen recordado da Inicio;
    - un valor inválido da la lista.
  - **D5:** sin movimientos del mes y con un plan en curso, la tarjeta antes del estado vacío, con pruebas en Yo y en Nosotros.
  - **Gate propio antes del merge** (T073 cubría la tarjeta solo si entraba en el PR B, cuyo gate ya pasó):
    1. evidencia visual de las pantallas implementadas, a 390×844, 390×667 y 1440, en claro y en oscuro, comparada con el comp 12;
    2. revisión adversarial de GPT con GO sobre el HEAD final;
    3. **aprobación de los fundadores de las pantallas implementadas antes del merge**, no después (lección de T074);

       > **Aprobación de las pantallas implementadas (3 dic 2026, transmitida por el gestor, antes del merge).** A la pregunta «¿Aprueban las pantallas implementadas de la tarjeta (las 12 capturas)?», sobre las 12 capturas de `t068-capturas/` (HEAD `5ca801b`; sin cambio visible al 100 % hasta `fc10a29`), la respuesta literal:
       >
       > > Sí, aprobadas

    4. CI en verde sobre ese HEAD final.
  - **Condiciones de cierre de T068** (F136-9), además del gate:
    - **Las `[V]` de implementación, clase (I), del comp 12** (`design-comps.md`, «Comp 12») están cerradas con su evidencia: pruebas o capturas sobre `juntia-dev`, con datos de prueba. Las de clase (D) y (U) siguen con su destino y no bloquean.
    - **Rendimiento de D4**, medido en Inicio, en la lista y en el detalle, con los umbrales que ya existen:
      - CLS = 0 en las cargas con esqueleto: maestro §15.7 y SC-007 de esta spec, con la excepción 26.1 solo para su residuo de fuentes;
      - INP ≤ 200 ms: DEC-V04 (maestro §6, «Core Web Vitals»); §15.7 lo fija en < 200 ms para abrir Anotar y guardar, y aquí se aplica al toque que navega desde las dos tarjetas.
    - Es medición de laboratorio en la rama, y se reporta así, no como p75 medido (maestro §6). No sustituye ni repite los tramos de CLS de T071 y T076.
    - Los resultados van a la descripción del PR de T068 y a `evidence.md` en T079.
  - **Cerrada el 3 dic 2026**, con el gate cumplido:
    1. evidencia visual: las 12 capturas a 390×844, 390×667 y 1440, en claro y en oscuro, comparadas con el comp 12 (HEAD `5ca801b`; sin cambio visible al 100 % hasta `15b550f`);
    2. **GO definitivo de GPT** en la ronda 3 de la revisión adversarial, sobre `15b550f` (F137-1 a F137-9 cerrados; el GO se transmitió en el chat, no como comentario en GitHub);
    3. la aprobación de los fundadores de las pantallas implementadas, antes del merge (bloque literal del punto 3, arriba);
    4. CI en verde sobre ese HEAD: run 47045254704, «Frontend foundation», success.

    Merge del PR #137: `1122895` (`11228951c839ab8ba4bb5a61906dddd835d25094`). Las condiciones de cierre (F136-9) tienen su evidencia en T079.

---

## Phase 15: PR B · transversal, gate y merge

- [x] T069 (PR B · agente) Spec E2E **3** (`tests/e2e/couple-settle.e2e.ts`): un paso que anota un gasto compartido con un plan y comprueba su total en `/actividad/planes/[id]`. **Ninguna spec E2E nueva.** Depende de: T054, T056. Cumple: Q20; FR-082.
- [x] T070 [P] (PR B · agente) Accesibilidad:
  - el área `planes` en `tests/a11y/route-registry.ts`, y `tests/a11y/outings.a11y.ts` con la lista y el detalle en claro y en oscuro;
  - los estados de FR-071;
  - 360, 390, 430, 1024 y 1440 sin scroll horizontal.

  Cumple: FR-071; SC-007.
  - **Resultado (F140-4):** la parte de SC-007 sin scroll horizontal a 360, 390, 430, 1024 y 1440 la comprueba `noHorizontalScroll`, en `tests/a11y/outings.a11y.ts:14-23`, sobre la lista, el detalle y sus estados, en claro y en oscuro. Pasó en el job `a11y-session` del run 46813703770 sobre `a4b59fa` (131 pasaron), el gate de T075.
- [x] T071 [P] (PR B · agente) Arnés de CLS: `actividad-planes` y `actividad-planes-detalle` en `CLS_ROUTES` de `scripts/release-leg.mjs` y en sus rutas de prueba, sin lanzar el job. Cumple: SC-007.
- [x] T072 (PR B · agente) **Precondición del gate de B:** auditar las tareas de test de B contra la matriz de capas (ADR-012 §4) y dejar constancia en la descripción del PR B. Cumple: ADR-012 §4; F127-8. **Constancia (F140-5):** la descripción del PR #130, sección «Auditoría de capas (T072; ADR-012 §4, `docs/TESTING.md` §4)», con la tabla de criterio, capa y prueba, y «Las specs E2E nuevas son 0».
- [x] T073 (PR B · agente) Validación del quickstart, §2, contra `juntia-dev` (`npm run verify` y `npm run e2e:dev` completo una vez antes del push final), con capturas PNG a 390 y 1440 px, en claro y en oscuro, de 06·1–06·6, 06·8 y 06·9, siempre con el fallback. **Si T068 entra en el PR B**, la tarjeta de Inicio también se valida y se captura, comparada con su comp aprobado (F127-27). *No entró:* el comp se aprobó después del gate de B, y T068 lleva su propio gate (arriba). Solo informa (regla 2). Depende de: T048–T066, T069–T072 y, si entra, T068 (**solo tareas del PR B**). Cumple: [quickstart.md](quickstart.md) §2; FR-071; F127-5.
  - **Constancia, con salvedad de evidencia (F140-5):**
    - **Qué se hizo y sobre qué commit:** la validación del quickstart se hizo sobre `1db28eb`, el commit 20 de 39 del PR #130, y consta en su sección «Verificación». Incluye `npm run verify`, un `e2e:dev` completo (41/41, con axe 131/131) y 52 capturas comparadas con los comps 10a y 10b.
    - **Qué no consta sobre el HEAD final** `a4b59fa`: ni un `e2e:dev` completo ni una recaptura.
    - **Qué cubre lo que se mergeó:** la CI del gate de T075 (run 46813703770), en verde.
      - Los jobs de la pasada del PR eligen las pruebas por área (`contracts/ci.md`).
      - En este run, `e2e` corrió 45 pruebas, con `couple-settle.e2e.ts`.
      - `a11y-session` corrió 131, con `outings.a11y.ts` y todo el registro, porque el PR tocaba archivos compartidos.
    - **Capturas:** las posteriores a F130-8…17 no se rehicieron. Los fundadores recorrieron las pantallas de Planes en `main` el 3 dic 2026, en T078.
    - **Ratificación de los fundadores (3 dic 2026),** transmitida por el gestor. La pregunta: la validación manual se hizo sobre `1db28eb` y no sobre la versión final; la versión final pasó toda la CI (run 46813703770) y ellos recorrieron las pantallas en `main` durante T078; ¿cómo se registra? Respuesta literal:

      > «Ratificar equivalencia (Recomendado)»

      Con eso, la CI final y ese recorrido equivalen a la validación sobre el HEAD final, sin recapturar.
- [x] T074 (fundadores) Aprobar, viendo las pantallas del PR B, las propuestas §15.9 de la tabla de `plan.md`: la navegación en Actividad, el selector, el tipo visual y sus íconos, la etiqueta en Actividad y la fila mínima del selector. Depende de: T073. Cumple: FR-072; maestro §15.9.
  - **Estado: aprobado posteriormente, con desviación del orden obligatorio (2 dic 2026).** La aprobación se hizo **después del merge del PR B** (`20c0511`), no antes, por un descuido del proceso. Es un **incumplimiento histórico** del orden que exige T075, no un cumplimiento. A la pregunta «006-T074 se nos pasó antes del merge del #130: ustedes debían aprobar, viendo las pantallas de Planes, cinco propuestas [P]: la navegación a Planes dentro de Actividad, el selector de plan en Anotar, el tipo visual con sus íconos, la etiqueta del plan en Actividad y la fila mínima del selector. Ya están en producción (Actividad → Planes). ¿Las aprueban?», los fundadores respondieron, literal: «Sí, aprobadas».
  - **Para los PR siguientes, la aprobación previa al merge sigue siendo requisito.**
- [x] T075 (gestor) Revisión adversarial del PR B. Con el GO sobre el HEAD final y T074, marcarlo listo. **Merge solo con todos los checks obligatorios en verde sobre ese HEAD**, y después de A.2 (sin migraciones). Depende de: T047, T072, T074. Cumple: research R18; regla 3; F127-6.
  - **Estado: ejecutado con desviación de proceso, cerrada por la ratificación de los fundadores (2 dic 2026).** GPT dio el **GO definitivo en la ronda 4**, con los 17 hallazgos resueltos o aceptados (F130-1 a F130-17; F130-11 es un riesgo residual aceptado y F130-17, una limitación documentada), sobre `a4b59fa`, el HEAD final. El GO se pegó en el chat y no quedó como comentario en GitHub. El gestor lo marcó listo, la CI pasó en verde sobre `a4b59fa` (run 46813703770) y se mergeó en `20c0511`, después de A.2 (T047).
  - **Desviación:** la dependencia de T074 se cumplió **después del merge**, no antes (T074, arriba). Es un incumplimiento histórico del orden exigido, que no se da por cumplimiento.
  - **Ratificación de los fundadores (2 dic 2026), transmitida por el gestor.** A la pregunta:

    > «¿ratifican el cierre de T045, T046, T074 y T075 con estas desviaciones escritas? T045: el GO fue sobre f69dbc5 y el despliegue sobre 7a5146c; GPT ya acreditó que son equivalentes (solo comentarios, docs y tipos). T046: el «Sí, sin copia» vale solo para las dos migraciones de Planes; las siguientes se rigen por su regla general de la 32.4, no por ese literal. T074 y T075: aprobaron las propuestas después del merge del #130; se acepta como excepción de ese PR y, desde ahora, la aprobación va antes del merge.»

    Respuesta literal:

    > «Sí, ratificamos»

---

## Phase 16: Cierre

- [x] T076 (gestor) Lanzar a mano el job `release` solo con los tramos de CLS de las rutas nuevas (`release_legs`), una vez, después de T075. Depende de: T075. Cumple: SC-007.
  - **Hecha (3 dic 2026): rojo por excepción aprobada.**
    - Run 47121554989, sobre `main` `6829d27`, con `release_legs`.
    - Midió solo 9 tramos, los de Inicio, Actividad y Planes: 6 pasaron y 3 fallaron.
    - Los otros 18 jobs terminaron como «no pedido», sin medir. No medido no equivale a pasado.
    - Fallaron `cls-actividad-planes` y `cls-actividad-planes-detalle`, en 50 de 50 cargas, y `cls-actividad-1`, en 1 de 50. Todos por el intercambio tardío de Onest, muy por debajo de 0,025.
    - Los fundadores ampliaron la 26.1 a las dos rutas de Planes y a Actividad («Ampliar la 26.1 (Recomendado)» y «Sí, incluir Actividad (Recomendado)»). Está en el maestro, §15.1 y §15.10.
    - No medido en WebKit ni Firefox para Planes.
    - Las cifras están en [evidence.md](evidence.md), §2.
- [x] T077 [P] (fundadores) SC-003: un fundador cronometra en su iPhone el gasto habitual sin plan (mediana < 10 s) y con plan (como mucho un toque más). Solo se registran los tiempos. Depende de: T075. Cumple: SC-003.
  - **Hecha (3 dic 2026): pasa, según lo reportado.**
    - Sin plan: mediana de 7 s.
    - Con plan: 1 toque más.
    - Respuestas literales: «ya hicimos la T077, mediana 7 s» y «Sí, y 1 toque más».
    - No mandaron los 15 tiempos uno por uno ni la mediana con plan: solo se registró lo que reportaron ([evidence.md](evidence.md), §2).
- [x] T078 [P] (fundadores) SC-006: cada fundador lee sin ayuda el total, el presupuesto y «Quién pagó» de un plan real, **y se comprueba que ninguno interpreta la «Diferencia en este plan» como una deuda** (F127-24). Solo se registran las respuestas, sin cifras. Depende de: T075. Cumple: SC-006.
  - **Enmienda del 2 dic 2026 (maestro, decisión 32.5):** se hace con un **escenario ficticio representativo**, no con un plan real. La prueba con un plan real pasa a la revalidación del nivel B (005, `evidence.md`, «Revalidación con datos reales (decisión 32.3)»). El criterio no cambia.
  - **Hecha (3 dic 2026): pasa, con la salvedad de que no fue a ciegas.**
    - Respuesta literal: «todo sí, la diferencia es informativa, no deuda, no a ciegas».
    - Las cuatro preguntas, bien para los dos. La diferencia se leyó como informativa: F127-24 no se activa.
    - Los fundadores habían recorrido la app antes de responder.
    - Sin cifras ([evidence.md](evidence.md), §2).
- [x] T079 (agente, PR de cierre solo documental) `specs/006-planes/evidence.md`:
  - las `[V]` de ADR-015 V1–V8, con el run del gate de T045;
  - los resultados de T076–T078;
  - el estado de FR-040a (implementado, pendiente o trasladado con autorización expresa);
  - de T068 (F136-9): el cierre de las `[V]` (I) del comp 12, con su evidencia, y los resultados de INP y CLS en Inicio, la lista y el detalle frente a sus umbrales (maestro §15.7 y DEC-V04);
    - **Estado al cerrar T068 (3 dic 2026), para recoger en `evidence.md`.** Las `[V]` (I) del comp 12 (`design-comps.md`) quedan cerradas así, todo con datos de prueba. **Fuentes, por separado (F138-2):**
      - la CI del #137, run 47045254704 sobre `15b550f`: las pruebas de abajo, salvo las dos excepciones que siguen;
      - el contraste, calculado a partir de los tokens fuera de la CI;
      - la prueba del texto al 200 % (etiqueta `@sweep`, decisión 21), que no corre en la pasada del PR: se corrió a mano contra `juntia-dev`;
      - las capturas de T068, hechas a mano contra `juntia-dev`.

      Cada `[V]`:
      - **pantallas bajas:** la prueba de axe y de posición a 390×667 (`tests/a11y/home-plan.a11y.ts`) y las capturas de T068; la parte (D) sigue con V4 en el nivel B (D8);
      - **una sola función:** `suggest.test.ts` y `model.test.ts` (D-10 y D-10b) y la prueba D-10c de `home-plan.a11y.ts` con las dos sesiones;
      - **total compartido:** D-10b y D-10c. La prueba revisa los cuerpos **originales** de las respuestas de Inicio (HTML y RSC) de Sara y de Tomás, en Yo y en Nosotros, y en ninguna aparecen el plan personal, el gasto privado, sus ids ni su importe del otro;
      - **cambio de día:** las pruebas de medianoche de D-10 (`suggest.test.ts`, research R19); la tarjeta se calcula en el servidor en cada visita;
      - **lectores de pantalla:** el nombre accesible igual al texto visible, en `outing-card.test.tsx` y en `home-plan.a11y.ts`; VoiceOver y TalkBack siguen en (D), con V5 y en el nivel C;
      - **contraste no textual:** el ícono sobre el tinte, medido con los valores de los tokens (`src/styles/tokens.css`): en claro, 5,66 (Agua), 5,22 (Adobe), 5,77 (Malva polvo) y 5,46 (Piedra); en oscuro, 7,23, 6,95, 7,60 y 7,09. Todos ≥ 3:1. La medición se hizo al cerrar T068, a partir de los tokens: en el PR no se registró ninguna;
      - **continuidad `plan-photo-{id}`:** la prueba D4 de `home-plan.a11y.ts` desde Inicio (a 390×844, 390×667 y 1440) y desde la lista, con y sin movimiento reducido (580 ms y 120 ms). Las vueltas con el «atrás» del navegador (D7) y con «Volver» a Inicio (D9) no animan: son limitaciones aceptadas, no `[V]`.
    - **INP y CLS (laboratorio en `juntia-dev`, no p75).** Las cifras son de la prueba de rendimiento de `home-plan.a11y.ts`, corrida a mano contra `juntia-dev` el 2 dic 2026. En la CI (run 47045254704), la misma prueba solo consta como pasada, sin cifras registradas (F138-2). CLS = 0 en todas las cargas (Inicio, la lista y el detalle) y en las navegaciones, a 390×844 y 1440×900. El INP de los toques que navegan desde las dos tarjetas es de 16 ms o < 16 ms (bajo `durationThreshold`), frente a ≤ 200 ms (DEC-V04). Sin los grupos de D6, la comparación da 16–24 ms y también CLS 0. La tabla completa y el método (cada toque deja una entrada `event` válida o consta como interacción) están en el cuerpo del PR #137 y en la nota de la revisión «t068-inp-cls-con-y-sin-grupos», que se copia a `evidence.md`.
  - la trazabilidad final del Anexo B.

  **La spec solo se declara aceptada si se cumplen SC-003, SC-006 y SC-007**, o con una excepción autorizada expresamente por los fundadores. Registrar un fallo **no** equivale a superarlo (F127-9). Solo `.md` y `.png`. Depende de: T076–T078. Cumple: plan, «Orden de ejecución», paso 6; F127-9, F127-12.
  - **Enmienda del 2 dic 2026 (maestro, decisión 32.5):** SC-006 se cumple, para la aceptación, con el escenario ficticio de T078. La evidencia lo dice así, y la prueba con un plan real queda pendiente en la revalidación del nivel B.
  - **Hecha (3 dic 2026): [evidence.md](evidence.md).**
    - SC-003 pasa, según lo reportado.
    - SC-006 pasa, con la salvedad de que no fue a ciegas.
    - SC-007:
      - **sin scroll horizontal:** pasa (T070, run 46813703770);
      - **CLS = 0:** rojo por excepción aprobada, solo en este componente (la ampliación de la 26.1, CLS ≤ 0,0004 y solo por fuentes tardías).
    - T043: hecha por equivalencia ratificada («Ratificar equivalencia (Recomendado)», 3 dic 2026; constancia en la Phase 6).
    - FR-040a, implementada (#137).

  - **Declaración (3 dic 2026): Planes, aceptada con salvedades.**
    - Los fundadores respondieron, literalmente: «Sí, aceptada con salvedades (Recomendado)». Decidieron con las cifras correctas de T076.
    - Salvedades: SC-006 no fue a ciegas, y la prueba con datos reales queda en el nivel B (32.5); SC-007 se cumple por excepción (la ampliación de la 26.1); las `[V]` (D) siguen en los niveles B y C.

---

## Dependencies & Execution Order

### Orden efectivo (el que manda)

Los ID son el orden de ejecución.
1. **PR A:**
   - T001 (parada si falla);
   - las pruebas en rojo, T002–T020;
   - la migración 1 completa, T021–T030;
   - la migración 2 completa, T031;
   - el dominio, los adaptadores, los scripts y la exportación, T032–T041;
   - la validación, el gate y la producción, T042–T047.
2. **PR B**, que empieza en borrador, apilado sobre el **HEAD del PR A con GO** (T045), sin esperar a A.2; su merge (T075) va después de A.2 (T047): la base, T048; US1 → US6, T049–T066 (en cada historia, la prueba antes que el componente); la tarjeta de Inicio, T067–T068, solo con el comp aprobado; lo transversal, el gate y el merge, T069–T075.
3. **Cierre:** T076–T079.

### Dependencias que no se deducen solas del orden

- **Cada prueba antes de su implementación:**
  - T005 → T026; T006 → T027; T007 → T028; T008 → T029;
  - T009 → T024 (privacidad antes de las lecturas);
  - T010, T011, T015 y T016 → T031 (rol y casos antes de la migración 2);
  - T012 → T030; T019 → T032; T020 → T033;
  - en el PR B: T049 → T052, T050 → T054, T051 → T053, T055 → T056, T057 → T058, T059 → T060 y T061, T062 → T063 y T064, T065 → T066, y T068 lleva su prueba dentro.
- **La función interna de etiquetar** (T025) existe antes del alta compuesta (T030) y del Deshacer de D2 (T031).
- **Los adaptadores** (T034) van después de todas las funciones que adaptan (T024–T031).
- **Validaciones:** T043 depende solo de tareas de A; T073, solo de tareas de B.
- **Auditorías de capas:** T042 es precondición de T045, y T072 lo es de T075.
- **Producción:** T046 exige T045 en verde sobre el HEAD, 005-T109, la copia previa, FR-065 y la guardia de F125-20 activa. T047 exige T046 verificado. T075 exige T047.

### Parallel Opportunities

- En la fase 2: T002, T003, T009, T016, T017, T018, T019 y T020 entre sí (archivos distintos). **No** entre sí T004–T008 (`14_outings.test.sql`), T010–T011 (`14c_outings_move.test.sql`) ni T012–T015 (`outings.test.ts`): se escriben en serie, por secciones.
- En la fase 5: T032, T033, T035, T036, T040 y T041 entre sí.
- En el PR B, las pruebas `[P]` de cada historia entre sí, y T070 y T071.
- **Nunca en paralelo:** las tareas de una misma migración, las que usan `juntia-dev` (T001, T043 y T073) y las del gestor que lanzan CI.

---

## Parallel Example: fase 2

```bash
Task: "T003 pgTAP de tablas en supabase/tests/14a_outing_tables.test.sql"
Task: "T009 pgTAP de privacidad en supabase/tests/14b_outings_privacy.test.sql"
Task: "T019 Dominio de cifras en src/domain/outings/figures.test.ts"
Task: "T020 Dominio de la sugerencia en src/domain/outings/suggest.test.ts"
```

---

## Implementation Strategy

### MVP primero (User Story 1)

1. T001: la sonda. Si falla, parada.
2. El PR A completo: las pruebas en rojo, las dos migraciones y el dominio. US1 ya funciona en la base de datos (T012 y T013).
3. En el PR B, US1 (T048–T054).
4. **Parar y validar** antes de seguir con US2–US6.

### Entrega incremental

1. **PR A** → revisión → gate → **A.1 y A.2 después de 005-T109**, con la guardia de F125-20. El **PR B** se trabaja en borrador desde el GO de A, apilado sobre su HEAD.
2. **PR B** → revisión → aprobación de las propuestas §15.9 → gate con todos los checks en verde → merge.
3. La tarjeta de Inicio, cuando su comp esté aprobado (si no, FR-040a queda pendiente). **Hecho (F138-1):** se implementó en T068, en el #137 (`1122895`).
4. El cierre documental, con SC-003, SC-006 y SC-007 cumplidos o con una excepción autorizada.

### Estrategia con varias sesiones

Un solo agente por PR, en su worktree, sin dos escritores sobre los mismos archivos (`AGENTS.md` 14b). El gestor coordina las revisiones, los gates y la producción.

---

## Anexo A — Auditoría de las tareas de test (ADR-012 §4)

| Criterio | Capa elegida | Tarea | Por qué no más abajo ni más arriba |
| --- | --- | --- | --- |
| Frontera de la cascada con roles reales (sonda) | pgTAP con objetos desechables | T001 | Decide cómo se construye; las tablas reales todavía no existen |
| Restricciones, RLS, permisos, rol y catálogo | pgTAP | T003, T004, T010 | Solo la base de datos tiene el catálogo y la RLS |
| Cascada y auditoría con las tablas reales | pgTAP | T008 | La cascada y el trigger solo existen en la base de datos |
| Bloqueo del plan cerrado y su excepción | pgTAP + componentes | T007, T011, T062 | FR-082 pide las dos capas |
| Privacidad con tres cuentas | pgTAP | T009 | Un componente no detecta una fuga en una vista |
| Cifras del plan | dominio | T019 | Es aritmética pura |
| Matriz de Q24 e invariancia canónica | integración | T013, T014 | Cruza metas, Balance y DEC-G04 con la base de datos |
| Idempotencia del alta compuesta | integración | T012 | Necesita la respuesta perdida y la concurrencia reales |
| Concurrencia | integración | T016 | Dos sesiones; pgTAP corre en una sola |
| Compatibilidad de despliegue | integración | T015 | El código de `main` frente a la migración nueva |
| Borrado administrativo | integración | T017 | El procedimiento real (`run.mjs`) |
| Exportación | integración | T018 | Lectura real con RLS |
| Sugerencia y zona horaria | dominio | T020 | Función pura con `today` como parámetro |
| Interfaz (lista, selector, formulario, detalle, privados, asociar, cerrar, avisos, eliminar, tarjeta) | componentes | T049–T051, T055, T057, T059, T062, T065, T068 | Comportamiento de la interfaz sin navegador |
| Anotar con plan de punta a punta | E2E (spec 3, un paso) | T069 | Q20: ninguna spec nueva |
| Accesibilidad y responsive | a11y | T070 | Necesita navegador |
| Tiempo real en iPhone y lectura sin ayuda | humana | T077, T078 | No se puede automatizar |

No hay ningún contract test por endpoint. La única duplicación entre capas, el bloqueo, la pide FR-082.

## Anexo B — Trazabilidad

| Requisito | Tareas |
| --- | --- |
| FR-001–FR-005 | T003–T005, T021, T022, T025, T026, T035, T051, T053 |
| FR-010–FR-015 | T003, T006, T011, T012, T023, T025, T027, T030, T031, T064 |
| FR-020–FR-022 | T009, T024, T057, T058 |
| FR-030–FR-035 | T014, T019, T024, T032, T055, T056 (FR-035, siempre con el fallback) |
| FR-040–FR-045 · FR-040a | T007, T008, T028, T029, T049, T052, T063, T065, T066 · T020, T033, T067, T068 |
| FR-050–FR-053 | T020, T033, T050, T054, T059–T061 |
| FR-060–FR-063 | **trasladados** (P-1 d) |
| Pruebas compartidas entre historias (F127-28) | **T025** (función interna de etiquetar): US1 (alta compuesta), US4 (asociar) y US5 (Deshacer de D2); sus pruebas están en T006, T011 y T012. **T049–T051** (lista, selector y formulario): US1, con la lista sirviendo también al histórico de US5. **T062** (estado cerrado y avisos): US5 y, para «Reábrelo para eliminarlo», US6. Una prueba que ya está en verde porque otra historia trajo antes la capacidad no se fuerza a fallar (regla 1) |
| FR-070–FR-072 | T035, T048, T070, T073, T074 |
| FR-080–FR-082 | T002, T011, T014, T019, T062, T069 |
| SC-001 · SC-002 · SC-003 · SC-004 · SC-006 · SC-007 | T013 · T009 · T077, T079 · T008 · T078, T079 · T070, T071, T076, T079 |
| SC-005 | **trasladado** (P-1 d) |
| ADR-015 V1–V8 | V1: T001 y T008; V2 y V6: T009; V3: T007 y T011; V4: T013; V5: T008; V7: T005; V8: T014. Evidencia definitiva: T045 |
| D1 · D2 | T020, T033, T054, T067, T068 · T011, T031, T064 |
| F125-1 · F125-3 · F125-4 · F125-5 · F125-6 · F125-7 · F125-8 | T012, T030 · T010, T011, T016, T023, T031 · T001, T008, T023 · T011, T031 · T016 · T006, T007, T027, T028 · T019 |
| F125-11 · F125-13 · F125-14 · F125-15 · F125-16 · F125-17/19 · F125-18 | T015, T046 · T045 (gate y autorización separados) · regla 3 y `contracts/ci.md` · T020 · T011 · T017, T037, T039 · T064 |
| F125-20 · F125-22 · F125-23 · F125-24 · F125-25 | T046, T047 · T010, T031 · T017, T038 · T031 (las dos excepciones de propietario) · «Status» (los PR documentales y 005-T109) |
| F125-2 · F125-9 · F125-10 · F125-12 | **sin objeto en esta spec**: trasladados con las portadas (P-1 d) |
| F127-1–F127-28 | ver los briefs de las rondas 2 y 3 del #127 |

## Notes

- `[P]` = archivos distintos y sin dependencias dentro de su grupo. Nunca dos escrituras en el mismo archivo a la vez.
- `[Story]` liga cada tarea a su historia; la entrega es por PR.
- Commit por tarea o por grupo lógico; el PR, en borrador hasta el GO de la revisión adversarial.
- Lo trasladado (US7, FR-060–FR-063, SC-005, 06·7, la columna `cover_photo_id` y el PR C) no tiene tareas aquí.
