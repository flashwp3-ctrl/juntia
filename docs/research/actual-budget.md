# Actual Budget y Juntia: comparación e iniciativas

**Estado:** investigación y propuesta (29 de diciembre de 2026; segunda ronda). **No es un roadmap ni abre specs.** Sus prioridades son
recomendaciones, no decisiones aprobadas.
**Autoridad:** ninguna. Manda `docs/JUNTIA_MASTER.md`; el orden vigente es el de su §11 y la decisión 28.
**Versiones comparadas:** Juntia `f35cbff28cdbe820395abe52dfcbf75872b6932e`; Actual `3158f785924fecfdb86a84575541b2c1a1e486f0`.
**Relacionados:** [código, licencias y matriz](actual-budget-codigo.md) · [propuesta de experimento](actual-budget-spike-captura.md) ·
[fichas A a J para el backlog](actual-budget-fichas.md)

> **La prioridad no cambia:** cerrar las verificaciones pendientes y usar Juntia con datos reales (T092 y T094). Nada de este
> documento es requisito para eso.

## 1. En corto

1. **Actual es mejor referencia para capturar y buscar; Juntia, para vivir en pareja.** No conviene un fork ni copiar su arquitectura.
2. **La mayor carencia de Juntia es que cada movimiento se anota a mano** y no guarda el comercio como dato.
3. **Importar extractos trae un riesgo escondido: el doble conteo.** Un extracto incluye pagos de tarjeta y traslados, y Juntia solo
   conoce «gasto» e «ingreso». La revisión tiene que poder excluirlos.
4. **Lo que da más por menos esfuerzo es la búsqueda en varios meses** y pasar de Análisis a los movimientos. No cambia el modelo.
5. **Los bancos conectados no sirven hoy.** SimpleFIN solo cubre Estados Unidos y Canadá.

### Cómo leer los estados

| Marca | Significado |
| --- | --- |
| **Existe** | Comprobado en el código de la versión indicada |
| **Pendiente de investigar** | Falta un dato para opinar |
| **Propuesta** | Idea de este documento, sin aprobar |
| **Decidido** | Ya aprobado por los fundadores; se cita la decisión |
| **Por autorizar** | Haría falta su «sí», una spec o un ADR |

## 2. Comparación

