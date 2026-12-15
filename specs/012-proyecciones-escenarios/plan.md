# Implementation Plan: 012 · Proyecciones y escenarios

**Branch**: `claude/012-proyecciones-docs-64bd77` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-13 | **Spec**: [spec.md](spec.md)

**Input**: la spec, **con Clarify hecho** el 13 de diciembre de 2026 (C-1 a
C-16, todas en (a); decisión 43; [clarify-preguntas.md](clarify-preguntas.md)), y
[ADR-025](../../docs/adr/ADR-025-proyecciones-y-escenarios.md) · Proyecciones y
escenarios, **Propuesto** en este mismo PR. `main` en `cd08925`.

**Status**: Draft — fase Plan, en el mismo PR documental que Specify, Clarify y
Tasks (34.27.6). **Escrito sobre las opciones (a) de Clarify**, que los fundadores
eligieron el 13 de diciembre de 2026 (decisión 43). Nada se implementa hasta el merge
de este PR, la aceptación de ADR-025 y la de la 011 (ADR-012; 28.18, condición
6).

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y ADR-025
> fijan: qué toca cada PR, qué pruebas añade, en qué orden y quién hace cada
> verificación humana. **No reabre** la spec, Clarify ni el ADR. Las decisiones
> locales y reversibles del Plan están en «Decisiones del Plan» (R1 a R11), cada
> una con su alternativa. Se escribe con los criterios proporcionales de la
> 34.27.5, como la 009 a la 011: sin `research.md`, `quickstart.md` ni un
> contrato por capa. En este archivo `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9). **Todos los importes son
> ficticios.**
>
> **Cómo se escribió.** `/speckit-plan` no se puede invocar desde un agente
> (`disable-model-invocation`), como en la 006 a la 011. El contenido se escribió
> a mano con la estructura del Plan de la 011, en el worktree asignado y con
> `speckit_check` y `speckit_scope` en `OK` antes de escribir y después.

## Fase y dependencias

- **La 012 pasa a implementación cuando se mergee este PR, se acepte ADR-025 y
  esté aceptada la 011** (28.18, condición 6). El PR A de la 011 (#191)
  ya está fusionado en `main` (`cd08925`); falta su PR B y su aceptación.
- **Los contratos de la 007 a la 011 no cambian** (28.18, condición 7): esta spec
  lee `recurring_occurrences_between`, las lecturas de metas, `credits_screen`
  con `buildSchedule`, `creditBalanceAt`, `creditSchedule` y `creditShares`,
  `net_worth_screen` con `netWorthShares` e `isSnapshotStale`, y `forecast`,
  `forecastShare`, `tableInstallments`, `b2` y `occurrenceViewerPart` de
  `src/domain/cash-flow/` (ADR-024 §9), tal como estén en `main` al empezar el PR
  A, y no escribe en sus tablas. Si algo de ese contrato cambiara, este Plan se
  revisa.
- **Uso con datos reales.** Por la 36.3, los fundadores completan los siete
  bloques antes de usar Juntia en el día a día. Aun así, **la migración de esta
  spec sigue la 32.4**: copia previa real y el «sí» de un fundador, o la
  excepción que un fundador autorice por escrito en ese momento, como en la
  41.2. Con C-10 y C-13 en (a) hay cuatro tablas nuevas.
- **Lo pendiente de P0 en los niveles B y C** (maestro §15.1) no bloquea este
  slice ni se da por superado.
- **Congelación de despliegues del nivel B.** Si rige una (25.5, 30.6), el PR A y
  el PR B no se despliegan ni se mergean a `main` mientras dure, salvo excepción
  expresa de los fundadores.
- **Aceptación de ADR-025.** Con el GO definitivo de GPT, en este mismo PR y
  **antes del merge**; el gestor lo anota en la decisión del maestro que registre
  Clarify.

## Summary

Una pantalla en `/plan/proyecciones` con dos secciones. **«Base»** simula, por
contexto y mes hasta 60 meses, el saldo de las cuentas del punto de partida (una
banda bajo–alto), las deudas, el patrimonio y las metas, a partir de lo
registrado y de pocos supuestos que la persona escribe. **«Escenarios»** guarda
capas de supuestos (once tipos de ajuste, con una matriz por contexto) y compara la base con hasta dos
escenarios. El dominio calcula todo al leer con los motores de la 009 a la 011;
**no cambia ninguna cifra existente** y no guarda resultados. La política de
DEC-R17 se amplía en ADR-025 §5: **simular con supuestos visibles**, nunca
afirmar ni recomendar.

**Reparto: dos PR de implementación** (34.27.6, «dos si la migración va antes»):

- **PR A**: migración (cuatro tablas), las cuatro escrituras, la lectura
  `projection_inputs`, el dominio `src/domain/projections/`, `src/lib/db/`,
  exportación, borrado, restauración, pgTAP e integración.
- **PR B**: la ruta, las pantallas (base, editor de escenario, comparación), las
  hojas, el copy, el caso E2E, axe y la entrada «Llevar a un escenario» del
  simulador de la 009.

## Technical Context

**Language/Version**: TypeScript (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17.

**Primary Dependencies**: las de `main`, **sin cambios**. Ninguna biblioteca
nueva; la gráfica se dibuja con SVG propio, como el resto de las gráficas del
producto (R10).

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private`, lecturas en
`public`; ADR-013). **Cuatro tablas nuevas** ([data-model.md](data-model.md));
ninguna tabla existente gana columnas; ninguna función existente se redefine.

