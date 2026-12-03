# Implementation Plan: 007 · Recurrentes y calendario (MVP-2)

**Branch**: `claude/007-plan` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5) | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: la spec `specs/007-recurrentes-calendario/spec.md`, con Q1–Q19 y D1–D7
(maestro §15.10, decisión 29); ADR-016 (recurrencias e instancias, 29.11),
ADR-017 (importes previstos y total, 29.12) y ADR-018 (aportes programados,
29.13), aceptados el 25 y el 26 de noviembre de 2026; los comps aprobados con
P-1 a P-14 y las respuestas C-1 a C-8 (29.14; [design-comps.md](design-comps.md)).
`main` en `f50c37c` (merge del PR #140, cierre de Planes).

**Status**: Draft — fase Plan. No avanza a Tasks sin el merge de su PR documental
(ADR-012 §3.1). Este PR no contiene `tasks.md`.

> **Qué es este documento.** Dice **cómo** se construye lo que la spec y los tres
> ADR ya fijaron: qué toca cada PR, qué pruebas añade, cuánto suma al CI, en qué
> orden y quién hace cada verificación humana. No amplía el alcance ni reabre
> Clarify, los comps ni la navegación: Recurrentes es una ruta hija de Plan (28.8)
> y la barra no gana destinos (§15.3; C-7). Lo que es **decisión del plan** (local
> y reversible) está en [research.md](research.md) con su alternativa, para que el
> revisor la pueda objetar. Lo que obliga a decidir y no cabe en la spec ni en un
> ADR va a los fundadores como `[NECESITA DECISIÓN]`, en «Para los fundadores», al
> final, con opciones y recomendación. En este archivo, `[P]` significa
> **propuesta** y `[V]`, **verificación pendiente** (maestro §15.9).
>
> **Cómo se escribió.** A mano, con la estructura del Plan de la 006, porque
> `/speckit-plan` no se puede invocar desde un agente (`disable-model-invocation`).
> Por eso no aplica el procedimiento `speckit_identity`/`speckit_check` de
> `AGENTS.md` 14b, que es solo para lo escrito con los scripts de Spec Kit.

## Fase y dependencias

- **Las condiciones de 28.18 para implementar Recurrentes se cumplen.** MVP-1 está
  declarado (aceptación técnica, nivel A, 2 de diciembre de 2026; etiqueta
  `mvp-1-2026-11-29`) y Planes está aceptada con salvedades (3 de diciembre de
  2026, `specs/006-planes/evidence.md`). Lo pendiente de P0 en los niveles B y C
  (maestro §15.1) no bloquea este slice y no se da por superado.
- **Este PR es el gate Plan → Tasks** (ADR-012 §3.1). Es solo de documentos: no
  modifica ninguna entrada versionada del producto. Si su merge genera un
  despliegue, se acredita su equivalencia con el anterior (decisión 31.8).
- **Una `[V]` del ADR-016 está escrita «antes de cerrar el Plan»:** C1 a C3 se
  ensayan en `juntia-dev`. Este PR no toca `juntia-dev` (encargo del gestor), así
  que no las ejecuta. Dónde quedan es la decisión **D2** de «Para los fundadores».
  Mientras no se decida, el gate de este PR no pasa (ver «Resultado del gate»).
- **Planes ya no es la única spec en implementación** (N-8 cumplida con su
  aceptación). Recurrentes es la siguiente; el Presupuesto integral no empieza
  antes (28.17).
- **Este PR no toca** ninguna otra spec, ni el maestro, ni los ADR, ni
  `docs/GLOSSARY.md`. Las reconciliaciones que el plan detecta van en la tabla de
  conflictos con el PR donde se harán.

## Summary

Una recurrencia es una **regla**; sus instancias se **calculan** y solo se guardan
sus **hechos** (omisión, cancelación y vínculo), con la fecha y la versión fijadas
desde el primero (ADR-016 §2, P7). Nada previsto entra en `transactions` ni en el
ledger de metas, y ninguna cifra real cambia (FR-011, SC-001). Confirmar llama a la
**misma función de escritura de MVP-1** que un movimiento anotado a mano, con una
clave derivada (ADR-016 §7.3). El total de gastos previstos es una lectura aparte,
con la estructura de ADR-017 y la presentación b2 (29.14).

Q1 fijó una spec con tres bloques: **A** núcleo, **B** calendario y avisos, **C**
presets («Atajos»). El plan confirma esos tres bloques y propone partir **A** en dos
PR, como la 006 partió base y pantallas (**D1**):

- **PR A1 · base de datos, seguridad y dominio.** Tres migraciones: las cinco
  tablas de ADR-016 con sus `check`, triggers, RLS, auditoría ampliada e índice de
  la cadena; la historia de estados de la meta de ADR-018 (`goal_status_events`, su
  trigger y su siembra); y las funciones de escritura y de lectura, incluida la
  función pura de calendario y la del total. El dominio `src/domain/recurrences`
  repite el calendario, el estado derivado, las versiones, la compatibilidad, las
  sugerencias y el total, contra la misma tabla de casos. La exportación y el
  borrado de cuenta aprenden de las cinco tablas. Sin pantallas.
- **PR A2 · pantallas del núcleo.** Lista, crear (con el aviso exacto de C-8),
  detalle, editar, cambiar frecuencia, confirmar (con el Deshacer de 6 s de C-3),
  vincular, omitir y deshacer, ciclo de vida, aportes programados (sin tocar
  Metas, P-12) y el enlace de Actividad (07·1–07·5, 07·8–07·13, y los vacíos de
  07·15 que les tocan).
- **PR B · calendario y avisos.** El calendario con el total b2 (07·6), «Por
  confirmar», la tarjeta de Recurrentes en Plan y el módulo descartable de Inicio
  (07·7), con el descarte de C-4 (**D4**). Si los fundadores eligen una spec E2E
  nueva (**D3**), entra aquí.
- **PR C · Atajos.** La tabla propia de atajos, su RLS, su tope (FR-075), la fila de
  Anotar y la creación a mano o desde un movimiento (07·14). Nunca bloquea A1, A2
  ni B (FR-075). Si necesita ADR propio, es **D5**.
- **PR de cierre documental.** La evidencia, las `[V]` cerradas con su salida, la
  reconciliación de P7 (a) con la decisión 29.3 y las filas de identificadores en
  `docs/GLOSSARY.md` que no hayan entrado con su PR.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) sobre Node 24 LTS; SQL y PL/pgSQL sobre PostgreSQL 17 (`supabase/config.toml`, `major_version = 17`).

