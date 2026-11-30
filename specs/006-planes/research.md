# Research · 006 Planes (fase Plan)

**Qué es este documento.** Recoge, para cada punto que la spec, ADR-014 y
ADR-015 dejan a la etapa Plan, la **decisión del plan**, por qué y qué se
descartó. Una «decisión del plan» es local y reversible: no cambia la spec, Q1–Q24,
la decisión 27 ni un ADR aceptado, y el revisor la puede objetar. Lo que no cabe
en esa definición no se decide aquí: va a los fundadores como `[NECESITA
DECISIÓN]` en `plan.md` («Para los fundadores») o a un ADR propuesto.

Fuentes leídas en `main` (`e674e1e`): las 13 migraciones de `supabase/migrations/`,
`src/domain/allocations`, `src/domain/budgets`, `src/lib/db/export.ts`,
`src/lib/routes.ts`, `src/features/activity`, `src/features/expenses`,
`src/features/goals`, `supabase/config.toml`, `docs/TESTING.md` y la
documentación de Next que trae el paquete instalado
(`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/serverActions.md`).

En este archivo, `[P]` significa **propuesta** y `[V]`, **verificación
pendiente** (maestro §15.9).

---

## R1 · Dónde vive cada pieza en la base de datos

- **Decisión del plan.** Tres tablas controladas nuevas en `juntia_data`
  (`outings`, `outing_transactions` en el PR A; `cover_photos` en el PR C), con
  sus vistas `security_invoker` en `public` y sus funciones `security definer` de
  `juntia_writer` en `juntia_private`, expuestas por un envoltorio `public.*`
  `security invoker`, como todas las de P0 (por ejemplo
  `public.reclassify_to_shared` → `juntia_private.reclassify_to_shared`, en
  `20261106000400_shared_money_functions.sql`). Las escrituras usan el par
  `begin_write`/`finish_write` que ya existe para la idempotencia.
- **Por qué.** Es lo que fijan ADR-013 y ADR-015 §1 y §2; repetir el patrón
  existente no crea capas nuevas (`AGENTS.md` 19).
- **Descartado.** Escribir desde el cliente con políticas de `insert`/`update`
  (incumple ADR-013 §2); un esquema nuevo para Planes (no aporta aislamiento:
  la frontera es la RLS y los permisos de `juntia_writer`).

## R2 · Migraciones: cuántas y en qué orden

- **Decisión del plan.** Tres migraciones nuevas, ninguna editada (las aplicadas
  no se tocan):
  1. **PR A** `…_outings.sql`: tablas `outings` y `outing_transactions`, RLS,
     triggers de compatibilidad y de bloqueo, ampliación de las restricciones de
     `audit_events` (`entity_type`, `action`) y de `idempotency_records.action`,
     columna `audit_events.visible_to_user_id`, vistas y funciones.
  2. **PR A** `…_outings_move_to_pair.sql`: el rol `juntia_outing_relay` y la
     función `relay_outing_tag` (R6), y el `create or replace` de
     `reclassify_to_shared` y `undo_reclassify_to_shared` con el paso de la
     etiqueta (R7). Va aparte para que el diff de dos funciones de P0 en
     producción se revise solo.
  3. **PR C** `…_cover_photos.sql`: bucket `covers`, políticas de
     `storage.objects`, tabla `cover_photos`, columnas `cover_id` en `outings` y
     en `savings_goals`, y funciones de portada.
- La ampliación de `audit_events` sigue el patrón de
  `20261107221547_budgets.sql`, líneas 52 a 56: borrar la restricción y crearla
  con la lista ampliada. Como dice ADR-015 §1, el PR A añade los tres
  `entity_type` (`outing`, `outing_tag` y `cover_photo`), aunque `cover_photo` no se
  use hasta el PR C: así el PR C no vuelve a tocar la restricción.
- **Descartado.** Una sola migración con Storage incluido: obligaría a que el PR A
  cree un bucket que nadie usa hasta el PR C.

## R3 · Una sola lectura consistente para el detalle

- **Contexto.** Edge case «Plan con cientos de gastos: los totales salen de una
  sola lectura consistente». Con `supabase-js`, cada `from()` es una petición y
  una transacción distinta: leer el total de una vista y el desglose de otra
  puede mezclar dos instantes.
- **Decisión del plan.** Una función de lectura `public.outing_detail(p_outing_id)`,
  `security invoker` y `stable`, que devuelve en **una sola sentencia** un `jsonb`
  con: la cabecera del plan, el total, el desglose por categoría, las entradas de
  «Quién pagó» por gasto (importe, pagador, asignaciones originales y usos vivos de
  meta por meta) y, aparte, la línea de privados propios. La lista paginada de
  gastos se lee por la vista de etiquetas, con `paginate.ts`, igual que Actividad.
- **Por qué.** Una sentencia SQL ve una sola instantánea. Se mantiene
  `security invoker`: la RLS de quien lee es la segunda barrera (ADR-015 §4).
- **Descartado.** Varias vistas leídas por separado (instantes mezclados); una
  función `security definer` (perdería la RLS como defensa adicional).

## R4 · Dónde se calculan `plan_paid` y `plan_share`

- **Decisión del plan.** La SQL de R3 entrega los **insumos** por gasto, con el
  filtro explícito de ADR-015 §4 (`t.group_id = o.group_id and t.status =
  'active'`). El reparto lo calcula una **función pura del dominio**,
  `src/domain/outings`, con el mismo mayor residuo de `splitAmount`
  (`src/domain/allocations/index.ts`), generalizado a pesos proporcionales:
  - pesos = las asignaciones originales del gasto, en pesos, sea cual sea el modo;
  - denominador = A en pesos; base = A − U en pesos;
  - parte entera = ⌊base × peso ÷ A⌋; el sobrante se reparte de a un peso por
    mayor residuo, con desempate por orden de ingreso a la pareja (ADR-002, 20.8).

  La SQL calcula también, como sumas simples, el total, el desglose y la suma de
  líneas de meta; una prueba de integración compara esas sumas con las del
  dominio (Σ `plan_paid` + Σ líneas de meta = total).
- **Comprobación del ejemplo de FR-080.** A = $400.001 al 50/50: las asignaciones
  originales son $200.001 (Sara, entró primero) y $200.000. Con U = $150.000, la
  base es $250.001: Sara ⌊250.001 × 200.001 ÷ 400.001⌋ = 125.000 con residuo mayor,
  Tomás 125.000; el peso sobrante va a Sara: **$125.001 y $125.000**, como pide la
  spec. Modo Importe $300.000 + $100.000 con U = $150.000: $187.500 y $62.500.
- **Aritmética entera exacta (F125-8).** Todo en `bigint` de TypeScript, el
  mecanismo que ya usa `src/domain/money` y `splitAmount`. Nunca `number` en un
  producto, un cociente o un residuo, y sin librerías.
  - El producto intermedio más grande es base × peso, en pesos: como mucho
    `MAX_COP_PESOS`² ≈ 10¹⁸. `bigint` no tiene límite, así que no se desborda, y si
    alguna vez se calculara en SQL, en pesos y no en unidades menores, también
    cabe en un `bigint` de 64 bits (9,2 × 10¹⁸).
  - Las sumas de un plan (Σ A, Σ U, Σ `plan_paid`) son sumas de `bigint`.
  - Los porcentajes del desglose (R5) se calculan con enteros y solo se convierten
    a `number` para pintarlos.
  - **Pruebas de límites** en el dominio:
    - A = `MAX_COP_PESOS`, con U = 0, U = A − 1 peso y U = A;
    - asignaciones 1 peso y A − 1 peso;
    - 200 gastos de A máximo, cuya suma cabe y conserva las tres igualdades;
    - una asignación de 0.
