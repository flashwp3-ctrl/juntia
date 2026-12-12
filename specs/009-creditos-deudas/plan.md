# Implementation Plan: 009 · Créditos y deudas

**Branch**: `claude/009-creditos-deudas-docs-c2dbd1` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: la spec, con Clarify hecho el 11 de diciembre de 2026 (C-1 a C-8,
«Sí, todas (a)»), y [ADR-022](../../docs/adr/ADR-022-creditos-y-amortizacion.md)
· Créditos y amortización, **Propuesto** en este mismo PR. `main` en `4c1aab9`.

**Status**: Draft — fase Plan, en el mismo PR documental que Specify, Clarify y
Tasks (34.27.6). Nada se implementa hasta el merge de este PR y la aceptación de
ADR-022 (ADR-012).

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y ADR-022
> fijan: qué toca cada PR, qué pruebas añade, en qué orden y quién hace cada
> verificación humana. **No reabre** la spec, Clarify ni el ADR. Las decisiones
> locales y reversibles del Plan están en «Decisiones del Plan» (R1 a R10), cada
> una con su alternativa. Se escribe con los criterios proporcionales de la
> 34.27.5: este Plan no tiene `research.md`, `quickstart.md` ni un contrato por
> capa, como sí tuvo la 008. En este archivo `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9). **Todos los importes son ficticios.**
>
> **Cómo se escribió.** `/speckit-plan` no se puede invocar desde un agente
> (`disable-model-invocation`), como en la 006 a la 008. Sí se ejecutó, con el
> procedimiento de identidad de ADR-012 (`[V]` 4), el script de Spec Kit que la
> skill usa: `speckit_check` (OK) → `setup-plan.sh --json` (copió la plantilla) →
> `speckit_check` (OK) y `speckit_scope` (OK). El contenido se escribió a mano
> después, con la estructura de los Planes anteriores.

## Fase y dependencias

- **La 009 pasa a implementación cuando se mergee este PR y se acepte ADR-022.**
  La 008 es la spec anterior; si su aceptación sigue abierta al empezar el PR A,
  el gestor decide si se solapan (28.18).
- **Uso con datos reales.** Ya empezó o empieza con la 008 (34.28). Por eso **cada
  migración de esta spec exige una copia previa real y el «sí» de un fundador**
  (32.4), y la corre el gestor.
- **Lo pendiente de P0 en los niveles B y C** (maestro §15.1) no bloquea este
  slice ni se da por superado.
- **Congelación de despliegues del nivel B.** Si rige una (25.5, 30.6), el PR A
  y el PR B no se despliegan ni se mergean a `main` mientras dure, salvo
  excepción expresa de los fundadores. No frena el trabajo documental ni el
  trabajo en ramas.
- **Orden de la aceptación de ADR-022.** Con el GO definitivo de GPT, en este
  mismo PR y **antes del merge**, ADR-022 pasa a Aceptado con la fecha del GO, y
  el maestro (35.9) lo anota. El merge cierra T000.

## Summary

Una capa nueva y opcional en `/plan/creditos`. Cada crédito de Yo o de Nosotros
guarda sus condiciones y una lista de eventos de solo inserción: abonos, cuota
del banco, seguros y saldo del extracto. El dominio calcula al leer la tabla, el
saldo de hoy, lo pagado por componente, la fecha estimada y la simulación. **No
cambia ninguna cifra existente** (C-1): los eventos no son movimientos y no
entran en `transactions`. La cuota sigue siendo el gasto de su recurrencia, y el
crédito solo se vincula a ella para mostrarla.

**Reparto: dos PR de implementación** (34.27.6, «dos si la migración va antes»):

- **PR A**: migración, funciones de escritura y lectura, dominio, `src/lib/db/`,
  exportación, borrado, restauración, pgTAP e integración.
- **PR B**: la ruta, las pantallas, el copy, el caso E2E y axe.

## Technical Context

**Language/Version**: TypeScript (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17.

**Primary Dependencies**: las de `main`, **sin cambios**. Ninguna biblioteca de
cálculo financiero ni de decimales: la aritmética es `bigint` (ADR-022 §3).

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private`, lecturas en
`public`; ADR-013). **Tres tablas nuevas** ([data-model.md](data-model.md));
ninguna tabla existente gana columnas; ninguna función existente se redefine.

**Testing**: dominio (Vitest) con los casos de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) y pruebas de
propiedad; pgTAP (`supabase/tests/18*.test.sql`); integración
(`tests/integration/credits*.test.ts`); componentes (RTL); **un caso E2E en una
spec existente** (R8); axe con sesión; ensayo de restauración.

