# Research · 007 Recurrentes y calendario (fase Plan)

**Qué es este documento.** Recoge, para cada punto que la spec, ADR-016, ADR-017,
ADR-018 y las respuestas C-1 a C-8 dejan a la etapa Plan, la **decisión del plan**,
por qué y qué se descartó. Una «decisión del plan» es local y reversible: no cambia
la spec, Q1–Q19, D1–D7, la decisión 29 ni un ADR aceptado, y el revisor la puede
objetar. Lo que no cabe en esa definición no se decide aquí: va a los fundadores
como `[NECESITA DECISIÓN]` en `plan.md` («Para los fundadores»: D1 a D5, resueltas por los fundadores el 3 de diciembre de 2026; D6 y D7, de la ronda F141, resueltas el mismo día).

Fuentes leídas en `main` (`f50c37c`): las 15 migraciones de
`supabase/migrations/` (en especial `20261105000300_money_functions.sql`,
`20261106000400_shared_money_functions.sql`, `20261107225953_goal_functions.sql`,
`20261107230952_goal_funding.sql`, `20261107221552_goals_tables.sql`,
`20261130120000_outings.sql` y `20261130120100_outings_move_to_pair.sql`);
`src/domain/transactions/index.ts` (`todayInBogota`); `src/lib/db/export.ts`;
`src/lib/db/errors.ts`; `scripts/account-deletion/`; `tests/integration/support/`;
`.github/workflows/ci.yml`; `docs/TESTING.md` y el Plan de la 006.

En este archivo, `[P]` significa **propuesta** y `[V]`, **verificación
pendiente** (maestro §15.9).

---

## R1 · Dónde vive cada pieza

**Decisión del plan.**

| Pieza | Dónde | PR |
| --- | --- | --- |
| Cinco tablas de ADR-016 y `goal_status_events` de ADR-018 | `juntia_data`, controladas, RLS activada, sin escritura para `authenticated` | A1 |
| Funciones de escritura | `juntia_private.*`, `security definer`, dueño `juntia_writer`, con envoltorio `public.*` `language sql security invoker` (el patrón de `create_transaction`) | A1 |
| Función pura de calendario | `juntia_private.recurring_positions(...)`, `immutable`, `execute` para `juntia_writer` y `authenticated` (ADR-016 §2) | A1 |
| Lecturas | vistas `security_invoker` y funciones `stable security invoker` con cuerpo SQL estándar en `public` (R3) | A1 |
| Dominio puro | `src/domain/recurrences/` (calendario, estado, versiones, compatibilidad, sugerencias, total) | A1 |
| Adaptadores | `src/lib/db/recurrences.ts` | A1 |
| Pantallas | `src/features/recurrences/`, rutas en `src/app/(app)/plan/recurrentes/` | A2 y B |
| Atajos | tabla propia `juntia_data.capture_presets`, `src/domain/presets/`, `src/lib/db/presets.ts` | C |

**Por qué.** Es la frontera que ya usan dinero, metas y planes (ADR-013), y ADR-016
§11 la fija para las tablas. `recurrences` evita chocar con `src/features/plan`.

**Descartado.** Un esquema propio (`juntia_recurring`): añade `usage` y permisos
nuevos sin ganar aislamiento; ADR-016 dice `juntia_data`.

## R2 · Migraciones: tres en A1, y la sonda de C1

**Decisión del plan.** Tres migraciones aditivas, en este orden:

1. `<ts>_recurring_tables.sql`: las cinco tablas, sus `check` (ADR-016 §11,
   ADR-017 §1, ADR-018 §1), los triggers de inmutabilidad del contexto, de
   compatibilidad del vínculo, de transición de las cuatro hijas y de protección en
   la raíz; RLS; la ampliación de `audit_events` (borrar y recrear las restricciones
   de `entity_type` y `action` con la lista ampliada, como `20261130120000_outings.sql`)
   y de `idempotency_records.action`; el índice parcial
   `transactions(restored_from_transaction_id) where restored_from_transaction_id is not null`.
2. `<ts>_goal_status_events.sql`: la tabla de solo inserción, el trigger
   `after update of status on savings_goals` que inserta con `goal_version` como
   cursor, los rechazos del cursor (F110-9) y la **siembra** de las metas ya
   inactivas (ADR-018 §3.1). Aparte, porque es lo único que toca una tabla de
   MVP-1 y su regresión (`13_goals`) se lee sola.
3. `<ts>_recurring_functions.sql`: la función pura de calendario, los auxiliares de
   bloqueo y de estado, las trece funciones de escritura y las once lecturas.

**C1 (primera tarea bloqueante de A1, D2).** Los fundadores trasladaron C1–C3 a
la primera tarea del código («Primera tarea del código (Recomendado)», 3 dic
2026), lo que **difiere del texto de ADR-016** («De construcción, antes de cerrar
el Plan»); la nota de enmienda del ADR lo registra sin cambiar las `[V]`. Si
alguna falla, A1 se para y se vuelve a los fundadores. La sonda crea la migración 1 en
`juntia-dev` y ejecuta los cinco casos de ADR-016 C1 en una transacción por caso,
como `juntia_writer` (con `set role`), como dueño de la tabla y con el script real
de `scripts/account-deletion/` sobre un alcance de prueba. Salida: la tabla de
cinco filas con «rechazado/permitido/revertido» y el `sqlstate`. Si el caso 3 o el 4
necesitan suspender un trigger nuevo, **se para**: nota de compatibilidad en
ADR-016 §12 y en ADR-007, ADR-010 y ADR-013 antes de seguir.

**Por qué.** Cada migración se aplica y se verifica sola en producción (R15), y la
de Metas queda aislada.

**Descartado.** Una sola migración (difícil de revisar y de revertir parcialmente);
una por tabla (el orden de claves foráneas y triggers cruzados la hace frágil).

## R3 · Lecturas sin `usage` sobre `juntia_data` (C3)

**Decisión del plan.** Las lecturas que listan filas son **vistas
`security_invoker`**; las que reciben parámetros (rango de fechas, contexto, regla
y posición) son **funciones `language sql stable security invoker` con cuerpo SQL
estándar** (`begin atomic … end` o `return`), que se resuelven al crearlas. Así lo
hace Planes (`outing_detail`, `outing_delete_preview`) y nada concede `usage`.

**Inventario exacto de `execute` en `juntia_private` (F141-9, F141-22),
conciliado con ADR-016 §11.** Hay tres grupos, y C3 los compara uno por uno con el
catálogo.

1. **Escrituras autorizadas** (`security definer`, dueño `juntia_writer`). Tienen
   `execute` para `authenticated` porque su envoltorio `public.<nombre>` es
   `security invoker` y las llama como quien llama. Es el patrón de P0 para cada
   escritura, y ADR-016 §11 no lo cambia: el ADR habla de los auxiliares de
   lectura.
   - En A1 son trece: `create_recurring_rule`, `update_recurring_rule`,
     `change_recurring_frequency`, `pause_recurring_rule`,
     `resume_recurring_rule`, `end_recurring_rule`, `delete_recurring_rule`,
     `confirm_expense_occurrence`, `confirm_income_occurrence`,
     `confirm_contribution_occurrence`, `link_occurrence`, `skip_occurrence` y
     `unskip_occurrence`.
   - En B, una: `dismiss_home_pending`.
   - En C, cuatro: las de `capture_presets`.
2. **Auxiliares de lectura con `execute` para `authenticated`:** solo
   `recurring_positions`, que es pura e `immutable`, como dice el ADR. Las
   auxiliares que ya lo tenían antes, como `current_uid`, no cambian.
3. **Auxiliares internos, sin `execute` para `authenticated`:**
   - para `juntia_writer`: `today_bogota()`, el recorrido de la cadena,
     `assert_fresh_inner_write` (R6) y `resume_goal_contribution` (R20);
   - para `juntia_recurring_anchor`: `lock_goal_resume` (R20; F141-28);
   - para nadie: `record_goal_status_event()`, que solo invoca su trigger (R20).

**El reloj en las lecturas, sin privilegios nuevos** (F141-22, F141-24). Las
lecturas de `public` no llaman a `today_bogota()`. Escriben en su propio cuerpo la
expresión canónica, `(clock_timestamp() at time zone 'America/Bogota')::date`,
que no lee tablas ni necesita `execute` sobre nada. `today_bogota()` devuelve esa
misma expresión, y una prueba pgTAP comprueba que todos los cuerpos usan la misma
(con `pg_get_functiondef()` para las funciones y `pg_get_viewdef()` para las vistas: las de cuerpo SQL estándar guardan su definición en `prosqlbody` y dejan `prosrc` vacío; F141-30). El reloj de producción no lee ningún valor de sustitución (R18).

Además:

- el recuento se hace con `count(*)` sobre las posiciones enumeradas (R10), no con
  una función aritmética aparte;
- el **estado derivado no vive en `juntia_private`**: la precedencia de §5 está
  escrita **una sola vez**, en la lectura base `public.recurring_occurrences_between`
  (cuerpo SQL estándar, `security invoker`), y las demás lecturas
  (`recurring_pending`, `recurring_pending_counts`, `recurring_expense_total`,
  `recurring_rule_detail`, `recurring_end_preview` y el módulo de Inicio) la llaman
  a ella. Las funciones de escritura, que corren como `juntia_writer`, llaman a la
  misma lectura para la instancia que operan, bajo su bloqueo, así que el estado
  tiene una sola fuente en SQL (y su gemela en el dominio, R5).

**Sonda de C3** (primera tarea bloqueante de A1, D2). En `juntia-dev`, como
`authenticated` con un JWT de prueba:

1. `select` de cada lectura nueva;
2. `has_schema_privilege('authenticated', 'juntia_data', 'usage')` = `false` antes y
   después;
3. el caso nuevo frente a Planes: la llamada desde un cuerpo estándar de `public` a
   la función `immutable` de `juntia_private` y a otra lectura de `public`;
4. una consulta de catálogo lista **todas** las funciones de `juntia_private` con
   `execute` para `authenticated` y la compara con este inventario exacto: la
   lista de antes de la migración, más las escrituras del grupo 1 de ese PR, más
   `recurring_positions`. Ni una más ni una menos;