**Testing**: dominio (Vitest) con los casos E1 a E10 de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) y pruebas de
propiedad; pgTAP (`supabase/tests/21*.test.sql`); integración
(`tests/integration/projections*.test.ts`); componentes (RTL); **un caso E2E en
una spec existente** (R9); axe con sesión; ensayo de restauración.

**Target Platform**: navegadores modernos; los fundadores usan iPhone con Safari y escritorio; Vercel Hobby.

**Performance Goals**: maestro §15.7 (CLS = 0 con esqueleto, INP < 200 ms al
cambiar de horizonte, de escenario o de contexto, sin scroll horizontal de 360 a
1440, objetivos de 44 px). El riesgo es la expansión de 60 meses de recurrencias
(R4). El único control nuevo de rendimiento es la **alerta simple de p95** de la
ruta (34.27; FR-118).

**Constraints**: tope E2E de 6 de 6 sin aumentarlo; presupuestos de jobs de
`docs/TESTING.md` §9 sin moverlos; ningún agente lanza CI ni toca producción;
migraciones de producción por el gestor con copia y «sí» (32.4); sin Docker ni
Supabase local; sin cifras reales.

**Scale/Scope**: 2 personas y una pareja. 1 migración de tablas y 1 de funciones;
4 tablas; 4 escrituras; 1 lectura nueva; 1 ruta con dos secciones y un editor;
3 patrones nuevos de Claude Design.

## Constitution Check — comprobación de jerarquía

Ninguna contradicción con el maestro, los ADR aceptados ni `docs/design/` **con
las opciones (a)**, siempre que ADR-025 se acepte: es la ampliación de la
política de ADR-024 §3 que ADR-024 §9 deja a esta spec (y de ADR-017 §3, porque el
saldo proyectado suma un saldo declarado y lo previsto), y la política explícita
que DEC-R17 exige. La spec no enmienda §5.1, DEC-G04, la 22.9 (Proyecciones no
extrapola), ADR-010, ADR-017 fuera de la ruta, ADR-021, ADR-022, ADR-023 ni
ADR-024 fuera de la ruta. **Con C-1 (c) o C-2 (b)** habría extrapolación del
historial (22.9; Estadísticas y sugerencias); **con C-15 (c)**, una cifra
simulada fuera de la ruta (DEC-R17): las tres necesitarían una decisión
explícita de los fundadores.

**DEC-G05** («no calcular intereses, rendimientos ni valorizaciones sin fuente
independiente») rige las **metas** y no cambia: ninguna meta rinde en la
proyección. El rendimiento de C-9 (a) es de una **inversión supuesta** o de un
**bien**, solo con una tasa que la persona escribe, rotulada como suya; ADR-025
§3.5 lo dice para que no se lea como una excepción a DEC-G05.

### Propuestas `[P]` que toca el slice

Las dieciséis de Clarify (C-1 a C-16), **resueltas** el 13 de diciembre de 2026, todas en (a) (decisión 43). ADR-025 no añade
propuestas propias: sus decisiones de arquitectura salen de las opciones (a);
si una respuesta cambia, el ADR se ajusta antes del GO.

