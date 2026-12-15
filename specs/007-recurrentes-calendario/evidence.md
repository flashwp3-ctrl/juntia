# Evidencia · 007 Recurrentes y calendario (T121)

**PR de cierre documental, 9 de diciembre de 2026.** Es la tarea T121 (`tasks.md`, Phase 22). Recoge:

- los PR y las migraciones de la 007 en producción;
- C1–C3 y las `[V]` de ADR-016, ADR-017, ADR-018 y ADR-019;
- las `[V]` de los comps;
- los resultados de T093 y T117–T120;
- la tabla de aceptación, SC-001 a SC-008, y la adenda de C;
- lo que sigue abierto, con su responsable y si bloquea algo;
- las desviaciones y excepciones registradas;
- la declaración de aceptación de los fundadores;
- la trazabilidad final del Anexo B (sección 10).

**La aceptación es de los fundadores:** la declararon el 9 de diciembre de 2026, con salvedades y una excepción expresa, efectiva con el GO documental definitivo de GPT sobre `2047378` (sección 9). Registrar un fallo no equivale a superarlo (F127-9), y una tarea que no se hizo no se da por pasada: cada fila dice qué pasó y con qué salvedad.

**Fuentes de la evidencia**, como en la 006. Cada fila dice de cuál sale:

- **(CI)** salida de la CI sobre un commit;
- **(local)** prueba o medición contra `juntia-dev`, con datos de prueba. Es iteración o laboratorio, no gate (ADR-011 §9.8);
- **(prod)** comprobación o escritura en producción, con el «sí» de un fundador (R15; decisión 32.4);
- **(fundadores)** prueba o aprobación humana, con su respuesta literal.

El detalle de cada tarea está en `tasks.md` y en la descripción de su PR. Este archivo cita y no copia: si los dos difieren, manda `tasks.md` para la tarea y el maestro (decisión 29) para lo decidido.

## 1. Los PR de la 007

Todos fusionados por flashwp3-ctrl, cada uno con el GO de la revisión adversarial y el gate completo en verde (CI), salvo donde la fila dice «—». Desde el 5 de diciembre rige P1–P8: el gestor marca listo el candidato final antes de la revisión de GPT.

**Criterio de fechas y horas:** las fechas del texto van en hora de Colombia (UTC−5); las horas, en UTC con Z. La columna del merge da la hora UTC del commit de merge. Entre las 00:00Z y las 05:00Z, la fecha UTC es la del día siguiente a la de Colombia: por eso A1, #161 y #162 llevan además su fecha en Colombia.

| PR | Qué | HEAD aprobado | Gate completo | Merge (UTC) |
| --- | --- | --- | --- | --- |
| A1, #143 | Base de datos, seguridad y dominio | `45be595` (ronda 9) | [run 47453784994](https://github.com/flashwp3-ctrl/juntia/actions/runs/47453784994) | `5e9fd44`, 2026-12-05 00:46:16Z (4 dic en Colombia), **antes** de A1.1 (desviación ratificada, 29.17) |
| A2a, #147 | Reglas | `25ddf65` | [run 47546522616](https://github.com/flashwp3-ctrl/juntia/actions/runs/47546522616) | `81e211d`, 2026-12-05 20:07:16Z |
| #149 | `split_percents` nulo | `c7e4d9d` | — | `f8a2e21`, 2026-12-05 15:23:58Z |
| A2b, #155 | Instancias | `becc60f` | [run 47692845951](https://github.com/flashwp3-ctrl/juntia/actions/runs/47692845951) | `87a8088`, 2026-12-06 20:24:21Z |
| #158 | Corrección del reparto (F157-1, F158-1) | `a1154cf` | [run 47725595197](https://github.com/flashwp3-ctrl/juntia/actions/runs/47725595197) | `9f7b175`, 2026-12-07 16:19:57Z |
| A2c, #157 | Ciclo de vida | `2387b05` | [run 47895647359](https://github.com/flashwp3-ctrl/juntia/actions/runs/47895647359) | `cf23dcb`, 2026-12-08 14:19:32Z |
| B1, #160 | Avisos | `c7c943e` | [run 48112454321](https://github.com/flashwp3-ctrl/juntia/actions/runs/48112454321) | `4d2a7ba`, 2026-12-08 17:26:04Z |
| B2, #161 | Calendario | `5d2f078` | [run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556) | `413f3fa`, 2026-12-09 01:07:57Z (8 dic en Colombia) |
| #162 | Cierre documental de B | `d144e99` | — (solo documentos) | `0777cb6`, 2026-12-09 02:40:35Z (8 dic en Colombia) |
| #163 | Diagnóstico de T093 | `9520181` | [run 48230054645](https://github.com/flashwp3-ctrl/juntia/actions/runs/48230054645) | `e254f42`, 2026-12-09 05:03:37Z |
| #164 | Solución de T093 (O1) | `b2f8325` | [run 48326829815](https://github.com/flashwp3-ctrl/juntia/actions/runs/48326829815) | `b3018fa`, 2026-12-09 15:14:54Z |
| #166 | ADR-019 y cierre documental de T093 | GO documental sobre `c0c6855`; HEAD final `3eea191` (registro de la aceptación del ADR, autorizado por el GO definitivo) | — (solo documentos) | `4826dd7`, 2026-12-09 16:27:57Z |
| C, #167 | Atajos de captura | GO sobre `0abb6c1`; HEAD final `fec6adb` | [run 48412583998](https://github.com/flashwp3-ctrl/juntia/actions/runs/48412583998), sobre `fec6adb` | `0a5ff14`, 2026-12-09 21:57:03Z |

