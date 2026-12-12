# ADR-023 — Cuentas, bienes y patrimonio: fotos declaradas, cálculo al leer y privacidad

**Estado:** **Aceptado** (12 de diciembre de 2026, GO definitivo de GPT sobre el PR #182, HEAD `6f033bc`), en el mismo PR y antes de su merge (ADR-012). Propuesto el mismo día en el PR documental de la spec 010 (decisión 34.27.6). Es el **ADR-f** del análisis (`docs/propuestas/analisis-planificacion-financiera.md` §6), con la parte de **ADR-g** (privacidad) y de **ADR-h** (frescura) que toca a esta capa. **Aplica las respuestas de Clarify** de la spec (C-1 a C-15), que los fundadores dieron el 12 de diciembre de 2026, todas en la opción (a), con el literal «y sobre las decisiones vamos con las recomendadas tuyas» (spec, «Session 2026-12-12 · Clarify»), registradas en el maestro como la **decisión 37** (C-*n* es la 37.*n*). No tiene propuestas `[P]` propias: sus decisiones de arquitectura salen de esas respuestas. **Alcance:** la spec 010.

**Cómo leer este ADR.** Decide **arquitectura**: qué se guarda, qué se calcula, qué no se toca y cómo se protege. Lo de producto está en la decisión 28 (28.8, 28.9, 28.11, 28.16), en la 35 y en las respuestas de Clarify. `[V]` es una verificación pendiente (maestro §15.9). Los nombres de tablas, columnas y funciones son **de trabajo**: el Plan los fija. **Todos los importes de los ejemplos son ficticios.**

## Contexto

La spec 010 responde «¿cuánto tenemos y cuánto debemos, a la fecha de cada dato?» con cuentas, productos, bienes y deudas declarados, y los créditos de la 009. El análisis dejó abiertas cuatro preguntas para el ADR-f: si los saldos son declarados, derivados o mixtos; cómo se corrige un saldo sin crear ingresos ni gastos ficticios; qué es una transferencia; y cuál es la política de inferencia que exige DEC-R17 antes de mostrar algo «disponible». Con las respuestas de Clarify (todas (a)):

- **Saldos (C-1):** declarados, como fotos con fecha. Corregir es escribir otra foto o anular una.
- **Transferencias (C-9):** no existen como movimiento en v1.
- **Liquidez (C-12):** un dato descriptivo por cuenta, sin cifra de «disponible». La política de inferencia de DEC-R17 **no** se decide aquí: es de Flujo y liquidez.
- **Métricas (C-10, C-11):** ninguna cambia; el ingreso sigue privado.
- **Contexto (C-4, C-5):** Yo XOR Nosotros, participación informativa, «tu parte» aparte y sin sumar.
- **Metas (C-6):** no se suman ni se vinculan.

**Lo que no se puede romper:** las métricas de §5.1 y DEC-G04, los presupuestos (ADR-004), el ledger de metas (ADR-010), la distribución mensual (ADR-021), los créditos y su contrato (ADR-022), el dinero en unidades menores (ADR-002), el acceso a datos (ADR-013), el ingreso privado de §7.3 y la privacidad de la 28.11.

## Decisión

### 1. Una capa nueva, fuera de `transactions` y de los créditos

Los elementos del patrimonio y sus fotos viven en tablas propias. **Ninguna foto se inserta en `transactions`** ni en el ledger de metas, las recurrencias, los presupuestos, la distribución ni las tablas de créditos. Por tanto, `gasto_consumo`, `group_total`, `personal_consumption`, `net_owed`, `total_destinado_neto`, los presupuestos, la distribución, las metas y los créditos dan exactamente lo mismo con o sin patrimonio. **No hay transferencias**: con saldos declarados, mover dinero entre cuentas propias se ve actualizando las dos fotos, y nada es gasto ni ingreso, así que el doble conteo no existe por construcción.

**Limitaciones que se dicen donde aparecen:** el capital de la cuota sigue contando como consumo (28.10, 35.1); la transferencia entre la pareja no se representa (28.9); una foto solo es tan fresca como su fecha.

### 2. Elementos y fotos

- **Elemento:** cuenta o producto (`account`), bien (`asset`) u otra deuda (`liability`), con un tipo de una lista cerrada por clase, nombre, contexto, titular legal informativo y estado `active` o `archived`. Eliminar uno con fotos lo archiva.
- **Foto:** un importe `≥ 0`, guardado en unidades menores (`bigint`, múltiplo de 100: pesos enteros, ADR-002) a una fecha no futura de `America/Bogota`, con autor. **De solo inserción**: un `UPDATE` solo puede anularla, un `DELETE` solo lo hace el borrado de cuenta. Rige la foto no anulada con la fecha mayor; entre las del mismo día, la registrada después, y si también coincide, la de `id` mayor (determinista). Una foto admite hasta $999.999.999.999, con una variante de la entrada monetaria que no sube el tope de las demás (Plan, R11). Un elemento sin fotos está «sin saldo» y no suma; un 0 escrito sí es un saldo de $0 (DEC-R01).
- Una foto no lleva versión esperada: no cambia el elemento, y dos fotos simultáneas quedan las dos (Plan, R2). Lo que cambia el elemento (nombre, tipo, participación, estado, vínculo) sí la lleva.
- Datos informativos que **nunca suman**: el valor de compra de un bien, el precio final de un inmueble sobre planos (C-8) y la disponibilidad y el vencimiento de una cuenta (C-12).

### 3. El cálculo: dominio puro, al leer, sin guardar

El patrimonio vive en `src/domain/net-worth/`, sin React, SDK ni base de datos (§7.2). **No se guarda ninguna cifra de patrimonio**: se calcula al leer, con los elementos visibles y su foto vigente y con los créditos visibles.

**Unidad del dominio: pesos enteros en `bigint`**, como el dominio de créditos (`creditBalanceAt` y `creditShares` dan pesos). La base guarda unidades menores (ADR-002); las conversiones viven **solo en la frontera** del servidor: ÷ 100 al leer una foto (exacto: múltiplos de 100), × 100 al escribirla y al formatear. «Activos» y «pasivos» son nombres internos: ninguna pantalla los muestra.

1. **Activos** de un contexto = Σ fotos vigentes de cuentas y bienes activos con alguna foto.
2. **Deudas** = Σ `creditBalanceAt(crédito, hoy)` de los créditos del contexto con estado activo (uno pagado o archivado se excluye por su estado) (ADR-022 §10, sin recalcular la tabla) + Σ fotos vigentes de otras deudas activas. Sin ninguna deuda vigente, las deudas son «ninguna» (`null`), no 0.
3. **Patrimonio neto** = activos − deudas, con «ninguna» como 0 solo en la resta; puede ser negativo.
4. **Parte de una persona** en un elemento de Nosotros = el reparto de mayor residuo con el desempate de ADR-002 (nota 20.8), elemento por elemento, con una función propia de patrimonio **sin tope** (`netWorthShares`). No se reutiliza `creditShares` porque delega en `splitAmount`, que lanza un error por encima de $999.999.999, y un bien puede valer más. En los créditos de Nosotros, la parte sale de su responsabilidad acordada con `creditShares` de la 009, sin cambios (ADR-022 §7): un crédito nunca supera ese tope.
5. **Desactualizado** = días desde la fecha de la foto > umbral de su tipo (C-13). Un dato desactualizado **sigue sumando** con su fecha; el resultado dice cuántos lo están.

La base **no** recalcula el patrimonio: valida las escrituras (tipos, signos, fechas, mismo contexto, participación que suma 100) y aplica la RLS. No hay una cifra de patrimonio que validar, a diferencia de la tabla de un crédito (ADR-022 §5). Todo en `bigint`; nunca `number` de JavaScript en el camino del dinero.

### 4. Escrituras, concurrencia, idempotencia y auditoría

Funciones `security definer` propiedad de `juntia_writer`, sin `BYPASSRLS` ni `service_role` (ADR-013). Cada escritura resuelve **primero** la idempotencia por `(actor, acción, clave)`, antes de cualquier validación, como ADR-022 §5. Las que cambian el elemento bloquean la fila y exigen la versión esperada; un conflicto se avisa sin sobrescribir (§15.5). «Revisar saldos» es **una** escritura con varias fotos, todas o ninguna. Un «sin cambio» lleva el id de la foto vigente que confirma; con las filas de los elementos bloqueadas, la base comprueba que lo sigue siendo y, si no, rechaza el lote sin escribir. Un importe nuevo explícito nunca se rechaza porque exista otra foto, y las fotos no se versionan (Plan, R3). Auditoría de solo inserción con actor, fecha y valores anteriores y nuevos (ADR-013 §4).

### 5. Vínculo de un bien con un crédito (C-7)

Una tabla aparte une un crédito de la 009 con un bien **del mismo contexto** (mismo dueño o mismo grupo), a lo sumo un bien por crédito. Es informativo: el bien muestra su valor menos el saldo de sus créditos, rotulado como estimado. **No cambia ninguna suma**: el crédito resta una sola vez, como deuda. **No añade columnas a `credits`** ni toca sus funciones: ADR-022 no cambia.

### 6. Contexto, participación y privacidad (C-4, C-5; 28.11)

- **Dueño XOR pareja**, como `savings_goals` y `credits`. Sin conversión de Yo a Nosotros en v1.
- **RLS:** un elemento de Yo y sus fotos solo los lee su dueño; uno de Nosotros, los integrantes activos. Las lecturas públicas dan **el mismo error** para un elemento ajeno que para uno inexistente.
- **Participación** (solo Nosotros): porcentajes enteros por integrante que suman 100, 50/50 por defecto. Informativa: **nunca** crea deuda, liquidación ni cambio en Balance, y no es la titularidad legal.
- **Agregados.** En Nosotros, solo elementos y créditos de Nosotros. En Yo, lo propio y, **aparte**, «tu parte de lo de Nosotros»; la lectura **no devuelve** una cifra que sume las dos, como ADR-022 §7 para los créditos. No existe un «total del hogar».
- **Nada del Yo del otro** llega a Nosotros: ni recuentos, errores, vínculos, avisos ni exportación. Los avisos al crear una otra deuda (nombre igual al de un crédito; lo que falta pagarle a la constructora con un inmueble sobre planos) los calcula una función pura del dominio que solo recibe elementos y créditos del mismo contexto que quien escribe ya puede leer (Plan, R10). Son una ayuda, no una garantía: no bloquean y comparan nombres. Vincular un bien con el crédito privado de otra persona da **el mismo error** que con un crédito inexistente.
- **Funciona sin compartir nada:** con todo en Yo, el patrimonio de Nosotros es su estado vacío, no una cifra.
- La exportación de cada persona lleva lo suyo y lo de Nosotros, nunca lo privado del otro. Los canales temporales son de nivel C (34.27.1).

### 7. Frescura (28.16)

Umbrales por tipo de elemento (`item_type`), en días, calibrables con evidencia de uso, con los valores iniciales de la decisión 37.13: 30 en ahorros, corriente y efectivo; 90 en CDT, fondo, bolsa, pensión voluntaria y otro producto; 30 en otras deudas; 365 en bienes. El umbral no depende de la disponibilidad. Viven en el dominio (`staleness`) como constantes versionadas con el código, no en la base: cambiarlos es un PR, no una migración. El saldo calculado de un crédito no se desactualiza; su saldo del extracto sigue el umbral de la 009 (35.4). Los avisos son solo dentro de la app (28.8).

### 8. Contrato de salida para las specs siguientes

- **Para Flujo y liquidez:** el saldo vigente de cada cuenta con su fecha, su tipo, su disponibilidad y su vencimiento, y las otras deudas con su fecha. **La política de inferencia de DEC-R17** y cualquier cifra de liquidez o «disponible» son de esa spec y de su ADR; este ADR no las fija.
- **Para Proyecciones y escenarios:** la función pura del patrimonio a una fecha y el historial de fotos de cada elemento. Es un **cálculo a una fecha** con las fotos de hasta ese día y el estado, la participación y los vínculos actuales; **no** una reconstrucción histórica exacta: la 010 no versiona en el tiempo condiciones ni participaciones.

Ninguna de esas specs reimplementa este cálculo ni el de los créditos.

### 9. Inventario de lo nuevo

Cuatro tablas controladas (elementos, fotos, participación y vínculo bien–crédito), cada una con RLS, funciones de escritura, idempotencia, auditoría, exportación, borrado de cuenta (`scope.sql` y `closure.sql`), copia y ensayo de restauración; si los triggers de solo inserción lo exigen, con un protocolo de carga propio, sin suspender triggers. La nota de ADR-013 que las lista la escribe el PR A. Con datos reales en producción (34.28), cada migración exige copia previa real y el «sí» de un fundador (32.4).

## Evidencia

Casos sintéticos P1 a P10 en `specs/010-cuentas-activos-patrimonio/contracts/casos-sinteticos.md`, con su resultado esperado calculado aparte, más pruebas de propiedad: el neto es activos menos deudas; las partes de cada elemento suman exactamente su valor; la foto vigente no depende del orden de lectura; el resultado es determinista. **Sin contraste externo**: no hay un algoritmo que contrastar con un banco (a diferencia de ADR-022 y la 28.15).

## Verificación pendiente [V]

| # | Qué | Cuándo |
| --- | --- | --- |
| V1 | P1 a P10 coinciden al peso en el dominio, incluido el saldo del crédito por `creditBalanceAt` | Pruebas del dominio |
| V2 | Una escritura con clave ya aplicada devuelve su resultado; una edición con versión vieja se rechaza sin escribir; una llamada directa a la RPC con datos inválidos no escribe ni audita | pgTAP e integración |
| V3 | RLS: ningún elemento de Yo es legible por la otra persona, también por agregados, vínculos, errores o exportación; las lecturas de Nosotros son idénticas con y sin elementos de Yo | pgTAP e integración |
| V4 | Con patrimonio y sin él, las métricas de §5.1, DEC-G04, los presupuestos, la distribución, las metas y los créditos dan exactamente lo mismo | Integración |
| V5 | El borrado de cuenta y la restauración cubren las tablas nuevas | Ensayo de restauración y `scope.sql` |
| V6 | Mantener los saldos no es una carga excesiva (SC-007) | Verificación humana; la calibración, en el nivel B (32.3) |

## Consecuencias

- **Lo bueno:** ninguna cifra existente cambia; corregir un saldo nunca crea movimientos ficticios; no hay transferencias que conciliar; el cálculo es puro y probado en su capa; los créditos se leen de su motor sin duplicarlo; las specs siguientes leen el contrato del §8.
- **Lo malo:** los saldos solo son tan frescos como su última foto, y la carga de actualizarlos es de las personas; la transferencia entre la pareja y el capital de la cuota siguen sin representarse; no se ve en qué cuenta está cada meta.
- **Lo que queda abierto:** la política de inferencia de DEC-R17 y la liquidez (Flujo y liquidez); ADR-j (ingreso compartido) y la rentabilidad de los inmuebles de inversión (Flujo y liquidez); sacar el capital del consumo, si algún día se decide, con su propio ADR; la gráfica de evolución (C-14), que se puede calcular con el historial sin migración.

## Alternativas consideradas

- **Saldos derivados de los movimientos** (C-1 (b)): cada gasto e ingreso contra una cuenta. Cambia Anotar y es doble partida en la práctica. Descartada en Clarify.
- **Mixto con conciliación** (C-1 (c)): suma las cargas de los dos modelos. Descartada en Clarify.
- **Transferencias como movimiento** (C-9 (b)): sin saldos derivados no tienen nada que mover.
- **Guardar el patrimonio calculado:** una segunda fuente de verdad que se desincroniza con cada foto o abono. El cálculo es barato.
- **Calcular el patrimonio en SQL:** exigiría recalcular en PL/pgSQL el saldo de los créditos, que la 009 solo valida.
- **Una tabla por clase:** la misma forma tres veces, con su RLS, exportación y borrado.
- **Reutilizar `creditShares` para la participación de los elementos:** lanza un error por encima de $999.999.999; bajar el tope de la foto dejaría fuera bienes reales, y quitar el tope de `splitAmount` tocaría el dinero de los gastos.
- **Metas como activos** (C-6 (c)): cuenta dos veces el mismo dinero.

## Referencias

- Maestro §2.4, §5.1, §5.2, §5.4, §5.6 (DEC-G01, DEC-G03, DEC-G04), §7.3, §7.4, §15.3, §15.5; decisiones 28.8, 28.9, 28.11, 28.16, 32.2 a 32.4, 34.27, 34.28, 35, 36 y 37
- `specs/010-cuentas-activos-patrimonio/spec.md` y `clarify-preguntas.md` (C-1 a C-15)
- ADR-002, ADR-007, ADR-010, ADR-013, ADR-021, ADR-022
- `docs/propuestas/analisis-planificacion-financiera.md` §6 (ADR-f, ADR-g, ADR-h, ADR-j), §7.1, §7.2
