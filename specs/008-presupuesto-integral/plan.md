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
> fuera de la spec o del ADR va a los fundadores, con opciones y recomendación.
> F-1 y F-2 ya están respondidas («Respuestas de los fundadores», al final); lo que sigue abierto está en «Preguntas abiertas para los fundadores». En este archivo `[P]`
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
  bloques aceptados y en producción); este es el tercero. *Enmienda (34.28, 11 dic
  2026): empieza cuando esta spec esté aceptada y en producción, con todas las filas
  de «Antes del uso con datos reales» y 005-T092 hechos.*
- **Lo que este Plan conserva sin tocarlo** (encargo del gestor): **T050**
  (el borrado administrativo de cuentas sigue suspendido por la guardia de A1,
  29.22; ADR-021 §7.3); la salvedad de **T019** (el `SQLSTATE 57014`
  intermitente de `tests/integration/planning-export.test.ts`, sin diagnosticar;
  007 `evidence.md`, sección 7: la salvedad de SC-003). Por eso el PR A **no toca
  `planning-export.test.ts`**: las aserciones de la exportación de la
  distribución van en un archivo propio, `distribution-export.test.ts` (M-2); **T117 a T120** de la 007,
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
  ensayo de [contracts/ci.md](contracts/ci.md) marcadas «A», y los selectores de
  CI de la distribución (M-8). Sus primeras tareas bloqueantes son los selectores,
  la parte dinámica de `[V]` 5 (R14) y la medición de `[V]` 8 (R10), que los
  fundadores pusieron ahí (F-1).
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

**Scale/Scope**: 2 personas y una pareja. 2 migraciones; 5 tablas; 1 rol (`juntia_figures_reader`); 3 escrituras (con 3 funciones privadas y 3 núcleos), 2 lecturas expuestas, 3 componentes, 3 funciones internas, ~8 triggers; 3 restricciones existentes ampliadas; **ninguna función existente redefinida**. 1 ruta; 12 comps (08·1–08·12). 5 archivos pgTAP nuevos y 2 ampliados; 7 de integración nuevos y 2 ampliados (`planning-export.test.ts` no se toca); 1 script de medición fuera del CI; 1 módulo de dominio; 1 archivo a11y nuevo; 0 specs E2E nuevas.

## Constitution Check — comprobación de jerarquía

*GATE: debe pasar antes de la Fase 0 y se repite después de la Fase 1.* Comprueba
la jerarquía de `AGENTS.md` §2; la constitución es solo un puntero (ADR-012 §3.4).

### Propuestas `[P]` que toca el slice

| Elemento `[P]` | ¿Afecta al alcance? | ¿Requiere aprobación antes de implementar? | Resolución | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| D-1 a D-22 (preguntas visuales de los comps) | Sí — 008 | No: aprobadas con los comps (34.24) | Transcritas en research R18 con su respaldo (M-10); todas aprobadas por la 34.24; la única sin respaldo, **D-A** (provisión cuya meta pierde la fecha), respondida: se conserva con nota | No |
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
| ADR-021 `[V]` 8 · rendimiento y medición temporal de privacidad, **«antes de cerrar el Plan»** | **Decide** | **No ejecutada** en este PR (sin código ni `juntia-dev`). Protocolo fijado (R10). **F-1 respondida:** primera tarea bloqueante del PR A | No |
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
| ADR-021 | Todo el modelo, la vigencia, lo ejecutado, la privacidad, la concurrencia, el inventario y las pruebas | Aceptado (34.11) | No (`[V]` 8: F-1, respondida) |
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
| ADR-021 pide medir el rendimiento y la privacidad temporal **antes de cerrar el Plan** (§4.7, §5.4, `[V]` 8), y este Plan no tiene código ni puede usar `juntia-dev` | ADR-021; encargo del gestor | Manda el ADR | **F-1**, respondida: «1.ª tarea del PR A (Recomendado)» (precedente: 007 D2) | No |
| La ampliación del protocolo de restauración es un «cambio del protocolo» (AGENTS §17) que en la 006 y la 007 llevó un literal de los fundadores | `docs/TESTING.md`; ADR-021 §7.4 | ADR-021 aceptado ya describe el protocolo | **F-2**, respondida: «Sí, ya lo autoriza (Recomendado)» | No |
| `design-comps.md` apunta al artifact vivo, sin versión fija | GO de GPT sobre #171 | Menor, sin decisión | Pendiente del gestor (research R19.2) | No |
| `spec.md`, `design-prompt.md` y ADR-021 hablan del nombre «de trabajo» o «sin cerrar» | 34.24 | Son registros fechados; manda la 34.24 | Conciliado en research R19.3, sin editar esos documentos | No |

