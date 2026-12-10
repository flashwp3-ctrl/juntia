# Implementation Plan: 008 · Presupuesto integral v1 («Distribución mensual») (MVP-2)

**Branch**: `claude/affectionate-liskov-a831c4` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: la spec `specs/008-presupuesto-integral/spec.md` (PR #170, merge
`7494416`), con las decisiones de los fundadores y Clarify (maestro §15.10,
decisión 34, 34.1 a 34.14); ADR-021 · Distribución mensual, aceptado el 10 de
diciembre de 2026 (PR #172; 34.15 a 34.23); los comps y el nombre visible
«Distribución mensual», aprobados el 10 de diciembre de 2026 (PR #171; 34.24;
[design-comps.md](design-comps.md)). `main` en `635120b`.

**Status**: Draft — fase Plan. No avanza a Tasks sin el merge de su PR documental
(ADR-012 §3.1). Este PR no contiene `tasks.md`.

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y ADR-021
> ya fijaron: qué toca cada PR, qué pruebas añade, en qué orden y quién hace cada
> verificación humana. **No reabre** la decisión 34 (34.1 a 34.24), ni la spec, ni
> ADR-021, ni P0. Lo que es **decisión del Plan** (local y reversible) está en
> [research.md](research.md), con su alternativa. Lo que obliga a decidir algo
> fuera de la spec o del ADR va a los fundadores en «Para los fundadores», al
> final, con opciones y recomendación: son **F-1 y F-2**. En este archivo `[P]`
> significa **propuesta** y `[V]`, **verificación pendiente** (maestro §15.9).
> **Todos los importes son ficticios.**
>
> **Cómo se escribió.** `/speckit-plan` no se puede invocar desde un agente
> (`disable-model-invocation`), como en la 006 y la 007. Sí se ejecutó, con el
> procedimiento de identidad de ADR-012 (`[V]` 4, «Condiciones de uso»), el script
> de Spec Kit que la skill usa: `speckit_identity` y la recuperación de
> `feature.json`, `speckit_check` (OK) → `setup-plan.sh --json` (copió la
> plantilla a este archivo) → `speckit_check` (OK) y `speckit_scope` (OK: «todos
> los cambios están en `specs/008-presupuesto-integral/`»). El contenido se
> escribió a mano después, con la estructura de los Planes de la 006 y la 007.

## Fase y dependencias

- **La 008 puede pasar a implementación cuando se mergeen su Plan y sus Tasks.**
  Recurrentes (007) quedó aceptada con salvedades el 9 de diciembre de 2026
  (29.22), así que no hay otra spec en implementación (28.18). Lo pendiente de P0
  en los niveles B y C (maestro §15.1) no bloquea este slice ni se da por
  superado.
- **Este PR es el gate Plan → Tasks** (ADR-012 §3.1). Solo documentos, todos
  dentro de `specs/008-presupuesto-integral/`: no lanza CI (AGENTS 15a).
- **No habilita datos reales.** El uso con datos reales lo rige la 32.1 (siete
  bloques aceptados y en producción); este es el tercero.
- **Lo que este Plan conserva sin tocarlo** (encargo del gestor): **T050**
  (el borrado administrativo de cuentas sigue suspendido por la guardia de A1,
  29.22; ADR-021 §7.3); la salvedad de **T019** (intermitente `57014` en la
  prueba de privacidad de la 007, sin diagnosticar); **T117 a T120** de la 007,
  pendientes expresos de su excepción; la **guardia operativa** del borrado en
  cada migración ([contracts/inventory.md](contracts/inventory.md) §2); y la
  prohibición de habilitar datos reales antes de la 32.1.
- **Este PR no toca** ninguna otra spec, ni el maestro, ni `docs/GLOSSARY.md`, ni
  ningún ADR, ni `CLAUDE.md` ni `AGENTS.md`. Las notas de inventario se
  **escriben** aquí ([contracts/inventory.md](contracts/inventory.md)) y se
  **aplican** en el PR A (ADR-013, contrato de borrado, `docs/TESTING.md`).

## Summary

Una distribución es una **raíz por contexto** (Yo o Nosotros) con **revisiones
inmutables**: toda escritura es una **operación** que inserta una o dos
revisiones y sube la versión una vez (ADR-021 §3.1). Qué rige un mes es una
**función pura** de las revisiones (§3.2); lo asignado de un mes pasado no cambia
porque ninguna escritura lleva un mes anterior al en curso (§3.5), y lo
ejecutado se **calcula al leer**, en una sola sentencia que reparte por destino
los mismos hechos que `metric_months`, con un oráculo en el dominio y la prueba
de que la suma es `total_destinado_neto` (§4). Lo único que cruza de Yo a
Nosotros es la **cifra de lo común**, en su propia tabla y vista por la pareja
solo a través de una proyección `security definer` con un rol dedicado (§2.3,
§5). Ninguna función existente cambia (§1).

El Plan fija lo que el ADR dejó abierto (R3 a R12): los nombres de código, el
largo de «Otro» (40), el instante de referencia con monotonía estricta por raíz
y su conciliación con el reloj simulado y la comprobación final, el orden total
del cursor del historial, la forma canónica de los tramos, la autorización propia
de los componentes, el protocolo de la medición temporal de privacidad y la
restauración con los dos módulos y los dos caminos.

**Reparto en tres PR de implementación** (slices coherentes, no por tabla):

- **PR A · base de datos, seguridad, dominio y ciclo de vida de los datos.** Dos
  migraciones (tablas y funciones; research R2), el dominio
  `src/domain/distribution/`, la capa de servidor sin pantallas
  (`src/lib/db/distribution.ts`, traducción de errores), la exportación, el
  borrado de cuenta y la restauración. Todas las pruebas de pgTAP, integración y
  ensayo de [contracts/ci.md](contracts/ci.md) marcadas «A». Su primera tarea
  bloqueante es la parte dinámica de `[V]` 5 (R14) y, según F-1, la medición de
  `[V]` 8.
- **PR B · pantallas.** La ruta `/plan/distribucion` en Yo y Nosotros con todos
  los estados de 08·1 a 08·12, la edición con su diálogo, el historial, la entrada
  desde Plan, el copy, los requisitos de accesibilidad de los comps (R17), el
  caso E2E en `budgets.e2e.ts`, axe, CLS y las capturas.
- **PR de cierre documental.** `evidence.md`, las `[V]` cerradas con su salida,
  la aceptación con los fundadores y lo que no haya entrado con su PR.

## Technical Context

**Language/Version**: TypeScript (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17 (`supabase/config.toml`).

**Primary Dependencies**: las de `main`, **sin cambios**: Next.js App Router, React, `@supabase/supabase-js`, `@supabase/ssr`, Phosphor con `AppIcon`, Motion, Radix Dialog, Tailwind. Pruebas: Vitest, `@playwright/test`, `@axe-core/playwright`, pgTAP. Nada nuevo.

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private` y lecturas en `public`; ADR-013). Cinco tablas nuevas y un rol nuevo; ninguna tabla existente gana columnas.

**Testing**: dominio (Vitest), pgTAP (`supabase/tests/17*.test.sql` y ampliaciones), integración (`tests/integration/distribution*.test.ts` y ampliaciones), componentes (RTL), E2E (un caso), axe con sesión, ensayo de restauración. Detalle en [contracts/ci.md](contracts/ci.md).

**Target Platform**: navegadores modernos, móvil y escritorio; los fundadores usan iPhone con Safari; Vercel Hobby.

**Project Type**: aplicación web, monolito modular Next.js.

**Performance Goals**: maestro §15.7: **CLS = 0** en la carga de la ruta (con esqueleto; la 26.1 no cubre esta ruta) e **INP < 200 ms** al guardar; sin scroll horizontal en 360, 390, 430, 1024 y 1440; objetivos de 44 px. Lo ejecutado y la proyección se miden con DS-9 (`[V]` 8; R10).

**Constraints**: tope de **6 de 6** specs E2E, sin aumentarlo (FR-113; 28.13); presupuestos de jobs de `docs/TESTING.md` §9, que no se mueven por una medición; ningún agente lanza CI ni toca producción; migraciones de producción por el gestor con el «sí» de Alejandro y la 32.4; sin cifras reales; sin Docker ni Supabase local; privacidad de Yo frente a la otra persona también en tiempos, historial, exportación y errores (ADR-021 §5).

**Scale/Scope**: 2 personas y una pareja. 2 migraciones; 5 tablas; 1 rol (`juntia_figures_reader`); 3 escrituras (con 3 funciones privadas y 3 núcleos), 2 lecturas expuestas, 3 componentes, 3 funciones internas, ~8 triggers; 3 restricciones existentes ampliadas; **ninguna función existente redefinida**. 1 ruta; 12 comps (08·1–08·12). 5 archivos pgTAP nuevos y 2 ampliados; 6 de integración nuevos y 3 ampliados; 1 módulo de dominio; 1 archivo a11y nuevo; 0 specs E2E nuevas.

## Constitution Check — comprobación de jerarquía

*GATE: debe pasar antes de la Fase 0 y se repite después de la Fase 1.* Comprueba
la jerarquía de `AGENTS.md` §2; la constitución es solo un puntero (ADR-012 §3.4).

### Propuestas `[P]` que toca el slice

| Elemento `[P]` | ¿Afecta al alcance? | ¿Requiere aprobación antes de implementar? | Resolución | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| D-1 a D-22 (preguntas visuales de los comps) | Sí — 008 | No: aprobadas con los comps (34.24) | El PR B transcribe la respuesta del artifact, contra las restricciones de research R18; si una no está clara, va a los fundadores **antes** de implementarla | No |
| Nombre visible (28.7) | Sí | No: decidido (34.24) | «Distribución mensual»; los identificadores, R3 | No |
| Tratamiento visual de la meta archivada con asignación (spec, Edge Cases) | No | No: decidido (34.18) y en los comps | PR B | No |
| Largo del nombre de «Otro» | No | No: lo fija el Plan (ADR-021, «Lo que queda para el Plan») | 40 caracteres (R4) | No |

### Verificaciones `[V]` que toca el slice

**Ninguna se marca resuelta sin salida.**

| Elemento `[V]` | Tipo | Salida real | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-021 `[V]` 1 · §3.2 en dominio y SQL | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 2 · Σ = `total_destinado_neto` | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 3 · SC-003 | Comprueba | pendiente · PR A (y B en pantallas) | No |
| ADR-021 `[V]` 4 · privacidad y byte a byte | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 5 · concurrencia e inventario de bloqueos | **Parte de lectura hecha** (R14): sin `for update` sobre `group_members`; la pareja antes que la meta en todas las funciones leídas; dos llamadores pendientes | La parte dinámica, **primera tarea bloqueante del PR A** | No |
| ADR-021 `[V]` 6 · borrado y restauración | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 7 · el reloj | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 8 · rendimiento y medición temporal de privacidad, **«antes de cerrar el Plan»** | **Decide** | **No ejecutada**: este PR no tiene código ni puede tocar `juntia-dev`. Protocolo fijado (R10). **F-1** | **No** bloquea este merge si los fundadores eligen F-1 (a); sí si eligen (b) |
| ADR-021 `[V]` 9 · FR-114 y SC-009 | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 10 · una instantánea e historial paginado | Comprueba | pendiente · PR A | No |
| ADR-021 `[V]` 11 · SC-001 y SC-007 | Humana | pendiente · cierre | No |
| `[V]` de la sesión de diseño (design-comps, nota 6) | Comprueban | Verificadas contra la spec y ADR-021 en research R18; las visuales siguen **abiertas** para el PR B | No |
| CLS y foco con lector de pantalla (design-comps, nota 7) | Comprueban | pendiente · PR B (automático) y cierre (humano), R17 | No |
| Defecto heredado de Inicio (design-comps, nota 5) | — | **Fuera de la 008** (34.6, P-11); se comprueba en otra tarea | No |
| Ningún `force row level security` en `juntia_data` | Decide | **resuelta en la lectura**: `grep -in "force row level" supabase/migrations/*.sql` no devuelve nada en `635120b` | No |
| La familia de errores `JT6xx` está libre | Decide | **resuelta en la lectura**: los códigos de `main` llegan a `JT503` | No |

### ADR que necesita el slice

| ADR | Qué decide para este slice | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-021 | Todo el modelo, la vigencia, lo ejecutado, la privacidad, la concurrencia, el inventario y las pruebas | Aceptado (34.11) | No (`[V]` 8: F-1) |
| ADR-013 | Tablas controladas, escrituras por `juntia_private`, lecturas invoker | Aceptado; nota de inventario en el PR A | No |
| ADR-004 · ADR-010 · ADR-015 · ADR-016 · ADR-017 · ADR-018 · ADR-019 · ADR-020 | Lo que ADR-021 cita; ninguno cambia (34.11) | Aceptados | No |
| ADR-011 | Capas de prueba y tope E2E | Aceptado | No |
| ADR-003 | Sin salida de la pareja en P0 (FR-093) | Aceptado | No |

**Ningún ADR nuevo.** Nada de este Plan es una decisión nueva, significativa o
difícil de revertir fuera de ADR-021: lo que fija son nombres, valores de `check`,
formas de cursor y protocolos de prueba (research).

### Erratas que afectan al slice

| Errata | Qué afecta | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| `docs/TESTING.md` §4, «Tope de specs E2E», lista cinco specs y dice que queda «una sexta plaza libre»; hay seis desde la 007 (`recurrences.e2e.ts`; `scripts/e2e-select.mjs`) | El tope que cita la spec (6 de 6) | Manda la 007 y el selector; se corrige la tabla en el PR B, que toca el área | No |
| Los comps usan cifras distintas de la spec (`design-comps.md`) | Las pruebas | Rigen las de la spec y del dataset ([contracts/dataset.md](contracts/dataset.md)) | No |

### Conflictos entre documentos superiores

| Conflicto | Documentos | Qué dice la jerarquía | Resolución | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| ADR-021 pide medir el rendimiento y la privacidad temporal **antes de cerrar el Plan** (§4.7, §5.4, `[V]` 8), y este Plan no tiene código ni puede usar `juntia-dev` | ADR-021; encargo del gestor | Manda el ADR | **F-1** a los fundadores (precedente: 007 D2) | Según F-1 |
| La ampliación del protocolo de restauración es un «cambio del protocolo» (AGENTS §17) que en la 006 y la 007 llevó un literal de los fundadores | `docs/TESTING.md`; ADR-021 §7.4 | ADR-021 aceptado ya describe el protocolo | **F-2** a los fundadores | No |
| `design-comps.md` apunta al artifact vivo, sin versión fija | GO de GPT sobre #171 | Menor, sin decisión | Pendiente del gestor (research R19.2) | No |
| `spec.md`, `design-prompt.md` y ADR-021 hablan del nombre «de trabajo» o «sin cerrar» | 34.24 | Son registros fechados; manda la 34.24 | Conciliado en research R19.3, sin editar esos documentos | No |

**Resultado del gate:**

- **Diseño preparado: PASA**, salvo lo que dependa de `[V]` 8: si la medición de
  R10 falla, ADR-021 §5.4 manda detener y plantear, y el diseño de la proyección
  (índices o forma de la fila de la cifra) volvería al ADR.
- **Autorización para mergear este PR: todavía no.** Faltan la revisión
  adversarial del gestor, el GO de GPT y las respuestas a F-1 y F-2.

## Las precisiones de ADR-021 y de los GO de GPT, resueltas

| Precisión («Lo que queda para el Plan» y GO de #172) | Resolución | Dónde |
| --- | --- | --- |
| Monotonía estricta de `recorded_at` por fuente, con empates y ajustes del reloj | `ref = greatest(clock_timestamp(), prev + 1 µs, piso del reloj simulado)`, calculado una vez bajo el bloqueo de la raíz; estrictamente creciente por raíz y, por tanto, por fuente; el reloj atrasado nunca hace retroceder `recorded_at` | R5 |
| Desempate completo del cursor | Clave única `(recorded_at, rango)`, con rangos fijos 0 (Nosotros) y 1–2 (integrantes por `user_id`); orden total descendente por `recorded_at` y ascendente por rango; cursor con una clave por fuente (la propia o la de la entrada más vieja de la página) | R7 |
| `recorded_at` frente al reloj simulado y la comprobación final, como punto de referencia explícito | Un solo instante de referencia `ref` da el día y el mes; con `p_today`, `ref ≥` su inicio en Bogotá y el núcleo rechaza retrocesos (`JT612`); la comprobación final (restricción diferida contra el reloj **real**) **define** la validez del mes de la operación, sin identificarse con el `commit` | R6 |
| Canonicalización de los tramos sin revelar fronteras privadas | Rachas maximales de meses consecutivos con el mismo par `(antes, después)`, función solo de las dos proyecciones; último tramo abierto | R8 |
| Autorización propia de cada componente con `execute` concedido | Sin parámetros de identidad; persona y pareja desde la sesión; contexto cerrado; la revisión de lo ejecutado tiene que ser de quien llama; mes futuro → nulo; pruebas que los llaman directamente | R9 |
| Condiciones y repeticiones de la medición temporal de privacidad | Primero estructura (filas leídas); después tiempos de servidor en `juntia-dev`: 3 parejas (A/A y A/B), 20 de calentamiento, 200 medidas intercaladas, mediana y p95, umbral `máx(2·δ_AA, 1 ms)` y `máx(2·δ_AA p95, 2 ms)` | R10 (cuándo: F-1) |
| Restauración con los dos módulos y los dos caminos | Indicador propio; protocolos anidados con el final de la distribución primero; drenado específico; excepción solo del dueño; mismo SQL en A y B; equivalencia funcional; N12 | R11 |
| Nombres de código | Los de trabajo de ADR-021 pasan a definitivos; el Plan fija funciones, componentes, errores `JT6xx`, ruta y dominio | R3; [data-model.md](data-model.md) §0 |
| Largo del nombre de «Otro» | 1 a 40 caracteres tras `btrim`, como los Atajos | R4 |
| Precisiones de la spec (GO de GPT sobre `7311e58`) | Cada una con su caso del dataset y su capa | R20 |
| Notas de `design-comps.md` | Requisitos del PR B con su comprobación (44 × 44, semántica nativa, AA del texto explicativo, estados de guardado, CLS, foco y lector de pantalla por separado) | R17 |
| Menores de GPT sobre #171 | Evidencia de axe conservada; referencia estable pendiente del gestor; nombre conciliado | R19 |

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | Merge de este PR de Plan | fundadores | GO de la revisión adversarial; F-1 y F-2 respondidas |
| 1 | PR de Tasks (`tasks.md`), con `/speckit-tasks` invocado por una persona y el procedimiento de identidad; el gestor anota en él la versión del artifact (R19.2) | gestor y agente | merge del paso 0 |
| 2 | **PR A**, en borrador, iterando contra `juntia-dev` (P1–P8). **Primera tarea bloqueante:** la parte dinámica de `[V]` 5 (R14) y, si F-1 es (a), la medición de `[V]` 8 (R10). Si alguna falla, se para y se vuelve a los fundadores | agente | merge de Tasks |
| 3 | **PR B**, en borrador, apilado sobre A | agente | A con GO |
| 4 | Gate de CI de cada PR al marcarlo listo | gestor | GO de cada uno |
| 5 | **Migraciones primero, después el merge** del PR A: consulta de solo lectura de datos reales, copia si los hay (32.4), las dos migraciones, verificación, `supabase migration list`, merge, `closure.sql` en solo lectura. **Guardia operativa** del borrado mientras tanto | gestor, con el «sí» de Alejandro antes de cada paso de escritura | GO y gate del PR A |
| 6 | Merge del PR B (sin migraciones) | fundadores | GO y gate del PR B |
| 7 | Verificaciones humanas y PR de cierre documental | fundadores y gestor | A y B en producción |

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_distribution_tables.sql`, `<ts>_distribution_functions.sql`; `supabase/tests/17*.test.sql`, `01_privileges.test.sql`, `12_restore_schema.test.sql`; `src/domain/distribution/`; `src/lib/db/distribution.ts`, `src/lib/db/errors.ts`, `src/lib/db/export.ts`; `src/lib/copy/es.ts` (solo errores); `tests/fixtures/distribution/`; `tests/integration/distribution*.test.ts`, `restore-distribution.test.ts`, `account-deletion.test.ts`, `export.test.ts`, `planning-export.test.ts`; `tests/integration/support/` (envoltorios de prueba); `scripts/account-deletion/` y `specs/005-gate-mvp-1/contracts/account-deletion.md`; `scripts/order-restore-data.mjs`, `supabase/restore/distribution-*.sql`, `check-invariants.sql`, `scripts/restore-drill.sh`, `tests/support/corrupt-restore-distribution.mjs`, `tests/restore-data.test.ts`; `scripts/db-select.mjs`; `vitest.config.mts` (`TABLE_LOCKS`); la nota de ADR-013; `docs/TESTING.md` (protocolo); `docs/GLOSSARY.md` (identificadores) | ADR-021 `[V]` 1, 2, 3, 4, 5, 6, 7, 9 y 10 con su salida en el PR; `[V]` 8 según F-1; F-2 con su literal |
| B | `src/app/(app)/plan/distribucion/`; `src/features/distribution/`; `src/features/plan/` (solo la entrada); `src/lib/copy/es.ts`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/route-registry.ts`, `tests/a11y/distribution.a11y.ts`; `scripts/e2e-select.mjs`, `scripts/a11y-select.mjs` y sus pruebas; arnés de CLS; `docs/TESTING.md` (tabla del tope); `docs/GLOSSARY.md` (ruta) | Capturas 08·1–08·12 a 390 y 1440 en claro y oscuro; axe; CLS = 0; INP < 200 ms al guardar; R17 completo |
| Cierre | `specs/008-presupuesto-integral/evidence.md`; el maestro (§15.1 y la decisión 34) | Cada `[V]` con su salida; SC-001 y SC-007; VoiceOver |

## Verificaciones humanas

| Verificación | Quién | Cuándo |
| --- | --- | --- |
| SC-001 (primera distribución en < 3 min a 390) y SC-007 (explicar «Sin asignar» y el gasto pagado con meta) | los dos fundadores, con escenarios ficticios | cierre |
| VoiceOver en iPhone con Safari sobre US1, US3 y US7 (design-comps, nota 7) | un fundador | cierre |
| Capturas 08·1–08·12 frente al artifact | fundadores | PR B |
| Migraciones en producción | gestor, con el «sí» de Alejandro | paso 5 |
| Revalidación con un ciclo mensual real | fundadores | **nivel B** (32.3), no en esta spec |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Lo ejecutado diverge de `metric_months` | Una sola sentencia con los mismos filtros (R13); equivalencia con el oráculo y Σ = `total_destinado_neto` en todo el dataset |
| Un canal lateral de Yo a Nosotros (tiempos, historial, errores) | Raíces y bloqueos independientes; clave foránea a `group_members` (R14); tramos canónicos (R8); cursor sin nada privado (R7); medición de R10; byte a byte en DS-6 |
| Medianoche o reloj ajustado a mitad de la operación | Instante de referencia único y comprobación final explícita (R5, R6); pruebas con instantes fijos |
| La restauración rompe Recurrentes | Indicador propio y protocolos anidados (R11); ensayo con los dos módulos |
| La suite de integración se alarga o hereda la intermitencia de T019 | Carreras con `lock_timeout` corto y barreras de `locked-race.ts`; si aparece un `57014` en una prueba nueva, se diagnostica con el log del run existente, sin relanzar |
| El caso E2E empuja `e2e` por encima de 600 s | Se planta en 600 s (R16) |
| El artifact cambia después de la aprobación | Versión anotada en el PR de Tasks (R19.2) |
| El PR A es grande para una ronda de revisión | Pre-revisión adversarial del gestor por flujo completo antes de GPT; si el diff no se puede revisar, el PR A se parte **en el mismo orden** (A1 tablas y escrituras; A2 lecturas, exportación, borrado y restauración) sin cambiar este Plan |

## Project Structure

### Documentation (this feature)

```text
specs/008-presupuesto-integral/
├── spec.md              # Specify (PR #170)
├── design-prompt.md     # histórico (PR #171)
├── design-comps.md      # comps aprobados y notas (PR #171)
├── plan.md              # este archivo
├── research.md          # R1–R20
├── data-model.md        # tablas, restricciones y cifras derivadas
├── quickstart.md        # validación
├── contracts/
│   ├── db-api.md        # funciones, carga, resultados, errores, privilegios
│   ├── ui.md            # ruta, estados, edición, copy, accesibilidad
│   ├── ci.md            # matriz de pruebas, selectores, jobs
│   ├── dataset.md       # DS-1 a DS-10
│   └── inventory.md     # ADR-013, borrado, exportación, restauración
├── checklists/requirements.md
└── tasks.md             # PR de Tasks (no en este PR)
```

### Source Code (repository root)

```text
supabase/
├── migrations/<ts>_distribution_tables.sql
├── migrations/<ts>_distribution_functions.sql
├── tests/17_distribution.test.sql · 17a_… · 17b_… · 17c_… · 17d_…
└── restore/distribution-load-start.sql · distribution-load-end.sql · distribution-equivalence.sql
src/
├── domain/distribution/          # resolve, unassigned, staleness, horizon, figures, classify
├── lib/db/distribution.ts        # lecturas y escrituras
├── features/distribution/        # pantallas, hoja de edición, diálogo, historial
└── app/(app)/plan/distribucion/  # la ruta
tests/
├── fixtures/distribution/
├── integration/distribution*.test.ts · restore-distribution.test.ts
├── a11y/distribution.a11y.ts
└── e2e/budgets.e2e.ts            # un caso
```

**Structure Decision**: el monolito modular de siempre; un módulo de dominio y uno
de funcionalidad nuevos, sin capas ni dependencias nuevas.

## Complexity Tracking

| Complejidad | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Dos implementaciones de lo ejecutado (oráculo y SQL) | ADR-021 §4.7: la regla en el dominio y la fuente en una sola sentencia | Solo TypeScript: no es una instantánea (ADR-021, «Alternativas») |
| Rol dedicado y proyección `security definer` | La pareja nunca lee filas de Yo (ADR-021 §2.3) | RLS abierta a la pareja: expone filas y su número |
| Cursor con una clave por fuente | Confirmaciones tardías entre fuentes sin bloqueos compartidos (F172-5a) | Cursor de un valor: pierde entradas (R7) |
| Protocolo de restauración propio | Revisiones históricas con meses pasados (ADR-021 §7.4) | Suspender triggers: descartado por el patrón del proyecto |

## Para los fundadores

Dos preguntas. Ninguna reabre la decisión 34, la spec ni ADR-021; las dos tratan
**cuándo** o **con qué autorización** se hace algo que el ADR ya describe.

### F-1 · ¿Cuándo se mide `[V]` 8 (rendimiento y privacidad temporal)?

**Qué pasa.** ADR-021 dice que el Plan mide la lectura de lo ejecutado y la
proyección de la cifra de lo común con un dataset grande y ficticio **«antes de
cerrar el Plan»** (§4.7, §5.4, `[V]` 8), y que si la diferencia de tiempos no
queda dentro del ruido, se detiene y se plantea. Este PR **no puede** medirlo: no
hay código y el encargo prohíbe `juntia-dev`. El protocolo ya está fijado (R10).

**Opciones:**

- **(a) Trasladarla a la primera tarea bloqueante del PR A (Recomendado).** El PR
  A no avanza más allá de las migraciones y la proyección hasta que pase la
  medición en `juntia-dev`, con el protocolo de R10; si falla, se para y vuelve a
  ustedes antes de seguir. Es el precedente de la 007 (D2, C1–C3 de ADR-016). El
  ADR no se edita (el encargo lo prohíbe); el traslado se registra en el maestro
  como una fila nueva de la decisión 34, con su literal.
- **(b) Medir antes de mergear este Plan.** Una sesión aparte implementa un
  prototipo desechable de las tablas y la proyección en `juntia-dev`, mide y
  borra. Cumple el texto del ADR, pero cuesta una sesión y una ronda más, y el
  prototipo no es el código que se va a mergear.

**Recomendación: (a).** La medición de un prototipo no sustituye la del código
real, y la regla de parada del ADR se conserva igual.

### F-2 · ¿La aceptación de ADR-021 autoriza el cambio del protocolo de restauración?

**Qué pasa.** En la 006 («autoriza», 30 de noviembre de 2026) y en la 007, la
ampliación del protocolo de restauración (`docs/TESTING.md`, AGENTS §17) llevó un
literal de los fundadores. ADR-021 §7.4, aceptado, ya describe el protocolo de la
distribución completo: indicador propio, tres triggers con excepción del dueño,
drenado específico y sus pruebas negativas.

**Opciones:**

- **(a) Sí: la aceptación de ADR-021 lo autoriza (Recomendado).** El PR A lo
  implementa tal como lo describe el ADR (R11) y cita la aceptación; cualquier
  desviación del ADR (otro trigger, otra excepción, suspender algo) sí vuelve a
  ustedes.
- **(b) No: pedir el literal en el PR A**, como en la 006, antes de su merge.

**Recomendación: (a).** El protocolo ya pasó tres rondas de GPT dentro del ADR;
pedir otro literal para lo mismo no añade control, y (a) conserva la parada ante
cualquier desviación.

### Lo que no es pregunta, pero queda pendiente

- **La versión del artifact aprobado** (R19.2): el gestor la anota en el PR de
  Tasks. Esta sesión no pudo leer el artifact.
- **D-1 a D-22**: el PR B transcribe la respuesta del artifact contra R18; una
  respuesta que no esté clara va a ustedes antes de implementarla.
- **El defecto heredado de Inicio** (design-comps, nota 5): fuera de la 008.