5. la misma consulta para `juntia_writer`, comparada con los grupos 1 y 3;
6. ninguna lectura de `public` depende de `today_bogota()` (`pg_depend`).

**Por qué.** Es el patrón ya probado; el cuerpo estándar fija las dependencias al
crear la función, así que `pg_depend` sirve para ADR-016 P1 y ADR-017 `[V]` 1.

**Descartado.** Funciones `security definer` de lectura (saltan la RLS: un error de
filtro sería una fuga); `plpgsql` con SQL dinámico (sin dependencias registradas).

## R4 · Calendario gemelo y tabla de casos

**Decisión del plan.**

- **Aritmética.** Fechas civiles sin hora. En SQL, `date` y `interval`/`make_date`;
  en TypeScript, enteros de días desde 1970-01-01 y `{y, m, d}`, **sin biblioteca
  nueva** (no hay ninguna en `package.json`). El último día del mes se calcula, no
  se busca en tabla.
- **Contrato de la función** (los dos lados, misma firma lógica):
  `positions(rule_calendar, versions_day_changes, from_position, to_date) →
  [{position, period_start, planned_date}]`, donde `rule_calendar` lleva
  `unit`, `interval`, `origin_period_start`, `ref_day`, `weekday`,
  `semimonth_days`, `once_date`, `end_date` u `occurrence_count`. La versión de
  cada posición (por `effective_from_position` y `day_from_position`) se resuelve
  fuera, en una segunda función pura, para que las dos cosas se prueben por
  separado.
- **Sin recuento aritmético aparte** (F141-9, F141-10). Los recuentos se hacen
  contando las posiciones enumeradas por la misma función, con su estado (R10).
- **Tabla de casos única**: `tests/fixtures/recurrences/calendar-cases.json`, con
  todas las filas de ADR-016 `[V]` P2 (cada frecuencia, días 29–31 y 29 de febrero
  en años bisiestos y no, la quincenal en meses de 28 a 31 días, fin por fecha y
  por N, posición ↔ periodo, orden cronológico tras ediciones del día, regla del
  periodo en curso, origen fijo de F103-22, límites de pausa de §6.4). La recorren
  `src/domain/recurrences/calendar.test.ts` y
  `tests/integration/recurrences-calendar-twin.test.ts`, que llama a la función SQL
  con la conexión de `tests/integration/support/sql.ts` y compara fila a fila.

**Por qué.** ADR-016 §2 exige el mismo algoritmo en los dos lados y P2 exige la
misma tabla. Un JSON compartido evita dos tablas que diverjan.

**Descartado.** Generar los casos en pgTAP (pgTAP no lee el JSON y duplicaría la
tabla); una biblioteca de fechas (no hace falta y añade dependencia, `AGENTS.md` 19).

## R5 · El estado derivado y el movimiento efectivo

**Decisión del plan.**

- La precedencia de ADR-016 §5 se escribe una vez en SQL, dentro de
  `public.recurring_occurrences_between` (R3), en este orden: cancelada > omitida >
  confirmada (movimiento efectivo activo) > pendiente por D1 (vínculo vigente con
  movimiento efectivo anulado económicamente) > consumida por una pausa > fuera del
  calendario > pendiente > prevista. El dominio la repite
  (`deriveOccurrenceState`) y se prueban los cuatro casos de §5 y los A–D de §6.4
  en los dos lados (P8).
- **Movimiento efectivo, según el tipo del vínculo** (ADR-016 §8; F141-3):
  - vínculo a un **gasto privado**: se sigue la cadena de ADR-001 desde el gasto
    vinculado (`moved_to_transaction_id` hacia el compartido;
    `restored_from_transaction_id` hacia el privado restaurado, con el índice
    nuevo). Solo la recorre quien ve la instancia privada, que es su dueña, y todas
    las filas de la cadena son visibles para ella (su privado, el compartido de su
    pareja y su privado restaurado);
  - vínculo a un **gasto compartido**, a un **ingreso** o a un **aporte**: el
    efectivo **es el propio movimiento vinculado**, sin cadena. Una lectura de
    Nosotros nunca recorre una cadena ni lee un privado.
  - **P6 (opción C), los dos lados tras el Deshacer de Mover a Pareja**: la
    instancia privada de Sara, vinculada a T1, recorre T1 → T2 → T3 y sigue
    **confirmada** con T3 activo; la instancia compartida, vinculada a T2, no tiene
    cadena, ve T2 anulado y vuelve a **pendiente**. La lectura compartida no
    inspecciona T3 ni sabe que existe (fixture D-6 de contracts/dataset.md).
- **Límite de 64 pasos: rechazo, nunca truncado** (ADR-016 §8; F141-2). Si el
  recorrido llega a 64 pasos sin terminar, **la lectura y la escritura fallan**
  con `occurrenceChainTooLong`. Ninguna lectura devuelve un estado, un recuento de
  pendientes ni un total calculado sobre una cadena incompleta: la lectura entera
  falla y la pantalla muestra su error de carga. La prueba de P5 lo alcanza con una
  cadena sintética de 65 pasos, en lecturas (calendario, «Por confirmar», recuentos
  y total) y en escrituras.
- **Anulación económica frente a sustitución técnica**: la anulación del
  movimiento **efectivo** reabre por D1 (en `transactions`, `reason in
  ('delete','undo')`; en el ledger, un asiento `void` con `reason in
  ('undo','void')`); la anulación técnica de un eslabón con sucesor (Mover a Pareja
  o su Deshacer) no reabre una instancia privada, porque su efectivo pasa al
  reemplazo (FR-018a).
- **Estado de la regla** (`active | paused | ended_auto | ended_manual |
  archived`): `lifecycle` guarda `open | ended_manual | archived`; `paused` y
  `ended_auto` se derivan de las pausas (manuales y `goal_inactive`, ADR-018) y del
  calendario.

**Por qué.** Una sola fuente del estado (ADR-016 §2, «Regla de los hechos») y la
misma en las lecturas, las escrituras y el total (ADR-017 §5).

**Descartado.** Guardar el estado en una columna (duplicaría la fuente y exigiría
reescribirla en cada anulación de MVP-1, que no puede leer estas tablas).

## R6 · Confirmar: llamada anidada y clave derivada (C2)

**Decisión del plan.**

- Tres funciones, una por tipo (ADR-016 §7.3): `confirm_expense_occurrence`,
  `confirm_income_occurrence` y `confirm_contribution_occurrence`. La de gasto
  elige por contexto y por meta entre `juntia_private.create_transaction`,
  `create_shared_expense` y `create_expense_with_goal` (28.10); la de ingreso llama
  a `create_transaction` con `p_type = 'income'`; la de aporte, a
  `contribute_to_goal`. Las firmas de MVP-1 no cambian.
- **Clave interior: derivada de forma determinista (ADR-016 §7.3, paso 6), y
  protegida contra una escritura ajena** (F141-1, F141-19). Las funciones de
  MVP-1 convierten la clave a `uuid` y rechazan otra cosa con
  `invalidIdempotencyKey`, así que la clave interior tiene que ser un UUID.
  - **La derivación.** Se calcula, sin redefinir nada de MVP-1, como
    `md5('juntia:recurring-confirm:v1|' || <acción interior> || '|' ||
    p_idempotency_key::uuid::text)::uuid`. Primero la exterior se normaliza a su
    forma canónica. El prefijo con versión separa el dominio, y la acción
    interior separa las cuatro acciones interiores. `md5` es nativo de PostgreSQL.
  - **El problema** (F141-19). La fórmula es pública. Un cliente puede llamar
    antes, a mano, a `create_transaction` con ese mismo UUID y la misma carga.
    Entonces `begin_write` de MVP-1 devolvería, dentro de la confirmación, el
    movimiento que creó el cliente (`create_transaction`, líneas 137–142), y
    Confirmar vincularía un movimiento que no creó, sin que nadie eligiera
    Vincular. Ocultar la fórmula no resuelve nada, y una clave aleatoria
    rompería el paso 6 de §7.3, que pide determinismo. Por eso se mantiene la
    derivación y se cierra el hueco con dos comprobaciones.
  - **Comprobación previa, sin efectos.** Antes de llamar a la interior, la
    exterior comprueba en `idempotency_records` que no existe ninguna fila
    `(quien llama, acción interior, clave derivada)`. Si existe, aborta con el
    error interno `confirmKeyCollision`. Toda la transacción revierte, y no se
    crea, vincula ni audita nada.
  - **Comprobación posterior, para la concurrencia.** Puede que la llamada manual
    del cliente vaya en paralelo y todavía no esté confirmada. En ese caso, el
    `insert` de `begin_write` espera a que termine. Si esa llamada se confirma,
    `begin_write` devuelve su resultado. Por eso, tras la llamada, la exterior
    comprueba que la fila de idempotencia de la interior cumple dos condiciones:
    - está `completed`;
    - **la escribió esta transacción**: su `xmin` es igual a
      `pg_current_xact_id()::xid`, el identificador de la transacción
      principal (F141-27). La marca de tiempo no sirve para esto: `now()` es el
      inicio de la transacción, no su identificador, y dos transacciones pueden
      compartirla. El `xmin`, en cambio, es único entre las transacciones vivas o
      recientes. La comprobación previa ya descartó cualquier fila antigua con esa
      clave, así que la vuelta del contador de 32 bits no puede dar un falso
      positivo.

    Si alguna falla, aborta con `confirmKeyCollision`, sin efectos.
  - **Subtransacciones** (F141-27). Si el `insert` de la fila corre dentro de una
    subtransacción, su `xmin` es el de la subtransacción y no coincide con el de
    la transacción principal. Se resuelve así:
    - **en las funciones de confirmar no hay ningún bloque `EXCEPTION`** que
      envuelva la llamada interior. Cualquier error se propaga y revierte la
      transacción entera, que es lo que pide ADR-016 §7.3. La revisión de A1 lo
      comprueba con `pg_get_functiondef()`;
    - **en las cuatro interiores de MVP-1 el `insert` no corre en una
      subtransacción.** Son `create_transaction`, `create_shared_expense`,
      `create_expense_with_goal` y `contribute_to_goal` (por `goal_entry_write`). Sus bloques
      `EXCEPTION` solo envuelven conversiones de la clave o de la fecha, nunca el `insert` de
      `idempotency_records`, directo o por `begin_write` (leído en `20261107230952_goal_funding.sql` y
      `20261107225953_goal_functions.sql`). C2 lo confirma en ejecución;
    - **si el cliente llama a la RPC dentro de un `SAVEPOINT` propio**, la
      comprobación falla y la confirmación **aborta sin efectos**. Es un fallo
      cerrado: nunca acepta una fila ajena. PostgREST no abre puntos de
      guardado, así que esto solo afecta a una sesión SQL manual.
  - Las dos comprobaciones viven en un auxiliar,
    `juntia_private.assert_fresh_inner_write(action, key, phase)`, que solo
    puede ejecutar `juntia_writer`.
  - **Alcance del abuso.** La clave interior es por persona
    (`actor_user_id`), así que solo quien confirma puede provocar el choque. Lo
    peor que consigue es que su propia confirmación falle sin efectos; con otra
    clave exterior, la siguiente funciona.
  - No se redefine ninguna función de MVP-1.
