# Contrato del borrado manual de cuenta — 005

Aplica Q8 (opción a) y FR-067: en MVP-1, la eliminación de cuenta es un **procedimiento
manual documentado y ensayado en `juntia-dev`**, que ejecuta el gestor con el «sí» de la
persona y cuyo resultado es verificable; la interfaz sigue diciendo «no disponible» y
explica cómo pedirlo; la revisión legal se exige antes de abrir la app a terceros.

> **D2, decidido** (fundadores, 18 nov 2026): opción **(a)** ([../plan.md](../plan.md),
> «Para los fundadores»).
>
> - **Sin pareja activa:** se borra todo lo de la persona.
> - **Con pareja activa:** se borra la pareja completa, con el «sí» escrito de las dos y
>   la exportación previa de cada una.
>
> **Consecuencia que se decide con ella:** el script suspende los triggers de solo
> inserción dentro de una transacción como dueño (§4). Se registra como **nota a ADR-007
> y ADR-013 en el PR documental T085** (fila 19 de la lista de T085 del plan), no como ADR
> nuevo. La excepción a «los aportes no se borran» de ADR-010 va en la misma
> reconciliación (fila 22).
>
> **Nada se ejecuta contra producción** por este plan: solo el ensayo en `juntia-dev`.

Revisión del PR #85 (ChatGPT, en `1a529d8`): este contrato recoge F85-1 (ciclo de claves
foráneas), F85-2 (Auth no es atómico con los datos), F85-3 (consentimientos y
exportaciones verificables) y F85-8 (ADR-010). Segunda ronda, en `4a820fe`: F85-10
(bloqueo de la fase 0 persistido paso a paso, `--abort` seguro y renovación) y F85-12
(confirmación de cada persona por su propio canal).

## 1. Hechos del esquema que lo condicionan

Comprobados en las migraciones de `main` (`94675ca`):

- **Tablas de `juntia_data`:** `profiles`, `categories`, `transactions`,
  `transaction_allocations`, `settlements`, `groups`, `group_members`,
  `group_invitations`, `budgets`, `budget_versions`, `savings_goals`,
  `goal_ledger_entries`, `goal_usage_allocations`, `goal_usage_confirmations`,
  `idempotency_records`, `audit_events` y `signup_allowlist`.
- **Ninguna clave foránea hacia `auth.users` tiene `on delete`.** El usuario de Auth solo
  se puede borrar cuando no queda ninguna fila que lo nombre.
- **Triggers que rechazan `update` o `delete`:**
  - `audit_events_append_only`, `budget_versions_append_only`,
    `goal_ledger_append_only`, `goal_allocations_append_only` y `settlements_guard`;
  - y sus gemelos `*_no_truncate`, que no se tocan porque el script no usa `truncate`.

  Las demás tablas rechazan la escritura directa por privilegios (ADR-013), no por
  trigger; el script corre como dueño de las tablas.
- **Claves foráneas que se referencian entre sí** (F85-1):

  | Vínculo | Tipo | Diferible | Cómo se resuelve |
  | --- | --- | --- | --- |
  | `goal_ledger_entries.confirmation_id` → `goal_usage_confirmations` (`goals_tables.sql`, línea 50), y `goal_usage_confirmations.usage_entry_id` → `goal_ledger_entries` (línea 45) | **Ciclo entre dos tablas.** Lo cierra una solicitud aprobada (`goal_funding.sql`, ~246–251) | No | **Se rompe poniendo a `NULL` `goal_ledger_entries.confirmation_id`**, con `goal_ledger_append_only` suspendido, antes de borrar las dos filas. No vale el otro lado: `usage_entry_id` no se puede anular en una solicitud aprobada por el `check ((status='approved') = (usage_entry_id is not null))`. `confirmation_id` sí admite `NULL` (`check (confirmation_id is null or kind='usage')`) |
  | `goal_ledger_entries.voids_entry_id` → `goal_ledger_entries` | Autorreferencia | No | Se borran primero los asientos `void` (`kind = 'void'`) y después el resto, en dos sentencias |
  | `goal_usage_allocations (entry_id, entry_kind)` → `goal_ledger_entries (id, kind)` | Hija | No | Se borra antes que el ledger |
  | `transactions.moved_from_transaction_id`, `moved_to_transaction_id`, `restored_from_transaction_id` → `transactions` | Autorreferencias | **Sí** (`initially deferred`) | Se comprueban en el `commit`; el cierre de §3 garantiza que no queda ninguna fila fuera del alcance apuntando a una borrada |
  | `group_invitations.replaced_by` → `group_invitations` | Autorreferencia | **Sí** | Igual |

  Suspender un trigger **no** suspende una clave foránea: por eso el ciclo se rompe con
  datos, no con `disable trigger`.
- **Triggers de restricción diferidos que se disparan con `delete`:**
  `allocations_check_sum` (en `transaction_allocations`). Se comprueba en la prueba
  (§6). Si rechaza un borrado completo en el que el gasto también desaparece, se añade
  por nombre a la lista de triggers suspendidos y a la nota de T085, en el mismo PR A.

## 2. Alcance (D2, opción a)