**Primary Dependencies**: las de `main`, sin cambios: Next 16.4.6, React 19.3.1, `@supabase/supabase-js` 2.118.0, `@supabase/ssr` 0.12.7, Phosphor con `AppIcon`, Motion, Radix Dialog y Tailwind. Pruebas: Vitest 5.1.0, `@playwright/test` 1.64.1, `@axe-core/playwright` 4.14.0, pgTAP. **Nada nuevo**: tampoco una biblioteca de fechas (research R4). La aritmética de fechas es entera sobre días civiles, y «hoy» sale de `todayInBogota` (`src/domain/transactions/index.ts`).

**Storage**: Supabase PostgreSQL (`juntia_data`, `juntia_private` y lecturas en `public`; ADR-013). Sin Storage. Producción en plan Free; `juntia-dev` para iterar (decisión 18).

**Testing**: pgTAP, Vitest (`domain`, `components`, `integration`), Playwright + axe en Chromium. Detalle en [contracts/ci.md](contracts/ci.md).

**Target Platform**: navegadores modernos, móvil y escritorio; los fundadores usan iPhone con Safari; Vercel Hobby.

**Project Type**: aplicación web, monolito modular Next.js (App Router).

**Performance Goals**: maestro §15.7: CLS = 0 en las cargas con skeleton (con la excepción 26.1), INP < 200 ms al abrir Anotar y al guardar; el calendario de dos meses, «Por confirmar», Inicio y el total del mes dentro de esos umbrales con el volumen D-8 de [contracts/dataset.md](contracts/dataset.md) (ADR-016 `[V]` P7; ADR-017 `[V]` 8).

**Constraints**: ningún job del gate por encima de ~600 s (presupuesto de 660 s en `e2e` y `a11y-session`); 2.000 min de Actions al mes; tope de specs E2E de P0 (4 a 6; hoy 5) sin aumentarlo (Q19; 28.13); privacidad de la existencia de lo privado (ADR-016 §11; F101-2); ninguna función de MVP-1 o de Planes lee las tablas nuevas (ADR-016 §11.2; ADR-018 §3); ningún agente lanza CI ni ve contraseñas de producción; migraciones de producción las aplica el gestor con el «sí» de Alejandro; sin cifras ni datos reales en el repositorio.

**Scale/Scope**: 2 personas y una pareja. 3 migraciones en A1 (más 1 en B si D4 es (a), y 1 en C); 6 tablas nuevas en A1 (las cinco de ADR-016 y `goal_status_events`), 1 en B (D4 (a)) y 1 en C; 1 trigger nuevo sobre una tabla de MVP-1 (`savings_goals`, ADR-018) y 1 índice nuevo en `transactions`; 13 funciones de escritura y 11 lecturas nuevas en A1 (inventario en [contracts/db-api.md](contracts/db-api.md)); **ninguna función de MVP-1 redefinida**. Rutas: `plan/recurrentes`, `plan/recurrentes/por-confirmar`, `plan/recurrentes/[id]` y sus hojas; 15 comps. 6 archivos pgTAP nuevos, 3 de integración nuevos y 3 ampliados, 1 módulo de dominio, 0 o 1 spec E2E nueva (D3).

## Constitution Check — comprobación de jerarquía

