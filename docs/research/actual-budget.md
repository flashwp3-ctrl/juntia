# Actual Budget y Juntia: comparación e iniciativas

**Estado:** investigación y propuesta (29 de diciembre de 2026). **No es un roadmap ni abre specs.**
**Autoridad:** ninguna. Manda `docs/JUNTIA_MASTER.md`; el orden vigente es el de su §11 y la decisión 28.
**Versiones comparadas:** Juntia `f35cbff28cdbe820395abe52dfcbf75872b6932e`; Actual `3158f785924fecfdb86a84575541b2c1a1e486f0`.
**Relacionados:** [código, licencias y matriz](actual-budget-codigo.md) · [propuesta de experimento](actual-budget-spike-captura.md)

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

- **Decidido:** existe una spec futura de **estadísticas y sugerencias**, independiente y según evidencia (28.3); DEC-R01-S fija las
  sugerencias de presupuesto; necesita **varios meses** de historial real (32.3). **Esto entra ahí, no es una iniciativa nueva.**
- **Aporta el estudio:** usar mediana y no media; no contar como cero un mes sin datos; mostrar cuántos meses respaldan una cifra;
  separar atípicos; pasar de la gráfica a los movimientos.
- **Sankey:** se ve bien, pero no responde una pregunta que hayan hecho los fundadores. Al final.
- **No se puede empezar antes de tener historial.**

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
| Compra con tarjeta | Gasto al comprar | Ninguno | Igual |
| Pago de la tarjeta | No tiene tipo propio | **Doble conteo** si se anota como gasto | Transferencia |
| Traslado entre cuentas propias | No tiene tipo propio | Gasto e ingreso ficticios | Transferencia |
| Retiro de efectivo | No tiene tipo propio | Doble conteo si se anotan retiro y gastos | Transferencia |
| Devolución total | Anulación (maestro §5.4) | Ninguno | Ingreso en la categoría |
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

### I. Otros países y bancos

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

**Conclusión:** no sirve para bancos colombianos. Solo tendría sentido si algún día hay usuarios en esos países. Guardar esas
credenciales haría de Juntia un objetivo más valioso: exigiría cifrado con clave fuera de la base, revocación y un plan de incidentes.

### J. Calidad

- **Existe en Juntia:** conjuntos de referencia, casos con semilla e invariantes. **No se encontró** una librería de propiedades ni
  comparación de imágenes.
- **Propuesta barata:** adoptar la **lista** de casos de Actual al construir captura; más invariantes de fechas y redondeo.
- **Actual no demuestra ventaja en pruebas de propiedades:** la suya está omitida.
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
| J Calidad | Solo pruebas | Datos sintéticos | Ninguna |

## 6. Dependencias

```mermaid
flowchart LR
  T[T092: datos reales] --> M[Un mes de uso]
  M --> B1[B: buscar en varios meses]
  M --> C1[C: comercio como dato]
  C1 --> A[A: captura]
  F0[F mínimo: excluir lo que no es gasto] --> A
  C1 --> S[Sugerencias por comercio]
  M --> H3[Varios meses de historial] --> D[D: estadísticas]
  A --> E[E: conciliación]
  F1[F: transferencias con ADR] --> E
  D --> G[G: historial en proyecciones]
```

- A y C se estudian juntas: sin comercio, la captura vuelve a meterlo en la descripción.
- E necesita movimientos ligados a cuentas y transferencias. No se puede poner delante de F.
- H (1), la versión del formato, no depende de nada.
- I no desbloquea nada en Colombia.
- Regla vigente: una spec en implementación y otra en documentación (28.18).

## 7. Prioridad razonada

Valor, esfuerzo y riesgo son **juicio del gestor**, no mediciones. «Evidencia» dice qué tan sustentada está la necesidad.

