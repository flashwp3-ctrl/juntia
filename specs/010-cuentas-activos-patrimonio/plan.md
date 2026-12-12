# Implementation Plan: 010 · Cuentas, activos y patrimonio

**Branch**: `claude/010-cuentas-activos-patrimonio-docs` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: la spec, con Clarify hecho el 12 de diciembre de 2026 (C-1 a C-15, todas en (a); «Session 2026-12-12 · Clarify»),
y [ADR-023](../../docs/adr/ADR-023-cuentas-bienes-y-patrimonio.md) · Cuentas,
bienes y patrimonio, **Aceptado** el 12 de diciembre de 2026 en este mismo PR (GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`).

**Status**: Draft — fase Plan, en el mismo PR documental que Specify, Clarify y
Tasks (34.27.6). Nada se implementa hasta el merge de este PR, la
aceptación de ADR-023 y la de la 009 (ADR-012; 28.18, condición 6).

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y ADR-023
> fijan: qué toca cada PR, qué pruebas añade, en qué orden y quién hace cada
> verificación humana. **No reabre** la spec, Clarify ni el ADR. Las decisiones
> locales y reversibles del Plan están en «Decisiones del Plan» (R1 a R11), cada
> una con su alternativa. Se escribe con los criterios proporcionales de la
> 34.27.5, como la 009: sin `research.md`, `quickstart.md` ni un contrato por
> capa. En este archivo `[P]` significa **propuesta** y `[V]`, **verificación
> pendiente** (maestro §15.9). **Todos los importes son ficticios.**
>
> **Cómo se escribió.** `/speckit-plan` no se puede invocar desde un agente
> (`disable-model-invocation`), como en la 006 a la 009. El contenido se escribió
> a mano con la estructura del Plan de la 009, en el worktree asignado y con
> `speckit_check` y `speckit_scope` en `OK` antes de escribir y después.

## Fase y dependencias

- **La 010 pasa a implementación cuando se mergee este PR y se acepte ADR-023**
  (decisión 37, «Lo que esta decisión no autoriza»). La 009 ya está aceptada con
  salvedades y en producción desde el 12 de diciembre de 2026 (decisión 36), así
  que la condición 6 de la 28.18 se cumple.
- **El contrato de la 009 no cambia** (28.18, condición 7): esta spec lee
  `creditBalanceAt`, `creditShares` (solo para los créditos) y
  `public.credits_screen` tal como están en `main` y no escribe en las tablas de
  créditos.
- **Uso con datos reales.** La 34.28 es una **habilitación técnica** tras la 008, no el inicio del uso diario: los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día (decisión 36.3). Aun así, **cada migración
  de esta spec exige una copia previa real y el «sí» de un fundador** (32.4), y
  la corre el gestor.
- **Lo pendiente de P0 en los niveles B y C** (maestro §15.1) no bloquea este
  slice ni se da por superado.
- **Congelación de despliegues del nivel B.** Si rige una (25.5, 30.6), el PR A y
  el PR B no se despliegan ni se mergean a `main` mientras dure, salvo excepción
  expresa de los fundadores. No frena el trabajo documental ni en ramas.
- **Orden de la aceptación de ADR-023.** Con Clarify respondido, ADR-023 ajustado
  y el GO definitivo de GPT, pasó a Aceptado el 12 de diciembre de 2026 en este
  mismo PR y **antes del merge** (GO sobre el HEAD `6f033bc`), y el maestro lo
  anota en la decisión 37. El merge cierra T000.

## Summary

Una capa nueva y opcional en `/plan/patrimonio`. Cada elemento (cuenta o
producto, bien u otra deuda) es de Yo o de Nosotros y guarda su historia como
**fotos de solo inserción**: un importe declarado a una fecha. El dominio calcula
al leer la foto vigente, los activos, las deudas (con los créditos de la 009,
cuyo saldo da su propio motor), el patrimonio neto, «tu parte de lo de Nosotros»
y lo desactualizado. **No cambia ninguna cifra existente**: las fotos no son
movimientos y no entran en `transactions`.

**Reparto: dos PR de implementación** (34.27.6, «dos si la migración va antes»):

- **PR A**: migración, funciones de escritura y lectura, dominio, `src/lib/db/`,
  exportación, borrado, restauración, pgTAP e integración.
- **PR B**: la ruta, las pantallas, el copy, el caso E2E y axe.

## Technical Context

**Language/Version**: TypeScript (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17.

**Primary Dependencies**: las de `main`, **sin cambios**. Ninguna biblioteca nueva.

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private`, lecturas en
`public`; ADR-013). **Cuatro tablas nuevas** ([data-model.md](data-model.md));
ninguna tabla existente gana columnas; ninguna función existente se redefine.