*GATE: debe pasar antes de la investigación de la Fase 0 y se repite después del
diseño de la Fase 1.* Comprueba la jerarquía de `AGENTS.md` §2, no principios de la
constitución, que es solo un puntero (ADR-012 §3.4).

### Propuestas `[P]` que toca el slice

Del inventario del maestro §15.9 y de las `[P]` de los comps (P-1 a P-14, todas
decididas el 26 de noviembre de 2026, 29.14).

| Elemento `[P]` | ¿Afecta al alcance? | ¿Requiere aprobación antes de implementar? | Resolución | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| P-1 a P-3 · Q15 (b), variante b2, rótulo y notas | Sí — 007 | No: decididas (29.14) | Se implementan tal cual en el PR B; ADR-017 P1(a), P2(a) y P3(a) en vigor | No |
| P-4 · nombres visibles («Recurrentes», «Por confirmar», «7 de 24», «Atajo»…) | Sí — 007 | No: decididos (29.14) y en `docs/GLOSSARY.md` | Los **identificadores de código** los fija este plan (data-model §0) y entran en GLOSSARY con el PR que los usa | No |
| P-5 · «Importe desconocido» | No | No: decidido | Copy en `src/lib/copy/es.ts` | No |
| P-6 · escritorio del calendario: lista ancha con panel | Sí — 007 | No: decidido | PR B | No |
| P-7 · reparto de lista, calendario y «Por confirmar» dentro de la ruta | Sí — 007 | No: aprobado como en los comps | Segmentado «Calendario · Recurrentes» y «Por confirmar» como hoja, ver [contracts/ui.md](contracts/ui.md) | No |
| P-8 · lenguaje visual de lo previsto (contorno punteado) | No | No: aprobado | Primitivo compartido en A2, reutilizado en B | No |
| P-9 · textos de la vista previa de la pausa de un compromiso finito | No | No: aprobado | PR A2 | No |
| P-10 · módulo de Inicio y su descarte | Sí — 007 | No: aprobado con C-4 | PR B; **dónde se guarda el descarte es D4** | No |
| P-11 · fila de Atajos en Anotar | No | No: aprobado | PR C | No |
| P-12 · Metas intacta | No | No: decidido (base) | Ninguna pantalla de Metas cambia | No |
| P-13 · importe vacío con el rango como ayuda | No | No: decidido | PR A2 | No |
| P-14 · Deshacer de 6 s tras confirmar | Sí — 007 | No: decidido con C-3 | El Plan detalla autorizaciones y concurrencia (research R9) | No |
| Anotar gasto, flujo E1–E5 (`COMPONENT_SPECIFICATIONS.md`) | No | No: cerrado (decisión 16) | Los Atajos rellenan el borrador sin pasos nuevos (US-12) | No |
| Texto ampliado al 200 % | No | No: técnica decidida (23.1) | Se comprueba en las pantallas nuevas (FR-081) | No |

### Verificaciones `[V]` que toca el slice

**Tres `[V]` deciden cómo se construye: ADR-016 C1, C2 y C3.** El ADR pide
ensayarlas en `juntia-dev` antes de cerrar el Plan, y si alguna falla, el Plan
vuelve al ADR. Este PR no puede ejecutarlas. Las demás comprueban lo construido, y
su salida va al PR que las trae. **Ninguna se marca resuelta sin salida.**

| Elemento `[V]` | Tipo | Salida real | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-016 C1 · borrado y triggers, cinco casos (rechazo del `delete` directo de vínculos y de reglas con historia; cascada como dueño; borrado de cuenta sin suspender triggers nuevos; reversión completa) | **Decide** (research R2, R14) | **pendiente**: D2 | **Sí**, hasta que D2 se decida |
| ADR-016 C2 · llamada anidada `security definer` del mismo dueño: `current_uid()`, RLS, idempotencia interior con clave derivada, re-bloqueo sin espera, reversión total | **Decide** (research R6) | **pendiente**: D2 | **Sí**, hasta que D2 se decida |
| ADR-016 C3 · lecturas sin `usage` sobre `juntia_data` | **Decide** (research R3) | **parcialmente resuelta en la lectura**: Planes ya lee sus tablas con vistas `security_invoker` y funciones SQL `stable security invoker` sin `usage` (`20261130120000_outings.sql`, `outings_list`, `outing_detail`). Falta el caso nuevo: una función `immutable` de `juntia_private` llamada desde una lectura de `public` | **Sí**, hasta que D2 se decida |
| ADR-016 P1 a P10 | Comprueban | pendientes · A1 (P1–P6, P8–P10) y A1/B (P7, rendimiento) | No |
| ADR-017 `[V]` 1 a 8 | Comprueban | pendientes · A1 (1, 2, 4, 5, 6, 8) y B (3, 7) | No |
| ADR-018 `[V]` 1 a 8 | Comprueban | pendientes · A1 | No |
| `[V]` de los comps (design-comps.md, «Verificaciones abiertas»): oscuro, contraste AA, palabras prohibidas, vistas de Tomás idénticas, cifras de Q15 b2, SC-008, texto al 200 % | Comprueban | pendientes · A2 y B (C para 07·14) | No |
| Ningún `force row level security` en `juntia_data` (condición de C1, como en la 006) | Decide | **resuelta en la lectura**: `grep -in "force row level" supabase/migrations/*.sql` no devuelve nada en `f50c37c` | No |
| `transactions.restored_from_transaction_id` sin índice (ADR-016 §12) | Decide | **resuelta en la lectura**: solo existen los índices `active_month`, `recent_category` y `group_month`; A1 añade el parcial | No |
| `audit_events.visible_to_user_id` existe (ADR-016 §12) | Decide | **resuelta en la lectura**: lo añadió `20261130120000_outings.sql` | No |

