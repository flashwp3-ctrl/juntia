# Implementation Plan: 006 · Planes: viajes, salidas y eventos (MVP-2)

**Branch**: `claude/006-plan-a55c82` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: la spec `specs/006-planes/spec.md`, mergeada en `main` por el PR #94 (`43e81cf`), con Q1–Q24 y su registro en el maestro §15.10, decisión 27 (PR #95, `3bf8783`); ADR-014 y ADR-015, aceptados el 25 de noviembre de 2026; los comps aprobados (decisión 27.5, PR #96, `74da536`), y la decisión 31.7 (PR #123, `69c3f82`), que permite empezar Planes en ramas, con la precisión del PR #124 sobre los merges documentales (ver «Fase y dependencias»).

**Status**: Draft — fase Plan. No avanza a Tasks sin el merge de su PR documental (ADR-012 §3.1). Este PR no contiene `tasks.md`.

> **Qué es este documento.** Dice **cómo** se construye lo que la spec ya fijó:
> qué toca cada PR, qué pruebas añade, cuánto suma al CI, en qué orden y quién hace
> cada verificación humana. No amplía el alcance ni reabre ninguna respuesta de
> Q1–Q24. Lo que es **decisión del plan** (local y reversible) está en
> [research.md](research.md) con su alternativa, para que el revisor la pueda
> objetar. Lo que obligaba a decidir y no cabe en la spec ni en un ADR va a los
> fundadores como `[NECESITA DECISIÓN]`, en «Para los fundadores», al final, con
> opciones y recomendación. Las dos que hubo, D1 y D2, las decidieron el 30 de
> noviembre de 2026, y el plan las aplica. En este archivo, `[P]` significa **propuesta** y `[V]`,
> **verificación pendiente** (maestro §15.9).

## Fase y dependencias

- **Planes empieza en ramas** (maestro §15.10, **decisión 31.7**, PR #123,
  `69c3f82`). Los fundadores aprobaron el 29 de noviembre de 2026 («Sí, aprobado»)
  que Planes empiece ya en ramas de desarrollo y PR con revisión adversarial, sin
  esperar a la declaración técnica de MVP-1. **Los merges de código y los
  despliegues de Planes esperan a la declaración técnica (005-T109).** La 31.7
  enmienda el punto de las decisiones 27 y 28.18 que ataba el inicio de Planes a la
  declaración.
- **Los PR solo de documentos de Planes no esperan.** Los fundadores precisaron
  la 31.7 (respuesta literal «si», 29–30 nov 2026): el Plan y las Tasks, cada uno un
  gate de ADR-012 §3.1, se pueden mergear antes de 005-T109 (28.18, condición 9).
  **Matiz (F125-25):** que no esperen no quiere decir que no desplieguen. Un PR
  solo de documentos **no modifica ninguna entrada versionada del producto**
  (código, configuración, migraciones ni dependencias). Si al mergearlo Vercel
  genera un despliegue de producción, se **acredita su equivalencia** con el
  despliegue anterior, como dice la decisión 31.8: los dos SHA solo difieren en
  documentos. Y durante las verificaciones de producción de la 005 se mantiene la
  **congelación de merges** que fije el gestor, también para estos PR. La
  precisión está en el **PR #124**,
  en revisión al escribir esto.
- **Lo que eso implica para este PR.** No espera a 005-T109. Su merge depende del
  GO de la revisión adversarial y, por coherencia, del merge del #124. La sonda de
  ADR-015 V1 pasó a la primera tarea bloqueante del PR A (ver «Resultado del gate»).
  Después, el PR de Tasks sigue el mismo camino.
- **N-8 (28.18).** Planes es la única spec en implementación. Mientras Planes
  hace su Plan y sus Tasks, la documentación de Recurrentes (spec 007) queda
  **pausada**: su PR, si existe, en borrador, sin commits ni revisiones. Al
  escribir este plan no hay ningún PR abierto de la 007. Recurrentes se reanuda
  cuando se mergee el PR de Tasks de Planes, y no se implementa hasta que Planes
  esté aceptada (28.18, condición 6).
- **Este PR no toca** las specs 005 ni 007, ni ningún archivo fuera de
  `specs/006-planes/`.

## Summary

Un plan es una **etiqueta adicional** de los gastos (ADR-015): una tabla propia,
`juntia_data.outings`, y una relación aparte, `outing_transactions`, que no toca la
fila del dinero. Ninguna cifra de Yo, Nosotros, Balance, los presupuestos
mensuales, Análisis ni DEC-G04 cambia. Q1 preveía tres PR de código. **Desde el
30 de noviembre de 2026, son dos (A y B), más un PR de cierre documental**: los
fundadores aplazaron las fotos de portada, y el PR C sale de esta spec (spec,
«Session 2026-11-30 · P-1 y sonda»; «Para los fundadores», P-1):

- **PR A · base de datos, seguridad y dominio.** Dos migraciones: las tablas, la
  RLS, los triggers de compatibilidad y de bloqueo, la ampliación de la auditoría,
  las funciones y las lecturas; y la redefinición de Mover a Pareja y su Deshacer
  con el paso de la etiqueta. El dominio `src/domain/outings` calcula el total, el
  desglose, el presupuesto, `plan_paid` y `plan_share`. La exportación y el borrado
  de cuenta aprenden de los planes. Sin pantallas.
- **PR B · pantallas sin fotos.** Lista e histórico, detalle, crear y editar,
  añadir gastos, el selector de Anotar, el campo de Editar gasto, la etiqueta en
  Actividad, cerrar, reabrir y eliminar, siempre con el fallback de portada
  aprobado. La spec E2E 3 gana un paso.
- ~~**PR C · fotos de portada**~~ **Trasladado (P-1 d, 30 nov 2026).** Las
  portadas de planes y de metas (ADR-014: bucket, subida y lectura, procesamiento,
  exportación de metadatos, reconciliación y paso de Storage del borrado de cuenta)
  no se hacen en esta spec. ADR-014 sigue **aceptado, pero pendiente de
  implementación**. El análisis de las rondas de revisión se conserva como
  antecedente no normativo (research R12; `contracts/covers-api.md`).
