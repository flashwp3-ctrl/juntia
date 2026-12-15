# TESTING.md — Cómo se prueba Juntia

Documento operativo. La decisión y su justificación están en
[`docs/adr/ADR-011`](adr/ADR-011-estrategia-de-pruebas-y-ci.md), que está en estado
**Aceptado** por los fundadores el 3 de noviembre de 2026 (maestro §15.10). Lo que
describe aquí es un **contrato aprobado, pendiente de implementación**: todavía no hay scaffold ni suite ejecutada, y lo no medido sigue marcado como objetivo.

**Terminología:** «spec E2E *n*» es una spec de Playwright de la tabla de §4. Una
**especificación** (001, 002…) es un slice de producto. No se confunden.

> **Nada de lo que hay aquí se ha ejecutado todavía.** No existe scaffold de
> aplicación (maestro §15.1), no hay `package.json` y no hay suite. Los comandos
> describen el destino. Cada uno lo crea la especificación que trae lo que
> controla: la 001 crea los que no dependen de Supabase ni de auth, y P0-1 el
> resto (§3, «Arranque progresivo de `verify` y del CI»).
>
> Los presupuestos de tiempo son **objetivos razonados y todavía no medidos**.
> **Pasan a bloquear cuando existan tres de las cinco specs E2E y el dominio
> cubra DEC-G04 y balances** — el cierre de P0-2. Hasta ese hito el job mide,
> reporta y avisa, sin fallar; después, superar el presupuesto del humo falla el
> build (§9). La cláusula anticliquet, en cambio, aplica desde hoy.