### ADR que necesita el slice

| ADR | Qué decide para este slice | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| ADR-016 | Forma, identidad, estados, versiones, pausas, vínculo, cadena, seguridad, auditoría, exportación, borrado y bloqueos | Aceptado (29.11) | No (salvo C1–C3, arriba) |
| ADR-017 | Formas del importe, presentación y total | Aceptado (29.12) | No |
| ADR-018 | Aportes programados, `goal_status_events`, ancla y pausa derivada | Aceptado (29.13) | No |
| ADR-013 | Tablas controladas, escrituras por `juntia_private`, lecturas `security_invoker` | Aceptado | No |
| ADR-001 · ADR-007 · ADR-010 | Cadena de Mover a Pareja; anulación económica; anulación de aportes con fondos disponibles (C-3) | Aceptados; no cambian | No |
| ADR-011 | Capas de prueba y tope de E2E | Aceptado | No |
| **Nuevo para los Atajos** | Entidad propia, contexto, tope, exportación y borrado (28.6; FR-073 a FR-075) | **D5**: ADR corto antes del código del PR C, o el data-model basta | No bloquea A1, A2 ni B |

### Erratas que afectan al slice

| Errata | Qué afecta | Estado | ¿Bloquea el plan? |
| --- | --- | --- | --- |
| 07·2f dice «3» por confirmar; el número exacto es **4** (design-comps.md) | El aviso de C-8 | La implementación cuenta 4; el comp no se corrige (29.14). Caso fijo en [contracts/dataset.md](contracts/dataset.md), D-3 | No |
| Los comps escriben «cuota 7 de 24» | El indicador de posición | Rige «7 de 24» en todos los compromisos (C-5) | No |

### Conflictos entre documentos superiores

| Conflicto | Documentos | Qué dice la jerarquía (`AGENTS.md` §2) | PR de reconciliación | ¿Bloquea el plan? |
| --- | --- | --- | --- | --- |
| P7 (a): una omisión deshecha conserva fecha y versión aunque una edición posterior cambie las previstas; Q6, FR-004 y la decisión 29.3 dicen que una edición cambia **todas** las previstas | ADR-016 §4 y §6.4 («Consecuencias»); spec FR-004; maestro 29.3 | Manda el ADR aceptado con P7 (a), que ya obliga a reconciliar | El ADR lo deja a la spec y al maestro. **Propuesta:** el PR de cierre documental, con una línea en FR-004 y una nota en 29.3. Si el gestor prefiere hacerlo antes de A1, es un PR documental aparte | No |
| ADR-016 escribe las `[V]` C1–C3 «antes de cerrar el Plan» y el encargo de este PR prohíbe tocar `juntia-dev` | ADR-016 «Verificación pendiente»; encargo del gestor | Manda el ADR | **D2** | **Sí**, hasta D2 |
| El borrado administrativo de cuentas de la 005 no conoce las tablas nuevas ni `goal_status_events` | spec 005; ADR-016 §13; ADR-018 «Consecuencias» | Los ADR ya prevén el cambio; es su consecuencia aceptada | **PR A1** (research R14) | No |
| Ninguna vista existente gana columnas (ADR-016 §11.1), pero Actividad debe enseñar el enlace a la instancia (FR-019) | ADR-016; spec | El ADR ya lo resuelve: vista aparte `occurrence_links` que la capa de servidor une | PR A1 (lectura) y A2 (pantalla) | No |

**Resultado del gate**:

- **Diseño preparado:** **PASA** en lo que no depende de C1–C3. Si C1 obligara a
  suspender un trigger nuevo, o C2 no se comportara como dice ADR-016 §7.3, el
  diseño de research R6 y R14 cambia y el plan vuelve al ADR (nota de
  compatibilidad de §12), como el propio ADR manda.
- **Autorización efectiva para mergear este PR:** **todavía no.** Faltan:
  1. el GO de la revisión adversarial;
  2. la decisión D2 (y, si es (a), la salida de C1–C3 pegada en este PR);
  3. las decisiones D1, D3, D4 y D5, o que los fundadores digan cuáles pueden
     esperar a Tasks. D3, D4 y D5 no cambian A1 salvo la migración de D4.

## Orden de ejecución y reparto