- **Por qué no en SQL.** El mayor residuo con desempate ya está probado en
  TypeScript; reescribirlo en PL/pgSQL crea dos implementaciones que pueden
  divergir. ADR-015 §4 pide «funciones puras del dominio, con pruebas, y vistas
  `security_invoker`»: la vista (aquí, la función de lectura) da los datos y el
  dominio calcula.
- **Descartado.** Reutilizar `splitAmount` con el modo original: en 50/50 usa
  pesos 1:1 y no la proporción de las asignaciones, y en Importe exige que las
  partes sumen la base. La spec pide la proporción de las asignaciones (F95-2).

## R5 · Porcentajes del desglose

- **Decisión del plan.** Porcentaje entero por categoría con mayor residuo para
  que sumen 100, desempate por el orden de categorías de la rejilla
  (`categories.sort_order`). El dataset lo fija con números (`contracts/dataset.md`).
- **Descartado.** Redondeo independiente (puede sumar 99 o 101 y la pantalla lo
  enseña).

## R6 · Bloqueo del plan cerrado y su única excepción

- **Decisión del plan.**
  - Las funciones de editar, etiquetar, quitar y eliminar comprueban
    `status = 'active'` **después** de bloquear el plan (`for update`).
  - Un trigger `before insert or delete` de `outing_transactions` rechaza cualquier
    fila cuyo plan esté cerrado: es la defensa en la base de datos de FR-043.
  - **La excepción de Mover a Pareja** (ADR-015 §5; F125-3). Solo la ejecuta una
    operación interna dedicada, y solo para un sucesor escrito por esta misma transacción.
    - **Quién.** Una función interna, `juntia_private.relay_outing_tag(p_from,
      p_to)`, `security definer` y propiedad de un rol nuevo **sin login**,
      `juntia_outing_relay`. Ese rol tiene un solo privilegio de escritura:
      `insert` en `outing_transactions`, más la lectura que necesitan las
      comprobaciones. Solo `juntia_writer` puede ejecutarla, porque es el dueño de
      `reclassify_to_shared` y `undo_reclassify_to_shared`, que la llaman. Ni
      `authenticated` ni `anon` tienen `execute`, ni hay envoltorio en `public`.
    - **Cómo lo sabe el trigger.** El trigger de bloqueo admite una inserción en
      un plan cerrado **solo** si `current_user = 'juntia_outing_relay'`. Dentro de
      una función `security definer`, `current_user` es el dueño de la función, y
      para hacerse pasar por ese rol hace falta ser miembro de él, que no lo es
      nadie. No hay variable de sesión, y `juntia_writer` insertando directamente en
      un plan cerrado sigue rechazado.
    - **Qué comprueba la función de relevo**, después de bloquear los dos gastos y
      el plan (R9), y rechazando con `outingRelayDenied` si falta cualquiera:
      1. **Relación recíproca válida:**
         - Mover a Pareja: `from.moved_to_transaction_id = to.id`,
           `to.moved_from_transaction_id = from.id`, `from.status = 'voided'` y
           `from` privado;
         - Deshacer (F125-5): `from` es el **privado original**, no el compartido.
           La cadena completa tiene que cuadrar: `to.restored_from_transaction_id =
           S.id`, `S.moved_from_transaction_id = from.id`,
           `from.moved_to_transaction_id = S.id`, y `from` y `S` anulados. La
           etiqueta que tenga `S` no se consulta.
      2. **Mismo plan compartido:** `from` lleva una etiqueta de un plan con
         `group_id` no nulo, y es ese plan el que recibe `to`. Un plan privado
         nunca pasa por aquí: en Mover a Pareja se rechaza antes (Q23) y en el
         Deshacer de D2 el plan está activo y no necesita relevo.
      3. **Sucesor activo y escrito por esta misma transacción** (F125-3, ronda
         3). `to.status = 'active'`, y la **procedencia** se comprueba con el estado
         de la transacción que escribió la fila, no con su hora. El instante ya no
         sirve de garantía: otra transacción puede crear y confirmar un sucesor
         después de que empiece la nuestra, con un `created_at` posterior.
         - **La comprobación:** `pg_xact_status(xmin de la fila de to, como
           xid8) = 'in progress'`.
         - **Por qué es fiable:** por MVCC, Postgres nunca deja ver una fila que
           insertó otra transacción todavía en curso. Si la fila de `to` es visible
           y la transacción que la escribió está «en curso», esa transacción solo
           puede ser **la nuestra** o una de sus subtransacciones. `pg_xact_status`
           cuenta como en curso las subtransacciones de la actual, también las ya
           liberadas, así que la comprobación funciona dentro de un `savepoint` o de
           un bloque `exception`, que es lo que rompía el `xmin` comparado con
           `pg_current_xact_id()`.
         - **Lo que rechaza:** una fila de una transacción ya confirmada, sea una
           cadena histórica o una cadena concurrente confirmada después de empezar
           la nuestra, da `committed`.
         - **Conversión de `xmin` a `xid8`:** `xmin` es de 32 bits; se le añade la
           época de `pg_current_xact_id()`. Como la fila es de esta transacción, su
           `xmin` es de la época actual o, como mucho, de la anterior justo en el
           salto. La función resuelve los dos casos y cuenta con una prueba.
         - **Además, el llamador:** `reclassify_to_shared` y
           `undo_reclassify_to_shared` pasan a `relay_outing_tag` el id que acaban de
           obtener con `insert … returning` en esa misma llamada, nunca uno recibido
           del cliente. Esto acota el camino normal; la garantía la da la
           comprobación de procedencia.
         - **Límite declarado:** quien ya tenga `juntia_writer` y escriba a mano un
           sucesor en su propia transacción pasa esta condición. Pero eso equivale a
           hacer Mover a Pareja a mano, con privilegios que ninguna sesión de la app
           tiene (ADR-013). Ese rol no es una frontera frente a sí mismo.
      4. **Sucesor sin etiqueta:** la clave primaria `transaction_id` lo garantiza.
      5. **Compatibilidad de contexto:** el trigger de compatibilidad corre igual
         sobre la fila (el sucesor compartido es de la misma pareja; el privado
         restaurado es de una integrante activa).
    - **Sin `update`.** Nadie tiene privilegio de `update` sobre
      `outing_transactions`, y un trigger `before update` lo rechaza también para
      el dueño de la tabla. Cambiar de plan es borrar e insertar.
    - El rol nuevo **reduce** privilegios, no los amplía: tiene menos que
      `juntia_writer` y ninguna sesión puede asumirlo. Encaja en ADR-013 §2
      (escritura solo por funciones `security definer`). Es una **decisión del
      plan** que el revisor puede objetar.
    - Además, la función pública de etiquetar comprueba el estado antes de insertar
      y nunca llega al trigger con un plan cerrado.
- **Por qué la inserción y no el borrado.** Se elige la alternativa que ADR-015 §5
  ofrece al plan: **conservar** la etiqueta del gasto anulado y **añadir** la del
  nuevo. Es coherente con Q22 (un gasto anulado conserva su etiqueta para la
  auditoría), deja la excepción solo en la inserción y las lecturas ya excluyen los
  anulados.
