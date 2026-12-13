# Implementation Plan: 011 · Flujo y liquidez

**Branch**: `claude/011-flujo-liquidez-docs` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: la spec, **con Clarify hecho** (C-1 a C-15, todas en (a), 12 de diciembre de 2026; decisión 40; [clarify-preguntas.md](clarify-preguntas.md)),
y [ADR-024](../../docs/adr/ADR-024-flujo-y-liquidez.md) · Flujo y liquidez,
**Aceptado** en este mismo PR el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`). `main` en `09fea6a`.

**Status**: Draft — fase Plan, en el mismo PR documental que Specify, Clarify y
Tasks (34.27.6). **Escrito sobre las opciones (a) de Clarify**, que los fundadores eligieron
el 12 de diciembre de 2026 (decisión 40). Nada se implementa hasta el merge de este PR, la
aceptación de ADR-024 y la de la 010 (ADR-012; 28.18, condición 6).

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y ADR-024
> fijan: qué toca cada PR, qué pruebas añade, en qué orden y quién hace cada
> verificación humana. **No reabre** la spec, Clarify ni el ADR. Las decisiones
> locales y reversibles del Plan están en «Decisiones del Plan» (R1 a R10), cada
> una con su alternativa. Se escribe con los criterios proporcionales de la
> 34.27.5, como la 009 y la 010: sin `research.md`, `quickstart.md` ni un
> contrato por capa. En este archivo `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9). **Todos los importes son
> ficticios.**
>
> **Cómo se escribió.** `/speckit-plan` no se puede invocar desde un agente
> (`disable-model-invocation`), como en la 006 a la 010. El contenido se escribió
> a mano con la estructura del Plan de la 010, en el worktree asignado y con
> `speckit_check` y `speckit_scope` en `OK` antes de escribir y después.

## Fase y dependencias

- **La 011 pasa a implementación cuando se mergee este PR, se acepte ADR-024 y
  esté aceptada la 010** (28.18, condición 6). La 010 quedó aceptada con
  salvedades el 12 de diciembre de 2026 (decisión 41).
- **Los contratos de la 007, la 008, la 009 y la 010 no cambian** (28.18,
  condición 7): esta spec lee `recurring_occurrences_between`, las lecturas de
  metas, `credits_screen` con `creditSchedule` y `creditShares`, y
  `net_worth_screen` con `netWorthShares` y `isSnapshotStale`, tal como están en
  `main`, y no escribe en sus tablas. Si algo de ese contrato cambiara antes del
  PR A de la 011, este Plan se revisa.
- **Uso con datos reales.** Todavía no empieza: por la 36.3, los fundadores
  completan los siete bloques de planificación antes de usar Juntia en el día a
  día. Aun así, **la migración de esta spec sigue la 32.4**: copia previa real y
  el «sí» de un fundador, o la excepción que un fundador autorice por escrito en
  ese momento, como en la 41.2. Con C-9 y C-10 en (a) hay dos tablas nuevas.
- **Lo pendiente de P0 en los niveles B y C** (maestro §15.1) no bloquea este
  slice ni se da por superado.
- **Congelación de despliegues del nivel B.** Si rige una (25.5, 30.6), el PR A y
  el PR B no se despliegan ni se mergean a `main` mientras dure, salvo excepción
  expresa de los fundadores. No frena el trabajo documental ni en ramas.