| Paso | Qué | Quién | Condición |
| --- | --- | --- | --- |
| 0 | Merge de este PR de Plan | fundadores | GO de la revisión adversarial y D1–D5 decididas |
| 1 | PR de Tasks (`tasks.md`), invocado por una persona con `/speckit-tasks` | gestor y agente | merge del paso 0 (ADR-012 §3.1) |
| 2 | **PR A1**, en borrador, iterando contra `juntia-dev`. Si D2 es (b), su primera tarea bloqueante es C1–C3, con parada si falla | agente | merge de Tasks |
| 3 | **PR A2**, en borrador, apilado sobre A1 | agente | A1 con GO |
| 4 | **PR B**, en borrador, apilado sobre A2 | agente | A2 con GO |
| 5 | **PR C**, en borrador, sobre A1 (no depende de A2 ni de B) | agente | A1 con GO; ADR de los Atajos aceptado si D5 es (a) |
| 6 | Gate de CI de cada PR, uno por uno, al marcarlo como listo | gestor | GO de cada uno |
| 7 | **Migraciones primero, después el merge** (research R15), en orden A1 → A2 → B → C | gestor, con el «sí» de Alejandro antes de cada paso de escritura | A1.1: aplicar las tres migraciones de A1 en producción y verificarlas; A1.2: merge de A1. A2: merge sin migraciones. B: su migración (si D4 es (a)) y después el merge. C: su migración y después el merge. Antes de cada merge con migración se pega la salida de `supabase migration list` de producción. **Guardia operativa:** el borrado administrativo de cuentas queda suspendido desde A1.1 hasta que A1 está mergeado, su ensayo de borrado en verde y `closure.sql` ejecutado en producción sin paradas; lo mismo en B y C con sus tablas |
| 8 | Verificaciones humanas y PR de cierre documental | fundadores y gestor | A1, A2 y B en producción (C puede cerrar después) |

**Qué toca cada PR:**

| PR | Archivos principales | Dice que está listo cuando |
| --- | --- | --- |
| A1 | `supabase/migrations/<ts>_recurring_tables.sql`, `<ts>_goal_status_events.sql`, `<ts>_recurring_functions.sql`; `supabase/tests/15*.test.sql`; `src/domain/recurrences/`; `src/lib/db/recurrences.ts`; `src/lib/db/export.ts`; `src/lib/db/errors.ts`; `tests/fixtures/recurrences/`; `tests/integration/recurrences*.test.ts`, `export.test.ts`, `planning-export.test.ts`, `account-deletion.test.ts`, `goal-races.test.ts`; `scripts/account-deletion/` (`scope.sql`, `delete-account.sql`, `closure.sql`, `run.mjs`) y `specs/005-gate-mvp-1/contracts/account-deletion.md`; `src/lib/copy/es.ts` (solo errores); `docs/GLOSSARY.md` (identificadores) | ADR-016 P1–P6, P8–P10, ADR-017 `[V]` 1, 2, 4, 5, 6, ADR-018 `[V]` 1–8 con su salida en el PR; C1–C3 con su salida si D2 es (b) |
| A2 | `src/app/(app)/plan/recurrentes/` (salvo `por-confirmar`); `src/features/recurrences/`; `src/features/activity/` (enlace de FR-019); `src/features/plan/` (tarjeta de entrada, solo el enlace); `src/lib/copy/es.ts`; `tests/a11y/route-registry.ts` | capturas a 390 y 1440 px, claro y oscuro, de 07·1–07·5 y 07·8–07·13; las `[V]` de los comps que les tocan |
| B | `src/app/(app)/plan/recurrentes/` (calendario, `por-confirmar`); `src/features/recurrences/calendar/`; `src/features/home/` (módulo); migración de D4 (a); `tests/e2e/recurrences.e2e.ts` si D3 es (a); `tests/a11y/route-registry.ts`; registro del arnés de CLS | capturas de 07·6 (b2), 07·7 y 07·15; ADR-017 `[V]` 3 y 7; ADR-016 P7 y ADR-017 `[V]` 8 medidos |
| C | `supabase/migrations/<ts>_capture_presets.sql`; `supabase/tests/16_capture_presets.test.sql`; `src/domain/presets/`; `src/lib/db/presets.ts`; `src/features/expenses/` (fila de Atajos); `src/lib/db/export.ts`; `scripts/account-deletion/`; `tests/integration/presets.test.ts` | capturas de 07·14; RLS con tres cuentas; tope; exportación y borrado |

**Requisitos que las Tasks del PR A1 deben incorporar** (research R2, R6, R14):

1. **Si D2 es (b), la primera tarea bloqueante** es la sonda de C1–C3 en
   `juntia-dev`, con parada si falla y vuelta al ADR-016.
2. **Ninguna función de MVP-1 se redefine.** Confirmar llama a las funciones
   privadas existentes; si C2 demuestra que hace falta redefinir alguna, el plan
   vuelve a revisión.