- **`[V]` ADR-015 V3** comprueba lo construido, en pgTAP: los cuatro casos de
  bloqueo, la edición del importe y la anulación que siguen funcionando, y el
  rechazo de eliminar un plan cerrado. Para la excepción (F125-3):
  - como `authenticated` y como `juntia_writer`, un `insert` directo en un plan
    cerrado se rechaza;
  - `juntia_writer` llamando a `relay_outing_tag` con una **cadena histórica** (un
    sucesor creado en una transacción anterior y sin etiqueta) se rechaza;
  - **cadena concurrente** (ronda 3): la sesión 1 abre su transacción; la sesión 2
    crea y confirma una cadena válida (privado anulado → sucesor) **después**; la
    sesión 1 llama al relevo con esa cadena y se rechaza, aunque el `created_at`
    del sucesor sea posterior al inicio de la sesión 1. Es una prueba de
    integración con dos clientes, porque pgTAP corre en una sola sesión;
  - Mover a Pareja y Deshacer llamados **dentro de un `savepoint`** (como hace
    `lives_ok` de pgTAP) siguen funcionando;
  - la conversión de `xmin` a `xid8`, probada con valores a ambos lados de un salto
    de época (prueba de dominio de la función SQL pura);
  - con una relación no recíproca, con un sucesor anulado, con otro plan o con un
    plan privado, también;
  - `authenticated` no puede ejecutar la función;
  - un `update` de una etiqueta falla siempre, también como dueño de la tabla.
- **Descartado.**
  - Una variable de sesión `set_config('juntia.…')` como llave: un llamador con
    SQL podría fijarla.
  - Comparar el `xmin` de la fila con `pg_current_xact_id()`: falla dentro de una
    subtransacción. `pg_xact_status` no tiene ese problema.
  - `created_at >= transaction_timestamp()` (ronda 2): no prueba la procedencia,
    porque una transacción concurrente puede crear el sucesor después del inicio de
    la nuestra (F125-3, ronda 3).
  - Una tabla de «tickets» escrita por Mover a Pareja: `juntia_writer` podría
    escribirla a mano, igual que la fila del sucesor.
  - Solo la condición estructural, sin rol dedicado: `juntia_writer` podría
    satisfacerla a mano.
  - Borrar y reinsertar: necesita la excepción también en el borrado.

## R7 · Mover a Pareja y su Deshacer

- **Decisión del plan.** `reclassify_to_shared` y `undo_reclassify_to_shared` se
  redefinen (`create or replace`) añadiendo, dentro de su transacción, un paso de
  etiqueta. Va al final, cuando ya existen el gasto anulado y su sucesor con el
  enlace (`moved_to_transaction_id` o `restored_from_transaction_id`). Con un plan
  compartido, activo o cerrado, el paso lo hace siempre `relay_outing_tag` (R6).
  Con el plan privado del Deshacer de D2, que está activo, lo hace la función
  interna normal de etiquetar:

  **Regla del Deshacer (F125-5, decidida el 30 nov 2026):** el privado restaurado
  recupera la **asociación original**, es decir, la etiqueta que conserva el
  privado anulado por Mover a Pareja (R6). Nunca la que tenga el gasto compartido
  al deshacer. Lo que haya pasado con el compartido durante los 60 s (que le
  pusieran, cambiaran o quitaran el plan) no cambia el resultado.

  | Plan original del gasto privado | Mover a Pareja | Deshacer |
  | --- | --- | --- |
  | Sin plan | nada | **sin plan**, aunque el compartido haya recibido un plan durante la ventana |
  | Compartido de esa pareja, activo o cerrado | el gasto compartido nuevo recibe el mismo `outing_id` | el privado restaurado recupera **ese** `outing_id` con `relay_outing_tag` (R6), también si el plan está cerrado (Q6, Q23). Si el plan se eliminó, la cascada borró la etiqueta original y el gasto se restaura sin plan |
  | Privado, activo | el gasto nuevo queda sin plan; la confirmación lo dice. El privado anulado conserva su etiqueta (R6) | **D2 (a):** si el plan sigue **elegible** (existe, activo y del mismo usuario), el restaurado recibe su etiqueta con la función interna normal; si se cerró o se eliminó, se restaura sin plan |
  | Privado, cerrado | se rechaza **antes de anular nada**, con el error nuevo `outingClosed` | no aplica: la operación nunca se hizo |

  **La etiqueta del gasto compartido** se queda siempre en él (anulado), como
  historial, sin cifras. El Deshacer no la borra, porque borrarla sería quitar una
  etiqueta, que está bloqueada si el plan está cerrado, y no hace falta: un gasto
  anulado no cuenta.

  **Contrato del resultado (F125-18, ronda 3).** La ronda 2 tenía `outing_restored
  = true | false | null`, pero `false` («había plan y se eliminó») y `null` («no
  había plan») no se pueden distinguir sin conservar algo: la cascada borra la
  etiqueta original. **Decisión del plan: dos campos que no exigen guardar nada
  más.**
  - `outing: { id, name } | null`: el plan que tiene el restaurado.
  - `outing_skipped: { id, name } | null`: un plan original que **sigue
    existiendo** pero no se pudo recuperar. Solo pasa con un plan privado cerrado,
    porque un compartido cerrado sí se recupera. Sirve para el aviso «{plan} está
    cerrado; el gasto volvió sin plan».
  - Un plan eliminado y la ausencia de plan dan los dos `null`. La interfaz no
    tiene nada que nombrar, porque el plan ya no existe, y en lo financiero los dos
    casos son iguales: el gasto vuelve sin plan.
  - **Descartado:** conservar el id del plan eliminado (una «lápida») para
    distinguirlo. Guarda un dato que la interfaz no puede usar y que sobrevive al
    borrado del plan, contra la idea de que eliminar un plan lo quita entero.

- **Cómo se encuentra la asociación original (D2 y F125-5).** Por la cadena
  privado restaurado → `restored_from_transaction_id` (compartido anulado) →
  `moved_from_transaction_id` (privado original, que conserva su etiqueta). El
  Deshacer ya bloquea esos dos gastos (`order by id for update`). Después bloquea el
  plan original, si existe (R9), y comprueba bajo el bloqueo su estado y su
  alcance. Garantías:
  - **atomicidad:** todo en la transacción del Deshacer; si la etiqueta falla por
    otra causa, falla el Deshacer entero;
  - **privacidad:** el evento `outing_tag / tag` del restaurado lleva
    `visible_to_user_id` = quien deshace, porque el restaurado es un gasto privado,
    también en un plan compartido (Q6). La otra persona no ve la etiqueta, ni el
    evento, ni las cifras compartidas cambian (FR-021);
  - **idempotencia:** la clave del Deshacer (`begin_write`) cubre la etiqueta; la
    misma clave devuelve el mismo resultado sin escribir nada;
  - **sin doble conteo:** el privado original y el compartido quedan anulados y
    solo el restaurado está activo. Las etiquetas de los anulados son historial y
    no cuentan.

- **Lo que no cambia.** El resto del cuerpo de las dos funciones se copia literal de
  la última definición (`20261106000400_shared_money_functions.sql`, líneas
  186–254), incluido el rechazo de un gasto financiado con meta (`JT116`). La
  prueba de regresión de 003 (`11_shared_money.test.sql`) sigue pasando sin
  cambios.
- **Orden de bloqueo.** Los dos ya bloquean pareja → gasto. El paso nuevo bloquea
  el plan **después** (ver R9).

## R8 · Anotar con plan: una sola operación

- **Contexto.** Las tres funciones de alta de P0 (`create_transaction`,
  `create_shared_expense`, `create_expense_with_goal`) están en producción.
  ADR-015 §2 pide no tocar la tabla controlada ni sus funciones.
