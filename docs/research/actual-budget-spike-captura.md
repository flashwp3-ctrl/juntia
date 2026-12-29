# Propuesta de experimento: Smart Capture

**Estado:** propuesta, sin autorizar y **sin ejecutar** (29 de diciembre de 2026; segunda ronda).
**Autoridad:** ninguna. Es un anexo de investigación; manda `docs/JUNTIA_MASTER.md`. No abre una spec.
**Contexto:** [comparación](actual-budget.md) (iniciativa A) · [código](actual-budget-codigo.md) (§2 a §4) · [fichas](actual-budget-fichas.md)

El documento describe un prototipo desechable. Ejecutarlo necesita un «sí» de los fundadores, y su resultado solo sirve para
decidir si vale la pena abrir una spec. No es requisito para el uso con datos reales (T092 y T094).

## 1. Qué queremos saber

| # | Pregunta |
| --- | --- |
| Q1 | ¿Un lector pequeño entiende importes y fechas en formato colombiano sin equivocarse en silencio? |
| Q2 | ¿Se pueden separar gastos, ingresos y movimientos que no son ninguno de los dos, sin contar nada dos veces ni perder nada? |
| Q3 | ¿Se reconoce lo ya registrado (privado, de Nosotros, recurrente o cuota) sin tocarlo y sin mirar lo privado de la pareja? |
| Q4 | ¿La lógica aguanta archivos repetidos, solapados, reordenados e interrumpidos? |
| Q5 | ¿Revisar por filas cuesta menos que anotar a mano? Solo lo responden los fundadores, con datos sintéticos |

**No sabemos en qué formato exporta el banco de cada fundador.** Es el dato que más cambia la prioridad de los formatos.

### Lo que este experimento no puede demostrar

Una simulación en memoria prueba **la lógica** de lectura, cruce y revisión. **No acredita** ninguna de estas propiedades de una
implementación real:

- **seguridad**: autenticación, permisos, archivos hostiles en el producto;
- **atomicidad**: que un corte real en la base deje todo o nada;
- **concurrencia**: dos pestañas, dos dispositivos o las dos personas a la vez;
- **RLS**: que una persona no lea lo privado de la otra;
- idempotencia real, rendimiento con historiales grandes y comportamiento en iPhone.

Si se construye, cada una exige sus propias pruebas contra la base de datos, con los gates de siempre (ADR-011 y `docs/TESTING.md`).
Un resultado bueno aquí **no sustituye ni adelanta** ninguna.

## 2. Hallazgos que condicionan el diseño

Leídos en Actual en `3158f785`; enlaces en [código](actual-budget-codigo.md). Los ejemplos salen de seguir la lógica a mano, **no de
ejecutarla**.

| Entrada | Lector general (`looselyParseAmount`) | Lector de OFX (`parseOfxAmount`) | Esperado en pesos |
| --- | --- | --- | --- |
| `12.500` | 12500 | **12,5** | 12500 |
| `1.234.567` | 1234567 | **1,234567** | 1234567 |
| `1.234.567,00` | 1234567 | **1,234567** | 1234567 |
| `12500.00` | 12500 | 12500 | 12500 |

- OFX usa normalmente el punto decimal; el riesgo aparece si un banco exporta con separador de miles. No sabemos si alguno lo hace.
- Un importe de OFX ilegible genera un error **y deja la fila en 0**. En Juntia esa fila queda bloqueada.
- El cruce aproximado de Actual termina con una pasada que no mira el comercio y **fusiona**. En Juntia solo se avisa.
- Actual escribe en su registro interno las transacciones procesadas. Juntia no puede (maestro §7.4).

## 3. Reglas que el prototipo no puede romper

1. Todo lo que se importa entra en **Yo**. Nunca se asigna un gasto a Nosotros.
2. Nunca se infiere quién pagó ni el reparto.
3. Nunca se crea, confirma ni modifica una liquidación, un reparto o un uso de meta.
4. Nada se guarda sin que la persona lo confirme. Una sugerencia se ve como sugerencia, con su motivo.
5. **Un traslado nunca se convierte solo en gasto ni en ingreso.**
6. Nada se descarta en silencio. Toda fila leída termina en un estado visible (§5).
7. Lo ya registrado no se edita. Si una fila corresponde a algo existente, la fila se excluye; el registro no cambia.
8. Importar **no es conciliar**. Conciliar compara un saldo con un conjunto de movimientos; el prototipo no toca saldos.
9. El contenido del archivo es dato, no instrucción: ni fórmulas ni HTML.

