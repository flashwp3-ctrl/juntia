# Feature Specification: 008 · Presupuesto integral v1 (MVP-2)

**Feature Branch**: `claude/008-presupuesto-integral-6c0b6e` (la carpeta de la spec y la rama son independientes, ADR-012 §1.5)

**Created**: 2026-12-09

**Status**: Draft · Specify. Los fundadores decidieron el alcance el 9 de diciembre de 2026, antes de esta spec («Clarifications», «Session 2026-12-09 · Decisiones de los fundadores»). Revisión adversarial del gestor sobre `b88693a` (NO-GO acotado, I1–I4 y M1–M8) aplicada en `fc2405a`. **Clarify hecho** el 9 de diciembre de 2026: Alejandro respondió las cinco marcas (C-1 a C-5, «Session 2026-12-09 · Clarify»), y las doce decisiones de alcance y las cinco de Clarify quedan registradas en el maestro §15.10, **decisión 34**. Ronda 1 de GPT sobre `0e160b1` (F170-1 a F170-5) resuelta, con dos aclaraciones nuevas de Alejandro, C-5 y C-6 (34.13 y 34.14). **GO documental definitivo de GPT sobre `7311e58`** el 9 de diciembre de 2026 (ronda 2, sin tercera ronda). El merge de este PR (#170) es el gate Specify → Plan (ADR-012). Spec abierta por el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6): `speckit_new_target`, `create-new-feature.sh` y `speckit_check` dieron `OK` el 9 de diciembre de 2026.

**Input**: Descripción con que Alejandro invocó `/speckit-specify` el 9 de diciembre de 2026, redactada a partir de la decisión 28 (filas 28.3, 28.7 a 28.11, 28.13 y 28.16), la propuesta de los fundadores (bloque B), el análisis (§4 fila «P1», §6 y §8) y las respuestas de los fundadores del 9 de diciembre de 2026:

> Presupuesto integral v1 («distribución mensual»; el nombre visible se decide con los comps, decisión 28.7). Una capa nueva y opcional de planificación mensual, en una ruta hija de Plan. Cada persona reparte entre unos pocos destinos el ingreso que declara para el mes y ve, por destino, lo asignado frente a lo ejecutado real. No es liquidez, ni saldo, ni flujo de caja. […] Decisiones ya tomadas por los fundadores (9 de diciembre de 2026). No las reabras […]. Lo ejecutado (no doble conteo) […]. Fuera de alcance […]. Preguntas que quedan para Clarify […]. Sin cifras reales.

> **Qué es este documento.** Dice **qué** construiría el Presupuesto integral
> v1 y **por qué**. **No decide nada nuevo**: lo que ya está decidido se cita;
> lo que no, queda marcado `[NEEDS CLARIFICATION]` para Clarify. Jerarquía:
> maestro (§15 prevalece) > ADR > paquete de `docs/design/` y
> `docs/CONVENTIONS.md` > esta spec (`AGENTS.md` §2). La propuesta
> (`docs/propuestas/`) y el análisis (`docs/propuestas/analisis-planificacion-financiera.md`)
> **no son autoridad**: se citan por su detalle, y si difieren de las
> decisiones 28 y 32 o de las respuestas de los fundadores, mandan estas. En
> este archivo `[P]` significa **propuesta** y `[V]` **verificación pendiente**
> (maestro §15.9).
>
> **Desviación de la plantilla, a propósito.** Como en la 003 a la 007, la
> plantilla de Spec Kit limita a tres los `[NEEDS CLARIFICATION]`. Hubo
> cinco, porque lo no decidido va a los fundadores en lugar de resolverse en la
> spec. Están resueltas en «Session 2026-12-09 · Clarify».
>
> **Contexto de fase.** MVP-1 está declarado (aceptación técnica, nivel A, 2 de
> diciembre de 2026). Planes (006) quedó aceptada con salvedades el 3 de
> diciembre de 2026 y Recurrentes y calendario (007) el 9 de diciembre de 2026.
> Esta es la siguiente spec de la hoja de ruta de la 28.3 (N-8, 28.18: una spec
> en documentación activa). Nada de esta spec se implementa hasta que se
> mergeen sus PR de spec, Plan y tasks (ADR-012). **Esta spec no habilita el uso
> con datos reales**: lo rige la 32.1, que exige siete bloques aceptados y en
> producción, de los cuales este es el tercero. *Enmienda del 11 de diciembre de
> 2026 (maestro 34.28):* el uso con datos reales empieza cuando esta spec esté
> aceptada y en producción, con las filas esenciales de «Antes del uso con datos
> reales» y 005-T092 hechos; la spec sigue sin habilitarlo por sí sola.
>
> **Sin cifras reales.** El repositorio es público (decisión 25.1). Los importes
> de los ejemplos son **ficticios**, redondos a propósito, y no forman parte del
> dataset dorado. Los criterios de éxito se cumplen con datos ficticios (32.2 y
> 32.5); la revalidación con datos reales va al nivel B (32.3).
>
> **Nombre visible.** «Distribución mensual» es la preferencia inicial de la
> 28.7, **sin cerrar**: el nombre se decide con los comps, en Yo y en Nosotros,
> y entra en `docs/GLOSSARY.md` solo cuando se apruebe. Aquí se usa
> «distribución» como nombre de trabajo.

### Fuentes que aplica

| Fuente | Qué aporta al Presupuesto integral v1 |
| --- | --- |
| Maestro §2.3 y §2.4 (DEC-R17) | Privacidad por defecto, también en agregados; nunca «te alcanza», «puedes pagarlo» ni «dinero disponible» |
| Maestro §5.1 | `group_total`, `personal_consumption`, `gross_paid`, `net_owed`: la distribución **lee** el consumo real y **no añade ni cambia** ninguna métrica; las liquidaciones no son consumo |
| Maestro §5.2 | COP fija, pesos enteros en la entrada, `America/Bogota` para el mes |
| Maestro §5.3 (DEC-R01) | Opcional; sin distribución no es cero |
| Maestro §5.4 y ADR-007 | Lo ejecutado se calcula sobre el estado efectivo: anulaciones y ediciones auditadas. Reembolso completo como anulación; el parcial espera `refunds` |
| Maestro §5.6 (DEC-G01 a DEC-G06), §15.4 y ADR-010 | El aporte es destinación, no gasto; `total_destinado_neto` no es «Total gastado» ni número héroe; `gasto_financiado_con_meta` no es dinero nuevo |
| Maestro §15.5 | Pareja de exactamente dos; edición concurrente con aviso y sin sobrescritura silenciosa; fondos ajenos pendientes no son financiación |
| Decisiones 22.7, 22.8 y ADR-004 | Presupuestos por categoría intactos: sin total mensual, sin ingreso, sin ajustes futuros |
| Decisión 22.13 | Un aporte se anula, nunca se edita |
| Decisión 28.3 | Sin liquidez, saldos ni flujo: van a sus specs |
| Decisión 28.6 | Sin sugerencias en v1 |
| Decisión 28.7 | Capa nueva; nombre con los comps |
| Decisión 28.8 | Ruta hija de Plan; avisos solo dentro de la app |
| Decisión 28.9 | Ingreso privado; sin ingresos ficticios por repartos no ejecutados |
| Decisión 28.10 | La cuota de un crédito entra completa, sin desglosar |
| Decisión 28.11 | Privado por defecto, sin «total del hogar» |
| Decisión 28.13 | Se mantiene el tope E2E |
| Decisión 28.16 | Umbrales de desactualización por tipo, visibles y calibrables |
| Decisión 29.4 | Sin «excedentes» ni «previsto frente a real» del total de previstos |
| Decisiones 32.1 a 32.5 | Uso real solo tras siete bloques (*enmendada por la 34.28: tras esta spec*); SC con datos ficticios; revalidación en nivel B |
| ADR-003 | Sin salida de la pareja en P0 |
| ADR-013 | Tablas controladas: lo nuevo entra en su inventario |
| ADR-015 | Un plan es una etiqueta; su presupuesto propio no se suma ni se resta con otros |
| ADR-016 | Vínculo 1:1 entre una instancia recurrente y su movimiento real |
| ADR-017 §3 | Lo previsto no se mezcla con lo real ni con un presupuesto; sin totales de ingresos previstos ni de aportes programados |
| ADR-018 §5 | Los aportes programados son privados |
| `docs/TESTING.md` | Tope de 6 specs E2E, ocupado por completo tras la 007 |

## Clarifications

### Session 2026-12-09 · Decisiones de los fundadores

Alejandro respondió el 9 de diciembre de 2026 a doce preguntas de un informe de
conciliación previo a esta spec (fuera del repo). Respuestas literales:

| Pregunta | Respuesta literal | Lo que queda |
| --- | --- | --- |
| P-1 · ¿Solo de cada uno o también de la pareja? | «Yo y Nosotros (Recomendado)» | Yo y Nosotros. En Nosotros se reparte lo que cada uno declara para «Lo de Nosotros», visto por persona (FR-020 a FR-027) |
| P-2 · ¿De dónde sale el ingreso del mes? | «Lo escribo yo (Recomendado)» | La base la escribe la persona y se mantiene de un mes al siguiente hasta que la cambia (FR-012), con umbral de desactualización (FR-010 a FR-015) |
| P-3 · ¿Relación con los presupuestos por categoría? · P-4 · ¿Entre qué destinos? | «Lista corta, aparte (Recomendado)» | Capas independientes con enlace desde Plan; lista cerrada de destinos (FR-030 a FR-036) |
| P-5 · ¿Se muestra lo comprometido sin confirmar? | «No, enlace a Recurrentes (Recomendado)» | Solo lo asignado y lo real, con enlace a Recurrentes (FR-044) |
| P-6 · ¿Meses futuros? | Horizonte: «Hasta 12 meses (Recomendado)». Vigencia: «Se repite + ajustes (Recomendado)» | Hasta 12 meses; la vigente se repite y cada mes futuro admite su ajuste; el cambio a mitad de mes rige desde el mes en curso y conserva los ajustes (FR-050 a FR-056) |
| P-7 a P-12 | «Sí, las seis (Recomendado)» | P-7 provisión = meta normal marcada en la distribución · P-8 en Nosotros, lo asignado a una meta compartida se declara ahí y lo programado solo se ve en Yo · P-9 «Sin asignar» con nota fija · P-10 sin cobertura teórica del fondo de emergencia · P-11 Inicio no cambia · P-12 cualquiera edita Nosotros, con versión e historial; lo común de cada uno, solo su dueño |

**Efecto documental** (lo concreta el Plan, no esta spec):

- **ADR-021 · Distribución mensual**, propuesto antes de Plan, con una sección de
  privacidad que fije las condiciones de FR-020 a FR-027 y el modelo de
  vigencia de FR-050 a FR-056.
- **ADR-017, ADR-018 y ADR-010 no llevan nota**, porque ninguna decisión los
  amplía. **La 29.4 no se enmienda.**
- **Notas de inventario**: ADR-013, el contrato de borrado (`scope.sql`,
  `closure.sql`) y la exportación.

### Lo que ya está decidido y esta spec no reabre

- Capa nueva (28.7), ruta hija de Plan (28.8), sin liquidez (28.3).
- Privado por defecto (28.11), ingreso privado (28.9), COP fija (§5.2).
- Sin sugerencias (28.6), avisos solo en la app (28.8), cuota sin desglosar (28.10).
- Tope E2E (28.13).
- Las doce respuestas de arriba.

### Session 2026-12-09 · Clarify

Alejandro respondió el 9 de diciembre de 2026 las cinco marcas `[NEEDS
CLARIFICATION]` que dejó la spec tras la revisión adversarial del gestor; el
gestor transmitió su texto a esta sesión. `/speckit-clarify` no se invocó: ADR-012
no exige una invocación humana para Clarify, y las respuestas se registran aquí a
mano, como en la 007. Respuestas literales:

| # | Marca | Respuesta literal | Lo que queda |
| --- | --- | --- | --- |
| C-1 | FR-012 · ¿Un ajuste de un mes puede cambiar la base de ese mes? | «Sí, solo ese mes (Recomendado)» | El ajuste de un mes puede tener su propia base, solo para ese mes: el mes con prima la reparte y el siguiente vuelve a la base vigente (FR-012) |
| C-2 | FR-013 · Valor inicial del umbral de desactualización de la base | «3 meses (Recomendado)» | 90 días, calibrable (FR-013) |
| C-3 | FR-016 · ¿El cero es una asignación declarada? | «Sí, 0 es una decisión (Recomendado)» | Un 0 escrito es una asignación declarada, «$0 asignado», distinta de «sin asignación» (FR-016) |
| C-4 | FR-047 y FR-047a · ¿Dónde se ejecuta en Yo lo propio de lo compartido? | «En «Lo de Nosotros» (Recomendado)» | La parte propia de los gastos compartidos y el aporte propio a una meta compartida se ejecutan en «Lo de Nosotros» si la persona tiene ese destino. Si no, la parte de los gastos va al día a día y los aportes, a metas (FR-047, FR-047a) |

C-4 respondió las dos marcas de FR-047 y FR-047a; por eso hay cuatro filas para
cinco marcas.

**Comprobaciones tras Clarify** (sin decisión nueva):

- **Ningún peso perdido ni contado dos veces en Yo.** Cada peso propio de lo
  compartido cae en un solo destino: con «Lo de Nosotros», ahí; sin él, la
  parte de gastos en el día a día (o en compromisos, si está vinculada, FR-043)
  y los aportes netos en metas. El uso de meta se descuenta según FR-042 (C-5).
  Yo y Nosotros siguen siendo vistas no aditivas (FR-046).
- **FR-047a no revela nada por resta en Nosotros.** Lo ejecutado de Yo no sale
  de Yo (FR-047b).
- **Precisión del redactor:** sin «Lo de Nosotros», la parte de un gasto
  compartido con vínculo ordinario a una instancia va a compromisos (FR-043),
  no al día a día literal de C-4, del mismo modo que FR-034 precisa la decisión 4.

### Session 2026-12-09 · Revisión GPT, ronda 1 (#170)

La ronda 1 de GPT sobre `0e160b1` (NO-GO documental acotado, F170-1 a F170-5 y
menores) dejó dos preguntas que el redactor no podía cerrar. El gestor se las
hizo a Alejandro el 9 de diciembre de 2026. Respuestas literales:

| # | Pregunta | Respuesta literal | Lo que queda |
| --- | --- | --- | --- |
| C-5 | F170-1 · Cuando las metas pagan un gasto compartido en proporción distinta del reparto, ¿dónde se ve la diferencia en el Yo de cada uno? | «En el mismo destino (Recomendado)» | En Yo, cada gasto se ejecuta en su destino por la parte de la persona menos el uso de sus propias metas en ese gasto, sin truncar; puede quedar negativo, en tono neutro. La suma coincide con DEC-G04. «Pagado con meta» queda como línea informativa (FR-042, FR-071) |
| C-6 | F170-4 · Al editar la distribución del mes en curso, ¿cómo se elige entre cambiar solo este mes o desde este mes? | «Juntia pregunta (Recomendado)» | «Solo este mes» crea o edita el ajuste de este mes; «Desde este mes» cambia la vigente desde el mes en curso y reemplaza el ajuste de este mes, si lo había, conservando los de los meses siguientes. Un mes futuro siempre se edita como ajuste (FR-053a) |

**Precisiones sin decisión nueva** (F170-2 a F170-5 y menores): solo los
vínculos ordinarios clasifican y lo que viene de una programación privada es
indistinguible del manual equivalente (FR-043, FR-043a); destino único y
exhaustivo de aportes y retiros, y marca de provisión exclusiva (FR-031,
FR-032, FR-032a); un ajuste es la distribución completa de su mes, sigue
ganando al llegar al mes en curso y hereda la base vigente con su fecha si no
tiene una propia (FR-052, FR-052a); lo asignado pasado es inmutable y lo
ejecutado pasado se recalcula (FR-054); ciclo mensual completo con reloj
controlado (FR-114, SC-009); y los menores en FR-025, FR-035, FR-036, FR-061,
FR-083, SC-003 y US8.

## User Scenarios & Testing *(mandatory)*

Personas ficticias: **Ana** y **Bruno**, pareja en Juntia. Importes ficticios y
redondos.

### User Story 1 - Crear mi distribución del mes en Yo (Priority: P1)

Ana entra a Plan y abre la distribución, que aún no existe. Escribe la base del
mes, $1.000.000 ficticio, y la reparte: día a día, compromisos recurrentes, una
meta y «Lo de Nosotros». Ve cuánto le queda sin asignar, con la nota de que no es
dinero disponible.

**Why this priority**: es el núcleo de la spec (propuesta B.1: «¿cómo queremos
distribuir nuestro dinero?») y la condición de todo lo demás.

**Independent Test**: crear una distribución en Yo y comprobar que se guarda con
autor, fecha y versión, que «Sin asignar» es la base menos lo asignado y que
Inicio, Actividad, Balance, presupuestos, Análisis y DEC-G04 dan exactamente las
mismas cifras que antes.

**Acceptance Scenarios**:

1. **Given** Ana sin distribución, **When** abre la ruta, **Then** ve un estado vacío diseñado que explica para qué sirve, sin ceros ni barras vacías (DEC-R01), y un único llamado a crearla.
2. **Given** Ana crea una distribución con base $1.000.000 y asigna $900.000, **When** la ve, **Then** lee «Sin asignar: $100.000» con la nota fija «Es lo que falta repartir en tu plan, no dinero disponible» (o el texto aprobado en los comps).
3. **Given** Ana asigna $1.100.000 sobre esa base, **When** la ve, **Then** lee en tono neutro que asignó $100.000 más de lo que indicó, sin rojo de alarma ni culpa, y puede guardar.
4. **Given** Ana con una distribución, **When** Bruno abre Plan en Yo o en Nosotros, **Then** no ve la base de Ana, ni sus destinos, ni lo sin asignar.
5. **Given** Ana con presupuestos por categoría activos, **When** ve su distribución, **Then** no aparecen sumados ni mostrados, y hay un enlace a Presupuestos.

---

### User Story 2 - Ver lo asignado frente a lo ejecutado (Priority: P1)

A mitad de mes, Ana mira cuánto lleva ejecutado en cada destino: sus gastos del
día a día, los compromisos recurrentes confirmados, lo neto que aportó a metas y
lo que va de lo común.

**Why this priority**: sin lo ejecutado, la distribución es una lista de
intenciones; es lo que la hace útil (propuesta B.1).

**Independent Test**: con un dataset ficticio que cubre cada regla de FR-040 a
FR-049, comparar lo ejecutado por destino con el valor esperado calculado a mano.

**Acceptance Scenarios**:

1. **Given** Ana registra un gasto privado de $50.000 sin vínculo, **When** ve la distribución, **Then** lo ejecutado del día a día sube $50.000 y ningún otro destino cambia.
2. **Given** Ana confirma una instancia recurrente de $200.000 (ADR-016), **When** ve la distribución, **Then** el gasto cuenta en compromisos recurrentes y no en el día a día.
3. **Given** Ana aporta $100.000 a una meta y retira $30.000 en el mes, **When** ve el destino de metas, **Then** lo ejecutado es $70.000 neto. Si retiró más de lo que aportó, el neto es negativo y se muestra en tono neutro.
4. **Given** Ana paga un gasto privado entero con una meta (ADR-010), **When** ve la distribución, **Then** ese gasto ejecuta $0 en su destino y aparece aparte como «Pagado con meta», solo como información.
5. **Given** un gasto compartido de $1.000.000, 50/50, pagado entero con una meta compartida con fondos de Ana y de Bruno en proporción 80/20, **When** cada uno ve su Yo, **Then** Ana ve −$300.000 en el destino del gasto y Bruno +$300.000, en tono neutro y con explicación; Nosotros ve 0 (FR-042).
6. **Given** Ana anula un gasto (ADR-007), **When** ve la distribución, **Then** sale de lo ejecutado; si lo edita, se recalcula.
7. **Given** Ana registra un reembolso como ingreso, **When** ve la distribución, **Then** lo ejecutado no baja, y la interfaz dice que los reembolsos anotados como ingreso no se descuentan (§5.4).
8. **Given** hay instancias recurrentes aún por confirmar, **When** Ana ve compromisos recurrentes, **Then** no aparecen como ejecutadas ni como comprometidas: hay un enlace a Recurrentes.

---

### User Story 3 - Declarar lo común y ver la distribución de Nosotros (Priority: P1)

Ana asigna $300.000 a «Lo de Nosotros» en su Yo; Bruno asigna su propia cifra.
En Nosotros, los dos ven lo que cada uno planea destinar a lo común, por persona,
y lo reparten entre los destinos de la pareja.

**Why this priority**: es lo que responde a «¿cómo queremos distribuir nuestro
dinero?» en pareja sin revelar ingresos (28.11; P-1).

**Independent Test**: con tres cuentas, comprobar que Nosotros muestra la cifra
declarada de cada uno, nunca su base, y que ninguna cifra, recuento, error ni
rótulo de Nosotros cambia al modificar la base privada de alguno.

**Acceptance Scenarios**:

1. **Given** Ana declaró $300.000 para lo común y Bruno $400.000, **When** cualquiera abre la distribución de Nosotros, **Then** ve las dos cifras por separado, rotuladas como intención: la propia en segunda persona («Lo que planeas destinar a lo común») y la del otro en tercera («Lo que Bruno planea destinar a lo común»), con la redacción final de los comps; nunca «aportaste» ni «recibió».
2. **Given** Bruno no declaró nada este mes, **When** Ana abre Nosotros, **Then** lee que Bruno no indicó nada para este mes; no se muestra $0 ni se suma como cero.
3. **Given** Ana cambia su base privada, **When** Bruno abre Nosotros, **Then** no cambia nada de lo que ve.
4. **Given** Ana declara para lo común más que su base, **When** guarda, **Then** Juntia no la frena ni le advierte contra su base en Nosotros; en su Yo rige el aviso neutro de asignación de más (US1-3).
5. **Given** las cifras declaradas, **When** se revisa Balance, `net_owed` y las métricas de §5.1, **Then** no cambian: la cifra no es un movimiento, ni un ingreso, ni una transferencia.

---

### User Story 4 - Mes siguiente y base desactualizada (Priority: P2)

Al empezar el mes, Ana encuentra su base y su distribución copiadas. Puede
cambiarlas. Si hace mucho que no actualiza la base, Juntia se lo indica.

**Why this priority**: sin la copia, la distribución se abandona al segundo mes;
sin la marca, la base vieja se toma por cierta (28.16).

**Independent Test**: avanzar el reloj de prueba de un mes al siguiente y pasado
el umbral, y comprobar la copia, la fecha visible y la marca de desactualizada.

**Acceptance Scenarios**:

1. **Given** Ana con una distribución vigente desde diciembre, **When** llega enero, **Then** rige la misma vigente (o el ajuste de enero, si lo hizo), con la misma base y la fecha en que la escribió. Un ajuste de diciembre no pasa a enero.
2. **Given** la base no se cambia desde hace más que el umbral, **When** Ana abre la distribución, **Then** la base aparece marcada como desactualizada, con su fecha, y una acción para revisarla.
3. **Given** Ana recibe un ingreso real distinto de la base o una prima, **When** abre la distribución, **Then** la base no cambia sola y no aparece ninguna comparación de ingreso previsto frente a real.

---

### User Story 5 - Provisiones y metas en la distribución (Priority: P2)

Ana tiene una meta «Seguro del carro» con fecha. En su distribución la marca como
provisión y le asigna una cifra mensual. Cuando vence, paga con «Pagar con una
meta».

**Why this priority**: separa lo que se aparta para gastos anuales del ahorro de
largo plazo (propuesta B.3) sin cambiar Metas.

**Independent Test**: marcar una meta como provisión, aportar varios meses y
pagar con meta; comprobar que los aportes cuentan una vez (en provisiones, en su
mes) y el pago con la propia meta ejecuta $0 en su destino (FR-042).

**Acceptance Scenarios**:

1. **Given** una meta privada con fecha, **When** Ana la marca como provisión en su distribución, **Then** en Metas la meta no cambia: ni tipo, ni estado, ni ledger.
2. **Given** la provisión, **When** Ana aporta en el mes, **Then** lo ejecutado de provisiones sube por el neto del mes.
3. **Given** el vencimiento, **When** Ana paga con la meta, **Then** el gasto aparece como «Pagado con meta» y ejecuta $0 en su destino, porque lo pagó entero con sus propias metas (FR-042).
4. **Given** una meta compartida, **When** Ana o Bruno asignan una cifra en la distribución de Nosotros, **Then** los dos ven esa cifra y los aportes reales con autor; lo que cada uno programó (ADR-018) solo lo ve su dueño en su Yo, y la cifra de Nosotros no se deriva de ello.

---

### User Story 6 - Planear meses futuros (Priority: P2)

Ana sabe que en un mes próximo vence un seguro y en otro hay un viaje. Ajusta esos
meses sin tocar los demás.

**Why this priority**: cubre los ejemplos de la propuesta B.4 sin escenarios ni
proyecciones.

**Independent Test**: crear ajustes en dos meses futuros, cambiar la vigente a
mitad de mes y comprobar qué rige en cada mes, pasado y futuro.

**Acceptance Scenarios**:

1. **Given** una distribución vigente, **When** Ana mira los meses siguientes, **Then** la ve repetida en cada mes, hasta 12 meses adelante.
2. **Given** Ana ajusta un mes futuro, **When** mira ese mes, **Then** rige el ajuste; los demás siguen con la vigente.
3. **Given** ajustes futuros, **When** Ana cambia la vigente a mitad de mes, **Then** el cambio rige desde el mes en curso y los ajustes futuros se conservan y siguen ganando en su mes.
4. **Given** meses pasados, **When** Ana cambia la vigente, **Then** los meses pasados no cambian y su historial se conserva.
5. **Given** el horizonte, **When** Ana intenta ajustar un mes más allá, **Then** no puede, y se le dice hasta dónde llega.

---

### User Story 7 - Editar Nosotros a la vez, con historial (Priority: P2)

Ana y Bruno editan la distribución de Nosotros casi al mismo tiempo.

**Why this priority**: sin el aviso, uno pierde los cambios del otro en silencio
(§15.5).

**Independent Test**: dos sesiones guardan sobre la misma versión; la segunda
recibe el aviso de conflicto y no sobrescribe.

**Acceptance Scenarios**:

1. **Given** Ana y Bruno abren la misma versión, **When** Ana guarda y luego Bruno guarda, **Then** Bruno ve que Ana la cambió, con sus cambios, y decide antes de guardar; nada se sobrescribe en silencio.
2. **Given** cualquier cambio en Nosotros, **When** se consulta el historial, **Then** muestra autor, fecha y versión de cada cambio.
3. **Given** la cifra que Ana declaró para lo común, **When** Bruno intenta cambiarla, **Then** no puede: solo la cambia su dueña, desde su Yo.
4. **Given** un cambio en Nosotros, **When** se guarda, **Then** no necesita aprobación del otro.

---

### User Story 8 - Uso a 390 y a 1440 px (Priority: P2)

Ana usa la distribución en el celular y en el computador.

**Why this priority**: 390 y 1440 px son obligatorios (`CLAUDE.md` 5).

**Independent Test**: recorrer US1 a US7 a 390 y a 1440 px, en Yo y en Nosotros,
en claro y en oscuro, con el texto al 200 %, y comprobar SC-008.

**Acceptance Scenarios**:

1. **Given** 390 px, **When** Ana crea y revisa su distribución en Yo, **Then** no hay scroll horizontal, los importes no se cortan y lo asignado y lo ejecutado de cada destino se leen en la misma vista.
2. **Given** 1440 px, **When** Ana la revisa, **Then** el diseño sigue los comps aprobados (FR-101), sin estirar filas hasta perder la lectura.
3. **Given** 390 y 1440 px, **When** Ana abre Nosotros, **Then** la cifra de lo común de cada uno, el «Sin asignar» (también el parcial, FR-025) y el aviso de conflicto (FR-060) se leen completos, sin cortar nombres ni importes.
4. **Given** el texto al 200 %, **When** Ana abre el historial y un mes futuro con ajuste, **Then** se leen autor, fecha y la marca del ajuste sin scroll horizontal.

---

### Edge Cases

- **Mes sin ajuste propio:** rige la vigente, no el ajuste del mes anterior (FR-012); si nunca hubo distribución, estado vacío (FR-003).
- **Mes pasado sin distribución:** no se puede crear una distribución para él; los meses pasados no cambian (P-6; FR-054). Se ve su consumo real en las vistas de siempre, no en la distribución.
- **Base vacía:** se puede asignar sin base; no hay «Sin asignar» y se dice por qué, sin tratar la base como cero.
- **Destino sin asignación:** se ve lo ejecutado sin barra de progreso inventada; sin asignación no es cero (DEC-R01).
- **«Otro»:** muestra lo asignado; lo real que la persona piense para él cae en el día a día, y la interfaz lo dice (FR-036).
- **Gasto con meta y fondos ajenos pendientes:** el uso pendiente no es uso de nadie hasta que se apruebe, así que la parte del gasto se ejecuta entera como consumo en su destino; al aprobarse, rechazarse o retirarse el uso, el mes se recalcula (§15.5; FR-042).
- **Metas propias que pagan más que la parte propia de un gasto compartido:** el destino del gasto queda negativo en el Yo de esa persona, en tono neutro y con explicación (FR-042; C-5).
- **Gasto movido de Yo a Nosotros (Mover a Pareja):** lo ejecutado de los dos contextos se recalcula sobre el estado efectivo.
- **Anulación de un aporte (22.13):** baja el neto de metas o provisiones.
- **Liquidación:** no se ejecuta en ningún destino.
- **Cuota de crédito recurrente:** entra completa en compromisos, con nota de que no se desglosa (28.10).
- **Gasto de un plan (ADR-015):** cae donde caiga por las reglas (día a día o compromisos); el presupuesto propio del plan no se suma ni se resta.
- **Gasto con fecha en un mes pasado registrado hoy:** cuenta en el mes de su fecha; el mes pasado cambia su ejecutado, no su asignación.
- **Meta archivada o completada con asignación:** la asignación se conserva en los meses pasados; en los futuros se dice que la meta ya no está activa. `[P]` El tratamiento visual va a los comps.
- **Meta compartida en la que solo uno aporta:** lo ejecutado de Nosotros cuenta todos los aportes reales; en Yo, el aporte propio de cada uno cae en su «Lo de Nosotros» o, sin ese destino, en metas (FR-047a).
- **Conflicto de edición en Yo** (la misma persona en dos dispositivos): mismo aviso que en Nosotros (FR-060).
- **Cambio de mes a medianoche en `America/Bogota`:** el mes se determina en esa zona.
- **Salida de la pareja:** no existe en P0 (ADR-003). Queda pendiente para su ADR: qué pasa con la distribución de Nosotros y con lo que declaró quien se va.

## Requirements *(mandatory)*

### Functional Requirements

#### Existencia y estados (DEC-R01; 28.7; 28.8)

- **FR-001**: Cada persona puede tener, o no, una distribución en Yo; la pareja puede tener, o no, una distribución en Nosotros. Ninguna es obligatoria.
- **FR-002**: La distribución vive en una ruta hija de Plan. La navegación de §15.3 no gana destinos y **Inicio no cambia** (P-11).
- **FR-003**: Sin distribución hay un estado vacío diseñado, con un solo llamado a crearla, sin ceros ni barras vacías.
- **FR-004**: Los estados parcial (sin base, destinos sin asignar), desactualizado (FR-013), de conflicto (FR-060) y de error de carga o de guardado tienen diseño propio, aprobado en los comps. Un error de guardado conserva lo escrito y permite reintentar sin duplicar (FR-062); un error de carga no muestra ceros ni una distribución vacía en su lugar.
- **FR-005**: No se crea una distribución para un mes pasado que no la tenía: los meses pasados no cambian (P-6; FR-054).

#### Base del mes (P-2; 28.9; 28.16; 29.4)

- **FR-010**: En Yo, la persona escribe una base mensual en pesos enteros. Es privada: solo la ve su dueña.
- **FR-011**: La base no se deriva de recurrencias de ingreso, de ingresos reales ni de nada más. Ninguna asignación se precarga ni se deriva de lo previsto: ni de Recurrentes ni de los aportes programados (29.4; ADR-017 §3; ADR-018 §5).
- **FR-012**: Cada mes rige la versión vigente o, si existe, su ajuste de ese mes (FR-051 y FR-052); un ajuste nunca se arrastra al mes siguiente. La base se mantiene hasta que la persona la cambia. **Un ajuste de un mes puede tener su propia base, solo para ese mes** (Clarify C-1): por ejemplo, el mes con prima reparte una base mayor y el siguiente vuelve a la base vigente. Cambiar la base de la vigente rige desde el mes en curso (FR-053).
- **FR-013**: Se muestra la fecha en que se escribió la base que rige el mes (la propia del ajuste o la heredada, FR-052a). Pasado un umbral calibrable del tipo «base declarada» (28.16), se marca como desactualizada, con una acción para revisarla. **Valor inicial del umbral: 90 días** desde que se escribió la base que rige el mes, calibrable con evidencia de uso (Clarify C-2; 28.16). La base propia de un ajuste (FR-012) lleva su fecha y se juzga por ella.
- **FR-014**: Un ingreso real, una prima o un ingreso extra no cambian la base solos.
- **FR-015**: Nunca se muestra ingreso previsto frente a real, ni se compara la base con los ingresos reales (29.4; ADR-017 §3).
- **FR-016**: Toda cifra de la distribución (base, asignaciones y lo común) es un entero en pesos COP (§5.2), con los mismos límites de importe que la captura de movimientos, y sin negativos. Una base vacía es «sin base», no cero; una asignación vacía es «sin asignación», no cero (DEC-R01). **Un 0 escrito es una asignación declarada** y se muestra como «$0 asignado», distinta de «sin asignación» (Clarify C-3). Lo mismo para la cifra de lo común: un 0 declarado no es «no indicó nada» (FR-023).

#### Lo común y la distribución de Nosotros (P-1; P-8; P-12; 28.9; 28.11)

- **FR-020**: En Yo, el destino «Lo de Nosotros» es la cifra que la persona **planea** destinar a lo común en el mes. Es declarada: no se valida contra la base privada ni se deriva de ella.
- **FR-021**: En Nosotros, la pareja ve la cifra de cada uno **por persona**, nunca la base de la que sale ni ningún otro dato de su Yo.
- **FR-022**: Nada de Nosotros depende de la base privada: ni cifras, ni recuentos, ni errores, ni rótulos, ni estados. Tampoco por canales laterales: guardar la base o la distribución de Yo no sube la versión de Nosotros, ni cambia su fecha de actualización, ni causa conflictos o avisos allí. Solo un cambio de la cifra de lo común (FR-020) se refleja en Nosotros.
- **FR-023**: Si una persona no declaró nada para el mes, Nosotros lo dice expresamente y no lo trata como cero.
- **FR-024**: La cifra no es un ingreso de Nosotros ni de la otra persona, ni un movimiento, ni una transferencia. No entra en Balance, `net_owed` ni ninguna métrica de §5.1. Se rotula como intención; nunca «aportaste», «recibió» ni «ingreso».
- **FR-025**: La distribución de Nosotros reparte entre sus destinos (FR-030, salvo «Lo de Nosotros») lo que los dos declararon. Su «Sin asignar» es lo declarado por los dos menos lo asignado en Nosotros, y se muestra junto al desglose por persona. Si alguno no declaró, «Sin asignar» se calcula solo con lo declarado, se rotula como parcial y nombra a quien no indicó nada; la falta nunca se suma como $0 (DEC-R01). Un $0 declarado sí cuenta (C-3).
- **FR-026**: Lo asignado a una meta compartida en Nosotros es una cifra declarada en Nosotros, nunca derivada de los aportes programados de cada uno, que siguen siendo privados (ADR-018 §5).
- **FR-027**: La cifra de lo común de cada persona solo la cambia su dueña.

#### Destinos (P-3; P-4; P-7; ADR-015)

- **FR-030**: Lista cerrada de destinos: día a día, compromisos recurrentes, provisiones, metas, «Lo de Nosotros» (solo en Yo) y «otro», con nombre propio.
- **FR-031**: Provisiones y metas se asignan por meta: en Yo, solo metas privadas de la persona; en Nosotros, solo metas compartidas. **En Yo no hay asignaciones a metas compartidas** (P-8; 34.6).
- **FR-032**: Una provisión es una meta normal, con fecha, que la persona marca como «provisión» **en la distribución**. La marca no cambia la meta, su tipo, su estado, su ledger ni ADR-010. **La marca es exclusiva:** en la distribución que rige un mes, una meta es provisión o no lo es, y su asignación, si la tiene, está en un solo destino (provisiones o metas). La marca de una meta privada vive en el Yo de su dueña; la de una compartida, en Nosotros.
- **FR-032a**: **Destino único y exhaustivo de cada aporte o retiro real** del mes, con o sin asignación (sin asignación no se inventa una: se muestra lo ejecutado sin barra ni porcentaje, DEC-R01):
  - en Yo, a una meta privada propia: en provisiones si la meta está marcada como provisión en la distribución que rige el mes, y en metas si no;
  - en Yo, el aporte o retiro propio a una meta compartida: en «Lo de Nosotros» si la persona tiene ese destino ese mes, y en metas si no (FR-047a; 34.10). Nunca en provisiones de Yo;
  - en Nosotros, todo aporte o retiro a una meta compartida: en provisiones si la meta está marcada como provisión en la distribución de Nosotros que rige el mes, y en metas si no.

  «Tener el destino ese mes» significa que la distribución que rige el mes tiene una asignación declarada para «Lo de Nosotros», también de $0 (C-3).
- **FR-033**: La distribución no suma ni muestra los presupuestos por categoría; ofrece un enlace a ellos. La 22.7 y la 22.8 quedan intactas.
- **FR-034**: Un plan (ADR-015) no es un destino; su gasto cae por las reglas de lo ejecutado (FR-040 a FR-049), que precisan el «ya está en el día a día» de la decisión 4: en el día a día o, si está vinculado a una instancia, en compromisos. Los viajes se ahorran con metas (decisión 4).
- **FR-035**: Lo que se planea para abonos a deudas se **asigna** en «otro» hasta la spec de Créditos. Su pago real se **ejecuta** por las reglas de siempre: en compromisos si es una instancia recurrente vinculada (la cuota entra completa, con nota, 28.10) y en el día a día si no (FR-036).
- **FR-036**: «Otro» solo tiene lo asignado: ningún movimiento real se ejecuta en él. La interfaz dice que lo real correspondiente aparece en el día a día o en compromisos.

#### Lo ejecutado (no doble conteo; ADR-007; ADR-010; ADR-016; §5.1)

- **FR-040**: Cada peso real del mes cae en **un solo destino, o en ninguno**, calculado sobre el estado efectivo de los movimientos.
- **FR-041**: **Metas y provisiones:** lo ejecutado es neto, aportes menos retiros del mes que FR-032a lleva a ese destino. Puede ser negativo y se muestra en tono neutro.
- **FR-042**: **Gasto financiado con meta** (`gasto_financiado_con_meta`; Clarify C-5, 34.13). Cada gasto se ejecuta en el destino que le toca (FR-043, FR-045, FR-047) por **su consumo en el contexto menos el uso de meta atribuido en ese contexto**, sin truncar:
  - **en Yo**: `personal_consumption` del gasto menos el uso de **los fondos propios** de la persona en ese gasto (`goal_usage_allocations` propias; ADR-010; 004 FR-058 y FR-061), independiente del reparto;
  - **en Nosotros**: `group_total` del gasto menos todo el uso de metas compartidas en él.

  El resultado puede ser negativo (las metas propias pagaron más que la parte propia) y se muestra en tono neutro, con su explicación. Un gasto privado financiado del todo con meta da 0, como antes. Ejemplo ficticio: gasto compartido de $1.000.000, 50/50, pagado entero con una meta compartida con fondos 80/20: en el Yo de Ana, −$300.000; en el de Bruno, +$300.000; en Nosotros, 0. «Pagado con meta» se muestra además como línea informativa, que no se suma.

  **Ciclo de vida**, siempre sobre el estado efectivo: la financiación parcial es el mismo cálculo con el uso que haya; el uso de fondos ajenos todavía **pendiente** no es uso de nadie (§15.5) y su parte cuenta como dinero nuevo del consumo de cada uno; al **aprobarse**, pasa a ser uso de su dueño y el mes se recalcula; al **rechazarse**, retirarse el uso o **anularse** el gasto o el uso, se recalcula igual. ADR-010 no cambia.
- **FR-043**: **Compromisos recurrentes:** los gastos reales con un **vínculo ordinario** a una instancia del mismo contexto (ADR-016; 007 FR-014a), por lo que dice FR-042. La trazabilidad privada de una sustitución técnica (Mover a Pareja y su Deshacer; 007 FR-018a) **no es un vínculo ordinario y nunca clasifica**, ni en Yo ni en Nosotros: un gasto compartido que viene de una recurrencia privada se clasifica en Nosotros igual que el gasto manual equivalente mientras no tenga un vínculo ordinario compartido, y en Yo su parte sigue FR-047. Ninguna clasificación, importe, agregado, rótulo ni error revela que exista una programación privada (007 F101-2).
- **FR-043a**: Un aporte confirmado desde un aporte programado se ejecuta exactamente igual que un aporte manual equivalente (FR-032a): la distribución no distingue su origen en ningún destino, importe ni agregado (ADR-018 §5; 007 F101-2).
- **FR-044**: Lo previsto sin confirmar no aparece como ejecutado ni como comprometido; hay un enlace a Recurrentes (P-5).
- **FR-045**: **Día a día:** el resto del consumo real del mes.
- **FR-046**: **Yo** cuenta lo compartido por la parte asignada a la persona (`personal_consumption`), nunca por lo pagado (`gross_paid`); **Nosotros** cuenta `group_total`. Las dos vistas no son aditivas, y la interfaz no las suma.
- **FR-047**: En Yo, la parte de la persona en los gastos compartidos (`personal_consumption`, FR-046) se ejecuta en «Lo de Nosotros» si tiene ese destino ese mes, y en el día a día si no (Clarify C-4). Sigue las reglas de FR-042 y FR-043: se ejecuta la parte propia menos el uso de los fondos propios en ese gasto; con «Lo de Nosotros», también la parte vinculada a una instancia compartida va ahí; sin ese destino, esa parte va a compromisos recurrentes (FR-043), que precisa el «día a día» de la respuesta igual que FR-034 precisa el de la decisión 4.
- **FR-047a**: En Yo, el aporte propio a una meta compartida, neto de los retiros propios como en FR-041, se ejecuta en «Lo de Nosotros» si la persona tiene ese destino ese mes, y en metas si no (Clarify C-4). Así cae en un solo destino de Yo y ninguno queda fuera.
- **FR-047b**: Lo ejecutado de Yo, también el de «Lo de Nosotros», nunca se muestra en Nosotros ni en ningún otro lugar fuera del Yo de su dueña. Lo único de Yo que llega a Nosotros es la cifra de lo común (FR-021, FR-080).
- **FR-048**: **Correcciones:** una anulación saca el movimiento de lo ejecutado; una edición lo recalcula; una anulación de aporte (22.13) baja el neto de metas; un reembolso completo representado como anulación lo baja. Un reembolso anotado como ingreso **no** baja lo ejecutado, y la interfaz lo dice (§5.4).
- **FR-049**: Ingresos reales y liquidaciones no se ejecutan en ningún destino.

#### Meses futuros (P-6)

- **FR-050**: Se puede ver y ajustar hasta 12 meses adelante; el horizonte es calibrable.
- **FR-051**: La distribución vigente se repite cada mes hasta que se cambia.
- **FR-052**: Cada mes futuro puede tener su ajuste, que gana sobre la vigente solo en ese mes. **Un ajuste es la distribución completa de su mes** (todas sus asignaciones y marcas): un cambio posterior de la vigente no lo altera. Cuando el mes de un ajuste llega a ser el mes en curso, el ajuste sigue ganando.
- **FR-052a**: **Base de un ajuste.** Si tiene base propia (C-1), rige solo en su mes, con su fecha. Si no la tiene, hereda la base de la vigente **y su fecha**, sigue sus cambios y se juzga por esa fecha para la desactualización (FR-013).
- **FR-053**: Cambiar la vigente a mitad de mes rige desde el mes en curso y conserva los ajustes futuros, que siguen ganando en su mes.
- **FR-053a**: **Editar el mes en curso** (Clarify C-6, 34.14): Juntia pregunta. «Solo este mes» crea o edita el ajuste de este mes. «Desde este mes» cambia la vigente desde el mes en curso (FR-053); si este mes tenía un ajuste, el cambio lo reemplaza en este mes, y los ajustes de los meses siguientes se conservan. **Un mes futuro siempre se edita como ajuste.**
- **FR-054**: Los meses pasados no cambian y conservan su historial. **Lo asignado** de un mes pasado (vigente o ajuste, con su base) es inmutable; **lo ejecutado** de un mes pasado se recalcula sobre el estado efectivo cuando hay correcciones o movimientos con fecha en ese mes (FR-048).
- **FR-055**: Es un modelo propio de la capa nueva; no cambia la regla de versiones de presupuestos de la 22.7.
- **FR-056**: Un mes futuro muestra lo asignado; lo ejecutado solo existe para el mes en curso y los pasados.

#### Edición, versión e historial (P-12; §15.5)

- **FR-060**: Cualquiera de los dos edita la distribución de Nosotros sin segunda aprobación. Toda escritura parte de una versión; si otra escritura la cambió antes, se avisa con lo cambiado y no se sobrescribe en silencio. Lo mismo rige para la de Yo entre dispositivos.
- **FR-061**: **Contrato de auditoría.** Cada escritura (crear, cambiar la vigente, crear o cambiar un ajuste, cambiar la base, la cifra de lo común o una marca de provisión) queda registrada con autor, fecha y hora, versión anterior y nueva, y qué cambió. El registro solo se añade: no se edita ni se borra fuera del borrado de cuenta (FR-091), y una corrección es una versión nueva. El historial se consulta desde la distribución: el de Yo, solo su dueña; el de Nosotros, los dos.
- **FR-062**: Las escrituras son idempotentes: reintentar el mismo envío no crea versiones ni duplicados.

#### Copy y tono (DEC-R17; DEC-G04; 29.4)

- **FR-070**: «Sin asignar» lleva siempre la nota fija de que no es dinero disponible; asignar de más se dice en tono neutro.
- **FR-071**: La distribución nunca afirma «te alcanza», «puedes pagarlo», «dinero disponible», «excedente» ni «Total gastado», ni presenta `total_destinado_neto` como número héroe. **Equivalencia exacta:** la suma de lo ejecutado de todos los destinos de un contexto en un mes es igual a su `total_destinado_neto` de ese mes (§15.4; `docs/CONVENTIONS.md`), en Yo y en Nosotros, sin truncar negativos; la línea «Pagado con meta» no se suma. Aun así, no se muestra un «total ejecutado» como cifra héroe ni rotulado «gastado» (DEC-G04).
- **FR-072**: El copy final sale de los comps y de `docs/CONVENTIONS.md`; el nombre visible, de la 28.7.

#### Privacidad (28.11; 28.9; ADR-018)

- **FR-080**: La distribución de Yo, su base y sus destinos son visibles solo para su dueña. Salvo lo que revela la cifra de lo común (FR-021, FR-023), nada permite a la otra persona ni a un tercero inferir la existencia ni el contenido de su Yo. Con n = 2, que alguien declaró o no declaró lo común sí se sabe, por diseño; ADR-021 lo fija en su sección de privacidad.
- **FR-081**: De Yo hacia Nosotros solo pasa la cifra de lo común de cada uno (FR-021).
- **FR-082**: No hay «total del hogar» ni agregado que combine lo privado de los dos.
- **FR-083**: La privacidad de FR-080 y FR-081 rige también en el **historial**, las **versiones**, la **exportación** y los **errores**. El historial y las versiones de Nosotros no contienen nada de Yo salvo la cifra de lo común y su autor. La exportación de una persona no incluye el Yo de la otra. Ningún error, aviso de conflicto ni validación que vea una persona menciona o depende del Yo de la otra.

#### Ciclo de vida, exportación, borrado y auditoría (ADR-013; 25.3)

- **FR-090**: La exportación JSON + CSV de lo autorizado (§15.5) incluye la distribución de Yo de quien exporta y la de Nosotros.
- **FR-091**: El borrado de cuenta sigue el procedimiento manual de la 25.3: lo de Yo se borra con la persona; con pareja activa se borra la pareja completa y lo de Nosotros con ella. Las tablas nuevas entran en `scope.sql`, `closure.sql` y en el inventario de ADR-013; el Plan lo concreta.
- **FR-092**: Las tablas nuevas entran en la copia y en su simulacro de restauración según los procedimientos vigentes; el Plan lo concreta.
- **FR-093**: La salida de la pareja queda pendiente de su ADR (ADR-003).

#### Accesibilidad, responsive y motion

- **FR-100**: 390 y 1440 px obligatorios; sin scroll horizontal de 360 a 1440 px; claro y oscuro; texto al 200 % sin cortar importes.
- **FR-101**: Iconografía Phosphor con `AppIcon` (DEC-V03); dirección I2 Bosque & Arena; comps aprobados antes de implementar la interfaz.

#### Pruebas y CI (ADR-011; 28.13)

- **FR-110**: Dominio: cada regla de FR-040 a FR-049, incluidas las correcciones; la vigencia de FR-050 a FR-056; e invariancia de §5.1, Balance, presupuestos y DEC-G04 con y sin distribución.
- **FR-111**: Integración de servidor: escrituras con versión y conflicto, idempotencia, la vigencia y los ajustes al cambiar de mes (FR-050 a FR-054) y la marca de desactualizada con reloj controlado.
- **FR-112**: pgTAP con tres cuentas: privacidad de Yo y de la base, lo común por persona en Nosotros, la cifra de lo común solo editable por su dueña, sin acceso de terceros, también en el historial, las versiones y la exportación (FR-083). **Pruebas comparativas** (FR-043, FR-043a): dos conjuntos de datos idénticos salvo que, en uno, un gasto compartido viene de una recurrencia privada de Ana por Mover a Pareja y, en el otro, se anotó a mano; y lo mismo con un aporte confirmado desde un aporte programado frente a uno manual. Para Bruno, la distribución de Nosotros, sus destinos, importes, historial, exportación y errores son idénticos en los dos.
- **FR-114**: **Ciclo mensual completo con reloj controlado** (32.2, que sustituye la observación real por esta prueba ficticia; 32.3). Una prueba integrada recorre un mes de punta a punta en Yo y en Nosotros: distribución y base; gastos privados y compartidos, instancias confirmadas, aportes, retiros, gastos con meta (con fondos ajenos aprobados, rechazados y retirados) y liquidaciones; las correcciones de FR-048; el cierre del mes (lo asignado de ese mes queda inmutable y lo ejecutado se sigue recalculando con correcciones posteriores); el paso al mes siguiente con la vigencia de FR-050 a FR-054, un ajuste y la marca de desactualizada a los 90 días. **La revalidación longitudinal con datos reales** de al menos un ciclo mensual completo (32.3; análisis §8.3) **se conserva en el nivel B** y es distinta de la validación inicial de 7 días.
- **FR-113**: **Ninguna spec E2E nueva**: el tope está en 6 de 6 desde la 007 (`docs/TESTING.md`; 007 `tasks.md`). Si hace falta un recorrido de punta a punta, va como caso dentro de una spec E2E existente; el Plan elige cuál. Si no cabe, se detiene y se plantea, sin aumentar el tope (28.13).

#### Fuera de alcance (explícito)

- Disponible, saldo, liquidez y flujo previsto frente a real (Flujo y liquidez; 28.3; DEC-R17).
- Sugerencias y promedios (28.6; spec S).
- Cuentas, transferencias y patrimonio (Cuentas, activos y patrimonio).
- Desglose y amortización de cuotas (Créditos y deudas; 28.10).
- Ingreso compartido (28.9).
- Escenarios y proyecciones (Proyecciones y escenarios).
- Cambios a los presupuestos por categoría (22.7, 22.8).
- Notificaciones push o por correo (28.8).
- Reembolsos parciales (modelo `refunds`, §5.4).
- Fondo de emergencia, también su cobertura teórica (P-10; Flujo y liquidez).
- Lo comprometido sin confirmar dentro de la distribución (P-5).
- Salida de la pareja (ADR-003).

### Key Entities *(conceptuales; la forma la fijan ADR-021 y el Plan)*

- **Distribución**: de una persona (Yo) o de la pareja (Nosotros); tiene una versión vigente y ajustes por mes.
- **Versión vigente**: la base (solo en Yo), las asignaciones por destino y las marcas de provisión que rigen desde un mes hasta que se cambian («Desde este mes», FR-053a); con autor, fecha y versión.
- **Ajuste de mes**: la distribución completa de un mes, del en curso o de uno futuro dentro del horizonte, que gana sobre la vigente solo en ese mes (FR-052); con base propia opcional (C-1) o heredada con su fecha (FR-052a).
- **Base declarada**: cifra privada de Yo, con su fecha de escritura y su estado de desactualización (90 días, calibrable).
- **Asignación**: cifra declarada para un destino del mes (y, en metas y provisiones, para una meta concreta: privadas en Yo, compartidas en Nosotros); incluye la de «Lo de Nosotros». Vacía ≠ $0 (C-3).
- **Marca de provisión**: atributo exclusivo de una meta dentro de la distribución que rige un mes; no de la meta (FR-032).
- **Mes rige**: para cada contexto y mes, la vigente o su ajuste. Lo asignado de un mes pasado es inmutable; lo ejecutado se recalcula (FR-054).
- **Ejecutado del mes**: valor calculado por destino sobre el estado efectivo, sin almacenarse como movimiento; nunca entra en §5.1. Su suma por contexto es `total_destinado_neto` (FR-071).
- **Historial**: registro de auditoría de solo añadir, con autor, fecha, versiones y cambio (FR-061), con la privacidad de FR-083.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Todos se verifican con datos ficticios (32.2, 32.5); la revalidación con datos
reales va al nivel B (32.3).

- **SC-001**: Una persona crea su primera distribución en Yo, con base y al menos cuatro destinos, en menos de 3 minutos a 390 px, sin ayuda.
- **SC-002**: Con el dataset ficticio de las reglas de lo ejecutado, el valor por destino coincide con el esperado calculado a mano en el 100 % de los casos, incluidas las correcciones de FR-048 y el ciclo de vida de FR-042 (financiación parcial y completa, aprobación, rechazo, retiro del uso y anulación), ningún peso cae en dos destinos y la suma de los destinos es igual a `total_destinado_neto` del contexto en el 100 % de los meses (FR-071).
- **SC-003**: Crear, editar o ajustar una distribución (la spec no define borrarla; su eliminación solo ocurre con el borrado de cuenta, FR-091) deja exactamente iguales (0 diferencias) Inicio, Actividad, Balance, presupuestos, Análisis, DEC-G04 y las métricas de §5.1.
- **SC-004**: En las pruebas con tres cuentas, 0 lecturas de la base o de la distribución de Yo por la otra persona o por un tercero; Nosotros muestra la cifra de lo común por persona en el 100 % de los casos; y en las pruebas comparativas de FR-112, 0 diferencias para Bruno entre el gasto o el aporte que viene de una programación privada de Ana y el manual equivalente.
- **SC-005**: En el 100 % de las escrituras concurrentes simuladas sobre la misma versión, la segunda recibe el aviso de conflicto y nada se sobrescribe en silencio.
- **SC-006**: En los textos de la distribución, 0 afirmaciones de disponibilidad o de solvencia («te alcanza», «puedes pagarlo», «tienes disponible», «excedente») y 0 rótulos «Total gastado», «aportaste», «recibió» o «ingreso» aplicados a la cifra de lo común (FR-024, FR-071). La nota fija de «Sin asignar» (FR-070), que niega la disponibilidad, no cuenta como aparición.
- **SC-007**: Los dos fundadores recorren US1 a US7 con escenarios ficticios representativos a 390 y a 1440 px y, sin ayuda, explican qué significa «Sin asignar» y por qué un gasto pagado con meta se ejecuta solo por la parte no pagada con sus propias metas, que puede ser negativa.
- **SC-008**: 0 violaciones graves o críticas de axe en claro y en oscuro, sin scroll horizontal de 360 a 1440 px, y CLS = 0 en la carga de la ruta.
- **SC-009**: La prueba del ciclo mensual completo de FR-114 pasa en el 100 % de sus comprobaciones, con datos ficticios y reloj controlado. Con datos reales, el ciclo mensual se revalida en el nivel B (32.3).

## Assumptions

- La moneda es COP fija y el mes se determina en `America/Bogota` (§5.2).
- «Otro» es **un** destino con nombre propio, como dice la respuesta P-4(a); si los comps muestran que hacen falta varios, vuelve a los fundadores.
- La cifra de «Lo de Nosotros» se repite y se ajusta por mes como cualquier otra asignación de Yo (FR-051, FR-052). El umbral de desactualización de FR-013 rige solo para la base.
- Lo ejecutado se calcula al leer, no se guarda como movimiento; el Plan decide cómo, sin cambiar las métricas existentes.
- Un gasto con fecha en un mes pasado cuenta en el mes de su fecha.
- Los avisos de desactualización y de conflicto son solo dentro de la app (28.8).

## Lo que hace falta para pasar a Plan

1. ~~Clarify de las cinco marcas `[NEEDS CLARIFICATION]` (FR-012, FR-013, FR-016, FR-047 y FR-047a).~~ **Hecho** el 9 de diciembre de 2026 («Session 2026-12-09 · Clarify»), registrado en el maestro §15.10, **decisión 34**.
2. ~~**ADR-021 · Distribución mensual** propuesto y aceptado, con su sección de privacidad (FR-020 a FR-027, FR-080 a FR-082), el modelo de vigencia (FR-050 a FR-056) y la regla de lo ejecutado (FR-040 a FR-049).~~ **Hecho**: aceptado el 10 de diciembre de 2026 (PR #172; maestro, decisión 34.11).
3. ~~Comps de Claude Design aprobados en Yo y en Nosotros, a 390 y 1440 px, con el nombre visible (28.7) y los estados de FR-003 y FR-004.~~ **Hecho**: comps aprobados el 10 de diciembre de 2026 como artifact de diseño, con el nombre visible «Distribución mensual» (maestro, decisión 34.24; `design-comps.md`, con las notas para la implementación).
4. Las notas de inventario (ADR-013, `scope.sql`, `closure.sql`, exportación) se escriben en el Plan.
5. **Precisiones no bloqueantes para ADR-021 y el Plan** (GO de GPT sobre `7311e58`), sin cambiar ningún FR:
   - probar el caso de participación económica cero en un gasto compartido con financiación propia positiva: el uso de los fondos propios se descuenta igual (FR-042), aunque la persona no tenga consumo individual en ese gasto;
   - extender las pruebas comparativas de privacidad de FR-112 al Yo del otro integrante, no solo a Nosotros;
   - distinguir en el modelo y en las pruebas la base heredada (FR-052a), la base vacía o «sin base» (FR-016) y la base de $0;
   - si ninguno de los dos declara lo común, no fabricar un «Sin asignar» parcial ni una base de $0 en Nosotros (FR-023, FR-025; DEC-R01);
   - en el caso límite de FR-042, los fondos ajenos pendientes no se descuentan, pero los propios ya aplicados en el mismo gasto sí.