- **Decisión del plan.** Tres funciones nuevas que **componen** las existentes en
  una transacción. Si el plan se cerró o dejó de ser compatible entre que se abrió
  la hoja y se guardó, **no se guarda nada**, y la hoja conserva lo escrito y
  ofrece «Guardar sin plan». Sin plan, Anotar sigue llamando a las funciones de P0,
  sin cambio.
- **Idempotencia del conjunto (F125-1).** La operación compuesta es la unidad de
  idempotencia, no sus partes:
  1. **Primero, antes de llamar a nada:** `begin_write` con una acción propia
     (`create_transaction_in_outing`, `create_shared_expense_in_outing` o
     `create_expense_with_goal_in_outing`) y la clave que envía el cliente. El
     fingerprint cubre **todos** los parámetros: los de la función de P0 **y**
     `p_outing_id`. Si la clave ya está completa con el mismo fingerprint, se
     devuelve el resultado guardado sin escribir nada. Si es la misma clave con otro
     cuerpo (por ejemplo, otro plan), `idempotencyKeyReused`.
  2. **Claves internas derivadas, con ámbitos distintos:** `md5(clave ‖ ':' ‖
     acción ‖ ':expense')::uuid` para la función de P0 y `md5(clave ‖ ':' ‖ acción
     ‖ ':tag')::uuid` para la etiqueta. Son deterministas, sin extensión, y no
     coinciden entre sí ni con la clave externa. La función de P0 se llama **tal
     cual, sin cambiar su firma**, con su clave derivada.
  3. La etiqueta la pone la función interna de etiquetar (no la pública), con su
     clave derivada.
  4. **Al final:** `finish_write` de la acción compuesta con el **resultado
     completo** (el del gasto que devuelve P0 y `outing: { id, name }`).
- **Qué pasa en cada caso** (pruebas de integración en `outings.test.ts`):

  | Caso | Resultado |
  | --- | --- |
  | Repetición idéntica | el mismo resultado guardado, un solo gasto y una sola etiqueta |
  | Misma clave con otro plan, u otro importe | `idempotencyKeyReused`, sin escribir nada |
  | Respuesta perdida después del commit | el reintento con la misma clave devuelve el resultado completo guardado |
  | La etiqueta falla después de crear el gasto (plan cerrado o incompatible) | se revierte toda la transacción, incluidos el gasto y los tres registros de idempotencia; reintentar con la misma clave vuelve a intentarlo desde cero |
  | Dos envíos concurrentes con la misma clave | el segundo espera al primero en la clave única de `idempotency_records` y devuelve su resultado |
- **Por qué.** FR-013 pide atomicidad en la etiqueta; un alta en dos llamadas puede
  dejar un gasto sin el plan que la persona eligió, y nadie se entera.
- **Descartado.** Añadir `p_outing_id` a las funciones de P0 (cambia firmas en
  producción); dos llamadas (estado intermedio invisible).
- **US-12.** La lista de planes activos válidos se carga con los datos de la hoja,
  como las categorías recientes, para no añadir una espera al abrir Anotar
  (SC-003; INP < 200 ms, maestro §15.7).

## R9 · Concurrencia: un orden global de bloqueo

- **El orden que ya existe en `main`** (leído en las migraciones, F125-6):
  1. `idempotency_records`: `begin_write` inserta la clave antes de bloquear nada.
     Dos llamadas con la misma clave se serializan ahí.
  2. Ámbito: `pg_advisory_xact_lock` del usuario en las escrituras privadas de
     presupuestos, metas e invitaciones, o la fila de la pareja en `groups` (`for
     update`, `lock_active_couple`) en las compartidas.
  3. `transactions`, `for update`, por `id` cuando son dos (Deshacer). Los
     triggers del ledger de metas (`goal_ledger_guard`, `goal_confirmation_guard`)
     también bloquean el gasto antes que la meta.
  4. `savings_goals`, `for update` (`lock_planning_goal`, funciones de uso y
     triggers del ledger).
  5. `goal_usage_confirmations`, por `id`.
- **Decisión del plan: Planes se añade al final de ese orden y nunca lo invierte.**

  ```text
  idempotency_records → ámbito (advisory del usuario | groups) → transactions (por id)
    → savings_goals → goal_usage_confirmations → outings (por id) → cover_photos
  ```

  Ninguna función de metas toca `outings` ni `cover_photos` de un plan, y ninguna
  de Planes bloquea una meta después de un plan.
- **Cada operación, en ese orden:**

  | Operación | Bloqueos, en orden |
  | --- | --- |
  | Crear, editar, cerrar, reabrir un plan compartido | `groups` → `outings` |
  | Lo mismo en un plan privado | advisory del usuario → `outings` |
  | Etiquetar o quitar (`tag_expenses`, `set_expense_outing`) | ámbito → gastos por `id` (`for share`, impide una anulación a medias) → plan o planes por `id` |
  | Reasignar de A a B | ámbito → gasto → A y B por `id`, nunca en el orden de la petición |
  | Eliminar un plan | ámbito → `outings` → (la cascada borra filas de `outing_transactions`; su FK solo toma `for key share` sobre `transactions`, compatible con `for share`) → con el PR C, `cover_photos` |
  | Anotar con plan | lo de la función de P0 (incluida la meta con `create_expense_with_goal`) → `outings` |
  | Mover a Pareja y Deshacer | `groups` → gastos por `id` → `outings` (relevo o etiqueta interna) |
  | Portada de un plan | ámbito → `outings` → `cover_photos` |
  | Portada de una meta | ámbito → `savings_goals` → `cover_photos` |
  | Barrido de huérfanos | `cover_photos` con `for update skip locked`; no bloquea ni metas ni planes, y la FK `on delete restrict` desde `outings.cover_id` y `savings_goals.cover_id` impide borrar una portada enlazada |

- **Triggers.** El de compatibilidad y el de bloqueo leen el gasto y el plan que la
  función ya tiene bloqueados; no toman bloqueos nuevos. El de auditoría de la
  cascada (R11) solo inserta en `audit_events`, que no se bloquea.
- **«Cerrar mientras otra persona asocia» (edge case).** El cierre y la asociación
  se serializan en el bloqueo del plan. La que llega segunda ve el estado nuevo: si
  es la asociación, falla con `outingClosed` y no aplica nada.
- **Pruebas de concurrencia** (`tests/integration/outings-races.test.ts`, con dos
  clientes, como `concurrency.test.ts` y `goal-races.test.ts`):
  - cerrar frente a asociar, y eliminar frente a asociar;
  - reasignar A→B frente a B→A sobre dos gastos (sin bloqueo mutuo);
  - Mover a Pareja frente a cerrar el plan compartido;
  - Deshacer frente a eliminar el plan privado (D2);
  - Anotar con meta y plan frente a aprobar una solicitud de uso de la misma meta;
  - dos reemplazos de portada de la misma meta o del mismo plan;
  - barrido frente a enlazar una portada.

## R10 · Idempotencia y versión

- **Decisión del plan.**
  - Todas las escrituras llevan clave de idempotencia (`begin_write`).
  - Editar un plan lleva `expected_version`; una versión vieja falla con
    `versionConflict` y la hoja lo explica (16.15).
  - Etiquetar no sube `outings.version` ni toca `outings.updated_at` (FR-020: un
    privado etiquetado no cambia ninguna fecha de «actualizado» del plan).