## 4. Aislamiento y alcance

| Tema | Propuesta |
| --- | --- |
| Dónde vive | Una carpeta local **fuera del repositorio**. Al repo solo llega un documento con el resultado |
| Datos | Solo sintéticos, con semilla fija. Ningún extracto real, ni recortado |
| Red y nube | Ninguna: sin Supabase, Vercel, Docker ni CI. Costo 0 |
| Código de Actual | Solo referencia. Si se copia un fragmento, se cumplen las condiciones de [código](actual-budget-codigo.md) §2 |
| Dependencias | Como mucho un lector de CSV. No se añade nada al `package.json` de Juntia |
| Al terminar | Se borra la carpeta. El prototipo no se convierte en producto |

**Dentro:** CSV con mapeo de columnas; OFX y QFX; normalización; cruce; exclusión con motivo; pantalla local de revisión; confirmación
simulada, con cortes y reintentos.

**Fuera:** QIF, CAMT y XLSX; bancos; correo y avisos; IA; conciliación; detección de recurrentes nuevas; y cualquier tabla, función o
pantalla de Juntia. No hay evidencia de que los bancos de los fundadores usen QIF o CAMT. XLSX es más probable, pero añade
descompresión y XML; va después, si el formato real lo pide.

## 5. Estados de cada fila

Cada fila tiene **un solo estado** y siempre se ve.

| Estado | Significado | ¿Crea un movimiento? |
| --- | --- | --- |
| **Por decidir** | Estado inicial. Lleva una sugerencia (importar, excluir con motivo o revisar), pero nadie la confirmó | No |
| **Para importar** | La persona aceptó crear el gasto o el ingreso | Sí, al confirmar |
| **Excluida** | La persona decidió no crearla, **con un motivo** | No |
| **Bloqueada** | Importe o fecha ilegibles, o registro que no se pudo leer | No, hasta corregirla |
| **Importada** | Ya se creó, en esta sesión o en una anterior | No otra vez |

- El programa **sugiere**; solo la persona importa o excluye. Las filas sin avisos se pueden aceptar en grupo; las que tienen aviso, no.
- Las filas «por decidir» se pueden dejar para después: no se pierden.
- Una exclusión se puede deshacer antes y después de confirmar.
- Al volver a importar, la exclusión y su motivo se recuerdan con la misma identidad de fila de la §8. En el producto eso exigiría
  guardar un dato nuevo.

### Motivos de exclusión

| Motivo | Ejemplo |
| --- | --- |
| Ya registrado en Yo | Lo anoté a mano |
| Ya registrado en Nosotros | La cena compartida del sábado |
| Ya registrado por un recurrente | El arriendo confirmado |
| Ya registrado como cuota de crédito | La cuota del carro |
| Pago de tarjeta de crédito | Abono desde la cuenta de ahorros |
| Cuota de una compra ya anotada completa | «Cuota 2 de 12» |
| Traslado entre cuentas propias | De ahorros a la billetera digital |
| Retiro de efectivo | Cajero |
| Movimiento de un crédito que no es gasto | Desembolso o abono extraordinario |
| Traslado con la pareja | Posible liquidación, que se registra en su sitio |
| Préstamo entre personas | Le presté a alguien o me devolvió |
| Devolución por resolver | Reembolso parcial |
| No quiero registrarlo | Decisión de la persona |
| Otro, con nota | — |

### Control de cuadre

Son dos comprobaciones. La primera existe porque el lector podría perder una fila sin que la segunda lo note.

1. **Nada se pierde al leer.** Los registros se cuentan con un método **independiente del lector** (líneas de datos en CSV, bloques de
   movimiento en OFX): `registros del archivo = filas mostradas`. Un registro ilegible se muestra como «bloqueada». En los datos
   sintéticos, el número correcto se conoce de antemano.
2. **Nada se pierde al decidir.** En todo momento, también tras un corte:
   `filas mostradas = por decidir + para importar + importadas + excluidas + bloqueadas`. Al terminar una confirmación, «para importar» es 0.

