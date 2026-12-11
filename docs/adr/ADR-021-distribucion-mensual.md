# ADR-021 — Distribución mensual: capa nueva, vigencia, lo ejecutado y privacidad

**Estado:** **Aceptado** (10 de diciembre de 2026, hora de Bogotá). Alejandro lo aceptó formalmente con el literal «Acepto el ADR-021 (Recomendado)», después del **GO documental definitivo de GPT sobre `2df98a7`**, que cerró F172-2a, F172-2b y F172-5a. Propuesto el 9 de diciembre de 2026. Las nueve preguntas de producto quedaron respondidas por los fundadores el 9 de diciembre de 2026, hora de Bogotá (10 de diciembre en UTC; decisión 34, 34.15 a 34.23). La revisión adversarial del gestor (NO-GO acotado, I1–I4 y M1–M7), la ronda 1 de GPT sobre `4b9678e` (NO-GO documental acotado, F172-1 a F172-5, menores e inventario) y la ronda 2 sobre `ff90cac` (F172-2a, F172-2b y F172-5a) quedaron resueltas en este mismo PR. **Fechas:** todas las de este ADR son de Bogotá, salvo que digan UTC. Era una de las condiciones de la decisión 34.12 para pasar a Plan; quedan los comps aprobados y el nombre visible · **Origen:** spec 008 (`specs/008-presupuesto-integral/spec.md`, fusionada el 9 de diciembre de 2026, hora de Bogotá, en `7494416`), «Lo que hace falta para pasar a Plan», punto 2; maestro §15.10, decisión 34 (34.1 a 34.23), en especial 34.11. Es el candidato **ADR-c** del análisis (`docs/propuestas/analisis-planificacion-financiera.md` §6) y **absorbe la parte de ADR-g** (privacidad de los agregados) que toca a esta capa · **Alcance:** MVP-2, spec 008. No se implementa antes de los gates de ADR-012 ni habilita el uso con datos reales (32.1)

**Cómo leer este ADR.** Decide **arquitectura**, no producto. Lo de producto ya
lo decidieron los fundadores en la decisión 34 y la spec lo concreta en sus FR;
aquí se cita y no se reabre. Lo de producto que no estaba decidido no lo decidió
este ADR: fue a los fundadores como pregunta cerrada, y sus respuestas del 9 de
diciembre de 2026 están en «Decisiones de los fundadores» y en la decisión 34
(34.15 a 34.23). `[V]` es una **verificación pendiente** (maestro §15.9). Los
nombres de tablas, columnas y funciones son **de trabajo**: el Plan los fija y
los contrasta con este ADR línea por línea. «Distribución» es el nombre de
trabajo de la capa; el nombre visible sale de los comps (28.7) y no cambia los
identificadores. **Todos los importes y meses de los ejemplos son ficticios.**

## Contexto

La spec 008 define una capa nueva y opcional de planificación mensual, en una
ruta hija de Plan. Cada persona reparte en Yo, entre unos pocos destinos, una
base que declara para el mes; en Nosotros, la pareja reparte lo que cada uno
declara para «Lo de Nosotros». Por destino se ve lo **asignado** frente a lo
**ejecutado** real. No es liquidez, ni saldo, ni flujo (28.3).

Lo que la decisión 34 deja para este ADR (34.11): una sección de privacidad
(34.1), el modelo de vigencia (34.5, 34.7 y 34.14) y la regla de lo ejecutado
(spec, FR-040 a FR-049, con 34.10 y 34.13).

**Lo que no se puede romper:**

- **Ninguna cifra existente cambia** con o sin distribución: Inicio, Actividad,
  Balance, presupuestos, Análisis, Metas, DEC-G04 y las métricas de §5.1 dan
  exactamente lo mismo (SC-003; FR-024; 34, «Lo que no cambia»).
- **Lo de Yo no sale de Yo**, salvo la cifra declarada para lo común (FR-021,
  FR-047b, FR-080 a FR-083; 28.11).
- **Cada peso real del mes cae en un solo destino, o en ninguno** (FR-040), y la
  suma de los destinos de un contexto es su `total_destinado_neto`, sin truncar
  (FR-071; 34.13).
- **Lo asignado de un mes pasado es inmutable; lo ejecutado se recalcula**
  (FR-054).
- **Nada se sobrescribe en silencio** (§15.5; FR-060), y reintentar no duplica
  (FR-062).
- **Ningún peso previsto entra en ninguna cifra** (ADR-017 §3; 29.4; FR-044).

**Estado del esquema que importa aquí** (leído el 9 de diciembre de 2026 en
`main`, sin modificarlo):

- `public.metric_months` (`supabase/migrations/20261107230952_goal_funding.sql`)
  es **la única fuente** de las cinco métricas de DEC-G04 por contexto y mes. En
  `me` cuenta los gastos privados propios y la parte propia de los compartidos
  (`transaction_allocations`), y los aportes, retiros y usos de
  `public.goal_activity`. En `me`, un uso cuenta por la asignación propia
  (`goal_usage_allocations` de quien lee); en `us`, el uso completo de las metas
  compartidas. El mes de un uso es la fecha del gasto
  (`coalesce(entry_date, transaction_date)`).
- Los usos de fondos ajenos **pendientes** viven en `goal_usage_confirmations` y
  no son asientos del ledger hasta que se aprueban (§15.5; ADR-010).
