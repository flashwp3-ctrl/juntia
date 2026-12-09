# ADR-019 — Atajos de captura: entidad propia, contexto, tope, exportación y borrado

**Estado:** **Propuesto** (9 de diciembre de 2026). Lo aceptan los fundadores en 007-T101. Sin esa aceptación, el PR C no empieza (D5). Las preguntas que tienen que responder están en «Preguntas para los fundadores» (P1 a P3) · **Origen:** spec 007, D5 del Plan («Sí, las dos (Recomendado)», 3 de diciembre de 2026), 007-T100 · **Alcance:** MVP-2, PR C de la spec 007. No bloquea A1, A2 ni B (FR-075).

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
§9). Este es ese ADR. **Recoge lo que ya fijan la spec, el Plan y sus contratos, y no
añade reglas de negocio** fuera de lo marcado como `[P]` y de las preguntas P1 a P3.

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
- **Columnas** (data-model §9): `id`; `owner_user_id` **XOR** `group_id`; `kind`
  (`expense` · `income`); `name` (1–40 caracteres); `category_id`; `amount_minor`
  (opcional); `payer_user_id`, `split_mode`, `split_percents` y `parts`; `note`;
  `version`; `created_by` y las fechas. Las columnas exactas las fija 007-T106, que
  las contrasta con este ADR línea por línea.
- **Sin** estado, calendario, instancias, fecha del movimiento, plan (la etiqueta de
  ADR-015) ni ningún vínculo financiero.
- **Los campos son los de FR-073:** tipo, contexto, categoría, importe opcional,
  reparto, pagador y nota. A eso se suma el **nombre visible** (research R13; los
  comps 07·14c y 07·14d lo piden). El reparto y el pagador solo tienen sentido en
  un gasto compartido; en un atajo privado van vacíos.
- Vive en `juntia_data`, con RLS activada y sin privilegios de escritura para
  `authenticated` (ADR-013 §2; data-model, encabezado).

### 2. Contexto: privado XOR de la pareja; el ingreso, solo privado

- Un atajo es **privado** (`owner_user_id`) **o de la pareja** (`group_id`), nunca
  las dos cosas (Q17 de la spec, como las recurrencias en Q8; FR-074).
- **Privado por defecto.** Solo queda compartido por una acción explícita de su autor
  (FR-074; US9.5). La forma de esa acción al crear desde un gasto compartido es la
  pregunta **P3**.
- **El ingreso es solo privado** (data-model §9). Sigue la decisión 28.9 (el ingreso
  es privado en v1) y la restricción que ya tiene `transactions`
  (`transactions_income_private`). Un atajo de ingreso de la pareja se rechaza en la
  base de datos con un `check`.
- **Visibilidad** (RLS): un atajo privado, solo su dueña; uno de la pareja, los dos
  miembros activos de esa pareja. Una tercera persona no ve ninguno (D-9: «Ana no ve
  ninguno»).
- **Anotar enseña los atajos del contexto en el que se anota** (`capture_presets_list`,
  «los atajos visibles por contexto», `contracts/db-api.md`): en Yo, los privados de
  quien anota; en Nosotros, los de la pareja.

### 3. El tope

**Este ADR confirma la propuesta del Plan: 10 atajos privados por persona y 10 de la
pareja por pareja** (research R13, que la marca `[P]`; data-model §9). Los
fundadores pueden cambiarla al aceptar (**P1**).

**Por qué 10 y 10, y no otro número:**

- **Cada contexto se cuenta por separado** porque Anotar enseña los atajos de un solo
  contexto (§2). Con 10 y 10, la fila de Anotar nunca pasa de 10 atajos, en Yo ni en
  Nosotros. Un tope único de 20 dejaría llegar a 20 en uno de los dos.
- **Por separado, también, para que nadie bloquee a nadie:** si los atajos privados
  contaran contra el tope de la pareja, una persona podría agotarlo con atajos que la
  otra no ve, y el mensaje de «llegaste al máximo» revelaría que existen (FR-061).
  Con dos topes, el de la pareja solo cuenta lo que los dos ven, y el privado, solo
  lo de quien escribe.
- **10 es «bajo»** (FR-075) frente a lo que se anota: un atajo sirve para lo que se
  repite con los mismos datos (el almuerzo, el mercado), no para cada gasto. La rejilla de
  categorías de Anotar ya cubre el resto en un toque.
- **Es un tope, no un objetivo.** Sin atajos, la fila no existe y el flujo E1–E5 no
  cambia (research R13; US-12). Cuánto ocupa la fila a 390 px con 10 atajos lo
  comprueba el PR C con sus capturas (T112) y lo aprueban los fundadores (T113); si
  la fila con 10 empujara «Guardar» fuera de la pantalla, eso es un hallazgo de T113
  y se resuelve en la presentación, no subiendo ni bajando el tope sin decisión.