**#165 no es de la 007:** es el lote de UX de la 006 (`specs/006-planes/evidence.md`, sección 6), fusionado en `cdedd56` el 9 dic. Se nombra solo porque está entre #164 y #166 en `main`.

**El merge de C (T116).** `0a5ff14` tiene por padres `4826dd7` (`main`) y `fec6adb` (el HEAD final), y su árbol es idéntico al de `fec6adb`. El despliegue de Vercel en producción quedó en success.

**La excepción de gate de C y su cronología.** Alejandro autorizó antes una excepción de gate (T114; literal: «Sí, autorizo la excepción (Recomendado)»): el gate completo en verde sobre `a40914b` ([run 48393749864](https://github.com/flashwp3-ctrl/juntia/actions/runs/48393749864)) valía para el HEAD de #167 mientras la diferencia con `a40914b` fuera solo `.md`. Valía solo para #167 y no es precedente. La cronología, comprobada con git y con la API de GitHub:

| Hora | Qué |
| --- | --- |
| 21:39:27Z–21:39:39Z | La migración `capture_presets` se aplica en producción, con el checkout en `0abb6c1`, el HEAD del GO de GPT (T115) |
| 21:43:56Z | Commit de `fec6adb`: solo `tasks.md` sobre `0abb6c1` (T099, T112, T114 y T115 marcadas) |
| 21:44:47Z–21:51:18Z | El gate completo sobre `fec6adb`, [run 48412583998](https://github.com/flashwp3-ctrl/juntia/actions/runs/48412583998), en success: `gate-completo`, con `app`, `db-sql`, `db-integration`, `restore-drill`, `e2e` y `a11y-session` (CI) |
| 21:57:03Z | Merge `0a5ff14` (T116) |

- **Para T115, la excepción sí se usó.** La migración se aplicó desde `0abb6c1`, que no tenía gate propio, con el gate en verde de `a40914b` y la equivalencia documental autorizada: de `a40914b` a `0abb6c1` solo cambian `.md`.
- **Para T116 ya no hizo falta.** El merge fue después del gate completo sobre `fec6adb`, el HEAD que se fusionó.
- **No es una desviación nueva** ni pide otra ratificación: es el uso de una excepción autorizada antes, solo para #167 y sin precedente.
- **R15 y la excepción de gate son cosas distintas.** R15 se cumplió íntegro: la comprobación de datos reales, el «sí» de un fundador antes de cada escritura y la migración antes del merge (sección 2). La excepción solo decide qué gate acredita el HEAD desde el que se aplicó la migración.

## 2. Migraciones en producción

Todas se aplicaron con el «sí» de un fundador antes de cada escritura (prod). La evidencia de cada una está en el comentario o la tarea que se cita.

| Migración | PR | Cuándo, respecto del merge | Etiqueta | Evidencia |
| --- | --- | --- | --- | --- |
| `20261203120000_recurring_tables`, `20261203120100_goal_status_events` y `20261203120200_recurring_functions` | A1, #143 | **Después** del merge (desviación ratificada como excepción histórica de A1, 29.17) | `db-prod-2026-12-05` → `f8a2e21` (anotada; cubre A1 y #149) | T049; comentarios de #143 |
| `20261205120000_recurring_split_percents_null` | #149 | **Sin evidencia registrada del orden** (29.18). Consta presente en producción en el inventario de T098 | `db-prod-2026-12-05` | «Cierre de A2» y «Cierre de B» |
| `20261208120000_home_dismissals` | B1, #160 | **Antes** del merge (R15) | `db-prod-2026-12-08` → `c7c943e` | T098; comentario T098 de #160 |
| `20261209120000_recurring_between_eff2` | #164 | **Antes** del merge, con R15 reducido y ratificado solo para #164 (29.20) | `db-prod-2026-12-09` → `b2f8325` | T093; `t093-diagnostico.md` §7.10 |
| `20261210120000_capture_presets` | C, #167 | **Antes** del merge: de 21:39:27Z a 21:39:39Z, con R15 completo. Desde `0abb6c1`, acreditado por la excepción de gate de T114 (sección 1) | `db-prod-2026-12-09-atajos` → `0abb6c1` | T115 |

En las aplicaciones con registro (todas menos #149), la comprobación de datos reales dio «no hay copia, lo esperado» (decisión 32.4), con las limitaciones declaradas de A1 (29.17) y de #164 (29.20). La de C fue completa: el recuento de todas las tablas de `juntia_data` y la confirmación del fundador («Confirmo: solo pruebas»).

## 3. C1–C3 y las `[V]` de los ADR

**Evidencia definitiva:** el gate completo de A1 sobre `45be595`, [run 47453784994](https://github.com/flashwp3-ctrl/juntia/actions/runs/47453784994) **(CI)** (T048), salvo donde la fila dice otra cosa. La salida de cada `[V]` está en la descripción de #143 (T047).

### C1–C3 (ADR-016)

| Sonda | Salida local | Evidencia definitiva |
| --- | --- | --- |
| C1 · borrado y triggers | T001, PASS (local) sobre `a3daeab`, 3 dic 2026; tabla en la descripción de #143 | T005 y T020 en el gate de A1 (CI) |
| C2 · llamada anidada | T002, PASS (local) | T015 en el gate de A1 (CI) |
| C3 · lecturas sin `usage` | T003, PASS (local) | T007 y T010 en el gate de A1 (CI) |

### ADR-016 P1–P10

| `[V]` | Tareas | Estado |
| --- | --- | --- |
| P1 · dependencia en una sola dirección | T013, T014 | Pasa en el gate de A1 (CI) |
| P2 · calendario gemelo | T017, T022 | Pasa en el gate de A1 (CI) |
| P3 · ediciones sin duplicados | T014 | Pasa en el gate de A1 (CI) |
| P4 · equivalencia de F101-2 | T014, T019 | Pasa en el gate de A1 (CI). T019 tiene un fallo intermitente sin diagnosticar (sección 7) |
| P5 · anulación económica y sustitución técnica | T011, T014 | Pasa en el gate de A1 (CI) |
| P6 · precondición con lista | T008 | Pasa en el gate de A1 (CI) |
| P7 · rendimiento | T093 | **Laboratorio, no p75.** Medición con D-8 en `juntia-dev` (local) y solución O1 en producción (29.20). Ver sección 5 |
| P8 · omisión y deshacer | T009, T022 | Pasa en el gate de A1 (CI) |
| P9 · concurrencia | T016 | Pasa en el gate de A1 (CI) |
| P10 · compatibilidad por SQL directo | T011 | Pasa en el gate de A1 (CI) |

### ADR-017 `[V]` 1–8

| `[V]` | Tareas | Estado |
| --- | --- | --- |
| 1, 2, 5, 6 | T010, T013 | Pasan en el gate de A1 (CI) |
| 3, 7 · el total b2 y su copy | T086 | Pasan en el gate de B2, [run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556) (CI) |
| 4 | T022 | Pasa en el gate de A1 (CI) |
| 8 · rendimiento del total | T093 | **Laboratorio, no p75** (sección 5) |

### ADR-018 `[V]` 1–8

| `[V]` | Tareas | Estado |
| --- | --- | --- |
| 1, 2 | T012 | Pasan en el gate de A1 (CI) |
| 3 | T014 | Pasa en el gate de A1 (CI) |
| 4 · medianoche | T012, T043, T046 | Pasa en el gate de A1 (CI) **y** en el ensayo real de medianoche de T046 (local), con su salida en #143 |
| 5 | T016, T018 | Pasa en el gate de A1 (CI) |
| 6, 8 | T009 | Pasan en el gate de A1 (CI) |
| 7 | T005 | Pasa en el gate de A1 (CI) |

### ADR-019 `[V]` 1–5 (Atajos)

| `[V]` | Tareas | Estado |
| --- | --- | --- |
| 1 · RLS, privado XOR pareja, tope, inventario | T102 | Pasa en el gate de C, run 48412583998 sobre `fec6adb` (CI) |
| 2 · carrera, reintento, crear desde un movimiento, exportación, borrado y restauración | T103, T109 | Pasa en el gate de C (CI). **Mejora no bloqueante:** el ensayo de restauración no tiene un caso para la auditoría de un atajo borrado (sección 7) |
| 3 · SC-001 con y sin atajos, equivalencia con lo manual, sin fugas | T103 | Pasa en el gate de C (CI) |
| 4 · rellena sin guardar; sin atajos no hay fila | T104, T105 | Pasa en el gate de C (CI) |
| 5 · pantallas aprobadas y el tiempo del gasto habitual | T113, T120 | **Mitad.** Las pantallas, aprobadas (T113, fundadores: «apruebo las pantallas» y «La apruebo»). El tiempo del gasto habitual sin atajo es T120: **no se ha hecho** |

## 4. Las `[V]` de los comps

[design-comps.md](design-comps.md), «Verificaciones `[V]` abiertas». La aprobación visual del 26 de noviembre no las cerraba (29.14).

| `[V]` | Evidencia | Estado |
| --- | --- | --- |
| Revisión en oscuro de 07·1, 07·3, 07·4, 07·6, 07·7, 07·10, 07·12, 07·13, 07·14 y 07·15 | Las capturas en claro y oscuro de T080 (A2a, A2b, A2c), T096 (B1, B2) y T113 (C), aprobadas por Alejandro (fundadores) | Hecha, con datos ficticios |
| Contraste AA y lo previsto distinguible sin color | El axe en los dos temas de T077 y T092, en los gates de A2 y B (CI) | El axe pasa. **El contraste del contorno punteado y la lectura sin color no tienen una medición propia registrada**; la lectura humana es SC-005 (T119) |
| Sin palabras prohibidas (GLOSSARY §9, BRAND §4, DEC-R17, DEC-G04) ni «pagada» | ADR-017 `[V]` 7 (T086, gate de B2) y los textos de copy de A2 | Pasa en lo que cubren las pruebas (CI) |
| Tomás, idéntico con y sin las programaciones privadas de Sara, en Yo y Nosotros | T010 (gate de A1), T082 (gate de B1) y F161-3 (gate de B2): HTML, RSC y texto pintado (CI) | Pasa |
| Las cifras de Q15 (b), variante b2, en los tres momentos de P6 | `expense-total-card.test.tsx`, `15c_recurring_chain` y `15e_recurring_total` (gate de B2, CI) | Pasa, con el dataset ficticio |
| La variante (a) de Q15, completa por sí sola | T095 de B2 (local; descripción de #161) y las capturas de T096 | Hecha, según esa descripción |
| Sin toque único con sugerencia pendiente, sin prometer que una omisión siempre se deshace, sin «No se guardó» ante un resultado desconocido | T009 y T015 (servidor, gate de A1) y las pruebas de componentes de A2 (gates de A2) | Pasa (CI) |
| SC-008 completo | Sección 6 | **Parcial:** falta el tramo de T117 |
| Texto al 200 % y nombres de 60 caracteres a 390 | T077 y T092 (axe al 200 %, gates de A2 y B, CI) | Pasa en lo que cubre el axe al 200 % |
| **Desviación visual aceptada** | El módulo de Inicio a 1440 px va debajo del héroe y no a su derecha, como en el comp 07·7g | Aceptada por Alejandro en T096 de B1 (literal: «Lo acepto»), 29.19 |

## 5. T093 y T117–T120

| Tarea | Qué | Estado |
| --- | --- | --- |
| **T093** · rendimiento | Calendario, «Por confirmar», Inicio y el total con D-8 | **Cerrada el 9 dic 2026** (29.20). Diagnóstico en #163; O1 en #164, aplicada en producción y verificada. Con D-8 en `juntia-dev` (local): el módulo de Inicio en Yo, de 5 975 a 146 ms; el descarte, de 12 767 a 492 ms; la app, entre 0,75 y 2,3 s por pantalla, con CLS = 0 redondeado. **Es laboratorio, no p75**, y no cierra T117. Literal de Alejandro: «Sí, cerrarla así (Recomendado)». Detalle en [t093-diagnostico.md](t093-diagnostico.md) |
| **T117** · tramos de CLS del laboratorio | `release` con `release_legs` solo para `cls-recurrentes-por-confirmar` y `cls-recurrentes-calendario`, una vez, después de B.2 | **No se ha lanzado.** Los dos tramos están definidos (T092). Un tramo no medido no equivale a pasado |
| **T118** · SC-004, la parte humana | El toque único en un teléfono real y la mediana < 10 s del gasto habitual (US-12) | **No se ha hecho** |
| **T119** · SC-005 | Los dos fundadores distinguen lo previsto de lo real, con un escenario ficticio (32.5) | **No se ha hecho** |
| **T120** · US-12 con C | El gasto habitual sin atajo no se vuelve más lento, con C en producción | **No se ha hecho.** C está en producción desde el 9 dic 2026 |

## 6. Tabla de aceptación

### Núcleo (A1, A2 y B)

Por T121, el núcleo se acepta solo si se cumplen SC-001 a SC-008 en lo que le toca, con SC-004, SC-005 y SC-008 explícitos, o con una excepción autorizada expresamente por los fundadores.

| Criterio | Tareas | Evidencia | Estado |
| --- | --- | --- | --- |
| SC-001 · cifras idénticas con y sin recurrencias | T014 | Gate de A1 (CI) | **Pasa** |
| SC-002 · cero duplicados en las tres garantías | T014, T015, T016 | Gate de A1 (CI) | **Pasa** |
| SC-003 · cero fugas | T010, T019, T082 | Gates de A1 y B1 (CI); F161-3 en el de B2 | **Pasa.** Salvedad: T019 falló dos veces con `57014` en CI de borrador y pasó en los gates; sin diagnosticar (sección 7) |
| SC-004 · toque único y gasto habitual | T009, T060, T118 | T009 en el gate de A1 y T060 en el de A2b (CI) | **Pasa en lo automático; falta T118**, la prueba humana. Aceptado por la excepción expresa (sección 9) |
| SC-005 · lo previsto frente a lo real, sin ayuda | T119 | — | **No hecho.** Aceptado por la excepción expresa (sección 9) |
| SC-006 · transiciones | T009, T022 | Gate de A1 (CI) | **Pasa** |
| SC-007 · ningún vínculo incompatible | T011, T014 | Gate de A1 (CI) | **Pasa** |
| SC-008 · sin scroll horizontal | T077, T092 | Gates de A2a, A2b, A2c, B1 y B2 (CI), a 360, 390, 430, 1024 y 1440 | **Pasa** |
| SC-008 · CLS = 0 con esqueleto | T077, T092, T117 | Las pruebas de CLS de los gates de A2 y B (CI); T095 de B1 y B2 (local) | **Pasa en los gates; falta el tramo de laboratorio de T117.** Aceptado por la excepción expresa (sección 9) |

### Adenda de C (Atajos)

| Criterio | Tareas | Evidencia | Estado |
| --- | --- | --- | --- |
| SC-001 con y sin atajos | T103 | Gate de C (CI) | **Pasa** |
| SC-003 con atajos | T102, T103 | Gate de C (CI) | **Pasa** |
| US-12 y FR-075 · el gasto habitual sin atajo no se vuelve más lento | T120 | Solo estructural en T112: sin atajos no hay fila y Anotar no consulta al abrir | **No hecho.** Aceptado por la excepción expresa (sección 9) |

### El cierre de los ADR y del quickstart

- **C1–C3, ADR-016, ADR-017 y ADR-018:** pasan en el gate de A1, salvo P7 y ADR-017 `[V]` 8 (laboratorio, T093) y ADR-018 `[V]` 4, que además tiene el ensayo real (T046).
- **ADR-019:** `[V]` 1–4 pasan en el gate de C; la 5, mitad (T120 pendiente).
- **Quickstart §1 a §4:** T045, T079, T095 y T112, hechas con su salida en cada PR. Lo que no se corrió en `juntia-dev` (la E2E completa y `restore-drill.sh` en T112) lo cubrió el gate.
- **P7 (a)** solo se cita: está reconciliada en la spec, FR-004, y en el maestro 29.3 (F141-17).

## 7. Lo que sigue abierto

Nada de esto se da por superado. «Bloquea» dice qué detiene hoy, según los documentos y la aceptación con excepción de la sección 9.

| Pendiente | Qué falta | De quién depende | ¿Bloquea? |
| --- | --- | --- | --- |
| **T050 (A1.2)** · la guardia operativa de A1 | Falta la verificación independiente de la prueba de exportación en producción con la cuenta de un fundador y de `closure.sql` en solo lectura, que el gestor reportó el 5 dic, y falta el levantamiento formal de la guardia (29.17, 29.18). Los cierres de solo lectura del 9 dic (T099 y T116) podrían servir de insumo para `closure.sql`; no se decide aquí | **Un fundador** (la exportación con su cuenta y el «sí» para levantarla) y **el gestor** (`closure.sql` y el registro) | **El borrado administrativo de cuentas sigue suspendido por T050**: las guardias de B y de C están levantadas, la de A1 no. No figura entre las dependencias de la aceptación (T121) |
| **T019** · `SQLSTATE 57014` en la exportación | El diagnóstico del tiempo de sentencia agotado en `planning-export.test.ts` (runs 47722378807 y el gate de #152). La nota de T019 lo ligaba a «antes del cierre de la 007»; **no se ha hecho**. GPT lo declaró no bloqueante, sin subir los timeouts | **Un agente**, en un PR de diagnóstico, coordinado por **el gestor** | No (GPT, #158). Es la salvedad de SC-003 en la aceptación (sección 9) |
| **T117** · tramos de CLS | Lanzar una vez `release` con los dos tramos de Recurrentes | **El gestor** (lanza el run a mano) | **Pendiente expreso** de la excepción de la aceptación (SC-008, sección 9). No bloquea; no está superado |
| **T118** · SC-004, parte humana | El toque único y los tiempos del gasto habitual, en un teléfono real, sin cifras | **Un fundador** | **Pendiente expreso** de la excepción (SC-004). No bloquea; no está superado |
| **T119** · SC-005 | Los dos distinguen lo previsto de lo real, con un escenario ficticio (32.5); la prueba con sus datos queda en el nivel B | **Los dos fundadores** | **Pendiente expreso** de la excepción (SC-005). No bloquea; no está superado |
| **T120** · US-12 con C | Los tiempos del gasto habitual sin atajo, con C en producción | **Un fundador** | **Pendiente expreso** de la excepción (adenda de C). No bloquea; no está superado |
| **El p75 de campo** | T093 y T117 son laboratorio; el p75 con uso real no está medido | **Los fundadores**, con uso real | MVP-2 (24.5): la medición de campo (RUM) pasa a MVP-2. No bloquea la aceptación |
| **Validación del nivel B** | La revalidación de SC-005 con sus propios datos (32.5) y la validación combinada de Inicio: un plan en curso, «Por confirmar» y metas a la vez, a 390 px (posición de «Anotar gasto» frente a la barra y orden de foco; GO de GPT de #165) | **Los fundadores**, con datos reales | Nivel B. No bloquea la aceptación |
| **Restauración de un atajo borrado** | Un caso en `restore-drill.sh` que compruebe que la auditoría de un atajo borrado se restaura tal cual (ADR-019 §10) | **Un agente**, en un PR | No. Mejora no bloqueante de la revisión de GPT de #167. **Resuelto (9 dic 2026)** en un PR posterior: `restore-drill.sh` añade el caso, y lo prueba el job `restore-drill` del gate completo |
| **Backlog de UX · M3** | `rememberOrigin` con la visita de otra meta (revisión de #165) | **Un agente**, si un cambio permite cerrar una meta que no es la montada | No |
| **Backlog de UX · el atrás desde las metas archivadas** | Confirmar el comportamiento y decidir si se iguala a la tarjeta | **Los fundadores** deciden; **un agente** implementa | No |
| **FR-077** | Sin tareas en esta spec: **bloqueada explícitamente por ADR-003**, como en el Anexo B de `tasks.md` | **Los fundadores**, solo si cambian ADR-003 | No bloquea la aceptación; tampoco se da por cumplida |

**T119, sustituida (decisión 48; 15 dic 2026).** Dos agentes «usuario nuevo», a 390 en claro y a 1440 en oscuro, con datos ficticios, acertaron 10 de 10 preguntas y ninguno leyó el total como disponible; pasa con observaciones (M1, B1 y B2, corregidos en el #200). No la hicieron los fundadores: la revalidación con sus propios datos (32.5) sigue en el nivel B, y lo que no se verificó va al feedback del uso real (maestro, 48.3).

**Lo que no está abierto:** las condiciones históricas por versión de `load.ts` y `pending-model.ts` (corregidas en #164, 29.20); T093 (cerrada, 29.20); T099 y la guardia de B (levantada el 9 dic 2026, literal: «Sí, levantarla (Recomendado)»); la guardia de C (levantada el 9 dic 2026, abajo); el umbral de 810 px (conciliado en #166).

**La guardia de C, levantada (9 dic 2026)** (prod). Con el literal de Alejandro, «Sí, vincula y córrelo (Recomendado)», el gestor corrió el cierre en producción, de solo lectura: el `scope.sql` de `main` `0a5ff14`, que ya incluye `capture_presets`, sobre las 2 cuentas, dentro de `begin`/`rollback`, a las 22:34:08Z. Es un cierre distinto del de T099, que usó el `scope.sql` de `4826dd7`, anterior a C. **Salió sin paradas.** Los recuentos: `capture_presets` en 0, y los demás iguales a los de T099 (7 movimientos, 2 grupos y 15 eventos de auditoría, entre otros). Después, `unlink` y vuelta a vincular con dev. **El borrado administrativo de cuentas sigue suspendido por T050**, la guardia de A1.

**El tiempo de US-12 y de SC-004** está en T118 y T120. No está en T087, que es el segmentado «Calendario · Recurrentes» y está hecha (B2, #161).

## 8. Desviaciones y excepciones registradas

| Qué | Dónde | Estado |
| --- | --- | --- |
| A1 fusionado antes de aplicar sus migraciones (R15) | 29.17; T049 | Ratificada como excepción histórica exclusiva de A1 (literal: «Ratificar (Recomendado)») |
| El orden de #149 en producción | 29.18 | Sin evidencia registrada; no se afirma una desviación ni se ratifica |
| R15 reducido en #164 | 29.20; T093 | Ratificada solo para #164 (literal: «La ratifico solo para #164 (Recomendado)»); no es precedente |
| La excepción de gate de #167 | T114, T115, T116 | **Autorizada antes y usada para T115:** la migración se aplicó desde `0abb6c1` con el gate de `a40914b`. Para T116 no hizo falta, porque el merge fue después del gate sobre `fec6adb`. No es una desviación nueva ni pide otra ratificación; R15 se cumplió íntegro (sección 1) |
| El prefijo `style(ux):` de `c755a4a` (#165, lote de UX de la 006) | `specs/006-planes/evidence.md`, sección 6 | Registrada; el repositorio no permite squash |
| El módulo de Inicio a 1440 px | 29.19; T096 | Desviación visual aceptada |

**El proceso cambió durante la 007** (Alejandro, 8 dic 2026, literal: «sigamos con revision externa pero entonces agrupar mas grandes los prs y ser mas detallistas»): la revisión de GPT por PR sigue; los PR van por parte funcional completa, con la documentación de cierre dentro, y el gestor hace una pre-revisión adversarial independiente antes de cada brief. Las reglas 2 y 3 de `tasks.md` no se reescriben: la nota que las acompaña lo cita.

## 9. Declaración de aceptación · **Recurrentes y calendario, aceptada con salvedades (9 dic 2026), efectiva con el GO de GPT sobre `2047378`**

**El estado que vieron**, con la tabla de la sección 6:

- **pasan sin salvedad:** SC-001, SC-002, SC-006 y SC-007, y SC-008 en su parte sin scroll horizontal;
- **pasa con salvedad:** SC-003 (T019 sin diagnosticar);
- **incompletos:** SC-004 (falta T118), SC-005 (falta T119) y SC-008 en su parte de CLS (falta T117);
- **la adenda de C:** falta T120.

**La respuesta de los fundadores.** El gestor transmitió la pregunta de aceptación con ese estado. Alejandro respondió el 9 de diciembre de 2026, literal:

> «Aceptar ya con excepción»

La aceptación quedó **efectiva el 9 de diciembre de 2026** con el GO documental definitivo de GPT sobre `2047378`, el HEAD de este PR (gates [run 48427521161](https://github.com/flashwp3-ctrl/juntia/actions/runs/48427521161) sobre `edff7fc` y [run 48429765353](https://github.com/flashwp3-ctrl/juntia/actions/runs/48429765353) sobre `2047378`, los dos en verde), con el literal «Aceptar ya con excepción». Los pendientes de la sección 7 siguen igual.

**La excepción expresa** (la que admite T121: «o con una excepción autorizada expresamente por los fundadores»). Estas tareas no se dan por pasadas: quedan como **pendientes expresos**, con su responsable:

| Pendiente | Criterio | Responsable |
| --- | --- | --- |
| T117 · el tramo de CLS del laboratorio | SC-008, parte de CLS | El gestor |
| T118 · el toque único y los tiempos del gasto habitual, en un teléfono real | SC-004, parte humana | Un fundador |
| T119 · lo previsto frente a lo real, sin ayuda, con un escenario ficticio | SC-005 | Los dos fundadores |
| T120 · el gasto habitual sin atajo no se vuelve más lento | Adenda de C (US-12, FR-075) | Un fundador |

**Las salvedades:**

- **SC-003 pasa con la salvedad de T019:** el `SQLSTATE 57014` de la exportación sigue sin diagnosticar, como pendiente no bloqueante y sin subir los timeouts;
- **SC-004, SC-005 y SC-008 (CLS) y la adenda de C se aceptan por la excepción expresa,** con T117–T120 pendientes;
- **el p75 de campo** pasa a MVP-2 (24.5), y **el nivel B** (la revalidación de SC-005 con datos reales, 32.5, y la validación combinada de Inicio) sigue en el nivel B.

**Sigue pendiente, fuera de la aceptación** (sección 7): T050 y la guardia de A1, la mejora del ensayo de restauración y el backlog de UX de #165.

**Lo siguiente** (Alejandro, 9 dic 2026, literal: «Presupuesto integral v1»): el Presupuesto integral v1.

## 10. Trazabilidad final (Anexo B)

Cada fila del Anexo B de `tasks.md`, con su estado. «Gate» es el gate completo del PR de la tarea (sección 1, CI).

| Requisito | Tareas | Estado |
| --- | --- | --- |
| FR-001–FR-008 | T005, T008, T024, T031, T054–T059, T066, T067, T072, T073 | Hechas; gates de A1, A2a y A2c |
| FR-009 · FR-009a · FR-009b | T004, T017, T022, T028, T034, T055, T058 | Hechas; gates de A1 y A2a |
| FR-010–FR-019 · FR-012a · FR-012b · FR-013a · FR-014a · FR-018a | T009, T011, T014, T015, T022, T025, T032, T033, T060–T065, T074, T075, T091 | Hechas; gates de A1, A2b y B1 (T091) |
| FR-020–FR-023 | T009, T068, T069 | Hechas; gates de A1, A2a y A2b |
| FR-030–FR-034 · FR-034a | T009, T012, T016, T027, T030, T033, T070, T071 | Hechas; gates de A1, A2a, A2b y A2c |
| FR-035–FR-038 · FR-038a | T008, T022, T031, T052, T072, T073 | Hechas; gates de A1 y A2c |
| FR-040–FR-047 | T010, T013, T029, T054, T057, T086, T087 | Hechas; gates de A1, A2a y B2 |
| FR-050–FR-051 | T010, T082, T084, T088–T090 | Hechas; gates de A1 y B1 |
| FR-060–FR-062 | T010, T054, T066, T067 | Hechas; gates de A1 y A2 |
| FR-070–FR-075 | T100–T110, T110a, T120 | Hechas en C (ADR-019 aceptado, T101; gate de C), **salvo T120**, pendiente expreso (sección 9) |
| FR-076–FR-078 | T008, T019, T020, T031, T038–T041, T072, T073, T085, T103, T108, T109 | Hechas; gates de A1, A2c, B1 y C. **FR-077 sin tareas:** sigue bloqueada por ADR-003. T019, con la salvedad de la sección 7 |
| FR-080–FR-082 | T036, T037, T051, T076, T077, T079, T080, T096, T113 | Hechas; las aprobaciones visuales, con sus literales (secciones 4 y 8) |
| FR-090–FR-093 | T014–T017, T022 · T010, T102 · T091 | Hechas; gates de A1, B1 y C |
| SC-001 a SC-008 | Sección 6 | Sección 6 y la aceptación de la sección 9 |
| ADR-016 C1–C3 y P1–P10 | Sección 3 | Pasan, salvo P7 (laboratorio, T093) |
| ADR-017 `[V]` 1–8 | Sección 3 | Pasan, salvo la 8 (laboratorio, T093) |
| ADR-018 `[V]` 1–8 | Sección 3 | Pasan; la 4, también con el ensayo de T046 |
| ADR-019 `[V]` 1–5 | Sección 3 | 1–4 pasan; la 5, mitad (T120 pendiente) |
| D1–D7 | Reparto en A1, A2, B y C · T001–T003 · T091 · T082–T085, T090 · T100, T101 · T019 · T005, T025, T033, T082 | Hechas. **D6** (`goal_status_events` no sale como colección propia) se prueba en T019, que pasa en los gates con la salvedad del `57014` sin diagnosticar (sección 7; salvedad de SC-003) |
| F141-x y F142-x | Las filas del Anexo B de `tasks.md` | Cubiertas por sus tareas en `[x]`. Las que dependen de una tarea abierta quedan con ella: F141-14 con T118; F141-26 con T118 y T119; F141-17, F142-11, F142-14 y F142-15 con T121, que este archivo cumple |