### Verificaciones `[V]` que toca el slice

V1 a V6 de ADR-025. Dónde se cierra cada una está en «Orden de ejecución».
Ninguna es un contraste externo: el motor del crédito ya tiene el suyo (36.1) y
esta spec no lo cambia.

### ADR que necesita el slice

**ADR-025**, en este PR, **Aceptado** (13 de diciembre de 2026). Su aceptación es condición para empezar
el PR A. Ningún otro ADR cambia; las notas de ADR-024 §3 («Ampliación futura») y
de ADR-017 §3 que remiten a ADR-025, y la de inventario de ADR-013, las escriben,
respectivamente, el PR documental al aceptarse ADR-025 y el PR A (R8).

## Decisiones del Plan

Locales y reversibles. Cada una con su alternativa descartada.

- **R1 · La proyección se calcula en el dominio, no en SQL.**
  `src/domain/projections/` recibe las entradas de `projection_inputs` y
  devuelve las cifras de [data-model.md](data-model.md) («Cifras derivadas»).
  La base solo valida las escrituras y aplica la RLS. *Alternativa:* una función
  SQL que proyecte. Reimplementaría en PL/pgSQL la expansión de recurrencias, el
  motor del crédito y el patrimonio.
- **R2 · Una sola lectura nueva, `projection_inputs`, en una sola sentencia.**
  Compone, con un único `today`, `recurring_occurrences_between`,
  `credits_screen`, `net_worth_screen`, el saldo de las metas, los supuestos de
  la base, las marcas y los escenarios pedidos, y une a cada instancia los datos
  de su versión exacta (como R2 de la 011, F188-01). **Política de coherencia**
  igual a la de la 011. *Alternativa:* llamar a `cash_flow_month` doce veces
  por año. `cash_flow_month` es de un mes y trae lo real, que la proyección no
  usa; sesenta llamadas multiplicarían el costo y romperían la instantánea
  única. Las **reglas** de la 011 sí se reutilizan, en el dominio (R3).
- **R3 · Lo previsto de cada mes, con las funciones de `src/domain/cash-flow/`.**
  La proyección llama, mes a mes, a las funciones puras de la 011 que sirven para
  cualquier mes: `forecast` (lo previsto del contexto, con la ventana de FR-014),
  `forecastShare` («tu parte»), `tableInstallments` (las cuotas de la tabla
  desde hoy), `b2` (la forma fijo y rango) y `occurrenceViewerPart`. **No**
  usa `cashFlow` ni `cashFlowMonth`, que lanzan `outOfHorizon` después del mes
  en curso + 12. Con un ajuste sobre un crédito con recurrencia vinculada
  (FR-030), quita de las entradas de `forecast` las instancias de esa
  recurrencia desde la fecha del ajuste y suma las filas de la tabla simulada
  (R5). No copia ninguna regla; si falta alguna para un mes futuro, se para y va
  al gestor. *Alternativa:* reescribir las reglas para la proyección. Dos reglas
  de la fuente de una cuota acabarían divergiendo.
- **R4 · Riesgo de rendimiento de la expansión.** `recurring_occurrences_between`
  se llama **una vez**, del día 1 del mes en curso al cierre del horizonte (como
  mucho, el mes en curso + 60), nunca con `p_to = infinity`; las reglas con fin
  se leen además por regla para el resumen después del horizonte (FR-023). Con
  unas veinte reglas son del orden de mil instancias. La tabla de cada crédito se
  arma **una vez por crédito y escenario**, no por mes.
  El horizonte por defecto es de 12 meses (R6) y los 60 se piden a propósito. Si
  la p95 sube, la mitigación es cachear por petición, no ampliar ventanas.
  *Alternativa:* precargar siempre 60 meses. Multiplica por cinco la expansión
  sin que nadie la pida.
