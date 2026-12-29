# Evidencia · 005 · Gate privado conjunto «funcional + espectacular» (P0-4)

> **Privacidad (regla 8 de [tasks.md](tasks.md); plan, «PR C · Evidencia y cierre», F85-6).** Al repositorio solo
> entran capturas con datos de prueba (runner o `juntia-dev`) o de producción **anonimizadas** de forma opaca por quien
> las hizo, más recuentos, tiempos, huellas cortas e identificadores de run o de despliegue. Las imágenes y clips
> originales, los nombres identificables y las firmas se quedan con los fundadores, fuera del repositorio. Una captura de
> producción solo entra si el hallazgo no se reproduce con el dataset. **Nunca** clips `.mov` ni `.mp4`; **nunca**
> contraseñas, tokens, correos ni los textos de las aprobaciones.
>
> **Qué es evidencia** (regla 7): lo automatizado, el CI sobre el commit que se fusiona o el candidato, con su número de
> run; lo de laboratorio y lo humano, una salida reproducible aquí. Lo que corre contra `juntia-dev` es iteración, no
> evidencia. Nada se marca «verificado» sin salida.
>
> **Excepción expresa (maestro, decisión 31, segunda precisión del 1 dic 2026; F131-4):** la sesión concentrada de FR-013
> (T098) se hace en `juntia-dev` y **sí es evidencia** de la aceptación técnica, con su protocolo (build de producción del
> candidato, migraciones comprobadas, registros del servidor de la app por bloques). La excepción vale solo para T098.

La crea el PR A (T012); la cierra el PR C (T103). Cada sección dice qué tarea la llena.

## Entrada al gate (FR-001)

Llenan T001, T002 y T003. Desde el 1 dic 2026, T002 es del nivel B (004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24): su fila queda trasladada y FR-001 se cierra con T001 y T003.