- **Reintentos.** Un reintento de la exterior con la misma clave devuelve el
  resultado guardado y no llega a la interior. Si la exterior falló y revirtió,
  la interior y su fila de idempotencia también revirtieron (misma transacción).
  El reintento vuelve a derivar la misma clave interior sobre una tabla sin esa
  fila, así que no hay `idempotencyKeyReused` ni `confirmKeyCollision`.
- **Orden del cuerpo** (F141-34), en este orden y sin pasos intermedios:
  1. idempotencia exterior (`begin_write` de la acción de confirmar);
  2. autorización de la regla;
  3. bloqueos (R16);
  4. elegibilidad y precondición (R7), con la fecha efectiva ≤ hoy (R18);
  5. comprobación previa: `assert_fresh_inner_write(acción interior, clave
     derivada, 'before')`, que exige que no exista la fila interior;
  6. escritura interior, con la clave derivada;
  7. comprobación posterior: `assert_fresh_inner_write(…, 'after')`, que exige la
     fila interior `completed` con `xmin = pg_current_xact_id()::xid`;
  8. registro del hecho con la operación única de §5, **sustitución del vínculo**
     y auditoría `recurring_occurrence / confirm` (privada si la regla lo es);
  9. `finish_write` de la exterior.
- **Sustitución atómica del vínculo** (ADR-016 §7.5; F141-4). Si la instancia
  tiene un vínculo vigente (porque D1 o P6 la reabrieron), la misma transacción lo
  marca con `superseded_at = clock_timestamp()` **antes** de insertar el nuevo, bajo
  el bloqueo de la regla y de la instancia. El índice único parcial de vínculo
  vigente garantiza que nunca haya dos; el antiguo se conserva como historia
  (colección histórica de la exportación, R14). Vale igual para confirmar y para
  vincular. Si la instancia tiene un vínculo vigente con su movimiento efectivo
  **activo**, no es elegible (`occurrenceAlreadyResolved`) y no se sustituye nada.
- **Respuesta**: `{rule_id, position, state: 'confirmed', movement: {kind,
  transaction_id, version} | {kind: 'goal_entry', entry_id}}`. La pantalla usa
  `movement` para el Deshacer de R9.
- **Toque único, borrador y campos permitidos** (ADR-016 §7.2; F141-13). El
  servidor decide la elegibilidad del toque único; la pantalla solo la anticipa:
  - **toque único** = `p_draft` nulo, en las **tres** funciones (gasto, ingreso y
    aporte; F141-25). El servidor lo acepta solo si se cumplen las condiciones
    de SC-004:
    - la versión de la instancia es `fixed` y, en ingresos, además de certeza
      fija;
    - nada cambió: la precondición de R7 coincide;
    - **no hay un movimiento compatible sugerido por resolver**. El servidor
      ejecuta, bajo el mismo bloqueo, la misma consulta que
      `recurring_link_suggestions` (ADR-016 §7.6) y exige que no devuelva nada.

    En un **ingreso fijo**, además, `p_shown_amount_minor` es obligatorio y tiene
    que coincidir con el importe de la versión (confirmación explícita, Q4); si no
    coincide, `occurrenceChanged`. Si falla cualquier otra condición, `p_draft`
    nulo da `occurrenceNotEligible`;
  - **crear en vez de vincular**: hay sugerencias, la persona las ve y elige
    crear. La pantalla envía entonces un borrador, que puede llevar solo los
    valores de la versión. El borrador **no exige** que no haya sugerencias: es
    la elección explícita que SC-004 conserva. Vale igual para gasto, ingreso y
    aporte;
  - **borrador** = `p_draft` con una **lista blanca de campos por tipo**:
    gasto privado (`amount_minor`, `category_id`, `description`); gasto compartido
    (además `payer_user_id`, `split_mode`, `split_percents`, `parts`); gasto con
    meta (además `goal_id`, `own_minor`, `requested_minor`, que son los parámetros
    de `create_expense_with_goal`; la financiación **nunca** se rellena desde la
    regla, porque la versión no la guarda, así que un gasto con meta siempre va por
    borrador); ingreso (`amount_minor`, `description`); aporte (solo `funding_mode`,
    que puede cambiar el de la versión, ADR-018 `[V]` 6). Un campo fuera de la
    lista, o el contexto, el tipo, la meta de un aporte o la fecha prevista, da
    `recurrenceInvalid`. La fecha efectiva va aparte (`p_effective_date`);
  - la validación de importes, repartos y fondos es la de la función interior de
    MVP-1, que recibe los valores ya resueltos.

**Sonda de C2** (primera tarea bloqueante de A1, D2). En `juntia-dev`, desde dos
clientes:

1. `current_uid()` dentro de la interior es el de quien llama.
2. La interior ve lo que la RLS deja.
3. Volver a bloquear pareja o meta ya bloqueadas no espera, con un aporte privado
   a una meta compartida y con un gasto con meta compartida.
4. Un reintento de la exterior no duplica.
5. Un fallo forzado al insertar el vínculo revierte el movimiento y **las dos**
   idempotencias, y un reintento con la misma clave crea el movimiento una vez.
6. La **clave derivada** es estable: la misma exterior da siempre el mismo UUID,
   también escrita en mayúsculas. Es un `uuid` válido para las **cuatro** acciones interiores, es
   distinta para cada acción interior y no coincide con la exterior.
7. **Colisión deliberada, en secuencia** (F141-19). El cliente calcula la clave
   derivada y llama antes, a mano, a `create_transaction`,
   `create_shared_expense`, `create_expense_with_goal` o `contribute_to_goal` (las
   cuatro acciones interiores; F141-27) con esa clave y la misma carga.
   Después confirma con la exterior correspondiente, **con un borrador que elige
   crear** (F141-34): el movimiento manual queda como sugerencia compatible, y
   un toque único fallaría antes con `occurrenceNotEligible` y ocultaría la
   colisión. La confirmación aborta con
   `confirmKeyCollision` **sin ningún efecto**: cero movimientos, vínculos,
   hechos, auditorías y filas de idempotencia exterior nuevos. El movimiento
   manual queda intacto y sin vincular. Un reintento con otra clave exterior
   confirma normalmente.
8. **Colisión deliberada, concurrente, en los dos órdenes de bloqueo** (F141-31).
   Las escrituras manuales con raíz común (abajo) reservan su clave
   en `begin_write` y después bloquean la pareja o la meta. La confirmación hace
   lo contrario: primero bloquea pareja, meta y regla (R16) y después llama a la
   interior, que reserva la clave. Por eso C2 prueba los dos órdenes con la
   llamada manual del cliente A y la confirmación del cliente B, que usa esa
   exterior. Como en el punto 7, B confirma **con un borrador que elige crear**,
   para que la sugerencia compatible que deja A no oculte la colisión con
   `occurrenceNotEligible`. Las variantes se separan por si A y B comparten un
   bloqueo raíz:
   - **Con raíz común**: gasto compartido (la pareja), gasto con meta compartida
     y aporte (la meta). A y B bloquean la misma fila: A después de reservar la
     clave y B antes de la interior. Se dan dos casos:
     - **A primero.** A reserva la clave y bloquea la pareja o la meta, y no
       confirma. B se queda esperando **antes** de llegar a la interior, en su
       bloqueo de pareja o meta. Si A confirma, B obtiene el bloqueo, su
       comprobación previa ve la fila de A y aborta con `confirmKeyCollision`, sin
       efectos. Si A revierte, B crea su propio movimiento.
     - **B primero (orden inverso).** B bloquea pareja o meta. A reserva la clave y
       espera el bloqueo de B. B llama a la interior y espera la clave de A. Es un
       **interbloqueo**, y PostgreSQL aborta una de las dos con `40P01`:
       - si aborta B, toda la confirmación revierte: no queda movimiento, vínculo,
         hecho, auditoría ni fila de idempotencia, ni exterior ni interior. La
         función de cliente recibe `40P01`, que `src/lib/db/errors.ts` ya
         traduce a `retryable`, y la pantalla ofrece reintentar. El reintento
         con la misma clave exterior es seguro: si A confirmó, la comprobación
         previa da `confirmKeyCollision` sin efectos; si A revirtió, confirma
         normalmente;
       - si aborta A, la escritura manual revierte entera, como en MVP-1 ante
         cualquier interbloqueo, y A recibe `retryable`. B sigue, inserta su
         propia fila y confirma con `xmin` propio.
   - **Sin raíz común**: el gasto privado (`create_transaction`, sin bloqueo de
     pareja) y el gasto con meta privada (`create_expense_with_goal`), en el que
     ADR-016 no exige bloquear la meta antes de la interior, así que A y B no
     comparten un bloqueo previo a la clave. No hay interbloqueo: B espera en
     el `insert` de la clave. Si A confirma, la comprobación posterior lo
     detecta y B aborta sin efectos; si A revierte, B crea su propio
     movimiento.

   En ningún caso B vincula el movimiento de A ni queda un efecto parcial. Los
   casos se repiten con las cuatro acciones interiores. No se redefine MVP-1 ni
   la idempotencia: basta con que el aborto sea atómico y reintentable.
