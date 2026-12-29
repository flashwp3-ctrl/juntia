# Actual Budget: fichas de iniciativas para el backlog

**Estado:** borrador de investigación (29 de diciembre de 2026). **Ninguna iniciativa está aprobada por aparecer aquí.**
**Autoridad:** ninguna; manda `docs/JUNTIA_MASTER.md`.
**Para qué sirve:** conservar las diez iniciativas completas. Después de fusionar el PR #205 se preparará, en **otro PR y pendiente de
aprobación**, la actualización de `docs/BACKLOG_MVP2.md` a partir de estas fichas.
**Relacionados:** [comparación](actual-budget.md) · [código y licencias](actual-budget-codigo.md) · [experimento](actual-budget-spike-captura.md)

Valor, esfuerzo y riesgo son **estimaciones del gestor**, no mediciones. **Entrada común a todas:** los gates vigentes de la
[comparación](actual-budget.md) §6.1, y la decisión de los fundadores sobre alcance y orden. «Entrada propuesta» son
**criterios de entrada recomendados, sin aprobar**: no crean gates nuevos. Donde se cita una decisión, manda esa decisión.

## Cobertura

| # | Iniciativa | ¿Ya contemplada? | Estado de aprobación |
| --- | --- | --- | --- |
| A | Smart Capture e importación inteligente | En parte: CSV en P2; captura rápida, en el PR #205 | Sin aprobar |
| B | Actividad, búsqueda y filtros avanzados | No | Sin aprobar |
| C | Comercios, alias, categorías y reglas | En parte: sugerencias por comercio, en el PR #205 | Sin aprobar |
| D | Estadísticas, análisis y sugerencias | Sí: filas 5 y 6; spec S | Spec futura decidida (28.3), **sin abrir** |
| E | Cuentas y conciliación | En parte: cuentas declaradas (010) y flujo (011) | Conciliación sin aprobar |
| F | Transferencias, devoluciones y modelo financiero | En parte: `refunds` en P1 | Sin aprobar |
| G | Proyecciones y escenarios | En parte: 012 construida | Ampliaciones sin aprobar |
| H | Portabilidad, migraciones y exportaciones versionadas | En parte: exportación; S-8 | Ampliaciones sin aprobar |
| I | Internacionalización, mercado estadounidense y bancos | En parte: multidivisa e integraciones, a futuro | Línea de investigación; sin alcance aprobado |
| J | Calidad, seguridad, rendimiento y pruebas | En parte: ADR-011 | Ampliaciones sin aprobar |

## A. Smart Capture e importación inteligente

| Campo | Contenido |
| --- | --- |
| Problema | Anotar cada movimiento a mano cuesta tiempo y se olvidan gastos |
| Juntia hoy | Entrada manual, presets y recurrentes. Sin importación, comercio, identificador del banco ni cuenta de origen |
| Actual | Lee CSV, OFX, QFX, QIF, CAMT y XLSX; cruza por identificador y por importe y fecha. Fusiona; Juntia debería avisar |
| Propuesta | Dos entradas, archivo y atajo del teléfono, con la misma revisión: privado por defecto, exclusión con motivo, sin inferir pagador ni reparto |
| Valor · esfuerzo · riesgo | Alto · Medio a alto · Medio (doble conteo) |
| Dependencias | Exclusión con motivo. El comercio como dato (C) la mejora |
| Entrada propuesta | Formato de cada banco conocido; experimento autorizado y con cero dobles conteos y pérdidas silenciosas; spec y ADR; mover el CSV de P2 |
| Aprobación | Sin aprobar. El experimento, sin autorizar |
| Referencias | [Comparación](actual-budget.md) §4.A · [código](actual-budget-codigo.md) §3 y §4 · [experimento](actual-budget-spike-captura.md) |

**Se conserva:** mapeo de columnas, configuración por banco, QIF, CAMT, XLSX, detección de recurrentes, avisos del banco y lectura de correos.

## B. Actividad, búsqueda y filtros avanzados

| Campo | Contenido |
| --- | --- |
| Problema | No se puede buscar algo sin saber en qué mes fue |
| Juntia hoy | Un mes a la vez; texto en la descripción, tipo y categoría |
| Actual | Filtros guardados, edición masiva, atajos, etiquetas y salto de la gráfica a los movimientos |
| Propuesta | Por partes: varios meses y salto desde Análisis; importe y rango; filtros guardados; edición masiva |
| Valor · esfuerzo · riesgo | Alto · Bajo la primera parte · Bajo al leer, medio al editar en masa |
| Dependencias | Ninguna para leer. La edición masiva necesita una función atómica |
| Entrada propuesta | Búsqueda paginada en el servidor, medida con historial sintético grande; mismas reglas de lectura; diseño a 390 y 1440 px |
| Aprobación | Sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.B · [código](actual-budget-codigo.md) §7 |