La suma de importes por signo se comprueba igual, **solo con las filas legibles**. Las bloqueadas se listan aparte.

## 6. Escenarios sintéticos obligatorios

La respuesta se escribe **antes** de programar el cruce y separa tres momentos: qué **sugiere** el programa, qué **decide** la persona
simulada y **cómo termina**. «Nuevos» son los movimientos que se crean. Nada existente cambia en ningún caso.

### Tarjetas, traslados y devoluciones

| # | Escenario | Sugiere | Decide | Termina |
| --- | --- | --- | --- | --- |
| T1 | Tres compras de un pago en el extracto de la tarjeta | Importar | Acepta | 3 gastos nuevos, en su fecha |
| T2 | El pago de esa tarjeta, en el extracto de la cuenta | Excluir: pago de tarjeta | Acepta | Excluida, 0 nuevos |
| T3 | Los dos extractos: el pago sale de uno y entra en el otro | Excluir las dos patas | Acepta | 2 excluidas, 0 nuevos |
| T4 | Pago parcial, mínimo o anticipado | Excluir: pago de tarjeta, sin exigir que cuadre con las compras | Acepta | Excluida, 0 nuevos |
| T5 | Intereses, cuota de manejo y seguro de la tarjeta | Importar: son cobros propios | Acepta | Un gasto por cobro |
| T6 | «Cuota 2 de 12» de una compra **ya anotada completa** | Revisar, con el gasto a la vista | Excluye | Excluida, 0 nuevos |
| T7 | «Cuota 2 de 12» de una compra no anotada | Revisar: sin regla decidida (§11) | La deja | Por decidir, 0 nuevos |
| T8 | Traslado entre cuentas propias, con los dos extractos | Excluir las dos patas | Acepta | 2 excluidas, 0 nuevos |
| T9 | El mismo traslado con un solo extracto | Revisar; nunca gasto ni ingreso | Excluye | Excluida, 0 nuevos |
| T10 | Retiro de efectivo, con gastos en efectivo ya anotados | Excluir: retiro | Acepta | Excluida, 0 nuevos |
| T11 | 4x1000 o comisión que acompaña a un traslado | Importar: es un cobro, aunque el traslado se excluya | Acepta | 1 gasto nuevo |
| R1 | Reembolso total de una compra anotada | Revisar, con la compra a la vista; se recuerda que anularla es aparte (maestro §5.4) | Excluye | Excluida, 0 nuevos |
| R2 | Reembolso parcial | Excluir: devolución por resolver. **No** es ingreso; avisa que el gasto sigue completo | Acepta | Excluida, 0 nuevos |
| R3 | Abono parecido a un reembolso, sin compra que coincida | Revisar; no supone que sea ingreso | La deja | Por decidir, 0 nuevos |

### Créditos y préstamos

| # | Escenario | Sugiere | Decide | Termina |
| --- | --- | --- | --- | --- |
| C1 | Cuota no anotada | Importar **completa**, sin separar capital e intereses (28.10, 35.1) | Acepta | 1 gasto nuevo |
| C2 | Cuota ya anotada o vinculada al crédito | Excluir: ya registrada | Acepta | Excluida, 0 nuevos |
| C3 | Abono extraordinario | Excluir: no es gasto (35.1); recuerda registrarlo en el crédito | Acepta | Excluida, 0 nuevos |
| C4 | Desembolso | Excluir. Que no sea ingreso es **propuesta de este documento**; no hay decisión expresa | Acepta | Excluida, 0 nuevos |
| C5 | Cuota inicial pagada con una meta, ya anotada | Excluir: ya registrada | Acepta | Excluida; la meta no cambia |
| C6 | Presté dinero a alguien o me lo devolvió | Revisar: las deudas informales no son créditos en v1 (35.2) | Excluye | Excluida, 0 nuevos |

### Lo que ya está en Juntia