9. **Procedencia por `xmin`** (F141-27). En una confirmación normal, la fila de
   idempotencia interior tiene `xmin = pg_current_xact_id()::xid`, también con
   las cuatro interiores, lo que confirma que ningún `insert` corre en una
   subtransacción. Llamada dentro de un `SAVEPOINT` de la sesión, la confirmación
   aborta con `confirmKeyCollision`, sin efectos (fallo cerrado).

**Por qué.** El movimiento, su auditoría y su efecto en las cifras son idénticos a
los manuales (F101-2, ADR-016 P4) sin tocar MVP-1.

**Descartado.** Insertar en `transactions` desde la función de confirmar (duplica
validaciones de MVP-1 y rompe la equivalencia); una sola función genérica con
`kind` (mezcla tres órdenes de bloqueo distintos).

## R7 · Precondición, listas y errores

**Decisión del plan.**

- **Precondición común** (ADR-016 §7.1): toda operación sobre una instancia recibe
  `p_rule_id, p_position, p_planned_date, p_version_no`. Bajo el bloqueo se
  recalcula; si cambia alguno, `occurrenceChanged` sin escribir.
- **Listas** (finalizar, eliminar con historia, cambiar frecuencia): la vista
  previa devuelve la lista exacta de instancias a cancelar como
  `[{position, planned_date, version_no}]`, y la escritura la recibe en
  `p_expected_cancellations jsonb`. Bajo el bloqueo se recalcula; si difiere en un
  solo elemento, `occurrenceChanged`.
- **Errores nuevos** en el rango `JT4xx`, libre en `src/lib/db/errors.ts` en
  `f50c37c` (los códigos exactos los fija la Task):
  `recurrenceNotFound` (también para una regla que no se ve, ADR-016 §11.4),
  `occurrenceChanged`, `occurrenceAlreadyResolved`, `occurrenceNotEligible`,
  `linkNotAllowed`, `recurrenceNotEditable`, `recurrenceInvalid` (los `check` de
  ADR-017 §1 y ADR-018 §1 traducidos), `frequencyChangeEmpty` (N′ ≤ 0 sin
  confirmación, R19), `occurrenceChainTooLong` (R5) y `skipNotReversible`
  (los casos de §6.4 que no se deshacen), y el interno `confirmKeyCollision`
  (R6: la confirmación encontró una escritura con su clave interior que no nació
  en su transacción; aborta sin efectos y la pantalla lo muestra como error
  genérico de reintento). Un interbloqueo entre una confirmación y una escritura
  manual (C2, punto 8) llega como `40P01`, que `errors.ts` ya trata como
  `retryable`: la transacción revierte entera y el reintento es seguro (F141-31).
  Se reutilizan `goalNotOpen` y
  `versionConflict`. Una fecha efectiva futura se rechaza en la función exterior
  con `occurrenceDateInFuture`, del rango nuevo, antes de llamar a la interior
  (las de MVP-1 solo conocen `invalidDate` e `invalidEntryDate`).
- **Mismo error que lo inexistente** para lo ajeno; los rechazos de vínculo dan
  siempre `linkNotAllowed`, sin decir por qué fila de la tabla de compatibilidad.

**Por qué.** P6 de ADR-016 exige que lo obsoleto falle sin escribir, también en
listas.

**Descartado.** Un hash de la lista (no permite decir qué cambió en la pantalla).

## R8 · Vincular, sugerencias y búsqueda

**Decisión del plan.** Lo que fija ADR-016 §7.4 y §7.6, sin ajustes:

- ventana w = mitad del intervalo de la regla en días, acotada a 3–15 (15 en
  `once`), nunca después de hoy; **como mucho tres** sugerencias, en el orden
  determinista del ADR (importe, categoría, distancia, `created_at`, `id`);
- búsqueda manual con el mismo filtro duro, sin ventana, texto en la descripción y
  cursor `(transaction_date, id)` como la exportación;
- cada sugerencia lleva la identidad esperada de la instancia (R7);
- vincular un aporte histórico a una meta lograda o archivada se permite con las
  condiciones de ADR-018 §6 (P2 (b)) y no crea asiento;
- con P6 («coexistencia»), el reemplazo compartido es candidato para la instancia
  compartida aunque una instancia privada lo tenga como efectivo (ADR-016 §9).

**Por qué.** El ADR permite ajustar w y el número con evidencia; no hay evidencia
todavía. Se revisa en la verificación humana si las sugerencias fallan.

**Descartado.** Sugerencias por similitud de texto (no deterministas y lentas).

## R9 · Deshacer de 6 s tras confirmar (C-3; P-14; FR-013a)

**Decisión del plan.** **Ninguna función nueva**: el Deshacer llama a la anulación
que ya corresponde al movimiento creado, con `reason = 'undo'`, y la instancia
vuelve a «Por confirmar» por D1 **sin escribir nada en las tablas nuevas** (su
estado es derivado, R5).

| Confirmación | Anulación que llama el Deshacer | Quién puede | Ventana del servidor |
| --- | --- | --- | --- |
| Gasto o ingreso privado | `void_transaction(key, id, version, 'undo')` | su dueña (la misma que confirmó) | sin límite en el servidor, salvo si está financiado con meta (60 s, `goalUndoNotAvailable`) |
| Gasto compartido | `void_shared_expense(key, id, version, 'undo')` | **solo se ofrece a quien confirmó**; la función de MVP-1 deja anular a cualquiera de la pareja, y eso no cambia | 60 s |
| Gasto con meta (28.10) | `void_transaction` o `void_shared_expense` según el contexto; la anulación de MVP-1 devuelve el uso y, si la meta estaba archivada, la reactiva (`goal_void_reactivate`) | como arriba | 60 s (`goalUndoNotAvailable` o `undoNotAvailable`) |
| Aporte programado | `void_goal_entry(key, entry_id, 'undo')` | solo quien aportó (`member_user_id`), que es la dueña de la regla | 60 s; además, **solo si sus fondos siguen disponibles** (ADR-010; `insufficientMemberFunds`) |

**Autorización.** El toast con «Deshacer» solo aparece en la sesión que confirmó.
La anulación usa la autorización de MVP-1: no se amplía ningún permiso (29.14). La
auditoría es la de un Deshacer de Anotar (`transaction / void / undo` o
`goal_entry / void / undo`), idéntica a la manual (F101-2); el vínculo vigente se
conserva como historia (ADR-016 §7.5).

**Concurrencia dentro de los 6 s.**

- La otra persona edita o anula el gasto compartido: el Deshacer falla con
  `versionConflict` o `transactionVoided`; el toast dice «Ya no se puede deshacer»
  y la lista se recarga con el estado real (si lo anuló ella, la instancia ya está
  en «Por confirmar»).
- La otra persona confirma la misma instancia compartida: no puede, porque está
  confirmada (`occurrenceAlreadyResolved`); tras el Deshacer, sí, ordenada por el
  bloqueo de la regla.
- La dueña usa o retira fondos de la meta antes de deshacer un aporte: la
  anulación falla con `insufficientMemberFunds`, como un Deshacer manual.
- La meta pasa a lograda: la anulación de un aporte sigue permitida (MVP-1 solo
  rechaza `archived`, y archivar exige saldo cero, que el aporte recién hecho
  impide salvo usos intermedios, que ya cubre la fila anterior).
- Mover a Pareja del gasto privado dentro de los 6 s: el Deshacer falla con
  `versionConflict` o `transactionVoided` (el original queda anulado técnicamente);
  la instancia sigue confirmada por el efectivo (FR-018a).

**La ventana de 6 s es de la interfaz**; la del servidor, cuando existe, es de
60 s y cubre la latencia. Un Deshacer que llega tarde no se convierte en
«eliminar»: la pantalla lo da por no disponible. Tras vincular no hay Deshacer (29.14).

**Por qué.** Cumple C-3 «respetando el contrato de anulación correspondiente, las
autorizaciones y la concurrencia», sin cambiar ADR-016, ADR-018 ni MVP-1.

**Descartado.** Una función `undo_confirm_occurrence` que borre el vínculo (los
vínculos son de solo inserción, ADR-016 §12, y el estado D1 ya lo cubre); ofrecer
el Deshacer a las dos personas (la otra no hizo la acción).

## R10 · Aviso exacto con fecha inicial pasada (C-8)

**Decisión del plan.** Son **dos números distintos** y no se mezclan (F141-10):

1. **El aviso previo de C-8**, al crear o al cambiar frecuencia: las posiciones de
   la regla **nueva** con fecha prevista ≤ hoy. La vista previa lo calcula en el
   dominio con `positions(...)` y `today` del servidor (R18). Una regla nueva no
   tiene pausas ni hechos, así que ese número coincide con las pendientes que va a
   tener al crearse. El aviso dice el número y, hasta seis, sus fechas («quedan por
   confirmar: 4 (12 ago, 12 sep, 12 oct, 12 nov)»); con más, el número y la primera
   y la última. La función de crear devuelve el mismo número, contado en SQL sobre
   la misma enumeración; si difiere del de la vista previa (cambio de día entre
   medias), la pantalla de éxito enseña el del servidor.
2. **Los recuentos de «Por confirmar»** (`recurring_pending_counts`, la entrada de
   Recurrentes, la tarjeta de Plan y el módulo de Inicio): el **número de
   instancias elegibles** en estado pendiente, con la precedencia completa de §5
   (omitidas, canceladas, confirmadas, consumidas por pausas, fuera del calendario,
   reabiertas por D1 y P6, reglas archivadas con pendientes por P5). Se calcula
   como `count(*)` sobre **la misma consulta** que alimenta la lista paginada
   `recurring_pending`, sin cursor ni límite. Una prueba pgTAP comprueba, con el
   dataset D-1 a D-7, que el recuento es igual al número de filas que devuelve
   recorrer la lista entera página a página.