- **Lo que no cambia con el número:** la prueba de carrera, el mensaje y el borrado.
  Cambiar 10 por otro valor es un cambio de una constante y de D-9.

**Cómo se aplica:**

- El `check` va en las dos funciones de alta (`create_capture_preset` y
  `create_capture_preset_from_transaction`). Editar no cuenta: no crea filas.
- **Carrera** (research R13): dos altas simultáneas no superan el tope. El alta
  bloquea el agregado antes de contar: el perfil de la dueña para un atajo privado,
  la pareja para uno compartido (`lock_active_couple`, el patrón de P0).
- **Al llegar al tope**, el alta se rechaza con un error que dice qué tope se alcanzó
  (privado o de la pareja). El comp 07·14f escribe «Llegaste al máximo de 12 atajos»
  con un número provisional («El número lo fija la etapa Plan»): el texto final dice
  el tope del contexto y su número, y lo aprueban los fundadores con las pantallas
  del PR C (T113). El tope restante de los atajos privados de una persona nunca se
  revela a la otra (T103).

### 4. Crear: a mano o desde un movimiento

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
- La copia la hace la función en el servidor, con una lista cerrada de columnas, no
  el cliente. El movimiento de origen **no cambia**.
- Qué pasa con el **importe** del movimiento es la pregunta **P2**, y con el
  **contexto** cuando el movimiento es compartido, la **P3**.

### 5. Usar: rellena el borrador de Anotar y nunca guarda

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

### 6. Fuera de lo previsto y de las cifras

Los atajos **no aparecen** en el calendario, en «Por confirmar», en los avisos ni en
el módulo de Inicio, ni en el total de gastos previstos de ADR-017 §4 (FR-072;
US9.2). No crean instancias, compromisos de presupuesto ni ninguna cifra (FR-070;
SC-001). Ninguna lectura de recurrencias lee `capture_presets`, y ninguna lectura de
atajos lee recurrencias.

### 7. Escrituras y lectura

Las cuatro escrituras y la vista de `contracts/db-api.md`:

| Función | Hace |
| --- | --- |
| `create_capture_preset` | Alta a mano, con el tope (§3) |
| `create_capture_preset_from_transaction` | Alta desde un movimiento visible, con la copia cerrada (§4) y el tope |
| `update_capture_preset` | Edita nombre, categoría, importe, nota, pagador y reparto, con la `version` vista (control optimista, ADR-013 §3.5) |
| `delete_capture_preset` | **Borrado físico**, con la `version` vista: un atajo no es un movimiento, así que §5.4 del maestro («los movimientos no se borran») no aplica |
| vista `capture_presets_list` | Los atajos visibles para quien llama, por contexto |

- **El patrón de P0** (ADR-013; research, inventario de `execute`): cada escritura es
  `security definer` en `juntia_private`, de dueño `juntia_writer`, con un envoltorio
  `public.<nombre>` `security invoker`. Las cuatro entran en el inventario exacto de
  `execute` (`contracts/db-api.md`, «En C, cuatro»), que comprueba la sonda.
- **`[P]` de este ADR, sin documento superior que lo fije:**
  - **Editar o borrar un atajo de la pareja lo puede hacer cualquiera de los dos
    miembros**, como cerrar o reabrir un plan compartido (ADR-015 §5). Uno privado,
    solo su dueña.
  - **Idempotencia en las dos altas**, con `idempotency_records` como en P0: un
    reintento por red perdida no crea un segundo atajo ni consume el tope dos veces.
    Editar y borrar ya se protegen con la versión.
  - **Sin auditoría en `audit_events`:** un atajo no es dinero ni membresía, y se
    borra físicamente. Es el mismo criterio que `home_dismissals` (data-model §8).
- **El contexto de un atajo no se edita** con `update_capture_preset` `[P]`: pasar de
  privado a la pareja es la pregunta **P3**.

### 8. Exportación

- `src/lib/db/export.ts` gana la colección **`capture_presets`** al final de
  `planningMoney`. Las colecciones existentes no cambian, ni sus filas ni su orden
  (research R14; FR-078; F103-18).
- Quien exporta recibe **sus atajos privados y los de su pareja**, nunca los privados
  de la otra persona (FR-061; FR-078; T103), con la forma de referencias que fija
  research R14 para las colecciones de la 007. La forma exacta la fija T108.

### 9. Borrado de cuenta y restauración

- **Borrado administrativo completo** para `capture_presets`, con el patrón de
  `outings` y de `home_dismissals` (`specs/005-gate-mvp-1/contracts/account-deletion.md`):
  `scope.sql` (los atajos de las personas del alcance, por dueña, autora o última
  editora, y los del `group_id` que se borra), `delete-account.sql`, `closure.sql`,
  la consulta propia de la fase 3 de `run.mjs`, el contrato de la 005 y su ensayo en
  `account-deletion.test.ts` (research R14; T109). Con pareja activa se borra la
  pareja completa, y con ella sus atajos compartidos (contrato de la 005).