> **Enmienda de ADR-011 del 5 de diciembre de 2026 (§10, C1–C6). C1, C2, C4 y C6 están implementados en el PR de
> herramientas (#152, `eaab4d5`) y C3 en su PR propio (#154, `f66d77d`), con las mediciones del 5 de diciembre; C5
> sigue pendiente de su medición y no está implementado.** Los
> fundadores aprobaron llevar a GitHub Actions la mayor parte de las verificaciones costosas. En resumen:
>
> - el gate del candidato final corre la suite completa, sin selector (C1);
> - los borradores corren CI con los selectores en cada push (C2);
> - `db` va partido en tres jobs paralelos, `db-sql`, `db-integration` y `restore-drill` (C3);
> - cada gate deja un informe ligero y cuenta aparte las pruebas intermitentes (C4);
> - las cachés siguen acotadas (C5);
> - una prueba del workflow protege el repositorio público (C6).
>
> `juntia-dev` queda para el desarrollo interactivo, la validación visual, las pruebas dirigidas y la infraestructura
> remota. **Con el PR de herramientas, el workflow funciona así**, y donde el texto de abajo diga otra cosa, rige esto:
>
> - **Modo.** Un PR que no es borrador corre en modo `full`; un borrador y un lanzamiento a mano, en `partial`. Cada job
>   declara al principio de su resumen el modo, el HEAD y la base.
> - **Borradores (C2).** `app` entero; los tres jobs de base de datos, juntos, solo si el diff toca sus capas
>   (`scripts/db-select.mjs`, con su guardia de imports en `tests/db-select.test.ts`; sin diff o con el selector caído,
>   corren); `e2e` y `a11y-session` con sus selectores. La variable del repositorio `JUNTIA_CI_BORRADORES=off` apaga C2; sin ella, está encendido.
> - **Gate completo (C1).** Sin selectores. El job `gate-completo` (`scripts/ci-gate.mjs`) acredita el gate solo si cada
>   control obligatorio corrió con pruebas, con todos los archivos de cada suite por archivo, sobre el HEAD, la base y el
>   merge sintético del evento. Es el único check que acredita C1.
> - **Base de datos partida (C3).** El antiguo job `db` son tres jobs paralelos, cada uno con su Supabase del runner:
>   `db-sql` (pgTAP y tipos generados), `db-integration` (integración de servidor, con los tres proyectos de Vitest de
>   `npm run test:integration`: `integration`, `integration-deletion` e `integration-locks`) y `restore-drill` (ensayo
>   de restauración con sus controles negativos, con Supabase y además PostgreSQL 17 plano; sube también la descripción
>   de Auth y el inventario de firmas y ACL). Ningún control se quitó: `gate-completo` exige los tres con sus informes.
>   Cada uno conserva lo de `db`: aviso a 360 s, que no bloquea, el umbral operativo de ~570 s de la spec 007 y el tope
>   duro de 10 min (ADR-011 §10, C3, tabla de límites). Medido el 5 de diciembre de 2026 (runs 47549698443,
>   47565815682 y 47569679530), `db` duró 445–578 s; las mediciones de C3 están en «Estado de C1–C6», abajo.
> - **Jobs del gate.** Son seis, los de `GATE_JOBS` en `scripts/ci-gate.mjs`: `app`, `db-sql`, `db-integration`,
>   `restore-drill`, `e2e` y `a11y-session`. `gate-completo` depende de los seis y del guardia (`inputs-guard`).
> - **Informe (C4).** Cada job del gate sube siempre `informe-<job>` (7 días), reducido a una lista cerrada de campos
>   (`scripts/ci-report.mjs`), y cuenta aparte las pruebas intermitentes.
> - **Higiene (C6).** `tests/ci-workflow.test.ts` exige solo lectura, ningún `pull_request_target`, ningún `secrets.*` en
>   jobs de PR y la lista cerrada de rutas de artefactos; `tests/ci-report.test.ts`, el contenido del informe.
>
> **Rige desde ya el procedimiento P1–P8 del mismo día:**
>
> - pruebas dirigidas contra `juntia-dev` con el candado y 2 workers como máximo, sin `e2e:dev` completo
>   obligatorio;
> - el gestor marca listo el candidato final **antes** de la revisión de GPT;
> - si GPT pide cambios, cada push de corrección vuelve a correr el gate;
> - con el GO, mergean los fundadores.
>
> Cuando una spec activa dé una instrucción operativa de iteración o de gate que lo contradiga (por ejemplo, «con el
> GO… marcarlo listo» en T081 de la 007), **rige P1–P8**. Lo que la spec decide sobre su producto y sus pruebas no
> cambia (ADR-011 §10, «P1–P8 prevalecen…»). Las notas de §2, §3, §8 y §9 dicen qué cambia en cada lugar.

### P1–P8: el uso de `juntia-dev` (5 de diciembre de 2026)

Los fundadores aprobaron el procedimiento el 5 de diciembre de 2026, después de que Supabase avisara que `juntia-dev`
había agotado su presupuesto de Disk IO (ADR-011 §10, «Origen»). En P3 eligieron la opción de marcar listo el
candidato final antes de la revisión adversarial (ADR-011 §10, C1, punto 1). **El procedimiento todavía no tiene
número de decisión en el maestro §15.10**: ADR-011 §10 deja su registro allí pendiente del gestor, y este documento no
le asigna uno.

| # | Regla |
| --- | --- |
| P1 | Desarrollo y rondas de corrección: `verify` y **solo** las pruebas dirigidas del área tocada (un `.e2e.ts`, un `.a11y.ts` con `-g`, la integración del archivo afectado), con el candado |
| P2 | La corrida completa de `e2e:dev` antes de pedir la revisión deja de ser obligatoria: la reemplaza el gate de C1 |
| P3 | El gestor marca listo el **candidato final antes** de la revisión adversarial; cada push posterior vuelve a correr el gate, y el merge sigue exigiendo el GO |
| P4 | `db:dev:reset` solo cuando cambia el esquema de la rama (migraciones nuevas, o pasar de una rama con migraciones a otra sin ellas) |
| P5 | **Dos workers como máximo** contra `juntia-dev`; el paralelismo grande queda para el runner de CI |
| P6 | Ramas con migraciones: en `juntia-dev`, el reinicio, la prueba roja y verde dirigida y el pgTAP del área; pgTAP, integración y E2E completos, en CI. R15 no cambia |
| P7 | `session:dev` con secuencias según el alcance (`--scope`, y `--schema` si la rama trae migraciones), con el mismo candado e inventario (#150) |
| P8 | Recuperación: antes de reanudar, un fundador comprueba en el panel de Supabase que el Disk IO se recuperó; la primera corrida después es dirigida y con 2 workers como máximo |

Lo que P1–P8 no cambia: ninguna prueba se elimina, R15, el GO de la revisión adversarial antes del merge, el candado y
la asignación exclusiva de `juntia-dev`, y la regla de no repetir pruebas para conseguir el verde.

### Estado de C1–C6 (8 de diciembre de 2026)

| Cambio | Estado | Dónde |
| --- | --- | --- |
| C1 · gate completo y `gate-completo` | Implementado | #152 (`eaab4d5`) |
| C2 · borradores con selectores | Implementado; interruptor `JUNTIA_CI_BORRADORES` | #152 |
| C3 · `db` partido en `db-sql`, `db-integration` y `restore-drill` | Implementado | #154 (`f66d77d`) |
| C4 · informe ligero e intermitentes aparte | Implementado | #152 |
| C5 · cachés | **Pendiente de medición.** No hay caché de los binarios de Playwright; sin una medición a favor en el runner, no entra | — |
| C6 · higiene del repositorio público | Implementado | #152 |

Además, #153 (`7d3185c`) corrigió intermitencias del CI que destaparon los primeros gates completos, y #156
(`3366b97`) hizo determinista para cualquier fecha el pgTAP `15_recurring`.

**Mediciones de C3.** Antes de partir, el job `db` duró 445–578 s (runs 47549698443, 47565815682 y 47569679530;
descripción de #154). Partido, en los dos runs del candidato de #154 (47573490997, en borrador, y 47584020579, el gate
completo), cada job duró: `db-sql` ~125–140 s, `db-integration` ~220 s y `restore-drill` ~260–310 s. El reloj de
la parte de base de datos pasa a ser el del más lento, `restore-drill`.

**Lo que la revisión del PR #154 dejó fuera, sin decisión nueva:**
- no se parte `a11y-session` todavía;
- no se instala PostgreSQL 17 en paralelo con `supabase start`;
- no se tocan los presupuestos: el aviso de 360 s de los `db-*` sigue sin bloquear (ADR-011 §10, C3);
- C5 sigue pendiente de su medición;
- la revisión aceptó el riesgo de un re-run parcial de #152.

**`[V]` 8 de ADR-011, cerrada** (que `restore-drill` no depende del estado que dejan pgTAP y la integración): desde
C3, el ensayo corre sobre su propio Supabase recién reiniciado, sin pgTAP ni integración antes, y pasa (runs
47573490997 y 47584020579, sobre `44344b4`, el HEAD con el GO definitivo de #154).

---

## 1. El principio, en una frase

**Una prueba E2E se justifica cuando valida una integración o recorrido observable
que las capas inferiores no garantizan en conjunto.** No hace falta que ninguna de
sus partes sea detectable por separado: basta con que la costura entre ellas
—navegación, sesión, estado de cliente— no esté garantizada por ninguna.

Lo que no es un E2E: reproducir en el navegador una comprobación que una capa
inferior ya hace entera. La pregunta práctica es **«¿qué se rompería sin que
ninguna capa inferior se entere?»**. Si la respuesta es «nada», bájalo de capa.

Y el corolario, que importa más: **los tests derivan de los criterios de
aceptación, nunca de lo que hace la implementación.** Un test escrito mirando el
código afirma el bug además de la función.

---

## 2. Comandos

**El contenido de los controles es uno solo:** lint + typecheck + unit de dominio
+ **componentes (RTL selectivo)** + tests SQL/RLS. Es el mismo enunciado que usa el
ADR, palabra por palabra. **Dónde corre cada parte** lo fija ADR-011 §9: `verify`
local ejecuta los cuatro primeros y marca SQL/RLS «SOLO EN CI — pendiente de
resultado»; el gate completo del PR los ejecuta todos, sobre el mismo commit.

**Esa definición es el destino, no el primer día.** La especificación 001 no tiene
Supabase, migraciones ni auth, así que su `verify` no puede correr SQL/RLS. Cada
control entra con la especificación que trae lo que controla, y mientras tanto se
declara **no aplicable**: ver «Arranque progresivo de `verify` y del CI» en §3.

**Sin Docker en local** (ADR-011 §9, decisión 17 del maestro). Hay dos conceptos:

- **`verify` local** ejecuta lint, typecheck, dominio y componentes. Los tests
  SQL/RLS, la integración de servidor y las E2E aparecen como «SOLO EN CI —
  pendiente de resultado», nunca como pasados ni como «no aplicable» una vez que
  existen.
- **El gate completo del PR** es `verify` más los jobs 3 y 4 de CI sobre el mismo
  commit. Esos jobs corren en todo PR de código desde que existen, sin filtro de
  rutas.

Para probarlos en una rama sin abrir el PR: `gh workflow run ci.yml --ref <rama>`,
que ejecuta los mismos jobs que un push. Ninguna función, política o migración
está probada sin la salida de ese job en ese commit.

*Precisión y enmienda del 5 de diciembre de 2026 (ADR-011 §10):*

- **«Sin filtro de rutas» quiere decir que el job corre.** No quiere decir que corra todas las pruebas. Desde la 004
  y la decisión 21, `e2e` y `a11y-session` eligen por área qué specs y qué archivos a11y corren, y `a11y-session` se
  salta si el PR solo toca archivos neutros (§3).
- **Con C1**, el gate del candidato final corre todo, sin selector.
- **Con C2**, los agentes no lanzan `gh workflow run`: un borrador corre CI con cada push.

**Iterar contra `juntia-dev` (decisión 18, ADR-011 §9.9).** Mientras se
desarrolla, las capas de base de datos se iteran contra `juntia-dev`, que es
desechable, y no contra el CI: los minutos de GitHub Free no alcanzaban para iterar
en CI (desde el 18 de noviembre de 2026 el repositorio es público y los minutos ya no
limitan, maestro §15.10, decisión 25.1; los fundadores decidieron mantener la regla
igual). El CI corre solo en los puntos de control del `tasks.md` y en el gate
final, y solo su salida cuenta como evidencia. Los correos reales y el ensayo de
restauración siguen solo en CI. Comandos, guardia y límites: «Iterar contra
`juntia-dev`», al final de esta sección. *Enmienda del 5 de diciembre de 2026 (ADR-011 §10):* el reparto se invierte.
Se itera en el CI de los borradores (C2) y `juntia-dev` queda para lo que dice la nota del principio de este
documento.

| Comando | Qué hace | Presupuesto |
| --- | --- | --- |
| `npm run verify` | lint + typecheck + unit de dominio + componentes; los tests SQL/RLS aparecen como «SOLO EN CI — pendiente de resultado» (ADR-011 §9). **El comando por defecto.** | **< 90 s** (comando) |
| `npm run test:unit` | Vitest, proyecto `domain`, suite completa | **< 15 s** (comando) |
| `npm run test:unit -- --changed` | Solo lo afectado por los cambios. Para el bucle local | — |
| `npm run test:components` | Vitest, proyecto `components` (RTL selectivo, §10.1) | sin presupuesto propio; dentro de `verify` |
| `npm run test:db` | `supabase test db` contra Supabase local. **Solo en CI** (ADR-011 §9) | **< 60 s**, medido dentro del job 3 |
| `npm run test:e2e:smoke` | Playwright, specs de humo del PR, solo Chromium | **< 3 min** (job de CI) |
| `npm run test:e2e` | Playwright, las cinco specs, Chromium + WebKit | nivel 2 |
| `npm run test:a11y` | axe sobre las rutas **ya implementadas**, en los dos temas (§3) | PR y nivel 2 |
| `npm run db:dev:reset` | Reinicia `juntia-dev` con las migraciones de la rama y `supabase/seed.sql` (solo de pruebas). Decisión 18 | — (iteración) |
| `npm run test:db:dev` | Reinicia `juntia-dev` y corre pgTAP de `supabase/tests`, como el job `db-sql`. Decisión 18 | — (iteración) |
| `npm run test:integration:dev` | Integración de servidor contra `juntia-dev`, sin las pruebas de correo. Decisión 18 | — (iteración) |
| `npm run e2e:dev` | Build con `juntia-dev`, E2E sin `@mail` y axe con sesión. Decisión 18 | — (iteración) |

**«Comando» y «job de CI» no miden lo mismo** — ver §9. Un presupuesto de comando
mide solo la ejecución, con las dependencias ya instaladas; uno de job incluye
`npm ci`, la instalación del navegador y el arranque de servicios.

Si vas a ejecutar una sola cosa antes de abrir un PR, ejecuta `verify`.

### Consumo de infraestructura (decisión 45, 13 de diciembre de 2026)

Origen: el 10 y el 11 de diciembre se agotó la cuota de egress de la organización de Supabase (plan Free, 5 GB por ciclo), que
producción comparte. Informe: [docs/audits/2026-12-supabase-egress.md](audits/2026-12-supabase-egress.md).

**Dónde corre cada cosa.** pgTAP, integración, restauración, E2E y axe con sesión corren en GitHub Actions, con un Supabase
efímero en el runner (jobs `db-sql`, `db-integration`, `restore-drill`, `e2e` y `a11y-session`). En el equipo: `verify`. Sin Docker
en los equipos, sin proveedores ni servicios pagos. Los gates no cambian.

**`juntia-dev` está bloqueado por defecto** para pruebas, siembras y mediciones. El bloqueo está en `loadEnvTest`
(`scripts/dev-target/env.mjs`), la única puerta a `.env.test`, y `.claude/settings.json` deniega los comandos a los agentes. Solo un
fundador puede habilitar **un** comando, en una terminal interactiva (PowerShell o Windows Terminal), con
`$env:JUNTIA_ALLOW_DEV_CLOUD="1"`, y la quita al terminar. No es un muro contra una acción deliberada: quien lea `.env.test` por
su cuenta lo salta, y hacerlo incumple este contrato.

**Umbrales preventivos** (sobre la cuota del ciclo, en el Usage Dashboard):

| Señal | Qué se hace |
| --- | --- |
| 50 % (2,5 GB) | Se informa a los fundadores y se anota de dónde viene |
| 70 % (3,5 GB) | Se detiene toda operación alojada que no sea imprescindible hasta que los fundadores decidan |
| Un día con más de 250 MB | Anomalía: se investiga ese mismo día |
| Crecimiento sin operaciones que lo expliquen | Se trata como posible acceso no autorizado: rotar la contraseña y la clave secreta |

**Quién mira.** Los agentes no tienen acceso al panel: lo revisan los fundadores, **cada día** durante la investigación del
incidente y mientras siga el desarrollo intensivo; después, con una frecuencia proporcional al riesgo (como mínimo semanal) y
siempre tras cada migración o medición alojada. **Antes de una operación alojada** que descargue datos se escribe la estimación de bytes; por encima de 100 MB
necesita el «sí» de un fundador. Quedan prohibidos contra un proyecto alojado `auto_explain` con salida al cliente y los volcados
repetidos.

**Bloqueado también con el opt-in.** Los planes de `auto_explain` hacia el cliente (incluido `seed-volume-d8.mjs --explain`). Y el
arnés de rendimiento de `tests/perf/` (F-1 y la siembra DS-9) **queda suspendido**: solo sabe correr contra `juntia-dev` y hoy
no tiene ruta efímera. No se construye una ahora; volver a usarlo exige un entorno compatible y una decisión.

### Iterar contra `juntia-dev` (decisión 18, ADR-011 §9.9; **suspendido por la decisión 45**)

> **Bloqueado por defecto.** Lo que sigue, P1 a P6 incluidos, solo aplica cuando un fundador lo habilita para un comando. Los
> agentes iteran con `verify` y con el CI del borrador.

Antes, mientras desarrollabas, las capas de base de datos se iteran contra `juntia-dev`
(`itfrhnadovezpahikuol`), que es desechable y no guarda datos reales. **Nada de lo
que sale de aquí es evidencia**: el gate sigue siendo `verify` más los jobs de base de datos
(`db-sql`, `db-integration` y `restore-drill`; antes de C3, `db`) y `e2e` del CI sobre el mismo commit, y el CI corre solo en los puntos de control
del `tasks.md` y en el gate final (ADR-011 §9.8).

**Preparación, una vez por equipo.** Un fundador copia `.env.test.example` como
`.env.test` en la raíz del clon principal (los worktrees lo encuentran allí) y lo
rellena desde el panel de `juntia-dev`: URL, clave publicable, una clave secreta
propia para pruebas y la conexión del pooler de sesión. `.env.test` está en
`.gitignore` y el runner se niega a usarlo si `git check-ignore` no lo confirma.
Hace falta `psql` (el cliente de PostgreSQL 17; en Windows se encuentra solo en
`C:Program FilesPostgreSQL<versión>in`). Sin Docker (decisión 17).

| Comando | Qué corre | Qué se salta, declarado en su resumen |
| --- | --- | --- |
| `npm run db:dev:reset` | `supabase db reset --db-url` (CLI 2.121.0, la del CI) con las migraciones de la rama y `supabase/seed.sql`; después comprueba el número de migraciones y el esquema `tests` | No hay semilla de producción: `seed.sql` es solo de pruebas (esquema `tests` y correos `@seed.test`) |
| `npm run test:db:dev` | Primero `db:dev:reset` (como el job `db-sql`, pgTAP supone la base recién reiniciada); después, cada archivo de `supabase/tests` con `psql`, con las reglas de `pg_prove` (ningún `not ok`, plan exacto, `psql` sin error). `supabase test db` necesita Docker | `db:types:check` (`gen types --local` necesita Docker), el ensayo de restauración y sus controles negativos, N1 a N11 (§9.6; «Controles negativos del ensayo», al final), y los artefactos de los jobs `db-sql` y `restore-drill` |
| `npm run test:integration:dev` | Los tres proyectos de Vitest de `npm run test:integration` (`integration`, `integration-deletion` e `integration-locks`; `INTEGRATION_PROJECTS` en `scripts/dev-target/e2e-plan.mjs`), con 2 workers como máximo (P5) y timeouts de 60 s por la latencia hasta East US | Las pruebas que envían o leen un correo (`it.skipIf(sendsMailOnDev)`) y el 40P01 real de `money.test.ts`, cuya carrera de interbloqueo no se reproduce de forma fiable con la latencia de dev; el resumen las lista por nombre |
| `npm run e2e:dev` | `next build` con la URL y la clave publicable de dev, `--project e2e --grep-invert @mail` y `--project a11y` con `A11Y_JOB=e2e` | Las E2E etiquetadas `@mail` (registro, recuperación, Mailpit), listadas por nombre, y el proyecto `evidence` |
| `npm run e2e:dev -- <args>` | El mismo `next build` y solo lo que digan los argumentos, reenviados a Playwright: un `.e2e.ts`, `--grep` u `--only-changed` corren en `--project e2e`; un `.a11y.ts`, en `--project a11y` con `A11Y_JOB=e2e`; `--project e2e|a11y` elige el proyecto. Siempre con `--grep-invert @mail` | Todo lo que los argumentos no piden. Solo se admite una lista blanca (F55-1): archivos de `tests/` terminados en `.e2e.ts` o `.a11y.ts`, `--grep`/`-g` con un patrón que no empieza por `-`, `--only-changed [ref]` y `--project e2e|a11y`. Cualquier otro argumento se rechaza antes del guardia y del bloqueo |
| `npm run session:dev` | La secuencia completa de una sesión con el bloqueo tomado **una sola vez**: `verify`, `db:dev:reset`, el inventario de migraciones, pgTAP, la integración, el `e2e:dev` completo y el inventario de cierre. Una precondición fallida omite los controles; un control fallido no detiene los demás, y el código final no es cero. Con `--scope=<archivo o área>` (y `--schema` en las ramas con migraciones), solo las pruebas del alcance (P7) | Lo mismo que los cuatro comandos que encadena; con `--scope`, también lo que queda fuera del alcance |

**Qué correr mientras iteras.** Lo fija el procedimiento de pruebas aprobado por los fundadores
el 5 de diciembre de 2026, tras la alerta de Disk IO de `juntia-dev`. Reemplaza la regla del 7
de noviembre de 2026. No elimina ninguna prueba: cambia dónde y cuándo corre cada una.

- **P1 · Mientras desarrollas y en las rondas de corrección**, corre `verify` y solo las
  pruebas dirigidas del área que tocas contra `juntia-dev`, con el bloqueo:
  `npm run session:dev -- --scope=<archivo o área>`. Para una sola cosa sirven también los
  comandos sueltos dirigidos: `npm run e2e:dev -- <archivo>.e2e.ts` (o `.a11y.ts`, `--grep`,
  `--only-changed`) y `npm run test:integration:dev -- <nombre>`.
- **P2 · El `e2e:dev` completo ya no es obligatorio**, ni antes de cada push ni antes de la
  revisión adversarial. Sigue disponible.
- **P3 · El gate de GitHub Actions es la evidencia completa de lo que selecciona**, con su
  propio Supabase efímero. Hoy el gate elige las E2E y el axe por área (`e2e-select` y
  `a11y-select`, §3): al pasar a listo corre la suite completa solo si el PR toca algo
  compartido. La enmienda de ADR-011 (§10, C1) decide que el gate del candidato final corra
  sin selector; hasta que lo implemente el PR de herramientas del workflow, corre con los
  selectores.

  El gestor marca el PR listo cuando la sesión declara el candidato final, **antes** de la
  revisión de GPT. Hasta que llegue el GO, la descripción dice «sin GO», y el merge sigue
  exigiéndolo.
- **P4 · `juntia-dev` se reinicia solo si el esquema cargado no es el de la rama**.
  `session:dev -- --scope=… --schema` lo comprueba y omite el reinicio si ya coincide.
- **P5 · Como máximo 2 workers contra `juntia-dev`.** Lo aplica el runner (ver «Workers contra
  `juntia-dev`» más abajo).
- **P6 · En las ramas con migraciones**, en `juntia-dev` van tres cosas: el reinicio, la prueba
  dirigida (primero en rojo y luego en verde) y el pgTAP del área. Se corren con
  `session:dev -- --scope=… --schema`. El pgTAP, la integración y las E2E completas corren en CI.
  R15 no cambia.
- **P8 · Después de una alerta de Disk IO de Supabase**, no se corre nada pesado contra
  `juntia-dev` hasta que un fundador confirme en el panel que el balance se recuperó.

*Corrección del 5 de diciembre de 2026:* la regla del 7 de noviembre decía que, al pasar a
listo, el CI corría la suite completa. No era exacto: corre lo que eligen los selectores por
área (P3).

**Diferencia del stack alojado, resuelta el 6 de noviembre de 2026.** En `juntia-dev`, las funciones de
`pgcrypto`, `uuid-ossp` y `pg_stat_statements` son de `postgres`; en el runner, de `supabase_admin`. Los fundadores
eligieron excluir del inventario F40-2 solo las funciones que pertenecen a una extensión (`pg_depend`, `deptype = 'e'`),
igual en CI y en dev, y probar que la API de datos no expone `extensions` (ADR-013 §5.4, nota de esa fecha).

Lo que no cubre dev, en una línea: **correos, ensayo de restauración, tipos
generados y cualquier evidencia**. Dev no tiene Mailpit, y su correo integrado
admite 2 envíos por hora y solo a miembros de la organización.

**El guardia de destino** (`scripts/dev-target/guard.mjs`, con su prueba de unidad
en `tests/dev-target-guard.test.ts`) corre antes de cualquier conexión y se repite
dentro del proceso de pruebas antes de cada escritura (`tests/support/dev-target.ts`).
Se niega, con un mensaje que nombra la variable y nunca su valor, si:

- el ref de producción `enwaxmwgldqohfawxhdm` aparece en cualquier variable de
  `.env.test` o del entorno, también dentro del payload de una clave JWT heredada;
- la URL no es exactamente `https://itfrhnadovezpahikuol.supabase.co`;
- la conexión no es la directa de dev ni el pooler de sesión con el usuario
  `postgres.itfrhnadovezpahikuol` (el pooler de transacción, 6543, se rechaza), o lleva
  parámetros, fragmento o varios hosts: libpq deja que `?host=`, `?hostaddr=`, `?user=`,
  `?port=` o `?service=` anulen la cabecera, así que la URL tiene que ser exactamente
  `postgresql://usuario:contraseña@host:5432/postgres`;
- una clave no es de Supabase o es una clave JWT de otro proyecto o rol;
- `supabase/.temp/project-ref` existe y no es dev, en el worktree **o** en el checkout
  principal (quickstart §3 de la 002).

**Entorno de libpq limpio.** psql (el runner y `tests/integration/support/sql.ts`) y la
CLI de Supabase no heredan ninguna variable `PG*` (`PGHOSTADDR`, `PGSERVICE`,
`PGSERVICEFILE`, `PGPASSFILE`, `PGSSLMODE`…): se quitan todas y se ponen solo las que
salen de la URL validada, con TLS obligatorio (`cleanPgEnv` en el guardia).

**La contraseña de la base no va en la línea de órdenes.** `db:dev:reset` pasa a la
CLI la URL **sin** contraseña en `--db-url` y la contraseña en `PGPASSWORD`, dentro de ese
entorno limpio; el lanzador de la CLI 2.121.0 corre con `node` directamente desde la
caché de npx, sin npm de por medio, así que tampoco hay log de npm con la orden. psql
nunca recibe la URL como argumento. Riesgo que queda: la contraseña está en el
entorno de esos procesos hijos, que en Windows y Linux solo puede leer el mismo usuario
del equipo.

**La clave secreta** solo la leen `scripts/dev-target` y el soporte de pruebas, con
nombres que la app no usa (`JUNTIA_DEV_*`, nunca `NEXT_PUBLIC_`). El lint prohíbe
esos nombres, `SECRET_KEY`, `sb_secret_` y `.env.test` en `src/`, y que `src/` importe
nada de `scripts/` (por ruta, alias, `export … from`, `import()` o `require()`). El build de
`e2e:dev` y el servidor de la app arrancan sin la clave secreta ni la conexión, y
Playwright nunca reutiliza un servidor abierto: si el puerto de la app está ocupado,
`e2e:dev` se niega. La salida de cada paso pasa por un filtro que oculta la
clave y la contraseña de la base.

**Puerto de la app: 3400** (7 de noviembre de 2026). El 3000 y el 3100 son de otro
proyecto del mismo equipo. Una sola fuente, `scripts/app-port.mjs`: la variable `PORT`
del shell (no la de `.env.local`), 3400 por defecto; un segundo servidor usa `PORT=3500`.
La leen `npm run dev` y `npm run start` (por `scripts/next.mjs`), `playwright.config.ts`
(`baseURL` y `webServer`) y `e2e:dev` (`SITE_URL`). El `SITE_URL` del CI y el `site_url`
de `supabase/config.toml` no pueden leerla y fijan 3400; `tests/app-port.test.ts` falla si
se separan. Playwright **nunca** reutiliza un servidor (`reuseExistingServer: false`): uno
abierto podría ser de otro proyecto o de otra rama de Juntia. Antes de arrancar,
`next.mjs`, la configuración de Playwright y `e2e:dev` comprueban que el puerto esté
libre; si no lo está, se niegan con el PID y el nombre del proceso que lo tiene y no
cierran nada: ciérralo tú si es tuyo o espera. En `juntia-dev`, Authentication › URL
Configuration necesita `http://localhost:3400` como Site URL y `http://localhost:3400/**`
en las Redirect URLs solo para los enlaces de correo de una prueba manual con
`npm run dev`; `e2e:dev` no lo necesita, porque salta las pruebas `@mail`. Un segundo
servidor en `PORT=3500` necesita su propia redirección permitida en Auth
(`http://localhost:3500/**`) para las pruebas manuales de correo. `npm run dev` y
`npm run start` rechazan `-p`/`--port` en los argumentos: el puerto se fija solo con `PORT`.

**Un agente a la vez.** Cada comando crea el directorio `juntia-dev.lock` en la
carpeta común de git (`.git/` del clon principal). `mkdir` es atómico: de dos agentes
que lo intentan a la vez, solo uno lo crea. Dentro deja `owner.json` con la rama, el
comando, la hora, el equipo, el PID y un identificador único de la ejecución, escrito
con un rename para que nunca se lea a medias. Si el dueño está vivo, el comando se
niega y dice quién. **El bloqueo nunca se recupera solo**: si su dueño murió de golpe
(SIGKILL, cierre de la terminal, apagón) o los metadatos no se pueden leer, el comando
se niega igual, porque un descendiente podría seguir escribiendo en dev o el PID pudo
reutilizarse. Se libera a mano: `npm run dev:unlock` enseña a quién pertenece y no toca
nada; `npm run dev:unlock -- --force` lo borra, después de comprobar que no queda
ningún proceso de ese comando. Con Ctrl+C o SIGTERM se termina el **árbol entero** del
hijo en curso (Windows: `taskkill /PID <pid> /T /F`; POSIX: el hijo corre en su propio
grupo y se señala el grupo, con SIGKILL a los 5 s; si 10 s después del SIGKILL el
árbol sigue vivo, el comando falla de forma explícita y el bloqueo se queda huérfano para
`dev:unlock --force`, nunca se suelta ni se espera para siempre), no empieza ningún paso nuevo, y el
bloqueo se suelta solo cuando ya no queda ningún proceso. Un único punto lo suelta
(`scripts/dev-target/session.mjs`, con el flujo `runInSession` que comparten `run.mjs` y
su prueba): el final normal del comando espera la misma cancelación en curso, y la
sesión conserva el grupo de cada paso hasta comprobar que ya no existe, aunque su
proceso principal haya terminado antes que sus descendientes. **Limitación en Windows:**
`taskkill /T` necesita la raíz viva para encontrar a sus descendientes; si la raíz de un
paso ya terminó, un nieto huérfano no se ve. En POSIX el grupo sí se sigue viendo. Si el comando muere sin pasar por ahí (error fatal, SIGKILL), no se
sabe en qué estado quedó el árbol y el bloqueo se queda huérfano hasta `dev:unlock --force`.

**Una secuencia, un bloqueo: `session:dev` (5 de diciembre de 2026).** Cada comando suelto toma
el bloqueo al empezar y lo suelta al terminar, así que entre dos comandos de una misma sesión
otro agente puede entrar. Ese día pasó: una sesión entró entre el reset de otra y su `e2e:dev`,
y una corrida terminó sobre un esquema que no era el de su rama. Por eso la corrida contra
`juntia-dev` que se cita en un PR se lanza con `npm run session:dev`. Ese comando toma el bloqueo
una vez con `runInSession` y encadena sus pasos (`scripts/dev-target/sequence.mjs`).

**Secuencias según el alcance (P7, procedimiento de pruebas de los fundadores).** Contra
`juntia-dev` basta una secuencia dirigida (P1). La evidencia completa de lo que selecciona es el
gate de CI, que corre cuando el gestor marca el PR listo con el candidato final (P3):

| Forma | Qué corre, con el mismo bloqueo e inventario |
| --- | --- |
| `npm run session:dev -- --scope=<archivo o área>[,…]` | `verify`, el inventario antes de las pruebas, las E2E y el axe del alcance (con `-g <patrón>` o `--grep=<patrón>` si se pasa), la integración del alcance y el inventario de cierre. Sin reinicio ni pgTAP. Si la base no tiene el esquema de la rama, se para y pide `--schema` |
| `… --scope=… --schema` | Lo anterior, más el reinicio y el pgTAP del alcance. Es para las ramas con migraciones. El reinicio solo ocurre si las versiones cargadas no son las de la rama (P4). Si ya coinciden, lo omite y avisa. Con `--schema=reset` se fuerza: hace falta si editaste una migración ya aplicada, porque las versiones iguales no garantizan el mismo contenido. Si se omite el reinicio, solo corren los pgTAP que admiten datos existentes; los demás se nombran como omitidos (F150-4). Si la consulta del esquema falla, se para sin reiniciar |
| `npm run session:dev`, sin argumentos | La secuencia completa de abajo. Sigue disponible, pero no es obligatoria |

Cada elemento de `--scope` es una de dos cosas:

- un archivo de `tests/e2e`, `tests/a11y`, `tests/integration` o `supabase/tests`;
- un área: un fragmento del nombre de archivo, como `recurr` o `goals`, que se busca en esas
  cuatro carpetas.

Antes de empezar se imprime el plan efectivo de cada paso: archivos, filtros y workers, no solo
las etiquetas (F150-5). Se rechazan antes del guardia y del bloqueo:

- un argumento desconocido;
- un área que no coincide con nada;
- un archivo de `supabase/tests` pedido por ruta sin `--schema`, porque terminaría en verde sin
  correr (F150-5).

Un área sin `--schema` puede incluir archivos pgTAP: se omiten, y el resumen lo dice. Un `-g`
sin archivos E2E o axe en el alcance corre todo el proyecto `e2e`, filtrado por el patrón, y el
plan lo indica.

**pgTAP sin reinicio (F150-4).** pgTAP supone una base recién reiniciada: el runner documenta que
04 y 07 fallan con los datos que dejan la integración y las E2E. Si `--schema` no reinició porque
las versiones ya coincidían, solo corren los archivos de la lista
`PGTAP_TOLERATES_EXISTING_DATA` (`scripts/dev-target/sequence.mjs`). Los demás aparecen en el
resumen como omitidos, nunca como ejecutados. Esa lista empieza vacía, porque no hay evidencia
de ningún archivo; uno entra solo con una corrida que lo demuestre sobre una base usada. Si uno
pedido por ruta se queda sin correr, el paso falla. Con `--schema=reset` corren todos.

**Workers contra `juntia-dev` (P5).** `e2e:dev` y `session:dev` corren Playwright con
`--workers 2` como máximo. Lo añade el runner en la línea de órdenes (`devWorkers` y
`withWorkers` en `scripts/dev-target/e2e-plan.mjs`), así que `playwright.config.ts` y la CI no
cambian.

- `JUNTIA_DEV_E2E_WORKERS=1` baja a un worker; no se admite más de 2.
- Un paso que ya fija sus workers los conserva: el arnés de laboratorio y el `@serial` de la
  medición corren con uno.
- Contra dev, la medición opt-in (`JUNTIA_PLAYWRIGHT_MEASURE`) también admite como máximo 2.

La secuencia completa encadena estos pasos:

1. `verify` (control). Corre dentro del bloqueo porque usa el mismo equipo y puerto que
   `e2e:dev`. No recibe ninguna variable de conexión heredada: ni las de `juntia-dev`, ni
   `API_URL`, `DB_URL`, `SECRET_KEY`, `PUBLISHABLE_KEY`, `JUNTIA_TEST_TARGET`, `SITE_URL`, las
   `SUPABASE_*`, `DATABASE_URL` o las `PG*`. Sí conserva `PATH` y `npm_execpath`.
2. `db:dev:reset` (precondición).
3. El inventario de migraciones después del reinicio (precondición).
4. pgTAP (control).
5. La integración (control).
6. El `e2e:dev` completo (control).
7. El inventario de cierre.

**Precondiciones y controles (F150-1).**

- Si falla una precondición, ningún control corre, porque correría sobre un esquema que no es
  el del candidato.
- Si falla un control, los demás corren igual. El fallo se conserva y el comando termina con un
  código distinto de cero.
- Nunca se declara verde un control fallido, y nada se repite para buscar verde.
- Un fallo conocido de `verify`, como el de `app-port` en Windows, ya no impide llegar al
  `e2e:dev` completo antes del push.
- El inventario de cierre corre también después de un fallo. Lo único que lo impide es una
  cancelación en curso.

**El candidato se captura al tomar el bloqueo (F150-2).** Con el bloqueo ya tomado y antes del
primer paso, `session:dev` guarda tres cosas:

- el HEAD;
- la rama;
- las migraciones de la rama, con la huella SHA-256 de cada archivo.

Los dos inventarios comparan contra esa misma captura. Comparan, de forma estricta y por
versión, las de `supabase_migrations.schema_migrations`: una base adelantada o atrasada respecto
al candidato falla. El cierre comprueba además que el HEAD, la rama y las huellas no cambiaron,
así que también detecta un archivo SQL editado que conserva su versión.

El resumen deja escritos:

- el candidato: HEAD, rama, número de migraciones y huella conjunta;
- los dos inventarios;
- los tiempos de cada paso;
- los pasos omitidos, con su motivo.

Que las versiones coincidan **no demuestra por sí solo** que nadie tocó el esquema. Lo que dice
es que las versiones aplicadas eran las del candidato al inicio y al cierre, y que el bloqueo
estuvo tomado todo el tiempo.

Con Ctrl+C o SIGTERM, la cancelación es la misma de siempre: no empieza ningún paso más, ni
siquiera el inventario de cierre, y el bloqueo se suelta cuando ya no queda ningún proceso.
Mientras dura la secuencia, cualquier otro comando de `juntia-dev` se niega y dice que está en
uso por `comando session`.

`tests/dev-target-tools.test.ts` lo prueba con un directorio temporal, sin tocar `juntia-dev`:

- otro proceso intenta tomar el bloqueo entre cada par de pasos y durante una cancelación, y se
  le rechaza;
- una prueba de contraste reproduce el hueco que dejan dos comandos sueltos;
- también cubre las reglas de precondición y control, la captura del candidato y el entorno de
  `verify`.

Los comandos sueltos siguen sirviendo para iterar.

**Entre equipos no hay mecanismo**: los dos fundadores no usan `juntia-dev` a la vez y se
avisan antes de un `db:dev:reset`, que además borra los perfiles y movimientos de las
cuentas que se usen a mano en dev (las cuentas de Auth no se borran).

**Antes de `e2e:dev`, una vez**: en `juntia-dev`, Authentication › Rate Limits,
subir el límite de inicios de sesión. Cada estado de axe con sesión entra con su
propia cuenta sembrada, y el límite por defecto del Auth alojado se queda corto.

**El volumen D-8 de la 007** (`scripts/dev-target/seed-volume-d8.mjs`, con el generador puro
`volume-d8.mjs` y su prueba de unidad en `tests/dev-target-volume-d8.test.ts`) tiene `--plan`,
la siembra con su recuento por tabla, `--measure [--repeats=N]`, `--explain [--repeats=N]` (el
diagnóstico de T093, en su PR aparte: planes y ablación dentro de `begin … rollback`; ver
`specs/007-recurrentes-calendario/t093-diagnostico.md`) y `--cleanup`, que usa el
borrado administrativo de la 005. Pasa por el guardia de destino. Se usó dos veces, cada una autorizada por un fundador, y su
medición es laboratorio en la rama, no p75 ni evidencia de CI:
- en la sesión de B2 del 8 de diciembre de 2026 (tasks.md de la 007, T093 y «Cierre de B»);
- en la sesión de diagnóstico de T093 de #163, el mismo día: la segunda siembra, con
  `--measure` y `--explain` y la limpieza al final (literal: «Sí, limpiando al final»;
  `specs/007-recurrentes-calendario/t093-diagnostico.md`).

`--cleanup` exige `JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S`, la vida de los tokens de acceso del
panel de Auth de **`juntia-dev`, solo para dev**. Desde el 8 de diciembre de 2026 vale `300`
(Alejandro la bajó de 3600 en el panel; producción sigue en 3600 y este script no la toca).
La espera nunca asume 300 s para un token emitido antes del cambio: `devTokenWait` no baja de
lo que le quede a un token de 3600 s emitido, como muy tarde, al final del 8 de diciembre
(hora de Bogotá). Pasado ese margen, la limpieza espera 300 s en vez de una hora.

`--explain` termina con código 0 solo con el diagnóstico completo: tiempos válidos y un plan
por cada marca de las partes A y B. Con los tiempos completos y algún plan de menos, termina
con código 2 y el estado «faltan planes: …»; con la parte C ausente o inválida, con error.

**La validación de la app con D-8** (T093, PR de la solución; fundadores, 9 dic 2026):
`node scripts/dev-target/app-timing-d8.mjs [--repeats=5]`, con el volumen ya sembrado y
`JUNTIA_VOLUME_PASSWORD`. Corre fuera de la CI y fuera del tope de specs E2E: no es una
prueba, mide. Pasa el mismo guardia de D-8 y además exige `PORT` 3400 o 3500 libre. Toma el
candado y construye la app como `e2e:dev`, sin la clave secreta ni la conexión. Después de
una pasada de calentamiento, entra como la Sara de D-8 y mide hasta el contenido Inicio con
el módulo, «Por confirmar» en Yo y en Nosotros, el detalle de la regla D-3 diaria y el
calendario, más el descarte del módulo. **El contexto (F164-1):** la app resuelve Yo o Nosotros
desde `localStorage`, no desde la cookie; el script copia la cookie `juntia_context` a
`localStorage` antes de cada documento y, tras hidratar, exige que la cookie, `localStorage`,
`<html data-context>`, el selector y un contenido propio del contexto digan lo mismo. Si no,
se detiene sin medir. Antes de medir, una sonda con la cookie en Nosotros y `localStorage` en
Yo exige que la app termine en Yo por las vías que decide ella (la cookie reescrita, `<html
data-context>`, el selector y filas propias de Sara); `localStorage` no cuenta, porque lo fija
la sonda. Además de «hasta el contenido», da TTFB, documento, LCP, el CLS como suma de la carga,
el INP de laboratorio del descarte (con cuántas medidas) y un p75 de laboratorio de las pasadas, que no es un p75
de campo. Escribe la tabla en el directorio temporal del
sistema. Termina con código 2 si falta alguna medida.

---

## 3. Qué corre dónde

### Nivel 1 — cada push a un PR de código

Los controles 1, 2 y 5 van **en un solo job (`app`), en serie y por orden de coste**; 3 y 4 serán jobs propios cuando entren. No corre en PR que solo tocan archivos documentales (`**/*.md`, `docs/**/*.png`, `specs/**/*.png` y `specs/**/*.txt`), salvo los que alimentan herramientas o agentes: `.specify/**`, `.claude/**`, `.agents/**`, `AGENTS.md` y `CLAUDE.md` siempre lo disparan. Tampoco corre en borradores. En un borrador se lanza a mano con «Run workflow», que solo aparece cuando el workflow ya está en `main`; un push nuevo cancela el run anterior; tope de 10 min por job. Es la enmienda del 4 de noviembre de ADR-011 §5. Controles:

1. lint + typecheck + build
2. **Vitest: dominio completo y componentes (RTL selectivo)** — el mismo contenido
   que `verify` ejecuta en local, menos los tests SQL/RLS, que van en el job 3
3. Supabase local en contenedor **dentro del runner**, migraciones aplicadas, tests SQL de RLS e integración de servidor. Es la única ejecución de esas capas: no corren en los equipos (ADR-011 §9)
4. E2E de humo: **las specs E2E 1, 2 y 3, más la spec E2E del área que el PR toca**, solo
   Chromium
5. **axe en los dos temas** — ver la regla justo debajo

**La pasada del candidato es la de marcarlo listo (regla del gestor, 7 de
noviembre de 2026; orden del 5 de diciembre de 2026).** El workflow corre en `pull_request` con los tipos
`opened`, `synchronize`, `reopened` y `ready_for_review`, así que lanzar «Run
workflow» a mano y luego marcar el PR como listo cuesta **dos pasadas
completas** (pasó en los PR #52 y #51). El orden, desde el procedimiento del 5 de
diciembre de 2026 (P1 a P3 de §2), es este:

1. Iterar contra `juntia-dev` con las pruebas dirigidas del área (`session:dev -- --scope=…`).
2. La sesión declara el candidato final.
3. El gestor **lo marca listo, y esa es la pasada del candidato**.
4. Llega la revisión de GPT. Si pide cambios, cada push de corrección vuelve a correr el gate
   (`synchronize`), así que las correcciones de una ronda se juntan en un solo push.
5. Con el GO, mergean los fundadores. La descripción del PR dice «sin GO» hasta que llega.

«Run workflow» queda solo para los puntos de control intermedios
que pida `tasks.md` en un PR largo (como T012 y T016 del PR A de la 003). Si la
pasada falla por la infraestructura del runner y no por el código, se relanza
solo el job fallido.

*Enmienda del 5 de diciembre de 2026 (ADR-011 §10, C1 y C2):*

- **Solo acredita el gate un run completo sobre el HEAD** en el que cada control obligatorio pasó. Un control
  omitido, cancelado o fallido no lo acredita, aunque el run figure en verde (ADR-011 §10, C1, puntos 5 y 6).
- **Desde el PR de herramientas,** los borradores corren CI con los selectores en cada push y los agentes dejan de usar
  «Run workflow» (nota del principio de este documento).

**Gate de PR completo: < 6 min, medido como job de CI. Superar el presupuesto del
humo falla el build** (a partir del hito de §9).

#### Arranque progresivo de `verify` y del CI

Igual que las specs E2E, los controles de `verify` y los jobs del CI **entran con
la especificación que trae lo que controlan**. Ninguna especificación construye
infraestructura antes de tiempo para que `verify` «pase completo».

| Control | Entra con | Antes de eso |
| --- | --- | --- |
| lint + typecheck + build (control 1, job `app`) | 001 | — |
| Vitest, proyectos `domain` y `components` (control 2, job `app`) | 001, que crea los dos proyectos y corre lo que haya | — |
| axe sobre las rutas implementadas, en los dos temas (control 5, job `app`) | 001 | — |
| Reduced motion por defecto en Playwright | 001 | — |
| Supabase local, migraciones y tests SQL/RLS (control 3, job propio; `test:db`) | **P0-1, obligatoriamente** | **No aplicable** |
| E2E de humo (control 4, job propio) | La primera spec E2E, que nace en P0-1 | **No aplicable** |
| Siembra por base de datos (`seedCouple()`, `storageState` por worker y rol) | P0-1 | **No aplicable** |

Tres reglas, sin excepción:

1. **Un control no aplicable se declara como tal**, en la salida de `verify` y en
   el resumen del CI, con la especificación que lo incorpora. **Nunca aparece
   como pasado y nunca se omite en silencio.** «Verde» con un control que no corrió
   es exactamente afirmar una seguridad que no existe.
2. **No se adelanta infraestructura.** La 001 no levanta Supabase, no escribe
   migraciones vacías ni tests SQL de relleno para completar `verify`.
3. **El contrapositivo, como en las specs E2E:** P0-1 **no mergea** sin incorporar
   el job 3, las migraciones y la siembra. Si existe una tabla con datos de
   usuario y no hay tests de RLS que la cubran, no es que el arranque siga en
   curso: es que un PR mergeó sin cumplir la regla.

#### Qué rutas pasa axe en un PR

**Dos niveles desde el 7 de noviembre de 2026 (maestro §15.10, decisión 21).**

- **En cada PR de código, nivel ligero:** cada pantalla y cada estado registrado,
  **una vez**, a 390 px, en los dos temas. Sin sesión en el job `app` y con sesión
  en el job `a11y-session` (hasta el 17 de noviembre de 2026, en `e2e`; decisión 24.14).
  Una violación seria o crítica rompe el PR. **Desde el 17 de noviembre de 2026**
  (decisión 23.6, PR #82), la pasada común de `routes.a11y.ts` comprueba además en
  cada estado que el documento no es más ancho que el viewport (si lo es, nombra los
  elementos que escapan, siguiendo la cadena de bloques contenedores) y, por debajo
  de 768 px, que ningún campo de texto visible baja de 16 px. Los estados con
  `axe: false` se visitan solo para esas comprobaciones de geometría.
- **Barrido completo, a mano:** los siete anchos, el texto al 200 %, el teclado
  completo y los objetivos de 44 px. Corre con «Run workflow» al cerrar cada etapa
  (fin de P0-2, fin de P0-3, antes de MVP-1) y en todo PR que cambie el diseño de
  una pantalla existente o añada una. Lo lanza el gestor, y sus fallos bloquean el
  cierre de la etapa. Los archivos `*.a11y.ts` separan los dos niveles (por
  ejemplo, con una etiqueta `@sweep` excluida de la pasada del PR).

**Selector por área del nivel ligero con sesión (decisión de los fundadores del 11
de noviembre de 2026; maestro §15.10, decisión 21).** En el job `a11y-session` (antes, `e2e`),
`scripts/a11y-select.mjs` recibe los archivos cambiados del PR (`git diff
--name-only <base>...HEAD`) y elige qué archivos `tests/a11y/*.a11y.ts` del nivel
ligero corren, con el mismo criterio que el selector de specs E2E:

- **Por área:** metas → `goals.a11y.ts` y `goal-expense.a11y.ts`; presupuestos y
  Análisis → `plan.a11y.ts`; métricas del dominio → los tres; Balance →
  `balance.a11y.ts`; pareja e invitación → `couple.a11y.ts`. El mapa completo, en
  `specs/004-presupuestos-y-metas/contracts/ci.md` («Selector de accesibilidad por
  área»).
- **Lo que otras áreas importan no es del área.** Un archivo de una carpeta de área
  que importan el layout, el shell, Inicio, Actividad, Anotar, la exportación u otra
  área (las cargas de pareja, el tema, la capa de datos de metas, el panel de Balance,
  los gastos compartidos y el gasto con meta) va en la lista `SHARED` del selector y
  corre todo. Una guardia de `tests/a11y-select.test.ts` recorre los imports de
  `src/` y falla, diciendo cuál, si un archivo de área lo importa algo que pide más.
- **`routes.a11y.ts` se parte por área:** cada ruta del registro tiene un área
  (`routeArea` en `tests/a11y/route-registry.ts`): `metas`, `presupuestos`,
  `balance`, `pareja` o `nucleo` (acceso, Inicio, Actividad, Anotar, `/cuenta/*`,
  exportación y cualquier ruta sin clasificar). La variable **`A11Y_ROUTE_AREAS`**
  (áreas separadas por espacios o comas) limita el recorrido a esas áreas; sin ella,
  vacía, con un valor desconocido o en el barrido, recorre el registro completo. El
  núcleo solo corre con lo compartido o con un cambio del núcleo (acceso y Mi
  cuenta). En local, con `A11Y_ROUTE_AREAS` en el entorno
  (en PowerShell, `$env:A11Y_ROUTE_AREAS='metas'`), `npm run e2e:dev --
  tests/a11y/routes.a11y.ts` recorre solo esa área; se elimina la variable al terminar.
- **Un archivo a11y cambiado** corre ese archivo (`routes.a11y.ts`, entero).
- **Lo compartido, lo desconocido, una base que no se puede calcular o un fallo del
  script → todos, con el registro completo:** `src/components/`, el shell y el resto
  de `src/app/`, `globals.css`, `src/features/shared/` («Comprobar estado» y filas
  compartidas de todas las áreas), Anotar (`annotate-sheet.tsx`), Inicio y Actividad,
  que auditan varios archivos, `src/lib/db/errors.ts` (su lógica de 401, red y
  conflictos decide el estado de pantallas de todas las áreas; no es neutro como la
  copy), `tests/support/**`,
  `tests/a11y/route-registry.ts`, `scripts/`, el workflow y cualquier ruta sin
  clasificar.
- **Neutros** (no añaden nada; si solo hay neutros, el paso de axe con sesión se
  salta): documentación, specs E2E, pruebas de Vitest y SQL y **`src/lib/copy/es.ts`**,
  como en E2E, porque todo PR lo toca. Riesgo aceptado: un cambio de copy que afecte
  nombres accesibles de otra área no se detecta en el gate; lo cubren la revisión y
  el barrido completo al cerrar cada etapa. Pero un PR que solo toca `es.ts` (o
  `es.ts` y otros neutros) corre todo; con un área, solo el área. Otro archivo de
  `src/lib/copy/` es compartido.
- Solo se pasan a Playwright los archivos que existen; uno previsto que falta se
  anota en el resumen y no se da por aprobado. El resumen del job dice qué archivos
  corrieron, cuáles no y por qué. Lo comprueba `tests/a11y-select.test.ts`, que
  además exige que el mapa cubra todos los `tests/a11y/**/*.a11y.ts`.
- **No cambian:** el job `app` (estados sin sesión, todos), el barrido `@sweep` a
  mano y la pasada completa al cerrar cada etapa, que corren siempre enteros.

Fuera del selector, la intención sigue siendo correr axe **sobre las rutas que el
PR toca**, y una ruta implementada nunca se deja de auditar en la pasada completa.

**Dónde corre** (ADR-011 §5, enmienda «Axe en dos jobs»): según si el estado real
necesita sesión, no según el grupo de rutas. Los estados sin sesión, en el job
`app`; los que la necesitan (incluidas la primera entrada y la contraseña nueva
con sesión de recuperación), en el job `a11y-session` (en `e2e` hasta el 17 de noviembre de 2026), con sesión sembrada. Una prueba de
cobertura comprueba que entre los dos el control está completo en cada PR de
código.

Y la parte que no se puede malinterpretar: **una ruta futura nunca cuenta como
verificada**. El fallback no es «damos por buenas las cinco»; es «corremos las que
hay». De las cinco rutas de la matriz, el PR solo puede afirmar las que existen, y
cada ruta nueva entra en la comprobación con el PR que la crea. El nocturno corre
la matriz completa de las rutas implementadas, por la misma razón.

### Nivel 2 — al mergear a `main` y de noche

1. E2E completo: **las cinco specs**, Chromium + WebKit
2. axe en la matriz completa: 5 rutas × 2 temas
3. Snapshots visuales de **las 5 rutas** — no de cada componente
4. Rendimiento contra los umbrales del maestro §15.7

> **El nivel 2 no existe** (nota del 17 de noviembre de 2026; maestro §15.10, decisión 24.3; Q3 de la spec 005).
> Nunca se implementó: `.github/workflows/ci.yml` no tiene workflow nocturno ni post-merge. Se difiere a **MVP-2**.
> En MVP-1 lo sustituyen las pasadas a mano de cada etapa: al cerrar P0-3, el barrido completo y las cinco specs con
> «Run workflow» (004-T082); para el candidato de MVP-1, las cinco specs en Chromium y una vez en WebKit (job
> `release`, abajo) y la checklist de humo de los fundadores en producción. Donde este documento dice que algo corre
> «en el nocturno», en MVP-1 corre en esas pasadas.

### Laboratorio a mano — job `release` (005, no es del gate)

Lo que necesita CPU emulada, muchas cargas u otro motor no cabe en el gate (spec 005,
FR-093) y corre en el job `release` de `.github/workflows/ci.yml`
([specs/005-gate-mvp-1/contracts/ci.md](../specs/005-gate-mvp-1/contracts/ci.md)):

- **Solo a mano**, con «Run workflow» y la entrada `release_lab`. **Nunca corre en un
  PR** y no forma parte del gate; lo lanza el gestor en el punto de control del PR A
  de la 005 y sobre el commit candidato.
- **`release_lab` es exclusiva:** con `capture_evidence`, `a11y_sweep` o
  `measure_workers`, el job `inputs-guard` falla con un error y no corre nada más.
  Todos los jobs dependen de `inputs-guard`, que también corre (y pasa sin validar)
  en cada PR no borrador. `tests/ci-workflow.test.ts` evalúa los `if` y simula los
  `needs` en las 16 combinaciones de entradas.
- **`release_legs`** (texto, vacío = todos): nombres o prefijos de tramo separados por
  comas, para repetir solo los afectados. Un tramo no pedido termina en segundos con
  «no pedido» en el resumen; nunca cuenta como aprobado.
- **25 tramos** (17 en el diseño; los que pasaron de 600 s, partidos en T046 sin quitar cargas: los de rutas de WebKit y Firefox en dos, y Inicio en Yo y Actividad de Chromium en tres), cada uno con su Supabase, su build y su navegador
  (`scripts/release-leg.mjs` dice qué corre cada uno): `cls-inicio-yo`,
  `cls-inicio-nosotros`, `cls-actividad`, `cls-balance`, `cls-plan`, `cls-analisis`,
  `cls-metas`, `cls-controls-chromium`, `lab-interaction`, `webkit-e2e-1` y `-2` (las
  cinco specs en WebKit), `webkit-cls-1` a `-3` y `firefox-cls-1` a `-3` (el
  comparador de CLS por fotogramas).
- **Tope de 20 min** por tramo (`timeout-minutes`) y **aviso a 600 s** (§9). Un tramo
  que mida más de 600 s se parte en dos; nunca se le quitan cargas.

### Fuera de CI — el gate visual humano

El maestro §10.1 marca **«Visual y motion»** como bloqueante para cada flujo
insignia, y **sigue siéndolo**. Se cumple con **capturas adjuntas al PR, revisadas
por los dos fundadores** (§10.3, §10.4). No se automatiza: automatizar un criterio
subjetivo produce falsos positivos que la gente aprende a ignorar, y un gate que se
ignora es peor que ninguno.

Las partes objetivas de esa fila sí están en CI: axe, `prefers-reduced-motion`,
snapshots de ruta y los umbrales de §15.7.

Esto **no releva de nada más**. Ninguna verificación de seguridad, autorización o
atomicidad se pospone al lanzamiento (maestro §15.6, advertencia de jerarquía).

---

## 4. Dónde va cada test

La tabla completa, criterio por criterio, está en el ADR-011 §2. El resumen
utilizable:

| Si lo que pruebas es… | Va en | Dura |
| --- | --- | --- |
| Aritmética de dinero, agregados, saldos, DEC-G04, clasificación de movimientos | **Vitest, dominio puro** | ms |
| Quién puede leer o escribir qué | **SQL / RLS sobre Supabase local** | s |
| Atomicidad, idempotencia, concurrencia, auditoría | **Integración de servidor, sin navegador** | s |
| Cómo **se presenta** un dato: signo, forma de la ficha, etiqueta, color | **Vitest + RTL**, proyecto `components` | ms |
| Un artefacto que **sale** del sistema: exportación JSON/CSV | **Integración de servidor** | s |
| El recorrido completo de una persona por rutas reales con sesión real | **E2E** | min |
| Que una ruta no tiene violaciones de accesibilidad | **E2E barato por ruta** (visitar + axe) | s por ruta |

Tres preguntas que resuelven casi todos los casos dudosos:

1. **¿Qué se rompería sin que ninguna capa inferior se entere?** Si la respuesta es
   «nada», no es un E2E. Si es un recorrido, una redirección, una sesión o una
   vista que no se refresca, lo es.
2. **¿El ataque usa el botón?** Si no, es un test de RLS, no de UI. Un test que
   comprueba que el botón está escondido no comprueba que la escritura está
   prohibida.
3. **¿El criterio dice «se presenta» o «se renderiza»?** Entonces no basta con el
   dominio, por mucho que el dominio acierte: hace falta afirmar lo que se pinta.

**Un criterio puede necesitar dos capas**, y tres las necesitan (ADR-011 §2, filas
2, 5 y 10). Cuando eso pasa, **las dos mitades son bloqueantes**; ninguna
«refuerza» a la otra. La fila 16 (axe) no cuenta aquí: es una sola técnica en dos
momentos de CI, no en dos capas.

### Tope de specs E2E

**4 a 6 para TODO P0.** No por slice: en total. Y ya están nombradas:

| # | Spec | Área que cubre |
| --- | --- | --- |
| 1 | Acceso y Mi cuenta | auth, cuenta, pareja, invitaciones |
| 2 | Anotar gasto, cronometrado (US-12) | gastos, anotar |
| 3 | Pareja 50/50 y liquidación | repartos, balance, liquidaciones, contexto |
| 4 | Meta con aportes y uso | metas |
| 5 | Presupuesto activado/desactivado | presupuestos; desde la 008, un caso de la Distribución mensual (`/plan/distribucion`) |
| 6 | Recurrentes (spec 007) | recurrencias, «Por confirmar», calendario |

Las cuatro familias de smoke de §10.1 más US-12 y Mi cuenta caben en las cinco primeras;
la sexta la añadió la 007 (`recurrences.e2e.ts`; `scripts/e2e-select.mjs`). El tope está lleno: 6 de 6. La PWA (ADR-026)
no añade ninguna: su comprobación con sesión es un caso de la spec 1 («PWA», en el §4).

**Cada especificación de slice declara cuántas añade, con un máximo de 2.** Si
crees necesitar más, **detente y plantéalo**. No las añadas y lo menciones después.

### Qué specs corre tu PR

**Las specs E2E 1, 2 y 3, más la spec E2E del área que tu PR toca.**

- PR de metas → 1, 2, 3 y **4**
- PR de presupuestos → 1, 2, 3 y **5**
- PR que no toca ninguna de esas dos áreas → 1, 2 y 3
- ¿Dudas de qué área tocas? → corre las cinco

El nocturno corre siempre las cinco. Esta regla existe por un motivo concreto: sin
ella se puede mergear un slice de metas sin haber ejecutado nunca el recorrido de
aportes y uso, y §10.1 marca ese smoke como **bloqueante**. Que el nocturno lo
ejecute después no sirve: después ya está en `main`.

#### Mientras las specs todavía no existen

Al principio no están las cinco. Cuando la 001 construye el AppShell no hay
recorrido de pareja ni de liquidación, así que la spec E2E 3 no puede existir.

> **Corre todas las specs aplicables que ya existan. Y no mergees una
> funcionalidad sin añadir y ejecutar su E2E obligatoria.**

**Lo que arranca progresivamente es qué specs existen, no la obligación.** No hay
«todavía no», ni «la añado en el siguiente PR», ni «de momento corro las que hay»
para una funcionalidad que estás entregando. El PR que trae el recorrido de pareja
es el PR que trae la spec E2E 3.

No es una excepción temporal: **la spec nace con la funcionalidad que prueba**, y
por eso la lista se completa sola según avanza P0. Si existe una funcionalidad de
P0 sin su spec, no es que el arranque siga en curso: es que un PR mergeó sin
cumplir la regla.

### Matriz de recorridos

Cinco nombres de archivo no son cobertura. Los cinco recorridos que cruzan límites
de seguridad o de navegación viven **como casos dentro de esas cinco specs** — no
se crean specs nuevas para ellos:

| Recorrido | Qué no cubren las capas inferiores en conjunto | Dónde vive |
| --- | --- | --- |
| Invitación → login → volver → aceptar | Que la intención sobreviva al rodeo por el login; redirección y sesión | Caso en la **spec E2E 1** |
| Cambiar Yo/Nosotros | Caché de cliente o render obsoleto que sigue mostrando lo privado | Caso en la **spec E2E 3** |
| Mover a Pareja | Que la vista cambie y los balances se actualicen tras la operación | Caso en la **spec E2E 3** |
| Financiación ajena → aprobar/rechazar | Coordinación entre **dos sesiones** y actualización de estados en ambas | Caso en la **spec E2E 4**, con dos contextos |
| Exportar datos | Autorización + archivo realmente descargado | Contenido y autorización en **integración**; la descarga, caso en la **spec E2E 1** (Exportar vive en «Privacidad y datos») |

Los cinco tienen spec asignada; ninguno queda «en algún sitio donde haya sesión».

Dos cosas que se siguen de la tabla. La spec E2E 4 necesita dos contextos autenticados
a la vez: de ahí la regla 2, estados **por worker y por rol**. Y el caso de
exportación de la spec E2E 1 comprueba que **el archivo llega**, no lo que lleva
dentro: el contenido es la fila 2 de la tabla de ubicación, y un E2E que abra el
CSV es un test de serialización disfrazado.

### Y la capa de componentes

La fila «Componentes · RTL selectivo» de §10.1 sigue vigente y corre como proyecto
aparte dentro del job de Vitest. **No tiene presupuesto de tiempo propio: cabe
dentro de los < 90 s de `verify`.** Las dos palabras del maestro son el límite:
*selectivo* y *en flujos críticos*. Si esa capa empieza a necesitar su propio
presupuesto, el problema no es el presupuesto: es que hay un test por componente.

### PWA (ADR-026, decisión 50)

La PWA básica instalable no añade ninguna spec E2E ni ningún archivo a11y: el tope sigue en 6 de 6. Sus pruebas, por capa:

| Qué | Dónde | Job |
| --- | --- | --- |
| El manifest (criterio 1), los colores sacados de `tokens.css`, las cabeceras de `/sw.js` y `/offline.html`, el `matcher` del proxy compilado con el mismo código de Next, el texto literal de la página «Sin conexión» y la versión de la caché atada al hash de `offline.html` | `tests/pwa.test.ts` | `app` (componentes) |
| Los iconos 192, 512 y 512 `maskable`: tamaño, sin transparencia, baldosa bosque y la marca dentro del círculo seguro | `tests/brand-assets.test.ts` | `app` (componentes) |
| El ciclo de vida de `public/sw.js` con `node:vm` y Cache Storage y `fetch` simulados: instalación validada, actualización, baja (`scripts/pwa/sw-baja.js`), rutas excluidas, recuperación, y que nunca escribe más que `offline.html` (R1 a R6) | `tests/sw.test.ts` | `app` (componentes) |
| El aviso de Recuperar en iOS instalado, antes del campo del correo (criterio 6), y `theme-color` con el tema elegido (criterio 7) | `src/features/auth/recover-form.test.tsx`, `src/components/pwa/theme-color.test.ts` | `app` (componentes) |
| Sin sesión, con el build real: axe WCAG 2.0, 2.1 y 2.2, A y AA, de `/offline.html` a 390 px en los dos temas; las etiquetas que emite el build (R13); las cabeceras servidas; sin red → «Sin conexión»; con red → «Reintentar» → la app; Cache Storage con solo la página offline (criterios 3, 4, 5 y 7) | `tests/a11y/routes.a11y.ts`, describe «PWA», solo con `A11Y_JOB=app` | `app` (axe) |
| Con sesión (R7): navegar por pantallas con sesión y cerrar sesión deja una sola caché `juntia-offline-*` con una sola entrada, la página offline; `/sw.js`, el manifest y `/offline.html` no pasan por el proxy | un caso de `tests/e2e/access-account.e2e.ts` (spec 1) | `e2e` |

**El service worker está bloqueado en todos los proyectos de Playwright** (`serviceWorkers: "block"` en el `use` global de
`playwright.config.ts`), para que no cambie lo que miden ni sus tiempos. Solo el describe «PWA» de `routes.a11y.ts`
(`test.use`) y el caso R7 de la spec 1 (su propio contexto) lo permiten. Un archivo o un caso nuevo que lo necesite lo
permite en su contexto, nunca en el proyecto. `a11y-session` no corre ningún caso de la PWA.

**Cambiar la página offline.** Se cambia el texto en `copy.offline` (`src/lib/copy/es.ts`) o la plantilla de
`scripts/brand/generate-assets.mjs` y se ejecuta `node scripts/brand/generate-assets.mjs pwa`, que reescribe
`public/offline.html` y la `VERSION` de `public/sw.js` con su hash: la caché cambia de nombre y `activate` borra la anterior.
`tests/pwa.test.ts` falla si la página cambia sin la versión.

**Baja (ADR-026 §2.7).** Solo si los fundadores deciden retirar el service worker. Los pasos 1 y 2 van **en el mismo
despliegue**: con el reemplazo sin quitar el registro, la app lo volvería a registrar en cada carga; quitando el registro
sin el reemplazo, el service worker instalado seguiría activo.

1. Copiar `scripts/pwa/sw-baja.js` encima de `public/sw.js` (mismo nombre y ruta: los teléfonos buscan `/sw.js`).
2. Poner `SW_REGISTER = false` en `src/components/pwa/pwa-client.tsx`, para que la app deje de registrarlo.
3. Desplegar. Cada teléfono, en su siguiente navegación, instala el reemplazo, que borra solo las cachés `juntia-offline-*`,
   se da de baja y no atiende ninguna petición. `tests/sw.test.ts` prueba ese reemplazo.
4. Mantener el reemplazo desplegado mientras pueda quedar algún teléfono con el service worker anterior. **No basta con
   borrar `sw.js`**: si responde 404, el navegador conserva el instalado [V].
5. Después, si se quiere que Juntia deje de ser instalable, borrar `src/app/manifest.ts`, los iconos de `public/pwa/` y
   las etiquetas `appleWebApp` del layout.

**Vuelta atrás de un despliegue (V12, R12).** Sin despliegues artificiales para tener un par. Lo que pasa con el par
disponible:

- **Hacia un despliegue que también tiene la PWA:** el navegador compara `/sw.js` byte a byte al navegar (`no-cache` y
  `updateViaCache: "none"`). Si el del despliegue anterior es distinto, lo instala y, al activarse, borra la caché de la
  otra versión; si es igual, no cambia nada. En los dos casos solo atiende navegaciones y sin red muestra «Sin conexión».
- **Hacia un despliegue sin la PWA** (cualquiera anterior al merge de su PR, como `2a99a3e`): ese despliegue responde 404 en
  `/sw.js`, así que el service worker instalado **se queda** [V] y sigue haciendo lo mismo: deja pasar las navegaciones a la
  red, sin tocar lo demás, y sin red muestra la página offline que ya guardó. El manifest y los iconos ya no están, así que
  la app instalada puede perder el icono o el nombre al actualizarse [V], pero sigue abriendo `/`. Si eso no se quiere, el
  procedimiento de baja de arriba, sobre el despliegue que se restaure.

**Lo que no se verifica aquí** (ADR-026 §5.2, dentro de V3 básica, en los teléfonos reales): instalar en iPhone (y en
Android si alguno lo usa), abrir desde el icono, entrar, modo avión → «Sin conexión», volver a conectar → «Reintentar»,
cerrar sesión, y lo observado sobre las cookies de iOS (R8). Los `[V]` de esta sección se cierran ahí.

---

## 5. Las siete reglas duras

1. **Sembrar estado por base de datos o API, nunca por la interfaz.** Un helper
   tipo `seedCouple()` inserta directo y devuelve el `storageState`. Ningún test
   crea su pareja haciendo clic en el formulario de invitación.
   **Cada worker siembra su propia pareja aislada.** De ahí sale la respuesta al
   paralelismo: `workers: 1` es el scaffold por defecto de Playwright, no un
   mandato, y lo que de verdad rompe al paralelizar no es el navegador sino que dos
   workers se pisen los datos. Eso se arregla en la siembra, no bajando los
   workers. Con parejas aisladas, varios workers son seguros; cuántos caben lo mide
   la primera especificación con autenticación (P0-1), que es la que construye la
   siembra. La 001 no tiene auth ni base de datos.
2. **Un `storageState` por worker y por rol**, nunca uno solo para toda la suite.
   Cada worker autentica a **Sara y a Tomás sobre su propia pareja**, reutiliza
   esos dos estados dentro del worker y no los comparte con ningún otro. El
   mecanismo documentado por Playwright es un fixture de **scope `worker`** que
   sobreescribe `storageState`, diferenciado con `test.info().parallelIndex`.
   `playwright/.auth` va en `.gitignore`.
   **Por qué no una sesión compartida:** la documentación de Playwright separa los
   dos casos exactamente por esto. Cuenta compartida es «the recommended approach
   for tests **without server-side state**», y su «When not to use» dice «Your
   tests modify server-side state … tests must use different accounts». Cuenta por
   worker es «the recommended approach for tests that **modify server-side
   state**». Los tests de Juntia mutan estado de servidor casi siempre: anotan
   gastos, liquidan, aportan a metas, aceptan invitaciones. Una sesión única
   contradiría además la regla 1, que exige una pareja aislada por worker.
   Dos roles, y no uno, porque la pareja es de exactamente dos y hay recorridos que
   necesitan ambas sesiones a la vez — la confirmación de fondos ajenos de la spec
   4 no se puede montar con una sola.
3. **`reducedMotion: 'reduce'` por defecto** en el contexto de Playwright. Es más
   rápido, es mucho menos frágil frente a los springs y las View Transitions, y
   ejercita de continuo un criterio de aceptación. **Un** test corre con motion
   activo, para los dos momentos L2.
4. **Cero `waitForTimeout`.** Solo aserciones web-first (`await expect(...)`), que
   reintentan solas. Se impone con una **regla de ESLint**, no con buena voluntad.
5. **Retries 0 en local, 1 en CI.** Un test que necesita el segundo intento **dos
   veces** se saca a cuarentena y se arregla (§8).
6. **Un solo navegador en los PRs:** Chromium, instalado con
   `npx playwright install --with-deps chromium`. WebKit solo en el nocturno
   (que no existe, §3: en MVP-1, WebKit corre en el job `release`, a mano).
7. **Nada de colores hex crudos** fuera de `styles/tokens.css`. Regla de lint.

**Prácticas que dejó P0-3** (no son reglas duras nuevas; registran cómo se corrigieron dos fallos,
`specs/004-presupuestos-y-metas/evidence.md`, «Lecciones de P0-3»):

- **Un RSC transmitido no se lee con `response.text()`.** En Playwright devuelve "" y, con un `catch` silencioso,
  las comprobaciones de privacidad del prefetch de las specs 3 y 4 pasaban sin leer ningún cuerpo. Se usa
  `tests/support/rsc-capture.ts` (`page.route` y `route.fetch()`), y toda comprobación de **ausencia** lleva su
  **control positivo**: la misma captura tiene que encontrar lo que sí debe estar.
- **El ancho se comprueba en cada estado, no solo en cada ruta.** El desborde de Actividad del 11 de noviembre de 2026
  (585 px a 390) llegó a producción. Desde el PR #82, la pasada común de accesibilidad lo comprueba (§3).

---

## 6. Cómo se escribe un test desde un criterio de aceptación

El orden importa y no es negociable: **primero el criterio, después el test,
después el código.** Si abres el archivo de la función para saber qué comprobar,
ya perdiste: vas a escribir un test que afirma el bug.

### Ejemplo trabajado: DEC-G04

**Paso 1 — localizar el criterio, literal.**
`docs/design/HANDOFF_CLAUDE_CODE.md`, «Criterios de aceptación (solo P0)»:

> DEC-G04: `total_destinado_neto` reproduce cada fila de la tabla anterior y nunca
> se rotula «Total gastado» ni ocupa el número héroe.

**Paso 2 — localizar la fórmula aprobada.** Maestro §15.4:

```
total_destinado_neto = gasto_consumo + aporte_a_metas − retiro_de_metas − gasto_financiado_con_meta
```

**Paso 3 — darse cuenta de que la tabla ya es el test.** La tabla de DEC-G04 del
handoff tiene siete filas con entradas y salida esperada. Eso es un
`test.each`, no siete tests escritos a mano:

| Caso · vista | consumo | aportes | retiros | financiado | **esperado** |
| --- | ---: | ---: | ---: | ---: | ---: |
| Octubre · Nosotros | 2.840.000 | 900.000 | 0 | 0 | **3.740.000** |
| Octubre · Yo, Sara | 1.912.900 | 500.000 | 0 | 0 | **2.412.900** |
| Octubre · Yo, Tomás | No disponible | 400.000 | 0 | 0 | **No disponible** |
| Retiro · Yo, Sara libera 200.000 | 0 | 0 | 200.000 | 0 | **−200.000** |
| Tiquetes Japón · Nosotros | 3.000.000 | 0 | 0 | 3.000.000 | **0** |
| Tiquetes · Yo, Sara | 1.500.000 | 0 | 0 | 1.620.000 | **−120.000** |
| Tiquetes · Yo, Tomás | 1.500.000 | 0 | 0 | 1.380.000 | **+120.000** |

**Paso 4 — escribirlo.** `test.each` con las siete filas, en el proyecto `domain`,
sin tocar React, Supabase ni la red. Importes en unidades menores (ADR-002); la
tabla está en pesos por legibilidad del diseño.

Tres cosas que la tabla obliga a modelar y que un test escrito desde el código no
habría descubierto:

- **La fila «No disponible» no es cero.** Es ausencia de dato (el fixture no define
  los privados de Tomás, y en la app Sara nunca los vería). La función tiene que
  distinguir «no disponible» de `0`, igual que DEC-R01 distingue `null` de cero en
  los presupuestos. Un test que convierta eso en `0` está mal.
- **El resultado puede ser negativo y eso es correcto.** −200.000 y −120.000 son
  valores válidos. No hay `Math.max(0, …)` en ninguna parte.
- **Las vistas no se suman.** Sara −120.000 + Tomás +120.000 = Nosotros 0 es una
  propiedad que merece su propia aserción, derivada de la nota del handoff.

**Paso 5 — lo que NO se automatiza.** «Nunca se rotula “Total gastado” ni ocupa el
número héroe» es jerarquía visual. Va a la **revisión humana del PR**, no a un
selector. Un test que busca la cadena «Total gastado» se satisface con un sinónimo
igual de malo.

### El mismo procedimiento, en seco

1. Copia el criterio literal del handoff o del maestro al principio del test, como
   comentario, con la referencia (`§15.4`, «Criterios de aceptación»).
2. Localiza la decisión aprobada que lo respalda (DEC, ADR o §15).
3. Pregúntate en qué capa vive (§4 de este documento).
4. Si hay una tabla, es `test.each`. Si hay un dataset, es el fixture dorado.
5. Escribe el test. **Míralo fallar.** En RLS, la documentación de Supabase
   recomienda explícitamente romper la política a propósito («Break each policy and
   watch the suite fail») para comprobar que el test realmente detecta algo.
6. Después escribe el código.

### El fixture de octubre es un activo, no una maqueta

Los datos de `docs/design/COMPONENT_SPECIFICATIONS.md` tienen totales verificados a
mano: consumo 2.840.000, aportes 900.000, saldo Sara +429.900 / Tomás −429.900,
arriendo 55/45. Son **el dataset dorado de la suite**, no decoración de las
pantallas. Viven en un único módulo tipado del dominio que **crece por slice**:
P0-1 aporta los tipos y los privados de Sara, P0-2 los gastos compartidos, el saldo
y la liquidación parcial, y P0-3 los aportes, la meta Japón y las filas de
DEC-G04. La 001 no aporta ninguna parte. Responsables, fases y reglas: maestro
§15.10, «Dataset dorado».

Si un cálculo no reproduce esos números **exactos**, el cálculo está mal. No el
fixture.

---

## 7. Quién responde de qué

Tres responsables, tres cosas distintas. Confundirlas es cómo una suite verde deja
pasar un bug.

### El agente que implementa — **hechos**

Lo que se puede comprobar y pegar. En el PR:

- Que `verify` pasa, **con la salida real pegada**. No «todo en verde».
- Que los números del fixture de octubre salen **exactos**.
- **Cuántos tests añadió y cuáles**, por nombre.
- Cuántas specs E2E añadió (recuerda: máximo 2 por especificación) y por qué cada
  una no podía vivir en una capa inferior.
- Los tiempos medidos de cada suite contra su presupuesto.

`AGENTS.md` 12 y 18: no se afirma «verificado» sin haber ejecutado, y no se
inventan salidas, capturas ni URLs. Un `[V]` no se marca resuelto por haber escrito
el test; se marca resuelto pegando su salida.

### CI — **lo que el agente no puede**

- Instalación limpia desde cero.
- Migraciones aplicadas desde cero sobre una base vacía.
- Que no rompió otro slice.
- Los presupuestos de tiempo en una máquina que no es la de nadie.

### La revisión humana — **juicio**

Nada de esto lo puede decidir una máquina:

- **¿El test afirma la especificación o la implementación?** Si se escribió mirando
  el código, es un test que confirma lo que hay, no lo que debe haber.
- **¿Se marcó un `[V]` como resuelto sin ejecutarlo?**
- **¿Hay dependencias fuera del stack congelado** de §7.1 que el slice no
  necesitaba?
- **¿Algo privado se filtra al contexto Nosotros?** En totales, en búsquedas, en
  exportaciones.
- **¿`total_destinado_neto` está mal rotulado** o ocupa el número héroe?
- **¿El número de tests es proporcional al riesgo**, o hay un test por componente?
- Y el gate visual de §10.1: capturas a 390 y 1440, en los dos temas.

---

## 8. Cuarentena de flakes

Un test que necesita el segundo intento **dos veces** está roto, aunque pase.

1. **Marcarlo.** `test.fixme()` o `test.skip()` con un comentario que diga la fecha
   y el síntoma. No se borra.
2. **Abrir el issue en el mismo PR** que lo pone en cuarentena, con el trace de
   Playwright adjunto.
3. **No se queda ahí.** Un test en cuarentena es deuda visible: se arregla o se
   elimina razonadamente en el siguiente slice. Si se elimina, el PR dice qué
   criterio de aceptación queda sin cubrir y dónde se cubre ahora.
4. **Causas típicas, en orden de frecuencia:** una espera fija que la regla 4
   prohíbe; estado sembrado por la interfaz en vez de por la base, contra la regla
   1; animación no cubierta por `reducedMotion`; dos tests que comparten datos
   porque no se aisló la siembra.
5. **Si tres tests entran en cuarentena en un mismo mes**, el problema no son los
   tests: es la infraestructura de siembra o el diseño de la suite. Se para y se
   revisa, no se sigue poniendo tiritas.

Y lo que **no** es cuarentena: subir `retries`. Retries es 0 en local y 1 en CI, y
no se toca.

*Enmienda del 5 de diciembre de 2026 (ADR-011 §10, C4):* el resumen de cada gate contará y nombrará aparte las
pruebas que pasan solo en el reintento, para que «dos veces» se vea sin buscarlo en los logs. Hoy solo el proyecto
`e2e` reintenta; `a11y` fija `retries: 0`. Hasta el PR de herramientas, el recuento solo sale en el log de Playwright.

---

## 9. Los presupuestos son un contrato

Son **dos magnitudes distintas** y no se comparan entre sí.

### Presupuestos de comando — ejecución local pura

Con las dependencias ya instaladas y, si hace falta, Supabase ya arrancado. **No
incluyen `npm ci`.**

| Comando | Presupuesto |
| --- | --- |
| `verify` local (lint + typecheck + dominio + componentes; SQL/RLS solo en CI, ADR-011 §9) | **< 90 s** |
| Unit de dominio, suite completa | **< 15 s** |
| Tests SQL / RLS (comando medido dentro del job 3 en CI, ADR-011 §9) | **< 60 s** |

### Presupuestos de job de CI

Incluyen **todo**: checkout, `npm ci`, instalación del navegador, arranque de
servicios y ejecución. Es lo que tarda el check en ponerse verde.

| Job | Presupuesto |
| --- | --- |
| E2E de humo en PR | **< 3 min** |
| **Gate de PR completo** (el job más lento; hoy, `app`) | **< 6 min** |
| Job `e2e` (specs E2E; maestro §15.10, decisiones 19.5 y 21, 6–7 nov 2026, decisión de los fundadores del 10 nov 2026, abajo, y decisión 24.14 del 17 nov 2026) | **< 11 min (660 s)**, bloquea; tope duro 12 min. Hasta el 10 nov 2026, < 8 min (480 s). Hasta el 17 nov 2026 incluía el axe con sesión |
| Job `a11y-session` (axe con sesión en su nivel ligero; decisión 24.14, 17 nov 2026, PR #83) | **< 11 min (660 s)**, bloquea; tope duro 12 min |
| Barrido completo de accesibilidad (a mano, en cada hito; decisión 21.2) | sin tope de PR; tope duro del job 12 min (10 min hasta el 10 nov 2026). Corre en `a11y-session` (con sesión) y en `app` (sin sesión); hasta el 17 nov 2026, en `e2e` |
| Nocturno / post-merge | **< 15 min**. No existe todavía (§3, «El nivel 2 no existe»): a MVP-2 |
| Jobs `db-sql`, `db-integration` y `restore-drill` (antes, el job `db`; ADR-011 §10, C3, decisión de los fundadores del 5 dic 2026) | **aviso a 360 s**, no bloquea; no pasa a 660 s. Umbral operativo de división de ~570 s por job (spec 007, regla 5); tope duro 10 min |
| Job `release` (laboratorio a mano de la 005, por tramo; no es del gate, §3) | **aviso a 600 s**, nunca bloquea; tope duro del job 20 min |

> **Decisión de los fundadores del 10 de noviembre de 2026:** el tope del job `e2e` sube de 480 s a 660 s. Medición del
> gate del PR #67 (run 42849936048): 517 s con las specs 1, 2, 3 y 5 (Supabase 139 s, build 89 s, E2E 69 s, axe con sesión
> 194 s); la mitigación (a) no fue segura (medición del PR A) y la (b) no basta, porque la mayor parte es preparación fija; se
> aplicó la (c) de `specs/004-presupuestos-y-metas/contracts/ci.md`. Con ella, el tope duro del job `e2e` (`timeout-minutes`
> en `.github/workflows/ci.yml`) pasa de 10 a 12 minutos, para que el presupuesto avise antes de que GitHub cancele el job;
> los demás jobs no cambian.

> **Decisión de los fundadores del 17 de noviembre de 2026** (maestro §15.10, decisión 24.14): el job `e2e` se parte en
> `e2e` y `a11y-session`, en paralelo, cada uno con su propio Supabase y su propio build (el de `a11y-session` reusa la
> caché de `.next`), en vez de subir el presupuesto: el gate del PR #82 midió 609 s de 660 y P0-4 añade pruebas. Gate
> del PR #83: `e2e` 321 s y `a11y-session` 398 s. Enmienda las decisiones 19.5 y 21.4 y ADR-011 §4. Si `a11y-session`
> solo ve archivos neutros, se salta en segundos.
>
> **Margen de `a11y-session` (15 de diciembre de 2026; maestro, decisión 48.5).** En el gate del PR #200 (run
> 49585274573), `a11y-session` tardó **572 s de 660**, por las vistas nuevas de la verificación con agentes. Pasa y no
> bloquea, pero el margen se achica. **El presupuesto no se sube automáticamente:** como dice ADR-011, un presupuesto solo se
> mueve por una decisión documentada de los fundadores, nunca porque una medición se acerque a él. Si una corrida lo supera,
> se para y se plantea, como en la 24.14 (partir el job antes que subir el tope).
>
> **Repositorio público desde el 18 de noviembre de 2026** (decisión 25.1): los minutos de Actions dejan de ser una
> restricción mientras siga público. Los presupuestos de esta tabla **no** cambian por eso: miden lo que espera quien
> mira el PR, no lo que se factura.

«Mide el job» aplica **solo a esta segunda tabla**.

### Cuándo empiezan a bloquear

Hoy son **objetivos razonados y todavía no medidos**, porque no hay suite.

> **Bloquean cuando existan tres de las cinco specs E2E y el dominio cubra
> DEC-G04 y balances.** Coincide con el cierre de P0-2. Hasta entonces el job
> **mide, reporta y avisa** su duración, sin fallar.

El hito es un número y no una descripción a propósito. «Cuando la 001 entregue la
suite» fijaría los techos contra una suite pequeña por construcción, rápida solo
porque está casi vacía. «Cuando la suite sea representativa» no llega nunca, y el
presupuesto deja de ser contrato sin que nadie lo decida. Tres specs y el dominio
con DEC-G04 y balances se comprueba mirando el repositorio.

Pasado el hito, **superar el presupuesto del humo falla el build**, sin periodo de
gracia.

### Cláusula anticliquet

> **Si la línea base medida supera el techo, el hallazgo es la suite, no el
> techo.** El techo solo se mueve por decisión documentada de los fundadores, nunca
> automáticamente por una medición.

**Aplica desde hoy, no desde el hito de bloqueo.** Que el job todavía no falle no
autoriza a subir un techo.

Sin esta cláusula, «ya ajustaremos el umbral cuando tengamos la línea base» es
permiso para que el número siga a la deriva en vez de contenerla. Una medición es
un dato sobre lo que la suite tarda; no es un argumento sobre lo que debería
tardar.

### Tres consecuencias prácticas

- **Instala solo Chromium** en el humo: `npx playwright install --with-deps
  chromium`. Nunca los tres navegadores.
- **Sí se cachea la compilación de Next, y solo `.next/cache`.** Los jobs `app` y
  `e2e` restauran `.next/cache` con `actions/cache` antes de compilar (11 nov 2026).
  Es lo que la guía «CI Build Caching» de Next documenta como seguro entre builds, y
  desde Next 16.3 guarda ahí también la caché de Turbopack de `next build`
  (`turbopackFileSystemCacheForBuild`, activa por defecto). Nunca `.next` entero.
  La clave es `next-<SO>-<job>-<hash de package-lock.json>-<hash de src/**>`, una por
  job porque cada uno compila con otras variables públicas de Supabase; `restore-keys`
  (`next-<SO>-<job>-<hash del lockfile>-`) reusa la última build del job cuando
  cambia `src/`, y un lockfile nuevo empieza en frío. La caché se guarda solo si el
  job termina verde. **Ahorro esperado, sin medir todavía en CI:** el paso «Install
  and build with the runner's Supabase» del job `e2e` ronda 100 s (89 s de build en
  el run 42849936048). En local (Windows, 11 nov 2026), `next build` bajó de 66 s en
  frío a 15 s con `.next/cache` restaurada (81 MB) y `src/` sin cambios; un PR que toca
  `src/` recompila lo que cambió, así que en CI se espera un ahorro menor que ese, del
  orden de 30–60 s por job con build, menos los segundos de restaurar la caché. Es una
  estimación, no una medición: la mide el gate. El primer run llena la caché y el
  siguiente la usa; el resumen del job ya publica el tiempo de `build`.
- **No cachees los binarios del navegador.** No es un olvido nuestro: **la
  documentación oficial de Playwright lo desaconseja** — «Caching browser binaries
  is not recommended, since the amount of time it takes to restore the cache is
  comparable to the time it takes to download the binaries». El mecanismo existe y
  la misma página explica cómo hacerlo si aun así se decide (cachear esos
  directorios contra un hash de la versión de Playwright); lo que no hay es una
  recomendación a favor. Añadir un `actions/cache` cambia una descarga por una
  restauración de coste comparable: no quita trabajo. *Enmienda del 5 de diciembre de 2026 (ADR-011 §10, C5):* se
  puede reabrir solo con una medición en el runner, con la versión exacta de Playwright del lockfile como clave, y la
  adoptan los fundadores. Nunca se cachean `node_modules`, `.next` entero ni estado de base de datos.

Y la regla de fondo: si una herramienta impide cumplir un presupuesto, **se dice**.
No se ajusta el presupuesto a la herramienta en silencio.

---

## 10. Referencias

- [`docs/adr/ADR-011`](adr/ADR-011-estrategia-de-pruebas-y-ci.md) — la decisión, su
  justificación, la tabla completa de ubicación por criterio, la documentación
  oficial consultada con versiones, y sus dos preguntas abiertas, que ya tienen
  dueño: **el mecanismo de los tests de RLS** lo cerraron los fundadores con
  pgTAP en SQL plano y sus dos condiciones (maestro §15.10, decisión 1), y **la
  herramienta para la regla de hex crudos** la resuelve la especificación 001 al
  crear el scaffold, como dice el propio ADR. Todo lo demás está cerrado.
- `docs/JUNTIA_MASTER.md` §7.1, §7.2, §10.1, §10.2, §10.3, §10.4, §15.4, §15.6.3,
  §15.7
- `docs/design/HANDOFF_CLAUDE_CODE.md` — criterios de aceptación de P0, tabla de
  DEC-G04, reglas de negocio de la UI, rendimiento
- `docs/design/COMPONENT_SPECIFICATIONS.md` — el fixture de octubre
- `AGENTS.md` 12, 16, 18

## Restauración P0-3 · protocolo autorizado (AGENTS §17)

En la revisión del PR A de la 004, el gestor autorizó este **cambio del protocolo de restauración**, para revisión de ChatGPT y del gestor antes del merge. No cambia ninguna migración ni las capacidades de la app. El fallo de T024, run 42458621877, fue la lista de tablas del ordenador, no los mensajes esperados de los controles negativos RESTORE_INVARIANTS.

La copia ordenada incluye las seis tablas nuevas. Los asientos no void preceden a sus voids (FK autorreferente inmediata); las asignaciones siguen a los asientos. Del ciclo solicitud ↔ uso solo se difiere temporalmente goal_ledger_entries_confirmation_id_fkey. Se conserva la copia original y su hash.

Dentro de la **misma transacción** (psql -1 en ambos caminos), planning-load-start.sql suspende por nombre solo goal_ledger_guard, goal_allocation_guard, goal_confirmation_guard y goal_void_reactivate. No se suspenden los triggers de P0-1/P0-2, los de solo inserción ni los internos de FK; no se cambia session_replication_role. El estado inicial se comprueba y se rechaza si no coincide con las propiedades esperadas.

planning-load-end.sql drena primero los eventos diferidos con SET CONSTRAINTS ALL IMMEDIATE: PostgreSQL rechaza ALTER TABLE ENABLE TRIGGER si quedan eventos pendientes. Luego reactiva los cuatro triggers con ENABLE TRIGGER, comprueba nuevamente todas las restricciones y devuelve la FK a NOT DEFERRABLE. Después se ejecuta check-invariants.sql, y solo entonces termina el COMMIT exterior. Cualquier fallo revierte también el DDL.

Las invariantes comprueban saldos vivos por meta y aportante, atribución, tipos y contexto, suma de asignaciones, tope del gasto, una meta por gasto, fechas, solicitudes y consentimiento, XOR de ámbito, presupuestos y límites. Los intervalos archivados usan archived_at y la auditoría de archivo; un void de uso cierra el intervalo y exige reactivación auditada y devolución conciliada. Una meta puede haberse archivado otra vez después de la devolución: no se altera su estado final al cargar su historia. La tabla trigger → invariantes y los controles concretos están en specs/004-presupuestos-y-metas/evidence.md.

La integración de restauración carga fixtures sintéticas y hace rollback contra juntia-dev, comprobando current_user=postgres, rolsuper=false, datos intactos y propiedades restauradas. Para no interferir con las carreras de otras specs, adquiere conjuntamente los tres bloqueos DDL con NOWAIT antes de cargar y agrupa el SQL en un viaje a dev; solo espera la disponibilidad de esos bloqueos, no reintenta una restauración fallida. El drill completo, cifrado, A/B, manifiesto, login y controles N11 por cada regla, sigue **solo en CI**, lanzado por el gestor. El manifiesto descubre automáticamente todas las tablas de juntia_data; la prueba y el drill exigen recuento y huella de las seis nuevas.

### Planes (006) · ampliación autorizada (AGENTS §17)

Los fundadores la autorizaron el 30 nov 2026 (literal: «autoriza»; `specs/006-planes/research.md` R15). El ordenador carga `outings` y `outing_transactions` después de los gastos y antes de `audit_events`. Solo si hay etiquetas, outings-load-start.sql comprueba el estado inicial y suspende por nombre únicamente outing_tags_compatible y outing_tags_closed_guard, dentro de la misma transacción (psql -1); outings-load-end.sql drena los diferidos, los reactiva, comprueba que quedan activos y vuelve a comprobar las restricciones antes de check-invariants.sql, que gana el invariante outing-tag. Las etiquetas se cargan tal cual, incluidas las de gastos anulados y planes cerrados, sin la excepción del relevo ni eventos nuevos. No se tocan outing_tags_cascade_audit ni outing_tags_no_update. Pruebas: tests/restore-data.test.ts, 12_restore_schema.test.sql y tests/integration/restore-outings.test.ts (carga real con rollback). La restauración real de MVP-1 (V14) sigue con el protocolo anterior hasta después de 005-T109.

### Distribución (008) · ampliación

**Autorización** (AGENTS §17): F-2. Alejandro respondió el 10 de diciembre de 2026 «Sí, ya lo autoriza (Recomendado)»: la aceptación de ADR-021 §7.4 autoriza esta ampliación del protocolo tal como la describe el ADR (`specs/008-presupuesto-integral/plan.md`, «Respuestas de los fundadores»; `contracts/inventory.md` §4). No hace falta otro literal. **Cualquier desviación de ADR-021 §7.4** (otro trigger, otra excepción, suspender algo, otro orden de los protocolos) vuelve a los fundadores antes de implementarse.

**Orden y composición.** El ordenador carga `distributions`, `distribution_revisions`, `distribution_allocations`, `distribution_provision_marks` y `distribution_shared_figures`, en ese orden, después de `groups`, `group_members`, `savings_goals`, Recurrentes y Atajos, y antes de `audit_events`. Si hay alguna revisión, emite su protocolo dentro del mismo `psql -1`, anidado con los de los demás módulos presentes: los inicios en el orden `planning`, `outings`, `recurring`, `distribution`; los finales en el inverso, `distribution` primero. Los dos caminos, A y B, cargan con el mismo ordenador y después corren `check-invariants.sql` y `set constraints all immediate`.

**Su propio indicador.** `distribution-load-start.sql` comprueba que los dieciséis triggers de las cinco tablas existen con su nombre y están activos, que la restricción `distribution_revisions_month_final` es diferida y que `juntia.distribution_restore_load` está apagado; si no, falla con `RESTORE_PROTOCOL: propiedades iniciales inesperadas (Distribución)`. Después lo enciende con `set_config(…, true)`. No usa `juntia.restore_load`, que es de Recurrentes: con los dos módulos en la misma carga, compartirlo haría fallar el segundo inicio. **Ningún trigger se suspende.** Solo tres reconocen el indicador, solo en `insert` y solo si `current_user` es el dueño de la tabla: el del mes contra el reloj, su restricción diferida y el de la pareja activa al escribir. `authenticated`, `anon`, `juntia_writer` y `juntia_figures_reader` no son el dueño: no pueden usar la excepción aunque enciendan el indicador.

**El drenado, antes de apagar.** `distribution-load-end.sql` hace, en este orden: `set constraints juntia_data.distribution_revisions_month_final immediate` (solo esa restricción, por su nombre calificado, nunca `all`), la devuelve a `deferred`, apaga el indicador y comprueba que quedó apagado. Así el `set constraints all immediate` posterior (el de `planning-load-end.sql` o el del cierre de los caminos) no encuentra eventos de esa restricción, y las diferidas de P0 o de otros protocolos siguen diferidas hasta el final.

**Invariantes** (`check-invariants.sql`): el indicador apagado (`distribution-restore-flag`); una raíz por contexto, con `version` igual al mayor `seq` (`distribution-root`); `seq` de 1 a la versión sin huecos (`distribution-seq`); `part` desde 1, y dos revisiones solo en «Desde este mes», la `adjustment_cleared` y la `standing` del mismo mes (`distribution-part`); los `check` de `op`, `month` y `written_month`, `written_month = month_bogota(recorded_at)` sin excepciones y no anterior al mes de `created_at` (`distribution-written-month`); `recorded_at` estrictamente creciente con `seq` en cada raíz e igual en una operación (`distribution-recorded-at`); la cifra 1:1 con las revisiones de Yo, con su copia, importe nulo sin pareja y el mismo `changes_figure` en la operación (`distribution-shared-figure`); el contexto de las metas (`distribution-goal-context`) y los únicos de destinos y marcas (`distribution-unique`).

**Pruebas.** `tests/restore-data.test.ts` (orden, composición con los dos módulos y con P0-3, el texto de los dos archivos); `supabase/tests/12_restore_schema.test.sql` (los triggers con su nombre, la excepción solo del dueño, `juntia_writer` y `authenticated` sin ella con el indicador encendido, directamente y por las escrituras, y los controles negativos a nivel de trigger); `tests/integration/restore-distribution.test.ts`, en `integration-locks` (carga real con `rollback` y los bloqueos tomados juntos con `NOWAIT`, como `restore-planning`), con los cuatro controles negativos de §7.4 sobre el texto real de los archivos: con los dos módulos, cada indicador solo abre lo suyo; sin el drenado (un final alterado en la prueba) el cierre rechaza las revisiones históricas; el drenado no adelanta la FK diferida de otro módulo con una violación pendiente, que falla al final; con el indicador ya apagado una revisión histórica más falla, y un inicio con el indicador encendido de antemano falla con `RESTORE_PROTOCOL`.

**El ensayo** (`scripts/restore-drill.sh`, solo en CI). La semilla (`tests/support/restore-user.mjs`, con `tests/support/restore-distribution.mjs`) carga por el mismo camino administrativo, en una transacción aparte y nunca desde la app, una historia con revisiones de meses anteriores al real, ajustes retirados por «Quitar ajuste» y por «Desde este mes», una operación de dos revisiones, cifras declaradas en meses pasados y una escrita sin pareja; la copia trae también Recurrentes, así que los dos protocolos corren en la misma transacción por los dos caminos. El manifiesto exige recuento y huella no vacíos de las cinco tablas. `supabase/restore/distribution-equivalence.sql`, solo del ensayo, calcula para cada persona, contexto y mes la huella de `distribution_screen` y de todas las páginas de `distribution_history`, como esa persona; se compara antes de copiar, después de A y, en B, justo antes de borrar la base temporal (el ensayo pasa a `restore-plain.sh` un `DROPDB` que primero toma la huella; `restore-plain.sh` no cambia). **N12**: una copia alterada por cada invariante nuevo (`tests/support/corrupt-restore-distribution.mjs`), rechazada por su invariante o por su restricción, con el hash de datos correcto.

### Diagnóstico del drill y rechazo anticipado de N10

Cada etapa del drill/restaurador lleva un marcador RESTORE step; los comandos con salida privada publican su código de salida y conservan el log crudo fuera de stdout. El trap ERR informa también los fallos de test/grep sin salida, con etapa, línea y código; no imprime comandos ni argumentos. Los errores SQL usan VERBOSITY=verbose y ON_ERROR_STOP=1 para extraer solo SQLSTATE, categoría y marcadores constantes permitidos, nunca DETAIL, CONTEXT, SQL ni datos. La lista N11 se genera en un paso comprobado, sin ocultar su exit en una sustitución de proceso.

El run 42501082729 completó A y B. Se detenía en la comprobación del motivo de N10: al quitar al segundo integrante del grupo, las asignaciones P0-3 provocan JT111 (notCoupleMember) antes de check-invariants.sql. N10 acepta únicamente su invariante de pareja o JT111/JT119 (transición de pareja inválida), nunca un fallo genérico de permisos/FK. La integración reproduce N10 con y sin P0-3.

A usa DB_URL del stack Supabase local; B usa PG, configurado como postgres en el workflow. Antes de cargar, ambos imprimen solo metadatos: current_user, session_user, superuser y propietario/capacidad de actuar como propietario de las seis tablas. No se modifica el rol, la propiedad ni los privilegios: A/B ya cargaban correctamente en ese run. El checkpoint 42508573805 confirma por la sonda que A usa postgres no superusuario y B postgres superusuario, ambos propietarios de las seis tablas; no se infiere del nombre de la variable DB_URL. En juntia-dev se comprueba postgres no superusuario y capacidad de dueño sobre las seis tablas, además de ejecutar el protocolo completo dentro de rollback.

### Controles negativos del ensayo (`scripts/restore-drill.sh`)

El ensayo no tiene nueve controles negativos, como decían versiones anteriores de este documento y de la descripción
de C3 (#154), sino los nueve originales **más N10 y N11**. Los corre el job `restore-drill` del gate:

| Control | Qué rechaza |
| --- | --- |
| N1 | Una migración rota en la copia |
| N2 · N3 · N4 | Un recuento, un `sha` o un hash de datos que no coinciden con el manifiesto |
| N5 | Una restauración parcial, sin dejar bases restantes |
| N6 | Una copia cuyo manifiesto no coincide con las migraciones aplicadas |
| N7 | Sobrescribir una copia existente (su `sha256` queda idéntico) |
| N8 | Un `DROP` fallido, borrando solo la base propia |
| N9 | Una copia que no se puede descifrar |
| N10 | Una pareja inválida, por su invariante o por el trigger de membresía (arriba, «Diagnóstico del drill») |
| N11 | Una copia alterada por cada regla de P0-3 (`tests/support/corrupt-restore-planning.mjs`), rechazada por su regla o su restricción, con el hash de datos correcto |
| N12 | Una copia alterada por cada invariante nuevo de la distribución (`tests/support/corrupt-restore-distribution.mjs`; 008, arriba), rechazada por su invariante o su restricción, con el hash de datos correcto |

El resumen del ensayo lo dice así: «diez controles previos» (N1 a N10), un control N11 por cada regla y un N12 por cada invariante de la distribución.

### PostgreSQL 17 plano, solo desde PGDG (11 de noviembre de 2026)

El restaurador B corre sobre un PostgreSQL 17 instalado en el runner desde PGDG. Desde el 11 de noviembre de 2026, los runs 43045655895 (intentos 1 y 2) y 43052000905 se colgaron en ese paso: `apt-get update` completo reintentaba `azure.archive.ubuntu.com` («Temporary failure resolving») hasta agotar los 10 min del job, aunque PGDG respondía en menos de un segundo, y el ensayo de restauración no llegaba a correr.

Ahora el paso no toca los espejos de Ubuntu. La imagen `ubuntu-24.04` ya trae `postgresql-common` de PGDG, con su llave, y todas las dependencias de PostgreSQL 17: en el run verde 42965711679 solo se instalaron `postgresql-17` y `postgresql-client-17`, los dos desde PGDG. `apt-get update` e `install` leen solo una lista de PGDG escrita en `$RUNNER_TEMP`, con `--no-install-recommends`, tres reintentos, 20 s por conexión, 90 s y 150 s de tope, y `timeout-minutes: 6` en el paso: 90 s + 150 s + hasta 60 s para que el clúster acepte conexiones suman 300 s, y el minuto restante es margen para que salga el `::error` propio antes de que GitHub cancele el paso. Si PGDG falla, o si una imagen futura deja de traer alguna dependencia, el paso falla en minutos con un `::error` que lo dice. No hay alternativa a Ubuntu: hay que relanzar el job o revisar la imagen.

**Puerto 15432 (11 de noviembre de 2026).** El clúster plano escuchaba en 55432, dentro del rango efímero de Linux (32768–60999). En el run 43061973171 falló con «could not bind IPv4 address "127.0.0.1": Address already in use»: un puerto aleatorio de Docker o del Supabase local lo había tomado. Ahora escucha en 15432 (`PLAIN_PG_PORT` del job `db`; desde C3, del job `restore-drill`), por debajo del rango efímero y fuera de los puertos de `supabase/config.toml` (54320–54329 y 8083). Antes de `pg_createcluster`, el paso comprueba con `ss` que nadie escucha en ese puerto; si alguien lo hace, falla con un `::error` que lo dice y muestra qué proceso lo tiene. `PG`, la conexión del restaurador B, sale de esa misma variable.

### Medición opt-in de workers (004 PR A, T022–T023)

JUNTIA_PLAYWRIGHT_MEASURE admite solo W:true o W:false, con W igual a 1, 2 o 4. Ejemplo en PowerShell: $env:JUNTIA_PLAYWRIGHT_MEASURE='2:true'; npm run e2e:dev -- tests/e2e/annotate.e2e.ts. Se elimina la variable al terminar la medición. Sin ella, playwright.config.ts y el plan de e2e:dev conservan exactamente sus valores por defecto anteriores. La variable se hereda al hijo de pruebas, sin ampliar la lista blanca de argumentos: --workers, --grep-invert y --config siguen rechazados como entradas del usuario.

Con la variable, cada proyecto seleccionado se ejecuta en dos pasadas sin reintentos: primero excluye @mail y @serial con los workers medidos; después selecciona @serial, sigue excluyendo @mail y fuerza un worker. Los filtros dirigidos se conservan; una pasada serial vacía se declara como tal y no es un fallo. Los dos casos de motion activo de las specs 2 y 3 llevan @serial. El resultado local no sustituye los tiempos del runner de CI ni prueba los flujos @mail. La tabla y la comprobación RLS de cuatro parejas están en evidence.md; la combinación del job e2e y su mecanismo de dos pasadas se fijan en PR B (T036), tras comprobar aislamiento.