**Resultado del gate:**

- **Diseño preparado: PASA**, salvo lo que dependa de `[V]` 8: si la medición de
  R10 falla, ADR-021 §5.4 manda detener y plantear, y el diseño de la proyección
  (índices o forma de la fila de la cifra) volvería al ADR.
- **Autorización para mergear este PR: todavía no.** Faltan la revisión
  adversarial del gestor (la de la primera versión fue un NO-GO acotado, corregido
  en este mismo PR) y el GO de GPT. F-1, F-2 y D-A ya están respondidas: no queda
  ninguna pregunta abierta.

## Las precisiones de ADR-021 y de los GO de GPT, resueltas

| Precisión («Lo que queda para el Plan» y GO de #172) | Resolución | Dónde |
| --- | --- | --- |
| Monotonía estricta de `recorded_at` por fuente, con empates y ajustes del reloj | Sin `p_today`, `ref` es el reloj leído una vez bajo el bloqueo de la raíz, y si no supera el `recorded_at` anterior la escritura falla con `JT614` y se reintenta (nunca `prev + 1 µs`, que dejaría ver una operación privada; F173-5); con `p_today`, `greatest(reloj, prev + 1 µs, piso)`. Estrictamente creciente por raíz y, por tanto, por fuente; `recorded_at` nunca retrocede | R5 |
| Desempate completo del cursor | Clave única `(recorded_at, rango)`, con rangos fijos 0 (Nosotros) y 1–2 (integrantes por `user_id`); orden total descendente por `recorded_at` y ascendente por rango; cursor con una clave por fuente (la propia o la de la entrada más vieja de la página) | R7 |
| `recorded_at` frente al reloj simulado y la comprobación final, como punto de referencia explícito | Un solo instante de referencia `ref` da el día y el mes; con `p_today`, `ref ≥` su inicio en Bogotá y el núcleo rechaza retrocesos (`JT612`); la comprobación final (restricción diferida contra el reloj **real**) **define** la validez del mes de la operación, sin identificarse con el `commit` | R6 |
| Canonicalización de los tramos sin revelar fronteras privadas | Rachas maximales de meses consecutivos con el mismo par `(antes, después)`, función solo de las dos proyecciones; último tramo abierto | R8 |
| Autorización propia de cada componente con `execute` concedido | Sin parámetros de identidad; persona y pareja (activa, no provisional) desde la sesión; contexto cerrado; la revisión de lo ejecutado tiene que ser de quien llama; mes futuro → nulo; nada más allá del horizonte (`JT604`); la proyección con el juego completo de permisos de su rol; pruebas que los llaman directamente | R9 |
| Condiciones y repeticiones de la medición temporal de privacidad | Cuatro lecturas (L1 cifras de la pantalla, L2 cambios paginados, L3 pantalla de Nosotros, L4 historial de Nosotros con todas sus páginas); primero estructura (planes internos con `auto_explain` o el plan B fijado, filas examinadas, bucles y `pg_stat_xact_user_tables`, también en el recálculo de tramos con `seq < k`); después tiempos de servidor en `juntia-dev` con 3 parejas, 45 cambios de cifra intercalados en «muchas» y un historial de varias páginas: 20 de calentamiento y 1.000 medidas en caliente por pareja y lectura (C 8.000, V 12.000), calibración A/A por bootstrap estratificado que conserva las identidades, en un bloque de medidas propio (C) separado del de validación (V), **equivalencia bilateral (TOST)** con Holm por separado sobre las 8 A/A de validación y las 8 A/B, margen `máx(ruido A/A, 5 %)` fijado antes de medir, techo del ruido del 20 % por encima del cual la medición es inconclusa (F173-5, F173-5a). **La medición en frío (60 por pareja y lectura, 1.200 en total, y sus 4 comparaciones) queda diferida y no ejecutada por la decisión 34.25 del maestro** | R10 (cuándo: F-1, primera tarea del PR A) |
| Restauración con los dos módulos y los dos caminos | Indicador propio; protocolos anidados con el final de la distribución primero; drenado específico; excepción solo del dueño; mismo SQL en A y B; equivalencia funcional; N12 | R11 |
| Nombres de código | Los de trabajo de ADR-021 pasan a definitivos; el Plan fija funciones, componentes, errores `JT6xx`, ruta y dominio | R3; [data-model.md](data-model.md) §0 |
| Largo del nombre de «Otro» | 1 a 40 caracteres tras `btrim`, como los Atajos | R4 |
| Precisiones de la spec (GO de GPT sobre `7311e58`) | Cada una con su caso del dataset y su capa | R20 |
| Notas de `design-comps.md` | Requisitos del PR B con su comprobación (44 × 44, semántica nativa, AA del texto explicativo, estados de guardado, CLS, foco y lector de pantalla por separado) | R17 |
| Menores de GPT sobre #171 | Evidencia de axe conservada; referencia estable pendiente del gestor; nombre conciliado | R19 |

## La revisión adversarial del gestor sobre #173, resuelta

El gestor devolvió un NO-GO acotado sobre la primera versión. Todo se corrige en
este PR, sin reabrir ADR-021 ni la decisión 34:

| Punto | Resolución | Dónde |
| --- | --- | --- |
| I-1 · `juntia_figures_reader` no funcionaba con los permisos dados | Juego completo con el patrón de `juntia_goal_history` y `juntia_recurring_anchor`: rol, `usage` en los dos esquemas, `select` por columnas solo de `distribution_shared_figures`, `execute` aditivo sobre `current_uid`, `is_couple_member` y `shares_couple_with` (que ya exigen `g.status = 'active'`), política propia, propiedad con permisos temporales revocados en la misma migración. **Ninguna política nueva en `group_members`.** Sonda en `01_privileges` | [contracts/db-api.md](contracts/db-api.md), «`juntia_figures_reader`: el juego completo»; [contracts/inventory.md](contracts/inventory.md) §1 |
| I-2 · R10 no medía el historial común | Cuatro lecturas (L1 a L4), con el historial de Nosotros entero y la proyección paginada; `explain` también del recálculo con `seq < k`; cambios de cifra intercalados en «muchas» | research R10; [contracts/dataset.md](contracts/dataset.md) DS-9 |
| I-3 · cómo se invoca el núcleo `…_at` | `execute` solo para `postgres` y `juntia_writer`; llamada por conexión directa con `request.jwt.claims` y `set local role juntia_writer`; sonda | research R6, punto 7; db-api, «Privilegios» |
| M-1 · el inventario pedía el literal | «Autorizado por F-2» | [contracts/inventory.md](contracts/inventory.md) §4 |
| M-2 · T019 mal descrito | Es el `57014` de `planning-export.test.ts`; ese archivo no se toca y la exportación de la distribución va en `distribution-export.test.ts` | «Fase y dependencias»; inventory §3; ci.md |
| M-3 · la proyección aceptaba meses más allá del horizonte | `p_to ≤` mes en curso + 12 con `JT604`; la pantalla, igual | research R9, puntos 6 y 7; db-api |
| M-4 · el primer mes de `by_month` | Solo con datos que quien exporta ya ve | research R15 |
| M-5 · `choice` exportaba el `op` | Vocabulario propio y prueba de que no aparece ningún literal de `op` | research R15; db-api |
| M-6 · errores de las escrituras | `JT001` y `JT105` documentados, `JT605` solo en lecturas; traducción completa en `errors.ts` | db-api, «Errores» |
| M-7 · la pareja provisional | `g.status = 'active'` en el trigger, en `JT608` y en la proyección; prueba con pareja provisional | data-model §5; db-api; ci.md (`17b`) |
| M-8 · selectores E2E | Al PR A, como primera tarea; estimación de `e2e` rehecha: el PR A corre las seis specs en cada push, por los archivos compartidos que tiene que tocar | [contracts/ci.md](contracts/ci.md), «Selectores» y «Estimación» |
| M-9 · la estadística de R10 | 1.000 medidas, IC bootstrap, Holm, piso del 5 % relativo, corrida en frío (diferida por la 34.25); la prueba unilateral y la calibración por particiones al azar se sustituyeron en la ronda 1 de GPT (F173-5) | research R10 |
| M-10 · D-1 a D-22 | `ui.md` ya no dice «manda lo de aquí»; D-1 a D-22 transcritas con su respaldo desde el texto de las notas que transmitió el gestor; el recuento de «Por confirmar» lo resuelven los comps (sin recuento en Nosotros, con su `[V]`); las `[V]` de las notas, inventariadas; **una pregunta, D-A**, respondida: «Se conserva con nota (Recomendado)» | research R18; [contracts/ui.md](contracts/ui.md); «Preguntas abiertas para los fundadores» |
| N-1 · el piso deja `recorded_at` en el futuro | Documentado, con personas nuevas por prueba | research R6, punto 6; DS-10 |
| N-2 · funciones de trigger | `security invoker` | data-model §5; db-api |
| N-3 · el envoltorio de la instantánea | Derivado con `pg_get_functiondef` y un ancla en la migración | ci.md |
| N-4 · tope de la cifra | 99.999.999.900 | data-model §5; db-api |
| N-5 · meta inexistente y ajena | El mismo `JT610` | db-api |
| N-6 · reintento | Misma clave ante `40P01` y `40001` | db-api, «Reglas comunes» |
| Trazabilidad: FR-112, SC-002, §8 y FR-048, FR-046 y FR-082, FR-015 | Prueba pgTAP de la cifra solo editable por su dueña; sin solapes por hecho; DS-10 con todo §8 y las cinco correcciones; prueba de componentes sin suma de vistas ni total del hogar; FR-015 en el copy prohibido | ci.md; dataset DS-4 y DS-10; ui.md |

## La ronda 1 de GPT sobre #173 (`059cf5c`), resuelta

NO-GO documental acotado. GPT aprobó el Plan consolidado, las cinco tablas, los PR
A, B y el cierre, la atribución de DEC-G04, R7, R8, R11 y R14, el inventario, la
dirección de la exportación, F-1, F-2 y D-A, y la transcripción de D-1 a D-22.
Ninguna corrección reabre la 34.1 a la 34.24, F-1, F-2 ni D-A, ni toca ADR-021 ni
P0.

| Punto | Qué se hizo | Dónde |
| --- | --- | --- |
| F173-1 · la base de los ajustes de Nosotros | `own` e `inherit` solo en Yo; Nosotros es `none` en todo `kind`, también en los ajustes; un ajuste de Yo nunca es `none`. El `check` exige `base_minor` y `base_written_on` **los dos** con `own` y **los dos nulos** con `none` e `inherit`. Pruebas positivas y negativas en `17a` | [data-model.md](data-model.md) §2; [contracts/db-api.md](contracts/db-api.md), «La carga»; ci.md |
| F173-2 · permisos transitivos de las lecturas invoker | Matriz de rol efectivo y funciones auxiliares de cada función. Las lecturas usan `auth.uid()`, `distribution_today()` (nueva, sin parámetros) y el literal del horizonte atado a `distribution_horizon_months()` por una prueba; no llaman a `current_uid`, `month_bogota` ni al horizonte. La proyección no enumera la pareja: devuelve solo pares con importe de quien llama y de su pareja actual, y la capa invoker completa con la membresía autorizada los dos integrantes, su rango y los nulos. La política del lector ve todas las filas de la pareja actual, para resolver sobre todas (ADR-021 §2.3). Pruebas directas de cada componente y de los casos vacío, ausencia y cero | db-api, «Matriz de rol efectivo y funciones auxiliares» y «La identidad y el rango de los dos integrantes»; research R9, puntos 1, 6 y 8; inventory.md |
| F173-3 · revisar la base sin el mes objetivo | `p_review_month` en `save_distribution_standing`, obligatorio al revisar y en la huella; `JT613` si en ese mes no rige la base de la vigente. `effective_revision_id` **no viaja** a ninguna escritura. Pruebas del ajuste que hereda frente al de base propia | research R12; db-api |
| F173-4 · el reloj simulado de las lecturas | Las lecturas sacan el día solo de `distribution_today()`; la pantalla devuelve `today` y la desactualización lo usa. La prueba del ciclo corre en **una transacción que siempre se deshace**, con `distribution_today()` sustituido por el día simulado en esa transacción; una segunda conexión y `17c` comprueban que la definición confirmada es la canónica. Distinto de lo que la 007 descartó: aquí la sustitución no puede quedarse | research R6, punto 8; dataset DS-10; ci.md |
| F173-5 · la medición, bilateral | TOST con márgenes fijados antes de medir y Holm; calibración A/A por bootstrap estratificado que conserva las identidades, y control A/A que tiene que pasar; planes internos con `auto_explain` (o el plan B fijado), filas examinadas, bucles y `pg_stat_xact_user_tables`; 45 cambios de cifra y un historial de 3 y 4 páginas; margen en frío del 10 % (diferido con la medición en frío, 34.25). **Caso extremo:** en producción `recorded_at` es siempre una lectura real del reloj, nunca `prev + 1 µs`; si el reloj no supera el anterior, `JT614` y reintento | research R10 y R5; dataset DS-9; db-api, errores |
| F173-6 · el contrato de pantalla | `destinations` con lo asignado, lo ejecutado y «Pagado con meta» **por destino**, sin total; lo guardado (`allocations`, `provision_goal_ids`, `shared_figure_minor`) aparte, para editar sin perder marcas sin asignación, inactivas o sin fecha; una sola instantánea; el cliente no recalcula nada financiero | db-api, `distribution_screen` |
| Menores | Cursor: validación completa y prueba de un cambio de cifra que no sube la versión (R7). CSV: `revision_ref` y `revision_effect` en las operaciones de dos revisiones, y orden total para comparar de forma determinista (R15). La referencia inmutable del artifact es condición del PR de Tasks (R19.2; paso 1). El gate del candidato corre antes de la revisión externa (paso 4, P3). Cada PR conserva su alcance («Qué toca cada PR») | research R7, R15 y R19.2; este archivo |

## La ronda 2 de GPT sobre #173 (`5162634`), resuelta

NO-GO muy acotado. Quedaron cerrados F173-1, F173-2, F173-3 y F173-6, y aprobados
en lo principal F173-4 y F173-5 (el reloj transaccional, `integration-locks`,
TOST, el historial de varias páginas, la medición interna y `JT614`).

| Punto | Qué se hizo | Dónde |
| --- | --- | --- |
| F173-4a · una sola referencia temporal en la lectura | `distribution_today()` usa `statement_timestamp()` convertido a Bogotá, igual en todas las funciones anidadas de una llamada; las escrituras, la restricción diferida y los triggers siguen con `clock_timestamp()`. Las sondas exigen `statement_timestamp()` en la definición confirmada, que ninguna lectura nombre `clock_timestamp()`, y el mismo día en varias evaluaciones de una sentencia | [contracts/db-api.md](contracts/db-api.md), «Matriz de rol efectivo y funciones auxiliares»; research R6, punto 8; ci.md (`01_privileges`, `17c`) |
| F173-5a · la calibración A/A | Dos bloques que no comparten ninguna medida: C fija los márgenes con «pocas» y «pocas′»; V hace el control A/A y las comparaciones A/B con los márgenes ya fijados. Techo del ruido (20 % en caliente; el de frío, 30 %, diferido por la 34.25): por encima, la medición es **inconclusa**, no se agranda el margen. Tres resultados (pasa, falla, inconclusa), con una sola repetición completa permitida si es inconclusa; F-1 sigue bloqueando | research R10, puntos 5, 6, 8, 9 y 10 |

### Precisiones para Tasks (ronda 2 de GPT, no bloquean el Plan)

Pasan a `tasks.md` como criterios de las tareas del PR A, para no perderlas:

- **`TABLE_LOCKS`:** añadir `distribution-cycle.test.ts` (y
  `restore-distribution.test.ts`) a `TABLE_LOCKS` de `vitest.config.mts`, y
  comprobar con la lista de archivos de cada proyecto que quedan **excluidos** del
  proyecto `integration` ordinario y solo corren en `integration-locks`.
- **`distribution_today` no se puede reemplazar desde la app:** `authenticated`
  tiene `execute`, pero no es dueño ni tiene `create` en `juntia_private`. La sonda
  comprueba el dueño (`postgres`), que `authenticated` no tiene `create` sobre el
  esquema, y que un `create or replace function juntia_private.distribution_today()`
  como `authenticated` falla con `42501`.
- **`p_bounds` se valida en la proyección**, sin fiarse de la validación del cursor
  público (R7): lista de como mucho 2 objetos con exactamente `user_id`,
  `before_us`, `before_rank` y `own_rank`, `user_id` UUID, `before_us` entero entre
  0 y el máximo de `bigint`, rangos de 0 a 2, `p_limit` de 1 a 50; si no,
  `JT611` sin leer filas. Con pruebas directas en `17b`.
- **`EXPLAIN` en la medición (R10, punto 1):** las filas descartadas
  (`Rows Removed by Filter` y `Rows Removed by Index Recheck`) también se
  multiplican por `Actual Loops`. **Los planes de la proyección** se acreditan con
  su rol efectivo, `juntia_figures_reader`, con los claims de Bruno: con
  `auto_explain`, los planes anidados ya son los de la función definer ejecutada
  como su dueño; si hace falta el plan B, Tasks fija cómo se ejecuta con ese rol
  sin dejar permisos nuevos en la base, y **nunca** se usan como sustituto los
  resultados del dueño de las tablas ni de `postgres`. La evidencia anota el
  `current_user` de cada plan. Sin evidencia suficiente del rol efectivo, F-1 no
  pasa.
- **La financiación con fondos propios** se descuenta del destino aunque la
  participación económica de la persona en ese gasto sea cero o menor que lo
  financiado (FR-042; R20; DS-4): ninguna tarea la limita a la participación.
- **`JT614`:** al implementar, volver a comprobar que el código no existe en
  `main` y que entra en el inventario de errores (`src/lib/db/errors.ts`, el copy
  de `es.ts` y la tabla de errores de [contracts/db-api.md](contracts/db-api.md)).

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | Merge de este PR de Plan | fundadores | GO de la revisión adversarial y de GPT (F-1, F-2 y D-A ya están respondidas) |
| 1 | PR de Tasks (`tasks.md`), con `/speckit-tasks` invocado por una persona y el procedimiento de identidad; **cita la referencia inmutable del artifact aprobado** (identificador de versión, o capturas con su hash), que anota el gestor (R19.2): sin ella no se mergea | gestor y agente | merge del paso 0 |
| 2 | **PR A**, en borrador, iterando contra `juntia-dev` (P1–P8). **Primeras tareas bloqueantes:** los selectores de CI (M-8), la parte dinámica de `[V]` 5 (R14) y la medición de `[V]` 8 (R10; F-1). Si la medición o `[V]` 5 fallan, se para y se vuelve a los fundadores | agente | merge de Tasks |
| 3 | **PR B**, en borrador, apilado sobre A | agente | A con GO |
| 4 | **Gate del candidato** de cada PR: el gestor marca listo el candidato final **antes** de la revisión adversarial y de la de GPT, y el gate completo (`gate-completo`) corre sobre ese HEAD (`docs/TESTING.md`, P3; AGENTS.md 15a). Cada push posterior lo vuelve a correr; el merge exige el GO y el gate en verde sobre el último HEAD | gestor | candidato final del PR |
| 5 | **Migraciones primero, después el merge** del PR A: consulta de solo lectura de datos reales, copia si los hay (32.4), las dos migraciones, verificación, `supabase migration list`, merge, `closure.sql` en solo lectura. **Guardia operativa** del borrado mientras tanto | gestor, con el «sí» de Alejandro antes de cada paso de escritura | GO y gate del PR A |
| 6 | Merge del PR B (sin migraciones) | fundadores | GO y gate del PR B |
| 7 | Verificaciones humanas y PR de cierre documental | fundadores y gestor | A y B en producción |

**Qué toca cada PR:**

| PR | Archivos principales | Listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/<ts>_distribution_tables.sql`, `<ts>_distribution_functions.sql`; `supabase/tests/17*.test.sql`, `01_privileges.test.sql`, `12_restore_schema.test.sql`; `src/domain/distribution/`; `src/lib/db/distribution.ts`, `src/lib/db/errors.ts`, `src/lib/db/export.ts`; `src/lib/copy/es.ts` (solo errores); `tests/fixtures/distribution/`; `tests/integration/distribution*.test.ts`, `restore-distribution.test.ts`, `distribution-export.test.ts`, `account-deletion.test.ts`, `export.test.ts` (no `planning-export.test.ts`, T019); `tests/integration/support/` (envoltorios de prueba); `scripts/account-deletion/` y `specs/005-gate-mvp-1/contracts/account-deletion.md`; `scripts/order-restore-data.mjs`, `supabase/restore/distribution-*.sql`, `check-invariants.sql`, `scripts/restore-drill.sh`, `tests/support/corrupt-restore-distribution.mjs`, `tests/restore-data.test.ts`; `scripts/e2e-select.mjs`, `scripts/a11y-select.mjs`, `scripts/db-select.mjs` y sus pruebas (M-8); `tests/perf/distribution/` (R10); `specs/008-presupuesto-integral/evidence/f1/` (la medición de F-1, tasks T019–T020); `vitest.config.mts` (`TABLE_LOCKS`); la nota de ADR-013; `docs/TESTING.md` (protocolo); `docs/GLOSSARY.md` (identificadores) | ADR-021 `[V]` 1, 2, 3, 4, 5, 6, 7, 9 y 10 con su salida en el PR; `[V]` 8 (primera tarea, F-1); el protocolo de restauración citando F-2 |
| B | `src/app/(app)/plan/distribucion/`; `src/features/distribution/`; `src/features/plan/` (solo la entrada); `src/lib/copy/es.ts`; `tests/e2e/budgets.e2e.ts` (un caso); `tests/a11y/route-registry.ts`, `tests/a11y/distribution.a11y.ts`; la ruta en `route-registry.ts`; arnés de CLS; `docs/TESTING.md` (tabla del tope); `docs/GLOSSARY.md` (ruta); `specs/008-presupuesto-integral/evidence/captures/` (capturas y su tabla, tasks T066) | Capturas 08·1–08·12 a 390 y 1440 en claro y oscuro; axe; CLS = 0; INP < 200 ms al guardar; R17 completo |
| Cierre | `specs/008-presupuesto-integral/evidence.md`; el maestro (§15.1 y la decisión 34) | Cada `[V]` con su salida; SC-001 y SC-007; VoiceOver |

**Cada PR conserva su alcance** (menor de la ronda 1 de GPT). El PR A no toca
`src/app/`, `src/features/` ni el copy de la interfaz (solo los errores de
`es.ts`); el PR B no toca migraciones, pruebas SQL, `src/lib/db/`, la
exportación, la restauración ni los scripts de CI salvo la ruta de
`route-registry.ts`; el cierre solo toca `evidence.md` y el maestro. Si una tarea
necesita algo de la otra lista, **no** se mete en el PR que está abierto: se para
y se plantea al gestor, que decide si va a un PR propio o si cambia el reparto de
Tasks. La revisión de cada PR comprueba su `git diff --stat` contra esta tabla.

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
| Los minutos de CI del PR A: corre las seis specs en cada push porque toca archivos compartidos | Pocos pushes agrupados (como mucho 6) e iteración contra `juntia-dev`; el gestor decide antes si hicieran falta más (ci.md, «Estimación») |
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

## Respuestas de los fundadores

Las dos preguntas de la primera versión de este Plan. Ninguna reabría la decisión
34, la spec ni ADR-021: trataban **cuándo** o **con qué autorización** se hace algo
que el ADR ya describe. Alejandro las respondió el **10 de diciembre de 2026**; el
gestor transmitió los literales en la revisión de #173. Quedan registradas aquí;
el maestro no se toca en este PR.

### F-1 · ¿Cuándo se mide `[V]` 8 (rendimiento y privacidad temporal)?

**Respuesta: «1.ª tarea del PR A (Recomendado)».**

**Qué pasaba.** ADR-021 dice que el Plan mide la lectura de lo ejecutado y la
proyección de la cifra de lo común con un dataset grande y ficticio **«antes de
cerrar el Plan»** (§4.7, §5.4, `[V]` 8), y que si la diferencia de tiempos no
queda dentro del ruido, se detiene y se plantea. Este PR no puede medirlo: no hay
código y el encargo prohíbe `juntia-dev`.

**Qué queda decidido.** La medición, con el protocolo de R10 (L1 a L4, en caliente;
la parte en frío, diferida por la decisión 34.25; calibración A/A por identidad, TOST bilateral y Holm), es la **primera tarea bloqueante del
PR A**: el PR A no pasa de las migraciones y la proyección hasta que pase. Si
falla la estructura o cualquier comparación, se detiene y vuelve a los fundadores
antes de seguir, igual que manda el ADR. Precedente: la 007 (D2, C1–C3 de
ADR-016). ADR-021 no se edita.

Opción descartada: (b) medir antes de mergear el Plan con un prototipo desechable
en `juntia-dev`.

### F-2 · ¿La aceptación de ADR-021 autoriza el cambio del protocolo de restauración?

**Respuesta: «Sí, ya lo autoriza (Recomendado)».**

**Qué pasaba.** En la 006 («autoriza», 30 de noviembre de 2026) y en la 007, la
ampliación del protocolo de restauración (`docs/TESTING.md`, AGENTS §17) llevó un
literal de los fundadores. ADR-021 §7.4, aceptado, ya describe el protocolo de la
distribución completo: indicador propio, tres triggers con excepción del dueño,
drenado específico y sus pruebas negativas.

**Qué queda decidido.** El PR A implementa el protocolo tal como lo describe el ADR
(R11) y cita esta respuesta; no pide otro literal
([contracts/inventory.md](contracts/inventory.md), §4). **Cualquier desviación**
de ADR-021 §7.4 (otro trigger, otra excepción, suspender algo, otro orden de los
protocolos) sí vuelve a los fundadores antes de implementarse.

Opción descartada: (b) pedir el literal en el PR A.

## Preguntas abiertas para los fundadores

**Ninguna.** D-1 a D-22 están transcritas en research R18 (M-10), con el texto de
las notas de los comps que transmitió el gestor. Los fundadores aprobaron los
comps con esas propuestas a la vista (34.24), así que las D con respaldo en la
spec, ADR-021 o la decisión 34 quedan aprobadas. La única sin respaldo, D-A, ya
está respondida:

### D-A · ¿Qué pasa con una provisión cuya meta pierde la fecha?

**Respuesta: «Se conserva con nota (Recomendado)»**, opción (a). Alejandro la dio
el 10 de diciembre de 2026; el gestor transmitió el literal.

**Qué queda decidido.** Una marca de provisión ya guardada se conserva cuando su
meta pierde la fecha: la meta sigue contando como provisión y la vista lo dice con
la nota «Esta meta ya no tiene fecha». Una marca **nueva** sobre una meta sin fecha
sigue dando `JT611` (`provisionNeedsDate`). «Nueva» se define igual que en la
34.18: una marca que no estaba en la revisión que regía ese alcance; conservarla
al guardar otra vez es válido, y quitarla y volver a ponerla en otra operación es
una marca nueva. Detalle en research R18 (D-8 y D-A), [contracts/db-api.md](contracts/db-api.md),
[contracts/ui.md](contracts/ui.md), [contracts/dataset.md](contracts/dataset.md) DS-7 y
[contracts/ci.md](contracts/ci.md).

Lo que se preguntó:

**Qué pasa.** FR-032 dice que una provisión es «una meta normal, con fecha», y el
comp aprobado (D-8) desactiva «Provisión» en las metas sin fecha. Pero Metas
permite quitarle la fecha a una meta después (`update_goal` acepta `target_month`
nulo), y la marca vive en revisiones de la distribución que no se reescriben
(ADR-021 §3.1). Ni la spec, ni el ADR, ni la decisión 34 dicen qué pasa con una
marca ya guardada cuando su meta se queda sin fecha. Una marca **nueva** sobre una
meta sin fecha se rechaza en cualquier caso (`JT611`, FR-032).

**Opciones:**

- **(a) La marca se conserva y la meta sigue contando como provisión, con la nota
  «Esta meta ya no tiene fecha» (Recomendado).** Es lo mismo que la 34.18 hace con
  una meta lograda o archivada: lo guardado se conserva y no se añade nada nuevo.
  La persona la quita o la cambia a «Meta» cuando edite; nada cambia de destino
  sin que ella escriba.
- **(b) La marca deja de valer desde el mes en curso** y la meta pasa sola al
  destino «Metas». Cambia lo ejecutado de un destino a otro sin ninguna escritura
  de la persona, y obliga a que la clasificación de lo ejecutado lea la fecha de
  la meta.
- **(c) Metas no deja quitar la fecha** de una meta marcada como provisión. Cambia
  Metas, que la 34.6 (P-7) deja intacto, así que exigiría reabrir esa decisión.

**Recomendación: (a).** Es la regla que ya existe para las metas inactivas, no
mueve dinero entre destinos sin que nadie lo pida y no toca Metas.

## Lo que no es pregunta, pero queda pendiente

- **La versión del artifact aprobado** (R19.2): el gestor la anota en el PR de
  Tasks.
- **El defecto heredado de Inicio** (design-comps, nota 5): fuera de la 008.