- **Una sola firma por operación (F125-7)**, la de `contracts/db-api.md`:
  - **`close_outing` y `reopen_outing` reciben `p_expected_version`.** Bajo el
    bloqueo:
    1. si el plan ya está en el estado pedido, devuelven el plan actual, sin evento
       ni versión nueva, aunque la versión no coincida: el resultado que se pedía
       ya es verdad;
    2. si no, y la versión no coincide, `versionConflict`;
    3. si no, cambian el estado y suben la versión.
  - **`tag_expenses` recibe `p_transaction_ids uuid[]`** (1–200, sin repetidos).
    No hace falta un `expected_status` por gasto, porque el único estado admitido
    es `active`. **Una selección obsoleta** se detecta bajo el bloqueo, gasto por
    gasto: si alguno no existe o no es visible, está anulado, ya no es compatible
    con el plan o ya está en **otro** plan, se devuelve `outingSelectionChanged`
    con la lista de ids afectados, que el llamador ya veía, y no se aplica ninguno
    (FR-014). Un gasto que ya está en **este** plan cuenta como hecho, sin escribir.
- **Repetir una operación ya completada:**
  - **con la misma clave**, devuelve el resultado guardado sin escribir nada
    (`begin_write`), aunque el estado haya cambiado después;
  - **con una clave nueva**, se evalúa contra el estado actual: cerrar un plan ya
    cerrado devuelve el plan sin cambios, y añadir gastos que ya están en el plan
    devuelve `tagged: 0`.

## R11 · Privacidad: dónde se pone cada filtro

- **Decisión del plan.**
  - Las cifras compartidas salen siempre de un filtro explícito por
    `group_id = o.group_id and status = 'active'` (ADR-015 §4; FR-021).
  - La línea «Tus gastos privados en este plan» sale de una rama separada,
    filtrada por `owner_user_id = auth.uid()`, y nunca se suma a otra cifra.
  - La RLS de `outing_transactions`: una etiqueta es visible solo si quien lee ve
    **el gasto** y **el plan** (ADR-015 §2.4).
  - `outings.updated_at` y `outings.version` no cambian al etiquetar (R10).
  - Errores: etiquetar un gasto que el llamador no ve devuelve el mismo
    `transactionNotFound` que hoy, nunca uno que revele que existe.
  - Auditoría: el evento `outing / delete` lleva como mucho el número de gastos
    **compartidos**; cada etiqueta privada que cae por la cascada va en un evento
    `outing_tag / untag` con `visible_to_user_id` = su dueña (ADR-015 §5).
- **Cómo se audita lo que borra la cascada sin ampliar ninguna lectura
  (F125-4).** `delete_outing` corre como `juntia_writer`, pero con la RLS del
  llamador, así que no puede leer los gastos privados de la otra persona, y no se
  le da esa lectura. En su lugar:
  1. **Dueña guardada en la etiqueta.** `outing_transactions` lleva una columna
     `private_owner_user_id` (nula si el gasto es compartido). La rellena la
     función de etiquetar al insertar, desde el gasto que el llamador sí ve, y un
     trigger la contrasta con el gasto. Nunca cambia, porque el contexto de un
     gasto no cambia: Mover a Pareja crea otro gasto. Solo la ve quien ve la
     etiqueta, es decir, la dueña.
  2. **Trigger `after delete` de `outing_transactions`.** Es `security definer` de
     `juntia_writer` y solo actúa si se cumplen dos condiciones:
     - el borrado viene de la cascada: el plan de `OLD` ya no existe;
     - la etiqueta era de un privado: `OLD.private_owner_user_id` no es nulo.

     Entonces inserta un evento `outing_tag / untag` con:
     - `actor_user_id = auth.uid()`, el actor real, que la cascada conserva porque
       corre dentro de la petición de quien elimina;
     - `visible_to_user_id = OLD.private_owner_user_id`;
     - en `after`, solo el plan y el gasto de **esa** etiqueta.

     El trigger lee solo `OLD`, que la acción referencial le entrega, y no consulta
     `transactions`.
  3. **Evento público y resultado.** El evento `outing / delete` y el resultado de
     `delete_outing` cuentan solo las etiquetas con `private_owner_user_id` nulo
     que el llamador ve, es decir, los gastos compartidos. Ningún recuento ni id de
     privados sale de la función.
  4. Un borrado normal de una etiqueta (quitar o cambiar de plan) lo audita su
     propia función; el trigger no lo duplica, porque el plan sigue existiendo.
- Es un evento **por etiqueta** privada, cada uno clasificado para su dueña.
  ADR-015 §5 pide que las etiquetas privadas vayan en eventos aparte con
  `visible_to_user_id` de la dueña, y no exige agruparlas.
- **`[V]` ADR-015 V1 y V5**, en pgTAP:
  - la cascada **borra físicamente** las etiquetas de privados ajenos (se comprueba
    como dueño de la tabla, con un recuento de 0);
  - los eventos tienen el actor real (Tomás cuando elimina Tomás), la clasificación
    (`visible_to_user_id` = Sara) y el contenido (sin datos de otros gastos);
  - el evento público dice «2»;
  - ninguna cuenta lee `audit_events`.

  **Si la acción referencial no disparara el trigger** con `OLD` completo,
  `delete_outing` borraría primero las etiquetas con un `delete … returning` como
  `juntia_writer`. Eso tampoco amplía la lectura, porque `returning` solo devuelve
  las filas que la política de borrado del escritor deja borrar. **Pero eso no
  incluiría las ajenas**, así que ese respaldo **no sirve**: si la `[V]` falla, el
  plan se para y vuelve a revisión.
- **Por eso V1 pasa a ser una `[V]` que decide cómo se construye.** La
  documentación de Postgres dice dos cosas que la sostienen:
  - las acciones referenciales se implementan como triggers del sistema y
    disparan los triggers de fila de la tabla hija;
  - las comprobaciones de integridad referencial ignoran la seguridad por filas
    del dueño de la tabla. Ninguna tabla de `juntia_data` usa `force row level
    security`; se comprobó con un `grep` en las 13 migraciones, sin resultados.

  Pero la regla es pegar la salida, no la documentación. Esta fase no escribe en
  `juntia-dev` ni tiene Docker (decisión 17), así que la sonda la ejecuta el
  gestor, dentro de una transacción que termina en `rollback` y sin dejar nada:

  ```sql
  begin;
  create schema sonda_v1;
  create table sonda_v1.p(id int primary key);
  create table sonda_v1.c(id int primary key, p int references sonda_v1.p on delete cascade, owner uuid);
  create table sonda_v1.log(c_id int, owner uuid, who text, uid text);
  alter table sonda_v1.c enable row level security;           -- sin políticas: authenticated no ve nada de c
  alter table sonda_v1.p enable row level security;
  create policy p_all on sonda_v1.p for all to authenticated using (true);
  grant usage on schema sonda_v1 to authenticated;
  grant select, delete on sonda_v1.p to authenticated;
  create function sonda_v1.after_del() returns trigger language plpgsql security definer set search_path='' as $$
  begin
    if not exists (select 1 from sonda_v1.p where id = old.p) then
      insert into sonda_v1.log values (old.id, old.owner, current_user, current_setting('request.jwt.claim.sub', true));
    end if;
    return old;
  end $$;
  create trigger c_after_del after delete on sonda_v1.c for each row execute function sonda_v1.after_del();
  insert into sonda_v1.p values (1);
  insert into sonda_v1.c values (10, 1, gen_random_uuid()), (11, 1, null);
  set local role authenticated;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
  delete from sonda_v1.p where id = 1;
  reset role;
  select count(*) as quedan from sonda_v1.c;                  -- esperado: 0
  select * from sonda_v1.log order by c_id;                   -- esperado: 2 filas, uid = …aa
  rollback;
  ```

  **Bloquea el merge de este PR hasta que el gestor pegue la salida**, o hasta que
  los fundadores acepten moverla a la primera tarea del PR A, con parada si falla.
  Ver la tabla de `[V]` de `plan.md`.

