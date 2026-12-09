# ADR-019 — Atajos de captura: entidad propia, contexto, tope, exportación y borrado

**Estado:** **Aceptado** (9 de diciembre de 2026; 007-T101), tras el GO documental definitivo de GPT sobre `c0c6855` (PR #166). Alejandro lo aceptó ese día (literal: «Acepto el ADR-019 (Recomendado)»), y la aceptación confirma sus respuestas a las siete preguntas del ADR (P1 a P7, «Decisiones de un fundador», abajo). Era la condición de D5 para que empiece el PR C · **Origen:** spec 007, D5 del Plan («Sí, las dos (Recomendado)», 3 de diciembre de 2026), 007-T100 · **Alcance:** MVP-2, PR C de la spec 007. No bloquea A1, A2 ni B (FR-075).

## Contexto

Un **Atajo** (el preset de captura de la fila 4 del backlog; nombre aprobado en P-4,
29.14) es una plantilla para anotar rápido: «Almuerzo del trabajo», «Mercado de la
semana». La decisión 28.6 separa los atajos de las recurrencias: **un atajo no
genera obligaciones, movimientos previstos ni compromisos de presupuesto**. También
deja al Plan de la 007 decidir si comparten entidad con las recurrencias. FR-075 pide
un tope **bajo**, y su valor lo fija el Plan.

El Plan propuso una entidad propia, privada XOR compartida, con un tope (research
R13; data-model §9). Como es una tabla nueva, entra en la exportación y en el borrado
de cuenta, y la frontera entre atajo y recurrencia no conviene reabrirla en la
revisión del PR C, los fundadores pidieron un ADR antes del código (D5; `CLAUDE.md`
§9). Este es ese ADR. **Recoge lo que ya fijan la spec, el Plan y sus contratos, más
las respuestas P1 a P7 de un fundador.** Lo que no viene de ninguno de los dos va
marcado `[P]`.

Lo que no se puede romper:

- Un atajo no es dinero. Con o sin atajos, todas las cifras de Inicio, Actividad,
  Balance, presupuestos, Análisis, Metas y DEC-G04 son idénticas (SC-001; FR-070).
- Guardar desde un atajo produce **el mismo movimiento real** que anotarlo a mano
  (FR-071). El atajo nunca guarda por sí solo.
- Lo privado de una persona no se revela a la otra, ni su existencia (FR-061; SC-003;
  28.11).
- El gasto habitual sin atajo no se vuelve más lento (US-12; SC-004).

## Decisión

### 1. Entidad propia: `juntia_data.capture_presets`

- **No comparte tabla ni funciones con las recurrencias** (research R13). Un atajo no
  tiene calendario, estado, versiones por posición ni instancias. Compartir la tabla
  obligaría a excluir los atajos en cada lectura de lo previsto (FR-072).
- **Columnas** (data-model §9, con `updated_by`, que este ADR añade): `id`;
  `owner_user_id` **XOR** `group_id`; `kind` (`expense` · `income`); `name` (1–40
  caracteres); `category_id`; `amount_minor` (opcional); `payer_user_id`,
  `split_mode`, `split_percents` y `parts`; `note`; `version`; `created_by`,
  **`updated_by`** y las fechas. Las columnas exactas las fija 007-T106, que las
  contrasta con este ADR línea por línea.
- **`updated_by`**, como en `outings` (`supabase/migrations/20261130120000_outings.sql:25`) y en el alcance `del_outings` de `scripts/account-deletion/scope.sql`: con P5, la otra persona puede
  editar un atajo de la pareja, y la fila tiene que decir quién lo editó por última
  vez. El borrado de cuenta lo usa para su alcance (§10).
- **Sin** estado, calendario, instancias, fecha del movimiento, plan (la etiqueta de
  ADR-015) ni ningún vínculo financiero.
- **Los campos son los de FR-073:** tipo, contexto, categoría, importe opcional,
  reparto, pagador y nota. A eso se suma el **nombre visible** (research R13; los
  comps 07·14c y 07·14d lo piden). El reparto y el pagador solo tienen sentido en
  un gasto de la pareja; en un atajo privado van vacíos.
- Vive en `juntia_data`, con RLS activada y sin privilegios de escritura para
  `authenticated` (ADR-013 §2; data-model, encabezado).

### 2. Contexto: privado XOR de la pareja; el ingreso, solo privado

- Un atajo es **privado** (`owner_user_id`) **o de la pareja** (`group_id`), nunca
  las dos cosas (la recomendación aceptada de Q17 en `spec.md`, «privado XOR
  compartido como las recurrencias»; research R13; data-model §9).
- **Privado por defecto.** Solo queda compartido por una acción explícita de su autor
  (FR-074; US9.5). Al crear desde un gasto de la pareja, la acción explícita es
  elegir «La pareja» (P3; §4).
- **El contexto no se edita** (P6). Un atajo privado no pasa a la pareja editándolo:
  se crea otro de la pareja, como un gasto, que no cambia de contexto sino que se crea
  de nuevo (ADR-001).
- **El ingreso es solo privado** (data-model §9). Sigue la decisión 28.9 (el ingreso
  es privado en v1) y la restricción que ya tiene `transactions`
  (`transactions_income_private`). Un atajo de ingreso de la pareja se rechaza en la
  base de datos con un `check`.
- **Visibilidad** (RLS): un atajo privado, solo su dueña; uno de la pareja, los dos
  miembros activos de esa pareja. Una tercera persona no ve ninguno (D-9: «Ana no ve
  ninguno»).

### 3. Qué atajos enseña Anotar

Lo decidió un fundador (**P4**), como en los comps 07·14a, 07·14b y 07·14g:

- **Anotar en Yo:** los atajos privados de quien anota **y** los de su pareja.
- **Anotar en Nosotros:** solo los de la pareja.
- La vista `capture_presets_list` devuelve los atajos visibles para quien llama con
  esa regla por contexto (`contracts/db-api.md`, «los atajos visibles por contexto»).
- Elegir un atajo rellena el borrador con sus campos, también el contexto: un atajo
  de la pareja elegido en Yo rellena un gasto de la pareja, igual que si la persona lo
  hubiera anotado así a mano (§5). Cómo se enseña ese cambio en el borrador es de la
  presentación del PR C (P-11; T113).

### 4. El tope

**10 atajos privados por persona y 10 de la pareja por pareja.** Es la propuesta del
Plan (research R13, que la marcaba `[P]`; data-model §9), y Alejandro la aprobó (P1).

**Por qué dos topes y no uno:**

- **Para que nadie bloquee a nadie ni se revele nada.** Si los atajos privados
  contaran contra un tope común, una persona podría agotarlo con atajos que la otra no
  ve, y el aviso de «llegaste al máximo» revelaría que existen (FR-061). Con dos
  topes, el de la pareja solo cuenta lo que ven los dos, y el privado solo lo de quien
  escribe.
- **El tamaño de la fila.** Con P4, la fila de Yo enseña los privados y los de la
  pareja: **puede llegar a 20 atajos** (10 propios y 10 de la pareja). La de Nosotros
  llega a 10. Por eso cada tope es de 10 y no más.
- **10 es «bajo»** (FR-075): un atajo sirve para lo que se repite con los mismos
  datos (el almuerzo, el mercado), no para cada gasto. La rejilla de categorías de
  Anotar ya cubre el resto en un toque.
- **Es un tope, no un objetivo.** Sin atajos, la fila no existe y el flujo E1–E5 no
  cambia (research R13; US-12). Cómo se ve la fila de Yo con 20 atajos a 390 px lo
  comprueba el PR C con sus capturas (T112) y lo aprueban los fundadores (T113). Si
  la fila empujara «Guardar» fuera de la pantalla, es un hallazgo de T113 y se
  resuelve en la presentación, no cambiando el tope sin una decisión.

**Cómo se aplica:**

- El `check` va en las dos funciones de alta (`create_capture_preset` y
  `create_capture_preset_from_transaction`). Editar no cuenta, porque no crea filas.
- **Carrera** (research R13): dos altas simultáneas no superan el tope. El alta
  bloquea el agregado antes de contar: el perfil de la dueña para un atajo privado, y
  la pareja para uno compartido (`lock_active_couple`, el patrón de P0).
- **Al llegar al tope**, el alta se rechaza con un error que dice qué tope se alcanzó:
  el privado o el de la pareja. El comp 07·14f escribe «Llegaste al máximo de 12
  atajos», con un número provisional («El número lo fija la etapa Plan»). El texto
  final dice el tope de su contexto y su número, y lo aprueban los fundadores con las
  pantallas del PR C (T113). El tope restante de los atajos privados de una persona
  nunca se revela a la otra (T103).

### 5. Crear: a mano o desde un movimiento

- **A mano** (07·14c): nombre, tipo, categoría, importe opcional, contexto y, si es de
  la pareja y de gasto, pagador y reparto.
- **Desde un movimiento** (07·14d), con `create_capture_preset_from_transaction`. El
  movimiento tiene que ser visible para quien crea el atajo: uno propio o uno
  compartido de su pareja (research R13). Uno ajeno o inexistente responde igual
  (T103; FR-061).
- **Copia solo los campos permitidos de §1** y **nunca** (FR-073; US9.4; 07·14d,
  «No copia»):
  - vínculos financieros ni ningún identificador del movimiento;
  - identificadores de liquidación;
  - usos de metas;
  - datos de una instancia recurrente ni su vínculo;
  - la fecha del movimiento ni su plan (ADR-015).
- **El importe empieza vacío** (P2), como en el comp: el comp no copia el importe. La
  persona lo escribe si quiere; el importe del atajo sigue siendo opcional.
- **El contexto empieza en «Solo yo»** (P3), también desde un gasto de la pareja.
  Elegir «La pareja» es la acción explícita de FR-074, y solo entonces se copian el
  pagador y el reparto del gasto. Con «Solo yo» van vacíos. **Se aparta del comp 07·14d**, que
  enseña «La pareja» marcado al crear desde un gasto de la pareja: la presentación se
  ajusta en el PR C y la aprueban los fundadores en T113.
- **Precisión de P2 (Alejandro, 9 de diciembre de 2026; revisión del PR #167):** con
  «La pareja», desde un gasto cuyo reparto es **por importe**, se copia el pagador y el
  reparto queda vacío, para elegirlo al anotar. Las partes por importe dependen del
  importe, que no se copia. El 50/50 y los porcentajes sí se copian. Literal: «Copiar
  pagador, no el reparto (Recomendado)». No es una decisión nueva: precisa P2. Por eso
  un atajo de la pareja puede llevar el pagador sin reparto (§1).
- La copia la hace la función en el servidor, con una lista cerrada de columnas, no
  el cliente. El movimiento de origen **no cambia**.

### 6. Usar: rellena el borrador de Anotar y nunca guarda

- Elegir un atajo en Anotar **rellena el borrador** con sus campos. **No guarda nada.**
  La persona revisa, escribe el importe si falta y guarda como cualquier movimiento,
  con la misma función, la misma idempotencia y las mismas validaciones (FR-070,
  FR-071; US9.1; 07·14b: «Nada se guarda hasta que tú guardes»).
- El borrador rellenado produce **la misma entrada de guardado** que el escrito a mano
  con los mismos valores (T104), y el movimiento guardado es igual, campo por campo
  (T103).
- **Ninguna escritura de dinero conoce los atajos.** El movimiento no guarda de qué
  atajo salió.
- Si la categoría, la pareja o el pagador del atajo ya no son válidos al guardar, la
  función de guardar los rechaza como rechazaría el mismo borrador escrito a mano. Un
  atajo no salta ninguna validación.

### 7. Fuera de lo previsto y de las cifras

Los atajos **no aparecen** en el calendario, en «Por confirmar», en los avisos ni en
el módulo de Inicio, ni en el total de gastos previstos de ADR-017 §4 (FR-072;
US9.2). No crean instancias, compromisos de presupuesto ni ninguna cifra (FR-070;
SC-001). Ninguna lectura de recurrencias lee `capture_presets`, y ninguna lectura de
atajos lee recurrencias.

### 8. Escrituras, lectura, idempotencia y auditoría

Las cuatro escrituras y la vista de `contracts/db-api.md`:

| Función | Hace |
| --- | --- |
| `create_capture_preset` | Alta a mano, con el tope (§4) y la idempotencia |
| `create_capture_preset_from_transaction` | Alta desde un movimiento visible, con la copia cerrada (§5), el tope y la idempotencia |
| `update_capture_preset` | Edita nombre, categoría, importe, nota, pagador y reparto, con la `version` vista (control optimista, ADR-013 §3.5). **No** edita el contexto (P6) |
| `delete_capture_preset` | **Borrado físico**, con la `version` vista. Un atajo no es un movimiento, así que §5.4 del maestro («los movimientos no se borran») no aplica |
| vista `capture_presets_list` | Los atajos visibles para quien llama, por contexto (§3) |

- **El patrón de P0** (ADR-013; research, inventario de `execute`): cada escritura es
  `security definer` en `juntia_private`, de dueño `juntia_writer`, con un envoltorio
  `public.<nombre>` `security invoker`. Las cuatro entran en el inventario exacto de
  `execute` (`specs/007-recurrentes-calendario/research.md:106`, «En C, cuatro»), que comprueba la sonda.
- **Quién escribe** (P5): un atajo de la pareja lo puede editar o borrar cualquiera de
  los dos miembros activos. Uno privado, solo su dueña.
- **Idempotencia en las dos altas** (P6), con `idempotency_records` como en P0: un
  reintento por una respuesta perdida no crea un segundo atajo ni consume el tope dos
  veces. Editar y borrar ya se protegen con la versión.
- **El orden de ADR-013 §3** en las dos altas: **primero la idempotencia** (la misma
  clave con la misma huella devuelve el resultado guardado, también si el tope ya se
  alcanzó después; con otra huella, falla con su error propio), **después el
  bloqueo** de la raíz (el perfil o la pareja, §4) y **solo entonces** contar el tope
  e insertar.
- **Auditoría de las cuatro escrituras** (P5 y P7), en `juntia_data.audit_events`, con el patrón de
  ADR-015 §1 y §5 («con versión y auditoría»):
  - editar o borrar un atajo de la pareja deja un evento con quién
    (`actor_user_id = auth.uid()`) y cuándo;
  - **también se auditan las altas y los atajos privados** (P7), como ADR-015 §1
    audita las cinco operaciones del plan, sean de quien sean. Los eventos de un atajo privado llevan
    `visible_to_user_id` = su dueña, la clasificación que ya usan los planes y las
    recurrencias privadas (ADR-015 §1; data-model §7);
  - el evento de un borrado no copia los campos del atajo: guarda la entidad, la
    acción, el actor y la fecha;
  - las parejas de `entity_type` y `action`: `capture_preset` con `create`, `update`
    y `delete`. `delete` ya existe desde la 006; `capture_preset` es nuevo.
  - **nadie lee `audit_events` directamente:** `authenticated` sigue sin ninguna
    política de lectura sobre la tabla (ADR-015 §1), y este ADR no la concede.

### 9. Exportación

- `src/lib/db/export.ts` gana la colección **`capture_presets`** al final de
  `planningMoney`. Las colecciones existentes no cambian, ni sus filas ni su orden
  (research R14; FR-078; F103-18).
- Quien exporta recibe **sus atajos privados y los de su pareja**, nunca los privados
  de la otra persona (FR-061; FR-078; T103), con la forma de referencias que fija
  research R14 para las colecciones de la 007. La forma exacta la fija T108.

### 10. Borrado de cuenta y restauración

- **Borrado administrativo completo** para `capture_presets`
  (`specs/005-gate-mvp-1/contracts/account-deletion.md`; research R14; T109). La
  tabla nombra personas en **cinco sitios**, y todos entran en cada paso:
  `owner_user_id`, `created_by`, `updated_by`, `payer_user_id` y **las claves de
  `parts`** (el reparto de un atajo de la pareja nombra a cada persona por su
  identificador). `split_percents` no nombra a nadie. Es el patrón de
  `recurring_rule_versions` (`scripts/account-deletion/scope.sql`, `del_rec_versions`,
  con `payer_user_id` y `parts ?|`), más el de `del_outings` para la dueña, la autora,
  la última editora y el grupo.
  - **Alcance** (`scope.sql`, una tabla `del_capture_presets`): los atajos con
    `group_id` en `del_groups`, o con cualquiera de esas cinco referencias en
    `del_users`.
  - **Cierre, antes de cualquier `delete`** (las comprobaciones de `scope.sql` que
    usan `closure.sql` y la fase 1): el procedimiento **se detiene** con
    `ACCOUNT_DELETION_CLOSURE: capture_presets <id>`, sin borrar nada, si un atajo
    del alcance tiene `group_id` de **fuera** de `del_groups` (el caso de
    `recurring_rules` y de `outings`). Así, un atajo de otra pareja que nombre a una
    persona del alcance como pagadora o en su reparto no se borra en silencio: se
    detiene. Con una pareja activa, el alcance ya es la pareja completa, así que ese
    caso solo aparece con datos incoherentes.
  - **Recuentos e identificadores** (`del_counts` y `del_ids`): ganan
    `capture_presets`.
  - **Borrado** (`delete-account.sql`): `capture_presets`, en el orden que fije
    T109, antes de los grupos y de las personas que referencia.
  - **Restos** (`delete-account.sql`, paso 7): ninguna fila de `capture_presets`
    nombra a una persona del alcance por ninguna de las cinco referencias.
  - **Fase 3 de `run.mjs`:** su consulta propia, independiente de `scope.sql`, suma
    una rama de `capture_presets` con las cinco referencias, y una clave
    `capture_presets_group` con los atajos del `group_id` del manifiesto (como
    `outings_group` y `recurring_group`). Si alguna da filas, no pasa a `verified`.
  - **La auditoría de los atajos** entra en el alcance por `entity_id`
    (`del_entities`, como la de los planes), y la clasificada por
    `visible_to_user_id`. **F87-1 se mantiene:** si un actor de fuera del alcance dejó
    auditoría sobre un atajo del alcance, el procedimiento se detiene y la nombra,
    sin borrar nada.
  - Con pareja activa se borra la pareja completa, y con ella sus atajos y su
    auditoría (contrato de la 005).
  - **Pruebas** (T109): el ensayo de `account-deletion.test.ts` con atajos privados y
    de la pareja, incluido uno de la pareja cuyo pagador y cuyo reparto nombran a la
    otra persona; el positivo (la tercera persona conserva los suyos); el negativo de
    cierre (un atajo del alcance con `group_id` de fuera detiene el procedimiento sin
    borrar nada); los restos en 0 por las cinco referencias; y la fase 3 con su rama
    y con `capture_presets_group`.
- **Restauración:** `capture_presets` entra en el inventario de
  `scripts/order-restore-data.mjs`, después de `categories` y de `groups`, con
  `check-invariants.sql`, `12_restore_schema.test.sql` y el ensayo de
  `scripts/restore-drill.sh` (research R14; T109).
  - **La auditoría de un atajo borrado** (revisión del PR #167): se restaura tal como
    está en el respaldo, con sus eventos de alta, edición y borrado, aunque el atajo ya no
    exista. `audit_events` no tiene clave foránea al atajo, y el evento del borrado
    debe sobrevivir al borrado físico (§8). La restauración **no** vuelve a crear el
    atajo: el evento solo lleva `{scope, version}` (§8), así que no hay con qué
    reconstruirlo, y hacerlo desharía un borrado que la persona eligió. No se añade un
    invariante de huérfanos en `check-invariants.sql`: un evento sin su atajo es el
    estado esperado después de borrar. En el borrado de cuenta, esos eventos salen por
    su actor o por `visible_to_user_id`, como los demás.
- **La salida de la pareja** sigue bloqueada por ADR-003. Cuando exista su ADR, los
  atajos de la pareja seguirán lo que fije para los datos del grupo (FR-077).

## Alternativas consideradas

- **Compartir entidad con `recurring_rules`** (28.6 lo permitía). Descartada: mezcla
  conceptos que la spec separa, y cada lectura de lo previsto tendría que excluir los
  atajos (research R13).
- **Guardar los atajos en el dispositivo** (`localStorage`). Descartada: no cumple
  «de la pareja» ni la exportación, y en un dispositivo compartido dejaría lo privado
  legible para la otra persona (el mismo argumento que D4 para `home_dismissals`).
- **Sin tope.** Descartada: FR-075 lo exige.
- **Un tope único por persona, que cuente los privados y los de la pareja.**
  Descartada: una persona podría agotar el tope de la otra con atajos que la otra no
  ve (§4).
- **Un atajo que guarda en un toque.** Descartada: FR-070 («nunca guarda un movimiento
  por sí solo»).
- **Sin auditoría**, como `home_dismissals`. Descartada por P5: la otra persona puede
  editar y borrar los atajos de la pareja.

## Consecuencias

- Una tabla nueva, cuatro funciones y una vista; ningún cambio en `transactions`, en
  las recurrencias ni en ninguna cifra.
- **Se amplían dos restricciones existentes**, con una migración versionada, como
  hicieron la 006 y la 007 (borrar la restricción y crearla con la lista ampliada):
  - `idempotency_records_action_check`, con las dos altas (P6);
  - `audit_events_entity_type_check`, con `capture_preset` (P5). La de `action` no
    cambia: `create`, `update` y `delete` ya están.
- La exportación, el borrado de cuenta y el restaurador se amplían en el PR C, con su
  gate completo (F141-12). La guardia operativa se rige por lo que ya dicen T099 y
  research R14.
- Anotar gana una fila opcional (P-11). Sin atajos, nada cambia (US-12; T120).
- **Documentos de diseño de la spec que este ADR ajusta**, en el mismo PR:
  `data-model.md` §9 (`updated_by`, la idempotencia y la auditoría) y
  `contracts/db-api.md` («B y C»). Donde difieran de este ADR, manda el ADR.

## Verificación pendiente [V]

Todas son del PR C; ninguna se da por cerrada aquí.

1. RLS con Sara, Tomás y Ana; privado XOR de la pareja; ingreso solo privado; el
   undécimo privado rechazado (D-9); el inventario de `execute` con las cuatro
   escrituras (T102).
2. Dos altas simultáneas no superan el tope; el reintento de un alta no crea otro
   atajo; crear desde un movimiento copia solo los campos permitidos, con el importe
   vacío y «Solo yo»; la exportación; el ensayo de borrado y de restauración (T103,
   T109).
3. SC-001 con y sin atajos, con el comparador de T014; la equivalencia con el
   movimiento manual (FR-071); ninguna fuga en la exportación, en los errores, en los
   metadatos ni en la auditoría (T103).
4. Rellena el borrador sin guardar; sin atajos, la fila no existe; en Yo, los propios
   y los de la pareja, y en Nosotros, solo los de la pareja; fuera del calendario, los
   avisos y el total (T104, T105).
5. Las pantallas implementadas son las aprobadas (P-11), con la fila de Yo con 20
   atajos y el texto del tope (T113), y el gasto habitual sin atajo mantiene su
   tiempo (T120).

## Decisiones de un fundador (9 de diciembre de 2026)

Alejandro respondió las siete preguntas del ADR el 9 de diciembre de 2026, y el gestor
transmitió sus respuestas. **La aceptación formal del ADR (007-T101), el 9 de diciembre de 2026, las
confirmó** después del GO de la revisión adversarial (literal: «Acepto el ADR-019
(Recomendado)»).

| # | Pregunta | Respuesta literal | Dónde |
| --- | --- | --- | --- |
| P1 | El tope | «10 y 10 (Recomendado)» | §4 |
| P2 | El importe al crear desde un movimiento: copiarlo o que empiece vacío, como en el comp | «Empieza vacío (Recomendado)» | §5 |
| P3 | El contexto al crear desde un gasto de la pareja: «Solo yo» o «La pareja» | «Empieza en «Solo yo» (Recomendado)» | §2 y §5 |
| P4 | Qué atajos enseña Anotar en Yo | «Yo ve los suyos y los de la pareja (Recomendado)» | §3 |
| P5 | Quién edita o borra un atajo de la pareja | «Cualquiera, con auditoría (Recomendado)» | §8 |
| P6 | Idempotencia en las altas, y el contexto no editable (se crea otro) | «Sí, las dos (Recomendado)» | §2 y §8 |
| P7 | Si también se auditan las altas y los atajos privados, además de editar y borrar los de la pareja | «Sí, todo se audita (Recomendado)» | §8 |

**P4** cambia el borrador anterior de este ADR, que decía, sin marca y en contra de
los comps, que Anotar en Yo enseñaba solo los privados. Con P4, en Yo se ven los
privados y los de la pareja, como en 07·14a, 07·14b y 07·14g; en Nosotros, solo los
de la pareja.

**Fuera de este ADR:** dónde se gestionan los atajos. El comp 07·14e los pone en «Mi
cuenta › Atajos», con una marca `[P]` que no está entre las propuestas P-1 a P-14
aprobadas en la 29.14. Esa pantalla se aprueba en el PR C, viendo lo construido
(T113; maestro §15.9).

## Referencias

- Maestro §15.10, decisiones 28.6, 28.9, 28.11 y 29.14 (P-4, P-11).
- Spec 007: Q1, Q17 (recomendación, `spec.md`, «Q17 · Presets de captura»), Q18; US9;
  FR-061, FR-070 a FR-075, FR-077, FR-078, FR-092; SC-001, SC-003, SC-004; US-12.
- Plan de la 007, D5; research R13 y R14; data-model §7 y §9;
  `contracts/db-api.md` («B y C»); `contracts/dataset.md`, D-9; tasks T100 a T116.
- ADR-001, ADR-003, ADR-013, ADR-015 (§1 y §5) y ADR-016 §11.
- Comps 07·14a a 07·14g (`specs/007-recurrentes-calendario/comps/07-14.png`).