- **Aceptación de ADR-024.** Hecha el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`), en este
  mismo PR y **antes del merge**; el maestro lo anota en la decisión 40. El merge
  cierra T000.

## Summary

Una pantalla de **solo lectura** en `/plan/flujo`, con dos secciones. **«Entra y
sale»** muestra, por contexto y mes, lo que ya pasó (ingresos, gastos, abonos,
lo apartado para metas) y, **al lado y sin combinarlo**, lo que está por
confirmar (fijo, estimado como rango, condicionales y desconocidos aparte, cuotas
según la tabla del crédito y aportes programados). **«Dónde está el dinero»**
agrupa las cuentas de la 010 por su disponibilidad declarada, con su suma de
saldos declarados, su fecha más antigua y lo apartado para metas, y la cobertura
teórica del fondo de emergencia. El dominio calcula todo al leer; **no cambia
ninguna cifra existente** ni crea ninguna métrica de §5.1. La política de
DEC-R17 es **«describir, no inferir»** (ADR-024 §3): ninguna cifra de
«disponible», margen ni saldo acumulado.

**Reparto: dos PR de implementación** (34.27.6, «dos si la migración va antes»):

- **PR A**: migración (dos tablas pequeñas), las tres escrituras, la lectura
  `cash_flow_month`, el dominio `src/domain/cash-flow/`, `src/lib/db/`,
  exportación, borrado, restauración, pgTAP e integración.
- **PR B**: la ruta, las pantallas, las dos hojas, el copy, el caso E2E y axe.

## Technical Context

**Language/Version**: TypeScript (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17.

**Primary Dependencies**: las de `main`, **sin cambios**. Ninguna biblioteca nueva.

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private`, lecturas en
`public`; ADR-013). **Dos tablas nuevas** ([data-model.md](data-model.md));
ninguna tabla existente gana columnas; ninguna función existente se redefine.

**Testing**: dominio (Vitest) con los casos F1 a F11 de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) y pruebas de
propiedad; pgTAP (`supabase/tests/20*.test.sql`); integración
(`tests/integration/cash-flow*.test.ts`); componentes (RTL); **un caso E2E en
una spec existente** (R8); axe con sesión; ensayo de restauración.

**Target Platform**: navegadores modernos; los fundadores usan iPhone con Safari y escritorio; Vercel Hobby.

**Performance Goals**: maestro §15.7 (CLS = 0 con esqueleto, INP < 200 ms al
cambiar de mes o de sección, sin scroll horizontal de 360 a 1440, objetivos de
44 px). El cálculo compone lecturas que ya existen sobre decenas de filas; el
riesgo es la expansión de recurrencias de un mes (R4). El único control nuevo de
rendimiento es la **alerta simple de p95** de la ruta (34.27; FR-113).

**Constraints**: tope E2E de 6 de 6 sin aumentarlo; presupuestos de jobs de
`docs/TESTING.md` §9 sin moverlos; ningún agente lanza CI ni toca producción;
migraciones de producción por el gestor con copia y «sí» (32.4); sin Docker ni
Supabase local (las pruebas de base van al gate de CI, o a `juntia-dev` cuando el
gestor lo asigne); sin cifras reales.

**Scale/Scope**: 2 personas y una pareja. 1 migración de tablas y 1 de funciones;
2 tablas; 3 escrituras; 1 lectura nueva; 1 ruta con dos secciones y dos hojas;
2 o 3 patrones nuevos de Claude Design.

## Constitution Check — comprobación de jerarquía

Ninguna contradicción con el maestro, los ADR aceptados ni `docs/design/` **con
las opciones (a) elegidas en Clarify** (decisión 40), siempre que ADR-024 se acepte: es la política explícita que
DEC-R17 exige para describir la liquidez, y la ampliación acotada de ADR-017 §3
que la 29.4 deja a esta spec. Con ellas, la spec no enmienda §5.1, DEC-G04,
ADR-010, ADR-017 fuera de Flujo, ADR-021, ADR-022 ni ADR-023. **Con C-4 (b),
C-5 (b) o C-8 (c) habría habido contradicción** con DEC-R17 y la 29.4; Clarify
eligió (a) en las tres, así que no la hay.

### Propuestas `[P]` que toca el slice

Las quince de Clarify (C-1 a C-15), **resueltas en (a)** el 12 de diciembre de 2026 (decisión 40). ADR-024 no
añade propuestas propias: sus decisiones de arquitectura salen de las respuestas.

### Verificaciones `[V]` que toca el slice

V1 a V6 de ADR-024. Dónde se cierra cada una está en «Orden de ejecución».
Ninguna es un contraste externo: no hay un algoritmo que contrastar con un banco.

### ADR que necesita el slice

**ADR-024**, en este PR, **Aceptado** el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #188, HEAD `a88cc72`). Su
aceptación era condición para empezar el PR A. Ningún otro ADR cambia; las notas de inventario de ADR-013 las escribe el
PR A (R9).