- **R5 · Créditos, abonos y bienes supuestos con los motores existentes.**
  `simulateCredit` admite un solo abono supuesto, así que la proyección usa
  `buildSchedule` directamente: los abonos únicos del escenario como eventos
  `prepayment` con `createdAt: SIMULATED_AT`, y como mucho **un abono mensual
  por crédito y escenario** con la opción `monthly` (la escritura lo valida). Si
  un abono único pasa del saldo de su fecha (`prepayment_exceeds_balance`), el
  adaptador lo recorta a ese saldo (calculado con `creditBalanceAt` y los eventos
  anteriores) y lo dice (E5e). Un crédito supuesto es un objeto con la forma de
  `CreditTerms` (`startKind: 'disbursement'`, desembolso el mes anterior a la
  primera cuota), sin fila en la base; un bien supuesto, una entrada con la
  forma de la del patrimonio a una fecha. Si esas funciones exigen un id o un
  campo que solo existe en la base, el PR A añade un **adaptador en
  `src/domain/projections/`** y **no** cambia `src/domain/credits/` ni
  `src/domain/net-worth/`; si el adaptador no basta, se para y va al gestor.
  *Alternativa:* una tabla de amortización propia para los créditos supuestos.
  Dos motores del mismo cálculo.
- **R6 · Valores por defecto.** Sin supuestos declarados: grupo «a la vista»,
  sin «otros gastos» (con su aviso), con «tu parte» en Yo y horizonte de 12
  meses. *Alternativa:* obligar a declarar antes de ver nada. La proyección debe
  servir el primer día (propuesta §8.6).
- **R7 · Los repartos y la tasa reutilizan lo que ya existe.** «Tu parte» usa
  `splitAmount`, `creditShares` y `netWorthShares`; la tasa mensual del ajuste
  «invertir» y de la valorización usa la conversión de ADR-022 §3.1 que ya
  exporta `src/domain/credits/`. *Alternativa:* una conversión propia. Dos
  redondeos distintos de la misma tasa.
- **R8 · Inventario.** Las cuatro tablas entran en la lista de tablas
  controladas (`controlled-tables.test.ts` y `01_privileges.test.sql`), en
  `scope.sql` y `closure.sql`, en la exportación (lo propio y lo de Nosotros,
  nunca lo privado del otro), en `12_restore_schema.test.sql` y en el protocolo
  de restauración (con el patrón de carga de la 010 si los triggers de solo
  inserción lo exigen, sin suspenderlos). Nota de inventario en ADR-013.
- **R9 · Caso E2E.** Un caso nuevo en `tests/e2e/budgets.e2e.ts` (spec 5, el área
  de Plan): abrir Proyecciones, ver la base, crear el escenario «Viaje» con un
  gasto único, compararlo y borrarlo. El gestor mide el job con los casos de la
  009 a la 011 antes del PR B (presupuesto de 660 s, `docs/TESTING.md` §9); si
  no cabe, el caso se reduce (sin la comparación) y no se suben presupuestos.
  *Alternativa:* otra spec E2E. Prohibido por el tope (6 de 6).
- **R10 · La gráfica.** SVG propio con los tokens de `docs/design/`: el saldo, y
  el patrimonio cuando es un rango, como banda con borde punteado (nunca una
  línea por el punto medio; ADR-025 §5); la deuda, y el patrimonio cuando es
  exacto, como línea punteada; lo proyectado sale de un punto sólido (el punto de
  partida declarado), con una tabla equivalente debajo o al lado (decisión 46). *Alternativa:* una
  biblioteca de gráficas. Una dependencia nueva para tres líneas (`AGENTS.md`
  13).
- **R11 · Copy.** En `src/lib/copy/es.ts`. Los términos nuevos entran en
  `docs/GLOSSARY.md` en el PR B, con los comps aprobados (FR-103). Una prueba de
  copy recorre las cadenas nuevas buscando los términos prohibidos de FR-101
  (SC-005), y otra, que cada cifra proyectada lleve «proyectado» o «con estos
  supuestos».
- **R12 · La vista previa del borrador (PR B, P-5a).** Se calcula en el
  navegador, con el mismo dominio puro, sobre la entrada que la página ya leyó al
  horizonte del editor: cambiar ajustes u horizontes menores no vuelve a leer.
  Un horizonte mayor lee una vez, nunca con dos lecturas a la vez; cada render
  del servidor descarta lo guardado (ADR-025 §8). La instantánea viaja al
  navegador solo con el editor abierto y es la misma respuesta que
  `projection_inputs` da a quien la pide, sin las categorías. *Alternativa:*
  releer por cada cambio. Una lectura completa por cada ajuste.

## Comps que se piden (34.27.6, punto 3)

