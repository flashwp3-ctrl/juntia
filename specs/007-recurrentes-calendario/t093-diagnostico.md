# T093 · Diagnóstico del rendimiento de «Por confirmar», su contador, el módulo de Inicio y su descarte

**Estado: borrador de la fase 1 (sin `juntia-dev`).** Las hipótesis y el protocolo están escritos; los resultados de la fase 2 están pendientes de la autorización de un fundador. Este documento no elige ninguna solución.

PR independiente aprobado por Alejandro el 8 de diciembre de 2026 (literal: «Sí, después de B2»). Va después de B2 y antes del cierre de la 007 (`tasks.md`, T093 y «Cierre de B»; maestro, 29.19).

## 1. Alcance y límites

Este PR **empieza por el diagnóstico**, con evidencia cuantitativa y una comparación reproducible contra D-8. **No compromete de antemano una solución de arquitectura.** No sube timeouts, no introduce topes funcionales, no cambia presupuestos y no amplía la caché para ocultar el problema. No adelanta Atajos.

**No se corrige aquí, y sigue abierto como estaba:**
- la condición histórica por versión en `load.ts` y `pending-model.ts`;
- T019 (`SQLSTATE 57014`);
- T117;
- T099, con la guardia operativa activa;
- T050.

El código del PR se limita a una herramienta de laboratorio: el modo `--explain` de `scripts/dev-target/seed-volume-d8.mjs`. No toca la aplicación, las migraciones ni el esquema.

## 2. Lo que ya se sabe

### 2.1 La medición aceptada (B2, #161)

Es una medición de laboratorio SQL: Sara, con D-8 y 3 repeticiones. No es un p75 ni valida el rendimiento en el navegador.

| Lectura | Yo | Nosotros |
| --- | --- | --- |
| `home_pending_module` | 5,90 s | 1,18 s |
| `recurring_pending_counts` | 5,83 s | 1,18 s |
| Una página de «Por confirmar» (31) | 4,64 s | 1,19 s |
| Calendario de dos meses | 0,54 s | 0,13 s |
| `recurring_expense_total` | 0,29 s | 0,08 s |
| `dismiss_home_pending('me')` | 12,2 s, con 964 entradas y un jsonb de unos 110 KB | — |

### 2.2 La cadena de llamadas (del código)

Las cuatro lecturas lentas comparten un único núcleo: `public.recurring_occurrences_between` (migración `20261203120200`, líneas 139–222).

- **`recurring_pending(ctx, …, limit)`** llama al núcleo con `p_from = null` y `p_to = greatest(hoy, max(planned_date))`, es decir, **toda la historia** del contexto. Después filtra `state = 'pending'`, aplica el cursor y el `limit`.
  - Como la función lleva `set search_path = ''`, PostgreSQL no la puede insertar en línea: el núcleo es un `Function Scan` opaco.
  - Por eso el filtro, el cursor y el `limit` no bajan al núcleo. **Una página de 31 filas cuesta lo mismo que la lista entera**, y cada «Cargar más» vuelve a calcular toda la historia.
- **`recurring_pending_counts('me')`** cuenta `recurring_pending('me')` **y** `recurring_pending('us')`: hace dos evaluaciones completas. En Nosotros hace una.
- **`home_pending_module('me')`** hace lo mismo que el contador: `recurring_pending('me')` más `recurring_pending('us')`. Después arma `entries`, `own`, `couple` y `show`. Este último compara cada entrada con el conjunto guardado mediante `@>`.
- **`dismiss_home_pending('me', entries)`** llama a `home_pending_module('me')`, calcula la intersección y hace el upsert. Después **vuelve a llamar** a `home_pending_module('me')` para devolver el módulo. En total son **cuatro evaluaciones completas**: Yo, Nosotros, Yo y Nosotros.

**Por página de la aplicación** (`src/features/recurrences/pending-load.ts` y las páginas que lo usan):