## Decisiones del Plan

Locales y reversibles. Cada una con su alternativa descartada.

- **R1 · El flujo se calcula en el dominio, no en SQL.** `src/domain/cash-flow/`
  recibe los movimientos reales, las instancias previstas, los créditos y sus
  eventos, las cuentas con su foto y las metas, y devuelve las cifras de
  [data-model.md](data-model.md) (§ «Cifras derivadas»), separadas por tipo. La
  base solo valida las dos escrituras y aplica la RLS. *Alternativa:* una función
  SQL que devuelva el flujo calculado. Exigiría reimplementar en PL/pgSQL la
  expansión de recurrencias por versión y la tabla de amortización de la 009, que
  hoy viven en TypeScript.
- **R2 · Una sola lectura nueva, `cash_flow_month`, que compone en una sola
  sentencia (F188-01).** Llama **dentro de la misma sentencia**, con una sola
  instantánea y un único `today` (como ADR-021), a `recurring_occurrences_between`,
  `credits_screen` y `net_worth_screen`, funciones `stable security invoker`, sin
  redefinir sus contratos; une a cada instancia los datos de **su versión
  exacta** por `rule_id + version_no` en `recurring_rule_versions` (pagador,
  reparto y condición; la fijada, si la tiene), porque
  `recurring_occurrences_between` no trae el reparto y `recurring_rules_overview`
  trae solo la última versión; y añade los movimientos del mes con la parte de
  quien lee y su vínculo con la instancia, los abonos, los aportes y retiros sin
  anulados ni usos, los movimientos con fecha futura marcados aparte, los
  vínculos meta–cuenta con el ledger de sus metas y el gasto esencial vigente.
  Error indistinguible para un contexto ajeno. **Política de coherencia**
  ([data-model.md](data-model.md), «Política de coherencia»): todo lo que una
  cifra combina sale de esa sentencia; si una parte quedara fuera, el servidor
  comprueba la coherencia (cada `version_no` entre las versiones devueltas, cada
  vínculo crédito–recurrencia igual en las dos fuentes, cada vínculo
  meta–cuenta con su meta), relee una vez lo que falta y, si no casa, muestra un
  estado de error claro; nunca sustituye una versión por otra ni muestra cifras
  parciales. Sin Realtime ni transacciones distribuidas. *Alternativa:* llamar
  las lecturas por separado desde el servidor. Una edición entre dos llamadas
  podría mezclar una instancia con el reparto de otra versión. *Otra
  alternativa:* componer las lecturas de Actividad en el cliente. Actividad
  pagina y filtra para su propia pantalla; usarla como fuente del flujo ataría
  las dos y multiplicaría las llamadas.
- **R3 · Lo previsto viene de `recurring_occurrences_between`, sin redefinirla.**
  `cash_flow_month` la llama dentro de su sentencia con el mes y el contexto; el
  dominio filtra las instancias sin resolver, separa fijo, rango, condicional y
  desconocido, y reparte las compartidas con **la versión exacta** de cada
  instancia (F2b). *Alternativa:* una lectura nueva de lo previsto. Duplicaría la
  proyección autorizada de ADR-016 §7.6 y su privacidad ya probada (15g).
- **R4 · Riesgo de rendimiento de la expansión.** La T093 de la 007 dejó la
  expansión en O(1) por instancia (`15g_recurring_between_o1.test.sql`). Un mes es
  la ventana más corta; el horizonte de 12 meses (C-7) se abre **mes a mes**, sin
  precargar. **La línea de C-15** (lo que falta de un compromiso con fin) se lee
  **por regla**: solo las reglas de gasto con número de cuotas o fecha final, no
  vinculadas a un crédito y no `once`, cada una con `p_rule_id`; con `p_to` igual
  a la fecha final si la regla la tiene, y con número de cuotas sin tope de fecha
  pero siempre con `p_rule_id`, porque la proyección se detiene en la posición N.
  **La última cuota es la última instancia que devuelve la proyección**, con sus
  versiones, pausas, omisiones y fin: Flujo no la calcula. **Nunca** se llama con
  `p_to = infinity` sin `p_rule_id`. F11 lo prueba en integración sobre la
  lectura real. Si la p95 de la ruta sube, la mitigación es cachear por
  petición, no ampliar la ventana. *Alternativa:* precargar el año. Multiplica
  por doce la expansión sin que nadie la pida.
