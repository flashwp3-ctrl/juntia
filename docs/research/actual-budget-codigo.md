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
- **El motor de reglas y de fórmulas no se debe incorporar.** Usa `hyperformula`, con licencia dual: GPLv3 o comercial.

## 2. Licencias

Hay **tres capas** que no se deben confundir: el código propio de Actual con licencia MIT, el paquete que se declara ISC y el código
de terceros. **Esto no es asesoría legal.**

### 2.1 Código propio de Actual

| Pieza | Licencia declarada |
| --- | --- |
| [`LICENSE.txt`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/LICENSE.txt#L1-L7) de la raíz y de `sync-server` | Texto **MIT** |
| `api`, `cli`, `crdt`, `desktop-client`, `component-library`, `mobile-client`, `sync-server` | **MIT** en su `package.json` |
| [`loot-core`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/package.json#L5) (`@actual-app/core`) y `plugins-service` | **ISC** en su `package.json` |
| `docs`, `desktop-electron`, `ci-actions`, `eslint-plugin-actual`, `vite-plugin-peggy` | Sin campo |

- **MIT** permite usar, copiar, modificar y distribuir, y obliga a incluir **el aviso de copyright y el texto del permiso** en las copias o
  partes sustanciales.
- **ISC** es también permisiva y pide conservar su aviso y su texto. Es una licencia distinta, aunque el efecto práctico sea parecido.
- **Hay una ambigüedad sin resolver:** los lectores de archivos y el cruce viven en `loot-core`, que declara ISC, dentro de un repositorio
  cuyo texto es MIT. No se encontró un texto ISC propio del paquete. Antes de copiar algo de ahí conviene **preguntar al proyecto** cuál rige.
- Los paquetes sin campo quedan **por confirmar**; no se da por hecho que hereden la licencia de la raíz.

### 2.2 Dependencias de terceros

La licencia de Actual **no cambia la de sus dependencias**. Rango declarado (sin el signo) en [`package.json`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/package.json#L176-L194) y campo `license` del registro de npm:

| Licencia | Paquetes | Qué pide, en resumen |
| --- | --- | --- |
| MIT | `csv-parse` 7.0.3, `csv-stringify` 6.9.0, `xml2js` 0.6.2, `fflate` 0.8.3, `date-fns` 4.4.0, `uuid` 14.0.3, `better-sqlite3`, `es-toolkit`, `handlebars`, `mitt`, `@jlongster/sql.js` | Su propio aviso y texto, **cada uno con su titular** |
| Unlicense | `@rschedule/core` y `@rschedule/standard-date-adapter` 1.5.0 | Dedicación al dominio público |
| Apache-2.0 | `@sqlite.org/sqlite-wasm` | Texto de la licencia, avisos, `NOTICE` si existe e indicar los cambios |
| BlueOak-1.0.0 | `lru-cache` | Dar acceso al texto de la licencia o a su enlace |
| Sin campo en el registro | `absurd-sql` 0.0.54 | **Por confirmar** |
| **Dual: GPLv3 o comercial** | **`hyperformula` 3.5.0** | Ver §2.3 |

### 2.3 HyperFormula 3.5.0

- **Licencia dual.** Su [`LICENSE.txt`](https://github.com/handsontable/hyperformula/blob/3.5.0/LICENSE.txt#L8-L27) ofrece elegir entre una **licencia comercial**, que se compra al fabricante, y la **GPLv3**. La
  [clave configurada](https://github.com/handsontable/hyperformula/blob/3.5.0/docs/guide/license-key.md) determina cuál se usa.
- El registro de npm solo muestra `GPL-3.0-only`: **no refleja la opción comercial**.
- **Actual usa la vía GPLv3:** configura `licenseKey: 'gpl-v3'` en [`action.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/rules/action.ts#L327), el módulo que ejecuta las acciones de las reglas, y en
  [`useFormulaExecution.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/desktop-client/src/hooks/useFormulaExecution.ts#L92). También se importa en [`customFunctions.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/shared/formulas/customFunctions.ts#L9).
- Copiar el código MIT o ISC que rodea a HyperFormula **no da** derechos sobre HyperFormula. Incorporarla exigiría cumplir la GPLv3, con sus
  obligaciones sobre la obra que se distribuya, o comprar la licencia comercial.
- **Recomendación que se mantiene: no incorporar el motor de fórmulas** ni el módulo de acciones que depende de él. Juntia no necesita fórmulas.

### 2.4 Qué comprobar antes de copiar cualquier fragmento

Conservar solo el aviso MIT **no basta siempre**. Para cada fragmento:

1. Anotar archivo, commit y líneas de origen.
2. Confirmar la licencia que rige **ese** paquete (§2.1).
3. Mirar si el archivo trae cabeceras o código adaptado de otro proyecto.
4. Revisar cada dependencia que arrastre, también las transitivas, y sus avisos.
5. Incluir los avisos y los textos completos que correspondan, en el código y donde se distribuya la app.
6. Registrar todo en el PR, con el «sí» de los fundadores si entra una dependencia nueva.

**Pendiente:** las dependencias transitivas, los avisos de cada tercero y la procedencia de cada archivo **no se revisaron**.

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

1. **Identificador** del banco más cuenta, siempre primero ([l.908-927](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L908-L927)).
2. Si no hubo coincidencia, busca candidatos con **el mismo importe, en la misma cuenta y a ±7 días** ([l.929-995](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L929-L995)). Qué candidatos
   admite depende de `strictIdChecking`, abajo.
3. Una pasada por **mismo comercio** ([l.1015-1036](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L1015-L1036)) y otra que **no lo mira** ([l.1038-1054](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L1038-L1054)).
4. Gana la fecha más cercana; a igual distancia, la que no trae identificador ([l.823-843](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L823-L843)).

**`strictIdChecking`** solo cambia el paso 2:

| Valor | Candidatos aproximados | Cuándo |
| --- | --- | --- |
| `true` ([l.937-971](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L937-L971)) | Se descarta un candidato **solo si los dos lados traen identificador** y no coincidieron en el paso 1. Si le falta a cualquiera de los dos, sí puede cruzarse | Valor por defecto ([l.850](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L850)). La importación de archivos no lo cambia ([`app.ts`](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/app.ts#L1793-L1802)) |
| `false` ([l.972-995](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L972-L995)) | No mira los identificadores: **dos movimientos con identificadores distintos pueden cruzarse** | Cuentas conectadas a un proveedor ([l.1141-1144](https://github.com/actualbudget/actual/blob/3158f785924fecfdb86a84575541b2c1a1e486f0/packages/loot-core/src/server/accounts/sync.ts#L1141-L1144)), porque a veces dan dos identificadores a la misma operación |

Consecuencias para Juntia: el riesgo está entre una fila nueva y un movimiento **ya guardado**; dos filas iguales del mismo archivo no se cruzan
entre sí. El modo estricto impide fusionar la fila nueva con otra compra legítima parecida **solo si las dos traen identificador**. Un CSV sin
identificadores no tiene esa protección, y ahí la última pasada puede fusionarlas. El modo no estricto cambia un riesgo por otro. Por eso la
propuesta es avisar y no fusionar.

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
| Detección de codificación | **Reutilizar**, tras aclarar la licencia del paquete (§2.1) | 18 líneas sin dependencias; también es fácil escribirla de nuevo |
| `csv-parse` | **Reutilizar la librería** si la spec lo pide | MIT; no hace falta el código de Actual |
| `looselyParseAmount` | **Referencia** | Buena regla, pero devuelve decimales de coma flotante; Juntia usa `bigint` |
| QIF y CAMT | **Referencia** | Sin evidencia de que hagan falta |
| XLSX | **Referencia**, después del CSV | Superficie de ataque y dependencias |
| Cruce por niveles | **Adaptar** la idea | Avisar en vez de fusionar |
| Aprendizaje de categorías | **Adaptar** la idea | Sugerir en vez de crear la regla |
| Alias de comercios | **Adaptar** la idea | Necesita antes el comercio como dato |
| Motor de reglas y fórmulas | **Descartar** | Depende de `hyperformula` (GPLv3 o comercial) y tiene mucha más potencia de la necesaria |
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

**Regla para cuando algo se copie:** cumplir los seis pasos de la §2.4. La matriz es una recomendación; no autoriza a copiar nada.

## 11. Lo que no se comprobó

- Comportamiento en ejecución: nada se ejecutó.
- Dependencias transitivas, avisos de terceros y procedencia de cada archivo; qué licencia rige `loot-core`.
- El motor completo de Monte Carlo y la conciliación en móvil.
- Todas las páginas de reportes: en Patrimonio y Flujo no se encontró el salto a movimientos, pero no se leyeron todos sus componentes.