**Nada se materializa** (C-8): ni filas de instancias ni movimientos. «Por
confirmar» lista con cursor `(planned_date, rule_id, position)` en páginas de 30.

**Por qué.** Número exacto sin límite funcional, como pidieron los fundadores, y
la errata de 07·2f cuenta 4 (contracts/dataset.md, D-3).

**Descartado.** Un tope de fechas pasadas (cambio de spec, rechazado en C-8);
precondición sobre el número (un cambio de día bloquearía la creación sin
necesidad).

## R11 · El descarte del módulo de Inicio (C-4; P-10)

**Decisión del plan** (dónde se guarda: **D4**; lo demás, aquí).

- Contextos: Yo (las privadas propias; la línea «De la pareja: n, aparte» cuenta
  solo compartidas) y Nosotros (solo compartidas). Cada persona descarta el suyo
  por contexto.
- **La marca es el conjunto de entradas reconocidas, no una fecha** (F141-7). La
  primera versión guardaba el mayor «momento de entrada» y fallaba: Sara descarta
  el 2 de diciembre, crea una mensual que empieza en agosto y aparecen cuatro
  pendientes con fechas anteriores a la marca, y el módulo seguía oculto.
- **Entrada a Por confirmar.** Cada instancia pendiente tiene una **entrada**
  `(rule_id, position, entered_at)`. `entered_at` es el último momento **ya
  ocurrido** en que la instancia pasó a «Por confirmar» (F141-23). **Nunca es una
  fecha prevista que todavía no llegó.** Se calcula así:
  1. **Base**, según por qué está pendiente:
     - **pendiente por D1 o P6** (tiene un vínculo vigente con el movimiento
       efectivo anulado): el `voided_at` de ese movimiento, o el del compartido
       vinculado cuyo Deshacer de Mover a Pareja la reabrió. En los dos casos, el
       movimiento es uno que quien consulta ya ve. Vale aunque su fecha prevista
       sea futura, porque la precedencia de R5 la pone en «Por confirmar» desde la
       anulación;
     - **pendiente porque llegó su fecha**: el mayor entre el inicio de su día
       previsto en Bogotá, que ya llegó porque si no estaría «prevista», y el
       `created_at` de su regla (una regla creada con fechas pasadas).
  2. **Omisión deshecha:** si `unskipped_at` existe y es posterior a la base,
     `entered_at` toma ese valor (**D7, resuelta**: «Sí, que reaparezca
     (Recomendado)», 3 dic 2026).

  Todos los candidatos son momentos pasados: `voided_at`, `created_at` y
  `unskipped_at` se escriben con el reloj, y el inicio del día previsto solo
  cuenta si ya llegó. Una misma instancia que sale de «Por confirmar» y vuelve a
  entrar tiene otra `entered_at`, así que cuenta como entrada nueva.

  **El contraejemplo de F141-23**, que entra en el dataset (D-7, caso E):
  1. una instancia con fecha futura se confirma antes de tiempo;
  2. su movimiento se anula y D1 la reabre, con `entered_at` igual al
     `voided_at`;
  3. Sara descarta el módulo;
  4. omite la instancia y deshace la omisión antes de su fecha. `entered_at`
     pasa a `unskipped_at`, el módulo reaparece;
  5. cuando llega la fecha, la instancia sigue pendiente por D1 y su base no
     cambia, así que el módulo no reaparece otra vez.

  Con el máximo anterior, `entered_at` quedaba en la fecha futura y el paso 4 no
  reactivaba el módulo.
- **Descartar.** `home_pending_module(context)` devuelve los recuentos y la lista
  de entradas visibles en ese momento, opaca para la interfaz. Al descartar, la
  pantalla devuelve esa lista a `dismiss_home_pending(context, entries)`, que guarda
  su **intersección** con las entradas que el servidor ve en ese momento. Así nunca
  se reconoce una entrada que la persona no pudo ver (cambios concurrentes durante
  el descarte) ni una fabricada.
- **Mostrar.** El módulo vuelve si alguna entrada pendiente actual del contexto **no
  está** en el conjunto reconocido. Cubre las recurrencias retroactivas (entradas
  nuevas), una omisión deshecha (D7), una reapertura por D1 o P6 y las instancias
  que llegan a su fecha.
- **Privacidad.** El conjunto vive en la fila privada de su dueña (D4: tabla
  `home_dismissals`, RLS solo de su dueña). Solo contiene entradas que ella ve con
  filtros explícitos: en Yo, sus privadas y, en la línea aparte, las compartidas;
  en Nosotros, solo las compartidas. Nada privado de la otra persona entra, sale ni
  cambia el resultado. Pruebas pgTAP con tres cuentas: el módulo de Tomás es
  idéntico con y sin las programaciones privadas de Sara, en los dos contextos.
- **Tamaño.** El conjunto está acotado por las pendientes visibles en el momento
  del descarte (con D-3 diaria, unas 400 entradas). C-8 no pone un límite a las
  pendientes, así que **la verificación de rendimiento del PR B mide** el tamaño
  del `jsonb` guardado en `home_dismissals` y el de la respuesta de
  `home_pending_module`, con D-3 diaria y con el volumen D-8. Anota los bytes y el
  tiempo junto con ADR-016 P7 y ADR-017 `[V]` 8. Es una medición, no un tope
  nuevo (F141-23).

**Por qué.** Es la regla literal de C-4 («hasta que otra instancia autorizada del
contexto pase a Por confirmar»), y resiste el contraejemplo de F141-7.

**Descartado.**
- Un solo número o una fecha (falla con las retroactivas, F141-7).
- Descartar hasta una fecha fija (no es lo que pidió C-4).
- Calcular el conjunto solo en el servidor al descartar (reconocería entradas que
  la persona no vio).

## R12 · El total de gastos previstos (ADR-017; P-1 a P-3)

**Decisión del plan.**
`public.recurring_expense_total(p_month text, p_context text) returns jsonb` con la
estructura de ADR-017 §4: `included_count`, `fixed_count`, `fixed_minor`,
`range_count`, `range_min_minor`, `range_max_minor`, `unknown_count` (siempre 0 en
gastos), importes como texto y acumulador `numeric`. Incluye solo instancias de
**gasto** en estado prevista o por confirmar con fecha prevista (fijada o calculada)
dentro del mes civil en Bogotá (P1(a)); Yo, solo privadas propias; Nosotros, solo
compartidas (P2(a)); se muestra solo en Recurrentes y su calendario (P3(a)).
`src/domain/recurrences/total.ts` repite el cálculo para la tabla de casos de
ADR-017 `[V]` 4. Presentación b2: fijos y estimados por separado, ausencia sin
cifra.

**Por qué.** El ADR fija la estructura y el filtro; el plan solo nombra la función.

**Descartado.** Calcular el total en el cliente con las instancias del mes (expone
el cálculo a desajustes de paginación).

## R13 · Atajos: entidad, tope y campos (28.6; FR-070 a FR-075)

**Decisión del plan**, que recogerá el ADR corto de los Atajos antes del PR C (D5,
resuelta el 3 dic 2026). Ese ADR puede cambiar el tope.

- **Entidad propia** `juntia_data.capture_presets`: no comparte tabla ni
  funciones con las recurrencias. Un atajo no tiene calendario, estado ni
  instancias; compartir tabla obligaría a excluirlos en cada lectura de lo
  previsto (FR-072).
- Campos de FR-073: tipo, contexto (privado XOR pareja), categoría, importe
  opcional, reparto, pagador y nota; nombre visible. Creado a mano o desde un
  movimiento propio o compartido visible, copiando solo los campos permitidos.
- **Tope** `[P]` del plan: **10 privados por persona y 10 compartidos por pareja**,
  con `check` en la función y prueba de carrera (dos altas simultáneas no superan
  el tope: bloqueo de la pareja o del perfil).
- Anotar carga los atajos con la hoja (como el selector de plan de la 006); sin
  atajos, la fila no existe y el flujo E1–E5 no cambia (US-12).

**Por qué.** Cumple «presets ≠ recurrencias» y un tope bajo que cabe en una fila
horizontal a 390 px.

**Descartado.** Compartir entidad con `recurring_rules` (28.6 lo permitía; mezcla
conceptos que la spec separa); sin tope (FR-075 lo exige).

## R14 · Exportación, borrado de cuenta y restauración

**Decisión del plan.**

**Exportación** (`src/lib/db/export.ts`). `planningMoney` gana cuatro colecciones al
final. Las existentes no cambian: ni sus filas, ni su orden (F103-18).

- `recurrences`: las reglas, con su contexto, su estado derivado y sus versiones.
- `recurrence_pauses`: el **historial efectivo** de pausas (F141-11), que incluye:
  - las filas de `recurring_rule_pauses`;
  - en un aporte programado, la pausa `goal_inactive` **derivada** que todavía no
    tiene fila (ADR-018 §3.2 y `[V]` 4). Se exporta con su inicio derivado,
    `ended_on` vacío y la marca `derived: true`, para que el estado y las posiciones
    consumidas se puedan reconstruir.
- `recurrence_occurrences`: las de fecha ≤ exportación, todas las que tienen hechos
  y las previstas hasta el último día del mes siguiente. Llevan posición, estado,
  fecha y versión, **fijadas** cuando las hay, también tras una omisión deshecha
  (pendiente de ADR-016 para el Plan). Cada una lleva su referencia al movimiento:
  - `movement_ref` apunta al **movimiento efectivo autorizado** de la misma
    exportación (como `outing_ref` en la 006, sin UUID internos). En una instancia
    privada con cadena es T2 o T3, que quien exporta ve; en las demás, el propio
    movimiento vinculado;
  - si el efectivo no está activo, la referencia va a la colección histórica.
- `recurrence_link_history`: la colección histórica aparte. Lleva «anulado en este
  contexto» para lo que quien exporta no puede clasificar, y los vínculos con
  `superseded_at` (R6).

Más adelante, `capture_presets` en el PR C. **`goal_status_events` no se exporta como
colección propia (D6, resuelta: «No (Recomendado)», 3 dic 2026).** El estado de la meta y la historia efectiva de pausas ya salen (plan.md, D6).

