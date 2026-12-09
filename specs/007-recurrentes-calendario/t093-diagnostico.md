# T093 · Diagnóstico del rendimiento de «Por confirmar», su contador, el módulo de Inicio y su descarte

**Estado: diagnóstico hecho (fases 1 y 2).** La fase 2 se corrió en `juntia-dev` el 8 de diciembre de 2026, con la autorización de Alejandro (literal: «Sí, limpiando al final»). Los resultados están en §5 y las opciones en §6. **Este documento no implementa ninguna solución.** La dirección que aprobó GPT en su ronda 1 (O1, sin cerrar la forma) está en §6.1.

**En una frase:** en cada fila del calendario dentro del rango, el plan vuelve a recorrer **toda la tabla `transactions`**, con su RLS (`is_couple_member` por fila). La causa es un *nested loop* que el planificador elige porque estima mal las filas: 1096 recorridos × 518 movimientos en Yo, unos 4,3 ms por fila. Sin la RLS, la misma forma de plan cuesta 22 veces menos. Que el coste crezca con el tamaño de `transactions` es una **extrapolación** a partir del plan: solo se midió con 518 filas (§5.4).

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
- **P5.** Ninguna corrida usa más de 2 workers; este protocolo no lanza Playwright ni Vitest contra `juntia-dev`. **Una excepción:** la validación en la app del PR de la solución (§7.6) usa Playwright contra `juntia-dev`, con un solo navegador. La aprobó Alejandro el 9 de diciembre de 2026 (literal: «Script Playwright en dev (Recomendado)»).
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
| C. Tiempos y ablación | `authenticated` (Sara y Tomás) y dueño sin RLS | Mediana, mínimo y máximo de 5 repeticiones, con las filas o los bytes de: el núcleo en Yo y en Nosotros (toda la historia y 60 días); una **llamada vacía** (el coste fijo); `recurring_pending` completo y su página; los contadores; el módulo en Yo y en Nosotros; **Tomás** en Yo (348 filas: el tercer punto de la recta de §2.3; la predicción lineal es de unos 1,5 s); y el núcleo y el módulo **sin RLS**. Después, el descarte desglosado: la intersección en memoria, el descarte completo, `show` en memoria y el módulo **con** el conjunto descartado. **Desde la ronda 1 de GPT (F163-1)**, la parte C empieza fijando el conjunto reconocido **vacío** en Yo y en Nosotros con `dismiss_home_pending(contexto, '[]')`, dentro de la transacción, y exige `show = true`; tras descartar exige `show = false`. Si un estado no es el esperado, la parte C falla con su nombre | Todas; H6, H7, H8 |

**Qué se compara:**
- ms por fila en rango, en Yo, en Nosotros y con Tomás (¿es una recta?);
- 60 días contra la historia completa con la misma generación (¿el coste está en la generación o por fila?);
- la llamada vacía (el coste fijo);
- con RLS contra sin RLS (el peso de la RLS);
- el módulo antes y después del descarte, y la intersección y `show` en memoria (el peso del jsonb);
- en los planes, los nodos con más tiempo total (`actual time × loops`) y sus `loops`, y los buffers `hit` contra `read`.