| Caso | Qué se borra | Consentimiento |
| --- | --- | --- |
| La persona **no tiene pareja activa** | Todo lo que la nombra en las tablas de §1, su fila de `signup_allowlist` y su usuario de Auth | La aprobación de la persona, en el manifiesto (§3) |
| La persona **tiene pareja activa** | **La pareja completa:** las dos personas, el grupo y todo lo de las dos | Las aprobaciones **independientes** de las dos y sus dos exportaciones, en el manifiesto (§3) |

Lo que **no** hace: seudonimizar, borrar a una persona y dejar a la otra con datos
compartidos, ni tocar las copias cifradas ya hechas (su retención es la del fundador que
las guarda; la checklist lo dice).

## 3. Manifiesto previo (F85-3)

Un archivo `deletion-<id>.json` **fuera del repositorio**, en el equipo del gestor, que
el script lee y valida antes de tocar nada. Sin él, o con un campo que falta, **el
script se detiene sin escribir**.

| Campo | Contenido | Qué comprueba el script |
| --- | --- | --- |
| `request_id` | UUID aleatorio de esta petición | Formato |
| `target` | `juntia-dev` o `production` | Coincide con el destino del guardia o del proyecto enlazado |
| `users` | Los UUID de las personas en el alcance: una o dos | Existen en `auth.users` y en `profiles` |
| `group_id` | El grupo, o `null` | Con dos UUID, que son **exactamente** los dos `group_members` activos de ese grupo. Con uno, que no tiene pareja activa; si la tiene, se detiene y dice que el caso es el de la pareja |
| `approvals[]` | Por persona: su UUID, fecha y hora, canal (por ejemplo, mensaje escrito al gestor) y la huella SHA-256 del texto literal de su aprobación | Una por cada UUID de `users`, de personas distintas, cada una con su propia fecha. El texto no entra al manifiesto: lo guarda la persona |
| `exports[]` | Por persona: su UUID, la fecha de la exportación y la huella SHA-256 y el tamaño del archivo JSON que descargó (los calcula ella) | Una por cada UUID de `users`. Si hay pareja, las dos |
| `confirmations[]` (F85-12) | Por persona: su UUID; el canal y el identificador del mensaje en el que **ella misma** confirmó al gestor (por ejemplo, la hora y el hilo de su mensaje escrito); la fecha de recepción; la huella SHA-256 del texto de ese mensaje; y los tres valores que el mensaje tiene que repetir: el `request_id`, el alcance («solo yo» o «la pareja completa», con las huellas cortas de los UUID) y la huella de su aprobación | Una por cada UUID de `users`, de canales distintos, con el `request_id`, el alcance y la huella de la aprobación **iguales** a los del manifiesto. Si falta una o no coincide, se detiene |
| `backup` | En producción: el nombre de la copia del día y la huella de su manifiesto | Que existe y es del mismo día. En `juntia-dev`: `null` |

