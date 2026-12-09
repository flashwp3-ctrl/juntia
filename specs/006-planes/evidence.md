# Evidencia · 006 Planes (T079)

**PR de cierre documental, 3 de diciembre de 2026.** Recoge lo que pide T079 (`tasks.md`, Phase 16) en cinco apartados:

- las `[V]` de ADR-015;
- los resultados de T076–T078;
- el estado de FR-040a;
- el cierre de T068;
- la trazabilidad del Anexo B.

Registrar un fallo no equivale a superarlo (F127-9): cada fila dice qué pasó y con qué salvedad.

**Fuentes de la evidencia** (F138-2). Cada fila dice de cuál sale:

- **(CI)** salida de la CI sobre un commit;
- **(local)** prueba o medición a mano contra `juntia-dev`, con datos de prueba. Es iteración, no gate (ADR-011 §9.8);
- **(cálculo)** cifra calculada fuera de la CI a partir del código, sin ejecutar la app;
- **(fundadores)** prueba humana, con su respuesta literal.

## 1. ADR-015 V1–V8 (gate de T045)

**Evidencia definitiva:** el gate completo, en verde, del PR A (#128) sobre el HEAD final `7a5146c`, run 46813178156 **(CI)**.

**Desviación registrada en T045:**

- el GO de la revisión adversarial fue sobre `f69dbc5`, no sobre el HEAD final;
- GPT acreditó después la equivalencia de los dos commits (PR #134);
- los fundadores la ratificaron el 2 dic 2026 («Sí, ratificamos»; T074 y T075).

| `[V]` | Qué comprueba | Tareas y archivo | Estado |
| --- | --- | --- | --- |
| V1 | La cascada borra etiquetas de privados ajenos y dispara la auditoría con `OLD` completo | T001 (sonda, `14_v1_cascade_probe.test.sql`) y T008 (prueba definitiva, «eliminar») | Pasa en el gate (CI) |
| V2 | Vistas con tres cuentas, sin recuentos ni fechas de privados ajenos | T009 (`14b_outings_privacy.test.sql`) | Pasa en el gate (CI) |
| V3 | Bloqueo del plan cerrado por llamada directa, y su excepción | T007 («bloqueo») y T011 («casos») | Pasa en el gate (CI) |
| V4 | Cifras canónicas idénticas con y sin etiquetas (SC-001) | T013 («invariancia») | Pasa en el gate (CI) |
| V5 | Eliminar sin filtrar privados (D-7) | T008 | Pasa en el gate (CI) |
| V6 | Cifras compartidas sin privados propios | T009 | Pasa en el gate (CI) |
| V7 | Auditoría ampliada de las cinco operaciones | T005 («crear y editar») | Pasa en el gate (CI) |
| V8 | Matriz de Q24, con las dos comparaciones | T014 («Q24») | Pasa en el gate (CI) |

## 2. Resultados de T076–T078

### T076 · CLS de las rutas nuevas (SC-007) · **rojo por excepción aprobada**

- **Corrida:** el gestor lanzó a mano el laboratorio (`release_lab`) sobre `main` `6829d27`, con `release_legs`: run 47121554989 **(CI)**. Solo pidió los tramos de CLS de Planes y los de Inicio y Actividad, por el cambio de esqueletos de D6.
- **Qué midió:** **9 tramos**:
  - `cls-inicio-yo-1`, `-2` y `-3`;
  - `cls-inicio-nosotros`;
  - `cls-actividad-1`, `-2` y `-3`;
  - `cls-actividad-planes`;
  - `cls-actividad-planes-detalle`.
- **Qué no midió:** los otros 18 jobs del run terminaron en 11 a 32 s como «no pedido», sin medir nada:
  - `cls-plan`, metas, balance y análisis;
  - los controles;
  - `webkit-*` y `firefox-*`;
  - `lab-interaction`.

  **No medido no equivale a pasado:** este run no dice nada de esas rutas ni de esos navegadores.
- **Resultado de los 9 tramos medidos:** 6 pasaron y 3 fallaron, todos por `expect.soft(api.cls).toBe(0)` en `tests/evidence/release-cls.capture.ts`:

  | Tramo | Cargas con CLS > 0 | CLS por carga |
  | --- | --- | --- |
  | `cls-actividad-planes` | 50 de 50 | de 0,0000480 a 0,000358 (24 × 0,000230, 25 × 0,0000480 y 1 × 0,000358) |
  | `cls-actividad-planes-detalle` | 50 de 50 | de 0,000131 a 0,000157 (25 × 0,000131, 20 × 0,000156 y 5 × 0,000157) |
  | `cls-actividad-1` | 1 de 50 (oscuro, 390, carga 43) | 0,000221 |

  Todo muy por debajo del tope de 0,025 de la 26.1.
- **Mecanismo** (es el de la 26.1): Onest llega tarde con `font-display: swap` (D-01). Los textos alineados a la derecha cambian de ancho al llegar la fuente y se mueven de 3 a 11 px en horizontal (dy = 0). Son «Crear plan», la columna «Gastaron» del Histórico, y las cifras y rótulos de «Quién pagó», del desglose y de la píldora del héroe.
  - Chromium no cuenta lo que se mueve menos de 3 px. Todas las fuentes de desplazamiento del run miden 3 px o más; en Windows, el mismo cambio es de 0,1 a 2,5 px.
  - **Por qué Planes falla en todas las cargas:** sus dos rutas no tienen esqueleto propio. Su HTML llega entero antes que las fuentes, así que el primer pintado ya es el contenido. En Inicio y Actividad, el primer pintado es el esqueleto, y el contenido suele llegar después de las fuentes. `cls-actividad-1` es esa misma carrera, perdida una vez (pasó en los runs 46315830501 y 46201658127).
- **WebKit y Firefox: no medidos en las rutas de Planes.** Sus tramos (`webkit-cls-*` y `firefox-cls-*`, en `cls-frames.capture.ts`) solo cubren a1, a2, a4, Inicio, Actividad, Balance, Plan, Análisis, Metas y los controles. Además, en este run no se pidieron, así que WebKit y Firefox tampoco midieron las demás rutas.
- **Origen:** no se puede atribuir al #137. Los tramos de Planes nunca se habían medido: el run anterior, 46315830501, no los tenía.
  - Los nodos y el mecanismo son del PR B.
  - Es posible que D6 (#137), al quitar `(app)/loading.tsx`, haya adelantado el primer pintado de Planes, pero no se separó.
- **Decisión de los fundadores (3 dic 2026),** transmitida por el gestor:
  - Para las dos rutas de Planes:

    > «Ampliar la 26.1 (Recomendado)»

    Descartaron las correcciones de código: anchos estables, anclar a la izquierda, esperar a las fuentes.
  - Para Actividad:

    > «Sí, incluir Actividad (Recomendado)»

  - La ampliación está en el maestro: §15.1, «Excepciones aprobadas vigentes», y §15.10, junto a la 26.1. Se revisa con D-01 después de MVP-1.
  - **Alcance numérico de la ampliación:** la opción aprobada decía «con su cifra (≤ 0,0004)».
    - En las dos rutas de Planes y en Actividad, la excepción cubre un CLS ≤ 0,0004, y solo por el mecanismo de fuentes tardías.
    - El tope de 0,025 de la 26.1 **no** se extiende a estas rutas.
    - Por encima de 0,0004, o con otro mecanismo, CLS = 0 vuelve a bloquear.

### T077 · SC-003 · **pasa, según lo reportado**

- **Cuándo y dónde:** 3 dic 2026. Un fundador lo hizo en su iPhone, con la build de `main` `6829d27` contra `juntia-dev`, servida en la red local por HTTPS, con un certificado de prueba. El escenario fue ficticio (decisión 32).
- **Respuesta literal de los fundadores:**

  > «ya hicimos la T077, mediana 7 s»

  A la pregunta del gestor de si es la mediana de los 10 gastos sin plan, y cuántos toques de más lleva el gasto con plan:

  > «Sí, y 1 toque más»

| Criterio | Resultado |
| --- | --- |
| Sin plan: mediana < 10 s | **7 s**: pasa |
| Con plan: como mucho un toque más | **1 toque más**: pasa |

**Solo se registró lo que reportaron.** No mandaron los 15 tiempos uno por uno ni la mediana con plan: aquí no hay más cifras que esas.

La medición contra `juntia-dev` tiene algo más de latencia que producción. La mediana < 10 s de US-12 con uso real sigue en el nivel B (FR-055 de la 005; decisión 31.3).

### T078 · SC-006 (enmienda 32.5) · **pasa, con salvedad: no a ciegas**

- **Cuándo y dónde:** 3 dic 2026, en iPhone, con la misma build servida en la red local. Escenario ficticio «Cartagena»: presupuesto, gastos de los dos, un gasto pagado por completo con la meta compartida «Viajes» (Q24) y una «Diferencia en este plan» distinta de cero.
- **Respuesta literal de Alejandro, por los dos fundadores:**

  > «todo sí, la diferencia es informativa, no deuda, no a ciegas»

| Pregunta | Resultado |
| --- | --- |
| 1. El total | Bien, los dos |
| 2. El presupuesto | Bien, los dos |
| 3. «Quién pagó», con la línea «Pagado con la meta Viajes» | Bien, los dos |
| 4. La «Diferencia en este plan» | Bien. La leyeron como informativa, no como una deuda: F127-24 no se activa |

- **Salvedad: no a ciegas.** Habían recorrido la app antes de responder. SC-006 pasa con esa salvedad.
- La prueba a ciegas con un plan real queda en la revalidación del nivel B (decisión 32.5; 005, `evidence.md`, «Revalidación con datos reales (decisión 32.3)»).
- Sin cifras.

## 3. FR-040a · **implementada**

- **Qué:** la tarjeta del plan en curso en Inicio, con D1 y D3.
- **Dónde:** T068, PR #137, merge `1122895` (3 dic 2026).
- **Gate:**
  - GO definitivo de GPT en la ronda 3, sobre `15b550f` (se transmitió en el chat);
  - la aprobación de los fundadores de las pantallas antes del merge («Sí, aprobadas»);
  - CI en verde: run 47045254704 **(CI)**.

## 4. Cierre de T068 (F136-9)

### `[V]` (I) del comp 12 (`design-comps.md`)

Todas quedan cerradas, con datos de prueba.

| `[V]` | Evidencia | Fuente |
| --- | --- | --- |
| Pantallas bajas | La prueba de axe y de posición a 390×667 (`tests/a11y/home-plan.a11y.ts`) | (CI) run 47045254704 |
| | Las 12 capturas de T068 | (local) |
| | La parte (D) sigue con V4 en el nivel B (D8) | — |
| Una sola función | `suggest.test.ts` y `model.test.ts` (D-10 y D-10b), y la prueba D-10c de `home-plan.a11y.ts`, con las dos sesiones | (CI) |
| Total compartido | D-10b y D-10c. La prueba revisa los cuerpos **originales** de las respuestas de Inicio (HTML y RSC) de Sara y de Tomás, en Yo y en Nosotros: en ninguna aparecen el plan personal, el gasto privado, sus ids ni su importe del otro | (CI) |
| Cambio de día | Las pruebas de medianoche de D-10 (`suggest.test.ts`, research R19). La tarjeta se calcula en el servidor en cada visita | (CI) |
| Lectores de pantalla | El nombre accesible igual al texto visible, en `outing-card.test.tsx` y `home-plan.a11y.ts` | (CI) |
| | VoiceOver y TalkBack siguen en (D), con V5 y en el nivel C | — |
| Contraste no textual | El ícono sobre el tinte, con los valores de `src/styles/tokens.css`. En claro: 5,66 (Agua), 5,22 (Adobe), 5,77 (Malva polvo) y 5,46 (Piedra). En oscuro: 7,23, 6,95, 7,60 y 7,09. Todos ≥ 3:1 | **(cálculo)**, al cerrar T068 y fuera de la CI. En el #137 no se registró ninguna medición |
| Continuidad `plan-photo-{id}` | La prueba D4 de `home-plan.a11y.ts`, desde Inicio (a 390×844, 390×667 y 1440) y desde la lista, con y sin movimiento reducido (580 ms y 120 ms) | (CI) |
| | Las vueltas con el «atrás» del navegador (D7) y con «Volver» a Inicio (D9) no animan: son limitaciones aceptadas, no `[V]` | — |

El texto al 200 % de la tarjeta («crece en alto, el nombre en dos líneas y las cifras completas») es una prueba `@sweep`. Por la decisión 21, no corre en la pasada del PR: se corrió **a mano, contra `juntia-dev` (local)**, y no está en el run 47045254704.

### INP y CLS de Inicio, la lista y el detalle

- **Fuentes:** la prueba «CLS = 0 en las cargas y en las navegaciones; INP ≤ 200 ms» de `home-plan.a11y.ts` pasa en el run 47045254704 **(CI)**. Las cifras de esta tabla son de la misma prueba, corrida **a mano contra `juntia-dev`** (local, 2 dic 2026), con y sin los grupos de D6. Es **laboratorio, no p75**.
- **Método del INP (F137-6):** cada toque tiene que dejar al menos una entrada `event` con `interactionId` > 0. Si no deja ninguna, tiene que constar como interacción, y se anota «< 16 ms» (el mínimo de `durationThreshold`). Entre paréntesis: entradas `event` válidas / interacciones que contó el navegador.

| Paso | CLS con grupos | INP con grupos | CLS sin grupos | INP sin grupos |
| --- | --- | --- | --- | --- |
| Inicio · carga · 390×844 | 0 | — | 0 | — |
| Inicio → detalle · 390×844 | 0 | 16 ms (3/1) | 0 | 24 ms (3/1) |
| lista · carga · 390×844 | 0 | — | 0 | — |
| lista → detalle · 390×844 | 0 | 16 ms (3/1) | 0 | 24 ms (3/1) |
| detalle · carga · 390×844 | 0 | — | 0 | — |
| Inicio · carga · 1440×900 | 0 | — | 0 | — |
| Inicio → detalle · 1440×900 | 0 | 16 ms (3/1) | 0 | 24 ms (3/1) |
| lista · carga · 1440×900 | 0 | — | 0 | — |
| lista → detalle · 1440×900 | 0 | < 16 ms (0/1) | 0 | 16 ms (3/1) |
| detalle · carga · 1440×900 | 0 | — | 0 | — |

Umbrales: CLS = 0 (maestro §15.7) e INP ≤ 200 ms (DEC-V04). Todo dentro.

Esta medición es de la prueba E2E, sin la red lenta del laboratorio. El CLS de las mismas rutas con CPU 6× y red lenta es el de T076, arriba.

## 5. Trazabilidad final (Anexo B)

| Criterio | Tareas | Estado |
| --- | --- | --- |
| SC-001 | T013 | Pasa (V4 en el gate de T045, CI) |
| SC-002 | T009 | Pasa (V2 y V6 en el gate de T045, CI) |
| SC-003 | T077, T079 | **Pasa según lo reportado**: mediana 7 s sin plan y 1 toque más con plan. Solo esas cifras |
| SC-004 | T008 | Pasa (V5 en el gate de T045, CI) |
| SC-005 | — | **Trasladado** (P-1 d) |
| SC-006 | T078, T079 | **Pasa con salvedad: no a ciegas.** Escenario ficticio (32.5). La prueba a ciegas con datos reales queda en el nivel B |
| SC-007 · sin scroll horizontal | T070 | **Pasa.** `noHorizontalScroll` (`tests/a11y/outings.a11y.ts:14-23`) a 360, 390, 430, 1024 y 1440, sobre la lista, el detalle y sus estados, en claro y en oscuro: job `a11y-session` del run 46813703770 sobre `a4b59fa` (gate de T075, CI), 131 pasaron |
| SC-007 · CLS = 0 | T071, T076, T079 | **Rojo por excepción aprobada**, solo en este componente: la ampliación de la 26.1 a Planes y a Actividad (3 dic 2026), con CLS ≤ 0,0004 y solo por fuentes tardías. De 9 tramos medidos, 6 pasaron y 3 fallaron. No medido en WebKit ni Firefox |
| FR-040a | T067, T068 | **Implementada** (#137, `1122895`) |
| ADR-015 V1–V8 | T001, T005, T007–T009, T011, T013, T014; evidencia definitiva T045 | Pasan en el gate (run 46813178156), con la desviación de T045 ratificada |
| Validación del quickstart §2 (FR-071) | T073 | **Hecha, con salvedad de evidencia.** Se validó sobre `1db28eb` (commit 20 de 39 del #130): `verify`, `e2e:dev` completo con 41/41 y axe 131/131, y 52 capturas comparadas con los comps 10a y 10b. Sobre el HEAD final `a4b59fa` no consta ni un `e2e:dev` completo ni una recaptura; lo mergeado lo cubre la CI del gate de T075 (run 46813703770), en verde: `e2e` con 45 pruebas y `a11y-session` con 131, elegidas por área (`contracts/ci.md`). Las capturas posteriores a F130-8…17 no se rehicieron; los fundadores recorrieron las pantallas de Planes en `main` en T078. **Ratificado por los fundadores (3 dic 2026): «Ratificar equivalencia (Recomendado)»**: la CI final y ese recorrido equivalen a la validación sobre el HEAD final, sin recapturar |
| Validación del quickstart §1 | T043 | **Hecha por equivalencia ratificada.** Consta en el #128, sección «Validación local contra `juntia-dev` (T043…)», pero sin el conjunto completo en verde que exige la tarea: la integración completa dio 194 pasadas y 10 fallidas, y tras el arreglo solo se repitieron `outings` y `concurrency` (29/29). El gate de T045 (run 46813178156) sí pasó entero. **Ratificado por los fundadores (3 dic 2026): «Ratificar equivalencia (Recomendado)»**: el gate completo equivale a la validación local, sin repetirla |

**Condición de T079.** La spec se declara aceptada si se cumplen SC-003, SC-006 y SC-007, o con una excepción autorizada expresamente por los fundadores.

- **Sin salvedad:** SC-003, según lo reportado.
- **Con salvedad:** SC-006 (no a ciegas).
- **Por excepción expresa:** SC-007, solo en su componente de CLS (la ampliación de la 26.1, CLS ≤ 0,0004). La parte de SC-007 sin scroll horizontal pasa sin excepción (T070).

### Declaración de aceptación · **Planes, aceptada con salvedades (3 dic 2026)**

Los fundadores la declararon con las cifras correctas de T076: 9 tramos medidos, 6 pasaron y 3 fallaron. Su respuesta literal:

> «Sí, aceptada con salvedades (Recomendado)»

Las salvedades:

- **SC-006 no fue a ciegas.** La prueba con datos reales queda en el nivel B (32.5).
- **SC-007 se cumple por excepción:** la ampliación de la 26.1 a Planes y a Actividad.
- **Las `[V]` (D) del comp 12 siguen pendientes,** en los niveles B y C.

**Sigue pendiente, fuera de esta spec:**

- las `[V]` (D) del comp 12 (V4 en el nivel B; V5 y Android en el nivel C);
- la observación (U) del comp 12, «Dos planes en curso» (`design-comps.md`): si las parejas esperan ver los dos. Queda para el nivel B, **sin obligación de implementar una segunda tarjeta**;
- la revalidación de SC-006 con datos reales en el nivel B (32.5);
- la revisión de la 26.1 y su ampliación con D-01, después de MVP-1.

## 6. Después de la aceptación · «Ver todos los planes» en Inicio (lote de UX de diciembre, PR #165)

- **Qué:** debajo de la tarjeta del plan en curso, en sus cuatro sitios, un enlace de texto, «Ver todos los planes», hacia la lista que ya existe (Actividad › Planes, D6). Lo pidieron los fundadores porque la lista «se siente escondida».
- **Encaje:** no añade destinos a la navegación (maestro 28.8 y §15.3). La tarjeta sigue siendo un solo enlace; el nuevo va fuera de ella, con el estilo de «Ver todas» de la pila de metas.
- **Qué es:** una propuesta `[P]` **fuera del comp 12**, que no la cubre ni la prohíbe. Por el maestro §15.9, una propuesta visual se aprueba viendo la pantalla construida en la revisión del PR.
- **Aprobación:** Alejandro, el 9 de diciembre de 2026, sobre las capturas a 390 y 1440, en claro y oscuro, transmitida por el gestor. Su respuesta literal:

  > «Lo apruebo»

### Revisión de la `[V]` «Pantallas bajas» del comp 12: el umbral sube de 740 a 810 px

La `[V]` de pantallas bajas del comp 12 se revisa con el umbral nuevo.

**Por qué.** El enlace mide 44 px (`min-h-11`) y va pegado debajo de la tarjeta. Entre el enlace y «Anotar gasto» queda el `gap-6` (24 px) de Inicio. El umbral de 740 px se había calculado con la tarjeta sola y con las medidas del comp, que no coinciden con el código: el hueco es de 24 px y no de 12, y «Anotar gasto» mide 102 px a 390, con «Monto y categoría» en dos líneas, y no 95. Las dos primeras cuentas de esta sección eran erróneas: la del comp, y una local que se quedó corta frente a los datos sembrados.

**Medición en CI (la que decide).** El gate completo sobre `c755a4a` (run 48242863818, a11y-session, claro y oscuro) falló en la comprobación de 390×740 en Nosotros, con la pareja y el plan de `seedPlans`:

> «Expected: <= 666, Received: 696.671875»

El borde inferior de «Anotar gasto» queda en **696,7 px**, 30,7 px por debajo del borde superior de la barra (740 − 74 = 666). Con la tarjeta en `before`, ese borde no depende del alto de la pantalla.

**Medición local de apoyo.** **(local)**, 9 dic 2026, Chromium a 390 px. Una página interna temporal, que no se commiteó, con `HomeHeader` y `HomeView` o `CoupleHomeView` reales y los datos dorados de octubre. Esos datos dan 24 px menos que la siembra de CI en Nosotros, así que sirven para comparar variantes, no como cifra absoluta.

Borde inferior de «Anotar gasto», con el enlace:

| Variante | Local | Estimado con la siembra de CI (+24) |
| --- | --- | --- |
| Nosotros | 673 px | **696,7 px (medido en CI)** |
| Yo con la pareja | 562 px | ≈ 586 px |
| Yo con la línea de lo apartado (metas) | 651 px | ≈ 675 px |
| Yo sin pareja | 506 px | ≈ 530 px |

**Aprobación del umbral.** Es una modificación del `[P]` del comp 12 («menos de 740 px»). Alejandro la aprobó el 9 de diciembre de 2026, después de ver la medida del CI. La transmitió el gestor. Su respuesta literal:

> «810 px (Recomendado)»

Esta aprobación sustituye a la anterior, del mismo día, para 784 px, que se había dado con una medición local que se quedó corta. Aquella respuesta literal fue «Sí, 784 px (Recomendado)».

**Decisión.** El umbral sube a **810 px de alto útil** (`max-height: 809px`, en `outing-card.tsx` y en `plan-morph.tsx`, que repite la media query). La cuenta: 696,7 + 74 (la barra) + ≈ 37 de holgura, la que el diseño tenía en su umbral sin el enlace. Da 807,7, que se redondea a 810.

Holgura sobre la barra con la tarjeta en `before`:

| Variante | A 810 px | A 844 px |
| --- | --- | --- |
| Nosotros (CI) | 39,3 px | 73,3 px |
| Yo con la línea de lo apartado (estimado) | ≈ 61 px | ≈ 95 px |
| Yo con la pareja (estimado) | ≈ 150 px | ≈ 184 px |

A 809 px la tarjeta ya va después de «Anotar gasto». A 844 px (390×844, el tamaño del comp) sigue antes, con todo dentro. Los presupuestos y las aserciones no cambian.

**Prueba.** `home-plan.a11y.ts` (`atThreshold`) comprueba, en Nosotros y en Yo, que a 390×810 la tarjeta va antes y a 390×809 después, y que en los dos casos «Anotar gasto» queda entero por encima de la barra. Corre en CI.

**Fuera de la medición:**
- **«Por confirmar»** (`{pending}`, que va encima del sitio `before`): ni las mediciones ni la prueba lo siembran. Con ese módulo, «Anotar gasto» baja tanto como mida el módulo, con el enlace o sin él, como ya pasaba antes del lote.
- **Las metas en Yo:** en la prueba no hay metas de Sara.
- **El iPhone real:** la comprobación sigue con V4, en el nivel B (D8).

### Pendientes no bloqueantes (revisión de GPT del #165)

- **Inicio con todo a la vez.** Validar Inicio con un plan en curso, «Por confirmar» y metas visibles al mismo tiempo, a 390 px. La posición de «Anotar gasto» frente a la barra y el orden de foco no están cubiertos por ninguna prueba ni medición con los tres módulos juntos. Va al nivel B, con datos reales.
- **El atrás desde las archivadas.** El retorno con el «atrás» del navegador desde una meta que se abrió en las filas de metas archivadas de Metas. Esas filas llevan `data-goal-return`, pero no recuerdan un origen al tocarlas: hoy el foco vuelve con × o Escape, no con el atrás. Hay que confirmarlo y decidir si se iguala a la tarjeta.
- **Conciliar el umbral de 810 px en los documentos que todavía dicen 740.** Son el maestro 27.17 (comp 12), `spec.md:384` y `tasks.md:596`. Va en el próximo cierre documental.
- **Backlog (M3 de la revisión del gestor del #165).** Si se llama a `rememberOrigin` mientras la visita montada es de otra meta, el origen queda sin visita, porque solo se ata a la visita de su misma meta. Hoy no ocurre: la × y Escape siempre cierran la meta montada.

### Cierre documental del #165 (9 de diciembre de 2026)

**GO técnico definitivo** de la revisión de GPT sobre `4d95086` (gate [run 48324514666](https://github.com/flashwp3-ctrl/juntia/actions/runs/48324514666)). Merge de #165 por flashwp3-ctrl el 9 de diciembre de 2026: `cdedd56` (padres `e254f42` y `4d95086`), con el árbol idéntico al HEAD aprobado. El despliegue de Vercel quedó en success.

**El umbral de 810 px, conciliado** (M4 de la ronda 2 de GPT). La lista de arriba se conserva como estaba; este es su estado:

- **Maestro 27.17:** una nota al final de la fila y el texto literal de las dos aprobaciones, debajo de la tabla de la decisión 27. El «menos de 740 px» de la fila se conserva como el umbral aprobado el 2 de diciembre de 2026.
- **`spec.md`** («Aprobación del comp 12») y **`tasks.md`** (T068): una adenda con 810 px y un puntero a esta sección, sin borrar los 740 px.
- `design-comps.md` ya decía 810 px desde el #165.

**El backlog que GPT aceptó en su GO**, sin implementarlo y sin bloquear nada:

| Punto | Qué es | Dónde queda |
| --- | --- | --- |
| **M3** · `rememberOrigin` con la visita de otra meta | Si se llama mientras la visita montada es de otra meta, el origen queda sin visita. Hoy no ocurre: la × y Escape siempre cierran la meta montada | Backlog; se retoma si un cambio permite cerrar una meta que no es la montada |
| **Inicio con todo a la vez** | Inicio con un plan en curso, «Por confirmar» y metas visibles al mismo tiempo, a 390 px: la posición de «Anotar gasto» frente a la barra y el orden de foco | **Nivel B**, con datos reales |
| **El atrás desde las metas archivadas** | El retorno con el «atrás» del navegador desde una meta abierta en las filas de archivadas, que no recuerdan un origen | Backlog: confirmarlo y decidir si se iguala a la tarjeta |

**Desviación de forma: el prefijo del commit `c755a4a`.** Ese commit del #165 quedó con el prefijo `style(ux):`, que `docs/CONVENTIONS.md` B.4 no admite (solo `feat:`, `fix:`, `chore:`, `docs:` y `test:`). GPT pidió corregirlo en el mensaje del squash, pero el repositorio no permite squash (solo merge commit), así que no se pudo corregir sin reescribir la historia. Alejandro eligió el merge normal (literal: «Merge normal (Recomendado)»). El commit queda como está y esta nota es su registro, como en otras correcciones de historia que no se reescriben (maestro, decisión 13).