| Orden | Iniciativa | Valor | Esfuerzo | Riesgo | Evidencia |
| --- | --- | --- | --- | --- | --- |
| 0 | **Terminar T092 y usar Juntia un mes** | — | — | — | Decidido |
| 1 | B (1): varios meses y salto desde Análisis | Alto | Bajo | Bajo | Media: el límite existe; falta ver si molesta |
| 2 | C (comercio) con A (experimento) | Alto | Medio | Medio | Media: feedback externo; formato sin conocer |
| 3 | H (1): versión del archivo exportado | Medio | Muy bajo | Bajo | Alta: ausencia comprobada |
| 4 | D: estadísticas | Alto | Medio | Medio | Baja hasta tener historial |
| 5 | F: transferencias y devoluciones | Medio | Alto | **Alto** | Media: caso claro, frecuencia desconocida |
| 6 | E: cuentas y conciliación | Medio | Alto | Alto | Baja |
| 7 | B (3 y 4) y dividir en categorías | Medio | Medio | Medio | Baja |
| 8 | G: sensibilidad | Bajo | Medio | Bajo | Baja |
| 9 | I: bancos y otros países | Bajo hoy | Muy alto | **Muy alto** | Ninguna |
| 10 | Offline | Bajo | Muy alto | Alto | Ninguna |

J acompaña a cada una. **Cambios frente al orden del encargo:** el comercio va con la captura; la búsqueda en varios meses pasa
delante, porque cuesta poco y no toca el modelo; la versión de la exportación se adelanta.

**El mes de uso puede cambiar esta tabla.** Conviene anotar cuántos movimientos se registran por semana, cuántos se olvidan, cuántos
son pagos de tarjeta o traslados y cuántas veces se busca algo de otro mes.

## 8. Decisiones que corresponden a los fundadores

Ninguna bloquea el uso con datos reales.

1. Si se autoriza el [experimento](actual-budget-spike-captura.md) después de T092.
2. Si la captura empieza por archivo o por atajo del teléfono. Recomendación: por lo que permita el banco de cada uno.
3. Si se estudia un tipo «ni gasto ni ingreso», con su ADR.
4. Si Juntia se abrirá alguna vez a otros países. Recomendación: no invertir en ello mientras sea de uso privado.

## 9. Qué pasaría al backlog

Tras fusionar el PR #205, y solo si se aprueba este paquete:

| Iniciativa | Acción propuesta |
| --- | --- |
| A, C | Ampliar la propuesta de captura rápida y sugerencias; no crear otra |
| D | Añadir los criterios de la §4 a las filas 5 y 6 |
| G | Referencia desde la idea de rentabilidad inmobiliaria |
| H | Referencia cruzada con S-8 |
| B, E, F (transferencias) | Filas nuevas, como propuestas sin decidir |
| I, J | Ninguna fila: ya están en el maestro o son práctica de trabajo |

## 10. Límites de esta investigación

- Se leyó código; **no se ejecutó ninguna de las dos aplicaciones** ni se midió rendimiento o facilidad de uso.
- «No encontrado» significa que la búsqueda no dio resultado, no que sea imposible que exista.
- No se usaron datos financieros reales ni se accedió a Supabase, Neon o Vercel.
- SimpleFIN se leyó en su sitio beta; precio y términos pueden cambiar.
- Falta: dependencias transitivas, formatos de los bancos y opinión de los fundadores tras el uso real.

## 11. Fuentes

- **Actual:** código y documentación en el commit indicado, con enlaces por línea en [código](actual-budget-codigo.md).
- **Juntia:** código en el commit indicado; maestro §2.4, §3, §5.3, §5.4, §7.3, §7.4, §7.5, §8.2, §11 y decisiones 28, 32, 35, 37, 40, 43 y 50 de §15.10;
  `docs/BACKLOG_MVP2.md`; ADR-002, ADR-007, ADR-010, ADR-013, ADR-016, ADR-019 y ADR-022 a ADR-026.
- **SimpleFIN:** páginas enlazadas en la iniciativa I.