**Se conserva:** etiquetas, atajos de teclado y dividir un gasto en varias categorías, que exige ADR.

## C. Comercios, alias, categorías y reglas

| Campo | Contenido |
| --- | --- |
| Problema | No se sabe cuánto se fue en un comercio, y hay que elegir la categoría cada vez |
| Juntia hoy | El comercio solo cabe en la descripción; 12 categorías fijas de gasto y una de ingreso |
| Actual | Comercio propio, alias y una regla cuando tres de los últimos cinco movimientos coinciden |
| Propuesta | Comercio opcional; alias; sugerir la categoría y que la persona decida. Sin motor de fórmulas |
| Valor · esfuerzo · riesgo | Alto · Medio · Medio (privacidad entre Yo y Nosotros) |
| Dependencias | El comercio como dato precede a los alias y las sugerencias |
| Entrada propuesta | Decidir la privacidad de lo aprendido; telemetría sin comercio (maestro §7.4); spec y migración |
| Aprobación | Sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.C · [código](actual-budget-codigo.md) §2.3 y §5 |

**Se conserva:** categorías personalizadas, grupos, categorías de ingreso, archivar sin perder histórico y reclasificación segura.

## D. Estadísticas, análisis y sugerencias

| Campo | Contenido |
| --- | --- |
| Problema | Se ve el mes y el anterior, pero no la tendencia ni lo inusual |
| Juntia hoy | Comparación con el mes anterior y hasta seis meses con gasto |
| Actual | Reportes a medida, Sankey y calendario. Su promedio cuenta como cero los meses vacíos |
| Propuesta | **Descriptivas:** 3, 6 y 12 meses, fijos y variables, atípicos, cuántos meses respaldan la cifra. **Sugerencias:** borrador voluntario de presupuesto, con mediana |
| Valor · esfuerzo · riesgo | Alto · Medio · Medio (que parezca un consejo) |
| Dependencias | Historial. Las sugerencias, además, DEC-R01-S |
| Entrada propuesta | Varios meses de historial real para la spec S (32.3). Adelantar las descriptivas exige una decisión nueva. DEC-R17 siempre; sin LLM |
| Aprobación | Spec futura decidida (28.3), sin abrir. El contenido propuesto, sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.D · [código](actual-budget-codigo.md) §7 · maestro §5.3 y §8.2 |

**Se conserva:** suscripciones, desviaciones, estacionalidad, «Cierre del mes», 4x1000 (con fuente oficial) y Sankey.

## E. Cuentas y conciliación

| Campo | Contenido |
| --- | --- |
| Problema | No se puede comprobar si lo anotado cuadra con el banco |
| Juntia hoy | Saldos declarados con fecha e historial, sin vínculo con los movimientos |
| Actual | Cada movimiento tiene cuenta; se compara el saldo y se cierra cuando la diferencia es cero |
| Propuesta | Modelo **opcional** con cuatro cifras separadas: declarado, vinculado, calculado y conciliado |
| Valor · esfuerzo · riesgo | Medio · Alto · Alto |
| Dependencias | Vincular movimiento y cuenta; traslados como tipo propio (F) |
| Entrada propuesta | Spec y ADR que enmienden la 010; ajustes auditados que no sean gasto; sin cifra de «disponible» (37.12, 40.8) |
| Aprobación | Sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.E · [código](actual-budget-codigo.md) §7 |

**Se conserva:** efectivo e historial de conciliaciones. **Importar no es conciliar.**

## F. Transferencias, devoluciones y modelo financiero

| Campo | Contenido |
| --- | --- |
| Problema | Un traslado, un pago de tarjeta o una devolución parcial no tienen dónde ir sin deformar las cifras |
| Juntia hoy | Solo gasto e ingreso. Devolución total por anulación, si revierte el gasto completo; parcial, sin implementar |
| Actual | Transferencia como dos movimientos enlazados; el pago de tarjeta es una transferencia |
| Propuesta | Estudiar un tipo «ni gasto ni ingreso» y las devoluciones vinculadas a su gasto |
| Valor · esfuerzo · riesgo | Medio · Alto · **Alto** (afecta todas las métricas) |
| Dependencias | Ninguna previa. E la necesita |
| Entrada propuesta | ADR con ejemplos numéricos y prueba de que ninguna métrica cambia sin decisión; reglas para tarjetas a cuotas |
| Aprobación | Sin aprobar. **La cuota completa como gasto no se reabre** (28.10, 35.1) |
| Referencias | [Comparación](actual-budget.md) §4.F · [código](actual-budget-codigo.md) §7 · [experimento](actual-budget-spike-captura.md) §6 |

**Se conserva:** efectivo, deudas informales y separación de capital, intereses y seguros.

## G. Proyecciones y escenarios

