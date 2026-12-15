---

description: "Lista de tareas de la especificación 007 · Recurrentes y calendario (MVP-2)"
---

# Tasks: 007 · Recurrentes y calendario (MVP-2)

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta.

**Input**: `specs/007-recurrentes-calendario/`:
- [spec.md](spec.md), con Q1–Q19 y D1–D7 de la revisión F101, y los comps aprobados con P-1 a P-14 y C-1 a C-8 (29.14; [design-comps.md](design-comps.md));
- [plan.md](plan.md), [research.md](research.md) (R1–R20), [data-model.md](data-model.md), [quickstart.md](quickstart.md) y [contracts/](contracts/): PR #141, mergeado en `0b1fb13` con el GO de la revisión adversarial F141 en la **ronda 6** (las correcciones, en las rondas 1 a 5; F142-12), y D1–D7 del Plan resueltas por los fundadores el 3 de diciembre de 2026;
- ADR-016, ADR-017 y ADR-018, aceptados (29.11 a 29.13).

**Prerequisites**: plan.md, spec.md, research.md, data-model.md y contracts/.

**Status**: Draft — fase Tasks. No avanza a Implement sin el merge de su PR documental (ADR-012 §3.1).

**Cómo se escribió.** A mano, por encargo del gestor, con la estructura y el nivel de detalle de `specs/006-planes/tasks.md`, porque `/speckit-tasks` no se puede invocar desde un agente (`disable-model-invocation`). Por eso no aplica el procedimiento `speckit_identity`/`speckit_check` de `AGENTS.md` 14b. El paso 1 de «Orden de ejecución» del plan decía «invocado por una persona con `/speckit-tasks`»: el contenido es el mismo y la diferencia es solo de herramienta.

**Los ID siguen el orden de ejecución efectivo.** Cada prueba va antes de la implementación que la pone en verde, y las escrituras de cada migración van juntas, para poder ejecutarla completa. Los ID con letra (T077a, T092a, T110a) se añadieron en la revisión F142 para no renumerar: van justo después de la tarea cuyo número llevan.
- El **PR A1** (base de datos, seguridad y dominio) no se organiza por historias, sino por capas: la sonda C1–C3, las pruebas en rojo, las tres migraciones completas y en orden, el dominio, los adaptadores, los scripts y la validación. Cada tarea lleva la etiqueta `[USn]` de la historia que sirve.
- El **PR A2** (pantallas del núcleo, apilado sobre A1) va por historias, en orden de prioridad, con las pruebas de componentes antes que cada componente.
- El **PR B** (calendario y avisos, apilado sobre A2) lleva su migración (`home_dismissals`, D4) y después US3 y US8.
- El **PR C** (Atajos, sobre A1) empieza solo con el ADR de los Atajos aceptado (D5). Se puede desarrollar en paralelo con A2 y B, pero su producción va la última, después de B.2 (F142-7).

**Quién**: cada tarea nombra a su responsable.

- **Agente**: la sesión que implementa el PR A1, A2, B o C, a partir de este archivo mergeado.
- **Gestor**: la sesión que coordina. Pide las revisiones de GPT, marca los PR como listos (eso lanza el gate), lanza los runs a mano, aplica las migraciones de producción con el «sí» de un fundador y registra la evidencia.
- **Fundadores**: «los dos», «un fundador» o «Alejandro», según la tarea.