3. **Borrado administrativo:** las seis tablas de A1 en `scope.sql`,
   `delete-account.sql`, `closure.sql`, la consulta independiente de la fase 3 de
   `run.mjs` y el contrato de la 005, con el ensayo de borrado.
4. **Regresión de MVP-1 sin cambios:** `08_money_functions`, `11_shared_money`,
   `13_goals` y `14c_outings_move` pasan sin tocarlos; `goal-races.test.ts` gana los
   órdenes de ADR-018 §4.

**Coste de CI:** [contracts/ci.md](contracts/ci.md). Un gate por PR de código, unos
40 min facturados en total para A1, A2, B y C, más el laboratorio de CLS lanzado a
mano. Las rondas de revisión van en borrador y no se presupuestan.

## Verificaciones humanas

| Verificación | Quién | Cuándo | Evidencia |
| --- | --- | --- | --- |
| `[P]` ya decididas: comprobar que lo implementado es lo aprobado | los dos fundadores | revisión de A2, B y C | aprobación en el PR |
| SC-004 · confirmar en un toque desde el calendario o «Por confirmar», solo con importe fijo (y certeza fija en ingresos) | un fundador | tras B en producción | sí o no por caso, sin cifras |
| SC-005 · distinguir lo previsto de lo real en el calendario y no leer un ingreso previsto como recibido | los dos fundadores | tras B en producción | con un **escenario ficticio** (enmienda 32.5); la prueba con datos propios queda en el nivel B |
| US-12 · el gasto habitual sin atajo no se vuelve más lento | un fundador | tras C en producción | tiempos, sin datos de los gastos |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Una cifra real cambia por lo previsto | Tablas aparte; ninguna función de métricas lee `recurring_*` (`pg_depend` y `prosrc`, ADR-016 P1); SC-001 con instancias en todos los estados |
| Duplicados al confirmar (dos cuentas, reintentos, respuesta perdida) | Bloqueo de la regla, `occurrenceAlreadyResolved`, clave derivada e idempotencia interior (research R6, R7); integración con dos clientes |
| El calendario SQL y el de TypeScript divergen | Una sola tabla de casos en `tests/fixtures/recurrences/calendar-cases.json`, que recorren el dominio y una prueba de integración contra la función SQL (research R4) |
| Fuga de la existencia de una programación privada (recuentos, errores, `max(created_at)`, exportación) | Ninguna vista existente gana columnas; filtros explícitos de contexto; pgTAP con tres cuentas; exportación de Beto byte a byte con y sin la de Ana (ADR-016 P4) |
| Interbloqueo entre confirmar un aporte y lograr o archivar la meta | Orden pareja → meta → regla → instancia en toda operación que depende de la meta (ADR-016 §14 con la nota de ADR-018); integración con espera real |
| El trigger de `goal_status_events` rompe Metas en producción | Migración propia; `13_goals` sin cambios; `[V]` 1 de ADR-018 con pruebas negativas del cursor |
| Un Deshacer de 6 s que deja la instancia en un estado distinto del que ve la persona | El estado es derivado: tras la anulación, D1 la reabre sin escribir nada; si la anulación falla, el toast dice el error y la fila se recarga (research R9) |
| Una fecha inicial antigua genera cientos de «Por confirmar» | Sin límite funcional (C-8); recuento aritmético, lista paginada y aviso previo con el número exacto (research R10) |
| El `db` del gate pasa de ~600 s | Repartir los archivos 15 en un segundo shard sin quitar casos; lo decide la medición del primer gate |
| Código desplegado contra una migración no aplicada | Migraciones aditivas, aplicadas y verificadas antes del merge que las usa (research R15) |

## Project Structure

### Documentation (this feature)

```text
specs/007-recurrentes-calendario/
├── spec.md              # No cambia en este PR
├── design-prompt.md     # No cambia
├── design-comps.md      # Comps aprobados, 29.14 (no cambia)
├── comps/               # No cambia
├── checklists/          # No cambia
├── plan.md              # Este archivo
├── research.md          # R1–R19: decisiones del plan con alternativas
├── data-model.md        # Identificadores, tablas, triggers, auditoría, funciones y cifras derivadas
├── quickstart.md        # Cómo se valida cada PR
├── contracts/
│   ├── db-api.md        # Funciones y lecturas de base de datos
│   ├── ui.md            # Rutas, componentes, copy y estados
│   ├── dataset.md       # Dataset fijo y tabla de casos
│   └── ci.md            # Pruebas por PR y capa, y su coste en CI
└── tasks.md             # Fase Tasks (/speckit-tasks), en otro PR
```

### Source Code (repository root)