**Testing**: dominio (Vitest) con los casos de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) y pruebas de
propiedad; pgTAP (`supabase/tests/19*.test.sql`); integración
(`tests/integration/net-worth*.test.ts`); componentes (RTL); **un caso E2E en una
spec existente** (R7); axe con sesión; ensayo de restauración.

**Target Platform**: navegadores modernos; los fundadores usan iPhone con Safari y escritorio; Vercel Hobby.

**Performance Goals**: maestro §15.7 (CLS = 0 con esqueleto, INP < 200 ms al
guardar, sin scroll horizontal de 360 a 1440, objetivos de 44 px). El cálculo es
una suma de decenas de filas más el saldo de cada crédito, que ya calcula la 009;
el único control nuevo de rendimiento es la **alerta simple de p95** de la ruta
(34.27; FR-113).

**Constraints**: tope E2E de 6 de 6 sin aumentarlo; presupuestos de jobs de
`docs/TESTING.md` §9 sin moverlos; ningún agente lanza CI ni toca producción;
migraciones de producción por el gestor con copia y «sí» (32.4); sin Docker ni
Supabase local (las pruebas de base van al gate de CI, o a `juntia-dev` cuando el
gestor lo asigne); sin cifras reales.

**Scale/Scope**: 2 personas y una pareja. 1 migración de tablas y 1 de funciones;
4 tablas; 8 escrituras; 2 lecturas; 1 ruta con resumen, listas y detalle; 2 o 3
patrones nuevos de Claude Design.

## Constitution Check — comprobación de jerarquía

Ninguna contradicción con el maestro, los ADR aceptados ni `docs/design/`. Con
las respuestas de Clarify (C-10 y C-11 en (a)), la spec no enmienda §5.1,
DEC-G04, §7.3, ADR-010, ADR-021 ni ADR-022, y no hace falta ningún otro ADR.

### Propuestas `[P]` que toca el slice

Las quince de Clarify (C-1 a C-15), **resueltas** por los fundadores el 12 de
diciembre de 2026, todas en (a). ADR-023 no añade propuestas propias.

### Verificaciones `[V]` que toca el slice

V1 a V6 de ADR-023. Dónde se cierra cada una está en «Orden de ejecución».
Ninguna es un contraste externo: a diferencia de la 009 (28.15), aquí no hay un
algoritmo que contrastar con un banco.

### ADR que necesita el slice