- **PR de cierre documental.** La evidencia, las `[V]` cerradas con su salida y las
  lecturas de SC-003 y SC-006. Solo `.md` y `.png`; no lanza CI.

Lo esencial, con detalle y alternativas en [research.md](research.md):

- **Cifras:** el total y el desglose se suman en SQL; `plan_paid` y `plan_share`
  los reparte una función pura con el mayor residuo de ADR-002 sobre la proporción
  de las asignaciones originales (R4). Todas en **una sola lectura** del detalle
  (R3).
- **Privacidad:** filtro explícito por pareja y estado en cada cifra compartida; la
  línea de privados propios sale de otra rama y nunca se suma (R11). Etiquetar no
  cambia ninguna fecha ni versión del plan (R10).
- **Plan cerrado:** bloqueado en las funciones y en un trigger, con una sola
  excepción para Mover a Pareja y su Deshacer, que solo se da dentro de esas dos
  funciones, propiedad de un rol dedicado sin miembros, y para el gasto que acaban
  de crear (R6, R7).
- **Anotar con plan:** una sola operación que compone las funciones de P0 sin
  cambiarlas (R8).
- **Sin dependencias nuevas, sin ADR nuevo y cero specs E2E nuevas.** Sin
  Storage: las portadas se aplazaron (P-1 d).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17 (`supabase/config.toml`, `major_version = 17`).

