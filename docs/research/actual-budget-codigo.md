# Actual Budget: inventario de código, licencias y matriz de reutilización

**Estado:** investigación (29 de diciembre de 2026). No autoriza a copiar código ni a añadir dependencias.
**Autoridad:** ninguna; manda `docs/JUNTIA_MASTER.md`.
**Versión leída:** commit `3158f785924fecfdb86a84575541b2c1a1e486f0` (28 de diciembre de 2026). Todos los enlaces apuntan a él.
**Método:** lectura del código como texto. **No se instaló ni se ejecutó nada de Actual.**
**Relacionados:** [comparación e iniciativas](actual-budget.md) · [propuesta de experimento](actual-budget-spike-captura.md)

## 1. Conclusión

- **Ningún módulo de Actual entra tal cual en Juntia.** Lo valioso está pegado a su base SQLite, su sincronización y su presupuesto.
- **Lo más aprovechable son los lectores de archivos**: son pequeños y no tocan la base de datos. Aun así hay que adaptarlos.
- **Lo segundo son los casos de prueba**: dicen qué falla en la vida real.
- **El motor de reglas no se debe copiar.** Importa `hyperformula`, que se publica con licencia GPL-3.0.

## 2. Licencias

| Pieza | Licencia declarada | Consecuencia |
| --- | --- | --- |
| [`LICENSE.txt`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/LICENSE.txt) de la raíz y de `sync-server` | MIT | Se puede copiar y modificar conservando el aviso de copyright |
| `api`, `cli`, `crdt`, `desktop-client`, `component-library`, `mobile-client`, `sync-server` | MIT en su `package.json` | Igual |
| [`loot-core`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/package.json#L5) (`@actual-app/core`) y `plugins-service` | **ISC** en su `package.json` | Permisiva, pero no coincide con el texto MIT de la raíz. Si se copia algo, se conserva el aviso de la raíz y se anota la diferencia |
| `docs`, `desktop-electron`, `ci-actions`, `eslint-plugin-actual`, `vite-plugin-peggy` | Sin campo | Les aplicaría la licencia de la raíz; **por confirmar** antes de copiar |

### Dependencias directas de `loot-core`

Versión declarada en [`package.json`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/package.json#L176-L194) y campo `license` del registro de npm:

| Licencia | Paquetes |
| --- | --- |
| MIT | `csv-parse` 7.0.3, `csv-stringify` 6.9.0, `xml2js` 0.6.2, `fflate` 0.8.3, `date-fns` 4.4.0, `uuid` 14.0.3, `better-sqlite3`, `es-toolkit`, `handlebars`, `mitt`, `@jlongster/sql.js` |
| Unlicense | `@rschedule/core` y `@rschedule/standard-date-adapter` 1.5.0 |
| Apache-2.0 | `@sqlite.org/sqlite-wasm` |
| BlueOak-1.0.0 | `lru-cache` |
| Sin campo en el registro | `absurd-sql` 0.0.54 |
| **GPL-3.0-only** | **`hyperformula` 3.5.0** |

`hyperformula` se importa en [`server/rules/action.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/rules/action.ts#L4) y en
[`shared/formulas/customFunctions.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/shared/formulas/customFunctions.ts#L9). La GPL es una licencia con copyleft: incorporarla en Juntia
exigiría un análisis legal que no hace falta, porque Juntia no necesita fórmulas.

**Pendiente:** las dependencias transitivas no se revisaron. Esto no es asesoría legal.

## 3. Importación de archivos

Punto de entrada: [`parse-file.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.ts#L118-L150). No importa la base de datos; solo lectura de archivos, registro y los
lectores.

| Formato | Módulo | Qué resuelve bien | Qué hay que cuidar |
| --- | --- | --- | --- |
| CSV y TSV | [`parseCSVContents`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.ts#L206-L251) | Delimitador, encabezado, saltar filas al inicio y al final, columnas desiguales | Devuelve filas crudas: el mapeo de columnas vive en la interfaz |
| Codificación | [`decodeCsvBytes`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.ts#L77-L94) | UTF-8, UTF-16 por su marca y elección manual | Sin marca asume UTF-8: un archivo Windows-1252 necesita elección manual |
| OFX y QFX | [`ofx2json.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/ofx2json.ts#L158-L193) | SGML antiguo y XML, cuenta, tarjeta e inversión, codificación del encabezado, identificador `FITID` | [`parseOfxAmount`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.ts#L17-L51) trata el punto como decimal siempre; un importe ilegible [queda en 0](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.ts#L326-L346) con un error aparte |
| QIF | [`qif2json.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/qif2json.ts#L21-L117) | Sin dependencias; 117 líneas | Un código desconocido aborta el archivo; la fecha queda sin interpretar |
| CAMT | [`xmlcamt2json.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/xmlcamt2json.ts#L135-L216) | Pagos agrupados, codificación declarada | Importa también lo pendiente ([l.147-149](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/xmlcamt2json.ts#L147-L149)); descarta filas sin fecha o importe [sin avisar](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/xmlcamt2json.ts#L212-L215) |
| XLSX | [`xlsx2csv.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/xlsx2csv.ts#L75-L187) | Hoja activa, fechas por estilo, calendario de 1904 | Hoja con descompresión: usa [`safeUnzip`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/util/zip.ts#L43-L97), con tope de 500 MB, demasiado alto para un teléfono |

**XLSX ya existe en Actual**; no es una fase futura suya.

**Importes en formato colombiano.** [`looselyParseAmount`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/shared/util.ts#L553-L595) no toma tres cifras finales por decimales, así que `12.500` da 12500.
`parseOfxAmount` da 12,5. Son dos criterios dentro del mismo importador. Detalle en el [experimento](actual-budget-spike-captura.md) §2.

**Defensa en la exportación:** las [pruebas de `export-to-csv`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/export/export-to-csv.test.ts#L123) cubren la protección contra fórmulas. Juntia ya pasa sus celdas por
`csvCell` ([`export.ts:170`](../../src/lib/db/export.ts#L170)).

## 4. Duplicados y cruce

[`accounts/sync.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L845-L1062), `matchTransactions`:

1. **Identificador** del banco más cuenta ([l.908-927](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L908-L927)).
2. **Mismo importe, misma cuenta y ±7 días** ([l.930-971](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L930-L971)). Si los dos lados traen identificador distinto, no se cruzan.
3. Una pasada por **mismo comercio** ([l.1015-1036](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L1015-L1036)) y otra que **no lo mira** ([l.1038-1054](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L1038-L1054)).
4. Gana la fecha más cercana; a igual distancia, la que no trae identificador ([l.823-843](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L823-L843)).

Lo valioso son las ideas: hacer primero los cruces de más confianza, usar cada candidato una sola vez y no tocar lo conciliado
([l.690-695](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L690-L695)). También hay [vista previa sin guardar](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L797-L800).

**No se traslada:** depende de la base, las reglas y la creación de comercios. Además [registra las transacciones](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L802-L809) en el log, lo que en
Juntia prohíbe el maestro §7.4.

## 5. Reglas, comercios y aprendizaje

- **Aprender una categoría:** mira las últimas cinco transacciones del comercio, en un margen de 180 días, y necesita **al menos tres**
  con la misma categoría ([`getProbableCategory`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/transaction-rules.ts#L1148-L1166), [`updateCategoryRules`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/transaction-rules.ts#L1168-L1263)). Es simple, explicable y sin IA. Buen modelo para sugerir;
  Actual crea la regla sola y Juntia tendría que preguntar.
- **Alias:** al renombrar un comercio importado, añade el nombre original a una regla ([`updatePayeeRenameRule`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/transaction-rules.ts#L1112-L1146)).
- **Orden de aplicación:** las reglas se ordenan por lo específicas que son ([`rule-utils.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/rules/rule-utils.ts#L18-L110)).

## 6. Recurrentes, pronóstico y simulación

| Módulo | Cómo funciona | Límites vistos en el código |
| --- | --- | --- |
| [`find-schedules.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/schedules/find-schedules.ts#L17-L86) | Prueba patrones semanales, quincenales y mensuales. Exige **tres** apariciones, ±2 días, mismo comercio e importe [±7,5 %](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/shared/rules.ts#L239-L241) | Sin patrón anual. Un resultado por comercio: dos suscripciones del mismo comercio se confunden ([l.356-359](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/schedules/find-schedules.ts#L356-L359)). Toma el primer importe parecido y solo después mira el comercio ([l.65-70](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/schedules/find-schedules.ts#L65-L70)) |
| [`forecast-projection.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/forecast/forecast-projection.ts#L189-L256) | Saldo diario determinista con lo programado, y el punto más bajo | No estima el gasto variable no programado. Experimental y apagado por defecto |
| [`monteCarloSimulation.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/components/reports/reports/monte-carlo/monteCarloSimulation.ts#L890-L899) | **Actual sí tiene Monte Carlo**, para retiro de inversiones: cuatro modelos de rendimiento y semilla fija | Usa rendimientos históricos de Estados Unidos: no representan a Colombia |

## 7. Presupuesto, reportes y cuentas

- **Plantillas de presupuesto:** porcentaje, por fecha, promedio, copia, resto y más ([`goal-template.pegjs`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/budget/goal-template.pegjs#L3-L31)). `average` excluye el mes en
  curso, pero **cuenta como cero los meses vacíos** posteriores a la primera actividad ([`actions.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/budget/actions.ts#L474-L486)). Es media, no mediana. DEC-R01-S pide comparar
  medianas y gastos extraordinarios, así que no sirve de modelo directo.
- **Reportes:** patrimonio, flujo, gasto, calendario, Sankey, Monte Carlo y a medida ([`ReportRouter.tsx`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/components/reports/ReportRouter.tsx#L35-L260)). Lo más útil es pasar de una gráfica
  a sus movimientos ([`showActivity.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/components/reports/graphs/showActivity.ts#L35-L166)).
- **Conciliación:** compara el saldo escrito por la persona con lo marcado como confirmado; cierra solo si la diferencia es cero
  ([`reconciliation.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/accounts/reconciliation.ts#L80-L94)) y, si no, ofrece un movimiento de ajuste ([l.96-125](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/accounts/reconciliation.ts#L96-L125)). El bloqueo es sobre todo una confirmación de
  la interfaz: en el servidor solo se encontró en la importación.
- **Transferencias:** dos movimientos enlazados de signo opuesto ([`transfer.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/transfer.ts#L47-L138)). El pago de una tarjeta es una transferencia, no un gasto.
- **Dividir un gasto en categorías:** un padre y varios hijos ([`shared/transactions.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/shared/transactions.ts#L21-L59)).
- **Reembolsos:** no se encontró entidad propia; la documentación los trata como un ingreso en la misma categoría.
- **Moneda:** un entero con dos decimales por defecto. La documentación dice que [no hay multidivisa](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/docs/docs/budgeting/multi-currency.md#L3).

## 8. API y bancos

- [`packages/api/methods.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/api/methods.ts#L178-L229) expone presupuestos, transacciones, cuentas, reglas y consultas. `importTransactions` admite simulación con `dryRun`
  ([l.194-208](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/api/methods.ts#L194-L208)). Está pensada para el servidor propio de cada persona.
- `sync-server` trae cinco proveedores: GoCardless, SimpleFIN, Pluggy.ai, Enable Banking y Akahu ([`bank-sync.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/types/models/bank-sync.ts#L24-L30)).
- Los secretos se guardan en una tabla ([`secrets-service.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/sync-server/src/services/secrets-service.ts#L26-L54)) **sin cifrado visible en ese servicio**. Es una decisión razonable para un servidor
  propio y no para una app compartida.

## 9. Pruebas

| Tipo | En Actual | Para Juntia |
| --- | --- | --- |
| Lectura de archivos | [`parse-file.test.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/transactions/import/parse-file.test.ts#L74), con archivos de cada formato y codificación | La lista de casos es la mejor referencia para la captura |
| Cruce | [`sync.test.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.test.ts#L85): borrados, reimportación, empates, identificadores distintos | Igual |
| Propiedades | `fast-check` instalado, pero la prueba de sincronización está **omitida** ([l.315](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/sync/sync.property.test.ts#L315)) | **No es una ventaja demostrada de Actual.** Juntia ya usa casos aleatorios con semilla en [repartos](../../src/domain/allocations/allocations.test.ts#L16) |
| Regresión visual | Playwright con capturas de referencia (`VRT`) | Existe la idea; tiene costo de CI, y Juntia tiene presupuesto de minutos |

## 10. Matriz

**Reutilizar** es copiar con cambios menores; **adaptar**, reescribir con la misma lógica; **referencia**, aprender sin copiar.

| Pieza | Decisión propuesta | Motivo |
| --- | --- | --- |
| Lectura de OFX y QFX (estructura y codificación) | **Adaptar** | Resuelve rarezas reales; hay que cambiar importes y errores |
| Detección de codificación | **Reutilizar** | 18 líneas sin dependencias |
| `csv-parse` | **Reutilizar la librería** si la spec lo pide | MIT; no hace falta el código de Actual |
| `looselyParseAmount` | **Referencia** | Buena regla, pero devuelve decimales de coma flotante; Juntia usa `bigint` |
| QIF y CAMT | **Referencia** | Sin evidencia de que hagan falta |
| XLSX | **Referencia**, después del CSV | Superficie de ataque y dependencias |
| Cruce por niveles | **Adaptar** la idea | Avisar en vez de fusionar |
| Aprendizaje de categorías | **Adaptar** la idea | Sugerir en vez de crear la regla |
| Alias de comercios | **Adaptar** la idea | Necesita antes el comercio como dato |
| Motor de reglas | **Descartar** | `hyperformula` (GPL-3.0) y mucha más potencia de la necesaria |
| Detección de recurrentes | **Adaptar** la idea | Corregir los límites de la §6 |
| De gráfica a movimientos | **Adaptar** la idea | Solo es navegación |
| Conciliación | **Referencia** | Requiere primero movimientos ligados a cuentas |
| Transferencias | **Referencia** | Cambia el modelo financiero: ADR |
| Pronóstico | **Descartar** | Juntia ya tiene Flujo (011) y Proyecciones (012) |
| Monte Carlo | **Referencia** | Datos de otro país; decisión lejana |
| Plantillas de presupuesto | **Descartar** | Otro modelo de presupuesto; meses vacíos como cero |
| API y proveedores bancarios | **Referencia** | Otro modelo de confianza |
| CRDT, SQLite, Vite, monorepo | **Descartar** | Fuera del encargo y sin necesidad demostrada |
| Casos de prueba de importación y cruce | **Adaptar** con datos sintéticos propios | Valor alto y riesgo bajo |

**Regla para cuando algo se copie:** conservar el aviso MIT junto al código, citar archivo y commit, y registrarlo en el PR.

## 11. Lo que no se comprobó

- Comportamiento en ejecución: nada se ejecutó.
- Dependencias transitivas y sus licencias.
- El motor completo de Monte Carlo y la conciliación en móvil.
- Todas las páginas de reportes: en Patrimonio y Flujo no se encontró el salto a movimientos, pero no se leyeron todos sus componentes.