- **Restauración:** `capture_presets` entra en el inventario de
  `scripts/order-restore-data.mjs`, después de `categories` y de `groups`, con
  `check-invariants.sql`, `12_restore_schema.test.sql` y el ensayo de
  `scripts/restore-drill.sh` (research R14; T109).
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
  ve (§3).
- **Un atajo que guarda en un toque.** Descartada: FR-070 («nunca guarda un movimiento
  por sí solo»).

## Consecuencias

- Una tabla nueva, cuatro funciones y una vista; ningún cambio en `transactions`, en
  las recurrencias ni en ninguna cifra.
- La exportación, el borrado de cuenta y el restaurador se amplían en el PR C, con su
  gate completo (F141-12), y la guardia operativa se rige por lo que ya dicen T099 y
  research R14.
- Anotar gana una fila opcional (P-11). Sin atajos, nada cambia (US-12; T120).

## Verificación pendiente [V]

Todas son del PR C; ninguna se da por cerrada aquí.

1. RLS con Sara, Tomás y Ana; privado XOR de la pareja; ingreso solo privado; el
   undécimo privado rechazado (D-9); el inventario de `execute` con las cuatro
   escrituras (T102).
2. Dos altas simultáneas no superan el tope; crear desde un movimiento copia solo los
   campos permitidos; la exportación; el ensayo de borrado y de restauración (T103,
   T109).
3. SC-001 con y sin atajos, con el comparador de T014; la equivalencia con el
   movimiento manual (FR-071); ninguna fuga en la exportación, en los errores ni en
   los metadatos (T103).
4. Rellena el borrador sin guardar; sin atajos, la fila no existe; fuera del
   calendario, los avisos y el total (T104, T105).
5. Las pantallas implementadas son las aprobadas (P-11), con el texto del tope (T113),
   y el gasto habitual sin atajo mantiene su tiempo (T120).

## Preguntas para los fundadores (007-T101)

Al aceptar este ADR, los fundadores responden:

- **P1 · El tope.** ¿10 atajos privados por persona y 10 de la pareja por pareja, como
  propone el Plan y confirma este ADR (§3)? Pueden cambiar los números.
- **P2 · El importe al crear desde un movimiento.** FR-073 incluye el importe entre los
  campos que se pueden copiar, pero el comp 07·14d enseña «Copia: … · sin importe»
  desde un gasto que tenía importe, con el campo «Importe · Opcional» vacío. Opciones:
  **(a)** el importe del movimiento se copia y se puede borrar; **(b)** el campo empieza
  vacío, como en el comp, y la persona lo escribe si quiere. Recomendación: **(b)**,
  la del comp aprobado: un atajo suele servir para gastos que cambian de importe.
- **P3 · El contexto al crear desde un gasto compartido, y compartir después.** FR-074
  dice «privado por defecto», y el comp 07·14d, desde un gasto de la pareja, enseña
  «La pareja» marcado, con la nota «Privado salvo que lo compartas». Opciones:
  **(a)** desde un gasto compartido, el selector «De quién es» empieza en «Solo yo»
  (sin pagador ni reparto) y elegir «La pareja» es la acción explícita; **(b)** empieza
  en «La pareja», porque crear el atajo desde un gasto compartido ya es la acción
  explícita. Y, en los dos casos, un atajo privado **no** pasa a la pareja editándolo
  (§7): se crea otro de la pareja. Recomendación: **(a)**, que es la lectura literal de
  FR-074 y no deja que un atajo privado cambie de contexto, como un gasto (ADR-001).

**Fuera de este ADR:** dónde se gestionan los atajos. El comp 07·14e los pone en «Mi
cuenta › Atajos» con una marca `[P]` que no está entre las propuestas P-1 a P-14
aprobadas en la 29.14. Esa pantalla se aprueba en el PR C, viendo lo construido
(T113; maestro §15.9).

## Referencias

- Maestro §15.10, decisiones 28.6, 28.9, 28.11 y 29.14 (P-4, P-11).
- Spec 007: Q1, Q17, Q18; US9; FR-061, FR-070 a FR-075, FR-077, FR-078, FR-092;
  SC-001, SC-003, SC-004; US-12.
- Plan de la 007, D5; research R13 y R14; data-model §9;
  `contracts/db-api.md` («B y C»); `contracts/dataset.md`, D-9; tasks T100 a T116.
- ADR-001, ADR-003, ADR-013, ADR-015 y ADR-016 §11.
- Comps 07·14a a 07·14g (`specs/007-recurrentes-calendario/comps/07-14.png`).