| # | Escenario | Sugiere | Decide | Termina |
| --- | --- | --- | --- | --- |
| N1 | Gasto de Nosotros que pagó quien importa | Excluir: ya en Nosotros. Compara el **importe total**, no su parte | Acepta | Excluida, 0 nuevos |
| N2 | Gasto de Nosotros que pagó la pareja, mismo importe y fecha | Revisar, aviso débil: ese pago no debería salir de mi banco | Es otra compra: importa | 1 gasto nuevo |
| N3 | Traslado **a** la pareja, con liquidación registrada | Excluir: traslado con la pareja | Acepta | Excluida; la liquidación no cambia |
| N4 | Traslado **a** la pareja, sin liquidación | Revisar; **no** crea la liquidación | La deja | Por decidir, 0 nuevos |
| N5 | Traslado **recibido** de la pareja, con liquidación registrada | Excluir; nunca ingreso | Acepta | Excluida, 0 nuevos |
| N6 | Traslado **recibido** de la pareja, sin liquidación | Revisar; nunca ingreso automático | La deja | Por decidir, 0 nuevos |
| N7 | La pareja anotó la misma compra en privado | Importar. **No se puede saber y no se dice** (§7) | Acepta | 1 gasto nuevo. Límite aceptado |
| N8 | Gasto movido de Yo a Nosotros | Excluir. Compara con el vigente; el anulado con reemplazo no cuenta | Acepta | Excluida, 0 nuevos |
| N9 | Gasto anulado **sin** reemplazo que vuelve en el archivo | Revisar, indicando que se anuló | Excluye | Excluida, 0 nuevos |
| N10 | Gasto anotado a mano con el importe redondeado | Revisar: importe parecido | Excluye | Excluida, 0 nuevos |
| RE1 | Recurrente confirmado con su movimiento | Excluir: ya registrado | Acepta | Excluida; el recurrente no cambia |
| RE2 | Recurrente previsto, sin confirmar | Revisar, con la ocurrencia a la vista | Importa | 1 gasto nuevo **y aviso visible**: la ocurrencia sigue pendiente; hay que vincularla, no confirmarla |
| RE3 | Recurrente confirmado, con importe algo distinto | Revisar, con la diferencia a la vista | Excluye | Excluida, 0 nuevos |

RE2 evita el doble conteo que aparecería al confirmar después la ocurrencia. En el producto habría que ofrecer el vínculo, que
[ADR-016](../adr/ADR-016-recurrencias-e-instancias.md) §7 ya contempla.

### Repeticiones legítimas y archivos

«Con id» y «sin id» indican si el banco da un identificador. **E1 a E3 se prueban de las dos formas.**

| # | Escenario | Sugiere | Decide | Termina |
| --- | --- | --- | --- | --- |
| I1 | Dos compras idénticas el mismo día, nada anotado, sin id | Importar las dos | Acepta | 2 gastos nuevos |
| I2 | Dos idénticas en el archivo y una ya anotada | Una, excluir; la otra, importar. Cada registro explica una sola fila | Acepta | 1 excluida, 1 gasto nuevo |
| I3 | Dos idénticas en el **mismo** archivo, con identificadores distintos | Importar las dos | Acepta | 2 gastos nuevos |
| E1 | El mismo archivo dos veces, con una fila excluida | Nada que decidir | — | Importadas y excluida con su motivo, 0 nuevos |
| E2 | El mismo contenido con las filas en otro orden | Igual que E1 con id. Sin id, los días del borde se revisan | Excluye las del borde | 0 nuevos |
| E3 | Dos extractos con días en común | Lo común con id, importado. Sin id, los días del borde se revisan | Excluye las repetidas | Solo lo nuevo |
| E4 | Compras idénticas, una al final de un archivo y otra al inicio del siguiente, sin id | Revisar, mostrando cuántas hay en cada archivo | Son dos compras: importa | 1 gasto nuevo más |
| E5 | El banco cambia la descripción o el identificador **entre** descargas | Revisar: posible repetición | Excluye | Excluida, 0 nuevos |
| E6 | Un pendiente ya importado aparece confirmado con otra fecha o importe, con el mismo id o con otro | Revisar, con la diferencia a la vista | Excluye | Excluida, 0 nuevos |
| E7 | El banco repite un identificador en dos movimientos distintos | Revisar | Importa | 1 gasto nuevo |

### Cortes y reintentos

| # | Escenario | Resultado correcto |
| --- | --- | --- |
| K1 | Corte antes de confirmar | Nada creado; el cuadre se cumple; la revisión se retoma o se repite |
| K2 | Corte en la fila 25 de 50 y reintento | Tras el corte, 25 importadas y 25 para importar. Al final, 50, sin repetir ni saltar |
| K3 | La creación funciona, pero la respuesta no llega | El reintento no duplica |
| K4 | Doble toque en «Confirmar» | Un solo resultado |
| K5 | Reintento tras cambiar una fila ya enviada | Error visible; no crea otra copia |

