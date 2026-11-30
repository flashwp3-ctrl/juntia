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
  2. **PR A** `…_outings_move_to_pair.sql`: `create or replace` de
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
  - **La excepción de Mover a Pareja** (ADR-015 §5): el trigger admite la
    **inserción** en un plan cerrado solo si el gasto que se etiqueta es el
    **sucesor legítimo** de un gasto que ya está en ese plan:
    - Mover a Pareja: el gasto nuevo es el `moved_to_transaction_id` de un gasto
      privado anulado que lleva una etiqueta del **mismo** `outing_id`;
    - Deshacer: el privado restaurado tiene `restored_from_transaction_id` = un
      gasto compartido anulado que lleva una etiqueta del **mismo** `outing_id`.

    La condición es estructural: no depende de una variable de sesión que otro
    llamador podría fijar, ni del identificador de transacción (que cambia dentro
    de un bloque `exception` de PL/pgSQL). Un gasto tiene como máximo un sucesor y
    una etiqueta (la clave primaria es `transaction_id`), así que la excepción no
    se puede reutilizar. Además, la función pública de etiquetar comprueba el
    estado antes de insertar y nunca llega al trigger con un plan cerrado.
- **Por qué la inserción y no el borrado.** Se elige la alternativa que ADR-015 §5
  ofrece al plan: **conservar** la etiqueta del gasto anulado y **añadir** la del
  nuevo. Es coherente con Q22 (un gasto anulado conserva su etiqueta para la
  auditoría), deja la excepción solo en la inserción y las lecturas ya excluyen los
  anulados.
- **`[V]` ADR-015 V3** comprueba lo construido: los cuatro casos de bloqueo, la
  edición del importe y la anulación que siguen funcionando, el rechazo de
  eliminar un plan cerrado y que la excepción no se alcanza desde una llamada
  directa (pgTAP).
- **Descartado.**
  - Una variable de sesión `set_config('juntia.…')` como llave: un llamador con
    SQL podría fijarla. Por PostgREST no puede, pero la prueba tiene que valer
    también para `juntia_writer`.
  - Comparar el `xmin` de la fila con la transacción actual: falla dentro de una
    subtransacción.
  - Borrar y reinsertar: necesita la excepción también en el borrado.

## R7 · Mover a Pareja y su Deshacer

- **Decisión del plan.** `reclassify_to_shared` y `undo_reclassify_to_shared` se
  redefinen (`create or replace`) añadiendo, dentro de su transacción, un paso de
  etiqueta. Va al final, cuando ya existen el gasto anulado y su sucesor con el
  enlace (`moved_to_transaction_id` o `restored_from_transaction_id`) que necesita
  el trigger de R6:

  | Plan del gasto de origen | Mover a Pareja | Deshacer |
  | --- | --- | --- |
  | Sin plan | nada | nada |
  | Compartido de esa pareja, activo o cerrado | el gasto compartido nuevo recibe el mismo `outing_id` | el privado restaurado recibe el mismo `outing_id` que llevaba el compartido (un privado en un plan compartido es válido, Q6), con la excepción de R6 si está cerrado |
  | Privado, activo | el gasto nuevo queda sin plan; la confirmación lo dice. El privado anulado conserva su etiqueta (R6) | **D2 (a), decidida el 30 nov 2026:** si el plan sigue **elegible** (existe, activo y del mismo usuario), el privado restaurado recibe su etiqueta; si no, se restaura sin plan y el resultado lo dice (`outing_restored: false`) |
  | Privado, cerrado | se rechaza **antes de anular nada**, con el error nuevo `outingClosed` | no aplica: la operación nunca se hizo |

- **Deshacer con plan privado (D2).** La asociación original se encuentra por la
  cadena privado restaurado → `restored_from_transaction_id` (compartido anulado) →
  `moved_from_transaction_id` (privado original, que conserva su etiqueta). Se
  bloquea ese plan después de los gastos (R9) y se comprueba la elegibilidad
  después del bloqueo. Un plan activo no necesita la excepción de R6. Garantías:
  - **atomicidad:** todo en la transacción del Deshacer; si la etiqueta falla por
    otra causa, falla el Deshacer entero;
  - **privacidad:** evento `outing_tag / tag` con `visible_to_user_id` = quien
    deshace; la otra persona no ve el plan, la etiqueta ni el evento;
  - **idempotencia:** la clave del Deshacer cubre la etiqueta;
  - **sin doble conteo:** solo el privado restaurado está activo; los dos anulados
    no cuentan en ninguna cifra.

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
  una transacción: llaman a la función de P0 tal cual (con su clave de
  idempotencia) y después etiquetan con una clave derivada. Si el plan se cerró o
  dejó de ser compatible entre que se abrió la hoja y se guardó, **no se guarda
  nada** y la hoja conserva lo escrito y ofrece «Guardar sin plan». Sin plan,
  Anotar sigue llamando a las funciones de P0, sin cambio.
- **Por qué.** FR-013 pide atomicidad en la etiqueta; un alta en dos llamadas puede
  dejar un gasto sin el plan que la persona eligió, y nadie se entera.
- **Descartado.** Añadir `p_outing_id` a las funciones de P0 (cambia firmas en
  producción); dos llamadas (estado intermedio invisible).
- **US-12.** La lista de planes activos válidos se carga con los datos de la hoja,
  como las categorías recientes, para no añadir una espera al abrir Anotar
  (SC-003; INP < 200 ms, maestro §15.7).

## R9 · Concurrencia: un orden global de bloqueo