**Primary Dependencies**: las de `main`, sin cambios: Next 16.4.6 (`package.json`), React 19.3.1, `@supabase/supabase-js` 2.118.0, `@supabase/ssr` 0.12.7, Phosphor con `AppIcon`, Motion, Radix Dialog y Tailwind. Pruebas: Vitest 5.1.0, `@playwright/test` 1.64.1, `@axe-core/playwright` 4.14.0, pgTAP. **Nada nuevo.**

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private` y vistas en `public`; ADR-013). **Sin Supabase Storage**: las portadas (ADR-014) se aplazaron (P-1 d). Producción en plan Free; `juntia-dev` para iterar (decisión 18).

**Testing**: pgTAP, Vitest (`domain`, `components`, `integration`), Playwright + axe en Chromium. Detalle en [contracts/ci.md](contracts/ci.md).

**Target Platform**: navegadores modernos, móvil y escritorio; los fundadores usan iPhone con Safari; Vercel Hobby.

**Project Type**: aplicación web, monolito modular Next.js (App Router).

**Performance Goals**: maestro §15.7: CLS = 0 en las cargas con skeleton (con la excepción 26.1), INP < 200 ms al abrir Anotar y al guardar, y el gasto habitual sin plan con mediana < 10 s en teléfono real (US-12; SC-003).

**Constraints**: ningún job del gate por encima de ~600 s (presupuesto de 660 s en `e2e` y `a11y-session`); 2.000 min de Actions al mes; ninguna spec E2E nueva (Q20); privacidad de los gastos privados también en agregados (§2.3.6, §7.4); ningún agente lanza CI ni ve contraseñas de producción; migraciones de producción las aplica el gestor con el «sí» de Alejandro; sin cifras reales en el repositorio; merges y despliegues después de 005-T109.

**Scale/Scope**: 2 personas y una pareja. 2 migraciones, 2 tablas nuevas, 1 rol nuevo sin login, 2 funciones de P0 redefinidas, 10 funciones nuevas de escritura, 3 funciones y 3 vistas de lectura. 3 rutas de pantalla y 8 comps (06·1–06·6, 06·8 y 06·9; el 06·7 se traslada con las portadas). 4 archivos pgTAP nuevos, 2 de integración nuevos, 1 módulo de dominio, 0 specs E2E nuevas.

## Constitution Check — comprobación de jerarquía

*GATE: debe pasar antes de la investigación de la Fase 0 y se repite después del
diseño de la Fase 1.* Comprueba la jerarquía de `AGENTS.md` §2, no principios de la
constitución, que es solo un puntero (ADR-012 §3.4).

### Propuestas `[P]` que toca el slice

Del inventario del maestro §15.9 y de las `[P]` propias de la spec y de los comps.

| Elemento `[P]` | ¿Afecta al alcance? | ¿Requiere aprobación antes de implementar? | Resolución | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| SharedBalance, lectura pagó/corresponde (`COMPONENT_SPECIFICATIONS.md` §SharedBalance) | No | No: aprobado en su forma (decisión 20) | Se reutiliza sin su texto de deuda; «Quién pagó» de 06·3 aprobado en los comps (27.5) | No |
| Anotar gasto, flujo E1–E5 (`COMPONENT_SPECIFICATIONS.md`) | No | No: cerrado (decisión 16) | La fila «Plan» se añade bajo la rejilla sin tocar el flujo (Q18; 06·5) | No |
| Texto ampliado al 200 % (`HANDOFF_CLAUDE_CODE.md` §Accesibilidad) | No | No: técnica decidida (23.1) | Se comprueba en las pantallas nuevas (FR-071) | No |
| Navegación de Planes dentro de Actividad (spec Q3) | Sí — 006 | No: Q3 respondida (decisión 27) y comps aprobados (27.5) | Aprobación final viendo la pantalla en el PR B | No |
| Selector de plan en Anotar (spec Q18) | Sí — 006 | No: Q18 respondida y 06·5 aprobado | Aprobación final viendo la pantalla en el PR B | No |
| Tipo visual `outing_type` y sus íconos (FR-001; 06·2) | No | Sí: se aprueba viendo la pantalla (FR-072) | Revisión del PR B | No |
| Etiqueta del plan en la fila de Actividad sin cambiar su altura (FR-053) | No | Sí, viendo la pantalla | Revisión del PR B | No |
| Fila mínima del selector sin planes (06·5, «propón») | No | Sí, viendo la pantalla | Revisión del PR B | No |
| **Tarjeta del plan activo en Inicio** (Q3; FR-040a) | Sí — 006 | **Sí:** la regla está decidida (D1(b), 30 nov 2026; precisada por D3) y el **comp 12** está aprobado (2 dic 2026, `design-comps.md`) | **Implementada** en T068, en un PR propio (#137, merge `1122895`, 3 dic 2026), con su gate cumplido: los fundadores aprobaron las pantallas implementadas **antes del merge**. D4 (continuidad desde Inicio y desde la lista) y D5 (antes del vacío) fueron en el mismo PR | No |
| Enlace entre un plan y una meta (spec, «Fuera de alcance») | — | — | Fuera de alcance | No |

### Verificaciones `[V]` que toca el slice

**Una `[V]` decide cómo se construye: ADR-015 V1**, la cascada que dispara el
trigger de auditoría (research R11, F125-4). Su respaldo de la primera ronda no
servía, porque no puede auditar las etiquetas ajenas sin ampliar la lectura. La
sonda de research R11 es el punto de partida de la **primera tarea bloqueante del
PR A**, con parada si falla, como decidieron los fundadores el 30 nov 2026. Ya no
la ejecuta el gestor antes del merge de este PR. Las demás comprueban lo
construido, y su salida va al
PR que las trae. **Ninguna se marca resuelta sin salida.**

| Elemento `[V]` | Tipo | Salida real | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-015 V1 · la cascada borra etiquetas de privados ajenos aunque la RLS no las deje ver, y dispara el trigger de auditoría con `OLD` completo y el `auth.uid()` de quien elimina | **Decide cómo se construye** (R11): sin respaldo | **pendiente**: es la **primera tarea bloqueante del PR A** (fundadores, «Sí, las dos», 30 nov 2026). La prueba definitiva reproduce los roles, los permisos y el `auth.uid()` reales; la sonda de R11 es su punto de partida. **Si falla, el PR A se para** y el plan vuelve a revisión | **No** bloquea este merge; bloquea todo lo demás del PR A |
| Ningún `force row level security` en `juntia_data` (condición de V1) | Decide | **resuelta en la lectura**: `grep -in "force row level" supabase/migrations/*.sql` no devuelve nada | No |
| ADR-015 V2 · vistas con tres cuentas, sin recuentos ni fechas de privados ajenos | Comprueba | pendiente · PR A | No |
| ADR-015 V3 · bloqueo del plan cerrado por llamada directa, y su excepción | Comprueba | pendiente · PR A | No |
| ADR-015 V3, excepción del plan cerrado · solo `current_user = juntia_outing_relay`, dueño de las dos funciones de Mover a Pareja y sin miembros, inserta en un plan cerrado; sus privilegios efectivos son los de `juntia_writer`; ninguna cadena histórica, concurrente o con `update` llega por otro camino (research R6; F125-3, ronda 4) | Comprueba lo construido | pendiente · PR A, pgTAP e integración con dos clientes | No |
| ADR-015 V4 · cifras canónicas idénticas con y sin etiquetas (SC-001) | Comprueba | pendiente · PR A | No |
| ADR-015 V5 · eliminar sin filtrar privados (D-7) | Comprueba | pendiente · PR A | No |
| ADR-015 V6 · cifras compartidas sin privados propios | Comprueba | pendiente · PR A | No |
| ADR-015 V7 · auditoría ampliada de las cinco operaciones | Comprueba | pendiente · PR A | No |
| ADR-015 V8 · matriz de Q24, con las dos comparaciones | Comprueba | pendiente · PR A | No |
| ADR-014 V1 a V8, los límites de §3 y las dos `[V]` de los comps (scrim con la foto clara y licencia de las fotos de muestra) | **Trasladadas con las portadas** (P-1 d, 30 nov 2026) | sin ejecutar: se ejecutarán cuando vuelvan las portadas, con ADR-014 todavía aceptado | No |
| Tamaño de cuerpo en Next 16 (1 MB por defecto en Server Actions) | Resuelta en la lectura; solo afectaba a la subida de portadas, y se traslada con ellas (research R12) | pegada en research R12 | No |

### ADR que necesita el slice

| ADR | Qué decide para este slice | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-013 | Tablas en `juntia_data`, escrituras por `juntia_private`, vistas `security_invoker` | Aceptado | No |
| ADR-015 | Entidad del plan, etiqueta aparte, compatibilidad, cifras, ciclo de vida y auditoría | Aceptado (27.3) | No |
| ADR-014 | Portadas en Storage privado | Aceptado (27.2), **pendiente de implementación**: las portadas se aplazaron y salen de esta spec (P-1 d, 30 nov 2026). Este plan no lo modifica | No |
| ADR-001 | Mover a Pareja y su Deshacer, que ganan el paso de etiqueta | Aceptado | No |
| ADR-002 | Mayor residuo y desempate por orden de ingreso, para `plan_share` | Aceptado | No |
| ADR-004 · ADR-010 | El presupuesto del plan no es un `budgets`; los usos de meta y su ledger no cambian | Aceptados | No |
| ADR-011 | Capas de prueba y tope de E2E | Aceptado | No |
| Nuevo | Ninguno | — | No |
| ~~Reconciliación de ADR-014 §2 (P-1)~~ | Sin objeto: los fundadores eligieron (d), aplazar las portadas | **Decidida** (30 nov 2026) | No |

### Erratas que afectan al slice

| Errata | Qué afecta | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| Ninguna pendiente (`docs/design/README.md`, «Erratas conocidas») | — | — | No |

### Conflictos entre documentos superiores

| Conflicto | Documentos | Qué dice la jerarquía (`AGENTS.md` §2) | PR de reconciliación | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| La spec dice que nada se implementa antes de declarar MVP-1 y que para pasar a Plan «solo falta declarar MVP-1» (estado, «Contexto de fase», punto 6 de «Lo que hace falta» y «Assumptions»); los fundadores aprobaron el 29 nov 2026 empezar ya en ramas, con merges de código y despliegues después de 005-T109 | spec 006; maestro, decisiones 27, 28.18 y 31.7 | Manda la decisión 31.7, que enmienda la 27 y la 28.18 | **Reconciliado** en el PR #123 (`69c3f82`), que añade a la spec la remisión a la 31.7. La precisión de que los PR solo de documentos de Planes se pueden mergear antes de 005-T109 está en el PR #124, en revisión | No |
| ~~ADR-014 §5 manda cambiar el contrato de borrado de cuenta de la 005 en el PR de las fotos~~ | ADR-014 | **Trasladado con las portadas** (P-1 d, 30 nov 2026); esta spec no lo hace | — | No |
| El borrado administrativo de cuentas de la 005 (`scripts/account-deletion/delete-account.sql` y su contrato) no conoce las tablas, los triggers ni las claves foráneas de Planes, y corre sin usuario (F125-17) | spec 005; ADR-015 «Consecuencias»; 28.18, condición 7 | ADR-015 ya prevé que el borrado de cuenta borre los planes; el cambio es la consecuencia aceptada de un ADR, no una decisión nueva | **El PR A**, mergeado después de 005-T109; este PR solo describe el cambio (research R15) | No |
| La spec llama `cover_photo_id` a la columna del plan (Key Entities); ADR-015 §1 la llama `cover_id` | spec 006; ADR-015 | Manda el ADR | Corrección de una palabra en el PR de cierre documental | No |

**Resultado del gate** (F125-13: dos cosas distintas):

- **Diseño preparado:** **PASA**. Ninguna fila bloquea el contenido del plan.
- **Autorización efectiva para mergear este PR:** **todavía no.** Faltan dos
  cosas:
  1. el GO de la revisión adversarial;
  2. el merge del #124.

  F125-5 está decidida, y la sonda de ADR-015 V1 pasó a la primera tarea
  bloqueante del PR A (30 nov 2026): ninguna de las dos bloquea ya este merge.

- **Lo que no bloquea este merge, pero sí trabajo posterior:**
  - la tarjeta de Inicio espera a su comp aprobado (D1). **Cumplido:** el comp 12 se aprobó y la tarjeta se implementó en T068 (#137, merge `1122895`, 3 dic 2026);
  - la sonda de ADR-015 V1 bloquea el resto del PR A hasta que pase.

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | Merge de este PR de Plan | fundadores | GO de la revisión adversarial y merge del #124 (precisión de la decisión 31.7); **no espera a 005-T109**, porque es solo de documentos |
| 1 | PR de Tasks (`tasks.md`), invocado por una persona con `/speckit-tasks` | gestor y agente | merge del paso 0 (ADR-012 §3.1) |
| 2 | **PR A**, en borrador, iterando contra `juntia-dev` | agente | merge de Tasks |
| 3 | **PR B**, en borrador, apilado sobre A | agente | A con GO |
| 4 | Gate de CI de A y B, uno por uno, al marcarlos como listos | gestor | GO de cada uno |
| 5 | **Migraciones primero, después el merge**, en orden A → B (research R18; F125-11) | gestor, con el «sí» de Alejandro antes de cada paso de escritura | **después de 005-T109**, nunca antes. A.1: aplicar las migraciones de A en producción y verificarlas; A.2: merge de A. B: merge sin migraciones. Antes del merge de A se pega la salida de `supabase migration list` de producción. **Guardia operativa (F125-20):** el borrado administrativo de cuentas queda suspendido desde que empieza A.1 hasta que el PR A está mergeado, su ensayo de borrado en verde y `closure.sql` ejecutado en producción sin paradas (research R15). Cuando vuelvan las portadas, su spec aplicará la misma regla a su migración |
| 6 | Verificaciones humanas y PR de cierre documental | fundadores y gestor | A y B en producción |

**Qué toca cada PR:**

| PR | Archivos principales | Dice que está listo cuando |
| --- | --- | --- |
| A | `supabase/migrations/…_outings.sql`, `…_outings_move_to_pair.sql`; `supabase/tests/14*.test.sql`; `src/domain/outings/`; `src/lib/db/outings.ts`; `src/lib/db/export.ts`; `tests/integration/outings*.test.ts`, `export.test.ts`, `account-deletion.test.ts`; `scripts/account-deletion/` (`delete-account.sql` y `scope.sql`) y `specs/005-gate-mvp-1/contracts/account-deletion.md` (borrado administrativo, research R15; F125-17); `tests/fixtures/outings/`; `src/lib/copy/es.ts` (solo los errores); `docs/GLOSSARY.md` (plan, `outings`, `plan_paid`, `plan_share`, «Diferencia en este plan») | V1–V8 de ADR-015 con su salida en el PR |
| B | `src/app/(app)/actividad/planes/`; `src/features/outings/`; `src/features/activity/` (segmentado y etiqueta); `src/features/expenses/` (selector y campo «Plan»); `src/lib/copy/es.ts`; `tests/e2e/couple-settle.e2e.ts`; `tests/a11y/route-registry.ts`; registro del arnés de CLS | capturas a 390 y 1440 px, claro y oscuro, de 06·1–06·6, 06·8 y 06·9, siempre con el fallback de portada (06·7 trasladado); `[P]` de pantalla aprobadas en la revisión |

**Requisitos que las Tasks del PR A deben incorporar** (revisión adversarial,
F125-22 y F125-23; el detalle está en research R6 y R15):

1. **Rol `juntia_outing_relay`:**
   - `NOLOGIN` y `NOBYPASSRLS`, sin ningún privilegio administrativo;
   - miembro de `juntia_writer` con herencia explícita y **sin** `ADMIN OPTION`;
   - **sin miembros en el estado final.** El migrador es miembro de forma
     temporal, solo para transferir la propiedad de las dos funciones, y lo revoca
     dentro de la misma migración (patrón de `20261105000100_foundation.sql`);
   - comprobaciones de catálogo: el rol, las membresías, los propietarios, los
     privilegios efectivos frente a `juntia_writer`, `search_path` y `security
     definer`;
   - regresión de Mover a Pareja y de su Deshacer por los envoltorios públicos.
2. **Borrado administrativo:** además de `scope.sql`, `delete-account.sql` y
   `$leftovers$`, la **consulta independiente de la fase 3** de
   `scripts/account-deletion/run.mjs` (research R15), probada en el ensayo de
   borrado.
3. **Primera tarea bloqueante:** la sonda de ADR-015 V1, con parada si falla.

**Coste de CI:** [contracts/ci.md](contracts/ci.md). Un gate por PR de código,
unos 20 min facturados en total, para A y B, más los 10–20 min del laboratorio de CLS lanzado
a mano. Las rondas de revisión van en borrador y no se presupuestan.

## Verificaciones humanas

| Verificación | Quién | Cuándo | Evidencia |
| --- | --- | --- | --- |
| `[P]` de pantalla (tabla de arriba) | los dos fundadores | revisión del PR B | aprobación en el PR |
| SC-003 · gasto habitual sin plan con mediana < 10 s en iPhone | un fundador | tras el PR B en producción | tiempos, sin datos de los gastos |
| SC-006 · lectura sin ayuda del total, el presupuesto y «Quién pagó» de un plan real | los dos fundadores | tras el PR B en producción | respuesta de cada uno, sin cifras reales |

*Al cierre (T079, 3 dic 2026).* La tabla se conserva como antecedente.

- SC-006 se hizo con un escenario ficticio, por la enmienda 32.5 del maestro. La prueba con un plan real queda en el nivel B.
- El CLS de las rutas nuevas quedó bajo la ampliación de la 26.1: CLS ≤ 0,0004, solo por fuentes tardías (maestro §15.1 y §15.10).
- Los resultados están en [evidence.md](evidence.md).

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Una cifra compartida incluye un privado (el de quien consulta o el ajeno) | Filtro explícito en SQL, rama aparte para los privados propios, pgTAP con tres cuentas y la prueba de las cuatro lecturas (V6) |
| Redefinir Mover a Pareja rompe un contrato de P0 en producción | Migración propia, cuerpo copiado literal salvo el paso nuevo, regresión de `11_shared_money.test.sql` sin cambios y `14c_outings_move.test.sql` |
| Un bloqueo cruzado entre etiquetar, cerrar y Mover a Pareja | Orden global de bloqueo (R9) y prueba de concurrencia |
| El selector de Anotar añade espera o un salto de layout | Datos cargados con la hoja (R8); la fila tiene alto fijo; INP y CLS medidos |
| Código desplegado contra una migración no aplicada | Migraciones aditivas, aplicadas y verificadas antes del merge que las usa, y nunca antes de 005-T109 (R18; F125-11) |
| Un borrado de cuenta corre con el esquema nuevo y el procedimiento viejo, y deja filas o rompe el cierre | Borrado administrativo suspendido desde A.1 hasta que el procedimiento ampliado esté mergeado y verificado (research R15; F125-20) |
| El `db` del gate pasa de ~600 s | Repartir los archivos 14 en un segundo shard sin quitar casos |

## Project Structure

### Documentation (this feature)

```text
specs/006-planes/
├── spec.md              # Mergeada (PR #94); no cambia en este PR
├── design-prompt.md     # Prompt de Claude Design (no cambia)
├── design-comps.md      # Comps aprobados, 27.5 (no cambia)
├── plan.md              # Este archivo
├── research.md          # R1–R17: decisiones del plan con alternativas
├── data-model.md        # Tablas, triggers, auditoría, funciones y cifras derivadas
├── quickstart.md        # Cómo se valida cada PR
├── contracts/
│   ├── db-api.md        # Funciones y lecturas de base de datos
│   ├── covers-api.md    # Antecedente no normativo: portadas trasladadas (P-1 d)
│   ├── ui.md            # Rutas, componentes, copy y estados
│   ├── dataset.md       # Dataset fijo de FR-080
│   └── ci.md            # Pruebas por PR y capa, y su coste en CI
└── tasks.md             # Fase Tasks (/speckit-tasks), en otro PR
```

### Source Code (repository root)

```text
supabase/
├── migrations/
│   ├── <ts>_outings.sql                 # PR A
│   └── <ts>_outings_move_to_pair.sql    # PR A
└── tests/
    ├── 14_outings.test.sql              # PR A
    ├── 14a_outing_tables.test.sql       # PR A
    ├── 14b_outings_privacy.test.sql     # PR A
    └── 14c_outings_move.test.sql        # PR A

src/
├── domain/outings/                      # PR A: cifras puras y sus pruebas
├── lib/db/outings.ts                    # PR A: adaptadores de lectura y escritura
├── lib/db/export.ts                     # PR A: colección y columna de planes
├── lib/copy/es.ts                       # PR A (errores) y PR B (pantallas)
├── features/outings/                    # PR B
├── features/activity/                   # PR B: segmentado y etiqueta
├── features/expenses/                   # PR B: selector y campo «Plan»
└── app/(app)/actividad/planes/          # PR B: lista y [id]

tests/
├── fixtures/outings/                    # PR A: dataset de contracts/dataset.md
├── integration/outings.test.ts          # PR A
├── integration/outings-races.test.ts    # PR A
├── e2e/couple-settle.e2e.ts             # PR B: un paso de plan
└── a11y/route-registry.ts               # PR B: área «planes»
```

**Structure Decision**: el monolito modular que ya existe. La función vive en
`src/features/outings` y `src/domain/outings` (Q2: `outings` evita el choque con
el destino «Plan» y `src/features/plan`). Sin paquetes, capas ni dependencias
nuevas (`AGENTS.md` 19).

## Complexity Tracking

| Añadido | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Tres funciones de alta «con plan» que componen las de P0 | Atomicidad de Anotar con plan sin cambiar firmas de P0 en producción (R8) | Dos llamadas (estado intermedio invisible); cambiar las firmas de P0 |
| Rol `juntia_outing_relay`, dueño de las dos funciones de Mover a Pareja, para la excepción del trigger de bloqueo | Q23 exige que Mover a Pareja lleve la etiqueta a un plan compartido cerrado, y la excepción tiene que ser inalcanzable fuera de ese camino, también para el rol escritor (R6; F125-3) | Variable de sesión (falsificable); marcas de tiempo o XID (no prueban la creación); una función de relevo invocable por el rol escritor; borrar y reinsertar (dos excepciones) |
| Columna `private_owner_user_id` en las etiquetas y trigger de auditoría de la cascada | Auditar cada etiqueta privada ajena que borra la cascada sin ampliar la lectura de gastos privados (R11; F125-4) | Leer los privados ajenos desde `delete_outing` (amplía la lectura); un evento sin la dueña (incumple ADR-015 §5) |

## Para los fundadores

Estado de esta sección: D1, D2, F125-5 y P-1 están **decididas**, y la sonda de
ADR-015 V1 pasó al PR A (30 nov 2026). No queda nada pendiente de los fundadores.

El plan dejó dos preguntas que no respondían la spec, Q1–Q24 ni un ADR. **Los
fundadores las decidieron el 30 de noviembre de 2026**, con este texto literal,
que transmitió el gestor:

> Sí, aprobamos D1(b) y D2(a).
>
> **D1(b):** utilizar el mismo criterio de selección de plan que Anotar, respetando el contexto, las fechas y el estado activo. Si existen varios planes elegibles, seleccionar el más reciente con un criterio determinista. Presentar el diseño de la tarjeta de Inicio para aprobación antes de implementarla. Esto no bloquea el desarrollo de las demás pantallas.
>
> **D2(a):** Deshacer Mover a Pareja restaura la asociación original al plan privado si sigue activo y pertenece al mismo usuario. Si dejó de ser elegible, restaurar el gasto privado sin plan. Garantizar atomicidad, privacidad, idempotencia y ausencia de doble conteo.
>
> Registrar ambas decisiones y reconciliar la spec y el Plan donde corresponda.

La spec las registra en «Clarifications», Session 2026-11-30, y en FR-015,
FR-040a y FR-050. Su registro en el maestro (decisión 27) va en un PR documental
aparte. Se conservan debajo el contexto y las opciones como historia.

### D1 · La tarjeta del plan activo en Inicio · **decidida: (b)**

> **Precisada por D3 (2 de diciembre de 2026; maestro, 27.17).** D1 queda como
> antecedente: ya no es cierto que Inicio muestre siempre el plan que sugeriría Anotar.
> Cambia solo la **elegibilidad por contexto**: en Inicio · Yo son elegibles los planes
> personales propios **y** los de la pareja; en Inicio · Nosotros, solo los de la pareja;
> en Anotar · Yo, solo los personales, sin cambios. Nunca un plan personal ajeno. Las
> fechas y el desempate de abajo siguen siendo **reglas comunes**, en la misma función
> (`pickSuggestedOuting`), que recibe la elegibilidad como parámetro. El comp 12 está
> aprobado ([design-comps.md](design-comps.md), «Comp 12»).

**Cómo la aplica el plan:**

- **Criterio:** activo y con fechas que incluyen hoy, como la sugerencia de Anotar
  ([contracts/ui.md](contracts/ui.md)); la elegibilidad por contexto es la de D3 (arriba).
  Fechas: si solo tiene inicio, hoy ≥ inicio; si solo tiene fin, hoy
  ≤ fin; sin fechas, no es elegible. Sin ninguno, no hay tarjeta.
- **Desempate determinista:** el de `starts_on` más reciente; a igualdad, el de
  `created_at` más reciente; a igualdad, el de mayor `id`. Un plan elegible sin
  `starts_on` (solo con fin) queda detrás de cualquiera que lo tenga: es una
  decisión del plan que completa el orden, porque «más reciente» no dice nada de un
  inicio vacío ([contracts/dataset.md](contracts/dataset.md), D-10). Una sola función de
  dominio (`pickSuggestedOuting`) sirve a Anotar y a Inicio, con pruebas de los
  tres niveles de desempate.
- **Privacidad:** en Yo, un plan de la pareja muestra solo su total compartido
  (27.5).
- **Gate de diseño:** la tarjeta **no se implementa** hasta que exista un comp
  aprobado por los fundadores (Inicio a 390 y 1440, claro y oscuro). El PR B
  construye las demás pantallas sin esperar. Si el comp llega antes de su gate, la
  tarjeta entra en el PR B; si no, en un PR propio después. *Resultado:* el comp 12
  se aprobó el 2 de diciembre de 2026, después del gate del PR B, así que la tarjeta
  va en un PR propio (T068), con su propio gate antes del merge ([tasks.md](tasks.md), T068).
  *Cierre (F138-1):* se implementó en el PR #137 (merge `1122895`, 3 dic 2026), con
  su gate cumplido ([evidence.md](evidence.md), §3).

**Historia de la pregunta:**

- **Contexto.** Q3 (a) dice «tarjeta del plan activo en Inicio solo si hay uno».
  Puede leerse como «si hay exactamente un plan activo» o como «si hay al menos
  uno». Los comps aprobados (06·1–06·9) **no incluyen Inicio**, así que tampoco hay
  diseño aprobado de esa tarjeta.
- **Opciones.**
  - (a) Se muestra solo si el contexto de Inicio (Yo o Nosotros) tiene
    **exactamente un** plan activo. Con dos o más, nada.
  - (b) Se muestra el plan que sugeriría Anotar: activo, compatible con el
    contexto y con fechas que incluyen hoy; si hay varios, el de inicio más
    reciente. Sin ninguno así, nada.
  - (c) No hay tarjeta en Inicio en esta spec; se valora con el uso real.
- **Recomendación: (b).** Coincide con lo que la persona ve al anotar, no
  desaparece por tener un segundo plan abierto y no muestra un plan sin fechas que
  quizá ya pasó. Con (a) o (b), la tarjeta necesita un **comp** (Inicio a 390 y
  1440, claro y oscuro) aprobado antes de implementarla. En Yo, la tarjeta de un
  plan de la pareja muestra su total compartido, nunca los privados de quien mira
  (27.5). El PR B puede avanzar sin la tarjeta.

### D2 · Deshacer de Mover a Pareja cuando el gasto estaba en un plan privado · **decidida: (a)**

**Cómo la aplica el plan** (research R7; [contracts/db-api.md](contracts/db-api.md)):

- **Elegible** significa las tres cosas a la vez: el plan **existe** (no se
  eliminó), está **activo** (no cerrado) y es **del mismo usuario** que deshace
  (`owner_user_id = auth.uid()`).
- **Dónde está la asociación original.** Con la alternativa de R6, el gasto privado
  anulado por Mover a Pareja **conserva** su etiqueta. El Deshacer la encuentra
  siguiendo la cadena: privado restaurado → `restored_from_transaction_id` (el
  compartido anulado) → `moved_from_transaction_id` (el privado original).
- **Si es elegible,** el privado restaurado recibe una etiqueta nueva del mismo
  plan. Como el plan está activo, no hace falta ninguna excepción al bloqueo. **Si
  no lo es,** el privado se restaura sin plan, y el resultado lo dice
  (`outing_skipped` con el plan si sigue existiendo, para que la interfaz avise;
  `null` si se eliminó; contrato de F125-18 en research R7).
- **Atomicidad:** en la misma transacción de `undo_reclassify_to_shared`, después
  de crear el privado restaurado. Si la etiqueta fallara por otra causa, falla todo
  el Deshacer.
- **Privacidad:** el plan es privado de quien deshace; el evento `outing_tag / tag`
  lleva `visible_to_user_id` = esa persona, y la otra persona no ve ni la etiqueta
  ni el evento.
- **Idempotencia:** la clave del Deshacer (`begin_write`) cubre también la etiqueta.
  La misma clave devuelve el mismo resultado sin escribir nada.
- **Sin doble conteo:** el privado original y el compartido quedan anulados y solo
  el privado restaurado está activo. Las cifras del plan solo leen gastos activos,
  así que el gasto cuenta una vez. Una prueba lo afirma con el total del plan antes
  de mover, después de mover y después de deshacer.

**Historia de la pregunta:**

- **Contexto.** Al mover a Pareja un gasto privado que está en un plan **privado
  activo**, la etiqueta no pasa al gasto compartido (Q5) y la confirmación lo
  dice. La spec y ADR-015 §5 dicen que el Deshacer «sigue las mismas reglas», pero
  no dicen si el privado restaurado **recupera** su plan privado. El Deshacer está
  disponible 60 s (ADR-001).
- **Opciones.**
  - (a) El privado restaurado vuelve a su plan privado, si sigue activo. Si alguien
    lo cerró en esos 60 s, el Deshacer se hace igual (el dinero primero, regla 5 de
    Q12) y el gasto queda sin plan, con un aviso.
  - (b) El privado restaurado queda sin plan; la persona lo vuelve a asociar si
    quiere.
- **Recomendación: (a).** «Deshacer» promete volver a como estaba. El plan es de la
  misma persona, así que no hay riesgo de privacidad, y el caso del plan cerrado no
  necesita ninguna excepción al bloqueo.

### P-1 · Frontera de las portadas · **decidida: (d), aplazar las portadas**

Salió de la revisión adversarial (F125-2). **Decisión de los fundadores (30 nov
2026)**: a la pregunta «¿Aprueban aplazar las fotos de portada y mover la sonda V1
al inicio del PR A?», la respuesta literal, transmitida por el gestor, fue:

> Sí, las dos.

**Cómo la aplica el plan:**
- el PR C sale de esta spec;
- Planes usa los fallbacks aprobados;
- ADR-014 sigue aceptado, pendiente de implementación, y este plan no lo modifica;
- F125-2, F125-9 y F125-10 quedan **sin objeto** para esta spec;
- lo que la spec exigía de las fotos lleva la marca «Trasladado» (spec, «Session
  2026-11-30 · P-1 y sonda»);
- la nota que haga falta en ADR-014 y el registro en `docs/BACKLOG_MVP2.md` y en
  el maestro van en el PR del maestro.

Se conservan debajo el contexto, las opciones y la viabilidad de (b), como
historia y como antecedente para cuando vuelvan las portadas.

- **Contexto.** ADR-014 §2 permite a la persona leer, crear y borrar en el bucket
  `covers` por pertenencia al prefijo, y la subida pasa por el servidor, que valida
  los bytes. Pero, sin una credencial de servidor, todo lo que el servidor hace con
  la sesión de la persona lo puede hacer ella directamente. Podría subir bytes sin
  validar, con EXIF o GPS, por la API de Storage y enlazarlos con `attach_cover`.
  La base de datos no puede leer los bytes de Storage para impedirlo.
- **Opciones.**
  - **(a) Sin credencial nueva** (research R12):
    - la ruta de lectura revalida el `sha256` y la lista blanca en cada descarga,
      así que la app **nunca sirve** bytes no validados;
    - las políticas de Storage se estrechan: insertar solo en una `pending` propia
      de menos de 23 h y sin `upsert`; leer solo objetos `ready` y enlazados; borrar
      solo objetos no enlazados; nunca actualizar.

    **Residuo:** una integrante que esquive la app a propósito puede dejar sus
    propios bytes legibles por su pareja por la API directa de Storage. Nunca por
    la app y nunca para una tercera persona.
  - **(b) Credencial de servidor dedicada:** un rol solo para el bucket `covers`,
    usado por el Route Handler y la ruta de lectura, y `authenticated` sin ningún
    permiso sobre `storage.objects`. Cierra el residuo, pero añade una credencial
    en el servidor y cambia ADR-013 y ADR-014. No es `service_role`, pero sí un
    permiso nuevo.
  - **(c) Mantener ADR-014 §2 tal como está**, sin revalidar en la lectura. Deja el
    hueco que señaló la revisión.
  - **(d) Aplazar las portadas** (ronda 3). El PR C no se hace en esta spec: planes
    y metas siguen con el fallback de `GoalCard` `[A]`, que ADR-014 «Alternativas»
    y Q1 ya aceptan como válido para usar Planes. ADR-014 sigue aceptado, pero sin
    implementar, y las portadas vuelven a `docs/BACKLOG_MVP2.md` hasta que exista
    una frontera que satisfaga a los fundadores. **Cambia el alcance de la spec**
    (Q1, Q16; FR-035 y FR-060 a FR-063; US-7), así que la decisión la registran la
    spec y el maestro (decisión 27) en un PR documental, no este plan. A y B no
    cambian.
- **Viabilidad de (b): no hay credencial nativa limitada a un bucket.** Consulta
  de la documentación de Supabase del 30 nov 2026, sin crear nada:
  - **Claves S3 de Storage** (`supabase.com/docs/guides/storage/s3/authentication`):
    dan acceso completo a todos los buckets y se saltan la RLS. La página no ofrece
    ninguna forma de limitarlas a un bucket. El «session token» que sí respeta la
    RLS es el JWT de un usuario, no una credencial de servidor.
  - **Claves de API** (`…/guides/api/api-keys`): las secretas equivalen a
    `service_role`, con `BYPASSRLS`. No hay claves con alcance limitado; la única
    contención que ofrecen los documentos es una clave distinta por componente.
  - **Control de acceso de Storage** (`…/guides/storage/security/access-control`):
    la limitación por bucket se hace con políticas RLS sobre `storage.objects`
    (`bucket_id = '…'`). Las claves de servicio se las saltan. La página no
    documenta roles de Postgres propios.
  - **Rol propio con un JWT firmado por el servidor** (`…/guides/auth/signing-keys`):
    el claim `role` debe ser un rol de Postgres existente, así que un rol
    `covers_service` con políticas solo en `covers` es concebible. Pero **la clave
    que firma ese JWT también puede firmar uno con `role = service_role`**: los
    documentos no permiten limitar una clave a ciertos roles. La página de roles
    propios devolvió 404, así que tampoco está confirmado cómo aplica Storage ese
    rol.
  - **Conclusión:** (b) solo es posible con un rol propio y un JWT autofirmado, y
    su límite real lo da la custodia de una clave capaz de emitir `service_role`.
    **No cumple** la condición de la revisión adversarial («solo si se puede
    limitar estrictamente al bucket `covers`, sin acceso privilegiado general»).
    Si los fundadores quieren (b), habría que verificar primero, con un proyecto de
    prueba, cómo aplica Storage un rol propio.
- **Recomendación del plan: (a)**, con **(d)** como alternativa si los fundadores no
  aceptan el residuo de (a). Es una app de dos personas que ya comparten la pareja,
  y el residuo solo expone lo que una de ellas sube a propósito, a la otra. (b) no
  es viable con el límite que se le pidió.
- **Posición de la revisión adversarial**, para que los fundadores la tengan
  delante: prefiere (b) solo si se limita estrictamente al bucket y, si no, aplazar
  las portadas (d) antes que debilitar la privacidad. Con la viabilidad de arriba,
  su preferencia lleva a **(d)**. Plan y revisión difieren entre (a) y (d). Lo
  deciden los fundadores.
- **Cómo se registra.** Con la decisión, un PR documental añade una nota fechada a
  ADR-014 §2 con las políticas elegidas, y su registro en el maestro (decisión 27)
  va con el de D1 y D2. (Historia: con la decisión (d), esto ya no aplica.)

### F125-5 · Reetiquetado del gasto compartido durante la ventana del Deshacer · **decidida**

- **Contexto.** FR-013 dice que la etiqueta no sube la versión del gasto. Por eso la
  condición `version = 1` del Deshacer de Mover a Pareja no detecta que alguien
  cambió o quitó el plan del gasto compartido en los 60 s de la ventana.
- **Decisión de los fundadores** (30 nov 2026), con este texto literal, que
  transmitió el gestor:

  > Sí, aprobamos la recomendación de F125-5.
  >
  > Deshacer Mover a Pareja debe recuperar la asociación original del gasto, no la que se haya establecido posteriormente durante los 60 segundos.
  >
  > Si el plan original era privado y sigue siendo elegible, se recupera. Si se cerró, se eliminó o el gasto originalmente no tenía plan, se restaura sin plan.
  >
  > Si originalmente pertenecía a un plan compartido, recuperar esa asociación conforme a las reglas ya autorizadas de ADR-015, incluida la excepción del plan compartido cerrado.
  >
  > La etiqueta posterior del gasto compartido no se transfiere al gasto restaurado. Se conserva únicamente como historial del gasto anulado, sin afectar las cifras.
  >
  > Precisar que Q6 sí permite asociar gastos privados a planes compartidos. No cambiar esa regla.
  >
  > Garantizar atomicidad, privacidad, idempotencia y ausencia de doble conteo. Registrar la decisión y añadir los casos al dataset y a las pruebas del PR A.
  >
  > No modificar la ventana de 60 segundos ni ampliar el alcance de Planes.

- **Registro:** spec, «Session 2026-11-30», «F125-5», y FR-015. El registro en el
  maestro (decisión 27) va con D1 y D2, en el PR aparte del gestor.
- **Cómo la aplica el plan.**
  - La fuente de verdad es la etiqueta que conserva el **privado original
    anulado** (research R6), nunca la del compartido.
  - Cuatro casos: plan privado elegible, se recupera; plan privado cerrado o
    eliminado, o sin plan, sin plan; plan compartido, se recupera con el
    paso interno de la función, incluso cerrado; etiqueta del compartido puesta en la
    ventana, se queda en él como historial, sin cifras. Están en research R7,
    `contracts/db-api.md` y `data-model.md` §5.
  - La función de relevo comprueba ahora toda la cadena restaurado → compartido →
    privado original, y no consulta la etiqueta del compartido (R6).
  - Q6 no cambia: un gasto privado sí se puede asociar a un plan compartido.
  - Casos nuevos en D-9 de `contracts/dataset.md`, incluido el inverso y la
    repetición idempotente, y en `14c_outings_move.test.sql` del PR A
    (`contracts/ci.md`).

### Merge de los PR documentales de Planes · resuelto

La decisión 31.7 (PR #123) dejó pendiente si «los merges de Planes esperan a
005-T109» incluía el Plan y las Tasks. Los fundadores lo precisaron (respuesta
literal «si», 29–30 nov 2026): **esperan los merges de código y los despliegues;
los PR solo de documentos de Planes (Plan y Tasks) se pueden mergear antes**,
porque no modifican ninguna entrada versionada del producto (28.18, condición 9). Si
Vercel genera un despliegue al mergearlos, se acredita su equivalencia (decisión
31.8), y durante las verificaciones de producción se respeta la congelación de
merges. La
precisión está en el **PR #124**, en revisión. Con eso, los gates de Plan y Tasks
de ADR-012 §3.1 se mergean antes de que la implementación salga de las ramas, y la
única espera a 005-T109 es la del paso 5 del orden de ejecución.