| Página | Lecturas | Evaluaciones completas del núcleo |
| --- | --- | --- |
| Inicio, Yo | `home_pending_module('me')` | 2 (Yo y Nosotros) |
| «Por confirmar», Yo | la página (`recurring_pending('me', 31)`), en paralelo con `recurring_pending_counts('me')` y con la lista de reglas | 3 (Yo, Yo y Nosotros), más una ventana corta por regla en la lista |
| «Cargar más», Yo | `recurring_pending('me', cursor, 31)` | 1 por página |
| `/plan`, resumen | `recurring_pending_counts('me')` y `recurring_pending_counts('us')` | 3 (Yo, Nosotros y Nosotros) |
| Descartar el módulo | `dismiss_home_pending('me')` | 4 |

### 2.3 El modelo de coste que sale de D-8 (cuantitativo, sin `juntia-dev`)

Las posiciones pasadas de cada contexto salen del generador puro (`volumeD8Plan`, con hoy = 2026-12-08). Con ellas, la medición aceptada da un coste casi constante **por instancia del calendario dentro del rango**:

| Contexto | Posiciones pasadas (filas en rango de `recurring_pending`) | Pendientes | Tiempo de `recurring_pending` | ms por fila en rango |
| --- | --- | --- | --- | --- |
| Yo, Sara | 1096 (16 mensuales: 389; 2 semanales: 208; 2 quincenales: 98; la D-3 diaria: 401) | 774 | 4,64 s | **4,2** |
| Nosotros | 267 (9 mensuales: 218; 1 quincenal: 49) | 190 | 1,19 s | **4,5** |
| Calendario de dos meses, Yo | unas 120 (dic. y ene.) | — | 0,54 s | **4,5** |
| Calendario de dos meses, Nosotros | unas 22 | — | 0,13 s | 5,9 (pesa el coste fijo) |

774 + 190 = 964: coincide con las entradas del descarte.

**Lo que se deduce, y la fase 2 debe confirmar:**
1. **El coste es lineal en las filas dentro del rango del núcleo, a unos 4–5 ms por fila, igual en los dos contextos.** No depende de que la fila sea propia o compartida. Tampoco de que sea pasada o futura: las filas del calendario son casi todas futuras y sin vínculo, y cuestan lo mismo. Por eso el coste dominante **no es** el recorrido de cadenas ni los vínculos, que solo existen en las filas con hechos.
2. **Generar el calendario no es el problema.** En el calendario de dos meses, `recurring_positions` genera igual todas las posiciones desde la primera (≈ 1150 en Yo), porque `p_from` solo se aplica después, en `inrange`. Aun así, toda la lectura cuesta 0,54 s.
3. **Por qué Yo cuesta unas 5 veces lo de Nosotros:**
   - Sara tiene 4,1 veces más filas: 1096 contra 267. La D-3 diaria y las dos semanales suman 609.
   - En Yo, `home_pending_module` y el contador **también** calculan Nosotros: 4,64 + 1,18 = 5,82 s, contra los 5,83–5,90 medidos.
   - 4,1 × (5,82 / 4,64) ≈ 4,9.
4. **El descarte cuesta dos veces el módulo:** 2 × 5,9 = 11,8 s, contra los 12,2 medidos. Si es así, el jsonb de 110 KB y su comparación aportan menos de medio segundo. A confirmar con la parte C.

4–5 ms por fila es un coste muy alto: equivale a recorrer miles de filas o a llamar miles de veces a una función por cada fila. Eso es lo que hay que localizar.

## 3. Hipótesis

Cada hipótesis dice qué la confirmaría o la descartaría en el protocolo (§4). Ninguna está confirmada.