**Borrado administrativo**: la tabla de ADR-016 §13, más `goal_status_events` (con
`goal_id`) y, en sus PR, `home_dismissals` y `capture_presets`. Ninguno de los
triggers nuevos se suspende si C1 lo confirma. **Cada PR con tablas nuevas tiene su
gate completo** (F141-12), con los mismos elementos que A1:

- alcance y recuento (`scope.sql`);
- cierre (`closure.sql`);
- bloqueos con `lock_timeout`;
- orden de borrado;
- columnas que nombran personas;
- la consulta independiente de la fase 3 de `run.mjs`;
- `check-invariants.sql`;
- `specs/005-gate-mvp-1/contracts/account-deletion.md`;
- el ensayo en `account-deletion.test.ts`.

La guardia operativa (plan.md, paso 7) no se levanta hasta que ese PR esté mergeado,
su ensayo en verde y `closure.sql` ejecutado en producción sin paradas.

**Restauración** (F141-5). `scripts/order-restore-data.mjs` rechaza cualquier tabla
que no esté en su inventario (`tableOrder`), así que cada PR amplía el restaurador
con sus tablas.

- **Orden de carga.** En A1:
  - `goal_status_events`, después de `savings_goals` y de `goal_ledger_entries`;
  - `recurring_rules`, `recurring_rule_versions`, `recurring_rule_pauses` y
    `recurring_occurrences`, después de las metas;
  - `recurring_occurrence_links`, después de `transactions` y de
    `goal_ledger_entries`.

  Todas van antes de `audit_events`. En B, `home_dismissals`, después de
  `profiles`. En C, `capture_presets`, después de `categories` y de `groups`.
- **Historiales protegidos, sin suspender ningún trigger nuevo ni duplicar
  eventos.** Antes de A1 queda definido así:
  - la carga solo **inserta**, y los triggers nuevos de transición y de la raíz
    solo actúan en `update` o `delete`;
  - el trigger de compatibilidad del vínculo comprueba solo lo **estático** (tipo,
    contexto, meta y aportante, ADR-016 §11). Por eso acepta los vínculos
    históricos a movimientos anulados. Que el movimiento esté activo y su fecha sea
    ≤ hoy lo comprueban las funciones (§7.4), no el trigger;
  - `goal_status_events` se carga tal cual desde el respaldo, sin regenerarse:
    - la carga de `savings_goals` es un `insert`, que no dispara el trigger
      `after update`;
    - `goal_void_reactivate` ya se suspende durante la carga
      (`supabase/restore/planning-load-start.sql`), así que ninguna reactivación
      fabrica un evento;
    - la tabla solo exige la clave `(goal_id, goal_version)`; el crecimiento
      estricto se comprueba en la función que registra el evento, no en la carga,
      y no hace falta ordenar las filas.
- **Vía administrativa para el ancla histórica** (F141-20). El trigger del ancla
  (R20) exige, al insertar una regla, que la meta esté `active` y que el ancla sea
  igual a su versión actual. Una regla de aporte restaurada no cumple eso si su
  meta ya está lograda o archivada, o si la meta avanzó después de la última
  reanudación. Por eso:
  - **`supabase/restore/recurring-load-start.sql`**, nuevo, igual que
    `planning-load-start.sql`. Fija en la transacción de la carga el indicador
    local `juntia.restore_load = 'on'` con `set_config(..., true)`;
  - el trigger acepta el ancla histórica **solo si se cumplen las dos
    condiciones**:
    - `current_user` es el dueño de la tabla, que la app no puede asumir (ningún
      rol de la app es miembro);
    - el indicador está activo.

    Aun así, sigue exigiendo lo que vale siempre: el ancla solo en reglas de
    aporte y nunca mayor que la versión de la meta;
  - **no es una suspensión**: el trigger sigue activo y aplica todas sus reglas
    fuera de esa carga. Un `set_config` desde la app no sirve, porque la app
    nunca corre como dueño. Las programaciones nuevas sobre una meta inactiva se
    siguen rechazando;
  - `check-invariants.sql` comprueba, antes del COMMIT:
    - el ancla ≤ la versión de su meta;
    - ninguna regla de aporte sin ancla;
    - el indicador ya no está activo al terminar.
  - **Ensayo con una regla de aporte real del dataset** (D-5): la meta «Viaje»
    lograda después de dos aportes confirmados, y otra meta archivada y
    reactivada con `goal_void_reactivate`. El ensayo:
    1. hace el respaldo, borra y restaura;
    2. comprueba que el ancla, las pausas, la pausa derivada abierta, «Por
       confirmar» y el calendario de esas reglas son idénticos a los de antes;
    3. comprueba que, después de la carga, `create_recurring_rule` sobre la meta
       lograda sigue fallando con `goalNotOpen`, y que un `insert` directo como
       `juntia_writer` con el indicador activo también falla.
- **Invariantes.** `check-invariants.sql` gana estos:
  - un vínculo vigente por instancia;
  - un vínculo por movimiento;
  - compatibilidad estática;
  - una pausa abierta por regla;
  - el ancla ≤ la versión de su meta;
  - las versiones de los eventos ≤ la de su meta;
  - ningún evento de una meta inexistente.
- **Ensayos.** Cada PR los ejecuta:
  - `12_restore_schema.test.sql` y el inventario;
  - `restore-planning.test.ts` ampliado con una meta archivada que tuvo un uso
    anulado y reactivado, comprobando que el número de eventos y la versión de cada
    meta son idénticos a los del respaldo;
  - `restore-drill.sh`, con recuento y huella de las tablas nuevas.
- **Si el ensayo demuestra que hace falta suspender algún trigger nuevo**, se para:
  como en la 006, una suspensión durante la carga necesita una autorización
  expresa de los fundadores (AGENTS §17).

**Por qué.** Es lo que ADR-016 §13 y ADR-018 «Consecuencias» piden, y lo que la 006
aprendió con su protocolo de restauración.

**Descartado.**
- Exportar solo reglas: no reconstruye el calendario con P7.
- Regenerar los eventos de Metas al restaurar: duplicaría o inventaría historia.

## R15 · Migraciones y despliegues: primero la base, después el código

**Decisión del plan.** Como en la 006 (R18): cada migración es aditiva y se aplica y
verifica en producción **antes** del merge del PR que la usa. La aplica el gestor.
El código de `main` sigue funcionando con el esquema nuevo porque ninguna función de
MVP-1 cambia y ninguna vista existente gana columnas. El trigger de
`goal_status_events` empieza a registrar al aplicarse; la siembra cubre lo
anterior. Guardia del borrado administrativo: plan.md, paso 7.

**Copia y «sí» antes de cada migración** (FR-065 de la 005; decisión 32.4;
F141-6). El protocolo vale para cada una de las **cinco** migraciones (tres de A1,
una de B y una de C):

1. **Comprobación de solo lectura** de que producción no tiene datos reales: la
   consulta del caso 002-T097, con su salida pegada en el PR.
2. **Sin datos reales:** se registra «no hay copia, lo esperado» (32.4).
   **Con el primer dato real, la copia es obligatoria** antes de migrar, y su
   verificación va en el PR.
3. **El «sí» de un fundador antes de cada paso de escritura** en producción. El
   «Sí, sin copia» de Planes se limitó a sus dos migraciones (maestro, desviaciones
   ratificadas el 2 de diciembre de 2026) y **no se reutiliza**.
4. Aplicar, verificar (`supabase migration list` y las comprobaciones de catálogo
   del PR) y solo entonces hacer el merge.

**Por qué.** Sin ventana con código desplegado contra un esquema que no existe.

**Descartado.** Merge primero (rompería producción hasta aplicar).

## R16 · Concurrencia: auxiliares y órdenes

**Decisión del plan.**

- Auxiliar nuevo `juntia_private.lock_recurring_rule(p_rule_id) returns
  juntia_data.recurring_rules` (`select … for update`), que da `recurrenceNotFound`
  si quien llama no la ve. Se reutilizan `lock_active_couple` y
  `lock_planning_goal`.
- Órdenes: la tabla de ADR-016 §14 con la nota de ADR-018 (reglas de aporte:
  pareja si la meta es compartida → meta → regla → instancias, en toda operación
  que depende del estado de la meta). Las instancias se bloquean por
  `(rule_id, position)` en orden creciente de posición.
- Pruebas en `tests/integration/recurrences-races.test.ts` con
  `tests/integration/support/locked-race.ts`: las de ADR-016 P9 y ADR-018 `[V]` 5,
  incluida la reanudación que espera de verdad el bloqueo de la meta alrededor de
  la medianoche de Bogotá. Esa prueba no inyecta ninguna hora (R18): es el ensayo
  real de A1 en `juntia-dev` descrito en R18 (F141-29).

**Por qué.** El ADR fija los órdenes; el plan solo nombra el auxiliar.

**Descartado.** `pg_advisory_xact_lock` por regla (no bloquea la fila frente a
lecturas `for update` de otras funciones).

## R17 · Pruebas y E2E

**Decisión del plan.** Las capas de [contracts/ci.md](contracts/ci.md). Cada
invariante va a su capa (ADR-011): fechas y estados en el dominio; privacidad en
pgTAP con tres cuentas (Sara, Tomás y Ana, como la 006); idempotencia,
concurrencia y equivalencia en integración. La spec E2E es `recurrences.e2e.ts`, en el sexto hueco (D3, resuelta).

**Prueba de equivalencia de F101-2** (nota de la spec para el Plan): en
integración, `recurrences.test.ts` compara para Tomás (vistas, exportación byte a
byte con la fecha fijada, errores y `goals_overview.last_contribution_at`) un aporte
manual de Sara y el mismo aporte confirmado desde su programación privada.

## R18 · «Hoy» y la zona horaria

**Decisión del plan.**

- **Escrituras.** Las funciones de escritura llaman a un auxiliar
  `juntia_private.today_bogota()`, que solo ejecuta `juntia_writer`. Devuelve
  `(clock_timestamp() at time zone 'America/Bogota')::date`.