- **R5 · Las cuotas de la tabla reutilizan `creditSchedule`.** Para un crédito
  **activo** sin recurrencia vinculada, el dominio toma de `creditSchedule` (009)
  las cuotas con vencimiento en el mes, hoy o después, con el importe total del
  motor (`payment + insurance` de cada fila, como el detalle del crédito; sin
  sumar otro seguro), y las pone en **su propia línea**, «según la tabla del
  crédito», **fuera del total de gastos previstos de Recurrentes** (A1). Con
  recurrencia vinculada, la cuota sale **solo** de la recurrencia (FR-030). El
  aviso de posible doble registro compara cada cuota de la tabla con las
  recurrencias de gasto activas no vinculadas del contexto (mismo importe y mismo
  día del mes), como `possibleDoubleCount` de la 010; es una ayuda, no una
  garantía. Un crédito pagado o archivado no aporta cuotas de la tabla; si su
  recurrencia vinculada sigue activa, sus instancias siguen (en uno pagado, con
  el aviso `paidRule` de la 009), y sus abonos siguen en lo real (FR-034).
  *Alternativa:* usar siempre la tabla. Contaría dos veces la cuota cuando la
  recurrencia ya la muestra.
- **R6 · Los repartos reutilizan `splitAmount`, `creditShares` y
  `netWorthShares`.** «Tu parte» prevista de una instancia compartida de
  Recurrentes usa `splitAmount` (`src/domain/allocations/`) con el reparto de
  **su versión** (partes iguales, porcentajes o partes por importe), extremo por
  extremo para los rangos; «tu parte» de una cuota de la tabla de un crédito de
  Nosotros, `creditShares` con la responsabilidad del crédito (009); «tu parte»
  de un grupo de disponibilidad, `netWorthShares` (010). Las tres usan el mayor
  residuo con desempate por orden de ingreso. No se
  mueven ni se copian. *Alternativa:* un reparto propio. Tres implementaciones
  del mismo redondeo.
- **R7 · La cobertura se calcula en enteros.** `⌊10 × saldo ÷ gasto⌋` con
  `bigint` y se muestra como décimas de mes truncadas (F8). *Alternativa:*
  redondear al medio. Mostraría más cobertura de la que hay en los bordes.
- **R8 · Caso E2E.** Va como un caso nuevo en `tests/e2e/budgets.e2e.ts` (spec 5,
  el área de Plan en `scripts/e2e-select.mjs`): abrir Flujo, ver «ya pasó» y «por
  confirmar» del mes, pasar al mes siguiente y abrir «Dónde está el dinero». Los
  casos de la 009 y la 010 ya ocupan margen en ese job (presupuesto de 660 s,
  `docs/TESTING.md` §9): el gestor mide el job con ellos antes del PR B; si no
  cabe, el caso se reduce (por ejemplo, sin el cambio de mes) y no se suben los
  presupuestos. *Alternativa:* otra spec E2E. Prohibido por el tope (6 de 6).
- **R9 · Inventario.** Las dos tablas entran en la lista de tablas controladas
  (`controlled-tables.test.ts` y `01_privileges.test.sql`), en `scope.sql` y
  `closure.sql`, en la exportación (`src/lib/db/export.ts`: lo propio y lo de
  Nosotros, nunca lo privado del otro), en `12_restore_schema.test.sql` y en el
  protocolo de restauración. Si la tabla de solo inserción impide restaurar con
  los triggers activos, se reutiliza el patrón de carga de la 010, **sin**
  suspender triggers. Nota de inventario en ADR-013.
- **R10 · Copy.** En `src/lib/copy/es.ts`. Los términos nuevos entran en
  `docs/GLOSSARY.md` en el PR B, con los comps aprobados (FR-092). Los grupos
  siempre dicen «saldos declarados»; la cobertura, «teórica» con sus supuestos;
  nunca «disponible», «libre», «te alcanza» ni «margen» (FR-090). Una prueba de
  copy recorre las cadenas nuevas buscando esos términos (SC-005).

