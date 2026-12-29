# Propuesta de experimento: Smart Capture

**Estado:** propuesta, sin autorizar y **sin ejecutar** (29 de diciembre de 2026).
**Autoridad:** ninguna. Es un anexo de investigación; manda `docs/JUNTIA_MASTER.md`. No abre una spec.
**Contexto:** [comparación](actual-budget.md) (iniciativa A) y [código](actual-budget-codigo.md) (§2 y §3).

El archivo describe un prototipo desechable. Ejecutarlo necesita un «sí» de los fundadores, y su resultado solo sirve para
decidir si vale la pena abrir una spec. No es requisito para el uso con datos reales (T092 y T094).

## 1. Qué queremos saber

| # | Pregunta | Por qué no basta con leer código |
| --- | --- | --- |
| P1 | ¿Un lector propio y pequeño entiende importes y fechas en formato colombiano sin equivocarse en silencio? | Los lectores de Actual no tratan igual los separadores (§2) |
| P2 | ¿Cuántos duplicados y cuántos falsos duplicados deja el cruce por importe, fecha y comercio? | Depende de la mezcla de compras repetidas; hay que medirlo |
| P3 | ¿Se puede repetir o interrumpir una importación sin duplicar nada? | Juntia garantiza idempotencia por operación, no por lote |
| P4 | ¿La revisión por filas cuesta menos que anotar a mano? | Es usabilidad: solo se responde probando |

**P4 no la responde el prototipo solo.** Necesita a los fundadores usando la pantalla de prueba con datos sintéticos.
**Tampoco sabemos en qué formato exporta el banco de cada fundador.** Es el dato que más cambia la prioridad de los formatos.

## 2. Hallazgos que condicionan el diseño

Leídos en el código de Actual en `3158f785`; los enlaces están en [código](actual-budget-codigo.md). Los ejemplos salen de seguir
la lógica a mano, **no de ejecutarla**.

| Entrada | Lector general (`looselyParseAmount`) | Lector de OFX (`parseOfxAmount`) | Esperado en pesos |
| --- | --- | --- | --- |
| `12.500` | 12500 | **12,5** | 12500 |
| `1.234.567` | 1234567 | **1,234567** | 1234567 |
| `1.234.567,00` | 1234567 | **1,234567** | 1234567 |
| `12500.00` | 12500 | 12500 | 12500 |

- OFX usa normalmente el punto decimal, así que un archivo correcto (`12500.00`) se lee bien. El riesgo aparece si un banco
  exporta con separador de miles. No sabemos si alguno lo hace.
- Si el importe de OFX no se entiende, Actual registra un error **y deja la fila en 0**. En Juntia esa fila debe quedar bloqueada.
- El cruce aproximado de Actual termina con una pasada que ignora el comercio: basta el mismo importe en la misma cuenta a siete
  días o menos. Dos taxis iguales en una semana son candidatos a «el mismo movimiento».
- Actual escribe en su registro interno las transacciones procesadas. Juntia no puede: la telemetría va sin importe ni comercio
  (maestro §7.4).

## 3. Reglas que el prototipo no puede romper

1. Todo lo importado entra en **Yo**. Nunca se asigna un gasto a Nosotros.
2. Nunca se infiere quién pagó ni el reparto.
3. Nunca se confirma una liquidación ni se usan fondos de una meta.
4. Nada se guarda sin que la persona lo confirme. Una sugerencia se ve como sugerencia, con su motivo.
5. Una fila dudosa se muestra como dudosa. No se descarta ni se fusiona sola.
6. Importar **no es conciliar**. Importar trae filas; conciliar compara un saldo declarado con un conjunto de movimientos. El
   prototipo no toca saldos.
7. El contenido del archivo es dato, no instrucción: ni fórmulas ni HTML.

## 4. Aislamiento

| Tema | Propuesta |
| --- | --- |
| Dónde vive | Una carpeta local **fuera del repositorio**. Al repo solo llega un documento con el resultado |
| Datos | Solo sintéticos, generados con semilla fija. Ningún extracto real, ni recortado |
| Red y nube | Ninguna: sin Supabase, Vercel, Docker ni CI |
| Costo | 0. Herramientas locales gratuitas |
| Código de Actual | Se consulta como referencia. Si se copia un fragmento, con su aviso MIT y anotado en el resultado |
| Dependencias | Como mucho un lector de CSV. No se añade nada al `package.json` de Juntia |
| Al terminar | Se borra la carpeta. El prototipo no se convierte en producto |

## 5. Alcance

**Dentro:** CSV con mapeo de columnas; OFX y QFX; normalización de fecha, importe y comercio; cruce de duplicados; pantalla local
de revisión; simulación en memoria de la confirmación, con interrupción y reintento.

**Fuera:** QIF, CAMT y XLSX (se leen en el código, no se prototipan); conexión con bancos; correo y notificaciones; IA; conciliación;
detección de recurrentes; y cualquier tabla, RPC o pantalla de Juntia.