**Target Platform**: navegadores modernos; los fundadores usan iPhone con Safari y escritorio; Vercel Hobby.

**Performance Goals**: maestro §15.7 (CLS = 0 con esqueleto, INP < 200 ms al
guardar, sin scroll horizontal de 360 a 1440, objetivos de 44 px). La tabla de
hasta 480 cuotas se calcula en el servidor; el único control nuevo de rendimiento es la
**alerta simple de p95** de la ruta (34.27; FR-113).

**Constraints**: tope E2E de 6 de 6 sin aumentarlo; presupuestos de jobs de
`docs/TESTING.md` §9 sin moverlos; ningún agente lanza CI ni toca producción;
migraciones de producción por el gestor con copia y «sí» (32.4); sin Docker ni
Supabase local (las pruebas de base van al gate de CI, o a `juntia-dev` cuando
el gestor lo asigne); sin cifras reales.

**Scale/Scope**: 2 personas y una pareja. 1 migración de tablas y 1 de funciones;
3 tablas; ~6 escrituras (crear, editar, archivar, registrar evento, anular
evento, fijar responsabilidad); 2 lecturas; 1 ruta con lista y detalle; 3
patrones nuevos de Claude Design.

## Constitution Check — comprobación de jerarquía

Ninguna contradicción con el maestro, los ADR aceptados ni `docs/design/`. La
spec no enmienda §5.1, DEC-G04, ADR-016 ni ADR-021 (C-1, C-7).

### Propuestas `[P]` que toca el slice