**ADR-023**, en este PR, **Aceptado** el 12 de diciembre de 2026 (GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`). Su
aceptación era condición para empezar el PR A. Ningún otro ADR cambia; las notas de inventario
de ADR-013 las escribe el PR A (R8).

## Decisiones del Plan

Locales y reversibles. Cada una con su alternativa descartada.

- **R1 · Una tabla de elementos para las tres clases.** Cuentas, bienes y otras
  deudas comparten forma (nombre, contexto, tipo, fotos), así que viven en
  `net_worth_items` con `item_class`. *Alternativa:* una tabla por clase. Tres
  veces RLS, funciones, exportación y borrado para la misma forma.
- **R2 · Las fotos no llevan versión esperada.** Una foto es de solo inserción y
  no cambia el elemento: dos fotos simultáneas quedan las dos y rige la registrada
  después (FR-021; SC-004). La versión ordena solo lo que cambia el elemento
  (nombre, participación, estado, vínculo). *Alternativa:* versión en cada foto.
  Haría que «Revisar saldos» fallara entero porque la pareja actualizó otro
  elemento.
- **R3 · «Revisar saldos» es una sola escritura.** `record_net_worth_snapshots`
  recibe varias fotos y las inserta todas o ninguna, con una clave de idempotencia
  para el lote (FR-025). Cada fila es de una de dos clases:
  - **importe nuevo** (`kind = 'new'`): se inserta siempre que sea válido; nunca
    se rechaza porque exista otra foto (R2);
  - **«sin cambio»** (`kind = 'confirm'`): lleva `confirms_snapshot_id`, la foto
    vigente que la persona vio al abrir la hoja, y se inserta con ese importe y la
    fecha de hoy **solo si esa foto sigue siendo la vigente**.

  La comprobación es **transaccional en la base**: la función bloquea
  (`for update`, sin subir la versión) las filas de los elementos del lote en
  orden de `id`, para no crear bloqueos cruzados, y con ellas bloqueadas calcula
  la foto vigente de cada «sin cambio». Si alguna ya no es la confirmada, rechaza
  el lote entero sin escribir (error propio, con los `item_id` afectados y su foto
  vigente nueva). Toda otra escritura de fotos (`record_net_worth_snapshots` desde
  la hoja de una foto y `void_net_worth_snapshot`) bloquea la misma fila del
  elemento, así que la comprobación no tiene carrera. La interfaz marca esas
  filas, muestra el saldo nuevo para revisarlo y conserva el resto de los
  borradores; al reenviar, el lote lleva una clave nueva (un reintento con la
  misma clave de un lote ya aplicado devuelve su resultado, F178-02). **No** se versionan las
  fotos (R2). *Alternativas:* (1) una llamada por foto: un error a la mitad dejaría
  el lote a medias; (2) comparar el importe en lugar del id: no distingue una foto
  nueva con el mismo importe de la que se vio; (3) versionar cada foto: contradice
  R2.
- **R4 · Los créditos se leen, no se copian.** La pantalla lee los créditos con
  `public.credits_screen` (ya devuelve en Yo los propios y los de Nosotros con su
  responsabilidad) y calcula su saldo con `creditBalanceAt` del dominio de la
  009. Ninguna tabla nueva guarda un saldo de crédito. *Alternativa:* que
  `net_worth_screen` devuelva también los créditos. Duplicaría una lectura con su
  propia privacidad ya probada.
- **R5 · Reparto propio, sin tope, para la participación.** `creditShares`
  (`src/domain/credits/shares.ts`) delega en `splitAmount`, que lanza un error por
  encima de `MAX_COP_PESOS` = $999.999.999 (`src/domain/money/index.ts`): un
  apartamento de Nosotros de $1.200.000.000 rompería la lectura. Las fotos tienen
  un tope mil veces mayor (`data-model.md`), y **no se baja**. Por eso la
  participación de los elementos usa una función propia,
  `netWorthShares(amount: bigint, members)` en `src/domain/net-worth/shares`:
  pesos enteros en `bigint`, mayor residuo y el desempate de ADR-002 (nota 20.8:
  el empate va a quien entró antes en la pareja), **sin tope**. Pruebas: P5 y
  P5b al peso, y una propiedad que comprueba que, por debajo del tope, da lo
  mismo que `creditShares` con las mismas entradas. Los **créditos** siguen con
  `creditShares` de la 009, sin cambios: su saldo nunca supera el tope.
  *Alternativas:* (1) reutilizar `creditShares` y bajar el tope de la foto a
  $999.999.999: deja fuera bienes reales; (2) quitar el tope de `splitAmount`:
  toca el dinero de los gastos (P0-2) y la 009 sin necesidad.
- **R6 · El patrimonio se calcula en el dominio, no en SQL.** `src/domain/net-worth/`
  recibe los elementos con su foto vigente y los créditos, y devuelve activos,
  deudas, neto, «tu parte» y lo desactualizado. La base solo valida las
  escrituras y aplica la RLS: no hay una cifra de patrimonio que validar (ADR-023
  §3). *Alternativa:* una función SQL de patrimonio. Exigiría recalcular en
  PL/pgSQL el saldo de los créditos, que la 009 solo valida.
- **R7 · Caso E2E.** Va como un caso nuevo en `tests/e2e/budgets.e2e.ts` (spec 5,
  el área de Plan en `scripts/e2e-select.mjs`): crear una cuenta y un bien, ver
  el patrimonio neto y actualizar un saldo con «Revisar saldos». El caso de la
  009 ya ocupa margen en ese job (presupuesto de 660 s, `docs/TESTING.md` §9): el
  gestor mide el job con el caso de la 009 antes del PR B; si no cabe, el caso se
  reduce (por ejemplo, sin el bien) y no se suben los presupuestos.
  *Alternativa:* otra spec E2E. Prohibido por el tope (6 de 6).
- **R8 · Inventario.** Las cuatro tablas entran en la lista de tablas controladas
  (`controlled-tables.test.ts` y `01_privileges.test.sql`), en `scope.sql` y
  `closure.sql`, en la exportación (`src/lib/db/export.ts`: lo propio y lo de
  Nosotros, nunca lo privado del otro), en `12_restore_schema.test.sql` y en el
  protocolo de restauración. Si las fotos de solo inserción impiden restaurar con
  los triggers activos, protocolo propio de carga (`supabase/restore/net-worth-load-*.sql`),
  como la 008 y la 009, **sin** suspender triggers. Nota de inventario en ADR-013.
- **R9 · Copy.** En `src/lib/copy/es.ts`. Los términos nuevos entran en
  `docs/GLOSSARY.md` en el PR B, con los comps aprobados (FR-086). La suma de
  cuentas siempre dice «saldos declarados»; las metas, su nota fija (FR-060);
  nunca «disponible» (FR-085). «Activos» y «pasivos» son internos y nunca salen
  en pantalla (FR-087): el rótulo visible de lo que tienen es «Lo que tienes» en Yo y
  «Lo que tienen» en Nosotros (comp 10·1 aprobado; decisión 39.1).
- **R10 · Los avisos al crear una otra deuda se calculan en el dominio, con lo
  que quien escribe ya ve.** `netWorthWarnings` (`src/domain/net-worth/warnings`)
  es una función pura que recibe el borrador (nombre y contexto) y, **solo del
  mismo contexto**, los créditos activos y los inmuebles sobre planos activos.
  Devuelve el aviso de posible doble conteo (nombre igual, sin distinguir
  mayúsculas, tildes ni espacios sobrantes, al de un crédito; FR-031) y el de la
  constructora (FR-036). La alimenta el servidor (`src/lib/db/net-worth.ts`) con
  la lectura de quien escribe: en Yo, sus créditos **propios** de
  `credits_screen` (no los de Nosotros que también devuelve) y sus elementos de
  Yo; en Nosotros, solo los de Nosotros. Lo privado del otro nunca entra, porque
  ninguna lectura de quien escribe lo devuelve. El aviso **no bloquea** y no es
  un control de seguridad: la base no lo replica. *Alternativa:* calcularlo en
  SQL dentro de `create_net_worth_item`. Obligaría a la función de escritura a
  mirar créditos y a devolver un dato derivado de ellos, con más superficie para
  filtrar lo privado del otro. Los avisos son **una ayuda, no una garantía**:
  comparan nombres y tipos, no detectan una deuda repetida con otro nombre y no
  bloquean (FR-064).
- **R11 · Una variante de la entrada monetaria para Patrimonio.**
  `src/components/ui/amount-input.tsx` tiene `MAX_DIGITS = 9` y
  `MAX_VALUE = 999_999_999`, y una foto admite hasta $999.999.999.999 (FR-012). Se
  **reutiliza el componente** con una prop de límite (por ejemplo,
  `limit?: "standard" | "netWorth"`, por defecto `"standard"`): con `"netWorth"`,
  12 dígitos y $999.999.999.999. El valor por defecto no cambia, así que **los
  límites de gastos, créditos y metas se mantienen** y el global no sube. Los
  importes siguen siendo exactos: $999.999.999.999 está muy por debajo de 2^53, y
  en el transporte viajan como texto en unidades menores (`"99999999999900"`), en
  `bigint` desde la frontera. La variante sirve igual para escribir, editar y
  «Revisar saldos». Pruebas: de componente (T024) y de transporte (T012), con un
  bien de $1.234.567.891. *Alternativa:* subir el tope global. Cambiaría la
  validación de gastos y créditos, que tienen el suyo en la base.

## Comps que se piden (34.27.6, punto 3)

Solo los patrones nuevos de la spec («Patrones de pantalla»). **Aprobados** el 12
de diciembre de 2026 con el literal «Sí, con las (a)» (decisión 39; PR #185): las
capturas con SHA-256 están en `comps/` y lo que muestra cada una, con P-1 a P-10,
en [design-comps.md](design-comps.md). Se hicieron en local con el kit aprobado de
la 009, sin `design-prompt.md`.

| Comp | Qué muestra | Estados mínimos |
| --- | --- | --- |
| **10·1 · Resumen del patrimonio** | Lo que tienen por clase (cuentas y bienes), deudas (créditos con su origen y otras deudas), patrimonio neto, la fecha de cada dato, el recuento de lo desactualizado, la nota de las metas y, en Yo, «tu parte de lo de Nosotros» en un bloque aparte. **Pregunta del comp:** el rótulo visible del total de cuentas y bienes («Lo que tienen» u otro); «Activos» y «Pasivos» no se muestran (FR-087) | normal en Yo; normal en Nosotros; vacío; sin deudas vigentes («ninguna», FR-073); neto negativo; con datos desactualizados; con elementos «sin saldo»; una persona que no comparte nada (Nosotros vacío) |
| **10·2 · Revisar saldos** | Una hoja con varios elementos, el saldo vigente y su fecha, un importe nuevo o «sin cambio» por fila, y un solo guardado | todo desactualizado; mezcla; error de una fila sin perder las demás |
| **10·3 · Bien con su crédito** | Valor del bien, saldo de los créditos vinculados con su origen, la diferencia estimada y el historial de fotos | con un crédito; con el crédito pagado; bien de Nosotros con participación |

Cada uno a 390 y 1440 px, en claro y oscuro. Lo demás (listas, formularios,
hojas de una foto, historial, estados vacío, de carga y de error) reutiliza lo
aprobado y no va a Claude Design. La gráfica de evolución no entra en v1 (C-14).

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | ~~**Clarify** (C-1 a C-15)~~ **hecho** el 12 de diciembre de 2026, todas en (a) | fundadores | — |
| 1 | ~~**Aceptación de ADR-023**~~ **hecha** el 12 de diciembre de 2026, en este mismo PR, con el GO definitivo de GPT sobre el PR #182, HEAD `6f033bc` | gestor | — |
| 2 | Merge de este PR; cierra T000 | fundadores | paso 1 |
| 3 | ~~**Comps** 10·1 a 10·3 aprobados a 390 y 1440 px~~ **hecho** el 12 de diciembre de 2026 (decisión 39; PR #185) | fundadores | — |
| 4 | **PR A**, en borrador; la primera tarea bloqueante son los casos sintéticos en verde | agente | 2 (la 009 ya está aceptada: decisión 36) |
| 5 | Gate del candidato del PR A y su revisión: pre-revisión adversarial del gestor y luego GPT | gestor | A listo |
| 6 | **Migraciones primero, después el merge** del PR A: copia real (32.4), las dos migraciones, verificación, `supabase migration list`, merge y `closure.sql` en solo lectura | gestor, con el «sí» de un fundador | GO del PR A |
| 7 | **PR B**, en borrador, sobre `main` con A | agente | 3 y 6 |
| 8 | Gate, revisión y merge del PR B (sin migraciones) | gestor y fundadores | GO del PR B |
| 9 | Verificaciones humanas; PR de cierre con `evidence.md` | los fundadores y el gestor | A y B en producción |

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_net_worth_tables.sql` y `<ts>_net_worth_functions.sql`; `supabase/tests/19_net_worth.test.sql`, `19a_net_worth_tables.test.sql`, `19b_net_worth_privacy.test.sql`, `01_privileges.test.sql` y `12_restore_schema.test.sql`; `src/domain/net-worth/`; `src/lib/db/net-worth.ts`, `errors.ts`, `export.ts`; `scope.sql` y `closure.sql`; `tests/fixtures/net-worth/`; `tests/integration/net-worth*.test.ts` y `restore-net-worth.test.ts`; `controlled-tables.test.ts`; la nota de ADR-013 | V1 a V5 en verde; P1 a P10 al peso |
| B | `src/app/(app)/plan/patrimonio/`; `src/features/net-worth/`; `src/features/plan/` (solo la entrada); `src/components/ui/amount-input.tsx` (solo la prop de límite, R11); `src/lib/copy/es.ts`; `docs/GLOSSARY.md`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/` (la ruta) | axe y el caso E2E en verde; capturas frente a los comps aprobados |
| Cierre | `specs/010-cuentas-activos-patrimonio/evidence.md`; el maestro (§15.1) | V6; SC-006 a SC-008 |

Cada PR conserva su alcance. El PR A no toca `src/app/`, `src/features/` ni el
copy de la interfaz (solo los errores de `es.ts`); el PR B no toca migraciones,
pruebas SQL, `src/lib/db/`, la exportación ni la restauración. **Ninguno toca
`src/domain/credits/`, las tablas ni las funciones de créditos.** Si una tarea
necesita algo de otra lista, se para y se plantea al gestor.

## Verificaciones humanas

| Verificación | Quién | Cuándo |
| --- | --- | --- |
| SC-006 (dos cuentas y un bien en < 4 min a 390), SC-007 (cinco saldos con «Revisar saldos» en < 2 min) y SC-008 (explicar por qué las metas no suman y qué es «tu parte») | los dos fundadores, con escenarios ficticios | paso 9 |
| VoiceOver en iPhone con Safari sobre US1, US2 y US3 | un fundador | paso 9 |
| Capturas frente a los comps aprobados | fundadores | PR B |
| Migraciones en producción | gestor, con el «sí» de un fundador | paso 6 |
| Observación con datos reales de K: un ciclo de actualización de saldos con los umbrales de C-13 | los dos fundadores con su uso; la registra el gestor | **nivel B** (32.3); no bloquea la aceptación |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Las metas se suman a las cuentas y el mismo dinero cuenta dos veces | No se suman ni se vinculan (FR-060); nota fija; P7 y V4 comparan con y sin metas |
| Un crédito resta dos veces (como crédito y dentro del bien vinculado) | El vínculo solo agrupa (FR-033, FR-064); P4 lo prueba |
| Un elemento de Yo se filtra a Nosotros, o por «tu parte» | RLS, lecturas con error indistinguible, vínculo de mismo contexto, exportación por persona; equivalencia byte a byte de P9; pgTAP 19b (V3) |
| El patrimonio de Yo suma por error «tu parte» | La lectura no devuelve el total combinado; P6 lo comprueba |
| Las fotos viejas aparentan precisión | Fecha en cada dato, marca y recuento de lo desactualizado (FR-040 a FR-042); P10 |
| Mantener los saldos es una carga | «Revisar saldos» en lote (R3) y SC-007; la calibración va al nivel B (32.3) |
| Cambia el contrato de la 009 antes del PR A | R4 y R5 lo leen tal cual; el gestor revisa el Plan si cambia (28.18, condición 7) |
| La restauración rompe por los triggers de solo inserción | Protocolo de carga propio (R8) y su ensayo |
| El caso E2E empuja `e2e` por encima de su presupuesto | El gestor mide con el caso de la 009 antes del PR B (R7); el caso se reduce, sin subir presupuestos |

## Project Structure

### Documentation (this feature)

```text
specs/010-cuentas-activos-patrimonio/
├── spec.md                     # Specify y Clarify
├── clarify-preguntas.md        # C-1 a C-15, registro (todas (a))
├── plan.md                     # este archivo
├── data-model.md               # tablas, restricciones, cifras derivadas
├── contracts/
│   └── casos-sinteticos.md     # P1 a P10, con el resultado esperado
├── tasks.md                    # Tasks (34.27.6, mismo PR)
├── checklists/requirements.md
├── design-comps.md             # comps 10·1 a 10·3 aprobados (decisión 39)
├── comps/                      # capturas aprobadas con SHA-256 y su fuente
└── evidence.md                 # en el PR de cierre
```

### Source Code (repository root)

```text
supabase/
├── migrations/<ts>_net_worth_tables.sql · <ts>_net_worth_functions.sql
├── tests/19_net_worth.test.sql · 19a_net_worth_tables.test.sql · 19b_net_worth_privacy.test.sql
└── restore/net-worth-load-start.sql · net-worth-load-end.sql   # solo si R8 lo necesita
src/
├── domain/net-worth/           # snapshot, totals, shares (netWorthShares, sin tope), staleness, warnings
├── lib/db/net-worth.ts
├── features/net-worth/         # resumen, listas, detalle, hojas, revisar saldos
└── app/(app)/plan/patrimonio/  # resumen y [id]
tests/
├── fixtures/net-worth/cases.ts
├── integration/net-worth.test.ts · net-worth-privacy.test.ts · restore-net-worth.test.ts
└── e2e/budgets.e2e.ts          # un caso
```

**Structure Decision**: el monolito modular de siempre; un módulo de dominio y uno
de funcionalidad nuevos, sin capas ni dependencias nuevas.

## Complexity Tracking

| Complejidad | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Fotos de solo inserción con anulación | Historial y corrección auditada sin movimientos ficticios (ADR-007; propuesta §8.3) | Editar el saldo en el sitio: se pierde la historia y la autoría en Nosotros |
| Participación por elemento | «Tu parte» sin sumar el patrimonio compartido entero a cada uno (propuesta C.8) | Sin participación: obliga a registrar dos veces o a no ver lo de los dos |

## Nivel C (no bloquea; 34.27.5)

Canales laterales y temporales, mediciones estadísticas de rendimiento y pruebas
de carga, laboratorio de dispositivos, la revisión legal del copy, patrimonio de
terceros o de grupos de más de dos e importación de extractos (spec, «Nivel C»).
Ninguna tarea de [tasks.md](tasks.md) depende de ellos.

## Lo que no es pregunta, pero queda pendiente

- **El registro en el maestro** de las respuestas de Clarify y de ADR-023 va en
  una decisión nueva de §15.10, que escribe el gestor.
- **ADR-j** (ingreso compartido) y la parte de ADR-f sobre transferencias pasan a
  Flujo y liquidez (C-9 y C-11); la 28.9 sigue diciendo su limitación.
- **La gráfica de evolución** (C-14) puede añadirse después sin migración: el
  historial de fotos ya basta para calcularla.
