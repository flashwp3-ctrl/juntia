---

description: "Lista de tareas de la especificación 005 · Gate privado conjunto «funcional + espectacular» (P0-4)"
---

# Tasks: 005 · Gate privado conjunto «funcional + espectacular» (P0-4)

> En este archivo, `[P]` significa **paralelizable** (archivos distintos, sin
> dependencias). **No** es la marca de propuesta del paquete de diseño. Una
> tarea que implementa algo propuesto lo dice en palabras —«propuesta
> §15.9»— y nunca con la etiqueta suelta.

**Input**: `specs/005-gate-mvp-1/` — [spec.md](spec.md) (PR #84, `94675ca`, con Q1–Q12 del 17 nov 2026), [plan.md](plan.md), [research.md](research.md), [release-checklist.md](release-checklist.md) y [contracts/](contracts/) (PR #85, `f2a390b`, con D1–D4 del 18 nov 2026 y las correcciones F85-1 a F85-12).

**Status**: Draft — fase Tasks. No avanza a Implement sin el merge de su PR documental (ADR-012 §3.1).

**Cómo se escribió.** A partir de `.specify/templates/tasks-template.md` y de su override `.specify/templates/overrides/tasks-template.md`, a mano y con el mismo procedimiento que la 003 y la 004 (la skill `speckit-tasks` está marcada `disable-model-invocation`). La organización no sigue las historias de usuario sino **los diez pasos del orden de ejecución del plan** (0, 0b, 1 = PR A, 2, 3 = PR B, 4–9), porque P0-4 no construye historias: las verifica. Las historias se citan con `[USn]` en cada tarea. La pasada de consistencia que haría `speckit-analyze` está en el [Anexo B](#anexo-b--trazabilidad-y-consistencia).

**Quién lo ejecuta**: cada tarea nombra a su responsable:

- **Agente**: la sesión que implementa el PR (A, B o C), a partir de este archivo mergeado.
- **Gestor**: la sesión que coordina. Lanza los runs a mano, ejecuta las sondas y los ensayos, calcula y registra. No sustituye a una persona en lo que la spec pide a una persona.
- **Fundadores**: «los dos», «cada fundador», «un fundador» o «la dueña» (la fundadora dueña del repositorio, de Vercel y de Supabase), según la tarea.

**Las tareas no deciden y no amplían el alcance.** Si una no se puede cumplir sin decidir algo que no está en la spec, el plan o sus contratos, la implementación se detiene y lo reporta (`AGENTS.md` 17). Lo que obligó a decidir al desglosar (N1 y N2) lo decidieron los fundadores el 18 de noviembre de 2026; está en [Decisiones de los fundadores sobre el desglose](#decisiones-de-los-fundadores-sobre-el-desglose).

**Tests**: se rigen por `docs/TESTING.md` y ADR-011, que prevalecen sobre
cualquier heurística genérica de generación de tests. Cada criterio va en **la
capa más baja que puede detectar su fallo** (`docs/TESTING.md` §4); cada tarea de
test nombra su capa, su archivo y el criterio que cubre. **No** se genera un
contract test por endpoint ni por interfaz (ADR-012 §4). La auditoría está en el
[Anexo A](#anexo-a--auditoría-de-las-tareas-de-test-adr-012-4).

**Specs E2E que añade este slice (obligatorio)**: **0** (FR-090; Q3, opción a). El total sigue en **5** de un tope de 4–6; la sexta plaza queda libre. Las cinco specs existentes corren completas sobre el commit candidato en Chromium (gate) y **una vez en WebKit** (job `release`, tramos `webkit-e2e-1` y `-2`). El único cambio en `tests/e2e/` es un `skip` fuera de Chromium (T021).

**Organization**: una fase por paso del plan. Dentro de cada fase, grupos en orden; dentro de un grupo, las `[P]` pueden ir a la vez.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable con las demás `[P]` **de su grupo**: archivos distintos, sin dependencias entre ellas y **sin competir por `juntia-dev`, por el mismo checkout, servidor o puerto, ni por un run de CI**. Una tarea que usa `juntia-dev`, compila, sirve la app o lanza CI no lleva `[P]`. En las tareas humanas, `[P]` significa que pueden hacerse el mismo día, en cualquier orden.
- **[Story]**: historia de la spec (US1…US7). Configuración, CI, evidencia y entrada al gate no llevan etiqueta.
- **Humana**: la ejecuta la persona que nombra; el agente la prepara y pega su salida, nunca la hace por su cuenta.
- Debajo de cada tarea:
  - **Cumple**: FR, SC y la decisión que aplica;
  - **Quién**;
  - **Depende de**;
  - **Evidencia**: **CI** (job en verde sobre el commit, con su run), **laboratorio** (medición rotulada, con método, emulación, navegador y versión), **dispositivo** (teléfono real, con fecha, modelo y versión del sistema) o **revisión** (valoración escrita de los fundadores o del gestor). Son los cuatro tipos de la spec, «Functional Requirements»;
  - **Terminado cuando**.

**Numeración.** Las tareas de la spec 004 que este gate cita se escriben **siempre con su prefijo**: **004-T084** (salida interna de P0-3) y **004-T085** (PR documental de cierre de P0-3). Sin prefijo, un número es de este archivo.

## Reglas que aplican a todas las tareas

Se enuncian una vez. Una tarea que las incumpla no está terminada.

1. **Capa más baja** (`docs/TESTING.md` §4 y §6). Cada test copia como comentario el criterio literal que cubre, con su referencia (FR, US o contrato). El código nuevo (comparador, guardia de entradas, borrado) se escribe con **su prueba primero y en rojo**. Las pruebas que cubren un comportamiento **que ya existe** (US-08, US-21, US-13, interpretación I8) pasan desde el principio; su capacidad de detectar el fallo se demuestra rompiendo el código a propósito en local, sin commitearlo, y se dice en la descripción del PR.
2. **Iterar contra `juntia-dev`, nunca contra el CI** (decisión 18; FR-091): `npm run db:dev:reset`, `test:db:dev`, `test:integration:dev` y `e2e:dev`, con su guardia y su lock; **un solo agente a la vez**. Mientras se itera, **solo las pruebas afectadas** (`npm run e2e:dev -- tests/a11y/routes.a11y.ts -g <caso>`, `--only-changed`); **`npm run e2e:dev` completo una vez**, justo antes del push final de cada PR de código, cuando el gestor lo pida. Su salida no es evidencia.
3. **Los agentes no lanzan CI** (`AGENTS.md` 15a; regla del gestor). Cada PR de código tiene **una** pasada del gate, la de marcarlo listo (`ready_for_review`), que hace el gestor tras la revisión con el PR en borrador. Las únicas pasadas a mano son las que este archivo nombra: el punto de control del PR A (T045), las de los pasos 2 y 4 y los parciales de `release` de un PR B (T069). Las correcciones de una revisión se juntan en **un solo push**. Ninguna se relanza «para ver si pasa» (FR-092): un fallo se diagnostica con el log del run.
4. **Dos `workflow_dispatch` sobre la misma rama se cancelan** (grupo `ci-<ref>`). Los runs a mano van **en serie**, nunca a la vez.
5. **Presupuestos que no se mueven** (FR-095; cláusula anticliquet). `e2e` y `a11y-session` < 660 s (bloquean); **ninguna prueba nueva lleva un job por encima de ~600 s**: lo que no cabe va a `@sweep` o al job `release`. Un tramo de `release` que mida más de 600 s se **parte** en dos, nunca se acorta quitando cargas ([contracts/ci.md](contracts/ci.md), F85-7).
6. **El PR A no modifica código de producto de `src/`**: solo puede añadir o modificar los `*.test.ts` y `*.test.tsx` que especifican T013, T015 y T016 (F86-4). Ningún PR de este slice añade dependencias, migraciones, pantallas ni specs E2E. El PR C solo toca `.md`, `.png` y `.txt` bajo `specs/` y no lanza CI.
7. **Evidencia** (`AGENTS.md` 12 y 18; ADR-011 §9.8). Lo automatizado se acredita con CI sobre el commit que se fusiona (o sobre el candidato), con el número de run; lo de laboratorio y lo humano, con una salida reproducible en `evidence.md`. Nada se marca «verificado» sin salida. Un fallo se registra tal cual y va al PR B o a los fundadores; el umbral no se mueve.
8. **Privacidad de la evidencia: la regla única del plan** («PR C · Evidencia y cierre», F85-6), que sustituye a cualquier otra:
   - al repositorio, solo capturas con datos de prueba (runner o `juntia-dev`) o de producción **anonimizadas** de forma opaca por quien las hizo, más recuentos, tiempos, huellas cortas e identificadores de run o de despliegue;
   - con los fundadores, fuera del repositorio, las imágenes y clips originales, los nombres identificables y las firmas;
   - una captura de producción solo entra si el hallazgo no se reproduce con el dataset;
   - **nunca** clips `.mov` ni `.mp4` (lanzarían CI): fotogramas PNG y tablas de tiempos;
   - **nunca** contraseñas, tokens, correos ni los textos de las aprobaciones.
9. **Producción.** Ningún agente ve la contraseña de producción ni escribe en producción (decisión 19.3). Solo se escriben datos reales legítimos: nada de gastos de prueba en producción, con **una única excepción vigente**: en V3 (T081), un gasto exclusivamente ficticio e identificable por fundador, en su propia cuenta, eliminado en la misma sesión (decisión 31, precisiones y ratificación del 1 dic 2026; F131-15). La antigua excepción de la sesión de FR-013 en producción ya no existe: T098 corre en `juntia-dev`. Una escritura del gestor en producción lleva el «sí» de un fundador antes de cada paso.
10. **Copy**: toda cadena visible sale de `src/lib/copy/es.ts`, con las palabras prohibidas del glosario; la redacción la aprueban los fundadores en el PR que la cambia.
11. **Los defectos se corrigen; las funcionalidades no entran** (spec, «Edge Cases»). Un hallazgo que pide una funcionalidad nueva va a la lista de MVP-2 (FR-083).
12. **Git**: autoría honesta, mensajes de commit en inglés (`docs/CONVENTIONS.md` B.4), nunca `--no-verify`. Cada PR lleva la descripción de `AGENTS.md` 15.

## Interpretaciones de ejecución

No son decisiones: son lecturas necesarias para ejecutar donde el plan no fija el detalle, o donde dos de sus documentos difieren en algo que otro documento ya resuelve. Si el revisor objeta una, se cambia sin tocar el alcance.

| # | Dónde | Lectura | Por qué |
| --- | --- | --- | --- |
| I1 | T039 | La prueba del borrado tiene **once casos**, los de [contracts/account-deletion.md](contracts/account-deletion.md) §6. El plan dice «siete pruebas» en la tabla del PR A: es el recuento anterior a F85-10 y F85-12, que añadieron los casos 8 a 11 en el contrato | El contrato es el detalle que el plan cita y es posterior |
| I2 | T029 | `tests/cls-frames.test.ts` corre en el proyecto `components` de Vitest, que ya incluye `tests/**/*.test.ts` (`vitest.config.ts`), y por tanto en el job `app`. El plan dice «proyecto `domain` o el de `scripts/`»: no hace falta un proyecto nuevo | Configuración existente |
| I3 | T020, T051 | El caso `@sweep` «raíz al 200 % a 1440 en Inicio · Yo y Metas» **falla en `main` hasta el PR B** (1.447 px). Se escribe sin `test.fail()` ni `fixme`, que lo esconderían; el barrido del paso 2 lo registra como hallazgo conocido y el PR B lo pone en verde | El plan lo dice («hoy falla, se corrige en B»); `@sweep` no corre en el gate de PR |
| I4 | T076 | La etiqueta del candidato es **`mvp-1-YYYY-MM-DD`**, como fijan research R13 y la [checklist](release-checklist.md). La celda del paso 5 del plan («`db-prod-*` o `release-mvp-1-*`») es un desliz: P0-4 no tiene migraciones y `backup.sh` sigue tomando la última `db-prod-*` | R13 es la decisión del plan sobre la etiqueta |
| I5 | T017, T103 | La tabla «Cobertura de dinero y privacidad» que FR-011 pide mantener al día vive en `evidence.md` (sección «Cobertura»), no en `spec.md`, que queda tal como se mergeó | La spec no se reescribe en PR de código |
| I6 | T052 | En el paso 2, si el último commit del PR A no es el del punto de control, `release` se lanza **solo con los tramos cuyo contenido cambió** después del punto de control (`release_legs`), con cargo a la partida de parciales del plan. Si es el mismo commit, no se lanza | Plan, paso 2 («`release` si A no lo cubrió») y «Minutos de Actions» |
| I7 | T010, T103 | El inventario de FR-002 y FR-003 se **clasifica pronto** (paso 0b), para que las tareas heredadas sin salida tengan dueño y paso antes del candidato; la tabla final la cierra el PR C, como dice el plan | Una tarea heredada descubierta en el PR C obligaría a otro run |
| I8 | T013–T016 | US-08, US-21 y US-13 ya se cumplen en el código; sus pruebas cubren un hueco de **cobertura**, no un comportamiento nuevo, y pasan desde el principio (regla 1) | FR-012 cierra huecos de la tabla de cobertura |
| I9 | T011, T055 | Las salidas del paso 0b entran en `evidence.md` en el siguiente PR del slice que la toque (A o B) y, como muy tarde, en el C | `evidence.md` la crea el PR A |
| I10 | T069 | Solo para verificar un PR B, nunca para un candidato (T071–T073 van siempre completos, F86-2). «Un run de `release` del tramo afectado» (plan, salida del PR B): para el residuo de F13, `lab-interaction`, `cls-inicio-yo` y `cls-metas`; para F02, `cls-inicio-yo`, `cls-inicio-nosotros` y `cls-metas`; para otra corrección, los tramos de las rutas que toque | La geometría del abanico afecta al rendimiento y al CLS de las rutas que lo pintan |

---

## Phase 0: Entrada al gate (paso 0)

**Purpose**: FR-001 — P0-4 empieza con P0-3 aceptada. **D1, opción (a):** el borrador del PR A y el paso 0b pueden empezar antes; el PR A **no se marca listo ni se mergea** hasta que T002 y T003 estén cerrados.

- [x] T001 **Humana (gestor)**: prerrequisitos técnicos, que permiten empezar el borrador del PR A (D1): `main` contiene el plan (`f2a390b`), la partición del CI del PR #83 y este archivo mergeados; el `.env.test` del clon principal apunta a `juntia-dev` sin ninguna clave de producción; `psql` 17 disponible; `juntia-dev` libre (`npm run dev:unlock` no enseña dueño) **Hecho (2 dic 2026; T107):** acreditado por uso: el PR A corrió `test:integration:dev` y `e2e:dev` contra `juntia-dev`, y el 2 dic 2026, en V15 (T053): `db:dev:reset` pasó (17:14Z, 10,56 s, 13 migraciones) y `dev:unlock` (18:19Z) dijo «No hay bloqueo de juntia-dev»; salida en `evidence.md`, «Entrada al gate».
  - Cumple: decisión 18; reglas 2 y 3.
  - Quién: gestor. Depende de: el merge de este archivo.
  - Evidencia: revisión.
  - Terminado cuando: `npm run db:dev:reset` funciona contra `juntia-dev`; la salida, sin claves, va a la descripción del PR A.

- [ ] T002 **TRASLADADA (decisión 31) — uso real (nivel B)** (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31). No es entrada al gate ni condición de T109; no se declara superada y sus criterios no cambian. Su parte técnica queda cubierta en A por la corrida del #104 y la sesión de FR-013. *Texto de la tarea:* **Humana (fundadores)**: **salida interna real de P0-3 (004-T084)**, con sus cuentas reales y no la simulación de `docs/audits/2026-11-t084/`: meta individual y compartida, aportes de los dos, un gasto con meta con una aprobación, un presupuesto creado y desactivado, y explicar sin ayuda la diferencia entre gasto y ahorro destinado
  - Cumple: FR-001.
  - Quién: los dos. Depende de: —.
  - Evidencia: revisión, con su salida en `specs/004-presupuestos-y-metas/evidence.md`.
  - Terminado cuando: los dos la dan por aprobada por escrito.

- [x] T003 **Humana (gestor)**: **PR documental de cierre de P0-3 (004-T085)**, mergeado. **Hecho (2 dic 2026; T107):** PR #89 (merge `0ce6319`), con las filas 1–22; la evidencia de la 004 registra 004-T085 y, desde este PR, 004-T084 como «TRASLADADA (decisión 31) — uso real (nivel B)» («Sí, al nivel B», 1 dic 2026); salida en `evidence.md`, «Entrada al gate». Incluye las filas 1–18 de «Contradicciones para el PR documental T085» de la spec y las filas 19–22 del plan:
  - 19 · nota a ADR-007 y ADR-013 sobre la suspensión por nombre de los triggers de solo inserción en el borrado manual (D2), **con la lista de triggers que comunique T042** (N1, opción a: con o sin `allocations_check_sum`);
  - 20 · criterio de la decisión 22.2 (D3);
  - 21 · periodo de uso con despliegues congelados (D4);
  - 22 · la única excepción a «los aportes no se borran» de ADR-010 (F85-8).
  - Cumple: FR-001.
  - Quién: gestor; lo aprueban los fundadores. Depende de: T002; T042 (el resultado del caso 1 de T039, N1). **Enmienda (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31):** ya no depende de T002, que pasa al nivel B.
  - Evidencia: revisión (el merge del PR).
  - Terminado cuando: el PR está en `main` y `specs/004-presupuestos-y-metas/evidence.md` registra 004-T084 y 004-T085. **Enmienda (decisión de los fundadores del 1 dic 2026, «Sí, al nivel B»; decisión 31):** 004-T084 se registra como «TRASLADADA (decisión 31) — uso real (nivel B)».

**Checkpoint**: con T001, el agente del PR A puede empezar en borrador. Con T002 y T003, el PR A puede marcarse listo (T050). *(Histórico: el PR A se mergeó el 18 nov 2026, decisión 25.2. Desde el 1 dic 2026, T002 es del nivel B y FR-001 se cumple con T003; 004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24.)*

---

## Phase 0b: Mediciones en producción que alimentan el PR B (paso 0b)

**Purpose**: medir sobre lo que ya está en producción (P0-3) lo que decide qué corrige el PR B: F02 (Q4), la primera pasada de S1–S5 y las verificaciones de dispositivo. Puede adelantarse (D1). Protocolos completos en [contracts/human-verifications.md](contracts/human-verifications.md). Con el candidato se repiten como confirmación (paso 6).

> **Enmienda del 29 de noviembre de 2026 (maestro §15.10, decisión 31).** Las tareas
> conservan su número y su texto; cambia su nivel:
>
> | Tarea | Nivel | Condición y responsable |
> | --- | --- | --- |
> | T004, T005 (V1, F02) y T070 | **B** (precisión de los fundadores del 29–30 nov 2026) | Cada fundador y el gestor, en el periodo de la 30.6. T005 depende solo de T004: el juicio de cada fundador se recoge en V1 (F124-1). Se separan diagnóstico, clasificación y ejecución (F124-2): un fallo crítico activa T096; uno no crítico se registra, y T058, T062 y T063 se hacen fuera del periodo congelado, en un PR B posterior, con T070 después |
> | T006 (V2, primera pasada) | **C**, con T082 | Los dos, si deciden abrir Juntia |
> | T007 (V4) | **B**, con T083 | Cada fundador, en el periodo de la 30.6. La comprobación breve del teclado y del giro va en T081 (A) |
> | T008 (V5) | **C**, con T084 | Los fundadores, si deciden abrir Juntia |
> | T009, T010, T011 | **A** | Los mismos. T011 se limita a lo del nivel A (T009 y T010); los hallazgos de B y de C se registran en su nivel (F123-1) |

- [ ] T004 [P] [US3] **Humana (cada fundador)**: **V1 · F02 en iPhone**. Grabación de pantalla de iOS: **S1**, 10 cambios Yo ↔ Nosotros alternos en Inicio; **S5**, 10 aperturas de meta desde Metas, alternando dos metas. Medida: del fotograma del toque al primer fotograma sin ningún bloque de esqueleto, contado en Fotos
  - Cumple: FR-032; Q4, opción a; research R10.
  - Quién: cada fundador, su iPhone. Depende de: —.
  - Evidencia: dispositivo. Tabla de 20 tiempos por persona; un fotograma PNG del toque y otro del contenido por experiencia, anonimizados. Fila de dispositivo con modelo, iOS y commit desplegado. **Enmienda (F124-1):** más el juicio de cada fundador, «F02 es un defecto: sí/no», aunque la mediana sea menor de 1 s.
  - Terminado cuando: el gestor tiene las dos tablas.

- [ ] T005 [US3] **Humana (gestor)**: calcular la **mediana por fundador y experiencia** y aplicar la regla de Q4: corrección de F02 si alguna mediana supera **1 s** o si un fundador lo juzga un defecto en T004 (V1). *Histórico:* antes, «en el PR B» y «en T006» (F124-6)
  - Cumple: FR-032.
  - Quién: gestor. Depende de: T004. **Enmienda (F124-1):** ya no depende de T006 (nivel C); el juicio de los fundadores viene de T004.
  - Evidencia: revisión (la tabla de medianas y el resultado «corregir S1: sí/no; corregir S5: sí/no»).
  - Terminado cuando: el resultado está registrado con el periodo de la validación por uso real (T095; F124-6; *histórico:* antes, en la lista de hallazgos de T011). Activa o descarta T058, T062 y T063. **Enmienda (F124-2):** en el nivel B, el resultado se clasifica. Un fallo crítico activa T096. Uno no crítico se registra con el periodo, y T058, T062 y T063 se hacen fuera del periodo congelado (25.5), con T070 después.

- [ ] T006 [P] [US3] **Humana (los dos, por separado)**: **V2 · primera pasada de S1–S5**. Matriz S1–S5 × {iPhone, 1440} × {con movimiento, con «Reducir movimiento»} = 20 filas por persona; en cada fila, los pasos del gate de §6.4 (datos persistidos reales, un estado negativo, un error de red con modo avión y Reintentar, números largos, carga lenta, refresco). Anotar si aparece la **doble fila del #53** y si se juzga un defecto de uso diario (Q2: entonces vuelve a los fundadores con la opción b)
  - Cumple: FR-030, FR-031 (primera pasada); Q2.
  - Quién: los dos. Depende de: —.
  - Evidencia: revisión. Notas por persona y fila; capturas PNG anonimizadas de lo que falle.
  - Terminado cuando: las 40 filas tienen nota.

- [ ] T007 [P] [US4] **Humana (cada fundador)**: **V4 · teclado nativo y safe areas**: Anotar con el teclado nativo (campo activo y Guardar visibles); la barra inferior y la hoja respetan el indicador de inicio; en horizontal, nada detrás de la muesca; **girar el teléfono con un monto escrito en Anotar: el monto sigue** (research R8)
  - Cumple: FR-044 (primera pasada); Q11 (768 px en dispositivo).
  - Quién: cada fundador. Depende de: —.
  - Evidencia: dispositivo. Capturas PNG en vertical y horizontal; fila de dispositivo.
  - Terminado cuando: las dos filas están completas.

- [ ] T008 [P] [US3] **Humana (fundadores)**: **V5 · VoiceOver y contraste**. VoiceOver (un fundador): Anotar completo, Inicio, Balance y una meta; cada control con nombre y estado, orden de pantalla. Contraste (los dos): las mismas pantallas en los dos temas, al sol y a la sombra
  - Cumple: FR-070 (primera pasada).
  - Quién: un fundador con VoiceOver; los dos con contraste. Depende de: —.
  - Evidencia: dispositivo. Notas por pantalla; capturas de lo que falle.
  - Terminado cuando: las notas existen para las cuatro pantallas.

- [x] T009 [P] [US6] **Humana (gestor)**: **comprobar 002-T097**: si existe una copia real anterior al primer movimiento real en producción (fecha del manifiesto frente a la fecha del primer movimiento, consultada como recuento por fecha, sin datos). Si no existe, se registra tal cual, el fundador con gpg hace la copia de inmediato y se informa a los fundadores, sin reescribir nada. **Enmienda (decisión 31, precisión del 1 dic 2026; F131-1):** sin datos reales en producción, que no exista la copia **es lo esperado**: se registra así y T009 no exige hacer ninguna copia antes de declarar (la copia y la restauración son la condición previa al uso con datos reales, T079 y T097). Si hubiera datos reales sin copia previa, sería un incumplimiento de la 19.3: se registra y se informa a los fundadores, que deciden **Hecho (2 dic 2026; T107):** no hay copia, lo esperado (producción sin datos reales); salida en `evidence.md`.
  - Cumple: FR-004; decisión 19.3; research R12.
  - Quién: gestor, en solo lectura; el fundador con gpg si hace falta la copia. Depende de: —.
  - Evidencia: revisión, más la salida de la copia si se hace.
  - Terminado cuando: la casilla de 002-T097 de la [checklist](release-checklist.md) §5 tiene su respuesta (sin datos reales: «no hay copia, lo esperado»).

- [x] T010 [P] **Gestor (lo puede preparar un agente, solo lectura)**: **clasificar el inventario heredado** (FR-002, FR-003; interpretación I7). Para cada fila de «Inventario de verificaciones heredadas» de la spec y cada tarea sin casilla de las specs 001–004 (las 89 de la 004 y 003-T072/T073/T074, entre otras): «salida real» con su enlace, «necesita ejecución» con dueño y paso de este archivo, «EXCEPCIÓN APROBADA» o «no aplica: motivo». Las de «necesita ejecución» que no tengan tarea aquí se añaden a la lista de hallazgos (T011) **Hecho (2 dic 2026; T107):** inventario clasificado en el PR A (#87, merge `d5c6cad`); ninguna fila sin estado ni dueño; `evidence.md`, «Inventario heredado» (§1–§4).
  - Cumple: FR-002, FR-003; SC-003.
  - Quién: gestor. Depende de: —.
  - Evidencia: revisión (la tabla borrador).
  - Terminado cuando: ninguna fila queda sin estado ni dueño; la tabla entra en `evidence.md` con T017.

- [x] T011 **Humana (gestor)**: **primera lista de hallazgos para el PR B**, con lo que salga de T005–T010: cada uno clasificado como defecto (va a B, con su capa de prueba), funcionalidad nueva (MVP-2) o fallo crítico (dinero, privacidad, pérdida de datos o accesibilidad básica) **Hecho (2 dic 2026; T107):** siete puntos sin tarea, ninguno defecto de producto, resueltos o trasladados; hallazgos clasificados con destino; `evidence.md`, «Inventario heredado» §3 y «Hallazgos del PR A para el PR B».
  - Cumple: FR-030–FR-032, FR-044, FR-070, FR-083; interpretación I9.
  - Quién: gestor. Depende de: T009 y T010, las comprobaciones del nivel A (decisión 31; F123-1, F124-7). Lo que salga de T004–T008 se registra en su nivel: B con el periodo (T095) y C en el gate de apertura. *Histórico:* antes dependía de T005–T010.
  - Evidencia: revisión.
  - Terminado cuando: la lista existe fuera del repositorio y sus salidas, anonimizadas, esperan en `evidence.md` (I9).

---

## Phase 1: PR A · Pruebas y arneses (paso 1)

**Purpose**: los huecos de FR-012, la matriz de estados (FR-041), los casos `@sweep` que faltan (FR-042, FR-046, Q11), los cinco arneses de laboratorio (FR-050–FR-054, FR-043), el comparador de CLS por fotogramas (FR-051), el proyecto WebKit de las cinco specs (FR-020), la siembra de listas largas, el job `release` con su guardia de entradas, y el procedimiento de borrado en fases (D2, opción a). **Ningún cambio de código de producto en `src/`**; solo las pruebas de T013, T015 y T016 (regla 6).

**FR**: FR-011, FR-012, FR-020 (proyecto), FR-041, FR-042, FR-043, FR-046, FR-050–FR-054, FR-067, FR-090, FR-093, FR-095.

**Orden**: 1A–1F pueden avanzar en paralelo entre grupos (archivos distintos), con `juntia-dev` como única restricción; 1G al final. Dentro de 1D, 1E y 1F, la prueba primero.

### Grupo 1A — pruebas de dinero y privacidad (T012, T013, T015 y T016 `[P]`; T014 usa `juntia-dev`; T017 al final)

- [x] T012 [P] Crear `specs/005-gate-mvp-1/evidence.md` con sus secciones vacías y sus tablas con cabecera: Entrada al gate (FR-001); Paso 0b; Cobertura (FR-011, I5); Inventario heredado (FR-002, FR-003); PR A (salidas de los arneses y del punto de control); Barrido; Laboratorio por arnés (CLS Chromium, comparador por motor y control, INP, LCP, GoalStack, listas largas); Tabla de CWV (FR-056) con las columnas «métrica · qué · dónde · método · rótulo» y la regla «nunca p75»; S1–S5 (FR-030); Criterios del handoff (FR-034); Dispositivo; Periodo de uso (D4); Valoraciones (FR-081); Lista de MVP-2 (FR-083); SC-001 a SC-012. Encabezado con la regla de privacidad (regla 8) **Hecho (2 dic 2026; T107):** `evidence.md` creada en el PR A (#87, merge `d5c6cad`), con sus secciones y la regla de privacidad.
  - Cumple: plan, «Project Structure» («`evidence.md`: la crea el PR A; la cierra el PR C»).
  - Quién: agente del PR A. Depende de: T001.
  - Evidencia: revisión.
  - Terminado cuando: el archivo existe y cada sección dice qué tarea la llena.

- [x] T013 [P] [US1] Test de **dominio** en `src/domain/allocations/allocations.test.ts` (el módulo que calcula el 50/50): **US-08 literal**, «gasto grupal 400.000 al 50/50 → 400.000 del grupo, 200.000 a cada persona, nunca 800.000». Afirma el total del grupo, la parte de cada persona y que la suma de las partes es el total **Hecho (2 dic 2026; T107):** US-08 en dominio (PR #87); falla al romper el 50/50 en local; `app` verde en el gate 44410173648 (`42e2575`); `evidence.md`, «Cobertura de dinero y privacidad».
  - Cumple: FR-012 (US-08); SC-001; interpretación I8.
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`).
  - Terminado cuando: pasa, y falla si se rompe el reparto a propósito en local (regla 1).

- [x] T014 [US1] Test de **integración** en `tests/integration/money-us08.test.ts`: el mismo caso sembrado en el Supabase del runner y leído de **la vista en una sola sentencia**: el total del grupo (400.000) y el de cada persona (200.000). La vista es la que ya lee Inicio · Nosotros; el agente la nombra al leer `src/lib/db/`. Itera con `npm run test:integration:dev -- money-us08` **Hecho (2 dic 2026; T107):** US-08 en la vista (PR #87); pasa en `juntia-dev` y en `db` del gate 44410173648; `evidence.md`, «Cobertura de dinero y privacidad».
  - Cumple: FR-012 (US-08); SC-001.
  - Quién: agente, con el lock de `juntia-dev`. Depende de: T001.
  - Evidencia: CI (job `db`, +1–3 s).
  - Terminado cuando: pasa en `juntia-dev`; la evidencia es el gate.

- [x] T015 [P] [US1] Test de **componentes** en `src/features/goals/goals.test.tsx` (o el archivo de pruebas del componente que pinta el modo del aporte): **US-21**, «Apartado en Juntia» y «Transferencia declarada» se pintan tal cual salen de `es.ts` (`modes.reserved`, `modes.transferred_declared`) y ningún texto de la fila, la hoja ni la ayuda presenta el dinero como verificado por un banco (las palabras prohibidas del glosario) **Hecho (2 dic 2026; T107):** US-21 en componentes (PR #87); falla al cambiar la etiqueta; `app` verde en el gate 44410173648; `evidence.md`, «Cobertura de dinero y privacidad».
  - Cumple: FR-012 (US-21).
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`).
  - Terminado cuando: pasa y falla si se cambia la etiqueta a propósito en local.

- [x] T016 [P] [US1] Tests de **componentes** en `src/features/{auth,expenses,home,couple}/*.test.tsx` (en los archivos existentes de cada pantalla): **US-13**, ni el registro, ni Anotar, ni Inicio, ni la invitación a la pareja exigen crear un presupuesto. Cada pantalla se renderiza **sin ningún presupuesto**; el flujo principal se completa (o su control principal está habilitado) y no aparece ningún aviso ni bloqueo que pida crearlo. **Sin E2E nueva**. US-11 no recibe prueba: la cubre la lista exacta de funciones de `supabase/tests/01_privileges` y la tabla de cobertura lo cita (T017) **Hecho (2 dic 2026; T107):** US-13 en registro, Anotar, Inicio e invitación (PR #87); cada caso falla al exigir presupuesto; `evidence.md`, «Cobertura de dinero y privacidad».
  - Cumple: FR-012 (US-13, US-11).
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`).
  - Terminado cuando: las cuatro pantallas tienen su caso y cada uno falla si se exige un presupuesto a propósito en local.

- [x] T017 [US1] Actualizar en `evidence.md` la **tabla de cobertura de dinero y privacidad** (FR-011, I5): las filas US-08, US-13 y US-21 con sus pruebas nuevas; US-11 con la cita de `01_privileges`; US-07 «no aplica»; ninguna prueba duplicada en otra capa. Pegar la tabla borrador del inventario heredado de T010 **Hecho (2 dic 2026; T107):** tabla de cobertura con US-01–US-23 y los siete puntos de §15.6.3, más el borrador de T010; `evidence.md`, «Cobertura de dinero y privacidad».
  - Cumple: FR-011; FR-002, FR-003 (borrador).
  - Quién: agente; la revisa el gestor. Depende de: T010, T012–T016.
  - Evidencia: revisión.
  - Terminado cuando: cada historia US-01 a US-23 y cada punto de §15.6.3 nombra sus pruebas.

### Grupo 1B — matriz de estados y accesibilidad (T018 y T021 `[P]`; T019 → T020 en serie)

- [x] T018 [P] [US4] Crear `specs/005-gate-mvp-1/states-matrix.md`: la matriz **estados × pantallas** de FR-041. Estados: sin movimientos, sin pareja, sin presupuesto, con presupuesto, sin metas, con metas, meta completada, retiro rechazado, exceso, datos extremos, error, carga, latencia, movimiento reducido, oscuro, muchos movimientos, textos largos y permisos denegados. En cada celda y para los dos temas: la prueba que lo cubre (archivo y caso), la captura, «no aplica: motivo», o «se añade en T019». Ninguna celda sin dueño **Hecho (2 dic 2026; T107):** `states-matrix.md` en el PR A (#87): 234 celdas, ninguna sin dueño.
  - Cumple: FR-041, FR-045.
  - Quién: agente. Depende de: T001.
  - Evidencia: revisión (más CI de las pruebas citadas).
  - Terminado cuando: no queda ninguna celda vacía.

- [x] T019 [US4] Añadir a `tests/a11y/route-registry.ts` los estados que la matriz marca «se añade»: **nivel ligero** (cada estado una vez, 390 px, los dos temas en el mismo contexto) mientras `a11y-session` quede por debajo de **560 s estimados** (~4–5 s por estado nuevo, research R2); los que no quepan, **solo `@sweep`**. Actualizar `tests/a11y/route-registry.test.ts` si lo exige. Sin archivo `*.a11y.ts` nuevo (si hiciera falta uno, entra en el mapa de `a11y-select` en este PR, [contracts/ci.md](contracts/ci.md)) **Hecho (2 dic 2026; T107):** ocho estados de nivel ligero (PR #87); `a11y-session` 282 s en el gate 44410173648; la matriz los enlaza.
  - Cumple: FR-041; FR-095; regla 5.
  - Quién: agente, con el lock de `juntia-dev` para iterar. Depende de: T018.
  - Evidencia: CI (job `a11y-session`, +40–80 s estimados).
  - Terminado cuando: los estados nuevos pasan en `juntia-dev` con `-g`; la matriz enlaza cada uno.

- [x] T020 [US4] Casos **`@sweep`** nuevos en `tests/a11y/routes.a11y.ts`: **Hecho (2 dic 2026; T107):** casos `@sweep` (a)–(d) en el PR A (#87); (a) en verde tras el PR B (#90); barrido 46200960499 en verde; `evidence.md`, «Hallazgos del PR A para el PR B».
  - (a) **texto al 200 %** en hojas, diálogos, acceso A1–A6 e invitación (FR-042);
  - (b) **raíz al 200 % a 1440** en Inicio · Yo y en Metas: sin scroll horizontal. **Falla en `main` hasta el PR B** (interpretación I3);
  - (c) **Anotar con un monto escrito, de 390 a 1024 px y vuelta**: el monto sigue en el campo (research R8; Q11);
  - (d) **foco al disparador al llegar por URL** y cerrar con Escape (FR-046; lección 004-T084 punto 3).
  - Cumple: FR-040, FR-042, FR-046; Q11.
  - Quién: agente, con el lock de `juntia-dev`. Depende de: T019 (mismo dominio de iteración).
  - Evidencia: CI lanzado a mano (barrido, pasos 2 y 4).
  - Terminado cuando: (a), (c) y (d) pasan en local contra `juntia-dev` con `-g`; (b) falla con la medida de 1.447 px, que es lo esperado. La salida local no es evidencia.

- [x] T021 [P] [US2] En `tests/e2e/goals.e2e.ts`, el caso del gesto que usa `Input.dispatchTouchEvent` (CDP) se salta fuera de Chromium con `test.skip(browserName !== "chromium", …)` y un motivo que nombra la verificación que lo cubre: el gesto en el iPhone de los fundadores (FR-070). No se reescribe con otro mecanismo **Hecho (2 dic 2026; T107):** `skip` del gesto CDP fuera de Chromium (PR #87); en Chromium corre igual; `evidence.md`, «Paso 4 tras el #121» (omisión declarada).
  - Cumple: FR-020, FR-090; research R3.
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (sin coste: el gate es Chromium).
  - Terminado cuando: en Chromium el caso sigue corriendo igual.

### Grupo 1C — Playwright y arneses de laboratorio (T022 primero; T024–T028 `[P]` entre sí; T023 después de T031)

- [x] T022 `playwright.config.ts`: tres proyectos nuevos, **ninguno** en `test:e2e:smoke` ni en `test:a11y`: **Hecho (2 dic 2026; T107):** proyectos `e2e-webkit`, `evidence-webkit` y `evidence-firefox` (PR #87), fuera de smoke y de a11y; prueba de configuración en verde en el gate 44410173648.
  - `e2e-webkit`: `devices["Desktop Safari"]`, `testDir` de `e2e`, `reducedMotion: "reduce"`;
  - `evidence-webkit` y `evidence-firefox`: solo `tests/evidence/cls-frames.capture.ts`.
  - Una prueba nueva en `tests/playwright-projects.test.ts` (no en `tests/ci-command.test.ts`, que es de T037; F86-3) afirma que los comandos del gate siguen fijando sus proyectos de Chromium y que ningún proyecto nuevo entra en `test:e2e:smoke` ni en `test:a11y`.
  - Cumple: FR-020, FR-051, FR-093; research R3.
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`, la prueba de config).
  - Terminado cuando: `npm run verify` pasa y `test:e2e:smoke` no lista ningún proyecto nuevo.

- [x] T023 [US5] `tests/evidence/release-cls.capture.ts`: **CLS de 40 cargas en Chromium** (FR-050), generalizando el observador de `theme-cls.capture.ts` y `home-states.capture.ts`: **Hecho (2 dic 2026; T107):** arnés `release-cls` (PR #87); primera salida en el run 44349192421; `evidence.md`, «CLS en Chromium (FR-050)».
  - **una ruta por tramo**, elegida por variable de entorno (Inicio en Yo, Inicio en Nosotros, Actividad, Balance, Plan, Análisis, Metas);
  - **40 cargas en claro y 10 en oscuro**, alternando 390 y 1440;
  - CPU 6× y red lenta por CDP (R6);
  - CLS **sin redondear** por carga, con las fuentes de cada desplazamiento;
  - **el grabador del comparador corre a la vez** (control 7, concordancia con la API; [contracts/cls-comparator.md](contracts/cls-comparator.md) §5);
  - una línea JSON por carga en `test-results/evidence/release-cls.jsonl`, y las del grabador en `cls-frames.jsonl`.
  - Cumple: FR-050; SC-005; consolida 003-T054, 003-T068, 004-T040, 004-T054 (CLS de Metas) y 004-T079.
  - Quién: agente. Depende de: T022, T031.
  - Evidencia: laboratorio (tramos `cls-*` del job `release`).
  - Terminado cuando: corre en local con una ruta y pocas cargas y escribe sus dos `.jsonl`; la medición vale solo en `release`.

- [x] T024 [P] [US5] `tests/evidence/release-lcp.capture.ts`: **LCP de laboratorio** con `PerformanceObserver` (`largest-contentful-paint`) en Inicio y Actividad: a **390** con 4G emulado (150 ms de latencia, 1,6 Mbps de bajada, 750 kbps de subida) y CPU 4×; a **1440** sin emulación de red; **10 cargas** por ruta y ancho. Escribe **mediana y máximo** con el rótulo «laboratorio» y **nunca «p75»**; una mediana > 2,5 s se marca «hallazgo para los fundadores», no fallo **Hecho (2 dic 2026; T107):** arnés de LCP (PR #87); medianas y máximos, sin «p75», en 44349192421 y 46201658127; `evidence.md`, «LCP (FR-054)».
  - Cumple: FR-054; SC-012; Q5, opción c; research R7.
  - Quién: agente. Depende de: T022.
  - Evidencia: laboratorio (tramo `lab-interaction`).
  - Terminado cuando: corre en local y su salida no contiene la cadena «p75».

- [x] T025 [P] [US5] Ampliar `tests/evidence/inp.capture.ts`: **INP al abrir Anotar y al guardar**, en las tres variantes (**privado, compartido y con meta**), **10 interacciones por variante**, CPU 4×, a 390 y 1440, con el umbral < 200 ms escrito en la salida **Hecho (2 dic 2026; T107):** INP en tres variantes (PR #87); salidas en 44349192421 y 46201658127; `evidence.md`, «INP (FR-052)».
  - Cumple: FR-052; SC-006; consolida 003-T054 y 004-T067.
  - Quién: agente. Depende de: T022.
  - Evidencia: laboratorio (tramo `lab-interaction`, `--workers 1`).
  - Terminado cuando: las tres variantes corren en local.

- [x] T026 [P] [US5] `tests/evidence/release-goalstack.capture.ts`: **abanico de GoalStack con 6 metas** sembradas en el runner. A **1440**, hover y foco de cada carta del abanico; a **390**, deslizamiento de la pila por teclado y por puntero; CPU 4×. Mide los intervalos entre `requestAnimationFrame` durante cada animación y las tareas largas (`longtask`). Por animación escribe: el % de fotogramas en ≤ 18,2 ms, el fotograma más largo y si **pasa: ≥ 95 % en ≤ 18,2 ms y ninguno > 50 ms** (D3, opción a). Declara CPU, red y versión del navegador **Hecho (2 dic 2026; T107):** arnés de GoalStack (PR #87); 15 animaciones, una fila cada una, en 44349192421 y 46201658127; `evidence.md`, «GoalStack con 6 metas».
  - Cumple: FR-053; D3; consolida 004-T054.
  - Quién: agente. Depende de: T022.
  - Evidencia: laboratorio (tramo `lab-interaction`).
  - Terminado cuando: corre en local y su salida tiene una fila por animación.

- [x] T027 [P] [US4] `tests/evidence/release-long-lists.capture.ts`: siembra en el runner una cuenta con **600 movimientos en un mes, 120 aportes y 40 versiones de presupuesto**, y comprueba a 390 y 1440, en Actividad, el historial de aportes y el de presupuestos: «cargar más» no cambia el total; las cajas de las filas son disjuntas (nada se solapa); no hay scroll horizontal. Capturas PNG con los datos sembrados, que **revisan los fundadores** junto a las de T054 (N2, opción a). No duplica la integración de más de 500 filas del paginador (004, F64-4) **Hecho (2 dic 2026; T107):** arnés de listas largas (PR #87); 12 vistas sin solapes ni scroll en 44349192421 y 46201658127; `evidence.md`, «Listas largas».
  - Cumple: FR-043; research R7.
  - Quién: agente. Depende de: T022.
  - Evidencia: laboratorio (tramo `lab-interaction`) más capturas.
  - Terminado cuando: corre en local y deja sus capturas en `test-results/`.

- [x] T028 [P] [US4] `scripts/dev-target/seed-long-lists.mjs`: la misma cuenta de T027 en `juntia-dev`, **con el guardia de destino** (`scripts/dev-target/guard.mjs`), una cuenta propia, idempotente (si existe, no duplica). Prueba en `tests/dev-target-tools.test.ts`: con otro destino, se niega antes de escribir **Hecho (2 dic 2026; T107):** `seed-long-lists.mjs` con el guardia probado (PR #87; `app` verde en 44410173648); no se ejecutó contra `juntia-dev` (eso es T054).
  - Cumple: FR-043; decisión 18.
  - Quién: agente (escribe la herramienta; la ejecuta el gestor en T054). Depende de: T001.
  - Evidencia: CI (job `app`, la prueba del guardia).
  - Terminado cuando: la prueba pasa y la herramienta no se ejecuta en este PR contra `juntia-dev` sin el lock.

### Grupo 1D — comparador de CLS por fotogramas (T029 y T031 `[P]`; T030 tras T029; T032–T034 tras T030 y T031)

El contrato completo es [contracts/cls-comparator.md](contracts/cls-comparator.md); estas tareas no lo reinterpretan.

- [x] T029 [P] [US5] Test **primero y en rojo** en `tests/cls-frames.test.ts` (proyecto `components`, interpretación I2), con fotogramas sintéticos en el formato de §3.4: **Hecho (2 dic 2026; T107):** pruebas del comparador escritas primero (PR #87); en verde en `app` del gate 44410173648.
  - un bloque normal que se mueve **1 px** entre dos fotogramas se detecta (§4);
  - uno que **aparece o desaparece** no cuenta;
  - uno que **solo cambia de tamaño** con la esquina superior izquierda fija no cuenta, y los bloques que empuja sí;
  - el **desplazamiento por scroll** de un bloque normal no cuenta, porque su coordenada es la del documento;
  - un bloque **`fixed`** se compara en coordenadas del viewport;
  - un bloque **`sticky`** solo se compara entre fotogramas con el mismo scroll (documento y contenedores);
  - solo cuentan los pares entre el **primer fotograma con esqueleto** y el **primer fotograma final**, ambos incluidos;
  - el resultado por carga tiene la forma de §4 y el resultado por ruta y motor es «CLS = 0 por fotogramas» si y solo si ninguna carga tiene desplazamientos.
  - Cumple: FR-051; F85-5.
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`).
  - Terminado cuando: los casos fallan sin `compare.mjs`.

- [x] T030 [US5] `scripts/cls-frames/compare.mjs`: el comparador **puro y sin E/S** de §4. Entrada: la salida del grabador de una carga; salida: el resultado por carga, con la ruta del nodo como `etiqueta.clase` de sus antepasados, sin texto. Una función de resumen por ruta y motor **Hecho (2 dic 2026; T107):** comparador puro (PR #87); T029 en verde en el gate 44410173648.
  - Cumple: FR-051.
  - Quién: agente. Depende de: T029.
  - Evidencia: CI (T029 en verde).
  - Terminado cuando: T029 pasa.

- [x] T031 [P] [US5] `scripts/cls-frames/recorder.js`: el grabador de §3, **un script autónomo sin imports** (para que sirva como `addInitScript` y como «Inspector Bootstrap Script» de Safari, R11): **Hecho (2 dic 2026; T107):** grabador autónomo (PR #87); llena `window.__clsFrames` en los tres motores (run 44349192421); `evidence.md`, «Comparador por fotogramas».
  - en cada `requestAnimationFrame` desde el primer fotograma;
  - identidad por nodo con un `WeakMap` (§3.1); `HTMLElement` visibles en el viewport con caja no vacía, hasta 12 niveles bajo `body`; excluye `script`, `style`, `display: contents`, SVG y los `aria-hidden` dentro de un esqueleto;
  - **posición de layout por la suma de `offsetLeft` y `offsetTop` por la cadena de `offsetParent`, más `clientLeft` y `clientTop` de cada antepasado** (§3.2; F85-11). No escribe nada en la página;
  - clase **normal, fixed o sticky** (§3.3), calculada una vez por nodo y recalculada si cambia su `position`; para `fixed` dentro de un antepasado transformado, la suma sigue hasta ese antepasado;
  - fotograma `{ t, scroll: [documento, contenedores…], skeleton, boxes: [[id, clase, x, y, w, h], …] }` en px CSS enteros (§3.4);
  - `skeleton = true` mientras exista un elemento con el atributo del esqueleto: `data-skeleton` de `src/components/ui/skeleton.tsx`, confirmado al leer los `loading.tsx` (§3.5); primer fotograma final = sin esqueleto, con el `main` de la ruta y dos fotogramas seguidos sin cambios de caja;
  - **sin texto**: ni `textContent`, ni valores, ni atributos salvo la marca del esqueleto (§3.6);
  - salida en `window.__clsFrames`, un objeto por carga (§3.7).
  - Cumple: FR-051, FR-071 (el mismo grabador en el iPhone); F85-5, F85-11.
  - Quién: agente. Depende de: T001.
  - Evidencia: laboratorio (controles de T033).
  - Terminado cuando: corre pegado en la consola de un navegador sin errores y llena `window.__clsFrames`.

- [x] T032 [US5] `tests/evidence/cls-frames.capture.ts`: el arnés del comparador, en los proyectos `evidence` (Chromium), `evidence-webkit` y `evidence-firefox`: **Hecho (2 dic 2026; T107):** arnés del comparador (PR #87); rutas por motor en 44349192421; `evidence.md`, «Comparador por fotogramas».
  - **rutas con sesión** de FR-050 con el dataset sembrado en el runner; el esqueleto se fuerza **reteniendo la lectura en el servidor 1,5 s** con `lock table … in access exclusive mode` desde una sesión de `psql`, como `home-states.capture.ts` (R5). **Cada ruta nombra su tabla**, fijada leyendo qué vista consulta cada `page.tsx` (orientativo: Inicio y Actividad, `transactions`; Balance, liquidaciones; Plan y Análisis, `budget_versions`; Metas, `goal_ledger_entries`);
  - **rutas sin sesión**: entrar (A1), crear cuenta (A2) y recuperar (A4), sin retención;
  - fuera de Chromium, **10 cargas en claro y 5 en oscuro** por ruta y motor, alternando 390 y 1440, sin emulación de CPU ni de red (§6);
  - `--workers 1`; selección del tramo por variable (`webkit-cls-2`: A1, A2, A4, Inicio en Yo y en Nosotros; `-3`: Actividad, Balance, Plan, Análisis y Metas; igual en Firefox);
  - `test-results/evidence/cls-frames.jsonl`, una línea por carga; vídeo de Playwright **solo** de las cargas con desplazamiento, que no entra al repositorio (§7).
  - Cumple: FR-051; SC-005; research R5.
  - Quién: agente. Depende de: T022, T030, T031.
  - Evidencia: laboratorio (tramos `webkit-cls-*` y `firefox-cls-*`).
  - Terminado cuando: corre en local en Chromium con una ruta y pocas cargas. **WebKit en Windows no es evidencia** (el port de Playwright se cae; research R3).

- [x] T033 [US5] Los **controles 1 a 6** del contrato §5 en el arnés, cada uno con su propio `addInitScript`, **solo en el arnés y nunca en la app**, con 10 cargas por control y motor, más el **resumen de fiabilidad por motor**: **Hecho (2 dic 2026; T107):** controles 1–6 con su resumen por motor (PR #87); fiable en los tres motores (44349192421 y 44355668184); `evidence.md`, «Comparador por fotogramas».
  - **1 · positivo:** 300 ms después del primer fotograma con esqueleto, inserta un bloque de 40 px encima de `main` → desplazamiento de `main` y de lo de debajo con `dy` de 40 ± 1, **10 de 10**;
  - **2 · resolución:** mueve `main` 1 px con `margin-top` → detectado **10 de 10**; y otras 10 cargas con 0,5 px, en las que **solo se registra** cuántas veces se vio;
  - **3 · ruta quieta:** A1 sin esqueleto ni cambios → cero, 10 de 10;
  - **4 · animación con transformación:** `translateY(24px)` → `0` en 300 ms, una vez con Web Animations y otra con estilo en línea cambiado por fotograma → cero, 10 de 10; **en Chromium, la API da CLS = 0 en las mismas cargas**;
  - **5 · transición CSS en curso (F85-11):** bloque con `transition: transform 400ms` al que se cambia `transform: translateY(32px)` justo después del primer fotograma con esqueleto → cero, 10 de 10, y **la posición medida del bloque no cambia en ningún fotograma de la transición**;
  - **6 · scroll con sticky y fixed:** cabecera `sticky`, un bloque `fixed` y otro `fixed` dentro de un antepasado transformado; tras la carga, scroll de 200 px en 10 pasos → cero, 10 de 10;
  - **7 · concordancia** (se mide en T023): una carga tiene desplazamientos por fotogramas **si y solo si** la API da CLS > 0, salvo los avisos de más por resolución, listados aparte con su vídeo; dos o más discrepancias sin explicar → no fiable en Chromium.
  - El resumen escribe, por motor: cada control con «x de 10», y «fiable» solo si cumple las siete condiciones. **Se calibra motor a motor** (F85-11).
  - Cumple: FR-051; F85-5, F85-11; contrato §5.
  - Quién: agente. Depende de: T032.
  - Evidencia: laboratorio (tramos `cls-controls-chromium`, `webkit-cls-1` y `firefox-cls-1`).
  - Terminado cuando: los seis controles corren en local en Chromium y el resumen sale; la calibración vale solo en `release` (T045).

- [x] T034 [US5] **Sin texto, sobre una salida real** (contrato §3.6): guardar como fixture una salida del grabador de una carga con el dataset de prueba (en `tests/fixtures/cls-frames/`) y añadir a `tests/cls-frames.test.ts` la afirmación de que **ningún valor tiene letras**, salvo los nombres de las claves y de las clases de bloque **Hecho (2 dic 2026; T107):** fixture real y prueba «sin texto» (PR #87); en verde en `app` del gate 44410173648.
  - Cumple: FR-051, FR-071; research R11 («nada personal sale del teléfono»).
  - Quién: agente. Depende de: T031, T032.
  - Evidencia: CI (job `app`).
  - Terminado cuando: la prueba pasa sobre la fixture real y falla si se le inyecta un texto.

### Grupo 1E — CI: guardia de entradas, job `release` y documentación (T035 → T036 → T037; T038 `[P]`)

El contrato completo es [contracts/ci.md](contracts/ci.md).

- [x] T035 Test **primero y en rojo** en `tests/ci-workflow.test.ts` (F85-4, F85-9). **No se conforma con buscar textos en el YAML**: **Hecho (2 dic 2026; T107):** `ci-workflow.test.ts` con evaluador y `needs`, roja contra `main` (30 casos) (PR #87); en verde en el gate 44410173648.
  - **evaluador mínimo** de las expresiones `if` que usa el workflow: `&&`, `||`, `!`, `==`, `inputs.*`, `github.event_name` y `github.event.pull_request.draft`. **Una expresión que no conoce hace fallar la prueba**, no se adivina;
  - **simulación de `needs`** con las reglas de GitHub: un job cuyo `if` es falso se omite; un `if` sin función de estado añade `success()`, así que el job se omite si una dependencia no terminó bien; un paso que falla hace fallar su job (el paso de validación de `inputs-guard` se simula con su condición);
  - **casos**: las **16 combinaciones** de `release_lab`, `capture_evidence`, `a11y_sweep` y `measure_workers` en `workflow_dispatch`, más `pull_request` en borrador y no en borrador. El resultado es **exactamente** la tabla de «Entradas a mano» del contrato;
  - en un PR **no borrador**: `inputs-guard` termina bien y `app`, `db`, `e2e` y `a11y-session` **se ejecutan** (no basta con que no fallen);
  - con una **combinación inválida** (`release_lab` con otra entrada): el guardia falla y **nada más corre**;
  - `release` **nunca** corre en `pull_request`;
  - las afirmaciones que el archivo ya tiene se conservan.
  - Cumple: FR-092, FR-093, FR-095; F85-4, F85-9.
  - Quién: agente. Depende de: T001.
  - Evidencia: CI (job `app`).
  - Terminado cuando: los casos nuevos fallan contra el `ci.yml` de `main`.

- [x] T036 `.github/workflows/ci.yml`: **Hecho (2 dic 2026; T107):** `inputs-guard` y el job `release` (PR #87); T035 en verde; ejercido en el run 44349192421.
  - **entradas nuevas** de `workflow_dispatch`: `release_lab` (booleano) y `release_legs` (texto; vacío = todos; nombres o prefijos separados por comas);
  - **job `inputs-guard`** con la condición `github.event_name == 'workflow_dispatch' || (github.event_name == 'pull_request' && github.event.pull_request.draft == false)`; su paso de validación lleva `if: github.event_name == 'workflow_dispatch'` y falla con `::error` («`release_lab` no se combina con otras entradas»); en `pull_request` termina bien sin validar;
  - **`app`, `db`, `e2e`, `a11y-session` y `evidence`** ganan `needs: inputs-guard` y `&& !inputs.release_lab`;
  - **job `release`**: `needs: inputs-guard`; `if: github.event_name == 'workflow_dispatch' && inputs.release_lab && !inputs.capture_evidence && !inputs.a11y_sweep && !inputs.measure_workers`; `ubuntu-24.04`; `timeout-minutes: 20`; `fail-fast: false`; matriz de los **17 tramos** (`cls-inicio-yo`, `cls-inicio-nosotros`, `cls-actividad`, `cls-balance`, `cls-plan`, `cls-analisis`, `cls-metas`, `cls-controls-chromium`, `lab-interaction`, `webkit-e2e-1`, `webkit-e2e-2`, `webkit-cls-1`…`-3`, `firefox-cls-1`…`-3`);
  - **cada tramo**: reloj del job; Supabase con Auth y Mailpit; caché de `.next/cache` con la clave del job `e2e`; `npm ci` y build; el navegador del tramo con el patrón de Chromium (tope propio, un reintento, matar el `apt-get` colgado); Arial y Georgia como en `evidence`; el comando del tramo; artefacto `release-<tramo>` con `test-results/` y los `.jsonl`; resumen con tiempos;
  - **`webkit-e2e-N`**: `--project e2e-webkit --shard=N/2`, primero sin `@serial` y después `@serial` con un worker, como el gate;
  - **`lab-interaction`**: T024, T025, T026 y T027 con `--workers 1`;
  - **`release_legs`**: un tramo no pedido termina en segundos con «no pedido» en el resumen, nunca como aprobado;
  - **sin cambios** en los selectores (`tests/evidence/**` ya es neutro para `a11y-select`; `scripts/cls-frames/` y `scripts/account-deletion/` caen en la regla de `scripts/`) ni disparadores `schedule` o `push`.
  - Cumple: FR-020, FR-050–FR-054, FR-092, FR-093; F85-4, F85-7, F85-9.
  - Quién: agente. Depende de: T035.
  - Evidencia: CI (T035 en verde en el gate; el job se ejerce en T045).
  - Terminado cuando: T035 pasa y `actionlint` (o la validación que use el repositorio) no da errores.

- [x] T037 `scripts/ci.mjs`: `jobBudget` devuelve **600 s sin bloquear** para `release` (avisa si un tramo pasa de 600 s; el tope duro es `timeout-minutes`). Prueba en `tests/ci-command.test.ts`; los presupuestos de los demás jobs no cambian **Hecho (2 dic 2026; T107):** `jobBudget` de `release`, 600 s sin bloquear (PR #87); prueba en `ci-command.test.ts`, en verde en el gate 44410173648.
  - Cumple: FR-095; contrato, «Presupuesto».
  - Quién: agente. Depende de: T036.
  - Evidencia: CI (job `app`).
  - Terminado cuando: la prueba nueva pasa y las existentes siguen igual.

- [x] T038 [P] `docs/TESTING.md` §3 y §9: el job `release` (solo a mano, nunca en un PR, no es del gate), sus entradas `release_lab` y `release_legs`, la exclusión mutua con las demás entradas, sus 17 tramos, su tope de 20 min y el aviso a 600 s. **No toca el texto del «Nivel 2»**, que enmienda 004-T085 (fila 17 de la spec) **Hecho (2 dic 2026; T107):** `docs/TESTING.md` §3 y §9 describen `release`, sus entradas y sus tramos, sin presentarlo como nivel 2 (PR #87).
  - Cumple: FR-093; plan, «Conflictos entre documentos superiores».
  - Quién: agente. Depende de: T001.
  - Evidencia: revisión.
  - Terminado cuando: la sección no presenta `release` como nivel 2.

### Grupo 1F — borrado manual de cuenta en fases (el caso 1 de T039 primero y pronto, para T042; el resto de T039, T040 y T041 después)

El contrato completo es [contracts/account-deletion.md](contracts/account-deletion.md) (D2, opción a). **Nada de este grupo se ejecuta contra producción.**

- [x] T039 [US6] Test de **integración primero y en rojo** en `tests/integration/account-deletion.test.ts`, con **los once casos** del contrato §6 (interpretación I1). `run.mjs` recibe por inyección un **cliente de Auth del runner que se puede hacer fallar** y un **reloj**: **Hecho (2 dic 2026; T107):** los once casos del contrato, más los de F87 (PR #87); en verde en `juntia-dev` y en `db` del gate 44410173648.
  1. **Ciclo real (F85-1):** pareja sembrada con el dataset dorado de P0-1 a P0-3, con un gasto con meta cuya solicitud fue aprobada (`confirmation_id` y `usage_entry_id` apuntándose de verdad), un `void` de aporte y un gasto movido a la pareja; más una tercera persona sin pareja. Se borra la pareja: no queda nada de las dos; la tercera, intacta recuento a recuento; los triggers suspendidos vuelven a estar activos (un `delete` directo sobre `audit_events` vuelve a fallar); las invariantes pasan;
  2. **persona sola:** se borra la tercera; la pareja, resembrada, intacta;
  3. **fallo dentro de la fase 1** después de los `delete`: todo como antes (recuentos, `confirmation_id`, triggers activos) y estado en `locked`;
  4. **fallo de Auth en el primer usuario (F85-2):** estado `data_deleted` sin usuarios borrados; las dos cuentas bloqueadas y sin datos; `--resume` termina en `verified`;
  5. **fallo de Auth en el segundo:** estado `data_deleted` con el primero borrado; `--resume` borra solo el segundo y termina en `verified`;
  6. **manifiesto incompleto (F85-3):** falta la segunda aprobación; falta la segunda exportación; las dos aprobaciones son de la misma persona; los UUID no son los miembros del grupo; una sola persona con pareja activa → se detiene antes de la fase 0 sin escribir;
  7. **cierre:** una fila fuera del alcance que apunta a una de dentro detiene el script antes de la fase 0, nombrándola por tabla e id;
  8. **sin confirmaciones propias (F85-12):** aprobaciones y exportaciones coherentes pero sin `confirmations[]`, con una sola, con las dos del mismo canal, o con una que repite otro `request_id` u otro alcance → rechazo antes de la fase 0;
  9. **bloqueo parcial (F85-10):** falla el bloqueo de la segunda persona; el estado registra a la primera `applied` y a la segunda `pending`; `--abort` levanta solo la primera y termina en `aborted` sin datos borrados; en otra corrida igual, `--resume` bloquea a la segunda y sigue;
  10. **interrupción larga (F85-10):** con el reloj inyectado, parado en `locked` y reanudado con menos de 7 días de bloqueo (renueva 720 h) y con el bloqueo caducado (lo vuelve a poner y cierra sesiones antes de la fase 1, comprobando que no hay datos nuevos); los dos terminan en `verified`;
  11. **`--abort` tardío:** desde `data_deleted` se rechaza y el estado no cambia.
  - Cumple: FR-067; D2; F85-1, F85-2, F85-3, F85-10, F85-12.
  - Quién: agente, con el lock de `juntia-dev` para iterar. Depende de: T001.
  - Evidencia: CI (job `db`, +8–18 s). Si `db` se acerca a 600 s, la prueba pasa al tramo `lab-interaction` (contrato §6).
  - **El caso 1 se escribe y se corre primero, pronto, contra `juntia-dev`**, con el PR A en borrador (D1), para que T042 comunique su resultado antes de redactar 004-T085 (N1, opción a).
  - Terminado cuando: los once casos fallan sin el procedimiento.

- [x] T040 [US6] `scripts/account-deletion/delete-account.sql`: la fase 1 del contrato §4, en **una transacción** (`psql -1`, `ON_ERROR_STOP`) como dueño de las tablas: **Hecho (2 dic 2026; T107):** fase 1 en una transacción (PR #87); casos 1–3 de T039 en verde en el gate 44410173648.
  1. recuento previo por tabla;
  2. suspende **por nombre** `audit_events_append_only`, `budget_versions_append_only`, `goal_ledger_append_only`, `goal_allocations_append_only` y `settlements_guard` (no los `*_no_truncate`; no usa `truncate`), más `allocations_check_sum` **solo si** T039 demuestra que rechaza el borrado completo (T042);
  3. `update goal_ledger_entries set confirmation_id = null` en las metas del alcance (rompe el ciclo, F85-1; el otro lado no admite `NULL` en una solicitud aprobada);
  4. borra en orden: `goal_usage_confirmations`; `goal_usage_allocations`; ledger (`void` primero, el resto después); metas; versiones y presupuestos; asignaciones y movimientos; liquidaciones; invitaciones, miembros y grupo; idempotencia; auditoría; categorías propias; perfiles; filas de `signup_allowlist`;
  5. reactiva los triggers con `enable trigger`;
  6. `set constraints all immediate`;
  7. comprueba que no queda ninguna fila que nombre a los UUID;
  8. `supabase/restore/check-invariants.sql` sobre lo que queda.
  - Cumple: FR-067; D2; F85-1.
  - Quién: agente. Depende de: T039.
  - Evidencia: CI (T039).
  - Terminado cuando: los casos 1–3 de T039 pasan.

- [x] T041 [US6] `scripts/account-deletion/run.mjs`: el orquestador en fases (programa de Node, no `bash`, para poder inyectar el cliente de Auth y el reloj): **Hecho (2 dic 2026; T107):** orquestador por fases (PR #87); los once casos en verde en el gate 44410173648; ensayado en V15 (T053).
  - **manifiesto** `deletion-<id>.json` fuera del repositorio, validado entero antes de tocar nada (§3): `request_id`, `target` (coincide con el guardia de `juntia-dev` o con el proyecto enlazado), `users` (existen en `auth.users` y `profiles`), `group_id` (con dos UUID, exactamente los dos miembros activos; con uno, sin pareja activa), `approvals[]`, `exports[]`, **`confirmations[]`** (canales distintos, `request_id`, alcance y huella de la aprobación iguales a los del manifiesto, F85-12) y `backup` (en producción, la copia del día; en `juntia-dev`, `null`). Un campo que falta → se detiene sin escribir;
  - **cierre del alcance**: si una fila de fuera apunta a una de dentro, se detiene y la nombra por tabla e id, sin datos;
  - **estado** `deletion-<id>.state.json`, escrito de forma atómica (temporal y renombrado) **después de cada paso que cambia algo fuera del archivo**: cada bloqueo, cada cierre de sesiones, cada renovación, el `commit` de la fase 1 y cada borrado de Auth (F85-10). Fases `planned → locked → data_deleted → auth_deleted → verified` (y `aborted`);
  - **fase 0**: por persona y en orden, bloqueo en Auth con `ban_duration` de **720 h** y estado; cierre de sesiones y estado; registro `{ uuid, ban, banned_until, sessions_revoked, ban_checked_at }`; espera de la vida de los tokens de acceso (valor copiado del panel al manifiesto), salvo que el estado muestre que ya pasó;
  - **renovación** al empezar cada fase y cada `--resume`: con menos de 7 días, renueva 720 h; caducado, vuelve a bloquear y a cerrar sesiones antes de seguir y, si es antes de la fase 1, comprueba que no hay datos nuevos (recuentos iguales a los del manifiesto) o se detiene;
  - **fase 1**: ejecuta T040; **fase 2**: por UUID, borra si existe y da por borrado si no existe, con estado tras cada usuario; **fase 3**: la API no lo encuentra, ninguna tabla lo nombra, no está en `signup_allowlist` y, con pareja, el grupo no existe;
  - **`--resume <id>`** idempotente desde el primer paso no terminado; **`--abort <id>`** solo desde `planned` o `locked`, idempotente, levanta los bloqueos registrados (`ban_duration: "none"`) persona a persona y termina en `aborted`; desde `data_deleted` se rechaza;
  - **salida para la evidencia**: el `request_id`, los ocho primeros caracteres de la SHA-256 de cada UUID, las fechas de las aprobaciones y exportaciones, la secuencia de estados y los recuentos por tabla antes y después. **Nunca** correos, nombres, importes ni textos de aprobaciones.
  - Cumple: FR-067; D2; F85-2, F85-3, F85-10, F85-12.
  - Quién: agente. Depende de: T039, T040.
  - Evidencia: CI (T039).
  - Terminado cuando: los once casos de T039 pasan en `juntia-dev` y en el gate.

- [x] T042 [US6] **Resultado del caso 1 de T039 (N1, decidido: opción a con b de respaldo)**: el agente comunica al gestor si `allocations_check_sum` rechaza un borrado completo en el que el gasto también desaparece. **Si lo rechaza**, se añade **por nombre** a la lista de triggers suspendidos de T040. El gestor escribe la lista resultante (con o sin ese trigger) en la fila 19 de 004-T085 (T003). **Si 004-T085 ya se mergeó** sin ella, un PR documental corto añade el nombre a la nota de ADR-007 y ADR-013 **antes de marcar listo el PR A** (T050); el PR A no edita la nota **Hecho (2 dic 2026; T107):** N1: `allocations_check_sum` no se suspende; comunicado en el PR #87 y registrado en la fila 19 de 004-T085 (PR #89).
  - Cumple: FR-067; contrato §1 («Triggers de restricción diferidos»).
  - Quién: agente (resultado y T040); gestor (la nota en 004-T085 o el PR documental de respaldo). Depende de: el caso 1 de T039.
  - Evidencia: CI (T039).
  - Terminado cuando: el resultado (hace falta o no) está escrito en la descripción del PR A y comunicado al gestor **antes** de redactar 004-T085.

### Grupo 1G — evidencia, punto de control y salida del PR A (en serie)

- [x] T043 `evidence.md`, sección «PR A»: qué añade el PR, los comandos locales y su resultado (no son evidencia, regla 2), y la preparación del punto de control (qué tramo corre qué) **Hecho (2 dic 2026; T107):** sección «PR A» de `evidence.md`: qué añade, comandos locales y preparación del punto de control.
  - Cumple: regla 7.
  - Quién: agente. Depende de: T012–T042.
  - Evidencia: revisión.
  - Terminado cuando: la sección existe.

- [x] T044 `npm run verify` y, cuando el gestor lo pida, `npm run e2e:dev` **completo una vez**, justo antes del push final; PR en **borrador** sobre `main` con la descripción de `AGENTS.md` 15 (objetivo, archivos, decisiones, comandos y resultados, riesgos, pendientes) y revisión con el PR en borrador **Hecho (2 dic 2026; T107):** `verify` y `e2e:dev` completo (39/39); revisión en borrador F87-1–F87-11 (PR #87); `evidence.md`, «Comandos locales».
  - Cumple: reglas 2 y 3.
  - Quién: agente. Depende de: T043.
  - Evidencia: revisión (salidas en el PR).
  - Terminado cuando: la revisión da el visto bueno, en un solo push por ronda.

- [x] T045 **Humana (gestor)**: **punto de control del PR A**: un run completo de `release` (`gh workflow run ci.yml --ref <rama del PR A> -f release_lab=true`, sola) sobre el último commit del PR, antes de marcarlo listo. Mide la duración real de cada tramo, **calibra el comparador motor a motor** (§5 del contrato) y deja la primera salida de cada arnés **Hecho (2 dic 2026; T107):** punto de control, run 44349192421 sobre `4ddd9e9`; los 17 tramos terminaron; `evidence.md`, «Duración por tramo».
  - Cumple: FR-020 (primera vez en WebKit), FR-050–FR-054; plan, «Punto de control».
  - Quién: gestor. Depende de: T044.
  - Evidencia: CI + laboratorio (número de run; artefactos `release-<tramo>`).
  - Terminado cuando: los 17 tramos terminaron. **Un arnés que registra un fallo de producto no es un fallo del PR**: es un hallazgo para el PR B (T055).

- [x] T046 **Condicional**: si un tramo midió **más de 600 s**, partirlo en dos en el mismo PR (por ejemplo, `webkit-cls-3` en `-3a` y `-3b`), sin quitar cargas, y actualizar la matriz de T036 y la tabla de T035. Los tramos nuevos se miden en el paso 2 (T052, I6) **Hecho (2 dic 2026; T107):** los tramos de más de 600 s, partidos sin quitar cargas, de 17 a 25 (PR #87); `evidence.md`, «Lectura del punto de control».
  - Cumple: regla 5; F85-7.
  - Quién: agente. Depende de: T045.
  - Evidencia: CI (T035 en el gate).
  - Terminado cuando: ningún tramo tiene más trabajo que el que cabía en ~600 s según su medida.

- [ ] T047 **Condicional**: si el comparador **no cumple** las siete condiciones en un motor (porque `offsetTop` no es coherente con su layout en los controles 4 a 6), probar en ese motor la **alternativa documentada** del contrato §3.2: pausar las animaciones con `document.getAnimations()` durante la medida, leer `getBoundingClientRect()` sin transformaciones y fraccionario, y reanudarlas. Su elección por motor se registra en la evidencia **Sin activar (2 dic 2026; T107):** el comparador es fiable en los tres motores; lo de Firefox no era el caso de `offsetTop` (decisión del gestor, 18 nov 2026; «Lectura del punto de control»). La casilla queda sin marcar: no es una tarea hecha.
  - Cumple: FR-051; contrato §3.2 y §5.
  - Quién: agente; el gestor relanza **solo los tramos de ese motor** con `release_legs`. Depende de: T045.
  - Evidencia: laboratorio.
  - Terminado cuando: el motor cumple las siete condiciones con la alternativa, o queda escrito que tampoco.

- [ ] T048 **Humana (fundadores), condicional**: si el comparador **tampoco** es fiable con la alternativa en algún motor, la decisión **vuelve a los fundadores** con la opción (c) de Q7 («solo WebKit», que exige enmendar la 19.4) o la que corresponda al motor que falle. **Nada se marca como medido** en ese motor. El resto del PR A sigue **Sin activar (2 dic 2026; T107):** no hizo falta la alternativa de T047; ningún motor quedó no fiable. La casilla queda sin marcar: no es una tarea hecha.
  - Cumple: FR-051; Q7.
  - Quién: los dos; el gestor presenta las salidas. Depende de: T047.
  - Evidencia: revisión (la decisión escrita).
  - Terminado cuando: hay decisión escrita; si exige enmienda, va a un PR documental, no a este.

- [x] T049 `evidence.md`: resultados del punto de control: duración por tramo, calibración por motor y control («x de 10»), el método que usó cada motor (§3.2), la concordancia del control 7 con los avisos de más listados, y la primera salida de cada arnés (CLS, LCP, INP, GoalStack, listas largas) rotulada «laboratorio» **Hecho (2 dic 2026; T107):** resultados del punto de control por tramo, con la calibración y el control 7 (44349192421 y 44355668184); `evidence.md`, «Laboratorio por arnés».
  - Cumple: FR-050–FR-054 (primera salida); contrato §7.
  - Quién: agente, con el run que da el gestor. Depende de: T045–T048.
  - Evidencia: laboratorio.
  - Terminado cuando: cada tramo tiene su fila con el número de run.

- [x] T050 **Humana (gestor)**: con **T002 y T003 cerrados** (FR-001; D1), marcar el PR A como listo (la única pasada del gate) y comprobar en el último commit: los cuatro jobs en verde; `a11y-session` **< 600 s**; `db` lejos de 600 s (si se acerca, la prueba de T039 pasa a `lab-interaction` antes del merge); `ci-workflow` y el comparador en verde; `states-matrix.md` sin celdas sin dueño. Pedir el merge a la dueña **Hecho (2 dic 2026; T107):** PR A (#87) en `main` (`d5c6cad`, 18 nov 2026; decisión 25.2); gate 44410173648 en verde, `a11y-session` 282 s y `db` 326 s.
  - Cumple: FR-001, FR-095; criterios de salida del PR A.
  - Quién: gestor; merge, la dueña. Depende de: T002, T003, T042 (y su PR documental de respaldo, si hizo falta), T049. *(Histórico: el PR A se mergeó el 18 nov 2026, decisión 25.2. La dependencia de T002 no rige desde el 1 dic 2026; 004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24.)*
  - Evidencia: CI (run del gate).
  - Terminado cuando: el PR A está en `main`.

**Checkpoint**: PR A mergeado; el comparador es fiable en cada motor o su decisión está en manos de los fundadores (T048).

---

## Phase 2: Barrido y laboratorio sobre `main` con el PR A (paso 2)

**Purpose**: los hallazgos que alimentan el PR B. Los runs, en serie (regla 4).

- [x] T051 [US4] **Humana (gestor)**: **barrido `@sweep`** sobre `main` (`gh workflow run ci.yml --ref main -f a11y_sweep=true`). Medir su duración. El caso de la raíz al 200 % a 1440 falla, como se espera (I3) **Hecho por equivalencia (2 dic 2026; T107; decisión del gestor):** no hubo barrido sobre `main` justo después del PR A. Lo sustituyen barridos posteriores sobre commits que incluyen el PR A (#87, `d5c6cad`): el 46043800498, sobre `main` `64d2cb9` (27 nov 2026, paso 4b), que terminó en fallo y quedó superado; y el 46200960499, en verde sobre `d99a71e` y acreditado para el candidato `2a99a3e` por la excepción del #121 (checklist §1).
  - Cumple: FR-040, FR-042, FR-046 (primera pasada).
  - Quién: gestor. Depende de: T050.
  - Evidencia: CI (run a mano).
  - Terminado cuando: el run terminó y sus fallos están en la lista de hallazgos. Si el barrido mide **más de 600 s**, se activa T066.

- [x] T052 **Humana (gestor)**: **`release` sobre `main`**, solo si el commit mergeado no es el del punto de control, y **solo con los tramos que cambiaron** después (`release_legs`, I6) **Hecho por equivalencia (2 dic 2026; T107; decisión del gestor):** no hubo `release` sobre `main` justo después del PR A, aunque el commit mergeado (`42e2575`) no era el del punto de control (`4ddd9e9`). Lo cubre el paso 4c completo de T073: el run 46201658127, sobre `d99a71e`, que incluye el PR A, reutilizado para `2a99a3e` por la excepción del #121 (checklist §1).
  - Cumple: FR-050–FR-054; plan, paso 2.
  - Quién: gestor. Depende de: T050, T051 (en serie).
  - Evidencia: CI + laboratorio.
  - Terminado cuando: se lanzó y terminó, o consta por qué no hacía falta.

- [x] T053 [US6] **Humana (gestor)**: **V15 · ensayo del borrado en `juntia-dev`** (contrato §7), con el guardia de destino, un solo agente y la clave de administración de `juntia-dev`. Siembra con `db:dev:reset` una pareja (con una solicitud aprobada) y una persona sola, escribe los dos manifiestos con aprobaciones, exportaciones y confirmaciones de prueba, y ejecuta **tres corridas**:
  - los dos casos completos, hasta `verified`;
  - un manifiesto con huellas válidas **sin confirmaciones**, que tiene que ser rechazado (F85-12);
  - un `--abort` desde `locked`, que deja las cuentas desbloqueadas.
  - Cumple: FR-067; SC-008 (procedimiento); D2.
  - Quién: gestor. Depende de: T050. Puede hacerse en cualquier momento después del PR A.
  - Evidencia: revisión. El `request_id` y las huellas cortas de los UUID; recuentos por tabla antes y después; la secuencia de estados; la salida de `check-invariants.sql`; la comprobación de Auth.
  - Terminado cuando: la casilla del ensayo de la [checklist](release-checklist.md) §7 tiene su evidencia.
  - **Hecho (2 dic 2026; T107):** las tres corridas dan lo exigido: pareja `47100144` y persona sola `db5ecf84` en `verified` (125 → 0 y 28 → 0); el manifiesto sin confirmaciones `f9996e53`, rechazado; `--abort` desde `locked` `c67673ed`, persona desbloqueada y con sus datos. Desviación aprobada por los fundadores: espera de 60 s en «sola» y «abort» (la pareja, 3600 s reales). `locked` se alcanzó provocando un cambio de alcance durante la espera. Salida en `evidence.md`, «Ensayo del borrado de cuenta en `juntia-dev` (V15, T053)».

- [x] T054 [US4] **Humana (gestor)**: ejecutar `scripts/dev-target/seed-long-lists.mjs` en `juntia-dev` con el lock (la cuenta no se borra al resetear sin avisar), y hacer las **capturas PNG a 390 y 1440** de Actividad, el historial de aportes y el de presupuestos con la app local contra `juntia-dev`. **N2, decidido (opción a):** los fundadores no la recorren en el teléfono; **revisan estas capturas y las del arnés del runner (T027)** **Hecho por equivalencia aprobada (2 dic 2026; T107; F132-10):** los fundadores revisaron las 12 capturas de listas largas del run 46201658127 (`release-long-lists`, 390 y 1440 px, en claro y oscuro): «OK, las capturas están bien» (los fundadores, 2 dic 2026, vía el gestor). El arnés da 12 filas, sin solapes ni scroll horizontal. **Desviación:** son las capturas del runner (T027); no hubo siembra en `juntia-dev` ni PNG en `evidence/` (`evidence.md`, «Listas largas»). **Ratificación de los fundadores (2 dic 2026), a la pregunta con el texto propuesto en la revisión:** «Sí, aprobamos». Texto aprobado: «Sí, aprobamos cerrar T054 por equivalencia con las doce capturas y las comprobaciones automáticas del runner del candidato, sin repetir la siembra ni las capturas contra juntia-dev. Registrar la desviación y mantener los criterios de FR-043.»
  - Cumple: FR-043.
  - Quién: gestor (siembra y capturas); los dos revisan las capturas. Depende de: T050, T028; las capturas de T027 del punto de control (T045).
  - Evidencia: capturas (datos de prueba) más la integración de más de 500 filas existente y T027.
  - Terminado cuando: las capturas están en `specs/005-gate-mvp-1/evidence/` y los dos dejaron su revisión escrita (lo que vean defectuoso va a T055).
  - **Enmienda (F132-10; ratificación de los fundadores del 2 dic 2026):** se cierra **por equivalencia aprobada**: las doce capturas y las comprobaciones automáticas del runner del candidato (run 46201658127, `release-long-lists`) sustituyen a la siembra y a las capturas contra `juntia-dev`. N2 contra `juntia-dev` **no se ejecutó**, como desviación registrada. Los criterios de FR-043 se mantienen (sin solapes ni scroll horizontal, a 390 y 1440, en los dos temas). La revisión visual («OK, las capturas están bien») y la sustitución del procedimiento («Sí, aprobamos») son dos aprobaciones distintas.

- [x] T055 **Humana (gestor)**: **lista final de hallazgos para el PR B**: T011 más el PR A (T045, T049), T051–T054 y las revisiones. Cada uno: defecto (con su capa de prueba), funcionalidad nueva (MVP-2, FR-083) o fallo crítico. Si el abanico **falla D3** en T045 o T052, la pantalla cae a la lista y **vuelve a los fundadores** (decisión 22.2) antes de entrar en B. Las salidas pendientes del paso 0b entran en `evidence.md` (I9) **Hecho (2 dic 2026; T107):** cada hallazgo con su destino, recogidos en el PR B (#90); la GoalStack, a los fundadores (excepción del 18 nov 2026); `evidence.md`, «Hallazgos del PR A para el PR B». *Salvedad:* T051, T052 y T054 no alimentaron la lista.
  - Cumple: FR-053, FR-083, FR-094; spec, «Edge Cases».
  - Quién: gestor; los fundadores, si hay decisión. Depende de: T051–T054.
  - Evidencia: revisión.
  - Terminado cuando: cada hallazgo tiene destino y el brief del PR B los recoge.

---

## Phase 3: PR B · Correcciones (paso 3)

**Purpose**: defectos, nunca funcionalidades. Cada corrección con su prueba en la capa más baja (FR-094; `docs/TESTING.md` §6). **Puede partirse en dos PR** si las correcciones tocan áreas que el selector clasifica distinto (Q1). Dos de los tres puntos de Q11 ya están corregidos en `main` (`829c420`, PR #74): aquí solo se confirman (research R8).

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30).** Después del
> merge del PR documental de la decisión 30, y no antes, entra **un PR de código
> acotado a C-1–C-7** del informe `corrida-completa.md` (PR #104), con los criterios
> de la 30.3, pruebas de regresión específicas de cada defecto y evidencia nueva. Es la
> única excepción a la congelación del gate (30.2):
>
> - sin migraciones ni cambios del modelo de datos;
> - sin cambios de fórmulas financieras;
> - sin cambios de cálculos, consultas, permisos, filtros ni validaciones del servidor,
>   en ninguna de las siete correcciones (el texto de los fundadores los nombra en C-2 y
>   C-7; la prohibición vale para todas);
> - sin funcionalidades nuevas y sin S-1 a S-8.
>
> Son **siete correcciones de presentación y copy**. **Regla de parada:** si una
> corrección exige cambiar una consulta financiera, un permiso o una validación del
> servidor, la sesión se detiene y pide autorización expresa a los fundadores antes de
> seguir. Los pasos 4 a 6 se repiten sin cambios sobre el candidato que incluye ese PR,
> con el paso 4 completo.
>
> El informe del PR #104 no se edita. El merge de ese PR cambia el candidato (Phase 4).
> Sus tareas las fija el brief de ese PR, no esta lista.

**FR**: FR-032, FR-042, FR-053 (si falla), FR-067 (copy), FR-094 y los de cada hallazgo.

### Grupo 3A — pruebas primero (T056–T058 `[P]` al escribirlas; T059 sin `[P]` hasta conocer sus archivos, F86-3)

- [x] T056 [P] [US4] **Residuo de F13**: la prueba es el caso `@sweep` (b) de T020, que hoy falla. Si la corrección cambia la lógica de presentación del abanico (cuándo se presenta abanico o pila), un test de **componentes** en `src/features/goals/` que lo afirme. jsdom no calcula diseño: la geometría solo la ve el barrido (research R9) **Hecho (2 dic 2026; T107):** la prueba es el `@sweep` (b), roja antes (1.447 px) y en verde con el PR B (#90); barrido 46200960499.
  - Cumple: FR-042; Q11.
  - Quién: agente del PR B. Depende de: T050.
  - Evidencia: CI (barrido del candidato, T072).
  - Terminado cuando: la prueba existe y falla antes de T060.

- [x] T057 [P] [US6] Test de **componentes** de la pantalla Mi cuenta → Privacidad: además de «no disponible», dice **cómo pedir la eliminación** (a quién se pide y que la ejecuta el gestor tras confirmar), con el texto de `es.ts` **Hecho (2 dic 2026; T107):** prueba de Privacidad, «cómo pedir la eliminación» (PR #90, merge `381f380`); gate 44545316954 en verde.
  - Cumple: FR-067; contrato §8.
  - Quién: agente. Depende de: T050.
  - Evidencia: CI (job `app`).
  - Terminado cuando: falla antes de T061.

- [ ] T058 [P] [US3] **Condicional (T005 dice corregir)**: tests de **componentes** de la transición de contexto y de la apertura de meta: **ningún número del contexto anterior aparece con el título nuevo**; con movimiento reducido no hay animación; la meta del frente se precarga del **mismo contexto**. Las comprobaciones de HTML, RSC y prefetch de las specs 1, 3, 4 y 5 siguen como están y tienen que seguir verdes
  - Cumple: FR-032; US-14; FR-085 de la 004; FR-037–FR-039 de la 003; research R10.
  - Quién: agente. Depende de: T005.
  - Evidencia: CI.
  - Terminado cuando: los casos fallan antes de T062 y T063.

- [x] T059 Una prueba por **cada hallazgo** de T055 que sea defecto, en la capa más baja que detecta su fallo, con el criterio literal copiado **Hecho (2 dic 2026; T107):** una prueba por defecto, en la capa más baja y vista en rojo (PR #90, «Estado por corrección»); gate 44545316954.
  - Cumple: FR-094.
  - Quién: agente. Depende de: T055. Sin `[P]` (F86-3): sus archivos destino solo se conocen con los hallazgos; puede ir a la vez que T056–T058 solo si no comparte ninguno.
  - Evidencia: CI.
  - Terminado cuando: cada prueba falla antes de su corrección.

### Grupo 3B — correcciones (en serie: comparten `es.ts` y componentes)

- [x] T060 [US4] **Corregir el residuo de F13** en `src/features/goals/` (GoalStack): el abanico se activa con una **consulta de contenedor en `rem`** sobre el bloque de metas (el ancho mínimo que necesita, en `rem`) y su geometría pasa a `rem`. A la escala normal no cambia nada (mismo umbral en px); con la raíz al 200 %, el contenedor no llega y se presenta la pila **Hecho (2 dic 2026; T107):** residuo de F13 corregido en la rejilla de Inicio, no en el abanico (PR #90); (b) mide 1.440/1.440; barrido 46200960499 en verde.
  - Cumple: FR-042; Q11; research R9.
  - Quién: agente. Depende de: T056.
  - Evidencia: CI (barrido del candidato) más capturas.
  - Terminado cuando: el caso (b) de T020 pasa en local contra `juntia-dev` con `-g` y nada cambia a 1440 al 100 %.

- [x] T061 [US6] Añadir a `src/lib/copy/es.ts` (junto a `deleteDescription`) la frase que explica **cómo pedir la eliminación**; el texto exacto lo aprueban los fundadores en T067 **Hecho (2 dic 2026; T107):** `account.privacy.deleteHowTo` en `src/lib/copy/es.ts` (PR #90); T057 en verde; texto aprobado el 19 nov 2026 (`evidence.md`, «Aprobaciones de los fundadores en el PR B»).
  - Cumple: FR-067; contrato §8.
  - Quién: agente. Depende de: T057.
  - Evidencia: CI (T057).
  - Terminado cuando: T057 pasa.

- [ ] T062 [US3] **Condicional (S5)**: precargar la meta del frente y la siguiente **del mismo contexto** (`<Link prefetch>` en las cartas visibles). No cruza ámbitos
  - Cumple: FR-032; research R10.
  - Quién: agente. Depende de: T058.
  - Evidencia: CI y nueva medición en iPhone (T070).
  - Terminado cuando: T058 pasa y las comprobaciones de privacidad de las specs 1, 3, 4 y 5 siguen verdes en el gate.

- [ ] T063 [US3] **Condicional (S1)**: **no se precarga el otro contexto**. La coreografía arranca con lo que no es dato (título, color de contexto, forma de los bloques) en cuanto se toca el selector; los números esperan en su sitio, en esqueleto, hasta que llegan los del contexto correcto. Si S1 sigue por encima de 1 s, se mide qué consulta tarda y se trae a los fundadores antes de cambiar cómo se cargan los datos
  - Cumple: FR-032; US-14; MOTION_SYSTEM §1; research R10.
  - Quién: agente. Depende de: T058.
  - Evidencia: CI y T070.
  - Terminado cuando: T058 pasa y ningún fotograma muestra números del contexto anterior con el título nuevo.

- [ ] T064 [US4] **Condicional**: monto perdido al cruzar 768 px y marco de foco del monto: **sin código**, salvo que el caso `@sweep` (c) de T020, T007 o T006 lo reproduzcan. Si se reproduce, la corrección y su prueba de componentes junto a `src/features/expenses/annotate-presentation.test.tsx` **Sin activar (2 dic 2026; T107):** el `@sweep` (c) no reprodujo la pérdida del monto (PR #87; barrido 46200960499 en verde). T007 (B) y T006 (C) aún podrían activarla. La casilla queda sin marcar: no es una tarea hecha.
  - Cumple: Q11; research R8.
  - Quién: agente. Depende de: T051, T055.
  - Evidencia: CI.
  - Terminado cuando: consta en la descripción del PR B que no se reprodujo (con sus salidas), o la corrección pasa.

- [x] T065 Corregir **cada hallazgo** de T055 que sea defecto, incluida la caída a la lista del abanico si los fundadores la confirmaron (T055) **Hecho (2 dic 2026; T107):** los defectos de T055, corregidos en el PR B (#90, `381f380`), cada uno con su prueba; el resto, en excepción aprobada (26.1, 18 nov 2026); `evidence.md`, «Excepciones aprobadas de §15.7».
  - Cumple: FR-094; los FR de cada hallazgo.
  - Quién: agente. Depende de: T059.
  - Evidencia: CI.
  - Terminado cuando: cada prueba de T059 pasa.

- [ ] T066 **Condicional (T051 midió más de 600 s)**: en `.github/workflows/ci.yml`, `a11y-session` en modo barrido corre como matriz de **dos tramos con `--shard`**, **solo cuando `a11y_sweep` es verdadero**; el nivel ligero del gate no cambia. Actualizar `tests/ci-workflow.test.ts` (el evaluador cubre la matriz y la tabla sigue cumpliéndose) **Sin activar (2 dic 2026; T107):** ningún barrido pasó de 600 s (máximo 459 s, run 46098875205). La casilla queda sin marcar: no es una tarea hecha.
  - Cumple: regla 5; [contracts/ci.md](contracts/ci.md), «Barrido `@sweep`» (decisión del plan condicionada a la medición).
  - Quién: agente. Depende de: T051.
  - Evidencia: CI.
  - Terminado cuando: la prueba del workflow pasa con los dos tramos.

### Grupo 3C — salida del PR B

- [x] T067 **Humana (fundadores)**: **aprobación visual** de lo que cambió, con **capturas a 390 y 1440 en los dos temas** hechas con el dataset de prueba, y del **texto de cómo pedir la eliminación** (T061) **Hecho (2 dic 2026; T107):** los fundadores aprobaron lo visual del PR B. A «¿Aprobáis lo visual del PR B?» respondieron «Sí, aprobado» (2 dic 2026, vía el gestor). Capturas `evidence/pr-b-*.png`; registro en `evidence.md`, «Aprobaciones de los fundadores en el PR B (T067)».
  - Cumple: FR-067; criterios de salida del PR B; reglas 8 y 10.
  - Quién: los dos; capturas, el agente. Depende de: T060–T065.
  - Evidencia: revisión (más las capturas PNG en `specs/005-gate-mvp-1/evidence/`).
  - Terminado cuando: aprobado por escrito.

- [x] T068 `npm run verify` y `npm run e2e:dev` completo una vez antes del push final; PR en borrador con la descripción de `AGENTS.md` 15; revisión en borrador **Hecho (2 dic 2026; T107):** `verify` y `e2e:dev` completo (39/39) antes del push; PR B (#90) en borrador y mergeado (`381f380`).
  - Cumple: reglas 2 y 3.
  - Quién: agente. Depende de: T067.
  - Evidencia: revisión.
  - Terminado cuando: visto bueno de la revisión.

- [x] T069 **Humana (gestor)**: marcar el PR B (o cada uno, si se partió) como listo: gate verde. Si tocó rendimiento o esqueletos, **un run parcial de `release`** con los tramos afectados (`release_legs`, I10). Pedir el merge a la dueña **Hecho (2 dic 2026; T107):** PR B (#90) mergeado (`381f380`) con el gate 44545316954 en verde; parciales de `release` en `evidence.md`, «GoalStack con 6 metas» y «Excepciones aprobadas de §15.7».
  - Cumple: FR-094, FR-095; criterios de salida del PR B.
  - Quién: gestor; merge, la dueña. Depende de: T068.
  - Evidencia: CI.
  - Terminado cuando: mergeado y, si aplicaba, el parcial de `release` registrado en `evidence.md`.

- [ ] T070 [US3] **Humana (cada fundador), condicional (F02 corregido)**: repetir **V1** (T004) en producción con el PR B desplegado. **Enmienda (F124-2):** si la corrección es no crítica, se hace fuera del periodo congelado y T070 la sigue; si fue crítica, va con T096
  - Cumple: FR-032; Q4.
  - Quién: cada fundador; el gestor calcula las medianas. Depende de: T069.
  - Evidencia: dispositivo.
  - Terminado cuando: las nuevas medianas están en `evidence.md`; si siguen por encima de 1 s, vuelve al gestor según T063.

---

## Phase 4: Commit candidato (paso 4)

**Purpose**: el candidato es `main` tras el último PR de código. Sobre él, **en serie** (regla 4), los tres runs a mano. Los lanza el gestor. Un fallo por la infraestructura del runner se relanza solo en su job o tramo; un fallo del código va a un PR B y el candidato cambia.

- [x] T071 [US1] **Humana (gestor)**: **(a) run completo** sobre el candidato (`gh workflow run ci.yml --ref main`, sin entradas): `app`; `db` con el ensayo de restauración y N1–N11 y las 21 pruebas pgTAP; `e2e` con **las cinco specs** (el selector cae en la regla 6, sin PR); `a11y-session` con el registro completo
  - Cumple: FR-010, FR-020 (Chromium), FR-031 (lo objetivo); SC-001.
  - Quién: gestor. Depende de: T069 (o T050 si no hubo PR B).
  - Evidencia: CI.
  - Terminado cuando: todo verde; run en la [checklist](release-checklist.md) §1 y en `evidence.md`.
  - **Hecho (29 nov 2026):** run 46315090422 sobre `2a99a3e`, verde (`app`, `db`, `e2e` y `a11y-session`). `evidence.md`, «Paso 4 tras el #121».

- [x] T072 [US4] **Humana (gestor)**: **(b) barrido** sobre el candidato (`-f a11y_sweep=true`), **una vez**
  - Cumple: FR-040, FR-042, FR-045, FR-046, FR-092; SC-004.
  - Quién: gestor. Depende de: T071.
  - Evidencia: CI.
  - Terminado cuando: cero violaciones serias o críticas, cero scroll horizontal, cero fallos de geometría, en siete anchos, dos temas, 200 %, teclado y 44 px.
  - **Hecho con la excepción del #121 (29 nov 2026):** evidencia reutilizada de `d99a71e`, run 46200960499, verde; no se repitió sobre `2a99a3e`. Equivalencia comprobada en `evidence.md`, «Paso 4 tras el #121».

- [x] T073 [US2] [US5] **Humana (gestor)**: **(c) `release` completo** sobre el candidato (`-f release_lab=true`, sola), con WebKit
  - Cumple: FR-020 (WebKit), FR-043, FR-050–FR-054, FR-092; SC-002, SC-005, SC-006.
  - Quién: gestor. Depende de: T072.
  - Evidencia: CI + laboratorio.
  - Terminado cuando: `webkit-e2e-1` y `-2` verdes (un fallo solo de WebKit es un defecto del gate; si es del arnés, se documenta con su salida y lo decide la revisión de B, nunca «superado»); CLS = 0 sin redondear en las siete rutas de Chromium y por fotogramas en WebKit y Firefox; INP < 200 ms en las tres variantes; GoalStack pasa D3; LCP y listas largas registrados.
  - **Hecho con la excepción del #121 (29 nov 2026):** `webkit-e2e-1` y `-2` en verde sobre `2a99a3e` (run 46315830501); los otros 23 tramos, evidencia reutilizada de `d99a71e` (run 46201658127): 19 en verde y 4 «rojo por excepción aprobada» (26.1, con la precisión de Plan del 28 nov 2026).

- [x] T074 **Humana (gestor)**: registrar los tres runs en la checklist §1 y en `evidence.md`. Si algo falló: el defecto va a un PR B (Phase 3) y **cada commit candidato nuevo pasa T071, T072 y T073 completos**, con las cinco specs en WebKit (FR-020, FR-092; F86-2); los parciales de `release` solo valen como verificación del PR B (T069, I10). Nada se marca superado. Si el abanico falla D3, T055
  - Cumple: regla 7; spec, «Edge Cases».
  - Quién: gestor. Depende de: T071–T073.
  - Evidencia: revisión.
  - Terminado cuando: los tres runs en verde sobre el mismo candidato.
  - **Hecho (29 nov 2026):** registrado en la checklist §1 y en `evidence.md`. «Los tres runs en verde sobre el mismo candidato» se cumple con la excepción a T074 solo para el #121 (maestro, decisión 30): el 4a y `webkit-e2e` sobre `2a99a3e`, y el 4b y el resto del 4c reutilizados de `d99a71e` con la equivalencia comprobada. T074 no cambia para ningún otro PR.

- [ ] T075 **Humana (gestor)**: **pedir el Mac prestado** para el paso 6 con **una semana de margen** (FR-071). **Enmienda (decisión 31.4):** nivel C; se pide para el gate de apertura al público, si los fundadores deciden abrir Juntia, no para el paso 6
  - Cumple: FR-071; plan, «Riesgos».
  - Quién: gestor, a los fundadores. Depende de: — (se puede pedir desde el paso 3).
  - Evidencia: revisión (fecha acordada).
  - Terminado cuando: hay fecha.

---

## Phase 5: Despliegue, etiqueta y sondas (paso 5)

- [x] T076 [US2] **Humana (la dueña, o el gestor con su «sí»)**: **etiqueta anotada `mvp-1-YYYY-MM-DD`** en el commit candidato (I4); comprobar que producción sirve ese commit y que Vercel muestra a la dueña como autora del HEAD de `main` (decisión 13, regla 2). **Enmienda (decisión 31.8):** el candidato es `2a99a3e`. Si un PR documental cambió el SHA de `main`, se acredita la equivalencia del despliegue: `git diff --name-only 2a99a3e <SHA desplegado>` solo lista documentos, sin código, configuración, migraciones ni pruebas, y la lista se registra en la checklist §2 **Hecho (2 dic 2026; T107):** PASS: etiqueta anotada sobre `2a99a3e`; HEAD `3535a3d` con la cuenta de la dueña; despliegue `BeF5A63VyguxoESjJWjiPbi5vS55`; equivalencia acreditada; salida en `evidence.md`.
  - Cumple: FR-022.
  - Quién: la dueña o el gestor con su «sí». Depende de: T074.
  - Evidencia: revisión (etiqueta e identificador del despliegue).
  - Terminado cuando: la cabecera y la casilla de la [checklist](release-checklist.md) §2 están llenas.

- [x] T077 [P] [US1] **Humana (gestor)**: **sonda de la superficie interna** en producción: `curl` de solo lectura a `/interno/primitivos` con el host propio y con un host no autorizado → 404, sin el título interno en el HTML ni en el RSC **Hecho (2 dic 2026; T107):** PASS: 404 con el host propio y con uno no autorizado, sin el título; RSC 200 con `notFound`, sin el título; salida en `evidence.md`.
  - Cumple: FR-014 (001-T072, partes 1 y 2); decisión 12 (sin excepción).
  - Quién: gestor. Depende de: T076.
  - Evidencia: revisión (código, longitud y si aparece el título).
  - Terminado cuando: la casilla de la checklist §2 tiene su salida.

- [x] T078 [P] [US1] **Humana (la dueña, o el gestor con el conector de Vercel en solo lectura y su «sí»)**: lista de **nombres** de las variables de producción, sin valores: ninguna clave secreta de Supabase con prefijo `NEXT_PUBLIC_` **Hecho (2 dic 2026; T107):** PASS: Project sin claves secretas; Shared, «No shared variables linked»; salida en `evidence.md`.
  - Cumple: FR-015 (primera mitad).
  - Quién: la dueña o el gestor. Depende de: T076.
  - Evidencia: revisión (solo nombres).
  - Terminado cuando: la casilla de la checklist §2 tiene su salida.

- [x] T078a [P] [US1] **Humana (gestor, en solo lectura)**: **migraciones de producción = repositorio (FR-015, segunda mitad), sin hacer una copia** (F131-5). El gestor compara, en solo lectura y con el procedimiento de migraciones, `supabase_migrations.schema_migrations` de producción con `supabase/migrations/` del candidato y con su etiqueta `db-prod-*`. Esperado: **coinciden exactamente**. **Ratificado** por los fundadores el 1 dic 2026 («si las tres»; maestro, decisión 31). Se registran el resultado y el SHA. **Una discrepancia bloquea la aceptación técnica**: no se declara, y el caso va al gestor y a los fundadores. Sin migraciones ni copia; nada exige V14 **Hecho (2 dic 2026; T107):** PASS: 13 de 13, idénticas a 2a99a3e y a db-prod-2026-11-23; salida en `evidence.md`.
  - Cumple: FR-015 (segunda mitad).
  - Quién: gestor. Depende de: T076.
  - Evidencia: revisión (el SHA, la lista de versiones aplicadas y su coincidencia exacta, sin datos).
  - Terminado cuando: la casilla de migraciones de la checklist §2 está marcada con «coinciden exactamente: sí».

- [x] T079 [US6] **Humana (el fundador con gpg, con el gestor sin ver la contraseña)**: `scripts/backup.sh` en modo producción (quickstart de la 002 §4.1): la comprobación bloqueante de que las **migraciones de producción coinciden con la última `db-prod-*`** pasa. Sirve además de copia previa al periodo de uso. **Enmienda (decisión 31, precisión del 1 dic 2026):** la copia sale del nivel A y pasa a la condición previa al uso con datos reales, con T097. La comprobación de migraciones (FR-015) se separa de la copia y pasa a T078a (F131-5). `backup.sh` conserva su comprobación para cuando se haga la copia. **Hecha (15 dic 2026):** `COPIA LISTA`, referencia `db-prod-2026-12-14-proyecciones`; salida en `evidence.md`, «Antes del uso con datos reales», con el resumen del manifiesto (32 migraciones, 47 tablas), sin conteos por tabla
  - Cumple: FR-015 (segunda mitad; desde el 1 dic 2026, en T078a); FR-062; research R12.
  - Quién: el fundador con gpg y el gestor. Depende de: T076.
  - Evidencia: revisión (manifiesto sin datos).
  - Terminado cuando: la casilla de migraciones de la checklist §2 está marcada. **Enmienda (F131-5, F131-9):** la de §2 la marca T078a; T079 termina con su manifiesto en la sección «Antes del uso con datos reales» de `evidence.md`.

- [x] T080 [P] [US1] **Gestor**: revisión de código de que **no hay SDK de analítica** (`package.json`) y de que las respuestas de error no llevan importes ni notas (los contratos de errores de las specs 002–004 lo cubren; se citan) **Hecho (2 dic 2026; T107):** PASS en las dos partes; salida en `evidence.md`.
  - Cumple: FR-013 (dos de sus tres partes); SC-008.
  - Quién: gestor. Depende de: T076.
  - Evidencia: revisión.
  - Terminado cuando: la conclusión y lo citado están en `evidence.md`.

---

## Phase 6: Verificaciones en producción con el candidato (paso 6)

**Purpose**: las verificaciones humanas de [contracts/human-verifications.md](contracts/human-verifications.md) con el candidato desplegado. Cada fila de dispositivo: fecha, rol, modelo, iOS, navegador y versión, commit desplegado, resultado y evidencia.

> **Enmienda del 29 de noviembre de 2026 (maestro §15.10, decisión 31).** Las tareas
> conservan su número y su texto; cambia su nivel. Ninguna se marca como superada:
>
> | Tarea | Nivel | Condición y responsable |
> | --- | --- | --- |
> | T081 (V3, ampliada) | **Antes del uso real** (decisión 31, precisión del 2 dic 2026); antes, A | Cada fundador, antes del primer dato real |
> | T082 (V2), T084 (V5), T087 y T088 (V9) | **C** | Los fundadores (y el gestor en T087 y T088), si deciden abrir Juntia |
> | T083 (V4), T085 (V6), T086 (V8), T093 (V7) | **B** | Los fundadores, en el periodo de la 30.6; el gestor los registra con el periodo |
> | T089 (V10, parte A), T090 (V11), T091 (V12) | **Antes del uso real** (decisión 31, precisión del 2 dic 2026); antes, A. La parte completa de V10 es de B | Los mismos, antes del primer dato real |
> | T092 | Aceptación técnica según la 30.7; el escenario humano completo, precondición de T094 (B) | Ver T092 (F124-5) |
>
> **Antes de cada verificación en producción** del nivel A se registra el **SHA servido**
> y su equivalencia con `2a99a3e`, porque Vercel despliega también los merges
> documentales. **No se mergea nada** en `main` durante T091 (vuelta atrás), T097
> (copia y restauración) ni T098 (la sesión concentrada y su revisión) (maestro, 31.8;
> F123-7). Desde la segunda precisión del 1 dic 2026, T098 corre en `juntia-dev`: en vez
> del SHA servido, registra el commit construido.

- [ ] T081 [P] [US2] **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026): se hace antes del primer dato real; no es condición de T109 ni se da por superada. *Texto:* **Humana (cada fundador)**: **V3 · humo de release**: entrar; anotar un gasto privado real (**precisión, ratificación de los fundadores del 1 dic 2026, decisión 31, F131-2:** un gasto **exclusivamente ficticio, identificable como prueba**, en su propia cuenta; comprobar que persiste; al terminar, eliminarlo y comprobar que no deja efectos en saldos, totales ni registros financieros activos; la anulación conserva su auditoría); ver Inicio y Actividad con el gasto en la lista y en el total; abrir el balance (desde Inicio en el móvil); abrir una meta; exportar JSON y CSV; salir y volver a entrar. **Red**: con la pestaña de red del inspector o, sin Mac, con la de Chrome, Edge o Firefox de escritorio contra producción, con las mismas operaciones, ninguna petición a terceros (solo la app, Supabase y Vercel); se registra el navegador y no se presenta como tráfico nativo del iPhone (F123-5, F124-9). **Ampliación (decisión 31.2):** en el iPhone, anotar con el **teclado nativo** (campo activo y Guardar a la vista), **girar el teléfono** con un importe escrito en Anotar (el importe sigue) y el **gesto de la pila de metas** (el caso de `goals.e2e.ts` que se salta fuera de Chromium). No sustituye T083 ni T085 (nivel B). **Un solo gasto ficticio por fundador (F131-19, F131-23):** se anota, se edita y se elimina **en el escritorio**, con la inspección de red activa (Chrome, Edge o Firefox contra producción), para que FR-013 cubra las escrituras. En el iPhone, el teclado nativo y el giro se comprueban en Anotar **sin guardar**, cancelando el formulario, y el gesto de la pila de metas solo con lecturas. **Limitaciones, que no se dan por cubiertas:** el guardado desde el iPhone, «TRASLADADA (decisión 31) — uso real (nivel B)» (ratificado por los fundadores el 1 dic 2026, «Sí, al nivel B», a la pregunta «¿Aprueban que el guardado desde el iPhone pase al nivel B (uso real)?»; F131-25), y, sin Mac, el tráfico de red de las operaciones del iPhone (V3)
  - Cumple: FR-021, FR-013 (red); SC-008.
  - Quién: cada fundador, su cuenta y su teléfono. Depende de: T076. **Efectivo (F132-4):** el despliegue de producción vigente, con Planes y sus migraciones; registra su SHA y su esquema, que no son los de `2a99a3e`.
  - Evidencia: dispositivo + revisión.
  - Terminado cuando: las dos casillas de humo de la checklist §3 están marcadas. *(Histórico: desde el 2 dic 2026 esas casillas son constancia.)* **Efectivo (F132-3):** su fila en `evidence.md`, «Antes del uso con datos reales», con fecha, rol, resultado por persona y el SHA y el esquema vigentes.

- [ ] T082 [US3] **Humana (los dos, por separado)**: **V2 · revisión final de S1–S5** (20 filas por persona, como T006), más:
  - la **aprobación separada** de cada elemento propuesto (§15.9) pendiente en pantalla: «Tu disponible · aportaste», la paleta propuesta, «Gasto, ingreso y liquidación en tinta», las personas con patrón en `person.1–2` y «Cuenta reutiliza los fondos de categoría», cada uno «apruebo», «no apruebo» o comentario;
  - los **criterios del handoff** («Criterios de aceptación aplicables» de la spec), uno por uno con datos reales;
  - el **marco de foco del monto** en S2 (Q11, R8);
  - **teclado físico a 1440**: todo operable, N abre Anotar, Escape cierra, el foco vuelve al disparador;
  - **modo oscuro** en las capturas.
  - Cumple: FR-030, FR-031, FR-033, FR-034, FR-045, FR-046; SC-010.
  - Quién: los dos. Depende de: T076.
  - Evidencia: revisión + capturas PNG anonimizadas por experiencia y ancho.
  - Terminado cuando: la tabla S1–S5 y la de criterios del handoff están completas y aprobadas por los dos.

- [ ] T083 [P] [US4] **Humana (cada fundador)**: repetir **V4** (T007) con el candidato
  - Cumple: FR-044 (cierra la parte iPhone de 002-T086 y la `[V]` de `visualViewport`).
  - Quién: cada fundador. Depende de: T076.
  - Evidencia: dispositivo.
  - Terminado cuando: las dos filas de dispositivo están completas.

- [ ] T084 [P] [US3] **Humana (fundadores)**: repetir **V5** (T008) con el candidato
  - Cumple: FR-070 (002-T091, 002-T089; 001-T073, 001-T075).
  - Quién: un fundador con VoiceOver; los dos con contraste. Depende de: T076.
  - Evidencia: dispositivo.
  - Terminado cuando: las notas por pantalla están en `evidence.md`.

- [ ] T085 [P] [US3] **Humana (los dos)**: **V6 · back-swipe de iOS frente al cierre de la meta inmersiva**: abrir una meta y cerrarla con el gesto de volver, 5 veces: se cierra una vez, sin doble animación ni pantalla en blanco, y el foco vuelve a la carta
  - Cumple: FR-070 (MOTION_SYSTEM `[V]`; cubre el caso de T021 en dispositivo).
  - Quién: los dos. Depende de: T076.
  - Evidencia: dispositivo; dos fotogramas PNG anonimizados.
  - Terminado cuando: la nota y los fotogramas están en `evidence.md`.

- [ ] T086 [P] [US3] **Humana (un fundador)**: **V8 · tema entre dispositivos**: tema oscuro en el iPhone; entrar en el escritorio con la misma cuenta → oscuro desde el primer fotograma, sin parpadeo; y al revés
  - Cumple: FR-072.
  - Quién: un fundador. Depende de: T076.
  - Evidencia: dispositivo.
  - Terminado cuando: la nota con los dos dispositivos está en `evidence.md`.

- [ ] T087 [US5] **Humana (gestor, con el fundador que tiene el Mac)**: **comprobación previa del grabador** (research R11): `scripts/cls-frames/recorder.js` como «Inspector Bootstrap Script» en Safari de escritorio contra `juntia-dev` (en el equipo de un fundador con acceso a un Mac, o en el Mac prestado el mismo día, antes de producción): llena `window.__clsFrames` y el comparador lo lee
  - Cumple: FR-071 (preparación).
  - Quién: gestor y un fundador. Depende de: T075, T050.
  - Evidencia: revisión.
  - Terminado cuando: una salida de prueba pasa por `compare.mjs`.

- [ ] T088 [US5] **Humana (un fundador con el Mac; el gestor ejecuta el comparador)**: **V9 · CLS en iPhone**: iPhone conectado; Safari del Mac → Desarrollo → el iPhone → Juntia; el grabador como «Inspector Bootstrap Script»; **10 cargas por ruta de FR-050**; tras cada una, `copy(JSON.stringify(window.__clsFrames))` y pegar en un archivo del Mac; una grabación de Timelines («Layout & Rendering») de una carga de Inicio
  - Cumple: FR-071 (002-T094; Q6, opción a); SC-005.
  - Quién: un fundador; el gestor. Depende de: T087.
  - Evidencia: dispositivo. La salida del comparador por ruta (`.txt`, solo cajas) en `specs/005-gate-mvp-1/evidence/`, la captura de Timelines y la fila de dispositivo con la versión de Safari del Mac.
  - Terminado cuando: CLS = 0 por fotogramas en cada ruta, o el defecto va a un PR B y hará falta otra sesión con el Mac.

- [ ] T089 [P] [US6] **Parte A, «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), con V3; la completa, nivel B. *Texto:* **Humana (cada fundador)**: **V10 · exportación con datos reales**: JSON y CSV desde Mi cuenta → Privacidad; abrir los dos; están sus movimientos, metas, aportes, solicitudes y presupuestos, y nada privado del otro. **V10 dividida (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31; pregunta: «¿Dividen V10: exportar el gasto ficticio en A y la exportación con datos reales en B?»):** **nivel A, dentro de V3:** cada fundador exporta JSON y CSV en producción **antes de eliminar su gasto ficticio** y comprueba que el archivo se descarga y que trae ese gasto; el bloque G de la sesión de FR-013 en `juntia-dev` acredita **solo** tres cosas: las 4 exportaciones descargadas (JSON y CSV de las dos cuentas de prueba, de 11.316 y 5.217 bytes una y de 10.039 y 4.642 la otra), 0 marcas privadas de la otra cuenta en los 4 archivos y la búsqueda cruzada en Actividad («Nada coincide»). **No comprobó el contenido por tipo.** Ese contenido lo cubren las pruebas automatizadas de exportación (`tests/integration/export.test.ts` y `tests/integration/planning-export.test.ts`; detalle en `evidence.md`, «Exportación»), salvo dos huecos explícitos, las liquidaciones y los retiros, que cubrirá la exportación con datos reales del nivel B (F131-32); no se crea ningún dato adicional, y por eso esta parte se hace en T081; **nivel B:** la exportación completa con los datos reales de cada uno (movimientos, metas, aportes, solicitudes y presupuestos, y nada privado del otro) queda «TRASLADADA (decisión 31) — uso real (nivel B)», se comprueba al empezar el uso real y no se da por superada
  - Cumple: FR-060; SC-008.
  - Quién: cada fundador. Depende de: T076. **Efectivo (F132-4):** la parte A va con T081, con su SHA y su esquema. **Decisión 51.8 (16 dic 2026):** la parte A se cierra después de T092, con los primeros movimientos reales, y antes de autorizar T094 (secuencia en `evidence.md`, fila de V10 parte A).
  - Evidencia: revisión (recuentos por tipo y «nada del otro: sí/no», sin contenido). En el nivel A, «descarga JSON y CSV: sí/no» y «trae el gasto ficticio: sí/no».
  - Terminado cuando: las dos casillas de la checklist §3 están marcadas. *(Histórico.)* **Efectivo (F132-3):** la parte A, en la fila de V3 de `evidence.md`, «Antes del uso con datos reales»; la completa, en el nivel B.

- [ ] T090 [P] [US6] **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), con la copia del límite de correos de Auth. *Texto:* **Humana (cada fundador; la dueña copia el límite)**: **V11 · recuperación de acceso** en producción con el correo de Supabase. La dueña copia del panel el límite de envío de correos de Auth vigente
  - Cumple: FR-063.
  - Quién: cada fundador; la dueña. Depende de: T076.
  - Evidencia: revisión (fecha y resultado por persona; el límite).
  - Terminado cuando: las tres casillas de recuperación de la checklist §3 están marcadas. *(Histórico.)* **Efectivo (F132-3):** su fila en `evidence.md`, «Antes del uso con datos reales».

- [x] T091 [US6] **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026). *Texto:* **Humana (la dueña, con el gestor)**: **V12 · vuelta atrás**: a una hora sin uso, «Instant Rollback» de Vercel al despliegue de producción anterior (sin migraciones entre los dos); comprobar que sirve; volver a promover el candidato; comprobar que sirve **Hecha (15 dic 2026; decisión 49, P2):** PASS. El gestor hizo el rollback a `25cf57e` (19:07) y la promoción de `e2e268a` (19:09) en el panel de Vercel, con la sesión de la dueña y un «sí» literal de Alejandro antes de cada paso; los dos despliegues con 33 migraciones; nunca `2a99a3e`. Salida en `evidence.md`, «Antes del uso con datos reales»
  - Cumple: FR-064; research R13.
  - Quién: la dueña y el gestor. Depende de: T076. **Efectivo (F132-4):** se hace después de desplegar Planes y sus migraciones, entre **dos despliegues de producción compatibles con el mismo esquema**, con el SHA y el esquema de cada uno; **nunca** vuelve automáticamente al candidato anterior a Planes (`2a99a3e`), que tiene otro esquema.
  - Evidencia: revisión (identificadores de los tres despliegues y la hora de cada paso).
  - Terminado cuando: las dos casillas de la checklist §4 están marcadas. *(Histórico.)* **Efectivo (F132-3):** su fila en `evidence.md`, «Antes del uso con datos reales».

- [ ] T092 [US7] **Humana (los dos)**: **sesión guiada del escenario de pareja de §4**, en móvil y en escritorio, con cuentas y dispositivos distintos: una meta individual y una compartida, aportes independientes, un gasto con meta sin doble conteo y un presupuesto creado y desactivado. **Precondición (decisión 51.2, 15 dic 2026, y 51.6, 16 dic 2026):** corregidos y en producción los hallazgos BLOQUEA de la auditoría de UX y los MOLESTA VI1, VI2 y VI3 (en un PR de código propio, aparte del #207). *16 dic 2026:* VI1 a VI3 y los estados vacíos añadidos de la 51.6, **corregidos y en producción** (#208, merge `67a18ae5`, en Vercel y con producción en 200). **Decisión 51.8 (16 dic 2026):** la parte A de V10 (T089) **deja de ser precondición de esta tarea**: se cierra después, con los primeros datos reales, y es precondición de T094
  - Cumple: FR-080; V13 «Antes del periodo».
  - Quién: los dos. Depende de: T081–T091. **Depende de (efectivo, decisión 31, precisión del 2 dic 2026):** la parte A no depende de ninguna tarea trasladada; se apoya en la corrida del #104 y la evidencia de C-1–C-7. La parte del escenario humano es precondición de T094. **Enmienda (decisión 31; F124-5):** las dos condiciones de T092 se separan, y ninguna depende del nivel C:
    - **aceptación técnica:** la corrida delegada del PR #104 y la evidencia nueva de C-1–C-7 (30.7). No depende de verificaciones trasladadas;
    - **validación por uso real:** el escenario humano completo de §4, como precondición de T094. No depende del nivel C.
    - *Histórico:* «Depende de: T081–T091» incluía tareas que hoy son de B y de C.
  - Evidencia: revisión.
  - Terminado cuando: los dos completan cada tarea sin ayuda, por escrito. **Enmienda 30.7:** para la aceptación técnica, T092 se completa cuando se dispone de la corrida delegada del PR #104 y de la evidencia nueva de C-1–C-7. El escenario humano completo permanece pendiente como precondición de T094.

- [ ] T093 [US5] **Humana (cada fundador)**: **V7 · US-12, mediana < 10 s**: grabación de pantalla durante al menos 10 gastos habituales reales; tiempo del toque en Anotar al aviso «Guardado». Puede hacerse durante el paso 7. **Enmienda (decisión 30):** se hace en el paso 6, antes de declarar. **Enmienda (decisión 31.3):** nivel B; se hace en el periodo de la validación por uso real, con gastos reales del periodo
  - Cumple: FR-055 (002-T087); SC-007.
  - Quién: cada fundador. Depende de: T076.
  - Evidencia: dispositivo (tabla de tiempos, mediana por persona y el método escrito).
  - Terminado cuando: las dos medianas están en `evidence.md`.

---

## Phase 7: Siete días de uso diario (paso 7)

**Purpose**: Q10 (opción a) con D4 (opción a): **despliegues de producción congelados** durante el periodo.

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30).** Esta fase se
> parte en dos hitos. Las tareas conservan su número y su texto; cambia cuándo se hacen:
>
> | Tarea | Hito | Cuándo |
> | --- | --- | --- |
> | T092 (Phase 6), sesión guiada de §4 | Aceptación técnica, según la 30.7 (decidida el 26 nov 2026) | **Se cubre, solo para la aceptación técnica,** por la corrida del PR #104 y la evidencia nueva de C-1–C-7. El escenario humano completo pasa a ser precondición de T094 |
> | T093 (Phase 6), V7 · US-12 | Aceptación técnica | Paso 6; ya no «durante el paso 7» |
> | T097 · V14, copia y restauración real | **Condición previa al uso con datos reales** (decisión 31, precisión del 1 dic 2026) | Antes del primer dato real en producción; hoy, precondición de T094. Antes: aceptación técnica, tras el paso 6 |
> | T098 · registros de Vercel | Aceptación técnica | Tras el paso 6, sobre la sesión concentrada en producción (FR-013; maestro, decisión 30, nota del 27 nov 2026, que sustituye la semana de uso con actividad representativa); no depende de T095. La revisión se repite en la validación por uso real |
> | T099 · tabla de idempotencia | Aceptación técnica | Tras el paso 6 completado; no depende de T095 |
> | T101 · lista de MVP-2 | Aceptación técnica | Tras T098, T099 y T102 (decisión 31, precisión del 1 dic 2026; antes, T097–T099), con lo conocido al declarar, incluidas S-1 a S-8 como pendientes de valoración (30.8); no depende de T100. Los fallos del periodo se añaden cuando ocurra |
> | T102 · excepción de Android | Aceptación técnica | Sin cambio |
> | T094, T095, T096 · periodo de 7 días con D4 | **Validación por uso real** | Aplazada (30.6) hasta que Planes, Recurrentes y calendario y el Presupuesto integral v1 estén aceptados y en producción. **Enmienda del 2 dic 2026 (maestro, decisión 32):** el periodo y el uso con datos reales empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes. |
> | T100 · V13, valoración en cuatro ejes | **Validación por uso real** | Tras el periodo, aplazada (30.6) |
> | T099a · borrado de las cuentas de prueba | **Sin objeto** (decisión 31, segunda precisión del 1 dic 2026); antes, aceptación técnica (decisión 31.1) | Tras T098 y T099, antes de declarar. La copia cifrada posterior pasa a la condición previa al uso con datos reales (decisión 31, precisión del 1 dic 2026) |
> | T083, T085, T086 y T093 (Phase 6) | **Validación por uso real** (decisión 31.3) | Durante el periodo, con T095 |
> | T004 y T005 (Phase 0b) | **Validación por uso real** (precisión del 29–30 nov 2026) | Durante el periodo, con T095 |
> | T070 (Phase 3) | Nivel B, fuera del periodo congelado (F124-2) | Después del PR B que corrija un F02 no crítico; si fue crítico, con T096 |
>
> Las tareas de la validación por uso real no bloquean T103–T109. Cuando se cumpla la
> condición de la 30.6, se ejecutan y su resultado se registra en un PR documental
> posterior y en el maestro.

- [ ] T094 **Humana (gestor)**: **Precondición (decisión 31, precisión del 1 dic 2026; ratificada el 1 dic 2026):** antes de abrir el periodo, y en todo caso antes de cualquier dato real en producción, están hechas T079 (la copia) y T097 (V14, la restauración real). **Desde el 2 dic 2026 (decisión 31, precisión del 2 dic 2026):** también T081 (V3, con la parte A de T089), T090 (V11) y T091 (V12). **Por aplicación del mismo literal (F132-1, F132-2):** también T104a (V16, estados extremos en `juntia-dev`). Cada una cierra con su fila en `evidence.md`, «Antes del uso con datos reales», que T094 exige completa (F132-3). (La copia posterior al borrado de las cuentas de prueba quedó sin objeto: decisión 31, segunda precisión del 1 dic 2026.) Abrir el periodo: registrar en `evidence.md` la **fecha de inicio**, el commit desplegado y la congelación de despliegues. Si el periodo se reinicia, registrar la fecha nueva y el motivo. **Enmienda (decisión 30):** se abre cuando Planes, Recurrentes y calendario y el Presupuesto integral v1 estén aceptados y en producción (30.6). **Enmienda del 2 dic 2026 (maestro, decisión 32):** el periodo y el uso con datos reales empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes. **Secuencia (decisión 32.1; F135-5):** (1) los siete bloques aceptados y desplegados; (2) las verificaciones de «Antes del uso con datos reales» completas; (3) el escenario humano completo de T092; (4) la apertura del periodo con esta tarea. «Ningún dato real antes» se refiere a los pasos 1 y 2. **Precondición** (30.7, decidida el 26 nov 2026): que los dos hayan ejecutado el escenario humano completo de §4 trasladado a V13 («Antes del periodo»). La congelación, los fallos críticos y el reinicio siguen la 25.5 (T096) y no son la excepción de C-1–C-7. **Enmienda del 27 de noviembre de 2026 (decisión 30, F118-4):** antes de abrir el periodo, el gestor acredita un procedimiento viable para cubrir los 7 días completos con revisiones por ventanas compatibles con la retención efectiva de los registros de Vercel, que guardan solo recuentos y resultados. En Hobby la retención es de 1 hora según https://vercel.com/docs/logs/runtime#limits y https://vercel.com/docs/plans/hobby, y la suscripción real la comprueba la dueña; una revisión diaria no basta (F118-6). Las 4.000 filas son un antecedente de la documentación de enero de 2026 que ya no figura en las páginas actuales; los límites efectivos de volumen se comprueban antes de cada revisión (F118-9). Si no se puede acreditar ese procedimiento, se consulta a los fundadores antes de abrir el periodo. **Decisión 51.8 (16 dic 2026):** la parte A de V10 (T089) se cierra después de T092, con los primeros movimientos reales (JSON, CSV y privacidad con las dos cuentas), y antes de autorizar esta tarea; P9 va antes del primer registro real. *Constancia:* la parte A de V10 iba con T081, antes del primer dato real
  - Cumple: FR-080, FR-081; D4.
  - Quién: gestor. Depende de: T092.
  - Evidencia: revisión.
  - Terminado cuando: la fila del periodo existe.

- [ ] T095 [US7] **Humana (los dos)**: **7 días consecutivos de uso diario real** en producción, con al menos un fin de semana y una liquidación
  - **Enmienda del 2 dic 2026 (maestro, decisión 32):** empieza con T094, cuando se cumpla la condición de la decisión 32. Ningún dato real entra antes de completar los pasos 1 y 2 de la secuencia de la 32.1 (los siete bloques en producción y las verificaciones de «Antes del uso con datos reales»; F135-10).
  - **Enmienda del 11 dic 2026 (maestro, decisión 34.28):** el paso 1 pasa a ser la 008 aceptada y en producción, en lugar de los siete bloques; el paso 2 no cambia: todas las filas de «Antes del uso con datos reales»; T092 sigue antes de T094.
  - **Revalidación con datos reales de P1, K, P2 y E (decisión 32.3; F135-2, F135-3):** empieza con el uso real y **no es parte de los 7 días** ni los alarga.
    - Criterios del análisis §8.3: P1, un ciclo mensual completo; K, un ciclo de actualización de saldos; P2 y E, según la evidencia de K.
    - **También (decisión 32.5):** SC-006 de la 006 con un plan real y SC-005 de la 007 con sus propios datos, con sus criterios originales.
    - Quién: la hacen los dos fundadores con su uso, y la registra el gestor.
    - Salida: `evidence.md`, «Revalidación con datos reales (decisión 32.3)».
    - Clasificación: un fallo crítico dentro de los 7 días sigue con la 25.5 y T096. Uno que aparece después, en la observación longitudinal, deja la revalidación afectada pendiente hasta que se corrija y se verifique la corrección, sin reiniciar automáticamente D4 fuera de su periodo (F135-7). Lo no crítico, a la lista de MVP-2.
    - No se da por superada porque terminen los 7 días: cada fila se cierra cuando se cumple su criterio.
  - Cumple: FR-080; Q10.
  - Quién: los dos. Depende de: T094.
  - Evidencia: revisión.
  - **Enmienda del 27 de noviembre de 2026 (decisión 30, F118-4):** la validación exige también la salida de la **revisión repetida de FR-013**: las búsquedas de T098 sobre ventanas que, entre todas, cubren los 7 días. Cada ventana es compatible con la retención efectiva y se revisa con margen antes de que expire, comprobando antes los límites efectivos de volumen; una ventana que pudo truncarse no está cubierta (F118-6 y F118-9). Se registra lo mismo que en T098, con el resultado PASS, FAIL o NO VERIFICADO. Una ventana sin cubrir da NO VERIFICADO y se consulta a los fundadores. Una coincidencia es una fuga de privacidad, un fallo crítico: activa T096 y el reinicio. No bloquea la aceptación técnica.
  - **Enmienda del 29 de noviembre de 2026 (decisión 31.3):** durante el periodo se hacen también T083 (V4), T085 (V6), T086 (V8) y T093 (V7), completas, y T004 y T005 (V1, F02) (precisión de los fundadores del 29–30 nov 2026); T070, si hace falta, va fuera del periodo congelado (F124-2). Un fallo crítico en ellas activa T096 como cualquier otro.
  - Terminado cuando: pasan los 7 días sin fallo crítico, la revisión repetida de FR-013 da PASS sobre los 7 días y **todas las verificaciones trasladadas a B** (V1, V4, V6, V7 y V8: T004, T005, T083, T085, T086 y T093) están hechas, registradas y con sus resultados clasificados (F123-4). Al empezar el uso real también están hechas y registradas la **exportación completa de V10** con datos reales (T089, parte B) y el **guardado de un gasto desde el iPhone** (V3, parte B), igual que las salidas internas heredadas (002-T103, 003-T073 y 004-T084) (F131-27). Un fallo no crítico queda registrado con su dueño, sin darse por superado.

- [ ] T096 **Condicional (fallo durante el periodo; se activa en cualquier día del periodo, F86-1)**: un **fallo crítico** (dinero, privacidad, pérdida de datos o accesibilidad básica) **para el periodo** en cuanto aparece: se corrige en un PR B (Phase 3), el candidato nuevo pasa T071–T074 completos y los pasos 5 y 6 que su cambio afecte, y después **se repiten T094 y T095**: los 7 días vuelven a empezar. Un fallo **no crítico** va a la lista de MVP-2 (T101), sin despliegue
  - Cumple: D4; FR-082, FR-083.
  - Quién: gestor; los fundadores clasifican. Depende de: T094 (inicio del periodo), no de T095 (F86-1).
  - Evidencia: revisión.
  - Terminado cuando: cada fallo tiene destino escrito.

- [x] T097 [US6] **Humana (el fundador con gpg, con el gestor sin ver la contraseña)**: **V14 · copia y restauración real** al final del periodo (**enmienda, decisión 30:** tras el paso 6, antes de declarar): `scripts/backup.sh` en modo producción; `scripts/restore-plain.sh` en un PostgreSQL 17 limpio de su equipo (Git Bash con el PostgreSQL 17 de PGDG o EDB si usa Windows; se instala ese día, antes de descifrar nada); `check-invariants.sql`; el manifiesto de recuentos y huellas, **incluidas las seis tablas de P0-3**. Y escribir en la checklist la **cadencia**: copia semanal (día fijo que eligen los fundadores) y una antes de cada migración de producción; **pérdida máxima aceptada, 7 días**; dueño; recordatorio semanal en su calendario. **Hecha (15 dic 2026), la copia y la restauración real**, en el destino A (decisión 47): `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`; salida en `evidence.md`, «Antes del uso con datos reales». **La cadencia** (FR-062: día fijo, dueño y recordatorio) **no está escrita**: sigue pendiente en su propia fila, y la eligen los fundadores
  - Cumple: FR-061, FR-062, FR-065 (regla escrita); SC-009; Q9.
  - **Enmienda (decisión 31, precisión del 1 dic 2026):** sale del nivel A. Es la **condición previa al uso con datos reales**: se hace antes del primer dato real en producción, hoy como precondición de T094. No se marca como superada, y nada antes de T109 la exige.
  - Quién: el fundador con gpg y el gestor. Depende de: las verificaciones del nivel A del paso 6 (T081 y T089–T092; antes, el paso 6 completo, T081–T093; F123-2), con todas sus demás condiciones. **Enmienda (decisión 30):** ya no depende de T095.
  - Evidencia: revisión (manifiesto y log de la restauración, sin datos).
  - Terminado cuando: las casillas de la checklist §5 están marcadas. **Enmienda (F131-8, F131-9):** su salida propia, pendiente, es la sección «Antes del uso con datos reales» de `evidence.md`, fuera de la checklist de declaración. Registra el **SHA y el esquema vigentes** en el momento de empezar el uso real, que no tienen por qué ser los de `2a99a3e`.

- [x] T098 [P] [US1] **Humana (un agente ejecuta la sesión; el gestor comprueba, revisa y registra)**: **sesión concentrada de FR-013 en `juntia-dev`** (decisión 31, segunda precisión del 1 dic 2026). Protocolo efectivo (F131-3): **Hecho (2 dic 2026; T107):** PASS, ratificado por los fundadores («Sí, PASS»); salida en `evidence.md`.
  1. **Migraciones (F131-7, F131-31).** Antes de empezar, el gestor comprueba y registra que `juntia-dev` tiene **exactamente las migraciones del candidato del MVP-1** (`2a99a3e`, o el commit equivalente de 31.8), **sin las de Planes**. Para eso compara `supabase_migrations.schema_migrations` de `juntia-dev` con `supabase/migrations/` del candidato, con el guardia de destino, coordinado con el gestor y con un solo agente (decisión 18). Si no coinciden, la sesión no empieza. En la sesión del 1 dic 2026 (F131-31), la comprobación previa fue el reinicio único con la guardia, que aplicó exactamente las 13 migraciones del candidato y la siembra, y cuya comprobación dio «13 migraciones; esquema tests: true» antes del bloque A. La consulta de solo lectura de `schema_migrations` la confirmó después, fila por fila, y está registrada como posterior.
  2. **Build de producción** del candidato: `next build` y `next start` contra `juntia-dev`.
  3. **La sesión.** Un agente crea dos cuentas de prueba en `juntia-dev` que forman pareja, como la corrida del #104, y recorre todas las operaciones de la corrida completa, incluidos errores provocados.
  4. **Captura (F131-13).** Se capturan stdout y stderr del proceso `next start` **en ejecución**, no la salida de `next build`. La revisión va por bloques, mientras se ejecuta la sesión.
  5. **Búsquedas, en cada bloque:** importes (`\$\s?\d`, `amount`, `_minor`), **comercios** (los nombres de comercio usados en la sesión; F131-18), notas, correos y tokens (`eyJ`, `sb_secret`, `Bearer`). Se registran las búsquedas y su número de coincidencias, **nunca las líneas**.
  - **Registra:**
    - el commit construido;
    - las **versiones de migración aplicadas** en `juntia-dev` y el resultado de su comparación con el candidato (F131-18);
    - el inicio y el fin de cada bloque, y que entre todos cubren la sesión entera, sin huecos;
    - las operaciones y los errores provocados ejecutados;
    - las búsquedas y sus recuentos;
    - el resultado: **PASS**, **FAIL** o **NO VERIFICADO**. **La sesión es PASS solo si todos sus bloques son PASS** y entre ellos la cubren entera (F131-18).

    **Una captura fallida** (el proceso no se capturó, o hay un hueco en la ventana) da NO VERIFICADO y no marca FR-013. **Un bloque sin líneas con la captura funcionando** es un resultado válido de 0 coincidencias. Que la captura funcionó lo acreditan las líneas de arranque y un error provocado de control registrado en su ventana (interpretación ratificada por los fundadores el 1 dic 2026, «Sí, PASS»; F131-33). Una coincidencia es un defecto de privacidad (PR B).
  - **Límite.** No cubre las líneas propias de la plataforma Vercel en producción, y no se presenta como revisión de los registros de Vercel de producción. Verifica qué escribe la app, que es el objeto de FR-013. La corrida del #104 sigue sin valer. La revisión repetida durante los 7 días de la validación por uso real (30.6) **sigue en producción**, con las reglas de retención de la decisión 30.
  - Cumple: FR-013 (tercera parte); SC-008; research R14.
  - Quién: un agente, la sesión; el gestor, la comprobación de migraciones, la revisión y el registro. Depende de: el candidato fijado (T074). **No depende** de la sesión en producción, de los custodios ni del borrado de cuentas.
  - Evidencia: revisión, con la excepción expresa de `evidence.md` (F131-4).
  - Terminado cuando: la casilla efectiva de la checklist §8 está marcada.
  - *Histórico, no rige desde el 1 dic 2026:* **Humana (la dueña, o el gestor con su «sí» y en solo lectura)**: **registros de ejecución de Vercel de la sesión concentrada en producción**. **Enmienda (decisión 31, segunda precisión del 1 dic 2026):** la sesión concentrada se hace en `juntia-dev`, con un build de producción de la app (`next build` y `next start`) contra `juntia-dev` y dos cuentas de prueba que crea un agente, como la corrida del #104, con las guardias de `juntia-dev` y un solo agente a la vez. Se revisan **los registros del servidor de la app** (la salida estándar del build de producción) por bloques mientras se ejecuta, con las mismas búsquedas y el mismo resultado PASS, FAIL o NO VERIFICADO; se registra el commit construido. **No cubre las líneas propias de la plataforma Vercel en producción** y no se presenta como revisión de los registros de Vercel de producción: verifica qué escribe la app, que es el objeto de FR-013. La corrida del #104 sigue sin valer. La revisión repetida de los 7 días (30.6) sigue en producción. **Enmienda del 27 de noviembre de 2026 (maestro, decisión 30, nota «Decisión de los fundadores del 27 de noviembre de 2026: FR-013 con una sesión concentrada en producción»):** solo para la aceptación técnica, la semana de registros se sustituye por una sesión concentrada en producción, tras el paso 6. La ejecuta un agente con dos cuentas de prueba dedicadas, como la corrida delegada del PR #104 (30.7), y recorre todas las operaciones de la corrida completa, incluidos errores provocados. El agente solo hace operaciones funcionales con sesiones normales de usuario de esas dos cuentas, sin claves privilegiadas de producción, sin tocar Auth, RLS, migraciones ni infraestructura, y con errores controlados; la preparación administrativa de las cuentas la hacen los fundadores o el gestor (maestro, misma nota, «Qué autoriza la sesión al agente, y qué no», F118-1). **Antes de crear las dos cuentas**, el gestor comprueba que el contrato y el script de FR-067 admiten aprobaciones y confirmaciones de custodios, sin cambiarlos; si no las admiten, se consulta a los fundadores antes de crearlas (recomendación de la revisión del PR #118). **Revisión por bloques mientras se ejecuta la sesión (F118-6):** en Hobby la retención es de 1 hora según https://vercel.com/docs/logs/runtime#limits y https://vercel.com/docs/plans/hobby, y la suscripción real la comprueba la dueña; las 4.000 filas son un antecedente de enero de 2026 que ya no figura en las páginas actuales, y los límites efectivos de volumen se comprueban antes de la revisión (F118-9). Cada bloque se revisa con margen antes de que expire; un bloque que pudo truncarse no está cubierto. Cada bloque registra su ventana, sus recuentos y su resultado. La sesión es PASS solo si todos los bloques son PASS y entre ellos cubren la ventana completa; si no se puede acreditar la cobertura, es NO VERIFICADO y se consulta a los fundadores. T098 revisa los registros de la ventana de esa sesión y registra (F118-2): el commit candidato y el identificador del despliegue; el inicio y el fin de la ventana; la confirmación de que los registros disponibles cubren toda la ventana; las operaciones y los errores controlados ejecutados; las búsquedas y sus recuentos; y el resultado, **PASS**, **FAIL** o **NO VERIFICADO**. Una consulta vacía o una ventana sin acreditar es NO VERIFICADO y no marca FR-013. También registra la cronología efectiva de la sesión, T097 y T099: si la copia restaurada contiene los datos de la sesión y si la medición de T099 incluye sus operaciones (F118-5). No se da por superado con la corrida de `juntia-dev`. La misma revisión se repite durante los 7 días de la validación por uso real (30.6) y se registra con el periodo; esa repetición no bloquea T098. Las dos cuentas se eliminan después de T097, T098 y T099. Lo decidieron los fundadores el 27 de noviembre de 2026 («Sí, eliminarlas»), en esa misma nota. El procedimiento es el completo de FR-067: aprobaciones de los custodios, la fase 2 de Auth por la dueña y la regla de parada si el contrato no admite el caso. Después se hace una copia cifrada nueva. Hasta ese momento nadie las elimina ni las reutiliza. *Constancia:* la enmienda anterior de la decisión 30 pedía una semana de uso en producción con actividad representativa y, si no se podía acreditar, una decisión de los fundadores, que es la del 27 de noviembre. Búsquedas de importes (`\$\s?\d`, `amount`, `_minor`), notas, correos y tokens (`eyJ`, `sb_secret`, `Bearer`). Se registran **las búsquedas y su número de coincidencias, nunca las líneas**. Una coincidencia es un defecto de privacidad (PR B)
    - Cumple: FR-013 (tercera parte); SC-008; research R14.
    - Quién: la sesión concentrada, un agente; la revisión, la dueña o el gestor. Depende de: las verificaciones del nivel A del paso 6 (T081 y T089–T092; antes, el paso 6 completo, T081–T093; F123-2), con todas sus demás condiciones y de la sesión concentrada en producción (FR-013; maestro, decisión 30, nota del 27 de noviembre de 2026; antes, de una semana de uso en producción con actividad representativa). **Enmienda (decisión 30):** ya no depende de T095.
    - Evidencia: revisión.
    - Terminado cuando: la casilla de la checklist §8 está marcada.

- [x] T099 [P] [US6] **Humana (gestor)**: **tabla de idempotencia**: `select count(*)` y `pg_total_relation_size` de solo lectura en producción, con el procedimiento de migraciones (lectura: sin confirmación por paso) **Hecho (2 dic 2026; T107):** 15 filas, 32 kB; salida en `evidence.md`.
  - Cumple: FR-068; Q12.
  - Quién: gestor. Depende de: las verificaciones del nivel A del paso 6 (T081 y T089–T092; antes, el paso 6 completo, T081–T093; F123-2), con todas sus demás condiciones. **Enmienda (decisión 30):** ya no depende de T095.
  - Evidencia: revisión (recuento y tamaño).
  - Terminado cuando: la casilla de la checklist §8 está llena y su revisión, en la lista de MVP-2.

- [ ] T099a [US6] **Sin objeto (decisión 31, segunda precisión del 1 dic 2026):** la sesión de FR-013 se hace en `juntia-dev` y no hay cuentas de prueba en producción que borrar; tampoco la comprobación previa de los custodios. No bloquea nada. *Constancia del texto:* **Humana (el gestor, con el «sí» de un fundador antes de cada fase que escribe; la dueña en la fase 2)**: **eliminar las dos cuentas de prueba de la sesión concentrada de FR-013** con el procedimiento completo de FR-067 (`contracts/account-deletion.md`), y después hacer una **copia cifrada nueva**. **Enmienda (decisión 31, precisión del 1 dic 2026):** la copia posterior sale de esta tarea y pasa a la condición previa al uso con datos reales (con T097). La **copia del mismo día** que exige el procedimiento (§3, campo `backup`) sigue aquí, porque es parte de FR-067. Lo decidieron los fundadores el 27 de noviembre de 2026 («Sí, eliminarlas»; maestro, decisión 30), y la decisión 31.1 lo deja dentro de la aceptación técnica
  - Cumple: FR-067; FR-062; maestro, decisiones 30 (nota del 27 nov 2026) y 31.1.
  - Quién: el gestor, las fases 0, 1 y 3; la dueña, la fase 2 desde el panel de Supabase; los custodios, las aprobaciones y las confirmaciones; el fundador con gpg, la copia del mismo día. Depende de: T098 y T099 (decisión 31, precisión del 1 dic 2026; antes, también de T097), y de la comprobación previa de los custodios (T098).
  - Evidencia: revisión (el estado `verified` del procedimiento, los recuentos antes y después sin datos, y el manifiesto de la copia del mismo día). Si el contrato o el script no admiten el caso, se aplica la regla de parada y se consulta a los fundadores.
  - Terminado cuando: la casilla de la checklist §7 está marcada.

- [ ] T100 [US7] **Humana (cada fundador, por separado y sin leer la del otro)**: **V13 · valoración**: una nota en cada eje (uso diario, legibilidad, rapidez y carácter visual), las tres preguntas de §6.7 (qué es claro, qué impresiona, qué estorba) y la decisión «apruebo» o «no apruebo». **Enmienda (decisión 30):** es de la validación por uso real, aplazada (30.6)
  - Cumple: FR-081; SC-011.
  - Quién: cada fundador. Depende de: T095.
  - Evidencia: revisión (las dos valoraciones en `evidence.md`, por rol).
  - Terminado cuando: las dos existen.

- [x] T101 [US7] **Humana (gestor; los fundadores aceptan)**: **lista de MVP-2** con dueño (en `evidence.md`, «Lista de MVP-2»; *constancia:* borrador del 2 dic 2026 «pendiente de aprobación de los fundadores»): los fallos no críticos del uso diario, la revisión de la tabla de idempotencia, el #53, «Descartar», el cierre con View Transition, RUM y el nivel 2. Los dos la aceptan por escrito **Hecho (2 dic 2026; T107):** lista **aceptada por los fundadores**, «Sí, las dos».
  - Cumple: FR-083; Q2, Q5, Q11, Q12.
  - Quién: gestor; los dos. **Depende de (efectivo, decisión 31, precisión del 2 dic 2026):** T098, T099, T102 y la parte A de T092. Ya no depende de T081, T089, T090 ni T091 (antes del uso real) ni de T099a (sin objeto). T102 está cerrada (aprobada el 2 dic 2026; T003 hecha) (F132-5). *Histórico (F131-12):* T098, T099 y T102, y de las verificaciones del nivel A del paso 6 (T081 y T089–T092). *Histórico:* Depende de: T097, T098, T099 y T102, y de las verificaciones de aceptación técnica del paso 6 (T081–T093). **Enmienda (decisión 31, precisión del 1 dic 2026):** ya no depende de T097. **Enmienda (decisión 31, segunda precisión del 1 dic 2026):** ni de T099a, que queda sin objeto. **Enmienda (decisión 31):** del paso 6, solo las del nivel A (T081, T089–T092), más T099a. **Enmienda (decisión 30):** ya no depende de T100 ni de T096; los fallos no críticos del periodo de uso se añaden a la lista cuando ocurra la validación por uso real (30.6).
  - Evidencia: revisión.
  - Terminado cuando: cada fila tiene dueño y la aceptación de los dos consta por rol y fecha.

- [x] T102 **Humana (los dos; el gestor redacta)**: registrar la **excepción formal de Android prorrogada más allá de MVP-1** (en `evidence.md`, «T102 · Excepción de Android»; *constancia:* borrador del 2 dic 2026 «pendiente de aprobación de los fundadores») con los cinco datos de la decisión 12: 002-T086 (parte Android), T090, T092, T095 y **los springs a ≥ 55 fps en Android de gama media** (que se añaden), con la revalidación como condición de abrir la app a un tercero y la mitigación (emulación de Chrome y axe). Estado «EXCEPCIÓN APROBADA», nunca «verificado» **Aprobada por los fundadores (2 dic 2026, «Sí, las dos»): EXCEPCIÓN APROBADA**, nunca «verificado». **Hecho (2 dic 2026; T107):** T003 cerrada en este mismo PR (F132-5). *Constancia:* la ronda 2 la dejó sin [x], pendiente de T003.
  - Cumple: FR-071 (Q6, opción c); SC-003.
  - Quién: los dos aprueban; el gestor redacta. Depende de: T003 (la enmienda de la 19.2 va en 004-T085).
  - Evidencia: revisión.
  - Terminado cuando: la fila está en el inventario heredado de `evidence.md` con la aprobación de los dos.

---

## Phase 8: PR C · Evidencia y cierre (paso 8)

**Purpose**: solo documentos (`.md`, `.png` y `.txt` bajo `specs/`). **No lanza CI.** Si una salida exige un cambio de código, ese cambio va en un PR B adicional, no en el C.

- [x] T103 Completar `specs/005-gate-mvp-1/evidence.md`:
  - **FR-002**, el inventario heredado sin filas «abiertas» (salida real, EXCEPCIÓN APROBADA o no aplica con motivo), incluidos el cierre de Q11 con las salidas de R8 y la excepción de T102;
  - **FR-003**, las salidas de las tareas antiguas sin casilla;
  - **FR-011**, la tabla de cobertura final;
  - **FR-030**, la tabla S1–S5; **FR-034**, los criterios del handoff;
  - **FR-056**, la tabla de CWV: cada métrica (LCP, INP, CLS) con qué se midió, dónde y con qué método; las filas del comparador rotuladas **«laboratorio · por fotogramas»** con el motor y su versión; LCP con mediana y máximo; lo no medible con «no medible en p75 real: motivo» (dos usuarios, sin medición de campo; RUM en MVP-2). **Ninguna cifra rotulada «p75»**;
  - las fechas del periodo de uso (D4), las dos valoraciones (FR-081) y la lista de MVP-2 (FR-083). **Enmienda (decisión 30):** las fechas del periodo y las valoraciones se registran cuando ocurra la validación por uso real (30.6), en un PR documental posterior; no bloquean este PR;
  - la tabla **SC-001 a SC-012**, cada uno con su run o su salida. **Enmienda (decisión 30.5):** SC-011 queda visible con el estado «Pendiente · validación por uso real (30.6)»; no es una excepción ni una prueba superada, y queda **fuera** de lo que debe estar superado para cerrar este PR.
  - **SC-008, en dos partes (decisión 31, V10 dividida; F131-28):** la **parte A** (cero importes, notas o tokens en la telemetría, los errores y los registros revisados, T080 y T098, y el bloque G de la sesión de FR-013) cierra la aceptación técnica. La red de V3 y la exportación del gasto ficticio pasan a antes del uso real (decisión 31, precisión del 2 dic 2026). La **parte B** (la exportación con los datos reales de cada fundador, sin datos ajenos) queda «TRASLADADA (decisión 31) — uso real (nivel B)», visible y sin darse por superada.
  - **Enmienda del 29 de noviembre de 2026 (decisión 31).** SC-007 queda «TRASLADADO a B» y SC-010, «TRASLADADO a C», visibles y nunca como superados. Las tablas de FR-030 (S1–S5) y FR-034 (criterios del handoff) quedan con su parte de CI y el estado «TRASLADADA a C» en la humana. Las filas de FR-002 trasladadas quedan «TRASLADADA (decisión 31) a B» o «… a C», con su condición y su responsable.
  - Cumple: FR-002, FR-003, FR-011, FR-030, FR-034, FR-056, FR-083; SC-003, SC-012 y todos los SC salvo SC-011 (aplazado). FR-081 y SC-011 se cumplen en la validación por uso real. **Enmienda (F123-3, F131-11):** tampoco SC-007 (trasladado a B), SC-010 (trasladado a C), la parte de SC-005 en iPhone con el Mac (trasladada a C) ni SC-009 (trasladado a antes del uso con datos reales). Quedan visibles con su estado, fuera de lo que debe estar superado para cerrar este PR.
  - Quién: agente del PR C, con las salidas que da el gestor. Depende de: T097–T099, T101 y T102 (evidencias de aceptación técnica). **Enmienda (decisión 31, precisión del 1 dic 2026):** de T098, T099, T101 y T102; T097 no, y T099a queda sin objeto (decisión 31, segunda precisión del 1 dic 2026). SC-009 queda «TRASLADADO · antes del uso con datos reales».
  - Evidencia: revisión.
  - **Hecho (2 dic 2026; T107):** inventario, CWV, SC y recuento §4 sin filas abiertas ni «necesita ejecución». GoalStack D3 (004-T054, SC-003 y la fila de la 004) queda cerrada con la EXCEPCIÓN APROBADA del 2 dic 2026 («Excepción + MVP-2 (Recomendado)») y su fila en la lista de MVP-2. *Constancia:* el mismo día decía «abierta solo por GoalStack D3», con «Corregirlo antes» y un PR de código pendiente; los fundadores sustituyeron esa decisión.
  - Terminado cuando: ninguna fila queda abierta ni sin salida, salvo SC-011 con su estado «Pendiente · validación por uso real (30.6)», SC-007, SC-010 y la parte de SC-005 en iPhone con su estado «TRASLADADO a B» o «… a C» (F123-3), y SC-009 con «TRASLADADO · antes del uso con datos reales» (F131-11). Las filas de 002-T097 quedan «TRASLADADA (decisión 31) — antes del uso real», con la parte aplicable de FR-004 (T009) resuelta (F131-6). FR-002 y SC-003 sin filas abiertas.

- [x] T104 [P] `states-matrix.md` **final**: cada celda con su prueba en verde en el candidato (T071, T072) o su captura, y los «no aplica» con motivo. **Enmienda (decisión 31, precisión del 2 dic 2026; F132-1):** o «TRASLADADA (decisión 31) — antes del uso real», con su procedimiento V16 (T104a). **Hecho (2 dic 2026; T107):** las 15 celdas «se añade en T019», prueba; de las 8 «solo @sweep», 1 «prueba (sweep)» (Análisis con datos extremos, run 46200960499) y 7 trasladadas a V16; salida en `states-matrix.md`, «Cierre (T104)»
  - Cumple: FR-041.
  - Quién: agente. Depende de: T074.
  - Evidencia: revisión.
  - Terminado cuando: cero celdas sin cobertura. **Enmienda (F132-1):** cero celdas sin dueño: cada una con su prueba, su captura, «no aplica» con motivo o trasladada a V16 (T104a).

- [x] T104a **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026, por aplicación del literal «todas esas comprobaciones»; F132-1, F132-2): **V16 · estados extremos en `juntia-dev`**, las siete celdas de FR-041 que T104 trasladó (datos extremos en Inicio · Nosotros, Balance, Plan, Metas y la meta inmersiva, y textos largos en Inicio · Nosotros y Balance), con el protocolo de `contracts/human-verifications.md`, V16. Nunca en producción **Hecha (15 dic 2026; decisión 49, P1, variante b):** en el arnés local, sin Supabase, sobre `e2e268a4`, con la equivalencia por archivo desde `4c1aab9` (dependencias compartidas incluidas) y las siete celdas repetidas: 6 en PASS y la celda 5 con un fallo no crítico (D1, el `Segmented` de `goal-history.tsx:69`), a la lista de MVP-2; sin fallos críticos. 44 capturas en `evidence/v16/`; salida en `evidence.md`, «Antes del uso con datos reales». Sustituye al #177. **Equivalencia con el SHA definitivo `1cbee116` (16 dic 2026):** cambian 35 archivos de la clausura, entre ellos el marco común, así que se repitieron las siete celdas en el arnés, con el mismo resultado (6 PASS y el mismo D1 no crítico); las 44 capturas de `evidence/v16/` son ahora las de `1cbee116`. `1cbee116` es provisional (regresiones de movimiento de V3, 16 dic 2026), y también `dd62fd79` (#210). **Equivalencia con el SHA definitivo `3aa0f5ed` (#211; 17 dic 2026):** cambian 15 archivos de la clausura, todos de hojas y diálogos; solo la celda 5 está afectada, y repetida da el mismo resultado (D1 no crítico). **Con el SHA definitivo `5ccaded4` (#212; 17 dic 2026):** cambian 3 archivos de la clausura; solo la celda 5 está afectada, y repetida da el mismo resultado. Las 44 capturas son las de `5ccaded4`. Después, el pase de Impeccable dio 1 BLOQUEA: `5ccaded4` es provisional. **Con el SHA definitivo `e8d7a56f` (#213; 17 dic 2026):** la celda 5, la única afectada, repetida da el mismo resultado, y las 44 capturas son idénticas byte a byte a las de `5ccaded4`. **Con el SHA definitivo `b192acd5` (#214; 17 dic 2026):** ninguna celda está afectada, y las 44 capturas son idénticas byte a byte a las de `e8d7a56f`. **Con el SHA definitivo `ac642ee3` (#215; 21 dic 2026):** cambian 2 archivos de la clausura, que son metadatos del `<head>`, y además `sw.js`. Ninguna celda está afectada. **Con el SHA definitivo `dca630a2` (#216; 21 dic 2026):** las celdas 1, 3 y 6 están afectadas por la categoría «Domicilios»; se repitieron con ella en los datos y siguen en PASS. *22 dic 2026:* `dca630a2` pasa a provisional; con el merge del arreglo del teclado (decisión 57) se evalúa otra vez. **Con el SHA definitivo `f35cbff2` (#217; 22 dic 2026):** solo la celda 5 usa lo que cambia; repetida, da el mismo resultado. *Constancia:* el lugar era `juntia-dev`, con sus migraciones iguales a producción; la 49 (P1) lo cambia por el arnés local y la equivalencia por archivo
  - Cumple: FR-041.
  - Quién: un agente ejecuta; el gestor revisa y registra. Depende de: el despliegue que se vaya a usar con datos reales, con Planes y sus migraciones (30.6), y `juntia-dev` con las mismas migraciones que producción. **Efectivo (decisión 49, P1, variante b):** sin `juntia-dev` ni Supabase. Depende del SHA que se vaya a usar con datos reales, en el arnés local de la decisión 48, con la equivalencia por archivo, incluidas las dependencias compartidas, frente a la corrida anterior. Si un PR posterior cambia el código de una celda o una dependencia compartida, se repiten con el arnés solo las celdas afectadas.
  - Evidencia: capturas PNG por celda a 390 y 1440 px, en claro y en oscuro, con el SHA y las migraciones de `juntia-dev`. **Efectivo (P1):** capturas del arnés local con el SHA y la tabla de equivalencia por archivo; sin lista de migraciones, porque no hay base de datos.
  - Terminado cuando: cada una de las siete celdas está en PASS o con su fallo registrado, en la fila V16 de `evidence.md`, «Antes del uso con datos reales». Es precondición de T094. Un **fallo crítico** —«un defecto de dinero, privacidad, pérdida de datos o accesibilidad básica» (spec, Q10; maestro §12.4)— **impide empezar el uso real**: T094 no se cumple hasta que se corrija y V16 se repita en esa celda. Los **no críticos** se clasifican con las reglas existentes (defecto o funcionalidad nueva, como en T011) y se registran en la lista de MVP-2 (T101), que los recibe «cuando ocurra» (F132-7).

- [x] T105 [P] [release-checklist.md](release-checklist.md) con **todas las casillas marcadas** y su evidencia (enlace a `evidence.md`, a `evidence/` o la salida resumida), la cabecera llena (commit, etiqueta, despliegue) y la tabla de firmas con rol y fecha. Las firmas se quedan con los fundadores
  - Cumple: FR-062, FR-065, FR-066, FR-067, FR-069.
  - Quién: agente; firman el gestor y un fundador. Depende de: T097–T099 y T099a. **Enmienda (decisión 31, precisión del 1 dic 2026):** de T098 y T099; T099a queda sin objeto (decisión 31, segunda precisión del 1 dic 2026) y la restauración real ya no es una casilla de la checklist.
  - Evidencia: revisión.
  - Terminado cuando: no queda ninguna casilla vacía. **Enmienda (F123-6):** la casilla de los requisitos públicos de §7 acredita su **traslado al nivel C**, con condición y responsable, no su ejecución.
  - **Hecho (2 dic 2026; T107):** ninguna casilla vacía: §1, §2, §4, §5, §6, §7 y §8 marcadas con su evidencia; §3 y las casillas trasladadas quedan como constancia, «TRASLADADA (decisión 31)», sin marcar como superadas. Cabecera llena (`2a99a3e`, `mvp-1-2026-11-29`, despliegue de T076). Firmas preparadas con rol y fecha, que se rellenan en T108.

- [x] T106 **Comprobación de privacidad y formato** (regla 8): `git diff --name-only main` del PR solo lista `.md`, `.png` y `.txt` bajo `specs/005-gate-mvp-1/`; ninguna captura de producción sin anonimizar; ningún `.mov`, `.mp4`, nombre identificable, correo, token ni texto de aprobación
  - Cumple: regla 8 (F85-6); `AGENTS.md` 15a.
  - Quién: agente; lo confirma el gestor. Depende de: T103–T105.
  - Evidencia: revisión.
  - Terminado cuando: la comprobación está en la descripción del PR. **Excepciones documentales acotadas del #132 (F132-9):** `docs/JUNTIA_MASTER.md` (decisión 31 y el estado de P0-3), `specs/004-presupuestos-y-metas/evidence.md` (el bloque de 004-T084 y la nota de cierre de 004-T085) y `specs/004-presupuestos-y-metas/tasks.md` (la nota de 004-T085). **Ampliación (005-T103, 2 dic 2026):** `specs/004-presupuestos-y-metas/evidence.md` (las filas de la tabla de §T083: GoalStack, privacidad, umbrales, presupuesto de `e2e`, barrido, revisión visual y salida interna); `specs/003-pareja-y-balances/evidence.md` (la nota de cierre de T074 y la sección «Cierre de los `[V]` (003-T072)»); `specs/003-pareja-y-balances/tasks.md` (la nota de T074); `specs/002-cuentas-y-gastos-privados/evidence.md` y `tasks.md` (la nota de cierre de T105). Nada más fuera de la spec 005.
  - **Hecho (2 dic 2026; T107):** `git diff --name-only main` lista 14 archivos, todos `.md`: los de la spec 005 y las excepciones acotadas de arriba. Sin capturas, rutas locales, correos, tokens, identificadores de proyecto ni URL de despliegue (búsqueda sobre las líneas añadidas). La comprobación está en la descripción del PR.

- [x] T107 [P] Marcar las casillas de **este** `tasks.md` que estén hechas, con su salida en `evidence.md` (la lección de la 004: 0 de 89 marcadas, fila 13 de la spec)
  - Cumple: FR-003.
  - Quién: agente. Depende de: T103.
  - Evidencia: revisión.
  - Terminado cuando: las casillas coinciden con la evidencia.
  - **Hecho (2 dic 2026):** 48 casillas de T010–T069 marcadas, más T001, T053 y T105 en este PR, cada una con su salida. Las condicionales sin activar (T047, T048, T064 y T066) llevan su nota y quedan sin marcar. Las trasladadas por la decisión 31 (T002, T004–T008, T058, T062, T063, T070, T075 y las de los niveles B, C y «antes del uso real») quedan sin marcar. T051 y T052 se marcaron por equivalencia y T067 con la aprobación de los fundadores (2 dic 2026). T054, con la revisión de los fundadores («OK, las capturas están bien»). **Sin marcar:** T108 y T109.

- [x] T108 **Humana (fundadores)**: aprobar el PR C; el gestor pide el merge a la dueña. No lanza CI
  - Cumple: FR-069. **Enmienda (decisión 30):** FR-081 pasa a la validación por uso real.
  - Quién: los dos; el gestor. Depende de: T103–T107 (evidencias de aceptación técnica).
  - Evidencia: revisión (el merge).
  - Terminado cuando: el PR C está en `main`.
  - *Constancia histórica (antes del merge del PR C):* **Aprobación (2 dic 2026), sin marcar:** a la pregunta «¿ustedes firman la checklist del gate y aprueban el PR C para que la dueña lo mergee?», los fundadores respondieron «Sí, firmamos y aprobamos». Las firmas están en la [checklist](release-checklist.md), «Firmas». La casilla seguía sin marcar porque su criterio exige el merge. *Fin de la constancia.*
  - **Hecho (2 dic 2026; PR de T109):** el PR C (#132) está en `main`, merge `f99d99d`. GPT dio GO definitivo en la ronda 5 (`52f5695`; F132-1 a F132-10 cerrados).

---

## Phase 9: Declaración de MVP-1 (paso 9, fuera de esta spec)

- [ ] T109 **Humana (gestor; los fundadores aprueban)**: el **PR documental de declaración** (la **aceptación técnica** de MVP-1, decisión 30.5; no espera a T094–T096 ni a T100) actualiza el estado del maestro, de `AGENTS.md` y de `CLAUDE.md` («MVP-1 declarado»), **solo si** los dos aprueban, no queda ningún fallo crítico abierto y la tabla de FR-002 no tiene filas abiertas. Toca `AGENTS.md` y `CLAUDE.md`, así que **lanza CI a propósito** (`AGENTS.md` 15a). **Enmienda (decisión 30):** el PR deja escrito que la **validación por uso real sigue pendiente** (30.6), con su condición de inicio. **Enmienda (decisión 31):** la declaración es una **aceptación técnica para uso privado**, no una autorización para abrir Juntia al público (31.6). Exige el nivel A completo, sin filas abiertas en FR-002 (las «TRASLADADA (decisión 31)» no cuentan como abiertas). El PR deja escrito lo que sigue pendiente en B (con la condición de la 30.6) y en C (si los fundadores deciden abrir). **Enmienda (decisión 31, precisión del 1 dic 2026):** deja escrito también que la **restauración real** (V14, T097), con su copia, sigue **pendiente antes del uso con datos reales**. **Enmienda (decisión 31, segunda precisión del 1 dic 2026):** y que la sesión de FR-013 se hizo en `juntia-dev` con un build de producción, revisando los registros del servidor de la app y no las líneas propias de Vercel en producción, que se revisan en la repetición de los 7 días. Con su merge pueden mergearse los PR de código de Planes y desplegarse (31.7); sus PR solo de documentos (Plan y Tasks) pueden mergearse antes. **Enmienda (decisión 31, precisión del 2 dic 2026):** no depende de T081, T089, T090 ni T091; deja escrito que V3, V10 (parte A), V11 y V12 siguen pendientes antes del uso real, con T079 y V14
  - Cumple: FR-082.
  - Quién: gestor; los dos. Depende de: T108 y las condiciones de la aceptación técnica (maestro, decisión 30.5).
  - Evidencia: revisión (el merge de ese PR).
  - Terminado cuando: el PR está en `main`.
  - **Aprobación de los fundadores (2 dic 2026; F133-4):** a la pregunta «T109 pide que ustedes dos aprueben la declaración de MVP-1 (aceptación técnica, nivel A, para uso privado; nada de antes del uso real, B ni C se da por superado). ¿Aprueban declarar MVP-1?», respondieron, literal: «Sí, aprobamos». Es distinta de las firmas de T108 y de la revisión adversarial. La casilla sigue sin marcar hasta el merge de este PR.

---

## Decisiones de los fundadores sobre el desglose

Dos puntos del desglose obligaban a decidir algo que la spec, el plan y sus contratos no decidían. Se presentaron como `[NECESITA DECISIÓN]` y **los fundadores aprobaron las dos recomendaciones el 18 de noviembre de 2026** («Sí, N1 y N2», Alejandro, comunicado por el gestor). Cada punto conserva su contexto y sus opciones como historia.

### N1 · ¿Cómo llega `allocations_check_sum` a la nota de ADR-007 y ADR-013 si hace falta suspenderlo?

- **Decidido** (fundadores, 18 nov 2026): opción **(a)**, con **(b)** como respaldo. El PR A corre pronto el caso 1 de T039 contra `juntia-dev` y comunica el resultado (T042); el gestor lo escribe en la nota de 004-T085. Si 004-T085 ya se mergeó, un PR documental corto añade el nombre antes de marcar listo el PR A. Lo aplican T003, T039, T042 y T050.

- **Contexto:** el contrato del borrado (§1) dice que, si el trigger diferido `allocations_check_sum` rechaza un borrado completo, se añade por nombre a la lista de triggers suspendidos «y a la nota de T085, en el mismo PR A». Pero con D1 el PR A **no se mergea hasta que 004-T085 esté mergeado**: cuando el PR A lo descubra, la nota de 004-T085 ya puede estar en `main` sin ese trigger. Además, `allocations_check_sum` no es un trigger de solo inserción, que es lo que D2 decidió suspender: es una comprobación diferida de que las asignaciones suman el gasto. Y una nota de ADR no se cambia dentro de un PR de código (`AGENTS.md` 17).
- **Opciones:**
  - (a) **Averiguarlo antes de redactar 004-T085.** El agente del PR A corre pronto el caso 1 de T039 contra `juntia-dev` (D1 permite el borrador) y comunica el resultado (T042); el gestor escribe en la fila 19 de 004-T085 la lista con o sin `allocations_check_sum`.
  - (b) **Un PR documental corto** que añade el nombre a la nota después de 004-T085 y antes de marcar listo el PR A.
  - (c) **El PR A edita la nota** (un `.md` de `docs/adr/`) con la aprobación expresa de los fundadores en su revisión.
- **Recomendación (aceptada): (a), con (b) como respaldo** si 004-T085 se mergea antes de tener el resultado. Mantiene la nota completa en una sola reconciliación y el PR de código sin cambios de ADR. (c) mezcla una nota de ADR con código.

### N2 · ¿Cómo recorren los fundadores la cuenta de listas largas de `juntia-dev`?

- **Decidido** (fundadores, 18 nov 2026): opción **(a)**. Capturas a 390 y 1440 tomadas por el gestor con la app local contra `juntia-dev`, más las del arnés del runner; los fundadores las revisan. Lo aplican T027 y T054.

- **Contexto:** research R7 dice que `seed-long-lists.mjs` crea la cuenta en `juntia-dev` «para que los fundadores la recorran con su teléfono». Pero `juntia-dev` no tiene un despliegue propio: la app se usa contra él solo en desarrollo, en local (decisión 17). FR-043 pide como evidencia «capturas más la integración existente de más de 500 filas», no un recorrido en el teléfono.
- **Opciones:**
  - (a) **Capturas, sin teléfono.** El gestor hace las capturas a 390 y 1440 con la app local contra `juntia-dev` (T054) y el arnés del runner deja las suyas (T027); los fundadores las revisan.
  - (b) **Teléfono en la red local.** Un fundador sirve la app local contra `juntia-dev` en su red (`next dev` escuchando en la red) y los dos la abren en su iPhone.
  - (c) **Un despliegue de preview de Vercel contra `juntia-dev`.** Es configuración nueva en Vercel (variables de un entorno de preview), que hace la dueña.
- **Recomendación (aceptada): (a).** Cumple FR-043 tal como está escrito, no toca Vercel ni la red de nadie, y las listas largas en el teléfono real ya las ve cada fundador con su uso diario a escala real. (b) es razonable si los fundadores quieren el recorrido táctil.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 0**: T001 abre el borrador del PR A; T002 → T003 abren la marca de listo del PR A (T050). **Enmienda (004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24):** T002 pasa al nivel B y ya no forma parte de la cadena; T003 depende solo de T042 y registra el traslado de 004-T084. *Histórico:* T002 → T003.
- **Phase 0b**: independiente del PR A; puede ir antes o a la vez (D1). Alimenta el PR B.
- **Phase 1 (PR A)**: después de T001. Se mergea solo tras T002 y T003. *(Histórico: el PR A se mergeó el 18 nov 2026, antes de lo que decía D1, decisión 25.2; desde el 1 dic 2026, T002 es del nivel B.)*
- **Phase 2**: después del merge del PR A. T053 puede hacerse en cualquier momento después.
- **Phase 3 (PR B)**: después de las fases 0b y 2.
- **Phase 4**: después del último PR de código. Sus tres runs, en serie.
- **Phase 5 → 6 → 7 → 8 → 9**, en orden. Un fallo crítico en cualquier día de 7 activa T096 (que depende de T094), vuelve a 3 y a 4 completo, y repite T094 y T095 (D4; F86-1).
- **Enmienda del 25 de noviembre de 2026 (maestro, decisión 30).** Desde el paso 6 hay dos ramas:
  - **Aceptación técnica:** Phase 5 → 6 → T097, T098, T099 y T102 → T101 → Phase 8 (T103–T108) → Phase 9 (T109). No depende de T094–T096 ni de T100.
  - **Enmienda del 29 de noviembre de 2026 (decisión 31), corregida por F123-2 y F131-12:** la aceptación técnica efectiva es: Phase 5 (T076–T078a, T080) + la parte A de T092 → T098 y T099 → T101 + Phase 8 (PR C) + Phase 9 (T109), con T102 (decisión 31, precisión del 2 dic 2026; T081 y T089–T091 pasan a antes del uso real). *Histórico (hasta el 2 dic 2026):* Phase 5 (con T078a) + T081 + T089–T092 → T098 y T099 → T101 + Phase 8 (PR C) + Phase 9 (T109), con T102. *Histórico:* antes iban también T097 y T099a entre T099 y T101; Phase 5 + T081 + T089–T092 → T098 y T099 → T101 + Phase 8 (PR C) + Phase 9 (T109), con T102. T082–T088 y T093 salen de ella: T083, T085, T086 y T093 van con T095 (nivel B), y T075, T082, T084, T087 y T088, al gate de apertura al público (nivel C). T004 y T005 van con T095 (nivel B; precisión de los fundadores del 29–30 nov 2026), y T070, si hace falta, fuera del periodo congelado (F124-2).
  - **Validación por uso real**, aplazada (30.6): T094 → T095 → T100, con T096 si hay un fallo crítico (25.5), y su resultado en un PR documental posterior. Empieza después de la declaración, cuando Planes, Recurrentes y calendario y el Presupuesto integral v1 estén aceptados y en producción (30.6; desde el 2 dic 2026, también Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios, decisión 32), con el escenario humano completo de §4 como precondición de T094 (30.7).

### User Story Dependencies

- **US1** (dinero y privacidad): PR A (T013–T017), paso 4 (T071), sondas (T077, T078, T080), registros (T098).
- **US2** (humo de release): PR A (T021, T022, T036), paso 4 (T073), paso 6 (T081), etiqueta (T076).
- **US3** (S1–S5): paso 0b (T004–T006, T008), PR B (T058, T062, T063), paso 6 (T082, T084–T086).
- **US4** (anchos, estados, listas): PR A (T018–T020, T027, T028), pasos 2 y 4 (T051, T054, T072), PR B (T056, T060, T064).
- **US5** (rendimiento): PR A (T023–T026, T029–T034), punto de control (T045–T049), paso 4 (T073), Mac (T087, T088), US-12 (T093).
- **US6** (recuperación): PR A (T039–T041), ensayo (T053), PR B (T057, T061), pasos 5–7 (T079, T089–T091, T097, T099).
- **US7** (aprobación): pasos 6–9 (T092, T095, T100, T101, T109). **Enmienda (decisión 30):** la declaración usa T092 (según la 30.7), T101 y T109; T095 y T100 son de la validación por uso real, aplazada.

### Dentro del PR A

Grupos 1A–1F en paralelo entre sí (archivos distintos; `juntia-dev` por turnos) → 1G en serie. Dentro de 1D, 1E y 1F: la prueba primero y en rojo (T029, T035, T039).

### Parallel Opportunities

- **Paso 0b:** T004, T006, T007, T008, T009 y T010, el mismo día y en cualquier orden.
- **PR A:** T012, T013, T015, T016, T018, T021, T022, T029, T031, T035 y T038 desde el primer día; después, T024–T028.
- **PR B:** las pruebas T056–T058 (T059, solo si sus archivos no coinciden con los de esas).
- **Paso 5:** T077, T078 y T080. **Paso 6:** T081, T083–T086, T089 y T090. **Paso 7:** T098 y T099.
- **PR C:** T104, T105 y T107; T106 después de T103–T105.

## Parallel Example: arranque del PR A

```bash
Task: "T013 Test de dominio US-08 en src/domain/allocations/allocations.test.ts"
Task: "T015 Test de componentes US-21 en src/features/goals/goals.test.tsx"
Task: "T016 Tests de componentes US-13 en src/features/{auth,expenses,home,couple}/"
Task: "T029 Test del comparador en tests/cls-frames.test.ts"
Task: "T031 Grabador en scripts/cls-frames/recorder.js"
Task: "T035 Test del workflow en tests/ci-workflow.test.ts"
```

## Implementation Strategy

### Tres PR (Q1, opción a) y los pasos humanos

| Paso | Fase | Tareas | Número de tareas | Quién, sobre todo |
| --- | --- | --- | --- | --- |
| 0 · Entrada al gate | Phase 0 | T001–T003 | 3 | Fundadores; gestor |
| 0b · Mediciones en producción | Phase 0b | T004–T011 | 8 | Fundadores; gestor |
| 1 · PR A | Phase 1 | T012–T050 | 39 | Agente; gestor (T045, T050); fundadores si T048 |
| 2 · Barrido y laboratorio | Phase 2 | T051–T055 | 5 | Gestor |
| 3 · PR B | Phase 3 | T056–T070 | 15 | Agente; fundadores (T067, T070); gestor (T069) |
| 4 · Candidato | Phase 4 | T071–T075 | 5 | Gestor |
| 5 · Despliegue y sondas | Phase 5 | T076–T080 | 5 | La dueña; gestor; fundador con gpg |
| 6 · Verificaciones en producción | Phase 6 | T081–T093 | 13 | Fundadores; gestor |
| 7 · Siete días de uso (partida por la decisión 30: ver Phase 7) | Phase 7 | T094–T102 | 9 | Fundadores; gestor |
| 8 · PR C | Phase 8 | T103–T108 | 6 | Agente; fundadores |
| 9 · Declaración | Phase 9 | T109 | 1 | Gestor; fundadores |
| **Total** | | **T001–T109** | **109** | |

De las 109, son **condicionales** T046–T048, T058, T062–T064, T066, T070 y T096: solo se ejecutan si se cumple su condición.

### Costo de CI esperado por paso

Estimaciones del plan («Presupuesto de CI por PR» y «Minutos de Actions de P0-4») y de [contracts/ci.md](contracts/ci.md) («Coste por lanzamiento completo»), repartidas por paso. Las mide cada run; un tramo de más de 600 s se parte (regla 5).

| Paso | Qué gasta | Minutos facturados (estimación) |
| --- | --- | --- |
| 0 | 004-T085 es solo `.md` | 0 |
| 0b | Nada | 0 |
| 1 · PR A | Gate del PR A (≈ 30) + `release` completo del punto de control, que calibra el comparador (≈ 145–155) + `inputs-guard` (1) + parciales de T047 si un motor falla (dentro de la partida de parciales) | **≈ 176–186** |
| 2 | Barrido (≈ 10) + `release` parcial solo si el commit mergeado no es el del punto de control (I6, partida de parciales) | **≈ 10** (+ parcial si aplica) |
| 3 · PR B | Uno o dos gates (≈ 30–60) + `release` parcial de los tramos afectados (≈ 20–60) | **≈ 50–120** |
| 4 · Candidato | Run completo (≈ 30) + barrido (≈ 10) + `release` completo (≈ 145–155) + `inputs-guard` (≈ 3) | **≈ 188–198** |
| 5–7 | Nada (salvo un fallo crítico, que repite los pasos 3 y 4: ≈ 240–320 más) | 0 |
| 8 · PR C | Solo `.md`, `.png` y `.txt` bajo `specs/` | 0 |
| 9 · Declaración | Un gate (toca `AGENTS.md` y `CLAUDE.md`); fuera de esta spec | ≈ 30 |
| **Total de P0-4 (pasos 0–8)** | | **≈ 425–520**, unos 21–26 % de los 2.000 minutos del mes, como el plan |

Este PR, como el del plan, no gasta minutos.

### Qué no se hace en ningún punto

- No se añaden specs E2E, migraciones, dependencias ni pantallas.
- No se sube ningún presupuesto de job por una medición; no se quitan cargas para que un tramo quepa.
- No se lanzan dos `workflow_dispatch` a la vez sobre la misma rama.
- No se añaden disparadores `schedule` ni `push` al workflow.
- No se ejecuta el borrado contra producción.
- No se suben clips de vídeo ni capturas de producción sin anonimizar.
- No se precarga un contexto desde el otro.

## Notes

- Las tareas citan la spec por FR, SC y US; el plan por paso y sección; los contratos por sección; las correcciones de la revisión por su número F85-n.
- Un commit por tarea o por grupo lógico; mensajes en inglés.

---

## Anexo A — Auditoría de las tareas de test (ADR-012 §4)

| Tareas | Archivo | Capa | Qué cubre | Por qué esa capa |
| --- | --- | --- | --- | --- |
| T013 | `src/domain/allocations/allocations.test.ts` | Dominio | US-08 literal | Aritmética pura (ADR-011 fila 1) |
| T014 | `tests/integration/money-us08.test.ts` | Integración | US-08 leído de la vista en una sentencia | La vista agrega en la base: el dominio puede acertar y la vista contar doble |
| T015, T016, T057, T058 | `src/features/**.test.tsx` | Componentes | Etiquetas de US-21, «nunca se exige presupuesto» (US-13), copy de eliminación, transición de contexto | «Se presenta»: lo ve el render, no hace falta navegador (fila 5) |
| T019 | `tests/a11y/route-registry.ts` | Accesibilidad, nivel ligero | Estados de FR-041 | Fila 16 de ADR-011; decisión 21 |
| T020, T056 | `tests/a11y/routes.a11y.ts` (`@sweep`) | Barrido | 200 %, raíz a 1440, 768 px con monto, foco por URL | Geometría real: jsdom no calcula diseño |
| T021 | `tests/e2e/goals.e2e.ts` | E2E (existente) | `skip` fuera de Chromium | Sin coste; el gesto real va al iPhone (FR-070) |
| T022 | `tests/playwright-projects.test.ts` | Unidad | Proyectos del gate fuera de WebKit y Firefox | Configuración, sin red |
| T037 | `tests/ci-command.test.ts` | Unidad | Presupuesto de `release` | Configuración, sin red |
| T028 | `tests/dev-target-tools.test.ts` | Unidad | Guardia de la siembra de `juntia-dev` | Infraestructura de pruebas |
| T029, T034 | `tests/cls-frames.test.ts` | Unidad (proyecto `components`) | Regla del comparador y «sin texto» | Función pura con fotogramas sintéticos y una fixture real |
| T035 | `tests/ci-workflow.test.ts` | Unidad | `if` y `needs` del workflow en 18 casos | Evaluación del YAML sin lanzar CI |
| T039 | `tests/integration/account-deletion.test.ts` | Integración | Borrado en fases, fallos de Auth, manifiesto, cierre, bloqueo | Necesita la base real, sus triggers, sus FK y un Auth que falle |
| T023–T027, T032, T033 | `tests/evidence/*.capture.ts` | Laboratorio (job `release`) | CLS, LCP, INP, GoalStack, listas largas, comparador | Necesitan CPU emulada, muchas cargas u otro motor (research R2, regla 3); no son del gate (FR-093) |

**No hay tests redundantes.** US-08 está en dos capas porque cada una detecta un fallo distinto (la aritmética y la agregación de la vista), como pide FR-012. US-11 no recibe prueba: la cubre `01_privileges`. El paginador de más de 500 filas no se duplica (T027).

---

## Anexo B — Trazabilidad y consistencia

Pasada hecha a mano en lugar de `speckit-analyze`: todo requisito y criterio tiene al menos una tarea, ninguna tarea carece de respaldo y la terminología coincide.

### B.1 Requisitos funcionales

| FR | Tareas |
| --- | --- |
| FR-001 | T001, T003, T050 (T002, al nivel B desde el 1 dic 2026; 004-T084 en el nivel B, decisión de los fundadores del 1 dic 2026; F131-24) |
| FR-002 | T010, T017, T102, T103 |
| FR-003 | T010, T017, T103, T107 |
| FR-004 | T009 |
| FR-010 | T071 |
| FR-011 | T017, T103 |
| FR-012 | T013, T014, T015, T016 |
| FR-013 | T080, T081, T098 |
| FR-014 | T077 |
| FR-015 | T078, T078a (desde el 1 dic 2026, F131-5), T079 |
| FR-020 | T021, T022, T036, T045, T071, T073 |
| FR-021 | T081 |
| FR-022 | T076 |
| FR-030 | T006, T082, T103 |
| FR-031 | T006, T071, T082 |
| FR-032 | T004, T005, T058, T062, T063, T070 |
| FR-033 | T082 |
| FR-034 | T082, T103 |
| FR-040 | T020, T051, T072 |
| FR-041 | T018, T019, T104 |
| FR-042 | T020, T051, T056, T060, T072 |
| FR-043 | T027, T028, T036, T054, T073 |
| FR-044 | T007, T083 |
| FR-045 | T018, T072, T082 |
| FR-046 | T020, T051, T072, T082 |
| FR-050 | T023, T036, T045, T049, T073 |
| FR-051 | T029–T034, T045–T049, T073 |
| FR-052 | T025, T036, T045, T073 |
| FR-053 | T026, T036, T045, T055, T065, T073 |
| FR-054 | T024, T036, T045, T073 |
| FR-055 | T093 |
| FR-056 | T012, T103 |
| FR-060 | T089 |
| FR-061 | T097 (condición previa al uso con datos reales; decisión 31, precisión del 1 dic 2026) |
| FR-062 | T079, T097, T105 |
| FR-063 | T090 |
| FR-064 | T091 |
| FR-065 | T097, T105; regla 9 |
| FR-066 | T105 |
| FR-067 | T039, T040, T041, T042, T053, T057, T061, T067, T105 |
| FR-068 | T099 |
| FR-069 | T105, T108 |
| FR-070 | T008, T084, T085, T093 |
| FR-071 | T031, T034, T075, T087, T088, T102 |
| FR-072 | T086 |
| FR-080 | T092, T094, T095 |
| FR-081 | T094, T100, T103 |
| FR-082 | T096, T109 |
| FR-083 | T011, T055, T096, T101, T103 |
| FR-090 | T021; regla 6 |
| FR-091 | T014, T019, T039; regla 2 |
| FR-092 | T035, T036, T072, T073; regla 3 |
| FR-093 | T022, T032, T035, T036, T038 |
| FR-094 | T056–T059, T065, T069 |
| FR-095 | T019, T037, T050, T069; regla 5 |

**Todos los FR tienen al menos una tarea.** **Nota (decisión 31):** FR-030, FR-033, FR-071 (Mac y Android) y la parte de VoiceOver y contraste de FR-070 son del nivel C. FR-032, FR-044, FR-055, FR-072 y el resto de FR-070 son del nivel B (FR-032, por precisión de los fundadores del 29–30 nov 2026). Sus tareas no cambian de número. T099a se añade a FR-067 y FR-062 (sin objeto desde la segunda precisión del 1 dic 2026).

### B.2 Criterios de éxito

| SC | Tareas |
| --- | --- |
| SC-001 | T013, T014, T071 |
| SC-002 | T073 |
| SC-003 | T010, T102, T103 |
| SC-004 | T072 |
| SC-005 | T023, T029–T034, T073, T088 |
| SC-006 | T025, T073 |
| SC-007 | T093 |
| SC-008 | T053, T080, T081, T089, T098 |
| SC-009 | T097 (condición previa al uso con datos reales; decisión 31, precisión del 1 dic 2026) |
| SC-010 | T006, T082 |
| SC-011 | T100 |
| SC-012 | T024, T103 |

**Todos los SC tienen al menos una tarea.** **Nota (decisión 31):** SC-007 es del nivel B y SC-010, del nivel C. De SC-005, T088 es del nivel C.

### B.3 Tareas sin respaldo

Ninguna. Las que no citan un FR tienen su origen:

- T001: prerrequisito de la decisión 18.
- T011, T055: triage del plan (pasos 0b y 2).
- T012, T043, T049: `evidence.md`, que el plan asigna al PR A.
- T044, T068: reglas 2 y 3 (`AGENTS.md` 15 y 15a).
- T046: F85-7. T066: decisión del plan condicionada a la medición del barrido.
- T075: riesgo del Mac prestado (plan, «Riesgos»).
- T094, T096: D4.

### B.4 Terminología

Coinciden en spec, plan, research, contratos y tasks: `release`, `release_lab`, `release_legs`, `inputs-guard`, los 17 tramos por su nombre, `@sweep`, `e2e-webkit`, `evidence-webkit`, `evidence-firefox`, «laboratorio · por fotogramas», `window.__clsFrames`, las fases `planned → locked → data_deleted → auth_deleted → verified` (y `aborted`), `deletion-<id>.json` y `.state.json`, `confirmations[]`, `mvp-1-YYYY-MM-DD`, V1–V15, F02, F13, D1–D4 y Q1–Q12.

### B.5 Hallazgos

Ninguno exige cambiar la spec ni el plan. Tres diferencias entre documentos, resueltas con las interpretaciones:

1. **Número de pruebas del borrado:** «siete» en la tabla del PR A del plan, once en el contrato §6 → I1 (once).
2. **Nombre de la etiqueta:** la celda del paso 5 del plan dice «`db-prod-*` o `release-mvp-1-*`»; R13 y la checklist dicen `mvp-1-YYYY-MM-DD` → I4.
3. **Proyecto de Vitest del comparador:** el plan dice «`domain` o el de `scripts/`»; la configuración ya lo recoge en `components` → I2.

Y dos puntos que obligaban a decidir, N1 y N2, ya decididos por los fundadores el 18 de noviembre de 2026 (opción a en los dos; en N1, con b de respaldo): [Decisiones de los fundadores sobre el desglose](#decisiones-de-los-fundadores-sobre-el-desglose).