## R12 · Fotos: subida, lectura y borrado (PR C)

- **Subida.** `[P]` de forma, no de alcance: ADR-014 §4 dice «una acción del
  servidor». En Next 16 una Server Action acepta por defecto **1 MB** de cuerpo
  (`serverActions.bodySizeLimit`, documentación del paquete instalado), y una
  portada son dos variantes de hasta 1,5 MB cada una.
  - **Decisión del plan:** un **Route Handler** `POST /api/covers`, que sí es una
    acción del servidor en el sentido del ADR, con su propio tope de 3,2 MB, por
    debajo de los 4,5 MB de Vercel.
  - **Cómo se aplica el tope (F125-12).** No se confía en `Content-Length`:
    - si falta o pasa de 3,2 MB, `413` sin leer;
    - aunque esté y sea menor, el cuerpo se lee como flujo **contando bytes**, y al
      pasar de 3,2 MB se corta la lectura y se responde `413`. Eso cubre una
      cabecera falsa o un cuerpo real mayor que la cabecera;
    - si el cuerpo leído no coincide con `Content-Length`, `400`.
    - Pruebas de integración de los cuatro casos: sin cabecera, cabecera mayor que
      el tope, cabecera menor que el cuerpo real y cuerpo truncado.
  - **Por qué:** subir `bodySizeLimit` para todas las Server Actions amplía la
    superficie de todas ellas para servir a una sola.
  - **Alternativa** si el revisor lee el ADR al pie de la letra: Server Action con
    `experimental.serverActions.bodySizeLimit: '3.2mb'`.
- **Flujo.**
  1. El cliente decodifica la foto, aplica la orientación, genera `full` (≤ 2048
     px) y `thumb` (≤ 640 px) con `canvas.toBlob('image/jpeg', 0.82)` y quita los
     segmentos que no estén en la lista blanca. El limpiador va siempre, no solo si
     un navegador emite un segmento extra: es barato y el servidor revalida.
  2. El Route Handler comprueba la sesión, los tamaños y la lista blanca de
     marcadores de ADR-014 §4 en las dos variantes, sin librería nueva, y calcula el
     `sha256` y los bytes de cada una.
  3. `begin_cover` crea la fila `pending` con esos `sha256` y bytes; el Route
     Handler sube las dos variantes con la sesión de quien llama; `attach_cover`
     la pasa a `ready` y la enlaza. El detalle de estados está abajo.
  4. Desenlaza la anterior en la misma transacción y, después del commit, borra
     su prefijo con la API de Storage.
- **Frontera de seguridad: los bytes no validados no se publican (F125-2).**
  - **El problema.** Con la sesión de la persona, todo lo que hace el Route Handler
    lo podría hacer ella directamente: subir bytes por la API de Storage a su
    prefijo y llamar a `attach_cover`. La base de datos no puede leer los bytes de
    Storage, así que `attach_cover` no puede acreditar que lo almacenado es lo
    validado. Sin una credencial de servidor, la validación de la subida no es una
    frontera por sí sola.
  - **La frontera que propone el plan:** la publicación pasa siempre por la ruta de
    lectura, que **revalida en cada descarga**, y Storage niega todo lo demás.
    1. **La ruta de lectura** descarga la variante, comprueba que su `sha256` es el
       registrado en `cover_photos` y vuelve a pasar la lista blanca de marcadores
       antes de responder `200`. Si algo no cuadra, responde `404`, no sirve nada y
       deja el `cover_id` en el log del servidor, sin datos de la imagen. El barrido
       hace la misma comprobación y desenlaza esa portada (vuelve el fallback). Un `304` solo se da con el ETag del
       `sha256` registrado, que solo existe si una descarga anterior pasó esa
       comprobación. Recorrer los marcadores de 600 KB y calcular su hash cuesta
       milisegundos.
    2. **Storage, con políticas más estrechas que las de ADR-014 §2:**
       - **insertar:** solo en las dos rutas de una fila `pending` creada por quien
         llama hace menos de 23 h, y sin `upsert`;
       - **leer:** solo objetos de una portada `ready` **y enlazada** a una meta o
         un plan que quien llama ve. Nadie lee directamente un objeto pendiente o
         desenlazado, ni siquiera quien lo subió;
       - **borrar:** solo objetos de una portada **no enlazada**. Un objeto
         enlazado no se puede borrar ni sustituir, así que los bytes de una portada
         publicada no cambian después de enlazarla;
       - **actualizar:** nunca.
    3. **`attach_cover`** comprueba en `storage.objects` que existen los dos
       objetos de la fila, con `metadata->>'size'` igual a los bytes registrados y
       `metadata->>'mimetype'` = `image/jpeg`. Es una comprobación de coherencia,
       no de contenido: el contenido lo garantiza el punto 1.
  - **Lo que queda abierto, dicho sin rodeos.** Una integrante que esquive la app
    a propósito puede subir bytes propios sin validar, llamar a `attach_cover` con
    un `sha256` inventado y dejar esos bytes legibles **directamente por la API de
    Storage** para su pareja. La app nunca los sirve, porque falla el punto 1, y
    ninguna tercera persona puede leerlos. Solo se expone lo que ella misma subió,
    a quien ya comparte la pareja con ella.
  - **Cerrar también ese hueco exige una credencial de servidor** (un rol dedicado
    solo al bucket `covers`, con el que `authenticated` no tendría ningún permiso
    sobre `storage.objects`). Eso amplía permisos y cambia ADR-013 y ADR-014, así
    que no lo decide el plan.
  - Las políticas del punto 2 **cambian las aceptadas de ADR-014 §2**: hoy dicen
    «leer, crear y borrar solo si el primer segmento…». Por eso todo esto es una
    **propuesta de reconciliación de ADR-014** para los fundadores (`plan.md`,
    «Para los fundadores», P-1). Bloquea el PR C, no el A ni el B.