Solo los patrones nuevos de la spec («Patrones de pantalla»). **No se crean en
este PR**: los pide el gestor después de Clarify, con un `design-prompt.md` como
el de la 011, y los aprueban los fundadores antes del PR B.

| Comp | Qué muestra | Estados mínimos |
| --- | --- | --- |
| **12·1 · Proyección (base)** | La gráfica mes a mes del saldo (banda), las deudas y el patrimonio, con el punto de partida declarado y lo proyectado punteado; la tabla equivalente; los supuestos siempre visibles; los avisos; las metas con su mes estimado; en Yo, «tu parte de lo de Nosotros» en su línea y su bloque aparte; en Nosotros, sin saldo y «sin ingresos compartidos registrados» | Yo con banda; Yo sin «otros gastos» (aviso); Nosotros; sin punto de partida; saldo que baja de $0; con datos desactualizados; vacío; horizonte de 3 y de 60 meses |
| **12·2 · Editor de escenario** | El nombre, el horizonte, la lista de ajustes con su resumen, el selector de los tipos que valen en el contexto (once en Yo, seis en Nosotros) y la hoja de cada uno (importe, rango, fechas, cuotas, tasa, elemento al que apunta); el ajuste «sin efecto» | escenario nuevo; con varios ajustes; ajuste sin efecto; tope de 10 escenarios; conflicto de edición en Nosotros |
| **12·3 · Comparación** | La base y hasta dos escenarios en la misma gráfica y en una tabla al final del horizonte, con la diferencia descrita; el caso «abonar o invertir» con sus columnas y la tasa supuesta rotulada | dos escenarios; «abonar o invertir»; escenario igual a la base; un escenario que baja de $0 |

Cada uno a 390 y 1440 px, en claro y oscuro. Lo demás (selectores, filas de
supuestos, hojas de importe y fecha, estados vacío, de carga y de error)
reutiliza lo aprobado y no va a Claude Design.

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | **Clarify** (C-1 a C-16) y ajuste de la spec, el Plan, las Tasks, los casos y ADR-025 a las respuestas | fundadores; sesión de la spec | — |
| 1 | Pre-revisión adversarial del gestor y **una** revisión de GPT; con el GO definitivo, **ADR-025 Aceptado** en este mismo PR | gestor, con el texto de los fundadores | paso 0 |
| 2 | Merge de este PR; cierra T000 | fundadores | paso 1 |
| 3 | **Comps** 12·1 a 12·3 aprobados a 390 y 1440 px | fundadores | después del paso 0; en paralelo con 2 |
| 4 | **PR A**, en borrador; la primera tarea bloqueante son los casos sintéticos en verde | agente | 2 y la 011 aceptada |
| 5 | Gate del candidato del PR A y su revisión: pre-revisión adversarial del gestor y luego GPT | gestor | A listo |
| 6 | **Migraciones primero, después el merge** del PR A: copia real (32.4), las dos migraciones, verificación, `supabase migration list`, merge y `closure.sql` en solo lectura | gestor, con el «sí» de un fundador | GO del PR A |
| 7 | **PR B**, en borrador, sobre `main` con A | agente | 3 y 6 |
| 8 | Gate, revisión y merge del PR B (sin migraciones) | gestor y fundadores | GO del PR B |
| 9 | Verificaciones humanas; PR de cierre con `evidence.md` | los fundadores y el gestor | A y B en producción |

**Dónde se cierra cada `[V]` de ADR-025:** V1 (casos E1 a E10 al peso) y V2 (no
doble conteo, banda, aportes fuera del saldo) en el PR A, dominio; V3
(privacidad, E9) y V4 (escrituras: mismo contexto, matriz por tipo, topes,
idempotencia y concurrencia) en el PR A, pgTAP e integración; V5 (0 cambios en
las métricas; exportación, borrado y restauración; recalculado al leer) en el PR
A, integración y producción; V6 (copy y comprensión, SC-005 a SC-007) en el PR B
y el paso 9.

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_projections_tables.sql` y `<ts>_projections_functions.sql`; `supabase/tests/21_projections.test.sql`, `21a_projections_tables.test.sql`, `21b_projections_privacy.test.sql`, `01_privileges.test.sql` y `12_restore_schema.test.sql`; `src/domain/projections/`; `src/lib/db/projections.ts`, `errors.ts`, `export.ts`; `scope.sql` y `closure.sql`; `tests/fixtures/projections/`; `tests/integration/projections*.test.ts` y `restore-projections.test.ts`; `controlled-tables.test.ts`; la nota de ADR-013 | V1 a V5 en verde; E1 a E10 al peso |
| B | `src/app/(app)/plan/proyecciones/`; `src/features/projections/`; `src/features/plan/` (solo la entrada); `src/features/credits/` (solo el botón «Llevar a un escenario»); `src/lib/copy/es.ts`; `docs/GLOSSARY.md`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/` (la ruta) | axe y el caso E2E en verde; capturas frente a los comps aprobados |
| Cierre | `specs/012-proyecciones-escenarios/evidence.md`; el maestro (§15.1) | V6; SC-006 a SC-009 |