- **Lecturas.** Las lecturas de `public` escriben esa misma expresión en su cuerpo
  y no llaman al auxiliar, así que no hace falta ningún `execute` nuevo (R3).

**El reloj de producción no lee ninguna sustitución** (F141-15, F141-24).

- Versiones anteriores, descartadas:
  - la primera leía el parámetro de sesión `juntia.test_today`. Cualquier sesión
    puede fijar un parámetro personalizado;
  - la segunda leía una tabla `juntia_private.test_clock`. Pero su dueño puede
    insertar en ella, así que nada garantiza físicamente que siga vacía en
    producción.
- **Ahora no hay sustitución en la base.** Ni la tabla ni el parámetro existen.
  Ninguna función lee nada más que `clock_timestamp()`. Una prueba pgTAP compara
  la definición de `today_bogota()` y de cada lectura con la expresión canónica,
  leída con `pg_get_functiondef()` y `pg_get_viewdef()`, no con `prosrc` (F141-30).
- **El arnés controla las fechas con datos, no con el reloj.**
  - Los fixtures de SQL e integración se construyen **relativos al día real** de
    la base. El arnés lee `today_bogota()` una vez al empezar, como dueño, y
    calcula desde ahí las fechas previstas, efectivas y de inicio, por ejemplo
    «hoy + 1» para una fecha efectiva futura.
  - Si al terminar el día de la base cambió (la prueba cruzó la medianoche de
    Bogotá), la prueba falla con un mensaje explícito y se repite. No da un falso
    verde.
  - El dominio en TypeScript recibe `today` como argumento, como
    `src/domain/outings/suggest.ts`. Ahí se prueban todos los casos de calendario
    con fechas fijas, incluidos los bisiestos.
- **Cómo se controla `occurred_at` en los casos de medianoche** (ADR-018 `[V]` 4).
  `clock_timestamp()` no lo controla ninguna fecha inyectada, así que las pruebas
  no cambian el reloj: fijan los **datos**.
  - El arnés, como dueño de la tabla, inserta en `goal_status_events` los eventos
    de la meta con el `occurred_at` exacto que necesita el caso:
    - 23:59:59.999 de ayer en Bogotá;
    - 00:00:00.000 de hoy;
    - 00:00:00.001 de hoy.
  - Esas inserciones usan la vía del borrado y la restauración, como dueño, que no
    está abierta a la app.
  - Después, la prueba llama a la RPC pública de reanudar y comprueba en qué día
    empieza la pausa derivada y qué posiciones consume.
  - El evento que genera el trigger en uso normal se prueba aparte. Se comprueba
    que su `occurred_at` está entre dos lecturas de `clock_timestamp()` tomadas
    antes y después.
- **Ensayo real de medianoche en `juntia-dev`** (ADR-018 `[V]` 4, F110-10;
  F141-29). Fijar el `occurred_at` de los eventos no demuestra que la RPC lea el
  reloj **después** de obtener el bloqueo de la meta. Por eso A1 conserva las dos
  comprobaciones: la de datos, en la CI ordinaria, y un ensayo específico, aparte
  de la CI.
  - **Quién y cuándo:** el gestor lo lanza a mano en `juntia-dev`, unos minutos
    antes de las 00:00 de Bogotá, con el script del PR A1
    `tests/rehearsals/resume-midnight.ts`. No corre en la CI, porque depende de
    la hora real.
  - **Qué hace, sin reloj artificial:**
    1. la sesión A bloquea la meta a las 23:59 de Bogotá, como dueño y con
       `for update`. En las dos primeras variantes la regla de aporte está
       pausada; en la tercera no tiene pausa manual, y A llama además, en esa
       misma transacción, a las RPC públicas de MVP-1 (ver abajo);
    2. la sesión B llama a la RPC pública de reanudar y **espera de verdad**,
       comprobado en `pg_locks`;
    3. A mantiene el bloqueo hasta pasada la medianoche y después lo suelta. Hay
       tres variantes:
       - sin cambios;
       - A logra la meta;
       - **el contraejemplo de F110-10** (ADR-018, «la medianoche con espera
         real»; F141-32, F141-33). Solo usa transiciones que MVP-1 ya tiene:
         aportar no completa una meta (`goal_entry_write`), completar exige
         `complete_goal` (`goal_write`), y `goal_void_reactivate` solo reactiva
         una meta **archivada** cuando se anula un asiento `usage`. El recorrido:
         1. punto de partida: meta activa en la versión v, con saldo consumido por
            un gasto financiado con la meta (asiento `usage`) y una regla de aporte
            vigente, sin pausa manual, con el ancla en v;
         2. antes de las 00:00, A abre una transacción con la conexión de pruebas
            de `tests/integration/support/sql.ts`. Como dueño toma el bloqueo de la
            meta con `select … for update`, y en la misma transacción pasa al rol
            `authenticated` con la identidad de la dueña para llamar a las RPC
            públicas de MVP-1;
         3. B pide reanudar antes de la medianoche y queda esperando el bloqueo;
         4. pasada la medianoche, A **archiva** la meta: evento `archived`, versión
            v + 1, con `occurred_at` del día nuevo;
         5. A anula el gasto financiado. Se anula el `usage`, y
            `goal_void_reactivate` reactiva la meta: evento `active`, versión
            v + 2;
         6. A confirma. B obtiene el bloqueo, lee el estado **después** de
            obtenerlo, encuentra la pausa `goal_inactive` derivada abierta por el
            evento v + 1, la materializa y la cierra, y pone el ancla en v + 2.
    4. B termina.
  - **Lo que debe salir:**
    - sin cambios, la pausa se cierra en la **fecha nueva** y el ancla toma la
      versión leída tras la espera;
    - con la meta lograda, B falla con `goalNotOpen` y no cambia nada;
    - la fecha de cierre de la pausa y la de inicio del día leído son las del día
      nuevo, posteriores a la medianoche;
    - en el contraejemplo de F110-10:
      - los dos eventos, `archived` (v + 1) y `active` (v + 2), tienen
        `occurred_at` posterior a la medianoche, y B empezó a esperar antes;
      - `started_on = ended_on` = el día nuevo: una pausa de duración cero, como
        en el ejemplo de ADR-018 §3.2, que no consume posiciones;
      - el ancla queda en v + 2, la versión leída después del bloqueo, y no en v
        ni en v + 1;
      - ninguna posición cambia de estado por error. La lista de «Por
        confirmar» y el calendario de la regla se capturan antes y después, y no
        hay diferencia salvo la pausa materializada.
  - **Evidencia:** la salida, con las horas de bloqueo, espera y fin, va pegada
    en el PR A1. Sin esa salida, ADR-018 `[V]` 4 no se cierra.
  - **En producción no hay ningún reloj artificial.** El ensayo usa la hora real
    de `juntia-dev`.
- **Prueba desde las RPC públicas.** En pgTAP, como `authenticated`:
  - `set juntia.test_today = '2030-01-01'` y `set_config(...)` no cambian lo que
    devuelven `confirm_expense_occurrence` (con una fecha efectiva futura) ni
    `recurring_pending`;
  - no existe ninguna tabla ni función de sustitución del reloj (catálogo).

**Por qué.** FR-012b, la ventana de sugerencias, R10 y los casos de medianoche de
ADR-018 `[V]` 4 dependen del día civil. Así, la producción no tiene ninguna vía para
cambiarlo.

**Descartado.**
- `current_date`: usa la zona del servidor.
- Falsear el reloj del sistema en CI.
- Sustituir el reloj con una tabla o un parámetro de la base (versiones anteriores).
- Que el arnés reemplace `today_bogota()` con `create or replace`: dejaría
  `juntia-dev` con un reloj distinto si una prueba no lo restaura, y las lecturas
  no lo usan.

> **Para el revisor:** el reloj ya no tiene ninguna parte que pueda afectar a
> producción. No hay sustitución en la base. Las pruebas lo comprueban con
> `pg_get_functiondef()`, `pg_get_viewdef()` y el catálogo.

## R19 · Lo que ADR-016 deja «pendiente para el Plan»

**Decisión del plan.**

- **Cambiar frecuencia con c = 0** (la anterior aún no llegó a su primera fecha):
  la anterior se **elimina** (no tiene historia) y la nueva arranca por omisión en
  la **fecha inicial de la anterior**, editable en el mismo paso antes de
  confirmar. Así la persona no pierde la fecha que eligió.
- **N′ = 0**: la vista previa dice que el resultado es finalizar la anterior **sin**
  regla nueva y ofrece dos acciones: «Finalizar sin nueva» o ampliar N. La función
  recibe `p_allow_no_successor boolean`; sin él, `frequencyChangeEmpty`.
- **Eliminar una regla sin historia**: la vista previa (`recurring_end_preview`)
  nombra las pendientes calculadas que desaparecen; no hay lista que cancelar,
  pero la precondición de R7 sigue aplicando sobre esa lista.
- **Exportación con P7 (a)**: R14.

**Por qué.** Son los cuatro puntos que el ADR deja al Plan, con el comportamiento
menos sorprendente para la persona.

**Descartado.** Arrancar la nueva «hoy» con c = 0 (cambia la fecha que la persona
eligió sin decírselo).

## R20 · Escritura protegida de la historia de la meta y del ancla (ADR-018 §3.1; F141-8)

**Decisión del plan.** ADR-018 fija las garantías; esto es el mecanismo físico.
Toma de `juntia_outing_relay` (la 006) la idea de un rol sin login dueño de una sola función, pero **sin heredar `juntia_writer`**: cada rol tiene solo los permisos que se listan aquí (F141-21).

**Historia de estados (`goal_status_events`).**