| Tema | Actual (existe) | Juntia (existe) |
| --- | --- | --- |
| Para quién | Una o varias personas; el [acceso](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/docs/docs/config/multi-user.md#L36-L53) se da al presupuesto completo | Dos personas con espacios Yo y Nosotros |
| Entrada | Manual, archivos y cinco proveedores bancarios | Manual, presets y recurrentes |
| Comercio | Dato propio, con alias y reglas | Solo cabe en la [descripción](../../supabase/migrations/20261105000200_controlled_tables.sql#L12) de 140 caracteres |
| Categorías | Personalizables, en grupos | [Lista fija](../../src/domain/transactions/index.ts#L4-L14): 12 de gasto y 1 de ingreso |
| Actividad | Búsqueda, filtros guardados y edición masiva | [Un mes](../../src/features/activity/load.ts#L34-L39), con [texto, tipo y categoría](../../src/features/activity/activity-filters.tsx#L11) |
| Reparto entre personas | La documentación propone [convenciones](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/docs/docs/budgeting/joint-accounts.md#L7-L19) con cuentas y categorías; no se encontró saldo ni liquidación entre personas | [Igual, por porcentaje o por importe](../../supabase/migrations/20261106000200_shared_money_tables.sql#L11-L17) |
| Dividir en categorías | Sí | No |
| Cuentas | Cada movimiento pertenece a una | [Saldos declarados](../../supabase/migrations/20261212130000_net_worth_tables.sql#L56-L71), sin vínculo con los movimientos |
| Conciliación | Sí | No |
| Reportes | Amplios y a medida | [Mes contra mes anterior](../../src/domain/analysis/index.ts#L2-L16) y [seis meses con gasto](../../src/features/analysis/load.ts#L71-L73) |
| Créditos | No se encontró un módulo de amortización | [Amortización](../../src/domain/credits/schedule.ts#L154) y [abonos](../../src/domain/credits/simulate.ts#L35-L45) |
| Sin conexión | Sí, es su base | No (ADR-006) |
| Importar / exportar | Ambos | Solo [exportar](../../src/lib/db/export.ts#L155-L172) |

## 3. Fortalezas de Juntia que hay que preservar

Comprobadas en el código. **No significa que Juntia sea más fácil o más rápida que Actual: eso no se ha medido.**

| Fortaleza | Evidencia | Qué la pondría en riesgo |
| --- | --- | --- |
| Privacidad por espacio: un movimiento es de una persona o de la pareja, nunca ambiguo | [Restricción](../../supabase/migrations/20261105000200_controlled_tables.sql#L19) y [lectura por fila](../../supabase/migrations/20261106000200_shared_money_tables.sql#L56-L58) | Importar directo a Nosotros |
| Reparto exacto y quién pagó | [Asignaciones](../../src/domain/allocations/index.ts#L19-L50) | Inferir pagador o reparto |
| Liquidaciones que no superan lo pendiente | [Función](../../supabase/migrations/20261106000400_shared_money_functions.sql#L269-L284) | Tomar un traslado bancario por liquidación |
| Metas con aportes por persona y aprobación para usar fondos ajenos | [Tablas](../../supabase/migrations/20261107221552_goals_tables.sql#L15-L49) | Una regla automática que use una meta |
| Dinero en enteros, también en la base | [Money](../../src/domain/money/index.ts) | Lectores que usan coma flotante |
| Repetir una operación no duplica | [Idempotencia](../../supabase/migrations/20261105000300_money_functions.sql#L42-L57) | Un importador por fuera de las funciones |
| Decir qué es un dato y qué no: nunca «te alcanza» | DEC-R17; decisiones 37.12 y 40.8 | Mostrar un «disponible» calculado |
| Proyecciones deterministas con supuestos a la vista | [Comparación](../../src/domain/projections/compare.ts#L25) | Probabilidades que parezcan promesas |

**Matices honestos.** La historia de cambios se guarda, pero no se encontró una pantalla general para verla. El importe pasa por un
número de JavaScript en el campo de entrada antes de convertirse en entero; está dentro del rango seguro. «Nosotros» son dos personas.

## 4. Limitaciones y oportunidades por iniciativa

### A. Smart Capture

- **Existe en Juntia:** presets, recurrentes y claves de repetición. **No existe:** importar, comercio, identificador del banco, cuenta.
- **Decidido:** la importación CSV está en **P2** (maestro §3, l.78). Las conexiones bancarias están fuera de MVP-1 (§2.4).
- **Propuesta relacionada:** «Captura rápida con comercio», anotada el 22 de diciembre y pendiente en el PR #205. **Es la misma familia
  con dos entradas:** archivo (muchos movimientos pasados) y atajo o aviso (uno, al momento). Comparten comercio, sugerencias y revisión.
- **El riesgo principal es el doble conteo.** Un extracto trae pagos de tarjeta, traslados entre cuentas propias, cuotas de crédito y
  devoluciones. Sin una forma de excluirlos, entrarían como gastos. Una primera versión puede **excluir**; clasificarlos de verdad es F.
- **Importar no es conciliar.** Importar añade movimientos; conciliar demuestra que cuadran con un saldo. Lo segundo es E.
- **Pendiente de investigar:** formato que exporta cada banco; qué permite iOS; cómo avisa cada banco.
- **Siguiente paso posible:** el [experimento aislado](actual-budget-spike-captura.md), por autorizar.

### B. Actividad avanzada

- **Existe:** búsqueda [solo por descripción](../../src/domain/transactions/index.ts#L117-L127) y dentro del mes cargado; un atajo de teclado (`N`).
- **No existe:** varios meses, rango de fechas o importes, filtros guardados, selección múltiple general, salto desde Análisis.
- **Propuesta, por partes:** (1) búsqueda en varios meses y salto desde Análisis; (2) filtro por importe y rango; (3) filtros guardados;
  (4) edición masiva. Las tres primeras solo leen.
- **Cuidado:** buscar en todo el historial debe hacerlo el servidor, por páginas; descargarlo gastaría transferencia. La edición masiva
  necesita una función atómica y respetar las versiones y las aprobaciones.
- **Dividir un gasto en categorías** es otra cosa: hoy hay [una categoría por movimiento](../../supabase/migrations/20261105000200_controlled_tables.sql#L10). Afecta presupuestos, análisis y planes, y se combina con el
  reparto entre personas. Va aparte y necesita ADR.

### C. Categorías y comercios

- **Decidido:** la lista fija actual, ampliada por los fundadores (la última, Domicilios, el 21 de diciembre).
- **Propuesta:** empezar por el **comercio como dato opcional**, porque A y las sugerencias dependen de él. Las categorías
  personalizadas van después: la lista es corta y no hay evidencia de que falten.
- **Aprendizaje:** «tres de las últimas cinco» de Actual es un buen punto de partida, pero **sugiriendo**, no aplicando.
- **Privacidad:** las sugerencias de una persona no pueden salir de sus gastos privados hacia la otra. Un comercio aprendido en Yo no
  debe aparecer sugerido a la pareja. En telemetría, el comercio está prohibido (maestro §7.4).

### D. Estadísticas

- **Decidido:** existe una spec futura de **estadísticas y sugerencias** (S), independiente y según evidencia (28.3), que necesita **varios
  meses** de historial real (32.3). **Esto entra ahí, no es una iniciativa nueva.**

| | Estadísticas descriptivas | Sugerencias de presupuesto (DEC-R01-S) |
| --- | --- | --- |
| Qué hacen | Cuentan lo que pasó: totales, comparaciones, tendencias | Proponen un importe futuro |
| Condición propia | Datos suficientes para lo que se muestra. Con pocos meses, se muestran pocos y se dice | Historial suficiente, borrador voluntario y editable, método e incertidumbre a la vista, nunca automático (maestro §5.3 y §8.2) |
| Ejemplo | «Mercado: este mes frente al anterior», que **ya existe** | «Prueba con este presupuesto para Mercado» |
| Límite común | DEC-R17: sin «te alcanza» | Igual, y además «Ahora no» y «No volver a sugerir» |

- **Atención a la regla vigente:** la 32.3 aplica «varios meses de historial real» a **toda la spec S**, no solo a las sugerencias. Técnicamente,
  algunas estadísticas descriptivas podrían hacerse antes; **adelantarlas exige una decisión de los fundadores**. Este documento no la toma.
- **Aporta el estudio:** usar mediana y no media; no contar como cero un mes sin datos; mostrar cuántos meses respaldan una cifra;
  separar atípicos; pasar de la gráfica a los movimientos.
- **Sankey:** se ve bien, pero no responde una pregunta que hayan hecho los fundadores. Se conserva como idea.

### E. Cuentas y conciliación

- **Decidido:** las cuentas son declaradas y en pesos (37.2). No hay cifra de «disponible» (37.12, 40.8).
- **Propuesta de modelo opcional,** con cuatro cifras que nunca se mezclan ni se rotulan igual:

| Cifra | De dónde sale |
| --- | --- |
| Saldo declarado | Lo escribe la persona, con fecha (**existe**) |
| Movimientos vinculados | Los que la persona asocia a la cuenta |
| Saldo calculado | Último declarado más o menos lo vinculado después |
| Saldo conciliado | La persona confirmó que coincide con el banco en una fecha |

- Quien no quiera vincular nada sigue igual. Una diferencia **se muestra**; un ajuste es un registro aparte y auditado, no un gasto.
- El efectivo casi nunca cuadra: mejor permitir solo declarar.
- **Por autorizar:** cambia la 010. Requiere spec y ADR, separada de importar.

### F. Modelo financiero

- **Decidido:** la cuota completa es gasto y ninguna métrica cambia (28.10, 35.1, 37.10); deudas informales fuera de créditos (35.2);
  tarjetas, UVR y tasa variable fuera del crédito v1 (28.14); `refunds` en P1 (maestro §7.3).

| Caso | Hoy en Juntia | Riesgo | Referencia de Actual |
| --- | --- | --- | --- |
| Compra con tarjeta | Se puede anotar como gasto; las tarjetas no tienen regla propia | A varias cuotas: **sin decidir** si cuenta completa o cuota a cuota | Gasto al comprar |
| Pago de la tarjeta | No tiene tipo propio | **Doble conteo** si se anota como gasto | Transferencia |
| Traslado entre cuentas propias | No tiene tipo propio | Gasto e ingreso ficticios | Transferencia |
| Retiro de efectivo | No tiene tipo propio | Doble conteo si se anotan retiro y gastos | Transferencia |
| Devolución total | Anulación, solo si revierte el gasto completo (maestro §5.4) | Ninguno si se cumple esa condición | Ingreso en la categoría |
| Devolución parcial | Sin implementar; P1 | El gasto queda inflado | Ingreso en la categoría |
| Cuota de crédito | Gasto completo | Ninguno, por decisión | No comparado |
| Préstamo entre personas | Fuera de créditos v1 | Tomarlo por gasto o ingreso | No comparado |

- **Propuesta:** un tipo «movimiento que no es gasto ni ingreso» resolvería las tres filas de transferencia sin tocar las métricas.
  Es difícil de revertir: ADR y aprobación. **No se propone reabrir** el trato de la cuota.

### G. Proyecciones avanzadas

- **Existe:** escenarios deterministas a partir de datos planeados y supuestos; no usa movimientos pasados
  ([tipos](../../src/domain/projections/types.ts#L36-L50)).
- **Propuesta:** mejorar el motor existente, sin otro paralelo. Primero sensibilidad («¿y si la tasa sube un punto?»), que es
  determinista. La rentabilidad inmobiliaria ya está en «Ideas sin decidir» y salió de v1 (43.11).
- **Monte Carlo:** Actual lo tiene con datos de Estados Unidos. En Juntia daría una falsa precisión sin series colombianas confiables.
- El historial como supuesto debe verse separado del plan, y depende de D.

### H. Portabilidad

- **Existe:** JSON y CSV. El archivo [no tiene número de versión](../../src/lib/db/export.ts#L159), deja fuera los identificadores internos y dice que no es una restauración.
- **Limitación registrada:** S-8 del backlog, sobre metas compartidas.
- **Propuesta, en orden:** (1) añadir versión de formato; (2) exportación completa; (3) importar un archivo de Juntia a una cuenta
  vacía, con comprobación de totales. Migrar desde Actual y una API no tienen usuario que las pida.
- **Cuidado:** la exportación de una persona no puede servir para recrear datos privados de la otra. Esto **no reemplaza** las copias.

### I. Otros países, mercado estadounidense y bancos

- **Existe:** los importes se guardan en unidades menores, pero todo exige pesos enteros. «COP» aparece en unos 40 archivos de código, y
  la zona de Bogotá en 18, además de las restricciones en SQL. Son conteos de búsqueda, aproximados.
- **Decidido:** multidivisa en P2; integraciones bancarias en la evolución posterior (maestro §3 y §11).
- **Idioma, moneda, zona y centavos son cambios distintos.** Ninguno hace falta mientras Juntia sea para los fundadores en Colombia.
- **Un gasto en dólares no necesita multidivisa:** hoy se anota en pesos.

**SimpleFIN, según sus páginas públicas** (consultadas el 29 de diciembre de 2026):

| Tema | Lo publicado |
| --- | --- |
| Cobertura | [Solo bancos de Estados Unidos y Canadá](https://beta-bridge.simplefin.org/search-institutions) |
| Precio | [1,50 USD al mes o 15 USD al año](https://beta-bridge.simplefin.org/), más impuestos, a cargo de cada usuario |
| Acceso | [Solo lectura](https://www.simplefin.org/protocol.html). Un código de un solo uso se cambia por una dirección que **incluye la credencial** |
| Límites | [Unas 24 consultas al día y 90 días por consulta](https://beta-bridge.simplefin.org/info/developers); superarlos puede desactivar el acceso |
| Revocación | El usuario puede desactivar el acceso; no se encontró el paso exacto en pantalla |
| Datos | La [política de privacidad](https://beta-bridge.simplefin.org/info/privacy) nombra a MX como proveedor; se borran en unas dos semanas tras quitar la conexión |
| Uso en un servicio con varios usuarios | [Los términos](https://beta-bridge.simplefin.org/info/terms) no lo prohíben ni lo autorizan. **Pendiente: preguntarles** |

**Conclusión sobre SimpleFIN:** no sirve para bancos colombianos. Solo tendría sentido con usuarios en esos países. Guardar esas
credenciales haría de Juntia un objetivo más valioso: exigiría cifrado con clave fuera de la base, revocación y un plan de incidentes.

**Mercado estadounidense: línea estratégica futura que se conserva.** Los fundadores pidieron el 29 de diciembre de 2026 mantenerla como
investigación. **No autoriza ningún cambio de alcance ni implementación.** Llegado el momento habría que responder:

| Tema | Pregunta |
| --- | --- |
| Propuesta diferencial | ¿Las parejas de allí valoran separar lo privado de lo compartido, los repartos, las liquidaciones y las metas con aprobación? Hace falta hablar con parejas, no suponerlo |
| Competencia | Qué ofrecen y cuánto cobran hoy las apps para parejas. [`competidores.md`](competidores.md) es de noviembre de 2026 y pide revalidarse |
| Localización | Inglés, fechas, formatos, zonas horarias, nómina quincenal y tono |
| Moneda | USD con centavos; una moneda por cuenta o por pareja antes que multidivisa |
| Bancos | SimpleFIN y alternativas: cobertura, permiso para un servicio con varios usuarios, costo y soporte |
| Privacidad y cumplimiento | Normas federales y estatales, términos, borrado y respuesta a incidentes, **con asesoría legal** |
| Operación | Vercel Hobby es solo para uso personal no comercial (maestro §7.1); haría falta otro plan, soporte y apertura al público (nivel C, 31.4) |

### J. Calidad, seguridad y rendimiento

- **Existe en Juntia:** conjuntos de referencia, casos con semilla, invariantes, pruebas de base de datos, accesibilidad y un laboratorio de
  rendimiento. **No se encontró** una librería de propiedades ni comparación de imágenes.
- **Propuesta barata:** adoptar la **lista** de casos de Actual al construir captura; más invariantes de fechas y redondeo.
- **Actual no demuestra ventaja en pruebas de propiedades:** la suya está omitida.
- **Seguridad:** archivos hostiles, pruebas de RLS para cada consulta nueva y límites de tamaño.
- **Rendimiento:** historiales de varios años con datos sintéticos, antes de buscar en todo el historial.
- **Regresión visual:** útil tras el rediseño, pero consume CI. **Offline:** solo como referencia; ADR-006 no cambia.

## 5. Impacto

| Iniciativa | Arquitectura | Datos | Privacidad y seguridad |
| --- | --- | --- | --- |
| A Captura | Lectura en el dispositivo; función de lote | Comercio, origen, identificador del banco | Archivo hostil; el extracto trae datos que no se necesitan: **no guardar el archivo** |
| B Actividad (leer) | Consulta paginada | Índices | Las mismas reglas de lectura |
| B Edición masiva | Función atómica | Ninguno | No saltarse aprobaciones |
| C Comercios | Sugerencias | Columna y alias | No filtrar hábitos entre Yo y Nosotros |
| D Estadísticas | Cálculo en el servidor | Ninguno al principio | Agregados solo de lo visible |
| E Cuentas | Motor de saldos | Vínculo con cuenta, conciliaciones | Una cuenta privada no aparece en un gasto de Nosotros |
| F Modelo | Afecta todas las métricas | Tipo nuevo, devoluciones | Baja; el riesgo es de cifras |
| G Proyecciones | Dentro del motor actual | Supuestos | Baja |
| H Portabilidad | Importador propio | Versión de formato | Datos de la otra persona |
| I Bancos | Servicio con credenciales | Conexiones y secretos | **La más alta** |
| J Calidad | Pruebas y límites | Datos sintéticos | Positiva: comprueba las demás |

## 6. Condiciones y dependencias

Cinco cosas distintas que la primera versión mezclaba:

### 6.1 Gates obligatorios que ya existen

Este documento **no los cambia, no los amplía ni los da por cumplidos**. Manda el maestro.

| Gate | Fuente |
| --- | --- |
| Ningún dato real antes de cerrar las filas de «Antes del uso con datos reales» | 34.28, 49.5 |
| T092 (escenario humano completo), con autorización de los fundadores; puede ser la primera sesión con datos reales | 30.7, 49.5 |
| T094 solo después de T092 | 32.1, 34.28, 36.3, 49.5 |
| Como máximo una spec en implementación y otra en documentación; ninguna empieza a implementarse hasta que sus dependencias y la anterior estén aceptadas | 28.18 |
| Gates de cada spec, ADR antes de una decisión difícil de revertir, copia previa a migrar con datos reales | ADR-012, 32.4 |

### 6.2 Periodos de observación aprobados

| Periodo | Qué condiciona | Fuente |
| --- | --- | --- |
| Siete días consecutivos de uso real, con despliegues congelados | La validación por uso real (nivel B) | 25.5, 30.6 |
| Un ciclo mensual completo de la distribución mensual | **Validar** ese bloque; ya no bloquea avanzar | 32.2, 32.3 |
| Un ciclo de actualización de saldos | Validar Cuentas y patrimonio; tampoco bloquea | 32.2, 32.3 |
| Varios meses de historial real | La spec de estadísticas y sugerencias | 32.3 |

### 6.3 Recomendación de observación, no aprobada como regla

**Usar Juntia cerca de un mes antes de elegir la siguiente iniciativa.** Es un consejo del gestor para priorizar con hechos. **No es un gate ni
una restricción universal:** los fundadores pueden empezar antes cualquier iniciativa que cumpla la §6.1. No aplica a correcciones de errores
ni de seguridad. Ayudaría anotar cuántos movimientos se registran por semana, cuántos se olvidan, cuántos son pagos de tarjeta o traslados
y cuántas veces se busca algo de otro mes.

### 6.4 Dependencias técnicas

Solo lo que una pieza necesita de otra. Las flechas no son permisos ni fechas.

```mermaid
flowchart LR
  X[Exclusión con motivo] --> A[A: importar archivos]
  C1[C: comercio como dato] --> S[C: sugerencias por comercio]
  C1 -. mejora .-> A
  F1[F: traslados como tipo propio] --> E[E: saldo calculado y conciliación]
  V[E: vincular movimiento y cuenta] --> E
  A -. facilita .-> E
  H1[H: versión del formato] --> H2[H: importar desde Juntia]
  D1[D: historial suficiente] --> D2[D: sugerencias de presupuesto]
  D1 --> G[G: historial como supuesto]
  L[I: moneda, idioma y zona] --> U[I: uso en otro país]
```

- La exclusión con motivo **no es** la iniciativa F: evita el doble conteo sin cambiar el modelo. F lo registraría de verdad.
- B (buscar en varios meses), H (versión del formato), G (sensibilidad) y J no dependen de otra iniciativa.

### 6.5 Autorizaciones humanas pendientes

Están en la §8. Que una iniciativa no tenga dependencias técnicas **no la autoriza**.

## 7. Prioridad recomendada

Es una **recomendación de investigación, sin aprobar**. Valor, esfuerzo y riesgo son juicio del gestor, no mediciones. «Evidencia» dice qué
tan sustentada está la necesidad. Los gates de la §6.1 van antes que toda la tabla.

| Orden sugerido | Iniciativa | Valor | Esfuerzo | Riesgo | Evidencia |
| --- | --- | --- | --- | --- | --- |
| 1 | B: varios meses y salto desde Análisis | Alto | Bajo | Bajo | Media: el límite existe; falta ver si molesta |
| 2 | C (comercio) con A (experimento) | Alto | Medio | Medio | Media: feedback externo; formato sin conocer |
| 3 | H: versión del archivo exportado | Medio | Muy bajo | Bajo | Alta: ausencia comprobada |
| 4 | D: estadísticas descriptivas | Alto | Medio | Medio | Sujeta a la 32.3 |
| 5 | F: traslados y devoluciones | Medio | Alto | **Alto** | Media: caso claro, frecuencia desconocida |
| 6 | D: sugerencias de presupuesto | Medio | Medio | Medio | Sujeta a DEC-R01-S y a la 32.3 |
| 7 | E: cuentas y conciliación | Medio | Alto | Alto | Baja |
| 8 | B: filtros guardados y edición masiva; dividir en categorías | Medio | Medio | Medio | Baja |
| 9 | G: sensibilidad | Bajo | Medio | Bajo | Baja |
| 10 | I: mercado estadounidense y bancos | **Estratégico**, sin medir | Muy alto | **Muy alto** | Sin investigar con usuarios |
| 11 | Offline | Bajo | Muy alto | Alto | Ninguna |

J acompaña a cada una. **Un puesto bajo no descarta una iniciativa:** todas se conservan en las [fichas](actual-budget-fichas.md).

**Cambios frente al orden del encargo:** el comercio va con la captura; la búsqueda en varios meses pasa delante, porque cuesta poco y no
toca el modelo; la versión de la exportación se adelanta.

## 8. Autorizaciones humanas pendientes

Ninguna bloquea el uso con datos reales. **Ninguna se da por concedida.**

| # | Decisión | Recomendación |
| --- | --- | --- |
| 1 | Aprobar este paquete y fusionar el PR #218 | — |
| 2 | Aprobar la actualización del backlog, en un PR aparte tras el #205 | Llevar las diez fichas |
| 3 | Ejecutar el [experimento](actual-budget-spike-captura.md) y fijar sus medidas | Después de T092 |
| 4 | Empezar la captura por archivo o por atajo del teléfono | Según lo que permita cada banco |
| 5 | Estudiar un tipo «ni gasto ni ingreso», con su ADR | Con los datos del uso real |
| 6 | Cómo cuenta una compra con tarjeta a cuotas | Solo si se construye la captura |
| 7 | Adelantar estadísticas descriptivas respecto a la 32.3 | No por ahora |
| 8 | Cuándo investigar el mercado estadounidense | Tras validar el uso real de los fundadores |

## 9. Paso al backlog

`docs/BACKLOG_MVP2.md` **no se toca en este PR**. Tras fusionar el #205 se preparará **un PR documental aparte, pendiente de aprobación**, a
partir de las [fichas A a J](actual-budget-fichas.md). Ninguna iniciativa se elimina por no ser prioritaria, y ninguna queda aprobada por estar en el backlog.

| Iniciativa | Dónde encaja | Acción |
| --- | --- | --- |
| A | «Captura rápida con comercio» (PR #205); CSV en P2 | Ampliar |
| B | Nada equivalente | Fila nueva |
| C | «Sugerencias que aprenden de las correcciones» (PR #205) | Ampliar |
| D | Filas 5 y 6; spec S; «Cierre del mes» y 4x1000 (PR #205) | Ampliar y enlazar |
| E | 010 y 011, ya construidas; sin conciliación | Fila nueva |
| F | `refunds` en P1 (maestro §7.3); tarjetas fuera por la 28.14 | Fila nueva, con enlaces |
| G | 012; «Rentabilidad de los inmuebles» en «Ideas sin decidir» | Ampliar |
| H | S-8 | Ampliar |
| I | Multidivisa e integraciones en el maestro §3 y §11 | Fila nueva: línea estratégica |
| J | ADR-011; «Nivel 2 nocturno de CI» y Core Web Vitals en «Deudas» | Fila nueva, con enlaces |

## 10. Límites de esta investigación

- Se leyó código; **no se ejecutó ninguna de las dos aplicaciones** ni se midió rendimiento o facilidad de uso.
- «No encontrado» significa que la búsqueda no dio resultado, no que sea imposible que exista.
- No se usaron datos financieros reales ni se accedió a Supabase, Neon o Vercel.
- SimpleFIN se leyó en su sitio beta; precio y términos pueden cambiar.
- Falta: dependencias transitivas, formatos de los bancos y opinión de los fundadores tras el uso real.

## 11. Fuentes

- **Actual:** código y documentación en el commit indicado, con enlaces por línea en [código](actual-budget-codigo.md).
- **Juntia:** código en el commit indicado; maestro §2.4, §3, §5.3, §5.4, §7.3, §7.4, §7.5, §8.2, §11 y decisiones 25, 28, 30 a 32, 34 a 37, 40, 43, 49 y 50 de §15.10;
  `docs/BACKLOG_MVP2.md`; ADR-002, ADR-007, ADR-010, ADR-013, ADR-016, ADR-019 y ADR-022 a ADR-026.
- **SimpleFIN:** páginas enlazadas en la iniciativa I.