**Por qué dos PR, en este orden.** Como en la 011: el PR B depende de los comps,
que se piden después de Clarify; el PR A trae las migraciones, que se aplican en
producción antes de su merge, y el PR B se construye sobre lecturas ya
verificadas, sin mezclar una migración con la interfaz (34.27.6).

Cada PR conserva su alcance. El PR A no toca `src/app/`, `src/features/` ni el
copy de la interfaz (solo los errores de `es.ts`); el PR B no toca migraciones,
pruebas SQL, `src/lib/db/`, la exportación ni la restauración. **Ninguno toca
`src/domain/credits/`, `src/domain/net-worth/`, `src/domain/cash-flow/`,
`src/domain/recurrences/`, `src/domain/metrics/` ni las tablas o funciones de la
007 a la 011**; el único cambio fuera de su área es el botón del simulador de la
009 en el PR B, que solo navega con los datos del abono. Si una tarea necesita
algo de otra lista, se para y se plantea al gestor.

## Verificaciones humanas

| Verificación | Quién | Cuándo |
| --- | --- | --- |
| SC-006 (responder el efecto de un viaje, el mes de una meta y la deuda al final en < 3 min a 390) y SC-007 (explicar por qué es simulación, qué supuestos usa, por qué hay una banda y por qué «abonar o invertir» no tiene ganador) | los dos fundadores, con escenarios ficticios | paso 9 |
| VoiceOver en iPhone con Safari sobre US1, US2 y US3 | un fundador | paso 9 |
| Capturas frente a los comps aprobados | fundadores | PR B |
| Migraciones en producción | gestor, con el «sí» de un fundador | paso 6 |
| Revalidación con datos reales de E: un mes de uso con su base, comparando lo proyectado del mes anterior con lo que pasó, **sin** que Juntia muestre esa comparación | los dos fundadores con su uso; la registra el gestor | **nivel B** (32.3); no bloquea la aceptación |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Una proyección se lee como predicción o como «te alcanza» | Supuestos siempre visibles (FR-100); copy condicional y términos prohibidos (FR-101; R11); banda en lugar de una línea; SC-005 y SC-007 |
| La comparación «abonar o invertir» se lee como consejo | Sin veredicto ni orden; tasa rotulada como de la persona; sin tasa por defecto (C-9 (a)); prueba de copy |
| El saldo proyectado es demasiado optimista | «Otros gastos del mes» con su aviso (C-2); «tu parte» de lo de Nosotros (C-6); la banda baja; la proyección solo es tan completa como lo registrado, y lo dice |
| Una cuota cuenta dos veces | Una sola fuente por cuota, con las reglas de la 011 (R3); propiedad del dominio |
| Un aporte baja el saldo, o lo apartado se lee como «libre» | Aportes fuera del saldo (FR-022); lo apartado en su línea con aviso neutro (FR-051); E7 |
| Lo privado del otro se filtra por un escenario o por la diferencia entre escenarios | Escenarios de Nosotros solo con lo compartido (FR-066); equivalencia byte a byte de E9; pgTAP 21b (V3) |
| El motor del crédito diverge entre Créditos y Proyecciones | Mismo motor (R5); los casos E5 a E5e, E6 y E9b se calcularon con un script validado contra S1, S2, S3 y S8, y el gestor los recalculó con los motores reales |
| Una cuota vieja de una recurrencia vinculada sigue restando tras un abono, o un crédito saldado sigue proyectando cuotas | La tabla simulada pasa a ser la fuente desde el ajuste y la recurrencia se suprime (FR-030; E5c, E5d) |
| La expansión de 60 meses hace lenta la ruta | Una sola llamada acotada (R4); horizonte por defecto de 12 meses (R6); alerta de p95 |
| Cambian los contratos de la 007 a la 011 antes del PR A | R3, R5 y R7 los leen tal cual; el gestor revisa el Plan si cambian |
| El caso E2E empuja `e2e` por encima de su presupuesto | El gestor mide antes del PR B (R9); el caso se reduce, sin subir presupuestos |