- `juntia_private.today_bogota()` es el reloj de las funciones de Recurrentes. En
  pgTAP no se puede fijar otra fecha (PR #156).
- `recurring_occurrence_links` guarda el **vínculo ordinario** (ADR-016 §7.5); la
  trazabilidad privada de Mover a Pareja se deriva de la cadena de ADR-001 y **no
  es un vínculo** (ADR-016 §8).
- `audit_events` no tiene política de lectura para `authenticated` (ADR-015 §1):
  ninguna pantalla lee la auditoría.

## Decisión

### 1. Capa nueva: no toca ADR-004 ni ninguna métrica

- La distribución es un **modelo propio**, con sus propias tablas y funciones.
  **No comparte tabla, función ni vigencia con los presupuestos por categoría**
  (ADR-004; 22.7 y 22.8; 34.3 y 34.5; FR-033 y FR-055). Ninguna tabla de la
  distribución tiene clave foránea a `budgets` ni a sus versiones, y ninguna
  lectura de presupuestos lee la distribución, ni al revés. La ruta enlaza a
  Presupuestos; nada más.
- **Ninguna función ni vista existente cambia** para la distribución: ni
  `transactions`, ni el ledger de metas, ni las recurrencias, ni
  `metric_months`, ni la exportación de lo existente. Ninguna escritura de dinero
  lee las tablas de la distribución. Así la invariancia de SC-003 se cumple **por
  construcción**, y además se probará (§8; `[V]` 3).
- Lo ejecutado **se lee** de los hechos que ya existen; nunca se escribe como
  movimiento, ingreso, transferencia ni métrica nueva de §5.1 (FR-024; Key
  Entities, «Ejecutado del mes»).

### 2. Modelo de datos

#### 2.1 Tablas

Cinco tablas nuevas en `juntia_data`, **controladas** en el sentido de ADR-013
§2 (guardan importes), con RLS activada y sin privilegios de escritura para
`authenticated`:

| Tabla | Qué guarda | Escritura |
| --- | --- | --- |
| `distributions` | La raíz de cada distribución: `id`, `owner_user_id` **XOR** `group_id`, `version`, `created_by`, `updated_by`, fechas. **Una por contexto:** índice único en `owner_user_id` y otro en `group_id` | Insertar al crear; actualizar solo `version`, `updated_by` y `updated_at` |
| `distribution_revisions` | Cada revisión como fila inmutable: `id`, `distribution_id`, `seq` (la `version` de la raíz tras **la operación**; una operación puede tener dos revisiones, §3.1), `part` (1 o 2 dentro de la operación), `op` (qué operación la escribió, §3.3), `written_month` (el mes de referencia de la operación, §3.5), `recorded_at` (el instante de referencia de la operación, §3.5), `kind` (`standing` · `adjustment` · `adjustment_cleared`), `month` (primer día del mes; en `standing`, el mes desde el que rige), `base_mode` (`none` · `own` · `inherit`), `base_minor`, `base_written_on`, `created_by`, `created_at` | Solo inserción |
| `distribution_allocations` | Las asignaciones de una revisión: `revision_id`, `destination` (`day_to_day` · `commitments` · `goal` · `other`), `goal_id` (solo en `goal`), `label` (solo en `other`), `amount_minor` (≥ 0, en pesos enteros). **Únicos:** `(revision_id, destination)` para `day_to_day`, `commitments` y `other`, y `(revision_id, goal_id)` para `goal` | Solo inserción |
| `distribution_provision_marks` | Las metas marcadas como provisión en una revisión: `revision_id`, `goal_id`; **único** `(revision_id, goal_id)` | Solo inserción |
| `distribution_shared_figures` | La cifra declarada para «Lo de Nosotros» (34.1), en una tabla propia, **una fila por cada revisión de Yo**: `revision_id`, `user_id`, `group_id` (la pareja activa al escribir; nulo sin pareja; la integridad la da una clave foránea compuesta `(group_id, user_id)` a la clave primaria de `group_members`, no a `groups`, §6.4), `kind`, `month`, `seq`, `part`, `recorded_at`, `amount_minor` (nulo = no declarada; ≥ 0, en pesos enteros = declarada; siempre nulo si `group_id` es nulo), `changes_figure`, `written_on`, `created_at` | Solo inserción |

#### 2.2 Yo y Nosotros

- **Yo** es una distribución con `owner_user_id`; **Nosotros**, una con
  `group_id` de una pareja activa. Son **dos raíces independientes**, con su
  propia `version`, su propio historial y sus propios bloqueos. Ninguna escritura
  de una toca la raíz de la otra (FR-022).
- **La base solo existe en Yo** (FR-010): en una revisión de Nosotros,
  `base_mode` es `none` y `base_minor` y `base_written_on` son nulos.
- **«Lo de Nosotros» solo existe en Yo** (FR-030): su cifra no es una fila de
  `distribution_allocations`, sino de `distribution_shared_figures` (§2.3).
- **Lo único que Nosotros lee de Yo** es `distribution_shared_figures`, y solo a
  través de su proyección (§5). Nosotros **no lee** `distribution_revisions`,
  `distribution_allocations` ni `distribution_provision_marks` de una
  distribución de Yo, ni para mostrar, ni para validar, ni para contar.

#### 2.3 La cifra de lo común vive en su propia tabla

La cifra de «Lo de Nosotros» es la frontera entre Yo y Nosotros: es parte de la
distribución de Yo (se repite, se ajusta por mes y cuenta en su «Sin asignar»;
spec, «Assumptions») y es lo único que la pareja ve. Por eso vive aparte:

- **Una fila por cada revisión de Yo, de cualquier `kind`, con o sin pareja.**
  Con pareja activa al escribir, lleva su `group_id` y la cifra de la carga (o
  nulo, si la persona no la declaró). Sin pareja, `group_id` y `amount_minor` son
  nulos: el destino solo existe con pareja activa (34.19). Lleva una copia de
  `kind`, `month` y `seq` de su revisión, para que **la vigencia de la cifra se
  resuelva sin leer la revisión de Yo** (§3.2).
- **Se resuelve por persona, sobre todas sus filas**, con la regla de §3.2, y
  después se proyecta: para la pareja `g` y el mes `m`, la cifra es la de la fila
  que rige `m` si esa fila tiene `group_id = g` y un importe; en cualquier otro
  caso, «no indicó» (FR-023), sin distinguir el motivo (sin Yo, sin el destino o
  sin pareja al escribir; §5.2, punto 2). Así la cifra que ve Nosotros es siempre
  la que rige ese mes en el Yo de su dueña. Ejemplo ficticio: Ana ajusta julio
  sin pareja (`seq` 2, fila con `group_id` nulo); después forma la pareja y cambia
  la vigente con $500.000 para lo común (`seq` 3). En julio rige su ajuste, en su
  Yo y en Nosotros: Bruno ve «no indicó» en julio y $500.000 en los demás meses,
  igual que el Yo de Ana, que en julio no tiene «Lo de Nosotros».
- **Un ajuste fija su cifra** aunque no la cambie: como un ajuste es la
  distribución completa de su mes (FR-052), un cambio posterior de la vigente no
  altera la cifra de ese mes. Por eso la fila existe en cada revisión, cambie o no
  la cifra.
- **`changes_figure` es de la operación, no de la fila** (§3.1). La función de
  escritura, bajo el bloqueo, compara **la proyección efectiva completa** de esa
  persona para su pareja activa (la cifra, o «no indicó», de cada mes) **antes y
  después de la operación entera**, sin estados intermedios. Es verdadero si
  difiere en algún mes, **sin límite de horizonte**, y se guarda igual en todas
  las filas de la operación. Sin pareja activa al escribir, es falso (FR-061,
  FR-083). La proyección es constante por tramos: solo cambia en los meses con
  ajuste y donde empieza una vigente. Por eso la comparación es finita: se hace
  tramo por tramo, incluido el último, abierto, que rige la vigente. Una vigente
  que cambia la cifra solo más allá del horizonte también la marca.
- **Lo que ve Nosotros es la diferencia, no la revisión.** El historial común
  (§5.4) enseña cada operación con `changes_figure` como **una sola entrada**,
  con autor y fecha y con los **tramos de meses** cuya cifra cambió, cada uno con
  su valor antes y después. Ejemplo ficticio: «de agosto en adelante: $300.000 →
  $400.000». Un cambio de la vigente enmascarado por un ajuste no aparece en el
  mes del ajuste. Si la operación cambia varios meses, aparecen todos los tramos.
  Nunca expone `seq`, `part`, `op`, cuántas revisiones tuvo la operación ni los
  estados intermedios.
- **Su RLS solo la deja leer a su dueña.** La pareja **nunca** lee las filas, ni
  siquiera las de su `group_id`: las ve a través de **una sola función de
  proyección** (§4.7), `security definer` en `juntia_private`, cuyo dueño es un
  **rol dedicado** (de trabajo, `juntia_figures_reader`) sin `BYPASSRLS`, con
  `select` solo sobre esta tabla y sobre la pertenencia a parejas, y con una
  política propia que le deja leer las filas de quien llama y de los miembros de
  su pareja activa. La función devuelve **solo** la cifra resuelta por persona y
  mes, y las filas con `changes_figure` como cambios (autor, fecha, mes, antes y
  después); nunca `seq`, `kind`, `revision_id`, `written_on` ni las filas sin
  cambio. Una prueba pgTAP comprueba que Bruno no lee ninguna fila de Ana por
  ninguna vía.
- **Solo la escribe su dueña**, desde las escrituras de su Yo (FR-027; 34.6,
  P-12). Ninguna escritura de Nosotros la toca.

#### 2.4 Destinos, metas y la marca de provisión

- **Lista cerrada** (FR-030; 34.3): `day_to_day`, `commitments`, `goal`, `other`
  y la cifra de §2.3. **Provisiones** y **metas** no son dos destinos guardados:
  son los dos grupos en que se muestran las filas `goal`, según la marca.
- **Una asignación por meta y revisión** (índice único `(revision_id,
  goal_id)`), y **el destino de esa fila se deriva de la marca**: si la meta está
  en `distribution_provision_marks` de esa revisión, es provisión; si no, es meta.
  Así **la exclusividad de FR-032 se cumple por construcción**: una meta no puede
  estar asignada a la vez en provisiones y en metas.
- **La marca existe sin asignación** (FR-032a: el aporte a una meta marcada cae en
  provisiones «con o sin asignación»), por eso es una tabla aparte y no un
  atributo de la asignación.
- **La marca no toca Metas** (34.6, P-7; FR-032): `savings_goals`, su tipo, su
  estado, su ledger y ADR-010 no cambian.
- **Contexto de la meta**, con un trigger como el de ADR-015 §3: en Yo, solo
  metas privadas de la dueña; en Nosotros, solo metas compartidas de esa pareja
  (FR-031; 34.6, P-8). En Yo no hay asignaciones ni marcas sobre metas
  compartidas.
- **Metas logradas o archivadas** (34.18): la función de escritura rechaza una
  asignación **nueva** a una meta que no está activa, y **conserva** la que ya
  había:
  - **es nueva** si la meta no tiene asignación en la revisión que regía, antes
    de la operación, el mes que se escribe en ese contexto (para una vigente, el
    mes en curso; para un ajuste, su mes);
  - **se conserva** si la tenía: se acepta al volver a guardar, también con otro
    importe, y la lectura la marca como «ya no está activa» (spec, Edge Cases).
    Si la persona la quita y la vuelve a añadir en otra operación, ya es nueva y
    se rechaza;
  - como la vigente se repite sin escribir nada (§3.2), la asignación
    conservada sigue rigiendo en los meses siguientes sin validarse otra vez.

  La misma regla rige las marcas de provisión. Es una validación de la función,
  no un `check`: el estado de la meta cambia fuera de la distribución.
- **«Otro»** es una sola fila por revisión, con nombre propio (`label`, obligatorio
  y no vacío; spec, «Assumptions»). **Su largo máximo no lo fija este ADR:** no
  toca el modelo (es el valor de un `check`) y va al Plan, con los comps
  («Lo que queda para el Plan», abajo). Nunca recibe nada ejecutado (FR-036).
- **Un plan** (ADR-015) no es un destino (FR-034): no hay columna ni tabla que lo
  nombre.

#### 2.5 Vacío, $0 y heredado (DEC-R01; 34.9; precisión 3 de GPT)

El modelo distingue, sin `COALESCE` que fabrique ceros (maestro §5.3):

| Dato | Ausente | $0 | Otro |
| --- | --- | --- | --- |
| Asignación a un destino | **No hay fila**: «sin asignación» | Fila con `amount_minor = 0`: «$0 asignado» (34.9) | — |
| Cifra de lo común | Fila con `amount_minor` nulo, o ninguna fila: «no indicó nada» (FR-023) | `amount_minor = 0`: declaró $0, y **sí** tiene el destino (FR-032a) | — |
| Base de la vigente | `base_mode = none`: «sin base», sin «Sin asignar» | `base_mode = own`, `base_minor = 0`: base de $0 | `own` con importe y su `base_written_on` |
| Base de un ajuste | — | `own` con `0` | `inherit`: hereda la base de la vigente **y su fecha** (FR-052a); `own`: base propia, con su fecha (34.7) |

**Un ajuste nunca declara «sin base»**: admite solo `inherit` y `own`. Lo dice
ya FR-052a, y los fundadores lo confirmaron sin decisión nueva (34.16).

#### 2.6 Invariantes en la base de datos, no solo en las funciones

Como ADR-013 §2.4:

- `check`: importes ≥ 0, **en pesos enteros** (`amount_minor`, `base_minor` y la
  cifra de lo común, múltiplos de 100, como los importes de P0) y dentro de los
  límites de la captura (FR-016); `month`
  es el primer día de un mes; `goal_id` sí y solo sí `destination = goal`;
  `label` sí y solo sí `other`; `base_minor` y `base_written_on` sí y solo sí
  `base_mode = own`; `inherit` solo en un `adjustment` de Yo; `none` en toda
  revisión de Nosotros y en `adjustment_cleared`, que tampoco tiene
  asignaciones ni marcas.
- `check` de **operación y mes** (§3.3, §3.5), estáticos, que una fila
  restaurada cumple igual: la `standing` y la `adjustment_cleared` de «Desde este
  mes» tienen `month = written_month`; una `adjustment`, `month` entre
  `written_month` y `written_month + 12` (igual a `written_month` en «Solo este
  mes»); la `adjustment_cleared` de «Quitar ajuste», `month` posterior a
  `written_month`; `part = 2` solo en «Desde este mes».
- **Únicos** de destinos y de marcas, como §2.1.
- Trigger de **contexto**: base y cifra de lo común solo en revisiones de Yo;
  `distribution_shared_figures.user_id` es la dueña de la revisión y `group_id`
  una pareja de la que es miembro activo al escribir, o nulo, y entonces
  `amount_minor` también es nulo (34.19); las metas, como §2.4.
- Trigger de **solo inserción** en las cuatro tablas hijas y de **actualización
  restringida** en la raíz, con la excepción del **dueño de la tabla**, que solo
  ocurre en el borrado administrativo de cuenta (como ADR-016 §12). La carga de
  restauración solo inserta, así que estos triggers no la tocan; sus dos
  excepciones (el reloj y la pareja activa al escribir) son las de §7.4. Así
  ningún procedimiento necesita suspender un trigger nuevo (`[V]` 6).
- **Una fila de `distribution_shared_figures` por revisión de Yo**, de cualquier
  `kind`, y ninguna en revisiones de Nosotros: lo comprueba
  `check-invariants.sql` (§7.4).

### 3. Vigencia

#### 3.1 Toda escritura es una revisión nueva

La vigente y los ajustes **no se editan**. Cada escritura es una **operación**
que inserta una o dos revisiones y sube la `version` de la raíz **una sola vez**
(revisión de GPT, F172-3):

- todas las revisiones de una operación llevan el mismo `seq`, que es la versión
  nueva (la anterior es `seq − 1`), y un `part` que las ordena dentro de ella;
- solo «Desde este mes» con un ajuste que rige el mes en curso tiene dos: la
  `adjustment_cleared` (`part` 1) y la `standing` (`part` 2), del mismo mes;
- por raíz, los `seq` van de 1 a la `version` sin huecos, y los `part` de cada
  `seq` empiezan en 1, sin huecos.

La revisión es a la vez el registro de lo que regía y el historial (§6.5), que
**agrupa por operación**. Una corrección es una operación nueva (FR-061). La
auditoría, la idempotencia, `changes_figure` y la restauración trabajan por
operación (§2.3, §6.3, §6.5, §7.4).

#### 3.2 Qué rige un mes

Para un contexto y un mes `m`, la regla, que es una **función pura de las
revisiones** y no depende del reloj:

1. Si la última revisión (mayor `(seq, part)`) con `month = m` y `kind` en
   `adjustment` o `adjustment_cleared` es un `adjustment`, **rige ese ajuste**
   (FR-052).
2. Si no, rige la **última vigente**: la revisión `standing` de mayor `(seq, part)` con
   `month ≤ m` (FR-051).
3. Si no hay ninguna, el mes **no tiene distribución** (FR-001, FR-003).

**Base del mes:** la del ajuste si es `own`; la de la vigente que rige `m` si el
ajuste es `inherit` o si rige la vigente (FR-052a). **La cifra de lo común** se
resuelve igual sobre `distribution_shared_figures`, con su propia copia de
`kind`, `month`, `seq` y `part`, sin leer la revisión de Yo (§2.3).

Como las vigentes solo se escriben con `month` igual al mes en curso (§3.3), el
mes de las `standing` no baja nunca, y la de mayor `seq` con `month ≤ m` es
también la de mayor `month`.

**Ejemplo ficticio.** Ana crea su vigente en marzo con base $1.000.000 (`seq` 1),
ajusta julio con base propia $1.500.000 (`seq` 2) y en mayo cambia la vigente a
base $1.200.000, «Desde este mes» (`seq` 3):

| Mes | Rige | Base |
| --- | --- | --- |
| Marzo, abril | Vigente `seq` 1 | $1.000.000, con su fecha de marzo |
| Mayo, junio | Vigente `seq` 3 | $1.200.000, con su fecha de mayo |
| Julio | Ajuste `seq` 2 (FR-053: se conserva) | $1.500.000, su base propia |
| Agosto en adelante | Vigente `seq` 3 | $1.200.000 |

Si el ajuste de julio fuera `inherit`, julio tendría $1.200.000 con la fecha de
mayo: sigue los cambios de la vigente (FR-052a).

#### 3.3 «Solo este mes» y «Desde este mes» (34.14; FR-053a)

| Lo que elige la persona | Lo que escribe la función, en una transacción |
| --- | --- |
| Crear la distribución | Siempre una `standing` con `month` = mes en curso (34.17). Un ajuste sin vigente se rechaza: los meses futuros se ajustan después de crearla |
| «Desde este mes» | Una `standing` con `month` = mes en curso. **Si el mes en curso tiene un ajuste que rige**, además una `adjustment_cleared` de ese mes, para que la vigente nueva lo reemplace en él. Los ajustes de los meses siguientes no se tocan (FR-053) |
| «Solo este mes» | Una `adjustment` con `month` = mes en curso, con la distribución completa (FR-052) |
| Editar un mes futuro | Siempre una `adjustment` de ese mes (FR-053a) |
| «Quitar ajuste» de un mes futuro (34.15) | Una `adjustment_cleared` de ese mes, si tiene un ajuste que rige; ese mes vuelve a la vigente por la regla 2 de §3.2. Sin ajuste que quitar, falla con un error propio |
| Revisar la base sin cambiar su importe (34.22) | Una revisión **del mismo alcance** que la base que rige el mes, con la marca de revisión (§3.6): una `standing` si rige la de la vigente, sin `adjustment_cleared`; una `adjustment` del mismo mes si rige la base propia de un ajuste. No toca ningún otro alcance |

Cada fila de la tabla es un `op` distinto, que se guarda en sus revisiones (de
trabajo: `create`, `from_this_month`, `only_this_month`, `future_adjustment`,
`clear_adjustment` y `review_base`).

**La elección la recibe la función; el mes en curso lo fija la función** como el
mes de referencia de la operación (§3.5), nunca el cliente. La carga lleva
además **el mes que la persona vio como en curso**; si no coincide con el de
referencia, la función falla con un error propio, sin escribir, y la interfaz
vuelve a leer. Cuando el mes de un ajuste pasa a ser el mes en curso, el ajuste
sigue rigiendo por la regla 1 de §3.2, sin escribir nada (FR-052).

#### 3.4 Horizonte

- Un ajuste se admite para `month` entre el mes en curso y **el último mes del
  horizonte**, que es **el mes en curso + 12**: los 12 meses siguientes al en
  curso (34.5, 34.23; FR-050). Fuera de ahí, la función falla con un error propio
  que dice hasta dónde llega (US6.5).
- **El 12 vive en un solo sitio** del SQL (una función interna constante) y en
  una constante del dominio; calibrarlo es una migración más un cambio de esa
  constante, con una prueba que las compara. Una vigente no tiene horizonte: se
  repite hasta que se cambia (FR-051); el horizonte limita lo que se ve y se
  ajusta.

#### 3.5 Meses pasados

- **Ninguna escritura tiene `month` anterior al mes en curso** (FR-005, FR-054).
- **El mes de referencia de la operación** (revisión de GPT, F172-4). La función
  lo calcula **una sola vez, después de tomar los bloqueos** (§6.4), a partir
  de `clock_timestamp()` en ese momento, que es el **instante de referencia**.
  Guarda los dos en cada revisión: el mes como `written_month` y el instante
  como `recorded_at`. Como se toma con la raíz ya bloqueada, cada operación
  de una misma raíz tiene un `recorded_at` posterior al `commit` de la anterior
  (§4.7, historial). **Todo lo que depende del mes se valida
  contra él, en ese mismo punto:**
  - que sea el mes que vio la persona (§3.3);
  - el modo: la vigente, la `adjustment_cleared` de «Desde este mes» y «Solo
    este mes» son de `written_month`; un mes futuro y «Quitar ajuste», de un mes
    posterior;
  - el horizonte, hasta `written_month + 12` (§3.4);
  - qué ajuste rige el mes que se reemplaza o se quita, y el alcance de la
    revisión de la base (§3.6).

  Una escritura que espera un bloqueo y lo obtiene ya en el mes siguiente se
  valida contra el mes nuevo y falla por el mes visto: no escribe en el mes que
  acaba de cerrarse. Del mismo modo, una «Quitar ajuste» de diciembre preparada
  el 30 de noviembre no llega a escribirse si, al validarse, diciembre ya es el
  mes en curso.
- **El cruce de medianoche dentro de la operación.** Entre ese cálculo y el final
  de la transacción pasan milisegundos, y la medianoche puede caer ahí. Dos
  defensas, que cubren igual las tres escrituras y la operación de dos
  revisiones:
  - los **`check` estáticos** de §2.6 atan el `month` de cada revisión a su
    `written_month` según su `op`;
  - un **constraint trigger diferido** sobre las revisiones exige, al final de
    la transacción, que `written_month` no sea anterior al mes de Bogotá de
    `clock_timestamp()`. Corre en el `set constraints all immediate` con que la
    función cierra la idempotencia, que es lo último que hace. Si la medianoche
    cayó a mitad de la operación, la transacción entera se deshace, con el
    mismo error de mes cambiado: falla cerrado, sin dejar ninguna revisión.

  El instante de la operación es esa comprobación final; después solo queda el
  `commit`.
- **Defensa en la base:** un trigger rechaza una revisión cuyo `month` sea
  anterior al mes de **`clock_timestamp()`** en `America/Bogota` al insertarla,
  no al de `created_at`: `now()` es la hora de inicio de la transacción, y una
  transacción que empezó antes de medianoche y esperó un bloqueo pasaría el
  trigger con un mes ya cerrado. Si la medianoche cae entre el cálculo de la
  función y la inserción, el trigger rechaza y la transacción entera se deshace:
  falla cerrado. Este trigger y el diferido solo se exceptúan en la carga de
  restauración, como dueño de la tabla y con su indicador (§7.4). El mes de
  Bogotá lo calcula una sola función inmutable,
  `month_bogota(timestamptz)` (de trabajo), que usan la función de escritura, el
  trigger y `check-invariants.sql`, probada con instantes fijos (§8, `[V]` 7).
- Con eso, **lo asignado de un mes pasado no puede cambiar**: la regla de §3.2
  para un mes `m` pasado solo mira revisiones con `month ≤ m`, y ninguna
  escritura nueva las tiene. No hace falta copiar ni congelar nada al cerrar el
  mes, ni ningún proceso programado.
- **Lo ejecutado de un mes pasado** se recalcula al leer (§4), con las
  correcciones y los movimientos con fecha en ese mes (FR-054).

#### 3.6 La base, su fecha y la desactualización (34.2, 34.8)

- `base_written_on` es la **fecha en que se escribió el importe** de la base, en
  `America/Bogota`. Si una vigente nueva conserva el mismo importe, la función
  **conserva la fecha anterior**: cambiar las asignaciones no renueva la base.
  Lo mismo rige en un ajuste con base propia.
- **Revisar la base sin cambiar su importe renueva su fecha** (34.22; FR-013).
  La carga lleva una **marca explícita de revisión**, que entra en la huella de
  idempotencia (§6.3). Con la marca, la función escribe con la fecha de hoy
  aunque el importe no cambie, y escribe **en el mismo alcance** que la base que
  rige el mes, sin tocar los demás (§3.3):
  - si rige la base de la vigente (directa o heredada por un ajuste `inherit`),
    una `standing` del mes en curso con el mismo contenido, **sin** la
    `adjustment_cleared` que escribiría «Desde este mes»: el ajuste del mes en
    curso, si lo hay, sigue rigiendo, y los ajustes `inherit` heredan la fecha
    nueva (FR-052a);
  - si rige la base propia de un ajuste, una `adjustment` de ese mes con el mismo
    contenido y la fecha de hoy.

  Sin la marca, la escritura es un cambio normal y conserva la fecha si el
  importe no cambia. La revisión se audita como cualquier escritura (§6.5).
- **La desactualización se calcula al leer, en el dominio**, con el día de hoy
  inyectado: desactualizada si han pasado más de 90 días desde la
  `base_written_on` de la base que rige el mes (la propia del ajuste o la heredada,
  FR-013 y FR-052a). El 90 es una constante del dominio, calibrable (28.16).
- **Nada cambia la base solo:** ninguna lectura de ingresos reales ni de
  recurrencias la toca ni se compara con ella (FR-011, FR-014, FR-015; 29.4).

#### 3.7 El reloj

- Lo que depende del día es poco y está acotado: **qué mes es el en curso** al
  escribir (§3.3 a §3.5), la fecha de la base (§3.6) y la desactualización. La
  resolución de §3.2 y lo ejecutado de §4 **no dependen del reloj**: reciben el
  mes.
- Las escrituras se parten en un **núcleo interno** `…_at(p_today, …)` en
  `juntia_private`, sin `execute` para `authenticated` ni `anon`, y el envoltorio
  expuesto, que lo llama con `p_today` nulo. **Ningún cliente puede elegir la
  fecha.**
- **Fechas y zonas.** Todo día y todo mes de la distribución es de
  `America/Bogota`: el mes en curso, `written_month`, `month`,
  `base_written_on`, `written_on` y el día de la desactualización. Los instantes
  (`created_at`) se guardan como `timestamptz` y se pasan a Bogotá con
  `month_bogota` y `today_bogota()`, nunca con la fecha UTC. Entre las 19:00 y la
  medianoche de Bogotá, UTC ya es el día siguiente: las pruebas lo cubren (§8).
- **El núcleo lee el día después de tomar los bloqueos** (§6.4): con `p_today`
  nulo, `juntia_private.today_bogota()`, que usa `clock_timestamp()`; nunca un
  valor calculado antes de esperar. Con `p_today` dado, el núcleo **rechaza una
  fecha anterior al día real** de Bogotá: una prueba puede adelantar el reloj,
  nunca atrasarlo. Así el núcleo y el trigger de §3.5 no se contradicen nunca:
  toda revisión que el núcleo acepta tiene `month` ≥ el mes real.
- **La prueba del ciclo mensual (FR-114)** llama al núcleo, como dueño, en la
  integración, con fechas que **empiezan en el mes real y avanzan**: los meses
  «pasados» de la prueba son los que la fecha simulada ya dejó atrás, y su
  inmutabilidad se comprueba con la regla de §3.2 y con el rechazo del núcleo,
  sin escribir nunca una revisión con `month` anterior al mes real. Cómo se
  invoca el núcleo sin abrir el parámetro a `authenticated` lo fija el Plan
  (`[V]` 7).

### 4. Lo ejecutado

#### 4.1 Principio

Lo ejecutado se **calcula al leer**, para un contexto y un mes, sobre el **estado
efectivo**: gastos `active`, asientos no anulados y usos aplicados (§5.4;
ADR-007; ADR-010). Nunca se guarda (spec, «Assumptions»). Lee los mismos hechos
que `metric_months` y los reparte por destino.

Lo que decide el destino de un hecho es solo esto:

- su tipo y su contexto;
- si es un gasto con **vínculo ordinario vigente** a una instancia del mismo
  contexto (ADR-016 §7.5);
- y, de la distribución que rige el mes **en ese mismo contexto**: si hay cifra
  de lo común declarada (solo Yo; «tener el destino», FR-032a, también con $0) y
  qué metas están marcadas como provisión.

**Nunca** decide un importe previsto, un aporte programado, una instancia por
confirmar ni nada del otro contexto.

#### 4.2 Reglas en Yo (persona `u`, mes `m`)

Sea `S` = la distribución de Yo que rige `m` tiene la cifra de lo común
declarada.

| Hecho del mes | Importe ejecutado | Destino |
| --- | --- | --- |
| Gasto privado propio | Importe − uso de **sus propios** fondos en ese gasto | `commitments` si tiene vínculo ordinario a una instancia privada propia; si no, `day_to_day` |
| Gasto compartido de su pareja en el que `u` tiene parte **o** uso propio | Parte de `u` (`personal_consumption`) − uso de los fondos de `u` en ese gasto (`goal_usage_allocations` de `u`), **sin truncar** (34.13) | Con `S`: «Lo de Nosotros», también si está vinculado (FR-047). Sin `S`: `commitments` si tiene vínculo ordinario a una instancia **compartida** de esa pareja; si no, `day_to_day` (34.10; FR-043, FR-047) |
| Aporte o retiro propio, a una meta privada propia | + aporte, − retiro | Provisiones si la meta está marcada en la distribución que rige `m`; si no, metas (FR-032a) |
| Aporte o retiro propio, a una meta compartida | + aporte, − retiro | Con `S`: «Lo de Nosotros»; sin `S`: metas. **Nunca** provisiones (FR-032a, FR-047a) |
| Ingreso, liquidación | — | Ninguno (FR-049) |

- **La fila de un gasto compartido existe aunque la parte de `u` sea 0** si hay
  uso de sus fondos en él: su ejecutado es negativo (precisión 1 de GPT). La
  lectura recorre la unión de los gastos con parte de `u` y los gastos con uso de
  `u`; `metric_months` ya los cuenta así, los primeros en `gasto_consumo` y los
  segundos en `gasto_financiado_con_meta`.
- **El uso de fondos ajenos pendiente no se descuenta**; el de fondos propios ya
  aplicado en el mismo gasto, sí (§15.5; precisión 5 de GPT). Al aprobarse,
  rechazarse o retirarse el uso, o al anularse el gasto, el mes se recalcula solo,
  porque se lee del estado efectivo (FR-042).
- **«Pagado con meta»** es una línea aparte: la suma del uso de los fondos de `u`
  en los gastos del mes. Es informativa y no se suma a ningún destino (FR-042,
  FR-071).

#### 4.3 Reglas en Nosotros (pareja `g`, mes `m`)

| Hecho del mes | Importe ejecutado | Destino |
| --- | --- | --- |
| Gasto compartido de `g` | Importe (`group_total`) − todo el uso de metas compartidas en él (34.13) | `commitments` si tiene vínculo ordinario a una instancia compartida de `g`; si no, `day_to_day` |
| Aporte o retiro de cualquiera de los dos a una meta compartida de `g` | + aporte, − retiro | Provisiones si la meta está marcada en la distribución de Nosotros que rige `m`; si no, metas |
| Ingreso, liquidación, cualquier hecho privado | — | Ninguno |

Nosotros no tiene «Lo de Nosotros» ni lee nada de Yo para clasificar. «Pagado
con meta» es la suma del uso de metas compartidas en los gastos del mes.

#### 4.4 Equivalencia exacta con DEC-G04 (FR-071; 34.13)

Por construcción, en cada contexto y mes:

`Σ ejecutado de los destinos = gasto_consumo + aporte_a_metas − retiro_de_metas − gasto_financiado_con_meta = total_destinado_neto` de `metric_months`.

Cada término de la fórmula entra en exactamente una fila de §4.2 o §4.3, con su
signo. Es un **invariante que se probará** sobre todo el dataset (§8; `[V]` 2), no un cálculo que se
muestre: la distribución no enseña un «total ejecutado» como cifra héroe ni
rotulado «gastado» (DEC-G04; FR-071).

**Ejemplo ficticio** (mes de Ana, con «Lo de Nosotros» declarado):

| Hecho | Destino en el Yo de Ana | Ejecutado |
| --- | --- | ---: |
| Gasto privado de $200.000, sin vínculo | Día a día | 200.000 |
| Gasto compartido de $1.000.000, 50/50, pagado entero con una meta compartida con fondos 80/20 | Lo de Nosotros | 500.000 − 800.000 = −300.000 |
| Aporte de $100.000 a una meta privada sin marca | Metas | 100.000 |
| **Suma** | | **0** |

DEC-G04 en `me`: `gasto_consumo` 700.000 + `aporte_a_metas` 100.000 −
`retiro_de_metas` 0 − `gasto_financiado_con_meta` 800.000 = **0**. En el Yo de
Bruno, el mismo gasto da 500.000 − 200.000 = +300.000; en Nosotros, 1.000.000 −
1.000.000 = 0. «Pagado con meta» de Ana: $800.000, informativo.

**Participación cero** (precisión 1 de GPT): un gasto compartido de $400.000
asignado entero a Bruno y pagado con $400.000 de fondos de Ana en una meta
compartida da −400.000 en el Yo de Ana, +400.000 en el de Bruno y 0 en Nosotros.

#### 4.5 Compromisos: el vínculo ordinario, nunca la trazabilidad (FR-043)

- Clasifica en `commitments` solo un gasto **activo** con un vínculo ordinario
  **vigente** (`superseded_at` nulo) a una instancia **del mismo contexto que el
  gasto**, con un filtro explícito en la consulta (la regla privada de la misma
  dueña para un gasto privado; la compartida de la misma pareja para uno
  compartido), no solo con la RLS (como ADR-016 §7.6).
- **La trazabilidad privada de Mover a Pareja y de su Deshacer nunca clasifica**
  (ADR-016 §8). Consecuencias, que las pruebas de §8 tendrán que demostrar:
  - T1 (privado, vinculado) pasa a T2 (compartido): T1 está anulado y no cuenta;
    T2 se clasifica como el gasto manual equivalente, sin vínculo ordinario
    compartido. En Nosotros va al día a día; en el Yo de cada uno, por §4.2;
  - si se deshace y aparece T3 (privado restaurado), **T3 no tiene vínculo
    ordinario**: va al día a día de su dueña, aunque Recurrentes muestre la
    instancia como confirmada por la cadena. Es la lectura literal de FR-043, y
    evita que lo ejecutado dependa de la cadena.
- **Los aportes nunca se clasifican por vínculo.** Un aporte confirmado desde un
  aporte programado tiene vínculo ordinario (ADR-018 §2), pero las reglas de
  aportes de §4.2 y §4.3 no leen `recurring_occurrence_links`: el aporte cae
  donde caería el manual (FR-043a; ADR-018 §5).
- **Lo previsto no aparece** como ejecutado ni como comprometido (FR-044; 34.4):
  la lectura no toca instancias pendientes ni importes previstos (ADR-017 §3).

#### 4.6 Correcciones (ADR-007, ADR-010; FR-048)

Todas salen del estado efectivo, sin código propio: una anulación saca el gasto;
una edición lo recalcula, también si cambia su fecha de mes; la anulación de un
aporte (22.13) baja el neto; «Quitar el uso de la meta» (22.17) devuelve el gasto
a su importe sin uso; un reembolso completo como anulación lo saca; **un
reembolso anotado como ingreso no baja nada**, porque los ingresos no se ejecutan
(FR-049). Una liquidación nunca cuenta.

#### 4.7 Dónde vive cada lectura

| Lectura | Dónde | Por qué |
| --- | --- | --- |
| Lo que rige un mes: revisión efectiva, base con su fecha y origen (`own` o heredada), asignaciones, marcas y la cifra propia de lo común | Componente `security invoker`, `stable`, de cuerpo SQL estándar, con el contexto y el mes como parámetros (ADR-016 §11) | Una sola sentencia; el parámetro del mes deja al planificador acotar la consulta |
| Las cifras de lo común de los dos, resueltas por mes, y sus cambios, para Nosotros | La **función de proyección** de §2.3: `security definer` en `juntia_private`, de dueño el rol dedicado `juntia_figures_reader`, `stable`, sin envoltorio propio: la llaman la pantalla y el historial de Nosotros. Solo lee `distribution_shared_figures` y la pertenencia a parejas | La pareja no puede leer las filas (§2.3). La frontera tiene una sola puerta y devuelve solo la proyección (§5) |
| Lo ejecutado por destino y por meta, y «Pagado con meta» | Componente `security invoker`, `stable`, con el contexto, el mes y las marcas de la revisión efectiva, **una sola sentencia** | Una instantánea coherente. Es la fuente única de lo que se muestra, como `metric_months` lo es de DEC-G04 |
| **Pantalla** de un contexto y un mes | **Lectura expuesta**: función `security invoker`, `stable`, que compone los tres componentes de arriba en una sola llamada | Una sola instantánea para toda la pantalla (abajo) |
| **Historial** (§6.5) | **Lectura expuesta**: función `security invoker`, `stable`, paginada por cursor estable, una entrada por operación (abajo) | Se lee de las revisiones, no de `audit_events` |
| La regla de §3.2, «Sin asignar» (Yo y Nosotros, también el parcial), la desactualización, el horizonte y el tono del signo | **Dominio**, `src/domain/distribution/`, funciones puras | Son decisiones de presentación sobre datos ya autorizados |
| Las reglas de §4.2 y §4.3 | **Dominio**, como oráculo puro de clasificación, y **SQL**, en la lectura de lo ejecutado | El patrón de ADR-013 §6.2: la regla en el dominio, verificada en SQL. Una prueba de equivalencia corre el dataset por los dos (§8) |

**Una pantalla, una instantánea** (revisión de GPT, F172-5). Si la interfaz
pidiera los componentes uno tras otro, una escritura confirmada entre dos
llamadas mezclaría las asignaciones de una revisión con lo ejecutado o las marcas
de otra. Por eso:

- **La pantalla se lee con una sola llamada.** La lectura de pantalla compone lo
  que rige el mes, lo ejecutado clasificado con las marcas de **esa misma**
  revisión efectiva y, en Nosotros, la proyección de las cifras. Una función
  `stable` no toma una instantánea nueva por sentencia: ve la de la consulta que
  la llama, también en las funciones que llama, incluida la proyección `security
  definer`. Devuelve además la `version` de la raíz y la revisión efectiva que
  usó, que la interfaz manda como versión vista al guardar (§6.2).
- **La barrera de la proyección no cambia:** la pantalla de Nosotros llama a la
  función de proyección (§2.3), que sigue siendo la única puerta a
  `distribution_shared_figures`; ni la pantalla ni el historial leen esa tabla.
- **El historial** se pide aparte, por páginas, con una **frontera de
  paginación estable** (revisión de GPT, F172-5a). No usa la `version` de la
  raíz para detectar cambios: en Nosotros, un cambio de cifra entra en el
  historial sin subirla (34.20, §5.1).
  - **Fuentes.** Las entradas del historial de Nosotros vienen de tres fuentes,
    cada una serializada por su propio bloqueo: las operaciones de la raíz de
    Nosotros, y los cambios de cifra de cada integrante (operaciones de su raíz
    de Yo con `changes_figure`). El historial es de solo inserción: ninguna
    entrada se edita ni se borra fuera del borrado de cuenta.
  - **Clave.** Cada entrada se ordena por su `recorded_at` (§3.5), que es la
    fecha y hora que ya muestra, y desempata la fuente, con un orden fijo. Dentro
    de una fuente la clave crece en el mismo orden en que se confirman las
    operaciones, porque cada una toma su instante con la raíz bloqueada, después
    del `commit` de la anterior. Entre fuentes no hay ese orden (no comparten
    ningún bloqueo, a propósito), y por eso la frontera es por fuente.
  - **Cursor.** El cursor que recibe la interfaz es opaco y lleva **una clave por
    fuente**: la de su entrada más vieja ya devuelta o, si una fuente no aportó
    nada a la página, la de la entrada más vieja de la página. La página
    siguiente pide, de cada fuente, solo las entradas **estrictamente
    anteriores** a su clave, y mezcla. Una entrada que se confirma tarde es
    posterior a todas las de su fuente ya existentes: o cae en una página
    siguiente, en su sitio, o es más nueva que lo que ya se vio de su fuente. No
    se repite ni se salta nada de lo que había, y no hace falta empezar otra
    vez.
  - **Lo nuevo desde que se abrió.** La primera página devuelve también la clave
    más nueva **de cada fuente**. Para saber si hay entradas nuevas, la interfaz
    vuelve a pedir la primera página y compara esas claves: una entrada tardía
    siempre supera la más nueva de su fuente. El marcador sale solo del
    historial visible, sin la versión de escritura, sin subirla y sin
    bloqueos.
  - **Nada privado:** las claves solo salen de entradas visibles (una operación
    de Yo sin `changes_figure` no es entrada ni mueve ninguna clave), y no
    contienen `seq`, `part`, `op`, identificadores de revisiones ni la
    `version` de Yo. Una edición solo privada de Yo no cambia nada entre
    páginas.
  - El historial de Yo usa el mismo mecanismo, con una sola fuente, solo para su
    dueña.

  El historial nunca se combina con las cifras de la pantalla.
- **A `authenticated` solo se exponen dos lecturas, la pantalla y el
  historial.** Los componentes y la proyección son funciones de `juntia_private`
  que ellas llaman (§6.6).

- **Filtros explícitos** de contexto en todas las lecturas; la RLS es la defensa
  adicional, no el filtro (ADR-015, F94-3; ADR-017 §6).
- **Rendimiento:** lo ejecutado cruza gastos, partes, el ledger y los vínculos.
  Con la lección de T093 (29.20), el Plan mide la función con un dataset grande
  y ficticio antes de cerrar y la ajusta sin cambiar su contrato (`[V]` 8).
- **Meses futuros** (FR-056): la capa de servidor no pide lo ejecutado de un mes
  posterior al en curso; un mes futuro muestra solo lo asignado.
- **Sin «Sin asignar» fabricado** (precisión 4 de GPT): si nadie declaró lo común
  en el mes, el dominio devuelve un estado «sin cifras declaradas», no un parcial
  ni una base de $0 en Nosotros (FR-023, FR-025).

### 5. Privacidad (34.1; FR-020 a FR-027, FR-080 a FR-083; absorbe ADR-g para esta capa)

#### 5.1 El principio

**Nada de Nosotros depende de la base privada ni de ninguna otra parte de Yo,
salvo la cifra de lo común.** La cifra es **declarada**: no se valida contra la
base, no se deriva de ella y no la limita (FR-020; US3.4). Se cumple por la forma
del modelo, no por un filtro:

- la base y las asignaciones de Yo viven en filas que la pareja no puede leer
  (RLS de dueña) y que ninguna lectura ni escritura de Nosotros consulta;
- la cifra vive en `distribution_shared_figures` (§2.3), y la pareja solo la ve
  proyectada (§5.4);
- **guardar la base o la distribución de Yo no sube la `version` de Nosotros, ni
  cambia su fecha de actualización, ni causa conflictos o avisos allí** (FR-022):
  son raíces distintas (§2.2). **Un cambio de la cifra tampoco sube la `version`
  de Nosotros** ni causa conflictos allí (34.20): entra en su historial
  (`changes_figure`; FR-061, FR-083) y «Sin asignar» se recalcula al leer. Es
  arquitectura, no una opción: subir la versión obligaría a bloquear la raíz de
  Nosotros desde una escritura de Yo, y eso rompe §2.2, §6.4 y FR-022 («Decisiones
  de los fundadores», pregunta 6).

#### 5.2 Lo que revela, por diseño, con n = 2

Con dos personas, cada cosa que se ve en Nosotros es de una de las dos. Esto se
sabe **a propósito** y no es una fuga:

1. **La cifra de cada uno, por mes**, dentro del horizonte y en los meses pasados,
   y su variación de un mes a otro. Que la cifra de julio difiera de la de junio
   deja ver que hubo un ajuste o un cambio: es la misma información que la cifra.
2. **Que alguien declaró, o no, para un mes** (FR-080). Declarar implica que esa
   persona tiene una distribución en Yo. **No declarar no revela nada más:** es
   indistinguible no tener Yo, tener Yo sin «Lo de Nosotros» o no tener pareja
   cuando se escribió. Una fila con `amount_minor` nulo y la falta de fila se
   proyectan igual.
3. **Quién cambió la cifra y cuándo**, solo cuando la cambió (`changes_figure`;
   FR-061, FR-083). Revela que esa persona tocó su Yo ese día, y nada más; los
   cambios de Yo que no cambian la cifra no dejan rastro en Nosotros.
4. **Si cada uno declaró más o menos de lo que Nosotros asignó**, por el «Sin
   asignar» con su desglose por persona (FR-025).

**No revela:** la base, su fecha, su desactualización, los destinos, las
asignaciones, las marcas, lo sin asignar ni lo ejecutado de Yo, cuántas
revisiones hay en Yo, ni si la cifra salió de una vigente o de un ajuste más allá
de lo que muestran los valores por mes.

#### 5.3 El Yo del otro integrante

- El Yo de Bruno se calcula solo con lo que Bruno ya ve: sus gastos, su parte y
  su uso en los compartidos, sus aportes, sus metas y su distribución. **No lee
  nada de Ana**, ni su cifra de lo común: «tener el destino» (§4.2) es de la
  distribución de Bruno.
- Lo ejecutado de Yo **nunca se muestra fuera de Yo** (FR-047b): ninguna
  lectura, exportación ni error de la otra persona lo devuelve.
- **Ningún aviso de Bruno** (desactualización, conflicto, error) depende del Yo
  de Ana.

#### 5.4 Historial, versiones, exportación, errores, recuentos y tiempos (FR-083)

- **Historial y versiones de Nosotros:** las revisiones de Nosotros, con autor,
  fecha y versión, más los cambios de cifra de lo común de los dos: una entrada
  por operación con `changes_figure`, con autor, fecha y los tramos de meses con
  su valor antes y después (§2.3). **Nada más de Yo.** La `version`, el `seq`, el
  `part` y el `op` de Yo no se proyectan nunca en Nosotros.
- **Historial de Yo:** solo para su dueña.
- **Exportación** (§7.2): la de una persona incluye su Yo completo y Nosotros; de
  la otra persona, **solo** lo que ve en Nosotros (sus cifras resueltas y sus
  cambios de cifra), nunca sus filas de Yo.
- **Errores:** las escrituras de Nosotros no validan nada contra Yo, así que
  ningún error, conflicto ni validación de Nosotros puede depender de Yo. Una
  distribución que quien llama no ve responde igual que una inexistente (ADR-016
  §11, punto 4).
- **Recuentos:** ninguna lectura de Nosotros cuenta filas de Yo; los recuentos
  siguen el filtro de las sumas (ADR-017 §6).
- **Tiempos:** las lecturas de Nosotros no leen las revisiones, asignaciones ni
  marcas de Yo, y una escritura de Yo no toma ningún bloqueo que tome Nosotros,
  **tampoco los implícitos de las claves foráneas** (§6.4), así que no la hace
  esperar. **Queda una dependencia pequeña:** la
  proyección lee `distribution_shared_figures`, que tiene una fila por revisión
  de Yo (§2.3), así que su coste crece, poco, con el número de revisiones de Yo de
  cada uno, que §5.2 dice que no se revela. Se acota con índices sobre
  `(user_id, kind, month, seq, part)` y un índice parcial sobre `changes_figure`, para
  que la proyección lea solo las filas que rigen cada mes y las de cambio, no
  todas; y se mide en `[V]` 8: la diferencia de tiempo entre una persona con pocas
  revisiones y una con muchas tiene que quedar dentro del ruido de la medición. Si
  no queda, se detiene y se plantea antes de cerrar el Plan. **Alcance de esa
  medición (decisión 34.25 del maestro):** en caliente; la medición en frío
  (conexión nueva por medida) queda diferida y no ejecutada, como riesgo residual
  aceptado por los fundadores, y se recupera antes de abrir Juntia a terceros o
  de ampliar materialmente el modelo de amenazas (research R10).
  **Nota arquitectónica (falla 1 de T018 y veredicto de GPT sobre `bdbf092`, 10 de
  diciembre de 2026).** La primera corrida de la estructura de `[V] 8` falló por
  tres caminos que no dependían de índices ausentes sino de cómo se leían: la
  proyección sacaba las personas de recorrer entera la tabla de la cifra; las
  lecturas de Nosotros elegían la raíz con un `or` entre contextos y leían las
  asignaciones de una revisión sin un índice completo por `revision_id`; y, en
  tablas pequeñas, el planificador prefería recorrerlas enteras y dejar que RLS
  descartara las filas de Yo después de leerlas. Se corrige sin relajar esta
  sección ni O175-1: (A1) la proyección resuelve solo a quien llama y a la persona
  que devuelve `juntia_private.active_partner_id()`, `security definer` de
  `juntia_membership` que da solo ese identificador, con `execute` solo para
  `juntia_figures_reader`; (B1) las lecturas se escriben por ramas `me`/`us` y las
  asignaciones por los dos índices parciales existentes, y las cinco lecturas
  (pantalla, historial, `distribution_effective`, `distribution_executed` y la
  proyección) llevan `set enable_seqscan = off` como atributo de función. El
  atributo no es la garantía: lo es T018, que acredita planes acotados por índice
  con la misma forma, filas por nodo, bucles y contadores para «pocas» y «muchas»,
  y la trampa aparte. Sin índices nuevos, sin cambios de umbral, tiempo ni
  `statement_timeout`, y sin decisión de producto (contracts/db-api.md, erratas A1
  y B1).
  **Nota arquitectónica 2 (revalidaciones 1 a 3 de T018; veredictos de GPT sobre
  `de3381e`, `1944479` y `caf3e5b`; 10 de diciembre de 2026).** Es una decisión
  **posterior** a las fallas observadas, no una reinterpretación: `falla-1`,
  `revalidacion-1`, `revalidacion-2` y `revalidacion-3` siguen siendo FAIL y se
  conservan en `evidence/f1/`. (C1) Las políticas de lectura de las cuatro tablas
  de la distribución se escriben por fila, sin depender del orden de un `or`: la
  raíz elige su contexto con un `case` y las hijas comprueban su padre con una
  sonda escalar; la del lector de la cifra es `user_id = (select current_uid()) or
  user_id = (select active_partner_id())`. Es una corrección arquitectónica
  equivalente: no relaja O175-1, O175-2 ni FR-022. (Opción 4) La proyección
  resuelve la pareja activa de quien llama una vez por llamada con
  `juntia_private.active_couple_id()`, definer de `juntia_membership` con `execute`
  solo para `juntia_figures_reader`, que deja de ejecutar `is_couple_member`. Las
  sondas de un mes se resuelven en una lateral con `offset 0`, para que su mes sea
  condición de índice y no filtro detrás de las políticas. (Opción 3, ratificada por los fundadores el 10 de diciembre de 2026 (Alejandro, en nombre de ambos: «Sí, ambos ratificamos»)) El
  criterio de igualdad de T018 admite **solo** la variación de filas examinadas,
  filas devueltas e `idx_tup_fetch` sobre `distribution_shared_figures` que
  explican las sondas acotadas de la proyección, cuyo número y límites fijan los
  meses pedidos, las personas autorizadas y los cambios de cifra; y la diferencia
  de planes anidados que explica el InitPlan perezoso de la política del lector,
  conciliada con ecuaciones exactas. Todo lo demás de esta sección y de O175-1 se
  exige igual (research R10; tasks T018).

  **Nota arquitectónica 3 (decisión 34.26 del maestro, aceptada por los
  fundadores el 10 de diciembre de 2026; primer intento de T019 sobre `6ae9440`).** Pasan a
  diagnóstico no bloqueante **solo** la igualdad exacta de la forma de los planes
  internos, la del número de planes anidados y las ecuaciones de conciliación de
  la opción 3 (D7.3). Se siguen capturando, comparando y guardando. Todo lo demás
  de esta sección, de O175-1 y de la nota 2 se exige igual, y sin depender de que
  los árboles de «pocas» y «muchas» coincidan. La revalidación 5 sigue PASS y el
  preflight de `6ae9440` sigue FAIL; nada se reinterpreta. Se recupera antes de
  abrir Juntia a terceros o de ampliar materialmente el modelo de amenazas.

  **Nota de enmienda (decisión 34.27 del maestro, ratificada por los fundadores el
  11 de diciembre de 2026).** La medición de canal temporal de esta sección
  (`[V]` 8, F-1; tasks T017 a T020 y la parte de F-1 de T022) **pasa al nivel C**, el gate de apertura al
  público (31.4). **No se declara superada:** la evidencia de
  `evidence/f1/` y el instrumento se conservan para retomarla. La 34.25 y la
  34.26 quedan absorbidas. Siguen bloqueando la privacidad directa que protege
  esta sección: las pgTAP de privacidad y de equivalencia (T014), RLS, roles y
  privilegios, y que Nosotros nunca devuelva cifras de Yo, y **`[V]` 5 dinámica
  (T021, §6.4)**, que es exactitud financiera y sigue bloqueando el PR A. Las notas
  arquitectónicas 1 a 3 y sus correcciones siguen vigentes.

#### 5.5 Indistinguibilidad de lo que viene de una programación privada

- **Aportes programados** (ADR-018 §5; FR-043a): un aporte confirmado desde una
  programación cae en el mismo destino, con el mismo importe, que el manual
  equivalente, en Yo y en Nosotros, porque la clasificación de aportes no lee
  vínculos (§4.5). Lo asignado a una meta compartida en Nosotros es una cifra
  declarada, nunca derivada de lo programado (FR-026; 34.6, P-8).
- **Mover a Pareja** (ADR-016 §8; FR-043): un gasto compartido que viene de una
  recurrencia privada se clasifica igual que el manual equivalente mientras no
  tenga vínculo ordinario compartido. Ninguna clasificación, importe, agregado,
  rótulo ni error revela la programación (007 F101-2).
- Las pruebas comparativas de §8 lo demuestran para Nosotros **y para el Yo del
  otro integrante** (precisión 2 de GPT).

### 6. Concurrencia e integridad

#### 6.1 Escrituras

Patrón de ADR-013: cada escritura es `security definer` en `juntia_private`, de
dueño `juntia_writer`, con un envoltorio `security invoker` en `public` y el
núcleo interno de §3.7.

| Función (de trabajo) | Hace |
| --- | --- |
| `save_distribution_standing` | Crea la distribución o cambia la vigente («Desde este mes»), con la `adjustment_cleared` del mes en curso si hace falta (§3.3). Con la marca de revisión, renueva la fecha de la base sin escribir la `adjustment_cleared` (§3.6) |
| `save_distribution_adjustment` | Crea o cambia el ajuste de un mes (el en curso con «Solo este mes», o uno futuro dentro del horizonte). Falla si la distribución no existe (34.17). Con la marca de revisión, renueva la fecha de la base propia del ajuste (§3.6) |
| `clear_distribution_adjustment` | «Quitar ajuste» (34.15): inserta la `adjustment_cleared` de un mes futuro dentro del horizonte que tiene un ajuste que rige |

- **El contexto** (`me` o `us`) va en la llamada. En `us`, quien llama es miembro
  activo de una pareja activa. En `me`, solo la dueña.
- **La carga es la distribución completa** del alcance que se escribe: base (Yo),
  asignaciones, marcas y, en Yo, la cifra de lo común. La función reemplaza, no
  fusiona: lo que no viene no rige (FR-052). Así una escritura nunca deja una
  revisión a medias.
- **«Lo de Nosotros» solo con pareja activa** (34.19): en Yo, una carga con la
  cifra de lo común falla con un error propio si quien escribe no tiene pareja
  activa; sin la cifra, la fila de §2.3 se escribe con importe nulo.
- La carga lleva también el mes en curso que vio la persona (§3.3) y, si aplica,
  la marca de revisión de la base (§3.6).
- **Cada llamada es una operación** (§3.1): una o dos revisiones, una sola
  versión nueva, un solo evento de auditoría y un solo resultado de idempotencia.

#### 6.2 Versión, sin sobrescritura silenciosa (§15.5; FR-060)

- Toda escritura lleva la `version` que vio la persona. La función bloquea la
  raíz y compara: si cambió, **falla con un error propio**, sin escribir nada, y
  devuelve la versión actual. La interfaz enseña lo cambiado leyendo el historial
  desde la versión vista y la persona decide antes de volver a guardar (US7.1).
  La versión anterior es siempre `seq − 1` y la final, `seq`, también cuando la
  operación inserta dos revisiones (§3.1).
- **Crear** es la misma comparación con la versión «ninguna», y la carrera se
  resuelve **sin que salga un `unique_violation`**:
  - en Nosotros, el bloqueo de la pareja (§6.4) ya ordena las dos creaciones: la
    segunda, al obtenerlo, encuentra la raíz y recibe el conflicto con la versión
    actual;
  - en Yo (dos dispositivos de la misma persona), la raíz se inserta con
    `insert … on conflict do nothing` sobre el índice único de `owner_user_id`;
    si no inserta, es el mismo conflicto. Un `unique_violation` que llegara por
    otra vía se traduce al mismo error.

  El conflicto aborta la transacción completa, **incluido el registro de
  `idempotency_records`** de esa llamada: no queda ningún registro pendiente, y
  reintentar con la misma clave vuelve a evaluar y recibe el mismo conflicto.
- Rige igual en Yo entre dos dispositivos de la misma persona (FR-060).
- En Nosotros cualquiera de los dos escribe, sin segunda aprobación (34.6, P-12).

#### 6.3 Idempotencia (FR-062; §5.4)

Primero la idempotencia, como ADR-013 §3: `idempotency_records` con la acción, la
clave y la huella de la carga normalizada, **que incluye la elección** («Solo este
mes», «Desde este mes», el mes futuro o «Quitar ajuste»), **el mes en curso que
vio la persona** (§3.3) y **la marca de revisión de la base** (§3.6). El
resultado guardado es el de **la operación**: la `version` final y los
identificadores de sus revisiones, en orden de `part`. Misma clave y misma huella
devuelve ese resultado sin escribir nada, nunca una revisión a medias, también si
después cambió la versión. Otra huella falla con su error propio.

#### 6.4 Bloqueos

| Escritura | Orden |
| --- | --- |
| Yo | Idempotencia → raíz de Yo → **mes en curso** (§3.7). La pareja activa se **lee**, sin bloquearla ni explícita ni implícitamente (abajo), para fijar el `group_id` de la cifra de lo común |
| Nosotros | Idempotencia → pareja (`lock_active_couple`, el patrón de P0) → raíz de Nosotros → **mes en curso** (§3.7) |

- **Una escritura de Yo no toma ningún bloqueo que tome Nosotros.** Si lo
  tomara, una escritura de Bruno en Nosotros esperaría mientras Ana guarda su Yo,
  y el tiempo de respuesta revelaría que Ana estaba escribiendo (§5.4, tiempos).
  En P0 la pertenencia a la pareja solo cambia al formarla (ADR-003): si Ana se une
  a una pareja mientras guarda su Yo, esa revisión puede quedar con `group_id`
  nulo y Nosotros dice que no indicó nada en los meses que rige, como en su Yo
  (§2.3), hasta su siguiente escritura. El ADR de la salida de la pareja revisa
  este punto.
- **El mes en curso se calcula al final del orden**, ya con los bloqueos
  tomados (§3.5, §3.7).

- **Bloqueos implícitos y diferidos** (revisión de GPT, F172-1). La independencia
  cuenta también los bloqueos que Postgres toma solo. `lock_active_couple()` hace
  `for update` sobre la fila de `groups`
  (`20261106000400_shared_money_functions.sql`), y una clave foránea hacia
  `groups` toma `for key share` sobre esa fila al insertar, que choca con
  `for update`. Si `distribution_shared_figures.group_id` apuntara a `groups`,
  cada guardado de Yo en pareja, también el que solo cambia la base privada,
  esperaría a una escritura de Nosotros o de dinero compartido de la otra
  persona, y al revés. Por eso:
  - **la integridad se mantiene con otra clave foránea**, no se quita:
    `(group_id, user_id)` de la cifra apunta a la clave primaria de
    `group_members`, lo que además exige que la dueña sea miembro de esa pareja.
    Su `for key share` cae sobre la fila de pertenencia de la propia dueña, no
    sobre `groups`. **P0 no cambia:** ni `lock_active_couple()` ni ninguna
    función existente;
  - en `main` (9 de diciembre de 2026), ninguna función de P0 toma `for update`
    sobre `group_members`, y su única actualización (al cancelar una invitación,
    `20261106000300_couple_functions.sql`) cambia `status`, que no es clave:
    toma `for no key update`, compatible con `for key share`. El Plan lo vuelve
    a comprobar con un inventario de los bloqueos de fila de todas las
    migraciones (`[V]` 5);
  - **ninguna otra clave de Yo apunta a algo que Nosotros bloquee**: la raíz y
    las revisiones de Yo apuntan a `auth.users` y a la raíz; las asignaciones y
    las marcas de Yo, a metas privadas de la dueña (§2.4), que solo bloquean sus
    propias funciones;
  - **nada diferido de la distribución toca la pareja**: los triggers de
    contexto leen la pertenencia sin `for share`, y el constraint trigger
    diferido de §3.5 solo lee el reloj. Los constraint triggers diferidos de P0
    sobre `groups` y `group_members` no se disparan, porque la distribución no
    escribe esas tablas;
  - **las claves de Nosotros sí apuntan a `groups` y a metas compartidas**, y eso
    queda dentro de Nosotros: su escritura ya tiene la pareja bloqueada, y una
    asignación a una meta compartida puede esperar a un aporte a esa meta, sin
    revelar nada de Yo. No hay ciclo si las funciones de metas compartidas toman
    la pareja antes que la meta, como la distribución (pareja → raíz →
    `for key share` de la meta); el Plan lo comprueba en el mismo inventario.
- **Ninguna escritura de la distribución escribe ni bloquea de forma explícita**
  gastos, metas, ledger, recurrencias ni presupuestos; lo único que toma sobre
  ellos es el `for key share` de sus claves foráneas (arriba). Ninguna escritura
  de esas tablas bloquea la distribución.
- **Pruebas con dos conexiones** (§8): con una escritura de Nosotros abierta (la
  pareja bloqueada, sin confirmar), una escritura de Yo de la otra persona
  termina sin esperar, con cambio de cifra, sin él y cuando solo cambia la base;
  con una de Yo abierta, una de Nosotros termina sin esperar; y lo mismo frente
  a una escritura abierta de dinero compartido de P0. Corren con un
  `lock_timeout` corto: una espera es un fallo.
- Las metas que nombra la carga se leen para validar el contexto (§2.4), sin
  bloquearlas: su dueña o su pareja no cambian nunca (DEC-G01). Su estado se
  valida como dice §2.4 (34.18); si una meta se archiva a la vez que se guarda la
  distribución, gana el orden de las transacciones y la lectura marca la
  asignación como «ya no está activa», sin dinero en juego.
- Una escritura de Yo y una de Nosotros no se esperan nunca entre sí. Dos de
  Nosotros se ordenan por la pareja y después por la raíz.
- Interbloqueo o fallo de serialización: la capa de servidor reintenta con la
  misma clave (ADR-013 §3.4).

#### 6.5 Auditoría (FR-061)

- **El historial que ve la persona son las revisiones, agrupadas por
  operación** (§3.1): cada operación tiene autor (`created_by = auth.uid()`),
  fecha y hora, `seq` (versión nueva; la anterior es `seq − 1`), su elección y el
  contenido completo de sus revisiones. **Qué cambió** se obtiene al leer,
  comparando lo que regía antes y después de la operación entera, nunca un
  estado intermedio. Son de solo
  inserción (§2.6), así que el historial no se edita ni se borra fuera del borrado
  de cuenta (FR-091).
- **Además, `audit_events`** recibe un evento por escritura, con el patrón de
  ADR-015 §1 y ADR-019 §8, **uno por operación**: `entity_type = distribution`, `entity_id` = la raíz,
  `actor_user_id = auth.uid()`, la acción (`create` y `update` existentes, y
  `adjust`, nueva, que cubre también «Quitar ajuste») y en `after` **solo**
  `{revision_ids, op, month, version}`: las dos revisiones de «Desde este mes»
  van en el mismo evento, en orden de `part`.
  **Sin importes, sin base, sin metas ni cifra de lo común:** las revisiones ya
  son el registro inmutable, y no se duplica el dinero en una tabla más que
  proteger y borrar.
  - Los eventos de Yo llevan `visible_to_user_id` = la dueña; los de Nosotros, nulo.
  - `authenticated` sigue sin ninguna política de lectura sobre `audit_events`.
- Se amplían, con una migración versionada, `audit_events_entity_type_check`
  (`distribution`), la restricción de `action` (`adjust`) e
  `idempotency_records_action_check` (las escrituras nuevas), como hicieron la 006
  y la 007.

#### 6.6 RLS y privilegios: la función es la barrera principal

- **Escritura:** solo por las funciones de §6.1. `authenticated` no tiene
  `insert`, `update` ni `delete` sobre ninguna de las cinco tablas, ni `usage`
  sobre `juntia_data` (ADR-013 §2.1).
- **Inventario exacto de `execute`**, que comprueba la sonda: para
  `authenticated`, los envoltorios de `public` de las **tres escrituras** (§6.1)
  y de las **dos lecturas expuestas**, la pantalla y el historial (§4.7), y las
  funciones de `juntia_private` que esos envoltorios llaman (los componentes de
  §4.7 y la proyección), según el patrón de ADR-013. **Sin `execute`** para
  `authenticated` ni `anon`: los núcleos `…_at` de §3.7 y las funciones internas
  (la constante del horizonte, `month_bogota`, los triggers). El rol dedicado
  `juntia_figures_reader` no puede iniciar sesión y entra en la nota de
  inventario de ADR-013 (§7.1).
- **Dentro de la función**, la RLS sigue aplicando (`juntia_writer` sin
  `BYPASSRLS`), con políticas propias que repiten la regla de propiedad o de
  pareja; la función comprueba además, de forma explícita, la persona, el
  contexto, la pareja activa, la versión, el mes, el horizonte y el contexto de
  las metas. La autorización no depende de la función de entrada.
- **Lectura (`authenticated`):** la raíz, las revisiones, las asignaciones y las
  marcas de Yo, solo su dueña; las de Nosotros, los miembros activos de la
  pareja; las filas de las cifras de lo común, **solo su dueña** (§2.3). La
  pareja ve la cifra únicamente proyectada, por la función de proyección.
  Siempre a través de las dos lecturas de §4.7.

#### 6.7 Caché del router (ADR-020)

Las escrituras son Server Actions que invalidan con `ok` y al recuperar
`completed` (ADR-020, G1). Lo que cambia la otra persona desde otro dispositivo
(su cifra de lo común o la distribución de Nosotros) no lo detecta la caché
(ADR-020, G2), igual que un gasto de la pareja; el conflicto de §6.2 protege la
escritura.

### 7. Inventario

#### 7.1 Tablas controladas (ADR-013 §2)

Las cinco tablas de §2.1 son controladas. La nota de inventario de ADR-013 se
escribe en el Plan (34.11), con la lista exacta, los grants por tabla, las
funciones `security definer` con su justificación y el rol dedicado
`juntia_figures_reader` de la proyección (§2.3), con sus grants y su política.

#### 7.2 Exportación (FR-090; §15.5)

`src/lib/db/export.ts` se amplía **solo añadiendo**, como ADR-016 §13 y ADR-019
§9: en JSON, claves nuevas al final del objeto; en CSV, secciones nuevas después
de las que ya existen. Las claves, secciones, columnas, filas y el orden de lo
que ya se exporta no cambian. Sigue las reglas del archivo: importes como texto,
sin UUID internos, sin versiones ni claves, y por tanto sin `seq`, `part` ni
`op` en crudo. Lee **solo por las dos lecturas expuestas** (§4.7), paginando como
el resto:

- **la distribución de Yo de quien exporta**: su historial completo, una entrada
  por operación, con su fecha, su elección, su mes, la base con su fecha, las
  asignaciones por destino (las metas, por nombre), las marcas y su cifra de lo
  común;
- **la de Nosotros**: su historial, con autor, asignaciones y marcas;
- **las cifras de lo común de la otra persona, solo como las ve Nosotros**: la
  cifra por mes y sus cambios por tramos (§2.3), nunca sus filas.

La forma exacta, con la referencia de cada fila al estilo de la 007, la fija el
Plan. **La exportación de Bruno es idéntica byte a byte**
con y sin cambios del Yo de Ana que no cambian su cifra (§8).

#### 7.3 Borrado de cuenta (FR-091; 25.3)

El procedimiento (`specs/005-gate-mvp-1/contracts/account-deletion.md`;
`scripts/account-deletion/`) se amplía en todas sus partes, como ADR-016 §13 y
ADR-019 §10:

| Parte | Qué añade el Plan |
| --- | --- |
| **Alcance** (`scope.sql`) | `del_distributions` (con `owner_user_id` en `del_users` o `group_id` en `del_groups`) y, por su raíz, sus revisiones, asignaciones, marcas y cifras de lo común; además, toda fila que nombre a una persona del alcance |
| **Columnas que nombran personas** | `owner_user_id`, `created_by` y `updated_by` de la raíz; `created_by` de las revisiones; `user_id` de las cifras de lo común |
| **Cierre** (`closure.sql` y las comprobaciones de `scope.sql`) | Se detiene con `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`, sin borrar nada, si una fila del alcance depende de una de fuera o al revés: una revisión de Nosotros de un grupo fuera de `del_groups` escrita por alguien del alcance; una asignación o una marca del alcance sobre una meta fuera de `del_goals`, o una de fuera sobre una meta del alcance; una cifra de lo común con `group_id` no nulo fuera de `del_groups`. Con pareja activa el alcance es la pareja completa, así que esos casos solo aparecen con datos incoherentes |
| **Recuentos e identificadores** (`del_counts`, `del_ids`) | Las cinco tablas, con los identificadores de sus raíces y sus revisiones |
| **Orden de borrado** (`delete-account.sql`) | Asignaciones, marcas y cifras antes que las revisiones; las revisiones antes que la raíz; la raíz antes que los grupos, las metas y las personas que referencia |
| **Triggers** | Ninguno nuevo se suspende: los de §2.6 exceptúan al dueño de la tabla (`[V]` 6) |
| **Auditoría** | `distribution` en `del_entities`, y la clasificada por `visible_to_user_id`. **F87-1 se mantiene** |
| **Restos y fase 3 de `run.mjs`** | Ninguna fila de las cinco tablas queda con un identificador de algo borrado: **personas** (`owner_user_id`, `created_by`, `updated_by`, `user_id`), **raíces** (`distribution_id`), **revisiones** (`revision_id`), **metas** (`goal_id`) ni **grupos** (`group_id` de la raíz y de la cifra, y su par en `group_members`). La consulta independiente de la fase 3 gana una rama por cada uno, contra los `del_ids` de personas, raíces, revisiones, metas y grupos, y una clave `distributions_group` |

**T050 sigue abierta** (29.22): el borrado administrativo de cuentas sigue
suspendido por la guardia de A1. Este ADR **no la cierra, no la presupone ni
autoriza ningún borrado**: amplía el procedimiento para cuando se use. Después de
aplicar la migración en producción, el cierre de `scope.sql` corre en solo
lectura (`begin`/`rollback`), como en 007-T099 y 007-T116. Levantar la guardia es
de los fundadores.

#### 7.4 Copia y restauración (FR-092; revisión de GPT, F172-2)

**Las revisiones históricas se cargan por un camino administrativo**, con el
mismo patrón que el ancla histórica de Recurrentes (007-T042;
`supabase/restore/recurring-load-start.sql` y el trigger `recurring_rules_anchor`):

- `scripts/order-restore-data.mjs` gana las cinco tablas en su orden: después de
  `groups`, `group_members` y `savings_goals`; la raíz antes que las revisiones y
  estas antes que sus hijas; todas antes de `audit_events`. Si hay revisiones,
  emite `distribution-load-start.sql` y `distribution-load-end.sql` dentro del
  mismo `psql -1` que carga los datos. **Los dos caminos, A y B, cargan con ese
  ordenador** (`scripts/restore-drill.sh`, `scripts/restore-plain.sh`), así que
  el mecanismo es el mismo en los dos.
- `distribution-load-start.sql` comprueba las propiedades iniciales (los
  triggers de la distribución existen con su nombre y están activos; el
  indicador está apagado) y enciende **su propio indicador,
  `juntia.distribution_restore_load`**, con `set_config(…, true)`, local a la
  transacción. **No usa `juntia.restore_load`**, que es de Recurrentes
  (`recurring-load-start.sql` exige encontrarlo apagado al empezar): como
  `order-restore-data.mjs` compone los protocolos de los módulos presentes en la
  misma carga, compartirlo haría fallar el segundo inicio en una copia con los
  dos. Recurrentes queda intacto (revisión de GPT, F172-2a).
- **Solo tres triggers reconocen el indicador, y solo en `insert`**: el de reloj
  de §3.5, su constraint trigger diferido y el de **pareja activa al escribir**
  de §2.6. Aceptan la fila si `current_user` es el **dueño de la tabla** y el
  indicador está encendido. Una revisión histórica tiene `month` anterior al mes
  real, y la pareja de una cifra histórica se comprueba en la copia por la clave
  foránea a `group_members` y por los invariantes, no contra el estado del
  momento de cargar: en una copia, las dos son legítimas. **Ningún trigger se suspende.** Los
  demás (solo inserción, contexto de las metas, base solo en Yo) y todos los
  `check`, claves foráneas y únicos se aplican igual: las filas respaldadas ya
  los cumplen.
- **Inaccesible para `authenticated`:** cualquiera puede fijar un ajuste
  `juntia.*`, pero la excepción exige además ser el dueño de la tabla. No lo es
  `authenticated`, ni `anon`, ni `juntia_writer`, ni `juntia_figures_reader`, y
  ninguna función expuesta corre como él. Una prueba pgTAP lo intenta desde
  `authenticated`, directamente y por las escrituras, con el indicador
  encendido.
- **El drenado del constraint trigger diferido, antes de apagar el indicador**
  (revisión de GPT, F172-2b). El de §3.5 (de trabajo,
  `distribution_revisions_month_final`) se encola en cada inserción y, si nadie
  lo adelanta, corre en el `set constraints all immediate` que los dos caminos
  ejecutan al final, después del SQL ordenado y de `check-invariants.sql`: ya
  con el indicador apagado, rechazaría toda revisión histórica. Por eso
  `distribution-load-end.sql` hace, en este orden:
  1. `set constraints juntia_data.distribution_revisions_month_final immediate`:
     **solo esa restricción**, por su nombre calificado, nunca `all`. Corre los
     eventos encolados de esa restricción mientras la excepción sigue activa, y
     no adelanta las restricciones diferidas de P0 ni de otros protocolos (las
     claves foráneas diferidas, `groups_check_state`, las de Planes o de
     Recurrentes), que siguen como estaban hasta el final de la carga;
  2. `set constraints juntia_data.distribution_revisions_month_final deferred`,
     para devolverla a su modo;
  3. apaga `juntia.distribution_restore_load`.

  Después ya no hay inserciones en las cinco tablas, así que el
  `set constraints all immediate` final no encuentra eventos de esa restricción.
  Vale igual en los dos caminos, porque los dos cargan el mismo SQL ordenado
  (`restore-drill.sh` y `restore-plain.sh` añaden después
  `check-invariants.sql` y `set constraints all immediate`).
- `check-invariants.sql` comprueba que `juntia.distribution_restore_load` está
  apagado y después los **invariantes de la copia**:
  - una raíz por contexto, con su `version` igual al mayor `seq` de sus
    revisiones;
  - por raíz, `seq` de 1 a la `version` sin huecos; por `seq`, `part` desde 1
    sin huecos, y dos revisiones solo en «Desde este mes» (la
    `adjustment_cleared` y la `standing` del mismo mes);
  - los `check` de `op`, `month` y `written_month` (§2.6); `written_month`
    igual a `month_bogota(recorded_at)` y no anterior a
    `month_bogota(created_at)`; y `recorded_at` estrictamente creciente con el
    `seq` en cada raíz, igual en las revisiones de una operación;
  - la cifra de lo común 1:1 con las revisiones de Yo, con su copia de `kind`,
    `month`, `seq` y `part` igual a la de su revisión, importe nulo si
    `group_id` es nulo, y el mismo `changes_figure` en toda la operación;
  - el contexto de las metas y los únicos de destinos y marcas.

**El ensayo** (`scripts/restore-drill.sh`, `12_restore_schema.test.sql`) siembra
una historia con **revisiones de meses anteriores al real**, **ajustes
retirados** (por «Quitar ajuste» y por «Desde este mes»), una operación de dos
revisiones, **cifras declaradas en meses pasados** y una escrita sin pareja, en
una copia que **también tiene datos de Recurrentes**, para que los dos
protocolos de carga corran en la misma transacción, por los dos caminos.

**Pruebas negativas del protocolo**, en pgTAP y en el ordenador
(`order-restore-data` tiene sus pruebas de unidad):

- con los dos módulos, cada inicio encuentra su indicador apagado y la carga
  termina; con los dos indicadores encendidos a la vez, ninguno cambia el
  comportamiento del otro módulo;
- sin el drenado (un `distribution-load-end.sql` alterado en la prueba), el
  `set constraints all immediate` final rechaza las revisiones históricas: la
  prueba demuestra que el drenado hace falta;
- después del drenado, una restricción diferida de otro módulo con una violación
  pendiente sigue diferida, y la carga falla solo al final, por ella: el drenado
  no la adelantó;
- con el indicador ya apagado, una revisión histórica más falla, y un inicio con
  el indicador encendido de antemano falla con `RESTORE_PROTOCOL`. La
siembra usa el mismo camino administrativo, en una transacción aparte del
soporte de pruebas, nunca desde la app. Antes de copiar y después de cada camino
comprueba:

- que las filas de las cinco tablas coinciden **exactamente**, con sus metadatos
  copiados (`created_by`, `created_at`, `recorded_at`, `written_month`, `op`,
  `base_written_on`, `written_on`, `changes_figure`), la `version` final de cada
  raíz y sus `seq` y `part`, por recuento y huella, como el resto;
- que **la pantalla y el historial** dan lo mismo antes y después, para cada
  persona, contexto y mes del dataset, incluida la proyección que ve la otra
  persona: una equivalencia funcional, no solo de filas.

La copia de producción sigue la 32.4.

### 8. Pruebas (ADR-011; `docs/TESTING.md`; 28.13)

Cada invariante, en la capa más baja que detecta su fallo. **0 specs E2E
nuevas** (FR-113): el tope está en 6 de 6. Si hace falta un recorrido de punta a
punta, va como caso dentro de una spec existente que el Plan elige; si no cabe,
se detiene y se plantea.

| Capa | Qué prueba |
| --- | --- |
| **Dominio** (Vitest, funciones puras) | La regla de §3.2 con vigentes, ajustes, `adjustment_cleared`, ajustes que llegan al mes en curso, base `own` e `inherit` con su fecha (FR-050 a FR-056, FR-052a, FR-053a); «Sin asignar» en Yo y en Nosotros, el parcial, el $0 declarado y «nadie declaró» sin fabricar nada (precisión 4); base vacía, base de $0 y base heredada como tres casos distintos (precisión 3); la desactualización a los 90 días con el día inyectado, y la revisión de la base que la renueva en la vigente y en un ajuste con base propia (34.22); el horizonte en el mes en curso + 12 (34.23); «Quitar ajuste» (34.15); la cifra de lo común resuelta por persona y proyectada, con filas de `group_id` nulo (§2.3); el oráculo de §4.2 y §4.3 con cada regla, incluidos el negativo, la participación cero (precisión 1), el pendiente ajeno con lo propio aplicado (precisión 5), **un gasto de un plan** (FR-034: cae donde caería sin el plan), **un gasto de un plan con vínculo ordinario** (compromisos, por el vínculo, no por el plan) y **asignaciones y marcas sobre metas logradas o archivadas** (34.18) |
| **pgTAP** | Privilegios y el inventario de `execute` de §6.6, con los núcleos `…_at` sin `execute` para `authenticated` ni `anon`; RLS con tres cuentas (Ana, Bruno y una tercera): Yo y su base solo para su dueña, Nosotros para los dos, nada para la tercera, también en el historial; **Bruno no lee ninguna fila de `distribution_shared_figures` de Ana**, ni directamente ni por ninguna función, y la proyección le devuelve solo la cifra resuelta por mes y los cambios (§2.3); el rol `juntia_figures_reader` solo lee lo de su política; `month_bogota` con instantes fijos: **23:59 en Bogotá del último día del mes** (ya el mes siguiente en UTC) da el mes de Bogotá, y **00:00 UTC del día 1** (19:00 del último día en Bogotá) también; el trigger de §3.5 contra `clock_timestamp()`; el núcleo que rechaza un `p_today` anterior al día real; los `check` y triggers de §2.6 (solo inserción, contexto de las metas, base solo en Yo, exclusividad por construcción); las escrituras: versión, idempotencia (misma huella y otra), mes pasado, mes visto distinto del en curso, horizonte, «Desde este mes» que reemplaza el ajuste del mes en curso y conserva los futuros, la revisión de la base que no escribe `adjustment_cleared`, «Quitar ajuste», un ajuste sin vigente rechazado (34.17), la cifra sin pareja rechazada (34.19), una asignación nueva a una meta inactiva rechazada y una conservada aceptada (34.18), `changes_figure` (también una vigente que cambia la cifra solo más allá del horizonte, y una que la cambia sin ningún ajuste), y que guardar Yo no cambia nada de Nosotros (versión, fecha, historial) ni lo hace un cambio de la cifra (34.20); **la operación de dos revisiones**: una sola versión, un solo evento de auditoría con las dos, un resultado de idempotencia con las dos, y `changes_figure` y el historial común con la diferencia de la operación entera (un cambio de la vigente enmascarado por un ajuste, uno que cambia varios tramos y uno que solo cambia más allá del horizonte); los únicos de destinos y marcas; los pesos enteros; la meta inactiva conservada con otro importe, la nueva rechazada y la quitada y vuelta a añadir rechazada; el protocolo de restauración de §7.4, que `authenticated` no puede usar ni con el indicador encendido |
| **Integración de servidor** | Concurrencia: dos escrituras sobre la misma versión en Nosotros y en Yo entre dispositivos (SC-005); **dos creaciones a la vez**, en Nosotros y en Yo, con conflicto y sin ningún `idempotency_records` pendiente (§6.2); reintentos idempotentes; **la formación de la pareja a mitad de la historia** (el caso de §2.3: Ana ajusta julio sin pareja, forma la pareja y cambia la vigente; la cifra de julio que ve Bruno coincide con el Yo de Ana en cada mes); **equivalencia** de la lectura SQL de lo ejecutado con el oráculo del dominio sobre el dataset, que incluye los gastos de un plan, con y sin vínculo, y las metas logradas o archivadas; **Σ destinos = `total_destinado_neto`** de `metric_months` en cada contexto y mes del dataset (SC-002); invariancia de SC-003 con y sin distribución, con el comparador de 007-T014; **pruebas comparativas** de FR-112 (gasto de Mover a Pareja frente al manual; aporte programado frente al manual) con salida idéntica para Bruno en Nosotros, en su Yo (precisión 2), en su historial, su exportación y sus errores; Yo de Ana sin «Lo de Nosotros» frente a Ana sin Yo, idénticos para Bruno; la exportación; el ensayo de borrado (`account-deletion.test.ts`) y el de restauración |
| **Ciclo mensual completo** (FR-114; SC-009) | Una prueba de integración con el reloj controlado del núcleo, que empieza en el mes real y avanza (§3.7): distribución y base; gastos privados y compartidos, instancias confirmadas, aportes, retiros, gastos con meta (fondos ajenos aprobados, rechazados y retirados) y liquidaciones; las correcciones de FR-048; el cierre del mes (lo asignado queda inmutable, lo ejecutado se recalcula con una corrección posterior); el paso al mes siguiente con la vigente, un ajuste, «Solo este mes», «Desde este mes» y «Quitar ajuste»; y la marca de desactualizada a los 90 días, con su revisión. La revalidación con datos reales sigue en el nivel B (32.3) |
| **Historial paginado** (F172-5a) | Con dos conexiones, entre la página 1 y la 2: Ana cambia su cifra de lo común (entra una entrada nueva, sin subir la versión de Nosotros); Ana edita solo su base o sus destinos privados (no entra nada); Bruno guarda Nosotros. En los tres casos la página 2 sigue exactamente después de la 1, sin repetir ni saltar entradas; la primera página pedida de nuevo muestra la entrada nueva en el primer y el tercer caso, y las mismas claves por fuente en el segundo. Además, **una confirmación tardía**: una operación de una fuente toma su instante, espera (un envoltorio de prueba) mientras otra fuente confirma y se lee la página 1, y confirma después; la entrada aparece en una página siguiente o la detectan las claves por fuente, nunca se pierde. El cursor y la respuesta no contienen `seq`, `part`, `op`, identificadores de revisiones de Yo ni la `version` de Yo |
| **Concurrencia real** (revisión de GPT, F172-1 y F172-5) | **Dos conexiones a la vez**, con `lock_timeout` corto: una escritura de Nosotros abierta y una de Yo de la otra persona (con cambio de cifra, sin él y solo de base), en los dos órdenes, y frente a una escritura abierta de dinero compartido de P0: ninguna espera. **Una escritura intercalada entre lecturas**: un envoltorio de prueba hace esperar a la lectura de pantalla entre sus componentes mientras otra conexión confirma una operación; la pantalla devuelve una sola revisión efectiva, con sus asignaciones, sus marcas y lo ejecutado clasificado con ellas. Como control, los componentes pedidos por separado sí ven la mezcla |
| **Reloj y cruce de mes** (F172-4) | El cruce real de medianoche no se puede fijar en CI (PR #156). Se prueba con **instantes fijos** sobre las funciones puras que usan los triggers y la función (`month_bogota` y el predicado de la comprobación final): validada a las 23:59:59 del último día y comprobada a las 00:00:00 del día 1 (Bogotá), la operación falla y no deja ninguna revisión, para las tres escrituras y para la operación de dos revisiones; 19:00 de Bogotá frente a 00:00 UTC da el mes de Bogotá. La sonda comprueba que el constraint trigger diferido existe y se dispara en las seis formas de `op`, y los `check` de §2.6 se prueban con filas insertadas como dueño |
| **Accesibilidad y responsive** | Lo de FR-100 y SC-008, con los selectores existentes de `a11y-session`; el Plan dice cuáles. **SC-001** (la primera distribución en menos de 3 minutos a 390 px) y **SC-007** (los fundadores recorren US1 a US7 y explican «Sin asignar» y el gasto pagado con meta) no son pruebas automáticas: siguen en la aceptación de la spec, con los comps, y este ADR no los da por cubiertos |

## Alternativas consideradas

- **Ampliar los presupuestos de ADR-004** con un total del mes, un ingreso y
  meses futuros. Descartada: lo prohíben la 22.7, la 22.8 y la 34.3, y mezclaría
  dos modelos de vigencia (FR-055).
- **Derivar la base de las recurrencias de ingreso o de los ingresos reales.**
  Descartada por la 34.2, la 29.4 y ADR-017 §3.
- **Copiar la distribución a cada mes con un proceso programado** al cambiar de
  mes. Descartada: Juntia no tiene procesos programados, la copia tendría que
  rehacerse con cada cambio de la vigente, y la inmutabilidad del pasado ya sale
  de §3.5 sin copiar nada.
- **Filas editables con auditoría aparte**, en vez de revisiones de solo
  inserción. Descartada: el pasado dejaría de ser inmutable por construcción y la
  auditoría tendría que guardar importes que ya están en otra tabla.
- **Guardar lo ejecutado al cerrar el mes.** Descartada por FR-054: lo ejecutado
  pasado se recalcula, y un valor guardado podría divergir de `metric_months`.
- **Calcular lo ejecutado en TypeScript** a partir de varias lecturas. Descartada
  como fuente: no es una instantánea (una escritura entre lecturas rompe la
  equivalencia con DEC-G04). El dominio se queda como oráculo y la fuente es una
  sola sentencia SQL.
- **Dejar que la pareja lea las filas de la cifra por RLS**, con la proyección
  como función `security invoker`. Descartada en la revisión del gestor: con la
  RLS abierta, la pareja leería las filas en bruto (`seq`, `kind`, fechas y las
  filas sin cambio), y con ellas cuántas revisiones de Yo hay y cuándo. La
  proyección es `security definer` con un rol dedicado (§2.3).
- **Escribir la fila de la cifra solo en las revisiones hechas en pareja.**
  Descartada en la revisión del gestor: un ajuste escrito sin pareja no tendría
  fila, y la cifra que vería Nosotros en ese mes saldría de la vigente, distinta
  de lo que rige en el Yo de su dueña (§2.3).
- **Subir la versión de Nosotros cuando cambia una cifra de lo común** (la opción
  (b) de la pregunta 6). Descartada: obliga a bloquear Nosotros desde Yo (§2.2,
  §6.4; FR-022).
- **Calcular el mes en curso antes de los bloqueos y comparar el trigger con
  `created_at`.** Descartada en la revisión del gestor: una escritura que espera
  un bloqueo a medianoche del último día escribiría en un mes ya cerrado (§3.5).
- **Que la clave foránea de la cifra apunte a `groups`.** Descartada en la ronda
  1 de GPT: su `for key share` choca con el `for update` de
  `lock_active_couple()`, y un guardado de Yo esperaría a Nosotros (§6.4).
  Quitar la clave tampoco: se pierde la integridad referencial. La clave a
  `group_members` mantiene las dos cosas.
- **Suspender triggers para restaurar.** Descartada: el patrón del proyecto es
  nombrar las excepciones, como dueño de la tabla y con indicador (§7.4).
- **Una revisión, una versión, también en «Desde este mes»** (dos `seq`).
  Descartada en la ronda 1 de GPT: la versión subiría dos veces en una sola
  operación, y el historial y `changes_figure` mostrarían un estado intermedio
  (§3.1).
- **Lecturas separadas para cada parte de la pantalla.** Descartada en la ronda
  1 de GPT: una escritura entre llamadas mezclaría revisiones (§4.7).
- **Leer la cifra de lo común de las filas de Yo**, con una excepción de RLS para
  la pareja. Descartada: expondría filas de Yo, su número y sus fechas, y abriría
  los canales laterales de FR-022.
- **Que la cifra de lo común sea un campo de Nosotros.** Descartada: la podría
  cambiar la otra persona (FR-027) y dejaría de repetirse y ajustarse con el Yo de
  su dueña.
- **Guardar la cifra solo cuando cambia**, sin fijarla en cada ajuste.
  Descartada: un cambio posterior de la vigente alteraría la cifra de un mes
  ajustado, contra FR-052.
- **La marca de provisión como columna de la meta.** Descartada por la 34.6
  (P-7): Metas no cambia, y la marca es de la distribución que rige cada mes.
- **Provisiones y metas como dos destinos con `goal_id`.** Descartada: permitiría
  asignar la misma meta en los dos; derivar el destino de la marca hace la
  exclusividad estructural.
- **El historial desde `audit_events`.** Descartada: no tiene lector, y darle uno
  abriría la auditoría de toda la app.
- **Que el reloj de las escrituras lo dé el cliente**, para poder probar.
  Descartada: permitiría escribir en meses pasados; el núcleo interno con fecha
  no es accesible a `authenticated`.

## Consecuencias

- **Cinco tablas nuevas, tres escrituras** (la tercera, «Quitar ajuste»; 34.15),
  **dos lecturas expuestas** (la pantalla y el historial) sobre tres componentes,
  un **rol dedicado** para la proyección de la cifra de lo común y un módulo de
  dominio. Cada escritura es una operación de una o dos revisiones con una sola
  versión. Ningún cambio en `transactions`, el
  ledger de metas, las recurrencias, los presupuestos, `metric_months` ni ninguna
  función existente.
- **Se amplían tres restricciones** existentes con una migración versionada:
  `audit_events_entity_type_check`, la de `action` y
  `idempotency_records_action_check`.
- **La exportación, el borrado de cuenta y el restaurador** se amplían en el PR de
  implementación, con su gate completo. T050 no cambia.
- **Lo ejecutado tiene dos implementaciones de la misma regla** (oráculo y SQL),
  atadas por una prueba de equivalencia: es más código, a cambio de reglas que
  se prueban en la capa más baja y de una sola sentencia como fuente.
- **La restauración gana un protocolo de carga** (§7.4), con su indicador y sus
  invariantes, como Recurrentes.
- **Una fila de la cifra de lo común por revisión de Yo**, también sin pareja:
  filas que la pareja nunca ve como tales; el coste es pequeño frente a resolver
  la cifra sin leer Yo y sin que difiera de lo que rige en Yo. Deja una
  dependencia pequeña de tiempo, acotada por índices y medida en `[V]` 8 (§5.4).
- **T3, el gasto restaurado tras deshacer Mover a Pareja, va al día a día** aunque
  su instancia se lea confirmada en Recurrentes (§4.5). Es la lectura literal de
  FR-043; si los comps muestran que confunde, se explica en la interfaz, sin
  cambiar la regla sin una decisión.
- **Documentos que el Plan ajusta:** la nota de inventario de ADR-013, el contrato
  de borrado y `docs/GLOSSARY.md` (solo con el nombre visible aprobado). Donde
  difieran de este ADR, manda el ADR.

## Qué no decide este ADR

- El **nombre visible** (28.7), el copy, los estados visuales y los flujos: van a
  los comps y a `docs/CONVENTIONS.md`.
- Los **nombres exactos** de tablas, columnas, funciones y códigos de error, y la
  forma exacta de la exportación: los fija el Plan contra este ADR.
- **La salida de la pareja** (ADR-003; FR-093): qué pasa con la distribución de
  Nosotros y con las cifras de quien se va queda para su ADR, que también revisa
  ADR-020 (33.4).
- Lo de producto: lo decidieron los fundadores (abajo; 34.15 a 34.23).

## Verificación pendiente [V]

Ninguna se da por cerrada aquí.

1. La regla de §3.2 en el dominio y en SQL da lo mismo para todo el dataset, con
   ajustes que llegan al mes en curso y con `adjustment_cleared`.
2. Σ destinos = `total_destinado_neto` de `metric_months` en cada contexto y mes,
   incluidos negativos, participación cero, uso pendiente ajeno y cada corrección
   (SC-002).
3. SC-003: 0 diferencias con y sin distribución en Inicio, Actividad, Balance,
   presupuestos, Análisis, Metas, DEC-G04 y §5.1.
4. Privacidad: pgTAP con tres cuentas; las pruebas comparativas de §8 idénticas
   para Bruno en Nosotros y en su Yo; guardar Yo sin cambiar la cifra no cambia
   ningún byte de lo que Bruno ve ni de su exportación (SC-004).
5. Concurrencia e idempotencia: SC-005; ningún interbloqueo con las funciones de
   dinero; el inventario de bloqueos de fila de todas las migraciones (nadie toma
   `for update` sobre `group_members`; las funciones de metas compartidas toman
   la pareja antes que la meta); y las pruebas de dos conexiones de §8, sin
   esperas entre Yo y Nosotros.
6. El borrado de cuenta con las cinco tablas, sin suspender ningún trigger nuevo
   (la excepción del dueño, como la `[V]` C1 de ADR-016), con el cierre negativo y
   la fase 3 por personas, raíces, revisiones, metas y grupos; y la restauración
   por los dos caminos con el protocolo de §7.4: su indicador propio, junto al
   de Recurrentes en la misma copia; el drenado específico del constraint
   trigger diferido antes de apagarlo, sin adelantar otras restricciones; sus
   invariantes y la equivalencia funcional de la pantalla y el historial.
7. El reloj: el núcleo `_at` no es ejecutable por `authenticated`; el mes en
   curso se calcula después de los bloqueos; el trigger de §3.5 compara con
   `clock_timestamp()` en Bogotá, con el caso de las 23:59 de Bogotá frente a las
   00:00 UTC; el núcleo rechaza un `p_today` anterior al día real, y la prueba de
   FR-114 corre desde el mes real hacia adelante sin chocar con el trigger; el
   mes de referencia, los `check` de §2.6 y el constraint trigger diferido cubren
   el cruce de medianoche en las tres escrituras y en la operación de dos
   revisiones.
8. El rendimiento de la lectura de lo ejecutado con un dataset grande y ficticio,
   dentro de los umbrales de §15.7, antes de cerrar el Plan; y el de la
   proyección de la cifra de lo común con pocas y con muchas revisiones de Yo, con
   una diferencia dentro del ruido de la medición (§5.4). En el alcance de F-1, en
   caliente; la parte en frío queda diferida por la decisión 34.25 y esta `[V]` no
   se da por cerrada en frío. **Enmienda (34.27.1):** la parte de privacidad temporal
   de esta `[V]` pasa entera al nivel C y no se declara superada; la del
   rendimiento queda como una alerta simple de p95 (34.27.5).
9. FR-114 y SC-009 completos.
10. La lectura de pantalla da una sola instantánea, también con una escritura
    intercalada; y el historial paginado no repite ni pierde entradas con
    cambios de cifra, ediciones solo privadas, escrituras de Nosotros y
    confirmaciones tardías entre páginas (§4.7).
11. SC-001 y SC-007, en la aceptación de la spec con los comps: no los cubre
    ninguna prueba de este ADR.

## Decisiones de los fundadores (9 de diciembre de 2026, hora de Bogotá)

Lo que sigue era de **producto** y la decisión 34 no lo cerraba. Este ADR lo
planteó como nueve preguntas cerradas, cada una con su recomendación. Alejandro
las respondió el **9 de diciembre de 2026, hora de Bogotá** (ya el 10 en UTC),
con un solo literal para las nueve:
**«Sí, las nueve (Recomendado)»**. Las nueve quedan en la opción (a), registradas
en la decisión 34 como 34.15 a 34.23.

No todas las respuestas eran indiferentes al modelo, y la versión propuesta de
este ADR lo decía mal: la 1 (a) añade una escritura; la 5 (b) habría cambiado
funciones, triggers y la RLS de la cifra; y la 6 (b) **no la admitía el modelo**
(ver la pregunta 6). Las demás solo fijan validaciones o constantes.

| # | Pregunta | Opciones | Decisión | Dónde se aplica |
| --- | --- | --- | --- | --- |
| 1 | ¿Se puede **quitar el ajuste de un mes futuro**, para que ese mes vuelva a la vigente? | (a) Sí, con una acción «Quitar ajuste», auditada como las demás · (b) No: para volver, se edita el ajuste hasta igualarlo | **(a)** (34.15) | Tercera escritura, `clear_distribution_adjustment` (§3.3, §6.1) |
| 2 | ¿Un ajuste puede tener **«sin base»** cuando la vigente sí la tiene? | (a) No: un ajuste hereda la base o tiene una propia, también de $0 · (b) Sí, como tercera opción | **(a)** (34.16). **Es una confirmación, no una decisión nueva:** FR-052a ya lo cerraba | `check` de §2.6; §2.5 |
| 3 | ¿La **primera** distribución puede crearse solo para un mes futuro? | (a) No: se crea siempre como vigente desde el mes en curso, y después se ajustan los meses futuros · (b) Sí, como ajuste de ese mes sin vigente | **(a)** (34.17) | §3.3; `save_distribution_adjustment` falla sin distribución (§6.1) |
| 4 | ¿Se puede **añadir una asignación** a una meta lograda o archivada? | (a) No las nuevas; las que ya estaban se conservan al repetirse la vigente, con la marca de «ya no está activa» (spec, Edge Cases) · (b) Sí, sin restricción | **(a)** (34.18) | Validación de la función (§2.4, §6.4) |
| 5 | ¿Existe **«Lo de Nosotros»** en el Yo de quien no tiene pareja activa? | (a) No: el destino aparece solo con pareja activa · (b) Sí, como intención, visible para la pareja cuando la haya | **(a)** (34.19) | Fila con `group_id` e importe nulos sin pareja (§2.3, §2.6, §6.1) |
| 6 | Si Ana cambia su cifra de lo común, ¿**sube la versión de Nosotros**, y por tanto Bruno recibe el aviso de conflicto si estaba editando Nosotros? | (a) No: la cifra entra en el historial de Nosotros, pero no sube su versión ni causa conflictos; «Sin asignar» se recalcula al leer · (b) Sí: cualquier cambio de una cifra que Nosotros muestra sube su versión | **(a)** (34.20). **Es arquitectura**, sostenida por la respuesta y por FR-022 | §2.2, §5.1, §6.4 |
| 7 | Sin distribución de Nosotros, ¿se ven **las cifras declaradas** de los dos? | (a) Sí: el estado vacío de Nosotros las muestra por persona, con el llamado a crearla · (b) No: solo el estado vacío | **(a)** (34.21). Los comps la concretan | La proyección de §2.3 no depende de que exista la distribución de Nosotros |
| 8 | ¿**Revisar la base sin cambiar su importe** renueva su fecha y quita la marca de desactualizada? | (a) Sí: confirmar el importe es una escritura nueva, con la fecha de hoy, auditada · (b) No: la fecha solo cambia si cambia el importe | **(a)** (34.22) | Marca de revisión en la carga y la huella, en el mismo alcance (§3.3, §3.6, §6.3) |
| 9 | ¿Cuál es **el último mes del horizonte**: el mes en curso + 12 o + 11? | (a) + 12: los 12 meses siguientes al en curso, que se ve aparte · (b) + 11: 12 meses contando el en curso | **(a)** (34.23) | La constante del horizonte (§3.4) |

**Pregunta 6: historial, versión, FR-022 y privacidad.** Que la cifra entre en
el historial de Nosotros, con su autor y su fecha, no era la pregunta: FR-061 y
FR-083 lo dicen, y FR-022 lo permite expresamente («Solo un cambio de la cifra de
lo común se refleja en Nosotros»). Lo que fija el ADR es que **solo** los cambios
que mueven la cifra proyectada de algún mes dejan rastro (`changes_figure`, §2.3),
así que FR-022 se cumple también por el canal del historial. La versión es
**arquitectura**, no una opción de producto que el modelo admita en los dos
sentidos:

- con (a), la versión de Nosotros solo la mueven las escrituras de Nosotros. Un
  cambio de la cifra se ve en el historial y en las cifras, pero no hace fallar
  la escritura de Bruno. Lo que se revela es lo de §5.2, puntos 1 y 3, aceptado
  por diseño;
- (b) obligaría a bloquear y actualizar la raíz de Nosotros desde una escritura
  de Yo. Eso rompe la independencia de §2.2 y §6.4: el guardado de Bruno
  esperaría mientras Ana guarda su Yo, también cuando la cifra no cambia (la
  función tiene que bloquear antes de saber si cambia), y el tiempo de respuesta
  revelaría que Ana escribía en su Yo, contra FR-022. Evitarlo exigiría bloquear
  Nosotros solo después de comparar, con otro orden de bloqueos y más riesgo de
  interbloqueo. Además, el conflicto de FR-060 protege las asignaciones de
  Nosotros, que no dependen de la cifra declarada.

**Origen de las preguntas.** La 1 a la 8 salieron de la redacción del ADR. La
sesión del prompt de diseño de los comps trajo cuatro el 9 de diciembre de 2026:
quitar un ajuste futuro (ya era la 1), el historial y la versión de Nosotros ante
la cifra de lo común (amplía la 6), el último mes del horizonte (la 9) y el largo
máximo del nombre de «otro», que va al Plan (abajo).

### Lo que queda para el Plan

No cambia el modelo de este ADR y no necesita pregunta a los fundadores; lo fija
el Plan, contra este ADR, y no se da por resuelto aquí:

- **El largo máximo del nombre de «otro»** (`label`, §2.4): es el valor de un
  `check` y de la validación del formulario. Recomendación para el Plan: el mismo
  tope que ya usa la app para un nombre corto visible (el de los Atajos es 40,
  ADR-019 §1), comprobado a 390 px con el texto al 200 % (FR-100).
- **La forma canónica de los tramos del historial común** (§2.3): cómo se
  parten y se unen los tramos de meses de un cambio de cifra para que dependan
  solo de la proyección antes y después, y nunca dejen ver dónde empiezan o
  terminan las revisiones privadas de Yo (por ejemplo, unir tramos contiguos con
  el mismo valor antes y después).
- **La comprobación temporal final como punto de referencia explícito** (§3.5):
  conservarla como el instante que define el mes de la operación, sin
  identificarlo con el instante físico del `commit`.
- **La autorización propia de cada componente** (§4.7, §6.6): como
  `authenticated` necesita `execute` sobre los componentes y la proyección para
  que la pantalla y el historial los llamen, cada uno tiene que comprobar por sí
  mismo quién llama y qué contexto puede ver, y las pruebas lo llaman
  directamente con `execute` concedido.
- **La monotonía estricta de `recorded_at` por fuente** (§3.5, §4.7): cómo se
  garantiza de verdad, sin suponer que `clock_timestamp()` la da sola, también
  con dos operaciones en el mismo microsegundo y con ajustes del reloj del
  servidor (por ejemplo, tomar el mayor entre el reloj y el `recorded_at`
  anterior de la raíz más un microsegundo, bajo el bloqueo de la raíz).
- **El desempate completo del cursor del historial** (§4.7): el orden total de
  las claves entre fuentes y dentro de cada una, para que ningún empate deje
  una entrada repetida o perdida.
- **`recorded_at` frente al reloj simulado y a la comprobación final** (§3.5,
  §3.7): cómo se concilia con el `p_today` de los núcleos `_at` en las pruebas y
  con la comprobación temporal final de la operación.
- **La medición temporal de privacidad** (§5.4, `[V]` 8): las condiciones (datos,
  tamaño, carga, calentamiento de la caché), el número de repeticiones, la
  estadística que se compara y el umbral de «dentro del ruido».

## Referencias

- Maestro §2.3, §2.4 (DEC-R17), §5.1, §5.2, §5.3 (DEC-R01), §5.4, §5.6 (DEC-G01
  a DEC-G06), §15.4, §15.5, §15.7, §15.9 y §15.10, decisiones 22.7, 22.8, 22.13,
  22.17, 25.3, 28 (28.3, 28.6 a 28.11, 28.13, 28.16), 29.4, 29.20, 29.22, 32 (32.1
  a 32.5), 33 y 34 (34.1 a 34.23).
- Spec 008: FR-001 a FR-114, SC-001 a SC-009, «Clarifications», Edge Cases,
  «Assumptions» y «Lo que hace falta para pasar a Plan» (precisiones de GPT).
- ADR-001, ADR-003, ADR-004, ADR-007, ADR-010, ADR-011, ADR-012, ADR-013 (§2,
  §3, §5, §6 y su nota del 18 de noviembre de 2026), ADR-015 (§1, §3 y §4),
  ADR-016 (§7.5, §7.6, §8, §11 a §13), ADR-017 (§3 y §6), ADR-018 (§2, §4 y §5),
  ADR-019 (§8 a §10) y ADR-020.
- `supabase/migrations/20261107230952_goal_funding.sql` (`metric_months`) y
  `20261107221552_goals_tables.sql` (`goal_activity`).
- `specs/005-gate-mvp-1/contracts/account-deletion.md` y
  `scripts/account-deletion/`.
- `docs/CONVENTIONS.md` A.4 (las cinco métricas), `docs/GLOSSARY.md` y
  `docs/TESTING.md`.