**Por qué hay confirmaciones además de aprobaciones** (revisión del PR #85, F85-12): el
script puede comprobar que las aprobaciones existen y son coherentes, pero no que sean
auténticas, porque quien opera el script podría rellenarlas. La garantía está en el paso
humano:

1. **El gestor manda a cada persona**, por separado, el `request_id`, el alcance y la
   huella de su aprobación.
2. **Cada persona responde por su propio canal**, con un mensaje escrito que los repite.
   La respuesta no sale del canal de la otra persona ni pasa por el operador.
3. **El gestor valida los dos registros** antes de la fase 0: canales distintos, valores
   que coinciden y fechas posteriores a la aprobación.
4. **Solo entonces escribe `confirmations[]`.** Los mensajes originales se quedan en sus
   canales, fuera del repositorio.

El script no puede probar la autenticidad. Lo que hace es impedir que se olvide el paso:
sin confirmaciones coherentes, no arranca.

Además, el script calcula el **cierre** del alcance: todas las filas que nombran a las
personas o a su grupo, y las que esas filas referencian o las referencian a ellas. Si una
fila **fuera** del alcance apunta a una de dentro (por ejemplo, un movimiento de otra
persona movido desde uno de esta), se detiene y la nombra por tabla e id, sin datos.
La comprobación en sentido contrario (una fila de dentro que cuelga de otra que no se borra)
solo mira las referencias que tienen valor: una columna que admite NULL, vacía, no cuelga
de nada (defecto del PR A encontrado en B2 de la 007; `scope.sql`, guardas `is not null`).

**En la evidencia:** solo el `request_id`, los ocho primeros caracteres de la SHA-256 de
cada UUID, las fechas de las aprobaciones y exportaciones, y los recuentos por tabla.
Nunca correos, nombres, importes ni los textos de las aprobaciones.

## 4. Procedimiento en fases (F85-2)

`scripts/account-deletion/` (PR A):

- `delete-account.sql`, el borrado de datos;
- `run.mjs`, que orquesta las fases, guarda el estado y hace la recuperación. Es un
  programa de Node y no un `bash`, para que la prueba pueda inyectarle un cliente de Auth
  que falle.

**Por qué en fases:** el borrado de los datos y el del usuario de Auth **no pueden ser
atómicos**. Los datos se borran en una transacción de PostgreSQL y Auth con su API de
administración, y las claves foráneas obligan a borrar los datos antes. El
procedimiento no promete atomicidad entre los dos: promete **un estado verificable y una
recuperación idempotente**.

**Estado de la operación:** `deletion-<id>.state.json`, junto al manifiesto, fuera del
repositorio. `run.mjs` lo escribe de forma atómica (temporal y renombrado) **después de
cada paso que cambia algo fuera del archivo**: cada bloqueo, cada cierre de sesiones,
cada renovación del bloqueo, el `commit` de la fase 1 y cada borrado de Auth (F85-10). La
fase en curso es:

`planned → locked → data_deleted → auth_deleted → verified`

| Fase | Qué hace | Si falla |
| --- | --- | --- |
| **0 · `locked`** | Valida el manifiesto (§3). Después, **por cada persona y en orden**: la bloquea en Auth y guarda el estado; cierra sus sesiones y guarda el estado. Al final, espera la vida de los tokens de acceso vigentes (el valor del panel de Auth, que el manifiesto copia), salvo que el estado muestre que ya pasó. Detalle en §4.1 | Se puede deshacer con `run.mjs --abort <id>`, que levanta los bloqueos que el estado registra, también si solo se bloqueó a una de las dos (§4.1). No se ha borrado nada |
| **1 · `data_deleted`** | **Una transacción** (`psql -1`, `ON_ERROR_STOP`), como dueño: <br>1. Recuento previo por tabla. <br>2. Suspende por nombre los triggers de §1. <br>3. `update goal_ledger_entries set confirmation_id = null` en las metas del alcance. <br>4. Borra en orden de dependencias: `goal_usage_confirmations`; `goal_usage_allocations`; ledger (`void` primero, después el resto); metas; versiones y presupuestos; asignaciones y movimientos; liquidaciones; invitaciones, miembros y grupo; idempotencia; auditoría; categorías propias; perfiles; filas de `signup_allowlist`. <br>5. Reactiva los triggers con `enable trigger`. <br>6. `set constraints all immediate`. <br>7. Comprueba que no queda ninguna fila que nombre a los UUID. <br>8. `check-invariants.sql` sobre lo que queda | **Dentro de esta fase, cualquier fallo revierte la transacción entera**, incluidos el `update`, los `delete` y la suspensión de triggers: los datos y los triggers quedan como estaban y el estado sigue en `locked`. Se diagnostica y se repite la fase |
| **2 · `auth_deleted`** | Por cada UUID, en orden: si la API dice que el usuario existe, lo borra; si dice que no existe, lo da por borrado. Escribe el estado **después de cada usuario** (`auth_deleted: [uuid…]`) | El estado queda en `data_deleted`, con los usuarios que ya se borraron. Se repite la fase con `run.mjs --resume <id>`: es idempotente, porque un usuario que ya no existe cuenta como hecho. Mientras tanto, los usuarios que quedan siguen bloqueados (fase 0) y sin datos |
| **3 · `verified`** | Para cada UUID: la API de administración no lo encuentra; ninguna tabla de `juntia_data` lo nombra; no está en `signup_allowlist`. Y, si había pareja, el grupo tampoco existe | Si algo no cuadra, el estado no pasa a `verified` y el borrado **no se da por completado**. Se repite la fase que falte |

`run.mjs --resume <id>` lee el estado y sigue desde el primer paso no terminado. Las
fases 1 y 2 detectan su propio trabajo hecho (recuentos a cero, usuarios ausentes) y no
repiten nada.

### 4.1 El bloqueo de la fase 0 (revisión del PR #85, F85-10)

- **Estado por persona.** Cada persona tiene su registro:
  `{ uuid, ban: "pending" | "applied" | "lifted", banned_until, sessions_revoked, ban_checked_at }`.
  Se guarda tras cada llamada a la API, así que una interrupción a mitad deja escrito
  exactamente quién quedó bloqueado y quién no.
- **Duración del bloqueo.** El bloqueo se pone con `ban_duration` de **720 h** (30 días),
  no indefinido. Así, un procedimiento abandonado sin `--abort` no deja una cuenta
  bloqueada para siempre.
- **Renovación.** Al empezar cada fase y cada `--resume`, `run.mjs` lee de la API el
  `banned_until` de cada persona que aún existe en Auth:
  - si quedan **menos de 7 días**, renueva el bloqueo otras 720 h y guarda el estado;
  - si el bloqueo ha caducado, lo vuelve a poner y vuelve a cerrar las sesiones **antes**
    de seguir. Si es antes de la fase 1, comprueba además que la persona no creó datos
    nuevos (recuentos iguales a los del manifiesto); si los creó, se detiene.

  Así el bloqueo sigue vigente hasta `verified` o hasta `--abort`, aunque pasen horas o
  días entre fases.
- **`--abort`**:
  - **Cuándo se acepta:** solo desde `planned` o `locked`. Desde `data_deleted` se
    rechaza, porque los datos ya no están: la única salida es `--resume` hasta
    `verified`.
  - **Qué hace:** para cada persona con `ban` en `applied` o `pending`, consulta la API y,
    si está bloqueada, levanta el bloqueo (`ban_duration: "none"`). Guarda el estado
    después de cada persona.
  - **Es idempotente:** se puede repetir hasta que todas estén en `lifted`. Un bloqueo
    parcial (la primera bloqueada y la segunda no) se deshace igual.
  - **Al terminar,** el estado pasa a `aborted`. Para volver a intentarlo hace falta una
    petición nueva, con su manifiesto y sus confirmaciones.
- **Cierre de sesiones:** se hace con la API de administración. Lo que no se puede
  revocar al momento (un token de acceso ya emitido) se cubre con la espera de su vida
  útil, que el estado también registra.

### 4.2 Paradas que concilia una persona (revisión del PR #87, F87-1, F87-8, F87-10 y F87-11)

El procedimiento no decide solo en estos casos: se detiene, deja el estado escrito y la decisión es de personas.

| Situación | Qué hace el script | Qué hacen las personas |
| --- | --- | --- |
| **`blocked_external_link`**: un actor de fuera del alcance dejó auditoría sobre una entidad del alcance (F87-1, F87-11) | Se detiene antes de la fase 0 y nombra la fila (`audit_events <id>`), sin datos. No escribe nada. **Nunca se borra la auditoría de un actor externo** | El gestor registra el bloqueo con la fila implicada (identificador, sin datos) y se lo comunica a los fundadores. La decisión sobre ese registro (conservarlo, anonimizarlo o suprimirlo) **es de los fundadores**. Hasta entonces, la petición no avanza |
| **`indeterminate`**: con la fase 1 empezada, el alcance tiene identificadores que no estaban en el plan (F87-10) | Pasa a `indeterminate`, se detiene y no vuelve a ejecutar nada: ni `--resume` ni `--abort` siguen | El gestor concilia el alcance a mano (qué filas son nuevas y de dónde salen) antes de cualquier otro paso |
| **Fase 1 empezada**: el estado tiene `phase1_started` (F87-8) | `--abort` se rechaza siempre: la transacción pudo confirmarse y levantar los bloqueos dejaría cuentas sin datos desbloqueadas | La única salida es `--resume` |

**Bloqueos de la fase 1** (gate del PR #87, run 44384613716: `deadlock detected` con escrituras concurrentes): la
transacción toma todas las tablas que toca, en un orden fijo y con `lock_timeout`, antes de leer nada. Si no las consigue,
revierte sin cambiar nada; el error es recuperable, el estado sigue en `locked` y `--resume` reintenta.

La recuperación de una fase 1 interrumpida decide por los **identificadores** del alcance que el plan guarda por tabla
(F87-10), no por los recuentos: si ninguno de los del plan existe y el alcance está vacío, la transacción se confirmó; si
queda alguno, se repite la fase 1, que exige que los identificadores sean exactamente los del plan.

## 5. Quién y dónde

- **En el ensayo:** el gestor, en `juntia-dev`, con el guardia de destino y un solo
  agente, y la clave de administración de `juntia-dev`.
- **En producción, si algún día se pide:**
  - el gestor ejecuta las fases 0, 1 y 3 con el procedimiento de migraciones (proyecto
    enlazado y el «sí» de un fundador antes de cada fase que escribe);
  - la fase 2 la hace la dueña desde el panel de Supabase, y el gestor registra el
    estado a mano en el mismo archivo;
  - ningún agente ve la contraseña de producción.

## 6. Pruebas

`tests/integration/account-deletion.test.ts` (PR A, job `db`, +8–18 s). Las pruebas
inyectan en `run.mjs` un cliente de Auth del runner que se puede hacer fallar.

1. **Ciclo real (F85-1):** se siembra una pareja con el dataset dorado de P0-1 a P0-3,
   que incluye un gasto con meta cuya solicitud fue aprobada. Así, `confirmation_id` y
   `usage_entry_id` se apuntan de verdad entre sí, y también hay un `void` de aporte y un
   gasto movido a la pareja. Además, una tercera persona sin pareja. Se borra la pareja:
   - no queda nada de las dos;
   - la tercera queda intacta, recuento a recuento;
   - los triggers suspendidos están activos (un `delete` directo sobre `audit_events`
     vuelve a fallar);
   - las invariantes pasan.
2. **Persona sola:** se borra la tercera; la pareja, resembrada, queda intacta.
3. **Fallo dentro de la fase 1:** un error provocado después de los `delete` (por
   ejemplo, una comprobación que falla a propósito). Todo vuelve a estar como antes:
   recuentos iguales, `confirmation_id` sin cambios, triggers activos y estado en
   `locked`.
4. **Fallo de Auth en el primer usuario (F85-2):**
   - el estado queda en `data_deleted` sin usuarios borrados;
   - las dos cuentas siguen bloqueadas y sin datos;
   - `--resume` termina en `verified`, sin datos ni cuentas.
5. **Fallo de Auth en el segundo usuario:**
   - el estado queda en `data_deleted` con el primero borrado;
   - `--resume` borra solo el segundo y termina en `verified`.
6. **Manifiesto incompleto (F85-3):** falta la segunda aprobación, falta la segunda
   exportación, las dos aprobaciones son de la misma persona, los UUID no son los
   miembros del grupo, o una sola persona tiene pareja activa. En cada caso, el script
   se detiene antes de la fase 0 y no escribe nada.
7. **Cierre:** una fila fuera del alcance que apunta a una de dentro detiene el script
   antes de la fase 0.
8. **Huellas válidas sin confirmaciones propias (F85-12):** un manifiesto con
   aprobaciones y exportaciones coherentes pero sin `confirmations[]`, con una sola
   confirmación, con las dos del mismo canal o con una que repite otro `request_id` o
   otro alcance. Se rechaza antes de la fase 0, sin escribir nada.
9. **Bloqueo parcial (F85-10):** el cliente de Auth falla al bloquear a la segunda
   persona. El estado registra a la primera como `applied` y a la segunda como
   `pending`. Entonces:
   - `--abort` levanta solo el bloqueo de la primera y termina en `aborted`, sin
     datos borrados;
   - en otra corrida igual, `--resume` bloquea a la segunda y sigue.
10. **Interrupción larga (F85-10):** con un reloj inyectado, el proceso se para en
    `locked` y se reanuda cuando al bloqueo le quedan menos de 7 días, y otra vez cuando
    ya ha caducado. En el primer caso, `--resume` renueva el bloqueo. En el segundo, lo
    vuelve a poner y cierra las sesiones antes de la fase 1. En los dos, el procedimiento
    termina en `verified`.
11. **`--abort` tardío:** desde `data_deleted` se rechaza, y el estado no cambia.

Si `db` se acerca a 600 s, la prueba pasa al tramo `lab-interaction` del job `release`
([ci.md](ci.md)).

## 7. Ensayo en `juntia-dev` (V15)

El gestor siembra con `db:dev:reset` una pareja (con una solicitud aprobada) y una
persona sola, y escribe los dos manifiestos con aprobaciones, exportaciones y
confirmaciones de prueba. Ejecuta tres corridas:
- los dos casos completos, hasta `verified`;
- un manifiesto con huellas válidas pero **sin confirmaciones**, que tiene que ser
  rechazado (F85-12);
- un `--abort` desde `locked`, que tiene que dejar las cuentas desbloqueadas. **Evidencia:**

- el `request_id` y las huellas cortas de los UUID;
- los recuentos por tabla antes y después;
- la secuencia de estados;
- la salida de `check-invariants.sql`.

## 8. Lo que dice la interfaz

Mi cuenta → Privacidad dice hoy «La solicitud de eliminación todavía no está disponible en
la app. Nada se borra sin que lo confirmes.» (`src/lib/copy/es.ts`, `deleteDescription`).
**No explica cómo pedirla**, que FR-067 exige. El PR B añade una frase que lo explique
(a quién se pide y que la ejecuta el gestor tras confirmar), con su prueba de componentes;
el texto exacto lo aprueban los fundadores en la revisión del PR B. La checklist comprueba
el texto en producción.

## 9. Planes (spec 006, PR A; F125-17, F125-19, F125-23)

La 006 añade dos tablas, `outings` y `outing_transactions`, y la columna
`audit_events.visible_to_user_id`. Las tres claves foráneas nuevas hacia `auth.users`
(`outings.owner_user_id`, `created_by` y `updated_by`; `outing_transactions.tagged_by` y
`private_owner_user_id`; `audit_events.visible_to_user_id`) **no tienen `on delete`**, como
el resto (§1). El procedimiento las borra explícitamente, en el orden de
`specs/006-planes/research.md` R15. Sin Storage: las portadas están trasladadas (P-1 d).

1. **Bloqueo** (`delete-account.sql`, paso 0): `outing_transactions` y `outings` entran en
   el `lock table`, antes de `transaction_allocations`.
2. **Alcance** (`scope.sql`): `del_outings` (dueña, autora o última editora del alcance, o
   `group_id` en `del_groups`), `del_outing_tags` (etiquetas de esos planes, de gastos del
   alcance o con `tagged_by` o `private_owner_user_id` del alcance; clave `transaction_id`)
   y `del_audit_classified` (eventos con `visible_to_user_id` del alcance).
3. **`del_entities`** suma los planes y los `transaction_id` de las etiquetas, porque un
   evento `outing_tag` usa ese id como `entity_id`.
4. **Cierre, antes de cualquier `delete`:** una etiqueta de fuera que apunta a un plan o a un
   gasto del alcance; un plan de fuera con etiquetas del alcance; un plan del alcance con
   `group_id` de fuera; una etiqueta del alcance cuyo gasto o plan no se borra; y **F87-1
   ampliada**: un evento de un actor de fuera sobre una entidad del alcance **o** clasificado
   para una persona del alcance. Todas paran con `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`.
5. **`del_counts` y `del_ids`** ganan `outings` (ids), `outing_transactions`
   (`transaction_id:outing_id`) y, en `audit_events`, la unión por actor y por
   clasificación. `ids_at_plan` los guarda sin cambios en `run.mjs`.
6. **Triggers suspendidos por nombre** (paso 2) y reactivados (paso 5):
   `outing_tags_cascade_audit`, que falla sin usuario en la petición, y
   `outing_tags_closed_guard`, que rechazaría borrar las etiquetas de un plan cerrado.
7. **Borrado** (paso 4): `outing_transactions` y después `outings`, antes de
   `transaction_allocations` y `transactions`; la auditoría, por actor o por clasificación.
8. **Restos** (paso 7): ninguna fila de `outings`, `outing_transactions` ni `audit_events`
   nombra a las personas, también por `visible_to_user_id`, `tagged_by` y
   `private_owner_user_id`.
9. **Una sola transacción**, como hoy.
10. **Fase 3 de `run.mjs`:** su consulta propia suma las ramas de `outings`,
    `outing_transactions` y `audit_events.visible_to_user_id`, y una clave
    `outings_group` con los planes del `group_id` del manifiesto. Si alguna da filas, la
    fase se para con `quedan filas`.

Las pruebas están en `tests/integration/account-deletion.test.ts`, bloque «borrado manual ·
Planes (006)». Esta sección se mergea con el PR A de la 006, **después de 005-T109**.
Mientras A.1 está aplicado y el PR A no, el borrado administrativo queda suspendido
(F125-20; research R15, «Guardia operativa»).

## 10. Recurrentes (spec 007, PR A1; ADR-016 §13, C1; research R14; F141-12)

La 007 añade seis tablas: las cinco de recurrencias (`recurring_rules`,
`recurring_rule_versions`, `recurring_rule_pauses`, `recurring_occurrences` y
`recurring_occurrence_links`) y `goal_status_events`, la historia de estados de las metas
(ADR-018). Sus claves foráneas hacia `auth.users` **no tienen `on delete`**, como el resto
(§1): `recurring_rules.owner_user_id`, `created_by`, `updated_by` y `ended_by`;
`recurring_rule_versions.created_by`, `payer_user_id` y `responsible_user_id`;
`recurring_rule_pauses.created_by` y `ended_by`; `recurring_occurrences.created_by`,
`skipped_by`, `cancelled_by` y `unskipped_by`; `recurring_occurrence_links.created_by`.
Además, las claves de `recurring_rule_versions.parts` (el reparto de una versión
compartida) nombran personas. `goal_status_events` no nombra a nadie: entra por su meta.

1. **Bloqueo** (`delete-account.sql`, paso 0): las seis tablas entran en el `lock table`,
   al principio y en el orden del borrado, con el mismo `lock_timeout`.
2. **Alcance** (`scope.sql`): `del_rec_rules` (las reglas de una persona o un grupo del
   alcance, de una meta del alcance o con una columna de persona del alcance),
   `del_rec_versions` (las de esas reglas, o con una columna de persona o una clave de
   `parts` del alcance; clave `rule_id:version_no`), `del_rec_pauses`, `del_rec_occurrences`
   (por regla o por columna de persona), `del_rec_links` (por instancia, movimiento, asiento
   o autora del alcance) y `del_goal_events` (por `goal_id` en `del_goals`; clave
   `goal_id:goal_version`).
3. **`del_entities`** suma las reglas, las pausas, las instancias y los vínculos, porque un
   evento de auditoría puede nombrarlos por `entity_id`.
4. **Cierre, antes de cualquier `delete`:** una regla del alcance con `group_id` o `goal_id`
   de fuera; una versión, una pausa o una instancia del alcance cuya regla no se borra; y un
   vínculo del alcance cuya instancia, movimiento o asiento no se borra (un vínculo tiene
   movimiento o asiento, nunca los dos: solo se mira el que tiene valor). Todas paran con
   `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`. Fuera → dentro no puede ocurrir: el alcance ya
   recoge todo lo que apunta a una regla, una instancia, un movimiento o un asiento de dentro.
5. **`del_counts` y `del_ids`** ganan las seis tablas. `ids_at_plan` las guarda sin cambios
   en `run.mjs`.
6. **Ningún trigger nuevo se suspende** (ADR-016 C1, casos 4 y 5). Las guardias de las seis
   tablas dejan borrar al dueño de las tablas, que es quien corre el script; la regla se
   borra después de sus hijas, así que su guardia raíz no la rechaza. Si un ensayo
   demostrara que hace falta suspender alguno: **parada** y autorización expresa de los
   fundadores (`AGENTS.md` §17).
7. **Borrado** (paso 4), al principio: vínculos → instancias → pausas → versiones → reglas, y
   después `goal_status_events`, antes de los movimientos, los asientos, las metas y los
   grupos a los que apuntan.
8. **Restos** (paso 7): ninguna fila de las seis tablas nombra a las personas, tampoco por
   las claves de `parts`, y ningún evento de `goal_status_events` queda de una meta del
   alcance.
9. **Una sola transacción**, como hoy.
10. **Fase 3 de `run.mjs`:** su consulta propia, que no depende de `scope.sql`, suma las
    ramas de las cinco tablas de recurrencias por sus columnas de persona (y `parts`), una
    clave `recurring_group` con las programaciones del `group_id` del manifiesto y una clave
    `goal_events_orphan` con los eventos de `goal_status_events` sin meta. Si alguna da filas,
    la fase se para con `quedan filas`.

Las pruebas están en `tests/integration/account-deletion.test.ts`, bloque «borrado manual ·
Recurrentes (007)»: el positivo (C1, caso 4), el fallo intermedio con reversión completa
(C1, caso 5), los identificadores distintos antes de la fase 1 y al conciliar una fase 1
interrumpida, la referencia externa y una fila tardía en cada rama nueva de la fase 3. Esta
sección se mergea con el PR A1 de la 007. Mientras alguna migración de A1 está aplicada y el
PR A1 no, el borrado administrativo queda suspendido (guardia operativa del plan de la 007,
paso 7).

## 11. Descarte del módulo de Inicio (spec 007, PR B1; D4; research R14)

La 007 añade `home_dismissals`: una fila por persona y contexto (`me` o `us`) con el
conjunto de entradas de «Por confirmar» que esa persona ya reconoció en Inicio. Su única
columna de persona es `user_id`, con clave foránea hacia `auth.users` **sin `on delete`**
(§1). No tiene triggers y no apunta a ninguna otra tabla de `juntia_data`.

1. **Bloqueo:** entra en el `lock table` de `delete-account.sql`.
2. **Alcance:** `del_home_dismissals` (las filas de las personas del alcance; clave
   `user_id:context` en `del_ids`). Ninguna fila de otra persona apunta a ella, así que no
   añade ninguna comprobación al cierre.
3. **Borrado:** después de los grupos y antes de `idempotency_records`, `audit_events` y
   `profiles`.
4. **Restos** (paso 7) y **fase 3 de `run.mjs`:** ninguna fila nombra a las personas por
   `user_id`; si queda alguna, `quedan filas`.

Las pruebas están en `tests/integration/account-deletion.test.ts`, bloque «borrado manual ·
home_dismissals (007 B)»: el positivo (la tercera persona conserva sus filas) y una fila
tardía en la rama nueva de la fase 3. Esta sección se mergea con el PR B1 de la 007.
Mientras su migración está aplicada en producción y el PR B1 no, el borrado administrativo
queda suspendido, como en §10.

## 12. Atajos de captura (spec 007, PR C; ADR-019 §10; research R14)

La 007 añade `capture_presets`: los atajos de Anotar, privados de una persona
(`owner_user_id`) o de la pareja (`group_id`), nunca las dos cosas. La tabla nombra
personas en **cinco sitios**, con claves foráneas hacia `auth.users` **sin `on delete`**
(§1) salvo la última: `owner_user_id`, `created_by`, `updated_by`, `payer_user_id` y las
**claves de `parts`** (el reparto por importe de un atajo de la pareja). `split_percents`
no nombra a nadie. No tiene triggers. Su auditoría (`entity_type = 'capture_preset'`) lleva
`actor_user_id` y, en uno privado, `visible_to_user_id` = su dueña; sobrevive al borrado
físico de un atajo, porque `audit_events` no tiene clave foránea hacia la tabla.

1. **Bloqueo:** entra en el `lock table` de `delete-account.sql`, después de `outings`.
2. **Alcance:** `del_capture_presets`: los de un grupo del alcance y los que nombran a una
   persona del alcance por cualquiera de las cinco referencias (`parts ?|`). Suma en
   `del_entities`, porque un evento de auditoría lo nombra por `entity_id` (F87-1).
3. **Cierre, antes de cualquier `delete`:** un atajo del alcance con `group_id` de fuera (el
   de otra pareja que nombra a una persona del alcance como pagadora o en su reparto) para
   con `ACCOUNT_DELETION_CLOSURE: capture_presets <id>`. Con datos coherentes no ocurre: un
   atajo de la pareja solo nombra a sus miembros.
4. **`del_counts` y `del_ids`** ganan `capture_presets`, después de `outings`.
5. **Borrado:** después de `outings` y antes de los movimientos, los grupos y las personas.
6. **Restos** (paso 7) y **fase 3 de `run.mjs`:** ninguna fila nombra a las personas por
   las cinco referencias ni es del grupo; la fase 3 suma la rama por persona y una clave
   `capture_presets_group` con los atajos del `group_id` del manifiesto. Si alguna da filas,
   `quedan filas`.

Las pruebas están en `tests/integration/account-deletion.test.ts`, bloque «borrado manual ·
Atajos (007 C)»: el positivo (cuatro atajos de la pareja, uno con partes que nombran a las
dos personas y otro con la otra persona como pagadora; la tercera persona conserva el suyo
y su auditoría), el cierre con un atajo de otra pareja, y un atajo tardío por la dueña, el
pagador, las partes y el grupo en la fase 3. Esta sección se mergea con el PR C de la 007.
Mientras su migración está aplicada en producción y el PR C no, el borrado administrativo
queda suspendido, como en §10.

## 13. Distribución mensual (spec 008, PR A; ADR-021 §7.3 y `[V]` 6; inventory §2)

La 008 añade cinco tablas: `distributions` (la raíz, una por contexto: Yo con
`owner_user_id`, o Nosotros con `group_id`, nunca las dos), `distribution_revisions`,
`distribution_allocations`, `distribution_provision_marks` y
`distribution_shared_figures` (la cifra de lo común, una fila por revisión de Yo). Sus
claves foráneas hacia `auth.users` **no tienen `on delete`** (§1). Nombran personas en
`distributions.owner_user_id`, `created_by` y `updated_by`;
`distribution_revisions.created_by`; y `distribution_shared_figures.user_id`. Las
asignaciones y las marcas apuntan a metas (`goal_id`); la raíz de Nosotros, a `groups`; la
cifra, a `group_members` por el par `(group_id, user_id)`. La auditoría
(`entity_type = 'distribution'`, `entity_id` = la raíz) lleva `actor_user_id` y, en Yo,
`visible_to_user_id` = su dueña.

| Parte | Qué cambia |
| --- | --- |
| **Bloqueo** (`delete-account.sql`, paso 0) | Las cinco tablas entran en el `lock table`, al principio y en el orden del borrado |
| **Alcance** (`scope.sql`) | `del_distributions`: las raíces con `owner_user_id` en `del_users` o `group_id` en `del_groups`, y las que nombran a una persona del alcance por `created_by` o `updated_by`. `del_distribution_revisions`: las de esas raíces y las escritas por una persona del alcance. Por sus revisiones, las asignaciones y las marcas (que no nombran a nadie), y `del_distribution_figures` (las cifras, por su revisión o por `user_id`) |
| **`del_entities`** | Suma las raíces: la auditoría de la distribución las nombra por `entity_id` (F87-1) |
| **Cierre** (`closure.sql` y las comprobaciones de `scope.sql`) | Se detiene con `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`, sin borrar nada, si: una raíz del alcance es de una persona o de un grupo de fuera; una revisión del alcance es de una raíz de fuera (la de Nosotros de otro grupo escrita por alguien del alcance); una asignación o una marca del alcance apunta a una meta fuera de `del_goals`, o una de fuera a una meta del alcance (`<id>` es su `revision_id`); una cifra del alcance tiene `group_id` no nulo fuera de `del_groups` o su revisión no se borra (`<id>` es su `revision_id`). Con pareja activa el alcance es la pareja completa: estos casos solo aparecen con datos incoherentes |
| **`del_counts` y `del_ids`** | Las cinco tablas, al principio y en el orden del borrado; `ids_at_plan` guarda los identificadores de las raíces y de las revisiones (`id`), y las claves de las hijas: `revision_id:destination:goal_id` en las asignaciones, `revision_id:goal_id` en las marcas y `revision_id` en las cifras |
| **Orden de borrado** (paso 4) | Asignaciones, marcas y cifras → revisiones → raíz, antes que todo lo demás: antes que las metas, los miembros, los grupos y las personas a los que apuntan |
| **Triggers** | **Ninguno nuevo se suspende** (`[V]` 6). `distributions_guard` y los cuatro `distribution_*_insert_only` dejan borrar al dueño de la tabla, que es quien corre el script; la raíz se borra después de sus hijas. Los de contexto, reloj y pareja solo actúan en `insert`. Si un ensayo demostrara que hace falta suspender alguno: **parada** y autorización expresa de los fundadores (`AGENTS.md` §17) |
| **Auditoría** | Sale con la de las personas: la de Nosotros por `actor_user_id`; la de Yo, además, por `visible_to_user_id` (`del_audit_classified`). **F87-1 se mantiene**: la de un actor de fuera sobre una raíz del alcance detiene el cierre |
| **Restos** (paso 7) | Ninguna fila de las cinco tablas nombra a las personas por sus cinco columnas, ni es de un grupo o de una raíz del alcance, ni apunta a una revisión o una meta del alcance |
| **Fase 3 de `run.mjs`** | Su consulta propia, que no depende de `scope.sql`, suma la rama por **personas** (`owner_user_id`, `created_by`, `updated_by`, `user_id`) y una clave `distribution_refs` contra los `ids_at_plan`: **raíces** (`distribution_id`), **revisiones** (`revision_id`), **metas** (`goal_id`) y **grupos** (`group_id` de la raíz y de la cifra; el par de la cifra en `group_members` queda cubierto porque sus dos mitades, el grupo y la persona, se comprueban), más la clave `distributions_group` con las raíces del `group_id` del manifiesto. Si alguna da filas, `quedan filas` |

Una sola transacción, como hoy. Las pruebas están en
`tests/integration/account-deletion.test.ts`, bloque «borrado manual · Distribución
mensual (008)»: la persona con Yo; la pareja completa con Nosotros y las dos Yo (la tercera
persona conserva sus filas y su auditoría, y los triggers de las cinco tablas siguen
activos); un cierre negativo por cada caso de la fila del cierre; y una fila tardía en cada
rama de la fase 3. **T050 sigue abierta** (29.22): esta sección amplía el procedimiento,
no autoriza ningún borrado. Desde que la migración del PR A está aplicada en producción y
hasta que el PR A está mergeado, con su ensayo en verde y `closure.sql` ejecutado en solo
lectura (`begin`/`rollback`) en producción sin paradas, el borrado administrativo queda
suspendido, como en §10.