## Comps que se piden (34.27.6, punto 3)

Solo los patrones nuevos de la spec («Patrones de pantalla»). **No se crean en
este PR**: los pide el gestor después de Clarify, con un `design-prompt.md` como
el de la 010, y los aprueban los fundadores antes del PR B.

| Comp | Qué muestra | Estados mínimos |
| --- | --- | --- |
| **11·1 · Entra y sale** | «Ya pasó» y «por confirmar» lado a lado (en 390, uno encima del otro con su rótulo); entradas y salidas; fijo y estimado como rango; condicionales y desconocidos aparte, sin suma; abonos; cuotas «según la tabla del crédito»; apartado para metas y aportes programados; la diferencia de lo real descrita; en Yo, «tu parte de lo de Nosotros» en un bloque aparte; en Nosotros, «sin ingresos compartidos registrados» | mes en curso en Yo; en Nosotros; mes pasado (solo real); mes futuro (solo previsto); vacío; sin recurrencias; solo estimados; con condicionales; salió más de lo que entró; con compromisos con fin y su línea de lo que falta (C-15) |
| **11·2 · Dónde está el dinero** | Grupos por disponibilidad con su suma de saldos declarados, la fecha más antigua y el recuento de desactualizadas; las cuentas de cada grupo; vencimientos próximos; «apartado para metas» por cuenta y su aviso neutro si supera el saldo; en Yo, «tu parte» de Nosotros aparte | normal en Yo; en Nosotros; un grupo vacío; cuentas sin saldo; todo desactualizado; apartado mayor que el saldo; sin cuentas (lleva a Patrimonio) |
| **11·3 · Cobertura teórica** | La cobertura en meses con un decimal, el saldo de las metas de emergencia, el gasto esencial declarado con su fecha y los supuestos | con cobertura; sin gasto esencial (invita a declararlo); sin metas de emergencia; gasto esencial desactualizado; cobertura 0,0 |

Cada uno a 390 y 1440 px, en claro y oscuro. Lo demás (selector de mes, listas,
importes previstos, las hojas de vincular y de declarar, estados vacío, de carga
y de error) reutiliza lo aprobado y no va a Claude Design. 11·3 va en la misma
tanda que 11·2.

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | **Clarify** (C-1 a C-15; **hecho** el 12 de diciembre de 2026, todas (a), decisión 40) y ajuste de la spec, el Plan, las Tasks, los casos y ADR-024 a las respuestas | fundadores; sesión de la spec | — |
| 1 | **Aceptación de ADR-024**, en este mismo PR, con el GO definitivo de GPT (**hecha** el 12 de diciembre de 2026, sobre `a88cc72`) | gestor, con el texto de los fundadores | paso 0 |
| 2 | Merge de este PR; cierra T000 | fundadores | paso 1 |
| 3 | **Comps** 11·1 a 11·3 aprobados a 390 y 1440 px | fundadores | después del paso 0; en paralelo con 2 |
| 4 | **PR A**, en borrador; la primera tarea bloqueante son los casos sintéticos en verde | agente | 2 y la 010 aceptada |
| 5 | Gate del candidato del PR A y su revisión: pre-revisión adversarial del gestor y luego GPT | gestor | A listo |
| 6 | **Migraciones primero, después el merge** del PR A: copia real (32.4), las dos migraciones, verificación, `supabase migration list`, merge y `closure.sql` en solo lectura | gestor, con el «sí» de un fundador | GO del PR A |
| 7 | **PR B**, en borrador, sobre `main` con A | agente | 3 y 6 |
| 8 | Gate, revisión y merge del PR B (sin migraciones) | gestor y fundadores | GO del PR B |
| 9 | Verificaciones humanas; PR de cierre con `evidence.md` | los fundadores y el gestor | A y B en producción |