| # | Hipótesis | Firma esperada si es cierta | Qué la descarta |
| --- | --- | --- | --- |
| H1 | **Una subconsulta correlacionada por fila en rango** domina el coste. Las candidatas, todas por fila de `inrange`: el `exists(… pauses …)` del `case` (la CTE `pauses` se inserta en línea, porque se usa una sola vez; incluye una unión con `rules` y un lateral sobre `goal_status_events`); el `max(version_no)` del `join` con `recurring_rule_versions`; y el `left join eff2` | En el plan (A o B), un `SubPlan` o un lado interior de *nested loop* con `loops` ≈ filas en rango (1096 en Yo) y varios ms por iteración | Ningún nodo con `loops` ≈ filas en rango concentra el tiempo |
| H2 | **El coste de la RLS anidada por fila.** Leer `recurring_rule_versions`, `recurring_occurrences` o `recurring_occurrence_links` evalúa un `EXISTS` sobre la tabla madre, que a su vez evalúa la RLS de `recurring_rules`: `owner_user_id = auth.uid() or is_couple_member(group_id)`. `is_couple_member` es `security definer` con `set search_path` y llama a `current_uid()`, que también lleva `set`: dos cambios de contexto de ajustes por llamada, y no se puede insertar en línea. Si la RLS se evalúa sobre filas de **todas** las parejas de `juntia-dev` (hay datos de otras pruebas), el coste crece con la tabla entera, no con los datos de Sara | La parte C sin RLS (como dueño) es varias veces más rápida por fila; el plan A muestra `SubPlan` de las políticas con `loops` grandes; el coste crece con las filas totales de la tabla (sección de contexto), no con las de Sara | Sin RLS el tiempo por fila casi no cambia |
| H3 | **Un recorrido secuencial por fila.** Un *join* que el planificador resuelve con `Seq Scan`, con la tabla completa por cada fila en rango, por malas estimaciones: el núcleo es un `Function Scan` estimado en 1000 filas, y `inrange` es una CTE materializada sin estadísticas | `Seq Scan` dentro de un *nested loop* con `loops` ≈ filas en rango y `Rows Removed by Filter` grande | Todos los accesos por fila son `Index Scan` con pocas filas |
| H4 | **Faltan índices.** Revisado en el código, las búsquedas por fila tienen índice: `recurring_rule_versions(rule_id, version_no)`, su clave primaria; `recurring_occurrences(rule_id, position)`; `recurring_occurrence_links(occurrence_id) where superseded_at is null`; `transactions(restored_from_transaction_id)`; `goal_status_events(goal_id, goal_version)`; `goal_ledger_entries(voids_entry_id)`. **Es poco probable**, salvo que H3 muestre que el planificador no los usa | `Seq Scan` en una tabla con un predicado selectivo sin índice | Los planes usan índices en todos los accesos por fila |
| H5 | **Las cadenas.** El CTE recursivo `chain`, con su subconsulta `order by created_at, id limit 1` sobre `transactions`, recorre la tabla por cada vínculo privado | Un nodo de `chain` con tiempo alto, solo en Yo | **El modelo de §2.3 ya la hace improbable como causa dominante:** las filas futuras sin vínculo cuestan lo mismo |
| H6 | **El coste fijo por llamada:** planificar y preparar el cuerpo SQL del núcleo en cada llamada (PostgreSQL 17 no guarda el plan de una función SQL entre consultas; en #147 la planificación de la vista costó 67–118 ms) | `between_llamada_vacia` (una regla inexistente) tarda decenas o cientos de ms | La llamada vacía tarda unos pocos ms |
| H7 | **El jsonb de `home_dismissals`:** `show` compara cada entrada con el conjunto guardado (`not ack @> jsonb_build_array(e)`), con un costo de n × m (964 × 964); y el valor de 110 KB, guardado en TOAST, podría descomprimirse una vez por comparación. La intersección del descarte también es de n × m | `home_pending_module_me_con_descartes` − `home_pending_module_me` ≫ 0,5 s; `show_en_memoria` e `interseccion_en_memoria` del orden de segundos; o mucho más lento con el valor leído de la tabla que en memoria (descompresión repetida) | La diferencia antes y después del descarte es menor que el ruido; el descarte ≈ 2 × módulo |
| H8 | **El trabajo repetido entre lecturas:** el contador y el módulo en Yo recalculan Nosotros; el descarte evalúa el módulo dos veces; «Por confirmar» calcula Yo dos veces (la página y el contador); cada página recalcula toda la historia | Ya está demostrado en el código (§2.2). La parte C mide su peso: `counts_me` ≈ `pending_me` + `pending_us` | — (no es una causa del coste por fila, sino un multiplicador) |
| H9 | **La instancia:** `juntia-dev` es Nano, comparte CPU y ya agotó su presupuesto de Disk IO el 5 dic (P8). Las cifras absolutas pueden estar infladas | `BUFFERS` con muchas lecturas (`read`) en vez de aciertos (`hit`); mucha varianza entre repeticiones | `shared hit` casi total y repeticiones estables: entonces el coste es CPU de las consultas |

## 4. Protocolo de medición reproducible (fase 2, en `juntia-dev`)

**No se corre sin la autorización de un fundador**, que pide el gestor.

### 4.1 Condiciones previas
- **P8.** Un fundador confirma en el panel de Supabase que el Disk IO de `juntia-dev` está recuperado.
- **El candado** de `juntia-dev` está libre: el script lo toma con `runInSession`. Una sola sesión a la vez.
- **P5.** Ninguna corrida usa más de 2 workers; este protocolo no lanza Playwright ni Vitest contra `juntia-dev`.
- **Los puertos 3400 y 3500 están libres** y no queda ningún proceso huérfano. Se comprueba antes, aunque este protocolo no levanta la aplicación.
- El `.env.test` de un fundador existe.
- Están definidas `JUNTIA_VOLUME_PASSWORD` (solo para crear las cuentas) y `JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S` (para la limpieza).

### 4.2 Pasos

| Paso | Comando | Qué escribe | Duración estimada |
| --- | --- | --- | --- |
| 0 | `node scripts/dev-target/seed-volume-d8.mjs --plan` | Nada: sin red | segundos |
| 1. Siembra D-8 de nuevo (la limpieza de B2 la dejó en 0) | `node scripts/dev-target/seed-volume-d8.mjs` | Las 2 cuentas de siembra y lo que da `--plan`; se detiene si el recuento no cuadra | 15–30 min (sin medición previa; la de B2 no registró su duración) |
| 2. Línea base reproducible | `node scripts/dev-target/seed-volume-d8.mjs --measure --repeats=3` | 1 fila en `home_dismissals` (el descarte de Sara) | unos 3 min |
| 3. Diagnóstico | `node scripts/dev-target/seed-volume-d8.mjs --explain --repeats=5` | **Nada:** cada parte va dentro de `begin … rollback` | unos 10 min |
| 4. Limpieza | `node scripts/dev-target/seed-volume-d8.mjs --cleanup` | Borra las 2 cuentas con el borrado administrativo de la 005 (corregido en B2, en `main`) | unos 60 min (B2: de 16:05 a 17:06) |
| 5. Verificación en cero | consulta de solo lectura (§4.5) | Nada | segundos |

**Total: entre 1,5 y 2 horas**, la mayor parte en la limpieza.

**Comparación con D-8.** Si en el paso 2 alguna lectura difiere más de un 25 % de la tabla de §2.1, se anota y se para para decidir antes del paso 3: el ruido de la instancia (H9) invalidaría la comparación. Como D-8 depende de la fecha, se anotan las filas por contexto de ese día. **La métrica comparable entre corridas es «ms por fila en rango»**, no el tiempo absoluto. Esa misma línea base (pasos 1 y 2 con la misma rama y la misma fecha de la semilla) es la que se repetirá para comparar el antes y el después de cualquier solución.

### 4.3 Lo que corre `--explain` (`volumeD8ExplainSql`, en `scripts/dev-target/volume-d8.mjs`)

Cada parte es un guion de psql aparte: si una falla, las demás siguen. Toda la salida va al directorio temporal del sistema, fuera del repositorio. Al PR solo pasan las cifras y los extractos de los planes.

| Parte | Rol | Qué mide | Hipótesis |
| --- | --- | --- | --- |
| Contexto | Dueño, solo lectura | La versión; `jit`, `work_mem`, `plan_cache_mode` y demás ajustes; si `auto_explain` está cargado; el rol y si salta la RLS; los dueños de las tablas; las filas de cada tabla que recorren las lecturas (las de toda la base, no solo D-8) | H2, H9 |
| A. Planes reales anidados | `authenticated` con los claims de Sara, **con la RLS** | `auto_explain` con `log_analyze`, `log_buffers`, `log_timing` y `log_nested_statements`, en NOTICE y con `log_min_duration = 5 ms`, sobre: una página de `recurring_pending` en Yo y en Nosotros, `home_pending_module('me')` antes del descarte, `dismiss_home_pending('me')` y el módulo después. Es el plan **real** del cuerpo del núcleo dentro de cada función. **Si el rol no puede fijar `auto_explain.*` o el módulo no está cargado, esta parte falla o sale vacía** y la B la sustituye | H1, H3, H4, H5, H7 |
| B. Plan del cuerpo, sin RLS | Dueño, con los claims de Sara | `EXPLAIN (ANALYZE, BUFFERS, VERBOSE, SETTINGS)` del cuerpo del núcleo (`pg_get_functiondef`, con sus parámetros como `$1…$5`) como sentencia preparada **con plan genérico**, que es como PostgreSQL 17 planifica una función SQL: Yo y Nosotros con toda la historia, Yo con 60 días y el cuerpo de `home_pending_module('me')`. Lo prepara el dueño porque `authenticated` no tiene `usage` sobre `juntia_data` (C3) | H1, H3, H4; comparada con A, H2 |
| C. Tiempos y ablación | `authenticated` (Sara y Tomás) y dueño sin RLS | Mediana, mínimo y máximo de 5 repeticiones, con las filas o los bytes de: el núcleo en Yo y en Nosotros (toda la historia y 60 días); una **llamada vacía** (el coste fijo); `recurring_pending` completo y su página; los contadores; el módulo en Yo y en Nosotros; **Tomás** en Yo (348 filas: el tercer punto de la recta de §2.3; la predicción lineal es de unos 1,5 s); y el núcleo y el módulo **sin RLS**. Después, el descarte desglosado: la intersección en memoria, el descarte completo, `show` en memoria y el módulo **con** el conjunto descartado | Todas; H6, H7, H8 |

**Qué se compara:**
- ms por fila en rango, en Yo, en Nosotros y con Tomás (¿es una recta?);
- 60 días contra la historia completa con la misma generación (¿el coste está en la generación o por fila?);
- la llamada vacía (el coste fijo);
- con RLS contra sin RLS (el peso de la RLS);
- el módulo antes y después del descarte, y la intersección y `show` en memoria (el peso del jsonb);
- en los planes, los nodos con más tiempo total (`actual time × loops`) y sus `loops`, y los buffers `hit` contra `read`.

### 4.4 Garantías del modo `--explain`
- Pasa por el mismo guardia de destino que el resto del script: **solo acepta `juntia-dev`** (`itfrhnadovezpahikuol`), antes de crear ningún cliente. Su prueba de unidad lo comprueba también para `explain`.
- Cada guion de medición termina en `rollback`. El descarte de la parte C escribe `home_dismissals` dentro de la transacción y se deshace. No hay DDL, `grant` ni `alter`. Los `set` son de sesión o locales a la transacción.
- Lo prueban las pruebas de unidad del bloque «T093, el diagnóstico (--explain)» de `tests/dev-target-volume-d8.test.ts`.

### 4.5 Limpieza y verificación en cero
La limpieza es el borrado administrativo de la 005 (`--cleanup`), que debe llegar a `verified`. Después, una consulta de solo lectura como dueño, la misma de B2, debe dar 0 en todo:
- las cuentas `volumen-*@seed.test` en `auth.users`;
- `signup_allowlist`;
- las invitaciones de su pareja;
- las versiones con nombre «Volumen D-8 · …»;
- `home_dismissals` de esas cuentas;
- los huérfanos sin autor.

Al terminar, el candado queda libre.

## 5. Resultados

*Pendiente de la fase 2.* Aquí irán la línea base (paso 2), la tabla de la parte C y, para cada hipótesis, «confirmada», «descartada» o «sin evidencia», con el extracto del plan que lo sostiene.

## 6. Opciones de solución

*Se redactan después de los resultados*, con sus compromisos, y la elección pasa por GPT y por los fundadores. Si una opción cambia el esquema o es difícil de revertir, va a un ADR antes de implementarse.

Por mandato de la revisión quedan **fuera** como sustituto del diagnóstico:
- subir los timeouts;
- topes funcionales en «Por confirmar» o en el módulo;
- cambiar los presupuestos;
- ampliar la caché.