| Campo | Contenido |
| --- | --- |
| Problema | No se ve qué tan sensible es un plan a un cambio de tasa o de ingreso |
| Juntia hoy | Escenarios deterministas con supuestos escritos; no usa movimientos pasados |
| Actual | Pronóstico determinista y Monte Carlo para inversiones, con rendimientos de Estados Unidos |
| Propuesta | Sensibilidad dentro del motor actual. El historial, como supuesto separado del plan |
| Valor · esfuerzo · riesgo | Bajo a medio · Medio · Bajo (alto si se muestran probabilidades) |
| Dependencias | La sensibilidad, ninguna. El historial, de D |
| Entrada propuesta | Sin motor paralelo; supuestos visibles; sin veredictos |
| Aprobación | La 012 está aceptada. Estas ampliaciones, sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.G · [código](actual-budget-codigo.md) §6 |

**Se conserva:** Monte Carlo, incertidumbre y rentabilidad inmobiliaria, que ya está en «Ideas sin decidir» (43.11).

## H. Portabilidad, migraciones y exportaciones versionadas

| Campo | Contenido |
| --- | --- |
| Problema | El archivo exportado no se puede volver a cargar, ni dice qué versión de formato usa |
| Juntia hoy | JSON y CSV, sin versión ni importación; límite S-8 en metas compartidas |
| Actual | API con importación y simulación previa; exportación de su propio archivo |
| Propuesta | Versión del formato; exportación completa; importar desde Juntia a una cuenta vacía, comprobando totales |
| Valor · esfuerzo · riesgo | Medio · Muy bajo la versión, alto la importación · Bajo a medio |
| Dependencias | La versión precede a la importación |
| Entrada propuesta | No recrear datos privados de la pareja; dejar claro que no reemplaza las copias |
| Aprobación | Sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.H · [código](actual-budget-codigo.md) §8 |

**Se conserva:** migrar desde Actual, restauración verificable y API.

## I. Internacionalización, mercado estadounidense e integraciones bancarias

| Campo | Contenido |
| --- | --- |
| Problema | Juntia solo sirve en Colombia, en pesos y en español. ¿Hay una oportunidad para parejas en Estados Unidos? |
| Juntia hoy | Pesos enteros, formato colombiano y hora de Bogotá en código y base de datos |
| Actual | Moneda única sin multidivisa; cinco proveedores bancarios en un servidor propio, con otro modelo de confianza |
| Propuesta | **Línea de investigación estratégica futura:** propuesta diferencial para parejas, localización, USD, SimpleFIN y alternativas, privacidad y competencia |
| Valor · esfuerzo · riesgo | Estratégico, sin medir · Muy alto · **Muy alto** (credenciales, cumplimiento, soporte) |
| Dependencias | Moneda, idioma y zona antes de operar en otro país. Bancos, al final |
| Entrada propuesta | Uso real validado por los fundadores; entrevistas con parejas; asesoría legal; respuesta de SimpleFIN sobre servicios con varios usuarios; apertura al público (31.4) |
| Aprobación | Los fundadores pidieron **conservar la línea de investigación** (29 de diciembre de 2026). **Ningún cambio de alcance ni implementación autorizados** |
| Referencias | [Comparación](actual-budget.md) §4.I · [código](actual-budget-codigo.md) §8 · [competidores](competidores.md) |

**Se conserva:** multidivisa, nómina, zonas horarias y Canadá.

## J. Calidad, seguridad, rendimiento y estrategias de pruebas

| Campo | Contenido |
| --- | --- |
| Problema | Cada iniciativa nueva trae casos raros, archivos hostiles e historiales grandes |
| Juntia hoy | Conjuntos de referencia, casos con semilla, pruebas de base de datos, accesibilidad y laboratorio de rendimiento |
| Actual | Muchos casos de importación y cruce, y comparación de imágenes. Su prueba de propiedades está omitida |
| Propuesta | Adoptar la lista de casos con datos propios; más invariantes de fechas y redondeo; historiales de varios años; pruebas de RLS por consulta nueva |
| Valor · esfuerzo · riesgo | Alto como apoyo · Bajo a medio · Bajo |
| Dependencias | Acompaña a cada iniciativa |
| Entrada propuesta | Respetar ADR-011, el presupuesto de CI y la decisión 45; una dependencia nueva necesita aprobación |
| Aprobación | Sin aprobar |
| Referencias | [Comparación](actual-budget.md) §4.J · [código](actual-budget-codigo.md) §9 |

**Se conserva:** pruebas diferenciales, regresión visual y offline, este último solo como referencia (ADR-006).

## Reglas para llevarlas al backlog

1. Esperar a que el PR #205 esté fusionado, porque modifica el mismo archivo.
2. PR documental aparte, en borrador, pendiente de aprobación.
3. Ampliar o enlazar lo que ya existe, según la [comparación](actual-budget.md) §9. No duplicar filas.
4. Llevar las diez. Una prioridad baja se escribe; no se borra.
5. No mover nada de P1 o P2, ni cambiar el maestro.
