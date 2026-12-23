# Backlog de MVP-2 — Juntia

**Estado: propuesta de ubicación** (24 de noviembre de 2026). El repositorio no
tenía un sitio para el backlog posterior a MVP-1: la única lista es el maestro §11
(«Después de MVP-1»), que está congelado, y los aplazamientos a MVP-2 estaban
repartidos entre las decisiones de §15.10. Este archivo los junta en un solo
lugar. **No es autoridad:** cada fila cita la decisión de la que sale, y si
contradice al maestro, manda el maestro. Si los fundadores aceptan este archivo,
su fila en el mapa de `AGENTS.md` §2b se añade en un PR aparte (tocar `AGENTS.md`
lanza CI).

**Nada de esta lista se implementa ni se despliega antes de declarar MVP-1** (salvo Planes, que desde la decisión 31.7, del 29 de noviembre de 2026, empieza ya en ramas y PR con revisión adversarial; sus merges de código y despliegues esperan a 005-T109, y sus PR solo de documentos pueden mergearse antes)
(spec 005; decisión 25.5). Desde la decisión 30 (25 de noviembre de 2026),
declarar MVP-1 es su **aceptación técnica** (30.5); la validación por uso real de
siete días se aplaza (30.6) y está abajo, en «Validación por uso real de MVP-1».

**MVP-2 y la hoja de ruta posterior a MVP-1 están decididos** (maestro §15.10,
decisión 28, 25 de noviembre de 2026). MVP-2 = Planes + Recurrentes y calendario
+ Presupuesto integral v1 (28.2). Orden: Planes → Recurrentes y calendario →
Presupuesto integral v1 → Créditos y deudas → Cuentas, activos y patrimonio →
Flujo y liquidez → Proyecciones y escenarios; estadísticas y sugerencias es
independiente (28.3). Planes conserva su número y su nombre (spec 006).
Recurrentes y calendario tiene el número 007; las demás specs posteriores siguen
sin numerar hasta que se abran conforme a 28.18, y conservan nombres
provisionales. Como máximo una spec en implementación y otra
en documentación activa (28.18), solo cuando se cumplan los cuatro prerrequisitos
de la 28.19.

## Funcionalidades