| Requisito | Estado | Salida |
| --- | --- | --- |
| T001 · prerrequisitos técnicos | **hecha** (2 dic 2026) | `main` contiene el plan (`f2a390b`, merge del #85) y la partición del CI del #83 (`d9c6721`, 18 nov 2026). El `.env.test` del clon principal tiene 2 referencias a `juntia-dev` y 0 a producción (solo se contaron, sin leer claves). `psql` 17 instalado. Acreditado por uso: el PR A corrió `test:integration:dev` y `e2e:dev` contra `juntia-dev` (sin run de CI: son los comandos locales de «PR A», «Comandos locales»); y, el 2 dic 2026, en V15 (T053): `db:dev:reset` pasó (17:14Z, 10,56 s, 13 migraciones) y `dev:unlock` (18:19Z) dijo «No hay bloqueo de juntia-dev» («Ensayo del borrado de cuenta en `juntia-dev`») |
| T002 · salida interna real de P0-3 (004-T084) | **TRASLADADA (decisión 31) — uso real (nivel B)** (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31) | La parte técnica, cubierta en A por la corrida del #104 y la sesión de FR-013 |
| T003 · PR documental de cierre de P0-3 (004-T085) | **hecha** (2 dic 2026) | PR #89 (merge `0ce6319`): filas 1–22, con la nota de ADR-007 y ADR-013 sobre `allocations_check_sum` (fila 19) y la enmienda de la 19.2 del maestro. Este PR registra 004-T084 en la evidencia de la 004 como «TRASLADADA (decisión 31) — uso real (nivel B)» («Sí, al nivel B», 1 dic 2026) |

## Paso 0b · Mediciones en producción

Llenan T004–T011 (interpretación I9: entran en el siguiente PR del slice que la toque y, como muy tarde, en el C).

| Medición | Quién | Fecha | Dispositivo | Resultado |
| --- | --- | --- | --- | --- |

## Paso 5 y comprobaciones técnicas del nivel A (T078, T078a, T080, T099, T092 parte A)

Resultados del gestor del 2 dic 2026, desde su nota, sin rutas locales. Todo en solo lectura, sin escrituras en
producción.

| Tarea | Resultado | Salida |
| --- | --- | --- |
| **T076** · etiqueta y despliegue (FR-022) | **PASS** | `mvp-1-2026-11-29` es una etiqueta **anotada** (`git cat-file -t` → `tag`) sobre `2a99a3e`. El HEAD de `main`, `3535a3d` (el merge del #131), tiene como autor la cuenta de la dueña. Su despliegue de producción, con el estado «Vercel success» del commit: `BeF5A63VyguxoESjJWjiPbi5vS55`. Equivalencia: `git diff --name-only 2a99a3e 3535a3d` da 22 archivos, todos `.md`, `.png` o `.txt` (lista en la checklist §2). Al mergear este PR, el SHA desplegado cambia otra vez, y la equivalencia se vuelve a acreditar con el mismo comando en el PR de T109 |
| **T077** · sonda de la superficie interna (FR-014) | **PASS** | 2 dic 2026, 05:08 UTC, `curl` de `/interno/primitivos` en el dominio de producción. HTML con el host propio: 404, 19.132 bytes, sin «Superficie interna». Con un host no autorizado: 404, 107 bytes, sin el título. RSC (`RSC: 1`): 200, 13.285 bytes, con la carga `notFound` y sin el título; es el comportamiento ya aceptado en el paso 5 del 29 nov |
| **T078** · variables de producción (FR-015, primera mitad) | **PASS** | En Project: `SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, sin ninguna clave secreta (ya revisadas). En Settings → Environment Variables → Shared: «No shared variables linked» (captura del fundador) |
| **T078a** · migraciones de producción = repositorio (FR-015, segunda mitad) | **PASS** | `select version, name from supabase_migrations.schema_migrations order by version` con `supabase db query --linked`, en la secuencia `link` → consulta → `unlink` → `link` de vuelta a dev. **13 filas**, idénticas en versión y nombre a `supabase/migrations/` de `2a99a3e` (etiqueta `mvp-1-2026-11-29`) y a `db-prod-2026-11-23` (`git diff db-prod-2026-11-23 2a99a3e -- supabase/migrations/` vacío). **Coinciden exactamente: sí** |
| **T080** · sin analítica (primera parte) | **PASS** | No hay ningún SDK de analítica (`package.json`) |
| **T080** · las respuestas de error no llevan importes ni notas (segunda parte) | **PASS** | Revisión del código en `2a99a3e`. Contratos: 002 `contracts/errors.md`:10-11, :24, :68; 003 :4-7, :31; 004 :4-7, :25. `src/lib/db/errors.ts`:39-56 (`mapDbError` devuelve solo `DbError(kind)`; `detailOf`, :28-38, solo con JT204). `src/features/shared/write-result.ts`:113-117. Las acciones devuelven claves fijas (`expenses/actions.ts`:22-39, con `console.error` solo del código; `account/actions.ts`:15-20; `couple/actions.ts`:95-99). `api/export/route.ts`: 401, 400 y 500 sin cuerpo; `auth/confirm/route.ts`: 303 a una ruta fija. `(app)/error.tsx` ignora `error`. **El único importe** es `detail.availableMinor` de JT204 al retirar o anular un aporte: el disponible de la propia persona, que prevé el contrato 004:25 (`specs/004-presupuestos-y-metas/evidence.md`:724). Fuera de producción: `amount-input.tsx`:50 hace `console.warn` solo con `NODE_ENV !== "production"` |
| **T099** · tabla de idempotencia (FR-068) | **Medida** | `juntia_data.idempotency_records`: `count(*)` = **15** filas; `pg_total_relation_size` = **32.768 bytes** (32 kB). Sin purga; su revisión, en la lista de MVP-2 |
| **T092**, parte A (30.7) | **Cubierta** | La corrida delegada del PR #104 (`corrida-completa.md`) y la evidencia nueva de C-1–C-7 (`correcciones-c1-c7.md`). El escenario humano completo es precondición de T094 (B) |
| **002-T097** (FR-004; T009) | **No hay copia, lo esperado** | Producción no tiene datos reales; la casilla de la checklist §5 se cierra así (F131-14) |

El paso 5 queda completo: T076, T077, T078 y T078a dan PASS.

## Cobertura de dinero y privacidad (FR-011, I5)

Llena T017; la cierra T103. Parte de la tabla de la spec («Cobertura de dinero y privacidad») y actualiza las filas que
el PR A cubre. Ninguna prueba se duplica en otra capa: US-08 está en dominio y en integración porque cada capa detecta un
fallo distinto (la aritmética y la agregación de la vista; Anexo A de [tasks.md](tasks.md)).

| Historia | Cubierta por | Estado |
| --- | --- | --- |
| US-01 Gasto privado sin presupuesto | 11a, money SC-007, budgets.test (null ≠ 0), dataset de octubre | — |
| US-02 Cena en pareja | balances.test, 11_shared_money, E2E 3 | — |
| US-03 70/30 | allocations.test | — |
| US-04 Presupuesto activo y desactivado | planningScenarios.us04, plan.test, 12_budgets, E2E 5 | — |
| US-05 Privacidad RLS | 06, 08, 11a, 13a, controlled-tables, money SC-007, casos de privacidad de las E2E | — |
| US-06 Auditoría | 05, 08, 11 (anulación de liquidaciones), money | — |
| US-07 Presupuesto sugerido | — | **No aplica**: fuera de MVP-1 («No bloquea MVP-1», §4) |
| US-08 Sin doble conteo | 11a, dataset de octubre; **dominio** `src/domain/allocations/allocations.test.ts` «US-08 literal: 400.000 al 50/50 → 400.000 del grupo, 200.000 a cada persona, nunca 800.000»; **integración** `tests/integration/money-us08.test.ts` «US-08 literal en la vista: …» (`couple_month_summary` y `couple_balance` en una sentencia) | Cerrado por el PR A (T013, T014) |
| US-09 Liquidez | componentes (analysis, goal-funding, goals) | — |
| US-10 Corrección tras liquidar | balances.test, concurrency | — |
| US-11 Miembros salientes | `supabase/tests/01_privileges` (lista exacta de funciones, sin salida ni expulsión); couple.test (LimitNote) | Se cita, sin prueba nueva (T016) |
| US-12 Captura rápida | E2E 2 (tiempo de laboratorio y doble toque) | Falta la mediana en teléfono real → FR-055 (T093) |
| US-13 Presupuesto ausente | componentes de plan y presupuestos, E2E 5; **componentes** «US-13 · … no exige presupuesto (005 T016)» en `src/features/auth/sign-up-form.test.tsx`, `src/features/expenses/annotate-sheet.test.tsx`, `src/features/home/home.test.tsx` y `src/features/couple/couple.test.tsx` | Cerrado por el PR A (T016) |
| US-14 Transición de contexto | casos de cookie, HTML, RSC y prefetch en las E2E 1, 3, 4 y 5 | — |
| US-15 Escritorio | comprobaciones a 1440 del barrido | Juicio humano → FR-030, FR-080 |
| US-16 Shared Balance | componentes (settle, shared-balance) | Juicio humano → FR-030 |
| US-17 Movimiento reducido | routes.a11y, casos @serial de las E2E 2 y 3 | Más la revisión humana → FR-031 |
| US-18 Meta individual | planningScenarios.us18, metrics, 13a | — |
| US-19 Meta compartida | planningScenarios.us19, E2E 4, 13_goals | — |
| US-20 Gasto con meta | goals (integración), metrics, 13_goals | — |
| US-21 Reserva frente a transferencia | goals.test (`transferred_declared`); **componentes** `src/features/goals/goals.test.tsx` «US-21 · modo del aporte, tal cual y nunca verificado (005 T015)» | Cerrado por el PR A (T015) |
| US-22 Privacidad de metas | 13_goals, 13a, 13b, metrics, E2E 4 | — |
| US-23 Retiro y anulación seguros | 13_goals, goal-races, goals (integración) | — |

| Punto de §15.6.3 | Cubierto por |
| --- | --- |
| 1. Atomicidad de Mover a Pareja | 11_shared_money, concurrency, E2E 3 |
| 2. Idempotencia | 08, 10, 11, 12, 13; money, shared-money, goals |
| 3. `goal_usage_confirmations` | 13_goals, goals, goal-races |
| 4. RLS de metas | 13a, 13b, metrics, E2E 4 |
| 5. Registro inicial del gasto con meta | 13_goals, goals |
| 6. Autorización posterior de fondos ajenos | 13_goals, goals, goal-races, E2E 4 |
| 7. Ediciones concurrentes de presupuesto | 12_budgets, budgets (integración), E2E 5 |

**Borrado de cuenta (FR-067, D2):** `tests/integration/account-deletion.test.ts`, once casos del contrato §6 (T039).

## Inventario heredado (FR-002, FR-003)

Llena T017 con la tabla borrador de T010; la cierra T103. **Borrador de T010**, preparado por el agente del PR A en modo de
solo lectura por delegación del gestor; lo revisa el gestor en el PR. Las filas «necesita ejecución» sin tarea en 005 van a
T011 (ninguna es un defecto de producto para el PR B).

Base: rama `claude/p0-4-pr-a-ecbd12` (main en `46d33b5` más los commits del PR A). Fecha: 18 de noviembre de 2026.
Fuentes: `specs/005-gate-mvp-1/spec.md` («Inventario de verificaciones heredadas», FR-002, FR-003, contradicciones 1–18), `specs/005-gate-mvp-1/tasks.md`, las `tasks.md` y `evidence.md` de 001–004, `docs/JUNTIA_MASTER.md` (decisión 19), las etiquetas `db-prod-*` y `gh run view` / `gh pr view` de solo lectura.

Estados: **salida real** (con enlace), **necesita ejecución** (dueño y paso de 005), **EXCEPCIÓN APROBADA** (documento que la registra), **no aplica: motivo**.
«Paso» = paso del plan de 005 (0, 0b, 1 … 9). Un run citado sin registro en el repositorio se marca «sin registrar»: existe en GitHub, pero T103 tiene que pasarlo a `evidence.md`.

---

### 1. Filas del «Inventario de verificaciones heredadas» (spec 005)

> **Enmienda del 25 de noviembre de 2026 (decisión 30).** T102 conserva su número y el
> rótulo «paso 7», pero es de la **aceptación técnica**: se cierra antes de declarar, no
> en el periodo de uso aplazado. Vale para todas las filas de esta sección y de la
> siguiente que citan «T102 (paso 7)».

Las filas que la spec agrupa con estados distintos se separan (002-T086, 002-T101/T103/T105, 003-T073/T074, 004-T084/T085).

> **Enmienda del 29 de noviembre de 2026 (maestro §15.10, decisión 31).** El borrador de
> T010 no se reescribe. Al cerrarlo, T103 pone en estas filas el estado nuevo de FR-002,
> «TRASLADADA (decisión 31) a B» o «… a C», con su condición y su responsable. No cuenta
> como abierta ni como salida real:
>
> - **a B** (periodo de la 30.6, cada fundador): 002-T086 iPhone (completa; su comprobación
>   breve va en V3, nivel A) y 002-T087;
> - **antes del uso con datos reales** (decisión 31, precisión del 1 dic 2026): la restauración real de 002-T097 (T097, V14), con el estado «TRASLADADA · antes del uso con datos reales»; la comprobación de T009 (FR-004) no cambia;
> - **a C** (si los fundadores deciden abrir Juntia): 002-T089 y 001-T073, 002-T091 y
>   001-T075 VoiceOver, 002-T094, 002-T101 (aprobación de las pantallas), 004-T041 y
>   004-T056. Las filas de Android siguen en EXCEPCIÓN APROBADA, y su revalidación es del
>   nivel C.

| Fila | Estado | Dueño y paso (de 005 tasks.md) | Salida o motivo |
| --- | --- | --- | --- |
| 002-T086 · teclado nativo, iPhone | **TRASLADADA (decisión 31) a B** (periodo de la 30.6; V4, T083); antes, «necesita ejecución» | Cada fundador · T083 (nivel B); la comprobación breve va en V3, antes del uso real | Aplazada (19.1): `specs/002-cuentas-y-gastos-privados/evidence.md` §T086 |
| 002-T086 · teclado nativo, Android con teclado de terceros | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7, registra la prórroga más allá de MVP-1; de la aceptación técnica según la decisión 30) | `specs/002-cuentas-y-gastos-privados/evidence.md` §T086 y §T096; `docs/JUNTIA_MASTER.md:1061` (19.2); Q6 (c) |
| 002-T087 · US-12 < 10 s en teléfono | **TRASLADADA (decisión 31) a B** (periodo de la 30.6; V7, T093); antes, «necesita ejecución» | Cada fundador · T093 (nivel B) | Aplazada (19.1): 002 evidence §T087 |
| 002-T089 (001-T073) · contraste en iPhone | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Fundadores · T084 (nivel C) | Aplazada (19.1): 002 evidence §T089 |
| 002-T090 (001-T074) · sombras en Android | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T090 (cinco datos, 6 nov 2026); maestro 19.2 |
| 002-T091 (001-T075) · VoiceOver | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Un fundador · T084 (nivel C) | Aplazada (19.1): 002 evidence §T091 |
| 002-T092 (001-T075) · TalkBack | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T092; maestro 19.2 |
| 002-T093 · CLS = 0 en Firefox y WebKit | salida real, con una excepción aprobada (26.1); antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127 (paso 4c sobre `d99a71e`, reutilizado para `2a99a3e`): los `webkit-cls-*` en verde; los `firefox-cls-*` en verde salvo `firefox-cls-2a` (A2 a 390, 8/15), «rojo por excepción aprobada» (26.1) |
| 002-T094 · CLS en iPhone con el inspector de Safari | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V9, T087 y T088); antes, «necesita ejecución» | Fundador con el Mac y gestor · T087 y T088 (nivel C) | Excepción 19.2 vigente (002 evidence §T094); la medición pasa al nivel C (decisión 31.4) |
| 002-T095 · respaldo de Onest en Android | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T095; maestro 19.2 |
| 002-T097 · primera copia real y restauración | **TRASLADADA (decisión 31) — antes del uso real** (F131-6); antes, «necesita ejecución». La parte aplicable de FR-004 (T009) sigue en A | Gestor (solo lectura) y fundador con gpg · T009 (paso 0b), T079 (paso 5), T097 (paso 7) | 002 evidence §T097: «Pendiente · Humana» (19.3). Ninguna salida de copia en el repositorio |
| 002-T036 · correo de verificación de la segunda fundadora | salida real: «Ya se hizo» (los fundadores, 2 dic 2026, vía el gestor); antes, «necesita ejecución» | Nadie: hecha | La evidencia es la palabra de los fundadores: no hay captura ni registro técnico. *Antes:* parcial (002 evidence §T036) |
| 002-T101 · descripción y revisión del PR D | **TRASLADADA (decisión 31) a C** (con V2, T082; decisión 31, precisión del 2 dic 2026); antes, «necesita ejecución» | Los dos · T082 (paso 6, S2 Anotar) | La revisión de código existe (PR #45 fusionado; 002 evidence «Revisión del PR #45»), pero falta la aprobación de las pantallas del PR D (002 evidence §T102, fila SC-001) |
| 002-T103 · SC-012, salida interna de P0-1 | **TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22); antes, «necesita ejecución». Exige movimientos reales; la parte técnica está cubierta en A (ver la nota de F131-22) | Los dos · **sin tarea en 005** (T095 la roza: no pide editar ni eliminar) → T011 | 002 evidence §T103: «Pendiente · Humana» |
| 002-T105 · cierre de F0-b y aceptación de la 002 en el maestro | **cerrada documentalmente** (2 dic 2026; aplicación del precedente de 004-T085, F132-8): la aceptación humana queda en el nivel B y la línea de estado va en el PR de T109, sin darla por superada. *Histórico:* «necesita ejecución»; **su dependencia de 002-T103 queda TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22). Su registro dice que SC-012 sigue pendiente del nivel B | Gestor · **sin tarea en 005** → T011 | 002 evidence §T105: pendiente; maestro §15.1 sigue en «F0-b pendiente en implementación» (`docs/JUNTIA_MASTER.md:744`) |
| 003-T054 · INP de Anotar en Nosotros; CLS de Inicio y Actividad | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | INP de Anotar compartido en el candidato: 128/56 ms a 390 y 144/64 ms a 1440 (abrir/guardar), < 200 ms (`inp-release.jsonl` del run 46201658127; «INP», candidato). CLS de Inicio y Actividad: sus tramos `cls-*` en verde en el mismo run |
| 003-T068 · CLS de Balance | rojo por excepción aprobada (26.1); antes, «necesita ejecución» | Nadie (T073) | Run 46201658127, `cls-balance`: 4/50 cargas, después de la ventana del esqueleto («Paso 4c sobre `d99a71e`») |
| 003-T072 · tabla de cierre de `[V]` de la 003 | **tabla construida** (2 dic 2026; T103) en la evidencia de la 003, «Cierre de los `[V]` (003-T072)»: 17 con salida real (una con excepción aprobada, 26.1) y 1 trasladada a B; cerrada con el INP del candidato (SC-006); antes, «necesita ejecución» | Gestor · T103 (paso 8) | No existe la tabla. Salidas ya disponibles para llenarla: gates 42389653589 y 42403310781, barrido 42404714123 (003 evidence «Cierre del gestor de los PR C y D») |
| 003-T073 · salida interna de P0-2 | **TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22); antes, «necesita ejecución». Exige cuentas reales y movimientos en producción; la parte técnica está cubierta en A (ver la nota de F131-22) | Los dos · **sin tarea propia en 005** (T092 no tiene liquidaciones; T095 pide una) → T011 | 003 evidence línea 1687: pendiente |
| 003-T074 · cierre de P0-2 | **cerrada documentalmente** (2 dic 2026; aplicación del precedente de 004-T085, F132-8): la aceptación humana queda en el nivel B y la línea de estado va en el PR de T109, sin darla por superada. *Histórico:* «necesita ejecución»; **su dependencia de 003-T073 queda TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22) | Gestor · **sin tarea en 005** → T011 | 003 evidence línea 1688: pendiente |
| 004-T040 · CLS con esqueleto de Plan | rojo por excepción aprobada (26.1); antes, «necesita ejecución» | Nadie (T073) | Run 46201658127, `cls-plan`: 2/50, 0,025018, dentro del «≤ 0,025» confirmado por los fundadores (26.1) |
| 004-T054 · GoalStack con 6 metas; CLS de Metas | salida real con excepción aprobada: GoalStack, EXCEPCIÓN APROBADA del 2 dic 2026 («Primera interacción con la pila de metas mientras la página termina de hidratarse»); CLS de Metas, rojo por excepción aprobada (26.1). *Constancia:* antes, «abierta» con la decisión «Corregirlo antes» (2 dic 2026), que los fundadores sustituyeron el mismo día por «Excepción + MVP-2 (Recomendado)» | Nadie: hecha (T073) | Run 46201658127: 13 de 15 animaciones cumplen D3; las dos que no (el primer hover a 1440 y el primer deslizamiento a 390) las cubre la excepción («Excepciones aprobadas de §15.7»). `cls-metas` 1/50 (26.1) |
| 004-T067 · INP de Anotar con meta | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | Candidato: 128/56 ms a 390 y 184/72 ms a 1440 (abrir/guardar), < 200 ms (`inp-release.jsonl`, run 46201658127) |
| 004-T079 · CLS con esqueleto de Análisis | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127: los tramos `cls-*` de Análisis en verde |
| 004-T080 · gate del PR E | salida real (registrada por T103) | Gestor · T103 (paso 8, registrarla) | Run 43045655895 sobre `383d23b` (head del PR #71): `app` y `e2e` en verde, `db` cancelado. Run 43061973171 completo sobre `main` `e771330`: los cuatro jobs en verde. El presupuesto de un solo job lo sustituye la partición del PR #83 (contradicción 11). El merge sin `db` no tiene registro en el repositorio (ver §3) |
| 004-T082 · barrido de cierre de P0-3 y cinco specs | salida real (registrada por T103) | Gestor · T103 (paso 8, registrarla); FR-040 lo repite en T072 (paso 4) | Barrido 43050756971 (`workflow_dispatch` sobre `main` `ac520b9`, success) y run completo 43061973171 (`e771330`, success) |
| 004-T041, T056 · revisiones visuales | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V2, T082); antes, «necesita ejecución (falta el registro)» | Los dos · T082 (nivel C) | 004 evidence §T083, fila «Revisión visual» |
| 004-T069, T081 · revisiones visuales | salida real: aprobación de los fundadores del 11 nov 2026 registrada por el gestor | Nadie: hecha; registrada en la evidencia de la 004 (§T083, fila «Revisión visual»; T103) | T069 aprobado con las dos desviaciones (la ficha «Cómo se pagó» y las metas logradas en B1); T081 aprobado (Análisis y PlanningNote) |
| 004-T084 · salida interna de P0-3 | **TRASLADADA (decisión 31) — uso real (nivel B)** (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31); antes, «necesita ejecución» | Los dos · T002 (paso 0) | 004 evidence §T083: pendiente. `docs/audits/2026-11-t084/` es la simulación y no cuenta (FR-001) |
| 004-T085 · PR documental de cierre de P0-3 | **cerrada documentalmente** (2 dic 2026; F132-8) | Gestor · T003 (hecha) | PR #89 (merge `0ce6319`) y, en el #132, 004-T084 registrada como «TRASLADADA (decisión 31) — uso real (nivel B)». **No da por superada la aceptación humana de P0-3**, que sigue en el nivel B con 004-T084. La línea de estado de `AGENTS.md` y `CLAUDE.md` va en el PR de T109. *Histórico:* «necesita ejecución · Sin PR. Depende de T042 (N1). **Ya no depende de T002** (004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24): registra 004-T084 como trasladada al nivel B. *Histórico:* «Depende de T002 y de T042» |
| Decisión 21.2 · barrido «antes de MVP-1» | salida real; antes, «necesita ejecución» | Nadie: hecha (T072) | Barrido `@sweep` del run 46200960499, en verde, reutilizado para `2a99a3e` (excepción del #121) |
| Decisión 16.16 · enumeración por la API de Auth | no aplica a MVP-1: pasa al lanzamiento público | Nadie en P0-4 (lo revisa el gestor al abrir el registro) | Q8 (a) en la spec 005; enmienda en la fila 16 de las contradicciones, que lleva T003 |
| `specs/002` data-model · purga de la tabla de idempotencia | salida real (medida, sin purgar); antes, «necesita ejecución» | Nadie: hecha (T099); su revisión, en la lista de MVP-2 (T101, fila 1) | 15 filas y 32.768 bytes («Paso 5 y comprobaciones técnicas del nivel A») |

---

### 2. Tareas sin casilla de las specs 001–004

#### 001 · `specs/001-frontend-foundation/tasks.md` (41 tareas; T075 en dos filas)

| Tarea | Qué era (≤ 12 palabras) | Estado | Dueño y paso | Salida o motivo |
| --- | --- | --- | --- | --- |
| T024–T041 (18) | Primitivos, superficie interna, su comprobación HTTP y su paso de CI | salida real | Nadie: hecha | PR #17 (merge `cb14a9f`): commits `66e135d`, `03c7d63`, `d6692a7`, `b432829`, `c8c9854`, `e4be200`, `894b877`, `2e19e91`, `cd4236c`. Inventario de pruebas en 001 evidence §T069. El modal centrado de T035 lo sustituye el PR #81 (contradicción 4); eso no cambia que la tarea se hizo |
| T042–T060 (19) | Selector, AppShell, rutas, estados, aviso de Anotar, 404 y axe | salida real | Nadie: hecha | PR #19 (merge `a3216c0`): commits `dbea173`, `1ed12f3`, `0daa555`, `324d4a9`, `abb0d2b`. El aviso de Anotar (T049, T056) lo retira después la 002 (002 evidence §T104) |
| T072 | Superficie interna en Vercel: producción y preview | salida real | Nadie: hecha. La re-sonda de producción es T077 (paso 5) | 001 evidence §T072 (producción, 4 nov); 002 evidence §T056 (aislamiento en preview) y §T088 (funcionamiento en preview), los dos del 6 nov; `docs/JUNTIA_MASTER.md:1066` |
| T073 | Contraste del shell en dispositivo, dos temas | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Fundadores · T084 (nivel C) | Igual que 002-T089 |
| T074 | Sombras táctiles en Android de gama media | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T090; maestro 19.2 |
| T075 (VoiceOver) | Lector de pantalla iOS sobre el shell y Anotar | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Un fundador · T084 (nivel C) | Igual que 002-T091 |
| T075 (TalkBack) | Lector de pantalla Android sobre el shell | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T092; maestro 19.2 |

#### 002 · `specs/002-cuentas-y-gastos-privados/tasks.md` (12 tareas; T086 en dos filas)

| Tarea | Qué era (≤ 12 palabras) | Estado | Dueño y paso | Salida o motivo |
| --- | --- | --- | --- | --- |
| T033 | Descripción del PR A y revisión humana del SQL | salida real | Nadie: hecha | PR #40 fusionado (`56d0dde`) después de la revisión F40-1 a F40-3 (002 evidence, «Revisión PR #40») |
| T036 | Correo de verificación real de cada fundador | salida real: «Ya se hizo» (los fundadores, 2 dic 2026, vía el gestor); antes, «necesita ejecución» | Nadie: hecha | La palabra de los fundadores; sin captura ni registro técnico |
| T086 (iPhone) | Teclado nativo con la hoja de Anotar en iPhone | **TRASLADADA (decisión 31) a B** (periodo de la 30.6; V4, T083); antes, «necesita ejecución» | Cada fundador · T083 (nivel B) | Aplazada (19.1) |
| T086 (Android) | Teclado y máscara COP con teclado de terceros | EXCEPCIÓN APROBADA | Los dos · T102 (paso 7) | 002 evidence §T086 y §T096 |
| T087 | Mediana de US-12 en teléfono real | **TRASLADADA (decisión 31) a B** (periodo de la 30.6; V7, T093); antes, «necesita ejecución» | Cada fundador · T093 (nivel B) | Aplazada (19.1) |
| T089 | Contraste en iPhone (001-T073) | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Fundadores · T084 (nivel C) | Aplazada (19.1) |
| T091 | VoiceOver con Anotar real (001-T075) | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V5, T084); antes, «necesita ejecución» | Un fundador · T084 (nivel C) | Aplazada (19.1) |
| T093 | CLS = 0 en Firefox y WebKit | salida real, con una excepción aprobada (26.1); antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127: `webkit-cls-*` en verde; `firefox-cls-2a` (A2), rojo por excepción aprobada |
| T097 | Primera copia real y su restauración | **TRASLADADA (decisión 31) — antes del uso real** (F131-6); antes, «necesita ejecución». La parte aplicable de FR-004 (T009) sigue en A | Gestor y fundador con gpg · T009 (paso 0b), T079 (paso 5), T097 (paso 7) | 002 evidence §T097: pendiente |
| T101 | Descripción y revisión humana del PR D | **TRASLADADA (decisión 31) a C** (con V2, T082); antes, «necesita ejecución» | Los dos · T082 (paso 6) | PR #45 fusionado con revisión F45-1/F45-2; falta la aprobación de las pantallas (SC-001) |
| T102 | Tabla SC-001 a SC-011 de aceptación de la 002 | **cerrada documentalmente** (T103; F131-26), cada criterio con su estado; antes, «necesita ejecución» | Gestor · T103 | **Estados al cierre:** SC-001 (pantallas, T082), «TRASLADADA (decisión 31) a C»; SC-003 (US-12, T093), «… a B»; SC-005, laboratorio con salida real (T073, run 46201658127, con las excepciones 26.1) y el iPhone (T088), «… a C»; SC-010 (copia, T097), «… antes del uso real»; SC-012 (002-T103), «… uso real (nivel B)». La tabla existe (002 evidence §T102), pero SC-001, SC-003, SC-005, SC-010 y SC-012 siguen pendientes. Se cierran con T082, T093, T073 y T088, T097, y con 002-T103. **Precisión (decisión 31, precisiones y ratificación del 1 dic 2026; F131-17):** el criterio heredado **SC-010 de la 002** (la primera copia y su restauración, T097) queda «TRASLADADA (decisión 31) — antes del uso real». Los demás siguen con el nivel de la tarea que los cierra: en A, el que depende de 005-T073 (paso 4, ya en verde); en B, SC-012 de la 002, que depende de 002-T103 (F131-22), y los que dependen de 005-T093; en C, los que dependen de 005-T082 y T088 |
| T103 | SC-012: salida interna de P0-1 con movimientos reales | **TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22); antes, «necesita ejecución» | Los dos · sin tarea → T011 | 002 evidence §T103: pendiente |
| T105 | Cierre de F0-b y aceptación de la 002 en el maestro | **cerrada documentalmente** (2 dic 2026; aplicación del precedente de 004-T085, F132-8): la aceptación humana queda en el nivel B y la línea de estado va en el PR de T109, sin darla por superada. *Histórico:* «necesita ejecución»; su dependencia de T103 queda TRASLADADA (decisión 31) — uso real (nivel B) (F131-22) | Gestor · sin tarea → T011 | 002 evidence §T105: pendiente |

#### 003 · `specs/003-pareja-y-balances/tasks.md` (5 tareas)

| Tarea | Qué era (≤ 12 palabras) | Estado | Dueño y paso | Salida o motivo |
| --- | --- | --- | --- | --- |
| T054 | INP de Anotar en Nosotros; CLS de Inicio y Actividad | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127: INP compartido < 200 ms; `cls-*` de Inicio y Actividad en verde |
| T068 | CLS de la carga con esqueleto de Balance | rojo por excepción aprobada (26.1); antes, «necesita ejecución» | Nadie (T073) | Run 46201658127, `cls-balance` |
| T072 | Tabla de cierre de todos los `[V]` de la 003 | **tabla construida y cerrada** (T103): 17 con salida real y 1 trasladada a B; antes, «necesita ejecución» | Gestor · T103 (paso 8) | No existe. Insumos: runs 42389653589, 42403310781 y 42404714123 |
| T073 | Salida interna de P0-2 con cuentas reales | **TRASLADADA (decisión 31) — uso real (nivel B)** (F131-22); antes, «necesita ejecución» | Los dos · sin tarea propia → T011 | 003 evidence línea 1687. T092 y T095 la cubren solo en parte: falta el reparto 70/30 o 55/45 y la liquidación parcial más la completa |
| T074 | Cerrar el slice: evidencia, runs y aprobaciones | **cerrada documentalmente** (2 dic 2026; aplicación del precedente de 004-T085, F132-8): la aceptación humana queda en el nivel B y la línea de estado va en el PR de T109, sin darla por superada. *Histórico:* «necesita ejecución»; su dependencia de T073 queda TRASLADADA (decisión 31) — uso real (nivel B) (F131-22) | Gestor · sin tarea → T011 | 003 evidence línea 1688 |

#### 004 · `specs/004-presupuestos-y-metas/tasks.md` (89 tareas, ninguna marcada)

| Tarea | Qué era (≤ 12 palabras) | Estado | Dueño y paso | Salida o motivo |
| --- | --- | --- | --- | --- |
| T001 | Prerrequisitos antes del PR A | salida real | Nadie: hecha | 004 evidence §Estado: «T001 declarada hecha por el gestor» |
| T002–T021 (20) | Dominio, errores, glosario, paginador, migraciones, pgTAP, integración, siembra, iteración | salida real | Nadie: hecha | PR #66 (merge `bd408b9`); 004 evidence «Mapa de tareas, commits y pruebas» y §T021 |
| T022–T023 | Habilitar y medir workers | salida real | Nadie: hecha | 004 evidence §«T022–T023 · medición de workers» |
| T024 | Punto de control único (CI) | salida real | Nadie: hecha | Run 42508573805 (004 evidence §«T024 cerrado») |
| T025 | Sección «PR A» de evidence.md | salida real | Nadie: hecha | 004 evidence, secciones del PR A (líneas 1–387) |
| T026 | e2e:dev completo, verify y PR en borrador | salida real | Nadie: hecha | 004 evidence §T026 y «Cierre local final» |
| T027 | Gate del PR A y merge | salida real | Nadie: hecha | Gate 42543237243 (004 evidence §T083); PR #66 fusionado |
| T028 | Migraciones del PR A a producción | salida real | Nadie: hecha | Etiqueta anotada `db-prod-2026-11-08` («P0-3 PR A migrations applied to prod») |
| T029–T035, T032a (8) | Plan, hoja de presupuesto, spec E2E 5, a11y, selector de specs | salida real | Nadie: hecha | PR #67 (merge `4fadbf5`); 004 evidence §PR B (T032a en rojo, selector T035) |
| T036 | Fijar los workers medidos en el job e2e | salida real | Nadie: hecha | 004 evidence §«T036 · workers» |
| T037 | Iterar a verde; e2e:dev y verify | salida real | Nadie: hecha | 004 evidence §«`e2e:dev` completo y `verify`» |
| T038 | Capturas del PR B e Impeccable | salida real | Nadie: hecha | 004 evidence §T038 |
| T039 | Barrido @sweep del PR B | salida real | Nadie: hecha | Run 42851485512 |
| T040 | CLS = 0 con esqueleto de Plan | rojo por excepción aprobada (26.1); antes, «necesita ejecución» | Nadie (T073) | Run 46201658127, `cls-plan` |
| T041 | Aprobar Plan, BudgetIndicator, hoja y copy | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V2, T082); antes, «necesita ejecución» | Los dos · T082 (nivel C) | 004 evidence §T083, fila «Revisión visual» |
| T042–T051, T044a (11) | Metas, hojas, aportes, historial, inmersiva, Inicio y Actividad | salida real | Nadie: hecha | PR #68 (merge `7b42b3a`); 004 evidence §PR C |
| T052 | [V] View Transitions con App Router | salida real (cerrada para la apertura) | Nadie: hecha. Restos: back-swipe → T085 (paso 6); cierre sin View Transition → MVP-2 (Q11, T101) | 004 evidence §T052, verificación en Safari real del 10 nov. Versión de iOS: «TRASLADADA (decisión 31) — uso real (nivel B)», con V6 (los fundadores, 2 dic 2026: «Trasladar a B con V6») |
| T053 | Capturas del PR C e Impeccable | salida real | Nadie: hecha | 004 evidence §T053 |
| T054 | Rendimiento de GoalStack con 6 metas | salida real con excepción aprobada (EXCEPCIÓN APROBADA del 2 dic 2026 («Primera interacción con la pila de metas mientras la página termina de hidratarse»)). *Constancia:* antes, «abierta» con la decisión «Corregirlo antes» (2 dic 2026), que los fundadores sustituyeron el mismo día por «Excepción + MVP-2 (Recomendado)» | Nadie: hecha (T073) | Run 46201658127; «GoalStack con 6 metas» y «Excepciones aprobadas de §15.7» |
| T055 | Barrido @sweep del PR C | salida real | Nadie: hecha | Run 42862623410 |
| T056 | Aprobar GoalStack, tipos, personas y tinta | **TRASLADADA (decisión 31) a C** (si los fundadores deciden abrir Juntia; V2, T082); antes, «necesita ejecución» | Los dos · T082 (nivel C) | 004 evidence §T083, fila «Revisión visual» |
| T057–T065, T059a (10) | Gasto con meta, FundingLedger, B1–B7, quitar uso, fila CON META | salida real | Nadie: hecha | PR #69 (merge `ff77a3d`); 004 evidence §PR D |
| T066 | Capturas del PR D e Impeccable | salida real | Nadie: hecha | 004 evidence §T066 |
| T067 | INP de Anotar con meta | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127: máximo 184 ms (1440, abrir) |
| T068 | Barrido @sweep del PR D | salida real | Nadie: hecha | Run 42951372008 (el fallido 42939346411 y su arreglo, en 004 evidence); gate 42958244114 |
| T069 | Aprobar FundingLedger, ConfirmationBadge, B3 y copy | salida real: aprobación de los fundadores del 11 nov 2026 registrada por el gestor | Nadie: hecha; registrada en la evidencia de la 004 (§T083, fila «Revisión visual»; T103) | Aprobado con las dos desviaciones (la ficha «Cómo se pagó» y las metas logradas en B1) |
| T070–T077, T072a (9) | Análisis, PlanningNote, accesos, exportación, spec 5 ampliada | salida real | Nadie: hecha | PR #71 (merge `ac520b9`); 004 evidence §PR E (T076 en §T076) |
| T078 | Capturas del PR E e Impeccable | salida real | Nadie: hecha | 004 evidence §T078 |
| T079 | CLS = 0 con esqueleto de Análisis | salida real; antes, «necesita ejecución» | Nadie: hecha (T073) | Run 46201658127: `cls-*` de Análisis en verde |
| T080 | Gate del PR E | salida real (registrada por T103) | Gestor · T103 (registro) | Runs 43045655895 (`app` y `e2e` en verde; `db` cancelado) y 43061973171 (completo sobre `main`, en verde) |
| T081 | Aprobar Análisis y PlanningNote | salida real: aprobación de los fundadores del 11 nov 2026 registrada por el gestor | Nadie: hecha; registrada en la evidencia de la 004 (§T083, fila «Revisión visual»; T103) | Aprobado (Análisis y PlanningNote) |
| T082 | Barrido de cierre de P0-3 y cinco specs | salida real (registrada por T103) | Gestor · T103 (registro) | Runs 43050756971 y 43061973171 |
| T083 | Cerrar la tabla de `[V]` | **cerrada documentalmente** (T103; los estados, en la tabla de §T083 de la 004; GoalStack, con la excepción aprobada del 2 dic 2026); antes, «necesita ejecución» | Gestor · T103 (paso 8) | La tabla existe (004 evidence §T083), con filas pendientes. Se cierran con T023, T025 y T026 → T073; con T082 (revisión visual) y con T002 (salida interna). **Precisión (decisión 31; F131-26):** T103 la cierra documentalmente en el nivel A, con cada fila en su estado. La fila «Salida interna» (004-T084, T002) queda «TRASLADADA (decisión 31) — uso real (nivel B)», sin ejecutarla ni darla por superada. La de la revisión visual (T082) queda «TRASLADADA (decisión 31) a C». Las de laboratorio se cierran con el paso 4 (T073). T103 copia esos estados en la tabla de la evidencia de la 004 |
| T084 | Salida interna de P0-3 | **TRASLADADA (decisión 31) — uso real (nivel B)** (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31) | Los dos · T002 (paso 0) | Pendiente; la simulación no cuenta |
| T085 | PR documental de cierre de P0-3 | **cerrada documentalmente** (2 dic 2026; F132-8); *histórico:* «necesita ejecución» | Gestor · T003 (hecha) | PR #89 y el traslado de 004-T084 al nivel B en el #132. La aceptación humana de P0-3 sigue en el nivel B |

---

### 3. Necesitan ejecución sin tarea en 005

> **Nota de F131-22 (maestro, decisión 31; revisión del PR #131).** Las salidas internas heredadas que exigen
> **datos o movimientos reales en producción** pertenecen al uso real (nivel B), y **no se exigen antes de T109**:
>
> - **002-T103** (SC-012 de la 002: registrar, editar y eliminar movimientos reales y entenderlos sin ayuda), con la
>   dependencia de **002-T105**;
> - **003-T073** (SC-012 de la 003: pareja, reparto 70/30 o 55/45, liquidación parcial y completa, explicar quién debe
>   cuánto), con la dependencia de **003-T074**.
>
> No se declaran superadas y sus criterios no cambian. **Lo que sí queda cubierto en el nivel A es la parte técnica**, con
> datos ficticios y en `juntia-dev`:
>
> - registrar, editar y eliminar movimientos privados y compartidos, repartos, liquidaciones parcial y completa, y Mover
>   a Pareja: la corrida completa del PR #104 (`corrida-completa.md`) y la sesión concentrada de FR-013 (T098, bloques B
>   a D);
> - **no queda cubierto** el juicio humano: que los fundadores los entiendan sin ayuda. Eso es del nivel B.
>
> **004-T084** (SC-012 de la 004; T002) también exige cuentas reales. Los fundadores la trasladaron al nivel B el 1 dic
> 2026, literal: «Sí, al nivel B». Se le aplica la misma regla: «TRASLADADA (decisión 31) — uso real (nivel B)», con la parte
> técnica cubierta en A. La 30.7 la había dejado como entrada al gate (FR-001). *Constancia:* esta nota decía que no se
> trasladaba aquí y que quedaba como pregunta para los fundadores.

Ninguno es un defecto de producto, así que ninguno va al PR B. Todos van a T011:

- **002-T036 · T011**: el correo de verificación de la segunda fundadora (en `juntia-dev` y `juntia-prod`) no lo cubre ninguna tarea. T090 prueba la recuperación de acceso, no la verificación. Hay que ampliar T090 o registrar «no aplica» con su motivo. **Resuelto (2 dic 2026):** «Ya se hizo», según los fundadores; es la evidencia.
- **002-T103 · T011**: SC-012 de la 002 (registrar, editar y eliminar movimientos reales y entenderlos sin ayuda). T081, T092 y T095 no piden editar ni eliminar.
- **002-T105 · T011**: el cierre de F0-b y la aceptación de la 002 en el maestro §15.1 no tienen PR asignado. Podría entrar en T003 (004-T085) o en T109. **Resuelto (2 dic 2026):** cerrada documentalmente, como 004-T085; la aceptación humana queda en B y la línea de estado va en T109.
- **003-T073 · T011**: la salida interna de P0-2 (pareja, reparto 70/30 o 55/45, liquidación parcial y completa, explicar quién debe cuánto). T092 no tiene liquidaciones y T095 pide solo una.
- **003-T074 · T011**: el cierre de P0-2 (resumen de los cuatro PR, runs y aprobaciones, y el estado en el maestro) no tiene tarea. Podría ir con T003. **Resuelto (2 dic 2026):** cerrada documentalmente, como 004-T085; la aceptación humana (003-T073) queda en B, la tabla de `[V]` está en la evidencia de la 003 (003-T072) y la línea de estado va en T109.
- **Excepción del merge del PR #71 sin job `db` · T011**: el run 43045655895 tiene `db` cancelado. La aprobación de los fundadores solo consta fuera del repositorio. Hay que registrarla como EXCEPCIÓN APROBADA, con fuente, o citar el run 43061973171 como cobertura. **Resuelto (T103):** el run 43061973171, completo sobre `main` `e771330`, tiene los cuatro jobs en verde, `db` incluido; cubre el merge.
- **Versión de iOS de la verificación de 004-T052 · T011**: la evidencia dice «por confirmar». **Resuelto (2 dic 2026):** «TRASLADADA (decisión 31) — uso real (nivel B)», con V6 («Trasladar a B con V6»).

---

### 4. Recuentos por estado

**Borrador de T010 (18 nov 2026)**, sin cambios:

| Tabla | Salida real | Necesita ejecución | EXCEPCIÓN APROBADA | No aplica | Filas |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inventario de la spec (§1) | 3 | 25 | 4 | 1 | 33 |
| 001 (41 tareas, 42 filas) | 38 | 2 | 2 | 0 | 42 |
| 002 (12 tareas, 13 filas) | 1 | 11 | 1 | 0 | 13 |
| 003 (5 tareas) | 0 | 5 | 0 | 0 | 5 |
| 004 (89 tareas) | 80 | 9 | 0 | 0 | 89 |
| **Tareas 001–004** | **119** | **27** | **3** | **0** | **149 filas / 147 tareas** |

Sin tarea en 005: 7 puntos, todos para T011 y ninguno para el PR B.
Registros pendientes en `evidence.md` (T103): 004-T080 y 004-T082 (runs sin registrar) y las aprobaciones de 004-T069 y T081 (11 nov 2026, registradas por el gestor el 18 nov 2026). **Resuelto (T103):** los cuatro están registrados (§1 y §2, y la evidencia de la 004, §T083).

**Al cierre de T103 (2 dic 2026).** Ninguna fila queda en «necesita ejecución». «Con excepción» es salida real con un tramo
«rojo por excepción aprobada» (26.1 o la de D3 del 2 dic 2026). Las trasladadas no se dan por superadas (decisión 31).

| Tabla | Salida real | Con excepción (26.1) | EXCEPCIÓN APROBADA | Trasladada: antes del uso real | Trasladada a B | Trasladada a C | Cerrada documentalmente | Abierta | No aplica | Filas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Inventario de la spec (§1) | 10 | 4 | 4 | 1 | 5 | 5 | 3 | 0 | 1 | 33 |
| 001 (41 tareas, 42 filas) | 38 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 42 |
| 002 (12 tareas, 13 filas) | 2 | 1 | 1 | 1 | 3 | 3 | 2 | 0 | 0 | 13 |
| 003 (5 tareas) | 2 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 5 |
| 004 (89 tareas) | 82 | 2 | 0 | 0 | 1 | 2 | 2 | 0 | 0 | 89 |
| **Tareas 001–004** | **124** | **4** | **3** | **1** | **5** | **7** | **5** | **0** | **0** | **149 filas / 147 tareas** |

Ninguna fila queda abierta: GoalStack (004-T054, en §1 y §2) cuenta como «con excepción», con la del 2 dic 2026. *Constancia:* el
recuento del 2 dic tenía una abierta (004-T054), cerrada el mismo día con esa excepción.

## PR A

Llenan T043 (qué añade, comandos locales, preparación del punto de control) y T049 (resultados del punto de control).

### Qué añade (T043)

| Grupo | Tareas | Piezas |
| --- | --- | --- |
| 1A | T012–T017 | Este archivo; US-08 en dominio (`allocations.test.ts`) y en las vistas de Inicio · Nosotros (`tests/integration/money-us08.test.ts`); US-21 (`goals.test.tsx`); US-13 en registro, Anotar, Inicio e invitación |
| 1B | T018–T021 | `states-matrix.md`; estados del registro de accesibilidad; casos `@sweep` de `routes.a11y.ts`; el `skip` del gesto CDP fuera de Chromium |
| 1C | T022–T028 | Proyectos `e2e-webkit`, `evidence-webkit` y `evidence-firefox`; arneses `release-cls`, `release-lcp`, `inp` (tres variantes), `release-goalstack` y `release-long-lists`; `scripts/dev-target/seed-long-lists.mjs` |
| 1D | T029–T034 | `scripts/cls-frames/recorder.js` y `compare.mjs`; `tests/cls-frames.test.ts`; `tests/evidence/cls-frames.capture.ts` con los controles 1 a 6; fixture real en `tests/fixtures/cls-frames/` |
| 1E | T035–T038 | `inputs-guard` y el job `release` (17 tramos); `tests/ci-workflow.test.ts`; presupuesto de 600 s sin bloquear; `docs/TESTING.md` §3 y §9 |
| 1F | T039–T042 | `scripts/account-deletion/` (fases, estado, `--resume`, `--abort`); once casos en `tests/integration/account-deletion.test.ts`; N1: `allocations_check_sum` no se suspende |

Los arneses de laboratorio llevan la etiqueta `@release`: el job `evidence` los excluye y cada tramo de `release` corre
solo esa etiqueta.

### Comandos locales (iteración contra `juntia-dev`; no son evidencia)

| Comando | Resultado |
| --- | --- |
| `npm run test:integration:dev -- account-deletion money-us08` | 12 de 12 (238 s, latencia a East US) |
| `npm run e2e:dev -- tests/evidence/cls-frames.capture.ts` con `CLS_FRAMES_SET=routes-1` y pocas cargas | Corre; acceso sin ventana (sin esqueleto) y sin desplazamientos; Inicio · Nosotros retiene ~1,8 s de esqueleto |
| Vitest de dominio y componentes de lo tocado, `tsc --noEmit`, `eslint .` | En verde |
| `npm run e2e:dev` completo (T044), una vez antes del push final | E2E 39 de 39. Axe con sesión 110 de 125: los 15 fallos (12 tiempos agotados o elementos no encontrados en el primer lote paralelo, por la latencia de `juntia-dev`, y 3 «rectángulos distintos del aviso») pasan todos al repetir esos archivos y estados (19 de 19) |

### Preparación del punto de control (T045)

`gh workflow run ci.yml --ref <rama del PR A> -f release_lab=true`, sola. Qué corre cada tramo
(`scripts/release-leg.mjs`):

| Tramo | Navegador | Qué corre |
| --- | --- | --- |
| `cls-inicio-yo` … `cls-metas` (7) | Chromium | `release-cls.capture.ts`, una ruta: 40 cargas en claro y 10 en oscuro, CPU 6× y red lenta; API y grabador a la vez (control 7) |
| `cls-controls-chromium` | Chromium | `cls-frames.capture.ts`, controles 1 a 6 (10 cargas cada uno, más 10 de 0,5 px) |
| `lab-interaction` | Chromium | `inp.capture.ts` (tres variantes), `release-lcp`, `release-goalstack`, `release-long-lists`, `--workers 1` |
| `webkit-e2e-1`, `-2` | WebKit | `--project=e2e-webkit --shard=N/2`, sin `@serial` y después `@serial` con un worker |
| `webkit-cls-1`, `firefox-cls-1` | WebKit, Firefox | Controles 1 a 6 |
| `webkit-cls-2`, `firefox-cls-2` | WebKit, Firefox | A1, A2, A4, Inicio en Yo y en Nosotros: 10 cargas en claro y 5 en oscuro |
| `webkit-cls-3`, `firefox-cls-3` | WebKit, Firefox | Actividad, Balance, Plan, Análisis y Metas: igual |

La retención en el servidor de cada ruta (research R5) está en `tests/evidence/release-support.ts`. Inicio en Nosotros
retiene `settlements` y no `transactions`, porque con pareja activa el layout de `(app)` lee `couple_expenses` y bloquear
`transactions` retendría el layout entero.

### Hallazgos del PR A para el PR B (T011, T055)

Encontrados al iterar los casos nuevos contra `juntia-dev` (no son evidencia: el barrido del paso 2 los registra en CI).
Capturas con datos sembrados, a 390 px.

| Hallazgo | Medida | Captura | Destino |
| --- | --- | --- | --- |
| A4 `/recuperar` con texto al 200 % | documento 397/390 px | [evidence/hallazgo-texto-200-a4-recuperar-390.png](evidence/hallazgo-texto-200-a4-recuperar-390.png) | PR B (FR-042) |
| A5 `/nueva-contrasena` con texto al 200 %: el título «contraseña» se sale | documento 459/390 px | [evidence/hallazgo-texto-200-a5-nueva-contrasena-390.png](evidence/hallazgo-texto-200-a5-nueva-contrasena-390.png) | PR B (FR-042) |
| Detalle de Actividad bajo la hoja «Editar gasto» con texto al 200 %. En la hoja, además, el título queda bajo el botón de cerrar y «Entretenimiento» se parte | documento 402/390 px; la hoja 390/390 | [evidence/hallazgo-texto-200-detalle-edicion-390.png](evidence/hallazgo-texto-200-detalle-edicion-390.png) | PR B (FR-042) |
| Detalle de Actividad bajo «¿Eliminar este gasto?» con texto al 200 % | documento 402/390 px; el diálogo 326/326 | [evidence/hallazgo-texto-200-detalle-eliminar-390.png](evidence/hallazgo-texto-200-detalle-eliminar-390.png) | PR B (FR-042) |
| Inicio · Yo con la raíz al 200 % a 1440 (residuo de F13, I3) | documento 1.447/1.440 px | — (caso `@sweep` b) | PR B (T056, T060) |
| CLS > 0 con la API en las siete rutas de FR-050, sobre todo a 390; causa común: un `DIV` del shell que se desplaza −4 px en x | 25–29 de 50 cargas por ruta; máximo 0,0057 (Balance) | artefactos `release-cls-*` del run 44349192421 (vídeos de las cargas con desplazamiento) | PR B (FR-050) |
| Firefox a 390: nodos de la app que se desplazan 10 px en x en el primer par de fotogramas, en las siete rutas con sesión (hipótesis: barra de scroll clásica; candidato `scrollbar-gutter: stable`) | 8 de 15 cargas por ruta (todas las de 390) | artefactos `release-firefox-cls-2` y `-3` del run 44349192421 | PR B (FR-051) |
| INP > 200 ms | privado 390: guardar 256 ms; privado 1440: abrir 248 ms y guardar 264 ms; compartido 1440: abrir 256 ms | artefacto `release-lab-interaction` | PR B (FR-052) |
| E2E en WebKit (FR-020): 7 fallos en el shard 1 y 4 en el 2. Navegaciones interrumpidas por la redirección del cliente, RSC vacíos, un `toBeFocused`, un `getByText('ACTIVA')` con dos coincidencias | 11 fallos | logs de `release (webkit-e2e-1)` y `(webkit-e2e-2)` | Revisión del PR B (R3) |
| GoalStack no cumple D3 en la primera interacción: primer deslizamiento a 390 (93,5 %, 199,9 ms) y primer hover a 1440 (89,5 %, 66,6 ms) | 2 de 15 animaciones | artefacto `release-lab-interaction` | PR B: el hover cumple (100 %, 16,8 ms); el primer deslizamiento queda en un fotograma de ~85 ms → **EXCEPCIÓN APROBADA para MVP-1** (fundadores, 18 nov 2026), ver «GoalStack con 6 metas» |
| A vigilar en el gate: «rectángulos distintos del aviso» de Anotar, intermitente en `juntia-dev`. Falló en «Inicio con datos extremos · dark», «Actividad con datos extremos» (claro y oscuro) y en el estado anterior al PR «Actividad con datos · dark»; todos pasan al repetir | 2 rectángulos en 10 cuadros | — | Gate del PR A (T050) |

## Barrido (`@sweep`)

Llenan T051 y T072.

| Run | Commit | Duración | Fallos |
| --- | --- | --- | --- |

## Laboratorio por arnés

Rotulado siempre **«laboratorio»**, con método, emulación, navegador y versión. Llenan T049 (primera salida, punto de
control) y T073 (candidato).

### Duración por tramo (punto de control, T045)

Run [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) sobre `4ddd9e9`, lanzado por el gestor con `release_lab=true`. «Tramo» = el paso «Run the leg»; «Job» = todo el job, con arranque. Aviso a 600 s (`jobBudget`).

| Tramo | Conclusión | Job | Tramo | > 600 s |
| --- | --- | ---: | ---: | --- |
| `cls-actividad` | failure (registra fallos de producto o de la prueba; ver abajo) | 895 s | 633 s | **sí → T046** |
| `cls-analisis` | failure (registra fallos de producto o de la prueba; ver abajo) | 407 s | 184 s | no |
| `cls-balance` | failure (registra fallos de producto o de la prueba; ver abajo) | 426 s | 197 s | no |
| `cls-controls-chromium` | success | 484 s | 208 s | no |
| `cls-inicio-nosotros` | failure (registra fallos de producto o de la prueba; ver abajo) | 424 s | 198 s | no |
| `cls-inicio-yo` | failure (registra fallos de producto o de la prueba; ver abajo) | 1008 s | 736 s | **sí → T046** |
| `cls-metas` | failure (registra fallos de producto o de la prueba; ver abajo) | 486 s | 204 s | no |
| `cls-plan` | failure (registra fallos de producto o de la prueba; ver abajo) | 495 s | 190 s | no |
| `firefox-cls-1` | success | 488 s | 224 s | no |
| `firefox-cls-2` | success | 639 s | 392 s | **sí → T046** |
| `firefox-cls-3` | success | 596 s | 330 s | no |
| `lab-interaction` | success | 588 s | 324 s | no |
| `webkit-cls-1` | success | 547 s | 240 s | no |
| `webkit-cls-2` | success | 717 s | 428 s | **sí → T046** |
| `webkit-cls-3` | success | 677 s | 356 s | **sí → T046** |
| `webkit-e2e-1` | failure (registra fallos de producto o de la prueba; ver abajo) | 394 s | 90 s | no |
| `webkit-e2e-2` | failure (registra fallos de producto o de la prueba; ver abajo) | 377 s | 75 s | no |

### CLS en Chromium (FR-050)

**EXCEPCIÓN APROBADA para MVP-1** (fundadores, 19 nov 2026, «Excepción MVP-1»; vía el gestor): el residuo de CLS por fuentes
que llegan tarde. Detalle, medida y causa en «Excepciones aprobadas de §15.7», abajo. Los tramos que siguen en rojo solo por él
quedan como **«rojo por excepción aprobada»**; las aserciones no se debilitan.

Laboratorio · API Layout Instability · Chromium, CPU 6× y red lenta (400 ms, 400 kbps). 40 cargas en claro y 10 en oscuro, alternando 390 y 1440. CLS sin redondear.

| Tramo | Run | Cargas | CLS > 0 | Dónde (tema y ancho: cargas) | Máximo | Control 7: coinciden / discrepancias | Rótulo |
| --- | --- | ---: | ---: | --- | ---: | --- | --- |
| `cls-actividad` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 27 | claro 390: 20; claro 1440: 2; oscuro 390: 5 | 0,0017210471322016462 | 50 / 0 | laboratorio · chromium 156.0.8078.4 |
| `cls-analisis` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 27 | claro 390: 18; claro 1440: 2; oscuro 390: 5; oscuro 1440: 2 | 0,0009792307692307693 | 39 / 11 | laboratorio · chromium 156.0.8078.4 |
| `cls-balance` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 26 | claro 390: 20; claro 1440: 1; oscuro 390: 5 | 0,005721249678497942 | 49 / 1 | laboratorio · chromium 156.0.8078.4 |
| `cls-inicio-nosotros` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 27 | claro 390: 20; claro 1440: 2; oscuro 390: 5 | 0,0008104659636488339 | 48 / 2 | laboratorio · chromium 156.0.8078.4 |
| `cls-inicio-yo` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 25 | claro 390: 20; oscuro 390: 5 | 0,0000746565368787591 | 50 / 0 | laboratorio · chromium 156.0.8078.4 |
| `cls-metas` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 28 | claro 390: 20; claro 1440: 2; oscuro 390: 5; oscuro 1440: 1 | 0,0008463437796771131 | 47 / 3 | laboratorio · chromium 156.0.8078.4 |
| `cls-plan` | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) | 50 | 29 | claro 390: 20; claro 1440: 2; oscuro 390: 5; oscuro 1440: 2 | 0,0005943131644375858 | 46 / 4 | laboratorio · chromium 156.0.8078.4 |

### Comparador por fotogramas, por motor y control (FR-051)

**EXCEPCIÓN APROBADA para MVP-1** (fundadores, 19 nov 2026, «Excepción MVP-1»; vía el gestor): el residuo de CLS por fuentes
que llegan tarde. Detalle, medida y causa en «Excepciones aprobadas de §15.7», abajo. Los tramos que siguen en rojo solo por él
quedan como **«rojo por excepción aprobada»**; las aserciones no se debilitan.

Método (§3.2) en los tres motores: suma de `offsetLeft`/`offsetTop` por la cadena de `offsetParent` (método principal). Controles en Inicio · Nosotros (lectura retenida 1,5 s), 10 cargas cada uno; se cuentan los desplazamientos desde el fotograma en que actúa el control (lectura de ejecución 2).

| Motor y versión | Método | 1 | 2 (1 px) | 2 (0,5 px, solo se registra) | 3 | 4 | 4: API = 0 | 5 | 6 | 7 | ¿Fiable? | Run |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.4 | principal | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | discrepancias: analisis 11, balance 1, inicio-nosotros 2, metas 3, plan 4 (ver abajo) | **sí**: controles 1–6, 10 de 10; control 7 explicado con el parcial [44355668184](https://github.com/flashwp3-ctrl/juntia/actions/runs/44355668184) (abajo) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| webkit 27.2 | principal | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | — | 10 de 10 | 10 de 10 | no aplica (sin API) | **sí** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| firefox 157.0 | principal | 10 de 10 | 10 de 10 | 10 de 10 | 10 de 10 | 5 de 10 | — | 5 de 10 | 10 de 10 | no aplica (sin API) | **sí**, tras recalibrar 4–6 midiendo solo el bloque del control (decisión del gestor); confirmado en el parcial [44355668184](https://github.com/flashwp3-ctrl/juntia/actions/runs/44355668184) (`firefox-cls-1` en verde) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

| Ruta | Motor | Cargas | Con desplazamientos | CLS = 0 por fotogramas | Run |
| --- | --- | ---: | ---: | --- | --- |
| a1 | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| a2 | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| a4 | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| inicio-yo | webkit 27.2 | 15 | 0 | sí. **NO VALE (PR B):** medía el estado de error de la ruta, no la ruta; ver la nota de WebKit en «Lectura del punto de control» | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| inicio-nosotros | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | webkit 27.2 | 15 | 0 | sí. **NO VALE (PR B):** medía el estado de error de la ruta, no la ruta; ver la nota de WebKit en «Lectura del punto de control» | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| balance | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| plan | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| analisis | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| metas | webkit 27.2 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| a1 | firefox 157.0 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| a2 | firefox 157.0 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| a4 | firefox 157.0 | 15 | 0 | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| inicio-yo | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| inicio-nosotros | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| balance | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| plan | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| analisis | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| metas | firefox 157.0 | 15 | 8 | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

### INP (FR-052)

Laboratorio · Chromium, CPU 4×. Por variante y ancho, la peor de 10 interacciones.

| Variante | Ancho | CPU | Interacciones | INP abrir | INP guardar | < 200 ms | Run |
| --- | --- | --- | ---: | ---: | ---: | --- | --- |
| privado | 390 | 4× | 10 | 184 ms | 256 ms | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| privado | 1440 | 4× | 10 | 248 ms | 264 ms | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| compartido | 390 | 4× | 10 | 168 ms | 112 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| compartido | 1440 | 4× | 10 | 256 ms | 80 ms | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| con meta | 390 | 4× | 10 | 128 ms | 112 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| con meta | 1440 | 4× | 10 | 160 ms | 64 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

**Sobre el candidato** (run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127), tramo `lab-interaction`, `inp-release.jsonl` del artefacto `release-lab-interaction`; laboratorio · Chromium, CPU 4×, la peor de 10 interacciones). La tabla de arriba es la del punto de control.

| Variante | Ancho | INP abrir | INP guardar | < 200 ms |
| --- | --- | ---: | ---: | --- |
| privado | 390 | 152 ms | 112 ms | sí |
| privado | 1440 | 136 ms | 112 ms | sí |
| compartido | 390 | 128 ms | 56 ms | sí |
| compartido | 1440 | 144 ms | 64 ms | sí |
| con meta | 390 | 128 ms | 56 ms | sí |
| con meta | 1440 | 184 ms | 72 ms | sí |

**SC-006: PASS** sobre el candidato, con un máximo de 184 ms (con meta a 1440, al abrir).

### LCP (FR-054)

| Ruta | Ancho | Condiciones | Cargas | Mediana | Máximo | Rótulo | Run |
| --- | --- | --- | ---: | ---: | ---: | --- | --- |
| inicio | 390 | 4G emulado (150 ms, 1,6 Mbps / 750 kbps); CPU 4× | 10 | 944 ms | 1200 ms | laboratorio · chromium 156.0.8078.4 | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| inicio | 1440 | sin emulación; CPU sin emulación | 10 | 434 ms | 520 ms | laboratorio · chromium 156.0.8078.4 | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | 390 | 4G emulado (150 ms, 1,6 Mbps / 750 kbps); CPU 4× | 10 | 920 ms | 1032 ms | laboratorio · chromium 156.0.8078.4 | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | 1440 | sin emulación; CPU sin emulación | 10 | 242 ms | 292 ms | laboratorio · chromium 156.0.8078.4 | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

**Sobre el candidato** (run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127), `release-lcp.jsonl`; laboratorio · chromium 156.0.8078.4, 10 cargas):

| Ruta | Ancho | Condiciones | Mediana | Máximo |
| --- | --- | --- | ---: | ---: |
| inicio | 390 | 4G emulado (150 ms, 1,6 Mbps / 750 kbps); CPU 4× | 928 ms | 948 ms |
| inicio | 1440 | sin emulación | 332 ms | 368 ms |
| actividad | 390 | 4G emulado; CPU 4× | 892 ms | 924 ms |
| actividad | 1440 | sin emulación | 152 ms | 184 ms |

Todas las medianas ≤ 2,5 s.

### GoalStack con 6 metas (FR-053; D3)

Criterio de D3: ≥ 95 % de fotogramas en ≤ 18,2 ms y ninguno > 50 ms. CPU 4×, movimiento activo. A 390, deslizamiento táctil por CDP y Tab; a 1440, hover y foco de las cartas del abanico (tres visibles).

**EXCEPCIÓN APROBADA (fundadores, 18 nov 2026, «Excepción MVP-1»; vía el gestor):** el primer deslizamiento de la pila a 390
no cumple D3 por un solo fotograma lento, y se acepta para MVP-1. La pila **no** pasa a lista. Se revisa cuando se trate la
precarga en F02.

| Medida (PR B) | Primer deslizamiento a 390 | Primer hover a 1440 | Run |
| --- | --- | --- | --- |
| Antes (punto de control) | 93,5 %, fotograma de 199,9 ms | 89,5 %, 66,6 ms | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| Con el PR B (`7f48c7c`: hover sin estado de React, capas precalentadas) | 97,5 %, 66,7 ms | 100 %, 16,8 ms | [44425161264](https://github.com/flashwp3-ctrl/juntia/actions/runs/44425161264) |
| Con la atribución LoAF del arnés (`64f92e5`) | 97,7 %, **85 ms** | 100 %, 16,8 ms | [44437546506](https://github.com/flashwp3-ctrl/juntia/actions/runs/44437546506) |

**Causa** (Long Animation Frames, solo en la prueba): en ese fotograma, 71 ms de render de React (planificador,
`MessagePort.onmessage`) y 10 ms del `IntersectionObserver` con el que el `<Link>` de Next vigila los enlaces visibles para la
precarga por viewport. Ningún `touchstart` ni `fetch` en él. Del segundo al sexto deslizamiento, 100 % y 16,8 ms.

| Animación | Ancho | % en ≤ 18,2 ms | Fotograma más largo | Pasa | Run |
| --- | --- | ---: | ---: | --- | --- |
| hover carta 1 | 1440 | 89,5 % | 66,6 ms | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| hover carta 2 | 1440 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| hover carta 3 | 1440 | 95 % | 33,3 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| foco carta 1 | 1440 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| foco carta 2 | 1440 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| foco carta 3 | 1440 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 1 | 390 | 93,5 % | 199,9 ms | **no** | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 2 | 390 | 97,5 % | 50 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 3 | 390 | 97,6 % | 33,3 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 4 | 390 | 97,6 % | 33,4 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 5 | 390 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| deslizar con el dedo 6 | 390 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| teclado: Tab por la pila 1 | 390 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| teclado: Tab por la pila 2 | 390 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| teclado: Tab por la pila 3 | 390 | 100 % | 16,8 ms | sí | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

**Sobre el candidato** (run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127), `release-goalstack.jsonl`; CPU 4×, chromium 156.0.8078.4). 13 de 15 animaciones cumplen D3; **2 no**:

| Animación | Ancho | % en ≤ 18,2 ms | Fotograma más largo | Fotograma largo atribuido (LoAF) | Pasa |
| --- | --- | ---: | ---: | --- | --- |
| hover carta 1 | 1440 | 92,7 % | 49,9 ms | uno de 155 ms, 148 ms en `MessagePort.onmessage` | **no** |
| deslizar con el dedo 1 | 390 | 93,9 % | 166,7 ms | uno de 184 ms, 163 ms en `#document.onpointerdown`; tarea larga de 169 ms | **no** |

Las repeticiones 2 a 6 del deslizamiento, las cartas 2 y 3 del hover, el foco y el Tab cumplen.

- **El primer deslizamiento a 390** es el caso de la EXCEPCIÓN APROBADA del 18 nov 2026 (arriba). Medía entonces un fotograma
  de ~85 ms, y hoy de 166,7 ms: el valor casi se dobla. La causa es la misma que la del hover (abajo), y lo cubre también la
  excepción del 2 dic 2026.
- **El primer hover a 1440** no lo cubría la excepción del 18 nov. El PR B lo había dejado en 100 % y 16,8 ms (run 44425161264);
  en el candidato vuelve a no cumplir, por el porcentaje (92,7 % < 95 %), sin ningún fotograma de más de 50 ms en la medida del
  arnés.
- **Causa (sesión de diagnóstico del gestor, 2 dic 2026; iteración local contra `juntia-dev`, no evidencia de gate):** la primera
  interacción del arnés llega antes de que termine la hidratación de la página, que con CPU 4× ocurre entre 150 y 400 ms después
  de pintar. React 19 la fuerza con un render síncrono de unos 170–250 ms, y eso explica los 148 ms en `MessagePort.onmessage`
  y los 163 ms en `#document.onpointerdown`. Con la página ya hidratada, el mismo hover no tiene ninguna tarea larga. No hay
  corrección en la app sin tocar el diseño: Suspense por carta empeora los deslizamientos.
- **Cerrado con excepción aprobada** (004-T054): los fundadores, el 2 dic 2026, ante la pregunta «¿excepción y MVP-2, o cambiar el
  método de prueba?», respondieron «Excepción + MVP-2 (Recomendado)». La excepción está en «Excepciones aprobadas de §15.7» y la
  hidratación, en la lista de MVP-2 (T101, fila 11). El candidato sigue siendo `2a99a3e`. *Constancia:* decía «Queda abierto»,
  con «Corregirlo antes» y una corrección en un PR de código, decisión que los fundadores sustituyeron el mismo día.

### Listas largas (FR-043)

| Vista | Ancho | Tema | Filas | Solapes | Scroll horizontal | «Cargar más» y total | Run |
| --- | --- | --- | ---: | ---: | --- | --- | --- |
| actividad | 390 | claro | 618 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de aportes | 390 | claro | 120 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de presupuesto | 390 | claro | 40 | 0 | no | 40 de 40 versiones | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | 1440 | claro | 618 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de aportes | 1440 | claro | 120 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de presupuesto | 1440 | claro | 40 | 0 | no | 40 de 40 versiones | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | 390 | oscuro | 618 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de aportes | 390 | oscuro | 120 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de presupuesto | 390 | oscuro | 40 | 0 | no | 40 de 40 versiones | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| actividad | 1440 | oscuro | 618 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de aportes | 1440 | oscuro | 120 | 0 | no | no existe: la lista llega entera (paginador del servidor) | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |
| historial de presupuesto | 1440 | oscuro | 40 | 0 | no | 40 de 40 versiones | [44349192421](https://github.com/flashwp3-ctrl/juntia/actions/runs/44349192421) |

Capturas PNG (datos sembrados) en el artefacto `release-lab-interaction`; las revisan los fundadores con las de T054 (N2).

**Sobre el candidato** (run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127), `release-long-lists.jsonl`): las mismas 12 filas, con 0 solapes y sin scroll horizontal. Actividad tiene 628 filas; el historial de aportes, 120, y el de presupuesto, 40.

**Revisión de los fundadores (T054):** revisaron las 12 capturas de ese artefacto (`release-long-lists`, 390 y 1440 px, claro y
oscuro): «OK, las capturas están bien» (los fundadores, 2 dic 2026, vía el gestor). **Desviación, tal cual:** las capturas son las del arnés del runner (T027), no de la app local contra
`juntia-dev`. `seed-long-lists.mjs` no se ejecutó en `juntia-dev` y las PNG están en el artefacto del run, no en `evidence/`.

**Ratificación de la equivalencia (F132-10):** el literal anterior acredita la revisión visual, no la sustitución del procedimiento.
A la pregunta con el texto propuesto en la revisión, los fundadores respondieron el 2 dic 2026 «Sí, aprobamos». Texto aprobado:
«Sí, aprobamos cerrar T054 por equivalencia con las doce capturas y las comprobaciones automáticas del runner del candidato, sin repetir la siembra ni las capturas contra juntia-dev. Registrar la desviación y mantener los criterios de FR-043.» Así, T054 se cierra por equivalencia aprobada: N2 contra `juntia-dev` no se ejecutó, como
desviación registrada, y los criterios de FR-043 se mantienen.

### Lectura del punto de control (T049)

Hechos del run 44349192421; las decisiones sobre ellos son del gestor y, si hace falta, de los fundadores (T047, T048, T055).

- **WebKit 27.2: fiable.** Los seis controles dan 10 de 10, y las diez rutas dan «CLS = 0 por fotogramas» (15 cargas cada una).
  **Corrección del PR B (parcial [44441922501](https://github.com/flashwp3-ctrl/juntia/actions/runs/44441922501); decisión del gestor
  del 19 nov 2026):** las medidas de WebKit en **Inicio · Yo y Actividad no valen**. Con la pareja sembrada, la retención de
  `transactions` bloquea también el layout de (app) (`couple_expenses`): no se pinta el esqueleto y la carga termina en el
  estado de error de la ruta. Con la clasificación nueva del comparador, 15 de 15 cargas de cada ruta salieron «inválidas por el
  arnés (R5)» también al repetir; los «0 desplazamientos» de esta fila medían ese estado. Desde `db55699`, Firefox y WebKit
  miden esas dos rutas con una cuenta sin pareja (contrato del comparador §6); la parte compartida queda medida en Chromium
  (FR-050, sin retención).
- **Firefox 157: los controles 4 y 5 dan 5 de 10.** No falla el método con las transformaciones: el bloque de cada control
  no cambia de posición en ningún fotograma de las 20 cargas (`positions: 1`), y las 10 cargas a 1440 pasan. Las 10 que
  fallan son todas a 390. En ellas, nodos de la app que después salen del DOM se desplazan 10 px en x en el primer par de
  fotogramas, que coincide con el fotograma en que actúa el control. Es el mismo desplazamiento de 10 px que aparece en
  Firefox a 390 en las siete rutas con sesión (8 de 15 cargas cada una, las de 390), junto a otro de 1 px de una etiqueta de
  la barra inferior. Por eso no es el caso de T047 («`offsetTop` no coherente con su layout en los controles 4 a 6»).
  **Decisión del gestor (18 nov 2026):** el método es fiable en Firefox; los controles 4 a 6 se recalibran midiendo solo el
  bloque del control (`cls-frames.capture.ts`, `ownShifts`), sin T047 ni T048. El desplazamiento de 10 px es un hallazgo de
  producto en Firefox para el PR B. Hipótesis del gestor para que el PR B la compruebe primero: la barra de scroll clásica
  de Firefox, que aparece cuando el contenido pasa del alto de la ventana; candidato, `scrollbar-gutter: stable` en `html`.
  Se confirma con un parcial de `firefox-cls-1`.
- **Chromium 156: control 7 con discrepancias.** Análisis 11, Plan 4, Metas 3, Inicio · Nosotros 2, Balance 1; Actividad e
  Inicio · Yo, 0. Casi todas son «API > 0 y fotogramas = 0» (Análisis 9 de 11; Plan y Metas, todas): la API ve CLS que el
  comparador no ve dentro de su ventana. El artefacto no guarda cuándo ocurre cada desplazamiento de la API, así que hoy no
  se puede saber si cae fuera de la ventana (antes del esqueleto o después del primer fotograma final) o si el comparador no
  lo ve. Por contrato, con dos o más sin explicar, el método no es fiable en Chromium. **Decisión del gestor (18 nov 2026):**
  el arnés registra el instante de cada desplazamiento de la API (`startTime`) frente a la ventana del comparador
  (`antes`, `dentro`, `después`, con un fotograma de margen) y calcula también la concordancia dentro de la ventana
  (`concordanciaEnVentana`). Se relanzan solo los tramos `cls-*` para explicar las discrepancias.
- **Producto, FR-050: CLS > 0 con la API en las siete rutas**, sobre todo a 390 (entre 25 y 29 de 50 cargas por ruta;
  máximo 0,0057 en Balance). **La causa principal es común a las siete rutas:** según la API, un `DIV` se desplaza −4 px en x
  con el mismo valor (7,5·10⁻⁵) en 23 a 25 de las cargas a 390 de cada ruta (en Inicio · Yo, es la única fuente). Es una
  pieza del shell con CPU 6× y red lenta, no siete CLS distintos. En los fotogramas aparecen además una etiqueta de la barra
  inferior que se mueve 1 px en x y nodos que salen del DOM. Encima de esa causa común, cada ruta tiene sus fuentes propias:
  Análisis y Plan, un `SPAN` −19 px; Balance, filas `TR` 39 px hacia abajo (0,0057); Metas, un `SPAN` −20 px. Hallazgo
  para el PR B. No es un fallo del arnés: el control 4 de Chromium da CLS = 0 con la API en las mismas condiciones del
  comparador, y el grabador no escribe en la página.
- **WebKit E2E (FR-020): 7 fallos en el shard 1 y 4 en el 2.** Navegaciones de `page.goto` interrumpidas por la
  redirección del cliente (`/entrar?volver=…`, `/crear-cuenta?volver=…`); capturas de RSC vacías («RSC del cambio», «RSC en
  Nosotros»); un `toBeFocused`; y un `getByText('ACTIVA')` con dos coincidencias. Según research R3, un fallo solo de WebKit
  se documenta con su salida y lo decide la revisión del PR B, sea de la prueba o del producto; no se marca superado.
- **INP (FR-052): por encima de 200 ms** en privado (390: guardar 256 ms; 1440: abrir 248 ms y guardar 264 ms) y en
  compartido a 1440 (abrir 256 ms). Hallazgo para el PR B.
- **GoalStack (D3): dos animaciones no cumplen**, las dos la **primera** interacción: el primer deslizamiento a 390
  (93,5 %, un fotograma de 199,9 ms) y el primer hover a 1440 (89,5 %, 66,6 ms). Las demás cumplen. El gestor lo lleva a
  los fundadores (decisión 22.2); que falle solo la primera sugiere un arranque en frío que quizá se pueda arreglar antes de
  cambiar la pantalla.
- **LCP y listas largas: cumplen.** LCP con medianas de 242 a 944 ms, todas ≤ 2,5 s. En las 12 vistas de listas largas,
  ningún solape ni scroll horizontal.
- **Parcial [44355668184](https://github.com/flashwp3-ctrl/juntia/actions/runs/44355668184)** (sobre `1167376`, lanzado por
  el gestor con `release_legs`: los nueve tramos `cls-*` y `firefox-cls-1`; facturó 110 minutos):

  | Ruta | Cargas | Discrepancias del control 7 | De ellas, con la API solo **después** de la ventana | Dentro de la ventana |
  | --- | ---: | ---: | ---: | --- |
  | Inicio · Yo (2 mitades) | 50 | 0 | — | 0 |
  | Inicio · Nosotros | 50 | 1 | 1 | 0 |
  | Actividad (2 mitades) | 50 | 0 | — | 0 |
  | Balance | 50 | 6 | 6 | 0 |
  | Plan | 50 | 2 | 2 | 0 |
  | Análisis | 50 | 4 | 4 | 1: aviso de más explicado |
  | Metas | 50 | 2 | 2 | 0 |

  - **Control 7, explicado: el método es fiable en Chromium.** Todas las discrepancias «API > 0, fotogramas = 0» vienen de
    desplazamientos que la API registra **después** del primer fotograma final, fuera de la ventana que el comparador
    compara por contrato (§1, §4). Dentro de la ventana queda una sola, en Análisis (carga 50, oscuro, 1440). Es un aviso
    de más: el comparador vio un `span.sr-only` (texto solo para lectores de pantalla, recortado a 1 px) moverse 59 px, y
    la API no lo cuenta. Queda listada aparte, como prevé el control 7. Cero discrepancias sin explicar.
  - **Los tramos `cls-*` siguen en rojo por producto, no por el arnés.** Las 187 aserciones que fallan son todas
    «CLS = 0» por carga (`expect.soft`); todas las cargas terminaron y no hay ningún otro error. Es el resultado esperado
    hasta el PR B: la causa común del shell (el `DIV` de −4 px a 390) y las fuentes propias de cada ruta.
  - **Firefox:** `firefox-cls-1` en verde con la recalibración (controles 4–6 midiendo solo el bloque del control).
  - **Tiempos:** las mitades de Inicio · Yo y de Actividad midieron 607–639 s (arranque ~270 s y cargas de ~15 s). Se parten
    en **tercios** (`RELEASE_CLS_PART` k/3, sin quitar cargas: 18, 16 y 16), proyectados en ~506–509 s cada uno. **25
    tramos**; un lanzamiento completo se proyecta en unos **213 minutos**.
- **Tramos de más de 600 s (T046):** `cls-actividad`, `cls-inicio-yo`, `webkit-cls-2`, `webkit-cls-3` y `firefox-cls-2`.
  **T046, hecho en el PR A:** `cls-actividad` y `cls-inicio-yo` se parten en `-1` y `-2` (25 cargas cada mitad: 20 en
  claro y 5 en oscuro). `webkit-cls-2` y `webkit-cls-3` se parten en `a` y `b` por rutas (A1, A2 y A4 | Inicio en Yo y en
  Nosotros; Actividad, Balance y Plan | Análisis y Metas). `firefox-cls-2` también, y `firefox-cls-3` (596 s) por simetría
  con WebKit, porque sus conjuntos son los mismos. Ninguna carga se quita. Pasan de 17 a 23 tramos. Los tramos nuevos se miden
  en el paso 2 (T052, I6).
  **Minutos:** el run 44349192421 facturó 176 minutos (todos sus jobs). Con 23 tramos y las duraciones medidas, un
  lanzamiento completo se proyecta en unos 204 minutos (cada tramo partido paga su arranque dos veces). Riesgo: cada mitad
  de `cls-inicio-yo` se proyecta en unos 640 s, porque el arranque (~270 s) no se parte y sus cargas son lentas (~15 s
  cada una, frente a ~4 s en las demás rutas). Lo mide el parcial siguiente; si pasa de 600 s, se vuelve a partir.

### Paso 4c sobre `d99a71e` (T073)

Run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127), `release_lab=true`, sobre el candidato
`d99a71e` (merge del #120), lanzado por el gestor después de 4a (run 46200359724) y 4b (run 46200960499), los dos en verde.
De 25 tramos, 20 en verde y 5 en rojo. Laboratorio · chromium 156.0.8078.4 (CPU 6×, red lenta) y firefox 157.0.

| Tramo | Resultado | Medida | Lectura |
| --- | --- | --- | --- |
| `cls-balance` | **rojo por excepción aprobada** (26.1) | 4/50 cargas: claro 1440, cargas 12, 16 y 20, 0,002633446662808642 (cuatro filas de la tabla de liquidaciones y la sección siguiente bajan 19,5 px); oscuro 390, carga 45, 0,00012672364672364672 (fichas) | Después de la ventana del esqueleto. Los mismos valores que la corrida de la excepción ([44445684478](https://github.com/flashwp3-ctrl/juntia/actions/runs/44445684478)) |
| `cls-plan` | **rojo por excepción aprobada** (26.1, con su precisión del 28 nov 2026) | 2/50: claro 390, carga 27, 0,02501804368471035 (el párrafo «Los presupuestos son opcionales…» pierde una línea y lo de debajo sube 22,5 px); claro 1440, carga 14, 0,00021810699588477366 (un texto que cambia de ancho) | El mismo valor que la corrida de la excepción; los fundadores confirmaron que 0,025018 está dentro del «≤ 0,025» (maestro, decisión 30, «Paso 4c sobre el candidato `d99a71e`») |
| `cls-metas` | **rojo por excepción aprobada** (26.1) | 1/50: claro 390, carga 29, 0,0023147673314339984 (el título de la tarjeta de meta, en Brygada, se corre 29 px en horizontal) | El mismo valor que la corrida de la excepción |
| `firefox-cls-2a` | **rojo por excepción aprobada** (26.1) | A2 `/crear-cuenta` a 390: 8/15 cargas (5 en claro, 3 en oscuro) con desplazamientos de 15–34 px entre los fotogramas 0 y 3, con Brygada sin cargar en el primer fotograma; 0 a 1440 | El mismo 8/15 que el último run del PR B ([44451461265](https://github.com/flashwp3-ctrl/juntia/actions/runs/44451461265)) |
| `webkit-e2e-1` | **rojo, pendiente del PR de pruebas** (autorizado el 28 nov 2026) | 3 pruebas de `access-account.e2e.ts` (`:64`, `:118` y `:184`): «page.goto … is interrupted by another navigation» | Carrera de la prueba con el `router.refresh()` de `ContextView` al hidratar sin la cookie `juntia_context`. Ya había fallado igual en 4 runs anteriores (5 de 14). Se corrige en `routerSettled`; la carrera del lado del producto en Safari va a `docs/BACKLOG_MVP2.md` |

Los otros 20 tramos, en verde: los `cls-*` de Inicio, Actividad y Análisis, `cls-controls-chromium`, `lab-interaction`,
`webkit-e2e-2`, los `webkit-cls-*` y los demás `firefox-cls-*`. Las aserciones y los umbrales no cambian. El paso 4c
queda pendiente de `webkit-e2e-1` sobre el candidato que incluya el PR de pruebas.

### Paso 4 tras el #121 (excepción a T074, solo para el #121)

Excepción única que autorizaron los fundadores el 29 nov 2026 («Sí, autorizado»). El literal, el límite y el procedimiento están en el maestro, decisión 30, «Excepción a T074 para el PR #121». **No cambia T074 para ningún otro PR.** Lo rellena el gestor tras el merge del #121. Si falla cualquier comprobación de equivalencia, esta sección no aplica y se repite el paso 4 completo.

**Resultado (29 nov 2026): el paso 4 queda cerrado en verde sobre el candidato `2a99a3e`, con la excepción.** Todas las comprobaciones de equivalencia pasaron (las hizo el gestor y se repitieron al escribir esta sección, sobre `2a99a3e`). Siguiente: el paso 5 (etiqueta y despliegue), pendiente del «sí» de los fundadores.

**Candidato nuevo:** `main` = `2a99a3e` (2a99a3efe78fa53318930813dbef678c834a1da1, merge del #121). **SHA anterior:** `d99a71e`.

**1. Equivalencia (antes de reutilizar)**

| Comprobación | Comando o método | Resultado |
| --- | --- | --- |
| Lista cerrada de archivos entre `d99a71e` y el `main` nuevo: solo `tests/e2e/fixtures.ts`, `tests/e2e/access-account.e2e.ts`, `docs/JUNTIA_MASTER.md`, `docs/BACKLOG_MVP2.md` y `specs/005-gate-mvp-1/evidence.md` | `git diff --name-only d99a71e 2a99a3e` | **Pasa.** Exactamente los cinco: `docs/BACKLOG_MVP2.md`, `docs/JUNTIA_MASTER.md`, `specs/005-gate-mvp-1/evidence.md`, `tests/e2e/access-account.e2e.ts` y `tests/e2e/fixtures.ts` |
| Identidad de `src/`, `public/`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `package.json`, `package-lock.json`, `supabase/`, `.github/`, `playwright.config.ts`, `scripts/`, `tests/support/` y `tests/integration/support/` | `git diff --stat d99a71e 2a99a3e -- <rutas>`, con las de la izquierda más `tests/a11y` y `tests/evidence` | **Pasa.** Salida vacía: ninguna diferencia |
| Ningún tramo reutilizado ejecuta los módulos cambiados, ni directa ni transitivamente (`tests/a11y/`, `tests/evidence/`, `tests/support/` y los scripts del job `release` no importan `tests/e2e/fixtures.ts` ni `tests/e2e/access-account.e2e.ts`) | Búsqueda en `2a99a3e` de `e2e/fixtures` y `access-account` en `tests/`, `scripts/` y `.github/`, y de los imports de `./fixtures` | **Pasa.** Los importan o los nombran solo las cinco specs de `tests/e2e/`, `tests/dev-target-tools.test.ts`, `tests/ci-command.test.ts` y `scripts/e2e-select.mjs`, que corren en el 4a (y las specs, en `webkit-e2e`). Nada en `tests/a11y/`, `tests/evidence/`, `tests/support/` ni en los scripts del laboratorio |

**2. Ejecutado sobre el `main` nuevo**

De cada workflow nuevo se registra su **`head_sha` efectivo** (`gh run view <run> --json headSha`), y se comprueba que es el candidato autorizado: el SHA nuevo de arriba. Un run cuyo `head_sha` no coincida no cuenta: por ejemplo, si `main` avanzó entre el lanzamiento y la ejecución.

| Paso | Run | `head_sha` efectivo (= candidato) | Resultado |
| --- | --- | --- | --- |
| 4a completo (`gh workflow run ci.yml --ref main`) | [46315090422](https://github.com/flashwp3-ctrl/juntia/actions/runs/46315090422) | `2a99a3e`: coincide | **Verde:** `inputs-guard`, `app`, `db`, `e2e` y `a11y-session` (`evidence` y `release`, omitidos, como corresponde sin entradas) |
| 4c parcial: `webkit-e2e-1` y `webkit-e2e-2` (`-f release_lab=true -f release_legs=webkit-e2e`) | [46315830501](https://github.com/flashwp3-ctrl/juntia/actions/runs/46315830501) | `2a99a3e`: coincide | **Verde.** `webkit-e2e-1`: 31 pasadas (más 1 `@serial`). `webkit-e2e-2`: 11 pasadas, 1 omitida y 1 `@serial` pasada. La omitida es `goals.e2e.ts:413` («pila de metas en móvil…»), con `test.skip(browserName !== "chromium")`: el gesto usa `Input.dispatchTouchEvent` de CDP, solo en Chromium, y su comprobación en dispositivo real queda **pendiente** de FR-070 (el iPhone de los fundadores). Está así desde `97828e2` (PR A) y salió igual en el 4c sobre `d99a71e` (11 pasadas, 1 omitida). Los otros 23 tramos de este run figuran como «success» pero **no se ejecutaron**: `release_legs` los saltó en la selección, sin pruebas en su registro. No cuentan como ejecutados sobre `2a99a3e` |

**3. Evidencia reutilizada del SHA `d99a71e`.** Ejecutada sobre `d99a71e`, **no** sobre el SHA nuevo:

| Paso | Run (sobre `d99a71e`) | Resultado |
| --- | --- | --- |
| 4b, barrido `@sweep` | [46200960499](https://github.com/flashwp3-ctrl/juntia/actions/runs/46200960499) | verde |
| 4c, los otros 23 tramos | [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127) | 19 en verde y 4 «rojo por excepción aprobada» (26.1): `cls-balance`, `cls-plan`, `cls-metas` y `firefox-cls-2a` (arriba, «Paso 4c sobre `d99a71e`») |

**4. Etiqueta del paso 5:** al SHA nuevo `2a99a3e`, una vez que los fundadores den el «sí» al paso 5. La equivalencia, el 4a y los dos `webkit-e2e` ya están en verde.

## Excepciones aprobadas de §15.7 (umbrales del gate)

Son de los fundadores y valen para **MVP-1**; se revisan después. La tercera (2 dic 2026) se añadió en el PR C. Ninguna cambia un umbral ni una aserción: el
laboratorio sigue midiendo y el tramo afectado queda **«rojo por excepción aprobada»**.

| Umbral (§15.7) | Qué no cumple | Medida (laboratorio) | Causa | Decisión | Se revisa |
| --- | --- | --- | --- | --- | --- |
| GoalStack ≥ 55 fps (D3; FR-053) | El primer deslizamiento de la pila a 390 | 97,7 %, un fotograma de ~85 ms ([44437546506](https://github.com/flashwp3-ctrl/juntia/actions/runs/44437546506)); el resto de animaciones cumple | 71 ms de render de React + el `IntersectionObserver` de la precarga por viewport del `<Link>` (LoAF) | Excepción MVP-1, 18 nov 2026; la pila **no** pasa a lista | Con F02 (precarga) |
| GoalStack ≥ 55 fps (D3; FR-053) | «Primera interacción con la pila de metas mientras la página termina de hidratarse»: el primer hover de la carta 1 a 1440 (92,7 %; LoAF de 155 ms, 148 ms en `MessagePort.onmessage`) y el primer deslizamiento a 390 (93,9 %; fotograma de 166,7 ms, antes ~85 ms, con la misma causa) | Run [46201658127](https://github.com/flashwp3-ctrl/juntia/actions/runs/46201658127) (`release-goalstack.jsonl`), CPU 4× | **Motivo:** la hidratación pendiente, no la animación. **Riesgo:** una interacción en los primeros 0,4 s con CPU lenta. **Mitigación:** las repeticiones cumplen D3 (cartas 2 y 3 al 100 %; deslizamientos 2 a 6, entre el 95 % y el 100 %) | **EXCEPCIÓN APROBADA** por los fundadores el 2 dic 2026: «Excepción + MVP-2 (Recomendado)». Los cinco datos de la decisión 12: la verificación (D3, run 46201658127), el motivo, el riesgo, la mitigación y quién y cuándo (los fundadores, 2 dic 2026) | MVP-2 (T101, fila 11) |
| CLS = 0 con esqueleto (FR-050, FR-051) | Fuentes que llegan tarde: texto libre que cambia de corte o de ancho al llegar Onest o Brygada | **Chromium**, CPU 6× y red lenta, 50 cargas por ruta ([44445684478](https://github.com/flashwp3-ctrl/juntia/actions/runs/44445684478)): Plan 4/50, CLS máx. 0,025 (el párrafo «Los presupuestos son opcionales…» a 390); Metas 3/50, 0,0023 (el título de la tarjeta de meta, en Brygada); Balance 3/50, 0,0026 (filas de liquidaciones y fichas). Todo después de la ventana del esqueleto, a ~20–210 ms del primer fotograma final. **Firefox**, por fotogramas ([44451461265](https://github.com/flashwp3-ctrl/juntia/actions/runs/44451461265)): A2 `/crear-cuenta` a 390, 8/15 cargas, el formulario sube 16 px y la etiqueta de aceptación 34 px en el primer pintado | Los respaldos de D-01 igualan el ancho medio, no el de cada cadena; en Firefox, además, el primer fotograma se pinta antes de cargar la fuente y su respaldo local | Excepción MVP-1, 19 nov 2026; **D-01 no cambia** | Después de MVP-1 |

Lo que el PR B sí corrigió de CLS (antes en el punto de control, 23–28 de 50 cargas por ruta en Chromium y 8/15 en Firefox): el
selector Yo/Nosotros, las etiquetas de la barra inferior y las acciones centradas o alineadas a la derecha (cajas de ancho fijo
en em, opción A); las cifras (cara de respaldo sobre Verdana, afinado de D-01); el titular, el botón y los enlaces de A1 en
Firefox. Rutas en verde en el último laboratorio: Chromium Actividad, Análisis, Inicio en Yo y en Nosotros; Firefox y WebKit,
todas salvo A2 en Firefox.

## Tabla de CWV (FR-056)

Llena T103. **Regla: ninguna cifra se rotula «p75».** Lo no medible dice «no medible en p75 real: motivo».

| Métrica | Qué | Dónde | Método | Rótulo |
| --- | --- | --- | --- | --- |
| LCP | Inicio y Actividad, a 390 y 1440, 10 cargas | Runner de CI, candidato (run 46201658127) | PerformanceObserver; a 390 con 4G emulado y CPU 4×, a 1440 sin emulación. Mediana y máximo: Inicio 928 y 948 ms (390), 332 y 368 ms (1440); Actividad 892 y 924 ms (390), 152 y 184 ms (1440) | laboratorio · chromium 156.0.8078.4 |
| INP | Abrir Anotar y guardar, privado, compartido y con meta, a 390 y 1440 | Igual | La peor de 10 interacciones, CPU 4×; máximo 184 ms; todas < 200 ms | laboratorio · chromium 156.0.8078.4 |
| CLS | Rutas clave con esqueleto | Igual | API de Layout Instability, 50 cargas por ruta, CPU 6× y red lenta: 0, salvo Balance, Plan y Metas, «rojo por excepción aprobada» (26.1) | laboratorio · chromium 156.0.8078.4 |
| CLS | Las mismas rutas | Igual | Comparador por fotogramas: WebKit, todas en 0; Firefox, todas salvo A2 a 390 (8/15, excepción 26.1) | laboratorio · por fotogramas · firefox 157.0 y WebKit (la versión del motor de este run no está registrada; en el punto de control, webkit 27.2) |
| LCP, INP y CLS en p75 real | — | — | — | no medible en p75 real: dos usuarios, sin medición de campo; RUM en MVP-2 (T101, fila 4) |

## S1–S5 (FR-030)

Llenan T006 (primera pasada) y T082 (final). **Decisión 31.4:** las dos son del gate de apertura al público (nivel C); no
se llenan para declarar MVP-1.

## Criterios del handoff (FR-034)

Llena T082. **Decisión 31.4:** el recorrido humano es del nivel C; la parte de CI ya está en el paso 4.

## Exportación (FR-060, V10)

> **V10 dividida (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31).** A la pregunta «¿Dividen V10: exportar el gasto ficticio en A y la exportación con datos reales en B?», los fundadores respondieron, literal,
> «Sí, dividir V10». En el nivel A, cada fundador registra aquí, dentro de V3, que JSON y CSV se descargan y traen su gasto
> ficticio antes de eliminarlo. El bloque G de la sesión de FR-013 en `juntia-dev` acredita solo lo que se dice abajo, y el
> contenido por tipo lo cubren las pruebas automatizadas, salvo los dos huecos (F131-32).
> La exportación completa con datos reales queda «TRASLADADA (decisión 31) — uso real (nivel B)» y no se da por superada.

| Fundador | Descarga JSON y CSV | Trae el gasto ficticio | Fecha |
| --- | --- | --- | --- |

**Lo que acredita el bloque G de la sesión de FR-013 (F131-32).** Solo tres cosas:

- las **4 exportaciones descargadas**, JSON y CSV de las dos cuentas de prueba: 11.316 y 5.217 bytes una, y 10.039 y 4.642
  la otra;
- **0 marcas privadas de la otra cuenta** en los 4 archivos;
- la **búsqueda cruzada** en Actividad: «Nada coincide».

Los archivos no se conservaron, porque la carpeta temporal se vació, así que no hay recuentos por tipo. **El bloque G no
comprobó el contenido por tipo.**

**El contenido por tipo, en las pruebas automatizadas de exportación** (corren en el CI del candidato, paso 4a):

| Tipo | Prueba | Qué comprueba |
| --- | --- | --- |
| Movimientos privados: gastos e ingresos | `tests/integration/export.test.ts`, «JSON: la estructura del contrato, importes como texto y nada interno, anulado ni ajeno» y «CSV: RFC 4180 con BOM…» | Todos los movimientos activos propios, con sus campos, el ingreso «Reembolso EPS», sin anulados ni filas ajenas |
| Exclusión de lo privado del otro | `export.test.ts`, «Tomás solo recibe lo suyo, nunca filas de Sara», y `planning-export.test.ts`, «T016» | Ninguna fila, meta ni presupuesto privado del otro |
| Gastos compartidos | `tests/integration/planning-export.test.ts`, «T016: JSON/CSV globales, autorización bidireccional y sin duplicados» | El compartido aparece una vez, en contexto `us`, con sus dos partes, que suman el total |
| Metas | `planning-export.test.ts`, «T016» | La compartida y la personal propia (2), y no la personal del otro |
| Aportes | `planning-export.test.ts`, «T016» | `goal_entries` con los aportes sembrados (≥ 4) |
| Solicitudes de fondos | `planning-export.test.ts`, «T016» | `usage_requests` con la solicitud pendiente (1) |
| Presupuestos | `planning-export.test.ts`, «T016» | El presupuesto propio (1), y no el del otro |
| **Liquidaciones** | **Hueco.** La colección `settlements` está en la estructura (`export.test.ts`) y se recorre sin ids (T016), pero ninguna prueba siembra una liquidación y comprueba su contenido exportado | Se cubre en la exportación con datos reales del nivel B |
| **Retiros de meta** | **Hueco.** Ninguna prueba siembra un retiro y lo comprueba en la exportación | Se cubre en la exportación con datos reales del nivel B |

## Dispositivo

Llenan T004, T007, T008 y las verificaciones del paso 6 (T083–T088, T093). Fila de dispositivo: modelo, versión del
sistema, fecha y commit desplegado.

> **Enmienda del 29 de noviembre de 2026 (decisión 31).** Para declarar MVP-1 solo se llena aquí la comprobación breve
> de V3 en el iPhone (T081). **Ratificación del 1 dic 2026 (F131-25):** el guardado de un gasto desde el iPhone queda
> «TRASLADADA (decisión 31) — uso real (nivel B)». Los fundadores respondieron, literal, «Sí, al nivel B» a la pregunta «¿Aprueban
> que el guardado desde el iPhone pase al nivel B (uso real)?». Se comprueba al empezar el uso real y no se da por
> superado. T007, T083, T085, T086 y T093 se llenan en el periodo de la validación por uso real
> (nivel B); T008, T084, T087 y T088, en el gate de apertura al público (nivel C). T004 (F02) también es del
> nivel B (precisión de los fundadores del 29–30 nov 2026).

## Sesión concentrada de FR-013 en `juntia-dev` (T098)

Sesión del 1 dic 2026 sobre el commit `2a99a3e` (etiqueta `mvp-1-2026-11-29`), registrada desde la nota del gestor
(F131-29). Horas en UTC. No se copian rutas locales, correos ni credenciales.

**Resultado: PASS, ratificado por los fundadores** (1 dic 2026). A la pregunta «¿Dan por PASS FR-013, con los bloques sin líneas y la captura funcionando?», Alejandro respondió, literal, «Sí, PASS». La salvedad sobre los registros de Vercel en producción sigue en el nivel B.

### Montaje

- **Base:** `juntia-dev` reiniciada una vez con el guardia de destino, con las 13 migraciones del candidato y la siembra
  (lista de versiones, abajo).
- **Build y servidor:** `next build` de producción y `next start` en local contra `juntia-dev`. El proceso no recibió la
  clave secreta.
- **Captura:** stdout y stderr completos del `next start` en ejecución, cada línea con su marca. Son 7 líneas, de
  15:02:58Z a 15:06:22Z, y el proceso siguió vivo sin escribir más hasta pararlo después de 15:23:28Z.
- **Cuentas:** dos cuentas de prueba creadas ya verificadas con la API de administración de dev, como en el #104. La pareja
  se formó por la interfaz, y todas las operaciones fueron con sesiones normales de usuario, a 390 y 1440 px.

### Bloques: ventana, operaciones y errores provocados

| Bloque | Ventana | Operaciones | Errores provocados |
| --- | --- | --- | --- |
| A · Acceso y pareja | 15:03:40–15:04:58 | Entrar, primera entrada, invitación aceptada | Contraseña incorrecta, correo de invitación inválido o propio, enlace ya usado |
| B · Yo | 15:05:32–15:07:08 | Gasto privado con nota y comercio ficticios, ingreso, Deshacer, editar, eliminar | Montos 0, desbordado y no numérico; doble toque; reenvío con la misma clave de idempotencia; recurso ajeno; sesión caducada |
| C · Nosotros | 15:07:34–15:11:05 | 50/50, 70/30, por importe, edición y eliminación por la otra persona, Mover a Pareja con Deshacer | Porcentaje e importe que no suman; edición concurrente |
| D · Balance | 15:11:18–15:11:58 | Liquidaciones parcial y completa, Deshacer, anulación | Importe mayor que el saldo; fecha futura |
| E · Plan | 15:12:21–15:13:29 | Presupuestos personal y compartido, edición, desactivar, exceso | Límites 0 y fuera de rango; conflicto de edición |
| F · Metas | 15:13:54–15:19:07 | Meta compartida y personales, aportes, retiro, gastos con meta: cancelar, rechazar y aprobar con doble toque | Retiros por encima de lo propio; recurso ajeno |
| G · Cuenta y privacidad | 15:19:33–15:23:27 | Exportar JSON y CSV de las dos cuentas; 56 páginas sin marcas privadas del otro; perfil, tema, salir y entrar | Nombre vacío. En los 4 archivos exportados, 0 marcas privadas del otro |

### Búsquedas y recuentos

- **Qué se revisa:** el registro completo, en 15 tramos (los 7 bloques, los 7 huecos y el arranque), más un tramo de cierre
  sin líneas. Cobertura: 7 de 7 líneas, sin huecos.
- **17 búsquedas, todas con 0 coincidencias:**
  - importes: `\$\s?\d`, `amount`, `_minor` y los 38 valores sembrados en 113 variantes;
  - tokens: `eyJ`, `sb_secret`, `sb_publishable`, `Bearer`, y `#t=`, `token`, `password`, `contrase`, `cookie`, `sb-`;
  - correos: el patrón genérico y los dos sembrados;
  - las contraseñas sembradas y la incorrecta;
  - notas y descripciones sembradas;
  - comercios y categorías;
  - nombres de las cuentas;
  - ids de las cuentas, del gasto privado y de las metas;
  - la referencia de proyecto.
- **Control de patrones: 17 de 17.** Cada búsqueda detecta un ejemplo sintético de lo que busca.

**Por tramo:**

| Tramo | Líneas | Coincidencias |
| --- | ---: | ---: |
| Arranque | 6 | 0 |
| B | 1 (el error provocado `expenses: idempotencyKeyReused`, sin datos) | 0 |
| A, C, D, E, F y G | 0 | 0 |
| Huecos y cierre | 0 | 0 |

PASS en cada tramo y en el total.

### Red del navegador

**7.986 peticiones**, de 15:03:40Z a 15:23:27Z: 7.919 GET y 67 POST, **todas a `localhost:3400`**. No hubo ningún
tercero, ni Supabase desde el navegador. Por bloque: A 335, B 639, C 1.118, D 231, E 322, F 1.717 y G 3.578, más 46 de
exploración.

### Salvedad

- **Hay poco registro, y no es el de Vercel.** `next start` no registra las peticiones, y la app solo escribe en el
  servidor con un `console.error`. Por eso seis de los siete bloques no tienen líneas.
- **La captura está acreditada:** el proceso estuvo vivo toda la ventana y el error provocado del bloque B apareció a su
  hora, sin datos.
- **Lo que esta sesión no prueba:** qué escribe Vercel en producción (rutas con su consulta y estado por petición). Eso
  queda para la revisión repetida durante los 7 días de la validación por uso real, en producción (nivel B).
- **Valoración de los fundadores, ya resuelta:** PASS, por ratificación expresa («Sí, PASS»). La regla «una captura vacía da NO
  VERIFICADO» cubre que la captura no funcione. Aquí funcionó, y lo acreditan tres hechos: las 6 líneas de arranque, el
  error provocado del bloque B registrado en su ventana y el proceso vivo y capturado de principio a fin. Los bloques sin
  líneas son el resultado buscado: la app no escribió nada. *Constancia:* antes de la ratificación, esta línea decía que,
  si un bloque sin líneas se consideraba una captura vacía, el resultado sería NO VERIFICADO.

### Versiones de migración aplicadas en `juntia-dev` (F131-7, F131-18)

**Secuencia real (F131-31):**

1. **Comprobación previa (antes del bloque A, 15:03:40 UTC).** Hubo un **reinicio único** con `npm run db:dev:reset` y
   la guardia de destino, de 15:02:39 a 15:02:51 UTC. Aplicó exactamente las 13 migraciones del candidato («Applying
   migration» × 13) más `supabase/seed.sql`, y su comprobación dio «13 migraciones; esquema tests: true».
2. **Durante la sesión** no hubo ningún otro reinicio ni ninguna migración.
3. **Confirmación posterior (15:26:21 UTC, después de la sesión y antes de devolver `juntia-dev` a Planes).** Una consulta
   de solo lectura, `select version, name from supabase_migrations.schema_migrations order by version`, con
   `default_transaction_read_only=on`, dio **13 filas**, iguales fila por fila en versión y nombre a
`git ls-tree --name-only 2a99a3e supabase/migrations/`. No hay versiones solo en la base ni solo en el repositorio, ni
ninguna de Planes. La lista sale de `git ls-tree` sobre `2a99a3e`; `juntia-dev` no se volvió a consultar, porque ya está
con Planes.

| # | Versión | Nombre |
| --- | --- | --- |
| 1 | `20261105000100` | `foundation` |
| 2 | `20261105000200` | `controlled_tables` |
| 3 | `20261105000300` | `money_functions` |
| 4 | `20261106000100` | `couple_foundation` |
| 5 | `20261106000200` | `shared_money_tables` |
| 6 | `20261106000300` | `couple_functions` |
| 7 | `20261106000400` | `shared_money_functions` |
| 8 | `20261107221547` | `budgets` |
| 9 | `20261107221552` | `goals_tables` |
| 10 | `20261107225953` | `goal_functions` |
| 11 | `20261107230952` | `goal_funding` |
| 12 | `20261110120000` | `goal_last_contribution` |
| 13 | `20261122120000` | `categories_office_clothing` |

## Ensayo del borrado de cuenta en `juntia-dev` (V15, T053)

Resultados del gestor del 2 dic 2026, desde su nota, sin claves, correos, rutas locales ni el identificador del proyecto.
Solo `juntia-dev`, siempre a través del guardia de destino; **producción no se tocó**. Datos ficticios (`@seed.test`). Las
personas aparecen con el hash corto de `run.mjs`: los 8 primeros caracteres hexadecimales del sha256 del UUID. Sin push,
PR ni CI: según ADR-011 §9.8 es una revisión humana del procedimiento (contrato [account-deletion.md](contracts/account-deletion.md) §7), no evidencia de
CI.

**Resultado: las tres corridas dan lo que exige T053.** Las dos personas de la pareja y la persona sola terminan en
`verified`, el manifiesto sin confirmaciones se rechaza y `--abort` desde `locked` deja a su persona desbloqueada y con
sus datos intactos. Hay una desviación en la espera de los tokens, aprobada por los fundadores (abajo).

### Código, reinicio y migraciones

- **Código:** `2a99a3e` (etiqueta `mvp-1-2026-11-29`). `src/`, `supabase/`, `scripts/` y `package.json`, idénticos a
  `main` (`3535a3d`).
- **`db:dev:reset`**, una vez, de 17:14:18Z a 17:14:30Z: `supabase db reset` (CLI 2.121.0; migraciones y
  `supabase/seed.sql`) pasó en 9,35 s; la comprobación posterior pasó en 0,88 s (13 migraciones); total, 10,56 s.
- **Migraciones de `juntia-dev`:** las 13 de `supabase_migrations.schema_migrations`, iguales a las del candidato (la lista,
  en «Versiones de migración aplicadas en `juntia-dev`»).
- **`access_token_lifetime_s` real:** 3600 s (exp − iat del JWT de acceso de un usuario temporal de `juntia-dev`;
  `expires_in` = 3600). El usuario de medida se borró de Auth en el mismo paso.

### Siembra y recuentos antes

Pareja `1ab64150` + `96a01a28` con el conjunto dorado (un gasto con meta cuya solicitud de uso aprobó la pareja, un void de
aporte y un gasto movido a la pareja); persona sola `5a570bfd`; tercera persona para `--abort`, `fded357a`.

| Alcance | Total | Detalle distinto de cero |
| --- | ---: | --- |
| pareja | 125 | groups 1, budgets 3, profiles 2, audit_events 25, transactions 18, group_members 2, savings_goals 2, budget_versions 4, group_invitations 1, goal_ledger_entries 27, idempotency_records 21, goal_usage_allocations 2, transaction_allocations 16, goal_usage_confirmations 1 |
| sola | 28 | profiles 1, audit_events 9, transactions 9, idempotency_records 9 |
| abort | 28 | profiles 1, audit_events 9, transactions 9, idempotency_records 9 |

`auth.users`: 4. `check-invariants.sql` antes de las corridas: `check-invariants: ok`.

### Corridas

| Corrida | `request_id` | Personas | Secuencia de estados | Recuentos después | Salida |
| --- | --- | --- | --- | --- | --- |
| Manifiesto con huellas válidas **sin confirmaciones** | `f9996e53` | la pareja | ninguna | sin cambios (la pareja corrió después sobre los mismos 125) | 17:15:27Z: «manifest: falta confirmations[]», exit 1; sin estado, sin ban ni lock |
| Pareja, espera real de 3600 s | `47100144` | `1ab64150`, `96a01a28` | `planned` 17:15:47Z → espera de 3600 s → `locked` 18:15:50Z → `data_deleted` 18:16:01Z → `auth_deleted` 18:16:02Z → `verified` 18:16:03Z | 0 en las 16 tablas | exit 0; `check-invariants.sql` corre dentro de la fase 1, que pasó |
| Persona sola, espera de 60 s (desviación) | `db5ecf84` | `5a570bfd` | `planned` 18:16:10Z → espera de 60 s → `locked` 18:17:11Z → `data_deleted` 18:17:20Z → `auth_deleted` 18:17:21Z → `verified` 18:17:22Z | 0 en las 16 tablas | exit 0 |
| `--abort` desde `locked`, espera de 60 s (desviación) | `c67673ed` | `fded357a` | `planned` 18:17:28Z → `locked` 18:18:29Z → `aborted` 18:18:34Z | `null` (el abort no toca datos); la persona conserva sus 28 filas | `--abort`, exit 0 |

**Cómo se llegó a `locked` por la CLI**, tal cual: durante la espera de los tokens (el estado ya tenía
`tokens_wait_until`), a las 18:17:30Z el gestor insertó en `juntia-dev` un registro de idempotencia pendiente de esa persona
(`action='create_transaction'`, `request_fingerprint='v15-cambio-durante-locked'`), que simula una escritura iniciada
durante el bloqueo. En la fase 1, `run.mjs` comparó el alcance con el plan y se detuvo **antes** de la fase 1, sin marcar
`phase1_started` («phase1: el alcance cambió desde el plan (recuentos distintos): se detiene antes de la fase 1»; exit 1 a
las 18:18:33Z), con el estado en disco en `locked`. Después del abort, la persona tenía 29 filas (las 28 sembradas y el
registro provocado). El gestor borró el registro provocado y el recuento final volvió a 28, el sembrado.

### Comprobación de Auth (`auth.admin.getUserById`, tras las tres corridas)

| Persona | Resultado |
| --- | --- |
| pareja `1ab64150` | ausente (404) |
| pareja `96a01a28` | ausente (404) |
| sola `5a570bfd` | ausente (404) |
| abort `fded357a` | existe; `banned_until`, ninguno (desbloqueada) |

`auth.users`: 4 → 1, queda solo la persona del abort. `check-invariants.sql` después: `check-invariants: ok`.

### Desviación aprobada por los fundadores: espera de 60 s en «sola» y «abort»

- **Literal de los fundadores** (2 dic 2026, vía el gestor): «pero para q esperar ese token si nadie lo va a usar solo una
  tarea de sanidad despues pero esta bloqueando el desarillo casi 3 horas».
- **Qué cambió:** `access_token_lifetime_s = 60` en los manifiestos de «sola» y «abort», antes de su primera corrida (sin
  archivo de estado, así que no se alteró ningún plan fijado). La pareja esperó los 3600 s reales sin interrupción.
- **Por qué:** datos ficticios y sin uso concurrente; ningún token de esas personas estaba en uso, y la espera solo cubre
  tokens ya emitidos.
- **Alcance:** solo este ensayo en `juntia-dev`. **No cambia el contrato:** un borrado real espera la vida real del token.

### Cierre y estado de `juntia-dev`

- **`dev:unlock`** a las 18:19:20Z: «No hay bloqueo de juntia-dev» (ningún `run.mjs` dejó el lock tomado).
- **Estado final:** el esquema del candidato (13 migraciones, **sin las de Planes**), `supabase/seed.sql` y la persona del
  abort con sus 28 filas, en Auth y sin ban.
- *Constancia:* **Precondición pendiente:** `juntia-dev` queda **sin las migraciones de Planes**, porque el reinicio se hizo con el código
  candidato. Hay que restaurarlas antes del despliegue de Planes y antes de V16 (T104a), que exige `juntia-dev` con las
  mismas migraciones que producción.
- **Estado actual (2 dic 2026):** el gestor aplicó en `juntia-dev` `20261130120000_outings` y
  `20261130120100_outings_move_to_pair`. `juntia-dev` queda con 15 migraciones, las mismas que producción, con las tablas,
  las vistas y la firma de `reclassify_to_shared` verificadas.
- **Desviación temporal:** la precondición pedía restaurarlas **antes** del despliegue de Planes, y se hizo **después** del
  merge del PR B (#130), el mismo 2 dic 2026. El estado actual es el correcto. Antes de V16 (T104a) se vuelve a comprobar que
  el esquema de `juntia-dev` es equivalente al de producción.

### No verificado o fuera de alcance

- El respaldo previo al borrado: en `juntia-dev`, `backup: null`.
- La espera real de 3600 s para la persona sola y para el abort (desviación aprobada).

## Antes del uso con datos reales (decisión 31, precisiones del 1 y del 2 dic 2026)

**Enmienda del 11 dic 2026 (maestro, decisión 34.28):** el uso con datos reales empieza cuando la 008 esté aceptada y en
producción, y no tras los siete bloques. Solo cambia la condición de los bloques: **todas las filas de esta tabla** siguen exigiéndose antes
del primer dato real, sin quitar ninguna (V3 con la parte A de V10, FR-067 y V16 incluidas), además de T092. La
revisión de registros de FR-013 sigue en el nivel B. El texto de abajo se conserva
como constancia.

**Pendiente.** Llenan T079 (la copia) y T097 (V14, la restauración real) antes del primer dato real en producción. Hoy
son precondición de T094. Registran el **SHA y el esquema vigentes** en ese momento (F131-8), el manifiesto y el log de la
restauración, sin datos. No es parte de la checklist de declaración (F131-9).

**Desde el 2 dic 2026 (F132-3):** también V3 con la parte A de V10, V11, V12, la cadencia de copias, «Mi cuenta →
Privacidad» y V16. Esta tabla es la salida efectiva de cada una; las casillas de la checklist §3, §4 y §7 son
constancia. Cada fila registra el **SHA y el esquema vigentes** cuando se hace, con Planes y sus migraciones, no los de
`2a99a3e` (F132-4). T094 exige todas las filas cerradas.

*Constancia:* **Precondición (2 dic 2026, tras V15):** `juntia-dev` quedó con las 13 migraciones del candidato, **sin las de Planes**.
Hay que restaurarlas antes del despliegue de Planes y antes de V16 («Ensayo del borrado de cuenta en `juntia-dev`»).

**Estado actual (2 dic 2026):** el gestor aplicó en `juntia-dev` `20261130120000_outings` y
`20261130120100_outings_move_to_pair`: 15 migraciones, las mismas que producción, con las tablas, las vistas y la firma de
`reclassify_to_shared` verificadas. **Desviación temporal:** se hizo después del merge del PR B (#130), no antes del
despliegue de Planes, como pedía la precondición. V16 sigue pendiente, en su fila, y antes de hacerla se vuelve a comprobar la
equivalencia del esquema de `juntia-dev` con producción.

*15 dic 2026:* esa nueva comprobación de `juntia-dev` ya no aplica. Por la decisión 49 (P1, variante b), V16 se hizo en el
arnés local, sin Supabase, y la equivalencia se acredita por archivo (fila V16 y su detalle, abajo). El párrafo de arriba se
conserva como constancia.

**Estado al 15 dic 2026 (plan de habilitación, decisión 49).** Las filas siguen el orden de la 49.2. Lo que hizo el gestor
a pedido de los fundadores se registra **como hecho por el gestor por decisión de los fundadores**, no como una verificación
humana. Las filas marcadas `[PENDIENTE]` tienen sus campos a llenar y no se dan por hechas. Sobre la sesión en los
teléfonos, los fundadores le dijeron al gestor, literal: «todo salió bien». Todavía no dieron los detalles, y no consta a
qué pasos se refiere, así que esa frase **no cierra ninguna fila**. Después llegaron los primeros detalles, de un fundador: el teléfono 1 todavía no pasa (fila de V3 en los teléfonos).

| Verificación | Tarea | Condición de cierre | SHA y esquema vigentes | Fecha | Resultado |
| --- | --- | --- | --- | --- | --- |
| Copia cifrada | T079 | La copia existe y `backup.sh` pasa la comprobación de migraciones | Scripts del #199; producción en la etiqueta `db-prod-2026-12-14-proyecciones`, 32 migraciones | 15 dic 2026 | **hecho**: `COPIA LISTA` (modo production, referencia `db-prod-2026-12-14-proyecciones`); detalle abajo |
| V14 · restauración real | T097 | Restauración limpia, `check-invariants.sql` y manifiesto, sin datos | El mismo; destino A (decisión 47) | 15 dic 2026 | **hecho** sobre el esquema de 32 migraciones: `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`; detalle abajo. No acredita la migración de C1 (49.4) |
| V14 · copia y restauración del esquema definitivo | T079, T097 (49.4) | Copia y restauración nuevas tras C1, con `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA` | Producción en la etiqueta `db-prod-2026-12-15-update-credit`, **33 migraciones** (49.3); destino A (decisión 47) | 15 dic 2026 | **hecho**: `COPIA LISTA`, `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`; detalle abajo. *22 dic 2026:* producción tiene 34 migraciones (`db-prod-2026-12-21-domicilios`), y esta copia no contiene la 34. **No se repite antes de T092** (decisión 58, literal «Aceptamos no repetirla»; excepción a la 49.4, solo para esa migración): el `restore-drill` del gate del #216 (run 50961608654) pasó con ella, y `backup-manifest.sh` compara contra la etiqueta `db-prod-*`, sin un número fijo. *Constancia:* decía «Es criterio del gestor, no decisión de los fundadores» |
| PWA básica instalable | Decisión 50, ADR-026 | Merge con GO de GPT y despliegue en producción; los criterios de ADR-026 que no dependen de un teléfono | `e2e268a4` (merge del #204); 33 migraciones, sin migraciones nuevas | 15 dic 2026 | **hecho** en `main` y en producción; F204-01 en PASS en local. Lo de los teléfonos (ADR-026 §5.2) va en la fila de V3 en los teléfonos; detalle abajo |
| V12 · vuelta atrás | T091 | Ida y vuelta entre dos despliegues compatibles con el mismo esquema, con sus identificadores y horas; nunca a `2a99a3e` | `25cf57e` (merge del #203) y `e2e268a` (merge del #204); los dos con 33 migraciones | 15 dic 2026 | **PASS**, ejecutado por el gestor con la sesión de la dueña y un «sí» antes de cada paso (P2); detalle abajo |
| V16 · estados extremos en el arnés local, con equivalencia por archivo | T104a | Las siete celdas en PASS o con su fallo registrado, con capturas a 390 y 1440 en los dos temas. Un fallo crítico (dinero, privacidad, pérdida de datos o accesibilidad básica; §12.4) impide empezar el uso real hasta corregirlo y repetir V16 en esa celda; los no críticos van, clasificados, a la lista de MVP-2 (F132-7). *Constancia:* decía «en `juntia-dev`», con las migraciones de `juntia-dev` iguales a producción; la 49 (P1, variante b) lo cambia por el arnés local, sin Supabase, con la equivalencia acreditada por archivo | `e2e268a4`, y la equivalencia con el SHA definitivo `1cbee116` (el que se va a usar con datos reales). Sin base de datos: no aplica la lista de migraciones | 15 y 16 dic 2026 | **hecho**: 6 celdas en PASS y la celda 5 con un **FAIL no crítico** (D1: el `Segmented` del historial, `goal-history.tsx:69`); sin fallos críticos. 44 capturas en `evidence/v16/`; detalle abajo. **Equivalencia con el SHA definitivo `1cbee116`: hecha** (16 dic 2026). Por archivo y con las dependencias compartidas cambian 35 archivos, entre ellos el marco común, así que se repitieron las siete celdas: el mismo resultado (6 PASS y el mismo D1 no crítico), y el saludo largo ya no se trunca. Las 44 capturas de `evidence/v16/` son ahora las de `1cbee116`. **Equivalencia con el SHA definitivo `3aa0f5ed` (merge del #211): hecha** (17 dic 2026). De `1cbee116` a `3aa0f5ed` cambian 15 archivos de la clausura, todos de hojas y diálogos, sin tocar el marco común. Solo la celda 5 está afectada: se repitió y da el mismo resultado (FAIL no crítico por D1), con la hoja nueva (× y pie fijo, decisión 52). Sus 12 capturas en `evidence/v16/` son de `3aa0f5ed`; las demás, de `1cbee116`. **Con el SHA definitivo `5ccaded4` (merge del #212): hecha** (17 dic 2026). Cambian 3 archivos de la clausura; solo la celda 5 está afectada, y repetida da el mismo resultado (D1 no crítico). Las 44 capturas de `evidence/v16/` son ahora las de `5ccaded4`; 36 de ellas son idénticas byte a byte a las de `1cbee116`. `5ccaded4` es provisional: el pase de Impeccable (17 dic 2026) dio 1 BLOQUEA, que corrigió el #213. **Con el SHA definitivo `e8d7a56f` (merge del #213): hecha** (17 dic 2026). Cambian 4 archivos de la clausura y `tokens.css`; la celda afectada, la 5, se repitió con el mismo resultado (D1 no crítico), y las 44 capturas son idénticas byte a byte a las de `5ccaded4`. *Constancia:* decía «`[PENDIENTE]`, `5ccaded4` es provisional: […] Con su merge, el SHA definitivo, se repiten solo las celdas que toque ese PR». **Con el SHA definitivo `b192acd5` (merge del #214): hecha** (17 dic 2026). Cambian 5 archivos de la clausura y ningún CSS, y ninguna celda está afectada; las 44 capturas son idénticas byte a byte a las de `e8d7a56f`. `e8d7a56f` queda como provisional. **Con el SHA definitivo `ac642ee3` (merge del #215): hecha** (21 dic 2026). Cambian 2 archivos de la clausura, que son metadatos del `<head>`; además se revisaron aparte `sw.js` y las pantallas de arranque. Ninguna celda está afectada. `b192acd5` queda como provisional. **Con el SHA definitivo `dca630a2` (merge del #216): hecha** (21 dic 2026). Las celdas 1, 3 y 6 están afectadas por la categoría «Domicilios»; se repitieron con ella en los datos y siguen en PASS. Las otras no cambian. `ac642ee3` queda como histórico. **`[PENDIENTE]`, `dca630a2` es provisional** (22 dic 2026): con el merge del arreglo del teclado (decisión 57) se evalúa otra vez. **Con el SHA definitivo `f35cbff2` (merge del #217): hecha** (22 dic 2026). Solo la celda 5 usa lo que cambia, la hoja; se repitió, también con el agente de usuario de un iPhone, y da el mismo resultado. `dca630a2` queda como histórico. *Constancia:* decía «Sigue `[PENDIENTE]` el pase de Impeccable (en curso): si bloquea, habrá otro SHA». *Constancia:* decía «`[PENDIENTE]`, `1cbee116` es provisional: con el SHA definitivo […] se repite la equivalencia por archivo, solo en las celdas que toque». *Constancia:* decía «`[PENDIENTE]`, la equivalencia con el SHA definitivo: cuando se conozcan los candidatos finales del #207 y el #208, se acredita por archivo, con las dependencias compartidas, y se repiten con el arnés solo las celdas afectadas» |
| V3 · parte en el navegador | T081 | Lo que el navegador de escritorio puede comprobar de V3: la red, Privacidad, 390 y 1440 y la exportación | `e2e268a4`, Vercel «success»; 33 migraciones | 15 dic 2026 | **hecho por el gestor por decisión de los fundadores** (literal: «si hazla»), sin escrituras en producción. Red: un solo dominio. Exportación JSON válida pero **vacía**: no acredita contenido ni la parte A de V10; detalle abajo |
| «Mi cuenta → Privacidad» en producción | T081 (FR-067) | Lo que pedía la casilla trasladada de la checklist §7 | `e2e268a4` | 15 dic 2026 | **hecho por el gestor por decisión de los fundadores**: `account.privacy.deleteHowTo` coincide literal con el texto aprobado. Hallazgo menor (`partnerLater` siempre visible): **corregido** en el #206 (merge `96dd1db0`, 16 dic 2026), en producción; detalle abajo. La comprobación visual con la pareja activa va dentro de V3 en el teléfono, sin un punto nuevo |
| V3 · en los teléfonos de cada fundador (ADR-026 §5.2) | T081 | Cada fundador, en su teléfono: instalar desde Safari (o Chrome en Android) y ver el icono y el nombre; abrir desde el icono sin barra de Safari, con la barra de estado y las áreas seguras bien; entrar y comprobar persistencia entre dispositivos (P3); si la sesión se copia al instalar (iOS 17.2 o superior); modo avión → «Sin conexión», y con red → «Reintentar»; salir | `e2e268a4` y `1cbee116` en el teléfono 1; la repetición y el teléfono 2, sobre `f35cbff2`, el SHA definitivo (merge del #217; anteriores: `dca630a2`, `ac642ee3`, `b192acd5`, `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`) (anotar el SHA servido y que no se fusionó nada durante la prueba) | 15 y 16 dic 2026 (teléfono 1, primeras pasadas); la última pasada, en los dos teléfonos: fecha ___ (confirmada el 29 dic 2026) | **PASS en los dos teléfonos, confirmado por los fundadores el 29 de diciembre de 2026; faltan datos del registro.** El gestor les pasó la lista de 11 pasos (teléfono, icono, arranque, Anotar, «Solo tú»/«Nosotros», «Cómo se pagó», Domicilios, Nueva meta, Yo y Nosotros, Privacidad, «Sin conexión» y «Reintentar», salir y volver a entrar). Literal: «todo esto ya estaba hecho» y, a la pregunta de si pasó todo en los dos teléfonos, «Todo pasó». Los dos son iPhone 17 Pro Max. Es lo que dicen los fundadores; el gestor no lo vio. **Falta anotar:** versión de iOS del teléfono 1 ___ y del teléfono 2 ___, y la fecha ___. `src`, `public`, `supabase` y la configuración de Next son idénticos en `f35cbff2` y en `b8cdd1e7`, lo servido el 29 de diciembre. *Constancia, con la historia de las pasadas anteriores:* decía `[PENDIENTE]`. **V3 · teléfono 1: NO PASA todavía.** Es un iPhone 17 Pro Max, con la app instalada y abierta desde el icono. **Se vio bien:** el icono y el nombre «Juntia» en la pantalla de inicio, la app abre en standalone sin la barra de Safari, y la sesión se ve iniciada. **Hallazgos**, con el literal del fundador: «el icono se ve feo, el menu se corta abajo, cuando voy a ingresar gasto el teclado aparece y no se alcanza a ver el input». (1) La barra inferior queda pegada al borde y las esquinas del teléfono la cortan (área segura inferior). (2) Con el teclado abierto en «Anotar gasto», el campo del monto queda fuera de la vista. Los dos los corrige el #207 (merge `1cbee116`, 16 dic 2026), y se repite la prueba en este teléfono con la lista de V3 del maestro §15.1, sin guardar datos de prueba. *Constancia:* decía «el PR de la sesión `pwa-iphone-fix`, todavía sin número». **V3 · teléfono 1: NO PASA todavía (16 dic, sobre `1cbee116`).** Con la app instalada y en Safari, Alejandro encontró regresiones de movimiento en las hojas, introducidas por el #207: (a) al pasar a Nosotros en «Anotar gasto», el resumen 50/50 tapa el switch Solo tú/Nosotros en Safari, y en la PWA da un brinco la primera vez y deja el hueco en blanco al volver a Solo tú; (b) al cambiar entre Anotar y «Cómo se pagó» hay un salto, como si se cerrara una hoja y se abriera otra; (c) en «Nueva meta», al aparecer el teclado en el campo del objetivo, hay un salto. **La corrección va en un PR aparte, en curso;** después se repite la prueba en este teléfono sobre el SHA de su merge. *17 dic 2026:* las corrige el **#210** (merge `dd62fd79`; sin GPT, por decisión de Alejandro, con dos rondas de revisión de agentes independientes). Viene un **PR 2 de anatomía de hojas** (fundadores, 16 dic 2026, literal: «voy con lo q me recomiendas»), así que **V3 en los teléfonos se hace sobre el merge del PR 2**, el SHA definitivo; `dd62fd79` es provisional. *17 dic 2026:* el PR 2 es el **#211** (merge `3aa0f5ed`, decisión 52), y `3aa0f5ed` es el SHA definitivo. La repetición sigue la lista de V3 del maestro §15.1, que combina el #207, el #210 y el #211, sin guardar datos de prueba. *17 dic 2026, más tarde:* el #212 (merge `5ccaded4`) corrige el rebote lateral de las hojas que vio el fundador, y el parpadeo de los `Segmented`. `5ccaded4` fue el SHA definitivo, y la lista suma el #212. *Después:* el pase de Impeccable sobre `5ccaded4` dio 1 BLOQUEA (la hoja sale por arriba con el teclado, en 20 de 28 hojas). Se corrige en un PR nuevo, y V3 se hace sobre el merge de ese PR. Ese PR es el #213 (merge `e8d7a56f`), y la lista suma la del iPhone de `docs/audits/2026-12-v3-teclado/README.md`, con M3 como [V]. **V3 · teléfono 1 sobre `e8d7a56f` (17 dic 2026): no pasaba todavía.** Alejandro, en su iPhone (PWA, oscuro, unos 390 px), reportó tres cosas: (1) en Inicio en Nosotros sin datos, «Metas» se veía fuera de lugar bajo el vacío de gastos; (2) en «Registrar un crédito», el botón quedaba fijo sobre la barra inferior, tapaba un campo y dejaba un hueco al final; (3) en el calendario de Recurrentes, la fila del mes iba pegada al segmentado. Las tres las corrige el **#214** (merge `b192acd5`; la (1), con la decisión 53). `b192acd5` fue el SHA definitivo, y la lista suma los puntos de «Para comprobar en el iPhone» de `docs/audits/2026-12-v3-layout/README.md`. *21 dic 2026:* el #215 (merge `ac642ee3`) corrige el arranque en negro de la PWA en iOS (decisiones 54 y 55). `ac642ee3` fue el SHA definitivo, y la lista suma la de `docs/audits/2026-12-pwa-arranque/README.md`. **El primer paso es borrar la PWA y volver a añadirla**, para ver la pantalla de arranque nueva. *22 dic 2026:* el #216 (merge `dca630a2`) agrega la categoría «Domicilios» (decisión 56). `dca630a2` es el SHA definitivo, y la lista suma la de `docs/audits/2026-12-domicilios/README.md`: **antes de empezar, los dos cierran la app y la vuelven a abrir**; en Anotar, Domicilios va después de Restaurantes, con la moto en lavanda, y «Otra» ocupa una casilla. **V3 sobre `dca630a2` (22 dic 2026): un hallazgo, no pasa todavía.** Literal: «lo q vemos raro sigue siendo cuando se abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan». No dijeron en qué hojas ni en qué teléfono; el gestor pidió un video. Se corrige antes de T092 (decisión 57, literal «Arréglalo antes»), y `dca630a2` pasa a provisional. **Sin respuesta todavía, no revisados:** el arranque, «Solo tú»/«Nosotros», los botones de abajo y Domicilios. *23 dic 2026:* el #217 (merge `f35cbff2`) corrige los saltos, y `f35cbff2` es el SHA definitivo. Alejandro lo probó el 22 de diciembre en Safari de un iPhone 17 Pro Max, en la **hoja de prueba** de la vista previa: «todo bien» sobre `37fc5ea5`. **Eso no reemplaza a V3.** Falta en la app real, con la app instalada y en los dos teléfonos: Anotar y Nueva meta con el teclado, el arranque, «Solo tú»/«Nosotros», los botones de abajo y Domicilios. Falta también la versión de iOS. Antes de empezar, los dos cierran la app y la vuelven a abrir. Sin guardar datos de prueba. (3) El icono no les gusta: era una decisión de marca de los fundadores, y el #207 trae el icono B, el que eligieron (literal en el #207: «La B»); en la repetición se borra el icono instalado y se vuelve a agregar. **Falta en el teléfono 1:** iOS ___, modo avión → «Sin conexión» y «Reintentar» ___, salir ___. **Teléfono 2:** todo ___. Las capturas del fundador no se guardan en el repositorio porque tienen datos personales. **Precisión operativa de GPT (16 dic 2026, revisión del #207):** el punto 16 de la lista del iPhone del #207 pide guardar un gasto de prueba con reparto 55/45. **En producción no se guardan movimientos ficticios:** en V3 se revisan el formulario, los repartos y el resumen **sin guardar**, y después se descarta el borrador. La persistencia del reparto y la vuelta a 50/50 ya las cubren las pruebas automáticas del #207. Si en T092 aparece un gasto real de ese tipo, se comprueba con datos reales. *Constancia:* antes esta fila decía que los fundadores habían dicho «todo salió bien», sin detalles |
| V10 · parte A (exportación) | T089 | Original: JSON y CSV con el gasto ficticio, antes de eliminarlo. Por P3 y la 50.10 no se crea ningún gasto ficticio | `f35cbff2`, el SHA definitivo (anteriores: `dca630a2`, `ac642ee3`, `b192acd5`, `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`; antes, `e2e268a4`) | | **`[PENDIENTE]`, no acreditada.** El JSON de un fundador se descargó y es válido, pero vacío (fila de V3 en el navegador). Una exportación válida y sin datos **no acredita la parte A**, y el CSV no se probó. **Falta:** (1) que cada fundador descargue JSON y CSV desde Mi cuenta → Privacidad ___; (2) que los dos archivos traigan al menos un registro, con su tipo y su contexto ___; (3) que no traigan nada privado del otro ___. Sin gasto ficticio (P3, 50.10), ese registro solo puede ser un dato real. **Secuencia aprobada** (decisión 51.8, 16 dic 2026, literal «Sí, apruebo ambas»): (1) completar las demás precondiciones del grupo A; (2) autorizar T092; (3) P9 antes del primer registro real; (4) los primeros movimientos reales; (5) comprobar el JSON, el CSV y la privacidad con las dos cuentas; (6) cerrar esta fila **antes de autorizar T094**. **Deja de ser precondición de T092 y pasa a serlo de T094.** *Constancia:* esta fila decía que faltaban el CSV y que los fundadores confirmaran si la parte A se daba por cumplida solo con el formato; después, que cuándo se cerraba la parte A quedaba por decidir |
| V11 · recuperación de acceso | T090 | Cada fundador en PASS y el límite de correos de Auth copiado | `f35cbff2`, el SHA definitivo (anteriores: `dca630a2`, `ac642ee3`, `b192acd5`, `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`; antes, `e2e268a4`) | Fecha ___ (confirmada el 29 dic 2026) | **PASS de los dos fundadores, confirmado por ellos el 29 de diciembre de 2026** (literal: «todo esto ya estaba hecho» y «Todo pasó», sobre la lista de V11: pedir el enlace en Safari, crear la contraseña nueva y entrar en la app instalada). **La fila sigue abierta** hasta copiar el límite de correos. Desde **Safari** (50.4), un fundador por vez (P7). Fundador 1: PASS, fecha ___. Fundador 2: PASS, fecha ___. *Constancia:* decía `[PENDIENTE]`. Límite de correos de Auth copiado por la dueña: ___ (sin datos de la cuenta) |
| Cadencia semanal de copias | T097 (FR-062) | Lo que pide FR-062 desde el uso con datos reales | Producción con 33 migraciones (`db-prod-2026-12-15-update-credit`) | 15 dic 2026 | **hecho** (A1 confirmada). **Quién y cuándo:** el fundador con gpg, los domingos. Literal de los fundadores, con el nombre sustituido: «las copias las hace [el fundador con gpg] los domingos». **Dónde:** cada copia en dos ubicaciones, un disco externo y Google Drive, y la frase de cifrado en Bitwarden. Literal: «disco externo y google drive, la frase ya está en bitwarden». **Que los dos fundadores puedan abrir la frase** no está explícito en esos literales: es lo que dice A1 en el plan aprobado (49), no una confirmación de ahora. **Recordatorio:** semanal, en el calendario (P10); el literal no confirma que ya esté creado. Rige desde el primer dato real (32.4) |
| 007-T050 · guardia del borrado de cuentas (P8) | 007-T050 | **Todos** los criterios originales de 007-T050: PR mergeado, ensayo de borrado en verde en el gate (T048), `closure.sql` en solo lectura contra producción sin ninguna parada y la exportación en producción con la cuenta de un fundador; después, el «sí» de un fundador para levantar la guardia | | | **`[PENDIENTE]`**. No bloquea el uso (49), y la medición D-8 no se ejecuta. Falta comprobar cada criterio ___ (la exportación vacía de arriba prueba que la exportación funciona, no su contenido) y el «sí» literal ___ |
| P9 · los 3 movimientos de prueba activos | P9 (49) | Anulados desde la interfaz, con la auditoría conservada, sin efecto en los totales | | | **`[PENDIENTE]`**: es el **paso 0 de T092**; detalle abajo |
| Procedimiento de FR-013 para los 7 días (P5) | T094 | Muestreo declarado en ventanas, sin afirmar cobertura completa | | | **descrito** abajo; se aplica desde T094. No cierra la revisión repetida de FR-013 del nivel B |

### T079 y T097 · copia y restauración real (15 de diciembre de 2026)

Con el GO de GPT sobre el #199 y la autorización de los fundadores, literal: «sí autorizo». Se siguió la receta del
quickstart de la 002 §4.4, con el destino A (decisión 47). Producción solo tiene datos de prueba.

- **Antes de copiar:** el fundador confirmó que el disco donde se hicieron la copia y la restauración está cifrado (la `[V]`
  del volumen cifrado). Se verificó que la conexión era la del proyecto de producción, y la estimación previa fue de
  392 kB, muy por debajo de los 100 MB de la decisión 45. La consulta de la intercalación dio ICU `en-US` (abajo).
- **La frase de cifrado** la escribió el fundador en la ventana de `pinentry`, y la guardó en su gestor de contraseñas.
- **Resultados, literales:**
  - `COPIA LISTA: … (modo production, referencia db-prod-2026-12-14-proyecciones)`;
  - `MANIFIESTO COINCIDE`;
  - `RESTAURACIÓN LISTA`.
- **El manifiesto:** 32 migraciones, la última `20261214120100`, iguales a las de la etiqueta, y 47 tablas. Los recuentos y
  las huellas de las 47 tablas coinciden entre la copia y la base restaurada. `check-invariants.sql` corrió dentro de la
  carga de `restore-plain.sh`.
- **El destino:** un PostgreSQL 17 desechable, solo en `localhost`, creado con `--locale-provider=icu --icu-locale=en-US
  --locale=C`. Al terminar se detuvo el clúster y se borró su carpeta.
- **Hallazgo:** producción ordena el texto con ICU `en-US`, no por punto de código, como suponía la receta. Con la
  intercalación de producción en el destino, la huella coincidió. La receta quedó corregida en el quickstart de la 002 §4.4,
  y su `[V]` de la intercalación, resuelta.
- No se publican aquí el nombre del archivo de la copia, rutas, conteos por tabla ni logs.

**Recomendación para las copias con datos reales** (del gestor; no es una decisión): cada copia se guarda en dos lugares
distintos, y la frase de cifrado queda accesible para los dos fundadores. **La cadencia semanal** (FR-062: el día fijo, el
dueño y el recordatorio, que eligen los fundadores) sigue pendiente en su fila.

*15 dic 2026:* la recomendación pasa a ser una decisión con la cadencia de los domingos (49, A1); falta su confirmación, en
la fila de la cadencia.

### V14 del esquema definitivo (15 de diciembre de 2026; 49.4)

Después de C1 (#202, merge `96544c78`; migración aplicada en producción con el «sí» de Alejandro, 49.3), el fundador con
gpg y el gestor hicieron una copia y una restauración nuevas, con la misma receta y el mismo destino A (decisión 47).

- **Esquema:** 33 migraciones, las de la etiqueta `db-prod-2026-12-15-update-credit`.
- **Resultados, literales:** `COPIA LISTA`, `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`.
- **Egress:** Alejandro confirmó, literal, «Egress OK» antes de la copia.
- La copia se guarda fuera del repositorio. No se publican aquí el nombre del archivo, rutas, conteos por tabla ni logs.

Con esta fila, la copia y la restauración acreditan el esquema que se va a usar con datos reales. Desde el primer dato
real, cada migración de producción exige antes una copia real (32.4).

### PWA básica instalable (#204; decisión 50, ADR-026)

- **En `main` y en producción:** GO técnico de GPT (run 49669286817) y merge en `e2e268a4`, que es lo que sirve
  producción, con el despliegue de Vercel en «success». Sin migraciones nuevas.
- **F204-01 · «Sin conexión» ante un fallo de RSC: PASS, en local** (build de producción del HEAD del #204, `3c2b8656`,
  con Supabase apuntando a una dirección inalcanzable y sin servicios externos; Chromium de Playwright a 390 px).
  - Con el service worker controlando `/entrar`, sin prefetch y con la red cortada, el clic en «Olvidé mi contraseña» hace
    fallar el fetch de RSC. Next pasa a una navegación completa, que atiende el service worker con la página
    **«Sin conexión»**, el texto de la 50.2 y el botón «Reintentar». No aparece el error boundary de la app ni la página
    de error del navegador.
  - Cache Storage antes y después: solo `/offline.html`. Con la red de vuelta, «Reintentar» carga «Recupera tu acceso».
  - **Límite:** la prueba es sin sesión. Con sesión la vía es la misma, pero no se ejecutó.
  - Capturas: `evidence/pwa/f204-01-antes.png`, `f204-01-sin-red.png` y `f204-01-reintentar.png`.
- **Capturas de la página offline y del aviso de la 50.4** (build local, datos vacíos): `evidence/pwa/offline-light-390.png`,
  `offline-dark-390.png`, `offline-light-1440.png`, `offline-dark-1440.png`, `recuperar-ios-instalado-light-390.png` y
  `recuperar-ios-instalado-dark-390.png`.
- **Lo que no se verificó aquí:** todo lo de ADR-026 §5.2 en los teléfonos, en la fila de V3 en los teléfonos.

### V12 · vuelta atrás (15 de diciembre de 2026; T091)

Modo P2 (decisión 49): el gestor ejecutó cada paso en el panel de Vercel, en el navegador integrado, con la sesión de la
dueña. Antes de cada operación, un «sí» literal de Alejandro: «Sí, haz el rollback» y «Sí, promuévelo». Sin merges
durante la prueba (31.8) y sin datos reales ni uso.

- **El par:** dos despliegues de producción que ya existían, con el mismo esquema de 33 migraciones. No se creó ningún
  despliegue artificial (ADR-026). `e2e268a` es el merge del #204, **con** la PWA, y `25cf57e`, el del #203, documental y
  **sin** la PWA. **No se usó `2a99a3e`.**
- **Identificadores:** los despliegues se registran por su commit; el identificador interno de Vercel no consta en la
  evidencia.

| Hora (local) | Paso | Resultado |
| --- | --- | --- |
| 18:58 | Estado inicial (`e2e268a`) | `/sw.js` 200, manifest 200, `/entrar` 200, y la página enlaza el manifest |
| 19:07 | Instant Rollback a `25cf57e`, con el motivo «V12: prueba de vuelta atrás (decisión 49), sin datos reales» | `/entrar` 200 y `/` 307 al login; `/sw.js`, manifest y `offline.html` en 404, y la página no enlaza el manifest |
| 19:09 | Promote de `e2e268a`, que deshace el rollback | `/sw.js`, manifest y `offline.html` 200; `/entrar` 200 y `/` 307; la página enlaza el manifest |

**Resultado: PASS.** Producción quedó en `e2e268a`. **Durante la prueba ningún dispositivo tenía la PWA instalada:** lo
que pasa con un service worker ya instalado ante un rollback viene del procedimiento de `docs/TESTING.md` («Vuelta atrás
de un despliegue») y de las pruebas locales de baja, no de un teléfono. Un rollback no retira el service worker; para
eso está el procedimiento de baja.

### V16 · estados extremos en el arnés local (15 de diciembre de 2026; T104a)

**Candidato:** `e2e268a4`. **Lugar:** el arnés local de la decisión 48, sin Supabase (decisión 49, P1, variante b): `next
build` y `next start` en local, sin variables de Supabase ni sesión. No hubo conexión a producción ni a `juntia-dev`, ni
Docker, ni CI. El arnés monta los mismos componentes que las pantallas reales, con el mismo marco que
`src/app/(app)/layout.tsx`, y el saldo sale del dominio real (`computeBalance`). No ejerce la lectura del servidor ni el
SQL: verifica la presentación de los estados extremos, que es lo que pide FR-041. El arnés **no se sube al repositorio**.
**Antecedente:** el #177, corrido el 11 dic 2026 en `juntia-dev` sobre `4c1aab9`, que este PR sustituye.

- **Datos, todos ficticios:** una pareja con nombres de 60 caracteres, importes en el tope de 999.999.999 y listas largas
  (12 gastos compartidos, una liquidación activa y otra anulada, 11 categorías del Plan con consumo de hasta 3× el tope,
  8 metas compartidas, 16 asientos en el historial). Para las celdas 6 y 7, los mismos nombres con descripciones y notas
  de 140 caracteres e importes normales.
- **Captura y comprobaciones:** Playwright a 390 y 1440 px, en claro y oscuro, página entera: 44 PNG en
  `evidence/v16/`, con los nombres `<celda>--<ancho>--<tema>.png` del #177 (el 16 dic 2026 se reemplazaron por las de
  `1cbee116`; ver la equivalencia con el SHA definitivo, abajo). En cada una: scroll horizontal, texto cortado
  sin elipsis, cifras enteras, solapes, controles alcanzables y axe (WCAG 2.0, 2.1 y 2.2, A y AA).

**Equivalencia por archivo, `4c1aab9` → `e2e268a4`, con las dependencias compartidas (P1).** La clausura de imports
desde `src/app/layout.tsx`, `src/app/(app)/layout.tsx` y las cinco pantallas abarca 252 archivos de `src`; 38 cambian. Los
archivos propios de las celdas no cambian (`features/home`, `features/balance`, `features/couple`, `features/goals`,
incluido `goal-history.tsx`, `features/context`, `components/shell`, `segmented.tsx` y `globals.css`), salvo
`plan-screen.tsx`, que suma cuatro entradas sin cifras (Créditos, Patrimonio, Flujo y Proyecciones) y afecta a la celda 3.
Entre las dependencias compartidas, `bottom-sheet.tsx` y `amount-input.tsx` afectan a las hojas de la celda 5 (foco al
cerrar; con los valores por defecto, la misma geometría y salida). Los demás cambios (`modal.tsx`, `input.tsx`,
`button.tsx`, `app-icon.tsx`, la PWA en `src/app/layout.tsx` y `es.ts`, sin textos de estas celdas) no cambian lo que se
ve en las celdas. **Como el arnés lo hacía sencillo, se repitieron las siete celdas.**

| Celda | Vistas | Scroll horizontal | Cortado sin elipsis | Cifras enteras | axe | Resultado |
| --- | --- | --- | --- | --- | --- | --- |
| 1 · Inicio · Nosotros · datos extremos | 1 | no | 0 | 10/10 | 0 | **PASS** |
| 2 · Balance · datos extremos | 1 | no | 0 | 40/40 | 0 | **PASS** |
| 3 · Plan · datos extremos | Nosotros y Yo | no | 0 | 13/13 | 0 | **PASS** |
| 4 · Metas · datos extremos | pila y lista | no | 0 | todas | 0 | **PASS** |
| 5 · Meta inmersiva · datos extremos | meta, hoja de aporte y hoja de retiro | **sí: 478/390 y 1487/1440** | 0 | todas | 0 | **FAIL no crítico** (D1) |
| 6 · Inicio · Nosotros · textos largos | 1 | no | 0 | 9/9 | 0 | **PASS** |
| 7 · Balance · textos largos | 1 | no | 0 | 40/40 | 0 | **PASS** |

Las cifras extremas se ven enteras, sin abreviar, y la elipsis nunca afecta a una cifra. Los solapes que marcó el
detector en las celdas 2 y 3 se revisaron en la captura y no se ven; en la pila de metas, que las tarjetas de atrás
queden cubiertas es el diseño.

**D1 · celda 5 · no crítico (el mismo que registró el #177).** El filtro del Historial de la meta inmersiva
(`Segmented role="radiogroup"`, `src/features/goals/goal-history.tsx:69`) monta las tres opciones unas sobre otras con dos
nombres de 60 caracteres: 454 px de contenido en 342 de caja a 390, y 527 en 440 a 1440, lo que da scroll horizontal en la
página, en los dos temas y con las hojas abiertas. Al ocultarlo, el scroll desaparece. No es un defecto de dinero,
privacidad, pérdida de datos ni accesibilidad básica (§12.4): las cifras están enteras, axe da 0 y el filtro funciona con
teclado y conserva su nombre accesible. Va a la lista de MVP-2 (`docs/BACKLOG_MVP2.md`); **no se corrigió**. Como
`goal-history.tsx` y `segmented.tsx` no cambian entre los dos SHA, las medidas coinciden con las del #177.

**T104a queda hecha:** siete celdas, 6 en PASS y 1 con su fallo no crítico registrado, sin fallos críticos.

#### Equivalencia con el SHA definitivo, `e2e268a4` → `1cbee116` (16 de diciembre de 2026)

`1cbee116` es el merge del #207 y fue el SHA candidato definitivo de la habilitación; desde el mismo 16 dic 2026 es **provisional** (ver al final de esta sección). Entre los dos SHA entran el #206
(`96dd1db0`), el #208 (`67a18ae5`), el #209 (`1573a39a`) y el #207. Se hizo con el mismo arnés y en las mismas
condiciones: copiado sin commitear en un worktree temporal de `1cbee116`, `next build` y `next start` en local, sin
variables de Supabase ni sesión, y las mismas dependencias (`package.json`, `package-lock.json` y `next.config.ts` no
cambian). No hubo conexión a producción ni a `juntia-dev`, ni Docker, ni Supabase local, ni CI.

**Clausura de imports** (las mismas entradas que arriba): 255 archivos de `src` en `e2e268a4` y 257 en `1cbee116`. Los dos
nuevos son `components/ui/keyboard-geometry.ts` y `features/activity/table-cells.tsx`. Cambian **35** archivos:

| Archivo (cambia) | PR | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `src/app/globals.css`, `src/app/layout.tsx` (`viewportFit: "cover"` y áreas seguras en el `body`) | #207 | **Sí, a todas:** es el marco común |
| `components/shell/app-shell.tsx`, `context-selector.tsx`, `provisional-state.tsx` | #207, #208 | **Sí, a todas:** barra inferior, rail y selector Yo/Nosotros |
| `components/ui/segmented.tsx` (segmentos iguales cuando caben; `persistKey`) | #207 | **Sí:** el selector de contexto en todas, y el filtro del Historial de la celda 5 (D1) |
| `components/ui/bottom-sheet.tsx`, `keyboard-geometry.ts` (nuevo), `modal.tsx` | #207 | Celda 5 (hojas de aporte y de retiro) |
| `features/home/goals-home.tsx`, `lib/text-fit.ts` y el saludo sin truncar | #207, #208 | Celdas 1, 4 y 6 |
| `features/goals/goal-card.tsx`, `goal-immersive.tsx`, `goal-sheet-frame.tsx` (área segura superior) | #207 | Celdas 4 y 5 |
| `features/balance/balance-screen.tsx`, `settle-sheet.tsx`, `shared-balance.tsx`, `domain/balances/index.ts` | #207, #208 | Celdas 2 y 7 |
| `features/couple/shared-load.ts`, `lib/db/couple-reads.ts` (reparto B1) | #207 | Celdas 1 y 6 (Inicio · Nosotros) |
| `features/activity/*` (cinco archivos, uno nuevo) | #208 | Ninguna celda monta Actividad; entran por imports compartidos |
| `features/expenses/*` (nueve archivos: Anotar, reparto B1, diálogos) | #207 | No se ven en las celdas; `AnnotateProvider` está en el marco |
| `features/credits/credit-ui.tsx`, `features/distribution/distribution-states.tsx` | #207 | Celda 3 (entradas del Plan) |
| `src/lib/copy/es.ts` | #206, #207 | Textos de las celdas, sin cambiar cifras |

**Conclusión:** el marco común cambia, así que **las siete celdas están afectadas y se repitieron todas**, con el mismo
guion, a 390 y 1440 en claro y oscuro (44 capturas).

**Resultado, `1cbee116`:** **el mismo que en `e2e268a4`.** Las métricas de las 44 capturas coinciden una por una:
scroll horizontal, texto cortado sin elipsis (0), cifras enteras (las mismas cuentas), solapes, controles alcanzables,
axe (0), nombres largos y errores de página (0). La única diferencia es que en las celdas 1 y 6 hay una elipsis menos:
el saludo «Hola, {nombre de 60 caracteres}» ya no se trunca y se parte en líneas. Es lo que decidieron los fundadores en
el #207 («el saludo nunca se trunca»), y no corta ninguna cifra. Son idénticas byte a byte 16 capturas: las 14 de 1440 de las celdas 2, 3, 4, 5 (la
meta) y 7, y las 2 de 390 de la meta inmersiva. Las demás cambian por el marco móvil, el saludo y las hojas: se revisaron y las cifras se leen
enteras. Las 44 PNG de `evidence/v16/` se **reemplazaron** por las de `1cbee116`; las de `e2e268a4` quedan en el
historial de git.

| Celda | Resultado en `1cbee116` |
| --- | --- |
| 1 · Inicio · Nosotros · datos extremos | **PASS** (el saludo entero, sin elipsis) |
| 2 · Balance · datos extremos | **PASS** |
| 3 · Plan · datos extremos (Nosotros y Yo) | **PASS** |
| 4 · Metas · datos extremos (pila y lista) | **PASS** |
| 5 · Meta inmersiva · datos extremos (meta y hojas) | **FAIL no crítico, el mismo D1** |
| 6 · Inicio · Nosotros · textos largos | **PASS** (el saludo entero, sin elipsis) |
| 7 · Balance · textos largos | **PASS** |

**D1 sigue igual con el `Segmented` nuevo.** Los segmentos que no caben vuelven a su ancho natural, así que el filtro del
Historial sigue en 454 px de contenido en 342 de caja a 390, y en 527 en 440 a 1440. La página da 478/390 y 1487/1440, y al
ocultar el filtro vuelve a 390 y 1440 (`probe.mjs`, la misma sonda). Sigue siendo no crítico y sigue en
`docs/BACKLOG_MVP2.md`. En la tabla del desglose de Balance a 1440, las palabras largas se parten dentro de la columna
(«Remodelaci/ón»); ya pasaba igual en `e2e268a4` (las capturas son idénticas), las cifras están enteras y no es un
defecto nuevo.

**No quedó ninguna celda `[PENDIENTE]`:** el arnés monta todo lo que piden las siete.

**Provisional (16 dic 2026).** V3 en el teléfono 1 encontró sobre `1cbee116` regresiones de movimiento en las hojas, que se corrigen en un PR aparte (fila de V3). Las corrigió el #210 (`dd62fd79`, 17 dic 2026), pero viene un PR 2 de anatomía de hojas: el SHA definitivo será el del merge del PR 2, y `dd62fd79` es provisional. *Constancia:* decía «El SHA definitivo será el del merge de ese PR». **`[PENDIENTE]`:** con él se repite la equivalencia por archivo desde `1cbee116`, con las dependencias compartidas, y se repiten con el arnés solo las celdas que toque ___. Lo de esta sección se conserva.

#### Equivalencia con el SHA definitivo, `1cbee116` → `3aa0f5ed` (17 de diciembre de 2026)

`3aa0f5ed` es el merge del #211 (decisión 52) y el SHA candidato definitivo de la habilitación. Entre los dos SHA entran el #210
(`dd62fd79`) y el #211. Las condiciones son las mismas que arriba: el arnés copiado sin commitear en un worktree temporal de
`3aa0f5ed`, `next build` y `next start` en local, sin variables de Supabase ni sesión, y las mismas dependencias. No hubo
conexión a producción ni a `juntia-dev`, ni Docker, ni Supabase local, ni CI. Los guiones temporales del arnés se perdieron
junto con la carpeta de notas de la sesión que los escribió. El de capturas se recuperó tal cual. La clausura de imports se
reescribió, y antes de usarla se comprobó que reproduce las listas de `e2e268a4` (255 archivos) y de `1cbee116` (257).

**Clausura:** 257 archivos en `1cbee116` y 259 en `3aa0f5ed`; los dos nuevos son `components/ui/confirm-dialog.tsx` y
`components/ui/native-select.tsx`. Cambian **15**, y ninguno es del marco común: `globals.css`, `layout.tsx`,
`app-shell.tsx`, `segmented.tsx` y `es.ts` no cambian.

| Archivo (cambia) | PR | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `components/ui/bottom-sheet.tsx` (pie fijo, ×, confirmación al descartar, alto y teclado) | #210, #211 | **Sí, a la celda 5:** las hojas de aporte y de retiro, abiertas |
| `features/goals/contribute-sheet.tsx`, `withdraw-sheet.tsx`, `goal-sheet-frame.tsx` | #210, #211 | **Sí, a la celda 5** |
| `components/ui/confirm-dialog.tsx` (nuevo), `modal.tsx`, `features/expenses/confirm-dialog.tsx`, `reclassify-dialog.tsx` | #211 | No: diálogos cerrados en todas las celdas |
| `components/ui/native-select.tsx` (nuevo) | #210 | No: ninguna celda muestra un `select` |
| `features/balance/settle-sheet.tsx` | #211 | No: la hoja de liquidar está cerrada en las celdas 2 y 7 |
| `features/plan/budget-sheet.tsx` | #210, #211 | No: la hoja de presupuesto está cerrada en la celda 3 |
| `features/goals/goal-form-sheet.tsx`, `features/outings/outing-form-sheet.tsx`, `outing-sheet-frame.tsx` | #210, #211 | No: cerradas |
| `features/expenses/annotate-sheet.tsx` | #210, #211 | No: Anotar está cerrado en todas las celdas |

**Celda repetida: la 5** (la meta, la hoja de aporte y la hoja de retiro), a 390 y 1440 en claro y oscuro. Para comprobar que
las otras seis no cambian, se capturaron también las 44. Las métricas coinciden una por una con las de `1cbee116`, en las
44 capturas: scroll, texto cortado (0), cifras enteras, solapes, alcanzables, axe (0), nombres y errores (0). Ninguna PNG es
idéntica byte a byte, pero en las celdas 1, 2, 3, 4, 6 y 7, y en la meta y las hojas a 1440, las diferencias son de suavizado
del texto y del rayado de las barras: entre 244 y 8.453 píxeles por captura, sin cambio de tamaño y sin nada visible en los
recortes revisados. Solo las hojas a 390 cambian de verdad (entre 146.705 y 169.902 píxeles): la hoja empieza 28 px más
arriba, con la × en el encabezado y el botón principal en el pie fijo (52.1 y 52.2).

| Celda | Resultado en `3aa0f5ed` |
| --- | --- |
| 5 · Meta inmersiva · datos extremos (meta y hojas) | **FAIL no crítico, el mismo D1**: 478/390 y 1487/1440; las cifras extremas enteras («Registrar aporte de $999.999.999» en el pie), alcanzables 0/6 y 0/5 en las hojas, axe 0 |
| 1, 2, 3, 4, 6 y 7 | No afectadas; siguen en **PASS**, como en `1cbee116` |

Se reemplazaron en `evidence/v16/` las 12 capturas de la celda 5 por las de `3aa0f5ed`. Las otras 32 siguen siendo las de
`1cbee116`, que es equivalente para esas celdas.

#### Equivalencia con el SHA definitivo, `3aa0f5ed` → `5ccaded4` (17 de diciembre de 2026)

`5ccaded4` es el merge del #212 y fue el SHA candidato definitivo de la habilitación; `3aa0f5ed` pasa a provisional. *Después:* `5ccaded4` también es provisional (ver al final de esta sección). Se hizo en las
mismas condiciones que arriba: worktree temporal, el arnés sin commitear, sin Supabase, sin `juntia-dev`, Docker ni CI, y las
mismas dependencias.

**Clausura:** 259 archivos en los dos SHA. Cambian **3**:

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `components/ui/bottom-sheet.tsx` | El eje x cerrado en el cuerpo y el contenedor de la hoja (`overflow-x-clip`, `overscroll-x-none`, `touch-pan-y`), por el rebote lateral en iOS; el pie, alineado al centro en fila desde `sm` | **Sí, a la celda 5:** las hojas de aporte y de retiro, abiertas |
| `components/ui/segmented.tsx` | `jump()` en lugar de `set()` al empezar la animación de un cambio de valor | No en lo estático: solo cambia la animación al cambiar el valor, y ninguna celda lo cambia |
| `features/goals/goals-screen.tsx` | El botón del estado vacío de Metas, de `lg` a md | No: la celda 4 tiene 8 metas, no el estado vacío |

Los demás cambios del #212 (los pies de hoja en lg en Créditos, Patrimonio, Flujo, Proyecciones, Recurrentes y Planes) están
fuera de la clausura de las celdas.

**Celda repetida: la 5**, a 390 y 1440 en claro y oscuro. Para comprobar las demás, se capturaron también las 44. Las
métricas coinciden una por una con las de `3aa0f5ed`. **36 capturas son idénticas byte a byte a las de `1cbee116`**: todas
menos las 8 de las hojas. Eso muestra que las diferencias de suavizado de la corrida de `3aa0f5ed` (sección anterior) eran
ruido de esa corrida, no del código. En las 8 de las hojas, lo único visible que cambia es la fecha que trae por defecto el
campo «Fecha» (el día de la corrida: 16 frente a 17 dic). El cambio del #212 no se ve en una captura estática. El pie y la
cifra extrema son iguales.

| Celda | Resultado en `5ccaded4` |
| --- | --- |
| 5 · Meta inmersiva · datos extremos (meta y hojas) | **FAIL no crítico, el mismo D1**: 478/390 y 1487/1440; las cifras enteras, alcanzables 0/6 y 0/5 en las hojas, axe 0 |
| 1, 2, 3, 4, 6 y 7 | No afectadas; siguen en **PASS** (capturas idénticas byte a byte a las de `1cbee116`) |

Las 44 PNG de `evidence/v16/` son ahora las de `5ccaded4`. En git solo cambian las 12 de la celda 5; las otras 32 ya eran
idénticas.

**Pase de Impeccable sobre `5ccaded4` (17 dic 2026): 1 BLOQUEA, 4 MOLESTA y 3 PULIDO.** El BLOQUEA: al abrir o cerrar el
teclado, la hoja sale por arriba de la pantalla en 20 de 28 hojas. Se corrige en un PR nuevo antes de T092, así que
`5ccaded4` pasa a provisional. **La equivalencia de esta sección queda hecha.** `[PENDIENTE]`: con el merge de ese PR, el SHA
definitivo, se calcula la equivalencia desde `5ccaded4` y se repiten solo las celdas que toque ___. *Constancia:* decía
«En curso: el pase de Impeccable sobre `5ccaded4`, solo de verificación. Si encuentra algo que bloquea, habrá otro PR y otro
SHA, y con él se repite esta equivalencia».

#### Equivalencia con el SHA definitivo, `5ccaded4` → `e8d7a56f` (17 de diciembre de 2026)

`e8d7a56f` es el merge del #213, que corrige el BLOQUEA de Impeccable, y es el SHA candidato definitivo de la habilitación.
Las condiciones fueron las mismas que en las secciones anteriores.

**Clausura:** 259 archivos en los dos SHA. Cambian **4**. La clausura sigue los imports de TypeScript, no los `@import` de
CSS, así que se revisó aparte `src/styles/tokens.css`, que importa `globals.css`: también cambia. En los tramos anteriores no
cambió ningún CSS fuera de `globals.css`, que ya estaba contado en el primero.

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `components/ui/bottom-sheet.tsx`, `keyboard-geometry.ts` | El alto, enganchado al spring del borde con el teclado (B1); sin el doble desplazamiento (M1); el pie vuelve al flujo con poco espacio (M2) | **Sí, a la celda 5:** las hojas abiertas |
| `components/ui/segmented.tsx` | El punto de partida de la perilla se guarda al cambiar de valor, para la navegación con `persistKey` (M3) | No en lo estático: solo cambia la animación al navegar |
| `features/expenses/annotate-sheet.tsx` | La retención de Anotar con el viewport desplazado | No: Anotar está cerrado en todas las celdas |
| `src/styles/tokens.css` (marco común) | El hover del primario en oscuro (P3) y `--comp-preset-copy-bg` (M4) | No en lo estático: no hay hover en las capturas, y ninguna celda muestra «Guardar como atajo» |

**Celda repetida: la 5.** Para comprobar las demás se capturaron las 44, y **las 44 son idénticas byte a byte a las de
`5ccaded4`**, con las mismas métricas. Las hojas sin teclado se ven igual; lo que cambia el #213 solo aparece con el
teclado abierto, que el arnés no simula.

| Celda | Resultado en `e8d7a56f` |
| --- | --- |
| 5 · Meta inmersiva · datos extremos (meta y hojas) | **FAIL no crítico, el mismo D1**: 478/390 y 1487/1440; las cifras enteras, alcanzables 0/6 y 0/5 en las hojas, axe 0 |
| 1, 2, 3, 4, 6 y 7 | No afectadas; siguen en **PASS** (capturas idénticas byte a byte) |

Las PNG de `evidence/v16/` no cambian: son idénticas a las de `e8d7a56f`. **El pase de Impeccable queda cerrado:** su único
BLOQUEA lo corrigió el #213, y P1 y P2 quedan anotados para después.

#### Equivalencia con el SHA definitivo, `e8d7a56f` → `b192acd5` (17 de diciembre de 2026)

`b192acd5` es el merge del #214, que corrige los tres hallazgos del teléfono 1 sobre `e8d7a56f`, y es el SHA candidato
definitivo de la habilitación. `e8d7a56f` queda como provisional. Las condiciones fueron las mismas que en las secciones anteriores.

**Clausura:** 259 archivos en `e8d7a56f` y 260 en `b192acd5`; el nuevo es `components/ui/text-link.ts`. Cambian **5**, y
ningún CSS.

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `components/ui/bottom-sheet.tsx` | `SheetDock` acepta `inFlow` (por defecto `false`), para las acciones en el flujo de la página de crédito | No: con el valor por defecto, la misma salida |
| `components/ui/text-link.ts` (nuevo) | La clase del enlace de texto | Solo la usa la fila compacta |
| `features/home/goals-home.tsx`, `couple-home-view.tsx`, `home-view.tsx` | La fila compacta de Metas (decisión 53), solo con el mes vacío y sin metas | No: las celdas 1 y 6 tienen gastos y metas, y ninguna monta el Inicio en Yo |

**Ninguna celda está afectada.** Para comprobarlo se capturaron las 44: **son idénticas byte a byte a las de `e8d7a56f`**,
con las mismas métricas. El resultado sigue igual: seis celdas en PASS y la 5 con el D1 no crítico. Las PNG de
`evidence/v16/` no cambian.

#### Equivalencia con el SHA definitivo, `b192acd5` → `ac642ee3` (21 de diciembre de 2026)

`ac642ee3` es el merge del #215, el arranque de la PWA en iOS (decisiones 54 y 55, enmienda 2 de ADR-026), y es el SHA
candidato definitivo de la habilitación. `b192acd5` queda como provisional. Las condiciones fueron las mismas que en las
secciones anteriores.

**Clausura:** 260 archivos en `b192acd5` y 261 en `ac642ee3`; el nuevo es `src/lib/brand/splash.ts`. Cambian **2**, y ningún
CSS. Como lo pidió el gestor, se revisó aparte lo que no son imports de TypeScript:

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `src/app/layout.tsx` | Los metadatos: `appleWebApp.startupImage` y la meta `apple-mobile-web-app-capable` en `metadata.other` | No: van en el `<head>` y no se pintan. En el arnés se comprobó que la página trae `apple-touch-startup-image` |
| `src/lib/brand/splash.ts` (nuevo) | La lista de las 12 pantallas de arranque | No: solo alimenta los metadatos |
| `public/sw.js` (fuera de la clausura) | `navigationPreload` y el paso de las rutas excluidas por la precarga | No: cambia cómo llega la navegación, no lo que se pinta |
| `public/pwa/splash/*.png` (fuera de la clausura) | Las 12 imágenes nuevas | No: solo las usa iOS al arrancar la PWA instalada |

**Ninguna celda está afectada.** Para comprobarlo se capturaron las 44. Las métricas coinciden una por una con las de
`b192acd5`, y 36 capturas son idénticas byte a byte. Las 8 de las hojas solo cambian en la fecha que trae por defecto el
campo «Fecha»: es el día de la corrida, 21 frente a 17 de diciembre. En una primera corrida, 2 capturas de la meta inmersiva
salieron con el anillo de foco en el título, que la pantalla enfoca al montar. Una segunda corrida las dio idénticas a las de
`b192acd5`, así que se debió a la temporización de la captura, no al código. Las PNG de `evidence/v16/` no cambian.

#### Equivalencia con el SHA definitivo, `ac642ee3` → `dca630a2` (21 de diciembre de 2026)

`dca630a2` es el merge del #216, la categoría «Domicilios» (decisión 56), y es el SHA candidato definitivo de la
habilitación. `ac642ee3` queda como histórico. Las condiciones fueron las mismas que en las secciones anteriores.

**Clausura:** 261 archivos en los dos. Cambian **10**, y además `src/styles/tokens.css`, que `globals.css` importa y la
clausura no sigue:

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `src/styles/tokens.css`, `src/app/globals.css` | Cuatro valores nuevos de Domicilios y sus dos colores. Ningún token existente cambia | Solo donde sale Domicilios |
| `components/ui/app-icon.tsx`, `components/ui/category-icon.tsx` | El ícono `moped` y `categoryLook`, que pinta como «Otra» una clave desconocida | Solo donde sale Domicilios: para las claves conocidas, la misma salida |
| `domain/transactions/index.ts`, `lib/copy/es.ts` | Domicilios en el catálogo, después de Restaurantes, y su nombre | **Sí, la 3:** Plan puede tener 12 categorías en vez de 11 |
| `features/home/couple-home-view.tsx`, `features/home/home-view.tsx` | `categoryLook` y los colores de Domicilios | **Sí, la 1 y la 6:** la ficha de «En qué se fue» y el ícono de Recientes |
| `features/plan/budget-indicator.tsx`, `features/plan/budget-sheet.tsx` | El color de la barra y `categoryLook` en la hoja de presupuesto | **Sí, la 3**, por la barra. La hoja no se abre en la celda |
| `features/expenses/annotate-sheet.tsx` | La rejilla de 12 categorías, con «Otra» en una casilla | No: ninguna celda abre Anotar |

**Primera corrida, con los datos de siempre:** las 44 capturas son idénticas byte a byte a las de `ac642ee3`. Eso prueba que
nada de lo existente cambió, pero **no basta para Domicilios**: los datos del arnés tienen una lista fija de categorías que no
la incluye.

**Segunda corrida, con Domicilios en los datos.** Plan lleva las 12 categorías, 10 con presupuesto. En Inicio, los dos gastos
que iban en Hogar van en Domicilios. Se repitieron las celdas afectadas a 390 y 1440, en los dos temas:

| Celda | Resultado |
| --- | --- |
| 1 · Inicio · Nosotros · datos extremos | **PASS**. La ficha y el ícono de Domicilios se ven completos, con las mismas métricas que antes |
| 3 · Plan · datos extremos (Nosotros y Yo) | **PASS**. Hay una fila más, y por eso un importe y un control más; el resto de las métricas no cambia |
| 6 · Inicio · Nosotros · textos largos | **PASS**. Las mismas métricas que antes |

En las tres: sin scroll horizontal, sin importes cortados, sin recortes ni elipsis nuevos y sin violaciones de axe. Las celdas
4 y 5 no muestran categorías. Las 2 y 7 (Balance) solo escriben el nombre de la categoría si el gasto no tiene descripción, y
«Domicilios» es más corto que «Restaurantes»; no cambian. En esta corrida, una captura de la meta inmersiva volvió a salir con el anillo de
foco del título, la misma temporización que en la sección anterior; en la primera corrida había salido idéntica.
**El resultado sigue igual:** seis celdas en PASS y la 5 con el D1 no crítico. En `evidence/v16/` se reemplazaron las 16 PNG
de las celdas 1, 3 y 6 por las de la segunda corrida; las otras 28 no cambian.

**Lo que V16 no cubre:** la rejilla de Anotar. La comprueba `tests/e2e/annotate.e2e.ts` en el gate, a 360, 375, 390 y 1440 px, y
queda en la lista de V3 en los teléfonos. Tampoco se probó Inicio con las 12 categorías a la vez: los datos llevan 10.

#### Equivalencia con el SHA definitivo, `dca630a2` → `f35cbff2` (22 de diciembre de 2026)

`f35cbff2` es el merge del #217, el teclado de iOS sin saltos (decisión 57), y es el SHA candidato definitivo de la
habilitación. `dca630a2` queda como histórico. Las condiciones fueron las mismas que en las secciones anteriores, con
Domicilios en los datos.

**Clausura:** 261 archivos en `dca630a2` y 262 en `f35cbff2`; el nuevo es `components/ui/keyboard-anticipation.ts`. Cambian
**4**, y ningún CSS:

| Archivo (cambia) | Qué cambia | ¿Afecta a alguna celda? |
| --- | --- | --- |
| `components/ui/bottom-sheet.tsx` | La hoja con el teclado: el foco, la anticipación, el pie y el área segura durante el movimiento. Casi todo va detrás de la detección de iOS. **Fuera de iOS también cambia código:** cómo se mide el alto de la hoja y del pie, y cuándo el pie cuenta como tapadera al llevar un campo a la vista | **Sí, la 5:** las hojas de aporte y de retiro. Las demás celdas no abren hojas |
| `components/ui/keyboard-anticipation.ts` (nuevo) | La detección de iOS y la medida guardada del teclado | La 5, a través de la hoja |
| `lib/motion/tokens.ts` | El movimiento nuevo `keyboard`; los que había no cambian | No por sí solo |
| `lib/copy/es.ts` | Los textos de la hoja de prueba interna | No |

**Se capturaron las 44, dos veces:**

| Corrida | Resultado |
| --- | --- |
| Chromium con su agente de usuario | Las mismas métricas una por una. 36 capturas idénticas byte a byte; en las 8 de las hojas solo cambia el día de la fecha del campo «Fecha» |
| Chromium con el agente de usuario de un iPhone, para que la hoja recorra el código de iOS | Las mismas métricas y el mismo resultado en las hojas. Dos capturas de la meta inmersiva salieron con el anillo de foco del título, la temporización ya conocida |

**La celda 5 queda igual**, con el D1 no crítico, y las otras seis siguen en PASS. Las PNG de `evidence/v16/` no cambian.

**Lo que V16 no cubre:** el movimiento y el teclado. Las capturas son de la hoja quieta, sin teclado y con «Reducir movimiento»,
en Chromium, no en WebKit. Eso lo cubren las pruebas de componentes del #217, la prueba de Alejandro en la hoja de prueba y,
en la app real, V3, que sigue `[PENDIENTE]`.

### V3 en el navegador y «Mi cuenta → Privacidad» (15 de diciembre de 2026)

Hecho por el gestor, **a pedido de los fundadores** (literal: «si hazla»), en el navegador integrado, sobre producción
(`e2e268a4`, Vercel «success»). Un fundador inició sesión él mismo; el gestor no escribió credenciales. Sin escrituras en
producción. **Se registra como hecho por el gestor por decisión de los fundadores, no como una verificación humana.**

| Punto | Resultado |
| --- | --- |
| Red (P6) | Un solo dominio contactado por el navegador: el de la app en Vercel. Supabase solo se llama desde el servidor. Los `ERR_ABORTED` son prefetch cancelados |
| «Sin conexión» (50.2) | `/offline.html` sirve el título «Sin conexión», el cuerpo **literal** de la 50.2 y el botón «Reintentar». No se probó el corte de red real ni el service worker, que este navegador no registra (la misma limitación aparece en otro sitio con service worker): queda para el modo avión en los teléfonos. `/sw.js` responde 200, como JavaScript, con su CSP |
| Navegación con sesión | Inicio, Actividad, Metas, Plan, Balance, Mi cuenta y Privacidad: todas 200 |
| FR-067 · Privacidad | `account.privacy.deleteHowTo` coincide **literal** con el texto aprobado. **Hallazgo menor:** el texto `partnerLater` («Cuando invites a tu pareja…») se muestra siempre, también con la pareja activa (`src/app/(app)/cuenta/privacidad/page.tsx:26`). **Corregido** en el #206: GO definitivo de GPT sobre `03601b3f` (run 49718174448) y merge en `96dd1db0` el 16 dic 2026 a las 15:28 UTC. Vercel en «success» y producción responde 200. Ahora «Privacidad y datos» elige el texto según el estado de la pareja: sin pareja, con invitación pendiente, con invitación vencida o cancelada, o con la pareja activa. Los fundadores aprobaron el texto y la corrección, literal: «si aprobamos el texto» y «Sí, corrígelo». La comprobación visual en producción con la pareja activa va dentro de V3, en el teléfono, sin agregar un punto nuevo. *Constancia:* esta celda decía «`[PENDIENTE]` la decisión de los fundadores: corregirlo o llevarlo al backlog» |
| 390 y 1440 | Los mismos datos. A 390, sin scroll horizontal; a 1440, el diseño de escritorio propio |
| Exportación (V3 y parte A de V10) | Con permiso del fundador («Sí, descárgala»): JSON, «Preparar archivo», «Archivo listo.». Leído en la página, sin guardarlo en disco: **JSON válido, pero con todas las listas vacías** (la cuenta no tiene movimientos). Muestra que la descarga funciona y que el JSON es válido; **no acredita la parte A de V10** ni el contenido (fila de V10, parte A) |

**Observación para la parte B de V10 (nivel B).** La nota del gestor dice que la exportación no incluye créditos,
cuentas ni patrimonio, la distribución mensual, el flujo ni las proyecciones. Esa lectura sale de una cuenta **vacía** y
del texto de la hoja, que solo nombra movimientos, compartidos, liquidaciones, metas y presupuestos. **El código dice otra
cosa:** `exportTransactions` también lee y añade al archivo, en JSON y en CSV, las recurrencias, la distribución, los
créditos, Patrimonio, el flujo y las proyecciones (`src/lib/db/export.ts:46-66` y `:157`), cada una por su vista con
privacidad. Con una cuenta sin datos, la exportación del 15 dic 2026 no puede mostrar si esas colecciones llegan con
contenido. **Queda para la parte B de V10:** con datos reales, comprobar por tipo que el archivo trae los créditos, las
cuentas, la distribución, el flujo y las proyecciones de cada uno, y nada privado del otro, contando registros sin pegar
contenido. Que la hoja no los nombre es un desajuste de texto, sin decidir.

### P9 · los movimientos de prueba de producción (paso 0 de T092)

Decisión de los fundadores, literal: «anulalos o dejalos ahi sabemos q son de prueba». La 49 (P9) ya prevé anularlos
desde la interfaz, con autorización, conservando la auditoría y verificando que no contaminen los totales.

- **Dónde están:** los 3 movimientos activos están en la cuenta privada de un fundador y no se ven desde la otra cuenta (la
  cuenta con la que el gestor hizo la exportación no tiene movimientos).
- **Qué se hace:** se anulan como **primer paso de T092**, con ese fundador conectado, desde la interfaz ([guía de
  configuración inicial](guia-configuracion-inicial.md), paso 0). En la interfaz es «Eliminar gasto», que anula el movimiento y conserva la auditoría. Después, ese fundador comprueba que no cuentan en
  los totales de Yo, y los dos, que no aparecen en Nosotros.
- **`[PENDIENTE]`:** fecha ___; los 3 anulados (sí/no) ___; los totales sin esos movimientos (sí/no) ___.

### P5 · muestreo de los registros de FR-013 durante los 7 días

Rige desde T094 y sustituye, por la aprobación expresa de la 49 (P5), la exigencia de cubrir los 7 días completos con
ventanas de 1 hora (F118-4). **No afirma cobertura completa.**

- **Ventanas declaradas:** cada fundador avisa al gestor cuando termina una sesión de uso. El gestor revisa los registros
  de Vercel de producción dentro de la retención (1 hora en Hobby; la suscripción la comprueba la dueña) y anota la
  ventana: el inicio, el fin y el número de líneas revisadas. Las horas sin revisar quedan como **no revisadas**, no
  como limpias.
- **Qué se busca:** las mismas familias de búsquedas de T098 (importes, tokens, correos, contraseñas, notas y
  descripciones, nombres e ids), sin buscar con cifras ni datos reales: los patrones son genéricos.
- **Qué se registra:** solo recuentos y PASS, FAIL o NO VERIFICADO por ventana. **No se exportan ni se copian registros**
  ni fragmentos de ellos, y no se contrata infraestructura (ni drenajes ni planes de pago).
- **Si aparece una fuga,** sigue siendo crítica: para el periodo y sigue la 25.5 (T096).
- **Lo que no cubre:** la revisión repetida de FR-013 del nivel B sigue pendiente; el muestreo es su procedimiento, no su
  cierre.

## Revalidación con datos reales (decisión 32.3)

*Desde el 2 dic 2026 incluye también SC-006 de la 006 y SC-005 de la 007 (decisión 32.5).*

**Pendiente.** Empieza con el uso con datos reales (decisión 32.1, enmendada por la 34.28). No es parte de los 7 días de D4 ni los alarga, y no se da por superada
porque terminen. Los criterios son los del análisis §8.3. La hacen los dos fundadores con su uso, y la registra el gestor. Un fallo crítico
dentro de los 7 días sigue con la 25.5 y T096. Uno que aparece después, en la observación longitudinal, deja la fila afectada pendiente
hasta que se corrija y se verifique la corrección, sin reiniciar automáticamente D4 fuera de su periodo (F135-7). Lo no crítico va a la
lista de MVP-2.

| Spec | Criterio de cierre | Inicio | Cierre | Resultado |
| --- | --- | --- | --- | --- |
| P1 · Presupuesto integral v1 | Un ciclo mensual completo de la distribución mensual | | | pendiente |
| K · Cuentas, activos y patrimonio | Un ciclo de actualización de saldos (umbrales de Q16) | | | pendiente |
| P2 · Flujo y liquidez | Según la evidencia de K | | | pendiente |
| E · Proyecciones y escenarios | Según la evidencia de K | | | pendiente |
| 006 · SC-006 con un plan real (decisión 32.5) | Los dos leen sin ayuda el total, el presupuesto y «quién pagó» de un plan real, y ninguno interpreta la diferencia como deuda | | | pendiente |
| 007 · SC-005 con sus propios datos (decisión 32.5) | Los dos distinguen sin ayuda lo previsto de lo real en el calendario, con sus propios datos, como dice SC-005 | | | pendiente |

## Periodo de uso (D4)

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30).** El periodo es
> el de la validación por uso real, aplazada hasta que Planes, Recurrentes y calendario y
> el Presupuesto integral v1 estén aceptados y en producción (30.6). Esta sección y «Valoraciones» se
> llenan cuando ocurra, en un PR documental posterior; no condicionan la declaración de
> MVP-1.
>
> **Enmienda del 2 dic 2026 (maestro, decisión 32):** el periodo y el uso con datos reales empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes.

Llenan T094–T096.

## Aprobaciones de los fundadores en el PR B (T067)

| Qué | Requisito | Texto o alcance | Aprobado | Dónde |
| --- | --- | --- | --- | --- |
| Cómo pedir la eliminación de la cuenta (Mi cuenta → Privacidad) | FR-067; contrato de borrado §8; T057, T061 | «Para pedirla, escribe a quien administra Juntia. Te pedirá que confirmes por escrito y solo después la hará a mano; si compartes datos con tu pareja, cada persona confirma por su cuenta.» | Fundadores, 19 nov 2026, vía el gestor | `src/lib/copy/es.ts` (`account.privacy.deleteHowTo`), PR B |
| Lo visual del PR B: las capturas a 390 y 1440 en los dos temas | T067 | «¿Aprobáis lo visual del PR B?» | Los dos, el 2 dic 2026: «Sí, aprobado» (vía el gestor) | `evidence/pr-b-*.png` |

## Valoraciones (FR-081)

Llena T100.

## Lista de MVP-2 (FR-083)

Llenan T011, T055 y T101.

### T101 · Lista de MVP-2, **aceptada por los fundadores** (2 dic 2026)

Cada fila tiene dueño. **Aceptada por los fundadores el 2 de diciembre de 2026**, vía el gestor. A la pregunta «¿Aprueban
la lista de MVP-2 (T101) y la excepción de Android (T102)?», con los dos borradores presentados tal como estaban aquí,
la respuesta fue, literal: «Sí, las dos». *Constancia:* hasta esa fecha esta sección era un borrador «pendiente de aprobación
de los fundadores».

| # | Elemento | Origen | Dueño | Cuándo |
| --- | --- | --- | --- | --- |
| 1 | Revisión de la tabla de idempotencia: hoy sin purga, con 15 filas y 32 kB (T099) | Q12; FR-068 | El gestor | MVP-2 |
| 2 | Issue #53, la fila optimista doble | Q2 | Los fundadores, si molesta en el uso diario | MVP-2 |
| 3 | «Descartar» en Anotar y el cierre de la meta con View Transition | Q11 | El gestor, con diseño | MVP-2 |
| 4 | Medición de campo (RUM) de Core Web Vitals | Q5 | El gestor | MVP-2 |
| 5 | El nivel 2 nocturno de CI | Q3 | El gestor | MVP-2 |
| 6 | S-1 a S-8, pendientes de valoración | 30.8; `docs/BACKLOG_MVP2.md` | Los fundadores | Valoración futura |
| 7 | **F130-11:** la concurrencia de la asociación del plan al Mover a Pareja. Es un riesgo residual aceptado por los fundadores («Sí, ratificado»): la segunda lectura reduce la ventana entre la lectura y la escritura, pero no es atómica | Revisión del PR #130 | El gestor (ADR y migración si se amplía el contrato) | **Antes de abrir al público** |
| 8 | Pruebas de exportación de **liquidaciones** y **retiros de meta**, el hueco de F131-32 | Revisión del PR #131 | El gestor | MVP-2; mientras tanto, lo cubre la exportación con datos reales del nivel B |
| 9 | `tests/app-port.test.ts` en Windows: falla «nombra el PID real del proceso que escucha (Windows)» también en la base; el CI de Linux lo salta | Revisiones de los PR #128 y #130 | El gestor | MVP-2 |
| 10 | Los fallos no críticos de la validación por uso real | FR-083 | Los fundadores | Se añaden cuando ocurra (30.6) |
| 11 | La hidratación de la pila de metas: primera interacción en frío (la excepción de D3 del 2 dic 2026) | 004-T054; decisión de los fundadores del 2 dic 2026, «Excepción + MVP-2 (Recomendado)» | El gestor, con diseño | MVP-2 |

### T102 · Excepción de Android: **EXCEPCIÓN APROBADA** (2 dic 2026)

Estado: **«EXCEPCIÓN APROBADA»**, nunca «verificado» ni «superado». Aprobada por los fundadores el 2 de diciembre de
2026, vía el gestor, en la misma respuesta que T101: «Sí, las dos». Ninguna de estas verificaciones se ejecutó; su
revalidación sigue siendo condición del gate de apertura al público (nivel C, 31.4). T003 queda hecha en este mismo PR, así que T102 queda cerrada (F132-5). *Constancia:* hasta esa fecha esta
sección era un borrador «pendiente de aprobación de los fundadores». Los cinco datos de la decisión 12:

| Verificación que no se ejecutó | Motivo | Riesgo residual | Mitigación | Quién la revalida y cuándo |
| --- | --- | --- | --- | --- |
| 002-T086, parte Android: el teclado nativo y la máscara COP con teclados de terceros | Ninguno de los dos fundadores tiene un Android (decisión 12) | Un teclado de terceros podría tapar el campo o romper la máscara del importe | Emulación de Chrome, axe y las pruebas de componentes de la máscara | Los dos, con un Android de gama media, en el gate de apertura al público (nivel C, 31.4) |
| 002-T090 (001-T074): sombras táctiles en gama media | Igual | Sombras o estados táctiles poco visibles | Emulación de Chrome y revisión visual en iPhone | Igual |
| 002-T092 (001-T075): TalkBack | Igual | Etiquetas o un orden de lectura distintos en TalkBack | axe en CI y VoiceOver (nivel C) | Igual |
| 002-T095: respaldo tipográfico de Onest | Igual | Que una fuente de respaldo cambie medidas y cortes | `next/font` con respaldo métrico y pruebas de geometría en Chromium | Igual |
| Springs a ≥ 55 fps en Android de gama media (MOTION_SYSTEM) | Igual | Animaciones por debajo de 55 fps | Laboratorio en Chromium con CPU 4× (FR-053) y movimiento reducido disponible | Igual |

## SC-001 a SC-012

Llena T103.

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30.5).** SC-011 se
> mantiene en la tabla con el estado «Pendiente · validación por uso real (30.6)». No es
> una excepción ni una prueba superada: solo cambia su momento, y queda fuera de lo que
> debe estar superado para cerrar el PR C y declarar MVP-1. FR-002 y SC-003 siguen sin
> filas abiertas.
>
> **Enmienda del 29 de noviembre de 2026 (decisión 31).** SC-007 queda «TRASLADADO a B»
> y SC-010, «TRASLADADO a C», con su condición y su responsable. De SC-005, la medición en
> iPhone con el Mac (T088) es del nivel C. Ninguno se presenta como superado.
>
> **Precisión del 1 de diciembre de 2026 (decisión 31).** SC-009 queda «TRASLADADO · antes
> del uso con datos reales» (V14, T097), nunca como superado.
>
> **15 de diciembre de 2026.** La copia y la restauración real de V14 (T079 y T097) están hechas, con su salida en «Antes
> del uso con datos reales»; la cadencia semanal (FR-062) sigue pendiente en su fila.
>
> **SC-008, en dos partes (F131-28).** Fila «SC-008 · parte A»: telemetría, errores y registros (T080, T098) y el bloque G de la sesión de FR-013;
> cierra la aceptación técnica. La red de V3 y la exportación del gasto ficticio pasan a antes del uso real (decisión 31, precisión del 2 dic 2026). Fila
> «SC-008 · parte B»: la exportación con datos reales de cada fundador, «TRASLADADA (decisión 31) — uso real (nivel B)»,
> sin darse por superada.

| SC | Run o salida | Estado |
| --- | --- | --- |
| SC-001 | Run 46315090422 sobre `2a99a3e`: `app`, `db` (ensayo de restauración con N1–N11), `e2e` (las cinco specs) y `a11y-session`, en verde | salida real |
| SC-002 | Run 46315830501 sobre `2a99a3e`: `webkit-e2e-1` y `webkit-e2e-2`, en verde, con una omisión declarada (`goals.e2e.ts:413`, solo Chromium) | salida real |
| SC-003 | Inventario heredado, §1 y §2 | salida real: §1 y §2 sin filas abiertas; 004-T054, con la excepción aprobada de D3 del 2 dic 2026. *Constancia:* antes, «abierta» por 004-T054 |
| SC-004 | Barrido del run 46200960499 (reutilizado de `d99a71e`, excepción del #121) | salida real |
| SC-005 | Run 46201658127: Chromium, WebKit y Firefox («Tabla de CWV») | salida real con excepción aprobada (26.1) en Balance, Plan, Metas y A2 en Firefox; la parte del iPhone con el Mac (T088), «TRASLADADO a C» |
| SC-006 | `inp-release.jsonl` del run 46201658127: máximo 184 ms | salida real |
| SC-007 | — | TRASLADADO a B |
| SC-008 · parte A | T080 y T098 (17 búsquedas, 0 coincidencias), el bloque G de la sesión de FR-013 y, para el procedimiento, V15 (T053) | salida real; la red de V3 y la exportación del gasto ficticio, «TRASLADADA (decisión 31) — antes del uso real» |
| SC-008 · parte B | — | TRASLADADA (decisión 31) — uso real (nivel B) |
| SC-009 | — | TRASLADADO · antes del uso con datos reales |
| SC-010 | — | TRASLADADO a C |
| SC-011 | — | Pendiente · validación por uso real (30.6) |
| SC-012 | La «Tabla de CWV»: ninguna cifra rotulada «p75» | salida real |