QIF es un formato antiguo y CAMT es del entorno bancario europeo; **no hay evidencia de que los bancos de los fundadores los usen**.
XLSX es más probable, pero arrastra descompresión y XML, con su propia superficie de ataque. Va después, si el formato real lo pide.

## 6. Flujo por probar

1. **Leer.** El archivo se abre en el navegador y no sale del dispositivo. Límite propuesto **[P]**: 2 MB y 2.000 filas.
2. **Mapear.** La persona dice qué columna es fecha, importe y descripción, y qué formato usan. Se guarda por banco.
3. **Normalizar.** Cada fila queda válida, dudosa o bloqueada, con el motivo. Un importe ambiguo pregunta; no adivina.
4. **Cruzar.** Contra lo ya anotado y contra el mismo archivo (§7).
5. **Revisar.** La persona ve filas nuevas, posibles duplicados y bloqueadas, y corrige.
6. **Confirmar.** Solo se guardan las elegidas, en privado.
7. **Recuperar.** Si se corta, repetir deja el mismo resultado.

### Idempotencia: lo que hay y lo que faltaría

Juntia ya guarda cada creación con una clave y una huella: repetir la misma clave devuelve el resultado anterior, y una clave con
otro contenido falla. Está comprobado en `supabase/migrations/20261105000300_money_functions.sql:42-57`. La búsqueda no encontró una
función para crear un lote de gastos. El experimento compara dos caminos en memoria:

- **Una clave estable por fila**, con la función actual. Simple; un corte deja un lote a medias, que se puede retomar.
- **Un lote atómico.** Todo o nada; necesitaría una función nueva y, por tanto, spec y revisión de seguridad.

## 7. Cruce de duplicados

| Nivel | Condición | Resultado propuesto |
| --- | --- | --- |
| 1. Identificador | Mismo identificador del banco y misma cuenta de origen | «Ya importado»: desmarcado, visible |
| 2. Fuerte | Mismo importe, comercio normalizado igual y fecha a pocos días | «Probable duplicado»: decide la persona |
| 3. Débil | Mismo importe y fecha cercana, comercio distinto | Aviso; se propone como nuevo |
| 4. Ninguno | — | Nuevo |

La diferencia con Actual es deliberada: Actual **fusiona** en el nivel débil y Juntia solo **avisa**. La ventana de siete días de
Actual es el punto de partida, y el experimento prueba también 1 y 3.

**Límite:** Juntia no tiene hoy columna de comercio, de identificador del banco ni de cuenta de origen en los movimientos. El
prototipo los simula. Llevarlos al producto exige cambiar el esquema.

## 8. Datos sintéticos

| Conjunto | Contenido |
| --- | --- |
| Formatos | Coma y punto y coma; miles con punto o coma; negativos con signo, paréntesis o columna aparte; tres órdenes de fecha |
| Codificación | UTF-8 con y sin marca, UTF-16 y Windows-1252, con tildes y eñes |
| Repetidos | Compras iguales el mismo día y en la misma semana; el mismo archivo dos veces; dos archivos que se solapan |
| Desfase | Compra anotada a mano y registrada por el banco uno a cinco días después |
| Dañados | Archivo cortado, columnas desiguales, importe vacío, fecha imposible, archivo enorme |
| Hostiles | Celdas que empiezan por `=`, `+`, `-` o `@`; HTML; XML con entidades anidadas |
| Volumen | 2.000 filas |

Cada conjunto lleva la respuesta correcta escrita **antes** de programar el cruce, para no ajustar la prueba al resultado.

## 9. Cómo se decide

Umbrales propuestos **[P]**; los fijan los fundadores antes de empezar.

| Medida | Seguir | Parar o replantear |
| --- | --- | --- |
| Importes mal leídos sin aviso | 0 | Cualquiera |
| Fechas mal leídas sin aviso | 0 | Cualquiera |
| Movimientos perdidos (dados por duplicados sin avisar) | 0 | Cualquiera |
| Duplicados creados al repetir el mismo archivo | 0 | Cualquiera |
| Duplicados reales detectados o avisados | 95 % o más | Menos de 80 % |
| Avisos falsos entre las filas nuevas | 10 % o menos | Más de 25 % |
| Revisar 50 filas frente a anotarlas a mano | Menos de la mitad del tiempo | Igual o más lento |

Los datos sintéticos miden si la lógica es correcta. **No predicen** qué porcentaje saldrá con extractos reales.

## 10. Entregable y tamaño

Un solo documento: respuestas a P1–P4, tabla de medidas, decisiones que harían falta y una recomendación de seguir, cambiar o
descartar. Tamaño: pequeño, una sesión de trabajo del agente más una prueba corta de los fundadores.

## 11. Lo que hace falta antes de empezar

1. Que T092 esté hecho. El experimento no compite con el uso real.
2. Saber **qué formato exporta cada banco**. Basta el nombre del formato y de las columnas, sin importes ni datos.
3. Aprobar los umbrales de la §9.
4. El «sí» explícito para ejecutar.

Si después se quiere construir, harían falta una spec, un ADR (datos que llegan de fuera, comercio como dato propio) y mover la
importación CSV de su sitio actual, P2 (maestro §3).
