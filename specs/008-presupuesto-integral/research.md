# Research · 008 Presupuesto integral v1 («Distribución mensual») · fase Plan

**Fecha:** 10 de diciembre de 2026 · **Base:** `main` en `635120b` (merge del PR #171).

> **Qué es este documento.** Recoge las **decisiones del Plan**: locales,
> reversibles y tomadas contra ADR-021, cada una con su alternativa para que el
> revisor la pueda objetar. **No decide producto ni arquitectura nueva.** Lo que
> obligaría a decidir algo fuera de la spec, de ADR-021 o de la decisión 34 va a
> los fundadores en [plan.md](plan.md), «Para los fundadores», con opciones y
> recomendación. Todos los importes y meses de los ejemplos son **ficticios**.
> En este archivo `[P]` es **propuesta** y `[V]`, **verificación pendiente**
> (maestro §15.9).

Índice:

- R1 · Dónde vive cada pieza
- R2 · Migraciones y despliegue
- R3 · Nombres de código (lo que ADR-021 deja abierto)
- R4 · El largo del nombre de «Otro»
- R5 · El instante de referencia: monotonía estricta de `recorded_at` por fuente
- R6 · `recorded_at`, el reloj simulado y la comprobación temporal final
- R7 · El cursor del historial: orden total y desempate completo
- R8 · Forma canónica de los tramos del historial común
- R9 · Autorización propia de cada componente con `execute` concedido
- R10 · La medición temporal de privacidad (`[V]` 8)
- R11 · Restauración con los dos módulos y los dos caminos
- R12 · Revisar la base: forma de la carga y mes objetivo
- R13 · Lo ejecutado en una sola sentencia y el oráculo
- R14 · Inventario estático de bloqueos de fila (`[V]` 5, parte de lectura)
- R15 · Exportación: forma exacta
- R16 · E2E dentro del tope y accesibilidad
- R17 · Notas de los comps como requisitos de implementación
- R18 · Las `[V]` de los comps y D-1 a D-22
- R19 · Menores de GPT sobre #171
- R20 · Las precisiones no bloqueantes de la spec (GO de GPT sobre `7311e58`)

---

## R1 · Dónde vive cada pieza

**Decisión.** Lo mismo que ADR-021 §4.7, con los nombres de R3:

| Pieza | Dónde |
| --- | --- |
| Cinco tablas, triggers, `check`, RLS, rol `juntia_figures_reader` | `juntia_data` y `juntia_private`, migración 1 (R2) |
| Tres escrituras (envoltorio `public` invoker → función `juntia_private` definer de `juntia_writer` → núcleo `…_at`) | migración 2 |
| Tres componentes y dos lecturas expuestas | migración 2 |
| La regla de §3.2, «Sin asignar», desactualización, horizonte, tono del signo, oráculo de §4.2 y §4.3, tramos canónicos | `src/domain/distribution/` (funciones puras) |
| Capa de servidor (lecturas, Server Actions, traducción de errores) | `src/lib/db/distribution.ts`, `src/features/distribution/actions.ts` |
| Pantallas | `src/app/(app)/plan/distribucion/` y `src/features/distribution/` |
| Copy | `src/lib/copy/es.ts` (B.1 y B.2 de `docs/CONVENTIONS.md`) |

**Por qué.** Es el patrón de ADR-013 §6.2 que ya siguieron la 006 y la 007: la
regla en el dominio, verificada en SQL, y la RLS como defensa adicional.

**Alternativa.** Calcular la regla de §3.2 solo en SQL. Descartada: ADR-021 §4.7
la pone en el dominio y pide la equivalencia con SQL (`[V]` 1).

## R2 · Migraciones y despliegue

**Decisión.** **Dos migraciones** en el PR A, aplicadas en este orden:

1. `<ts>_distribution_tables.sql`: las cinco tablas, sus `check`, únicos,
   índices (también los de ADR-021 §5.4), triggers de solo inserción, de
   actualización restringida de la raíz, de contexto, de pareja activa al
   escribir, de mes contra el reloj y el constraint trigger diferido; las
   funciones internas `month_bogota` y `distribution_horizon_months`; RLS y
   políticas; el rol `juntia_figures_reader`, sus grants y su política; y la
   ampliación de `audit_events_entity_type_check` (`distribution`), de la
   restricción de `action` (`adjust`) y de `idempotency_records_action_check`
   (las tres escrituras de R3).
2. `<ts>_distribution_functions.sql`: núcleos, escrituras, componentes,
   proyección y lecturas expuestas, con sus `revoke` y `grant` exactos (§6.6).

Primero la base, después el código, como la 007 (research R15 de la 007): el
gestor aplica las dos migraciones en producción con el «sí» de Alejandro antes de
cada paso de escritura y con el protocolo de copia (32.4); después se mergea el PR
A. Ninguna migración redefine una función existente (ADR-021 §1).

**Alternativa.** Una sola migración. Descartada: separar el esquema de las
funciones deja que la sonda de privilegios y los `check` se prueben antes que las
funciones, y acota el diff que revisa cada ronda.

## R3 · Nombres de código (lo que ADR-021 deja abierto)

**Decisión.** Los nombres de trabajo de ADR-021 pasan a ser los definitivos
(tablas y columnas, tal cual), y el Plan fija los que el ADR no nombraba. La
lista completa, con firmas, está en [data-model.md](data-model.md) §0 y en
[contracts/db-api.md](contracts/db-api.md). En corto:

- **Tablas** (`juntia_data`): `distributions`, `distribution_revisions`,
  `distribution_allocations`, `distribution_provision_marks`,
  `distribution_shared_figures`. Columnas: las de ADR-021 §2.1, sin cambios.
- **Valores de `op`**: `create`, `from_this_month`, `only_this_month`,
  `future_adjustment`, `clear_adjustment`, `review_base` (ADR-021 §3.3).
- **Escrituras** (`public`, invoker): `save_distribution_standing`,
  `save_distribution_adjustment`, `clear_distribution_adjustment`. Sus pares
  `juntia_private.*` (definer, de `juntia_writer`) y los núcleos
  `juntia_private.*_at`.
- **Lecturas expuestas** (`public`, invoker, `stable`): `distribution_screen` y
  `distribution_history`.
- **Componentes** (`juntia_private`): `distribution_effective` (invoker),
  `distribution_executed` (invoker) y la proyección `distribution_figures`
  (definer, dueño `juntia_figures_reader`).
- **Internas** (`juntia_private`, sin `execute` para `authenticated` ni `anon`):
  `month_bogota(timestamptz)`, `distribution_horizon_months()`,
  `distribution_reference_instant(timestamptz, timestamptz, date)` (pura; R5, R6), `distribution_today()` (F173-4) y las funciones de los
  triggers.
- **Rol**: `juntia_figures_reader` (sin login, sin `BYPASSRLS`).
- **Indicador de restauración**: `juntia.distribution_restore_load` (ADR-021
  §7.4).
- **Restricción diferida**: `distribution_revisions_month_final`.
- **Errores**: la familia `JT6xx`, libre en `main` (las de la app llegan a
  `JT5xx`, Atajos). La tabla está en [contracts/db-api.md](contracts/db-api.md).
- **Ruta**: `/plan/distribucion` (carpetas en `kebab-case`, sin tilde, como
  `plan/recurrentes`). El mes va en el parámetro `mes=AAAA-MM`; el contexto, en el
  selector global de Yo y Nosotros.
- **Dominio**: `src/domain/distribution/`.

Los identificadores entran en `docs/GLOSSARY.md` **con el PR que los usa** (el A
para el esquema y el dominio; el B para la ruta), como manda el glosario («Un
término de negocio nuevo entra al código con su fila aquí, no después»).

**Alternativa.** Prefijo `monthly_distribution_*`. Descartada: alarga todos los
nombres sin quitar ninguna ambigüedad dentro del esquema, y los nombres de
trabajo ya están citados en ADR-021 y en la decisión 34.

## R4 · El largo del nombre de «Otro»

**Decisión.** `label` de 1 a **40** caracteres tras `btrim`, igual que el nombre
de un Atajo (`capture_presets.name`, `char_length(name) between 1 and 40`,
`20261210120000_capture_presets.sql`; ADR-019 §1). El `check` es
`label = btrim(label) and char_length(label) between 1 and 40`, y la función
rechaza con `JT611` (`distributionInvalidPayload`) antes de llegar al `check`. El
formulario usa el mismo tope.

**Verificación.** El PR B lo comprueba con un nombre de 40 caracteres anchos
(«W» y «M») a 390 px y con el texto al 200 %, en la fila de destino, en la edición
y en el historial: sin scroll horizontal, sin cortar el importe y con el nombre
partido en líneas, no truncado sin acceso al texto completo (FR-100).

**Alternativa.** 60 caracteres, como algunas descripciones. Descartada: es la
recomendación de ADR-021 («Lo que queda para el Plan»), el comp lo muestra como
nombre corto y 40 ya está probado a 390 px con Atajos.

## R5 · El instante de referencia: monotonía estricta de `recorded_at` por fuente

**El problema** (ADR-021, «Lo que queda para el Plan»). §4.7 ordena el historial
por `recorded_at` y supone que, dentro de una fuente, crece con el orden de
confirmación. `clock_timestamp()` no lo garantiza solo: dos operaciones pueden
caer en el mismo microsegundo, y el reloj del servidor se puede ajustar hacia
atrás.

**Decisión** (revisada en la ronda 1 de GPT, F173-5: el caso extremo). La función
interna `juntia_private.distribution_reference_instant(p_clock timestamptz,
p_prev timestamptz, p_today date)` es **pura** (recibe el reloj, no lo lee), para
poder probarla con instantes fijos. El núcleo la llama **una sola vez y con la raíz
ya bloqueada** (ADR-021 §3.5, §6.4), con `p_clock = clock_timestamp()` leído en ese
momento y `p_prev` = el `recorded_at` de la revisión con `seq = version`:

```text
sin p_today (producción y toda llamada de la app):
  ref := p_clock                      si p_prev es nulo o p_clock > p_prev
  si no: error JT614 distributionClockBehind (no escribe nada; se reintenta)
con p_today (solo núcleos, solo pruebas, R6):
  piso := inicio de p_today en America/Bogota
  ref  := greatest(p_clock, p_prev + 1 µs, piso)          -- nulos ignorados
```

- `recorded_at := ref` en **todas** las revisiones de la operación (las dos de
  «Desde este mes» llevan el mismo, ADR-021 §7.4).
- **En producción, `recorded_at` es siempre una lectura real del reloj**, nunca
  `prev + 1 µs`. Por qué: el historial de Nosotros muestra el instante de los
  cambios de cifra, que son operaciones de Yo. Si el instante pudiera ser `prev + 1
  µs`, un cambio de cifra visible llevaría un valor derivado de una operación
  **privada** anterior que no cambió la cifra, y la dejaría ver (contra ADR-021
  §5.2, punto 3: «los cambios de Yo que no cambian la cifra no dejan rastro en
  Nosotros»). Con la regla de arriba, el instante visible solo depende del reloj.
  Es lo que dice ADR-021 §3.5: «cada operación de una misma raíz tiene un
  `recorded_at` posterior al `commit` de la anterior»; el «por ejemplo» de su lista
  para el Plan (`prev + 1 µs`) queda solo para el reloj simulado.
- **Monotonía estricta por raíz:** la raíz está bloqueada y `ref > prev` en los dos
  caminos (en producción porque si no, falla), así que cada operación de una raíz
  tiene un `recorded_at` estrictamente mayor que la anterior.
- **Monotonía por fuente.** Cada fuente del historial (R7) es una raíz (Nosotros)
  o un subconjunto de las operaciones de una raíz (los cambios de cifra de un
  integrante son operaciones de su Yo con `changes_figure`). Un subconjunto de una
  secuencia estrictamente creciente también lo es.
- **Empates.** Dentro de una raíz no puede haber dos operaciones en el mismo
  microsegundo: la segunda espera el bloqueo y el `commit` de la primera, y lee el
  reloj después. Si aun así `p_clock ≤ p_prev` (mismo microsegundo o reloj
  atrasado), falla con `JT614`. Entre raíces distintas sí puede haber empate de
  `recorded_at`; lo desempata el rango de la fuente (R7).
- **Reloj que retrocede.** Las escrituras de esa raíz fallan con `JT614` hasta que
  el reloj supere el último `recorded_at`: como mucho, lo que retrocedió. La capa
  de servidor reintenta `JT614` con la misma clave (como `40P01`, N-6) con espera
  creciente durante hasta 2 s; si sigue, la persona ve «No pudimos guardar. Intenta
  de nuevo en un momento.» y lo escrito se conserva (FR-062). No escribe nada ni
  revela nada a la otra persona: el error es de la escritura de quien escribe.
- **Raíz nueva.** No hay `prev`; la creación en Yo la serializa el
  `insert … on conflict do nothing` (ADR-021 §6.2), y la de Nosotros, el bloqueo
  de la pareja. La segunda creación recibe el conflicto sin escribir.
- **Sin columna nueva.** `prev` se lee con el índice único
  `(distribution_id, seq, part)`; `distributions.updated_at` se fija a `ref`.
- El mes de referencia sale del mismo `ref` (R6), así que nunca cae en un mes
  anterior al real.

**Pruebas** (pgTAP, `17c_distribution_clock.test.sql`, con instantes fijos sobre
la función pura): sin `p_today`, `p_clock > p_prev` → `p_clock`; `p_clock = p_prev`
y `p_clock < p_prev` → `JT614`; `p_prev` nulo → `p_clock`; con `p_today`, los tres
casos dan `greatest(…)` y nunca fallan. En integración: un `recorded_at` previo
puesto una hora en el futuro (insertado como dueño en una raíz de prueba) hace que
la escritura real falle con `JT614` sin escribir, y que el servidor la reintente y
devuelva el error; y, en el historial de Nosotros de DS-6, ningún `recorded_at` de
un cambio de cifra es igual a otro `recorded_at` privado más 1 µs.
`check-invariants.sql` comprueba la monotonía estricta por raíz en la copia
(ADR-021 §7.4).

**Alternativas.** (a) `prev + 1 µs` también en producción (la versión anterior de
este Plan): deja ver una operación privada en el instante de un cambio de cifra
visible. (b) Esperar con `pg_sleep` hasta que el reloj supere `prev`: el instante
resultante queda pegado a `prev` y lo deja ver igual. (c) Una secuencia
(`bigserial`) como clave de orden: el historial muestra la fecha y la clave tendría
que ser otra cosa; además ordenaría entre fuentes y llevaría a pensar que hay un
orden que no existe. (d) Confiar en `clock_timestamp()` sin comprobar: es lo que el
ADR pidió no suponer.

## R6 · `recorded_at`, el reloj simulado y la comprobación temporal final

**El problema.** ADR-021 exige `written_month = month_bogota(recorded_at)`
(§7.4). Los núcleos `…_at(p_today, …)` permiten adelantar el día en las pruebas
(§3.7): si `recorded_at` saliera solo del reloj real, con un `p_today` en un mes
futuro el mes de referencia y el `recorded_at` no coincidirían. Y el ADR pide
fijar la comprobación final como **punto de referencia explícito**, sin
identificarla con el instante físico del `commit`.

**Decisión.** Un solo instante manda en todo lo que depende del reloj dentro de la
operación:

1. **El instante de referencia es `ref`** (R5), calculado una vez, después de los
   bloqueos.
2. **El día de la operación** es `(ref at time zone 'America/Bogota')::date`, y
   **el mes de referencia**, `month_bogota(ref)`. Se guardan como
   `base_written_on`/`written_on` (cuando corresponde) y `written_month`. Sin
   `p_today` coinciden con `today_bogota()` leído en ese mismo punto, porque `ref`
   es esa lectura del reloj (R5).
3. **Con `p_today` dado** (solo núcleos, solo pruebas, §3.7):
   - el núcleo rechaza con `JT612` un `p_today` anterior al día real de Bogotá
     (una prueba puede adelantar el reloj, nunca atrasarlo, ADR-021 §3.7);
   - `piso` = inicio de `p_today` en Bogotá, así que `ref ≥ piso` y el día de la
     operación es `p_today`… **salvo** que `prev + 1 µs` ya esté en un día
     posterior. En ese caso el núcleo rechaza con `JT612`: **el reloj simulado
     tampoco retrocede dentro de una raíz**. La prueba del ciclo (FR-114) solo
     avanza, así que nunca lo encuentra; una prueba negativa lo comprueba;
   - `written_month = month_bogota(ref)` se cumple también con el reloj simulado,
     y `check-invariants.sql` lo puede exigir sin excepción.
4. **La comprobación temporal final es el punto de referencia de validez.** Es
   el predicado del constraint trigger diferido
   `distribution_revisions_month_final`:
   `written_month ≥ month_bogota(clock_timestamp())`, evaluado en el
   `set constraints all immediate` con que la función cierra la idempotencia, que
   es lo último que hace (ADR-021 §3.5). Se fija así:
   - **define el mes al que pertenece la operación**: es `written_month`, y es
     válida si, en ese punto, el mes real no pasó de `written_month`;
   - **no es el instante del `commit`**: si la medianoche cae entre esa
     comprobación y el `commit` físico, la operación sigue siendo del mes en que
     se comprobó. Es la misma regla que ADR-021 §3.5 («después solo queda el
     `commit`»), escrita como definición y no como suposición de que el `commit`
     es instantáneo;
   - compara siempre con el **reloj real**, nunca con `ref` ni con `p_today`: con
     un `p_today` futuro, `written_month` es futuro y el predicado se cumple; con
     el reloj real, una medianoche dentro de la operación lo rompe y la
     transacción entera se deshace (`JT602`, el mismo error de mes cambiado).
5. **El trigger `before insert`** sigue comparando `month` con
   `month_bogota(clock_timestamp())` del momento de insertar (ADR-021 §3.5). Como
   `month ≥ written_month ≥` mes real, no choca con `ref` adelantado ni con
   `p_today`.

6. **Consecuencias del piso (N-1 de la revisión del gestor), aceptadas y
   documentadas:**
   - una raíz escrita con un `p_today` futuro deja `recorded_at` en el futuro; a
     partir de ahí, una escritura con el reloj real sobre **esa raíz** tiene
     `p_clock ≤ prev` y falla con `JT614` (R5) hasta que el reloj real alcance esa
     fecha. Por eso **cada prueba que use `p_today` usa personas
     nuevas** (Ana y Bruno de esa prueba), nunca las de otra prueba ni las del
     dataset compartido, y nunca mezcla reloj real y simulado sobre la misma raíz;
   - si el reloj real retrocede, la escritura falla con `JT614` (R5) hasta que el
     reloj supere el último `recorded_at` de la raíz: transitorio, sin escribir
     nada, con el reintento del servidor. En producción `recorded_at` nunca es
     `prev + 1 µs`, así que tampoco puede saltar al mes siguiente.
7. **Cómo se invoca el núcleo `…_at`** (I-3; ADR-021 §3.7, `[V]` 7). No hay
   precedente de `p_today` en el repositorio, así que se fija aquí:
   - los tres núcleos son `security definer` de dueño `juntia_writer`, con
     `revoke all … from public, anon, authenticated, juntia_writer,
     juntia_figures_reader` y `grant execute … to postgres`, **y nada más**. La
     función privada (definer de `juntia_writer`) los llama desde su propio
     cuerpo; para eso `juntia_writer` necesita `execute`, así que se le concede
     **solo** a él como dueño de la llamada interna. La lista exacta queda así:
     `postgres` y `juntia_writer`, nadie más;
   - la sonda de `01_privileges.test.sql` lo comprueba con
     `has_function_privilege` sobre cada núcleo: `postgres` y `juntia_writer` sí;
     `authenticated`, `anon`, `juntia_membership` y `juntia_figures_reader`, no;
   - **la llamada de prueba** va por **conexión directa** (pgTAP, y en integración
     el cliente `pg` de `tests/integration/support/`, el mismo de
     `locked-race.ts`), dentro de una transacción: `set local
     request.jwt.claims` con el `sub` de la persona y `set local role
     juntia_writer` (el rol que en producción ejecuta el cuerpo de la función
     privada; `postgres` puede tomarlo porque es miembro desde la base, como en
     `04_writer.test.sql` y `13_goals.test.sql`), y `select juntia_private.<nombre>_at(p_today, …)`. Así se ejercitan
     la identidad (`current_uid()` desde los claims) y la RLS de `juntia_writer`,
     las mismas que en producción, y no `postgres`;
   - `set local role authenticated` **no** sirve para llamar al núcleo: no tiene
     `execute`, y precisamente eso es lo que prueba la sonda;
   - ninguna Server Action ni cliente de la app lo llama nunca; una prueba
     estática (`rg "_at\("` acotado a los tres nombres en `src/`) lo comprueba.

8. **El día de las lecturas y la prueba del ciclo (F173-4).** Las escrituras
   adelantan el día con `p_today`; las lecturas no reciben ningún día. Sin más, la
   prueba leería M+1 con el reloj real, lo vería futuro y obtendría lo ejecutado
   nulo. Se resuelve así, sin ningún reloj que un cliente pueda elegir:
   - **Un solo punto del día en las lecturas.** La pantalla, el historial, los
     componentes y la proyección sacan el día **solo** de
     `juntia_private.distribution_today()`, sin parámetros (contracts/db-api.md,
     «Matriz de rol efectivo y funciones auxiliares»). La pantalla lo devuelve como
     `today` en la misma instantánea, y el dominio calcula la desactualización con
     ese `today`, nunca con el reloj del navegador: el mes en curso, el horizonte,
     lo ejecutado nulo de un mes futuro y los 90 días salen de la misma
     referencia.
   - **Una sola referencia aunque la lectura cruce la medianoche (F173-4a).**
     `distribution_today()` lee `statement_timestamp()`, el instante en que
     empezó la sentencia del cliente, y no `clock_timestamp()`: `stable` no
     asegura una sola evaluación y la instantánea MVCC no congela el reloj físico,
     así que con `clock_timestamp()` la pantalla y sus componentes podrían ver
     meses distintos si la llamada empezara a las 23:59:59,999 del último día. Con
     `statement_timestamp()`, todas las funciones anidadas de una misma llamada
     ven el mismo día. Las escrituras no cambian: sus núcleos, la restricción
     diferida y los triggers siguen con `clock_timestamp()` (puntos 1 a 5), porque
     leen el día después de esperar los bloqueos. **Prueba** (`17c`): en una sola
     sentencia, `distribution_today()` evaluada en varias funciones anidadas y
     separada por `pg_sleep` dentro de la misma sentencia devuelve siempre el día
     de `statement_timestamp()`; y la definición confirmada usa
     `statement_timestamp()`, no `clock_timestamp()` ni `now()`.
   - **En la prueba del ciclo, el día se sustituye dentro de una transacción que
     nunca se confirma.** El soporte (`tests/integration/support/distribution-cycle-clock.ts`)
     abre **una** conexión directa, hace `begin` y, cada vez que la prueba avanza
     al día simulado `D`, ejecuta `create or replace function
     juntia_private.distribution_today() … return 'D'::date` **dentro de esa
     transacción**. En la misma transacción, las escrituras van por los núcleos
     con `p_today = D` (invocación del punto 7) y las lecturas por
     `public.distribution_screen` y `public.distribution_history` con `set local
     role authenticated` y los claims de la persona. Al terminar, **siempre**
     `rollback`, también si la prueba falla; el soporte no contiene `commit` (una
     prueba estática lo busca).
   - **Por qué no repite lo que la 007 descartó.** La 007 (research R18) rechazó
     que el arnés reemplazara `today_bogota()` con `create or replace` porque, si
     una prueba no lo restauraba, `juntia-dev` se quedaba con otro reloj; y
     rechazó una tabla o un parámetro de sesión porque existirían en producción.
     Aquí no hay tabla ni parámetro, la función de producción solo lee
     `statement_timestamp()`, y la sustitución **no se puede quedar**: el DDL de
     Postgres es transaccional, las demás sesiones siguen viendo la definición
     confirmada y una conexión que se cae se deshace sola. Dos comprobaciones lo
     prueban: durante la prueba, una **segunda conexión** lee
     `pg_get_functiondef` de `distribution_today` y obtiene la expresión
     canónica; y `17c_distribution_clock.test.sql` compara la definición
     confirmada con la expresión canónica, así que una sustitución confirmada por
     error rompe el CI. La prueba corre en el proyecto serie `integration-locks`,
     para no sostener la sustitución mientras corren otras pruebas.
   - **Coherencia en todos los pasos.** Con el día `D`: la escritura usa `p_today
     = D` y su `recorded_at` tiene el piso de `D` (punto 3), así que
     `written_month = month(D)`; la resolución recibe el mes; lo ejecutado se
     calcula por mes y es nulo solo si el mes es posterior a `month(D)`; la
     pantalla devuelve `today = D`; la desactualización se calcula con ese `today`.
     Todo en una sola transacción, así que también lo ve la misma instantánea.
   - **Lo que prueba** (DS-10, pasos 4 y 5): lo ejecutado de M+1 con `D` en M+1,
     con los hechos fechados en M+1, igual al esperado escrito a mano, y nulo
     leído con `D` en M0; las asignaciones de M0 idénticas antes y después de
     todas las operaciones de M+1 y M+2; y una corrección posterior de un gasto de
     M0 que cambia lo ejecutado de M0, leído con `D` en M+1, sin cambiar sus
     asignaciones.
   - **Lo que no cubre.** Las pruebas de concurrencia (`locked-race.ts`) necesitan
     varias conexiones y transacciones confirmadas, así que **no** usan esta
     sustitución: corren con el reloj real y personas propias, como la 007.

**Prueba de la conciliación** (pgTAP con instantes fijos, porque el cruce real no
se puede fijar en CI, PR #156): `month_bogota` y el predicado final como funciones
puras, con `ref` = 23:59:59 del último día en Bogotá y comprobación a las 00:00:00
del día 1 → falla, sin revisiones, para las tres escrituras y la operación de dos
revisiones; 19:00 de Bogotá del último día (00:00 UTC del día 1) → mes de Bogotá;
`p_today` en un mes futuro → `written_month = month_bogota(recorded_at)` y el
predicado final se cumple.

**Alternativas.** (a) `recorded_at` solo del reloj real y `written_month` del
`p_today`: rompe el invariante de la copia o lo obliga a tener una excepción para
las pruebas. (b) Una tabla de reloj de pruebas: la 007 la descartó (research R18
de la 007) y el ADR fija el núcleo `…_at`.

## R7 · El cursor del historial: orden total y desempate completo

**El problema.** ADR-021 §4.7 ordena por `recorded_at` y desempata por fuente,
«con un orden fijo», sin fijarlo; y entre fuentes puede haber empates exactos.

**Decisión.**

- **Fuentes del historial de Nosotros de la pareja `g`** y su **rango fijo**:
  `0` = la raíz de Nosotros de `g`; `1` y `2` = los dos integrantes de `g`,
  ordenados por `user_id` ascendente. El rango se calcula en el servidor en cada
  llamada; no depende de quién llama, así que Ana y Bruno ven el mismo orden. El
  historial de Yo tiene una sola fuente, de rango `0`.
- **Clave de una entrada:** `(recorded_at, rango)`. Es **única** en el historial:
  dentro de una fuente, `recorded_at` es estrictamente creciente (R5), y entre
  fuentes desempata el rango. Una entrada es una **operación** (las dos revisiones
  de «Desde este mes» son una sola entrada, con el mismo `recorded_at`).
- **Orden total de presentación:** `recorded_at` descendente, y a igual
  `recorded_at`, `rango` ascendente. «Anterior» en ese orden significa
  `(r < R) o (r = R y rango > S)`.
- **Cursor**: opaco para la interfaz, en base64url de un JSON versionado
  `{"v":1,"k":[[r0,s0],[r1,s1],[r2,s2]]}` con **una clave por fuente**, cada una
  una pareja `(recorded_at en µs desde la época, rango de desempate)`:
  - si la fuente aportó entradas a la página, su clave es la de **su entrada más
    vieja** de la página;
  - si no aportó, su clave es la de **la entrada más vieja de la página** (que es
    de otra fuente), con el rango de esa entrada.
  La página siguiente pide, de cada fuente, solo las entradas **estrictamente
  anteriores** a su clave en el orden total, y mezcla con el mismo orden.
- **Por qué no se repite ni se pierde nada**, con empates incluidos:
  - una fuente que aportó: la siguiente página empieza justo después de su última
    entrada vista (su clave es única);
  - una fuente que no aportó: todas sus entradas que ya existían eran anteriores a
    la más vieja de la página (si no, la mezcla las habría incluido), así que
    pedir «anteriores a esa clave», con el desempate por rango, no salta ninguna;
  - una entrada que se confirma tarde (R5: tomó su instante bajo el bloqueo, antes
    de que se leyera la página) es posterior a todas las de su fuente ya
    existentes: o cae en una página siguiente, en su sitio, o es más nueva que la
    clave de su fuente y la detectan las claves de «lo nuevo» (abajo). Es el caso
    de ADR-021 §4.7.
- **Lo nuevo desde que se abrió:** la primera página devuelve además
  `newest`, la clave más nueva **de cada fuente** (o nula si no tiene entradas).
  La interfaz vuelve a pedir la primera página y compara: hay algo nuevo si alguna
  clave nueva es mayor que la anterior de su fuente.
- **Nada privado en el cursor:** solo `recorded_at` de entradas visibles y rangos
  `0`–`2`. Sin `seq`, `part`, `op`, identificadores de revisión ni la `version`
  de Yo. Una operación de Yo sin `changes_figure` no es entrada y no mueve ninguna
  clave. `user_id` no viaja: el rango se recalcula en el servidor.
- **Validación completa** (menor de la ronda 1 de GPT). Falla con `JT611`, sin
  leer nada, si:
  - el texto pasa de 512 caracteres o no es base64url sin relleno;
  - el JSON no es un objeto con **exactamente** las claves `v` y `k`, o `v` no es
    el entero `1`;
  - `k` no es una lista con **exactamente** tantas claves como fuentes tiene el
    contexto (3 en `us`, 1 en `me`): un cursor de Nosotros usado en Yo, o al
    revés, falla;
  - alguna clave no es una lista de dos enteros (sin decimales, sin texto, sin
    nulos), el primero entre 0 y el máximo de `bigint` y el segundo un rango del
    contexto (0 a 2 en `us`, 0 en `me`).
  No se exige que la clave de una fuente sea anterior a su `newest`: una fuente
  que no aportó a la página lleva la clave de la entrada más vieja de la página,
  que puede ser posterior a todas las suyas.
  Un cursor bien formado pero arbitrario solo puede pedir entradas que quien
  llama ya puede ver: no lleva identidades, y la pareja y los rangos los recalcula
  el servidor. `p_limit` fuera de 1 a 50 también da `JT611`.
- **Tamaño de página:** 20 entradas por defecto, máximo 50.

**Pruebas.** Las de ADR-021 §8, «Historial paginado», más dos de empate: una
entrada de Nosotros y un cambio de cifra con el **mismo** `recorded_at` (insertados
como dueño en pgTAP) aparecen una vez cada uno, en el orden `(r, rango)`, con el
corte de página justo entre ellos y justo después de ellos. **Un cambio de cifra
que no sube la versión** (34.20; menor de la ronda 1 de GPT): Bruno abre el
historial de Nosotros (primera página y `newest`); Ana cambia su cifra desde su
Yo; la `version` de Nosotros no cambia, la nueva primera página trae el cambio
arriba y la `newest` de la fuente de Ana es mayor, así que «hay algo nuevo» sale
sin la versión; y la página siguiente con el cursor viejo no lo repite ni pierde
nada. **Validación del cursor:** un caso por cada regla de arriba (texto largo,
base64 con relleno, claves de más o de menos, `v = 2`, decimales, nulos, rango 3,
rango 1 en `me`, cursor de `us` en `me`, `p_limit` 0 y 51), todos `JT611` sin
leer filas.

**Alternativa.** Un cursor de un solo valor (la clave de la última entrada
devuelta). Descartada: una confirmación tardía de otra fuente con un
`recorded_at` anterior a ese valor se perdería, que es lo que el GO de GPT
(F172-5a) pidió evitar.

## R8 · Forma canónica de los tramos del historial común

**El problema.** El historial de Nosotros muestra, por cada operación de Yo con
`changes_figure`, los **tramos de meses** cuya cifra cambió (ADR-021 §2.3). La
forma de partirlos no puede dejar ver dónde empiezan o terminan las revisiones
privadas.

**Decisión.** Los tramos son **una función de las dos proyecciones y de nada
más**:

1. Sea `P_antes(m)` la cifra que regía el mes `m` para la pareja `g` antes de la
   operación (con las filas de `seq < k` de esa persona) y `P_después(m)` la de
   después (`seq ≤ k`), cada una un importe o «no indicó» (`null`), resueltas con
   la regla de §3.2 y la proyección de §2.3.
2. El dominio de meses es `[written_month, ∞)`: ninguna operación cambia un mes
   anterior al de referencia (ADR-021 §3.5).
3. Las dos proyecciones son constantes a partir de
   `M* = máx(written_month, último mes con ajuste de esa persona, mes de su última
   vigente) + 1`; se evalúan mes a mes hasta `M*`, y el valor de `M*` vale para
   todo lo que sigue.
4. **Cambio** en `m` si `P_antes(m) ≠ P_después(m)` (con `null` distinto de
   cualquier importe, también de `0`, C-3).
5. **Tramo:** cada racha **maximal** de meses consecutivos con cambio y con el
   **mismo par** `(antes, después)`. Dos meses contiguos con el mismo par van
   siempre en el mismo tramo, vengan de una revisión o de otra; un tramo se corta
   solo donde cambia el par o donde deja de haber cambio.
6. El último tramo es **abierto** («de agosto en adelante») si contiene `M*`.
7. **Forma:** lista ordenada por mes de inicio de
   `{desde: 'AAAA-MM', hasta: 'AAAA-MM' | null, antes: texto | null, después: texto | null}`,
   con importes como texto en pesos enteros, como el resto de la API.
8. `changes_figure` es verdadero si y solo si la lista no está vacía, y lo calcula
   **el mismo algoritmo, verificado por equivalencia** (errata del PR A, decidida por el gestor: dos copias en línea, en la escritura y en la proyección, entre las anclas `-- @twin: distribution_spans` y `-- @twin-end`, que `17d` compara con los casos de abajo y con un conjunto generado con semilla fija) bajo el bloqueo de la escritura (ADR-021 §2.3); la lectura
   del historial vuelve a calcular la lista con ella.

**Por qué no revela fronteras privadas.** Un corte entre tramos solo aparece
donde cambia `antes` o `después`, y los dos valores por mes ya son visibles en
Nosotros (ADR-021 §5.2, punto 1). Dos revisiones privadas distintas que dan la
misma cifra se funden en un tramo; una revisión privada que no cambia la cifra no
corta nada. Un ajuste que enmascara una vigente no aparece en su mes (el par es
igual).

**Pruebas** (dominio y pgTAP con el mismo caso): (a) una vigente de Ana que pasa
de $300.000 a $400.000 con un ajuste de julio a $300.000: dos tramos, «del mes en
curso a junio» y «de agosto en adelante», sin julio; (b) dos ajustes contiguos
(julio y agosto) con la misma cifra nueva: **un** tramo «julio–agosto»; (c) el
mismo cambio con los ajustes escritos en operaciones distintas: tramos
idénticos; (d) una vigente que solo cambia más allá del horizonte: un tramo
abierto que empieza en el mes 13 o después; (e) un cambio que solo toca la base o
un destino privado: lista vacía, `changes_figure` falso, ninguna entrada; (f)
`$0` frente a «no indicó»: cambio.

**Alternativa.** Un tramo por revisión afectada. Descartada: deja ver cuántas
revisiones privadas hay y dónde empiezan, contra ADR-021 §5.2.

## R9 · Autorización propia de cada componente con `execute` concedido

**El problema.** Las dos lecturas expuestas son `security invoker`, así que
`authenticated` necesita `execute` sobre los tres componentes de
`juntia_private` (ADR-021 §6.6). Cualquiera con sesión puede llamarlos
directamente: no pueden fiarse de que los llame la pantalla.

**Decisión.** Cada componente se autoriza solo, con estas reglas:

1. **Sin parámetros de identidad.** Ningún componente recibe `user_id` ni
   `group_id`. La persona sale de `(select auth.uid())` en los componentes invoker
   (como las lecturas de la 007; `authenticated` no tiene `execute` sobre
   `current_uid()`, F173-2) y de `current_uid()` en la proyección definer; nula →
   `JT605`. El día y el mes, de `distribution_today()` (contracts/db-api.md,
   «Matriz de rol efectivo y funciones auxiliares»); la pareja, de su pertenencia **activa** a una pareja **activa**.
2. **Contexto cerrado.** `p_context` solo admite `me` o `us`; otro valor falla
   con `JT611`. En `us` sin pareja activa, el componente responde **igual que una
   distribución inexistente** (ADR-021 §5.4, errores).
3. **Filtros explícitos** de propiedad o de pareja en cada consulta, además de la
   RLS (ADR-021 §4.7).
4. **`distribution_effective(p_context, p_month)`**: devuelve la revisión que
   rige `p_month` en la raíz de quien llama para ese contexto. `p_month` debe ser
   el primer día de un mes (`JT611` si no).
5. **`distribution_executed(p_context, p_month, p_revision_id)`**: clasifica los
   hechos de quien llama (en `me`) o de su pareja (en `us`) con las marcas y la
   cifra de lo común **de la revisión que recibe**, que tiene que ser de la raíz de
   quien llama en ese contexto; si no lo es, responde como inexistente. Con
   `p_revision_id` nulo clasifica sin marcas y sin «Lo de Nosotros» (lo usa la
   prueba de Σ en meses sin distribución). **Un mes posterior al en curso
   devuelve nulo** (FR-056), también si lo llama otro que la pantalla. Recibir la
   revisión, y no la lista de marcas, impide que quien llama invente marcas y
   ata la clasificación a una revisión que existe.
6. **`distribution_figures(p_from, p_to, p_bounds, p_limit)`** (la proyección,
   definer de `juntia_figures_reader`): siempre para la pareja activa de quien
   llama (miembro activo de un grupo con `groups.status = 'active'`; una pareja
   provisional **no** cuenta, M-7); sin pareja activa, vacía. **Rango (M-3):**
   `p_from ≤ p_to`, como mucho 25 meses por llamada (`JT611` si no), y **`p_to ≤
   mes en curso + 12`**: un `p_to` más allá del horizonte falla con `JT604` (el
   detalle lleva el último mes), así que ni llamándola directamente se ve la cifra
   de nadie más allá del horizonte (ADR-021 §5.2, punto 1). Los meses pasados se
   admiten: su cifra es visible por diseño. Su política le deja ver solo las filas
   de quien llama y de los integrantes de su pareja activa (ADR-021 §2.3), con los
   permisos exactos de [contracts/db-api.md](contracts/db-api.md),
   «Privilegios».
7. **`distribution_screen` y `distribution_effective` fuera del horizonte
   (M-3):** un `p_month` posterior al mes en curso + 12 falla con `JT604` y el
   último mes en el detalle, igual que las escrituras. La pantalla no deja navegar
   más allá (US6.5), así que solo una llamada directa lo encuentra. Un mes pasado
   se lee normalmente (FR-054). El historial común es otra cosa: un cambio que
   solo afecta a meses posteriores al horizonte **sí** aparece como tramo (R8, caso
   d), porque así lo fijan ADR-021 §2.3 y §8 («una vigente que cambia la cifra solo
   más allá del horizonte»). El límite de `p_to` no lo cambia: lo que la
   proyección paginada de cambios (`p_bounds`, `p_limit`) devuelve son tramos, no
   cifras por mes.
8. **Identidad y rango de los dos integrantes (F173-2).** La proyección no
   enumera la pareja: devuelve solo pares `(user_id, mes)` con importe, de quien
   llama y de su pareja actual; la capa invoker lee la membresía autorizada
   (`group_members` con las políticas de P0), fija los dos integrantes, «yo» y
   «pareja» y el rango de R7, y completa con nulo lo que la proyección no trae.
   Detalle, política y casos vacío, ausencia y cero en contracts/db-api.md, «La
   identidad y el rango de los dos integrantes».

**Pruebas** (pgTAP, `17b_distribution_privacy.test.sql`): con `execute`
concedido, Ana, Bruno y Carla (tercera cuenta) llaman **directamente** a los tres
componentes, con cada contexto, con una revisión de otro, con un mes futuro, con
un contexto inválido y sin pareja. Ninguna llamada devuelve nada que no
devolvería la pantalla de quien llama; la de Carla sobre Nosotros de Ana y Bruno
responde igual que una inexistente; la proyección nunca devuelve `seq`, `kind`,
`part`, `revision_id`, `written_on` ni filas sin cambio. Además: un `p_to` o un
`p_month` más allá del horizonte da `JT604` (M-3); **una pareja provisional**
(Ana con un grupo `provisional` y su fila `active`, antes de que Bruno acepte) no
ve ninguna cifra ni puede declarar una (`JT608`) (M-7, 34.19); y **FR-112**: Bruno
no puede escribir la cifra de Ana por ninguna vía (ni con `insert` directo, ni con
una escritura de Nosotros, ni con una de su propio Yo que nombre a Ana), y la fila
de Ana solo cambia con una escritura del Yo de Ana.

**Alternativa.** Quitar `execute` de los componentes y hacer las lecturas
expuestas `security definer`. Descartada: ADR-021 fija lecturas invoker con la RLS
como defensa adicional (§4.7, §6.6) y la proyección como única puerta definer.

## R10 · La medición temporal de privacidad (`[V]` 8)

**El problema.** ADR-021 §5.4 acepta una dependencia pequeña: la proyección lee
`distribution_shared_figures`, que tiene una fila por revisión de Yo, así que su
tiempo puede crecer con el número de revisiones de la otra persona. Pide medirla
con condiciones, repeticiones, estadística y umbral explícitos.

**Decisión: el protocolo.** Lo que puede variar sin decisión queda fijado aquí.
**Alcance revisado de F-1 (decisión 34.25 del maestro; veredicto de GPT sobre
#175, opción 2):** la medición es **solo en caliente**. La medición en frío (las
1.200 medidas de conexión nueva y sus cuatro comparaciones, antes en los puntos 6,
8 y 9) queda **diferida y expresamente no ejecutada**, como riesgo residual
aceptado por los fundadores; se recupera antes de abrir Juntia a terceros o de
ampliar materialmente el modelo de amenazas. No se sustituye por ningún otro
transporte ni se simula. Todo lo demás de este protocolo se conserva.
**Cuándo** se mide lo respondieron los fundadores (F-1, «1.ª tarea del PR A»): es
la primera tarea bloqueante del PR A, y el PR A no pasa de las migraciones y la
proyección hasta que pase.

**Qué se mide (I-2 de la revisión del gestor).** La proyección la llaman la
pantalla **y** el historial de Nosotros (ADR-021 §4.7, §5.4), y R8, punto 8,
recalcula los tramos de cada cambio con las filas de `seq < k`, así que las filas
leídas del historial pueden depender de cuántas revisiones privadas haya antes de
cada cambio. Se miden **cuatro lecturas**, todas como Bruno:

- **L1** · `distribution_figures(p_from, p_to)` sin límites: las cifras por mes de
  la pantalla (13 meses, del mes en curso al horizonte);
- **L2** · `distribution_figures(p_from, p_to, p_bounds, p_limit)`: los cambios de
  cifra paginados, **todas las páginas** con `p_limit = 20`, encadenando los
  límites;
- **L3** · `distribution_screen('us', m)`;
- **L4** · `distribution_history('us')`, **todas las páginas** (cada medida es el
  recorrido completo, de la primera a la última página).

1. **Primero, la estructura** (determinista, decide sola si falla). Para L1 a L4,
   en «pocas» y en «muchas», con la sesión de Bruno, se obtiene **el plan de cada
   sentencia interna**, no solo el de la llamada (un `explain` de la llamada solo
   muestra un `Function Scan`):
   - **Planes internos:** `load 'auto_explain'` en la sesión, con
     `auto_explain.log_min_duration = 0`, `log_analyze`, `log_buffers`,
     `log_nested_statements = on`, `log_format = json` y `log_level = notice`, así
     que el plan de cada sentencia anidada (componentes, proyección y sus
     subconsultas) llega al cliente como aviso y se guarda. Si `juntia-dev` no
     permite cargar el módulo, el plan B queda fijado ya: el script lee el cuerpo
     de cada función con `pg_get_functiondef` (las de `begin atomic` son una sola
     sentencia) y corre `explain (analyze, buffers, format json)` de esa sentencia
     con los parámetros de la llamada como literales, con el mismo rol y los
     mismos claims, recorriendo las funciones que llama.
   - **Filas examinadas:** por cada nodo que lee una tabla de la distribución,
     `Actual Rows × Actual Loops` más `Rows Removed by Filter` y `Rows Removed by
     Index Recheck`. Como control independiente de los planes, la diferencia de
     `pg_stat_xact_user_tables` (`seq_tup_read`, `idx_tup_fetch`, `seq_scan`,
     `idx_scan`) de cada tabla antes y después de la llamada, en la misma
     transacción: cuenta también lo que leen las funciones anidadas.
   - **Bucles:** `Actual Loops` de cada nodo sobre `distribution_shared_figures`
     y de cada `SubPlan`; tienen que depender solo de los meses pedidos y del
     número de cambios de cifra.
   - **Criterio:** las filas examinadas y los bucles sobre
     `distribution_shared_figures` son **iguales** en «muchas» y en «pocas» (los
     dos tienen los mismos meses y los mismos cambios de cifra); de las otras
     cuatro tablas de Yo, **cero** en los dos. En L2 y L4, el recálculo de tramos
     con `seq < k` (R8, punto 8) lee, por cada cambio, solo las filas que rigen
     cada mes antes y después de `k` (índice `(user_id, kind, month, seq,
     part)`), no todas las de `seq < k`. Si algo difiere, falla, sin mirar
     tiempos.
   - **Criterio ampliado (falla 1 de T018; veredicto de GPT sobre `bdbf092`).**
     También son iguales, nodo a nodo, las filas devueltas por cada nodo sobre las
     cinco tablas; el número de planes internos y su correspondencia (los mismos,
     en el mismo orden y con la misma forma); los bucles; y los contadores de las
     cinco tablas. Ningún `Seq Scan` sobre ellas: cada acceso va por índice. Las
     cinco lecturas llevan `set enable_seqscan = off` como atributo de función
     (errata B1 de contracts/db-api.md), pero la evidencia son los planes, no el
     atributo; y la proyección resuelve a quien llama y a la persona de
     `active_partner_id()` (errata A1), sin recorrer la tabla de la cifra. La
     trampa de accesos a Yo (O175-1, ii) corre aparte de los planes normales y
     lleva un control positivo en cada una de las cuatro tablas vigiladas.
   - **Criterio revisado (opción 3; veredicto de GPT sobre `caf3e5b`, D7;
     ratificada por los fundadores el 10 de diciembre de 2026 (Alejandro, en nombre de ambos: «Sí, ambos ratificamos»)).** Decisión posterior a las revalidaciones 1 a 3, que siguen siendo
     FAIL. Lo observado: con la proyección acotada, cada operación de Yo deja una
     fila en `distribution_shared_figures` (ADR-021 §2.3), así que las sondas de
     una fila que busca el recálculo encuentran o no su fila según los datos de Ana,
     y la política del lector solo evalúa su segundo brazo (`active_partner_id()`)
     cuando una sentencia llega a una fila de Ana. **Se conserva íntegro**: cero
     accesos a las cuatro tablas de Yo; planes normales y trampa por separado; los
     cuatro controles positivos; roles efectivos, RLS, dueños, atributos y
     privilegios; ningún `Seq Scan` ni recorrido de índice sin condición; ningún
     timeout ni aviso truncado; L3 idéntica; filas, bucles y contadores iguales en
     las otras cuatro tablas. **Solo se admite**, sobre
     `distribution_shared_figures`: (a) que varíen las filas examinadas y devueltas
     de una **sonda acotada** (`Index Scan` o `Index Only Scan` con `user_id`,
     `kind` y mes en la condición de índice, a lo sumo una fila examinada por bucle
     en las dos parejas, la misma condición normalizada y los mismos bucles), y que
     varíe `idx_tup_fetch` con el mismo `idx_scan` y cero recorridos
     secuenciales; toda sonda del recálculo de un mes fijo (ajuste, retirada o
     vigente) conserva `seq < k` o `seq <= k` **en su condición de índice**, en el
     plan ejecutado; la del último mes con vigente anterior a `wm` no lo necesita
     (toda vigente de un mes anterior al de `k` es anterior a `k`) y lee una fila;
     cualquier nodo que examine más de una fila por bucle es igual en las dos; y
     ninguna sonda se evalúa solo a veces: los bucles de cada `InitPlan` y `SubPlan`
     que no son del lector son iguales; (b) que varíe el número de planes anidados
     **solo** por el InitPlan perezoso de la política del lector: con
     `auto_explain.log_verbose`, las sentencias de `active_partner_id()` (A) y los
     cuerpos de `current_uid()` (R) se separan del resto, que tiene que coincidir en
     número, orden y forma; y, con E y U los InitPlan de `active_partner_id()` y de
     `current_uid()` que se ejecutaron, ΔA = ΔE, ΔU = ΔE y ΔR = ΔU + 2·ΔA entre
     «pocas» y «muchas» (cada `active_partner_id()` llama dos veces a
     `current_uid()`). Cualquier diferencia no atribuida así **bloquea**. (c) Los
     resultados públicos de L1 a L4 (todas las páginas) son iguales entre «pocas» y
     «muchas», normalizando solo identidades, identificadores, instantes y cursores
     que necesariamente difieren. `measure.mjs` implementa el criterio en
     `compareCells`, con controles negativos en `stats.test.ts` (recorrido no
     acotado, sonda sin límite de secuencia, sonda que examina más de una fila,
     sonda que solo corre a veces, sentencia no auxiliar de más, llamada auxiliar
     no conciliada, diferencia en otra tabla, en la trampa o en los resultados).
     Tras la revalidación 4 (FAIL por `idx_scan`: una sonda con clave nula que el
     btree descarta sin bajar por el índice), cada sonda sobre la cifra tiene que
     bajar por el índice en cada bucle: al menos un bloque leído por bucle, en las
     dos parejas. Es otro control negativo; no relaja nada.
   - **Decisión 34.26 (aceptada por los fundadores el 10 de diciembre de 2026,
     «Sí, ambos aceptamos»; veredicto de GPT sobre `6ae9440`).** Tras el primer intento de T019 (preflight fallido; no
     medido; cero muestras, en `evidence/f1/t019-preflight-1/`), pasan a
     **diagnóstico no bloqueante solo**: la igualdad exacta de la forma de los
     planes internos, la del número de planes anidados y las ecuaciones de
     conciliación de (b). Se siguen capturando, comparando y guardando. Nada más
     cambia, y nada se reinterpreta. `compareCells` lo aplica en tres capas, que
     se ejecutan siempre, sin retornos anticipados:
     (1) **validación de cada celda, con todos sus planes**, difieran o no la forma,
     los nodos o el número de sentencias: planes completos, sin truncados y con un
     aviso por plan; trampa a cero; `enable_seqscan` en `on`; ningún `Seq
     Scan` ni índice sin condición; ninguna relación fuera del inventario de la
     revalidación 5; el InitPlan de `active_partner_id()` solo dentro de
     sentencias sobre la cifra; y **cada acceso a la cifra, uno por uno**, aunque
     las dos parejas den lo mismo (F175-26-2): por índice, fijado por `user_id`
     o `revision_id`, con los límites de secuencia del recálculo, al menos un
     bloque por bucle y, si es una sonda de existencia o de resolución de la
     vigente, del ajuste o de la retirada de un mes (clase i: `kind` y mes en la
     condición de índice), a lo sumo una fila examinada por bucle. Las consultas
     de varios cambios de cifra (clase ii) pueden devolver varias filas, con su
     condición de índice y sus límites;
     (2) **comparaciones bloqueantes entre las parejas, sin depender del árbol**:
     los contadores de las cuatro tablas de Yo, iguales; en la cifra, el mismo
     `idx_scan`, sin recorridos secuenciales; los mismos accesos (índice,
     condición normalizada, bucles, filas y filas examinadas) a las cuatro tablas
     de Yo, como multiconjunto; cada condición de sonda con los mismos bucles
     (ninguna se evalúa solo a veces); la clase ii con las mismas filas devueltas
     y examinadas; las mismas sentencias, por su texto normalizado (ninguna
     desconocida); L3 sin variación en la cifra; y los resultados públicos,
     siempre;
     (3) **diagnóstico de 34.26**: la forma y el número de planes, la conciliación
     de (b) y, cuando los árboles coinciden, la comparación nodo a nodo.
     **Limitaciones**: `Actual Rows`, `Actual Loops`, los bloques y los
     contadores agregados son lo que informa el ejecutor (`Actual Rows` es un
     promedio por bucle, redondeado), no una garantía física absoluta. La igualdad
     de `idx_scan` es un criterio operativo: no se afirma que equivalga al número
     lógico de sondas con cualquier estrategia.
     **Huella en dos partes** (F175-26-3; T022): A, la identidad del candidato, y
     B, el entorno estadístico, con el ANALYZE explícito tras la siembra. Si B
     cambia antes de muestrear, se recomprueba la estructura; si cambia durante la
     corrida, se conservan todas las muestras y se documenta, sin anular ni
     repetir. Las dudas se resuelven antes de T022.
2. **Datos (DS-9, F173-5: varias páginas de verdad).** Tres parejas ficticias en
   la misma base, **idénticas** salvo en el Yo de su primera integrante:
   - **«pocas»:** 50 operaciones de Yo de Ana, **45 con cambio de cifra** y 5
     privadas;
   - **«pocas′»:** copia exacta de «pocas», con otras personas (control A/A);
   - **«muchas»:** 1.000 operaciones de Yo de Ana, **los mismos 45 cambios de
     cifra en el mismo orden**, con 955 operaciones privadas **intercaladas**
     (21 o 22 antes de cada cambio, y el resto después del último), solo de base,
     destinos, marcas y ajustes en los 13 meses.
   - En las tres, Bruno tiene **5 cambios de cifra** propios y Nosotros tiene **30
     operaciones**. Con `p_limit = 20`, L2 recorre 50 cambios en **3 páginas** y L4
     recorre 80 entradas en **4 páginas**, con cortes de página entre fuentes
     distintas.
   - Volumen de hechos de dinero: el D-8 de la 007
     ([contracts/dataset.md](contracts/dataset.md), DS-9).
3. **Dónde.** En `juntia-dev`, con las reglas P1–P8 (candado, un solo agente), y
   nunca en producción. El CI no sirve para tiempos finos.
4. **Carga y caché («en caliente»).** Una sola conexión, sin otra carga del
   agente; `vacuum analyze` de las cinco tablas antes de empezar; **20 llamadas de
   calentamiento** descartadas por pareja y lectura.
5. **Repeticiones, en dos bloques que no comparten ninguna medida** (F173-5a).
   - **Bloque de calibración (C):** **1.000 medidas en caliente** de «pocas» y
     de «pocas′» por lectura, intercaladas al azar con una semilla fija y
     anotada. Solo sirve para fijar los márgenes (punto 9).
   - **Bloque de validación (V):** después, **1.000 medidas en caliente nuevas**
     de «pocas», «pocas′» y «muchas» por lectura, intercaladas al azar con
     **otra** semilla fija y anotada, para que la deriva del servidor afecte por
     igual a las tres. Solo sirve para las pruebas TOST (punto 8), con los
     márgenes ya fijados por C.
   - Ninguna medida de C entra en V ni al revés. Los dos bloques comparten
     servidor, datos y configuración (es lo que se quiere medir), así que son
     independientes **como muestras**, no como entornos. 1.000 y no 200: con 200,
     el p95 depende de 10 observaciones y es inestable.
   - **Totales:** C son 2 parejas × 4 lecturas × 1.000 = **8.000** medidas; V,
     3 × 4 × 1.000 = **12.000**; **20.000 analizadas**, más **400 de
     calentamiento** (20 por pareja y lectura en cada bloque) que no se analizan.
6. **Corrida en frío: diferida (34.25).** El protocolo anterior añadía 60 medidas
   en frío por pareja y lectura en cada bloque (1.200 en total), cada una la
   primera llamada de una conexión nueva por la conexión directa de `juntia-dev`.
   Esa conexión solo tiene dirección IPv6 y la red de los fundadores no tiene
   salida IPv6; no se contrata la dirección IPv4 ni se buscan otros transportes, y
   el pooler (Supavisor) no sirve para simular backends nuevos. **No se ejecuta,
   no se simula y no se informa ningún resultado en frío.** Tampoco se puede
   vaciar el `shared_buffers` de un proyecto alojado; los dos son límites
   anotados de la medición.
7. **Qué se mide.** El tiempo **de servidor**: un `do` que toma
   `clock_timestamp()` antes y después de un `perform` de la lectura (en L2 y L4,
   del recorrido completo de páginas), con la sesión de Bruno simulada (`set local
   role authenticated` y sus claims), para no medir la red. Se guardan todas las
   cifras.
8. **Estadística: equivalencia bilateral (TOST, F173-5).** Lo que se quiere
   demostrar es que «muchas» **no se distingue** de «pocas», en ningún sentido:
   una lectura que se volviera mucho más **rápida** con muchas revisiones también
   revelaría información. Por eso no basta con probar que no es más lenta.
   - **Márgenes, fijados antes de medir** (punto 9): `±T_med` para la mediana y
     `±T_p95` para el p95 de cada lectura en caliente.
   - **Calibración A/A, conservando las identidades** (F173-5). Las medidas de
     «pocas» y de «pocas′» **no se juntan ni se reparten al azar**: eso borraría
     las diferencias sistemáticas entre dos parejas distintas (dónde caen sus
     filas, sus `user_id` en los índices), que también existen entre «pocas» y
     «muchas» sin que las cause el número de revisiones. Se calcula
     `Δ_AA = estadístico(pocas′) − estadístico(pocas)` con **bootstrap
     estratificado por pareja** (10.000 remuestreos, cada pareja con sus propias
     medidas), y `ruido` es el **percentil 97,5 de |Δ_AA|** en esos remuestreos:
     incluye la diferencia sistemática y la variación del muestreo. **Se calcula
     solo con el bloque C** (F173-5a).
   - **La prueba A/B**, solo con el bloque V: para cada lectura y estadístico,
     `Δ = estadístico(muchas) − estadístico(pocas)`, con 10.000 remuestreos
     bootstrap estratificados por pareja. TOST con dos hipótesis nulas,
     `H0⁺: Δ ≥ +T` y `H0⁻: Δ ≤ −T`; el p-valor bootstrap de cada una es la
     proporción de remuestreos que no la contradicen, y el p-valor de la
     comparación es el **mayor** de los dos. Equivale a exigir que el intervalo
     bootstrap al 90 % de `Δ` quede **entero dentro de `(−T, +T)`**.
   - **Control A/A, con muestras que no fijaron el margen** (F173-5a): el TOST de
     «pocas′» frente a «pocas» **del bloque V**, con los márgenes fijados por C,
     tiene que pasar, con su propio Holm sobre sus **8** comparaciones. Como V no
     comparte ninguna medida con C, el control es independiente de la calibración
     y puede fallar de verdad: comprueba que el margen fijado en C basta para que
     dos parejas iguales no se distingan en una muestra nueva. Si no pasa, la
     medición queda **inconclusa** (punto 10).
   - **Familias y corrección:** 4 lecturas × 2 estadísticos = **8 comparaciones**
     A/A de validación y, por separado, **8 comparaciones** A/B. **Holm** a
     α = 0,05 sobre los p-valores TOST de cada una de las dos familias. (La familia
     de 4 en frío queda diferida, 34.25.)
9. **Márgenes «dentro del ruido».** Para cada lectura:
   - `T_med = máx(ruido_med, 0,05 · mediana(pocas))` y
     `T_p95 = máx(ruido_p95, 0,05 · p95(pocas))` (piso del **5 %**);
   - `ruido` sale del bloque C y la mediana y el p95 de «pocas» del piso, también
     de C: el margen queda fijado **antes** de mirar V;
   - **techo** (F173-5a): el margen no crece sin límite. Si en alguna lectura
     `ruido_med` o `ruido_p95` pasa del **20 %** del estadístico de «pocas»
     (techo), la medición es
     **inconclusa** (punto 10) y no se calcula ningún margen con ese ruido. Con más
     ruido que eso, «equivalente» admitiría diferencias que una persona podría ver
     repitiendo la lectura. El techo también se fija antes de medir (el piso y
     el techo en frío, 10 % y 30 %, quedan diferidos con la medición en frío, 34.25);
   - **pasa** si, tras Holm, se rechazan las dos nulas de las 8 comparaciones
     A/B. **El piso es relativo** (5 % de la
     propia lectura) y no absolutos: un piso absoluto escondería que una lectura
     de 0,5 ms se duplica o se reduce a la mitad. Son elecciones del Plan,
     fijadas **antes** de mirar datos y que no se ajustan después: quien intentara
     inferir el Yo de la otra persona por tiempos lo haría desde el navegador, a
     través de la red entre Vercel y Supabase y del render, y una diferencia de
     servidor de ese tamaño queda muy por debajo de esa variación. Si la
     calibración A/A da un ruido mayor que el piso y menor que el techo, manda el
     ruido.
   - **El instante visible no deja ver nada.** El historial muestra el
     `recorded_at` de los cambios de cifra; desde F173-5 ese instante es siempre
     una lectura real del reloj y nunca `prev + 1 µs` de una operación privada
     (R5), así que tampoco el contenido de una entrada depende del número de
     operaciones privadas. La prueba de integración de R5 lo comprueba en DS-6.
10. **Tres resultados, no dos** (F173-5a):
    - **pasa:** la estructura cumple, el ruido de C no pasa del techo, el control
      A/A de V pasa (sus 8 comparaciones, tras Holm) y las 8 comparaciones A/B de V
      pasan tras Holm;
    - **falla:** la estructura no cumple, o alguna comparación A/B no pasa con un
      control A/A que sí pasa. Se detiene el PR A y se plantea a los fundadores,
      como dice ADR-021 §5.4;
    - **inconclusa:** el ruido de C pasa del techo, o el control A/A de V no pasa.
      No es un pase: F-1 sigue bloqueando. Se permite **una** repetición completa
      (C y V nuevos, con semillas nuevas anotadas antes de empezar, en otra franja
      horaria de `juntia-dev`), y se anotan las dos corridas. Si la repetición
      también es inconclusa, se detiene el PR A y se plantea a los fundadores,
      igual que un fallo.
    No se relaja ningún margen, piso ni techo para pasar, ni se repite una corrida
    que falló.
11. **Evidencia.** El script de la medición (en `tests/perf/`, fuera de las
    suites del CI), las cifras crudas, la semilla, los planes internos y los
    contadores de `pg_stat_xact_user_tables`, los márgenes calculados con el bloque C, las 8 comparaciones TOST A/A del bloque V, las 8
    comparaciones A/B con su p-valor ajustado, la nota de la medición en frío diferida (34.25) y el HEAD van al PR A y a `evidence.md` del cierre; no
    se cuentan como evidencia de CI.

**Rendimiento de lo ejecutado** (`[V]` 8, primera parte). Con el volumen D-8 en
`juntia-dev`, `distribution_screen` en Yo y en Nosotros. §15.7 no fija un umbral
de lectura de servidor; los que aplican son **CLS = 0** en la carga de la ruta y
**INP < 200 ms** al guardar (se miden en el PR B). Como **alerta temprana del
Plan, no como umbral**, se anota el p95 de servidor de la pantalla; si pasa de
300 ms, se ajusta la consulta sin cambiar su contrato (ADR-021 §4.7) antes del PR
B.

**Alternativa.** Medir solo tiempos de punta a punta desde el cliente.
Descartada: la red de `juntia-dev` mete más ruido que la diferencia que se busca.

## R11 · Restauración con los dos módulos y los dos caminos

**Decisión.** Sigue ADR-021 §7.4 sin cambiar nada de Recurrentes ni de P0:

- **Orden de tablas** en `scripts/order-restore-data.mjs`: `distributions`,
  `distribution_revisions`, `distribution_allocations`,
  `distribution_provision_marks`, `distribution_shared_figures`, después de
  `groups`, `group_members` y `savings_goals` (sus claves foráneas) y antes de
  `audit_events`. No dependen de las tablas de Recurrentes ni al revés: van después
  de ellas para no mover ningún rango existente.
- **Composición de protocolos.** El ordenador emite los de los módulos presentes,
  anidados: inicio en el orden `planning`, `outings`, `recurring`,
  **`distribution`**; final en el orden inverso, **`distribution` primero**:
  `…, distribution-load-end.sql, recurring-load-end.sql, outings-load-end.sql,
  planning-load-end.sql`. `distribution` se emite si hay alguna fila de
  `distribution_revisions`. Así, cuando `planning-load-end.sql` hace su
  `set constraints all immediate`, ya no queda ningún evento de
  `distribution_revisions_month_final`.
- **`distribution-load-start.sql`**: comprueba que existen y están activos, con
  su nombre, los triggers de la distribución (los de §2.6 y la restricción
  diferida) y que `juntia.distribution_restore_load` está apagado; si no, falla
  con `RESTORE_PROTOCOL: propiedades iniciales inesperadas (Distribución)`.
  Enciende su indicador con `set_config(…, true)`. No usa
  `juntia.restore_load`.
- **`distribution-load-end.sql`**, en este orden (ADR-021 §7.4, F172-2b):
  `set constraints juntia_data.distribution_revisions_month_final immediate`;
  `set constraints juntia_data.distribution_revisions_month_final deferred`;
  apaga el indicador y comprueba que quedó apagado.
- **Excepción solo del dueño de la tabla.** Los tres triggers (reloj, su
  restricción diferida y pareja activa al escribir) aceptan la fila solo si
  `current_user` es el dueño de la tabla (`pg_class.relowner`) **y** el indicador
  está encendido, y solo en `insert`. En los dos caminos el dueño es `postgres`:
  no superusuario en A (Supabase local), superusuario en B (PostgreSQL plano); la
  sonda de metadatos de los dos caminos ya lo imprime (`docs/TESTING.md`,
  «Diagnóstico del drill») y gana las cinco tablas.
- **Los dos caminos usan el mismo SQL ordenado** (`restore-drill.sh` y
  `restore-plain.sh` llaman al ordenador), seguido de `check-invariants.sql` y
  `set constraints all immediate`.
- **`check-invariants.sql`** gana el bloque de ADR-021 §7.4, con
  `written_month = month_bogota(recorded_at)` sin excepciones (R6) y la
  monotonía estricta por raíz (R5).
- **Equivalencia funcional.** Un script de soporte del ensayo
  (`supabase/restore/distribution-equivalence.sql`, solo del ensayo, no de la
  carga) calcula, para cada persona, contexto y mes del dataset, la huella de
  `distribution_screen` y de todas las páginas de `distribution_history`, con
  `set local role authenticated` y los claims de cada persona; se compara antes de
  copiar y después de cada camino.
- **Ensayo** (`restore-drill.sh`, `12_restore_schema.test.sql`): siembra por el
  camino administrativo una historia con revisiones de meses anteriores al real,
  ajustes retirados por «Quitar ajuste» y por «Desde este mes», una operación de
  dos revisiones, cifras declaradas en meses pasados y una sin pareja, **en una
  copia que también tiene datos de Recurrentes**.
- **Controles negativos** (pgTAP, `tests/restore-data.test.ts` y el ensayo): los
  cuatro de ADR-021 §7.4 (dos módulos con sus indicadores; sin el drenado, el
  `set constraints all immediate` final rechaza; el drenado no adelanta una
  restricción diferida de otro módulo con una violación pendiente, que falla al
  final; indicador ya apagado e inicio con el indicador encendido), más un control
  **N12** por cada invariante nuevo de `check-invariants.sql`, con una copia
  alterada (`tests/support/corrupt-restore-distribution.mjs`), como N11.
- **Integración** con carga real y `rollback`:
  `tests/integration/restore-distribution.test.ts`, en el proyecto
  `integration-locks` (`vitest.config.mts`, `TABLE_LOCKS`), con los bloqueos DDL
  conjuntos y `NOWAIT`, como `restore-planning` y `restore-outings`.
- **La restauración real de producción** sigue la 32.4; este Plan no la ejecuta.

**Alternativa.** Reutilizar `juntia.restore_load`. Descartada por ADR-021 (F172-2a).

## R12 · Revisar la base: forma de la carga y mes objetivo

**Decisión.** Revisar la base (34.22) es una llamada aparte con
`p_review_base = true` y **sin carga** (`p_payload` nulo): la función copia el
contenido del alcance que rige la base y solo renueva su fecha. **La llamada lleva
el mes objetivo** (F173-3): el mes que la persona está viendo, cuya base quiere
confirmar. Sin él, la función solo conocería el mes en curso (`p_seen_month`) y no
podría saber qué base rige el mes consultado.

- **Si la base que rige el mes objetivo es de la vigente** (directa, o heredada
  por un ajuste `inherit` de ese mes): `save_distribution_standing(…, p_review_base
  => true, p_review_month => m)` escribe una `standing` del mes en curso, `op =
  review_base`, con el contenido de la vigente que rige el mes en curso y
  `base_written_on` = el día de la operación, sin `adjustment_cleared`. `m` va del
  mes en curso al horizonte; si es otro, `JT603` (pasado) o `JT604` (más allá).
- **Si rige la base propia de un ajuste del mes `m`:**
  `save_distribution_adjustment(…, p_month => m, p_review_base => true)` escribe
  una `adjustment` de `m`, `op = review_base`, con el contenido de ese ajuste y la
  fecha nueva. Aquí `p_month` ya es el mes objetivo.
- **`JT613`** (`distributionReviewScopeMismatch`) si el alcance pedido no es el que
  rige la base **del mes objetivo**: revisar la vigente con `p_review_month` en un
  mes que tiene un ajuste con base propia, o revisar un ajuste que hereda la base;
  y también si la vigente no tiene base (`none`). La comprobación se hace bajo el
  bloqueo de la raíz, con la revisión que rige el mes objetivo en ese momento.
- `p_review_month` es obligatorio con `p_review_base = true` en la vigente y está
  prohibido sin ella (`JT611` en los dos casos); `save_distribution_adjustment` no
  lo tiene.
- **Huella de idempotencia:** la marca, el mes objetivo (`p_review_month` o
  `p_month`), el mes visto y la versión esperada (ADR-021 §6.3). Dos revisiones
  con el mismo mes visto y otra clave, para meses objetivo distintos, son dos
  operaciones distintas; la misma clave con otro mes objetivo es reutilización de
  clave.
- `changes_figure` es falso por construcción (el contenido no cambia), pero se
  calcula igual, con la regla de R8.
- **Lo que viaja desde la pantalla al guardar** (F173-3, db-api): la `version`
  como `p_expected_version`, el mes en curso de la pantalla como `p_seen_month` y,
  al revisar, el mes de la pantalla como `p_review_month`. **`effective_revision_id`
  no viaja**: ninguna escritura lo recibe. La versión ya detecta cualquier cambio
  de la raíz (ADR-021 §6.2), y la regla de qué rige se recalcula bajo el bloqueo.
  La interfaz lo usa solo para «Aplicar lo mío» (D-16) y para la prueba de la
  instantánea.

**Pruebas** (pgTAP, `17_distribution.test.sql`; F173-3), en Yo, con la vigente con
base propia y dos ajustes futuros:

| Caso | Llamada | Resultado |
| --- | --- | --- |
| M+2 tiene un ajuste `inherit` | Vigente, `p_review_month` = M+2 | Aceptada: `standing` del mes en curso, fecha nueva; el ajuste de M+2 hereda la fecha nueva |
| M+3 tiene un ajuste con base propia | Vigente, `p_review_month` = M+3 | `JT613`, sin escribir |
| M+3 tiene un ajuste con base propia | Ajuste, `p_month` = M+3 | Aceptada: `adjustment` de M+3, fecha nueva; la vigente no cambia |
| M+2 tiene un ajuste `inherit` | Ajuste, `p_month` = M+2 | `JT613` |
| Mes sin ajuste | Vigente, `p_review_month` = ese mes | Aceptada |
| Vigente sin base | Vigente, cualquier mes | `JT613` |
| Vigente | `p_review_month` nulo, pasado o más allá del horizonte | `JT611`, `JT603`, `JT604` |
| Misma clave | Otro `p_review_month` | Error de reutilización de clave |
| Nosotros | Vigente o ajuste con `p_review_base` | `JT613` (sin base) |

**Por qué.** Separa «confirmar la base» de «editar»: una revisión nunca cambia
asignaciones por accidente, y la huella distingue los dos actos. El mes objetivo
hace que la validación sea la del mes que la persona ve, no la del mes en curso.

**Alternativas.** (a) Admitir carga con la marca y exigir que coincida con lo que
rige: añade un error más sin ningún caso de uso. (b) Enviar
`effective_revision_id` y exigir que siga rigiendo: duplica lo que ya hace la
versión y ata la escritura a un identificador de revisión que la pareja no
debería poder usar.

## R13 · Lo ejecutado en una sola sentencia y el oráculo

**Decisión.** `distribution_executed` es una función SQL `stable` de **una sola
sentencia** que replica los filtros de `public.metric_months`
(`20261107230952_goal_funding.sql`): gastos `active`, partes de
`transaction_allocations`, aportes, retiros y usos de `goal_activity` no anulados,
`goal_usage_allocations` del contexto y vínculos ordinarios vigentes de
`recurring_occurrence_links` (`superseded_at` nulo) a una regla **del mismo
contexto que el gasto**, con el filtro explícito de ADR-021 §4.5. Cada hecho
recibe un destino por un `case` que es la tabla de §4.2 (Yo) o §4.3 (Nosotros), y
la salida es `{destino, goal_id, importe}` agregada, más «Pagado con meta».

- **No lee** importes previstos, instancias pendientes,
  `goal_usage_confirmations` pendientes ni los vínculos de los aportes
  (ADR-021 §4.5).
- **Oráculo:** `src/domain/distribution/classify.ts` aplica las mismas tablas
  sobre hechos en memoria. La prueba de equivalencia (integración) carga el
  dataset de [contracts/dataset.md](contracts/dataset.md), corre los dos y exige
  igualdad por destino, por meta y en «Pagado con meta», en cada contexto y mes.
- **Σ = `total_destinado_neto`** de `metric_months` en cada contexto y mes del
  dataset, sin truncar (`[V]` 2), en la misma prueba.

**Alternativa.** Leer de `metric_months` y repartir. Descartada: la vista agrega
por mes y ya no tiene el detalle por hecho que decide el destino.

## R14 · Inventario estático de bloqueos de fila (`[V]` 5, parte de lectura)

ADR-021 §6.4 pide que el Plan vuelva a comprobar los bloqueos de fila de todas las
migraciones. **Lectura hecha el 10 de diciembre de 2026 sobre `635120b`**
(`grep -n -i "for update\|for no key update\|for share\|for key share"
supabase/migrations/*.sql`):

- **`group_members`:** ninguna función toma `for update` sobre ella. Sus `for
  update` son políticas RLS (`members_writer_update`), no bloqueos. Su única
  actualización (`20261106000300_couple_functions.sql`, línea 128) cambia
  `status` y `released_at`, que no son clave: toma `for no key update`,
  compatible con el `for key share` de la clave foránea `(group_id, user_id)` de
  `distribution_shared_figures`. Su clave primaria es `(group_id, user_id)`
  (`20261106000100_couple_foundation.sql`, línea 21).
- **`groups`:** `for update` en `lock_active_couple()` (`… for update of g`) y en
  las funciones de pareja; ninguna clave de Yo apunta a `groups` (ADR-021 §6.4).
- **Metas compartidas, la pareja antes que la meta:** `lock_planning_goal`
  (`20261107225953_goal_functions.sql`, líneas 10–13), `create_expense_with_goal`
  (`20261107230952_goal_funding.sql`, 176 → 186) y `usage_request_write` (227 →
  231) toman la pareja antes que la meta. `goal_write` toma la pareja en `us`
  (línea 84). Las funciones de Recurrentes en `us` también (`lock_recurring_rule`,
  línea 81; `create_recurring_rule`, 588; `confirm_expense_occurrence`, 997).
- **Pendiente de la parte dinámica** (PR A): `check_transaction_goal_amount` y
  `remove_transaction_goal_funding` bloquean la meta (`… for update`) desde
  funciones de gasto; la lectura no deja ver en todos sus llamadores que la pareja
  ya esté tomada en `us`. **No se da por resuelto**: lo cierran las pruebas de dos
  conexiones de ADR-021 §8 (con `lock_timeout` corto) y una lectura de esos
  llamadores en la primera tarea del PR A.

**Resultado:** la condición de ADR-021 §6.4 sobre `group_members` **se cumple en
la lectura**; el orden pareja → meta, **en todos los casos leídos**, con dos
llamadores pendientes. `[V]` 5 sigue abierta hasta las pruebas.

## R15 · Exportación: forma exacta

**Decisión.** `src/lib/db/export.ts` se amplía **solo añadiendo** (ADR-021 §7.2),
y lee **solo** por `distribution_screen` y `distribution_history`:

- **JSON**, claves nuevas al final del objeto, en este orden:
  - `distribution_me`: `{history: [entrada…]}` con el historial completo de Yo de
    quien exporta, una entrada por operación: `entry_ref` (entero 1..n propio de la
    exportación, como `outing_ref` de la 006), `recorded_at`, `choice` (con el
    **vocabulario propio** de abajo, nunca el `op`), `month`, `base` (`none` o
    `{amount_minor, written_on, mode}`), `allocations` (`[{destination,
    goal_name?, label?, amount_minor}]`), `provision_goals` (nombres) y
    `shared_figure` (`amount_minor` o `null`); si la operación tiene dos revisiones,
    dos objetos en `revisions`, en orden;
  - `distribution_us`: `{history: [entrada…]}` del historial de Nosotros:
    las operaciones de Nosotros con su autor (`author`: `me` o `partner`) y su
    contenido, sin base;
  - `distribution_shared_figures`: `{by_month: [{month, me, partner}], changes:
    [{recorded_at, author, segments: [tramo…]}]}`, la cifra por mes como la ve
    Nosotros hasta el mes en curso + 12, y los cambios con sus tramos de R8.
    **El primer mes de `by_month` (M-4)** sale **solo de datos que quien exporta
    ya ve**: el menor entre (a) el `month` de la primera operación de Nosotros,
    (b) el `desde` más antiguo de los tramos de `changes` de cualquiera de los dos
    (una cifra que pasa de «no indicó» a un importe siempre es un cambio, así que
    el primer mes con una cifra declarada está ahí) y (c) el primer mes del Yo de
    quien exporta, que es suyo. **Nunca** cuenta las revisiones de Yo de la otra
    persona: si Ana tiene Yo sin declarar cifra, la exportación de Bruno es igual
    byte a byte que si Ana no tuviera Yo (DS-6 (c); ADR-021 §5.2, punto 2). Sin
    ninguno de los tres, `by_month` es `[]`.
- **Vocabulario de `choice` (M-5).** Propio de la exportación y del historial, y
  distinto de los literales de `op` (ADR-021 §5.4, §7.2): `first_distribution`
  (crear), `from_now_on` («Desde este mes»), `this_month_only` («Solo este mes»),
  `one_future_month` (ajuste de un mes futuro), `adjustment_removed` («Quitar
  ajuste») y `base_reviewed` (revisar la base). La traducción vive en el dominio
  (`src/domain/distribution/choice.ts`), con una prueba unitaria de que es
  biyectiva, y la usan `distribution_history` y la exportación. **Prueba:** en la
  exportación JSON y CSV de DS-6, ningún valor de `choice` es un literal de `op`, y
  ninguno de `from_this_month`, `only_this_month`, `future_adjustment`,
  `clear_adjustment` ni `review_base` aparece en ninguna parte del archivo.
- **CSV**, filas nuevas después de las que ya existen, con `record_type`
  `distribution_me_entry`, `distribution_me_allocation`,
  `distribution_us_entry`, `distribution_us_allocation`,
  `distribution_shared_figure` y `distribution_shared_figure_change`; cada fila de
  asignación lleva el `entry_ref` de su operación **y el `revision_ref` de su
  revisión dentro de ella** (1 o 2, el orden en `revisions`; menor de la ronda 1
  de GPT). Las filas de entrada de una operación de dos revisiones salen una por
  revisión, con su `revision_ref` y `revision_effect`: `month_adjustment_removed`
  (la primera de «Desde este mes», que quita el ajuste del mes en curso y no tiene
  asignaciones) o `distribution_set` (las demás). En JSON, cada objeto de
  `revisions` lleva los mismos `revision_ref` y `revision_effect`. Así ninguna
  asignación queda sin saber de cuál de las dos revisiones es, sin exportar `part`
  ni `kind`.
- **Reglas del archivo:** importes como texto, sin UUID internos (metas por
  nombre, personas como `me`/`partner`), sin `seq`, `part`, `op` crudos,
  `version`, claves ni cursores.
- **Orden total, para comparar de forma determinista** (menor de la ronda 1 de
  GPT). Cada lista sale de SQL con un orden total, sin depender del plan: las
  entradas por `recorded_at` ascendente y, a igual instante, por el rango de su
  fuente (R7); las revisiones por `revision_ref`; las asignaciones por destino en
  el orden fijo `day_to_day`, `commitments`, `goal`, `other`, después por nombre de
  meta o `label` con la intercalación `C` (no la del servidor) y, a igual nombre,
  por la fecha de creación de la meta y su `id`, que no se exportan; las marcas,
  igual que las metas; `by_month` por mes; los tramos por `from`. `entry_ref` se
  asigna después de ordenar. Los instantes van en UTC con 6 decimales y los
  importes como texto, así que la serialización no depende de la zona ni de la
  configuración regional.
- **Byte a byte:** la exportación de Bruno es idéntica con y sin cambios del Yo de
  Ana que no cambian su cifra (`[V]` 4), con `now` inyectado como el resto de las
  pruebas de exportación. Las pruebas comparan el archivo entero (JSON y CSV), no
  un subconjunto; una prueba añade dos metas con el mismo nombre y comprueba que
  dos exportaciones seguidas son idénticas.

**Alternativa.** Leer las tablas con el cliente de servicio. Descartada: ADR-021
§7.2 exige leer por las dos lecturas expuestas, que ya llevan la privacidad.

## R16 · E2E dentro del tope y accesibilidad

**Decisión.**

- **0 specs E2E nuevas** (FR-113; 6 de 6). El recorrido de punta a punta va como
  **un caso** en `tests/e2e/budgets.e2e.ts` (spec 5): la ruta
  `src/app/(app)/plan/…` ya es del área de presupuestos en
  `scripts/e2e-select.mjs` (`BUDGETS`), así que un PR que toca la distribución
  corre esa spec sin cambiar el selector. Lo exclusivo de la distribución que no
  esté bajo `plan/` (`src/features/distribution/`, `src/domain/distribution/`,
  `src/lib/db/distribution.ts`, las migraciones y pruebas `*_distribution*`) se
  añade a `BUDGETS`, con su caso en `tests/e2e-select.test.ts`.
- **El caso** (una sesión, Ana, a 390): crear la distribución con base, día a día,
  una meta y «Lo de Nosotros»; leer «Sin asignar» con su nota fija; ver lo
  ejecutado de un gasto sembrado en el día a día; editar el mes en curso y elegir
  «Solo este mes»; abrir el historial. Estimación: **+20 a +30 s** en el job
  `e2e`. **Si el gate del PR B lo deja por encima de 600 s**, se detiene y se
  plantea, sin subir el presupuesto (`docs/TESTING.md` §9) ni el tope.
- **Lo que no va en E2E:** privacidad, concurrencia, conflicto, idempotencia,
  ciclo mensual, restauración y exportación van en pgTAP e integración
  (ADR-021 §8). El conflicto entre dos sesiones de la interfaz se prueba con un
  componente (RTL) que recibe el error `JT601`.
- **Axe con sesión** (job `a11y-session`, nivel ligero): la ruta entra en
  `tests/a11y/route-registry.ts` con `routeArea: "presupuestos"` y estos estados:
  Yo vacío, Yo con distribución (con negativo, «Pagado con meta» y asignado de
  más), Yo sin base, Yo desactualizada, mes futuro con ajuste, Nosotros vacío con
  cifras (34.21), Nosotros con «Sin asignar» parcial, Nosotros sin cifras
  declaradas. Los estados interactivos (edición, diálogo «Solo este mes / Desde
  este mes», guardando, conflicto, error de guardado, historial abierto, «Quitar
  ajuste») van en `tests/a11y/distribution.a11y.ts`, nuevo, mapeado al área de
  presupuestos en `scripts/a11y-select.mjs` y en su prueba.
- **CLS = 0 en la carga de la ruta** (SC-008): la ruta entra en el arnés de
  `scripts/cls-frames` y en `tests/evidence/release-cls.capture.ts`, con su
  esqueleto. La 26.1 y su ampliación no cubren esta ruta: un residuo de fuentes
  tardías aquí se plantea a los fundadores, no se asume.

**Alternativa.** Un caso en `recurrences.e2e.ts` (spec 6). Descartada: el
selector la corre por Recurrentes, no por Plan, y habría que tocar la regla 8.

## R17 · Notas de los comps como requisitos de implementación

**Decisión.** Las siete notas de `design-comps.md`, «Notas para la
implementación», pasan a requisitos del PR B, con su comprobación:

| Nota | Requisito | Cómo se comprueba |
| --- | --- | --- |
| 1 · Flechas de mes de 43 × 44 | «Mes anterior» y «Mes siguiente» de **44 × 44** como mínimo, `button` con nombre accesible que incluye el mes de destino; deshabilitadas (con `aria-disabled` y texto) en el último mes del horizonte | `distribution.a11y.ts`: `boundingBox` ≥ 44 × 44 a 390 y 1440 |
| 2 · Chips sin rol | Los chips de 08·x con **semántica nativa** (`button` si actúan, `a` si navegan, `input type=radio` o `checkbox` si eligen) y **área de 44 × 44** (con relleno o pseudo-área, sin cambiar el aspecto aprobado) | axe sin `nested-interactive` ni `aria-*` prohibidos; geometría ≥ 44 × 44 |
| 3 · «Plan» de vuelta | Enlace `a` real a `/plan`, con nombre «Volver a Plan», **44 px de alto** | rol `link` y altura ≥ 44 |
| 4 · Contraste del estado guardando | Los controles inactivos siguen exentos (WCAG 1.4.3), pero el **texto explicativo** del estado «guardando» (08·3) y cualquier texto no interactivo de ese estado, en **AA** (4,5:1; 3:1 si es grande) en claro y en oscuro | axe con `color-contrast` en ese estado (sin la exención); estado registrado |
| 4b · Estados accesibles de guardado | El guardado se anuncia con una región `role="status"` (`aria-live="polite"`) con «Guardando…» y el resultado; el formulario usa `aria-busy` y los controles, `disabled` real o `aria-disabled` con el motivo; un error de guardado se anuncia con `role="alert"`, conserva lo escrito y ofrece reintentar (FR-004, FR-062) | RTL del formulario (anuncios y foco) y axe en los tres estados |
| 5 · Defecto heredado de Inicio | **Fuera de la 008** (34.6, P-11): se comprueba contra la app real **en otra tarea**, y si existe, va como defecto aparte | Ninguna en la 008 |
| 6 · `[V]` de la sesión de diseño | R18 | R18 |
| 7 · CLS y foco con lector de pantalla | **CLS = 0** en la carga (R16). **Foco**, en dos comprobaciones separadas: (a) **foco de teclado**, automática: orden lógico, foco visible, el foco vuelve al disparador al cerrar la hoja de edición, el diálogo y el historial, y va al mensaje en el conflicto; (b) **lector de pantalla**, humana: VoiceOver en iPhone con Safari (lo usan los fundadores) recorre US1, US3 y US7, y se anota en la evidencia del cierre | (a) `distribution.a11y.ts`; (b) gate visual humano |

## R18 · Las `[V]` de los comps y D-1 a D-22

**Acceso al artifact.** Esta sesión no pudo leer el artifact aprobado (la
herramienta de artifacts responde «not found» y su página pide iniciar sesión con
la cuenta que lo tiene). El texto de las notas lo transmitió el gestor desde el
export del proyecto de diseño, y con él se transcriben abajo D-1 a D-22 (M-10).

**Las `[V]` de la sesión de diseño (nota 6), verificadas contra la spec y
ADR-021:**

| `[V]` | Qué dicen la spec y ADR-021 | Estado |
| --- | --- | --- |
| Los fondos de la variante del 5 de enero | Cifras ficticias del comp; las pruebas usan las de la spec y del dataset (`design-comps.md`, «Dónde están») | Sin efecto en la implementación; **abierta** como comprobación visual del PR B |
| Los $950.000 de Tomás | Ídem | Ídem |
| Las versiones del historial de Yo | Una entrada **por operación**, con autor, fecha y hora, versión nueva (`seq`) y anterior (`seq − 1`), elección y contenido (ADR-021 §3.1, §6.5); «Desde este mes» con dos revisiones es **una** entrada | Regla fijada; el PR B comprueba que el comp no muestre una entrada por revisión |
| Los meses de ejemplo de Nosotros | Ficticios | Sin efecto |
| Si «Por confirmar» respeta lo privado | La distribución **enlaza** a Recurrentes (FR-044, P-5) y no muestra lo previsto como ejecutado ni como comprometido. FR-044 **no prohíbe** un recuento junto al enlace (la versión anterior de este Plan lo quitaba sin respaldo). Un recuento sería admisible en privacidad si cuenta solo lo que quien mira ya ve en Recurrentes (en Nosotros, las instancias compartidas, que ADR-016 §11 hace indistinguibles de las manuales). P-5 dice «solo lo asignado y lo real, con enlace», que puede leerse como «sin recuento» | **Resuelta por los comps aprobados (34.24):** en Nosotros, «Por confirmar» va **sin recuento** («para que lo programado en privado no sume ni deje huecos»), con su `[V]` de privacidad abierta (abajo); en Yo, los comps no dibujan recuento y la implementación no lo pone |
| La línea del cambio de cifra en el historial de Nosotros «y con qué versión» (`design-prompt.md`) | Resuelta por 34.20: entra en el historial, **sin versión de Nosotros** y con sus tramos (R8) | Resuelta |

**D-1 a D-22: transcripción (M-10).** Texto de las notas `[P]` de los comps
aprobados, transmitido por el gestor el 10 de diciembre de 2026 desde el export
del proyecto de diseño (`distribucion/screens-a.jsx` y `screens-b.jsx`), y
resumido aquí. Los fundadores aprobaron los comps **con estas propuestas a la
vista** (34.24): una D que coincide con lo dibujado y no contradice la spec,
ADR-021 ni la decisión 34 queda **aprobada por la 34.24**. Va a pregunta solo lo
que choca con esas fuentes o lo que la propia nota deja sin resolver. Las cifras y
los nombres de los ejemplos (Sara, Tomás, enero) son del comp, no del dataset.

| D | Respuesta aprobada (resumen de la nota del comp) | Respaldo | Estado |
| --- | --- | --- | --- |
| D-1 | «Distribución mensual» | 34.24 | Resuelta |
| D-2 | Tarjeta propia en «Este mes» de Plan, **arriba** de los límites y de Recurrentes, ícono `StackSimple` Duotone; rótulos de sección «Este mes», «Límites», «Lo que se repite». Variante **(a)**: una frase de estado («Sin crear», «Enero repartido», «Base por revisar»), sin cifra; sin distribución, una invitación sin «$0». Plan sin badge e Inicio igual | FR-002, P-11, FR-071, DEC-G04, DEC-R01; 28.8 | Aprobada por la 34.24. Las frases exactas, `[V]` (abajo) |
| D-3 | El mes con su selector es el titular; la base y «Sin asignar», en tarjetas del mismo tamaño; **ninguna cifra héroe** | FR-071, DEC-G04 | Aprobada por la 34.24 |
| D-4 | «Asignado» y «Ejecutado» en dos columnas a la vez, con barra fina (`role="img"` con sus cifras); sin «Quedan $X»; a 200 %, una columna | US8.1, DEC-R17; DEC-R01: **sin barra ni porcentaje cuando no hay asignación** (FR-032a) | Aprobada por la 34.24, con la barra solo con asignación |
| D-5 | Barra rayada completa y «Ejecutado: $X por encima de lo asignado»; sin rojo | US1.3, FR-041, FR-070 | Aprobada por la 34.24 |
| D-6 | Signo «−» con ícono de menos y una línea explicativa; el lector dice «menos … pesos» (solo en el `aria-label`); fondo neutro | FR-041, 34.13, FR-100 | Aprobada por la 34.24 |
| D-7 | «Pagado con meta · $X», línea punteada en cursiva bajo su destino, sin columna de importe ni barra | FR-042, FR-071 | Aprobada por la 34.24. Los fondos por persona del ejemplo del 5 de enero, `[V]` |
| D-8 | Selector «Meta \| Provisión» por meta en la edición; «Provisión» desactivada en las metas sin fecha, con el motivo «Solo las metas con fecha pueden ser provisión»; la ayuda dice que la meta no cambia en Metas. En la vista, forma (insignia con borde frente a relleno), ícono (calendario «para el …» frente a bandera) y texto | FR-032 («una meta normal, **con fecha**»), FR-100, 34.6 (P-7) | Aprobada por la 34.24. **La escritura también rechaza** una marca nueva sobre una meta con `target_month` nulo (`JT611`, detalle `provisionNeedsDate`), porque FR-032 lo exige y la interfaz sola no basta. Una marca **ya guardada** cuya meta pierde la fecha (Metas lo permite: `update_goal` acepta `target_month` nulo) no tenía respaldo: fue la **pregunta D-A**, respondida «Se conserva con nota (Recomendado)». La marca se conserva, la meta sigue contando como provisión y la vista dice «Esta meta ya no tiene fecha». «Nueva» se define como en la 34.18: no estaba en la revisión que regía ese alcance; conservarla al volver a guardar es válido, y quitarla y volver a ponerla en otra operación es nueva (`JT611`) |
| D-9 | Yo: «Es lo que falta repartir en esta distribución, no dinero disponible.» Nosotros: «Es lo que falta repartir entre los dos en esta distribución, no dinero disponible.» («distribución» en vez de «plan») | FR-070, SC-006, `docs/GLOSSARY.md` | Aprobada por la 34.24 |
| D-10 | Yo: «Asignaste $X más de lo que indicaste», neutro, el botón sigue activo. Nosotros: «Asignaron $X más de lo que declararon», neutro, con «Puedes guardarla así» | FR-070; spec, US3, escenario 4 (no se frena) | Aprobada por la 34.24 |
| D-11 | Flechas a los lados del mes y una insignia con ícono y texto: «En curso · vigente», «Rige la vigente», «Ajuste de …», «Con base propia», «Pasado · solo lectura» (candado); a 1440, además, una lista lateral de meses | FR-054, 34.23, FR-100; flechas de 44 × 44 (R17) | Aprobada por la 34.24 |
| D-12 | «¿Desde cuándo vale este cambio?»; «Solo este mes»: crea o edita el ajuste del mes y el siguiente sigue con la vigente; «Desde este mes»: cambia la vigente desde ese mes, los pasados no cambian y los ajustes futuros se conservan; «… ya tenía un ajuste: se reemplaza» | FR-053a, 34.14, ADR-021 §3.3 | Aprobada por la 34.24 |
| D-13 | A 390, **pantalla propia** con barra de guardado; a 1440, edición en línea con «Sin asignar» y «Guardar» fijos a la derecha | US8.2; libre dentro de I2 | Aprobada por la 34.24. La pantalla propia es una ruta hija (`/plan/distribucion/editar`, [contracts/ui.md](contracts/ui.md)) |
| D-14 | A 1440, destinos a la izquierda y la lectura (declarado, «Sin asignar», enlaces, notas, historial) a la derecha | US8.2 | Aprobada por la 34.24 |
| D-15 | Tarjeta «Intención»: la propia en segunda persona y la del otro en tercera; sin total de las dos. «No indicó nada» en cursiva punteada con ícono; «indicó $0» en pastilla neutra con borde. Parcial: «Sin asignar · parcial» con «Solo con lo que indicó …; … no indicó nada»; si nadie indicó, ni «Sin asignar» ni $0 | FR-023, FR-024 («se rotula como intención»), FR-025, C-3, US3.1, FR-082, 34.21 | Aprobada por la 34.24 |
| D-16 | Tres acciones: «Aplicar lo mío sobre la versión N» (vuelve a aplicar solo lo que tocó quien guarda), «Revisar los cambios de …» (vista previa) y «Descartar lo mío» | FR-060 (se avisa con lo cambiado y nadie sobrescribe en silencio: la persona elige); ADR-021 §6.1 (el servidor reemplaza, no fusiona) | Aprobada por la 34.24. «Aplicar lo mío» se hace **en el cliente**: rehace la carga sobre la versión nueva con solo los campos que la persona cambió y la envía completa, con la versión nueva y una clave nueva; el servidor no fusiona nada ([contracts/ui.md](contracts/ui.md)) |
| D-17 | Detrás de «Ver historial», al pie de Yo y de Nosotros; hoja a 390 y panel lateral a 1440 que no tapa los destinos; texto que salta de línea, sin scroll horizontal a 200 % | FR-061, FR-100 | Aprobada por la 34.24 |
| D-18 | Tarjeta con reloj y borde, no de alerta: «Escribiste esta base el … ¿Sigue igual?», «Pasaron más de 90 días.»; acciones «Sigue igual» (principal; la revisión de R12) y «Cambiar base» (hoja para editarla) | FR-013, 34.22, R12 | Aprobada por la 34.24. Solo en Yo: Nosotros no tiene base |
| D-19 | Phosphor Duotone: `Basket`, `Repeat`, `Umbrella`, `Flag`, `UsersThree` (en tono ciruela, distinto del de ingresos), `DotsThreeCircle` | DEC-V03 (`AppIcon`); sin repetir los de categorías ni el badge CON META | Aprobada por la 34.24. `[V]`: hoy `Repeat` (enlace a una instancia) y `UsersThree` (pareja, contexto compartido) ya están en `AppIcon` con otros usos, ninguno de categoría; el PR B comprueba la lista de categorías y el badge |
| D-20 | En la edición, las metas archivadas o logradas no se pueden elegir, con el motivo; en la vista, «Ya no está activa: no admite asignaciones nuevas. La de … se conserva; puedes quitarla.»; en un mes pasado, como quedó | 34.18, FR-054 | Aprobada por la 34.24 |
| D-21 | Las notas fijas, en un desplegable «Cómo se lee esta vista» al final | FR-036, FR-048, 28.10, FR-044 | Aprobada por la 34.24 |
| D-22 | «Todo repartido» con check, sin cifra | DEC-R01, DEC-R17 | Aprobada por la 34.24 |

**`[V]` de las notas, inventariadas** (no se dan por hechas; el PR B las cierra
con su salida o las lleva a los fundadores):

- **Frases de estado de la entrada de Plan** (D-2): el texto exacto de «Enero
  repartido» y «Base por revisar», y cuándo sale cada una. **En Nosotros nunca
  sale «Base por revisar»**: Nosotros no tiene base y nada de Nosotros depende de
  una base privada (FR-022; ADR-021 §5.3); la frase de la entrada de Plan, si la
  entrada es de un contexto, sale solo de la distribución de quien mira en Yo.
- **«Por confirmar» en Nosotros sin recuento** («para que lo programado en privado
  no sume ni deje huecos»), con su `[V]`: que no cuente nada privado de quien
  mira, comprobado contra Recurrentes real (ADR-016 §11). En **Yo**, las notas no
  dibujan ningún recuento: la implementación no lo pone y no hay nada que decidir.
- **Los fondos por persona del ejemplo de «Pagado con meta»** (D-7).
- **Los iconos** (D-19), contra la lista de categorías y el badge CON META.
- **Las `[V]` de la tabla de arriba** (variante del 5 de enero, $950.000 de Tomás,
  versiones del historial de Yo, meses de ejemplo de Nosotros).

**Preguntas para los fundadores** que salen de aquí: solo **D-A**, **respondida**
el 10 de diciembre de 2026 con «Se conserva con nota (Recomendado)» (plan.md,
«Preguntas abiertas para los fundadores»). No queda ninguna abierta.

## R19 · Menores de GPT sobre #171

1. **Evidencia cuantitativa de axe de los comps**, conservada aquí (fuente: el
   resumen del gestor de las cuatro rondas, ronda 1 de GPT sobre #171):
   - **ronda 1 de axe** (Playwright con `@axe-core/playwright`, WCAG 2.2 AA, a
     1440, más objetivos táctiles y desbordes en los marcos de 390): 72 + 6 nodos
     con contraste insuficiente, 4 `nested-interactive`, 4
     `aria-prohibited-attr`, botones de 38 px y un desborde de 10 px en el marco
     del horizonte;
   - **ronda 2**: contraste de 72 a **16** nodos en 13a (todos controles
     bloqueados del estado «guardando» de 08·3, exentos por 1.4.3) y de 6 a **0**
     en 13b; `nested-interactive` y `aria-prohibited-attr` a **0**; desbordes del
     horizonte y del 200 %, corregidos; 483 y 405 nodos que axe no pudo evaluar
     (tapados por los velos de hoja y de modal), calculados con
     `getComputedStyle`, pasan todos (sin aplicar el oscurecimiento del velo);
     `<nav>` con `display:contents` conserva su nombre; consola sin errores.
   Estas cifras son **de los comps**, no de la implementación: el PR B mide la
   suya y no hereda estas.
2. **Referencia estable del artifact.** La URL de `design-comps.md` apunta al
   artifact vivo, que puede cambiar. Esta sesión no pudo leer su identificador de
   versión (R18). **Pendiente para el gestor**, sin decisión de producto: anotar
   en `design-comps.md`, en el PR de Tasks, el identificador de la versión
   aprobada el 10 de diciembre de 2026 y, si se puede, una captura PNG por página
   (13a y 13b) bajo `specs/008-presupuesto-integral/comps/`, como la 007. **Es
   condición del PR de Tasks** (menor de la ronda 1 de GPT): `tasks.md` cita esa
   referencia inmutable (identificador de versión, o las capturas con su hash si
   el identificador no se puede leer), y el PR de Tasks no se mergea sin ella. El
   PR B se contrasta contra esa referencia, nunca contra el artifact vivo.
3. **Referencias históricas al nombre.** Tres lugares dicen «nombre de trabajo» o
   «sin cerrar» con fecha anterior a la 34.24 y **quedan como están**, porque son
   registros fechados: `spec.md` (cabecera «Nombre visible», FR-072, Assumptions),
   `design-prompt.md` (cabecera histórica, ya anotada) y ADR-021 («Cómo leer
   este ADR»). **Lo vigente:** el nombre visible es «Distribución mensual»
   (34.24; `docs/GLOSSARY.md`), y «distribución» es el nombre de los
   identificadores (R3). Este Plan usa el nombre aprobado en todo texto de
   interfaz.

## R20 · Las precisiones no bloqueantes de la spec (GO de GPT sobre `7311e58`)

| Precisión | Dónde queda |
| --- | --- |
| Participación cero con financiación propia | Dataset DS-4; dominio, integración (Σ) |
| Pruebas comparativas también en el Yo del otro integrante | Integración `distribution-privacy.test.ts` (FR-112); DS-6 |
| Base heredada, base vacía y base de $0 como tres casos | Dominio, pgTAP; DS-1 |
| Sin «Sin asignar» parcial ni base de $0 en Nosotros si nadie declara | Dominio (`unassigned`); DS-3 |
| Pendiente ajeno sin descontar y propio aplicado sí, en el mismo gasto | Dominio, integración; DS-5 |

## Lo que no necesita investigación

- **Tecnología:** la de `main`, sin dependencias nuevas (ni de fechas, ni de
  gráficos).
- **Caché del router:** ADR-020 G1 y G2, tal cual (ADR-021 §6.7).
- **Navegación:** la barra no cambia (FR-002); la entrada vive en Plan.