**Las tareas no deciden y no amplían el alcance.** Si una no se puede cumplir sin decidir algo que no está en la spec, el plan, los ADR o sus contratos, la implementación se detiene y lo reporta (`AGENTS.md` 17). Nada de lo que el plan cerró se reabre aquí.

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio de
aceptación va en **la capa más baja que puede detectar su fallo**
(`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que
cubre. **No** se genera un contract test por endpoint ni por interfaz: una
tarea de test que contradiga la matriz de capas está mal (ADR-012 §4). La
auditoría está en el [Anexo A](#anexo-a--auditoría-de-las-tareas-de-test-adr-012-4).

**Specs E2E que añade este slice (obligatorio)**: **1**, `tests/e2e/recurrences.e2e.ts`, en el PR B (D3, «Sí, las dos (Recomendado)»; FR-093; Q19). Ocupa el sexto hueco: el total pasa de 5 a **6, el tope**, sin aumentarlo (28.13). Consecuencia: el Presupuesto integral tendrá que caber en las suites existentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable con las demás `[P]` **de su grupo**:
  - archivos distintos y sin dependencias entre ellas;
  - sin competir por `juntia-dev`, por el mismo checkout, servidor o puerto, ni por un run de CI.

  **Dos tareas que escriben en el mismo archivo nunca llevan `[P]` entre sí**, y una tarea que usa `juntia-dev`, compila, sirve la app o lanza CI tampoco.
- **[Story]**: historia de la spec (US1…US9). Las tareas transversales no llevan etiqueta.
- Cada tarea empieza por **(PR A1 · agente)**, **(PR A2 · agente)**, **(PR B · agente)**, **(PR C · agente)**, **(gestor)** o **(fundadores)**, y termina con **Cumple**: los FR, SC, ADR, decisiones o hallazgos que aplica, y con **Depende de** si no basta con el orden de los ID.

## Reglas que aplican a todas las tareas

1. **Prueba primero y en rojo** (`docs/TESTING.md` §4 y §6). Cada test copia como comentario el criterio literal que cubre, con su referencia. Las pruebas de comportamiento que ya existe (regresión de MVP-1, exportación actual) pasan desde el principio; su capacidad de detectar el fallo se demuestra rompiendo el código a propósito en local, sin commitearlo, y se dice en la descripción del PR.
2. **Cada PR pasa por `juntia-dev` antes de cada push** (decisión 18): mientras se itera, solo las pruebas afectadas (`npm run test:db:dev`, `test:integration:dev`, `e2e:dev -- <archivo>`), y **`npm run e2e:dev` completo antes de cada push**, con su guardia y un solo agente a la vez. **La salida de esa iteración no es evidencia**: sirve para decidir si se sigue. Hay dos clases de evidencia, y ninguna sustituye a la otra (F142-12):
   - **la que acredita la CI**, sobre el HEAD final con GO: pgTAP, integración, dominio, componentes, E2E, accesibilidad, borrado y restauración. Es la evidencia definitiva de C1–C3 y de las `[V]` automatizables;
   - **las evidencias locales exigidas**, que la CI no puede producir y que se pegan en la descripción del PR antes del GO: la salida de las sondas C1–C3 (T001–T003, que deciden cómo se construye; su PASS definitivo sigue siendo el gate, T007 y T010); el ensayo real de medianoche (T046); las capturas comparadas con los comps y las verificaciones visuales (T079, T095, T112); y el rendimiento de laboratorio (T093). Sin ellas el GO no se pide, aunque la CI esté en verde. Las salidas de producción (T049, T098, T115) también son locales y exigidas, pero van después del GO y del gate, y se pegan en el PR antes del merge.
3. **Cada PR va por GPT → GO → listo.** El PR se abre en borrador y se revisa en borrador con la revisión adversarial de GPT. Con el GO sobre el HEAD final, el gestor lo marca listo, lo que lanza **una** pasada del gate. Las correcciones de una ronda van en **un solo push**.

   *Nota del cierre (9 dic 2026), sin reescribir las reglas 2 y 3:* desde el 5 dic rige P1–P8 (el gestor marca listo el candidato final antes de la revisión de GPT; ADR-011 §10), y desde el 8 dic los PR van por parte funcional completa, con la documentación de cierre dentro y una pre-revisión adversarial del gestor antes de cada brief (Alejandro, literal: «sigamos con revision externa pero entonces agrupar mas grandes los prs y ser mas detallistas»). Registro en [evidence.md](evidence.md), sección 8.
4. **Ningún agente de implementación lanza CI** (`AGENTS.md` 15a). El gestor sí: marca cada PR como listo y lanza a mano los runs que este archivo nombra.
5. **Presupuestos que no se mueven** (`AGENTS.md` 13a): `e2e` y `a11y-session` < 660 s; ninguna prueba nueva lleva un job por encima de ~600 s. Si el `db` pasa de ~570 s, los archivos `15*` y las integraciones nuevas pasan a un segundo job sin quitar casos ([contracts/ci.md](contracts/ci.md)).
6. **Migraciones primero, después el merge del código que las usa** (research R15), con el protocolo de copia y «sí» de cada una (FR-065 de la 005, decisión 32.4; F141-6), en las tareas A1.1, B.1 y C.1.
7. **Ninguna función de MVP-1 ni de Planes se redefine** (plan, requisito 2; ADR-016 §11.2; ADR-018 §3). Si una tarea demuestra que hace falta, la implementación se para y el plan vuelve a revisión.
8. **Dinero y privacidad:** nada previsto entra en `transactions` ni en el ledger de metas, y ninguna cifra real cambia (FR-011, SC-001). Ninguna vista existente gana columnas (ADR-016 §11.1). Ninguna cifra de Nosotros incluye un gasto privado (FR-062). `total_destinado_neto` y DEC-G04 no se tocan.
9. **Sin cifras reales:** las pruebas usan [contracts/dataset.md](contracts/dataset.md), con importes hipotéticos y personas ficticias (Sara, Tomás y Ana).
10. **Una migración se escribe en serie:** las tareas de cada migración no llevan `[P]` y van en el orden de sus ID.
11. **Sin permisos permanentes nuevos fuera de los de research R20:** los `grant` temporales (`create` sobre `juntia_private` y la membresía del migrador en los roles nuevos) se revocan en la misma migración.
12. **Sin reloj artificial en la base** (research R18): ni tabla ni parámetro de sustitución. SQL e integración usan fechas relativas al día real de la base; el dominio recibe `today` como parámetro.

## Condiciones de entrada (antes de T001)

No son tareas, sino lo que debe ser cierto para empezar. Las comprueba el gestor:
- este PR de Tasks está mergeado (ADR-012 §3.1);
- el PR A1 tiene rama y worktree propios, creados desde `main` después de ese merge (`AGENTS.md` 14b);
- existe `.env.test` con las variables de `juntia-dev`, creado por un fundador (decisión 18);
- MVP-1 está declarado y Planes, aceptada (28.18; plan, «Fase y dependencias»).

---

## Phase 1: PR A1 · sonda bloqueante C1–C3

**Purpose**: ejecutar las tres verificaciones de construcción de ADR-016 que deciden cómo se construye (D2, «Primera tarea del código (Recomendado)», 3 dic 2026; nota de enmienda de ADR-016).

**⚠️ CRITICAL**: si T001, T002 o T003 fallan, **el PR A1 se para**, se vuelve a los fundadores y se revisa ADR-016 (nota de compatibilidad de §12) antes de seguir. No se escribe ninguna otra tarea del PR A1 antes de su resultado local, y su salida se pega en el PR A1 **antes** que cualquier otra cosa.

- [x] T001 (PR A1 · agente) **C1 · borrado y triggers** (ADR-016 C1; research R2; F142-1). Las funciones de recurrencias no existen hasta T031, y los scripts de borrado no conocen las tablas nuevas hasta T039–T040. Por eso T001 define todo lo que la sonda necesita para correr **los cinco casos antes del checkpoint**, sin diferir ninguno:
  - **migración 1 en borrador:** `supabase/migrations/<ts>_recurring_tables.sql`, con las cinco tablas, sus `check`, su RLS y sus triggers de data-model §1–§5 (el contenido completo lo cierran T024–T026), aplicada en `juntia-dev` con `npm run db:dev:reset`;
  - **fixtures, como dueño:** Sara y Tomás en pareja y Ana aparte; una regla privada de Sara **con historia** (una versión, una pausa cerrada, una instancia omitida y una confirmada con su vínculo a un gasto privado activo) y otra **sin historia** (solo su versión 1 y una pausa); una regla compartida con un vínculo a un gasto compartido. Se insertan directamente, porque las escrituras todavía no existen;
  - **prototipo de la eliminación (caso 3):** una función `c1_probe.delete_rule_without_history(rule_id)`, en un esquema desechable `c1_probe`, `security definer` y **propiedad de `juntia_writer`**, que comprueba que la regla no tiene historia y la borra, como hará `delete_recurring_rule` (T031). Su envoltorio de prueba es `security invoker`, con `execute` solo para `authenticated`;
  - **ampliación mínima del borrado, con el script real (casos 4 y 5; research R2; F142-1):** una **copia temporal** de `scripts/account-deletion/scope.sql` y `delete-account.sql`, fuera del repositorio y sin commitear (el directorio temporal de la sonda), ampliada **lo mínimo**: en `scope.sql`, el alcance de las cinco tablas nuevas; en `delete-account.sql`, sus `lock table` y el borrado en el orden que fijará T039 (vínculos → instancias → pausas → versiones → reglas). Todo lo demás queda **igual que en el script real**: los bloqueos con `lock_timeout`, el cierre de alcance de `scope.sql`, la suspensión por nombre de los triggers que el script ya suspende y su reactivación autorizada, y `set constraints all immediate`, y **la comprobación final de invariantes**: `delete-account.sql` termina con `\ir ../../supabase/restore/check-invariants.sql`, que `psql` resuelve relativo al archivo que lo contiene. La copia **conserva esa dependencia sin quitarla**: replica la estructura de directorios (`<tmp>/scripts/account-deletion/` y `<tmp>/supabase/restore/check-invariants.sql`, copia sin cambios) o sustituye la ruta por la absoluta del `check-invariants.sql` real del checkout; la sonda comprueba antes de correr que el archivo resuelto existe y que su contenido es idéntico al del repositorio (F142-1). No suspende ningún trigger nuevo. Corre con `psql -X -1 -v ON_ERROR_STOP=1` y **las tres variables que pasa `run.mjs`**: `users` y `group_id`, del **alcance completo de la pareja Sara–Tomás** (las dos personas y su grupo), y `lock_timeout` (el mismo valor por defecto de `run.mjs`, `5s`), que `delete-account.sql` usa en `set local lock_timeout`. Si falta alguna, la sonda falla antes de lanzar `psql`. Corre como el dueño con el que corre el borrado administrativo. Los scripts reales no cambian hasta T039–T040;
  - **permisos:** los `grant create` temporales sobre `c1_probe` que exige el cambio de dueño, revocados antes de seguir (regla 11);
  - **limpieza:** los casos 1–3 corren cada uno en su propia transacción y terminan en `rollback`. En los casos 4 y 5, la **reversión de limpieza** y la **reversión provocada por el fallo** son cosas distintas (abajo). Al final se borran `c1_probe` y la copia temporal, y se comprueba en el catálogo que no queda ningún objeto ni permiso de la sonda.

  Los casos 1–3 van en la sección «C1» de `supabase/tests/15a_recurring_tables.test.sql`, con `c1_probe`. Los casos 4 y 5 usan la copia temporal del script, lanzada con `psql` desde la sonda (`scripts/account-deletion/` no se toca):
  1. `juntia_writer` (con `set role`) borra directamente un vínculo: **rechazado**;
  2. `juntia_writer` borra por SQL directo una regla con historia: **rechazado** por la protección en la raíz, antes de la cascada;
  3. el prototipo borra, por su envoltorio y como Sara, la regla sin historia: **permitido**, y la cascada borra sus versiones y pausas (dentro de la cascada, `current_user` es el dueño de la tabla y los triggers hijos lo dejan pasar);
  4. la copia del borrado, sobre el alcance de Sara y Tomás, con reglas, instancias, vínculos y pausas: **permitido**, incluida la comprobación de invariantes del `\ir` final. Corre dentro de un `begin` explícito, sin `-1`, con las mismas tres variables, y **antes** del `rollback` de limpieza, en la misma transacción, comprueba: cero filas del alcance en las cinco tablas; los datos de Ana intactos; **ningún trigger nuevo suspendido** en ningún momento (los `alter table ... disable trigger` de la copia son solo los del script real); y los triggers que el script suspende, otra vez activos (`pg_trigger.tgenabled`). Después, el `rollback` de limpieza;
  5. la misma copia con un fallo forzado justo después de borrar los vínculos, con `-1` y `ON_ERROR_STOP`: la **reversión la provoca el fallo**, no la limpieza. El fallo es **inequívoco** (F142-1): un bloque que primero emite `raise notice 'C1_REACHED_AFTER_LINK_DELETE'` (prueba de que se llegó a ese punto, con los vínculos ya borrados en la transacción) y después `raise exception 'C1_FORCED_AFTER_LINK_DELETE'` con un `sqlstate` propio (por ejemplo `P0C15`). La sonda exige en la salida de `psql` el aviso **y** ese error exacto (mensaje y `sqlstate`), y un código de salida distinto de cero; para verlos, `psql` corre con `-v VERBOSITY=verbose`, la sesión con `client_min_messages = notice`, y la sonda captura stderr. **Cualquier otro error** (sintaxis, permisos, cierre de alcance, bloqueo o `lock_timeout`, invariantes) es **FAIL** del caso 5, aunque los recuentos y huellas posteriores coincidan. En una sesión **nueva**, después, se comprueba que vuelven todas las filas del alcance, con su recuento y su huella iguales a los de antes, y que los triggers que el script suspende por nombre están activos. Esta comprobación es de solo lectura y no necesita `rollback`.

  **Salida:** la tabla de cinco filas con «rechazado», «permitido» o «revertido» y el `sqlstate` de cada caso. **Si el caso 3 o el 4 necesitan suspender un trigger nuevo: parada**, con la nota de compatibilidad de ADR-016 §12 y de ADR-007, ADR-010 y ADR-013 antes de seguir. Las pruebas definitivas, con la función real (T031) y el script real ampliado (T039–T040), son T005 y **T020, que sigue siendo la prueba definitiva del borrado**. Cumple: ADR-016 C1; research R2; D2; F142-1.
- [x] T002 (PR A1 · agente) **C2 · llamada anidada** (ADR-016 C2; research R6, «Sonda de C2»), en la sección «sonda C2» de `tests/integration/recurrences.test.ts` (el archivo que [contracts/ci.md](contracts/ci.md) da a C2), contra `juntia-dev`, con dos clientes. Las funciones exteriores de confirmar todavía no existen, así que la sonda crea, como dueño y solo en `juntia-dev`, un esquema desechable `c2_probe` con una función exterior de prueba por cada acción interior, `security definer` y **propiedad de `juntia_writer`**. Cada una sigue el **orden de nueve pasos** de research R6 (F141-34): idempotencia exterior → autorización → bloqueos (R16) → elegibilidad y precondición → comprobación previa → escritura interior con la clave derivada → comprobación posterior (`xmin`) → hecho, vínculo y auditoría → `finish_write`. La comprobación previa y la posterior son un prototipo de `assert_fresh_inner_write`, sin ningún bloque `EXCEPTION` alrededor de la interior. Llaman a las **cuatro** interiores reales de MVP-1 sin redefinirlas: `create_transaction`, `create_shared_expense`, `create_expense_with_goal` y `contribute_to_goal`. Los `grant create` temporales se revocan y el esquema se borra al terminar (regla 11). Los nueve puntos:
  1. `current_uid()` dentro de la interior es el de quien llama;
  2. la interior ve lo que la RLS deja;
  3. volver a bloquear pareja o meta ya bloqueadas no espera, con un aporte privado a una meta compartida y con un gasto con meta compartida;
  4. un reintento de la exterior no duplica;
  5. un fallo forzado al insertar el vínculo revierte el movimiento y **las dos** idempotencias, y un reintento con la misma clave crea el movimiento una vez;
  6. la clave derivada, `md5('juntia:recurring-confirm:v1|' || acción interior || '|' || clave exterior canónica)::uuid`, es estable (también con la exterior en mayúsculas), es un `uuid` válido para las cuatro interiores, distinta para cada una y distinta de la exterior;
  7. **colisión en secuencia:** el cliente llama antes, a mano, a la interior con la clave derivada y la misma carga, y después confirma **con un borrador que elige crear**, para que la sugerencia compatible que deja no oculte la colisión con `occurrenceNotEligible`. La confirmación aborta con `confirmKeyCollision` **sin ningún efecto**; un reintento con otra clave exterior confirma;
  8. **colisión concurrente**, con el borrador que elige crear, separada por si A y B comparten un bloqueo raíz:
     - **con raíz común** (gasto compartido, gasto con meta compartida y aporte): **A primero** (B espera antes de la interior y aborta con `confirmKeyCollision` si A confirma; crea su movimiento si A revierte) y **B primero** (interbloqueo `40P01`: si aborta B, nada queda y el reintento con la misma clave es seguro; si aborta A, B confirma con `xmin` propio);
     - **sin raíz común** (gasto privado y gasto con meta privada, en el que ADR-016 no exige bloquear la meta antes de la interior): sin interbloqueo; B espera en el `insert` de la clave y la comprobación posterior lo detecta si A confirma;
  9. **procedencia por `xmin`:** en una confirmación normal la fila interior tiene `xmin = pg_current_xact_id()::xid`, con las cuatro interiores; dentro de un `SAVEPOINT` de la sesión, la confirmación aborta con `confirmKeyCollision`, sin efectos (fallo cerrado).

  **Si C2 demuestra que hace falta redefinir alguna función de MVP-1, o que algún `insert` de idempotencia de las interiores corre en una subtransacción: parada.** La prueba definitiva, con las funciones reales de confirmar, es T015. Cumple: ADR-016 C2; research R6; F141-19, F141-27, F141-31, F141-34; D2.
- [x] T003 (PR A1 · agente) **C3 · lecturas sin `usage`** (ADR-016 C3; research R3, «Sonda de C3»), en la sección «C3» de `supabase/tests/15b_recurring_privacy.test.sql`, como `authenticated` con un JWT de prueba, sobre la migración 1 de T001. El caso que Planes no cubre es el decisivo: una lectura de `public` con cuerpo SQL estándar que llama a una función `immutable` de `juntia_private` (el prototipo de `recurring_positions`) y a otra lectura de `public`. Se comprueba:
  1. **antes del prototipo**, una foto de los privilegios efectivos de `authenticated` y de `juntia_writer` (`has_schema_privilege`, `has_table_privilege` y `has_function_privilege` sobre `juntia_data`, `juntia_private` y `public`);
  2. el `select` de esa lectura y de una vista `security_invoker` sobre las tablas nuevas;
  3. `has_schema_privilege('authenticated', 'juntia_data', 'usage')` es `false` antes y después;
  4. la llamada encadenada de esa lectura a la función `immutable` y a la otra lectura de `public`;
  5. **después de borrar el prototipo**, la misma foto, idéntica a la del punto 1, y ningún objeto del prototipo en el catálogo.

  Los prototipos solo reciben el `execute` que el inventario de R3 ya prevé (`recurring_positions` para `authenticated`). **No se amplía ningún privilegio para que la sonda pase**: si solo pasa así, es un fallo de C3 (F142-4).

  **Qué cierra T003 y qué no** (F142-4). T003 es el PASS **de construcción**: demuestra que el patrón sirve sin `usage`. La comprobación **definitiva**, sobre las lecturas reales y con el inventario exacto de `execute` y la dependencia de `today_bogota()` (puntos 4 a 6 de la sonda de R3), necesita la migración 3, y está en T007 (inventario) y T010 (lecturas con tres cuentas). **Si T003 falla: parada.** Cumple: ADR-016 C3; research R3; D2; F142-4.

**Checkpoint**: T001–T003 en verde en local y su salida pegada en el PR A1. Solo entonces empieza la fase 2.

> **Constancia de T001–T003 (3 dic 2026):** C1, C2 y C3 en PASS local contra `juntia-dev` sobre `a3daeab`, con su tabla de salida en la sección «Evidencia local (regla 2): sondas C1–C3» de la descripción del PR A1 (#143); visto bueno del gestor ese mismo día. Su PASS definitivo sigue siendo el gate (T007, T010 y T048).

---

## Phase 2: PR A1 · pruebas en rojo (bloquea las fases 3–6)

**Purpose**: todas las pruebas del PR A1, antes del código que las pone en verde.

- [x] T004 (PR A1 · agente) Dataset fijo en `tests/fixtures/recurrences/dataset.ts`: D-1 a D-8 de [contracts/dataset.md](contracts/dataset.md), con Sara (`join_order` 1), Tomás (2) y Ana (tercera cuenta), los importes en pesos y en `bigint`, y las fechas **relativas al día real de la base** para SQL e integración (research R18). La tabla de casos del calendario, `tests/fixtures/recurrences/calendar-cases.json`, con todas las filas de ADR-016 `[V]` P2. Cumple: FR-090; research R4, R18; regla 9.
- [x] T005 (PR A1 · agente) pgTAP de tablas en `supabase/tests/15a_recurring_tables.test.sql`, sección «tablas»:
  - columnas y `check` de data-model §1–§5, también por SQL directo: el XOR de contexto, `group_id` solo en `expense`, `goal_id` sí y solo sí `goal_contribution`, `end_date` XOR `occurrence_count`, los nombres de 1–60, y los contratos de importe de ADR-017 §1 (ADR-017 `[V]` 5) y de ADR-018 §1 (solo `fixed` en aportes; ADR-018 `[V]` 7);
  - triggers: inmutabilidad del contexto y de la rejilla; transición de `lifecycle` sin vuelta; protección en la raíz; compatibilidad de la versión con el `kind`; transiciones de `recurring_occurrences` (omitir, deshacer con la precedencia de §6.4, cancelar sin vuelta), con `unskipped_at` y `unskipped_by` permitidas solo en el deshacer (D7); `recurring_occurrence_links` de solo inserción, salvo `superseded_at` una vez;
  - índices: `unique (transaction_id)`, `unique (goal_entry_id)`, el parcial de vínculo vigente y el de una pausa abierta por regla;
  - permisos: RLS activada, `revoke all` para `public`, `anon` y `authenticated`, sin políticas de escritura para `authenticated`, todas las FK a `auth.users` sin cascada;
  - **C1 definitiva:** los casos 1 a 3 de T001 sobre las tablas finales.

  Cumple: FR-001–FR-003, FR-010; ADR-016 §11, §12, C1; ADR-017 `[V]` 5; ADR-018 `[V]` 7; D7.
- [x] T006 (PR A1 · agente) Mismo archivo, sección «roles y ancla» (research R20; F141-21, F141-28):
  - `juntia_goal_history` y `juntia_recurring_anchor`: `rolcanlogin` y `rolbypassrls` en falso, sin miembros en el estado final, **no miembros de `juntia_writer`** ni de nadie, y privilegios efectivos iguales, uno por uno, a las listas de R20;
  - `record_goal_status_event()`: `security definer`, dueño `juntia_goal_history`, `search_path=''`, sin `execute` para nadie;
  - `goals_guard_version` existe sobre `savings_goals`;
  - el ancla: `update` directo de `goal_ack_version` como `juntia_writer`, rechazado por privilegios; las cinco escrituras incorrectas del trigger (retroceder, superar la versión de la meta, regla que no es de aporte, meta no activa, pausa abierta), rechazadas sin alterar el historial, también como dueño del rol del ancla; la función del trigger es `security invoker` (`prosecdef = false`); un `insert` como `juntia_writer` con `juntia.restore_load` activo falla;
  - `resume_goal_contribution`: `authenticated` no la puede ejecutar; **invocación directa** como `juntia_writer` sin pausa que reanudar, rechazada sin cambios; con pausa, siempre la reanudación completa (pausa cerrada y ancla igual a la versión de la meta), nunca el ancla avanzada con la pausa abierta;
  - `lock_goal_resume`: solo la ejecutan `juntia_recurring_anchor` y su dueño, y no escribe nada (el recuento de filas no cambia).

  Cumple: ADR-018 §3.1, §3.2; research R20; F141-21, F141-28.
- [x] T007 (PR A1 · agente) Mismo archivo, sección «reloj e inventario» (research R3, R18; F141-22, F141-24, F141-30):
  - no existe ninguna tabla, parámetro ni función de sustitución del reloj (catálogo);
  - la definición de `today_bogota()` y la de cada lectura de `public`, leídas con `pg_get_functiondef()` y `pg_get_viewdef()` (no con `prosrc`), usan la expresión canónica `(clock_timestamp() at time zone 'America/Bogota')::date`;
  - ninguna lectura de `public` depende de `today_bogota()` (`pg_depend`);
  - **inventario exacto de `execute` en `juntia_private`** (C3 definitiva, puntos 4 y 5): para `authenticated`, la lista de antes de la migración más las 13 escrituras de A1 y `recurring_positions`, ni una más ni una menos; para `juntia_writer`, los grupos 1 y 3 de R3; para `juntia_recurring_anchor`, `lock_goal_resume`; para nadie, `record_goal_status_event()`;
  - las tres funciones de confirmar no tienen ningún bloque `EXCEPTION` alrededor de la interior (`pg_get_functiondef()`; F141-27).

  Cumple: ADR-016 C3, §11; research R3, R6, R18.
- [x] T008 [US1] (PR A1 · agente) pgTAP en `supabase/tests/15_recurring.test.sql`, sección «reglas»: `create_recurring_rule` (devuelve `{rule_id, past_pending_count}` con el número de D-3; en aporte, meta activa bajo bloqueo y ancla en el `insert`), `update_recurring_rule` (nueva versión desde c + 1 y regla del periodo en curso; rechazo de reducir N o la fecha por debajo de c o de una posición con hechos; termina sola si ya se cumplió), `change_recurring_frequency` (R19: c = 0, N′ = 0 con `p_allow_no_successor`, `frequencyChangeEmpty`), `pause_recurring_rule`, `resume_recurring_rule`, `end_recurring_rule` y `delete_recurring_rule` (sin historia borra; con historia archiva y cancela la lista). En cada una: la idempotencia (la misma clave no escribe dos veces), `versionConflict`, la precondición con lista (`occurrenceChanged` si difiere en un elemento; ADR-016 P6) y la auditoría `recurring_rule / …` con `visible_to_user_id` = la dueña en lo privado, sin poder editarse ni borrarse. Cumple: FR-001–FR-007, FR-036, FR-038, FR-076; ADR-016 §3.4, §6, P6; research R7, R10, R19.
- [x] T009 [US2] (PR A1 · agente) Mismo archivo, sección «instancias»:
  - `confirm_expense_occurrence`, `confirm_income_occurrence` y `confirm_contribution_occurrence`: la precondición de R7; `occurrenceAlreadyResolved`; `occurrenceDateInFuture` antes de llamar a la interior (FR-012b; en aportes, hoy o pasado); la lista blanca del borrador por tipo (`recurrenceInvalid` con un campo de fuera, el contexto, el tipo, la meta de un aporte o la fecha prevista); en aporte, solo la dueña y la meta activa bajo bloqueo (`goalNotOpen`);
  - **toque único** (`p_draft` nulo) en las tres: aceptado solo con versión `fixed` (en ingresos, además, certeza fija y `p_shown_amount_minor` igual al de la versión; si no, `occurrenceChanged`), nada cambiado y **ninguna sugerencia compatible por resolver**; si no, `occurrenceNotEligible`. Con un borrador, crear se acepta aunque haya sugerencias (F141-25);
  - el hecho se registra con la operación única de §5 y, si la instancia estaba reabierta, el vínculo vigente se marca `superseded_at` antes de insertar el nuevo;
  - `link_occurrence`: filtro duro de §7.4, `linkNotAllowed` sin decir por qué, aporte histórico a una meta inactiva con ADR-018 §6 (ADR-018 `[V]` 8);
  - `skip_occurrence` (también por adelantado) y `unskip_occurrence` con la precedencia de §6.4 y `skipNotReversible`;
  - P8 en pgTAP: los cuatro casos de §5, los casos A–D de §6.4 y P7 (a) con D-7 (omitir el 10 de febrero, versión 1, $100.000; deshacer; editar al día 20, $150.000; confirmar → 10 de febrero, versión 1, $100.000).

  Cumple: FR-012–FR-018a, FR-021, FR-030–FR-031, SC-004 (la parte del servidor), SC-006; ADR-016 §5, §6.4, §7, P8; ADR-018 `[V]` 6, 8; research R6, R7, R8; F141-13, F141-25.
- [x] T010 [P] [US4] (PR A1 · agente) pgTAP de privacidad en `supabase/tests/15b_recurring_privacy.test.sql`, con Sara, Tomás y Ana, sobre **cada** vista y función de lectura, llamadas también sin filtros de cliente:
  - **C3 definitiva sobre las lecturas reales** (F142-4): cada una de las once lecturas responde como `authenticated` sin `usage` sobre `juntia_data`, también la llamada de `public.recurring_occurrences_between` a `recurring_positions` (punto 1 de la sonda de R3);
  - lo privado de Sara no aparece para Tomás ni para Ana en ninguna lectura, recuento, error, sugerencia ni `max(created_at)`; lo ajeno da `recurrenceNotFound`, igual que lo inexistente;
  - `recurring_pending_counts` es igual al número de filas de recorrer entera, página a página, la lista de `recurring_pending`, con D-1 a D-7 (R10);
  - el enlace de Actividad (`occurrence_links`) solo para quien tiene autorización (FR-019);
  - las sugerencias no usan datos privados ajenos;
  - el total, en Yo solo con los privados propios y en Nosotros solo con los compartidos (ADR-017 `[V]` 2);
  - un ingreso solo existe en Yo; un aporte programado es privado también en una meta compartida.

  Cumple: FR-033, FR-051, FR-060–FR-062, FR-092, SC-003; ADR-016 §11; ADR-017 `[V]` 2; research R10.
- [x] T011 [P] (PR A1 · agente) pgTAP de la cadena en `supabase/tests/15c_recurring_chain.test.sql`:
  - la cadena sintética de 65 pasos rechaza la lectura (calendario, «Por confirmar», recuentos y total) y la escritura con `occurrenceChainTooLong`, sin truncar nunca (F141-2);
  - la opción C con D-6: tras el Deshacer, la privada sigue confirmada con T3 y la compartida vuelve a «Por confirmar»; ninguna lectura de Tomás inspecciona T3;
  - la compatibilidad por SQL directo: cada fila «No» de la tabla de compatibilidad, rechazada por el trigger (ADR-016 P10; SC-007);
  - la sustitución atómica del vínculo vigente: nunca dos vigentes, y el anterior se conserva (R5, R6).

  Cumple: FR-014, FR-018, FR-018a, SC-007; ADR-016 §8, §9, P5, P10; research R5; F141-2, F141-3, F141-4.
- [x] T012 [P] [US6] (PR A1 · agente) pgTAP de la historia de estados en `supabase/tests/15d_goal_status_events.test.sql`:
  - un evento por cada cambio de `status`, también en la reactivación de `goal_void_reactivate`, con `goal_version` como cursor y `occurred_at` entre dos lecturas de `clock_timestamp()`;
  - inserción directa como `authenticated` y como `juntia_writer`, rechazada; `update` que baja `version`, rechazado; cambio de estado sin incremento, rechazado sin evento y sin cambiar la meta; `update` y `delete` rechazados salvo para el dueño de la tabla;
  - la siembra: un evento por cada meta ya `completed` o `archived` al aplicar la migración;
  - **la pausa derivada en los casos de medianoche** (ADR-018 `[V]` 4), con los eventos insertados como dueño con `occurred_at` exacto (23:59:59.999 de ayer, 00:00:00.000 y 00:00:00.001 de hoy en Bogotá): después de la RPC pública de reanudar, el día de inicio de la pausa y las posiciones que consume;
  - Tomás no ve más de una meta de Sara al lograrla, archivarla o reactivarla (ADR-018 `[V]` 2);
  - `13_goals.test.sql` pasa **sin cambios**.

  Cumple: FR-034; ADR-018 §3, `[V]` 1, 2, 4; research R18, R20.
- [x] T013 [P] (PR A1 · agente) pgTAP del total en `supabase/tests/15e_recurring_total.test.sql`:
  - la dependencia en una sola dirección: ninguna función de métricas, presupuestos, Balance, Análisis, metas ni DEC-G04 depende de `recurring_*`, comprobado con `pg_depend` y con `pg_get_functiondef()` y `pg_get_viewdef()` (ADR-016 P1; ADR-017 `[V]` 1; F141-30);
  - la estructura de ADR-017 §4 y su filtro (P1 (a), P2 (a));
  - el contrato de §1 por SQL directo (ADR-017 `[V]` 5) y los importes como texto de ida y vuelta, también las sumas, cerca de los límites (ADR-017 `[V]` 6).

  Cumple: FR-045–FR-047; ADR-016 P1; ADR-017 `[V]` 1, 2, 5, 6.
- [x] T014 [US2] (PR A1 · agente) Integración en `tests/integration/recurrences.test.ts`, sección «confirmar y vincular»:
  - confirmación idempotente: repetición idéntica, respuesta perdida después del commit y reintento con la misma clave exterior (un solo movimiento);
  - vínculo 1:1 y rechazo de vínculos incompatibles (SC-007);
  - D1: la anulación económica del movimiento efectivo reabre la instancia; la sustitución técnica no (FR-018a), con la tabla de SC-002 paso a paso (1, 1, 1, 1 y 0 movimientos activos; ADR-016 P5);
  - P3, ediciones sin duplicados ni pérdidas, con instancias en todos los estados, incluido el flujo «Cambiar frecuencia» completo (atomicidad, idempotencia y los dos escenarios de aporte);
  - **equivalencia de F101-2** (ADR-016 P4; ADR-018 `[V]` 3): para Tomás, un aporte manual de Sara y el mismo aporte confirmado desde su programación privada son indistinguibles en vistas, errores, `goals_overview.last_contribution_at` y metadatos;
  - **SC-001**: las cifras de Inicio, Actividad, Balance, presupuestos, Análisis, Metas y DEC-G04 son idénticas con y sin el dataset de recurrencias, con instancias en todos los estados.

  Cumple: FR-005, FR-011, FR-013, FR-014, FR-018, FR-018a, FR-091, SC-001, SC-002, SC-007; ADR-016 P3, P4, P5; ADR-018 `[V]` 3.
- [x] T015 [US2] (PR A1 · agente) Mismo archivo, sección «C2 definitiva» (research R6, puntos 7 a 9, con las funciones reales de confirmar):
  - **colisión en secuencia** con las cuatro acciones interiores, confirmando **con un borrador que elige crear**: `confirmKeyCollision` sin ningún efecto (cero movimientos, vínculos, hechos, auditorías y filas de idempotencia exterior nuevos), el movimiento manual intacto y sin vincular, y un reintento con otra clave exterior que confirma;
  - **colisión concurrente**, también con el borrador que elige crear, en sus dos familias: **con raíz común** (gasto compartido, gasto con meta compartida y aporte; A primero y B primero, con el `40P01`, su traducción a `retryable` en `src/lib/db/errors.ts` y el reintento seguro) y **sin raíz común** (gasto privado y gasto con meta privada; sin interbloqueo, detectada por la comprobación posterior);
  - **procedencia por `xmin`**: en una confirmación normal, `xmin = pg_current_xact_id()::xid` en la fila interior, con las cuatro interiores; dentro de un `SAVEPOINT`, `confirmKeyCollision` sin efectos;
  - el importe mostrado del ingreso fijo y el rechazo del toque único con una sugerencia compatible pendiente, en gasto, ingreso y aporte (F141-25).

  En ningún caso B vincula el movimiento de A ni queda un efecto parcial. **Si falla: parada**, como T002. Cumple: FR-013, SC-002; ADR-016 C2, §7.3; research R6, R7; F141-19, F141-25, F141-27, F141-31, F141-34.
- [x] T016 [P] [US6] (PR A1 · agente) Concurrencia en `tests/integration/recurrences-races.test.ts`, con dos clientes y `tests/integration/support/locked-race.ts`:
  - ADR-016 P9: confirmación simultánea de la misma instancia compartida desde las dos cuentas (un solo gasto, con D-2); confirmar contra editar, pausar y finalizar; un aporte privado a una meta compartida mientras la otra persona la da por lograda; un gasto con meta compartida contra una solicitud de uso; el caso privado de F103-17; vincular recorriendo una cadena mientras se hace Mover a Pareja o su Deshacer; reanudar un aporte contra lograr o archivar la meta, en los dos órdenes, y lo mismo para crear o sustituir una regla de aporte;
  - ADR-018 `[V]` 5: los siete órdenes de §4, sin interbloqueos, incluidos los tres órdenes de US6.6;
  - **orden de bloqueo de la reanudación** (R20; F141-28): con la meta o la pareja bloqueadas, la reanudación, por la RPC pública o por invocación directa, **espera de verdad** (se ve en `pg_locks`); si la otra sesión logra la meta y confirma, falla con `goalNotOpen` sin cambios; si revierte, termina con la versión leída después de la espera.

  Cumple: FR-034, FR-091; ADR-016 P9, §14; ADR-018 `[V]` 5; research R16, R20.
- [x] T017 [P] [US3] (PR A1 · agente) Calendario gemelo en `tests/integration/recurrences-calendar-twin.test.ts`: recorre `calendar-cases.json` (T004), llama a `juntia_private.recurring_positions` con la conexión de `tests/integration/support/sql.ts` y compara fila a fila con el dominio. Depende de: T004 (F142-13). Cumple: FR-009, FR-009a, FR-009b; ADR-016 P2; research R4.
- [x] T018 [P] [US6] (PR A1 · agente) `tests/integration/goal-races.test.ts` ampliado con los órdenes de ADR-018 §4 (pareja → meta → regla → instancias), sin tocar los casos que ya existen. Cumple: ADR-018 §4; plan, requisito 4.
- [x] T019 [P] (PR A1 · agente) Exportación en `tests/integration/export.test.ts` y `tests/integration/planning-export.test.ts`, según research R14:
  - `planningMoney` gana al final `recurrences`, `recurrence_pauses` (con la pausa `goal_inactive` derivada abierta, `ended_on` vacío y `derived: true`), `recurrence_occurrences` (con la fecha y la versión fijadas, también tras una omisión deshecha, y `movement_ref` al movimiento efectivo autorizado) y `recurrence_link_history` (con «anulado en este contexto» y los vínculos con `superseded_at`);
  - las colecciones existentes no cambian ni de filas ni de orden;
  - `goal_status_events` **no** sale como colección propia (D6, «No (Recomendado)»);
  - **byte a byte:** la exportación de Tomás es idéntica con y sin las programaciones privadas de Sara, con la fecha de exportación fijada (ADR-016 P4; F103-18).

  Cumple: FR-078; ADR-016 §13, P4; research R14; D6; F141-11.
  - **Pendiente de diagnóstico para el cierre de la spec (revisión de GPT de #158, ronda 1, 6 dic 2026):** «T019: Recurrentes en la exportación; la de Tomás es idéntica byte a byte…» de `tests/integration/planning-export.test.ts` falló por segunda vez con `SQLSTATE 57014` (tiempo de sentencia agotado en la exportación), en el CI del borrador de #158 sobre `3e66c5c` ([run 47722378807](https://github.com/flashwp3-ctrl/juntia/actions/runs/47722378807), job `db-integration`). En el gate completo del mismo HEAD pasó ([run 47723330123](https://github.com/flashwp3-ctrl/juntia/actions/runs/47723330123)). La primera vez fue en el gate de #152, y de ahí salió el proyecto `integration-locks` (`vitest.config.mts`). No bloquea y **no se suben los timeouts**. Se diagnostica antes del cierre de la 007 (T121).
  - **Estado en el cierre documental (9 dic 2026): sin diagnosticar.** No hubo PR de diagnóstico. Sigue como pendiente no bloqueante, sin subir los timeouts, y es la salvedad de SC-003 en la aceptación con salvedades del 9 dic 2026 ([evidence.md](evidence.md), secciones 7 y 9).
- [x] T020 [P] (PR A1 · agente) Ensayo de borrado administrativo en `tests/integration/account-deletion.test.ts` (research R14; F141-12):
  - **positivo:** una pareja con reglas privadas y compartidas, instancias con hechos, vínculos, pausas y eventos de `goal_status_events`; después, cero filas del alcance en las **seis** tablas, los triggers activos (ninguno suspendido) y la otra pareja intacta; la verificación independiente de la fase 3 de `run.mjs`, en verde;
  - **C1 definitiva, casos 4 y 5**, con el script real ampliado;
  - **negativos**, como los de la 006: ids distintos antes de la fase 1; ids distintos al conciliar una fase 1 interrumpida; referencia externa (`ACCOUNT_DELETION_CLOSURE` antes de cualquier `delete`); fallo intermedio con reversión completa; filas tardías en cada rama nueva de la fase 3.

  Cumple: FR-078; ADR-016 C1, §13; research R14; F141-12.
- [x] T021 [P] (PR A1 · agente) Restauración, **primero la prueba y después el inventario** (research R14; F141-5, F141-20):
  - `supabase/tests/12_restore_schema.test.sql` ampliado para exigir las seis tablas (en rojo), conservando sus controles actuales;
  - `tests/integration/restore-planning.test.ts` ampliado: una meta archivada que tuvo un uso anulado y fue reactivada, con el número de eventos y la versión de cada meta idénticos a los del respaldo;
  - **el ancla histórica** con D-5: la meta «Viaje» lograda después de dos aportes confirmados y otra meta archivada y reactivada. Respaldo, borrado y restauración; el ancla, las pausas, la pausa derivada abierta, «Por confirmar» y el calendario de esas reglas, idénticos a los de antes; después de la carga, `create_recurring_rule` sobre la meta lograda falla con `goalNotOpen`, y un `insert` directo como `juntia_writer` con el indicador activo también falla.

  Cumple: research R14; ADR-018 «Consecuencias»; F141-5, F141-20.
- [x] T022 [P] (PR A1 · agente) Dominio en `src/domain/recurrences/*.test.ts`, todo con `today` inyectado:
  - `calendar.test.ts`: la tabla de casos completa (P2), incluidos los bisiestos;
  - `state.test.ts`: la precedencia de §5, los casos A–D de §6.4, P7 (a), D1, P6, la consumida por una pausa y la terminación sola (P8; SC-006), y el paso 6 del caso E de D-7 (al llegar la fecha prevista, la entrada no cambia);
  - versiones por posición, compatibilidad, sugerencias (hasta 3, ventana y orden determinista de ADR-016 §7.6) y total (ADR-017 `[V]` 4);
  - la vista previa de C-8 (D-3 da **4**, con hasta seis fechas) y la de R19;
  - «hoy» en `America/Bogota` a las 23:59, 00:00 y 00:01.

  Depende de: T004 (`calendar-cases.json` y D-3; F142-13). Cumple: FR-009, FR-009a, FR-009b, FR-012a, FR-014a, FR-035–FR-038, FR-090, SC-006; ADR-016 P2, P8; ADR-017 `[V]` 4; research R4, R5, R10, R19.
- [x] T023 [P] (PR A1 · agente) `src/lib/db/errors.test.ts`: los códigos nuevos del rango `JT4xx` (los de research R7, con `confirmKeyCollision` como error genérico de reintento en la pantalla) y la regresión de `40P01` → `retryable`. Cumple: research R7; F141-31.

**Checkpoint**: todas las pruebas de A1 existen y están en rojo, salvo las que cubren un comportamiento que ya existe (regresión de MVP-1, `13_goals`, la exportación actual), que pasan y no se fuerzan a fallar (regla 1).

---

## Phase 3: PR A1 · migración 1, `supabase/migrations/<ts>_recurring_tables.sql` (completa y en serie)

- [x] T024 (PR A1 · agente) Las cinco tablas de ADR-016 exactamente como data-model §1–§5, con las restricciones de T005, contrastadas línea por línea con el ADR. RLS de lectura: la dueña, o la integrante activa de la pareja en lo compartido; las mismas políticas para `juntia_writer`, con escritura acotada; los `revoke` y `grant` de P0. Cumple: FR-001–FR-003, FR-010; ADR-013; ADR-016 §2–§7, §11.
- [x] T025 (PR A1 · agente) Los triggers de data-model §1–§5: inmutabilidad, transición de `lifecycle` y de las cuatro hijas, protección en la raíz, compatibilidad de la versión y **compatibilidad estática** del vínculo (que acepta vínculos históricos a movimientos anulados, R14), las columnas de D7 solo en el deshacer y el **trigger del ancla** `before insert or update` sobre `recurring_rules`, `security invoker`, con la excepción de restauración (dueño de la tabla y `juntia.restore_load`). Pone en verde T001 y la sección «tablas» de T005. Cumple: ADR-016 §12; ADR-018 §3.1; research R14, R20; D7; F141-20, F141-28.
- [x] T026 (PR A1 · agente) Ampliaciones de tablas existentes (data-model §7): las restricciones de `audit_events.entity_type` y `action` (borrar y recrear con la lista ampliada, como `20261130120000_outings.sql`), `idempotency_records.action` con las trece acciones, y el índice parcial `transactions(restored_from_transaction_id) where restored_from_transaction_id is not null`. **Nada más**: ninguna columna nueva en tablas ni vistas existentes. Cumple: ADR-016 §12; data-model §7.

**Checkpoint parcial**: la migración 1 aplica completa en `juntia-dev` (`npm run db:dev:reset`).

---

## Phase 4: PR A1 · migración 2, `supabase/migrations/<ts>_goal_status_events.sql` (completa)

- [x] T027 [US6] (PR A1 · agente) La migración entera, en este orden (research R20; F142-2: el rol existe antes que la política que lo nombra):
  1. `create role juntia_goal_history nologin nobypassrls`, sin concederle `juntia_writer`;
  2. la tabla `goal_status_events` de solo inserción (data-model §6);
  3. `alter table … enable row level security`;
  4. la política `for insert to juntia_goal_history with check (true)`, la única para ese rol;
  5. los permisos mínimos de R20, todos explícitos (`usage` sobre los dos esquemas e `insert` sobre la tabla);
  6. el trigger que rechaza `update` y `delete` en la tabla salvo para su dueño;
  7. **permisos temporales** para transferir la propiedad (el `create` sobre `juntia_private` y la membresía del migrador);
  8. `juntia_private.record_goal_status_event()`, `security definer`, `search_path=''`, `revoke all … from public` y ningún `grant`; `alter function … owner to juntia_goal_history`;
  9. el trigger `after update of status on savings_goals`;
  10. el trigger nuevo `goals_guard_version`, independiente de `goals_guard_transition`, que no se toca;
  11. la **siembra** de las metas ya `completed` o `archived`, como dueño de la tabla;
  12. **revocación en la misma migración** de los permisos temporales.

  Pone en verde T012 y la parte de T006 sobre este rol. Cumple: ADR-018 §3.1; research R2, R20; regla 11.

---

## Phase 5: PR A1 · migración 3, `supabase/migrations/<ts>_recurring_functions.sql` (completa y en serie)

- [x] T028 (PR A1 · agente) Auxiliares: `juntia_private.recurring_positions(...)` `immutable`, con `execute` para `juntia_writer` y `authenticated` (ADR-016 §2); `today_bogota()` solo para `juntia_writer`; `lock_recurring_rule(p_rule_id)` (R16); el recorrido de la cadena con el límite de 64 pasos; `assert_fresh_inner_write(action, key, phase)`, solo para `juntia_writer`, con la comprobación previa y la posterior por `xmin`; y los errores nuevos `JT4xx`. Cumple: ADR-016 §2, §8, §14; research R3, R4, R5, R6, R7, R16, R18.
- [x] T029 (PR A1 · agente) Las once lecturas de [contracts/db-api.md](contracts/db-api.md), vistas `security_invoker` o funciones `language sql stable security invoker` con cuerpo estándar y filtros de contexto explícitos. La precedencia de estados se escribe **una sola vez**, en `public.recurring_occurrences_between`, y las demás la llaman. Ninguna llama a `today_bogota()`: escriben la expresión canónica. `recurring_pending_counts` es `count(*)` sobre la misma consulta que `recurring_pending`. Pone en verde T003, T010, T011, T013 y la parte de lectura de T007. Cumple: FR-040–FR-047, FR-050, FR-051, FR-061; ADR-016 §5, §11; ADR-017 §4; research R3, R5, R10, R12.
- [x] T030 [US6] (PR A1 · agente) La reanudación protegida (research R20), con el mismo orden que T027 (F142-2): primero `create role juntia_recurring_anchor nologin nobypassrls`, sin `juntia_writer`; después sus permisos mínimos y sus políticas de RLS propias en las cuatro tablas de R20, que lo nombran; después los permisos temporales y las funciones; `juntia_private.lock_goal_resume(rule_id)`, `security definer` de `juntia_writer`, con `execute` solo para el rol del ancla, que bloquea pareja (si la meta es compartida), meta (`lock_planning_goal`), regla e instancias en ese orden, no escribe nada y devuelve el estado y la versión de la meta leídos después del bloqueo; `juntia_private.resume_goal_contribution(rule_id)`, `security definer` del rol del ancla, con `execute` solo para `juntia_writer`, que empieza siempre por `lock_goal_resume`, exige la meta `active` y algo que reanudar, cierra la pausa manual o materializa y cierra la derivada, y pone el ancla en la versión leída; los permisos mínimos del rol; la revocación de los temporales. Pone en verde T006. Cumple: ADR-018 §3.1, §3.2; research R20; F141-21, F141-28.
- [x] T031 [US1] (PR A1 · agente) Las siete escrituras de la regla, con `begin_write` y `finish_write`, el orden de bloqueo de R16 y su auditoría: `create_recurring_rule` (con el recuento de C-8 por `count(*)` sobre `recurring_positions` y el ancla en el `insert` de un aporte), `update_recurring_rule`, `change_recurring_frequency` (R19), `pause_recurring_rule`, `resume_recurring_rule` (en aporte, por `resume_goal_contribution`), `end_recurring_rule` y `delete_recurring_rule`. Pone en verde T008. Cumple: FR-001–FR-007, FR-034, FR-036, FR-038, FR-076; ADR-016 §3, §6; research R7, R10, R16, R19.
- [x] T032 [US2] (PR A1 · agente) Las tres funciones de confirmar, con el **orden de nueve pasos** de research R6 (F141-34): 1. idempotencia exterior; 2. autorización de la regla; 3. bloqueos (R16); 4. elegibilidad y precondición, con la fecha efectiva ≤ hoy; 5. comprobación previa (`assert_fresh_inner_write(…, 'before')`); 6. escritura interior con la clave derivada (`create_transaction`, `create_shared_expense`, `create_expense_with_goal` o `contribute_to_goal`, sin redefinirlas); 7. comprobación posterior (`assert_fresh_inner_write(…, 'after')`, `xmin`); 8. hecho con la operación única de §5, sustitución del vínculo y auditoría `recurring_occurrence / confirm`; 9. `finish_write`. **Sin bloques `EXCEPTION` alrededor de la interior.** El toque único y el borrador con su lista blanca, como T009. Pone en verde la parte de confirmar de T009, T014 y T015. Cumple: FR-012–FR-013, FR-019, FR-021, FR-031; ADR-016 §7.2, §7.3; research R6; F141-13, F141-19, F141-25, F141-27, F141-34.
- [x] T033 [US2] (PR A1 · agente) `link_occurrence` (filtro duro de §7.4, cadena solo para un gasto privado, sustitución atómica, aporte histórico con ADR-018 §6), `skip_occurrence` y `unskip_occurrence` (precedencia de §6.4; escribe `unskipped_at` y `unskipped_by`, D7). Completa T009, T011, T014 y T016. Cumple: FR-014–FR-018; ADR-016 §6.4, §7.4–§7.6; ADR-018 §6; research R8, R11; D7.

**Checkpoint parcial**: las tres migraciones aplican en `juntia-dev`, y quedan en verde T001–T003 y T005–T016. Siguen pendientes T017 y T022 (dominio, T034), T019 (exportación, T038), T020 (scripts, T039–T040), T021 (restaurador, T042) y T023 (T035).

---

## Phase 6: PR A1 · dominio, adaptadores, scripts, exportación y restaurador

- [x] T034 [P] (PR A1 · agente) `src/domain/recurrences/`, con las funciones de data-model §11 (`positions`, `pastPositionsCount`, `versionForPosition`, `deriveOccurrenceState`, `effectiveMovement`, `isLinkCompatible`, `rankSuggestions`, `expenseTotal` y `frequencyChangePreview`), todas puras y con `today` como parámetro, sin biblioteca de fechas. Sus consumidores le pasan siempre `todayInBogota()` de `src/domain/transactions/index.ts`. Pone T017 y T022 en verde. Cumple: FR-009, FR-090; ADR-016 §2; research R4, R5, R18.
- [x] T035 (PR A1 · agente) Adaptadores en `src/lib/db/recurrences.ts`, **después de** las funciones de T028–T033, con `paginate.ts` para `recurring_pending` y la búsqueda manual; los códigos nuevos en `src/lib/db/errors.ts`. Pone T023 en verde. Depende de: T028–T033. Cumple: research R7.
- [x] T036 [P] (PR A1 · agente) Errores nuevos en `src/lib/copy/es.ts`, sin las palabras de GLOSSARY §9 ni de BRAND §4; `confirmKeyCollision` se muestra como el error genérico de reintento. Cumple: FR-080.
- [x] T037 [P] (PR A1 · agente) Identificadores de data-model §0 en `docs/GLOSSARY.md`, los que usa A1. Cumple: FR-080; data-model §0.
- [x] T038 [P] (PR A1 · agente) Exportación en `src/lib/db/export.ts` (research R14; D6). Pone T019 en verde. Cumple: FR-078.
- [x] T039 (PR A1 · agente) Borrado administrativo en `scripts/account-deletion/scope.sql`, `delete-account.sql` y `closure.sql`: la tabla de ADR-016 §13 más `goal_status_events` (por `goal_id`), con alcance y recuento, cierre antes de cualquier `delete`, bloqueos con `lock_timeout`, orden de borrado, columnas que nombran personas y una sola transacción, **sin suspender ningún trigger nuevo**. Cumple: FR-078; ADR-016 §13; research R14.
- [x] T040 (PR A1 · agente) Fase 3 de `scripts/account-deletion/run.mjs`: las ramas independientes de las seis tablas. Junto con T039, pone T020 en verde. Cumple: research R14; F141-12.
- [x] T041 (PR A1 · agente) Contrato `specs/005-gate-mvp-1/contracts/account-deletion.md` con los pasos de T039 y T040. Cumple: ADR-016 §13; research R14.
- [x] T042 (PR A1 · agente) Restaurador: `scripts/order-restore-data.mjs` con las seis tablas en el orden de R14; `supabase/restore/recurring-load-start.sql`, nuevo, con `set_config('juntia.restore_load', 'on', true)`, **integrado en la transacción real de la carga** (F142-5): el ordenador lo emite dentro del mismo `psql -1` que carga los datos, antes de `recurring_rules`, como hace con `planning-load-start.sql`, en los dos caminos (`scripts/restore-drill.sh` y `scripts/restore-plain.sh`); un paso de cierre, `supabase/restore/recurring-load-end.sql`, como `planning-load-end.sql`, **desactiva el indicador antes de `check-invariants.sql`**, dentro de la misma transacción; `supabase/restore/check-invariants.sql` con los invariantes de R14 (un vínculo vigente por instancia, uno por movimiento, compatibilidad estática, una pausa abierta por regla, el ancla ≤ la versión de su meta, ninguna regla de aporte sin ancla, las versiones de los eventos ≤ la de su meta, ningún evento de una meta inexistente y el indicador ya inactivo al terminar); el ensayo de `scripts/restore-drill.sh` con recuento y huella de las tablas nuevas. Si el ensayo demuestra que hace falta suspender algún trigger nuevo: **parada** y autorización expresa de los fundadores (`AGENTS.md` §17). Pone T021 en verde. Cumple: research R14; F141-5, F141-20.
- [x] T043 [P] (PR A1 · agente) Script del ensayo real de medianoche, `tests/rehearsals/resume-midnight.ts` (research R18; F141-29, F141-32, F141-33), con sus **tres variantes**, sin reloj artificial y fuera de la CI:
  - A bloquea la meta a las 23:59 de Bogotá, como dueño y con `for update`, con la conexión de `tests/integration/support/sql.ts`; B llama a la RPC pública de reanudar y **espera de verdad** (comprobado en `pg_locks`); A suelta el bloqueo pasada la medianoche;
  - **sin cambios:** la pausa se cierra en la fecha nueva y el ancla toma la versión leída tras la espera;
  - **meta lograda:** B falla con `goalNotOpen` y no cambia nada;
  - **el contraejemplo de F110-10**, solo con transiciones de MVP-1, con las precisiones de la revisión de GPT: **meta privada**, con el saldo **exactamente cero** porque lo consumió un gasto financiado con ella (asiento `usage`), **ninguna solicitud pendiente** y una regla de aporte vigente, sin pausa manual, con el ancla en v. Antes de las 00:00, A toma el bloqueo como dueño y, en la misma transacción, pasa a `authenticated` con la identidad de la dueña. B pide reanudar y espera. Pasada la medianoche, A archiva la meta (`archived`, v + 1) y anula el gasto financiado con `reason = 'delete'`; `goal_void_reactivate` la reactiva (`active`, v + 2). A confirma; B obtiene el bloqueo, materializa la pausa derivada y pone el ancla en v + 2.

  **Lo que debe salir en el contraejemplo:** los dos eventos con `occurred_at` posterior a la medianoche y B esperando desde antes; `started_on = ended_on` = el día nuevo, una pausa de duración cero que no consume posiciones; el ancla en v + 2, no en v ni en v + 1; «Por confirmar» y el calendario de la regla, capturados antes y después, sin diferencia salvo la pausa materializada. El script imprime las horas de bloqueo, espera y fin. Cumple: ADR-018 `[V]` 4; research R18; F141-29, F141-32, F141-33.

---

## Phase 7: PR A1 · validación, ensayo de medianoche, gate y producción

- [x] T044 (PR A1 · agente) **Precondición del gate de A1:** auditar las tareas de test de A1 contra la matriz de capas de `docs/TESTING.md` §4 (ADR-012 §4), retirar las redundantes y dejar constancia en la descripción del PR A1. Cumple: ADR-012 §4; Anexo A.
- [x] T045 (PR A1 · agente) Validación del quickstart, §1, contra `juntia-dev`: `npm run db:dev:reset`, `npm run test:db:dev`, `npm run test:integration:dev`, `npm run test:unit` y `npm run verify`, con un solo agente, **todo en verde**: T001–T023 sin ninguna pendiente; `08_money_functions`, `11_shared_money`, `13_goals` y `14c_outings_move` pasan **sin cambios**; y `npm run e2e:dev` completo antes del push. Solo informa: la evidencia es el gate (regla 2). Depende de: T001–T043 (**solo tareas del PR A1**). Cumple: [quickstart.md](quickstart.md) §1; plan, requisito 4.
- [x] T046 (gestor) **Ensayo real de medianoche** en `juntia-dev`, lanzado a mano unos minutos antes de las 00:00 de Bogotá con el script de T043, con sus tres variantes. La salida, con las horas de bloqueo, espera y fin, se pega en el PR A1. **Sin esa salida, ADR-018 `[V]` 4 no se cierra.** Depende de: T043, T045. Cumple: ADR-018 `[V]` 4; research R18; F141-29.
- [x] T047 (PR A1 · agente) Descripción del PR A1: objetivo y archivos; la salida **local** de T001–T003; la demostración de que las pruebas detectan el fallo (regla 1); las `[V]` de A1 con su salida (ADR-016 P1–P6, P8–P10; ADR-017 `[V]` 1, 2, 4, 5, 6; ADR-018 `[V]` 1–8, con la 4 por T046); la medición local del `db` frente a ~570 s; la constancia de T044. Cumple: `AGENTS.md` 15; [quickstart.md](quickstart.md) §1.
- [x] T048 (gestor) Revisión adversarial de GPT del PR A1 en borrador. Con el **GO sobre el HEAD final**, marcarlo listo: el **gate completo, sobre ese mismo HEAD**, es la evidencia definitiva de C1–C3 y de las `[V]` de A1. Si el gate falla, no hay A1.1. Depende de: T044, T046, T047. Cumple: reglas 3 y 4.
  - **Hecho (5 dic 2026):** GO definitivo de la ronda 9 sobre `45be595` y gate completo en verde sobre ese mismo HEAD ([run 47453784994](https://github.com/flashwp3-ctrl/juntia/actions/runs/47453784994)), con todos los jobs y pasos revisados (comentario T048 del PR #143). Dos gates anteriores fallaron y volvieron a borrador (8eda220, ae6ba82).
- [x] T049 (gestor, con el «sí» de un fundador) **Paso A1.1.** Solo empieza con el GO de GPT y el gate en verde sobre el mismo HEAD (T048). Para **cada una** de las tres migraciones de A1, en orden (research R15; FR-065 de la 005; decisión 32.4; F141-6):
  1. una consulta de **solo lectura** comprueba si producción tiene datos reales (la del caso 002-T097), con su salida pegada en el PR;
  2. sin datos reales, se anota «no hay copia, lo esperado» con esa salida; **con datos reales, la copia es obligatoria** y su verificación va en el PR antes de seguir;
  3. el **«sí» de un fundador antes de cada paso de escritura**. El «Sí, sin copia» de Planes **no se reutiliza**;
  4. la **guardia operativa** activa antes de la primera escritura: el borrado administrativo de cuentas queda suspendido;
  5. aplicar y verificar con `supabase migration list` y la comprobación **del estado intermedio que corresponde** (F142-6). Los estados intermedios son esperados: el inventario completo de T006 y T007 no se exige hasta la migración 3:
     - **tras la migración 1** (`recurring_tables`): las **cinco** tablas nuevas (`goal_status_events`, la sexta, llega con la migración 2; F142-6), sus `check`, sus triggers de transición y de la raíz, la RLS activa, las restricciones de auditoría y el índice; ninguna escritura nueva expuesta a `authenticated`; el código de `main` sigue funcionando (las rutas existentes responden), y la guardia operativa sigue activa;
     - **tras la migración 2** (`goal_status_events`): el rol `juntia_goal_history` y el dueño de `record_goal_status_event()`; los triggers de `savings_goals` (el de la historia y `goals_guard_version`); el recuento de la siembra igual al número de metas inactivas, con una consulta de solo lectura;
     - **tras la migración 3** (`recurring_functions`): el **inventario completo** de T006 y T007 (roles, inventario exacto de `execute`, triggers, ancla, ausencia de reloj de sustitución).

  La salida de cada paso se pega en el PR A1. El merge no empieza sin esa verificación. Cumple: research R15; FR-065 (005); decisión 32.4; F141-6.
  - **Hecha por ejecución posterior verificada, con desviación del orden obligatorio ratificada por los fundadores (5 dic 2026; maestro, 29.17).** El PR A1 se fusionó y se desplegó antes de A1.1. La exportación (`/api/export`) leía objetos de la migración 3, así que pudo fallar entre el despliegue (00:47 UTC) y esa migración (antes de la 01:24 UTC); no hay registros que lo confirmen ni lo descarten. Después: la consulta de solo lectura sin datos reales («no hay copia, lo esperado»), **hecha solo antes de la migración 1**, no antes de la 2 ni de la 3 (limitación declarada; una consulta posterior, del 5 dic, tampoco encontró datos reales); un «sí» de un fundador por cada migración; los estados intermedios verificados; y tras la tercera, el inventario de catálogo de 72 filas idéntico al de `juntia-dev`. Salidas en los comentarios del PR #143.
- [ ] T050 (gestor) **Paso A1.2:** con A1.1 verificado, merge del PR A1 (despliegue automático) y una prueba de la exportación en producción con la cuenta de un fundador. **La guardia operativa se levanta** solo cuando el PR está mergeado, el ensayo de borrado está en verde en el gate (T048) y `closure.sql` se ha ejecutado en solo lectura contra producción, sin ninguna parada. Depende de: T049. Cumple: research R14, R15; plan, paso 7.
  - **Estado (5 dic 2026):** el merge ya está hecho (`5e9fd44`, antes de A1.1; maestro, 29.17). Faltan la prueba de exportación en producción con la cuenta de un fundador, que además comprueba la ruta que dependía de A1 (29.17), y `closure.sql` en solo lectura. La guardia operativa sigue activa.
  - **Estado (8 dic 2026), en tres partes separadas:**
    - **(a) Comprobaciones técnicas reportadas por el gestor.** Las descripciones de #147 y #155 dicen que el 5 de diciembre la exportación en producción con la cuenta de un fundador salió completa, y que `closure.sql` corrió en solo lectura contra producción, sin parada (2 cuentas y 2 grupos en el alcance). La evidencia está en las notas del gestor, fuera del repositorio.
    - **(b) Verificación independiente de esas comprobaciones: no existe.** Ni la revisión adversarial ni un fundador las han verificado aparte.
    - **(c) Levantamiento formal de la guardia operativa: no existe.** Ningún fundador lo ha registrado.

    **T050 sigue abierta y la guardia operativa sigue activa** (maestro, 29.17 y 29.18).
  - **Estado (9 dic 2026, cierre documental):** sin cambios en (a), (b) ni (c). Las guardias de B (T099) y de C (T116) se levantaron; la de A1, no, así que el borrado administrativo de cuentas sigue suspendido por esta tarea. Falta la verificación independiente de la exportación y de `closure.sql`, y el levantamiento formal, con el «sí» de un fundador. Los cierres de solo lectura del 9 dic (T099 y T116) podrían servir de insumo para `closure.sql`; no se decide aquí ([evidence.md](evidence.md), sección 7).

---

## Corte del PR A2 en tres PR (decisión de los fundadores, 5 de diciembre de 2026)

A2 se entrega en **tres PR**, cada uno apilado sobre el anterior y en borrador: **A2a (reglas) → A2b (instancias) → A2c (ciclo de vida)**. Ninguno tiene migraciones. El PR B se apila sobre A2c. No se crean tareas nuevas: se reparten las existentes, y las que dicen «PR A2» se leen como el PR que les asigna esta tabla.

| PR | Tareas | Pantallas |
| --- | --- | --- |
| **A2a · reglas** | T051–T059; de T066–T067, **crear, la lista y el detalle en Nosotros** (pagador y reparto en el formulario y su lectura en el detalle; el contexto no cambia al editar; el estado «sin pareja»); de T068–T069, **el formulario del ingreso** (tipo, certeza, condición de 140 y el importe desconocido solo en un condicional); de T070–T071, **el formulario del aporte** (solo fijo, meta activa, `goalNotOpen` al crear); T076, T077 y T077a para sus rutas; T078–T080 sobre lo suyo | 07·1–07·5 y la tarjeta de `/plan` (07·7) |
| **A2b · instancias** | T060–T065; de T066–T067, **confirmar en Nosotros** (el Deshacer solo para quien confirmó, la cadena de P6 vista por cada persona); de T068–T069, **confirmar un ingreso** con `shown_amount_minor` (toque único y borrador); de T070–T071, **confirmar un aporte** (solo la dueña); T074–T075; T076, T077 y T077a para lo suyo (lo que importe Actividad entra en `SHARED`); T078–T080 sobre lo suyo | 07·8–07·10, 07·12 (confirmar) y 07·13 |
| **A2c · ciclo de vida** | T072–T073; de T070–T071, **la pausa por meta inactiva y la reanudación explícita** hacia una meta activa (solo la dueña reanuda); T076, T077 y T077a para lo suyo; T078–T080 sobre lo suyo | 07·11 y 07·12 (pausa) |

- **T081 se hace en cada PR** (GPT, GO y gate sobre su HEAD final). El **merge de cada uno sigue dependiendo de A1.2** (T050), y se mergean en orden: A2a, A2b, A2c.
- **Orden efectivo dentro del corte:** A2a, después A2b y después A2c; en cada uno, la prueba antes que el componente, con las dependencias de «Cada prueba antes de su implementación».
- **A2a se fusiona sola** (fundadores, 5 de diciembre de 2026; a la pregunta del gestor de si A2a se fusiona sola o espera a A2b, literal: «Fusionar A2a sola»). La decisión se tomó conociendo el efecto de fusionarla antes que A2b: en producción, «Cambiar frecuencia» cancela las por confirmar de la regla anterior sin que todavía se puedan confirmar antes. GPT había recomendado esperar a A2b. No cambia el alcance de A2a ni el orden de los merges; el de A2a sigue dependiendo del GO de GPT, del gate (T081) y de A1.2 (T050).
- **Lo que A2a no despliega (criterio de F142-9):** ningún botón ni entrada a confirmar, vincular, omitir, pausar, finalizar o eliminar, que llegan con A2b y A2c. En el detalle, las instancias por confirmar se ven, sin acción, y no parecen un error ni un estado roto. El copy no promete lo que todavía no se puede hacer.

## Cierre de A2 (8 de diciembre de 2026)

A2a, A2b y A2c están en `main` y en producción, con la corrección del reparto de #158 entre A2b y A2c. Ninguno tiene migraciones, así que R15 no aplica. Desde el 5 de diciembre rige P1–P8: el gestor marca listo el candidato final **antes** de la revisión de GPT, y el GO llega después, para el merge (ADR-011 §10; `docs/TESTING.md`, «P1–P8»). Las evidencias de cada tarea están en la descripción de su PR.

| PR | HEAD con el GO de GPT | Gate completo sobre ese HEAD | Merge |
| --- | --- | --- | --- |
| A2a · reglas, #147 | `25ddf65` (GO técnico de la ronda 5) | [run 47546522616](https://github.com/flashwp3-ctrl/juntia/actions/runs/47546522616), anterior a C1 y sin `gate-completo`. El intento 1 falló en el job `app` por la colisión de puerto 3400 en `tests/ci-command.test.ts`, ajena al PR (la corrigió #153); el intento 2 re-ejecutó ese job y quedó todo en verde | `81e211d`, 5 dic 2026 |
| A2b · instancias, #155 | `becc60f` (ronda 3; F155-1 a F155-6 cerrados) | [run 47692845951](https://github.com/flashwp3-ctrl/juntia/actions/runs/47692845951), con `gate-completo` en verde | `87a8088`, 6 dic 2026 |
| Corrección del reparto, #158 (F157-1 y F158-1) | `a1154cf` | [run 47725595197](https://github.com/flashwp3-ctrl/juntia/actions/runs/47725595197), con `gate-completo` en verde | `9f7b175`, 7 dic 2026 |
| A2c · ciclo de vida, #157 | `2387b05` (ronda 2; F157-1 a F157-3 cerrados) | [run 47895647359](https://github.com/flashwp3-ctrl/juntia/actions/runs/47895647359), con `gate-completo` en verde | `cf23dcb`, 8 dic 2026 |

**#158, una corrección dentro de A2.** La corrida de T079 de A2c destapó que confirmar en Nosotros con otro importe, u otro reparto, fallaba con `invalidSplit`. La revisión de GPT de A2c lo convirtió en **F157-1**, que bloqueaba A2c, y #158 lo corrigió antes, solo en la app: sin migración y sin tocar `validate_shared_split`. Las partes del borrador se calculan con el `splitAmount` de Anotar. **F158-1** (revisión de GPT de #158): cuando la versión de la regla reparte **por importe** y el borrador cambia el importe, las partes de la versión ya no suman. La hoja ya no pasa en silencio a 50/50: **la persona elige explícitamente** 50/50 o Porcentaje. Sin elegir no se guarda nada y el selector muestra un error de campo. Si vuelve al total de la versión, «Como en la recurrencia» vale de nuevo. Esto sustituye lo que decía A2b para ese caso (pedir `split_mode: equal`). A2c trajo #158 por merge, y F157-2 alineó con F158-1 el resumen de «Pagar con una meta».

**Decisiones de los fundadores durante A2** (maestro, 29.18):
- **A2a se fusiona sola** (5 dic 2026, literal: «Fusionar A2a sola»), arriba.
- **T080 de A2a** (5 dic 2026): la verificación visual, aprobada, y las dos diferencias funcionales de T079 en 07·5 se agregan, sin copy nuevo (descripción de #147, «T080: decisión de los fundadores»).
- **«Pagar con una meta» (07·8e, US2.10) va en A2c** (Alejandro, 6 dic 2026, literal: «Sí, va en A2c»). A2b no lo traía, y A2c lo implementó con el mecanismo existente de Gasto con meta dentro del borrador de un gasto, sin tocar `src/features/goals/`.
- **T079 de A2b y de A2c con una corrida dirigida en `juntia-dev`** (Alejandro, 6 dic 2026, literal: «Corrida en juntia-dev»): una sola vez por PR, con el candado y como máximo 2 workers (P5). La de A2b usó 2 workers y la de A2c, 1. Cubre lo que el CI no ve: Tomás con y sin lo privado de Sara y el Deshacer real en gasto, ingreso y aporte con sus fallos. Su salida no es evidencia de CI.
- **T080 de A2b**: Alejandro vio las 52 capturas (13 pantallas, a 390 y 1440 px, en claro y en oscuro) (6 dic 2026, literal: «creo q acabo vi las imagenes y als veo bien»). Salen de una página temporal con datos ficticios, no de `juntia-dev`.
- **T080 de A2c**: Alejandro revisó las 36 capturas, también de una página temporal con datos ficticios (literal: «Las vi, juntia-dev sí»). La misma respuesta autorizó la corrida de T079 de A2c.

**Lo que queda abierto de A2, sin darlo por cerrado:**
- **T050 (A1.2):** abierta. Hay comprobaciones técnicas reportadas por el gestor, pero no una verificación independiente ni el levantamiento formal de la guardia (detalle en T050). La guardia operativa sigue activa.
- **T019 (`SQLSTATE 57014`):** pendiente de diagnóstico, no bloqueante, ligado al cierre de la spec (T121) y sin subir los timeouts (nota en T019).
- **CLS = 0 con el skeleton** de las pantallas de Recurrentes: A2b la dejó para el PR B (T092 y T117).

**No es un hallazgo abierto:** la prueba 3a original de T079 de A2c (fondos insuficientes) no se repitió en `juntia-dev`. Está **cubierta por la integración de F157-3** (`tests/integration/recurrences-split-percents.test.ts`), que corrió en verde en el gate completo de A2c ([run 47895647359](https://github.com/flashwp3-ctrl/juntia/actions/runs/47895647359)).

**Orden de la migración y el merge de #149 en producción: sin evidencia registrada.** #149 (`f8a2e21`) añadió la migración `20261205120000_recurring_split_percents_null`, sujeta a R15. No hay un registro comprobado de si se aplicó en producción antes o después del merge. Lo único que consta es que `juntia-dev` la tenía aplicada antes del GO y del merge. Esta nota no afirma una desviación ni ratifica una excepción.

**Para el PR B** (nota; las fases 16–21 no cambian aquí): B no traslada optimizaciones nuevas y no mete los Atajos en el calendario: los Atajos son del PR C (fases 20 y 21). Q15 está cerrada en (b), con la variante b2 (maestro, 29.4 y 29.14): B implementa el total como está decidido y no la reabre.

## Phase 8: PR A2 · base

- [x] T051 (PR A2 · agente) Copy de las pantallas de A2 en `src/lib/copy/es.ts`, según [contracts/ui.md](contracts/ui.md), «Copy», con los nombres aprobados (29.14) y sin «pagada», «te alcanza», «disponible», «ahorro» como gasto ni «Total gastado». **El PR A2 empieza en borrador, apilado sobre el HEAD del PR A1 con GO** (T048): no espera a A1.2. Su **merge**, en cambio, sí depende de A1.2. Cumple: FR-080, FR-022; DEC-R17.
  - **Hecha** en A2a (#147). A2b y A2c añadieron sus claves y devolvieron los recortes de copy de A2a cuando su acción ya existía (F142-9).
- [x] T052 [P] (PR A2 · agente) Componentes de los primitivos en `src/features/recurrences/forecast-amount.test.tsx` y `occurrence-row.test.tsx`: `ForecastAmount` con las tres formas de ADR-017 §2 e «Importe desconocido», nunca $0 (P-5); `OccurrenceRow` con fecha, nombre, importe, estado, condición y «7 de 24», con el contorno punteado de lo previsto distinguible sin color (P-8); `OccurrenceStateBadge` nunca dice «pagada». Cumple: FR-022, FR-035, FR-042; ADR-017 §2.
  - **Hecha** en A2a (#147).
- [x] T053 (PR A2 · agente) Los primitivos `ForecastAmount`, `OccurrenceRow` y `OccurrenceStateBadge` en `src/features/recurrences/`, compartidos con B (P-8, aprobada). Pone T052 en verde. Cumple: FR-042; P-5, P-8.
  - **Hecha** en A2a (#147).

---

## Phase 9: User Story 1 - Configurar una recurrencia de gasto y verla prevista (Priority: P1) 🎯 MVP · PR A2

**Goal**: la lista, crear con el aviso de C-8, el detalle, editar y «Cambiar frecuencia».

**Independent Test**: crear una mensual de gasto con fecha inicial pasada; el aviso dice el número exacto, y la regla aparece en la lista y en su detalle con sus instancias previstas y por confirmar, sin cambiar ninguna cifra real (SC-001, probado en A1 por T014).

### Tests for User Story 1 — por capas ⚠️

- [x] T054 [P] [US1] (PR A2 · agente) Componentes de la lista (07·1) en `src/features/recurrences/recurrences-list.test.tsx`: **sin el segmentado «Calendario · Recurrentes»** ni enlaces a «Por confirmar» o al calendario, que llegan con B (F142-9): A2 no despliega entradas a funciones que todavía no existen; el selector Yo/Nosotros de P0; estados derivados; «7 de 24» solo con N; la ausencia en Nosotros dicha como ausencia, nunca $0. Cumple: FR-002, FR-040, FR-062; P-7.
  - **Hecha** en A2a (#147).
- [x] T055 [P] [US1] (PR A2 · agente) Componentes de crear (07·2) en `src/features/recurrences/recurrence-form.test.tsx`: frecuencias de FR-009; fecha final XOR N; con fecha inicial pasada, el aviso exacto de C-8 (D-3 da **4**, con hasta seis fechas; con más, el número y la primera y la última); si el servidor devuelve otro número, la pantalla de éxito enseña el del servidor. Cumple: FR-001, FR-009; C-8; research R10.
  - **Hecha** en A2a (#147).
- [x] T056 [P] [US1] (PR A2 · agente) Componentes del detalle, editar y «Cambiar frecuencia» (07·3–07·5) en `src/features/recurrences/recurrence-detail.test.tsx`: lo editable de ADR-016 §3.4; la unidad, el intervalo y el origen solo por «Cambiar frecuencia»; la vista previa con la lista exacta, lo que la anterior conserva y N′; c = 0 y N′ = 0 (R19); con N′ ≥ 2, «una sola fecha» no se ofrece como destino (decisión de los fundadores del 4 de diciembre de 2026 sobre F143-11: ocultar en la pantalla y rechazar en el servidor con `recurrenceInvalid`); el conflicto de versión. Cumple: FR-004, FR-005; ADR-016 §3.4; research R19.
  - **Hecha** en A2a (#147).

### Implementation for User Story 1

- [x] T057 [US1] (PR A2 · agente) La ruta `src/app/(app)/plan/recurrentes/page.tsx` con la lista (07·1), **todavía sin el segmentado** (F142-9), y la tarjeta «Recurrentes» en `/plan` (07·7), **solo el enlace a la lista**, sin recuento en la pestaña (C-7) y sin enlace a «Por confirmar». Pone T054 en verde. Cumple: FR-040; P-7 (parcial, se completa en T087); C-7; 07·1, 07·7; F142-9.
  - **Hecha** en A2a (#147).
- [x] T058 [US1] (PR A2 · agente) Crear (07·2) en `src/app/(app)/plan/recurrentes/nueva/` y `src/features/recurrences/recurrence-form.tsx`. Pone T055 en verde. Cumple: FR-001, FR-009; C-8; 07·2.
  - **Hecha** en A2a (#147).
- [x] T059 [US1] (PR A2 · agente) Detalle (07·3), editar (07·4) y «Cambiar frecuencia» (07·5) en `src/app/(app)/plan/recurrentes/[id]/` y `[id]/editar/`. Una regla que no se ve da «No encontramos esta recurrencia», igual para lo ajeno y lo inexistente. Pone T056 en verde. Cumple: FR-004, FR-005; 07·3–07·5.
  - **Hecha** en A2a (#147).

---

## Phase 10: User Story 2 - Confirmar, vincular u omitir una instancia (Priority: P1) · PR A2

**Goal**: las hojas de confirmar (con el Deshacer de 6 s), vincular y omitir.

**Independent Test**: confirmar una instancia fija en un toque, ver el gasto en Actividad y deshacerlo; con un movimiento compatible, ver la sugerencia antes de crear (la semántica está probada en A1 por T009, T014 y T015).

- [x] T060 [P] [US2] (PR A2 · agente) Componentes de `ConfirmSheet` y del Deshacer en `src/features/recurrences/confirm-sheet.test.tsx`: la precedencia de 07·8 (rechazo si cambió; sugerencias antes de crear; toque único solo con importe fijo y, en ingresos, certeza fija; borrador con el importe vacío y el rango como ayuda, P-13); el `UndoToast` de 6 s solo en la sesión que confirmó, nunca tras vincular; los fallos honestos de research R9 («Ya no se puede deshacer» y recarga); un resultado desconocido nunca dice «No se guardó». Cumple: FR-012, FR-013, SC-004 (la parte de la interfaz); C-3; P-13, P-14; research R9.
  - **Hecha** en A2b (#155).
- [x] T061 [P] [US2] (PR A2 · agente) Componentes de `LinkSheet` en `src/features/recurrences/link-sheet.test.tsx`: hasta 3 sugerencias, búsqueda manual con cursor, sin vínculo automático, `linkNotAllowed` sin detalle. Cumple: FR-014, FR-015; research R8.
  - **Hecha** en A2b (#155).
- [x] T062 [P] [US2] (PR A2 · agente) Componentes de omitir y deshacer (07·10) en `src/features/recurrences/skip-sheet.test.tsx`: omitir una pendiente y, por adelantado, una prevista; deshacer con los casos de §6.4 y `skipNotReversible`. Cumple: FR-017; ADR-016 §6.4.
  - **Hecha** en A2b (#155).
- [x] T063 [US2] (PR A2 · agente) `ConfirmSheet` (07·8) y el Deshacer de 6 s, que reutiliza el `UndoToast` de Anotar (E5) y llama a la anulación de MVP-1 con `reason = 'undo'` según la tabla de research R9, sin función nueva. Pone T060 en verde. Cumple: FR-012, FR-013; C-3; research R9; 07·8.
  - **Hecha** en A2b (#155).
- [x] T064 [US2] (PR A2 · agente) `LinkSheet` (07·9). Pone T061 en verde. Cumple: FR-014, FR-015; 07·9.
  - **Hecha** en A2b (#155).
- [x] T065 [US2] (PR A2 · agente) Omitir y deshacer (07·10). Pone T062 en verde. Cumple: FR-017; 07·10.
  - **Hecha** en A2b (#155).

---

## Phase 11: User Story 4 - Recurrencias compartidas en Nosotros (Priority: P2) · PR A2

- [x] T066 [P] [US4] (PR A2 · agente) Componentes en `src/features/recurrences/shared-context.test.tsx`: crear en Nosotros con pagador y reparto; el contexto no cambia al editar (FR-003); sin pareja activa, el estado «sin pareja»; el Deshacer de un gasto compartido solo para quien confirmó; la cadena de P6 vista por cada persona (07·15). Cumple: FR-003, FR-062; research R9.
  - **Hecha** en dos partes: crear en Nosotros, en A2a (#147); confirmar en Nosotros, en A2b (#155), con la corrección del reparto de #158 (F157-1 y F158-1; «Cierre de A2»).
- [x] T067 [US4] (PR A2 · agente) El contexto Nosotros en la lista, crear, el detalle y confirmar, con los datos de la versión para pagador y reparto. Pone T066 en verde. Cumple: FR-003, FR-062.
  - **Hecha** en dos partes: crear en Nosotros, en A2a (#147); confirmar en Nosotros, en A2b (#155), con la corrección del reparto de #158 (F157-1 y F158-1; «Cierre de A2»).

---

## Phase 12: User Story 5 - Ingresos recurrentes y variables (Priority: P2) · PR A2

- [x] T068 [P] [US5] (PR A2 · agente) Componentes en `src/features/recurrences/income.test.tsx`: tipo, certeza y condición de 140 caracteres; el importe desconocido solo en un condicional; el toque único solo con certeza fija y el importe mostrado; en un estimado, un condicional o un desconocido, el borrador con el importe recibido obligatorio; nunca «recibido», «disponible» ni «seguro». Cumple: FR-020–FR-023; DEC-R17.
  - **Hecha** en dos partes: el formulario del ingreso, en A2a (#147); confirmar un ingreso, en A2b (#155).
- [x] T069 [US5] (PR A2 · agente) Los ingresos en el formulario y en `ConfirmSheet`, con `shown_amount_minor`. Pone T068 en verde. Cumple: FR-020–FR-023.
  - **Hecha** en dos partes: el formulario del ingreso, en A2a (#147); confirmar un ingreso, en A2b (#155).

---

## Phase 13: User Story 6 - Aportes programados a una meta (Priority: P2) · PR A2

- [x] T070 [P] [US6] (PR A2 · agente) Componentes del aporte programado (07·12) en `src/features/recurrences/goal-contribution.test.tsx`: solo fijo; solo la dueña confirma y reanuda; la pausa por meta inactiva y la reanudación explícita hacia una meta activa; `goalNotOpen`; nunca «fondos reservados». **Ninguna pantalla de Metas cambia** (P-12). Cumple: FR-030–FR-034; P-12.
  - **Hecha** en tres partes: el formulario del aporte, en A2a (#147); confirmar un aporte, en A2b (#155); la pausa por meta inactiva y la reanudación explícita, en A2c (#157).
- [x] T071 [US6] (PR A2 · agente) El aporte programado (07·12), sin tocar `src/features/goals/`. Pone T070 en verde. Cumple: FR-030–FR-034; 07·12.
  - **Hecha** en tres partes: el formulario del aporte, en A2a (#147); confirmar un aporte, en A2b (#155); la pausa por meta inactiva y la reanudación explícita, en A2c (#157).

---

## Phase 14: User Story 7 - Compromisos de duración definida (Priority: P2) · PR A2

- [x] T072 [P] [US7] (PR A2 · agente) Componentes del ciclo de vida (07·11) en `src/features/recurrences/lifecycle.test.tsx`: pausar, reanudar, finalizar y eliminar con `EndPreview`, que nombra la lista exacta que se cancela (FR-007, FR-076); la vista previa de la pausa de un compromiso finito (P-9); «Terminó» sin decir que una deuda está pagada; no se puede reanudar una regla que agotó sus posiciones. Cumple: FR-006, FR-007, FR-035–FR-038, FR-076; P-9.
  - **Hecha** en A2c (#157), con «Pagar con una meta» (07·8e) en el mismo PR por decisión de un fundador («Cierre de A2»).
- [x] T073 [US7] (PR A2 · agente) El ciclo de vida (07·11) y `EndPreview`. Pone T072 en verde. Cumple: FR-006, FR-007, FR-036–FR-038, FR-076; 07·11.
  - **Hecha** en A2c (#157), con «Pagar con una meta» (07·8e) en el mismo PR por decisión de un fundador («Cierre de A2»).

---

## Phase 15: PR A2 · Actividad, transversal, gate y merge

- [x] T074 [P] [US2] (PR A2 · agente) Componentes del enlace de Actividad (07·13) en `src/features/activity/occurrence-link.test.tsx`: el enlace a la instancia solo para quien la tiene (lectura `occurrence_links`), y el movimiento igual a cualquier otro para la otra persona. Cumple: FR-019; F101-2.
  - **Hecha** en A2b (#155).
- [x] T075 [US2] (PR A2 · agente) El enlace en `/actividad/[id]` (07·13), unido por la capa de servidor, sin columnas nuevas en las vistas de Actividad. Pone T074 en verde. Cumple: FR-019; ADR-016 §11.1; 07·13.
  - **Hecha** en A2b (#155).
- [x] T076 [P] (PR A2 · agente) Estados de 07·15 que tocan a A2 (vacío en Yo y en Nosotros sin «$0», sin pareja, carga con skeleton, error de red distinto de vacío, nombre de 60, condición de 140, rango y desconocido, regla archivada con pendientes, reabierta por D1) y la prueba que recorre las claves de copy nuevas contra las palabras prohibidas. Cumple: FR-080, FR-081; contracts/ui.md.
  - **Hecha** en cada PR sobre lo suyo: A2a (#147), A2b (#155) y A2c (#157).
- [x] T077 [P] (PR A2 · agente) Accesibilidad: el área `recurrentes` en `tests/a11y/route-registry.ts`, y `tests/a11y/recurrences.a11y.ts` con la lista, crear y el detalle, en claro y en oscuro; WCAG AA, también el contorno punteado y el importe secundario; texto al 200 % sin romper filas a 390; movimiento reducido; sin scroll horizontal a 360, 390, 430, 1024 y 1440. Cumple: FR-081, SC-008.
  - **Hecha** en cada PR sobre lo suyo: A2a (#147), A2b (#155) y A2c (#157).
- [x] T077a (PR A2 · agente) **Selector de accesibilidad** (F142-3), primero la prueba y después el mapa:
  - en `tests/a11y-select.test.ts` (en rojo), fixtures para cada archivo nuevo de A2: `src/app/(app)/plan/recurrentes/**`, `src/features/recurrences/**`, `src/domain/recurrences/**`, `src/lib/db/recurrences.ts`, `tests/a11y/recurrences.a11y.ts` y las migraciones y pruebas `*_recurring*` y `*goal_status_events*`. Cada una debe pedir `tests/a11y/recurrences.a11y.ts` y el área `recurrentes` del registro;
  - en `scripts/a11y-select.mjs`: `tests/a11y/recurrences.a11y.ts` en `FILES` con el área `recurrentes`, `recurrentes` en `ROUTE_AREAS` (igual que en `tests/a11y/route-registry.ts`) y las reglas del área. **`src/app/(app)/plan/recurrentes/` va antes que la regla de presupuestos**, que hoy se lleva todo `plan/`;
  - **dependencias compartidas:** lo que importen Actividad (el enlace de 07·13, T075) y la tarjeta de `/plan` (T057) entra en `SHARED`, para que un cambio ahí corra todo. La guardia de imports de `tests/a11y-select.test.ts` lo exige.

  Sin esto, el gate puede salir verde sin correr las pruebas nuevas. Cumple: FR-081, SC-008; F142-3.
  - **Hecha** en A2a (#147: el área `recurrentes`, antes de la regla de presupuestos) y en A2b (#155: `src/lib/db/recurrences.ts` pasa a `SHARED`, porque lo importa Actividad). A2c (#157) no cambió el mapa.
- [x] T078 (PR A2 · agente) **Precondición del gate de A2:** auditar las tareas de test de A2 contra la matriz de capas (ADR-012 §4) y dejar constancia en la descripción del PR A2. Cumple: ADR-012 §4.
  - **Hecha** en cada PR sobre lo suyo: A2a (#147), A2b (#155) y A2c (#157).
- [x] T079 (PR A2 · agente) Validación del quickstart, §2, contra `juntia-dev` (`npm run verify`, `npm run e2e:dev -- tests/a11y/recurrences.a11y.ts` y `npm run e2e:dev` completo antes del push), con capturas PNG a 390 y 1440 px, en claro y en oscuro, de 07·1–07·5 y 07·8–07·13, comparadas con sus comps; el Deshacer de 6 s en gasto, ingreso y aporte, y su fallo honesto en los casos de research R9. **Las verificaciones de los comps que tocan a A2** ([design-comps.md](design-comps.md) de esta spec, «Verificaciones `[V]` abiertas»; F142-8, F142-14), cada una con su salida o su captura:
  - **Tomás, con y sin las programaciones privadas de Sara**, en 07·12 y 07·13, **en Yo y en Nosotros** (F142-14): en cada contexto, las dos capturas de Tomás son idénticas (y la tarjeta «Recurrentes» de `/plan`, 07·7, no cambia en ninguno de los dos);
  - la revisión en oscuro de 07·1, 07·3, 07·4, 07·10, 07·12 y 07·13, con el contraste AA de los estados nuevos (contorno punteado, importe secundario, estimado);
  - las palabras prohibidas en el copy visible de A2 (T076);
  - la iconografía con `AppIcon` y Phosphor (DEC-V03), sin iconos sueltos.

  Solo informa (regla 2). Depende de: T051–T077a (**solo tareas del PR A2**). Cumple: [quickstart.md](quickstart.md) §2; FR-081.
  - **Hecha** en los tres PR, con P1–P8 (sin `e2e:dev` completo obligatorio desde el 5 dic; P2):
    - **A2a (#147):** las corridas contra `juntia-dev` y las 68 capturas del arnés `tests/evidence/recurrentes.capture.ts` (17 pantallas, a 390 y 1440 px, en claro y en oscuro), 12 de ellas comparadas con sus comps, en la descripción del PR. Las dos diferencias funcionales con 07·5 entraron por T080;
    - **A2b (#155):** la corrida dirigida en `juntia-dev` que decidieron los fundadores, una vez, sobre `374b4ce`, con el candado y 2 workers: 8 de 8 (Tomás con y sin lo privado de Sara, y el Deshacer real en gasto, ingreso y aporte con sus fallos). Las capturas, de una página temporal con datos ficticios;
    - **A2c (#157):** la corrida dirigida en `juntia-dev` sobre `d8bd0ab`, una vez, con el candado y 1 worker, **aceptada junto con la integración de F157-3** (`tests/integration/recurrences-split-percents.test.ts`, en el gate), que acredita el caso de fondos insuficientes que la prueba 3a no cerró.

    La salida de `juntia-dev` no es evidencia de CI; la evidencia definitiva es el gate de cada PR («Cierre de A2»). Lo que queda abierto está en «Cierre de A2».
- [x] T080 (fundadores) Comprobar, viendo las pantallas implementadas del PR A2 **antes del merge**, que lo implementado es lo aprobado (P-5, P-7, P-8, P-9, P-12, P-13 y P-14). Depende de: T079. Cumple: FR-082; maestro §15.9; plan, «Verificaciones humanas».
  - **Hecha** en los tres PR, antes de cada merge: A2a, por los fundadores el 5 dic 2026; A2b, por Alejandro con las 52 capturas (literal: «creo q acabo vi las imagenes y als veo bien»); A2c, por Alejandro con las 36 capturas (literal: «Las vi, juntia-dev sí»). Detalle en «Cierre de A2».
- [x] T081 (gestor) Revisión adversarial de GPT del PR A2. Con el GO sobre el HEAD final y T080, marcarlo listo. **Merge solo con todos los checks obligatorios en verde sobre ese HEAD** y después de A1.2 (A2 no tiene migraciones). Depende de: T050, T078, T080. Cumple: reglas 3 y 4.
  - **Hecha** en los tres PR y en #158: GO de GPT, gate completo sobre el mismo HEAD y merge, con los runs de la tabla de «Cierre de A2». Con P1–P8, cada PR se marcó listo antes de la revisión (P3). El merge de cada uno dependía de A1.2: el estado de T050 está en esa tarea.

---

## Corte del PR B en dos PR (decisión de un fundador, 8 de diciembre de 2026)

B se entrega en **dos PR**, apilados y en borrador: **B1 (avisos) → B2 (calendario)**. Respuesta literal de Alejandro a la pregunta del gestor: «En dos». No se crean tareas nuevas: las que dicen «PR B» se leen como el PR que les asigna esta tabla.

| PR | Tareas | Pantallas | Migración |
| --- | --- | --- | --- |
| **B1 · avisos** | T082–T085; T088–T091; T092a; T092 y T094–T099 sobre lo suyo | 07·7 y 07·15 de lo suyo | `20261208120000_home_dismissals.sql` |
| **B2 · calendario** | T086–T087; T093 (con la siembra de D-8 de B2, que mide también «Por confirmar» e Inicio; el diagnóstico de #163 hizo una segunda siembra); T092 y T094–T097 sobre lo suyo, y su merge | 07·6 (b2) y 07·15 de lo suyo | Ninguna |

- **Lo que B1 no despliega (criterio de F142-9):** ningún enlace ni segmento al calendario. Mientras no exista, a «Por confirmar» se entra desde la cabecera de la lista de Recurrentes y desde la tarjeta de `/plan`; el segmentado «Calendario · Recurrentes» llega con B2.
- **T093 va en B2.** B1 la declara pendiente para B2 en su descripción.
- **CLS = 0 con el esqueleto** (abierta en «Cierre de A2»): se reparte por pantallas. B1 cubre las que existen al abrirlo (la lista, el detalle, «Por confirmar» e Inicio con el módulo, también el paso del esqueleto al contenido de lista → «Por confirmar»), en `tests/a11y/recurrences.a11y.ts`; B2, el calendario. Se cierra con el gate de cada PR y el tramo de T117.
- **Orden:** B2 se apila sobre B1. La migración de B1 se aplica en producción antes de su merge (T098, research R15); B2 no tiene migración. T097 se hace en cada PR, y el merge de B2 va después del de B1.

## Cierre de B (8 de diciembre de 2026)

B1 y B2 están en `main` y en producción. La migración de B1 se aplicó en producción **antes** de su merge, como pide R15 (T098); B2 no tiene migración. Rige P1–P8: el gestor marcó listo el candidato final antes de la revisión de GPT y el GO llegó después, para el merge. Las evidencias de cada tarea están en la descripción de su PR.

| PR | Rondas de GPT | HEAD con el GO de GPT | Gate completo sobre ese HEAD | Merge |
| --- | --- | --- | --- | --- |
| B1 · avisos, #160 | 3. Ronda 1: NO-GO acotado (F160-1, el tope de 5000 entradas no autorizado; F160-2, la paginación con respuestas obsoletas). Ronda 2: NO-GO acotado (F160-2a, el rechazo de la promesa de «Cargar más»). Ronda 3: GO técnico definitivo | `c7c943e` | [run 48112454321](https://github.com/flashwp3-ctrl/juntia/actions/runs/48112454321) | `4d2a7ba`, 8 dic 2026; despliegue de Vercel en producción, respuesta 200 |
| B2 · calendario, #161 | 2. Ronda 1: NO-GO acotado sobre `9503247` (F161-1, la condición según la versión efectiva de cada instancia; F161-2, el esqueleto obsoleto del segmentado; F161-3, la evidencia de privacidad). Ronda 2: GO técnico definitivo | `5d2f078` | [run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556) | `413f3fa`, 8 dic 2026 (padres `4d2a7ba` y `5d2f078`, árbol idéntico al HEAD aprobado); despliegue de Vercel en producción en success |

**T098, la migración de B1 en producción.** `20261208120000_home_dismissals.sql`, aplicada el 8 de diciembre de 2026 con el GO técnico definitivo sobre `c7c943e` y el «sí» de un fundador (Alejandro, literal: «Sí»), antes del merge. Etiqueta `db-prod-2026-12-08` sobre `c7c943e`. La evidencia está en el comentario T098 de #160:
- el inventario previo, de solo lectura: 19 migraciones, idénticas a `main`;
- sin datos reales que respaldar, como en la comprobación del 5 dic: sin copia;
- la guardia operativa, activa;
- el dry-run, solo con esa migración;
- la verificación posterior, de solo lectura, idéntica a la de `juntia-dev`: 20 migraciones, la tabla con RLS y 0 filas, las funciones con su dueño, su `search_path` vacío y sus permisos.

El inventario previo encontró `20261205120000` (#149) aplicada en producción. Eso dice que está presente; no dice en qué orden se aplicó respecto de su merge («Cierre de A2»).

**Defecto del borrado de cuenta, encontrado en B2 y corregido dentro de B2.** La limpieza del volumen D-8 en `juntia-dev` se detuvo en la comprobación previa del borrado administrativo de la 005 (`ACCOUNT_DELETION_CLOSURE: recurring_occurrence_links`), sin borrar nada.
- **La causa:** el cierre de `scripts/account-deletion/scope.sql` comparaba con `not in` columnas que admiten NULL. Faltaban guardas `is not null`:
  - en `recurring_occurrence_links` (`transaction_id` y `goal_entry_id`), que viene del PR A de la 007 (`9d90a41`);
  - en `goal_ledger_entries` (`transaction_id` y `voids_entry_id`), latente desde P0-4 de la 005 (`12ba8ee`).
- **El efecto:** fallaba cerrado, sin borrar nada, pero bloqueaba el borrado de esas cuentas.
- **La decisión:** Alejandro decidió corregirlo dentro de B2 (8 dic 2026, literal: «Dentro de B2»).
- **El arreglo:** las guardas y dos pruebas de integración en `tests/integration/account-deletion.test.ts`. Con el `scope.sql` anterior las dos fallan en `juntia-dev`; con el nuevo, las dos pasan. La frase correspondiente está en el contrato de borrado de la 005 (`specs/005-gate-mvp-1/contracts/account-deletion.md`).
- **Lo que no autoriza:** ningún borrado en producción ni el levantamiento de la guardia operativa.

**La sesión única de B2 en `juntia-dev`** (8 dic 2026), autorizada por adelantado por Alejandro (literal: «autorizo de una vez»), con 2 workers como máximo. Su salida no es evidencia de CI:
1. la siembra D-8: el recuento sembrado cuadró tabla por tabla con el esperado (descripción de #161);
2. T095 pasó: la E2E de la recurrencia mensual, el axe de B1 y del calendario en los dos temas y CLS = 0 en los 14 pasos;
3. la medición de T093 (abajo);
4. la limpieza con el borrado administrativo de la 005: la primera corrida se detuvo por el defecto, sin borrar nada. Con el arreglo llegó a `verified` y dejó 0 filas; una consulta de solo lectura posterior lo confirma.

**T093, aceptada solo como medición de laboratorio SQL**, no como p75 ni como validación del rendimiento en el navegador. Sara, con D-8 y 3 repeticiones (descripción de #161):

| Lectura | Yo | Nosotros |
| --- | --- | --- |
| `home_pending_module` | 5,90 s; 109 951 bytes | 1,18 s; 21 632 bytes |
| `recurring_pending_counts` | 5,83 s | 1,18 s |
| una página de «Por confirmar» | 4,64 s | 1,19 s |
| el calendario de dos meses | 0,54 s | 0,13 s |
| `recurring_expense_total` | 0,29 s | 0,08 s |
| `dismiss_home_pending('me')` | 12,2 s, con 964 entradas | — |
| `home_dismissals` guardado | 109 896 bytes | — |

**Queda pendiente de diagnóstico** el coste con D-8 de `home_pending_module`, `recurring_pending_counts`, `recurring_pending` y `dismiss_home_pending`. No se optimizó en B2.

**Decisiones de un fundador durante B** (maestro, 29.19):
- **B en dos PR** (Alejandro, 8 dic 2026, literal: «En dos»), arriba.
- **T095 de B1 en `juntia-dev`** (literal: «Sí, juntia-dev»), en tres corridas autorizadas («Sí, segunda corrida» y «Tercera corrida»): las dos primeras no llegaron a correr la E2E ni el axe porque el puerto 3400 estaba ocupado por un proceso de la sesión; la tercera pasó.
- **T096 de B1:** Alejandro aprobó las 36 capturas (literal: «Las apruebo»). La colocación del módulo de Inicio a 1440 px, debajo del héroe y no a su derecha como en el comp 07·7g, es una **desviación visual aceptada** (literal: «Lo acepto»).
- **El defecto del borrado, dentro de B2** (literal: «Dentro de B2»), arriba.
- **La sesión única de B2 en `juntia-dev`** (literal: «autorizo de una vez»), arriba.
- **T096 de B2:** Alejandro aprobó las 8 capturas del calendario 07·6 (Yo y Nosotros, a 390 y 1440 px, en claro y en oscuro, con datos ficticios) (literal: «Las apruebo»).
- **Un PR independiente de diagnóstico y rendimiento de T093** (Alejandro, 8 dic 2026, literal: «Sí, después de B2»). Va después de B2 y antes del cierre de la 007. Empieza por el diagnóstico y no compromete ninguna solución de arquitectura. GPT prohibió, como sustituto del diagnóstico, cambiar presupuestos, introducir topes funcionales, subir timeouts y ampliar la caché.

**Lo que queda abierto de B, sin darlo por cerrado:**
- **T099 (B.2):** los merges están hechos, pero **la guardia operativa sigue activa**. El ensayo de borrado está en verde en los dos gates; no consta `closure.sql` en producción después de B ni el registro formal del levantamiento, y ni GPT ni ningún fundador lo han autorizado (detalle en T099).
- **T050 (A1.2):** abierta, como en «Cierre de A2».
- **T019 (`SQLSTATE 57014`):** pendiente de diagnóstico, no bloqueante, ligado a T121.
- **T093:** era abierta al cerrar B: la medición de laboratorio SQL estaba hecha y aceptada, y faltaban el diagnóstico, en el PR aparte aprobado, y la validación del rendimiento de la aplicación. **Cerrada el 9 de diciembre de 2026**, con #163, #164 y O1 aplicada en producción y verificada (T093).
- **La condición histórica por versión** en el detalle de una regla (`src/features/recurrences/load.ts`) y en «Por confirmar» (`pending-model.ts`): toman la condición de la versión vigente para las instancias de otra versión. Se corrige con el mismo patrón que F161-1, aparte y **antes del cierre de la 007** (T087). **Corregida en el PR de la solución de T093**, un commit por pantalla, con `condition-history.test.ts`: «Por confirmar» lee el detalle solo de las reglas de la página que lo necesitan; el detalle usa las versiones que ya trae.
- **CLS = 0 con el esqueleto:** pasó en el gate de cada PR; falta el tramo de T117, que se lanza después de B.2.

## Phase 16: PR B · migración, borrado y restaurador de `home_dismissals` (D4)

- [x] T082 (PR B · agente) pgTAP en `supabase/tests/15f_home_dismissals.test.sql` (en rojo): el conjunto reconocido; una entrada ajena o inventada se descarta sin error y sin revelar nada; tres cuentas, con el módulo de Tomás idéntico con y sin las programaciones privadas de Sara en Yo y en Nosotros; deshacer una omisión y una regla retroactiva hacen reaparecer el módulo; el **caso E de D-7**, pasos 1 a 5 (al omitir y deshacer antes de la fecha, el módulo reaparece), comprobando que `entered_at` nunca es una fecha futura. **El PR B empieza en borrador, apilado sobre el HEAD del PR A2 con GO** (T081). Cumple: FR-050, FR-051; C-4; research R11; D4, D7; F141-7, F141-23.
- [x] T083 [P] (PR B · agente) `tests/integration/account-deletion.test.ts` y el restaurador (`12_restore_schema.test.sql`, `restore-planning.test.ts`) ampliados con `home_dismissals` (en rojo), con los mismos elementos que el gate de borrado de A1. Cumple: research R14; F141-12.
- [x] T084 (PR B · agente) Migración `supabase/migrations/<ts>_home_dismissals.sql`: la tabla de data-model §8, con RLS solo de su dueña; `dismiss_home_pending(context, entries)`, `security definer`, con upsert de la intersección y sin idempotencia (repetir da el mismo resultado); `home_pending_module(context)`, con `{own, couple, entries, show}`; el inventario de `execute` ampliado con `dismiss_home_pending`. Pone T082 en verde. Cumple: FR-050; data-model §8; research R3, R11.
- [x] T085 (PR B · agente) Borrado administrativo completo para `home_dismissals` (`scope.sql`, `delete-account.sql`, `closure.sql`, la fase 3 de `run.mjs` y el contrato de la 005) y restaurador (`order-restore-data.mjs`, después de `profiles`; `check-invariants.sql`), con el **ensayo de `scripts/restore-drill.sh`** sobre un respaldo con `home_dismissals`: el recuento de filas y la huella de la tabla, antes y después, iguales (F142-5). La tabla queda fuera de la exportación financiera. Pone T083 en verde. Cumple: research R14; F141-12.

---

## Phase 17: User Story 3 - Calendario de lo previsto (Priority: P1) · PR B

- [x] T086 [P] [US3] (PR B · agente) Componentes del calendario (07·6) en `src/features/recurrences/calendar/calendar.test.tsx` y `expense-total-card.test.tsx`: en móvil, lista por fecha con flechas de mes, sin cuadrícula; en escritorio, lista ancha con panel (P-6); el mes actual y el siguiente por defecto; `?vista=calendario&mes=AAAA-MM`; el total b2 con fijos y estimados por separado, el rótulo y las notas literales de P-3 en Yo y en Nosotros, y la ausencia sin cifra (ADR-017 `[V]` 3); las cifras de D-6 (antes $160.000, vinculado $95.000, deshecho $160.000; estimados $180.000–$240.000); el copy del total sin palabras prohibidas (ADR-017 `[V]` 7); el calendario no muestra movimientos reales sin instancia. Cumple: FR-040–FR-047; ADR-017 `[V]` 3, 7; P-1–P-3, P-6. **B2:** hecha, en rojo antes de T087.
- [x] T087 [US3] (PR B · agente) **El segmentado «Calendario · Recurrentes»** de `/plan/recurrentes` (P-7), que llega aquí y no en A2 (F142-9), con el segmento «Calendario» (07·6), `ExpenseTotalCard` en `src/features/recurrences/calendar/`, y confirmar, vincular u omitir desde el calendario con las hojas de A2. La prueba del segmentado se añade a `recurrences-list.test.tsx` (en rojo) antes. Pone T086 en verde. Cumple: FR-040–FR-047; P-7; 07·6; F142-9. **B2:** hecha; el segmentado también en la carga (`loading.tsx`), sin vista actual. Revisión de #161: el calendario toma la condición de la versión efectiva de cada instancia (F161-1) y el esqueleto del segmentado solo dura mientras su navegación está pendiente (F161-2). **Pendiente, fuera de B2 (F161-1):** el detalle de una regla (`load.ts`) y «Por confirmar» (`pending-model.ts`, de B1) también toman la condición de la versión vigente para las instancias de otra versión; se corrige aparte.

---

## Phase 18: User Story 8 - Avisos dentro de la app (Priority: P2) · PR B

- [x] T088 [P] [US8] (PR B · agente) Componentes de «Por confirmar» y del módulo de Inicio en `src/features/recurrences/pending-list.test.tsx` y `src/features/home/home-pending-module.test.tsx`: la lista con cursor en páginas de 30, «Todo confirmado» sin culpa y 30 por confirmar; el módulo solo con recuentos y sin importes (P3 (a)), «Revisar» lleva a «Por confirmar» y desde Inicio no se confirma (C-1); el descarte devuelve la lista opaca de entradas y el módulo reaparece ante cualquier entrada nueva. Cumple: FR-050, FR-051; C-1, C-4; P-10.
- [x] T089 [US8] (PR B · agente) La ruta `/plan/recurrentes/por-confirmar` (07·7) y **su entrada dentro de Recurrentes** (F142-9): el acceso desde el segmentado y desde la tarjeta de `/plan`, con el recuento autorizado de `recurring_pending_counts` (FR-050), **sin badge en la pestaña Plan** (C-7). La prueba de la entrada y del recuento se añade a `pending-list.test.tsx` (T088). Cumple: FR-050; C-7; 07·7; F142-9.
- [x] T090 [US8] (PR B · agente) `HomePendingModule` en `src/features/home/` (07·7), con `home_pending_module` y `dismiss_home_pending`. Junto con T089, pone T088 en verde. Cumple: FR-050; C-1, C-4; P-10; 07·7.

---

## Phase 19: PR B · transversal, gate, producción y merge

- [x] T091 (PR B · agente) **Spec E2E nueva `tests/e2e/recurrences.e2e.ts`** (D3; el sexto hueco, tope 6 de 6): crear una recurrencia mensual de gasto fijo con fecha inicial pasada, confirmarla en un toque desde «Por confirmar», ver el gasto en Actividad y deshacer (C-3). Con fechas relativas al día real (research R18). Depende de: T063, T089. Cumple: FR-093; Q19; D3; 28.13.
- [x] T092 [P] (PR B · agente) Accesibilidad y CLS: el calendario y «Por confirmar» en `tests/a11y/recurrences.a11y.ts` y en `tests/a11y/route-registry.ts`, en claro y en oscuro, con el texto al 200 % sin cortar importes ni fechas (F142-8), sin scroll horizontal a 360, 390, 430, 1024 y 1440; las rutas nuevas en `CLS_ROUTES` de `scripts/release-leg.mjs` y en sus rutas de prueba, sin lanzar el job. Cumple: FR-081, SC-008. **B1:** hecha para «Por confirmar», su entrada y el módulo de Inicio (axe en los dos temas, 200 %, sin scroll horizontal; registro «Por confirmar vacío en Yo»; tramo `cls-recurrentes-por-confirmar`, sin lanzar). **B2:** el calendario en Yo y en Nosotros (axe a 390 y a 1440 con el panel, los dos temas, 200 %, sin scroll horizontal), CLS = 0 de su carga y del paso lista → calendario con el esqueleto, el registro «Calendario vacío en Yo» y el tramo `cls-recurrentes-calendario` (29 tramos), sin lanzar.
  - **Hecha** en B1 (#160, gate [run 48112454321](https://github.com/flashwp3-ctrl/juntia/actions/runs/48112454321) sobre `c7c943e`) y en B2 (#161, gate [run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556) sobre `5d2f078`). Los dos tramos de CLS están definidos y **sin lanzar**: se miden en T117, después de B.2. Un tramo no medido no equivale a pasado.
- [x] T092a (PR B · agente) **Selectores de E2E y de accesibilidad** (F142-3), primero la prueba y después el mapa:
  - **el problema** (F142-3): `classify()` de `scripts/e2e-select.mjs` devuelve la **primera** regla que coincide. Hoy `src/features/expenses/annotate-sheet.tsx` y cualquier `*_goal_status_events.sql` (por `_goal`) caen en Metas (spec 4), `src/app/(app)/plan/**` cae en Presupuestos (spec 5) y `src/features/home/`, `src/features/activity/` y el resto de `src/features/expenses/` son neutros. Si solo se añade otra regla, Recurrentes quedaría detrás de esas y la spec 6 no correría;
  - **el algoritmo** (F142-3), con **dos conjuntos de archivos separados**:
    - **los archivos históricos** (los que existen en `0b1fb13`, el snapshot de abajo): `classify()` conserva **intacta** su clasificación (las reglas en el mismo orden, con `BOTH`, `GOALS`, `BUDGETS`, `NEUTRAL` y el **fallback** «compartido o sin clasificar» → todas). Encima, la lista `RECURRENCES_DEPS` (las dependencias históricas que usa Recurrentes) solo **suma** la 6: el resultado es lo de antes ∪ {6}. Nada se quita ni cambia de orden. Como `ALL` pasa a ser las seis, un archivo histórico que caía en el fallback **sigue pidiendo todas**;
    - **los archivos nuevos y exclusivos de Recurrentes** (`src/features/recurrences/**`, `src/domain/recurrences/**`, `src/lib/db/recurrences.ts`, `supabase/(migrations|tests)/*_recurring*` y `*_home_dismissals*`, y `tests/e2e/recurrences.e2e.ts`), que no coinciden con ninguna regla histórica y sin más caerían en el fallback: una **regla de área explícita**, `RECURRENCES_AREA`, evaluada antes del fallback, los clasifica en 1–3 y **6** (opción B). Solo cubre rutas que no existían en `0b1fb13`, así que no reduce la cobertura de ningún archivo histórico; lo compartido o desconocido sigue cayendo en el fallback;
  - **en `tests/e2e-select.test.ts` (en rojo)**, primero los fixtures explícitos, cada uno con el conjunto **completo** que debe pedir:
    - **los archivos nuevos y exclusivos** (`RECURRENCES_AREA`: `src/features/recurrences/**`, `src/domain/recurrences/**`, `src/lib/db/recurrences.ts`, `*_recurring*` y `*_home_dismissals*`, la propia spec) → 1, 2, 3 y **6**, por la regla explícita y no por el fallback;
    - **las páginas bajo `/plan/recurrentes/**`**, en un fixture **separado**: la regla `BUDGETS` actual (`^src/app/(app)/plan/`) se **conserva**, así que piden 1, 2, 3, **5 y 6**;
    - **Anotar:** `src/features/expenses/annotate-sheet.tsx` → 1, 2, 3, **4 y 6** (sigue en Metas y suma Recurrentes);
    - **las dependencias de confirmación y Deshacer:** las acciones de escritura y anulación de MVP-1 que usan las hojas de A2 (por ejemplo `src/features/expenses/actions.ts` y `goal-funding/`) → su base actual **más la 6**, con el conjunto escrito en el fixture;
    - **la tarjeta de `/plan`** (`src/app/(app)/plan/(resumen)/page.tsx`) → 1, 2, 3, **5 y 6**;
    - **las migraciones compartidas:** `*_goal_status_events.sql` → 1, 2, 3, **4 y 6**;
    - **Inicio y Actividad:** el módulo de Inicio y su carga (base neutra) → 1, 2, 3 y 6; **`src/app/(app)/actividad/[id]/page.tsx`**, que hoy cae en el fallback → **las seis** (ejemplo explícito de que el fallback se conserva);
    - lo compartido, lo desconocido o un fallo del script → las **seis**;
  - **fixtures históricos:** los casos que ya existen en `tests/e2e-select.test.ts` se actualizan a la spec 6: donde esperaban `ALL` o todas, ahora esperan las **seis**; los `missing` y los conjuntos completos se reescriben (por ejemplo, con la spec 6 todavía sin archivo en el commit, `missing` la incluye y `all` sigue en `true`). Ninguno pierde una spec que pedía;
  - **prueba de no regresión contra una referencia independiente** (F142-3): **antes de tocar el selector**, se genera un **snapshot inmutable**, `tests/fixtures/e2e-select-baseline-0b1fb13.json`, con la selección de cada ruta del árbol histórico, listada con `git ls-tree -r --name-only -z 0b1fb13` (no con `git ls-files 0b1fb13`, que toma el SHA como patrón, devuelve cero archivos y sale con 0). El selector aprobado en ese commit se extrae con `git show 0b1fb13:scripts/e2e-select.mjs` a un `.mjs` temporal (solo importa módulos nativos de Node) y se importa desde ahí; para cada ruta se usa su función pública, `selectSpecs([ruta], () => true).specs`, sin tocar `classify()`. La prueba exige que el snapshot **no esté vacío**, que contenga **exactamente** las rutas de `git ls-tree -r --name-only -z 0b1fb13` (hoy, 2.609 blobs), y que sus selecciones salgan del selector original de ese commit. No depende de `main`, que cambia, y nunca se regenera desde el selector nuevo: si el script nuevo lo reescribe, la prueba falla. Para **cada archivo histórico** del snapshot, su selección anterior es un **subconjunto** de la nueva, incluidos los del fallback (las cinco de antes ⊆ las seis). Los archivos nuevos no están en el snapshot y se prueban con sus fixtures;
  - **en `scripts/e2e-select.mjs`:** la spec 6 en `SPECS`, `ALL` con las seis, `RECURRENCES_AREA` como regla de área para los archivos nuevos y `RECURRENCES_DEPS` como suma sobre los históricos;
  - **guardia de imports para E2E:** la guardia de `tests/a11y-select.test.ts` protege solo el selector de accesibilidad. En `tests/e2e-select.test.ts` se añade una guardia equivalente, con `tests/support/import-graph.mjs`: el **cierre transitivo** de los imports de las rutas que recorre la spec 6 (`/plan/recurrentes`, `/plan/recurrentes/por-confirmar`, Inicio y `/actividad/[id]`), **incluidos sus `layout.tsx`** (`src/app/(app)/layout.tsx` y los de cada segmento), debe pedir la 6 o todas. **Los imports que la guardia no puede resolver** (`unfollowableImports`) **la hacen fallar** de forma explícita, como F70-4 en la de accesibilidad. Si alguien añade un import nuevo sin mapearlo, la prueba falla;
  - **el tope no cambia:** seis specs E2E, sin ampliar D3; el coste de la unión en el job `e2e` se mide en el gate de B (T097) y se anota en el PR B;
  - en `tests/a11y-select.test.ts` y `scripts/a11y-select.mjs`: el calendario, «Por confirmar» y el módulo de Inicio (`HomePendingModule` y su carga entran en `SHARED`, porque los importa Inicio).

  Cumple: FR-093, SC-008; F142-3.
- [x] T093 (PR B · agente) **Rendimiento** contra `juntia-dev`, con el volumen D-8 y D-3 diaria: el calendario de dos meses, «Por confirmar», Inicio y el total del mes dentro de los umbrales de §15.7 (ADR-016 P7; ADR-017 `[V]` 8); y la **medición del `jsonb`**: el tamaño en bytes del conjunto guardado en `home_dismissals` y el de la respuesta de `home_pending_module`, con su tiempo. Es una medición, no un tope nuevo. Es laboratorio en la rama y se reporta así, no como p75. Los resultados van a la descripción del PR B. Cumple: ADR-016 P7; ADR-017 `[V]` 8; research R11; F141-23. **B2:** el generador y la siembra están en la rama (`scripts/dev-target/volume-d8.mjs`, `seed-volume-d8.mjs`, con el guardia probado); la siembra, la medición y la limpieza se ejecutan en la única sesión de B2 en `juntia-dev`, con autorización de un fundador. Hechas el 8 de diciembre de 2026; los resultados están en la descripción de #161. Se acepta como medición de laboratorio SQL, no como p75 ni como validación completa del rendimiento en el navegador. **Pendiente de diagnóstico:** el coste con D-8 de `home_pending_module`, `recurring_pending_counts`, `recurring_pending` y `dismiss_home_pending` (de 5 a 12 s en Yo). No se optimiza en B2; el PR aparte de diagnóstico lo propone el gestor.
  - **Medición de laboratorio SQL completada y aceptada; la tarea sigue abierta** por el diagnóstico y la validación del rendimiento de la aplicación. La medición se hizo en la sesión única de B2 en `juntia-dev` (8 dic 2026), con las cifras de Yo y de Nosotros en «Cierre de B» y en la descripción de #161. No es p75 ni validación del rendimiento en el navegador. **El diagnóstico sigue abierto:** Alejandro aprobó un PR independiente de diagnóstico y rendimiento, después de B2 y antes del cierre de la 007 (8 dic 2026, literal: «Sí, después de B2»; maestro, 29.19).
  - **Diagnóstico hecho en #163** (8 dic 2026), con la segunda siembra de D-8 en `juntia-dev` (literal: «Sí, limpiando al final»). El informe está en [t093-diagnostico.md](t093-diagnostico.md).
    - **La causa:** en `recurring_occurrences_between`, el `left join eff2` se ejecuta como lado interior de un *nested loop*, porque el planificador estima 1 fila de fuera y son 1096. Por eso cada fila en rango recorre toda la tabla `transactions` con su RLS (`is_couple_member` por fila): 4,70 de los 4,97 s en Yo.
    - **Dirección aprobada por GPT** en su ronda 1 sobre #163 (informe, §6.1); no hay nada implementado. Lo que fija:
      - **O1 es el primer experimento:** una reescritura localizada de `eff2`. La materialización es una candidata, no una decisión cerrada. No necesita ADR mientras conserve la arquitectura y el contrato.
      - **El PR de la solución agrupa** O1 con las condiciones históricas de `load.ts` y `pending-model.ts`, sus pruebas y su documentación, con un commit identificable por cambio.
      - **Ese PR valida:** compara los resultados canónicos antes y después con la RLS real; conserva la semántica de los estados y de las cadenas; mide los planes y la latencia con D-8, con la ablación del descarte corregida (F163-1); y valida el rendimiento en la app.
      - **O4** solo si las mediciones después de O1 lo justifican. **O2, O3 y O5 quedan fuera.**
      - Ni timeouts, ni topes, ni presupuestos, ni caché, ni políticas. T050 y T099 siguen abiertos, con la guardia operativa activa.
    - **El PR de la solución** (en borrador): la herramienta endurecida (los menores de la ronda 2, la validación de cada valor, la parte A con el conjunto vacío y la vida de los tokens de dev en 300 s); la candidata O1 (`eff2` materializada, migración `20261209120000`); la equivalencia canónica en pgTAP; y las dos condiciones históricas. El 9 de diciembre se midió en `juntia-dev`, con el «sí» de Alejandro (informe §7). La equivalencia no da ningún caso distinto. `transactions` se recorre una sola vez (`loops=1`). En Yo, el núcleo pasa de 4,32 a 0,058 ms por fila en rango. El módulo de Inicio baja de 5 975 a 146 ms, y el descarte de 12 767 a 492 ms. En la app, con el contexto verificado (F164-1; segunda corrida del 9 de diciembre de 2026, que invalida la primera), Inicio en Yo sale en 0,75 s, «Por confirmar» en Nosotros en 1,44 s y el descarte en 0,93 s, con CLS = 0; es laboratorio, no p75 (informe §7.6, con la conciliación de los criterios). O4 no se justifica. Falta producción (R15).
    - **T093 sigue `[ ]`** hasta que la solución elegida esté en producción y medida, junto con la validación del rendimiento de la aplicación.
  - **Cerrada el 9 de diciembre de 2026** ([informe §7.10](t093-diagnostico.md)): **O1 aplicada en producción y verificada; la medida que cuenta es la de D-8 en `juntia-dev`, porque la de producción (0 reglas) no es representativa.** Alejandro aceptó cerrarla así (literal: «Sí, cerrarla así (Recomendado)»). La línea anterior se conserva como estaba.
    - **#164:** GO técnico definitivo de GPT sobre `b2f8325`, gate [run 48326829815](https://github.com/flashwp3-ctrl/juntia/actions/runs/48326829815); merge `b3018fa` (padres `cdedd56` y `b2f8325`), Vercel en success.
    - **R15 en producción**, con el «sí» de Alejandro antes de cada escritura (literales: «Sí, vincula», «Sí, aplica», «Sí, ciérralo»): el inventario y el dry-run solo listaban `20261209120000_recurring_between_eff2.sql`; recuentos de producción de solo lectura; la definición vigente de la función guardada fuera del repo (referencia de verificación y de reversión, **no un respaldo de datos**); la guardia operativa activa; y se aplicó solo esa migración, desde `b2f8325`, el 9 de diciembre de 2026, **antes** del merge (15:14:54 UTC). La hora exacta de la aplicación no quedó registrada. Etiqueta **`db-prod-2026-12-09` → `b2f8325`**.
    - **Sin copia de datos, con una limitación declarada:** R15 y la 32.4 piden comprobar en solo lectura que no hay datos reales con la consulta del caso de 002-T097. Esta vez solo se hicieron los recuentos (7 movimientos, 0 reglas recurrentes y 2 usuarios), compatibles con la consulta del 5 dic (29.17), pero sin repetirla en su forma completa. La migración solo hace `create or replace` de una función `stable`, sin DML ni DDL de tablas, y el proyecto, en el plan Free, no tiene copias gestionadas. Detalle y orden de los pasos en el informe §7.10. **Ratificada solo para #164** por Alejandro el 9 dic 2026 (literal: «La ratifico solo para #164 (Recomendado)»); no es precedente, y el PR C hace R15 completo (maestro 29.20).
    - **Verificación posterior:** la definición desplegada difiere de la anterior **solo en `eff2 AS MATERIALIZED`** (md5 antes `63b9c21b793b9b0388dbd83339131e4d`, después `f7f00659068cffff2aeabc569ac24e31`); dueño `postgres`, `stable`, `security invoker`, `search_path` vacío y la ACL igual (`postgres`, `authenticated`, `juntia_writer`); las dependencias iguales (`pg_proc` 6, `pg_rewrite` 1); la migración figura registrada.
    - **Medición en producción, no representativa:** producción tiene 0 reglas recurrentes, 7 movimientos y 2 usuarios (solo recuentos). El `EXPLAIN ANALYZE` no destructivo (como `postgres`, contexto `any`, del 1 de enero de 2026 a hoy + 400 días) da 7,3 ms y 0 filas. **La evidencia de rendimiento es la de D-8 en `juntia-dev`** (informe §7.1–§7.6).
    - **Las tres precisiones de GPT sobre el informe**, registradas en él: (a) `sonda.detectado` solo acredita contenido no exclusivamente compartido; «solo filas de Sara» sale de `sonda.visto.names` (30 nombres «Volumen D-8 · Sara NN», ninguno «compartida»; §7.6); (b) el CLS de la tabla es una mediana de valores redondeados a tres decimales: no acredita un CLS exactamente cero en cada carga ni cierra T117 (§7.6); (c) la segunda limpieza, de 14:25 a 14:31 Z, hasta `verified` y con los 11 recuentos en 0, separada de la de §7.8 (§7.9).
    - **No cierra:** T117 (p75 de campo y tramo de CLS), T050, T099 (la guardia operativa sigue activa) ni T019.
- [x] T094 (PR B · agente) **Precondición del gate de B:** auditar las tareas de test de B contra la matriz de capas (ADR-012 §4), con «Las specs E2E nuevas son 1 (D3)», y dejar constancia en la descripción del PR B. Cumple: ADR-012 §4. **B2:** en la descripción del PR de B2; 0 specs E2E nuevas.
- [x] T095 (PR B · agente) Validación del quickstart, §3, contra `juntia-dev`: `npm run e2e:dev -- tests/e2e/recurrences.e2e.ts` y después `npm run e2e:dev` completo antes del push; el total b2 cuadra con D-6; el módulo de Inicio no muestra importes y reaparece solo con una entrada nueva; capturas PNG a 390 y 1440 px, en claro y en oscuro, de 07·6 (b2), 07·7 y 07·15, comparadas con sus comps; el ensayo de borrado y de restauración en verde. **Las verificaciones de los comps que tocan a B** ([design-comps.md](design-comps.md) de esta spec, «Verificaciones `[V]` abiertas»; F142-8, F142-14), cada una con su salida o su captura:
  - **Tomás, con y sin las programaciones privadas de Sara**, en 07·7 (el módulo de Inicio y «Por confirmar») y en el calendario, **en Yo y en Nosotros** (F142-14): en cada contexto, las capturas de Tomás son idénticas;
  - **las cifras y la ausencia según el contexto** (D-6): en Nosotros, las cifras de b2; en Yo de Tomás sin programaciones, ninguna cifra, la ausencia dicha como ausencia;
  - la **variante sin total** (Q15 (a)) completa y usable por sí sola, sin depender de la tarjeta del total;
  - el **texto al 200 %** en el calendario y en «Por confirmar», sin cortar importes ni fechas (también en T092);
  - la revisión en oscuro de 07·6, 07·7 y 07·15, con el contraste AA;
  - la iconografía con `AppIcon` y Phosphor (DEC-V03).

  Solo informa (regla 2). Depende de: T082–T094 (**solo tareas del PR B**). Cumple: [quickstart.md](quickstart.md) §3; FR-081.
  **B2:** la corrida dirigida de juntia-dev del 8 de diciembre de 2026 (e2e de recurrencia mensual; axe de B1 y del calendario en los dos temas; CLS = 0) y las capturas de 07·6 están en la descripción de #161. **F161-3:** Tomás, con y sin las privadas de Sara, en el calendario y en «Por confirmar» (en Yo y en Nosotros: HTML, RSC, el texto pintado con sus totales y recuentos) y en Inicio (HTML y RSC), dentro de la prueba de privacidad de F147-6, que corre en el gate. D-6 queda conciliado así: la cadena en `15c_recurring_chain` (pgTAP), el filtro y la ausencia del total en `15e_recurring_total` (pgTAP) y las cifras de los tres momentos en `expense-total-card.test.tsx`.
  - **Hecha** en los dos PR, con P1–P8 (sin `e2e:dev` completo obligatorio desde el 5 dic; P2):
    - **B1 (#160):** corrida dirigida en `juntia-dev` sobre `2e3958a`, con 2 workers, autorizada por Alejandro (literal: «Sí, juntia-dev»), en tres corridas: la 1.ª, con `--schema`, aplicó la migración en `juntia-dev` y pasó pgTAP `15f_home_dismissals` (86 de 86); la 3.ª pasó la spec E2E 6 (1 de 1) y el axe de B1 (3 de 3, con CLS = 0 con el esqueleto a 390 y a 1440). Las 36 capturas, de una página local con datos ficticios;
    - **B2 (#161):** la sesión única del 8 dic 2026 («Cierre de B») y F161-3, arriba.

    La salida de `juntia-dev` no es evidencia de CI; la evidencia definitiva es el gate de cada PR, que incluye el ensayo de borrado y de restauración («Cierre de B»).
- [x] T096 (fundadores) Comprobar, viendo las pantallas implementadas del PR B **antes del merge**, que lo implementado es lo aprobado (P-1 a P-3, P-6, P-10 y C-4). Depende de: T095. Cumple: FR-082; maestro §15.9.
  - **Hecha** en los dos PR, antes de cada merge: B1, por Alejandro con las 36 capturas (8 dic 2026, literal: «Las apruebo»), con la colocación del módulo de Inicio a 1440 px aceptada como desviación visual respecto del comp 07·7g (literal: «Lo acepto»); B2, por Alejandro con las 8 capturas del calendario 07·6 (8 dic 2026, literal: «Las apruebo»). Detalle en «Cierre de B».
- [x] T097 (gestor) Revisión adversarial de GPT del PR B. Con el GO sobre el HEAD final y T096, marcarlo listo; gate completo sobre ese HEAD. Depende de: T081, T094, T096. Cumple: reglas 3 y 4.
  - **Hecha** en los dos PR: B1, GO técnico definitivo en la ronda 3 sobre `c7c943e`, gate [run 48112454321](https://github.com/flashwp3-ctrl/juntia/actions/runs/48112454321); B2, GO técnico definitivo en la ronda 2 sobre `5d2f078`, gate [run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556). Con P1–P8, cada PR se marcó listo antes de la revisión (P3). Las rondas, en «Cierre de B».
- [x] T098 (gestor, con el «sí» de un fundador) **Paso B.1:** el protocolo de T049 para la migración de `home_dismissals` (consulta de solo lectura, copia si hay datos reales, «sí» antes de cada escritura, guardia operativa activa), aplicarla y verificarla con `supabase migration list` y el catálogo. Depende de: T097. Cumple: research R15; FR-065 (005); decisión 32.4.
  - **Hecha** el 8 dic 2026, **antes** del merge de B1: `20261208120000_home_dismissals.sql`, con el «sí» de Alejandro (literal: «Sí») y la guardia operativa activa. Etiqueta `db-prod-2026-12-08` sobre `c7c943e`; la evidencia, en el comentario T098 de #160. Detalle en «Cierre de B».
- [x] T099 (gestor) **Paso B.2:** merge del PR B, después de A2, con todos los checks en verde sobre el HEAD. La guardia operativa se levanta con el PR mergeado, el ensayo de borrado en verde y `closure.sql` ejecutado en producción sin paradas. Depende de: T098. Cumple: research R14, R15.
  - **Hecho el 9 dic 2026 por el gestor**, con R15 completo. El PR B ya estaba en `main` (`4826dd7`, la base del PR C).
  - Se corrió el cierre contra producción: el `scope.sql` de `main`, sobre las 2 cuentas, dentro de `begin`/`rollback` y sin escribir. **Salió sin paradas**, y sus recuentos coinciden con el inventario de T115.
  - **La guardia operativa de B queda levantada.** Literal de Alejandro: «Sí, levantarla (Recomendado)».
  - T050, la guardia de A1, sigue aparte y abierta.
  - **Estado (8 dic 2026):** los merges están hechos, cada uno sobre su HEAD aprobado y con su gate en verde: B1 en `4d2a7ba` y B2 en `413f3fa`, con su despliegue en producción. **Sigue abierta: la guardia operativa sigue activa.** El ensayo de borrado está en verde en los dos gates, pero no consta una ejecución de `closure.sql` en producción después de B, y nadie ha registrado el levantamiento formal de la guardia; GPT no lo autorizó. El arreglo del borrado de B2 tampoco autoriza borrados en producción ni levantar la guardia («Cierre de B»).

---

## Phase 20: ADR de los Atajos (D5) — antes del código del PR C

- [x] T100 (agente, PR documental) Redactar el ADR corto de los Atajos, `docs/adr/ADR-019-atajos-de-captura.md` (el número libre siguiente), que recoja la entidad propia `capture_presets`, el contexto privado XOR compartido, el tope (la propuesta del plan, **10 privados por persona y 10 compartidos por pareja**, que el ADR confirma o cambia), los campos de FR-073, la exportación y el borrado. Solo `.md`, en su propio PR, por GPT → GO. No bloquea A1, A2 ni B. Cumple: D5; FR-070–FR-075; research R13; `CLAUDE.md` §9.
  - **Redactado** el 9 dic 2026, con estado **Propuesto**: [ADR-019](../../docs/adr/ADR-019-atajos-de-captura.md). Alejandro respondió sus siete preguntas el 9 dic 2026, y el ADR ya las recoge (literales en su sección «Decisiones de un fundador»): P1, el tope de 10 y 10 («10 y 10 (Recomendado)»); P2, el importe empieza vacío al crear desde un movimiento («Empieza vacío (Recomendado)»); P3, el contexto empieza en «Solo yo» («Empieza en «Solo yo» (Recomendado)»); P4, Anotar en Yo enseña los propios y los de la pareja («Yo ve los suyos y los de la pareja (Recomendado)»); P5, cualquiera de los dos edita o borra uno de la pareja, con auditoría («Cualquiera, con auditoría (Recomendado)»); P6, idempotencia en las altas y contexto no editable («Sí, las dos (Recomendado)»); y P7, se auditan también las altas y los atajos privados («Sí, todo se audita (Recomendado)»). Va en el mismo PR documental que el cierre de T093 y los pendientes de #165, por la regla de PR más grandes del 8 dic 2026. **Cerrada** el 9 dic 2026 con el GO documental definitivo de GPT sobre `c0c6855` (PR #166). La aceptación formal es T101.
- [x] T101 (fundadores) Aceptar el ADR de T100 (y, si quieren, cambiar el tope). Sin esa aceptación, el PR C no empieza. Depende de: T100. Cumple: D5.
  - **Aceptado** el 9 dic 2026: Alejandro aceptó el ADR-019, con el tope de 10 y 10 de P1 (literal: «Acepto el ADR-019 (Recomendado)»). El ADR pasa a **Aceptado**.

---

## Phase 21: User Story 9 - Presets de captura (Priority: P3) · PR C

**El PR C empieza en borrador sobre `main` con A1 mergeado** (su desarrollo no depende de A2 ni de B; plan, «Orden de ejecución», paso 5), con el ADR de T101 aceptado. **Su producción sí va después de B.2** (T115; F142-7).

**Estado de las marcas (9 dic 2026, PR #167):** T102, T103, T106, T108 y T109 quedan en `[x]` con el gate completo en verde sobre `a40914b` (run 48393749864), donde se validan pgTAP, integración y el ensayo de `scripts/restore-drill.sh`. Sus pruebas pasaron antes en `juntia-dev`, en corridas dirigidas que están en la descripción del PR. T113 queda en `[x]` con dos aprobaciones de Alejandro, las dos del 9 dic 2026: «apruebo las pantallas», sobre `0a97836`, y «La apruebo», sobre la edición con solo el pagador en `a40914b`. T112, T114 y T115 quedan en `[x]` el 9 dic 2026, cada una con su evidencia. T116, el merge, queda para los fundadores *(estado previo al merge)*. **T116 queda en `[x]`** en el cierre documental del 9 dic 2026, con el merge `0a5ff14` (T116, abajo).

**T112 y T113, conciliadas (revisión de GPT sobre `ce41f01`):**
- T113 aprobó las 40 capturas de 07·14 sobre `0a97836`. Literal: «apruebo las pantallas».
- El juego final de T112 son 42 capturas sobre `ce41f01`: las mismas 10 pantallas a 390 y 1440 px, en claro y oscuro, más `07-14a-anotar-20-atajos` a 390 px en los dos temas (I4). Están en la carpeta de notas del gestor y en la descripción del PR.
- **Diferencias a la vista desde T113**, todas de la revisión:
  - «Copia» ya no repite el contexto (menor 1);
  - la fila de 20 atajos (I4);
  - en la lista, el nombre accesible de cada fila, que no se ve;
  - un atajo con solo el pagador dice «Reparto al anotar» y se edita con «Quién paga» y «Elegir reparto» (I1). En la ronda 2 no se capturó, por indicación del gestor. Se capturó después para T113, en el punto siguiente.
- El reparto fijo por importe con una parte en cero (F167-1) no cambia ninguna pantalla capturada.
- La edición de un atajo con solo el pagador se capturó aparte para T113, con «Sin reparto guardado: se elige al anotar.» y «Elegir reparto». Son 4 capturas, a 390 y 1440 px, en claro y oscuro, sobre `a40914b`, en la carpeta de notas del gestor. Alejandro las aprobó el 9 dic 2026: «La apruebo».

**T112 · la evidencia efectiva, contra el quickstart §4.** La tabla es sobre `a40914b` y vale para `0abb6c1`, porque entre los dos solo cambian `.md`:

| Lo que pide §4 o T112 | Dónde quedó cubierto |
| --- | --- |
| `test:db:dev` con `16_capture_presets.test.sql` | `juntia-dev`, corridas 1, 5 y 7: pgTAP 16 76/76, con 01, 04, 12_restore_schema y 15a en verde. Después, el job `db-sql` del gate |
| `test:integration:dev` con `presets.test.ts` | `juntia-dev`, corridas 1, 2, 5 y 11: 9/9, con `export` y `planning-export` 10/10. Después, el job `db-integration` del gate |
| `e2e:dev` completo antes del push | **No se corrió completo en `juntia-dev`.** Se corrieron dirigidos: Anotar 22/22 y axe de Atajos 2/2 (corridas 3, 8, 9 y 12). La E2E completa la cubrió el job `e2e` del gate en verde |
| Captura de 07·14 a 390 y 1440 px, en claro y oscuro | `juntia-dev`, corridas 3, 8 y 12: 42 capturas. La corrida 14 añadió las 4 de la edición con solo el pagador |
| Ensayo de borrado | `account-deletion.test.ts` en `juntia-dev` (corrida 1) y en el job `db-integration` del gate |
| Ensayo de restauración | **Solo en el gate:** el job `restore-drill`, más `12_restore_schema` en `juntia-dev`. No se corrió `restore-drill.sh` en `juntia-dev` |
| El gasto habitual sin atajo mantiene su tiempo (US-12) | **Solo cubierto de forma estructural:** sin atajos no hay fila (`preset-row.test.tsx`), la ruta mínima de Anotar sigue en verde en la E2E, y los atajos llegan con el layout, sin consulta al abrir. El tiempo real lo registra un fundador con C en producción: T120 para US-12, y T118 para SC-004. No es de este PR |
| Auditoría de capas | T111, en la descripción del PR |

- **T112 queda en `[x]`.** No hizo falta actualizar con `main`: sigue en `4826dd7`, la base de C, con T092a ya dentro (la «secuencia» de T110a).
- **Mejora no bloqueante:** el ensayo de restauración no tiene un caso específico para la auditoría de un atajo borrado. ADR-019 §10 fija que esa auditoría se restaura tal cual; falta un caso en `restore-drill.sh` que lo compruebe.
  - **Resuelto en un PR posterior (9 dic 2026):** `restore-drill.sh` añade el caso. La semilla crea, edita y borra un atajo privado, y el ensayo compara su auditoría antes de la copia y después del camino A, comprueba que es coherente y que no hay huérfanos, y que el atajo no vuelve. Lo prueba el job `restore-drill` del gate completo.

- [x] T102 [P] [US9] (PR C · agente) pgTAP en `supabase/tests/16_capture_presets.test.sql` (en rojo): RLS con Sara, Tomás y Ana; privado XOR compartido; ingreso solo privado; el tope del ADR (D-9: el undécimo privado, rechazado); el inventario de `execute` ampliado con las cuatro escrituras. **Con ADR-019** (§2–§4, §8):
  - **el tope de la pareja:** el undécimo atajo de la pareja, rechazado, lo cree quien lo cree; los atajos privados no cuentan para él, y el error de uno no revela el recuento del otro;
  - **la versión:** editar o borrar con una `version` vieja falla con su error propio y no cambia nada;
  - **el contexto no se edita:** `update_capture_preset` no cambia `owner_user_id` ni `group_id`;
  - **el borrado físico:** después de `delete_capture_preset` no queda la fila;
  - **la auditoría:** las cuatro escrituras dejan su evento (`capture_preset` con `create`, `update` o `delete`) con su actor; los de un atajo privado llevan `visible_to_user_id` = su dueña; editar o borrar uno de la pareja lo puede hacer cualquiera de los dos y deja el actor de quien lo hizo; y `authenticated` sigue sin poder leer `audit_events`.

  Cumple: FR-073–FR-075, FR-092; D-9; ADR-019.
- [x] T103 [P] [US9] (PR C · agente) Integración en `tests/integration/presets.test.ts` (en rojo): dos altas simultáneas no superan el tope; crear desde un movimiento copia solo los campos permitidos, nunca vínculos, liquidaciones, usos de metas ni datos de una instancia; la exportación con `capture_presets`; el ensayo de borrado y de restauración con la tabla. Además (F142-10):
  - **SC-001 con y sin presets** (F142-10): todas las cifras que nombra SC-001 (Inicio, Actividad, Balance, presupuestos, Análisis, Metas y DEC-G04) son idénticas con atajos creados y sin ellos, porque un atajo no es dinero. Se **reutiliza el comparador completo de T014**: se extrae de la sección SC-001 de `recurrences.test.ts` a un helper compartido en `tests/integration/support/` (sin importar un `.test.ts` desde otro), y se llama dos veces sobre el mismo dataset, sin atajos y con atajos privados y compartidos, sin copiar sus casos ni duplicar la suite;
  - **la equivalencia con el movimiento manual** (FR-071): un movimiento guardado desde un borrador rellenado con un atajo es igual, campo por campo, al mismo movimiento anotado a mano;
  - **ninguna fuga de datos privados ajenos** (SC-003, FR-061): con Sara, Tomás y Ana, los atajos privados de Sara no aparecen en la exportación de Tomás, ni en los errores (un atajo ajeno o inventado responde igual que uno inexistente) ni en los metadatos (recuentos, tope restante);
  - **los reintentos idempotentes** (ADR-019 §8, en el orden de ADR-013 §3): repetir un alta con la misma clave y la misma huella devuelve el mismo atajo, no crea otro ni consume el tope, **también cuando el tope se alcanzó entre el primer intento y el reintento**; la misma clave con otra huella falla con su error propio. Vale para las dos altas;
  - **dos altas simultáneas de la pareja**, una de cada persona, no superan el tope de la pareja;
  - **crear desde un movimiento** empieza con el importe vacío y en «Solo yo» (P2, P3): con «Solo yo», sin pagador ni reparto; con «La pareja», con los del gasto.

  Sin otra spec E2E: el tope sigue en 6 de 6. Cumple: FR-061, FR-071, FR-073, FR-075, FR-078; SC-001, SC-003; research R13, R14; F142-10.
- [x] T104 [P] [US9] (PR C · agente) Dominio en `src/domain/presets/*.test.ts`: rellenar el borrador de Anotar desde un atajo, sin guardar nada; el borrador rellenado produce la misma entrada de guardado que el borrador escrito a mano con los mismos valores (FR-071; F142-10). Cumple: FR-070, FR-071; F142-10.
- [x] T105 [P] [US9] (PR C · agente) Componentes de `PresetRow` en `src/features/expenses/preset-row.test.tsx`: rellena el borrador, nunca guarda; sin atajos, la fila no existe y el flujo E1–E5 no cambia (US-12); los atajos no aparecen en el calendario, los avisos ni el total. Cumple: FR-070–FR-072; P-11.
- [x] T106 (PR C · agente) Migración `supabase/migrations/<ts>_capture_presets.sql`: la tabla de data-model §9 con el tope del ADR, las cuatro escrituras (`create_capture_preset`, `create_capture_preset_from_transaction`, `update_capture_preset`, `delete_capture_preset`) con versión y borrado físico, y la vista `capture_presets_list`. Pone T102 en verde. Cumple: FR-073–FR-075; data-model §9.
- [x] T107 [P] [US9] (PR C · agente) `src/domain/presets/`. Pone T104 en verde. Cumple: FR-070, FR-071.
- [x] T108 (PR C · agente) Adaptadores en `src/lib/db/presets.ts` y la colección `capture_presets` en `src/lib/db/export.ts`. Cumple: FR-078.
- [x] T109 (PR C · agente) Borrado administrativo completo para `capture_presets` (`scope.sql`, `delete-account.sql`, `closure.sql`, la fase 3 de `run.mjs` y el contrato de la 005) y restaurador (`order-restore-data.mjs`, después de `categories` y de `groups`; `check-invariants.sql`; `12_restore_schema.test.sql`), con el **ensayo de `scripts/restore-drill.sh`** sobre un respaldo con `capture_presets`: el recuento de filas y la huella de la tabla, antes y después, iguales (F142-5). Junto con T108, pone T103 en verde. **Con ADR-019 §10:**
  - **las cinco referencias a personas** (`owner_user_id`, `created_by`, `updated_by`, `payer_user_id` y las claves de `parts`) en el alcance (`del_capture_presets`), en los restos (paso 7 de `delete-account.sql`) y en la consulta propia de la fase 3 de `run.mjs`, con la clave `capture_presets_group`; `del_counts` y `del_ids` ganan la tabla;
  - **la parada de cierre:** un atajo del alcance con `group_id` de fuera de `del_groups` detiene el procedimiento con `ACCOUNT_DELETION_CLOSURE: capture_presets <id>` sin borrar nada (prueba negativa);
  - **F87-1:** la auditoría de los atajos entra por `entity_id` (`del_entities`) y por `visible_to_user_id`; la de un actor de fuera del alcance sobre un atajo del alcance detiene el procedimiento;
  - **el ensayo** en `account-deletion.test.ts`: atajos privados y de la pareja, uno de la pareja cuyo pagador y cuyo reparto nombran a la otra persona, el positivo (la tercera persona conserva los suyos), restos en 0 y la fase 3 en verde;
  - **la restauración:** el inventario de `order-restore-data.mjs`, `check-invariants.sql` y `12_restore_schema.test.sql` con la tabla y sus eventos de auditoría, y el ensayo de `restore-drill.sh` con atajos privados y de la pareja.

  Cumple: FR-078; research R14; F141-12; ADR-019 §10.
- [x] T110 [US9] (PR C · agente) La fila de Atajos en Anotar (07·14), cargada con la hoja, y la creación a mano o desde un movimiento. Pone T105 en verde. Cumple: FR-070–FR-074; P-11; 07·14.
- [x] T110a (PR C · agente) **Selectores** (F142-3): fixtures en `tests/e2e-select.test.ts` y `tests/a11y-select.test.ts` (en rojo) y reglas en los dos scripts para `src/domain/presets/**`, `src/lib/db/presets.ts`, la fila de Atajos y la migración `*_capture_presets*`. La fila vive en Anotar, que es compartida: un cambio ahí corre la spec de Anotar (que corre siempre) y el registro completo de accesibilidad. Con el algoritmo de T092a (F142-3):
  - **la fila de Atajos:** un archivo nuevo, como `src/features/expenses/preset-row.tsx`, tendría base neutra (`src/features/expenses/`) y no pediría ni la 4 ni la 6. Como se renderiza dentro de `annotate-sheet.tsx`, que recorren las specs 4 y 6, una regla explícita `PRESETS_ROW` le da **las dos coberturas adicionales**: la fila y sus dependencias de interfaz piden 1, 2, 3, **4 y 6**. `annotate-sheet.tsx` con la fila sigue pidiendo lo mismo, 1, 2, 3, **4 y 6**. Cada fixture fija su conjunto completo;
  - `*_capture_presets*`, `src/domain/presets/**` y `src/lib/db/presets.ts` se clasifican explícitamente (cubiertos por la spec de Anotar, que corre siempre), con un fixture que fija su conjunto completo;
  - los archivos nuevos que no entren en ninguna regla caen en el fallback y piden las seis;
  - la prueba de no regresión contra el snapshot inmutable de `0b1fb13` (T092a) se vuelve a correr con estas reglas, sin regenerarlo;
  - **secuencia:** C sigue desarrollándose en paralelo con B desde A1 (D1 y el orden de producción no cambian), pero **la integración definitiva de T110a necesita T092a en su rama**: se hace después de actualizar la rama de C con `main` por merge una vez mergeado B (T099), y se valida sobre ese HEAD actualizado (T112, T114 y T115). Antes, T110a puede prepararse en borrador, pero no se da por cerrada. **Conciliado el 9 dic 2026:** el PR B ya estaba en `main` cuando nació la rama de C, y `main` sigue en `4826dd7`, la base de C. Por eso T092a ya estaba en la rama, no hace falta integrar `main`, y la integración definitiva de T110a es la del candidato `0abb6c1`. La no regresión contra `0b1fb13` y los fixtures de los dos selectores pasaron en el gate verde sobre `a40914b`, y de `a40914b` a `0abb6c1` solo cambian `.md`;

  Además, la guardia de imports de E2E (cierre transitivo, layouts e imports no resolubles como fallo) se amplía a la fila de Atajos. El tope sigue en seis specs. Cumple: SC-008; F142-3.
- [x] T111 (PR C · agente) **Precondición del gate de C:** auditar las tareas de test de C contra la matriz de capas (ADR-012 §4) y dejar constancia en la descripción del PR C. Cumple: ADR-012 §4.
- [x] T112 (PR C · agente) Validación del quickstart, §4, contra `juntia-dev`: `npm run test:db:dev` y `npm run test:integration:dev` con `16_capture_presets.test.sql` y `presets.test.ts`, y `npm run e2e:dev` completo antes del push; captura de 07·14 a 390 y 1440 px, en claro y en oscuro; el ensayo de borrado y de restauración en verde. Solo informa (regla 2). Depende de: T102–T111 (**solo tareas del PR C**). Cumple: [quickstart.md](quickstart.md) §4.
  - **Cerrada el 9 dic 2026 sobre el candidato definitivo `0abb6c1`**, con la evidencia que ya existía y sin corridas nuevas. Detalle en la tabla de evidencia de arriba y en la descripción del PR #167.
  - Lo que cubrió el gate y no `juntia-dev`: la E2E completa y `restore-drill.sh`.
  - El tiempo de US-12 no es de esta tarea: es de T120, con C en producción.
- [x] T113 (fundadores) Comprobar, viendo la pantalla implementada del PR C **antes del merge**, que la fila de Atajos es la aprobada (P-11). Depende de: T112. Cumple: FR-082.
- [x] T114 (gestor) Revisión adversarial de GPT del PR C; con el GO sobre el HEAD final y T113, marcarlo listo; gate completo sobre ese HEAD. Depende de: T101, T111, T113. Cumple: reglas 3 y 4.
  - **GO técnico y documental definitivo de GPT sobre `0abb6c1`** (9 dic 2026), después del NO-GO acotado sobre `ce41f01` y del GO técnico de código sobre `a40914b`.
  - **Excepción de gate**, literal de Alejandro: «Sí, autorizo la excepción (Recomendado)». El gate completo verde sobre `a40914b` (run 48393749864) vale para el HEAD final del PR #167 **solo mientras la diferencia con `a40914b` sea exclusivamente `.md`**. Vale solo para el PR #167 y no es precedente.
  - **Uso de la excepción (cierre documental, 9 dic 2026).** **Se usó para T115:** la migración se aplicó de 21:39:27Z a 21:39:39Z desde `0abb6c1`, que no tenía gate propio, con el gate en verde de `a40914b` y la equivalencia documental autorizada. **Para T116 ya no hizo falta:** `fec6adb` (solo `tasks.md` sobre `0abb6c1`) se commiteó a las 21:43:56Z; su gate completo, [run 48412583998](https://github.com/flashwp3-ctrl/juntia/actions/runs/48412583998), corrió de 21:44:47Z a 21:51:18Z en verde; y el merge fue a las 21:57:03Z. No es una desviación nueva ni pide otra ratificación. Cronología en [evidence.md](evidence.md), sección 1.
- [x] T115 (gestor, con el «sí» de un fundador) **Paso C.1**, solo **después de B.2** (T099; F142-7). La rama del PR C ya se actualizó con `main` por merge (sin rebase) antes de la integración definitiva de T110a, y T114 obtuvo el GO de GPT y el gate en verde sobre ese HEAD actualizado. T115 **verifica** que el GO y el gate son de ese mismo HEAD, sin un segundo merge si `main` no cambió desde entonces (si cambió, se vuelve a T114); después, el protocolo de T049 para la migración de `capture_presets`, con la comprobación de su catálogo (tabla, tope, RLS, las cuatro escrituras en el inventario de `execute` y la vista); aplicarla y verificarla. Depende de: T099, T114. Cumple: research R15; FR-065 (005); decisión 32.4; F142-7.
  - **Hecho el 9 dic 2026 por el gestor**, con R15 completo y antes del merge. `main` no cambió desde la base de C, así que no hubo un segundo merge.
  - **Literales de Alejandro:**
    - vincular: «Sí, vincula (Recomendado)»;
    - datos: «Confirmo: solo pruebas»;
    - aplicar: «Sí, aplica»;
    - cerrar: «Sí, ciérralo».
  - **Comprobaciones previas, de solo lectura**, con el checkout en `0abb6c1`:
    - `migration list` y el dry-run: solo faltaba `20261210120000_capture_presets.sql`;
    - el recuento de todas las tablas de `juntia_data`: 2 cuentas, 2 grupos, 3 miembros, 7 movimientos (3 activos), 15 eventos de auditoría, 15 registros de idempotencia, 2 invitaciones, 2 entradas de la allowlist y 12 categorías. En cero: metas, presupuestos, planes, recurrencias, liquidaciones, descartes y repartos.
  - **Sin datos reales**, también por la confirmación del fundador. Se registra «no hay copia, lo esperado» (decisión 32.4). Esta comprobación fue completa, a diferencia de la desviación del PR #164.
  - **Aplicación:** `db push --linked`, de 21:39:27Z a 21:39:39Z.
  - **El gate que acredita `0abb6c1`** (cierre documental, 9 dic 2026): el de `a40914b`, con la excepción de T114. De `a40914b` a `0abb6c1` solo cambian `.md`. Es el uso de una excepción autorizada antes, no una desviación nueva; R15 se cumplió íntegro ([evidence.md](evidence.md), sección 1).
  - **Verificación posterior:**
    - `capture_presets` con RLS, 4 políticas (lectura, alta, edición y borrado), 0 filas y 19 restricciones;
    - las 4 escrituras `definer` de `juntia_writer`, con `execute` para `authenticated`;
    - los auxiliares de `juntia_private`, con `execute` solo para `juntia_writer`;
    - los envoltorios de `public`, `invoker`;
    - `search_path` vacío en todas;
    - la vista `capture_presets_list` con `security_invoker`;
    - `audit_events_entity_type_check` ampliado;
    - la migración registrada.
  - **Etiqueta** `db-prod-2026-12-09-atajos` → `0abb6c1`. Después, `unlink` y vuelta a vincular con dev.
- [x] T116 (gestor) **Paso C.2:** merge del PR C, el último de los cuatro (A1 → A2 → B → C). La guardia operativa se levanta como en B. Depende de: T115. Cumple: research R14, R15; F142-7.
  - **Hecho el 9 dic 2026.** flashwp3-ctrl fusionó #167 a las 21:57:03Z: merge `0a5ff14`, con padres `4826dd7` y `fec6adb` y el árbol idéntico al de `fec6adb`. El despliegue de Vercel en producción quedó en success.
  - **R15:** la migración `20261210120000_capture_presets.sql` se aplicó en producción de 21:39:27Z a 21:39:39Z, **antes** del merge (T115).
  - **El gate, sobre el HEAD exacto:** [run 48412583998](https://github.com/flashwp3-ctrl/juntia/actions/runs/48412583998) sobre `fec6adb`, en verde de 21:44:47Z a 21:51:18Z, antes del merge. Para el merge no hizo falta la excepción de T114, que sí se usó en T115.
  - **La guardia de C, levantada el 9 dic 2026**, como en B (literal de Alejandro: «Sí, vincula y córrelo (Recomendado)»). El gestor corrió el cierre en producción, de solo lectura: el `scope.sql` de `main` `0a5ff14`, que ya incluye `capture_presets`, sobre las 2 cuentas, dentro de `begin`/`rollback`, a las 22:34:08Z. Es un cierre distinto del de T099, que usó el `scope.sql` de `4826dd7`, anterior a C. **Salió sin paradas**: `capture_presets` en 0 y los demás recuentos iguales a los de T099. Después, `unlink` y vuelta a vincular con dev.
  - **El borrado administrativo de cuentas sigue suspendido por T050**, la guardia de A1, que sigue activa ([evidence.md](evidence.md), sección 7).

---

## Phase 22: Cierre

- [ ] T117 (gestor) Lanzar a mano el job `release` solo con los tramos de CLS de las rutas nuevas (`release_legs`), una vez, después de B.2. Un tramo no medido no equivale a pasado. Depende de: T099. Cumple: SC-008.
- [ ] T118 (un fundador) **SC-004, tal como lo aprobó la spec, sin ampliarlo ni reducirlo** (F141-14, F141-26). Literal: «Confirmar cuesta un toque desde el calendario o desde «Por confirmar» en Recurrentes (el aviso; el módulo de Inicio solo lleva allí, C-1) **solo** cuando la instancia es de importe fijo (en ingresos, además, de certeza fija; F101-17), nada cambió y no hay un movimiento compatible sugerido por resolver; el gasto habitual sin recurrencia ni preset sigue en mediana < 10 s en teléfono real (US-12).» Con B en producción, se registra sí o no por caso para el toque único y los tiempos del gasto habitual, sin cifras de dinero. La mediana < 10 s es del **gasto habitual**, no de confirmar una recurrencia. Depende de: T099. Cumple: SC-004.
- [x] T119 (los dos fundadores) **SC-005, tal como lo aprobó la spec, con la enmienda 32.5.** Literal: «Los dos fundadores distinguen sin ayuda, en una prueba con sus propios datos, lo previsto de lo real en el calendario, y ninguno interpreta un ingreso previsto, un aporte programado o el total de previstos, si existe, como dinero recibido, reservado o disponible.» Por la enmienda 32.5, la prueba de este slice usa un **escenario ficticio representativo**, sin rebajar nada más del criterio; la prueba con sus propios datos queda en la revalidación del nivel B. Con B en producción. Solo se registran las respuestas, sin cifras. Depende de: T099. Cumple: SC-005; decisión 32.5. **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en la verificación con agentes del #200, el 15 dic 2026; **no verificada por los fundadores**. La revalidación con sus propios datos (32.5) sigue en el nivel B ([evidence.md](evidence.md), sección 7).
- [ ] T120 (un fundador) **US-12:** con C en producción, el gasto habitual sin atajo no se vuelve más lento. Solo se registran los tiempos, sin datos de los gastos. Depende de: T116. Cumple: US-12; FR-075.
- [x] T121 (agente, PR de cierre solo documental) `specs/007-recurrentes-calendario/evidence.md`:
  - C1–C3 con su salida local (T001–T003) y su evidencia definitiva en el gate de A1 (T048);
  - las `[V]` de ADR-016 P1–P10, ADR-017 `[V]` 1–8 y ADR-018 `[V]` 1–8, cada una con su run o su salida (la 4 de ADR-018, con el ensayo de T046);
  - las `[V]` de los comps ([design-comps.md](design-comps.md), «Verificaciones `[V]` abiertas»);
  - los resultados de T093 y T117–T120;
  - P7 (a), solo citada: ya está reconciliada en spec FR-004 y en el maestro 29.3 (F141-17);
  - las filas de identificadores de `docs/GLOSSARY.md` que no hayan entrado con su PR;
  - la trazabilidad final del Anexo B;
  - **los ocho criterios de éxito, SC-001 a SC-008, cada uno con su fuente** (F142-11):
    - SC-001: el gate de A1 (T014) y el de C para los presets (T103);
    - SC-002: el gate de A1 (T014, T015, y T016 para la concurrencia; F142-15);
    - SC-003: el gate de A1 (T010, y T019 para la exportación byte a byte; F142-15), el de B (T082) y el de C (T102, T103);
    - SC-004: el gate de A1 (T009, la parte del servidor) y el de A2 (T060, la de la interfaz), y la prueba humana de T118;
    - SC-005: T119;
    - SC-006: el gate de A1 (T009, T022);
    - SC-007: el gate de A1 (T011, T014);
    - SC-008: los gates de A2 y B (T077, T092) y el tramo de CLS de T117.

  **Dos aceptaciones separadas** (F142-11):
  - **el núcleo (A1, A2 y B)** se declara aceptado solo si se cumplen SC-001 a SC-008 en lo que le toca, con SC-004, SC-005 y SC-008 explícitos, o con una excepción autorizada expresamente por los fundadores;
  - **el cierre de C** (presets) es una **adenda** de `evidence.md`, con T120 (US-12; FR-075) y la parte de SC-001 y SC-003 que dan los presets; mientras C no esté en producción, la adenda lista sus tareas abiertas y el núcleo no espera por ella.

  Registrar un fallo **no** equivale a superarlo. Solo `.md` y `.png`. Depende de: T117–T119 para el núcleo; T120 para la adenda de C. Cumple: SC-001–SC-008; FR-075; plan, «Orden de ejecución», paso 8; quickstart §6; F142-11.
  - **Redactada el 9 dic 2026:** [evidence.md](evidence.md), con la tabla de aceptación del núcleo y la adenda de C.
  - **La aceptación:** los fundadores aceptaron la 007 **con salvedades** el 9 dic 2026, con una excepción expresa y condicionada al GO de GPT sobre el PR de cierre (Alejandro, literal: «Aceptar ya con excepción»). T117, T118, T119 y T120 quedan como **pendientes expresos**, con su responsable, sin darse por superados; SC-003 queda con la salvedad de T019 ([evidence.md](evidence.md), sección 9). Con ese GO, T121 se marca `[x]`.
  - **Cerrada el 9 dic 2026** con el GO documental definitivo de GPT sobre `2047378` (gates [run 48427521161](https://github.com/flashwp3-ctrl/juntia/actions/runs/48427521161) sobre `edff7fc` y [run 48429765353](https://github.com/flashwp3-ctrl/juntia/actions/runs/48429765353) sobre `2047378`, los dos en verde). La aceptación con salvedades queda **efectiva** con ese GO. Los pendientes de [evidence.md](evidence.md), sección 7, siguen igual: T050 activa, T019 sin diagnosticar, T117–T120 pendientes expresos y el nivel B sin superar.
  - **Identificadores del glosario:** los de A1 a C que no entraron con su PR se añaden a `docs/GLOSSARY.md` en este mismo PR.

---

## Dependencies & Execution Order

### Orden efectivo (el que manda)

Los ID son el orden de ejecución.
1. **PR A1:**
   - T001–T003, la sonda C1–C3 (parada si falla);
   - las pruebas en rojo, T004–T023;
   - la migración 1 completa, T024–T026;
   - la migración 2 completa, T027;
   - la migración 3 completa, T028–T033;
   - el dominio, los adaptadores, los scripts, la exportación, el restaurador y el script del ensayo, T034–T043;
   - la validación, el ensayo de medianoche, el gate y la producción, T044–T050.
2. **PR A2**, en borrador, apilado sobre el **HEAD del PR A1 con GO** (T048), sin esperar a A1.2; su merge (T081) va después de A1.2 (T050): la base, T051–T053; US1, US2, US4, US5, US6 y US7, T054–T073 (en cada historia, la prueba antes que el componente); Actividad, lo transversal, el gate y el merge, T074–T081. **Se entrega en tres PR apilados** (fundadores, 5 de diciembre de 2026; «Corte del PR A2 en tres PR»): **A2a** (T051–T059 y las partes de formulario de T066–T071), **A2b** (T060–T065, las partes de confirmar de T066–T071 y T074–T075) y **A2c** (T072–T073 y la pausa del aporte de T070–T071), cada uno con su T076–T081 y su merge después de A1.2.
3. **PR B**, en borrador, apilado sobre el **HEAD del PR A2c con GO** (T081 de A2c): la migración, el borrado y el restaurador, T082–T085; US3, T086–T087; US8, T088–T090; lo transversal, el gate, la producción y el merge, T091–T099.
4. **ADR de los Atajos**, T100–T101, en cualquier momento antes del PR C (no bloquea A1, A2 ni B).
5. **PR C**, desarrollado en borrador sobre `main` con A1 mergeado y el ADR aceptado, en paralelo con A2 y B si conviene: T102–T114. Su **producción va al final** (F142-7): C.1 (T115) solo después de B.2 (T099), sobre el HEAD de C actualizado con `main` por merge y con el GO y el gate en verde sobre ese HEAD; después C.2 (T116).
6. **Cierre:** T117–T121.

### Dependencias que no se deducen solas del orden

- **El dataset primero** (F142-13): T004 → T008–T011, T014, T016, T017, T021 y T022, que usan D-1 a D-8 o `calendar-cases.json`. T004 se escribe antes que ellas y no es paralelo con ellas.
- **Cada prueba antes de su implementación:**
  - T005 → T024–T026; T006 → T025, T027, T030; T007 → T028, T029, T032; T008 → T031; T009 → T032, T033; T010, T011 y T013 → T029; T012 → T027; T014 y T015 → T032, T033; T016 → T030–T033; T017 y T022 → T034; T019 → T038; T020 → T039–T040; T021 → T042; T023 → T035;
  - en A2: T052 → T053, T054 → T057, T055 → T058, T056 → T059, T060 → T063, T061 → T064, T062 → T065, T066 → T067, T068 → T069, T070 → T071, T072 → T073, T074 → T075;
  - en B: T082 → T084, T083 → T085, T086 → T087, T088 → T089 y T090;
  - en C: T102 → T106, T103 → T108 y T109, T104 → T107, T105 → T110.
- **Los selectores** (F142-3): T077a después de T057, T075 y T077; T092a después de T089–T092; T110a después de T110 y, en su integración definitiva, con T092a ya en la rama de C (merge de `main` después de T099; F142-3). Cada uno, antes de la validación de su PR (T079, T095, T112).
- **La reanudación protegida** (T030) existe antes de las escrituras de la regla (T031), porque `resume_recurring_rule` la llama.
- **Los auxiliares** (T028) existen antes de las lecturas y escrituras (T029–T033), y las lecturas (T029) antes de las escrituras que las llaman bajo bloqueo.
- **Los adaptadores** (T035) van después de todas las funciones que adaptan (T028–T033).
- **El ensayo de medianoche** (T046) necesita el script (T043) y la validación local (T045), y va antes del gate (T048).
- **El corte de A2** (fundadores, 5 de diciembre de 2026): A2b se apila sobre el HEAD de A2a y A2c sobre el de A2b; el PR B, sobre el de A2c. T076–T081 se repiten en cada uno sobre lo suyo; T077a de A2b añade a `SHARED` lo que importe Actividad (T075). Cada merge depende de A1.2 (T050) y del merge del anterior.
- **Validaciones:** T045 depende solo de tareas de A1; T079, solo de A2; T095, solo de B; T112, solo de C.
- **Auditorías de capas:** T044 es precondición de T048; T078, de T081; T094, de T097; T111, de T114.
- **Producción:** cada paso .1 exige el GO de GPT y el gate en verde sobre el mismo HEAD, y el protocolo de copia y «sí»; cada paso .2 exige su paso .1 verificado. El orden de producción y de merges es **A1 → A2 → B → C**, sin excepciones: C.1 depende de B.2 (T115 → T099; F142-7).

### Parallel Opportunities

- En la fase 2, **después de T004** (el dataset): T010, T011, T012, T013, T016, T017, T018, T019, T020, T021, T022 y T023 entre sí (archivos distintos). **No** entre sí T005–T007 (`15a_recurring_tables.test.sql`), T008–T009 (`15_recurring.test.sql`) ni T002, T014 y T015 (`recurrences.test.ts`): se escriben en serie, por secciones.
- En la fase 6: T034, T036, T037, T038 y T043 entre sí.
- En A2, B y C, las pruebas `[P]` de cada historia entre sí, y T076–T077 y T092. Los selectores (T077a, T092a, T110a) no son `[P]`: tocan `scripts/a11y-select.mjs` y `scripts/e2e-select.mjs`, compartidos, y van después de las rutas y archivos que mapean.
- El ADR de los Atajos (T100) en paralelo con A1, A2 o B: es otro PR y otros archivos.
- **Nunca en paralelo:** las tareas de una misma migración, las que usan `juntia-dev` (T001–T003, T045, T046, T079, T093, T095 y T112), las que tocan `scripts/account-deletion/` o el restaurador en PR distintos sin estar apilados, y las del gestor que lanzan CI.

---

## Parallel Example: fase 2

```bash
Task: "T010 pgTAP de privacidad en supabase/tests/15b_recurring_privacy.test.sql"
Task: "T012 pgTAP de la historia de estados en supabase/tests/15d_goal_status_events.test.sql"
Task: "T013 pgTAP del total en supabase/tests/15e_recurring_total.test.sql"
Task: "T022 Dominio en src/domain/recurrences/*.test.ts"
```

---

## Implementation Strategy

### MVP primero (User Stories 1 y 2)

1. T001–T003: la sonda. Si falla, parada.
2. El PR A1 completo: las pruebas en rojo, las tres migraciones y el dominio. US1 y US2 ya funcionan en la base de datos (T008, T009, T014 y T015).
3. En el PR A2, US1 y US2 (T051–T065).
4. **Parar y validar** antes de seguir con US4–US7.

### Entrega incremental

1. **PR A1** → validación local (T045) → **ensayo de medianoche** (T046), con su salida en el PR → GPT → GO → gate → **A1.1 y A1.2**, con el protocolo de copia y «sí» y la guardia operativa. El ensayo va **antes** del GO y del gate (F142-12), porque T048 depende de T046.
2. **PR A2** → validación local con capturas → aprobación de lo implementado → GPT → GO → gate → merge.
3. **PR B** → validación local, rendimiento y capturas → aprobación → GPT → GO → gate → **B.1 y B.2**.
4. **ADR de los Atajos** → **PR C** desarrollado en borrador, en paralelo con B si conviene → **T099 (B.2)** → merge de `main` en la rama de C, sin rebase → integración definitiva de T110a → T111–T113 (auditoría de capas, validación local y aprobación de lo implementado) → **T114** (GPT, GO y gate sobre ese HEAD actualizado) → **T115 (C.1)** → **T116 (C.2)** (F142-7, F142-3).
5. El cierre documental, con SC-004, SC-005 y SC-008 cumplidos o con una excepción autorizada.

### Estrategia con varias sesiones

Un solo agente por PR, en su worktree, sin dos escritores sobre los mismos archivos (`AGENTS.md` 14b). El PR C toca `scripts/account-deletion/`, el restaurador y `export.ts`, igual que A1 y B: si se trabaja a la vez que B, C se mergea después (F142-7) y antes de C.1 actualiza su rama con `main` por merge, sin rebase, y repite el gate sobre ese HEAD. El gestor coordina las revisiones, los gates y la producción.

---

## Anexo A — Auditoría de las tareas de test (ADR-012 §4)

| Criterio | Capa elegida | Tarea | Por qué no más abajo ni más arriba |
| --- | --- | --- | --- |
| Borrado y triggers, llamada anidada y lecturas sin `usage` (sondas) | pgTAP e integración en `juntia-dev` | T001–T003 | Deciden cómo se construye; necesitan roles, RLS y dos sesiones reales |
| Restricciones, triggers, RLS, roles, ancla, reloj e inventario | pgTAP | T005–T007 | Solo la base de datos tiene el catálogo y los triggers |
| Escrituras, idempotencia, auditoría, precondición y transiciones en la base | pgTAP | T008, T009 | Son funciones SQL; la auditoría no se ve desde la app |
| Privacidad con tres cuentas y recuento igual a la lista | pgTAP | T010 | Un componente no detecta una fuga en una vista |
| Cadena de 65 pasos, opción C y compatibilidad por SQL directo | pgTAP | T011 | El límite y el trigger viven en la base |
| Historia de estados y pausa derivada con `occurred_at` fijado | pgTAP | T012 | El trigger y los datos exactos solo existen en la base |
| Total y dependencia en una sola dirección | pgTAP | T013 | `pg_depend` y las definiciones solo están en el catálogo |
| Idempotencia, D1, ediciones, equivalencia de F101-2 y SC-001 | integración | T014 | Cruza la base con Balance, metas y DEC-G04, y necesita la respuesta perdida real |
| Colisión de la clave derivada, `40P01` y `xmin` | integración | T015 | Dos sesiones concurrentes; pgTAP corre en una sola |
| Concurrencia y orden de bloqueo de la reanudación | integración | T016, T018 | Dos sesiones y espera real |
| Calendario gemelo | integración + dominio | T017, T022 | P2 exige la misma tabla en los dos lados |
| Exportación byte a byte | integración | T019 | Lectura real con RLS |
| Borrado administrativo | integración | T020 | El procedimiento real (`run.mjs`) |
| Restauración y ancla histórica | pgTAP + integración | T021 | El restaurador real |
| Calendario, estado, sugerencias, total y vistas previas | dominio | T022 | Funciones puras con `today` como parámetro |
| Códigos de error | unidad | T023 | Una tabla de traducción |
| Medianoche con espera real | ensayo manual fuera de la CI | T046 | Depende de la hora real (research R18) |
| Interfaz (primitivos, lista, crear, detalle, hojas, contextos, ingresos, aportes, ciclo de vida, enlace, calendario, avisos, atajos) | componentes | T052, T054–T056, T060–T062, T066, T068, T070, T072, T074, T086, T088, T105 | Comportamiento de la interfaz sin navegador |
| Descarte del módulo de Inicio | pgTAP | T082 | La intersección y la privacidad viven en la base |
| Atajos: RLS, tope y carrera | pgTAP + integración | T102, T103 | El tope con carrera necesita dos sesiones |
| Confirmar de punta a punta | E2E (spec nueva, D3) | T091 | Es el flujo central; Q19 y FR-093 lo piden si hay hueco |
| Accesibilidad, responsive y CLS | a11y | T077, T092, T117 | Necesita navegador |
| Rendimiento | laboratorio en `juntia-dev` | T093 | Necesita el volumen D-8 |
| Toque único, tiempos y lectura sin ayuda | humana | T118–T120 | No se puede automatizar |

No hay ningún contract test por endpoint. La duplicación entre capas que hay la piden P2 (calendario gemelo) y la estructura de la sonda (T002 y T015; T001, T005 y T020).

## Anexo B — Trazabilidad

| Requisito | Tareas |
| --- | --- |
| FR-001–FR-008 | T005, T008, T024, T031, T054–T059, T066, T067, T072, T073 |
| FR-009 | T004, T017, T022, T028, T034, T055, T058 |
| FR-009a · FR-009b (fin de mes; quincenal sin dos instancias el mismo día) | T004, T017, T022, T028, T034, T055 (las dos) |
| FR-010–FR-019 · FR-012b · FR-018a | T009, T011, T014, T015, T032, T033, T060–T065, T074, T075 · T009 · T011, T014 |
| FR-012a (los datos de la versión de la instancia) | T009, T022, T032 |
| FR-013a (Deshacer de 6 s) | T060, T063, T091 |
| FR-014a (compatibilidad por tipo y contexto) | T009, T011, T022, T025, T033 |
| FR-020–FR-023 | T009, T068, T069 |
| FR-030–FR-034 | T009, T012, T016, T027, T030, T070, T071 |
| FR-034a (meta no activa: sin confirmar) | T009, T033, T070 |
| FR-035–FR-038 | T008, T022, T031, T052, T072, T073 |
| FR-038a (explicar antes de pausar un compromiso) | T072, T073 |
| FR-040–FR-047 | T010, T013, T029, T054, T057, T086, T087 |
| FR-050–FR-051 | T010, T082, T084, T088–T090 |
| FR-060–FR-062 | T010, T054, T066, T067 |
| FR-070–FR-075 | T100–T110, T110a, T120 |
| FR-076–FR-078 | T008, T019, T020, T031, T038–T041, T072, T073, T085, T103, T108, T109 (FR-077: sin tareas; sigue bloqueada por ADR-003) |
| FR-080–FR-082 | T036, T037, T051, T076, T077, T079, T080, T096, T113 |
| FR-090–FR-093 | T014–T017, T022 · T010, T102 · T091 |
| SC-001 · SC-002 · SC-003 · SC-004 · SC-005 · SC-006 · SC-007 · SC-008 | T014, T103 · T014, T015, T016 · T010, T019, T082, T102, T103 · T009, T060, T118 · T119 · T009, T022 · T011, T014 · T077, T077a, T092, T092a, T110a, T117 |
| ADR-016 C1 · C2 · C3 | T001, T005, T020 · T002, T015 · T003, T007 |
| ADR-016 P1–P10 | P1: T013, T014; P2: T017, T022; P3: T014; P4: T014, T019; P5: T011, T014; P6: T008; P7: T093; P8: T009, T022; P9: T016; P10: T011 |
| ADR-017 `[V]` 1–8 | 1, 2, 5, 6: T010, T013; 3, 7: T086; 4: T022; 8: T093 |
| ADR-018 `[V]` 1–8 | 1, 2: T012; 3: T014; 4: T012, T043, T046; 5: T016, T018; 6: T009; 7: T005; 8: T009 |
| D1 · D2 · D3 · D4 · D5 · D6 · D7 | reparto en A1, A2, B y C · T001–T003 · T091 · T082–T085, T090 · T100, T101 · T019 · T005, T025, T033, T082 |
| F141-19 · F141-27 · F141-31 · F141-34 | T002, T015, T032 · T002, T007, T015, T032 · T002, T015, T023 · T002, T015, T032 |
| F141-5 · F141-6 · F141-12 · F141-20 | T021, T042 · T049, T098, T115 · T020, T039–T041, T083, T085, T109 · T021, T025, T042 |
| F141-21 · F141-24 · F141-28 · F141-29 · F141-30 | T006, T027, T030 · T007 · T006, T016, T030 · T043, T046 · T007, T013 |
| F141-32 · F141-33 | T043, T046 |
| F141-7 · F141-23 | T082, T084, T093 |
| F141-1 · F141-2 · F141-3 · F141-4 | T002, T015, T032 · T011 · T011, T022 · T009, T011, T032 |
| F141-8 · F141-9 · F141-10 · F141-11 | T012, T027 · T007 · T010, T022, T055 · T019 |
| F141-13 · F141-14 · F141-15 · F141-16 · F141-17 | T009, T032 · T118 · T007 · T086 · T121 |
| F141-18 · F141-22 · F141-25 · F141-26 | T001–T003 · T007 · T009, T015 · T118, T119 |
| F142-1 · F142-2 · F142-3 · F142-4 | T001 · T027, T030 · T077a, T092a, T110a · T003, T007, T010 |
| F142-5 · F142-6 · F142-7 · F142-8 · F142-9 | T042, T085, T109 · T049 · T115, T116 y «Orden efectivo» · T079, T092, T095 · T054, T057, T087, T089 |
| F142-10 · F142-11 · F142-12 · F142-13 | T103, T104 · T121 · cabecera, regla 2 y «Entrega incremental» · este anexo y las dependencias de T017 y T022 |
| F142-14 · F142-15 | T079, T095, T121 · T121 |

## Notes

- `[P]` = archivos distintos y sin dependencias dentro de su grupo. Nunca dos escrituras en el mismo archivo a la vez.
- `[Story]` liga cada tarea a su historia; la entrega es por PR.
- Commit por tarea o por grupo lógico; cada PR, en borrador hasta el GO de la revisión adversarial de GPT.
- Las rutas de archivos de prueba de componentes son las que se esperan; si el patrón del repositorio pide otra, la tarea la sigue sin cambiar su contenido.