### 4.4 Garantías del modo `--explain`
- Pasa por el mismo guardia de destino que el resto del script: **solo acepta `juntia-dev`** (`itfrhnadovezpahikuol`), antes de crear ningún cliente. Su prueba de unidad lo comprueba también para `explain`.
- Cada guion de medición termina en `rollback`. El descarte de la parte C escribe `home_dismissals` dentro de la transacción y se deshace. No hay DDL, `grant` ni `alter`. Todos los `set` son `set local`, dentro de la transacción, así que no se quedan en una conexión reutilizada por el pooler de sesión (revisión de #163, M-1).
- Fuera de esas transacciones, el script solo lee: busca las cuentas y la pareja. La fila de `profiles` se crea solo al sembrar (revisión de #163, I-1); antes también se creaba al medir y al diagnosticar, con `on conflict do nothing`, lo que habría podido romper el cero después de una limpieza parcial.
- Un estado 0 no basta para dar el diagnóstico por bueno (ronda 1 de GPT, F163-2). Si falta el resultado de la parte C, no es un objeto JSON o le falta una lectura obligatoria (medida las veces pedidas) o un estado obligatorio, el diagnóstico **no está completo**: devuelve el error y conserva lo ya obtenido. Si los tiempos están completos pero faltan los planes de A o de B, la salida dice «faltan planes: …», no «diagnóstico completo», en el registro, en `resumen.json` y en el resultado.
- **Endurecido en el PR de la solución** (menores 1–5 de la revisión del gestor sobre `9520181` y lo que añadió GPT):
  - **Coste y orden de los `emptyAck`, para quien compare corridas:** fijar el conjunto vacío cuesta, en cada contexto, dos evaluaciones del módulo (la que hace `dismiss_home_pending` para intersectar y la que devuelve): unos 14 s en total con D-8 antes de la solución, muy por debajo del `statement_timeout`. Corren antes de la primera lectura medida, así que **calientan la caché**: las lecturas de la parte C empiezan en caliente. Una corrida antigua (sin ellos) y una nueva no se comparan lectura a lectura en la primera repetición.
  - **La parte A también fija el estado del descarte:** empieza con el conjunto vacío (`ablacion_me_vacio`, con `show = true` exigido), y el descarte exige `show = false`. Antes, su «sin descartes» heredaba el estado guardado, como en la parte C.
  - **Un plan por marca:** las marcas de la parte A van con `\warn`, a stderr, intercaladas con los NOTICE de `auto_explain`; `planStatus` exige al menos un plan con `actual time=` después de cada marca de A y de B. Un NOTICE cualquiera ya no basta.
  - **El significado de cada valor:** los recuentos y bytes son enteros; la llamada vacía devuelve 0 y el resto más de 0; el conjunto vacío da `show = true` con entradas; la intersección en memoria encuentra las `entradas_me`; `show` en memoria da 0; y el descarte deja `show_despues = false`.
  - **El código de salida:** 0 solo con el diagnóstico completo; 2 con tiempos completos y algún plan de menos; error con la parte C ausente o inválida.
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

## 5. Resultados (fase 2, 8 de diciembre de 2026)

Una sola sesión en `juntia-dev`, con el candado y sin Playwright ni Vitest contra la base. Antes de empezar, los puertos 3400 y 3500 estaban libres y no quedaba ningún proceso huérfano de Juntia. No se tocó producción ni se lanzó CI. La salida de `juntia-dev` es laboratorio en la rama, no un p75 ni evidencia de CI.

**Ajustes de `juntia-dev`** (sección de contexto): PostgreSQL 17.11, `jit` apagado, `work_mem` de 2 MB, `max_parallel_workers_per_gather` 1. El rol de conexión (`postgres`) no es superusuario y tiene `bypassrls`; es dueño de las tablas de `juntia_data`. Su `statement_timeout` es de 120 s. Las filas de **toda** la base en ese momento, incluidas las de otras pruebas: `transactions` 518, `recurring_rules` 96, `recurring_occurrences` 506, `recurring_occurrence_links` 507, `group_members` 24.

### 5.1 Pasos y su resultado

| Paso | Resultado |
| --- | --- |
| 1. Siembra D-8 | El recuento sembrado cuadró tabla por tabla con `--plan`: 41 reglas, 500 instancias, 500 vínculos y 500 movimientos, 154 repartos, y 1041 auditorías y 1041 registros de idempotencia |
| 2. Línea base, `--measure --repeats=3` | Reproduce #161: todas las lecturas dentro del +5 %, muy por debajo del umbral de parada del 25 % (§5.2) |
| 3. `--explain --repeats=5`, primera corrida | **Falló en la parte C** por el `statement_timeout` de 120 s. Era un defecto de la herramienta: todas las lecturas iban en un solo bloque `do`, que cuenta como una sola sentencia. No escribió nada (`rollback`), pero el error cortó antes de guardar la salida, y se perdieron los planes de A y B de esa corrida. **Corrección** (en este PR): un bloque `do` por lectura, como en `--measure`, y la salida se guarda aunque una parte falle. **El timeout no se tocó** |
| 3. `--explain --repeats=5`, segunda corrida | Completa en 283 s: contexto, A (`auto_explain` sí funcionó con el rol `postgres`), B y C |
| 4 y 5. Limpieza y cero | **Hecha:** borrado administrativo de la 005 hasta la fase `verified` (unos 60 min), y el cero de solo lectura en todas las tablas; el candado quedó libre (§5.6) |

### 5.2 Línea base contra #161 (Sara; mediana de 3; ms)

| Lectura | Yo, #161 | Yo, ahora | Nosotros, #161 | Nosotros, ahora |
| --- | --- | --- | --- | --- |
| `home_pending_module` | 5 900 | 5 975 | 1 180 | 1 210 |
| `recurring_pending_counts` | 5 830 | 6 084 | 1 180 | 1 203 |
| Página de «Por confirmar» (31) | 4 640 | 4 751 | 1 190 | 1 196 |
| Calendario de dos meses | 540 | 549 | 130 | 126 |
| `recurring_expense_total` | 290 | 303 | 80 | 79 |
| `dismiss_home_pending('me')` | 12 200 (964 entradas) | 12 767 (964 entradas) | — | — |
| `home_dismissals` guardado | 109 896 bytes | 109 896 bytes | — | — |

### 5.3 Parte C: tiempos y ablación (mediana de 5; ms)

| Lectura | Filas o bytes | Con RLS (Sara) | Sin RLS (dueño) | ms por fila en rango |
| --- | --- | --- | --- | --- |
| Núcleo, Yo, toda la historia | 1096 filas | 4 737 | 210 | 4,32 (sin RLS: 0,19) |
| Núcleo, Nosotros, toda la historia | 267 filas | 1 213 | 72 | 4,54 |
| Núcleo, Yo, 60 días (con la misma generación) | 117 filas | 539 | 52 | 4,61 |
| Núcleo, Nosotros, 60 días | 22 filas | 132 | — | 6,0 (pesa el coste fijo) |
| **Tomás**, Yo, toda la historia | 348 filas | 1 670 | — | **4,80**; la predicción lineal de §2.3 era de unos 1,5 s |
| Llamada vacía (regla inexistente) | 0 | **6,6** | 3,9 | — |
| `recurring_pending('me')` completo | 774 pendientes | 4 780 | — | — |
| `recurring_pending('us')` completo | 190 pendientes | 1 219 | — | — |
| Página de «Por confirmar», Yo (31) | 31 | 4 779 (igual que la lista entera) | — | — |
| `recurring_pending_counts('me')` | — | 7 160; los 5 valores, en orden: 6 038, 7 321, 9 730, 7 160 y 5 958 | — | — |
| `recurring_pending_counts('us')` | — | 1 218 | — | — |
| `home_pending_module('me')`, al empezar la parte C (estado heredado, ver la nota) | 109 951 bytes | 6 129 | **362** | — |
| `home_pending_module('me')`, tras volver a descartar las 964 | 109 951 bytes | 6 103 | — | — |
| `home_pending_module('us')` | 21 632 bytes | 1 223 | — | — |
| Intersección del descarte, en memoria (964 × 964 con `@>`) | 964 | **79** | — | — |
| `show`, en memoria (964 × 964 con `@>`) | 0 sin reconocer | **79** | — | — |
| `dismiss_home_pending('me')` | 964 entradas | 12 271 | — | — |

**Nota sobre el descarte (corregida en la ronda 1 de GPT, F163-1).** 6 129 y 6 103 ms **no comparan dos estados distintos**. Al empezar la parte C, `home_dismissals` de Sara ya tenía guardado el descarte que la medición del paso 2 había hecho fuera de una transacción reversible. La primera fila no es, por tanto, «sin descartes»: es el mismo estado, o casi, que la segunda, y la diferencia de 26 ms no mide el peso del jsonb. Lo que sí vale: la intersección y `show` en memoria (79 ms cada uno), que no leen la tabla, y el módulo sin RLS (362 ms), medido en ese mismo estado heredado, con un conjunto guardado de unos 110 KB. Ese módulo entero es una **cota superior** del coste de `show` con el conjunto leído de la tabla. La herramienta ya está corregida: la parte C fija el conjunto vacío y comprueba `show = true` antes de medir, y `show = false` después de descartar, dentro de la transacción que se revierte. **D-8 no se repite ahora:** la ablación corregida se corre en la validación de la solución, en el PR siguiente.

### 5.4 Lo que muestran los planes

En la parte A, el plan real del cuerpo del núcleo dentro de `recurring_pending('me', …, 31)`, como Sara y con la RLS, dura 4 972 ms. El extracto que concentra el tiempo:

```
Nested Loop  (actual time=60.965..4964.060 rows=1096 loops=1)                      Buffers: shared hit=368704
  ->  Nested Loop Left Join  (actual time=60.874..4941.562 rows=1096 loops=1)
        Join Filter: (l.occurrence_id = i.occurrence_id)
        Rows Removed by Join Filter: 352590
        ->  Hash Join  (cost=0.03..2.68 rows=1 …) (actual … rows=1096 loops=1)      <- estima 1 fila; son 1096
              ->  CTE Scan on inrange i  (rows=111 estimadas; 1096 reales)
              ->  CTE Scan on rules r    (rows=1 estimada; 21 reales)
        ->  Hash Right Join  (actual time=0.041..4.464 rows=322 loops=1096)          <- eff2, una vez por fila en rango
              Hash Cond: (t.id = CASE WHEN l.transaction_id IS NOT NULL THEN COALESCE(ce.tx_id, l.transaction_id) END)
              ->  Seq Scan on transactions t  (actual time=0.004..4.286 rows=399 loops=1096)
                    Filter: ((owner_user_id = (InitPlan 90).col1) OR ((group_id IS NOT NULL) AND juntia_private.is_couple_member(group_id)))
                    Rows Removed by Filter: 119
                    Buffers: shared hit=355104
              ->  Hash  (… rows=322 loops=1)   <- links ⨝ chain_end, se construye una sola vez
```

- **El `left join eff2`** (`recurring_occurrences_between`, líneas 180–190 y 220) es una CTE que el planificador inserta en línea: los vínculos, el final de la cadena y el `left join juntia_data.transactions t on t.id = e.eff_tx`.
- **El planificador estima que el lado exterior tiene 1 fila.** La CTE `rules` se estima en 1 fila (son 21) e `inrange` en 111 (son 1096). Por eso elige un *nested loop* con `eff2` como lado interior. Ese lado interior **se vuelve a ejecutar una vez por cada fila en rango** (`loops=1096`).
- **En cada vuelta, `transactions` se recorre entera** (`Seq Scan`, 518 filas de toda la base, no solo las de Sara) y aplica su RLS a cada fila: `owner_user_id = auth.uid() or (group_id is not null and is_couple_member(group_id))`. `is_couple_member` es `security definer` con `set search_path`, no se puede insertar en línea y llama a `current_uid()`, que también lleva `set`. Cada vuelta cuesta unos 4,3 ms, es decir, unos 8 µs por movimiento.
- **Ese nodo explica casi todo el tiempo:** 4,286 ms × 1096 = 4,70 s de los 4,97 s. Nosotros tiene el mismo plan con `loops=267`: 4,28 ms × 267 = 1,14 s de 1,25 s. La misma forma aparece en las 16 ejecuciones del núcleo que registró la parte A.
- **El resto es pequeño.** Las cadenas (`chain` y `chain_end`) cuestan 39 ms en total. Las subconsultas por fila, con su RLS anidada, cuestan microsegundos por iteración: la versión (`loops=1096` y `loops=774`), `pauses` (`loops=774`) y la RLS de `recurring_occurrence_links`, de `recurring_occurrences` y de `recurring_rule_versions` (`loops=322`). Todos los accesos son `shared hit`, sin lecturas de disco.
- **En la parte B (dueño, sin RLS) la forma es idéntica**, con el mismo *nested loop* y las mismas `Rows Removed by Join Filter: 352590`. Solo cambia el precio: sin la llamada a `is_couple_member` por fila, el núcleo en Yo ejecuta en 270 ms, con 3 ms de planificación.
- **El descarte** (parte A, 13 245 ms con la instrumentación): dos módulos, es decir, cuatro núcleos de unos 5 s y 1,26 s. La intersección cuesta 80 ms y el upsert, 9,6 ms.

**Extrapolación, no medición: el coste crecería con el producto de dos tamaños.** Con esta forma de plan, cada fila en rango recorre **toda la tabla `transactions`**, de todas las personas, y aplica la RLS fila por fila. Por eso el coste por fila en rango dependería del tamaño de esa tabla. En `juntia-dev` tenía 518 filas, y solo se midió con ese tamaño. En producción, la tabla crece con la historia de los dos fundadores. La cifra de unos 8 µs por movimiento (4,29 ms / 518) **no** recoge dos dependencias que pueden moverla en cualquier sentido:
- **las páginas leídas por vuelta:** 355 104 buffers / 1096 vueltas ≈ 324 páginas para 518 filas vivas, lo que apunta a *bloat* en `juntia-dev`; en otra tabla el número de páginas por fila puede ser distinto;
- **la proporción de filas propias y compartidas:** `is_couple_member` solo se evalúa cuando falla la condición del dueño (`owner_user_id = auth.uid()`), así que el coste por movimiento depende de cuántas filas son de otra persona o de una pareja.

### 5.5 Las hipótesis

| # | Veredicto | Evidencia |
| --- | --- | --- |
| H1 · Subconsulta o lado interior por fila en rango | **Confirmada**: el `left join eff2` como lado interior de un *nested loop* con `loops = filas en rango` | §5.4: 4,70 de 4,97 s en Yo y 1,14 de 1,25 s en Nosotros |
| H2 · Coste de la RLS por fila | **Confirmada como multiplicador**, en la RLS de `transactions` (`is_couple_member` por fila del recorrido secuencial), no en la RLS anidada de las tablas hijas, que cuesta microsegundos | Sin RLS, el núcleo es 22 veces más rápido en Yo (210 contra 4 737 ms) y 17 veces en Nosotros. El módulo pasa de 6 129 a 362 ms |
| H3 · Recorrido secuencial por fila, por estimaciones malas | **Confirmada** | `Seq Scan on transactions … loops=1096`. El *join* exterior se estima en 1 fila y son 1096 (CTE `rules` estimada en 1, son 21) |
| H4 · Faltan índices | **Descartada** | Todos los accesos por fila usan índice. El recorrido secuencial viene de la forma del plan (el lado recorrido del *hash join* se vuelve a ejecutar en cada vuelta; la tabla hash se construye una sola vez), no de un índice que falte: `transactions_pkey` existe |
| H5 · Las cadenas | **Descartada** | `chain` y `chain_end` cuestan 39 ms en total |
| H6 · Coste fijo por llamada | **Descartada** | Llamada vacía: 6,6 ms. Planificación del cuerpo: 3 ms |
| H7 · El jsonb de `home_dismissals` | **No es la causa dominante; su peso exacto queda provisional** | Lo medido: intersección y `show` en memoria, 79 ms cada uno; y el módulo entero sin RLS, con el conjunto de unos 110 KB guardado, 362 ms, que acota por arriba el coste de `show` leído de la tabla frente a los 6,1 s del módulo con RLS. Lo que **no** se midió: el módulo con el conjunto vacío contra el módulo con el conjunto lleno. 6 129 y 6 103 ms eran el mismo estado (nota de §5.3, F163-1). Tampoco se midió la descompresión repetida aislada. La ablación corregida se corre en la validación de la solución |
| H8 · Trabajo repetido entre lecturas | **Confirmada como multiplicador** | En el código, el contador en Yo evalúa el núcleo de Yo y el de Nosotros. En la medición, sus 2 valores más bajos (5 958 y 6 038 ms) coinciden con la suma `pending_me` + `pending_us` (unos 5 999 ms); su mediana (7 160) la supera en un 19 %, por la dispersión que se describe en H9, sin causa medida. En la línea base del paso 2, el contador dio 5 961–6 365 ms. Descarte (12,3 s) ≈ 2 módulos. La página de 31 cuesta lo mismo que la lista entera (4 779 contra 4 780 ms) |
| H9 · La instancia | **No descartada.** Descartada solo la E/S de disco; la contención de CPU sigue abierta | El coste dominante no depende de la instancia: lo prueban el plan (`loops = 1096`, 352 590 filas eliminadas por el filtro del *join*) y la ablación sin RLS en la misma instancia y la misma corrida (22 veces más rápido). Pero `shared hit` solo descarta las lecturas de disco: **no descarta la contención de CPU** de una instancia Nano compartida, que este diagnóstico no midió (ni `steal` ni la carga del host). Las cifras absolutas y la dispersión pueden deberle una parte. Salvo `counts_me`, las lecturas son estables (la mayoría de los valores a ±2 % de la mediana; hay valores sueltos de hasta +10 %, como 1 335 contra 1 213 ms en el núcleo de Nosotros, y de +27 % en una lectura corta sin RLS: 91 contra 72 ms). **`counts_me` no lo es:** sus 5 valores van de 5 958 a 9 730 ms (6 038, 7 321, 9 730, 7 160 y 5 958), una dispersión del 63 %. No se midió su causa. Los planes de la parte A no la muestran, porque esa parte no ejecutó el contador. Queda sin explicar; la contención de CPU es una candidata, no medida |

**Por qué Yo cuesta unas 5 veces lo de Nosotros:** el coste por fila en rango es el mismo en los dos contextos (unos 4,3–4,8 ms, también con Tomás). Yo tiene 4,1 veces más filas (1096 contra 267), y además el contador y el módulo en Yo recalculan Nosotros.

### 5.6 Limpieza y verificación en cero

**Hecha.** La limpieza con el borrado administrativo de la 005 (`--cleanup`) empezó al terminar el paso 3, a las 22:36, y terminó a las 23:36 con código 0 (unos 60 min). Como en B2, espera a que venza la vida del token de acceso (3600 s durante estas corridas, la de `supabase/config.toml`; desde el 8 dic, 300 s en dev). Pasó por las fases `locked`, `data_deleted`, `auth_deleted` y **`verified`**.

La consulta posterior de §4.5 corrió como dueño, en una transacción `begin read only`, sin escribir nada. Todos los recuentos son **0**:

| Qué se cuenta | Filas |
| --- | --- |
| Cuentas de `auth.users` del volumen (`volumen-%@seed.test`) | 0 |
| `signup_allowlist` del volumen | 0 |
| `group_invitations` del volumen | 0 |
| Versiones de regla «Volumen D-8…» | 0 |
| Reglas sin autor | 0 |
| Movimientos sin autor | 0 |
| Auditoría sin actor | 0 |
| Idempotencia sin actor | 0 |
| `profiles` huérfanos | 0 |
| `home_dismissals` huérfanos | 0 |
| Grupos activos sin miembros | 0 |

Después, el candado de `juntia-dev` quedó libre: no queda `juntia-dev.lock` en el directorio común de git. Los puertos 3400 y 3500 están libres.

## 6. Opciones de solución (la dirección aprobada está en §6.1; **O1 está implementada y medida en el PR de la solución**, §7)

Las cifras esperadas son estimaciones a partir de los planes, no mediciones. Cualquier opción se valida con este mismo protocolo: la misma rama, la siembra D-8 y las partes A y C antes y después, comparando los «ms por fila en rango» y comprobando que desaparece el `loops = filas en rango` del recorrido de `transactions`.

| # | Opción | Qué ataca | Efecto esperado | Compromisos |
| --- | --- | --- | --- | --- |
| O1 | **Reescribir la unión con los movimientos en `recurring_occurrences_between`.** El estado y la anulación del movimiento efectivo se calculan **una vez por vínculo**, no por fila en rango. Por ejemplo, `eff2` como CTE `materialized`, o una búsqueda por clave primaria en un `lateral` o en una subconsulta escalar sobre `transactions` por `eff_tx`. Después se une a `inrange` por `occurrence_id`. La precedencia de estados (ADR-016 §5) y la salida no cambian | H1, H3 y, de paso, H2: la RLS de `transactions` se evalúa en ~322 búsquedas por clave primaria, no en 1096 × 518 filas | El núcleo debería quedar en el orden de los cientos de ms en Yo, y desaparece el factor que crece con el tamaño de `transactions`. Arregla de una vez las cuatro lecturas lentas, el calendario y el total | Es una migración que redefine una función de la 007 (A1), no una de MVP-1 ni de Planes. No cambia el esquema ni los permisos, y se revierte redefiniendo la función. Exige el protocolo de R15 en producción (T049 y el «sí» antes de escribir), con la guardia operativa activa, y el pgTAP de la 007 (15c, 15e, 15f) como red contra regresiones. Hay que fijar la forma con una prueba de rendimiento o de plan (opción de ADR-011) para que el planificador no vuelva a elegirla. **No necesita ADR** mientras conserve la arquitectura y el contrato (§6.1) |
| O2 | **Corregir las estimaciones** sin cambiar la consulta: por ejemplo, dejar de materializar `rules`, o fijar ajustes del planificador en la función (`set enable_nestloop = off` o similares) | H3 | Puede evitar el *nested loop* hoy | Frágil: depende del planificador y de los datos, y un ajuste por función afecta a todo su cuerpo. No elimina el recorrido de `transactions` si el plan cambia por otra razón. **No la recomiendo como solución única** |
| O3 | **Abaratar la RLS de `transactions`**: que la política no llame a `is_couple_member` por fila, por ejemplo comparando `group_id` con la pareja activa calculada una sola vez (`(select …)`, que el planificador convierte en InitPlan) | H2, en toda la aplicación | Abarata cualquier lectura de `transactions` con RLS, no solo esta | **Cambia una política de seguridad de una tabla de MVP-1:** necesita ADR y revisión de privacidad, toca contratos de dinero y privacidad, y tiene un radio de impacto grande. Con O1 deja de hacer falta para T093. Si se quiere, va como decisión aparte |
| O4 | **Evitar el trabajo repetido** (H8): `recurring_pending_counts('me')` y `home_pending_module('me')` hacen una sola evaluación del núcleo con `'any'` y la reparten por contexto; `dismiss_home_pending` reutiliza el módulo ya calculado para devolverlo en vez de calcularlo otra vez | H8 | Ahorra la evaluación de Nosotros en Yo y la mitad del descarte | Redefine funciones de B1 (la 007) sin cambiar su contrato. Sobre O1 el ahorro absoluto es pequeño; como complemento, opcional. Hay que cuidar que `'any'` no filtre nada privado de la otra persona: hoy el filtro por contexto está en el núcleo, y lo cubre la prueba de privacidad de F147-6 |
| O5 | **Bajar el `limit` y el cursor al núcleo** («Por confirmar» y «Cargar más») | Que una página cueste lo mismo que la lista entera | Menos trabajo por página | La precedencia de estados necesita la historia completa de cada regla; acotar la ventana cambia la semántica de «pendiente». Con O1 el coste total ya sería bajo. **No la recomiendo ahora** |

**Recomendación del diagnóstico, sin implementar:** O1 primero, porque es la causa raíz, el cambio más pequeño y reversible y sin cambios de esquema. Después, medirla con este protocolo. O4 solo si, tras O1, las cifras de Yo lo justifican. O3 queda como decisión aparte, con ADR, si los fundadores quieren abaratar la RLS de `transactions` en toda la aplicación.

### 6.1 Dirección aprobada (ronda 1 de GPT sobre #163, 8 de diciembre de 2026)

GPT aprobó la causa raíz, la reproducibilidad de la línea base, la separación entre lo medido y lo extrapolado, `--explain` como herramienta solo de `juntia-dev` y **O1 como dirección**. Con eso:

- **O1, primer experimento:** una reescritura **localizada** de `eff2` en `recurring_occurrences_between`. La materialización (`eff2` como CTE `materialized`) es una candidata, no una decisión cerrada: el PR de la solución elige la forma con las mediciones. **No necesita ADR** mientras conserve la arquitectura y el contrato.
- **El PR de la solución agrupa** O1 con las condiciones históricas de `load.ts` y `pending-model.ts`, con sus pruebas y su documentación, y **un commit identificable por cambio**.
- **Ese PR valida:**
  - compara los resultados canónicos antes y después, con la RLS real;
  - conserva la semántica de los estados y de las cadenas;
  - mide los planes y la latencia con D-8 (este protocolo, con la ablación del descarte corregida de F163-1);
  - valida el rendimiento en la app.
- **O4** solo si las mediciones después de O1 lo justifican. **O2, O3 y O5 quedan fuera.**
- **No cambia:** ni los timeouts, ni los topes, ni los presupuestos, ni la caché, ni las políticas. T093 sigue `[ ]`, y T050 y T099 siguen abiertos con la guardia operativa activa.

Por mandato de la revisión quedan **fuera** como sustituto del diagnóstico:
- subir los timeouts;
- topes funcionales en «Por confirmar» o en el módulo;
- cambiar los presupuestos;
- ampliar la caché.

## 7. La solución (PR de la solución, #164)

**Actualización del 9 de diciembre de 2026: O1 está en producción y T093 está cerrada** (§7.10). El párrafo siguiente es el estado al cerrar la medición en `juntia-dev`, y se conserva tal cual.

**Estado: O1 medida en `juntia-dev`; falta producción.** La corrida del 9 de diciembre de 2026 fue autorizada por Alejandro («Sí, corre»), con el «antes» de #163 y la app medida con un script de Playwright en dev. Corrieron los pasos 1 a 7 del plan, con candado y P1–P8, como mucho con 2 workers. La única salvedad es P5: el paso de la app (§7.6) usó Playwright contra `juntia-dev`, la excepción que aprobó Alejandro el 9 de diciembre de 2026 (literal: «Script Playwright en dev (Recomendado)»; §4.1). Por F164-1, la medición de la app se repitió el mismo día en **una sola corrida dirigida del navegador**, con la misma autorización, y sustituye a la primera (§7.6). No se tocó producción. **Ningún agente lanzó CI:** la del borrador corrió sola, por cada push a la rama, y el `db-sql` cancelado que se menciona abajo es de la corrida que abrió el push de `73f99f0`. T093 sigue `[ ]` hasta que O1 esté en producción y medida (R15, con el «sí» de un fundador en cada paso).

- **Candidata:** `eff2` como CTE `materialized` en `public.recurring_occurrences_between` (migración `20261209120000_recurring_between_eff2.sql`). Es `create or replace` con el mismo cuerpo salvo esa palabra: la firma, las columnas, la precedencia de estados, las cadenas, la RLS, el dueño y los permisos no cambian. Es la primera candidata de §6.1, no una decisión cerrada: si no basta o cambia algo, se prueba otra reescritura localizada.
- **Equivalencia canónica:** la definición de antes queda en `seed.sql` (solo pruebas) como `tests.recurring_between_before`. `tests.between_equivalence()` compara las dos, fila a fila y en orden, con la RLS real de quien llama: en Yo, Nosotros y las dos desde el principio hasta hoy + 400 días (todas las filas pasadas y las futuras cercanas, con sus estados y cadenas), en una regla en esa ventana, y en una regla y posición con `'infinity'`, como la llaman las escrituras. Hay también un caso de posición **con vínculo** (`link_id is not null`), que pasa por `eff2` (revisión interna de #164): la última fila suele ser una previsión sin vínculo. Si la semilla de un archivo no tiene ninguna posición con vínculo, el caso no se compara; `15_recurring` exige al menos una entre las tres personas. En el gate sobre `8a39cb4`, la posición con vínculo quedó acreditada **por Sara en `15_recurring`**: Ana y Tomás no ven ninguna en casi ningún archivo. Los avisos con `diag()` que lo decían se quitaron: con ellos, pg_prove partía la línea de cada archivo y el lector del informe de `db-sql` no contaba esos cinco archivos como corridos (gate sobre `696248b`, C1 sin acreditar). Ningún otro archivo de la suite usa `diag` ni `note`. **Permisos:** `seed.sql` no deja EXECUTE persistente sobre las dos funciones de `tests` (ni PUBLIC, ni anon, ni authenticated), así que el inventario F40-2 de `01_privileges` sigue sin excepciones nuevas. Cada archivo que las usa las concede a `authenticated` dentro de su propia transacción, que se revierte, y las llama como `authenticated` con los claims de cada persona: la RLS sigue siendo la real. `15g` comprueba que no hay concesión persistente. **Medianoche:** cada función calcula el estado con su propio `clock_timestamp()`, en hora de Bogotá. Si la medianoche cae entre las dos llamadas de un caso, ese caso puede salir «distinto» sin serlo; en ese caso, se repite la prueba. Tres ventanas más van una sola vez, como Sara en `15_recurring` (`p_windows`). **Ventanas acotadas a propósito:** la primera versión usaba `p_to = 'infinity'` sin posición, y la función genera entonces instancias hasta 9999-12-30. Con los datos de `15b` son 669 750 filas: 41 s la nueva y 84 s la de antes, en `juntia-dev`. En el CI, `db-sql` pasó de su presupuesto y se canceló, y en `juntia-dev` la conexión se cayó a mitad de `15_recurring`. Ninguna lectura de la app pide ese caso; con una ventana acotada, cada lado tarda unos 110 ms. La corren al final `15_recurring`, `15b`, `15c`, `15e` y `15f` como Sara, Tomás y Ana. `15g_recurring_between_o1` acredita que la referencia es fiel: el cuerpo nuevo, sin `MATERIALIZED` en `eff2`, es el de antes. También fija la forma del plan: si alguien quita la materialización, la prueba falla.
- **Incidencias de la corrida, resueltas en la rama:**
  - La primera versión de la equivalencia colgó el paso 1 (la ventana `'infinity'`, arriba). Se cortó a mano: se mató el `psql` local, se canceló el backend con `pg_cancel_backend` sobre esa misma consulta y se liberó el candado huérfano con `dev:unlock --force`, comprobando antes que no quedara ningún proceso. No quedaron datos, porque los pgTAP se revierten.
  - Al repetir el paso 1 salió a la luz un fallo de `15e`: el control `pg_depend` contaba la referencia `tests.recurring_between_before`. Ese control ahora excluye el esquema `tests`, como ya hacen sus dos vecinos.
  - En la primera pasada del script de la app, el descarte esperaba `response.finished()`, que no tiene plazo propio, y se colgó. Ahora mide del clic a la respuesta de la acción y después comprueba la fila guardada.

### 7.1 La equivalencia en `juntia-dev` (paso 1, `--schema=reset`)

- **Equivalencia:** ningún caso distinto en `15_recurring` (124), `15b` (58), `15c` (46), `15e` (44) ni `15f` (93), como Sara, Tomás y Ana. `15g` también pasa (12).
- **Duración de cada archivo, completo, en `session:dev`:** 23,2 s, 12,9 s, 12,7 s, 10,1 s y 18,5 s.
- **Lo que suma la equivalencia**, medido con `\timing` en transacciones revertidas, con la latencia de red incluida: 2,2 + 1,8 + 2,8 + 1,7 + 1,6 ≈ **10 s** en total.
- **`db-sql` esperado:** la línea base del CI, sin este cambio, va de 283 a 463 s (#163: 384 y 416 s), y la equivalencia le suma 10 s como mucho. El corte de unos 10 min (619 s) también le ocurrió a otra rama sin esta prueba.

### 7.2 Latencia con D-8 (`--measure --repeats=3`; Sara; mediana; ms)

D-8 se sembró igual que en #163: el recuento sembrado cuadró tabla por tabla con `--plan`.

| Lectura | Yo, antes (#163) | Yo, después | Nosotros, antes | Nosotros, después |
| --- | --- | --- | --- | --- |
| `home_pending_module` | 5 975 | **146** | 1 210 | 74 |
| `recurring_pending_counts` | 6 084 | **141** | 1 203 | 73 |
| Página de «Por confirmar» (31) | 4 751 | **66** | 1 196 | 73 |
| Calendario de dos meses | 549 | 55 | 126 | 38 |
| `recurring_expense_total` | 303 | 52 | 79 | 36 |
| `dismiss_home_pending('me')` | 12 767 (964 entradas) | **492** (966 entradas) | — | — |

### 7.3 Ms por fila en rango (`--explain --repeats=5`, parte C; mediana)

D-8 depende de la fecha: entre el 8 y el 9 de diciembre cambió en dos filas.

| Lectura | Antes (#163) | Después | Antes, ms/fila | Después, ms/fila |
| --- | --- | --- | --- | --- |
| Núcleo, Yo, toda la historia | 4 737 ms, 1096 filas | 64,2 ms, 1098 filas | 4,32 | **0,058** |
| Núcleo, Nosotros, toda la historia | 1 213 ms, 267 filas | 70,3 ms, 267 filas | 4,54 | **0,26** |
| Núcleo, Yo, 60 días | 539 ms, 117 filas | 52,4 ms, 118 filas | 4,61 | **0,44** |
| Tomás, Yo, toda la historia | 1 670 ms, 348 filas | 37,6 ms, 348 filas | 4,80 | **0,11** |
| Llamada vacía | 6,6 ms | 5,7 ms | — | — |
| Núcleo, Yo, sin RLS (dueño) | 210 ms | 56,2 ms | 0,19 | 0,051 |

Con O1, el núcleo con la RLS cuesta casi lo mismo que sin ella: 64 ms contra 56 ms en Yo. El factor que crecía con el tamaño de `transactions` desapareció. En Nosotros, el coste fijo pesa más que las filas.

### 7.4 Los planes (partes A y B)

El diagnóstico salió completo, con un plan por cada marca de las partes A y B. En el plan real de la parte A, como Sara y con la RLS:

- `CTE eff2` se ejecuta **una sola vez**.
- `Seq Scan on transactions t_2` tiene `loops=1` (4,5 ms, 399 filas visibles). Antes eran `loops=1096`, unos 4,3 ms por vuelta.
- El resto de `transactions` son `Index Scan using transactions_pkey`, por vínculo (`loops=322`, 0,001 ms).
- `CTE Scan on eff2` tiene `loops=1`.
- En la parte B (dueño, sin RLS), el núcleo en Yo ejecuta en 55 ms, en Nosotros en 27 ms y en 60 días en 42 ms.

### 7.5 La ablación del descarte, corregida (parte C)

| Medida | ms |
| --- | --- |
| `home_pending_module('me')`, con el conjunto vacío (comprobado: `show = true`, 966 entradas) | 153,7 |
| `home_pending_module('me')`, sin RLS | 94,0 |
| `dismiss_home_pending('me')` (después: `show = false`) | 487 |
| `home_pending_module('me')` con el descarte guardado (unos 110 KB) | 247,7 |
| Intersección en memoria (966 × 966 con `@>`) | 79 |
| `show` en memoria | 79 |

Leer y comparar el conjunto guardado cuesta unos 94 ms (247,7 − 153,7), del orden de la intersección en memoria. El descarte cuesta 487 ms: dos módulos más el upsert.

### 7.6 La app (`scripts/dev-target/app-timing-d8.mjs`; Sara de D-8; 1440 px; 5 pasadas tras un calentamiento)

**Corrida válida: la segunda, del 9 de diciembre de 2026 (14:23–14:25 Z).** La primera (madrugada del mismo día) **queda invalidada** por F164-1 (NO-GO acotado de GPT sobre `e8cc8da`): el script fijaba el contexto solo con la cookie `juntia_context`, pero la app resuelve la preferencia desde `localStorage` (`juntia:context`, Yo por defecto), y `ContextView` reescribe la cookie y refresca cuando no coinciden. El selector de contenido (`pending-name`) es el mismo en Yo y en Nosotros, así que esa corrida no acreditaba qué contexto midió. La autorizó Alejandro el 9 de diciembre de 2026 («Sí, corre (Recomendado)») como **una sola corrida dirigida del navegador**: candado, siembra de D-8, la medición con el script corregido y la limpieza hasta el cero (§7.9; la limpieza de §7.8 es la de la primera corrida). No se repitieron la equivalencia, los planes ni la ablación, y no se tocó la migración.

**La versión que corrió: `dcc78ac`.** Después, sin repetir la medición, la revisión interna de #164 endureció el instrumento para futuras corridas:
- I-1, la sonda exige las vías que decide la app (abajo);
- M-1, en Inicio, el detalle y el calendario, el «listo» se busca dentro de la vista de Yo (`li[data-state]` existe también en Nosotros);
- M-3, si la red no queda en reposo en 30 s, es un error (antes se ignoraba);
- M-4, el CLS se rotula como suma;
- M-5, el descarte exige el INP en todas las medidas, y la tabla dice cuántas tiene;
- M-6, el fixture de Yo de las pruebas ya no lleva reglas compartidas.

**Nada de eso invalida las cifras, que no cambian.** En «Por confirmar», el contenido verificado es exclusivo de cada contexto: en Nosotros, solo reglas compartidas; en Yo, reglas de Sara. En Inicio, el detalle y el calendario, el contexto pedido era Yo, que también es el de por defecto de la app, y cada pasada verificó además la cookie, `localStorage`, `<html data-context>` y el selector. Con `dcc78ac`, ninguna pasada se detuvo por la red ni le faltó un INP: el descarte tiene sus 5 valores (24, 56, 40, 40 y 40 ms).

**Lo que cambió en el instrumento** (no en la app):
- **Sincronización:** antes de cada documento, un script de inicio copia la cookie `juntia_context` a `localStorage`.
- **Verificación después de hidratar,** con la red en reposo (así ContextView tiene tiempo de refrescar si fuera a cambiar de contexto). Cada medida exige que digan lo mismo: la cookie, `localStorage`, `<html data-context>`, el selector Yo/Nosotros hidratado (`aria-checked`) y **un contenido propio del contexto**. En «Por confirmar» de Nosotros, solo reglas «compartida»; en el de Yo, alguna propia de Sara; en Inicio, el detalle y el calendario, la vista de Yo de ContextView visible. También exige la URL completa, con la búsqueda. Si algo no cuadra, la corrida se detiene sin medir esa pantalla.
- **Sonda de discrepancia** con el navegador real, antes de medir: un contexto de navegador aparte, sin sincronizar, con la cookie en Nosotros y `localStorage` en Yo, en «Por confirmar». La app terminó en **Yo**: ContextView reescribió la cookie a `me`, `<html data-context>` quedó en `me`, el selector marcó Yo y la página enseñó solo filas propias de Sara. Salida literal de `sonda.detectado` (`resumen.json` de la corrida, en el directorio temporal del sistema):
  ```
  cookie juntia_context = me, se esperaba us (http://localhost:3400/plan/recurrentes/por-confirmar)
  localStorage juntia:context = me, se esperaba us (http://localhost:3400/plan/recurrentes/por-confirmar)
  <html data-context> = me, se esperaba us (http://localhost:3400/plan/recurrentes/por-confirmar)
  selector marcado en Yo, se esperaba Nosotros (http://localhost:3400/plan/recurrentes/por-confirmar)
  Nosotros enseña reglas que no son compartidas (http://localhost:3400/plan/recurrentes/por-confirmar)
  ```
  La línea de `localStorage` no acredita nada: ese valor lo fijó la propia sonda, y la app solo escribe `localStorage` al elegir (`writeStoredContext`, desde `choose`). **Con la versión que corrió (`dcc78ac`), la sonda no podía fallar:** esa vía siempre daba una discrepancia. Desde la revisión interna (I-1), la sonda **exige** las vías que decide la app (la cookie reescrita a `me`, `<html data-context>` en `me`, el selector en Yo y filas propias de Sara, sin ninguna compartida) y se detiene si falta alguna. En esta corrida estaban las cuatro, como muestra la salida. Las pruebas de unidad cubren cada vía, la corrida que se detiene y la sonda sin una de ellas (`tests/dev-target-app-timing.test.ts`).

  **Precisión (a) de la revisión de GPT sobre `b2f8325`: qué acredita cada salida.** La última línea de `sonda.detectado` («Nosotros enseña reglas que no son compartidas») solo acredita que había **al menos una** fila no compartida; no que todas fueran de Sara. Lo de «solo filas propias de Sara» sale de otro campo del mismo `resumen.json`, `sonda.visto.names`, que sí quedó guardado (el archivo está en el directorio temporal del equipo donde corrió, `juntia-volumen-d8/t093-app-2026-12-09T14-25-33-415Z/`, y no se versiona: puede desaparecer en cualquier limpieza del temporal, y entonces esta transcripción es el único registro). Son **30 nombres, la primera página de «Por confirmar»: los 30 de la forma «Volumen D-8 · Sara NN»** (datos de la siembra, sin cifras ni identificadores), y **ninguno contiene «compartida»**. En las pasadas medidas, el script comprobaba los nombres pero no los guardó (`samples` no los lleva): en Nosotros exigía que **todas** las filas fueran «compartida»; en Yo, con `dcc78ac`, **alguna** propia de Sara, no que todas lo fueran. La frase de más arriba («en Yo, reglas de Sara») se lee así: hay reglas de Sara en cada pasada de Yo, no exclusividad.

**Las métricas, cada una con su nombre.** Todas son de laboratorio: `next start` en este equipo contra `juntia-dev` (us-east-1), Chromium sin limitar la CPU ni la red, y cada viaje a Supabase suma la red del equipo.
- **Hasta el contenido:** desde `goto` hasta que el elemento de la pantalla es visible. Es la columna principal.
- **TTFB** (`responseStart`) y **documento** (`responseEnd`), de la entrada de navegación.
- **LCP** (`largest-contentful-paint`): el mayor pintado, que puede ser el encabezado o el esqueleto y no el contenido. Por eso sale por debajo de «hasta el contenido».
- **CLS**, por pantalla: la **suma** de todos los `layout-shift` de la carga sin interacción reciente, no la ventana de sesión de Web Vitals (M-4). Con 0, las dos coinciden.
- **INP de laboratorio** solo en el descarte: la mayor duración de un evento con `interactionId` (umbral de observación de 16 ms). No es el INP de campo de una sesión.
- **p75 de laboratorio:** el percentil 75 por rango más cercano de las 5 pasadas. **No es un p75 de campo** y no sustituye al de T117.

| Pantalla (contexto verificado) | Hasta el contenido, mediana | p75 lab | Mín.–máx. | TTFB | Documento | LCP | CLS (suma) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Inicio, Yo, con el módulo | **747** | 760 | 587–842 | 434 | 614 | 736 | 0 |
| «Por confirmar», Yo | 1 378 | 1 402 | 1 293–1 430 | 429 | 1 215 | 524 | 0 |
| «Por confirmar», **Nosotros** | **1 444** | 1 445 | 1 262–1 478 | 464 | 1 081 | 584 | 0 |
| Detalle de la regla D-3 diaria | 2 273 | 2 430 | 1 795–2 716 | 404 | 1 538 | 516 | 0 |
| Calendario | 1 506 | 1 604 | 1 422–2 161 | 523 | 1 378 | 1 100 | 0 |
| Descarte del módulo (clic → respuesta) | **931** | 1 030 | 787–1 237 | — | — | — | — |

El descarte tiene además un **INP de laboratorio de 40 ms** (mediana de 5: n = 5). En ms.

- **El SQL ya no domina.** Antes, Inicio esperaba unos 6 s y el descarte unos 12,8 s solo en SQL (§7.2). Ahora Inicio en Yo sale en 0,75 s y el descarte en 0,93 s. Lo que queda es el documento (TTFB de 0,4–0,5 s, con la red de este equipo hasta us-east-1) y el render.
- **«Por confirmar» en Nosotros: 1 444 ms,** con el contexto verificado en cada pasada y acreditado por contenido exclusivo y no vacío (solo reglas «compartida»). La cifra de 2 317 ms de la primera corrida **sigue sin atribuir**, y retiramos la explicación anterior («el cambio de contexto y su refresco»). Lo que se sabe sale del código, no de la sonda (que usó `localStorage` en `me`): sin `localStorage`, la app resuelve Yo (`src/components/shell/context-selector.tsx:29`, `stored ?? visit?.value ?? "me"`), y ContextView reescribe entonces la cookie y refresca. Pero en la primera corrida, con la cookie en `us`, el servidor ya pintaba las filas de Nosotros antes de hidratar, así que tampoco se sabe a qué contenido corresponden esos 2 317 ms: a Nosotros antes del cambio, a Yo después, o al paso de uno a otro.
- **Las otras cifras de la primera corrida** (las de Yo y el descarte) quedan sustituidas por estas. Las pantallas de Yo no cambian mucho (Inicio 647 → 747, «Por confirmar» 1 280 → 1 378, detalle 1 786 → 2 273, calendario 1 508 → 1 506, descarte 871 → 931): ahora cada medida espera además a la hidratación y a la red en reposo antes de verificar, aunque el tiempo se toma antes, y el ruido de la instancia entre corridas es de ese orden (H9). El detalle es la pantalla más lenta y la de más dispersión: carga las instancias de la D-3 diaria, unas 400. No se investiga aquí: queda como observación, sin atribución.
- **CLS = 0** en las cinco pantallas y las 25 cargas medidas (y en el calentamiento).
  - **Precisión (b) de la revisión de GPT sobre `b2f8325`: qué no acredita esa cifra.** La columna «CLS (suma)» (`cls` en el `resumen.json` de `dcc78ac`; `cls_suma` desde M-4, `f9c7c18`) es la **mediana** de las 5 cargas de cada pantalla, y cada carga se guarda **redondeada a tres decimales** (`Math.round(cls * 1000) / 1000`). Los 25 valores por carga del `resumen.json` son 0, así que lo que se acredita es que la suma de cada carga quedó por debajo de 0,0005, no que fuera exactamente cero. El calentamiento no se guarda en el `resumen.json`: su 0 sale del registro de la consola de la corrida. **Esta cifra no cierra T117** ni sustituye al CLS = 0 del gate (`tests/a11y/recurrences.a11y.ts`) ni al tramo de `release` de T117, que siguen como estaban.

**Conciliación con los criterios pendientes de T093** (`tasks.md`; maestro §15.7; ADR-016 P7; ADR-017 `[V]` 8). No cambia ningún presupuesto y no reabre T117.

| Criterio | Qué hay | Estado |
| --- | --- | --- |
| Calendario de dos meses, «Por confirmar», Inicio y el total del mes **dentro de los umbrales de §15.7** | §15.7 no fija una latencia por pantalla; sus umbrales medibles aquí son **CLS = 0** e **INP < 200 ms** al abrir Anotar y al guardar. CLS = 0 en todas las pantallas medidas (laboratorio). El INP de §15.7 es de Anotar, que T093 no mide; el del descarte (40 ms) es solo una referencia. El total del mes no tiene pantalla propia: su SQL baja de 303 a 52 ms (§7.2) | **Cumplido en laboratorio** para el CLS. El CLS de las cargas con esqueleto sigue acreditándose en el gate (`tests/a11y/recurrences.a11y.ts`) y en el tramo de T117, no aquí |
| La medición del `jsonb` (bytes de `home_dismissals` y de `home_pending_module`, con su tiempo) | Hecha en B2 (#161; `tasks.md`, «Cierre de B»). O1 no cambia el contenido, solo el plan | **Cumplido** (B2) |
| El diagnóstico y la validación del rendimiento de la app | El diagnóstico está en §5 y la solución medida en §7.1–§7.5. La app, en esta tabla, con el contexto verificado | **Cumplido en la rama**, en laboratorio |
| **O1 en producción y medida** (R15) | La migración no se aplica hasta el GO definitivo, con el «sí» de un fundador en cada paso | **Pendiente.** T093 sigue `[ ]` |
| p75 de campo | No es de T093: es laboratorio y se reporta así. El p75 es de T117 | **Fuera de T093**, sin cambios |

La fila «O1 en producción y medida» se resolvió el 9 de diciembre de 2026 así (§7.10): **O1 está aplicada en producción y verificada; la medida que cuenta es la de D-8 en `juntia-dev`, porque la de producción (0 reglas) no es representativa.** Alejandro aceptó cerrar T093 en esos términos (literal: «Sí, cerrarla así (Recomendado)»). La tabla se conserva como estaba al cerrar la medición.

### 7.7 O4

**No se justifica.** Tras O1, `home_pending_module('me')` cuesta 146 ms y `recurring_pending_counts('me')` 141 ms. Lo que O4 ahorraría (la evaluación de Nosotros dentro de Yo y un módulo del descarte) es del orden de 70 ms por lectura y unos 150 ms en el descarte, frente a pantallas de 0,7 a 2,3 s que dominan la red y el render (§7.6, la corrida con el contexto verificado). No se implementa.

### 7.8 Limpieza y cero (primera corrida)

**Hecha.** La limpieza con el borrado administrativo de la 005 (`--cleanup`, con `JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S=300`) empezó a las 07:36 Z y terminó a las 07:42 Z con código 0: unos 5,5 min, frente a unos 60 min en #163, que esperaba los 3600 s del token. Pasó por las fases `locked`, `data_deleted`, `auth_deleted` y **`verified`**.

Después corrió la consulta de §4.5, como dueño y en una transacción `begin read only`. Sus 11 recuentos dan **0**: las cuentas, `signup_allowlist` e `group_invitations` del volumen; las versiones «Volumen D-8…»; las reglas, movimientos, auditoría e idempotencia sin autor; los `profiles` y `home_dismissals` huérfanos; y los grupos activos sin miembros.

Al terminar, el candado de `juntia-dev` quedó libre y los puertos 3400 y 3500 también. No quedó ningún proceso de Juntia.

### 7.9 Limpieza y cero (segunda corrida, la de §7.6)

**Precisión (c) de la revisión de GPT sobre `b2f8325`.** La corrida dirigida del navegador del 9 de diciembre de 2026 (§7.6) sembró D-8 otra vez, así que tuvo **su propia limpieza**, aparte de la de §7.8:

- **De 14:25 a 14:31 Z**, con el borrado administrativo de la 005 (`--cleanup`) y `JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S=300`. Llegó a **`verified`**.
- Después, la consulta de §4.5, como dueño y de solo lectura: **los 11 recuentos en 0**.
- Al terminar, el candado de `juntia-dev` y los puertos 3400 y 3500 quedaron libres.

La corrida completa fue de 14:22 a 14:31 Z: candado, siembra con el recuento esperado, medición (14:23–14:25 Z) y esta limpieza. `juntia-dev` quedó sin D-8 tras cada una de las dos corridas.

### 7.10 En producción (R15) y cierre de T093

**GO técnico definitivo** de la revisión adversarial sobre `b2f8325` (gate [run 48326829815](https://github.com/flashwp3-ctrl/juntia/actions/runs/48326829815)). Después, R15 en producción, el 9 de diciembre de 2026, con el «sí» de Alejandro antes de cada escritura (literales: «Sí, vincula», «Sí, aplica», «Sí, ciérralo»), antes del merge.

**Evidencia de R15, conciliada** (F166-2 de la revisión de GPT sobre `347c747`). Lo que sigue es lo que hizo el gestor el 9 de diciembre de 2026, según su registro contemporáneo. Donde falta evidencia, se declara la limitación; no se reconstruye ninguna salida.

**Orden de los pasos.** No quedó un sello de hora de cada paso. El orden es este:
1. el GO técnico definitivo de GPT sobre `b2f8325`;
2. el «sí» del fundador para vincular la CLI a producción (literal: «Sí, vincula»);
3. las comprobaciones previas, solo de lectura (abajo);
4. el «sí» para aplicar (literal: «Sí, aplica») y la aplicación con `supabase db push --linked`;
5. la verificación posterior, de solo lectura;
6. el «sí» para cerrar (literal: «Sí, ciérralo»): la etiqueta `db-prod-2026-12-09` → `b2f8325`, la desvinculación de producción y la nueva vinculación a `juntia-dev`, comprobada;
7. el merge de #164, `b3018fa`, a las **15:14:54 UTC** (la hora del commit de merge, confirmada por GPT; el campo `merged_at` de la API de GitHub dice 15:14:55).

**Limitación:** la hora exacta de la aplicación no quedó registrada. Sí consta que fue **antes** del merge, como pide R15.

**Comprobaciones previas, solo de lectura:**
- `supabase migration list`: solo faltaba `20261209120000_recurring_between_eff2.sql`. El dry-run listaba solo ese archivo.
- **Recuentos de producción:** 7 movimientos, 0 reglas recurrentes y 2 usuarios de auth. Solo recuentos, sin datos.
- **La definición vigente de `public.recurring_occurrences_between`**, con su dueño, sus atributos, su ACL y sus dependencias, guardada **fuera del repo** (md5 `63b9c21b793b9b0388dbd83339131e4d`). Es la referencia para verificar y para revertir: la reversión sería volver a aplicar esa definición. **No es un respaldo de datos.**
- **La guardia operativa estaba activa**, sin cambios (T050 y T099 abiertas).

**Copia de datos: no se hizo.** Esto es lo que dicen R15 y la decisión 32.4 frente a lo que se hizo:
- **Lo que piden:** R15 (paso 1) y la 32.4 piden, antes de cada migración, comprobar en solo lectura que producción no tiene datos reales, con la consulta del caso de 002-T097. Si no los tiene, se registra «no hay copia, lo esperado». Con datos reales, la copia es obligatoria.
- **Lo que se hizo:** los recuentos de arriba, sin repetir esa consulta en su forma completa. La del 5 de diciembre (maestro, 29.17) comprobó además que ningún movimiento era posterior al 21 de noviembre.
- **La conclusión:** los recuentos coinciden con los de esa consulta (2 cuentas y 7 movimientos) y son compatibles con «sin datos reales». Pero **la comprobación de 002-T097 no se repitió exactamente así, y se declara como limitación.**
- **Riesgo de la migración:** solo hace `create or replace` de una función `stable` de lectura, sin DML ni DDL de tablas.
- **Sin copias gestionadas:** el proyecto está en el plan Free y no tiene backups gestionados.

**Verificación después de aplicar, solo de lectura:**
- la definición desplegada difiere de la guardada **solo en `eff2 AS MATERIALIZED`**; md5 después: `f7f00659068cffff2aeabc569ac24e31`;
- dueño `postgres`, `stable`, `security invoker`, `search_path` vacío, y la ACL igual (`postgres`, `authenticated`, `juntia_writer`);
- las dependencias iguales: `pg_proc` 6 y `pg_rewrite` 1;
- la migración figura registrada en `supabase migration list`.

**Medición en producción, no destructiva y sin D-8:** `EXPLAIN ANALYZE` como `postgres`, contexto `any`, desde el 1 de enero de 2026 hasta hoy + 400 días: **7,3 ms y 0 filas**. **No es representativa:** con 0 reglas, el plan con RLS real no ejerce `eff2`. **La evidencia de rendimiento es la de D-8 en `juntia-dev`** (§7.1–§7.6).

**Lo que no está en el repo:** las salidas de estas comprobaciones están en el registro del gestor, fuera del repo, junto con la definición guardada. Este informe las resume y no las reproduce.

**Ratificación de la desviación, solo para #164.** Alejandro la ratificó el 9 de diciembre de 2026 (literal: «La ratifico solo para #164 (Recomendado)»). Ratifica dos cosas: la comprobación previa de 002-T097 se redujo a recuentos, y la hora exacta de la aplicación no quedó sellada; consta solo que fue antes del merge de #164, a las 15:14:54 UTC. **No es precedente:** el PR C hace R15 completo. No se repite nada en producción. **El GO documental de GPT sobre este informe no certifica el cumplimiento íntegro de R15**: registra lo que se hizo y lo que faltó, y la ratificación cubre lo que faltó.

**Merge** de #164 por flashwp3-ctrl el 9 de diciembre de 2026: `b3018fa` (padres `cdedd56` y `b2f8325`). La diferencia entre `b2f8325` y ese `main` es exactamente #165. El despliegue de Vercel quedó en success.

**T093 queda cerrada** con este estado: la medición SQL de B2, el diagnóstico de #163, la solución O1 medida con D-8 en `juntia-dev`, la app validada en laboratorio con el contexto verificado (§7.6, con las precisiones (a) y (b)) y **O1 aplicada en producción y verificada; la medida que cuenta es la de D-8 en `juntia-dev`, porque la de producción (0 reglas) no es representativa.** Alejandro aceptó cerrarla así el 9 de diciembre de 2026 (literal: «Sí, cerrarla así (Recomendado)»). Lo que **no** cierra: el p75 de campo ni el tramo de CLS de T117, T050, T099 (la guardia operativa sigue activa) ni T019.