- **Decisión del plan.** Toda función que escriba en Planes bloquea en este orden,
  y nunca al revés: **pareja (`groups`) → gastos (por `id`) → plan (`outings`, por
  `id` si son dos) → portada (`cover_photos`)**. Es el orden que ya siguen
  `reclassify_to_shared` (pareja → gasto) y las funciones de metas.
  - Etiquetar o quitar: gasto `for share` (impide una anulación concurrente a
    medias), luego plan `for update`, luego comprueba estado y compatibilidad.
  - Cerrar, reabrir, editar y eliminar: solo el plan `for update`, con
    `expected_version`.
  - Cambiar de plan: los dos planes, por `id`.
- **«Cerrar mientras otra persona asocia» (edge case).** El cierre y la asociación
  se serializan en el bloqueo del plan. La que llega segunda ve el estado nuevo: si
  es la asociación, falla con `outingClosed` y no aplica nada.
- **Prueba.** Integración con dos clientes concurrentes, como
  `tests/integration/concurrency.test.ts` y `goal-races.test.ts`.

## R10 · Idempotencia y versión

- **Decisión del plan.**
  - Todas las escrituras llevan clave de idempotencia (`begin_write`).
  - Editar un plan lleva `expected_version`; una versión vieja falla con
    `versionConflict` y la hoja lo explica (16.15).
  - **Cerrar y reabrir son idempotentes por estado:** si el plan ya está en el
    estado pedido, devuelven el estado actual sin nuevo evento ni nueva versión.
  - Etiquetar no sube `outings.version` ni toca `outings.updated_at` (FR-020: un
    privado etiquetado no cambia ninguna fecha de «actualizado» del plan).
- **«Añadir gastos»** recibe la lista de `(transaction_id, expected_status)` y
  aplica todo o nada (FR-014); si un gasto se anuló o cambió de contexto, devuelve
  `outingSelectionChanged` sin aplicar ninguno.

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
- **Cómo la cascada audita lo que borra.** La función de eliminar, antes del
  `delete`, recorre las etiquetas del plan como `juntia_writer` (que tiene la
  política de lectura de escritor) y emite un evento por dueña de privados; no lo
  hace un trigger de la cascada, porque un trigger no sabe quién es el actor de la
  eliminación.
- **`[V]` ADR-015 V1.** La cascada borra etiquetas de privados ajenos aunque la
  RLS impida verlas. La documentación de Postgres dice que las comprobaciones de
  integridad referencial ignoran la seguridad por filas; se comprueba con pgTAP en
  el PR A. **Si fallara**, la función de eliminar borra las etiquetas
  explícitamente como `juntia_writer` antes de borrar el plan, con el mismo
  contrato de auditoría: el diseño no cambia de forma.

## R12 · Fotos: subida, lectura y borrado (PR C)

- **Subida.** `[P]` de forma, no de alcance: ADR-014 §4 dice «una acción del
  servidor». En Next 16 una Server Action acepta por defecto **1 MB** de cuerpo
  (`serverActions.bodySizeLimit`, documentación del paquete instalado), y una
  portada son dos variantes de hasta 1,5 MB cada una.
  - **Decisión del plan:** un **Route Handler** `POST /api/covers`, que sí es una
    acción del servidor en el sentido del ADR, con su propio tope de 3,2 MB
    comprobado antes de leer el cuerpo (por debajo de los 4,5 MB de Vercel).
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
     marcadores de ADR-014 §4 en las dos variantes, sin librería nueva.
  3. Crea la fila `pending` por función, sube las dos variantes con la sesión de
     quien llama (la RLS del bucket aplica) y llama a la función que la marca
     `ready` y la enlaza al plan o a la meta, de forma atómica e idempotente.
  4. Desenlaza la anterior en la misma transacción y, después del commit, borra
     su prefijo con la API de Storage.
- **Huérfanos.** No se añade estado nuevo: una portada `ready` que ninguna meta ni
  ningún plan enlaza **es** un huérfano, y el barrido de ADR-014 §5 la borra. Un
  fallo del borrado inmediato no reabre el acceso, porque la ruta de lectura ya no
  la autoriza.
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
  - **JSON:** una colección nueva `outings` con los planes que quien exporta ve
    (sin rutas internas ni portadas), y `outing_id` en cada movimiento exportado.
  - **CSV:** una columna nueva al final, `outing_name`, vacía si no hay plan.
- **Privacidad.** Las etiquetas salen del mismo `join` con RLS que Actividad: un
  gasto privado ajeno no se exporta, y por tanto tampoco su etiqueta (ADR-015,
  «Consecuencias»).
- **Descartado.** Un segundo CSV de planes: la exportación actual es un archivo por
  formato (`src/lib/db/export.ts`).

## R15 · Copia, restauración y borrado de cuenta

- **PR A.** `12_restore_schema.test.sql` y el inventario de restauración incluyen
  las tablas nuevas. El borrado manual de cuenta borra los planes de la persona y,
  con la pareja, los compartidos; las etiquetas caen por cascada (ADR-015,
  «Consecuencias»). `tests/integration/account-deletion.test.ts` lo cubre.
- **PR C.** Paso de Storage del borrado de cuenta y el script de barrido de
  huérfanos (ADR-014 §5). El cambio al contrato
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

## R17 · Lo que no necesita investigación

- **Dependencias nuevas:** ninguna. La lista blanca de JPEG se recorre a mano
  (ADR-014 §4); el reencuadre usa `canvas`.
- **ADR nuevo:** ninguno. Todo lo de arriba cabe en ADR-013, ADR-014 y ADR-015.
  Las dos preguntas que no cabían en ellos fueron a los fundadores (`plan.md`, D1 y
  D2), que las decidieron el 30 de noviembre de 2026: D1(b) y D2(a).