```text
supabase/
├── migrations/
│   ├── <ts>_recurring_tables.sql        # A1
│   ├── <ts>_goal_status_events.sql      # A1
│   ├── <ts>_recurring_functions.sql     # A1
│   ├── <ts>_home_dismissals.sql         # B, solo si D4 es (a)
│   └── <ts>_capture_presets.sql         # C
└── tests/
    ├── 15_recurring.test.sql            # A1: escrituras, estados, idempotencia, auditoría
    ├── 15a_recurring_tables.test.sql    # A1: columnas, check, triggers, permisos, C1
    ├── 15b_recurring_privacy.test.sql   # A1: tres cuentas, existencia, total, F101-2
    ├── 15c_recurring_chain.test.sql     # A1: cadena de ADR-001, P6, compatibilidad
    ├── 15d_goal_status_events.test.sql  # A1: ADR-018 [V] 1, 4, 7
    ├── 15e_recurring_total.test.sql     # A1: ADR-017 [V] 1, 2, 5
    └── 16_capture_presets.test.sql      # C

src/
├── domain/recurrences/                  # A1: calendario, estado, versiones, compatibilidad, sugerencias, total
├── domain/presets/                      # C
├── lib/db/recurrences.ts                # A1
├── lib/db/presets.ts                    # C
├── lib/db/export.ts                     # A1 y C
├── features/recurrences/                # A2 y B
├── features/activity/                   # A2: enlace a la instancia
├── features/home/                       # B: módulo «Por confirmar»
├── features/expenses/                   # C: fila de Atajos
└── app/(app)/plan/recurrentes/          # A2 y B

tests/
├── fixtures/recurrences/                # A1: calendar-cases.json y dataset de contracts/dataset.md
├── integration/recurrences.test.ts      # A1
├── integration/recurrences-races.test.ts# A1
├── integration/recurrences-calendar-twin.test.ts # A1
├── integration/presets.test.ts          # C
├── e2e/recurrences.e2e.ts               # B, solo si D3 es (a)
├── a11y/recurrences.a11y.ts             # A2 y B: rutas nuevas, claro y oscuro
└── a11y/route-registry.ts               # A2 y B: área «recurrentes»
```

**Structure Decision**: el monolito modular que ya existe. El código se llama
`recurrences` (dominio y funciones) y `recurring_*` (tablas, como fijó ADR-016),
para no chocar con `src/features/plan`. Sin paquetes, capas ni dependencias nuevas
(`AGENTS.md` 19).

## Complexity Tracking

| Añadido | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| Calendario en dos implementaciones (SQL `immutable` y TypeScript) | El servidor valida cada escritura y las vistas previas no pueden esperar al servidor (ADR-016 §2) | Solo SQL (vistas previas con ida y vuelta en cada tecla); solo TS (el servidor no podría validar) |
| Tabla `goal_status_events` con trigger sobre `savings_goals` | ADR-018 §3.1: la pausa derivada necesita la historia de estados sin que Metas lea recurrencias | Que Metas escriba la pausa (rompe ADR-016 §11.2) |
| Lecturas que calculan en cada consulta | ADR-016 §2: materializar exigiría un proceso diario o escribir al leer | Materializar un horizonte (descartado por el ADR) |
| Tabla de descartes de Inicio (si D4 es (a)) | C-4: descarte individual sin revelar programaciones ajenas, igual en todos los dispositivos | `localStorage` (D4 (b)): por dispositivo, y en un dispositivo compartido deja huella del ritmo de lo privado |

## Para los fundadores

Cinco decisiones que no responden la spec, Q1–Q19, los comps ni los tres ADR. Cada
una tiene contexto, opciones y una recomendación. Las demás elecciones del plan
son locales y reversibles, y están en [research.md](research.md) para que el revisor
las objete.

### D1 · Reparto técnico: cuatro PR de código en lugar de tres · `[NECESITA DECISIÓN]`

- **Contexto.** Q1 fijó tres PR (A núcleo, B calendario y avisos, C presets) y dejó
  al Plan «la distribución técnica». El núcleo incluye cinco tablas, la historia de
  estados de la meta, trece funciones de escritura, once lecturas, el dominio
  gemelo, la exportación, el borrado de cuenta y doce pantallas. Un solo PR así
  sería difícil de revisar con la profundidad que pide su riesgo (dinero,
  privacidad y concurrencia). La 006 partió su núcleo en base y pantallas.
- **Opciones.**
  - **(a)** A1 (base, seguridad y dominio, sin pantallas) y A2 (pantallas del
    núcleo), más B y C: cuatro PR de código y uno de cierre. Los tres bloques
    funcionales de Q1 no cambian.
  - **(b)** Los tres PR de Q1 tal cual, con A único.
- **Recomendación: (a).** Revisiones más cortas, las migraciones aisladas en A1
  (que se aplican primero en producción) y las pantallas revisadas viendo los
  comps. Coste: un gate de CI más (unos 10 min facturados).

### D2 · Las verificaciones de construcción C1–C3 de ADR-016 · `[NECESITA DECISIÓN]`

- **Contexto.** ADR-016 dice que C1 (borrado y triggers), C2 (llamada anidada) y C3
  (lecturas sin `usage`) «se ensayan en `juntia-dev` antes de cerrar el Plan», y
  que si alguna falla el Plan vuelve al ADR. Este PR, por encargo, no toca
  `juntia-dev`. En la 006, con la sonda de ADR-015 V1, los fundadores eligieron
  pasarla a la primera tarea bloqueante del PR A (30 de noviembre de 2026).