- **Ciclo de vida de una portada (F125-9).**

  ```text
  (sin fila) ──begin_cover──▶ pending ──subir full y thumb──▶ pending con 2 objetos
                                 │                                   │
                                 │ > 24 h o abandono                 │ attach_cover (todas las comprobaciones)
                                 ▼                                   ▼
                              huérfano ◀──── desenlace (reemplazo, quitar, eliminar) ──── ready + enlazada
  ```

  - **`begin_cover`** (idempotente por clave). Recibe la entidad, `expected_version`,
    los dos `sha256` y los dos tamaños. Comprueba bajo bloqueo la autorización y,
    si es un plan, que esté activo. Crea la fila `pending` con la entidad destino
    guardada y devuelve `cover_id` y las dos rutas. La misma clave devuelve el
    mismo `cover_id`.
  - **Subida.** Cada variante es un `insert` en Storage sin `upsert`. Si falla una
    y la otra no, la fila sigue `pending` y el cliente reintenta solo la que falta;
    volver a subir una que ya existe da conflicto, y el Route Handler lo trata como
    «ya está». Ninguna portada parcial llega a `ready`, porque `attach_cover` exige
    los dos objetos.
  - **`attach_cover`** (idempotente por clave). Bloquea ámbito → entidad → portada
    (R9) y comprueba, en este orden:
    1. la fila sigue `pending`, es de quien llama y se creó hace menos de 23 h. Así
       nunca compite con el barrido, que solo toca las de más de 24 h;
    2. **autorización vigente:** dueña, o integrante activa de la pareja en ese
       momento (si se perdió la membresía entre la validación y la publicación,
       `notAuthorized`);
    3. la entidad existe, es la de la fila y, si es un plan, está `active`. Si se
       cerró entre `begin_cover` y `attach_cover`, `outingClosed`;
    4. `expected_version` coincide (`versionConflict`);
    5. los dos objetos existen con su tamaño y su tipo (punto 3 de la frontera).

    Si todo pasa: `ready`, enlaza, sube la versión de la entidad y desenlaza la
    anterior en la misma transacción. Si algo falla, no cambia nada y la fila queda
    `pending`, como huérfano recuperable.
  - **Reintento con la respuesta perdida** después de subir las dos variantes y de
    `attach_cover`: la misma clave de `attach_cover` devuelve el resultado guardado.
    Si la respuesta se perdió antes de `attach_cover`, el Route Handler vuelve a
    llamar con la clave de `begin_cover` (mismo `cover_id`), ve que los objetos
    existen y sigue.
  - **Dos reemplazos simultáneos:** los dos crean su `pending`. El primero en
    `attach_cover` sube la versión, y el segundo recibe `versionConflict`; su fila
    queda como huérfano.
  - **Barrido concurrente con un enlace.** El barrido toma la fila con `for update
    skip locked` y solo borra las `pending` de más de 24 h y las `ready` sin enlace.
    `attach_cover` solo acepta las de menos de 23 h, y la FK `on delete restrict`
    impide borrar una enlazada. Las dos operaciones nunca actúan sobre la misma
    fila a la vez.
- **Huérfanos.** No se añade estado nuevo. Un huérfano es una fila `pending` de más
  de 24 h, o `ready` sin ninguna meta ni plan que la enlace. El barrido de ADR-014
  §5 los borra con sus dos objetos. Un fallo del borrado inmediato no reabre el
  acceso, porque ni la ruta ni las políticas de Storage lo autorizan.
- **Lectura.** `GET /api/covers/{cover_id}/{full|thumb}`, con la opción (a) de
  ADR-014 §2 (`contracts/covers-api.md`).
- **Metas.** Q16 (a): el mismo mecanismo se activa en `GoalCard` y en la meta
  inmersiva, con `goal-photo-{id}`, que ya existe. Las `[V]` de BRAND §5 (scrim y
  luminancia) y de MOTION_SYSTEM §4 entran con ello (ADR-014 §7).

## R13 · Navegación y rutas

- **Decisión del plan.** `/actividad/planes` y `/actividad/planes/[id]`, como Q3 y
  el prompt de diseño. El segmento estático `planes` tiene prioridad sobre
  `/actividad/[id]` (detalle de un gasto, cuyos ids son UUID), así que no hay
  choque. `src/lib/routes.ts` ya protege todo `/actividad/…`. El segmentado
  «Movimientos · Planes» va en `src/features/activity`; la carpeta de la función es
  `src/features/outings` (Q2).

## R14 · Exportación

- **Decisión del plan.**
  - **JSON:** una colección nueva `outings` con los planes que quien exporta ve, y
    `outing_id` en cada movimiento exportado.
  - **CSV:** una columna nueva al final, `outing_name`, vacía si no hay plan.
- **Metadatos de las portadas (F125-10; ADR-014 §5).** Desde el PR C, cada plan y
  cada meta exportados llevan `cover`: `null`, u `{ width, height, focal_x,
  focal_y, full_bytes, thumb_bytes, created_at }`. Nunca las rutas internas, los
  `sha256` (que solo sirven de ETag) ni los binarios. La interfaz lo dice al subir.
  `planning-export.test.ts` lo cubre para metas y `export.test.ts` para planes.
- **Privacidad.** Las etiquetas salen del mismo `join` con RLS que Actividad: un
  gasto privado ajeno no se exporta, y por tanto tampoco su etiqueta (ADR-015,
  «Consecuencias»).
- **Descartado.** Un segundo CSV de planes: la exportación actual es un archivo por
  formato (`src/lib/db/export.ts`).

## R15 · Copia, restauración y borrado de cuenta

- **PR A.** `12_restore_schema.test.sql` y el inventario de restauración incluyen
  las tablas nuevas.
- **Borrado administrativo de cuentas (F125-17).** El procedimiento de la 005
  (`scripts/account-deletion/delete-account.sql`, lanzado por `run.mjs`) corre como
  **dueño de las tablas**, sin sesión de usuario: `auth.uid()` es nulo. Ya bloquea
  todas las tablas en un orden fijo, suspende por nombre los triggers de solo
  inserción, borra en orden de dependencias y comprueba al final con `scope.sql`
  que no queda nada.
  - **Este PR no cambia el script.** El PR A lo amplía así:
    1. **Bloqueo:** `outings` y `outing_transactions` se añaden a la lista de
       `lock table` (y `cover_photos` con el PR C).
    2. **Alcance (`scope.sql`):** `del_outings` son los planes privados de las
       personas del alcance y, si se borra la pareja, los compartidos.
       `del_outing_tags` son las etiquetas de esos planes y las de los gastos de
       `del_transactions`. Los recuentos previos y finales (`del_counts` y el cierre)
       incluyen las dos tablas y los eventos de auditoría de abajo.
    3. **Triggers:** se suspenden por nombre, como los de solo inserción, el de
       auditoría de la cascada (`outing_tags_cascade_audit`) y el de bloqueo del
       plan cerrado (`outing_tags_closed_guard`). Así borrar planes cerrados y sus
       etiquetas no se rechaza, y no se escribe ningún evento con actor nulo. El
       trigger de auditoría, además, **falla** si alguna vez se dispara sin usuario
       (`data-model.md` §2).
    4. **Borrado**, antes de los gastos y en este orden: `outing_transactions` de
       `del_outing_tags`, después `outings` de `del_outings`, porque las etiquetas
       apuntan a los dos. Con el PR C, `cover_photos` del alcance. Los objetos de
       Storage los borra el modo `account` de `covers-reconcile`.
    5. **Auditoría:** el `delete` de `audit_events` pasa de `actor_user_id in
       del_users` a `actor_user_id in del_users **or** visible_to_user_id in
       del_users`. Así se borran también los eventos clasificados para la persona
       borrada, aunque los haya causado otra.
    6. **Cierre:** `scope.sql` ya detiene el procedimiento si un actor externo tiene
       auditoría sobre una entidad del alcance (F87-1). Se añade la misma parada si
       queda un evento con `visible_to_user_id` del alcance y un actor de fuera.
       Hoy no puede pasar: la pareja se borra entera (D2 de la 005) y no hay salida
       de la pareja (ADR-003, sin implementar). Si alguna vez pasa, el
       procedimiento se para en lugar de dejar datos clasificados de una cuenta
       borrada.
    7. **Reactivación:** los triggers suspendidos se reactivan en el mismo paso 5
       del script, y las claves diferidas se comprueban dentro de la transacción,
       como hoy.
  - **El contrato** `specs/005-gate-mvp-1/contracts/account-deletion.md` se
    actualiza en el PR A con estos pasos. El de Storage va en el PR C (ADR-014 §5).
    Los dos se mergean después de 005-T109.
  - **Prueba** (`tests/integration/account-deletion.test.ts`, el ensayo de
    borrado): una pareja con un plan compartido **cerrado** y uno activo, gastos
    compartidos y un privado de Sara en el compartido, un plan privado de cada uno,
    y un plan eliminado antes por Tomás, que dejó un evento con actor Tomás y
    `visible_to_user_id` = Sara. Después del borrado:
    - quedan cero filas del alcance en `outings`, `outing_transactions` y
      `audit_events`, buscando tanto por `actor_user_id` como por
      `visible_to_user_id`;
    - el procedimiento no escribió ningún evento nuevo con actor nulo;
    - los triggers suspendidos vuelven a estar activos;
    - y, como hoy, otra pareja fuera del alcance queda intacta.