| # | Funcionalidad | Origen | Estado |
| --- | --- | --- | --- |
| 1 | **Planes: viajes, salidas y eventos.** Agrupar gastos en un plan con total, presupuesto opcional, desglose por categoría, quién pagó e histórico, sin cambiar ninguna cifra de dinero. La foto de portada queda para una implementación posterior (fila 2; decisión 27.9) | Petición de los fundadores del 24 nov 2026, aprobada por Alejandro para especificarse y diseñarse en paralelo al gate | **Primera funcionalidad de MVP-2.** Spec `specs/006-planes/`: Q1–Q23 respondidas el 24 nov 2026 (Q12 cambiada) y Q24 el 25 nov 2026; decisión 27 del maestro; ADR-014 y ADR-015 aceptados el 25 nov 2026; comps aprobados el 25 nov 2026 (decisión 27.5; `specs/006-planes/design-comps.md`). Plan mergeado (PR #125); la implementación empieza en ramas, con merges de código y despliegues tras 005-T109 (decisión 31.7); decisiones del Plan en la 27.6 a la 27.10; la foto, aplazada (fila 2) |
| 2 | Fotos de portada de las metas **y de los planes** | Decisiones 22.6 y 24.13; ADR-014; spec 006, Q16 | **Pendiente.** Se aplazaron el 30 nov 2026 (decisión 27.9; spec 006, P-1 opción d): ya no van con Planes ni en su PR C. ADR-014 sigue aceptado, pendiente de implementación. Mientras tanto, los fallbacks aprobados (`GoalCard` `[A]`). Lo que la spec 006 exigía de las fotos está marcado «Trasladado (P-1 d, 30 nov 2026)» para retomarlo |
| 3 | Recurrentes | Maestro §11, MVP-2 | **Absorbida en Recurrentes y calendario** (decisiones 28.3 y 28.6) |
| 4 | Presets de captura | Maestro §11, MVP-2 | **Absorbida en Recurrentes y calendario**, como concepto distinto de las recurrencias (decisión 28.6; Q17). Se evalúa separarlos en PR independientes dentro de la misma spec, sin que retrasen innecesariamente el núcleo; si comparten tabla o entidad lo decide el Plan de la spec |
| 5 | Estadísticas mejores | Maestro §11, MVP-2 | Pasa a la spec de **estadísticas y sugerencias**, independiente y priorizada según evidencia; ya no forma parte de MVP-2 (decisiones 28.2 y 28.6; Q4) |
| 6 | Sugerencia voluntaria de presupuestos con historial suficiente (DEC-R01-S) | Maestro §8.2 y §11 | Pasa a la spec de **estadísticas y sugerencias** (decisiones 28.2 y 28.6; Q4). Esa spec se prioriza según la evidencia de uso; eso es independiente del umbral funcional de DEC-R01-S, que no cambia: con un periodo razonablemente completo admite una hipótesis editable con incertidumbre, y el umbral exacto se calibra con evidencia (maestro §5.3) |
| 7 | Aportes programados y metas avanzadas | Maestro §11, MVP-2 | Los **aportes programados**, absorbidos en Recurrentes y calendario como recurrencia de tipo «aporte a meta» (decisión 28.6; Q4); su lugar en el presupuesto, en el Presupuesto integral v1 (B.6). «Metas avanzadas» sigue sin contenido definido |

El orden de las filas 3 a 7 es el del maestro, no una prioridad. Las filas
absorbidas no se borran: conservan su origen.

## Hoja de ruta de la planificación financiera (decisión 28)

Recurrentes y calendario tiene el número 007; las demás specs posteriores siguen
sin numerar hasta que se abran conforme a 28.18, con nombres provisionales. La
letra es la etiqueta de trabajo del análisis
(`docs/propuestas/analisis-planificacion-financiera.md` §4), no un nombre de
producto. Solo Recurrentes y calendario está abierta.

| Paso | Spec (provisional) | Capacidades de la propuesta | Origen | Estado |
| --- | --- | --- | --- | --- |
| 1 | **Recurrentes y calendario** (R) | A.1–A.5; filas 3, 4 y 7 | Decisiones 28.3, 28.6 y 29 | **Abierta como spec `specs/007-recurrentes-calendario/`**, en documentación activa durante el gate (28.17; prerrequisitos de la 28.19 en la sección siguiente). Specify y Clarify hechos: Q1–Q19 y D1–D7 respondidas el 25 nov 2026 (PR #101, merge `a2204ef`) y registradas en la decisión 29 del maestro. Q15 quedó abierta hasta los comps (29.4). ADR-a está aceptado como ADR-016 (29.11, con P1–P7) y ADR-b, como ADR-017 (29.12, con P1–P3 condicionadas a Q15 (b)). ADR-d está aceptado como ADR-018 (29.13, con P1 y P2; cierra la 29.8). Prompt de diseño (PR #113) y **comps aprobados** el 26 nov 2026 (decisión 29.14; `specs/007-recurrentes-calendario/design-comps.md`): Q15 cerrada en (b), variante b2, con P1–P3 de ADR-017 en vigor, y C-1 a C-8 respondidas; las `[V]` siguen abiertas. Para pasar a Plan solo faltan los gates (29.10). Se pausa durante el Plan y las Tasks de Planes, y no se implementa hasta que Planes esté aceptada (28.18) |
| 2 | **Presupuesto integral v1**, sin liquidez (P1) | B.1–B.4, B.6; C.9 solo teórico | Decisiones 28.3 y 28.7 | Sin abrir. Capa nueva; nombre preferido «Distribución mensual», **sin cerrar** |
| 3 | **Créditos y deudas** (D) | C.5, C.6, simulador de amortización de un crédito | Decisiones 28.3, 28.10, 28.12, 28.14 y 28.15 | Sin abrir |
| 4 | **Cuentas, activos y patrimonio** (K) | C.1, C.3, C.4, C.7, C.8 | Decisiones 28.3, 28.9 y 28.11 | Sin abrir |
| 5 | **Flujo y liquidez** (P2) | B.7, C.2 | Decisión 28.3 | Sin abrir |
| 6 | **Proyecciones y escenarios** (E) | D.1–D.3, D.4 integral, D.5–D.8 | Decisiones 28.3 y 28.12 | Sin abrir |
| — | **Estadísticas y sugerencias** (S) | B.5; filas 5 y 6 | Decisión 28.3 (Q4) | Independiente; según la evidencia de uso |

**Estado a 13 de diciembre de 2026** (la columna «Estado» de la tabla es la de cuando se abrió el orden). Los pasos 1 a 5 están
aceptados con salvedades: 007, 008, 009 (decisión 36), 010 (decisión 41) y 011 (decisión 44). El paso 6, Proyecciones y
escenarios (012), está en documentación (PR #192) y es el último. El maestro §15.1 manda sobre esta nota.

**Estado a 15 de diciembre de 2026.** Los seis pasos están aceptados con salvedades: el paso 6, Proyecciones y escenarios
(012), por la decisión 48. El maestro §15.1 manda sobre esta nota.

### Prerrequisitos de la decisión 28.19

Estado a 25 de noviembre de 2026. **Los cuatro prerrequisitos están cumplidos.**
El PR #100, que registró la evidencia de los que faltaban, se fusionó en
`8dc2dda`. Con la confirmación de los fundadores se abrió la documentación de
Recurrentes, como spec 007 (PR #101, merge `a2204ef`).

| # | Prerrequisito | Estado | Evidencia |
| --- | --- | --- | --- |
| 1 | La decisión 28 está registrada en el maestro §15.10 | Cumplido | PR #99, merge `9d44a5a` |
| 2 | La reconciliación normativa está fusionada: la nota de ADR-012 (§3.1 y `[V]` 4), `AGENTS.md` 14b y este archivo | Cumplido | PR #99, mismo merge |
| 3 | Está verificado cómo selecciona Spec Kit la spec activa y que los worktrees quedan aislados | Cumplido: verificado, con condiciones de uso, para Spec Kit v1.2.6 y Git Bash en Windows (PR #100, merge `8dc2dda`) | ADR-012, `[V]` 4. Cada worktree conserva su propio contexto de spec por defecto, pero Spec Kit no aísla las escrituras: `SPECIFY_INIT_DIR`, una `SPECIFY_FEATURE_DIRECTORY` absoluta o con `..`, o un `feature.json` mal escrito llevan la escritura a otro worktree, igual que ejecutar desde el worktree equivocado. Lo cubren las condiciones de uso y las comprobaciones, que reciben el worktree, la rama y la spec asignados (resumen en `AGENTS.md` 14b). La primera invocación real de `/speckit-specify` con el procedimiento aprobado, hecha por una persona y rodeada de comprobaciones antes y después, está documentada en el PR #101 (merge `a2204ef`). Es un uso documentado, no una garantía de aislamiento: las condiciones de uso y las comprobaciones siguen siendo obligatorias en cada operación |
| 4 | Se cumplen las condiciones previas de Q18 | Cumplido: las cuatro, en la tabla siguiente | Análisis §9, Q18 |

| Condición de Q18 | Estado | Evidencia |
| --- | --- | --- |
| 1. Cerrar las decisiones del análisis | Cumplida | PR #98, merge `a8b91e1`, con los hallazgos F98-1 a F98-14 cerrados. Los fundadores respondieron Q1–Q19 y la regla de N-8 el mismo 25 de noviembre (maestro, decisión 28, preámbulo) |
| 2. Registrarlas formalmente en el maestro | Cumplida | Decisión 28, filas 28.1 a 28.19, en el PR #99, merge `9d44a5a` |
| 3. Completar el trabajo documental pendiente de Planes | Cumplida | En `specs/006-planes/spec.md`, «Lo que hace falta para pasar a Plan», los puntos 1 a 5 están hechos: decisión 27, ADR-014 y ADR-015 aceptados, PR #94, #95 y #96 mergeados, y comps aprobados (27.5). El 6, declarar MVP-1, no es documental. Lo que queda tampoco es documental pendiente: el Plan y las Tasks, que van después de declarar MVP-1, y las `[V]` de la implementación, que son las de `design-comps.md` (contraste del scrim y licencia de las fotos), las de ADR-014 (1 a 8, todas abiertas) y las de ADR-015 (1 a 8). No hay ningún PR abierto sobre Planes |
| 4. Resolver la tensión con «una spec a la vez» | Cumplida | La 28.18 sustituye esa regla de la propuesta §6 (análisis §12, N-8) |

## Deudas y límites conocidos aplazados a MVP-2

| Tema | Origen |
| --- | --- |
| Issue #53, fila optimista doble | Decisión 24.2 |
| Nivel 2 nocturno de CI (ADR-011 §5) | Decisión 24.3 |
| Medición de campo de Core Web Vitals (RUM) | Decisión 24.5 |
| «Descartar» y el cierre con View Transition | Decisión 24.11 |
| Purga de la tabla de idempotencia (medir y revisar) | Decisión 24.12 |
| Revisión de la excepción de CLS por fuentes tardías | Decisión 26.1 |
| Revisión de la excepción del GoalStack a 390 con la precarga de F02 | Decisión 25.4 |
| **Corregido en SQL, aplicado en producción el 15 dic 2026 (etiqueta `db-prod-2026-12-15-update-credit`; maestro, decisión 49.3): «`update_credit` borra el seguro y el vínculo si llegan nulos» (009).** El defecto, tal como se registró: la función del PR A (#180) guarda `insurance_minor` en 0 cuando `p_insurance_minor` llega nulo, y deja `recurring_rule_id` en nulo cuando `p_recurring_rule_id` llega nulo: no distingue «no lo toco» de «lo quito». Mitigación del PR B (#181), sin migración: `CreditUpdateInput` (`src/lib/db/credits.ts`) hace obligatorios `insuranceMinor` y `recurringRuleId`. **Corrección (C1 del plan de uso real, 15 dic 2026):** la migración `20261215120000_update_credit_clear_signals.sql` añade `p_clear_insurance` y `p_clear_recurring_rule` (`default false`); un campo nulo conserva lo guardado (`coalesce`), la señal lo quita, un valor lo reemplaza, y valor y señal a la vez dan JT704. La firma pasa de 16 a 18 argumentos; privilegios, privacidad Yo/Nosotros y auditoría se conservan. El adaptador manda el vínculo nulo como señal. Pruebas: `supabase/tests/18c_update_credit_clear.test.sql`. **Orden de despliegue:** primero se aplica la migración en producción y enseguida se hacen el merge y el deploy; mientras tanto, nadie usa «Desvincular» (con el código viejo, la función nueva conserva el vínculo sin error, por el `coalesce`). Un preview de la rama contra una base sin la migración falla con PGRST202. Un reintento cuya clave escribió la función vieja da JT008 si cruza el deploy. **Copia:** producción todavía no tiene datos reales, así que por la 32.4 se registra «no hay copia, lo esperado»; después de la migración, una copia y restauración nuevas (V14) acreditan el esquema definitivo. Se cierra cuando la migración esté aplicada en producción, con el «sí» de un fundador | Revisión adversarial del gestor al PR #181 (12 dic 2026); GPT pidió no reabrir el PR A; corrección pedida por GPT y aprobada por los fundadores en el plan de uso real (15 dic 2026) |
| **Observación previa, sin corregir: «el seguro pierde los centavos al reescribirlo» (009).** `termsPayload` en `src/features/credits/credit-sheets.tsx:33` manda `insurance: (credit.insuranceMinor / 100n).toString()`: la división entera trunca los centavos del seguro guardado, y cada edición desde una hoja (vincular o desvincular la recurrencia) lo reescribe sin ellos. **Precisión de GPT (15 dic 2026):** `credit_amount` exige múltiplos de 100 unidades menores (pesos enteros), así que las escrituras normales de créditos no pueden guardar un seguro con centavos: el defecto **no está acreditado** por ese camino. No es bloqueante. No hay nada autorizado | Pre-revisión del gestor al PR #202 (15 dic 2026) |
| **Concurrencia de la asociación del plan al Mover a Pareja (F130-11).** Riesgo residual aceptado por los fundadores («Sí, ratificado»): entre la segunda lectura de la asociación y `reclassify_to_shared` queda una ventana que `expectedVersion` no protege (Q15). Mejora: que `reclassify_to_shared` reciba la asociación esperada y la compare bajo el bloqueo. **Antes de abrir al público; requiere migración y ADR** | Decisión 27.16, punto 8 |
| **Resuelto por F120-1 (PR #120), pendiente de acreditación en CI: «cabecera de las hojas a 320 al 200 %».** Con F120-1, cuando la cabecera mide menos de 16.5rem (solo con el texto ampliado), el título baja a su propia fila y crece hasta el tope (46 px al 200 %; a 320, «presupuesto» a 41,24 px y «liquidación» a 45,06 px). Se da por cerrado cuando el barrido de CI lo acredite. El defecto, tal como se registró: con la rejilla `2.75rem · 1fr · 2.75rem` de las hojas (corrección 5 del PR B), a 320 con la raíz al 200 % la columna del título mide 32 px, y `SheetTitle` queda entre 4,5 y 10 px para que su palabra más ancha quepa entera (entre 5,5 y 11 px antes de la reserva por letra de Linux). Es una limitación **previa** del diseño aprobado. La reserva no la empeora en lo legible: sin ella, en Linux el título se corta. No hay nada autorizado; resolverlo pediría otro reparto de la cabecera a ese ancho, que sería rediseño | Decisión 30, continuación del PR #119 (paso 4b sobre `a21b1a9`); resuelto por F120-1 (decisión 30) |
| **Observación previa, pendiente de valoración: «iconos de la cabecera de las hojas en px fijos».** Los iconos de la cabecera de las hojas (el `svg` de la × y el icono de la meta) van en px fijos (`AppIcon` con `size={16}` y `size={22}`). Con el texto al 200 % no crecen, mientras su botón pasa de 44 a 88 px. Es igual en todas las hojas, y la adaptación de F120-1 no lo cambia. No hay nada autorizado | PR #120, revisión de F120-1 (medición del caso 17 del arnés) |
| **Observación de producto, pendiente de valoración: «recarga en Safari en la primera visita tras iniciar sesión».** **Comprobado** (registros de CI del run 46201658127 y reproducción en local con WebKit de Playwright, no con Safari de iOS): sin la cookie `juntia_context`, tras iniciar sesión por la interfaz, `ContextView` escribe la cookie al hidratar y llama a `router.refresh()`; una navegación de documento (`page.goto`) que empieza mientras la vista sigue en su Skeleton se cancela y en su lugar se carga otra vez la ruta actual. En local, con la espera anterior de las pruebas, 33 de 55 navegaciones acabaron así; esperando a que la vista de contexto se resuelva, 0 de 55. En los casos reproducidos no se observó pérdida de datos ni exposición de datos privados. **Hipótesis, sin demostrar:** que la navegación a la ruta actual sea el retorno a navegación completa de Next 16.4.6 ante el fetch de RSC cancelado (`fetch-server-response.js`, antes de `pagehide`); que pase igual en Safari de iOS y con otras navegaciones de documento (escribir una URL, un enlace externo, recargar); cuánto dura la ventana; y si las navegaciones dentro de la app (del router) quedan fuera. Se corrigió solo la prueba (`routerSettled` con `{ shell: true }`); el producto no cambia. No hay nada autorizado | Maestro, decisión 30, «Paso 4c sobre el candidato `d99a71e`» (fundadores, 28 nov 2026) |
| **Defecto no crítico de V16, sin corregir: «el filtro del Historial de la meta se monta con nombres muy largos» (D1, celda 5).** El `Segmented role="radiogroup"` de `src/features/goals/goal-history.tsx:69`, con dos nombres de 60 caracteres, monta sus tres opciones unas sobre otras y da scroll horizontal en la meta inmersiva (478/390 y 1487/1440). Las cifras están enteras, axe da 0 y el filtro funciona con teclado. No es crítico (§12.4): va aquí por F132-7. Lo registró el #177 sobre `4c1aab9` y se repitió igual sobre `e2e268a4` | Spec 005, V16 (T104a); `specs/005-gate-mvp-1/evidence.md`, «Antes del uso con datos reales» |
| **Defecto conocido, se corrige después de T092: «la tarjeta del plan puede no aparecer en Inicio» (D-10c, F137-3).** `planIfReady` solo muestra la tarjeta si la lectura de Planes termina antes que el resto de Inicio. Cuando tarda más, la tarjeta nunca aparece, de forma sistemática. El plan sigue visible en Actividad › Planes. Es anterior al #207: la prueba falló igual en el run 49303927013, sobre `fe2443d3`. La opción preferida es que la tarjeta llegue por streaming, en un hueco con su alto reservado, en un PR aparte. Mientras tanto, si la prueba de accesibilidad falla por esto en un gate, se relanza el job | Maestro, decisión 51.7 (16 dic 2026, «sí, de acuerdo con tus recomendaciones»); diagnóstico del #207 |

## Validación por uso real de MVP-1

Los siete días consecutivos de uso diario real de la 24.10, con las reglas de la
25.5 y la valoración en cuatro ejes (spec 005, V13, FR-081 y SC-011). **No se
eliminan: se aplazan** hasta que existan Planes y las funcionalidades de
planificación financiera que los fundadores necesitan para usar Juntia con sus
propios datos (decisión 30.6). No bloquean la declaración de MVP-1 ni la
implementación de Planes.

| Tema | Estado | Origen |
| --- | --- | --- |
| Momento de inicio del periodo | **Decidido** el 26 nov 2026: cuando Planes (006), Recurrentes y calendario (007) y el Presupuesto integral v1 estén aceptados y en producción. **Enmendado el 2 dic 2026:** también Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes, y la revalidación con datos reales de P1, K, P2 y E pasa a este periodo | Decisiones 30.6 y 32 |
| Escenario de §4 por los dos fundadores con sus datos reales | **Decidido** el 26 nov 2026: se ejecuta completo antes del periodo, como precondición de T094 | Decisión 30.7 |
| Copia y restauración real antes del uso con datos reales | **Decidido** el 1 dic 2026: T079 y V14 (T097), antes del primer dato real en producción (la copia posterior al borrado quedó sin objeto: la sesión de FR-013 se hace en `juntia-dev`); hoy, precondición de T094 | Decisión 31, precisión del 1 dic 2026 |
| Verificaciones de dispositivo incorporadas al periodo | **Decidido** el 29 nov 2026: V4 (teclado y safe areas), V6 (back-swipe), V7 (US-12) y V8 (tema entre dispositivos), completas; y V1 (F02), por precisión del 29–30 nov 2026 | Decisión 31.3 y su precisión |
| Gate de apertura al público | **Decidido** el 29 nov 2026: solo si los fundadores deciden abrir Juntia. V2 (S1–S5, SC-010), V5 (VoiceOver y contraste), V9 (CLS en iPhone con el Mac) y Android real, más los requisitos públicos que ya existían | Decisión 31.4 |

## Pendientes de valoración de la corrida de MVP-1 (S-1 a S-8)

Sugerencias de la corrida completa de MVP-1 (`specs/005-gate-mvp-1/corrida-completa.md`,
PR #104, «Sugerencias de usabilidad»). **Pendientes de valoración futura**
(decisión 30.8): no están autorizadas, no forman parte de la excepción a la
congelación de C-1–C-7 y no se especifican sin una decisión de los fundadores.

| # | Sugerencia | Nota |
| --- | --- | --- |
| S-1 | El registro borra la contraseña escrita tras un error de validación | — |
| S-2 | En la liquidación, el tope y la fecha futura se avisan solo al enviar; el botón sigue habilitado | — |
| S-3 | Abrir por URL una meta personal desde Nosotros muestra «No encontramos esta meta…» sin ofrecer «Cambiar a Yo» | El mensaje es correcto por privacidad |
| S-4 | «Rechazar» y «Cancelar solicitud» no piden confirmación y no se pueden deshacer | — |
| S-5 | Balance en Yo no trae un botón para cambiar a Nosotros | — |
| S-6 | Cambiar de Yo a Nosotros tarda unos 1,3 s en mostrar los datos | Es el F02 ya registrado (decisión 24.4), no un hallazgo nuevo |
| S-7 | Desactivar un presupuesto no pide confirmación | Es reversible y conserva el historial |
| S-8 | Limitación de completitud y portabilidad de la exportación: los usos de meta compartida no permiten rehacer por aportante la parte de `gasto_financiado_con_meta` | No es un FAIL: 004 FR-080 no lo exige |

**Defecto pendiente, no autorizado: la vista previa de «Mover a Pareja».** Se detectó al corregir C-1 en el PR #111. Los
fundadores lo dejaron fuera de ese PR el 26 de noviembre de 2026, para una corrección posterior: «"Mover a Pareja"
permanece fuera del alcance de este PR. Registra el defecto para una corrección posterior.».

- **Dónde:** `src/features/expenses/reclassify-dialog.tsx`, `movePreview` (l.48–68).
- **Qué pasa:** la última fila del ChangePreview tacha el saldo anterior (`abs(myBefore)`) bajo la etiqueta de la dirección
  nueva (`owes(myAfter)`) cuando mover el gasto invierte la deuda. Si debías $50.000 y el gasto la invierte, se lee
  «{pareja} te debe ~~$50.000~~ $40.000». Es el mismo patrón que C-1.
- **Estado:** no forma parte de la excepción de la decisión 30.2 ni se corrige sin una autorización de los fundadores.

## Ideas sin decidir

Ideas que salieron de Planes. Ninguna está decidida ni especificada, y cada una
vuelve a los fundadores antes de entrar en una spec.

| Idea | Cuándo se reconsidera |
| --- | --- |
| Renombrar la pestaña «Plan» (presupuestos) a «Presupuesto» | Solo si en el uso real se confunde con «Planes». La spec 006 (Q2 y Q3) evita el choque sin renombrar un destino aprobado |
| Avisarle a la pareja cuando se elimina o se reabre un plan compartido | Hoy no existen notificaciones en Juntia: requiere decidir primero el mecanismo de avisos |
| Rentabilidad de los inmuebles de inversión (arriendo neto frente al valor, con supuestos escritos) | La 40.12 la pasó a Proyecciones (spec 012) y la 43.11 (C-11 (a)) la dejó fuera de v1: el inmueble entra como bien y el arriendo como ingreso, sin rentabilidad. Se reconsidera si en el uso real la piden |

## Propuestas de los fundadores

Una propuesta no forma parte de MVP-2 por estar en esta sección: lo decide una
decisión formal de los fundadores sobre alcance, prioridad y hoja de ruta, tras el
análisis del gestor.

| Propuesta | Documento | Estado |
| --- | --- | --- |
| **Planificación financiera integral.** Agrupa cuatro bloques provisionales: A, recurrentes; B, presupuesto integral y provisiones; C, cuentas, activos, deudas y patrimonio; D, proyecciones y escenarios. Incluye las precisiones de los fundadores del 25 nov 2026 | `docs/propuestas/planificacion-financiera-integral.md` · análisis: `docs/propuestas/analisis-planificacion-financiera.md` | **Decidida: decisión 28 del maestro** (25 nov 2026). Registra las respuestas a Q1–Q19 del análisis, la hoja de ruta de arriba, la regla de una spec en implementación y otra en documentación activa (28.18) y sus cuatro prerrequisitos (28.19). Las filas 3, 4 y 7 quedan absorbidas en Recurrentes y calendario, y las 5 y 6 pasan a estadísticas y sugerencias. El análisis sigue sin ser autoridad: manda la decisión 28 |
| **Captura rápida, sugerencias por comercio, 4x1000 y «Cierre del mes».** Orden propuesto por el gestor a partir del feedback de una persona externa | La subsección siguiente | **Propuesta, sin decidir.** Alejandro pidió anotarla el 22 dic 2026: «sí, anótalo como propuesta en el backlog». No cambia el alcance ni frena T092 |

### Captura rápida, sugerencias por comercio, 4x1000 y «Cierre del mes» (22 de diciembre de 2026)

**Origen.** Alejandro compartió el feedback de una persona externa que usa Firefly III en su propio servidor: registrar desde las
notificaciones, leer el correo, seguir el 4x1000 y saber a qué comercio se fue el dinero. El gestor propuso un orden y preguntó si
lo anotaba como propuesta en el backlog, sin frenar T092. Respuesta literal: «sí, anótalo como propuesta en el backlog». **La
respuesta aprueba anotarla, no hacerla ni el orden.**

**Orden propuesto por el gestor, después de T092 y de un mes de uso real:**

| # | Propuesta | Por definir | Lo que ya existe |
| --- | --- | --- | --- |
| 1 | **Captura rápida con comercio.** Un atajo del iPhone o un aviso del banco abre Anotar con el monto y el comercio ya puestos, y la persona confirma: nunca se guarda solo. El comercio pasa a ser un dato propio; hoy solo cabe en la descripción | Qué permite iOS; cómo avisa el banco de cada uno (el gestor lo preguntó y no han respondido); y la privacidad del comercio en los gastos privados y en los registros: la telemetría va sin comercio (maestro §7.4) | Los presets de captura (fila 4) guardan datos fijos dentro de la app; no reciben nada de fuera |
| 2 | **Sugerencias que aprenden de las correcciones.** Si dos veces se pasa un comercio a otra categoría, la próxima vez se sugiere. Son reglas simples, sin IA; se sugiere, no se cambia solo | Depende del comercio como dato propio (punto 1) | Es distinta de la sugerencia de presupuestos (fila 6). Las dos caben en **estadísticas y sugerencias** (S), que sigue sin abrir |
| 3 | **4x1000.** Sumar lo que se va en ese impuesto | Con fuente oficial: las cuentas exentas, los topes y qué movimientos lo pagan | Nada en el backlog |
| 4 | **«Cierre del mes».** Un resumen mensual, con cuánto se fue en Domicilios frente a Mercado. El gestor lo propuso el 21 de diciembre de 2026. Respeta DEC-R17: sin «te alcanza» ni veredictos | Qué muestra y dónde | Se relaciona con las estadísticas mejores (fila 5). La categoría Domicilios ya existe (decisión 56) |

**Más adelante:** leer correos del banco. Mejor reenviando solo esos mensajes a una dirección de Juntia que dando acceso al buzón.

**No recomendado por el gestor:** integrar Firefly III. Serían dos fuentes de verdad y un servidor que mantener.

**Tensión con el alcance vigente.** Las integraciones bancarias, el scraping y la IA están fuera de MVP-1 (maestro §2.4), y los `shortcuts` de la
PWA están en MVP-3 (ADR-026; maestro §11). El punto 1 y la lectura de correos necesitan una decisión de los fundadores antes de
especificarse, y además un ADR si reciben datos de fuera.

## Fuera de MVP-2 (para no confundir)

Grupos de más de dos (detrás de la hoja de ruta de la decisión 28; 28.4), offline robusto, multidivisa, OCR, voz, IA, precios y
scraping siguen donde los pone el maestro (§3, §11 y §12.4). El spike de precios
depende solo de cuatro semanas de uso estable de MVP-1, no de MVP-2.
