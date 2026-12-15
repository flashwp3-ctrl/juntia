---

description: "Lista de tareas de la especificación 008 · Presupuesto integral v1 («Distribución mensual») (MVP-2)"
---

# Tasks: 008 · Presupuesto integral v1 («Distribución mensual») (MVP-2)

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta. `[V]` sigue siendo **verificación
> pendiente** (maestro §15.9): ninguna tarea la da por cerrada sin su salida.

**Input**: `specs/008-presupuesto-integral/`:
- [spec.md](spec.md) (PR #170), con la decisión 34 (34.1 a 34.14) y Clarify;
- ADR-021 · Distribución mensual, aceptado el 10 de diciembre de 2026 (PR #172; 34.15 a 34.23);
- los comps aprobados con notas y el nombre visible «Distribución mensual» (PR #171; 34.24; [design-comps.md](design-comps.md)), con su **referencia inmutable** en [comps/](comps/README.md) (abajo);
- [plan.md](plan.md), [research.md](research.md) (R1–R20), [data-model.md](data-model.md), [quickstart.md](quickstart.md) y [contracts/](contracts/) (`ci.md`, `dataset.md`, `db-api.md`, `inventory.md`, `ui.md`): PR #173, mergeado en `b4dca4f` con el GO de GPT sobre el HEAD `c83f587` (ronda 3), con F-1, F-2 y D-A respondidas por Alejandro el 10 de diciembre de 2026, y D-1 a D-22 transcritas en research R18.

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md y contracts/.

**Status**: Draft — fase Tasks. No avanza a Implement sin el merge de su PR documental (ADR-012 §3.1). **Ningún código se implementa antes del GO de este PR.**

**Cómo se escribió.** `/speckit-tasks` no se puede invocar desde un agente (`disable-model-invocation`), como en la 006, la 007 y el Plan de esta spec. Sí se siguió el procedimiento de identidad de ADR-012 (`[V]` 4, «Condiciones de uso»; `AGENTS.md` 14b) en el worktree asignado, con la rama `claude/008-tasks` creada desde `main` en `b4dca4f`: `speckit_identity` y la recuperación de `feature.json` (el worktree no lo tenía), `speckit_check` (OK) → `setup-tasks.sh --json` (el script de preparación de la skill: resolvió `FEATURE_DIR`, los documentos disponibles y la plantilla de `overrides/tasks-template.md`, sin escribir ningún archivo) → `speckit_check` (OK) y `speckit_scope` (OK: «todos los cambios están en `specs/008-presupuesto-integral/`»). El contenido se escribió a mano después, con la estructura de la 007 y la plantilla del override.

## Referencia inmutable de los comps aprobados

El artifact de diseño es vivo y una sesión no lo puede leer (research R18 y R19.2). La referencia que manda en el PR B es **[comps/](comps/README.md)**: 27 capturas PNG de la versión aprobada el 10 de diciembre de 2026, cada una con su SHA-256, y el SHA-256 del paquete aprobado del que salen:

`0d3dd89b450a4060c1a73a4639828b87891595dccac8add575338893b96ef6c8`

El README dice qué cubre cada captura (página 13a o 13b, sección 08·1 a 08·12 y 08·fin, y los tres recortes oscuros a 390 px). **El PR B se contrasta contra esas capturas y sus hashes, nunca contra el artifact vivo** (R19.2). Antes de usarlas, quien contrasta comprueba los hashes con `sha256sum` (T066).

## Estado al cierre documental (12 de diciembre de 2026, T073)

Las casillas marcadas son las tareas que el repositorio demuestra hechas: su salida está en la descripción o en los comentarios de #175 y #176, y su prueba corrió en el `gate-completo` en verde sobre el último HEAD de cada PR (`1fd7cda` y `efd4f13`). El detalle está en [evidence.md](evidence.md). *Precisión:* el gestor encargó marcar aquí las tareas en el mismo PR de cierre, además de `evidence.md` y el maestro (la regla de «Organización» solo nombra esos dos).

**Las 9 sin marcar, y por qué.** Son las salvedades de la aceptación (maestro, decisión 38.1):
- **T017 a T020 y T022** (F-1): están en el nivel C (34.27.1) y no se declaran superadas. La evidencia está en `evidence/f1/`. La parte de `[V]` 5 dinámica de T022 la acredita T021, que sí está marcada.
- **T062:** el conflicto y el historial están hechos, pero el INP queda en alerta, con picos de hasta 384 ms; no cumple < 200 ms en todas las corridas (34.27.5).
- **T065:** el caso E2E pasa en el gate, pero la cifra de CLS = 0 en la carga no está registrada.
- **T071 y T072:** son de los fundadores y siguen pendientes.

**Marcadas con nota:**
- **T043 y T070:** el GO de GPT **no está transcrito en el repositorio** (38.2). Se marcan con su evidencia indirecta: los fundadores fusionaron los dos PR; el `gate-completo` está en verde sobre `1fd7cda` y sobre `efd4f13`; y la ronda F176-01 se corrigió en `efd4f13`.
- **T044:** la cierra la corrida de `closure.sql` en producción del 12 de diciembre de 2026, con las cinco tablas `distribution*` en 0 (`evidence.md` §2).
- **T073 y T074:** son este PR de cierre y la aceptación del 12 de diciembre de 2026, «Aceptada con salvedades» (decisión 38). El merge del PR, que hacen los fundadores, completa T074.

**T041, con una desviación anotada:** su criterio literal pide que `git diff main…HEAD -- docs/JUNTIA_MASTER.md` salga vacío. En el PR A no salió vacío, porque el gestor decidió llevar en ese PR los documentos de la 34.26 a la 34.28 (PR #175, «T041 · documentos»).

## Organización

- El **PR A** (base de datos, seguridad, dominio, servidor sin pantallas, exportación, borrado y restauración) no se organiza por historias sino por capas. **Sus primeras verificaciones bloqueantes** son, en este orden: los selectores de CI (M-8), la lectura de los llamadores pendientes de `[V]` 5 y, **en cuanto existe su base mínima** (las dos migraciones con su pgTAP en verde en `juntia-dev`), la medición de `[V]` 8 (F-1) y la parte dinámica de `[V]` 5. **Ninguna tarea posterior del PR A empieza antes del checkpoint F-1 (T022).** *Enmienda del 11 de diciembre de 2026 (maestro 34.27):* F-1 temporal (T017 a T020 y la parte de F-1 de T022) pasa al nivel C y el PR A sigue con T023 a T042 sin esperar a T019 ni a esa parte de T022; siguen bloqueando T014 (pgTAP de privacidad y de equivalencia), RLS, roles y privilegios, y **T021** (`[V]` 5 dinámica), que se ejecuta antes de marcar el PR como listo. Cada tarea lleva la etiqueta `[USn]` de la historia que sirve, si sirve a una sola.
- El **PR B** (pantallas, apilado sobre A) va por historias, en orden de prioridad, con las pruebas de componentes antes que cada componente.
- El **PR de cierre** solo toca `evidence.md` y el maestro.
- Si el diff del PR A no se puede revisar en una ronda, se parte **en el mismo orden** (A1: Fases 1 a 4 y las escrituras; A2: el resto) sin cambiar este archivo (plan, «Riesgos»).

**Quién**: cada tarea nombra a su responsable.

- **Agente**: la sesión que implementa el PR A o el PR B, a partir de este archivo mergeado.
- **Gestor**: la sesión que coordina. Concede `juntia-dev` a una sola sesión a la vez, hace la pre-revisión adversarial, lleva los briefs a GPT, marca el candidato final como listo (P3) y aplica las migraciones de producción con el «sí» de Alejandro.
- **Fundadores**: «los dos», «un fundador» o «Alejandro», según la tarea.

**Las tareas no deciden y no amplían el alcance.** Si una no se puede cumplir sin decidir algo que no está en la spec, ADR-021, la decisión 34, el Plan o sus contratos, la implementación se detiene y lo reporta (`AGENTS.md` 17). No se reabren la 34.1 a la 34.24, F-1, F-2 ni D-A.

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre cualquier heurística genérica de generación de tests. Cada criterio de aceptación va en **la capa más baja que puede detectar su fallo** (`docs/TESTING.md` §4); cada tarea de test nombra su capa y el criterio que cubre. **No** se genera un contract test por endpoint ni por interfaz: una tarea de test que contradiga la matriz de capas está mal (ADR-012 §4). La auditoría está en el [Anexo A](#anexo-a--auditoría-de-las-tareas-de-test-adr-012-4).

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-113; 6 de 6 desde la 007). El recorrido de punta a punta es **un caso** dentro de `tests/e2e/budgets.e2e.ts` (spec 5), en el PR B (R16). Si ese caso deja el job `e2e` por encima de 600 s, se detiene y se plantea, sin subir el presupuesto ni el tope (`docs/TESTING.md` §9).

**Lo que este archivo conserva sin tocarlo** (encargo del gestor; plan, «Fase y dependencias»). Para no confundirlas con las tareas de aquí, las de la 007 se citan con su prefijo:
- **007-T050**: el borrado administrativo de cuentas sigue suspendido por la guardia de A1 (29.22; ADR-021 §7.3). Nada de este archivo lo levanta.
- **007-T019**: el `SQLSTATE 57014` intermitente de `tests/integration/planning-export.test.ts`, sin diagnosticar. **Ninguna tarea toca ese archivo** (M-2).
- **007-T117 a 007-T120**: pendientes expresos de la excepción de la 007. No se ejecutan aquí.
- La prohibición de habilitar datos reales antes de la 32.1 (*enmendada por la 34.28: el uso con datos reales empieza con la 008 aceptada y en producción, y todas las filas de «Antes del uso con datos reales» y T092 hechos; esta spec sigue sin habilitarlo por sí sola*), y la **guardia operativa** del borrado en cada migración ([contracts/inventory.md](contracts/inventory.md) §2).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable con las demás `[P]` **de su grupo**: archivos distintos y sin dependencias entre ellas, y sin competir por `juntia-dev`, por el mismo checkout, servidor o puerto, ni por un run de CI. **Dos tareas que escriben en el mismo archivo nunca llevan `[P]` entre sí**, y una tarea que usa `juntia-dev`, compila, sirve la app o lanza CI tampoco.
- **[Story]**: historia de la spec (US1…US8). Las tareas transversales no llevan etiqueta.
- Cada tarea empieza por **(PR A · agente)**, **(PR B · agente)**, **(cierre · gestor)**, **(gestor)** o **(fundadores)**, y termina con:
  - **Acepta:** criterios verificables (un comando con su resultado, una salida pegada en el PR o un hecho que se comprueba en el diff);
  - **Cumple:** los FR, SC, `[V]`, decisiones o hallazgos que aplica;
  - **Depende de:** cuando no basta con el orden de los ID.

## Reglas que aplican a todas las tareas

1. **Prueba primero y en rojo** (`docs/TESTING.md` §4 y §6). Cada test copia como comentario el criterio literal que cubre, con su referencia. Una prueba de comportamiento que ya existe (regresión de MVP-1, exportación actual) pasa desde el principio; su capacidad de detectar el fallo se demuestra rompiendo el código a propósito en local, sin commitearlo, y se dice en la descripción del PR.
2. **`juntia-dev` solo con pruebas dirigidas** (P1–P8, `docs/TESTING.md` §2): candado, un solo agente a la vez (lo concede el gestor), **2 workers como máximo** (P5), reinicio solo si cambia el esquema (P4), y en las ramas con migraciones, el reinicio, la prueba roja y verde dirigida y el pgTAP del área (P6). Su salida **no es evidencia**. Hay dos clases de evidencia, y ninguna sustituye a la otra:
   - **la que acredita la CI**, sobre el HEAD final: pgTAP, integración, dominio, componentes, E2E, accesibilidad, borrado y restauración;
   - **las evidencias locales exigidas**, que la CI no puede producir y que se pegan en la descripción del PR antes del GO: la lectura de los llamadores (T004), la medición de `[V]` 8 (T017–T022; *la privacidad temporal está en el nivel C desde la 34.27: su evidencia se conserva, pero ya no es condición del GO; T021 sí lo es*), las capturas y las verificaciones visuales (T066–T067) y la medición de INP (T062). Los archivos de la medición de F-1 y las capturas van **además** al repo, en `specs/008-presupuesto-integral/evidence/f1/` (PR A) y `specs/008-presupuesto-integral/evidence/captures/` (PR B); ninguna evidencia queda solo en la carpeta de notas del gestor.
3. **Candidato final, revisión y gate** (P3; `AGENTS.md` 15a; regla de los fundadores del 8 de diciembre de 2026): cada PR se itera en **borrador**; el gestor hace su pre-revisión adversarial por flujo completo; con el candidato final, el gestor lo **marca listo antes** de la revisión de GPT, lo que corre `gate-completo`; el merge exige el GO y el gate en verde sobre el último HEAD. Las correcciones de una ronda van en **un solo push**.
4. **Ningún agente lanza CI** (`gh workflow run`, `gh run rerun`); un borrador corre con el push y con nada más. Si un run falla, se diagnostica con su log, sin relanzarlo. El PR A sube **como mucho 6 pushes** (corre las seis specs E2E en cada uno, [contracts/ci.md](contracts/ci.md), «Estimación»); si hicieran falta más, lo decide el gestor antes.
5. **Presupuestos que no se mueven** (`AGENTS.md` 13a; `docs/TESTING.md` §9): `e2e` y `a11y-session` < 660 s, plantado en 600 s; `db-integration` con aviso a 360 s y umbral operativo ~570 s. Si una medición los supera, se detiene y se plantea.
6. **Migraciones primero, después el merge del código que las usa** (research R2): el gestor las aplica en producción con el «sí» de Alejandro antes de cada paso de escritura y el protocolo de copia de la 32.4 (T044).
7. **Ninguna función existente se redefine** (ADR-021 §1; plan, «Summary»). Las únicas modificaciones de objetos existentes son las tres restricciones ampliadas de data-model §6 y las concesiones **aditivas** de `execute` a `juntia_figures_reader` ([contracts/db-api.md](contracts/db-api.md), «el juego completo», paso 4). Si una tarea demuestra que hace falta otra cosa, se para.
8. **Dinero y privacidad.** Ninguna escritura de la distribución toca `transactions`, el ledger de metas ni `metric_months`; ninguna tabla existente gana columnas; nada de Yo llega a Nosotros salvo la cifra de lo común por persona (FR-081); `total_destinado_neto` nunca es número héroe ni se rotula «Total gastado» (DEC-G04).
9. **Sin cifras reales**: las pruebas usan [contracts/dataset.md](contracts/dataset.md), con importes ficticios y personas ficticias (Ana, Bruno y Carla). Ninguna tarea pone en el repo cifras financieras reales, secretos, IPs LAN ni rutas personales.
10. **Una migración se escribe en serie**: sus tareas no llevan `[P]` y van en el orden de sus ID.
11. **Permisos temporales revocados en la misma migración** (regla 11 de la 007): `create` sobre `juntia_private` y la membresía de `postgres` en `juntia_figures_reader`.
12. **Sin reloj artificial en la base** (research R6): ni tabla ni parámetro. Las escrituras de prueba adelantan el día con los núcleos `…_at` (R6, punto 7); las lecturas sacan el día solo de `distribution_today()`, y la prueba del ciclo lo sustituye dentro de una transacción que siempre se deshace (R6, punto 8).
13. **Cada PR conserva su alcance** (plan, «Qué toca cada PR»). El PR A no toca `src/app/`, `src/features/` ni el copy de la interfaz (solo los errores de `es.ts`); el PR B no toca migraciones, pruebas SQL, `src/lib/db/`, la exportación, la restauración ni los scripts de CI salvo la ruta de `route-registry.ts`; el cierre solo toca `evidence.md` y el maestro. Lo que haga falta de otra lista se para y se plantea al gestor.

## Condiciones de entrada (antes de T001)

No son tareas, sino lo que debe ser cierto para empezar. Las comprueba el gestor:
- este PR de Tasks está mergeado, con [comps/](comps/README.md) y sus hashes (ADR-012 §3.1; R19.2);
- el PR A tiene rama y worktree propios, creados desde `main` después de ese merge (`AGENTS.md` 14b);
- existe `.env.test` con las variables de `juntia-dev`, creado por un fundador (decisión 18);
- no hay otra spec en implementación (28.18): la 007 quedó aceptada con salvedades el 9 de diciembre de 2026.

---

## Phase 1: PR A · selectores y lectura de bloqueos (bloqueantes, sin `juntia-dev`)

**Purpose**: que el primer push del PR A ya tenga los selectores (M-8), y cerrar la parte estática de `[V]` 5 antes de escribir ninguna función.

- [x] T001 (PR A · agente) **Selector E2E** (M-8; [contracts/ci.md](contracts/ci.md), «Selectores»). En `scripts/e2e-select.mjs`, `BUDGETS` gana `src/features/distribution/`, `src/domain/distribution/`, `src/lib/db/distribution.ts`, `supabase/(migrations|tests)/*_distribution*.sql` (y `supabase/tests/17*_distribution*.test.sql`), `tests/integration/[^/]*distribution[^/]*\.test\.ts`, `tests/integration/support/distribution-[^/]*\.ts`, `tests/fixtures/distribution/` y `tests/perf/distribution/`. Casos nuevos en `tests/e2e-select.test.ts`, uno por patrón.
  **Acepta:** `npm run test -- tests/e2e-select.test.ts` en verde; cada ruta nueva selecciona **solo** la spec 5; el diff de `scripts/e2e-select.mjs` solo **añade** entradas a `BUDGETS` (ninguna regla existente cambia ni se reclasifica ningún archivo existente); los archivos compartidos que el PR A tocará siguen pidiendo las seis (un caso lo afirma con `src/lib/db/export.ts`).
  **Cumple:** M-8; FR-113.
- [x] T002 [P] (PR A · agente) **Selector de accesibilidad.** En `scripts/a11y-select.mjs`, `tests/a11y/distribution.a11y.ts` al área de presupuestos (el archivo lo crea el PR B; la ruta en `route-registry.ts` es del PR B, T045). **Todos** los casos de `tests/a11y-select.test.ts` que necesita la 008 se escriben aquí, en el PR A: el de `tests/a11y/distribution.a11y.ts` y el de la ruta `/plan/distribucion` en el área de presupuestos; el PR B no toca ni el selector ni su prueba (regla 13).
  **Acepta:** `npm run test -- tests/a11y-select.test.ts` en verde con el caso nuevo; ninguna regla existente cambia.
  **Cumple:** M-8.
- [x] T003 [P] (PR A · agente) **Selector de base de datos.** En `scripts/db-select.mjs`, las migraciones y pruebas `*_distribution*`, `supabase/tests/17*.test.sql` y `supabase/restore/distribution-*.sql` activan `db-sql`, `db-integration` y `restore-drill`. Caso en su prueba.
  **Acepta:** la prueba de `db-select` en verde con un caso por patrón; ninguna regla existente cambia.
  **Cumple:** M-8; FR-092.
- [x] T004 (PR A · agente) **`[V]` 5, lectura de los llamadores pendientes** (research R14). Rehacer sobre la base del PR A el `grep -n -i "for update\|for no key update\|for share\|for key share" supabase/migrations/*.sql` de R14 (si apareció alguna migración desde `635120b`, leerla), y leer **todos** los llamadores de `check_transaction_goal_amount` y `remove_transaction_goal_funding`.
  **Acepta:** en la descripción del PR, una tabla con cada llamador (archivo y línea), el contexto en que puede correr, si en `us` toma la pareja (`lock_active_couple()` o equivalente) **antes** de bloquear la meta, y el caso de la prueba de dos conexiones de T021 que lo cubre. Si algún llamador bloquea una meta compartida **sin** haber tomado la pareja, **parada**: se plantea al gestor antes de escribir ninguna migración (ADR-021 §6.4). Si nadie toma `for update` sobre `group_members`, se dice con la salida del `grep`.
  **Además, colisión de códigos de error** (`JT614`; precisión de la ronda 2 de GPT): `git fetch origin main` y `git grep -nE "JT6[0-9]{2}" origin/main -- src supabase`, contra `main` y no contra la rama, para que nada de lo que añade el PR A pueda esconder una colisión. **La salida vacía se pega en el PR.** Si devuelve algo, **parada**: se plantea al gestor antes de escribir ningún código de error.
  **Cumple:** ADR-021 `[V]` 5 (parte estática); R14; `JT614`.

**Checkpoint**: T001–T004 hechos y su salida en el PR. Sin eso no se escribe ninguna migración.

---

## Phase 2: PR A · pgTAP en rojo de la base mínima

**Purpose**: las pruebas SQL de las dos migraciones, antes que las migraciones. Archivos distintos: llevan `[P]` entre sí, pero corren en `juntia-dev` en serie, en T014.

- [x] T005 [P] (PR A · agente) **`supabase/tests/01_privileges.test.sql` (ampliado)**: el inventario exacto de `execute` de [contracts/db-api.md](contracts/db-api.md), «Privilegios» y «Matriz de rol efectivo y funciones auxiliares», fila por fila, con `has_function_privilege` del rol de cada columna; los tres núcleos `…_at` con `execute` solo para `postgres` y `juntia_writer` (I-3); el juego completo de `juntia_figures_reader` (I-1: `nologin`, sin `BYPASSRLS`, sin miembros; `usage` y no `create` sobre `juntia_data` y `juntia_private`; su único `select`, las columnas de `distribution_shared_figures`; `execute` exactamente sobre `current_uid`, `is_couple_member`, `shares_couple_with`, `distribution_today` y `active_partner_id` (errata A1); dueño solo de `distribution_figures`; exactamente dos políticas de `select` en `distribution_shared_figures`); las funciones de trigger `security invoker` sin `execute` (N-2); las cinco tablas sin `insert`, `update` ni `delete` para `authenticated` y sin `usage` de `authenticated` sobre `juntia_data`; y, con `pg_get_functiondef`, que ninguna función de rol efectivo `authenticated` nombra `current_uid`, `month_bogota`, `distribution_horizon_months`, `today_bogota` ni `clock_timestamp` (F173-4a).
  **Además, la propiedad y los permisos de `distribution_today`** (precisión de la ronda 2 de GPT): su dueño es `postgres` (`pg_proc.proowner`); `authenticated`, `juntia_writer` y `juntia_figures_reader` tienen `execute` y **no** son dueños; `has_schema_privilege('authenticated', 'juntia_private', 'create')`, y lo mismo para `juntia_writer` y `juntia_figures_reader`, es falso; y un `create or replace function juntia_private.distribution_today() …` ejecutado con `set local role authenticated` falla con `42501` (dentro de un bloque que captura el error con `throws_ok`); lo mismo con `set local role juntia_writer` y con `set local role juntia_figures_reader`. **Esta comprobación vive solo en T005**: la sustitución del reloj de T034 la hace el dueño dentro de una transacción que siempre se deshace, y `17c` (T008) solo compara la definición confirmada.
  **Errata A1 y B1** (veredicto de GPT sobre `bdbf092`): `active_partner_id()` con dueño `juntia_membership`, `security definer`, `stable`, sin argumentos, `search_path` vacío y `execute` solo para `juntia_figures_reader` (falso para `authenticated`, `anon`, `juntia_writer` y `public`); y `proconfig` exacto de las funciones de la matriz: `search_path=""` y `enable_seqscan=off` en las cinco lecturas (pantalla, historial, los dos componentes y la proyección), solo `search_path=""` en las demás, `enable_seqscan=off` en ninguna otra función y las cinco `stable`.
  **Acepta:** el archivo falla en `juntia-dev` antes de T011 (rojo) y pasa después de T013 (T014).
  **Cumple:** ADR-021 §6.6 y `[V]` 4; R9; I-1, I-3, N-2; F173-2, F173-4, F173-4a; precisión `distribution_today`.
- [x] T006 [P] (PR A · agente) **`supabase/tests/17a_distribution_tables.test.sql`**: los `check` de ADR-021 §2.6 con filas insertadas como dueño (cada `op`), únicos, pesos enteros y tope de 99.999.999.900 (N-4), `label` 1–40 tras `btrim` (R4), solo inserción, actualización restringida de la raíz (`version` de 1 en 1), contexto de metas, base solo en Yo, **la base campo por campo y por contexto** (F173-1: `own` con `base_minor` y `base_written_on`, `none` e `inherit` con los dos nulos; Nosotros `none` también en ajustes; un ajuste de Yo nunca `none`; positivas y negativas de data-model §2), 1:1 de la cifra con las revisiones de Yo, cifra nula con `group_id` nulo, la clave foránea a `group_members`.
  **Acepta:** rojo antes de T011, verde en T014.
  **Cumple:** FR-010, FR-016, FR-030; ADR-021 §2; data-model §1–§5; F173-1; R4.
- [x] T007 [P] (PR A · agente) **`supabase/tests/17b_distribution_privacy.test.sql`**, con Ana, Bruno y Carla: RLS; Bruno no lee ninguna fila de Ana por ninguna vía; la proyección solo con la cifra resuelta y sus cambios, sin `seq`, `kind`, `part`, `revision_id`, `written_on` ni filas sin cambio; **componentes llamados directamente** con cada contexto, una revisión de otro, un mes futuro, un contexto inválido y sin pareja (R9), cada uno sin error con su rol efectivo y con lo mismo que la parte de la pantalla; la tabla de casos de «La identidad y el rango de los dos integrantes» (vacío, ausencia, cero, nulo declarado, fila sin pareja en julio, `p_bounds` con Carla, como Carla); el literal del horizonte contra `distribution_horizon_months()` (mes en curso + 12 aceptado, + 13 → `JT604`) en la pantalla, `distribution_effective` y la proyección (M-3); **pareja provisional**: sin cifra visible y `JT608` al declarar (M-7, 34.19); **FR-112**: Bruno no inserta ni cambia la fila de Ana por ninguna vía, y la fila solo cambia con una escritura del Yo de Ana; meta inexistente y ajena con el mismo `JT610` (N-5); prueba de humo del lector (Bruno ve la cifra de Ana; Carla, nada; Ana con pareja provisional, nada). **Errata A1:** `active_partner_id()` llamada con su dueño y los claims de cada persona: Ana ↔ Bruno; sin pareja, pareja provisional, pareja descartada con membresías liberadas, una tercera persona y sin identidad → nulo; una pareja sin ninguna distribución → la otra integrante, y la proyección vacía sin error; `authenticated` y `juntia_writer` no la ejecutan (`42501`).
  **Además, `p_bounds` validado en la proyección**, sin fiarse del cursor público (precisión de la ronda 2 de GPT), con un caso por regla, todos `JT611` **sin leer filas** (se comprueba con `pg_stat_xact_user_tables` de `distribution_shared_figures` sin cambio). Los casos inválidos, uno por línea de la prueba:
    1. `p_bounds` que no es una lista (un objeto, un número, un texto);
    2. una lista con más de 2 objetos;
    3. un elemento que no es un objeto;
    4. un objeto con una clave de más frente a exactamente `user_id`, `before_us`, `before_rank` y `own_rank`;
    5. un objeto con una de esas cuatro claves de menos (un caso por clave);
    6. `user_id` que no es un UUID (texto, número, nulo);
    7. `before_us` con decimales, como texto, nulo, negativo o mayor que el máximo de `bigint`;
    8. `before_rank` u `own_rank` fuera de 0 a 2, con decimales o como texto;
    9. `p_limit` 0 y 51;
    10. `p_bounds` sin `p_limit`, y `p_limit` sin `p_bounds`.
  Válido y sin error: un `p_bounds` bien formado con el `user_id` de Carla no devuelve nada para ella. Un caso que esta lista no cubre (por ejemplo, la lista vacía o un `user_id` repetido) no lo decide la implementación: se plantea al gestor (`AGENTS.md` 17).
  **Acepta:** rojo antes de T011, verde en T014.
  **Cumple:** FR-021, FR-022, FR-023, FR-027, FR-080, FR-081, FR-083, FR-112; SC-004; ADR-021 `[V]` 4; R7, R9; M-3, M-7, N-5; F173-2; precisión `p_bounds`.
- [x] T008 [P] (PR A · agente) **`supabase/tests/17c_distribution_clock.test.sql`**: `month_bogota` con instantes fijos (23:59:59 de Bogotá del último día; 00:00 UTC del día 1 = 19:00 de Bogotá); el predicado final de `distribution_revisions_month_final` con `ref` y comprobación en instantes fijos, para las tres escrituras y la operación de dos revisiones; el trigger `before insert` contra `clock_timestamp()`; `p_today` anterior al día real y anterior al de la raíz (`JT612`); **`distribution_reference_instant` pura** (R5): sin `p_today`, `p_clock > p_prev` → `p_clock`, `p_prev` nulo → `p_clock`, `p_clock = p_prev` y `p_clock < p_prev` → **`JT614`**, nunca `p_prev + 1 µs`; con `p_today`, los tres casos dan `greatest(p_clock, p_prev + 1 µs, piso)` y nunca fallan; la restricción diferida existe y se dispara en las seis formas de `op`; la definición confirmada de `distribution_today()` es la expresión canónica con `statement_timestamp()` (ni `clock_timestamp()` ni `now()`), y varias evaluaciones dentro de una sentencia, separadas por `pg_sleep`, dan el mismo día (F173-4, F173-4a).
  **Acepta:** rojo antes de T011, verde en T014.
  **Cumple:** ADR-021 §3.5, §3.7 y `[V]` 7; R5, R6; F173-4, F173-4a, F173-5 (caso extremo).
- [x] T009 [P] (PR A · agente) **`supabase/tests/17_distribution.test.sql`**, las escrituras: versión (`JT601` con la versión actual en el detalle), idempotencia (misma clave y huella → `completed` sin escribir; otra huella → reutilización de clave), mes pasado (`JT603`), mes visto (`JT602`), horizonte (`JT604` con el último mes), crear (34.17), «Desde este mes» con y sin ajuste (dos revisiones, **una** versión, **un** evento de auditoría, un resultado), «Solo este mes», ajuste futuro, **ajuste con base propia** (FR-012, C-1: rige solo ese mes y el mes siguiente vuelve a la base vigente, en `distribution_effective` y en la pantalla), «Quitar ajuste» (`JT607` sin ajuste; 34.15), ajuste sin vigente (`JT606`), cifra sin pareja (`JT608`), metas inactivas (nueva → `JT609`; conservada con otro importe → aceptada; quitada y vuelta a añadir → `JT609`; 34.18), **provisión cuya meta pierde la fecha** (D-A, DS-7: la marca guardada se conserva y se vuelve a guardar; una marca nueva o quitada y vuelta a poner sobre una meta sin fecha → `JT611` con `provisionNeedsDate`), la carga inválida (duplicados, destino desconocido, `label`, importes, base por contexto de F173-1 → `JT611`), **revisar la base** con la tabla de research R12 completa (F173-3), `changes_figure` (vigente que cambia solo más allá del horizonte, sin ajustes, enmascarada), **Yo frente a Nosotros** (34.20, F174-2): una edición **solo privada** de Yo (base, destinos de Yo, ajustes, sin cambiar la cifra de lo común) **no deja ningún rastro** en Nosotros: ni versión, ni fecha, ni entrada de historial; un **cambio de la cifra de lo común** (una declaración nueva) **sí** deja una entrada visible en el historial de Nosotros, con sus tramos y sin versión, y **no** sube la versión de escritura de Nosotros ni hace fallar con `JT601` un guardado de Nosotros hecho con la versión anterior; la auditoría de data-model §6 (`entity_type = distribution`, acción `create`, `update` o `adjust`, `after` solo con `revision_ids`, `op`, `month` y `version`, `visible_to_user_id`); y la **forma de `distribution_screen`** de db-api (F173-6: marcas sin asignación, sobre una meta archivada y sobre una sin fecha en `provision_goal_ids`; `paid_with_goal_minor` por destino de DS-4 y DS-5 igual al escrito a mano; Σ `executed_minor` = `total_destinado_neto`; mes futuro con `executed_minor` y `paid_with_goal_minor` nulos; `other` con `executed_minor` nulo siempre, también con gastos del mes (FR-036); sin distribución, `destinations` solo con lo ejecutado y nunca ceros fabricados; la ida y vuelta pantalla → carga → «Desde este mes» → misma revisión, marca por marca).
  **Acepta:** rojo antes de T011, verde en T014.
  **Cumple:** FR-001, FR-005, FR-012, FR-020, FR-026, FR-036, FR-031, FR-032, FR-050–FR-054, FR-060–FR-062; ADR-021 §3, §6; R12; F173-1, F173-3, F173-6; D-A; 34.14–34.20.
- [x] T010 [P] (PR A · agente) **`supabase/tests/17d_distribution_history.test.sql`**: una entrada por operación (las dos revisiones de «Desde este mes» son una); los tramos de R8 en SQL con los casos (a) a (f), iguales a los del dominio (T024 usa la misma tabla); el cursor de R7 con los dos casos de empate (mismo `recorded_at` en Nosotros y en un cambio de cifra, con el corte de página entre ellos y después de ellos); la validación completa del cursor (un caso por regla, todos `JT611` sin leer filas); `choice` con el vocabulario de R15, nunca un literal de `op` (M-5); **34.20 en el historial** (F174-2): una edición solo privada de Yo no añade ninguna entrada al historial de Nosotros, y un cambio de la cifra de lo común añade **una** entrada por tramos, sin la `version` de Nosotros; nada de Yo en Nosotros (sin `seq`, `part`, `op`, identificadores de revisión ni `version` de Yo).
  **Acepta:** rojo antes de T011, verde en T014.
  **Cumple:** FR-061, FR-083; ADR-021 §4.7; R7, R8, R15; M-5.

---

## Phase 3: PR A · las dos migraciones (completas y en serie) y la base mínima

- [x] T011 (PR A · agente) **Migración 1**, `supabase/migrations/<ts>_distribution_tables.sql` (research R2): las cinco tablas de data-model §1–§5 con sus `check`, únicos e índices (también `(user_id, kind, month, seq desc, part desc)` y el parcial `(user_id, recorded_at) where changes_figure`, ADR-021 §5.4); los triggers de solo inserción, de actualización restringida de la raíz, de contexto, de pareja activa al escribir (con `g.status = 'active'`, M-7), de mes contra el reloj y el constraint trigger diferido `distribution_revisions_month_final`, todos `security invoker` con la excepción **solo del dueño de la tabla y solo con `juntia.distribution_restore_load` encendido** (R11); `month_bogota` y `distribution_horizon_months`; RLS y políticas; los pasos 1 a 5 de «`juntia_figures_reader`: el juego completo»; y las tres restricciones ampliadas de data-model §6.
  **Acepta:** `npm run db:dev:reset` aplica la migración sin error; `rg -n "force row level" supabase/migrations/*.sql` sigue vacío; ninguna función existente aparece con `create or replace` en el diff.
  **Cumple:** ADR-021 §2, §5.4, §6.4; data-model; R2, R3; I-1; M-7; N-2, N-4.
- [x] T012 (PR A · agente) **Migración 2, parte 1**, `supabase/migrations/<ts>_distribution_functions.sql`: `distribution_reference_instant` (pura, R5), `distribution_today()` (`language sql stable security invoker`, cuerpo `return (statement_timestamp() at time zone 'America/Bogota')::date`, **dueño `postgres`**, `execute` para `authenticated`, `juntia_writer` y `juntia_figures_reader`, nada más; F173-2, F173-4a), los tres núcleos `…_at` (definer de `juntia_writer`; `revoke all … from public, anon, authenticated, juntia_writer, juntia_figures_reader`; `grant execute … to postgres, juntia_writer`), las tres funciones privadas y los tres envoltorios `public`, con el orden de escritura de db-api («Reglas comunes») y sin bloques `exception`.
  **Acepta:** `npm run db:dev:reset` aplica las dos migraciones hasta aquí sin error, y **T008 pasa entero** en `juntia-dev`: solo usa objetos de la migración 1 y de esta parte (`month_bogota`, los triggers, `distribution_reference_instant`, `distribution_today()` y las escrituras), ninguna lectura. **T005 y T009 no se exigen aquí**, porque cada uno es un archivo pgTAP que también afirma sobre objetos de la parte 2 (T005, el inventario de `execute` de los componentes, la proyección y las lecturas; T009, la forma de `distribution_screen`) y un archivo no pasa a medias: su verde es de T013 y T014.
  **Cumple:** ADR-021 §3, §6; R5, R6, R12; I-3; F173-4a.
- [x] T013 (PR A · agente) **Migración 2, parte 2**: `distribution_effective` y `distribution_executed` (invoker, `begin atomic`, una sola sentencia que replica los filtros de `metric_months`, R13), la proyección `distribution_figures` (definer, dueño `juntia_figures_reader`, `set search_path = ''`, con la validación de `p_bounds` y `p_limit` de T007 **antes** de leer ninguna fila, el rango de 25 meses y `p_to ≤` mes en curso + 12), el paso 6 del juego completo (permisos temporales revocados en la misma migración), y las dos lecturas `distribution_screen` y `distribution_history`, con el comentario-ancla `-- @test-seam: between-components` **una sola vez** entre dos componentes de la pantalla (N-3).
  **Acepta:** T005, T007, T009 y T010 pasan; `select pg_has_role('postgres', 'juntia_figures_reader', 'member')` da falso y `juntia_figures_reader` no tiene `create` sobre `juntia_private` después de la migración.
  **Cumple:** ADR-021 §2.3, §4, §5; R7–R9, R13; I-1; M-3; N-3; F173-2, F173-6; precisión `p_bounds`.
- [x] T014 (PR A · agente) **Base mínima en `juntia-dev`** (P4, P6): `npm run db:dev:reset` con las dos migraciones y `npm run test:db:dev -- supabase/tests/01_privileges.test.sql supabase/tests/17*.test.sql`.
  **Acepta:** los seis archivos en verde, con la salida pegada en el PR (no es evidencia de CI). **Desde aquí existe la base mínima de F-1**: tablas, índices, escrituras, componentes, proyección y las dos lecturas. Lo siguiente es la Fase 4, sin ninguna otra tarea en medio.
  **Depende de:** T005–T013.

---

## Phase 4: PR A · F-1 y `[V]` 5 dinámica (checkpoint bloqueante)

> **Enmienda del 11 de diciembre de 2026 (maestro, decisión 34.27, ratificada por los fundadores: «Sí, ratificamos todo»).** T017, T018, T019, T020 y T022, en lo que se refiere a F-1, **pasan al nivel C** (31.4), el gate de apertura al público, y **no bloquean** el PR A, que sigue con T023 a T042. **T021 no pasa** (precisión del gestor del 11 de diciembre de 2026, corrección de un error de la propuesta): `[V]` 5 dinámica es exactitud financiera, sigue bloqueando el PR A y se ejecuta antes de marcarlo como listo, como T014; la parte de T022 que la comprueba sigue también. **No se declaran superadas:** se conservan toda la evidencia de `evidence/f1/` (falla 1, revalidaciones 1 a 6, preflight 1 de T019 y la corrida 1 detenida, 34.27.2) y el instrumento de `tests/perf/distribution/`. La revalidación 6 de T018 queda como evidencia, no como gate. La 34.25 y la 34.26 quedan absorbidas. **Siguen bloqueando:** T014 (las pgTAP de privacidad y de equivalencia: `17b`, `17d`, `17e` y las demás), RLS, roles y privilegios, y que Nosotros nunca devuelva cifras de Yo. El texto de esta fase se conserva como constancia de lo que se pedía.

**Purpose**: la medición de `[V]` 8 con el protocolo de research R10 (F-1: «1.ª tarea del PR A (Recomendado)») y las pruebas de dos conexiones de `[V]` 5. **El PR A no pasa de las migraciones y la proyección hasta que las dos pasen.** T015 y T016 no necesitan `juntia-dev` y se pueden escribir en paralelo con las Fases 2 y 3.

**⚠️ CRITICAL**: si la estructura falla, si alguna comparación A/B falla con el control A/A en verde, si la repetición también es inconclusa, o si `[V]` 5 encuentra una espera entre Yo y Nosotros o un interbloqueo con las funciones de dinero, **el PR A se para** y vuelve a los fundadores (ADR-021 §5.4).

### Costo y controles operativos de la corrida (notas de GPT para Tasks)

**Alcance revisado de F-1 (decisión 34.25 del maestro; veredicto de GPT sobre #175, opción 2).** La medición es **solo en caliente**. La medición en frío (1.200 medidas y sus cuatro comparaciones) queda **diferida y expresamente no ejecutada**: la conexión directa de `juntia-dev` solo tiene IPv6 y la red de los fundadores no sale por IPv6; no se contrata IPv4, no se buscan otros transportes y el pooler no se usa para simular backends nuevos. Se recupera antes de abrir Juntia a terceros o de ampliar materialmente el modelo de amenazas. Se conservan la estructura, la privacidad, D-8, la concurrencia, la huella ampliada de T022, el tope de 4 horas y la única repetición por resultado inconcluso. Ningún script mide en frío ni informa resultados en frío.

**Volumen de una corrida completa** (R10, punto 5): **20.000 medidas analizadas** y 400 de calentamiento.

| Bloque | Caliente | Calentamiento (descartado) |
| --- | --- | --- |
| C (calibración) | 1.000 × 2 parejas («pocas», «pocas′») × 4 lecturas = 8.000 | 20 × 2 × 4 = 160 |
| V (validación) | 1.000 × 3 parejas (+ «muchas») × 4 lecturas = 12.000 | 20 × 3 × 4 = 240 |
| **Total** | **20.000** | 400 |
| *Frío (diferido, 34.25)* | *no se ejecuta: 60 × 5 × 4 = 1.200 y sus 4 comparaciones* | — |

**Duración estimada**, por corrida: `N_caliente × (RTT + t_servidor)`, con L2 y L4 recorriendo todas sus páginas **dentro de un solo `do`** (un viaje de red por medida). Con supuestos que T017 recalcula con el piloto: RTT de 0,10 a 0,15 s hasta East US y `t_servidor` de 0,005 a 0,2 s según la lectura:
- caliente: 20.400 × 0,11–0,35 s ≈ **37 a 119 min**;
- más la siembra de DS-9 (una sola vez, ~10 a 20 min) y la estructura (~5 min).

En total, **de 1 a 2,5 horas** por corrida, sin contar la siembra en una repetición. **Tope operativo: 4 horas** por corrida; si el piloto de T017 estima más, no se empieza y se plantea al gestor (sin cambiar el protocolo).

**Carga sobre `juntia-dev`** (Nano, Free; presupuesto de Disk IO que ya se agotó una vez, P8):
- una sola conexión de medida en caliente (la de `.env.test`), en serie, sin otra carga del agente, la misma para todas las parejas;
- **sin medidas en frío** (34.25): ni conexión directa, ni conexiones nuevas por medida, ni `JUNTIA_DEV_DB_DIRECT_URL`. Lo que antes regía el transporte frío (backend nuevo, condiciones (a) a (c), preflight de la conexión directa) queda diferido con la medición en frío y se recupera con ella;
- la escritura pesada es solo la siembra (las operaciones de DS-9 y el volumen D-8 de la 007), una vez por corrida 1, con `vacuum analyze` solo de las cinco tablas de la distribución;
- las lecturas en caliente caen en caché; `shared_buffers` no se puede vaciar en un proyecto alojado (se anota como límite, R10 punto 6);
- los datos de la medición usan **personas propias**, con un prefijo propio en sus correos, y se quedan hasta que se decide F-1, para la repetición y la revalidación. **No se borran a mano ni se reinicia `juntia-dev` para limpiarlos** (P4: el reinicio solo cuando cambia el esquema); se van con el siguiente reinicio que P4 permita. Para que nadie los confunda ni los use, la evidencia de T017 registra el prefijo, el número de personas y de filas por tabla y la fecha de siembra, y el gestor lo anota en su traspaso de `juntia-dev`; T042 dice si siguen ahí al cerrar el PR A;

**Cuándo empezar** (todos a la vez): el gestor concedió `juntia-dev` a esta sesión y no hay otra corrida ni otro agente; **un fundador comprobó en el panel de Supabase el balance de Disk IO** (P8) y lo anota; T014 está en verde sobre el HEAD que se mide; las semillas de C y de V están anotadas en el PR **antes** de empezar.

**Cuándo abortar** (criterios operativos, fijados aquí, antes de medir, y que **no miran la comparación entre parejas**):
1. cualquier error SQL o de conexión en una medida (`57014`, `53300`, `08xxx`, `XX000`, `DbError: unexpected`): la corrida se corta en ese punto;
2. cualquier aviso de Disk IO o de CPU de Supabase durante la corrida, o un fundador que lo pida;
3. **deriva del servidor**, calculada con las medidas de **todas** las parejas juntas por lectura (nunca por pareja, para no ver la diferencia que se mide): la mediana de una ventana de 200 medidas seguidas de una lectura pasa de 3 veces la mediana de las primeras 200 de esa lectura en el bloque;
4. la corrida pasa de **4 horas**;
5. *(diferido con la medición en frío, 34.25: una medida en frío sobre un backend reutilizado; no aplica mientras no se mida en frío).*

**Qué es una corrida abortada:** **anulada**, no «pasa», «falla» ni «inconclusa». El script no calcula ninguna estadística de comparación sobre una corrida incompleta. Sus cifras crudas, la causa y la hora se guardan en la evidencia.

**El CSV crudo está sellado hasta el análisis.** Mientras una corrida está en marcha, nadie (ni el agente, ni el gestor, ni un fundador) abre su CSV crudo ni calcula nada con él: lo único que se lee es el informe de progreso de T016, que no tiene ninguna cifra por pareja. El CSV de una corrida **anulada** no se abre nunca para comparar parejas, ni en parte: no entra en ningún análisis de comparación, ni de esa corrida ni de otra. **Antes de cualquier análisis** (también el de una corrida completa posterior), la evidencia anota de la corrida anulada **quién la abortó** (el script, con el número del criterio, o la persona, con su nombre de rol: agente, gestor o fundador), **por qué** y a qué hora, con el último informe de progreso. Se puede volver a empezar con semillas nuevas, una vez resuelta la causa (en el caso 2, después de la comprobación de P8), con el visto bueno del gestor. Una corrida anulada **no cuenta** como la repetición de R10, punto 10. **Si se anulan dos corridas, se para** y se plantea a los fundadores.

- [x] T015 [P] (PR A · agente) **Estadística de la medición**, `tests/perf/distribution/stats.ts`, con su prueba unitaria `tests/perf/distribution/stats.test.ts` (pura, sin base de datos): bootstrap estratificado por pareja con 10.000 remuestreos y semilla; `ruido` = percentil 97,5 de |Δ_AA| del bloque C; márgenes `T_med` y `T_p95` con el piso del 5 % y el techo del 20 % (el margen en frío, diferido por la 34.25); TOST bilateral **por comparación** (p-valor = el mayor de los dos unilaterales; **solo para una comparación aislada sin ajustar** equivale al IC bootstrap del 90 % dentro de `(−T, +T)`); la **decisión** no usa ese IC sino **Holm** a α = 0,05 sobre los p-valores TOST de las 8 comparaciones A/B y, por separado, sobre las 8 del control A/A de V; el informe muestra, por comparación, el p-valor TOST sin ajustar, el ajustado por Holm y la decisión, sin presentar el IC del 90 % como criterio; el control A/A de V; y los **tres resultados** de R10, punto 10.
  **Acepta:** `npm run test -- tests/perf/distribution/stats.test.ts` en verde con datos sintéticos fijos: dos muestras de la misma distribución → pasa; «muchas» desplazada 2T → falla; ruido A/A por encima del techo → inconclusa sin calcular margen; control A/A de V desplazado → inconclusa; un caso de Holm a mano. La medición **no** está en ninguna suite de integración: `npx vitest list` no incluye ningún otro archivo de `tests/perf/`.
  **Cumple:** ADR-021 `[V]` 8; R10, puntos 8 a 10; F173-5, F173-5a.
- [x] T016 [P] (PR A · agente) **Scripts de siembra y medición** en `tests/perf/distribution/` (fuera del CI; ningún nombre `*.test.ts` salvo T015): `seed-ds9.mjs` (las parejas «pocas», «pocas′» y «muchas» de DS-9 por las escrituras públicas, con los mismos 45 cambios de cifra en el mismo orden y, en «muchas», las 955 operaciones privadas intercaladas; Bruno con 5 cambios y Nosotros con 30 operaciones en las tres; el volumen D-8 de la 007) y `measure.mjs`, que:
  - lee la URL de `juntia-dev` solo de `.env.test` y **se niega a correr** si el destino no es `juntia-dev` (el mismo guardia que `scripts/dev-target/`);
  - hace la estructura (T018) antes que los tiempos y no mide si la estructura falla;
  - mide el tiempo de servidor con un `do` que toma `clock_timestamp()` antes y después de un `perform` de la lectura (en L2 y L4, del recorrido completo de páginas), con `set local role authenticated` y los claims de Bruno;
  - intercala las parejas al azar con la semilla de cada bloque, separa C y V sin compartir ninguna medida y escribe cada medida en cuanto la tiene (cifras crudas en CSV con bloque, pareja, lectura, tipo y orden);
  - **no tiene modo frío** (34.25): ni conexión directa ni conexión nueva por medida; nada en el script abre una segunda conexión de medida;
  - aplica los criterios de aborto 1 a 4 de arriba (el 5 queda diferido) y escribe un informe de progreso cada 500 medidas (avance, tiempo, estimación de fin), sin ninguna estadística por pareja; al abortar, escribe en la evidencia el criterio, la hora y el último informe, y no calcula nada más;
  - al terminar una corrida completa, llama a `stats.ts` y escribe el resultado (márgenes de C, las 8 comparaciones TOST A/A de V y las 8 A/B, cada una con su p-valor ajustado, y el resultado).
  **Acepta:** una corrida en seco con 5 medidas por celda contra `juntia-dev` (dentro de T017) sin errores; el guardia rechaza una URL que no sea la de `juntia-dev` (prueba manual con una URL inventada, pegada en el PR); ningún secreto ni ruta personal en los archivos. (La prueba de la validez del backend nuevo queda diferida con la medición en frío, 34.25.)
  **Cumple:** R10, puntos 2 a 7 y 11; DS-9; notas de GPT (costo, controles).
- [ ] T017 (nivel C, 34.27.1) (PR A · agente) **Siembra y piloto.** Con las condiciones de «Cuándo empezar». (El preflight de la conexión directa que tenía esta tarea queda diferido con la medición en frío, 34.25.)
  1. `seed-ds9.mjs` en `juntia-dev`, `vacuum analyze` de las cinco tablas y la **corrida en seco** de T016 (5 medidas por celda).
  2. Un **piloto** de 20 medidas en caliente por lectura solo con «pocas» (no cuenta ni se analiza) para recalcular la duración con el RTT y el `t_servidor` reales.
  **Acepta:** en el PR, las filas sembradas por tabla y pareja (las mismas en «pocas» y «pocas′»; 1.000 operaciones de Yo en «muchas»), la corrida en seco sin errores, el balance de Disk IO anotado por el fundador, las semillas de C y V y la duración estimada. Si pasa de 4 horas, no se sigue y se plantea al gestor. Ninguna salida contiene la contraseña ni la URL completa.
  **Depende de:** T014, T016.
- [ ] T018 (nivel C, 34.27.1) (PR A · agente) **Estructura de L1 a L4** (R10, punto 1), en «pocas» y en «muchas», como Bruno.
  - **Camino principal, `auto_explain`:** `load 'auto_explain'` en la sesión, con `log_min_duration = 0`, `log_analyze`, `log_buffers`, `log_nested_statements = on`, `log_format = json` y `log_level = notice`. Los planes anidados de la proyección son los de la función `security definer` ejecutada como su dueño: antes de medir, el script comprueba en `pg_proc` que `distribution_figures` tiene `prosecdef` y dueño `juntia_figures_reader`, y que los componentes son invoker; si no, falla.
  - **Plan B, si `juntia-dev` no deja cargar el módulo:** el script lee el cuerpo de cada función con `pg_get_functiondef` y corre `explain (analyze, buffers, format json)` de esa sentencia con los parámetros de la llamada como literales. **Con el rol efectivo de cada una**: los componentes y las lecturas con `set local role authenticated` y los claims de Bruno; **la proyección con `juntia_figures_reader`**, dentro de **una transacción que siempre termina en `rollback`**: `begin; grant juntia_figures_reader to postgres; set local role juntia_figures_reader; set local request.jwt.claims = …; explain …; rollback;`. El `grant` es transaccional y se deshace con el `rollback`; después, en otra transacción, `pg_has_role('postgres', 'juntia_figures_reader', 'member')` tiene que dar falso, y la salida se pega. **Nunca** se usan como sustituto los planes del dueño de las tablas ni de `postgres`.
  - **Cada plan lleva su `current_user`**: en el plan B, un `select current_user, session_user` en la misma transacción justo antes del `explain`; en el camino principal, el rol que dan `prosecdef` y el dueño de la función que contiene la sentencia (comprobados arriba) para las anidadas, y `authenticated` para la sentencia exterior.
  - **Filas examinadas:** por cada nodo que lee una tabla de la distribución, `Actual Rows × Actual Loops` más `(Rows Removed by Filter + Rows Removed by Index Recheck) × Actual Loops` (precisión de la ronda 2 de GPT); y, como control independiente, la diferencia de `pg_stat_xact_user_tables` (`seq_tup_read`, `idx_tup_fetch`, `seq_scan`, `idx_scan`) de cada tabla antes y después de la llamada, en la misma transacción. Bucles: `Actual Loops` de cada nodo sobre `distribution_shared_figures` y de cada `SubPlan`.
  - **Dos condiciones, cada una con su evidencia (O175-1):** (i) **igualdad estructural**: las filas examinadas y los bucles sobre `distribution_shared_figures` son iguales en «pocas» y en «muchas»; (ii) **ausencia de accesos no permitidos a datos privados**: ninguna lectura de Nosotros (L1 a L4, como Bruno) toca `distributions`, `distribution_revisions`, `distribution_allocations` ni `distribution_provision_marks` de Yo (cero filas y cero escaneos en planes **y** en contadores), y sobre `distribution_shared_figures` solo lee por la proyección, con su rol. La igualdad de (i) no sustituye a (ii): una lectura que tocara filas privadas igual en las dos parejas no pasa.
  - **Completitud de los planes (O175-2):** el script comprueba que llegó un plan por cada sentencia que corre (el número de planes anidados de cada lectura es el mismo en «pocas» y en «muchas», y ninguno es cero), que **ningún aviso de `auto_explain` llegó truncado** (cada plan JSON se analiza entero; uno que no se pueda analizar hace fallar la comprobación, no se ignora) y el **rol efectivo** de cada plan (arriba). Si `auto_explain` no está disponible y el plan B tampoco es viable, **F-1 no pasa**.
  - **Criterio ampliado (falla 1 de T018, `evidence/f1/falla-1/`; veredicto de GPT sobre `bdbf092`):** además de lo anterior, entre «pocas» y «muchas» son iguales (a) las **filas devueltas por cada nodo** que lee una tabla de la distribución (`Actual Rows × Actual Loops`, nodo a nodo, no solo su suma), (b) el **número de planes internos** y su **correspondencia**: los mismos planes, en el mismo orden y con la misma forma (tipo de nodo, relación, índice y relación con el padre, sin cifras), (c) los bucles de cada nodo y de cada `SubPlan` y (d) los contadores de `pg_stat_xact_user_tables` de las cinco tablas, no solo los de `distribution_shared_figures`. **Planes acotados:** ningún `Seq Scan` sobre las cinco tablas en ninguna lectura; cada acceso es `Index Scan`, `Index Only Scan` o `Bitmap` por índice, y `structure.json` los anota por tabla, tipo e índice. **El atributo `enable_seqscan = off`** de las cinco lecturas (errata B1) no es la evidencia: lo son estos planes, y el script comprueba además que, después de cada lectura, `enable_seqscan` de la sesión sigue en `on` y que las cinco tienen el atributo (con su dueño, `prosecdef` y `provolatile`), igual que `active_partner_id` (errata A1). **Planes normales y trampa, por separado:** la trampa modifica RLS dentro de una transacción con `rollback` y no demuestra por sí sola la ausencia de lecturas físicas; los planes normales, sin trampa, sí. **Controles positivos** de la trampa en las **cuatro** tablas vigiladas (una lectura de Yo de Ana avisa en cada una). Cualquier timeout, plan relevante ausente, aviso truncado o acceso privado no permitido **bloquea**; no se cambian umbrales, tiempos ni `statement_timeout`.
  - **Criterio revisado (opción 3; veredicto de GPT sobre `caf3e5b`, D7; ratificada por los fundadores el 10 de diciembre de 2026 (Alejandro, en nombre de ambos: «Sí, ambos ratificamos»)):** decisión posterior a las revalidaciones 1 a 3 (`evidence/f1/revalidacion-*`), que siguen siendo FAIL. Todo lo anterior se exige igual, salvo la igualdad de filas examinadas, filas devueltas, número de planes internos e `idx_tup_fetch` sobre `distribution_shared_figures`, que se sustituye por las condiciones de research R10 («Criterio revisado»): sondas acotadas con su condición de índice y sus límites de secuencia acreditados en los planes ejecutados, ninguna sonda evaluada solo a veces ni descartada sin bajar por el índice (un bloque por bucle como mínimo; revalidación 4), el mismo `idx_scan`, la diferencia de planes anidados conciliada con el InitPlan perezoso del lector (con `auto_explain.log_verbose`) y los resultados públicos de L1 a L4 equivalentes. `compareCells` de `measure.mjs` lo implementa; `stats.test.ts` lleva sus controles negativos. Los planes JSON completos van comprimidos a la carpeta de la revalidación.
  - **Decisión 34.26 (aceptada por los fundadores el 10 de diciembre de 2026: «Sí, ambos aceptamos»):** pasan a diagnóstico no bloqueante **solo** la igualdad exacta de la forma de los planes internos, la del número de planes anidados y las ecuaciones de conciliación de la opción 3 (D7.3). Se siguen capturando, comparando y guardando, y nada más cambia. `compareCells` lo aplica en tres capas que se ejecutan siempre: la validación de cada celda con todos sus planes (incluido cada acceso a la cifra, uno por uno, aunque las parejas den lo mismo, F175-26-2); las comparaciones bloqueantes entre las parejas, sin depender de árboles idénticos; y el diagnóstico de 34.26 (research R10). T018 y el preflight de T019 usan el mismo validador y la misma versión del criterio (`CRITERION_VERSION`), sin variante para `--run`. La revalidación 5 sigue PASS bajo D7, y el preflight de `6ae9440` sigue FAIL; nada se reinterpreta.
  **Acepta:** (i) y (ii) en las cuatro lecturas, con el criterio ampliado y revisado; **cero** en las otras cuatro tablas de Yo; en L2 y L4, el recálculo de tramos con `seq < k` lee por cada cambio solo las filas que rigen cada mes antes y después de `k`; planes completos y sin avisos truncados. Los planes JSON, los contadores y el `current_user` de cada plan van al PR. **Sin evidencia suficiente del rol efectivo, F-1 no pasa.** Si algo difiere: **falla** (sin mirar tiempos) y se para.
  **Cumple:** ADR-021 §5.4 (y su nota arquitectónica 2) y `[V]` 8; R10, punto 1, con el criterio revisado; I-2; precisión `EXPLAIN` con el rol efectivo; O175-1 y O175-2; erratas A1, B1 y C1 y opción 4 (contracts/db-api.md).
- [ ] T019 (nivel C, 34.27.1) (PR A · agente) **Corrida 1 de tiempos**: bloque C y después bloque V, en caliente, con `measure.mjs`, sin cambiar nada del protocolo, márgenes, pisos ni techos. **Antes de empezar, el saldo de Disk IO anotado por un fundador (P8)**; sin él, no se empieza.
  **Acepta:** en `specs/008-presupuesto-integral/evidence/f1/run-1/` (en el repo, dentro del PR A; nunca solo en la carpeta de notas del gestor): el CSV crudo, las semillas, la hora de inicio y fin, la **huella de lo medido** (abajo, T022), los márgenes calculados con C, las 8 comparaciones TOST A/A de V y las 8 A/B, cada una con su p-valor ajustado, la nota de que la medición en frío queda diferida y no ejecutada (34.25), y el resultado: **pasa**, **falla**, **inconclusa** o **anulada** (con quién la abortó, por qué y a qué hora). La descripción del PR resume el resultado y enlaza esa carpeta. Además, el p95 de servidor de `distribution_screen` en Yo y en Nosotros con el volumen D-8, como alerta temprana: si pasa de 300 ms, se ajusta la consulta sin cambiar su contrato antes del PR B (R10, «Rendimiento de lo ejecutado»).
  **Primer intento (`6ae9440`, 11 de diciembre de 2026): preflight fallido; no medido; cero muestras** (`evidence/f1/t019-preflight-1/`). No consume la corrida 1 ni T020. La corrida 1 **reutiliza sus semillas**, C = 540519164 y V = 599501232, y la reutilización se anota en el PR antes de lanzar. P8 se comprueba **de nuevo** con un fundador antes de empezar: no se reutiliza la lectura anterior. Si T019 falla: parada y rediseño con los fundadores; no se repite ni se cambian umbrales.
  **Depende de:** T015, T017, T018 (estructura en verde).
- [ ] T020 (nivel C, 34.27.1) (PR A · agente) **Repetición, solo si la corrida 1 es inconclusa** (R10, punto 10; F173-5a). **Una sola** repetición completa: C y V nuevos, con semillas nuevas anotadas antes de empezar, en **otra franja horaria** de `juntia-dev`, con las mismas condiciones de «Cuándo empezar» (también la comprobación de P8). **Se conservan las dos corridas**: las cifras crudas, las semillas, los márgenes y el resultado de cada una van a la evidencia (la repetición, en `specs/008-presupuesto-integral/evidence/f1/run-2/`; una corrida anulada, en su propia carpeta `evidence/f1/anulada-<n>/`, con la causa y sin análisis); los datos de una corrida nunca se mezclan con los de la otra ni se usan para fijar sus márgenes.
  **Acepta:** el resultado de la repetición en el PR junto al de la corrida 1. Si es **pasa**, F-1 puede pasar; si es **inconclusa** o **falla**, se para y se plantea a los fundadores. No se repite una corrida que **falló**.
  **Depende de:** T019 con resultado «inconclusa».
- [x] T021 (PR A · agente; **bloqueante**, no pasa al nivel C: precisión del gestor sobre la 34.27.1) **`[V]` 5 dinámica**, primera parte de `tests/integration/distribution-races.test.ts`, con `tests/integration/support/locked-race.ts` y `lock_timeout` corto: dos conexiones con Yo (con cambio de cifra, sin él y solo base) frente a Nosotros abierto, y frente a las funciones de dinero compartido de P0 (gasto con meta compartida, aporte, uso de meta, y **los llamadores de T004** de `check_transaction_goal_amount` y `remove_transaction_goal_funding`), en los dos órdenes.
  **Acepta:** `npm run test:integration:dev -- tests/integration/distribution-races.test.ts` en verde: ninguna espera entre Yo y Nosotros, ningún `55P03` por `lock_timeout` donde ADR-021 dice que no hay espera, ningún `40P01`. Su capacidad de detección se demuestra en local con una función de prueba que toma la meta antes que la pareja (regla 1).
  **Cumple:** ADR-021 §6.4 y `[V]` 5; SC-005 (parte de servidor); R14.
- [ ] T022 (nivel C en lo que se refiere a F-1, 34.27.1; la comprobación de `[V]` 5 dinámica sigue) (gestor) **Checkpoint F-1.** Con T018–T021 en el PR, el gestor comprueba: estructura en verde con el `current_user` de cada plan; el resultado de la corrida (y de la repetición, si la hubo); `[V]` 5 dinámica en verde.
  **Acepta:** una nota del gestor en el PR con «F-1: pasa», el HEAD medido y su huella.
  **Huella de lo medido** (F174-4), guardada por T019 en `evidence/f1/`: el SHA-256 de `pg_get_functiondef` de **cada** función que corre en L1 a L4 (las lecturas, los componentes, la proyección, `distribution_today` y las auxiliares que llaman: `current_uid`, `is_couple_member`, `shares_couple_with`, `active_partner_id` (errata A1), `active_couple_id` (opción 4), `month_bogota`, `distribution_horizon_months`), con su dueño, `prosecdef`, `provolatile`, `proconfig` (los atributos de planificación de la errata B1) y sus `execute` (también que `juntia_figures_reader` ya no ejecuta `is_couple_member`); de `pg_policies` de las cinco tablas (las de lectura por fila de la errata C1) y de las tablas que esas funciones leen (`group_members`, `groups`, las de `metric_months`); de `pg_indexes` de esas mismas tablas; de los triggers de las cinco tablas; de `seed-ds9.mjs`, `measure.mjs` y `stats.ts` (blobs de git); el **dataset efectivo** (filas por tabla y pareja tras la siembra, como en T017); y las condiciones medidas (versión de Postgres, instancia de `juntia-dev`, transporte en caliente y la constancia de que no hubo medición en frío por la 34.25, `auto_explain` o plan B).
  **En dos partes (F175-26-3):** **A, identidad del candidato**: el SQL y los atributos de las funciones, las políticas, los índices, los triggers, los scripts y el dataset efectivo (filas por tabla y recuentos por pareja). **B, entorno estadístico**: las estadísticas del planificador de las tablas que lee la medida (`pg_class` y `pg_stats`), las fechas y las cuentas del último análisis manual y automático, la configuración del planificador, la versión de Postgres y las condiciones. La siembra hace un ANALYZE explícito de esas tablas al terminar. A y B se registran antes y después; `--run` las registra también antes de muestrear y al cerrar cada bloque. Si A cambia, no se mide. Si B cambia antes de muestrear, se recomprueba la estructura con el mismo validador. Si cambia durante la corrida, se conservan todas las muestras y se documenta, sin anular ni repetir; las dudas se resuelven antes de T022. No se desactivan autovacuum ni el autoanálisis, ni se fuerzan estrategias de agregación.
  La calcula `node tests/perf/distribution/measure.mjs --fingerprint --out=<dir>` (`fingerprint.json`), y T018 y T019 la guardan dentro de `structure.json` (SHA-256 por elemento y uno total, el HEAD y si el árbol de las migraciones o de `tests/perf/distribution` tenía cambios sin confirmar).
  **Regla de invalidez: revalidación de un candidato modificado** (F174-4). Es distinta de la repetición estadística de R10, punto 10 (T020), que solo existe para una corrida **inconclusa**. Antes de pedir el GO, y en cada HEAD posterior al medido, el agente recalcula la huella sobre `juntia-dev` reiniciado con ese HEAD:
  - **huella igual** en todos sus elementos: la corrida se conserva; la equivalencia efectiva se acredita con las dos huellas pegadas. **La igualdad del plan exterior no basta** y no se usa como prueba;
  - **cualquier elemento distinto** (SQL de una función del camino medido o de una auxiliar, RLS, índices, triggers, el dataset o sus scripts, o una condición medida): la corrida **no** vale para ese HEAD. Se repiten la estructura (T018) y una corrida completa (T019, con semillas nuevas) sobre el HEAD final, con las mismas reglas, márgenes, pisos y techos. Si esa revalidación es **inconclusa**, tiene su única repetición de T020; si **falla**, se para;
  - **nunca se repite una corrida que falló** para conseguir un pase, ni se revalida con otro dataset o transporte para cambiar un resultado. Un cambio hecho para arreglar una falla es otra versión del diseño y vuelve a los fundadores (ADR-021 §5.4).
  **Cumple:** F-1; ADR-021 §5.4.

**Checkpoint**: sin la nota de T022, no empieza ninguna tarea de las Fases 5 a 12. *Enmienda (34.27.3): este checkpoint pasa al nivel C en lo que se refiere a F-1; las Fases 5 a 12 siguen sin él. T021 sigue antes de marcar el PR A como listo.*

---

## Phase 5: PR A · dominio

- [x] T023 (PR A · agente) **Dataset** `tests/fixtures/distribution/`: DS-1 a DS-8 y DS-10 de [contracts/dataset.md](contracts/dataset.md) como tabla de casos que comparten el dominio y la integración, con **cada esperado escrito a mano** antes de correr (SC-002), incluidas las correcciones de FR-048, DS-4 con la participación cero financiada con fondos propios, y DS-5.
  **Acepta:** los esperados no se derivan de ningún código (revisión del diff); importes ficticios; personas Ana, Bruno y Carla.
  **Cumple:** SC-002; R20.
- [x] T024 [P] (PR A · agente) **Pruebas de dominio en rojo** en `src/domain/distribution/`: `resolve.test.ts` (§3.2 con vigentes, ajustes, `adjustment_cleared`, ajuste que llega al mes en curso; base `own`, `inherit` con su fecha, `none` y $0 como casos distintos; horizonte M0 + 12; «Quitar ajuste»), `unassigned.test.ts` (Yo y Nosotros, parcial con quién no declaró, $0 declarado, «nadie declaró» sin fabricar nada, asignado de más), `staleness.test.ts` (90 y 91 días con el día inyectado; revisión que la renueva en la vigente y en un ajuste), `figures.test.ts` (proyección por persona con filas de `group_id` nulo; tramos de R8, casos a–f, la misma tabla que T010), `classify.test.ts` (el oráculo de ADR-021 §4.2 y §4.3: cada fila de DS-4 y DS-5, negativos, **financiación con fondos propios descontada aunque la participación sea cero o menor que lo financiado** (FR-042; R20; precisión de la ronda 2 de GPT), pendiente ajeno sin descontar y propio aplicado sí, planes con y sin vínculo, metas inactivas, «Otro» que no ejecuta, cuota de crédito completa en compromisos, liquidación e ingreso sin destino), `horizon.test.ts` y `choice.test.ts` (vocabulario de R15, biyectivo, ningún valor igual a un literal de `op`).
  **Acepta:** `npm run test -- --project domain src/domain/distribution` en rojo antes de T025.
  **Cumple:** FR-012, FR-013, FR-021, FR-023, FR-025, FR-030, FR-032a, FR-034–FR-036, FR-040–FR-049, FR-050–FR-056, FR-110; SC-002; ADR-021 `[V]` 1 (dominio); R8, R13, R15, R20.
- [x] T025 (PR A · agente) **Dominio** `src/domain/distribution/` (funciones puras de data-model §9 y `choice.ts`), sin fabricar ceros (DEC-R01); `DISTRIBUTION_HORIZON_MONTHS = 12` y `BASE_STALE_AFTER_DAYS = 90`.
  **Acepta:** T024 en verde; `rg -n "Date.now|new Date\(\)" src/domain/distribution` vacío (el día llega como parámetro).
  **Cumple:** ADR-021 §4.7; data-model §9.

---

## Phase 6: PR A · capa de servidor y errores

- [x] T026 (PR A · agente) **Inventario de errores en rojo** (`src/lib/db/errors.test.ts` o el archivo de pruebas que ya tenga `errors.ts`): **cada** código que puede salir de una escritura o lectura de la distribución —`JT601` a **`JT614`**, `JT001`, `JT105` y los de idempotencia existentes— tiene traducción y copy en `src/lib/copy/es.ts`; ningún mensaje de Nosotros nombra ni depende del Yo de nadie.
  **`JT614`** (precisión de la ronda 2 de GPT): la comprobación de colisión contra `main` es de T004 (Fase 1), con su salida vacía ya en el PR; aquí no se repite. El código entra en `errors.ts`, en el copy de `es.ts` («No pudimos guardar. Intenta de nuevo en un momento.») y en la tabla de errores de [contracts/db-api.md](contracts/db-api.md), que ya lo tiene.
  **Acepta:** rojo antes de T027, verde después.
  **Cumple:** FR-083; db-api, «Errores»; M-6; JT614.
- [x] T027 (PR A · agente) **`src/lib/db/errors.ts` y `src/lib/copy/es.ts`** (solo errores; ningún otro texto de interfaz en el PR A).
  **Acepta:** T026 en verde; el diff de `es.ts` solo añade claves de error.
  **Cumple:** CONVENTIONS B.1; FR-083.
- [x] T028 (PR A · agente) **`src/lib/db/distribution.ts`**: lecturas (`distribution_screen`, `distribution_history`) y escrituras con la carga de db-api; **reintento con la misma clave y la misma carga** ante `40P01` y `40001` (hasta 3 veces, espera corta y creciente) y ante `JT614` (espera creciente hasta 2 s, después el error); ante cualquier otro error, ninguno. **Ninguna llamada a un núcleo `…_at`**.
  **Acepta:** prueba estática en el mismo PR: `rg -n "save_distribution_standing_at|save_distribution_adjustment_at|clear_distribution_adjustment_at" src` vacío; las pruebas de reintento de T030 y T033 en verde.
  **Cumple:** FR-062; db-api, «Reglas comunes» (N-6); R5 (`JT614`), R6 punto 7.

---

## Phase 7: PR A · integración

- [x] T029 (PR A · agente) **`TABLE_LOCKS`** (precisión de la ronda 2 de GPT): `vitest.config.mts` añade `tests/integration/distribution-cycle.test.ts` y `tests/integration/restore-distribution.test.ts` a `TABLE_LOCKS`.
  **Acepta:** el diff de `vitest.config.mts` solo añade esos dos nombres a `TABLE_LOCKS`; ningún otro archivo cambia de proyecto (la lista de `npx vitest list --project integration` y `--project integration-locks` antes y después del cambio es la misma, salvo por archivos que todavía no existen). La comprobación de que **cada** archivo cae en `integration-locks` y no en `integration` se hace cuando el archivo existe: en T034 (`distribution-cycle.test.ts`), en T039 (`restore-distribution.test.ts`) y, las dos juntas, en T042.
  **Cumple:** research R6 punto 8 y R11; ci.md.
- [x] T030 (PR A · agente) **`tests/integration/distribution.test.ts`**: conflicto en Nosotros y en Yo entre dispositivos (SC-005); dos creaciones a la vez sin `idempotency_records` pendiente; reintentos con la misma clave y con otra huella; pareja formada a mitad (DS-8); la constante del horizonte contra `distribution_horizon_months()`; **`[V]` 1 en SQL**: para cada persona, contexto y mes de DS-1 y DS-2, `distribution_effective` coincide con `resolveMonth` del dominio; `JT614` con un `recorded_at` previo puesto una hora en el futuro (insertado como dueño en una raíz de prueba): la escritura falla sin escribir, el servidor la reintenta hasta 2 s y devuelve el error.
  **Acepta:** verde en el job `db-integration` del CI del borrador (la evidencia), con la prueba dirigida en `juntia-dev` antes (no es evidencia, regla 2).
  **Cumple:** FR-060, FR-062, FR-111; SC-005; ADR-021 `[V]` 1; R5.
- [x] T031 (PR A · agente) **`tests/integration/distribution-executed.test.ts`**: SQL = oráculo por destino, por meta y en «Pagado con meta», en cada contexto y mes del dataset (R13); **Σ = `total_destinado_neto`** de `metric_months` en cada contexto y mes, incluidos negativos, participación cero, uso pendiente ajeno y cada corrección (`[V]` 2); **SC-002 sin solapes**, hecho por hecho, con el detalle por hecho del oráculo y de la sentencia; **FR-044**: una instancia de Recurrentes prevista y sin confirmar, en el mismo mes y destino, no cambia ni `executed_minor` ni Σ (la sentencia no lee instancias pendientes); **FR-048**: las cinco correcciones de DS-4 con su esperado a mano; **SC-003**: con y sin distribución, 0 diferencias en Inicio, Actividad, Balance, presupuestos, Análisis, Metas, DEC-G04 y §5.1, con el comparador de 007-T014.
  **Acepta:** verde en el job `db-integration` del CI del borrador (la evidencia; la dirigida en `juntia-dev` no lo es); SC-003 compara el conjunto completo de lecturas y no un subconjunto.
  **Cumple:** FR-014, FR-024, FR-032a, FR-034, FR-040–FR-049, FR-055, FR-071 (FR-044 incluido en FR-040–FR-049); SC-002, SC-003; ADR-021 `[V]` 2 y `[V]` 3; R13.
- [x] T032 (PR A · agente) **`tests/integration/distribution-privacy.test.ts`**: las comparativas DS-6 (a), (b) y (c) para Bruno, **byte a byte**, en dos grupos del mismo archivo. **Grupo temprano**: `distribution_screen` en Nosotros y en su Yo, `distribution_history` en los dos contextos y los errores de sus escrituras de Nosotros. **Grupo de exportación**: su exportación JSON y CSV (con `now` inyectado), escrita aquí y en **rojo** hasta T036 (F174-3); guardar Yo sin cambiar la cifra no cambia ningún byte de lo que Bruno ve; en el historial de Nosotros de DS-6, ningún `recorded_at` de un cambio de cifra es igual a otro privado más 1 µs (R5).
  **Acepta:** el **grupo temprano** en verde con la prueba dirigida en `juntia-dev` (`-t` con su nombre) y el **grupo de exportación** en rojo, con la salida pegada; el archivo entero en verde lo pone T036, y su evidencia en el job `db-integration` del CI del borrador la recoge T042. Los archivos se comparan enteros.
  **Cumple:** FR-022, FR-043a, FR-047b, FR-080–FR-083, FR-112; US1.4 (servidor); SC-004; ADR-021 `[V]` 4; R5, R15.
- [x] T033 (PR A · agente) **`tests/integration/distribution-races.test.ts`, completo**, con `tests/integration/support/distribution-wrappers.ts`: la **pantalla con una escritura intercalada** con el envoltorio derivado de `pg_get_functiondef` en el ancla `-- @test-seam: between-components` (falla si el ancla falta o se repite, N-3), y el control con componentes separados; el **historial paginado** (tres casos de ADR-021 §8 y la confirmación tardía entre páginas); un **cambio de cifra que no sube la versión** (R7: `newest` detecta lo nuevo sin la versión, y la página siguiente con el cursor viejo no repite ni pierde nada); un `40P01` forzado con `locked-race.ts` reintentado por T028 con **una sola operación escrita**.
  **Acepta:** verde en el job `db-integration` del CI del borrador (la evidencia; la dirigida en `juntia-dev` no lo es). **El `40P01` forzado** puede no reproducirse en `juntia-dev` por la latencia, como admite `docs/TESTING.md` para el `40P01` real de `money.test.ts`: en `juntia-dev` ese caso se salta con el mismo mecanismo y sale por nombre en el resumen; **cuenta como evidencia solo su verde en `db-integration`**, con el nombre del caso en el log del job y la afirmación de que hubo exactamente un `40P01`, un reintento con la misma clave y una sola operación escrita. Si en CI tampoco se reproduce de forma fiable, se para y se plantea al gestor (no se marca como hecho). Los envoltorios solo existen en la base de pruebas (ninguna migración los crea; `rg -n "test-seam" supabase/migrations` da una sola línea).
  **Cumple:** ADR-021 `[V]` 5 y `[V]` 10; R7; N-3, N-6.
- [x] T034 (PR A · agente) **`tests/integration/distribution-cycle.test.ts`** con `tests/integration/support/distribution-cycle-clock.ts`: DS-10 completo (pasos 1 a 7) en **una transacción que siempre se deshace**, con `distribution_today()` sustituido por el día simulado `D` dentro de ella, las escrituras por los núcleos con `p_today = D` (invocación de R6, punto 7) y las lecturas como `authenticated`; una **segunda conexión** lee `pg_get_functiondef` de `distribution_today` durante la prueba y obtiene la expresión canónica; Σ y sin solapes después de cada corrección.
  **Acepta:** verde en `integration-locks` (T029); `npx vitest list --project integration-locks` lo incluye y `npx vitest list --project integration` no (salida pegada, o `--filesOnly` si la versión lo admite); prueba estática de que `distribution-cycle-clock.ts` no contiene `commit` (búsqueda en el mismo archivo de prueba); al terminar, `17c` sigue en verde (la definición confirmada no cambió).
  **Cumple:** FR-013, FR-054, FR-056, FR-111, FR-114; SC-009; ADR-021 `[V]` 7 y `[V]` 9; R6 punto 8; F173-4.

---

## Phase 8: PR A · exportación

- [x] T035 (PR A · agente) **Pruebas en rojo**: `tests/integration/distribution-export.test.ts` (nuevo): las tres claves JSON al final y los seis `record_type` CSV de R15, el vocabulario de `choice` sin ningún literal de `op` en ninguna parte del archivo (M-5), el primer mes de `by_month` solo con datos que quien exporta ya ve (M-4), `revision_ref` y `revision_effect` en las operaciones de dos revisiones, el orden total (dos metas con el mismo nombre → dos exportaciones idénticas), sin UUID, `seq`, `part`, `op`, `version`, claves ni cursores; y `tests/integration/export.test.ts` ampliado **solo** para afirmar que lo que ya se exporta no cambia. **Para que la igualdad del grupo de exportación de T032 no sea trivial** (F174-3): con DS-6 sembrado, T035 afirma que las tres claves JSON nuevas existen y no están vacías y que cada uno de los seis `record_type` nuevos aparece al menos una vez en el CSV, para Ana y para Bruno. **`planning-export.test.ts` no se toca** (007-T019; M-2).
  **Acepta:** rojo antes de T036; `git diff --name-only` no lista `planning-export.test.ts`.
  **Cumple:** FR-083, FR-090; R15; M-2, M-4, M-5.
- [x] T036 (PR A · agente) **`src/lib/db/export.ts`**: añade las colecciones leyendo **solo** por `distribution_screen` y `distribution_history`.
  **Acepta:** T035 y el **grupo de exportación** de T032 (byte a byte) pasan de rojo a verde con esta tarea, con la salida dirigida pegada.
  **Cumple:** FR-090; ADR-021 §7.2.

---

## Phase 9: PR A · borrado de cuenta

- [x] T037 (PR A · agente) **`tests/integration/account-deletion.test.ts` ampliado, en rojo**: persona con Yo; pareja completa con Nosotros y las dos Yo; un cierre negativo por cada caso de la fila `closure.sql` de [contracts/inventory.md](contracts/inventory.md) §2; fase 3 sin restos por personas, raíces, revisiones, metas y grupos.
  **Acepta:** rojo antes de T038.
  **Cumple:** FR-091; ADR-021 `[V]` 6 (borrado).
- [x] T038 (PR A · agente) **`scripts/account-deletion/`** (`scope.sql`, `closure.sql`, `delete-account.sql`, `del_counts`, `del_ids`, la consulta de restos y la fase 3 de `run.mjs`) y **`specs/005-gate-mvp-1/contracts/account-deletion.md`**, con la tabla de inventory §2. **Ningún trigger nuevo se suspende**: los de solo inserción y de la raíz exceptúan al dueño de la tabla.
  **Acepta:** T037 en verde; `rg -n "disable trigger" scripts/account-deletion` no muestra ningún trigger de la distribución; F87-1 se mantiene (la auditoría de Yo por `visible_to_user_id`).
  **Cumple:** FR-091; ADR-021 §7.3 y `[V]` 6; inventory §2.

---

## Phase 10: PR A · copia y restauración

- [x] T039 (PR A · agente) **Pruebas en rojo**: `tests/restore-data.test.ts` (orden de las cinco tablas, composición con los dos módulos, `distribution` al final de los inicios y al principio de los finales); `supabase/tests/12_restore_schema.test.sql` ampliado (indicador, excepción solo del dueño, `authenticated` no la usa ni con el indicador encendido, los cuatro controles negativos de ADR-021 §7.4); `tests/integration/restore-distribution.test.ts` (nuevo, en `integration-locks`: carga real con `rollback`, bloqueos DDL conjuntos con `NOWAIT`, como `restore-planning`).
  **Acepta:** rojo antes de T040; `npx vitest list --project integration-locks` incluye `restore-distribution.test.ts` y `npx vitest list --project integration` no (salida pegada).
  **Cumple:** FR-092; ADR-021 §7.4; R11.
- [x] T040 (PR A · agente) **Restauración**: `scripts/order-restore-data.mjs`; `supabase/restore/distribution-load-start.sql` y `distribution-load-end.sql` (en el orden de R11); `check-invariants.sql` (indicador apagado, `written_month = month_bogota(recorded_at)` sin excepciones, monotonía estricta por raíz y los invariantes de §7.4); `distribution-equivalence.sql` (solo del ensayo); `scripts/restore-drill.sh` (siembra con Recurrentes y distribución, equivalencia funcional, N12); `tests/support/corrupt-restore-distribution.mjs` (una copia alterada por invariante nuevo). En `docs/TESTING.md`, la sección «Distribución (008) · ampliación» del protocolo, **citando F-2** («Sí, ya lo autoriza (Recomendado)», Alejandro, 10 de diciembre de 2026), sin pedir otro literal.
  **Acepta:** T039 en verde; `restore-drill` en verde en el CI del borrador con N12; los dos caminos usan el mismo SQL ordenado. **Cualquier desviación de ADR-021 §7.4** (otro trigger, otra excepción, suspender algo, otro orden) **se para** y vuelve a los fundadores.
  **Cumple:** FR-092; ADR-021 §7.4 y `[V]` 6 (restauración); R11; F-2; inventory §4.

---

## Phase 11: PR A · documentos, validación, gate y producción

- [x] T041 [P] (PR A · agente) **Documentos del PR A**: la nota fechada de inventario en `docs/adr/ADR-013-*.md` con la tabla y las funciones `security definer` de [contracts/inventory.md](contracts/inventory.md) §1; los identificadores del esquema y del dominio en `docs/GLOSSARY.md` (R3); `docs/TESTING.md` ya lo tocó T040.
  **Acepta:** ninguna decisión nueva, comprobable así: `git diff main…HEAD -- docs/adr` solo toca el archivo de ADR-013 y solo **añade** la nota fechada (ninguna línea quitada ni cambiada; ningún ADR nuevo); `git diff main…HEAD -- docs/JUNTIA_MASTER.md` vacío (§15 y la decisión 34 no se tocan en el PR A); el diff de `docs/GLOSSARY.md` solo añade filas (ningún término existente cambia). Las tres salidas, pegadas en el PR.
  **Cumple:** ADR-013; R3; inventory §1.
- [x] T042 (PR A · agente) **Validación del alcance**: `git diff --stat main…HEAD` comparado con la fila A de plan.md, «Qué toca cada PR»; ningún archivo de `src/app/`, `src/features/` ni copy de interfaz; ninguna función existente redefinida (`rg -n "create or replace function" supabase/migrations/<ts>_distribution_*.sql` solo nombra funciones nuevas); nada implementa la salida de la pareja (FR-093); **FR-055**: la regla de versiones de presupuestos de la 22.7 no cambia (`git diff --name-only main…HEAD` no lista ninguna migración existente ni ningún archivo de presupuestos de `src/lib/db/` o `src/domain/`, y SC-003 de T031 incluye presupuestos); ninguna cifra real, secreto, IP LAN ni ruta personal (`rg` de los patrones habituales, también sobre `specs/008-presupuesto-integral/evidence/f1/`); el resultado de los selectores sobre el propio diff; la **evidencia completa** de T030 a T036 en el job `db-integration` del CI del borrador sobre el mismo HEAD (T032 entero, con los dos grupos, y T035 en verde; F174-3); y, con los dos archivos ya creados, `npx vitest list --project integration-locks` incluye `distribution-cycle.test.ts` y `restore-distribution.test.ts`, y `npx vitest list --project integration` no incluye ninguno de los dos (T029).
  **Acepta:** la salida de cada comprobación en el PR, con ADR-021 `[V]` 1, 2, 3, 4, 5, 6, 7, 9 y 10 enlazados a su prueba y `[V]` 8 a T019–T022 y a `evidence/f1/` (*nivel C desde la 34.27.1: se enlaza como evidencia conservada, no superada*).
  **Cumple:** plan, «Qué toca cada PR»; FR-055; FR-093; regla 13.
- [x] T043 (gestor) **Pre-revisión, candidato y GPT**: pre-revisión adversarial por flujo completo; con el candidato final, el gestor marca el PR **listo** (corre `gate-completo`, P3) y lleva el brief a GPT; las correcciones de cada ronda en un solo push.
  **Acepta:** GO de GPT sobre el último HEAD y `gate-completo` en verde sobre ese HEAD.
  **Cumple:** regla 3; `AGENTS.md` 15a.
- [x] T044 (gestor, con el «sí» de Alejandro antes de cada paso de escritura) **Migraciones en producción y merge** (plan, paso 5; quickstart §3): consulta de solo lectura de datos reales; copia si los hay (32.4); las dos migraciones; verificación; `supabase migration list` pegado; merge del PR A **por los fundadores**; `closure.sql` en solo lectura (`begin`/`rollback`) en producción, sin paradas. La **guardia operativa** del borrado sigue activa durante todo el paso (inventory §2), y 007-T050 sigue abierta.
  **Acepta:** cada salida pegada en el PR antes del merge (las de `closure.sql`, después); ningún paso de escritura sin el «sí» literal de Alejandro.
  **Cumple:** FR-091, FR-092; regla 6; 32.4.

---

## Phase 12: PR B · base de la ruta (apilado sobre A)

- [x] T045 (PR B · agente) **La ruta en `tests/a11y/route-registry.ts`** con `routeArea: "presupuestos"` y los estados de R16 (Yo vacío; Yo con distribución con negativo, «Pagado con meta» y asignado de más; Yo sin base; Yo desactualizada; mes futuro con ajuste; Nosotros vacío con cifras; Nosotros con «Sin asignar» parcial; Nosotros sin cifras declaradas). Su caso del selector ya lo escribió T002 en el PR A.
  **Acepta:** `npm run test -- tests/a11y-select.test.ts` en verde **sin cambiar ese archivo** (`git diff --name-only` no lo lista); la ruta selecciona el área de presupuestos.
  **Cumple:** SC-008; R16; M-8 (parte de la ruta).
- [x] T046 (PR B · agente) **Server Actions** `src/features/distribution/actions.ts` con su prueba: una clave de idempotencia nueva por intento de la persona y **la misma al reintentar**; `version`, `p_seen_month` y, al revisar la vigente, `p_review_month`; **`effective_revision_id` no viaja** a ninguna escritura (F173-3); invalidación con `ok` y con `completed` (ADR-020 G1 y G2); el error de guardado conserva lo escrito.
  **Acepta:** prueba en verde; ningún cálculo financiero en el cliente (F173-6).
  **Cumple:** FR-004, FR-062; ADR-021 §6.7; R12; F173-3, F173-6.
- [x] T047 (PR B · agente) **Esqueleto de la ruta** `src/app/(app)/plan/distribucion/` con `?mes=AAAA-MM` (sin parámetro, el mes en curso; un mes fuera del horizonte o anterior al primero muestra su estado sin crear nada), el esqueleto que deja **CLS = 0** en la carga, el estado de error de carga sin ceros ni distribución vacía, y `<html data-context>`, el selector y el contenido de acuerdo; las claves de copy en `src/lib/copy/es.ts`.
  **Acepta:** prueba de componentes de los estados de carga y error; ningún texto inline (CONVENTIONS B.1).
  **Cumple:** FR-002, FR-004, FR-005; SC-008; ui.md, «Ruta y navegación».

---

## Phase 13: User Story 1 - Crear mi distribución del mes en Yo (Priority: P1) 🎯 MVP · PR B

**Goal**: crear la distribución de Yo con base y destinos, y leer «Sin asignar» con su nota fija.
**Independent Test**: spec, US1.

- [x] T048 [P] [US1] (PR B · agente) **Pruebas de componentes en rojo**: vacío con un único llamado, sin ceros ni barras (FR-003); crear siempre como vigente desde el mes en curso (34.17); «Sin asignar» con la nota de D-9; asignado de más en tono neutro con el botón activo (D-10); sin base, sin «Sin asignar» y con el motivo; enlace a Presupuestos sin sumarlos (FR-033); nada precargado de Recurrentes ni de aportes programados (FR-011); la edición ofrece **solo** la lista cerrada de FR-030 (día a día, compromisos, provisiones, metas, «Lo de Nosotros» solo en Yo y «Otro» con nombre propio), sin ningún destino libre más; «Otro» de 1 a 40 caracteres (R4); edición a 390 en `/plan/distribucion/editar` y en línea a 1440 con la misma acción (D-13); estados guardando (`role="status"`, `aria-busy`, motivo en AA), error (`role="alert"`, conserva lo escrito, reintenta con la misma clave) y resultado.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T049, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T049 los pone en verde.
  **Cumple:** FR-001, FR-003, FR-004, FR-010, FR-011, FR-016, FR-030, FR-033, FR-070; US1.1–US1.3, US1.5; D-3, D-9, D-10, D-13, D-22; R17 (nota 4b).
- [x] T049 [US1] (PR B · agente) **Vista y edición de Yo** en `src/features/distribution/`: base con fecha, «Sin asignar», destinos, hoja de edición; iconos de D-19 por `AppIcon`.
  **Acepta:** T048 en verde.
  **Cumple:** FR-001, FR-003, FR-010, FR-101; D-3, D-13, D-19, D-22.
- [x] T050 [US1] (PR B · agente) **Entrada desde Plan** (D-2): tarjeta propia arriba de los límites y de Recurrentes, una frase de estado sin cifra, sin «$0» sin distribución, sin badge en Plan; **Inicio no cambia** (FR-002; P-11). Prueba de componentes primero. **US1.4**: con Ana con una distribución, la entrada de Plan de Bruno, en Yo y en Nosotros, sale solo de su propia lectura (`distribution_screen` como Bruno): ni la base de Ana, ni sus destinos, ni su «Sin asignar», ni una frase de estado que cambie porque Ana tenga o no distribución.
  **Acepta:** prueba en verde, con el caso de US1.4 (Bruno con y sin distribución de Ana da el mismo render, comparado entero); ningún archivo de Inicio en el diff; en Nosotros nunca sale «Base por revisar» (R18). **`[V]` 3 en pantallas** (plan, «Verificación pendiente»: «PR A (y B en pantallas)»): `git diff --name-only` del PR B no lista ningún archivo de las pantallas de Inicio, Actividad, Balance, presupuestos, Análisis ni Metas (sus carpetas de `src/app/(app)/` y `src/features/`) salvo la entrada de Plan; y el comparador de SC-003 de T031 (el de 007-T014), **sin cambios**, corre dirigido en `juntia-dev` sobre el HEAD del PR B, con y sin una distribución, con 0 diferencias en las lecturas que alimentan Inicio y las demás pantallas (salida pegada en el PR; evidencia local, porque el PR B no activa `db-integration`).
  **Cumple:** FR-002, FR-071; US1.4; D-1, D-2; DEC-G04; ADR-021 `[V]` 3 (pantallas).

**Checkpoint**: US1 se puede probar sola en Yo.

---

## Phase 14: User Story 2 - Ver lo asignado frente a lo ejecutado (Priority: P1) · PR B

- [x] T051 [P] [US2] (PR B · agente) **Pruebas de componentes en rojo**: asignado y ejecutado en dos columnas con barra solo con asignación (`role="img"` con sus cifras; D-4); asignado de más con barra rayada y «Ejecutado: $X por encima de lo asignado», sin rojo (D-5); negativo con «−», ícono y línea explicativa, «menos … pesos» en el `aria-label` (D-6); «Pagado con meta · $X» **bajo su destino y en ningún otro sitio**, sin total (D-7); «Otro» con «No ejecuta» (FR-036); enlace a Recurrentes sin recuento (FR-044; R18); las notas fijas en «Cómo se lee esta vista» (D-21: «Otro» no ejecuta, el reembolso como ingreso no se descuenta, la cuota se cuenta completa, lo por confirmar está en Recurrentes); mes futuro solo con lo asignado (FR-056). **El cliente no recalcula** lo ejecutado ni «Pagado con meta»: los muestra desde `destinations`.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T052, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T052 los pone en verde.
  **Cumple:** FR-032a, FR-035, FR-036, FR-041, FR-042, FR-044, FR-056, FR-070, FR-071; US2.1–US2.8; D-4–D-7, D-21; F173-6.
- [x] T052 [US2] (PR B · agente) **Destinos con lo ejecutado.**
  **Acepta:** T051 en verde.
  **Cumple:** como T051.

---

## Phase 15: User Story 3 - Declarar lo común y ver Nosotros (Priority: P1) · PR B

- [x] T053 [P] [US3] (PR B · agente) **Pruebas de componentes en rojo**: «Lo de Nosotros» en Yo solo con pareja activa (34.19); tarjeta «Intención» con la cifra propia en segunda persona y la del otro en tercera, **sin total** (D-15; US3.1); «No indicó nada» frente a «indicó $0» (C-3); «Sin asignar · parcial» nombrando a quien no indicó, y sin «Sin asignar» ni $0 si nadie declaró (FR-025; D-15); asignado de más en Nosotros (D-10); vacío de Nosotros con las cifras por persona (34.21); la cifra del otro **solo lectura** con «Solo … la cambia, desde su Yo» (FR-027); ninguna marca de desactualizada en Nosotros.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T054, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T054 los pone en verde.
  **Cumple:** FR-020–FR-025, FR-027, FR-082; US3.1–US3.4; D-10, D-15; 34.19, 34.21.
- [x] T054 [US3] (PR B · agente) **Vista de Nosotros.**
  **Acepta:** T053 en verde.
  **Cumple:** como T053.

---

## Phase 16: User Story 4 - Mes siguiente y base desactualizada (Priority: P2) · PR B

- [x] T055 [P] [US4] (PR B · agente) **Pruebas en rojo**: la marca de desactualizada con `today` de la pantalla (nunca el reloj del navegador); la tarjeta de D-18 con «Sigue igual» (la revisión de R12, que envía el mes de la pantalla como `p_review_month`) y «Cambiar base»; ajuste que hereda la base y su fecha (FR-052a); ninguna comparación con ingresos (FR-015).
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T056, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T056 los pone en verde.
  **Cumple:** FR-012, FR-013, FR-014, FR-052a; US4.1–US4.3; D-18; 34.22; R12.
- [x] T056 [US4] (PR B · agente) **Base desactualizada y su revisión.**
  **Acepta:** T055 en verde.
  **Cumple:** como T055.

---

## Phase 17: User Story 5 - Provisiones y metas (Priority: P2) · PR B

- [x] T057 [P] [US5] (PR B · agente) **Pruebas en rojo**: selector «Meta | Provisión» por meta, «Provisión» desactivada en las metas sin fecha con el motivo (D-8); **D-A**: la marca guardada sobre una meta que perdió la fecha se conserva, la meta sigue en «Provisiones» con «Esta meta ya no tiene fecha» en texto, y en la edición pasa a «Meta» pero no vuelve a «Provisión»; metas archivadas o logradas con «Ya no está activa…» y no elegibles para asignaciones nuevas (D-20; 34.18); en Yo solo metas privadas y en Nosotros solo compartidas (FR-031); la ayuda dice que la meta no cambia en Metas.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T058, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T058 los pone en verde.
  **Cumple:** FR-026, FR-031, FR-032; US5.1–US5.4; D-8, D-20; D-A; 34.18.
- [x] T058 [US5] (PR B · agente) **Provisiones y metas en la vista y la edición.**
  **Acepta:** T057 en verde.
  **Cumple:** como T057.

---

## Phase 18: User Story 6 - Planear meses futuros (Priority: P2) · PR B

- [x] T059 [P] [US6] (PR B · agente) **Pruebas en rojo**: flechas de mes y la insignia de D-11 («En curso · vigente», «Rige la vigente», «Ajuste de …», «Con base propia», «Pasado · solo lectura»); la flecha siguiente deshabilitada en el último mes del horizonte con su motivo (US6.5); mes futuro siempre como ajuste y mes en curso con el diálogo de D-12 («Solo este mes» / «Desde este mes», con «… ya tenía un ajuste: se reemplaza»); «Quitar ajuste» en un mes futuro con ajuste (34.15); mes pasado de solo lectura; a 1440, la lista lateral de meses.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T060, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T060 los pone en verde.
  **Cumple:** FR-050–FR-056, FR-053a; US6.1–US6.5; D-11, D-12; 34.14, 34.15, 34.23.
- [x] T060 [US6] (PR B · agente) **Navegación de meses, ajustes y diálogo.**
  **Acepta:** T059 en verde.
  **Cumple:** como T059.

---

## Phase 19: User Story 7 - Editar Nosotros a la vez, con historial (Priority: P2) · PR B

- [x] T061 [P] [US7] (PR B · agente) **Pruebas en rojo**: conflicto `JT601` con lo cambiado y las tres acciones de D-16 (**«Aplicar lo mío sobre la versión N» en el cliente**: toma la versión nueva, aplica solo los campos cambiados respecto de la vista, envía la carga completa con la versión nueva y una clave nueva; «Revisar los cambios de …»; «Descartar lo mío» sin escribir); conflicto repetido vuelve a avisar; `JT602` vuelve a leer y lo dice; historial detrás de «Ver historial» (hoja a 390, panel a 1440 que no tapa los destinos; D-17) con autor, fecha y versión, una entrada por operación, los cambios de cifra por tramos **sin versión** en Nosotros (34.20), y «hay algo nuevo» con `newest`; el foco vuelve al disparador al cerrar y va al mensaje en el conflicto.
  **Acepta:** `npm run test -- --project components src/features/distribution` en **rojo** antes de T062, con la salida pegada en el PR; cada caso copia como comentario el criterio literal que cubre (FR, escenario de la US, D-n o decisión) con su referencia (regla 1); T062 los pone en verde.
  **Cumple:** FR-060, FR-061, FR-083; SC-005 (interfaz); US7.1–US7.4; D-16, D-17; 34.20; R7, R18.
- [ ] T062 [US7] (PR B · agente) **Conflicto e historial**, y la **medición de INP < 200 ms al guardar** en Yo y en Nosotros (evidencia local exigida, con el HEAD).
  **Acepta:** T061 en verde; INP medido y pegado en el PR.
  **Cumple:** como T061; maestro §15.7.

---

## Phase 20: User Story 8 y transversal · PR B

- [x] T063 [P] (PR B · agente) **Copy prohibido en rojo, después verde** (`src/features/distribution/copy.test.tsx` o equivalente): sobre los textos y los `aria-label` renderizados en Yo y en Nosotros, 0 «te alcanza», «puedes pagarlo», «tienes disponible», «dinero disponible», «excedente», «Total gastado», y «aportaste», «recibió» o «ingreso» aplicadas a la cifra de lo común (la nota fija de «Sin asignar» no cuenta); **FR-015**: ni «ingreso previsto», «ingreso real», «previsto vs. real», «te faltó/sobró» referidos al ingreso, ni la base junto a ingresos anotados; **FR-046 y FR-082**: ningún total que sume las dos vistas ni «total del hogar», y cambiar de vista no acumula importes.
  **Acepta:** verde con todos los estados de las Fases 13 a 19.
  **Cumple:** FR-015, FR-024, FR-046, FR-070–FR-072, FR-082; SC-006; DEC-R17, DEC-G04.
- [x] T064 (PR B · agente) **Accesibilidad**: `tests/a11y/distribution.a11y.ts` (nuevo) con los estados interactivos de R16 (edición, diálogo, guardando, conflicto, error de guardado, historial abierto, «Quitar ajuste»), la **geometría de R17** (flechas ≥ 44 × 44 con nombre que incluye el mes de destino; chips con semántica nativa y ≥ 44 × 44; «Volver a Plan» como `link` de ≥ 44 px de alto) a 390 y 1440, `color-contrast` en el estado guardando sin la exención de los controles inactivos para el texto explicativo (nota 4), y el foco de teclado (orden lógico, foco visible, vuelta al disparador al cerrar hoja, diálogo e historial; al mensaje en el conflicto). Con `$env:A11Y_ROUTE_AREAS='presupuestos'`, `npm run e2e:dev -- tests/a11y/routes.a11y.ts tests/a11y/distribution.a11y.ts`.
  **Acepta:** 0 violaciones graves o críticas en claro y en oscuro; geometría ≥ 44; las cifras de axe **de la implementación** van al PR (no se heredan las de los comps, R19.1).
  **Cumple:** FR-100; SC-008; R16, R17 (notas 1–4, 4b y 7a).
- [ ] T065 (PR B · agente) **Un caso E2E** en `tests/e2e/budgets.e2e.ts` (R16): Ana a 390 crea la distribución con base, día a día, una meta y «Lo de Nosotros»; lee «Sin asignar» con su nota; ve lo ejecutado de un gasto sembrado en el día a día; edita el mes en curso con «Solo este mes»; abre el historial. Más la ruta en el arnés de `scripts/cls-frames` y `tests/evidence/release-cls.capture.ts`, con su esqueleto.
  **Acepta:** `npm run e2e:dev -- tests/e2e/budgets.e2e.ts` en verde; el job `e2e` del gate ≤ 600 s (si no, parada); **CLS = 0** en la carga; ninguna spec E2E nueva (siguen 6 de 6).
  **Cumple:** FR-113; SC-008; R16.
- [x] T066 (PR B · agente, y los fundadores en la comparación) **Capturas y contraste con la referencia inmutable**: primero, `cd specs/008-presupuesto-integral/comps && sha256sum *.png` igual a la tabla de [comps/README.md](comps/README.md) (si no, parada); después, 08·1 a 08·12 a 390 y 1440, en claro y en oscuro, con el HEAD del PR, comparadas sección por sección con esas capturas, nunca con el artifact vivo (R19.2). Sin scroll horizontal de 360 a 1440; texto al 200 % sin cortar importes; «Otro» con 40 caracteres anchos («W» y «M») a 390 y al 200 % en la fila, la edición y el historial, partido en líneas y no truncado (R4). Las diferencias con los comps que manda la spec, ADR-021 o la decisión 34 se anotan en el PR.
  **Acepta:** las capturas en PNG en `specs/008-presupuesto-integral/evidence/captures/` (en el repo, dentro del PR B; nunca solo en la carpeta de notas del gestor), con la tabla de comparación en `evidence/captures/README.md`; el visto bueno de los fundadores a las capturas.
  **Cumple:** FR-100, FR-101; US8.1–US8.4; SC-008; R4, R19.2; plan, «Verificaciones humanas».
- [x] T067 (PR B · agente) **Las `[V]` de los comps** (R18), cada una con su salida o llevada a los fundadores, sin darlas por hechas: las frases de estado de la entrada de Plan (D-2: texto exacto y cuándo sale cada una; en Nosotros nunca «Base por revisar»); «Por confirmar» en Nosotros sin recuento, comprobado contra Recurrentes real (ADR-016 §11) sin contar nada privado de quien mira; los fondos por persona del ejemplo de «Pagado con meta» (D-7); los iconos de D-19 contra la lista de categorías y el badge CON META (y los nombres de Phosphor en la versión instalada); el historial de Yo con una entrada por operación; los meses y cifras de ejemplo (sin efecto en la implementación).
  **Acepta:** una tabla en el PR con cada `[V]`, su comprobación y su resultado.
  **Cumple:** design-comps, nota 6; R18; D-2, D-7, D-19.
- [x] T068 [P] (PR B · agente) **Documentos del PR B**: en `docs/TESTING.md` §4, la tabla «Tope de specs E2E» con las seis specs y sin «una sexta plaza libre» (errata del Plan); en `docs/GLOSSARY.md`, la ruta `/plan/distribucion`.
  **Acepta:** el diff solo cambia esas filas.
  **Cumple:** FR-113; R3; plan, «Erratas».
- [x] T069 (PR B · agente) **Validación del alcance**: `git diff --stat` frente a la fila B de plan.md, «Qué toca cada PR» (que incluye `specs/008-presupuesto-integral/evidence/captures/`, T066); ninguna migración, prueba SQL, `src/lib/db/`, exportación ni restauración; los scripts de CI sin cambios salvo `route-registry.ts`.
  **Acepta:** la salida en el PR.
  **Cumple:** regla 13.
- [x] T070 (gestor y fundadores) **Pre-revisión, candidato, GPT y merge**: como T043; sin migraciones; el merge lo hacen los fundadores.
  **Acepta:** GO y `gate-completo` en verde sobre el último HEAD; T066 con el visto bueno de los fundadores.
  **Cumple:** regla 3.

---

## Phase 21: Cierre

- [x] T071 (fundadores) **SC-001 y SC-007**: los dos fundadores recorren US1 a US7 con escenarios ficticios a 390 y 1440, sin ayuda; Ana (o quien lo haga) crea la primera distribución con base y al menos cuatro destinos en menos de 3 minutos a 390; los dos explican «Sin asignar», por qué un gasto pagado con meta se ejecuta solo por la parte no financiada con sus propias metas, y **por qué lo ejecutado de un destino puede ser negativo** (SC-007; D-6). **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en la verificación con agentes del #200, el 15 dic 2026; **no verificada por los fundadores**. Salvedad: el tiempo de SC-001, sin medir, para el feedback del uso real ([evidence.md](evidence.md) §6).
  **Acepta:** resultado y tiempos anotados por el gestor en `evidence.md`.
  **Cumple:** SC-001, SC-007; ADR-021 `[V]` 11.
- [x] T072 (un fundador) **VoiceOver en iPhone con Safari** sobre US1, US3 y US7 (design-comps, nota 7; R17, nota 7b). **Sustituida (decisión 48), por decisión de los fundadores; no es una verificación humana ejecutada** (aceptación de GPT sobre el #200). Se apoya en un sustituto con agentes (axe, árbol de accesibilidad, teclado y un agente «lector de pantalla»), el 15 dic 2026. Salvedad: VoiceOver real en iPhone, sin verificar ([evidence.md](evidence.md) §6).
  **Acepta:** lo recorrido y lo encontrado, anotado en `evidence.md`.
  **Cumple:** FR-100; R17.
- [x] T073 (cierre · gestor) **PR de cierre documental**: `specs/008-presupuesto-integral/evidence.md` con cada `[V]` de ADR-021 (1 a 11) y de los comps con su salida real y su HEAD; la medición de F-1 con las dos corridas si las hubo; lo que no entró con su PR; en el maestro, §15.1 y la decisión 34 con la aceptación. **Datos reales: no se habilitan** con esta spec (32.1); la revalidación con un ciclo mensual real queda en el nivel B (32.3).
  **Acepta:** ninguna `[V]` marcada sin salida; el PR solo toca `evidence.md` y el maestro.
  **Cumple:** ADR-021 «Verificación pendiente»; plan, «Qué toca cada PR».
- [x] T074 (fundadores) **Aceptación** de la 008, con o sin salvedades, y merge del PR de cierre.
  **Acepta:** el literal de los fundadores registrado en el maestro.
  **Cumple:** ADR-012 §3.1.

---

## Dependencies & Execution Order

### Orden efectivo (el que manda)

| Paso | Tareas | Bloquea a |
| --- | --- | --- |
| 0 | Merge de este PR de Tasks | todo |
| 1 | T001–T004 (selectores; lectura de `[V]` 5) | las migraciones |
| 2 | T005–T010 (pgTAP en rojo), en paralelo con T015–T016 | T011 |
| 3 | T011 → T012 → T013 → T014 (base mínima) | la Fase 4 |
| 4 | T017 → T018 → T019 (→ T020 si inconclusa); T021; **T022 checkpoint F-1** — *F-1 en el nivel C desde la 34.27: ya no bloquea; T021 sí, antes de marcar ready* | **todo lo demás del PR A** (*hasta la 34.27*) |
| 5 | T023 → T024 → T025 | T030–T034 |
| 6 | T026 → T027 → T028 | T030, T033 |
| 7 | T029, T030–T034 | T042 |
| 8 | T035 → T036; T037 → T038; T039 → T040 | T042 |
| 9 | T041, T042 → T043 → T044 (migraciones en producción, después merge) | **T043** (GO de A): el inicio del PR B; **T044**: el merge del PR B |
| 10 | T045–T047, después US1 → US2 → US3 (P1) → US4 → US5 → US6 → US7 (P2) | T063–T069 |
| 11 | T063–T069 → T070 (merge del PR B) | el cierre |
| 12 | T071, T072 → T073 → T074 | — |

### Dependencias que no se deducen solas del orden

- **T014 → Fase 4**: F-1 empieza en cuanto existe la base mínima y **es lo primero** que corre contra la base después de ella.
- **T022 → Fases 5 a 11**: ninguna tarea del PR A posterior empieza sin la nota del checkpoint. Regla de invalidez en T022. *Enmienda (34.27.3): esta dependencia se retira; la parte de F-1 de T022 pasa al nivel C, y T021 sigue antes de marcar el PR A como listo.*
- **T004 → T021**: los llamadores leídos en T004 son casos de T021.
- **T010 ↔ T024**: la tabla de tramos (R8, a–f) es la misma en SQL y en el dominio.
- **T029 → T034, T039**: los archivos de `integration-locks` no corren en `integration`.
- **T043 → inicio del PR B; T044 → merge del PR B** (plan, «Orden de ejecución», pasos 3 y 6): el PR B empieza, apilado sobre A, cuando A tiene el GO (T043); se mergea después del merge de A (T044), y A después de sus migraciones.
- **T066 depende de [comps/](comps/README.md)**: sin hashes iguales, no hay contraste.

### Parallel Opportunities

- T002 y T003 con T001 (archivos distintos).
- T005–T010 entre sí (se escriben en paralelo; corren en serie en `juntia-dev`), y T015–T016 con todas ellas.
- T024 con T026–T027 (dominio y errores), una vez pasada T022 (*desde la 34.27, una vez pasada T014*).
- En el PR B, las pruebas `[P]` de cada historia con la implementación de la historia anterior, si no comparten archivos.
- Nunca dos tareas que usan `juntia-dev` a la vez (P5; candado).

## Implementation Strategy

1. **Primero lo que puede parar el slice**: selectores, `[V]` 5 y F-1. Si F-1 falla, no se ha escrito nada que tirar fuera de las migraciones.
2. **El PR A entero antes de pantallas**: dinero, privacidad, borrado y restauración **con el GO de A (T043) antes de que empiece el PR B**, que se apila sobre A mientras A aplica sus migraciones y se mergea; y **A en producción y mergeado (T044) antes del merge del PR B**.
3. **El PR B por historias**: US1 → US2 → US3 son el MVP de la interfaz; US4 a US7 completan; el transversal cierra SC-006 y SC-008.
4. **Una sesión por PR**, en su worktree; el gestor coordina `juntia-dev`.

## Recuento por PR

| PR | Tareas | Del agente | Del gestor | De los fundadores |
| --- | --- | --- | --- | --- |
| A | T001–T044: **44** (*T017–T020 y la parte de F-1 de T022 en el nivel C desde la 34.27; T021 sigue*) | 41 | 3 (T022, T043, T044) | (merge y «sí» de Alejandro, dentro de T044) |
| B | T045–T070: **26** | 25 | 1 (T070, con los fundadores) | (visto bueno de capturas en T066; merge en T070) |
| Cierre | T071–T074: **4** | — | 1 (T073) | 3 |
| **Total** | **74** | | | |

---

## Anexo A — Auditoría de las tareas de test (ADR-012 §4)

| Criterio | Capa elegida | Tarea | Por qué no más abajo ni más arriba |
| --- | --- | --- | --- |
| Selectores de CI | unidad de scripts | T001–T003, T045 | Son funciones puras sobre rutas |
| Bloqueos de fila (lectura) | lectura de código | T004 | Es un inventario estático; la prueba dinámica es T021 |
| Privilegios, matriz de rol efectivo, `distribution_today` | pgTAP | T005 | Solo el catálogo tiene dueños, `execute` y `create` |
| `check`, triggers, únicos, base por contexto | pgTAP | T006 | Solo la base aplica las restricciones |
| Privacidad con tres cuentas, componentes directos, `p_bounds` | pgTAP | T007 | La RLS y la proyección definer viven en la base; un componente no detecta una fuga |
| Reloj, `JT614`, `distribution_today` canónica | pgTAP | T008 | Funciones puras con instantes fijos; el cruce real no se fija en CI |
| Escrituras, idempotencia, auditoría, forma de la pantalla | pgTAP | T009 | Son funciones SQL; la auditoría no se ve desde la app |
| Historial, tramos, cursor | pgTAP + dominio | T010, T024 | La misma tabla en los dos lados (R8) |
| Rendimiento y privacidad temporal | laboratorio en `juntia-dev` | T015–T020 | Necesita volumen y tiempos finos; el CI no sirve (R10) |
| Estadística de la medición | unidad | T015 | Función pura con datos sintéticos |
| Concurrencia y bloqueos | integración | T021, T033 | Dos conexiones reales; pgTAP corre en una |
| Regla de vigencia, «Sin asignar», desactualización, oráculo | dominio | T024 | Funciones puras con `today` como parámetro |
| Códigos de error | unidad | T026 | Una tabla de traducción |
| Conflicto, idempotencia, `[V]` 1 en SQL, `JT614` real | integración | T030 | Cruza servidor y base con dos dispositivos |
| Equivalencia, Σ, sin solapes, SC-003 | integración | T031 | Necesita `metric_months` y todas las lecturas reales |
| Byte a byte de Bruno | integración | T032 | Lectura y exportación reales con RLS |
| Ciclo mensual | integración (`integration-locks`) | T034 | Una transacción con el día sustituido |
| Exportación | integración | T035 | Lectura real con RLS |
| Borrado | integración | T037 | El procedimiento real |
| Restauración | pgTAP + unidad + integración + ensayo | T039, T040 | El restaurador real y sus dos caminos |
| Interfaz por historias | componentes (RTL) | T046–T062 | Comportamiento sin navegador |
| Copy prohibido | componentes | T063 | Textos y `aria-label` renderizados |
| Accesibilidad, geometría, foco, CLS | a11y con sesión y arnés de CLS | T064, T065 | Necesita navegador |
| Recorrido de punta a punta | E2E (un caso en la spec 5) | T065 | Sin spec nueva (FR-113) |
| INP, capturas, `[V]` visuales | evidencia local | T062, T066, T067 | No es determinista en CI |
| SC-001, SC-007, VoiceOver | humana | T071, T072 | No se puede automatizar |

No hay ningún contract test por endpoint. La duplicación entre capas que hay la piden ADR-021 §4.7 y R8 (regla en el dominio y en SQL).

---

## Anexo B — Trazabilidad

### Requisitos funcionales

| FR | Tareas |
| --- | --- |
| FR-001 | T009, T048, T049, T053 |
| FR-002 | T047, T050, T031 (Inicio sin cambios) |
| FR-003 | T048, T049, T053, T045 |
| FR-004 | T046, T047, T048, T061, T064 |
| FR-005 | T009, T047, T059 |
| FR-010 | T006, T007, T048, T049 |
| FR-011 | T048, T063 |
| FR-012 | T006, T009, T024, T055 |
| FR-013 | T024, T034, T055 |
| FR-014 | T031, T055 |
| FR-015 | T055, T063 |
| FR-016 | T006, T009, T048 |
| FR-020 | T009, T053 |
| FR-021 | T007, T024, T053 |
| FR-022 | T007, T032, T018–T022 (tiempos), T053 |
| FR-023 | T007, T024, T053 |
| FR-024 | T031, T053, T063 |
| FR-025 | T024, T053 |
| FR-026 | T009, T057 |
| FR-027 | T007, T053 |
| FR-030 | T006, T024, T048 |
| FR-031 | T009, T057 |
| FR-032 | T009, T057 |
| FR-032a | T024, T031, T051 |
| FR-033 | T048 |
| FR-034 | T024, T031 |
| FR-035 | T024, T051 |
| FR-036 | T009, T024, T051 |
| FR-040 | T024, T031 |
| FR-041 | T024, T031, T051 |
| FR-042 | T024, T031, T051 |
| FR-043 | T024, T031 |
| FR-043a | T032 |
| FR-044 | T031, T051, T067 |
| FR-045 | T024, T031 |
| FR-046 | T024, T031, T063 |
| FR-047 | T024, T031 |
| FR-047a | T024, T031 |
| FR-047b | T007, T032 |
| FR-048 | T024, T031, T034 |
| FR-049 | T024, T031 |
| FR-050 | T009, T024, T059 |
| FR-051 | T024, T034, T059 |
| FR-052 | T009, T024, T059 |
| FR-052a | T024, T055 |
| FR-053 | T009, T024, T059 |
| FR-053a | T009, T059 |
| FR-054 | T009, T034, T059 |
| FR-055 | T031 (SC-003 incluye presupuestos), T042 |
| FR-056 | T009, T034, T051 |
| FR-060 | T030, T061 |
| FR-061 | T009, T010, T061 |
| FR-062 | T009, T028, T030, T046 |
| FR-070 | T048, T051, T063 |
| FR-071 | T031, T050, T051, T063 |
| FR-072 | T063, T066 |
| FR-080 | T007, T032 |
| FR-081 | T007, T032 |
| FR-082 | T053, T063 |
| FR-083 | T007, T010, T026, T032, T035 |
| FR-090 | T035, T036 |
| FR-091 | T037, T038, T044 |
| FR-092 | T003, T039, T040, T044 |
| FR-093 | Sin tarea de implementación: pendiente de su ADR (ADR-003). T042 comprueba que nada la implementa |
| FR-100 | T064, T066, T072 |
| FR-101 | T049, T066, T067 |
| FR-110 | T024 |
| FR-111 | T030, T034 |
| FR-112 | T007, T032 |
| FR-113 | T001, T065, T068 |
| FR-114 | T034 |

### Criterios de éxito

| SC | Tareas |
| --- | --- |
| SC-001 | T071 |
| SC-002 | T023, T024, T031 |
| SC-003 | T031, T050 (pantallas) |
| SC-004 | T007, T032 |
| SC-005 | T030, T021, T061 |
| SC-006 | T063 |
| SC-007 | T071 |
| SC-008 | T045, T047, T064, T065, T066 |
| SC-009 | T034 |

### `[V]` de ADR-021

| `[V]` | Tareas |
| --- | --- |
| 1 · §3.2 en dominio y SQL | T024, T030 |
| 2 · Σ = `total_destinado_neto` | T031 |
| 3 · SC-003 | T031 (PR A), T050 (PR B, pantallas) |
| 4 · privacidad y byte a byte | T005, T007, T032 |
| 5 · concurrencia e inventario de bloqueos | T004, T021, T033 |
| 6 · borrado y restauración | T037–T040 |
| 7 · el reloj | T005 (`distribution_today`: dueño, `execute`, sin `create`; núcleos sin `execute` para `authenticated`), T008, T034 |
| 8 · rendimiento y privacidad temporal (F-1; *privacidad temporal en el nivel C desde la 34.27.1*) | T015–T018, **T019** (corrida, con `evidence/f1/`), T020–T022; en pantalla, T062 (INP) y T065 (CLS) |
| 9 · FR-114 y SC-009 | T034 |
| 10 · una instantánea e historial paginado | T033 |
| 11 · SC-001 y SC-007 | T071 |

### `[V]` y notas de los comps

| Origen | Tareas |
| --- | --- |
| Nota 1 · flechas de 44 × 44 | T059, T064 |
| Nota 2 · chips con semántica nativa | T064 |
| Nota 3 · «Volver a Plan» | T064 |
| Nota 4 y 4b · contraste y estados de guardado | T048, T064 |
| Nota 5 · defecto heredado de Inicio | Fuera de la 008 (34.6, P-11): sin tarea aquí |
| Nota 6 · `[V]` de la sesión de diseño | T067 |
| Nota 7 · CLS y foco (teclado y lector) | T064, T065, T072 |
| `[V]` de R18 (frases de D-2, «Por confirmar», D-7, D-19, historial de Yo, ejemplos) | T067 |
| Referencia inmutable (R19.2) | este PR ([comps/](comps/README.md)); T066 |

### D-1 a D-22 y D-A

| D | Tareas | D | Tareas |
| --- | --- | --- | --- |
| D-1 | T050 | D-12 | T059 |
| D-2 | T050, T067 | D-13 | T048, T049 |
| D-3 | T048, T049 | D-14 | T066 (composición a 1440) |
| D-4 | T051 | D-15 | T053 |
| D-5 | T051 | D-16 | T061 |
| D-6 | T051 | D-17 | T061 |
| D-7 | T051, T067 | D-18 | T055 |
| D-8 | T009, T057 | D-19 | T049, T067 |
| D-9 | T048 | D-20 | T057 |
| D-10 | T048, T053 | D-21 | T051 |
| D-11 | T059 | D-22 | T048, T049 |
| D-A | T009, T057 | | |

### Precisiones de GPT y del gestor que este archivo resuelve

| Nota | Dónde |
| --- | --- |
| Costo y controles operativos de las 21.200 mediciones (duración, carga sobre `juntia-dev` Nano, cuándo abortar) | Fase 4, «Costo y controles operativos»; T016, T017, T019 |
| Una sola repetición si es «inconclusa», conservando las dos corridas | T020 |
| F-1, primera verificación bloqueante del PR A en cuanto existe su base mínima | T014, Fase 4, T022 |
| `TABLE_LOCKS` | T029 |
| Propiedad y permisos de `distribution_today` | T005, T012 |
| `p_bounds` validado en la proyección | T007, T013 |
| `EXPLAIN` con el rol efectivo (filas descartadas × bucles; plan B sin permisos nuevos; `current_user` de cada plan) | T018 |
| `JT614` (comprobar que no existe en `main` e inventario de errores) | T004 (Fase 1: la comprobación de colisión contra `origin/main`), T008, T026–T028, T030 |
| Financiación con fondos propios sin limitarla a la participación | T024, T031 |
| Referencia inmutable de los comps (R19.2) | [comps/](comps/README.md); T066 |
| F174-1 · *(diferida con la medición en frío, decisión 34.25)* medición en frío por conexión directa, preflight antes de sembrar, sin consultas previas, mismo transporte para todas las parejas; parada ante los fundadores si no hay conexión directa | Fase 4, «Carga sobre `juntia-dev`»; T016, T017 |
| F174-2 · 34.20 en el historial de Nosotros | T009, T010; [contracts/ci.md](contracts/ci.md) |
| F174-3 · la exportación de T032 no se exige antes de T036 | T032, T035, T036, T042 |
| F174-4 · revalidación de un candidato modificado por huella, distinta de la repetición de T020 | T019, T022 |
| Alcance revisado de F-1 (decisión 34.25; veredicto de GPT sobre #175, opción 2): solo en caliente, frío diferido y no ejecutado | Fase 4, «Costo y controles»; T015–T019, T022; research R10 |
| O175-1 · la igualdad estructural no sustituye la ausencia de accesos a datos privados | T018 |
| O175-2 · completitud de los planes internos, avisos truncados y rol efectivo | T018 |
| Falla 1 de T018 (`evidence/f1/falla-1/`) · A1: `active_partner_id()` para la proyección, sin recorrer la tabla de la cifra (veredicto de GPT sobre `bdbf092`) | T005, T007, T011–T013, T014, T017, T018, T022 |
| Falla 1 de T018 · B1: lecturas por ramas `me`/`us`, asignaciones por los índices parciales y `enable_seqscan = off` en las cinco lecturas, con planes acotados acreditados en T018; B2 (relajar O175-1) rechazada | T005, T011–T013, T014, T018, T022 |
| T018 ampliado · filas devueltas por nodo, número y correspondencia de planes internos, bucles y contadores de las cinco tablas; controles positivos en las cuatro tablas vigiladas | T018 |

## Notes

- Las tareas de la 007 se citan con su prefijo (007-T050, 007-T019, 007-T014, 007-T117 a 007-T120) para no confundirlas con las de este archivo.
- Una tarea se marca hecha solo con su criterio de aceptación cumplido y su salida en el PR; ninguna `[V]` se cierra sin salida.
- Errata conciliada en este PR: [contracts/db-api.md](contracts/db-api.md), «Errores», decía que el PR A añade «`JT601` a `JT613`» y «los trece nuevos», con `JT614` ya en su tabla; ahora dice `JT601` a `JT614` y catorce. No cambia ninguna decisión.
- Errata mínima conciliada en este PR (hallazgo N-3 de la pre-revisión del gestor): [plan.md](plan.md), «Qué toca cada PR», filas A y B, añaden la carpeta de evidencias en el repo, `specs/008-presupuesto-integral/evidence/f1/` (A, la medición de F-1) y `specs/008-presupuesto-integral/evidence/captures/` (B, las capturas de T066), para que la evidencia que la CI no produce quede en el PR que la valida y T042 y T069 la comparen con su fila. No cambia ninguna decisión: el Plan ya pedía esas evidencias en el PR; solo fija dónde. El PR de cierre sigue tocando solo `evidence.md` y el maestro, y enlaza esas carpetas.