**Dónde se cierra cada `[V]` de ADR-024:** V1 (casos F1 a F11 al peso) y V2 (no
doble conteo de cuotas) en el PR A, dominio; V3 (privacidad, F9) y V4 (las dos
escrituras: mismo contexto, idempotencia y concurrencia) en el PR A, pgTAP e
integración; V5 (0 cambios en las métricas; exportación, borrado y restauración
de las tablas nuevas) en el PR A, integración y producción; V6 (copy sin términos prohibidos y lectura comprendida,
SC-005 y SC-007) en el PR B y el paso 9.

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_cash_flow_tables.sql` y `<ts>_cash_flow_functions.sql`; `supabase/tests/20_cash_flow.test.sql`, `20a_cash_flow_tables.test.sql`, `20b_cash_flow_privacy.test.sql`, `01_privileges.test.sql` y `12_restore_schema.test.sql`; `src/domain/cash-flow/`; `src/lib/db/cash-flow.ts`, `errors.ts`, `export.ts`; `scope.sql` y `closure.sql`; `tests/fixtures/cash-flow/`; `tests/integration/cash-flow*.test.ts` y `restore-cash-flow.test.ts`; `controlled-tables.test.ts`; la nota de ADR-013 | V1 a V5 en verde; F1 a F11 al peso |
| B | `src/app/(app)/plan/flujo/`; `src/features/cash-flow/`; `src/features/plan/` (solo la entrada); `src/lib/copy/es.ts`; `docs/GLOSSARY.md`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/` (la ruta) | axe y el caso E2E en verde; capturas frente a los comps aprobados |
| Cierre | `specs/011-flujo-liquidez/evidence.md`; el maestro (§15.1) | V6; SC-006 a SC-008 |

**Por qué dos PR, en este orden.** El PR B (la ruta, los componentes, el copy y el
caso E2E) **depende de los comps 11·1 a 11·3 aprobados**, que se piden después de
Clarify y pueden tardar; el PR A no los necesita. El PR A trae las **dos
migraciones**, que se aplican **en producción antes de su merge** (paso 6) y se
verifican allí (`supabase migration list`, `closure.sql` en solo lectura); así el
PR B se construye sobre una base y unas lecturas ya verificadas en producción, y
no mezcla una migración con la interfaz en una misma revisión (34.27.6).

Cada PR conserva su alcance. El PR A no toca `src/app/`, `src/features/` ni el
copy de la interfaz (solo los errores de `es.ts`); el PR B no toca migraciones,
pruebas SQL, `src/lib/db/`, la exportación ni la restauración. **Ninguno toca
`src/domain/credits/`, `src/domain/net-worth/`, `src/domain/recurrences/`,
`src/domain/metrics/` ni las tablas o funciones de la 007 a la 010.** Si una
tarea necesita algo de otra lista, se para y se plantea al gestor.

## Verificaciones humanas

| Verificación | Quién | Cuándo |
| --- | --- | --- |
| SC-006 (responder entró, salió, por confirmar y «a la vista» en < 2 min a 390) y SC-007 (explicar por qué lo previsto y lo real no se suman, por qué «a la vista» no es disponible y por qué la cobertura es teórica) | los dos fundadores, con escenarios ficticios | paso 9 |
| VoiceOver en iPhone con Safari sobre US1, US2 y US3 | un fundador | paso 9 |
| Capturas frente a los comps aprobados | fundadores | PR B |
| Migraciones en producción | gestor, con el «sí» de un fundador | paso 6 |
| Observación con datos reales de K: un mes con «ya pasó» y «por confirmar», y la revisión del gasto esencial | los dos fundadores con su uso; la registra el gestor | **nivel B** (32.3); no bloquea la aceptación |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Lo previsto y lo real se combinan en una cifra, o se lee un «disponible» | La lectura y el dominio no devuelven cifras combinadas (FR-020); prueba de propiedad; prueba de copy (R10); SC-004 y SC-005 |
| Una cuota de crédito cuenta dos veces (recurrencia y tabla) | Una sola fuente por cuota (R5; FR-030); F3 lo prueba, también al desvincular |
| Un abono se cuenta como gasto o cambia una métrica | El abono es un evento de crédito y va en su fila, fuera de «salió» y de la diferencia (FR-032; F1b); V5 compara las métricas con y sin Flujo |
| Una recurrencia no vinculada repite la cuota de la tabla | Las cuotas de la tabla van en su línea, sin total combinado, con el aviso de posible doble registro (FR-030; F3b) |
| El dinero de una meta cuenta dos veces con su cuenta | El vínculo es informativo y nunca resta; «apartado para metas» no da un «libre» (FR-052); F7 |
| Lo privado del otro se filtra por lo previsto o por «tu parte» | Proyección autorizada de la 007; error indistinguible; equivalencia byte a byte de F9; pgTAP 20b (V3) |
| Un saldo viejo aparenta liquidez | Fecha más antigua y recuento de desactualizadas por grupo (FR-043); «saldos declarados»; F6 |
| La cobertura se lee como garantía | «Teórica», supuestos visibles, truncada (R7); SC-007 |
| La expansión de recurrencias hace lenta la ruta | Un mes por vez (R4); alerta de p95 |
| Cambian los contratos de la 007 a la 010 antes del PR A | R3, R5 y R6 los leen tal cual; el gestor revisa el Plan si cambian (28.18, condición 7) |
| El caso E2E empuja `e2e` por encima de su presupuesto | El gestor mide con los casos de la 009 y la 010 antes del PR B (R8); el caso se reduce, sin subir presupuestos |