Las tres son de ADR-022. **Las aceptaron los dos fundadores el 11 de diciembre
de 2026**, con el literal «Sí, aceptamos» (Alejandro, en nombre de ambos;
maestro, decisión 35.10). Aceptaron también la tolerancia del contraste
externo. ADR-022 quedó Aceptado el 11 de diciembre de 2026 con el GO definitivo de GPT (#178, `7a2f3c4`).

| Propuesta | Dónde | Lo aceptado |
| --- | --- | --- |
| Día de pago | ADR-022 §2 | Del 1 al 31; en un mes sin ese día, el último, y el mes siguiente vuelve al día declarado |
| Sin prorrateo por días | ADR-022 §4 y §9 | El abono reduce el interés desde la cuota siguiente; el simulador lo declara como supuesto, y el anclaje corrige la diferencia con el banco |
| Tolerancia del aviso | ADR-022 §3.7 | `máx($100; 0,05 %)` de la parte de capital e interés de la cuota, frente a la teórica del último tramo; nunca bloquea |
| Tolerancia del contraste externo | ADR-022, «Evidencia» | ≤ $5 por cuota, en interés y en capital de cada fila |

### Verificaciones `[V]` que toca el slice

V1 a V8 de ADR-022. Dónde se cierra cada una está en «Orden de ejecución». V3 y
V8 (contraste externo) **bloquean la aceptación** y no son pruebas de CI.

### ADR que necesita el slice

**ADR-022**, en este PR, Propuesto. Su aceptación por los fundadores es
condición para empezar el PR A. Ningún otro ADR cambia; las notas de inventario
de ADR-013 las escribe el PR A (R9).

## Decisiones del Plan

Locales y reversibles. Cada una con su alternativa descartada.

- **R1 · Redondeo del interés.** Al peso, con los empates hacia arriba, sobre el
  saldo en pesos enteros. Las unidades menores solo aparecen en la frontera
  (`× 100`). *Alternativa:* calcular en unidades menores y redondear al final.
  Daría centavos intermedios que el banco no muestra.
- **R2 · Cuota con tasa 0.** `⌊P / n⌋`, con el resto en la última (S6). *Alternativa:*
  redondear al peso más cercano. Podría dejar la última cuota menor que las demás
  o negativa con `n` grande.
- **R3 · Fin de la tabla.** Termina en la primera cuota cuyo saldo más interés no
  pasa de la parte de capital e interés, o en la cuota `n` si llega antes. Esa
  última paga el saldo y su interés (S1, S2 y S4b). *Alternativa:* forzar
  siempre `n` cuotas. Con «reducir plazo» no hay `n`.
- **R4 · Orden de los eventos del mismo día.** Un abono o un ancla con la fecha
  de vencimiento de una cuota se aplica **después** de esa cuota (ADR-022 §4).
  Entre eventos del mismo día, por clase: primero el ancla, luego la cuota del
  banco y los seguros, y al final el abono. Dentro de una
  clase, por `created_at` e `id`. El resultado no depende del orden de lectura.
  *Alternativa:* solo por `created_at`. Haría que un ancla registrada después de
  un abono del mismo día lo borrara.
- **R5 · La base valida la tabla completa** (ADR-022 §5, enmendado tras F178-01
  y F178-02). Las RPC de escritura son públicas para `authenticated`, así que
  nada de lo que llega se da por validado. Cada función de escritura, con
  `juntia_writer` y sin `service_role`:
  1. resuelve **primero la idempotencia** con `idempotency_records` (ADR-013
     §3), antes de cualquier validación: un reintento ya aplicado devuelve su
     resultado original;
  2. bloquea el crédito y exige la versión esperada;
  3. lee los eventos en esa misma transacción, así que la versión y los eventos
     validados son del mismo estado;
  4. recalcula la tabla en PL/pgSQL (`juntia_private.credit_validate`) y
     rechaza sin escribir si se violan FR-025, FR-031 o FR-034;
  5. escribe, sube la versión y audita.

  El dominio TypeScript calcula para la interfaz y la acción valida antes de
  llamar, **solo para dar un buen mensaje**. La versión esperada sigue
  ordenando la concurrencia: si cambió, la acción vuelve a leer. Todos los eventos pasan por **una**
  función, `juntia_private.credit_record_event`, para no repetir el bloqueo ni la validación.
  *Alternativa:* una función por clase de evento. Cuatro caminos con el mismo
  bloqueo.
- **R6 · Lecturas.** Para la lista, `public.credits_screen(context)` devuelve los
  créditos visibles con sus eventos no anulados. Para el detalle,
  `public.credit_detail(id)` devuelve un crédito, sus eventos (con los anulados,
  para el historial), su responsabilidad y su recurrencia vinculada, si es del
  mismo contexto. Un crédito ajeno devuelve **el mismo error** que uno que no
  existe (FR-071). *Alternativa:* leer las tablas por RLS desde el cliente. Hay
  menos control de qué se revela en los errores.
- **R7 · Vínculo con la recurrencia.** Trigger de mismo contexto sobre
  `credits.recurring_rule_id`: el dueño debe coincidir, o el grupo. Las cuotas
  registradas salen de `recurring_occurrence_links` del lado del servidor, solo
  si el usuario puede leer la recurrencia. **Ninguna escritura del crédito
  escribe en `recurring_*`** (FR-052, FR-053). *Alternativa:* guardar el vínculo
  en la recurrencia. Tocaría una tabla existente.
- **R8 · Caso E2E.** Va como un caso nuevo en `tests/e2e/budgets.e2e.ts` (spec
  5): crear un crédito en curso, ver el saldo y registrar un abono.
  **Verificado el 11 de diciembre de 2026:**
  - **Tiempo.** El job `e2e` tiene un presupuesto de 660 s (`docs/TESTING.md`
    §9). Sus últimas 10 corridas verdes (PR A y PR B de la 008) midieron de
    363 a 528 s, así que hay entre 130 y 300 s de margen para un caso.
  - **Selector.** `scripts/e2e-select.mjs` asigna `src/app/(app)/plan/` a la
    spec 5, no a la 4. En `goals.e2e.ts` (spec 4), el caso no correría en los
    PR que tocan `/plan/creditos` sin cambiar el selector. En `budgets.e2e.ts`
    corre sin tocarlo, y la spec 5 ya es el área de Plan (`docs/TESTING.md`,
    «Tope de specs E2E»).

  Por eso cambia el archivo propuesto en la primera versión de este Plan. El
  gestor vuelve a medir antes del PR B. *Alternativa descartada:*
  `goals.e2e.ts` más una regla nueva del selector, porque toca la CI sin
  necesidad.
- **R9 · Inventario.** Las tres tablas entran en la lista de tablas controladas
  (`controlled-tables.test.ts` y `01_privileges.test.sql`), en `scope.sql` y
  `closure.sql`, en la exportación (`src/lib/db/export.ts`: lo propio y lo de
  Nosotros, nunca lo privado del otro), en `12_restore_schema.test.sql` y en el
  protocolo de restauración. Como la 008, si los eventos impiden restaurar con
  los triggers activos, lo resuelve con un protocolo propio de carga
  (`supabase/restore/credits-load-*.sql`) y **no** suspendiendo triggers.
- **R10 · Copy.** En `src/lib/copy/es.ts`. Los términos nuevos («abono a
  capital», «reducir plazo», «reducir cuota», «saldo del extracto», «punto de
  partida», «sin desglosar», «responsabilidad acordada») entran en
  `docs/GLOSSARY.md` en el PR B, con los comps aprobados (FR-086). La fecha de
  terminación siempre lleva «estimada». El simulador siempre empieza «con estos
  supuestos».

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | **Aceptación de ADR-022**: pasa a Aceptado con la fecha del GO, en este mismo PR (sus tres propuestas ya están aceptadas, 35.10) | gestor, con el texto de los fundadores | GO definitivo de GPT |
| 1 | Merge de este PR (Specify, Clarify, Plan, Tasks, ADR-022 Aceptado); cierra T000 | fundadores | paso 0 |
| 2 | **Comps** de los tres patrones nuevos ([design-prompt.md](design-prompt.md)) aprobados a 390 y 1440 px | fundadores | puede correr en paralelo con 1 |
| 3 | **PR A**, en borrador; la primera tarea bloqueante son los casos sintéticos en verde | agente | 1 |
| 4 | Gate del candidato del PR A y su revisión: pre-revisión adversarial del gestor y luego GPT | gestor | A listo |
| 5 | **Migraciones primero, después el merge** del PR A: copia real (32.4), las dos migraciones, verificación, `supabase migration list`, merge y `closure.sql` en solo lectura | gestor, con el «sí» de un fundador | GO del PR A |
| 6 | **PR B**, en borrador, sobre `main` con A | agente | 2 y 5 |
| 7 | Gate, revisión y merge del PR B (sin migraciones) | gestor y fundadores | GO del PR B |
| 8 | **Contraste externo** (V3, V8) y verificaciones humanas; PR de cierre con `evidence.md` | un fundador y el gestor | A y B en producción |

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_credits_tables.sql` y `<ts>_credits_functions.sql`; `supabase/tests/18_credits.test.sql`, `18a_credits_tables.test.sql`, `18b_credits_privacy.test.sql`, `01_privileges.test.sql` y `12_restore_schema.test.sql`; `src/domain/credits/`; `src/lib/db/credits.ts`, `errors.ts`, `export.ts`; `scope.sql` y `closure.sql`; `tests/fixtures/credits/`; `tests/integration/credits*.test.ts` y `restore-credits.test.ts`; `controlled-tables.test.ts`; la nota de ADR-013 | V1, V2, V4 a V7 en verde; S1 a S8 al peso |
| B | `src/app/(app)/plan/creditos/`; `src/features/credits/`; `src/features/plan/` (solo la entrada); `src/lib/copy/es.ts`; `docs/GLOSSARY.md`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/` (la ruta) | axe y el caso E2E en verde; capturas frente a los comps aprobados |
| Cierre | `specs/009-creditos-deudas/evidence.md`; el maestro (§15.1) | V3 y V8 con su resultado; SC-007 y SC-008 |

Cada PR conserva su alcance. El PR A no toca `src/app/`, `src/features/` ni el
copy de la interfaz (solo los errores de `es.ts`); el PR B no toca migraciones,
pruebas SQL, `src/lib/db/`, la exportación ni la restauración. Si una tarea
necesita algo de la otra lista, se para y se plantea al gestor.

## Verificaciones humanas

| Verificación | Quién | Cuándo |
| --- | --- | --- |
| **Contraste externo** (28.15; V3, V8): la tabla de Juntia frente a un extracto real, en el equipo de un fundador; al repo entra solo el resultado (fecha, tipo de crédito, cuotas comparadas, diferencia máxima por cuota en pesos y su causa, y quién lo hizo) | un fundador | paso 8; **bloquea la aceptación** |
| SC-007 (registrar un crédito en curso en < 3 min a 390) y SC-008 (explicar interés frente a capital y plazo frente a cuota) | los dos fundadores, con escenarios ficticios | paso 8 |
| VoiceOver en iPhone con Safari sobre US1, US2 y US3 | un fundador | paso 8 |
| Capturas frente a los comps aprobados | fundadores | PR B |
| Migraciones en producción | gestor, con el «sí» de un fundador | paso 5 |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| La tabla no coincide con el banco | Casos sintéticos al peso (V2) y contraste externo antes de aceptar (V3); si falla por algo que no es un seguro ni una fecha, versión 2 del algoritmo (ADR-022, «Evidencia») |
| Doble conteo entre la cuota-gasto, el abono y el saldo | Los eventos no son movimientos (ADR-022 §1); V6 compara todas las métricas con y sin créditos sobre el mismo dataset |
| Dos abonos a la vez suman más que el saldo | Bloqueo de la fila, versión esperada y validación en la base (R5); prueba de carrera con `locked-race.ts` (V4) |
| Una llamada directa a la RPC se salta la validación del dominio | La base es la autoridad (R5; ADR-022 §5); prueba negativa de llamada directa en T007 y T012 |
| El dominio y `credit_validate` divergen | S1 a S8 corridos contra los dos con las mismas cifras (T001, T007); el algoritmo cambia de versión en los dos a la vez |
| Un abono con fecha pasada, una anulación o una revisión deja un abono posterior por encima del saldo | Validación sobre la tabla completa recalculada (FR-034; R5); casos en T012 y T013 |
| Un crédito de Yo se filtra a Nosotros | RLS, lecturas con error indistinguible (R6), vínculo de mismo contexto (R7), exportación por persona; pgTAP 18b (V5) |
| La restauración rompe por los triggers de solo inserción | Protocolo de carga propio (R9) y su ensayo |
| El caso E2E empuja `e2e` por encima de su presupuesto | El gestor lo mide antes del PR B (R8); si no cabe, el caso se reduce y no se suben los presupuestos |
| Una tabla de hasta 480 cuotas a 390 px | Patrón nuevo de Claude Design (design-prompt.md, patrón 2) |

## Project Structure

### Documentation (this feature)

```text
specs/009-creditos-deudas/
├── spec.md                     # Specify y Clarify
├── plan.md                     # este archivo
├── data-model.md               # tablas, restricciones y cifras derivadas
├── contracts/
│   └── casos-sinteticos.md     # S1 a S8, con la tabla esperada
├── design-prompt.md            # Claude Design, solo los tres patrones nuevos
├── tasks.md                    # Tasks (34.27.6, mismo PR)
├── checklists/requirements.md
└── evidence.md                 # en el PR de cierre
```

### Source Code (repository root)

```text
supabase/
├── migrations/<ts>_credits_tables.sql · <ts>_credits_functions.sql
├── tests/18_credits.test.sql · 18a_credits_tables.test.sql · 18b_credits_privacy.test.sql
└── restore/credits-load-start.sql · credits-load-end.sql   # solo si R9 lo necesita
src/
├── domain/credits/             # rate, schedule, balance, simulate, shares, staleness
├── lib/db/credits.ts
├── features/credits/           # lista, detalle, tabla, hojas, simulador
└── app/(app)/plan/creditos/    # lista y [id]
tests/
├── fixtures/credits/cases.ts
├── integration/credits.test.ts · credits-races.test.ts · credits-privacy.test.ts · restore-credits.test.ts
└── e2e/budgets.e2e.ts          # un caso
```

**Structure Decision**: el monolito modular de siempre; un módulo de dominio y uno
de funcionalidad nuevos, sin capas ni dependencias nuevas.

## Complexity Tracking

| Complejidad | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Aritmética de punto fijo con `bigint` | Exactitud al peso sin flotantes (ADR-002; ADR-022 §3) | `number`: errores en tasas y plazos largos |
| Eventos de solo inserción con anulación | Auditoría y recálculo (ADR-007) | Editar las condiciones en el sitio: se pierde la historia de los abonos |
| Validación decisiva en la base (F178-01) | Ninguna escritura persiste una tabla inválida, aunque se llame directo a la API | Solo en el dominio: una RPC pública se la salta. Retirar `execute` a `authenticated`: exige `service_role` o un rol con secreto |

## Nivel C (no bloquea; 34.27.5)

Canales laterales y temporales, mediciones estadísticas de rendimiento y pruebas
de carga, laboratorio de dispositivos, la revisión legal del copy del simulador,
y créditos de terceros o de grupos de más de dos (spec, «Nivel C»). Ninguna
tarea de [tasks.md](tasks.md) depende de ellos.

## Lo que no es pregunta, pero queda pendiente

- **El registro en el maestro** (decisión 35: C-1 a C-8 y ADR-022 con sus
  `[P]`) va en este mismo PR, por encargo del gestor; la aceptación formal de
  ADR-022 se anota ahí cuando ocurra.
- **ADR-f** (Cuentas y patrimonio) decide si el capital de la cuota sale del
  consumo. Hasta entonces la limitación se rotula (FR-064).