## Project Structure

### Documentation (this feature)

```text
specs/012-proyecciones-escenarios/
├── spec.md                     # Specify (Clarify hecho: decisión 43)
├── clarify-preguntas.md        # C-1 a C-16, para los fundadores
├── plan.md                     # este archivo
├── data-model.md               # tablas, restricciones, cifras derivadas
├── contracts/
│   └── casos-sinteticos.md     # E1 a E10, con el resultado esperado
├── tasks.md                    # Tasks (34.27.6, mismo PR)
├── checklists/requirements.md
├── design-prompt.md            # después de Clarify: los comps 12·1 a 12·3
└── evidence.md                 # en el PR de cierre
```

### Source Code (repository root)

```text
supabase/
├── migrations/<ts>_projections_tables.sql · <ts>_projections_functions.sql
├── tests/21_projections.test.sql · 21a_projections_tables.test.sql · 21b_projections_privacy.test.sql
└── restore/                    # solo si R8 lo necesita
src/
├── domain/projections/         # base, balance (banda), debts, net-worth, goals, scenarios, alerts, compare
├── lib/db/projections.ts
├── features/projections/       # base, editor de escenario, comparación, hojas, gráfica
└── app/(app)/plan/proyecciones/
tests/
├── fixtures/projections/cases.ts
├── integration/projections.test.ts · projections-privacy.test.ts · restore-projections.test.ts
└── e2e/budgets.e2e.ts          # un caso
```

**Structure Decision**: el monolito modular de siempre; un módulo de dominio y uno
de funcionalidad nuevos, sin capas ni dependencias nuevas.

## Complexity Tracking

| Complejidad | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Diez tipos de ajuste con una matriz de columnas | Cubren las preguntas de la propuesta (§3) sin ajustes libres (C-8) | Ajustes libres por mes: una hoja de cálculo sin protección contra el doble conteo |
| La banda de dos extremos | ADR-017 §2: un rango no se colapsa | Una sola línea por el punto medio: precisión inventada (DEC-R17) |
| Créditos y bienes supuestos | «Comprar el inmueble con crédito» y «abonar o invertir» (C-8, C-9) | Sin ellos, la spec no responde las preguntas 10 a 12 de la propuesta |

## Nivel C (no bloquea; 34.27.5)

Canales laterales y temporales, mediciones estadísticas de rendimiento y pruebas
de carga, laboratorio de dispositivos, la revisión legal del copy como
información y no asesoría, y proyecciones de terceros o de grupos de más de dos
(spec, «Nivel C»). Ninguna tarea de [tasks.md](tasks.md) depende de ellos.

## Lo que no es pregunta, pero queda pendiente

- **El registro en el maestro** de las respuestas de Clarify: hecho (decisión
  43); la aceptación de ADR-025 se anota con el GO.
- **Las notas en ADR-024 §3** («Ampliación futura: … ADR-i») **y en ADR-017
  §3** que remitan a ADR-025 se escriben al aceptarse ADR-025, en este mismo PR.
- **La rentabilidad de los inmuebles de inversión**: la 40.12 la pasó a esta spec
  y C-11 (a) la dejó fuera de v1; queda registrada en `docs/BACKLOG_MVP2.md`,
  «Ideas sin decidir», sin destino decidido.
- **Decisión 43.8 («una lista cerrada de diez»)**: el ajuste 11, «cambiar un
  supuesto de la base», lo añadió el gestor en la revisión del 13 de diciembre de
  2026 para cumplir la 43.2; la constancia está en el maestro, debajo de la tabla
  de la decisión 43.
- **El ingreso compartido** (ADR-j) sigue para después; una proyección de
  Nosotros con saldo dependería de él (C-7).
- **Estadísticas y sugerencias** (28.3, Q4) sigue fuera de la hoja de ruta de los
  siete bloques; si llega, no reimplementa esta proyección.