- **Opciones.**
  - **(a)** El gestor (o un agente con su encargo) ejecuta en `juntia-dev`, antes
    del merge de este PR, las sondas de research R2, R3 y R6, y pega su salida aquí.
    Cumple el texto del ADR.
  - **(b)** Pasan a la **primera tarea bloqueante del PR A1**, con parada si
    alguna falla y vuelta al ADR-016 (nota de compatibilidad de §12) antes de
    seguir. Se aparta del texto del ADR, como en la 006.
- **Recomendación: (b).** Es el precedente aprobado y la prueba definitiva necesita
  las tablas, los triggers y los roles reales, que solo existen al escribir la
  migración de A1. Si falla, solo se pierde el trabajo de esa primera tarea. Con
  (b), la nota del ADR-016 que recoge el cambio de momento va en el PR documental
  que registre esta decisión.

### D3 · El sexto hueco de specs E2E · `[NECESITA DECISIÓN]`

- **Contexto.** El tope de P0 es 4 a 6 specs, y hay 5 (`access-account`,
  `annotate`, `couple-settle`, `goals`, `budgets`). FR-093 y Q19 dicen: «si hay
  hueco, una para confirmar una instancia de punta a punta», sin aumentar el tope.
  Usarlo **llena el tope**. La decisión 28.13 mantiene el tope también para el
  Presupuesto integral, que entonces no podría añadir ninguna spec propia: tendría
  que ampliar alguna existente.
- **Opciones.**
  - **(a)** Spec nueva `tests/e2e/recurrences.e2e.ts` en el PR B: crear una
    recurrencia mensual de gasto fijo con fecha inicial pasada, confirmarla en un
    toque desde «Por confirmar», ver el gasto en Actividad y deshacer (C-3). Tope:
    6 de 6.
  - **(b)** Un paso en una spec existente (`budgets.e2e.ts`: confirmar la instancia
    y ver el gasto en el presupuesto), y el hueco queda libre.
- **Recomendación: (a).** Es lo que Q19 y FR-093 piden literalmente, y confirmar es
  el flujo central de esta spec; el Presupuesto integral puede ampliar
  `budgets.e2e.ts`, que es su área natural. Coste estimado: +40–60 s en `e2e`
  (contracts/ci.md). Si los fundadores prefieren guardar el hueco, (b) cubre el
  flujo con menos aislamiento.

### D4 · Dónde se guarda el descarte del módulo de Inicio (C-4) · `[NECESITA DECISIÓN]`

- **Contexto.** C-4: «descarte individual hasta que otra instancia autorizada del
  contexto correspondiente pase a Por confirmar. No puede revelar indirectamente
  programaciones privadas de la otra persona.» Los comps dicen que el Plan decide
  dónde se guarda. Cualquier opción guarda una **marca** opaca (research R11), no
  la lista de instancias.
- **Opciones.**
  - **(a)** Tabla privada `juntia_data.home_dismissals` (persona, contexto, marca,
    fecha), con RLS de solo su dueña, escrita por una función; entra en el borrado
    de cuenta y no en la exportación financiera. Una migración en el PR B.
  - **(b)** `localStorage` del navegador, con clave por persona y contexto. Sin
    migración, pero por dispositivo: lo descartado en el iPhone reaparece en el
    escritorio, y en un dispositivo compartido la marca de una persona queda
    legible para la otra.
- **Recomendación: (a).** Es la única que cumple «individual» en todos los
  dispositivos sin dejar huella legible para la otra persona. El coste es una tabla
  pequeña y dos líneas del borrado de cuenta.

### D5 · ¿ADR propio para los Atajos antes del PR C? · `[NECESITA DECISIÓN]`

- **Contexto.** 28.6 deja al Plan decidir si los presets comparten entidad con las
  recurrencias, y FR-075, su tope. El plan propone **una entidad propia**,
  `capture_presets`, privada XOR compartida, con tope de 10 privados por persona y
  10 compartidos por pareja (research R13). Es una tabla controlada nueva que entra
  en la exportación y el borrado. `CLAUDE.md` §9 pide un ADR antes de implementar
  una decisión nueva, significativa o difícil de revertir.
- **Opciones.**
  - **(a)** Un ADR corto (el número que toque) antes del código del PR C, que
    recoja la entidad, el contexto, el tope, la exportación y el borrado. No bloquea
    A1, A2 ni B.
  - **(b)** Sin ADR: el data-model de este plan basta, porque repite patrones ya
    aceptados (ADR-013, ADR-015 y ADR-016 §11).
- **Recomendación: (a).** La tabla es independiente y barata de documentar, y el
  ADR evita reabrir la frontera atajo–recurrencia (28.6) en la revisión del PR C.
  Los valores del tope son una propuesta del plan y los fundadores pueden
  cambiarlos al decidir D5.