- **Rol `juntia_goal_history`.**
  - Es `NOLOGIN`, `NOBYPASSRLS` y no tiene miembros en el estado final. El
    migrador solo es miembro mientras transfiere la propiedad, dentro de la misma
    migración.
  - **No hereda `juntia_writer`**: no se le concede como miembro, a diferencia de
    `juntia_outing_relay` en la 006 (F141-21).
  - **Permisos mínimos, todos explícitos:**
    - `usage` sobre `juntia_data` y sobre `juntia_private`. El `create` sobre
      `juntia_private` solo dura lo que la transferencia de la propiedad, y se
      revoca en la misma migración;
    - `insert` sobre `goal_status_events`, y nada más. No lee `savings_goals`:
      la función usa `NEW` y `OLD`, que le da el trigger;
    - RLS en `goal_status_events`: una política
      `for insert to juntia_goal_history with check (true)`, la única para ese
      rol. El trigger ya restringe qué fila se inserta;
    - nada sobre `recurring_*` ni sobre otra tabla.
- **Función de trigger `juntia_private.record_goal_status_event()`.**
  - Es `security definer`, propiedad de ese rol, con `set search_path = ''`.
  - No tiene `execute` para nadie: `revoke all … from public`, y ningún `grant`.
  - Solo la invoca el trigger.
  - Inserta `(goal_id, NEW.version, NEW.status, clock_timestamp())` cuando
    `OLD.status is distinct from NEW.status`.
- **Trigger nuevo `before update` sobre `savings_goals`, `goals_guard_version`.**
  Es independiente de `goals_guard_transition`, que no se toca. Rechaza:
  - cualquier `update` con `NEW.version < OLD.version`, aunque no cambie el estado;
  - un cambio de `status` con `NEW.version <= OLD.version`.

  Así el cursor crece de forma estricta en cada evento, y la clave
  `(goal_id, goal_version)` impide que dos eventos compartan versión. No cambia
  ninguna función de MVP-1: todas incrementan `version` al cambiar el estado. La
  regresión `13_goals` lo comprueba.
- **Sin cambios posteriores.** `authenticated`, `juntia_writer` y
  `juntia_goal_history` no tienen `update`, `delete` ni `truncate`. Un trigger
  rechaza `update` y `delete` salvo para el dueño de la tabla, que solo los hace en
  el borrado de cuenta.
- **Pruebas** (`15d_goal_status_events`):
  - inserción directa como `authenticated` y como `juntia_writer`: rechazada;
  - `update` que baja `version` sin cambiar el estado: rechazado;
  - cambio de estado sin incremento: rechazado, sin evento y sin cambiar la meta;
  - catálogo del rol, de sus membresías y de quién tiene `execute` sobre la
    función.

**Ancla (`recurring_rules.goal_ack_version`; F141-21).**

- **Sin función que solo «avance» el ancla.** La primera versión exponía
  `advance_goal_ack(rule_id, new_version)` a `juntia_writer`. Así se podía avanzar
  el ancla sin cerrar la pausa, y revisar `pg_proc.prosrc` no impide nada en
  ejecución. Se sustituye por una sola operación completa.
- **En la creación**, el ancla va en el propio `insert` de la regla. Eso vale para
  `create_recurring_rule` y para la regla nueva de `change_recurring_frequency`.
  El trigger exige, al insertar, que la meta esté `active` y que el ancla sea
  **igual** a su versión actual. Así una regla nueva no puede nacer con un ancla
  inventada (ADR-018 §3.1, punto 3).
- **En la reanudación**, la operación es
  `juntia_private.resume_goal_contribution(rule_id)`:
  - es `security definer`, propiedad del rol `juntia_recurring_anchor`, con
    `set search_path = ''`, y `execute` solo para `juntia_writer`. Solo la llama
    `resume_recurring_rule`;
  - **hace todo lo de ADR-018 §3.1, punto 4, en la misma transacción**:
    1. **toma los bloqueos por una vía protegida, siempre, antes de leer nada**
       (F141-28). Llama a `juntia_private.lock_goal_resume(rule_id)`, un
       auxiliar nuevo:
       - es `security definer`, propiedad de `juntia_writer`, que ya tiene los
         privilegios para bloquear;
       - su único `execute` es para `juntia_recurring_anchor`;
       - **no escribe nada**: solo bloquea en el orden de ADR-018 §3.1 y R16:
         pareja si la meta es compartida, meta, regla e instancias. Para pareja
         y meta reutiliza `lock_planning_goal`, después `lock_recurring_rule`, y
         las instancias y las pausas van por posición creciente;
       - devuelve `status` y `version` de la meta, **leídos después** de obtener
         su bloqueo.

       Así el rol del ancla no recibe ningún privilegio de escritura sobre
       `savings_goals`, y nadie puede reanudar sin ese orden. Ni siquiera una
       invocación directa: la función empieza siempre por ese auxiliar. Si
       `resume_recurring_rule` ya tenía los bloqueos, volver a tomarlos en la
       misma transacción no espera;
    2. exige, **con la meta ya bloqueada**, que la regla sea de aporte, que la meta
       esté `active` y que haya algo que reanudar: una pausa manual abierta o una
       pausa `goal_inactive` derivada abierta. Si no, rechaza (`goalNotOpen` o
       `recurrenceNotEditable`) sin cambiar nada;
    3. cierra la pausa manual abierta, o materializa la derivada con su
       `started_on` (§3.2) y la cierra hoy;
    4. pone `goal_ack_version` igual a la versión actual de la meta, leída
       después de bloquearla.
  - No recibe la versión como parámetro, así que no hay valor que falsificar.
- **Trigger `before insert or update` sobre `recurring_rules`.** Es la defensa en
  ejecución y no depende de quién llama. Su función es **`security invoker`**:
  conserva el contexto de quien llama. Si fuera `security definer` del dueño,
  `current_user` siempre sería el dueño y la excepción de restauración (F141-20)
  se abriría a cualquiera. A1 lo comprueba en el catálogo (`prosecdef = false`)
  y con la prueba de que un `insert` como `juntia_writer` con el indicador activo
  falla (F141-28). Rechaza que el ancla:
  - retroceda;
  - supere la versión actual de la meta;
  - aparezca en una regla que no es de aporte;
  - cambie sin que la meta esté `active`;
  - cambie mientras la regla siga teniendo una pausa abierta. La función cierra
    la pausa **antes** de mover el ancla, en la misma transacción. Por eso el
    trigger impone que no se puede avanzar sin cerrar.
  - **Única excepción:** al insertar, en la carga de restauración como dueño de
    la tabla y con el indicador `juntia.restore_load`, acepta un ancla histórica
    con la meta inactiva (R14, F141-20).
- **Rol `juntia_recurring_anchor`.** Es `NOLOGIN` y `NOBYPASSRLS`, no tiene
  miembros en el estado final y **no hereda `juntia_writer`**. Sus permisos
  mínimos, todos explícitos:
  - `usage` sobre `juntia_data` y `juntia_private`. El `create`, solo durante la
    transferencia de la propiedad;
  - `select (id, group_id, owner_user_id, status, version)` sobre `savings_goals`,
    sin ningún privilegio de escritura;
  - `select (goal_id, goal_version, status, occurred_at)` sobre
    `goal_status_events`;
  - `select` sobre `recurring_rules`, y `update (goal_ack_version)` como único
    privilegio de escritura sobre esa tabla;
  - `select` e `insert` sobre `recurring_rule_pauses`, y
    `update (ended_on, ended_by)`;
  - `execute` sobre `juntia_private.current_uid()`, `today_bogota()` y
    `lock_goal_resume` (F141-28). Ninguno de esos tres escribe;
  - RLS: políticas propias en esas cuatro tablas, del mismo alcance que las de
    `juntia_writer`: las filas de quien llama o de su pareja activa.
- **`juntia_writer` no tiene `update` sobre `goal_ack_version`.**
- **Pruebas** (`15a_recurring_tables`):
  - `update` directo del ancla como `juntia_writer`: rechazado por privilegios;
  - **invocación directa** de `resume_goal_contribution` como `juntia_writer`
    (prueba negativa). Sin pausa que reanudar, se rechaza sin cambios. Con
    pausa, el resultado es siempre la reanudación completa: pausa cerrada y
    ancla igual a la versión de la meta. Nunca queda el ancla avanzada con la
    pausa abierta;
  - `authenticated` no puede ejecutarla;
  - **orden de bloqueo** (F141-28; `recurrences-races.test.ts`). Una sesión tiene
    bloqueada la meta y la reanudación, por la RPC pública o por invocación
    directa, **espera de verdad** (se ve en `pg_locks`). Si la otra sesión logra
    la meta y confirma, la reanudación falla con `goalNotOpen` y sin cambios. Si
    revierte, la reanudación termina con la versión leída después de la espera.
    Lo mismo pasa con la pareja bloqueada. Ninguna reanudación avanza sin haber
    obtenido pareja, meta, regla e instancias en ese orden;
  - `lock_goal_resume` solo la pueden ejecutar `juntia_recurring_anchor` y su
    dueño, y no escribe nada: el recuento de filas no cambia;
  - la función del trigger del ancla es `security invoker` (catálogo);
  - las cinco escrituras incorrectas del trigger se rechazan sin alterar el
    historial, también como dueño del rol del ancla;
  - consulta del catálogo: los dos roles no son miembros de `juntia_writer` ni
    de nadie, y sus privilegios coinciden exactamente con la lista de arriba.

**Por qué.** ADR-018 §3.1 pide privilegio mínimo y prohíbe que un dueño sin
restricciones o `juntia_writer` escriban la historia. Un trigger `after update of
status` sin rol propio no basta: correría con los privilegios de quien actualiza
la meta.

**Descartado.**
- Dar `insert` sobre `goal_status_events` a `juntia_writer`: cualquier función
  expuesta podría fabricar eventos.
- Una variable de sesión que autorice el ancla: es falsificable.
- Una función `advance_goal_ack(rule_id, new_version)` para `juntia_writer`: avanza
  el ancla sin cerrar la pausa, y comprobar `prosrc` no impide nada en ejecución
  (F141-21).
- Que los roles nuevos hereden `juntia_writer`, como `juntia_outing_relay`: les
  daría todos sus privilegios.

## Lo que no necesita investigación

- Formato de importes como texto y `numeric` (ADR-013 §4; ya en P0).
- Copy y palabras prohibidas (GLOSSARY §9, BRAND §4; las mismas comprobaciones de
  la 006).
- Movimiento reducido, 200 % y `AppIcon` (patrones de P0).