K1 a K5 prueban la **lógica** del flujo. La atomicidad y la concurrencia reales quedan sin acreditar (§1).

### Formato y contenido

- Coma y punto y coma; miles con punto o coma; negativos con signo, paréntesis o columna aparte; tres órdenes de fecha.
- UTF-8 con y sin marca, UTF-16 y Windows-1252, con tildes y eñes.
- Archivo cortado, columnas desiguales, importe vacío, fecha imposible: cada registro afectado aparece «bloqueado» y el primer cuadre se cumple.
- Archivo demasiado grande: se rechaza entero, con aviso.
- Celdas que empiezan por `=`, `+`, `-` o `@`; HTML; XML con entidades anidadas.
- 2.000 filas.

## 7. Duplicados de Nosotros sin tocar lo privado de la pareja

**Qué puede consultar quien importa.** Las reglas de lectura vigentes le permiten ver sus movimientos y los de Nosotros
([política](../../supabase/migrations/20261106000200_shared_money_tables.sql#L57-L58)), con sus [repartos](../../supabase/migrations/20261106000200_shared_money_tables.sql#L60) y [liquidaciones](../../supabase/migrations/20261106000200_shared_money_tables.sql#L66). Con eso basta para N1 a N6, N8 y N9.

**Propuesta:** comparar solo con lo que la persona **ya puede ver**, con su propia sesión y las mismas reglas de lectura.

| Tema | Regla propuesta |
| --- | --- |
| Qué se compara | Importe total, fecha, descripción y quién pagó, de lo privado propio y de Nosotros |
| Señal más fuerte | Pagó quien importa |
| Señal débil | Pagó la pareja: se avisa, pero no se sugiere excluir |
| Qué hace una coincidencia | Sugiere un estado. Nunca edita el gasto, el reparto, la liquidación ni la meta |
| Lo privado de la pareja | **No se consulta nunca**, ni con una función que responda solo «existe» o «no existe» |
| Aviso | El mismo texto siempre, haya o no coincidencias: solo se compara con lo tuyo y lo de Nosotros |
| Comercio aprendido | Se queda en Yo; no aparece como sugerencia para la pareja |

Responder «puede que ya exista, pero no puedo decir dónde» revelaría que la pareja tiene un gasto privado con ese importe. Por eso
N7 es un **límite aceptado**: el duplicado se verá si alguna vez los dos lo comparten, y no antes.

**Por comprobar en una implementación real:** que la consulta pase por RLS y no por una función con más permisos; que los tiempos
de respuesta y los errores no delaten nada; y qué ocurre al salir de la pareja.

## 8. Cruce propuesto

**Identidad de fila.** Con identificador del banco: cuenta de origen más identificador. Sin él: cuenta, fecha, importe, descripción normalizada y
**número de aparición** en ese día dentro del archivo. El número de aparición es lo que deja pasar dos compras iguales.

| Nivel | Condición | Resultado |
| --- | --- | --- |
| 1. Ya importada o excluida | Misma identidad, **y** mismo importe y fecha | Recupera su estado anterior |
| 1b. Identidad en duda | Mismo identificador con otro importe o fecha; repetido dentro del archivo; o fila sin identificador en un día que también cubre **otro archivo ya importado**, si ese día es el primero o el último de cualquiera de los dos | Por decidir, revisar |
| 2. Fuerte | Mismo importe, descripción parecida, fecha a pocos días de un registro existente | Por decidir, sugiere excluir |
| 3. Débil | Mismo importe y fecha cercana, descripción distinta | Por decidir, revisar |
| 4. Importe parecido | Diferencia dentro de una **tolerancia por fijar** `[P]`, fecha cercana y descripción parecida, frente a registros, recurrentes y pendientes ya importados | Por decidir, revisar, con la diferencia a la vista |
| 5. Patrón que no es un gasto nuevo | Pago de tarjeta, cuota «n de m», traslado, retiro, crédito, préstamo, devolución | Por decidir, con motivo sugerido o revisar |
| 6. Ninguno | — | Por decidir, sugiere importar |

- Se resuelven en orden, primero los de más confianza, y **cada registro existente explica como mucho una fila**.
- **Dentro de un mismo archivo**, dos filas con identificadores distintos son dos movimientos (I3). **Entre archivos**, un identificador nuevo con
  los mismos datos se revisa (E5).
- El mismo archivo byte a byte (E1) se reconoce por su huella y no aplica la duda de los días del borde.
- La ventana de siete días de Actual es el punto de partida; se prueban también uno y tres.
- Cada fila muestra lo ya anotado en esos días, para que la persona vea lo que el cruce no reconoce.

**Lo que ningún nivel detecta:** un gasto anotado con otro importe fuera de la tolerancia, o lejos en fecha, y N7. El resultado del
experimento debe decirlo; no se presentan como resueltos.

**Idempotencia.** Juntia ya devuelve el mismo resultado si se repite una clave y falla si cambia el contenido
([función](../../supabase/migrations/20261105000300_money_functions.sql#L42-L57)). El experimento compara una **clave estable por fila** con un **lote atómico**, que necesitaría una función nueva. Una clave por fila no
puede salir solo de fecha, importe y descripción: I1 daría la misma clave dos veces y se perdería una compra.

**Límite:** Juntia no tiene hoy columna de comercio, de identificador del banco, de cuenta de origen ni de exclusión. El prototipo las
simula; llevarlas al producto exige cambiar el esquema.

## 9. Criterios de aceptación

**Condiciones absolutas.** Un solo caso detiene el experimento o lo devuelve a diseño:

| Condición | Exigencia |
| --- | --- |
| **Dobles conteos silenciosos** | **0** |
| **Pérdidas silenciosas de movimientos legítimos** | **0** |
| Traslados convertidos en gasto o ingreso sin que la persona lo elija | 0 |
| Importes o fechas mal leídos sin aviso | 0 |
| Cambios en registros, repartos, liquidaciones o metas existentes | 0 |
| Fallos de cualquiera de los dos cuadres de la §5 | 0 |
| Escenarios de la §6 cuya sugerencia o cuyo final no coincidan con la tabla | 0 |

- **Doble conteo silencioso:** se propone o crea un movimiento que ya existe, o que no es gasto ni ingreso, **sin mostrar un aviso** en esa
  fila. Los dos límites de la §8 no cuentan como fallo, pero **se informan aparte y nunca se presentan como cero**.
- **Pérdida silenciosa:** un registro del archivo que no aparece en pantalla, o una fila legítima que no se crea y **no figura** en ningún otro
  estado visible. También lo es darla por importada sin haberla creado.
- Un aviso que la persona ignora no es silencioso, pero se mide: demasiados avisos hacen que se dejen de leer.

**Medidas orientativas `[P]`.** Las fijan los fundadores antes de empezar:

| Medida | Seguir | Replantear |
| --- | --- | --- |
| Avisos falsos entre las filas nuevas | 10 % o menos | Más de 25 % |
| Motivo de exclusión bien sugerido | 90 % o más | Menos de 70 % |
| Revisar 50 filas frente a anotarlas | Menos de la mitad del tiempo | Igual o más lento |

Los datos sintéticos miden si la lógica es correcta. **No predicen** qué saldrá con extractos reales.

## 10. Entregable

Un documento: respuestas a Q1–Q5, resultado de cada escenario, cuadre, medidas, decisiones que harían falta y una recomendación de seguir,
cambiar o descartar. Debe repetir los límites de la §1. Tamaño pequeño, más una prueba corta de los fundadores.

## 11. Pendiente de autorización o de respuesta

| # | Qué | Tipo |
| --- | --- | --- |
| 1 | El «sí» para ejecutar el experimento | Autorización humana |
| 2 | Las medidas orientativas de la §9 y la tolerancia de la §8 | Autorización humana |
| 3 | El formato que exporta cada banco: solo el nombre y las columnas, sin datos | Información |
| 4 | Cómo contar una compra con tarjeta a cuotas (T7): completa al comprar o cuota a cuota. Las tarjetas están fuera del crédito v1 (28.14) | Decisión de producto, solo si se construye |
| 5 | Cuándo ejecutarlo. **Recomendación:** después de T092, para no competir con el uso real | Recomendación, no gate |

Construirlo exigiría además spec, ADR y mover la importación CSV de su sitio actual, P2 (maestro §3).