## Project Structure

### Documentation (this feature)

```text
specs/011-flujo-liquidez/
├── spec.md                     # Specify y Clarify (decisión 40)
├── clarify-preguntas.md        # C-1 a C-15, para los fundadores
├── plan.md                     # este archivo
├── data-model.md               # tablas, restricciones, cifras derivadas
├── contracts/
│   └── casos-sinteticos.md     # F1 a F11, con el resultado esperado
├── tasks.md                    # Tasks (34.27.6, mismo PR)
├── checklists/requirements.md
├── design-prompt.md            # después de Clarify: los comps 11·1 a 11·3
└── evidence.md                 # en el PR de cierre
```

### Source Code (repository root)

```text
supabase/
├── migrations/<ts>_cash_flow_tables.sql · <ts>_cash_flow_functions.sql
├── tests/20_cash_flow.test.sql · 20a_cash_flow_tables.test.sql · 20b_cash_flow_privacy.test.sql
└── restore/                    # solo si R9 lo necesita
src/
├── domain/cash-flow/           # month (real, previsto, abonos), liquidity, coverage, staleness
├── lib/db/cash-flow.ts
├── features/cash-flow/         # entra y sale, dónde está el dinero, cobertura, hojas
└── app/(app)/plan/flujo/
tests/
├── fixtures/cash-flow/cases.ts
├── integration/cash-flow.test.ts · cash-flow-privacy.test.ts · restore-cash-flow.test.ts
└── e2e/budgets.e2e.ts          # un caso
```

**Structure Decision**: el monolito modular de siempre; un módulo de dominio y uno
de funcionalidad nuevos, sin capas ni dependencias nuevas.

## Complexity Tracking

| Complejidad | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Lo previsto con cuatro formas (fijo, rango, condicional, desconocido) | ADR-017 §2: un rango no se colapsa y un condicional no se suma | Un solo importe previsto: inventaría precisión (DEC-R17) |
| Dos fuentes posibles para una cuota | La 009 permite vincular la cuota a una recurrencia (FR-052 de la 009) | Solo la recurrencia: los créditos sin recurrencia no mostrarían su cuota |

## Nivel C (no bloquea; 34.27.5)

Canales laterales y temporales, mediciones estadísticas de rendimiento y pruebas
de carga, laboratorio de dispositivos, la revisión legal del copy, flujo de
terceros o de grupos de más de dos e importación de extractos (spec, «Nivel C»).
Ninguna tarea de [tasks.md](tasks.md) depende de ellos.

## Lo que no es pregunta, pero queda pendiente

- **El registro en el maestro** de las respuestas de Clarify está en la decisión
  40, con la aceptación de ADR-024.
- **El ingreso compartido** queda para después (C-11 en (a)); la 28.9 sigue
  diciendo su limitación.
- **Proyecciones y escenarios** (el último bloque) parte del contrato de salida
  de la spec y amplía la política de ADR-024 con ADR-i; no la sustituye.