- **PR C (F125-10).** Un script de mantenimiento, `scripts/covers-reconcile`, con
  tres modos y una regla común: **una portada lógica se conserva entera o se
  desenlaza entera**, y nunca se borra una variante suelta (ADR-014 §5).
  - **`sweep`:** el barrido de huérfanos de R12, con la revalidación de `sha256`.
    Lo corre el gestor **antes de cada copia semanal** (`scripts/backup.sh` lo
    llama primero) y **antes de cada borrado de cuenta**.
  - **`restore`:** después de restaurar la base de datos, desenlaza toda portada
    `ready` a la que le falte una variante en Storage, o cuyo `sha256` no
    coincida, y su meta o su plan vuelven al fallback. Se añade como un paso de
    `scripts/restore-drill.sh` y del procedimiento de restauración real de la
    24.9.
  - **`account`:** lista y borra con la API de Storage los objetos de `u/{id}/` y,
    si se borra la pareja, los de `g/{group_id}/`, y deja el recuento en el
    manifiesto.

  Todos usan la sesión de quien los ejecuta, y no `service_role`. Si para listar
  prefijos ajenos hiciera falta una credencial, el paso se queda en manual y se
  documenta, sin ampliar permisos (P-1). Paso de Storage del borrado de cuenta. El cambio al contrato
  `specs/005-gate-mvp-1/contracts/account-deletion.md` lo exige ADR-014 §5 «en el
  PR que implemente este ADR». Ese PR se mergea después de 005-T109, con la 005
  declarada. Este PR documental **no** lo toca (ver «Conflictos» en `plan.md`).

## R16 · Pruebas y E2E

- **Decisión del plan.** Ninguna spec E2E nueva (Q20, FR-082). La spec E2E 3,
  «Pareja 50/50 y liquidación» (`tests/e2e/couple-settle.e2e.ts`), gana un paso:
  anotar un gasto compartido con un plan y leer su total en el detalle. Lo demás,
  en la capa más baja que detecta el fallo (`docs/TESTING.md` §1):
  - **pgTAP:** RLS con tres cuentas, compatibilidad, bloqueo, auditoría,
    idempotencia, cascada y Storage;
  - **dominio:** cifras, presupuesto, desglose, `plan_paid` y `plan_share`, y la
    matriz de Q24;
  - **integración:** invariancia por etiqueta y transición de financiación,
    concurrencia, exportación y la ruta de portadas;
  - **componentes:** selector, estados y bloqueo en la interfaz.
- **Accesibilidad.** Un área nueva, `planes`, en `tests/a11y/route-registry.ts`,
  con las rutas de la lista y del detalle.

## R18 · Migraciones y despliegues: primero la base, después el código (F125-11)

- **Contexto.** Un merge a `main` despliega solo en producción (Vercel). Si el
  código que lee una tabla o llama a una función llega antes que su migración,
  producción falla. Las migraciones de producción las aplica el gestor, con el
  «sí» de Alejandro antes de cada paso de escritura.
- **Regla: ninguna migración de producción antes de 005-T109** (decisión 31.7).
- **Decisión del plan:** expandir antes de usar. Cada migración es aditiva y
  compatible con el código que ya está en producción, se aplica **antes** del
  merge del PR que la usa y se verifica antes de mergear.

  | Paso | Precondición | Acción | Guardia |
  | --- | --- | --- | --- |
  | A.1 | 005-T109 mergeado; PR A con GO y gate de CI en verde | el gestor aplica las dos migraciones de A en producción | `supabase migration list` muestra las dos; una consulta de diagnóstico confirma las tablas, la vista, las funciones y la firma intacta de `reclassify_to_shared` |
  | A.2 | A.1 verificado | merge de A, que se despliega solo | el código de A solo usa lo que A.1 creó; la exportación se prueba en producción con una cuenta de un fundador |
  | B | A en producción y verificado | merge de B (sin migraciones) | ninguna |
  | C.1 | B en producción; P-1 decidida; PR C con GO y gate en verde | el gestor aplica la migración de C (bucket, políticas, tabla y columnas) | diagnóstico del bucket, de las políticas y de las columnas `cover_id` |
  | C.2 | C.1 verificado | merge de C | la interfaz de foto solo aparece si la ruta de subida existe, y la migración ya está aplicada |

- **Por qué es seguro aplicar la migración antes del código.**
  - Las tablas, las columnas nulas, las vistas y las funciones nuevas no las usa
    el código en producción.
  - La ampliación de las restricciones de `audit_events` solo admite valores
    nuevos.
  - `reclassify_to_shared` y su Deshacer conservan la firma y sus errores. Su
    resultado gana campos (`outing`, `outing_dropped`, `outing_skipped`), y los
    adaptadores actuales los ignoran; una prueba de integración del PR A lo
    comprueba con el adaptador de `main`.
  - Sin etiquetas todavía, el paso nuevo no hace nada.
- **Vuelta atrás.** Revertir el código no exige revertir la migración, que sigue
  siendo compatible. Una migración no se revierte en producción sin un PR propio.
- **Guardia contra el orden equivocado.** La checklist del PR (en `tasks.md`)
  exige pegar la salida de `supabase migration list` de producción **antes** de
  pedir el merge de A y de C. El gestor no mergea sin ella.

## R19 · «Hoy» y la zona horaria (F125-15)

- **Decisión del plan.** «Hoy», para la sugerencia de Anotar y la tarjeta de
  Inicio, es la fecha en `America/Bogota`, con el helper que ya existe,
  `todayInBogota` (`src/domain/transactions/index.ts`). Nunca la fecha UTC del
  servidor ni la del dispositivo. `pickSuggestedOuting` recibe `today` como
  parámetro, sin leer el reloj, para probarlo sin ambigüedad.
- **Pruebas cerca de medianoche:**
  - 23:59 de Bogotá (04:59 UTC del día siguiente): todavía es el día de Bogotá;
  - 00:00 y 00:01 de Bogotá (05:00 y 05:01 UTC): ya es el día nuevo;
  - un plan que termina «hoy» deja de sugerirse a las 00:00 de Bogotá, no a las
    00:00 UTC.

## R17 · Lo que no necesita investigación

- **Dependencias nuevas:** ninguna. La lista blanca de JPEG se recorre a mano
  (ADR-014 §4); el reencuadre usa `canvas`.
- **ADR nuevo:** ninguno. Todo lo de arriba cabe en ADR-013, ADR-014 y ADR-015,
  **salvo las políticas de Storage de R12**, que estrechan las de ADR-014 §2 y van
  como propuesta de reconciliación de ADR-014 (P-1 en `plan.md`). La deciden los
  fundadores y la registra un PR documental antes del PR C.
  Las dos preguntas que no cabían en ellos fueron a los fundadores (`plan.md`, D1 y
  D2), que las decidieron el 30 de noviembre de 2026: D1(b) y D2(a).
